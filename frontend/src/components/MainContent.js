import React, { useState, useRef, useEffect } from 'react';
import './MainContent.css';

const MainContent = ({ playlist, onSongSelect, currentSong, onAddSong, onRefresh, user, onLogout }) => {
  const [showAddSong, setShowAddSong] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const userMenuRef = useRef(null);
  const [songData, setSongData] = useState({
    title: '',
    artist: '',
    file: null
  });

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Try to extract metadata from filename
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
      const parts = nameWithoutExt.split(' - ');
      
      if (parts.length >= 2) {
        setSongData({
          ...songData,
          file,
          artist: parts[0],
          title: parts.slice(1).join(' - ')
        });
      } else {
        setSongData({ 
          ...songData, 
          file, 
          title: nameWithoutExt
        });
      }
    }
  };

  const handleAddSongSubmit = async (e) => {
    e.preventDefault();
    try {
      await onAddSong(songData);
      setSongData({ title: '', artist: '', file: null });
      setShowAddSong(false);
      onRefresh();
    } catch (error) {
      alert('Error adding song: ' + error.message);
    }
  };

  const formatTime = (seconds) => {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) return `${diffMins} minutes ago`;
    if (diffHours < 24) return `${diffHours} hours ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toISOString().split('T')[0];
  };

  const filteredSongs = playlist?.songs?.filter(song => {
    const query = searchQuery.toLowerCase();
    return (
      song.title.toLowerCase().includes(query) ||
      song.artist.toLowerCase().includes(query) ||
      song.album.toLowerCase().includes(query)
    );
  }) || [];

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
    };

    if (showUserMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showUserMenu]);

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
    <div className="main-content">
      <div className="main-header">
        <div className="search-container">
          <input
            type="text"
            placeholder="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
          <span className="search-icon">🔍</span>
        </div>
        <div className="user-avatar-container" ref={userMenuRef}>
          <div 
            className="user-avatar" 
            onClick={() => setShowUserMenu(!showUserMenu)}
          >
            <span>{getUserInitial()}</span>
            <span className="arrow-down">▼</span>
          </div>
          {showUserMenu && (
            <div className="user-menu-dropdown">
              <div className="user-menu-header">
                <div className="user-menu-avatar-large">{getUserInitial()}</div>
                <div className="user-menu-info">
                  {user?.firstName && user?.lastName && (
                    <div className="user-menu-name">{user.firstName} {user.lastName}</div>
                  )}
                  <div className="user-menu-email">{user?.email || user?.username}</div>
                </div>
              </div>
              <div className="user-menu-divider"></div>
              <button className="user-menu-item" onClick={onLogout}>
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {playlist ? (
        <>
          <div className="playlist-header">
            <div className="playlist-header-top">
              <span className="playlist-label">PLAYLIST</span>
              <span className="ellipsis">⋯</span>
            </div>
            <div className="playlist-artwork-large">
              <div className="artwork-placeholder-large">🔥</div>
            </div>
            <div className="playlist-title-section">
              <h1 className="playlist-title">{playlist.emoji} {playlist.name}</h1>
              <p className="playlist-creator">Created by {playlist.created_by}</p>
            </div>
          </div>

          <div className="songs-table-container">
            <table className="songs-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Artist</th>
                  <th>Album</th>
                  <th>Added ^</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {filteredSongs.map((song, index) => (
                  <tr
                    key={song.id || index}
                    className={currentSong?.id === song.id ? 'selected' : ''}
                    onClick={() => onSongSelect(song)}
                  >
                    <td>{song.title}</td>
                    <td>{song.artist}</td>
                    <td>{song.album}</td>
                    <td>{formatDate(song.added_at)}</td>
                    <td>{formatTime(song.duration)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {showAddSong ? (
            <div className="add-song-modal">
              <div className="modal-content">
                <h2>Add New Song</h2>
                <form onSubmit={handleAddSongSubmit}>
                  <div className="form-group">
                    <label>Audio File</label>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleFileChange}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Title</label>
                    <input
                      type="text"
                      value={songData.title}
                      onChange={(e) => setSongData({ ...songData, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Artist</label>
                    <input
                      type="text"
                      value={songData.artist}
                      onChange={(e) => setSongData({ ...songData, artist: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-actions">
                    <button type="submit">Add Song</button>
                    <button type="button" onClick={() => setShowAddSong(false)}>Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <button className="add-song-btn" onClick={() => setShowAddSong(true)}>
              + Add Song
            </button>
          )}
        </>
      ) : (
        <div className="empty-state">
          <p>Select a playlist to view songs</p>
        </div>
      )}
    </div>
  );
};

export default MainContent;

