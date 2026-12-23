// Wet Line: physics, scenery, rivals and interface. Car models live in cars/, circuit shapes in tracks.json.
(async()=>{
const $=i=>document.getElementById(i),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),T=THREE;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,touchy=matchMedia('(pointer:coarse)').matches;
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const S=Object.assign({wx:0,ty:0,aero:5,tc:2,ln:1,bh:1,md:1,tk:0,num:17,gm:1,laps:3,diff:1,car:0,col:0,pw:1},load('wl-setup',{}));
const fmt=t=>{const ms=Math.round(t*1000),m=Math.floor(ms/60000),s=ms%60000;return m+':'+String(Math.floor(s/1000)).padStart(2,'0')+'.'+String(s%1000).padStart(3,'0')};

/* ---------- Track: centre line, racing line ---------- */
const bar=$('load'),busy=(t,f)=>{if(bar){bar.firstElementChild.textContent=t;bar.lastElementChild.style.width=Math.round(f*100)+'%'}};
async function grab(url,size,note){const q=await fetch(url);if(!q.ok)throw new Error(url+' '+q.status);if(!q.body||!note)return q.json();const rd=q.body.getReader(),parts=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;busy(note,Math.min(1,n/size))}return JSON.parse(await new Blob(parts).text())}
// layouts: centre line every 10 m, start line first, heading along +x (see credits.txt for the sources)
const META=[
 {txt:'Down to the bottom of a valley, up the famous wall, then a long climb through the forest.',land:'green',pit:60,trees:1500,bush:700,run:15,kerb:['#d9262b','#f4f6f5']},
 {txt:'Fast and flowing. Quick left-rights where lifting costs you the lap.',land:'green',pit:60,trees:700,bush:600,run:17,kerb:['#1f4fa8','#f4f6f5']},
 {txt:'Flat out in the desert, ducking under the old banked oval. Three chicanes. Try low aero.',land:'sand',trees:0,bush:420,run:16,kerb:['#d9262b','#f4f6f5'],oval:3560},
 {txt:'Two kilometres flat out, then a steep squeeze up beside the old fortress wall.',land:'city',city:1,pit:-60,trees:200,bush:60,run:0,kerb:['#0f9c9b','#f4f6f5'],castle:[2470,3230,-1]},
 {txt:'Drops away at the first turn, then climbs all the way back to the line.',land:'green',trees:700,bush:600,run:14,kerb:['#e8a200','#1c5a3c'],domes:1},
 {txt:'Up the hill, down to the hairpin, through the tunnel and along the harbour. No room for mistakes.',land:'old',city:1,trees:90,bush:60,run:0,kerb:['#d9262b','#f4f6f5'],domes:1,sea:[1590,3190,-1],tun:[1660,2140]},
 {txt:'Round the lake. Long straights into heavy stops, walls close at the exits.',land:'green',pit:-30,trees:1200,bush:500,run:8,kerb:['#d9262b','#f4f6f5'],lake:1},
 {txt:'Up and down over the dunes, with two steeply banked corners.',land:'sand',trees:0,bush:900,run:10,kerb:['#e2622a','#f4f6f5'],bank:[[900,.25],[4080,.29]]},
 {txt:'Straight up the mountain to the second stop, then fast downhill bends home.',land:'green',trees:1400,bush:400,run:15,kerb:['#d9262b','#f4f6f5']},
 {txt:'Under the lights. Heavy braking and plenty of room to race.',land:'sand',trees:0,bush:200,run:18,kerb:['#1f4fa8','#f4f6f5'],night:1}];
const TRACKS=(await grab('tracks.json',75000,'Loading tracks')).map((t,i)=>({...t,...META[i]}));
if(!TRACKS[S.tk])S.tk=0;
let PIT={s:1,a0:0,a1:0,a2:0,a3:0,c:0,e0:new Map()};
let HY,SL,KV,BK,ROOM,GR0,SEA=null,LAKES=[],TUN=null,RISE=0;
let LEN,N,DS,HW,WALL,TRAP,X=[],Z=[],TX=[],TZ=[],K=[],OFF,LX,LZ,LK,LD,HAIR=0,EDGE,MID=[0,0];const TURNS=[],w=i=>((i%N)+N)%N,turnAt=i=>TURNS.findIndex(t=>i>=t.a-30&&i<=t.b+6);
const curv=(x,z,i,s=2)=>{const a=w(i-s),b=w(i+s),ax=x[i]-x[a],az=z[i]-z[a],bx=x[b]-x[i],bz=z[b]-z[i],cx=x[b]-x[a],cz=z[b]-z[a];return 2*(ax*bz-az*bx)/(Math.hypot(ax,az)*Math.hypot(bx,bz)*Math.hypot(cx,cz))};
function layTrack(){const k=TRACKS[S.tk],V=[];for(let i=0;i<k.p.length;i+=2)V.push(new T.Vector3(k.p[i],0,k.p[i+1]));const curve=new T.CatmullRomCurve3(V,true,'centripetal');curve.arcLengthDivisions=V.length*6;
 LEN=curve.getLength();N=Math.round(LEN/3);DS=LEN/N;HW=k.hw;WALL=HW+(k.city?2.4:9);TRAP=HW+4;const P=curve.getSpacedPoints(N).slice(0,N);X=P.map(p=>p.x);Z=P.map(p=>p.z);TX=[];TZ=[];K=[];
 for(let i=0;i<N;i++){const a=w(i-1),b=w(i+1),dx=X[b]-X[a],dz=Z[b]-Z[a],l=Math.hypot(dx,dz);TX[i]=dx/l;TZ[i]=dz/l}
 for(let i=0;i<N;i++)K[i]=curv(X,Z,i);
 OFF=new Float64Array(N);LX=X.slice();LZ=Z.slice();const lim=HW-1.6;
 // racing line: minimise bending within the track width, coarse to fine
 for(const st of [32,16,8,4,2,1])for(let it=0;it<240;it++)for(let i=0;i<N;i++){
  const a=w(i-2*st),b=w(i-st),c=w(i+st),d=w(i+2*st),gx=LX[a]-4*LX[b]+6*LX[i]-4*LX[c]+LX[d],gz=LZ[a]-4*LZ[b]+6*LZ[i]-4*LZ[c]+LZ[d];
  OFF[i]=clamp(OFF[i]-(gx*-TZ[i]+gz*TX[i])/9,-lim,lim);LX[i]=X[i]-TZ[i]*OFF[i];LZ[i]=Z[i]+TX[i]*OFF[i]}
 LK=LX.map((_,i)=>curv(LX,LZ,i,3));LD=LX.map((_,i)=>Math.hypot(LX[w(i+1)]-LX[i],LZ[w(i+1)]-LZ[i]));
 HAIR=0;for(let i=0;i<N;i++)if(Math.abs(LK[i])>Math.abs(LK[HAIR]))HAIR=i;
 // numbered turns: stretches that bend one way, with their tightest point
 TURNS.length=0;let q=null;for(let i=0;i<N;i++){const c=LK[i],sg=Math.abs(c)>1/260?Math.sign(c):0;if(sg&&q&&q.sg===sg&&i-q.b<12){q.b=i;if(Math.abs(c)>Math.abs(LK[q.ap]))q.ap=i}else if(sg){q={a:i,b:i,ap:i,sg};TURNS.push(q)}}
 for(let i=TURNS.length-1;i>=0;i--)if(TURNS[i].b-TURNS[i].a<7)TURNS.splice(i,1);
 // barriers: further back on the outside of turns, but never into another stretch of track
 EDGE={'-1':new Float64Array(N).fill(WALL),'1':new Float64Array(N).fill(WALL)};
 if(k.run)for(const t of TURNS)for(let j=t.a-34;j<=t.b+26;j++){const i=w(j),e=EDGE[-t.sg],f=Math.min(1,(j-t.a+34)/22,(t.b+26-j)/22);e[i]=Math.max(e[i],WALL+k.run*Math.max(0,f*f*(3-2*f)))}
 for(const s of [-1,1]){const cap=new Float64Array(N).fill(99);for(let i=0;i<N;i++){for(let j=0;j<N;j+=2){const g=Math.abs(j-i),ar=Math.min(g,N-g);if(ar<14)continue;const dx=X[j]-X[i],dz=Z[j]-Z[i];if(Math.abs(dx)>80||Math.abs(dz)>80)continue;const d=Math.hypot(dx,dz);if((-dx*TZ[i]+dz*TX[i])*s>d*.35&&d<ar*DS*.8)cap[i]=Math.min(cap[i],d/2-.6)}if(K[i]*s>0)cap[i]=Math.min(cap[i],Math.max(WALL,.7/(K[i]*s)))}
  const e=EDGE[s],m=e.map((_,i)=>{let v=99;for(let o=-5;o<=5;o++)v=Math.min(v,cap[w(i+o)]);return v});for(let i=0;i<N;i++){let v=0;for(let o=-4;o<=4;o++)v+=Math.min(e[w(i+o)],m[w(i+o)]);EDGE[s==1?'t1':'t0']??=new Float64Array(N);EDGE[s==1?'t1':'t0'][i]=Math.max(HW+1.9,v/9)}}
 EDGE={'-1':EDGE.t0,'1':EDGE.t1};
 {const s=S.tk===4||S.tk===3?-1:1,c=(k.pit||0)/DS,a=m=>Math.round(c+m/DS);PIT={s,c,a0:a(-165),a1:a(-90),a2:a(90),a3:a(165),e0:new Map()};   // pit lane beside the start line, moved along where a corner is close
  const sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};for(let j=PIT.a0;j<=PIT.a3;j++){const i=w(j),e=EDGE[s][i];PIT.e0.set(j,e);EDGE[s][i]=e+(Math.max(e,HW+10.3)-e)*Math.min(sm((j-PIT.a0)/(PIT.a1-PIT.a0)),sm((PIT.a3-j)/(PIT.a3-PIT.a2)))}}
 MID=[(Math.min(...X)+Math.max(...X))/2,(Math.min(...Z)+Math.max(...Z))/2];heights(k)}
/* ---------- Hills: heights from real laps, a terrain around them ---------- */
const smooth=t=>{t=t<0?0:t>1?1:t;return t*t*(3-2*t)};let CELL=new Map(),GD0,GW,GH,GX,GZ,GM=0,GF=0,OTH;const GC=40;
function heights(k){const h=k.h,m=h.length,sm=a=>a.map((_,i)=>(a[w(i-1)]+2*a[i]+a[w(i+1)])/4);
 HY=new Float64Array(N);for(let i=0;i<N;i++){const f=i/N*m,j=Math.floor(f),t=f-j,a=h[(j+m-1)%m],b=h[j%m],c=h[(j+1)%m],d=h[(j+2)%m];HY[i]=b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))}HY=sm(HY);
 SL=HY.map((_,i)=>(HY[w(i+1)]-HY[w(i-1)])/(2*DS));KV=sm(HY.map((_,i)=>(HY[w(i+3)]-2*HY[i]+HY[w(i-3)])/(9*DS*DS)));RISE=Math.max(...HY)-Math.min(...HY);
 BK=new Float64Array(N);for(const [q,g] of k.bank||[]){const i=Math.round(q/DS),t=TURNS.reduce((a,b)=>Math.abs(b.ap-i)<Math.abs(a.ap-i)?b:a);for(let j=t.a-24;j<=t.b+24;j++)BK[w(j)]=-t.sg*g*Math.min(smooth((j-t.a+24)/26),smooth((t.b+24-j)/26))}
 TUN=k.tun?k.tun.map(q=>Math.round(q/DS)):null;LAKES=[];
 SEA=k.sea?{a:Math.round(k.sea[0]/DS),b:Math.round(k.sea[1]/DS),s:k.sea[2]}:null;if(SEA)SEA.y=Math.min(...HY)-1.7;
 // look-up cells of 50 m, and the distance to the next stretch of track on each side
 CELL=new Map();for(let i=0;i<N;i++){const q=Math.floor(X[i]/50)*4096+Math.floor(Z[i]/50);CELL.has(q)?CELL.get(q).push(i):CELL.set(q,[i])}
 ROOM={};OTH={};for(const s of [-1,1]){const a=new Float64Array(N).fill(100),o=HY.slice();for(let i=0;i<N;i++)for(let j=0;j<N;j+=2){const g=Math.abs(j-i),ar=Math.min(g,N-g);if(ar<14)continue;const dx=X[j]-X[i],dz=Z[j]-Z[i];if(dx>200||dx<-200||dz>200||dz<-200)continue;const d=Math.hypot(dx,dz);if((-dx*TZ[i]+dz*TX[i])*s>d*.35&&d<ar*DS*.8&&d/2<a[i]){a[i]=d/2;o[i]=HY[j]}}ROOM[s]=a;OTH[s]=sm(sm(o))}
 // wide view: a smooth sheet through all track heights
 const M=660;GX=Math.min(...X)-M;GZ=Math.min(...Z)-M;GW=Math.ceil((Math.max(...X)+M-GX)/GC)+2;GH=Math.ceil((Math.max(...Z)+M-GZ)/GC)+2;GR0=new Float32Array(GW*GH);GD0=new Float32Array(GW*GH);GM=HY.reduce((a,b)=>a+b)/N;GF=SEA?SEA.y-3:GM;
 for(let a=0;a<GW;a++)for(let b=0;b<GH;b++){const x=GX+a*GC,z=GZ+b*GC;let p=0,q=0,m2=1e12;for(let j=0;j<N;j+=5){const d=(x-X[j])**2+(z-Z[j])**2,e=1/((d+900)*(d+900));p+=e*HY[j];q+=e;if(d<m2)m2=d}GR0[a*GH+b]=p/q;GD0[a*GH+b]=Math.sqrt(m2)}}
const hs=(i,o)=>HY[i]+BK[i]*clamp(o,-HW-1.1,HW+1.1),lean=i=>-BK[i]*Math.sign(LK[i]),tunnel=i=>!!TUN&&w(i)>=TUN[0]-2&&w(i)<=TUN[1]+2;
const bil=(A,x,z)=>{const u=clamp((x-GX)/GC,0,GW-1.001),v=clamp((z-GZ)/GC,0,GH-1.001),a=u|0,b=v|0,p=u-a,q=v-b;return(A[a*GH+b]*(1-q)+A[a*GH+b+1]*q)*(1-p)+(A[a*GH+GH+b]*(1-q)+A[a*GH+GH+b+1]*q)*p};
function near(x,z){const cx=Math.floor(x/50),cz=Math.floor(z/50);let b=-1,m=1e12;for(let r=0;r<=2;r++){for(let a=-r;a<=r;a++)for(let c=-r;c<=r;c++){if(Math.max(Math.abs(a),Math.abs(c))!==r)continue;const l=CELL.get((cx+a)*4096+cz+c);if(l)for(const j of l){const d=(x-X[j])**2+(z-Z[j])**2;if(d<m){m=d;b=j}}}if(b>=0&&m<(r*50)**2)break}return b}
// height of the surface at track position j + distance along, sideways o
function along0(j,x,z){const ex=x-X[j],ez=z-Z[j],al=clamp((ex*TX[j]+ez*TZ[j])/DS,-1,1),o=-ex*TZ[j]+ez*TX[j],n=w(j+(al<0?-1:1)),t=Math.abs(al);return[hs(j,o)*(1-t)+hs(n,o)*t,o]}
const wild=(x,z)=>Math.sin(x*.0071+z*.0043)*.5+Math.sin(z*.0113-x*.0031+2)*.32+Math.sin(x*.019+z*.017+4)*.18;
const inSea=(j,s)=>SEA&&s===SEA.s&&j>=SEA.a&&j<=SEA.b;
function sea(x,z,m=0){if(!SEA)return false;let b=0,q=1e12;for(let j=0;j<N;j+=3){const d=(x-X[j])**2+(z-Z[j])**2;if(d<q){q=d;b=j}}return inSea(b,-(x-X[b])*TZ[b]+(z-Z[b])*TX[b]<0?-1:1)&&Math.sqrt(q)>EDGE[SEA.s][b]+4-m}
function lift(x,z){const j=near(x,z),TK=TRACKS[S.tk];let d=bil(GD0,x,z);
 const amp=TK.city?0:TK.land==='green'?15:9,edge=smooth(Math.min(x-GX,z-GZ,GX+(GW-2)*GC-x,GZ+(GH-2)*GC-z)/260),far=GF+(bil(GR0,x,z)+(wild(x,z)+.35)*amp*smooth((d-90)/240)-GF)*edge;let y=far;
 if(j>=0){const [h0,o]=along0(j,x,z),s=o<0?-1:1,E=EDGE[s][j]+1;d=Math.hypot(x-X[j],z-Z[j]);if(d<=E)return h0;const room=ROOM[s][j],q=smooth((room-38)/20);
  y=h0+(far-h0)*smooth((d-E)/clamp(room-E-.5,2,75));if(q<1)y=Math.min(h0,OTH[s][j])*(1-q)+y*q;
  if(inSea(j,s))y+=(SEA.y-4-y)*smooth((d-E-3)/4)}
 else if(SEA&&sea(x,z))y=SEA.y-4;
 for(const l of LAKES){const e=Math.hypot(x-l[0],z-l[1])-l[2];if(e<34)y=(l[3]-2.4)+(y-l[3]+2.4)*smooth((e+4)/38)}
 return y}
function terrain(TK){const st=touchy?21:13,x0=GX+30,z0=GZ+30,nx=Math.floor(((GW-2)*GC-60)/st),nz=Math.floor(((GH-2)*GC-60)/st),p=[],uv=[],ix=[],put=(x,y,z)=>{p.push(x,y,z);uv.push(x/9000,z/9000);return p.length/3-1};
 for(let a=0;a<=nx;a++)for(let b=0;b<=nz;b++){const x=x0+a*st,z=z0+b*st;let y=lift(x,z);const j=near(x,z);if(j>=0){const [h0,o]=along0(j,x,z),s=o<0?-1:1,d=Math.hypot(x-X[j],z-Z[j]);if(d<EDGE[s][j]+17)y=Math.min(y,h0)-.9}put(x,y,z)}
 for(let a=0;a<nx;a++)for(let b=0;b<nz;b++){const q=a*(nz+1)+b;ix.push(q,q+1,q+nz+1,q+1,q+nz+2,q+nz+1)}
 // out to the horizon
 {const a=x0,b=z0,c=x0+nx*st,d=z0+nz*st,y=GF,F=4600,o=[[a-F,b-F],[c+F,b-F],[c+F,d+F],[a-F,d+F]].map(v=>put(v[0],y,v[1])),n=[[a,b],[c,b],[c,d],[a,d]].map(v=>put(v[0],y,v[1]));for(let k=0;k<4;k++){const l=(k+1)%4;ix.push(o[k],n[k],o[l],o[l],n[k],n[l])}}
 // the verge beside the track follows the surface exactly
 for(const s of [-1,1]){const rows=[];for(let i=0;i<N;i++){const e=EDGE[s][i],lim=Math.min(ROOM[s][i],K[i]*s>0?.88/(K[i]*s):1e9),os=[HW-.3,HW+1.1,e*.5+(HW+1.1)*.5,e,e+1,e+5,e+10,e+17].map(o=>s*Math.max(HW-.3,Math.min(o,lim)));rows.push(os.map((o,k)=>{const x=X[i]-TZ[i]*o,z=Z[i]+TX[i]*o;return put(x,k<4?hs(i,o)-.012:lift(x,z)-.012,z)}))}
  for(let i=0;i<N;i++){const a=rows[i],b=rows[w(i+1)];for(let k=0;k<7;k++)s<0?ix.push(a[k],b[k],a[k+1],b[k],b[k+1],a[k+1]):ix.push(a[k],a[k+1],b[k],b[k],a[k+1],b[k+1])}}
 ground.geometry.dispose();const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();const n=g.attributes.normal;for(let i=0;i<n.count;i++)if(n.getY(i)<0)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));ground.geometry=g;ground.material.side=T.DoubleSide}
function water(TK,box,std,occ,gapTo){const wm=std('#1f6f7d',.08,{metalness:.1}),disc=(r,x,y,z)=>{const m=new T.Mesh(new T.CircleGeometry(r,56),wm);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);wd.add(m)};
 if(SEA)disc(4300,MID[0],SEA.y,MID[1]);
 if(TK.lake){const sp=[],lv=Math.min(...HY)-1;for(let x=Math.min(...X);x<Math.max(...X);x+=25)for(let z=Math.min(...Z)-160;z<Math.max(...Z)+160;z+=25){const d=gapTo(x,z);if(d>70)sp.push([x,z,d])}sp.sort((a,b)=>b[2]-a[2]);const got=[];for(const q of sp){if(got.length>9)break;if(got.some(o=>Math.hypot(o[0]-q[0],o[1]-q[1])<o[2]*.55))continue;got.push(q);const r=Math.min(q[2]-WALL-42,260);if(r<14)continue;LAKES.push([q[0],q[1],r,lv]);disc(r+22,q[0],lv+got.length*.002,q[1]);occ.push([q[0],q[1],r+9])}}}
