// 청년부 관리 앱
// 자료는 모두 Firebase에 있고(store.js 참고) 이 파일들에는 개인정보가 없다.
// 명단·지도·심방현황은 같은 people/groups/logs를 다른 모습으로 그린다.
{
const $=i=>document.getElementById(i),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const C={'1지구':'#1c62c9','2지구':'#c25400','3지구':'#8432b8','광역지구':'#c2214b','청년공동체':'#0b7468','기타':'#5d6873'},Z=Object.keys(C);
const ZS=['1지구','2지구','3지구','광역지구','청년공동체','새가족'],zk=p=>C[p.z]?p.z:'기타',zn=p=>p.z||'지구 미기재';
const KIND={visit:['심방','p'],note:['특이사항','x'],pray:['기도제목','y'],notice:['공지','g']};
const S={people:new Map,groups:new Map,logs:new Map,replies:new Map,org:new Map,jo:new Map},got={};
let db=null,user=null,uid='',view='home',adm={},req=null,owner=false,fixing=null,sheetId=null,FORM=null;
const f={at:'at',z:'',g:'',q:'',o:'z',s:'all'};
try{Object.assign(f,JSON.parse(sessionStorage.getItem('flt')||'{}'))}catch{}
const keep=()=>{try{sessionStorage.setItem('flt',JSON.stringify({...f,q:''}))}catch{}};

/* ---------- 날짜와 계산 ---------- */
const pad=n=>String(n).padStart(2,'0'),ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,today=()=>ymd(new Date());
const day=s=>{const [y,m,d]=s.split('-').map(Number),x=new Date(y,m-1,d);return `${y!=new Date().getFullYear()?y+'년 ':''}${m}월 ${d}일(${'일월화수목금토'[x.getDay()]})`};
const md=s=>s?+s.slice(5,7)+'.'+ +s.slice(8):'';
const clock=t=>{if(!t)return '';const [h,m]=t.split(':').map(Number);return `${h<12?'오전':'오후'} ${h%12||12}시${m?' '+m+'분':''}`};
const age=b=>{if(!b)return '';if(b.length<10)return b+'년생';const t=today();return '만 '+(+t.slice(0,4)-+b.slice(0,4)-(t.slice(5)<b.slice(5)?1:0))+'세'};
const born=b=>!b?'':b.length<10?b+'년생':`${b.replace(/-/g,'.')} (${age(b)})`;
const cmp=(a,b)=>a.localeCompare(b,'ko');
const P=()=>[...S.people.values()],per=id=>S.people.get(id),nm=id=>per(id)?.n||'삭제된 청년';
const G=()=>[...S.groups.values()].sort((a,b)=>a.no-b.no),mem=g=>(g.m||[]).map(per).filter(Boolean);
let grI=new Map,visI=new Map;
function index(){grI=new Map;G().forEach(g=>g.m?.forEach(i=>grI.set(i,[...(grI.get(i)||[]),g.no])));
 visI=new Map;[...S.logs.values()].filter(l=>l.t=='visit').forEach(l=>l.p?.forEach(i=>{const o=visI.get(i)||{};if(l.st=='done'){if(!o.done||l.date>o.done)o.done=l.date}else if(!o.plan||l.date<o.plan)o.plan=l.date;visI.set(i,o)}))}
const gr=p=>grI.get(p.id)||[],vs=p=>visI.get(p.id)||{};
const vtag=p=>{const v=vs(p);return v.plan?`<span class="t p">예정 ${md(v.plan)}</span>`:v.done?`<span class="t y">완료 ${md(v.done)}</span>`:''};
const km=(a,b)=>{const r=Math.PI/180,x=(b.x-a.x)*r*Math.cos((a.y+b.y)/2*r),y=(b.y-a.y)*r;return Math.hypot(x,y)*6371},fk=d=>d<.02?'같은 단지':d<.95?Math.round(d*100)*10+'m':d.toFixed(1)+'km';
const spread=a=>{let m=0;a.forEach(p=>a.forEach(q=>m=Math.max(m,km(p,q))));return m};
// 네이버지도에서 찾을 수 있게 동·호수와 괄호를 뺀 주소
function nq(a){let s=a.replace(/\([^)]*\)/g,' ').replace(/ APT/g,'아파트').replace('인천 남구','인천 미추홀구').replace('인천시','인천');
 if(!/\d+번길/.test(s))s=s.replace(/(로)(\d+)(?=\s|$)/g,'$1 $2');s=s.replace(/로 (\d+번길)/,'로$1');
 const m=s.match(/^(.*?(?:로|길)\s\d+(?:-\d+)?)(?=\s|$)/);if(m)s=m[1];else{s=s.replace(/\s(?:[가-힣A-Z]동\s?)?\d+동\s?\d+호?\s*$/,'');if(/번지|메카/.test(s))s=s.replace(/\s\d{3,4}호?$/,'')}
 return s.replace('선학로 선학동','선학동').replace(/\s+/g,' ').trim()}
const nv=p=>'https://map.naver.com/p/search/'+encodeURIComponent(nq(p.ad));
const unit=p=>{const m=(p.ad||'').match(/(\d+)\s?동?\s?-?\s?(\d+)호?\s*$/);return m?m[1]+'-'+m[2]:''},home=p=>{const u=unit(p),k=p.p||nq(p.ad||'');return u&&k?P().filter(o=>o.id!=p.id&&unit(o)==u&&(o.p||nq(o.ad||''))==k):[]};
const POS={S:'아파트 동까지 확인',A:'단지까지 확인',B:'근처로 어림',C:'동네만 확인',M:'직접 지정함'};
const dot=p=>`<i class="dot" style="--c:${C[zk(p)]}"></i>`;
const who=id=>id==uid?'나':adm[id]?.n||'관리자';

/* ---------- 저장 ---------- */
let tt;const toast=m=>{const t=$('toast');t.textContent=m;try{t.popover='manual';t.style.margin='0 auto';t.style.inset='auto 0 84px';t.style.transform='none';t.style.border=0;t.showPopover()}catch{}t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>{t.classList.remove('on');try{t.hidePopover()}catch{}},2600)};
async function save(fn,ok){try{const w=await Promise.race([fn().then(()=>1),new Promise(r=>setTimeout(r,8e3,0))]);if(!w)toast('연결이 느립니다. 앱을 닫지 말고 잠시 기다려 주세요.');else if(ok)toast(ok);return true}catch(e){console.warn(e);toast(/permission/i.test(e?.code+e?.message)?'저장 권한이 없습니다. 관리자 승인을 확인해 주세요.':'저장하지 못했습니다. 다시 눌러 주세요.');return false}}
const up=(path,d)=>db.doc(path).update(d),set=(path,d)=>db.doc(path).set(d),add=(col,d)=>db.collection(col).add(d);

