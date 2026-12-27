const DEFAULT_UA =
  Deno.env.get('COLLECTOR_USER_AGENT') ??
  'ApplyGhantiBot/1.0 (+mailto:applyghanti@gmail.com)';

export function getCollectorUserAgent(): string {
  return DEFAULT_UA;
}

/**
 * Checks robots.txt for the target URL before fetching.
 * Uses conservative fail-closed behavior if Disallow matches the path.
 */
export async function isAllowedByRobots(targetUrl: string): Promise<boolean> {
  try {
    const parsed = new URL(targetUrl);
    const robotsUrl = `${parsed.origin}/robots.txt`;
    const res = await fetch(robotsUrl, {
      headers: { 'User-Agent': DEFAULT_UA },
      signal: AbortSignal.timeout(8000),
    });

    if (res.status === 404) return true;
    if (!res.ok) return false;

    const text = await res.text();
    const lines = text.split(/\r?\n/);

    let appliesToUs = false;
    const disallows: string[] = [];
    const allows: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.split('#')[0].trim();
      if (!line) continue;
      const [keyRaw, ...rest] = line.split(':');
      const key = keyRaw.trim().toLowerCase();
      const val = rest.join(':').trim();

      if (key === 'user-agent') {
        const ua = val.toLowerCase();
        appliesToUs = ua === '*' || ua.includes('applyghantibot');
      } else if (appliesToUs && key === 'disallow' && val) {
        disallows.push(val);
      } else if (appliesToUs && key === 'allow' && val) {
        allows.push(val);
      }
    }

    const path = parsed.pathname + parsed.search;
    if (allows.some((a) => path.startsWith(a))) return true;
    if (disallows.some((d) => d === '/' || path.startsWith(d))) return false;
    return true;
  } catch {
    return false;
  }
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