// a flat patch laid on the road
function decal(x,z,h,a,b,y,mat){const p=[],uv=[],ix=[],c=Math.cos(h),s=Math.sin(h),nb=b>3?8:1,na=a>2?2:1;for(let i=0;i<=na;i++)for(let k=0;k<=nb;k++){const f=(i/na-.5)*a,o=(k/nb-.5)*b,X0=x+c*f-s*o,Z0=z+s*f+c*o;p.push(X0,lift(X0,Z0)+y,Z0);uv.push(i/na,k/nb)}for(let i=0;i<na;i++)for(let k=0;k<nb;k++){const q=i*(nb+1)+k;ix.push(q,q+1,q+nb+1,q+1,q+nb+2,q+nb+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();mat.side=T.DoubleSide;const m=new T.Mesh(g,mat);m.receiveShadow=true;return m}
// height, slope ahead and slope to the right for something at x,z heading h; i is the last known track position
function pose(x,z,h,i){let b=w(i),m=1e12;for(let k=-14;k<=14;k++){const j=w(i+k),d=(x-X[j])**2+(z-Z[j])**2;if(d<m){m=d;b=j}}const [y,o]=along0(b,x,z),r=h-Math.atan2(TZ[b],TX[b]),c=Math.cos(r),s=Math.sin(r),al=clamp(((x-X[b])*TX[b]+(z-Z[b])*TZ[b])/DS,-1,1),n=w(b+(al<0?-1:1)),t=Math.abs(al),sl=SL[b]*(1-t)+SL[n]*t,k=Math.abs(o)<HW+1.1?BK[b]*(1-t)+BK[n]*t:0;return{y,i:b,a:sl*c+k*s,b:k*c-sl*s}}
layTrack();

/* ---------- Career ---------- */
let NET=null;                                                         // rooms while Friends is open, null otherwise. See online.js
let CZ=null;                                                          // career rules while a career is open, null in Quick Race. See career.js

/* ---------- Car physics ---------- */
// mass kg, power W, downforce, drag, grip, throttle response, engine pitch, gear count
const CARS=[
 {name:'Lochin',era:'Today',tcam:[.42,1.08],pipe:[2.35,.5],m:800,p:600e3,kl:1,kd:1,mu:1,lag:3.5,hz:1,txt:'Our own modern car. Heavy and planted, with the most downforce.'},
 {name:'V10',era:'2000s',tcam:[.42,1.2],pipe:[1.4,.62],m:610,p:640e3,kl:.8,kd:.92,mu:.98,lag:4.5,hz:1.5,txt:'Small, light and screaming. Changes direction fastest.'},
 {name:'Turbo',era:'1980s',tcam:[.3,1.12],pipe:[2,.48],m:570,p:760e3,kl:.62,kd:1.08,mu:.93,lag:1.5,hz:.9,txt:'Brutal power that arrives late. Get on the throttle early, but gently.'},
 {name:'Classic',era:'1960s',tcam:[.3,1.24],pipe:[2.65,.56],m:530,p:310e3,kl:0,kd:.6,mu:.86,lag:3,hz:.7,txt:'No wings, skinny tyres. Slow it down and be smooth.'}];
const PAINT=[['#00a79d','#ff5a1f'],['#7b1f6a','#8fe3c0'],['#3f55d8','#f7d774'],['#f0a800','#5a1f52'],['#eef2f1','#00857d'],['#d94f8a','#fff1c9'],['#3b2f7f','#ffb03b'],['#8a5a2b','#9fe3ff'],['#8fbf2f','#3a2a4f'],['#2a2f36','#e64fd0'],['#6fc7ee','#b0304a'],['#b8a7e8','#1f5c4a']];
let M=800,POW=600e3,IZ=1250,BRK=1;const G=9.81,LA=1.75,LB=1.65,L=LA+LB;
const MU=[[1.75,1.05,.68],[1.5,1.36,1.02],[1.32,1.28,1.2]],TB=[0,1,2,0,0];           // [tyre][weather]
const phys=(s,c=CZ?CZ.spec():CARS[s.car])=>{const a=c.kl?s.aero:0;M=c.m;POW=c.p;IZ=1250*c.m/800;BRK=c.br||1;return{mu:MU[TB[s.ty]][s.wx]*1.04*c.mu*(s.md?1.38:1),kl:(2.4+.1*a)*c.kl,kd:(.86+.04*a+.0022*a*a)*c.kd}};
const slow=v=>1+.32*Math.max(0,1-v/38);   // extra mechanical grip when slow, fades out by 137 km/h
let F=phys(S);
function profile(f,grip=.96){                                        // ideal speed along the racing line
  const v=new Float64Array(N),mu=f.mu*grip,flat=Math.cbrt(POW/f.kd),top=flat*1.07;
  const push=(i,u)=>Math.max(.25*G,G+KV[i]*u*u+Math.abs(LK[i])*u*u*lean(i))+f.kl*u*u/M;      // load per kg: a dip or a banked bend presses the car down, a crest lifts it
  for(let i=0;i<N;i++){const k=Math.abs(LK[i]),b=lean(i);let u=30;for(let n=0;n<12;n++){const a=mu*slow(u)*(1-.09*clamp((u-25)/45,0,1))*push(i,u)+G*b;u=.5*u+.5*(k>1e-5?Math.min(top,Math.sqrt(Math.max(9,a/k))):top)}v[i]=u}
  const cor=v.slice();
  const lat=(i,u)=>{const m=mu*push(i,u),a=Math.max(0,u*u*Math.abs(LK[i])-G*lean(i))/m;return m*Math.sqrt(Math.max(0,1-a*a))};
  for(let j=2*N;j>0;j--){const i=w(j-1),n=w(j),u=v[n];v[i]=Math.min(v[i],Math.sqrt(u*u+2*LD[i]*Math.max(1,.8*BRK*lat(n,u)+f.kd*u*u/M+G*SL[n])))}
  // fastest you can be here and still make every corner ahead; not limited by top speed, so straights stay free
  const dec=v.map((_,i)=>cor[i]>=top*.995?260:cor[i]);for(let j=2*N;j>0;j--){const i=w(j-1),n=w(j),u=dec[n];if(u<250)dec[i]=Math.min(dec[i],Math.sqrt(u*u+2*LD[i]*Math.max(1,.8*BRK*lat(n,Math.min(u,top))+f.kd*Math.min(u,top)**2/M+G*SL[n])))}
  for(let j=0;j<2*N;j++){const i=w(j),n=w(j+1),u=v[i];v[n]=Math.min(v[n],Math.sqrt(Math.max(1,u*u+2*LD[i]*(Math.min(.55*lat(i,u),POW/u/M)-f.kd*u*u/M-G*SL[i]))))}
  let t=0,mx=0;for(let i=0;i<N;i++){t+=LD[i]/v[i];mx=Math.max(mx,v[i])}
  return{v,t,cor,dec,lim:flat,top:mx,hair:v[HAIR]}}
let PR=profile(F);
const car={x:0,z:0,h:0,u:0,v:0,r:0,d:0,ax:0,i:0,s:0,off:0,spin:0,slide:0,grass:false,thr:0,brk:0};
function place(i,o=0){i=w(i);Object.assign(car,{x:X[i]-TZ[i]*o,z:Z[i]+TX[i]*o,h:Math.atan2(TZ[i],TX[i]),u:0,v:0,r:0,d:0,ax:0,i,s:i,off:o,slide:0,spin:0,grass:false})}
const tyre=a=>Math.sin(1.5*Math.atan(13*a));
function step(dt,inp){const TC=S.md?2:S.tc;
  const c=car,sp=Math.hypot(c.u,c.v),mu=F.mu*slow(sp)*(c.grass?.5:1),rel=c.h-Math.atan2(TZ[c.i],TX[c.i]),cr0=Math.cos(rel),sr0=Math.sin(rel),bk=Math.abs(c.off)<HW+1.1?BK[c.i]:0,gA=SL[c.i]*cr0+bk*sr0,gB=bk*cr0-SL[c.i]*sr0,
    gN=clamp(G+KV[c.i]*c.u*c.u*cr0*cr0-c.u*c.r*gB,.25*G,3*G),down=F.kl*sp*sp*(1-(S.md?0:.13)*(c.tow||0));   // following closely: less drag, and in Sim less downforce
  c.thr+=clamp(inp.thr-c.thr,-9*dt,CARS[S.car].lag*(TC?1:1.4)*dt);c.brk+=clamp(inp.brk-c.brk,-10*dt,6*dt);
  const NF=Math.max(500,M*gN*LB/L+.46*down-M*c.ax*.3/L),NR=Math.max(500,M*gN*LA/L+.54*down+M*c.ax*.3/L),cf=mu*1.1*NF,cr=mu*1.17*NR,uu=Math.max(Math.abs(c.u),3);
  // Steering asks for a turn rate the tyres can give at this speed. The front wheels are then set to
  // the slip angle that delivers it, so the same input means the same thing in every corner.
  let tgt,rT=0,load=0;
  if(inp.delta!==undefined)tgt=inp.delta;else{
    const share=.97-.2*clamp((sp-25)/45,0,1);
    const lim=Math.min(uu/8.5,(share*mu*(gN+down/M)+G*Math.max(-1,-gB*Math.sign(inp.st||c.r||1)))/uu);
    rT=clamp(inp.st*lim*(inp.ka===undefined?1:0.42)+(inp.ka||0)*uu,-lim,lim)*Math.sign(c.u||1);load=Math.abs(rT)/lim;
    if(c.u>3){const need=(M*(c.u*rT+G*gB)*LB/L+IZ*(rT-c.r)*9/LA)/cf,q=clamp(need,-.985,.985);
      tgt=Math.atan2(c.v+LA*c.r,uu)+Math.tan(Math.asin(q)/1.5)/13}
    else tgt=inp.st*Math.atan(L/8.5)}
  c.d+=clamp(tgt-c.d,-7*dt,7*dt);c.d=clamp(c.d,-.5,.5);
  const aF=Math.atan2(c.v+LA*c.r,uu)-c.d*Math.sign(c.u||1),aR=Math.atan2(c.v-LB*c.r,uu);
  let drv=c.thr*Math.min(POW/Math.max(sp,8),13500),lr=1;c.spin=0;
  const need=Math.min(1,Math.abs(aR)/.13);
  if(TC){const room=cr*Math.sqrt(Math.max(.04,1-need*need*(TC>1?.95:.7)))*(TC>1?.86:.97);drv=Math.min(drv,room)}
  if(drv>cr){c.spin=Math.min(1,drv/cr-1);drv=cr*.82;lr=.5}else lr=Math.sqrt(Math.max(.1,1-(drv/cr)**2));
  let bf=0,br=0,lf=1;
  if(c.brk>.01){if(c.u>.4){const ease=inp.st===undefined?1:1-.45*Math.min(1,load*load);   // brakes give grip back to the front when you steer
    bf=c.brk*.84*cf*ease*BRK;br=c.brk*.62*cr*ease*BRK;lf=Math.sqrt(1-(bf/cf)**2);lr*=Math.sqrt(1-(br/cr)**2)}
    else if(c.thr<.05){drv=c.u>-7?-c.brk*3500:0}}
  const YF=-cf*tyre(aF)*lf,YR=-cr*tyre(aR)*lr,drag=F.kd*(1-.3*(c.tow||0))*c.u*Math.abs(c.u)+(c.grass?M*(c.trap?1+Math.min(11,Math.abs(c.u)*.55):1.6)*Math.tanh(c.u):60*Math.tanh(c.u))+(c.thr<.05?M*.9*Math.tanh(c.u/4):0);
  c.ax=(drv-bf-br-drag-YF*Math.sin(c.d))/M;
  let du=c.ax+c.r*c.v-G*gA,dv=(YF*Math.cos(c.d)+YR)/M-c.r*c.u-G*gB,dr=(LA*YF*Math.cos(c.d)-LB*YR)/IZ-c.r*.5;
  if(inp.st!==undefined&&TC&&c.u>4){const sl=Math.atan2(c.v,c.u),ex=Math.abs(sl)-.09;if(ex>0&&sl*c.r<0)dr-=c.r*Math.min(1,ex/.08)*(TC>1?16:9)}   // stability help, off with traction control
  c.u+=du*dt;c.v+=dv*dt;c.r+=dr*dt;
  if(Math.abs(c.u)<7){const k=clamp((7-Math.abs(c.u))/4,0,1)*Math.min(1,14*dt),kr=c.u*Math.tan(c.d)/L;c.r+=(kr-c.r)*k;c.v+=(kr*LB-c.v)*k}
  c.h+=c.r*dt;const ch=Math.cos(c.h),sh=Math.sin(c.h);
  c.x+=(c.u*ch-c.v*sh)*dt;c.z+=(c.u*sh+c.v*ch)*dt;c.slide=Math.max(Math.abs(aR)-.13,Math.abs(aF)-.17,0)*(sp>6?1:0);
  // where on the track
  let b=c.i,bd=1e9;for(let k=-8;k<=12;k++){const i=w(c.i+k),d=(c.x-X[i])**2+(c.z-Z[i])**2;if(d<bd){bd=d;b=i}}
  c.i=b;const ex=c.x-X[b],ez=c.z-Z[b],al=ex*TX[b]+ez*TZ[b];c.s=b+al/DS;c.off=-ex*TZ[b]+ez*TX[b];c.grass=Math.abs(c.off)>HW+1.3;const edge=wallAt(c.off<0?-1:1,b);c.trap=edge>WALL+3&&Math.abs(c.off)>TRAP;
  if(Math.abs(c.off)>edge-1.1){                                        // barrier
    const sg=Math.sign(c.off),nx=-TZ[b]*sg,nz=TX[b]*sg,over=Math.abs(c.off)-edge+1.1;c.x-=nx*over;c.z-=nz*over;
    let wx=c.u*ch-c.v*sh,wz=c.u*sh+c.v*ch;const vn=wx*nx+wz*nz;
    if(vn>0){wx-=nx*vn*1.25;wz-=nz*vn*1.25;const f=1-Math.min(.5,vn*.03);wx*=f;wz*=f;c.u=wx*ch+wz*sh;c.v=-wx*sh+wz*ch;c.r*=.5;if(vn>4){hit=Math.min(1,vn/20);if(CZ&&race.state==='race')CZ.wall()}}}
}
/* ---------- Tyres and pit stops ---------- */
// S.ty: 0 medium (plain slicks when wear is off), 1 inters, 2 wets, 3 soft, 4 hard
const COMP=[{n:'Medium',l:'M',c:'#f2c230',o:0,life:[.56,.4]},{n:'Inters',l:'I',c:'#2fae55',o:0,life:[.56,.4]},{n:'Wets',l:'W',c:'#2f7fe0',o:0,life:[.56,.4]},{n:'Soft',l:'S',c:'#e5352c',o:-.42,life:[.36,.4]},{n:'Hard',l:'H',c:'#eef2f1',o:.4,life:[.8,.5]}];
const wears=()=>!!(S.gm&&S.pw&&!CZ),bandOf=t=>wears()?COMP[t].c:BAND[TB[t]];
const LIMIT=80/3.6,STOP=2.3,G0=.4,GS=.04,GN=20;                          // pit speed limit, quickest stop, grip levels worked out in advance
let LV=[],lvKey='',BASE=F,FADE=3,PLOSS=12,PLANS=[],planKey='';
const mine={me:1,ty:0,wear:0,g:1,pit:null,box:false,next:0,pick:false,stops:0,stopLap:-9,log:[],cum:0,off:0,v:0,slot:3};
const lifeOf=(t,n=S.laps)=>n<=3?[5,5,5,3.2,8][t]:COMP[t].life[0]*n+COMP[t].life[1];
// seconds a lap lost on tyre t after w of its life; the same trade against a pit stop on every track, turned into grip through the lap times below
const fade=(t,w)=>FADE*(COMP[t].o+1.5*w+3*Math.max(0,w-1));
const gripOf=(t,w)=>{const rel=MU[TB[t]][S.wx]/MU[S.wx][S.wx],want=LV[15].t+fade(t,w);let i=GN-2;while(i>0&&LV[i].t<want)i--;const a=LV[i].t,b=LV[i+1].t;return Math.max(.42,rel*(G0+GS*(i+clamp((a-want)/Math.max(.01,a-b),0,1))))};
function levels(){const k=[S.tk,S.car,S.aero,S.md,S.wx].join();if(k===lvKey)return;lvKey=k;BASE=phys({...S,ty:S.wx});LV=[];for(let i=0;i<GN;i++)LV.push(profile({...BASE,mu:BASE.mu*(G0+GS*i)}))}
const mixAt=(g,f)=>{const q=clamp((g-G0)/GS,0,GN-1.001),a=q|0,t=q-a;return f(LV[a])*(1-t)+f(LV[a+1])*t},vAt=(i,g)=>{const q=clamp((g-G0)/GS,0,GN-1.001),a=q|0,t=q-a;return LV[a].v[i]*(1-t)+LV[a+1].v[i]*t};
const suits=()=>S.wx?[S.wx]:[3,0,4];
// every sensible plan, with how long the race would take; each plan keeps its best stop laps
function plansFor(n){const C0={};for(const t of suits()){const a=[0];for(let k=0;k<n;k++)a.push(a[k]+mixAt(gripOf(t,(k+.5)/lifeOf(t,n)),p=>p.t));C0[t]=a}
  const best=new Map(),T0=suits(),put=(seq,laps,t)=>{const k=seq.join('');const o=best.get(k);if(!o||t<o.t)best.set(k,{seq,laps,t})};
  for(const a of T0){put([a],[],C0[a][n]);for(const b of T0)for(let i=1;i<n;i++){put([a,b],[i],C0[a][i]+C0[b][n-i]+PLOSS);if(n>5)for(const c of T0)for(let j=i+2;j<n-1;j++)put([a,b,c],[i,j],C0[a][i]+C0[b][j-i]+C0[c][n-j]+2*PLOSS)}}
  return{C0,list:[...best.values()].sort((a,b)=>a.t-b.t)}}
// how fast tyres fade depends on what a stop costs on this track and on the race length, so that stopping is always a real choice
function strategy(){const n=S.laps;levels();const k=lvKey+'|'+n;if(planKey===k)return;planKey=k;PLOSS=pitLoss();FADE=(n<=3?.8:n<=6?3.4:3.1)*(S.wx?.72:1)*PLOSS/12;PLANS=plansFor(n)}
const bestFor=(rem,noise=0)=>{let b=suits()[0],m=1e9;for(const t of suits()){const v=PLANS.C0[t][clamp(rem,0,S.laps)]+Math.random()*noise;if(v<m){m=v;b=t}}return b};

// the pit lane: positions along the track in steps of DS, measured from the start line
const sgn=i=>{i=w(i);return i>N/2?i-N:i},inPit=(i,m=0)=>{i=sgn(i);return i>=PIT.a0-m&&i<=PIT.a3+m},boxAt=k=>PIT.c+(k-3.5)*14/DS;
const wallAt=(s,b)=>{if(s!==PIT.s)return EDGE[s][b];const j=sgn(b);if(j<PIT.a0||j>PIT.a3)return EDGE[s][b];const e=PIT.e0.get(j);return j>PIT.a2?e:j>=PIT.a1?HW+2:e+(HW+2-e)*(j-PIT.a0)/(PIT.a1-PIT.a0)};
const FAST=4.2,BAY=7.5;
function pitMove(c,dt,all){const P=c.pit,q=c.cum-P.line,b=boxAt(c.slot),far=(b-q)*DS,f=PIT.s*(HW+FAST),y=PIT.s*(HW+BAY),out=PIT.s*(HW-1.8),o0=c.off;let v=LIMIT;
  if(P.st===1){c.v=0;c.off=y;P.t-=dt;if(!P.done&&P.t<P.all*.45){P.done=1;c.log.push(P.ty);c.ty=P.ty;c.wear=0;c.stops++;c.fresh=1}
    if(P.t<=0&&!all.some(o=>o!==c&&o.pit&&o.pit.st!==1&&o.v>2&&(c.cum-o.cum)*DS>-7&&(c.cum-o.cum)*DS<17))P.st=2;return false}
  if(q<PIT.a1)v=Math.sqrt(LIMIT*LIMIT+80*(PIT.a1-q)*DS);
  else if(P.st===0){v=Math.min(LIMIT,Math.sqrt(Math.max(0,17*far)));if(far<.12){c.cum=P.line+b;P.st=1;P.t=P.all;c.v=0;return false}v=Math.max(v,.8)}
  else if(q>PIT.a2)v=1e3;
  for(const o of all)if(o!==c&&o.pit&&Math.abs(o.off-c.off)<2.1){const g=(o.cum-c.cum)*DS;if(g>0&&g<10)v=Math.min(v,Math.max(0,o.v+(g-6.8)*1.6))}
  const i=w(Math.floor(c.cum)),ac=Math.min(.52*BASE.mu*slow(c.v)*(G+F.kl*c.v*c.v/M),POW*.96/Math.max(c.v,9)/M)-F.kd*c.v*c.v/M-G*SL[i];c.v=c.v<v?Math.min(v,c.v+Math.max(1,ac)*dt):Math.max(v,c.v-55*dt);c.cum+=c.v*dt/DS;const p=c.cum-P.line;
  if(p<PIT.a1)c.off=P.from+(f-P.from)*smooth((p-P.p0)/(PIT.a1-P.p0));
  else if(p>PIT.a2)c.off=f+(out-f)*smooth((p-PIT.a2)/(PIT.a3-PIT.a2));
  else c.off=f+(y-f)*(P.st===0?smooth((p-b+14/DS)/(11.5/DS)):1-smooth((p-b-1.5/DS)/(11.5/DS)));
  c.dh=c.v>1?Math.atan2((c.off-o0)/dt,c.v):0;return p>=PIT.a3}
const enter=(c,k,ty,all)=>{c.pit={st:0,line:k*N,p0:Math.min(c.cum-k*N,PIT.a1-6),from:c.off,ty,all:all,t:0}};
// a called stop still counts until 45 m before the lane begins; steering in by hand works until 15 m before it
const lastIn=m=>PIT.a1-m/DS,nextStop=()=>Math.max(1,Math.floor((cum-lastIn(45))/N)+1);
const entryAt=(c,m)=>{const k=Math.round((c-PIT.a0)/N),q=c-k*N;return k>0&&k<S.laps&&q>=PIT.a0&&q<lastIn(m)?k:0};
// steering in: turning towards the lane, on its half of the road, and at or about to cross the edge
const steerIn=inp=>{if((inp.st||0)*PIT.s<.5||car.off*PIT.s<HW*.4)return false;const i=car.i,r=car.h-Math.atan2(TZ[i],TX[i]);return(car.off+(car.u*Math.sin(r)+car.v*Math.cos(r))*.55)*PIT.s>HW-.4};
const dueAt=(a,b)=>{const k=Math.round((b-PIT.a0)/N);return k>0&&k<S.laps&&a<k*N+PIT.a0&&b>=k*N+PIT.a0?k:0};
// seconds a stop costs against staying out
function pitLoss(){const p=LV[Math.round((1-G0)/GS)],c={cum:N+PIT.a0,off:0,v:p.v[w(PIT.a0)],slot:3,ty:0,log:[],stops:0,wear:0};enter(c,1,0,STOP+.3);let t=0,s=0;const h=1/60;while(t<60&&!pitMove(c,h,[]))t+=h;let i=PIT.a3;for(;i<PIT.a3+300&&c.v<p.v[w(i)]-1;i++){const ac=Math.min(.52*BASE.mu*slow(c.v)*(G+F.kl*c.v*c.v/M),POW*.96/Math.max(c.v,9)/M)-F.kd*c.v*c.v/M-G*SL[w(i)];t+=DS/c.v;c.v=Math.sqrt(Math.max(9,c.v*c.v+2*Math.max(.5,ac)*DS))}for(let j=PIT.a0;j<i;j++)s+=DS/p.v[w(j)];return t-s}
function feel(force){const g=gripOf(mine.ty,mine.wear);if(!force&&Math.abs(g-mine.g)<.004)return;mine.g=g;F={...BASE,mu:BASE.mu*g};PR=profile(F)}
function fitted(){me.userData.bandC.color.copy(C(bandOf(mine.ty)))}
function tyresOn(){                                                      // start of a race: everyone picks a plan
  race.wear=wears();mine.pit=null;mine.box=mine.pick=false;mine.stops=0;mine.stopLap=-9;mine.wear=0;mine.warn=0;mine.ty=S.ty;mine.log=[S.ty];
  for(const c of race.cars){c.pit=null;c.wear=0;c.stops=0;c.g=1;c.plan=null;c.ty=S.ty;c.log=[]}
  if(!race.wear){F=phys(S);PR=profile(F);race.cars.forEach(c=>reband(c));$('tyr').hidden=true;return}
  strategy();feel(true);const top=PLANS.list[0].t,sp=[7,4,2.5][S.diff];
  race.cars.forEach((c,i)=>{c.slot=i<3?i:i+1;c.rate=.94+Math.random()*.12;const p=PLANS.list.filter(p=>p.t-top<sp).map(p=>[p.t+Math.random()*sp,p]).sort((a,b)=>a[0]-b[0])[0][1];
    c.plan=p.laps.map((l,j)=>({lap:clamp(l+(S.laps>6?Math.floor(Math.random()*3)-1:0),1,S.laps-1),ty:p.seq[j+1]}));c.ty=p.seq[0];c.log=[c.ty];c.g=gripOf(c.ty,0);reband(c)});
  mine.next=bestFor(S.laps-1);fitted();$('tyr').hidden=false;tyreUI()}
function wearRival(c,dt){c.wear+=c.v*dt/LEN/lifeOf(c.ty)*c.rate;c.g=gripOf(c.ty,c.wear)}
function rivalStop(c,k){                                                 // called as a rival passes the pit entry
  const rem=S.laps-k,next=c.plan[0];let go=next&&next.lap<=k||c.wear>1.35&&rem>1;
  // cover the undercut: if you have just stopped from close behind, they may come in early
  if(!go&&next&&next.lap-k<=(S.laps>6?3:1)&&mine.stopLap>=k-1&&Math.random()<[.25,.6,.9][S.diff]){const g=(c.cum-cum)*DS/70-(mine.pit?0:PLOSS);if(g>-1.5&&g<5)go=true}
  if(!go)return;c.plan.shift();enter(c,k,bestFor(rem,c.plan.length?6:1.2),STOP+.1+Math.random()*(1.3-.35*S.diff))}
function pitMine(dt){const c=mine,was=c.pit.st,done=pitMove(c,dt,[mine,...race.cars]),i0=Math.floor(c.cum),t=c.cum-i0,i=w(i0),j=w(i0+1),h0=Math.atan2(TZ[i],TX[i]);let d=Math.atan2(TZ[j],TX[j])-h0;d=Math.atan2(Math.sin(d),Math.cos(d));const h=h0+d*t,v0=car.u;
  const x=X[i]+(X[j]-X[i])*t-Math.sin(h)*c.off,z=Z[i]+(Z[j]-Z[i])*t+Math.cos(h)*c.off;let r=h+(c.dh||0)-car.h;r=Math.atan2(Math.sin(r),Math.cos(r))*Math.min(1,dt*14);
  Object.assign(car,{x,z,h:car.h+r,u:c.v,v:0,r:clamp(r/dt,-1,1),d:clamp(r/dt*.12,-.3,.3),ax:clamp((c.v-v0)/dt,-45,20),i,s:i+t,off:c.off,slide:0,spin:0,grass:false,trap:false,thr:c.v>v0+.01?.8:c.pit.st===1?0:.25,brk:c.v<v0-.01?.7:0});
  if(c.pit.st===1){$('msg').textContent=Math.max(0,c.pit.t).toFixed(1);msgT=.3}else if(was===1)say(COMP[c.ty].n+'. Go',1.2);
  if(c.fresh){c.fresh=0;feel(true);fitted();c.warn=0}
  if(done){c.pit=null;c.pick=false;c.next=bestFor(S.laps-lapN);kl=[null,null];say('Go, go',1)}tyreDirty=true}
let tyreDirty=false;
function wearMine(dt){if(mine.pit)return;mine.cum=cum;mine.off=car.off;mine.v=Math.max(0,car.u);
  if(race.state==='race'){mine.wear+=Math.max(0,car.u)*dt/LEN/lifeOf(mine.ty)*(1+Math.min(4,car.slide*30+car.spin*4));feel()}
  const lv=mine.wear>1?2:mine.wear>.78?1:0;if(lv>mine.warn&&race.state==='race'){mine.warn=lv;if(lapN<S.laps)say((lv>1?'Tyres are worn out':'Tyres are fading')+(mine.box?'':touchy?'. Tap Pit to stop':'. Press B to pit'),2.6)}}
const canPit=()=>race.on&&race.wear&&race.state!=='done'&&!mine.pit;
function askPit(){if(!canPit())return;if(nextStop()>=S.laps){say('No more stops, last lap',1.4);return}mine.box=!mine.box;say(mine.box?'Pit stop called':'Staying out',1.2);tyreUI()}
function swapNext(){if(!race.on||!race.wear||mine.pit&&mine.pit.done)return;const o=S.wx?[S.wx,0,...[1,2].filter(t=>t!==S.wx)]:[3,0,4];mine.next=o[(o.indexOf(mine.next)+1)%o.length];mine.pick=true;if(mine.pit)mine.pit.ty=mine.next;tyreUI()}
function outAt(){const lose=PLOSS*LEN/PR.t/DS;return 1+race.cars.filter(c=>c.cum-(c.pit&&c.pit.st<2?lose*.7:0)>cum-lose).length}
function tyreUI(){tyreDirty=false;const c=COMP[mine.ty],left=Math.max(0,1-mine.wear),nx=nextStop(),can=nx<S.laps&&race.state!=='done',b=$('bBox'),e=$('tyL');
  if(!mine.pick&&!mine.pit&&can)mine.next=bestFor(S.laps-nx);
  e.textContent=c.l;e.style.borderColor=c.c;$('tyB').style.width=Math.round(left*100)+'%';$('tyB').style.background=left<.02?'#ff3b2a':left<.24?'#ffb43a':'#1fd07a';$('tyT').textContent=c.n+' '+Math.round(left*100)+'%';
  b.disabled=!can||!!mine.pit;b.setAttribute('aria-pressed',mine.box||!!mine.pit);b.firstElementChild.textContent=mine.pit?'In the pits':!can?'Last lap':mine.box?'Pitting, lap '+nx:'Pit, lap '+nx;
  const q=COMP[mine.next];$('nxL').textContent=q.l;$('nxL').style.borderColor=q.c;$('bNext').disabled=!can&&!mine.pit;$('bNext').setAttribute('aria-label','Next tyres: '+q.n+'. Change');
  $('pitT').textContent=mine.pit||!can||race.state!=='race'?'':'Out in about P'+outAt()}
let hit=0;
function pilot(){                                                       // drives the menu backdrop
  const c=car,sp=Math.max(c.u,0),la=6+sp*.32,j=w(c.i+Math.round(la/DS)),dx=LX[j]-c.x,dz=LZ[j]-c.z,d=Math.hypot(dx,dz),e=Math.atan2(dz,dx)-c.h,k=2*Math.sin(e)/d;
  const vt=PR.v[w(c.i+2+Math.round(sp*.05))]*.92,ay=F.mu*(G+F.kl*sp*sp/M);
  return{delta:Math.atan(L*k)+clamp(k*sp*sp/ay,-1,1)*.012+clamp(Math.atan2(c.v,Math.max(sp,5)),-.2,.2)*.3,thr:clamp((vt-sp)*.5+SL[c.i]*2,0,1),brk:clamp((sp-vt)*.35,0,1)}}

/* ---------- Scene ---------- */
const R=new T.WebGLRenderer({canvas:$('view'),antialias:!touchy,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio,touchy?1.5:1.75));R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
const sc=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.15,4500),C=h=>new T.Color(h).convertSRGBToLinear();
sc.fog=new T.Fog(0,50,900);
const hemi=new T.HemisphereLight(0xffffff,0x4a5a3a,1),sun=new T.DirectionalLight(0xffffff,2);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:120});sun.shadow.bias=-.001;sc.add(hemi,sun,sun.target);
const tex=(W,H,f,rep)=>{const c=document.createElement('canvas');c.width=W;c.height=H;f(c.getContext('2d'));const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...rep)}t.anisotropy=8;return t};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const speck=(a,cols,n,sz)=>g=>{g.fillStyle=a;g.fillRect(0,0,512,512);for(let i=0;i<n;i++){g.fillStyle=cols[i%cols.length];const s=sz*(.4+rnd());g.fillRect(rnd()*512,rnd()*512,s,s)}};
const WX=[
 {top:'#1c7fb0',low:'#cfeaf0',fog:'#bfdde4',near:250,far:2600,hemi:.75,sun:2.3,sunC:'#fff0d2',road:'#8d9095',rough:.92,env:.35,grass:'#b3c092',exp:.95},
 {top:'#6d929e',low:'#ccd9da',fog:'#b7c9cb',near:100,far:1300,hemi:.85,sun:1,sunC:'#eef4f4',road:'#5d656a',rough:.36,env:.7,grass:'#c3cfae',exp:.92},
 {top:'#35545e',low:'#9fb5b7',fog:'#87a0a4',near:35,far:620,hemi:.8,sun:.55,sunC:'#dcebee',road:'#5f6a71',rough:.16,env:.9,grass:'#b3c4a6',exp:.95}];
