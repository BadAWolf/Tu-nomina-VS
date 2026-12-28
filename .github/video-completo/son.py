# python3 son.py [voz_total.wav]   música, efectos y (si se da) la voz de Carlos colocada frase a frase
import numpy as np,json,subprocess,sys
from scipy.signal import butter,sosfilt
from scipy.io import wavfile
L=json.load(open('lineas.json'));Z=[z for l in L for z in l['z']];VOZ=len(sys.argv)>1;P={l['id']:l for l in L}
SR=44100;D=round(L[-1]['f']*30)/30;N=int(SR*D);rng=np.random.default_rng(7)
T0=7.0;FIN=T0+2*int((L[-1]['z'][-1][0]+L[-1]['z'][-1][2]-L[-1]['z'][-1][1]+.9-T0)//2)
def f(m):return 440*2**((m-69)/12)
def filt(x,lo=None,hi=None,o=2):
    if lo:x=sosfilt(butter(o,lo,'hp',fs=SR,output='sos'),x)
    if hi:x=sosfilt(butter(o,hi,'lp',fs=SR,output='sos'),x)
    return x
def put(b,x,t,g=1,pan=0):
    i=int(t*SR)
    if i>=N or i<0:return
    x=x[:N-i];b[i:i+len(x),0]+=x*g*np.sqrt((1-pan)/2)*1.414;b[i:i+len(x),1]+=x*g*np.sqrt((1+pan)/2)*1.414
def tt(d):return np.arange(int(SR*d))/SR
def marimba(m,d=.55):
    t=tt(d);w=2*np.pi*f(m);return (np.sin(w*t)*np.exp(-t/.16)+.35*np.sin(4*w*t)*np.exp(-t/.045)+.12*np.sin(9.2*w*t)*np.exp(-t/.015))*np.minimum(1,t/.002)
def campana(m,d=1.4):
    t=tt(d);w=2*np.pi*f(m);return (np.sin(w*t)+.5*np.sin(2.01*w*t)*np.exp(-t/.3)+.28*np.sin(3.02*w*t)*np.exp(-t/.2)+.15*np.sin(5.4*w*t)*np.exp(-t/.08))*np.exp(-t/.42)*np.minimum(1,t/.002)
def bajo(m,d=.24):
    t=tt(d);w=f(m);x=sum(np.sin(2*np.pi*w*k*t)/k for k in range(1,9));return filt(x,hi=650)*np.minimum(1,t/.004)*np.minimum(1,(d-t)/.03)*np.exp(-t/.35)
def bombo():
    t=tt(.32);ph=2*np.pi*np.cumsum(48+95*np.exp(-t/.028))/SR;return np.sin(ph)*np.exp(-t/.12)+.25*filt(rng.standard_normal(len(t)),lo=2500)*np.exp(-t/.004)
def palma():
    t=tt(.22);n=filt(rng.standard_normal(len(t)),lo=900,hi=6500);e=sum(np.where(t>=o,np.exp(-(t-o).clip(0)/s),0) for o,s in[(0,.008),(.011,.008),(.022,.07)]);return n*e*.55
def plato(d=.035):
    t=tt(.09);return filt(rng.standard_normal(len(t)),lo=7500)*np.exp(-t/d)*.5
def acorde(ms,d):
    t=tt(d);x=np.zeros(len(t))
    for m in ms:
        for det in(-.07,.07):
            w=f(m+det);x+=sum(np.sin(2*np.pi*w*k*t+k)/k for k in range(1,7))
    return filt(x,lo=180,hi=1500)*np.minimum(1,t/.05)*np.minimum(1,(d-t)/.12)/len(ms)
mus=np.zeros((N,2));bat=np.zeros((N,2));sfx=np.zeros((N,2));voz=np.zeros((N,2))
C=[(48,[60,64,67]),(43,[59,62,67]),(45,[60,64,69]),(41,[60,65,69])]
K,P_=bombo(),palma()
# entrada, hasta que sale el móvil
ent=[45,45,41,41,48,48,43,43,45,45,41,41,43,43]
for i,b in enumerate(np.arange(0,T0,.5)):
    put(mus,bajo(ent[i],.2),b,.55);put(bat,plato(.02),b+.25,.5,.3)
    if i%2==0:put(bat,K,b,.6)
for i,m in enumerate([69,72,76,72,65,69,72,69,72,76,79,76,71,74,79,74,69,72,76,72,65,69,72,77,79,83,86,91]):put(mus,marimba(m),i*.25,.22,(-1)**i*.35)
t=tt(1);r=filt(rng.standard_normal(len(t)),lo=1500)*t**2.5;put(sfx,r,T0-1,.16)
# cuerpo: tres dibujos que se turnan cada 8 compases, y un remate al final de cada bloque
lento=[(P['noche']['t'],P['noche']['f']),(P['oscuro']['t'],P['oscuro']['f'])]
for bar in range(200):
    t0=T0+bar*2
    if t0>=FIN:break
    blo=bar//8;raiz,ac=(C if blo%2==0 else [C[2],C[3],C[0],C[1]])[bar%4];suave=any(a-1<=t0<b-1 for a,b in lento);rem=bar%8==7 and not suave;dib=blo%3
    for q in range(4):
        tq=t0+q*.5
        if tq>=FIN:break
        if (not suave or q%2==0) and not(rem and q==3):put(bat,K,tq,.85)
        if q%2==1 and not suave:put(bat,P_,tq,.5)
        if rem and q==3:
            for h in(0,.125,.25,.375):put(bat,P_,tq+h,.2+h*.7)
        for h in(0,.25):put(bat,plato(.05 if h else .022),tq+h,.42 if h else .22,.25)
    for o,n in([(0,0),(.5,0),(.75,12),(1.25,0),(1.5,7),(1.75,12)] if dib!=1 else [(0,0),(.25,0),(.75,7),(1,12),(1.5,0),(1.75,7)]):
        if t0+o<FIN:put(mus,bajo(raiz-12+n),t0+o,.62)
    arp=[ac[0]+12,ac[2],ac[1]+12,ac[2]+12,ac[0]+12,ac[1]+12,ac[2]+12,ac[1]+12] if dib==0 else [ac[2]+12,ac[1]+12,ac[0]+12,ac[2],ac[1]+12,ac[0]+12,ac[2],ac[1]] if dib==1 else [ac[0]+12,ac[0]+12,ac[2]+12,ac[1]+12,ac[2],ac[1]+12,ac[0]+24,ac[2]+12]
    for i,m in enumerate(arp):
        if t0+i*.25<FIN and (i not in((1,6),(3,5),(1,4))[dib] or bar%2):put(mus,(campana(m,.9)*.55 if suave else marimba(m)),t0+i*.25,.27,(-1)**i*.4)
    if t0<FIN:put(mus,acorde(ac,min(2,FIN-t0)),t0,.10)
for m in(48,60,64,67,72,76):put(mus,campana(m,1.9),FIN,.2)
put(bat,K,FIN,.9)
# efectos
def soplo(d=.38):
    t=tt(d);n=rng.standard_normal(len(t));a=filt(n,lo=500,hi=2500);b=filt(n,lo=2500,hi=9000);k=t/d;return (a*(1-k)+b*k)*np.sin(np.pi*k)**1.6
# un efecto que suena mientras se habla va mucho más bajo, para que no tape palabras
def flojo(t0,k):return (.22 if k in('neto','calc') else .45) if VOZ and any(t0<v0+b-a and t0+(.6 if k in('neto','calc') else .12)>v0 for v0,a,b,*_ in Z) else 1
_put=put
def put(b,x,t,g=1,pan=0):_put(b,x,t,g*(AHORA if b is sfx else 1),pan)
for e in json.load(open('sfx.json')):
    t0,k=e[0],e[1];AHORA=flojo(t0,k)
    if k=='toque':
        t=tt(.09);put(sfx,np.sin(2*np.pi*(1150-3500*t)*t)*np.exp(-t/.018),t0,.42)
    elif k=='calc':
        put(sfx,marimba(67),t0,.45);put(sfx,marimba(72),t0+.09,.45);put(sfx,marimba(79),t0+.18,.5)
    elif k=='paso':put(sfx,soplo(),t0-.14,.33)
    elif k=='papel':put(sfx,soplo(.45),t0-.05,.3)
    elif k=='pop':
        t=tt(.1);put(sfx,np.sin(2*np.pi*(420+5200*t)*t)*np.exp(-t/.028),t0,.36)
    elif k=='tecla':
        t=tt(.03);put(sfx,filt(rng.standard_normal(len(t)),lo=1800,hi=6000)*np.exp(-t/.005),t0,.34)
    elif k=='nota':put(sfx,marimba([72,74,76,79,81,84][e[2]%6],.3),t0,.3)
    elif k=='neto':
        for i,m in enumerate((84,88,91,96)):put(sfx,campana(m),t0+i*.07,.24,(i-1.5)*.25)
if VOZ:
    subprocess.run(['ffmpeg','-y','-v','error','-i',sys.argv[1],'-af','highpass=f=85,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=0.06:ratio=4:attack=4:release=90:makeup=3,alimiter=limit=0.9','-ar',str(SR),'-ac','1','voz_t.wav'],check=True)
    v=wavfile.read('voz_t.wav')[1].astype(float)/32768;v=filt(v,lo=80)
    for v0,a,b,_,co in Z:
        x=v[int((a-.06)*SR):int((b+co)*SR)].copy();n=int(.012*SR);x[:n]*=np.linspace(0,1,n);n=int((.06 if co else .014)*SR);x[-n:]*=np.linspace(1,0,n)
        put(voz,x,v0-.06,1.0)
    voz/=np.abs(voz).max()
    r=np.sqrt(sosfilt(butter(1,3,'lp',fs=SR,output='sos'),voz[:,0]**2).clip(0));duck=1-.78*np.clip(r/(np.percentile(r,72)+1e-9),0,1)
    mus*=duck[:,None];bat*=(1-.65*(1-duck)/.78)[:,None];sfx*=(1-.4*(1-duck)/.78)[:,None]
s=np.abs(bat).max(1);e=sosfilt(butter(1,9,'lp',fs=SR,output='sos'),s);mus*=(1-.35*np.clip(e/e.max(),0,1))[:,None]
fondo=mus*.24+bat*.17+sfx*.3 if VOZ else mus*.8+bat*.62+sfx*.95
if VOZ:
    # la voz, al menos 9 dB por encima de la música mientras habla
    hab=np.zeros(N,bool)
    for v0,a,b,*_ in Z:hab[int(v0*SR):int((v0+b-a)*SR)]=1
    R=lambda x:20*np.log10(np.sqrt((x[hab]**2).mean()));dif=R(voz*.8)-R(fondo);fondo=fondo*min(1,10**((dif-9.5)/20))
    print('voz %.1f dB, fondo %.1f dB (antes de ajustar, %.1f de diferencia)'%(R(voz*.8),R(fondo),dif))
mix=np.tanh((fondo+voz*.8)*1.05)
mix[-int(.35*SR):]*=np.linspace(1,0,int(.35*SR))[:,None]
print('pico',np.abs(mix).max());wavfile.write('mix.wav',SR,(mix/np.abs(mix).max()*.89*32767).astype(np.int16))
