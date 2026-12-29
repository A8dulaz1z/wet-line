// Wet Line rooms: race friends live. Rooms, lobby, and keeping the other players' cars moving.
// game.js calls WetOnline(api) once at start-up, and asks the object passed to api.setNet() about the race while Friends is open.
// Every player shares one small object ("state"). Nothing is stored: when everybody leaves, the room is gone.
/* exported WetOnline */
const WET_LINK='https://claude.ai/artifact/XMUQL3yfgPsD1HjsJ5Lidq';

/* ---------- Connection: the Claude page's own live rooms ---------- */
// A connection is {link, open(code, on)}; open resolves to {id, set(patch), leave()}, calls on.peers([{id, me, state}]) and on.lost().
// self.WetNet can supply another one (the local test page does).
const wetRooms={link:WET_LINK,ns:null,warm(){return this.ns??=Promise.resolve(self.claude?.use?self.claude.use('room'):null).catch(()=>null)},async open(code,on){
  const slow={},ns=await Promise.race([this.warm(),new Promise(q=>setTimeout(q,25000,slow))]);
  if(ns===slow)throw new Error('slow');if(!ns)throw new Error('unavailable');
  let r;try{r=await ns.join('wl-'+code.toLowerCase())}catch(e){throw new Error(['not_granted','not_permitted','revoked','capability_disabled','capability_removed'].includes(e?.code)?'unavailable':'slow')}
  let id=null,off=null,gone=false;const lost=()=>{if(!gone){gone=true;on.lost()}};
  const tell=list=>{const me=list.find(p=>p.sameTab);if(me)id=me.peer;on.peers(list.filter(p=>p.kind==='viewer').map(p=>({id:p.peer,me:p.sameTab,state:p.presence||{}})))};
  off=r.onPeers(c=>tell(c.peers),lost);
  for(let i=0;i<50&&!id;i++)await new Promise(q=>setTimeout(q,100));
  if(!id){const no=gone;gone=true;off();r.leave().catch(()=>{});throw new Error(no?'unavailable':'slow')}
  return{get id(){return id},set:p=>{r.presence(p).catch(()=>{})},leave(){gone=true;off();r.leave().catch(()=>{})}}}};

