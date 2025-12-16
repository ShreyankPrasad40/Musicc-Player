import React from 'react';
import './NowPlaying.css';

const NowPlaying = ({ song }) => {
  if (!song) {
    return null;
  }

  // Extract album/artist name for the banner
  const albumName = song.album || 'Album';
  const artistName = song.artist || 'Artist';

  return (
    <div className="now-playing-view">
      <div className="album-banner">
        <div className="banner-text-large">{artistName.toUpperCase()}</div>
        <div className="banner-text-small">THE ULTIMATE EDITION</div>
      </div>
      <div className="album-art-large">
        {song.cover_art ? (
          <img src={song.cover_art} alt={song.title} />
        ) : (
          <div className="album-art-placeholder">🎵</div>
        )}
      </div>
    </div>
  );
};

export default NowPlaying;

