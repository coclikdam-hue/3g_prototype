/**
 * Asistente de actividad del CADI (HU-25 a HU-34).
 * Pasos: información general e idioma (RF-CADIP-010 y 011), bloques semanales (RF-CADIP-019),
 * lugares (RF-CADIP-012), recursos CGCA, externos y propios (RF-CADIP-013 a 015), software
 * (RF-CADIP-016), fases 4 y 5 (RF-CADIP-017), instrumentos de la Fase 6 (RF-CADIP-018),
 * fases 7 y 8 (RF-CADIP-020) y competencias específicas, solo Pregrado (RF-CADIP-021).
 * BPMN CADI: T_C09 a T_C19.
 */
import * as repo from '../datos/repositorio.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { generarSemanas, validarLugares } from '../servicios/planeacion.js';
import { consultarRecursosCgca } from '../servicios/cgca.js';
import * as ui from '../componentes/ui.js';
import * as c from './campo-comun.js';

const palabras = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).length;
const nuevaActividad = () => ({
  nombre: '', duracionSemanas: 1, semanaInicio: 1, lenguaExtranjera: 'NO', habilidades: [], nivelIntegracion: null, justificacionLengua: '',
  bloques: [], lugares: [], descripcion: '', recursos: [], software: [], softwareOtro: '', fases45: { f4: false, f5: false },
  instrumentos: [], fase7: '', fase8: '', trabajoProfesor: '', competenciasEspecificas: [], completa: false,
});
const EXT_OK = /\.(pdf|zip)$/i;

