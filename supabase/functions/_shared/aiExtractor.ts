export interface ExtractedVacancyFields {
  title: string | null;
  organisation: string | null;
  category:
    | 'ssc'
    | 'upsc'
    | 'banking'
    | 'railway'
    | 'police_defence'
    | 'state_psc'
    | 'teaching'
    | 'psu'
    | 'other'
    | null;
  sub_category: string | null;
  description: string | null;
  total_vacancies: number | null;
  state_wise_vacancies: Array<{ state: string; count: number | null; notes?: string | null }> | null;
  states: string[];
  apply_start_at: string | null;
  apply_end_at: string | null;
  fee_deadline_at: string | null;
  correction_start_at: string | null;
  correction_end_at: string | null;
  admit_card_text: string | null;
  exam_date_text: string | null;
  result_date_text: string | null;
  age_min: number | null;
  age_max: number | null;
  age_reference_date: string | null;
  age_relaxations: Record<string, number | string | null> | null;
  education_levels: string[];
  education_summary: string | null;
  local_languages: string[];
  physical_standards: Array<{
    gender: 'male' | 'female' | 'other' | 'all';
    category: 'general' | 'obc_ncl' | 'sc' | 'st' | 'ews' | 'all';
    height_cm: number | null;
    weight_kg: number | null;
    chest_unexpanded_cm: number | null;
    chest_expanded_cm: number | null;
    notes?: string | null;
  }> | null;
  fee_details: Record<string, string | null> | null;
  selection_stages: string[];
  required_documents: string[];
  pay_level: string | null;
  location: string | null;
  official_apply_url: string | null;
  is_corrigendum_or_extension: boolean;
  update_type: 'extension' | 'corrigendum' | 'admit_card' | 'exam_date' | 'result' | null;
  confidence_notes: Record<string, string>;
}

const SYSTEM_PROMPT = `You extract structured facts from OFFICIAL Indian government job notifications.
STRICT RULES:
1. Extract ONLY values explicitly stated in the provided official text.
2. NEVER guess, infer, estimate, or fill in typical/default values. If a field is missing, unclear, or ambiguous, return null (or [] for arrays).
3. All date/time strings should preserve IST (+05:30) as ISO-8601 when explicitly specified (e.g. "2026-12-30T23:59:00+05:30"). If only a date is known, use "YYYY-MM-DD".
4. Distinguish "Railway RRB" (sub_category: "railway_rrb", category: "railway") from "Gramin Bank RRB / IBPS RRB" (sub_category: "gramin_bank_rrb", category: "banking").
5. Return valid JSON ONLY matching the requested keys, with no markdown fences or commentary.`;

function safeParseJson(raw: string): ExtractedVacancyFields | null {
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned) as ExtractedVacancyFields;
  } catch {
    return null;
  }
}

export async function extractVacancyWithAI(
  sourceText: string,
  hint: { title?: string; sourceSlug: string; officialUrl: string }
): Promise<ExtractedVacancyFields | null> {
  const provider = (Deno.env.get('AI_PROVIDER') ?? 'gemini').toLowerCase();
  const clipped = sourceText.slice(0, 28000);
  const userPrompt = `Source slug: ${hint.sourceSlug}
Official URL: ${hint.officialUrl}
Title hint: ${hint.title ?? 'unknown'}

Extract JSON object with keys: title, organisation, category, sub_category, description, total_vacancies, state_wise_vacancies, states, apply_start_at, apply_end_at, fee_deadline_at, correction_start_at, correction_end_at, admit_card_text, exam_date_text, result_date_text, age_min, age_max, age_reference_date, age_relaxations, education_levels, education_summary, local_languages, physical_standards, fee_details, selection_stages, required_documents, pay_level, location, official_apply_url, is_corrigendum_or_extension, update_type, confidence_notes.

OFFICIAL TEXT:
${clipped}`;

  if (provider === 'openai') {
    const apiKey = Deno.env.get('OPENAI_API_KEY') ?? '';
    if (!apiKey) return null;
    const model = Deno.env.get('OPENAI_MODEL') ?? 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return safeParseJson(json.choices?.[0]?.message?.content ?? '');
  }

  if (provider === 'anthropic') {
    const apiKey = Deno.env.get('ANTHROPIC_API_KEY') ?? '';
    if (!apiKey) return null;
    const model = Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-3-5-sonnet-latest';
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        temperature: 0,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return safeParseJson(json.content?.[0]?.text ?? '');
  }

  // Default: Gemini
  const apiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
  if (!apiKey) return null;
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.5-flash';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
        },
      }),
    }
  );
  if (!res.ok) return null;
  const json = await res.json();
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  return safeParseJson(text);
}
