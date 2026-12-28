# saca la nómina en PDF de la propia web, con lo escrito en el vídeo, y la convierte en imagen
import base64,subprocess
from foto import *
with sync_playwright() as p:
    br,pg=abrir(p);n=0;fin=pg.evaluate("V.pdf.v")
    while n/30<fin:pg.evaluate('t=>seek(t)',n/30);n+=1
    o=pg.evaluate("async()=>{const W=window.W;await new Promise((r,j)=>W.cargarJsPDF(r,j));return W.construirPDF('nomina').output('datauristring').split(',')[1]}")
    open('nomina.pdf','wb').write(base64.b64decode(o));print('NETO',pg.evaluate('NETO'));br.close()
subprocess.run(['pdftoppm','-r','150','-png','nomina.pdf','nom'],check=True)
print(subprocess.run('pdfinfo nomina.pdf | grep Pages; ls nom-*; pdftotext -layout nomina.pdf - | head -70',shell=True,capture_output=True,text=True).stdout)
