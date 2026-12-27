# Calculadora Vigilante

Calculadora gratuita de nómina, cuadrante, finiquito e incapacidad temporal, con tablas de 2026 del convenio estatal de empresas de seguridad. Los resultados son estimaciones: hay que contrastar bases, contrato, complementos y retenciones reales.

La nómina básica permite cálculos sin cuenta. Supabase gestiona cuentas verificadas, acceso con Google, recuperación de contraseña y preferencias opcionales de publicidad. Los cálculos, el cuadrante y los PDF permanecen en el dispositivo. Analytics solo se activa con consentimiento y recibe eventos sin correos ni importes.

La medición de cálculos distingue nóminas manuales y con cuadrante, además de pagas extra, finiquitos y bajas. Consulta [cómo ver los usos y usuarios por modo en Analytics](admin/ANALYTICS-MODOS.md).

## Organización del repositorio

| Ubicación | Contenido |
| --- | --- |
| `*.html` | Calculadora, guías, colaboradores y páginas legales con sus URL públicas estables. |
| `*.js` | Funcionalidad de la aplicación. `calculator-engine.js` y `calculation-rules.js` contienen todos los cálculos, sin acceso a la página. |
| `brand.css` | Identidad común: colores, letra y una sola escala de tamaños para todas las páginas. |
| `calculator.css`, `pages.css` | Estructura de la calculadora y de las páginas de contenido. Las páginas no llevan estilos incrustados. |
| `legal.css`, `legal-navigation.css`, `auth.css`, `install.css`, `ad-layout.css` | Páginas legales, cuenta, instalación y espacios publicitarios. |
| `brand.svg`, `favicon*`, `icon-*`, `apple-touch-icon.png` | La identidad verde actual, en los formatos que necesita cada navegador. |
| `og-image.png` | Imagen que muestran WhatsApp, Telegram y las redes al compartir un enlace. Su origen es `admin/og-image.html`. |
| `manifest.json`, `robots.txt`, `sitemap.xml`, `CNAME` | Instalación, indexación y dominio. |
| `admin/` | Consultas del propietario y herramientas de construcción; excluidas de la web publicada. |
| `tests/` | Pruebas automáticas y verificaciones de permisos; excluidas de la publicación. |
| `.github/workflows/` | Ejecuta todas las pruebas y comprueba las huellas SRI en cada cambio. |
| `email-templates/` | Plantillas de los correos; excluidas de la publicación. |
| `vendor/` | Bibliotecas distribuidas con la web y sus licencias. |
| `*-schema.sql` | Esquemas versionados para mantenimiento; excluidos de la publicación. |

La rama de trabajo y publicación es `main`. No se mantienen ramas ni carpetas de copia de la aplicación antigua. Git conserva el historial normal de cambios, que no forma parte de la web servida. `.gitignore` evita incorporar dependencias, secretos y archivos de copia.

## Seguridad y uso del código

El código y la identidad originales tienen reserva de derechos en `LICENSE.txt`;
las dependencias conservan sus licencias. Publicar una web exige entregar HTML,
CSS y JavaScript al navegador: estos archivos no pueden convertirse en secretos.
La reserva de derechos no impide técnicamente las copias ni otorga exclusividad
sobre fórmulas o funciones generales.

Todas las páginas fijan las huellas de sus scripts mediante CSP y SRI. La excepción
`unsafe-eval` y los recursos externos dinámicos se mantienen solo en las páginas
que integran publicidad de Google. Las restricciones del navegador no sustituyen
las políticas de acceso de la base de datos.

Antes de publicar, ejecutar `npm audit`, `node admin/check-secrets.cjs` y `npm test`.
La comprobación de secretos detecta patrones conocidos, no todos los posibles.
GitHub ejecuta esas verificaciones en cada cambio; Dependabot propone revisiones
semanales de dependencias, sin fusionarlas automáticamente. Las acciones se fijan
por su identificador de versión inmutable y no conservan credenciales de Git.