/* ---------- 메인 ---------- */
const plans=()=>[...S.logs.values()].filter(l=>l.t=='visit'&&l.st!='done').sort((a,b)=>cmp(a.date+(a.time||''),b.date+(b.time||'')));
const posts=()=>[...S.logs.values()].filter(l=>l.t!='visit'||l.st=='done').sort((a,b)=>(b.pin?1:0)-(a.pin?1:0)||(b.at||0)-(a.at||0));
const ppl=l=>l.g?`${l.g}조`:(l.p||[]).length?(l.p||[]).slice(0,3).map(nm).join(', ')+(l.p.length>3?` 외 ${l.p.length-3}명`:''):'';
const lack=p=>!p.ad||!p.z;
function rHome(){if(!got.people)return;const a=P().filter(p=>p.at),d=a.filter(p=>vs(p).done).length,n=plans()[0],l=posts().sort((x,y)=>(y.at||0)-(x.at||0))[0],m=a.filter(p=>!p.ad).length,z=a.filter(p=>!p.z).length;
 $('h-sum').textContent=`출석 청년 ${a.length}명 중 ${d}명 심방 완료`;
 $('h-next').textContent=n?`${day(n.date)} ${ppl(n)}${n.place?', '+n.place:''}`:'아직 잡힌 일정이 없습니다';
 $('h-last').textContent=l?`${KIND[l.t][0]}${ppl(l)?' · '+ppl(l):''}: ${l.txt||'내용 없음'}`:'아직 올라온 글이 없습니다';
 $('h-miss').textContent=m||z?[m&&`주소 없음 ${m}명`,z&&`지구 없음 ${z}명`].filter(Boolean).join(', '):'출석 청년의 정보를 모두 채웠습니다'}
import('./plan.js').then(m=>{const n=Math.round((new Date(today()+'T00:00')-new Date('2027-01-01T00:00'))/864e5)+1;const t=n<1?'1월 1일 통독 시작':n>m.DAYS?'':(m.plan(n).map(([b,,a,z])=>`${b} ${a}${z>a?'–'+z:''}장`).join(', ')||'개별통독의 날');if(t)$('h-read').textContent=n<1?t:'오늘 '+t}).catch(()=>{});

/* ---------- 함께 쓰는 거르기 ---------- */
function pass(p){if(f.q){const s=[p.n,p.ad,p.p,p.d,p.z,p.role].join(' ');return f.q.split(/\s+/).every(w=>s.includes(w))}
 if(f.g)return gr(p).includes(+f.g);if(f.z&&zk(p)!=f.z)return false;
 return f.at=='all'||(f.at=='at'?p.at:f.at=='un'?p.at&&!gr(p).length:p.at&&lack(p))}
function rFlt(){$('f-z').innerHTML='<option value="">지구 전체</option>'+Z.map(z=>`<option value="${z}">${z=='기타'?'새가족·미기재':z}</option>`).join('');$('f-g').innerHTML='<option value="">심방조 전체</option>'+G().map(g=>`<option value="${g.no}">${g.no}조</option>`).join('');
 if(f.g&&!G().some(g=>g.no==f.g))f.g='';$('f-at').value=f.at;$('f-z').value=f.z;$('f-g').value=f.g;$('f-o').value=f.o}

/* ---------- 명단 ---------- */
const row=p=>`<button class="r" data-p="${E(p.id)}"><b>${E(p.n)}</b><span class="m">${dot(p)}<span>${E(zn(p))}</span>${p.b?`<span>${age(p.b)}</span>`:''}<span>${p.d?E(p.d):p.ad?'위치 미지정':'주소 없음'}</span></span><span class="tg">${p.at?'':'<span class="t">출석 명단 밖</span>'}${gr(p).length?`<span class="t g">${gr(p).join('·')}조</span>`:''}${vtag(p)}</span></button>`;
function rList(){const a=P().filter(pass),k={z:p=>Z.indexOf(zk(p)),n:()=>0,a:p=>p.b||'9999',d:p=>p.d||'힣힣',g:p=>gr(p)[0]||999}[f.o],h={z:p=>zk(p)=='기타'?'새가족·지구 미기재':p.z,d:p=>p.d?p.sg+' '+p.d:'위치 없음',g:p=>gr(p)[0]?gr(p)[0]+'조':'조 미편성'}[f.o];
 a.sort((x,y)=>{const i=k(x),j=k(y);return i<j?-1:i>j?1:cmp(x.n,y.n)});$('l-n').textContent=f.q?`전체에서 ${a.length}명 찾음`:a.length+'명';
 if(!a.length){$('list').innerHTML='<div class="none"><b>해당하는 청년이 없습니다</b>위에서 범위나 지구를 바꿔 보세요.</div>';return}
 let o='',c=null;for(const p of a){const t=h?h(p):'';if(t!==c){o+=(c===null?'':'</div>')+(h?`<h3 class="sub">${f.o=='z'?dot(p):''}${E(t)} ${a.filter(x=>h(x)==t).length}</h3>`:'')+'<div class="rows">';c=t}o+=row(p)}$('list').innerHTML=o+'</div>'}

/* ---------- 지도 ---------- */
let map,shade,pins,lines,labs=[],zoneOn=true,lastG='',mk={};
const V0=[[37.395,126.625],[37.462,126.735]];
const inP=(y,x,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[d,e]=r[j];if((a>y)!=(d>y)&&x<(e-b)*(y-a)/(d-a)+b)c=!c}return c},dongAt=(y,x)=>DONG.find(d=>d[3].some(r=>inP(y,x,r)));
function mkMap(){map=L.map('map',{zoomSnap:.5,minZoom:9.5,maxZoom:18,maxBounds:[[37.1,126.1],[37.8,127.5]],zoomControl:false});L.control.zoom({position:'topleft'}).addTo(map);map.attributionControl.setPrefix('').addAttribution('© OpenStreetMap');map.attributionControl.setPosition('topleft');
 const im=(k,z)=>L.imageOverlay(k+'.webp',MAPB[k],{className:'base',zIndex:z}),lay=[[im('z11',1),0],[im('z13',2),11.5],[im('z15',3),13.5],[im('a16',4),15],[im('b16',4),15],[im('c16',4),15]];
 shade=L.layerGroup().addTo(map);pins=L.layerGroup().addTo(map);lines=L.layerGroup().addTo(map);
 const lod=()=>{const z=map.getZoom();lay.forEach(([l,m])=>z>=m?l.addTo(map):l.remove());labs.forEach(l=>z>=13?l.addTo(shade):shade.removeLayer(l));map.getContainer().classList.toggle('names',z>=14.5||!!f.g)};map.on('zoomend',lod);map.lod=lod;map.fitBounds(V0)}
function rZone(){shade.clearLayers();labs=[];if(!zoneOn)return;const t={};P().forEach(p=>{if(p.d&&Z.indexOf(p.z)>-1&&Z.indexOf(p.z)<4){const k=p.sg+' '+p.d;(t[k]??={})[p.z]=(t[k][p.z]||0)+1}});
 DONG.forEach(([s,n,c,g])=>{const v=t[s+' '+n];if(!v)return;const [z,w]=Object.entries(v).sort((a,b)=>b[1]-a[1])[0],k=C[z];L.polygon(g.map(r=>[r]),{interactive:false,color:k,weight:2,opacity:.75,fillColor:k,fillOpacity:w>1?.2:.09}).addTo(shade);labs.push(L.marker(c,{interactive:false,zIndexOffset:-9999,icon:L.divIcon({className:'zl',html:`<span style="color:${k}">${E(n)}</span>`})}))})}
