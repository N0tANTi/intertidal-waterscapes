"""Build local-only, frame-aligned comparisons. Reference images never enter the scene."""
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageDraw, ImageFont
import subprocess
import sys

folder = Path(__file__).resolve().parents[2]/'output/intertidal'
ff = ['ffmpeg','-y','-loglevel','error']
film = folder/'intertidal.mp4'
keyframes = [0,60,300,450,540,575]
titles = ['等高线', '潮池', '沙底', '贝壳', '冷光', '夕照']

def header(note=''):
    im = Image.new('RGB',(2880,74),'#0b1721')
    draw = ImageDraw.Draw(im)
    cn = ImageFont.truetype('msyh.ttc',30)
    en = ImageFont.truetype('arialbd.ttf',22)
    for j,(name,tag,col) in enumerate([('参考原片','REFERENCE','#e4c291'),('三维复刻','THREE.JS','#8ce7de')]):
        x = j*1440
        draw.rectangle([x+28,23,x+33,52],fill=col)
        draw.text((x+55,35),name,anchor='lm',font=cn,fill='#eff7ff')
        draw.text((x+206,38),tag,anchor='lm',font=en,fill=col)
        draw.text((x+1409,35),note or 'INTERTIDAL   /   30 FPS',anchor='rm',
                  font=cn if note else en,fill='#9ab1c3')
    return im

def compare(ref):
    assert ref.is_file() and ref.resolve()!=film.resolve()
    with TemporaryDirectory(dir=folder) as dst:
        tmp=Path(dst)
        title=tmp/'title.png'
        header().save(title)
        comp=tmp/'comparison.mp4'
        graph=('[0:v]setpts=N/(30*TB)[a];[1:v]setpts=N/(30*TB)[b];'
               '[a][b]hstack=2[v];[2:v]format=yuv420p[h];[h][v]vstack=2[out]')
        subprocess.run(ff+['-i',str(ref),'-i',str(film),'-framerate','30','-i',str(title),
                      '-filter_complex',graph,'-map','[out]','-map','1:a?',
                      '-c:a','copy','-c:v','libx264','-preset','fast','-crf','17',
                      '-pix_fmt','yuv420p','-r','30','-t','21','-movflags','+faststart',str(comp)],check=True)
        subprocess.run(ff+['-xerror','-i',str(comp),'-f','null','-'],check=True)
        comp.replace(folder/'comparison.mp4')
        sel='+'.join('eq(n\\,%d)'%i for i in keyframes)
        for j,path in enumerate([ref,film]):
            subprocess.run(ff+['-i',str(path),'-vf','select='+sel,'-fps_mode','vfr',
                               '-start_number','0',str(tmp/f'{j}-%d.png')],check=True)
        sheet=Image.new('RGB',(1728,584*len(keyframes)))
        for i,(num,word) in enumerate(zip(keyframes,titles)):
            pair=Image.new('RGB',(2880,974))
            pair.paste(header(f'{word}   /   {num/30:05.2f} s'))
            for j in range(2):
                with Image.open(tmp/f'{j}-{i}.png') as frame: pair.paste(frame,(1440*j,74))
            pair.save(folder/f'pair-{num}.jpg',quality=96,subsampling=0)
            sheet.paste(pair.resize((1728,584),Image.Resampling.LANCZOS),(0,i*584))
        sheet.save(folder/'comparison.jpg',quality=95,subsampling=0)

if __name__=='__main__':
    compare(Path(sys.argv[1]))
