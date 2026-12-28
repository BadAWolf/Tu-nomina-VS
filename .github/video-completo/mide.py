# python3 mide.py voz_total.wav   voz contra fondo dentro de cada frase (banda de la voz)
import sys,runpy,json,numpy as np
from scipy.signal import butter,sosfiltfilt
g=runpy.run_path('son.py');SR=g['SR'];B=butter(4,[250,4500],'bp',fs=SR,output='sos')
V=sosfiltfilt(B,g['voz'].mean(1)*.8);F=sosfiltfilt(B,g['fondo'].mean(1));w=int(.08*SR);R=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
mal=0
for l in json.load(open('lineas.json')):
    for v0,a,b,*_ in l['z']:
        i0,i1=int(v0*SR),int((v0+b-a)*SR);d=[(R(V[i:i+w])-R(F[i:i+w]),R(V[i:i+w]),i/SR) for i in range(i0,i1-w,w)];tot=R(V[i0:i1])-R(F[i0:i1]);act=[x for x in d if x[1]>R(V[i0:i1])-9];flo=[x for x in act if x[0]<4]
        mal+=tot<10;print('%s %6.2f total %5.1f dB, peor %5.1f, flojas %d/%d %s | %s'%('bien ' if tot>=10 else 'MIRAR',v0,tot,min(x[0] for x in act),len(flo),len(act),[round(x[2],2) for x in flo],l['x'].replace('*','')[:44]))
print('TODAS POR ENCIMA DE 10 dB' if not mal else f'{mal} por mirar')
