# Brevo para Calculadora Vigilante

Configuración del 23/09/2026. Cuenta gratuita dedicada exclusivamente a la calculadora.

## Recuperación con salida directa (07/12/2026)

El propietario ha elegido expresamente la opción gratuita: mantener las llamadas
directas de Supabase a Brevo y desactivar el bloqueo de IP desconocidas de la API.
El cambio se realizó y se verificó en la interfaz de Brevo el **07/12/2026, hacia
las 02:06 de Madrid**. El filtro SMTP ya estaba desactivado y no se modificó.
La autenticación mediante la clave de API y los tokens separados de `/sync` y
`/webhook` permanece vigente.

No se ha contratado ni configurado un proxy ni añadido costes. El cambio inicial
del filtro no requirió desplegar código; posteriormente se desplegó la versión 4
con diagnóstico de las respuestas de Brevo, manteniendo el modo directo. El cron
existente continúa procesando la cola. El modo proxy queda como alternativa
opcional; no es un requisito de la solución elegida. Véase [EGRESS.md](EGRESS.md).

Primera comprobación durante el vaciado, posterior al cambio:

| Comprobación | Resultado |
| --- | ---: |
| Último estado HTTP del planificador | 200 |
| `ok` del último resultado | `true` |
| Cambios pendientes | 253 |
| Filas con último error `HTTP_ERROR` | 127 |
| Trabajos retenidos para revisión | 0 |

Esta primera instantánea mostraba progreso, pero **todavía no acreditaba una cola
vacía**. Un 200 aislado puede corresponder a una ejecución sin consulta a Brevo.
El resultado final de abajo incluye pendientes previamente exportados, errores,
leases y respuestas del proveedor.

### Diagnóstico desplegado y revisión de una retención

Después de desactivar el filtro siguieron apareciendo rechazos 401. Se comprobó
en la interfaz que el filtro API permanecía desactivado y que la única clave
estaba activa, con acceso completo y caducidad en 2027. Estas comprobaciones no
demuestran por sí solas la causa de los rechazos posteriores; no se ha atribuido
un plazo de propagación no documentado al cambio de filtro.

Se desplegó el bundle preparado como **versión 4 de `brevo-marketing`**, con el
transporte en modo `direct`, sin proxy configurado. Registra exclusivamente el
estado HTTP y la operación (`read`, `create`, `update`), sin direcciones,
credenciales ni cuerpos. Sus registros ya confirman **lecturas reales de Brevo
con HTTP 200**. Esta evidencia acredita conectividad autenticada; el recuento final
de la cola figura a continuación. No implica una garantía de operaciones futuras.

Una creación con resultado incierto quedó retenida sin ID de proveedor local.
En la interfaz de Brevo se verificaron la existencia del contacto, la coincidencia
de dirección, su pertenencia a las listas 3 y 4 y las preferencias esperadas.
Se guardó el ID verificado mediante una actualización condicionada al lease
original. Más de dos minutos después de su vencimiento, `brevo_fail`, ejecutado
con rol `service_role` y la generación/token exactos, devolvió `true` y liberó
únicamente ese trabajo para una nueva reconciliación. **No se ejecutó
`brevo_ack` ni se dio por aplicada la generación.**

### Resultado final de la recuperación

`status.sql`, **07/12/2026 02:18:08 Madrid**: la cola está al día, sin errores ni
trabajos pendientes o retenidos, y la sincronización automática sigue activada.

| Comprobación | Resultado |
| --- | ---: |
| Sincronización automática | `true` |
| Último estado HTTP del planificador | 200 |
| Cambios pendientes | 0 |
| Trabajos en curso | 0 |
| Trabajos retenidos para revisión | 0 |
| Trabajos esperando reintento | 0 |
| Filas con último error | 0 |
| Filas sincronizadas | 424 |
| Pendientes previamente exportados | 0 |
| Pendientes exportados en estado inactivo | 0 |

La audiencia elegible actual en Supabase es de **144 personas**: 136 con permiso
de novedades, 125 de colaboradores y 117 con ambos. Las 424 filas sincronizadas
incluyen estados inactivos y no son un recuento de suscriptores ni de bajas.

En los registros de la versión 4, entre **01:13:30 y 01:18:30 UTC** del 7 de
diciembre (02:13:30–02:18:30 Madrid), se observaron 97 lecturas de Brevo con HTTP
200, dos lecturas 404 y dos creaciones 201, **sin respuestas 401 en esa ventana**.
Esto documenta la recuperación observada; no identifica la causa exacta de cada
rechazo anterior ni garantiza la ausencia de incidencias posteriores.

