'use strict';
function labUrl(entry){
  const preview=typeof location!=='undefined' && location.hostname==='127.0.0.1' && location.port==='52327';
  return preview?entry.route:'./'+entry.file;
}
function nextLevel(id){
  const next=labLevels[labCase(id).level];
  if(!next)return '';
  return `<a class="next-level" href="${labUrl(next)}">Continue to Level ${next.level} · ${next.name} ${icon('arrow',16)}</a>`;
}
function labHeader(id, tabs, current, right=''){
  const {level,name}=labCase(id);
  return `<div class="labbar">
    <div class="labline">
      <div class="wordmark">${brand()}<span>Airframe</span></div>
      <div class="labpicker">
        <span>Level ${level}<span class="long-level"> · ${name}</span></span>${icon('down',16)}
        <select aria-label="Switch level" id="choose-level">
          ${labLevels.map(item=>`<option value="${labUrl(item)}" ${level===item.level?'selected':''}>Level ${item.level} · ${item.name}</option>`).join('')}
        </select>
      </div>
      <div class="labtools">${right}</div>
    </div>
    <div class="taskline" role="navigation" aria-label="Level ${level} workspace">
      ${tabs.map(([action,title,symbol],i)=>`<button data-act="${action}" ${current===action?'aria-current="page"':''}>
        ${symbol?icon(symbol,16):`<span class="step-index">${i+1}</span>`}${title}</button>`).join('')}
    </div></div>`;
}
document.addEventListener('change',event=>{
  if(event.target.id==='choose-level'){
    const destination=event.target.value;
    const original=event.target.querySelector('option[selected]');
    if(original)event.target.value=original.value;
    window.location.assign(destination);
  }
});