export async function render(cont, { id, act: actId, query = {} }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const { pad, planeacion } = ctx;
  const existente = actId && actId !== 'nueva' ? (planeacion.actividades || []).find((a) => a.id === actId) : null;
  if (actId && actId !== 'nueva' && !existente) { c.vistaNoDisponible(cont); return; }
  const act = structuredClone(existente || { ...nuevaActividad(), etapa: query.etapa ? Number(query.etapa) : null, experiencia: query.experiencia || null });
  const volver = { problema: `#/campos/${pad.id}/problema`, experiencia: `#/campos/${pad.id}/problema?modo=experiencia` }[query.volver] || `#/campos/${pad.id}/actividades`;
  if (!existente && act.etapa && (planeacion.actividades || []).some((a) => a.etapa === act.etapa)) {
    ui.toast('La etapa ya tiene una actividad (una única actividad por etapa, RF-CADIP-009).', 'aviso'); location.hash = volver; return;
  }
  const [grupos, software, instrumentos, compEsp, programas] = await Promise.all([
    repo.listar('gruposLugar'), repo.listar('software'), repo.listar('instrumentos'), repo.listar('competenciasEspecificas'), repo.listar('programas')]);
  const lengua = await repo.documento('lenguaExtranjera');
  const pregrado = c.NIVEL(pad) === 'Pregrado';
  const ingles = ctx.par?.idioma === 'EN';
  if (ingles && !existente) { act.lenguaExtranjera = 'TOTAL'; act.nivelIntegracion = 5; }
  const t = (es, en) => (ingles ? en : es);
  const etapa = act.etapa ? ctx.etapas.find((e) => e.numero === act.etapa) : null;
  const exp = act.experiencia ? (planeacion.experiencias || []).find((x) => x.id === act.experiencia) : null;
  const origen = etapa ? `${t('Etapa', 'Stage')} ${etapa.numero}: ${etapa.nombre}` : exp ? `${t('Experiencia', 'Experience')}: ${exp.nombre}` : t('Sin origen', 'No origin');

  const PASOS = [
    { id: 'gen', texto: t('Información general', 'General information'), hu: 'HU-26, HU-27', tarea: 'T_C10, T_C11' },
    { id: 'lugares', texto: t('Lugares', 'Places'), hu: 'HU-28', tarea: 'T_C12, T_C13' },
    { id: 'recursos', texto: t('Recursos (Fase 2)', 'Resources (Phase 2)'), hu: 'HU-29', tarea: 'T_C14' },
    { id: 'software', texto: t('Software (Fase 3)', 'Software (Phase 3)'), hu: 'HU-30', tarea: 'T_C15' },
    { id: 'f45', texto: t('Fases 4 y 5', 'Phases 4 and 5'), hu: 'HU-31', tarea: 'T_C16' },
    { id: 'instrumentos', texto: t('Instrumentos (Fase 6)', 'Instruments (Phase 6)'), hu: 'HU-32', tarea: 'T_C17' },
    { id: 'f78', texto: t('Fases 7 y 8', 'Phases 7 and 8'), hu: 'HU-33', tarea: 'T_C18' },
    ...(pregrado ? [{ id: 'comp', texto: t('Competencias específicas', 'Specific competences'), hu: 'HU-34', tarea: 'T_C19' }] : []),
  ];

  /** Validación por paso sobre los datos (no sobre la pantalla). Devuelve los pendientes. */
  const VALIDA = {
    gen: (a) => {
      const p = [];
      if (!String(a.nombre).trim()) p.push(t('Nombre de la actividad', 'Activity name'));
      if (!(Number.isInteger(+a.duracionSemanas) && +a.duracionSemanas >= 1)) p.push(t('Duración en semanas (entero ≥ 1)', 'Duration in weeks (integer ≥ 1)'));
      if (!(Number.isInteger(+a.semanaInicio) && +a.semanaInicio >= 1)) p.push(t('Semana de inicio (entero ≥ 1)', 'Start week (integer ≥ 1)'));
      if (a.lenguaExtranjera !== 'NO') {
        if (!a.habilidades?.length) p.push(t('Habilidades de lengua extranjera', 'Foreign language skills'));
        if (!a.nivelIntegracion) p.push(t('Nivel de integración', 'Integration level'));
        if (a.lenguaExtranjera === 'PARCIAL' && palabras(a.justificacionLengua) < lengua.justificacionMinPalabras) p.push(`Justificación del nivel (mínimo ${lengua.justificacionMinPalabras} palabras)`);
        if (a.lenguaExtranjera === 'TOTAL' && !String(a.justificacionLengua).trim()) p.push(t('Justificación del nivel', 'Level justification'));
      }
      return p;
    },
    lugares: (a) => [...(a.lugares?.length ? [] : ['Al menos un lugar']), ...(String(a.descripcion).trim() ? [] : ['Descripción de la actividad'])],
    recursos: (a) => (a.recursos || []).filter((r) => !String(r.instruccion).trim()).map((r) => `Instrucción de uso de «${r.nombre}»`),
    software: (a) => ((a.software || []).includes('sw-5') && !String(a.softwareOtro).trim() ? ['Nombre del software «Otro»'] : []),
    f45: (a) => {
      const f = a.fases45 || {}; const p = [];
      if (!f.f4 && !f.f5) p.push('Seleccione Fase 4, Fase 5 o ambas');
      if (f.f4 && !String(f.trabajoAutonomo || '').trim()) p.push('Descripción del trabajo autónomo');
      if (f.f5 && !(Number.isInteger(+f.tamanoGrupo) && +f.tamanoGrupo > 0)) p.push('Tamaño del grupo (entero mayor que cero)');
      if (f.f5 && !String(f.trabajoColaborativo || '').trim()) p.push('Descripción del trabajo colaborativo');
      return p;
    },
    instrumentos: (a) => (a.instrumentos || []).flatMap((x, i) => [...(String(x.descripcion).trim() ? [] : [`Descripción del instrumento ${i + 1}`]), ...(String(x.instruccion).trim() ? [] : [`Instrucción del instrumento ${i + 1}`])]),
    f78: (a) => [['fase7', 'Descripción de la Fase 7'], ['fase8', 'Descripción de la Fase 8'], ['trabajoProfesor', 'Trabajo del profesor o Gestor del Conocimiento y el Aprendizaje']].filter(([k]) => !String(a[k] || '').trim()).map(([, n]) => n),
    comp: () => [],
  };
  const hechos = () => PASOS.filter((p) => !VALIDA[p.id](act).length).map((p) => p.id);
  let paso = query.paso && PASOS.some((p) => p.id === query.paso) ? query.paso : 'gen';
  let resultadosCgca = null;

  /* ---------------- Contenido de cada paso ---------------- */
  const campo = (etq, control, { ob = false, ayuda = '', ancho = false } = {}) => `<div class="campo" ${ancho ? 'style="grid-column:1/-1"' : ''}><label>${etq}${ob ? '<span class="obligatorio"></span>' : ''}</label>${control}${ayuda ? `<small class="campo__ayuda">${ayuda}</small>` : ''}</div>`;
  const VISTA = {
    gen: () => {
      const opLengua = ingles ? lengua.opciones.filter((o) => o.id === 'TOTAL') : lengua.opciones.filter((o) => o.id !== 'TOTAL');
      const niveles = lengua.niveles.filter((n) => (ingles ? n.soloEscenario1 || n.idioma === 'EN' : !n.soloEscenario1));
      return `<div class="rejilla rejilla--3">
        ${campo(t('Nombre de la actividad', 'Activity name'), `<input class="control" data-k="nombre" value="${esc(act.nombre)}">`, { ob: true })}
        ${campo(t('Duración en semanas', 'Duration (weeks)'), `<input class="control" type="number" min="1" step="1" data-k="duracionSemanas" value="${esc(act.duracionSemanas)}">`, { ob: true })}
        ${campo(t('Semana de inicio', 'Start week'), `<input class="control" type="number" min="1" step="1" data-k="semanaInicio" value="${esc(act.semanaInicio)}">`, { ob: true })}
      </div>
      <fieldset class="competencias"><legend>${icono('chispa', 18)}${t('Lengua extranjera', 'Foreign language')} ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-010')}
        ${ui.chip(ingles ? 'Escenario 1: PAD parametrizado en inglés' : act.lenguaExtranjera === 'PARCIAL' ? 'Escenario 3: parcialmente en lengua extranjera' : 'Escenario 2: PAD y actividad en español', 'azul')}</legend>
        ${campo(ingles ? 'Is the activity developed in a foreign language?' : '¿La actividad se desarrolla en una lengua extranjera?',
          `<div class="fila" style="gap:16px">${opLengua.map((o) => `<label class="fila" style="gap:6px"><input type="radio" name="lengua" value="${o.id}" ${act.lenguaExtranjera === o.id ? 'checked' : ''}>${t(o.es, o.en)}</label>`).join('')}</div>`)}
        ${act.lenguaExtranjera !== 'NO' ? `<div class="rejilla rejilla--2">
          ${campo(t('Habilidades de lengua extranjera que se trabajan', 'Foreign language skills'), `<div class="fila" style="gap:12px">${lengua.habilidades.map((h) =>
            `<label class="fila" style="gap:6px"><input type="checkbox" data-hab="${h.id}" ${act.habilidades.includes(h.id) ? 'checked' : ''}>${t(h.es, h.en)}</label>`).join('')}</div>`, { ob: true, ayuda: `${ui.marca('INFORMACION_FALTANTE', 'Habilidades no enumeradas en E2 (Q-4.2-05)')}` })}
          ${campo(t('Nivel de integración', 'Integration level'), `<select class="control" data-k="nivelIntegracion"><option value="">${t('Seleccione…', 'Select…')}</option>${niveles.map((n) =>
            `<option value="${n.nivel}" ${+act.nivelIntegracion === n.nivel ? 'selected' : ''}>${esc(n.nombre)}</option>`).join('')}</select>`, { ob: true, ayuda: ingles ? 'Level 5 selected by default (scenario 1).' : 'Niveles 1 y 2 en español; 3 y 4 en inglés (RF-CADIP-010).' })}
          ${campo(t('Justificación del nivel seleccionado', 'Justification of the selected level'), `<textarea class="control" rows="4" data-k="justificacionLengua">${esc(act.justificacionLengua)}</textarea>
            <div class="contador" id="cuenta-palabras"></div>`, { ob: true, ancho: true, ayuda: act.lenguaExtranjera === 'PARCIAL' ? `Mínimo ${lengua.justificacionMinPalabras} palabras.` : t('Describa la actividad y el uso de la lengua extranjera.', 'Describe the activity and the use of the foreign language.') })}
        </div>` : ''}
      </fieldset>
      <h4 class="tarjeta__titulo" style="font-size:15px;margin-top:16px">${icono('calendario', 18)}${t('Bloques semanales generados', 'Generated weekly blocks')} ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-011 y 019; T_C11 cma.planeacion.generar-semanas')}</h4>
      <p class="subtitulo">${t('Se crean según la duración. Las secciones de cada semana no están detalladas en E2: se deja un registro libre', 'Blocks follow the duration. Weekly sections are not detailed in E2')} ${ui.marca('INFORMACION_FALTANTE', 'Secciones por semana no detalladas (RF-CADIP-019)')}</p>
      <div class="bloques" id="bloques">${bloquesHtml()}</div>`;
    },
    lugares: () => `<p class="subtitulo">Seleccione un lugar dentro de cada grupo. Se permiten Universidad + Entorno digital y Experiencia formativa + Entorno digital ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-012')}</p>
      <div class="rejilla rejilla--3">${grupos.map((g) => {
        const s = act.lugares.find((l) => l.grupo === g.id)?.opcion || '';
        return `<fieldset class="grupo-lugar"><legend>${esc(g.nombre)}</legend>
          <label class="fila" style="gap:6px"><input type="radio" name="g-${g.id}" value="" ${s ? '' : 'checked'}><span class="texto-3">Ninguno</span></label>
          ${g.opciones.map((o) => `<label class="fila" style="gap:6px"><input type="radio" name="g-${g.id}" value="${esc(o)}" data-grupo="${g.id}" ${s === o ? 'checked' : ''}>${esc(o)}</label>`).join('')}</fieldset>`;
      }).join('')}</div>
      <div id="msg-lugares" style="margin-top:10px"></div>
      ${campo('Descripción de la actividad', `<textarea class="control" rows="4" data-k="descripcion">${esc(act.descripcion)}</textarea>`, { ob: true })}`,
    recursos: () => `<div class="rejilla rejilla--2">
      <section class="sub-tarjeta"><h4>${icono('libro', 18)}Buscar en el CGCA ${ui.marca('REQUIERE_VALIDACION', 'Integración CGCA por validar; E2 RF-CADIP-013')}</h4>
        <div class="fila" style="gap:8px;flex-wrap:nowrap"><select class="control" id="cgca-campo" style="width:auto"><option value="titulo">Título</option><option value="autor">Autor</option><option value="proveedor">Proveedor</option></select>
          <input class="control" id="cgca-texto" placeholder="Texto a buscar"><button type="button" class="btn btn--borde" id="cgca-buscar" data-editar>${icono('buscar', 16)}Buscar</button></div>
        <div id="cgca-res" style="margin-top:10px">${resultadosCgcaHtml()}</div></section>
      <section class="sub-tarjeta"><h4>${icono('externo', 18)}Recurso externo o propio ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-014')}</h4>
        <div class="fila" style="gap:16px;margin-bottom:8px"><label class="fila" style="gap:6px"><input type="radio" name="tipo-rec" value="EXTERNO" checked>Externo</label><label class="fila" style="gap:6px"><input type="radio" name="tipo-rec" value="PROPIO">Propio</label></div>
        <form id="f-rec" novalidate class="pila" style="gap:8px">
          <div class="campo"><label>Nombre<span class="obligatorio"></span></label><input class="control" name="nombre" data-obligatorio></div>
          <div class="campo" id="campo-archivo" hidden><label>Archivo o producto (solo PDF o ZIP)<span class="obligatorio"></span></label><input class="control" type="file" name="archivo" accept=".pdf,.zip"></div>
          <div class="campo"><label>Instrucción<span class="obligatorio"></span></label><textarea class="control" name="instruccion" rows="2" data-obligatorio></textarea></div>
          <div class="campo"><label>Referencia en formato APA<span class="obligatorio"></span></label><input class="control" name="apa" data-obligatorio></div>
          <button type="button" class="btn btn--primario btn--sm" id="rec-agregar" data-editar>${icono('mas', 15)}Agregar recurso</button>
        </form></section></div>
      <h4 class="tarjeta__titulo" style="font-size:15px;margin-top:16px">Recursos de la actividad (${act.recursos.length})</h4>
      <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Tipo</th><th>Recurso</th><th>Autor / referencia</th><th>URL / archivo</th><th>Instrucción</th><th></th></tr></thead><tbody>
      ${act.recursos.map((r, i) => `<tr><td>${ui.chip(r.tipo === 'CGCA' ? 'CGCA' : r.tipo === 'EXTERNO' ? 'Externo' : 'Propio', r.tipo === 'CGCA' ? 'verde-claro' : r.tipo === 'EXTERNO' ? 'azul' : 'lila')}</td><td><b>${esc(r.nombre)}</b></td>
        <td>${esc(r.autor || r.apa || '—')}</td><td>${r.url ? `<span class="mono">${esc(r.url)}</span>` : r.archivo ? `${icono('documento', 14)} ${esc(r.archivo.nombre)}` : '—'}</td>
        <td><textarea class="control" rows="2" data-instr="${i}" style="min-height:52px">${esc(r.instruccion)}</textarea></td>
        <td>${ui.accion('papelera', 'Eliminar', `data-quitar-rec="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</td></tr>`).join('') || '<tr><td colspan="6" class="tabla__vacia">Sin recursos agregados.</td></tr>'}
      </tbody></table></div>
      <p class="subtitulo" style="margin-top:8px">Al terminar la gestión de recursos se continúa con las fases siguientes (RF-CADIP-015).</p>`,
    software: () => `<p class="subtitulo">Selección múltiple de software académico interno y externo ${ui.marca('INFORMACION_FALTANTE', 'Catálogo de software pendiente (Q-4.2-05); E2 RF-CADIP-016')}</p>
      <div class="rejilla rejilla--2">${software.map((s) => `<label class="opcion-mini"><input type="checkbox" data-sw="${s.id}" ${act.software.includes(s.id) ? 'checked' : ''}><span><b>${esc(s.nombre)}</b><small>${esc(s.tipo)}</small></span></label>`).join('')}</div>
      <div id="sw-otro" ${act.software.includes('sw-5') ? '' : 'hidden'} style="margin-top:10px">${campo('Nombre del software', `<input class="control" data-k="softwareOtro" value="${esc(act.softwareOtro)}">`, { ob: true })}</div>`,
    f45: () => {
      const f = act.fases45 || {};
      return `<p class="subtitulo">Las fases 4 y 5 se configuran de forma independiente o conjunta ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-017')}</p>
      <div class="fila" style="gap:16px;margin-bottom:12px"><label class="fila" style="gap:6px"><input type="checkbox" data-f="f4" ${f.f4 ? 'checked' : ''}><b>Fase 4 · Participación (trabajo autónomo)</b></label>
        <label class="fila" style="gap:6px"><input type="checkbox" data-f="f5" ${f.f5 ? 'checked' : ''}><b>Fase 5 · Trabajo colaborativo y cocreativo</b></label></div>
      ${f.f4 ? campo('Descripción del trabajo autónomo del estudiante', `<textarea class="control" rows="3" data-f45="trabajoAutonomo">${esc(f.trabajoAutonomo || '')}</textarea>`, { ob: true }) : ''}
      ${f.f5 ? `<div class="rejilla" style="grid-template-columns:200px 1fr">${campo('Tamaño del grupo', `<input class="control" type="number" min="1" step="1" data-f45="tamanoGrupo" value="${esc(f.tamanoGrupo || '')}">`, { ob: true })}
        ${campo('Descripción del trabajo colaborativo', `<textarea class="control" rows="3" data-f45="trabajoColaborativo">${esc(f.trabajoColaborativo || '')}</textarea>`, { ob: true })}</div>` : ''}`;
    },
    instrumentos: () => `<p class="subtitulo">Instrumentos de recolección de información parametrizados, con descripción, instrucción y adjuntos PDF o ZIP ${ui.marca('INFORMACION_FALTANTE', 'Catálogo de instrumentos pendiente (Q-4.2-05); E2 RF-CADIP-018')}</p>
      <div class="fila" style="gap:8px"><select class="control" id="ins-sel" style="width:auto"><option value="">Seleccione un instrumento…</option>${instrumentos.map((x) => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('')}</select>
        <button type="button" class="btn btn--primario btn--sm" id="ins-agregar" data-editar>${icono('mas', 15)}Agregar instrumento</button></div>
      <div class="pila" style="margin-top:12px">${act.instrumentos.map((x, i) => `<section class="sub-tarjeta">
        <div class="fila fila--entre"><h4 style="margin:0">${icono('lista', 18)}${esc(instrumentos.find((y) => y.id === x.instrumento)?.nombre || x.instrumento)}</h4>
          ${ui.accion('papelera', 'Quitar instrumento', `data-quitar-ins="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</div>
        <div class="rejilla rejilla--2">${campo('Descripción', `<textarea class="control" rows="2" data-ins="${i}" data-campo="descripcion">${esc(x.descripcion)}</textarea>`, { ob: true })}
          ${campo('Instrucción', `<textarea class="control" rows="2" data-ins="${i}" data-campo="instruccion">${esc(x.instruccion)}</textarea>`, { ob: true })}</div>
        <div class="fila" style="gap:8px"><input type="file" accept=".pdf,.zip" data-adj="${i}" data-editar><small class="texto-3">Solo PDF o ZIP</small></div>
        <ul class="adjuntos">${(x.adjuntos || []).map((f, k) => `<li>${icono('documento', 15)} ${esc(f.nombre)} <small class="texto-3">${Math.max(1, Math.round(f.tamano / 1024))} KB</small>
          ${ui.accion('lupa', 'Visualizar', `data-ver-adj="${i}:${k}"`)}${ui.accion('flecha', 'Descargar', `data-desc-adj="${i}:${k}"`)}${ui.accion('papelera', 'Eliminar', `data-quitar-adj="${i}:${k}" data-editar`)}</li>`).join('')}</ul>
      </section>`).join('') || '<p class="texto-3">Sin instrumentos agregados.</p>'}</div>`,
    f78: () => `<p class="subtitulo">Registro general por actividad y no por semana ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-020')}</p>
      ${campo('Descripción de la Fase 7 · Análisis de datos', `<textarea class="control" rows="3" data-k="fase7">${esc(act.fase7)}</textarea>`, { ob: true })}
      ${campo('Descripción de la Fase 8 · Retroalimentación, mejora y transformación', `<textarea class="control" rows="3" data-k="fase8">${esc(act.fase8)}</textarea>`, { ob: true })}
      ${campo('Trabajo del profesor o Gestor del Conocimiento y el Aprendizaje', `<textarea class="control" rows="3" data-k="trabajoProfesor">${esc(act.trabajoProfesor)}</textarea>`, { ob: true })}`,
    comp: () => {
      const cb = compEsp[0];
      return `<p class="subtitulo">Competencias específicas: combinatoria, módulo, una competencia, una o varias afirmaciones y evidencias. La combinatoria se muestra con su programa (un PAD puede ser transversal) ${ui.marca('INFORMACION_FALTANTE', 'Catálogo de prueba (Q-4.2-05); E2 RF-CADIP-021')}</p>
      <div class="rejilla rejilla--3" id="ce-form">
        ${campo('Combinatoria', `<select class="control" id="ce-comb">${compEsp.map((x, i) => `<option value="${i}">${esc(x.combinatoria)} · ${esc(programas.find((p) => p.id === x.programa)?.nombre || x.programa)}</option>`).join('')}</select>`)}
        ${campo('Módulo', `<select class="control" id="ce-mod">${cb.modulos.map((m, i) => `<option value="${i}">${esc(m.nombre)}</option>`).join('')}</select>`)}
        ${campo('Competencia', `<select class="control" id="ce-comp"></select>`)}
      </div>
      <div class="rejilla rejilla--2"><div id="ce-afi"></div><div id="ce-evi"></div></div>
      <button type="button" class="btn btn--primario btn--sm" id="ce-agregar" data-editar>${icono('mas', 15)}Asociar competencia</button>
      <ul class="lista-comp">${act.competenciasEspecificas.map((x, i) => `<li><div><b>${esc(x.competencia)}</b><small>${esc(x.combinatoria)} · ${esc(x.programa)} · ${esc(x.modulo)}</small>
        <small>Afirmaciones: ${x.afirmaciones.map(esc).join('; ')} · Evidencias: ${x.evidencias.map(esc).join('; ')}</small></div>
        ${ui.accion('papelera', 'Quitar', `data-quitar-ce="${i}" data-editar`)}</li>`).join('') || '<li class="texto-3">Sin competencias específicas asociadas.</li>'}</ul>`;
    },
  };

  function bloquesHtml() {
    const previos = Object.fromEntries((act.bloques || []).map((b) => [b.semana, b.registro]));
    const nuevos = VALIDA.gen({ ...act, lenguaExtranjera: 'NO' }).some((x) => /Duración|Semana|Duration|Start/.test(x)) ? [] : generarSemanas({ semanaInicio: act.semanaInicio, duracionSemanas: act.duracionSemanas });
    act.bloques = nuevos.map((b) => ({ ...b, registro: previos[b.semana] || '' }));
    return act.bloques.map((b, i) => `<div class="bloque-semana"><b>${esc(b.etiqueta)}</b><textarea class="control" rows="2" data-bloque="${i}" placeholder="Registro de la semana">${esc(b.registro)}</textarea></div>`).join('') || '<p class="texto-3">Indique duración y semana de inicio.</p>';
  }
  function resultadosCgcaHtml() {
    if (!resultadosCgca) return '<p class="texto-3">Busque por título, autor o proveedor.</p>';
    if (resultadosCgca.error) return ui.aviso(esc(resultadosCgca.error), 'rojo', 'alerta');
    return `<div class="fila fila--entre" style="margin-bottom:6px"><small>${resultadosCgca.datos.length} resultado(s)</small>${ui.datoSimulado('CGCA', resultadosCgca.fechaExtracto)}</div>
      <ul class="lista-res">${resultadosCgca.datos.map((r) => `<li><div><b>${esc(r.titulo)}</b><small>${esc(r.autor)} · ${esc(r.nombreProveedor)}</small><small class="mono">${esc(r.url)}</small></div>
        ${act.recursos.some((x) => x.ref === r.id) ? ui.chip('Agregado', 'verde') : `<button type="button" class="btn btn--suave btn--sm" data-agregar-cgca="${esc(r.id)}" data-editar>${icono('mas', 14)}Agregar</button>`}</li>`).join('') || '<li class="texto-3">Sin resultados.</li>'}</ul>`;
  }

  /** Lee del DOM los campos del paso visible hacia `act`. */
  function leer() {
    const raiz = cont.querySelector('#paso');
    raiz.querySelectorAll('[data-k]').forEach((el) => { act[el.dataset.k] = el.type === 'number' || el.dataset.k === 'nivelIntegracion' ? (el.value === '' ? null : Number(el.value)) : el.value; });
    if (paso === 'gen') {
      act.lenguaExtranjera = raiz.querySelector('[name=lengua]:checked')?.value || act.lenguaExtranjera;
      act.habilidades = [...raiz.querySelectorAll('[data-hab]:checked')].map((x) => x.dataset.hab);
      raiz.querySelectorAll('[data-bloque]').forEach((x) => { if (act.bloques[x.dataset.bloque]) act.bloques[x.dataset.bloque].registro = x.value; });
    }
    if (paso === 'lugares') act.lugares = [...raiz.querySelectorAll('[data-grupo]:checked')].map((x) => ({ grupo: x.dataset.grupo, opcion: x.value }));
    if (paso === 'recursos') raiz.querySelectorAll('[data-instr]').forEach((x) => { act.recursos[x.dataset.instr].instruccion = x.value; });
    if (paso === 'software') act.software = [...raiz.querySelectorAll('[data-sw]:checked')].map((x) => x.dataset.sw);
    if (paso === 'f45') {
      raiz.querySelectorAll('[data-f]').forEach((x) => { act.fases45[x.dataset.f] = x.checked; });
      raiz.querySelectorAll('[data-f45]').forEach((x) => { act.fases45[x.dataset.f45] = x.type === 'number' ? (x.value === '' ? null : Number(x.value)) : x.value; });
    }
    if (paso === 'instrumentos') raiz.querySelectorAll('[data-ins]').forEach((x) => { act.instrumentos[x.dataset.ins][x.dataset.campo] = x.value; });
  }

  async function persistir(completa) {
    const lista = [...(ctx.planeacion.actividades || [])];
    const rea = act.experiencia ? exp?.rea : (ctx.planeacion.problemas || [])[0]?.rea;
    const reg = { ...act, id: act.id || `act-${Date.now().toString(36)}`, rea: rea || null, completa };
    const i = lista.findIndex((a) => a.id === reg.id);
    if (i >= 0) lista[i] = reg; else lista.push(reg);
    await c.guardarPlaneacion(ctx, { actividades: lista });
    act.id = reg.id;
    return reg;
  }

  /* ---------------- Pintado ---------------- */
  function pintar() {
    const idx = PASOS.findIndex((p) => p.id === paso);
    const p = PASOS[idx];
    cont.innerHTML = `${c.migasCampo(ctx, t('Actividad', 'Activity'))}
    ${c.encabezado(ctx, { titulo: existente ? act.nombre || t('Actividad', 'Activity') : t('Nueva actividad', 'New activity'), icono: 'lista' })}
    ${c.avisoLectura(ctx)}
    <div class="con-lateral con-lateral--izq" style="margin-top:12px">
      <aside class="tarjeta tarjeta--compacta">
        <p class="subtitulo" style="margin-top:0">${icono('bandera', 15)} ${esc(origen)}</p>
        <ol class="pasos-pad__lista">${PASOS.map((x, i) => `<li class="${x.id === paso ? 'actual' : ''} ${hechos().includes(x.id) ? 'hecho' : ''}"><a href="#" data-ir-paso="${x.id}">
          <span class="pasos-pad__num">${hechos().includes(x.id) ? icono('check', 14) : i + 1}</span><span>${esc(x.texto)}</span></a></li>`).join('')}</ol>
        <div class="pasos-pad__avance">${act.completa ? ui.chip(t('Actividad completa', 'Complete activity'), 'verde', 'check') : ui.chip(t('En curso', 'In progress'), 'lila')}</div>
      </aside>
      <section class="tarjeta">
        <div class="fila fila--entre"><h2 class="tarjeta__titulo" style="margin:0">${esc(p.texto)}</h2><small class="texto-3">${p.hu} · CADI ${p.tarea}</small></div>
        <div id="paso" style="margin-top:12px">${VISTA[paso]()}</div>
        <div id="pend-paso"></div>
        <div class="acciones-pie">
          <a class="btn btn--borde" href="${volver}">${t('Volver', 'Back')}</a>
          <span style="flex:1"></span>
          ${idx > 0 ? `<button class="btn btn--borde" id="anterior">${icono('flecha', 18, 'ico--girar')}${t('Anterior', 'Previous')}</button>` : ''}
          <button class="btn btn--borde" id="borrador" data-editar>${icono('guardar', 18)}${t('Guardar borrador', 'Save draft')}</button>
          ${idx < PASOS.length - 1 ? `<button class="btn btn--primario" id="siguiente">${t('Siguiente', 'Next')} ${icono('flecha', 18)}</button>`
            : `<button class="btn btn--primario" id="finalizar" data-editar>${icono('check', 18)}${t('Guardar actividad', 'Save activity')}</button>`}
        </div>
      </section>
    </div>`;
    c.montarNavegacion(cont);
    montarPaso();
    if (!ctx.editable) cont.querySelectorAll('#paso input, #paso select, #paso textarea, #paso button').forEach((el) => { el.disabled = true; });
    c.bloquear(cont, ctx);
    const ir = (nuevo) => { if (ctx.editable) leer(); paso = nuevo; pintar(); window.scrollTo(0, 0); };
    cont.querySelectorAll('[data-ir-paso]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); ir(a.dataset.irPaso); }));
    cont.querySelector('#anterior')?.addEventListener('click', () => ir(PASOS[idx - 1].id));
    cont.querySelector('#siguiente')?.addEventListener('click', () => {
      if (ctx.editable) {
        leer();
        const pend = VALIDA[paso](act);
        if (pend.length) { mostrarPendientes(pend); return; }
        if (paso === 'lugares' && !lugaresValidos) return;
      }
      ir(PASOS[idx + 1].id);
    });
    cont.querySelector('#borrador').addEventListener('click', async () => {
      leer();
      if (VALIDA.gen(act).some((x) => /Nombre|name/.test(x))) { mostrarPendientes(['Nombre de la actividad (necesario para guardar el borrador)']); return; }
      await persistir(false); ui.toast('Borrador de la actividad guardado.'); pintar();
    });
    cont.querySelector('#finalizar')?.addEventListener('click', async () => {
      leer();
      const pend = PASOS.flatMap((x) => VALIDA[x.id](act).map((m) => `${x.texto}: ${m}`));
      if (!lugaresValidos) pend.push('Lugares: combinación no permitida');
      if (pend.length) { mostrarPendientes(pend); return; }
      await persistir(true);
      ui.toast(t('Actividad completa. Vuelve al origen.', 'Activity complete.'));
      location.hash = volver;
    });
  }
  let lugaresValidos = true;
  const mostrarPendientes = (pend) => { cont.querySelector('#pend-paso').innerHTML = ui.aviso(`<b>Pendientes:</b><ul style="margin:4px 0 0 18px;padding:0">${pend.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`, 'rojo', 'alerta'); };

  function montarPaso() {
    const raiz = cont.querySelector('#paso');
    if (paso === 'gen') {
      raiz.querySelectorAll('[name=lengua]').forEach((r) => r.addEventListener('change', () => { leer(); act.lenguaExtranjera = r.value; if (r.value === 'NO') { act.habilidades = []; act.nivelIntegracion = null; } pintar(); }));
      const ta = raiz.querySelector('[data-k=justificacionLengua]');
      const cuenta = () => { const n = palabras(ta.value); const min = act.lenguaExtranjera === 'PARCIAL' ? lengua.justificacionMinPalabras : 0; raiz.querySelector('#cuenta-palabras').textContent = `${n} ${t('palabras', 'words')}${min ? ` / mínimo ${min}` : ''}`; raiz.querySelector('#cuenta-palabras').classList.toggle('contador--excedido', n < min); };
      if (ta) { ta.addEventListener('input', cuenta); cuenta(); }
      raiz.querySelectorAll('[data-k=duracionSemanas], [data-k=semanaInicio]').forEach((x) => x.addEventListener('change', () => { leer(); raiz.querySelector('#bloques').innerHTML = bloquesHtml(); }));
    }
    if (paso === 'lugares') {
      const revisar = async () => {
        const sel = [...raiz.querySelectorAll('[data-grupo]:checked')].map((x) => ({ grupo: x.dataset.grupo, opcion: x.value }));
        const v = await validarLugares(sel);
        lugaresValidos = v.valido;
        raiz.querySelector('#msg-lugares').innerHTML = v.valido ? (sel.length ? ui.aviso(`Combinación permitida: ${sel.map((s) => esc(s.opcion)).join(' + ')}`, '', 'checkCirculo') : '')
          : ui.aviso(`${esc(v.mensaje)} (rama No de G_C04).`, 'rojo', 'alerta');
        return v;
      };
      raiz.querySelectorAll('input[type=radio]').forEach((r) => r.addEventListener('change', async (e) => {
        const v = await revisar();
        if (!v.valido) { e.target.checked = false; raiz.querySelector(`[name="${e.target.name}"][value=""]`).checked = true; lugaresValidos = true; }
      }));
      revisar();
    }
    if (paso === 'recursos') {
      raiz.querySelectorAll('[name=tipo-rec]').forEach((r) => r.addEventListener('change', () => { raiz.querySelector('#campo-archivo').hidden = r.value !== 'PROPIO' || !r.checked; }));
      raiz.querySelector('#cgca-buscar').addEventListener('click', async () => {
        leer();
        raiz.querySelector('#cgca-res').innerHTML = ui.spinner('Consultando CGCA…');
        try { resultadosCgca = await consultarRecursosCgca({ texto: raiz.querySelector('#cgca-texto').value, campo: raiz.querySelector('#cgca-campo').value }); }
        catch (err) { resultadosCgca = { error: err.message }; }
        raiz.querySelector('#cgca-res').innerHTML = resultadosCgcaHtml();
        montarAgregarCgca();
      });
      const montarAgregarCgca = () => raiz.querySelectorAll('[data-agregar-cgca]').forEach((b) => b.addEventListener('click', () => {
        leer();
        const r = resultadosCgca.datos.find((x) => x.id === b.dataset.agregarCgca);
        act.recursos.push({ id: `r-${Date.now().toString(36)}`, tipo: 'CGCA', ref: r.id, nombre: r.titulo, autor: r.autor, url: r.url, instruccion: '' });
        ui.toast('Recurso agregado: registre su instrucción de uso.', 'aviso'); pintar();
      }));
      montarAgregarCgca();
      raiz.querySelector('#rec-agregar').addEventListener('click', () => {
        const f = raiz.querySelector('#f-rec');
        const tipo = raiz.querySelector('[name=tipo-rec]:checked').value;
        const pend = ui.validarFormulario(f);
        const archivo = f.querySelector('[name=archivo]').files[0];
        if (tipo === 'PROPIO') {
          const campoA = raiz.querySelector('#campo-archivo');
          if (!archivo || !EXT_OK.test(archivo.name)) {
            campoA.classList.add('campo--error');
            campoA.insertAdjacentHTML('beforeend', `<div class="campo__error">${icono('alerta', 14)}${archivo ? `Formato no permitido (${esc(archivo.name)}): solo PDF o ZIP (RF-CADIP-014).` : 'Adjunte el archivo o producto.'}</div>`);
            return;
          }
        }
        if (pend.length) return;
        leer();
        act.recursos.push({ id: `r-${Date.now().toString(36)}`, tipo, nombre: f.nombre.value.trim(), instruccion: f.instruccion.value.trim(), apa: f.apa.value.trim(),
          ...(tipo === 'PROPIO' ? { archivo: { nombre: archivo.name, tamano: archivo.size } } : {}) });
        ui.toast(`Recurso ${tipo === 'PROPIO' ? 'propio' : 'externo'} agregado.`); pintar();
      });
      raiz.querySelectorAll('[data-quitar-rec]').forEach((b) => b.addEventListener('click', () => { leer(); act.recursos.splice(Number(b.dataset.quitarRec), 1); pintar(); }));
    }
    if (paso === 'software') raiz.querySelector('[data-sw="sw-5"]')?.addEventListener('change', (e) => { raiz.querySelector('#sw-otro').hidden = !e.target.checked; });
    if (paso === 'f45') raiz.querySelectorAll('[data-f]').forEach((x) => x.addEventListener('change', () => { leer(); pintar(); }));
    if (paso === 'instrumentos') {
      raiz.querySelector('#ins-agregar').addEventListener('click', () => {
        const v = raiz.querySelector('#ins-sel').value; if (!v) return;
        leer(); act.instrumentos.push({ id: `i-${Date.now().toString(36)}`, instrumento: v, descripcion: '', instruccion: '', adjuntos: [] }); pintar();
      });
      raiz.querySelectorAll('[data-quitar-ins]').forEach((b) => b.addEventListener('click', () => { leer(); act.instrumentos.splice(Number(b.dataset.quitarIns), 1); pintar(); }));
      raiz.querySelectorAll('[data-adj]').forEach((inp) => inp.addEventListener('change', () => {
        const f = inp.files[0]; if (!f) return;
        if (!EXT_OK.test(f.name)) { ui.toast(`Formato no permitido (${f.name}): solo ZIP o PDF (RF-CADIP-018).`, 'error'); inp.value = ''; return; }
        leer(); act.instrumentos[inp.dataset.adj].adjuntos.push({ nombre: f.name, tamano: f.size }); pintar();
      }));
      const adj = (v) => { const [i, k] = v.split(':').map(Number); return act.instrumentos[i].adjuntos[k]; };
      raiz.querySelectorAll('[data-ver-adj]').forEach((b) => b.addEventListener('click', () => ui.toast(`Visualización simulada de «${adj(b.dataset.verAdj).nombre}»: el prototipo guarda solo el nombre del archivo.`, 'aviso')));
      raiz.querySelectorAll('[data-desc-adj]').forEach((b) => b.addEventListener('click', () => ui.toast(`Descarga simulada de «${adj(b.dataset.descAdj).nombre}».`, 'aviso')));
      raiz.querySelectorAll('[data-quitar-adj]').forEach((b) => b.addEventListener('click', () => { leer(); const [i, k] = b.dataset.quitarAdj.split(':').map(Number); act.instrumentos[i].adjuntos.splice(k, 1); pintar(); }));
    }
    if (paso === 'comp') {
      const sComb = raiz.querySelector('#ce-comb'); const sMod = raiz.querySelector('#ce-mod'); const sComp = raiz.querySelector('#ce-comp');
      const llenar = (nivel) => {
        const cb = compEsp[sComb.value];
        if (nivel === 'comb') sMod.innerHTML = cb.modulos.map((m, i) => `<option value="${i}">${esc(m.nombre)}</option>`).join('');
        const md = cb.modulos[sMod.value || 0];
        if (nivel !== 'comp') sComp.innerHTML = md.competencias.map((k, i) => `<option value="${i}">${esc(k.nombre)}</option>`).join('');
        const k = md.competencias[sComp.value || 0];
        raiz.querySelector('#ce-afi').innerHTML = `<b>Afirmaciones</b>${k.afirmaciones.map((a) => `<label class="fila" style="gap:6px"><input type="checkbox" data-afi="${esc(a)}">${esc(a)}</label>`).join('')}`;
        raiz.querySelector('#ce-evi').innerHTML = `<b>Evidencias</b>${k.evidencias.map((a) => `<label class="fila" style="gap:6px"><input type="checkbox" data-evi="${esc(a)}">${esc(a)}</label>`).join('')}`;
      };
      sComb.addEventListener('change', () => llenar('comb')); sMod.addEventListener('change', () => llenar('mod')); sComp.addEventListener('change', () => llenar('comp'));
      llenar('mod');
      raiz.querySelector('#ce-agregar').addEventListener('click', () => {
        const afi = [...raiz.querySelectorAll('[data-afi]:checked')].map((x) => x.dataset.afi);
        const evi = [...raiz.querySelectorAll('[data-evi]:checked')].map((x) => x.dataset.evi);
        if (!afi.length) { ui.toast('Seleccione una o varias afirmaciones.', 'aviso'); return; }
        const cb = compEsp[sComb.value]; const md = cb.modulos[sMod.value]; const k = md.competencias[sComp.value];
        act.competenciasEspecificas.push({ combinatoria: cb.combinatoria, programa: programas.find((p) => p.id === cb.programa)?.nombre || cb.programa, modulo: md.nombre, competencia: k.nombre, afirmaciones: afi, evidencias: evi });
        pintar();
      });
      raiz.querySelectorAll('[data-quitar-ce]').forEach((b) => b.addEventListener('click', () => { act.competenciasEspecificas.splice(Number(b.dataset.quitarCe), 1); pintar(); }));
    }
  }

  pintar();
}
