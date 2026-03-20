// Copia este archivo como config.js para entorno de produccion
(function (global) {
  'use strict';

  const APP_CONFIG = Object.freeze({
    mode: 'production',
    supabaseUrl: 'https://TU-PROYECTO.supabase.co',
    supabaseAnonKey: 'TU_SUPABASE_ANON_KEY',
    apiUrl: 'https://TU_BACKEND_PUBLICO'
  });

  let supabaseClient = null;

  function assertConfig() {
    if (!APP_CONFIG.supabaseUrl || !APP_CONFIG.supabaseAnonKey || !APP_CONFIG.apiUrl) {
      throw new Error('Falta configurar supabaseUrl, supabaseAnonKey o apiUrl en config.js');
    }
  }

  function assertSupabaseSdk() {
    if (!global.supabase || typeof global.supabase.createClient !== 'function') {
      throw new Error('La libreria de Supabase no esta cargada o no expone createClient');
    }
  }

  function getSupabaseClient() {
    if (supabaseClient) return supabaseClient;

    assertConfig();
    assertSupabaseSdk();
    supabaseClient = global.supabase.createClient(APP_CONFIG.supabaseUrl, APP_CONFIG.supabaseAnonKey);
    return supabaseClient;
  }

  function isDemoMode() {
    return String(APP_CONFIG.mode || '').toLowerCase() === 'demo';
  }

  global.APP_CONFIG = APP_CONFIG;
  global.APP_SERVICES = Object.freeze({
    getSupabaseClient: getSupabaseClient,
    isDemoMode: isDemoMode
  });
})(window);
