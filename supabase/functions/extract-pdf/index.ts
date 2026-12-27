import { encodeBase64 } from 'jsr:@std/encoding/base64';
import { corsHeaders, createServiceClient, jsonResponse } from '../_shared/supabaseAdmin.ts';

const MAX_BYTES = 10 * 1024 * 1024;

const PROMPT = `You extract facts from an official Indian job notification PDF.
Use ONLY values stated in the document. Never guess. Use null when missing or unclear.
Return JSON only with these keys:
title, organisation,
category (one of: ssc, upsc, banking, railway, police_defence, state_psc, teaching, psu, other),
sub_category ("railway_rrb", "gramin_bank_rrb" or null),
total_vacancies (number), apply_start_date (YYYY-MM-DD), apply_end_date (YYYY-MM-DD, the latest
extended last date if stated), education_summary, description (2 short sentences), official_apply_url.`;

function isAllowedUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return (
      url.protocol === 'https:' &&
      ['gov.in', 'nic.in', 'bank.in', 'ac.in', 'res.in', 'ibps.in', 'sbi.co.in', 'rbi.org.in'].some(
        (d) => host === d || host.endsWith(`.${d}`)
      )
    );
  } catch {
    return false;
  }
}

// Errors come back with status 200 so the app can show the message
const fail = (error: string) => jsonResponse({ error }, 200);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  // Only signed-in admins may use this
  const admin = createServiceClient();
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth?.user) return jsonResponse({ error: 'Unauthorized' }, 401);
  const { data: profile } = await admin
    .from('profiles')
    .select('role')
    .eq('id', auth.user.id)
    .single();
  if (profile?.role !== 'admin') return jsonResponse({ error: 'Admins only' }, 403);

  try {
    const { url } = await req.json();
    if (typeof url !== 'string' || !isAllowedUrl(url)) {
      return fail('Use an https link from an official website.');
    }

    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) return fail(`The website returned HTTP ${res.status}.`);
    if (!isAllowedUrl(res.url)) return fail('The link redirected to an unofficial website.');

    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length > MAX_BYTES) return fail('PDF is larger than 10 MB.');
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') {
      return fail('This link is not a PDF file.');
    }

    const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
    const ai = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': Deno.env.get('GEMINI_API_KEY') ?? '',
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { inlineData: { mimeType: 'application/pdf', data: encodeBase64(bytes) } },
                { text: PROMPT },
              ],
            },
          ],
          generationConfig: { temperature: 0, responseMimeType: 'application/json' },
        }),
      }
    );
    if (!ai.ok) return fail(`Gemini error ${ai.status}.`);

    const json = await ai.json();
    const fields = JSON.parse(json.candidates?.[0]?.content?.parts?.[0]?.text ?? '');
    return jsonResponse({ fields });
  } catch (err) {
    return fail(err instanceof Error ? err.message : 'Could not read the PDF.');
  }
});
 