function rMap(){if(!map)mkMap();map.invalidateSize();rZone();pins.clearLayers();lines.clearLayers();mk={};
 const a=P().filter(pass),K={};a.filter(p=>p.y).forEach(p=>(K[p.y+','+p.x]??=[]).push(p));
 for(const k in K){const b=K[k].sort((x,y)=>(y.at?1:0)-(x.at?1:0)),n=b.length,R=n<2?0:Math.max(24,18/Math.sin(Math.PI/n));b.forEach((p,i)=>{const t=2*Math.PI*i/n-Math.PI/2+(n==2?Math.PI/2:0),dx=Math.round(R*Math.cos(t)),dy=Math.round(R*Math.sin(t));
  mk[p.id]=L.marker([p.y,p.x],{title:p.n,alt:p.n,zIndexOffset:p.at?500:0,icon:L.divIcon({className:'',iconSize:[27,27],iconAnchor:[13-dx,13-dy],html:`<div style="position:absolute;left:13px;top:13px"><div class="pin ${p.at?'':'no'} ${vs(p).done?'dn':''}" style="--c:${C[zk(p)]}">${p.at?gr(p).join('·')||'–':''}<em>${E(p.n)}</em></div></div>`})}).on('click',()=>fixing||person(p.id)).addTo(pins)})}
 if(f.g&&!f.q){const b=a.filter(p=>p.y);b.forEach((p,i)=>b.slice(i+1).forEach(q=>L.polyline([[p.y,p.x],[q.y,q.x]],{color:'#15305a',weight:2.5,dashArray:'6 6',interactive:false}).addTo(lines)))}
 const sig=f.g+'|'+f.q;if(sig!=lastG){lastG=sig;const b=a.filter(p=>p.y).map(p=>[p.y,p.x]);if((f.g||f.q)&&b.length)map.fitBounds(L.latLngBounds(b),{padding:[70,90],maxZoom:16,animate:false});else if(!f.g&&!f.q)map.fitBounds(V0,{animate:false})}
 const no=a.filter(p=>!p.y).length;$('key').innerHTML=Z.map(z=>`<span><i class="dot" style="--c:${C[z]}"></i>${z=='기타'?'기타':z}</span>`).join('')+`<span>숫자는 심방조</span>${no?`<span><b>지도에 없는 ${no}명</b></span>`:''}`;map.lod()}
function goMap(p,z=16){location.hash='map';if(!pass(p)){f.q='';f.g='';f.z='';f.at=p.at?'at':'all';$('q').value='';lastG='|'}setTimeout(()=>{render();lastG=f.g+'|'+f.q;map.setView([p.y,p.x],z,{animate:false})},30)}
function startFix(p){closeAll();if(p.y)goMap(p,17);else{location.hash='map';setTimeout(()=>{render();const d=DONG.find(d=>p.ad&&p.ad.includes(d[1])&&p.ad.includes(d[0]))||DONG.find(d=>p.ad&&p.ad.includes(d[0]));map.setView(d?d[2]:[37.417,126.68],14.5,{animate:false})},30)}fixing=p.id;setTimeout(fixUI,40)}
function fixUI(){const o=!!fixing;$('fix').hidden=$('cross').hidden=!o;$('key').hidden=o;if(o)$('fx-n').textContent=nm(fixing)}
$('fx-no').onclick=()=>{fixing=null;fixUI()};
$('fx-ok').onclick=async()=>{const id=fixing,c=map.getCenter(),d=dongAt(c.lat,c.lng);if(await save(()=>up('people/'+id,{y:+c.lat.toFixed(5),x:+c.lng.toFixed(5),q:'M',sg:d?d[0]:'',d:d?d[1]:''}),'위치를 저장했습니다.')){fixing=null;fixUI()}};
$('zone').onclick=e=>{zoneOn=!zoneOn;e.target.setAttribute('aria-pressed',zoneOn);rZone();map.lod()};

/* ---------- 심방현황 ---------- */
const planBox=l=>`<button class="pl ${l.date<today()?'late':''}" data-l="${E(l.id)}"><b>${day(l.date)} ${clock(l.time)}${l.date<today()?' · 날짜 지남':''}</b>${E([l.g?'':ppl(l),l.place].filter(Boolean).join(' · '))}</button>`;
function rVisit(){const at=P().filter(p=>p.at),d=at.filter(p=>vs(p).done&&!vs(p).plan).length,n=at.filter(p=>vs(p).plan).length,A=at.length||1,pl=plans();
 const on=f.q||f.g||f.z,gs=G().filter(g=>!on||(f.g&&!f.q?g.no==f.g:mem(g).some(p=>f.q?pass(p):zk(p)==f.z))),un=at.filter(p=>!gr(p).length&&(!on||(!f.g||f.q)&&(f.q?pass(p):zk(p)==f.z))).sort((a,b)=>Z.indexOf(zk(a))-Z.indexOf(zk(b))||cmp(a.n,b.n));
 $('visit').innerHTML=`<div class="pg"><h2>출석 청년 ${at.length}명 심방</h2><div class="mt2"><i style="width:${d/A*100}%"></i><i style="width:${n/A*100}%"></i></div><ul><li>완료 <b>${d}</b></li><li>예정 <b>${n}</b></li><li>아직 <b>${at.length-d-n}</b></li><li>조 미편성 <b>${at.filter(p=>!gr(p).length).length}</b></li></ul></div>
 ${pl.length&&!on?`<div class="hd"><h2>다가오는 심방</h2></div>${pl.slice(0,6).map(l=>`<button class="pl ${l.date<today()?'late':''}" data-l="${E(l.id)}"><b>${day(l.date)} ${clock(l.time)}${l.date<today()?' · 날짜 지남':''}</b>${E([(l.g?l.g+'조: ':'')+(l.p||[]).map(nm).join(', '),l.place].filter(Boolean).join(' · '))}</button>`).join('')}`:''}
 <div class="hd"><h2>심방조 ${gs.length}</h2><button class="txt" data-newg>조 추가</button></div>
 <div class="gs">${gs.map(g=>{const m=mem(g),h=m.filter(p=>p.y),l=pl.find(x=>x.g==g.no),dn=m.filter(p=>vs(p).done).length;return `<article class="gc"><header><h3>${g.no}조</h3>${m.length&&dn==m.length?'<span class="t y">모두 완료</span>':dn?`<span class="t">완료 ${dn}/${m.length}</span>`:''}<span class="s">${h.length>1?'집 사이 '+fk(spread(h)):''}</span></header>
 <ul class="ms">${m.map(p=>`<li><button data-p="${E(p.id)}">${dot(p)}<b>${E(p.n)}</b><span class="s">${E(p.d||(p.ad?'위치 미지정':'주소 없음'))}</span>${vtag(p)}</button></li>`).join('')||'<li class="hint">아직 조원이 없습니다.</li>'}</ul>${l?planBox(l):''}
 <div class="row">${l?`<button class="go" data-done="${E(l.id)}">완료로 기록</button>`:m.length?`<button class="go" data-plan="${g.no}">일정 잡기</button><button class="ln" data-rec="${g.no}">심방 기록</button>`:''}<button class="ln" data-g="${E(g.id)}">조원 바꾸기</button></div></article>`}).join('')||'<div class="none"><b>해당하는 조가 없습니다</b>위에서 범위를 바꿔 보세요.</div>'}</div>
 ${un.length?`<div class="hd"><h2>조가 없는 출석 청년 ${un.length}</h2></div><div class="rows">${un.map(p=>`<div class="r"><button data-p="${E(p.id)}"><b>${E(p.n)}</b><span class="m">${dot(p)}<span>${E(zn(p))}</span><span>${E(p.d||(p.ad?'위치 미지정':'주소 없음'))}</span>${vtag(p)}</span></button><button class="ln" data-join="${E(p.id)}">조에 넣기</button></div>`).join('')}</div>`:''}`}

