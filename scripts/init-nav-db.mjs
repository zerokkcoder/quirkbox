#!/usr/bin/env node
/** Initialize the nav tables, seed data and admin account on a fresh database.
 *  Usage: node scripts/init-nav-db.mjs '<admin-password>'
 *  Safe to re-run: CREATE TABLE IF NOT EXISTS + INSERT IGNORE.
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
  slug varchar(100) NOT NULL,
  icon varchar(100) NOT NULL DEFAULT 'Compass',
  sort_order int(11) NOT NULL DEFAULT '0',
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO nav_domains (id,name,slug,icon,sort_order) VALUES
  (1,'开发工具','dev','Code2',0),
  (2,'设计资源','design','Palette',2),
  (3,'效率办公','productivity','BriefcaseBusiness',3),
  (4,'学习成长','learning','GraduationCap',1),
  (5,'儿童教育','kid-edu','Smile',4);

CREATE TABLE IF NOT EXISTS nav_categories (
  id int(10) unsigned NOT NULL AUTO_INCREMENT,
  domain_id int(10) unsigned NOT NULL,
  name varchar(100) NOT NULL,
  sort_order int(11) NOT NULL DEFAULT '0',
  updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_domain (domain_id),
  CONSTRAINT nav_categories_ibfk_1 FOREIGN KEY (domain_id) REFERENCES nav_domains (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO nav_categories (id,domain_id,name,sort_order) VALUES
  (1,1,'常用网站',0),
  (2,1,'在线工具',1),
  (3,2,'灵感社区',0),
  (4,2,'配色与字体',1),
  (5,3,'文档协作',0),
  (6,3,'AI 助手',1),
  (7,4,'在线课程',0);

CREATE TABLE IF NOT EXISTS nav_links (
  id int(10) unsigned NOT NULL AUTO_INCREMENT,
  category_id int(10) unsigned NOT NULL,
  name varchar(150) NOT NULL,
  url varchar(500) NOT NULL,
  description varchar(300) NOT NULL DEFAULT '',
  details text,
  sort_order int(11) NOT NULL DEFAULT '0',
  updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_category (category_id),
  CONSTRAINT nav_links_ibfk_1 FOREIGN KEY (category_id) REFERENCES nav_categories (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO nav_links (id,category_id,name,url,description,details,sort_order) VALUES
  (1,1,'MDN Web Docs','https://developer.mozilla.org/','权威的 Web 技术文档',NULL,0),
  (2,1,'GitHub','https://github.com/','代码托管与协作平台',NULL,1),
  (3,1,'Stack Overflow','https://stackoverflow.com/','开发者问答社区',NULL,2),
  (4,1,'npm','https://www.npmjs.com/','JavaScript 包仓库',NULL,3),
  (5,2,'Can I Use','https://caniuse.com/','浏览器兼容性查询',NULL,0),
  (6,2,'Regex101','https://regex101.com/','正则表达式调试',NULL,1),
  (7,2,'JSON Formatter','https://jsonformatter.org/','JSON 格式化校验',NULL,2),
  (8,3,'Dribbble','https://dribbble.com/','设计师作品社区',NULL,0),
  (9,3,'Behance','https://www.behance.net/','创意作品展示平台',NULL,1),
  (10,3,'Pinterest','https://www.pinterest.com/','灵感收集',NULL,2),
  (11,4,'Coolors','https://coolors.co/','配色方案生成',NULL,0),
  (12,4,'Google Fonts','https://fonts.google.com/','免费字体库',NULL,1),
  (13,5,'Notion','https://www.notion.so/','笔记与知识库',NULL,0),
  (14,5,'Google Drive','https://drive.google.com/','云盘与文件共享',NULL,1),
  (15,6,'ChatGPT','https://chatgpt.com/','通用 AI 助手',NULL,0),
  (16,6,'Claude','https://claude.ai/','AI 写作与分析助手',NULL,1),
  (17,7,'Coursera','https://www.coursera.org/','名校在线课程',NULL,0),
  (18,7,'freeCodeCamp','https://www.freecodecamp.org/','免费编程教程',NULL,1),
  (19,7,'Khan Academy','https://www.khanacademy.org/','免费通识课程',NULL,2);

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

  const salt = randomBytes(16).toString("hex");
  const hash = `scrypt$${salt}$${scryptSync(adminPassword, salt, 64).toString("hex")}`;
  await connection.query(
    "INSERT INTO admin_users (username, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)",
    ["admin", hash]
  );

  const expected = { nav_domains: 5, nav_categories: 7, nav_links: 19, admin_users: 1 };
  for (const [table, count] of Object.entries(expected)) {
    const [rows] = await connection.query("SELECT COUNT(*) AS n FROM ??", [table]);
    assert.ok(rows[0].n >= count, `${table} has ${rows[0].n} rows, expected at least ${count}`);
    console.log(`${table}: ${rows[0].n}`);
  }
  const [last] = await connection.query(
    `SELECT MAX(updated_at) AS at FROM (
       SELECT MAX(updated_at) AS updated_at FROM nav_domains
       UNION ALL SELECT MAX(updated_at) FROM nav_categories
       UNION ALL SELECT MAX(updated_at) FROM nav_links
     ) AS t`
  );
  assert.ok(last[0].at, "sitemap lastmod query returned no timestamp");
  console.log("nav db ready; sitemap lastmod:", last[0].at);
} finally {
  await connection.end();
}
