"""Exercise the offline viewer and optionally benchmark a full cycle."""
from capture import argparse, options, sync_playwright, variants
from statistics import median
import sys

def verify():
    cli=argparse.ArgumentParser()
    options(cli)
    cli.add_argument('--bench',action='store_true')
    args=cli.parse_args()
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge',args=['--enable-gpu','--use-angle=d3d11'])
        page=browser.new_page(viewport={'width':1440,'height':900},offline=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        dest=args.dest
        page.goto((dest/(dest.name+'.html')).as_uri())
        seconds=21
        for folder,title,*extra in variants.values():
            if dest.name==folder:
                assert page.title()==title
                seconds=extra[0] if extra else 21
        last=seconds*30-1
        assert page.evaluate("Number(document.querySelector('input').max)")==last
        print(page.evaluate('pool.device'),flush=True)
        def seek(f):
            page.locator('input').evaluate("(e,f)=>{e.value=f;e.dispatchEvent(new Event('input'))}",f)
            page.wait_for_function(f"document.querySelector('time').textContent.startsWith('{f/30:.2f}')")
        def label(id):return page.locator('#'+id).text_content()
        seek(300)
        assert label('play')=='播放'
        page.keyboard.press('ArrowRight')
        assert page.locator('input').input_value()=='301'
        page.mouse.move(442,611)
        page.mouse.down()
        page.mouse.move(618,559,steps=3)
        page.mouse.up()
        page.mouse.wheel(0,-230)
        page.wait_for_timeout(250)
        assert label('mode')=='回到镜头'
        page.keyboard.press('Escape')
        assert label('mode')=='自由观察'
        seek(355)
        page.mouse.click(702,428)
        assert label('mode')=='回到镜头' and label('play')=='暂停'
        page.keyboard.press('r')
        assert label('mode')=='自由观察'
        if not page.locator('#audioBtn').evaluate('e=>e.hidden'):
            page.keyboard.press('m')
            page.wait_for_function("!document.querySelector('audio').paused")
            assert abs(page.evaluate("document.querySelector('audio').duration")-seconds)<0.1
            seek(last-19)
            page.keyboard.press('Space')
            page.wait_for_timeout(1400)
            assert int(page.locator('input').input_value())<100
            page.keyboard.press('m')
            assert page.evaluate("document.querySelector('audio').paused")
        seek(last)
        page.keyboard.press('ArrowRight')
        assert int(page.locator('input').input_value())==last
        if seconds==30:
            if dest.name=='bitan30':
                assert page.evaluate("""()=>{
                    const p=pool.pose
                    return p(18.5)[2]<.82*p(15)[2] && p(23)[4]<.36 && p(23)[3]>.5 && p(29.9)[4]>1.0 &&
                        pool.frame(630)!==pool.frame(899)
                }""")
            else:
                assert page.evaluate("""()=>{
                    const p=pool.pose
                    return p(19)[2]<.7*p(15)[2] && p(23)[4]<.29 && p(29.9)[4]>.7 &&
                        pool.frame(630)!==pool.frame(899)
                }""")
        seek(450)
        assert page.evaluate('()=>{let a=pool.frame(300);pool.draw(16);return a===pool.frame(300)}')
        if dest.name in ('chaosheng','beiguang','beiguang30','bitan','bitan30'):
            pearl=dest.name in ('beiguang','beiguang30')
            # Count red crustacean or luminous pearl pixels in the macro before and
            # after a click. Sample at the same film time to isolate the hit.
            sample="""(pearl)=>{
                pool.draw(15)
                const gl=document.querySelector('canvas').getContext('webgl2')
                const [x,y,w,h]=pearl?[692,268,135,122]:[530,165,520,330]
                const rgb=new Uint8Array(w*h*4)
                gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
                let n=0
                for(let i=0;i<rgb.length;i+=4){
                    const r=rgb[i],g=rgb[i+1],b=rgb[i+2]
                    if(pearl?(r>176 && g>176 && b>200):(r>90 && r>g*1.84 && r>b*1.8))n++
                }
                return n
            }"""
            exposed=page.evaluate(sample,pearl)
            seek(438)
            page.mouse.click(737,422)
            hidden=page.evaluate(sample,pearl)
            assert exposed>5000 and hidden<exposed*.48,(exposed,hidden)
            seek(450)
            assert page.evaluate(sample,pearl)==exposed
            print('PASS',dest.name,'click response and reset',exposed,hidden,flush=True)
        print('PASS offline controls, repeat rendering and playback',flush=True)
        if '--bench' in sys.argv:
            page.keyboard.press('r')
            times=page.evaluate("""()=>new Promise(resolve=>{
              let ticks=[];
              function step(now){
                ticks.push(now);
                if(now-ticks[0]>=(pool.seconds??21)*1000)resolve(ticks);
                else requestAnimationFrame(step);
              }
              requestAnimationFrame(step);
            })""")
            dt=sorted(b-a for a,b in zip(times,times[1:]))
            print('1440x900 rAF FPS',round(1000*len(dt)/sum(dt),1),'median/P95/max ms',
                  *[round(x,1) for x in (median(dt),dt[int(.95*len(dt))],dt[-1])])
            seek(0)
            elapsed=page.evaluate("""()=>{
              const gl=document.querySelector('canvas').getContext('webgl2'),p=new Uint8Array(4)
              const dt=[]
              for(let i=-15;i<(pool.seconds??21)*10;i++){
                let a=performance.now()
                pool.draw(Math.abs(i)/10)
                gl.readPixels(640,400,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
                if(i>=0)dt.push(performance.now()-a)
              }
              return dt
            }""")
            dt=sorted(elapsed)
            print('Synchronous GPU readback FPS',round(1000*len(dt)/sum(dt),1),
                  'median/P95/max ms',*[round(x,1) for x in (median(dt),dt[int(.95*len(dt))],dt[-1])])
        assert not errors,errors
        browser.close()
if __name__=='__main__':verify()
