# Airframe ERP | Manufacturing support lab

An offline HVAC manufacturing simulation for practicing inventory reconciliation, support ticket resolution and finite capacity scheduling. All orders, people and inventory records are fictional. The lab runs locally using JavaScript, SQLite through sql.js, and Inter.

## [Open the interactive demo](https://jony-007.github.io/manufacturing-erp-lab/)

Start with implementation, then move on to guided support and independent investigation. Use **Compare plans** to see how a rush order affects three production lines. Choose **Replay scenario** to try another decision. No sign-in or installation is required. Changes stay in your browser.

You can also go straight to [guided inventory support](https://jony-007.github.io/manufacturing-erp-lab/Airframe-Level-2.html) or [the independent investigation](https://jony-007.github.io/manufacturing-erp-lab/Airframe-Level-3.html).

### Run offline

Choose **Code → Download ZIP**, extract the repository and open **`outputs/Airframe-ERP.html`** in a modern browser. Keep the three HTML files together so the level switcher works.

| Level | Start file in `outputs/` | Task |
| --- | --- | --- |
| 1 · Implementation | `Airframe-ERP.html` | Compare rush-order schedules across three lines, check materials, simulate a manager decision and review changes to other orders. |
| 2 · Guided support | `Airframe-Level-2.html` | Reconcile stock for 50 ceiling diffusers. Distinguish a warehouse transfer from a genuine shortage, post a receipt and resolve the ticket. |
| 3 · Investigation | `Airframe-Level-3.html` | Investigate why an order is blocked despite enough physical inventory. Trace reservations to their source orders and verify the resolution in SQL. |

## Worked example

Sales needs **100 return air grilles by Monday at 18:00**. In the simulation, putting the rush order on either eligible line without reassigning work causes two missed targets. Moving the queued diffuser order WO-1061 to Line 03 frees Line 01 for the grilles. The projected finish is **15:50** with **all 11 production targets met**.

Open **Compare plans → Replay scenario** to test a different decision in a temporary copy. The role selector simulates approval responsibilities. There is no live ERP integration or customer messaging.

- [Implementation report, production schedule and acceptance checks](outputs/Airframe-Implementation.md)
- [SQLite snapshot of the worked example](outputs/Airframe-production.sqlite)
- [Detailed walkthrough and source guide](work/README.md)

## Check the inventory in SQL

In Level 1, choose **Inventory → SQL** or open the supplied SQLite file locally. The following query shows which orders have reserved aluminum frames.

```sql
SELECT a.work_order, a.line, a.reserved, b.on_hand, b.available
FROM allocations AS a
JOIN balances AS b ON b.sku = a.sku
WHERE a.sku = 'AL-12'
ORDER BY a.work_order;
```

The initial worked example has 920 frames on hand, 776 reserved and 144 free. The on-hand and available figures are plant totals repeated on each row.

## Build and test

With Node.js 20 or later, run these commands from the repository root.

```sh
cd work
npm ci
npm test
npm run dev
```

Tests rebuild the three standalone pages, the implementation report and the SQLite snapshot. They cover SQL reconciliation, material movements, approval rules, production calendars, data persistence and the offline workflows. The optional preview serves [Level 1](http://127.0.0.1:52327/), [Level 2](http://127.0.0.1:52327/level-2) and [Level 3](http://127.0.0.1:52327/level-3). Saved changes belong to the current browser profile and address.

The bundled HTML includes the licenses for sql.js and Inter.
