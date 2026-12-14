const openNotebook=(()=>{
'use strict';
const $=id=>document.getElementById(id);
const key='airframe.level3.interview.v1';
const escapeText=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const tabs=[['interview','Interview'],['requirements','Requirements'],['review','Review']];
const states=['Needs confirmation','Confirmed','Needs revision'];
const formatId=id=>'REQ-'+String(id).padStart(3,'0');
const blank=()=>({id:null,text:'',source:0,status:0});
let data={notes:[],requirements:[],note:blank(),requirement:blank(),nextNote:1,nextRequirement:1};
let page='interview', saved=true;
try{
  const raw=localStorage.getItem(key);
  if(raw) {
    const stored=JSON.parse(raw);
    if(![stored.notes,stored.requirements].every(list=>Array.isArray(list)&&list.every(r=>Number.isSafeInteger(r.id)&&typeof r.text==='string'))||
       ![stored.note,stored.requirement].every(d=>typeof d?.text==='string'&&(d.id===null||Number.isSafeInteger(d.id))))throw Error('Invalid notebook');
    data=stored;
  }
}catch{saved=false;}
const btn=(act,text,style='',symbol='',attrs='')=>`<button class="btn ${style}" data-act="${act}" ${attrs}>${symbol?icon(symbol,16):''}${text}</button>`;
const link=(act,text,id)=>`<button class="textlink" data-act="${act}" data-id="${id}">${text}</button>`;
function storageState(){
  return `${icon(saved?'check':'alert',15)}${saved?'Saved locally':'Session only'}`;
}
function persist(){
  try{localStorage.setItem(key,JSON.stringify(data));saved=true;}catch{saved=false;}
  $('storage').innerHTML=storageState();
}
function intro(){
  return `<div class="host">
    ${plant()}
    <div class="host-copy">
      <div class="host-name"><div class="initials">DB</div><div><h2>Dana Brooks</h2><div>Manufacturing Manager</div></div></div>
      <p>“We’re preparing for an ERP rollout at our Winnipeg plant. I want to make sure it works for the people on the floor.”</p>
    </div>
  </div>`;
}
function list(kind,review=false){
  const notes=kind==='note', rows=data[kind+'s'];
  if(!rows.length)return '';
  return `<section class="card entries">${rows.map(row=>`<div class="entry">
    <div class="line">
      <div class="entry-name">${notes?'Note '+row.id:formatId(row.id)}
      ${notes?'':`<span class="badge ${['blue','green','amber'][row.status]}">${states[row.status]}</span>`}</div>
      ${link('edit-'+kind,'Edit',row.id)}
    </div>
    <p>${escapeText(row.text)}</p>
    ${notes||!row.source?'':review?`<details><summary>Source · Note ${row.source}</summary><p>${escapeText(data.notes.find(n=>n.id===row.source)?.text||'')}</p></details>`:`<small>Source · Note ${row.source}</small>`}
  </div>`).join('')}</section>`;
}
function editor(kind){
  const note=kind==='note', draft=data[kind], editing=draft.id!==null;
  const title=editing?'Edit '+(note?'note '+draft.id:formatId(draft.id)):note?'Interview notes':'New requirement';
  return `<section class="card pad editor">
    <h2><label for="draft">${title}</label></h2>
    ${editing?'':note?`<p id="hint">${data.notes.length?'Ask Dana one question at a time in the Codex chat.':'Ask Dana your first question in the Codex chat.'} Record what you learn here.</p>`:
      '<p id="hint">Describe one business need in your own words.</p>'}
    <textarea rows="4" id="draft" ${editing?'':'aria-describedby="hint"'} placeholder="${note?'What did Dana tell you?':'Write one requirement…'}">${escapeText(draft.text)}</textarea>
    ${note?'':`<div class="fields">
      <label>Interview source<select id="source">
        <option value="0">No note linked</option>
        ${data.notes.map(row=>`<option value="${row.id}" ${draft.source===row.id?'selected':''}>Note ${row.id} · ${escapeText(row.text.slice(0,75))}</option>`).join('')}
      </select></label>
      <label>Manager review<select id="status">${states.map((s,i)=>`<option value="${i}" ${draft.status===i?'selected':''}>${s}</option>`).join('')}</select></label>
    </div>`}
    <div class="actions">
      ${editing?btn('cancel','Cancel'):''}
      ${btn('save',editing?'Save changes':'Save '+kind,'primary',editing?'check':'plus',`id="save" ${draft.text.trim()?'':'disabled'}`)}
    </div>
  </section>`;
}
function interview(){
  return `<h1>Requirements interview</h1>${intro()}${editor('note')}
    ${data.notes.length?`<div class="line"><h2>Saved notes</h2>${btn('requirements','Draft requirements','small','arrow')}</div>${list('note')}`:''}`;
}
function requirements(){
  return `<h1>Business requirements</h1>
    ${data.notes.length?`<details class="card sources"><summary>Interview notes (${data.notes.length})</summary>${list('note')}</details>`:''}
    ${editor('requirement')}
    ${data.requirements.length?`<div class="line"><h2>Requirements (${data.requirements.length})</h2>${btn('review','Review','small','arrow')}</div>${list('requirement')}`:''}`;
}
function review(){
  const pending=data.requirements.filter(row=>row.status!==1).length;
  return `<h1>Manager review</h1>
    <section class="card pad review">
    ${data.requirements.length?`<h2>${data.requirements.length-pending} of ${data.requirements.length} confirmed</h2>
    <p>${pending?'Read each requirement back to Dana in the Codex chat. Use Edit to record the response.':'You marked all requirements as confirmed. You can still revise them.'}</p>`:
    `<h2>No requirements yet</h2><p>When you’re ready, bring your requirements here to review with Dana.</p>`}
    <div class="actions">${!data.requirements.length?btn('requirements','Draft requirements','primary','arrow'):''}
      ${data.notes.length||data.requirements.length||data.note.text||data.requirement.text?btn('export','Export notebook',data.requirements.length?'primary':'','receive'):''}</div>
    </section>${list('requirement',true)}`;
}
function exportText(){
  const body=['Airframe Manufacturing · Winnipeg','ERP implementation simulation','Interview with Dana Brooks, Manufacturing Manager',
    '\nBUSINESS REQUIREMENTS',...data.requirements.map(row=>`\n${formatId(row.id)} · ${states[row.status]}${row.source?' · Note '+row.source:''}\n${row.text}`),
    '\nINTERVIEW NOTES',...data.notes.map(row=>`\nNote ${row.id}\n${row.text}`),
    ...['note','requirement'].filter(k=>data[k].text.trim()).map(k=>`\nDraft ${k}\n${data[k].text}`)].join('\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
  a.download='Airframe-requirements.txt';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function render(){
  const top=`<button data-plan="project">${icon('back',16)}Project</button>`;
  $('root').innerHTML=labHeader('implementation',tabs,page,top)+`<main>
    <div class="line"><button data-plan="schedule" class="textlink">${icon('back',15)}Schedule</button><span id="storage" role="status" class="lab-state">${storageState()}</span></div>
    ${saved?'':'<p role="alert">Browser storage is unavailable. Export your notebook from Review before leaving.</p>'}
    ${({interview,requirements,review})[page]()}</main>`;
}
const current=()=>page==='interview'?'note':'requirement';
document.addEventListener('input',e=>{
  if(e.target.id!=='draft')return;
  data[current()].text=e.target.value;
  $('save').disabled=!e.target.value.trim();
  persist();
});
document.addEventListener('change',e=>{
  if(['source','status'].includes(e.target.id)){
    data.requirement[e.target.id]=Number(e.target.value);
    persist();
  }
});
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-act]');
  if(!target)return;
  const {act,id}=target.dataset;
  const kind=current();
  if(act==='export')return exportText();
  if(tabs.some(([k])=>k===act))page=act;
  else if(act==='save'){
    const draft=data[kind], rows=data[kind+'s'];
    if(!draft.text.trim())return;
    if(draft.id===null)rows.push({...draft,text:draft.text.trim(),id:kind==='note'?data.nextNote++:data.nextRequirement++});
    else rows[rows.findIndex(row=>row.id===draft.id)]={...draft,text:draft.text.trim()};
    data[kind]=blank();
    persist();
  }else if(act==='cancel'){
    data[kind]=blank();persist();
  }else if(act==='edit-note'||act==='edit-requirement'){
    const k=act==='edit-note'?'note':'requirement';
    const row=data[k+'s'].find(r=>r.id===Number(id));
    if(!row)return;
    if(data[k].id!==row.id){
      if(data[k].text.trim()&&!window.confirm('Discard the current '+k+' draft to edit this entry?'))return;
      data[k]={...row};
    }
    page=k==='note'?'interview':'requirements';
    persist();
  }else return;
  render();
  if(act.startsWith('edit-'))$('draft').focus();
  else if(act==='save')$('draft').focus({preventScroll:true});
  else window.scrollTo(0,0);
});
return render;
})();
