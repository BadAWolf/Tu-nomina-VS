# Vídeo completo de Calculadora Vigilante (28/12/2026)

Dos minutos y 35 segundos con todo lo que hace la web, sin nombrar la comunidad ni enseñarla en las pantallas. Hace falta Chrome, Playwright, ffmpeg y las letras Archivo Black y Poppins.

1. Copiar esta carpeta a `/home/claude/video4` y la web a `/home/claude/tu-nomina-vs`. Servir `/home/claude` en el puerto 8771 (`python3 -m http.server 8771`).
2. `trozos.py` junta los audios adjuntados en el chat en `voz_total.wav`, con el mismo volumen, y dice dónde empieza y acaba cada frase. Necesita el reconocedor de voz de `oye.py` (sherpa-onnx con el modelo parakeet-tdt-0.6b-v3 de sus descargas en GitHub).
3. `guion.js`: cada frase, su trozo de audio y las pausas. Los momentos se calculan solos; al quitar o añadir una frase, las escenas se recolocan.
4. `escenas.js`: qué pasa en la web en cada frase. `motor.js`: fondo, mascota, tarjetas y dedo. También esconde la comunidad del menú y de debajo del resultado, solo en el vídeo.
5. `lineas.py` avisa de rótulos de más de tres líneas; `choques.py`, de textos que pisan a la mascota; `foto2.py 12.5,30` saca fotogramas sueltos; `busca.py "palabra|otra"` dice en qué momentos se ve un texto.
6. `pdf.py` saca la nómina en PDF de la propia web y `portada.py` la pantalla de la portada.
7. `grabar.py 1,3,5,7,9,11` y `grabar.py 2,4,6,8,10` a la vez (unos cinco minutos), y `bash unir.sh`.
8. `datos.py`, `python3 mide.py voz_total.wav` (voz por encima del fondo) y `bash montar.sh voz_total.wav`. Al final, `oye.py` sobre el vídeo para ver que se entienden todas las palabras.

Los audios no se guardan aquí.