/* ---------- 기타사항 공유 ---------- */
function post(l){const r=[...S.replies.values()].filter(x=>x.log==l.id).sort((a,b)=>a.at-b.at),ok=Object.keys(l.ok||{}).filter(k=>l.ok[k]),me=ok.includes(uid||'me'),k=KIND[l.t];
 return `<article class="po ${l.pin?'pin1':''}"><header><span class="t ${k[1]}">${k[0]}</span>${l.g?`<span class="t g">${+l.g}조</span>`:''}${l.pin?'<span class="t">맨 위 고정</span>':''}<time>${day(l.date||ymd(new Date(l.at)))}</time></header>
 ${l.p?.length?`<div class="pp">${l.p.map(i=>per(i)?`<button data-p="${E(i)}">${dot(per(i))}${E(nm(i))}</button>`:'').join('')}</div>`:''}${l.place?`<p class="hint">${E(l.place)}</p>`:''}<p class="tx">${E(l.txt||'내용 없이 완료만 기록했습니다.')}</p>
 <footer><span>${E(who(l.by))}</span><button data-ok="${E(l.id)}" aria-pressed="${me}">확인했어요${ok.length?' '+ok.length:''}</button><button data-rp="${E(l.id)}">답글${r.length?' '+r.length:''}</button><button data-l="${E(l.id)}">수정</button></footer>
 ${r.length?`<ul class="rp">${r.map(x=>`<li><small>${E(who(x.by))} · ${day(ymd(new Date(x.at)))}</small><p>${E(x.txt)}</p></li>`).join('')}</ul>`:''}</article>`}
function rShare(){const T=[['all','전체'],...Object.entries(KIND).map(([k,v])=>[k,v[0]])],a=posts().filter(l=>f.s=='all'||l.t==f.s);
 $('s-f').innerHTML=T.map(([k,n])=>`<button data-s="${k}" aria-pressed="${f.s==k}">${n}</button>`).join('');
 $('feed').innerHTML=a.map(post).join('')||`<div class="none"><b>아직 올라온 글이 없습니다</b>심방을 다녀온 뒤 나눈 이야기나 함께 알아야 할 일을 남겨 주세요.<div class="row" style="justify-content:center;margin-top:16px"><button class="go" data-new="${f.s=='all'?'note':f.s}">첫 글 남기기</button></div></div>`}

/* ---------- 조직도 ---------- */
function rOrg(){const o=[...S.org.values()].sort((a,b)=>a.o-b.o),nd=(x,c='')=>`<button class="nd ${c} ${x.n?'':'e'}" data-o="${E(x.id)}"><small>${E(x.t)}</small><b>${E(x.n||'이름 입력')}</b></button>`,lv=(r,c)=>o.filter(x=>x.r==r).map(x=>nd(x,c)).join('');
 $('org').innerHTML=`<div class="lv">${lv(1,'k')}</div><div class="cn"></div><div class="lv">${lv(2,'k2')}</div><div class="cn"></div>
 <div class="bx"><header><h2>부장과 교역자</h2><button class="txt" data-oa="3">추가</button></header><div class="lv">${lv(3)}</div></div><div class="cn"></div>
 <div class="bx"><header><h2>공동체섬김이 ${o.filter(x=>x.r==4).length}명</h2><button class="txt" data-oa="4">추가</button></header><div class="g3">${lv(4)}</div></div><div class="cn"></div>
 <div class="bx"><header><h2>통독방섬김이 ${o.filter(x=>x.r==5).length}명</h2><button class="txt" data-oa="5">추가</button></header><div class="g3">${lv(5)}</div></div><div class="cn"></div>
 <div class="bx"><header><h2>통독반 9조</h2></header><div class="g3">${Array.from({length:9},(_,i)=>i+1).map(n=>{const m=P().filter(p=>p.jo==n).length,l=S.jo.get('j'+n)?.lead;return `<button class="nd jo" data-jo="${n}"><b>${n}조</b><span class="s">${l?E(l):'섬김이 미정'}</span><span class="s">${m?m+'명':'조원 없음'}</span></button>`}).join('')}</div></div>`}

/* ---------- 창 ---------- */
const X='<button class="cl" data-close aria-label="닫기"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button>';
const closeAll=()=>{$('form').open&&$('form').close();$('sheet').open&&$('sheet').close()};
function show(id,h){const d=$(id);d.innerHTML=h;if(!d.open)d.showModal();const b=d.querySelector('.db');if(b)b.scrollTop=0}
document.querySelectorAll('dialog').forEach(d=>{d.onclick=e=>{if(e.target==d&&d.id=='sheet'||e.target.closest('[data-close]'))d.close()};d.onclose=()=>{if(d.id=='sheet')sheetId=null;else FORM=null}});
const sheets={person(id){const p=per(id);if(!p)return '';const g=gr(p),h=home(p),L=[...S.logs.values()].filter(l=>l.p?.includes(id)).sort((a,b)=>cmp(b.date||'',a.date||'')||b.at-a.at);
 const D=[['지구',`${dot(p)} ${E(zn(p))}`],['생년월일',E(born(p.b))],['연락처',p.ph?`<a href="tel:${E(p.ph.replace(/[^\d+]/g,''))}">${E(p.ph)}</a>`:''],['주소',p.ad?E(p.ad):'<span class="t x">주소 없음</span>'],['위치',p.y?`${E([p.sg,p.d].filter(Boolean).join(' '))} <span class="hint">${POS[p.q]||''}</span>`:p.ad?'지도에 아직 없음':''],['같은 집',h.map(x=>E(x.n)).join(', ')],['통독반',p.jo?p.jo+'조':''],['심방조',g.length?g.map(n=>{const o=mem(G().find(x=>x.no==n)).filter(x=>x.id!=id);return n+'조'+(o.length?' ('+o.map(x=>E(x.n)).join(', ')+')':'')}).join('<br>'):'편성 안 됨'],['맡은 일',E(p.role)]].filter(x=>x[1]);
 return `<div class="dh"><h2 id="sh-t">${E(p.n)}</h2><button class="txt" data-ep="${E(id)}">정보 수정</button>${X}</div><div class="db"><div class="tl">${p.at?'<span class="t y">출석 청년</span>':'<span class="t">출석 명단에 없음</span>'}${vtag(p)}</div>
 ${p.memo?`<div class="memo"><b>늘 기억할 점</b>${E(p.memo)}</div>`:''}<dl>${D.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
 <div class="row"><button class="go" data-log="visit" data-id="${E(id)}">심방 남기기</button><button class="ln" data-log="note" data-id="${E(id)}">특이사항 남기기</button>${p.ad?`<a class="go nv" target="_blank" rel="noopener" href="${E(nv(p))}">네이버지도</a>`:''}${p.y?`<button class="ln" data-see="${E(id)}">앱 지도</button>`:''}${p.ad?`<button class="ln" data-fix="${E(id)}">${p.y?'위치 바로잡기':'지도에 위치 찍기'}</button>`:''}</div>
 <h3>심방과 특이사항</h3><ul class="hs">${L.map(l=>`<li><div class="m"><span class="t ${KIND[l.t][1]}">${KIND[l.t][0]}${l.t=='visit'&&l.st!='done'?' 예정':''}</span>${day(l.date||ymd(new Date(l.at)))}${l.g?` · ${+l.g}조`:''} · ${E(who(l.by))}<button class="txt" style="height:32px;margin-left:auto" data-l="${E(l.id)}">수정</button></div>${l.txt?`<p>${E(l.txt)}</p>`:''}</li>`).join('')||'<li class="hint">아직 남긴 기록이 없습니다.</li>'}</ul></div>`},
 jo(n){const m=P().filter(p=>p.jo==n).sort((a,b)=>cmp(a.n,b.n)),l=S.jo.get('j'+n)?.lead;return `<div class="dh"><h2 id="sh-t">통독반 ${n}조</h2><button class="txt" data-ej="${n}">조원 바꾸기</button>${X}</div><div class="db"><dl><dt>섬김이</dt><dd>${l?E(l):'아직 정하지 않았습니다'}</dd></dl>${m.length?`<div class="rows">${m.map(row).join('')}</div>`:'<div class="none"><b>아직 조원이 없습니다</b>「조원 바꾸기」에서 이름으로 넣어 주세요.</div>'}</div>`}};
