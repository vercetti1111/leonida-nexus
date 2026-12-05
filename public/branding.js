import {config} from './config.js';
export const themeFor=d=>['lhp','vcpd','lcso','default'].includes(d.branding?.theme)?d.branding.theme:d.code==='LHP'?'lhp':d.code==='VCPD'?'vcpd':d.code==='LCSO'?'lcso':'default';
export function sealFor(d){
 const p=d.branding?.logo_path;
 return typeof p==='string'&&/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpg|webp)$/.test(p)&&p.startsWith(d.id+'/')?config.supabaseUrl+'/storage/v1/object/public/department-logos/'+p:d.code==='LHP'?'/lhp-seal.svg':'/ldle-seal.svg';
}
export function applyTheme(d){document.body.classList.remove('theme-lhp','theme-vcpd','theme-lcso','theme-default');document.body.classList.add('theme-'+themeFor(d))}
export async function brandingPage({app,client,session,esc,isCurrent,onSaved}){
 app.innerHTML='<div class="eyebrow">SYSTEM ADMINISTRATION</div><h1>Department Branding</h1><p>Upload department logos and select a theme. Changes are stored in NEXUS, not GitHub.</p><div id="branding-content">Checking access…</div>';
 const root=app.querySelector('#branding-content');
 const owner=await client.from('system_owners').select('user_id').eq('user_id',session.user.id).maybeSingle();
 if(!isCurrent())return;if(!owner.data){root.textContent='System Owner access required.';return}
 const [d,b]=await Promise.all([client.from('departments').select('id,code,name,enabled').order('name'),client.from('department_branding').select('*')]);
 if(!isCurrent())return;if(d.error||b.error){root.textContent=(d.error||b.error).message;return}
 const departments=d.data.map(x=>({...x,branding:b.data.find(y=>y.department_id===x.id)}));
 root.innerHTML='<label for="branding-department">Department</label><select id="branding-department">'+departments.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' ('+esc(x.code)+')</option>').join('')+'</select><div id="branding-editor"></div>';
 const picker=root.querySelector('select'),editor=root.querySelector('#branding-editor');let busy=false,previewUrl=null;
 function draw(){
 if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null}
 const dept=departments.find(x=>x.id===picker.value);if(!dept)return;
 editor.innerHTML='<form class="card branding-editor"><h2>'+esc(dept.name)+'</h2><img class="branding-preview" src="'+esc(sealFor(dept))+'" alt="Current department logo"><label>Upload logo (PNG, WEBP or JPEG, maximum 2 MB)<input name="logo" type="file" accept="image/png,image/webp,image/jpeg"></label><label>Colour theme<select name="theme"><option value="default">LDLE · Navy and gold</option><option value="lhp">LHP · Black and tan</option><option value="vcpd">VCPD · White and blue</option><option value="lcso">LCSO · Forest green and gold</option></select></label><div class="directory-actions"><button class="gold" type="submit">Save branding</button><button type="button" id="branding-reset">Restore default logo</button></div><p role="status"></p></form>';
 const form=editor.querySelector('form'),status=form.querySelector('[role=status]'),file=form.elements.logo;form.elements.theme.value=themeFor(dept);
 file.onchange=()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;const f=file.files[0];if(f&&['image/png','image/webp','image/jpeg'].includes(f.type)&&f.size<=2097152){previewUrl=URL.createObjectURL(f);form.querySelector('img').src=previewUrl;status.textContent='Preview only — save to apply.'}else{form.querySelector('img').src=sealFor(dept);if(f)status.textContent='Choose a PNG, WEBP or JPEG under 2 MB.'}};
 async function save(reset=false){
 if(busy)return;busy=true;picker.disabled=true;form.querySelectorAll('button,input,select').forEach(x=>x.disabled=true);let newPath=null,committed=false;
 try{
 const oldPath=dept.branding?.logo_path||null;let path=reset?null:oldPath;const f=file.files[0];
 if(f&&!reset){const ext={'image/png':'png','image/webp':'webp','image/jpeg':'jpg'}[f.type];if(!ext||f.size>2097152||!f.size)throw Error('Choose a valid image under 2 MB.');const bitmap=await createImageBitmap(f);const valid=bitmap.width<=4096&&bitmap.height<=4096;bitmap.close();if(!valid)throw Error('Maximum dimensions are 4096 × 4096.');newPath=dept.id+'/'+crypto.randomUUID()+'.'+ext;const upload=await client.storage.from('department-logos').upload(newPath,f,{contentType:f.type,upsert:false,cacheControl:'31536000'});if(upload.error)throw upload.error;path=newPath}
 const saved=await client.from('department_branding').upsert({department_id:dept.id,theme:form.elements.theme.value,logo_path:path},{onConflict:'department_id'}).select().single();if(saved.error)throw saved.error;committed=true;dept.branding=saved.data;
 if(oldPath&&oldPath!==path)await client.storage.from('department-logos').remove([oldPath]);
 if(isCurrent())onSaved();
 }catch(e){if(newPath&&!committed)await client.storage.from('department-logos').remove([newPath]);if(isCurrent())status.textContent=e.message||'Unable to save branding.'}finally{busy=false;picker.disabled=false;form.querySelectorAll('button,input,select').forEach(x=>x.disabled=false)}
 }
 form.onsubmit=e=>{e.preventDefault();save()};form.querySelector('#branding-reset').onclick=()=>save(true);
 }
 picker.onchange=draw;const current=departments.find(x=>x.code==='VCPD');if(current)picker.value=current.id;draw();
}
