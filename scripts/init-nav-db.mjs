#!/usr/bin/env node
/** Initialize the nav tables and admin account; navigation rows are added in the admin panel.
 *  Usage: node scripts/init-nav-db.mjs '<admin-password>'
 *  Safe to re-run: CREATE TABLE IF NOT EXISTS + additive ALTERs.
 */
import assert from "node:assert/strict";
import { randomBytes, scryptSync } from "node:crypto";
import mysql from "mysql2/promise";

try {
  process.loadEnvFile();
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const adminPassword = process.argv[2];
if (!adminPassword) {
  console.error("Usage: node scripts/init-nav-db.mjs '<admin-password>'");
  process.exit(1);
}

const schema = `
SET FOREIGN_KEY_CHECKS=0;

CREATE TABLE IF NOT EXISTS nav_domains (
  id int(10) unsigned NOT NULL AUTO_INCREMENT,
  name varchar(100) NOT NULL,
  name_en varchar(100) NOT NULL DEFAULT '',
  slug varchar(100) NOT NULL,
  icon varchar(100) NOT NULL DEFAULT 'Compass',
  sort_order int(11) NOT NULL DEFAULT '0',
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nav_categories (
  id int(10) unsigned NOT NULL AUTO_INCREMENT,
  domain_id int(10) unsigned NOT NULL,
  name varchar(100) NOT NULL,
  name_en varchar(100) NOT NULL DEFAULT '',
  sort_order int(11) NOT NULL DEFAULT '0',
  updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_domain (domain_id),
  CONSTRAINT nav_categories_ibfk_1 FOREIGN KEY (domain_id) REFERENCES nav_domains (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nav_links (
  id int(10) unsigned NOT NULL AUTO_INCREMENT,
  category_id int(10) unsigned NOT NULL,
  name varchar(150) NOT NULL,
  url varchar(500) NOT NULL,
  description varchar(300) NOT NULL DEFAULT '',
  description_en varchar(300) NOT NULL DEFAULT '',
  details text,
  details_en text,
  sort_order int(11) NOT NULL DEFAULT '0',
  pinned tinyint(1) NOT NULL DEFAULT 0,
  click_count int(10) unsigned NOT NULL DEFAULT 0,
  updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_category (category_id),
  CONSTRAINT nav_links_ibfk_1 FOREIGN KEY (category_id) REFERENCES nav_categories (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_users (
  id int(10) unsigned NOT NULL AUTO_INCREMENT,
  username varchar(100) NOT NULL,
  password_hash varchar(255) NOT NULL,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET FOREIGN_KEY_CHECKS=1;
`;

const newColumns = [
  ["nav_domains", "name_en", "varchar(100) NOT NULL DEFAULT ''"],
  ["nav_categories", "name_en", "varchar(100) NOT NULL DEFAULT ''"],
  ["nav_links", "description_en", "varchar(300) NOT NULL DEFAULT ''"],
  ["nav_links", "details_en", "text"],
  ["nav_links", "pinned", "tinyint(1) NOT NULL DEFAULT 0"],
  ["nav_links", "click_count", "int(10) unsigned NOT NULL DEFAULT 0"],
];

const connection = await mysql.createConnection({
  host: process.env.MYSQL_HOST ?? "127.0.0.1",
  port: Number(process.env.MYSQL_PORT ?? 3306),
  user: process.env.MYSQL_USER ?? "star_rudder",
  password: process.env.MYSQL_PASSWORD ?? "star_rudder",
  database: process.env.MYSQL_DATABASE ?? "star_rudder",
  multipleStatements: true,
});

try {
  await connection.query(schema);
  for (const [table, column, definition] of newColumns) {
    const [rows] = await connection.query(
      "SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
      [table, column]
    );
    if (!rows[0].n) {
      await connection.query(`ALTER TABLE ?? ADD COLUMN ?? ${definition}`, [table, column]);
    }
  }
  const salt = randomBytes(16).toString("hex");
  const hash = `scrypt$${salt}$${scryptSync(adminPassword, salt, 64).toString("hex")}`;
  await connection.query(
    "INSERT INTO admin_users (username, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)",
    ["admin", hash]
  );

  const [admins] = await connection.query("SELECT COUNT(*) AS n FROM admin_users");
  assert.ok(admins[0].n >= 1, "admin account was not created");
  console.log("nav db ready");
} finally {
  await connection.end();
}
