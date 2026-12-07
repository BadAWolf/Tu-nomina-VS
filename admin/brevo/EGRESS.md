# Conexión de Brevo: salida directa y alternativa con IP fija

## Decisión actual y cambio aplicado

El propietario ha elegido expresamente la opción gratuita: mantener las llamadas
directas de Supabase a Brevo y desactivar el bloqueo de IP desconocidas de la API.
El cambio se realizó y se verificó en la interfaz de Brevo el **07/12/2026, hacia
las 02:06 de Madrid**. El filtro SMTP ya estaba desactivado y no se tocó.

No se ha contratado ni configurado un proxy ni añadido costes. El cambio inicial
del filtro no requirió desplegar código. Después se desplegó la versión 4 de
`brevo-marketing` con diagnóstico de estado HTTP y operación, en modo `direct`
y sin proxy. Se mantienen la clave de API, los tokens distintos de `/sync` y
`/webhook` y el cron existente. La primera comprobación posterior mostró HTTP 200
con `ok:true`, 253 cambios pendientes, 127 filas con último error `HTTP_ERROR` y
cero trabajos retenidos. Esa instantánea histórica precede al resultado final
registrado en [OPERACION.md](OPERACION.md).

El transporte de esta rama ya está desplegado en modo directo y sus registros
confirman lecturas reales de Brevo con HTTP 200. El modo proxy queda como
alternativa opcional, sin activar. Sus requisitos de contratación y configuración
no son pasos pendientes de la solución directa elegida.

## Resultado observado el 07/12/2026

A las **02:18:08 de Madrid**, `status.sql` confirmó sincronización automática
activa, último HTTP 200, **cero pendientes, errores, trabajos en curso, retenidos
o esperando reintento**, 424 filas sincronizadas y cero pendientes previamente
exportados, incluidos los inactivos. La audiencia elegible de Supabase era de
144 personas: 136 en novedades, 125 en colaboradores y 117 en ambas categorías.

Los registros v4 entre **01:13:30 y 01:18:30 UTC** muestran 97 lecturas HTTP 200,
dos lecturas 404 y dos creaciones 201 en Brevo, sin 401 en esa ventana. La prueba
`contact_deleted` enviada desde Brevo produjo una llamada a `/webhook` con HTTP
200 en la ventana 01:10:00–01:18:30 UTC. La comprobación posterior encontró cero
eventos de proveedor recibidos desde las 01:06 UTC y cero contactos suprimidos:
la prueba no modificó consentimientos. No se leyó el cuerpo de respuesta ni se
afirma su motivo exacto. Los POST sin credenciales a `/sync` y `/webhook`
devolvieron HTTP 401, como corresponde a los controles de acceso.

Esta evidencia confirma el vaciado de la cola y la recepción de una prueba de
webhook. No se crearon cuentas de prueba Auth ni se realizó el ciclo completo de
alta y baja desde la web. El evento de prueba no acredita una baja real, la
recuperación de todas las bajas anteriores ni el funcionamiento de todas las
bajas futuras. Tampoco se atribuye una causa exacta a cada 401 anterior.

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
   las bajas anteriores. La reconciliación de un bloqueo nativo registra supresión
   técnica `blocked`, sin inventar una retirada de consentimiento.
5. Registrar qué pruebas de extremo a extremo se realizaron y cuáles quedan sin
   acreditar. Las 62 pruebas Node y 65 comprobaciones de base de datos en memoria
   correctas incluyen retiradas simuladas, pero no sustituyen una retirada desde
   la web ni la entrega nativa del webhook. No convertir usuarios reales en pruebas.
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

La versión 4 desplegada del adaptador y la consulta de `/webhook` observa solo estado HTTP de Brevo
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
