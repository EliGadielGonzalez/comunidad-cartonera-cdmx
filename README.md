# Comunidad Cartonera CDMX — integración CoDi/Pey

Repositorio público de trabajo y evidencia técnica para el Hackatón México 2026.

> **Estado del código:** extracción focalizada de la integración Pey/CoDi desde la app publicada en Base44. No es todavía un mirror completo ni una app independiente ejecutable; faltan el resto de componentes, catálogo, autenticación y configuración de Base44. La aplicación real está en producción en:
>
> - Demo: https://carton-craft-hub.base44.app
> - Explicación pública CoDi: https://carton-craft-hub.base44.app/pey

## Resultado principal verificado

La integración ya tiene una transacción CoDi real confirmada en producción:

- Estado reportado por Pey: `PAID`
- Monto: `$0.10 MXN`
- Método/tipo: `CODI` / `API_CODI_QR`
- QR Pey: `35ab371669`
- Transacción Pey: `01M9YCGJYW7BCAYBBB9GWY0PCE`
- Referencia interna: `1ceac5a6-5582-4d01-9b9f-d7badf135917`
- Clave de rastreo: `6357030216`
- Fecha del pago: `2026-12-16T02:57:11Z` — 15 dic 2026, 8:57:11 p.m. CDMX
- Pedido interno: `6b21fdebfe22c646d25ceef2`
- Estado interno conciliado: `paid`
- `additionalPayment`: `false`

El escaneo sanitizado disponible para la API key usada mostró exactamente una transacción `PAID`; también aparecieron dos solicitudes push `PENDING` no cobradas. Esta evidencia confirma el pago CoDi en Pey y la conciliación interna. No se afirma por separado el payout o dispersión final bancaria del receptor.

Archivos de evidencia:

- `docs/evidencia/pago-codi-verificado.json`
- `docs/evidencia/pago-confirmado-pantalla.png`
- `docs/presentacion/cartonera-pago-confirmado-60s.mp4`

## Qué contiene la integración

- Generación de QR CoDi real con `POST /codi/qr`.
- Generación preparada de notificaciones push CoDi con `POST /codi/pn`.
- Reservas atómicas para evitar compras duplicadas.
- Verificación servidor-side de transacciones CoDi.
- Workflow de conciliación que sigue ejecutándose aunque el usuario cierre la página.
- Diagnóstico administrativo sanitizado por QR y por API key, sin exponer secretos ni datos bancarios del pagador.
- Evidencia de expiración sin pagador y evidencia posterior de pago `PAID` confirmado.

## Archivos principales

- `src/lib/pey.server.js` — cliente server-side de Pey, uso de secreto `PEY_API_KEY`, validación de payment links.
- `src/lib/pey-sales.server.js` — cotización, reserva, creación de QR y push CoDi.
- `src/lib/pey-reconcile.server.js` — verificación de estado, entrega, expiración y liberación.
- `src/lib/pey-fns.js` — validadores expuestos a la UI.
- `src/routes/api/conciliar-codi.js` — conciliación y diagnóstico administrativo sanitizado.
- `base44/workflows/ConciliarCoDi.jsonc` — workflow que consulta Pey tras la creación del pedido y cerca del vencimiento.
- `base44/entities/PeyOrder.jsonc` — modelo del pedido/resultado.
- `src/routes/_site/pey.jsx` — explicación pública del ecosistema de pagos.

## Video oficial recomendado

`docs/presentacion/cartonera-pago-confirmado-60s.mp4` — **actualizado: ahora contiene la demo de 3 minutos** (1920×1080, 2:59) con recorrido por la web, explicación del diseño 3D, documentación técnica y una donación real de $10 MXN por CoDi confirmada por Pey. Es el mismo archivo que `docs/presentacion/codi-demo-3min-documentacion.mp4`; se conservó el nombre original para no cambiar la URL ya enviada al portal. La versión anterior de 59.5 s sigue disponible en el historial de git (commit `90bacb2`).

Documentación técnica con diagramas (arquitectura, secuencia del pago y estados del pedido): `docs/documentacion/arquitectura-codi.md`.

Es la versión más completa y actual: usa narración, música, imágenes y clip de ambiente generados con herramientas de Base44, combinados con capturas reales del producto y del pago confirmado. El audio fue normalizado aproximadamente a −16.7 LUFS integrados y pico −1.4 dBTP.

## Videos anteriores

En `docs/presentacion/` se conservan cuatro versiones producidas antes de la confirmación bancaria:

- `cartonera-impacto-55s.mp4`
- `cartonera-tecnica-48s.mp4`
- `cartonera-pitch-27s.mp4`
- `cartonera-vertical-27s.mp4`

Esas versiones son útiles como contexto, pero están desactualizadas porque deliberadamente no afirmaban un pago acreditado. Para la entrega actual debe preferirse `cartonera-pago-confirmado-60s.mp4`. `docs/demo-codi.mp4` sigue siendo evidencia factual de generación/conciliación sin pagador.

## Evidencia adicional de conciliación sin pagador

La prueba documentada en `docs/evidencia-verificacion.md` también demuestra:

1. QR CoDi real creado por Pey (`35af364060`).
2. Página cerrada durante la vigencia del cobro.
3. Primera consulta automática del workflow alrededor de los 3 minutos.
4. Conciliación final a las 15:04:03 CDMX.
5. Pedido final `expired`, sin `transactionId`.
6. Reserva liberada (`serviceRef` ausente).

## Diseño de seguridad

- La llave `PEY_API_KEY` solo se lee en servidor mediante `base44:runtime`; no se expone al navegador.
- El alta de pedido usa una referencia UUID propia y metadatos de Pey para evitar confusiones.
- La entrega requiere validar `PAID`, método `CODI`, moneda MXN, monto exacto, referencia externa y fecha de pago.
- Pagos tardíos, inconsistentes o duplicados se mandan a revisión, no se entregan automáticamente.
- Las reservas se liberan si el cobro expira o falla.
- El teléfono usado para push CoDi se envía solo a Pey/Banxico para esa solicitud y no se guarda en el pedido.
- Los diagnósticos administrativos devuelven solo campos sanitizados de estado, monto, moneda, método, referencia y fechas.

## Siguiente paso de consolidación

Pendiente convertir este repo en mirror completo de Base44. La exportación directa está bloqueada porque la integración GitHub de Base44 está instalada con acceso a repositorios seleccionados y la CLI local pertenece a otra cuenta sin permiso admin sobre la app. Cuando el propietario habilite acceso o autorice la CLI correcta, reemplazar esta extracción por el árbol completo.