## Desarrollo local

Node.js 22. Instalar dependencias con `npm ci`; ejecutar `npm test`. Después de modificar cualquier script, ejecutar `node admin/build-ad-csp.cjs` para actualizar sus huellas SRI y la CSP, y subir el número `?v=` de los archivos cambiados para que los navegadores no usen la copia antigua. `npm run build:auth` reconstruye el cliente de Supabase. Servir la raíz con un servidor HTTP local. Las claves publicables están en `auth-config.js`; los secretos SMTP, OAuth y CAPTCHA pertenecen a los paneles de los proveedores y nunca al repositorio.

Los esquemas SQL y las consultas administrativas están versionados para revisión; no se ejecutan automáticamente al publicar. `_config.yml` excluye código de desarrollo, consultas y plantillas del sitio servido por GitHub Pages. GitHub Pages no admite cabeceras propias: las políticas CSP van dentro del HTML y `frame-protection.js` impide que la web se cargue dentro de marcos ajenos.

Después de los esquemas de autenticación y marketing, `marketing-profile-schema.sql` añade el perfil publicitario opcional (franja de edad, provincia y ciudad) y `save_marketing_choices`, una transacción con permisos del usuario y RLS. El historial registra el consentimiento de personalización sin guardar copias antiguas de edad o ciudad. Retirar ese permiso borra el perfil; los clientes de marketing v1 siguen siendo compatibles y no conceden personalización. Los scripts `tests/marketing-rls.sql` y `tests/marketing-profile-rls.sql` verifican permisos y borrado con usuarios ficticios en una transacción que se revierte. Las migraciones de esta actualización se aplicaron mediante Supabase MCP, con los nombres `optional_consented_marketing_profile` y `allow_admin_personalization_withdrawal`.

## Cálculos

Nómina, finiquito y baja usan las tablas y cotizaciones del año que se calcula (2026 y 2027). Criterios, fuentes y cómo añadir un año en [Tablas por año](admin/TABLAS.md).

Nochebuena y Nochevieja se marcan con dos interruptores o se detectan en el cuadrante. Criterios en [Noches especiales](admin/NOCHES-ESPECIALES.md).

**Ampliación de diciembre de 2026:** se añaden jefe/a de seguridad e inspector/a, con sus tablas propias. Director/a de seguridad no se ofrece como categoría al no tener una fila salarial específica en el convenio. El plus de residencia en Ceuta/Melilla está disponible para todas las categorías en nómina, finiquito e IT: 25 % de la base, sin pagas extra. Los datos, límites y la lista completa de 64 niveles están en [Categorías del convenio](admin/CATEGORIAS-CONVENIO.md). Pruebas específicas: `tests/direccion.test.cjs`, `tests/inspector.test.cjs` y `tests/residencia.test.cjs`.

Los formularios son cortos a propósito: se piden solo los datos que una persona conoce sin mirar varias nóminas. El motor está en `calculator-engine.js`, sin acceso al DOM, y usa las tablas de cada año y las reglas de `calculation-rules.js`.

