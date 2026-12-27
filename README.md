# ApplyGhanti 🔔

An Android app to track government and banking vacancies, save and mark applications, and get reminders before deadlines.

> Not a government app. Always verify details on the official notification.

## Screenshots

| Vacancies | My Applications | Custom Jobs |
|:---:|:---:|:---:|
| <img width="250" alt="Vacancies" src="https://github.com/user-attachments/assets/43755e6d-ecd2-4b28-a00c-6f6385c51ee5" /> | <img width="250" alt="My Applications" src="https://github.com/user-attachments/assets/c86f5f0a-df7c-494a-bf8b-492a5a329897" /> | <img width="250" alt="Custom Jobs" src="https://github.com/user-attachments/assets/dfe6f3a6-4e93-4326-a58b-ab2c36fa6002" /> |

## Features

- Browse **Open**, **Closing soon** and **Upcoming** vacancies, with search and filters
- Save vacancies and track application status
- Add your own custom jobs with deadlines
- Push and email notifications
- Email sign-up, sign-in and password reset
- Admin console: review drafts, add vacancies, and fill the form from an official PDF link using AI
- Automatic collector for supported official sources (drafts need admin approval)

## Tech stack

- **App:** React Native, Expo (SDK 53), Expo Router, TypeScript
- **Backend:** Supabase (Postgres, Auth, Row Level Security, Edge Functions, scheduled jobs)
- **AI:** Gemini for reading notifications
- **Notifications:** Firebase Cloud Messaging via Expo, Resend for email
- **Builds:** EAS Build and EAS Update

## Monitoring

<img width="800" height="400" alt="Grafana" src="https://github.com/user-attachments/assets/2a8554b4-d396-446e-8ae4-ee94df194f57" />


Grafana dashboard tracking new users, notifications, vacancy status and collector runs, using read-only database views.


## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Supabase URL and publishable key.
3. Put server secrets (Gemini, Resend, cron secret) in `supabase/.env`. Never commit this file.
4. Set up the backend:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push --remote
   npx supabase secrets set --env-file supabase/.env
   npx supabase functions deploy collect-vacancies --no-verify-jwt
   npx supabase functions deploy dispatch-notifications --no-verify-jwt
   npx supabase functions deploy admin-trigger-collect
   npx supabase functions deploy extract-pdf
   npx supabase functions deploy delete-account
   npx supabase functions deploy auth-guard
   ```
5. Run the app:
   ```bash
   npx expo start
   ```
   Push notifications need a development or APK build, not Expo Go.

See `SETUP.md` for more details.

## Build and update

```bash
# New APK (icon, app name or native changes)
npx eas-cli@latest build -p android --profile preview

# Screen or logic changes only
npx eas-cli@latest update --channel preview --message "what changed"
```

## Known limitations

- The collector can't read JavaScript-rendered sites, PDF contents, or pages blocked by `robots.txt`.
- Emails to other users need a verified domain in Resend.

## Author

**Aryan Gadhwal** · [Portfolio](https://aryan-gadhwal-portfolio.vercel.app)
