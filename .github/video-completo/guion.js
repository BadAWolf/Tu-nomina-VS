/* Vídeo completo: cada frase sale de los audios que adjuntó Carlos (la misma voz). */
(function(){
const O={G:0,I:64.38,P:105,E:127.06,A:131.28,N:136.3};
/* id, silencio antes, rótulo, tamaño, trozos [audio, desde, hasta, palabras, silencio antes, cola], pausa después */
const G=[
['gancho',0,'¿Seguro que te han *pagado* *bien* este mes?',92,[['I',.24,2.23,8]]],
['paso',.35,'Te enseño Calculadora Vigilante, *paso* *a* *paso.*',78,[['G',.22,2.02,4],['G',2.26,2.9,3,.22]],.45],
['cuenta',.45,'Primero, crea tu cuenta *gratis,* con Google o con tu correo.',80,[['G',3.68,5.1,5],['G',5.43,6.72,6,.33]]],
['casillas',.5,'Si quieres novedades y ofertas, marca estas casillas. Es *opcional.*',74,[['G',7.69,10.27,8],['G',10.47,10.98,2,.24]]],
['acepta',.55,'Acepta las condiciones y *confirma* *tu* *correo.*',80,[['G',11.97,13.13,3],['G',13.27,14.19,4,.14]],.65],
['google',.35,'Con Google, entras *sin* *perder* lo que llevas escrito.',84,[['N',59.16,59.68,2],['N',59.98,61.92,7,.38]],1.25],
['avatar',.35,'Ponte tu *avatar:* elige personaje, uniforme y fondo.',84,[['A',.32,1.36,3],['A',1.67,2.64,2,.31],['A',2.84,3.45,1,.24],['A',3.62,4.12,2,.24]],.8],
['puesto',.35,'Elige tu *puesto* y pon tus *años* en la empresa.',84,[['G',15.34,17.57,10]],.45],
['pluses',.35,'¿Llevas *arma,* haces *radioscopia* o estás en un *aeropuerto?* Actívalo aquí.',70,[['N',6.02,9.37,9],['N',9.82,10.52,2,.42]]],
['sueltas',.6,'Marca *todo* *el* *mes,* o solo las *horas* *sueltas* que haces.',80,[['N',11.23,12.15,4],['N',12.48,14.14,7,.28]],2.15],
['otro',.35,'¿Cobras *otro* *plus* por tu servicio? Ponlo justo debajo.',80,[['N',14.83,16.28,6],['N',16.68,17.68,3,.4]],.35],
['horas',.35,'Ahora, las *horas.* Tienes *dos* *maneras.*',90,[['G',18.58,19.47,3],['G',19.82,20.61,3,.35]],.15],
['modoh',.35,'*Modo* *horas:* pones el total, las nocturnas, y las de fin de semana o festivo.',68,[['G',21.27,21.95,2],['G',22.31,23.02,3,.36],['G',23.37,24.15,2,.4],['G',24.44,25.95,8,.34]],.25],
['noche',.45,'¿Trabajaste en *Nochebuena* o *Nochevieja?* Márcalo y se suma.',66,[['N',46.75,48.24,5],['N',48.77,49.2,1,.5],['N',49.46,50.06,3,.26]],.95],
['modoc',.35,'*Modo* *cuadrante:* eliges un turno y tocas los días.',84,[['G',26.99,27.79,2],['G',28.36,30.08,7,.5]],.7],
['otrahora',.35,'¿Entras a otra hora? *Mantén* *pulsado* el turno, cambia el horario y guarda.',68,[['G',30.72,31.55,4],['G',32.04,33.45,4,.5],['G',33.8,34.57,3,.45],['G',34.82,35.28,2,.3]],1],
['undia',.35,'¿Solo cambia un día? *Mantén* *pulsado* ese día y ajústalo.',80,[['G',36.15,37.05,4],['G',37.39,38.77,4,.36],['G',39.01,39.6,2,.35]],.6],
['vacas',.35,'También puedes marcar *vacaciones* y *festivos* de tu ciudad.',80,[['G',40.38,43.2,9]],.35],
['parcial',.35,'¿Tienes *jornada* *parcial?* Tócala aquí.',90,[['P',.27,1.28,3],['P',1.53,2.02,2,.25]]],
['contrato',.4,'Pon las horas de *tu* *contrato.* Por ejemplo, *120.*',84,[['P',2.61,3.79,6],['P',4.23,5.46,3,.4]]],
['menos',.5,'Si haces *menos,* calcula esas horas. Si haces *más,* suma las *complementarias.*',66,[['P',6.3,8.05,6],['P',8.39,10.37,6,.42]],.6],
['completa',.35,'¿Jornada *completa?* Aunque hagas menos horas, sale el *sueldo* *entero.*',66,[['P',10.9,11.71,2],['P',12.18,14.52,8,.42]],.25],
['pagas',.35,'¿*Pagas* *extras* prorrateadas? Marca *una,* *dos* o *tres.*',80,[['P',15.12,16.5,3],['P',16.81,18.38,5,.31]],.25],
['irpf',.35,'Pon tu *IRPF* y dale a *calcular.*',92,[['G',44.03,45.16,3],['G',45.42,46.21,4,.26]]],
['ves',.65,'Ves cada plus, lo que te *descuentan* y lo que *cobras.*',84,[['G',46.94,47.84,3],['G',47.99,48.99,4,.3],['G',49.2,49.85,4,.35]],1.3],
['pdf',.35,'Y lo guardas en *PDF,* con tu cuadrante.',90,[['G',50.63,51.71,5],['G',51.9,52.63,3,.19]],1.1],
['arriba',.35,'Arriba tienes también el *finiquito* y la *baja.*',84,[['G',53.34,55.07,5],['G',55.25,55.72,3,.45]],.6],
['ultimo',.35,'¿Te deben el *último* *mes?* Suma *noches,* *festivos* y *horas* *extra.*',78,[['N',29.13,30.1,5],['N',30.62,33.14,6,.5]],.2],
['solos',.35,'Si tienes hecho el *cuadrante,* noches y festivos *se* *ponen* *solos.*',78,[['N',33.82,37.08,11]],.35],
['media',.35,'Y con la *media* de tus pluses, suben las *vacaciones* y la *indemnización.*',63,[['N',37.64,39.35,7],['N',39.55,41.86,6,.45]],.9],
['baja',.35,'¿Estás de *baja?* Te dice de *qué* *mes* es la base que necesitas.',78,[['N',42.66,43.32,3],['N',43.77,45.91,10,.5]],1.25],
['paga',.4,'La *paga* *extra.* La tienes en el *menú.*',88,[['N',19.44,20.25,3],['N',20.92,21.82,5,.5]]],
['cual',.5,'Eliges *cuál,* pones *cuándo* *empezaste,* y sale lo que *te* *toca.*',80,[['N',22.39,23.07,2],['N',23.42,24.61,3,.45],['N',24.89,25.88,6,.5]],1.35],
['guias',.4,'También hay *guías:* permisos, bajas, finiquito y subrogación.',80,[['N',50.75,51.512,3,0,0],['N',52.29,55.34,5,.5]],.6],
['oscuro',.35,'¿Turno de *noche?* Pon el *modo* *oscuro.*',90,[['N',56,56.7,3],['N',57.33,58.32,4,.55]],1.25],
['t27',.35,'Y ya trae las tablas de *2027.*',92,[['I',25.21,27.35,7]],1.35],
['menu',.35,'En el menú están el *convenio* con sus *tablas,* tus *derechos* y la *comunidad.*',66,[['G',56.39,59.45,11],['G',59.62,60.23,3,.2]],.3],
['grupo',.35,'Un grupo para preguntar *cualquier* *duda* a otros vigilantes,',80,[['I',30.76,33.75,9]],.35],
['ofertas',.3,'y con *ofertas* *de* *trabajo* por provincias.',84,[['I',34.36,36.37,7]],.6],
['nadie',.4,'Aquí ningún vigilante se queda *solo* con sus dudas.',88,[['P',18.87,21.25,9]],.5],
['cierre',.35,'Pruébala *gratis* en |calculadoravigilante.com',90,[['N',66.8,69.66,4]],2.1]];
let c=1.25;const V={},L=[];
for(const [id,an,x,fs,tz,des=0] of G){let u=c+an;const v=u,z=[];tz.forEach(([s,a,b,n,g=.3,q=.1],k)=>{if(k)u+=g;z.push([+u.toFixed(3),+(O[s]+a).toFixed(3),+(O[s]+b).toFixed(3),n,q]);u+=b-a;});V[id]={v,e:u,p:z.map(q=>q[0])};L.push({id,t:+(v-.18).toFixed(3),x,fs,z});c=u+des;}
L.forEach((l,i)=>{l.f=i+1<L.length?L[i+1].t:+c.toFixed(3);});L[0].t=1;
const ci=V.cierre.v;L[L.length-1].p=[[ci,.95,3],[ci+.95,1.9,1]];
window.LINEAS=L;window.V=V;window.FIN=Math.round(c*30)/30;
})();
