/**
 * Asistente de actividad de un momento del CAI (HU-54, HU-55 y HU-56).
 * Pasos: información general y semanas (T_C10, T_C11), lugar y descripción por semana (T_C12, T_C13),
 * recursos de la Fase 2 (T_C14), entorno digital y recursos tecnológicos de la Fase 3 (T_C15),
 * fases 4 y 5 según momento y tipo de CAI (G_C11, T_C16 a T_C18), instrumentos de la Fase 6 y fases 7 y 8
 * (T_C19, T_C20) y «¿Agregar otra actividad al momento?» (G_C15).
 * Fuentes: E2 RF-CAIG-010 a 013 y 017 a 024 (p. 33–35); RF-CAIR-010 a 023 (p. 41–43); reglas 5–9; E7 1:02:23.
 */
import * as repo from '../datos/repositorio.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { generarSemanas, validarLugares } from '../servicios/planeacion.js';
import { consultarRecursosCgca } from '../servicios/cgca.js';
import * as cai from '../servicios/cai.js';
import * as k from './cai-comun.js';
import { nombreMomento } from './cai-planeacion.js';

const EXT_OK = /\.(pdf|zip)$/i;
const nueva = () => ({ nombre: '', duracionSemanas: 1, semanaInicio: 1, semanas: [], recursos: [], entornoDigital: '', software: [], softwareOtro: '', fases45: { f4: false, f5: false }, instrumentos: [], fases78: '', completa: false });

