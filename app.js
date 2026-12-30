'use strict';
{
const $=id=>document.getElementById(id),on=(id,f)=>$(id).addEventListener('click',f),mod=(a,b)=>((a%b)+b)%b,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const ICONS={menu:'M3 5h12M3 9h12M3 13h12',down:'M5 7l4 4 4-4',undo:'M6 4 3 7l3 3M3 7h7.5a4 4 0 0 1 0 8H7',redo:'M12 4l3 3-3 3M15 7H7.500a4 4 0 0 0 0 8H11',
 light:'M9 5.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM9 1.500v1M9 15.500v1M1.500 9h1M15.500 9h1M3.700 3.700l.7.7M13.600 13.600l.7.7M3.700 14.300l.7-.7M13.600 4.400l.7-.7',minus:'M4 9h10',plus:'M4 9h10M9 4v10',full:'M3 7V3h4M11 3h4v4M15 11v4h-4M7 15H3v-4',
 brush:'M15 3 8.500 9.500M6.500 9.500c1.800 0 2.600 1 2.500 2.300-.2 2.200-2.800 3.400-6 2.900 1.400-.7 1-1.700 1.200-3 .2-1.300 1.100-2.200 2.300-2.200Z',alike:'M5.500 2.500l3 3-3 3-3-3ZM12.500 9.500l3 3-3 3-3-3ZM11 3.500h4v4h-4ZM3 10.500h4v4H3Z',pick:'M10.500 4.500l3 3M9 6l3 3-6 6H3v-3ZM11 5l1.500-1.500a1.400 1.400 0 0 1 2 2L13 7',
 mx:'M9 2v14M6.500 5v8L2 13ZM11.500 5v8l4.500 0Z',my:'M2 9h14M5 6.500h8L13 2ZM5 11.500h8l0 4.500Z',mr:'M9 2v14M2 9h14M4 4h2.500v2.500H4ZM11.500 4H14v2.500h-2.500ZM4 11.500h2.500V14H4ZM11.500 11.500H14V14h-2.500Z',sliders:'M3 6h6M13 6h2M3 12h2M9 12h6M11 4v4M7 10v4'};
ICONS.image='M3 4h12v10H3ZM3 12l3.500-3.500 2.500 2.500 2-2 4 4M11.500 6.700h.01';ICONS.fill='M8 3l6 6-5.500 5.500L3 9ZM8 3 6.500 1.500M4 9h9M15.500 12c.8 1.200 1 1.700 1 2.200a1 1 0 0 1-2 0c0-.5.2-1 1-2.200Z';
const icon=k=>'<svg viewBox="0 0 18 18" aria-hidden="true"><path d="'+ICONS[k]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i));
document.querySelectorAll('button[title]').forEach(e=>{if(!e.textContent.trim())e.setAttribute('aria-label',e.title)});

/* ---- pattern ---- */
const KEY='zellij.pattern.v1',MINE='zellij.mine.v1';
const MM=35; // one star radius, in millimetres
const most=id=>Geometry.free(id)?128:4; // cells across or down
function read(text){
 const x=JSON.parse(text),own=Array.isArray(x?.own)?x.own:[],num=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b,int=(v,a,b)=>Number.isInteger(v)&&num(v,a,b);
 if(!x||typeof x.name!=='string'||!x.name.trim()||x.name.length>60||!Geometry.ids.includes(x.tiling)||!int(x.nx,1,most(x.tiling))||!int(x.ny,1,most(x.tiling))||!num(x.joint,.02,.2)||!num(x.gloss,0,1)||!num(x.hand,0,1)||!/^#[0-9a-f]{6}$/i.test(x.grout)||!Array.isArray(x.cells)||x.cells.length!==Geometry.get(x.tiling).faces.length*x.nx*x.ny||own.length>OWN_MAX||!own.every(h=>/^#[0-9a-f]{6}$/i.test(h))||!x.cells.every(v=>int(v,0,GLAZES.length+own.length-1)))throw Error('not a pattern');
 return{name:x.name.trim(),tiling:x.tiling,nx:x.nx,ny:x.ny,cells:x.cells,joint:x.joint,gloss:x.gloss,hand:x.hand,grout:x.grout,...(own.length&&{own}),...(x.once===true&&Geometry.free(x.tiling)&&{once:true})}
}
let p=expand(PATTERNS[0]),undo=[],redo=[],pen=2,tool='brush',mx=false,my=false,mr=false;
try{const s=localStorage.getItem(KEY);if(s)p=read(s)}catch{}
let mine=[];try{mine=JSON.parse(localStorage.getItem(MINE)||'[]').flatMap(s=>{try{return[read(JSON.stringify(s))]}catch{return[]}})}catch{}
const snap=()=>JSON.stringify(p),geo=()=>Geometry.get(p.tiling);
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),FLAT=GLAZES.map(g=>{const a=hex(g.deep),b=hex(g.thin);return'rgb('+a.map((v,i)=>Math.round(v*.78+b[i]*.22))+')'});
const flat=(i,q=p)=>FLAT[i]??q.own?.[i-FLAT.length]??'#888',glazes=()=>GLAZES.length+(p.own?.length??0),called=i=>GLAZES[i]?.name??'Colour '+(i-GLAZES.length+1);
const free=()=>Geometry.free(p.tiling),extent=(q=p)=>Mosaic.extent(q.tiling,q.nx,q.ny);

