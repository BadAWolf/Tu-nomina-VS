# Conexión de Brevo: salida directa y alternativa con IP fija

## Decisión actual y cambio aplicado

El propietario ha elegido expresamente la opción gratuita: mantener las llamadas
directas de Supabase a Brevo y desactivar el bloqueo de IP desconocidas de la API.
El cambio se realizó y se verificó en la interfaz de Brevo el **07/12/2026, hacia
las 02:06 de Madrid**. El filtro SMTP ya estaba desactivado y no se tocó.

No se ha contratado ni configurado un proxy ni añadido costes. El cambio inicial
del filtro no requirió desplegar código. Después se desplegó la versión 4 de
`brevo-marketing` con diagnóstico de estado HTTP y operación, en modo `direct`
y sin proxy. La función activa tras las pruebas es la **versión 13**, con la
recuperación segura de bajas nativas sin webhook. Se mantienen la clave de API, los tokens distintos de `/sync` y
`/webhook` y el cron existente. La primera comprobación posterior mostró HTTP 200
con `ok:true`, 253 cambios pendientes, 127 filas con último error `HTTP_ERROR` y
cero trabajos retenidos. Esa instantánea histórica precede al resultado final
registrado en [OPERACION.md](OPERACION.md).

El transporte de esta rama ya está desplegado en modo directo y sus registros
confirman lecturas reales de Brevo con HTTP 200. El modo proxy queda como
alternativa opcional, sin activar. Sus requisitos de contratación y configuración
no son pasos pendientes de la solución directa elegida.

## Resultado observado el 07/12/2026

A las **03:03:35 de Madrid**, después de las pruebas y su limpieza, la comprobación final confirmó sincronización automática
activa, último HTTP 200, **cero pendientes, errores, trabajos en curso, retenidos
o esperando reintento**, 425 filas sincronizadas y cero pendientes previamente
exportados, incluidos los inactivos. La audiencia elegible de Supabase era de
144 personas: 136 en novedades, 125 en colaboradores y 117 en ambas categorías.
Las 425 filas son las 424 originales y el registro de supresión conservado tras
eliminar la cuenta de prueba; no son 425 suscriptores. No se retiraron permisos de
usuarios reales durante las pruebas.

Se aplicó la migración `brevo_verified_native_unsubscribe_recovery`. El bundle
recuperado de la función **v13** coincide exactamente con el local y contiene solo
`index.ts`, sin el código auxiliar temporal de pruebas. Ese código auxiliar no
forma parte del repositorio ni del despliegue final.

