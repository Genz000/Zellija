'use strict';
/* Geometry. Every pattern is drawn as lines only, the way a maalem sets it out with ruler and compass.
   The closed faces between the lines become the tiles, so pieces can never overlap or leave a gap.
   Lengths are in star radii: a khatam (8-point star) has its tips at distance 1. */
const Geometry=(()=>{
const TAU=Math.PI*2,rad=d=>d*Math.PI/180,at=(c,r,deg)=>[c[0]+r*Math.cos(rad(deg)),c[1]+r*Math.sin(rad(deg))];
const ring=pts=>pts.map((p,i)=>[p,pts[(i+1)%pts.length]]);
/* Star with n tips: the outline of two or more n/k polygons laid over each other. */
const star=(c,n,r,inner,turn=0)=>ring(Array.from({length:n*2},(_,i)=>at(c,i%2?inner:r,turn+i*180/n)));
const KHATAM=Math.cos(rad(45))/Math.cos(rad(22.5)),khatam=(c,r=1)=>star(c,8,r,r*KHATAM);

/* Lines of a whole patch -> faces that belong to one cell of size w x h. */
function faces(lines,w,h){
 const all=[],pad=Math.max(w,h)*.75;
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const[a,b]of lines){
  const s=[a[0]+i*w,a[1]+j*h,b[0]+i*w,b[1]+j*h];
  if(Math.max(s[0],s[2])>-pad&&Math.min(s[0],s[2])<w+pad&&Math.max(s[1],s[3])>-pad&&Math.min(s[1],s[3])<h+pad)all.push(s)
 }
 const E=1e-5,cuts=all.map(()=>[0,1]);
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
  const[ax,ay,bx,by]=all[i],[cx,cy,dx,dy]=all[j];
  if(Math.max(ax,bx)<Math.min(cx,dx)-E||Math.max(cx,dx)<Math.min(ax,bx)-E||Math.max(ay,by)<Math.min(cy,dy)-E||Math.max(cy,dy)<Math.min(ay,by)-E)continue;
  const ux=bx-ax,uy=by-ay,vx=dx-cx,vy=dy-cy,k=ux*vy-uy*vx,L=Math.hypot(ux,uy),M=Math.hypot(vx,vy);
  if(Math.abs(k)<1e-9*L*M){ // parallel: cut where one ends on the other
   for(const[x,y]of[[cx,cy],[dx,dy]]){const t=((x-ax)*ux+(y-ay)*uy)/(L*L),o=Math.abs((x-ax)*uy-(y-ay)*ux)/L;if(o<E&&t>0&&t<1)cuts[i].push(t)}
   for(const[x,y]of[[ax,ay],[bx,by]]){const t=((x-cx)*vx+(y-cy)*vy)/(M*M),o=Math.abs((x-cx)*vy-(y-cy)*vx)/M;if(o<E&&t>0&&t<1)cuts[j].push(t)}
   continue
  }
  const t=((cx-ax)*vy-(cy-ay)*vx)/k,u=((cx-ax)*uy-(cy-ay)*ux)/k;
  if(t>-E/L&&t<1+E/L&&u>-E/M&&u<1+E/M){cuts[i].push(t);cuts[j].push(u)}
 }
 const nodes=[],find=new Map(),node=(x,y)=>{
  const gx=Math.round(x*2e3),gy=Math.round(y*2e3);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const n=find.get(gx+i+','+(gy+j));if(n!==undefined&&Math.hypot(nodes[n][0]-x,nodes[n][1]-y)<4e-4)return n}
  nodes.push([x,y]);find.set(gx+','+gy,nodes.length-1);return nodes.length-1};
 const out=[];
 all.forEach(([ax,ay,bx,by],i)=>{const ts=cuts[i].map(t=>Math.min(1,Math.max(0,t))).sort((a,b)=>a-b);let was=node(ax,ay);
  for(const t of ts){const n=node(ax+(bx-ax)*t,ay+(by-ay)*t);if(n!==was){(out[was]??=new Set).add(n);(out[n]??=new Set).add(was)}was=n}});
 const angle=(a,b)=>Math.atan2(nodes[b][1]-nodes[a][1],nodes[b][0]-nodes[a][0]),order=out.map((s,a)=>[...s].sort((b,c)=>angle(a,b)-angle(a,c)));
 const used=new Set,found=[];
 order.forEach((list,a)=>list?.forEach(b=>{
  if(used.has(a+','+b))return;const loop=[];let p=a,q=b;
  while(!used.has(p+','+q)){used.add(p+','+q);loop.push(p);const o=order[q],r=o[(o.indexOf(p)+o.length-1)%o.length];p=q;q=r}
  let pts=loop.map(n=>nodes[n]);
  pts=pts.filter((v,i)=>{const s=pts[(i+pts.length-1)%pts.length],e=pts[(i+1)%pts.length],ux=v[0]-s[0],uy=v[1]-s[1],vx=e[0]-v[0],vy=e[1]-v[1];return Math.abs(ux*vy-uy*vx)>2e-3*Math.hypot(ux,uy)*Math.hypot(vx,vy)||ux*vx+uy*vy<0});
  let area=0,x=0,y=0;pts.forEach((v,i)=>{const e=pts[(i+1)%pts.length],k=v[0]*e[1]-e[0]*v[1];area+=k;x+=(v[0]+e[0])*k;y+=(v[1]+e[1])*k});area/=2;
  if(area<1e-4)return;x/=6*area;y/=6*area;
  if(x>-1e-4&&x<w-1e-4&&y>-1e-4&&y<h-1e-4)found.push({pts,area,c:[x,y]})
 }));
 return found
}
/* Which piece of the cell lies under a point; -1 on a line. The point may be in any repeat. */
const inside=(pts,x,y)=>{let k=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[a,b]=pts[i],[c,d]=pts[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)k=!k}return k};
function locate(t,x,y){
 x-=Math.floor(x/t.w)*t.w;y-=Math.floor(y/t.h)*t.h;
 for(let n=0;n<t.faces.length;n++){const p=t.faces[n].pts;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(inside(p,x+i*t.w,y+j*t.h))return{n,i:-i,j:-j}}
 return null
}
/* Pieces that play the same part share a role: same outline and same neighbours. */
function roles(list,w,h){
 const kinds=[],kind=f=>{const l=f.pts.map((v,i)=>{const e=f.pts[(i+1)%f.pts.length];return Math.hypot(e[0]-v[0],e[1]-v[1])}).reduce((a,b)=>a+b,0);
  let k=kinds.findIndex(o=>o[0]===f.pts.length&&Math.abs(o[1]-f.area)<.004&&Math.abs(o[2]-l)<.01);if(k<0)k=kinds.push([f.pts.length,f.area,l])-1;return k};
 const own=list.map(kind),t={w,h,faces:list},names=new Map();
 list.forEach((f,n)=>{const beside=new Set;
  f.pts.forEach((v,i)=>{const e=f.pts[(i+1)%f.pts.length],dx=e[0]-v[0],dy=e[1]-v[1],L=Math.hypot(dx,dy);
   for(const s of[.23,.52,.77]){const o=locate(t,v[0]+dx*s+dy/L*.012,v[1]+dy*s-dx/L*.012);if(o)beside.add(own[o.n])}});
  const k=own[n]+'|'+[...beside].sort((a,b)=>a-b);if(!names.has(k))names.set(k,names.size);f.role=names.get(k)});
 return names.size
}
function build(def){
 const{w,h,lines}=def(),list=faces(lines,w,h);
 list.sort((a,b)=>Math.round((a.c[1]-b.c[1])*50)||a.c[0]-b.c[0]);
 const count=roles(list,w,h),sum=list.reduce((s,f)=>s+f.area,0);
 // Roles in a steady order: largest pieces with most corners first.
 const rank=[...Array(count).keys()].map(r=>list.find(f=>f.role===r)).sort((a,b)=>b.pts.length-a.pts.length||b.area-a.area||a.role-b.role).map(f=>f.role);
 list.forEach(f=>f.role=rank.indexOf(f.role));
 return{w,h,faces:list,roles:count,error:Math.abs(sum/(w*h)-1)}
}