function WetOnline(A){
const {$,S,PAINT,TRACKS,CARS,WEATHER,clamp,race,mine}=A;
const V=1,MAX=8,NUMS=[17,4,8,11,22,31,63,77],PAINTS=['Turquoise','Plum','Cobalt','Amber','White','Pink','Indigo','Bronze','Lime','Graphite','Sky','Lilac'];
const LETTERS='ABCDEFGHJKMNPQRSTUVWXYZ23456789',net=()=>self.WetNet||wetRooms;
const clean=s=>String(s??'').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.-]/gu,'').trim().slice(0,12);      // names come from other people: letters, digits and a few signs only
const codeOf=s=>String(s??'').toUpperCase().replace(/^.*#ROOM-/,'').replace(/[^A-Z0-9]/g,'').slice(0,5);
const int=(v,a,b,d)=>Number.isInteger(v)&&v>=a&&v<=b?v:d,num=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b;

let open=false,quick=null,con=null,code='',joining=0,note='',tab='room',peers=[],have={},want=null,syncing=null,loading=false;
let my={v:V,nick:'',pick:0,seq:0},run=null,lastRace='',seen=new Map(),sig='';
const mineP=()=>peers.find(p=>p.me);

/* ---------- Who is here ---------- */
function roster(){                                                        // everyone in the order they came; the first is the host. All players work out the same list
  const l=peers.map(p=>{const s=p.me?my:p.state||{};return{id:p.id,me:p.me,s,seq:int(s.seq,1,1e9,0),nick:clean(s.nick)||'Driver',pick:int(s.pick,0,PAINT.length>11?11:PAINT.length-1,0),v:s.v}}).filter(p=>p.seq&&p.v===V).sort((a,b)=>a.seq-b.seq||(a.id<b.id?-1:1)).slice(0,MAX);
  const used=new Set();for(const p of l){let c=p.pick;for(let i=0;used.has(c)&&i<12;i++)c=(c+1)%12;used.add(c);p.col=c}
  return l}
const host=l=>l[0],amHost=()=>!!host(roster())?.me;
function rules(c){c=c||{};return{tk:int(c.tk,0,TRACKS.length-1,0),car:int(c.car,0,CARS.length-1,0),wx:int(c.wx,0,2,0),laps:[3,5,10].includes(c.laps)?c.laps:3,pw:int(c.pw,0,1,1),md:int(c.md,0,1,1)}}

/* ---------- Bring the track and car in line with the host's choice ---------- */
function goal(){const l=roster(),i=l.findIndex(p=>p.me),c=run?run.cfg:amHost()?want:rules(host(l)?.s.cfg),g=run?run.grid.find(q=>q.me):null;return{...rules(c),col:g?g.col:i<0?my.pick:l[i].col,num:g?g.num:17}}
const same=(a,b)=>Object.keys(b).every(k=>a[k]===b[k]);
function sync(){
  if(syncing)return syncing;
  return syncing=(async()=>{for(let n=0;n<20;n++){if(!open||!con||!run&&A.mode()!=='menu')break;const g=goal();if(same(have,g))break;loading=true;show();
      const car=g.car!==have.car,tk=g.tk!==have.tk,wx=g.wx!==have.wx,skin=car||g.col!==have.col||g.num!==have.num;
      if(car)await A.model(g.car);if(!open)break;
      Object.assign(S,{gm:1,laps:g.laps,pw:g.pw,md:g.md,car:g.car,col:g.col,num:g.num});if(wx){S.wx=g.wx;S.ty=g.wx}
      if(tk){S.tk=g.tk;await A.track(g.tk)}else if(wx)A.weather();
      if(skin)A.garage();have=g;A.refresh()}})().catch(e=>console.error(e)).finally(()=>{syncing=null;loading=false;show()})}

/* ---------- Joining and leaving ---------- */
async function enter(c,made){
  if(con||joining)return;const nick=clean($('fName').value);if(!nick){note='Type your name first.';show();$('fName').focus();return}
  A.save('wl-nick',nick);code=c;note='';const t=++joining;show();
  let q=null;try{q=await net().open(c,{peers:l=>{if(t===joining||con===q){peers=l;changed()}},lost(){if(con===q&&q)leave('The connection to the room was lost. You can join again.')}})}
  catch(e){joining=0;note=e.message==='full'?'Room '+c+' is full. It holds '+MAX+' players.':e.message==='blocked'?'Room '+c+' is there, but this network blocks the connection. Try another network, such as a phone hotspot.':e.message==='unavailable'?'Claude did not let you into rooms on this page. Sign in to Claude with the email address the owner invited, then reload. You can still race alone.':'Friend rooms are not answering right now. Check your internet connection, or try again later. You can still race alone.';show();return}
  await new Promise(q=>setTimeout(q,1300));                                // hear from the others before taking a place in the list
  if(!open||t!==joining){q.leave();joining=0;return}
  const there=peers.filter(p=>!p.me&&p.state.seq);
  if(there.length>=MAX){q.leave();joining=0;peers=[];note='Room '+c+' is full. It holds '+MAX+' players.';show();return}
  con=q;joining=0;my={v:V,nick,pick:int(A.load('wl-fcol',S.col),0,11,0),seq:Math.max(0,...there.map(p=>int(p.state.seq,1,1e9,0)))+1,st:'room',cfg:want};lastRace='';
  if(!made&&!there.length)note='Nobody else is in room '+c+' right now. Stay here: friends appear when they open the game again. If nobody comes, check the code.';
  con.set(my);try{location.hash='room-'+c.toLowerCase()}catch{}
  tab='room';changed();sync()}
function leave(why=''){
  const q=con;con=null;joining=0;peers=[];code='';note=why;if(q)q.leave();if(run){run=null;if(A.mode()!=='menu')A.menu()}
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  if(open)show()}
function put(p){Object.assign(my,p);con?.set(p)}

/* ---------- Something changed in the room ---------- */
function changed(){
  if(!con)return;const l=roster(),h=host(l);for(const p of l)hear(p);if(l.length>1)note='';
  if(h&&!h.me&&h.s.cfg)want=rules(h.s.cfg);else if(h?.me&&my.cfg!==want)put({cfg:want});                 // whoever becomes host next keeps the same race
  const r=h&&!h.me&&h.s.race;if(r&&typeof r.id==='string'&&r.id!==lastRace&&Array.isArray(r.grid)&&r.grid.some(q=>q&&q.id===con.id))begin(r);
  if(A.mode()==='menu'){show();sync()}}
function hear(p){                                                         // a car's position, checked before use
  if(p.me||!run)return;const s=p.s.s;if(!Array.isArray(s)||s[0]!==run.id)return;const o=seen.get(p.id);if(o&&o.raw===s)return;
  const [,t,cum,off,v,dh,ty,pit,k,fin,stops,log]=s,N=A.N();
  if(!num(t,0,1e5)||!num(cum,-N,N*30)||!num(off,-60,60)||!num(v,-30,150)||!num(dh,-7,7)||!num(fin,0,1e5)||o&&t<=o.t&&!(fin&&!o.fin))return;
  const h=o?t-o.t:0,near=h>.02&&h<1.5,sp=(v+(o?.v||0))/2,DS=A.DS();                                             // a: how hard it speeds up; k1: metres along the track for each metre driven (less on the outside of a corner)
  const a=near?clamp((v-o.v)/h,-45,20)*.6+o.a*.4:0,k1=near&&sp>8?clamp((cum-o.cum)*DS/h/sp,.7,1.3)*.3+o.k1*.7:o?o.k1:1;
  seen.set(p.id,{raw:s,at:performance.now(),a,k1,t,cum,off,v,dh,ty:int(ty,0,4,0),pit:int(pit,-1,2,-1),k:int(k,0,30,0),fin,stops:int(stops,0,30,0),log:String(log??'').replace(/[^0-4]/g,'').slice(0,8).split('').map(Number)})}

/* ---------- The race ---------- */
function start(){                                                         // host only
  const l=roster();if(!con||!amHost()||l.length<2||loading||joining)return;
  const id=Math.random().toString(36).slice(2,8),ord=l.map(p=>p).sort(()=>Math.random()-.5),r={id,cfg:want,grid:ord.map((p,i)=>({id:p.id,n:p.nick,c:p.col}))};
  put({race:r,go:''});begin(r)}
async function begin(r){
  lastRace=r.id;const ids=new Set(),grid=r.grid.filter(q=>q&&typeof q.id==='string'&&!ids.has(q.id)&&ids.add(q.id)).slice(0,MAX).map((q,i)=>({id:q.id,me:q.id===con.id,name:clean(q.n)||'Driver',col:int(q.c,0,11,i),num:NUMS[i],slot:i}));
  if(A.mode()!=='menu')A.menu(true);
  const t=run={id:r.id,cfg:rules(r.cfg),grid,made:performance.now(),t0:0,ready:false,fin:0};seen=new Map();sig='';show();
  await syncing;await sync();if(run!==t||!con)return;
  put({st:'race',s:null});A.launch();run.ready=true;run.at=performance.now();put({rdy:r.id});for(const p of roster())hear(p)}
const rivals=()=>run.grid.filter(q=>!q.me),SEAT=i=>rivals()[i];
const rulesNow={
  get racing(){return !!run},
  defs:()=>rivals().map(q=>({name:q.name,col:q.col,num:q.num,id:q.id,seat:q.slot})),
  grid:()=>{let k=0;return run.grid.map(q=>q.me?7:k++)},
  slot:()=>run.grid.find(q=>q.me).slot,
  // the lights wait until everyone has loaded the track
  hold(){const l=roster();if(l.some(p=>(p.me?my:p.s).go===run.id))return false;return performance.now()-run.at<22000},
  green(){run.t0=performance.now()},
  clock:()=>(performance.now()-run.t0)/1000,
  // The others' cars. Each report is a little old, and reports can bunch up or pause on the way. So every car is carried on from its last report
  // to this moment on the race clock, and the drawn car then changes speed to meet that point. It never freezes or jumps for a short silence.
  drive(dt){const N=A.N(),DS=A.DS(),ease=k=>1-Math.exp(-k*dt);
    for(const c of race.cars){const r=seen.get(c.id);if(c.gone){c.off=99;c.v=0;c.pit=null;c.mesh.visible=false;continue}c.mesh.visible=true;if(!r)continue;
      const age=clamp(race.t-r.t,-1.5,4);let go=0,v=Math.max(0,r.v);
      if(r.pit===1)v=0;else if(age<=0)go=v*r.k1*age;
      else for(let t=0;t<age;){const h=Math.min(.05,age-t);t+=h;                                               // speeding up or slowing as last seen, no faster than the track allows; a long silence rolls to a stop
        v=clamp(v+(t<.4?r.a:0)*h,0,Math.max(12,r.pit<0?A.limit(r.cum+go/DS)*1.03:v));if(t>1.5)v*=Math.exp(-1.5*h);go+=v*r.k1*h}
      const cum=r.cum+go/DS,e=(cum-c.cum)*DS,off=r.off+(r.pit<0?clamp(Math.sin(r.dh)*r.v*clamp(age,0,.25),-1.5,1.5):0);
      if(c.fresh!==run.id||Math.abs(e)>150||c.off>60){c.fresh=run.id;c.cum=cum;c.off=off;c.v=v;c.dh=r.dh}
      else{const w=v+clamp(e*2.5,-.6*v-(v<3&&e<-2?6:1),.5*v+12),u=c.v+clamp(w-c.v,-70*dt,45*dt);c.v=v<3&&e<-2?u:Math.max(0,u);c.cum+=c.v*dt/DS;
        c.off+=(off-c.off)*ease(6);const d=r.dh-c.dh;c.dh+=Math.atan2(Math.sin(d),Math.cos(d))*ease(9)}
      c.pit=r.pit<0?null:{st:r.pit,line:r.k*N};c.stops=r.stops;if(r.log.length)c.log=r.log;if(r.fin)c.fin=r.fin;if(c.ty!==r.ty){c.ty=r.ty;A.reband(c)}}},
  status:c=>c.gone?'Out':'Racing',
  back(){if(run){run=null;put({st:'room',s:null})}tab='room';setTimeout(sync,0)},
  show};
function report(){                                                        // our own car, about 20 times a second
  if(!run||!run.ready||!con)return;
  const l=roster();
  if(host(l)?.me&&my.go!==run.id){const inIt=l.filter(p=>run.grid.some(q=>q.id===p.id));if(inIt.every(p=>(p.me?my:p.s).rdy===run.id)&&performance.now()-run.at>600||performance.now()-run.at>16000)put({go:run.id})}
  if(!race.on)return;
  for(const c of race.cars){const p=l.find(q=>q.id===c.id);if(p&&(p.s.st==='race'||p.s.rdy!==run.id&&race.state==='grid'))c.away=0;else{c.away=c.away||performance.now()}c.gone=!!c.away&&(p?performance.now()-c.away>400:performance.now()-c.away>5000)}
  const m=mine,car=A.car,f=(v,n)=>+v.toFixed(n),st=A.st();
  if(race.state!=='grid')put({s:[run.id,f(race.t,3),f(st.cum,3),f(car.off,2),f(car.u,2),f(A.slant(),3),race.wear?m.ty:S.ty,m.pit?m.pit.st:-1,m.pit?Math.round(m.pit.line/A.N()):0,race.fin?f(race.fin,3):0,m.stops,m.log.join('')]});
  if(race.state==='done'){const q=race.cars.map(c=>c.fin+'|'+!!c.gone).join();if(q!==sig){sig=q;A.results(true)}}}
setInterval(report,50);

/* ---------- Screens ---------- */
$('fCards').innerHTML=TRACKS.map((k,i)=>`<button type="button" data-v="${i}">${A.outline(k)}<b>${k.name}</b></button>`).join('');
$('fCars').innerHTML=CARS.map((c,i)=>`<button type="button" data-v="${i}">${c.name}, ${c.era}</button>`).join('');
$('fCols').innerHTML=PAINTS.map((n,i)=>`<button type="button" data-v="${i}" aria-label="${n}" title="${n}"><i style="background:linear-gradient(115deg,${PAINT[i][0]} 62%,${PAINT[i][1]} 62%)"></i></button>`).join('');
const link=()=>net().link?net().link+'#room-'+code.toLowerCase():'';                                          // a copy without its own address shares the code only
function show(){
  if(!open)return;const inside=!!con,l=roster(),h=host(l),lead=!!h?.me,c=lead?want:rules(h?.s.cfg),others=l.filter(p=>!p.me),busy=others.filter(p=>p.s.st==='race');
  $('fOut').hidden=inside;$('ftabs').style.display=inside?'flex':'none';$('fTitle').hidden=inside;$('fGo').hidden=!inside;$('fSum').hidden=!inside;
  for(const t of ['room','race','you']){const on=inside&&t===tab;$('ft-'+t).setAttribute('aria-selected',t===tab);$('ft-'+t).tabIndex=t===tab?0:-1;$('f-'+t).hidden=!on}
  $('fMake').disabled=$('fJoin').disabled=!!joining;$('fMake').textContent=joining?'Connecting':'Create a room';$('fNote').textContent=$('fNote2').textContent=note;
  if(!inside){$('hName').textContent='Friends';$('best').textContent='Up to '+MAX+' players in one room';return}
  $('hName').textContent=loading?'Loading':TRACKS[c.tk].name;$('best').textContent=`${c.laps} laps, ${WEATHER[c.wx].toLowerCase()}, ${CARS[c.car].name}`;
  $('fCode').textContent=code;$('fLink').textContent=link();if(!$('fCopy').dataset.said)$('fCopy').textContent=link()?'Copy invite link':'Copy room code';
  $('fList').replaceChildren(...l.map(p=>{const li=document.createElement('li'),i=document.createElement('i'),b=document.createElement('b'),s=document.createElement('span');i.style.background=PAINT[p.col][0];b.textContent=p.nick+(p.me?' (you)':'');s.textContent=p.s.st==='race'?'Racing':p===h?'Host':'Ready';li.append(i,b,s);if(p.me)li.className='me';return li}));
  $('fGo').disabled=!lead||l.length<2||loading;$('fGo').textContent=loading?'Loading':lead?'Start race':'Waiting';
  $('fSum').textContent=!lead?`${h?.nick||'The host'} starts the race`:l.length<2?'Waiting for a friend to join':busy.length?busy.map(p=>p.nick).join(', ')+' still racing. Starting now ends that race.':l.length+' players here';
  $('fWho').textContent=(lead?'You are the host, so you choose the race for everyone.':`${h?.nick||'The host'} chooses the race for everyone.`)+' Braking help, tyres and aero are your own, in My setup.';
  $('fRaceT').textContent=[TRACKS[c.tk].name,c.laps+' laps',WEATHER[c.wx].toLowerCase(),CARS[c.car].name,c.md?'Arcade':'Sim','tyre wear '+(c.pw?'on':'off')].join(', ')+'.';$('fSet').textContent=lead?'Change race setup':'See race setup';
  $('fMdT').textContent=c.md?'The car brakes and helps everyone through the turns.':'Real grip. Each player chooses braking help and traction control.';
  $('fAid').hidden=!c.md;$('fAid').textContent='Arcade always helps you brake and steer. '+(lead?'To choose braking help and traction control, switch Handling to Sim in Race setup.':'Braking help and traction control can be changed when the host picks Sim.');
  const wing=!!CARS[c.car].kl;$('fAero').disabled=!wing;$('fAero').value=S.aero;$('fAeroV').textContent=!wing?'No wings':(S.aero>0?'+':S.aero<0?'\u2212':'')+Math.abs(S.aero);
  for(const e of document.querySelectorAll('.fseg'))for(const b of e.querySelectorAll('button')){b.setAttribute('aria-pressed',+b.dataset.v===c[e.dataset.k]);b.disabled=!lead}
  const me=l.find(p=>p.me);for(const b of $('fCols').children)b.setAttribute('aria-pressed',+b.dataset.v===(me?me.col:my.pick));
  $('fColT').textContent=me&&me.col!==my.pick?PAINTS[my.pick]+' is taken, so you have '+PAINTS[me.col]+'.':'';
  const w=!!c.pw;for(const b of $('fTy').children)b.hidden=!w&&+b.dataset.v>2;$('fTyM').textContent=w?'Medium':'Slicks'}
for(const e of document.querySelectorAll('.fseg'))e.onclick=v=>{const b=v.target.closest('button');if(!b||!con||!amHost())return;want={...want,[e.dataset.k]:+b.dataset.v};put({cfg:want});show();sync()};
$('fCols').onclick=e=>{const b=e.target.closest('button');if(!b)return;A.save('wl-fcol',+b.dataset.v);put({pick:+b.dataset.v});changed();show()};
const TABS=['room','race','you'];
TABS.forEach((t,i)=>{const b=$('ft-'+t),go=n=>{tab=n;show();A.size();if(n==='race')$('fCards').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'})};b.onclick=()=>go(t);b.onkeydown=e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d){const n=TABS[(i+d+3)%3];go(n);$('ft-'+n).focus()}}});
$('fSet').onclick=()=>$('ft-race').click();$('fMy').onclick=()=>$('ft-you').click();$('fAero').oninput=e=>{S.aero=+e.target.value;A.refresh()};
$('fMake').onclick=()=>{const a=new Uint32Array(5);crypto.getRandomValues(a);enter([...a].map(v=>LETTERS[v%LETTERS.length]).join(''),true)};
$('fOut').onsubmit=e=>{e.preventDefault();const c=codeOf($('fIn').value);if(c.length<5){note='A room code has 5 letters or digits.';show();$('fIn').focus();return}enter(c,false)};
$('fIn').oninput=e=>{const v=e.target.value;if(/#room-/i.test(v)||v.length<=5)e.target.value=codeOf(v)};
$('fGo').onclick=start;$('fLeave').onclick=()=>{leave();A.size()};
$('fCopy').onclick=async()=>{const b=$('fCopy'),l=link();b.dataset.said=1;try{await navigator.clipboard.writeText(l||code);b.textContent=l?'Link copied':'Code copied'}catch{b.textContent=l?'Copy the link below':'Copy the code above'}setTimeout(()=>{delete b.dataset.said;show()},2500)};

function sheets(){$('sheet').hidden=open;$('fsheet').hidden=!open;$('mQuick').setAttribute('aria-pressed',!open);$('mCareer').setAttribute('aria-pressed',false);$('mFriends').setAttribute('aria-pressed',open);
  $('again').hidden=open;$('restart').hidden=open;$('resMenu').className=open?'hotb':'';$('resMenu').textContent=open?'Back to the room':'Back to setup';$('toMenu').textContent=open?'Leave the race':'Back to setup';$('pNote').hidden=!open;$('pNote').textContent=open?'The race goes on while this is open.':noteText;$('pauseT').textContent=open?'Menu':'Paused'}
const noteText=$('pNote').textContent,q0=$('mQuick').onclick,c0=$('mCareer').onclick;let turning=false;
async function enterMode(){if(open||turning||A.mode()!=='menu')return;turning=true;try{if(A.career()){await q0();if(A.career())return}
  open=true;quick={...S};want=rules(S);have={tk:S.tk,car:S.car,wx:S.wx,laps:S.laps,pw:S.pw,md:S.md,col:S.col,num:S.num};note='';net().warm?.();A.setNet(rulesNow);$('fName').value=$('fName').value||A.load('wl-nick','');sheets();show();A.size()}finally{turning=false}}
async function close(){if(!open||turning)return;turning=true;try{await syncing;leave();open=false;const {cam,ln,tc,bh}=S,was={...S};Object.assign(S,quick,{cam,ln,tc,bh});A.setNet(null);sheets();
  await A.model(S.car);if(was.tk!==S.tk)await A.track(S.tk);else if(was.wx!==S.wx)A.weather();if(was.car!==S.car||was.col!==S.col||was.num!==S.num)A.garage();A.refresh();A.size()}finally{turning=false}}
$('mFriends').onclick=enterMode;$('mQuick').onclick=async()=>{if(open)await close();else await q0()};$('mCareer').onclick=async()=>{if(open)await close();if(!open)await c0()};

// an invite link ends in #room-abcde
async function invited(){const m=/^#room-([a-z0-9]{5})$/i.exec(location.hash);if(!m)return;const c=codeOf(m[1]);if(con&&c===code||A.mode()!=='menu')return;if(con)leave();await enterMode();if(!open)return;$('fIn').value=c;note='You are invited to room '+c+'. Type your name and press Join.';show();A.size();($('fName').value?$('fJoin'):$('fName')).focus({preventScroll:true})}
addEventListener('hashchange',invited);invited();
return{get peers(){return roster()},get run(){return run},get code(){return code},seen,start,leave}
}
