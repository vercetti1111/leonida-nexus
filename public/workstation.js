import {sealFor} from './branding.js';
const apps=[
['desktop','Desktop','desktop'],['department/LHP','Department','shield'],['portal','Personnel','users'],['directory','Personnel Directory','contacts'],['mail','NEXUS Mail','mail'],['reports','Reports Desk','clipboard'],['admin','Administration','settings'],['discord-settings','Discord Settings','settings'],['branding','Department Branding','settings'],['account','Account Settings','settings']
];
const paths={contacts:'<rect x="5" y="3" width="16" height="18" rx="2"/><path d="M3 7h4m-4 5h4m-4 5h4"/><circle cx="13" cy="10" r="3"/><path d="M8 18a5 5 0 0 1 10 0"/>',desktop:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5v2"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/>',clipboard:'<rect x="5" y="5" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="5" rx="1"/><path d="M9 12h6m-6 4h6"/>',settings:'<circle cx="12" cy="12" r="4"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[k]+'</svg>';
let clock=null,lastApp='portal',expanded=false,owner=false,activeDepartment=null;
function departmentApps(){return apps.map(a=>a[0]==='department/LHP'?['department/'+activeDepartment?.code,a[1],a[2]]:a)}
function available(){return departmentApps().filter(a=>(a[0]!=='admin'||(owner&&activeDepartment?.code==='LHP'))&&(!['discord-settings','branding'].includes(a[0])||owner))}
function buttons(kind){return available().filter(a=>kind!=='shortcut'||a[0]!=='desktop').map(a=>'<button type="button" class="ws-'+kind+'" data-page="'+a[0]+'">'+icon(a[2])+'<span>'+a[1]+'</span></button>').join('')}
export function workstation(p,session,department=null,canSwitch=false){
 if(activeDepartment?.code!==department?.code){lastApp='portal';expanded=false;document.querySelector('main#app').classList.remove('ws-expanded')}activeDepartment=department;
 const active=!!session&&!!department&&(p==='desktop'||p==='department/'+department.code||['portal','admin','reports','mail','account','directory','discord-settings','branding'].includes(p)||p.startsWith('mail/'));
 const root=document.querySelector('#workstation'),win=document.querySelector('#workspace-window'),app=document.querySelector('#app');
 document.body.classList.toggle('workstation-mode',active);
 root.hidden=!active;
 if(!active){clearInterval(clock);clock=null;owner=false;document.querySelector('main').classList.remove('ws-expanded');return}
 const key=p.startsWith('mail/')?'mail':p;
 if(key!=='desktop')lastApp=key;
 const item=departmentApps().find(a=>a[0]===key)||apps[0];
 const seal=sealFor(department);
 root.querySelector('.ws-wallmark img').src=seal;root.querySelector('.ws-wallmark div').textContent=department.name.toUpperCase();root.querySelector('.ws-menu-heading img').src=seal;root.querySelector('#ws-switch').hidden=!canSwitch;
 win.hidden=key==='desktop';
 root.querySelector('#ws-shortcuts').hidden=key!=='desktop';
 root.querySelector('#ws-title').textContent=item[1]+' — NEXUS';
 root.querySelector('#ws-app-icon').innerHTML=icon(item[2]);
 root.querySelector('#ws-session').textContent=session?'Session active':'Not signed in';
 root.querySelector('#ws-lock').textContent=session?'Sign out':'Sign in with Discord';
 root.querySelector('#ws-task-current').innerHTML=key==='desktop'?'':icon(item[2])+'<span>'+item[1]+'</span>';
 root.querySelector('#ws-task-current').hidden=key==='desktop';
 root.querySelector('#ws-start-menu').hidden=true;
 root.querySelector('#ws-start').setAttribute('aria-expanded','false');
 root.querySelector('#ws-shortcuts').innerHTML=buttons('shortcut');
 root.querySelector('#ws-launchers').innerHTML=buttons('launcher');
 root.querySelector('#ws-task-current').onclick=()=>{location.hash='desktop'};
 root.querySelector('#ws-restore').onclick=()=>{location.hash=lastApp};
 root.querySelector('#ws-restore').hidden=key!=='desktop'||lastApp==='desktop';
 root.querySelector('#ws-start').onclick=()=>{const menu=root.querySelector('#ws-start-menu');menu.hidden=!menu.hidden;root.querySelector('#ws-start').setAttribute('aria-expanded',String(!menu.hidden))};
 root.querySelector('#ws-minimize').onclick=()=>{location.hash='desktop'};
 root.querySelector('#ws-close').onclick=()=>{lastApp='portal';location.hash='desktop'};
 root.querySelector('#ws-maximize').onclick=()=>{expanded=!expanded;document.querySelector('main').classList.toggle('ws-expanded',expanded);root.querySelector('#ws-maximize').setAttribute('aria-pressed',String(expanded))};
 root.querySelector('#ws-lock').onclick=()=>document.querySelector('#login').click();
 const tick=()=>{const now=new Date();root.querySelector('#ws-clock').textContent=now.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});root.querySelector('#ws-date').textContent=now.toLocaleDateString([], {day:'2-digit',month:'2-digit',year:'numeric'})};
 tick();if(!clock)clock=setInterval(tick,1000);
}
export function workstationOwner(value){owner=!!value;const root=document.querySelector('#workstation');if(root.hidden)return;root.querySelector('#ws-shortcuts').innerHTML=buttons('shortcut');root.querySelector('#ws-launchers').innerHTML=buttons('launcher')}
export function initWorkstation(){
 const main=document.querySelector('main#app'),root=document.createElement('div');root.id='workstation';root.hidden=true;
 main.before(root);root.innerHTML='<div class="ws-wallpaper"><div class="ws-wallmark"><img src="/lhp-seal.svg" alt=""><div>LEONIDA HIGHWAY PATROL</div><small>NEXUS · DEPARTMENT WORKSTATION</small></div><div id="ws-shortcuts" class="ws-shortcuts"></div></div><section id="workspace-window" class="ws-window" aria-label="Active application"><div class="ws-titlebar"><span id="ws-app-icon"></span><strong id="ws-title"></strong><div class="ws-window-controls"><button id="ws-minimize" title="Return to desktop" aria-label="Minimize">−</button><button id="ws-maximize" title="Toggle full size" aria-label="Toggle full size" aria-pressed="false">□</button><button id="ws-close" title="Close application" aria-label="Close application">×</button></div></div></section><div id="ws-start-menu" class="ws-start-menu" hidden><div class="ws-menu-heading"><img src="/lhp-seal.svg" alt=""><div><strong>NEXUS</strong><small>Department applications</small></div></div><div id="ws-launchers"></div><div class="ws-menu-footer"><button data-page="desktop">Return to desktop</button><button id="ws-switch" data-page="departments" hidden>Switch department</button><button id="ws-lock">Sign in with Discord</button></div></div><div class="ws-taskbar"><button id="ws-start" aria-expanded="false" aria-controls="ws-start-menu">'+icon('grid')+'<span>Start</span></button><button data-page="desktop" class="ws-desktop-button">'+icon('desktop')+'<span>Desktop</span></button><button id="ws-task-current" hidden></button><button id="ws-restore" hidden>Open last app</button><div class="ws-tray"><span id="ws-session"></span><div><strong id="ws-clock"></strong><small id="ws-date"></small></div></div></div>';
 // Keep the original application element and public page layout intact; move only on route changes.
 const originalParent=main.parentNode,anchor=document.createComment('public application anchor');main.before(anchor);
 const observer=new MutationObserver(()=>{const target=document.body.classList.contains('workstation-mode')?root.querySelector('#workspace-window'):originalParent;if(main.parentNode!==target){if(target===originalParent)anchor.after(main);else target.append(main)}});
 observer.observe(document.body,{attributes:true,attributeFilter:['class']});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!root.hidden){root.querySelector('#ws-start-menu').hidden=true;root.querySelector('#ws-start').setAttribute('aria-expanded','false')}});
}
