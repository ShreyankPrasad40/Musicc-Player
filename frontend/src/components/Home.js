import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './Home.css';

const API_URL = 'http://localhost:5000/api';

const Home = ({ onSongSelect, currentSong, user }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [popularSongs, setPopularSongs] = useState([]);
  const [recommendedAlbums, setRecommendedAlbums] = useState([]);
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadHomeData();
  }, []);

  const loadHomeData = async () => {
    try {
      setLoading(true);
      
      // Load popular songs from Spotify
      const songsResponse = await axios.get(`${API_URL}/spotify/search`, {
        params: { q: 'year:2024', type: 'track', limit: 10 }
      });
      if (songsResponse.data.tracks?.items) {
        setPopularSongs(songsResponse.data.tracks.items.slice(0, 6));
      }

      // Load new releases for recommendations
      const albumsResponse = await axios.get(`${API_URL}/spotify/new-releases`, {
        params: { limit: 4 }
      });
      if (albumsResponse.data.albums?.items) {
        setRecommendedAlbums(albumsResponse.data.albums.items);
      }

      // Create genre cards
      setGenres([
        { name: 'Summer Hits', count: 48, gradient: 'linear-gradient(135deg, #ff6b6b 0%, #ffa500 100%)' },
        { name: 'Romance', count: 127, gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
        { name: 'Sleep', count: 78, gradient: 'linear-gradient(135deg, #2c3e50 0%, #4a5568 100%)' },
        { name: 'Hip Hop', count: 28, gradient: 'linear-gradient(135deg, #ffa500 0%, #ff6b6b 100%)' }
      ]);
    } catch (error) {
      console.error('Error loading home data:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDuration = (ms) => {
    const seconds = Math.floor(ms / 1000);
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getImageUrl = (images) => {
    if (!images || images.length === 0) return null;
    return images[0].url;
  };

  const handleSongClick = (track) => {
    if (!track.preview_url || track.preview_url.trim() === '') {
      alert('Preview not available for this track');
      return;
    }
    const song = {
      id: track.id,
      title: track.name,
      artist: track.artists?.map(a => a.name).join(', ') || 'Unknown Artist',
      album: track.album?.name || 'Unknown Album',
      duration: Math.floor(track.duration_ms / 1000),
      preview_url: track.preview_url,
      spotify_id: track.id,
      cover_art: getImageUrl(track.album?.images)
    };
    onSongSelect(song);
  };

  const getUserInitial = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    if (user?.username) {
      return user.username[0].toUpperCase();
    }
    return 'U';
  };

  return (
    <div className="home-container">
      <div className="home-header">
        <div className="search-bar-container">
          <span className="search-icon">🔍</span>
          <input
            type="text"
            placeholder="Search for songs, albums, artists..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-bar-input"
          />
        </div>
        <div className="header-right">
          <div className="notification-icon">
            <span>🔔</span>
            <span className="notification-badge"></span>
          </div>
          <div className="user-profile">
            <div className="user-avatar-small">{getUserInitial()}</div>
            <span className="user-name">{user?.firstName || user?.username || 'User'}</span>
          </div>
        </div>
      </div>

      <div className="home-content">
        <div className="main-content-area">
          <div className="section-header">
            <h2>Top music genre for you</h2>
            <a href="#" className="see-all-link">See all</a>
          </div>
          <div className="genres-grid">
            {genres.map((genre, index) => (
              <div key={index} className="genre-card" style={{ background: genre.gradient }}>
                <h3>{genre.name}</h3>
                <p>{genre.count} new songs</p>
              </div>
            ))}
          </div>

          <div className="section-header">
            <h2>Recommended for today</h2>
            <a href="#" className="see-all-link">See all</a>
          </div>
          <div className="albums-grid">
            {recommendedAlbums.map((album) => (
              <div key={album.id} className="album-card">
                <div className="album-image-container">
                  {getImageUrl(album.images) ? (
                    <img src={getImageUrl(album.images)} alt={album.name} />
                  ) : (
                    <div className="album-placeholder">🎵</div>
                  )}
                  <button className="play-overlay" onClick={() => {
                    if (album.tracks?.items?.[0]) {
                      handleSongClick(album.tracks.items[0]);
                    }
                  }}>
                    ▶
                  </button>
                </div>
                <div className="album-info">
                  <h4>{album.name}</h4>
                  <p>{album.artists?.map(a => a.name).join(', ') || 'Unknown Artist'}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="section-header">
            <h2>Most popular</h2>
          </div>
          <div className="songs-list-container">
            <table className="popular-songs-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Title</th>
                  <th>Artist</th>
                  <th>Album</th>
                  <th>Plays</th>
                  <th>Duration</th>
                  <th></th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {popularSongs.map((track, index) => (
                  <tr
                    key={track.id}
                    className={currentSong?.id === track.id ? 'selected' : ''}
                    onClick={() => handleSongClick(track)}
                  >
                    <td className="track-number">{index + 1}</td>
                    <td>
                      <div className="track-title-cell">
                        {getImageUrl(track.album?.images) && (
                          <img 
                            src={getImageUrl(track.album.images)} 
                            alt={track.name}
                            className="track-thumb"
                          />
                        )}
                        <span>{track.name}</span>
                      </div>
                    </td>
                    <td>{track.artists?.map(a => a.name).join(', ') || 'Unknown Artist'}</td>
                    <td>{track.album?.name || 'Unknown Album'}</td>
                    <td className="plays-cell">{(Math.random() * 10000000).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}</td>
                    <td>{formatDuration(track.duration_ms)}</td>
                    <td>
                      <button className="heart-btn">♡</button>
                    </td>
                    <td>
                      <button className="play-btn-small">▶</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;