/* Glaze runs over a piece when it changes, from the middle to the rim. */
let from=[...p.cells],pour=p.cells.map(()=>1),since=p.cells.map(()=>0),pouring=false,shown=null;
function flow(now){
 if(!pouring)return;pouring=false;
 pour=since.map((t,i)=>{if(pour[i]>=1)return 1;const k=clamp((now-t)/420,0,1);if(k<1)pouring=true;return 1-(1-k)**2.2});
 wall?.glaze(p,from,pour)
}
function changed(before){ // cells may have changed; before is the old list, or null for a new pattern
 const t=performance.now();
 if(before&&before.length===p.cells.length&&!calm.matches)p.cells.forEach((v,i)=>{if(v!==before[i]){from[i]=before[i];pour[i]=0;since[i]=t;pouring=true}});
 else{from=[...p.cells];pour=p.cells.map(()=>1);since=p.cells.map(()=>0);pouring=false}
 shown=p.tiling;wall?.glaze(p,from,pour);wake()
}
function commit(was){ // was: snapshot before the change
 if(was!==undefined&&was!==snap()){undo.push(was);if(undo.length>500)undo.shift();redo=[]}
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 $('name').firstChild.textContent=p.name;
 const t=geo(),cm=v=>(v*MM/10).toFixed(0);
 $('repeat').textContent=(p.tiling==='triangles'?p.nx+' × '+p.ny*2:p.nx+' × '+p.ny)+', '+cm(t.w*p.nx)+' × '+cm(t.h*p.ny)+' cm';$('repeat').setAttribute('aria-label',(p.once?'Panel ':'Repeat ')+$('repeat').textContent+', change size');
 $('count').textContent=p.cells.length+' pieces';
 const sq=Math.abs(t.w-t.h)<1e-6&&p.nx===p.ny&&p.tiling!=='hexagons'&&p.tiling!=='triangles';$('mr').disabled=!sq;if(!sq&&mr)toggle('mr',mr=false);
 const kind=free()?'fill':'alike';if($('alike').dataset.i!==kind){$('alike').dataset.i=kind;$('alike').innerHTML=icon(kind);$('alike').title=free()?'Fill an area of one glaze (A)':'Glaze all pieces of this kind (A)';$('alike').setAttribute('aria-label',$('alike').title)}
 tray_();
 let ok=true;try{localStorage.setItem(KEY,snap())}catch{ok=false}
 $('kept').textContent=ok?'Kept in this browser':'Not saved yet';
 drawChart();wake()
}
function swap(q,was){const old=p;p=q;changed(old.tiling===q.tiling&&old.nx===q.nx&&old.ny===q.ny&&(old.own??[]).join()===(q.own??[]).join()?old.cells:null);if(old.tiling!==q.tiling||old.once!==q.once||q.once&&(old.nx!==q.nx||old.ny!==q.ny)){hover=cursor=null;home()}commit(was)}
function step(a,b){close();if(!a.length||stroke)return;b.push(snap());swap(JSON.parse(a.pop()))}
on('undo',()=>step(undo,redo));on('redo',()=>step(redo,undo));

/* ---- tools ---- */
const toggle=(id,v)=>$(id).setAttribute('aria-pressed',v);
function setTool(t){tool=t;for(const k of['brush','alike','pick'])toggle(k,k===t);marks()}
for(const k of['brush','alike','pick'])on(k,()=>setTool(k));
on('mx',()=>{toggle('mx',mx=!mx);drawChart()});on('my',()=>{toggle('my',my=!my);drawChart()});on('mr',()=>{toggle('mr',mr=!mr);drawChart()});
/* index of a piece: face n in cell (i,j) of the repeat */
const index=o=>o&&o.n+geo().faces.length*(mod(o.i,p.nx)+mod(o.j,p.ny)*p.nx);
const where=k=>{const t=geo(),F=t.faces.length,n=k%F,c=(k-n)/F,i=c%p.nx,j=(c-i)/p.nx;return{n,i,j,c:[t.faces[n].c[0]+i*t.w,t.faces[n].c[1]+j*t.h]}};
function family(k){ // every piece a click on k would reach
 if(tool==='pick')return[k];
 const t=geo();
 if(tool==='alike'&&free()){ // spread to every joined piece of the same glaze
  const from=p.cells[k],seen=new Set([k]),next=[k],by=Geometry.beside(p.tiling);
  while(next.length){const o=where(next.pop());for(const s of by[o.n]){const i=o.i+s.i,j=o.j+s.j;if(p.once&&(i<0||j<0||i>=p.nx||j>=p.ny))continue;const q=index({n:s.n,i,j});if(p.cells[q]===from&&!seen.has(q)){seen.add(q);next.push(q)}}}
  return[...seen]
 }
 if(tool==='alike'){const r=t.faces[k%t.faces.length].role;return p.cells.map((_,i)=>i).filter(i=>t.faces[i%t.faces.length].role===r)}
 const W=t.w*p.nx/2,H=t.h*p.ny/2,c=where(k).c;let pts=[[c[0]-W,c[1]-H]];
 if(mr)pts=pts.flatMap(([x,y])=>[[x,y],[-y,x],[-x,-y],[y,-x]]);
 if(mx)pts=pts.flatMap(([x,y])=>[[x,y],[-x,y]]);if(my)pts=pts.flatMap(([x,y])=>[[x,y],[x,-y]]);
 const area=t.faces[k%t.faces.length].area,out=new Set([k]);
 if(free()){for(const[x,y]of pts){const o=Geometry.locate(t,x+W,y+H);if(o)out.add(index({n:o.n,i:Math.floor((x+W)/t.w)+o.i,j:Math.floor((y+H)/t.h)+o.j}))}return[...out]}
 for(const[x,y]of pts){let best=-1,d=.08;const F=t.faces.length;for(let i=0;i<p.cells.length;i++){const q=where(i).c;let a=mod(q[0]-x-W+W,2*W)-W,b=mod(q[1]-y-H+H,2*H)-H;const l=Math.hypot(a,b);if(l<d&&Math.abs(t.faces[i%F].area-area)<.01){d=l;best=i}}if(best>=0)out.add(best)}
 return[...out]
}
let stroke=null,hover=null,cursor=null,spot=null,keys=false;
function touch(...ks){
 const k=ks.at(-1);if(k==null)return;
 if(tool==='pick'){choose(p.cells[k]);return}
 const old=[...p.cells];let any=false;const all=tool==='alike'?[k]:ks;for(const q of all)for(const i of family(q))if(p.cells[i]!==pen){p.cells[i]=pen;any=true}
 if(any){changed(old);drawChart()}
}
function choose(v){pen=v;[...$('tray').children].forEach((b,i)=>{const s=i===v;b.setAttribute('aria-checked',s);b.tabIndex=s?0:-1;const r=b.getBoundingClientRect(),q=$('tray').getBoundingClientRect();if(s&&(r.left<q.left||r.right>q.right))$('tray').scrollBy({left:r.left-q.left-q.width/2+29,behavior:calm.matches?'auto':'smooth'})});marks()}