let sheetK='';function person(id){sheetK='person';sheetId=id;show('sheet',sheets.person(id))}function joS(n){sheetK='jo';sheetId=n;show('sheet',sheets.jo(n))}

/* ---------- 입력 창 ---------- */
let pick=[];const opt=(a,v)=>a.map(([k,n])=>`<option value="${E(k)}" ${k==v?'selected':''}>${E(n)}</option>`).join('');
const pkH=l=>`<div class="fl">${l}<div class="pk" id="pk"></div><input id="pk-q" placeholder="이름을 입력해 추가" aria-label="이름을 입력해 추가" autocomplete="off"><div class="sr" id="pk-r"></div></div>`;
function pkR(){$('pk').innerHTML=pick.map(i=>`<button type="button" data-un="${E(i)}" aria-label="${E(nm(i))} 빼기">${per(i)?dot(per(i)):''}${E(nm(i))}</button>`).join('');const q=$('pk-q').value.trim();$('pk-r').innerHTML=q?P().filter(p=>!pick.includes(p.id)&&(p.n+' '+(p.d||'')).includes(q)).sort((a,b)=>(b.at?1:0)-(a.at?1:0)||cmp(a.n,b.n)).slice(0,6).map(p=>`<button type="button" data-pk="${E(p.id)}">${dot(p)}<b>${E(p.n)}</b><span class="s">${E([zn(p),p.d].filter(Boolean).join(' · '))}</span></button>`).join('')||'<p class="hint" style="padding:10px 13px;margin:0">찾는 이름이 없습니다.</p>':''}
function open(kind,a={}){FORM={kind,a};pick=[...(a.p||[])];forms[kind](a);if($('pk'))pkR()}
const wrap=(t,b,ok,del)=>show('form',`<div class="dh"><h2 id="fm-t">${t}</h2>${X}</div><div class="db"><form id="fm">${b}<div class="row">${del?`<button type="button" class="del" id="fm-del">${del}</button>`:''}<button class="go">${ok}</button></div></form></div>`);
function sub(fn,del,ask){$('fm').onsubmit=async e=>{e.preventDefault();const b=$('fm').querySelector('.row .go');b.disabled=true;const r=await fn();b.disabled=false;if(r)$('form').close()};const d=$('fm-del');if(d){let a=0;d.onclick=async()=>{if(!a){a=1;d.textContent=ask||'한 번 더 누르면 지웁니다';return}if(await del())closeAll()}}}
const val=i=>$(i).value.trim();
const forms={
 // 심방, 특이사항, 기도제목, 공지를 한 창에서 쓴다
 log(a){const l=a.id?S.logs.get(a.id):{t:a.t||'note',st:a.st||'done',g:a.g||0,date:a.date||today()};if(!l)return;if(a.id&&!a.p)pick=[...(l.p||[])];let t=l.t,st=a.st||l.st||'done';const dt=a.id&&l.st=='plan'&&st=='done'&&l.date>today()?today():l.date||today();
  wrap(a.id?'기록 수정':'글 남기기',`<div class="fl">종류<div class="sg" id="k-t">${Object.entries(KIND).map(([k,v])=>`<button type="button" data-k="${k}">${v[0]}</button>`).join('')}</div></div>
  <div id="k-v"><div class="fl">심방 상태<div class="sg" id="k-s"><button type="button" data-k="plan">앞으로 할 심방</button><button type="button" data-k="done">다녀온 심방</button></div></div></div>${pkH('<span id="k-w"></span>')}
  <div class="two"><label>날짜<input type="date" id="k-d" required value="${E(dt)}"></label><label id="k-hl">시간<input type="time" id="k-h" value="${E(l.time||'')}"></label></div><label id="k-pl">장소<input id="k-p" value="${E(l.place||'')}" maxlength="60" placeholder="예: 집 근처 카페"></label>
  <label><span id="k-xl"></span><textarea id="k-x" rows="5" maxlength="4000">${E(l.txt||'')}</textarea></label><p class="hint">건강이나 가정 이야기는 돌봄에 꼭 필요한 만큼만 적어 주세요. 초대받은 관리자가 모두 볼 수 있습니다.</p><label class="ck" id="k-pinl"><input type="checkbox" id="k-pin" ${l.pin?'checked':''}>맨 위에 고정</label>`,'저장',a.id&&'삭제');
  const ui=()=>{$('k-t').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==t));$('k-s').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==st));const v=t=='visit';$('k-v').hidden=$('k-hl').hidden=$('k-pl').hidden=!v;$('k-pinl').hidden=v;$('k-w').textContent=v?'만나는 청년':'관련된 청년 (선택)';$('k-xl').textContent=v?st=='plan'?'준비할 점':'나눈 이야기':t=='pray'?'기도제목':'내용';FORM&&(FORM.a={...FORM.a,t,st})};ui();
  $('k-t').onclick=e=>{const k=e.target.dataset.k;if(k){t=k;ui()}};$('k-s').onclick=e=>{const k=e.target.dataset.k;if(k){st=k;ui()}};
  sub(()=>{const txt=val('k-x'),v=t=='visit';if(v&&!pick.length){toast('만나는 청년을 한 명 이상 넣어 주세요.');return}if(!v&&!txt){toast('내용을 적어 주세요.');return}
   const g=v&&l.g?l.g:0,d={t,p:[...pick],g,date:$('k-d').value,txt,pin:!v&&$('k-pin').checked,st:v?st:'',time:v?$('k-h').value:'',place:v?val('k-p'):''};
   return save(()=>a.id?up('logs/'+a.id,d):add('logs',{...d,by:uid,at:Date.now(),ok:{}}),v&&st=='plan'?'심방 일정을 잡았습니다.':'저장했습니다.')},()=>save(async()=>{for(const r of S.replies.values())if(r.log==a.id)await db.doc('replies/'+r.id).delete();await db.doc('logs/'+a.id).delete()},'지웠습니다.'))},
 reply(a){const l=S.logs.get(a.id);if(!l)return;wrap('답글 남기기',`<p class="hint">${E((l.txt||'').slice(0,120))}</p><label>답글<textarea id="r-x" rows="4" maxlength="2000" required></textarea></label>`,'남기기');sub(()=>val('r-x')&&save(()=>add('replies',{log:a.id,txt:val('r-x'),by:uid,at:Date.now()}),'답글을 남겼습니다.'))},
 person(a){const p=a.id?per(a.id):{at:true};if(!p)return;wrap(a.id?'정보 수정':'청년 추가',`<div class="two"><label>이름<input id="e-n" required maxlength="20" value="${E(p.n)}"></label><label>생년월일<input id="e-b" maxlength="10" inputmode="numeric" placeholder="1998-03-21" value="${E(p.b)}"></label><label>지구<select id="e-z">${opt([['','미기재'],...ZS.map(z=>[z,z])],p.z||'')}</select></label><label>연락처<input id="e-ph" type="tel" maxlength="20" value="${E(p.ph)}"></label></div>
  <label>주소<input id="e-ad" maxlength="120" value="${E(p.ad)}"></label>${a.id&&p.y?'<p class="hint">주소를 바꾸면 지도 위치를 새로 찍어야 합니다.</p>':''}<div class="two"><label>통독반<select id="e-jo">${opt([['','없음'],...Array.from({length:9},(_,i)=>[i+1+'',i+1+'조'])],p.jo||'')}</select></label><label>맡은 일<input id="e-r" maxlength="40" value="${E(p.role)}" placeholder="예: 찬양팀"></label></div>
  <label class="ck"><input type="checkbox" id="e-at" ${p.at?'checked':''}>출석 청년입니다</label><label>늘 기억할 점<textarea id="e-m" rows="3" maxlength="1000" placeholder="심방 전에 꼭 알아야 할 점">${E(p.memo)}</textarea></label>`,'저장',a.id&&'명단에서 삭제');
  sub(async()=>{const b=val('e-b').replace(/[.\s/]+/g,'-').replace(/^(\d{4})(\d\d)(\d\d)$/,'$1-$2-$3').replace(/-$/,'').replace(/-(\d)(?=-|$)/g,'-0$1');if(b&&!/^\d{4}(-\d\d-\d\d)?$/.test(b)){toast('생년월일은 1998-03-21처럼 적어 주세요.');return}
   const d={n:val('e-n'),b,z:$('e-z').value,ph:val('e-ph'),ad:val('e-ad'),jo:$('e-jo').value,role:val('e-r'),at:$('e-at').checked,memo:val('e-m')},mv=d.ad!=(p.ad||'');if(mv)Object.assign(d,{y:null,x:null,q:'',p:'',sg:'',d:''});
   let id=a.id;const ok=await save(async()=>{if(id)await up('people/'+id,d);else id=(await add('people',d)).id},'저장했습니다.');if(ok&&(mv&&d.ad||!a.id))setTimeout(()=>person(id),60);return ok},
   ()=>save(async()=>{for(const g of G())if(g.m.includes(a.id))await up('groups/'+g.id,{m:g.m.filter(i=>i!=a.id)});await db.doc('people/'+a.id).delete()},'명단에서 지웠습니다.'),)},
 group(a){const g=a.id?S.groups.get(a.id):{no:Math.max(0,...G().map(g=>g.no))+1,m:[]};if(!g)return;if(!a.p)pick=[...g.m];wrap(a.id?g.no+'조 조원':g.no+'조 만들기',pkH('조원')+'<p class="hint">이름을 누르면 조에서 빠집니다. 한 사람이 여러 조에 들어가도 됩니다.</p>','저장',a.id&&'이 조 없애기');
  sub(()=>save(()=>a.id?up('groups/'+a.id,{m:[...pick]}):set('groups/g'+pad(g.no)+Date.now().toString(36).slice(-3),{no:g.no,m:[...pick]}),'조원을 저장했습니다.'),()=>save(()=>db.doc('groups/'+a.id).delete(),g.no+'조를 없앴습니다.'))},
 join(a){const p=per(a.id);if(!p)return;const L=G().map(g=>{const m=mem(g),h=m.filter(x=>x.y);return {g,m,d:p.y&&h.length?Math.min(...h.map(x=>km(p,x))):999}}).sort((x,y)=>x.d-y.d||x.g.no-y.g.no);
  show('form',`<div class="dh"><h2 id="fm-t">${E(p.n)} <small>넣을 심방조</small></h2>${X}</div><div class="db"><p class="hint" style="margin:0 0 10px">${p.y?'집에서 가까운 조부터 보여 드립니다. 거리는 직선거리입니다.':'위치가 없어 조 번호순으로 보여 드립니다.'}</p><div class="rows">${L.map(({g,m,d})=>`<button class="r" data-jg="${E(g.id)}"><b>${g.no}조</b><span class="m">${m.map(x=>dot(x)+E(x.n)).join(' ')||'조원 없음'}</span><span class="tg">${d<999?`<span class="t">${fk(d)}</span>`:''}</span></button>`).join('')}</div></div>`);
  $('form').querySelector('.rows').onclick=async e=>{const b=e.target.closest('[data-jg]');if(!b)return;const g=S.groups.get(b.dataset.jg);if(await save(()=>up('groups/'+g.id,{m:[...g.m,p.id]}),`${p.n} 님을 ${g.no}조에 넣었습니다.`))$('form').close()}},
 org(a){const o=a.id?S.org.get(a.id):{t:a.r>=4?'섬김이':'',r:a.r};if(!o)return;wrap(a.id?'조직도 수정':'사람 추가',`<label>직책<input id="o-t" required maxlength="20" value="${E(o.t)}"></label><label>이름<input id="o-n" list="names" maxlength="20" value="${E(o.n)}" autocomplete="off"></label><p class="hint">명단에 있는 이름을 고르면 그 청년의 정보와 연결됩니다.</p>${o.p&&per(o.p)?`<div class="row"><button type="button" class="ln" data-p="${E(o.p)}">청년 정보 보기</button></div>`:''}`,'저장',a.id&&'조직도에서 빼기');
  sub(()=>{const n=val('o-n'),d={t:val('o-t'),n,p:P().find(p=>p.n==n||p.n==n.replace(/\s*(목사|강도사|전도사|장로|권사|집사|간사)님?$/,''))?.id||''};return save(()=>a.id?up('org/'+a.id,d):add('org',{...d,r:a.r,o:Date.now()}),'저장했습니다.')},()=>save(()=>db.doc('org/'+a.id).delete(),'조직도에서 뺐습니다.'))},
 jo(a){const cur=P().filter(p=>p.jo==a.n).map(p=>p.id);if(!a.p)pick=[...cur];wrap(`통독반 ${a.n}조`,`<label>섬김이<input id="j-l" list="names" maxlength="20" value="${E(S.jo.get('j'+a.n)?.lead)}" autocomplete="off"></label>${pkH('조원')}<p class="hint">다른 조에 있던 청년을 넣으면 이 조로 옮겨집니다.</p>`,'저장');
  sub(()=>save(async()=>{await set('jo/j'+a.n,{lead:val('j-l')});for(const i of cur)if(!pick.includes(i))await up('people/'+i,{jo:''});for(const i of pick)if(!cur.includes(i))await up('people/'+i,{jo:a.n+''})},'저장했습니다.'))}
};
$('form').addEventListener('input',e=>{if(e.target.id=='pk-q')pkR()});
$('form').addEventListener('keydown',e=>{if(e.target.id=='pk-q'&&e.key=='Enter'){e.preventDefault();$('pk-r').querySelector('button')?.click()}});

