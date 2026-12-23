// Wet Line career: one 1960s season. Rules, driver setup, garage and standings.
// game.js calls WetCareer(api) once at start-up, and asks the object passed to api.setCareer() about the race while a career is open.
/* exported WetCareer */
function WetCareer(A){
const {$,S,T,PAINT,TRACKS,NAMES,clamp,race}=A;
const KEY='wl-career',ME=7,MAIN=2,CLASSIC=3,LAPS=3;

/* ---------- Balance: change the numbers here ---------- */
// p power W, m weight kg, mu grip, br brakes. The player's car: level 0 is the worn-out car, level 4 is everything bought.
const UP=[
  {k:'p',name:'Power', v:[262e3,280e3,297e3,313e3,328e3],show:v=>Math.round(v/745.7)+' hp',why:'Faster on the straights'},
  {k:'mu',name:'Grip',  v:[.806,.826,.845,.862,.878],show:v=>Math.round(v*100)+'%',why:'Faster in the corners'},
  {k:'m',name:'Weight',v:[588,570,553,538,524],show:v=>v+' kg',why:'Helps everywhere, a little'},
  {k:'br',name:'Brakes',v:[.78,.86,.93,.99,1.05],show:v=>Math.round(v*100)+'%',why:'Brake later into corners'}];
const COST=[3,4,6,8],START=3,PAY=[8,7,7,6,6,5,5,4],POINTS=[9,6,4,3,2,1,0,0],BONUS=4;   // points: 9-6-4-3-2-1, as used in most of the 1960s
// the rivals' cars get better each round, so standing still means falling back
const FIELD=[[270e3,582,.812,.82],[281e3,572,.824,.86],[291e3,562,.835,.90],[301e3,552,.846,.94],[311e3,543,.856,.97]];
// how many upgrades a normal season has bought by each round. A car that is ahead of this meets faster rivals, so a maxed-out car still has a race on
const PLAN=[1,4,6,9,11];
const LEVEL=[.932,.957,.972],FORM=[0,.006,.010,.013,.014],PACE=[-.008,-.016,0,-.034,-.025,-.043,-.052],BY_TRACK={7:-.006};
const ROUNDS=[
  {tk:8,wx:0,goal:'clean'},{tk:4,wx:0,goal:'beat'},{tk:5,wx:0,goal:'walls'},{tk:7,wx:1,goal:'track'},{tk:2,wx:0,goal:'top3'}];
const GOAL={clean:'Finish without hitting another car',beat:'Finish ahead of '+NAMES[MAIN],walls:'Finish without hitting a wall',track:'Leave the track no more than twice',top3:'Finish in the top three'};

const HUD={clean:'Goal: no contact',beat:'Goal: beat '+NAMES[MAIN],walls:'Goal: no wall hits',track:'Goal: off track 0 of 2',top3:'Goal: top three'};

/* ---------- Flags, helmets, colours ---------- */
const COL=[['Turquoise','#00a79d'],['Cobalt','#3f55d8'],['Sky','#6fc7ee'],['Racing green','#12573a'],['Lime','#8fbf2f'],['Yellow','#f7c81e'],['Orange','#ff5a1f'],['Red','#c8202c'],['Pink','#d94f8a'],['Plum','#7b1f6a'],['Black','#1d2226'],['White','#eef2f1']];
const FLAGS={
  Argentina:['h#74acdf#fff#74acdf','o.5,.5,.12,#f6b40e'],Austria:['h#ed2939#fff#ed2939'],Belgium:['v#1a1a1a#fdda24#ef3340'],Brazil:['h#009739','d#fedd00','o.5,.5,.24,#012169'],China:['h#de2910','s.17,.26,.17,#ffde00','s.35,.12,.05,#ffde00','s.41,.22,.05,#ffde00','s.41,.36,.05,#ffde00','s.35,.46,.05,#ffde00'],
  Czechia:['h#fff#d7141a','t#11457e'],Denmark:['h#c8102e','+.37,.14,#fff'],Estonia:['h#0072ce#1a1a1a#fff'],Finland:['h#fff','+.36,.24,#003580'],France:['v#0055a4#fff#ef4135'],Germany:['h#1a1a1a#dd0000#ffce00'],Hungary:['h#ce2939#fff#477050'],India:['h#ff9933#fff#138808','o.5,.5,.14,#000080','o.5,.5,.11,#fff','o.5,.5,.03,#000080'],Indonesia:['h#ce1126#fff'],Ireland:['v#169b62#fff#ff883e'],Italy:['v#009246#fff#ce2b37'],Japan:['h#fff','o.5,.5,.3,#bc002d'],
  Kazakhstan:['h#00afca','o.5,.45,.2,#fec50c'],Kyrgyzstan:['h#e8112d','o.5,.5,.26,#ffef00','o.5,.5,.13,#e8112d'],Morocco:['h#c1272d','s.5,.52,.26,#006233'],Netherlands:['h#ae1c28#fff#21468b'],Nigeria:['v#008751#fff#008751'],Norway:['h#ba0c2f','+.36,.25,#fff','+.36,.125,#00205b'],Pakistan:['v#fff#01411c#01411c#01411c','c.62,.5,.27,#fff,#01411c','s.74,.36,.08,#fff'],Poland:['h#fff#dc143c'],Romania:['v#002b7f#fcd116#ce1126'],Spain:['h#aa151b#f1bf00#f1bf00#aa151b'],Sweden:['h#006aa7','+.37,.2,#fecc00'],Switzerland:['h#d52b1e','x'],
  Tajikistan:['h#cc0000#cc0000#fff#fff#fff#006600#006600','o.5,.5,.07,#f8c300'],Turkey:['h#e30a17','c.35,.5,.25,#fff,#e30a17','s.56,.5,.125,#fff'],Ukraine:['h#0057b7#ffd700'],'United Arab Emirates':['h#00843d#fff#1a1a1a','l.25,#c8102e'],'United Kingdom':['u'],'United States':['a'],Uzbekistan:['z'],Vietnam:['h#da251d','s.5,.5,.3,#ffff00']};
function flag(g,name,x,y,w,h){
  const F=FLAGS[name];if(!F)return;
  const rect=(c,a,b,q,r)=>{g.fillStyle=c;g.fillRect(x+a*w,y+b*h,q*w,r*h)},poly=(c,p)=>{g.fillStyle=c;g.beginPath();p.forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](x+a*w,y+b*h));g.closePath();g.fill()};
  const disc=(cx,cy,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x+cx*w,y+cy*h,r*h,0,7);g.fill()};
  const star=(cx,cy,r,c)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=(i%2?.382:1)*r*h;g.lineTo(x+cx*w+Math.cos(a)*q,y+cy*h+Math.sin(a)*q)}g.closePath();g.fill()};
  const moon=(cx,cy,r,c,bg)=>{disc(cx,cy,r,c);disc(cx+r*.26*h/w,cy,r*.8,bg)};
  const stroke=(c,l,...p)=>{g.strokeStyle=c;g.lineWidth=l*h;for(const [a,b,q,r] of p){g.beginPath();g.moveTo(x+a*w,y+b*h);g.lineTo(x+q*w,y+r*h);g.stroke()}};
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
  for(const op of F){const k=op[0],a=op.slice(1).split(','),n=a.map(Number);
    if(k==='h'||k==='v'){const c=op.match(/#[0-9a-f]+/g);c.forEach((q,i)=>k==='h'?rect(q,0,i/c.length,1,1/c.length+.02):rect(q,i/c.length,0,1/c.length+.02,1))}
    if(k==='o')disc(n[0],n[1],n[2],a[3]);if(k==='s')star(n[0],n[1],n[2],a[3]);if(k==='c')moon(n[0],n[1],n[2],a[3],a[4]);if(k==='l')rect(a[1],0,0,n[0],1);
    if(k==='t')poly(a[0],[[0,0],[.5,.5],[0,1]]);if(k==='d')poly(a[0],[[.5,.08],[.92,.5],[.5,.92],[.08,.5]]);
    if(k==='+'){rect(a[2],0,.5-n[1]/2,1,n[1]);rect(a[2],n[0]-n[1]*h/w/2,0,n[1]*h/w,1)}
    if(k==='x'){rect('#fff',.5-.3*h/w,.4,.6*h/w,.2);rect('#fff',.5-.1*h/w,.2,.2*h/w,.6)}
    if(k==='u'){rect('#012169',0,0,1,1);stroke('#fff',.2,[0,0,1,1],[1,0,0,1]);stroke('#c8102e',.07,[0,0,1,1],[1,0,0,1]);rect('#fff',0,.33,1,.34);rect('#fff',.5-.17*h/w,0,.34*h/w,1);rect('#c8102e',0,.4,1,.2);rect('#c8102e',.5-.1*h/w,0,.2*h/w,1)}
    if(k==='a'){for(let i=0;i<13;i++)rect(i%2?'#fff':'#b22234',0,i/13,1,1/13+.005);rect('#3c3b6e',0,0,.4,7/13);for(let r=0;r<4;r++)for(let c=0;c<5;c++)star(.05+c*.075,.08+r*.125,.045,'#fff')}
    if(k==='z'){rect('#0099b5',0,0,1,.34);rect('#fff',0,.33,1,.34);rect('#1eb53a',0,.67,1,.33);rect('#ce1126',0,.31,1,.03);rect('#ce1126',0,.66,1,.03);moon(.12,.155,.12,'#fff','#0099b5');[3,4,5].forEach((m,r)=>{for(let c=0;c<m;c++)star(.24+(5-m+c)*.055,.065+r*.09,.034,'#fff')})}}
  g.restore()}
const flagUrl={},flagSrc=n=>{if(!FLAGS[n])return'';if(!flagUrl[n]){const c=document.createElement('canvas');c.width=96;c.height=64;flag(c.getContext('2d'),n,0,0,96,64);flagUrl[n]=c.toDataURL()}return flagUrl[n]};
// a helmet design is a rule for points on a ball: x forward, y up, z to the right
const PATTERN=[['Plain',()=>0],['Stripe',(x,y,z)=>Math.abs(z)<.2],['Twin',(x,y,z)=>{const a=Math.abs(z);return a>.1&&a<.32}],['Band',(x,y)=>y>.3&&y<.56],['Arrow',(x,y,z)=>{const t=y-.2+Math.abs(z)*.8-(1-x)*.12;return t>.16&&t<.5&&x>-.15}],['Checks',(x,y,z)=>y>.26&&y<.62&&(Math.floor(Math.atan2(z,x)*16/Math.PI/2+40)+(y>.44?1:0))%2===0]];
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
function paintHelmet(cv,d){                                             // the preview in the setup form
  const n=cv.width,g=cv.getContext('2d'),im=g.createImageData(n,n),a=rgb(d.ha),b=rgb(d.hb),f=PATTERN[d.pat][1],yaw=.62,tilt=.2,cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){let R=0,G=0,B=0,al=0;for(let s=0;s<4;s++){const u=((i+(s%2)*.5+.25)/n*2-1)*1.04,v=-(((j+(s>>1)*.5+.25)/n*2-1)*1.04)+.08,q=u*u+v*v;if(q>1)continue;const w=Math.sqrt(1-q),y=v*ct+w*st,w1=w*ct-v*st,x=w1*cy+u*sy,z=-u*cy+w1*sy;if(y<-.62)continue;
      const glass=x>.5&&y>-.36&&y<.14&&Math.abs(z)<.82,rim=x>.42&&y>-.42&&y<.2&&Math.abs(z)<.88,c=glass?[26,34,38]:rim?[20,22,24]:f(x,y,z)?b:a,l=.42+.66*Math.max(0,-.45*u+.62*v+.64*w),h=Math.max(0,-.5*u+.6*v+.62*w)**40*(glass?90:120);R+=c[0]*l+h;G+=c[1]*l+h;B+=c[2]*l+h;al++}
    if(al)im.data.set([R/al,G/al,B/al,al*63.75],(j*n+i)*4)}
  g.putImageData(im,0,0)}
