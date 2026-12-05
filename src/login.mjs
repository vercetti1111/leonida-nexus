const BASE='https://zskqukktwpotadqgflkc.supabase.co';
const PUBLIC='sb_publishable_9e2MYOyAoeoy-FwV9SDVGg_3BqY3a5m';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function departmentLogin(req,env){
 if(req.method!=='POST')return reply({error:'POST required'},405);
 if(req.headers.get('Origin')!==new URL(req.url).origin)return reply({error:'Invalid origin'},403);
 if(!env.SUPABASE_SECRET_KEY)return reply({error:'Department login is not configured. Use Discord.'},503);
 const failure=()=>reply({error:'Unable to sign in. Check your department email and password, or sign in with Discord.'},401);
 try{
 const raw=await req.text();if(raw.length>4096)return failure();
 const {email,password}=JSON.parse(raw);
 if(typeof email!=='string'||typeof password!=='string'||email.length>200||password.length>1024||!password||!/^[a-z0-9.]+@[a-z0-9]+\.gov$/i.test(email.trim()))return failure();
 const key=env.SUPABASE_SECRET_KEY,headers={apikey:key,'Content-Type':'application/json'};
 if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
 const lookup=await fetch(BASE+'/rest/v1/rpc/resolve_department_login',{method:'POST',headers,body:JSON.stringify({p_address:email.trim().toLowerCase()})});
 if(!lookup.ok)return reply({error:'Department login temporarily unavailable. Use Discord.'},503);
 const rows=await lookup.json(),account=rows[0];
 // Unknown addresses still go through the password endpoint; never disclose the lookup result.
 const result=await fetch(BASE+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:PUBLIC,'Content-Type':'application/json','X-Forwarded-For':req.headers.get('CF-Connecting-IP')||''},body:JSON.stringify({email:account?.login_email||crypto.randomUUID()+'@invalid.example',password})});
 if(result.status===429)return reply({error:'Too many attempts. Try again later.'},429);
 if(!result.ok||!account)return failure();
 const session=await result.json();
 if(session.user?.id!==account.user_id||!session.access_token||!session.refresh_token)return failure();
 return reply({access_token:session.access_token,refresh_token:session.refresh_token});
 }catch{return reply({error:'Department login temporarily unavailable. Use Discord.'},503)}
}
