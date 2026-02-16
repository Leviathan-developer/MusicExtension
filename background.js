let offscreenReady = false;

async function ensureOffscreen() {
  if (offscreenReady) return;
  try {
    await chrome.offscreen.createDocument({
      url: chrome.runtime.getURL('ui/offscreen.html'),
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'audio'
    });
    offscreenReady = true;
  } catch (e) {
    if (e.message?.includes('already exists')) {
      offscreenReady = true;
    }
  }
}

ensureOffscreen();

// route messages from popup to offscreen
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== 'offscreen') return;
  
  if (sender.url?.includes('popup.html')) {
    chrome.runtime.sendMessage(msg).catch(() => {
      sendResponse({error: true});
    });
  }
});