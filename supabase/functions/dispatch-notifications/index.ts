import {
  corsHeaders,
  createServiceClient,
  jsonResponse,
  verifyCronSecret,
} from '../_shared/supabaseAdmin.ts';
import { formatISTDateTime, toISTDateKey } from '../_shared/ist.ts';
import { sendEmailViaResend } from '../_shared/email.ts';
import { sendExpoPushBatch } from '../_shared/push.ts';

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildReminderEmail(title: string, deadlineIST: string, applyUrl: string | null) {
  const safeTitle = escapeHtml(title);
  const safeDeadline = escapeHtml(deadlineIST);
  const linkBlock = applyUrl
    ? `<p><a href="${escapeHtml(applyUrl)}" style="background:#1D4ED8;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block;">Open Official Apply Link</a></p>`
    : `<p>Check the official notification in ApplyGhanti for the apply link.</p>`;

  return {
    subject: `Reminder: ${title} — deadline ${deadlineIST}`,
    text: `${title}\nDeadline: ${deadlineIST}\n${applyUrl ? `Apply: ${applyUrl}` : 'Open ApplyGhanti to check details.'}\n\n(Sent by ApplyGhanti — not a government app. Always verify on the official notification.)`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:560px;line-height:1.5;">
      <h2 style="margin-bottom:8px;">${safeTitle}</h2>
      <p><strong>Deadline:</strong> ${safeDeadline}</p>
      ${linkBlock}
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
      <p style="font-size:12px;color:#64748b;">Sent by ApplyGhanti (independent app, not affiliated with any government entity). Manage preferences in Profile → Notification Settings.</p>
    </div>`,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (!verifyCronSecret(req)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const admin = createServiceClient();
  const now = new Date();
  const threeDaysAheadIso = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const nowIso = now.toISOString();
  const stats = { queued: 0, pushSent: 0, emailSent: 0, skipped: 0, errors: 0 };

  try {
    // 1. Saved government vacancies within 3 days of deadline (not marked Applied)
    const { data: savedApps } = await admin
      .from('applications')
      .select(
        'user_id, vacancy_id, status, vacancies!inner(id, title, organisation, apply_end_at, official_apply_url, status)'
      )
      .eq('status', 'saved')
      .eq('vacancies.status', 'approved')
      .gte('vacancies.apply_end_at', nowIso)
      .lte('vacancies.apply_end_at', threeDaysAheadIso);

    for (const row of savedApps ?? []) {
      const vac = row.vacancies as unknown as {
        id: string;
        title: string;
        apply_end_at: string;
        official_apply_url: string | null;
      };
      const endKey = toISTDateKey(vac.apply_end_at);
      const deadlineLabel = formatISTDateTime(vac.apply_end_at);
      const { error } = await admin.from('notifications').insert({
        user_id: row.user_id,
        type: 'deadline_3d',
        title: `3 days left: ${vac.title}`,
        body: `Deadline is ${deadlineLabel}. You saved this vacancy and have not marked it Applied yet.`,
        vacancy_id: vac.id,
        action_url: vac.official_apply_url,
        metadata: { deadline_ist: deadlineLabel, official_apply_url: vac.official_apply_url },
        dedupe_key: `deadline_3d:vacancy:${vac.id}:${endKey}`,
      });
      if (!error) stats.queued += 1;
    }

    // 2. Saved custom jobs within 3 days of deadline (not marked Applied & not archived)
    const { data: customJobs } = await admin
      .from('custom_jobs')
      .select('id, user_id, company, role, job_url, apply_deadline_at')
      .eq('is_applied', false)
      .eq('is_archived', false)
      .gte('apply_deadline_at', nowIso)
      .lte('apply_deadline_at', threeDaysAheadIso);

    for (const job of customJobs ?? []) {
      if (!job.apply_deadline_at) continue;
      const endKey = toISTDateKey(job.apply_deadline_at);
      const deadlineLabel = formatISTDateTime(job.apply_deadline_at);
      const title = `${job.role} at ${job.company}`;
      const { error } = await admin.from('notifications').insert({
        user_id: job.user_id,
        type: 'deadline_3d',
        title: `3 days left: ${title}`,
        body: `Deadline is ${deadlineLabel}. You have not marked this job Applied yet.`,
        custom_job_id: job.id,
        action_url: job.job_url,
        metadata: { deadline_ist: deadlineLabel, official_apply_url: job.job_url },
        dedupe_key: `deadline_3d:custom:${job.id}:${endKey}`,
      });
      if (!error) stats.queued += 1;
    }

    // 3. Saved upcoming vacancies that just opened
    const { data: openTracked } = await admin
      .from('applications')
      .select(
        'user_id, vacancy_id, vacancies!inner(id, title, apply_start_at, official_apply_url, status)'
      )
      .in('status', ['saved'])
      .eq('vacancies.status', 'approved')
      .lte('vacancies.apply_start_at', nowIso)
      .gte('vacancies.apply_start_at', new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString());

    for (const row of openTracked ?? []) {
      const vac = row.vacancies as unknown as {
        id: string;
        title: string;
        apply_start_at: string;
        official_apply_url: string | null;
      };
      const startKey = toISTDateKey(vac.apply_start_at);
      const { error } = await admin.from('notifications').insert({
        user_id: row.user_id,
        type: 'applications_open',
        title: `Applications open: ${vac.title}`,
        body: `Applications opened on ${formatISTDateTime(vac.apply_start_at)}.`,
        vacancy_id: vac.id,
        action_url: vac.official_apply_url,
        metadata: { official_apply_url: vac.official_apply_url },
        dedupe_key: `applications_open:${vac.id}:${startKey}`,
      });
      if (!error) stats.queued += 1;
    }

    // 4. Recent approved corrigenda / admit card / exam / result updates -> notify trackers
    const recentSince = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();
    const { data: recentUpdates } = await admin
      .from('vacancy_updates')
      .select('id, vacancy_id, update_type, title, summary, source_url, pdf_url')
      .eq('status', 'approved')
      .gte('reviewed_at', recentSince);

    for (const upd of recentUpdates ?? []) {
      const { data: trackers } = await admin
        .from('applications')
        .select('user_id')
        .eq('vacancy_id', upd.vacancy_id);

      const notifType =
        upd.update_type === 'admit_card'
          ? 'admit_card'
          : upd.update_type === 'exam_date'
          ? 'exam_date'
          : upd.update_type === 'result'
          ? 'result_date'
          : 'date_change';

      for (const tr of trackers ?? []) {
        const { error } = await admin.from('notifications').insert({
          user_id: tr.user_id,
          type: notifType,
          title: upd.title,
          body: upd.summary ?? 'An update was published for a vacancy you track.',
          vacancy_id: upd.vacancy_id,
          action_url: upd.pdf_url ?? upd.source_url,
          metadata: { update_id: upd.id, official_apply_url: upd.pdf_url ?? upd.source_url },
          dedupe_key: `date_change:${upd.vacancy_id}:${upd.id}`,
        });
        if (!error) stats.queued += 1;
      }
    }

    // 5. Deliver any notifications lacking push/email delivery records
    const { data: pendingNotifs } = await admin
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(150);

    for (const n of pendingNotifs ?? []) {
      const [{ data: existingDeliveries }, { data: pref }, { data: profile }, { data: tokens }] =
        await Promise.all([
          admin.from('notification_deliveries').select('channel').eq('notification_id', n.id),
          admin
            .from('notification_preferences')
            .select('push_enabled, email_enabled')
            .eq('user_id', n.user_id)
            .maybeSingle(),
          admin.from('profiles').select('email').eq('id', n.user_id).maybeSingle(),
          admin
            .from('push_tokens')
            .select('expo_push_token')
            .eq('user_id', n.user_id)
            .eq('is_active', true),
        ]);

      const doneChannels = new Set((existingDeliveries ?? []).map((d) => d.channel));
      const pushEnabled = pref?.push_enabled ?? true;
      const emailEnabled = pref?.email_enabled ?? true;

      // Push channel
      if (!doneChannels.has('push')) {
        if (!pushEnabled || !tokens || tokens.length === 0) {
          await admin.from('notification_deliveries').insert({
            notification_id: n.id,
            channel: 'push',
            status: 'skipped',
          });
          stats.skipped += 1;
        } else {
          const result = await sendExpoPushBatch(
            tokens.map((t) => ({
              to: t.expo_push_token,
              title: n.title,
              body: n.body,
              data: {
                vacancy_id: n.vacancy_id,
                custom_job_id: n.custom_job_id,
                type: n.type,
              },
            }))
          );
          await admin.from('notification_deliveries').insert({
            notification_id: n.id,
            channel: 'push',
            status: result.ok ? 'sent' : 'failed',
            provider_id: result.ticketIds[0] ?? null,
            error_message: result.error ?? null,
            sent_at: result.ok ? new Date().toISOString() : null,
          });
          if (result.ok) stats.pushSent += 1;
          else stats.errors += 1;
        }
      }

      // Email channel
      if (!doneChannels.has('email')) {
        if (!emailEnabled || !profile?.email) {
          await admin.from('notification_deliveries').insert({
            notification_id: n.id,
            channel: 'email',
            status: 'skipped',
          });
          stats.skipped += 1;
        } else {
          const deadlineLabel = String(n.metadata?.deadline_ist ?? 'See notification');
          const applyUrl = (n.metadata?.official_apply_url as string | null) ?? n.action_url;
          const emailPayload = buildReminderEmail(n.title, deadlineLabel, applyUrl);
          const result = await sendEmailViaResend({ to: profile.email, ...emailPayload });

          await admin.from('notification_deliveries').insert({
            notification_id: n.id,
            channel: 'email',
            status: result.ok ? 'sent' : 'failed',
            provider_id: result.id ?? null,
            error_message: result.error ?? null,
            sent_at: result.ok ? new Date().toISOString() : null,
          });
          if (result.ok) stats.emailSent += 1;
          else stats.errors += 1;
        }
      }
    }

    return jsonResponse({ ok: true, stats });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Notification dispatch failed', stats },
      500
    );
  }
});