const NIGHT=[{top:'#050a18',low:'#16233f',fog:'#101a2c',near:220,far:2300,hemi:.72,sun:2.3,sunC:'#e8f0ff',road:'#8b8f96',rough:.85,env:.5,grass:'#8a8f86',exp:1.02},{top:'#070c18',low:'#1b2740',fog:'#172235',near:100,far:1200,hemi:.7,sun:1.7,sunC:'#e6eefc',road:'#666c74',rough:.34,env:.8,grass:'#7d857e',exp:1.05},{top:'#060a14',low:'#18243a',fog:'#141e30',near:45,far:620,hemi:.68,sun:1.4,sunC:'#dfe9f8',road:'#5b626b',rough:.16,env:1,grass:'#747d78',exp:1.08}];
const skyM=new T.MeshBasicMaterial({side:T.BackSide,fog:false,depthWrite:false}),sky=new T.Mesh(new T.SphereGeometry(3800,24,16),skyM);sky.renderOrder=-2;sc.add(sky);
const ground=new T.Mesh(new T.PlaneGeometry(9000,9000),new T.MeshLambertMaterial({map:tex(512,512,g=>{g.fillStyle='#86a35e';g.fillRect(0,0,512,512);for(let i=0;i<70;i++){const x=rnd()*512,y=rnd()*512,q=30+rnd()*70,c=i%2?'104,136,70':'158,176,104';for(const a of [-512,0,512])for(const b of [-512,0,512]){const l=g.createRadialGradient(x+a,y+b,0,x+a,y+b,q);l.addColorStop(0,`rgba(${c},.32)`);l.addColorStop(1,`rgba(${c},0)`);g.fillStyle=l;g.fillRect(x+a-q,y+b-q,q*2,q*2)}}
  for(let i=0;i<16000;i++){g.fillStyle=['#73924c55','#a3b87455','#5f7f4255','#8fa86166'][i%4];g.fillRect(rnd()*512,rnd()*512,1.5,3+rnd()*4)}},[300,300])}));
ground.receiveShadow=true;ground.frustumCulled=false;sc.add(ground);
function strip(a,b,ya,yb,mat,use,col){const oa=typeof a==='function'?a:()=>a,ob=typeof b==='function'?b:()=>b;                                  // ribbon along the track between two offsets
  const p=[],n=[],uv=[],c=[],q=new T.Color(),V=(i,o,y)=>[X[i]-TZ[i]*o,(typeof y==='function'?y(i):y)+(Math.abs(o)<=EDGE[o<0?-1:1][i]+.6?hs(i,o):lift(X[i]-TZ[i]*o,Z[i]+TX[i]*o)),Z[i]+TX[i]*o];
  for(let i=0;i<N;i++){if(use&&!use(i))continue;const j=w(i+1),a=oa(i),b=ob(i),a2=oa(j),b2=ob(j),A=V(i,a,ya),B=V(i,b,yb),D=V(j,a2,ya),E=V(j,b2,yb);
    p.push(...A,...B,...D,...B,...E,...D);const flat=a!==b,nn=q=>{if(!flat)return[TZ[i],0,-TX[i]];const k=Math.abs(a+b)<2*HW+2.2?BK[q]:0,x=-(SL[q]*TX[q]-k*TZ[q]),z=-(SL[q]*TZ[q]+k*TX[q]),l=Math.hypot(x,1,z);return[x/l,1/l,z/l]},n0=nn(i),n1=nn(j);n.push(...n0,...n0,...n1,...n0,...n1,...n1);
    const v0=i/4,v1=(i+1)/4;uv.push(0,v0,1,v0,0,v1,1,v0,1,v1,0,v1);if(col){q.copy(C(col(i)));for(let k=0;k<6;k++)c.push(q.r,q.g,q.b)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(col)g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  const m=new T.Mesh(g,mat);m.receiveShadow=true;wd.add(m);return m}
const roadT=tex(512,512,g=>{speck('#8b8b8b',['#858585','#949494','#888','#909090','#7f7f7f'],26000,2.4)(g);const l=g.createLinearGradient(0,0,512,0);for(const [s,o] of [[0,0],[.25,.25],[.4,.1],[.6,.1],[.75,.25],[1,0]])l.addColorStop(s,`rgba(20,20,24,${o})`);g.fillStyle=l;g.fillRect(0,0,512,512)});roadT.wrapS=roadT.wrapT=T.RepeatWrapping;
const pud=tex(512,512,g=>{g.fillStyle='#fff';g.fillRect(0,0,512,512);for(let i=0;i<46;i++){const x=rnd()*512,y=rnd()*512,q=24+rnd()*60;for(const b of [-512,0,512]){const l=g.createRadialGradient(x,y+b,q*.3,x,y+b,q);l.addColorStop(0,'rgba(40,40,40,.75)');l.addColorStop(1,'rgba(40,40,40,0)');g.fillStyle=l;g.fillRect(x-q,y+b-q,q*2,q*2)}}});pud.wrapS=pud.wrapT=T.RepeatWrapping;pud.repeat.set(1,.22);pud.encoding=T.LinearEncoding;
const roadM=new T.MeshStandardMaterial({map:roadT,side:T.DoubleSide}),paint=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.5});
// mountains, three layers, vertex coloured with snow
const hills=[],hillsG=new T.Group();sc.add(hillsG);for(const [rad,hgt,seg,tint] of [[2900,820,150,.62],[2300,470,130,.4],[1700,190,110,.2]]){
 const H=[],p=[],m=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide}));
 for(let i=0;i<seg;i++){const a=i/seg*6.283;H.push(hgt*(.42+.25*Math.sin(a*5+rad)+.16*Math.sin(a*13+rad*2)+.3*rnd()))}
 const at=(i,f)=>{const a=(i%seg)/seg*6.283,h=H[i%seg]*f,rr=rad-(1-f)*rad*.16+((i*7919)%13-6)*rad*.004*(f%1?1:0);return[Math.cos(a)*rr+30,h-4,Math.sin(a)*rr+280]};
 const lv=[0,.45,.72,1];for(let i=0;i<seg;i++)for(let l=0;l<3;l++){const A=at(i,lv[l]),B=at(i+1,lv[l]),D=at(i,lv[l+1]),E=at(i+1,lv[l+1]);p.push(...A,...B,...D,...B,...E,...D)}
 m.geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));m.geometry.computeVertexNormals();m.geometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(p.length),3));m.renderOrder=-1;m.frustumCulled=false;m.userData={tint,snow:rad>2000?hgt*.5:1e9};hillsG.add(m);hills.push(m)}
let wd=null,tufts,line,lineG,lineC;
const LAND={old:tex(512,512,g=>{speck('#c9ab7c',['#bf9f6e','#d3b88c','#b99766'],6000,5)(g);g.strokeStyle='rgba(110,82,48,.28)';g.lineWidth=3;for(let i=0;i<16;i++)for(let k=0;k<8;k++)g.strokeRect(k*64+(i%2)*32,i*32,64,32)},[520,520]),green:ground.material.map,sand:tex(512,512,g=>{speck('#d3b27a',['#caa86f','#dcbd88','#c4a066','#e2c793'],5000,5)(g);g.lineWidth=5;for(let i=0;i<34;i++){g.strokeStyle=i%2?'rgba(170,132,80,.16)':'rgba(245,222,170,.2)';g.beginPath();for(let x=-10;x<=522;x+=16)g.lineTo(x,i*15+Math.sin(x/81.5)*7);g.stroke()}},[260,260]),city:tex(512,512,g=>{speck('#a3a5a2',['#9b9d9b','#acaeab','#989a98'],6000,4)(g);g.strokeStyle='rgba(60,66,68,.35)';g.lineWidth=3;for(let i=0;i<8;i++){g.strokeRect(i*64,-5,64,530);g.strokeRect(-5,i*64,530,64)}},[700,700])};
const gravel=new T.MeshLambertMaterial({side:T.DoubleSide,map:tex(256,256,speck('#c9b48a',['#b7a176','#d8c59e','#a8946b','#e2d2ae'],9000,3))});gravel.map.wrapS=gravel.map.wrapT=T.RepeatWrapping;gravel.map.repeat.set(4,1);
const KEEP=new Set([roadM,paint,gravel]);
const CROWD=(()=>{const a=new T.BoxGeometry(.42,.62,.28).toNonIndexed(),b=new T.BoxGeometry(.2,.24,.2).toNonIndexed();a.translate(0,-.08,0);b.translate(0,.4,0);const g=new T.BufferGeometry(),j=n=>[...a.attributes[n].array,...b.attributes[n].array];g.setAttribute('position',new T.Float32BufferAttribute(j('position'),3));g.setAttribute('normal',new T.Float32BufferAttribute(j('normal'),3));g.setAttribute('color',new T.Float32BufferAttribute([...Array(a.attributes.position.count*3).fill(1),...Array(b.attributes.position.count).fill([.95,.75,.6]).flat()],3));return g})();
let pitSide=1;
function world(){                                                       // everything that belongs to one track
if(wd){sc.remove(wd);wd.traverse(o=>{if(!o.geometry)return;o.geometry.dispose();for(const m of [].concat(o.material))if(!KEEP.has(m)){m.map?.dispose();m.emissiveMap?.dispose();m.dispose()}})}
const TK=TRACKS[S.tk];wd=new T.Group();sc.add(wd);seed=7+S.tk;ground.material.map=LAND[TK.land];hillsG.position.set(MID[0]-30,Math.min(...HY)-14,MID[1]-280);
const at=(i,o,y=0)=>{i=w(i);const x=X[i]-TZ[i]*o,z=Z[i]+TX[i]*o;return[x,y+(Math.abs(o)<=EDGE[o<0?-1:1][i]+.6?hs(i,o):lift(x,z)),z]},yaw=i=>-Math.atan2(TZ[w(i)],TX[w(i)]),occ=[];
const gapTo=(x,z,skip=-1,span=0)=>{let m=1e9;for(let j=0;j<N;j+=2){if(span){const g=Math.abs(j-skip);if(Math.min(g,N-g)<span)continue}const d=(x-X[j])**2+(z-Z[j])**2;if(d<m)m=d}return Math.sqrt(m)};
const taken=(x,z,m)=>occ.some(o=>(x-o[0])**2+(z-o[1])**2<(o[2]+m)**2);
const std=(c,r=.6,o={})=>new T.MeshStandardMaterial({color:C(c),roughness:r,...o});
const box=(a,b,c,col,x,y,z,ry=0)=>{const m=new T.Mesh(new T.BoxGeometry(a,b,c),typeof col==='string'?std(col):col);m.position.set(x,y,z);m.rotation.y=ry;wd.add(m);return m};
// water, then ground, then everything on top of it
water(TK,box,std,occ,gapTo);terrain(TK);
// surface, lines, kerbs
strip(-HW,HW,.03,.03,roadM);strip(-HW+.1,-HW+.28,.045,.045,paint,0,()=>'#f2f5f4');strip(HW-.28,HW-.1,.045,.045,paint,0,()=>'#f2f5f4');
const bend=Array.from({length:N},(_,i)=>{for(let k=-7;k<=7;k++)if(Math.abs(K[w(i+k)])>1/190)return true;return false}),kc=i=>TK.kerb[(i>>1)%2];
strip(-HW-1.1,-HW,.075,.04,paint,i=>bend[i]&&K[i]>-1/(HW+3),kc);strip(HW,HW+1.1,.04,.075,paint,i=>bend[i]&&K[i]<1/(HW+3),kc);
// painted run-off strip behind the kerbs, then gravel, then barriers
if(!TK.city)for(const s of [-1,1]){const a=()=>s*(HW+1.1),b=()=>s*(HW+3.4);strip(s>0?a:b,s>0?b:a,.032,.032,paint,i=>EDGE[s][i]>WALL+3,i=>(i>>2)%2?TK.kerb[0]:'#59646a')}
for(const s of [-1,1]){const ok=i=>K[i]*s*EDGE[s][i]<.8,e=i=>s*EDGE[s][i];{const inn=i=>s*TRAP,out=i=>s*Math.max(TRAP,EDGE[s][i]-2);strip(s>0?inn:out,s>0?out:inn,.034,.034,gravel,i=>EDGE[s][i]>WALL+3&&EDGE[s][w(i+1)]>WALL+3)}
 const wc=TK.city?i=>Math.floor(i/5)%7===0?TK.kerb[0]:'#cfd5d4':i=>{const b=Math.floor(i/6)%8;return b===0?'#ff5a1f':b===4?'#00857d':'#dfe6e5'};
 strip(e,e,0,1,paint,ok,wc);strip(e,e,1,2.9,new T.MeshBasicMaterial({color:C(TK.night?'#5a6872':'#9fb0b2'),transparent:true,opacity:.17,side:T.DoubleSide,depthWrite:false}),ok)}
// pit lane: tarmac, a low wall, boxes and the speed limit boards
{const s=PIT.s,on=(a,b)=>i=>{const j=sgn(i);return j>=a&&j<b},a=()=>s*(HW+1.1),b=i=>s*(EDGE[s][i]-.15),L=(o,q=.16)=>[s>0?s*o:s*o-q,s>0?s*o+q:s*o],wc=i=>{const q=Math.floor(i/6)%4;return q===0?'#ff5a1f':q===2?'#00857d':'#dfe6e5'};
 for(let j=PIT.a0;j<=PIT.a3;j+=3)occ.push([...at(j,s*(HW+6)).filter((_,k)=>k!==1),8]);
 strip(s>0?a:b,s>0?b:a,.036,.036,roadM,on(PIT.a0,PIT.a3));strip(...L(HW+1.12),.05,.05,paint,on(PIT.a0+10,PIT.a1),()=>'#f2f5f4');strip(...L(HW+1.12),.05,.05,paint,on(PIT.a2,PIT.a3-10),()=>'#f2f5f4');
 const lane=on(PIT.a1,PIT.a2);strip(s*(HW+2),s*(HW+2),0,1,paint,lane,wc);strip(s*(HW+2.3),s*(HW+2.3),0,1,paint,lane,wc);strip(...L(HW+2,.3),1,1,paint,lane,()=>'#f2f5f4');strip(...L(HW+5.75,.14),.05,.05,paint,lane,()=>'#f2f5f4');
 const wm=new T.MeshBasicMaterial({color:C(TK.night?'#b9c2c6':'#e9eeed')}),rect=(i,o,f,q,m)=>{const p=at(i,s*o),j=w(Math.round(i));wd.add(decal(p[0]+TX[j]*0,p[2],Math.atan2(TZ[j],TX[j]),f,q,.055,m))};
 for(const i of [PIT.a1,PIT.a2])rect(i,HW+6.2,.35,7.4,wm);
 const names=[0,1,2,-1,3,4,5,6];names.forEach((n,k)=>{const e=boxAt(k),i=Math.round(e),fr=(e-i)*DS,put=(f,o,a,b,m)=>{const q=w(i),p=at(i,s*o);wd.add(decal(p[0]+TX[q]*(f+fr),p[2]+TZ[q]*(f+fr),Math.atan2(TZ[q],TX[q]),a,b,.056,m))},col=n<0?PAINT[S.col][0]:PAINT[5+n][0],cm=new T.MeshBasicMaterial({color:C(col).multiplyScalar(TK.night?.6:.9)});
  put(3.1,HW+BAY,.18,2.9,wm);put(-3.1,HW+BAY,.18,2.9,wm);put(0,HW+9.35,5.4,.5,cm);if(n<0)PIT.own=cm});
 const sign=(i,o,t,bg,fg)=>{const tx=tex(128,128,g=>{g.fillStyle=bg;g.fillRect(0,0,128,128);g.fillStyle=fg;g.font=`800 ${t.length>2?72:100}px "Sofia Sans Extra Condensed",sans-serif`;g.textAlign='center';g.fillText(t,64,t.length>2?90:98)}),b=new T.Mesh(new T.BoxGeometry(.12,1.5,1.5),new T.MeshStandardMaterial({map:tx,emissive:0xffffff,emissiveMap:tx,emissiveIntensity:.3})),p=at(i,s*o);b.position.set(p[0],p[1]+2.6,p[2]);b.rotation.y=yaw(i);wd.add(b);box(.1,2,.1,PM0,p[0],p[1]+1,p[2])},PM0=std('#dfe5e4',.5);
 sign(PIT.a1,HW+9.9,'80','#ffffff','#0c1a1d');sign(PIT.a1+1,HW+2.15,'PIT','#00857d','#ffffff');
 // pit crew: four per box, waiting at the garage until their car stops
 const pg=new T.BufferGeometry(),pp0=[],pn=[],pc=[];for(const [q0,x,y,z,v] of [[new T.CylinderGeometry(.09,.07,.8,7),0,.4,-.12,.16],[new T.CylinderGeometry(.09,.07,.8,7),0,.4,.12,.16],[new T.CylinderGeometry(.25,.17,.62,9),0,1.1,0,1],[new T.CylinderGeometry(.065,.055,.62,6),.14,1.08,-.29,.8],[new T.CylinderGeometry(.065,.055,.62,6),.14,1.08,.29,.8],[new T.SphereGeometry(.155,10,8),0,1.57,0,3],[new T.BoxGeometry(.08,.09,.22),.12,1.58,0,.05]]){const q=q0.toNonIndexed().attributes;for(let i=0;i<q.position.count;i++){pp0.push(q.position.getX(i)+x,q.position.getY(i)+y,q.position.getZ(i)+z);pn.push(q.normal.getX(i),q.normal.getY(i),q.normal.getZ(i));pc.push(v,v,v)}}
 pg.setAttribute('position',new T.Float32BufferAttribute(pp0,3));pg.setAttribute('normal',new T.Float32BufferAttribute(pn,3));pg.setAttribute('color',new T.Float32BufferAttribute(pc,3));
 crewM=new T.InstancedMesh(pg,new T.MeshLambertMaterial({vertexColors:true}),32);names.forEach((n,k)=>{const c=C(n<0?PAINT[S.col][0]:PAINT[5+n][0]);for(let q=0;q<4;q++)crewM.setColorAt(k*4+q,c);crew(k,0)});crewM.frustumCulled=false;crewM.castShadow=true;wd.add(crewM)}
// start line, grid boxes, gantry
{const chk=tex(32,256,g=>{for(let y=0;y<32;y++)for(let x=0;x<4;x++){g.fillStyle=(x+y)%2?'#15191a':'#fff';g.fillRect(x*8,y*8,8,8)}}),m=decal(X[0],Z[0],Math.atan2(TZ[0],TX[0]),1.6,HW*2,.05,new T.MeshStandardMaterial({map:chk}));wd.add(m);
 const wm=new T.MeshBasicMaterial({color:C(TK.night?'#b9c2c6':'#e9eeed')});for(let k=0;k<8;k++){const i=N-Math.round((5+k*8)/DS),o=k%2?-3.2:3.2,f=yaw(i),h=-f,cx=Math.cos(h),cz=Math.sin(h);const line=(fx,fz,a,b)=>{const p=at(i,o);wd.add(decal(p[0]+cx*fx-cz*fz,p[2]+cz*fx+cx*fz,h,a,b,.05,wm))};line(3.1,0,.16,2.7);line(2.5,1.35,1.3,.14);line(2.5,-1.35,1.3,.14)}
 const g=HW+1.7,sg=tex(1024,96,g=>{g.fillStyle='#0c1a1d';g.fillRect(0,0,1024,96);g.fillStyle='#fff';g.font='800 78px "Sofia Sans Extra Condensed",sans-serif';g.textAlign='center';g.fillText(TK.name,512,75);g.fillStyle='#ff5a1f';g.fillRect(0,88,1024,8)}),M1=std('#0c1a1d',.5),MS=new T.MeshStandardMaterial({map:sg,roughness:.6,emissive:0xffffff,emissiveMap:sg,emissiveIntensity:.35});
 for(const s of [-1,1])box(s===PIT.s?.3:.7,8,s===PIT.s?.3:.7,'#c9d2d2',...at(0,s===PIT.s?s*(HW+2.15):s*g,4));const b=new T.Mesh(new T.BoxGeometry(.7,1.9,g*2+1),[MS,MS,M1,M1,M1,M1]);b.position.set(...at(0,0,7.4));wd.add(b)}
// pit building and grandstands follow the track wherever there is room
const crowd=[],flat=(p,y)=>[p[0],y,p[2]];
function along(a,b,s,off,step,half,fn){let n=0;for(let i=a;i<=b;i+=step){const e=Math.max(EDGE[s][w(i)],EDGE[s][w(i-2)],EDGE[s][w(i+2)]),p=at(i,s*(e+off));if(Math.abs(K[w(i)])>1/90||gapTo(p[0],p[2],w(i),24)<half+WALL+2||gapTo(p[0],p[2])<e+off-1.2)continue;occ.push([p[0],p[2],half+2]);fn(i,p,yaw(i),e,n++)}return n}
const PM=[std('#e6ebea'),std('#0c1a1d',.4),std('#1d3034',.25),std('#ff5a1f'),std('#a9b6b6',.7),std('#dfe5e4',.5)],_p=0;pitSide=PIT.s;const pc=Math.round(PIT.c);
const base=(i,o,d,ry)=>{if(Math.abs(SL[w(i)])>.004||Math.abs(lift(...[0,2].map(k=>at(i,o-Math.sign(o)*d*.4)[k]))-lift(...[0,2].map(k=>at(i,o+Math.sign(o)*d*.4)[k])))>.4)box(9.1,7,d,PM[4],...at(i,o,-3.4),ry)};
along(pc-22,pc+24,pitSide,9,3,8,(i,p,ry,e,n)=>{base(i,pitSide*(e+9),11,ry);const f=(q,y)=>{const o=pitSide*(e+q);return at(i,o,y)};box(9.2,4.4,11,PM[0],...f(9,2.2),ry);box(9.2,3.2,8,PM[2],...f(8,6),ry);box(9.4,.4,14,PM[1],...f(8,7.8),ry);box(7.4,3.3,.3,PM[2],...f(3.4,1.75),ry);box(7.6,.35,.34,PM[3],...f(3.38,3.6),ry)});
const stand=(a,b,s)=>along(a,b,s,8.5,3,8,(i,p,ry,e)=>{if(tunnel(i)||sea(p[0],p[2]))return;base(i,s*(e+8),11,ry);const y0=at(i,s*(e+3.5))[1];for(let r=0;r<8;r++){box(9.1,.75*(r+1),1.25,PM[4],...flat(at(i,s*(e+3.5+r*1.25)),y0+.375*(r+1)+.5),ry);for(let k=0;k<9;k++)if(rnd()<.8){const q=flat(at(i,s*(e+3.5+r*1.25)),y0+.75*(r+1)+.95),u=k-4+rnd()*.3;crowd.push(q[0]+TX[w(i)]*u,q[1],q[2]+TZ[w(i)]*u,rnd())}}box(9.2,.35,11,PM[5],...flat(at(i,s*(e+8.6)),y0+10.6),ry);box(.35,10.4,.35,PM[5],...flat(at(i,s*(e+13.4)),y0+5.2),ry)});
stand(-24,34,-pitSide);{const v=PR.cor,big=TURNS.map(t=>({t,q:Math.max(...Array.from({length:40},(_,k)=>PR.v[w(t.a-k)]))-PR.v[t.ap]})).sort((a,b)=>b.q-a.q).slice(0,TK.city?3:5);for(const {t} of big){stand(t.a-22,t.a-4,-t.sg);if(!TK.city)stand(t.b+2,t.b+14,t.sg)}}
{const n=Math.min(crowd.length/4,touchy?1400:5200),im=new T.InstancedMesh(CROWD,new T.MeshLambertMaterial({vertexColors:true}),Math.max(1,n)),d=new T.Object3D(),cols=['#c9684a','#dfe3e1','#4b8f8c','#33476a','#b9a26a','#8f4a4c','#4c5a5e'].map(C);for(let k=0;k<n;k++){d.position.set(crowd[k*4],crowd[k*4+1],crowd[k*4+2]);d.updateMatrix();im.setMatrixAt(k,d.matrix);im.setColorAt(k,cols[Math.floor(crowd[k*4+3]*7)])}im.count=n;im.frustumCulled=false;wd.add(im)}
// fence posts and footbridges
{const im=new T.InstancedMesh(new T.BoxGeometry(.1,3,.1),new T.MeshLambertMaterial({color:C('#7d8f92')}),N),d=new T.Object3D();let n=0;for(let i=0;i<N;i+=3)for(const s of [-1,1]){const o=s*(EDGE[s][i]+.08);if(K[i]*o>.8||n>=N)continue;d.position.set(...at(i,o,1.5));d.updateMatrix();im.setMatrixAt(n++,d.matrix)}im.count=n;im.frustumCulled=false;wd.add(im);
 let last=-300,made=0;for(let i=60;i<N-60&&made<5;i++){if(i-last<Math.round(N/6)||Math.abs(K[i])>1/900||EDGE[-1][i]>WALL+1||EDGE[1][i]>WALL+1)continue;const L0=WALL+3;if([-1,1].some(s=>{const p=at(i,s*L0);return gapTo(p[0],p[2],i,30)<WALL+4||taken(p[0],p[2],3)}))continue;last=i;made++;const ry=yaw(i);box(3,.45,L0*2+2,PM[1],...at(i,0,7.4),ry);box(.12,1.25,L0*2+2,PM[5],...at(i-.5,0,8.2),ry);for(const s of [-1,1]){const p=at(i,s*L0,3.6);box(2.4,7.2,1.1,PM[4],...p,ry);occ.push([p[0],p[2],3])}}}
// boards before the hardest stops, and turn numbers
{const v=PR.v,done=[];for(let i=0;i<N;i++){if(v[i]<=v[w(i-6)]&&v[i]<v[w(i+6)]&&v[w(i-45)]-v[i]>16&&!done.some(d=>Math.abs(d-i)<50)){done.push(i);let e=i,c=0;while(Math.abs(LK[e])>.35*Math.abs(LK[i])&&c++<60)e=w(e-1);
 for(const m of [150,100,50]){const j=w(e-Math.round(m/DS)),s0=K[i]>0?-1:1,s=s0===PIT.s&&inPit(j)?-s0:s0,o=s*(HW+(TK.city?2.05:3)),t=tex(128,96,g=>{g.fillStyle='#fff';g.fillRect(0,0,128,96);g.fillStyle='#0c1a1d';g.font='800 88px "Sofia Sans Extra Condensed",sans-serif';g.textAlign='center';g.fillText(m,64,79)}),b=new T.Mesh(new T.BoxGeometry(.1,1.2,1.6),new T.MeshStandardMaterial({map:t}));b.position.set(...at(j,o,TK.city?1.9:1.4));b.rotation.y=yaw(j);b.castShadow=true;wd.add(b)}}}}
TURNS.forEach((t,n)=>{const j=w(t.a+9),o=-t.sg*(EDGE[-t.sg][j]+.6),f=w(t.a-40),tx=tex(192,192,g=>{g.fillStyle='#ff5a1f';g.fillRect(0,0,192,192);g.fillStyle='#fff';g.font='800 170px "Sofia Sans Extra Condensed",sans-serif';g.textAlign='center';g.fillText(n+1,96,152)}),[x,y0,z]=at(j,o),b=new T.Mesh(new T.BoxGeometry(.14,2.3,2.3),new T.MeshStandardMaterial({map:tx,emissive:0xffffff,emissiveMap:tx,emissiveIntensity:.3}));b.position.set(x,y0+4.2,z);b.rotation.y=-Math.atan2(z-Z[f],x-X[f]);wd.add(b);box(.14,3.2,.14,PM[5],x,y0+1.6,z)});
// city blocks
const blocks=[];
if(TK.city){const old=TK.land==='old',win=lit=>tex(256,512,g=>{g.fillStyle=lit?'#000':'#fff';g.fillRect(0,0,256,512);const ny=old?7:14,nx=old?4:7;for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const on=rnd()<.22;g.fillStyle=lit?(on?'#ffdf9e':'#000'):(on?'#6e7d80':old?'#7a5f3d':'#53666c');const cw=256/nx,ch=512/ny;g.fillRect(x*cw+cw*.28,y*ch+ch*.25,cw*.44,ch*.5)}}),sd=seed,W1=win(false);seed=sd;const W2=win(true),bm=new T.MeshStandardMaterial({map:W1,emissiveMap:W2,emissive:0xffffff,emissiveIntensity:old?.2:.5,roughness:.85}),rm=std(old?'#c9ab7c':'#cfc7b8',.9),max=touchy?420:760,
  im=new T.InstancedMesh(new T.BoxGeometry(1,1,1),[bm,bm,rm,rm,bm,bm],max),d=new T.Object3D(),tint=old?['#e8cf9f','#dcbd86','#f0dcb4','#cfa970']:['#efe4cf','#e2cfae','#f4f1ea','#d9b98f','#c9dcd9','#e8d9c4','#bfcfd4'];let n=0;
  for(let t=0;t<14000&&n<max;t++){const i=Math.floor(rnd()*N),far=rnd(),sz=old?10+rnd()*13:13+rnd()*17,o=(rnd()<.5?-1:1)*(WALL+3+sz*.72+far**2*150),[x,,z]=at(i,o),rad=sz*.72;if(taken(x,z,rad)||blocks.some(b=>Math.abs(x-b[0])<b[2]+sz*.52&&Math.abs(z-b[1])<b[2]+sz*.52)||gapTo(x,z)<rad+WALL+2.2||sea(x,z,sz*.7))continue;blocks.push([x,z,sz*.52]);const h=old?5+rnd()*8:far<.55?9+rnd()*20:18+rnd()*48;const y0=Math.min(lift(x-sz*.5,z-sz*.5),lift(x+sz*.5,z-sz*.5),lift(x-sz*.5,z+sz*.5),lift(x+sz*.5,z+sz*.5));d.position.set(x,y0+h/2-1,z);d.scale.set(sz,h+2,sz);d.updateMatrix();im.setMatrixAt(n,d.matrix);im.setColorAt(n++,C(tint[Math.floor(rnd()*tint.length)]))}
  im.count=n;im.frustumCulled=false;wd.add(im)}
