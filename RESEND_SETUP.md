# Correo transaccional — Resend retirado

Esta guía se conserva para que los enlaces antiguos no se rompan. Nómada Fantasma utiliza **Plunk** como único proveedor transaccional (`app/lib/email.ts`). No se necesita abrir una cuenta ni configurar DNS o credenciales nuevas en Resend.

## Configuración vigente

En producción, confirma en la configuración del proyecto que están disponibles:

- `PLUNK_SECRET_KEY` (secreto de servidor; nunca lo comites ni lo expongas al navegador).
- `PLUNK_FROM_EMAIL` (opcional; por defecto `reservas@nomadafantasma.com`).
- `ADMIN_EMAIL` y `SHUTTLE_OPERATIONS_EMAILS` para los avisos internos correspondientes.

Verifica en Plunk el dominio remitente y la entrega de los mensajes. Una respuesta `queued` indica aceptación del proveedor, no entrega confirmada.

## Pruebas sin correos externos

Consulta [la lista de verificación de releases](docs/release-checklist.md). Mantén `PLUNK_SECRET_KEY` y `PLUNK_QA_SECRET_KEY` vacíos para pruebas manuales locales. `pnpm test:e2e:booking` exige su propio servidor local y Supabase local, y simula las respuestas de Plunk; no envía mensajes reales.

Las variables de Resend que aún existan son legado. No se eliminan de Vercel ni de otros proyectos desde esta guía; antes de retirar configuraciones antiguas, confirma que no haya dependencias externas.