/* Rosette inside a regular n-gon whose inner radius is r: n-point star, n kites, n petals. */
function rosette(c,n,r,turn,theta,tip,notch){
 const out=[],step=360/n,s=r*Math.cos(rad(theta))/Math.cos(rad(step/2-theta));
 for(let k=0;k<n;k++){
  const a=turn+k*step,M=at(c,r,a),S=at(c,s,a+step/2),T=at(c,s,a-step/2),I=at(c,tip*r,a),N=at(c,notch*r,a+step/2),J=at(c,tip*r,a+step);
  out.push([M,S],[M,T],[S,I],[T,I],[I,N],[N,J])
 }
 return out
}
/* Rays from the middle of each side of a polygon, meeting their neighbours. */
function contact(pts,theta){
 const out=[],n=pts.length;
 pts.forEach((v,i)=>{const a=pts[(i+n-1)%n],b=pts[(i+1)%n],m=[(a[0]+v[0])/2,(a[1]+v[1])/2],k=[(b[0]+v[0])/2,(b[1]+v[1])/2],u=[v[0]-a[0],v[1]-a[1]],w=[v[0]-b[0],v[1]-b[1]];
  const turn=(d,t)=>[d[0]*Math.cos(t)-d[1]*Math.sin(t),d[0]*Math.sin(t)+d[1]*Math.cos(t)],p=turn(u,rad(theta)),q=turn(w,-rad(theta)),z=p[0]*q[1]-p[1]*q[0],t=((k[0]-m[0])*q[1]-(k[1]-m[1])*q[0])/z,X=[m[0]+p[0]*t,m[1]+p[1]*t];
  out.push([m,X],[X,k])});
 return out
}
const poly=(c,n,r,turn)=>Array.from({length:n},(_,i)=>at(c,r,turn+i*360/n));

