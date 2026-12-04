"use strict";
const SCRIPT_ID = "mediaset-max-main";
const matches = ["https://www.mediasetinfinity.es/*", "https://mediasetinfinity.es/*"];
async function configure(enabled, instagram = false) {
  const SCRIPT_ID = instagram ? 'instagram-max-main' : 'mediaset-max-main';
  const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
  if (enabled && !registered.length) {
    await chrome.scripting.registerContentScripts([{
      id: SCRIPT_ID, matches: instagram ? ['https://www.instagram.com/*'] : matches, js: instagram ? ['instagram.js'] : ["core.js", "intercept.js"],
      runAt: "document_start", world: "MAIN", allFrames: true, persistAcrossSessions: true
    }]);
  } else if (!enabled && registered.length) {
    await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
  }
}
let queue = (async () => {
  const { enabled = true } = await chrome.storage.local.get("enabled");
  await configure(enabled);
  const { instagramEnabled = true } = await chrome.storage.local.get('instagramEnabled');
  await configure(instagramEnabled, true);
})();
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !["getSettings", "setEnabled", "getPreferences", "setPreferences"].includes(message?.kind)) return;
  const operation = queue.catch(() => {}).then(async () => {
    if (message.site === 'instagram') {
      if (!['getSettings','setEnabled'].includes(message.kind)) throw new Error('Operación inválida');
      if(message.kind === 'setEnabled') {
        if(typeof message.enabled !== 'boolean') throw new Error('Estado inválido');
        await configure(message.enabled,true);
        await chrome.storage.local.set({instagramEnabled:message.enabled});
      }
      const {instagramEnabled=true}=await chrome.storage.local.get('instagramEnabled');
      return {enabled:instagramEnabled};
    }
    if (["getPreferences", "setPreferences"].includes(message.kind)) {
      if (typeof message.page !== "string" || !message.page.startsWith("/") || message.page.length > 4096) throw new Error("Página inválida");
      const key = "quality:" + message.page;
      if (message.kind === "setPreferences") {
        const heights = message.heights;
        if (heights !== null && (!Array.isArray(heights) || !heights.length || heights.length > 50 || heights.some(h => !Number.isInteger(h) || h <= 0 || h > 16384))) throw new Error("Marca al menos una resolución");
        await chrome.storage.local.set({ [key]: heights === null ? null : [...new Set(heights)] });
      }
      const stored = await chrome.storage.local.get(key);
      return { heights: stored[key] ?? null };
    }
    if (message.kind === "setEnabled") {
      if (typeof message.enabled !== "boolean") throw new Error("Estado inválido");
      await configure(message.enabled);
      await chrome.storage.local.set({ enabled: message.enabled });
    }
    const { enabled = true } = await chrome.storage.local.get("enabled");
    return { enabled };
  });
  queue = operation;
  operation.then(respond, error => respond({ error: error.message }));
  return true;
});
