"""Prepare reusable gallery storyboards so mobile clients need no local video decoding."""
import base64, io, json, subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import numpy as np

out=Path('public/boards')
out.mkdir(exist_ok=True)
def jpeg(im):
    buf=io.BytesIO()
    im.save(buf,'JPEG',quality=75,optimize=True)
    return "data:image/jpeg;base64,"+base64.b64encode(buf.getvalue()).decode()
def build(path):
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height,duration','-of','json',path]))['streams'][0]
    w,h,d=probe['width'],probe['height'],float(probe['duration'])
    ratio=w/h
    def read(args,scale):
        return subprocess.check_output(['ffmpeg','-loglevel','error','-threads','1',*args,'-i',path,'-an','-filter_threads','1','-vf',scale,'-pix_fmt','rgb24','-f','rawvideo','-'])
    raw=read([],f'fps={min(48/d,max(3,12/d))},scale=320:180')
    arr=np.frombuffer(raw,dtype=np.uint8).reshape((-1,180,320,3))
    n=len(arr)
    diff=np.abs(np.diff(arr[:,::5,::5].astype(float),axis=0)).mean(axis=(1,2,3))
    points=[0]
    for ix in diff.argsort()[::-1]:
        i=int(ix)+1
        if len(points)>=8 or diff[ix]<30:break
        if i<n-1 and min(abs(i-j) for j in points)>=max(2,n/10):points.append(i)
    while len(points)<max(3,min(8,round(d/4))):
        points.sort()
        _,mid=max((j-i,(i+j)//2) for i,j in zip(points,points[1:]+[n]))
        points.append(mid)
    points.sort()
    beats=[]
    for i,j in zip(points,points[1:]+[n]):
        a=arr[(i+j-1)//2]
        im=Image.fromarray(a).resize((min(320,round(320*ratio)),min(320,round(320/ratio))))
        r,g,b=a.mean(axis=(0,1))
        look=('Bright' if a.mean()>160 else 'Soft' if a.mean()>75 else 'Low-key')+' light · '+('warm' if r>b+15 else 'cool' if b>r+15 else 'neutral')+' tones'
        beats.append(dict(at=round(i*d/n,4),image=jpeg(im),look=look,direction=''))
    W,H=(min(960,round(960*ratio)),min(960,round(960/ratio)))
    end=read(['-sseof','-0.25'],f'scale={W}:{H}')
    last=Image.frombytes('RGB',(W,H),end[-W*H*3:])
    full=jpeg(last)
    last.thumbnail((320,320))
    board=dict(duration=d,ratio='9:16' if ratio<.85 else '16:9' if ratio>1.5 else '4:3' if ratio>1.15 else '1:1',beats=beats,last=full,ending=jpeg(last))
    (out/(path.stem+'.json')).write_text(json.dumps(board,separators=(',',':')))
with ThreadPoolExecutor(3) as workers:
    list(workers.map(build,sorted(Path('public/films').glob('*.mp4'))))
