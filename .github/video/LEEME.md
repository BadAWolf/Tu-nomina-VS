# Vídeo «¡Hay novedades!» (28/12/2026)

Se graba con la web real dentro de un móvil dibujado. Hace falta Chrome, Playwright, ffmpeg y las letras Archivo Black y Poppins.

1. Copiar esta carpeta a `/home/claude/video3` y la web a `/home/claude/tu-nomina-vs`. Servir `/home/claude` en el puerto 8771 (`python3 -m http.server 8771`).
2. `foto.py 12.5,30` saca fotogramas sueltos; `choques.py` busca rótulos que pisen algo.
3. `grabar.py 1,3,5,7` y `grabar.py 2,4,6,8` a la vez (dos minutos). Unir los ocho trozos en `imagen.mp4`.
4. `datos.py` y `bash montar.sh voz.mp3`: mezcla la voz frase a frase y comprueba que cada una cae en su sitio y acaba entera.

`guion.js` lleva cada rótulo con el momento del vídeo y el tramo del audio. Para otro vídeo se cambian `guion.js` y las escenas de `motor.js`; la mascota, el móvil, el dedo y la música sirven tal cual.
