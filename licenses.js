import {createHash,randomBytes} from 'node:crypto';
const database='https://pxdpqhkkianndpxtdghy.supabase.co';
const apikey='sb_publishable_MNCNA0E3lZIAA2ey26ffjw_hcgqI6h9';
const digest=value=>createHash('sha256').update(value).digest('hex');
const cookie='__Host-3clicads';
const options={secure:true,httpOnly:true,sameSite:'lax',path:'/'};
async function rpc(name,body){
 const response=await fetch(database+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
 if(!response.ok) throw new Error('Service unavailable');
 const data=await response.text();
 return data?JSON.parse(data):null;
}
export function protect(app){
 app.use('/api',async(req,res,next)=>{
  res.set('Cache-Control','private, no-store');
  const denied=()=>res.status(401).json({error:'Acceso inválido, vencido o revocado.'});
  try {
   const path=req.path;
   const {email,code,admin,plan,ref}=req.body||{};
   const mail=typeof email==='string'?email.trim().toLowerCase():'';
   const valid=/^[^\s@:]+@[^\s@:]+\.[^\s@:]+$/.test(mail)&&mail.length<=254;
   const token=key=>digest(mail+':'+key.trim().toLowerCase());
   if(req.method==='POST'&&path.startsWith('/license/')){
    if(!req.is('application/json') || (req.headers.origin && !['https://www.3clicads.com','https://3f-six.vercel.app'].includes(req.headers.origin))) return denied();
    if(path==='/license/logout'){
     res.clearCookie(cookie,options);res.clearCookie('gads_session',{path:'/'});
     return res.json({ok:true});
    }
    if(path==='/license/issue'||path==='/license/revoke'){
     const issue=path.endsWith('/issue');
     if(typeof admin!=='string'||!/^[a-f0-9]{40}$/.test(admin)||
       (issue?(!valid||!['month','week'].includes(plan)):!(/^[0-9a-f-]{36}$/.test(ref))))return denied();
     const fresh=randomBytes(20).toString('hex');
     const id=await rpc('manage3',{admin_key:admin,action3:issue?'issue':'revoke',value3:issue?digest(token(fresh)):ref,plan3:issue?plan:'week'});
     return id?res.json({id,code:issue?fresh:null}):denied();
    }
   }
   const login=path==='/license/login'&&req.method==='POST';
   if(login&&(!valid||typeof code!=='string'||!/^[a-f0-9]{40}$/i.test(code.trim())))return denied();
   const ticket=login?token(code):req.cookies?.[cookie];
   if(!ticket)return denied();
   const grant=await rpc('access3',{ticket,activate:login});
   if(!grant?.expires||Date.parse(grant.expires)<=Date.now())return denied();
   if(login)res.cookie(cookie,ticket,{...options,expires:new Date(grant.expires)});
   if(login||path==='/license/status')return res.json(grant);
   next();
  }catch{return res.status(503).json({error:'No pudimos verificar el acceso. Vuelve a intentar.'})}
 });
}
