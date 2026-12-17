/**
 * Componentes reutilizables de la línea gráfica (HU-05).
 * Funciones que devuelven HTML (texto) y funciones `montar*` que agregan comportamiento.
 */
import { esc } from '../nucleo/util.js';
import { icono } from './iconos.js';
import { estado as estadoCatalogo } from '../flujo/maquina-estados.js';

const ETIQUETAS_INFO = {
  DOCUMENTADO: 'Documentado', PROPUESTA_TECNICA: 'Propuesta', REQUIERE_VALIDACION: 'Por validar',
  INFORMACION_FALTANTE: 'Faltante', CONTRADICCION_DOCUMENTAL: 'Contradicción', SIMULADO: 'Simulado',
};

/** Marca discreta del estado de la información (definición de terminado, sección 3.3). */
export function marca(estadoInfo, nota = '') {
  if (!estadoInfo) return '';
  return `<span class="marca marca--${esc(estadoInfo)}" title="${esc(nota || ETIQUETAS_INFO[estadoInfo])}">${esc(ETIQUETAS_INFO[estadoInfo] || estadoInfo)}</span>`;
}

/** Etiqueta «Dato simulado – fuente: …» (HU-07 CA3). */
export const datoSimulado = (fuente, fecha) =>
  `<span class="dato-simulado" title="La interfaz real no está documentada (Q-5.1-01)">${icono('base', 13)} Dato simulado – fuente: ${esc(fuente)}${fecha ? ` · extracto ${esc(fecha.replace('T', ' '))}` : ''}</span>`;

/** Chip de estado leído del catálogo (CA3). */
export function chipEstado(codigo, { prefijo = '' } = {}) {
  const e = estadoCatalogo(codigo);
  if (!e) return `<span class="chip chip--gris">${esc(codigo || 'Sin estado')}</span>`;
  const ic = { 'verde': 'checkCirculo', 'verde-oscuro': 'checkCirculo', 'lila': 'reloj', 'ambar': 'alerta', 'verde-claro': 'lapiz', 'gris': 'info' }[e.color] || 'info';
  return `<span class="chip chip--${esc(e.color)}${e.activo ? '' : ' chip--inactivo'}" title="${esc(e.fuente || '')}">${icono(ic, 15)}${esc(prefijo)}${esc(e.nombre)}</span>`;
}

/** Chip genérico (Completado, En curso, Pendiente, Validado…). */
export const chip = (texto, tono = 'gris', ic = '') => `<span class="chip chip--${tono}">${ic ? icono(ic, 15) : ''}${esc(texto)}</span>`;

export function migas(items) {
  return `<nav class="migas" aria-label="Migas de pan"><a href="#/inicio" title="Inicio">${icono('casa', 17)}</a>${items.map((it, i) =>
    `${icono('chevronDerecha', 14)}${it.ruta && i < items.length - 1 ? `<a href="${esc(it.ruta)}">${esc(it.texto)}</a>` : `<span${i === items.length - 1 ? ' aria-current="page"' : ''}>${esc(it.texto)}</span>`}`).join('')}</nav>`;
}

/** Encabezado de campo: ícono, rótulo, título, chips y acciones (M01–M06). */
export function encabezadoCampo({ icono: ic = 'campo', rotulo, titulo, subtitulo = '', chips = [], acciones = '' }) {
  return `<header class="enc-campo">
    <div class="enc-campo__icono">${icono(ic, 38)}</div>
    <div class="enc-campo__texto">
      ${rotulo ? `<div class="enc-campo__rotulo">${esc(rotulo)}</div>` : ''}
      <h1 class="enc-campo__titulo">${esc(titulo)}</h1>
      ${subtitulo ? `<p class="subtitulo" style="margin:-2px 0 8px">${esc(subtitulo)}</p>` : ''}
      <div class="fila" style="gap:8px">${chips.join('')}</div>
    </div>
    <div class="enc-campo__acciones">${acciones}</div>
  </header>`;
}

export const chipDato = (etiqueta, valor) => `<span class="chip-dato">${etiqueta ? `${esc(etiqueta)}: ` : ''}${esc(valor)}</span>`;

