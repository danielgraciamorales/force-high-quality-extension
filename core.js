/* No network access here: transform only the manifest supplied by the player. */
(() => {
  "use strict";
  const NS = "urn:mpeg:dash:schema:mpd:2011";
  const children = (node, name) => Array.from(node.children)
    .filter(child => child.namespaceURI === NS && child.localName === name);
  const attr = (rep, set, name) => rep.getAttribute(name) || set.getAttribute(name);
  function transform(text, accepted = null) {
    const skip = reason => ({ xml: text, tracks: [], available: [], removed: 0, reason });
    if (accepted !== null && (!Array.isArray(accepted) || !accepted.length || accepted.some(h => !Number.isInteger(h) || h <= 0))) return skip("Selección vacía o inválida: se conserva el original");
    if (typeof text !== "string" || text.length > 2_000_000 || /<!DOCTYPE/i.test(text)) return skip("Formato no compatible");
    const doc = new DOMParser().parseFromString(text, "application/xml");
    const root = doc.documentElement;
    if (doc.getElementsByTagName("parsererror").length || root.localName !== "MPD" || root.namespaceURI !== NS) return skip("XML no válido");
    if (root.getAttribute("type") !== "static") return skip("Los directos conservan su calidad automática");
    const plans = [];
    for (const period of children(root, "Period")) {
      for (const set of children(period, "AdaptationSet")) {
        const reps = children(set, "Representation");
        const video = set.getAttribute("contentType") === "video" ||
          set.getAttribute("mimeType") === "video/mp4" ||
          reps.some(rep => rep.getAttribute("mimeType") === "video/mp4");
        if (!video) continue;
        if (!reps.length) return skip("No se reconocen las pistas de vídeo");
        const tracks = reps.map(rep => ({
          rep,
          width: Number(attr(rep, set, "width")),
          height: Number(attr(rep, set, "height")),
          bandwidth: Number(rep.getAttribute("bandwidth")),
          codec: attr(rep, set, "codecs") || ""
        }));
        if (tracks.some(t => ![t.width, t.height, t.bandwidth].every(n => Number.isFinite(n) && n > 0) ||
          !/^avc[13]\./i.test(t.codec) || t.rep.hasAttribute("dependencyId") || children(t.rep, "SubRepresentation").length)) {
          return skip("Se conserva el original: pistas no compatibles con esta versión");
        }
        tracks.sort((a, b) => (b.width * b.height - a.width * a.height) || (b.bandwidth - a.bandwidth));
        const keep = accepted === null ? [tracks[0]] : tracks.filter(t => accepted.includes(t.height));
        if (!keep.length) return { ...skip("Ninguna resolución elegida está disponible en una parte del vídeo: se conserva el original"), available: tracks.map(({width,height,bandwidth}) => ({width,height,bandwidth})) };
        plans.push({ set, reps, keep, all: tracks });
      }
    }
    if (!plans.length) return skip("Sin pistas de vídeo compatibles");
    let removed = 0;
    const tracks = [];
    const available = [];
    for (const { set, reps, keep, all } of plans) {
      for (const rep of reps) if (!keep.some(t => t.rep === rep)) { set.removeChild(rep); removed++; }
      const values = key => keep.map(t => t[key]);
      for (const [key, value] of Object.entries({ minBandwidth: Math.min(...values("bandwidth")), maxBandwidth: Math.max(...values("bandwidth")),
        minWidth: Math.min(...values("width")), maxWidth: Math.max(...values("width")), minHeight: Math.min(...values("height")), maxHeight: Math.max(...values("height")) })) {
        if (set.hasAttribute(key)) set.setAttribute(key, String(value));
      }
      tracks.push(...keep.map(({width,height,bandwidth}) => ({width,height,bandwidth})));
      available.push(...all.map(({width,height,bandwidth}) => ({width,height,bandwidth})));
    }
    return { xml: removed ? new XMLSerializer().serializeToString(doc) : text, tracks, available, removed, reason: "" };
  }
  Object.defineProperty(window, "__mediasetMaxCore_v1", { value: Object.freeze({ transform }), configurable: true });
})();
