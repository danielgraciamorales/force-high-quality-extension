"use strict";
const el = id => document.getElementById(id);
let tabId, pageKey, saved = null, dirty = false, signature = "", busy = false;
let instagram = false;
const checked = () => Array.from(el("options").querySelectorAll("input:checked")).map(input => Number(input.value));
const heightsOf = tracks => [...new Set(tracks.map(t => t.height))].sort((a,b) => b-a);
const mbps = b => (b / 1e6).toLocaleString("es-ES", {maximumFractionDigits: 2});
async function request(message) {
  const result = await chrome.runtime.sendMessage({...message, ...(instagram ? {site:'instagram'} : {})});
  if (result?.error) throw new Error(result.error);
  return result;
}
function renderOptions(available) {
  if (!available?.length) return;
  const next = JSON.stringify(available);
  if (next === signature || dirty) return;
  signature = next;
  const heights = heightsOf(available);
  const selected = saved ?? [heights[0]];
  el("options").replaceChildren();
  for (const height of heights) {
    const group = available.filter(t => t.height === height);
    const rates = group.map(t => t.bandwidth);
    const low = Math.min(...rates), high = Math.max(...rates);
    const label = document.createElement("label"); label.className = "quality";
    const input = document.createElement("input"); input.type = "checkbox"; input.value = String(height); input.checked = selected.includes(height);
    const span = document.createElement("span"); span.textContent = `${height}p`;
    const detail = document.createElement("small"); detail.textContent = `${mbps(low)}${low !== high ? "–"+mbps(high) : ""} Mb/s`;
    span.append(detail); label.append(input, span); el("options").append(label);
    input.addEventListener("change", () => {
      dirty = true;
      el("apply").disabled = busy || !el("enabled").checked || !checked().length;
      el("message").textContent = checked().length ? "Cambios pendientes. Aplica para recargar con estas resoluciones." : "Marca al menos una resolución.";
    });
  }
  el("apply").disabled = busy || !el("enabled").checked || !checked().length;
}
async function refreshStatus() {
  await refreshDrmStatus();
  if(instagram) {
    try {
      const s = await chrome.tabs.sendMessage(tabId,{kind:'status'},{frameId:0});
      el('selected').textContent = s.matched ? 'Coincide con el máximo' : 'Sin confirmar';
      el('actual').textContent = s.actual;
      el('notice').textContent = s.status;
    } catch { el('selected').textContent='Recarga para empezar'; }
    return;
  }
  try {
    const state = await chrome.tabs.sendMessage(tabId, {kind: "getStatus"}, {frameId: 0});
    const tracks = state.manifest?.tracks || [];
    const heights = heightsOf(tracks);
    el("selected").textContent = heights.length ? heights.map(h => `${h}p`).join(" · ") : "Esperando un vídeo";
    el("bitrate").textContent = tracks.length ? `${mbps(Math.min(...tracks.map(t=>t.bandwidth)))}–${mbps(Math.max(...tracks.map(t=>t.bandwidth)))} Mb/s disponibles para el reproductor` : "";
    el("actual").textContent = state.actual ? `${state.actual.width} × ${state.actual.height}` : "Todavía no hay imagen";
    el("notice").textContent = state.manifest?.reason || (tracks.length ? "La elección entre las pistas permitidas depende del reproductor." : "Recarga para detectar el manifiesto. Si la extensión está desactivada, actívala primero.");
    renderOptions(state.manifest?.available);
  } catch {
    el("selected").textContent = "Recarga para empezar";
    el("notice").textContent = "La extensión se aplica al cargar la página.";
  }
}
async function refreshDrmStatus() {
  try {
    const result = await chrome.tabs.sendMessage(tabId, {kind:'getDrmStatus'}, {frameId:0});
    el('drm-warning').hidden = result?.detected !== true;
  } catch { el('drm-warning').hidden = true; }
}
el('open-system').addEventListener('click', async () => {
  try { await chrome.tabs.create({url:'chrome://settings/system'}); }
  catch { el('message').textContent='Abre chrome://settings/system en una pestaña para cambiar la aceleración gráfica.'; }
});
el("enabled").addEventListener("change", async () => {
  const checkbox = el("enabled"); checkbox.disabled = true;
  try { await request({kind: "setEnabled", enabled: checkbox.checked}); el("message").textContent = "Guardado. Recarga el vídeo para aplicar el cambio."; }
  catch (error) { checkbox.checked = !checkbox.checked; el("message").textContent = error.message; }
  finally { checkbox.disabled = false; el("apply").disabled = busy || !checkbox.checked || !checked().length; }
});
el("apply").addEventListener("click", async () => {
  const heights = checked();
  if (!heights.length || busy) return;
  busy = true; el("apply").disabled = true;
  try {
    await request({kind: "setPreferences", page: pageKey, heights});
    saved = heights; dirty = false;
    await chrome.tabs.reload(tabId); window.close();
  } catch (error) { el("message").textContent = error.message; busy = false; el("apply").disabled = !checked().length; }
});
el("reload").addEventListener("click", async () => {
  if (dirty) { el("message").textContent = "Usa «Aplicar selección y recargar» para guardar las casillas que has cambiado."; return; }
  try { await chrome.tabs.reload(tabId); window.close(); } catch(error) { el("message").textContent = error.message; }
});
(async () => {
  try {
    const [activeTab] = await chrome.tabs.query({active:true,currentWindow:true});
    instagram = /^https:\/\/www\.instagram\.com\//i.test(activeTab?.url || '');
    if(instagram) {
      el('site').textContent='Instagram'; el('badge').textContent='Experimental';
      el('qualities').hidden=true; el('selection-help').hidden=true; el('apply').hidden=true;
      el('mode').textContent='Elegir la variante máxima';
      el('selection-label').textContent='ESTADO DEL FILTRO';
      el('footer-note').textContent='La integración con Instagram está en pruebas. «Sin confirmar» significa que no se ha detectado un manifiesto filtrado.';
    }
    const settings = await request({kind:"getSettings"});
    el("enabled").checked = settings.enabled; el("enabled").disabled = false;
    const tab = activeTab;
    if (!tab?.url || (!instagram && !/^https:\/\/(www\.)?mediasetinfinity\.es\//i.test(tab.url))) {
      el('site').textContent='Mediaset + Instagram'; el('badge').textContent='Sin vídeo';
      el("selected").textContent = "Abre un vídeo";
      el('enabled').disabled=true; el('qualities').hidden=true; el('selection-help').hidden=true; el('apply').hidden=true;
      el("notice").textContent = "Abre Mediaset Infinity o Instagram y vuelve a pulsar el icono de la extensión."; return;
    }
    tabId = tab.id; pageKey = new URL(tab.url).pathname;
    if(!instagram) saved = (await request({kind:"getPreferences",page:pageKey})).heights;
    el("reload").disabled = false;
    if (!settings.enabled) el("message").textContent = "Desactivada. Actívala y recarga para elegir resoluciones.";
    await refreshStatus();
    setInterval(refreshStatus,1500);
  } catch(error) { el("selected").textContent = "No se pudo iniciar"; el("message").textContent = error.message; }
})();

el("download").addEventListener("click",async()=>{if(tabId) {
  try { await chrome.tabs.sendMessage(tabId,{kind:'freezeVideo'},{frameId:0}); } catch {}
  await chrome.tabs.create({url:chrome.runtime.getURL("download.html")+"?tab="+tabId});
}else el("message").textContent="Abre un vídeo de Mediaset o Instagram primero.";});
