-- ================================================================
-- SCHEMA: Monitor IoT de Aires Acondicionados
-- Ejecutar en: Supabase > SQL Editor > New Query
-- ================================================================

-- ── TABLA: Dispositivos (un equipo = una ESP32 + sensores) ────────
CREATE TABLE IF NOT EXISTS public.devices (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id       UUID        REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name          TEXT        NOT NULL,          -- "Aire 1", "Aire 2"
  location      TEXT,                          -- "Sala", "Cuarto"
  device_token  TEXT        UNIQUE NOT NULL,   -- token secreto del ESP32
  active        BOOLEAN     DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── TABLA: Lecturas de sensores ───────────────────────────────────
CREATE TABLE IF NOT EXISTS public.readings (
  id              BIGSERIAL   PRIMARY KEY,
  device_id       UUID        REFERENCES public.devices(id) ON DELETE CASCADE NOT NULL,
  temperature_c   FLOAT,
  voltage_v       FLOAT       NOT NULL,
  current_a       FLOAT       NOT NULL,
  power_w         FLOAT,
  energy_wh_accum FLOAT,
  recorded_at     TIMESTAMPTZ DEFAULT NOW()
);

-- Índice para acelerar consultas por dispositivo y tiempo
CREATE INDEX IF NOT EXISTS idx_readings_device_time
  ON public.readings(device_id, recorded_at DESC);

-- ── ROW LEVEL SECURITY ────────────────────────────────────────────
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.readings ENABLE ROW LEVEL SECURITY;

-- Un usuario solo ve y modifica sus propios dispositivos
CREATE POLICY "devices_user_own" ON public.devices
  FOR ALL
  USING   (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Un usuario autenticado solo lee lecturas de sus dispositivos
CREATE POLICY "readings_select_own" ON public.readings
  FOR SELECT
  USING (
    device_id IN (
      SELECT id FROM public.devices WHERE user_id = auth.uid()
    )
  );

-- Solo el backend (service_role) puede insertar lecturas.
-- service_role ya bypasea RLS automáticamente en Supabase;
-- esta política bloquea inserciones no autorizadas desde el cliente.
CREATE POLICY "readings_deny_client_insert" ON public.readings
  FOR INSERT
  WITH CHECK (false);

-- ── FUNCIÓN: Resumen de consumo agrupado por período ─────────────
-- Llamada desde el frontend: supabase.rpc('get_consumption_summary', {...})
CREATE OR REPLACE FUNCTION public.get_consumption_summary(
  p_device_id UUID,
  p_period    TEXT,       -- 'hour', 'day', 'week', 'month'
  p_from      TIMESTAMPTZ
)
RETURNS TABLE (
  bucket          TIMESTAMPTZ,
  energia_kwh     FLOAT,
  temp_promedio   FLOAT,
  temp_max        FLOAT,
  voltaje_prom    FLOAT,
  corriente_prom  FLOAT,
  potencia_prom   FLOAT
)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT
    date_trunc(p_period, r.recorded_at)               AS bucket,
    ROUND(CAST(
      (MAX(r.energy_wh_accum) - MIN(r.energy_wh_accum)) / 1000.0
    AS NUMERIC), 4)::FLOAT                            AS energia_kwh,
    ROUND(CAST(AVG(r.temperature_c) AS NUMERIC), 2)::FLOAT  AS temp_promedio,
    ROUND(CAST(MAX(r.temperature_c) AS NUMERIC), 2)::FLOAT  AS temp_max,
    ROUND(CAST(AVG(r.voltage_v)     AS NUMERIC), 2)::FLOAT  AS voltaje_prom,
    ROUND(CAST(AVG(r.current_a)     AS NUMERIC), 3)::FLOAT  AS corriente_prom,
    ROUND(CAST(AVG(r.power_w)       AS NUMERIC), 2)::FLOAT  AS potencia_prom
  FROM public.readings r
  INNER JOIN public.devices d ON d.id = r.device_id
  WHERE r.device_id = p_device_id
    AND d.user_id   = auth.uid()    -- seguridad: solo datos propios
    AND r.recorded_at >= p_from
  GROUP BY date_trunc(p_period, r.recorded_at)
  ORDER BY 1;
$$;

-- Permitir que los usuarios autenticados llamen la función
GRANT EXECUTE ON FUNCTION public.get_consumption_summary TO authenticated;