/* ---- drawing ---- */
const chart=$('chart'),cc=chart.getContext('2d');let cv={s:1,x:0,y:0,W:0,H:0,d:1};
function fit(){
 const W=chart.clientWidth,H=chart.clientHeight,d=Math.min(3,Math.max(1,devicePixelRatio)),t=geo();if(!W||!H)return false;
 if(chart.width!==Math.round(W*d)||chart.height!==Math.round(H*d)){chart.width=Math.round(W*d);chart.height=Math.round(H*d)}
 const m=Math.min(W,H)<330?22:44,w=t.w*p.nx,h=t.h*p.ny,e=p.once?extent():{x:0,w},r=p.once?m*.6:m,s=Math.min((W-r*2)/e.w,(H-r*2)/h);cv={s,x:(W-e.w*s)/2-e.x*s,y:(H-h*s)/2,W,H,d,w,h};return true
}
const trace=(c,f,i,j,map)=>{const t=geo();f.pts.forEach((v,k)=>{const q=map(v[0]+i*t.w,v[1]+j*t.h);k?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])});c.closePath()};
const onChart=(x,y)=>[cv.x+x*cv.s,cv.y+y*cv.s];
let drawn={key:'',cells:[]}; // what the drawing shows now
function drawChart(){
 if(!fit())return;const c=cc,t=geo(),{s,x,y,W,H,d,w,h}=cv,F=t.faces.length;
 // Usually only a few pieces changed since last time; then only those are drawn.
 const key=[s,x,y,W,H,d,p.tiling,p.nx,p.ny,p.once,mx,my,mr,p.own].join();
 const fresh=key!==drawn.key,diff=fresh?null:p.cells.flatMap((v,k)=>v===drawn.cells[k]?[]:k);
 if(diff&&!diff.length){marks();return}
 const part=diff&&p.once&&!mx&&!my&&!mr&&diff.length<p.cells.length/4?diff:null;drawn={key,cells:[...p.cells]};
 c.setTransform(d,0,0,d,0,0);if(!part){c.fillStyle=p.once?'#dddcd8':'#f7f5ef';c.fillRect(0,0,W,H)}
 const i0=p.once?0:Math.floor(-x/s/t.w)-1,i1=p.once?p.nx-1:Math.ceil((W-x)/s/t.w)+1,j0=p.once?0:Math.floor(-y/s/t.h)-1,j1=p.once?p.ny-1:Math.ceil((H-y)/s/t.h)+1;
 c.lineJoin='round';c.strokeStyle=free()?'#c4c0b6':'#f7f5ef';c.lineWidth=clamp(s*.045,Math.min(1,s*.06),3.5);
 const paths=new Map(); // one path per glaze keeps large grids quick
 const tw=t.w*s,th=t.h*s,outline=t.faces.map(f=>f.pts.map(v=>[x+v[0]*s,y+v[1]*s]));
 const add=(g,o,u,v)=>{let q=paths.get(g);if(!q)paths.set(g,q=new Path2D);q.moveTo(o[0][0]+u,o[0][1]+v);for(let k=1;k<o.length;k++)q.lineTo(o[k][0]+u,o[k][1]+v);q.closePath()};
 if(part)for(const k of part){const o=where(k);add(p.cells[k],outline[o.n],o.i*tw,o.j*th)}
 else for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const at=F*(mod(i,p.nx)+mod(j,p.ny)*p.nx);for(let n=0;n<F;n++)add(p.cells[at+n],outline[n],i*tw,j*th)}
 for(const[g,q]of paths){c.fillStyle=flat(g);c.fill(q)}for(const q of paths.values())c.stroke(q);
 // Neighbouring repeats are paled, so the joins can be checked.
 if(!p.once){c.fillStyle='#dddcd8c4';c.beginPath();c.rect(0,0,W,H);c.rect(x,y,w*s,h*s);c.fill('evenodd');
 c.strokeStyle='#1a1b1e';c.lineWidth=1.25;c.strokeRect(x,y,w*s,h*s)}
 const line=(a,b,e,f)=>{for(const[k,l]of[['#fff',4],['#1a1b1e',1.5]]){c.strokeStyle=k;c.lineWidth=l;c.setLineDash(l<2?[6,5]:[]);c.beginPath();c.moveTo(a,b);c.lineTo(e,f);c.stroke()}c.setLineDash([])};
 if(mx||mr)line(x+w*s/2,y,x+w*s/2,y+h*s);if(my||mr)line(x,y+h*s/2,x+w*s,y+h*s/2);
 marks()
}
const ring=(c,draw,a)=>{c.globalAlpha=a;for(const[k,l]of[['#141416',5],['#fff',2.2]]){c.strokeStyle=k;c.lineWidth=l;c.beginPath();draw();c.stroke()}c.globalAlpha=1};
let chartMarks=null;
function marks(){
 const k=keys?cursor:hover,list=k==null||k>=p.cells.length?[]:free()&&tool==='alike'?[k]:family(k),t=geo();
 // On the drawing: repaint is cheap, so marks live on a second canvas only for the wall.
 if(!chartMarks){chartMarks=document.createElement('canvas');chartMarks.style.pointerEvents='none';$('stage').append(chartMarks)}
 const e=chartMarks,W=cv.W,H=cv.H;if(e.width!==chart.width||e.height!==chart.height){e.width=chart.width;e.height=chart.height}
 const c=e.getContext('2d');c.setTransform(cv.d,0,0,cv.d,0,0);c.clearRect(0,0,W,H);c.lineJoin='round';
 for(const i of list){const o=where(i);ring(c,()=>trace(c,t.faces[o.n],o.i,o.j,onChart),i===k?1:.7);if(i===k&&tool!=='pick'&&!stroke){const q=onChart(...o.c);dot(c,q,clamp(cv.s*.13,3,9))}}
 if(!wall)return;
 const w=$('marks').getContext('2d'),r=dpr();w.setTransform(r,0,0,r,0,0);w.clearRect(0,0,cam.W,cam.H);w.lineJoin='round';
 if(!list.length||cam.moving||cam.dragging)return;
 const b=reach();
 for(const i of list){const o=where(i);if(p.once){ring(w,()=>trace(w,t.faces[o.n],o.i,o.j,project),i===k?1:.5);continue}for(let a=Math.floor((b[0]-o.c[0])/(t.w*p.nx));a<=(b[2]-o.c[0])/(t.w*p.nx)+1;a++)for(let u=Math.floor((b[1]-o.c[1])/(t.h*p.ny));u<=(b[3]-o.c[1])/(t.h*p.ny)+1;u++){
  const ci=o.i+a*p.nx,cj=o.j+u*p.ny,here=spot&&spot.n===o.n&&spot.i===ci&&spot.j===cj;
  ring(w,()=>trace(w,t.faces[o.n],ci,cj,project),here||!spot&&i===k?1:.32)}}
}
function dot(c,q,r){c.beginPath();c.arc(q[0],q[1],r,0,7);c.fillStyle=flat(pen);c.fill();c.strokeStyle='#fff';c.lineWidth=1.5;c.stroke()}

