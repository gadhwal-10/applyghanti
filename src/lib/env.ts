export const ENV = {
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  APP_SCHEME: process.env.EXPO_PUBLIC_APP_SCHEME ?? 'applyghanti',
  EAS_PROJECT_ID: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '',
};

export const isSupabaseConfigured =
  Boolean(ENV.SUPABASE_URL) &&
  Boolean(ENV.SUPABASE_ANON_KEY) &&
  !ENV.SUPABASE_URL.includes('YOUR_PROJECT_REF');
