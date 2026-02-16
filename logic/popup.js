// send to offscreen via background
function send(msg) {
  msg.target = 'offscreen';
  chrome.runtime.sendMessage(msg).catch(() => {});
}

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function renderPlaylist(state) {
  const playlistCount = document.getElementById('playlistCount');
  const playlistList = document.getElementById('playlistList');
  const emptyState = document.getElementById('emptyState');
  
  playlistCount.textContent = `${state.playlistLength} track${state.playlistLength !== 1 ? 's' : ''}`;
  playlistList.innerHTML = '';

  if (state.playlistLength === 0) {
    playlistList.appendChild(emptyState);
    return;
  }

  state.playlist.forEach((name, i) => {
    const item = document.createElement('div');
    item.className = 'playlist-item' + (i === state.currentIndex ? ' active' : '');

    const nameEl = document.createElement('span');
    nameEl.textContent = (i === state.currentIndex && state.isPlaying ? '♪ ' : '') + name;

    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-track';
    removeBtn.textContent = '✕';
    removeBtn.addEventListener('click', e => {
      e.stopPropagation();
      send({ type: 'remove_track', index: i });
    });

    item.appendChild(nameEl);
    item.appendChild(removeBtn);
    item.addEventListener('click', () => send({ type: 'play_index', index: i }));
    playlistList.appendChild(item);
  });
}

function applyState(state) {
  const songTitle = document.getElementById('songTitle');
  const songArtist = document.getElementById('songArtist');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const progressFill = document.getElementById('progressFill');
  const currentTimeEl = document.getElementById('currentTime');
  const totalTimeEl = document.getElementById('totalTime');
  
  songTitle.textContent = state.trackName || 'No track selected';
  songArtist.textContent = state.currentIndex >= 0 ? 'Now Playing' : 'Add files to get started';
  playPauseBtn.textContent = state.isPlaying ? '⏸ Pause' : '▶ Play';

  if (state.duration > 0) {
    const pct = (state.currentTime / state.duration) * 100;
    progressFill.style.width = pct + '%';
    currentTimeEl.textContent = formatTime(state.currentTime);
    totalTimeEl.textContent = formatTime(state.duration);
  }

  renderPlaylist(state);
}

// listen for state broadcasts from offscreen
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.target === 'popup' && msg?.type === 'state') {
    applyState(msg.state);
  }
});

// ask for initial state when popup opens
send({ type: 'get_state' });

// file picker
const addFilesBtn = document.getElementById('addFilesBtn');
const fileInput = document.getElementById('fileInput');

addFilesBtn.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', async e => {
  const files = Array.from(e.target.files);

  const tracks = await Promise.all(files.map(file => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve({
        name: file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' '),
        url: reader.result
      });
      reader.readAsDataURL(file);
    });
  }));

  send({ type: 'add_tracks', tracks });
  fileInput.value = '';
});

// controls
const playPauseBtn = document.getElementById('playPauseBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const progressContainer = document.getElementById('progressContainer');

playPauseBtn.addEventListener('click', () => send({ type: 'play_pause' }));
prevBtn.addEventListener('click', () => send({ type: 'prev' }));
nextBtn.addEventListener('click', () => send({ type: 'next' }));

// seek on progress bar click
progressContainer.addEventListener('click', e => {
  const rect = progressContainer.getBoundingClientRect();
  const pct = (e.clientX - rect.left) / rect.width;
  send({ type: 'seek', pct });
});

// keyboard
document.addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); send({ type: 'play_pause' }); }
  if (e.code === 'ArrowRight') send({ type: 'next' });
  if (e.code === 'ArrowLeft') send({ type: 'prev' });
});