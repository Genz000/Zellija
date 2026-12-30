// Plain static server for this folder.
const http=require('http'),fs=require('fs'),path=require('path'),port=+process.env.PORT||5590;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg'};
http.createServer((q,s)=>{const file=path.join(__dirname,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/,'/index.html'));
 if(!file.startsWith(__dirname))return s.writeHead(403).end();
 fs.readFile(file,(e,d)=>{if(e)return s.writeHead(404).end('Not found');s.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(d)})
}).listen(port,'127.0.0.1',()=>console.log('zellij on http://localhost:'+port));
