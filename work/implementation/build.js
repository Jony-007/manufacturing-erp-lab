'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const font='../node_modules/@fontsource-variable/inter/';
const sql='../node_modules/sql.js/';
const {labCase,labTitle}=require('../src/levels');
const entry=labCase('implementation');
const files={
  title:labTitle(entry.id,'Production schedule'),
  engine:read(sql+'dist/sql-wasm-inline.js'),schema:JSON.stringify(read('records.sql')),
  model:require('../src/model').querySnapshot.toString()+'\n'+['planning.js','snapshot.js','brief.js'].map(read).join('\n'),
  font:fs.readFileSync(path.join(__dirname,font+'files/inter-latin-wght-normal.woff2')).toString('base64'),
  css:['../src/app.css','../src/navigation.css','style.css','planner.css'].map(read).join('\n'),
  art:read('../src/art.js').split('// Project the square')[0]+'\n'+read('../src/levels.js')+'\n'+read('../src/navigation.js')+'\n'+read('plant.js'),
  app:['app.js','planner.js'].map(read).join('\n'),licenses:[read(sql+'LICENSE'),read(sql+'AUTHORS'),'Inter',read(font+'LICENSE')].join('\n')
};
if(/<\/script/i.test(files.engine+files.app+files.art+files.model+files.schema))throw Error('Unsafe inline script');
const html=read('../src/index.html')
  .replace(/\{\{(\w+)\}\}/g,(_,name)=>{
    if(!(name in files))throw Error('Missing asset '+name);
    return files[name];
  });
const out=path.resolve(__dirname,'../../outputs');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,entry.file),html);
fs.writeFileSync(path.join(out,'Airframe-Implementation.md'),require('./brief').caseReport(require('./planning')()));
require('sql.js')().then(SQL=>{
  const model=require('./planning')();
  const buffer=require('./snapshot').planningSnapshot(SQL,read('records.sql'),model,model.example());
  fs.writeFileSync(path.join(out,'Airframe-production.sqlite'),buffer);
}).catch(e=>{console.error(e);process.exitCode=1;});
console.log('Built '+entry.file+' ('+Buffer.byteLength(html)+' bytes)');
