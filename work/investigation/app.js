(() => {
'use strict';
const $=id=>document.getElementById(id);
const root=$('root');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sources={
  tickets:['Support ticket','ticket'],work_orders:['Work orders','order'],bom:['Bill of materials','ledger'],
  inventory:['Inventory','box'],movements:['Stock ledger','transfer'],reservations:['Reservations','file'],
  activity:['Activity log','clock'],sql:['SQL workspace','db']
};
const labels={id:'Order',sku:'SKU',uom:'Unit',change_qty:'Qty change',per_unit:'Per unit',event_id:'Event ID'};
const label=s=>labels[s]||s[0].toUpperCase()+s.slice(1).replaceAll('_',' ');
const storageKey='airframe.level2.SUP-117.v1';
let page='tickets', db, bytes, ticket, flow, worker, timeout, storage, filter='', saved=true;
const draft={notes:'',reply:'',query:''};
try{
  storage=localStorage;
  const stored=JSON.parse(storage.getItem(storageKey)||'{}');
  for(const k in draft) if(typeof stored[k]==='string') draft[k]=stored[k];
}catch{saved=false;storage=null;}
function save(){
  try{storage.setItem(storageKey,JSON.stringify(draft));saved=true;}catch{saved=false;}
  if($('saved')) $('saved').textContent=saved?'Saved locally':'Session only';
}
const button=(action,title,symbol,style='')=>`<button class="btn ${style}" data-act="${action}">${icon(symbol,17)}${title}</button>`;
function ticketView(){
  const closed=ticket.status==='Closed';
  const ready=flow.ready();
  const next=closed?button('resolution','View resolution','file'):
             ready?button('resolution','Write reply','arrow','primary'):button('records','Investigate','arrow','primary');
  return `<div class="pagehead"><div class="title"><h1>${ticket.id}</h1><span class="badge ${closed?'green':'blue'}"><i></i>${ticket.status}</span></div>${next}</div>
    <section class="card pad issue">
      <div class="title"><h2>${ticket.subject}</h2><span class="badge red">${ticket.priority} priority</span></div>
      <div class="byline">${ticket.reporter} · ${ticket.role}<span>${ticket.opened}</span></div>
      <p>${ticket.body}</p>
      <div class="meta"><div><small>Work order</small><strong>${ticket.work_order}</strong></div><div><small>Department</small><strong>Production</strong></div><div><small>Assigned to</small><strong>Alex Morgan</strong></div></div>
    </section>
    ${closed?'':`<section class="card pad workspace-note">
        <div class="sectionhead compact"><label for="notes">Private notes</label><small id="saved">${saved?'Saved locally':'Session only'}</small></div>
        <textarea id="notes" rows="5" placeholder="Record what you find…">${esc(draft.notes)}</textarea>
      </section>`}`;
}
function resolutionView(){
  const closed=ticket.status==='Closed',ready=flow.ready(),log=flow.history();
  return `<div class="pagehead"><div class="title"><h1>${ticket.id} · ${closed?'Closed':'Resolution'}</h1></div>${button('export','Save as text','receive')}</div>
    <section class="card pad">
      <div class="sectionhead compact"><h2>${ticket.work_order} · Material availability</h2>
        <span class="badge ${ready?'green':'amber'}">${icon(ready?'ok':'clock',15)}${ready?'Materials available':'Availability check failed'}</span></div>
      <div class="case-status">
        <span>${ready?'Production can retry the order release.':'Resolve the shortage before closing this ticket.'}</span>
        ${button('check','Check availability','ok')}
      </div>
      ${closed?`<div class="closed-case">
        <small>Closed by Alex Morgan · ${esc(new Date(ticket.closed_at).toLocaleString())}</small>
        <h3>Reply to ${ticket.reporter}</h3><p>${esc(ticket.resolution)}</p>
        ${draft.notes?`<h3>Private notes</h3><p>${esc(draft.notes)}</p>`:''}</div>`:
        `<div class="write-reply">
          <label for="reply">Draft reply to ${ticket.reporter}</label><textarea id="reply" rows="6" placeholder="Write your response…">${esc(draft.reply)}</textarea>
        </div>`}
      <div class="sectionhead compact">
        <small>${closed?'Closed in the lab. No message was sent.':'Your reply stays in this lab.'}</small>
        ${closed?'':`<button class="btn primary" data-act="close-ticket" ${ready?'':'disabled'}>${icon('ok',17)}Close ticket</button>`}
      </div>
    </section>
    ${log.length?`<section class="card pad"><div class="sectionhead compact"><h2>Case activity</h2>${button('activity','Activity log','clock')}</div>
      ${log.map(r=>`<div class="log-entry"><small>${esc(r.recorded)} · ${esc(r.work_order)} · ${esc(r.operator)}</small><p>${esc(r.event)}</p></div>`).join('')}</section>`:''}`;
}
function reservationTable(list){
  const cols=['Reference','Work order','Order status','Material','Qty','Reservation','Action'];
  const cell=(at,value)=>`<td data-label="${cols[at]}">${value}</td>`;
  return `<div class="scroll"><table class="reservations"><thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${list.map(r=>{
      const eligible=r.state==='Active' && r.order_status==='Cancelled';
      const state=r.state==='Active'?'blue':'neutral';
      return `<tr>
        ${cell(0,`<strong>${esc(r.ref)}</strong><small>${esc(r.location)}</small>`)}
        ${cell(1,`<strong>${esc(r.work_order)}</strong>`)}
        ${cell(2,`<span class="badge ${r.order_status==='Cancelled'?'amber':'neutral'}">${esc(r.order_status)}</span>`)}
        ${cell(3,`${esc(r.material)}<small>${esc(r.sku)}</small>`)}
        ${cell(4,`${r.qty} ${esc(r.uom)}`)}
        ${cell(5,`<span class="badge ${state}">${esc(r.state)}</span>`)}
        ${cell(6,eligible?`<button class="btn small primary" data-act="release" data-ref="${esc(r.ref)}">Release reservation</button>`:
            r.released_at?`<span class="done">${icon('check',16)}Released</span>`:'<span class="dash">—</span>')}
      </tr>`;
    }).join('')||'<tr><td class="empty" colspan="7">No matching records</td></tr>'}</tbody>
  </table></div>`;
}
function modal(title,body,confirm='',cancel='Cancel'){
  const dialog=$('dialog');
  dialog.innerHTML=`<div class="modalhead"><h2 id="dialog-title">${title}</h2>
    <button class="bare" data-act="close" aria-label="Dismiss">${icon('close')}</button></div>
    <div class="modalbody">${body}<p id="case-error" role="alert"></p></div>
    <div class="modalfoot">${button('close',cancel,'back')}${confirm}</div>`;
  if(!dialog.open)dialog.showModal();
}
function releaseDialog(ref){
  const r=flow.preview(ref);
  modal('Release reservation?',`<div class="preview"><strong>${esc(r.ref)} · ${esc(r.work_order)}</strong><span class="badge amber">${esc(r.order_status)}</span></div>
    <p class="case-description">Release ${r.qty} ${esc(r.uom)} of ${esc(r.material.toLowerCase())} (${esc(r.sku)}) on ${esc(r.location)}. This closes the reservation and records the change in the activity log.</p>
    <div class="balance"><div><small>On hand</small><strong>${r.on_hand} unchanged</strong></div><div><small>Available</small><strong>${r.free} → ${r.free+r.qty}</strong></div></div>`,
    `<button class="btn primary" data-act="confirm-release" data-ref="${esc(r.ref)}">${icon('check',17)}Confirm release</button>`);
}
function checkDialog(){
  const rows=flow.checks();
  modal(`Availability · ${ticket.work_order}`,`<div class="check-list">
    ${rows.map(r=>`<div><div><strong>${esc(r.material)}</strong><small>${r.available} available · ${r.required} required (${r.uom})</small></div>
      <span class="badge ${r.shortage?'amber':'green'}">${r.shortage?'Short '+r.shortage:'Ready'}</span></div>`).join('')}
    </div><p class="case-description">${flow.ready()?'All materials are available. Production can retry the work order release.':'The order still has a material shortage.'}</p>`,page==='resolution'?'':button('resolution','Review resolution','ticket','primary'),'Back');
}
function closeDialog(){
  if(!flow.ready())return checkDialog();
  if(!draft.reply.trim()){
    $('reply').focus();
    $('reply').setCustomValidity('Write your response before closing the ticket.');
    $('reply').reportValidity();
    return;
  }
  modal(`Close ${ticket.id}?`,`<p>All ${flow.checks().length} materials are available for ${ticket.work_order}. This saves your reply in the lab. No message will be sent.</p>
    <div class="closed-case"><h3>Reply to ${ticket.reporter}</h3><p>${esc(draft.reply.trim())}</p></div>`,
    button('confirm-close','Confirm closure','ok','primary'));
}
function post(action){
  action();
  bytes=db.export();
  ticket=flow.current();
  $('dialog').close();
  render();
  window.scrollTo(0,0);
}
function drawTable(cols,rows,raw=false){
  return `<div class="scroll"><table><thead><tr>${cols.map(c=>`<th>${esc(raw?c:label(c))}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(row=>`<tr>${row.map(v=>`<td>${v===null?'<i>NULL</i>':esc(v)}</td>`).join('')}</tr>`).join('')||`<tr><td class="empty" colspan="${cols.length}">No matching records</td></tr>`}
    </tbody></table></div>`;
}
function dataView(){
  const action=page==='reservations'?flow.history().find(row=>row.event.startsWith('Released ')):null;
  return `<div class="record-head"><h1>Plant records</h1>
      <label>View <select id="record-type" aria-label="Record type">${recordTypes.map(id=>`<option value="${id}" ${page===id?'selected':''}>${sources[id][0]}</option>`).join('')}</select></label></div>
    ${action?`<section class="card pad case-status outcome"><div><strong>${esc(action.event)}</strong>
      <small>${esc(action.work_order)} · ${esc(action.operator)} · ${esc(action.recorded)}</small></div>
      ${button('check','Check availability','ok','primary')}</section>`:''}
    <section class="card"><div class="sectionhead record-search">
      <input id="search" type="search" placeholder="Search records" aria-label="Search records" value="${esc(filter)}">
      <small id="count"></small></div><div id="grid"></div></section>`;
}
function records(){
  if(page==='reservations'){
    const list=flow.reservations();
    const shown=list.filter(r=>Object.values(r).join(' ').toLowerCase().includes(filter.trim().toLowerCase()));
    $('count').textContent=shown.length+' of '+list.length+' records';
    $('grid').innerHTML=reservationTable(shown);
    return;
  }
  const orderBy={inventory:'location,sku',activity:'event_id DESC',movements:'ref DESC',reservations:'ref',work_orders:'id',bom:'sku'};
  const data=db.exec(`SELECT * FROM ${page} ORDER BY ${orderBy[page]}`)[0];
  const rows=data.values.filter(row=>row.join(' ').toLowerCase().includes(filter.trim().toLowerCase()));
  $('count').textContent=rows.length+' of '+data.values.length+' records';
  $('grid').innerHTML=drawTable(data.columns,rows);
}
function sqlView(){
  const schema=[...Object.keys(sources).filter(k=>k!=='sql'),'reservation_details','material_availability'].map(k=>{
    const cols=db.exec(`PRAGMA table_info(${k})`)[0].values.map(r=>r[1]);
    return `<p><b>${k}</b> &nbsp;${cols.join(', ')}</p>`;
  }).join('');
  return `<div class="pagehead"><h1>SQL workspace</h1><div class="actions">${button('tickets',ticket.id,'ticket')}${button('run','Run query','play','primary')}</div></div>
    <section class="card"><div class="sectionhead"><h2>Query editor</h2><small>Read-only SQLite</small></div>
    <textarea id="query" aria-label="SQL query" placeholder="Write a SELECT or WITH statement…" autocapitalize="off" spellcheck="false">${esc(draft.query)}</textarea>
    <div class="sqlfoot">Ctrl + Enter to run · Up to 200 rows</div></section>
    <section id="results" class="card" hidden aria-live="polite"></section>
    <details class="card pad" open><summary>Tables and columns</summary>${schema}</details>`;
}
function stop(){
  clearTimeout(timeout);
  if(worker) worker.terminate();
  worker=null;
}
function run(){
  stop();
  const output=$('results');
  output.hidden=false;
  const end=message=>{stop();output.innerHTML=message;};
  const error=message=>end(`<div class="pad">${esc(message)}</div>`);
  if(!draft.query.trim())return error('Enter a query first.');
  output.innerHTML='<div class="pad">Running…</div>';
  const program=`${$('engine').textContent}\n${querySnapshot.toString()}\n
    self.onmessage=async({data})=>{
      try{const SQL=await initSqlJs({useOldExtensionFunctions:false});
        self.postMessage(querySnapshot(SQL,data.bytes,data.query));
      }catch(e){self.postMessage({error:e.message});}
    };`;
  try{
    const url=URL.createObjectURL(new Blob([program],{type:'text/javascript'}));
    worker=new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage=({data})=>data.error?error(data.error):end(`<div class="sectionhead"><h2>Results</h2><small>${data.truncated?'First 200':data.rows.length} rows</small></div>`+drawTable(data.columns,data.rows,true));
    worker.onerror=()=>error('SQL worker unavailable. You can still browse the records.');
    worker.postMessage({bytes,query:draft.query});
    timeout=setTimeout(()=>error('Query stopped after five seconds.'),5000);
  }catch(e){error(e.message);}
}
const recordTypes=['work_orders','bom','inventory','movements','reservations','activity'];
const filters={};
let currentRecord='work_orders';
const tabs=[['tickets','Ticket','ticket'],['records','Records','ledger'],['sql','SQL','db'],['resolution','Resolution','ok']];
function render(){
  stop();
  const active=recordTypes.includes(page)?'records':page;
  const tools=`<span class="lab-state">${icon(saved?'check':'alert',15)}${saved?'Local lab':'Session only'}</span>`;
  root.innerHTML=`${labHeader('investigation',tabs,active,tools)}
    <main>${!saved?'<div class="callout amber">Browser storage unavailable. Save your case as text before leaving.</div>':''}${page==='tickets'?ticketView():page==='resolution'?resolutionView():page==='sql'?sqlView():dataView()}</main>`;
  if($('grid')) records();
}
function exportText(){
  const text=[ticket.id+'  |  '+ticket.work_order+'  |  '+ticket.subject,ticket.status,ticket.body,
    'PRIVATE NOTES',draft.notes,ticket.closed_at?'RESOLUTION':'DRAFT REPLY',ticket.resolution??draft.reply,
    'ACTIVITY',...flow.history().map(r=>[r.recorded,r.operator,r.work_order,r.event].join(' · ')),
    'SQL',draft.query].join('\n\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  link.download=ticket.id+'-investigation.txt';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
}
document.addEventListener('input',e=>{
  const id=e.target.id;
  if(id==='reply')e.target.setCustomValidity('');
  if(id==='search'){filter=e.target.value; records();}
  else if(Object.hasOwn(draft,id)){draft[id]=e.target.value;save();}
});
document.addEventListener('keydown',e=>{
  if(e.target.id==='query'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();run();}
});
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-act]');
  const act=target?.dataset.act;
  if(!act)return;
  try{
    if(act==='release')return releaseDialog(target.dataset.ref);
    if(act==='confirm-release')return post(()=>flow.release(target.dataset.ref));
    if(act==='check')return checkDialog();
    if(act==='close-ticket')return closeDialog();
    if(act==='confirm-close')return post(()=>flow.close(draft.reply));
  }catch(error){
    if($('dialog').open && $('case-error'))$('case-error').textContent=error.message;
    else modal('Action unavailable','<p>'+esc(error.message)+'</p>','','Back');
    return;
  }
  if(act==='records')return go(currentRecord);
  if(act==='close')return $('dialog').close();
  if(act==='run')return run();
  if(act==='export')return exportText();
  if(Object.hasOwn(sources,act)||act==='resolution')go(act);
});
function go(id){
  if($('dialog').open)$('dialog').close();
  if(recordTypes.includes(page))filters[page]=filter;
  if(recordTypes.includes(id))currentRecord=id;
  page=id;filter=filters[page]||'';render();window.scrollTo(0,0);
}
document.addEventListener('change',e=>{
  if(e.target.id==='record-type'&&recordTypes.includes(e.target.value))go(e.target.value);
});
async function start(){
  const SQL=await initSqlJs({useOldExtensionFunctions:false});
  db=new SQL.Database();
  db.run(SCHEMA);
  flow=caseWorkflow(db,storage,storageKey);
  bytes=db.export();
  ticket=flow.current();
  render();
}
start().catch(e=>{root.textContent='Unable to open the lab. '+e.message;});
})();
