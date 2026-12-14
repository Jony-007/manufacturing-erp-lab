(() => {
'use strict';


const $ = id => document.getElementById(id);
const root = $('root'), dialog = $('dialog');
const key = 'airframe.WO-1042.v1';
let SQL, lab, saved = null, temporary = false, page = 'order', filter = 'all', ledgerFilter = 'all';
let timer, worker, jobTimer, draft = '', reply = null, sqlText = Object.values(queries)[0], queryName = Object.keys(queries)[0];
const escape = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const qty = (row, n) => `${n}${row.unit === 'L' ? ' L' : ''}`;
const when = iso => new Date(iso).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const day = iso => new Date(iso+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const btn = (action,label,symbol='',style='',attr='') => `<button type="button" class="btn ${style}" data-act="${action}" ${attr}>${symbol?icon(symbol,17):''}${label}</button>`;
const badge = (label,tone,symbol) => `<span class="badge ${tone}">${symbol?icon(symbol,14):'<i></i>'}${label}</span>`;
const orderBadge = () => {
  const status = lab.order().status;
  return badge(status, lab.verified()?'green':status==='On hold'?'red':'amber');
};
const ticketBadge = () => lab.ticket().resolved_at ? badge('Resolved','green') : badge('Open','blue');
const partName = r => `<div class="material">${part(r.icon)}<div><strong>${r.material}</strong><small>${r.sku}</small></div></div>`;
const reportId = r => `${r.kind==='Opening'?'OB':r.kind==='Transfer'?'TR':'GR'}-${String(r.id).padStart(4,'0')}`;
const statusBadge = r => r.shortage ? badge(`Short ${r.shortage}`,'red','alert') :
  r.to_transfer ? badge('Transfer needed','amber','transfer') : badge('Ready','green','ok');
const ticketBtn = () => btn('tickets','View ticket '+icon('arrow',15),'','');
const queryBtn = () => btn('sql','View SQL','sql');
const verifyBtn = () => btn('verify',lab.verified()?'View verification':'Verify readiness','ok','primary');
const callout = (text,tone='blue',symbol='info') => `<div class="callout ${tone}">${icon(symbol,18)}<div>${text}</div></div>`;

function encode(bytes) {
  let raw='';
  for(let i=0;i<bytes.length;i+=16384) raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(raw);
}
const decode = raw => Uint8Array.from(atob(raw), c=>c.charCodeAt(0));
function persist() {
  if (temporary) return;
  try { 
    const latest = encode(lab.snapshot());
    localStorage.setItem(key,latest);
    saved=latest;
  } catch { temporary = true; }
}
function commit(action) {
  if (!temporary) {
    try {
      if (localStorage.getItem(key) !== saved) {
        showModal('Another tab changed the lab',
          '<p>Reload the latest local data before posting this change. Copy any unsaved note first.</p>',
          btn('reload','Reload data','reset','primary'));
        return false;
      }
    } catch { temporary = true; }
  }
  try {
    action();
    persist();
    if (dialog.open) dialog.close();
    render();
    return true;
  } catch(e) {
    if (dialog.open) $('modal-error').textContent=e.message;
    else toast(e.message,'alert');
    return false;
  }
}
const pages = {
  order:['Work orders','order'], inventory:['Inventory','box'], ledger:['Stock ledger','ledger'],
  tickets:['Support tickets','ticket'], sql:['SQL workspace','db']
};
function layout() {
  const tabs=[['order','Work order','order'],['inventory','Stock','box'],['sql','SQL','db'],['tickets','Ticket','ticket']];
  const tools=`<button data-act="guide" aria-label="Lab guide" title="Lab guide">${icon('guide')}<span class="tooltext">Lab guide</span></button>
    <button data-act="export" aria-label="Export data" title="Export data">${icon('export')}</button>
    <button data-act="reset" aria-label="Reset lab" title="Reset lab">${icon('reset')}</button>`;
  const stock=page==='ledger'||page==='inventory';
  const switcher=stock?`<div class="subnav">${['inventory','ledger'].map(id=>`<button data-act="${id}" ${id===page?'aria-current="page"':''}>${pages[id][0]}</button>`).join('')}</div>`:'';
  return `${labHeader('support',tabs,stock?'inventory':page,tools)}
  <main id="main">${temporary?callout('Browser storage is unavailable. Export your results before closing this tab.','amber','alert'):''}
    ${switcher}${{order:orderPage,inventory:inventoryPage,ledger:ledgerPage,tickets:ticketPage,sql:sqlPage}[page]()}
  </main>`;
}
function render() {
  cancelJob();
  root.innerHTML=layout();
  document.title=labTitle('support',page==='order'?'WO-1042':pages[page][0]);
  if (page==='sql') runSQL();
}
function go(id) {
  if (dialog.open) dialog.close();
  document.body.classList.remove('menu-open');
  if (page!==id) {filter='all';ledgerFilter='all';}
  page=id;
  render();
  window.scrollTo(0,0);
}
function heading(title, actions='', badgeHtml='') {
  return `<div class="pagehead"><div class="title"><h1>${title}</h1>${badgeHtml}</div><div class="actions">${actions}</div></div>`;
}
function summary() {
  const w=lab.order(), rows=lab.materials(), count=rows.filter(r=>r.status==='Ready').length;
  const pct=100*count/rows.length;
  return `<section class="card summary">
    <div class="image">${diffuser()}</div>
    <div class="product">
      <div class="title"><h2>${w.product}</h2><span class="sku">${w.sku}</span></div>
      <dl class="specs">
        <div><dt>Quantity</dt><dd>${w.qty} units</dd></div>
        <div><dt>Production line</dt><dd>${w.line}</dd></div>
        <div><dt>Due date</dt><dd>${day(w.due_date)}</dd></div>
      </dl>
    </div>
    <div class="readiness">
      <div class="ring ${pct===100?'complete':''}"><svg viewBox="0 0 80 80"><circle r="35" cx="40" cy="40"/><circle class="value" r="35" cx="40" cy="40" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(-90 40 40)"/></svg><b>${pct}%</b></div>
      <div><strong>Material readiness</strong><small>${count} of ${rows.length} materials ready</small></div>
    </div></section>`;
}
function rowAction(r) {
  if(r.to_transfer) return btn('transfer','Transfer','transfer','small linkbtn',`data-sku="${r.sku}" aria-label="Transfer ${r.to_transfer} steel sheets"`);
  if(r.shortage) return btn('receive','Receive','receive','small linkbtn',`data-sku="${r.sku}" aria-label="Receive ${r.shortage} screws"`);
  return '<span class="dash">—</span>';
}
function filterControl(id, values, current) {
  return `<label class="select-wrap">${icon('filter',16)}<select id="${id}" aria-label="Filter ${id==='materials'?'materials':'ledger'}">${Object.entries(values).map(([k,v])=>`<option value="${k}" ${current===k?'selected':''}>${v}</option>`).join('')}</select>${icon('down',15)}</label>`;
}
function availability() {
  const rows=lab.materials(), issues=rows.filter(r=>r.status!=='Ready').length;
  const shown=rows.filter(r=>filter==='all'||(filter==='issues'?r.status!=='Ready':r.status==='Ready'));
  return `<section class="card materials">
    <div class="sectionhead"><h2>Material availability</h2>
      ${filterControl('materials',{all:'All materials',issues:`Issues (${issues})`,ready:`Ready (${4-issues})`},filter)}</div>
    <div class="scroll"><table class="stock"><thead><tr><th>Material</th><th>Required</th><th>On line</th><th>Reserve</th><th>Total stock</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>${shown.map(r=>`<tr>
      <td>${partName(r)}</td>
      <td data-col="Required">${qty(r,r.required)}</td>
      <td data-col="On line" class="${r.shortage?'negative':r.to_transfer?'warning':''}">${qty(r,r.on_line)}</td>
      <td data-col="Reserve">${qty(r,r.reserve)}</td>
      <td data-col="Total stock">${qty(r,r.total_stock)}</td>
      <td class="status">${statusBadge(r)}</td><td class="do">${rowAction(r)}</td>
      </tr>`).join('')||'<tr><td colspan="7" class="empty">No outstanding material issues. All four materials are ready.</td></tr>'}</tbody></table></div>
    </section>`;
}
function orderPage() {
  const t=lab.ticket(), complete=lab.verified();
  return `${heading('WO-1042',queryBtn()+verifyBtn(),orderBadge())}
    ${summary()}
    ${lab.order().status==='Awaiting verification'? callout('All materials are on Line 01. Select <b>Verify readiness</b> to clear the hold.','blue','ok'):''}
    ${availability()}
    <section class="card linked">
      <span class="ticket-icon">${icon('ticket',22)}</span>
      <div class="ticket-text"><div class="title"><strong>Support ticket</strong><button class="bare idlink" data-act="tickets">${t.id}</button>${ticketBadge()}</div>
      <p>${t.resolved_at?'Readiness confirmed and resolution recorded.':complete?'Production is ready. Record the resolution for Maya Chen.':`${t.subject} · ${t.reporter.split(' · ')[0]}`}</p></div>
      ${complete&&!t.resolved_at?btn('tickets','Resolve ticket','ticket','primary'):ticketBtn()}
    </section>`;
}
function inventoryPage() {
  const po=lab.purchase();
  return `${heading('Inventory',queryBtn()+btn('order','WO-1042','order','primary'))}
  <section class="card"><div class="sectionhead"><h2>Stock by location</h2><small>4 materials</small></div>
    <div class="scroll"><table><thead><tr><th>Material</th><th>Per diffuser</th><th>Line 01</th><th>Reserve</th><th>Total stock</th><th>Action</th></tr></thead>
    <tbody>${lab.materials().map(r=>`<tr><td>${partName(r)}</td><td>${qty(r,r.per_unit)}</td><td>${qty(r,r.on_line)}</td>
      <td>${qty(r,r.reserve)}</td><td>${qty(r,r.total_stock)}</td><td>${rowAction(r)}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="card"><div class="sectionhead"><h2>Purchase order</h2>${po.outstanding?badge('Open','blue'):badge('Received','green','ok')}</div>
    <div class="scroll"><table><thead><tr><th>Order</th><th>Supplier</th><th>Material</th><th>Ordered</th><th>Received</th><th>Outstanding</th></tr></thead>
    <tbody><tr><td>${po.id}</td><td>${po.supplier}</td><td>Screws</td><td>${po.qty}</td><td>${po.qty-po.outstanding}</td><td>${po.outstanding}</td></tr></tbody></table></div></section>
    ${callout('A transfer moves stock from reserve to Line 01. A purchase receipt adds new stock to Line 01 and reduces the open purchase quantity.')}`;
}
function ledgerPage() {
  const rows=lab.ledger().filter(r=>ledgerFilter==='all'||r.kind===ledgerFilter);
  return `${heading('Stock ledger',btn('export','Export data','export')+btn('order','WO-1042','order','primary'))}
    <section class="card"><div class="sectionhead"><h2>Stock movements</h2>
      ${filterControl('ledger',{all:'All movements',Opening:'Opening stock',Transfer:'Transfers',Receipt:'Receipts'},ledgerFilter)}</div>
    <div class="scroll"><table class="ledger"><thead><tr><th>Reference</th><th>Transaction</th><th>Material</th><th>Qty</th><th>From</th><th>To</th><th>Posted</th></tr></thead>
    <tbody>${rows.map(r=>`<tr><td>${reportId(r)}</td><td>${r.kind}<small>${r.po||r.work_order||''}</small></td><td>${r.material}</td><td>${qty(r,r.qty)}</td><td>${r.source}</td><td>${r.destination}</td><td>${when(r.posted_at)}</td></tr>`).join('')||'<tr><td colspan="7" class="empty">No matching movements yet.</td></tr>'}</tbody></table></div></section>
    ${callout('Opening entries establish on-hand stock. Each transfer records both the source and destination in a single entry.')}`;
}



function ticketPage() {
  const t=lab.ticket(), verified=lab.verified(), closed=!!t.resolved_at;
  const updates = [
    ...lab.ledger().filter(m=>m.kind!=='Opening').reverse().map(m=>({
      time:m.posted_at, symbol:m.kind==='Transfer'?'transfer':'receive',
      title:`${reportId(m)} · ${m.kind}`,text:`${m.qty} ${m.material.toLowerCase()} from ${m.source} to ${m.destination}${m.po?' · '+m.po:''}`
    })),
    ...lab.checks().map(c=>({time:c.checked_at,symbol:'ok',title:'Readiness check',text:`${c.ready_count} of ${c.total_count} ready · ${c.ready_count===c.total_count?'Production can proceed':'Order on hold'}`})),
    ...lab.notes().map(n=>({time:n.posted_at,symbol:'file',title:'Alex Morgan · Internal note',text:n.body}))
  ].sort((a,b)=>a.time.localeCompare(b.time));
  return `${heading(t.id,btn('order','WO-1042','order')+btn('export','Export case','export'),ticketBadge())}
    <section class="card pad issue">
      <h2>${t.subject}</h2><div class="byline">${t.reporter} <span>${when(t.opened_at)}</span></div>
      <p>${t.description}</p>
    </section>
    <div class="ticketgrid">
      <section class="card pad"><h2>Activity</h2><div class="feed">
      <article><div>${icon('ticket',17)}</div><div><strong>Ticket opened</strong><small>${when(t.opened_at)}</small><p>${t.id} linked to ${t.work_order}</p></div></article>
      ${updates.map(x=>`<article><div>${icon(x.symbol,17)}</div><div><strong>${x.title}</strong><small>${when(x.time)}</small><p>${escape(x.text)}</p></div></article>`).join('')}
      ${closed?`<article><div>${icon('ok',17)}</div><div><strong>Resolved by Alex Morgan</strong><small>${when(t.resolved_at)}</small></div></article>`:''}
      </div></section>
      <section class="card pad editor">
      ${closed?`<h2>Resolution</h2><p class="pre">${escape(t.resolution)}</p>${callout('Production can proceed. The support ticket is resolved.','green','ok')}${nextLevel('support')}`:
        `<h2>${verified?'Record resolution':'Support notes'}</h2>
        ${verified?callout('All materials passed verification. Review the suggested reply and save it to the ticket.','green','ok'):
          callout('Verify all four materials on the work order to enable resolution.')}
        <label for="note">${verified?'Resolution for Maya Chen':'Internal note'}</label>
        <textarea id="note" maxlength="2000" rows="${verified?10:5}" placeholder="Record your findings…">${escape(verified?(reply??lab.resolution()):draft)}</textarea>
        <div class="actions">${verified?btn('resolve','Resolve ticket','ok','primary'):btn('note','Add note','plus')+btn('order','Open work order','order','primary')}</div>`}
      </section>
    </div>`;
}
function sqlPage() {
  return `${heading('SQL workspace',btn('order','Work order','order')+btn('run','Run query','play','primary'))}
    <section class="card"><div class="sectionhead sqlhead"><label for="preset">Query</label>
      <select id="preset">${Object.keys(queries).map(title=>`<option ${title===queryName?'selected':''}>${title}</option>`).join('')}</select>
      ${btn('restore','Restore','reset','bare')}<span class="readonly">Read-only · SQLite</span></div>
      <textarea id="query" aria-label="SQL query" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off">${escape(sqlText)}</textarea>
      <div class="sqlfoot">Edit a SELECT or WITH statement. Press Ctrl + Enter to run it.</div></section>
    <section class="card" id="results" aria-live="polite"></section>
    <details class="card pad"><summary>Tables and views</summary>
      <p>Use <code>inventory</code> for balances by location and <code>reconciliation</code> for required quantities and gaps. <code>open_purchases</code> tracks receipts. <code>order_status</code> includes the latest verification.</p>
      <p>Tables include <code>work_orders</code>, <code>items</code>, <code>bom</code>, <code>movements</code>, <code>purchase_orders</code>, <code>tickets</code>, <code>notes</code> and <code>checks</code>. Select “Inspect schema” to see column definitions.</p></details>`;
}
function cancelJob() {
  if(worker) worker.terminate();
  worker=null;
  clearTimeout(jobTimer);
}
function runSQL() {
  const results=$('results');
  cancelJob();
  results.innerHTML='<div class="pad">Running query…</div>';
  const finish = data => {
    cancelJob();
    if(data.error) {
      results.innerHTML=`<div class="pad">${callout(escape(data.error),'red','alert')}</div>`;
      return;
    }
    results.innerHTML=`<div class="sectionhead"><h2>Results</h2><small>${data.truncated?'First 200 rows':data.rows.length+(data.rows.length===1?' row':' rows')}</small></div>
      <div class="scroll"><table><thead><tr>${data.columns.map(c=>`<th>${escape(c)}</th>`).join('')}</tr></thead>
      <tbody>${data.rows.map(row=>`<tr>${row.map(c=>`<td>${c===null?'<i>NULL</i>':escape(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  try {
    // Keep expensive ad hoc queries off the UI thread and away from live order data.
    const src = `${$('engine').textContent}\n${querySnapshot.toString()}\n
      self.onmessage = async ({data}) => {
        try { const SQL = await initSqlJs({useOldExtensionFunctions:false});
          self.postMessage(querySnapshot(SQL, data.bytes, data.sql));
        } catch (err) { self.postMessage({error:err.message}); }
      };`;
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
    worker=new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage=e=>finish(e.data);
    worker.onerror=e=>finish({error:e.message||'This browser could not start the local SQL worker.'});
    worker.postMessage({bytes:lab.snapshot(),sql:sqlText});
    jobTimer=setTimeout(()=>finish({error:'Query stopped after 5 seconds. Try a smaller result set.'}),5000);
  } catch(e) {finish({error:e.message});}
}

function toast(message,symbol='ok') {
  const t=$('toast');
  clearTimeout(timer);
  t.innerHTML=`${icon(symbol,18)}${escape(message)}`;
  t.classList.add('show');
  timer=setTimeout(()=>t.classList.remove('show'),3400);
}
function showModal(title,html,action,back='Cancel') {
  dialog.innerHTML=`<div class="modalhead"><h2 id="dialog-title">${title}</h2><button type="button" data-act="close" class="bare" aria-label="Close">${icon('close',19)}</button></div>
    <div class="modalbody">${html}<div id="modal-error" role="alert"></div></div>
    <div class="modalfoot">${back?btn('close',back):''}${action||''}</div>`;
  if (!dialog.open) dialog.showModal();
}
function postModal(receipt,sku) {
  const r=lab.materials().find(row=>row.sku===sku), po=lab.purchase();
  const limit=receipt?Math.min(r.shortage,po.outstanding):r.to_transfer;
  const info=receipt?`Only ${r.total_stock} of ${r.required} screws are on hand. In this simulation, ${po.outstanding} screws have arrived from ${po.supplier}. Record the delivery against <b>${po.id}</b>.`:
    `All ${r.required} sheets are in stock. Move ${r.to_transfer} from reserve to cover the line. Total stock stays at ${r.total_stock}.`;
  showModal(receipt?'Purchase receipt':'Warehouse transfer',
    `<div class="preview">${partName(r)}${statusBadge(r)}</div>
    ${callout(info)}
    <div class="route"><div><small>${receipt?'Supplier':'From'}</small><strong>${receipt?po.supplier:'Reserve'}</strong></div>${icon('arrow',20)}<div><small>To</small><strong>Line 01</strong></div></div>
    <form id="posting" data-kind="${receipt?'Receipt':'Transfer'}" data-sku="${r.sku}">
      <label for="amount">Quantity to ${receipt?'receive':'transfer'}</label>
      <div class="input-wrap"><input id="amount" type="number" inputmode="numeric" min="1" step="1" max="${limit}" required value="${limit}"><span>${receipt?'screws':'sheets'}</span></div>
      <div id="projection" aria-live="polite"></div>
    </form>`,
    `<button class="btn primary" type="submit" form="posting">${icon(receipt?'receive':'transfer',16)}Post ${receipt?'receipt':'transfer'}</button>`);
  updateProjection();
}
function updateProjection() {
  const r=lab.materials().find(row=>row.sku===$('posting').dataset.sku);
  const n=$('amount').valueAsNumber, receipt=$('posting').dataset.kind==='Receipt';
  $('projection').innerHTML=$('amount').validity.valid?
    `After posting <b>Line 01 &nbsp;${r.on_line+n}</b><b>Reserve &nbsp;${r.reserve-(receipt?0:n)}</b><b>Total &nbsp;${r.total_stock+(receipt?n:0)}</b>`:
    `Enter a whole quantity from 1 to ${$('amount').max}.`;
}
function verification() {
  if(!lab.verified() && !commit(()=>lab.verify())) return;
  const passed=lab.verified(), closed=lab.ticket().resolved_at;
  showModal(passed?'Ready for production':'Work order on hold',
    `${passed?callout('All requirements are met on Line 01. Production can start on 50 ceiling diffusers.','green','ok'):
      callout('Review the materials below. Post outstanding movements and verify again.','amber','alert')}
    <div class="results">${lab.materials().map(r=>`<div><strong>${r.material}</strong><span>${r.on_line} / ${qty(r,r.required)}</span>${r.to_transfer?badge('Transfer '+r.to_transfer,'amber'):r.shortage?badge('Receive '+r.shortage,'red'):badge('Ready','green','ok')}</div>`).join('')}</div>
    <small>Checked ${when(lab.checks().at(-1).checked_at)}</small>`,
    passed?btn('tickets',closed?'View ticket':'Resolve ticket','ticket','primary'):btn('close','Review materials','order','primary'), passed?'Close':'');
}
function guide() {
  showModal('Lab guide',`<p>Help Maya start <b>WO-1042</b> for 50 ceiling diffusers. This offline exercise uses fictional data.</p>
    <ol class="steps">
    <li><b>Diagnose the hold.</b> Run “Reconcile inventory” in the SQL workspace. Compare required stock with the line and warehouse totals.</li>
    <li><b>Transfer 15 steel sheets.</b> The warehouse has 100 sheets. Only 85 are on the line.</li>
    <li><b>Receive 80 screws.</b> There are 420 across both locations. Post the simulated delivery against PO-2086.</li>
    <li><b>Verify readiness.</b> Confirm the line has every required material. This clears the hold without consuming stock.</li>
    <li><b>Resolve SUP-108.</b> Review the reply and save it to the ticket. Export a record or reset the lab to practise again.</li></ol>
    <small>Changes stay in this browser when local storage is available. No live ERP, supplier or messaging service is connected.</small>`,
    btn('order','Open work order','order','primary'),'Close');
}



function report() {
  const t=lab.ticket(), w=lab.order();
  return [
    'AIRFRAME ERP    |    Manufacturing support lab    |    Fictional data',
    `Exported ${when(new Date())}`, '',
    `${w.id}    ${w.product} × ${w.qty}    ${w.status}`,
    `${w.line}    Due ${day(w.due_date)}`, '',
    `${t.id}    ${t.subject}    ${t.resolved_at?'Resolved':'Open'}`,
    `${t.reporter}    ${when(t.opened_at)}`, t.description, '',
    'INITIAL FINDINGS',
    'Steel sheets: 85 on Line 01 + 15 in reserve = 100 required. Transfer 15.',
    'Screws: 420 total against 500 required. Purchase shortage of 80.',
    'Brackets: 200 of 200 on hand. Paint: 25 L of 20 L required.', '',
    'POSTED MOVEMENTS',
    ...lab.ledger().reverse().map(m=>`${when(m.posted_at)}    ${reportId(m)}    ${m.kind}    ${qty(m,m.qty)} ${m.material}    ${m.source} → ${m.destination} ${m.po||''}`),
    '', 'CURRENT RECONCILIATION',
    ...lab.materials().map(r=>`${r.material} (${r.unit})    required ${r.required}    line ${r.on_line}    reserve ${r.reserve}    total ${r.total_stock}    ${r.status}`),
    '', 'READINESS CHECKS',
    ...(lab.checks().length?lab.checks().map(c=>`${when(c.checked_at)}    ${c.ready_count}/${c.total_count} ready`):['Pending']),
    '', 'INTERNAL NOTES',
    ...(lab.notes().length?lab.notes().map(n=>`${when(n.posted_at)}    ${n.body}`):['None']),
    '', 'RESOLUTION',
    t.resolved_at?`Alex Morgan    ${when(t.resolved_at)}\n${t.resolution}`:'Pending',
    '', 'RECONCILIATION QUERY',queries['Reconcile inventory']
  ].join('\n');
}
function download(database) {
  const data=database?lab.snapshot():report();
  const url=URL.createObjectURL(new Blob([data],{type:database?'application/vnd.sqlite3':'text/plain;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url;
  a.download=database?'Airframe-WO-1042.sqlite':'WO-1042-SUP-108.txt';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
  dialog.close();
}
function fresh() {
  const next=openLab(SQL,SCHEMA);
  if(lab) lab.close();
  lab=next;
  filter=ledgerFilter='all';
  draft='';reply=null;
  page='order';
  queryName=Object.keys(queries)[0];
  sqlText=queries[queryName];
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  if (!b) return;
  const a=b.dataset.act;
  if (Object.hasOwn(pages,a)) {go(a);return;}
  switch(a) {
    case 'close':dialog.close();break;
    case 'guide':guide();break;
    case 'export':showModal('Export data','<p>Save the support case as a text report or download the SQLite database with all current records.</p>',btn('database','SQLite database','db')+btn('report','Case report','file','primary'),'');break;
    case 'database': case 'report':download(a==='database');break;
    case 'reset':showModal('Reset this lab?','<p>This will restore the opening stock and reopen SUP-108. Your local movements, checks, notes and edits will be cleared. Export data first if you want to keep a copy.</p>',btn('confirm-reset','Reset lab','reset','danger'));break;
    case 'confirm-reset': if(commit(fresh)){window.scrollTo(0,0);toast('Opening stock restored.');} break;
    case 'reload':location.reload();break;
    case 'transfer':case 'receive':postModal(a==='receive',b.dataset.sku);break;
    case 'verify':verification();break;
    case 'note':case 'resolve': {
      const text=$('note').value;
      if(!text.trim()){toast('Write a note before saving.','alert');$('note').focus();return;}
      if(commit(()=>{lab.record(text,a==='resolve');draft='';})) toast(a==='resolve'?'SUP-108 resolved.':'Internal note saved.');
      break;
    }
    case 'restore':sqlText=queries[queryName];$('query').value=sqlText;runSQL();break;
    case 'run': runSQL();break;
    case 'recreate': fresh();persist();render();break;
  }
});
document.addEventListener('change',e=>{
  if (e.target.id==='materials') { filter=e.target.value;render();$('materials').focus(); }
  if (e.target.id==='ledger') { ledgerFilter=e.target.value;render();$('ledger').focus(); }
  if (e.target.id==='preset') {
    queryName=e.target.value;sqlText=queries[queryName];$('query').value=sqlText;runSQL();
  }
});
document.addEventListener('input',e=>{
  if(e.target.id==='amount') updateProjection();
  if(e.target.id==='query') sqlText=e.target.value;
  if(e.target.id==='note') {
    if(lab.verified()) reply=e.target.value;
    else draft=e.target.value;
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') document.body.classList.remove('menu-open');
  if(e.target.id==='query'&&(e.ctrlKey||e.metaKey)&&e.key==='Enter') {e.preventDefault();runSQL();}
});
document.addEventListener('submit',e=>{
  if(e.target.id!=='posting') return;
  e.preventDefault();
  const {kind,sku}=e.target.dataset, n=$('amount').valueAsNumber;
  let result;
  if(commit(()=>{result=lab.post(kind,sku,n);if(lab.order().status==='Awaiting verification') filter='all';})) {
    toast(`${reportId(result)} · ${n} ${result.material.toLowerCase()} ${kind==='Receipt'?'received':'transferred'}.`);
  }
});
async function init() {
  SQL=await initSqlJs({useOldExtensionFunctions:false});
  try {saved=localStorage.getItem(key);} catch {temporary=true;}
  try {
    lab=openLab(SQL, SCHEMA, saved?decode(saved):null);
  } catch (e) {
    if(!saved) throw e;
    root.innerHTML=`<main class="pad"><h1>Saved lab could not be opened</h1><p>Your stored data has been left in place. Starting over will replace that local copy.</p>${btn('recreate','Replace saved lab','reset','danger')}</main>`;
    return;
  }
  if (!saved) persist();
  render();
}
init().catch(e=>{
  root.innerHTML=`<main><h1>Unable to open Airframe ERP</h1><p>Open this HTML file in a current browser with WebAssembly enabled.</p><pre>${escape(e.message)}</pre></main>`;
});


})();
