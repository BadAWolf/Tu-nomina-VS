# Revisión de seguridad — 2 de diciembre de 2026

## Cambios

- `ws` 8.21.3 → 8.23.1 y DOMPurify 3.4.15 → 3.5.0, manteniendo las versiones directas y las huellas del archivo de dependencias. La auditoría de npm pasó de dos paquetes con avisos a cero, incluyendo desarrollo. Son dependencias indirectas: la reconstrucción confirmó que el cliente de Supabase que se entrega al navegador no cambia; la biblioteca PDF coincide con la versión fijada. No se ha demostrado una explotación en la web.
- Las doce páginas usan CSP con huellas exactas y SRI en todos sus scripts. Las páginas informativas y legales dejan de confiar indiscriminadamente en cualquier script alojado en su mismo dominio. Las guías tienen ahora una política de recursos por defecto, igual que la calculadora. Las excepciones de recursos dinámicos y evaluación que necesita la integración publicitaria permanecen limitadas a las páginas con AdSense.
- Acciones de GitHub fijadas a commits, credenciales de Git no persistentes, instalación sin scripts de paquetes y tiempo máximo de ejecución. La comprobación de dependencias y el detector local de patrones de secretos se ejecutan en cada cambio, junto con las pruebas de la conexión de correo. Dependabot propone actualizaciones semanales: no las aplica ni publica sin revisión.
- Exclusión preventiva de archivos habituales de claves privadas y aviso de reserva de derechos del código e identidad originales. Se respetan las licencias de las dependencias, los derechos ya concedidos y los usos permitidos por ley.

## Verificaciones realizadas

- 183 pruebas de aplicación y 53 pruebas de la integración Brevo, todas correctas.
- Pruebas SQL de aislamiento entre cuentas, evidencias de consentimiento, perfiles opcionales, retiradas y permisos de comunidad. Usan cuentas ficticias dentro de transacciones revertidas; no modifican datos reales ni envían correos.
- Solicitudes anónimas a perfiles, preferencias y aceptaciones: rechazadas con 401. Entradas de sincronización y notificaciones Brevo sin autorización: rechazadas con 401.
- RLS activado en todas las tablas públicas; vista de preferencias con `security_invoker`; funciones privilegiadas de Brevo no ejecutables por visitantes o usuarios. Las tablas privadas de trabajo no tienen políticas de usuario a propósito: su acceso queda reservado al servicio.
- Sin coincidencias de los patrones de claves privadas comprobados en archivos versionados ni en el historial Git. Esto no equivale a demostrar que ningún secreto de cualquier formato pueda existir.
- Navegador real: las doce páginas bloquean scripts incrustados y archivos no incluidos en su política; la calculadora se oculta dentro de un marco. Sin errores JavaScript en las pruebas.
- Nómina, noches especiales, cuadrante, finiquito, IT y PDF comprobados a 320, 390, 768 y 1440 píxeles. Acceso al formulario de inicio de sesión comprobado; no se ha enviado ningún correo de prueba ni completado un acceso real con Google.

## Límites y pendientes

- El código que necesita el navegador sigue siendo público. Una licencia no bloquea técnicamente la descarga ni impide una imitación. No se desactiva copiar, seleccionar texto ni las herramientas del navegador: no proporcionarían protección real. No se ha convertido el repositorio en privado ni trasladado los cálculos a un servidor.
- Las guías y funciones de cálculo con cuenta usan restricciones de interfaz; no deben tratarse como secretos. Los datos personales se protegen en el servidor mediante permisos y RLS.
- Supabase sigue avisando de la protección de contraseñas filtradas desactivada. Según su documentación está disponible desde Pro; se conserva el requisito del propietario de no contratar servicios. No se ha simulado esa protección con una comprobación que solo exista en el navegador.
- La sesión del panel Supabase está caducada. No se han verificado en esta revisión la configuración administrativa de contraseñas, límites de Auth, redirecciones, ni el segundo factor de GitHub, Supabase, correo y dominio. El cliente tiene CAPTCHA activado, pero esto por sí solo no prueba su configuración en el servidor.
- GitHub Pages no permite configurar aquí cabeceras HTTP personalizadas: CSP se aplica desde HTML. La respuesta examinada no incluye HSTS. La protección con JavaScript contra marcos no equivale a `frame-ancestors`/`X-Frame-Options`. Para añadir esas cabeceras se necesitaría una capa de alojamiento/proxy que las gestione; no se ha cambiado el DNS durante esta revisión.
- No se ha realizado una prueba de carga o denegación de servicio en producción. Ninguna de estas medidas garantiza disponibilidad o seguridad absoluta. El mantenimiento y la protección de las cuentas propietarias siguen siendo necesarios.

## Referencias

- [Aviso de ws y versiones corregidas](https://github.com/websockets/ws/security/advisories/GHSA-37g9-w4hg-h9qr).
- [Aviso de DOMPurify](https://github.com/cure53/DOMPurify/security/advisories/GHSA-mrv2-3pqr-j5jr).
- [Seguridad de contraseñas en Supabase](https://supabase.com/docs/guides/auth/password-security).
- [Seguridad de GitHub Actions](https://docs.github.com/en/actions/reference/security/secure-use).
- [Compatibilidad de CSP con publicidad de Google](https://developers.google.com/publisher-tag/guides/content-security-policy).
