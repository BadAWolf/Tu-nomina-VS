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
con diagnóstico de las respuestas de Brevo y, tras las pruebas de recuperación de
bajas y compatibilidad del webhook, la **versión 13 actualmente activa**, manteniendo el modo directo. El cron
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

### Diagnóstico inicial y revisión de una retención

Después de desactivar el filtro siguieron apareciendo rechazos 401. Se comprobó
en la interfaz que el filtro API permanecía desactivado y que la única clave
estaba activa, con acceso completo y caducidad en 2027. Estas comprobaciones no
demuestran por sí solas la causa de los rechazos posteriores; no se ha atribuido
un plazo de propagación no documentado al cambio de filtro.

Se desplegó el bundle preparado como **versión 4 de `brevo-marketing`**, con el
transporte en modo `direct`, sin proxy configurado. Incorporó el registro exclusivo del
estado HTTP y la operación (`read`, `create`, `update`), sin direcciones,
credenciales ni cuerpos. Sus registros confirmaron **lecturas reales de Brevo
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

Última comprobación, **07/12/2026 03:03:35 Madrid**, después de las pruebas y su limpieza:
la cola está al día, sin errores ni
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
| Filas sincronizadas | 425 |
| Pendientes previamente exportados | 0 |
| Pendientes exportados en estado inactivo | 0 |

La audiencia elegible actual en Supabase es de **144 personas**: 136 con permiso
de novedades, 125 de colaboradores y 117 con ambos. Las 425 filas sincronizadas
son las 424 originales más el registro de supresión conservado tras eliminar la
cuenta de prueba; incluyen estados inactivos y no son un recuento de suscriptores
ni de bajas. No se retiraron permisos de usuarios reales durante estas pruebas.

La función activa es **`brevo-marketing` v13**, con la migración
`brevo_verified_native_unsubscribe_recovery` aplicada. Se recuperó el bundle de
producción y se verificó su coincidencia exacta con el local: contiene únicamente
`index.ts` y no incluye el código auxiliar temporal de pruebas. Ese código auxiliar
no forma parte del repositorio ni del despliegue final.

### Pruebas reales de alta, retirada y baja nativa

Se creó una cuenta temporal propia de prueba, sin contraseña ni envío de mensajes.
Un JWT real de esa cuenta llamó a `save_marketing_choices`, el mismo RPC utilizado
por la web. Esto ejercitó la autenticación y el guardado real de preferencias;
no se realizó el acceso ni la interacción con los controles de la interfaz web.

- **Alta:** se comprobaron las listas 3 y 4 y los atributos de consentimiento en
  Brevo. La cola terminó a cero.
- **Retirada mediante el RPC de la web:** el contacto quedó sin listas gestionadas,
  con preferencias falsas y metadatos de consentimiento vaciados, comprobados por
  lectura posterior. La cola volvió a cero.
- **Baja nativa:** tras volver a dar permiso a esa misma cuenta de prueba, el
  formulario de Brevo mostró éxito. Se verificaron el bloqueo y el evento nativo
  de usuario fechado **07/12/2026 01:34:13.253 UTC**. No se observó una notificación
  entrante de Brevo asociada a esa baja.
- **Recuperación sin notificación:** se volvió a encolar únicamente el contacto
  de prueba. A las **01:51:32 UTC** el nuevo procedimiento había dejado las
  preferencias locales falsas, motivo `unsubscribe`, un evento registrado y
  generación 6 aplicada como 6. Brevo seguía sin listas gestionadas, con atributos
  falsos y metadatos vaciados. No se modificaron otros usuarios para esta prueba.
- **Handler de webhook e idempotencia:** un POST controlado con la identidad
  exacta del contacto de prueba ya bloqueado devolvió HTTP 200,
  `applied:true`, `reason:unsubscribe`. Repetirlo devolvió HTTP 200,
  `applied:false`, `reason:duplicate_event`. Fue una solicitud de prueba
  controlada; no acredita que Brevo entregase esa notificación por su cuenta.

