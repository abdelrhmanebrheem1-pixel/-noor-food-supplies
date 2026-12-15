CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY,name TEXT NOT NULL,image TEXT DEFAULT '',sort INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,name TEXT NOT NULL,description TEXT DEFAULT '',category_id INTEGER REFERENCES categories(id),image TEXT DEFAULT '',sale_type TEXT,unit_label TEXT,price INTEGER,sale_price INTEGER DEFAULT 0,min_qty INTEGER,max_qty INTEGER,step INTEGER,available INTEGER DEFAULT 1,featured INTEGER DEFAULT 0,variants_json TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS orders(no TEXT PRIMARY KEY,name TEXT,phone TEXT,whatsapp TEXT,gov TEXT,city TEXT,address TEXT,notes TEXT,total INTEGER,status TEXT DEFAULT 'جديد',created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS order_items(order_no TEXT,product_id INTEGER,name TEXT,sale_type TEXT,unit_label TEXT,qty INTEGER,price INTEGER,total INTEGER,variant_label TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS images(id INTEGER PRIMARY KEY AUTOINCREMENT,mime TEXT,data TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);
CREATE TABLE IF NOT EXISTS attempts(ip TEXT,at INTEGER);
INSERT OR IGNORE INTO categories(id,name,sort) VALUES(1,'المجمدات',1),(2,'اللحوم والدواجن المجمدة',2),(3,'الأسماك والمأكولات البحرية',3),(4,'الخضروات المجمدة',4),(5,'العطارة والتوابل',5),(6,'البقوليات والحبوب',6),(7,'الأرز والمكرونة',7),(8,'الزيوت والسمن',8),(9,'المواد الغذائية',9),(10,'السكر والمنتجات الأساسية',10),(11,'منتجات أخرى',11);
-- بيانات تجريبية (الأسعار بالقرش)
INSERT OR IGNORE INTO products(id,name,category_id,sale_type,unit_label,price,sale_price,min_qty,max_qty,step,featured) VALUES
(1,'كمون حصى',5,'weight','كجم',20000,0,100,10000,50,1),(2,'بسلة مجمدة',4,'unit','عبوة',4500,4000,1,100,1,0),(3,'صدور دجاج',2,'weight','كجم',22000,0,500,20000,250,1),(4,'أرز مصري',7,'weight','كجم',3500,0,500,50000,500,0),(5,'زيت عباد الشمس - كرتونة',8,'unit','كرتونة',90000,0,1,50,1,1);
INSERT OR IGNORE INTO settings VALUES('hero',''),('phone',''),('whatsapp',''),('address',''),('about','توريد المجمدات والعطارة والمواد الغذائية للتجار والأسر'),('delivery','الدفع عند الاستلام');