/** Pestañas: [{id, texto, icono, deshabilitada, nota}] */
export function pestanas(lista, activa) {
  return `<div class="pestanas" role="tablist">${lista.map((p) =>
    `<button class="pestana" role="tab" data-pestana="${esc(p.id)}" aria-selected="${p.id === activa}" ${p.deshabilitada ? `disabled title="${esc(p.nota || '')}"` : ''}>${p.icono ? icono(p.icono, 18) : ''}${esc(p.texto)}</button>`).join('')}</div>`;
}
export function montarPestanas(raiz, alCambiar) {
  raiz.querySelectorAll('[data-pestana]').forEach((b) => b.addEventListener('click', () => {
    raiz.querySelectorAll('[data-pestana]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    alCambiar(b.dataset.pestana);
  }));
}

export const circular = (valor, { tam = '', color = '' } = {}) =>
  `<div class="circular ${tam ? `circular--${tam}` : ''}" style="--v:${Number(valor) || 0};${color ? `--c:${color}` : ''}" role="img" aria-label="${Number(valor) || 0}%"><b>${Number(valor) || 0}%</b></div>`;

export const barra = (valor, tono = '') =>
  `<div class="barra ${tono ? `barra--${tono}` : ''}" role="progressbar" aria-valuenow="${Number(valor) || 0}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.max(0, Math.min(100, Number(valor) || 0))}%"></span></div>`;

export const spinner = (texto = 'Consultando…') => `<span class="cargando"><span class="spinner"></span>${esc(texto)}</span>`;

export const aviso = (texto, tono = '', ic = 'info') => `<div class="aviso ${tono ? `aviso--${tono}` : ''}">${icono(ic, 18)}<div>${texto}</div></div>`;

/* ---------------- Modal ---------------- */
export function modal({ titulo, cuerpo, pie = '', ancho = false, alCerrar } = {}) {
  const fondo = document.createElement('div');
  fondo.className = 'modal-fondo';
  fondo.innerHTML = `<div class="modal ${ancho ? 'modal--ancho' : ''}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
    <div class="modal__cabeza"><h3>${esc(titulo)}</h3><button class="boton-icono" data-cerrar aria-label="Cerrar">${icono('cerrar')}</button></div>
    <div class="modal__cuerpo">${cuerpo}</div>
    ${pie ? `<div class="modal__pie">${pie}</div>` : ''}</div>`;
  const cerrar = () => { fondo.remove(); document.removeEventListener('keydown', esc_); alCerrar?.(); };
  const esc_ = (e) => { if (e.key === 'Escape') cerrar(); };
  fondo.addEventListener('click', (e) => { if (e.target === fondo || e.target.closest('[data-cerrar]')) cerrar(); });
  document.addEventListener('keydown', esc_);
  document.body.appendChild(fondo);
  fondo.querySelector('.modal button:not([data-cerrar]), .modal input, .modal select, .modal textarea')?.focus();
  return { elemento: fondo, cerrar };
}

/* ---------------- Toast ---------------- */
export function toast(mensaje, tipo = 'ok', ms = 3800) {
  let zona = document.querySelector('.toasts');
  if (!zona) { zona = document.createElement('div'); zona.className = 'toasts'; zona.setAttribute('aria-live', 'polite'); document.body.appendChild(zona); }
  const t = document.createElement('div');
  t.className = `toast ${tipo !== 'ok' ? `toast--${tipo}` : ''}`;
  t.innerHTML = `${icono(tipo === 'error' ? 'alerta' : tipo === 'aviso' ? 'info' : 'checkCirculo', 18)}<div>${esc(mensaje)}</div>`;
  zona.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/* ---------------- Tabla con filtros y orden ---------------- */
/**
 * montarTabla(contenedor, { columnas:[{id, titulo, ordenable, render(fila)}], filas, filtros:[{id, etiqueta, opciones:[{valor,texto}], campo}], busqueda:{campos:[]}, vacio })
 */
export function montarTabla(contenedor, cfg) {
  const est = { texto: '', filtros: {}, orden: null, dir: 1 };
  const filtrosHtml = `<div class="tabla-filtros">
    ${cfg.busqueda ? `<div class="buscador" style="width:240px">${icono('buscar', 16)}<input type="search" placeholder="${esc(cfg.busqueda.placeholder || 'Buscar…')}" data-t-buscar></div>` : ''}
    ${(cfg.filtros || []).map((f) => `<label>${icono('filtro', 15)}${esc(f.etiqueta)}<select class="control" style="min-height:34px;height:34px;padding:4px 30px 4px 10px;width:auto" data-t-filtro="${esc(f.id)}"><option value="">Todos</option>${f.opciones.map((o) => `<option value="${esc(o.valor)}">${esc(o.texto)}</option>`).join('')}</select></label>`).join('')}
    ${(cfg.filtros || []).length || cfg.busqueda ? '<button class="btn btn--suave btn--sm" data-t-limpiar>Limpiar filtros</button>' : ''}
  </div>`;
  contenedor.innerHTML = `${filtrosHtml}<div class="tabla-contenedor"><table class="tabla"><thead><tr>${cfg.columnas.map((c) =>
    `<th ${c.ordenable ? `data-orden="${esc(c.id)}"` : ''}>${esc(c.titulo)}${c.ordenable ? `<span class="flecha-orden">${icono('orden', 13)}</span>` : ''}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
  const tbody = contenedor.querySelector('tbody');
  const pintar = () => {
    let filas = cfg.filas.filter((f) => {
      if (est.texto && !(cfg.busqueda?.campos || []).some((c) => String(f[c] ?? '').toLowerCase().includes(est.texto))) return false;
      return Object.entries(est.filtros).every(([id, v]) => !v || String(f[(cfg.filtros.find((x) => x.id === id)?.campo) || id]) === v);
    });
    if (est.orden) filas = [...filas].sort((a, b) => String(a[est.orden] ?? '').localeCompare(String(b[est.orden] ?? ''), 'es', { numeric: true }) * est.dir);
    tbody.innerHTML = filas.length ? filas.map((f) => `<tr${cfg.claseFila ? ` class="${cfg.claseFila(f)}"` : ''}>${cfg.columnas.map((c) => `<td>${c.render ? c.render(f) : esc(f[c.id])}</td>`).join('')}</tr>`).join('')
      : `<tr><td class="tabla__vacia" colspan="${cfg.columnas.length}">${esc(cfg.vacio || 'Sin resultados')}</td></tr>`;
    cfg.alPintar?.(tbody);
  };
  contenedor.querySelector('[data-t-buscar]')?.addEventListener('input', (e) => { est.texto = e.target.value.toLowerCase(); pintar(); });
  contenedor.querySelectorAll('[data-t-filtro]').forEach((s) => s.addEventListener('change', () => { est.filtros[s.dataset.tFiltro] = s.value; pintar(); }));
  contenedor.querySelector('[data-t-limpiar]')?.addEventListener('click', () => {
    est.texto = ''; est.filtros = {};
    contenedor.querySelectorAll('[data-t-filtro]').forEach((s) => { s.value = ''; });
    const b = contenedor.querySelector('[data-t-buscar]'); if (b) b.value = '';
    pintar();
  });
  contenedor.querySelectorAll('th[data-orden]').forEach((th) => th.addEventListener('click', () => {
    est.dir = est.orden === th.dataset.orden ? -est.dir : 1; est.orden = th.dataset.orden;
    contenedor.querySelectorAll('th[data-orden]').forEach((x) => x.removeAttribute('aria-sort'));
    th.setAttribute('aria-sort', est.dir === 1 ? 'ascending' : 'descending');
    pintar();
  }));
  pintar();
  return { actualizar: (filas) => { cfg.filas = filas; pintar(); } };
}

/* ---------------- Formularios ---------------- */
/** Contadores de caracteres «364 / 1000» para textarea/input con maxlength o data-max (CA2). */
export function montarContadores(raiz) {
  raiz.querySelectorAll('[data-max]').forEach((el) => {
    const max = Number(el.dataset.max);
    const c = document.createElement('div');
    c.className = 'contador';
    el.insertAdjacentElement('afterend', c);
    const act = () => { c.textContent = `${el.value.length} / ${max}`; c.classList.toggle('contador--excedido', el.value.length > max); };
    el.addEventListener('input', act); act();
  });
}

/**
 * Valida un formulario: [data-obligatorio], [data-max]. Muestra el error junto al campo
 * y devuelve la lista de pendientes (E1 RF-AG-008: indicar qué falta y no continuar).
 */
export function validarFormulario(form) {
  const pendientes = [];
  form.querySelectorAll('.campo').forEach((c) => { c.classList.remove('campo--error'); c.querySelector('.campo__error')?.remove(); });
  form.querySelectorAll('[data-obligatorio], [data-max]').forEach((el) => {
    const campo = el.closest('.campo');
    const etiqueta = campo?.querySelector('label, .campo__etiqueta')?.textContent.trim() || el.name;
    let error = '';
    const valor = el.matches('.multiple') ? (el.dataset.valores || '') : (el.value || '').trim();
    if (el.hasAttribute('data-obligatorio') && !valor) error = `«${etiqueta}» es obligatorio.`;
    else if (el.dataset.max && (el.value || '').length > Number(el.dataset.max)) error = `«${etiqueta}» admite hasta ${el.dataset.max} caracteres.`;
    if (error && campo) {
      pendientes.push(error);
      campo.classList.add('campo--error');
      campo.insertAdjacentHTML('beforeend', `<div class="campo__error">${icono('alerta', 14)}${esc(error)}</div>`);
    }
  });
  return pendientes;
}

/** Control numérico − n + */
export function montarNumeros(raiz) {
  raiz.querySelectorAll('.numero').forEach((n) => {
    const inp = n.querySelector('input');
    n.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      const v = Number(inp.value || 0) + Number(b.dataset.paso);
      const min = inp.min !== '' ? Number(inp.min) : -Infinity; const max = inp.max !== '' ? Number(inp.max) : Infinity;
      inp.value = Math.max(min, Math.min(max, v)); inp.dispatchEvent(new Event('change'));
    }));
  });
}
export const numero = (nombre, valor, { min = 0, max = 99 } = {}) =>
  `<div class="numero"><button type="button" data-paso="-1" aria-label="Disminuir">${icono('menos', 16)}</button><input type="number" name="${esc(nombre)}" value="${esc(valor)}" min="${min}" max="${max}"><button type="button" data-paso="1" aria-label="Aumentar">${icono('mas', 16)}</button></div>`;

