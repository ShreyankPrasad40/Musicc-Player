import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './Browse.css';

const API_URL = 'http://localhost:5000/api';

const Browse = ({ onSongSelect }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [featuredPlaylists, setFeaturedPlaylists] = useState(null);
  const [newReleases, setNewReleases] = useState(null);
  const [categories, setCategories] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [categoryPlaylists, setCategoryPlaylists] = useState(null);
  const [previewTracks, setPreviewTracks] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('featured'); // 'featured', 'search', 'new', 'categories', 'preview'

  useEffect(() => {
    loadFeaturedPlaylists();
    loadNewReleases();
    loadCategories();
  }, []);

  const loadFeaturedPlaylists = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/spotify/featured-playlists`);
      setFeaturedPlaylists(response.data);
    } catch (error) {
      console.error('Error loading featured playlists:', error);
      alert('Failed to load featured playlists: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const loadNewReleases = async () => {
    try {
      const response = await axios.get(`${API_URL}/spotify/new-releases`);
      setNewReleases(response.data);
    } catch (error) {
      console.error('Error loading new releases:', error);
    }
  };

  const loadCategories = async () => {
    try {
      const response = await axios.get(`${API_URL}/spotify/categories`);
      setCategories(response.data);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const loadPreviewTracks = async () => {
    try {
      setLoading(true);
      const allTracks = [];
      
      // First, ensure we have featured playlists loaded
      let playlistsToProcess = featuredPlaylists;
      if (!playlistsToProcess) {
        const response = await axios.get(`${API_URL}/spotify/featured-playlists`);
        playlistsToProcess = response.data;
      }
      
      // Get tracks from featured playlists
      const playlists = playlistsToProcess.playlists?.items || [];
      
      // Process up to 10 playlists to avoid too many API calls
      for (const playlist of playlists.slice(0, 10)) {
        try {
          // Fetch tracks from this playlist
          const tracksResponse = await axios.get(`${API_URL}/spotify/playlists/${playlist.id}/tracks`, {
            params: { limit: 50 }
          });
          
          if (tracksResponse.data.items) {
            // Extract track objects and filter only those with preview URLs
            const tracksWithPreview = tracksResponse.data.items
              .map(item => item.track)
              .filter(track => 
                track && 
                track.id && // Ensure track exists
                track.preview_url && 
                track.preview_url.trim() !== '' &&
                (track.type === 'track' || !track.type) // Ensure it's a track, not an episode
              );
            
            if (tracksWithPreview.length > 0) {
              allTracks.push(...tracksWithPreview);
            }
          }
        } catch (err) {
          console.error(`Error loading tracks from playlist ${playlist.name}:`, err);
          // Continue with other playlists even if one fails
        }
      }
      
      // Remove duplicates based on track ID and limit to 100 tracks
      const uniqueTracks = Array.from(
        new Map(allTracks.map(track => [track.id, track])).values()
      ).slice(0, 100);
      
      setPreviewTracks({ tracks: { items: uniqueTracks } });
    } catch (error) {
      console.error('Error loading preview tracks:', error);
      alert('Failed to load preview tracks: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const loadCategoryPlaylists = async (categoryId) => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/spotify/categories/${categoryId}/playlists`);
      setCategoryPlaylists(response.data);
      setSelectedCategory(categoryId);
    } catch (error) {
      console.error('Error loading category playlists:', error);
      alert('Failed to load category playlists: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    try {
      setLoading(true);
      setActiveTab('search');
      const response = await axios.get(`${API_URL}/spotify/search`, {
        params: { q: searchQuery, type: 'track', limit: 20 }
      });
      setSearchResults(response.data);
    } catch (error) {
      console.error('Error searching:', error);
      alert('Search failed: ' + (error.response?.data?.error || error.message));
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

  return (
    <div className="browse">
      <div className="browse-header">
        <h1>Browse</h1>
        <form onSubmit={handleSearch} className="browse-search">
          <input
            type="text"
            placeholder="Search for songs, artists, albums..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="browse-search-input"
          />
          <button type="submit" className="browse-search-btn">🔍</button>
        </form>
      </div>

      <div className="browse-tabs">
        <button 
          className={activeTab === 'featured' ? 'active' : ''}
          onClick={() => setActiveTab('featured')}
        >
          Featured Playlists
        </button>
        <button 
          className={activeTab === 'new' ? 'active' : ''}
          onClick={() => setActiveTab('new')}
        >
          New Releases
        </button>
        <button 
          className={activeTab === 'preview' ? 'active' : ''}
          onClick={() => {
            setActiveTab('preview');
            if (!previewTracks) {
              loadPreviewTracks();
            }
          }}
        >
          Preview
        </button>
        <button 
          className={activeTab === 'categories' ? 'active' : ''}
          onClick={() => setActiveTab('categories')}
        >
          Categories
        </button>
        {searchResults && (
          <button 
            className={activeTab === 'search' ? 'active' : ''}
            onClick={() => setActiveTab('search')}
          >
            Search Results
          </button>
        )}
      </div>

      <div className="browse-content">
        {loading && (
          <div className="browse-loading">
            <p>Loading...</p>
          </div>
        )}

        {activeTab === 'featured' && featuredPlaylists && (
          <div className="browse-section">
            <h2>Featured Playlists</h2>
            <div className="playlists-grid">
              {featuredPlaylists.playlists?.items?.map((playlist) => (
                <div key={playlist.id} className="playlist-card">
                  <div className="playlist-card-image">
                    {getImageUrl(playlist.images) ? (
                      <img src={getImageUrl(playlist.images)} alt={playlist.name} />
                    ) : (
                      <div className="playlist-card-placeholder">🎵</div>
                    )}
                  </div>
                  <div className="playlist-card-info">
                    <h3>{playlist.name}</h3>
                    <p>{playlist.description || 'By Spotify'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'new' && newReleases && (
          <div className="browse-section">
            <h2>New Releases</h2>
            <div className="albums-grid">
              {newReleases.albums?.items?.map((album) => (
                <div key={album.id} className="album-card">
                  <div className="album-card-image">
                    {getImageUrl(album.images) ? (
                      <img src={getImageUrl(album.images)} alt={album.name} />
                    ) : (
                      <div className="album-card-placeholder">🎵</div>
                    )}
                  </div>
                  <div className="album-card-info">
                    <h3>{album.name}</h3>
                    <p>{album.artists?.map(a => a.name).join(', ') || 'Unknown Artist'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'preview' && (
          <div className="browse-section">
            <h2>Preview Tracks</h2>
            <p className="section-description">Songs from playlists with available preview audio</p>
            {previewTracks?.tracks?.items?.length > 0 ? (
              <div className="search-results">
                <table className="songs-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Artist</th>
                      <th>Album</th>
                      <th>Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewTracks.tracks.items.map((track) => {
                      return (
                        <tr
                          key={track.id}
                          onClick={() => {
                            // Convert Spotify track to app format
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
                          }}
                          className="search-result-row"
                          title="Click to play preview"
                        >
                          <td>
                            <div className="track-info">
                              {getImageUrl(track.album?.images) && (
                                <img 
                                  src={getImageUrl(track.album.images)} 
                                  alt={track.name}
                                  className="track-thumbnail"
                                />
                              )}
                              <span>{track.name}</span>
                            </div>
                          </td>
                          <td>{track.artists?.map(a => a.name).join(', ') || 'Unknown Artist'}</td>
                          <td>{track.album?.name || 'Unknown Album'}</td>
                          <td>{formatDuration(track.duration_ms)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : previewTracks && previewTracks.tracks?.items?.length === 0 ? (
              <p className="no-results">No preview tracks found</p>
            ) : (
              <p className="no-results">Click "Preview" tab to load tracks</p>
            )}
          </div>
        )}

        {activeTab === 'categories' && (
          <div className="browse-section">
            {selectedCategory ? (
              <>
                <button 
                  className="back-button"
                  onClick={() => {
                    setSelectedCategory(null);
                    setCategoryPlaylists(null);
                  }}
                >
                  ← Back to Categories
                </button>
                <h2>Category Playlists</h2>
                {categoryPlaylists && (
                  <div className="playlists-grid">
                    {categoryPlaylists.playlists?.items?.map((playlist) => (
                      <div key={playlist.id} className="playlist-card">
                        <div className="playlist-card-image">
                          {getImageUrl(playlist.images) ? (
                            <img src={getImageUrl(playlist.images)} alt={playlist.name} />
                          ) : (
                            <div className="playlist-card-placeholder">🎵</div>
                          )}
                        </div>
                        <div className="playlist-card-info">
                          <h3>{playlist.name}</h3>
                          <p>{playlist.description || 'By Spotify'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <h2>Browse by Category</h2>
                <div className="categories-grid">
                  {categories?.categories?.items?.map((category) => (
                    <div 
                      key={category.id} 
                      className="category-card"
                      onClick={() => loadCategoryPlaylists(category.id)}
                    >
                      <div className="category-card-image">
                        {getImageUrl(category.icons) ? (
                          <img src={getImageUrl(category.icons)} alt={category.name} />
                        ) : (
                          <div className="category-card-placeholder">🎵</div>
                        )}
                      </div>
                      <div className="category-card-info">
                        <h3>{category.name}</h3>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'search' && searchResults && (
          <div className="browse-section">
            <h2>Search Results for "{searchQuery}"</h2>
            {searchResults.tracks?.items?.length > 0 ? (
              <div className="search-results">
                <table className="songs-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Artist</th>
                      <th>Album</th>
                      <th>Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searchResults.tracks.items.map((track) => {
                      const hasPreview = track.preview_url && track.preview_url.trim() !== '';
                      return (
                        <tr
                          key={track.id}
                          onClick={() => {
                            if (!hasPreview) {
                              alert('Preview not available for this track. Some tracks may not have preview audio.');
                              return;
                            }
                            // Convert Spotify track to app format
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
                          }}
                          className={`search-result-row ${!hasPreview ? 'no-preview' : ''}`}
                          title={!hasPreview ? 'Preview not available for this track' : 'Click to play preview'}
                        >
                        <td>
                          <div className="track-info">
                            {getImageUrl(track.album?.images) && (
                              <img 
                                src={getImageUrl(track.album.images)} 
                                alt={track.name}
                                className="track-thumbnail"
                              />
                            )}
                            <span>{track.name}</span>
                          </div>
                        </td>
                        <td>{track.artists?.map(a => a.name).join(', ') || 'Unknown Artist'}</td>
                        <td>{track.album?.name || 'Unknown Album'}</td>
                        <td>
                          {formatDuration(track.duration_ms)}
                          {!hasPreview && <span className="no-preview-badge" title="Preview not available">🔒</span>}
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="no-results">No results found</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Browse;