function helmetMap(d){return A.tex(1024,512,g=>{const im=g.createImageData(1024,512),a=rgb(d.ha),b=rgb(d.hb),f=PATTERN[d.pat][1];for(let j=0;j<512;j++){const p=(.5-j/512)*Math.PI,y=Math.sin(p),q=Math.cos(p);for(let i=0;i<1024;i++){const t=(i/1024-.5)*2*Math.PI,c=f(Math.cos(t)*q,y,Math.sin(t)*q)?b:a;im.data.set([...c,255],(j*1024+i)*4)}}g.putImageData(im,0,0)})}
let shell=null;
function helmetShape(body){                                              // cut the helmet out of the car model and wrap the design round it
  if(shell)return shell;const at=body.attributes,I=body.index.array,q=body.groups.find(k=>k.materialIndex===7),P=[],Q=[],K=[],U=[],c=[.06,.985,0];
  for(let i=q.start;i<q.start+q.count;i+=3){const us=[];for(let k=0;k<3;k++){const v=I[i+k],x=at.position.getX(v),y=at.position.getY(v),z=at.position.getZ(v),X=x-c[0],Y=y-c[1],l=Math.hypot(X,Y,z);P.push(x,y,z);Q.push(at.normal.getX(v),at.normal.getY(v),at.normal.getZ(v));K.push(at.color.getX(v),at.color.getY(v),at.color.getZ(v));us.push([Math.atan2(z,X)/2/Math.PI+.5,Math.asin(clamp(Y/l,-1,1))/Math.PI+.5])}
    const hi=Math.max(...us.map(u=>u[0]));for(const u of us)U.push(hi-u[0]>.5?u[0]+1:u[0],u[1])}
  shell=new T.BufferGeometry();for(const [n,v,k] of [['position',P,3],['normal',Q,3],['color',K,3],['uv',U,2]])shell.setAttribute(n,new T.Float32BufferAttribute(v,k));return shell}

