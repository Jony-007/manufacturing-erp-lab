'use strict';
// Run both final inline scripts with no network APIs. Capture the Blob payloads
// created by the app, independently of a browser's download permissions.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.resolve(__dirname,'../../outputs/Airframe-Level-2.html'),'utf8');

async function start(store) {
  const listeners={}, downloads={}, blobs=new Map();
  const elements={
    root:{}, engine:{}, dialog:{open:false,close(){this.open=false;},showModal(){this.open=true;}},
    toast:{classList:{add(){},remove(){}}}, amount:{valueAsNumber:0,validity:{valid:true}},
    posting:{dataset:{}},projection:{},note:{}
  };
  const document={
    body:{classList:{remove(){}}},
    getElementById:id=>elements[id],
    addEventListener:(event,callback)=>{listeners[event]=callback;},
    createElement(tag) {
      assert.equal(tag,'a');
      return {click(){downloads[this.download]=blobs.get(this.href);}};
    }
  };
  const context=vm.createContext({
    document, window:{scrollTo(){}}, console, performance, TextEncoder, TextDecoder,
    atob,btoa,Blob,URL:{
      createObjectURL(blob){const id='blob:'+blobs.size;blobs.set(id,blob);return id;},
      revokeObjectURL(id){blobs.delete(id);}
    },
    setTimeout(){return 1;},clearTimeout(){},
    localStorage:{
      getItem:key=>store.get(key)??null,
      setItem:(key,value)=>store.set(key,value)
    }
  });
  const scripts=Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi),m=>m[1]);
  assert.equal(scripts.length,2);
  elements.engine.textContent=scripts[0];
  for(const src of scripts) vm.runInContext(src,context,{timeout:5000});
  await vm.runInContext('initSqlJs()',context);
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(elements.root.innerHTML,/WO-1042/);
  assert.match(elements.root.innerHTML,/selected>Level 2 · Guided support/);
  const click=(act,sku)=>listeners.click({target:{closest(){return {dataset:{act,sku}};}}});
  const post=(kind,sku,n)=>{
    elements.posting.dataset={kind,sku};
    elements.amount.valueAsNumber=n;
    click(kind==='Receipt'?'receive':'transfer',sku);
    assert.match(elements.dialog.innerHTML,/Post (receipt|transfer)/);
    listeners.submit({target:{id:'posting',dataset:{kind,sku}},preventDefault(){}});
  };
  return {elements,click,post,downloads};
}
test('standalone build embeds Inter, sql.js and the scenario',async()=>{
  assert.match(html,/font\/woff2;base64,d09GM/);
  assert.doesNotMatch(html,/<script[^>]*\ssrc=|<link[^>]*href="https?:|@import\s/);
  const {elements}=await start(new Map());
  assert.match(elements.root.innerHTML,/Transfer 15 steel sheets/);
  assert.match(elements.root.innerHTML,/Receive 80 screws/);
});
test('standalone run exports a completed case and a restorable database, then resets',async()=>{
  const storage=new Map();
  const a=await start(storage);
  a.post('Transfer','STL-001',15);
  a.click('verify');
  assert.match(a.elements.dialog.innerHTML,/Work order on hold/);
  a.click('close');
  a.post('Receipt','SCR-003',80);
  const {elements,click,downloads}=await start(storage);
  assert.match(elements.root.innerHTML,/Awaiting verification/);
  click('verify');
  assert.match(elements.dialog.innerHTML,/Ready for production/);
  click('tickets');
  elements.note.value=elements.root.innerHTML.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/)[1];
  click('resolve');
  assert.match(elements.root.innerHTML,/Resolved by Alex Morgan/);
  assert.match(elements.root.innerHTML,/href="\.\/Airframe-Level-3.html">Continue to Level 3 · Investigation/);
  for(const type of ['report','database']) {click('export');click(type);}
  const text=await downloads['WO-1042-SUP-108.txt'].text();
  for(const expected of ['GR-0007','TR-0006','Ready for production','SUP-108','Resolved',
      '15 steel sheets','80 screws','PO-2086','RECONCILIATION QUERY']) assert.ok(text.includes(expected));
  const bytes=new Uint8Array(await downloads['Airframe-WO-1042.sqlite'].arrayBuffer());
  const SQL=await require('sql.js/dist/sql-wasm-inline.js')();
  const db=new SQL.Database(bytes);
  assert.equal(db.exec('PRAGMA integrity_check')[0].values[0][0],'ok');
  assert.equal(db.exec('SELECT resolution FROM tickets')[0].values[0][0],elements.note.value);
  assert.equal(db.exec('SELECT COUNT(*) FROM movements')[0].values[0][0],7);
  db.close();
  click('reset');
  click('confirm-reset');
  assert.match(elements.root.innerHTML,/On hold/);
  assert.match(elements.root.innerHTML,/Transfer 15 steel sheets/);
  assert.match(elements.root.innerHTML,/Receive 80 screws/);
});
