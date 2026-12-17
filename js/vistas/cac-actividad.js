/**
 * HU-67 y HU-68. Asistente de actividad de una experiencia del CAC.
 * Pasos: programación (T_C11, T_C12 cma.planeacion.generar-sesiones), lugar por sesión, evidencia y descripción
 * (T_C13, T_C14 cma.planeacion.validar-lugares), recursos de la Fase 2 (T_C15), software de la Fase 3 (T_C16),
 * fases 4 y 5 (T_C17), instrumentos de la Fase 6 (T_C18) y guardado (T_C19 · G_C08), seguido de
 * «¿otra actividad?» (G_C09), «¿otra experiencia?» (G_C10) y «¿otro momento?» (G_C11).
 * Fuentes: E2 RF-CAC-ACT-001 a 009 y reglas generales 1–5 (p. 55–58); E7 1:39:47–1:41:11.
 */
import * as repo from '../datos/repositorio.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { generarSesiones, validarLugares } from '../servicios/planeacion.js';
import { consultarRecursosCgca } from '../servicios/cgca.js';
import * as cac from '../servicios/cac.js';
import * as k from './cac-comun.js';

const EXT_OK = /\.(pdf|zip)$/i;
const ETQ = { semanas: ['Duración en semanas', 'Semana de inicio'], dias: ['Duración en días', 'Día de inicio'], horas: ['Duración en horas', 'Hora de inicio'] };

