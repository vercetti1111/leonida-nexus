const BASE='https://zskqukktwpotadqgflkc.supabase.co';
const PUBLIC_KEY='sb_publishable_9e2MYOyAoeoy-FwV9SDVGg_3BqY3a5m';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SNOWFLAKE=/^\d{17,20}$/;
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
class DeliveryError extends Error{constructor(message,status=502){super(message);this.status=status}}
async function request(url,options,label){
 const res=await fetch(url,options);
 if(!res.ok)throw new DeliveryError(label+' failed (HTTP '+res.status+').',res.status===429?429:502);
 if(res.status===204)return null;
 const raw=await res.text();return raw?JSON.parse(raw):null;
}
async function supa(path,{key=PUBLIC_KEY,token,method='GET',body,prefer}={}){
 const headers={apikey:key,Accept:'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 if(key.startsWith('eyJ')&&!token)headers.Authorization='Bearer '+key;
 if(body!==undefined)headers['Content-Type']='application/json';
 if(prefer)headers.Prefer=prefer;
 return request(BASE+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)},'Database request');
}
function rest(table,params){return '/rest/v1/'+table+'?'+new URLSearchParams(params).toString()}
async function one(table,params,auth){const rows=await supa(rest(table,params),auth);return rows?.[0]||null;}
async function discord(env,path,method='GET',body){
 return request('https://discord.com/api/v10'+path,{method,headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)},'Discord request');
}
function identity(user){const u=user?.user||user;const identities=u?.identities||[];return identities.find(x=>x.provider==='discord')?.identity_data?.provider_id||identities.find(x=>x.provider==='discord')?.identity_data?.sub||identities.find(x=>x.provider==='discord')?.provider_id;}
async function userDiscordId(userId,admin){
 const info=await supa('/auth/v1/admin/users/'+userId,admin);
 const id=String(identity(info)||'');
 if(!SNOWFLAKE.test(id))throw new DeliveryError('A participant does not have a verified Discord identity.',409);
 return id;
}
export async function mirrorMail(req,env){
 if(req.method!=='POST')return json({error:'POST required.'},405);
 const origin=req.headers.get('Origin');
 if(origin&&origin!==new URL(req.url).origin)return json({error:'Invalid origin.'},403);
 const auth=req.headers.get('Authorization')||'';
 if(!auth.startsWith('Bearer ')||auth.length>9000)return json({error:'Sign in to NEXUS Mail.'},401);
 const token=auth.slice(7);
 let input;try{const raw=await req.text();if(raw.length>1024)return json({error:'Invalid request.'},400);input=JSON.parse(raw)}catch{return json({error:'Invalid request.'},400)}
 const mid=input?.messageId;
 if(!UUID.test(mid||''))return json({error:'Invalid message ID.'},400);
 const mailKey=env.DISCORD_EMAILS||env.SUPABASE_SECRET_KEY;
 const missing=[];if(!mailKey)missing.push('DISCORD_EMAILS (or SUPABASE_SECRET_KEY)');if(!env.DISCORD_BOT_TOKEN)missing.push('DISCORD_BOT_TOKEN');if(missing.length)return json({error:'Discord mail configuration missing or invalid: '+missing.join(', ')+'. Your email remains saved.'},503);
 let user,visible,own;
 try{
  user=await supa('/auth/v1/user',{token});
  visible=await one('mail_messages',{id:'eq.'+mid,select:'id,thread_id,sender_account,discord_status'},{token});
  if(!visible)return json({error:'Message not available.'},404);
  own=await one('memberships',{id:'eq.'+visible.sender_account,user_id:'eq.'+user.id,active:'eq.true',select:'id'},{token});
  if(!own)return json({error:'Only the original sender can deliver this message.'},403);
 }catch{return json({error:'Unable to verify your account.'},401)}
 if(visible.discord_status==='delivered')return json({ok:true,alreadyDelivered:true});
 const admin={key:mailKey};
 const tid=visible.thread_id,lock=crypto.randomUUID();let claimed=false;
 const patch=async(table,filters,body)=>supa(rest(table,filters),{...admin,method:'PATCH',body,prefer:'return=representation'});
 try{
  const rows=await patch('mail_threads',{id:'eq.'+tid,mirror_lock_until:'lt.'+new Date().toISOString()},{mirror_lock_until:new Date(Date.now()+120000).toISOString(),mirror_lock_token:lock});
  if(!rows?.length)return json({error:'This email chain is being delivered. Try again shortly.'},409);
  claimed=true;
  const thread=rows[0];
  const message=await one('mail_messages',{id:'eq.'+mid,thread_id:'eq.'+tid,select:'id,sender_account,body,discord_status'},admin);
  if(!message)throw new DeliveryError('Message not available.',404);
  if(message.discord_status==='delivered')return json({ok:true,alreadyDelivered:true});
  if(![thread.sender_account,thread.recipient_account].includes(message.sender_account))throw new DeliveryError('Invalid participants.',403);
  const ids=[thread.sender_account,thread.recipient_account];
  const members=await supa(rest('memberships',{id:'in.('+ids.join(',')+')',active:'eq.true',select:'id,user_id,department_id,discord_id'}),admin);
  const accounts=await supa(rest('mail_accounts',{id:'in.('+ids.join(',')+')',active:'eq.true',select:'id,address,department_id'}),admin);
  if(members?.length!==2||accounts?.length!==2)throw new DeliveryError('Both participants must have active department memberships.',409);
  const departments=await supa(rest('departments',{id:'in.('+[...new Set(members.map(m=>m.department_id))].join(',')+')',enabled:'eq.true',select:'id'}),admin);
  if(members.some(m=>!departments.some(d=>d.id===m.department_id)))throw new DeliveryError('Both departments must be enabled.',409);
  const recipient=members.find(m=>m.id===thread.recipient_account);
  const settings=await one('department_discord_settings',{department_id:'eq.'+recipient.department_id,enabled:'eq.true',select:'guild_id,mail_channel_id'},admin);
  if(!settings)throw new DeliveryError('Recipient department Discord mail is not configured. The website email remains saved.',409);
  const guild=thread.discord_thread_id?thread.discord_guild_id:settings.guild_id;
  const parent=thread.discord_thread_id?thread.discord_parent_id:settings.mail_channel_id;
  if(!SNOWFLAKE.test(guild||'')||!SNOWFLAKE.test(parent||''))throw new DeliveryError('Invalid department thread configuration.',409);
  const sender=members.find(x=>x.id===message.sender_account);
  if(sender?.user_id!==user.id)throw new DeliveryError('Sender access denied.',403);
  const discordIds=await Promise.all(members.map(m=>m.user_id?userDiscordId(m.user_id,admin):SNOWFLAKE.test(m.discord_id||'')?Promise.resolve(m.discord_id):Promise.reject(new DeliveryError('Participant has no registered Discord ID.',409))));
  const channel=await discord(env,'/channels/'+parent);
  if(channel.type!==0||channel.guild_id!==guild)throw new DeliveryError('The mail channel must be a text channel in the configured recipient server.',409);
  const recipientDiscord=discordIds[members.findIndex(m=>m.id===thread.recipient_account)];
  const present=[];
  for(const id of new Set(discordIds)){
   const response=await fetch('https://discord.com/api/v10/guilds/'+guild+'/members/'+id,{headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN}});
   if(response.status===404){if(id===recipientDiscord)throw new DeliveryError('The original recipient is not a member of the destination Discord server.',409);continue}
   if(!response.ok)throw new DeliveryError('Unable to verify Discord server membership (HTTP '+response.status+').');
   present.push(id);
  }
  let threadId=thread.discord_thread_id;
  if(!threadId){
   const created=await discord(env,'/channels/'+channel.id+'/threads','POST',{name:'NEXUS Mail · '+tid.slice(0,8),type:12,invitable:false,auto_archive_duration:1440});
   if(created.type!==12||created.parent_id!==channel.id||created.guild_id!==guild)throw new DeliveryError('Discord did not create a private thread.');
   threadId=created.id;
   const saved=await patch('mail_threads',{id:'eq.'+tid,mirror_lock_token:'eq.'+lock},{discord_thread_id:threadId,discord_guild_id:guild,discord_parent_id:parent});
   if(!saved?.length)throw new DeliveryError('Unable to save thread mapping.');
  }
  const target=await discord(env,'/channels/'+threadId);
  if(target.type!==12||target.parent_id!==channel.id||target.guild_id!==guild||target.thread_metadata?.invitable!==false)throw new DeliveryError('Thread privacy validation failed.');
  if(target.thread_metadata?.locked)throw new DeliveryError('This Discord thread is locked.',409);
  if(target.thread_metadata?.archived)await discord(env,'/channels/'+threadId,'PATCH',{archived:false});
  await Promise.all(present.map(id=>discord(env,'/channels/'+threadId+'/thread-members/'+id,'PUT')));
  const from=accounts.find(a=>a.id===message.sender_account),to=accounts.find(a=>a.id!==message.sender_account);
  const sent=await discord(env,'/channels/'+threadId+'/messages','POST',{
   embeds:[{title:thread.subject,description:message.body,color:12756088,fields:[{name:'From',value:from.address},{name:'To',value:to.address},{name:'NEXUS Mail',value:'[Open the email chain and attachments](https://nexus-leonida.hw0dwallpapers.workers.dev/#mail/'+tid+')'}],footer:{text:'Reply in NEXUS Mail to keep the conversation synchronised.'}}],
   allowed_mentions:{parse:[]},nonce:mid.replace(/-/g,'').slice(0,25),enforce_nonce:true
  });
  await patch('mail_messages',{id:'eq.'+mid},{discord_status:'delivered',discord_message_id:sent.id});
  return json({ok:true,threadId});
 }catch(e){
  if(claimed){try{await patch('mail_messages',{id:'eq.'+mid,discord_status:'neq.delivered'},{discord_status:'failed'})}catch{}}
  console.warn('Mail delivery failed',e.message);
  return json({error:e instanceof DeliveryError?e.message:'Discord delivery failed. Your email remains saved.'},e instanceof DeliveryError?e.status:502);
 }finally{
  if(claimed)try{await patch('mail_threads',{id:'eq.'+tid,mirror_lock_token:'eq.'+lock},{mirror_lock_until:'-infinity',mirror_lock_token:null})}catch{console.warn('Mail lock release failed')}
 }
}
