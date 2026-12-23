(async () => {
  const $ = (id) => document.getElementById(id), C = DoblajeCore, S = speechSynthesis, T = C.texto;
  document.documentElement.lang = chrome.i18n.getMessage('@@ui_locale').slice(0, 2);
  document.title = T('nombre');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = T(e.dataset.t);
  const aj = await chrome.storage.local.get(C.POR_DEFECTO);
  const guardar = (k, v) => { aj[k] = v; chrome.storage.local.set({ [k]: v }); };

  const CAMPOS = { voz: 'mujer', vozHombre: 'hombre' };
  function voces() {
    for (const k in CAMPOS) {
      const l = C.etiquetarVoces(S.getVoices(), CAMPOS[k], aj.idioma), id = aj[C.claveVoz(CAMPOS[k], aj.idioma)];
      $(k).replaceChildren(...l.map((x) => new Option(x.texto, x.id)));
      if (!l.length) $(k).append(new Option(T('sinVoz'), ''));
      else $(k).value = l.some((x) => x.id === id) ? id : l[0].id;
    }
    $('textoSiempre').textContent = T('siempre_' + aj.idioma);
  }
  voces();
  S.addEventListener('voiceschanged', voces);
  for (const k in CAMPOS) $(k).onchange = () => guardar(C.claveVoz(CAMPOS[k], aj.idioma), $(k).value);
  $('idioma').value = aj.idioma;
  $('idioma').onchange = () => { guardar('idioma', $('idioma').value); voces(); };
  for (const r of document.getElementsByName('genero')) {
    r.checked = r.value === aj.genero;
    r.onchange = () => { if (r.checked) guardar('genero', r.value); };
  }

  for (const k of ['velocidad', 'maxima', 'original', 'volumenVoz']) {
    const r = $(k), o = document.querySelector(`label[for=${k}] output`);
    const pintar = () => { o.textContent = k === 'original' || k === 'volumenVoz' ? r.value + ' %' : Number(r.value).toLocaleString(document.documentElement.lang, { minimumFractionDigits: 2 }) + '×'; };
    r.value = aj[k]; pintar();
    r.oninput = () => { pintar(); guardar(k, Number(r.value)); };
  }
  for (const k of ['ralentizar', 'ocultar', 'siempreEs']) {
    $(k).checked = aj[k];
    $(k).onchange = () => guardar(k, $(k).checked);
  }

  $('probar').onclick = () => {
    S.cancel();
    window.pruebas = (aj.genero === 'auto' ? ['mujer', 'hombre'] : [aj.genero]).map((genero) => {
      const u = new SpeechSynthesisUtterance(aj.idioma === 'en'
        ? 'Hello, this is how your dubbed videos will sound.' : 'Hola, así sonará el doblaje de tus vídeos.');
      const v = C.elegirVoz(S.getVoices(), { ...aj, genero });
      if (v) u.voice = v;
      u.lang = v ? v.lang : aj.idioma === 'en' ? 'en-US' : 'es-ES';
      u.rate = aj.velocidad; u.volume = aj.volumenVoz / 100;
      S.speak(u);
      return u;
    });
  };

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const hablar = async (tipo) => {
    try {
      const r = await chrome.tabs.sendMessage(tab.id, { tipo });
      $('estado').textContent = r.estado;
      $('alternar').textContent = T(r.activo ? 'desactivar' : 'activar');
      $('alternar').disabled = false;
    } catch { $('estado').textContent = T('recarga'); $('alternar').disabled = true; }
  };
  $('alternar').onclick = () => hablar('alternar');
  await hablar('estado');
  setInterval(() => hablar('estado'), 700);
})();
