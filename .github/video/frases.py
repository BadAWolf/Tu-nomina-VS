G=['Calculadora Vigilante tiene novedades. Te las explico.',
'Primero, los pluses. ¿Llevas arma, haces radioscopia o estás en un aeropuerto? Actívalo aquí.',
'Marca todo el mes, o solo las horas sueltas que haces.',
'¿Cobras otro plus por tu servicio? Ponlo justo debajo.',
'Segundo, la paga extra. La tienes en el menú.',
'Eliges cuál, pones cuándo empezaste, y sale lo que te toca.',
'Tercero, el finiquito. ¿Te deben el último mes? Suma noches, festivos y horas extra.',
'Si tienes hecho el cuadrante, noches y festivos se ponen solos.',
'Y con la media de tus pluses, suben las vacaciones y la indemnización.',
'¿Estás de baja? Te dice de qué mes es la base que necesitas.',
'¿Trabajaste en Nochebuena o Nochevieja? Márcalo y se suma.',
'También hay guías nuevas: permisos, bajas, finiquito y subrogación.',
'¿Turno de noche? Pon el modo oscuro.',
'Con Google, entras sin perder lo que llevas escrito.',
'Y el uno de enero, pasa sola a las tablas de dos mil veintisiete.',
'Pruébala gratis en calculadora vigilante punto com.']
if __name__=='__main__':
    t='\n\n'.join(G);print(len(t),len(G),[len(x) for x in G]);print(t)
