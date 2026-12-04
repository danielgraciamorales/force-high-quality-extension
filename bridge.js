(() => {
  "use strict";
  const CHANNEL = "mediaset-max-v1";
  let last = null;
  async function sendPreferences(page) {
    if (page !== location.pathname) return;
    try {
      const result = await chrome.runtime.sendMessage({kind: "getPreferences", page});
      if (!result || result.error) return;
      window.postMessage({channel: CHANNEL, kind: "preferences", page, heights: result.heights}, location.origin);
    } catch { /* The interceptor falls back to the original if settings cannot be read. */ }
  }
  window.addEventListener("message", event => {
    const data = event.data;
    if (event.source === window && event.origin === location.origin && data?.channel === CHANNEL && data.kind === "preferences-query") { sendPreferences(data.page); return; }
    if (event.source !== window || event.origin !== location.origin || data?.channel !== CHANNEL || data.kind !== "status") return;
    const sanitize = list => Array.isArray(list) ? list.slice(0, 200).filter(t =>
      t && [t.width, t.height, t.bandwidth].every(v => typeof v === "number" && Number.isFinite(v) && v > 0))
      .map(t => ({ width: t.width, height: t.height, bandwidth: t.bandwidth })) : [];
    last = { tracks: sanitize(data.tracks), available: sanitize(data.available), removed: Number(data.removed) || 0, reason: String(data.reason || "").slice(0, 180), page: data.page };
  });
  window.postMessage({ channel: CHANNEL, kind: "query" }, location.origin);
  sendPreferences(location.pathname);
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || message?.kind !== "getStatus") return;
    const videos = Array.from(document.querySelectorAll("video"));
    const video = videos.find(v => !v.paused && v.videoWidth) || videos.find(v => v.videoWidth);
    respond({ manifest: last?.page === location.href ? last : null,
      actual: video ? { width: video.videoWidth, height: video.videoHeight } : null });
  });
})();
