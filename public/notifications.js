let context=null,timer=null,epoch=0,rows=[],unread=0,known=new Set(),ready=false,busy=false,toastTimer=null,audio=null;
const bell='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>';
const byId=id=>document.getElementById(id);
const pref=key=>{try{return localStorage.getItem('nexus-notify-'+context?.membership.id+'-'+key)==='1'}catch{return false}};
const setPref=(key,value)=>{try{localStorage.setItem('nexus-notify-'+context?.membership.id+'-'+key,value?'1':'0')}catch{}};
export function initNotifications(){
 const root=byId('workstation'),tray=root.querySelector('.ws-tray');
 tray.insertAdjacentHTML('afterbegin','<button id="ws-notify" type="button" aria-label="Notifications" aria-expanded="false" aria-controls="ws-notification-centre">'+bell+'<span id="ws-notify-count" hidden></span></button>');
 root.insertAdjacentHTML('beforeend','<section id="ws-notification-centre" class="ws-notification-centre" aria-label="Notification centre" hidden><header class="nc-heading"><div><strong>Notifications</strong><small id="nc-character"></small></div><button id="nc-close" aria-label="Close notifications">×</button></header><div class="nc-controls"><button id="nc-read-all">Mark all read</button><button id="nc-clear">Clear all</button><button id="nc-refresh" aria-label="Refresh notifications">↻</button></div><div id="nc-list"></div><p id="nc-status" role="status"></p><footer class="nc-preferences"><label><input id="nc-dnd" type="checkbox"> Do not disturb</label><label><input id="nc-sound" type="checkbox"> Play sound</label></footer></section><div id="nc-toast" class="nc-toast" role="status" hidden></div>');
 byId('ws-notify').onclick=()=>{const open=byId('ws-notification-centre').hidden;toggle(open);if(open)refresh()};
 byId('nc-close').onclick=()=>toggle(false);
 byId('nc-refresh').onclick=refresh;
 byId('nc-read-all').onclick=()=>change({read_at:new Date().toISOString()},null,true);
 byId('nc-clear').onclick=()=>change({read_at:new Date().toISOString(),dismissed_at:new Date().toISOString()});
 byId('nc-dnd').onchange=e=>{setPref('dnd',e.target.checked);if(e.target.checked)byId('nc-toast').hidden=true};
 byId('nc-sound').onchange=async e=>{setPref('sound',e.target.checked);if(e.target.checked)try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();await audio.resume();chime()}catch{}};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#ws-notification-centre,#ws-notify'))toggle(false)});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
}
function toggle(open){if(!byId('ws-notify'))return;byId('ws-notification-centre').hidden=!open;byId('ws-notify').setAttribute('aria-expanded',String(open));if(open){byId('ws-start-menu').hidden=true;byId('ws-start').setAttribute('aria-expanded','false')}}
export function stopNotifications(){epoch++;clearInterval(timer);clearTimeout(toastTimer);timer=null;context=null;rows=[];unread=0;known=new Set();ready=false;busy=false;if(!byId('ws-notify'))return;toggle(false);byId('nc-toast').hidden=true;byId('nc-toast').textContent='';byId('nc-list').textContent='';byId('nc-status').textContent='';byId('nc-character').textContent='';byId('ws-notify-count').hidden=true;byId('ws-notify-count').textContent=''}
export function startNotifications(client,membership){
 if(context?.membership.id===membership.id)return;
 stopNotifications();context={client,membership};byId('nc-character').textContent=membership.character_name;byId('nc-dnd').checked=pref('dnd');byId('nc-sound').checked=pref('sound');byId('nc-status').textContent='Checking notifications…';refresh();timer=setInterval(()=>{if(!document.hidden)refresh()},15000)
}
function chime(){if(!audio||audio.state!=='running')return;try{for(const [i,hz] of [660,880].entries()){const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.13;o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.21)}}catch{}}
function toast(row){if(pref('dnd'))return;const el=byId('nc-toast');el.textContent=row.title+' — '+row.detail;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true;el.textContent=''},5500);if(pref('sound'))chime()}
function draw(){
 const list=byId('nc-list'),count=byId('ws-notify-count');count.textContent=unread>99?'99+':String(unread);count.hidden=!unread;byId('ws-notify').setAttribute('aria-label',unread+' unread notifications');list.replaceChildren();
 if(!rows.length){const p=document.createElement('p');p.className='nc-empty';p.textContent='You’re all caught up.';list.append(p)}
 for(const row of rows){const card=document.createElement('article');card.className='nc-item'+(row.read_at?'':' nc-unread');const head=document.createElement('div');head.className='nc-item-header';const source=document.createElement('small');source.textContent=row.kind==='mail'?'NEXUS Mail':row.kind==='report'?'Reports Desk':'Department';const close=document.createElement('button');close.textContent='×';close.setAttribute('aria-label','Dismiss notification');close.onclick=()=>change({read_at:row.read_at||new Date().toISOString(),dismissed_at:new Date().toISOString()},row.id);head.append(source,close);const open=document.createElement('button');open.className='nc-open';const title=document.createElement('strong'),detail=document.createElement('span'),time=document.createElement('small');title.textContent=row.title;detail.textContent=row.detail;time.textContent=new Date(row.created_at).toLocaleString('en-GB');open.append(title,detail,time);open.onclick=async()=>{const e=epoch;if(!row.read_at&&!(await change({read_at:new Date().toISOString()},row.id)))return;if(e!==epoch)return;toggle(false);if(/^(mail\/[0-9a-f-]{36}|reports|desktop)$/.test(row.route))location.hash=row.route};card.append(head,open);list.append(card)}
 byId('nc-read-all').disabled=!unread;byId('nc-clear').disabled=!rows.length;
}
async function refresh(){
 if(!context||busy)return;const e=epoch,{client,membership}=context;busy=true;
 try{const base=()=>client.from('workstation_notifications').select('id,kind,title,detail,route,created_at,read_at').eq('membership_id',membership.id).is('dismissed_at',null);
 const [res,c]=await Promise.all([base().order('created_at',{ascending:false}).limit(100),client.from('workstation_notifications').select('id',{count:'exact',head:true}).eq('membership_id',membership.id).is('dismissed_at',null).is('read_at',null)]);
 if(e!==epoch)return;if(res.error||c.error)throw res.error||c.error;const next=res.data||[];const fresh=next.filter(x=>!known.has(x.id)&&!x.read_at);if(ready&&fresh.length)toast(fresh[0]);known=new Set(next.map(x=>x.id));ready=true;rows=next;unread=c.count||0;draw();byId('nc-status').textContent='Updated just now';
 }catch(err){if(e===epoch)byId('nc-status').textContent='Unable to refresh notifications. Retry shortly.'}finally{if(e===epoch)busy=false}
}
async function change(values,id=null,unreadOnly=false){
 if(!context||busy)return false;const e=epoch,{client,membership}=context;busy=true;
 try{let q=client.from('workstation_notifications').update(values).eq('membership_id',membership.id).is('dismissed_at',null);if(id)q=q.eq('id',id);if(unreadOnly)q=q.is('read_at',null);const res=await q;if(e!==epoch)return false;if(res.error)throw res.error;busy=false;await refresh();return e===epoch}
 catch(err){if(e===epoch)byId('nc-status').textContent='Unable to update notifications. Please retry.';return false}finally{if(e===epoch)busy=false}
}
