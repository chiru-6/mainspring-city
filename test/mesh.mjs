import {PLATES,meshAngle,toWorld,PLOTS} from '../site/js/plan.js'; import {gearOutline} from '../site/js/kit.js';
// overlap test: no tooth point of either gear may lie inside the other
const inside=(pt,poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>pt[1])!==(b[1]>pt[1])&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
let worst=0,hits=0,n=0;const {toLocal}=await import('../site/js/plan.js');
for(let s=0;s<60;s++){const f=s*.00371;for(let i=1;i<7;i++){const g=meshAngle(i,f),A=gearOutline(60,2),B=gearOutline(PLATES[i].z,2);
 for(const q of A){const w=toWorld(0,f,q[0],q[1]);const l=toLocal(i,g,w.x,w.z);if(Math.hypot(l.x,l.z)<PLATES[i].R+2.1){n++;if(inside([l.x,l.z],B))hits++}}
 for(const q of B){const w=toWorld(i,g,q[0],q[1]);const l=toLocal(0,f,w.x,w.z);if(Math.hypot(l.x,l.z)<62.1){n++;if(inside([l.x,l.z],A))hits++}}}}
console.log('contact points tested',n,'overlaps',hits);
for(let i=1;i<7;i++)for(let j=i+1;j<7;j++){const a=PLATES[i],b=PLATES[j],d=Math.hypot(a.cx-b.cx,a.cz-b.cz)-a.R-b.R-4;if(d<20)console.log('gap',i,j,d.toFixed(1))}
const c={};PLOTS.forEach(p=>c[p.type]=(c[p.type]||0)+1);console.log(PLOTS.length,c);
