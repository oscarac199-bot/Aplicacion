# Smoke Test Manual (5 minutos)

Objetivo: validar rapidamente registro, login, sesion, proteccion de rutas y logout.

## Precondiciones

1. Servidor web local corriendo en `App/`.
2. Abrir `http://127.0.0.1:3030/login.html`.
3. Confirmar modo:
- Demo: `mode: 'demo'` en `App/config.js`.
- Produccion: `mode: 'production'` y credenciales reales.

## Pruebas

### 1) Validaciones de formulario

- Dejar campos vacios y enviar.
- Email invalido (ejemplo: `abc@`) y enviar.
- Contrasena corta (< 6).
- En registro: contrasena y confirmacion distintas.

Esperado: mensajes legibles, sin romper UI.

### 2) Registro

- Cambiar a modo registro.
- Crear cuenta valida.

Esperado:
- Demo: crea cuenta, inicia sesion y redirige a `equipos.html`.
- Produccion con confirmacion email activa: mensaje para revisar correo.

### 3) Login

- Ingresar con credenciales validas.

Esperado: redirige a `equipos.html`.

- Probar credenciales invalidas.

Esperado: mensaje de error claro.

### 4) Sesion persistente

- Con sesion activa, recargar `equipos.html`.

Esperado: permanece autenticado.

### 5) Proteccion de rutas privadas

- Cerrar sesion.
- Intentar abrir `equipos.html` y `monitor.html` directamente.

Esperado: redireccion a `login.html`.

### 6) Logout

- Desde `equipos.html`, click en SALIR.

Esperado: redireccion a `login.html` y sesion cerrada.

## Criterio de aprobado rapido

- Registro OK
- Login OK
- Logout OK
- Rutas privadas protegidas
- Sin errores criticos en consola
