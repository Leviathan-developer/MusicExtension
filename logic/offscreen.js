const audio = document.getElementById('audioPlayer');
audio.volume = 0.8;

let playlist = [];
let currentIndex = -1;
let isPlaying = false;
let broadcastTimer = null;

function broadcastState() {
  if (broadcastTimer) clearTimeout(broadcastTimer);
  broadcastTimer = setTimeout(() => {
    chrome.runtime.sendMessage({
      target: 'popup',
      type: 'state',
      state: {
        isPlaying,
        currentIndex,
        currentTime: audio.currentTime,
        duration: audio.duration || 0,
        trackName: playlist[currentIndex]?.name || 'No track selected',
        playlistLength: playlist.length,
        playlist: playlist.map(t => t.name)
      }
    }).catch(() => {});
  }, 50);
}

function playTrack(index) {
  if (index < 0 || index >= playlist.length) return;
  currentIndex = index;
  audio.src = playlist[index].url;
  audio.play().catch(err => console.error('play err:', err));
}

// listen to audio events
audio.addEventListener('play', () => { isPlaying = true; broadcastState(); });
audio.addEventListener('pause', () => { isPlaying = false; broadcastState(); });
audio.addEventListener('timeupdate', broadcastState);
audio.addEventListener('ended', () => {
  playTrack((currentIndex + 1) % playlist.length);
});

// handle commands from popup
chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.target !== 'offscreen') return;

  switch (msg.type) {
    case 'add_tracks':
      msg.tracks.forEach(t => playlist.push(t));
      if (currentIndex === -1) playTrack(0);
      broadcastState();
      break;

    case 'play_pause':
      if (!playlist.length) return;
      isPlaying ? audio.pause() : audio.play().catch(() => {});
      break;

    case 'next':
      playTrack((currentIndex + 1) % playlist.length);
      break;

    case 'prev':
      if (audio.currentTime > 3) { audio.currentTime = 0; return; }
      playTrack((currentIndex - 1 + playlist.length) % playlist.length);
      break;

    case 'seek':
      if (audio.duration) audio.currentTime = msg.pct * audio.duration;
      break;

    case 'play_index':
      playTrack(msg.index);
      break;

    case 'remove_track':
      playlist.splice(msg.index, 1);
      if (currentIndex === msg.index) {
        playlist.length > 0
          ? playTrack(Math.min(msg.index, playlist.length - 1))
          : audio.pause();
      } else if (currentIndex > msg.index) {
        currentIndex--;
      }
      broadcastState();
      break;

    case 'get_state':
      broadcastState();
      break;
  }
});