/* ---------- Saved career ---------- */
let can=true;try{localStorage.setItem('wl-test','1');localStorage.removeItem('wl-test')}catch{can=false}
const fresh=()=>({v:1,begun:false,drv:{name:'',team:'',num:17,flag:'Uzbekistan',pat:1,ha:'#eef2f1',hb:'#c8202c',ca:'#12573a',cb:'#f7c81e'},lvl:1,opt:{md:1,tc:2,bh:1,ln:1},season:1,tokens:START,up:{p:0,mu:0,m:0,br:0},log:[],bought:[],grudge:{n:0,where:''}});
const good=c=>c&&c.v===1&&c.drv&&c.up&&Array.isArray(c.log)&&c.log.every(q=>Array.isArray(q.o)&&q.o.length===8);
const stored=A.load(KEY,null);let C=good(stored)?Object.assign(fresh(),stored):fresh();
const keep=()=>A.save(KEY,C),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const round=()=>C.log.length,over=()=>round()>=ROUNDS.length,now=()=>ROUNDS[Math.min(round(),ROUNDS.length-1)];
const who=i=>i===ME?C.drv.name||'You':NAMES[i],tint=i=>i===ME?C.drv.ca:PAINT[5+i][0],place=n=>n+(['th','st','nd','rd'][n]||'th');
function table(){const t=Array.from({length:8},(_,i)=>({i,p:0,f:Array(8).fill(0)}));for(const r of C.log)r.o.forEach((i,k)=>{t[i].p+=POINTS[k];t[i].f[k]++});
  return t.sort((a,b)=>{if(a.p!==b.p)return b.p-a.p;for(let k=0;k<8;k++)if(a.f[k]!==b.f[k])return b.f[k]-a.f[k];return PACE[b.i]-PACE[a.i]||0})}
