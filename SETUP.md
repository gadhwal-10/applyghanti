# ApplyGhanti — Setup Guide & Environment Variables

ApplyGhanti is an independent React Native (Expo, TypeScript, Expo Router) + Supabase app for Indian job seekers to discover verified government vacancies, check eligibility, and track government or private job applications.

> **Disclaimer**: ApplyGhanti is **not** a government app and is not affiliated with any government entity. All dates are displayed and evaluated in **IST (`Asia/Kolkata`)**.

---

## 1. Prerequisites
- Node.js 20+ and npm
- [Expo CLI](https://docs.expo.dev/) & EAS CLI (for push notification tokens and device builds)
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- A Supabase project
- A [Resend](https://resend.com) account (for alert emails & custom SMTP)
- An AI API key (Gemini recommended; OpenAI or Anthropic supported)

---

## 2. Install App Dependencies

```bash
npm install
cp .env.example .env
```

Fill `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, and `EXPO_PUBLIC_EAS_PROJECT_ID` in `.env`.

> Never place `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `CRON_SECRET`, or AI API keys in `.env` or any `EXPO_PUBLIC_*` variable.

---

## 3. Set Up Supabase Database, RLS & Storage

1. Link your project and push migrations (`0001`–`0006`):
   ```bash
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   ```
2. *(Optional, testing only)* Load clearly labeled `[DUMMY]` records:
   ```bash
   psql "$DATABASE_URL" -f supabase/seed/dummy_vacancies.sql
   ```
   **Before production launch**, remove test records:
   ```sql
   DELETE FROM public.vacancies WHERE is_dummy = true;
   ```
3. Enable `pg_cron` and `pg_net` in **Supabase Dashboard → Database → Extensions** (if not enabled automatically by migration `0006`).
4. Add Vault secrets required by `0006_cron_schedules.sql`:
   ```sql
   select vault.create_secret('https://YOUR_PROJECT_REF.supabase.co', 'project_url');
   select vault.create_secret('YOUR_LONG_RANDOM_CRON_SECRET', 'cron_secret');
   ```
   Scheduled cron times (UTC → IST):
   - `collect-vacancies`: `30 0,6,12,16 * * *` (06:00, 12:00, 18:00, 22:00 IST)
   - `dispatch-notifications`: `*/30 * * * *` (every 30 minutes)

---

## 4. Configure Auth Deep Links & Custom SMTP

### Deep Links (Email Verification & Reset Password)
In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL**: `applyghanti://auth/callback`
- **Redirect URLs**:
  - `applyghanti://reset-password`
  - `applyghanti://verify-email`
  - `applyghanti://auth/callback`

### Custom SMTP (for Auth Emails)
In **Supabase Dashboard → Authentication → SMTP Settings**, enable Custom SMTP:
- **Recommended (Resend with verified domain)**:
  - Host: `smtp.resend.com`
  - Port: `465`
  - Username: `resend`
  - Password: `<RESEND_API_KEY>`
  - Sender email: `notifications@yourdomain.com` (domain verified in Resend)
  - Sender name: `ApplyGhanti`
- **Note on `applyghanti@gmail.com`**: Resend cannot verify `@gmail.com` as a sending domain due to DMARC/SPF. Verify a domain you own in Resend and set `RESEND_REPLY_TO=applyghanti@gmail.com`. (For small-scale testing only, Gmail SMTP with a Google App Password works, subject to Google's daily sending limits.)

### Auth Rate Limits
Supabase Auth includes built-in email/IP rate limits. In addition, the app enforces client-side cooldowns (`src/features/auth/rateLimit.ts`) and the `auth-guard` Edge Function (`public.auth_rate_limits`).

---

## 5. Set Server Secrets & Deploy Edge Functions

```bash
supabase secrets set \
  CRON_SECRET="YOUR_LONG_RANDOM_CRON_SECRET" \
  AI_PROVIDER="gemini" \
  GEMINI_API_KEY="YOUR_GEMINI_API_KEY" \
  GEMINI_MODEL="gemini-2.5-flash" \
  RESEND_API_KEY="re_xxxxxxxxx" \
  RESEND_FROM_EMAIL="ApplyGhanti <notifications@yourdomain.com>" \
  RESEND_REPLY_TO="applyghanti@gmail.com" \
  COLLECTOR_USER_AGENT="ApplyGhantiBot/1.0 (+mailto:applyghanti@gmail.com)"

supabase functions deploy delete-account
supabase functions deploy auth-guard
supabase functions deploy collect-vacancies --no-verify-jwt
supabase functions deploy dispatch-notifications --no-verify-jwt
supabase functions deploy admin-trigger-collect
```

---

## 6. Create Your First Admin Account

1. Sign up normally in the app and verify your email.
2. Promote your user in **Supabase SQL Editor** (clients cannot modify `profiles.role` because of the `prevent_role_escalation` trigger):
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE email = 'your-admin@email.com';
   ```
3. Sign out and back in; **Admin Console** will appear in **Profile & Settings**.

---

## 7. Run Locally & Run Tests

```bash
npm run typecheck   # TypeScript strict check
npm test            # Jest unit tests (IST utils, eligibility engine, RRB separation filters)
npm start           # Start Expo dev server
```

> **Push notifications**: Expo push tokens require a physical iOS/Android device and an EAS `projectId` set in `app.json` / `EXPO_PUBLIC_EAS_PROJECT_ID`.

---

## 8. Complete Environment Variable List

### Client (`.env` — bundled in app, public only)
| Variable | Required | Description |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase public anon key (safe with RLS) |
| `EXPO_PUBLIC_APP_SCHEME` | Yes | Deep-link scheme (`applyghanti`) |
| `EXPO_PUBLIC_EAS_PROJECT_ID` | For push | EAS project ID for Expo push tokens |

### Server (`supabase secrets set` — NEVER in app)
| Variable | Required | Description |
|---|---|---|
| `SUPABASE_URL` | Auto | Provided automatically by Supabase Edge Functions |
| `SUPABASE_SERVICE_ROLE_KEY` | Auto | Provided automatically by Supabase Edge Functions |
| `CRON_SECRET` | Yes | Shared secret matching Vault `cron_secret` |
| `AI_PROVIDER` | Yes | `gemini` (default), `openai`, or `anthropic` |
| `GEMINI_API_KEY` | If Gemini | Google AI Studio / Vertex API key |
| `GEMINI_MODEL` | No | Default: `gemini-2.5-flash` |
| `OPENAI_API_KEY` | If OpenAI | OpenAI API key |
| `OPENAI_MODEL` | No | Default: `gpt-4o-mini` |
| `ANTHROPIC_API_KEY` | If Anthropic | Anthropic API key |
| `ANTHROPIC_MODEL` | No | Default: `claude-3-5-sonnet-latest` |
| `RESEND_API_KEY` | Yes | Resend API key for alert emails |
| `RESEND_FROM_EMAIL` | Yes | Verified sender, e.g. `ApplyGhanti <notifications@yourdomain.com>` |
| `RESEND_REPLY_TO` | Yes | Reply-to email (`applyghanti@gmail.com`) |
| `EXPO_ACCESS_TOKEN` | No | Optional Expo Push API access token |
| `COLLECTOR_USER_AGENT` | No | Polite User-Agent sent when respecting `robots.txt` |

---

## 9. Sources & Compliance Reminders
- **Official sources seeded**: `ssc`, `upsc`, `ibps`, `ibps_rrb` (`gramin_bank_rrb`), `rrb_railway` (`railway_rrb`).
- **Adding state boards later**: Insert a row into `public.sources` (via SQL or Admin) with `kind = 'official'` and its official `base_url` / `feed_url`.
- **FreeJobAlert.com**: Configured as `kind = 'discovery_only'`. Checks `robots.txt`, never copies article text/images, only stores outbound official `.gov.in` / `.nic.in` / board leads, and requires admin verification against the official notification before publishing. Attribution is automatically shown wherever `discovery_source_name` is set.