/** Selector múltiple con chips removibles. */
export function montarSelectorMultiple(el, { opciones, seleccion = [], placeholder = 'Seleccionar…', alCambiar } = {}) {
  let sel = [...seleccion];
  el.classList.add('multiple');
  const pintar = () => {
    el.dataset.valores = sel.join(',');
    const texto = (v) => opciones.find((o) => o.valor === v)?.texto || v;
    el.innerHTML = `<div class="multiple__caja" tabindex="0" role="button" aria-haspopup="listbox">${sel.length ? sel.map((v) =>
      `<span class="multiple__chip">${esc(texto(v))}<button type="button" data-quitar="${esc(v)}" aria-label="Quitar ${esc(texto(v))}">${icono('cerrar', 12)}</button></span>`).join('') : `<span class="multiple__placeholder">${esc(placeholder)}</span>`}</div>`;
  };
  const cerrarLista = () => el.querySelector('.multiple__lista')?.remove();
  el.addEventListener('click', (e) => {
    const q = e.target.closest('[data-quitar]');
    if (q) { sel = sel.filter((v) => v !== q.dataset.quitar); pintar(); alCambiar?.(sel); e.stopPropagation(); return; }
    const op = e.target.closest('[data-opcion]');
    if (op) { sel.push(op.dataset.opcion); pintar(); alCambiar?.(sel); return; }
    if (el.querySelector('.multiple__lista')) { cerrarLista(); return; }
    const libres = opciones.filter((o) => !sel.includes(o.valor));
    el.insertAdjacentHTML('beforeend', `<div class="multiple__lista" role="listbox">${libres.length ? libres.map((o) =>
      `<div class="multiple__opcion" role="option" data-opcion="${esc(o.valor)}">${icono('mas', 14)}${esc(o.texto)}</div>`).join('') : '<div class="multiple__opcion texto-3">No hay más opciones</div>'}</div>`);
  });
  document.addEventListener('click', (e) => { if (!el.contains(e.target)) cerrarLista(); });
  pintar();
  return { valores: () => [...sel] };
}

