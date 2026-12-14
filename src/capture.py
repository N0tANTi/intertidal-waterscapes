"""Render deterministic frames in desktop Edge. All media stays in output/."""
import argparse,base64,json,subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]/'output/intertidal'
variants=json.loads(Path(__file__).with_name('variants.json').read_text('utf-8'))

def options(cli):
    group=cli.add_mutually_exclusive_group()
    for name,(folder,*_) in variants.items():
        group.add_argument('--'+name,action='store_const',const=root.with_name(folder),dest='dest')
    cli.set_defaults(dest=root)

def main():
    cli=argparse.ArgumentParser()
    cli.add_argument('--film',action='store_true')
    cli.add_argument('--audio',type=Path)
    cli.add_argument('frames',type=int,nargs='*')
    options(cli)
    args=cli.parse_args()
    dest=args.dest
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge',args=['--enable-gpu','--use-angle=d3d11'])
        page=browser.new_page(viewport={'width':1440,'height':900},offline=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.goto((dest/(dest.name+'.html')).as_uri()+'#capture')
        print(page.evaluate('window.pool?.device'),flush=True)
        seconds=page.evaluate('pool.seconds ?? 21')
        count=seconds*30
        if any(i<0 or i>=count for i in args.frames):
            raise ValueError(f'Frame numbers must be between 0 and {count-1}')
        def frame(i):
            if errors:raise RuntimeError(errors)
            data=base64.b64decode(page.evaluate('i=>pool.frame(i)',i))
            if errors:raise RuntimeError(errors)
            return data
        samples=[0,60,300,450,540,575,629] if seconds==21 else [0,60,300,450,570,729,797,count-1]
        for i in args.frames or samples:
            (dest/f'shot-{i}.jpg').write_bytes(frame(i))
        if args.film:
            path=dest/'working.mp4'
            cmd=['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-i','-']
            if args.audio:cmd+=['-i',str(args.audio),'-map','0:v','-map','1:a:0','-c:a','copy']
            cmd+=['-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-threads','8','-preset','medium','-crf','15','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','-t',str(seconds),str(path)]
            start=time.perf_counter()
            with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
                for i in range(count):
                    proc.stdin.write(frame(i))
                    if i%90==0:print(i,round(time.perf_counter()-start,2),flush=True)
            if proc.returncode:raise RuntimeError('Encoding failed')
            subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(path),'-f','null','-'],check=True)
            path.replace(dest/(dest.name+'.mp4'))
        browser.close()
if __name__=='__main__':main()