/* ---- wall ---- */
const tiles=$('tiles');let wall=null;
try{wall=Tiles.create(tiles)}catch(e){console.error(e)}
if(!wall)$('nogl').hidden=false;
const cam={W:0,H:0,zoom:1,pan:[0,0],tilt:0,flip:0,toTilt:0,toFlip:0,sun:[-3,-3.4],moving:false,dragging:false,far:0};
let view='front',drift=!calm.matches,quality=1,aim=null,lastTouch=performance.now();
const dpr=()=>Math.min(2,Math.max(1,devicePixelRatio))*quality;
const unit=()=>clamp(Math.sqrt(cam.W*cam.H)/9.2,40,104)*cam.zoom*(1+.12*Math.sin(cam.tilt)); // css px per star radius
const eye=()=>cam.H/unit()*(2.6-1.15*Math.min(1,cam.tilt/.85))+(cam.H<cam.W?0:1);
const matrix=()=>{const a=Math.cos(cam.tilt),b=Math.sin(cam.tilt),c=Math.cos(cam.flip),s=Math.sin(cam.flip);return[c,0,-s, s*b,a,c*b, s*a,-b,c*a]};
function project(x,y){const m=matrix(),u=x-cam.pan[0],v=y-cam.pan[1],E=eye(),k=E/(E-(m[2]*u+m[5]*v))*unit();return[cam.W/2+(m[0]*u+m[3]*v)*k,cam.H/2+(m[1]*u+m[4]*v)*k]}
function unproject(sx,sy){
 const m=matrix(),U=unit(),E=eye(),x=(sx-cam.W/2)/U,y=(sy-cam.H/2)/U,row=(a,b,c)=>[m[a],m[b],m[c]],T=(v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
 const o=T([0,0,E]),d=T([x,y,-E]),t=-o[2]/d[2];if(!(t>0))return null;return[o[0]+d[0]*t+cam.pan[0],o[1]+d[1]*t+cam.pan[1]]
}
function reach(){const c=[[0,0],[cam.W,0],[0,cam.H],[cam.W,cam.H]].map(q=>unproject(...q)||cam.pan),x=c.map(v=>v[0]),y=c.map(v=>v[1]);return[Math.max(Math.min(...x),cam.pan[0]-40)-2,Math.max(Math.min(...y),cam.pan[1]-40)-2,Math.min(Math.max(...x),cam.pan[0]+40)+2,Math.min(Math.max(...y),cam.pan[1]+40)+2]}
function shot(W,H,scale){ // everything the shader needs for a picture W x H, scale device px per css px
 const m=matrix(),vz=Math.abs(Math.cos(cam.tilt)),vy=Math.sin(cam.tilt),turn=Math.abs(Math.cos(cam.flip));
 return{width:W,height:H,ppu:unit()*scale,eye:eye(),turn:new Float32Array(m),pan:cam.pan,sun:[cam.sun[0],cam.sun[1]-9*vy/vz],squeeze:vz,fade:1-clamp((turn-.12)/.5,0,1)}
}
function size(){
 cam.W=tiles.clientWidth;cam.H=tiles.clientHeight;const m=$('marks'),r=dpr();
 if(m.width!==Math.round(cam.W*r)||m.height!==Math.round(cam.H*r)){m.width=Math.round(cam.W*r);m.height=Math.round(cam.H*r)}
}
let frame=0,last=0,slow=0,still=0;
function wake(){if(!frame&&wall)frame=requestAnimationFrame(tick)}
function tick(now){
 frame=0;const dt=Math.min(.05,(now-last)/1000||.016),gap=now-last;last=now;
 if(!cam.W||!cam.H)return;
 // Let the picture lose a little sharpness before it loses smoothness.
 if(gap>24&&gap<90)slow++;else if(gap<=24)slow=Math.max(0,slow-.5);
 if(slow>24&&quality>.55){quality*=.82;slow=0;size()}
 flow(now);
 const ease=(k,to,rate)=>{const d=to-cam[k];if(Math.abs(d)<.003||calm.matches){cam[k]=to;return false}cam[k]+=d*(1-Math.exp(-dt*rate));return true};
 const a=ease('tilt',cam.toTilt,7),b=ease('flip',cam.toFlip,8),was=cam.moving;cam.moving=a||b;
 // The windows follow the pointer from a little above it; left alone they drift.
 const s=now/1000,fresh=now-lastTouch<9e4,k=1+9/eye();
 const to=aim?[aim[0]*k*.7-2.3,aim[1]*k*.7-3]:drift&&fresh?[-1.4+4.2*Math.cos(s*.21),-1.6+3.4*Math.sin(s*.27)]:null;
 let slide=false;
 if(to&&!calm.matches){const q=1-Math.exp(-dt*(aim?3.2:1.1)),x=(to[0]-cam.sun[0])*q,y=(to[1]-cam.sun[1])*q;cam.sun[0]+=x;cam.sun[1]+=y;slide=Math.abs(x)+Math.abs(y)>4e-4}
 const r=dpr();wall.draw(shot(Math.round(cam.W*r),Math.round(cam.H*r),r),p);
 if(cam.moving||was)marks();
 if(pouring||cam.moving||slide||drift&&fresh)wake()
}
/* A panel is shown whole; a repeat fills the wall. */
function whole(){const e=extent();return Math.min(4,Math.min(cam.W/(e.w+.9),cam.H/(e.h+.9))*cam.zoom/unit())}
const least=()=>p.once?Math.min(.5,whole()*.7):free()?.2:.5;
function home(){const t=geo(),e=extent();cam.zoom=1;cam.pan=p.once?[e.x+e.w/2,e.h/2]:free()?[t.w*p.nx/2,t.h*p.ny/2]:[t.w/2,t.h/2];if(p.once&&cam.W)cam.zoom=whole();zoomed();wake()}
function zoomed(){$('scale').textContent=Math.round(cam.zoom*100)+'%';$('minus').disabled=cam.zoom<=least()+1e-6;$('plus').disabled=cam.zoom>=4}
function zoomTo(z,at){z=clamp(z,least(),4);const q=at&&unproject(...at);cam.zoom=z;if(q){const n=unproject(...at);if(n){cam.pan[0]+=q[0]-n[0];cam.pan[1]+=q[1]-n[1]}}zoomed();marks();wake()}
on('plus',()=>zoomTo(cam.zoom<.49?Math.min(.5,cam.zoom*1.3):Math.floor(cam.zoom*4+1.01)/4));on('minus',()=>zoomTo(cam.zoom<=.51?cam.zoom/1.3:Math.max(.5,Math.ceil(cam.zoom*4-1.01)/4)));on('scale',()=>{home();marks()});
function setView(v){view=v;for(const k of['front','angle','back'])toggle(k,k===v);cam.toTilt=v==='angle'?.86:0;cam.toFlip=v==='back'?Math.PI:0;hover=spot=null;lastTouch=performance.now();wake()}
for(const k of['front','angle','back'])on(k,()=>setView(k));
on('light',()=>{toggle('light',drift=!drift);lastTouch=performance.now();wake()});
on('full',()=>{const f=document.body.classList.toggle('only');toggle('full',f)});

/* ---- pointer: one finger or the mouse glazes, two fingers, the wheel or Space move ---- */
let space=false;
function board(el,find,isWall){
 const down=new Map();let grab=null,wait=null,trail=null;
 const pos=e=>{const r=el.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
 const point=q=>{const o=find(q);spot=isWall?o:null;const k=o?index(o):null;keys=false;if(k!==hover||isWall)hover=k;marks();return k};
 const move=(a,b)=>{const u=unproject(...a),v=unproject(...b);if(u&&v){cam.pan[0]+=u[0]-v[0];cam.pan[1]+=u[1]-v[1]}};
 const pinch=()=>{const[a,b]=[...down.values()];return{c:[(a[0]+b[0])/2,(a[1]+b[1])/2],d:Math.hypot(a[0]-b[0],a[1]-b[1])}};
 const end=()=>{if(!stroke)return;const s=stroke;stroke=null;commit(s);marks()};
 el.addEventListener('pointerdown',e=>{
  close();const q=pos(e);down.set(e.pointerId,q);try{el.setPointerCapture(e.pointerId)}catch{}lastTouch=performance.now();
  if(isWall&&down.size===2){clearTimeout(wait);wait=null;if(stroke){const old=[...p.cells];p=JSON.parse(stroke);stroke=null;changed(old);drawChart()}grab=pinch();cam.dragging=true;marks();return}
  if(down.size>1)return;
  if(isWall&&(space||e.button===1)){grab={c:q,d:0};cam.dragging=true;el.style.cursor='grabbing';marks();e.preventDefault();return}
  if(e.button)return;
  const go=()=>{wait=null;stroke=snap();trail=q;touch(point(q))};
  if(isWall&&e.pointerType==='touch')wait=setTimeout(go,70);else go(); // room for a second finger to land
  if(e.pointerType==='touch'&&wait)el.pending=go;
 });
 el.addEventListener('pointermove',e=>{
  const q=pos(e);lastTouch=performance.now();
  if(isWall&&(e.pointerType==='mouse'||down.size===1)){const u=unproject(...q);aim=u?[clamp(u[0]-cam.pan[0],-9,9),clamp(u[1]-cam.pan[1],-9,9)]:null;wake()}
  if(down.has(e.pointerId))down.set(e.pointerId,q);
  if(grab){const g=down.size>1?pinch():{c:q,d:0};move(grab.c,g.c);if(g.d&&grab.d)zoomTo(cam.zoom*g.d/grab.d,g.c);grab=g;wake();return}
  const was=hover,k=point(q);if(!stroke||!down.has(e.pointerId))return;
  // A quick hand skips pieces between two events, so walk the line it drew.
  const a=trail??q,n=clamp(Math.ceil(Math.hypot(q[0]-a[0],q[1]-a[1])/((isWall?unit():cv.s)*.25)),1,400),ks=[];let last=was;trail=q;
  for(let i=1;i<=n;i++){const o=find([a[0]+(q[0]-a[0])*i/n,a[1]+(q[1]-a[1])*i/n]);if(!o)continue;const u=index(o);if(u!==last)ks.push(last=u)}
  if(ks.length&&!(tool==='alike'&&free()))touch(...ks)
 });
 const up=e=>{if(wait&&down.size===1){clearTimeout(wait);if(e.type==='pointerup')el.pending()}down.delete(e.pointerId);if(grab){if(!down.size){grab=null;cam.dragging=false;el.style.cursor=''}else grab=pinchOr();marks();return}end();if(e.pointerType==='touch'){hover=spot=null;aim=null;marks()}};
 const pinchOr=()=>down.size>1?pinch():{c:[...down.values()][0],d:0};
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
 el.addEventListener('pointerleave',()=>{if(down.size)return;hover=spot=null;if(isWall)aim=null;marks();wake()});
 if(isWall)el.addEventListener('wheel',e=>{e.preventDefault();lastTouch=performance.now();const q=pos(e);if(e.ctrlKey||e.metaKey)zoomTo(cam.zoom*Math.exp(-e.deltaY*.008),q);else{const k=e.deltaMode?18:1;move([cam.W/2,cam.H/2],[cam.W/2-e.deltaX*k,cam.H/2-e.deltaY*k]);point(q);wake()}},{passive:false});
}
const inRepeat=(x,y)=>x>=0&&y>=0&&x<cv.w&&y<cv.h;
board(chart,q=>{const x=(q[0]-cv.x)/cv.s,y=(q[1]-cv.y)/cv.s;if(!p.once&&!inRepeat(x,y))return null;return at(x,y)},false);
board(tiles,q=>{if(Math.abs(Math.cos(cam.flip))<.3)return null;const u=unproject(...q);return u&&at(...u)},true);
function at(x,y){const t=geo(),o=Geometry.locate(t,x,y);if(!o)return null;const i=Math.floor(x/t.w)+o.i,j=Math.floor(y/t.h)+o.j;return p.once&&(i<0||j<0||i>=p.nx||j>=p.ny)?null:{n:o.n,i,j}}

/* ---- keyboard ---- */
function walk(dx,dy){
 const t=geo();if(cursor==null||cursor>=p.cells.length){cursor=hover??Math.floor(p.cells.length/2)}
 else{const a=where(cursor).c;let best=null,score=1e9;p.cells.forEach((_,i)=>{if(i===cursor)return;const c=where(i).c,x=c[0]-a[0],y=c[1]-a[1],f=x*dx+y*dy,s=Math.abs(x*dy)+Math.abs(y*dx);if(f<.05)return;const v=f+s*2.2;if(v<score){score=v;best=i}});if(best!=null)cursor=best}
 keys=true;spot=null;marks()
}
chart.addEventListener('focus',()=>{if(chart.matches(':focus-visible')){keys=true;cursor??=0;marks()}});chart.addEventListener('blur',()=>{keys=false;marks()});
chart.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();walk(...d)}if((e.key===' '||e.key==='Enter')&&cursor!=null){e.preventDefault();e.stopPropagation();const s=snap();keys=true;touch(cursor);commit(s)}});
tiles.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();cam.pan[0]+=d[0]*.6*(view==='back'?-1:1);cam.pan[1]+=d[1]*.6;marks();wake()}});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){close();return}if($('modal').open||e.target.matches('input,textarea'))return;
 const k=e.key.toLowerCase();
 if(e.metaKey||e.ctrlKey){if(k==='z'){e.preventDefault();e.shiftKey?step(redo,undo):step(undo,redo)}else if(k==='y'){e.preventDefault();step(redo,undo)}else if(k==='s'){e.preventDefault();$('save').click()}return}
 if(e.altKey)return;
 if(k===' '&&!e.target.matches('button')){space=true;tiles.style.cursor='grab';e.preventDefault();return}
 const map={b:'brush',a:'alike',i:'pick',x:'mx',y:'my',r:'mr',l:'light','+':'plus','=':'plus','-':'minus'};
 if(map[k])$(map[k]).click();else if(k==='v')setView(view==='angle'?'front':'angle');else if(k==='t')setView(view==='back'?'front':'back');
 else if(/^[0-9]$/.test(k)){const n=k==='0'?9:+k-1;choose(n)}
});
addEventListener('keyup',e=>{if(e.key===' '){space=false;tiles.style.cursor=''}});addEventListener('blur',()=>{space=false;tiles.style.cursor=''});

