# Salida fija de Brevo: preparación y puesta en servicio

Estado: código preparado, **sin proxy contratado ni configurado**. No basta con
publicar estos archivos para obtener una IP fija. No se ha activado en producción.
El propietario ha confirmado que todavía no dispone de servidor/proxy.

## Diseño

```text
/sync ───── adapter ──┐
                     ├─ HTTPS CONNECT autenticado ─ IP reservada ─ api.brevo.com:443
/webhook ─ consulta ──┘
          verificadora

Ambas rutas ─ RPC de Supabase por fetch normal (sin cliente proxy)
```

`egress.mjs` crea un cliente HTTP de Deno exclusivo para Brevo. Se inyecta como
`brevoFetchImpl` en el worker, tanto en el adaptador como en la consulta del webhook.
No se cambia `fetch` global, `HTTP_PROXY` ni `HTTPS_PROXY`. Supabase, Auth y RPC
conservan su conexión actual. La protección por IP de Brevo permanece activada.

El túnel CONNECT conserva TLS entre la función y Brevo: el proxy no necesita la
clave de Brevo ni la clave de Supabase y no debe interceptar TLS. No se añaden CA
privadas ni se desactiva la verificación de certificados. No se admiten redirecciones,
endpoints de campañas ni destinos arbitrarios. Los timeouts, el control de versiones,
los reintentos y las retenciones por escritura incierta siguen en el worker original.
No hay fallback directo cuando falla el proxy.

## Infraestructura necesaria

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
La elección del proveedor y su coste quedan pendientes; no se ha contratado nada.

## Configuración en secretos del servidor

| Variable | Valor |
| --- | --- |
| `BREVO_EGRESS_MODE` | `proxy` |
| `BREVO_PROXY_URL` | Origen HTTPS del proxy, sin ruta, usuario, contraseña ni consulta |
| `BREVO_PROXY_USERNAME` | Usuario exclusivo del proxy |
| `BREVO_PROXY_PASSWORD` | Contraseña robusta del proxy, distinta de las demás claves |

La clave `BREVO_API_KEY` y los secretos actuales permanecen donde están. Nunca
guardar valores reales en GitHub, `.env` compartidos, capturas ni este documento.
Sin variables de proxy, el modo `direct` conserva el comportamiento anterior para
una actualización solo de diagnóstico. Configuración parcial/inválida falla al iniciar;
no se convierte silenciosamente en conexión directa. No habilitar `proxy` sin validarlo.

## Orden de activación y pruebas reales pendientes

1. Preparar y comprobar el proxy con su IP reservada. Verificar el soporte HTTPS
   CONNECT de `Deno.createHttpClient` en el runtime desplegado de Supabase; las
   pruebas Node con cliente inyectado no sustituyen esta comprobación de red/TLS.
2. Autorizar esa IP exacta en Brevo manteniendo el bloqueo de IP desconocidas.
   No eliminar IP antiguas hasta identificar qué integraciones legítimas las utilizan.
3. Configurar juntos los cuatro secretos y desplegar `edge/index.ts`, `worker.mjs`,
   `adapter.mjs` y `egress.mjs` conservando rutas relativas y `verify_jwt=false`.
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

Si el proxy falla tras activar la solución, conservar el estado y los reintentos;
no desactivar el bloqueo de Brevo ni cambiar a conexión directa como recuperación
automática. No publicar campañas hasta resolver los cambios pendientes.

## Diagnóstico sin datos personales

El adaptador y la consulta de `/webhook` emiten exclusivamente estado HTTP de Brevo
y operación (`read`, `create`, `update`). Sin respuesta HTTP, no inventan un estado.
`/sync` conserva `HTTP_ERROR` para los reintentos y añade códigos como
`BREVO_HTTP_401` y `BREVO_OPERATION_READ`. `/webhook` devuelve `brevoHttp` con
los mismos dos campos si Brevo rechaza la consulta. Los fallos de Supabase no se
etiquetan como respuestas de Brevo. Una excepción del observador no altera la sincronización.

## Fuentes

- [Supabase: las funciones no tienen una salida estática; proxy de salida recomendado](https://supabase.com/kb/troubleshooting/why-supabase-edge-functions-cannot-provide-static-egress-ips-for-whitelisting-3d78b0).
- [Brevo: seguridad por IP](https://developers.brevo.com/docs/ip-security).
- [Brevo: autorizar y bloquear IP](https://help.brevo.com/hc/en-us/articles/5740111683858-Authorize-and-block-IP-addresses-for-API-and-SMTP-security).
- [Deno: cliente HTTP y proxy](https://docs.deno.com/api/deno/fetch/).