Se envió desde la interfaz de Brevo una prueba del evento `contact_deleted`.
`function_edge_logs` registra una llamada a `/webhook` con HTTP 200 en la ventana
01:10:00–01:18:30 UTC. La comprobación posterior encontró **cero eventos de
proveedor recibidos desde las 01:06 UTC y cero contactos suprimidos**. La prueba
fue recibida sin modificar consentimientos. No se leyó el cuerpo de la respuesta,
por lo que no se atribuye el motivo exacto `unknown_contact` a partir del HTTP 200.

También se comprobaron ambas rutas mediante POST sin credenciales: `/sync` y
`/webhook` devolvieron HTTP 401, como exige su autenticación.

No se crearon cuentas de prueba en Auth ni se efectuó una prueba completa de alta
y retirada desde la web con una cuenta controlada. La prueba de `contact_deleted`
no demuestra una baja real `unsubscribe`. Tampoco el vaciado acredita que se
recuperasen todas las bajas históricas o que todas las futuras se procesarán.

## Diagnóstico histórico del 6 y 7 de diciembre

El 6 de diciembre, hora de Madrid, los registros de la función muestran **1.333
respuestas 503 y 9 respuestas 200** en `/sync`. El 7 de diciembre se ha observado
`HTTP_ERROR` junto con `BREVO_HTTP_401` en la versión 3 desplegada. Antes del cambio
de las 02:06, en Brevo se comprobó el bloqueo de IP desconocidas **activado** y tres IP de AWS/Irlanda
no autorizadas con fecha de uso del 6 de diciembre. Las alertas corresponden a la
clave de esta integración. Hay bloqueos por IP confirmados; no existe trazabilidad
suficiente para asignar retrospectivamente cada 503 individual a uno de ellos.

**143 cambios pendientes no significan 143 bajas.** `503` es el estado de nuestra
función ante un reintento seguro; `401` es el rechazo HTTP de Brevo. La reconciliación
diaria añade también registros sin cambios de consentimiento. No deducir bajas ni
enviar un boletín a partir del tamaño de la cola.

Comprobación de `status.sql` **anterior al cambio**, **07/12/2026 01:42:19 Madrid**:

| Comprobación | Resultado |
| --- | ---: |
| Cambios pendientes | 392 |
| Filas con último error `HTTP_ERROR` | 144 |
| Trabajos retenidos para revisión | 0 |
| Trabajos en curso | 0 |
| Pendientes previamente exportados | 141 |
| Pendientes exportados en estado inactivo | 0 |

Es una instantánea histórica, no el resultado final del arreglo.
El informe separa reintentos, ejecuciones en curso y trabajos retenidos; el estado
inactivo puede tener distintas causas y tampoco equivale por sí solo a una baja.
Repetir todas las comprobaciones justo antes del siguiente boletín.

Validación local del 07/12/2026: 62 pruebas Node del adaptador, worker y transporte,
incluidas alta, retirada web y retirada nativa con servicios/contactos simulados,
y 65 comprobaciones de base de datos en memoria, todas correctas. Las cinco
consultas del `status.sql` actualizado se han ejecutado sin modificar datos reales.
El vaciado real se verificó a las 02:18:08 de Madrid. Las pruebas desde la web con
cuentas controladas y la entrega nativa de una baja real no quedan acreditadas por
las pruebas simuladas ni por el evento de prueba `contact_deleted`. El soporte de
red/TLS del proxy solo sería necesario si se
eligiese activar esa alternativa en el futuro.

También se incorpora a `schedule.sql` la tolerancia a respuestas no JSON que ya
se aplicó en producción el 4 de diciembre. No volver a ejecutar el script de
instalación sobre la base existente. No se aplica una nueva migración en esta preparación.

## Uso para Carlos

En Brevo, abre **Contactos → Listas**:

- **NV · Novedades de la calculadora**: quienes aceptan novedades, consejos y ofertas propias.
- **NV · Promociones de colaboradores**: quienes aceptan promociones de academias, material y otros colaboradores.

Una persona puede estar en ambas listas. No se deben sumar sus tamaños para contar personas distintas. Los nuevos permisos y retiradas de la web se sincronizan automáticamente; no hay que exportar todos los usuarios ni volver a importar CSV.

El remitente verificado es **Calculadora Vigilante <novedades@correo.calculadoravigilante.com>**. Las respuestas llegan a **badawolfprivado@gmail.com**. Los mensajes de acceso y recuperación siguen con Resend.