Durante la limpieza apareció una respuesta **HTTP 400 en `/webhook`** coincidente
con la eliminación del contacto de prueba. Se verificó por API que el webhook
tenía `batched:false`, tipo marketing, los cuatro eventos esperados y destino y
autenticación coincidentes. Se añadió compatibilidad mínima para `contact_deleted`
con `email` como array de un solo elemento. No se admiten arrays raíz, varios
destinatarios ni ese formato en otros eventos; autenticación, fecha y GET 404
siguen siendo obligatorios. El cuerpo del 400 histórico no se capturó, por lo que
no se atribuye con certeza su contenido a esa forma de payload.

Al terminar, se eliminó el contacto de prueba en Brevo y se confirmó su ausencia
con una lectura 404. También se eliminó la cuenta Auth y se confirmó 404; las
comprobaciones SQL devolvieron cero cuentas, sesiones y consentimientos de esa
prueba. Se conserva el registro operativo de supresión necesario para
evitar su reimportación. No se envió ninguna campaña ni correo durante estas pruebas.

El formulario técnico de Brevo permanece claramente etiquetado como **pruebas**,
sin compartir ni enlazar desde la web o desde campañas. No se ha afirmado ni
verificado su eliminación.

### Entrega nativa de eliminación verificada tras la compatibilidad

Se creó un segundo contacto técnico directamente en Brevo, bloqueado, con
atributos de preferencias falsos y sin listas. No tuvo cuenta Auth, mapeo local
ni pertenencia a la audiencia. Se eliminó por API y se confirmó 404 a las
**02:01:49 UTC**. Tras recargar el monitor de Brevo hacia las 03:03 de Madrid,
aparecieron una entrega nueva correcta, una fallida histórica y cero reintentos.

Los registros **02:01:35–02:03:34 UTC** confirmaron **una llamada nativa a
`/webhook` con HTTP 200**. No hubo POST controlados en esa ventana. Esto acredita
la entrega real de la notificación de eliminación tras el cambio. La primera
consulta de logs fue anterior a su ingesta y no contenía todavía esa entrada.
No se confunde esta prueba con la entrega del evento de baja del formulario:
para aquel caso se verificó la recuperación mediante reconciliación diaria.

La comprobación final de las 03:03:35 de Madrid conservó cero pendientes, fallos
y leases en curso o revisión, 425 filas sincronizadas y la audiencia original de
144 personas. El bundle v13 se comprobó exacto al local, con un único `index.ts`
y sin rutas ni código auxiliar de pruebas. En v13, los POST sin credenciales a
`/sync` y `/webhook` devolvieron 401, y las dos rutas auxiliares temporales
devolvieron 404. No se modificaron el frontend ni los textos legales.

### Recuperación de bajas sin webhook y límites

La reconciliación diaria puede recuperar una baja nativa cuando Brevo conserva
evidencia explícita en `statistics.unsubscriptions.userUnsubscription[].eventTime`.
Solo se acepta una fecha válida con `Z` u offset explícito, confirmada por la última
lectura de un contacto bloqueado; solo su fecha normalizada sale del adaptador.
La base de datos compara atómicamente identidad, lease, generación y último
consentimiento antes de registrar la retirada. Un bloqueo administrativo, un
rebote, una fecha ausente o inválida, o un evento anterior al consentimiento no
se convierten en una retirada. Tampoco se degrada una baja o queja ya registrada
a un simple bloqueo técnico.

Brevo bloquea el envío al efectuarse la baja nativa. Su reflejo en Supabase mediante
la reconciliación diaria puede tardar **aproximadamente 24 horas más el tiempo de
cola**. Las estadísticas consultables abarcan 90 días: la ausencia de evidencia
no demuestra ausencia de bajas más antiguas. El mecanismo no desbloquea ni vuelve
a suscribir automáticamente; mantiene las retenciones ante escrituras inciertas
y no libera leases por su mero vencimiento.

Las pruebas acreditan el caso real descrito y los controles comprobados, no la
entrega de todos los webhooks ni la recuperación de todas las bajas históricas o
futuras. Antes de un envío sigue siendo necesario revisar el estado operativo.

### Primer vaciado y comprobaciones iniciales de la recuperación

Antes de crear la cuenta de prueba, `status.sql` confirmó a las **02:18:08 de
Madrid** cero pendientes, fallos y leases retenidos, con 424 filas sincronizadas.

En los registros de la versión 4, entre **01:13:30 y 01:18:30 UTC** del 7 de
diciembre (02:13:30–02:18:30 Madrid), se observaron 97 lecturas de Brevo con HTTP
200, dos lecturas 404 y dos creaciones 201, **sin respuestas 401 en esa ventana**.
Esto documenta la recuperación observada; no identifica la causa exacta de cada
rechazo anterior ni garantiza la ausencia de incidencias posteriores.

