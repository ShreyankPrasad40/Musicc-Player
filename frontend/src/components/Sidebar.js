import React, { useState } from 'react';
import './Sidebar.css';

const Sidebar = ({ playlists, currentPlaylist, onPlaylistSelect, onCreatePlaylist, onDeletePlaylist, currentView, onViewChange, user, onLogout }) => {
  const [showNewPlaylist, setShowNewPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistEmoji, setNewPlaylistEmoji] = useState('');

  const handleCreatePlaylist = () => {
    if (newPlaylistName.trim()) {
      onCreatePlaylist(newPlaylistName, newPlaylistEmoji);
      setNewPlaylistName('');
      setNewPlaylistEmoji('');
      setShowNewPlaylist(false);
    }
  };

  return (
    <div className="sidebar-new">
      <div className="sidebar-logo">
        <h2>PeNox</h2>
      </div>
      
      <div className="sidebar-section">
        <div className="section-title">Menu</div>
        <div 
          className={`sidebar-menu-item ${currentView === 'home' ? 'active' : ''}`}
          onClick={() => onViewChange && onViewChange('home')}
        >
          <span className="menu-icon">🏠</span>
          <span>Home</span>
        </div>
        <div className="sidebar-menu-item">
          <span className="menu-icon">♡</span>
          <span>Liked Songs</span>
        </div>
        <div 
          className={`sidebar-menu-item ${currentView === 'library' ? 'active' : ''}`}
          onClick={() => onViewChange && onViewChange('library')}
        >
          <span className="menu-icon">♬</span>
          <span>My Playlists</span>
        </div>
        <div className="sidebar-menu-item">
          <span className="menu-icon">⭐</span>
          <span>My Artists</span>
        </div>
        <div 
          className={`sidebar-menu-item ${currentView === 'browse' ? 'active' : ''}`}
          onClick={() => onViewChange && onViewChange('browse')}
        >
          <span className="menu-icon">📊</span>
          <span>Trending</span>
        </div>
        <div className="sidebar-menu-item">
          <span className="menu-icon">⬇</span>
          <span>Downloads</span>
        </div>
      </div>

      <div className="sidebar-section">
        <div className="section-title">Library</div>
        <div className="sidebar-menu-item">
          <span className="menu-icon">🕒</span>
          <span>Recent</span>
        </div>
        <div className="sidebar-menu-item" onClick={() => setShowNewPlaylist(true)}>
          <span className="menu-icon">➕</span>
          <span>Create Playlists</span>
        </div>
        <div className="sidebar-menu-item">
          <span className="menu-icon">🔀</span>
          <span>Daily Mix</span>
        </div>
        <div className="sidebar-menu-item">
          <span className="menu-icon">🗓️</span>
          <span>Discover Weekly</span>
        </div>
        {playlists.map(playlist => (
          <div
            key={playlist.id}
            className={`sidebar-menu-item ${currentPlaylist?.id === playlist.id ? 'active' : ''}`}
            onClick={() => onPlaylistSelect(playlist.id)}
          >
            <span className="menu-icon">{playlist.emoji || '🎵'}</span>
            <span>{playlist.name}</span>
          </div>
        ))}
      </div>

      {showNewPlaylist && (
        <div className="new-playlist-modal">
          <div className="modal-header">
            <h3>Create Playlist</h3>
            <button onClick={() => setShowNewPlaylist(false)}>×</button>
          </div>
          <div className="modal-body">
            <input
              type="text"
              placeholder="Emoji"
              value={newPlaylistEmoji}
              onChange={(e) => setNewPlaylistEmoji(e.target.value)}
              className="emoji-input"
            />
            <input
              type="text"
              placeholder="Playlist name"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleCreatePlaylist()}
              className="name-input"
              autoFocus
            />
            <div className="modal-actions">
              <button onClick={handleCreatePlaylist} className="create-btn">Create</button>
              <button onClick={() => setShowNewPlaylist(false)} className="cancel-btn">Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div className="sidebar-section">
        <div className="section-title">General</div>
        <div className="sidebar-menu-item">
          <span className="menu-icon">⚙️</span>
          <span>Settings</span>
        </div>
        <div className="sidebar-menu-item">
          <span className="menu-icon">💳</span>
          <span>Subscription</span>
        </div>
        <div className="sidebar-menu-item">
          <span className="menu-icon">📈</span>
          <span>Activity</span>
        </div>
        <div className="sidebar-menu-item">
          <span className="menu-icon">📁</span>
          <span>Local files</span>
        </div>
        <div className="sidebar-menu-item" onClick={onLogout}>
          <span className="menu-icon">⬅️</span>
          <span>Log Out</span>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
