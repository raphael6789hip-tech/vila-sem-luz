const http=require('http'),fs=require('fs'),{WebSocketServer}=require('ws');
const server=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});fs.createReadStream(__dirname+'/public/index.html').pipe(r)});
const wss=new WebSocketServer({server,maxPayload:65536}),rooms=new Map();let nextId=1;
const send=(ws,m)=>ws&&ws.readyState===1&&ws.send(JSON.stringify(m));
const all=(r,m,skip)=>r.players.forEach(p=>p!==skip&&send(p,m));
const lobby=r=>all(r,{t:'lobby',host:r.host,count:r.count,started:r.started,players:[...r.players.keys()]});
function start(r){if(r.started)return;r.started=true;clearInterval(r.timer);r.count=null;all(r,{t:'start',host:r.host,players:[...r.players.keys()]})}
wss.on('connection',ws=>{ws.id=nextId++;ws.alive=true;ws.on('pong',()=>ws.alive=true);
ws.on('error',()=>{});   // mensagem inválida não derruba o servidor
ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;let r=ws.room;
 if(m.t==='join'&&!r){const name=(typeof m.room==='string'?m.room:'').trim().toLowerCase().slice(0,20);
  const err=e=>send(ws,{t:'err',e});if(!name)return err('Digite o nome da sala');
  r=rooms.get(name);
  if(m.create){if(r)return err('Essa sala já existe');r={name,players:new Map(),host:ws.id,count:null,started:false};rooms.set(name,r)}
  else if(!r)return err('Sala não encontrada');else if(r.started)return err('A partida já começou');else if(r.players.size>=5)return err('Sala cheia (5/5)');
  r.players.set(ws.id,ws);ws.room=r;send(ws,{t:'joined',id:ws.id});
  if(r.players.size===2&&r.count===null){r.count=10;r.timer=setInterval(()=>{if(--r.count<=0)start(r);else lobby(r)},1000)}
  return lobby(r)}
 if(!r)return;const host=ws.id===r.host;
 if(m.t==='away'&&host&&r.started&&r.players.size>1){r.host=[...r.players.keys()].find(i=>i!==ws.id);all(r,{t:'host',host:r.host})}
 else if(m.t==='start'&&host)start(r);
 else if(m.t==='p')all(r,{t:'p',id:ws.id,s:m.s},ws);
 else if(m.t==='w'&&host)all(r,{t:'w',w:m.w},ws);
 else if(m.t==='caught'&&host)send(r.players.get(m.to),{t:'caught'});
 else if(m.t==='shot')all(r,{t:'shot',id:ws.id,hit:!!m.hit},ws);
 else if(m.t==='rtc')send(r.players.get(m.to),{t:'rtc',from:ws.id,d:m.d});   // só dentro da mesma sala
});
ws.on('close',()=>{const r=ws.room;if(!r)return;r.players.delete(ws.id);
 if(!r.players.size){clearInterval(r.timer);return rooms.delete(r.name)}
 if(r.host===ws.id)r.host=r.players.keys().next().value;
 if(!r.started&&r.players.size<2){clearInterval(r.timer);r.count=null}
 all(r,{t:'left',id:ws.id,host:r.host});lobby(r)});
});
setInterval(()=>wss.clients.forEach(w=>{if(!w.alive)return w.terminate();w.alive=false;w.ping()}),30000);
server.listen(process.env.PORT||3000,()=>console.log('Vila Sem Luz na porta',process.env.PORT||3000));
