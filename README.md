# Comunidad Cartonera CDMX — integración CoDi/Pey

Repositorio de trabajo y evidencia técnica para el Hackatón México 2026.

> **Estado del código:** extracción focalizada de la integración Pey/CoDi desde la app publicada en Base44. No es todavía un mirror completo ni una app independiente ejecutable; faltan el resto de componentes, catálogo, autenticación y configuración de Base44. La aplicación real está en producción en:
>
> - Demo: https://carton-craft-hub.base44.app
> - Explicación pública CoDi: https://carton-craft-hub.base44.app/pey

## Qué sí contiene

- Generación de QR CoDi real con `POST /codi/qr`.
- Generación preparada de notificaciones push CoDi con `POST /codi/pn`.
- Reservas atómicas para evitar compras duplicadas.
- Verificación servidor-side de transacciones CoDi.
- Workflow de conciliación que sigue ejecutándose aunque el usuario cierre la página.
- Evidencia de una prueba real de expiración sin pagador.
- Video corto de demostración en `docs/demo-codi.mp4`.
- Cuatro videos de presentación con narración y música en `docs/presentacion/`.

## Archivos principales

- `src/lib/pey.server.js` — cliente server-side de Pey, uso de secreto `PEY_API_KEY`, validación de payment links.
- `src/lib/pey-sales.server.js` — cotización, reserva, creación de QR y push CoDi.
- `src/lib/pey-reconcile.server.js` — verificación de estado, entrega, expiración y liberación.
- `src/lib/pey-fns.js` — validadores expuestos a la UI.
- `src/routes/api/conciliar-codi.js` — ruta server-side invocada por workflow.
- `base44/workflows/ConciliarCoDi.jsonc` — workflow que consulta Pey tras la creación del pedido y cerca del vencimiento.
- `base44/entities/PeyOrder.jsonc` — modelo del pedido/resultado.
- `src/routes/_site/pey.jsx` — explicación pública del ecosistema de pagos.


## Videos de presentación

En `docs/presentacion/` hay cuatro versiones listas para presentar:

- `cartonera-impacto-55s.mp4` — versión principal/emocional, 55 s.
- `cartonera-tecnica-48s.mp4` — versión técnica para jurado, 48.5 s.
- `cartonera-pitch-27s.mp4` — pitch rápido horizontal, 27.5 s.
- `cartonera-vertical-27s.mp4` — versión vertical para celular/redes, 27.5 s.

Usan imágenes de ambiente, voz y música generadas con IA, combinadas con capturas reales del producto. Ninguna versión afirma que el pago fue acreditado: la evidencia verificada es la generación real del Mensaje de Cobro CoDi, la conciliación automática, el vencimiento y la liberación de la reserva.

## Evidencia verificada el 15 de diciembre

La prueba documentada en `docs/evidencia-verificacion.md` demuestra:

1. QR CoDi real creado por Pey (`35af364060`).
2. Página cerrada durante la vigencia del cobro.
3. Primera consulta automática del workflow alrededor de los 3 minutos.
4. Conciliación final a las 15:04:03 CDMX.
5. Pedido final `expired`, sin `transactionId`.
6. Reserva liberada (`serviceRef` ausente).

**No se afirma una transacción bancaria pagada.** No hubo dispositivo pagador durante la grabación. La confirmación positiva solo debe declararse cuando una cuenta bancaria real autorice el cobro y el servidor valide una transacción `PAID` con monto, moneda, método, referencia y fecha correctos.

## Diseño de seguridad

- La llave `PEY_API_KEY` solo se lee en servidor mediante `base44:runtime`; no se expone al navegador.
- El alta de pedido usa una referencia UUID propia y metadatos de Pey para evitar confusiones.
- La entrega requiere validar `PAID`, método `CODI`, moneda MXN, monto exacto, referencia externa y fecha de pago.
- Pagos tardíos, inconsistentes o duplicados se mandan a revisión, no se entregan automáticamente.
- Las reservas se liberan si el cobro expira o falla.
- El teléfono usado para push CoDi se envía solo a Pey/Banxico para esa solicitud y no se guarda en el pedido.

## Siguiente paso de consolidación

Pendiente convertir este repo en mirror completo de Base44. La exportación directa está bloqueada porque la integración GitHub de Base44 está instalada con acceso a repositorios seleccionados y la CLI local pertenece a otra cuenta sin permiso admin sobre la app. Cuando el propietario habilite acceso o autorice la CLI correcta, reemplazar esta extracción por el árbol completo.
