# Evidencia de verificación CoDi/Pey — 15 dic 2026

## Resultado principal: pago CoDi real confirmado

La integración tiene una transacción CoDi real con estado `PAID` en Pey y conciliada como `paid` dentro de Base44.

### Datos de la transacción

- Estado en Pey: `PAID`
- Monto: `$0.10 MXN`
- Moneda: `MXN`
- Método: `CODI`
- Tipo de cobro: `API_CODI_QR`
- QR/Pey payable id: `35ab371669`
- Transacción Pey: `01M9YCGJYW7BCAYBBB9GWY0PCE`
- Referencia interna: `1ceac5a6-5582-4d01-9b9f-d7badf135917`
- Clave de rastreo: `6357030216`
- `dateCreated`: `1797389831`
- `datePaid`: `1797389831`
- Fecha UTC: `2026-12-16T02:57:11Z`
- Fecha CDMX: 15 dic 2026, 8:57:11 p.m.

### Conciliación interna

- Entidad `PeyOrder`: `6b21fdebfe22c646d25ceef2`
- Estado interno: `paid`
- `transactionId`: `01M9YCGJYW7BCAYBBB9GWY0PCE`
- `qrId`: `35ab371669`
- `paidAt`: `1797389831000`
- `additionalPayment`: `false`
- Vigencia activada hasta: 14 ene 2027, aproximadamente 8:57 p.m. CDMX

### Alcance y cuidado de interpretación

El escaneo sanitizado disponible para la API key usada devolvió exactamente una transacción `PAID` y dos solicitudes push `PENDING` no cobradas. “Exactamente una” se refiere al resultado visible para esa API key y a los movimientos administrativos revisados; no es una auditoría de estado de cuenta bancario.

La evidencia confirma:

1. El Mensaje de Cobro CoDi fue generado por Pey.
2. Una cuenta bancaria autorizó el cobro.
3. Pey reportó la transacción como `PAID`.
4. El servidor validó y concilió el pedido interno como `paid`.
5. La activación del servicio quedó registrada con vigencia.

No se afirma por separado el payout, liquidación o dispersión final hacia la cuenta bancaria receptora; eso requeriría evidencia bancaria o de liquidación adicional.

### Archivos

- JSON verificado: `docs/evidencia/pago-codi-verificado.json`
- Captura de movimientos: `docs/evidencia/pago-confirmado-pantalla.png`
- Video actualizado: `docs/presentacion/cartonera-pago-confirmado-60s.mp4`

## Evidencia complementaria: expiración sin pagador

Antes de contar con un pagador se verificó en producción el ciclo real de no pago:

1. La app generó un Mensaje de Cobro CoDi real mediante la API de Pey.
2. El QR quedó pendiente con vigencia de 10 minutos.
3. La página del comprador se cerró.
4. El workflow `ConciliarCoDi` consultó Pey desde el servidor a los 3 minutos.
5. Después del vencimiento, el workflow hizo la conciliación final.
6. El pedido quedó `expired`, sin `transactionId`, y la reserva del taller quedó liberada.

### Datos de esa prueba

- Pedido: `6c7f8e49-3065-4082-b199-7ff25efc889e`
- Entidad PeyOrder: `6b21a7f7820f8176694ef42d`
- QR CoDi/Pey: `35af364060`
- Monto: `$0.10 MXN`
- Creación: `2026-12-15 14:49:59` CDMX
- Primera consulta del workflow: `2026-12-15 14:53` CDMX
- Vencimiento del QR: `2026-12-15 14:59:59` CDMX
- Conciliación final: `2026-12-15 15:04:03` CDMX
- Estado final: `expired`
- `transactionId`: vacío
- Reserva `serviceRef`: ausente al finalizar, es decir liberada
- Workflow run: `58849b83-8c6e-5caa-846d-8f7ff504647a`, estado `completed`, 4 pasos

## Cierre del QR posterior no pagado

El QR posterior generado en Chromium con referencia `a98c95bd-cd3d-4c86-ab0c-431e9f7c9d8e`, QR Pey `35ef399758` y pedido `6b2201ad722ca1a425b66b3e` quedó finalmente en estado `expired`, sin `transactionId` y sin `paidAt`. La reserva del comprador quedó liberada (`serviceRef` ausente). No debe tratarse como pagado ni reutilizarse.