export async function render(cont, { id, m: idMomento, act: idAct }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad, t } = ctx;
  const momento = ctx.planeacion.momentos.find((x) => x.id === idMomento);
  if (!momento || !cai.tieneActividades(momento)) { k.vistaNoDisponible(cont); return; }
  const existente = idAct !== 'nueva' ? (momento.actividades || []).find((a) => a.id === idAct) : null;
  if (idAct !== 'nueva' && !existente) { k.vistaNoDisponible(cont); return; }
  const act = structuredClone(existente || nueva());
  const [grupos, software, instrumentos] = await Promise.all([repo.listar('gruposLugar'), repo.listar('software'), repo.listar('instrumentos')]);
  const entornos = grupos.find((g) => g.id === 'ENTORNO_DIGITAL')?.opciones || [];
  const niv = momento.tipo === 'NIVELATORIO';
  const ruta = pad.tipoCAI === 'RUTA';
  const volver = `#/campos/${pad.id}/momento/${momento.id}`;
  const rot = {
    participante: ruta ? t('Trabajo del creador de oportunidades (Estudiante)', 'Work of the opportunity creator (Student)') : t('Trabajo del participante', 'Participant work'),
    mentor: ruta ? t('Trabajo gestor del conocimiento (profesor)', 'Knowledge manager work (lecturer)') : t('Trabajo del mentor', 'Mentor work'),
  };
  const PASOS = [
    { id: 'gen', texto: t('Información general', 'General information'), tarea: 'T_C10 · T_C11' },
    { id: 'semanas', texto: t('Lugar y descripción por semana', 'Place and description per week'), tarea: 'T_C12 · T_C13' },
    { id: 'recursos', texto: t('Recursos (Fase 2)', 'Resources (Phase 2)'), tarea: 'T_C14' },
    { id: 'entorno', texto: t('Entorno digital (Fase 3)', 'Digital environment (Phase 3)'), tarea: 'T_C15' },
    { id: 'f45', texto: niv ? t('Trabajo autónomo (Fase 4)', 'Autonomous work (Phase 4)') : t('Fases 4 y 5', 'Phases 4 and 5'), tarea: niv ? 'G_C11 · T_C16' : `G_C12 · ${ruta ? 'T_C18' : 'T_C17'}` },
    { id: 'f678', texto: t('Instrumentos y fases 7 y 8', 'Instruments and phases 7–8'), tarea: 'T_C19 · T_C20' },
  ];
  const todos = () => cai.pendientesActividad(act, momento, pad);
  const VALIDA = {
    gen: (a) => cai.pendientesActividad({ ...a, semanas: [], recursos: [], entornoDigital: 'x', fases45: niv ? { trabajoAutonomo: 'x' } : { f4: true, trabajoParticipante: 'x', trabajoMentor: 'x' }, instrumentos: [], fases78: 'x' }, momento, pad),
    semanas: (a) => todos().filter((x) => /^(Semana|Week)/.test(x)),
    recursos: () => todos().filter((x) => x.startsWith('Instrucción de uso')),
    entorno: (a) => (a.entornoDigital ? [] : ['Entorno digital (Fase 3)']).concat((a.software || []).includes('sw-5') && !String(a.softwareOtro).trim() ? ['Nombre del software «Otro»'] : []),
    f45: () => todos().filter((x) => /Fase 4|Fase 5|Trabajo|Tamaño|Orientación/.test(x)),
    f678: () => todos().filter((x) => /instrumento|fases 7 y 8/.test(x)),
  };
  const hechos = () => PASOS.filter((p) => !VALIDA[p.id](act).length).map((p) => p.id);
  let paso = 'gen';
  let cgca = null;
  const campo = (etq, control, { ob = false, ayuda = '', ancho = false } = {}) => `<div class="campo" ${ancho ? 'style="grid-column:1/-1"' : ''}><label>${etq}${ob ? '<span class="obligatorio"></span>' : ''}</label>${control}${ayuda ? `<small class="campo__ayuda">${ayuda}</small>` : ''}</div>`;

  const regenerar = () => {
    const previas = Object.fromEntries((act.semanas || []).map((s) => [s.semana, s]));
    const ok = Number.isInteger(+act.duracionSemanas) && +act.duracionSemanas >= 1 && Number.isInteger(+act.semanaInicio) && +act.semanaInicio >= 1;
    act.semanas = ok ? generarSemanas({ semanaInicio: act.semanaInicio, duracionSemanas: Math.min(+act.duracionSemanas, 52) }).map((s) => ({ ...s, lugares: previas[s.semana]?.lugares || [], descripcion: previas[s.semana]?.descripcion || '' })) : [];
  };

  const VISTA = {
    gen: () => `<div class="rejilla rejilla--3">
        ${campo(t('Nombre de la actividad', 'Activity name'), `<input class="control" data-k="nombre" value="${esc(act.nombre)}">`, { ob: true })}
        ${campo(t('Duración en semanas', 'Duration (weeks)'), `<input class="control" type="number" min="1" step="1" data-k="duracionSemanas" data-num value="${esc(act.duracionSemanas)}">`, { ob: true, ayuda: `${ruta ? t('Ruta: 16 semanas de prueba.', 'Path: 16 test weeks.') : t('Genérico: 2 a 4 semanas de prueba.', 'Generic: 2 to 4 test weeks.')} ${ui.marca('REQUIERE_VALIDACION', 'F-Q-21')}` })}
        ${campo(t('Semana de inicio', 'Start week'), `<input class="control" type="number" min="1" step="1" data-k="semanaInicio" data-num value="${esc(act.semanaInicio)}">`, { ob: true })}
      </div>
      <h4 class="tarjeta__titulo" style="font-size:15px;margin-top:12px">${icono('calendario', 18)}${t('Semanas de trabajo generadas', 'Generated working weeks')} ${ui.marca('DOCUMENTADO', 'T_C11 cma.planeacion.generar-semanas; E2 RF-CAIG-011')}</h4>
      <div class="fila" style="gap:6px;flex-wrap:wrap" id="semanas-gen">${act.semanas.map((s) => ui.chip(s.etiqueta, 'verde-claro')).join('') || `<span class="texto-3">${t('Indique duración y semana de inicio.', 'Enter duration and start week.')}</span>`}</div>`,
    semanas: () => `<p class="subtitulo">${t('En el CAI el lugar y la descripción se registran por semana. Se bloquea Universidad + Experiencia formativa.', 'In the CAI, place and description are recorded per week. University + Formative experience is not allowed.')} ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-011 y 013; RF-CAIR-011 y 013; regla de lugares RF-CADIP-012')}</p>
      ${act.semanas.length > 1 ? `<button type="button" class="btn btn--suave btn--sm" id="copiar-lugar" data-editar>${icono('sincronizar', 15)}${t('Copiar el lugar de la primera semana a todas', 'Copy first week place to all')}</button> ${ui.marca('PROPUESTA_TECNICA', 'Ayuda de diligenciamiento del prototipo')}` : ''}
      <div class="pila" style="margin-top:10px">${act.semanas.map((s, i) => `<section class="sub-tarjeta semana-cai" data-semana="${i}">
        <h4 style="margin:0 0 8px">${icono('calendario', 16)}${esc(s.etiqueta)}</h4>
        <div class="rejilla rejilla--3">${grupos.map((g) => { const sel = s.lugares.find((l) => l.grupo === g.id)?.opcion || ''; return `<fieldset class="grupo-lugar"><legend>${esc(g.nombre)}</legend>
          <label class="fila" style="gap:6px"><input type="radio" name="s${i}-${g.id}" value="" ${sel ? '' : 'checked'}><span class="texto-3">${t('Ninguno', 'None')}</span></label>
          ${g.opciones.map((o) => `<label class="fila" style="gap:6px"><input type="radio" name="s${i}-${g.id}" value="${esc(o)}" data-grupo="${g.id}" ${sel === o ? 'checked' : ''}>${esc(o)}</label>`).join('')}</fieldset>`; }).join('')}</div>
        <div class="msg-lugar"></div>
        ${campo(t('Descripción de la semana', 'Week description'), `<textarea class="control" rows="2" data-desc="${i}" data-max="${cai.MAX_TEXTO}">${esc(s.descripcion)}</textarea>`, { ob: true })}
      </section>`).join('') || `<p class="texto-3">${t('Primero indique la duración en el paso 1.', 'Set the duration in step 1 first.')}</p>`}</div>`,
    recursos: () => `<div class="rejilla rejilla--2">
      <section class="sub-tarjeta"><h4>${icono('libro', 18)}${t('Buscar en el CGCA', 'Search the CGCA')} ${ui.marca('REQUIERE_VALIDACION', 'Integración CGCA por validar; como en HU-29')}</h4>
        <div class="fila" style="gap:8px;flex-wrap:nowrap"><select class="control" id="cgca-campo" style="width:auto"><option value="titulo">${t('Título', 'Title')}</option><option value="autor">${t('Autor', 'Author')}</option><option value="proveedor">${t('Proveedor', 'Provider')}</option></select>
          <input class="control" id="cgca-texto"><button type="button" class="btn btn--borde" id="cgca-buscar" data-editar>${icono('buscar', 16)}${t('Buscar', 'Search')}</button></div>
        <div id="cgca-res" style="margin-top:10px">${cgcaHtml()}</div></section>
      <section class="sub-tarjeta"><h4>${icono('documento', 18)}${t('Recurso externo o propio', 'External or own resource')}</h4>
        <div class="fila" style="gap:16px;margin-bottom:8px"><label class="fila" style="gap:6px"><input type="radio" name="tipo-rec" value="EXTERNO" checked>${t('Externo', 'External')}</label><label class="fila" style="gap:6px"><input type="radio" name="tipo-rec" value="PROPIO">${t('Propio', 'Own')}</label></div>
        <form id="f-rec" novalidate class="pila" style="gap:8px">
          <div class="campo"><label>${t('Nombre', 'Name')}<span class="obligatorio"></span></label><input class="control" name="nombre" data-obligatorio></div>
          <div class="campo" id="campo-archivo" hidden><label>${t('Archivo (solo PDF o ZIP)', 'File (PDF or ZIP only)')}<span class="obligatorio"></span></label><input class="control" type="file" name="archivo" accept=".pdf,.zip"></div>
          <div class="campo"><label>${t('Instrucción', 'Instruction')}<span class="obligatorio"></span></label><textarea class="control" name="instruccion" rows="2" data-obligatorio></textarea></div>
          <div class="campo"><label>${t('Referencia APA', 'APA reference')}<span class="obligatorio"></span></label><input class="control" name="apa" data-obligatorio></div>
          <button type="button" class="btn btn--primario btn--sm" id="rec-agregar" data-editar>${icono('mas', 15)}${t('Agregar recurso', 'Add resource')}</button>
        </form></section></div>
      <h4 class="tarjeta__titulo" style="font-size:15px;margin-top:16px">${t('Recursos de la actividad', 'Activity resources')} (${act.recursos.length})</h4>
      <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>${t('Tipo', 'Type')}</th><th>${t('Recurso', 'Resource')}</th><th>URL</th><th>${t('Instrucción', 'Instruction')}</th><th></th></tr></thead><tbody>
      ${act.recursos.map((r, i) => `<tr><td>${ui.chip(r.tipo === 'CGCA' ? 'CGCA' : r.tipo === 'EXTERNO' ? t('Externo', 'External') : t('Propio', 'Own'), r.tipo === 'CGCA' ? 'verde-claro' : r.tipo === 'EXTERNO' ? 'azul' : 'lila')}</td><td><b>${esc(r.nombre)}</b></td>
        <td>${r.url ? `<span class="mono">${esc(r.url)}</span>` : r.archivo ? esc(r.archivo.nombre) : '—'}</td><td><textarea class="control" rows="2" data-instr="${i}" style="min-height:52px">${esc(r.instruccion)}</textarea></td>
        <td>${ui.accion('papelera', t('Eliminar', 'Delete'), `data-quitar-rec="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</td></tr>`).join('') || `<tr><td colspan="5" class="tabla__vacia">${t('Sin recursos (opcional).', 'No resources (optional).')}</td></tr>`}
      </tbody></table></div>`,
    entorno: () => `<p class="subtitulo">${t('Seleccione el entorno digital y los recursos tecnológicos de la Fase 3.', 'Select the Phase 3 digital environment and technological resources.')} ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-021; RF-CAIR-020')} ${ui.marca('INFORMACION_FALTANTE', 'Catálogos de entornos y software de prueba (Q-4.2-05)')}</p>
      <div class="rejilla rejilla--2">
        ${campo(t('Entorno digital', 'Digital environment'), `<select class="control" data-k="entornoDigital"><option value="">${t('Seleccione…', 'Select…')}</option>${entornos.map((o) => `<option ${act.entornoDigital === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`, { ob: true })}
        <div></div>
      </div>
      <h4 style="margin:10px 0 6px">${t('Recursos tecnológicos', 'Technological resources')}</h4>
      <div class="rejilla rejilla--2">${software.map((s) => `<label class="opcion-mini"><input type="checkbox" data-sw="${s.id}" ${act.software.includes(s.id) ? 'checked' : ''}><span><b>${esc(s.nombre)}</b><small>${esc(s.tipo)}</small></span></label>`).join('')}</div>
      <div id="sw-otro" ${act.software.includes('sw-5') ? '' : 'hidden'} style="margin-top:10px">${campo(t('Nombre del software', 'Software name'), `<input class="control" data-k="softwareOtro" value="${esc(act.softwareOtro)}">`, { ob: true })}</div>`,
    f45: () => {
      const f = act.fases45 || {};
      if (niv) return `${ui.aviso(`${t('En el Nivelatorio solo se registra la orientación de trabajo autónomo.', 'In the Levelling moment only autonomous work guidance is recorded.')} ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-017; RF-CAIR-016 (G_C11 → Sí)')}`, '', 'info')}
        ${campo(t('Orientación de trabajo autónomo (Fase 4)', 'Autonomous work guidance (Phase 4)'), `<textarea class="control" rows="4" data-f45="trabajoAutonomo" data-max="${cai.MAX_TEXTO}">${esc(f.trabajoAutonomo || '')}</textarea>`, { ob: true })}`;
      return `<p class="subtitulo">${t('Desde el momento 3: Fase 4, Fase 5 o ambas.', 'From moment 3: Phase 4, Phase 5 or both.')} ${ruta ? ui.marca('DOCUMENTADO', 'E2 RF-CAIR-017 y 018; reglas 8–9: en la Ruta no se usa «Trabajo del mentor»') : ui.marca('DOCUMENTADO', 'E2 RF-CAIG-018 y 019; reglas 5–7')}</p>
        <div class="fila" style="gap:16px;margin-bottom:12px"><label class="fila" style="gap:6px"><input type="checkbox" data-f="f4" ${f.f4 ? 'checked' : ''}><b>${t('Fase 4 · Participación', 'Phase 4 · Participation')}</b></label>
          <label class="fila" style="gap:6px"><input type="checkbox" data-f="f5" ${f.f5 ? 'checked' : ''}><b>${t('Fase 5 · Trabajo colaborativo', 'Phase 5 · Collaborative work')}</b></label></div>
        <div class="rejilla rejilla--2">
          ${campo(rot.participante, `<textarea class="control" rows="3" data-f45="trabajoParticipante" data-max="${cai.MAX_TEXTO}">${esc(f.trabajoParticipante || '')}</textarea>`, { ob: true })}
          ${campo(rot.mentor, `<textarea class="control" rows="3" data-f45="trabajoMentor" data-max="${cai.MAX_TEXTO}">${esc(f.trabajoMentor || '')}</textarea>`, { ob: true })}
          ${!ruta && f.f5 ? campo(t('Tamaño del grupo', 'Group size'), `<input class="control" type="number" min="1" step="1" data-f45="tamanoGrupo" data-num value="${esc(f.tamanoGrupo || '')}">`, { ob: true }) : ''}
        </div>`;
    },
    f678: () => `<p class="subtitulo">${t('Instrumentos de la Fase 6 con instrucciones; fases 7 y 8 descritas conjuntamente.', 'Phase 6 instruments with instructions; phases 7 and 8 described together.')} ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-022; RF-CAIR-021 y 022')}</p>
      <div class="fila" style="gap:8px"><select class="control" id="ins-sel" style="width:auto"><option value="">${t('Seleccione un instrumento…', 'Select an instrument…')}</option>${instrumentos.map((x) => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('')}</select>
        <button type="button" class="btn btn--primario btn--sm" id="ins-agregar" data-editar>${icono('mas', 15)}${t('Agregar instrumento', 'Add instrument')}</button></div>
      <div class="pila" style="margin-top:10px">${act.instrumentos.map((x, i) => `<section class="sub-tarjeta"><div class="fila fila--entre"><h4 style="margin:0">${icono('lista', 18)}${esc(instrumentos.find((y) => y.id === x.instrumento)?.nombre || x.instrumento)}</h4>
        ${ui.accion('papelera', t('Quitar', 'Remove'), `data-quitar-ins="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</div>
        <div class="rejilla rejilla--2">${campo(t('Descripción', 'Description'), `<textarea class="control" rows="2" data-ins="${i}" data-c="descripcion">${esc(x.descripcion)}</textarea>`)}
        ${campo(t('Instrucciones', 'Instructions'), `<textarea class="control" rows="2" data-ins="${i}" data-c="instruccion">${esc(x.instruccion)}</textarea>`, { ob: true })}</div></section>`).join('') || `<p class="texto-3">${t('Sin instrumentos (opcional).', 'No instruments (optional).')}</p>`}</div>
      ${campo(t('Descripción conjunta de las fases 7 y 8', 'Joint description of phases 7 and 8'), `<textarea class="control" rows="4" data-k="fases78" data-max="${cai.MAX_TEXTO}">${esc(act.fases78)}</textarea>`, { ob: true })}`,
  };
  function cgcaHtml() {
    if (!cgca) return `<p class="texto-3">${t('Busque por título, autor o proveedor.', 'Search by title, author or provider.')}</p>`;
    if (cgca.error) return ui.aviso(esc(cgca.error), 'rojo', 'alerta');
    return `<div class="fila fila--entre" style="margin-bottom:6px"><small>${cgca.datos.length} ${t('resultado(s)', 'result(s)')}</small>${ui.datoSimulado('CGCA', cgca.fechaExtracto)}</div>
      <ul class="lista-res">${cgca.datos.map((r) => `<li><div><b>${esc(r.titulo)}</b><small>${esc(r.autor)} · ${esc(r.nombreProveedor)}</small></div>
        ${act.recursos.some((x) => x.ref === r.id) ? ui.chip(t('Agregado', 'Added'), 'verde') : `<button type="button" class="btn btn--suave btn--sm" data-agregar-cgca="${esc(r.id)}" data-editar>${icono('mas', 14)}${t('Agregar', 'Add')}</button>`}</li>`).join('') || `<li class="texto-3">${t('Sin resultados.', 'No results.')}</li>`}</ul>`;
  }

  function leer() {
    const raiz = cont.querySelector('#paso'); if (!raiz) return;
    raiz.querySelectorAll('[data-k]').forEach((el) => { act[el.dataset.k] = el.hasAttribute('data-num') ? (el.value === '' ? null : Number(el.value)) : el.value; });
    if (paso === 'gen') regenerar();
    if (paso === 'semanas') act.semanas.forEach((s, i) => {
      const bloque = raiz.querySelector(`[data-semana="${i}"]`); if (!bloque) return;
      s.lugares = [...bloque.querySelectorAll('[data-grupo]:checked')].map((x) => ({ grupo: x.dataset.grupo, opcion: x.value }));
      s.descripcion = bloque.querySelector('[data-desc]').value;
    });
    if (paso === 'recursos') raiz.querySelectorAll('[data-instr]').forEach((x) => { act.recursos[x.dataset.instr].instruccion = x.value; });
    if (paso === 'entorno') act.software = [...raiz.querySelectorAll('[data-sw]:checked')].map((x) => x.dataset.sw);
    if (paso === 'f45') {
      raiz.querySelectorAll('[data-f]').forEach((x) => { act.fases45[x.dataset.f] = x.checked; });
      raiz.querySelectorAll('[data-f45]').forEach((x) => { act.fases45[x.dataset.f45] = x.hasAttribute('data-num') ? (x.value === '' ? null : Number(x.value)) : x.value; });
      if (niv) { act.fases45.f4 = true; act.fases45.f5 = false; }
    }
    if (paso === 'f678') raiz.querySelectorAll('[data-ins]').forEach((x) => { act.instrumentos[x.dataset.ins][x.dataset.c] = x.value; });
  }

  async function persistir(completa) {
    const reg = { ...act, id: act.id || `act-${Date.now().toString(36)}`, completa };
    const lista = [...(momento.actividades || [])];
    const i = lista.findIndex((a) => a.id === reg.id);
    if (i >= 0) lista[i] = reg; else lista.push(reg);
    momento.actividades = lista;
    await k.guardarMomento(ctx, momento);
    act.id = reg.id;
  }
  const mostrar = (pend) => { cont.querySelector('#pend-paso').innerHTML = ui.aviso(`<b>${t('Pendientes', 'Pending')}:</b><ul style="margin:4px 0 0 18px;padding:0">${pend.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`, 'rojo', 'alerta'); };

  function pintar() {
    if (!act.semanas.length) regenerar();
    const idx = PASOS.findIndex((p) => p.id === paso); const p = PASOS[idx];
    cont.innerHTML = `${k.migas(ctx, t('Actividad', 'Activity'))}
    ${k.encabezado(ctx, { titulo: existente ? act.nombre || t('Actividad', 'Activity') : t('Nueva actividad', 'New activity'), icono: 'lista' })}
    ${k.avisoLectura(ctx)}
    <div class="con-lateral con-lateral--izq" style="margin-top:12px">
      <aside class="tarjeta tarjeta--compacta">
        <p class="subtitulo" style="margin-top:0">${icono('diana', 15)} ${t('Momento', 'Moment')} ${momento.orden}: ${esc(nombreMomento(ctx, momento))}</p>
        <ol class="pasos-pad__lista">${PASOS.map((x, i) => `<li class="${x.id === paso ? 'actual' : ''} ${hechos().includes(x.id) ? 'hecho' : ''}"><a href="#" data-ir-paso="${x.id}">
          <span class="pasos-pad__num">${hechos().includes(x.id) ? icono('check', 14) : i + 1}</span><span>${esc(x.texto)}</span></a></li>`).join('')}</ol>
        <div class="pasos-pad__avance">${act.completa ? ui.chip(t('Actividad completa', 'Complete activity'), 'verde', 'check') : ui.chip(t('En curso', 'In progress'), 'lila')}</div>
      </aside>
      <section class="tarjeta">
        <div class="fila fila--entre"><h2 class="tarjeta__titulo" style="margin:0">${esc(p.texto)}</h2><small class="texto-3">CAI ${p.tarea}</small></div>
        <div id="paso" style="margin-top:12px">${VISTA[paso]()}</div>
        <div id="pend-paso"></div>
        <div class="acciones-pie">
          <a class="btn btn--borde" href="${volver}">${t('Volver al momento', 'Back to moment')}</a><span style="flex:1"></span>
          ${idx > 0 ? `<button class="btn btn--borde" id="anterior">${icono('flecha', 18, 'ico--girar')}${t('Anterior', 'Previous')}</button>` : ''}
          <button class="btn btn--borde" id="borrador" data-editar>${icono('guardar', 18)}${t('Guardar borrador', 'Save draft')}</button>
          ${idx < PASOS.length - 1 ? `<button class="btn btn--primario" id="siguiente">${t('Siguiente', 'Next')} ${icono('flecha', 18)}</button>`
            : `<button class="btn btn--primario" id="guardar" data-editar>${icono('check', 18)}${t('Guardar actividad', 'Save activity')}</button>`}
        </div>
      </section>
    </div>`;
    k.montarNavegacion(cont, ctx);
    ui.montarContadores(cont.querySelector('#paso'));
    montarPaso();
    if (!ctx.editable) cont.querySelectorAll('#paso input, #paso select, #paso textarea, #paso button').forEach((el) => { el.disabled = true; });
    k.bloquear(cont, ctx);
    const ir = (nuevo) => { if (ctx.editable) leer(); paso = nuevo; pintar(); window.scrollTo(0, 0); };
    cont.querySelectorAll('[data-ir-paso]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); ir(a.dataset.irPaso); }));
    cont.querySelector('#anterior')?.addEventListener('click', () => ir(PASOS[idx - 1].id));
    cont.querySelector('#siguiente')?.addEventListener('click', () => {
      if (ctx.editable) { leer(); const pend = VALIDA[paso](act); if (pend.length) { mostrar(pend); return; } }
      ir(PASOS[idx + 1].id);
    });
    cont.querySelector('#borrador').addEventListener('click', async () => {
      leer();
      if (!String(act.nombre).trim()) { mostrar([t('Nombre de la actividad (necesario para guardar el borrador)', 'Activity name (required to save a draft)')]); return; }
      await persistir(false); ui.toast(t('Borrador de la actividad guardado.', 'Activity draft saved.')); pintar();
    });
    cont.querySelector('#guardar')?.addEventListener('click', async () => {
      leer();
      const pend = [...todos(), ...(await cai.lugaresInvalidos(act))];
      if (pend.length) { mostrar(pend); return; }
      await persistir(true);
      // G_C15: ¿Agregar otra actividad al momento? (HU-56 CA2)
      const m = ui.modal({ titulo: t('Actividad guardada', 'Activity saved'), cuerpo: `${ui.aviso(t('La actividad quedó completa.', 'The activity is complete.'), '', 'checkCirculo')}<p><b>${t('¿Agregar otra actividad al momento?', 'Add another activity to the moment?')}</b> <span class="mono texto-3" style="font-size:12px">G_C15</span> ${ui.marca('PROPUESTA_TECNICA', 'Ciclo de actividades G_C15')}</p>`,
        pie: `<button class="btn btn--suave" id="no-otra">${t('No, volver al momento', 'No, back to moment')}</button><button class="btn btn--primario" id="si-otra">${icono('mas', 16)}${t('Sí, agregar otra', 'Yes, add another')}</button>`,
        alCerrar: () => { if (!decidido) location.hash = volver; } });
      let decidido = false;
      m.elemento.querySelector('#si-otra').addEventListener('click', () => {
        const destino = `#/campos/${pad.id}/momento/${momento.id}/actividad/nueva`;
        decidido = true; m.cerrar(); if (location.hash === destino) render(cont, { id, m: idMomento, act: 'nueva' }); else location.hash = destino;
      });
      m.elemento.querySelector('#no-otra').addEventListener('click', () => { decidido = true; m.cerrar(); location.hash = volver; });
    });
  }

  function montarPaso() {
    const raiz = cont.querySelector('#paso');
    if (paso === 'gen') raiz.querySelectorAll('[data-k=duracionSemanas], [data-k=semanaInicio]').forEach((x) => x.addEventListener('change', () => {
      leer(); raiz.querySelector('#semanas-gen').innerHTML = act.semanas.map((s) => ui.chip(s.etiqueta, 'verde-claro')).join('') || '—';
    }));
    if (paso === 'semanas') {
      raiz.querySelectorAll('[data-semana]').forEach((bloque) => {
        const revisar = async () => {
          const sel = [...bloque.querySelectorAll('[data-grupo]:checked')].map((x) => ({ grupo: x.dataset.grupo, opcion: x.value }));
          const v = await validarLugares(sel);
          bloque.querySelector('.msg-lugar').innerHTML = v.valido ? '' : ui.aviso(`${esc(v.mensaje)} (G_C10 → No).`, 'rojo', 'alerta');
          return v;
        };
        bloque.querySelectorAll('input[type=radio]').forEach((r) => r.addEventListener('change', async (e) => {
          const v = await revisar();
          if (!v.valido) { e.target.checked = false; bloque.querySelector(`[name="${e.target.name}"][value=""]`).checked = true; }
        }));
      });
      raiz.querySelector('#copiar-lugar')?.addEventListener('click', () => {
        leer(); const base = act.semanas[0].lugares;
        act.semanas.forEach((s) => { s.lugares = structuredClone(base); }); pintar();
      });
    }
    if (paso === 'recursos') {
      raiz.querySelectorAll('[name=tipo-rec]').forEach((r) => r.addEventListener('change', () => { raiz.querySelector('#campo-archivo').hidden = raiz.querySelector('[name=tipo-rec]:checked').value !== 'PROPIO'; }));
      const montarCgca = () => raiz.querySelectorAll('[data-agregar-cgca]').forEach((b) => b.addEventListener('click', () => {
        leer(); const r = cgca.datos.find((x) => x.id === b.dataset.agregarCgca);
        act.recursos.push({ id: `r-${Date.now().toString(36)}`, tipo: 'CGCA', ref: r.id, nombre: r.titulo, autor: r.autor, url: r.url, instruccion: '' });
        ui.toast(t('Recurso agregado: registre su instrucción.', 'Resource added: enter its instruction.'), 'aviso'); pintar();
      }));
      raiz.querySelector('#cgca-buscar').addEventListener('click', async () => {
        leer(); raiz.querySelector('#cgca-res').innerHTML = ui.spinner(t('Consultando CGCA…', 'Querying CGCA…'));
        try { cgca = await consultarRecursosCgca({ texto: raiz.querySelector('#cgca-texto').value, campo: raiz.querySelector('#cgca-campo').value }); } catch (err) { cgca = { error: err.message }; }
        raiz.querySelector('#cgca-res').innerHTML = cgcaHtml(); montarCgca();
      });
      montarCgca();
      raiz.querySelector('#rec-agregar').addEventListener('click', () => {
        const f = raiz.querySelector('#f-rec'); const tipo = raiz.querySelector('[name=tipo-rec]:checked').value;
        const pend = ui.validarFormulario(f); const archivo = f.querySelector('[name=archivo]').files[0];
        if (tipo === 'PROPIO' && (!archivo || !EXT_OK.test(archivo.name))) { ui.toast(t('Adjunte un archivo PDF o ZIP.', 'Attach a PDF or ZIP file.'), 'error'); return; }
        if (pend.length) return;
        leer();
        act.recursos.push({ id: `r-${Date.now().toString(36)}`, tipo, nombre: f.nombre.value.trim(), instruccion: f.instruccion.value.trim(), apa: f.apa.value.trim(), ...(tipo === 'PROPIO' ? { archivo: { nombre: archivo.name, tamano: archivo.size } } : {}) });
        pintar();
      });
      raiz.querySelectorAll('[data-quitar-rec]').forEach((b) => b.addEventListener('click', () => { leer(); act.recursos.splice(Number(b.dataset.quitarRec), 1); pintar(); }));
    }
    if (paso === 'entorno') raiz.querySelector('[data-sw="sw-5"]')?.addEventListener('change', (e) => { raiz.querySelector('#sw-otro').hidden = !e.target.checked; });
    if (paso === 'f45') raiz.querySelectorAll('[data-f]').forEach((x) => x.addEventListener('change', () => { leer(); pintar(); }));
    if (paso === 'f678') {
      raiz.querySelector('#ins-agregar').addEventListener('click', () => {
        const v = raiz.querySelector('#ins-sel').value; if (!v) return;
        leer(); act.instrumentos.push({ id: `i-${Date.now().toString(36)}`, instrumento: v, descripcion: '', instruccion: '', adjuntos: [] }); pintar();
      });
      raiz.querySelectorAll('[data-quitar-ins]').forEach((b) => b.addEventListener('click', () => { leer(); act.instrumentos.splice(Number(b.dataset.quitarIns), 1); pintar(); }));
    }
  }
  pintar();
}
