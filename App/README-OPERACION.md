# Operacion de autenticacion (Demo y Produccion)

## 0) Arranque rapido por pasos

### Web en PC (sin Python ni Node)

1. Abrir PowerShell en la raiz del proyecto.
2. Ejecutar:

   `powershell -ExecutionPolicy Bypass -File .\tools\serve-app.ps1 -RootPath .\App -Port 3030`

3. Abrir en navegador:

   `http://127.0.0.1:3030/login.html`

### Android (emulador o telefono)

1. Entrar a `mobile/android`.
2. Configurar Java de Android Studio para la sesion actual y compilar:

   `$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'`

   `$env:Path = "$env:JAVA_HOME\bin;" + $env:Path`

   `.\gradlew.bat assembleDebug --console=plain`

3. Instalar APK por ADB:

   `$env:ANDROID_HOME='C:\Users\Usuario\AppData\Local\Android\Sdk'`

   `$env:Path = "$env:ANDROID_HOME\platform-tools;$env:Path"`

   `adb install -r .\app\build\outputs\apk\debug\app-debug.apk`

4. Lanzar app:

   `adb shell monkey -p com.monitoriot.app -c android.intent.category.LAUNCHER 1`

## 1) Modos de ejecucion

La app usa el campo `mode` en `config.js`.

- Demo: `mode: 'demo'`
- Produccion: `mode: 'production'` (o cualquier valor distinto de `demo`)

Archivo: `App/config.js`

## 2) Configuracion demo

En demo:
- Se activa el mock de Supabase en `demo-supabase.js`.
- Registro/login/logout funcionan localmente con `localStorage`.
- La sesion persiste al refrescar.

Valores demo por defecto:
- Usuario: `demo@monitoriot.com`
- Clave: `demo1234`

## 3) Configuracion produccion

### Paso A: activar modo produccion
En `App/config.js`:
- Cambiar `mode` a `production`.
- Reemplazar `supabaseUrl` y `supabaseAnonKey` por credenciales reales.

### Paso B: desactivar mock
Recomendado para release: quitar este script de los HTML:
- `App/login.html` -> `<script src="demo-supabase.js"></script>`
- `App/equipos.html` -> `<script src="demo-supabase.js"></script>`
- `App/monitor.html` -> `<script src="demo-supabase.js"></script>`

Nota: aunque dejes el script, el mock ya no se activa si `mode != 'demo'`.

## 4) Flujo esperado de autenticacion

1. Registro:
- Valida email.
- Valida contrasena minima.
- Valida confirmacion de contrasena.
- Si Supabase exige confirmacion por correo, muestra mensaje para revisar email.

2. Login:
- Email + contrasena.
- Si es correcto, redirige a `equipos.html`.

3. Sesion persistente:
- Si hay sesion activa, se mantiene al recargar.

4. Proteccion de rutas:
- `equipos.html` y `monitor.html` redirigen a `login.html` si no hay sesion.

5. Logout:
- Cierra sesion y redirige a `login.html`.

## 5) Recomendaciones para beta

- Usar entorno separado de Supabase para beta.
- No reutilizar claves de produccion.
- Cerrar CORS del backend a origenes beta.
- Mantener trazas de errores (frontend y backend).
