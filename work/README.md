# Airframe ERP | Manufacturing support lab

Start with **Airframe-ERP.html** in a current browser. Follow the implementation case, resolve a guided ticket and then investigate a second ticket independently. Keep them in the same folder to use the level switcher beside Airframe. Each file works offline. All three embed sql.js, Inter and their illustrations. The SQL tools require WebAssembly.

## Level 1 · Implementation

Open **Airframe-ERP.html** for the complete manufacturing case. It starts with a simulated manager decision. Sales order SO-3623 needs 100 return air grilles by Monday at 18:00. Moving WO-1061 to Line 03 lets Line 01 complete the rush job at 15:50, while every other job remains within its target.

1. **Schedule** shows the three production lines. Select a day or a line to see setup, work segments, breaks and scheduled maintenance. Select **Compare plans** to see the two single-line alternatives and the combined plan.
2. **Replay scenario** opens a temporary plan before the rush request. Choose a proposal, submit it, and use **Review as manager** to approve or reject it. **Exit replay** returns to your saved schedule. Changes to orders or stock in replay disappear when you exit or reload. The personal notebook is separate from replay.
3. **Orders** supports sales, stock and custom orders. Only equipped lines appear. The first order on each line accepts progress and completion. Reassign queued jobs or propose priority changes. One approval request may be open at a time.
4. **Inventory** reports balances, individual allocations and receipts. **SQL** runs read-only queries on the current plan and exports a SQLite snapshot. The included **Airframe-production.sqlite** represents the initial worked example.
5. **Project** contains requirements, acceptance checks, assumptions, the manager decision history and a copy of **Airframe-Implementation.md**. **My notes** opens the original interview notebook with the same browser storage key.

This fictional plant runs on a fixed planning snapshot. Supervisor and Manager are selectable simulation roles. No live ERP, approval service or messaging system is connected. Planning targets refer to production completion, with shipping outside the pilot. The report lists the timing, line and material assumptions. Use one tab for editing. Saved entries stay in the current browser profile at the same file path or server address.

## Level 2 · Guided support · SUP-108

Open **Airframe-Level-2.html**. Maya Chen, the production lead, cannot start 50 ceiling diffusers on Line 01. Open support ticket **SUP-108** for her report. The **Lab guide** in the top bar gives a walkthrough.

1. Choose **View SQL** on WO-1042. The editable reconciliation query calculates demand from the bill of materials. Run it again after each transaction to see what changed.
2. Return to **Work order** and choose **Transfer**. Post 15 sheets from reserve to Line 01. The line now has 100 sheets and reserve has zero. Total stock stays at 100.
3. Select **Verify readiness**. Three materials pass. The order stays on hold because Line 01 still has only 420 of 500 screws.
4. Choose **Receive** to post the simulated delivery of 80 screws against PO-2086. The receipt adds 80 screws to company stock and clears the purchase balance. Inspect both transactions in **Stock ledger**.
5. Select **Verify readiness** again. The order can proceed once the check confirms all four materials. No material is consumed by a check.
6. Open **Resolve ticket**, review the suggested reply and save the resolution. Use **Export data** for a case report or SQLite file. **Reset lab** starts a fresh exercise after confirmation.

| Material | Per diffuser | Required | Initially on line | Reserve | Total after posting |
| --- | ---: | ---: | ---: | ---: | ---: |
| Steel sheets | 2 | 100 | 85 | 15 | 100 |
| Brackets | 4 | 200 | 200 | 0 | 200 |
| Screws | 10 | 500 | 420 | 0 | 500 |
| Paint | 0.4 L | 20 L | 25 L | 0 L | 25 L |

## Level 3 · Investigation · SUP-117

Open **Airframe-Level-3.html** for the independent case. Review the production lead’s report and investigate through Records or the read-only SQL workspace. The Reservations screen shows the work order status alongside the reservation state. An active reservation on a cancelled order can be released after confirmation. The preview shows how much stock becomes available. Physical counts stay unchanged.

Choose the record type under **Records**. Use **Check availability** to review the five material balances for WO-1057. Once all requirements are covered, open **Resolution**, write your own reply and select **Close ticket**. Confirm to record the reply in the lab. The production order remains planned until the production team retries release. No external messages are sent.

The browser saves the confirmed actions, notes, draft and SQL for this case. Use one tab and keep the same browser and address. The offline file and local preview store separate sessions. The Activity log and **Save as text** include confirmed releases and ticket closure.

## How the lab works

- In Level 2, each opening balance, transfer and receipt is a ledger entry. The inventory view derives balances from those entries. The reconciliation view compares stock with demand. Production requires a successful check against the latest ledger state.
- The SQL workspace accepts a single read-only SELECT or WITH statement on a disposable copy of the database. It shows up to 200 rows and stops long queries after five seconds. Use the schema preset to inspect fields.
- Posted changes are stored in this browser when local storage is available. Use the same file path and browser profile to resume. A session-only warning means changes may disappear when the page closes. Exports are for review outside the lab. The app has no import screen.
- All people, companies, dates and references are fictional. Level 2 assumes all non-steel starting stock is already on Line 01 and an open order covers the 80 missing screws. A simulated receipt records their arrival. No supplier order, message or ERPNext transaction is sent.
- The two operational cases cover material readiness and support resolution. Manufacturing completion, issue of materials and live ERP integration are outside these exercises.

## Source and tests

The workspace stores source in `work/` and generated files in `outputs/`. The source archive contains the editable project. Extract it into its own folder. With Node.js 20 or later, run these commands from the directory containing `package.json`.

```sh
npm ci
npm test
npm run build
```

The initial `npm ci` restores the two pinned dependencies on a fresh machine and may need registry access. Skip it if the starter dependencies are installed. Tests rebuild all three files, exercise the SQL models and run the standalone scripts in a network-free test harness. The build writes the HTML files to `../outputs/`. The optional `npm run dev` command serves them at `http://127.0.0.1:52327/`, `/level-2` and `/level-3`.

| File | Purpose |
| --- | --- |
| `src/schema.sql` | Tables, views and fictional opening data |
| `src/model.js` | Posting controls, checks, tickets and queries |
| `src/app.js` | Screens, local persistence, SQL worker and exports |
| `src/art.js` | Original SVG product and material illustrations |
| `src/index.html`, `src/app.css` | HTML shell and responsive layout |
| `build.js` | Embeds scripts, the font, WebAssembly and notices |
| `test/` | Model and offline bundle tests |
| `investigation/` | Independent case, SQL records, reservation and ticket actions, tests and offline build |
| `implementation/` | Scheduling, material allocation, simulation, SQL snapshots, interview notebook, requirements, decision history, tests and offline build |
| `src/levels.js`, `src/navigation.js`, `src/navigation.css` | Shared level switcher and workspace tabs |
| `preview.js` | Optional local preview for all three levels |

The HTML includes the MIT license for sql.js 1.17.0 and the SIL Open Font License for Inter, packaged by @fontsource-variable/inter 5.3.2.
