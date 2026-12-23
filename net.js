// Wet Line: connects the players of a room.
// Players find each other through a public message relay (MQTT over a secure WebSocket), which works on almost any network.
// PeerJS then tries a direct line between each two players. Where a network blocks that, the race stays on the relay.
// Two relays are used at once, so one may be down. Messages are encrypted with a key made from the room code.
self.WetNet={link:location.origin+location.pathname,async open(code,on){
  const RELAYS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'],TAG='wetline-2',MAX=12;
  const wait=t=>new Promise(q=>setTimeout(q,t)),now=()=>performance.now(),te=new TextEncoder(),td=new TextDecoder(),hex=b=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
  const me=hex(crypto.getRandomValues(new Uint8Array(8))),P=new Map(),gone=new Set();    // P: id -> {state,n,at,c,heard,pid,tries}
  let mine={},n=0,over=false,ready=false,timer=0,last=0,main=null,pid='';
  /* room code -> a topic name and a key */
  const base=await crypto.subtle.importKey('raw',te.encode(code.toUpperCase()),'PBKDF2',false,['deriveBits']);
  const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:te.encode(TAG),iterations:100000},base,384));
  const topic=te.encode('wetline/2/'+hex(bits.slice(32))),key=await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt']);
  const seal=async m=>{const iv=crypto.getRandomValues(new Uint8Array(12)),d=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,te.encode(JSON.stringify(m)))),o=new Uint8Array(12+d.length);o.set(iv);o.set(d,12);return o};
  const unseal=async b=>JSON.parse(td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12))));

  /* ---------- the relay ---------- */
  const str=b=>[b.length>>8,b.length&255,...b],packet=(h,body)=>{const l=[];let x=body.length;do{let d=x&127;x>>=7;if(x)d|=128;l.push(d)}while(x);const o=new Uint8Array(1+l.length+body.length);o[0]=h;o.set(l,1);o.set(body,1+l.length);return o};
  const lines=RELAYS.map(url=>({url,ws:null,up:false,wait:1000}));
  function dial(L){
    if(over||L.ws)return;let ws,buf=new Uint8Array(0);try{ws=new WebSocket(L.url,'mqtt')}catch{return}
    L.ws=ws;ws.binaryType='arraybuffer';const late=setTimeout(()=>{if(!L.up)ws.close()},10000);
    ws.onopen=()=>ws.send(packet(0x10,[...str(te.encode('MQTT')),4,2,0,30,...str(te.encode('wl'+me+hex(crypto.getRandomValues(new Uint8Array(2)))))]));
    ws.onclose=()=>{clearTimeout(late);if(L.ws!==ws)return;L.ws=null;L.up=false;if(!over){setTimeout(()=>dial(L),L.wait);L.wait=Math.min(L.wait*2,15000)}};
    ws.onmessage=e=>{const a=new Uint8Array(e.data),j=new Uint8Array(buf.length+a.length);j.set(buf);j.set(a,buf.length);buf=j;
      for(;;){let len=0,k=1,m=1,b;do{if(k>=buf.length||k>4)return;b=buf[k++];len+=(b&127)*m;m*=128}while(b&128);
        if(len>20000){ws.close();return}if(buf.length<k+len)return;
        const h=buf[0],d=buf.slice(k,k+len);buf=buf.slice(k+len);
        if(h===0x20){if(d[1]){ws.close();return}ws.send(packet(0x82,[0,1,...str(topic),0]))}                     // let in: listen to the room
        else if(h===0x90){if(d[2]>2){ws.close();return}L.up=true;L.wait=1000;relay({hi:1})}
        else if(h>>4===3){const t=(d[0]<<8|d[1])+2+(h&6?2:0);unseal(d.slice(t)).then(got,()=>{})}}}}
  const relay=async m=>{if(!lines.some(L=>L.up))return;const d=await seal({...pack(),...m}),p=packet(0x30,Uint8Array.from([...str(topic),...d]));for(const L of lines)if(L.up&&L.ws?.readyState===1&&L.ws.bufferedAmount<60000)L.ws.send(p)};

  /* ---------- what is said ---------- */
  const pack=()=>({id:me,n:++n,s:mine,pid});
  const tell=()=>{if(!over&&ready)on.peers([{id:me,me:true,state:mine},...[...P].map(([id,q])=>({id,me:false,state:q.state}))])};
  const straight=q=>!!q.c?.open&&now()-q.heard<4000;                        // the direct line is up and really carries messages
  function got(m,c){
    if(over||!m||typeof m!=='object'||typeof m.id!=='string'||!/^[0-9a-f]{16}$/.test(m.id)||m.id===me||gone.has(m.id))return;
    let q=P.get(m.id);if(m.bye){gone.add(m.id);if(q)drop(m.id);return}
    if(!Number.isInteger(m.n)||!m.s||typeof m.s!=='object'||JSON.stringify(m.s).length>6000)return;
    if(!q){if(P.size>=MAX)return;P.set(m.id,q={state:{},n:0,at:0,c:null,heard:-1e9,pid:'',tries:0,next:0});if(!m.hi)soon()}
    if(c){if(q.c!==c){const o=q.c;q.c=c;try{o?.close()}catch{}}q.heard=now()}
    q.at=now();if(typeof m.pid==='string'&&m.pid.length<=64)q.pid=m.pid;
    if(m.hi)relay({});                                                      // somebody new: answer at once
    if(m.n>q.n){q.n=m.n;q.state=m.s;tell()}
    call(m.id,q)}
  const drop=id=>{const q=P.get(id);if(!q)return;P.delete(id);try{q.c?.close()}catch{}tell()};
  const direct=()=>{const m=pack();for(const q of P.values())if(q.c?.open)try{q.c.send(m)}catch{}};
  // Up to 30 a second on direct lines; 10 a second on the relay, and only while somebody needs it.
  const send=()=>{timer=0;direct();if([...P.values()].some(q=>!straight(q))){if(now()-last>=95){last=now();relay({})}else soon()}};
  const soon=()=>{if(!timer&&!over)timer=setTimeout(send,33)};

  /* ---------- direct lines ---------- */
  function hook(c){c.on('data',m=>got(m,c));c.on('error',()=>{});c.on('open',()=>{try{c.send(pack())}catch{}})}
  function call(id,q){                                                      // the lower id of two calls the other, three times at most
    if(!main||main.disconnected||!q.pid||me>id||q.c?.open||q.tries>=3||now()<q.next)return;
    q.tries++;q.next=now()+15000*q.tries;const c=main.connect(q.pid,{serialization:'json',metadata:{tag:TAG}});if(c)hook(c)}
  function phone(){
    if(!self.Peer||!self.RTCPeerConnection)return;
    try{const p=new Peer({debug:0,config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]}});
      p.on('open',id=>{if(over){p.destroy();return}main=p;pid=id;relay({})});p.on('error',()=>{});
      p.on('connection',c=>{if(c.metadata?.tag===TAG)hook(c);else c.close()});
      p.on('disconnected',()=>{setTimeout(()=>{if(!over&&!p.destroyed&&p.disconnected)try{p.reconnect()}catch{}},4000)});phone.p=p}catch{}}

  /* ---------- coming and going ---------- */
  let ping=0,awake=Date.now();
  const wake=()=>{const gap=Date.now()-awake;awake=Date.now();if(gap>20000)for(const L of lines){const w=L.ws;L.ws=null;L.up=false;L.wait=1000;try{w?.close()}catch{}dial(L)}};   // slept: the old connections are dead
  const beat=()=>{if(over)return;wake();for(const [id,q] of P)if(now()-q.at>12000)drop(id);direct();last=now();relay({});
    if(++ping%8===0)for(const L of lines)if(L.up&&L.ws?.readyState===1)L.ws.send(Uint8Array.of(0xC0,0))};
  // Browsers slow down timers in a hidden tab (somebody sending the invite, say), which would look like leaving. A worker keeps time instead.
  let clock=null,slow=0;try{const u=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1500)']));clock=new Worker(u);clock.onmessage=beat;clock.onerror=()=>{clock=null;slow||=setInterval(beat,1500)};URL.revokeObjectURL(u)}catch{slow=setInterval(beat,1500)}
  const back=()=>{if(document.hidden||over)return;wake();for(const L of lines)if(!L.ws){L.wait=1000;dial(L)}relay({hi:1})};document.addEventListener('visibilitychange',back);   // a phone that slept
  const again=e=>{if(e.persisted&&over){removeEventListener('pageshow',again);on.lost()}};addEventListener('pageshow',again);
  const quit=()=>{over=true;clock?.terminate();clearInterval(slow);clearTimeout(timer);document.removeEventListener('visibilitychange',back);removeEventListener('pagehide',leave);for(const L of lines)try{L.ws?.close()}catch{}try{phone.p?.destroy()}catch{}};
  const leave=()=>{if(over)return;const m={...pack(),bye:1};for(const q of P.values())if(q.c?.open)try{q.c.send(m)}catch{}relay({bye:1});over=true;setTimeout(quit,400)};
  lines.forEach(dial);phone();
  const t0=now();let first=0;
  while(now()-t0<20000){await wait(50);const up=lines.filter(L=>L.up).length;if(up&&!first)first=now();if(up===lines.length&&now()-first>300||first&&now()-first>2500)break}
  if(!first){quit();throw new Error('slow')}
  ready=true;addEventListener('pagehide',leave);tell();
  return{id:me,set(p){mine={...mine,...p};soon()},leave,how:()=>[...P.values()].map(q=>straight(q)?'direct':'relay')}}};
