(() => {
  const C = DoblajeCore, M = 'doblaje-yt', S = window.speechSynthesis, T = C.texto;
  let aj = { ...C.POR_DEFECTO };
  let activo = false, estado = T('desactivado');
  let lista = [], indice = 0, listaDe = '';
  let video = null, enCurso = null;
  let velPuesta = null, velBase = 1;                          // freno del vídeo
  let intento = -1, avisaInicio = true;                       // voces colgadas
  let volBase = null, volPuesto = null;
  let videoPedido = '', pedidoEn = 0, traducido = '';
  const cache = new Map();

  const idVideo = () => new URLSearchParams(location.search).get('v') || '';
  const reproductor = () => document.getElementById('movie_player');
  const hayAnuncio = () => !!reproductor()?.classList.contains('ad-showing');
  const pedir = (tipo, datos) => window.postMessage({ marca: M, de: 'extension', tipo, ...datos }, location.origin);

  function ponerEstado(t) {
    estado = t;
    const b = document.querySelector('.dyt-boton');
    if (b) { b.title = T('doblaje') + ': ' + t; b.setAttribute('aria-pressed', String(activo)); }
  }

  // ---------- hombre o mujer (modo Auto) ----------
  let ctx = null, analizador = null, fuente = null, flujo = null, bufer = null, escuchado = null;
  let tonos = [], ultimo = 'mujer', fallo = false;
  function soltarOido() {
    try { fuente && fuente.disconnect(); } catch { /* ya suelto */ }
    fuente = flujo = escuchado = null;
    tonos = [];
  }
  function conectarOido() {
    try {
      if (!ctx) {
        ctx = new AudioContext({ sampleRate: 16000 });
        analizador = ctx.createAnalyser();
        analizador.fftSize = 1024;
        bufer = new Float32Array(1024);
      }
      if (ctx.state === 'suspended') ctx.resume();
      if (escuchado !== video) { soltarOido(); escuchado = video; flujo = video.captureStream(); }
      const pista = flujo.getAudioTracks().find((p) => p.readyState === 'live');
      if (!pista) return false;
      if (!fuente || fuente.pista !== pista) { // el audio cambia de pista tras anuncios o saltos
        if (fuente) fuente.disconnect();
        fuente = ctx.createMediaStreamSource(new MediaStream([pista]));
        fuente.pista = pista;
        fuente.connect(analizador); // solo se analiza: no va a los altavoces
      }
      fallo = false;
      return true;
    } catch { fallo = true; return false; }
  }
  function escuchar() {
    if (!activo || aj.genero !== 'auto' || !video || video.paused || video.seeking || hayAnuncio()) return;
    if (!conectarOido()) return;
    analizador.getFloatTimeDomainData(bufer);
    const f = C.tono(bufer, ctx.sampleRate);
    if (!f) return;
    const t = video.currentTime;
    tonos.push({ t, f });
    while (tonos.length && t - tonos[0].t > 20) tonos.shift();
  }
  const tonosEntre = (a, b) => tonos.filter((x) => x.t >= a && x.t <= b).map((x) => x.f);

  // null = todavía no lo sé, espera un poco
  function generoPara(f, t) {
    if (aj.genero !== 'auto') return aj.genero;
    // Con la frase anterior ya entera se sabe mejor quién era: corrige si hubo error
    const ant = lista[indice - 1];
    if (ant && f.ini - ant.fin < 3) ultimo = C.generoDe(tonosEntre(ant.ini, ant.fin), 15) || ultimo;
    const g = C.cambiaDeVoz(tonosEntre(f.ini - 0.05, Math.min(t, f.fin)), ultimo, t - f.ini > 0.75);
    if (g) ultimo = g;
    else if (!fallo && t - f.ini < 0.9) return null;
    return ultimo;
  }

  // ---------- voz ----------
  function callar() {
    enCurso = null;
    soltarFreno();
    S.cancel();
  }

  function hablar(f, siguiente, genero) {
    const limite = siguiente ? siguiente.ini : f.fin + 1.5;
    const hueco = (limite - video.currentTime) / (velPuesta === null ? video.playbackRate || 1 : velBase);
    const u = new SpeechSynthesisUtterance(f.texto);
    const voz = C.elegirVoz(S.getVoices(), { ...aj, genero });
    if (voz) u.voice = voz;
    u.lang = voz ? voz.lang : aj.idioma === 'en' ? 'en-US' : 'es-ES';
    const ritmo = C.ritmoDe(aj.ritmos, voz);
    u.rate = C.velocidadPara(f.texto, hueco, ritmo, aj.velocidad, aj.maxima);
    if (aj.ralentizar) frenar(C.frenoPara(f.texto, hueco, ritmo, u.rate));
    u.volume = aj.volumenVoz / 100;
    const yo = { u, pedida: performance.now(), empezo: 0, previsto: f.texto.length / ritmo / u.rate };
    enCurso = yo;
    u.onstart = () => { yo.empezo = performance.now(); };
    u.onend = () => {
      if (enCurso !== yo) return;
      const s = (performance.now() - yo.empezo) / 1000;
      // Aprende lo rápido que habla la voz elegida
      if (yo.empezo && s > 0.8 && f.texto.length > 20) {
        aprenderRitmo(voz, ritmo * 0.7 + (f.texto.length / s / u.rate) * 0.3);
      }
      if (!yo.empezo) avisaInicio = false; // esta voz no avisa al empezar: no se puede vigilar
      enCurso = null; // el freno lo suelta tic() si la frase siguiente aún no toca
    };
    u.onerror = (e) => {
      if (enCurso !== yo) return;
      enCurso = null;
      soltarFreno();
      if (e.error === 'not-allowed') ponerEstado(T('hazClic'));
      else if (e.error !== 'canceled' && e.error !== 'interrupted') ponerEstado(T('errorVoz') + ': ' + e.error);
    };
    S.speak(u);
  }

  // Se guarda para que el próximo vídeo empiece ya con el ritmo bueno
  function aprenderRitmo(voz, r) {
    const k = C.claveRitmo(voz), nuevo = Math.round(C.limitarRitmo(r) * 10) / 10;
    if (!k || aj.ritmos[k] === nuevo) return;
    guardarRitmos({ ...aj.ritmos, [k]: nuevo });
  }

  // Una voz puede quedarse colgada: se corta y se reintenta la frase una sola vez
  function vigilarVoz() {
    const ahora = performance.now();
    if (!enCurso.empezo) {
      if (!avisaInicio || ahora - enCurso.pedida < 4000) return;
      callar();
      if (intento !== indice) { intento = indice; indice--; }
    } else if (ahora - enCurso.empezo > (enCurso.previsto * 2.5 + 5) * 1000) callar();
  }

  // ---------- velocidad del vídeo ----------
  function frenar(factor) {
    if (velPuesta === null) velBase = video.playbackRate || 1;
    const v = Math.round(velBase * factor * 100) / 100;
    if (v >= velBase) { soltarFreno(); return; }
    velPuesta = v;
    video.playbackRate = v;
  }
  function soltarFreno() {
    if (velPuesta === null) return;
    velPuesta = null;
    if (video) video.playbackRate = velBase;
  }
  function alCambiarVelocidad() {
    // La has cambiado tú mientras estaba frenado: manda la tuya
    if (velPuesta !== null && Math.abs(video.playbackRate - velPuesta) > 0.005) velPuesta = null;
  }

  // ---------- volumen original ----------
  function ajustarVolumen() {
    if (!video) return;
    if (volBase === null) volBase = video.volume;
    const v = hayAnuncio() ? volBase : volBase * aj.original / 100;
    if (Math.abs(video.volume - v) > 0.005) { volPuesto = v; video.volume = v; }
  }
  function alCambiarVolumen() {
    if (!activo || volBase === null) return;
    if (volPuesto !== null && Math.abs(video.volume - volPuesto) < 0.005) return;
    volBase = video.volume; // lo has movido tú: es la nueva referencia
    ajustarVolumen();
  }
  function restaurarVolumen() {
    if (video && volBase !== null) video.volume = volBase;
    volBase = volPuesto = null;
  }

  // ---------- vídeo ----------
  const recolocar = () => {
    if (!activo) return;
    callar();
    tonos = [];
    indice = C.indiceEn(lista, video.currentTime);
  };
  const EVENTOS = { pause: recolocar, seeking: recolocar, volumechange: alCambiarVolumen, ratechange: alCambiarVelocidad };
  function engancharVideo() {
    const v = document.querySelector('#movie_player video');
    if (v === video) return;
    if (video) for (const e in EVENTOS) video.removeEventListener(e, EVENTOS[e]);
    video = v;
    volBase = volPuesto = velPuesta = null;
    if (video) for (const e in EVENTOS) video.addEventListener(e, EVENTOS[e]);
  }

  function usarSubs(id) {
    lista = cache.get(id + aj.idioma);
    listaDe = id;
    indice = video ? C.indiceEn(lista, video.currentTime) : 0;
    ponerEstado(T(lista.length ? 'activo' : 'subsVacios'));
  }

  function prepararVideo() {
    const id = idVideo();
    if (id === videoPedido) return;
    if (id && hayAnuncio()) { callar(); return; } // las pistas llegan con el vídeo, no con el anuncio
    callar();
    videoPedido = id; lista = []; listaDe = ''; indice = 0; intento = -1;
    if (!id) { ponerEstado(T('abreVideo')); return; }
    traducido = id;
    pedir('cargar', { video: id, idioma: aj.idioma });
    if (cache.has(id + aj.idioma)) return usarSubs(id);
    pedidoEn = Date.now();
    ponerEstado(T('buscando'));
  }

  // Sin doblaje: una vez por vídeo y solo con CC encendido, para respetar lo que elijas después
  function traducirEnPantalla() {
    const id = idVideo();
    if (!aj.siempreEs || !id || id === traducido || hayAnuncio()) return;
    if (document.querySelector('#movie_player .ytp-subtitles-button')?.getAttribute('aria-pressed') !== 'true') return;
    traducido = id;
    pedir('cargar', { video: id, idioma: aj.idioma, soloVer: true });
  }

  function tic() {
    ponerBoton();
    if (!activo) { traducirEnPantalla(); return; }
    engancharVideo();
    prepararVideo();
    if (!video) return;
    ajustarVolumen();
    if (!listaDe && pedidoEn && Date.now() - pedidoEn > 18000) {
      pedidoEn = 0;
      ponerEstado(T('sinEntregar'));
    }
    if (video.paused || video.seeking || hayAnuncio()) { if (enCurso) callar(); return; }
    // Por si el navegador no avisa de que la voz ha terminado
    if (enCurso && !S.speaking && !S.pending && performance.now() - enCurso.pedida > 1500) enCurso = null;
    if (enCurso) vigilarVoz();
    if (enCurso || listaDe !== idVideo()) return;
    const t = video.currentTime;
    // Si va muy retrasado, salta a lo que se está diciendo ahora
    while (indice < lista.length - 1 && t - lista[indice].fin > 4) indice++;
    const f = lista[indice];
    if (!f || t < f.ini - 0.1) { soltarFreno(); return; }
    const genero = generoPara(f, t);
    if (!genero) return;
    indice++;
    if (aj.genero === 'auto') {
      ponerEstado(T(fallo ? 'noOigo' : 'vozde' + genero));
    }
    hablar(f, lista[indice], genero);
  }

  function activar(si) {
    if (si === activo) return;
    activo = si;
    document.documentElement.classList.toggle('dyt-ocultar', activo && aj.ocultar);
    if (activo) { videoPedido = ''; ponerEstado(T('iniciando')); tic(); }
    else { callar(); soltarOido(); if (ctx) ctx.suspend(); restaurarVolumen(); pedir('restaurar', { mantener: aj.siempreEs }); ponerEstado(T('desactivado')); }
  }

  // ---------- botón ----------
  function ponerBoton() {
    const barra = document.querySelector('#movie_player .ytp-right-controls-left') ||
      document.querySelector('#movie_player .ytp-right-controls');
    if (!barra || barra.querySelector('.dyt-boton')) return;
    document.querySelectorAll('.dyt-boton').forEach((x) => x.remove());
    const b = document.createElement('button');
    b.className = 'ytp-button dyt-boton';
    b.setAttribute('aria-label', T('doblaje'));
    const s = document.createElement('span');
    s.textContent = aj.idioma.toUpperCase();
    b.append(s);
    b.addEventListener('click', (e) => { e.stopPropagation(); activar(!activo); });
    barra.prepend(b);
    ponerEstado(estado);
  }

  function pintarBoton() {
    const s = document.querySelector('.dyt-boton span');
    if (s) s.textContent = aj.idioma.toUpperCase();
  }

  // ---------- mensajes ----------
  window.addEventListener('message', (e) => {
    const d = e.data;
    if (e.source !== window || !d || d.marca !== M || d.de !== 'pagina') return;
    const destino = d.tipo === 'subs' && ['es', 'en'].find((i) => C.esIdioma(d.idioma, i));
    if (destino) {
      cache.set(d.video + destino, C.frases(d.json));
      if (activo && destino === aj.idioma && d.video === idVideo() && listaDe !== d.video) usarSubs(d.video);
    }
    if (d.tipo === 'sin-subs' && activo && d.video === idVideo() && !listaDe) {
      pedidoEn = 0;
      ponerEstado(T('sinSubs'));
    }
  });
  const guardarRitmos = (ritmos) => { aj.ritmos = ritmos; chrome.storage.local.set({ ritmos }); };
  chrome.runtime.onMessage.addListener((m, _q, responder) => {
    if (m.tipo === 'alternar') activar(!activo);
    responder({ activo, estado });
  });
  chrome.storage.local.get(C.POR_DEFECTO).then((v) => { aj = v; pintarBoton(); });
  chrome.storage.onChanged.addListener((cambios) => {
    for (const k in cambios) if (k in aj) aj[k] = cambios[k].newValue ?? C.POR_DEFECTO[k];
    if (cambios.siempreEs) traducido = '';
    if (cambios.idioma) { traducido = videoPedido = ''; pintarBoton(); }
    if (cambios.ralentizar && !aj.ralentizar) soltarFreno();
    if (cambios.genero) { soltarOido(); if (activo && listaDe) ponerEstado(T('activo')); }
    document.documentElement.classList.toggle('dyt-ocultar', activo && aj.ocultar);
  });
  window.addEventListener('pagehide', () => { if (activo) S.cancel(); });
  S.getVoices();
  setInterval(tic, 100);
  setInterval(escuchar, 40);
})();
