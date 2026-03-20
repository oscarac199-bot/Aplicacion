/**
 * demo-supabase.js
 * Mock de Supabase para simulación en el PC sin credenciales reales.
 * Reemplaza window.supabase.createClient con una implementación falsa
 * que devuelve datos de demostración realistas.
 *
 * Para activar producción real: elimina o comenta la línea
 *   <script src="demo-supabase.js"></script>
 * de los archivos HTML y pon tus credenciales reales en config.js.
 */
(function () {
  'use strict';

  function isDemoEnabled() {
    if (!window.APP_CONFIG) return false;
    return String(window.APP_CONFIG.mode || '').toLowerCase() === 'demo';
  }

  if (!isDemoEnabled()) {
    console.info('[DEMO MODE] Mock desactivado (APP_CONFIG.mode != demo).');
    return;
  }

  var STORAGE_KEYS = {
    users: 'monitoriot-demo-users',
    session: 'monitoriot-demo-session'
  };

  /* ── SESIÓN DE DEMO ────────────────────────────────────────────── */
  const DEFAULT_DEMO_USER = {
    id: 'demo-user-001',
    email: 'demo@monitoriot.com',
    password: 'demo1234'
  };

  /* ── DISPOSITIVOS DE DEMO ──────────────────────────────────────── */
  const DEMO_DEVICES = [
    { id: 'aire-sala',    name: 'Aire Sala Principal', location: 'Sala principal', active: true  },
    { id: 'aire-oficina', name: 'Aire Oficina',         location: 'Oficina',       active: true  },
    { id: 'aire-bodega',  name: 'Aire Bodega',          location: 'Bodega',        active: false }
  ];

  /* ── LECTURA EN TIEMPO REAL (varía en cada poll) ────────────────── */
  function makeReading() {
    const base = { voltage_v: 220, current_a: 3.4, temperature_c: 24.5, power_w: 748 };
    return {
      temperature_c: +(base.temperature_c + (Math.random() - 0.5) * 2).toFixed(1),
      voltage_v:     +(base.voltage_v     + (Math.random() - 0.5) * 4).toFixed(1),
      current_a:     +(base.current_a     + (Math.random() - 0.5) * 0.6).toFixed(2),
      power_w:       +(base.power_w       + (Math.random() - 0.5) * 60).toFixed(0),
      recorded_at:   new Date().toISOString()
    };
  }

  /* ── DATOS HISTÓRICOS PARA RPC ──────────────────────────────────── */
  function generateRpcData(period, fromIso) {
    // period: 'hour' (día), 'day' (semana/mes), 'month' (año)
    const counts = { hour: 24, day: 30, month: 12 };
    const n = counts[period] || 24;
    const fromMs = new Date(fromIso).getTime();
    const step   = (Date.now() - fromMs) / n;

    return Array.from({ length: n }, function (_, i) {
      var t = fromMs + step * i;
      return {
        bucket:         new Date(t).toISOString(),
        voltaje_prom:   +(218 + Math.random() * 6).toFixed(2),
        corriente_prom: +(2.8 + Math.random() * 1.8).toFixed(3),
        temp_promedio:  +(22  + Math.random() * 7).toFixed(1),
        energia_kwh:    +(0.3 + Math.random() * 1.5).toFixed(3),
        potencia_prom:  +(600 + Math.random() * 300).toFixed(1)
      };
    });
  }

  /* ── CONSTRUCTOR DEL FLUENT QUERY BUILDER ───────────────────────── */
  function makeQueryBuilder(table) {
    var _limit  = null;

    function getRows() {
      var rows = [];
      if (table === 'devices')  rows = DEMO_DEVICES.slice();
      if (table === 'readings') rows = [makeReading()];
      if (_limit !== null) rows = rows.slice(0, _limit);
      return rows;
    }

    // El builder es un objeto "thenable" (funciona con await)
    var builder = {
      select:  function () { return this; },
      eq:      function () { return this; },
      order:   function () { return this; },
      limit:   function (n) { _limit = n; return this; },
      // .maybeSingle() → devuelve objeto único (no array)
      maybeSingle: function () {
        var rows = getRows();
        return Promise.resolve({ data: rows[0] !== undefined ? rows[0] : null, error: null });
      },
      // await builder → devuelve { data: array, error: null }
      then: function (onFulfilled, onRejected) {
        return Promise.resolve({ data: getRows(), error: null }).then(onFulfilled, onRejected);
      }
    };

    return builder;
  }

  function loadUsers() {
    try {
      var raw = localStorage.getItem(STORAGE_KEYS.users);
      if (!raw) {
        saveUsers([DEFAULT_DEMO_USER]);
        return [DEFAULT_DEMO_USER];
      }

      var users = JSON.parse(raw);
      if (!Array.isArray(users) || users.length === 0) {
        saveUsers([DEFAULT_DEMO_USER]);
        return [DEFAULT_DEMO_USER];
      }

      return users;
    } catch (err) {
      saveUsers([DEFAULT_DEMO_USER]);
      return [DEFAULT_DEMO_USER];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
  }

  function buildSession(user) {
    return {
      user: { id: user.id, email: user.email },
      access_token: 'demo-token-' + user.id
    };
  }

  function loadSession() {
    try {
      var raw = localStorage.getItem(STORAGE_KEYS.session);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function saveSession(session) {
    if (!session) {
      localStorage.removeItem(STORAGE_KEYS.session);
      return;
    }

    localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
  }

  function findUserByEmail(email) {
    var normalizedEmail = String(email || '').trim().toLowerCase();
    return loadUsers().find(function (user) {
      return user.email.toLowerCase() === normalizedEmail;
    }) || null;
  }

  /* ── CLIENTE MOCK ───────────────────────────────────────────────── */
  function createMockClient() {
    return {
      auth: {
        getSession: function () {
          return Promise.resolve({ data: { session: loadSession() }, error: null });
        },
        signInWithPassword: function (creds) {
          var user = findUserByEmail(creds.email);
          if (!user || user.password !== creds.password) {
            return Promise.resolve({
              data: { session: null, user: null },
              error: { message: 'Correo o contrasena incorrectos.' }
            });
          }

          var session = buildSession(user);
          saveSession(session);
          return Promise.resolve({ data: { session: session, user: session.user }, error: null });
        },
        signUp: function (creds) {
          var normalizedEmail = String(creds.email || '').trim().toLowerCase();
          if (!normalizedEmail || !creds.password) {
            return Promise.resolve({
              data: { session: null, user: null },
              error: { message: 'Correo y contrasena son obligatorios.' }
            });
          }

          if (findUserByEmail(normalizedEmail)) {
            return Promise.resolve({
              data: { session: null, user: null },
              error: { message: 'Ese correo ya esta registrado.' }
            });
          }

          var user = {
            id: 'demo-user-' + Date.now(),
            email: normalizedEmail,
            password: creds.password
          };

          var users = loadUsers();
          users.push(user);
          saveUsers(users);

          var session = buildSession(user);
          saveSession(session);
          return Promise.resolve({ data: { session: session, user: session.user }, error: null });
        },
        signOut: function () {
          saveSession(null);
          return Promise.resolve({ error: null });
        },
        onAuthStateChange: function (cb) {
          var session = loadSession();
          if (session) setTimeout(function () { cb('SIGNED_IN', session); }, 0);
          return { data: { subscription: { unsubscribe: function () {} } } };
        }
      },

      from: function (table) {
        return makeQueryBuilder(table);
      },

      rpc: function (fn, params) {
        if (fn === 'get_consumption_summary') {
          var data = generateRpcData(params.p_period, params.p_from);
          return Promise.resolve({ data: data, error: null });
        }
        return Promise.resolve({ data: [], error: null });
      }
    };
  }

  /* ── OVERRIDE window.supabase ───────────────────────────────────── */
  window.supabase = { createClient: function () { return createMockClient(); } };

  console.info('%c[DEMO MODE] Supabase mock activo — datos de simulación', 'color:#00ff9c;font-weight:bold');
})();
