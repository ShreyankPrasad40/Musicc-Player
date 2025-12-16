import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { initDatabase, dbRun, dbAll, dbGet } from './database.js';
import { v4 as uuidv4 } from 'uuid';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';
import axios from 'axios';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Spotify API credentials
const SPOTIFY_CLIENT_ID = '67a040d1f7b44fea98ae8819a52016c2';
const SPOTIFY_CLIENT_SECRET = '19d97873fdd54d95b9063df1fc24c45d';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

// Cache for Spotify access token
let spotifyAccessToken = null;
let tokenExpiryTime = null;

// Get Spotify access token
const getSpotifyAccessToken = async () => {
  // Return cached token if still valid
  if (spotifyAccessToken && tokenExpiryTime && Date.now() < tokenExpiryTime) {
    return spotifyAccessToken;
  }

  try {
    const response = await axios.post(
      SPOTIFY_TOKEN_URL,
      'grant_type=client_credentials',
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString('base64')}`
        }
      }
    );

    spotifyAccessToken = response.data.access_token;
    // Set expiry time (subtract 60 seconds for safety margin)
    tokenExpiryTime = Date.now() + (response.data.expires_in - 60) * 1000;
    
    return spotifyAccessToken;
  } catch (error) {
    console.error('Error getting Spotify access token:', error.response?.data || error.message);
    throw new Error('Failed to authenticate with Spotify API');
  }
};

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Security Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", `http://localhost:${PORT}`, `https://localhost:${PORT}`],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'", `http://localhost:${PORT}`, `https://localhost:${PORT}`],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// CORS Configuration - Restrict to specific origins in production
const allowedOrigins = process.env.NODE_ENV === 'production' 
  ? [process.env.FRONTEND_URL || 'http://localhost:3000']
  : ['http://localhost:3000', 'http://localhost:3001', 'http://127.0.0.1:3000'];

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit file uploads to 10 per 15 minutes
  message: 'Too many file uploads, please try again later.',
});

// Apply rate limiting to protected routes only (not auth routes)
app.use('/api/playlists', limiter);
app.use('/api/songs', uploadLimiter);

// Body parsing with size limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded files
app.use('/uploads', express.static(join(__dirname, 'uploads'), {
  setHeaders: (res, path) => {
    if (path.endsWith('.mp3') || path.endsWith('.wav') || path.endsWith('.ogg') || path.endsWith('.m4a')) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Accept-Ranges', 'bytes');
    }
  }
}));

// Create uploads directory if it doesn't exist
const uploadsDir = join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/m4a'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only audio files are allowed.'));
    }
  }
});

// Initialize database
initDatabase();

// Health check endpoint (public, no auth required)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running', timestamp: new Date().toISOString() });
});

// Input sanitization helper
const sanitizeInput = (input, maxLength = 255) => {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLength).replace(/[<>]/g, '');
};

