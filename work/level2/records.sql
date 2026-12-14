CREATE TABLE tickets (
 id TEXT PRIMARY KEY, work_order TEXT, subject TEXT, reporter TEXT, role TEXT,
 opened TEXT, priority TEXT, status TEXT, body TEXT
);
INSERT INTO tickets VALUES
 ('SUP-117','WO-1057','Unable to release the morning run','Jordan Lee','Production lead',
 'Dec 14, 2026 · 08:12','High','Open',
 'I tried to release WO-1057 for 36 return air grilles on Line 02. The ERP said “Material availability check failed.” The staging team says the kits are ready. I tried again after the shift change and got the same message.

Can you find out what’s blocking the order and let me know whether we can start before the 10:30 production meeting?');

CREATE TABLE work_orders (
 id TEXT PRIMARY KEY, product TEXT, description TEXT, units INTEGER, line TEXT, status TEXT, planned_date TEXT
);
INSERT INTO work_orders VALUES
 ('WO-1052','RG-450','Return air grille',20,'Line 02','Completed','2026-12-11'),
 ('WO-1053','RG-450','Return air grille',10,'Line 01','Released','2026-12-14'),
 ('WO-1054','RG-450','Return air grille',12,'Line 02','Cancelled','2026-12-14'),
 ('WO-1057','RG-450','Return air grille',36,'Line 02','Planned','2026-12-14'),
 ('WO-1058','RG-450','Return air grille',4,'Line 02','Released','2026-12-14'),
 ('WO-1060','RG-450','Return air grille',18,'Line 01','Planned','2026-12-15');

CREATE TABLE bom (
 product TEXT, sku TEXT, material TEXT, per_unit REAL, uom TEXT, revision TEXT, PRIMARY KEY(product,sku)
);
INSERT INTO bom VALUES
 ('RG-450','AL-12','Aluminum frame',1,'ea','C'),
 ('RG-450','LV-45','Louver blade',6,'ea','C'),
 ('RG-450','CL-08','Corner clip',4,'ea','C'),
 ('RG-450','FS-10','Machine screw',8,'ea','C'),
 ('RG-450','CT-01','White coating',0.25,'L','C');

CREATE TABLE movements (
 ref TEXT PRIMARY KEY, posted TEXT, sku TEXT, location TEXT, change_qty REAL, type TEXT, document TEXT
);
INSERT INTO movements VALUES
 ('MV-901','Dec 14 05:45','AL-12','Line 01',10,'Opening','OB-19'),
 ('MV-902','Dec 14 05:45','LV-45','Line 01',60,'Opening','OB-19'),
 ('MV-903','Dec 14 05:45','CL-08','Line 01',40,'Opening','OB-19'),
 ('MV-904','Dec 14 05:45','FS-10','Line 01',80,'Opening','OB-19'),
 ('MV-905','Dec 14 05:45','CT-01','Line 01',2.5,'Opening','OB-19'),
 ('MV-906','Dec 14 05:45','AL-12','Line 02',40,'Opening','OB-19'),
 ('MV-907','Dec 14 05:45','LV-45','Line 02',200,'Opening','OB-19'),
 ('MV-908','Dec 14 05:45','CL-08','Line 02',176,'Opening','OB-19'),
 ('MV-909','Dec 14 05:45','FS-10','Line 02',320,'Opening','OB-19'),
 ('MV-910','Dec 14 05:45','CT-01','Line 02',12,'Opening','OB-19'),
 ('MV-911','Dec 14 05:45','AL-12','Reserve',24,'Opening','OB-19'),
 ('MV-912','Dec 14 05:45','LV-45','Reserve',180,'Opening','OB-19'),
 ('MV-913','Dec 14 05:45','CL-08','Reserve',0,'Opening','OB-19'),
 ('MV-914','Dec 14 05:45','FS-10','Reserve',120,'Opening','OB-19'),
 ('MV-915','Dec 14 05:45','CT-01','Reserve',16,'Opening','OB-19'),
 ('MV-916','Dec 14 06:21','LV-45','Reserve',-40,'Transfer','TR-1002'),
 ('MV-917','Dec 14 06:21','LV-45','Line 02',40,'Transfer','TR-1002'),
 ('MV-918','Dec 14 06:48','FS-10','Line 02',64,'Receipt','GR-1039');

CREATE VIEW inventory AS
 SELECT m.location, m.sku, b.material, SUM(m.change_qty) AS on_hand, b.uom
 FROM movements m JOIN bom b ON b.sku=m.sku
 GROUP BY m.location,m.sku;

CREATE TABLE reservations (
 ref TEXT PRIMARY KEY, work_order TEXT, location TEXT, sku TEXT, qty REAL, state TEXT
);
INSERT INTO reservations VALUES
 ('RS-551','WO-1052','Line 02','AL-12',20,'Consumed'),
 ('RS-552','WO-1052','Line 02','LV-45',120,'Consumed'),
 ('RS-553','WO-1052','Line 02','CL-08',80,'Consumed'),
 ('RS-554','WO-1052','Line 02','FS-10',160,'Consumed'),
 ('RS-555','WO-1052','Line 02','CT-01',5,'Consumed'),
 ('RS-556','WO-1053','Line 01','AL-12',10,'Active'),
 ('RS-557','WO-1053','Line 01','LV-45',60,'Active'),
 ('RS-558','WO-1053','Line 01','CL-08',40,'Active'),
 ('RS-559','WO-1053','Line 01','FS-10',80,'Active'),
 ('RS-560','WO-1053','Line 01','CT-01',2.5,'Active'),
 ('RS-561','WO-1054','Line 02','AL-12',12,'Closed'),
 ('RS-562','WO-1054','Line 02','LV-45',72,'Closed'),
 ('RS-563','WO-1054','Line 02','CL-08',48,'Active'),
 ('RS-564','WO-1054','Line 02','FS-10',96,'Closed'),
 ('RS-565','WO-1054','Line 02','CT-01',3,'Closed'),
 ('RS-566','WO-1058','Line 02','AL-12',4,'Active'),
 ('RS-567','WO-1058','Line 02','LV-45',24,'Active'),
 ('RS-568','WO-1058','Line 02','CL-08',16,'Active'),
 ('RS-569','WO-1058','Line 02','FS-10',32,'Active'),
 ('RS-570','WO-1058','Line 02','CT-01',1,'Active');

CREATE TABLE activity (
 event_id TEXT PRIMARY KEY, recorded TEXT, work_order TEXT, event TEXT, operator TEXT
);
INSERT INTO activity VALUES
 ('EV-776','Dec 11 14:54','WO-1052','Completed','Jordan Lee'),
 ('EV-777','Dec 11 15:17','WO-1054','Released','Dev Patel'),
 ('EV-778','Dec 14 05:52','WO-1053','Released','Dev Patel'),
 ('EV-779','Dec 14 06:04','WO-1054','Cancelled by planning','Dev Patel'),
 ('EV-780','Dec 14 06:13','WO-1058','Released','Dev Patel'),
 ('EV-781','Dec 14 06:57','WO-1057','Release failed','Jordan Lee'),
 ('EV-782','Dec 14 07:16','WO-1060','Created','Dev Patel'),
 ('EV-783','Dec 14 08:08','WO-1057','Release failed','Jordan Lee');

ALTER TABLE tickets ADD COLUMN resolution TEXT;
ALTER TABLE tickets ADD COLUMN closed_at TEXT;
ALTER TABLE reservations ADD COLUMN released_at TEXT;

CREATE VIEW reservation_details AS
 SELECT r.ref, r.work_order, w.status AS order_status, r.location, r.sku,
        b.material, r.qty, b.uom, r.state, r.released_at
 FROM reservations r
 JOIN work_orders w ON r.work_order=w.id
 JOIN bom b ON b.product=w.product AND b.sku=r.sku;

-- Availability for each order excludes only commitments to other orders.
CREATE VIEW material_availability AS
 WITH totals AS (
   SELECT w.id AS work_order,w.line AS location,b.sku,b.material,b.uom,
          w.units*b.per_unit AS required, COALESCE(i.on_hand,0) AS on_hand,
          COALESCE((SELECT SUM(r.qty) FROM reservations r
                     WHERE r.location=w.line AND r.sku=b.sku AND r.state='Active'
                       AND r.work_order<>w.id),0) AS reserved
   FROM work_orders w JOIN bom b ON b.product=w.product
   LEFT JOIN inventory i ON i.location=w.line AND i.sku=b.sku
 )
 SELECT *, on_hand-reserved AS available, MAX(required-(on_hand-reserved),0) AS shortage
 FROM totals;