Las [pruebas reales](OPERACION.md#pruebas-reales-de-alta-retirada-y-baja-nativa)
utilizaron una cuenta temporal propia sin contraseña ni envío de mensajes. Un JWT
real de usuario llamó a `save_marketing_choices`, el mismo RPC de la web: se
verificaron alta en listas 3/4, retirada de ambas, atributos falsos y metadatos
vaciados, con cola a cero. No se probó el acceso mediante la interfaz web.

Tras volver a dar permiso solo a esa cuenta, el formulario nativo de Brevo
confirmó la baja, fechada **01:34:13.253 UTC**, y se verificó el bloqueo. No se
observó una notificación entrante de Brevo asociada a esa baja. Al volver a
encolar únicamente el contacto de prueba, a las **01:51:32 UTC** la recuperación
había retirado las preferencias locales con motivo `unsubscribe`, un evento y
generación 6 aplicada como 6; listas, atributos y metadatos remotos quedaron
limpios. Un POST controlado al webhook devolvió `applied:true` y su repetición
`applied:false, reason:duplicate_event`, ambos HTTP 200. Eso verifica el handler,
no una entrega espontánea de esa notificación por Brevo.

Durante la limpieza hubo un HTTP 400 histórico en `/webhook`. La inspección API
confirmó `batched:false`, tipo marketing, los cuatro eventos esperados y destino
y autenticación correctos. Se añadió compatibilidad limitada a `contact_deleted`
con `email` como array de un elemento; se siguen rechazando arrays raíz, varios
destinatarios y arrays en otros eventos. El cuerpo del 400 no se capturó y no se
afirma su contenido exacto.

Una segunda prueba creó un contacto técnico directamente en Brevo, bloqueado,
sin listas y con preferencias falsas, sin Auth, mapeo local ni audiencia. Su
eliminación y GET 404 quedaron confirmados a las **02:01:49 UTC**. El monitor de
Brevo mostró una nueva entrega correcta, una fallida histórica y cero reintentos.
Los logs **02:01:35–02:03:34 UTC** confirmaron una llamada nativa a `/webhook`
con HTTP 200, sin POST controlados en esa ventana. Queda acreditada la entrega
nativa de eliminación tras la compatibilidad; la baja del formulario mantiene la
verificación por recuperación diaria, sin atribuirle una entrega no observada.

Se eliminaron el contacto de Brevo y la cuenta Auth, con lecturas 404 posteriores.
SQL confirmó cero cuentas, sesiones y consentimientos de la prueba. El formulario
técnico permanece etiquetado como pruebas, sin compartir ni enlazar desde la web
o campañas; no se afirma que se haya eliminado. No se envió ninguna campaña ni
correo. En v13, los POST sin credenciales a `/sync` y `/webhook` devolvieron HTTP
401 y las dos rutas auxiliares temporales devolvieron 404.

Antes del último cambio pasaron **118/118 pruebas Node** de autenticación/sesión y
Brevo, incluidas 79 de Brevo, y 15 pruebas de base de datos que cubren 14 escenarios.
Tras la compatibilidad final pasaron **52/52 pruebas focalizadas: 43 del worker y
9 de transporte**, parcialmente solapadas con la ejecución anterior. El auxiliar
temporal había pasado 19/19 comprobaciones y quedó fuera del repositorio y de la
función final. El frontend y los textos legales no se modificaron.
La evidencia histórica del primer vaciado y de la versión 4 se conserva en
[OPERACION.md](OPERACION.md). No se atribuye una causa exacta a cada 401 anterior
ni se afirma que se hayan recuperado todas las bajas históricas o futuras.

## Recuperación de bajas sin notificación

La reconciliación diaria usa únicamente evidencia explícita de baja de usuario
en `statistics.unsubscriptions.userUnsubscription[].eventTime`, con fecha válida
y zona `Z` u offset, confirmada por la última lectura bloqueada. El adaptador solo
devuelve la fecha normalizada. La base de datos compara atómicamente identidad,
lease, generación y consentimiento más reciente antes de retirar permisos.

Brevo bloquea el envío al efectuarse la baja nativa; su reflejo en Supabase puede
tardar **aproximadamente 24 horas más el tiempo de cola**. Las estadísticas
consultables abarcan 90 días. La ausencia de evidencia, una fecha inválida o más
antigua que el consentimiento, un bloqueo administrativo o un rebote no prueban
una retirada. Las bajas y quejas existentes no se degradan a bloqueo técnico.
No se desbloquea ni vuelve a suscribir automáticamente, y las escrituras
inciertas mantienen la revisión del lease antes de cualquier reintento.

## Comprobaciones de la recuperación directa

1. Ejecutar `status.sql` y registrar la hora, el último resultado del planificador,
   pendientes, errores, trabajos en curso y trabajos retenidos. Comprobar también
   que avanzan los pendientes previamente exportados: un `/sync` 200 puede
   corresponder a una cola vacía o a un rechazo nunca exportado resuelto localmente.
2. Seguir el vaciado hasta `pending=0`, `failed=0` e `in_progress_or_review=0`.
   Revisar expresamente los pendientes inactivos previamente exportados. No forzar
   acuses, vaciar tablas ni liberar leases por su mero vencimiento.
3. Verificar por separado la ruta `/webhook`. Una notificación sintética
   `contact_deleted` sobre una dirección sintética ausente en Brevo y en el mapa
   local permite comprobar la consulta de Brevo y el RPC sin crear cuentas ni
   cambiar usuarios: se espera una lectura 404 y la respuesta `unknown_contact`.
   Esta prueba solo acredita el handler y su conectividad; no acredita la entrega
   nativa de una baja ni la actualización completa de un consentimiento real.
4. Revisar las entregas y los eventos de bajas durante la incidencia. El webhook
   necesita consultar Brevo antes de modificar Supabase y pudo fallar por el mismo
   bloqueo de IP. Una cola vacía no demuestra por sí sola que se recibieron todas
   las bajas anteriores. La recuperación de baja exige evidencia nativa válida y
   vigente; un bloqueo sin ella sigue siendo supresión técnica `blocked`.
5. Registrar qué pruebas de extremo a extremo se realizaron y cuáles quedan sin
   acreditar. Las pruebas reales actuales verificaron el RPC utilizado por la web,
   el formulario nativo, la recuperación, un POST controlado y una entrega nativa
   de eliminación al webhook; no acreditan el acceso por la interfaz web ni la
   entrega espontánea de todos los webhooks. No convertir usuarios reales en pruebas.
6. Antes del siguiente boletín, volver a comprobar la cola, bajas, supresiones y
   solicitudes de eliminación. Una cola vacía no autoriza el contenido ni el envío.

Si una escritura queda retenida, confirmar el fin de la ejecución anterior y la
ausencia de peticiones en vuelo; comparar identidad y estado actual de Brevo con
Supabase. Si una creación incierta dejó un contacto existente sin ID local,
guardar primero su ID verificado, condicionando la actualización al lease
original. De lo contrario, un estado que ya sea inactivo podría resolverse
localmente como nunca exportado y omitir la limpieza del contacto remoto.
Solo entonces liberar la generación/token exactos con `brevo_fail` para volver
a reclamar el estado vigente. No usar `brevo_ack` como atajo ni liberar todas las
leases. El 07/12/2026 se revisó y liberó así un único trabajo; el detalle y el
resultado final de la cola se documentan en [OPERACION.md](OPERACION.md).

## Alternativa opcional: diseño con proxy

Esta alternativa se preparó antes de elegir la conexión directa. **No hay proxy
contratado, configurado ni activado en producción.** Publicar el código no crea
una IP fija. Su activación futura requiere una decisión específica del propietario.

```text
/sync ───── adapter ──┐
                     ├─ HTTPS CONNECT autenticado ─ IP reservada ─ api.brevo.com:443
/webhook ─ consulta ──┘
          verificadora

Ambas rutas ─ RPC de Supabase por fetch normal (sin cliente proxy)
```

En modo proxy, `egress.mjs` crea un cliente HTTP de Deno exclusivo para Brevo. Se inyecta como
`brevoFetchImpl` en el worker, tanto en el adaptador como en la consulta del webhook.
No se cambia `fetch` global, `HTTP_PROXY` ni `HTTPS_PROXY`. Supabase, Auth y RPC
conservan su conexión actual. Este diseño permitiría volver a activar el filtro
de IP de la API tras autorizar la IP fija; no describe la configuración vigente.

El túnel CONNECT conserva TLS entre la función y Brevo: el proxy no necesita la
clave de Brevo ni la clave de Supabase y no debe interceptar TLS. No se añaden CA
privadas ni se desactiva la verificación de certificados. No se admiten redirecciones,
endpoints de campañas ni destinos arbitrarios. Los timeouts, el control de versiones,
los reintentos y las retenciones por escritura incierta siguen en el worker original.
No hay fallback directo cuando falla el proxy.

### Infraestructura necesaria solo para la alternativa con proxy

Un proxy HTTPS CONNECT **de confianza**, administrado por el propietario o un
proveedor aprobado, con:

- IP pública de salida reservada que no cambie al reiniciar o cambiar de instancia.
  Autorizar únicamente esa IP (o las IP exactas del servicio de alta disponibilidad).
  Verificar también IPv6: o tiene salida fija autorizada, o el proxy sale solo por IPv4.
- TLS válido en el endpoint del proxy; autenticación exclusiva para esta integración.
- ACL que permita únicamente CONNECT a `api.brevo.com:443`; denegar el resto.
  Nunca un proxy abierto o gratuito desconocido, ni un rango general de AWS/Supabase.
- Sin inspección de TLS ni registros de encabezados, credenciales, correos o cuerpos.
  Las observaciones de la aplicación contienen solo `{status, operation}`.
- Protección contra abuso, límites de conexiones y mantenimiento del servidor.

No usar una IP dedicada de **envío de correo** de Brevo: no resuelve la salida HTTP
de Supabase. Tampoco resuelve el problema autorizar cada nueva IP efímera.
No hay proveedor ni coste contratado; no son decisiones pendientes de la solución directa.

### Configuración opcional en secretos del servidor

| Variable | Valor |
| --- | --- |
| `BREVO_EGRESS_MODE` | `proxy` |
| `BREVO_PROXY_URL` | Origen HTTPS del proxy, sin ruta, usuario, contraseña ni consulta |
| `BREVO_PROXY_USERNAME` | Usuario exclusivo del proxy |
| `BREVO_PROXY_PASSWORD` | Contraseña robusta del proxy, distinta de las demás claves |

La clave `BREVO_API_KEY` y los secretos actuales permanecen donde están. Nunca
guardar valores reales en GitHub, `.env` compartidos, capturas ni este documento.
Para mantener la salida directa ya desplegada, usar `direct` (valor predeterminado)
y dejar ausentes las tres variables de proxy. Una
configuración parcial o inválida falla al iniciar; no cambia silenciosamente a
conexión directa. La recuperación actual no requirió modificar estos secretos.
No habilitar `proxy` sin validarlo.

### Pasos solo si se elige activar el proxy en el futuro

1. Preparar y comprobar el proxy con su IP reservada. Verificar el soporte HTTPS
   CONNECT de `Deno.createHttpClient` en el runtime desplegado de Supabase; las
   pruebas Node con cliente inyectado no sustituyen esta comprobación de red/TLS.
2. Coordinar la autorización de esa IP exacta con la reactivación del bloqueo de
   IP desconocidas de la API. Identificar las integraciones legítimas antes de
   eliminar autorizaciones antiguas; revisar por separado cualquier cambio de SMTP.
3. Configurar juntos los cuatro secretos y verificar que el bundle desplegado
   contiene `edge/index.ts`, `worker.mjs`, `adapter.mjs` y `egress.mjs`, conservando
   rutas relativas y `verify_jwt=false`.
   Las dos rutas siguen autenticadas por sus tokens separados.
4. Con una cuenta de prueba controlada por el propietario, registrar desde la web
   el permiso de novedades y colaboradores. Confirmar listas 3/4 y atributos, y el
   acuse de su generación en la cola. Nunca convertir usuarios reales en pruebas.
5. Retirar desde la web ambos permisos. Confirmar desaparición de ambas listas y
   limpieza de atributos. Volver a consultar el estado canónico y `status.sql`.
6. Con otra cuenta de prueba suscrita, efectuar una baja nativa en Brevo. Verificar
   la entrega **real** del webhook, su lectura de Brevo por el proxy, el evento
   `unsubscribe` aplicado en Supabase y la retirada persistente de ambos permisos.
   Un bloqueo manual puede no emitir un evento de baja; no confundirlo con esta
   prueba. Un webhook sintetizado solo comprueba el handler, no la entrega nativa.
7. Interrumpir el proxy en el entorno de prueba: comprobar que no existe salida
   directa. Lecturas fallidas reintentan; escrituras inciertas quedan retenidas.
8. Reanudar y ejecutar `status.sql` hasta `pending=0`, `failed=0` y
   `in_progress_or_review=0`. Revisar expresamente los trabajos retenidos y los
   pendientes inactivos previamente exportados. No forzar acuses ni vaciar tablas.
9. Antes del siguiente boletín, comprobar de nuevo la cola, bajas, supresiones y
   solicitudes de eliminación. Una cola vacía no autoriza el contenido ni el envío.

Si una escritura queda retenida, confirmar fin de la ejecución anterior y ausencia
de peticiones en vuelo; comparar identidad y estado actual de Brevo con Supabase.
Solo entonces liberar la generación/token exactos mediante el RPC existente, para
volver a reclamar el estado vigente. Nunca liberar todas las leases por vencimiento.

Si se activase esta alternativa y fallase el proxy, conservar estado y reintentos.
El transporte no desactiva el filtro de Brevo ni cambia automáticamente a salida
directa. La decisión actual de conexión directa fue expresa y separada de ese
comportamiento del código. No publicar campañas con cambios pendientes sin resolver.

## Diagnóstico desplegado sin datos personales

La versión 13 desplegada conserva el diagnóstico del adaptador y de `/webhook`: solo estado HTTP de Brevo
y operación (`read`, `create`, `update`). Sin respuesta HTTP, no inventan un estado.
`/sync` conserva `HTTP_ERROR` para los reintentos y añade códigos como
`BREVO_HTTP_401` y `BREVO_OPERATION_READ`. `/webhook` devuelve `brevoHttp` con
los mismos dos campos si Brevo rechaza la consulta. Los fallos de Supabase no se
etiquetan como respuestas de Brevo. Una excepción del observador no altera la sincronización.
El despliegue de diagnóstico se realizó después del cambio de filtro y conserva
el modo directo. Las lecturas 200 observadas en Brevo no sustituyen la comprobación
final de la cola ni la prueba independiente de la ruta de bajas.

## Fuentes

- [Supabase: las funciones no tienen una salida estática; proxy de salida recomendado](https://supabase.com/kb/troubleshooting/why-supabase-edge-functions-cannot-provide-static-egress-ips-for-whitelisting-3d78b0).
- [Brevo: seguridad por IP](https://developers.brevo.com/docs/ip-security).
- [Brevo: autorizar y bloquear IP](https://help.brevo.com/hc/en-us/articles/5740111683858-Authorize-and-block-IP-addresses-for-API-and-SMTP-security).
- [Deno: cliente HTTP y proxy](https://docs.deno.com/api/deno/fetch/).
