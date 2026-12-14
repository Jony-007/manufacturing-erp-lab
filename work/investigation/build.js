'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8');
const engine='../node_modules/sql.js/', font='../node_modules/@fontsource-variable/inter/';
const {labCase,labTitle}=require('../src/levels');
const entry=labCase('investigation');
const content={
  title:labTitle(entry.id,'SUP-117'),
  engine:read(engine+'dist/sql-wasm-inline.js'),
  font:fs.readFileSync(path.resolve(__dirname,font+'files/inter-latin-wght-normal.woff2')).toString('base64'),
  css:read('../src/app.css')+'\n'+read('../src/navigation.css')+'\n'+read('style.css'),
  art:read('../src/art.js')+'\n'+read('../src/levels.js')+'\n'+read('../src/navigation.js'),
  model:require('../src/model').querySnapshot.toString()+'\n'+read('workflow.js'),
  schema:JSON.stringify(read('records.sql')),
  app:read('app.js'),
  licenses:[read(engine+'LICENSE'),read(engine+'AUTHORS'),read(font+'LICENSE')].join('\n')
};
for (const k of ['engine','model','schema','app','art']) if(/<\/script/i.test(content[k]))throw Error(k);
const html=read('../src/index.html')
  .replace(/\{\{(\w+)\}\}/g,(_,key)=>content[key]);
const dest=path.resolve(__dirname,'../../outputs',entry.file);
fs.writeFileSync(dest,html);
console.log('Standalone case built:',fs.statSync(dest).size);
