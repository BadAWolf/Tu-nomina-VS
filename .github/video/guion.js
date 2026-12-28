/* t,f: escena del rótulo; x: texto (con *destacados*, | palabra pequeña); z: trozos de voz [segundo del vídeo, inicio y fin en el audio, palabras del rótulo] */
window.LINEAS=[
 {t:1,   f:5,   x:'Calculadora Vigilante tiene *novedades.* Te las explico.',z:[[1.15,.28,2.73,4],[3.85,2.94,3.57,3]]},
 {t:5,   f:6.9, x:'Primero, los *pluses.*',z:[[5.2,4.43,5.59,3]]},
 {t:6.9, f:10.6,x:'¿Llevas *arma,* haces *radioscopia* o estás en un *aeropuerto?*',fs:78,z:[[7.05,6.02,9.37,9]]},
 {t:10.6,f:12,  x:'*Actívalo* aquí.',z:[[10.8,9.82,10.52,2]]},
 {t:12,  f:18,  x:'Marca *todo* *el* *mes,* o solo las *horas* *sueltas* que haces.',fs:80,z:[[12.2,11.23,12.15,4],[13.4,12.48,14.14,7]]},
 {t:18,  f:19.9,x:'¿Cobras *otro* *plus* por tu servicio?',z:[[18.2,14.83,16.28,6]]},
 {t:19.9,f:23.5,x:'Ponlo *justo* *debajo.*',z:[[20.05,16.68,17.68,3]]},
 {t:23.5,f:25.6,x:'Segundo, la *paga* *extra.*',z:[[23.7,18.66,19.13,1],[24.48,19.44,20.25,3]]},
 {t:25.6,f:27,  x:'La tienes en el *menú.*',z:[[25.75,20.92,21.82,5]]},
 {t:27,  f:32.5,x:'Eliges *cuál,* pones *cuándo* *empezaste,* y sale lo que *te* *toca.*',fs:80,z:[[27.2,22.39,23.07,2],[28.3,23.43,24.6,3],[30.0,24.89,25.88,6]]},
 {t:32.5,f:34.4,x:'Tercero, el *finiquito.*',z:[[32.7,26.79,27.28,1],[33.47,27.56,28.4,2]]},
 {t:34.4,f:35.8,x:'¿Te deben el *último* *mes?*',z:[[34.6,29.13,30.09,5]]},
 {t:35.8,f:38.9,x:'Suma *noches,* *festivos* y *horas* *extra.*',z:[[36.0,30.62,33.14,6]]},
 {t:38.9,f:42.5,x:'Si tienes hecho el *cuadrante,* noches y festivos *se* *ponen* *solos.*',fs:78,z:[[39.05,33.82,37.08,11]]},
 {t:42.5,f:44.65,x:'Y con la *media* de tus pluses,',z:[[42.7,37.64,39.35,7]]},
 {t:44.65,f:48.5,x:'suben las *vacaciones* y la *indemnización.*',fs:84,z:[[44.8,39.55,41.86,6]]},
 {t:48.5,f:49.6,x:'¿Estás de *baja?*',z:[[48.7,42.66,43.32,3]]},
 {t:49.6,f:53,  x:'Te dice de *qué* *mes* es la base que necesitas.',fs:84,z:[[49.8,43.77,45.9,10]]},
 {t:53,  f:55,  x:'¿Trabajaste en *Nochebuena* o *Nochevieja?*',fs:84,z:[[53.2,46.75,48.24,5]]},
 {t:55,  f:58,  x:'*Márcalo* y se suma.',z:[[55.2,48.78,49.2,1],[55.88,49.46,50.05,3]]},
 {t:58,  f:59.7,x:'También hay *guías* *nuevas:*',z:[[58.2,50.75,51.94,4]]},
 {t:59.7,f:63.5,x:'*Permisos,* *bajas,* *finiquito* y *subrogación.*',fs:84,z:[[59.9,52.29,55.33,5]]},
 {t:63.5,f:64.8,x:'¿Turno de *noche?*',z:[[63.7,56,56.7,3]]},
 {t:64.8,f:68,  x:'Pon el *modo* *oscuro.*',z:[[65.0,57.33,58.32,4]]},
 {t:68,  f:73,  x:'Con Google, entras *sin* *perder* lo que llevas escrito.',fs:84,z:[[68.2,59.16,59.68,2],[69.1,59.98,61.9,7]]},
 {t:73,  f:78,  x:'Y el *uno* *de* *enero,* pasa sola a las tablas de *2027.*',fs:84,z:[[73.2,62.61,63.44,5],[74.3,63.66,66.09,7]]},
 {t:78,  f:83.5,x:'Pruébala *gratis* en |calculadoravigilante.com',z:[[78.2,66.8,69.66,4]],p:[[78.2,.95,3],[79.15,1.9,1]]}
];
window.FIN=83.5;
window.ENV="00000010arida83126fgbfff97ijfmkgbg9c59bbcfdad93dfb3000576llhahhbgjfkqfihgd7a749gb6100000keakhddf4c26cqc9c8400000000000000000000000001chichijcda5213iijgbb00imogfeh7478630000000000003226b7c8aied8fae9dfmkgc654113474224867a864256a866876ac12ael702edfddcd96855cd2cecedgddbaee8fc3dpmd517510000000000002e61103igaigbdge91bih700000000000000000000035bba422973197887c9ffefa432100000000039affeemofhsoemmhecbghikkhcgdgld6ehf933ec9611436631000000000000000000033a6487848c89365aa14ffb401fb7ac89nfdea53cfe52000000000004fdcdmqa323cc9ab70cecegigf844640000000000000000000000000000278ne9eoslga9551000000009abd71itwjfnf7651585235420000000000000000267803chgfgdaa9dcbca7875677400000000000000002556321177d11ekqnjfa410000000007a76443ed1017664775442ea2gnica80geb51110000059gcegebeprohrpclh7f4d837834951000000000000000000000000002qnkje311ltld86410000001abbc93111ab9788623de5125210000000000000000000027648b6gfdfechf819abda9a8b99420000000000000006aadbfcbe9987cffhi11ahge9e95112a86cbc018a95aa97753004ca8dcflpicdcba725503652200000000000111111002cdb71bfbedghed7gnlg55oojgonkef2cib610024688bb82ea9d9738bc90fh98bd410000478db41njdbb9856abga54413320000000001000011ecid389pjhfebcbaefeilk6cqi8jn31db87006ejfhfddda9a97200000257adggcbapidhhkg78kf3ce40blm9iifa9003efgjhlhchedegebfddc91d7413bfa6211000000000000000000001017c31ded8dccqp623jb830000000000000bb6acbb11lp85kh7003jig9bcccda68548aa7jifdfd918jc972967867225322210000000000000000000000002cjhni55fce0gmfliaclmhqpgdjiged938id89g572ab6100000000000000158hjc2jif9gb610000003dc9aabaf9aa9ph7531000000000000000000004edefchmztfmjii68jvynba7b978686637741000000000354235cmibdhbellhjjida81014caja4456acfihhga96112222220036982002molmmjgd66584dgdi95c618hgc85310000000000000000000bb87fjjdklache34milb510000000000000000028cbhgfeemgabcb7dgkg88404jhfa741000000000000000000000001ab978myse9nof97200000000acdfc2dhf8cca7cgfef309e8653ggcd8ahe0gg59gfafcc96a505864154100000000000000000000c9brpedfwrmggf5ikc98653771000000knjcc9ac8a87cb7koj60000dd9668846860hheb8ckke5cic4a6548c863766243765520332000000000000000000000deilbihee867jj20ca97530000dgebc714ibb8104ceaa88cmkfhh7a6121a79ddgg3std01ehjd38718872210000000";
