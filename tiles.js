'use strict';
/* Glazed tiles in WebGL2.
   1. bake(): for one cell of the pattern, store at every point how far it is from the edge of its piece, the direction
      to that edge, and which piece it is.
   2. The shader turns that distance into a domed, hand-cut tile: rounded rim, uneven glaze that is thick in the middle
      and thin at the edge, a small tilt and shade of its own, and plaster in the joints.
   3. A row of windows hangs above the wall. Each tile mirrors them, so the shine bends and slides as the light moves. */
const GLAZES=[
 // deep: glaze where it pools. thin: where it runs off the edge. clear: how much light passes through. drift: change between pieces.
 {id:'white',name:'White',deep:'#ece8df',thin:'#f8f4ea',clear:.12,drift:.35},
 {id:'cobalt',name:'Cobalt',deep:'#0f1a50',thin:'#6488c6',clear:.62,drift:.8},
 {id:'turquoise',name:'Turquoise',deep:'#1a93ae',thin:'#a4e6e0',clear:1,drift:.9},
 {id:'teal',name:'Teal',deep:'#0a4a55',thin:'#63b5b0',clear:.95,drift:.9},
 {id:'green',name:'Green',deep:'#0d4a2c',thin:'#6aa861',clear:.9,drift:1},
 {id:'ochre',name:'Ochre',deep:'#cc8f1c',thin:'#f2d27c',clear:.55,drift:.6},
 {id:'honey',name:'Honey',deep:'#7d3a0c',thin:'#d99a4a',clear:.9,drift:1},
 {id:'red',name:'Red',deep:'#9e140e',thin:'#e2604a',clear:.5,drift:.6},
 {id:'aubergine',name:'Aubergine',deep:'#36091c',thin:'#8a3f55',clear:.75,drift:.7},
 {id:'slate',name:'Slate',deep:'#16303f',thin:'#6d97a5',clear:.85,drift:.8},
 {id:'rose',name:'Rose',deep:'#dcb49f',thin:'#f3dccb',clear:.2,drift:.45},
 {id:'black',name:'Black',deep:'#0c0c10',thin:'#4b4a55',clear:.5,drift:.4}
];
/* A pattern made from an image may bring glazes of its own; they are numbered after the twelve above. */
const OWN_MAX=16;
const ownGlaze=(()=>{const seen=new Map();return h=>{if(!seen.has(h)){const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),to=f=>'#'+c.map(v=>Math.round(f(v)).toString(16).padStart(2,'0')).join('');seen.set(h,{id:h,name:h,deep:to(v=>v*.93),thin:to(v=>v+(255-v)*.42),clear:.4,drift:.4})}return seen.get(h)}})();
const Tiles=(()=>{
const lin=h=>[1,3,5].map(i=>{const v=parseInt(h.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});
const baked=new Map();
function bake(id){
 if(baked.has(id))return baked.get(id);
 const t=Geometry.get(id),K=Math.min(240,Math.sqrt(9e5/(t.w*t.h))),W=Math.round(t.w*K),H=Math.round(t.h*K),field=new Float32Array(W*H*4),which=new Uint8Array(W*H*4),k=.032;
 t.faces.forEach((f,n)=>{
  const xs=f.pts.map(p=>p[0]*W/t.w),ys=f.pts.map(p=>p[1]*H/t.h),m=f.pts.length;
  const seg=f.pts.map((a,i)=>{const b=f.pts[(i+1)%m],x=b[0]-a[0],y=b[1]-a[1];return[a[0],a[1],x,y,x*x+y*y]});
  for(let py=Math.floor(Math.min(...ys));py<=Math.max(...ys);py++)for(let px=Math.floor(Math.min(...xs));px<=Math.max(...xs);px++){
   const x=(px+.5)*t.w/W,y=(py+.5)*t.h/H;if(!Geometry.inside(f.pts,x,y))continue;
   let sum=0,gx=0,gy=0,best=9;const ds=[];
   for(const s of seg){let u=((x-s[0])*s[2]+(y-s[1])*s[3])/s[4],end=u<=0||u>=1;u=u<0?0:u>1?1:u;const dx=x-s[0]-s[2]*u,dy=y-s[1]-s[3]*u,d=Math.hypot(dx,dy)||1e-6;ds.push([d,dx/d,dy/d,end?.5:1]);if(d<best)best=d}
   for(const[d,a,b,w]of ds){const e=w*Math.exp((best-d)/k);sum+=e;gx+=a*e;gy+=b*e}
   const ci=Math.floor(px/W),cj=Math.floor(py/H),o=((py-cj*H)*W+px-ci*W)*4;
   field[o]=best-k*Math.log(sum);field[o+1]=gx/sum;field[o+2]=gy/sum;field[o+3]=best;
   which[o]=n;which[o+1]=1-ci;which[o+2]=1-cj;which[o+3]=255
  }
 });
 // A pixel that fell exactly on a line belongs to no piece: it is joint.
 const parts=new Float32Array(t.faces.length*4);t.faces.forEach((f,n)=>parts.set([f.c[0],f.c[1],Math.sqrt(f.area),0],n*4));
 const b={id,w:t.w,h:t.h,W,H,field,which,parts,count:t.faces.length};baked.set(id,b);return b
}

const VERT=`#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D uField,uWhich,uParts,uGlaze;
uniform vec2 uCell,uRepeat,uSize,uPan,uSun;
uniform float uPpu,uEye,uJoint,uGloss,uHand,uCut,uFade,uSolo,uOnce,uRoom;uniform int uCount;
uniform mat3 uTurn;
uniform vec3 uBase,uGrout;
uniform vec3 uDeep[28],uThin[28];uniform vec2 uKind[28];
out vec4 frag;

uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return(w>>22u)^w;}
float h1(ivec2 p){return float(pcg(uint(p.x)+pcg(uint(p.y))))/4294967295.;}
vec4 h4(ivec3 p){uint a=pcg(uint(p.x)+pcg(uint(p.y)+pcg(uint(p.z)))),b=pcg(a),c=pcg(b),d=pcg(c);return vec4(a,b,c,d)/4294967295.;}
// Value noise -1..1 with its slope in yz.
vec3 noise(vec2 p){
 ivec2 i=ivec2(floor(p));vec2 f=p-vec2(i),u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f*(f-2.)+1.);
 float a=h1(i),b=h1(i+ivec2(1,0)),c=h1(i+ivec2(0,1)),e=h1(i+ivec2(1,1)),k=a-b-c+e;
 return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,d*(vec2(b-a,c-a)+k*u.yx))*vec3(2.,2.,2.)-vec3(1.,0.,0.);
}
// Gradient noise with slope: smoother than the above, for surfaces that mirror something.
vec2 dirn(ivec2 p){float a=h1(p)*6.2831853;return vec2(cos(a),sin(a));}
vec3 swell(vec2 p){
 ivec2 i=ivec2(floor(p));vec2 f=p-vec2(i),u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f*(f-2.)+1.);
 vec2 ga=dirn(i),gb=dirn(i+ivec2(1,0)),gc=dirn(i+ivec2(0,1)),ge=dirn(i+ivec2(1,1));
 float a=dot(ga,f),b=dot(gb,f-vec2(1,0)),c=dot(gc,f-vec2(0,1)),e=dot(ge,f-1.);
 return 1.5*vec3(a+u.x*(b-a)+u.y*(c-a)+u.x*u.y*(a-b-c+e),ga+u.x*(gb-ga)+u.y*(gc-ga)+u.x*u.y*(ga-gb-gc+ge)+d*(u.yx*(a-b-c+e)+vec2(b,c)-a));
}
float bump(float x,float at,float w){x=(x-at)/w;return exp(-x*x);}

// What a mirror at the wall would see: rows of tall windows in a pale room.
float panes(vec2 q,float s){vec2 h=vec2(1.55,2.3),a=smoothstep(h+s,h-s,abs(q));return a.x*a.y;}
vec3 room(vec3 R,vec2 at,float rough,float squeeze){
 float z=max(R.z,.06),H=9.;vec2 q=at+R.xy*(H/z)-uSun;q.y*=squeeze;
 float s=.05+rough*2.6;
 vec2 g=vec2(7.6,10.5),c=clamp(floor(q/g+.5),vec2(-2.),vec2(2.)),l=q-c*g;
 l.x+=l.y*.05;
 float far=1./(1.+.35*dot(c,c)),w=panes(l,s)*far;
 float halo=exp(-dot(l*vec2(.42,.30),l*vec2(.42,.30)))*far;
 float up=smoothstep(.0,.9,R.z);
 vec3 c0=mix(vec3(.34,.30,.26),vec3(.60,.62,.66),up)*.62;
 return c0+vec3(1.,.985,.95)*(w*15.*(1.-rough*.45)+halo*1.35);
}

void main(){
 // Ray from the eye to the wall.
 vec2 s=(gl_FragCoord.xy-.5*uSize)/uPpu;s.y=-s.y;
 vec3 o=transpose(uTurn)*vec3(0.,0.,uEye),d=transpose(uTurn)*vec3(s,-uEye);
 float t=-o.z/d.z;if(t<=0.){frag=vec4(uBase,1.);return;}
 vec2 P=(o+t*d).xy+uPan;vec3 V=-normalize(d);bool behind=V.z<0.;V.z=abs(V.z);
 vec2 local=P-uPan,near=local*uRoom; // seen from far away, the room grows with the wall
 float px=max(length(dFdx(P)),length(dFdy(P)));px=min(px,.5);
 float fine=smoothstep(.05,.008,px);

 // Hand cutting: every line wavers a little.
 vec3 wa=noise(P*2.3+7.),wb=noise(P*2.3+91.);
 vec2 Q=P+vec2(wa.x,wb.x)*.022*uHand;
 vec2 uv=Q/uCell;vec4 F=texture(uField,uv);vec4 id=floor(texture(uWhich,uv)*255.+.5);
 ivec2 cell=ivec2(floor(uv))-ivec2(1)+ivec2(id.yz);
 int n=int(id.x);
 vec4 part=texelFetch(uParts,ivec2(n,0),0);
 vec4 r=h4(ivec3(cell,n)),r2=h4(ivec3(cell.yx,n+977));
 vec2 centre=part.xy+vec2(cell)*uCell,rel=Q-centre;
 ivec2 rp=ivec2(uRepeat);ivec2 m=ivec2(((cell.x%rp.x)+rp.x)%rp.x,((cell.y%rp.y)+rp.y)%rp.y);
 vec4 gz=floor(texelFetch(uGlaze,ivec2(n+m.x*uCount,m.y),0)*255.+.5);

 // A single panel ends at its last piece; past that there is only plaster.
 bool past=uOnce>.5&&(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,rp)));

 vec2 g=F.yz;
 // The piece sits slightly off its place and slightly turned.
 vec2 off=(r.xy-.5)*.030+vec2(-rel.y,rel.x)*(r.z-.5)*.045;
 float e=F.x+dot(g,off)*uHand;
 vec3 ra=noise(P*9.+r.xy*50.),rb=noise(P*27.+3.);
 float rag=(ra.x*.0075+rb.x*.0045)*fine;
 float bite=noise(P*5.5+r.zw*40.).x;rag+=smoothstep(.52,.95,bite)*.030*(.6+.4*rb.x);
 float x=e-uJoint*.5-rag*uHand-(r2.w-.5)*.012*uHand;if(past)x=-1.;
 float lip=.012+.012*ra.x*uHand; // bare clay shows where the glaze stops
 float tile=smoothstep(-px*.6,px*.6,x);

 vec2 sun=normalize(uSun-near*.35+vec2(.001));
 vec3 L=normalize(vec3(sun*.62,1.));

 // ---- plaster
 vec3 pa=noise(P*7.),pb=noise(P*23.+5.),pc=noise(P*71.+9.);
 if(past){ // open wall: soft trowel marks instead of the grain of a joint
  mat2 tr=mat2(.8,.6,-.6,.8);pa=swell(tr*P*vec2(.55,.9))*.55;pb=swell(tr*P*vec2(3.1,4.3)+pa.x*.6)*.40;pc=swell(P*19.)*.35*fine;
 }
 float deep=clamp(-x/max(uJoint*.5,.01),0.,1.);
 vec2 slope=past?(pa.yz*.05+pb.yz*.035+pc.yz*.02):(pa.yz*7.*.010+pb.yz*23.*.0045*fine+pc.yz*71.*.0011*fine)-g*.55*(1.-deep);
 vec3 gn=normalize(vec3(-slope,1.));
 float shade=texture(uField,(Q+sun*.045)/uCell).x-uJoint*.5;if(past)shade=-1.;
 float shadow=1.-.34*smoothstep(-.004,.028,shade)*step(0.,-x+.002);
 float well=mix(.74,1.,smoothstep(0.,.6,deep));
 vec3 plaster=uGrout*(1.+.09*pa.x+.07*pb.x*fine)*(.34+.80*max(dot(gn,L),0.))*shadow*well;
 plaster*=1.-.35*smoothstep(.55,.9,pb.x*.6+pc.x*.6)*fine;

 vec3 col;
 if(behind){
  // The wrong side: rough clay, chipped narrow at the back, with a run of glaze at the edge.
  float bx=x-.055-.02*ra.x-.012*rb.x;float on=smoothstep(-px,px,bx);
  vec2 q=rel*3.1+r.xy*20.;ivec2 k=ivec2(floor(q));vec4 fk=h4(ivec3(k,n));
  vec2 chip=(noise(q*.9).yz*.10+noise(q*2.7).yz*.07+noise(q*8.).yz*.03*fine);
  float bev=exp(-max(bx,0.)/.05);
  vec3 N=normalize(vec3(-(chip+g*bev*1.1),1.));
  vec3 clay=mix(vec3(.58,.30,.17),vec3(.66,.44,.29),r.x)*(1.+.12*noise(P*13.).x+.10*rb.x*fine);
  clay*=mix(1.,.62,step(.93,r.y));
  clay=mix(clay,vec3(.80,.75,.67),smoothstep(.25,.8,swell(P*3.3+r.zw*9.).x+.30*swell(P*19.).x)*.55);
  int gi=int(gz.x);vec3 run=mix(uDeep[gi],uThin[gi],.35);
  float dr=smoothstep(.085,.045,bx+.03*ra.x+.02*rb.x);
  clay=mix(clay,run,dr*.85);
  col=mix(plaster*.96,clay*(.25+.85*max(dot(N,L),0.)),on);
 }else{
  // ---- glaze
  int gi=int(gz.x),gp=int(gz.y);
  float pour=gz.z/255.;
  if(pour<1.){float edge=part.z*.62*(1.-pour*1.12)+.03*ra.x;if(F.w<edge)gi=gp;}
  vec2 kind=uKind[gi];
  float X=max(x,0.);
  vec2 seed=r.xy*61.+r2.xy*17.;
  vec3 w1=swell(rel*1.05+seed),w2=swell(rel*2.7+seed.yx),w3=swell(P*11.+seed);
  float lay=clamp(.5+.5*w1.x,0.,1.);
  // Height of the glaze as a slope: a tight rounded rim, a soft dome, and the ridge where wet glaze drew back.
  float rim=1.75*exp(-X/.020),dome=.26*exp(-X/.17),ridge=-.17*bump(X,.085+.02*w2.x,.030);
  vec2 lean=(r2.xy-.5)*.075*uHand;
  vec2 wave=(w1.yz*1.05*.068+w2.yz*2.7*.0085)*mix(.55,1.,uHand)+w3.yz*11.*.00045*fine;
  vec2 dh=g*(rim+dome+ridge)+lean+wave;
  vec3 N=normalize(vec3(-dh,1.));

  float depth=1.-exp(-X/(.050+.020*w2.x));                 // glaze runs thin at the rim
  depth=clamp(depth*(.80+.34*lay)+.05*w2.x,0.,1.35);
  float drift=(r2.z-.5)*kind.y;
  depth+=drift*.42;depth=max(depth,0.);
  vec3 body=exp(mix(log(uThin[gi]),log(uDeep[gi]),min(depth,1.)))*mix(vec3(1.),uDeep[gi]/max(max(uDeep[gi].r,uDeep[gi].g),uDeep[gi].b),max(depth-1.,0.)*.8);
  body*=1.+drift*.22;
  body=mix(body,body*vec3(1.05,1.,.93),r.w*.5);
  body*=1.+.03*swell(P*13.+seed).x*fine+.03*w3.x;
  // Pinholes and iron specks from the kiln.
  vec2 sp=P*15.;ivec2 si=ivec2(floor(sp));vec4 sh=h4(ivec3(si,3));float dot_=length(fract(sp)-.2-.6*sh.xy);
  float speck=step(.955,sh.z)*smoothstep(.16*sh.w+.05,.02,dot_)*fine;
  body*=1.-.5*speck;

  float nl=max(dot(N,L),0.);
  vec3 lit=body*(.36+.77*nl);
  // Light that enters the glaze on one side comes out along the far rim.
  float side=dot(g,sun);                                    // +1 on the rim that faces away from the window
  float glow=exp(-X/.055)*(.45+.55*side)+.22*exp(-X/.20)*max(side,0.);
  lit+=uThin[gi]*glow*(.08+.52*kind.x);

  // Clay lip and small chips.
  float bare=smoothstep(lip+px*.5,lip-px*.5,x);
  float ch=smoothstep(.60,.72,noise(P*8.5+seed).x+.25*rb.x)*smoothstep(.055,.0,x)*uHand;
  bare=max(bare,ch);
  vec3 clay=vec3(.70,.55,.43)*(.93+.12*rb.x);
  lit=mix(lit,clay*(.38+.66*nl),bare*.80);

  // ---- shine
  float rough=mix(.62,.015,uGloss)*(1.+.25*w2.x)+px*.5;
  vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.);
  float fr=mix(.030,.048,uGloss)+.95*pow(1.-nv,5.);
  vec3 mirror=room(R,near,rough,uCut)*mix(.12,1.,uRoom); // on a large picture the shine must not hide the colours
  // The rim is too tight to show whole windows; it gathers them into a line of light.
  float line=exp(-X/.026)*pow(max(dot(normalize(vec3(-g*.95,1.)),normalize(vec3(sun*.9,1.))),0.),14.);
  lit=lit*(1.-fr)+mirror*fr*(1.-bare*.9);
  lit+=vec3(1.,.97,.92)*line*(.18+.75*uGloss)*mix(.45,1.,uRoom)*(1.-bare*.7);
  col=mix(plaster,lit,tile);
 }
 col*=mix(1.06,.90,clamp(length(local)/(uSize.y/uPpu)*.9,0.,1.));
 float fog=smoothstep(1.5,3.2,t)+uFade;
 // Shoulder: straight up to .62, then rolls off, so colours stay true and only the shine goes white.
 vec3 hi=.62+.38*(1.-exp(-(col-.62)/.38));col=mix(col,hi,step(.62,col));
 col=mix(col*12.92,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col));
 col+=(h1(ivec2(gl_FragCoord.xy))-.5)/255.;
 col=mix(col,uBase,clamp(fog,0.,1.));
 if(uSolo>.5){
  float keep=n==int(uSolo)-1&&cell==ivec2(floor(uPan/uCell))?smoothstep(-px*.6,px*.6,x):0.;frag=vec4(col*keep,keep);return;
 }
 frag=vec4(col,1.);
}`;

function create(canvas,{keep=false}={}){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:keep,powerPreference:'high-performance'});
 if(!gl)return null;
 let prog,U,tex,now,own,lost=false;
 function start(){
  const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(s));return s};
  prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VERT));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FRAG));gl.bindAttribLocation(prog,0,'a');gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);U=new Proxy({},{get:(c,k)=>k in c?c[k]:c[k]=gl.getUniformLocation(prog,k)});
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  tex={};['uField','uWhich','uParts','uGlaze'].forEach((n,i)=>{tex[n]=gl.createTexture();gl.uniform1i(U[n],i)});
  now=own=null
 }
 function put(name,unit,inner,w,h,format,type,data,filter,wrap){
  gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex[name]);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,inner,w,h,0,format,type,data);
  for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,filter);
  for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,wrap)
 }
 start();
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;start();api.onrestore?.()});
 let grid=null;
 const api={
  gl,
  /* cells: glaze of every piece. from/pour: the glaze it had and how far the new one has run (0..1). */
  glaze(p,from,pour){
   const b=bake(p.tiling);
   if(now!==b){
    put('uField',0,gl.RGBA16F,b.W,b.H,gl.RGBA,gl.FLOAT,b.field,gl.LINEAR,gl.REPEAT);
    put('uWhich',1,gl.RGBA,b.W,b.H,gl.RGBA,gl.UNSIGNED_BYTE,b.which,gl.NEAREST,gl.REPEAT);
    put('uParts',2,gl.RGBA32F,b.count,1,gl.RGBA,gl.FLOAT,b.parts,gl.NEAREST,gl.CLAMP_TO_EDGE);now=b
   }
   const mark=(p.own??[]).join();
   if(own!==mark){const all=[...GLAZES,...(p.own??[]).map(ownGlaze)];gl.uniform3fv(U.uDeep,all.flatMap(g=>lin(g.deep)));gl.uniform3fv(U.uThin,all.flatMap(g=>lin(g.thin)));gl.uniform2fv(U.uKind,all.flatMap(g=>[g.clear,g.drift]));own=mark}
   const d=new Uint8Array(p.cells.length*4);p.cells.forEach((v,i)=>{d[i*4]=v;d[i*4+1]=from?from[i]:v;d[i*4+2]=pour?Math.round(pour[i]*255):255;d[i*4+3]=255});
   put('uGlaze',3,gl.RGBA,b.count*p.nx,p.ny,gl.RGBA,gl.UNSIGNED_BYTE,d,gl.NEAREST,gl.CLAMP_TO_EDGE);grid=[p.nx,p.ny]
  },
  /* view: width,height (device px), ppu (device px per unit), eye, turn (3x3, column major), pan, sun, fade. */
  draw(v,p){
   if(lost||!now)return;
   if(canvas.width!==v.width||canvas.height!==v.height){canvas.width=v.width;canvas.height=v.height}
   gl.viewport(0,0,v.width,v.height);
   gl.uniform1f(U.uOnce,p.once?1:0);gl.uniform1i(U.uCount,now.count);gl.uniform1f(U.uRoom,Math.min(1,20*v.ppu/v.height));gl.uniform2f(U.uCell,now.w,now.h);gl.uniform2f(U.uRepeat,...grid);gl.uniform2f(U.uSize,v.width,v.height);gl.uniform2f(U.uPan,...v.pan);gl.uniform2f(U.uSun,...v.sun);
   gl.uniform1f(U.uPpu,v.ppu);gl.uniform1f(U.uEye,v.eye);gl.uniformMatrix3fv(U.uTurn,false,v.turn);gl.uniform1f(U.uCut,v.squeeze??1);gl.uniform1f(U.uFade,v.fade??0);gl.uniform1f(U.uSolo,v.solo||0);
   gl.uniform1f(U.uJoint,p.joint);gl.uniform1f(U.uGloss,p.gloss);gl.uniform1f(U.uHand,p.hand);
   gl.uniform3fv(U.uBase,v.base??[.08,.08,.085]);gl.uniform3fv(U.uGrout,lin(v.grout??p.grout??'#e2d9cb'));
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
 };
 return api
}
return{create,bake}
})();
