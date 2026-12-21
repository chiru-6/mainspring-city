import sys,re,os,json
from playwright.sync_api import sync_playwright
import http.server,threading,functools
class H(http.server.SimpleHTTPRequestHandler):
  def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/home/claude/city/site'));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{srv.server_port}/index.html#test'
def route(r):
  u=r.request.url
  if 'three@' in u: r.fulfill(path='/home/claude/city/node_modules/three/build/three.module.min.js',content_type='text/javascript')
  elif '127.0.0.1' in u: r.continue_()
  else: r.abort()
class S:
  def __init__(s,w=390,h=780,dpr=1,touch=True):
    s.p=sync_playwright().start();s.b=s.p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    s.c=s.b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,has_touch=touch);s.g=s.c.new_page();s.g.set_default_timeout(280000);s.err=[]
    s.g.on('console',lambda m:(m.type in('error','warning') and 'GPU stall' not in m.text and 'ERR_FAILED' not in m.text) and s.err.append(m.text[:1500]));s.g.on('pageerror',lambda e:s.err.append('PAGEERR '+str(e)[:1500]))
    s.g.route('**/*',route);s.g.goto(URL);s.g.wait_for_function('window.__city||0',timeout=120000);s.g.evaluate("document.getElementById('load').style.display='none';document.getElementById('fade').style.display='none'")
  def js(s,x):return s.g.evaluate(x)
  def snap(s,n,settle=6):
    s.js(f"()=>{{for(let i=0;i<{settle};i++)__city.step(.25);__city.draw()}}");s.g.screenshot(path=f'/home/claude/city/test/{n}.jpg',type='jpeg',quality=82)
  def end(s):
    for e in dict.fromkeys(s.err):print('!!',e)
    s.b.close();s.p.stop()
def sheet(out,cols,names):
  from PIL import Image
  I=[Image.open(f'/home/claude/city/test/{n}.jpg') for n in names];w,h=I[0].size;R=-(-len(I)//cols);o=Image.new('RGB',(w*cols,h*R))
  for i,m in enumerate(I):o.paste(m,(i%cols*w,i//cols*h))
  o.save(f'/home/claude/city/test/{out}.jpg',quality=85)
