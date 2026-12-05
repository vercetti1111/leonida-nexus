export async function directoryPage({app,client,membership,department,esc,isCurrent}){
 app.innerHTML='<div class="eyebrow">'+esc(department.name)+' · INTERNAL CONTACTS</div><h1>Personnel Directory</h1><p>Find approved colleagues and their in-character contact details.</p><div id="directory-content">Loading directory…</div>';
 const root=app.querySelector('#directory-content');
 const {data,error}=await client.from('personnel_directory').select('membership_id,character_name,callsign,rank_name,email_address,phone_number').eq('department_id',department.id).eq('active',true).order('character_name');
 if(!isCurrent())return;
 if(error){root.textContent=error.message;return}
 let rows=data||[],mine=rows.find(x=>x.membership_id===membership.id);
 root.innerHTML='<div class="grid directory-stats"><div class="card"><span class="tag">ACTIVE PERSONNEL</span><h2>'+rows.length+'</h2></div><div class="card"><span class="tag">PHONE NUMBERS REGISTERED</span><h2 id="directory-phone-count">'+rows.filter(x=>x.phone_number).length+'</h2></div></div><section class="card directory-profile"><h2>My contact details</h2><p>'+esc(membership.callsign+' · '+membership.rank_name+' '+membership.character_name)+'</p><p>Departmental email: <strong>'+esc(mine?.email_address||'Unavailable')+'</strong></p><form id="directory-phone-form"><label for="directory-phone">In-game phone number</label><div class="directory-actions"><input id="directory-phone" name="phone" type="tel" autocomplete="off" maxlength="32" placeholder="Enter or paste your in-game number" value="'+esc(mine?.phone_number||'')+'"><button class="gold" type="submit">Save number</button><button type="button" id="directory-remove">Remove</button></div><p class="directory-hint">Only enter your roleplay character’s phone number, not your real phone number. This information is visible to approved colleagues in your department.</p><p id="directory-message" role="status"></p></form></section><section class="card directory-list"><h2>Department personnel</h2><div class="directory-actions"><input id="directory-search" type="search" placeholder="Search names, callsigns, ranks, emails or phone numbers" aria-label="Search personnel"><select id="directory-rank" aria-label="Filter by rank"><option value="">All ranks</option>'+[...new Set(rows.map(x=>x.rank_name))].sort().map(rank=>'<option value="'+esc(rank)+'">'+esc(rank)+'</option>').join('')+'</select><button type="button" id="directory-refresh">Refresh</button></div><div id="directory-results"></div></section>';
 const msg=root.querySelector('#directory-message'),form=root.querySelector('#directory-phone-form');
 const tell=t=>{if(isCurrent())msg.textContent=t};
 function draw(){
 const q=root.querySelector('#directory-search').value.trim().toLowerCase(),rank=root.querySelector('#directory-rank').value;
 const list=rows.filter(x=>(!rank||rank===x.rank_name)&&[x.character_name,x.callsign,x.rank_name,x.email_address,x.phone_number||''].join(' ').toLowerCase().includes(q));
 const dest=root.querySelector('#directory-results');
 dest.innerHTML=list.length?'<div class="report-table-scroll"><table class="report-table directory-table"><thead><tr><th>Callsign</th><th>Officer</th><th>Rank</th><th>Department email</th><th>In-game phone</th></tr></thead><tbody>'+list.map((x,i)=>'<tr><td>'+esc(x.callsign)+'</td><td>'+esc(x.character_name)+(x.membership_id===membership.id?' <span class="tag">YOU</span>':'')+'</td><td>'+esc(x.rank_name)+'</td><td>'+esc(x.email_address)+'<div class="directory-copy"><button type="button" data-copy-email="'+i+'">Copy email</button></div></td><td>'+ (x.phone_number?esc(x.phone_number)+'<div class="directory-copy"><button type="button" data-copy-phone="'+i+'">Copy number</button></div>':'<span class="directory-hint">Not registered</span>')+'</td></tr>').join('')+'</tbody></table></div>':'<p>No matching personnel.</p>';
 const copy=async(v,b)=>{try{await navigator.clipboard.writeText(v);b.textContent='Copied'}catch{tell('Clipboard access unavailable. Select and copy the displayed text.')}};
 dest.querySelectorAll('[data-copy-email]').forEach(b=>b.onclick=()=>copy(list[Number(b.dataset.copyEmail)].email_address,b));
 dest.querySelectorAll('[data-copy-phone]').forEach(b=>b.onclick=()=>copy(list[Number(b.dataset.copyPhone)].phone_number,b));
 }
 async function save(phone){
 if(!mine){tell('Your directory record is unavailable. Contact administration.');return}
 if(phone&&(!/^[0-9+() .-]{3,32}$/.test(phone)||phone.replace(/\D/g,'').length<3||phone.replace(/\D/g,'').length>20)){tell('Enter a valid in-game phone number (3–20 digits).');return}
 const controls=form.querySelectorAll('button');controls.forEach(b=>b.disabled=true);
 try{const {data,error}=await client.from('personnel_directory').update({phone_number:phone||null}).eq('membership_id',membership.id).select('membership_id,phone_number').single();
 if(error)throw error;if(!isCurrent())return;
 mine.phone_number=data.phone_number;form.elements.phone.value=data.phone_number||'';root.querySelector('#directory-phone-count').textContent=rows.filter(x=>x.phone_number).length;draw();tell(phone?'Your in-game phone number has been saved.':'Your phone number has been removed.');
 }catch(e){tell(e.message||'Unable to save number.')}finally{controls.forEach(b=>b.disabled=false)}
 }
 form.onsubmit=e=>{e.preventDefault();save(form.elements.phone.value.trim())};
 root.querySelector('#directory-remove').onclick=()=>save(null);
 root.querySelector('#directory-search').oninput=draw;root.querySelector('#directory-rank').onchange=draw;
 root.querySelector('#directory-refresh').onclick=()=>directoryPage({app,client,membership,department,esc,isCurrent});
 draw();
}
