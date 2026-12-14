'use strict';

function openLab(SQL, schema, bytes) {
  const db = bytes ? new SQL.Database(bytes) : new SQL.Database();
  if (!bytes) db.run(schema);
  db.run('PRAGMA foreign_keys=ON');
  function all(sql, params = []) {
    const stmt = db.prepare(sql);
    try {
      stmt.bind(params);
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      return rows;
    } finally { stmt.free(); }
  }
  const first = (sql, params) => all(sql, params)[0];
  const now = () => new Date().toISOString();
  const order = () => first('SELECT * FROM order_status');
  const ticket = () => first('SELECT * FROM tickets');
  const materials = () => all(`SELECT r.*, i.icon, b.per_unit
    FROM reconciliation r JOIN items i USING(sku) JOIN bom b USING(work_order,sku)
    ORDER BY position`);
  const purchase = () => first('SELECT * FROM open_purchases');
  const ledger = () => all(`SELECT m.*,i.material,i.unit,i.icon FROM movements m
    JOIN items i USING(sku) ORDER BY m.id DESC`);
  const notes = () => all('SELECT * FROM notes ORDER BY id');
  const checks = () => all('SELECT * FROM checks ORDER BY id');
  const verified = () => order().status === 'Ready for production';
  function transaction(action) {
    db.run('BEGIN IMMEDIATE');
    try {
      const result = action();
      db.run('COMMIT');
      return result;
    } catch (e) {
      db.run('ROLLBACK');
      throw e;
    }
  }
  function post(kind, sku, qty) {
    return transaction(() => {
      const row = materials().find(r => r.sku === sku);
      const po = purchase();
      if (!row || !Number.isSafeInteger(qty) || qty < 1) throw Error('Enter a positive whole quantity.');
      if (kind === 'Transfer') {
        if (qty > row.to_transfer) throw Error(`Only ${row.to_transfer} units can be transferred to this order.`);
      } else if (kind === 'Receipt') {
        if (sku !== po.sku || qty > po.outstanding || qty > row.shortage) {
          throw Error('The receipt exceeds the outstanding purchase or the shortage.');
        }
      } else throw Error('Unknown transaction type.');
      db.run(`INSERT INTO movements(posted_at,kind,sku,qty,source,destination,work_order,po)
              VALUES(?,?,?,?,?,?,?,?)`, [now(),kind,sku,qty,kind === 'Transfer' ? 'Reserve' : 'Supplier',
               order().line, order().id, kind === 'Receipt' ? po.id : null]);
      return ledger()[0];
    });
  }
  function verify() {
    return transaction(() => {
      const rows = materials();
      const count = rows.filter(r => r.on_line >= r.required).length;
      db.run(`INSERT INTO checks(work_order,checked_at,last_movement,ready_count,total_count)
              VALUES(?,?,?,?,?)`, [order().id,now(),ledger()[0].id,count,rows.length]);
      return verified();
    });
  }
  function record(body, resolve = false) {
    return transaction(() => {
      if (ticket().resolved_at) throw Error('The ticket is already resolved.');
      if (!body.trim() || body.trim().length > 2000) throw Error('Enter between 1 and 2,000 characters.');
      if (resolve) {
        if (!verified()) throw Error('Verify all materials on Line 01 before resolving the ticket.');
        db.run('UPDATE tickets SET resolution=?,resolved_at=? WHERE id=?',[body.trim(),now(),ticket().id]);
      } else {
        db.run('INSERT INTO notes(ticket,posted_at,body) VALUES(?,?,?)',[ticket().id, now(),body.trim()]);
      }
    });
  }
  function resolution() {
    const transfers = ledger().filter(m => m.kind === 'Transfer');
    const receipts = ledger().filter(m => m.kind === 'Receipt');
    const sum = entries => entries.reduce((total, m) => total + m.qty, 0);
    return `You can start the run of 50 ceiling diffusers on Line 01. We verified all four materials for ${order().id}.\n\n` +
      `We moved ${sum(transfers)} steel sheets from reserve, bringing the line from 85 to 100. ` +
      `We received ${sum(receipts)} screws against ${purchase().id}, bringing stock from 420 to 500. ` +
      `The line already had the 200 brackets required and 25 L of paint, leaving 5 L to spare.`;
  }
  function snapshot() {
    const bytes = db.export();
    db.run('PRAGMA foreign_keys=ON');
    return bytes;
  }
  if (first('PRAGMA user_version').user_version !== 1 || order()?.id !== 'WO-1042' ||
      materials().length !== 4 || !ticket() || !purchase()) throw Error('Unrecognized lab data.');
  return { order, ticket, materials, purchase, ledger, notes, checks, verified, post, verify,
           record, resolution, snapshot, close: () => db.close() };
}

// This function is also serialized into a disposable worker for the SQL workspace.
function querySnapshot(SQL, bytes, sql) {
  const db = new SQL.Database(bytes);
  try {
    db.run('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF');
    const clean = sql.trim().replace(/;\s*$/, '');
    if (!/^(select|with)\s/i.test(clean) || clean.includes(';') || clean.includes('\0')) {
      throw Error('Use one SELECT or WITH query. Changes to lab data are disabled.');
    }
    const stmt = db.prepare(clean);
    try {
      const columns = stmt.getColumnNames();
      const rows = [];
      let truncated = false;
      while (stmt.step()) {
        if (rows.length === 200) { truncated = true; break; }
        rows.push(stmt.get().map(cell => cell instanceof Uint8Array ? `[${cell.length} bytes]` :
          typeof cell === 'string' && cell.length > 2000 ? cell.slice(0,2000)+'…' : cell));
      }
      return { columns, rows, truncated };
    } finally { stmt.free(); }
  } finally { db.close(); }
}

const queries = {
  'Reconcile inventory': `WITH stock AS (
  SELECT i.material, w.qty * b.per_unit AS required,
         i.on_line, i.reserve, i.total_stock
  FROM inventory i
  JOIN bom b ON b.sku = i.sku
  JOIN work_orders w ON w.id = b.work_order
  WHERE w.id = 'WO-1042'
  ORDER BY b.position
)
SELECT *, MIN(reserve, MAX(required - on_line, 0)) AS to_transfer,
       MAX(required - total_stock, 0) AS shortage
FROM stock;`,
  'Check readiness': `SELECT material, required, on_line, reserve, total_stock, status
FROM reconciliation
WHERE work_order = 'WO-1042'
ORDER BY position;`,
  'Trace movements': `SELECT id, kind, sku, qty, source, destination, po
FROM movements
ORDER BY id DESC;`,
  'Check purchase order': `SELECT id, supplier, sku, qty, outstanding
FROM open_purchases;`,
  'Review ticket': `SELECT id, work_order, subject, resolution, resolved_at
FROM tickets;`,
  'Inspect schema': `SELECT type, name, sql
FROM sqlite_schema
WHERE type IN ('table', 'view')
ORDER BY type, name;`
};

if (typeof module !== 'undefined') module.exports = { openLab, querySnapshot, queries };