// turquoise domes and minarets
if(TK.domes){const tile=std('#0d9aa6',.28),sand=std('#d8b982',.85),band=std('#1c4f9c',.35);let n=0;for(let t=0;t<2500&&n<(TK.city?16:9);t++){const i=Math.floor(rnd()*N),o=(rnd()<.5?-1:1)*(WALL+22+rnd()*70),[x,,z]=at(i,o);if(gapTo(x,z)<WALL+17||taken(x,z,12)||blocks.some(b=>Math.abs(x-b[0])<b[2]+9&&Math.abs(z-b[1])<b[2]+9)||sea(x,z,12))continue;occ.push([x,z,13]);n++;const r=6+rnd()*4,y0=lift(x,z)-.6;box(r*2.3,r*1.3+4,r*2.3,sand,x,y0+r*.65-2,z);const cy=(a,b,h,m,y,q=28)=>{const e=new T.Mesh(new T.CylinderGeometry(a,b,h,q),m);e.position.set(x,y0+y,z);wd.add(e);return e};cy(r*.84,r*.84,r*.7,band,r*1.65);const dm=new T.Mesh(new T.LatheGeometry([[0,1.32],[.12,1.2],[.42,1.02],[.78,.72],[.97,.38],[1,.12],[.93,0]].map(p=>new T.Vector2(p[0]*r*.9,p[1]*r)),28),tile);dm.position.set(x,y0+r*2,z);wd.add(dm);
  if(n%2){const e=cy(1.1,1.9,r*3.6,sand,r*1.8,16);e.position.x+=r*1.9;const f=cy(1.45,1.2,1.3,band,r*3.65,16);f.position.x+=r*1.9;const h=cy(.05,1.2,2,tile,r*3.65+1.6,16);h.position.x+=r*1.9}}}
// lamps: streets and night races
if(TK.city||TK.night){const hgt=TK.night?17:9,lm=new T.InstancedMesh(new T.BoxGeometry(TK.night?.4:.16,hgt,TK.night?.4:.16),new T.MeshLambertMaterial({color:C('#3c4a4d')}),500),hm=new T.InstancedMesh(new T.BoxGeometry(TK.night?2.6:.5,TK.night?1:.16,2.6),new T.MeshBasicMaterial({color:TK.night?0xffffff:0xfff0cc,fog:!TK.night}),500),d=new T.Object3D();let c=0;for(let i=0;i<N&&c<500;i+=TK.night?13:9){const s=(i/(TK.night?13:9))%2?1:-1,e=EDGE[s][i]+(TK.night?2:.9),o=s*e;if(K[i]*o>.8)continue;const p=at(i,o,hgt/2);if(gapTo(p[0],p[2])<e-1||tunnel(i))continue;d.rotation.set(0,yaw(i),0);d.position.set(...p);d.updateMatrix();lm.setMatrixAt(c,d.matrix);d.position.set(...at(i,o-s*(TK.night?.6:1.1),hgt));d.updateMatrix();hm.setMatrixAt(c++,d.matrix)}lm.count=hm.count=c;lm.frustumCulled=hm.frustumCulled=false;wd.add(lm,hm)}
// trees, bushes, dunes, grass
{const boxed=(x,z)=>blocks.some(b=>Math.abs(x-b[0])<b[2]+1&&Math.abs(z-b[1])<b[2]+1),pop=new T.LatheGeometry([[0,-4.5],[.35,-4.4],[1.1,-3],[1.35,-1],[1.05,1.5],[.5,3.6],[0,4.6]].map(p=>new T.Vector2(...p)),7),g=new T.IcosahedronGeometry(1.8,1),mat=new T.MeshLambertMaterial({vertexColors:true}),shade=(q,lo,hi)=>{const p=q.attributes.position,c=[];for(let i=0;i<p.count;i++){const f=clamp((p.getY(i)-lo)/(hi-lo),0,1),v=.45+.8*f;c.push(v*1.05,v,v*.85)}q.setAttribute('color',new T.Float32BufferAttribute(c,3))},nt=touchy?Math.round(TK.trees*.5):TK.trees,A=new T.InstancedMesh(pop,mat,Math.max(1,nt)),B=new T.InstancedMesh(g,mat,TK.bush),d=new T.Object3D();
shade(pop,-4.5,4.6);shade(g,-1.6,1.8);let a=0,b=0;for(let t=0;t<11000&&(a<nt||b<TK.bush);t++){const i=Math.floor(rnd()*N),sd=rnd()<.5?-1:1,o=sd*(EDGE[sd][i]+(TK.city?3+rnd()*7:5+rnd()**2*170)),[x,,z]=at(i,o);if(gapTo(x,z)<(TK.city?WALL+2.4:WALL+4)||taken(x,z,2)||boxed(x,z))continue;{let bad=false;for(let j=0;j<N&&!bad;j+=3){const dx=x-X[j],dz=z-Z[j];if(dx*dx+dz*dz<1600&&Math.hypot(dx,dz)<EDGE[-dx*TZ[j]+dz*TX[j]>0?1:-1][j]+2)bad=true}if(bad||sea(x,z,4))continue}const s=(TK.city?.55:.8)+rnd()*(TK.city?.4:1),tall=nt>0&&rnd()<nt/(nt+TK.bush);
 d.scale.set(s,s*(tall?1.1+rnd()*.5:.75),s);d.position.set(x,lift(x,z)+(tall?4.5*d.scale.y-.25:.8),z);d.rotation.y=rnd()*6;d.updateMatrix();const q=C((TK.land!=='green'?['#8a8452','#9a8c58','#77784a','#a39461']:['#3f6b3c','#4d7a41','#5d8747','#356049'])[Math.floor(rnd()*4)]);if(TK.night)q.multiplyScalar(.45);
 if(tall&&a<nt){A.setMatrixAt(a,d.matrix);A.setColorAt(a++,q)}else if(!tall&&b<TK.bush){B.setMatrixAt(b,d.matrix);B.setColorAt(b++,q)}}
if(!a)A.setColorAt(0,C('#ffffff'));A.count=a;B.count=b;A.frustumCulled=B.frustumCulled=false;wd.add(A,B);
if(TK.land==='sand'){const n=60,dm=new T.InstancedMesh(new T.SphereGeometry(1,20,8,0,6.3,0,1.57),new T.MeshLambertMaterial({color:C(TK.night?'#4a443c':'#d9b981')}),n);let k=0;for(let t=0;t<900&&k<n;t++){const i=Math.floor(rnd()*N),sd=rnd()<.5?-1:1,r=22+rnd()*46,[x,,z]=at(i,sd*(EDGE[sd][i]+r+8+rnd()*120));if(gapTo(x,z)<r+WALL+20||taken(x,z,r))continue;d.rotation.set(0,rnd()*6,0);d.scale.set(r,r*(.12+rnd()*.1),r*(.5+rnd()*.4));d.position.set(x,lift(x,z)-r*.03-.4,z);d.updateMatrix();dm.setMatrixAt(k++,d.matrix)}dm.count=k;dm.frustumCulled=false;wd.add(dm)}
const tg=new T.BufferGeometry(),tp=[];for(let k=0;k<5;k++){const an=k*1.3,x=Math.cos(an)*.12,z=Math.sin(an)*.12,lx=x*2.6,lz=z*2.6;tp.push(x-.035,0,z,x+.035,0,z,lx,.26+k%3*.07,lz)}tg.setAttribute('position',new T.Float32BufferAttribute(tp,3));tg.computeVertexNormals();
const TN=TK.city?1:TK.land==='sand'?1800:touchy?3000:9000,tu=new T.InstancedMesh(tg,new T.MeshBasicMaterial({side:T.DoubleSide}),TN);d.rotation.set(0,0,0);for(let i=0;i<TN;i++){const k=Math.floor(rnd()*N),o=(rnd()<.5?-1:1)*(HW+1.6+rnd()**1.4*7),wide=EDGE[Math.sign(o)][k]>WALL+2,s=wide||Math.sign(o)===PIT.s&&inPit(k)||Math.abs(o)>EDGE[Math.sign(o)][k]-.3?0:.7+rnd()*1.1;d.position.set(...at(k,o));d.rotation.set(0,rnd()*6,0);d.scale.set(s,s,s);d.updateMatrix();tu.setMatrixAt(i,d.matrix);tu.setColorAt(i,C((TK.land!=='green'?['#a8975c','#b7a56a','#8f8450']:['#7f9c55','#96ad62','#6d8c4b'])[i%3]))}tu.frustumCulled=false;wd.add(tu);tufts=tu}
// what makes each circuit recognisable
{const merge=(parts)=>{const p=[],n=[],c=[];for(const [g0,col,x,y,z] of parts){const g=g0.toNonIndexed(),a=g.attributes,q=C(col);for(let i=0;i<a.position.count;i++){p.push(a.position.getX(i)+x,a.position.getY(i)+y,a.position.getZ(i)+z);n.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));c.push(q.r,q.g,q.b)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g},vm=()=>new T.MeshLambertMaterial({vertexColors:true}),d=new T.Object3D();
// retaining walls where one stretch runs above another
for(const s of [-1,1]){const drop=Array.from({length:N},(_,i)=>{if(ROOM[s][i]>56)return 0;const o=s*(EDGE[s][i]+1.6);return hs(i,s*EDGE[s][i])-lift(X[i]-TZ[i]*o,Z[i]+TX[i]*o)});const e=i=>s*(EDGE[s][i]+.12);strip(e,e,i=>-drop[i]-1.5,.02,paint,i=>drop[i]>.5||drop[w(i+1)]>.5,i=>(i>>2)%2?'#a59d8c':'#b0a897')}
// tunnel: solid on the land side, open columns towards the water, lights along the roof
if(TUN){const on=i=>i>=TUN[0]&&i<TUN[1],h=5.4,L=i=>-Math.min(EDGE[-1][i]+.4,HW+2.9),Rr=i=>Math.min(EDGE[1][i]+.4,HW+2.9),cm=std('#b9b2a4',.9,{side:T.DoubleSide}),top=std('#8d8a83',.95,{side:T.DoubleSide});strip(L,Rr,h,h,top,on);strip(L,Rr,.066,.066,new T.MeshBasicMaterial({color:0x06090b,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide}),on);strip(L,Rr,h+1.1,h+1.1,cm,on);strip(Rr,Rr,0,h+1.1,cm,on);strip(L,L,h-.9,h+1.1,cm,on);strip(-1.1,-.75,h-.06,h-.06,new T.MeshBasicMaterial({color:0xfff0c8,side:T.DoubleSide}),i=>on(i)&&i%4<2);strip(.75,1.1,h-.06,h-.06,new T.MeshBasicMaterial({color:0xfff0c8,side:T.DoubleSide}),i=>on(i)&&i%4<2);
 const im=new T.InstancedMesh(new T.BoxGeometry(.8,h,.7),cm,200);let n=0;for(let i=TUN[0];i<TUN[1];i+=3){d.position.set(...at(i,L(i),h/2));d.rotation.set(0,yaw(i),0);d.scale.set(1,1,1);d.updateMatrix();im.setMatrixAt(n++,d.matrix)}im.count=n;im.frustumCulled=false;wd.add(im);
 for(const i of [TUN[0],TUN[1]]){const a=L(i),b=Rr(i),q=box(1,2.2,b-a+1.4,cm,...at(i,(a+b)/2,h+.6),yaw(i))}}
// boats in the harbour
if(SEA){const g=merge([[new T.BoxGeometry(9,1.5,3),'#f4f6f5',0,.5,0],[new T.CylinderGeometry(1.5,1.5,1.5,3),'#f4f6f5',5,.5,0],[new T.BoxGeometry(4.6,1.1,2.4),'#e6ebea',-.6,1.8,0],[new T.BoxGeometry(4.7,.5,2.45),'#20343a',-.5,1.9,0],[new T.BoxGeometry(2.4,.7,1.9),'#f4f6f5',-1,2.7,0]]),im=new T.InstancedMesh(g,vm(),90),got=[];let n=0;for(let t=0;t<2600&&n<90;t++){const i=SEA.a+Math.floor(rnd()*(SEA.b-SEA.a)),o=SEA.s*(EDGE[SEA.s][w(i)]+17+rnd()**1.6*150),x=X[w(i)]-TZ[w(i)]*o,z=Z[w(i)]+TX[w(i)]*o,k=.8+rnd()**2*2.2;if(!sea(x,z,-6*k)||got.some(q=>Math.hypot(q[0]-x,q[1]-z)<6*(k+q[2])))continue;got.push([x,z,k]);d.position.set(x,SEA.y,z);d.scale.set(k,k,k);d.rotation.set(0,yaw(i)+(rnd()<.7?1.57:0)+rnd()*.12,0);d.updateMatrix();im.setMatrixAt(n++,d.matrix)}im.count=n;im.frustumCulled=false;wd.add(im)}
// the old fortress wall with its towers
if(TK.castle){const [a,b,s]=TK.castle.map((q,k)=>k<2?Math.round(q/DS):q),o=i=>s*(EDGE[s][w(i)]+1.5),st=tex(256,256,g=>{g.fillStyle='#c6a873';g.fillRect(0,0,256,256);for(let y=0;y<16;y++)for(let x=0;x<9;x++){const v=rnd();g.fillStyle=v<.33?'#b99a66':v<.66?'#cfb381':'#c2a36d';g.fillRect(x*32+(y%2)*16-16,y*16,30.5,14.6)}});st.wrapS=st.wrapT=T.RepeatWrapping;const wm=new T.MeshStandardMaterial({map:st,roughness:.95,side:T.DoubleSide}),sm2=std('#c2a470',.95),fine=i=>gapTo(...[0,2].map(k=>at(i,o(i)+s*4)[k]))>Math.abs(o(i))+1;
 {const p=[],uv=[],n=[];for(let i=a;i<b;i++){if(!fine(i))continue;const A=at(i,o(i),-1),B=at(i+1,o(i+1),-1),H=9.5,u=i*DS/8,v=(i+1)*DS/8,q=w(i);for(const [P,y,tu,tv] of [[A,0,u,0],[B,0,v,0],[A,H,u,1.2],[B,0,v,0],[B,H,v,1.2],[A,H,u,1.2]]){p.push(P[0],P[1]+y,P[2]);uv.push(tu,tv);n.push(TZ[q]*s,0,-TX[q]*s)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));const m=new T.Mesh(g,wm);m.receiveShadow=true;wd.add(m)}
 const cr=new T.InstancedMesh(new T.BoxGeometry(1.5,1.1,.9),sm2,600);let c=0;for(let i=a;i<b&&c<600;i++){if(!fine(i))continue;d.position.set(...at(i,o(i),9));d.rotation.set(0,yaw(i),0);d.scale.set(1,1,1);d.updateMatrix();cr.setMatrixAt(c++,d.matrix)}cr.count=c;cr.frustumCulled=false;wd.add(cr);
 for(let i=a;i<=b;i+=16){if(!fine(i))continue;const p=at(i,o(i)+s*2.6),t=new T.Mesh(new T.CylinderGeometry(3,3.4,15,20),wm);t.position.set(p[0],p[1]+5,p[2]);wd.add(t);const e=new T.Mesh(new T.CylinderGeometry(3.45,3.2,1.3,20),sm2);e.position.set(p[0],p[1]+13,p[2]);wd.add(e)}}
// the abandoned banked oval crosses overhead
if(TK.oval){const i0=Math.round(TK.oval/DS),c=at(i0,0),h=Math.atan2(TX[i0],-TZ[i0])+.45,Rd=330,cx=c[0]-Math.sin(h)*Rd,cz=c[2]+Math.cos(h)*Rd,p=[],uv=[],ix=[],ct=tex(256,256,g=>{speck('#a7a49b',['#9b988f','#b3b0a7','#8f8c84'],7000,5)(g);g.fillStyle='rgba(60,58,52,.35)';for(let y=0;y<4;y++)g.fillRect(0,y*64,512,3)});ct.wrapS=ct.wrapT=T.RepeatWrapping;const cm=new T.MeshStandardMaterial({map:ct,roughness:.95,side:T.DoubleSide}),pm=std('#9d9a91',.95);let n=0;
 for(let k=-40;k<=40;k++){const a=h-Math.PI/2+k*.0105,ca=Math.cos(a),sa=Math.sin(a),r0=Rd-5,r1=Rd+5,X0=cx+ca*r0,Z0=cz+sa*r0,X1=cx+ca*r1,Z1=cz+sa*r1,y0=c[1]+6.6,ok=gapTo(cx+ca*Rd,cz+sa*Rd,i0,40)>WALL+16;if(!ok)continue;const q=p.length/3;p.push(X0,y0,Z0,X1,y0+4.6,Z1,X1,y0+3.4,Z1,X0,y0-1,Z0);uv.push(0,k*.3,1,k*.3,1.2,k*.3,1.4,k*.3);n++;if(k>-40&&p.length>12&&n>1)for(const [u,v] of [[0,1],[1,2],[2,3],[3,0]])ix.push(q-4+u,q-4+v,q+u,q+u,q-4+v,q+v);
  const dd=gapTo(cx+ca*Rd,cz+sa*Rd);if(k%2===0&&dd>EDGE[1][i0]+3&&dd>EDGE[-1][i0]+3)for(const r of [Rd-4,Rd+4]){const x=cx+ca*r,z=cz+sa*r,g=lift(x,z)-1,t=y0+(r>Rd?3.2:-.6);box(.9,t-g,.9,pm,x,(t+g)/2,z,-a);occ.push([x,z,3])}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,cm);m.castShadow=m.receiveShadow=true;wd.add(m)}
}
// racing line
lineG=new T.BufferGeometry();lineC=new Float32Array(N*18);
{const p=[];for(let i=0;i<N;i++){const f=.62,j=w(i+1),q=(k,o)=>[LX[k]-TZ[k]*o,hs(k,OFF[k]+o)+.055,LZ[k]+TX[k]*o],m=(o)=>{const a=q(i,o),b=q(j,o);return a.map((v,k)=>v+(b[k]-v)*f)};p.push(...q(i,-.22),...q(i,.22),...m(-.22),...q(i,.22),...m(.22),...m(-.22))}
lineG.setAttribute('position',new T.Float32BufferAttribute(p,3));lineG.setAttribute('color',new T.BufferAttribute(lineC,3))}
line=new T.Mesh(lineG,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.75}));line.frustumCulled=false;wd.add(line);
for(let i=0;i<N*6;i++){lineC[i*3]=cGo.r;lineC[i*3+1]=cGo.g;lineC[i*3+2]=cGo.b}
layMap()}
const cGo=C('#2ee0c8'),cLift=C('#ffd34d'),cStop=C('#ff4a26'),tc=new T.Color();
function paintLine(){const sp=car.u;for(let k=-3;k<110;k++){const i=w(car.i+k),e=sp-PR.v[i],dist=Math.max(1,k*DS),need=e>0?(sp*sp-PR.v[i]**2)/(2*dist):0,cap=.8*F.mu*(G+F.kl*sp*sp/M*.6),q=(need-G*SL[i])/cap;
  tc.copy(q>.5?cStop:q>.27?cLift:cGo);for(let v=0;v<6;v++){lineC[i*18+v*3]=tc.r;lineC[i*18+v*3+1]=tc.g;lineC[i*18+v*3+2]=tc.b}}lineG.attributes.color.needsUpdate=true}

