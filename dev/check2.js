// Free grids and image import. Run in the page; returns a report.
localStorage.clear();
const get=()=>JSON.parse(localStorage.getItem('zellij.pattern.v1')),$=i=>document.getElementById(i),out={},wait=ms=>new Promise(r=>setTimeout(r,ms));
const blobs=[],mk=URL.createObjectURL;URL.createObjectURL=b=>{blobs.push(b);return mk.call(URL,b)};const ck=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){};
const esc=()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})),item=t=>[...document.querySelectorAll('#pop .item')].find(b=>b.textContent.includes(t)).click();
const ev=(el,t,x,y,o={})=>{const r=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:1,pointerType:'mouse',button:0,clientX:r.left+x,clientY:r.top+y,...o}))};
const diff=(a,b)=>a.cells.filter((v,i)=>v!==b.cells[i]).length;
const T=$('tiles'),C=$('chart'),feed=async(id,b,name,type)=>{const d=new DataTransfer();d.items.add(new File([b],name,{type}));$(id).files=d.files;$(id).dispatchEvent(new Event('change'));await wait(700)};
$('files').click();item('square grid');let a=get();out.grid=[a.tiling,a.nx,a.ny,a.once,$('count').textContent,$('scale').textContent];
let W=T.clientWidth,H=T.clientHeight;
// one fast move right across the panel must leave an unbroken line
ev(T,'pointerdown',W/2-250,H/2+5);ev(T,'pointermove',W/2+250,H/2+5);ev(T,'pointerup',W/2+250,H/2+5);
let g=get();{const c=g.cells.map((v,i)=>v?i:-1).filter(i=>i>=0),xs=c.map(i=>i%24);out.fastStroke={painted:c.length,rows:new Set(c.map(i=>i/24|0)).size,unbroken:Math.max(...xs)-Math.min(...xs)+1===c.length}}
$('undo').click();out.undoStroke=diff(a,get())===0;
// box on the drawing, then fill inside
const cell=(i,j)=>{const w=C.clientWidth,h=C.clientHeight,m=(Math.min(w,h)<330?22:44)*.6,s=Math.min((w-2*m)/24,(h-2*m)/24);return[(w-24*s)/2+(i+.5)*s,(h-24*s)/2+(j+.5)*s]};
ev(C,'pointerdown',...cell(5,5));for(const q of[[12,5],[12,12],[5,12],[5,5]])ev(C,'pointermove',...cell(...q));ev(C,'pointerup',...cell(5,5));out.box=diff(a,get())+' of 28';
$('alike').click();document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'8',bubbles:true}));g=get();ev(C,'pointerdown',...cell(8,8));ev(C,'pointerup',...cell(8,8));out.fill=diff(g,get())+' of 36';$('brush').click();
$('mx').click();$('my').click();$('mr').click();g=get();ev(C,'pointerdown',...cell(1,2));ev(C,'pointerup',...cell(1,2));out.mirrors=diff(g,get())+' of 8';$('mx').click();$('my').click();$('mr').click();
// resize keeps the drawing
$('repeat').click();{const r=document.querySelectorAll('#pop input[type=range]');r[0].value=30;r[0].dispatchEvent(new Event('input'));r[1].value=20;r[1].dispatchEvent(new Event('input'));}
let b=get();out.resize=[b.nx,b.ny,b.cells.length,[5,6,12].every(i=>b.cells[i+5*30]===get().cells[5+5*30])];document.querySelector('#pop input[type=checkbox]').click();out.repeats=!get().once;esc();$('undo').click();out.undoResize=[get().nx,get().ny,get().once];
// triangles
$('files').click();item('triangle grid');a=get();out.tri=[a.nx,a.ny,a.cells.length,$('mr').disabled];ev(T,'pointerdown',W/2-200,H/2+5);ev(T,'pointermove',W/2+200,H/2+5);ev(T,'pointerup',W/2+200,H/2+5);out.triStroke=diff(a,get());
$('alike').click();g=get();ev(T,'pointerdown',W/2,H/2-120);ev(T,'pointerup',W/2,H/2-120);out.triFill=diff(g,get())+' of '+(a.cells.length-out.triStroke)+' at most';$('brush').click();
// pixel art: 16 x 12 picture, one pixel per tile, exact glazes
{const c=document.createElement('canvas');c.width=16;c.height=12;const x=c.getContext('2d'),want=[];for(let j=0;j<12;j++)for(let i=0;i<16;i++){const k=(i*5+j*7)%12;want.push(k);x.fillStyle=(()=>{const g=GLAZES[k],h=s=>[1,3,5].map(q=>parseInt(s.slice(q,q+2),16)),A=h(g.deep),B=h(g.thin);return'rgb('+A.map((v,q)=>Math.round(v*.78+B[q]*.22))+')'})();x.fillRect(i,j,1,1)}
 $('files').click();item('square grid');await feed('photo',await new Promise(r=>c.toBlob(r)),'pixels.png','image/png');esc();const q=get();out.pixelArt=[q.name,q.nx,q.ny,'wrong '+q.cells.filter((v,i)=>v!==want[i]).length]}
// photo with colours of its own, saved and opened again
await feed('photo',await (await fetch('dev/test/Parrot.jpg')).blob(),'Parrot.jpg','image/jpeg');document.querySelectorAll('#pop .seg button')[3].click();await wait(400);esc();
const own=get();out.own=[own.nx,own.ny,own.own.length,$('tray').children.length];$('save').click();await wait(50);const file=blobs.at(-1);$('undo').click();out.undoImport=[get().name,$('tray').children.length];await feed('file',file,'x.json','application/json');out.reopened=JSON.stringify(get())===JSON.stringify(own);
$('export').click();item('SVG');await wait(50);{const s=await blobs.at(-1).text(),d=new DOMParser().parseFromString(s,'image/svg+xml');out.svg=[!d.querySelector('parsererror'),d.querySelectorAll('path').length]}
$('export').click();{const n=blobs.length,t=performance.now();item('Whole panel');while(blobs.length===n&&performance.now()-t<20000)await wait(100);out.pngTime=Math.round(performance.now()-t)+' ms'}{const i=await createImageBitmap(blobs.at(-1));out.png=[blobs.at(-1).type,i.width,i.height,(blobs.at(-1).size/1e6).toFixed(1)+' MB']}
await feed('photo',new Blob(['nope']),'bad.png','image/png');out.badImage=$('toast').textContent;
// largest size
await feed('photo',await (await fetch('dev/test/Parrot.jpg')).blob(),'Parrot.jpg','image/jpeg');document.querySelectorAll('#pop .seg button')[1].click();{const r=document.querySelector('#pop input[type=range]');r.value=128;const t=performance.now();r.dispatchEvent(new Event('input'));esc();out.largest=[get().cells.length,Math.round(performance.now()-t)+' ms',$('tiles').getContext('webgl2').getError()]}esc();
{const t=performance.now();for(let i=0;i<10;i++){ev(T,'pointerdown',W/2+i*9,H/2);ev(T,'pointerup',W/2+i*9,H/2)}out.clickCost=Math.round((performance.now()-t)/10)+' ms'}
$('patterns').click();out.shelf=[...document.querySelectorAll('.book')].map(b=>b.children.length);esc();
URL.createObjectURL=mk;HTMLAnchorElement.prototype.click=ck;out
