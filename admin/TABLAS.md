# Tablas por año

La calculadora usa las tablas y cotizaciones del año de cada cálculo:

| Cálculo | Año que se aplica |
| --- | --- |
| Nómina con cuadrante | El del mes que se ve en el calendario |
| Nómina escribiendo horas | El elegido en «Año de la nómina» (por defecto, el actual) |
| Finiquito | El del último día de trabajo. La paga de marzo generada el año anterior y sin cobrar, el de ese año |
| Paga extra | Julio y Navidad, el año en que se cobran. Marzo, el año en que se genera (el anterior) |
| Baja | El de cada día de baja; la base estimada, la de dos meses antes (la del mes anterior si la baja empezó antes del 1/12/2026) |

Si no hay tablas de un año, se explica y no se da ningún importe. El cambio de año es automático: botones, textos e importes de las guías (`data-2027`, en `anio.js`) pasan a 2027 el 1 de enero.

El convenio (art. 45) no dice con qué tabla se paga marzo. Se paga por años vencidos y con los importes del año
anterior según [FTSP-USO Andalucía](https://ftspusoandalucia.com/2023/07/14/que-incluye-la-paga-extra/) y
[calcunom](https://calcunom.es/calculadoras-vigilantes-seguridad/nominas), consultados el 27/12/2026. Para julio, USO
usa entera la tabla del año del cobro; otras empresas reparten mitad y mitad. La calculadora da la primera y enseña la
segunda. De 2025 no hay tablas: en contratos que acaban antes del 15/03/2026 se usa la de 2026 y se avisa.

## Fuentes de 2027

- Salarios, antigüedad y pluses: anexos I y II del convenio (BOE-A-2026-8569), subida del 3,5 %. Los totales anuales de cada categoría se comprueban en `tests/tablas.test.cjs`.
- Peligrosidad del vigilante sin arma: 24,93 €. Es la cifra que cuadra con el total anual publicado (21.508,83 €).
- MEI: 0,17 % a cargo del trabajador, Real Decreto-ley 46/2026. Descuento ordinario: 6,52 % (indefinido) y 6,57 % (temporal).
- Topes y mínimos de cotización: proyecto de orden de 18 de diciembre de 2026. **Pendiente de confirmar** cuando salga la orden en el BOE: tope máximo 5.341,20 € al mes. Solo afecta a quien lo supere; los mínimos proceden del SMI de 2027.
- Cláusula del IPC (disposición adicional 6.ª): compara el IPC de enero de 2023 a agosto de 2026 (alrededor del 13 %) con la subida del convenio en ese periodo (alrededor del 17 %). Con esos datos no se activa, pero la calcula la Comisión Paritaria: si publica otra tabla, hay que cambiar los importes.

## Auxiliares

Su convenio acaba el 31 de diciembre de 2026 y no hay tabla de 2027. Además, el SMI de 2027 supera su base de 2026, así que habrá importes nuevos. Hasta que se publiquen, los cálculos de 2027 muestran un aviso.

## Añadir un año

1. `TABLAS` en `calculator-engine.js` (con `pluses`: los importes por hora de arma, radioscopia y aeropuerto, anexo II, apartados 3 y 6 a 9) y `COTIZACION` en `calculation-rules.js` (y `ANIOS`, `BASE` y `ANUAL` en `auxiliar-engine.js`).
2. La opción nueva en `#n-anio` de `index.html`.
3. Los importes de las guías y el año en `anio.js`.
4. `tests/tablas.test.cjs`, con los totales anuales oficiales.
5. `node admin/build-ad-csp.cjs` y el número `?v=`.