- **Nómina.** Categoría, jornada (completa: mes entero; parcial: con sus horas, en proporción), responsable de equipo (10 % del salario base), plus de servicio, antigüedad, horas (a mano o con el cuadrante), vacaciones, pagas prorrateadas e IRPF. En parcial, menos horas se pagan en proporción; las horas por encima son extra en jornada completa y complementarias en jornada parcial, con el mismo valor de hora del convenio. Las vacaciones cuentan como horas de jornada (horas de contrato ÷ 31 por día) y, si se indica, se añade la media de pluses habituales ÷ 31 por día.
- **Cuadrante.** Cada hora cuenta en el día natural en que se trabaja. Sábados, domingos y festivos nacionales cuentan solos para el plus de fin de semana y festivos: el interruptor del día sale activado y, si se quita, ese día se guarda con `nofest` y se calcula como uno normal. Los festivos autonómicos o locales se marcan a mano (`fest`). El cuadrante se guarda solo en el dispositivo (`cuadrante_vigilante`); `tests/cuadrante.test.cjs` lo comprueba, también con cuadrantes guardados antes de este cambio.
- **Finiquito.** «Me falta cobrar el último mes» suma el sueldo de los días trabajados (treintavas), sin noches ni festivos. Vacaciones pendientes (salario mensual ÷ 31 por día, art. 57, con cotización), parte pendiente de cada paga extra no prorrateada (se suponen cobradas el día 15 de marzo, julio y diciembre) e indemnización: fin de contrato temporal 12 días por año (tributa en IRPF), despido objetivo 20 días (máx. 12 meses) e improcedente 33 días (45 antes del 12/02/2012, con sus topes), exentas. No incluye el sueldo de los días del último mes.
- **Baja (IT).** Desde el 1/12/2026 se usa la base de dos meses antes (art. 171 LGSS, RDL 31/2026); antes, la del mes anterior. Es opcional; sin ella se usa la base mínima del convenio con la prorrata de pagas. Tramos del art. 51: 1.ª baja del año 50 % días 1–3; 1.ª y 2.ª 80 % días 4–20 (desde la 3.ª, 60 %); después 100 % hasta el día 40, 90 % hasta el 60, 80 % hasta el 90 (hasta el 100 en la 1.ª baja) y 75 % en adelante. Hospitalización: 100 % los primeros 40 días. Accidente laboral: el primer día va en nómina y después el mayor entre el 75 % de la base y el salario de tablas.

Los botones de categoría muestran el bruto de un mes completo (salario base y pluses fijos, sin antigüedad ni horas); `tests/calculator-engine.test.cjs` comprueba que coincide con lo que calcula el motor.

`tests/calculator-engine.test.cjs` y `tests/rules.test.cjs` se ejecutan con Node sin dependencias. El resto de pruebas usa `jsdom` y `jspdf` (`npm ci`).

## Cuentas, guías y publicidad

El registro (correo o Google) incluye en el mismo paso las casillas opcionales de publicidad y la provincia. Con correo, la elección viaja en los metadatos de la cuenta (`nv_signup`) y se aplica, junto con la aceptación de las condiciones, al confirmar la dirección; después se borra. Con Google, se elige en el último paso de activación. Las cuentas antiguas sin elección ven una única ventana opcional. El marcado de los diálogos está en `auth-ui.js`, compartido por todas las páginas con cuenta.

Las guías del sector (convenio, derechos, cómo leer la nómina y preguntas frecuentes) muestran el principio a todo el mundo y el resto a las personas registradas (`guide-gate.js`). El texto completo sigue en el HTML y está marcado como contenido de acceso restringido en los datos estructurados (`isAccessibleForFree: false` sobre `.guide-locked`), como indica Google para no perder posicionamiento. No es una barrera de seguridad.

## Iconos y actualizaciones

`brand.svg` es el dibujo maestro del escudo verde. Las imágenes PNG de 32, 180, 192 y 512 píxeles son versiones de ese mismo dibujo; las versiones para iOS y Android adaptable tienen fondo opaco. No son copias del logotipo anterior.

- Google dispone de `/favicon.png` (192 × 192), con una URL estable y enlazada desde todas las páginas.
- `/favicon.ico` contiene el mismo logo en 32 y 192 píxeles para navegadores que buscan la ruta convencional. Se reconstruye con `npm run build:favicon`, sin instalar herramientas adicionales.
- El manifiesto enlaza las imágenes Android de 192 y 512 píxeles y la variante adaptable. iOS utiliza `apple-touch-icon.png` (180 × 180).
- Las páginas indexables enlazan `og-image.png` (1200 × 630, menos de 300 KB) en sus etiquetas Open Graph. No lleva importes ni años sueltos, para que no caduque cada enero. Para cambiarla, editar `admin/og-image.html`, abrirlo a 1200 × 630 y guardar la captura como `og-image.png`. WhatsApp guarda en caché las vistas previas: un enlace ya compartido puede tardar en mostrar la imagen nueva.
- Se mantienen `manifest.json`, `id`, `start_url` y las rutas de imágenes existentes. Cambiarlas o borrarlas puede perjudicar la actualización de accesos instalados. Esas rutas sirven el logo nuevo, también sin parámetros de versión.