Hay dos plantillas inactivas: **Boletín** y **Bienvenida al boletín**. No existe una bienvenida automática ni una campaña programada. Registrarse en la calculadora no suscribe a nadie por sí solo.

Para una campaña: preparar el contenido, elegir la lista que corresponde, verificar que la sincronización esté al día y revisar la previsualización y la baja antes de autorizar el envío. La campaña 5 se envió el 04/12/2026. Revisar la configuración de seguimiento en cada campaña; no darlo por desactivado por usar estas plantillas.

La edad y localidad permanecen en Supabase. Una campaña por zona necesita una selección actualizada en Supabase, con permiso de personalización, sin exportar esos atributos a Brevo. Las listas generales no son listas por provincia.

## Actualización y controles

- Función privada `brevo-marketing`; secretos exclusivamente en Supabase.
- Listas 3 y 4; cinco atributos `NV_*` de preferencias y constancia del permiso.
- Cron `brevo-preferences-sync`: revisa la cola cada minuto y procesa hasta cinco registros por invocación; solo llama a la función si hay trabajo. Puede tardar más durante una carga inicial o incidencia.
- Reconciliación diaria paginada de 100 cuentas por bloque. Los cambios nuevos se encolan mediante disparadores al guardarse.
- Webhook 2200899: bajas, quejas, rebotes permanentes y eliminación de contactos. Autenticación separada de la del actualizador.
- Las bajas generales retiran ambas categorías. Los rebotes y otros bloqueos técnicos impiden entregar, sin inventar que el usuario retiró su consentimiento.
- Los rechazos nunca exportados se resuelven solo en Supabase, sin consultar esas direcciones en Brevo.
- Una baja general en Brevo no se revierte automáticamente. Si alguien quiere volver a suscribirse, hay que revisar su solicitud verificada y el bloqueo antes de restablecer el envío.
- No hay una función de envío de campañas en esta integración.

## Revisar antes de enviar

Ejecutar `status.sql` como propietario en Supabase. Debe estar la cola al día, sin fallos ni trabajos retenidos pendientes. No enviar mientras haya solicitudes de baja o supresión sin resolver. Para una lista local, volver a comprobar también el permiso de personalización.

Un fallo incierto retiene el trabajo para evitar duplicar una operación o restaurar un permiso antiguo. No liberar un bloqueo solo porque haya vencido: verificar que la ejecución haya terminado y comprobar el estado actual de Brevo. `last_result` del planificador y los códigos seguros del worker ayudan a diagnosticarlo, sin mostrar direcciones ni claves.

La eliminación completa en Brevo se tramita administrativamente: suprimir envíos no equivale a borrar el contacto. Tras verificar una solicitud de supresión, completar la retirada en ambos proveedores y revisar la conservación mínima necesaria para evitar reimportaciones. No conservar perfiles demográficos en Brevo.

La clave creada caduca el 23/09/2027; Brevo indica también caducidad tras 90 días sin uso. Si caduca o se revoca, reemplazar `BREVO_API_KEY` en los secretos de Supabase. Nunca pegarla en GitHub, HTML ni mensajes.

## Verificaciones y límites

La validación local más reciente comprende 62 pruebas Node y 65 comprobaciones de base de datos en memoria. Comprobados en producción durante la configuración inicial: controles de acceso, función autenticada, contacto sintético en Brevo con retirada y borrado de atributos, recepción de una notificación de contacto desconocido sin modificar datos y sincronización real de los permisos vigentes.

Desde la configuración inicial sí se han enviado pruebas y la campaña 5. Eso no acredita una prueba completa de retirada desde la web con una cuenta técnica en Auth de producción. Las verificaciones iniciales de retirada de consentimientos se ejecutaron en una base local desechable. Para esta recuperación, registrar las comprobaciones directas de `EGRESS.md` y mantener explícitos los límites de las pruebas de bajas.

Vaciar la cola no demuestra que se hayan recibido todas las bajas nativas durante la incidencia. `/webhook` consulta Brevo antes de aplicar una baja y pudo fallar mientras estaba activo el bloqueo por IP. La reconciliación de un bloqueo nativo registra supresión técnica `blocked`; por sí sola no convierte ese bloqueo en retirada del consentimiento. Revisar las entregas y los eventos antes de afirmar que se recuperaron bajas anteriores.

Los controles de seguridad de Supabase no detectan errores de base de datos. El aviso preexistente de protección contra contraseñas filtradas corresponde a una función de pago y no se ha contratado.
