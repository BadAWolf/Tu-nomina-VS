# Uso de la calculadora por modo

Propiedad GA4: **Nomina Vigilante** (nombre antiguo de la marca), `535778137` (cuenta `393428819`).

Se conserva el evento `calculation_complete`: se envía una vez después de cada cálculo correcto. No se crean eventos adicionales ni se altera la serie de cálculos totales. Elegir un modo, editar un turno, abrir el acceso a la cuenta o intentar calcular datos inválidos no cuenta.

## Dimensiones configuradas

Ambas están registradas con ámbito **Evento** en Administrar → Definiciones personalizadas.

| Nombre en Analytics | Parámetro | Valores |
| --- | --- | --- |
| Modo de cálculo | `calculation_mode` | `manual`, `cuadrante`; solo para nóminas |
| Tipo de calculadora | `calculator_type` | `nomina`, `finiquito`, `baja` |

La baja y el finiquito no heredan el modo que se dejó seleccionado en la nómina. La lista de valores se valida en `cookies.js`; no se envían horarios, salarios, categorías profesionales, correos ni identificadores de cuenta.

## Cómo consultar

En **Explorar**, crear una tabla libre:

1. Importar las dimensiones **Nombre del evento**, **Tipo de calculadora** y **Modo de cálculo**.
2. Importar las métricas **Número de eventos** y **Total de usuarios**.
3. Poner **Modo de cálculo** en filas y las dos métricas en valores.
4. Filtrar **Nombre del evento** = `calculation_complete` y **Tipo de calculadora** = `nomina`.
5. Elegir un periodo posterior a la publicación de esta medición.

**Número de eventos** son cálculos completados; **Total de usuarios** son los usuarios que Analytics distingue en cada modo. Una misma persona puede aparecer en ambos si usa los dos; no sumar las filas para obtener personas únicas. Tampoco equivale a cuentas registradas: puede haber uso sin cuenta, distintos dispositivos o cookies borradas.

Las dimensiones nuevas pueden tardar entre 24 y 48 horas en aparecer en informes después de recibir datos. [Documentación de Google](https://support.google.com/analytics/answer/14240153).

## Alcance y comprobaciones

- Solo se mide con consentimiento de Analytics, en el dominio de producción y fuera de las URL de autenticación. No se recuperan eventos anteriores al consentimiento. Los bloqueadores pueden reducir la medición.
- No se puede clasificar el histórico previo al cambio. Un valor `(not set)` no equivale a modo manual: puede ser un navegador con la versión anterior u otro evento.
- `pdf_export` conserva su medición anterior de descargas y archivos compartidos; esta mejora clasifica cálculos, no PDF.
- `tests/calculation-analytics.test.cjs` comprueba manual → cuadrante → manual, cálculos inválidos, baja/finiquito y acceso a la cuenta. `tests/analytics.test.cjs` comprueba consentimiento, privacidad y valores permitidos.