/* ---- pictures of tiles for the tray and the pattern book ---- */
let still2;const stillCanvas=document.createElement('canvas');
function still_(){return still2??=(()=>{try{return Tiles.create(stillCanvas,{keep:true})}catch{return null}})()}
function picture(el,q,w,h,units,extra={}){
 const s=still_(),W=Math.round(w*2),H=Math.round(h*2);el.width=W;el.height=H;const c=el.getContext('2d');if(!s){c.fillStyle=flat(q.cells[0],q);c.fillRect(0,0,W,H);return}
 const t=Geometry.get(q.tiling);if(q.once){const e=extent(q);units=Math.max(e.h,e.w*h/w)*1.08;extra={pan:[e.x+e.w/2,e.h/2],...extra}}
 s.glaze(q);s.draw({width:W,height:H,ppu:H/units,eye:units*2.6,turn:new Float32Array([1,0,0,0,1,0,0,0,1]),pan:[t.w/2,t.h/2],sun:[-3.6,-4.8],...extra},q);c.drawImage(stillCanvas,0,0)
}
const tray=$('tray'),chipPattern=i=>({tiling:'cross',nx:1,ny:1,cells:[i,i],joint:.03,gloss:.9,hand:.3,grout:GROUTS[0][1]});
const chip=(name,i,own)=>{const b=document.createElement('button'),c=document.createElement('canvas');b.type='button';b.setAttribute('role','radio');b.title=name+(i<10?' ('+(i+1)%10+')':'');b.append(c,name);b.onclick=()=>choose(i);tray.append(b);
 const star=Geometry.get('cross').faces.findIndex(f=>f.pts.length===16&&Math.abs(f.c[0]-1)<.01);picture(c,{...chipPattern(i),...(own&&{own})},46,46,2.06,{solo:star+1,pan:[i*2+1,1],sun:[-2.9,-3.6]})};