const rank=()=>table().findIndex(t=>t.i===ME)+1;
const spec=(lv=C.up)=>{const s=Object.assign({},A.CARS[CLASSIC]);for(const u of UP)s[u.k]=u.v[lv[u.k]];return s};

/* ---------- Race rules, asked by game.js ---------- */
// the rivals' level: the round number, plus catching up if your car is ahead of plan (less after a failed season, so trying again gets easier)
const parts=()=>UP.reduce((s,u)=>s+C.up[u.k],0),era=()=>Math.min(6,round()+Math.max(0,parts()-PLAN[round()])/2.5*(C.season>1?1:.6));
let run=null;                                                           // what has happened in this race
const rules={rub:.012,spec:()=>spec(),
  field(){const q=era(),i=Math.min(3,Math.floor(q)),t=q-i,f=FIELD[i].map((v,k)=>v+(FIELD[i+1][k]-v)*t);return A.rated(Object.assign({},A.CARS[CLASSIC],{p:f[0],m:f[1],mu:f[2],br:f[3]}))},
  grid(){if(!round())return[...PACE.keys()].sort((a,b)=>PACE[b]-PACE[a]).concat(ME);return table().map(t=>t.i).reverse()},
  skill:i=>LEVEL[C.lvl]+FORM[Math.min(4,Math.round(era()))]+PACE[i]+(BY_TRACK[now().tk]||0)+(Math.random()-.5)*.012,
  me:()=>`<span class="nm">${esc(who(ME))}</span>`,
  start(slot){run={slot,hits:0,walls:0,offs:0,main:0,cool:0,wallT:0,off:false,lost:false};const e=$('spon');e.hidden=false;e.className='';e.textContent=HUD[now().goal]},
  // rivals make mistakes, and the main rival defends against a driver who has hit him
  drive(c,gap,off,corner,HW,dt){const out={k:1,line:null};if(c.err>0){c.err-=dt;out.k=.8;out.line=c.errS*(HW-1.6);return out}
    if(corner&&race.t>8&&Math.random()<dt*(.012+Math.max(0,-PACE[c.ix])*.9)*(1-.12*round())){c.err=1+Math.random();c.errS=Math.random()<.5?-1:1}
    if(c.ix===MAIN&&C.grudge.n){const n=C.grudge.n;if(Math.abs(gap)<60)out.k=1+.004*n;if(gap<-9&&gap>-34)out.line=c.off+(off-c.off)*(.3+.2*n)}
    return out},
  touch(c,v){if(!run||race.state!=='race'||v<(c.ix===MAIN&&C.grudge.n?2.5:1.2)||run.cool>0)return;run.cool=1.2;run.hits++;if(c.ix===MAIN)run.main++;
    if(now().goal==='clean'&&!run.lost)lose('Contact, sponsor goal lost');else if(c.ix===MAIN&&run.main===1)A.say(NAMES[MAIN]+' will remember that',2)},
  wall(){if(!run||run.wallT>0)return;run.wallT=1.2;run.walls++;if(now().goal==='walls'&&!run.lost)lose('Into the wall, sponsor goal lost')},
  tick(dt,car,HW){if(!run)return;run.cool-=dt;run.wallT-=dt;const o=Math.abs(car.off);if(!run.off&&o>HW+1.3){run.off=true;run.offs++;if(now().goal==='track'){if(run.offs>2&&!run.lost)lose('Off three times, sponsor goal lost');else if(!run.lost){A.say('Off track, '+run.offs+' of 2 allowed',1.8);$('spon').textContent=HUD.track.replace('0',run.offs)}}}else if(run.off&&o<HW-.5)run.off=false},
  done,back(){run=null},show,load:enter,decal,wear,helmet};
