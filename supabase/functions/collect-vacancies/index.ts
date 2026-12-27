import {
  corsHeaders,
  createServiceClient,
  jsonResponse,
  verifyCronSecret,
} from '../_shared/supabaseAdmin.ts';
import { getCollectorUserAgent, isAllowedByRobots, sha256Hex } from '../_shared/robots.ts';
import { extractVacancyWithAI } from '../_shared/aiExtractor.ts';
import { toISTDateKey } from '../_shared/ist.ts';

interface DiscoveredLink {
  url: string;
  label: string;
  discoverySourceName?: string;
  discoverySourceUrl?: string;
}

const OFFICIAL_DOMAIN_ALLOWLIST = [
  'ssc.gov.in',
  'upsc.gov.in',
  'ibps.in',
  'rrbcdg.gov.in',
  'indianrailways.gov.in',
  '.gov.in',
  '.nic.in',
];

function isOfficialGovernmentUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return OFFICIAL_DOMAIN_ALLOWLIST.some((d) => host === d || host.endsWith(d));
  } catch {
    return false;
  }
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractAnchorLinks(html: string, baseUrl: string): DiscoveredLink[] {
  const results: DiscoveredLink[] = [];
  const seen = new Set<string>();
  const regex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(html)) !== null) {
    const rawHref = match[1].trim();
    const label = stripHtmlToText(match[2]).slice(0, 180);
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) continue;

    try {
      const absUrl = new URL(rawHref, baseUrl).toString();
      if (seen.has(absUrl)) continue;
      seen.add(absUrl);

      const lower = `${absUrl} ${label}`.toLowerCase();
      const relevant =
        lower.includes('recruitment') ||
        lower.includes('notification') ||
        lower.includes('corrigendum') ||
        lower.includes('extension') ||
        lower.includes('advt') ||
        lower.includes('notice') ||
        lower.includes('rrb') ||
        lower.includes('crp') ||
        absUrl.toLowerCase().endsWith('.pdf');

      const junk =
        /result|admit card|call letter|score|interview|answer key|syllabus|tender/i.test(label);

      if (relevant && !junk) {
        results.push({ url: absUrl, label: label || absUrl });
      }
    } catch {
      // ignore malformed links
    }
  }

  return results.slice(0, 25);
}

