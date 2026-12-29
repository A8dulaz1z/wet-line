// Wet Line: connects the players of a room through the game's own room server (see server/).
// self.WET_ROOMS = {server:'wss://…', group:'gh', link:'https://…' or ''}. Players of two copies whose tracks differ need different groups.
self.WET_ROOMS={server:'wss://wet-line-rooms.wetline.workers.dev',group:'gh',link:'https://a8dulaz1z.github.io/wet-line/'};
self.WetNet={get link(){return self.WET_ROOMS.link},async open(code,on){
  const R=self.WET_ROOMS,hex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>x.toString(16).padStart(2,'0')).join(''),me=hex(8),key=hex(16);
  const url=`${R.server}/room/${R.group}/${code.toLowerCase()}?id=${me}&key=${key}`,now=()=>Date.now(),P=new Map();
  let ws=null,tries=0,up=false,over=false,mine={},due={},timer=0,last=0,heard=0,wait=500,downAt=now(),first=null;
  const tell=()=>{if(!over)on.peers([{id:me,me:true,state:mine},...[...P].map(([id,state])=>({id,me:false,state}))])};
  const send=()=>{timer=0;if(!up||!Object.keys(due).length)return;ws.send(JSON.stringify(due));due={};last=now()};
  const soon=()=>{if(up&&!timer)timer=setTimeout(send,Math.max(20,95-(now()-last)))};      // ten times a second at most
  const stop=()=>{over=true;up=false;clock?.terminate();clearInterval(slow);clearTimeout(timer);removeEventListener('pagehide',leave);document.removeEventListener('visibilitychange',back);const w=ws;ws=null;try{w?.close(1000)}catch{}};
  const fail=why=>{if(over)return;const f=first;stop();if(f)f(new Error(why));else on.lost()};
  function dial(){
    if(over)return;let w;try{w=new WebSocket(url)}catch{fail('slow');return}ws=w;heard=now();
    w.onmessage=e=>{if(ws!==w)return;heard=now();if(e.data==='pong')return;let m;try{m=JSON.parse(e.data)}catch{return}
      if(m.all){P.clear();for(const [id,s] of Object.entries(m.all))P.set(id,s);up=true;wait=500;downAt=0;if(!first){due={...mine};send()}else{const f=first;first=null;f()}tell()}
      else if(m.x){if(P.delete(m.x))tell()}
      else if(typeof m.i==='string'&&m.i!==me&&m.p&&typeof m.p==='object'){P.set(m.i,{...P.get(m.i),...m.p});tell()}};
    w.onclose=e=>{if(ws!==w)return;ws=null;up=false;if(over)return;if(e.code===4001){fail('full');return}if(e.code===4003||e.code===4008){fail('slow');return}
      downAt=downAt||now();if(now()-downAt>20000||first&&++tries>3){fail('slow');return}setTimeout(()=>{if(!ws)dial()},wait);wait=Math.min(wait*2,4000)}}
  // a line that went quiet is dead: drop it and dial again. Keeps time in a worker, because browsers slow the timers of a hidden tab
  let pinged=0;const renew=()=>{const w=ws;ws=null;up=false;downAt=downAt||now();try{w?.close()}catch{}dial()};
  const beat=()=>{if(over||!ws)return;const t=now();if(t-heard>(up?25000:8000)){if(downAt&&t-downAt>20000)fail('slow');else renew();return}if(up&&t-pinged>10000){pinged=t;try{ws.send('ping')}catch{}}};
  let clock=null,slow=0;try{const u=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),2000)']));clock=new Worker(u);clock.onmessage=beat;clock.onerror=()=>{clock=null;slow||=setInterval(beat,2000)};URL.revokeObjectURL(u)}catch{slow=setInterval(beat,2000)}
  const back=()=>{if(!document.hidden&&!over&&ws&&now()-heard>15000){downAt=0;renew()}};document.addEventListener('visibilitychange',back);   // a phone that slept
  const again=e=>{if(e.persisted&&over){removeEventListener('pageshow',again);on.lost()}};addEventListener('pageshow',again);
  const leave=()=>{if(!over)stop()};addEventListener('pagehide',leave);
  await new Promise((ok,no)=>{first=e=>e?no(e):ok();dial()});
  return{id:me,set(p){const n={};for(const k in p)if(JSON.stringify(p[k])!==JSON.stringify(mine[k]))n[k]=p[k];mine={...mine,...p};Object.assign(due,n);soon()},leave}}};
