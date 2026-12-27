import { corsHeaders, createServiceClient, jsonResponse } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return jsonResponse({ error: 'Unauthorized' }, 401);

    const admin = createServiceClient();
    const token = authHeader.replace(/^Bearer\s+/i, '');
    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData.user) return jsonResponse({ error: 'Invalid token' }, 401);

    const { data: profile } = await admin
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .maybeSingle();

    if (profile?.role !== 'admin') {
      return jsonResponse({ error: 'Admin access required' }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const cronSecret = Deno.env.get('CRON_SECRET') ?? '';

    const resp = await fetch(`${supabaseUrl}/functions/v1/collect-vacancies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cron-secret': cronSecret,
      },
      body: JSON.stringify({
        source_slug: body.source_slug ?? null,
        triggered_by: 'admin',
      }),
    });

    const data = await resp.json();
    return jsonResponse(data, resp.status);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Manual trigger failed' },
      500
    );
  }
});