/* ---------------- Línea de tiempo semanal ---------------- */
/** actividades: [{nombre, semanaInicio, duracion, responsable}] ; semanas: número total */
export function lineaTiempo(actividades, semanas = 16, { fechas = null } = {}) {
  const cab = Array.from({ length: semanas }, (_, i) => `<th>Sem ${i + 1}${fechas ? `<br><small class="texto-3">${esc(fechas[i] || '')}</small>` : ''}</th>`).join('');
  const filas = actividades.map((a, k) => {
    const ini = Number(a.semanaInicio); const fin = ini + Number(a.duracion) - 1;
    const celdas = Array.from({ length: semanas }, (_, i) => {
      const s = i + 1;
      if (s < ini || s > fin) return '<td class="semana"></td>';
      return `<td class="semana"><div class="bloque tono-${(k % 4) + 1} ${s === ini ? 'bloque--ini' : ''} ${s === fin ? 'bloque--fin' : ''}"></div></td>`;
    }).join('');
    return `<tr><td>${esc(a.nombre)}</td><td>${esc(a.duracion)} sem</td>${celdas}</tr>`;
  }).join('');
  return `<div class="cronograma"><table><thead><tr><th>Actividad</th><th>Duración</th>${cab}</tr></thead><tbody>${filas}</tbody></table></div>`;
}

