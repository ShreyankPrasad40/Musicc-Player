import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import MainContent from './components/MainContent';
import Home from './components/Home';
import RightSidebar from './components/RightSidebar';
import PlayerBar from './components/PlayerBar';
import Browse from './components/Browse';
import Login from './components/Login';
import axios from 'axios';
import './App.css';

const API_URL = 'http://localhost:5000/api';
const redirectUri = 'http://localhost:3000/callback';

// Configure axios to include token in requests
axios.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle 401 responses (unauthorized)
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 || error.response?.status === 403) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.reload();
    }
    return Promise.reject(error);
  }
);

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [playlists, setPlaylists] = useState([]);
  const [currentPlaylist, setCurrentPlaylist] = useState(null);
  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioElement, setAudioElement] = useState(null);
  const [volume, setVolume] = useState(0.7);
  const [currentView, setCurrentView] = useState('home'); // 'library', 'browse', 'home'

  useEffect(() => {
    // Check if user is already logged in
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    
    if (token && savedUser) {
      // Verify token is still valid
      axios.get(`${API_URL}/auth/verify`)
        .then(response => {
          setUser(JSON.parse(savedUser));
          setIsAuthenticated(true);
          fetchPlaylists();
        })
        .catch(() => {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setIsAuthenticated(false);
        });
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchPlaylists();
    }
  }, [isAuthenticated]);

  useEffect(() => {
    // Cleanup audio on unmount
    return () => {
      if (audioElement) {
        audioElement.pause();
        audioElement.src = '';
        audioElement.load();
      }
    };
  }, [audioElement]);

  useEffect(() => {
    if (playlists.length > 0 && !currentPlaylist) {
      loadPlaylist(playlists[0].id);
    }
  }, [playlists]);

  const fetchPlaylists = async () => {
    try {
      const response = await axios.get(`${API_URL}/playlists`);
      setPlaylists(response.data);
    } catch (error) {
      console.error('Error fetching playlists:', error);
    }
  };

  const loadPlaylist = async (playlistId) => {
    try {
      const response = await axios.get(`${API_URL}/playlists/${playlistId}`);
      setCurrentPlaylist(response.data);
      if (response.data.songs && response.data.songs.length > 0 && !currentSong) {
        setCurrentSong(response.data.songs[0]);
      }
    } catch (error) {
      console.error('Error loading playlist:', error);
    }
  };

  const handlePlaySong = (song) => {
    console.log('handlePlaySong called with:', song);
    // Stop current audio if playing
    if (audioElement) {
      audioElement.pause();
      audioElement.src = '';
      audioElement.load();
    }
    
    setCurrentSong(song);
    setCurrentTime(0);
    
    // Check if it's a Spotify preview URL
    if (song.preview_url && song.preview_url.trim() !== '') {
      const audio = new Audio(song.preview_url);
      audio.crossOrigin = 'anonymous';
      
      audio.addEventListener('loadedmetadata', () => {
        console.log('Audio metadata loaded, duration:', audio.duration);
      });
      
      audio.addEventListener('timeupdate', () => {
        setCurrentTime(audio.currentTime);
      });
      
      audio.addEventListener('ended', () => {
        setIsPlaying(false);
        setCurrentTime(0);
      });
      
      audio.addEventListener('error', (e) => {
        console.error('Audio error:', e);
        setIsPlaying(false);
        setCurrentSong(null);
        alert('Preview not available for this track. Some tracks may not have preview audio.');
      });
      
      audio.volume = volume;
      setAudioElement(audio);
      
      // Wait for audio to be ready, then play
      const attemptPlay = () => {
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              console.log('Preview playing');
              setIsPlaying(true);
            })
            .catch(err => {
              console.error('Play error:', err);
              setIsPlaying(false);
              setCurrentSong(null);
              alert(`Error playing preview: ${err.message || 'Preview not available for this track'}`);
            });
        }
      };
      
      // Try to play when audio is ready
      audio.addEventListener('canplay', attemptPlay, { once: true });
      
      // Load the audio
      audio.load();
      
      // Fallback: try to play after a short delay if ready
      setTimeout(() => {
        if (audio.readyState >= 2 && audio.paused && !isPlaying) {
          attemptPlay();
        }
      }, 300);
      return;
    }
    
    // Handle local file playback
    if (song.file_path) {
      const audioUrl = `http://localhost:5000${song.file_path}`;
      console.log('Loading audio from:', audioUrl);
      
      // First verify the file exists
      fetch(audioUrl, { method: 'HEAD' })
        .then(response => {
          if (!response.ok) {
            throw new Error(`File not found (${response.status})`);
          }
          
          const audio = new Audio(audioUrl);
          audio.crossOrigin = 'anonymous';
          
          audio.addEventListener('loadedmetadata', () => {
            console.log('Audio metadata loaded, duration:', audio.duration);
          });
          
          audio.addEventListener('timeupdate', () => {
            setCurrentTime(audio.currentTime);
          });
          
          audio.addEventListener('ended', () => {
            setIsPlaying(false);
            setCurrentTime(0);
          });
          
          audio.addEventListener('error', (e) => {
            console.error('Audio error:', e);
            console.error('Audio error details:', audio.error);
            setIsPlaying(false);
            let errorMsg = 'Unknown error';
            if (audio.error) {
              switch(audio.error.code) {
                case audio.error.MEDIA_ERR_ABORTED:
                  errorMsg = 'Playback aborted';
                  break;
                case audio.error.MEDIA_ERR_NETWORK:
                  errorMsg = 'Network error';
                  break;
                case audio.error.MEDIA_ERR_DECODE:
                  errorMsg = 'Decode error - file may be corrupted';
                  break;
                case audio.error.MEDIA_ERR_SRC_NOT_SUPPORTED:
                  errorMsg = 'Audio format not supported';
                  break;
              }
            }
            alert(`Error playing audio file: ${errorMsg}`);
          });
          
          audio.addEventListener('canplay', () => {
            console.log('Audio can play');
          });
          
          audio.addEventListener('canplaythrough', () => {
            console.log('Audio can play through');
          });
          
          audio.addEventListener('loadstart', () => {
            console.log('Audio load started');
          });
          
          // Set initial volume
          audio.volume = volume;
          
          setAudioElement(audio);
          
          // Set up play handler
          const attemptPlay = () => {
            const playPromise = audio.play();
            if (playPromise !== undefined) {
              playPromise
                .then(() => {
                  console.log('Audio playing');
                  setIsPlaying(true);
                })
                .catch(err => {
                  console.error('Play error:', err);
                  setIsPlaying(false);
                  alert(`Error playing audio: ${err.message || 'Please check if the file exists and is a valid audio file'}`);
                });
            }
          };
          
          // Try to play when enough data is loaded
          audio.addEventListener('canplay', attemptPlay, { once: true });
          
          // Load the audio
          audio.load();
          
          // Fallback: try after a short delay if audio is ready
          setTimeout(() => {
            if (audio.readyState >= 2 && audio.paused) {
              attemptPlay();
            }
          }, 200);
        })
        .catch(err => {
          console.error('File check error:', err);
          alert(`Cannot access audio file: ${err.message}. Please make sure the file was uploaded correctly.`);
          setIsPlaying(false);
          setCurrentSong(null);
        });
    } else {
      // No preview URL and no file path - show appropriate message
      if (song.spotify_id) {
        alert('Preview not available for this track. Some Spotify tracks may not have preview audio available.');
      } else {
        alert('No audio file available for this song');
      }
      setCurrentSong(null);
    }
  };

  const handlePause = () => {
    console.log('Pause clicked, audioElement:', audioElement);
    if (audioElement) {
      audioElement.pause();
      setIsPlaying(false);
    } else {
      console.warn('No audio element to pause');
    }
  };

  const handleResume = () => {
    console.log('Resume clicked, audioElement:', audioElement, 'currentSong:', currentSong);
    if (audioElement) {
      const playPromise = audioElement.play();
      if (playPromise !== undefined) {
        playPromise.then(() => {
          console.log('Audio resumed');
          setIsPlaying(true);
        }).catch(err => {
          console.error('Resume error:', err);
          alert(`Error resuming audio: ${err.message}`);
        });
      }
    } else if (currentSong) {
      // If audio element is lost, recreate it
      console.log('Recreating audio element for song:', currentSong);
      handlePlaySong(currentSong);
    } else {
      console.warn('No audio element and no current song to play');
    }
  };

  const handleVolumeChange = (newVolume) => {
    setVolume(newVolume);
    if (audioElement) {
      audioElement.volume = newVolume;
    }
  };

  // Update volume when audio element changes
  useEffect(() => {
    if (audioElement) {
      audioElement.volume = volume;
    }
  }, [audioElement, volume]);

  const handleAddSong = async (songData) => {
    try {
      // Auto-detect duration from audio file
      let duration = 0;
      try {
        const audio = document.createElement('audio');
        audio.preload = 'metadata';
        audio.src = URL.createObjectURL(songData.file);
        await new Promise((resolve, reject) => {
          audio.onloadedmetadata = () => {
            duration = Math.floor(audio.duration);
            URL.revokeObjectURL(audio.src);
            resolve();
          };
          audio.onerror = reject;
          // Timeout after 5 seconds
          setTimeout(() => {
            URL.revokeObjectURL(audio.src);
            resolve(); // Continue even if metadata doesn't load
          }, 5000);
        });
      } catch (err) {
        console.error('Error getting duration:', err);
        duration = 0; // Default to 0 if can't detect
      }

      const formData = new FormData();
      formData.append('audio', songData.file);
      formData.append('title', songData.title);
      formData.append('artist', songData.artist);
      formData.append('album', songData.artist || 'Unknown Album'); // Use artist as default album
      formData.append('duration', duration.toString());

      const response = await axios.post(`${API_URL}/songs`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      // Add to current playlist
      if (currentPlaylist) {
        await axios.post(`${API_URL}/playlists/${currentPlaylist.id}/songs`, {
          songId: response.data.id
        });
        loadPlaylist(currentPlaylist.id);
      }

      return response.data;
    } catch (error) {
      console.error('Error adding song:', error);
      throw error;
    }
  };

  const handleCreatePlaylist = async (name, emoji) => {
    try {
      const response = await axios.post(`${API_URL}/playlists`, {
        name,
        emoji,
        created_by: 'User'
      });
      setPlaylists([...playlists, response.data]);
      return response.data;
    } catch (error) {
      console.error('Error creating playlist:', error);
      throw error;
    }
  };

  const handleDeletePlaylist = async (playlistId) => {
    try {
      // Prevent deleting default playlist
      if (playlistId === 'default-playlist') {
        alert('Cannot delete the default playlist');
        return;
      }

      await axios.delete(`${API_URL}/playlists/${playlistId}`);
      
      // Remove from playlists list
      const updatedPlaylists = playlists.filter(p => p.id !== playlistId);
      setPlaylists(updatedPlaylists);
      
      // If deleted playlist was current, clear it or select first available
      if (currentPlaylist?.id === playlistId) {
        if (updatedPlaylists.length > 0) {
          loadPlaylist(updatedPlaylists[0].id);
        } else {
          setCurrentPlaylist(null);
          setCurrentSong(null);
        }
      }
    } catch (error) {
      console.error('Error deleting playlist:', error);
      alert('Error deleting playlist: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleLogin = (userData, token) => {
    setUser(userData);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setIsAuthenticated(false);
    setCurrentPlaylist(null);
    setCurrentSong(null);
    setPlaylists([]);
    if (audioElement) {
      audioElement.pause();
      audioElement.src = '';
    }
  };

  // Show login page if not authenticated
  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  const handleViewChange = (view) => {
    setCurrentView(view);
    if (view === 'library' && playlists.length > 0 && !currentPlaylist) {
      loadPlaylist(playlists[0].id);
    }
  };

  // Show dashboard (music player) if authenticated
  return (
    <div className="app">
      <div className="app-container">
        <Sidebar
          playlists={playlists}
          currentPlaylist={currentPlaylist}
          onPlaylistSelect={(playlistId) => {
            setCurrentView('library');
            loadPlaylist(playlistId);
          }}
          onCreatePlaylist={handleCreatePlaylist}
          onDeletePlaylist={handleDeletePlaylist}
          currentView={currentView}
          onViewChange={handleViewChange}
          user={user}
          onLogout={handleLogout}
        />
        {currentView === 'browse' ? (
          <Browse onSongSelect={handlePlaySong} />
        ) : currentView === 'home' ? (
          <Home 
            onSongSelect={handlePlaySong}
            currentSong={currentSong}
            user={user}
          />
        ) : (
          <MainContent
            playlist={currentPlaylist}
            onSongSelect={handlePlaySong}
            currentSong={currentSong}
            onAddSong={handleAddSong}
            onRefresh={fetchPlaylists}
            user={user}
            onLogout={handleLogout}
          />
        )}
        <RightSidebar />
      </div>
      <PlayerBar
        song={currentSong}
        isPlaying={isPlaying}
        currentTime={currentTime}
        onPause={handlePause}
        onResume={handleResume}
        volume={volume}
        onVolumeChange={handleVolumeChange}
        currentPlaylist={currentPlaylist}
        currentSongIndex={currentPlaylist?.songs?.findIndex(s => s.id === currentSong?.id)}
      />
    </div>
  );
}

export default App;

