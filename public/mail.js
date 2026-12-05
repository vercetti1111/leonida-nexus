const TYPES={
 pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',
 txt:'text/plain',csv:'text/csv',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
 xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};
const fileType=f=>TYPES[f.name.split('.').pop().toLowerCase()]||'';
const safeName=s=>s.replace(/[^a-zA-Z0-9._ -]/g,'_').slice(0,140)||'attachment';
const date=s=>new Date(s).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function inline(value,esc){
 const pattern=/(\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;
 let out='',pos=0;
 for(const match of value.matchAll(pattern)){
  out+=esc(value.slice(pos,match.index));const t=match[0];
  if(t.startsWith('**'))out+='<strong>'+esc(t.slice(2,-2))+'</strong>';
  else if(t.startsWith('__'))out+='<u>'+esc(t.slice(2,-2))+'</u>';
  else if(t.startsWith('~~'))out+='<s>'+esc(t.slice(2,-2))+'</s>';
  else if(t.startsWith('*'))out+='<em>'+esc(t.slice(1,-1))+'</em>';
  else{const m=t.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);try{const url=new URL(m[2]);if(!['https:','http:'].includes(url.protocol))throw Error();out+='<a href="'+esc(url.href)+'" target="_blank" rel="noopener noreferrer">'+esc(m[1])+'</a>'}catch{out+=esc(t)}}
  pos=match.index+t.length;
 }
 return out+esc(value.slice(pos));
}
function formatted(body,esc){return String(body).split(/\r?\n/).map(line=>{
 if(/^#{1,3} /.test(line))return '<div class="mail-heading">'+inline(line.replace(/^#{1,3} /,''),esc)+'</div>';
 if(/^> /.test(line))return '<div class="mail-quote">'+inline(line.slice(2),esc)+'</div>';
 if(/^[-*] /.test(line))return '<div class="mail-indent">• '+inline(line.slice(2),esc)+'</div>';
 if(/^\d+\. /.test(line))return '<div class="mail-indent">'+inline(line,esc)+'</div>';
 return '<div>'+ (line?inline(line,esc):'&nbsp;')+'</div>';
}).join('')}
export async function mailPage({app,client,session,esc,isCurrent,initialThread,departmentId,departmentName}){
 app.innerHTML='<div class="eyebrow">'+esc(departmentName.toUpperCase())+' · INTERNAL COMMUNICATIONS</div><h1>NEXUS Mail</h1>';
 if(!session||!client){app.innerHTML+='<div class="notice">Sign in with Discord to open your departmental mailbox.</div>';return}
 const user=session.user.id;
 const {data:members,error:memberError}=await client.from('memberships').select('id,department_id,departments(code)').eq('user_id',user).eq('active',true);
 if(!isCurrent())return;
 if(memberError){app.innerHTML+='<p class="notice">'+esc(memberError.message)+'</p>';return}
 const membership=members.find(m=>m.department_id===departmentId);
 if(!membership){app.innerHTML+='<div class="notice">Your email address is created automatically when an approved departmental personnel membership is activated. Contact command staff.</div>';return}
 const own=membership.id;
 app.innerHTML+='<p id="mail-address">Loading mailbox…</p><p id="mail-notice" class="mail-status" role="status"></p><div class="mail-shell"><aside class="card mail-nav"><button class="gold" data-folder="compose">＋ New email</button><button data-folder="all">All mail</button><button data-folder="inbox">Inbox</button><button data-folder="sent">Sent</button><button data-folder="contacts">Contacts</button><button data-folder="refresh">Refresh</button><p>Messages are internal roleplay correspondence. If Discord delivery is enabled, content is copied into a private thread accessible to the participants and authorised Discord moderators.</p></aside><section class="mail-panel" id="mail-panel">Loading…</section></div>';
 const panel=app.querySelector('#mail-panel'),notice=app.querySelector('#mail-notice');
 const tell=(msg)=>{if(isCurrent())notice.textContent=msg};
 let accounts=[],threads=[],summary=[],me=null,view=0,currentFolder='all';
 const address=id=>accounts.find(x=>x.id===id)?.address||'Inactive personnel';
 const name=id=>accounts.find(x=>x.id===id)?.character_name||'Inactive personnel';
 const active=()=>isCurrent()&&app.contains(panel);
 const route=tid=>history.replaceState(null,'',location.pathname+location.search+(tid?'#mail/'+tid:'#mail'));
 async function load(){
  const [a,t,m]=await Promise.all([
   client.from('mail_accounts').select('id,character_name,address').eq('active',true).order('address'),
   client.from('mail_threads').select('id,sender_account,recipient_account,subject,created_at,discord_thread_id,discord_guild_id').or('sender_account.eq.'+own+',recipient_account.eq.'+own).order('created_at',{ascending:false}).limit(200),
   client.from('mail_messages').select('thread_id,sender_account,created_at').order('created_at',{ascending:false}).limit(1000)
  ]);
  const problem=[a,t,m].find(x=>x.error);if(problem)throw problem.error;
  accounts=a.data;threads=t.data;summary=m.data;me=accounts.find(x=>x.id===own);
  if(!me)throw Error('Your mail account is not active.');
  if(active())app.querySelector('#mail-address').textContent='Signed in as '+me.address;
 }
 function setFolder(f){currentFolder=f;app.querySelectorAll('[data-folder]').forEach(b=>{if(b.dataset.folder===f)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})}
 function showList(folder='all'){
  if(!active())return;view++;route();setFolder(folder);
  const list=threads.filter(t=>folder==='all'||(folder==='inbox'&&(t.recipient_account===own||summary.some(m=>m.thread_id===t.id&&m.sender_account!==own)))||(folder==='sent'&&(t.sender_account===own||summary.some(m=>m.thread_id===t.id&&m.sender_account===own))));
  const time=t=>summary.find(x=>x.thread_id===t.id)?.created_at||t.created_at;
  list.sort((a,b)=>time(b).localeCompare(time(a)));
  panel.innerHTML='<div class="card"><div class="mail-top"><h2>'+({all:'All mail',inbox:'Inbox',sent:'Sent'}[folder])+'</h2><span class="tag">'+list.length+' conversations</span></div><input type="search" class="mail-search" placeholder="Search subjects or addresses" aria-label="Search mailbox"><div class="mail-list"></div></div>';
  const results=panel.querySelector('.mail-list');
  const filter=q=>{
   const filtered=list.filter(t=>(t.subject+' '+address(t.sender_account)+' '+address(t.recipient_account)).toLowerCase().includes(q.toLowerCase()));
   results.innerHTML=filtered.length?filtered.map(t=>'<button class="mail-item" data-thread="'+esc(t.id)+'"><span class="mail-item-top"><strong>'+esc(name(t.sender_account===own?t.recipient_account:t.sender_account))+'</strong><small>'+esc(date(time(t)))+'</small></span><span>'+esc(t.subject)+'</span><small>'+esc(address(t.sender_account===own?t.recipient_account:t.sender_account))+'</small></button>').join(''):'<p>No matching conversations.</p>';
   results.querySelectorAll('[data-thread]').forEach(b=>b.onclick=()=>{tell('');showThread(b.dataset.thread)});
  };
  panel.querySelector('.mail-search').oninput=e=>filter(e.target.value);filter('');
 }
 function showContacts(){
  view++;route();setFolder('contacts');panel.innerHTML='<div class="card"><h2>Statewide email directory</h2><p>Active departmental mail accounts</p><input type="search" class="mail-search" aria-label="Search contacts" placeholder="Search names or email addresses"><div class="mail-contacts"></div></div>';
  const root=panel.querySelector('.mail-contacts');
  const update=q=>{const rows=accounts.filter(a=>a.id!==own&&(a.character_name+' '+a.address).toLowerCase().includes(q.toLowerCase()));root.innerHTML=rows.map(a=>'<div class="mail-contact"><div><strong>'+esc(a.character_name)+'</strong><p>'+esc(a.address)+'</p></div><button data-recipient="'+esc(a.id)+'">Email</button></div>').join('')||'<p>No other active mail accounts.</p>';root.querySelectorAll('[data-recipient]').forEach(b=>b.onclick=()=>compose(accounts.find(a=>a.id===b.dataset.recipient)?.address||''))};
  panel.querySelector('.mail-search').oninput=e=>update(e.target.value);update('');
 }
 function editorHTML(){return '<div class="mail-toolbar" role="group" aria-label="Message formatting"><button type="button" data-format="bold"><b>B</b></button><button type="button" data-format="italic"><i>I</i></button><button type="button" data-format="underline"><u>U</u></button><button type="button" data-format="heading">Heading</button><button type="button" data-format="bullet">• List</button><button type="button" data-format="number">1. List</button><button type="button" data-format="quote">Quote</button><button type="button" data-format="link">Link</button></div><textarea name="body" class="mail-body" maxlength="3500" rows="8" required placeholder="Write your message…"></textarea><div class="mail-editor-meta"><small>Markdown formatting · <span class="mail-count">0</span>/3500</small><button type="button" class="mail-preview-toggle">Preview</button></div><div class="mail-preview mail-rendered" hidden></div><label class="mail-file-label">Attachments (up to 5 files, 10 MB each)<input class="mail-files" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.csv,.docx,.xlsx"></label>'}
 function attachEditor(form){
  const body=form.elements.body,preview=form.querySelector('.mail-preview'),count=form.querySelector('.mail-count');
  const update=()=>{count.textContent=body.value.length;preview.innerHTML=formatted(body.value,esc)};
  body.addEventListener('input',update);
  const formats={bold:['**','**','bold text'],italic:['*','*','italic text'],underline:['__','__','underlined text'],heading:['\n## ','','Heading'],bullet:['\n- ','','List item'],number:['\n1. ','','List item'],quote:['\n> ','','Quote'],link:['[','](https://example.com)','Link text']};
  form.querySelectorAll('[data-format]').forEach(b=>b.onclick=()=>{const [a,z,ph]=formats[b.dataset.format],start=body.selectionStart,end=body.selectionEnd,selected=body.value.slice(start,end)||ph;if(body.value.length-(end-start)+a.length+selected.length+z.length>3500)return;body.setRangeText(a+selected+z,start,end,'end');body.focus();update()});
  form.querySelector('.mail-preview-toggle').onclick=()=>{preview.hidden=!preview.hidden;update()};
 }
 async function uploadFiles(tid,mid,files){
  const errors=[];
  for(const f of files){const path=tid+'/'+mid+'/'+crypto.randomUUID()+'_'+safeName(f.name);try{const result=await client.storage.from('nexus-mail').upload(path,f,{contentType:fileType(f),upsert:false});if(result.error)throw result.error}catch(e){errors.push(f.name+': '+e.message)}}
  return errors;
 }
 async function deliver(mid){
  try{const {data}=await client.auth.getSession();if(!data.session)throw Error('Sign in again.');const res=await fetch('/api/mail/mirror',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({messageId:mid})});const result=await res.json();if(!res.ok||!result.ok)return result.error||'Discord delivery failed.';return ''}catch(e){return 'Discord delivery could not be completed: '+e.message}
 }
 function bindSend(form,thread){
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!active())return;
   const button=form.querySelector('button[type=submit]'),body=form.elements.body.value.trim(),files=[...form.querySelector('.mail-files').files];
   if(!body||body.length>3500){tell('Enter a message of up to 3500 characters.');return}
   if(files.length>5||files.some(f=>f.size>10485760||!fileType(f))){tell('Choose up to five permitted attachments, each no larger than 10 MB.');return}
   const recipient=thread?null:accounts.find(a=>a.id!==own&&a.address.toLowerCase()===form.elements.to.value.trim().toLowerCase());
   const subject=thread?thread.subject:form.elements.subject.value.trim();
   if(!thread&&(!recipient||!subject||subject.length>150)){tell('Choose a valid departmental email address and enter a subject.');return}
   button.disabled=true;let saved=false;const tid=thread?.id||crypto.randomUUID(),mid=crypto.randomUUID();
   try{
    const result=thread?await client.from('mail_messages').insert({id:mid,thread_id:tid,sender_account:own,body}):await client.rpc('mail_start',{p_thread:tid,p_message:mid,p_sender:own,p_recipient:recipient.id,p_subject:subject,p_body:body});
    if(result.error)throw result.error;saved=true;
    tell('Email saved. Uploading attachments and checking Discord delivery…');
    const failures=await uploadFiles(tid,mid,files);
    const discordError=await deliver(mid);
    if(!active())return;
    await load();if(!active())return;
    tell('Email sent internally.'+(failures.length?' Attachment upload failed: '+failures.join('; ')+'.':'')+(discordError?' Discord: '+discordError:' Mirrored to Discord.'));
    await showThread(tid);
   }catch(err){tell((saved?'Email is saved; refresh the mailbox. ':'Unable to send: ')+(err.message||'Unknown error'));if(!saved)button.disabled=false}
  });
 }
 function compose(to=''){
  if(!active())return;view++;route();setFolder('compose');panel.innerHTML='<form class="card mail-compose"><h2>New email</h2><p>From: '+esc(me.address)+'</p><label>To<input name="to" type="email" list="mail-directory" placeholder="firstname.lastname@department.gov" required autocomplete="off" value="'+esc(to)+'"></label><datalist id="mail-directory">'+accounts.filter(x=>x.id!==own).map(x=>'<option value="'+esc(x.address)+'">'+esc(x.character_name)+'</option>').join('')+'</datalist><label>Subject<input name="subject" required maxlength="150" placeholder="Subject"></label>'+editorHTML()+'<div class="mail-actions"><button type="submit" class="gold">Send email</button><button type="button" class="mail-cancel">Cancel</button></div></form>';
  const form=panel.querySelector('form');form.querySelector('.mail-cancel').onclick=()=>showList();attachEditor(form);bindSend(form,null);
 }
 async function showThread(tid){
  const token=++view;if(!active()||!idPattern.test(tid)){showList();return}
  const thread=threads.find(t=>t.id===tid);
  if(!thread){panel.innerHTML='<div class="notice">Conversation not found or you do not have access.</div>';return}
  route(tid);setFolder('all');panel.innerHTML='<div class="card">Loading conversation…</div>';
  const {data:messages,error}=await client.from('mail_messages').select('id,sender_account,body,created_at,discord_status').eq('thread_id',tid).order('created_at');
  if(!active()||token!==view)return;
  if(error){panel.innerHTML='<div class="notice">'+esc(error.message)+'</div>';return}
  panel.innerHTML='<div class="card mail-thread-heading"><button class="mail-back">← All mail</button><h2>'+esc(thread.subject)+'</h2><p>'+esc(address(thread.sender_account))+' ↔ '+esc(address(thread.recipient_account))+'</p>'+(thread.discord_thread_id&&thread.discord_guild_id?'<a href="https://discord.com/channels/'+esc(thread.discord_guild_id)+'/'+esc(thread.discord_thread_id)+'" target="_blank" rel="noopener noreferrer">Open Discord thread</a>':'<span class="tag">Discord thread not yet delivered</span>')+'</div><div class="mail-chain">'+messages.map(m=>'<article class="card mail-message"><div class="mail-item-top"><strong>'+esc(name(m.sender_account))+'</strong><small>'+esc(date(m.created_at))+'</small></div><p class="mail-from">'+esc(address(m.sender_account))+'</p><div class="mail-rendered">'+formatted(m.body,esc)+'</div><div class="mail-attachments" data-files="'+esc(m.id)+'"></div><div class="mail-delivery"><small>Discord: '+esc(m.discord_status)+'</small>'+(m.sender_account===own&&m.discord_status!=='delivered'?'<button data-retry="'+esc(m.id)+'">Retry Discord delivery</button>':'')+'</div></article>').join('')+'</div><form class="card mail-compose"><h2>Reply</h2>'+editorHTML()+'<button type="submit" class="gold">Send reply</button></form>';
  panel.querySelector('.mail-back').onclick=()=>showList();
  const reply=panel.querySelector('form');attachEditor(reply);bindSend(reply,thread);
  panel.querySelectorAll('[data-retry]').forEach(b=>b.onclick=async()=>{b.disabled=true;tell('Delivering to Discord…');const err=await deliver(b.dataset.retry);tell(err||'Discord delivery successful.');try{await load();if(active()&&token===view)await showThread(tid)}catch(e){tell(e.message)}});
  await Promise.all(messages.map(async m=>{
   const dest=panel.querySelector('[data-files="'+m.id+'"]');
   const {data:files,error:e}=await client.storage.from('nexus-mail').list(tid+'/'+m.id,{limit:100});
   if(!active()||token!==view||!dest)return;
   if(e){dest.textContent='Attachment listing unavailable.';return}
   for(const f of files||[]){if(!f.id)continue;const b=document.createElement('button');b.type='button';b.className='mail-download';b.textContent='Attachment: '+f.name.slice(37);b.onclick=async()=>{b.disabled=true;try{const res=await client.storage.from('nexus-mail').download(tid+'/'+m.id+'/'+f.name);if(res.error)throw res.error;const url=URL.createObjectURL(res.data),a=document.createElement('a');a.href=url;a.download=f.name.slice(37)||'attachment';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){tell(e.message)}finally{b.disabled=false}};dest.append(b)}
  }));
 }
 app.querySelectorAll('[data-folder]').forEach(b=>b.onclick=async()=>{tell('');const f=b.dataset.folder;if(f==='compose')compose();else if(f==='contacts')showContacts();else if(f==='refresh'){try{await load();if(active())showList(currentFolder==='sent'||currentFolder==='inbox'?currentFolder:'all')}catch(e){tell(e.message)}}else showList(f)});
 try{await load();if(!active())return;if(initialThread&&idPattern.test(initialThread))await showThread(initialThread);else showList()}catch(e){tell(e.message||'Unable to load mailbox');panel.textContent='Mailbox unavailable.'}
}
