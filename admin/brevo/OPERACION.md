# Brevo para Calculadora Vigilante

Configuración del 23/09/2026. Cuenta gratuita dedicada exclusivamente a la calculadora.

## Incidencia del 6 de diciembre y preparación del arreglo (07/12/2026)

El 6 de diciembre, hora de Madrid, los registros de la función muestran **1.333
respuestas 503 y 9 respuestas 200** en `/sync`. El 7 de diciembre se ha observado
`HTTP_ERROR` junto con `BREVO_HTTP_401` en la versión 3 desplegada. En Brevo se
ha comprobado el bloqueo de IP desconocidas **activado** y tres IP de AWS/Irlanda
no autorizadas con fecha de uso del 6 de diciembre. Las alertas corresponden a la
clave de esta integración. Hay bloqueos por IP confirmados; no existe trazabilidad
suficiente para asignar retrospectivamente cada 503 individual a uno de ellos.

**143 cambios pendientes no significan 143 bajas.** `503` es el estado de nuestra
función ante un reintento seguro; `401` es el rechazo HTTP de Brevo. La reconciliación
diaria añade también registros sin cambios de consentimiento. No deducir bajas ni
enviar un boletín a partir del tamaño de la cola.

La rama de reparación prepara salida fija para `/sync` **y** la consulta de Brevo
de `/webhook`, manteniendo las llamadas a Supabase directas. Véase [EGRESS.md](EGRESS.md).
El propietario todavía no tiene proxy/servidor fijo: no se ha contratado ni activado
uno, ni desplegado esta versión. Los reintentos actuales permanecen activos y la
protección por IP no se ha modificado. No hay recuperación automática por salida directa.

Comprobación de `status.sql`, **07/12/2026 01:42:19 Madrid**:

| Comprobación | Resultado |
| --- | ---: |
| Cambios pendientes | 392 |
| Filas con último error `HTTP_ERROR` | 144 |
| Trabajos retenidos para revisión | 0 |
| Trabajos en curso | 0 |
| Pendientes previamente exportados | 141 |
| Pendientes exportados en estado inactivo | 0 |

Es una instantánea, no el resultado final del arreglo. La cola **no está vacía**.
El informe separa reintentos, ejecuciones en curso y trabajos retenidos; el estado
inactivo puede tener distintas causas y tampoco equivale por sí solo a una baja.
Repetir todas las comprobaciones justo antes del siguiente boletín.

Validación nueva: 62 pruebas Node del adaptador, worker y transporte, incluidas
alta, retirada web y retirada nativa con servicios/contactos simulados. Las cinco
consultas del `status.sql` actualizado se han ejecutado sin modificar datos reales.
Pendientes: soporte de red/TLS del proxy en el runtime desplegado, pruebas desde
la web con cuentas controladas, entrega nativa de la baja de Brevo y vaciado real.
Las pruebas simuladas **no** sustituyen esas verificaciones de extremo a extremo.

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

53 pruebas de adaptador/worker y 65 comprobaciones locales de base de datos. Comprobados en producción: controles de acceso, función autenticada, contacto sintético en Brevo con retirada y borrado de atributos, recepción de una notificación de contacto desconocido sin modificar datos y sincronización real de los permisos vigentes.

Desde la configuración inicial sí se han enviado pruebas y la campaña 5. Eso no acredita una prueba completa de retirada desde la web con una cuenta técnica en Auth de producción. Las verificaciones iniciales de retirada de consentimientos se ejecutaron en una base local desechable. Para este arreglo, completar las pruebas reales descritas en `EGRESS.md` antes de considerar resuelta la incidencia.

Los controles de seguridad de Supabase no detectan errores de base de datos. El aviso preexistente de protección contra contraseñas filtradas corresponde a una función de pago y no se ha contratado.
