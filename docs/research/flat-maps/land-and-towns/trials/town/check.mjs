import { inside } from './gen.mjs'; import { readFileSync } from 'node:fs';
const ar=(P)=>Math.abs(P.reduce((a,p,i)=>{const q=P[(i+1)%P.length];return a+p[0]*q[1]-q[0]*p[1]},0)/2);
for (const f of ['town','town-grid']) { const T=JSON.parse(readFileSync(`raw/${f}.json`)); const X=(a,b,c,d)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0};
 const cut=(P,L)=>L.some((_,i)=>i&&P.some((p,k)=>X(p,P[(k+1)%4],L[i-1],L[i])));
 const foots=T.bld.flatMap(b=>[b.foot,...(b.wings??[])]);
 let st=0,w=0,ov=0; const bb=L=>[Math.min(...L.map(p=>p[0])),Math.max(...L.map(p=>p[0])),Math.min(...L.map(p=>p[1])),Math.max(...L.map(p=>p[1]))], S=T.streets.filter(s=>s.cls!=='track').map(s=>[s.pts,bb(s.pts)]);
 for(const P of foots){const b=bb(P); if(S.some(([L,c])=>c[0]<b[1]&&c[1]>b[0]&&c[2]<b[3]&&c[3]>b[2]&&cut(P,L)))st++; if(cut(P,T.wall))w++;}
 const C=foots.map(P=>[(P[0][0]+P[2][0])/2,(P[0][1]+P[2][1])/2]); for(let i=0;i<foots.length;i++)for(let j=0;j<foots.length;j++)if(i!==j&&Math.abs(C[i][0]-C[j][0])<40&&Math.abs(C[i][1]-C[j][1])<40&&inside(...C[i],foots[j]))ov++;
 const near=(p,s)=>T.streets.some(o=>o!==s&&o.pts.some((q,i)=>{if(!i)return false;const a=o.pts[i-1],dx=q[0]-a[0],dy=q[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)<1})); let loose=0; for(const s of T.streets)if(['lane','side','contour','grid','stairs'].includes(s.cls))for(const e of [s.pts[0],s.pts.at(-1)])if(!near(e,s))loose++;
 console.log(f,'footprints',foots.length,'on a street line',st,'on the wall',w,'middle inside another',ov,'loose ends',loose); if(f==='town')for(const k in T.areas){const b=bb(T.areas[k]);console.log(k,(ar(T.areas[k])/1e4).toFixed(1),'ha',Math.round(b[1]-b[0]),'x',Math.round(b[3]-b[2]))} }
