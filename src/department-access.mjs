const BASE='https://zskqukktwpotadqgflkc.supabase.co';
const PUBLIC='sb_publishable_9e2MYOyAoeoy-FwV9SDVGg_3BqY3a5m';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function detectDepartments(req,env){
 if(req.method!=='GET')return reply({error:'GET required'},405);
 const token=req.headers.get('Authorization')||'';
 if(!token.startsWith('Bearer ')||token.length>9000)return reply({error:'Authentication required'},401);
 if(!env.DISCORD_BOT_TOKEN||!env.SUPABASE_SECRET_KEY)return reply({error:'Detection unavailable'},503);
 try{
 const auth=await fetch(BASE+'/auth/v1/user',{headers:{apikey:PUBLIC,Authorization:token}});
 if(!auth.ok)return reply({error:'Authentication required'},401);
 const user=await auth.json(),identity=(user.identities||[]).find(i=>i.provider==='discord');
 const discordId=String(identity?.identity_data?.provider_id||identity?.identity_data?.sub||identity?.provider_id||'');
 if(!/^\d{17,20}$/.test(discordId))return reply({departments:[]});
 const key=env.SUPABASE_SECRET_KEY,headers={apikey:key};if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
 const config=await fetch(BASE+'/rest/v1/department_discord_settings?select=guild_id,departments!inner(code,name,enabled)&enabled=eq.true&departments.enabled=eq.true',{headers});
 if(!config.ok)return reply({error:'Detection unavailable'},503);
 const matches=[],settings=await config.json();
 for(const setting of settings){
 const member=await fetch('https://discord.com/api/v10/guilds/'+setting.guild_id+'/members/'+discordId,{headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN}});
 if(member.status===404)continue;
 if(!member.ok)return reply({error:'Detection unavailable'},503);
 const record=await member.json();if(record.user?.id===discordId)matches.push({code:setting.departments.code,name:setting.departments.name});
 }
 return reply({departments:matches});
 }catch{return reply({error:'Detection unavailable'},503)}
}
