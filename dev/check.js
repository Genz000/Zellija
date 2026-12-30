const get=()=>JSON.parse(localStorage.getItem('zellij.pattern.v1')),$=i=>document.getElementById(i),out={},wait=ms=>new Promise(r=>setTimeout(r,ms));
const blobs=[],mk=URL.createObjectURL;URL.createObjectURL=b=>{blobs.push(b);return mk.call(URL,b)};const ck=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){};
const diff=(a,b)=>a.cells.filter((v,i)=>v!==b.cells[i]).length;
let a=get();
const ev=(el,t,x,y,o={})=>{const r=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:1,pointerType:'mouse',button:0,clientX:r.left+x,clientY:r.top+y,...o}))};
const T=$('tiles'),W=T.clientWidth,H=T.clientHeight;
ev(T,'pointerdown',W*.2,H*.4);for(let i=0;i<12;i++)ev(T,'pointermove',W*(.2+.05*i),H*.4);ev(T,'pointerup',W*.8,H*.4);
out.dragStroke=diff(a,get());$('undo').click();out.undoneInOneStep=diff(a,get())===0;
// two fingers: pan, no paint
ev(T,'pointerdown',100,100,{pointerId:5,pointerType:'touch'});ev(T,'pointerdown',200,200,{pointerId:6,pointerType:'touch'});ev(T,'pointermove',260,260,{pointerId:6,pointerType:'touch'});ev(T,'pointerup',100,100,{pointerId:5,pointerType:'touch'});ev(T,'pointerup',260,260,{pointerId:6,pointerType:'touch'});await wait(150);
out.pinchPaints=diff(a,get());out.zoomAfterPinch=$('scale').textContent;$('scale').click();
// tap
ev(T,'pointerdown',W*.5,H*.5,{pointerId:7,pointerType:'touch'});ev(T,'pointerup',W*.5,H*.5,{pointerId:7,pointerType:'touch'});await wait(100);out.tapPaints=diff(a,get());$('undo').click();
// keyboard on the drawing
$('chart').focus();const key=(el,k)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));key($('chart'),'8');key($('chart'),'ArrowRight');key($('chart'),'ArrowDown');key($('chart'),' ');out.keyPaints=diff(a,get());
$('save').click();await wait(50);out.saved=JSON.parse(await blobs.at(-1).text()).cells.length;const good=blobs.at(-1);
$('export').click();document.querySelectorAll('#pop .item')[1].click();await wait(50);const svg=await blobs.at(-1).text();out.svgOK=!new DOMParser().parseFromString(svg,'image/svg+xml').querySelector('parsererror');out.svg=svg.slice(0,140);
$('export').click();document.querySelectorAll('#pop .item')[0].click();await wait(1500);out.png=[blobs.at(-1).type,blobs.at(-1).size];
const drop=async(b)=>{const d=new DataTransfer();d.items.add(new File([b],'x.json'));$('file').files=d.files;$('file').dispatchEvent(new Event('change'));await wait(150);return $('toast').textContent};
out.bad=await drop('{"name":1}');out.good=await drop(good);
// repeat size, then every ready pattern
$('repeat').click();[...document.querySelectorAll('#pop button')][1].click();out.repeat=$('repeat').textContent+' '+$('count').textContent;document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
out.names=[];for(let i=0;i<11;i++){$("patterns").click();document.querySelectorAll(".book button")[i+2].click();await wait(30);out.names.push($('name').textContent+' '+$('count').textContent+($('mr').disabled?' no-turn':''))}
$('patterns').click();out.keptMine=document.querySelectorAll('.book button').length;document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
URL.createObjectURL=mk;HTMLAnchorElement.prototype.click=ck;localStorage.clear();out
