'use strict';
function planningModel(){
  // Integer minutes on the plant's wall clock. Day zero is Monday, 14 Dec 2026.
  const epoch=Date.UTC(2026,11,14),day=1440,start=360,end=1320;
  const dateISO=m=>new Date(epoch+Math.floor(m/day)*86400000).toISOString().slice(0,10);
  const numDate=iso=>(Date.parse(iso+'T00:00:00Z')-epoch)/60000;
  const clock=m=>String(Math.floor(m%day/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  const stamp=m=>dateISO(m)+' '+clock(m);
  const date=m=>new Date(epoch+Math.floor(m/day)*86400000).toLocaleDateString('en-CA',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'});
  const short=m=>date(m)+' · '+clock(m);
  const name=n=>'Line 0'+n;
  const products={
    CD:{title:'Ceiling diffuser',sku:'CD-600',rate:3,lines:[1,3]},
    RG:{title:'Return air grille',sku:'RG-450',rate:5,lines:[1,2]},
    CU:{title:'Custom diffuser',sku:'Custom',lines:[3]}
  };
  const lines=[1,2,3];
  const tooling=['','CD','RG','CD'];
  // Material quantities are represented in hundredths for exact fractional litres.
  const materials=[
    ['STL-001','Steel sheets','ea','CD',200,4800],
    ['BRK-002','Brackets','ea','CD',400,9000],
    ['SCR-003','Screws','ea','CD',1000,24000],
    ['PNT-004','Paint','L','CD',40,850],
    ['AL-12','Aluminum frames','ea','RG',100,920],
    ['LV-45','Louver blades','ea','RG',600,6300],
    ['CL-08','Corner clips','ea','RG',400,4200],
    ['FS-10','Machine screws','ea','RG',800,8500],
    ['CT-01','White coating','L','RG',25,250]
  ].map(([sku,label,uom,type,per,opening])=>({sku,label,uom,type,per,opening:opening*100}));
  const breaks=[[480,495],[600,630],[720,735],[960,975],[1080,1110],[1200,1215]];
  const maintenance=[[1,1,540,660],[2,0,840,960],[3,2,780,960]];
  function working(state,line,d){
    if(d%7===6 || (d%7===5&&!state.overtime.includes(d)))return [];
    let spans=[[start,end]];
    for(const [a,b] of [...breaks,...maintenance.filter(([n,date])=>n===line&&date===d).map(m=>m.slice(2))]){
      spans=spans.flatMap(([s,t])=>b<=s||a>=t?[[s,t]]:[[s,Math.min(a,t)],[Math.max(s,b),t]].filter(([l,r])=>r>l));
    }
    return spans.map(([s,t])=>[s+d*day,t+d*day]);
  }
  const order=(id,kind,qty,line,d,hr,ref,running=false)=>({
    id:'WO-'+id,kind,qty,line,due:d*day+hr*60,ref:ref?'SO-'+ref:'Stock',priority:'Standard',
    done:0,running,seq:id,rate:products[kind].rate,setup:0,custom:''
  });
  function initial(){
    return {version:1,rev:0,next:1071,seq:1071,overtime:[],pending:null,events:[],receipts:{},tools:[...tooling],
      orders:[
        order(1061,'CD',140,1,0,17,3614),
        order(1062,'RG',84,2,0,15,3615,true),
        order(1063,'CD',185,3,1,14,3616),
        order(1064,'RG',128,2,1,18,3617),
        order(1065,'CD',345,1,2,14,3618),
        order(1066,'CU',95,3,2,19,3619),
        order(1067,'RG',290,2,3,19,3620),
        order(1068,'CD',417,1,4,18,3621),
        order(1069,'CD',380,3,4,21,3622),
        order(1070,'RG',174,2,4,22,0)
      ].map(o=>o.kind==='CU'?{...o,rate:9,setup:45,custom:'CD-720 · Wide flange'}:o)};
  }
  const rush=()=>({...order(1071,'RG',100,1,0,18,3623),priority:'Rush'});
  const title=o=>o.kind==='CU'?o.custom:products[o.kind].title;
  const rank=o=>o.running?0:o.priority==='Rush'?1:2;
  const byQueue=(a,b)=>rank(a)-rank(b)||a.seq-b.seq;
  function schedule(state){
    const rows=[];
    for(const line of lines){
      let previous=state.tools[line],at=start;
      for(const job of state.orders.filter(o=>o.line===line&&o.done<o.qty).sort(byQueue)){
        const segments=[];
        const setup=job.running?0:job.kind==='CU'?job.setup:previous===job.kind?0:30;
        const run=(job.qty-job.done)*job.rate;
        function consume(left,type){
          while(left>0){
            const d=Math.floor(at/day);
            if(d>=364)throw Error('This plan exceeds the 52-week capacity limit. Reduce the quantity.');
            const slot=working(state,line,d).find(([,b])=>b>at);
            if(!slot){at=(d+1)*day+start;continue;}
            const from=Math.max(at,slot[0]);
            at=Math.min(from+left,slot[1]);
            segments.push({from,to:at,type});
            left-=at-from;
          }
        }
        consume(setup,'setup');consume(run,'run');
        rows.push({...job,change:setup,run,from:segments[0].from,to:at,late:at>job.due,segments});
        previous=job.kind;
      }
    }
    return rows.sort((a,b)=>a.from-b.from||a.line-b.line);
  }
  const needed=(o,m)=>(o.kind==='CU'?'CD':o.kind)===m.type?m.per:0;
  function stock(state){
    return materials.map(m=>{
      let hand=m.opening+(state.receipts[m.sku]||0),reserved=0;
      const allocation=[];
      for(const o of state.orders){
        const n=needed(o,m);
        hand-=n*o.done;
        const remaining=n*(o.qty-o.done);
        if(remaining>0){reserved+=remaining;allocation.push({id:o.id,qty:remaining});}
      }
      return {...m,hand,reserved,free:hand-reserved,allocation};
    });
  }
  function validate(o){
    const p=Object.hasOwn(products,o.kind)&&products[o.kind];
    if(!p||!p.lines.includes(o.line))throw Error('This line lacks the tooling for that product.');
    if(!Number.isInteger(o.qty)||o.qty<1||o.qty>10000)throw Error('Enter 1 to 10,000 whole units.');
    if(!Number.isInteger(o.due)||o.due<start||o.due>=364*day)throw Error('Choose a target within the planning year.');
    if(!['Standard','Rush'].includes(o.priority))throw Error('Choose a priority.');
    if(typeof o.ref!=='string'||!o.ref.trim()||o.ref.length>48)throw Error('Enter a sales order reference or choose stock replenishment.');
    if(o.kind==='CU'){
      if(!o.custom?.trim()||o.custom.length>55||!Number.isInteger(o.rate)||o.rate<1||o.rate>480||!Number.isInteger(o.setup)||o.setup<0||o.setup>480)
        throw Error('Enter the custom product name, time per unit (1–480) and setup (0–480) in whole minutes.');
    }else if(o.rate!==p.rate)throw Error('Incorrect standard production rate.');
  }
  function compare(state,change){
    const next=structuredClone(state);
    const before=schedule(state);
    let approval=false,focus,description;
    if(change.type==='saturday'){
      const d=change.day;
      if(!Number.isInteger(d)||d<0||d>=364||d%7!==5||next.overtime.includes(d))throw Error('Select an unapproved Saturday.');
      next.overtime.push(d);
      approval=true;
      description='Saturday shifts · '+date(d*day);
    }else if(change.type==='create'||change.type==='update'){
      const existing=change.type==='update'?next.orders.find(o=>o.id===change.id):null;
      if(change.type==='update'&&(!existing||existing.running||existing.done))throw Error('Only queued work can be rescheduled.');
      const o=existing||{...change.order,id:'WO-'+next.next++,running:false,done:0,seq:next.seq++};
      if(existing){
        if(o.line===change.line&&o.priority===change.priority)throw Error('Choose a different line or priority.');
        approval=o.priority!==change.priority;
        o.priority=change.priority;
        o.line=change.line;
        o.seq=next.seq++;
      }else{
        approval=o.priority==='Rush';
        next.orders.push(o);
        if(change.move){
          const other=next.orders.find(r=>r.id===change.move.id);
          if(!other||other.running||other.done||other.line!==o.line||change.move.line===o.line)
            throw Error('Only a queued order on the selected line can move.');
          other.line=change.move.line;
          validate(other);
          approval=true;
        }
      }
      validate(o);
      focus=o.id;
      description=`${o.id} · ${name(o.line)} · ${o.priority}`;
      if(change.move)description+=' · '+change.move.id+' to '+name(change.move.line);
    }else throw Error('Unknown planning action.');
    const after=schedule(next), target=after.find(o=>o.id===focus);
    const impacts=[];
    for(const row of after){
      const old=before.find(o=>o.id===row.id);
      if(old&&(row.to!==old.to||row.line!==old.line||row.priority!==old.priority||row.from!==old.from))
        impacts.push({old,row});
    }
    const shortages=stock(next).filter(m=>m.free<0);
    return {before,after,target,approval,impacts,shortages,next,description};
  }
  function apply(state,action,role){
    if(!['Supervisor','Manager'].includes(role))throw Error('Choose a lab role.');
    let next=structuredClone(state),text='',impacts=[];
    const manager=()=>{if(role!=='Manager')throw Error('Manager approval is required.');};
    if(action.type==='reject'){
      manager();
      if(!state.pending)throw Error('No request is pending.');
      text='Rejected '+compare(state,state.pending).description;
      next.pending=null;
    }else if(action.type==='receive'){
      const m=materials.find(m=>m.sku===action.sku);
      if(!m||!Number.isSafeInteger(action.amount)||action.amount<=0||action.amount>100000000||(m.uom==='ea'&&action.amount%100!==0))
        throw Error('Enter a positive receipt of up to 1,000,000 units. Use whole pieces or litres to two decimal places.');
      next.receipts[m.sku]=(next.receipts[m.sku]||0)+action.amount;
      text=`Received ${action.amount/100} ${m.uom} · ${m.label}`;
    }else if(action.type==='progress'){
      const row=schedule(state).find(r=>r.id===action.id);
      if(!row||schedule(state).find(r=>r.line===row.line).id!==row.id)throw Error('Report progress on the first open order on this line.');
      if(!Number.isInteger(action.done)||action.done<row.done||action.done>row.qty||(row.running&&action.done===row.done))throw Error('Enter an updated total within the order quantity.');
      if(state.pending?.id===row.id||state.pending?.move?.id===row.id)throw Error('Review the pending change to this order first.');
      const job=next.orders.find(j=>j.id===row.id);
      job.done=action.done;job.running=job.done<job.qty;
      next.tools[job.line]=job.kind;
      text=`${job.id} · ${job.running?'Running':'Completed'} · ${job.done} of ${job.qty} units`;
    }else{
      if(!['approve','submit'].includes(action.type))throw Error('Unknown action.');
      const approving=action.type==='approve';
      if(approving)manager();
      const change=approving?state.pending:action.change;
      if(!change)throw Error('No proposal to process.');
      const test=compare(state,change);
      if(test.shortages.length)throw Error('Insufficient unreserved material. Receive stock or reduce the quantity.');
      if(!approving&&state.pending)throw Error('Resolve the open approval before changing the schedule.');
      if(!approving&&test.approval){
        next.pending=structuredClone(change);
        text='Submitted for approval · '+test.description;
      }else{
        next=test.next;
        next.pending=null;
        text=(approving?'Approved · ':'Scheduled · ')+test.description;
        impacts=test.impacts.filter(i=>i.old.to!==i.row.to).map(({old,row})=>
          `${row.id} · ${row.ref} · ${stamp(old.to)} → ${stamp(row.to)} · ${row.late?'Past target':'Within target'}`);
        if(test.target&&change.type==='create')impacts.unshift(`${test.target.id} · ${test.target.ref} · ${stamp(test.target.to)} · ${test.target.late?'Past target':'Within target'}`);
      }
    }
    if(stock(next).some(m=>m.free<0))throw Error('A material would be overallocated.');
    next.rev++;
    next.events.unshift({id:next.rev,role,text,impacts,when:new Date().toISOString()});
    return next;
  }
  function options(){
    return [
      {type:'create',order:rush()},
      {type:'create',order:{...rush(),line:2}},
      {type:'create',order:rush(),move:{id:'WO-1061',line:3}}
    ];
  }
  function example(){
    const request=apply(initial(),{type:'submit',change:options()[2]},'Supervisor');
    const plan=apply(request,{type:'approve'},'Manager');
    plan.events.forEach((e,i)=>{e.when='2026-12-14T11:'+(i?'45':'55')+':00Z';e.example=true;});
    return plan;
  }
  return {initial,example,options,lines,products,materials,maintenance,breaks,working,schedule,stock,needed,compare,apply,rush,title,byQueue,day,start,end,date,short,clock,name,dateISO,numDate,stamp};
}
if(typeof module!=='undefined')module.exports=planningModel;
