'use strict';
/* A picture -> pieces of a free grid.
   Each piece takes the average colour of the part of the picture it covers, then the nearest glaze, compared in OKLab
   so that "nearest" is what the eye would pick. */
const Mosaic=(()=>{
const TO=Float32Array.from({length:256},(_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});
const lab=(r,g,b)=>{const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 return[.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]};
const hexOf=([L,a,b])=>{const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
 return'#'+[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s].map(v=>{v=Math.min(1,Math.max(0,v));return Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)).toString(16).padStart(2,'0')}).join('')};
const labOf=css=>{const c=css[0]==='#'?[1,3,5].map(i=>parseInt(css.slice(i,i+2),16)):css.match(/\d+/g).map(Number);return lab(TO[c[0]],TO[c[1]],TO[c[2]])};

/* The part of the plane a panel covers. Rows of triangles start half a piece further out. */
const extent=(id,nx,ny)=>{const t=Geometry.get(id),o=id==='triangles'?.5:0;return{x:-o,y:0,w:t.w*nx+o,h:t.h*ny}};
const rows=(id,nx,ratio)=>{const t=Geometry.get(id),w=extent(id,nx,1).w;return Math.min(128,Math.max(1,Math.round(w*ratio/t.h)))};

function open(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),i=new Image;
 i.onload=()=>{const w=i.naturalWidth||512,h=i.naturalHeight||512,k=Math.min(1,1600/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);ok({canvas:c,ratio:c.height/c.width,small:w<=128&&h<=128,w})};
 i.onerror=()=>{URL.revokeObjectURL(u);no(Error('not an image'))};i.src=u})}