const defs={
 grid(){const s=5/7;return{w:s,h:s,lines:ring([[0,0],[s,0],[s,s],[0,s]])}}, // plain squares, 25 mm
 triangles(){const h=Math.sqrt(3),m=h/2;return{w:1,h,lines:[[[0,0],[1,0]],[[0,m],[1,m]],[[.5,0],[0,m]],[[.5,0],[1,m]],[[0,m],[.5,h]],[[1,m],[.5,h]]]}},
 cross(){return{w:2,h:2,lines:khatam([1,1])}},
 squares(){
  const d=Math.SQRT1_2,P=2+2*d,lines=[...khatam([0,0]),...khatam([P,P]),...khatam([P,0]),...khatam([0,P])];
  for(const c of[[0,0],[P,P]])for(let k=0;k<8;k++)lines.push(...ring(poly(at(c,1+d,k*45),4,d,k*45)));
  return{w:P*2,h:P*2,lines}
 },
 shields(){
  const d=2-Math.SQRT2,P=2+2*d,c=[P/2,P/2],lines=[...khatam(c),...ring(poly([0,P/2],4,d,0)),...ring(poly([P/2,0],4,d,0))];
  lines.push([[0,d-P/2],[0,P/2-d]],[[d-P/2,0],[P/2-d,0]]);return{w:P,h:P,lines}
 },
 hexagons(){
  const a=1/Math.sqrt(3),A=1.5+Math.sqrt(3)/2,D=(A-1)/(.5-a/2),q=Math.sqrt(3)/2,w=D,h=D*2*q,lines=[];
  for(const c of[[0,0],[w/2,h/2]]){
   lines.push(...star(c,6,1,a,0));
   for(let k=0;k<6;k++){const o=at(c,A,k*60),l=at(c,3*a,k*60+30),r=at(c,3*a,k*60-30);lines.push(...ring(poly(at(c,2*a,k*60+30),6,a,k*60+30)),[o,l],[o,r]);
    if(k<3)lines.push(...ring(poly(at(c,D/2,k*60),4,q,k*60)))}
   for(const t of[30,90])lines.push(...star(at(c,D/Math.sqrt(3),t),6,1,a,t))
  }
  return{w,h,lines}
 },
 petals8(t=63,i=.38,n=.3){ // octagons and squares
  const r=2.1,e=r*Math.tan(rad(22.5))*2,P=2*r,lines=rosette([P/2,P/2],8,r,0,t,i,n),D=e/Math.SQRT2;
  lines.push(...contact(poly([0,0],4,D,0),t));return{w:P,h:P,lines}
 },
 petals12(t=63,i=.43,n=.375){ // dodecagons, with four triangles and a square in the gap
  const r=2.7,P=2*r,e=2*r*Math.tan(rad(15)),lines=rosette([P/2,P/2],12,r,0,t,i,n);
  lines.push(...contact(poly([0,0],4,e/Math.SQRT2,45),t));
  for(let k=0;k<4;k++){const c=at([0,0],e/2+e/(2*Math.sqrt(3)),k*90);lines.push(...contact(poly(c,3,e/Math.sqrt(3),k*90),t))}
  return{w:P,h:P,lines}
 }
};
const made={},get=id=>made[id]??=build(defs[id]);
/* Free grids are for drawing: many small cells, no fixed pattern. */
const free=id=>id==='grid'||id==='triangles';
/* The piece on the other side of each edge, as {n,i,j} steps. */
const near={},beside=id=>near[id]??=get(id).faces.map(f=>f.pts.map((v,k)=>{const e=f.pts[(k+1)%f.pts.length],dx=e[0]-v[0],dy=e[1]-v[1],L=Math.hypot(dx,dy),x=v[0]+dx/2+dy/L*.02,y=v[1]+dy/2-dx/L*.02,t=get(id),o=locate(t,x,y);return{n:o.n,i:Math.floor(x/t.w)+o.i,j:Math.floor(y/t.h)+o.j}}));
return{get,defs,build,locate,inside,free,beside,ids:Object.keys(defs)}
})();
if(typeof module!=='undefined')module.exports=Geometry;
