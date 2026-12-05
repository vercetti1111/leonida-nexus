import {detectDepartments} from './department-access.mjs';
import {departmentLogin} from './login.mjs';
import {mirrorMail} from './mail.mjs';
const hex=(s,n)=>{if(typeof s!=='string'||s.length!==n*2||!/^[0-9a-f]+$/i.test(s))throw Error('invalid hex');return Uint8Array.from(s.match(/../g),x=>parseInt(x,16))};
export default {async fetch(req,env){
 const url=new URL(req.url);
 if(url.pathname==='/api/auth/detect-departments')return detectDepartments(req,env);
 if(url.pathname==='/api/auth/department-login')return departmentLogin(req,env);
 if(url.pathname==='/api/mail/mirror')return mirrorMail(req,env);
 if(url.pathname!='/api/discord/interactions')return env.ASSETS.fetch(req);
 if(req.method==='GET')return Response.json({service:'NEXUS Discord interactions',status:'online',publicKeyConfigured:/^[0-9a-f]{64}$/i.test(env.DISCORD_PUBLIC_KEY||'')});
 if(req.method!=='POST')return new Response('Method not allowed',{status:405});
 const stamp=req.headers.get('X-Signature-Timestamp'),sig=req.headers.get('X-Signature-Ed25519');
 if(!stamp||!sig)return new Response('Invalid signature',{status:401});
 const raw=await req.arrayBuffer();
 try{
  if(!/^\d+$/.test(stamp)||Math.abs(Date.now()/1000-Number(stamp))>300)throw Error('timestamp');
  const key=await crypto.subtle.importKey('raw',hex(env.DISCORD_PUBLIC_KEY,32),{name:'Ed25519'},false,['verify']);
  const prefix=new TextEncoder().encode(stamp),message=new Uint8Array(prefix.length+raw.byteLength);
  message.set(prefix);message.set(new Uint8Array(raw),prefix.length);
  if(!await crypto.subtle.verify({name:'Ed25519'},key,hex(sig,64),message))throw Error('signature');
 }catch(e){console.warn('Discord verification failed:',e.name,e.message);return new Response('Invalid signature',{status:401});}
 let body;try{body=JSON.parse(new TextDecoder().decode(raw))}catch{return new Response('Invalid JSON',{status:400})}
 if(body.type===1){console.log('Discord verification PING accepted');return Response.json({type:1});}
 if(body.type===2){const allowed=env.DISCORD_GUILD_ID&&body.guild_id===env.DISCORD_GUILD_ID;const content=!allowed?'This command is only available in the configured Leonida community.':body.data?.name==='hub'?'State of Leonida Emergency Services Portal: '+url.origin:body.data?.name==='ping'?'NEXUS is online.':'Command not implemented.';return Response.json({type:4,data:{content,flags:64,allowed_mentions:{parse:[]}}})}
 return new Response('Unsupported interaction',{status:400});
}};