function lose(t){run.lost=true;$('spon').className='lost';A.say(t,2)}
function done(o){
  const r=now(),ids=o.map(c=>c.me?ME:c.ix),p=ids.indexOf(ME)+1,g=r.goal,won=g==='beat'?ids.indexOf(ME)<ids.indexOf(MAIN):g==='top3'?p<4:!run.lost,tok=PAY[p-1]+(won?BONUS:0),old=C.grudge.n;
  C.log.push({o:ids,tok,won});C.tokens+=tok;C.bought=[];
  C.grudge=run.main?{n:Math.min(3,old+Math.min(2,run.main)),where:TRACKS[r.tk].name}:{n:Math.max(0,old-1),where:C.grudge.where};keep();
  const rows=[[`Points for ${place(p)}`,POINTS[p-1]],[`Tokens for ${place(p)}`,'+'+PAY[p-1]],[(won?'Sponsor: ':'Sponsor goal missed: ')+GOAL[g].toLowerCase().replace(NAMES[MAIN].toLowerCase(),NAMES[MAIN]),won?'+'+BONUS:'0']];
  const pos=rank(),say=run.main?`${NAMES[MAIN]}: "You hit me here. I'll be waiting for you."`:old&&!C.grudge.n?`${NAMES[MAIN]}: "Clean race. We're even."`:'';
  $('resC').hidden=false;$('resC').innerHTML=rows.map(([a,b])=>`<p><span>${a}</span><b>${b}</b></p>`).join('')+`<p class="sum"><span>Championship</span><b>${place(pos)}, ${table()[pos-1].p} points</b></p>`+(say?`<p class="say">${say}</p>`:'')+(over()?`<p class="fin">${verdict(pos)}</p>`:'');
  if(over())$('resT').textContent=pos===1?'Champion':pos<4?'Season complete':'Season over';
  $('resMenu').textContent=over()?'See final standings':'Continue to the garage';tab=over()?'season':'garage';run=null}
const verdict=p=>p===1?`${esc(C.drv.team||'Your team')} are 1960s champions. You won it.`:p<4?`You finished ${place(p)}. A top-three finish completes the 1960s.`:`You finished ${place(p)}. You need the top three to complete the 1960s. Keep your car and try again.`;

