'use strict';
const vm=require('node:vm');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.resolve(__dirname,'../../outputs/Airframe-Level-3.html'),'utf8');
const memory=new Map();
async function test(phase){
  const data={},listeners={},blobs=new Map();
  const element=id=>data[id]??=( {id} );
  data.dialog={showModal(){this.open=true;},close(){this.open=false;}};
  const document={
    body:{classList:{remove(){}}},
    getElementById:id=>['count','grid'].includes(id)&&!element('root').innerHTML.includes(`id="${id}"`)?null:element(id),
    addEventListener:(id,fn)=>listeners[id]=fn
  };
  const context=vm.createContext({document,window:{scrollTo(){}},console,performance,TextEncoder,TextDecoder,
    atob,btoa,Blob,URL:{createObjectURL(blob){blobs.set('url',blob);return 'url';},revokeObjectURL(){}},
    setTimeout,clearTimeout,
    Worker:class {
      constructor(url){this.source=blobs.get(url);}
      terminate(){}
      async postMessage(data){
        const self={postMessage:out=>this.onmessage({data:out})};
        const sub=vm.createContext({self,console,performance,TextEncoder,TextDecoder,atob,btoa,Uint8Array});
        vm.runInContext(await this.source.text(),sub,{timeout:3500});
        await self.onmessage({data});
      }
    },
    localStorage:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)}
  });
  const scripts=Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi),m=>m[1]);
  assert.equal(scripts.length,2);
  element('engine').textContent=scripts[0];
  for(const src of scripts)vm.runInContext(src,context,{timeout:4000});
  await vm.runInContext('initSqlJs()',context);
  await new Promise(resolve=>setImmediate(resolve));
  const click=(act,ref)=>listeners.click({target:{closest:()=>({dataset:{act,ref}})}});
  const fill=(id,value)=>listeners.input({target:{id,value,setCustomValidity(){}}});
  const run=async query=>{
    click('sql');fill('query',query);click('run');
    for(let n=0;n<200 && !element('results').innerHTML.includes('<td>');n++)await new Promise(resolve=>setTimeout(resolve,10));
    return element('results').innerHTML;
  };
  assert.match(data.root.innerHTML,/SUP-117/);
  assert.doesNotMatch(html,/WO-1042|Transfer needed|to_transfer|Reconcile inventory/);
  assert.match(data.root.innerHTML,/WO-1057/);
  assert.match(data.root.innerHTML,/selected>Level 3 · Investigation/);
  if(phase){
    if(phase!==3)assert.match(data.root.innerHTML,/demo notebook/);
    assert.doesNotMatch(data.root.innerHTML,/id="reply"/);
    click('resolution');
    if(phase===3)assert.match(data.root.innerHTML,/demo notebook/);
    assert.match(data.root.innerHTML,/sample response/);
    if(phase===1){
      assert.match(data.root.innerHTML,/data-act="close-ticket" disabled/);
      click('reservations');
      fill('search','WO-1054');
      assert.match(data.grid.innerHTML,/Order status/);
      assert.match(data.grid.innerHTML,/Cancelled/);
      assert.equal((data.grid.innerHTML.match(/data-act="release"/g)||[]).length,1);
      fill('search','WO-1058');
      assert.doesNotMatch(data.grid.innerHTML,/data-act="release"/);
      fill('search','WO-1054');
      click('release','RS-563');
      assert.match(data.dialog.innerHTML,/112 → 160/);
      click('close');
      assert.ok(!memory.has('airframe.level2.SUP-117.v1.actions'));
      click('release','RS-563');
      click('confirm-release','RS-563');
      assert.match(data.grid.innerHTML,/Released/);
      assert.doesNotMatch(data.grid.innerHTML,/data-act="release"/);
      click('check');
      assert.equal((data.dialog.innerHTML.match(/>Ready</g)||[]).length,5);
      click('close');
      const sql=await run("SELECT on_hand,reserved,available,shortage FROM material_availability WHERE work_order='WO-1057' AND sku='CL-08'");
      assert.match(sql,/<td>176<\/td><td>16<\/td><td>160<\/td><td>0<\/td>/);
    }else if(phase===2){
      assert.match(data.root.innerHTML,/Materials available/);
      assert.match(data.root.innerHTML,/Released RS-563/);
      assert.doesNotMatch(data.root.innerHTML,/data-act="close-ticket" disabled/);
      click('close-ticket');
      assert.match(data.dialog.innerHTML,/sample response/);
      click('confirm-close');
      assert.match(data.root.innerHTML,/Closed by Alex Morgan/);
      assert.doesNotMatch(data.root.innerHTML,/data-act="close-ticket"/);
      assert.match(await run('SELECT status,resolution FROM tickets'),/<td>Closed<\/td><td>sample response<\/td>/);
    }else{
      assert.match(data.root.innerHTML,/Closed by Alex Morgan/);
      assert.match(data.root.innerHTML,/Availability verified/);
      click('activity');
      assert.match(data.grid.innerHTML,/RS-563/);
      assert.match(data.grid.innerHTML,/SUP-117 closed/);
    }
    return;
  }
  fill('notes','demo notebook');
  click('resolution');
  fill('reply','sample response');
  click('records');
  assert.match(data.root.innerHTML,/id="record-type"/);
  for(const act of ['work_orders','bom','reservations','inventory','movements','activity']){
    listeners.change({target:{id:'record-type',value:act}});
    assert.match(data.grid.innerHTML,/<td[ >]/);
    fill('search','_no_records_');
    assert.match(data.grid.innerHTML,/No matching records/);
  }
  click('records');
  click('sql');
  assert.doesNotMatch(data.root.innerHTML,/SELECT \*/);
  fill('query','SELECT id FROM tickets');
  click('run');
  for(let n=0;n<200 && !element('results').innerHTML.includes('<td>');n++)await new Promise(resolve=>setTimeout(resolve,10));
  assert.ok(data.results.innerHTML.includes('<td>SUP-117</td>'));
}
(async()=>{
  for(const phase of [0,1,2,3])await test(phase);
  console.log('PASS: standalone case, original drafts, search, controls, SQL snapshots, action log, closure and reload.');
})().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1;});
