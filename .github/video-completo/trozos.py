# Junta los audios de Carlos en voz_total.wav (mismo volumen) y saca los tramos de voz con sus palabras
import sys,json,numpy as np,subprocess
sys.path.insert(0,'/home/claude/video4')
from oye import lee,reco,oir
from scipy.io import wavfile
U='/mnt/user-data/uploads/';F={'G':'117c8c71-Guion_.mp3','I':'162545dd-993acc9c58e5914ea7d1d978495713d3.mp3','P':'4d1b1896-0fa19b16133ea0f3fd2da4217d0b5bc5.mp3','E':'61e2d00f-Paga_extra_.mp3','A':'dc3acaf7-Avatar.mp3','N':'219c673d-7e80dddadc65d1c1039d5e1c6875311f.mp3'}
SR=24000;r=reco();tot=[];off={};o=0;out={}
for k,f in F.items():
    x=lee(U+f,SR).astype(float);h=SR//100;e=np.sqrt(np.array([(x[i:i+h]**2).mean() for i in range(0,len(x)-h,h)]));th=e.max()*.03
    act=e>th;rms=np.sqrt((e[e>e.max()*.12]**2).mean());g=.12/rms
    seg=[];on=last=-1
    for i,v in enumerate(act):
        if v:
            if on<0:on=i
            last=i
        elif on>=0 and i-last>13:seg.append([on/100,(last+1)/100]);on=-1
    if on>=0:seg.append([on/100,(last+1)/100])
    seg=[s for s in seg if s[1]-s[0]>.05]
    t,W=oir(r,lee(U+f,16000));off[k]=round(o/SR,3);tot+=[x*g,np.zeros(SR//2)];o+=len(x)+SR//2
    out[k]=dict(off=off[k],seg=seg,w=W);print('==',k,f[:12],'desde',off[k],'ganancia %.2f'%g)
    j=0
    for a,b in seg:
        ws=[w for w,t0 in W if a-.22<=t0-.0<b-.02 and t0>=a-.22];print('  %6.2f-%6.2f (%.2f) %s'%(a,b,b-a,' '.join(w for w,t0 in W if a-.12<=t0+.06<b)))
v=np.concatenate(tot);print('pico',np.abs(v).max());wavfile.write('voz_total.wav',SR,(np.clip(v,-1,1)*32767*.99).astype(np.int16));json.dump(out,open('trozos.json','w'))
