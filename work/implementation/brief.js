'use strict';
const projectBrief={
  title:'Airframe Manufacturing | Production scheduling pilot',
  problem:'Three supervisors schedule work in separate spreadsheets. Two teams can promise the same material, and a rush order can move a delivery date without sales knowing. The Winnipeg plant needs one view of inventory, line capacity and customer commitments.',
  approach:'Keep work already in production on its line. Check available materials, compare feasible schedules and show the impact on every order. A supervisor can assign routine work. A manager reviews changes to priority and Saturday overtime before they affect the plan.',
  result:'The worked example puts 100 RG-450 grilles on Line 01 and moves the queued 140 diffusers on WO-1061 to Line 03. Setup takes 30 minutes, production takes 500 minutes and breaks take 60 minutes. The simulated rush order finishes Monday at 15:50, 2 hours 10 minutes ahead of the 18:00 target. All 11 orders meet their production targets.',
  requirements:[
    ['Material availability','Supervisors need to know who has stock committed.','Inventory shows physical, reserved and free stock. A material opens its order allocations.','Reject a grille order above available frames. Post a receipt and retry.'],
    ['Order creation','The plant builds for customers and replenishes stock.','Record a sales reference or stock demand, quantity, target and eligible production line.','Create one order of each type. Check the source and remaining balance.'],
    ['Product timing','Each diffuser takes 3 minutes and each grille takes 5. A standard product change takes 30 minutes.','Run time uses outstanding units. Custom jobs accept a product name, setup and minutes per unit.','100 grilles require 500 run minutes. Changing from diffusers adds 30 minutes.'],
    ['Finite capacity','People and machinery are unavailable during breaks and maintenance.','Two shifts run from 06:00 to 22:00, Monday to Friday. Six breaks remove 120 minutes per day.','An uninterrupted full working day provides 840 minutes. No operation overlaps downtime.'],
    ['Tooling and line loading','Each production line has different equipment.','The planner offers only lines that can make the chosen product. Running work stays first.','Reject a standard grille on Line 03. Preserve the running order on Line 02.'],
    ['Priority changes','Dana wants to review proposed priority changes without stopping production.','Preview a change and submit for manager review. Only approval updates queues and reservations.','Reject a proposal and compare the unchanged plan. Approve a second proposal and check the audit.'],
    ['Production progress','Supervisors may update and finish work without manager intervention.','Post cumulative good units on the first open job. Consume matching stock and reduce outstanding reservations.','Finish a job. Confirm that reserved and physical stock both fall while free stock stays constant.'],
    ['Delivery impact','Sales needs to know when existing commitments move.','Compare old and new finish times against targets. Keep the impact in the decision history.','Compare both single-line choices with the combined plan. Check every affected sales reference.'],
    ['Overtime','Saturday production requires management approval.','Request a specific Saturday from the week view. Review the dates before approving both shifts.','Confirm 0 minutes before approval and 840 minutes after approval. Sunday stays closed.'],
    ['Reconciliation','An analyst needs repeatable evidence for a support investigation.','An offline SQLite snapshot exposes orders, operations, inventory, allocations, promises and the decision history.','Aggregate the remaining bill of materials in SQL and compare all nine balances with the interface.']
  ],
  assumptions:[
    'The pilot uses separate fictional stock and orders. The planning snapshot is fixed at 06:00 on Monday, December 14, 2026 in Winnipeg. Progress reports recalculate remaining capacity from that snapshot. This is a planning exercise without a live factory clock.',
    'Line 01 handles standard diffusers and grilles. Line 02 handles grilles. Line 03 handles standard and custom diffusers. Opening tooling is CD, RG and CD respectively. Custom work uses the standard diffuser materials and a manually supplied setup estimate.',
    'Each shift has two 15-minute breaks and a 30-minute meal break. The first shift pauses at 08:00, 10:00 and 12:00. The second pauses at 16:00, 18:00 and 20:00. Maintenance is scheduled on Line 02 Monday 14:00–16:00, Line 01 Tuesday 09:00–11:00 and Line 03 Wednesday 13:00–16:00. Overlapping closures count once.',
    'One job occupies one line. Work pauses for downtime and resumes on that line. Running jobs precede rush jobs, then standard jobs. Within a priority, queue sequence determines order. Routine reassignment joins the end of its priority group. The combined proposal preserves the original sequence for WO-1061.',
    'Production completion is the target used for comparison. Dispatch time, transport, holidays, labour skills, scrap and intermediate stock transfers are outside the pilot. Sales impact is recorded locally. The app does not send notifications, invoices or orders.',
    'The sample manager decision is fictional. The role selector simulates approval responsibilities on one device. It does not authenticate employees. No IFS Cloud or ERPNext instance is connected.'
  ]
};
function caseChoices(model){
  const labels=['Line 01 only','Line 02 only','Lines 01 and 03'];
  return model.options().map((change,i)=>{
    const result=model.compare(model.initial(),change);
    return {label:labels[i],change,result,late:result.after.filter(r=>r.late).map(r=>r.id)};
  });
}
function caseReport(model){
  const b=projectBrief,cases=caseChoices(model),best=cases[2];
  return [
    '# '+b.title,'Offline ERP implementation simulation  |  Winnipeg  |  December 2026',
    '## Business need',b.problem,b.approach,
    '## Decision on sales order SO-3623',b.result,
    ['| Scenario | Rush finish | Orders past target |','| --- | --- | --- |',
      ...cases.map(x=>`| ${x.label} | ${model.stamp(x.result.target.to)} | ${x.late.join(', ')||'None'} |`)].join('\n'),
    'The two single-line proposals each miss two targets. On Line 02, the running job and maintenance delay the start until 16:15. Line 03 cannot run grilles directly. It can take the diffuser order instead.',
    '### Worked production plan',
    ['| Order | Demand | Line | Quantity | Previous finish | Planned finish | Target |','| --- | --- | --- | ---: | --- | --- | --- |',
      ...best.result.after.map(r=>{
        const prev=best.result.before.find(o=>o.id===r.id);
        return `| ${r.id} | ${r.ref} | ${r.line} | ${r.qty} | ${prev?model.stamp(prev.to):'New'} | ${model.stamp(r.to)} | ${model.stamp(r.due)} |`;
      })].join('\n'),
    '### Stock after the reservation',
    ['| Material | On hand | Reserved | Available | Unit |','| --- | ---: | ---: | ---: | --- |',
      ...model.stock(best.result.next).map(m=>`| ${m.label} | ${m.hand/100} | ${m.reserved/100} | ${m.free/100} | ${m.uom} |`)].join('\n'),
    '## Requirements and acceptance checks',
    ...b.requirements.map(([name,why,how,test],i)=>`### BR-${String(i+1).padStart(2,'0')} · ${name}\n\n${why} ${how}\n\n**Acceptance check**  \n${test}`),
    '## Pilot assumptions and boundaries',b.assumptions.map(s=>'- '+s).join('\n'),
    '## Demonstration',
    'Open Airframe-ERP.html for Level 1 and choose Compare plans. The example opens with the combined plan in effect. Replay creates a temporary starting plan. Select the combined option, submit it, switch to Manager and review the new dates. Approve the proposal and check the 11 targets, the allocated frames and the decision log. Exit replay to return to the saved plan.',
    '## Handoff',
    'Before any production rollout, validate the line capability matrix and calendars with supervisors, reconcile starting balances, confirm approval permissions, and have manufacturing and sales sign off on acceptance results. Keep an export of the agreed plan for comparison. This demo does not record a real business sign-off.'
  ].join('\n\n')+'\n';
}
if(typeof module!=='undefined')module.exports={caseReport,caseChoices,projectBrief};