/* ---------- Cars: modelled in Blender, shading baked per vertex ---------- */
const MODEL={},FILES=['modern','v10','turbo','classic'],BYTES=[1795440,1712672,1344490,1050841];
const raw=(s,K)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new K(u.buffer)};
function unpack(n){const g=new T.BufferGeometry(),p=raw(n.pos,Int16Array),q=raw(n.nrm,Int8Array),a=raw(n.ao,Uint8Array),u=raw(n.uv,Uint16Array),P=new Float32Array(p.length),Q=new Float32Array(p.length),A=new Float32Array(p.length),U=new Float32Array(u.length);
  for(let i=0;i<p.length;i++){P[i]=p[i]/1e4;Q[i]=q[i]/127;A[i]=.3+.7*(a[i/3|0]/255)}for(let i=0;i<u.length;i++)U[i]=u[i]/65535;
  g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(Q,3));g.setAttribute('color',new T.BufferAttribute(A,3));g.setAttribute('uv',new T.BufferAttribute(U,2));g.setIndex(new T.BufferAttribute(raw(n.idx,n.n>65535?Uint32Array:Uint16Array),1));for(const [m,s,c] of n.groups)g.addGroup(s,c,m);return g}
async function model(k,note){if(MODEL[k])return MODEL[k];const d=await grab('cars/'+FILES[k]+'.json',BYTES[k],note),o={spec:d.spec,scale:d.scale,piv:d.piv,hi:{},lo:{}};for(const l of ['hi','lo'])for(const n in d[l])o[l][n]=unpack(d[l][n]);return MODEL[k]=o}
const mix=(a,b,t)=>{const h=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),p=h(a),q=h(b);return '#'+p.map((v,i)=>Math.round(v+(q[i]-v)*t).toString(16).padStart(2,'0')).join('')},lum=c=>[1,3,5].reduce((s,i,k)=>s+parseInt(c.slice(i,i+2),16)*[.3,.59,.11][k],0);
// paint job: left side, right side and plan view on one sheet, drawn in metres on the car
function livery(type,col,num,W){const H=W*.75,[m,t]=PAINT[col],deep=mix(m,'#050b0d',lum(m)>200?.78:.6),ink=lum(m)>150?'#0c1a1d':'#ffffff',FF='"Sofia Sans Extra Condensed",sans-serif';
  const x=tex(W,H,g=>{g.fillStyle=m;g.fillRect(0,0,W,H);
   const poly=(c,...p)=>{g.fillStyle=c;g.beginPath();p.forEach((q,i)=>g[i?'lineTo':'moveTo'](q[0],q[1]));g.closePath();g.fill()},curve=(c,wd,...p)=>{g.strokeStyle=c;g.lineWidth=wd;g.beginPath();g.moveTo(...p[0]);for(let i=1;i<p.length-1;i++){const e=i===p.length-2?p[i+1]:[(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2];g.quadraticCurveTo(...p[i],...e)}g.stroke()};
   const side=fn=>{for(const s of [0,1]){g.save();g.beginPath();g.rect(0,H*(1-(s+1)/3),W,H/3);g.clip();g.transform(W/6,0,0,-(H/3)/1.15,2.85*W/6,H*(1-s/3));fn((str,px,pz,h,c,sk=0)=>{g.save();g.translate(px,pz);g.scale((s?1:-1)*h/100,-h/100);g.transform(1,0,-sk,1,0,0);g.font='800 130px '+FF;g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;g.fillText(str,0,6);g.restore()});g.restore()}};
   const top=fn=>{g.save();g.beginPath();g.rect(0,0,W,H/3);g.clip();g.transform(W/6,0,0,-(H/3)/2.1,2.85*W/6,H/6);fn((str,px,h,c)=>{g.save();g.translate(px,0);g.scale(h/100,-h/100);g.rotate(-Math.PI/2);g.font='800 130px '+FF;g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;g.fillText(str,0,6);g.restore()});g.restore()};
   if(type===0){side(tx=>{poly('#12181a',[1.4,0],[1.35,.2],[.46,.27],[-.3,.25],[-1.2,.22],[-1.7,.3],[-2.4,.33],[-2.4,0]);poly(deep,[-.12,1.15],[-.3,.66],[-.95,.52],[-1.7,.40],[-2.9,.36],[-2.9,1.15]);curve(t,.03,[-.1,1.15],[-.3,.655],[-.95,.515],[-1.7,.395],[-2.9,.35]);curve(t,.018,[2.9,.30],[1.9,.36],[1,.33],[.5,.31]);poly(t,[3.1,0],[3.1,1],[2.74,1],[2.66,0]);poly(t,[-2.9,1.15],[-2.56,1.15],[-2.70,.3],[-2.9,.3]);tx(num,-.93,.70,.27,'#fff',-.18);tx('LOCHIN',-.42,.46,.115,ink,-.18);tx('WET LINE',1.42,.475,.085,ink,-.18);tx(num,-2.44,.80,.2,'#fff')});
     top(tx=>{poly(t,[3.1,-1],[3.1,1],[2.72,1],[2.72,-1]);poly(deep,[-.12,-.2],[-.5,-.36],[-1.4,-.4],[-2.3,-.3],[-2.3,.3],[-1.4,.4],[-.5,.36],[-.12,.2]);curve(t,.03,[-.12,-.2],[-.5,-.375],[-1.4,-.415],[-2.3,-.31]);curve(t,.03,[-.12,.2],[-.5,.375],[-1.4,.415],[-2.3,.31]);poly(deep,[-2.35,-1.05],[-2.35,1.05],[-2.85,1.05],[-2.85,-1.05]);poly(t,[-2.4,-.14],[-2.4,.14],[-2.85,.14],[-2.85,-.14]);tx(num,2.12,.19,ink)})}
   if(type===1){side(tx=>{poly('#f2f6f5',[2.9,0],[2.9,.40],[1.6,.44],[.5,.30],[-.4,.24],[-1.2,.34],[-1.5,.56],[-1.7,.7],[-1.7,0]);curve(t,.035,[2.9,.415],[1.6,.455],[.5,.315],[-.4,.255],[-1.2,.355],[-1.7,.72]);poly(deep,[-1.5,1.15],[-1.62,.3],[-2.9,.3],[-2.9,1.15]);poly(t,[-1.98,1.15],[-2.06,.3],[-2.9,.3],[-2.9,1.15]);tx(num,-.78,.76,.25,'#fff');tx('WET LINE',-.05,.47,.14,ink);tx(num,-1.82,.7,.24,'#fff')});
     top(tx=>{poly('#f2f6f5',[2.9,-.045],[2.9,.045],[1,.09],[1,-.09]);poly(t,[2.9,-1],[2.9,1],[2.44,1],[2.44,-1]);tx(num,1.35,.16,'#0c1a1d')})}
   if(type===2){side(tx=>{poly('#f2f6f5',[2.9,0],[2.9,.225],[1.2,.255],[-2.9,.255],[-2.9,0]);poly(t,[2.9,.24],[2.9,.262],[1.2,.295],[-2.9,.295],[-2.9,.27],[1.2,.27]);poly(t,[1.2,.318],[1.2,.332],[-2.9,.332],[-2.9,.318]);poly(deep,[-1.3,1.15],[-1.45,.45],[-2.9,.45],[-2.9,1.15]);poly('#f2f6f5',[-1.36,1.15],[-1.51,.45],[-1.56,.45],[-1.41,1.15]);tx(num,-1.83,.76,.3,'#fff');tx('TURBO',-.1,.18,.13,'#0c1a1d',-.18);tx(num,.95,.42,.13,ink)});
     top(tx=>{poly('#f2f6f5',[2.9,-.13],[2.9,.13],[1,.17],[1,-.17]);poly(t,[2.9,-.16],[2.9,-.13],[1,-.17],[1,-.2]);poly(t,[2.9,.16],[2.9,.13],[1,.17],[1,.2]);tx(num,1.55,.24,'#0c1a1d')})}
   if(type===3){side(tx=>{poly(t,[2.9,0],[2.9,1.15],[1.86,1.15],[1.86,0]);g.fillStyle='#f6f8f7';g.beginPath();g.arc(-.12,.43,.155,0,7);g.fill();tx(num,-.12,.43,.2,'#0c1a1d');CZ?.decal(g,tx,ink)});
     top(tx=>{poly('#f2f6f5',[2.9,-.085],[2.9,.085],[-.6,.085],[-.6,-.085]);poly(t,[2.9,-1],[2.9,1],[1.86,1],[1.86,-1]);g.fillStyle='#f6f8f7';g.beginPath();g.arc(1.32,0,.17,0,7);g.fill();tx(num,1.32,.21,'#0c1a1d')})}
   if(col>11)CZ?.wear(g,W,H)});
  x.anisotropy=8;return x}
const BLOB=tex(128,64,g=>{g.save();g.scale(1,.5);const l=g.createRadialGradient(64,64,10,64,64,64);l.addColorStop(0,'rgba(0,0,0,.85)');l.addColorStop(.55,'rgba(0,0,0,.6)');l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(0,0,128,128);g.restore()}),blobM=new T.MeshBasicMaterial({map:BLOB,transparent:true,opacity:.62,depthWrite:false}),blobG=new T.PlaneGeometry(6.6,2.7);
function ground4(g){const b=new T.Mesh(blobG,blobM);b.rotation.x=-Math.PI/2;b.position.set(.1,.049,0);b.userData.keep=1;b.renderOrder=1;g.add(b)}
const BAND=['#e5352c','#2fae55','#2f7fe0'];
function buildCar(ghost,type,col){const D=MODEL[type],g=new T.Group(),[main,trim]=PAINT[col],V={vertexColors:true};
  const gm=ghost&&new T.MeshBasicMaterial({color:C('#e9ffff'),transparent:true,opacity:.16,depthWrite:false}),std=(c,r,m=0,e={})=>new T.MeshStandardMaterial({color:C(c),roughness:r,metalness:m,...V,...e});
  const M=ghost?Array(12).fill(gm):[new T.MeshPhysicalMaterial({map:livery(type,col,S.num,touchy?1024:2048),roughness:.42,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.25,side:T.DoubleSide,...V}),std('#262d31',.4,.2,{envMapIntensity:1.1,side:T.DoubleSide}),std(trim,.32),std('#eef2f1',.3),std('#9aa4a8',.24,.9),std('#2a2b2d',.86),std(bandOf(S.ty),.7),std(trim,.18),new T.MeshStandardMaterial({color:0x08090a,roughness:.05,metalness:.6}),new T.MeshBasicMaterial({color:0xff2a10}),new T.MeshStandardMaterial({color:0xcfe6ea,transparent:true,opacity:.35,roughness:.05,side:T.DoubleSide}),std('#070809',.95)];
  const put=(q,p)=>{const o=new T.Mesh(D.hi[q],ghost?gm:M);o.castShadow=!ghost;p.add(o);return o},flap=(q,p)=>{if(!D.hi[q])return[];const h=new T.Group(),o=put(q,h);h.position.set(p[0],p[1],0);o.position.set(-p[0],-p[1],0);g.add(h);return[h]};
  put('body',g);const ff=flap('flapF',D.piv[0]),rf=flap('flapR',D.piv[1]),wh=[];
  for(const [n,q,sd] of [['front','wheelF',1],['front','wheelF',-1],['rear','wheelR',1],['rear','wheelR',-1]]){const [px,py,pz]=D.spec[n],a=new T.Group(),s=new T.Group();a.position.set(px,py,pz*sd);put(q,s);a.add(s);const h=sd<0?'hubL':'hubR';if(n==='front'&&D.hi[h])put(h,a);g.add(a);wh.push([a,s,py])}
  if(!ghost)ground4(g);const lamp={visible:true};if(!ghost){const on=M[9];Object.defineProperty(lamp,'visible',{set:v=>on.color.setHex(v?0xff2a10:0x3a0805),get:()=>1})}
  g.userData={wh,ff,rf,lamp,bandC:ghost?gm:M[6],mats:M};if(!ghost&&CZ)CZ.helmet(g,D,M);g.rotation.order='YXZ';sc.add(g);return g}
// rivals use the light model: wheels and flaps folded in, two draw calls
function rivalCar(type,col,num){const D=MODEL[type],g=new T.Group(),trim=C(PAINT[col][1]),pal=[null,C('#262d31'),trim,C('#eef2f1'),C('#8d979b'),C('#2a2b2d'),C('#ffffff'),trim,C('#0a0c0d'),C('#ff2a10'),C('#b9cdd1'),C('#070809')],sets=[[[],[],[],[]],[[],[],[]]],bandV=[];
  const add=(q,px=0,py=0,pz=0)=>{const a=q.attributes,I=q.index.array;for(const {start,count,materialIndex:m} of q.groups){const t=sets[m?1:0];for(let i=start;i<start+count;i++){const v=I[i];t[0].push(a.position.getX(v)+px,a.position.getY(v)+py,a.position.getZ(v)+pz);t[1].push(a.normal.getX(v),a.normal.getY(v),a.normal.getZ(v));const ao=a.color.getX(v);if(m){const c=pal[m];if(m===6)bandV.push(t[2].length/3,ao);t[2].push(c.r*ao,c.g*ao,c.b*ao)}else{t[2].push(ao,ao,ao);t[3].push(a.uv.getX(v),a.uv.getY(v))}}}};
  for(const n in D.lo){if(n==='wheelF')for(const s of [1,-1])add(D.lo[n],D.spec.front[0],D.spec.front[1],D.spec.front[2]*s);else if(n==='wheelR')for(const s of [1,-1])add(D.lo[n],D.spec.rear[0],D.spec.rear[1],D.spec.rear[2]*s);else if(n==='hubL')add(D.lo[n],D.spec.front[0],D.spec.front[1],-D.spec.front[2]);else if(n==='hubR')add(D.lo[n],D.spec.front[0],D.spec.front[1],D.spec.front[2]);else add(D.lo[n])}
  sets.forEach((t,k)=>{const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(t[0],3));q.setAttribute('normal',new T.Float32BufferAttribute(t[1],3));q.setAttribute('color',new T.Float32BufferAttribute(t[2],3));if(!k)q.setAttribute('uv',new T.Float32BufferAttribute(t[3],2));const o=new T.Mesh(q,new T.MeshStandardMaterial(k?{vertexColors:true,roughness:.55,side:T.DoubleSide}:{vertexColors:true,map:livery(type,col,num,1024),roughness:.3,envMapIntensity:1.2,side:T.DoubleSide}));o.castShadow=true;g.add(o);if(k)g.userData.band=[q.attributes.color,bandV]});ground4(g);g.rotation.order='YXZ';return g}
function reband(c){const [a,v]=c.mesh.userData.band,q=C(bandOf(c.ty));for(let i=0;i<v.length;i+=2)a.setXYZ(v[i],q.r*v[i+1],q.g*v[i+1],q.b*v[i+1]);a.needsUpdate=true}
/* ---------- Driver's view: what you see from inside the helmet ---------- */
// head and mirrors in model units (x ahead, y up, z right); wheel: 0 modern, 1 early electronic, 2 leather, 3 wood
const SEAT=[{h:[.09,.768],m:[.7252,.50,.72,.128,.05],w:0},{h:[.10,.80],m:[.6202,.40,.70,.118,.049],w:1},{h:[.06,.80],m:[.5702,.36,.70,.137,.057],w:2},{h:[.05,.83],m:[.4872,.40,.74,.043,0],w:3}];
const MW=640,MH=160,mirT=touchy?null:new T.WebGLRenderTarget(MW,MH);if(mirT)mirT.texture.encoding=T.sRGBEncoding;
const mirC=new T.PerspectiveCamera(19,MW/MH,.3,4500);let mirN=0,slowF=.016,rig=null,wheelTurn=0,leanX=0,leanZ=0,gazeY=0,dashT=0;
function strapIn(D,type){                                               // the body without the driver's helmet, arms and dummy wheel
  if(D.fp)return D.fp;const q=D.hi.body,s=D.scale,[hx,hy]=SEAT[type].h,P=q.attributes.position,I=q.index.array,g=new T.BufferGeometry(),ix=[],post=[];for(const n in q.attributes)g.setAttribute(n,q.attributes[n]);
  const drop=(m,x,y,z)=>{const a=Math.abs(z),dx=x-hx,dy=y-hy;return m===7||m===8?dx*dx+dy*dy+z*z<.04||m===8&&a<.08&&dx>.3&&dx<.52&&dy<0:m===3?a<.29&&dx>-.06&&dx<.52&&dy<-.03&&dy>-.27:m===1?a<.14&&dx>.4&&dx<.505&&dy<-.06&&dy>-.2:m===11?a<.24&&dx>-.1&&dx<.27&&dy<-.05&&dy>-.36&&!(a>.155&&dy>-.13):false};
  for(const {start,count,materialIndex:m} of q.groups){const s0=ix.length;for(let i=start;i<start+count;i+=3){const a=I[i],b=I[i+1],c=I[i+2],f=(k)=>(P.getComponent?0:0)+(P.array[a*3+k]+P.array[b*3+k]+P.array[c*3+k])/3/s;const x=f(0),y=f(1),z=f(2);if(drop(m,x,y,z))continue;(type===0&&m===1&&Math.abs(z)<.04&&x>.8&&x<1.01&&y>.655&&y<.872?post:ix).push(a,b,c)}g.addGroup(s0,ix.length-s0,m)}
  if(post.length){g.addGroup(ix.length,post.length,12);for(const v of post)ix.push(v)}
  g.setIndex(ix);return D.fp=g}
function cockpit(g,type,col){const D=MODEL[type],s=D.scale,Q=SEAT[type],[hx,hy]=Q.h,[,trim]=PAINT[col],body=g.children[0],G0=new T.Group(),std=(c,r=.6,m=0)=>new T.MeshStandardMaterial({color:C(c),roughness:r,metalness:m,envMapIntensity:.7}),
  add=(p,geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);p.add(o);return o};
  const eye=new T.Vector3((hx+.055)*s,(hy+.012)*s,0),blk=std('#17191b',.75),rub=std('#23262a',.9),glove=std(trim,.8),suit=std('#dfe4e3',.9),steel=std('#aeb6ba',.3,.9);
  if(!g.userData.mats[12])g.userData.mats.push(new T.MeshStandardMaterial({color:C('#14181a'),roughness:.5,transparent:true,opacity:.3,depthWrite:false}));
  // steering column: faces the driver, top leaning away
  const colG=new T.Group(),spin=new T.Group(),R0=[.15,.14,.142,.165][Q.w];colG.rotation.order='YXZ';colG.rotation.set(-[.38,.36,.3,.26][Q.w],-Math.PI/2,0);colG.position.set((hx+[.45,.45,.47,.49][Q.w])*s,(hy-[.165,.175,.2,.215][Q.w])*s,0);colG.add(spin);G0.add(colG);
  const cv=document.createElement('canvas'),old2=Q.w>1;cv.width=old2?512:384;cv.height=old2?200:224;const tx=new T.CanvasTexture(cv);tx.encoding=T.sRGBEncoding;tx.anisotropy=4;const scr=new T.MeshBasicMaterial({map:tx,toneMapped:false,transparent:old2});
  if(Q.w<2){const w=.128,h=Q.w?.07:.083,sh=new T.Shape(),k=.028;sh.moveTo(-w+k,-h);sh.lineTo(w-k,-h);sh.quadraticCurveTo(w,-h,w,-h+k);sh.lineTo(w,h-k);sh.quadraticCurveTo(w,h,w-k,h);if(Q.w)sh.quadraticCurveTo(0,h-.012,-w+k,h);else sh.lineTo(-w+k,h);sh.quadraticCurveTo(-w,h,-w,h-k);sh.lineTo(-w,-h+k);sh.quadraticCurveTo(-w,-h,-w+k,-h);
    add(spin,new T.ExtrudeGeometry(sh,{depth:.016,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2,curveSegments:8}),blk,0,0,-.012);add(spin,new T.PlaneGeometry(.132,.077),scr,0,.022,.0105);
    const dots=[['#ff5a1f',-.09,.05],['#2fae55',.09,.05],['#f1c232',-.088,-.012],['#2f7fe0',.088,-.012],['#e5352c',-.05,-.052],['#f4f6f5',.05,-.052],['#7f5bd0',0,-.056]];for(const [c,x,y] of dots)add(spin,new T.CylinderGeometry(.0065,.0065,.01,14),std(c,.45),x,y*(Q.w?.86:1),.012,Math.PI/2);
    for(const x of [-.03,.03])add(spin,new T.CylinderGeometry(.011,.012,.014,18),rub,x,-.05*(Q.w?.86:1),.013,Math.PI/2);
    for(const e of [-1,1])add(spin,new T.CylinderGeometry(.0155,.0165,.135,14),rub,e*R0*.98,0,.002)}
  else{const wood=Q.w===3,rim=wood?std('#6d4021',.35):rub;add(spin,new T.TorusGeometry(R0,wood?.0095:.0135,12,56),rim);for(const a of [0,Math.PI,-Math.PI/2])add(spin,new T.BoxGeometry(R0,.024,.004),steel,Math.cos(a)*R0*.5,Math.sin(a)*R0*.5,-.006,0,0,a);add(spin,new T.CylinderGeometry(.033,.036,.022,24),wood?steel:blk,0,0,0,Math.PI/2);
    const d=new T.Group();d.rotation.set(0,-Math.PI/2,0);d.rotation.order='YXZ';d.rotation.x=-.16;d.position.set((hx+.60)*s,(hy-.128)*s,0);add(d,new T.PlaneGeometry(.27,.27*200/512),scr);G0.add(d)}
  // hands hold the wheel, forearms follow them
  const hand=[],arm=[];for(const e of [-1,1]){const h=new T.Group();h.position.set(e*R0,Q.w>1?.012:.004,.006);h.rotation.z=e*(Q.w>1?-.12:-.04);add(h,new T.SphereGeometry(1,16,12),glove,e*.018,-.004,.012).scale.set(.034,.05,.027);for(let k=0;k<4;k++){const f=add(h,new T.CylinderGeometry(.0098,.0088,.05,10),glove,-e*.004,.03-k*.0205,.019,0,0,Math.PI/2+e*.12);f.scale.z=1.1;add(h,new T.SphereGeometry(.0098,10,8),glove,-e*.029,.03-k*.0205-.003,.018)}add(h,new T.CylinderGeometry(.0105,.0095,.052,10),glove,-e*.012,.05,.012,0,0,e*.75);add(h,new T.SphereGeometry(1,12,10),suit,e*.037,-.022,.03).scale.set(.028,.034,.03);spin.add(h);hand.push(h);
    const a=add(G0,new T.CylinderGeometry(.036,.05,1,14),suit);arm.push(a)}
  // mirrors
  const gl=new T.MeshBasicMaterial(mirT?{map:mirT.texture,toneMapped:false,side:T.DoubleSide}:{color:C('#5d737b'),side:T.DoubleSide}),[mx0,mz0,my0,mw,mh]=Q.m;for(const e of [-1,1]){const p=mh?new T.PlaneGeometry(mw*s,mh*s):new T.CircleGeometry(mw*s,28),u=p.attributes.uv;for(let i=0;i<u.count;i++){const a=u.getX(i);u.setXY(i,e<0?1-.44*a:.44*(1-a),.1+u.getY(i)*.8)}const o=new T.Mesh(p,gl);o.rotation.y=-Math.PI/2;o.position.set(mx0*s,my0*s,e*mz0*s);G0.add(o)}
  G0.visible=false;g.add(G0);return{g:G0,eye,spin,hand,arm,body,full:D.hi.body,open:strapIn(D,type),cv,tx,kind:Q.w,s,elbow:[(hx+.13)*s,(hy-.27)*s,.27*s]}}
