# Comunidad Cartonera CDMX — CoDi + API de Pey

Comunidad Cartonera CDMX es una plataforma para artesanos de cartonería que convierte el cobro en una acción verificable dentro del producto: vender una pieza, activar un servicio del taller o hacer una aportación voluntaria a la comunidad.

El problema no es solo “aceptar pagos”. Un artesano necesita saber que el dinero de una pieza llega a su propia cuenta, que el servicio digital que compró queda activado y que una reserva no queda bloqueada si el comprador abandona la página. La plataforma resuelve ese ciclo completo con CoDi.

La aplicación genera Mensajes de Cobro CoDi reales mediante la API de Pey. Para el QR usa `POST /codi/qr` con monto en MXN, concepto, expiración y metadatos de referencia. Después verifica el resultado desde el servidor con la consulta de transacciones CoDi: compara estatus, método `CODI`, moneda MXN, monto exacto, referencia externa y fecha de pago antes de entregar el beneficio. Un pago tardío, duplicado o inconsistente no se entrega automáticamente: pasa a revisión.

La conciliación no depende de que el usuario mantenga abierta la página. Al crearse un pedido, un workflow de Base44 espera, invoca una ruta del servidor y vuelve a consultar Pey cerca del vencimiento. Si el banco confirma, la pieza o servicio se entrega; si el cobro expira sin pago, la reserva se libera.


En la demostración final ya existe una transacción CoDi real confirmada: Pey reportó `PAID` por `$0.10 MXN`, con transacción `01M9YCGJYW7BCAYBBB9GWY0PCE`, referencia `1ceac5a6-5582-4d01-9b9f-d7badf135917` y clave de rastreo `6357030216`. El pedido interno quedó conciliado como `paid` y el servicio se activó con vigencia. La evidencia está en `docs/evidencia/`.

Hay tres destinos claros del dinero:

1. La pieza se paga directamente a la cuenta CoDi del artesano.
2. Los servicios del taller se pagan a la cuenta de la comunidad.
3. La aportación voluntaria, entre $10 y $5,000 MXN, apoya la operación comunitaria sin renovarse sola.

El impacto es una infraestructura mínima pero real para economía cultural local: catálogo, perfiles de artesanos, piezas, servicios digitales y cobros interoperables por CoDi en un solo flujo.

Demo pública: https://carton-craft-hub.base44.app  
Explicación del flujo: https://carton-craft-hub.base44.app/pey
