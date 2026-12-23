// Wet Line: connects the players of a room straight to each other, with PeerJS making the introductions.
// Every player holds a connection to every other one. One of them also answers "the door": a fixed address made from the
// room code, which hands newcomers the list of who is inside. If that player leaves, another takes over the door.
self.WetNet={link:location.origin+location.pathname,async open(code,on){
  if(!self.Peer)throw new Error('slow');
  const wait=t=>new Promise(q=>setTimeout(q,t)),DOOR='wetline-room-'+code.toLowerCase(),TAG='wetline-1',P=new Map(),asked=new Map();   // P: id -> {c,state,n,at,door}
  let mine={},n=0,over=false,door=null,claiming=false,timer=0;
  const make=id=>new Promise((ok,no)=>{const p=id?new Peer(id,{debug:0}):new Peer({debug:0});let up=false;const t=setTimeout(()=>{if(!up){p.destroy();no(new Error('slow'))}},12000);
    p.on('open',()=>{up=true;clearTimeout(t);ok(p)});p.on('error',e=>{if(!up){up=true;clearTimeout(t);p.destroy();no(new Error(e.type==='unavailable-id'?'taken':'slow'))}});
    p.on('disconnected',()=>{if(up&&!over&&!p.destroyed)setTimeout(()=>{if(!over&&!p.destroyed&&p.disconnected)p.reconnect()},2500)})});
  const main=await make();const me=main.id;
  const tell=()=>{if(!over)on.peers([{id:me,me:true,state:mine},...[...P].filter(([,q])=>q.state).map(([id,q])=>({id,me:false,state:q.state}))])};
  const pack=()=>({n:++n,s:mine,door:!!door}),post=(q,m)=>{try{if(q.c.open)q.c.send(m)}catch{}};
  const send=()=>{timer=0;const m=pack();for(const q of P.values())post(q,m)},soon=()=>{if(!timer)timer=setTimeout(send,30)};
  const drop=(id,c)=>{const q=P.get(id);if(!q||q.c!==c)return;P.delete(id);try{c.close()}catch{}tell()};
  function hold(c){                                                       // a connection to one other player
    const id=c.peer;if(typeof id!=='string'||id===me||P.size>=12&&!P.has(id)){c.close();return}
    c.on('open',()=>{const o=P.get(id);if(o&&o.c!==c)try{o.c.close()}catch{}P.set(id,{c,state:null,n:0,at:performance.now(),door:false});post(P.get(id),pack())});
    c.on('data',m=>{const q=P.get(id);if(!q||q.c!==c||!m||typeof m!=='object')return;q.at=performance.now();if(m.bye){drop(id,c);return}
      if(!(m.n>q.n)||!m.s||typeof m.s!=='object'||JSON.stringify(m.s).length>6000)return;q.n=m.n;q.door=!!m.door;q.state=m.s;tell()});
    const end=()=>{const had=P.get(id)?.c===c;drop(id,c);if(had&&!over&&me<id)again(id,0)};c.on('close',end);c.on('error',end)}
  const call=id=>new Promise(ok=>{if(P.has(id)||id===me){ok(true);return}const c=main.connect(id,{serialization:'json',metadata:{tag:TAG,code}});if(!c){ok(false);return}hold(c);const t=setTimeout(()=>ok(false),9000);c.on('open',()=>{clearTimeout(t);ok(true)})});
  async function again(id,k){await wait([1500,4000,9000][k]);if(over||P.has(id))return;if(!await call(id)&&k<2)again(id,k+1)}         // a line that broke without a goodbye
  main.on('connection',c=>{if(c.metadata?.tag===TAG&&c.metadata.code===code)hold(c);else c.close()});
  async function claim(){                                                 // try to answer the door
    if(door||claiming||over)return false;claiming=true;
    try{const d=await make(DOOR);if(over){d.destroy();return false}door=d;d.on('close',()=>{if(door===d)door=null});
      d.on('connection',c=>{c.on('data',m=>{if(m?.hello!==c.metadata?.from||typeof m?.hello!=='string'||m.hello.length>64)return;const now=performance.now();for(const [k,t] of asked)if(now-t>15000)asked.delete(k);
        c.send({list:[...new Set([me,...P.keys(),...asked.keys()])].filter(k=>k!==m.hello).slice(0,12)});if(asked.size<12)asked.set(m.hello,now)});setTimeout(()=>c.close(),8000)});soon();return true}
    catch(e){if(e.message!=='taken')throw e;return false}finally{claiming=false}}
  const knock=()=>new Promise(ok=>{const c=main.connect(DOOR,{serialization:'json',metadata:{from:me}}),t=setTimeout(()=>{c?.close();ok(null)},7000);if(!c)return;c.on('open',()=>c.send({hello:me}));c.on('data',m=>{clearTimeout(t);c.close();ok(Array.isArray(m?.list)?m.list.filter(k=>typeof k==='string'&&k.length<=64).slice(0,12):null)})});
  const quit=()=>{over=true;clearInterval(beat);clearTimeout(timer);removeEventListener('pagehide',leave);door?.destroy();main.destroy()};
  const leave=()=>{if(over)return;for(const q of P.values())post(q,{bye:1});over=true;setTimeout(quit,250)};
  const beat=setInterval(()=>{const now=performance.now();for(const [id,q] of P)if(now-q.at>12000){drop(id,q.c);if(me<id)again(id,0)}
    if(!door&&ready&&![...P.values()].some(q=>q.door)&&![...P.keys()].some(id=>id<me))claim().catch(()=>{});send()},1500);
  let ready=false;
  try{let list=null;
    for(let i=0;i<5&&!list;i++){if(await claim())list=[];else list=await knock()}
    if(!list)throw new Error('slow');
    if(list.length){const got=await Promise.all(list.map(call));if(!got.some(Boolean))throw new Error('blocked')}
  }catch(e){quit();throw e}
  ready=true;addEventListener('pagehide',leave);tell();
  return{id:me,set(p){mine={...mine,...p};soon()},leave}}};