// Auth Routes (public - no rate limiting)
// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, firstName, lastName, password, confirmPassword } = req.body;

    // Validation
    if (!username || !email || !firstName || !lastName || !password || !confirmPassword) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (username.length < 3 || username.length > 20) {
      return res.status(400).json({ error: 'Username must be between 3 and 20 characters' });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    if (firstName.trim().length < 1 || lastName.trim().length < 1) {
      return res.status(400).json({ error: 'First name and last name are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    // Check if username exists
    const existingUsername = await dbGet('SELECT id FROM users WHERE username = ?', [username]);
    if (existingUsername) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    // Sanitize inputs first
    const sanitizedFirstName = sanitizeInput(firstName, 50);
    const sanitizedLastName = sanitizeInput(lastName, 50);
    const sanitizedEmail = email.toLowerCase().trim();
    const sanitizedUsername = sanitizeInput(username, 20);

    // Check if email exists (using sanitized email)
    const existingEmail = await dbGet('SELECT id FROM users WHERE email = ?', [sanitizedEmail]);
    if (existingEmail) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    const id = uuidv4();

    await dbRun(
      'INSERT INTO users (id, username, email, first_name, last_name, password) VALUES (?, ?, ?, ?, ?, ?)',
      [id, sanitizedUsername, sanitizedEmail, sanitizedFirstName, sanitizedLastName, hashedPassword]
    );

    // Generate token
    const token = jwt.sign({ id, username: sanitizedUsername }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({ 
      message: 'User registered successfully',
      token,
      user: { 
        id, 
        username: sanitizedUsername,
        email: sanitizedEmail,
        firstName: sanitizedFirstName,
        lastName: sanitizedLastName
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    // Check for SQLite constraint errors
    if (error.message && error.message.includes('UNIQUE constraint failed')) {
      if (error.message.includes('username')) {
        return res.status(400).json({ error: 'Username already exists' });
      }
      if (error.message.includes('email')) {
        return res.status(400).json({ error: 'Email already exists' });
      }
    }
    res.status(500).json({ error: error.message || 'Registration failed. Please try again.' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Find user
    const user = await dbGet('SELECT * FROM users WHERE username = ?', [username]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Verify password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Generate token
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

    res.json({ 
      message: 'Login successful',
      token,
      user: { 
        id: user.id, 
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Verify token
app.get('/api/auth/verify', authenticateToken, async (req, res) => {
  try {
    const user = await dbGet('SELECT id, username, email, first_name, last_name FROM users WHERE id = ?', [req.user.id]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ 
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API Routes (protected)

// Get all playlists
app.get('/api/playlists', authenticateToken, async (req, res) => {
  try {
    const playlists = await dbAll('SELECT * FROM playlists ORDER BY created_at DESC');
    res.json(playlists);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single playlist with songs
app.get('/api/playlists/:id', authenticateToken, async (req, res) => {
  try {
    // Validate UUID format
    const playlistId = req.params.id;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(playlistId)) {
      return res.status(400).json({ error: 'Invalid playlist ID format' });
    }

    const playlist = await dbGet('SELECT * FROM playlists WHERE id = ?', [playlistId]);
    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' });
    }

    const songs = await dbAll(`
      SELECT s.*, ps.added_at, ps.id as playlist_song_id
      FROM songs s
      INNER JOIN playlist_songs ps ON s.id = ps.song_id
      WHERE ps.playlist_id = ?
      ORDER BY ps.added_at DESC
    `, [playlistId]);

    res.json({ ...playlist, songs });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create new playlist
app.post('/api/playlists', authenticateToken, async (req, res) => {
  try {
    let { name, emoji, created_by } = req.body;
    
    // Validate and sanitize inputs
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ error: 'Playlist name is required' });
    }
    
    name = sanitizeInput(name, 100);
    emoji = sanitizeInput(emoji || '', 10);
    created_by = sanitizeInput(created_by || 'User', 100);
    
    const id = uuidv4();
    
    await dbRun(
      'INSERT INTO playlists (id, name, emoji, created_by) VALUES (?, ?, ?, ?)',
      [id, name, emoji, created_by]
    );

    const playlist = await dbGet('SELECT * FROM playlists WHERE id = ?', [id]);
    res.status(201).json(playlist);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete playlist
app.delete('/api/playlists/:id', authenticateToken, async (req, res) => {
  try {
    const playlistId = req.params.id;
    
    // Prevent deleting default playlist
    if (playlistId === 'default-playlist') {
      return res.status(403).json({ error: 'Cannot delete the default playlist' });
    }
    
    // Validate UUID format (or allow default-playlist format)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(playlistId) && playlistId !== 'default-playlist') {
      return res.status(400).json({ error: 'Invalid playlist ID format' });
    }

    // Check if playlist exists
    const playlist = await dbGet('SELECT * FROM playlists WHERE id = ?', [playlistId]);
    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' });
    }

    // Delete all playlist_songs associations first
    await dbRun('DELETE FROM playlist_songs WHERE playlist_id = ?', [playlistId]);
    
    // Delete the playlist
    await dbRun('DELETE FROM playlists WHERE id = ?', [playlistId]);
    
    res.json({ message: 'Playlist deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all songs
app.get('/api/songs', authenticateToken, async (req, res) => {
  try {
    const songs = await dbAll('SELECT * FROM songs ORDER BY created_at DESC');
    res.json(songs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Upload and add song
app.post('/api/songs', authenticateToken, upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Audio file is required' });
    }

    let { title, artist, album, duration } = req.body;
    
    // Validate and sanitize inputs
    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({ error: 'Title is required' });
    }
    
    if (!artist || typeof artist !== 'string' || artist.trim().length === 0) {
      return res.status(400).json({ error: 'Artist is required' });
    }

    title = sanitizeInput(title, 200);
    artist = sanitizeInput(artist, 200);
    album = sanitizeInput(album || artist || 'Unknown Album', 200);
    
    // Validate duration
    const songDuration = duration ? Math.max(0, Math.min(parseInt(duration) || 0, 36000)) : 0; // Max 10 hours

    const filePath = `/uploads/${req.file.filename}`;
    const id = uuidv4();
    
    await dbRun(
      'INSERT INTO songs (id, title, artist, album, duration, file_path) VALUES (?, ?, ?, ?, ?, ?)',
      [id, title, artist, album, songDuration, filePath]
    );

    const song = await dbGet('SELECT * FROM songs WHERE id = ?', [id]);
    res.status(201).json(song);
  } catch (error) {
    // Clean up uploaded file if database insert fails
    if (req.file) {
      const filePath = join(__dirname, 'uploads', req.file.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    res.status(500).json({ error: error.message });
  }
});

// Add song to playlist
app.post('/api/playlists/:playlistId/songs', authenticateToken, async (req, res) => {
  try {
    const { songId } = req.body;
    const { playlistId } = req.params;
    
    // Validate UUIDs
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(playlistId) || !songId || !uuidRegex.test(songId)) {
      return res.status(400).json({ error: 'Invalid playlist or song ID format' });
    }

    // Verify song exists
    const song = await dbGet('SELECT id FROM songs WHERE id = ?', [songId]);
    if (!song) {
      return res.status(404).json({ error: 'Song not found' });
    }

    // Verify playlist exists
    const playlist = await dbGet('SELECT id FROM playlists WHERE id = ?', [playlistId]);
    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' });
    }

    const id = uuidv4();

    await dbRun(
      'INSERT INTO playlist_songs (id, playlist_id, song_id) VALUES (?, ?, ?)',
      [id, playlistId, songId]
    );

    const playlistSong = await dbGet(
      'SELECT s.*, ps.added_at, ps.id as playlist_song_id FROM songs s INNER JOIN playlist_songs ps ON s.id = ps.song_id WHERE ps.id = ?',
      [id]
    );

    res.status(201).json(playlistSong);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove song from playlist
app.delete('/api/playlists/:playlistId/songs/:songId', authenticateToken, async (req, res) => {
  try {
    await dbRun(
      'DELETE FROM playlist_songs WHERE playlist_id = ? AND song_id = ?',
      [req.params.playlistId, req.params.songId]
    );
    res.json({ message: 'Song removed from playlist' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Spotify API Routes (protected)
// Search tracks
app.get('/api/spotify/search', authenticateToken, async (req, res) => {
  try {
    const { q, type = 'track', limit = 20, offset = 0 } = req.query;
    
    if (!q || q.trim().length === 0) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    const accessToken = await getSpotifyAccessToken();
    const response = await axios.get(`${SPOTIFY_API_BASE}/search`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      },
      params: {
        q: q.trim(),
        type: type,
        limit: Math.min(parseInt(limit) || 20, 50),
        offset: parseInt(offset) || 0
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('Spotify search error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error?.message || 'Failed to search Spotify' 
    });
  }
});

// Get featured playlists
app.get('/api/spotify/featured-playlists', authenticateToken, async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;
    const accessToken = await getSpotifyAccessToken();
    
    const response = await axios.get(`${SPOTIFY_API_BASE}/browse/featured-playlists`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      },
      params: {
        limit: Math.min(parseInt(limit) || 20, 50),
        offset: parseInt(offset) || 0
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('Spotify featured playlists error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error?.message || 'Failed to fetch featured playlists' 
    });
  }
});

// Get new releases
app.get('/api/spotify/new-releases', authenticateToken, async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;
    const accessToken = await getSpotifyAccessToken();
    
    const response = await axios.get(`${SPOTIFY_API_BASE}/browse/new-releases`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      },
      params: {
        limit: Math.min(parseInt(limit) || 20, 50),
        offset: parseInt(offset) || 0
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('Spotify new releases error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error?.message || 'Failed to fetch new releases' 
    });
  }
});

// Get playlist tracks
app.get('/api/spotify/playlists/:playlistId/tracks', authenticateToken, async (req, res) => {
  try {
    const { playlistId } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    const accessToken = await getSpotifyAccessToken();
    
    const response = await axios.get(`${SPOTIFY_API_BASE}/playlists/${playlistId}/tracks`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      },
      params: {
        limit: Math.min(parseInt(limit) || 50, 100),
        offset: parseInt(offset) || 0
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('Spotify playlist tracks error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error?.message || 'Failed to fetch playlist tracks' 
    });
  }
});

// Get playlist details
app.get('/api/spotify/playlists/:playlistId', authenticateToken, async (req, res) => {
  try {
    const { playlistId } = req.params;
    const accessToken = await getSpotifyAccessToken();
    
    const response = await axios.get(`${SPOTIFY_API_BASE}/playlists/${playlistId}`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('Spotify playlist error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error?.message || 'Failed to fetch playlist' 
    });
  }
});

// Get categories
app.get('/api/spotify/categories', authenticateToken, async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;
    const accessToken = await getSpotifyAccessToken();
    
    const response = await axios.get(`${SPOTIFY_API_BASE}/browse/categories`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      },
      params: {
        limit: Math.min(parseInt(limit) || 20, 50),
        offset: parseInt(offset) || 0
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('Spotify categories error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error?.message || 'Failed to fetch categories' 
    });
  }
});

// Get category playlists
app.get('/api/spotify/categories/:categoryId/playlists', authenticateToken, async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { limit = 20, offset = 0 } = req.query;
    const accessToken = await getSpotifyAccessToken();
    
    const response = await axios.get(`${SPOTIFY_API_BASE}/browse/categories/${categoryId}/playlists`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      },
      params: {
        limit: Math.min(parseInt(limit) || 20, 50),
        offset: parseInt(offset) || 0
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('Spotify category playlists error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error?.message || 'Failed to fetch category playlists' 
    });
  }
});

// Delete song
app.delete('/api/songs/:id', authenticateToken, async (req, res) => {
  try {
    const song = await dbGet('SELECT file_path FROM songs WHERE id = ?', [req.params.id]);
    
    // Delete file if exists
    if (song && song.file_path) {
      const filePath = join(__dirname, song.file_path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await dbRun('DELETE FROM songs WHERE id = ?', [req.params.id]);
    await dbRun('DELETE FROM playlist_songs WHERE song_id = ?', [req.params.id]);
    
    res.json({ message: 'Song deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 50MB.' });
    }
    return res.status(400).json({ error: err.message });
  }
  
  console.error('Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});

