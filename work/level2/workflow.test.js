'use strict';
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {caseWorkflow}=require('./workflow');
const schema=fs.readFileSync(path.join(__dirname,'records.sql'),'utf8');
let SQL;
before(async()=>{SQL=await require('sql.js/dist/sql-wasm-inline.js')({useOldExtensionFunctions:false});});
function open(t,storage=null){
  const db=new SQL.Database();
  t.after(()=>db.close());
  db.run(schema);
  const flow=caseWorkflow(db,storage,'test');
  return {flow,db};
}
test('only an active reservation against a cancelled order can be released',t=>{
  const {flow}=open(t);
  for(const ref of ['RS-568','RS-563x','RS-561','RS-553','RS-558'])assert.throws(()=>flow.release(ref));
  assert.equal(flow.history().length,0);
  assert.throws(()=>flow.close('Resolved'));
  assert.equal(flow.ready(),false);
  assert.equal(flow.current().status,'Open');
  assert.deepEqual(flow.checks().filter(r=>r.shortage>0).map(r=>[r.sku,r.shortage]),[['CL-08',32]]);
});
test('freeing stock changes availability only and protects valid commitments',t=>{
  const {flow,db}=open(t);
  const view=()=>db.exec('SELECT * FROM inventory ORDER BY location,sku')[0].values;
  const stock=view();
  const other=flow.reservations().find(r=>r.ref==='RS-568');
  flow.release('RS-563');
  assert.throws(()=>flow.release('RS-563'));
  assert.equal(flow.history().length,1);
  assert.deepEqual(stock,view());
  assert.equal(flow.checks().length,5);
  assert.equal(flow.ready(),true);
  assert.deepEqual(flow.reservations().find(r=>r.ref==='RS-568'),other);
  assert.equal(flow.checks().find(r=>r.sku==='CL-08').available,160);
  assert.throws(()=>flow.close('   '));
  flow.close('Please retry the release.');
  assert.throws(()=>flow.close('Second attempt'));
  assert.equal(flow.current().status,'Closed');
  assert.equal(flow.history().length,2);
  assert.equal(db.exec("SELECT status FROM work_orders WHERE id='WO-1057'")[0].values[0][0],'Planned');
});
test('stale tabs cannot overwrite changes and failed storage writes roll back',t=>{
  let saved=null;
  const storage={getItem:()=>saved,setItem:(_,s)=>{saved=s;}};
  const first=open(t,storage), second=open(t,storage);
  first.flow.release('RS-563');
  assert.throws(()=>second.flow.release('RS-563'),/another tab/);
  const latest=open(t,storage);
  assert.equal(latest.flow.ready(),true);
  storage.setItem=()=>{throw Error('Storage full');};
  assert.throws(()=>latest.flow.close('test'),/Storage full/);
  assert.equal(latest.flow.current().status,'Open');
  assert.equal(latest.flow.history().length,1);
});
