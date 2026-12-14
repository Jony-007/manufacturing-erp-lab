'use strict';
const assert = require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {labLevels}=require('../src/levels');
const read=p=>fs.readFileSync(path.resolve(__dirname,p),'utf8');
const code=read('../src/levels.js')+'\n'+read('../src/navigation.js');
const stages=['Implementation','Guided support','Investigation'];
const files=['Airframe-ERP.html','Airframe-Level-2.html','Airframe-Level-3.html'];
test('Implementation, guided support and investigation stay in order on all three hosts',()=>{
  assert.deepEqual(labLevels.map(l=>l.name),stages);
  assert.deepEqual(labLevels.map(l=>l.file),files);
  const destinations=['/','/level-2','/level-3'];
  for(const [index,stage] of labLevels.entries()){
    const html=read('../../outputs/'+files[index]);
    assert.ok(html.includes(`· Level ${index+1} · Airframe ERP</title>`));
    for(const base of ['https://jony-007.github.io/manufacturing-erp-lab/','file:///demo/','http://127.0.0.1:52327/']){
      const location=new URL(base);
      const ctx=vm.createContext({location,document:{addEventListener(){}},brand:()=>'',icon:()=>'',id:stage.id});
      const [nav,next]=vm.runInContext(code+'\n;[labHeader(id,[]),nextLevel(id)]',ctx);
      const options=Array.from(nav.matchAll(/<option value="([^"]+)" (selected)?>([^<]+)<\/option>/g));
      assert.equal(options.length,3);
      options.forEach((m,i)=>{
        const expected=base.startsWith('http:')?destinations[i]:'./'+files[i];
        assert.equal(m[1],expected);
        assert.equal(Boolean(m[2]),i===index);
        assert.equal(m[3],`Level ${i+1} · ${stages[i]}`);
      });
      if(index===2)assert.equal(next,'');
      else assert.ok(next.includes('href="'+options[index+1][1]+'"'));
    }
  }
});
