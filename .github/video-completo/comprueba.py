# python3 comprueba.py video.mp4 voz_total.wav   mide si cada frase del vídeo cae en su sitio y acaba entera
import sys,json,subprocess,numpy as np
from scipy.signal import butter,sosfiltfilt,correlate
SR=16000
def lee(f):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
B=butter(4,[300,3400],'bp',fs=SR,output='sos');V=sosfiltfilt(B,lee(sys.argv[1]));O=sosfiltfilt(B,lee(sys.argv[2]));print('vídeo %.2f s, voz %.2f s'%(len(V)/SR,len(O)/SR))
mal=0;ant=0
for l in json.load(open('lineas.json')):
    for v0,a,b,_,co in l['z']:
        x=O[int(a*SR):int(b*SR)];w=V[int((v0-.4)*SR):int((v0+b-a+.4)*SR)];c=correlate(w,x,'valid');n=np.sqrt(np.convolve(w**2,np.ones(len(x)),'valid')*(x**2).sum()+1e-12);k=int(np.argmax(c/n));des=k/SR-.4;r=(c/n)[k]
        cola=O[int((b-.35)*SR):int(b*SR)];vc=V[int((v0+b-a-.35)*SR):int((v0+b-a)*SR)];m=min(len(cola),len(vc));E=np.ones(320)/320;rc=float(np.corrcoef(np.convolve(np.abs(cola[:m]),E,'same'),np.convolve(np.abs(vc[:m]),E,'same'))[0,1])
        borde=np.sqrt((O[int((a-.05)*SR):int((a-.01)*SR)]**2).mean()+1e-12)/np.sqrt((x**2).mean());fin=np.sqrt((O[int((b+.03)*SR):int((b+.08)*SR)]**2).mean()+1e-12)/np.sqrt((x**2).mean())
        ok=abs(des)<.02 and r>.75 and rc>.6 and borde<.2 and (fin<.2 or not co) and v0>=ant and v0+b-a<=l['f']+.02;mal+=not ok;ant=v0+b-a
        print('%s %6.2f-%6.2f desfase %+.0f ms parecido %.2f final %.2f bordes %.2f %.2f | %s'%('bien ' if ok else 'MIRAR',v0,v0+b-a,des*1000,r,rc,borde,fin,l['x'].replace('*','').replace('|','')[:44]))
print('TODO BIEN' if not mal else f'{mal} por mirar')
