# python3 grabar.py 1,3,5   graba esos trozos (de una pasada); cada trozo es un archivo pN.mp4
import math,sys,os,subprocess
from foto import *
C=[0, 13.15, 28.34, 42.32, 54.91, 69.58, 83.66, 99.37, 106.42, 125.59, 137.27, 155.3667];quiero=sorted(int(x) for x in sys.argv[1].split(','))
def abre(n):return subprocess.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-crf','17','-preset','veryfast','-threads','1',f'p{n}.tmp.mp4'],stdin=subprocess.PIPE)
with sync_playwright() as p:
    br,pg=abrir(p);ff=None;q=None
    for n in range(math.ceil(C[max(quiero)]*30-1e-4)):
        t=n/30;k=next(i for i in range(1,len(C)) if t<C[i]-1e-6)
        if k!=q:
            if ff:
                ff.stdin.close();r=ff.wait();print(f'p{q}',r,flush=True)
                if r==0:os.rename(f'p{q}.tmp.mp4',f'p{q}.mp4')
            ff=abre(k) if k in quiero else None;q=k
        pg.evaluate('t=>seek(t)',t)
        if ff:ff.stdin.write(pg.screenshot(type='jpeg',quality=92))
    if ff:
        ff.stdin.close();r=ff.wait();print(f'p{q}',r,flush=True)
        if r==0:os.rename(f'p{q}.tmp.mp4',f'p{q}.mp4')
    br.close()
