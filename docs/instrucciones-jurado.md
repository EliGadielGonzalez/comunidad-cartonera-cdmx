# Instrucciones para probar Comunidad Cartonera CDMX

## Enlaces

- Demo: https://carton-craft-hub.base44.app
- Explicación pública CoDi: https://carton-craft-hub.base44.app/pey
- Video principal: `docs/presentacion/cartonera-pago-confirmado-60s.mp4`
- Repositorio: https://github.com/EliGadielGonzalez/comunidad-cartonera-cdmx

## Qué debe observar el jurado

La plataforma convierte la cartonería en una experiencia digital con catálogo, visualización 3D y cobros CoDi. El punto central no es mostrar un QR decorativo: es generar un Mensaje de Cobro real mediante la API de Pey, verificarlo desde servidor y reaccionar al resultado.

## Evidencia ya verificada

Existe un pago CoDi real confirmado en producción:

- Estado Pey: `PAID`
- Monto: `$0.10 MXN`
- Transacción: `01M9YCGJYW7BCAYBBB9GWY0PCE`
- Referencia: `1ceac5a6-5582-4d01-9b9f-d7badf135917`
- Clave de rastreo: `6357030216`
- Fecha: 15 dic 2026, 8:57:11 p.m. CDMX
- Pedido interno: `6b21fdebfe22c646d25ceef2`
- Estado interno: `paid`

La captura está en `docs/evidencia/pago-confirmado-pantalla.png` y el JSON sanitizado en `docs/evidencia/pago-codi-verificado.json`.

## Cómo revisar el producto

1. Abrir https://carton-craft-hub.base44.app/pey para ver la explicación pública del flujo.
2. Entrar a la app y crear una cuenta o iniciar sesión.
3. Completar un perfil de artesano de demostración si se solicita.
4. Ir a Pagos CoDi.
5. Revisar el taller `1 Taller 3D · Hackatón` de `$0.10 MXN`.
6. Generar un QR CoDi. No es obligatorio pagarlo: el jurado puede comprobar que Pey devuelve un QR real con monto, referencia y vencimiento.
7. Si desea pagarlo, debe hacerlo solo una vez desde una app bancaria con CoDi. Si no desea pagar, puede dejarlo vencer y comprobar que el sistema lo concilia y libera la reserva.
8. En Movimientos se observa el estado del pedido: pendiente, vencido o confirmado según la respuesta de Pey.

## Acceso

El recorrido público `/pey` no requiere login. El recorrido `/pagos` sí requiere una cuenta porque genera cobros reales y mantiene reservas por usuario. El jurado puede registrarse con su propio correo desde la pantalla de acceso. No se incluye una cuenta compartida por seguridad: la app opera cobros reales aunque sean de `$0.10 MXN`.

## Qué valida el servidor

Antes de entregar un beneficio, el servidor compara:

- estatus `PAID`;
- método `CODI`;
- moneda `MXN`;
- monto exacto;
- referencia externa del pedido;
- fecha de pago;
- consistencia del QR o identificador push.

Un pago tardío, duplicado o inconsistente pasa a revisión. Si no hay pago, el workflow vence el pedido y libera la reserva aunque la página se haya cerrado.

## Alcance honesto de la evidencia

El pago `PAID` confirma la autorización CoDi y su conciliación en Pey/Base44. No se afirma por separado el payout o liquidación final bancaria del receptor; eso requeriría evidencia adicional de liquidación.
