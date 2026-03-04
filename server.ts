import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("spendwise.db");

// Migration: Rename 'type' to 'category' if it exists in assets/liabilities
try {
  const assetColumns = db.prepare("PRAGMA table_info(assets)").all() as any[];
  if (assetColumns.some(c => c.name === 'type')) {
    db.exec("ALTER TABLE assets RENAME COLUMN type TO category");
  }
  const liabilityColumns = db.prepare("PRAGMA table_info(liabilities)").all() as any[];
  if (liabilityColumns.some(c => c.name === 'type')) {
    db.exec("ALTER TABLE liabilities RENAME COLUMN type TO category");
  }
} catch (err) {
  console.error("Migration error:", err);
}

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    color TEXT NOT NULL,
    type TEXT CHECK(type IN ('income', 'expense', 'both')) NOT NULL DEFAULT 'both',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    store TEXT,
    item TEXT,
    amount REAL NOT NULL,
    category TEXT NOT NULL,
    type TEXT CHECK(type IN ('income', 'expense')) NOT NULL,
    raw_text TEXT
  );

  CREATE TABLE IF NOT EXISTS net_worth_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    icon TEXT NOT NULL,
    type TEXT CHECK(type IN ('asset', 'liability')) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    balance REAL NOT NULL DEFAULT 0,
    last_updated TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS liabilities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    balance REAL NOT NULL DEFAULT 0,
    last_updated TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS net_worth_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    total_assets REAL NOT NULL,
    total_liabilities REAL NOT NULL,
    net_worth REAL NOT NULL,
    notes TEXT
  );