La web no puede sustituir directamente la imagen guardada por el sistema de un visitante. Google vuelve a rastrear y procesar el favicon a su ritmo; una solicitud en Search Console no garantiza una fecha. Chrome en Android puede actualizar una instalación WebAPK al detectar cambios en el manifiesto; un acceso directo o una instalación de otro navegador puede comportarse de otra manera. No se deben borrar datos o desinstalar para forzar una actualización desde el código.

Referencias: [Favicon en Google Search](https://developers.google.com/search/docs/appearance/favicon-in-search), [actualización de manifiestos en Chrome](https://web.dev/articles/manifest-updates).

## Identidad, cuenta y PDF

- Nombre único: **Calculadora Vigilante** (hasta el 25/12/2026, «Nómina Vigilante»; condiciones y privacidad lo recuerdan). «Calculadora Nómina Vigilante de Seguridad» se conserva en el título de la portada porque es la frase con la que la gente busca. Bajo el icono del móvil pone «Calculadora VS». Los textos de los permisos de publicidad están en `auth-ui.js`, `index.html` y la función `private.stamp_marketing_consent`: tienen que coincidir.
- La barra verde, la portada con el escudo (`escudo.svg`) y la escala de letra están al final de `brand.css` y valen para todas las páginas. Guías y páginas informativas usan solo cuatro tamaños de letra.
- `auth-ui.js` dibuja la ventana de la cuenta con dos pestañas, «Entrar» y «Crear cuenta». La contraseña se pide una vez, con un botón «Ver». «Reenviar el correo de verificación» solo aparece cuando hace falta. El botón de Google no lleva icono hasta tener el oficial.
- El PDF del cuadrante lo dibuja `dibujarCuadrantePDF` (`calculator.js`): cada turno sale entero el día en que empieza, el día siguiente a una noche pone «Saliente» y «Días trabajados» cuenta los turnos. El reparto real de horas por día natural no cambia.
- Colaborador en el PDF: no se imprime nada mientras no exista `window.VIGILANTE_PDF_SPONSOR = {name, phone, email, web, logo, qr}` (logo y QR como `data:image/png`). Siempre sale rotulado «Con la colaboración de».
- Modo oscuro: `tema.js` (primer script de cada página) pone la clase `nv-oscuro` si se encendió en el menú, y dibuja ese botón. Los colores están en `oscuro.css`, la última hoja de estilos. Va apagado de serie: sin la clase, la web no cambia. Al añadir un color fijo a otra hoja hay que darle aquí su versión oscura.
- Botón de Google: `google.png` es el logotipo oficial, sin cambiar (54 × 54, de `google/GoogleSignIn-iOS`). Los colores del botón son los de sus normas de marca: https://developers.google.com/identity/branding-guidelines
- Nochebuena y Nochevieja, al escribir las horas: el bloque sale en diciembre y enero, o si se elige un año anterior al actual (`epocaNochesEspeciales` en `calculator.js`).
- Entrar con Google no recarga la página: `auth.js` abre Google en otra ventana (en móvil y tableta, una pestaña) que vuelve a `windowRedirect`. Allí `entrada.js`, el primer script de cada página con cuenta, deja la respuesta en `nv-entrada` y cierra la ventana; la página de siempre la recoge, la comprueba con `setSession` y sigue donde estaba. No depende de `window.opener`, que Google puede cortar. Si el navegador no deja abrir ventanas, si la ventana no trajo nada la vez anterior, si es la app instalada o el navegador de la app de Google (`GSA/`), va y vuelve la página entera como antes. Dentro de TikTok, Instagram o Facebook, Google rechaza la entrada (`disallowed_useragent`): el botón lo explica en vez de llevar a un error.
- Entrada sin parpadeo: `entrada.js` se ejecuta antes de pintar. Si se vuelve de Google o de un correo, guarda los datos en `NVEntrada` y limpia la dirección; si hay una sesión guardada, la barra enseña «Mi cuenta» en vez de «Iniciar sesión». `auth.js` lo confirma o lo retira (`settle`). `guide-gate.js` hace lo mismo con las guías. En la barra, los dos botones comparten hueco para que no se mueva al entrar.
- Ventana de cuenta: mide y está siempre igual en todos los pasos, en `%` (Safari recalcula `dvh`). La cabecera es fija y solo se desplaza `.auth-body`. Entra con una animación de opacidad y desplazamiento, y sale con `VigilanteAuthUI.leave`, que espera antes de cerrar: no usar `dialog.close()` directamente. Las tres ventanas (cuenta, bienvenida y avatar) se registran con `VigilanteAuthUI.adopt`. Si un navegador la dejara fuera de la vista, `keepInView` la recoloca. «Entrar» y «Crear cuenta» comparten la parte de arriba y sus campos no cambian de sitio. La página de detrás la sujeta `guard` (dedo, rueda y AvPág); no usar `overflow:hidden` en `html`, que quita la barra de desplazamiento y deja una franja clara. En el móvil no abre el teclado sola y añade al final el hueco que tapa el teclado.
- Turnstile solo se ve si pide marcar algo (`interaction-only`) y empieza al tocar el formulario, no al abrir la ventana.
- Correos de confirmar y recuperar: Supabase envía uno por minuto y dirección, y cada correo nuevo anula el enlace del anterior. Por eso el botón cuenta atrás (`pace` en `auth.js`) y los mensajes piden abrir el último. En Gmail los correos con el mismo asunto se agrupan y es fácil tocar el viejo.
- Sesión: al renovarse sola no se descarta la comprobación en curso, y perder la conexión no cierra la sesión ni cambia de vista (`verifiedUser` en `auth.js`). Si no se puede comprobar la cuenta, se avisa y se reintenta en vez de pedir otra vez el registro.
- Titular: el nombre aparece solo en `privacidad.html#responsable` (lleva `noindex`) y condiciones enlaza ahí. No añadirlo a guías, portada, contacto, correos ni a la ventana de la cuenta. NIF y domicilio no se publican mientras la web no dé ingresos. **Antes de que AdSense muestre anuncios o de cobrar a un colaborador**, hay que publicar nombre, NIF y domicilio en condiciones (art. 10 LSSI).
- Finiquito: si el motivo no es la baja voluntaria, el resultado y el PDF avisan de los 20 días hábiles para reclamar.

## Comunidad y buscadores

- La comunidad de WhatsApp es abierta: `community.js` pide la invitación a `community_links` al pulsar el botón, con la clave publicable de `auth-config.js` y sin cuenta, y solo abre enlaces `https://chat.whatsapp.com/…`. La página de la comunidad no carga el sistema de cuentas ni muestra el bloque de registro. La invitación nunca está en el HTML ni en Git (`admin/community-access.sql`, comprobado por `tests/community-rls.sql`). Para frenar el spam, conviene activar en el grupo de WhatsApp la aprobación de nuevos participantes.
- `sitemap.xml` incluye solo las páginas indexables, con la fecha real del último cambio. Las páginas «Próximamente» (formación, material y sindicatos) llevan `noindex, follow` hasta que tengan contenido; al publicarlo, quitar esa etiqueta y añadirlas al sitemap. Condiciones y privacidad no se indexan.
