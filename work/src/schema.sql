PRAGMA foreign_keys = ON;
PRAGMA user_version = 1;

CREATE TABLE work_orders (
  id TEXT PRIMARY KEY, product TEXT NOT NULL, sku TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK(qty > 0), line TEXT NOT NULL, due_date TEXT NOT NULL
);
CREATE TABLE items (
  sku TEXT PRIMARY KEY, material TEXT NOT NULL, unit TEXT NOT NULL, icon TEXT NOT NULL
);
CREATE TABLE bom (
  work_order TEXT REFERENCES work_orders, sku TEXT REFERENCES items,
  per_unit REAL NOT NULL CHECK(per_unit > 0), position INTEGER NOT NULL UNIQUE,
  PRIMARY KEY(work_order, sku)
);
CREATE TABLE purchase_orders (
  id TEXT PRIMARY KEY, sku TEXT REFERENCES items, qty INTEGER NOT NULL CHECK(qty > 0),
  supplier TEXT NOT NULL
);
-- One record represents both sides of an internal movement. No stored balance can drift.
CREATE TABLE movements (
  id INTEGER PRIMARY KEY,
  posted_at TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('Opening','Transfer','Receipt')),
  sku TEXT NOT NULL REFERENCES items,
  qty INTEGER NOT NULL CHECK(typeof(qty)='integer' AND qty > 0),
  source TEXT NOT NULL, destination TEXT NOT NULL CHECK(destination IN ('Line 01','Reserve')),
  work_order TEXT REFERENCES work_orders,
  po TEXT REFERENCES purchase_orders,
  CHECK(
    (kind='Opening' AND source='Opening balance' AND work_order IS NULL AND po IS NULL)
    OR (kind='Transfer' AND source='Reserve' AND destination='Line 01' AND work_order IS NOT NULL AND po IS NULL)
    OR (kind='Receipt' AND source='Supplier' AND destination='Line 01' AND po IS NOT NULL AND work_order IS NOT NULL)
  )
);
CREATE TABLE tickets (
  id TEXT PRIMARY KEY, work_order TEXT NOT NULL UNIQUE REFERENCES work_orders,
  subject TEXT NOT NULL, description TEXT NOT NULL, reporter TEXT NOT NULL, opened_at TEXT NOT NULL,
  resolution TEXT, resolved_at TEXT,
  CHECK((resolved_at IS NULL AND resolution IS NULL) OR
        (resolved_at IS NOT NULL AND resolution IS NOT NULL AND length(trim(resolution)) > 0))
);
CREATE TABLE notes (
  id INTEGER PRIMARY KEY, ticket TEXT NOT NULL REFERENCES tickets,
  posted_at TEXT NOT NULL, body TEXT NOT NULL CHECK(length(trim(body)) > 0)
);
CREATE TABLE checks (
  id INTEGER PRIMARY KEY, work_order TEXT NOT NULL REFERENCES work_orders,
  checked_at TEXT NOT NULL, last_movement INTEGER NOT NULL REFERENCES movements,
  ready_count INTEGER NOT NULL, total_count INTEGER NOT NULL
);

CREATE VIEW inventory AS
SELECT i.sku, i.material, i.unit,
       SUM(CASE WHEN destination='Line 01' THEN qty ELSE 0 END)
         - SUM(CASE WHEN source='Line 01' THEN qty ELSE 0 END) AS on_line,
       SUM(CASE WHEN destination='Reserve' THEN qty ELSE 0 END)
         - SUM(CASE WHEN source='Reserve' THEN qty ELSE 0 END) AS reserve,
       SUM(CASE WHEN kind='Transfer' THEN 0 ELSE qty END) AS total_stock
FROM items i LEFT JOIN movements m ON m.sku=i.sku
GROUP BY i.sku;

CREATE VIEW reconciliation AS
WITH demand AS (
  SELECT b.work_order, b.position, i.*,
         ROUND(w.qty * b.per_unit, 3) AS required
  FROM bom b JOIN work_orders w ON w.id=b.work_order
  JOIN inventory i ON i.sku=b.sku
)
SELECT *,
       MIN(reserve, MAX(required - on_line, 0)) AS to_transfer,
       MAX(required - total_stock, 0) AS shortage,
       CASE WHEN total_stock < required THEN 'Shortage'
            WHEN on_line < required THEN 'Transfer needed'
            ELSE 'Ready' END AS status
FROM demand;

CREATE VIEW open_purchases AS
SELECT p.*, p.qty - COALESCE(SUM(m.qty), 0) AS outstanding
FROM purchase_orders p LEFT JOIN movements m ON m.po=p.id
GROUP BY p.id;

CREATE VIEW order_status AS
SELECT w.*, CASE
    WHEN EXISTS(SELECT 1 FROM reconciliation WHERE work_order=w.id AND on_line<required)
      THEN 'On hold'
    WHEN EXISTS(SELECT 1 FROM checks WHERE work_order=w.id AND ready_count=total_count
                AND last_movement=(SELECT MAX(id) FROM movements))
      THEN 'Ready for production'
    ELSE 'Awaiting verification'
    END AS status
FROM work_orders w;

INSERT INTO work_orders VALUES ('WO-1042','Ceiling diffuser','CD-600',50,'Line 01','2026-12-16');
INSERT INTO items VALUES
  ('STL-001','Steel sheets','ea','steel'),
  ('BRK-002','Brackets','ea','brackets'),
  ('SCR-003','Screws','ea','screws'),
  ('PNT-004','Paint','L','paint');
INSERT INTO bom VALUES
  ('WO-1042','STL-001',2,1),('WO-1042','BRK-002',4,2),
  ('WO-1042','SCR-003',10,3),('WO-1042','PNT-004',0.4,4);
INSERT INTO movements(posted_at,kind,sku,qty,source,destination) VALUES
  ('2026-12-13T12:00:00Z','Opening','STL-001',85,'Opening balance','Line 01'),
  ('2026-12-13T12:00:00Z','Opening','STL-001',15,'Opening balance','Reserve'),
  ('2026-12-13T12:00:00Z','Opening','BRK-002',200,'Opening balance','Line 01'),
  ('2026-12-13T12:00:00Z','Opening','SCR-003',420,'Opening balance','Line 01'),
  ('2026-12-13T12:00:00Z','Opening','PNT-004',25,'Opening balance','Line 01');
INSERT INTO purchase_orders VALUES ('PO-2086','SCR-003',80,'Northline Fasteners');
INSERT INTO tickets(id,work_order,subject,description,reporter,opened_at) VALUES
  ('SUP-108','WO-1042','Missing materials on Line 01',
   'I can’t start the run of 50 ceiling diffusers. We have 85 sheets and 420 screws on the line. Can you check what’s missing and let me know when we can start?',
   'Maya Chen · Production lead','2026-12-13T13:15:00Z');