const v3a=new T.Vector3(),v3b=new T.Vector3(),v3c=new T.Vector3(),UPY=new T.Vector3(0,1,0);
function dashboard(c,rpm){const {cv,tx,kind}=rig,g=cv.getContext('2d'),W=cv.width,H=cv.height,k=Math.round(Math.abs(c.u)*3.6),gr=c.u<-.5?'R':String(gear),F1='"Sofia Sans Extra Condensed","Arial Narrow",sans-serif';g.clearRect(0,0,W,H);g.textAlign='center';g.textBaseline='alphabetic';
  if(kind<2){const amber=kind===1;g.fillStyle=amber?'#14130c':'#070b0d';g.fillRect(0,0,W,H);const n=Math.round(clamp((rpm-.45)/.5,0,1)*15),fl=rpm>.965&&performance.now()%140<70;for(let i=0;i<15;i++){g.fillStyle=fl?'#fff':i<n?(i<5?'#1fd07a':i<10?'#ff3b2a':'#5b86ff'):'#1d282b';g.beginPath();g.arc(20+i*24.6,17,8.5,0,7);g.fill()}
    const ink=amber?'#ffb43a':'#fff',dim2=amber?'#a87a35':'#8fa3a6',T1=(t,x,y,s,q=ink)=>{g.fillStyle=q;g.font=`800 ${s}px ${F1}`;g.fillText(t,x,y)};T1(gr,W/2,172,158);T1(k,68,112,66);T1('km/h',68,138,25,dim2);const tn=turnAt(c.i);
    if(race.on){T1('P'+race.place,W-66,112,66);T1('Lap '+Math.max(1,lapN)+'/'+S.laps,W-66,138,25,dim2)}else{T1(tn>=0?tn+1:'\u2013',W-66,112,66);T1('Turn',W-66,138,25,dim2)}
    g.fillStyle='#1d282b';g.fillRect(16,196,166,14);g.fillRect(W-182,196,166,14);g.fillStyle='#ff3b2a';g.fillRect(16,196,166*Math.min(1,c.brk),14);g.fillStyle='#1fd07a';g.fillRect(W-182,196,166*c.thr,14)}
  else{const dial=(x,r,f,lab,big,red)=>{g.fillStyle='#0b0c0d';g.strokeStyle='#c3c9cb';g.lineWidth=6;g.beginPath();g.arc(x,H/2,r,0,7);g.fill();g.stroke();for(let i=0;i<=10;i++){const a=2.36+i*.471,l=i%5?12:20;g.strokeStyle=red&&i>8?'#ff3b2a':'#f2efe4';g.lineWidth=i%5?3:5;g.beginPath();g.moveTo(x+Math.cos(a)*(r-8),H/2+Math.sin(a)*(r-8));g.lineTo(x+Math.cos(a)*(r-8-l),H/2+Math.sin(a)*(r-8-l));g.stroke()}
      const a=2.36+clamp(f,0,1.03)*4.71;g.strokeStyle='#ff6a2a';g.lineWidth=6;g.lineCap='round';g.beginPath();g.moveTo(x-Math.cos(a)*14,H/2-Math.sin(a)*14);g.lineTo(x+Math.cos(a)*(r-20),H/2+Math.sin(a)*(r-20));g.stroke();g.fillStyle='#0b0c0d';g.fillStyle='#f2efe4';g.font=`800 ${r*.62}px ${F1}`;g.fillText(big,x,H/2+r*.78);g.font=`800 ${r*.26}px ${F1}`;g.fillStyle='#a9aca6';g.fillText(lab,x,H/2-r*.3)};
    dial(136,92,rpm,'gear',gr,1);dial(376,92,Math.abs(c.u)*3.6/340,'km/h',k)}
  tx.needsUpdate=true}
function seated(c,rpm,dt,sp){                                             // place the camera at the driver's eyes and move the hands
  me.updateMatrixWorld(true);const m=me.matrixWorld,k=q=>1-Math.exp(-q*dt),lat=calm?0:clamp(c.r*c.u/45,-1,1),ax=calm?0:clamp(c.ax/45,-1,1);
  leanZ+=(-lat*.022-leanZ)*k(6);leanX+=(-ax*.02-leanX)*k(7);gazeY+=((calm?0:clamp(c.r*.17,-.2,.2))-gazeY)*k(3.5);
  const e=rig.eye,b=calm?0:Math.sin(performance.now()*.071)*.0011*Math.min(1,sp/60)+(c.grass&&sp>3?(Math.random()-.5)*.012:0);v3a.set(e.x+leanX,e.y+b-Math.max(0,-leanX)*.15,leanZ).applyMatrix4(m);v3b.set(e.x+leanX+Math.cos(gazeY)*10,e.y-.62-leanX*9,leanZ+Math.sin(gazeY)*10).applyMatrix4(m);
  cam.position.copy(v3a);cam.up.set(m.elements[4],m.elements[5],m.elements[6]);cam.lookAt(v3b);cam.up.set(0,1,0);cam.rotateZ(-lat*.018);cam.fov=(innerWidth<innerHeight?88:63)+sp*.07;
  wheelTurn+=(clamp(c.d*7,-2.1,2.1)-wheelTurn)*k(14);rig.spin.rotation.z=-wheelTurn;rig.g.updateMatrixWorld(true);
  rig.hand.forEach((h,i)=>{const s=i?1:-1;v3a.set(s*.045,-.03,.036);h.localToWorld(v3a);rig.g.worldToLocal(v3a);v3b.set(rig.elbow[0],rig.elbow[1],s*rig.elbow[2]);v3c.subVectors(v3a,v3b);const l=v3c.length(),a=rig.arm[i];a.position.addVectors(v3a,v3b).multiplyScalar(.5);a.scale.y=l;a.quaternion.setFromUnitVectors(UPY,v3c.divideScalar(l))});
  slowF+=(dt-slowF)*.03;
  if((dashT-=dt)<=0){dashT=.05;dashboard(c,rpm)}}
function mirrors(c){if(!mirT||mirN++%(slowF>.026?5:2))return;const m=me.matrixWorld,sh=R.shadowMap.autoUpdate,rv=rain.visible,sv=streak.visible;v3a.set(-.2,1.12,0).applyMatrix4(m);v3b.set(-30,.1,0).applyMatrix4(m);mirC.position.copy(v3a);mirC.lookAt(v3b);me.visible=false;rain.visible=streak.visible=false;R.shadowMap.autoUpdate=false;R.setRenderTarget(mirT);R.render(sc,mirC);R.setRenderTarget(null);R.shadowMap.autoUpdate=sh;me.visible=true;rain.visible=rv;streak.visible=sv}
function sit(on){if(!rig||rig.on===on)return;rig.on=on;rig.g.visible=on;rig.body.geometry=on?rig.open:rig.full;$('hud').dataset.view=on?'eye':'';if(me.userData.helmet)me.userData.helmet.visible=!on;wheelTurn=leanX=leanZ=gazeY=dashT=0}

let me,gh,crewM=null;const crewD=new T.Object3D();
function crew(k,t){const e=boxAt(k),i=w(Math.floor(e)),f=(e-Math.floor(e))*DS,h=Math.atan2(TZ[i],TX[i]);t=smooth(t);for(let q=0;q<4;q++){const fw=q<2?1.75:-1.75,sd=q%2?1:-1,a=f+(q-1.5)*1.3*(1-t)+fw*t,o=PIT.s*(HW+9.25*(1-t)+BAY*t)+sd*1.3*t;crewD.position.set(X[i]-TZ[i]*o+TX[i]*a,hs(i,o)+.04,Z[i]+TX[i]*o+TZ[i]*a);crewD.rotation.set(0,-h+(t>.5?sd*Math.PI/2:PIT.s*Math.PI/2),0);crewD.scale.set(1,1-.24*t,1);crewD.updateMatrix();crewM.setMatrixAt(k*4+q,crewD.matrix)}crewM.instanceMatrix.needsUpdate=true}
const scrap=g=>{if(!g)return;sc.remove(g);if(g===me&&rig){rig.tx.dispose();rig.g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});rig=null}for(const m of new Set(g.userData.mats)){m.map?.dispose();m.dispose()}};
function garage(){scrap(me);scrap(gh);me=buildCar(false,S.car,S.col);gh=buildCar(true,S.car,S.col);gh.visible=false;rig=cockpit(me,S.car,S.col);shine();const own=C(PAINT[S.col][0]);PIT.own?.color.copy(own);if(crewM){for(let q=0;q<4;q++)crewM.setColorAt(12+q,own);crewM.instanceColor.needsUpdate=true}}
function shine(){const w=TRACKS[S.tk].night?2:S.wx,k=[.42,.95,1.25][w],m=me.userData.mats;for(const q of new Set(m))if('envMapIntensity' in q)q.envMapIntensity=k*(q.metalness>.5?1.7:1);m[0].color.setScalar([.6,.88,1][w])}
await Promise.race([Promise.all(['800 40px "Sofia Sans Extra Condensed"','600 16px "Sofia Sans"'].map(f=>document.fonts.load(f))).catch(()=>{}),new Promise(q=>setTimeout(q,2500))]);
await model(S.car,'Loading the car');garage();
// wheel spray + tyre smoke, rain, skid marks
const dot=tex(64,64,g=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,.9)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)});
const PN=touchy?140:320,pp=new Float32Array(PN*3),pv=new Float32Array(PN*3),life=new Float32Array(PN),pg=new T.BufferGeometry();pp.fill(-900);pg.setAttribute('position',new T.BufferAttribute(pp,3));
const spray=new T.Points(pg,new T.PointsMaterial({map:dot,size:1.7,transparent:true,opacity:.2,depthWrite:false,color:C('#dfeaec')}));spray.frustumCulled=false;sc.add(spray);let pi=0,pe=0;
const RN=touchy?450:1000,rp=new Float32Array(RN*6),rq=Array.from({length:RN},()=>[Math.random()*50,Math.random()*22,Math.random()*50]),rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(rp,3));
const rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:C('#e6f1f3'),transparent:true,opacity:.34,depthWrite:false}));rain.frustumCulled=false;sc.add(rain);
const SN=touchy?70:150,sp3=new Float32Array(SN*6),sq=Array.from({length:SN},()=>[Math.random()*70,.4+Math.random()*7,Math.random()*70]),sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(sp3,3));const streak=new T.LineSegments(sg,new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}));streak.frustumCulled=false;sc.add(streak);
const EN=70,ep=new Float32Array(EN*3).fill(-900),ev=new Float32Array(EN*3),el=new Float32Array(EN),eg2=new T.BufferGeometry();eg2.setAttribute('position',new T.BufferAttribute(ep,3));const spark=new T.Points(eg2,new T.PointsMaterial({color:0xff8a2a,map:dot,size:.085,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));spark.frustumCulled=false;sc.add(spark);let ei=0;
const flame=new T.Mesh(new T.ConeGeometry(.12,.9,10),new T.MeshBasicMaterial({color:0xffa040,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}));flame.visible=false;flame.rotation.order='YXZ';sc.add(flame);let flameT=0,punch=0,roll=0,lastThr=0,lastG=1;
const KN=700,kp=new Float32Array(KN*18),kg=new T.BufferGeometry();kg.setAttribute('position',new T.BufferAttribute(kp,3));const skid=new T.Mesh(kg,new T.MeshBasicMaterial({color:0x050607,transparent:true,opacity:.45,side:T.DoubleSide,depthWrite:false}));skid.frustumCulled=false;sc.add(skid);let ki=0,kl=[null,null];

function weather(){const night=!!TRACKS[S.tk].night,q=(night?NIGHT:WX)[S.wx],a=C(q.top),b=C(q.low),f=C(q.fog);
  skyM.map?.dispose();skyM.map=tex(2048,512,g=>{const l=g.createLinearGradient(0,0,0,512);l.addColorStop(0,q.top);l.addColorStop(.3,q.top);l.addColorStop(.49,q.low);l.addColorStop(.52,q.fog);l.addColorStop(1,q.fog);g.fillStyle=l;g.fillRect(0,0,2048,512);seed=11+S.wx;g.save();g.scale(1,.42);
    const n=[26,60,90][S.wx];for(let i=0;i<n;i++){const y=60+rnd()**.7*170,cx=rnd()*2048,sc=(.35+rnd()*.9)*(y<130?1.5:.8);for(let k=0;k<16;k++){const x=cx+(rnd()-.5)*230*sc,yy=(y+(rnd()-.5)*20*sc)/.42,rr=(16+rnd()*36)*sc;for(const o of [0,-2048,2048]){const gr=g.createRadialGradient(x+o,yy,0,x+o,yy,rr),c=night?(k%3?'38,52,82':'22,32,54'):S.wx===0?'255,255,255':S.wx===1?(k%3?'225,233,234':'150,170,176'):(k%3?'128,150,156':'48,72,80');gr.addColorStop(0,`rgba(${c},${S.wx?.2:.3})`);gr.addColorStop(1,`rgba(${c},0)`);g.fillStyle=gr;g.fillRect(x+o-rr,yy-rr,rr*2,rr*2)}}}g.restore()});skyM.needsUpdate=true;
  sc.fog.color.copy(f);sc.fog.near=q.near;sc.fog.far=q.far;hemi.intensity=q.hemi;hemi.color.copy(b);sun.intensity=q.sun;sun.color.copy(C(q.sunC));ground.material.color.copy(C(night?['#8f8a80','#7d7b76','#6f6f6d'][S.wx]:TRACKS[S.tk].land==='green'?q.grass:TRACKS[S.tk].land!=='city'?['#ffeccd','#d6cbbb','#a89f92'][S.wx]:['#d9d9d6','#a9adad','#7f8587'][S.wx]));tufts.material.color.copy(C(night?'#6d726c':['#ffffff','#b9c4b4','#8b9a8b'][S.wx]));R.toneMappingExposure=q.exp;
  roadM.color.copy(C(q.road));roadM.roughness=S.wx?q.rough*1.7:q.rough;roadM.roughnessMap=S.wx?pud:null;roadM.needsUpdate=true;paint.roughness=S.wx?.35:.7;
  const es=new T.Scene();es.add(new T.Mesh(new T.SphereGeometry(50,16,16),new T.MeshBasicMaterial({map:skyM.map,side:T.BackSide})));const pm=new T.PMREMGenerator(R);sc.environment?.dispose();sc.environment=pm.fromScene(es,.02).texture;pm.dispose();roadM.envMapIntensity=q.env;
  const haze=night?.72:[.0,.35,.68][S.wx],lit=new T.Vector3(.5,.6,-.6).normalize(),rock=C('#566a5e'),peak=C('#6b7484'),snow=C('#f4f9fb'),t=new T.Color();
  for(const m of hills){const p=m.geometry.attributes.position,n=m.geometry.attributes.normal,c=m.geometry.attributes.color,u=m.userData;for(let i=0;i<p.count;i++){const y=p.getY(i),l=.55+.45*Math.abs(n.getX(i)*lit.x+n.getY(i)*lit.y+n.getZ(i)*lit.z);t.copy(rock).lerp(peak,clamp(y/420,0,1));if(y>u.snow)t.copy(snow);t.multiplyScalar(l).lerp(f,clamp(u.tint*.75+haze*(1-u.tint*.5)+(1-clamp(y/90,0,1))*.35,0,.96));c.setXYZ(i,t.r,t.g,t.b)}c.needsUpdate=true}
  shine();rain.visible=S.wx>0;rg.setDrawRange(0,S.wx>1?RN*2:RN*.7);rain.material.opacity=S.wx>1?.36:.24}

/* ---------- Session ---------- */
let mode='menu',camMode=S.cam=load('wl-cam',0)%4||0,cum=0,lapT=0,lapN=0,valid=true,times=[],rec=[],recT=0,best=null,ref=null,msgT=0,sector=0,lastS=0,simT=0;
const key=()=>'wl-best5-'+S.wx+(S.car?'-c'+S.car:'')+(S.md?'-a':'')+(S.tk?'-t'+S.tk:'');
function getBest(){const b=load(key(),null);best=b&&b.n===N?b:null}
function say(t,s=2.2){$('msg').textContent=t;msgT=s}
function begin(){place(N-22);cum=car.s-N;lastS=car.s;lapN=0;lapT=0;valid=true;times=[];rec=[];recT=0;sector=0;kl=[null,null];$('last').textContent=best?'Best '+fmt(best.t):'No best lap yet';$('time').textContent='0:00.000';$('delta').textContent='';say('Go',1.2);camPos=null}
function lapEnd(){const t=lapT;
  if(lapN>0){let txt='Lap '+fmt(t);if(!valid)txt+=', not counted';else if(!best||t<best.t){txt='New best '+fmt(t);best={t,n:N,p:times.map(v=>+v.toFixed(3)),g:rec};save(key(),best)}else txt+=', +'+(t-best.t).toFixed(3);
    say(txt,3.5);$('last').textContent=(best?'Best '+fmt(best.t)+'. ':'')+'Last '+fmt(t)+(valid?'':' (off track)')}
  lapN++;lapT=0;valid=true;times=[];rec=[];recT=0;sector=0;ref=best;$('delta').textContent=''}
let HELP=.55;
let aid=0,gasAid=1;const ARC=.965;
function help(inp,dt){let ease=1;                                                    // driving aids: Arcade steers and brakes with you, Sim only brakes if asked
  const c=car,sp=c.u;if(inp.st===undefined||sp<6||!(S.md||S.bh))return inp;
  let ka,q=0,sl=Math.atan2(c.v,sp),wide=0;
  if(S.md){const la=5+sp*.3,j=w(c.i+Math.round(la/DS)),d=Math.atan2(TZ[j],TX[j])-c.h-sl,e=Math.atan2(Math.sin(d),Math.cos(d));
    if(Math.abs(e)<1.3){const t0=Math.atan2(TZ[c.i],TX[c.i]),out=c.off+Math.sin(c.h+sl-t0)*sp*.35,ex=Math.sign(out)*Math.max(0,Math.abs(out)-HW+4);
      ka=e/la*(inp.st*e>0?.55+.4*Math.min(1,Math.abs(inp.st)*2):.42)*HELP/.55-ex*(inp.st*ex>0?.6:Math.abs(inp.st)>.2?1.9:.7)/(la*la);if(ka*inp.st<0)ka*=1-.55*Math.abs(inp.st);if(Math.abs(out)>HW-.7)wide=Math.min(1,(Math.abs(out)-HW+.7)/3)}else ka=0}
  // brake at the last sensible moment: compare with the fastest speed that still makes the corners ahead
  let want=0;ease=1;if(sp>10){const m=(!CARS[S.car].kl?.87:S.md?ARC:.95),e=w(c.i+Math.round((sp*.1+1.5)/DS)),lim=Math.min(PR.dec[e],PR.dec[c.i]*1.04)*m,over=sp-lim;
    want=over>0?clamp(over*.28,0,1):0;ease=clamp(1-(over+1)/1.6,0,1);if(sp>PR.cor[c.i]*.9)want=Math.max(want,wide*.5)}
  aid+=(want-aid)*Math.min(1,dt*(want>aid?22:16));gasAid+=(ease-gasAid)*Math.min(1,dt*18);
  return{st:inp.st,ka,thr:inp.thr*gasAid,brk:Math.max(inp.brk,aid>.03?aid:0)}}
const log=[];let logT=0;
function tick(dt,inp){gasIn=inp.thr;if(race.on&&mode==='run'){if(!raceTick(dt))return;if(race.state==='done')inp=pilot();car.tow=towed()}if(mode==='run'){inp=help(inp,dt);if((logT+=dt)>=.2){logT=0;if(log.length&&log.wear!==!!race.wear)log.length=0;log.wear=!!race.wear;log.push([turnAt(car.i)+1,Math.round(car.i*DS),Math.round(car.u*3.6),+car.off.toFixed(1),+(inp.st||0).toFixed(1),+inp.thr.toFixed(1),+inp.brk.toFixed(1),car.trap?2:car.grass?1:0,COMP[race.wear&&race.on?mine.ty:S.ty].l,race.on&&race.wear?+mine.wear.toFixed(2):0].join(','));if(log.length>450)log.shift()}}if(race.on&&mine.pit)pitMine(dt);else step(dt,inp);if(mode!=='run')return;
  let d=car.s-lastS;if(d>N/2)d-=N;if(d<-N/2)d+=N;lastS=car.s;const cum0=cum;cum+=d;if(race.on&&race.wear){wearMine(dt);if(!mine.pit&&race.state==='race'){const k=mine.box&&entryAt(cum,45)||(steerIn(inp)?entryAt(cum,15):0);if(k){mine.box=false;mine.stopLap=k;mine.cum=cum;mine.off=car.off;mine.v=Math.max(12,car.u);enter(mine,k,mine.next,STOP+Math.random()*.5);say('Pit lane',1);tyreUI()}}}
  if(race.on){bump();if(cum>=lapN*N){if(lapN>=S.laps){if(race.state==='race'){race.state='done';race.fin=race.t;say('',0);results()}}else{lapN++;$('lapNo').textContent=lapN+' / '+S.laps;if(lapN>1)say(lapN===S.laps?'Last lap':'Lap '+lapN,1.6)}}
    if((race.uiT+=dt)>.25&&race.state==='race'){race.uiT=0;tower();if(race.wear)tyreUI()}else if(tyreDirty&&race.uiT>.1&&race.wear)tyreUI();return}
  if(lapN>0)lapT+=dt;if(cum>=lapN*N)lapEnd();
  if(lapN>0){const at=Math.floor(cum-(lapN-1)*N);if(at>=0&&at<N&&at%5===0&&times[at/5]===undefined){times[at/5]=lapT;
      if(ref&&ref.p[at/5]!=null){const e=lapT-ref.p[at/5];$('delta').textContent=(e<0?'\u2212':'+')+Math.abs(e).toFixed(2);$('delta').style.color=e<0?'#5cf0da':'#ff9a78'}}
    if(car.grass&&valid){valid=false;const n=turnAt(car.i);say((n>=0?'Off at turn '+(n+1)+', ':'Off track, ')+Math.round(Math.hypot(car.u,car.v)*3.6)+" km/h. Lap won't count",2.6)}
    recT+=dt;if(recT>=.05){recT-=.05;rec.push([+car.x.toFixed(2),+car.z.toFixed(2),+car.h.toFixed(3)])}}}
function rescue(){if(mode!=='run'||race.on&&(race.state!=='race'||mine.pit))return;const i=car.i;place(i);let d=car.s-lastS;if(d>N/2)d-=N;if(d<-N/2)d+=N;cum+=d;lastS=car.s;if(lapN>0)valid=false;kl=[null,null];camPos=null;if(race.on)say('Reset',1);else say("Reset, lap won't count",1.6)}

/* ---------- Race ---------- */
const NAMES=['Burgut','Shunqor','Qoplon','Yulduz','Chaqmoq','Boron','Sher'],LEVEL=[.905,.95,.99],BY_CAR=[0,0,.005,-.03],BY_TRACK=[0,0,0,-.01,-.002,-.01,-.007,-.006,0,-.005];   // eagle, gyrfalcon, leopard, star, lightning, blizzard, lion
let RV=null;                                                          // what the rivals drive: your own car in Quick Race, their own cars in a career
const race={on:false,state:'off',t:0,lights:0,cars:[],place:8,fin:null,uiT:0,key:''};
function field(){const defs=NET?NET.defs():NAMES.map((name,i)=>({name,col:5+i,num:[4,8,11,22,31,63,77][i]})),k=S.car+(NET?JSON.stringify(defs):'');if(race.key===k)return;race.key=k;for(const c of race.cars){sc.remove(c.mesh);c.mesh.traverse(o=>{if(o.isMesh&&!o.userData.keep){o.geometry.dispose();for(const m of [].concat(o.material)){m.map?.dispose();m.dispose()}}})}
  race.cars=defs.map(({name,col,num,id,seat})=>{const mesh=rivalCar(S.car,col,num);mesh.visible=false;sc.add(mesh);return{name,col:PAINT[col][0],mesh,id,seat}})}
function startRace(){field();tyresOn();RV=CZ?CZ.field():{PR,F,POW,M};const grid=NET?NET.grid():CZ?CZ.grid():[0,1,2,3,4,5,6,7];seats();race.on=true;race.state='grid';race.t=0;race.lights=0;race.fin=null;race.go=NET?4.6:4.1+Math.random()*1.1;race.place=8;
  grid.forEach((ix,slot)=>{const c=race.cars[ix];if(!c)return;c.ix=ix;c.err=0;c.skill=CZ?CZ.skill(ix):LEVEL[S.diff]+BY_CAR[S.car]+BY_TRACK[S.tk]+(S.wx?.018:0)+(race.wear?.003:0)+.028-.0093*slot+(Math.random()-.5)*.012;c.cum=-(5+slot*8)/DS;c.off=slot%2?-3.2:3.2;c.v=0;c.wait=.12+Math.random()*.3;c.fin=0;c.side=0;c.sideT=0;c.h=0;c.mesh.visible=true});
  const mine=grid.indexOf(7),back=(5+mine*8)/DS;race.place=mine+1;place(N-Math.round(back),mine%2?-3.2:3.2);cum=car.s-N;lastS=car.s;car.tow=0;lapN=0;lapT=0;valid=true;kl=[null,null];camPos=null;ref=null;$('time').textContent='P'+race.place;CZ?.start(mine+1);$('lapNo').textContent='1 / '+S.laps;$('time').style.opacity=1;$('delta').textContent='';$('delta').style.color='';$('last').textContent='';$('res').hidden=true;say('',0);lamps(0);tower();if(race.wear)tyreUI()}
function seats(){mine.slot=NET?NET.slot():3;if(NET)for(const c of race.cars){c.slot=c.seat;c.gone=false;c.away=0;c.ty=S.ty;c.log=[S.ty];reband(c)}crewTint()}
function crewTint(){if(!crewM)return;const own=C(PAINT[S.col][0]);for(let q=0;q<4;q++)crewM.setColorAt(mine.slot*4+q,own);crewM.instanceColor.needsUpdate=true}
function endRace(){mine.slot=3;race.on=false;race.state='off';mine.pit=null;$('tyr').hidden=true;car.tow=0;for(const c of race.cars)c.mesh.visible=false;$('res').hidden=true;$('tower').hidden=true;lamps(-1)}
const lamps=n=>{$('lights').hidden=n<0;[...$('lights').children].forEach((e,i)=>e.className=i<n?'lit':'')};
function rivals(dt){const {PR,F,POW,M}=RV,all=race.cars,me2=mine.pit?mine:{cum,off:car.off,v:car.u,me:1},wr=race.wear,lane=wr?[mine,...all]:all,rub=CZ?CZ.rub:S.diff<2?.022:0;
  for(const c of all){if(c.wait>0){c.wait-=dt;continue}
    if(c.pit){if(pitMove(c,dt,lane)){c.pit=null;c.side=0;c.sideT=0}if(c.fresh){c.fresh=0;reband(c)}continue}
    const c0=c.cum,mu=wr?BASE.mu*c.g:F.mu;if(wr)wearRival(c,dt);const i=w(Math.floor(c.cum)),drift=Math.abs(c.off-OFF[i]);let cap=(wr?vAt(i,c.g):PR.v[i])*c.skill*(1-.007*drift),line=OFF[i],near=null,gap=1e9;if(rub&&!c.fin)cap*=1+clamp((cum-c.cum+(wr?(mine.stops-c.stops)*PLOSS*LEN/PR.t/DS:0))*DS/900,-rub,rub);   // on Easy and Medium the pack stays a little closer
    for(const o of [me2,...all]){if(o===c||o.pit&&Math.abs(o.off)>HW||(!o.me&&o.wait>0&&race.t>3))continue;const g=(o.cum-c.cum)*DS,d=o.off-c.off;
      if(g>0&&g<Math.max(14,c.v*.55)&&Math.abs(d)<2.5&&g<gap){gap=g;near=o}
      if(Math.abs(g)<5.6&&Math.abs(d)<2.35&&Math.abs(d)>.01)c.off-=Math.sign(d)*Math.min(2.2*dt,(2.35-Math.abs(d))*.5)}
    if(near&&(c.v>near.v-1.5||gap<9)){if(c.sideT<=0){const room=HW-1.4,l=near.off-3,rr=near.off+3;c.side=l<-room?1:rr>room?-1:Math.abs(l-c.off)<Math.abs(rr-c.off)?-1:1;c.sideT=1.6}
      line=near.off+c.side*3;if(gap<8.5&&Math.abs(near.off-c.off)<2.1)cap=Math.min(cap,Math.max(0,near.v-1+(gap-6)*.8))}
    if(c.sideT>0){c.sideT-=dt;if(!near&&c.side)line=c.off+(line-c.off)*.35}
    if(CZ&&!c.fin){const q=CZ.drive(c,(cum-c.cum)*DS,car.off,PR.cor[i]<PR.top*.8,HW,dt);cap*=q.k;if(q.line!==null)line=q.line}
    line=clamp(line,-HW+1.3,HW-1.3);const o0=c.off;c.off+=clamp((line-c.off)*1.6,-1,1)*Math.min(4.6,c.v*.14)*dt;
    const tow=all.some(o=>o!==c&&(o.cum-c.cum)*DS>5&&(o.cum-c.cum)*DS<40&&Math.abs(o.off-c.off)<2)?.8:0,ac=Math.min(.52*mu*slow(c.v)*(G+F.kl*c.v*c.v/M),POW*.96/Math.max(c.v,9)/M)-F.kd*(1-.3*tow)*c.v*c.v/M-G*SL[i];
    if(c.v<cap)c.v=Math.min(cap,Math.max(c.v+ac*dt,Math.min(c.v,12)));else c.v=Math.max(cap,c.v-(c.v>cap+3?52:16)*dt);
    c.cum+=c.v*dt/LD[i];c.dh=c.v>2?Math.atan2((c.off-o0)/dt,c.v):0;if(wr&&!c.fin){const k=dueAt(c0,c.cum);if(k)rivalStop(c,k)}if(!c.fin&&c.cum>=S.laps*N)c.fin=race.t}}
function bump(){                                                         // car to car contact, worked out along and across the track
  if(mine.pit)return;for(const c of race.cars){const g=(c.cum-cum)*DS,d=c.off-car.off;if(c.pit||Math.abs(g)>=5.1||Math.abs(d)>=1.9)continue;const i=car.i,tx=TX[i],tz=TZ[i],nx=-tz,nz=tx,ch=Math.cos(car.h),sh=Math.sin(car.h);let wx=car.u*ch-car.v*sh,wz=car.u*sh+car.v*ch,al=wx*tx+wz*tz,ac=wx*nx+wz*nz;const py=1.9-Math.abs(d),px=5.1-Math.abs(g);
    if(py<px*.55){const q=Math.sign(d)||1;car.x-=nx*q*py*.5;car.z-=nz*q*py*.5;c.off=clamp(c.off+q*py*.5,-HW,HW);if(ac*q>0){CZ?.touch(c,Math.abs(ac));hit=Math.max(hit,Math.min(.6,Math.abs(ac)*.08));ac*=-.15}}
    else if(g>0){const e=al-c.v;if(e>0){CZ?.touch(c,e);al-=e*.65+.3;c.v+=e*.4;hit=Math.max(hit,Math.min(1,e*.07))}car.x-=tx*px*.5;car.z-=tz*px*.5;c.cum+=px*.5/DS}
    else{const e=c.v-al;if(e>0){c.v-=e*.8+.3;al+=e*.25;hit=Math.max(hit,Math.min(.6,e*.05))}c.cum-=px/DS}
    wx=al*tx+ac*nx;wz=al*tz+ac*nz;car.u=wx*ch+wz*sh;car.v=-wx*sh+wz*ch}}
function towed(){let q=0;for(const c of race.cars){const g=(c.cum-cum)*DS;if(g>4&&g<48&&Math.abs(c.off-car.off)<2.3)q=Math.max(q,1-(g-4)/44)}return q}
const order=()=>[...race.cars,{me:1,name:CZ?CZ.me():'You',col:PAINT[S.col][0],cum,fin:race.fin,v:Math.max(car.u,0)}].sort((a,b)=>a.fin&&b.fin?a.fin-b.fin:a.fin?-1:b.fin?1:b.cum-a.cum);
function tower(){const o=order(),p=o.findIndex(c=>c.me);race.place=p+1;$('tower').hidden=false;$('tower').innerHTML=o.map((c,i)=>`<li class="${c.me?'me':''}${Math.abs(i-p)<2?' near':''}"><b class="num">${i+1}</b><i style="background:${c.col}"></i>${c.name}${race.wear?`<s style="border-color:${COMP[c.me?mine.ty:c.ty].c}"></s>`:''}<em class="num">${c.gone&&!c.fin?'Out':(c.me?mine:c).pit?'Pit':i===p||race.state!=='race'?'':(((i<p?c.cum-o[p].cum:o[p].cum-c.cum)*DS/Math.max((i<p?o[p]:c).v,12)).toFixed(1))}</em></li>`).join('');
  $('time').textContent='P'+race.place;const ah=o[p-1],bh=o[p+1];if(race.state==='race')$('last').textContent=mine.pit?(mine.pit.st===1?'Changing tyres':'In the pit lane'):car.tow>.15?'In the slipstream':ah?'Chasing '+ah.name:bh?'Leading '+bh.name:''}
function results(again){const o=order(),fin=race.fin;for(const c of o)if(!c.fin)c.est=race.t+(S.laps*N-c.cum)*DS/((LEN/RV.PR.t)*(c.skill||.9));const t0=o[0].fin||fin,p=o.findIndex(c=>c.me)+1;
  $('resP').textContent='P'+p;$('resT').textContent=p===1?'You won':p<4?'On the podium':'Race finished';$('resS').textContent=TRACKS[S.tk].name+', '+S.laps+' laps, '+CARS[S.car].name;$('resL').innerHTML=o.map((c,i)=>`<li class="${c.me?'me':''}"><b class="num">${i+1}</b><i style="background:${c.col}"></i><span>${c.name}</span>${race.wear?`<span class="st" aria-label="Tyres used">${(c.me?mine:c).log.map(t=>`<s style="border-color:${COMP[t].c}">${COMP[t].l}</s>`).join('')}</span>`:''}<em class="num">${NET&&!c.fin?NET.status(c):i?'+'+Math.max(0,(c.fin||c.est)-t0).toFixed(1):fmt(t0)}</em></li>`).join('');CZ?.done(o);$('res').hidden=false;$('hud').classList.add('done');$('tower').hidden=true;$('touch').className='';if(!again)(CZ||NET?$('resMenu'):$('again')).focus({preventScroll:true})}
function raceTick(dt){race.t+=dt;
  if(race.state==='grid'){if(NET&&NET.hold()){race.t=0;if(msgT<.5)say('Waiting for the others',1);return false}const n=Math.min(5,Math.floor(race.t/.75));if(n!==race.lights){race.lights=n;lamps(n)}if(race.t>=race.go){race.state='race';race.t=0;NET?.green();lamps(-1);say('Go',1)}return false}
  if(NET){race.t=NET.clock();NET.drive(dt)}else rivals(dt);CZ?.tick(dt,car,HW);return true}

/* ---------- Input ---------- */
const keys={},tp={st:0,gas:0,brk:0};let kst=0;
const on=(...k)=>k.some(x=>keys[x]);
addEventListener('keydown',e=>{if(mode==='pause'&&!e.repeat&&(e.code==='Escape'||e.code==='KeyP')){resume();return}if(mode!=='run'||e.metaKey||e.ctrlKey)return;if(/^(Arrow|Key[WASD]|Space)/.test(e.code)){keys[e.code]=1;e.preventDefault()}if(e.repeat)return;if(e.code==='KeyR')rescue();if(e.code==='KeyC')nextCam();if(e.code==='KeyB')askPit();if(e.code==='KeyT')swapNext();if(e.code==='Escape'||e.code==='KeyP')pause()});
addEventListener('keyup',e=>{delete keys[e.code]});
const drop=()=>{for(const k in keys)delete keys[k];tp.st=tp.gas=tp.brk=0};addEventListener('blur',drop);document.addEventListener('visibilitychange',()=>{if(document.hidden&&!NET)pause()});
const ramp=(k,t,v,dt)=>{const back=!t||t*k<0,q=back?11:(Math.abs(k)<.5?9:3.2)/(1+v/90);return k+clamp(t-k,-q*dt,q*dt)};
function input(dt){const t=(on('ArrowRight','KeyD')?1:0)-(on('ArrowLeft','KeyA')?1:0);kst=ramp(kst,t,Math.abs(car.u),dt);return{st:clamp(kst+tp.st,-1,1),thr:on('ArrowUp','KeyW')||tp.gas?1:0,brk:on('ArrowDown','KeyS','Space')||tp.brk?1:0}}
{const s=$('steer'),k=s.firstElementChild,mv=e=>{const r=s.getBoundingClientRect(),x=clamp((e.clientX-r.left-r.width/2)/(r.width/2-22),-1,1);tp.st=Math.sign(x)*Math.abs(x)**1.1;k.style.transform=`translateX(${x*(r.width/2-24)}px)`},up=()=>{tp.st=0;k.style.transform=''};
s.onpointerdown=e=>{s.setPointerCapture(e.pointerId);mv(e)};s.onpointermove=e=>{if(s.hasPointerCapture(e.pointerId))mv(e)};s.onpointerup=s.onpointercancel=up;
for(const [i,p] of [['gas','gas'],['brk','brk']]){const b=$(i);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);tp[p]=1;b.style.background='#18b7b4bb'};b.onpointerup=b.onpointercancel=()=>{tp[p]=0;b.style.background=''}}}