/* ---------- Paint job ---------- */
function decal(g,tx,ink){const n=C.drv.team.trim();if(n)tx(n.toUpperCase(),.60,.45,Math.min(.105,1.25/n.length),ink);const u=FLAGS[C.drv.flag]&&C.drv.flag;if(u){g.save();g.translate(.30,.60);g.scale(1,-1);flag(g,u,-.0,0,.135,.09);g.restore()}}
const polish=()=>parts()/16;
function wear(g,W,H){let s=5;const r=()=>(s=(s*16807)%2147483647)/2147483647,n=1-Math.min(1,polish()*1.6);if(n<=0)return;
  g.fillStyle=`rgba(96,88,74,${.34*n})`;g.fillRect(0,0,W,H);
  for(let i=0;i<1500*n;i++){const q=(1.5+r()**4*16)*W/2048;g.fillStyle=r()<.55?`rgba(74,44,24,${.25+r()*.45})`:`rgba(190,186,176,${.2+r()*.4})`;g.beginPath();g.ellipse(r()*W,r()*H,q*(1+r()*2),q,r()*3,0,7);g.fill()}
  g.lineCap='round';for(let i=0;i<150*n;i++){const x=r()*W,y=r()*H,l=(10+r()*70)*W/2048;g.strokeStyle=r()<.5?'rgba(215,212,204,.4)':'rgba(40,30,22,.35)';g.lineWidth=(.8+r()*1.6)*W/2048;g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y+(r()-.5)*l*.3);g.stroke()}}
function helmet(g,D,M){M[7].visible=false;const n=1-Math.min(1,polish()*1.6);M[0].clearcoat=1-.75*n;M[0].roughness=.42+.25*n;
  const m=new T.MeshStandardMaterial({map:helmetMap(C.drv),vertexColors:true,roughness:.25,envMapIntensity:1}),o=new T.Mesh(helmetShape(D.hi.body),m);m.map.wrapS=T.RepeatWrapping;o.castShadow=true;M.push(M[12]||new T.MeshStandardMaterial({color:'#14181a'}),m);g.add(o);g.userData.helmet=o}

/* ---------- Screens ---------- */
let open=false,tab='season',quick=null,busy=false,asked=0;
const TABS=['season','garage','driver'];
function go(t){tab=t;show();A.size();$('c-'+t).scrollTop=0}
function apply(){const d=C.drv,r=now();PAINT[12]=[d.ca,d.cb];Object.assign(S,{car:CLASSIC,col:12,num:+d.num||17,gm:1,laps:LAPS,wx:r.wx,ty:r.wx,aero:0,tk:r.tk})}
let laid=-1,sky=-1;
async function enter(){                                                  // put the car on the track of the next round
  apply();busy=true;show();await A.model(CLASSIC,'Loading the car');
  if(!open)return;if(laid!==S.tk){if(!await A.track(S.tk))return;laid=S.tk;sky=S.wx}else if(sky!==S.wx){sky=S.wx;A.weather()}
  A.garage();busy=false;A.refresh();A.size()}
async function start(){if(open||busy)return;open=true;quick=Object.assign({},S);laid=S.tk;sky=S.wx;Object.assign(S,C.opt);A.setCareer(rules);tab=!C.begun?'driver':over()||!round()?'season':'garage';sheets();fill();await enter()}
async function stop(){if(!open||busy)return;open=false;busy=true;const cam=S.cam;Object.assign(S,quick,{cam});A.setCareer(null);sheets();
  $('resC').hidden=true;$('spon').hidden=true;await A.model(S.car);if(laid!==S.tk)await A.track(S.tk);else if(sky!==S.wx)A.weather();A.garage();busy=false;A.refresh();A.size()}
function sheets(){$('sheet').hidden=open;$('csheet').hidden=!open;$('mQuick').setAttribute('aria-pressed',!open);$('mCareer').setAttribute('aria-pressed',open);$('again').hidden=open;$('resMenu').className=open?'hotb':'';$('pNote').hidden=!open;$('toMenu').textContent=open?'Leave the race':'Back to setup';if(!open)$('resMenu').textContent='Back to setup';A.size()}
function show(){
  if(!open)return;for(const k in C.opt)C.opt[k]=S[k];keep();
  const r=now(),k=TRACKS[r.tk],end=over(),b=C.begun;
  $('ctabs').style.display=b?'flex':'none';$('cTitle').hidden=b;$('csum').hidden=!b;if(!b)tab='driver';
  for(const t of TABS){const on=t===tab;$('ct-'+t).setAttribute('aria-selected',on);$('ct-'+t).tabIndex=on?0:-1;$('c-'+t).hidden=!on}
  $('csum').innerHTML=`<b class="num">${C.tokens}</b>${C.tokens===1?'token':'tokens'}`;
  $('cgo').disabled=busy;$('cgo').textContent=busy?'Loading':!b?'Start career':end?'New season':'Race '+(round()+1);
  $('hName').textContent=!b?'1960s':end?'Season over':k.name;$('best').textContent=!b?'One season, five races':end?`You finished ${place(rank())}`:busy?'Loading the track':`Round ${round()+1} of ${ROUNDS.length}. ${(A.length()/1000).toFixed(1)} km, ${LAPS} laps, ${A.WEATHER[r.wx].toLowerCase()}`;
  season(r,end);garage(r,end);driver()}
