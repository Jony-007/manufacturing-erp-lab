'use strict';
const planningQueries={
  'Free inventory':`SELECT material, on_hand, reserved, available, uom
FROM balances
ORDER BY material;`,
  'Allocations':`SELECT work_order, line, material, a.reserved, uom
FROM allocations a
JOIN inventory i ON i.sku = a.sku
ORDER BY work_order, material;`,
  'Target dates':`SELECT id, line, finish_at, target, outlook
FROM promises
ORDER BY finish_at;`,
  'Line activity':`SELECT work_order, line, operation, start_at, finish_at
FROM operations
ORDER BY line, start_at;`,
  'Decision history':`SELECT event, actor, decision, sales_impact
FROM activity
ORDER BY event DESC;`
};
function planningSnapshot(SQL,schema,model,plan){
  const db=new SQL.Database();
  try{
    db.run(schema);
    const rows=model.schedule(plan), stamp=model.stamp;
    for(const o of plan.orders){
      const r=rows.find(j=>j.id===o.id);
      db.run('INSERT INTO work_orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [o.id,o.ref,o.kind,model.title(o),o.qty,o.done,model.name(o.line),o.priority,r?o.running?'Running':'Queued':'Completed',
         r?.change??0,o.rate,r?stamp(r.from):null,r?stamp(r.to):null,stamp(o.due)]);
      for(const seg of r?.segments||[])db.run('INSERT INTO operations VALUES (?,?,?,?,?)',[o.id,model.name(o.line),seg.type,stamp(seg.from),stamp(seg.to)]);
    }
    for(const m of model.stock(plan)){
      db.run('INSERT INTO inventory VALUES (?,?,?,?,?,?)',[m.sku,m.label,m.uom,m.opening/100,(plan.receipts[m.sku]||0)/100,m.hand/100]);
      for(const kind of Object.keys(model.products)){
        const n=model.needed({kind},m);
        if(n)db.run('INSERT INTO bom VALUES (?,?,?)',[kind,m.sku,n/100]);
      }
    }
    for(const e of plan.events)db.run('INSERT INTO activity VALUES (?,?,?,?,?,?)',[e.id,e.role,e.text,e.when,e.impacts.join('\n'),Number(!!e.example)]);
    return db.export();
  }finally{db.close();}
}
if(typeof module!=='undefined')module.exports={planningSnapshot,planningQueries};