GLAZES.forEach((g,i)=>chip(g.name,i));
let trayOwn='';
function tray_(){ // glazes that came with an image follow the twelve
 const s=(p.own??[]).join();if(s===trayOwn)return;trayOwn=s;while(tray.children.length>GLAZES.length)tray.lastChild.remove();
 (p.own??[]).forEach((_,i)=>chip('Colour '+(i+1),GLAZES.length+i,p.own));choose(Math.min(pen,glazes()-1))
}
tray.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1,ArrowDown:1,ArrowUp:-1}[e.key];if(d){e.preventDefault();choose(mod(pen+d,glazes()));tray.children[pen].focus()}});

/* ---- popovers ---- */
const pop=$('pop');let anchor=null;
let waiting=null; // an image being redrawn: finish it before the panel closes
function close(){if(pop.hidden)return;waiting?.();pop.hidden=true;pop.replaceChildren();anchor?.setAttribute('aria-expanded','false');anchor=null;if(editing!==null){const s=editing;editing=null;commit(s)}}
let editing=null;
function open(id,kind,fill){
 const b=$(id);if(anchor===b){close();return}close();anchor=b;b.setAttribute('aria-expanded','true');pop.className='pop '+kind;pop.setAttribute('role',kind==='menu'?'menu':'dialog');pop.setAttribute('aria-label',b.title||b.textContent.trim());pop.hidden=false;fill(pop);
 const r=b.getBoundingClientRect(),w=pop.offsetWidth,h=pop.offsetHeight;pop.style.left=clamp(r.left,8,innerWidth-w-8)+'px';pop.style.top=(r.bottom+h+14<innerHeight?r.bottom+6:clamp(r.top-h-6,8,innerHeight-h-8))+'px';
 pop.querySelector('[aria-pressed=true],button,input')?.focus({preventScroll:true})
}
document.addEventListener('pointerdown',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!anchor?.contains(e.target))close()});
const el=(tag,o={},...kids)=>{const e=Object.assign(document.createElement(tag),o);e.append(...kids);return e};
const menu=items=>host=>items.forEach(([label,f])=>host.append(el('button',{type:'button',className:'item',textContent:label,onclick:()=>{close();f()}})));

