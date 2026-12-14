'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.resolve(__dirname,'../../outputs/Airframe-ERP.html'),'utf8');
const memory=new Map();
const key='airframe.level3.interview.v1';
let download;
function open(protocol='file:',blocked=false){
  const elements={},listeners={};
  const element=id=>elements[id]??={focus(){},close(){this.open=false;},showModal(){this.open=true;},classList:{add(){},remove(){}}};
  const document={
    getElementById:element,
    createElement:()=>({click(){}}),
    addEventListener:(type,fn)=>(listeners[type]??=[]).push(fn)
  };
  const localStorage={
    getItem:k=>{if(blocked)throw Error('Storage disabled');return memory.get(k);},
    setItem:(k,v)=>{if(blocked)throw Error('Storage disabled');assert.equal(k,key);memory.set(k,v);}
  };
  const location=new URL(protocol==='http:'?'http://127.0.0.1:52327/':protocol==='https:'?'https://jony-007.github.io/manufacturing-erp-lab/':'file:///lab/Airframe-ERP.html');
  const context=vm.createContext({localStorage,location,document,window:{scrollTo(){},confirm:()=>false},Blob,structuredClone,clearTimeout,
    URL:{createObjectURL:b=>{download=b;return 'blob:download';}},setTimeout(){}});
  vm.runInContext(html.match(/<script>([\s\S]+?)<\/script>/)[1],context,{timeout:2000});
  const fire=(type,target)=>listeners[type].forEach(f=>f({target}));
  return {view:()=>element('root').innerHTML,dialog:()=>element('dialog').innerHTML,click:(act,id)=>fire('click',{closest:selector=>selector==='[data-act]'?{dataset:{act,id}}:null}),
    plan:action=>fire('click',{closest:selector=>selector==='[data-plan]'?{dataset:{plan:action}}:null}),
    type:value=>fire('input',{id:'draft',value}),select:(id,value)=>fire('change',{id,value})};
}
(async()=>{
  assert.doesNotMatch(html,/fetch\(|{{\w+}}|<script[^>]*\ssrc=|<link[^>]*href="https?:|@import\s/);
  let a=open();
  assert.match(a.view(),/Airframe-Level-2.html/);
  const hosted=open('https:').view();
  for(const filename of ['Airframe-ERP.html','Airframe-Level-2.html','Airframe-Level-3.html']){
    assert.ok(hosted.includes('value="./'+filename+'"'));
  }
  assert.doesNotMatch(hosted,/value="\/level-2"/);
  assert.match(a.view(),/Production schedule/);
  assert.match(a.view(),/selected>Level 1 · Implementation/);
  assert.match(a.view(),/href="\.\/Airframe-Level-2.html">Continue to Level 2 · Guided support/);
  a.plan('compare');assert.match(a.dialog(),/Line 02 only/);
  a.plan('replay');a.plan('choice');a.plan('submit');
  assert.match(a.view(),/Manager review required/);
  a.plan('pending');a.plan('approve');
  assert.match(a.view(),/WO-1071/);
  a.plan('exit');assert.equal(memory.size,0);
  a.click('project');a.plan('notebook');
  assert.match(a.view(),/Ask Dana your first question/);
  assert.match(a.view(),/selected>Level 1 · Implementation/);
  a.click('save');assert.equal(memory.has(key),false);
  a.type('My first <note>');a=open('http:');a.plan('notebook');
  assert.match(a.view(),/value="\/level-2"/);
  assert.match(a.view(),/My first &lt;note&gt;/);
  a.click('save');a.click('requirements');
  a.type('My requirement');a.select('source','1');a.click('save');
  a.click('review');assert.match(a.view(),/Source · Note 1/);
  assert.match(a.view(),/0 of 1 confirmed/);
  a.click('edit-requirement','1');a.select('status','1');a.click('save');
  a.click('interview');a.click('edit-note','1');a.type('Revised & saved');
  a.click('save');a.type('Work in progress');a.click('edit-note','1');
  assert.equal(JSON.parse(memory.get(key)).note.text,'Work in progress');
  a=open();a.plan('notebook');a.click('review');
  assert.match(a.view(),/1 of 1 confirmed/);
  assert.match(a.view(),/Revised &amp; saved/);
  a.click('export');
  const txt=await download.text();
  for(const phrase of ['Work in progress','Revised & saved','REQ-001 · Confirmed · Note 1','My requirement'])assert.ok(txt.includes(phrase));
  const b=open('http:',true);b.plan('notebook');
  assert.match(b.view(),/Session only/);
  b.type('Temporary');b.click('save');assert.match(b.view(),/Temporary/);
  console.log('PASS: Level 1 interview, drafts, edits, source links, confirmation, export, offline storage and reload.');
})().catch(e=>{console.error(e.stack.slice(0,500));process.exitCode=1;});
