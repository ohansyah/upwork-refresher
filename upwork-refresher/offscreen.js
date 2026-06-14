const audio = document.getElementById("notifySound");

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "PLAY_SOUND") {
    audio.volume = typeof msg.volume === "number" ? msg.volume : 0.8;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }
});