const alikePattern=(a,b)=>a.tiling===b.tiling&&a.nx===b.nx&&a.ny===b.ny&&!a.once===!b.once&&(a.own??[]).join()===(b.own??[]).join()&&a.cells.join()===b.cells.join();
/* Before another pattern takes its place, put an edited one on your own shelf. */
function keep(){if(p.cells.every(v=>v===p.cells[0])||[...PATTERNS.map(expand),...mine].some(a=>alikePattern(a,p)))return;mine=[JSON.parse(snap()),...mine].slice(0,9);while(mine.length)try{localStorage.setItem(MINE,JSON.stringify(mine));break}catch{mine.pop()}}
on('patterns',()=>open('patterns','',host=>{
 const all=[...BLANKS.map(expand),...PATTERNS.map(expand),...mine],shelf=(title,list)=>{if(!list.length)return;const b=el('div',{className:'book'});host.append(el('h3',{textContent:title}),b);return b},A=BLANKS.length,B=A+PATTERNS.length;
 const books=[shelf('Draw your own',BLANKS),shelf('Ready patterns',PATTERNS),shelf('Yours',mine)];
 all.forEach((q,i)=>{const c=el('canvas'),b=el('button',{type:'button',onclick:()=>{
   keep();close();swap(JSON.parse(JSON.stringify(q)),snap());home()}},c,q.name);b.setAttribute('aria-pressed',alikePattern(q,p));books[i<A?0:i<B?1:2].append(b);picture(c,q,158,118,q.nx>4?q.nx*Geometry.get(q.tiling).w*.8:Geometry.get(q.tiling).w<4?5.6:7.6)})
}));
on('files',()=>open('files','menu',menu([['New square grid',()=>sheet(0)],['New triangle grid',()=>sheet(1)],['Import image…',()=>$('photo').click()],['Clear all pieces',blank],['Open pattern…',()=>$('file').click()],['Save pattern',()=>$('save').click()],['Start this pattern again',again]])));
on('export',()=>open('export','menu',menu([...(p.once?[['Whole panel as picture (PNG)',()=>panelPicture()]]:[]),['Wall as you see it (PNG)',()=>wallPicture()],[(p.once?'Panel':'Repeat')+' as drawing (SVG)',()=>download(new Blob([svg()],{type:'image/svg+xml'}),slug()+'.svg')]])));
function sheet(i){keep();swap(expand(BLANKS[i]),snap());home()}
function blank(){const s=snap();const q=JSON.parse(s);q.cells=q.cells.map(()=>0);swap(q,s)}
function again(){const s=snap(),o=PATTERNS.find(q=>q.name===p.name)??PATTERNS.find(q=>q.tiling===p.tiling);swap(expand(o),s);home()}
const slider=(label,o,say,f)=>{const out=el('output',{textContent:say(o.value)}),i=el('input',{type:'range',...o});i.min=o.min;i.max=o.max;i.step=o.step??1;i.value=o.value;i.oninput=()=>{out.textContent=say(+i.value);f(+i.value)};return el('label',{},label,out,i)};
const check=(label,on,f)=>{const i=el('input',{type:'checkbox',checked:on});i.onchange=()=>f(i.checked);return el('label',{className:'check'},i,label)};
on('repeat',()=>open('repeat','',host=>{
 const box=el('div',{className:'form'});host.append(box);
 if(free()){
  const base=JSON.parse(editing=snap()),F=geo().faces.length,tri=p.tiling==='triangles';
  const resize=(nx,ny)=>{const q={...p,nx,ny,cells:[]};for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)for(let n=0;n<F;n++)q.cells.push(i<base.nx&&j<base.ny?base.cells[n+F*(i+j*base.nx)]:0);p=q;hover=cursor=null;changed(null);home();commit()};
  box.append(slider(tri?'Triangles across':'Tiles across',{min:4,max:128,value:p.nx},v=>v,v=>resize(v,p.ny)),slider(tri?'Rows':'Tiles down',{min:tri?4:4,max:tri?160:128,step:tri?2:1,value:tri?p.ny*2:p.ny},v=>v,v=>resize(p.nx,tri?v/2:v)),
   check('Repeat across the wall',!p.once,v=>{const q={...p};if(v)delete q.once;else q.once=true;p=q;hover=cursor=null;changed(null);home();commit()}));
  return
 }
 for(const[k,label]of[['nx','Cells across'],['ny','Cells down']]){const b=el('b',{textContent:p[k]}),mk=d=>{const x=el('button',{type:'button',className:'ico',innerHTML:icon(d>0?'plus':'minus'),onclick:()=>{const v=clamp(p[k]+d,1,4);if(v===p[k])return;const s=snap(),o=p,F=geo().faces.length,q={...p,[k]:v,cells:[]};
   for(let j=0;j<q.ny;j++)for(let i=0;i<q.nx;i++)for(let n=0;n<F;n++)q.cells.push(o.cells[n+F*(i%o.nx+(j%o.ny)*o.nx)]);swap(q,s);b.textContent=v}});x.setAttribute('aria-label',(d>0?'More ':'Fewer ')+label.toLowerCase());return x};
  box.append(el('div',{className:'step'},el('span',{textContent:label}),mk(-1),b,mk(1)))}
 box.append(el('p',{className:'note',style:'white-space:normal;padding:0',textContent:'More cells give you more pieces to colour before the pattern repeats.'}))
}));
on('count',()=>open('count','',host=>{
 const t=geo(),F=t.faces.length,by=new Map();p.cells.forEach((g,i)=>{const r=t.faces[i%F].role,k=r+','+g;by.set(k,(by.get(k)||0)+1)});
 const box=el('div',{className:'cuts'});host.append(box);
 [...by].map(([k,n])=>[...k.split(',').map(Number),n]).sort((a,b)=>a[0]-b[0]||b[2]-a[2]).forEach(([r,g,n])=>{const f=t.faces.find(f=>f.role===r),m=Math.max(...f.pts.map(v=>Math.hypot(v[0]-f.c[0],v[1]-f.c[1]))),d=f.pts.map(v=>((v[0]-f.c[0])/m*14).toFixed(1)+' '+((v[1]-f.c[1])/m*14).toFixed(1)).join('L');
  const row=el('div');row.innerHTML='<svg viewBox="-15 -15 30 30" aria-hidden="true"><path d="M'+d+'Z" fill="'+flat(g)+'"'+(g===0?' style="stroke:#0004;stroke-width:1"':'')+'/></svg><span>'+called(g)+'</span><b class="num">'+n+'</b>';box.append(row)});
 const area=t.w*t.h*p.nx*p.ny*(MM/1000)**2;box.append(el('p',{textContent:(p.once?'For the panel':'For one repeat')+'. About '+Math.round(p.cells.length/area/10)*10+' pieces per square metre, with '+(free()?'pieces '+Math.round(t.w*MM)+' mm wide.':'a star '+MM*2+' mm wide.')}))
}));
on('making',()=>open('making','',host=>{
 editing=snap();const box=el('div',{className:'form'});host.append(box);
 for(const[k,label,a,b,say]of[['joint','Joint',.02,.2,v=>(v*MM).toFixed(1)+' mm'],['gloss','Shine',0,1,v=>Math.round(v*100)+'%'],['hand','Hand cutting',0,1,v=>Math.round(v*100)+'%']]){
  const o=el('output',{textContent:say(p[k])}),i=el('input',{type:'range',id:'f-'+k,min:a,max:b,step:.005,value:p[k]});i.oninput=()=>{p[k]=+i.value;o.textContent=say(p[k]);wake()};box.append(el('label',{},label,o,i))}
 const row=el('div',{className:'grouts',role:'group'});row.setAttribute('aria-label','Colour of the joints');GROUTS.forEach(([n,c])=>{const b=el('button',{type:'button',title:n,style:'background:'+c,onclick:()=>{p.grout=c;[...row.children].forEach(x=>x.setAttribute('aria-pressed',x===b));wake()}});b.setAttribute('aria-label',n);b.setAttribute('aria-pressed',p.grout===c);row.append(b)});box.append(row)
}));

/* ---- names, files, pictures ---- */
const modal=$('modal');$('cancel').onclick=()=>modal.close();
function ask(title,body,label,f){modal.querySelector('h2').textContent=title;$('fields').replaceChildren(body);$('apply').textContent=label;$('cancel').hidden=!f;modal.querySelector('form').onsubmit=e=>{e.preventDefault();if(!f||f()!==false)modal.close()};modal.showModal()}
on('name',()=>{const i=el('input',{id:'newname',maxLength:60,value:p.name,required:true});i.setAttribute('aria-label','Name');ask('Rename pattern',i,'Rename',()=>{const s=snap();if(!i.value.trim())return false;p.name=i.value.trim();commit(s)});i.select()});
let timer;function say(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2600)}
const slug=()=>p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'zellij';
const hosted=()=>typeof window.claude?.use==='function';let saver;document.body.classList.toggle('hosted',hosted());if(hosted())window.claude.use('downloads').then(d=>saver=d,()=>{});
async function download(blob,name,other){
 if(!hosted()){const a=el('a',{href:URL.createObjectURL(blob),download:name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return}
 if(saver)try{await saver.save({filename:name,data:blob});return}catch(e){if(/declin|cancel|denied|abort/i.test((e?.code||'')+(e?.name||'')+(e?.message||'')))return}
 if(blob.type.startsWith('image/png')){const i=el('img',{src:URL.createObjectURL(blob),alt:'Tiled wall'});ask('Right-click or press and hold to save',i,'Done');return}
 const a=el('textarea',{id:'copytext',readOnly:true,value:await blob.text()});ask('Copy this and keep it in a file',a,'Copy',()=>{a.select();navigator.clipboard?.writeText(a.value).then(()=>say('Copied'),()=>{})})
}
on('save',()=>{download(new Blob([snap()],{type:'application/json'}),slug()+'.zellij.json')});
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)load(f)};
async function load(f){if(f.type.startsWith('image/')||/\.(heic|heif|avif|webp|svg|bmp)$/i.test(f.name)){bring(f);return}try{if(f.size>1e6)throw 0;const q=read(await f.text());swap(q,snap());home();say('Opened '+q.name)}catch{say('That file is not a zellij pattern')}}
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer.files[0])load(e.dataTransfer.files[0])});

