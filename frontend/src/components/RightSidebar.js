import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './RightSidebar.css';

const API_URL = 'http://localhost:5000/api';

const RightSidebar = () => {
  const [popularArtists, setPopularArtists] = useState([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState([]);

  useEffect(() => {
    loadSidebarData();
  }, []);

  const loadSidebarData = async () => {
    try {
      // Load popular artists
      const artistsResponse = await axios.get(`${API_URL}/spotify/search`, {
        params: { q: 'artist:billie OR artist:weeknd OR artist:ariana OR artist:edsheeran OR artist:coldplay', type: 'artist', limit: 5 }
      });
      if (artistsResponse.data.artists?.items) {
        setPopularArtists(artistsResponse.data.artists.items.slice(0, 5));
      }

      // Mock recently played (in real app, this would come from user's history)
      setRecentlyPlayed([
        { name: 'Blinding Lights', artist: 'The Weeknd', image: null },
        { name: 'Him & I', artist: 'G-Eazy, Halsey', image: null },
        { name: 'Let Me Down Slowly', artist: 'Alec Benjamin', image: null }
      ]);
    } catch (error) {
      console.error('Error loading sidebar data:', error);
    }
  };

  const getImageUrl = (images) => {
    if (!images || images.length === 0) return null;
    return images[0].url;
  };

  return (
    <div className="right-sidebar">
      <div className="sidebar-content-scroll">
        <div className="sidebar-section">
          <div className="section-header-sidebar">
            <h3>Most popular artists</h3>
            <a href="#" className="see-all-link-small">See all</a>
          </div>
          <div className="artists-list">
            {popularArtists.map((artist) => (
              <div key={artist.id} className="artist-item">
                <div className="artist-avatar">
                  {getImageUrl(artist.images) ? (
                    <img src={getImageUrl(artist.images)} alt={artist.name} />
                  ) : (
                    <div className="artist-placeholder">{artist.name[0]}</div>
                  )}
                </div>
                <div className="artist-info">
                  <div className="artist-name">{artist.name}</div>
                  <div className="artist-followers">
                    {artist.followers?.total 
                      ? `${(artist.followers.total / 1000000).toFixed(0)}M Followers`
                      : 'Unknown Followers'}
                  </div>
                </div>
                <button className="follow-btn">Follow</button>
              </div>
            ))}
          </div>
        </div>

        <div className="sidebar-section">
          <div className="section-header-sidebar">
            <h3>Recently played</h3>
            <a href="#" className="see-all-link-small">See all</a>
          </div>
          <div className="recently-played-list">
            {recentlyPlayed.map((song, index) => (
              <div key={index} className="recent-song-item">
                <div className="recent-song-image">
                  {song.image ? (
                    <img src={song.image} alt={song.name} />
                  ) : (
                    <div className="recent-song-placeholder">🎵</div>
                  )}
                </div>
                <div className="recent-song-info">
                  <div className="recent-song-title">{song.name}</div>
                  <div className="recent-song-artist">{song.artist}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RightSidebar;

