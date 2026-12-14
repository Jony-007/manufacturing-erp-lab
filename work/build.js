'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8');
const sql = 'node_modules/sql.js/';
const font = 'node_modules/@fontsource-variable/inter/';
const files = {
  engine:read(sql+'dist/sql-wasm-inline.js'),
  font:fs.readFileSync(path.join(__dirname,font+'files/inter-latin-wght-normal.woff2')).toString('base64'),
  schema:JSON.stringify(read('src/schema.sql')),
  css:read('src/app.css')+'\n'+read('src/navigation.css'), model:read('src/model.js'), art:read('src/art.js')+'\n'+read('src/navigation.js'), app:read('src/app.js'),
  licenses:['sql.js',read(sql+'LICENSE'),read(sql+'AUTHORS'),'Inter',read(font+'LICENSE')].join('\n')
};
for (const name of ['engine','model','art','app','schema']) {
  if (/<\/script/i.test(files[name])) throw Error('Unsafe inline script in '+name);
}
const html = read('src/index.html').replace(/\{\{(\w+)\}\}/g, (_,name)=>{
  if (!(name in files)) throw Error('Missing asset '+name);
  return files[name];
});
const out = path.resolve(__dirname,'../outputs');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'Airframe-ERP.html'),html);
console.log('Built offline Airframe-ERP.html ('+Buffer.byteLength(html)+' bytes)');
