import React, { useState, useRef, useEffect } from 'react';
import './PlayerBar.css';

const PlayerBar = ({ song, isPlaying, currentTime, onPause, onResume, volume, onVolumeChange, currentPlaylist, currentSongIndex }) => {
  const [isDragging, setIsDragging] = useState(false);
  const progressBarRef = useRef(null);
  const volumeBarRef = useRef(null);

  const formatTime = (seconds) => {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const duration = song?.duration || 0;
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const volumePercent = volume * 100;

  const handleProgressClick = (e) => {
    if (!progressBarRef.current || !duration) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newProgress = Math.max(0, Math.min(100, (clickX / rect.width) * 100));
    const newTime = (newProgress / 100) * duration;
    // Note: This would need to be handled by parent component to actually seek
  };

  const handleVolumeClick = (e) => {
    if (!volumeBarRef.current) return;
    const rect = volumeBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newVolume = Math.max(0, Math.min(1, clickX / rect.width));
    onVolumeChange(newVolume);
  };

  if (!song) {
    return null;
  }

  const trackNumber = currentSongIndex !== undefined ? String(currentSongIndex + 1).padStart(2, '0') : '01';

  return (
    <div className="player-bar-new">
      {/* Left Section - Track Info */}
      <div className="player-left-section">
        <div className="track-number">{trackNumber}</div>
        <div className="album-art-thumbnail">
          {song.cover_art ? (
            <img src={song.cover_art} alt={song.title} />
          ) : (
            <div className="album-art-placeholder">🎵</div>
          )}
        </div>
        <div className="track-info">
          <div className="track-title">{song.title}</div>
          <div className="track-artist">{song.artist}</div>
        </div>
        <button className="more-options-btn">⋯</button>
      </div>

      {/* Center Section - Controls & Progress */}
      <div className="player-center-section">
        <div className="playback-controls">
          <button className="control-btn shuffle-btn">🔀</button>
          <button className="control-btn">⏮</button>
          {isPlaying ? (
            <button className="control-btn play-pause-btn" onClick={onPause}>⏸</button>
          ) : (
            <button className="control-btn play-pause-btn" onClick={onResume}>▶</button>
          )}
          <button className="control-btn">⏭</button>
          <button className="control-btn repeat-btn">🔁</button>
        </div>
        <div className="progress-section">
          <div className="time-display">{formatTime(currentTime)}</div>
          <div 
            className="progress-bar-container" 
            ref={progressBarRef}
            onClick={handleProgressClick}
          >
            <div className="progress-bar-track">
              <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
              <div className="progress-bar-scrubber" style={{ left: `${progress}%` }}></div>
            </div>
          </div>
          <div className="time-display">{formatTime(duration)}</div>
        </div>
      </div>

      {/* Right Section - Volume & Other Controls */}
      <div className="player-right-section">
        <button className="icon-btn">📋</button>
        <button className="icon-btn">🖥️</button>
        <div className="volume-control">
          <button className="icon-btn volume-icon">🔊</button>
          <div 
            className="volume-bar-container"
            ref={volumeBarRef}
            onClick={handleVolumeClick}
          >
            <div className="volume-bar-track">
              <div className="volume-bar-fill" style={{ width: `${volumePercent}%` }}></div>
            </div>
          </div>
        </div>
        <button className="icon-btn">⛶</button>
      </div>
    </div>
  );
};

export default PlayerBar;
