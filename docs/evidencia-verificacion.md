# Evidencia de verificación CoDi/Pey — 15 dic 2026

## Resultado

No se afirma ningún pago bancario acreditado: durante la grabación no hubo acceso a un teléfono ni a una sesión bancaria capaz de autorizar el cobro.

Sí se verificó en producción el ciclo real que sí puede ejecutarse sin un pagador:

1. La app generó un Mensaje de Cobro CoDi real mediante la API de Pey.
2. El QR quedó pendiente con vigencia de 10 minutos.
3. La página del comprador se cerró.
4. El workflow `ConciliarCoDi` consultó Pey desde el servidor a los 3 minutos.
5. Después del vencimiento, el workflow hizo la conciliación final.
6. El pedido quedó `expired`, sin `transactionId`, y la reserva del taller quedó liberada.

## Datos de la prueba

- App: `Comunidad Cartonera CDMX`
- URL: https://carton-craft-hub.base44.app
- Pedido: `6c7f8e49-3065-4082-b199-7ff25efc889e`
- Entidad PeyOrder: `6b21a7f7820f8176694ef42d`
- QR CoDi/Pey: `35af364060`
- Monto: `$0.10 MXN`
- Creación: `2026-12-15 14:49:59` hora local CDMX
- Primera consulta del workflow: `2026-12-15 14:53` hora local CDMX
- Vencimiento del QR: `2026-12-15 14:59:59` hora local CDMX
- Conciliación final: `2026-12-15 15:04:03` hora local CDMX
- Estado final: `expired`
- `transactionId`: vacío
- Reserva `serviceRef`: ausente al finalizar, es decir liberada
- Workflow run: `58849b83-8c6e-5caa-846d-8f7ff504647a`, estado `completed`, 4 pasos

## Interpretación

Esta evidencia demuestra generación real del Mensaje de Cobro y reacción automática del producto ante el resultado de no pago/expiración. La confirmación positiva de dinero solo debe afirmarse cuando una cuenta bancaria real autorice el cobro y el servidor valide una transacción `PAID` con monto, moneda, método, referencia y fecha correctos.