function season(r,end){
  $('rounds').innerHTML=ROUNDS.map((q,i)=>{const k=TRACKS[q.tk],d=C.log[i],st=d?'done':i===round()?'now':'lock';return `<li class="${st}"${st==='now'?' aria-current="step"':''}>${A.outline(k)}<b>${k.name}</b><span>${d?'You came '+place(d.o.indexOf(ME)+1):st==='now'?'Next race':'Locked'}${!d&&q.wx?', rain':''}</span></li>`}).join('');
  const g=C.grudge,n=NAMES[MAIN],mood=g.n?`He remembers ${g.where}. ${['','He will defend against you.','He will block you and push harder.','He is furious. Expect him in front of you everywhere.'][g.n]} A clean race calms him down.`:'Your main rival, and the one to beat. Hit him and he will remember it.';
  $('brief').innerHTML=end?`<div><h3>Final result</h3><p>${verdict(rank())}</p></div><div><h3>What now</h3><p>${rank()<4?'Later eras are not built yet. A new season keeps your car and tokens, against faster rivals.':'A new season keeps your car and tokens.'}</p></div>`
    :`<div><h3>Sponsor goal, ${BONUS} tokens</h3><p>${GOAL[r.goal]}.</p></div><div><h3>${n}</h3><p>${mood}</p></div><div><h3>Grid</h3><p>${round()?`You start ${place(rules.grid().indexOf(ME)+1)}. The championship leader starts last.`:'You start last. After this race, the championship leader does.'}</p></div><div><h3>Pay</h3><p>${PAY[0]} tokens for a win, down to ${PAY[7]} for last place.</p></div>`;
  $('table').innerHTML=`<caption>${end?'Final standings':'Standings'}</caption>`+table().map((t,i)=>`<tr class="${t.i===ME?'me':''}${i===2?' cut':''}"><td class="num">${i+1}</td><td><i style="background:${tint(t.i)}"></i>${esc(who(t.i))}${t.i===ME&&FLAGS[C.drv.flag]?`<img src="${flagSrc(C.drv.flag)}" alt="${C.drv.flag}">`:''}</td><td class="num">${t.p}</td></tr>`).join('');
  $('cNote').textContent='The top three complete the season. '+saved()}
const saved=()=>can?'Your career is saved in this browser only. Clearing its data deletes the career, and it won\'t appear on your other devices.':'This browser is not letting the game save, so your career will be lost when you close the page.';
const lapT=lv=>A.fmt(A.rated(spec(lv)).PR.t).slice(0,-2);
function garage(r,end){if(tab!=='garage')return;
  $('gTok').textContent=C.tokens+(C.tokens===1?' token':' tokens');$('gLap').textContent=busy||end?'':`Ideal lap at ${TRACKS[r.tk].name}: ${lapT(C.up)}`;$('undo').hidden=!C.bought.length;$('undo').disabled=busy;
  $('parts').innerHTML=UP.map((u,i)=>{const l=C.up[u.k],top=l>3,c=COST[l];return `<li><h3>${u.name}</h3><p>${top?`${u.show(u.v[l])}, as good as it gets`:`${u.show(u.v[l])} to ${u.show(u.v[l+1])}. ${u.why}.`}</p><button data-i="${i}" ${top||C.tokens<c||busy?'disabled':''}>${top?'Done':c+' tokens'}</button><div class="pips" role="img" aria-label="Level ${l} of 4">${[0,1,2,3].map(q=>`<i class="${q<l?'on':''}"></i>`).join('')}</div></li>`}).join('')}
$('parts').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled||busy)return;const u=UP[+b.dataset.i],c=COST[C.up[u.k]];if(!(C.tokens>=c))return;C.tokens-=c;C.up[u.k]++;C.bought.push(u.k);A.garage();A.refresh();$('parts').querySelector(`[data-i="${b.dataset.i}"]`)?.focus({preventScroll:true})};
$('undo').onclick=()=>{const k=C.bought.pop();if(!k||busy)return;C.up[k]--;C.tokens+=COST[C.up[k]];A.garage();A.refresh()};