/* Average colour under every piece, as OKLab. Clear parts of the picture count as white. */
const spots={};
function sample(src,id,nx,ny){
 const t=Geometry.get(id),F=t.faces.length,e=extent(id,nx,ny),k=8/Math.min(t.w,t.h/(F>1?2:1)),W=Math.max(1,Math.round(e.w*k)),H=Math.max(1,Math.round(e.h*k));
 let from=src.canvas;while(from.width>W*2&&from.height>H*2){const c=document.createElement('canvas');c.width=from.width>>1;c.height=from.height>>1;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(from,0,0,c.width,c.height);from=c}
 const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=!src.small;x.imageSmoothingQuality='high';x.fillStyle='#fff';x.fillRect(0,0,W,H);x.drawImage(from,0,0,W,H);
 const d=x.getImageData(0,0,W,H).data,at=spots[id]??=t.faces.map(f=>{const o=[],xs=f.pts.map(v=>v[0]),ys=f.pts.map(v=>v[1]),a=Math.min(...xs),b=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);for(let j=0;j<8;j++)for(let i=0;i<8;i++){const u=a+(b-a)*(i+.5)/8,v=y0+(y1-y0)*(j+.5)/8;if(Geometry.inside(f.pts,u,v))o.push(u,v)}return o});
 const out=[];
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)for(const s of at){let r=0,g=0,b=0;const n=s.length/2;
  for(let q=0;q<s.length;q+=2){const px=Math.min(W-1,Math.max(0,((s[q]+i*t.w-e.x)*k)|0)),py=Math.min(H-1,Math.max(0,((s[q+1]+j*t.h)*k)|0)),o=(py*W+px)*4;r+=TO[d[o]];g+=TO[d[o+1]];b+=TO[d[o+2]]}
  out.push(lab(r/n,g/n,b/n))}
 return out
}
const far=(a,b)=>{const x=a[0]-b[0],y=a[1]-b[1],z=a[2]-b[2];return x*x+y*y+z*z};
/* grey > 0 holds back glazes that are more vivid than the picture, so greys do not turn blue. */
const nearest=(v,set,flat,grey=0)=>{let best=0,d=1e9;const c=grey&&Math.hypot(v[1],v[2]);for(let i=0;i<set.length;i++){const x=v[0]-set[i][0],y=v[1]-set[i][1],z=v[2]-set[i][2],e=grey?Math.max(0,Math.hypot(set[i][1],set[i][2])-c):0,k=flat*x*x+y*y+z*z+grey*e*e;if(k<d){d=k;best=i}}return best};
/* The few colours that say most about the picture: k-means, started from colours far apart. */
function choose(all,n){
 const few=all.length>6000?all.filter((_,i)=>i%Math.ceil(all.length/6000)===0):all,mean=[0,1,2].map(k=>few.reduce((s,v)=>s+v[k],0)/few.length),set=[few.reduce((a,b)=>far(b,mean)<far(a,mean)?b:a)];
 const gap=few.map(v=>far(v,set[0]));
 while(set.length<n){let b=0;gap.forEach((d,i)=>{if(d>gap[b])b=i});if(gap[b]<4e-4)break;set.push(few[b]);few.forEach((v,i)=>gap[i]=Math.min(gap[i],far(v,few[b])))}
 let c=set.map(v=>[...v]);
 for(let r=0;r<12;r++){const s=c.map(()=>[0,0,0,0]);for(const v of few){const q=s[nearest(v,c,1)];q[0]+=v[0];q[1]+=v[1];q[2]+=v[2];q[3]++}c=c.map((v,i)=>s[i][3]?[s[i][0]/s[i][3],s[i][1]/s[i][3],s[i][2]/s[i][3]]:v)}
 return c
}
/* o: tiling, nx, own (glazes taken from the picture) or not, count, blend 0..1, contrast -1..1. flats: what the fixed glazes look like. */
function make(src,o,flats){
 const ny=rows(o.tiling,o.nx,src.ratio),t=Geometry.get(o.tiling),F=t.faces.length,all=sample(src,o.tiling,o.nx,ny);
 if(!o.own){ // open the picture up to the full range of the glazes, never by much
  const l=all.map(v=>v[0]).sort((a,b)=>a-b),lo=l[l.length*.01|0],hi=l[l.length*.99|0];
  if(hi-lo>.15){const k=Math.min(1.15,.76/(hi-lo)),m=(lo+hi)/2,to=m+(.56-m)*Math.min(1,k-1)*1.2;if(k>1)for(const v of all)v[0]=to+(v[0]-m)*k}
 }
 const c=2**(o.contrast*1.2);if(c!==1){const m=all.reduce((s,v)=>s+v[0],0)/all.length;for(const v of all){v[0]=m+(v[0]-m)*c;v[1]*=c**.6;v[2]*=c**.6}}
 for(const v of all)v[0]=Math.min(1,Math.max(0,v[0]));
 const set=o.own?choose(all,o.count):flats.map(labOf),cells=new Array(all.length),base=o.own?flats.length:0;
 // Blending hands the error of each piece on to the pieces after it, so two glazes side by side read as a third.
 const cols=F>1?o.nx*2:o.nx,high=F>1?ny*2:ny,map=new Int32Array(cols*high).fill(-1);
 all.forEach((_,k)=>{const n=k%F,i=(k-n)/F%o.nx,j=((k-n)/F-i)/o.nx,f=t.faces[n];map[F>1?Math.round((f.c[0]+i)*2)+(j*2+(f.c[1]>t.h/2?1:0))*cols:i+j*cols]=k});
 for(let y=0;y<high;y++)for(let q=0;q<cols;q++){const x=y%2?cols-1-q:q,s=y%2?-1:1,k=map[x+y*cols];if(k<0)continue;const v=all[k],b=nearest(v,set,o.own?1:.4,o.own?0:.5);cells[k]=b+base;
  if(o.blend>0){const er=[0,1,2].map(i=>Math.max(-.22,Math.min(.22,v[i]-set[b][i]))*o.blend);for(const[dx,dy,w]of[[1,0,7],[-1,1,3],[0,1,5],[1,1,1]]){const X=x+dx*s,Y=y+dy;if(X<0||X>=cols||Y>=high)continue;const m=all[map[X+Y*cols]];if(m)for(let i=0;i<3;i++)m[i]+=er[i]*w/16}}}
 return{ny,cells,own:o.own?set.map(hexOf):undefined}
}
return{open,make,extent}
})();
