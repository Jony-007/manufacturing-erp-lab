CREATE TABLE work_orders (
 id TEXT PRIMARY KEY, source TEXT, product TEXT, description TEXT, qty INTEGER, completed INTEGER,
 line TEXT, priority TEXT, status TEXT, setup_min INTEGER, min_per_unit INTEGER,
 start_at TEXT, finish_at TEXT, target TEXT
);
CREATE TABLE inventory (sku TEXT PRIMARY KEY, material TEXT, uom TEXT, opening REAL, receipts REAL, on_hand REAL);
CREATE TABLE bom (product TEXT, sku TEXT, per_unit REAL, PRIMARY KEY(product,sku));
CREATE TABLE activity (event INTEGER, actor TEXT, decision TEXT, recorded TEXT, sales_impact TEXT, sample INTEGER);
CREATE TABLE operations (work_order TEXT, line TEXT, operation TEXT, start_at TEXT, finish_at TEXT);
CREATE VIEW allocations AS
 SELECT w.id AS work_order, w.line, b.sku, ROUND((w.qty-w.completed)*b.per_unit,2) AS reserved
 FROM work_orders w JOIN bom b ON w.product=b.product WHERE w.qty>w.completed;
CREATE VIEW balances AS
 SELECT i.sku,i.material,i.uom,i.on_hand,ROUND(COALESCE(SUM(a.reserved),0),2) AS reserved,
 ROUND(i.on_hand-COALESCE(SUM(a.reserved),0),2) AS available
 FROM inventory i LEFT JOIN allocations a ON i.sku=a.sku GROUP BY i.sku;
CREATE VIEW promises AS
 SELECT id,source,priority,line,finish_at,target,
 CASE WHEN status='Completed' THEN 'Completed' WHEN finish_at>target THEN 'Late' ELSE 'On time' END AS outlook
 FROM work_orders;
