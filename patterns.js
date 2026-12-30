'use strict';
/* Ready patterns. `roles` gives the glaze of each kind of piece, in the order Geometry numbers them.
   `other` colours every second cell of a 2 x 2 repeat; `cells` asks for a larger repeat. */
const GLAZE_NO=Object.fromEntries(GLAZES.map((g,i)=>[g.id,i]));
const GROUTS=[['White plaster','#e2d9cb'],['Sand','#dbb78c'],['Grey','#8d8a86'],['Charcoal','#3a3837']];
const PATTERNS=[
 {name:'Fes table',tiling:'squares',roles:'cobalt cobalt white cobalt ochre',joint:.045,gloss:.86,hand:.75},
 {name:'Six hexagons',tiling:'hexagons',roles:'red ochre rose slate teal slate',joint:.055,gloss:.95,hand:.6},
 {name:'Star and shield',tiling:'shields',roles:'ochre red aubergine',other:'ochre teal aubergine',joint:.12,gloss:.8,hand:1},
 {name:'Twelve petals',tiling:'petals12',roles:'turquoise cobalt turquoise turquoise red cobalt cobalt ochre',joint:.075,gloss:1,hand:.5,grout:'#dbb78c'},
 {name:'Star and cross',tiling:'cross',roles:'cobalt turquoise',cells:2,joint:.05,gloss:.85,hand:.7},
 {name:'Eight petals',tiling:'petals8',roles:'green ochre white green honey',joint:.05,gloss:.8,hand:.7},
 {name:'Courtyard green',tiling:'squares',roles:'ochre green white green honey',joint:.05,gloss:.85,hand:.7},
 {name:'Night stars',tiling:'hexagons',roles:'white white cobalt black turquoise black',joint:.05,gloss:1,hand:.5},
 {name:'Hammam',tiling:'petals8',roles:'white white turquoise teal white',joint:.06,gloss:1,hand:.6},
 {name:'Amazigh diamonds',tiling:'grid',nx:14,ny:14,joint:.05,gloss:.9,hand:.7,paint(x,y){
  const d=Math.abs(x-7)+Math.abs(y-7);return d<=7?'white ochre red white cobalt turquoise white cobalt'.split(' ')[Math.round(d)]:'white red ochre white teal turquoise white cobalt'.split(' ')[Math.round(14-d)]}},
 {name:'Triangle stars',tiling:'triangles',nx:6,ny:6,joint:.055,gloss:.95,hand:.6,paint(x,y){
  const H=6*Math.sqrt(3);let best=99,X=0,Y=0;for(let j=-1;j<=2;j++)for(let i=-2;i<=3;i++){const u=x-.5-i*3,v=y-j*H/2;if((i+j)%2)continue;if(u*u+v*v<best){best=u*u+v*v;X=u;Y=v}}
  const q=[90,30,-30].map(a=>Math.abs(X*Math.cos(a*Math.PI/180)+Y*Math.sin(a*Math.PI/180))/(Math.sqrt(3)/2)),r=Math.floor(Math.max(...q)+1e-6),in_=q.filter(v=>v>r).length===1;
  return r===0?'ochre':r===1?(in_?'white':'red'):in_?'cobalt':'turquoise'}}
];
/* An empty sheet on a free grid. `once`: one panel in the wall, not a repeat. */
const BLANKS=[['Square grid','grid',24,24],['Triangle grid','triangles',16,10]].map(([name,tiling,nx,ny])=>({name,tiling,nx,ny,once:true,joint:.05,gloss:.88,hand:.6,paint:()=>'white'}));
function expand(p){
 if(p.paint){const t=Geometry.get(p.tiling),cells=[];for(let j=0;j<p.ny;j++)for(let i=0;i<p.nx;i++)for(const f of t.faces)cells.push(GLAZE_NO[p.tiling==='grid'?p.paint(i+.5,j+.5):p.paint(f.c[0]+i*t.w,f.c[1]+j*t.h)]);
  return{name:p.name,tiling:p.tiling,nx:p.nx,ny:p.ny,cells,joint:p.joint,gloss:p.gloss,hand:p.hand,grout:p.grout??GROUTS[0][1],...(p.once&&{once:true})}}
 const t=Geometry.get(p.tiling),n=p.cells??(p.other?2:1),cells=[],a=p.roles.split(' '),b=(p.other??p.roles).split(' ');
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)for(const f of t.faces)cells.push(GLAZE_NO[((i+j)%2?b:a)[f.role]]);
 return{name:p.name,tiling:p.tiling,nx:n,ny:n,cells,joint:p.joint,gloss:p.gloss,hand:p.hand,grout:p.grout??GROUTS[0][1]}
}
