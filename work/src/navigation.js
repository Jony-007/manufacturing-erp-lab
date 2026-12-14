'use strict';
function labHeader(level, tabs, current, right=''){
  const levels=['Guided support','Investigation','Implementation'];
  // Only the local Node preview provides extensionless routes. Keep static links
  // relative so both file downloads and project sites work in a subdirectory.
  const preview=typeof location!=='undefined' && location.hostname==='127.0.0.1' && location.port==='52327';
  const urls=preview ? ['/','/level-2','/level-3'] : ['./Airframe-ERP.html','./Airframe-Level-2.html','./Airframe-Level-3.html'];
  return `<div class="labbar">
    <div class="labline">
      <div class="wordmark">${brand()}<span>Airframe</span></div>
      <div class="labpicker">
        <span>Level ${level}<span class="long-level"> · ${levels[level-1]}</span></span>${icon('down',16)}
        <select aria-label="Switch level" id="choose-level">
          ${levels.map((name,i)=>`<option value="${urls[i]}" ${level===i+1?'selected':''}>Level ${i+1} · ${name}</option>`).join('')}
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
