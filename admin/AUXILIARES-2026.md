# Auxiliar de servicios: fuentes y alcance

Verificado el 3 de diciembre de 2026. Categoría del grupo profesional 5 del
convenio 99100265012021. No equivale al auxiliar administrativo ni al auxiliar
especializado, ni cambia el convenio de las ocho categorías de seguridad.

Fuentes oficiales:

- Convenio 2024–2026: https://www.boe.es/buscar/doc.php?id=BOE-A-2024-6406
- Revisión salarial retroactiva a enero de 2026: https://www.boe.es/buscar/doc.php?id=BOE-A-2026-9577
- Cotizaciones 2026: https://www.boe.es/buscar/act.php?id=BOE-A-2026-7296
- Bases y prestación IT: https://www.seg-social.es/wps/portal/wss/internet/Trabajadores/PrestacionesPensionesTrabajadores/10952/28362/28365/28391
- Estatuto de los Trabajadores: https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430

## Tablas y nómina

Base mensual 1.235,35 €; dos pagas extra (julio y Navidad), con complemento
personal. Se conserva el anual publicado de 17.294,87 € para hora ordinaria e
indemnización: difiere tres céntimos de multiplicar las mensualidades ya
redondeadas. Jornada 1.782 h/año, referencia mensual 162 h. El reparto de un
cuadrante anual puede indicarse sin confundirlo con las horas efectivas trabajadas.
Se estima el mes completo, proporcional a la jornada contractual; no altas o
bajas de contrato a mitad de mes. Horas extra pagadas, no compensadas con descanso.

No se generan quinquenios. El complemento personal consolidado se introduce
desde la nómina a jornada completa y se ajusta a la jornada del contrato.
No se heredan peligrosidad, transporte, vestuario ni residencia del convenio de
seguridad. Las condiciones territoriales o de empresa no indicadas no se deducen
del nombre de la categoría.

- Responsable: 74,48 €/mes, sin extras.
- Idiomas requeridos y acreditados: 55,17 €/mes por idioma, sin extras.
- Nocturnidad efectiva 22–06: 0,77 €/h, máximo jornada ordinaria. No existe aquí
  la extensión de cuatro horas nocturnas a toda la jornada de seguridad privada.
- Sábados, domingos y festivos: 0,22 €/h, excluidos contratos expresamente para
  esos días. Las horas efectivas ya reflejan la parcialidad.
- Aeroportuario: importe expreso del art. 47.e de 0,77 €/h efectiva. Solo contratos
  AENA sujetos a la disposición transitoria, no todos los servicios de aeropuerto.
  No se convierte automáticamente en 0,82 €: el artículo fija 0,77 €, sin tabla
  anual de este plus; el usuario puede añadir una mejora reconocida de empresa.
- Navidad/Año Nuevo: 55,17 € (2026), o descanso. Se exige turno con inicio anterior
  y fin posterior a medianoche. En el cuadrante se imputa una sola vez al mes de
  inicio; dos tramos separados se consideran dos turnos, no se presume continuidad.
  Para un turno continuo debe registrarse de inicio a fin. Importe fijo proporcional
  a la jornada parcial, conforme al último párrafo del art. 47.

Hora adicional: salario ordinario anual y complemento personal / 1.782, con
responsable, idiomas y complemento de puesto indicado. Campo para valor reconocido
si mejoras o variables habituales cambian el mínimo calculado. El IRPF lo aporta
el usuario. Los importes sobre el tope de cotización se detienen por solidaridad.

Vacaciones: base y personal; pluses de art. 47.d–h mediante promedio de doce
meses dividido entre 31. Pueden introducirse horas nocturnas, festivas y
aeroportuarias medias. Responsable e idiomas del mes se reducen durante vacaciones
y se sustituyen por su promedio, evitando duplicación. Si eran estables se propone
su importe actual; es editable, incluido cero. No se inventa una media con los
turnos del mes. Dietas, suplidos y ayudas familiares no se calculan automáticamente.

## Finiquito e IT

Finiquito orientativo: vacaciones pendientes (base + personal) / 31; julio y
Navidad, sin marzo. Mantiene el criterio común de dar por cobradas las pagas
vencidas el día 15. Indemnización según motivo legal, salario anual e importes
habituales declarados: la media de pluses que se escriba en el formulario solo sube
la indemnización, porque el art. 29.4 paga las vacaciones pendientes con la tabla y
el complemento personal. El sueldo del último mes es opcional. No incluye atrasos;
cotización de vacaciones aproximada, como el resto de esta herramienta.

IT: base real y días cotizados, contrato vigente y jornada completa. Contingencia
profesional pide BR diaria de la mutua para no inferir las horas extra anteriores.
Común y accidente no laboral: 0 % días 1–3, 60 % 4–20, 75 % desde 21. Hospitalización
no activa complementos del convenio de seguridad. Accidente laboral: mayor de
75 % BR y 90 % salario de anexo, con garantía de extras. Enfermedad profesional:
75 % BR, sin extender el art. 50 de accidente laboral. Primer día profesional
pagado por empresa en la nómina, excluido del total de prestación. Las cuotas
se estiman por días de IT; puede haber ajuste mensual a 30 días. No cubre parcial,
recaídas, IT especiales ni mejoras de empresa. No genera una prestación sin base.

## Comprobación

`tests/auxiliar.test.cjs` contrasta importes, reglas de cuadrante, cambios de
categoría, vacaciones, pagas, finiquito, IT y PDF. La suite existente verifica que
no cambian los importes de vigilancia, transporte, escolta, jefe e inspector.
El PDF identifica el convenio seleccionado y enlaza su revisión salarial.
