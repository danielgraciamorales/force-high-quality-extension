(() => {
  'use strict';
  // Observe playback signals only: no license requests, keys or media interception.
  const encrypted = new WeakMap();
  document.addEventListener('encrypted', event => {
    if (event.target instanceof HTMLVideoElement) encrypted.set(event.target, event.target.currentSrc);
  }, true);
  document.addEventListener('loadstart', event => {
    if (event.target instanceof HTMLVideoElement) encrypted.delete(event.target);
  }, true);
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== chrome.runtime.id || message?.kind !== 'getDrmStatus') return;
    const videos = Array.from(document.querySelectorAll('video'));
    const visible = videos.filter(v => {
      const box = v.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth;
    });
    const video = visible.find(v => !v.paused) || visible[0];
    // Unknown is not proof of unprotected content. Do not retain previous Reel state.
    reply({detected: Boolean(video && (video.mediaKeys ||
      (encrypted.has(video) && encrypted.get(video) === video.currentSrc)))});
  });
})();