/* ---------------- Panel del asistente ---------------- */
/** Panel «IA educativa – Asistente CMA» opcional (D-09). Nunca aplica cambios automáticos (Q-7.1-05). */
export function panelAsistente({ titulo = 'IA educativa', descripcion = '', sugerencias = [] } = {}) {
  return `<aside class="asistente">
    <div class="asistente__cabeza"><h3>${icono('chispa', 24)}${esc(titulo)}</h3><span class="asistente__etiqueta">Asistente CMA</span></div>
    ${descripcion ? `<p class="subtitulo">${esc(descripcion)}</p>` : ''}
    ${sugerencias.map((s) => `<div class="sugerencia">${icono(s.icono || 'chispa', 22)}<div><b>${esc(s.titulo)}</b><p>${esc(s.texto)}</p></div></div>`).join('')}
    <p class="subtitulo" style="margin-top:12px;font-size:12px">${marca('REQUIERE_VALIDACION', 'Inclusión de la IA en el MVP pendiente (Q-7.1-05, D-09)')} Respuestas de prueba. No se realizan cambios automáticos.</p>
  </aside>`;
}

/* ---------------- Pasos de un asistente ---------------- */
/** pasos([{id, texto}], actual, hechos[]) */
export function pasos(lista, actual, hechos = []) {
  return `<ol class="pasos">${lista.map((p, i) => {
    const est = hechos.includes(p.id) ? 'hecho' : p.id === actual ? 'actual' : '';
    return `<li class="pasos__item ${est}"><span class="pasos__num">${est === 'hecho' ? icono('check', 15) : i + 1}</span><span>${esc(p.texto)}</span></li>`;
  }).join('')}</ol>`;
}

/* ---------------- Traza de tareas BPMN ---------------- */
/** Panel lateral con las tareas del BPMN que implementa la pantalla. tareas: [{id, nombre}] */
export function flujoLateral({ titulo, proceso, tareas, actual = [], hechas = [] }) {
  const act = [].concat(actual);
  return `<aside class="tarjeta tarjeta--compacta flujo-lateral">
    <h3 class="tarjeta__titulo" style="font-size:15px">${icono('nodos', 18)}${esc(titulo)}</h3>
    <p class="subtitulo" style="margin-bottom:10px">${esc(proceso)}</p>
    <ol class="flujo-lateral__lista">${tareas.map((t) => {
      const est = hechas.includes(t.id) ? 'hecha' : act.includes(t.id) ? 'actual' : '';
      return `<li class="${est}"><span class="mono">${esc(t.id)}</span>${esc(t.nombre)}</li>`;
    }).join('')}</ol>
  </aside>`;
}

/* ---------------- Entrada de chips (texto libre) ---------------- */
export function montarEntradaChips(el, { valores = [], placeholder = 'Escriba y pulse Enter', alCambiar } = {}) {
  let vals = [...valores];
  el.classList.add('multiple');
  const pintar = () => {
    el.dataset.valores = vals.join('|');
    el.innerHTML = `<div class="multiple__caja multiple__caja--texto">${vals.map((v, i) =>
      `<span class="multiple__chip">${esc(v)}<button type="button" data-quitar="${i}" aria-label="Quitar ${esc(v)}">${icono('cerrar', 12)}</button></span>`).join('')}
      <input class="multiple__entrada" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}"></div>`;
    el.querySelector('input').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const v = e.target.value.trim();
      if (v && !vals.includes(v)) { vals.push(v); pintar(); alCambiar?.(vals); el.querySelector('input').focus(); }
    });
  };
  el.addEventListener('click', (e) => {
    const q = e.target.closest('[data-quitar]');
    if (q) { vals.splice(Number(q.dataset.quitar), 1); pintar(); alCambiar?.(vals); }
  });
  pintar();
  return { valores: () => [...vals] };
}

/** Botón de ícono para acciones de tabla. */
export const accion = (ic, titulo, atributos = '') =>
  `<button type="button" class="btn-accion" title="${esc(titulo)}" aria-label="${esc(titulo)}" ${atributos}>${icono(ic, 17)}</button>`;

/** Tarjeta de opción tipo radio (selección de modalidad, tipo de PAD…). */
export const opcion = ({ nombre, valor, titulo, texto = '', ic = 'capas', marcada = false, deshabilitada = false, nota = '' }) =>
  `<label class="opcion ${deshabilitada ? 'opcion--off' : ''}" ${nota ? `title="${esc(nota)}"` : ''}><input type="radio" name="${esc(nombre)}" value="${esc(valor)}" ${marcada ? 'checked' : ''} ${deshabilitada ? 'disabled' : ''}>
    <span class="opcion__ico">${icono(ic, 26)}</span><span><b>${esc(titulo)}</b>${texto ? `<small>${esc(texto)}</small>` : ''}</span></label>`;