/* ---------- Sound ---------- */
let au=null,mute=load('wl-mute',false),gasIn=0,myRev=.2;
// one engine: a rich wave at firing pitch, a softer one an octave down, a little roughness, then a filter that opens with the throttle
function engine(c,out,wave,tune){const f=c.createBiquadFilter(),g=c.createGain(),a=c.createOscillator(),b=c.createOscillator(),bg=c.createGain(),w=c.createOscillator(),wg=c.createGain();a.setPeriodicWave(wave);b.setPeriodicWave(wave);bg.gain.value=.55;f.type='lowpass';f.frequency.value=500;f.Q.value=.6;g.gain.value=0;w.frequency.value=17*tune;wg.gain.value=9;w.connect(wg);wg.connect(a.detune);wg.connect(b.detune);a.connect(f);b.connect(bg).connect(f);f.connect(g).connect(out);for(const o of [a,b,w])o.start();
  return(hz,vol,cut,t)=>{a.frequency.setTargetAtTime(hz*tune,t,.025);b.frequency.setTargetAtTime(hz*.5*tune,t,.025);f.frequency.setTargetAtTime(cut,t,.05);g.gain.setTargetAtTime(vol,t,.06)}}
function sound(){if(au){au.c.resume();return}try{const c=new (window.AudioContext||webkitAudioContext)(),out=c.createGain(),cmp=c.createDynamicsCompressor();
  const n=18,re=new Float32Array(n),im=new Float32Array(n);[0,1,.72,.62,.34,.3,.22,.2,.13,.12,.09,.08,.06,.05,.04,.035,.03,.025].forEach((v,i)=>{re[i]=v*Math.cos(i*i*1.7);im[i]=v*Math.sin(i*i*1.7)});const wave=c.createPeriodicWave(re,im);
  const buf=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const noise=(type,f,q)=>{const s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();s.buffer=buf;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(out);s.start();return g};
  out.gain.value=.62;out.connect(cmp).connect(c.destination);au={c,me:engine(c,out,wave,1),out,rain:noise('highpass',2500,.3),skid:noise('bandpass',1100,1.2),wind:noise('lowpass',500,.3)};au.pack=NAMES.map((_,i)=>engine(c,out,wave,.97+i*.011))}catch{}}
// rivals: each car has its own engine and its own gearbox, so nothing jumps when a different car gets close
const GEARV=[.27,.4,.52,.64,.76,.87,.99,1.3];
const pitch=r=>(48+r*250)*CARS[S.car].hz;
function hum(rpm){if(!au)return;const t=au.c.currentTime,run=mode==='run'&&!mute,sp=Math.abs(car.u),grid=race.on&&race.state==='grid',launch=.5;
  const want=(grid?.2+.31*gasIn:Math.max(rpm,gasIn>.2&&sp<13?launch:.2))*(1+.012*Math.sin(t*23)+.01*Math.sin(t*37));myRev+=(want-myRev)*(grid?.09:.35);
  au.me(pitch(myRev),run?(grid?.05+.03*gasIn:.055+.085*car.thr):0,420+2300*(grid?gasIn*.4:car.thr)+myRev*900,t);
  race.cars.forEach((c,i)=>{const e=au.pack[i],d=Math.abs(c.cum-cum)*DS,on=run&&race.on&&d<90;if(!on){e(pitch(c.rev||.2),0,400,t);return}
    c.gr=c.gr||1;if(race.state==='grid')c.gr=1;while(c.gr<8&&c.v>GEARV[c.gr-1]*PR.top*.95)c.gr++;while(c.gr>1&&c.v<GEARV[c.gr-2]*PR.top*.8)c.gr--;
    const w=race.state==='grid'?.2+.06*race.lights+.02*Math.sin(t*(5+i)+i*2):Math.max(c.v/(GEARV[c.gr-1]*PR.top),c.v<13?.48:.2);c.rev=(c.rev||.2)+(Math.min(w,1.02)-(c.rev||.2))*.2;
    const dop=1+clamp((car.u-c.v)*Math.sign(c.cum-cum)/340,-.1,.1),near=(1-d/90)**2;e(pitch(c.rev)*dop,(race.state==='grid'?.011:.026)*near,350+1300*near,t)});
  au.rain.gain.setTargetAtTime(run?[0,.02,.045][S.wx]:0,t,.2);au.skid.gain.setTargetAtTime(run&&!car.grass?clamp(car.slide*1.1+car.spin*.12,0,.14)*(S.wx?.35:1):0,t,.08);au.wind.gain.setTargetAtTime(run?Math.min(.12,sp*.0014)+(car.grass&&sp>3?.16:0):0,t,.12)}

/* ---------- Menu ---------- */
let spinA=0;
const TYRES=['Slicks','Inters','Wets'];
const outline=k=>{const p=k.p,x=[],z=[];for(let i=0;i<p.length;i+=4){x.push(p[i]);z.push(p[i+1])}const a=Math.min(...x),b=Math.max(...x),c=Math.min(...z),d=Math.max(...z),q=Math.min(148/(b-a),74/(d-c)),ox=(160-(b-a)*q)/2,oz=(86-(d-c)*q)/2,f=i=>((x[i]-a)*q+ox).toFixed(1)+' '+((z[i]-c)*q+oz).toFixed(1);return `<svg viewBox="0 0 160 86" aria-hidden="true"><path d="M${x.map((_,i)=>f(i)).join('L')}Z"/><circle cx="${f(0).split(' ')[0]}" cy="${f(0).split(' ')[1]}" r="4"/></svg>`};
const km=k=>{let l=0;for(let i=0;i<k.p.length;i+=2){const j=(i+2)%k.p.length;l+=Math.hypot(k.p[j]-k.p[i],k.p[j+1]-k.p[i+1])}return (l/1000).toFixed(1)};
$('cards').innerHTML=TRACKS.map((k,i)=>`<button data-v="${i}">${outline(k)}<b>${k.name}</b><span>${km(k)} km${k.night?', night':k.city?', street':''}</span></button>`).join('');
$('carCards').innerHTML=CARS.map((c,i)=>`<button data-v="${i}"><b>${c.name}</b><span>${c.era}</span></button>`).join('');
$('paints').innerHTML=PAINT.slice(0,5).map((p,i)=>`<button data-v="${i}" aria-label="${['Turquoise','Plum','Cobalt','Amber','White'][i]}"><i style="background:linear-gradient(115deg,${p[0]} 62%,${p[1]} 62%)"></i></button>`).join('');
const STAT=[['Power',c=>c.p/760e3,c=>Math.round(c.p/745.7)+' hp'],['Weight',c=>c.m/800,c=>c.m+' kg'],['Downforce',c=>c.kl,c=>c.kl?Math.round(c.kl*100)+'%':'None'],['Grip',c=>(c.mu-.7)/.3,c=>Math.round(c.mu*100)+'%']];
const hint=()=>{const t=TB[S.ty],x=S.wx;return t<x&&!(t===1&&x===2)?'Slicks have almost no grip in the rain.':t===1&&x===2?'Wets are quicker in heavy rain.':t>x?(x?'Inters are quicker in light rain.':'Slicks are quicker when it is dry.'):!S.md&&S.tc===0&&x===2?'No traction control in heavy rain: be gentle on the throttle.':''};
function refresh(){if(!wears()&&S.ty>2)S.ty=0;F=phys(S);PR=profile(F);if(!CZ&&!NET)save('wl-setup',S);getBest();const c=CARS[S.car],k=TRACKS[S.tk];
  for(const g of document.querySelectorAll('.seg'))for(const b of g.children)b.setAttribute('aria-pressed',+b.dataset.v===S[g.dataset.k]);
  $('modeT').textContent=S.md?'Hold the gas and steer. The car brakes and helps you through the turn.':'Real grip, your braking. You choose the aids.';
  for(const e of document.querySelectorAll('.sim'))e.hidden=!!S.md;for(const e of document.querySelectorAll('.race'))e.hidden=!S.gm;
  const wing=!!c.kl;$('aero').disabled=!wing;$('aero').value=S.aero;$('aeroV').textContent=!wing?'No wings':(S.aero>0?'+':S.aero<0?'\u2212':'')+Math.abs(S.aero);
  $('trkT').textContent=k.txt;{const a=Math.min(...HY),r0=Math.max(RISE,18),q=[];for(let i=0;i<N;i+=6)q.push((i/N*400).toFixed(1)+' '+(38-(HY[i]-a)/r0*34).toFixed(1));$('elev').innerHTML=`<path class="f" d="M0 44L${q.join('L')}L400 38V44Z"/><path d="M${q.join('L')}"/>`};$('carT').textContent=c.txt;$('stats').innerHTML=STAT.map(([n,f,l])=>`<li><span>${n}</span><b>${l(c)}</b><i><u style="width:${Math.round(clamp(f(c),.02,1)*100)}%"></u></i></li>`).join('');
  $('hName').textContent=k.name;$('best').textContent=`${(LEN/1000).toFixed(1)} km, ${TURNS.length} turns, ${RISE.toFixed(0)} m high to low. `+(best?'Your best '+fmt(best.t):'Ideal lap '+fmt(PR.t).slice(0,-2));
  $('pTop').textContent=Math.round(PR.top*3.6)+' km/h';$('pLap').textContent=fmt(PR.t).slice(0,-2);$('warn').textContent=hint();
  {const on=wears();for(const b of $('tyO').children)b.hidden=!on&&+b.dataset.v>2;$('tyM').textContent=on?'Medium':'Slicks';$('tyI').className=on?'m':'s';$('tyO').classList.toggle('five',on);
    let t='';if(S.gm&&on){strategy();const p=PLANS.list[0],q=PLANS.list.find(p=>p.seq[0]===S.ty);if(!p.laps.length&&S.laps<=3)t='Too short to need a stop. Tyres only fade a little.';else{const f=p=>p.laps.length?p.seq.map(t=>COMP[t].n.toLowerCase()).join(', then ')+'. Stop after lap '+p.laps.join(' and ')+'.':COMP[p.seq[0]].n.toLowerCase()+' all the way, no stop.';t='Quickest plan: '+f(p);if(q&&q!==p)t+=' Starting on '+COMP[S.ty].n.toLowerCase()+': '+f(q)}}else if(S.gm)t='Tyres never fade and nobody stops.';$('plan').textContent=t}
  $('go').textContent=S.gm?'Start race':'Start lap';$('sum').textContent=(S.gm?S.laps+' laps, '+['easy','medium','hard'][S.diff]+' rivals':'Time trial')+', '+['dry','light rain','heavy rain'][S.wx]+', '+(wears()?COMP[S.ty].n:TYRES[S.ty]).toLowerCase()+', '+(S.md?'Arcade':'Sim');
  me.userData.bandC.color.copy(C(bandOf(S.ty)));for(const f of me.userData.rf)f.rotation.z=-S.aero*.016;for(const f of me.userData.ff)f.rotation.z=-S.aero*.009;line.visible=!!S.ln;CZ?.show();NET?.show()}
function park(){place(9);old.x=car.x;old.z=car.z;old.h=car.h}
async function track(v){await new Promise(q=>setTimeout(q,20));if(S.tk!==v)return false;layTrack();F=phys(S);PR=profile(F);world();weather();park();return true}
async function pick(k,v){S[k]=v;if(k==='cam'){camMode=v;save('wl-cam',v);camPos=null}
  if(k==='car'){if(!MODEL[v]){$('hName').textContent='Loading';await model(v);if(S.car!==v)return}garage()}
  if(k==='col')garage();
  if(k==='wx')S.ty=v;                                                    // fit the right tyres; you can still change them
  if(k==='tk'){$('cards').querySelector(`[data-v="${v}"]`)?.setAttribute('aria-busy','true');if(!await track(v))return;document.querySelector('[aria-busy]')?.removeAttribute('aria-busy')}
  refresh();if(k==='wx')weather()}
