Despliegue permanente por Internet (Railway + Cloudflare Pages)

Objetivo: dejar web + API funcionando 24/7 para usuarios y ESP32.

1) Publicar backend en Railway (siempre encendido)

Subir carpeta bakend con estos archivos:
- bakend/server.js
- bakend/package.json
- bakend/.env.example

En Railway:
1. Crear proyecto nuevo desde repositorio o upload.
2. Seleccionar la carpeta bakend como servicio.
3. En Variables, cargar:
	- PORT=3000
	- ALLOWED_ORIGIN=https://TU_FRONTEND_PUBLICO.pages.dev
	- SUPABASE_URL=https://TU-PROYECTO.supabase.co
	- SUPABASE_SERVICE_KEY=TU_SERVICE_ROLE_KEY
4. Deploy.
5. Verificar healthcheck en:
	- https://TU_BACKEND_PUBLICO/api/v1/health

2) Publicar frontend en Cloudflare Pages

Subir carpeta App completa.

En Cloudflare Pages:
1. Crear proyecto Pages.
2. Build command: vacio (no build).
3. Build output directory: App
4. Deploy.

Antes de publicar, preparar config de produccion:
1. Usar App/config.production.example.js como plantilla.
2. Copiar su contenido sobre App/config.js.
3. Completar:
	- mode = production
	- supabaseUrl real
	- supabaseAnonKey real
	- apiUrl = URL publica del backend Railway

3) Integrar ESP32 con backend publico

En ESP32/esp32_monitor.ino:
- API_URL = https://TU_BACKEND_PUBLICO/api/v1/readings
- DEVICE_TOKEN = token existente en devices.device_token

4) Seguridad minima obligatoria

No exponer nunca:
- SUPABASE_SERVICE_KEY
- archivo .env

Ya protegido en repo:
- bakend/.gitignore ignora .env y node_modules

5) Para funcionamiento indefinido real

- Usar plan sin suspension por inactividad para backend.
- Activar dominio y SSL (https) en frontend y backend.
- Configurar alertas de caida (uptime monitor) al endpoint /api/v1/health.
- Rotar claves periodicamente y guardar backup de Supabase.
