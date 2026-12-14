(()=>{
'use strict';
const M=planningModel(),D=M.day, $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>(n/100).toLocaleString('en-CA',{maximumFractionDigits:2});
const duration=m=>[Math.floor(m/60)?Math.floor(m/60)+'h':'',m%60?m%60+'m':''].join(' ').trim()||'0m';
const btn=(a,t,i='',c='',extra='')=>`<button type="button" data-plan="${a}" class="btn ${c}" ${extra}>${i?icon(i,16):''}${t}</button>`;
const link=(a,t)=>`<button data-plan="${a}" class="textlink">${t}</button>`;
const badge=(s,style='blue')=>`<span class="badge ${style}">${s}</span>`;
const opts=(items,current)=>items.map(([value,text])=>`<option value="${esc(value)}" ${String(value)===String(current)?'selected':''}>${esc(text)}</option>`).join('');
const table=(heads,rows)=>`<div class="scroll"><table><thead><tr>${heads.map(s=>`<th>${s}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')||`<tr><td class="empty" colspan="${heads.length}">No matching records</td></tr>`}</tbody></table></div>`;
const key='airframe.level3.plan.v1',dialog=$('dialog');
const tabs=[['schedule','Schedule','ledger'],['orders','Orders','order'],['inventory','Inventory','box'],['project','Project','guide']];
let page='schedule',week=0,role='Supervisor',query='',preset=Object.keys(planningQueries)[0],worker,timeout;
let plan=M.example(),original=null,raw=null,local=true,broken=false,proposal=null,formDraft=null,toastTimer;
let orderFilter='All',orderSearch='',replayChoice=2;
try{
  raw=localStorage.getItem(key);
  if(raw){
    const stored=JSON.parse(raw);
    if(stored.version!==1||!Array.isArray(stored.orders)||!Array.isArray(stored.events))throw Error();
    M.schedule(stored);M.stock(stored);plan=stored;
  }
}catch{local=false;broken=!!raw;}
function notice(text){
  const el=$('toast');el.textContent=text;el.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3400);
}
function fail(err){
  if(dialog.open&&$('plan-error'))$('plan-error').textContent=err.message;
  else notice(err.message);
}
function modal(title,body,buttons='',back='dismiss',cancel='Cancel'){
  dialog.className='plan-dialog';
  dialog.innerHTML=`<div class="modalhead"><h2 id="dialog-title">${title}</h2><button aria-label="Close" class="bare" data-plan="dismiss">${icon('close')}</button></div>
    <div class="modalbody">${body}<p role="alert" id="plan-error"></p></div>
    <div class="modalfoot">${btn(back,cancel)}${buttons}</div>`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function download(name,data,type='text/plain;charset=utf-8'){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function commit(action){
  const result=M.apply(plan,action,role);
  if(!original&&local){
    if(localStorage.getItem(key)!==raw)throw Error('This plan changed in another tab. Reload to view the current plan.');
    const encoded=JSON.stringify(result);
    localStorage.setItem(key,encoded);raw=encoded;
  }
  plan=result;proposal=null;formDraft=null;dialog.close();
  if(plan.pending||action.type==='approve'||action.type==='reject')page='schedule';
  render();notice(result.events[0].text);
}
const pending=()=>plan.pending?`<div class="band waiting"><div><strong>Manager review required</strong><small>${esc(M.compare(plan,plan.pending).description)}</small></div>
  ${btn('pending',role==='Manager'?'Review request':'Review as manager','order','primary small')}</div>`:'';
function top(){
  return `<label class="role"><span>Lab role</span><select id="role" aria-label="Lab role">${opts([['Supervisor','Supervisor'],['Manager','Manager']],role)}</select></label>`;
}
function toolbar(){
  return `${original?`<div class="band replay"><div><strong>Replay mode</strong><small>Temporary plan · Your saved schedule is separate.</small></div>${btn('exit','Exit replay','back','small')}</div>`:''}
    ${local?'':`<p class="band waiting">${broken?'Saved data could not be read. It has been left intact.':'Browser storage unavailable.'} Changes last for this session only.</p>`}
    ${pending()}`;
}
function pageTitle(title,tools=''){
  return `<div class="plan-title"><h1>${title}</h1><div class="actions">${tools}</div></div>`;
}
const newOrder=()=>btn('new','New order','plus','primary',plan.pending?'disabled title="Review the pending request first"':'');
const lineNames=['','Diffusers & grilles','Grilles','Diffusers & custom'];
const names=['Mon','Tue','Wed','Thu','Fri','Sat'];
const sum=arr=>arr.reduce((a,b)=>a+b,0);
const percent=(value,total)=>total?Math.round(value/total*100):0;
function board(rows){
  const days=names.map((_,i)=>week*7+i);
  const heads=days.map((d,i)=>`<button class="datehead" data-plan="day:${d}">${names[i]} <b>${Number(M.dateISO(d*D).slice(-2))}</b></button>`).join('');
  function lane(line){
    let booked=0,capacity=0;
    const jobs=rows.filter(r=>r.line===line);
    const cells=days.map(d=>{
      const from=d*D+M.start, length=M.end-M.start;
      const spans=M.working(plan,line,d);
      const open=sum(spans.map(([a,b])=>b-a));
      const entries=jobs.map(job=>({job,segments:job.segments.filter(s=>s.from>=from&&s.from<from+length)})).filter(x=>x.segments.length);
      const elapsed=sum(entries.flatMap(x=>x.segments.map(s=>s.to-s.from)));
      booked+=elapsed;capacity+=open;
      const pm=M.maintenance.find(([l,x])=>l===line&&x===d);
      const desc=entries.map(e=>e.job.id).join(', ');
      const title=`${M.name(line)}, ${M.date(d*D)} · ${open?duration(elapsed)+' booked of '+duration(open):'Closed'} ${desc}`;
      const bars=entries.flatMap(({job,segments})=>{
        const start=segments[0].from,finish=segments.at(-1).to;
        const cuts=pm?[[start,Math.min(finish,d*D+pm[2])],[Math.max(start,d*D+pm[3]),finish]]:[[start,finish]];
        return cuts.filter(([s,t])=>s<t).map(([s,t])=>
          `<span class="block ${job.kind} ${job.priority==='Rush'?'urgent':''}" style="left:${(s-from)/length*100}%;width:${(t-s)/length*100}%">${t-s>510?job.id.slice(-4):''}</span>`);
      }).join('');
      return `<button class="slot ${open?'':'off'}" title="${esc(title)}" aria-label="${esc(title)}" data-plan="day:${d}:${line}">
        ${open?`<span class="track">${bars}${pm?`<span class="block pm" style="left:${(pm[2]-M.start)/length*100}%;width:${(pm[3]-pm[2])/length*100}%"></span>`:''}</span>`:'<span class="closed-mark">–</span>'}</button>`;
    }).join('');
    return `<div class="lane"><div class="lane-name"><b>${M.name(line)}</b><small>${percent(booked,capacity)}% booked</small></div>${cells}</div>`;
  }
  const saturday=days[5],last=saturday;
  return `<section class="card timeline">
    <div class="weekbar"><h2>${M.date(days[0]*D).split(', ')[1]} – ${M.date(last*D).split(', ')[1]}<span class="year">, ${M.dateISO(days[0]*D).slice(0,4)}</span></h2>
    <div class="actions">${btn('prior','','back','small',`aria-label="Previous week" ${week===0?'disabled':''}`)}${btn('today','Week 1','','small')}${btn('nextweek','','arrow','small',`aria-label="Next week" ${week===51?'disabled':''}`)}</div></div>
    <div class="chart"><div class="lane dates"><span>Line load</span>${heads}</div>${M.lines.map(lane).join('')}</div>
    <div class="legend">${[['CD','Diffuser'],['RG','Grille'],['CU','Custom'],['urgent','Rush'],['pm','Maintenance']].map(([c,t])=>`<span><i class="${c}"></i>${t}</span>`).join('')}</div>
    <div class="boardfoot"><small>Select a day for shifts and jobs.</small>${plan.overtime.includes(saturday)?badge('Saturday approved','green'):link('ot:'+saturday,'Saturday overtime')}</div></section>`;
}
function dayDetails(d,line){
  const date=d*D,jobs=M.schedule(plan),sat=d%7===5;
  const details=M.lines.filter(l=>!line||l===line).map(l=>{
    const open=sum(M.working(plan,l,d).map(([a,b])=>b-a));
    const slots=jobs.filter(o=>o.line===l).flatMap(o=>o.segments.filter(s=>Math.floor(s.from/D)===d).map(s=>({...s,id:o.id,product:M.title(o)})));
    const booked=sum(slots.map(s=>s.to-s.from));
    const pm=M.maintenance.find(([n,x])=>n===l&&d===x);
    return `<div class="lane-detail"><div class="line"><h3>${M.name(l)}</h3><small>${open?duration(booked)+' booked · '+duration(open-booked)+' free':'Closed'}</small></div>
      <small>${lineNames[l]}</small>
      ${pm?`<div class="hint">Maintenance · ${M.clock(pm[2])}–${M.clock(pm[3])}</div>`:''}
      ${slots.map(s=>`<div class="op"><span>${M.clock(s.from)}–${M.clock(s.to)}</span>${link('job:'+s.id,s.id)}<span>${s.type==='setup'?'Setup':esc(s.product)}</span></div>`).join('')}
      ${!slots.length&&open?'<p>No work scheduled.</p>':''}</div>`;
  }).join('');
  modal(M.date(date),`<p>06:00–14:00 and 14:00–22:00 · Winnipeg time</p>${details}
    <details><summary>Break schedule</summary><p>${M.breaks.map(([a,b])=>M.clock(a)+'–'+M.clock(b)).join(' · ')}</p></details>`,
    sat&&!plan.overtime.includes(d)?btn('ot:'+d,'Preview overtime','clock','primary'):'','dismiss','Close');
}
function caseCard(){
  const sample=plan.events.some(e=>e.example);
  const loaded=plan.orders.some(o=>o.ref==='SO-3623');
  if(!sample&&loaded)return '';
  if(plan.pending)return '';
  if(!sample&&!original)return '';
  if(!sample&&plan.events.some(e=>!e.text.startsWith('Rejected')&&!e.text.startsWith('Submitted')))return '';
  return `<section class="case-hero">${plant()}<div class="case-copy">
    <div class="eyebrow">${sample?'Worked example':'Rush request'} · SO-3623</div>
    <h2>100 grilles by Monday at 18:00</h2>
    <p>${sample?'Moving WO-1061 to Line 03 lets Line 01 finish the grilles at 15:50. All 11 orders stay on time.':'Find a line for the new order without delaying existing commitments.'}</p>
    ${btn('compare','Compare plans','ledger','small')}</div></section>`;
}
function home(){
  const rows=M.schedule(plan),late=rows.filter(r=>r.late);
  return `${pageTitle('Production schedule',newOrder())}
    ${caseCard()}
    <div class="overview"><div><b>${rows.length}</b> open orders</div><div><b>${rows.length-late.length}</b> on time</div>
      <button data-plan="late" class="${late.length?'warn-text':''}"><b>${late.length}</b> past target ${icon('next',14)}</button></div>
    ${board(rows)}
    <div class="line"><h2>First on each line</h2>${link('orders','All orders '+icon('next',14))}</div>
    <section class="card">${M.lines.map(l=>{
      const r=rows.find(j=>j.line===l);
      return `<div class="first-row"><b>${M.name(l)}</b>${r?`<div>${link('job:'+r.id,r.id)} · ${esc(M.title(r))}<small>${r.qty-r.done} units left · Finish ${M.short(r.to)}</small></div>${badge(r.running?'Running':r.priority==='Rush'?'Rush':'Queued',r.running?'green':r.priority==='Rush'?'amber':'blue')}`:'<span>Available</span>'}</div>`;
    }).join('')}</section>
    <small class="footnote">Winnipeg · Planning snapshot at 06:00 on Dec 14, 2026 · ${original?'Temporary replay':local?'Saved on this device':'Session only'}</small>
    ${original||plan.pending?'':nextLevel('implementation')}`;
}
function orders(){
  const rows=M.schedule(plan),list=[...rows.sort(M.byQueue),...plan.orders.filter(o=>o.done===o.qty)];
  const selected=list.filter(o=>{
    const status=o.qty===o.done?'Completed':o.running?'Running':'Queued';
    return (orderFilter==='All'||orderFilter===status||orderFilter===o.priority||(orderFilter==='Late'&&o.late))&&
      [o.ref,o.id,M.title(o),M.products[o.kind].sku,M.name(o.line)].join(' ').toLowerCase().includes(orderSearch.toLowerCase().trim());
  });
  return `${pageTitle('Work orders',newOrder())}
    <section class="card">
      <div class="filters"><input type="search" id="find" aria-label="Search orders" placeholder="Order, product or line" value="${esc(orderSearch)}">
      <select id="show" aria-label="Filter orders">${opts(['All','Rush','Late','Running','Queued','Completed'].map(s=>[s,s==='All'?'All orders':s]),orderFilter)}</select></div>
      ${selected.map(o=>`<button class="order-row" data-plan="job:${o.id}">
        <span><strong>${o.id}</strong> ${o.priority==='Rush'?badge('Rush','amber'):''}<small>${esc(o.ref)} · ${M.name(o.line)}</small></span>
        <span>${esc(M.title(o))}<small>${o.done} / ${o.qty} done · ${o.done===o.qty?'Completed':o.running?'Running':'Queued'}</small></span>
        <span>${o.to?`<b class="${o.late?'warn-text':''}">${M.short(o.to)}</b><small>${o.late?'Late · ':''}Target ${M.short(o.due)}</small>`:badge('Completed','green')}</span>${icon('next',16)}</button>`).join('')||'<p class="pad">No matching orders.</p>'}
    </section>`;
}
function detail(id){
  const rows=M.schedule(plan),job=rows.find(o=>o.id===id);
  const o=job||plan.orders.find(o=>o.id===id);
  const first=rows.find(r=>r.line===o.line)?.id===id;
  const data=[['Demand',esc(o.ref)],['Line',M.name(o.line)],['Priority',o.priority],['Completed',`${o.done} of ${o.qty}`],['Target',M.short(o.due)],['Finish',job?M.short(job.to):'Completed']];
  if(job)data.push(['Start',M.short(job.from)],['Production',`${o.rate} min × ${o.qty-o.done}`],['Setup',`${o.change} min`],['Time on line',duration(o.run+o.change)]);
  modal(`${id} · ${esc(M.title(o))}`,`<div class="facts">${data.map(([a,b])=>`<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>
    ${job?`<details><summary>Reserved materials</summary>${M.stock(plan).filter(m=>M.needed(o,m)).map(m=>`<div class="op">${m.label}<b>${fmt((o.qty-o.done)*m.per)} ${m.uom}</b></div>`).join('')}</details>`:''}
    ${first?`<div class="progress"><label>Good units completed in total<input id="done" type="number" min="${o.done}" max="${o.qty}" value="${o.done}"></label><small>Posting consumes the matching materials. Reporting zero starts a queued job after setup. Completing posts all remaining units.</small></div>`:job?'<p class="hint">Report progress on the first order in this line’s queue.</p>':''}`,
    `${job&&!o.running?btn('edit:'+id,'Reschedule','','',plan.pending?'disabled':''):''}
    ${first?btn('post:'+id,'Post progress','check')+btn('finish:'+id,'Complete','','primary'):''}`,'dismiss','Back');
}
function editor(id=null,draft=null){
  if(plan.pending)throw Error('Review the current proposal first.');
  const base=id?plan.orders.find(o=>o.id===id):{kind:'CD',line:1,priority:'Standard',ref:'',qty:50,due:(week*7+4)*D+1020,custom:'',rate:6,setup:45};
  const o=draft||base;
  const productOpts=Object.entries(M.products).map(([key,p])=>[key,p.title]);
  const form=`<div class="formgrid">
    ${id?`<div class="wide"><b>${id} · ${esc(M.title(base))}</b><small>${M.name(base.line)} · ${base.priority} · ${base.qty} units</small></div>`:
      `<label>Demand<select id="source-type">${opts([['sale','Sales order'],['stock','Stock replenishment']],o.ref==='Stock'?'stock':'sale')}</select></label>
      <label id="ref-field" ${o.ref==='Stock'?'hidden':''}>Sales reference<input id="ref" placeholder="SO-…" maxlength="48" value="${o.ref==='Stock'?'':esc(o.ref)}"></label>
      <label>Product<select id="kind">${opts(productOpts,o.kind)}</select></label>
      <label>Units<input id="qty" type="number" min="1" max="10000" value="${o.qty}"></label>
      <div id="custom-fields" class="wide formgrid" ${o.kind==='CU'?'':'hidden'}>
        <label class="wide">Custom product name<input id="custom" maxlength="55" value="${esc(o.custom)}"></label>
        <label>Minutes per unit<input id="rate" type="number" value="${o.kind==='CU'?o.rate:6}"></label>
        <label>Setup minutes<input id="setup" type="number" value="${o.kind==='CU'?o.setup:45}"></label>
        <small class="wide">This pilot uses the standard diffuser bill of materials for custom work.</small>
      </div>`}
      <label>Production line<select id="line">${opts(M.products[o.kind].lines.map(l=>[l,M.name(l)]),o.line)}</select></label>
      <label>Priority<select id="priority">${opts([['Standard','Standard'],['Rush','Rush']],o.priority)}</select></label>
      ${id?'':`<label>Target date<input id="due" type="date" min="2026-12-14" max="${M.dateISO(363*D)}" value="${M.dateISO(o.due)}"></label>
      <label>Target time<input type="time" id="time" value="${M.clock(o.due)}"></label>`}
    </div><p class="hint">Only equipped lines are shown. Priority changes and rush orders need manager approval.</p>`;
  modal(id?'Reschedule order':'New work order',form,btn('preview:'+(id||''),'Preview schedule','arrow','primary'));
}
function readOrder(id){
  const line=Number($('line').value),priority=$('priority').value;
  if(id)return {type:'update',id,line,priority};
  const kind=$('kind').value;
  const ref=$('source-type').value==='stock'?'Stock':$('ref').value.trim();
  if(ref==='Stock'&&$('source-type').value==='sale')throw Error('Use a distinct sales order reference.');
  const time=$('time').value.split(':').map(Number);
  const due=M.numDate($('due').value)+time[0]*60+time[1];
  const order={ref,kind,line,priority,due,qty:$('qty').valueAsNumber,custom:$('custom').value.trim(),
    rate:kind==='CU'?$('rate').valueAsNumber:M.products[kind].rate,setup:kind==='CU'?$('setup').valueAsNumber:0};
  return {type:'create',order};
}
function impact(test){
  const r=test.target;
  const late=test.after.filter(o=>o.late);
  return `<div class="verdict"><h3>${esc(test.description)}</h3>
    ${r?`<p>${esc(M.title(r))} · ${r.qty} units · ${esc(r.ref)}</p><div class="facts">
      <div><small>Start</small><b>${M.short(r.from)}</b></div><div><small>Finish</small><b>${M.short(r.to)}</b></div>
      <div><small>Setup + production</small><b>${r.change} + ${r.run} min</b></div><div><small>Target</small><b>${M.short(r.due)}</b></div></div>`:'<p>Open both shifts on all three lines. Breaks still apply.</p>'}
    <div class="actions">${badge(late.length?`${late.length} past target`:`All ${test.after.length} on time`,late.length?'amber':'green')}${test.shortages.length?badge('Shortage','red'):badge('Materials covered','green')}</div></div>
    ${test.shortages.length?`<p class="warn-text">Short by ${test.shortages.map(m=>fmt(-m.free)+' '+m.uom+' '+m.label.toLowerCase()).join(', ')}. Reduce the order or receive stock in Inventory.</p>`:''}
    <h3 class="impact-title">Impact on existing work</h3>
    ${test.impacts.map(({old,row})=>`<div class="impact"><div><b>${row.id} · ${esc(row.ref)}</b>
      <small>${old.line!==row.line?M.name(old.line)+' → '+M.name(row.line)+' · ':''}${M.short(old.to)} → ${M.short(row.to)}</small>
      <small>Target ${M.short(row.due)}</small></div>${badge(row.late?'Late':'On time',row.late?'red':'green')}</div>`).join('')||'<p>No existing work moves.</p>'}`;
}
function preview(change,review=false,back='dismiss'){
  const test=M.compare(plan,change);
  proposal=change;
  const heading=review?'Manager review':'Schedule preview';
  const text=review?'Review the current impact before deciding. Approval applies the plan and records the decision.':
    test.approval?'This change needs manager approval. The current plan stays in effect until approval.':'This is a routine assignment. Applying it reserves the materials immediately.';
  modal(heading,impact(test)+`<p class="hint">${text}</p>`,
    `${review?btn('reject','Reject'):''}${btn(review?'approve':'submit',review?'Approve plan':test.approval?'Submit for approval':'Apply plan','check','primary',test.shortages.length?'disabled':'')}`,back,back==='dismiss'?'Cancel':'Back');
}
function comparison(){
  const choices=caseChoices(M);
  const current=choices[replayChoice];
  const canSubmit=original&&!plan.pending&&plan.orders.length===10&&plan.events.every(e=>e.text.startsWith('Rejected')||e.text.startsWith('Submitted'));
  modal('Rush order comparison',`
    <p>SO-3623 · 100 return air grilles due Monday at 18:00. Line 02 is occupied. Line 03 can take diffusers, but cannot make grilles.</p>
    <div class="pick-cases">${choices.map(({label,late,result},i)=>`<button data-plan="pick:${i}" aria-pressed="${i===replayChoice}">
      <span>${label}<small>Finish ${M.short(result.target.to)}</small></span>${badge(late.length?late.length+' late':'All on time',late.length?'amber':'green')}</button>`).join('')}</div>
    <p>${['Line 01 switches to grilles first. WO-1061 and WO-1065 miss their targets.','Line 02 finishes its current job, then stops for maintenance and a break. Both the rush order and WO-1064 finish late.','Move the queued WO-1061 to Line 03. It still finishes at 14:00. After a 30-minute setup, Line 01 produces the grilles with 2 hours 10 minutes to spare.'][replayChoice]}</p>
    <details class="impact-details"><summary>See finish times and affected orders</summary>${impact(current.result)}</details>
    ${canSubmit?'':`<small>Worked example · Replay starts a temporary copy of the original schedule.</small>`}`,
    canSubmit?btn('choice','Review proposal','arrow','primary'):btn('replay','Replay scenario','play','primary'),'dismiss','Done');
}
function inventory(){
  const rows=M.stock(plan);
  return `${pageTitle('Inventory',btn('sql','SQL','db')+btn('receipt','Receive','receive','primary'))}
    <section class="card inv"><div class="sectionhead"><h2>Plant balances</h2><small>Available = on hand − reserved</small></div>
    ${table(['Material','On hand','Reserved','Available'],rows.map(m=>[
      `${link('material:'+m.sku,m.label)}<small>${m.sku} · ${m.uom}</small>`,fmt(m.hand),fmt(m.reserved),`<b>${fmt(m.free)}</b>`]))}</section>
    <small>Select a material to see its allocations by order. All balances exclude unapproved proposals.</small>`;
}
function material(sku){
  const m=M.stock(plan).find(r=>r.sku===sku);
  modal(m.label,`<p>${fmt(m.free)} ${m.uom} available · ${fmt(m.reserved)} reserved</p>`+
    table(['Order','Line','Reserved'],m.allocation.map(r=>[link('job:'+r.id,r.id),M.name(plan.orders.find(o=>o.id===r.id).line),fmt(r.qty)+' '+m.uom])),
    btn('receipt:'+sku,'Receive','receive','primary'),'dismiss','Close');
}
function receipt(sku){
  modal('Receive material',`<div class="formgrid"><label>Material<select id="item">${opts(M.materials.map(m=>[m.sku,m.label+' · '+m.uom]),sku)}</select></label>
    <label>Quantity<input id="amount" type="number" min="0.01" step="0.01"></label></div><p class="hint">Record a simulated delivery. This increases physical stock and free stock together.</p>`,btn('receive','Post receipt','check','primary'));
}
function sqlPage(){
  return `${pageTitle('SQL workspace',btn('inventory','Balances','back')+btn('database','SQLite file','receive'))}
   <section class="card">
   <div class="sectionhead"><select id="preset" aria-label="SQL examples">${opts(Object.keys(planningQueries).map(k=>[k,k]),preset)}</select>${btn('run','Run query','play','primary small')}</div>
   <textarea id="query" aria-label="SQL query" spellcheck="false">${esc(query||planningQueries[preset])}</textarea>
   <div class="sqlfoot">Current plan · Read only · Ctrl + Enter · Up to 200 rows</div></section>
   <section id="results" class="card" hidden aria-live="polite"></section>
   <details class="card pad"><summary>Tables and views</summary><pre class="schema">${esc(SCHEMA)}</pre></details>`;
}
function stop(){
  clearTimeout(timeout);
  if(worker)worker.terminate();
  worker=null;
}
async function run(downloadDb=false){
  stop();
  const output=$('results');
  if(!downloadDb){output.hidden=false;output.innerHTML='<p class="pad">Running…</p>';}
  const finish=msg=>{stop();output.hidden=false;output.innerHTML=msg;};
  const error=message=>finish(`<p class="pad">${esc(message)}</p>`);
  try{
    const SQL=await initSqlJs({useOldExtensionFunctions:false});
    if(!downloadDb&&output!==$('results'))return;
    const bytes=planningSnapshot(SQL,SCHEMA,M,plan);
    if(downloadDb)return download('Airframe-production.sqlite',bytes,'application/x-sqlite3');
    const script=`${$('engine').textContent}\n${querySnapshot.toString()}\n
    self.onmessage=async({data})=>{
      try{const SQL=await initSqlJs({useOldExtensionFunctions:false});
        self.postMessage(querySnapshot(SQL,data.bytes,data.query));
      }catch(e){self.postMessage({error:e.message});}
    };`;
    const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
    worker=new Worker(url);URL.revokeObjectURL(url);
    worker.onerror=()=>error('SQL worker unavailable.');
    worker.onmessage=({data})=>data.error?error(data.error):finish(`<div class="sectionhead"><h2>Results</h2><small>${data.truncated?'First 200':data.rows.length} rows</small></div>`+table(data.columns.map(esc),data.rows.map(r=>r.map(esc))));
    worker.postMessage({bytes,query:$('query').value});
    timeout=setTimeout(()=>error('Stopped after five seconds.'),5000);
  }catch(e){error(e.message);}
}
function project(){
  const b=projectBrief;
  return `${pageTitle('Implementation brief',btn('notebook','My notes','guide')+btn('report','Report','receive','primary'))}
    <section class="card pad brief"><small>Airframe Manufacturing · Winnipeg · Offline simulation</small>
      <h2>From spreadsheets to one production plan</h2><p>${b.problem}</p><p>${b.approach}</p>
      <div class="result-block"><h3>Worked result</h3><p>${b.result}</p>${link('compare','Compare all three plans '+icon('arrow',16))}</div>
    </section>
    <section class="card pad brief">
      <h2>Requirements and acceptance checks</h2>
      ${b.requirements.map(([k,why,how,test],i)=>`<details><summary><span>BR-${String(i+1).padStart(2,'0')}</span> ${k}</summary><p>${why} ${how}</p><p><b>Check</b> · ${test}</p></details>`).join('')}
      <details><summary>Pilot assumptions and scope</summary>${b.assumptions.map(p=>`<p>${p}</p>`).join('')}</details>
    </section>
    ${historyPanel()}`;
}
function historyPanel(){
  return `<section class="card pad brief"><div class="line"><h2>Decision history</h2>${btn('log','Export log','receive','small')}</div>
    ${plan.events.map(e=>`<details><summary>${esc(e.text)}</summary><small>#${e.id} · ${e.example?'Worked example · ':''}${esc(e.role)} · ${esc(new Date(e.when).toLocaleString('en-CA',{timeZone:'America/Winnipeg'}))} Winnipeg</small>
    ${e.impacts.length?`<h3 class="impact-title">Sales and stock impact</h3>${e.impacts.map(i=>`<p>${esc(i)}</p>`).join('')}`:'<p>No finish date changes recorded.</p>'}</details>`).join('')||'<p>No decisions yet.</p>'}</section>`;
}
function render(){
  stop();
  if(page==='notebook'){openNotebook();return;}
  const active=page==='sql'?'inventory':page;
  $('root').innerHTML=labHeader('implementation',tabs,active,top())+`<main class="planner">
   ${toolbar()}${({schedule:home,orders,inventory,project,sql:sqlPage})[page]()}</main>`;
}
function go(to){
  if(dialog.open)dialog.close();
  page=to;render();window.scrollTo(0,0);
}
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-plan]')||e.target.closest('[data-act]');
  const action=target?.dataset?.plan??target?.dataset?.act;
  if(!action)return;
  const [a,id,n]=action.split(':');
  try{
    if(tabs.some(t=>t[0]===a)||a==='notebook'||a==='sql'){
      if(a==='orders'){orderFilter='All';orderSearch='';}
      return go(a);
    }
    switch(a){
      case 'dismiss':dialog.close();break;
      case 'today':week=0;render();break;
      case 'prior':week=Math.max(0,week-1);render();break;
      case 'nextweek':week=Math.min(51,week+1);render();break;
      case 'day':dayDetails(Number(id),Number(n));break;
      case 'late':orderFilter='Late';orderSearch='';go('orders');break;
      case 'compare':replayChoice=2;comparison();break;
      case 'pick':replayChoice=Number(id);comparison();break;
      case 'replay':
        if(!original)original={plan,role,week};
        plan=M.initial();role='Supervisor';week=0;go('schedule');comparison();break;
      case 'exit':
        if(original){({plan,role,week}=original);original=null;go('schedule');}break;
      case 'choice':preview(M.options()[replayChoice],false,'choices');break;
      case 'choices':comparison();break;
      case 'new':editor();break;
      case 'edit':editor(id);break;
      case 'preview':{
        const change=readOrder(id);
        formDraft={id,order:change.order||{...plan.orders.find(o=>o.id===id),line:change.line,priority:change.priority}};
        preview(change,false,'backform');break;
      }
      case 'backform':editor(formDraft.id,formDraft.order);break;
      case 'ot':
        if(plan.pending)throw Error('Review the pending request first.');
        preview({type:'saturday',day:Number(id)});break;
      case 'pending':role='Manager';render();preview(plan.pending,true);break;
      case 'submit':commit({type:'submit',change:proposal});break;
      case 'reject':case 'approve':commit({type:a});break;
      case 'job':detail(id);break;
      case 'post':commit({type:'progress',id,done:$('done').valueAsNumber});break;
      case 'finish':{
        const job=plan.orders.find(o=>o.id===id);
        modal('Complete '+id+'?',`<p>Post ${job.qty-job.done} remaining units and consume their reserved materials. The next job moves to the front of the line.</p>`,btn('complete:'+id,'Confirm completion','check','primary'),'job:'+id,'Back');break;
      }
      case 'complete':commit({type:'progress',id,done:plan.orders.find(o=>o.id===id).qty});break;
      case 'material':material(id);break;
      case 'receipt':receipt(id);break;
      case 'receive':{
        const value=$('amount').valueAsNumber;
        const amount=Math.round(value*100);
        if(!Number.isFinite(value)||Math.abs(amount/100-value)>1e-9)throw Error('Enter a quantity with up to two decimal places.');
        commit({type:'receive',amount,sku:$('item').value});break;
      }
      case 'report':download('Airframe-Implementation.md',caseReport(M));break;
      case 'log':download('Airframe-decisions.txt',plan.events.map(e=>`${e.when} · ${e.example?'Example · ':''}${e.role} · ${e.text}\n${e.impacts.join('\n')}`).join('\n\n'));break;
      case 'run':if(page==='sql')run();break;
      case 'database':run(true);break;
    }
  }catch(err){fail(err);}
});
document.addEventListener('change',e=>{
  const {id,value}=e.target;
  if(id==='role'){role=value;render();}
  if(id==='kind'){
    $('custom-fields').hidden=value!=='CU';
    $('line').innerHTML=opts(M.products[value].lines.map(l=>[l,M.name(l)]),$('line').value);
  }
  if(id==='source-type')$('ref-field').hidden=value==='stock';
  if(id==='show'){orderFilter=value;render();}
  if(id==='preset'){preset=value;query=planningQueries[value];$('query').value=query;$('results').hidden=true;stop();}
});
document.addEventListener('input',e=>{
  if(e.target.id==='query')query=e.target.value;
  if(e.target.id==='find'){
    const pos=e.target.selectionStart;
    orderSearch=e.target.value;render();
    $('find').focus();$('find').setSelectionRange(pos,pos);
  }
});
document.addEventListener('keydown',e=>{
  if(e.target.id==='query'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();run();}
});
render();
})();
