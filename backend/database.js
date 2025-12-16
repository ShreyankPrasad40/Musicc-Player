import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, 'music.db');

// Create database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Promisify database methods
const dbRun = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
};

const dbAll = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const dbGet = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

// Initialize database tables
export const initDatabase = async () => {
  try {
    // Create playlists table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS playlists (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        emoji TEXT,
        created_by TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create songs table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS songs (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        artist TEXT NOT NULL,
        album TEXT NOT NULL,
        duration INTEGER NOT NULL,
        file_path TEXT,
        cover_art TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create playlist_songs junction table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS playlist_songs (
        id TEXT PRIMARY KEY,
        playlist_id TEXT NOT NULL,
        song_id TEXT NOT NULL,
        added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (playlist_id) REFERENCES playlists(id),
        FOREIGN KEY (song_id) REFERENCES songs(id)
      )
    `);

    // Create users table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        password TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Migrate existing users table if needed (add new columns if they don't exist)
    try {
      const tableInfo = await dbAll("PRAGMA table_info(users)");
      const columnNames = tableInfo.map(col => col.name);
      
      if (!columnNames.includes('email')) {
        await dbRun('ALTER TABLE users ADD COLUMN email TEXT');
        await dbRun('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email)');
      }
      if (!columnNames.includes('first_name')) {
        await dbRun('ALTER TABLE users ADD COLUMN first_name TEXT');
      }
      if (!columnNames.includes('last_name')) {
        await dbRun('ALTER TABLE users ADD COLUMN last_name TEXT');
      }
    } catch (migrationError) {
      console.log('Migration check completed:', migrationError.message);
    }

    // Insert default playlist if it doesn't exist
    const existingPlaylist = await dbGet('SELECT id FROM playlists WHERE id = ?', ['default-playlist']);
    if (!existingPlaylist) {
      await dbRun(
        'INSERT INTO playlists (id, name, emoji, created_by) VALUES (?, ?, ?, ?)',
        ['default-playlist', 'Pure Fire!!1', '🔥', 'Wolfgang Mozart']
      );
    }

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
  }
};

export { db, dbRun, dbAll, dbGet };

