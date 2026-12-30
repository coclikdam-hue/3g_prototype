/* Capa común del ecosistema MEDIT.
   Este archivo es idéntico en los cuatro prototipos (Centro de Control, Portal Institucional, CMA 3.0 y Verificador):
   si cambias uno, copia los otros. Resuelve cuatro cosas:
     1. Direcciones: a dónde lleva cada enlace, tanto publicado como en el computador.
     2. Estado compartido: módulos e institución (los decide MEDIT) y planes de CMA 3.0.
     3. Auditoría común: lo que pasa en cada sitio queda en la bitácora de MEDIT.
     4. Menú común: la franja superior para pasar de una plataforma a otra.
   Los sitios comparten origen, así que se comunican por localStorage. Solo funciona dentro del mismo navegador.
   En la versión real, esto lo reemplazan el API del ecosistema y sus eventos.
   Si no hay datos de los otros sitios, cada prototipo funciona como si estuviera solo. */
window.Ecosistema = (() => {
  const CLAVE = 'medit-ecosistema-v1', MEDIT = 'medit-control-proto-v1', PORTAL = 'portal-ucundinamarca-v1', CMA = 'cma3:datos:', MAXIMO = 200;
  const PUBLICADO = 'https://coclikdam-hue.github.io';
  const INSTITUCION = 'ucund';
  const SITIOS = {
    medit: { nombre: 'MEDIT Centro de Control', corto: 'Centro de Control', ruta: 'medit_prototype', carpeta: 'prototipo-medit' },
    portal: { nombre: 'Portal Institucional', corto: 'Portal', ruta: 'institutional_portal_prototype', carpeta: 'prototipo_institutional_portal' },
    cma: { nombre: 'CMA 3.0', corto: 'CMA 3.0', ruta: '3g_prototype', carpeta: 'prototipo-cma-3.0', servidor: true },
    verificador: { nombre: 'Verificador de Credenciales', corto: 'Verificador', ruta: 'credential_verifier_prototype', carpeta: 'prototipo_credential_verifier' }
  };

  const leer = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* sin almacenamiento: el sitio sigue funcionando solo */ } };

  /* ---------- 1. Direcciones ---------- */
  const propio = (document.currentScript && document.currentScript.dataset.sitio) || '';
  const lugar = (() => {
    const camino = decodeURIComponent(location.pathname);
    for (const [id, s] of Object.entries(SITIOS)) for (const forma of ['ruta', 'carpeta']) {
      const i = camino.indexOf(`/${s[forma]}/`);
      if (i >= 0) return { id, forma, base: (location.protocol === 'file:' ? 'file://' : location.origin) + camino.slice(0, i) };
    }
    return { id: propio, forma: 'ruta', base: PUBLICADO, solo: true };
  })();
  /* CMA 3.0 necesita un servidor: si se abre con doble clic, se usa el publicado. */
  const url = (sitio, hash = '') => {
    const s = SITIOS[sitio], archivo = location.protocol === 'file:';
    if (archivo && s.servidor) return `${PUBLICADO}/${s.ruta}/${hash}`;
    return encodeURI(`${lugar.base}/${s[lugar.forma]}/`) + (archivo && !lugar.solo ? 'index.html' : '') + hash;
  };

  /* ---------- 2. Estado compartido ---------- */
  const institucion = () => { const db = leer(MEDIT); return db && db.ecosistema ? db.instituciones.find(i => i.id === INSTITUCION) || null : null; };
  const modulo = id => { const i = institucion(); return !i || !i.modulos[id] || !!i.modulos[id].activo; };
  const suspendida = () => (institucion() || {}).estado === 'Suspendida';

  /* Plan de aprendizaje de CMA 3.0 que el portal muestra a profesores y estudiantes. */
  const ESTADOS = { EN_EDICION: 'En edición', EN_REVISION: 'En revisión', OBSERVADO: 'Observado', EN_REVISION_OBS: 'En revisión (observado)', APROBADO: 'Aprobado', APROBADO_FACULTAD: 'Aprobado por Facultad', APROBADO_EFAD: 'Aprobado por EFAD', APROBADO_VIRTUALIZADO: 'Aprobado y virtualizado', ANULADO: 'Anulado', NUEVA_VERSION: 'Nueva versión', RECHAZADO: 'Rechazado', PLANEACION_FINALIZADA: 'Planeación finalizada', PUBLICADO_EJECUCION: 'Publicado para ejecución' };
  const PAD = {
    id: 'pad-0018', codigo: 'PAD-CADI-0018', campo: 'Brecha digital entre zonas urbanas y rurales', tipo: 'CADI', responsable: 'Laura Camila Ríos Peña', estado: 'EN_EDICION',
    rea: [['Analiza', 'las brechas digitales en contextos urbanos y rurales, identificando sus causas y actores.', 40], ['Diseña', 'propuestas de solución tecnológica pertinentes, con enfoque colaborativo e inclusivo.', 25],
      ['Implementa', 'soluciones que aborden la brecha digital, aplicando criterios de viabilidad, usabilidad y sostenibilidad.', 20], ['Valora', 'los resultados e impacto de las soluciones en la reducción de la brecha digital, argumentando su aporte social.', 15]].map(([verbo, descripcion, porcentaje]) => ({ verbo, descripcion, porcentaje }))
  };
  const pad = () => {
    const p = (leer(CMA + 'pads') || []).find(x => x.id === PAD.id) || {}, plan = (leer(CMA + 'planeaciones') || []).find(x => x.pad === PAD.id) || {};
    const estado = p.estado || PAD.estado;
    return {
      ...PAD, campo: p.campo || PAD.campo, estado, estadoNombre: ESTADOS[estado] || estado, rea: plan.rea && plan.rea.length ? plan.rea : PAD.rea,
      observaciones: (leer(CMA + 'revisiones') || []).filter(r => r.pad === PAD.id && estado === 'OBSERVADO' && r.devuelta && !r.atendida).map(r => ({ nivel: r.nivel, texto: r.observacion })),
      publicado: estado === 'APROBADO_VIRTUALIZADO'
    };
  };

  /* ---------- 3. Auditoría común ---------- */
  const eventos = () => { const e = leer(CLAVE); return e && Array.isArray(e.eventos) ? e.eventos : []; };
  const hex = () => Math.random().toString(16).slice(2, 6).padEnd(4, '0');
  const registrar = (accion, tipo, actor) => {
    const e = { t: new Date().toISOString(), sitio: lugar.id, accion, tipo, actor: actor || 'Sistema', institucion: INSTITUCION, sello: `EPC ${hex()}…${hex()}` };
    escribir(CLAVE, { eventos: [e, ...eventos()].slice(0, MAXIMO) }); return e;
  };
  /* Deja los cuatro prototipos como el primer día. Conserva el tema y el idioma. */
  const restablecer = () => {
    try { Object.keys(localStorage).filter(k => [CLAVE, MEDIT, PORTAL, 'cma3:perfil'].includes(k) || k.startsWith(CMA)).forEach(k => localStorage.removeItem(k)); } catch (_) { /* sin almacenamiento */ }
  };

  /* Avisa cuando otro sitio, abierto en otra pestaña, cambia algo. También al volver con «Atrás». */
  const alCambiar = fn => {
    const de = k => k === null ? 'todo' : k === MEDIT ? 'medit' : k === PORTAL ? 'portal' : k === CLAVE ? 'auditoria' : k.startsWith(CMA) ? 'cma' : '';
    let espera = 0; const vistos = new Set();
    const avisar = q => { vistos.add(q); clearTimeout(espera); espera = setTimeout(() => { const l = [...vistos]; vistos.clear(); fn(l); }, 120); };
    addEventListener('storage', ev => { const q = de(ev.key); if (q) avisar(q); });
    addEventListener('pageshow', ev => { if (ev.persisted) avisar('todo'); });
  };

  /* ---------- 4. Menú común de plataformas ----------
     Franja superior igual en los cuatro sitios. Al bajar por la página o al ocultarla queda una pestaña arriba, que la vuelve a mostrar.
     Va en un shadow DOM para que los estilos de cada sitio no la cambien. */
  const MENU = [['medit', '#ecosistema', 'Módulos, universidades y auditoría'], ['portal', '', 'Trámites, pagos y aprendizaje'], ['cma', '#/inicio', 'Planeación de campos de aprendizaje'], ['verificador', '', 'Autenticidad de las credenciales']];
  const OCULTA = 'medit-barra';
  const ESTILO = `:host{display:block;position:relative;z-index:60;font:500 14px/1.25 Inter,system-ui,sans-serif;color:#fff}
*{box-sizing:border-box}[hidden]{display:none!important}
.barra{display:flex;align-items:center;gap:8px;height:44px;padding:0 10px 0 16px;background:#0b1a3b;border-bottom:1px solid #22345f}
.flota .barra{position:fixed;top:0;left:0;right:0;box-shadow:0 10px 30px rgb(8 20 50/.35);animation:baja .18s ease-out}
@keyframes baja{from{transform:translateY(-100%)}}
.marca{display:flex;align-items:center;gap:8px;min-height:44px;padding-right:12px;font-weight:700;letter-spacing:.02em}
nav{display:flex;gap:2px;flex:1;min-width:0}
a,button{font:inherit;color:inherit;text-decoration:none;border:0;background:none;cursor:pointer}
nav a{display:flex;align-items:center;gap:8px;min-height:32px;padding:0 12px;border-radius:8px;color:#c6d3ef;white-space:nowrap}
nav a:hover{background:#1b2c55;color:#fff}nav a[aria-current]{background:#1463f3;color:#fff}
nav small{display:none;font-weight:400;color:#a9bade}nav em{font-style:normal;font-size:12px;padding:1px 7px;border-radius:9px;background:#33456f;color:#e6edfc}
.abrir{display:none}.ocultar{display:grid;place-items:center;width:40px;height:40px;margin-left:auto;border-radius:8px;color:#c6d3ef}.ocultar:hover{background:#1b2c55;color:#fff}
.pestana{position:fixed;top:0;left:50%;transform:translateX(-50%);display:flex;align-items:center;justify-content:center;gap:5px;width:64px;height:24px;background:#0b1a3b;border-radius:0 0 12px 12px;box-shadow:0 4px 12px rgb(8 20 50/.3)}
.pestana::after{content:"";position:absolute;inset:0 -8px -12px}
:focus-visible{outline:2px solid #7fb0ff;outline-offset:-2px}
svg{flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
@media(max-width:760px){.barra{padding-left:12px}
.abrir{display:flex;align-items:center;gap:6px;min-height:40px;padding:0 10px;margin-left:2px;border-left:1px solid #33456f;color:#dfe8fb}.abierto .abrir svg{transform:rotate(180deg)}
nav{display:none;position:absolute;top:44px;left:0;right:0;flex-direction:column;gap:4px;padding:8px;background:#0b1a3b;border-radius:0 0 14px 14px;box-shadow:0 16px 30px rgb(8 20 50/.4)}
.flota nav{position:fixed}.abierto nav{display:flex}
nav a{flex-wrap:wrap;align-content:center;gap:0 8px;min-height:52px;padding:6px 12px;font-size:15px}nav small{display:block;flex-basis:100%;font-size:13px}nav a[aria-current] small{color:#dbe8ff}}
@media(prefers-reduced-motion:reduce){.flota .barra{animation:none}}@media print{:host{display:none}}`;
  const flecha = (d, t = 18) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const LOGO = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="stroke:none"><path fill="#60aed9" d="M1 10 12 3v9L1 19z"/><path fill="#3b82ff" d="M12 12l11-7v9l-11 7z"/></svg>';
  let actualizarBarra = () => { };
  const montarBarra = () => {
    const h = document.createElement('div'); h.id = 'eco-barra';
    const r = h.attachShadow({ mode: 'open' }), $ = s => r.querySelector(s);
    r.innerHTML = `<style>${ESTILO}</style><div class="caja"><div class="barra"><a class="marca" href="${url('medit')}" aria-label="MEDIT, ir al inicio">${LOGO}MEDIT</a>
      <button class="abrir" type="button" aria-expanded="false" aria-controls="eco-sitios">${lugar.id ? SITIOS[lugar.id].corto : 'Plataformas'}${flecha('m6 9 6 6 6-6', 16)}</button>
      <nav id="eco-sitios" aria-label="Plataformas de MEDIT"></nav>
      <button class="ocultar" type="button" aria-label="Ocultar el menú de plataformas" title="Ocultar">${flecha('m6 15 6-6 6 6')}</button></div>
      <button class="pestana" type="button" aria-label="Mostrar el menú de plataformas" title="Plataformas de MEDIT">${LOGO}${flecha('m6 9 6 6 6-6', 14)}</button></div>`;
    const caja = $('.caja'), estrecha = matchMedia('(max-width:760px)');
    let oculta = leer(OCULTA) === 'oculta', aLaVista = true, flota = false, abierto = false, desde = 0;
    const pintar = () => {
      caja.className = `caja${flota ? ' flota' : ''}${abierto ? ' abierto' : ''}`;
      h.style.height = oculta ? '0' : '44px';
      $('.barra').hidden = oculta && !flota; $('.pestana').hidden = flota || !(oculta || !aLaVista);
      $('.abrir').setAttribute('aria-expanded', abierto);
    };
    actualizarBarra = () => {
      const nota = id => id === 'cma' && !modulo('cma3') ? 'Inactivo' : suspendida() && (id === 'portal' || id === 'cma') ? 'En pausa' : '';
      $('nav').innerHTML = MENU.map(([id, hash, texto]) => `<a href="${url(id, hash)}"${id === lugar.id ? ' aria-current="page"' : ''}>${SITIOS[id].corto}${nota(id) ? `<em>${nota(id)}</em>` : ''}<small>${texto}</small></a>`).join('');
    };
    const cerrar = () => { if (flota || abierto) { flota = abierto = false; pintar(); } };
    $('.pestana').onclick = () => { if (oculta && scrollY < 44) { oculta = false; escribir(OCULTA, 'visible'); } else flota = true; abierto = estrecha.matches; desde = scrollY; pintar(); $(estrecha.matches ? '.abrir' : 'nav a').focus({ preventScroll: true }); };
    $('.abrir').onclick = () => { abierto = !abierto; pintar(); };
    $('.ocultar').onclick = () => { const f = flota; flota = abierto = false; if (!f) { oculta = true; escribir(OCULTA, 'oculta'); } pintar(); if (!$('.pestana').hidden) $('.pestana').focus({ preventScroll: true }); };
    r.addEventListener('click', ev => { if (ev.target.closest('nav a')) cerrar(); });
    document.addEventListener('pointerdown', ev => { if (!ev.composedPath().includes(h)) cerrar(); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') cerrar(); });
    addEventListener('scroll', () => { if (flota && Math.abs(scrollY - desde) > 60) cerrar(); }, { passive: true });
    new IntersectionObserver(l => { aLaVista = l[l.length - 1].isIntersecting; pintar(); }).observe(h);
    alCambiar(() => actualizarBarra());
    actualizarBarra(); pintar(); document.body.prepend(h);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montarBarra); else montarBarra();

  return { SITIOS, aqui: lugar.id, url, institucion, modulo, suspendida, pad, eventos, registrar, restablecer, alCambiar, actualizarBarra: () => actualizarBarra() };
})();
