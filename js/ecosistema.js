/* Capa común del ecosistema MEDIT.
   Este archivo es idéntico en los cuatro prototipos (Centro de Control, Portal Institucional, CMA 3.0 y Verificador):
   si cambias uno, copia los otros. Resuelve tres cosas:
     1. Direcciones: a dónde lleva cada enlace, tanto publicado como en el computador.
     2. Estado compartido: módulos e institución (los decide MEDIT) y planes de CMA 3.0.
     3. Auditoría común: lo que pasa en cada sitio queda en la bitácora de MEDIT.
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

  /* Botón para volver a MEDIT. Solo aparece si la visita empezó en el Centro de Control, en esta misma pestaña. */
  const MARCA = 'medit-recorrido';
  const recorrido = v => { try { if (v === undefined) return sessionStorage.getItem(MARCA); v ? sessionStorage.setItem(MARCA, v) : sessionStorage.removeItem(MARCA); } catch (_) { return null; } };
  const volver = () => {
    if (!recorrido() || document.getElementById('eco-volver')) return;
    const d = document.createElement('div'); d.id = 'eco-volver';
    d.innerHTML = `<style>#eco-volver{position:fixed;left:16px;bottom:var(--eco-bajo,16px);z-index:24;display:flex;align-items:center;background:#0d1f45;color:#fff;border-radius:12px;box-shadow:0 8px 24px rgb(8 20 50/.32);font:600 14px/1.2 system-ui,sans-serif}#eco-volver a{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 4px 0 14px;color:#fff;text-decoration:none}#eco-volver button{width:40px;height:44px;border:0;background:none;color:#b9c8ea;font-size:20px;line-height:1;cursor:pointer}#eco-volver :focus-visible{outline:2px solid #fff;outline-offset:-4px;border-radius:12px}@media print{#eco-volver{display:none}}@media(max-width:860px){body::after{content:"";display:block;height:64px}}</style><a href="${url('medit', '#ecosistema')}"><span aria-hidden="true">←</span>Volver a MEDIT</a><button type="button" aria-label="Ocultar este botón">×</button>`;
    d.querySelector('button').onclick = () => { recorrido(''); d.remove(); };
    document.body.append(d);
  };
  if (lugar.id === 'medit') recorrido('1');
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', volver); else volver();

  return { SITIOS, aqui: lugar.id, url, institucion, modulo, suspendida, pad, eventos, registrar, restablecer, alCambiar };
})();