En esta fase inicial se envió desde la interfaz de Brevo una prueba del evento `contact_deleted`.
`function_edge_logs` registra una llamada a `/webhook` con HTTP 200 en la ventana
01:10:00–01:18:30 UTC. La comprobación posterior encontró **cero eventos de
proveedor recibidos desde las 01:06 UTC y cero contactos suprimidos**. La prueba
fue recibida sin modificar consentimientos. No se leyó el cuerpo de la respuesta,
por lo que no se atribuye el motivo exacto `unknown_contact` a partir del HTTP 200.

También se comprobaron ambas rutas mediante POST sin credenciales: `/sync` y
`/webhook` devolvieron HTTP 401, como exige su autenticación.

Hasta esta primera comprobación todavía no se había creado la cuenta de prueba.
Las pruebas posteriores de alta, retirada y baja nativa se documentan en
[la sección de pruebas reales](#pruebas-reales-de-alta-retirada-y-baja-nativa).
El evento `contact_deleted` inicial no era por sí solo una prueba de baja real.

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

Validación local inicial del 07/12/2026: 62 pruebas Node del adaptador, worker y transporte,
incluidas alta, retirada web y retirada nativa con servicios/contactos simulados,
y 65 comprobaciones de base de datos en memoria, todas correctas. Las cinco
consultas del `status.sql` actualizado se han ejecutado sin modificar datos reales.
Esta validación inicial se amplió después con las pruebas locales y reales
descritas en este documento. El soporte de red/TLS del proxy solo sería necesario
si se eligiese activar esa alternativa en el futuro.

También se incorpora a `schedule.sql` la tolerancia a respuestas no JSON que ya
se aplicó en producción el 4 de diciembre. No volver a ejecutar el script de
instalación sobre la base existente. Posteriormente se aplicó la migración específica
`brevo_verified_native_unsubscribe_recovery` para la recuperación de bajas verificadas.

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
- Recuperación de bajas nativas sin webhook a partir de evidencia explícita y vigente de Brevo; puede tardar aproximadamente 24 horas más cola. Una mera lista de bloqueo no demuestra retirada de consentimiento.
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

Antes de la compatibilidad final pasaron **118/118 pruebas Node** de autenticación/sesión y Brevo, incluidas las **79 pruebas de Brevo**, y **15 pruebas de base de datos que cubren 14 escenarios** de la nueva recuperación. Después del cambio de `contact_deleted` pasaron **52/52 pruebas focalizadas: 43 del worker y 9 de transporte**. Son ejecuciones parcialmente solapadas, no 170 pruebas distintas. El código auxiliar temporal de pruebas había pasado 19/19 comprobaciones y no está incluido en el repositorio ni en la función final. Las 65 comprobaciones locales de base de datos de la configuración inicial son evidencia histórica adicional.

Las [pruebas reales del 07/12/2026](#pruebas-reales-de-alta-retirada-y-baja-nativa) verificaron alta y retirada mediante el RPC utilizado por la web con JWT de usuario, baja mediante formulario nativo de Brevo, recuperación por reconciliación y aplicación/idempotencia de un webhook controlado. La prueba posterior acreditó además una entrega nativa de `contact_deleted` con HTTP 200. No se probó el acceso mediante la interfaz web ni se acreditó la entrega espontánea de la notificación de baja del formulario. La campaña 5 y los correos de prueba anteriores pertenecen a la configuración histórica; esta comprobación no envió campañas ni correos.

Vaciar la cola no demuestra que se hayan recibido todas las bajas nativas durante la incidencia. `/webhook` consulta Brevo antes de aplicar una baja y pudo fallar mientras estaba activo el bloqueo por IP. La reconciliación nueva puede recuperar una retirada con evidencia nativa válida; un bloqueo sin esa evidencia sigue siendo supresión técnica `blocked`. Revisar entregas, eventos y el límite de 90 días antes de afirmar que se recuperaron bajas anteriores.

Los controles de seguridad de Supabase no detectan errores de base de datos. El aviso preexistente de protección contra contraseñas filtradas corresponde a una función de pago y no se ha contratado.
