# Arquitectura de la integración CoDi/Pey — Comunidad Cartonera CDMX

Documento técnico para el jurado del Hackatón México 2026. Todo lo descrito aquí está basado en el código extraído en `repo-cartonera/` (app publicada en Base44: https://carton-craft-hub.base44.app). Si algo no aparece en el código, no se afirma.

> Alcance del repositorio: es una extracción focalizada de la integración Pey/CoDi, no un mirror completo de la app. Faltan catálogo, autenticación y configuración de Base44.

## 1. Visión general

La plataforma permite cobrar con **CoDi** (a través de la API de **Pey**, `https://api.pey.mx`) tres tipos de operación. El principio de diseño es: **el navegador nunca decide si algo está pagado**. El servidor consulta directamente a Pey con una API key secreta, valida la transacción campo por campo y solo entonces entrega el producto o servicio. Si algo no cuadra, el pedido pasa a **revisión**, nunca a entrega automática.

Un workflow de Base44 sigue conciliando el cobro aunque el usuario cierre la página.

## 2. Componentes

| Componente | Archivo | Responsabilidad |
|---|---|---|
| UI (React + TanStack Router) | `src/routes/_authed/pagos.jsx` | Pantalla "Pagos CoDi": muestra ofertas, dispara `startPayment`, muestra el QR (imagen `qrImage`, que se guarda temporalmente en `sessionStorage` hasta el vencimiento) y los mensajes de estado (`statusText`). |
| Validadores / server functions | `src/lib/pey-fns.js` | `startPayment` (valida con Zod: tipo, monto, canal `qr`/`push`, teléfono de 10 dígitos), `paymentDesk` (carga ofertas y estado de cuenta bancaria), `setRates` (solo admin). Exige usuario autenticado (`requireUser`). |
| Ventas | `src/lib/pey-sales.server.js` | `quote` (cotización en servidor), `checkout` (reserva atómica, creación de pedido, `POST /codi/qr` o `POST /codi/pn`). |
| Cliente Pey | `src/lib/pey.server.js` | `pey(path, body)`: único punto de salida hacia `api.pey.mx` con `Authorization: Bearer PEY_API_KEY`, timeout de 12 s, sin seguir redirecciones. `peyAccess()` devuelve `setup`, `test` o `ready`. |
| Conciliación | `src/lib/pey-reconcile.server.js` | `reconcile` (consulta a Pey, valida, cambia estado), `reservation` (reservas), `finish` (entrega/liberación). |
| Ruta de conciliación | `src/routes/api/conciliar-codi.js` | `POST /api/conciliar-codi` (solo admin): ejecuta `reconcile` y ofrece diagnóstico sanitizado (`debug` por QR, `scan` por API key). |
| Workflow Base44 | `base44/workflows/ConciliarCoDi.jsonc` | Se dispara al crear un `PeyOrder` en estado `preparing`; espera 3 min, consulta; espera 11 min más, concilia con `final: true`. |
| Entidades | `base44/entities/PeyOrder.jsonc`, `Artisan`, `Piece` | `PeyOrder` guarda el pedido. `Artisan.serviceRef` y `Piece.saleRef`/`soldRef` implementan las reservas. `Artisan` también guarda `peyAccount`, `peyStatus`, `salesEnabled`, `whatsapp`. |
| Constantes | `src/lib/commerce.js` | `qrSeconds = 600` (vigencia 10 min), `products` (membresía 30 días, pieza destacada 7 días, aportación), `statusText`, `noRef`. |

### Diagrama de arquitectura

![Arquitectura](diagrama-arquitectura.png)

```mermaid
flowchart LR
  U[Comprador<br/>navegador] --> UI[UI React / TanStack<br/>pagos.jsx]
  UI -->|startPayment| SF[Server functions<br/>pey-fns.js]
  SF --> SALES[pey-sales.server.js<br/>quote + checkout]
  SALES -->|reserva atomica<br/>updateMany| DB[(Entidades Base44<br/>PeyOrder / Piece / Artisan)]
  SALES --> CLI[pey.server.js<br/>cliente Pey]
  CLI -->|Bearer PEY_API_KEY<br/>POST /codi/qr o /codi/pn| PEY[API Pey<br/>api.pey.mx]
  PEY -.->|Mensaje de Cobro CoDi| BANK[App bancaria<br/>del pagador]
  WF[Workflow ConciliarCoDi<br/>+3 min y +14 min] -->|POST| RT[/api/conciliar-codi<br/>solo admin/]
  RT --> REC[pey-reconcile.server.js<br/>reconcile + finish]
  REC -->|GET /transaction/...| CLI
  REC --> DB
  DB -->|create PeyOrder preparing| WF
  SEC[(Secreto PEY_API_KEY<br/>solo servidor)] -.-> CLI
```

## 3. Los tres tipos de cobro

El campo `kind` del pedido define a quién va el dinero (`quote` en `pey-sales.server.js`):

| Tipo (`kind`) | Qué es | Cuenta receptora | Detalles en código |
|---|---|---|---|
| `piece` | Compra de una pieza de un artesano | **Cuenta del artesano**: se valida `GET /bank-account/{id}` con `codiStatus === 'ACTIVE'` y se envía `bankAccountId` en `/codi/qr` o `/codi/pn` | Requiere `canSell`: ventas habilitadas, `peyStatus` ACTIVE, cuenta Pey, WhatsApp de 10 dígitos, pieza disponible con precio visible. El comprador no puede ser el dueño. Precio = `item.amount` en centavos. |
| `membership` / `promotion` | Servicios: Suscripción Taller 3D (3 modelos adicionales, 30 días) y Pieza destacada (7 días) | **Cuenta de la comunidad** (`recipient: 'Comunidad Cartonera CDMX'`); no se envía `bankAccountId`, así que se usa la cuenta ligada a la API key | Precio tomado de la entidad `PeyRate` (administrable). No se puede volver a comprar mientras haya un pedido `paid` vigente (`until > now`). Existe una oferta de campaña `HACK3D26` ($0.10, solo rol admin, una vez) asignada en servidor. |
| `support` | Aportación voluntaria al taller comunitario | **Cuenta de la comunidad** | Monto elegido por el usuario: entero entre 1000 y 500000 centavos (**$10 a $5,000 MXN**), validado en Zod y de nuevo en `quote`. No renueva nada por sí sola. |

## 4. Flujo de compra paso a paso

1. **Cotización** (`quote`): el servidor recalcula precio, destinatario y cuenta receptora a partir de la base de datos. El precio que envía el navegador (`expected`) solo se compara; si difiere, se responde "La oferta cambió".
2. **Validaciones previas** (`checkout`): `peyAccess() === 'ready'` (hay API key y no es entorno `dev`); límite de 10 pedidos por comprador por hora; el servicio no debe estar ya activo.
3. **Pedido `preparing`**: se crea `PeyOrder` con `reference = crypto.randomUUID()`. Esto dispara el workflow de conciliación.
4. **Reserva atómica**: `updateMany` condicional pone `reference` en `Piece.saleRef` (pieza) o `Artisan.serviceRef` (servicio/aportación) solo si el campo estaba vacío (`noRef`) y, para piezas, además sigue disponible y sin `soldRef`. Si `updated === 0`, el pedido pasa a `failed` ("Esta compra ya está en curso").
5. **Recotización**: se vuelve a cotizar y se verifica que la reserva sea la propia (`current.hold === reference`) y que precio/cuenta/destinatario no cambiaron.
6. **Cobro en Pey**:
   - Canal `qr`: `POST /codi/qr` con `amount`, `expiration: 600`, `generateImage: true`, `concept`, `metadata: {reference}` y `bankAccountId` (solo piezas). Se valida que venga `id` y `qrImage` PNG (prefijo `iVBOR`, tamaño acotado).
   - Canal `push`: `POST /codi/pn` con `phoneNumber`; se valida `transactionId` y `codiId` de 20 dígitos. El teléfono no se guarda en el pedido.
   - Si Pey falla: pedido `failed` y reserva liberada.
7. **Pedido `pending`**: se guarda `qrId` (o `pushId`) y `expiresAt = now + 10 min` con `updateMany` condicionado a `state: 'preparing'`.
8. **Conciliación** (`reconcile`): la ejecuta el workflow (a los 3 min y a los 14 min, con `final: true`) y también puede invocarse desde la ruta `/api/conciliar-codi`. Consulta `GET /transaction/codi/qr/{qrId}` (o `GET /transaction/{pushId}` para push), valida y actualiza el estado. Hay un anti-rebote de 5 s (`lastCheck`).
9. **Resultado**:
   - `paid` → `finish`: si es pieza, `available: false`, `soldRef = reference`, se quita `saleRef`; si es servicio, se fija `until` (30 o 7 días según `products[kind].days`) y se libera `serviceRef`. Un pedido `paid` es en sí mismo el derecho; reconciliar de nuevo no extiende la duración.
   - `expired` (sin pagos tras `expiresAt + 2 min`) o `failed` → se libera la reserva.
   - `review` → pago inconsistente, tardío o duplicado: no se entrega automáticamente.

### Diagrama de secuencia

![Secuencia](diagrama-secuencia-pago.png)

```mermaid
sequenceDiagram
  autonumber
  participant C as Comprador (UI)
  participant S as Servidor (checkout)
  participant D as Base44 (PeyOrder/Piece/Artisan)
  participant P as API Pey
  participant B as App bancaria CoDi
  participant W as Workflow ConciliarCoDi
  C->>S: startPayment(kind, expected, canal)
  S->>S: quote() recalcula precio y destinatario
  S->>D: crear PeyOrder (preparing, reference UUID)
  D-->>W: dispara workflow
  S->>D: reserva atomica saleRef/serviceRef = reference
  S->>P: POST /codi/qr o /codi/pn (metadata.reference)
  P-->>S: id + qrImage (o transactionId + codiId)
  S->>D: PeyOrder -> pending (qrId/pushId, expiresAt +10 min)
  S-->>C: QR / confirmacion de push
  C->>B: escanea QR o acepta Mensaje de Cobro
  B->>P: pago CoDi
  W->>W: espera 3 min
  W->>S: POST /api/conciliar-codi
  S->>P: GET /transaction/codi/qr/{qrId}
  P-->>S: transacciones (status, monto, metadata)
  S->>S: validar PAID, CODI, MXN, monto, referencia, fecha
  alt valido y reserva vigente
    S->>D: PeyOrder -> paid, entrega (pieza vendida / vigencia)
  else inconsistente, tardio o duplicado
    S->>D: PeyOrder -> review
  else sin pago al vencer
    S->>D: PeyOrder -> expired, libera reserva
  end
  W->>W: espera 11 min mas
  W->>S: POST /api/conciliar-codi (final: true)
```

## 5. Máquina de estados del pedido (`PeyOrder.state`)

![Estados](diagrama-estados-pedido.png)

```mermaid
stateDiagram-v2
  [*] --> preparing: checkout crea el pedido
  preparing --> pending: reserva + QR/push creado en Pey
  preparing --> failed: reserva negada, Pey falla o pasan 5 min
  pending --> paid: PAID y todas las validaciones OK
  pending --> expired: sin pago tras expiresAt + 2 min
  pending --> review: pago inconsistente, estado no PENDING/PAID, o reserva perdida
  review --> paid: reconciliacion posterior halla pago valido y reserva vigente
  expired --> review: aparece un pago despues de expirar
  paid --> paid: reconciliar de nuevo no extiende vigencia
  failed --> [*]
  expired --> [*]
  paid --> [*]
```

Notas de fidelidad al código:
- Un pedido en `review` puede volver a `paid` solo si una conciliación posterior encuentra un pago válido (todas las validaciones) y la reserva sigue vigente; si estuvo `expired`, un pago posterior nunca se entrega y queda en `review`. Una resolución manual por el equipo no está implementada en este código.
- `preparing` con más de 300 s de antigüedad pasa a `failed` en `reconcile`.
- Un pago que aparece cuando el pedido ya estaba `expired` termina en `review`, no en entrega: es el caso de "pago tardío".

## 6. Validaciones del servidor antes de entregar

Todas se hacen en `reconcile` con datos obtenidos directamente de Pey (nunca con valores devueltos por el navegador):

| Validación | Código |
|---|---|
| Estatus `PAID` | `t.status === 'PAID'` |
| Método `CODI` | `t.paymentMethod === 'CODI'` |
| Moneda `MXN` | `t.currency === 'MXN'` |
| Monto exacto | `t.amount === priceCents/100` y `amountBreakdown.base === amount` (sin propina ni cargos distintos) |
| Referencia externa | `t.metadata.externalMetadata.reference === order.reference` (UUID propio) |
| Fecha de pago | `Number.isInteger(t.datePaid)` |
| Consistencia QR/push | Para QR se consulta por `qrId` (`/transaction/codi/qr/{qrId}`); para push, además `tx.id === order.pushId` y `payableType === 'API_CODI_PN'` |
| Reserva vigente | La reserva (`saleRef`/`serviceRef`) debe seguir igual a `reference`; si no, `review` |
| Pago duplicado | Si hay más de una transacción `PAID` o `nextToken`, se marca `additionalPayment: true` |
| Resultado incompleto | Si la respuesta no trae `items` se lanza error "Consulta incompleta" y no se cambia estado |

## 7. Protección contra doble compra

- Las reservas viven **en el recurso vendido**, no solo en el pedido: `Piece.saleRef` (pieza), `Artisan.serviceRef` (servicio/aportación) y, al vender, `Piece.soldRef`.
- Se toman con `updateMany` condicional (compare-and-set): solo gana quien encuentra el campo vacío (`noRef`). Un segundo comprador recibe "Esta compra ya está en curso".
- Cambios de estado también son condicionales (`updateMany({id, state: <estado leído>})`), así dos conciliaciones concurrentes no pisan el resultado; quien pierde relee el pedido.
- La reserva se libera en `expired`, `failed` y tras `paid` (servicios); en piezas pagadas pasa a `soldRef` y `available:false`.
- Si existe una reserva ajena vencida o en estado no `pending`, `checkout` reconcilia ese pedido antes de rechazar.
- Límite de 10 pedidos por hora por comprador y verificación de servicio ya activo.

## 8. Seguridad

- `PEY_API_KEY` se lee solo con `secrets.get(...)` de `base44:runtime` dentro de `pey.server.js`; nunca llega al navegador.
- `peyAccess()` bloquea cobros si no hay llave (`setup`) o si la petición viene de datos de prueba (`X-Data-Env: dev`, `test`): no se emiten cobros reales con datos de prueba.
- Peticiones a Pey con timeout y sin seguir redirecciones; mensajes de error truncados a 300 caracteres.
- `PeyOrder` tiene RLS: lectura solo para comprador, vendedor o admin; crear/actualizar/borrar desde cliente está en `false` (solo el servidor con service role escribe).
- `/api/conciliar-codi` solo acepta admin (403 en otro caso) y valida el cuerpo con Zod.
- Diagnóstico sanitizado: `debug` y `scan` devuelven solo id, estado, monto, moneda, método, tipo, referencia, clave de rastreo y fechas; no datos bancarios del pagador ni secretos.
- El teléfono para push se envía a Pey solo para esa solicitud y no se guarda en el pedido.
- Nota: `pey.server.js` también contiene un flujo anterior de payment links (`createCheckout`, `verifiedTransaction`); el flujo de compra actual en `pey-sales.server.js` usa `/codi/qr` y `/codi/pn`.

## 9. Evidencia real verificada

Verificada en producción (detalle en `repo-cartonera/README.md` y `entrega/evidencia-verificacion.md`):

| Dato | Valor |
|---|---|
| Estado en Pey | `PAID` |
| Monto | $0.10 MXN |
| Método / tipo | `CODI` / `API_CODI_QR` |
| QR Pey | `35ab371669` |
| Transacción Pey | `01M9YCGJYW7BCAYBBB9GWY0PCE` |
| Referencia interna | `1ceac5a6-5582-4d01-9b9f-d7badf135917` |
| Clave de rastreo | `6357030216` |
| Fecha de pago | 2026-12-16T02:57:11Z (15 dic 2026, 8:57:11 p.m. CDMX) |
| Pedido interno | `6b21fdebfe22c646d25ceef2`, estado `paid`, `additionalPayment: false` |

Evidencia complementaria sin pagador: QR `35af364060`, página cerrada durante la vigencia, primera consulta automática del workflow a ~3 min, conciliación final 15:04:03 CDMX, pedido `expired` sin `transactionId` y reserva liberada (`serviceRef` ausente).

**Alcance honesto de la evidencia:** el escaneo sanitizado de la API key usada mostró exactamente una transacción `PAID` y dos solicitudes push `PENDING` no cobradas. Esto confirma el pago CoDi reportado por Pey y la conciliación interna. **No se afirma por separado el payout o dispersión bancaria final al receptor**, ni constituye una auditoría de estado de cuenta.

## Addendum: donación desde la página principal (sin cuenta)

Observado en el sitio publicado y grabado en `demo-codi-3min.mp4` (15 dic 2026, ~23:00 CDMX): la página principal tiene una sección **Donar con CoDi** (menú y botón "Donar"). El visitante elige el monto ($10 a $5,000), escribe su celular de 10 dígitos y la app envía una **solicitud CoDi (push) a su banco**; al autorizarla, la pantalla se actualiza sola y muestra "¡Gracias por tu donación! Pey confirmó tu pago". El texto de la app indica que el número solo se usa para enviar la solicitud y no se guarda.

Alcance: este flujo se verificó desde la interfaz publicada (donación de $10 MXN confirmada por Pey). Su código no forma parte de la extracción en `repo-cartonera/`, por lo que este documento no describe su implementación interna; se infiere que usa el envío push `POST /codi/pn` ya documentado arriba.
