// 저장소와 로그인. 화면 코드(app.js)는 window.STORE만 쓴다.
// 자료는 d/ 아래(people, groups, logs, replies, org, jo)에 있고, 승인된 관리자(adm/)만 읽고 쓴다.
import cfg from './config.js';
const ready=(async()=>{
 const F=await import('./fb.js'),app=F.initializeApp(cfg),auth=F.getAuth(app),D=F.getDatabase(app),R=p=>F.ref(D,p);
 let err='';
 // Google에서 돌아온 길: 주소 뒤에 붙은 토큰으로 로그인하고 곧바로 주소를 지운다
 const h=new URLSearchParams(location.hash.slice(1));
 if(h.has('access_token')||h.has('error')){const st=h.get('state'),ok=st&&st===localStorage.getItem('adm-state');localStorage.removeItem('adm-state');history.replaceState(null,'',location.pathname);
  if(ok&&h.has('access_token'))try{await F.signInWithCredential(auth,F.GoogleAuthProvider.credential(null,h.get('access_token')))}catch(e){console.warn(e.code);err='로그인하지 못했습니다. 다시 눌러 주세요.'}else if(h.get('error')!='access_denied')err='로그인이 끝나지 않았습니다. 다시 눌러 주세요.'}
 // {ok:{u1:true}} 같은 안쪽 값은 그 자리만 고친다
 const flat=(p,o,r={})=>{for(const k in o){const v=o[k];if(v&&typeof v=='object'&&!Array.isArray(v)&&Object.keys(v).length)flat(p+'/'+k,v,r);else r[p+'/'+k]=v??null}return r};
 const snap=v=>({docs:Object.entries(v||{}).map(([id,x])=>({id,data:()=>x}))});
 const doc=p=>({update:d=>F.update(R('/'),flat('d/'+p,d)),set:d=>F.set(R('d/'+p),d),delete:()=>F.remove(R('d/'+p))});
 const db={doc,collection:c=>({add:async d=>{const r=F.push(R('d/'+c));await F.set(r,d);return {id:r.key}},limit(){return this},onSnapshot:(f,e)=>F.onValue(R('d/'+c),s=>f(snap(s.val())),e)})};
 return {db,err,
  get u(){const u=auth.currentUser;return u&&{uid:u.uid,name:u.displayName||'',email:u.email||''}},
  onAuth:f=>F.onAuthStateChanged(auth,f),
  async signIn(){
   if(cfg.clientId){const st=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');localStorage.setItem('adm-state',st);
    location.href='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:cfg.clientId,redirect_uri:location.origin+location.pathname.replace(/index\.html$/,''),response_type:'token',scope:'openid email profile',state:st,prompt:'select_account'});return}
   const p=new F.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await F.signInWithPopup(auth,p)},
  signOut:()=>F.signOut(auth),
  watch:(p,f,e)=>F.onValue(R(p),s=>f(s.val()),e||(()=>{})),
  get:async p=>(await F.get(R(p))).val(),put:(p,v)=>F.set(R(p),v),del:p=>F.remove(R(p)),update:v=>F.update(R('/'),v),
  online:f=>F.onValue(R('.info/connected'),s=>f(!!s.val()))}
})();
window.STORE=ready;window.dispatchEvent(new Event('store'));
