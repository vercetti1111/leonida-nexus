export async function reportsPage({app,client,session,esc,isCurrent,departmentId}){
app.innerHTML='<div class="eyebrow">DEPARTMENT OPERATIONS</div><h1>Reports Desk</h1><p>Submit completed in-game MDT reports for supervisory review.</p>';
if(!session){app.innerHTML+='<div class="notice">Sign in with Discord to access your reports.</div>';return}
const {data:members,error}=await client.from('memberships').select('id,department_id,character_name,callsign,rank_name,departments(code,name)').eq('user_id',session.user.id).eq('active',true).eq('department_id',departmentId);
if(!isCurrent())return;
if(error||!members?.length){app.innerHTML+='<div class="notice">'+esc(error?.message||'An active personnel membership is required.')+'</div>';return}
const m=members[0];
app.innerHTML+='<p>'+esc(m.callsign+' · '+m.rank_name+' '+m.character_name+' · '+m.departments?.name)+'</p><p id="report-notice" role="status"></p><section id="report-desk">Loading reports…</section>';
const root=app.querySelector('#report-desk'),notice=app.querySelector('#report-notice');let mode='mine',filter='all',search='';
const tell=s=>{if(isCurrent())notice.textContent=s};
const labels={pending:'Pending review',approved:'Approved',returned:'Returned for corrections'};
const fmt=s=>new Date(s).toLocaleString('en-GB');
async function load(){
const [types,ranks,reports]=await Promise.all([client.from('report_types').select('id,name,active').eq('department_id',m.department_id).order('name'),client.from('report_review_ranks').select('rank_name').eq('department_id',m.department_id),client.from('report_submissions').select('*').eq('department_id',m.department_id).order('updated_at',{ascending:false}).limit(500)]);
if(!isCurrent())return;
const fail=[types,ranks,reports].find(x=>x.error);if(fail){tell(fail.error.message);return}
const supervisor=ranks.data.some(x=>x.rank_name===m.rank_name),all=reports.data,own=all.filter(x=>x.officer_id===m.id),queue=all.filter(x=>x.officer_id!==m.id);
const typeName=id=>types.data.find(x=>x.id===id)?.name||'Unknown category';
if(!supervisor)mode='mine';
root.innerHTML='<div class="grid">'+['pending','approved','returned'].map(s=>'<div class="card"><span class="tag">'+esc(labels[s])+'</span><h2>'+ (mode==='mine'?own:queue).filter(x=>x.status===s).length+'</h2></div>').join('')+'</div><div class="card report-form"><h2>Submit an MDT report</h2><form id="submit-report"><label>MDT report number<input name="number" required maxlength="80" placeholder="e.g. 2026-00142"></label><label>Report type<select name="type" required><option value="">Select report type</option>'+types.data.filter(t=>t.active).map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join('')+'</select></label><label>Notes for supervisor (optional)<textarea name="notes" maxlength="2000" rows="3" placeholder="Additional context or corrections"></textarea></label><button class="gold" type="submit">Submit for review</button></form></div><div class="card report-list"><div class="report-controls"><button data-mode="mine" '+(mode==='mine'?'aria-current="page"':'')+'>My reports</button>'+(supervisor?'<button data-mode="queue" '+(mode==='queue'?'aria-current="page"':'')+'>Supervisor review queue</button>':'')+'<button id="refresh-reports">Refresh</button></div><div class="report-controls"><input id="report-search" placeholder="Search report number, type or officer" value="'+esc(search)+'"><select id="report-filter">'+['all','pending','approved','returned'].map(s=>'<option value="'+s+'" '+(filter===s?'selected':'')+'>'+esc(labels[s]||'All statuses')+'</option>').join('')+'</select></div><div id="report-results"></div></div>';
function draw(){
const rows=(mode==='mine'?own:queue).filter(x=>(filter==='all'||x.status===filter)&&(x.report_number+' '+typeName(x.report_type_id)+' '+x.officer_name+' '+x.officer_callsign).toLowerCase().includes(search.toLowerCase()));
const dest=root.querySelector('#report-results');
dest.innerHTML=rows.length?'<div class="report-table-scroll"><table class="report-table"><thead><tr><th>MDT number</th><th>Report type</th><th>Officer</th><th>Submitted</th><th>Status</th><th>Action</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.report_number)+'</td><td>'+esc(typeName(x.report_type_id))+'</td><td>'+esc(x.officer_callsign+' · '+x.officer_name)+'</td><td>'+esc(fmt(x.created_at))+'</td><td><span class="report-status '+x.status+'">'+esc(labels[x.status])+'</span></td><td><button data-open="'+esc(x.id)+'">View</button></td></tr>').join('')+'</tbody></table></div>':'<p>No reports match your selection.</p>';
dest.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>open(rows.find(x=>x.id===b.dataset.open)));
}
async function open(x){
const old=root.querySelector('#report-detail');if(old)old.remove();
const el=document.createElement('article');el.id='report-detail';el.className='card report-detail';
el.innerHTML='<h2>MDT '+esc(x.report_number)+'</h2><p>'+esc(typeName(x.report_type_id))+' · '+esc(x.officer_rank+' '+x.officer_name)+' · '+esc(labels[x.status])+'</p><p><strong>Officer notes</strong></p><p class="report-notes">'+esc(x.notes||'None')+'</p>'+(x.reviewed_at?'<p>Last reviewed by '+esc(x.reviewer_name)+' · '+esc(fmt(x.reviewed_at))+'</p><p class="report-notes">'+esc(x.review_note||'No review notes')+'</p>':'')+'<div id="report-history">Loading history…</div>';
const review=supervisor&&x.officer_id!==m.id&&x.status==='pending',resubmit=x.officer_id===m.id&&x.status==='returned';
if(review||resubmit)el.innerHTML+='<form class="report-action"><label>'+ (review?'Review notes (required when returning)':'Updated officer notes')+'<textarea name="notes" rows="4" maxlength="2000">'+esc(resubmit?x.notes:'')+'</textarea></label>'+(review?'<button type="submit" value="approved" class="gold">Approve</button> <button type="submit" value="returned">Return for corrections</button>':'<button type="submit" value="pending" class="gold">Resubmit for review</button>')+'</form>';
root.append(el);el.scrollIntoView({behavior:'smooth',block:'nearest'});
const form=el.querySelector('form');if(form)form.onsubmit=async e=>{e.preventDefault();const status=e.submitter.value,note=form.elements.notes.value.trim();if(status==='returned'&&!note){tell('Enter a correction reason.');return}form.querySelectorAll('button').forEach(b=>b.disabled=true);const result=await client.from('report_submissions').update(review?{status,review_note:note}:{status,notes:note}).eq('id',x.id).eq('status',x.status).select('id').single();if(result.error){tell(result.error.message);form.querySelectorAll('button').forEach(b=>b.disabled=false);return}tell('Report updated.');await load()};
const history=await client.from('report_events').select('actor_name,action,note,created_at').eq('report_id',x.id).order('created_at');if(!isCurrent()||!root.contains(el))return;el.querySelector('#report-history').innerHTML='<h3>Review history</h3>'+(history.error?esc(history.error.message):history.data.map(h=>'<p>'+esc(fmt(h.created_at)+' · '+h.actor_name+' · '+h.action)+(h.note?'<br>'+esc(h.note):'')+'</p>').join(''));
}
root.querySelector('#submit-report').onsubmit=async e=>{e.preventDefault();const form=e.target,b=form.querySelector('button');b.disabled=true;const result=await client.from('report_submissions').insert({department_id:m.department_id,officer_id:m.id,report_type_id:form.elements.type.value,report_number:form.elements.number.value.trim(),notes:form.elements.notes.value.trim()});if(result.error){tell(result.error.code==='23505'?'This report number and type has already been submitted.':result.error.message);b.disabled=false;return}tell('Report submitted for supervisory review.');mode='mine';filter='all';search='';await load()};
root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;filter='all';load()});
root.querySelector('#refresh-reports').onclick=load;root.querySelector('#report-search').oninput=e=>{search=e.target.value;draw()};root.querySelector('#report-filter').onchange=e=>{filter=e.target.value;draw()};draw();
}
await load();
}
