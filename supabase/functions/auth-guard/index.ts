import { corsHeaders, createServiceClient, jsonResponse } from '../_shared/supabaseAdmin.ts';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 6;
const BASE_BLOCK_MS = 60 * 1000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const action = String(body.action ?? 'sign_in');
    const email = String(body.email ?? '').trim().toLowerCase();
    const mode = String(body.mode ?? 'check');
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

    if (!['sign_in', 'sign_up', 'forgot_password'].includes(action)) {
      return jsonResponse({ error: 'Invalid action' }, 400);
    }

    const admin = createServiceClient();
    const key = `${action}:${email || 'anon'}:${ip}`;
    const now = Date.now();

    const { data: existing } = await admin
      .from('auth_rate_limits')
      .select('*')
      .eq('key', key)
      .maybeSingle();

    if (mode === 'record_failure') {
      const firstAt = existing?.window_started_at ? new Date(existing.window_started_at).getTime() : now;
      const resetWindow = now - firstAt > WINDOW_MS;
      const attempts = resetWindow ? 1 : (existing?.attempts ?? 0) + 1;
      const windowStartedAt = resetWindow ? new Date(now).toISOString() : existing.window_started_at;

      let blockedUntil: string | null = null;
      if (attempts >= MAX_ATTEMPTS) {
        const multiplier = Math.min(16, Math.pow(2, attempts - MAX_ATTEMPTS));
        blockedUntil = new Date(now + BASE_BLOCK_MS * multiplier).toISOString();
      }

      await admin.from('auth_rate_limits').upsert({
        key,
        attempts,
        window_started_at: windowStartedAt,
        blocked_until: blockedUntil,
        updated_at: new Date(now).toISOString(),
      });

      return jsonResponse({ recorded: true, attempts, blockedUntil });
    }

    if (existing?.blocked_until) {
      const blockedMs = new Date(existing.blocked_until).getTime();
      if (blockedMs > now) {
        const waitSeconds = Math.ceil((blockedMs - now) / 1000);
        return jsonResponse(
          {
            allowed: false,
            waitSeconds,
            message: `Too many attempts. Please wait ${waitSeconds} seconds before trying again.`,
          },
          429
        );
      }
    }

    return jsonResponse({ allowed: true, waitSeconds: 0 });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Rate limit check error' },
      500
    );
  }
});
