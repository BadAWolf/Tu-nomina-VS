# bash montar.sh voz_total.wav   mezcla, monta y comprueba
set -e
python3 son.py "$1"
ffmpeg -y -v error -i mix.wav -af loudnorm=I=-14:TP=-2:LRA=11,aresample=44100,alimiter=limit=0.79:level=false audio.wav
ffmpeg -y -v error -i imagen.mp4 -i audio.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart "Calculadora Vigilante completo.mp4"
ffprobe -v error -show_entries stream=codec_name,width,height,duration -of csv "Calculadora Vigilante completo.mp4"
ffmpeg -hide_banner -i "Calculadora Vigilante completo.mp4" -af ebur128=peak=true -f null - 2>&1 | grep -E "^ +(I|Peak):" | tail -2
python3 comprueba.py "Calculadora Vigilante completo.mp4" "$1"
