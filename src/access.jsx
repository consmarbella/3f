import React,{useState,useEffect,lazy,Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {OAuthCallbackHandler as Callback} from './components/OAuthCallbackHandler';
import './index.css';
import './access.css';
const App=lazy(()=>import('./App'));
if(location.hostname==='3f-six.vercel.app'&&location.pathname!=='/auth/callback')location.replace('https://www.3clicads.com/oauth');
const admin=location.pathname.replace(/\/$/,'')==='/oauth/admin';
const prefix=location.hostname==='www.3clicads.com'?'/oauth':'';
const original=window.fetch.bind(window);
window.fetch=(input,init)=>original(typeof input==='string'&&input.startsWith('/api/')?prefix+input:input,init);
async function api(action,body){
 const res=await fetch('/api/license/'+action,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'No se pudo verificar el acceso.');
 return data;
}
function clearSession(){
 for(const k of ['gads_session_id','gads_user_info','gads_pending_auth_code','gads_pending_auth_url'])localStorage.removeItem(k);
}
function Gate(){
 const [grant,setGrant]=useState(null),[busy,setBusy]=useState(!admin),[error,setError]=useState(''),[result,setResult]=useState(null),[revoke,setRevoke]=useState(false);
 useEffect(()=>{
  if(admin)return;
  api('status').then(setGrant).catch(()=>setGrant(null)).finally(()=>setBusy(false));
 },[]);
 useEffect(()=>{
  if(!grant)return;
  const check=()=>api('status').then(setGrant).catch(()=>setGrant(null));
  const timer=setInterval(check,60000);
  const end=setTimeout(()=>setGrant(null),Math.min(2147483647,Math.max(0,Date.parse(grant.expires)-Date.now())));
  window.addEventListener('focus',check);
  return ()=>{clearInterval(timer);clearTimeout(end);window.removeEventListener('focus',check)};
 },[grant]);
 async function submit(e){
  e.preventDefault();if(busy)return;
  const form=e.currentTarget;
  const body=Object.fromEntries(new FormData(form));
  if(revoke&&!confirm('¿Revocar esta licencia? El cliente perderá el acceso.'))return;
  setBusy(true);setError('');setResult(null);
  try{
   const data=await api(admin?(revoke?'revoke':'issue'):'login',body);
   if(admin)setResult(data);else{clearSession();setGrant(data)}
   form.reset();
  }catch(err){setError(err.message)}finally{setBusy(false)}
 }
 if(grant)return <><div className="lic-bar">3ClicAds · Acceso hasta {new Date(grant.expires).toLocaleString('es-CL')} <button onClick={async()=>{try{await api('logout',{});clearSession();location.reload()}catch{alert('No se pudo cerrar la sesión. Intenta otra vez.')}}}>Cerrar sesión</button></div><Suspense fallback="Cargando…"><App/></Suspense></>;
 return <main className="lic"><section>
 <strong>3ClicAds</strong><h1>{admin?(revoke?'Revocar licencia':'Emitir licencia'):'Acceso a Google Ads'}</h1>
 <p>{admin?'Administración privada · Ragusa Ltd':'Ingresa el correo asociado a tu compra y tu código personal. El plazo comienza con el primer ingreso.'}</p>
 <form onSubmit={submit}>
 {admin&&<label>Clave de administración<input required type="password" name="admin" autoComplete="off"/></label>}
 {revoke?<label>Referencia de licencia<input required name="ref" /></label>:<label>Correo del cliente<input required name="email" type="email" autoComplete="email"/></label>}
 {!admin?<label>Código de acceso<input name="code" type="password" autoComplete="current-password" required/></label>:!revoke&&<label>Duración<select name="plan"><option value="month">Un mes calendario</option><option value="week">Siete días</option></select></label>}
 <button disabled={busy}>{busy?'Verificando…':admin?(revoke?'Revocar acceso':'Generar código'):'Ingresar'}</button></form>
 {error&&<p role="alert">{error}</p>}
 {result&&<aside>{result.code?<><b>Copia este código ahora</b><code>{result.code}</code></>:'Acceso revocado.'}<p>Referencia interna</p><code>{result.id}</code></aside>}
 {admin&&<button className="link" onClick={()=>{setRevoke(!revoke);setResult(null);setError('')}}>{revoke?'Volver a emisión':'Revocar una licencia'}</button>}
 </section></main>
}
createRoot(document.getElementById('root')).render(location.pathname==='/auth/callback'?<Callback/>:<Gate/>);
