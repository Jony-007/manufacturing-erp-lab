'use strict';
// Keep display order independent of the case identifiers used by browser storage.
const labLevels = [
  {id:'implementation', name:'Implementation', file:'Airframe-ERP.html'},
  {id:'support', name:'Guided support', file:'Airframe-Level-2.html'},
  {id:'investigation', name:'Investigation', file:'Airframe-Level-3.html'}
].map((entry,index)=>({...entry,level:index+1,route:index?'/level-'+(index+1):'/'}));

function labCase(id){
  const entry=labLevels.find(item=>item.id===id);
  if(!entry)throw Error('Unknown lab case '+id);
  return entry;
}
function labTitle(id,title){
  const entry=labCase(id);
  return title+' · Level '+entry.level+' · Airframe ERP';
}
if(typeof module!=='undefined')module.exports={labLevels,labCase,labTitle};
