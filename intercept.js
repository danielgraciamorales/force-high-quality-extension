(() => {
  "use strict";
  const core = window.__mediasetMaxCore_v1;
  if (!core || window.__mediasetMaxInstalled_v1) return;
  Object.defineProperty(window, "__mediasetMaxInstalled_v1", { value: true });
  const CHANNEL = "mediaset-max-v1";
  let last = null;
  const preferences = new Map();
  const waiting = new Map();
  function getPreferences(page) {
    if (preferences.has(page)) return Promise.resolve(preferences.get(page));
    if (waiting.has(page)) return waiting.get(page).promise;
    let finish;
    const promise = new Promise(resolve => { finish = resolve; });
    const timer = setTimeout(() => { waiting.delete(page); finish(undefined); }, 1500);
    waiting.set(page, { promise, finish, timer });
    window.postMessage({channel: CHANNEL, kind: "preferences-query", page}, location.origin);
    return promise;
  }
  function report(result, via) {
    last = { channel: CHANNEL, kind: "status", tracks: result.tracks, available: result.available || [], removed: result.removed,
      reason: result.reason, via, page: location.href };
    window.postMessage(last, location.origin);
  }
  window.addEventListener("message", event => {
    if (event.source === window && event.origin === location.origin && event.data?.channel === CHANNEL && event.data.kind === "preferences") {
      const {page, heights} = event.data;
      if (page !== location.pathname || (heights !== null && (!Array.isArray(heights) || !heights.length || heights.some(h => !Number.isInteger(h) || h <= 0 || h > 16384)))) return;
      preferences.set(page, heights);
      const pending = waiting.get(page);
      if (pending) { clearTimeout(pending.timer); waiting.delete(page); pending.finish(heights); }
      return;
    }
    if (event.source === window && event.origin === location.origin && event.data?.channel === CHANNEL &&
      event.data.kind === "query" && last) window.postMessage(last, location.origin);
  });
  function candidate(url) {
    try {
      const parsed = new URL(url, location.href);
      return parsed.protocol === "https:" &&
        (parsed.hostname === "mediasetinfinity.es" || parsed.hostname.endsWith(".mediasetinfinity.es")) &&
        /\.mpd$/i.test(parsed.pathname);
    } catch { return false; }
  }
  function apply(text, via, heights, base) {
    window.postMessage({channel:"quality-download",xml:text,base:new URL(base || location.href,location.href).href,page:location.href},location.origin);
    if (heights === undefined) {
      report({tracks: [], removed: 0, reason: "No se pudieron leer las preferencias: se usa el original"}, via);
      return null;
    }
    try { const result = core.transform(text, heights); report(result, via); return result; }
    catch { report({ tracks: [], removed: 0, reason: "No se pudo analizar: se usa el original" }, via); return null; }
  }

  // Keep URL metadata and cloning semantics: players resolve relative segments against response.url.
  const nativeClone = Response.prototype.clone;
  function preserveMetadata(response, original) {
    for (const key of ["url", "redirected", "type"]) Object.defineProperty(response, key, { value: original[key] });
    Object.defineProperty(response, "clone", { value() { return preserveMetadata(nativeClone.call(this), original); } });
    return response;
  }
  const nativeFetch = window.fetch;
  window.fetch = async function (...args) {
    const page = location.pathname;
    const original = await Reflect.apply(nativeFetch, this, args);
    const input = args[0];
    const url = original.url || (typeof input === "string" || input instanceof URL ? String(input) : input?.url);
    if (!candidate(url) || !original.ok || original.type === "opaque") return original;
    try {
      const heights = await getPreferences(page);
      const result = apply(await nativeClone.call(original).text(), "fetch", heights, url);
      if (!result?.removed) return original;
      const headers = new Headers(original.headers);
      headers.delete("content-length");
      headers.delete("content-encoding");
      return preserveMetadata(new Response(result.xml, {
        status: original.status, statusText: original.statusText, headers
      }), original);
    } catch { return original; }
  };

  // Getters work regardless of whether the player uses onload or readystatechange.
  // Support ArrayBuffer too: several DASH players download manifests as binary data.
  const proto = XMLHttpRequest.prototype;
  const response = Object.getOwnPropertyDescriptor(proto, "response");
  const responseText = Object.getOwnPropertyDescriptor(proto, "responseText");
  const responseXML = Object.getOwnPropertyDescriptor(proto, "responseXML");
  const nativeOpen = proto.open;
  const nativeSend = proto.send;
  const nativeAbort = proto.abort;
  const requests = new WeakMap();
  const cache = new WeakMap();
  function transformed(xhr) {
    if (xhr.readyState !== 4) return null;
    if (cache.has(xhr)) return cache.get(xhr);
    cache.set(xhr, null);
    if (xhr.status < 200 || xhr.status >= 300 || !candidate(xhr.responseURL)) return null;
    try {
      const type = xhr.responseType;
      let text;
      if (type === "" || type === "text") text = responseText.get.call(xhr);
      else if (type === "arraybuffer") text = new TextDecoder("utf-8", { fatal: true }).decode(response.get.call(xhr));
      else if (type === "document") {
        const xml = responseXML.get.call(xhr);
        if (!xml) return null;
        text = new XMLSerializer().serializeToString(xml);
      } else {
        report({ tracks: [], removed: 0, reason: "Tipo de descarga no compatible: se usa el original" }, "XHR");
        return null;
      }
      const result = apply(text, "XHR", requests.get(xhr)?.heights, xhr.responseURL || requests.get(xhr)?.url);
      if (!result?.removed) return null;
      const item = { text: result.xml };
      if (type === "arraybuffer") item.buffer = new TextEncoder().encode(result.xml).buffer;
      if (type === "document" || (type === "" && responseXML.get.call(xhr))) item.doc = new DOMParser().parseFromString(result.xml, "application/xml");
      cache.set(xhr, item);
      return item;
    } catch { return null; }
  }
  Object.defineProperty(proto, "responseText", { ...responseText, get() {
    const original = responseText.get.call(this); // Retain native InvalidStateError behavior.
    return transformed(this)?.text ?? original;
  } });
  Object.defineProperty(proto, "response", { ...response, get() {
    const original = response.get.call(this);
    const item = transformed(this);
    if (!item) return original;
    if (this.responseType === "arraybuffer") return item.buffer;
    if (this.responseType === "document") return item.doc;
    return item.text;
  } });
  Object.defineProperty(proto, "responseXML", { ...responseXML, get() {
    const original = responseXML.get.call(this);
    return transformed(this)?.doc ?? original;
  } });
  proto.open = function (...args) {
    cache.delete(this);
    const prior = requests.get(this);
    if (prior) prior.cancelled = true;
    const result = Reflect.apply(nativeOpen, this, args);
    requests.set(this, {url: String(args[1]), async: args[2] !== false, page: location.pathname, cancelled: false, sent: false});
    return result;
  };
  proto.abort = function (...args) {
    const request = requests.get(this);
    if (request) request.cancelled = true;
    return Reflect.apply(nativeAbort, this, args);
  };
  proto.send = function (...args) {
    const xhr = this;
    const request = requests.get(xhr);
    if (!request || !candidate(request.url) || xhr.readyState !== 1) return Reflect.apply(nativeSend, xhr, args);
    if (request.sent) throw new DOMException("Request already sent", "InvalidStateError");
    request.sent = true;
    function ready() { if (xhr.readyState === 4) transformed(xhr); }
    xhr.addEventListener("readystatechange", ready);
    const cleanup = () => xhr.removeEventListener("readystatechange", ready);
    xhr.addEventListener("loadend", cleanup, { once: true });
    function send(heights) {
      if (request.cancelled || requests.get(xhr) !== request) { cleanup(); return; }
      request.heights = heights;
      return Reflect.apply(nativeSend, xhr, args);
    }
    if (preferences.has(request.page)) return send(preferences.get(request.page));
    if (!request.async) return send(undefined);
    getPreferences(request.page).then(heights => {
      try { send(heights); } catch { cleanup(); xhr.dispatchEvent(new Event("error")); xhr.dispatchEvent(new Event("loadend")); }
    });
  };
  getPreferences(location.pathname);
})();
