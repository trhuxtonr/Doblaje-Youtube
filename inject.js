// Corre en la propia página: escucha los subtítulos que descarga el reproductor
// y le pide la pista en el idioma elegido (o su traducción automática).
(() => {
  const M = 'doblaje-yt';
  const urls = {};
  let previa = null, turno = 0;
  const enviar = (tipo, datos) => window.postMessage({ marca: M, de: 'pagina', tipo, ...datos }, location.origin);
  const esSubs = (u) => typeof u === 'string' && u.includes('/api/timedtext');

  function capturado(url, cuerpo) {
    try {
      if (!cuerpo) return;
      const u = new URL(url, location.href);
      const video = u.searchParams.get('v');
      const json = typeof cuerpo === 'string' ? JSON.parse(cuerpo) : cuerpo;
      if (!json || !json.events) return;
      urls[video] = u.href;
      enviar('subs', { video, idioma: u.searchParams.get('tlang') || u.searchParams.get('lang') || '', json });
    } catch { /* otro formato: se ignora */ }
  }

  const abrir = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (metodo, url, ...resto) {
    const u = String(url);
    if (esSubs(u)) {
      this.addEventListener('load', () => {
        try {
          capturado(u, this.responseType === '' || this.responseType === 'text' ? this.responseText
            : this.responseType === 'json' ? this.response
            : this.responseType === 'arraybuffer' ? new TextDecoder().decode(this.response) : null);
        } catch { /* nada */ }
      });
    }
    return abrir.call(this, metodo, url, ...resto);
  };
  const fetchOriginal = window.fetch;
  window.fetch = function (rec, ...resto) {
    const p = fetchOriginal.call(this, rec, ...resto);
    const u = rec instanceof Request ? rec.url : String(rec);
    if (esSubs(u)) p.then((r) => r.clone().text()).then((t) => capturado(u, t)).catch(() => {});
    return p;
  };

  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const jugador = () => document.getElementById('movie_player');
  const NOMBRES = { es: 'Español', en: 'English' };
  const es = (codigo, idioma) => new RegExp('^' + idioma + '(-|$)', 'i').test(codigo || '');

  function elegir(pistas, idioma) {
    const manual = (p) => p.kind !== 'asr';
    const propias = pistas.filter((p) => es(p.languageCode, idioma));
    const directa = propias.find((p) => manual(p) && /^(es|es-ES|en|en-US)$/i.test(p.languageCode)) ||
      propias.find(manual) || propias[0];
    if (directa) return directa;
    const asr = pistas.find((p) => p.kind === 'asr');
    const origen = (asr && pistas.find((p) => manual(p) && p.languageCode === asr.languageCode)) ||
      pistas.find((p) => manual(p) && /^en/i.test(p.languageCode)) || asr || pistas[0];
    return { ...origen, translationLanguage: { languageCode: idioma, languageName: NOMBRES[idioma] } };
  }

  const yaEsta = (idioma) => {
    const p = jugador().getOption('captions', 'track') || {};
    return es(p.translationLanguage ? p.translationLanguage.languageCode : p.languageCode, idioma);
  };

  // soloVer: solo cambia los subtítulos en pantalla, sin doblaje
  async function cargar(video, idioma, soloVer) {
    const mio = ++turno;
    const vigente = () => mio === turno;
    let pistas = [];
    for (let i = 0; i < 40 && vigente(); i++) {
      const j = jugador();
      try {
        const r = j.getPlayerResponse && j.getPlayerResponse();
        const listo = r && r.videoDetails && r.videoDetails.videoId === video;
        if (listo && !(r.captions && r.captions.playerCaptionsTracklistRenderer)) {
          enviar('sin-subs', { video });
          return;
        }
        if (listo) {
          j.loadModule('captions');
          pistas = j.getOption('captions', 'tracklist', { includeAsr: true }) || [];
          if (pistas.length) break;
        }
      } catch { /* el reproductor aún no está listo */ }
      await esperar(250);
    }
    if (!vigente()) return;
    if (!pistas.length) { enviar('sin-subs', { video }); return; }
    const j = jugador();
    if (soloVer) {
      // YouTube a veces vuelve a poner el inglés al terminar de cargar: se repasa
      for (const ms of [0, 1200, 2000]) {
        await esperar(ms);
        if (!vigente()) return;
        try { if (!yaEsta(idioma)) j.setOption('captions', 'track', elegir(pistas, idioma)); } catch { /* nada */ }
      }
      return;
    }
    if (!previa) { try { previa = j.getOption('captions', 'track') || {}; } catch { previa = {}; } }
    const pista = elegir(pistas, idioma);
    try { j.setOption('captions', 'track', pista); } catch { /* plan B abajo */ }

    // Plan B: reutilizar la dirección que ya usó el reproductor pidiendo el otro idioma
    await esperar(4000);
    if (!vigente() || !urls[video]) return;
    const u = new URL(urls[video]);
    if (es(u.searchParams.get('tlang') || u.searchParams.get('lang'), idioma)) return;
    u.searchParams.set('tlang', idioma);
    u.searchParams.set('fmt', 'json3');
    try { await window.fetch(u.href); } catch { /* sin suerte */ }
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.marca !== M || e.data.de !== 'extension') return;
    if (e.data.tipo === 'cargar') cargar(String(e.data.video), e.data.idioma === 'en' ? 'en' : 'es', !!e.data.soloVer);
    if (e.data.tipo === 'restaurar') {
      turno++;
      const seguir = e.data.mantener && previa && previa.languageCode;
      try { if (previa && !seguir) jugador().setOption('captions', 'track', previa.languageCode ? previa : {}); } catch { /* nada */ }
      previa = null;
    }
  });
})();
