export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export async function sendExpoPushBatch(
  messages: ExpoPushMessage[]
): Promise<{ ok: boolean; ticketIds: string[]; error?: string }> {
  if (messages.length === 0) return { ok: true, ticketIds: [] };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json', 
  };
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers,
    body: JSON.stringify(messages),
  });

  if (!res.ok) {
    return { ok: false, ticketIds: [], error: `Expo Push ${res.status}: ${await res.text()}` };
  }

  const payload = await res.json();
  const ticketIds = Array.isArray(payload.data)
    ? payload.data.map((d: { id?: string }) => d.id ?? '').filter(Boolean)
    : [];
  return { ok: true, ticketIds };
}