/* ---------- Driver setup ---------- */
$('cFlag').innerHTML='<option value="">No flag</option>'+Object.keys(FLAGS).map(n=>`<option>${n}</option>`).join('');
$('cPat').innerHTML=PATTERN.map((p,i)=>`<button type="button" data-v="${i}">${p[0]}</button>`).join('');
for(const e of document.querySelectorAll('.sw'))e.innerHTML=COL.map(([n,c])=>`<button type="button" data-v="${c}" aria-label="${n}" title="${n}"><i style="background:${c}"></i></button>`).join('');
function fill(){const d=C.drv;$('cName').value=d.name;$('cTeam').value=d.team;$('cNum').value=d.num;$('cFlag').value=d.flag}
function driver(){const d=C.drv;for(const b of $('cPat').children)b.setAttribute('aria-pressed',+b.dataset.v===d.pat);for(const e of document.querySelectorAll('.sw'))for(const b of e.children)b.setAttribute('aria-pressed',b.dataset.v===d[e.dataset.c]);for(const b of $('cLvl').children)b.setAttribute('aria-pressed',+b.dataset.v===C.lvl);
  paintHelmet($('helC'),d);$('cFlagI').src=flagSrc(d.flag)||'data:,';$('cFlagI').hidden=!FLAGS[d.flag];$('cSave').textContent=saved();$('wipe').hidden=!C.begun;$('wipe').textContent=asked?'Tap again to delete it for good':'Delete this career'}
const TAKEN=[4,8,11,22,31,63,77];
function check(){const n=$('cNum').value.trim(),t=TAKEN.indexOf(+n);const e=!/^[1-9]\d?$/.test(n)?'Pick a number from 1 to 99.':t>=0?`${NAMES[t]} already has ${+n}. Pick another.`:!C.drv.name.trim()?'Give your driver a name.':'';return e}
let late=0;const repaint=()=>{clearTimeout(late);late=setTimeout(()=>{if(open&&!busy&&!$('menu').hidden){apply();A.garage()}},350)};
$('cName').oninput=e=>{C.drv.name=e.target.value.trimStart();$('cErr').textContent='';keep()};
$('cTeam').oninput=e=>{C.drv.team=e.target.value.trimStart();keep();repaint()};
$('cNum').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'');const w=check();$('cErr').textContent=w&&!w.startsWith('Give')?w:'';if(!w||w.startsWith('Give')){C.drv.num=+e.target.value;keep();repaint()}};
$('cNum').onblur=()=>{if(C.begun&&check()){$('cNum').value=C.drv.num;$('cErr').textContent=''}};
$('cFlag').onchange=e=>{C.drv.flag=e.target.value;show();repaint()};
$('cPat').onclick=e=>{const b=e.target.closest('button');if(b){C.drv.pat=+b.dataset.v;show();repaint()}};
for(const s of document.querySelectorAll('.sw'))s.onclick=e=>{const b=e.target.closest('button');if(b){C.drv[s.dataset.c]=b.dataset.v;show();repaint()}};
$('cLvl').onclick=e=>{const b=e.target.closest('button');if(b){C.lvl=+b.dataset.v;show()}};
$('c-driver').firstElementChild.onsubmit=e=>e.preventDefault();
$('wipe').onclick=()=>{if(!asked){asked=1;driver();setTimeout(()=>{asked=0;if(open)driver()},4000);return}asked=0;C=fresh();fill();tab='driver';enter()};
TABS.forEach((t,i)=>{const b=$('ct-'+t);b.onclick=()=>go(t);b.onkeydown=e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d){const n=TABS[(i+d+3)%3];go(n);$('ct-'+n).focus()}}});
$('cgo').onclick=()=>{if(busy)return;
  if(!C.begun){const w=check();if(w){$('cErr').textContent=w;(w.startsWith('Give')?$('cName'):$('cNum')).focus();return}C.begun=true;go('season');return}
  if(over()){C.season+=rank()<4?1:0;C.log=[];C.bought=[];C.grudge={n:0,where:''};go('season');enter();return}
  if(!C.drv.name.trim()){go('driver');$('cErr').textContent='Give your driver a name.';$('cName').focus();return}
  clearTimeout(late);apply();A.garage();A.refresh();A.launch()};
$('mCareer').onclick=start;$('mQuick').onclick=stop;
}
