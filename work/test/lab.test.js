'use strict';
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {openLab,queries,querySnapshot} = require('../src/model.js');
const schema=fs.readFileSync(path.join(__dirname,'../src/schema.sql'),'utf8');
let SQL;
before(async()=>{ SQL=await require('sql.js/dist/sql-wasm-inline.js')({useOldExtensionFunctions:false}); });
function fixture(t,bytes) {
  const lab=openLab(SQL,schema,bytes);
  t.after(()=>lab.close());
  return lab;
}
test('BOM for 50 units reconciles the four items by location',t=>{
  const lab=fixture(t);
  assert.equal(lab.order().qty,50);
  assert.equal(lab.order().status,'On hold');
  assert.deepEqual(querySnapshot(SQL,lab.snapshot(),queries['Reconcile inventory']).rows,[
    ['Steel sheets',100,85,15,100,15,0],
    ['Brackets',200,200,0,200,0,0],
    ['Screws',500,420,0,420,0,80],
    ['Paint',20,25,0,25,0,0]
  ]);
  assert.equal(lab.verify(),false);
  assert.equal(lab.checks()[0].ready_count,2);
  assert.throws(()=>lab.record('Too soon',true));
});
test('transfer preserves stock, receipt adds stock, and verification clears the hold',t=>{
  const lab=fixture(t);
  lab.post('Transfer','STL-001',15);
  const steel=lab.materials()[0];
  assert.deepEqual([steel.on_line,steel.reserve,steel.total_stock],[100,0,100]);
  assert.equal(lab.verify(),false);
  assert.equal(lab.checks()[0].ready_count,3);
  lab.post('Receipt','SCR-003',80);
  assert.equal(lab.materials()[2].total_stock,500);
  assert.equal(lab.purchase().outstanding,0);
  assert.equal(lab.order().status,'Awaiting verification');
  assert.throws(()=>lab.record('Too soon',true));
  assert.equal(lab.verify(),true);
  assert.equal(lab.order().status,'Ready for production');
  assert.equal(lab.ledger().length,7);
  assert.deepEqual(lab.materials().map(r=>r.on_line),[100,200,500,25]);
});
test('partial postings in either order reconcile exactly once',t=>{
  const lab=fixture(t);
  lab.post('Receipt','SCR-003',60);
  lab.post('Transfer','STL-001',3);
  assert.equal(lab.purchase().outstanding,20);
  assert.equal(lab.materials()[0].to_transfer,12);
  assert.equal(lab.materials()[2].shortage,20);
  assert.throws(()=>lab.post('Receipt','SCR-003',21));
  assert.equal(lab.verify(),false);
  lab.post('Receipt','SCR-003',20);
  assert.equal(lab.verify(),false);
  lab.post('Transfer','STL-001',12);
  assert.equal(lab.verify(),true);
  assert.throws(()=>lab.post('Transfer','STL-001',1));
  assert.throws(()=>lab.post('Receipt','SCR-003',1));
  assert.equal(lab.ledger().length,9);
  assert.match(lab.resolution(),/15 steel sheets/);
  assert.match(lab.resolution(),/80 screws/);
});
test('invalid transactions roll back with no movement',t=>{
  const lab=fixture(t);
  for(const [kind,sku,n] of [
    ['Receipt','STL-001',15],['Transfer','SCR-003',80],['Transfer','STL-001',16],
    ['Receipt','SCR-003',81],['Transfer','STL-001',0],['Transfer','STL-001',-1],
    ['Transfer','STL-001',3.5],['Transfer','STL-001',NaN],['Opening','SCR-003',1],
    ['Receipt','SCR-003','80'],['Receipt','XXX-000',2]
  ]) assert.throws(()=>lab.post(kind,sku,n));
  assert.equal(lab.ledger().length,5);
  assert.equal(lab.purchase().outstanding,80);
});
test('ticket notes, verification, and resolution persist in an exported SQLite database',t=>{
  const lab=fixture(t);
  lab.record("Maya's stock count matches.");
  lab.post('Transfer','STL-001',15);
  lab.post('Receipt','SCR-003',80);
  lab.verify();
  assert.throws(()=>lab.record('   ',true));
  const resolution=lab.resolution();
  lab.record(resolution,true);
  const restored=fixture(t,lab.snapshot());
  assert.equal(restored.ticket().resolution,resolution);
  assert.ok(restored.ticket().resolved_at);
  assert.equal(restored.notes()[0].body,"Maya's stock count matches.");
  assert.equal(restored.verified(),true);
  assert.throws(()=>restored.record('Duplicate resolution',true));
  const db=new SQL.Database(restored.snapshot());
  assert.equal(db.exec('PRAGMA integrity_check')[0].values[0][0],'ok');
  assert.deepEqual(db.exec('PRAGMA foreign_key_check'),[]);
  db.close();
});
test('all presets work read-only and manual writes are rejected',t=>{
  const lab=fixture(t);
  const run=sql=>querySnapshot(SQL,lab.snapshot(),sql);
  for(const sql of Object.values(queries)) assert.ok(run(sql).rows.length);
  assert.throws(()=>run('UPDATE tickets SET resolution = 1'));
  assert.throws(()=>run('WITH x AS (SELECT 1) DELETE FROM movements'));
  assert.throws(()=>run('SELECT 1; DELETE FROM movements'));
  assert.equal(run('SELECT * FROM movements').rows.length,5);
  assert.equal(run('SELECT * FROM movements WHERE 1=0').rows.length,0);
  assert.equal(run('SELECT 1 FROM movements, items, bom, inventory').truncated,true);
});