/* ---- a picture becomes tiles ---- */
let picked=null; // the last image and how it was turned into tiles
$('photo').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)bring(f)};
addEventListener('paste',e=>{const f=[...e.clipboardData?.files??[]].find(f=>f.type.startsWith('image/'));if(f&&!$('modal').open){e.preventDefault();bring(f)}});
on('import',()=>picked&&picked.made===p.cells.join()?settings():$('photo').click());
async function bring(f){
 let src;try{src=await Mosaic.open(f)}catch{say('This browser cannot open that image');return}
 close();keep();const was=snap();
 const o={tiling:p.tiling==='triangles'?'triangles':'grid',nx:src.small?clamp(src.w,8,128):48,own:false,count:10,blend:src.small?0:.6,contrast:0};
 picked={src,o,name:(f.name||'Image').replace(/\.[^.]+$/,'').trim().slice(0,60)||'Image',made:''};turn();settings(was)
}
function turn(){
 const{src,o,name}=picked,m=Mosaic.make(src,o,FLAT);
 p={name,tiling:o.tiling,nx:o.nx,ny:m.ny,cells:m.cells,joint:p.joint>.08?.05:p.joint,gloss:p.gloss,hand:p.hand,grout:p.grout,...(m.own&&{own:m.own}),once:true};
 picked.made=p.cells.join();hover=cursor=null;changed(null);home();commit()
}
function settings(was=snap()){open('import','',host=>{
 editing=was;const o=picked.o,box=el('div',{className:'form'});host.append(box);
 const redo_=()=>{if(waiting)return;const t=setTimeout(()=>waiting?.(),12);waiting=()=>{clearTimeout(t);waiting=null;turn()}};
 const pair=(label,list,get,set)=>{const s=el('div',{className:'seg',role:'group'});s.setAttribute('aria-label',label);list.forEach(([v,t])=>{const b=el('button',{type:'button',textContent:t,onclick:()=>{set(v);[...s.children].forEach(x=>x.setAttribute('aria-pressed',x===b));redo_()}});b.setAttribute('aria-pressed',get()===v);s.append(b)});return s};
 const count=slider('Number of colours',{min:3,max:OWN_MAX,value:o.count},v=>v,v=>{o.count=v;redo_()});count.hidden=!o.own;
 box.append(pair('Shape of the tiles',[['grid','Squares'],['triangles','Triangles']],()=>o.tiling,v=>o.tiling=v),
  slider('Tiles across',{min:8,max:128,value:o.nx},v=>v,v=>{o.nx=v;redo_()}),
  pair('Colours',[[false,'Zellij glazes'],[true,'Image colours']],()=>o.own,v=>{o.own=v;count.hidden=!v}),count,
  slider('Blend',{min:0,max:1,step:.05,value:o.blend},v=>Math.round(v*100)+'%',v=>{o.blend=v;redo_()}),
  slider('Contrast',{min:-1,max:1,step:.05,value:o.contrast},v=>(v>0?'+':'')+Math.round(v*100),v=>{o.contrast=v;redo_()}),
  el('button',{type:'button',className:'btn',textContent:'Choose another image',onclick:()=>{close();$('photo').click()}}))
})}
/* The whole panel, face on, whatever the view shows. */
function panelPicture(){const s=still_();if(!s)return say('This browser cannot draw the wall');const e=extent(),w=e.w+.8,h=e.h+.8,k=3200/Math.max(w,h);s.glaze(p);s.draw({width:Math.round(w*k),height:Math.round(h*k),ppu:k,eye:h*2.6,turn:new Float32Array([1,0,0,0,1,0,0,0,1]),pan:[e.x+e.w/2,e.h/2],sun:[-3,-3.4]},p);say('Making the picture…');stillCanvas.toBlob(b=>download(b,slug()+'-panel.png'),'image/png')}
function wallPicture(){const s=still_();if(!s)return say('This browser cannot draw the wall');const k=Math.min(3000/Math.max(cam.W,cam.H),4);s.glaze(p);s.draw(shot(Math.round(cam.W*k),Math.round(cam.H*k),k),p);say('Making the picture…');stillCanvas.toBlob(b=>download(b,slug()+'.png'),'image/png')}
function svg(){const t=geo(),F=t.faces.length,e=p.once?extent():{x:0,w:t.w*p.nx},w=e.w*MM,h=t.h*p.ny*MM,f=v=>+v.toFixed(3);let o='<svg xmlns="http://www.w3.org/2000/svg" width="'+f(w)+'mm" height="'+f(h)+'mm" viewBox="'+f(e.x*MM)+' 0 '+f(w)+' '+f(h)+'">\n<g stroke="'+p.grout+'" stroke-width="'+f(p.joint*MM)+'" stroke-linejoin="round">\n';
 const R=p.once?0:1;for(let j=-R;j<p.ny+R;j++)for(let i=-R;i<p.nx+R;i++)t.faces.forEach((g,n)=>{const q=g.pts.map(v=>[f((v[0]+i*t.w)*MM),f((v[1]+j*t.h)*MM)]);if(p.once||q.some(v=>v[0]>.01&&v[1]>.01&&v[0]<w-.01&&v[1]<h-.01))o+='<path fill="'+flat(p.cells[index({n,i,j})])+'" d="M'+q.map(v=>v.join(' ')).join('L')+'Z"/>\n'});return o+'</g>\n</svg>\n'}

/* ---- start ---- */
if(wall)wall.onrestore=()=>{changed(null)};
const watch=new ResizeObserver(()=>{quality=1;size();drawChart();wake()});watch.observe($('wall'));watch.observe($('stage'));
toggle('light',drift);size();changed(null);home();choose(pen);commit();
window.claude?.hot?.snapshot?.(()=>({pattern:snap()}));
window.claude?.hot?.ready?.(d=>{if(d?.pattern&&d.pattern!==snap())try{swap(read(d.pattern))}catch{}});
}
