# Recurrente: integración QA de Nómada Fantasma

**Estado:** infraestructura de checkout y webhook para Sandbox; no habilita cobros reales.
No aplicar a producción. No compartir links de prueba con clientes. El flujo comercial
acordado con GuateRaw requiere acceso y autorización de ese comercio; la cuenta
Sandbox propia sirve exclusivamente para validar la integración.

## Configurar Preview / Development

- `RECURRENTE_QA_ENABLED=true` (solo luego de completar todos los demás pasos).
- `RECURRENTE_SECRET_KEY`: la llave `sk_test_…` del Sandbox, guardada como Secret.
- `RECURRENTE_SANDBOX_ID`: valor real `sandbox_id` de `GET /api/test`.
- `RECURRENTE_QA_SUPABASE_URL`: URL de un proyecto Supabase separado con datos ficticios y el esquema de reservas de Nómada Fantasma. El proyecto de producción existente está bloqueado explícitamente en el cliente QA.
- `RECURRENTE_QA_SUPABASE_SERVICE_ROLE_KEY`: credencial backend del proyecto QA.
- `RECURRENTE_WEBHOOK_SECRET`: signing secret del endpoint de ese Sandbox, distinto de la API key.

Los endpoints están deshabilitados de forma predeterminada y en Vercel Production.
No copiar clientes ni datos personales reales a QA. No usar las variables normales
de Supabase como fallback. Ejecutar manualmente **solo en el proyecto QA**
`docs/qa/recurrente-ledger.sql` después de preparar el esquema existente.
No pertenece al directorio de migraciones automáticas.

## Ensayo end-to-end

1. Crear una reserva ficticia de tour/guía/shuttle en la base QA, con precio y estado elegible. Confirmar disponibilidad antes de solicitar pago.
2. Desde la sesión autenticada de recepción/admin de la Preview, enviar
   `POST /api/internal/requests/recurrente-checkout` con JSON
   `{"kind":"shuttle","id":"<UUID de reserva QA>"}`.
   El servidor lee y conserva el precio final de venta acordado en QA, sin recargo por método de pago ni ajuste dinámico. La reserva ficticia nocturna de Lanquín usa un precio final fijo de Q784 como escenario de prueba (Q350 costo × 2 × 1.12 como reserva interna de costos); no cambia tarifas publicadas ni solicitudes previas.
   No acepta precios del navegador. Reintentar la misma reserva reutiliza el
   intento y el checkout. No enviar ninguna instrucción real de pago.
3. Registrar en el Sandbox el endpoint público de la Preview:
   `https://<preview-publica>/api/webhooks/recurrente`, eventos `intent.succeeded`
   e `intent.failed`. Si la Preview tiene protección de acceso, resolverla sin
   exponer producción ni un dashboard privado. Guardar su signing secret.
4. Abrir el checkout devuelto y pagar con la tarjeta oficial de prueba del proveedor
   (`4242 4242 4242 4242`), fecha futura, CVC ficticio y datos ficticios.
   Probar rechazo con `4000 0000 0000 0002` en otra reserva ficticia.
5. Comprobar entrega 2xx en Recurrente y el estado de los registros en QA.
   `recurrente_qa_webhook_events` deduplica por mensaje e intent/tipo.
   Si se pagó, `payment_status` pasa a `paid` una vez. Si la reserva cambió
   de precio, fue cancelada o pagada por otro medio, el intento queda
   `review_required`. Nunca se modifica el estado operativo de la reserva
   ni se envían correos automáticos de confirmación.
6. Repetir la entrega del mismo webhook, provocar un fallo antes de confirmación,
   y comprobar que un evento fallido posterior no degrada un pago exitoso.

## Verificaciones locales rápidas

Ejecutar con Node 24 (o versión con soporte de type stripping):
`node scripts/recurrente-qa-selfcheck.mjs`.
Este selfcheck usa fixtures; no llama a Recurrente ni a Supabase. Antes de integrar:
`pnpm lint`, `pnpm typecheck`, `pnpm test --run`, build de Preview y ejecución SQL/E2E en QA.

## Pendiente para salida comercial

- Probar el flujo y migración en una base separada; verificar payload real,
  estado y entrega del webhook. No usar resultados de éxito por redirección.
- Integrar el CTA controlado en recepción y reemplazar instrucciones antiguas
  de transferencia/TAB/10% por un precio final fijo de Recurrente, **solo después** de decidir y
  verificar el comercio receptor.
- Mantener pago verificado por separado de disponibilidad y confirmación de agencia.
- Si se utiliza GuateRaw, verificar membresía y crear las credenciales LIVE y
  endpoint propios de ese comercio. No reutilizar ni ascender la llave TEST.
- No abrir funcionalidades de transferencias, retiros, refunds ni pagos LIVE en esta rama.

Referencias: [Primer pago de prueba](https://docs.recurrente.com/guias-espanol/comenzar/primer-pago-de-prueba),
[Webhooks](https://docs.recurrente.com/guias-espanol/comenzar/webhooks),
[Crear checkout](https://docs.recurrente.com/referencia-api/api-reference/checkouts/create-checkout).