/* ---------- 누르기 ---------- */
document.addEventListener('click',async e=>{const b=e.target.closest('button,a');if(!b)return;const d=b.dataset;
 if(d.pk){pick.push(d.pk);$('pk-q').value='';pkR();$('pk-q').focus()}else if(d.un){pick=pick.filter(i=>i!=d.un);pkR()}
 else if(d.p){$('form').open&&$('form').close();person(d.p)}
 else if(d.l)open('log',{id:d.l});else if(d.done)open('log',{id:d.done,st:'done'});
 else if(d.plan||d.rec){const g=G().find(g=>g.no==(d.plan||d.rec));open('log',{t:'visit',st:d.plan?'plan':'done',g:g.no,p:g.m})}
 else if(d.log)open('log',{t:d.log,p:[d.id],st:'done'});else if(d.new)open('log',{t:d.new});
 else if(d.g)open('group',{id:d.g});else if('newg' in d)open('group');else if(d.join)open('join',{id:d.join});
 else if(d.ep)open('person',{id:d.ep});else if(d.see){closeAll();goMap(per(d.see))}else if(d.fix)startFix(per(d.fix));
 else if(d.o)open('org',{id:d.o});else if(d.oa)open('org',{r:+d.oa});else if(d.jo)joS(+d.jo);else if(d.ej)open('jo',{n:+d.ej});
 else if(d.rp)open('reply',{id:d.rp});else if(d.s){f.s=d.s;keep();rShare()}
 else if(d.ok){const l=S.logs.get(d.ok),k=uid||'me';save(()=>up('logs/'+l.id,{ok:{[k]:!l.ok?.[k]}}))}});
