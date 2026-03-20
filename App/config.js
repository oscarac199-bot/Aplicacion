// config.js — Configuración e inicialización compartida de la aplicación
// Para producción real, reemplaza los valores DEMO con tu proyecto Supabase
(function (global) {
  'use strict';

  const APP_CONFIG = Object.freeze({
    mode: 'demo',
    supabaseUrl: 'https://demo.supabase.co',
    supabaseAnonKey: 'demo-anon-key',
    apiUrl: 'http://localhost:3000'
  });

  let supabaseClient = null;

  function assertConfig() {
    if (!APP_CONFIG.supabaseUrl || !APP_CONFIG.supabaseAnonKey) {
      throw new Error('Falta configurar supabaseUrl o supabaseAnonKey en config.js');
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
