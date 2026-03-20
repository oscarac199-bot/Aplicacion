'use strict';

require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const { createClient } = require('@supabase/supabase-js');

// ── Validar variables de entorno obligatorias ──────────────────────
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
  console.error('[ERROR] Faltan SUPABASE_URL o SUPABASE_SERVICE_KEY en .env');
  process.exit(1);
}

const app = express();

// ── Middleware ─────────────────────────────────────────────────────
app.use(express.json({ limit: '16kb' }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));

// ── Cliente Supabase con service_role (bypasa RLS) ────────────────
// Esta clave NUNCA sale del backend.
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// ── GET /api/v1/health ─ ping de salud ────────────────────────────
app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'ok', ts: new Date().toISOString() });
});

// ── POST /api/v1/readings ─ recibe datos de la ESP32 ─────────────
//
// Headers esperados:
//   Authorization: Bearer <device_token>
//   Content-Type: application/json
//
// Body esperado (campos requeridos marcados con *):
//   {
//     "voltage_v": 220.3,       *
//     "current_a": 5.2,         *
//     "temperature_c": 28.5,
//     "power_w": 1145.6,
//     "energy_wh_accum": 12.4
//   }
app.post('/api/v1/readings', async (req, res) => {
  // 1. Extraer y validar token
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (!token) {
    return res.status(401).json({ error: 'Token de dispositivo requerido' });
  }

  // 2. Buscar dispositivo por device_token
  const { data: device, error: devErr } = await supabase
    .from('devices')
    .select('id, active')
    .eq('device_token', token)
    .maybeSingle();

  if (devErr || !device) {
    return res.status(401).json({ error: 'Token de dispositivo inválido' });
  }

  if (!device.active) {
    return res.status(403).json({ error: 'Dispositivo inactivo' });
  }

  // 3. Validar campos del body
  const { temperature_c, voltage_v, current_a, power_w, energy_wh_accum } = req.body;

  if (typeof voltage_v !== 'number' || typeof current_a !== 'number') {
    return res.status(400).json({
      error: 'voltage_v y current_a son requeridos y deben ser números'
    });
  }

  // 4. Insertar lectura en base de datos
  const { error: insertErr } = await supabase.from('readings').insert({
    device_id:       device.id,
    temperature_c:   typeof temperature_c   === 'number' ? temperature_c   : null,
    voltage_v,
    current_a,
    power_w:         typeof power_w         === 'number' ? power_w         : null,
    energy_wh_accum: typeof energy_wh_accum === 'number' ? energy_wh_accum : null
  });

  if (insertErr) {
    console.error('[readings] insert error:', insertErr.message);
    return res.status(500).json({ error: 'Error al guardar la lectura' });
  }

  return res.status(201).json({ ok: true });
});

// ── Iniciar servidor ───────────────────────────────────────────────
const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`[API] Corriendo en puerto ${PORT}`);
});