$('addP').onclick=()=>open('person');$('addL').onclick=()=>open('log',{t:f.s=='all'?'note':f.s});
$('h-fill').onclick=()=>{Object.assign(f,{at:'miss',z:'',g:'',q:''});$('q').value='';keep();location.hash='list';render()};
for(const [i,k] of [['f-at','at'],['f-z','z'],['f-g','g'],['f-o','o']])$(i).onchange=e=>{f[k]=e.target.value;if(k!='o'&&f.q){f.q='';$('q').value=''}if((k=='at'||k=='z')&&f.g)f.g='';keep();render()};
let qt;$('q').oninput=e=>{f.q=e.target.value.trim();clearTimeout(qt);qt=setTimeout(render,120)};

/* ---------- 화면 바꾸기 ---------- */
const VIEWS={word:'v-word',home:'v-home',org:'v-org',list:'v-st',map:'v-st',visit:'v-st',share:'v-share'},R={home:rHome,org:rOrg,list:rList,map:rMap,visit:rVisit,share:rShare,word(){if(!$('word').firstChild){const i=document.createElement('iframe');i.src='../chowon/';i.title='초원에 흐르는 말씀의 생수';i.allow='clipboard-write; fullscreen';$('word').append(i)}}};
function render(){if(!got.people||!got.groups||!got.logs)return;index();if(VIEWS[view]=='v-st')rFlt();R[view]();if($('sheet').open){const b=$('sheet').querySelector('.db'),t=b?.scrollTop,h=sheets[sheetK](sheetId);if(!h)$('sheet').close();else{$('sheet').innerHTML=h;$('sheet').querySelector('.db').scrollTop=t}}}
let rq;const soon=()=>{cancelAnimationFrame(rq);clearTimeout(rq);rq=setTimeout(render,16)};
function route(){const v=location.hash.slice(1);view=VIEWS[v]?v:'home';new Set(Object.values(VIEWS)).forEach(i=>$(i).hidden=i!=VIEWS[view]);for(const k of ['list','map','visit'])$('b-'+k).hidden=k!=view;document.querySelectorAll('.tabs a').forEach(a=>a.getAttribute('href')=='#'+view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));if(view!='map'&&fixing){fixing=null;fixUI()}render()}
addEventListener('hashchange',()=>{closeAll();route()});

/* ---------- 설치 ---------- */
const UA=navigator.userAgent,iOS=/iPhone|iPad|iPod/.test(UA)||/Mac/.test(UA)&&navigator.maxTouchPoints>1,alone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,inApp=/KAKAOTALK|Instagram|FBAN|FBAV|Line\/|NAVER\(inapp|DaumApps/i.test(UA),URL0=location.origin+location.pathname.replace(/index\.html$/,'');
let ask=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;rIns()});addEventListener('appinstalled',()=>{ask=null;rIns()});
const insH=()=>alone||inApp?'':ask?'<b>휴대폰에 앱으로 설치하세요</b><button class="go" data-ins>앱 설치</button>':iOS?'<b>아이폰에 앱으로 설치하는 방법</b><ol><li>Safari 화면의 <em>공유</em> 버튼을 누릅니다.</li><li><em>홈 화면에 추가</em>를 누릅니다.</li><li>홈 화면에 생긴 「청년부 관리」를 엽니다.</li></ol>':/Android/.test(UA)?'<b>휴대폰에 앱으로 설치하는 방법</b><ol><li>Chrome 오른쪽 위 <em>점 세 개</em>를 누릅니다.</li><li><em>홈 화면에 추가</em> 또는 <em>앱 설치</em>를 누릅니다.</li></ol>':'';
function rIns(){const h=insH();for(const i of ['ins','g-ins'])if($(i)){$(i).innerHTML=h;$(i).hidden=!h}}
document.addEventListener('click',async e=>{if(e.target.closest('[data-ins]')&&ask){ask.prompt();await ask.userChoice;ask=null;rIns()}});

