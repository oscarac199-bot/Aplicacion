Go Live Checklist (Web + API + ESP32)

1. Backend (Railway)
- [ ] Servicio desplegado desde carpeta bakend
- [ ] Variables cargadas: PORT, ALLOWED_ORIGIN, SUPABASE_URL, SUPABASE_SERVICE_KEY
- [ ] Healthcheck responde OK: /api/v1/health

2. Frontend (Cloudflare Pages)
- [ ] Carpeta App publicada
- [ ] App/config.js en modo production
- [ ] supabaseUrl y supabaseAnonKey reales
- [ ] apiUrl apuntando al backend publico

3. Autenticacion
- [ ] Registro y login funcionan en dominio publico
- [ ] Rutas privadas redirigen a login sin sesion
- [ ] Logout cierra sesion correctamente

4. ESP32
- [ ] API_URL usa backend publico
- [ ] DEVICE_TOKEN coincide con devices.device_token
- [ ] Llegan lecturas nuevas a tabla readings

5. Operacion 24/7
- [ ] Backend en plan sin sleep
- [ ] SSL activo (https)
- [ ] Uptime monitor activo sobre /api/v1/health
- [ ] Backup/rotacion de claves planificado
