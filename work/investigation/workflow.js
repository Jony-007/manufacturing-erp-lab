'use strict';

// Rebuild the fictional case from its original records and confirmed browser actions.
// Keep the draft key independent so the original notes and SQL survive this upgrade.
function caseWorkflow(db,storage,key){
  const logKey=key+'.actions';
  let persisted=null, actions=[];
  function rows(sql,params=[]){
    const stmt=db.prepare(sql);
    try{
      const result=[];
      stmt.bind(params);
      while(stmt.step())result.push(stmt.getAsObject());
      return result;
    }finally{stmt.free();}
  }
  const current=()=>rows('SELECT * FROM tickets')[0];
  const checks=()=>rows(`SELECT m.* FROM material_availability m
      JOIN tickets t ON t.work_order=m.work_order ORDER BY m.sku`);
  const ready=()=>{
    const list=checks();
    return list.length>0 && list.every(r=>r.shortage===0);
  };
  const reservations=()=>rows(`SELECT * FROM reservation_details
    ORDER BY CASE WHEN order_status='Cancelled' AND state='Active' THEN 0
                  WHEN state='Active' THEN 1 ELSE 2 END,ref`);
  function preview(ref){
    const item=rows('SELECT * FROM reservation_details WHERE ref=?',[ref])[0];
    if(!item || item.state!=='Active' || item.order_status!=='Cancelled')
      throw Error('Only active reservations on cancelled work orders can be released.');
    const line=rows(`SELECT i.on_hand, i.on_hand-COALESCE(SUM(r.qty),0) AS free
      FROM inventory i LEFT JOIN reservations r ON r.location=i.location AND r.sku=i.sku AND r.state='Active'
      WHERE i.location=? AND i.sku=? GROUP BY i.location,i.sku`,[item.location,item.sku])[0];
    if(!line)throw Error('Inventory record unavailable.');
    return {...item,...line};
  }
  function log(at,order,body){
    const eventTime=new Date(at).toLocaleString('en-CA',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
    db.run(`INSERT INTO activity(event_id,recorded,work_order,event,operator)
      SELECT 'EV-' || (MAX(CAST(substr(event_id,4) AS INTEGER))+1),?,?,?,'Alex Morgan' FROM activity`,
      [eventTime,order,body]);
  }
  function apply(action){
    const t=current();
    if(t.status!=='Open') throw Error('Ticket already closed.');
    if(action.kind==='release'){
      const row=preview(action.ref);
      db.run(`UPDATE reservations SET state='Closed', released_at=?
             WHERE ref=? AND state='Active' AND work_order IN
                 (SELECT id FROM work_orders WHERE status='Cancelled')`,[action.at,row.ref]);
      if(db.getRowsModified()!==1) throw Error('The reservation is no longer eligible.');
      log(action.at,row.work_order,`Released ${row.ref} · ${row.qty} ${row.uom} ${row.sku} · ${row.location} · ${t.id}`);
    }else if(action.kind==='close'){
      if(!ready())throw Error('Availability check failed. The ticket is still open.');
      if(!action.reply?.trim())throw Error('Write a reply before closing the ticket.');
      db.run(`UPDATE tickets SET status='Closed',resolution=?,closed_at=? WHERE id=? AND status='Open'`,
        [action.reply.trim(),action.at,t.id]);
      if(db.getRowsModified()!==1)throw Error('The ticket is no longer open.');
      log(action.at,t.work_order,`Availability verified · ${t.id} closed`);
    }else throw Error('Unknown case action.');
  }
  function commit(action){
    action={...action,at:new Date().toISOString()};
    if(storage && storage.getItem(logKey)!==persisted)
      throw Error('This case changed in another tab. Refresh before continuing.');
    const next=JSON.stringify([...actions,action]);
    db.run('BEGIN');
    try{
      apply(action);
      if(storage)storage.setItem(logKey,next);
      db.run('COMMIT');
    }catch(e){
      db.run('ROLLBACK');
      throw e;
    }
    actions.push(action);
    persisted=next;
  }
  persisted=storage?.getItem(logKey)??null;
  actions=JSON.parse(persisted??'[]');
  actions.forEach(apply);
  return {current,checks,ready,reservations,preview,
    release:ref=>commit({kind:'release',ref}),
    close:reply=>commit({kind:'close',reply}),
    history:()=>rows("SELECT * FROM activity WHERE operator='Alex Morgan' ORDER BY event_id")};
}
if(typeof module!=='undefined')module.exports={caseWorkflow};