/* ---------- 문: 로그인과 승인 ---------- */
let ST=null,opened=false;
function gate(h){if(h==null){$('lock').hidden=true;$('app').hidden=false;return}closeAll();$('gate').innerHTML='<img src="icon-192.png" alt="" width="104" height="104">'+h;$('lock').hidden=false;$('app').hidden=true;rIns()}
const G0={
 app:()=>`<h1>다른 브라우저로 열어 주세요</h1><p>카카오톡 같은 앱 안에서는 Google 로그인과 설치가 막혀 있습니다.</p>${/KAKAOTALK/i.test(UA)?`<a class="go" href="kakaotalk://web/openExternal?url=${encodeURIComponent(URL0)}">${iOS?'Safari':'Chrome'}로 열기</a>`:''}<button class="ln" data-copy>링크 복사</button>`,
 login:m=>`<h1>청년부 관리 앱</h1><p>승인받은 관리자만 들어올 수 있습니다.</p><div class="ins" id="g-ins" hidden></div><button class="go" id="g-in">Google로 로그인</button><p class="er" role="alert">${E(m||'')}</p>`,
 wait:u=>`<h1>승인을 기다리고 있습니다</h1><p><b>${E(u.name||u.email)}</b> 님의 요청을 담당 강도사님께 보냈습니다. 승인되면 이 화면이 저절로 열립니다.</p><p class="em">${E(u.email)}</p><button class="ln" id="g-out">다른 계정으로 로그인</button>`,
 no:u=>`<h1>승인되지 않은 계정입니다</h1><p>이 앱은 담당 강도사님이 승인한 관리자만 볼 수 있습니다.</p><p class="em">${E(u.email)}</p><button class="ln" id="g-out">다른 계정으로 로그인</button>`};
$('lock').onclick=async e=>{const i=e.target.closest('button')?.id;if(i=='g-in'){e.target.disabled=true;try{await ST.signIn()}catch(x){console.warn(x);gate(G0.login(/closed|cancel/.test(x.code||'')?'':'로그인하지 못했습니다. 다시 눌러 주세요.'))}}else if(i=='g-out')ST.signOut()};
document.addEventListener('click',async e=>{if(!e.target.closest('[data-copy]'))return;try{await navigator.clipboard.writeText(URL0);toast('링크를 복사했습니다.')}catch{toast(URL0)}});

/* ---------- 관리자 ---------- */
sheets.adm=()=>{const A=Object.entries(adm).sort((a,b)=>(b[1].o?1:0)-(a[1].o?1:0)||cmp(a[1].n||'',b[1].n||'')),Q=Object.entries(req||{}).filter(([k])=>!adm[k]).sort((a,b)=>(a[1].x?1:0)-(b[1].x?1:0));
 return `<div class="dh"><h2 id="sh-t">관리자</h2>${X}</div><div class="db">${owner&&Q.length?`<h3 style="margin-top:4px">승인 요청</h3><div class="rows">${Q.map(([k,v])=>`<div class="r"><b>${E(v.n||'이름 없음')}</b><span class="m">${E(v.e)}${v.x?' · 거절함':''}</span><span class="tg"><button class="go" data-ay="${E(k)}">승인</button>${v.x?'':`<button class="ln" data-an="${E(k)}">거절</button>`}</span></div>`).join('')}</div><p class="hint">아는 분의 이름과 이메일이 맞는지 확인한 뒤 승인해 주세요. 승인하면 명단과 주소, 심방 기록을 모두 보고 고칠 수 있습니다.</p>`:''}
 <h3 ${owner&&Q.length?'':'style="margin-top:4px"'}>들어올 수 있는 사람 ${A.length}명</h3><div class="rows">${A.map(([k,v])=>`<div class="r"><b>${E(v.n||v.e)}${k==uid?' (나)':''}</b><span class="m">${E(v.e)}${v.o?' · 승인 담당':''}</span><span class="tg">${owner&&!v.o?`<button class="ln" data-ax="${E(k)}">내보내기</button>`:''}</span></div>`).join('')}</div>
 <h3>다른 관리자 초대</h3><p class="hint" style="margin:0 0 10px">링크를 받은 분이 Google로 로그인하면 승인 요청이 올라옵니다. ${owner?'승인하기 전에는':'담당 강도사님이 승인하기 전에는'} 아무 자료도 보이지 않습니다.</p><div class="row"><button class="go" data-copy>초대 링크 복사</button><button class="ln" id="adm-out">로그아웃</button></div></div>`};
$('adm').onclick=()=>{sheetK='adm';sheetId=1;show('sheet',sheets.adm())};
const rAdm=()=>{const n=owner?Object.entries(req||{}).filter(([k,v])=>!v.x&&!adm[k]).length:0;$('adm-n').hidden=!n;$('adm-n').textContent=n;soon()};
let kick='';$('sheet').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.ay){const v=req[d.ay];save(()=>ST.update({['adm/'+d.ay]:{n:v.n||'',e:v.e,at:Date.now()},['req/'+d.ay+'/x']:null}),`${v.n||v.e} 님을 승인했습니다.`)}
 else if(d.an)save(()=>ST.put('req/'+d.an+'/x',true),'거절했습니다.');
 else if(d.ax){if(kick!=d.ax){kick=d.ax;b.textContent='한 번 더 누르면 내보냅니다';return}kick='';save(()=>ST.update({['adm/'+d.ax]:null,['req/'+d.ax+'/x']:true}),'내보냈습니다.')}
 else if(b.id=='adm-out')ST.signOut()});

/* ---------- 시작 ---------- */
function data(){if(opened)return;opened=true;db=ST.db;
 const slow=setTimeout(()=>{if(!got.people)$('h-sum').textContent='연결이 늦어지고 있습니다. 잠시만 기다려 주세요.'},1e4);
 for(const c of ['people','groups','logs','replies','org','jo'])db.collection(c).onSnapshot(q=>{S[c]=new Map(q.docs.map(d=>{const x={...d.data(),id:d.id};if(c=='groups')x.m=Object.values(x.m||[]);if(c=='logs')x.p=Object.values(x.p||[]);return [d.id,x]}));got[c]=1;if(c=='people'){clearTimeout(slow);$('names').innerHTML=P().map(p=>`<option value="${E(p.n)}">`).join('')}soon()},e=>console.warn(c,e.code));
 ST.watch('adm',v=>{adm=v||{};rAdm()});if(owner)ST.watch('req',v=>{req=v||{};rAdm()})}
async function boot(){route();if(inApp){gate(G0.app());return}
 try{ST=await window.STORE}catch(e){console.warn(e);gate('<h1>앱을 열지 못했습니다</h1><p>인터넷 연결을 확인하고 다시 열어 주세요.</p>');return}
 let was=null;ST.onAuth(async()=>{const u=ST.u;if(was&&was!=u?.uid){location.reload();return}if(!u){gate(G0.login(ST.err));return}was=uid=u.uid;gate('<h1>청년부 관리 앱</h1><p>확인하는 중입니다</p>');
  ST.watch('adm/'+u.uid,async v=>{if(v){owner=!!v.o;gate(null);data();route();rIns();return}if(opened){location.reload();return}
   // 요청 목록은 승인 담당만 읽을 수 있다. 읽히면 승인 담당의 첫 로그인이다
   try{await ST.get('req');await ST.put('adm/'+u.uid,{n:u.name,e:u.email,o:true,at:Date.now()});return}catch{}
   ST.watch('req/'+u.uid,async r=>{if(opened)return;if(!r){gate(G0.wait(u));try{await ST.put('req/'+u.uid,{n:u.name.slice(0,40),e:u.email,at:Date.now()})}catch(e){console.warn(e.code)}}else gate(r.x?G0.no(u):G0.wait(u))})},()=>gate(G0.no(u)))});
 let ot;ST.online(o=>{clearTimeout(ot);if(o)$('off').hidden=true;else ot=setTimeout(()=>$('off').hidden=!opened,4e3)})}
window.STORE?boot():addEventListener('store',boot,{once:true});
if('serviceWorker' in navigator&&location.protocol=='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