export async function render(cont, { id, m: idM, e: idE, act: idAct }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const m = ctx.planeacion.momentos.find((x) => x.id === idM);
  const exp = m?.experiencias?.find((x) => x.id === idE);
  const existente = exp && idAct !== 'nueva' ? (exp.actividades || []).find((a) => a.id === idAct) : null;
  if (!exp || (idAct !== 'nueva' && !existente)) { k.vistaNoDisponible(cont); return; }
  const [grupos, software, instrumentos, ambitos, enfoques] = await Promise.all([repo.listar('gruposLugar'), repo.listar('software'), repo.listar('instrumentos'), repo.listar('ambitosCac'), repo.listar('enfoquesEvidencia')]);
  const enfoque = enfoques.find((x) => x.id === ctx.planeacion.general.enfoque)?.nombre || '—';
  const act = structuredClone(existente || cac.actividadVacia(ctx.planeacion.general.enfoque));
  act.enfoque = ctx.planeacion.general.enfoque; // RF-CAC-ACT-003: el enfoque viene del CAC
  const baseM = `#/campos/${ctx.pad.id}/momento/${m.id}`;
  const volver = `${baseM}/experiencia/${exp.id}`;
  const PASOS = [
    { id: 'prog', texto: 'Programación y sesiones', tarea: 'T_C11 · T_C12' },
    { id: 'lugar', texto: 'Lugar, evidencia y descripción', tarea: 'T_C13 · T_C14' },
    { id: 'recursos', texto: 'Recursos (Fase 2)', tarea: 'T_C15' },
    { id: 'software', texto: 'Software académico (Fase 3)', tarea: 'T_C16' },
    { id: 'fases', texto: 'Fase 4, Fase 5 o ambas', tarea: 'T_C17' },
    { id: 'instrumentos', texto: 'Instrumentos (Fase 6)', tarea: 'T_C18' },
  ];
  const todos = () => cac.pendientesActividad(act);
  const filtro = { prog: /^(Nombre|Variable|Duración|Inicio|Horas|Sesiones|Modalidad|Ámbito)/, lugar: /^(Sesión|Descripción)/, recursos: /^Instrucción de uso/, software: /software/, fases: /^(Seleccione Fase|Fase 4|Fase 5)/, instrumentos: /recolección/ };
  const VALIDA = Object.fromEntries(PASOS.map((p) => [p.id, () => todos().filter((x) => filtro[p.id].test(x))]));
  const hechos = () => PASOS.filter((p) => !VALIDA[p.id]().length).map((p) => p.id);
  let paso = 'prog';
  let cgca = null;
  const c = k.campo;

  const regenerar = () => {
    const previas = Object.fromEntries((act.sesiones || []).map((s) => [s.numero, s]));
    const n = Number(act.sesionesCantidad);
    act.sesiones = Number.isInteger(n) && n >= 1 ? generarSesiones({ unidad: 'sesion', cantidad: Math.min(n, 60) }).map((s) => ({ ...s, lugares: previas[s.numero]?.lugares || [] })) : [];
  };

  const VISTA = {
    prog: () => {
      const [eDur, eIni] = ETQ[act.unidad] || ETQ.semanas;
      return `<div class="rejilla rejilla--2">${c('Nombre de la actividad', `<input class="control" data-k="nombre" value="${esc(act.nombre)}">`, { ob: true, ancho: true })}</div>
      <fieldset class="grupo-lugar" style="margin:10px 0"><legend>Variable de tiempo<span class="obligatorio"></span></legend><div class="fila" style="gap:16px">
        ${Object.entries(cac.UNIDADES).map(([v, t]) => `<label class="fila" style="gap:6px"><input type="radio" name="unidad" value="${v}" ${act.unidad === v ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>
      <div class="rejilla rejilla--3">
        ${c(eDur, `<input class="control" type="number" min="1" step="1" data-k="duracion" data-num value="${esc(act.duracion ?? '')}">`, { ob: true })}
        ${c(eIni, `<input class="control" type="number" min="1" step="1" data-k="inicio" data-num value="${esc(act.inicio ?? '')}">`, { ob: true })}
        ${act.unidad === 'horas' ? c('Horas por sesión', `<input class="control" type="number" min="1" step="1" data-k="horasSesion" data-num value="${esc(act.horasSesion ?? '')}">`, { ob: true }) : ''}
        ${c('Sesiones a generar', `<input class="control" type="number" min="1" step="1" data-k="sesionesCantidad" data-num value="${esc(act.sesionesCantidad ?? '')}">`, { ob: true })}
        ${c('Modalidad', `<select class="control" data-k="modalidad"><option value="">Seleccione…</option>${cac.MODALIDADES.map((x) => `<option ${act.modalidad === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`, { ob: true })}
        ${act.unidad === 'horas' ? c('Ámbito de aplicación', `<select class="control" data-k="ambito"><option value="">Seleccione…</option>${ambitos.map((x) => `<option value="${esc(x.id)}" ${act.ambito === x.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select>`, { ob: true, ayuda: ui.marca('INFORMACION_FALTANTE', 'Opciones del ámbito no documentadas: valores de prueba') }) : ''}
      </div>
      <p class="texto-3" style="font-size:12.5px">Las etiquetas de duración e inicio se ajustan a la unidad seleccionada. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-ACT-002')}</p>
      <h4 class="tarjeta__titulo" style="font-size:15px;margin-top:12px">${icono('calendario', 18)}Sesiones generadas ${ui.marca('DOCUMENTADO', 'T_C12 cma.planeacion.generar-sesiones')}</h4>
      <div class="fila" style="gap:6px;flex-wrap:wrap" id="sesiones-gen">${act.sesiones.map((s) => ui.chip(s.etiqueta, 'verde-claro')).join('') || '<span class="texto-3">Indique cuántas sesiones generar.</span>'}</div>`;
    },
    lugar: () => `<p class="subtitulo">Una alternativa por categoría; se permite Universidad + Entorno digital y Experiencia formativa + Entorno digital; no Universidad + Experiencia formativa. El lugar se configura por sesión. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-ACT-003 reglas 1–5')}</p>
      ${act.sesiones.length > 1 ? `<button type="button" class="btn btn--suave btn--sm" id="copiar-lugar" data-editar>${icono('sincronizar', 15)}Copiar el lugar de la primera sesión a todas</button> ${ui.marca('PROPUESTA_TECNICA', 'Ayuda de diligenciamiento')}` : ''}
      <div class="pila" style="margin-top:10px">${act.sesiones.map((s, i) => `<section class="sub-tarjeta" data-sesion="${i}"><h4 style="margin:0 0 8px">${icono('calendario', 16)}${esc(s.etiqueta)}</h4>
        <div class="rejilla rejilla--3">${grupos.map((g) => { const sel = s.lugares.find((l) => l.grupo === g.id)?.opcion || ''; return `<fieldset class="grupo-lugar"><legend>${esc(g.nombre)}</legend>
          <label class="fila" style="gap:6px"><input type="radio" name="s${i}-${g.id}" value="" ${sel ? '' : 'checked'}><span class="texto-3">Ninguno</span></label>
          ${g.opciones.map((o) => `<label class="fila" style="gap:6px"><input type="radio" name="s${i}-${g.id}" value="${esc(o)}" data-grupo="${g.id}" ${sel === o ? 'checked' : ''}>${esc(o)}</label>`).join('')}</fieldset>`; }).join('')}</div>
        <div class="msg-lugar"></div></section>`).join('') || '<p class="texto-3">Primero indique las sesiones en el paso 1.</p>'}</div>
      <div class="rejilla rejilla--2" style="margin-top:12px">
        ${c('Enfoque de evidencia (del CAC)', `<input class="control" value="${esc(enfoque)}" disabled>`, { ayuda: 'Precargado de «Este es tu CAC» (RF-CAC-ACT-003).' })}
        ${c('Evidencia esperada', `<textarea class="control" rows="3" data-k="evidencia" placeholder="Recuerda que la evidencia esperada debe tener relación con el enfoque que seleccionaste">${esc(act.evidencia)}</textarea>`, { ayuda: 'Recuerda que la evidencia esperada debe tener relación con el enfoque que seleccionaste.' })}
        ${c('Descripción de la actividad', `<textarea class="control" rows="3" data-k="descripcion" data-max="${cac.MAX_TEXTO}">${esc(act.descripcion)}</textarea>`, { ob: true, ancho: true })}
      </div>`,
    recursos: () => `<div class="rejilla rejilla--2">
      <section class="sub-tarjeta"><h4>${icono('libro', 18)}Recursos CGCA ${ui.marca('REQUIERE_VALIDACION', 'Integración CGCA por validar; como en HU-29')}</h4>
        <div class="fila" style="gap:8px;flex-wrap:nowrap"><select class="control" id="cgca-campo" style="width:auto"><option value="titulo">Título</option><option value="autor">Autor</option><option value="proveedor">Proveedor</option></select>
          <input class="control" id="cgca-texto"><button type="button" class="btn btn--borde" id="cgca-buscar" data-editar>${icono('buscar', 16)}Buscar</button></div>
        <div id="cgca-res" style="margin-top:10px">${cgcaHtml()}</div></section>
      <section class="sub-tarjeta"><h4>${icono('documento', 18)}Recurso externo o propio</h4>
        <div class="fila" style="gap:16px;margin-bottom:8px"><label class="fila" style="gap:6px"><input type="radio" name="tipo-rec" value="EXTERNO" checked>Externo</label><label class="fila" style="gap:6px"><input type="radio" name="tipo-rec" value="PROPIO">Propio</label></div>
        <form id="f-rec" novalidate class="pila" style="gap:8px">
          <div class="campo"><label>Nombre del recurso<span class="obligatorio"></span></label><input class="control" name="nombre" data-obligatorio></div>
          <div class="campo" id="campo-archivo" hidden><label>Archivo o producto (PDF o ZIP)<span class="obligatorio"></span></label><input class="control" type="file" name="archivo" accept=".pdf,.zip"></div>
          <div class="campo"><label>Instrucción de uso<span class="obligatorio"></span></label><textarea class="control" name="instruccion" rows="2" data-obligatorio></textarea></div>
          <div class="campo"><label>Referencia bibliográfica (APA)<span class="obligatorio"></span></label><input class="control" name="apa" data-obligatorio></div>
          <button type="button" class="btn btn--primario btn--sm" id="rec-agregar" data-editar>${icono('mas', 15)}Agregar recurso</button>
        </form></section></div>
      <h4 class="tarjeta__titulo" style="font-size:15px;margin-top:16px">Recursos de la actividad (${act.recursos.length}) ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-ACT-004')}</h4>
      <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Tipo</th><th>Recurso</th><th>URL o archivo</th><th>Instrucción de uso</th><th></th></tr></thead><tbody>
      ${act.recursos.map((r, i) => `<tr><td>${ui.chip(r.tipo === 'CGCA' ? 'CGCA' : r.tipo === 'EXTERNO' ? 'Externo' : 'Propio', r.tipo === 'CGCA' ? 'verde-claro' : r.tipo === 'EXTERNO' ? 'azul' : 'lila')}</td><td><b>${esc(r.nombre)}</b>${r.autor ? `<br><small class="texto-3">${esc(r.autor)}${r.proveedor ? ` · ${esc(r.proveedor)}` : ''}</small>` : ''}${r.apa ? `<br><small class="texto-3">${esc(r.apa)}</small>` : ''}</td>
        <td>${r.url ? `<span class="mono">${esc(r.url)}</span>` : r.archivo ? esc(r.archivo.nombre) : '—'}</td><td><textarea class="control" rows="2" data-instr="${i}" style="min-height:52px">${esc(r.instruccion)}</textarea></td>
        <td>${ui.accion('papelera', 'Eliminar', `data-quitar-rec="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</td></tr>`).join('') || '<tr><td colspan="5" class="tabla__vacia">Sin recursos (opcional).</td></tr>'}
      </tbody></table></div>`,
    software: () => `<p class="subtitulo">Interacción tecnológica: seleccione uno o varios recursos tecnológicos internos o externos. «Otro» exige el nombre. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-ACT-005')} ${ui.marca('INFORMACION_FALTANTE', 'Catálogo de software de prueba (Q-4.2-05)')}</p>
      ${['Interno', 'Externo'].map((tipo) => `<h4 style="margin:10px 0 6px">Software ${tipo.toLowerCase()}</h4><div class="rejilla rejilla--2">${software.filter((s) => s.tipo === tipo).map((s) => `<label class="opcion-mini"><input type="checkbox" data-sw="${s.id}" ${act.software.includes(s.id) ? 'checked' : ''}><span><b>${esc(s.nombre)}</b></span></label>`).join('')}</div>`).join('')}
      <div class="rejilla rejilla--2" style="margin-top:8px">${software.filter((s) => !['Interno', 'Externo'].includes(s.tipo)).map((s) => `<label class="opcion-mini"><input type="checkbox" data-sw="${s.id}" ${act.software.includes(s.id) ? 'checked' : ''}><span><b>${esc(s.nombre)}</b></span></label>`).join('')}</div>
      <div id="sw-otro" ${act.software.includes('sw-5') ? '' : 'hidden'} style="margin-top:10px">${c('Nombre del software o herramienta', `<input class="control" data-k="softwareOtro" value="${esc(act.softwareOtro)}">`, { ob: true })}</div>`,
    fases: () => `<p class="subtitulo">Seleccione Fase 4, Fase 5 o ambas. El campo del estudiante es «Trabajo del participante»; en el CAC no hay trabajo autónomo ni trabajo del mentor. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-ACT-006')}</p>
      <div class="fila" style="gap:16px;margin-bottom:12px"><label class="fila" style="gap:6px"><input type="checkbox" data-f="f4" ${act.f4 ? 'checked' : ''}><b>Fase 4 · Participación</b></label>
        <label class="fila" style="gap:6px"><input type="checkbox" data-f="f5" ${act.f5 ? 'checked' : ''}><b>Fase 5 · Trabajo colaborativo y cocreativo</b></label></div>
      <div class="rejilla rejilla--2">
        ${act.f4 ? c('Trabajo del participante (Fase 4)', `<textarea class="control" rows="3" data-k="trabajoF4" data-max="${cac.MAX_TEXTO}">${esc(act.trabajoF4)}</textarea>`, { ob: true }) : ''}
        ${act.f5 ? c('Trabajo colaborativo (Fase 5)', `<textarea class="control" rows="3" data-k="trabajoF5" data-max="${cac.MAX_TEXTO}">${esc(act.trabajoF5)}</textarea>`, { ob: true }) : ''}
        ${act.f5 ? c('Número de integrantes del grupo', `<input class="control" type="number" min="1" step="1" data-k="integrantes" data-num value="${esc(act.integrantes ?? '')}">`, { ayuda: 'Cuando aplique.' }) : ''}
      </div>${!act.f4 && !act.f5 ? '<p class="texto-3">Seleccione al menos una fase.</p>' : ''}`,
    instrumentos: () => `<p class="subtitulo">Uno o varios instrumentos de recolección de datos con su instrucción y adjuntos. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-ACT-007')} ${ui.marca('INFORMACION_FALTANTE', 'Catálogo de instrumentos de prueba')}</p>
      <div class="fila" style="gap:8px"><select class="control" id="ins-sel" style="width:auto"><option value="">Seleccione un instrumento…</option>${instrumentos.map((x) => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('')}</select>
        <button type="button" class="btn btn--primario btn--sm" id="ins-agregar" data-editar>${icono('mas', 15)}Agregar instrumento</button></div>
      <div class="pila" style="margin-top:10px">${act.instrumentos.map((x, i) => `<section class="sub-tarjeta"><div class="fila fila--entre"><h4 style="margin:0">${icono('lista', 18)}${esc(instrumentos.find((y) => y.id === x.instrumento)?.nombre || x.instrumento)}</h4>
        ${ui.accion('papelera', 'Eliminar instrumento', `data-quitar-ins="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</div>
        ${c('Instrucción de recolección de datos', `<textarea class="control" rows="2" data-ins="${i}">${esc(x.instruccion)}</textarea>`, { ob: true })}
        <div class="campo"><label>Adjuntos</label><input class="control" type="file" multiple data-adj="${i}" data-editar>
          <div class="fila" style="gap:6px;flex-wrap:wrap;margin-top:6px">${(x.adjuntos || []).map((a, j) => `<span class="chip chip--gris">${icono('documento', 14)}${esc(a.nombre)} <button type="button" class="btn-accion" data-quitar-adj="${i}:${j}" title="Quitar" data-editar>${icono('cerrar', 12)}</button></span>`).join('') || '<small class="texto-3">Sin adjuntos (descarga simulada).</small>'}</div></div>
      </section>`).join('') || '<p class="texto-3">Sin instrumentos (opcional).</p>'}</div>`,
  };
  function cgcaHtml() {
    if (!cgca) return '<p class="texto-3">Busque por título, autor o proveedor.</p>';
    if (cgca.error) return ui.aviso(esc(cgca.error), 'rojo', 'alerta');
    return `<div class="fila fila--entre" style="margin-bottom:6px"><small>${cgca.datos.length} resultado(s)</small>${ui.datoSimulado('CGCA', cgca.fechaExtracto)}</div>
      <ul class="lista-res">${cgca.datos.map((r) => `<li><div><b>${esc(r.titulo)}</b><small>${esc(r.autor)} · ${esc(r.nombreProveedor)}</small><small class="mono">${esc(r.url || '')}</small></div>
        ${act.recursos.some((x) => x.ref === r.id) ? ui.chip('Agregado', 'verde') : `<button type="button" class="btn btn--suave btn--sm" data-agregar-cgca="${esc(r.id)}" data-editar>${icono('mas', 14)}Agregar</button>`}</li>`).join('') || '<li class="texto-3">Sin resultados.</li>'}</ul>`;
  }

  function leer() {
    const raiz = cont.querySelector('#paso'); if (!raiz) return;
    raiz.querySelectorAll('[data-k]').forEach((el) => { act[el.dataset.k] = el.hasAttribute('data-num') ? (el.value === '' ? null : Number(el.value)) : el.value; });
    if (paso === 'prog') { act.unidad = raiz.querySelector('[name=unidad]:checked')?.value || 'semanas'; if (act.unidad !== 'horas') { act.horasSesion = null; act.ambito = ''; } regenerar(); }
    if (paso === 'lugar') act.sesiones.forEach((s, i) => { const b = raiz.querySelector(`[data-sesion="${i}"]`); if (b) s.lugares = [...b.querySelectorAll('[data-grupo]:checked')].map((x) => ({ grupo: x.dataset.grupo, opcion: x.value })); });
    if (paso === 'recursos') raiz.querySelectorAll('[data-instr]').forEach((x) => { act.recursos[x.dataset.instr].instruccion = x.value; });
    if (paso === 'software') { act.software = [...raiz.querySelectorAll('[data-sw]:checked')].map((x) => x.dataset.sw); if (!act.software.includes('sw-5')) act.softwareOtro = ''; }
    if (paso === 'fases') raiz.querySelectorAll('[data-f]').forEach((x) => { act[x.dataset.f] = x.checked; });
    if (paso === 'instrumentos') raiz.querySelectorAll('[data-ins]').forEach((x) => { act.instrumentos[x.dataset.ins].instruccion = x.value; });
  }

  async function persistir(completa) {
    const reg = { ...act, id: act.id || `act-${Date.now().toString(36)}`, completa };
    if (!reg.f4) reg.trabajoF4 = ''; if (!reg.f5) { reg.trabajoF5 = ''; reg.integrantes = null; }
    const lista = [...(exp.actividades || [])]; const i = lista.findIndex((a) => a.id === reg.id);
    if (i >= 0) lista[i] = reg; else lista.push(reg);
    exp.actividades = lista;
    await k.guardar(ctx, { momentos: ctx.planeacion.momentos.map((x) => (x.id === m.id ? { ...m, experiencias: m.experiencias.map((y) => (y.id === exp.id ? exp : y)) } : x)) });
    act.id = reg.id;
  }
  const mostrar = (pend) => { cont.querySelector('#pend-paso').innerHTML = k.pendientesHtml(pend); };

  function pintar() {
    if (!act.sesiones.length) regenerar();
    const idx = PASOS.findIndex((p) => p.id === paso); const p = PASOS[idx];
    cont.innerHTML = `${k.migas(ctx, { texto: 'Estructura', ruta: `#/campos/${ctx.pad.id}/estructura` }, { texto: m.nombre, ruta: baseM }, { texto: exp.nombre, ruta: volver }, { texto: 'Actividad' })}
    ${k.encabezado(ctx, { titulo: existente ? act.nombre || 'Actividad' : 'Nueva actividad', icono: 'calendario' })}
    ${k.avisoLectura(ctx)}
    <div class="con-lateral con-lateral--izq" style="margin-top:12px">
      <aside class="tarjeta tarjeta--compacta">
        <p class="subtitulo" style="margin-top:0">${icono('usuarios', 15)} ${esc(exp.nombre)}</p>
        <ol class="pasos-pad__lista">${PASOS.map((x, i) => `<li class="${x.id === paso ? 'actual' : ''} ${hechos().includes(x.id) ? 'hecho' : ''}"><a href="#" data-ir-paso="${x.id}">
          <span class="pasos-pad__num">${hechos().includes(x.id) ? icono('check', 14) : i + 1}</span><span>${esc(x.texto)}</span></a></li>`).join('')}</ol>
        <div class="pasos-pad__avance">${act.completa ? ui.chip('Actividad completa', 'verde', 'check') : ui.chip('En curso', 'lila')}</div>
      </aside>
      <section class="tarjeta formulario-cac">
        <div class="fila fila--entre"><h2 class="tarjeta__titulo" style="margin:0">${esc(p.texto)}</h2><small class="texto-3">CAC ${p.tarea}</small></div>
        <div id="paso" style="margin-top:12px">${VISTA[paso]()}</div>
        <div id="pend-paso"></div>
        <div class="acciones-pie">
          <a class="btn btn--borde" href="${volver}">Volver a la experiencia</a><span style="flex:1"></span>
          ${idx > 0 ? `<button class="btn btn--borde" id="anterior">${icono('flecha', 18, 'ico--girar')}Anterior</button>` : ''}
          <button class="btn btn--borde" id="borrador" data-editar>${icono('guardar', 18)}Guardar borrador</button>
          ${idx < PASOS.length - 1 ? `<button class="btn btn--primario" id="siguiente">Siguiente ${icono('flecha', 18)}</button>`
            : `<button class="btn btn--primario" id="guardar" data-editar>${icono('check', 18)}Guardar actividad</button>`}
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
      if (ctx.editable) { leer(); const pend = VALIDA[paso](); if (pend.length) { mostrar(pend); return; } }
      ir(PASOS[idx + 1].id);
    });
    cont.querySelector('#borrador').addEventListener('click', async () => {
      leer();
      if (!String(act.nombre).trim()) { mostrar(['Nombre de la actividad (necesario para guardar el borrador)']); return; }
      await persistir(false); ui.toast('Borrador de la actividad guardado.'); pintar();
    });
    cont.querySelector('#guardar')?.addEventListener('click', async () => {
      leer();
      const lugares = [];
      for (const s of act.sesiones) { const v = await validarLugares(s.lugares); if (!v.valido) lugares.push(`${s.etiqueta}: ${v.mensaje}`); }
      const pend = [...todos(), ...lugares];
      if (pend.length) { mostrar(pend); return; } // G_C08 → No
      await persistir(true);
      preguntar();
    });
  }

  /** G_C09 → G_C10 → G_C11 (HU-68 CA5). */
  function preguntar() {
    let decidido = false;
    const paso1 = ui.modal({ titulo: 'Actividad guardada', cuerpo: `${ui.aviso('La actividad quedó completa (T_C19).', '', 'checkCirculo')}<p><b>¿Agregar otra actividad a la experiencia?</b> <span class="mono texto-3" style="font-size:12px">G_C09</span></p>`,
      pie: '<button class="btn btn--suave" id="no-1">No</button><button class="btn btn--primario" id="si-1">Sí, otra actividad</button>', alCerrar: () => { if (!decidido) location.hash = volver; } });
    paso1.elemento.querySelector('#si-1').addEventListener('click', () => {
      decidido = true; paso1.cerrar();
      const destino = `${volver}/actividad/nueva`;
      if (location.hash === destino) render(cont, { id, m: idM, e: idE, act: 'nueva' }); else location.hash = destino;
    });
    paso1.elemento.querySelector('#no-1').addEventListener('click', () => {
      decidido = true; paso1.cerrar();
      let d2 = false;
      const paso2 = ui.modal({ titulo: '¿Otra experiencia?', cuerpo: `<p><b>¿Agregar otra experiencia al momento «${esc(m.nombre)}»?</b> <span class="mono texto-3" style="font-size:12px">G_C10</span></p>`,
        pie: '<button class="btn btn--suave" id="no-2">No</button><button class="btn btn--primario" id="si-2">Sí, otra experiencia</button>', alCerrar: () => { if (!d2) location.hash = volver; } });
      paso2.elemento.querySelector('#si-2').addEventListener('click', () => { d2 = true; paso2.cerrar(); location.hash = `${baseM}/experiencia/nueva`; });
      paso2.elemento.querySelector('#no-2').addEventListener('click', () => {
        d2 = true; paso2.cerrar();
        let d3 = false;
        const paso3 = ui.modal({ titulo: '¿Otro momento?', cuerpo: '<p><b>¿Agregar otro momento al CAC?</b> <span class="mono texto-3" style="font-size:12px">G_C11</span></p><p class="texto-3">Si responde «No», continúa con la etapa Articulación.</p>',
          pie: '<button class="btn btn--suave" id="no-3">No, ir a Articulación</button><button class="btn btn--primario" id="si-3">Sí, otro momento</button>', alCerrar: () => { if (!d3) location.hash = volver; } });
        paso3.elemento.querySelector('#si-3').addEventListener('click', () => { d3 = true; paso3.cerrar(); location.hash = `#/campos/${ctx.pad.id}/estructura?nuevo=1`; });
        paso3.elemento.querySelector('#no-3').addEventListener('click', () => { d3 = true; paso3.cerrar(); location.hash = `#/campos/${ctx.pad.id}/articulacion`; });
      });
    });
  }

  function montarPaso() {
    const raiz = cont.querySelector('#paso');
    if (paso === 'prog') {
      raiz.querySelectorAll('[name=unidad]').forEach((r) => r.addEventListener('change', () => { leer(); pintar(); }));
      raiz.querySelector('[data-k=sesionesCantidad]').addEventListener('change', () => { leer(); raiz.querySelector('#sesiones-gen').innerHTML = act.sesiones.map((s) => ui.chip(s.etiqueta, 'verde-claro')).join('') || '—'; });
    }
    if (paso === 'lugar') {
      raiz.querySelectorAll('[data-sesion]').forEach((b) => {
        b.querySelectorAll('input[type=radio]').forEach((r) => r.addEventListener('change', async (e) => {
          const sel = [...b.querySelectorAll('[data-grupo]:checked')].map((x) => ({ grupo: x.dataset.grupo, opcion: x.value }));
          const v = await validarLugares(sel); // T_C14 · G_C07
          b.querySelector('.msg-lugar').innerHTML = v.valido ? '' : ui.aviso(`${esc(v.mensaje)} (G_C07 → No).`, 'rojo', 'alerta');
          if (!v.valido) { e.target.checked = false; b.querySelector(`[name="${e.target.name}"][value=""]`).checked = true; }
        }));
      });
      raiz.querySelector('#copiar-lugar')?.addEventListener('click', () => { leer(); const base = act.sesiones[0].lugares; act.sesiones.forEach((s) => { s.lugares = structuredClone(base); }); pintar(); });
    }
    if (paso === 'recursos') {
      raiz.querySelectorAll('[name=tipo-rec]').forEach((r) => r.addEventListener('change', () => { raiz.querySelector('#campo-archivo').hidden = raiz.querySelector('[name=tipo-rec]:checked').value !== 'PROPIO'; }));
      const montarCgca = () => raiz.querySelectorAll('[data-agregar-cgca]').forEach((b) => b.addEventListener('click', () => {
        leer(); const r = cgca.datos.find((x) => x.id === b.dataset.agregarCgca);
        act.recursos.push({ id: `r-${Date.now().toString(36)}`, tipo: 'CGCA', ref: r.id, nombre: r.titulo, autor: r.autor, proveedor: r.nombreProveedor, url: r.url, instruccion: '' });
        ui.toast('Recurso agregado: registre su instrucción de uso.', 'aviso'); pintar();
      }));
      raiz.querySelector('#cgca-buscar').addEventListener('click', async () => {
        leer(); raiz.querySelector('#cgca-res').innerHTML = ui.spinner('Consultando CGCA…');
        try { cgca = await consultarRecursosCgca({ texto: raiz.querySelector('#cgca-texto').value, campo: raiz.querySelector('#cgca-campo').value }); } catch (err) { cgca = { error: err.message }; }
        raiz.querySelector('#cgca-res').innerHTML = cgcaHtml(); montarCgca();
      });
      montarCgca();
      raiz.querySelector('#rec-agregar').addEventListener('click', () => {
        const f = raiz.querySelector('#f-rec'); const tipo = raiz.querySelector('[name=tipo-rec]:checked').value;
        const pend = ui.validarFormulario(f); const archivo = f.querySelector('[name=archivo]').files[0];
        if (tipo === 'PROPIO' && (!archivo || !EXT_OK.test(archivo.name))) { ui.toast('Adjunte un archivo PDF o ZIP.', 'error'); return; }
        if (pend.length) return;
        leer();
        act.recursos.push({ id: `r-${Date.now().toString(36)}`, tipo, nombre: f.nombre.value.trim(), instruccion: f.instruccion.value.trim(), apa: f.apa.value.trim(), ...(tipo === 'PROPIO' ? { archivo: { nombre: archivo.name, tamano: archivo.size } } : {}) });
        pintar();
      });
      raiz.querySelectorAll('[data-quitar-rec]').forEach((b) => b.addEventListener('click', () => { leer(); act.recursos.splice(Number(b.dataset.quitarRec), 1); pintar(); }));
    }
    if (paso === 'software') raiz.querySelector('[data-sw="sw-5"]')?.addEventListener('change', (e) => { raiz.querySelector('#sw-otro').hidden = !e.target.checked; });
    if (paso === 'fases') raiz.querySelectorAll('[data-f]').forEach((x) => x.addEventListener('change', () => { leer(); pintar(); }));
    if (paso === 'instrumentos') {
      raiz.querySelector('#ins-agregar').addEventListener('click', () => {
        const v = raiz.querySelector('#ins-sel').value; if (!v) return;
        leer(); act.instrumentos.push({ id: `i-${Date.now().toString(36)}`, instrumento: v, instruccion: '', adjuntos: [] }); pintar();
      });
      raiz.querySelectorAll('[data-quitar-ins]').forEach((b) => b.addEventListener('click', () => { leer(); act.instrumentos.splice(Number(b.dataset.quitarIns), 1); pintar(); }));
      raiz.querySelectorAll('[data-adj]').forEach((inp) => inp.addEventListener('change', () => {
        leer(); const ins = act.instrumentos[inp.dataset.adj];
        ins.adjuntos = [...(ins.adjuntos || []), ...[...inp.files].map((f) => ({ nombre: f.name, tamano: f.size }))]; pintar();
      }));
      raiz.querySelectorAll('[data-quitar-adj]').forEach((b) => b.addEventListener('click', () => {
        leer(); const [i, j] = b.dataset.quitarAdj.split(':').map(Number); act.instrumentos[i].adjuntos.splice(j, 1); pintar();
      }));
    }
  }
  pintar();
}
