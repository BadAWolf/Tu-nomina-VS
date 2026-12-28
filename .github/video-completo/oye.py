# python3 oye.py archivo...   escribe lo que se oye, palabra a palabra, con sus tiempos (sin internet)
import sys,json,subprocess,os,numpy as np,sherpa_onnx
M='/home/claude/modelo/m/'
def reco():return sherpa_onnx.OfflineRecognizer.from_transducer(encoder=M+'encoder.int8.onnx',decoder=M+'decoder.int8.onnx',joiner=M+'joiner.int8.onnx',tokens=M+'tokens.txt',num_threads=2,model_type='nemo_transducer')
def lee(f,sr=16000):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32)
def oir(r,x,t0=0):
    s=r.create_stream();s.accept_waveform(16000,x);r.decode_stream(s);o=s.result;W=[]
    for k,t in zip(o.tokens,o.timestamps):
        if k.startswith((' ','▁')) or not W:W.append([k.strip(' ▁'),round(t+t0,2)])
        else:W[-1][0]+=k
    return o.text,W
if __name__=='__main__':
    r=reco()
    for f in sys.argv[1:]:
        x=lee(f);print('==',os.path.basename(f),round(len(x)/16000,2))
        t,W=oir(r,x);print(t);print(' '.join(f'{w}@{a}' for w,a in W))