`);

// Seed default categories if empty
const categoryCount = db.prepare("SELECT COUNT(*) as count FROM categories").get() as { count: number };
if (categoryCount.count === 0) {
  const defaults = [
    ['Rent', '#6366f1', 'expense'],
    ['Food & Dining', '#f87171', 'expense'],
    ['Shopping', '#fb923c', 'expense'],
    ['Transportation', '#fbbf24', 'expense'],
    ['Entertainment', '#a3e635', 'expense'],
    ['Utilities', '#2dd4bf', 'expense'],
    ['Health', '#38bdf8', 'expense'],
    ['Personal Care', '#818cf8', 'expense'],
    ['Education', '#c084fc', 'expense'],
    ['Travel', '#f472b6', 'expense'],
    ['Savings & Investments', '#22c55e', 'both'],
    ['Commuter Benefits', '#06b6d4', 'expense'],
    ['Income', '#10b981', 'income'],
    ['Other', '#94a3b8', 'both']
  ];
  const insert = db.prepare("INSERT INTO categories (name, color, type) VALUES (?, ?, ?)");
  defaults.forEach(d => insert.run(d[0], d[1], d[2]));
}

// Seed default net worth categories if empty
const nwCategoryCount = db.prepare("SELECT COUNT(*) as count FROM net_worth_categories").get() as { count: number };
if (nwCategoryCount.count === 0) {
  const assetDefaults = [
    ['Liquid', '💰'],
    ['Investments', '📈'],
    ['Property', '🏠'],
    ['Vehicle', '🚗'],
    ['Other', '📦']
  ];
  const liabilityDefaults = [
    ['Credit Card', '💳'],
    ['Loan', '🏦'],
    ['Mortgage', '🏠'],
    ['Other', '📉']
  ];
  
  const insert = db.prepare("INSERT INTO net_worth_categories (name, icon, type) VALUES (?, ?, ?)");
  assetDefaults.forEach(d => insert.run(d[0], d[1], 'asset'));
  liabilityDefaults.forEach(d => insert.run(d[0], d[1], 'liability'));
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // Transaction API Routes
  app.get("/api/transactions", (req, res) => {
    const rows = db.prepare("SELECT * FROM transactions ORDER BY date DESC").all();
    res.json(rows);
  });

  app.post("/api/transactions", (req, res) => {
    const { date, store, item, amount, category, type, raw_text } = req.body;
    const info = db.prepare(
      "INSERT INTO transactions (date, store, item, amount, category, type, raw_text) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(date, store, item, amount, category, type, raw_text);
    res.json({ id: info.lastInsertRowid });
  });

  app.put("/api/transactions/:id", (req, res) => {
    const { date, store, item, amount, category, type } = req.body;
    db.prepare(
      "UPDATE transactions SET date = ?, store = ?, item = ?, amount = ?, category = ?, type = ? WHERE id = ?"
    ).run(date, store, item, amount, category, type, req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/transactions/:id", (req, res) => {
    db.prepare("DELETE FROM transactions WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Category API Routes
  app.get("/api/categories", (req, res) => {
    const rows = db.prepare("SELECT * FROM categories ORDER BY name ASC").all();
    res.json(rows);
  });

  app.post("/api/categories", (req, res) => {
    const { name, color, type } = req.body;
    try {
      const info = db.prepare(
        "INSERT INTO categories (name, color, type) VALUES (?, ?, ?)"
      ).run(name, color, type || 'both');
      res.json({ id: info.lastInsertRowid });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/categories/:id", (req, res) => {
    const { name, color, type } = req.body;
    db.prepare(
      "UPDATE categories SET name = ?, color = ?, type = ? WHERE id = ?"
    ).run(name, color, type || 'both', req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/categories/:id", (req, res) => {
    const category = db.prepare("SELECT name FROM categories WHERE id = ?").get() as { name: string };
    if (!category) return res.status(404).json({ error: "Category not found" });

    const usage = db.prepare("SELECT COUNT(*) as count FROM transactions WHERE category = ?").get() as { count: number };
    if (usage.count > 0) {
      return res.status(400).json({ error: "Category is in use and cannot be deleted. Reassign transactions first." });
    }

    db.prepare("DELETE FROM categories WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Net Worth Category API Routes
  app.get("/api/net-worth-categories", (req, res) => {
    const rows = db.prepare("SELECT * FROM net_worth_categories ORDER BY type ASC, name ASC").all();
    res.json(rows);
  });

  app.post("/api/net-worth-categories", (req, res) => {
    const { name, icon, type } = req.body;
    try {
      const info = db.prepare(
        "INSERT INTO net_worth_categories (name, icon, type) VALUES (?, ?, ?)"
      ).run(name, icon, type);
      res.json({ id: info.lastInsertRowid });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/net-worth-categories/:id", (req, res) => {
    const { name, icon, type } = req.body;
    db.prepare(
      "UPDATE net_worth_categories SET name = ?, icon = ?, type = ? WHERE id = ?"
    ).run(name, icon, type, req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/net-worth-categories/:id", (req, res) => {
    const category = db.prepare("SELECT name, type FROM net_worth_categories WHERE id = ?").get() as { name: string, type: string };
    if (!category) return res.status(404).json({ error: "Category not found" });

    const table = category.type === 'asset' ? 'assets' : 'liabilities';
    const usage = db.prepare(`SELECT COUNT(*) as count FROM ${table} WHERE category = ?`).get() as { count: number };
    if (usage.count > 0) {
      return res.status(400).json({ error: "Category is in use and cannot be deleted. Reassign accounts first." });
    }

    db.prepare("DELETE FROM net_worth_categories WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Assets API Routes
  app.get("/api/assets", (req, res) => {
    const rows = db.prepare("SELECT * FROM assets ORDER BY name ASC").all();
    res.json(rows);
  });

  app.post("/api/assets", (req, res) => {
    const { name, category, balance, last_updated } = req.body;
    const info = db.prepare(
      "INSERT INTO assets (name, category, balance, last_updated) VALUES (?, ?, ?, ?)"
    ).run(name, category, balance, last_updated);
    res.json({ id: info.lastInsertRowid });
  });

  app.put("/api/assets/:id", (req, res) => {
    const { name, category, balance, last_updated } = req.body;
    db.prepare(
      "UPDATE assets SET name = ?, category = ?, balance = ?, last_updated = ? WHERE id = ?"
    ).run(name, category, balance, last_updated, req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/assets/:id", (req, res) => {
    db.prepare("DELETE FROM assets WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Liabilities API Routes
  app.get("/api/liabilities", (req, res) => {
    const rows = db.prepare("SELECT * FROM liabilities ORDER BY name ASC").all();
    res.json(rows);
  });

  app.post("/api/liabilities", (req, res) => {
    const { name, category, balance, last_updated } = req.body;
    const info = db.prepare(
      "INSERT INTO liabilities (name, category, balance, last_updated) VALUES (?, ?, ?, ?)"
    ).run(name, category, balance, last_updated);
    res.json({ id: info.lastInsertRowid });
  });

  app.put("/api/liabilities/:id", (req, res) => {
    const { name, category, balance, last_updated } = req.body;
    db.prepare(
      "UPDATE liabilities SET name = ?, category = ?, balance = ?, last_updated = ? WHERE id = ?"
    ).run(name, category, balance, last_updated, req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/liabilities/:id", (req, res) => {
    db.prepare("DELETE FROM liabilities WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Snapshots API Routes
  app.get("/api/snapshots", (req, res) => {
    const rows = db.prepare("SELECT * FROM net_worth_snapshots ORDER BY date DESC").all();
    res.json(rows);
  });

  app.post("/api/snapshots", (req, res) => {
    const { notes, date: providedDate } = req.body;
    const date = providedDate || new Date().toISOString().split('T')[0];
    
    try {
      const totals = db.prepare(`
        SELECT 
          (SELECT COALESCE(SUM(balance), 0) FROM assets) as total_assets,
          (SELECT COALESCE(SUM(balance), 0) FROM liabilities) as total_liabilities
      `).get() as { total_assets: number, total_liabilities: number };

      const net_worth = totals.total_assets - totals.total_liabilities;

      const info = db.prepare(
        "INSERT OR REPLACE INTO net_worth_snapshots (date, total_assets, total_liabilities, net_worth, notes) VALUES (?, ?, ?, ?, ?)"
      ).run(date, totals.total_assets, totals.total_liabilities, net_worth, notes);

      const snapshot = db.prepare("SELECT * FROM net_worth_snapshots WHERE id = ?").get(info.lastInsertRowid);
      res.json(snapshot);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/net-worth-history", (req, res) => {
    const { period, year } = req.query;
    let query = "SELECT * FROM net_worth_snapshots";
    const params: any[] = [];

    if (period === 'year' && year) {
      query += " WHERE strftime('%Y', date) = ?";
      params.push(year);
    }
    
    query += " ORDER BY date ASC";
    const rows = db.prepare(query).all(...params);
    res.json(rows);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
