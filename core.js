// Lógica pura (sin DOM): subtítulos -> frases con tiempos, voces y velocidad.
const DoblajeCore = (() => {
  const i18n = typeof chrome !== 'undefined' && chrome.i18n;
  const texto = (k) => (i18n && i18n.getMessage(k)) || k;
  const POR_DEFECTO = {
    idioma: i18n && !/^(es|gl|ca|eu)/i.test(i18n.getUILanguage()) ? 'en' : 'es', // idioma al que se dobla
    genero: 'mujer', voz: '', vozHombre: '', vozEn: '', vozHombreEn: '',
    velocidad: 1.1, maxima: 1.8, original: 15, volumenVoz: 100, ocultar: false, siempreEs: false,
    ralentizar: false, ritmos: {} }; // ritmos: lo rápido que habla cada voz, aprendido con el uso

  const limpiar = (t) => t
    .replace(/[\u200b\ufeff]/g, '')
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')   // [Música], (aplausos)
    .replace(/[♪♫]|>>+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^\s*[-–—]\s+/, '')
    .trim();

  // json3 de YouTube -> lista de palabras con inicio y fin en segundos
  function palabras(json) {
    const lineas = (json.events || [])
      .filter((e) => e.segs && !e.aAppend)
      .map((e) => ({
        ini: (e.tStartMs || 0) / 1000,
        dur: (e.dDurationMs || 0) / 1000,
        texto: limpiar(e.segs.map((s) => s.utf8 || '').join(''))
      }))
      .filter((l) => l.texto)
      .sort((a, b) => a.ini - b.ini);
    const res = [];
    lineas.forEach((l, i) => {
      const sig = lineas[i + 1];
      let fin = l.ini + (l.dur || 3);
      if (sig && sig.ini > l.ini) fin = Math.min(fin, sig.ini); // los automáticos se solapan
      const total = l.texto.length;
      let pos = 0;
      for (const p of l.texto.split(' ')) {
        const a = l.ini + (fin - l.ini) * (pos / total);
        pos += p.length;
        res.push({ p, ini: a, fin: l.ini + (fin - l.ini) * (pos / total) });
        pos += 1;
      }
    });
    return res;
  }

  const ABREV = /^(sr|sra|srta|dr|dra|ud|uds|etc|ej|núm|pág|vs|mr|mrs|ms)\.$/i;

  function frases(json) {
    const res = [];
    let act = null;
    const cerrar = () => { if (act && /[\p{L}\p{N}]/u.test(act.texto)) res.push(act); act = null; };
    for (const w of palabras(json)) {
      if (act && w.ini - act.fin > 0.7) cerrar();
      if (!act) act = { ini: w.ini, fin: w.fin, texto: w.p };
      else { act.texto += ' ' + w.p; act.fin = w.fin; }
      const n = act.texto.length;
      const final = /[.!?…]["»”']?$/.test(w.p) && !ABREV.test(w.p);
      if ((final && n >= 12) || (/[,;:]$/.test(w.p) && n > 90) || n > 160) cerrar();
    }
    cerrar();
    return res;
  }

  // Frase por la que seguir tras un salto o una pausa
  function indiceEn(lista, t) {
    for (let i = 0; i < lista.length; i++) {
      const f = lista[i];
      if (f.ini >= t - 0.3) return i;
      if (t < f.fin && (t - f.ini) / (f.fin - f.ini) < 0.5) return i;
    }
    return lista.length;
  }

  // Ritmo = caracteres por segundo de la voz a velocidad 1
  const RITMO = 15;
  const claveRitmo = (voz) => (voz ? voz.voiceURI + '|' + voz.name : '');
  const limitarRitmo = (r) => Math.min(30, Math.max(8, r));
  const ritmoDe = (ritmos, voz) => {
    const r = ritmos && ritmos[claveRitmo(voz)];
    return Number.isFinite(r) ? limitarRitmo(r) : RITMO;
  };

  // Si ni a la velocidad máxima cabe la frase, cuánto frenar el vídeo (1 = nada)
  const FRENO_MINIMO = 0.8;
  function frenoPara(texto, hueco, cps, maxima) {
    if (hueco <= 0.2) return FRENO_MINIMO;
    const sobra = texto.length / cps / maxima / hueco;
    return sobra <= 1.03 ? 1 : Math.max(FRENO_MINIMO, 1 / sobra);
  }

  function velocidadPara(texto, hueco, cps, base, maxima) {
    const necesaria = hueco > 0.2 ? texto.length / cps / hueco : Infinity;
    return Math.max(base, Math.min(Math.max(base, maxima), necesaria));
  }

  const HOMBRES = /^(jorge|juan|diego|carlos|eddy|reed|rocko|grandpa|alex|daniel|fred|tom|aaron|arthur|gordon|rishi|oliver|nathan|evan|lee|ralph|albert|junior)\b/i;
  const MUJERES = /^(m[óo]nica|marisol|paulina|ang[ée]lica|isabela|soledad|francisca|jimena|flo|sandy|shelley|grandma|samantha|ava|allison|susan|zoe|karen|moira|tessa|kate|serena|fiona|kathy|victoria|martha|catherine|nicky|joelle|noelle|stephanie|matilda|isha)\b/i;
  // Voces de broma de macOS
  const BROMA = /^(bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|pipe organ)\b/i;
  const PREFERIDAS = { es: /m[óo]nica|jorge/i, en: /samantha|ava|zoe|daniel|evan|nathan|tom\b|alex/i };
  const REGION = { es: /es[-_]ES/i, en: /en[-_](US|GB)/i };
  // Las voces que no conocemos salen en las dos listas
  const encaja = (v, genero) => !BROMA.test(v.name) && !(genero === 'hombre' ? MUJERES : HOMBRES).test(v.name);
  const esIdioma = (codigo, idioma) => new RegExp('^' + idioma + '([-_]|$)', 'i').test(codigo || '');

  // Dos voces pueden llamarse igual (Mónica y Mónica mejorada): se numeran.
  function etiquetarVoces(voces, genero, idioma) {
    const vistas = {};
    return voces.filter((v) => esIdioma(v.lang, idioma)).map((v) => {
      const base = v.voiceURI + '|' + v.name;
      const n = (vistas[base] = (vistas[base] || 0) + 1);
      const extra = /premium/i.test(v.voiceURI) && !/premium/i.test(v.name) ? ' · premium'
        : /enhanced/i.test(v.voiceURI) && !/mejorad|enhanced/i.test(v.name) ? ' · ' + texto('mejorada') : '';
      return { id: base + '|' + n, voz: v, texto: v.name + extra + (n > 1 ? ` (${n})` : '') + ' — ' + v.lang };
    }).filter((e) => encaja(e.voz, genero)).sort((a, b) => peso(a, idioma) - peso(b, idioma));
  }
  const peso = (e, idioma) => {
    const s = e.voz.name + e.voz.voiceURI;
    return (REGION[idioma].test(e.voz.lang) ? 0 : 10) + (PREFERIDAS[idioma].test(s) ? 0 : 3) +
      (/premium/i.test(s) ? 0 : /enhanced|mejorad/i.test(s) ? 1 : 2);
  };
  // Ajuste donde se guarda cada voz
  const claveVoz = (genero, idioma) => (genero === 'hombre' ? 'vozHombre' : 'voz') + (idioma === 'en' ? 'En' : '');
  const elegirVoz = (voces, aj) => {
    const id = aj[claveVoz(aj.genero, aj.idioma)];
    const l = etiquetarVoces(voces, aj.genero, aj.idioma);
    return (l.find((x) => x.id === id) || l[0] || {}).voz || null;
  };

  // ---------- tono de la voz del vídeo ----------
  // Tono fundamental (Hz) de un trozo de audio, o 0 si no hay voz clara (método YIN)
  function tono(x, fs) {
    const min = Math.floor(fs / 320), max = Math.ceil(fs / 70), n = x.length - max;
    let e = 0;
    for (let i = 0; i < x.length; i++) e += x[i] * x[i];
    if (Math.sqrt(e / x.length) < 0.0008) return 0;
    const d = new Float32Array(max + 1);
    let suma = 0;
    for (let k = 1; k <= max; k++) {
      let s = 0;
      for (let i = 0; i < n; i++) { const r = x[i] - x[i + k]; s += r * r; }
      suma += s;
      d[k] = suma ? s * k / suma : 1;
    }
    for (let k = min; k < max; k++) {
      if (d[k] < 0.18) {
        while (k + 1 < max && d[k + 1] < d[k]) k++;
        return fs / k;
      }
    }
    return 0;
  }

  // Decide con varios tonos. Devuelve null si hay pocos o están en la zona dudosa.
  const FRONTERA = 153;
  function generoDe(tonos, minimo = 6) {
    if (tonos.length < minimo) return null;
    const o = [...tonos].sort((a, b) => a - b), mediana = o[o.length >> 1];
    const agudos = tonos.filter((f) => f > FRONTERA).length / tonos.length;
    if (mediana > FRONTERA + 5 && agudos >= 0.65) return 'mujer';
    if (mediana < FRONTERA - 5 && agudos <= 0.35) return 'hombre';
    return null;
  }

  // Para pasar de hombre a mujer hace falta más: un hombre que enfatiza sube el tono,
  // pero entre medias vuelve a bajar; una mujer casi nunca baja tanto.
  function cambiaDeVoz(tonos, ultimo, agotado) {
    const g = generoDe(tonos);
    if (g !== 'mujer' || ultimo !== 'hombre') return g;
    const o = [...tonos].sort((a, b) => a - b);
    const mediana = o[o.length >> 1], suelo = o[Math.floor(o.length * 0.2)];
    if (mediana > 180 && suelo > 155) return g;
    // Con música hay pocas medidas: si ya no se puede esperar más, valen las que haya
    return (agotado || tonos.length >= 11) && suelo > 142 ? g : null;
  }

  return { claveRitmo, limitarRitmo, ritmoDe, frenoPara, texto, esIdioma, claveVoz, tono, generoDe, cambiaDeVoz, POR_DEFECTO, frases, indiceEn, velocidadPara, etiquetarVoces, elegirVoz };
})();
if (typeof module !== 'undefined') module.exports = DoblajeCore;
