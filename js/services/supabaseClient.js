(function () {
  const {
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  } = window.AppConfig;

  const isSupabaseConfigured =
    typeof window.supabase !== 'undefined' &&
    SUPABASE_URL &&
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('YOUR_PROJECT_ID') &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_ANON_KEY.includes(
      'YOUR_ANON_PUBLIC_KEY'
    );

  const client = isSupabaseConfigured
    ? window.supabase.createClient(
        SUPABASE_URL.trim(),
        SUPABASE_ANON_KEY.trim()
      )
    : null;

  window.AppServices = window.AppServices || {};

  window.AppServices.supabaseClient = client;
})();