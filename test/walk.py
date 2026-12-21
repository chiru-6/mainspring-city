from shot import *
s=S()
print(s.js("""()=>{const {walker:w,sim,PLATES,st}=__city,out={},dt=1/30;const TAU=Math.PI*2;sim.auto=false;
const run=(n,fx,fz,f)=>{for(let i=0;i<n;i++){w.update(dt,fx,fz,false);f&&f(i)}};
// doors
out.doors=PLATES.map((p,i)=>{w.place(i,i?14:18.5,0,Math.PI);run(220,0,-1);return p.land+' r='+Math.hypot(w.x,w.z).toFixed(1)+' '+w.where()});
// gates both ways, with the gears turning
out.gates=[];for(let i=1;i<7;i++){const a=PLATES[i].a+sim.phis[0];w.place(0,53,a,a);let k=0;run(200,0,-1,()=>sim.turn(dt));const there=w.plate;const g=PLATES[i].a+Math.PI+sim.phis[i];w.place(i,PLATES[i].R-5,g,g);run(200,0,-1,()=>sim.turn(dt));out.gates.push([i,there,w.plate])}
// rim must hold away from gates
let esc=0;for(let q=0;q<40;q++){const a=q/40*TAU+.05;w.place(2,34,a,a);run(120,0,-1);const near=Math.hypot(w.x,w.z)>PLATES[2].R-2.8;if(near||w.plate!==2)esc++}out.rimPassed=esc;
// climb and return
w.place(0,18.5,0,Math.PI);w.climb();let t=0;while(w.auto&&t<120){w.update(dt,0,0);t+=dt}out.top=[w.y.toFixed(2),w.where(),t.toFixed(0)+'s'];run(150,0,-1);out.afterTop=[w.y.toFixed(1),Math.hypot(w.x,w.z).toFixed(1)];w.climb();t=0;while(w.auto&&t<120){w.update(dt,0,0);t+=dt}out.bottom=[w.y.toFixed(2),t.toFixed(0)+'s'];
// on foot up the stair by steering
w.plate=0;const H=Math.PI*2;w.x=Math.cos(.55)*7;w.z=Math.sin(.55)*7;w.y=0;let best=0;for(let i=0;i<30*110;i++){const a=Math.atan2(w.z,w.x),r=Math.hypot(w.x,w.z);w.face(a+Math.PI/2+(r-6.9)*.5);w.update(dt,0,-1);best=Math.max(best,w.y)}out.footClimb=best.toFixed(1);
// random walk
let bad=0,maxDrop=0,seen=new Set(),r=1;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;w.place(0,40,1,1);let py=0,pp=0;for(let i=0;i<240000;i++){if(i%40===0){w.yaw+=(rnd()-.5)*3;if(i%4000===0)w.place(Math.floor(rnd()*7),13.4,rnd()*TAU,rnd()*TAU)}const y0=w.y;w.update(1/20,rnd()<.2?(rnd()-.5)*2:0,-1,true);if(!isFinite(w.x+w.y+w.z))bad++;const rr=Math.hypot(w.x,w.z);if(rr>PLATES[w.plate].R+.1)bad++;if(i%4000)maxDrop=Math.max(maxDrop,y0-w.y);seen.add(w.where())}out.random={bad,maxDrop:maxDrop.toFixed(2),rooms:[...seen].join(', ')};return JSON.stringify(out,null,1)}"""))
s.end()