async function alertAdminsSourceIssue(
  admin: ReturnType<typeof createServiceClient>,
  source: { id: string; slug: string; name: string },
  message: string
) {
  const { data: admins } = await admin
    .from('profiles')
    .select('id')
    .eq('role', 'admin');

  const dateKey = toISTDateKey(new Date());
  for (const adm of admins ?? []) {
    await admin.from('notifications').insert({
      user_id: adm.id,
      type: 'source_alert',
      title: `Source alert: ${source.name}`,
      body: message,
      metadata: { source_id: source.id, source_slug: source.slug },
      dedupe_key: `source_alert:${source.id}:${dateKey}`,
    });
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (!verifyCronSecret(req)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const admin = createServiceClient();
  const body = await req.json().catch(() => ({}));
  const sourceSlugFilter = typeof body.source_slug === 'string' ? body.source_slug : null;
  const triggeredBy = body.triggered_by === 'admin' ? 'admin' : 'cron';

  let sourcesQuery = admin.from('sources').select('*').eq('is_active', true);
  if (sourceSlugFilter) {
    sourcesQuery = sourcesQuery.eq('slug', sourceSlugFilter);
  }

  const { data: sources, error: srcErr } = await sourcesQuery;
  if (srcErr) return jsonResponse({ error: srcErr.message }, 500);

  const summary: Array<Record<string, unknown>> = [];

  for (const source of sources ?? []) {
    const runStart = new Date().toISOString();
    const { data: runRow } = await admin
      .from('ingestion_runs')
      .insert({
        source_id: source.id,
        started_at: runStart,
        status: 'running',
        triggered_by: triggeredBy,
      })
      .select()
      .single();

    let itemsFound = 0;
    let draftsCreated = 0;
    const updatesCreated = 0;
    let duplicatesSkipped = 0;
    let errorMessage: string | null = null;

    try {
      const targetUrl = source.feed_url ?? source.base_url;
      const allowed = await isAllowedByRobots(targetUrl);
      if (!allowed) {
        throw new Error(`Blocked by robots.txt for ${targetUrl}`);
      }

      const res = await fetch(targetUrl, {
        headers: { 'User-Agent': getCollectorUserAgent() },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${targetUrl}`);
      }

      const html = await res.text();
      let candidateLinks = extractAnchorLinks(html, targetUrl);

      // FreeJobAlert is STRICTLY discovery-only:
      // NEVER copy its article text or images; only extract outbound official links.
      if (source.kind === 'discovery_only') {
        const officialLeads: DiscoveredLink[] = [];
        for (const link of candidateLinks) {
          if (isOfficialGovernmentUrl(link.url)) {
            officialLeads.push({
              url: link.url,
              label: link.label,
              discoverySourceName: source.name.replace(/\s*\(Discovery Only\)/i, ''),
              discoverySourceUrl: targetUrl,
            });
          } else {
            await admin.from('ingestion_items').upsert(
              {
                source_id: source.id,
                external_url: link.url,
                content_hash: await sha256Hex(link.url),
                status: 'unverified_lead',
                notes: 'Discovery lead lacked direct official government URL; not published.',
              },
              { onConflict: 'source_id,external_url,content_hash' }
            );
          }
        }
        candidateLinks = officialLeads;
      }

      itemsFound = candidateLinks.length;

      for (const link of candidateLinks) {
        // Respect robots.txt for every target notification page/PDF
        const linkAllowed = await isAllowedByRobots(link.url);
        if (!linkAllowed) continue;

        const isPdf = link.url.toLowerCase().endsWith('.pdf');
        const linkHash = await sha256Hex(`${source.slug}:${link.url}:${link.label}`);

        const { data: existingItem } = await admin
          .from('ingestion_items')
          .select('id')
          .eq('source_id', source.id)
          .eq('external_url', link.url)
          .eq('content_hash', linkHash)
          .maybeSingle();

        if (existingItem) {
          duplicatesSkipped += 1;
          continue;
        }

        let textForAI = link.label;
        if (!isPdf) {
          const detailRes = await fetch(link.url, {
            headers: { 'User-Agent': getCollectorUserAgent() },
            signal: AbortSignal.timeout(12000),
          }).catch(() => null);
          if (detailRes?.ok) {
            textForAI = stripHtmlToText(await detailRes.text());
          }
        }

        const extracted = await extractVacancyWithAI(textForAI, {
          title: link.label,
          sourceSlug: source.slug,
          officialUrl: link.url,
        });

        // AI failed: skip for now and retry on the next run
        if (!extracted) continue;

        // Don't guess which vacancy a corrigendum belongs to
        if (extracted.is_corrigendum_or_extension) continue;

        // Keep only vacancies with a last date that is today or later
        const endTime = extracted.apply_end_at ? Date.parse(extracted.apply_end_at) : NaN;
        if (Number.isNaN(endTime) || toISTDateKey(new Date(endTime)) < toISTDateKey(new Date())) {
          duplicatesSkipped += 1;
          continue;
        }

        // Canonical key keeps duplicates out across runs
        const canonicalKey = `src:${source.slug}:${await sha256Hex(link.url)}`;

        // Insert as DRAFT for admin verification (never auto-publish)
        const { data: draft, error: draftErr } = await admin
          .from('vacancies')
          .insert({
            canonical_key: canonicalKey,
            status: 'draft',
            is_dummy: false,
            title: extracted.title ?? link.label,
            organisation: extracted.organisation ?? source.name,
            category: extracted.category ?? source.category,
            sub_category: extracted.sub_category ?? source.sub_category,
            description: extracted.description ?? null,
            total_vacancies: extracted.total_vacancies ?? null,
            state_wise_vacancies: extracted.state_wise_vacancies ?? null,
            states: extracted.states ?? [],
            apply_start_at: extracted.apply_start_at ?? null,
            apply_end_at: extracted.apply_end_at ?? null,
            fee_deadline_at: extracted.fee_deadline_at ?? null,
            correction_start_at: extracted.correction_start_at ?? null,
            correction_end_at: extracted.correction_end_at ?? null,
            admit_card_text: extracted.admit_card_text ?? null,
            exam_date_text: extracted.exam_date_text ?? null,
            result_date_text: extracted.result_date_text ?? null,
            age_min: extracted.age_min ?? null,
            age_max: extracted.age_max ?? null,
            age_reference_date: extracted.age_reference_date ?? null,
            age_relaxations: extracted.age_relaxations ?? null,
            education_levels: extracted.education_levels ?? [],
            education_summary: extracted.education_summary ?? null,
            local_languages: extracted.local_languages ?? [],
            physical_standards: extracted.physical_standards ?? null,
            fee_details: extracted.fee_details ?? null,
            selection_stages: extracted.selection_stages ?? [],
            required_documents: extracted.required_documents ?? [],
            pay_level: extracted.pay_level ?? null,
            location: extracted.location ?? null,
            notification_pdf_url: isPdf ? link.url : null,
            official_apply_url: extracted.official_apply_url ?? null,
            official_source_url: link.url,
            source_id: source.id,
            discovery_source_name: link.discoverySourceName ?? null,
            discovery_source_url: link.discoverySourceUrl ?? null,
            extraction_confidence: extracted.confidence_notes ?? null,
            content_hash: linkHash,
          })
          .select('id')
          .single();

        if (!draftErr && draft) {
          draftsCreated += 1;
          await admin.from('ingestion_items').insert({
            source_id: source.id,
            external_url: link.url,
            content_hash: linkHash,
            status: 'processed',
            vacancy_id: draft.id,
          });
        } else {
          duplicatesSkipped += 1;
          await admin.from('ingestion_items').insert({
            source_id: source.id,
            external_url: link.url,
            content_hash: linkHash,
            status: 'skipped_duplicate',
          });
        }
      }

      const emptyRuns = itemsFound === 0 ? (source.consecutive_empty_runs ?? 0) + 1 : 0;
      await admin
        .from('sources')
        .update({
          last_checked_at: new Date().toISOString(),
          last_success_at: new Date().toISOString(),
          robots_checked_at: new Date().toISOString(),
          last_item_count: itemsFound,
          consecutive_failures: 0,
          consecutive_empty_runs: emptyRuns,
          last_error: null,
        })
        .eq('id', source.id);

      if (emptyRuns >= 3) {
        await alertAdminsSourceIssue(
          admin,
          source,
          `Source returned 0 items for ${emptyRuns} consecutive runs. Please inspect its URL or parser.`
        );
      }
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : 'Collector error';
      const failures = (source.consecutive_failures ?? 0) + 1;

      await admin
        .from('sources')
        .update({
          last_checked_at: new Date().toISOString(),
          consecutive_failures: failures,
          last_error: errorMessage,
        })
        .eq('id', source.id);

      if (failures >= 2) {
        await alertAdminsSourceIssue(
          admin,
          source,
          `Failed ${failures} times in a row. Last error: ${errorMessage}`
        );
      }
    }

    if (runRow) {
      await admin
        .from('ingestion_runs')
        .update({
          finished_at: new Date().toISOString(),
          status: errorMessage ? 'failed' : 'success',
          items_found: itemsFound,
          drafts_created: draftsCreated,
          updates_created: updatesCreated,
          duplicates_skipped: duplicatesSkipped,
          error_message: errorMessage,
        })
        .eq('id', runRow.id);
    }

    summary.push({
      source: source.slug,
      itemsFound,
      draftsCreated,
      updatesCreated,
      duplicatesSkipped,
      error: errorMessage,
    });
  }

  return jsonResponse({ ok: true, summary });
});