for(const g of document.querySelectorAll('.seg'))g.onclick=e=>{const b=e.target.closest('button');if(b&&mode==='menu')pick(g.dataset.k,+b.dataset.v)};
$('aero').oninput=e=>{S.aero=+e.target.value;refresh()};
const tabs=[...document.querySelectorAll('#bar [role=tab]')],openTab=n=>{for(const t of tabs){const on=t.dataset.tab===n;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;$('p-'+t.dataset.tab).hidden=!on}size();if(n==='track')$('cards').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'})};
tabs.forEach((t,i)=>{t.onclick=()=>openTab(t.dataset.tab);t.onkeydown=e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d){const q=tabs[(i+d+tabs.length)%tabs.length];q.focus();q.click()}}});
$('prev').onclick=()=>$('cards').scrollBy({left:-340,behavior:calm?'auto':'smooth'});$('next').onclick=()=>$('cards').scrollBy({left:340,behavior:calm?'auto':'smooth'});
{const v=$('view');let px=null;v.addEventListener('pointerdown',e=>{if(mode==='menu'){px=e.clientX;v.setPointerCapture(e.pointerId)}});v.addEventListener('pointermove',e=>{if(px!==null){spinA+=(e.clientX-px)*.008;px=e.clientX}});v.addEventListener('pointerup',()=>px=null);v.addEventListener('pointercancel',()=>px=null)}
function pause(){if(mode!=='run'||race.state==='done')return;if(NET){const p=$('pause');p.hidden=!p.hidden;if(!p.hidden)$('resume').focus({preventScroll:true});else resume();return}mode='pause';drop();$('pause').hidden=false;hum(.2);$('resume').focus({preventScroll:true})}
function resume(){mode='run';$('pause').hidden=true;document.activeElement?.blur();window.focus()}
function menu(){mode='menu';drop();$('pause').hidden=true;endRace();$('menu').hidden=false;$('hud').hidden=true;$('touch').className='';CZ?.back();NET?.back();refresh();park();camPos=null;hum(.2);size();(NET?$('fGo'):CZ?$('cgo'):$('go')).focus({preventScroll:true});CZ?.load()}
const launch=()=>{mode='run';$('pause').hidden=true;$('res').hidden=true;$('menu').hidden=true;$('hud').hidden=false;$('hud').className=S.gm?'racing':'';$('touch').className='on';sound();if(S.gm)startRace();else{endRace();ref=best;begin()}document.activeElement?.blur();window.focus()};
$('go').onclick=$('again').onclick=$('restart').onclick=launch;$('resume').onclick=resume;$('toMenu').onclick=$('resMenu').onclick=()=>menu();
$('copy').onclick=async()=>{const b=$('copy');if(!log.length){b.textContent='Drive a lap first';return}try{await navigator.clipboard.writeText('Wet Line driving data. '+JSON.stringify({track:TRACKS[S.tk].name,car:CARS[S.car].name,setup:S})+'\nturn,metres,kmh,offset,steer,gas,brake,surface,tyre,wear\n'+log.join('\n'));b.textContent='Copied, paste it to Claude'}catch{b.textContent='Copy was blocked by the browser'}setTimeout(()=>b.textContent='Copy my driving data',3500)};
const VIEWS=['Chase','High','Roof','Driver'];
function nextCam(){S.cam=camMode=(camMode+1)%4;save('wl-cam',camMode);camPos=null;say(VIEWS[camMode]+' view',1)}
const noKeep=(i,f)=>$(i).onclick=e=>{f();e.currentTarget.blur()};noKeep('bCam',nextCam);noKeep('bBox',askPit);noKeep('bNext',swapNext);noKeep('bRst',rescue);$('bMenu').onclick=pause;const sndL=()=>{$('bSnd').setAttribute('aria-pressed',!mute);$('bSnd').setAttribute('aria-label',mute?'Sound is off':'Sound is on')};noKeep('bSnd',()=>{mute=!mute;save('wl-mute',mute);sndL()});sndL();
// steering-wheel style shift lights and pedal bars
$('leds').innerHTML='<i></i>'.repeat(15);const leds=[...$('leds').children];let ledN=-1;
function revs(q,c){const n=Math.round(clamp((q-.45)/.5,0,1)*15),fl=q>.965&&performance.now()%140<70;const v=fl?99:n;if(v!==ledN){ledN=v;leds.forEach((e,i)=>e.className=fl?'x':i<n?(i<5?'a':i<10?'b':'c'):'')}$('thr').style.transform=`scaleY(${c.thr.toFixed(2)})`;$('bkb').style.transform=`scaleY(${Math.min(1,c.brk).toFixed(2)})`}

/* ---------- Drawing ---------- */
let camPos=null,rpmNow=.2,camP=0,ghI=0,dim=0,shake=0,wheelA=0,mapT,mapK=1,mapP;
const mapC=$('map').getContext('2d'),mx=x=>150+(x-MID[0])*mapK,mz=z=>120+(z-MID[1])*mapK;
function layMap(){mapK=Math.min(236/(Math.max(...X)-Math.min(...X)),176/(Math.max(...Z)-Math.min(...Z)));mapP=new Path2D();for(let i=0;i<=N;i+=3)mapP[i?'lineTo':'moveTo'](mx(X[w(i)]),mz(Z[w(i)]));mapP.closePath()}
function map(){const g=mapC,now=turnAt(car.i);g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,300,240);g.lineJoin='round';g.strokeStyle='#0c1a1d';g.lineWidth=9;g.stroke(mapP);g.strokeStyle='#fff';g.lineWidth=4;g.stroke(mapP);const d=(x,z,c,r)=>{g.fillStyle=c;g.beginPath();g.arc(mx(x),mz(z),r,0,7);g.fill()};g.textAlign='center';g.textBaseline='middle';g.lineWidth=4;TURNS.forEach((t,n)=>{const j=t.ap,x=mx(X[j])+TZ[j]*t.sg*17,y=mz(Z[j])-TX[j]*t.sg*17,on=n===now;g.font=`800 ${on?26:17}px "Sofia Sans Extra Condensed",sans-serif`;g.strokeStyle='#0c1a1d';g.strokeText(n+1,x,y);g.fillStyle=on?'#ff8a5c':'#fff';g.fillText(n+1,x,y)});
  if(race.on)for(const c of race.cars)if(!c.gone)d(c.mesh.position.x,c.mesh.position.z,c.col,6);if(gh.visible)d(gh.position.x,gh.position.z,'#9fc',6);d(car.x,car.z,'#ff6b3d',9)}
let sheetH=0;function size(){const W=innerWidth,H=innerHeight;R.setSize(W,H,false);sheetH=(NET?$('fsheet'):CZ?$('csheet'):$('sheet')).offsetHeight;layout()}
function layout(){const W=innerWidth,H=innerHeight;cam.clearViewOffset();cam.aspect=W/H;if(mode==='menu')cam.setViewOffset(W,H,0,sheetH*.5-H*.02,W,H);else if(camMode<2)cam.setViewOffset(W,H,0,H*(touchy?-.02:.075),W,H);cam.updateProjectionMatrix()}
addEventListener('resize',size);
const tops=[],GR=[.27,.4,.52,.64,.76,.87,.99,1.3];let gear=1;
let old={x:0,z:0,h:0},mixT=1,look=0,camV=0;
function draw(dt){const f0=Math.hypot(car.x-old.x,car.z-old.z)<3?mixT:1,c=Object.assign({},car,{x:old.x+(car.x-old.x)*f0,z:old.z+(car.z-old.z)*f0,h:old.h+(car.h-old.h)*f0}),ch=Math.cos(c.h),sh=Math.sin(c.h),sp=Math.hypot(c.u,c.v),u=me.userData;
  const ps=pose(c.x,c.z,c.h,c.i),cy=ps.y,pA=Math.atan(ps.a),pB=Math.atan(ps.b);if(camPos===null||dt>.5)camP=pA;camP+=(pA-camP)*(1-Math.exp(-9*dt));me.position.set(c.x,cy+(c.grass?Math.random()*.04*Math.min(1,sp/20):0),c.z);me.rotation.set(clamp(c.r*c.u*.0007,-.025,.025)-pB,-c.h,clamp(-c.ax*.0007,-.02,.02)+pA);
  wheelA-=c.u*dt;u.wh.forEach(([p,s,rd],i)=>{if(i<2)p.rotation.y=-c.d;s.rotation.z=wheelA/rd-(i>1?c.spin*performance.now()*.03:0)});u.lamp.visible=S.wx?performance.now()%250<150:c.brk>.1;
  if(mode==='run'&&ref&&lapN>0){const q=lapT/.05,i=Math.floor(q),a=ref.g[i],b=ref.g[i+1];gh.visible=!!b;if(b){const f=q-i;{const gx=a[0]+(b[0]-a[0])*f,gz=a[1]+(b[1]-a[1])*f,hh=a[2]+(b[2]-a[2])*f;if(i<2)ghI=0;const n0=near(gx,gz);if(n0>=0)ghI=n0;const g=pose(gx,gz,hh,ghI);gh.position.set(gx,g.y,gz);gh.rotation.set(-Math.atan(g.b),-hh,Math.atan(g.a))}if(Math.hypot(gh.position.x-c.x,gh.position.z-c.z)<3)gh.visible=false}}else gh.visible=false;
  if(race.on)for(const q of race.cars){const f=Math.floor(q.cum),i=w(f),j=w(f+1),t=q.cum-f,x=X[i]+(X[j]-X[i])*t,z=Z[i]+(Z[j]-Z[i])*t;let h0=Math.atan2(TZ[i],TX[i]),dh=Math.atan2(TZ[j],TX[j])-h0;dh=Math.atan2(Math.sin(dh),Math.cos(dh));const h1=h0+dh*t;q.mesh.position.set(x-Math.sin(h1)*q.off,hs(i,q.off)*(1-t)+hs(j,q.off)*t,z+Math.cos(h1)*q.off);q.h+=((q.dh||0)-q.h)*Math.min(1,dt*8);{const sl=(SL[i]*(1-t)+SL[j]*t)/clamp(1-(LK[i]*(1-t)+LK[j]*t)*q.off,.6,1.5),b=BK[i]*(1-t)+BK[j]*t;q.mesh.rotation.set(-Math.atan(b),-(h1+q.h),Math.atan(sl))}
    if(S.wx&&q.v>12&&dt>0){const ddx=q.mesh.position.x-c.x,ddz=q.mesh.position.z-c.z;if(ddx*ddx+ddz*ddz<3600&&Math.random()<dt*q.v*(S.wx>1?1.1:.5)){const a=h1,b=Math.cos(a),e=Math.sin(a),o=(Math.random()-.5)*1.8;pp[pi*3]=q.mesh.position.x-b*2.4-e*o;pp[pi*3+1]=q.mesh.position.y+.3;pp[pi*3+2]=q.mesh.position.z-e*2.4+b*o;pv[pi*3]=b*q.v*.35+(Math.random()-.5)*3;pv[pi*3+1]=1.6+Math.random()*2.8;pv[pi*3+2]=e*q.v*.35+(Math.random()-.5)*3;life[pi]=.6+Math.random()*.7;pi=(pi+1)%PN}}}
  if(crewM)crewM.visible=mode!=='menu';
  if(race.on&&race.wear&&crewM)for(const q of [mine,...race.cars]){const k=q.pit&&(q.pit.st===1||q.pit.st===0&&q.pit.line+boxAt(q.slot)-q.cum<4)?1:0,o=q.crew||0;if(o!==k||q.crewW!==wd){q.crew=clamp(o+Math.sign(k-o)*dt*3.2,0,1);q.crewW=wd;crew(q.slot,q.crew)}
    const up=q.pit&&q.pit.st===1?.07:0;(q.me?me:q.mesh).position.y+=up}
  sit(mode!=='menu'&&camMode===3);
  // camera
  const va=sp>8?Math.atan2(c.v,c.u)*.3:0,a=c.h+va;hit*=Math.exp(-5*dt);const jit=calm?0:(hit*.5+(c.grass&&sp>3?.018:0));
  if(mode==='menu'){const free=Math.max(.3,1-sheetH/innerHeight),t=calm?0:performance.now()*.00013,ang=c.h-(.74+Math.sin(t)*.5)*pitSide+spinA,far=Math.min(Math.max(5.6/free,6.1*innerHeight/innerWidth),(WALL-1)/Math.max(.1,Math.abs(Math.sin(ang-c.h))));cam.position.set(c.x+Math.cos(ang)*far,cy+1.35+far*.06,c.z+Math.sin(ang)*far);cam.lookAt(c.x,cy+.48,c.z);cam.fov=38}
  else if(camMode<2){const D=camMode?9.5:5.7,H=camMode?3.6:1.85;if(camPos==null){camPos=a;camV=c.r;look=0}const W0=10,n=Math.max(1,Math.ceil(dt/.004)),q=dt/n;for(let i=0;i<n;i++){camV+=(W0*W0*(a-camPos)-2*W0*camV)*q;camPos+=camV*q}look+=(clamp(c.r*.12,-.13,.13)-look)*(1-Math.exp(-3.5*dt));const DD=D+sp*.012,sp1=Math.tan(camP),X1=c.x-Math.cos(camPos)*DD,Z1=c.z-Math.sin(camPos)*DD,jn=near(X1,Z1),g1=jn<0?cy:along0(jn,X1,Z1)[0];cam.position.set(X1,Math.max(cy+H-DD*sp1*.6,g1+.95),Z1);const lk=camPos+look;cam.lookAt(c.x+Math.cos(lk)*8,cy+.85+8*sp1*.6,c.z+Math.sin(lk)*8);cam.fov=(innerWidth<innerHeight?76:58)+sp*.24}
  else if(camMode===3)seated(c,rpmNow,dt,sp);
  else{const tc=CARS[S.car].tcam;const sp1=Math.tan(pA);cam.position.set(c.x-ch*tc[0]-sh*-pB*tc[1]*-1,cy+tc[1]-tc[0]*sp1,c.z-sh*tc[0]);cam.lookAt(c.x+ch*14,cy+.35+14*sp1,c.z+sh*14);cam.rotateZ(-pB*.8);cam.fov=(innerWidth<innerHeight?84:66)+sp*.12}
  if(mode!=='menu'){cam.position.y+=(Math.random()-.5)*jit;cam.position.x+=(Math.random()-.5)*jit}
  punch*=Math.exp(-9*dt);roll+=((mode==='run'&&!calm?clamp(c.r*.05,-.05,.05):0)-roll)*(1-Math.exp(-4*dt));if(camMode!==3||mode==='menu')cam.rotateZ(roll);if(mode==='run'&&!calm)cam.fov-=punch*(camMode===3?.5:1.6);
  layout();sky.position.set(cam.position.x,cam.position.y-2,cam.position.z);sun.position.set(c.x+30,cy+48,c.z-34);sun.target.position.set(c.x,cy,c.z);{const inT=tunnel(c.i);dim+=((inT?1:0)-dim)*(1-Math.exp(-5*dt));const q=(TRACKS[S.tk].night?NIGHT:WX)[S.wx];R.toneMappingExposure=q.exp*(1-.38*dim);hemi.intensity=q.hemi*(1-.35*dim);sun.intensity=q.sun*(1-.6*dim);if(S.wx)rain.visible=!inT}
  // spray
  const wet=S.wx&&!c.grass,amt=(wet?sp*(S.wx>1?2.4:1.2):0)+(c.grass&&sp>5?50:0)+(!S.wx&&(c.slide>.05||c.spin>.1)?90:0);pe=Math.min(pe+amt*dt,12);spray.material.color.copy(c.trap?C('#cdb88e'):c.grass?C('#9a8d68'):C('#dfeaec'));spray.material.opacity=S.wx>1?.17:.13;
  while(pe>=1){pe--;const s=Math.random()<.5?-1:1,o=s*(.7+Math.random()*.3),back=-1.9-Math.random();pp[pi*3]=c.x+ch*back-sh*o;pp[pi*3+1]=cy+.25;pp[pi*3+2]=c.z+sh*back+ch*o;const k=.35;pv[pi*3]=(ch*c.u)*k+(Math.random()-.5)*3;pv[pi*3+1]=1.4+Math.random()*2.6;pv[pi*3+2]=(sh*c.u)*k+(Math.random()-.5)*3;life[pi]=.55+Math.random()*.6;pi=(pi+1)%PN}
  for(let i=0;i<PN;i++){if(life[i]<=0)continue;life[i]-=dt;for(let k=0;k<3;k++)pp[i*3+k]+=pv[i*3+k]*dt;pv[i*3+1]-=2.5*dt;if(life[i]<=0)pp[i*3+1]=-900}pg.attributes.position.needsUpdate=true;
  if(rain.visible){const vx=c.u*ch-c.v*sh,vz=c.u*sh+c.v*ch,X0=cam.position.x-25,Z0=cam.position.z-25;for(let i=0;i<RN;i++){const q=rq[i];q[1]-=21*dt;if(q[1]<0)q[1]+=22;const x=X0+(((q[0]-X0)%50)+50)%50,z=Z0+(((q[2]-Z0)%50)+50)%50,k=mode==='run'?.02:.004;rp.set([x,cy+q[1],z,x+vx*k*.6,cy+q[1]+.55,z+vz*k*.6],i*6)}rg.attributes.position.needsUpdate=true}
  // speed cues
  {const vx=c.u*ch-c.v*sh,vz=c.u*sh+c.v*ch,a=calm||mode!=='run'?0:clamp((sp-50)/35,0,1)*.3;streak.material.opacity=a;streak.visible=a>.01;
   if(a>.01){const X0=cam.position.x-35,Z0=cam.position.z-35;for(let i=0;i<SN;i++){const q=sq[i],x=X0+(((q[0]-X0)%70)+70)%70,z=Z0+(((q[2]-Z0)%70)+70)%70,ox=x-c.x,oz=z-c.z,side=Math.abs(-ox*sh+oz*ch),y=side<3.2?-900:cy+q[1];sp3.set([x,y,z,x+vx*.022,y,z+vz*.022],i*6)}sg.attributes.position.needsUpdate=true}
   if(mode==='run'&&sp>58&&!S.wx&&!c.grass&&Math.random()<dt*(c.brk>.4?26:7))for(let k=0;k<6;k++){ep.set([c.x-ch*1.6-sh*(Math.random()-.5),cy+.12,c.z-sh*1.6+ch*(Math.random()-.5)],ei*3);ev.set([vx*.55+(Math.random()-.5)*5,1+Math.random()*3.5,vz*.55+(Math.random()-.5)*5],ei*3);el[ei]=.25+Math.random()*.35;ei=(ei+1)%EN}
   for(let i=0;i<EN;i++){if(el[i]<=0)continue;el[i]-=dt;for(let k=0;k<3;k++)ep[i*3+k]+=ev[i*3+k]*dt;ev[i*3+1]-=9*dt;if(el[i]<=0||ep[i*3+1]<cy-1.5)ep[i*3+1]=-900}eg2.attributes.position.needsUpdate=true;
   if(mode==='run'&&(gear>lastG&&c.thr>.5||lastThr>.8&&c.thr<.5&&sp>40)){flameT=.09;if(gear>lastG)punch=1}lastG=gear;lastThr=c.thr;flameT-=dt;flame.visible=flameT>0;const fx=CARS[S.car].pipe;flame.position.set(c.x-ch*fx[0],cy+fx[1]-fx[0]*ps.a,c.z-sh*fx[0]);flame.rotation.set(0,-c.h,Math.PI/2);flame.scale.set(1,.6+Math.random()*.8,1)}
  // skid marks
  const mark=!c.grass&&sp>4&&(c.slide>.02||c.spin>.05);[-1,1].forEach((s,n)=>{if(!mark){kl[n]=null;return}const x=c.x-ch*LB-sh*s*.78,z=c.z-sh*LB+ch*s*.78,q=kl[n];if(q&&Math.hypot(x-q[0],z-q[1])<.5)return;if(q&&Math.hypot(x-q[0],z-q[1])<6){const dx=x-q[0],dz=z-q[1],l=Math.hypot(dx,dz),ox=-dz/l*.17,oz=dx/l*.17,y=pose(x,z,c.h,c.i).y+.052,y1=q[2];kp.set([q[0]-ox,y1,q[1]-oz,q[0]+ox,y1,q[1]+oz,x-ox,y,z-oz,q[0]+ox,y1,q[1]+oz,x+ox,y,z+oz,x-ox,y,z-oz],ki*18);ki=(ki+1)%KN;kg.attributes.position.needsUpdate=true}kl[n]=[x,z,pose(x,z,c.h,c.i).y+.052]});
  if(S.ln)paintLine();
  const v=Math.abs(c.u);GR.forEach((q,i)=>tops[i]=q*PR.top);while(gear<8&&v>tops[gear-1]*.97)gear++;while(gear>1&&v<tops[gear-2]*.86)gear--;const rpm=clamp(v/tops[gear-1]+c.spin*.25,.18,1.05);rpmNow=rpm;hum(rpm);
  if(mode==='run'){$('kmh').textContent=Math.round(v*3.6);$('gear').textContent=c.u<-.5?'R':gear;const tn=turnAt(c.i);if(tn>=0)$('turn').firstChild.textContent=tn+1;$('turn').style.opacity=tn>=0?1:.35;revs(rpm,c);if(!race.on){if(lapN>0)$('time').textContent=fmt(lapT);$('time').style.opacity=valid?1:.55}if(msgT>0&&(msgT-=dt)<=0)$('msg').textContent='';map()}
  if(rig&&rig.on)mirrors(c);R.render(sc,cam)}
let prev=0,acc=0;const H=1/240;
function frame(t){requestAnimationFrame(frame);const dt=Math.min(.1,(t-prev)/1000||0);prev=t;if(mode==='pause'){acc=0;if(!document.hidden)draw(0);return}acc+=dt;const run=mode==='run',inp=run?input(dt):null;if(run)while(acc>=H){old.x=car.x;old.z=car.z;old.h=car.h;tick(H,run?inp:pilot());acc-=H}else acc=0;mixT=acc/H;if(document.hidden)return;draw(dt)}
busy('Building the track',1);await new Promise(q=>setTimeout(q,30));world();refresh();weather();park();size();bar?.remove();$('menu').hidden=false;size();$('go').disabled=false;
WetCareer({$,S,T,C,CARS,PAINT,TRACKS,NAMES,WEATHER:['Dry','Light rain','Heavy rain'],load,save,fmt,clamp,tex,outline,km,race,say,size,launch,refresh,garage,track,model,weather,park,touchy,calm,
  setCareer:v=>{CZ=v},rated(c){const q=phys(S,c),p=profile(q),o={F:q,PR:p,POW,M};F=phys(S);return o},length:()=>LEN,turns:()=>TURNS.length,cam:v=>{camMode=S.cam=v}});
const online=WetOnline({$,S,PAINT,CARS,TRACKS,WEATHER:['Dry','Light rain','Heavy rain'],load,save,clamp,outline,race,mine,car,size,launch,menu,refresh,garage,track,model,weather,reband,results,
  setNet:v=>{NET=v},career:()=>!!CZ,mode:()=>mode,N:()=>N,DS:()=>DS,limit:i=>PR.v[w(Math.round(i))],st:()=>({cum}),slant(){const i=car.i,a=car.h-Math.atan2(TZ[i],TX[i]);return Math.atan2(Math.sin(a),Math.cos(a))}});
self.wetline={online,get mode(){return mode},mine,COMP,strategy,askPit,swapNext,profile,phys,gripOf,lifeOf,resume,pause,get PLANS(){return PLANS},get PLOSS(){return PLOSS},get FADE(){return FADE},get PIT(){return PIT},replan(){planKey=''},sc,R,MODEL,model,race,order,launch,TRACKS,CARS,S,car,cam,ramp,garage,step,tick,pilot,place,refresh,weather,world,layTrack,draw,menu,help,TURNS,get N(){return N},get DS(){return DS},get LEN(){return LEN},get K(){return K},get LK(){return LK},get LX(){return LX},get LZ(){return LZ},get X(){return X},get Z(){return Z},get HAIR(){return HAIR},get HY(){return HY},get SL(){return SL},get KV(){return KV},get BK(){return BK},lift,pose,near,setCam(v){camMode=v},get rig(){return rig},resetCam(){camPos=null;old.x=car.x;old.z=car.z;old.h=car.h},get CZ(){return CZ},pick,get EDGE(){return EDGE},setHelp:v=>HELP=v,get PR(){return PR},get st(){return{lapN,lapT,valid,best,cum}}};
if(!self.__still)requestAnimationFrame(frame);
for(const k of [0,1,2,3])if(k!==S.car)await model(k).catch(()=>{});   // the other cars, quietly
})().catch(e=>{console.error(e);const l=document.getElementById('load');if(l){l.firstElementChild.textContent='The game could not load. Reload the page to try again.'}});
