'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const M=require('./planning')();
const {caseChoices,caseReport}=require('./brief');
const {planningSnapshot,planningQueries}=require('./snapshot');
const supervisor=(s,action)=>M.apply(s,action,'Supervisor');
const submit=(s,change)=>supervisor(s,{type:'submit',change});
const approve=s=>M.apply(s,{type:'approve'},'Manager');
const balance=(s,k='AL-12')=>M.stock(s).find(m=>m.sku===k);
const standard=()=>({type:'create',order:{...M.rush(),priority:'Standard',qty:12,ref:'SO-99'}});
test('Three what-if plans leave live orders alone and preserve the running job',()=>{
  const cases=caseChoices(M);
  assert.deepEqual(cases.map(c=>c.late.length),[2,2,0]);
  assert.deepEqual(cases.map(c=>M.stamp(c.result.target.to)),['2026-12-14 15:50','2026-12-15 09:35','2026-12-14 15:50']);
  assert.equal(cases[2].result.target.run,500);
  assert.equal(cases[2].result.target.change,30);
  assert.equal(cases[2].result.next.orders.find(j=>j.id==='WO-1061').line,3);
  assert.equal(M.schedule(M.example()).length,11);
  assert.match(caseReport(M),/WO-1061, WO-1065/);
  for(const x of cases)assert.equal(x.result.after.find(j=>j.id==='WO-1062').from,360);
});
test('A submitted priority change is not applied until approved and cannot be approved by a supervisor',()=>{
  const original=M.initial(),proposed=submit(original,M.options()[2]);
  assert.deepEqual(original,M.initial());
  assert.deepEqual(M.stock(original),M.stock(proposed));
  assert.deepEqual(M.schedule(original),M.schedule(proposed));
  assert.throws(()=>supervisor(proposed,{type:'progress',id:'WO-1061',done:2}),/pending/);
  assert.throws(()=>supervisor(proposed,{type:'approve'}),/Manager/);
  assert.throws(()=>submit(proposed,standard()),/open approval/);
  assert.deepEqual(M.apply(proposed,{type:'reject'},'Manager').orders,original.orders);
  const active=approve(proposed);
  assert.equal(balance(active).free,14400);
  assert.equal(active.events.length,2);
  assert.ok(active.events[0].impacts.some(x=>x.includes('SO-3616')));
  assert.throws(()=>approve(active),/No proposal/);
  const next=submit(active,{type:'update',id:'WO-1071',line:1,priority:'Standard'});
  assert.ok(next.pending);
  assert.throws(()=>submit(active,{type:'update',id:'WO-1062',line:1,priority:'Rush'}),/queued/);
});
test('No overlap, closed hours, breaks or service windows in a worked plan',()=>{
  const plan=M.example(),rows=M.schedule(plan);
  for(const l of M.lines){
    let last=0;
    for(const r of rows.filter(j=>j.line===l)){
      let minutes=0;
      for(const s of r.segments){
        assert.ok(s.from>=last&&s.to>s.from);
        assert.ok(M.working(plan,l,Math.floor(s.from/1440)).some(([a,b])=>s.from>=a&&s.to<=b));
        last=s.to;minutes+=s.to-s.from;
      }
      assert.equal(minutes,r.run+r.change);
    }
  }
  const capacity=(l,d)=>M.working(plan,l,d).reduce((n,[a,b])=>n+b-a,0);
  assert.equal(capacity(1,0),840);
  assert.equal(capacity(1,1),750);
  assert.equal(capacity(2,0),720);
  assert.equal(capacity(3,2),660);
});
test('Saturday requires manager approval, advances backlogged work and leaves Sunday closed',()=>{
  const s=submit(M.example(),{type:'create',order:{...standard().order,kind:'CD',qty:500,rate:3}});
  const prior=M.schedule(s).find(o=>o.id==='WO-1072');
  const req=submit(s,{type:'saturday',day:5});
  assert.equal(M.working(req,1,5).length,0);
  const ok=approve(req);
  assert.equal(M.working(ok,1,5).reduce((n,[a,b])=>n+(b-a),0),840);
  assert.equal(M.working(ok,1,6).length,0);
  assert.ok(M.schedule(ok).find(o=>o.id==='WO-1072').to<prior.to);
  assert.throws(()=>submit(ok,{type:'saturday',day:5}));
});
test('Tooling, stock, receipts and order entry controls',()=>{
  const s=M.initial();
  const so=standard();
  assert.throws(()=>submit(s,{...so,order:{...so.order,line:3}}),/tooling/);
  assert.throws(()=>submit(s,{...so,order:{...so.order,qty:0}}),/whole/);
  assert.throws(()=>submit(s,{...so,order:{...so.order,ref:''}}),/reference/);
  assert.throws(()=>supervisor(s,{type:'receive',sku:'AL-12',amount:15}));
  const big={type:'create',order:{...so.order,qty:245}};
  assert.throws(()=>submit(s,big),/Insufficient/);
  const received=supervisor(s,{type:'receive',sku:'AL-12',amount:100});
  assert.equal(balance(submit(received,big)).free,0);
  const custom={type:'create',order:{...so.order,kind:'CU',rate:11,setup:65,custom:'Special',line:3,ref:'Stock'}};
  const checked=submit(s,custom);
  const last=M.schedule(checked).find(j=>j.id==='WO-1071');
  assert.equal(last.run,132);assert.equal(last.change,65);
  assert.equal(balance(checked,'STL-001').free,balance(s,'STL-001').free-2400);
  assert.equal(submit(s,so).pending,null);
  assert.equal(submit(s,{type:'update',id:'WO-1061',line:3,priority:'Standard'}).pending,null);
});
test('Progress consumes stock once and never interrupts a running job',()=>{
  const s=M.example(),action={type:'progress',id:'WO-1071',done:13};
  const p=supervisor(s,action);
  assert.equal(balance(p).hand,balance(s).hand-1300);
  assert.equal(balance(p).free,balance(s).free);
  assert.equal(balance(p,'CT-01').hand,balance(s,'CT-01').hand-325);
  assert.throws(()=>supervisor(p,action));
  assert.throws(()=>supervisor(p,{...action,id:'WO-1065'}));
  assert.throws(()=>supervisor(p,{...action,done:101}));
  const closed=supervisor(p,{...action,done:100});
  assert.equal(balance(closed).free,balance(s).free);
  assert.equal(M.schedule(closed).find(r=>r.line===1).change,30);
  assert.throws(()=>supervisor(closed,action));
});
test('SQLite totals reconcile independently with the planner after issue and approval',async()=>{
  const SQL=await require('sql.js')();
  const schema=fs.readFileSync(require.resolve('./records.sql'),'utf8');
  const current=supervisor(M.example(),{type:'progress',id:'WO-1071',done:17});
  const bytes=planningSnapshot(SQL,schema,M,current);
  const db=new SQL.Database(bytes);
  try{
    for(const text of Object.values(planningQueries))assert.ok(db.exec(text)[0].values.length>0);
    for(const m of M.stock(current)){
      const row=db.exec(`SELECT on_hand,reserved,available FROM balances WHERE sku='${m.sku}'`)[0].values[0];
      assert.deepEqual(row,[m.hand/100,m.reserved/100,m.free/100]);
    }
    assert.equal(db.exec("SELECT count(*) FROM promises WHERE outlook='Late'")[0].values[0][0],0);
  }finally{db.close();}
});
