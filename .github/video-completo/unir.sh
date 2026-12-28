# une los trozos en imagen.mp4 y comprueba que no falta ni sobra un fotograma
set -e
n=$(ls p[0-9]*.mp4 | grep -v tmp | wc -l); rm -f l.txt; for i in $(seq 1 $n); do echo "file 'p$i.mp4'" >> l.txt; done
ffmpeg -y -v error -f concat -safe 0 -i l.txt -c copy imagen.mp4
ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets,duration,width,height,avg_frame_rate -of csv=p=0 imagen.mp4
