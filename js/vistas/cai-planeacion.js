/**
 * Planeación del CAI: tablero, «Este es tu CAI» (HU-50), «Estructura» con momentos (HU-51 a HU-56),
 * «Acciones» y finalización (HU-57).
 * BPMN CAI_CMA30 fase C: T_C01 a T_C03, T_C21, G_C16, T_C22 a T_C26, T_D01.
 * Fuentes: E2 RF-CAIG-001 a 029 (p. 30–36); RF-CAIR-001 a 029 (p. 38–44); E1 RF-CAIG-001; E7 50:51–1:10:09.
 */
import * as repo from '../datos/repositorio.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { perfilActivo } from '../nucleo/sesion.js';
import { bitacora, cambiarEstado, estado as estadoCatalogo } from '../flujo/maquina-estados.js';
import * as cai from '../servicios/cai.js';
import * as k from './cai-comun.js';

const TRAMOS = [
  { id: 'planeacion', es: 'Planeación', en: 'Planning', estados: ['EN_EDICION', 'OBSERVADO'] },
  { id: 'revision', es: 'En revisión', en: 'In review', estados: ['EN_REVISION', 'EN_REVISION_OBS'] },
  { id: 'aprobado', es: 'Aprobado', en: 'Approved', estados: ['APROBADO', 'APROBADO_VIRTUALIZADO'] },
];
const ETAPAS = [
  { id: 'Este es tu CAI', es: 'Este es tu CAI', en: 'This is your CAI', ruta: 'general', ic: 'campo' },
  { id: 'Estructura', es: 'Estructura', en: 'Structure', ruta: 'estructura', ic: 'capas' },
  { id: 'Acciones', es: 'Acciones', en: 'Actions', ruta: 'acciones', ic: 'planta' },
];
export const nombreMomento = (ctx, m) => (m.tipo === 'DIAGNOSTICO' ? ctx.t('Diagnóstico', 'Diagnostic') : m.tipo === 'NIVELATORIO' ? ctx.t('Nivelatorio', 'Levelling') : m.nombre || ctx.t('Momento sin nombre', 'Unnamed moment'));

/* ======================= Tablero ======================= */
export async function tablero(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad, planeacion: p, comp, t } = ctx;
  const bit = await bitacora(pad.id);
  const actualizacion = [bit.length ? bit[bit.length - 1].fecha : null, p.fechaActualizacion, pad.fechaActualizacion].filter(Boolean).sort().pop();
  const iTramo = pad.estado === 'APROBADO_VIRTUALIZADO' ? TRAMOS.length : Math.max(0, TRAMOS.findIndex((x) => x.estados.includes(pad.estado)));
  const est = estadoCatalogo(pad.estado);
  const aps = cai.apartados(p, pad);
  const pendClaves = new Set(comp.pendientes.map((a) => a.clave));
  const proxima = comp.pendientes[0];
  const fila = (a) => {
    const nObs = k.obsPendientes(ctx, [a.clave]).length;
    const nombre = `${icono(a.momento ? 'diana' : a.clave === 'acciones' ? 'planta' : a.clave === 'informacion' ? 'birrete' : 'documento', 18)}<span>${esc(a.momento ? nombreMomento(ctx, a.momento) : a.nombre)}${a.obligatorio ? '' : ` <small class="texto-3">(${t('consulta', 'view')})</small>`}</span>`;
    return `<li><a href="#/campos/${esc(pad.id)}/${esc(a.ruta)}">${nombre}${nObs ? `<span class="estructura__obs" title="${nObs} observación(es) sin atender">${icono('alerta', 16)}</span>` : ''}</a>
      ${!a.obligatorio || !pendClaves.has(a.clave) ? `<span class="estructura__ok" title="${t('Completo', 'Complete')}">${icono('checkCirculo', 20)}</span>` : `<span class="estructura__pend" title="${t('Obligatorio pendiente', 'Required, pending')}"></span>`}</li>`;
  };
  const etapaEstado = (e) => { const ob = aps.filter((a) => a.etapa === e.id && a.obligatorio); const ok = ob.filter((a) => !pendClaves.has(a.clave)).length; return { ok, total: ob.length }; };

  cont.innerHTML = `${k.migas(ctx)}${k.encabezado(ctx, { conEstado: false })}
  <div class="tablero">
    <aside class="pila tablero__lado">
      <section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo">${t('Ruta del campo', 'Field route')}</h3>
        <ol class="ruta">${TRAMOS.map((x, i) => `<li class="ruta__paso ruta__paso--${i < iTramo ? 'hecho' : i === iTramo ? 'actual' : 'pendiente'}">
          <span class="ruta__punto">${i < iTramo ? icono('check', 14) : ''}</span>
          <div><div class="fila fila--entre"><b>${t(x.es, x.en)}</b>${ui.chip(i < iTramo ? t('Completado', 'Done') : i === iTramo ? t('En curso', 'In progress') : t('Pendiente', 'Pending'), i < iTramo ? 'verde' : i === iTramo ? 'lila' : 'gris')}</div>
          <p class="subtitulo">${i === iTramo ? `${t('Estado actual', 'Current status')}: ${esc(est?.nombre)}` : x.estados.map((s) => estadoCatalogo(s)?.nombre).join(', ')}${x.id === 'aprobado' ? ` ${ui.marca('INFORMACION_FALTANTE', 'Estado de aprobación del CAI por definir (F-Q-19)')}` : ''}</p>
          ${x.id === 'planeacion' ? `<div class="fila" style="gap:8px">${ui.barra(i < iTramo ? 100 : comp.pct)}<b class="texto-verde">${i < iTramo ? 100 : comp.pct}%</b></div>` : ''}</div></li>`).join('')}</ol>
      </section>
      <section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo">${t('Estructura del CAI', 'CAI structure')} ${ui.marca('PROPUESTA_TECNICA', 'Apartados obligatorios derivados de HU-50 a HU-57 (D-11)')}</h3>
        ${ETAPAS.map((e) => `<p class="estructura__grupo">${esc(t(e.es, e.en))}</p><ul class="estructura">${aps.filter((a) => a.etapa === e.id).map(fila).join('')}</ul>`).join('')}
      </section>
    </aside>
    <div class="pila" style="min-width:0">
      <section class="tarjeta tablero__resumen">
        <div class="kpi"><span class="enc-campo__icono" style="width:52px;height:52px">${icono('checkCirculo', 26)}</span>
          <div style="flex:1"><p class="kpi__titulo">${t('Completitud de la planeación', 'Planning completeness')}</p><div class="kpi__valor" data-completitud>${comp.pct}%</div>
          <p class="subtitulo">${comp.completos} ${t('de', 'of')} ${comp.total} ${t('apartados obligatorios', 'required sections')}</p>${ui.barra(comp.pct)}</div></div>
        <div class="kpi"><span class="enc-campo__icono" style="width:52px;height:52px">${icono('capas', 26)}</span>
          <div><p class="kpi__titulo">${t('Momentos', 'Moments')}</p><div class="kpi__valor">${p.momentos.length}</div>
          <p class="subtitulo">${p.momentos.reduce((n, m) => n + (m.actividades || []).length, 0)} ${t('actividades', 'activities')}</p></div></div>
        <div class="tablero__estado"><span>${icono('insignia', 34)}</span><div><small>${t('Estado del campo', 'Field status')}</small><b>${esc(est?.nombre || pad.estado)}</b>
          <small>${t('Última actualización', 'Last update')}: ${fmtFecha(actualizacion)}</small></div></div>
      </section>
      <section class="tarjeta">
        <h3 class="tarjeta__titulo" style="margin:0">${t('Etapas de la planeación', 'Planning stages')} ${ui.marca('DOCUMENTADO', 'HU-50 CA4: «Este es tu CAI», «Estructura» y «Acciones»')}</h3>
        <div class="rejilla rejilla--3" style="margin-top:12px">${ETAPAS.map((e, i) => { const s = etapaEstado(e); return `<article class="etapa">
          <div class="fila" style="gap:10px"><span class="etapa__num">${i + 1}</span><b>${esc(t(e.es, e.en))}</b></div>
          <div class="fila fila--entre etapa__pie">${ui.chip(s.ok === s.total ? t('Completa', 'Complete') : `${s.ok} ${t('de', 'of')} ${s.total}`, s.ok === s.total ? 'verde' : 'ambar')}
          <a href="#/campos/${esc(pad.id)}/${e.ruta}">${t('Abrir', 'Open')} ${icono('chevronDerecha', 14)}</a></div></article>`; }).join('')}</div>
      </section>
      ${k.pestanas(ctx, '')}
      <section class="tarjeta tarjeta--compacta">
        <div class="indicador indicador--accion">${icono('checkCirculo', 22)}<div><b>${t('Próxima acción', 'Next action')}</b><small>${!ctx.editable ? esc(ctx.motivo) : proxima ? `${esc(proxima.nombre)}: ${esc(proxima.detalle[0])}` : t('Planeación completa: finalícela para enviarla a revisión', 'Planning complete: submit it for review')}</small></div>
          <div class="fila" style="gap:6px;justify-content:flex-end">
          ${ctx.editable && proxima ? `<a class="btn btn--suave btn--sm" href="#/campos/${esc(pad.id)}/${esc(proxima.ruta)}">${t('Realizar ahora', 'Do it now')} ${icono('chevronDerecha', 14)}</a>` : ''}
          ${ctx.editable ? `<button class="btn btn--primario btn--sm" data-finalizar>${icono('enviar', 14)}${t('Finalizar planeación', 'Submit planning')}</button>` : ''}</div></div>
      </section>
    </div>
  </div>`;
  k.montarNavegacion(cont, ctx);
  cont.querySelector('[data-finalizar]')?.addEventListener('click', () => finalizar(ctx, () => tablero(cont, { id })));
}

/* ======================= HU-50 Este es tu CAI ======================= */
export async function general(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad, planeacion: p, t } = ctx;
  const verbos = await repo.listar('verbos');
  const comps = await repo.listar('competenciasCai');
  const ruta = pad.tipoCAI === 'RUTA';
  const iaJust = ctx.regla('ia-activa');
  const dato = (dt, dd) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`;
  // CA1: Genérico: denominación, código, programa o área, facultad, estado, créditos. Ruta: denominación, estado, créditos, código y área.
  const info = ruta
    ? [dato(t('Denominación', 'Name'), esc(pad.campo)), dato(t('Estado', 'Status'), ui.chipEstado(pad.estado)), dato(t('Créditos', 'Credits'), esc(pad.creditos ?? '—')),
      dato(t('Código', 'Code'), `<span class="mono">${esc(pad.codigo)}</span>`), dato(t('Área', 'Area'), `${esc(k.areaTexto(ctx))}${pad.programa === cai.TRANSVERSAL ? ` ${ui.marca('REQUIERE_VALIDACION', 'F-Q-23')}` : ''}`)]
    : [dato(t('Denominación', 'Name'), esc(pad.campo)), dato(t('Código', 'Code'), `<span class="mono">${esc(pad.codigo)}</span>`), dato(t('Programa o área', 'Programme or area'), esc(k.areaTexto(ctx))),
      dato(t('Facultad', 'Faculty'), `${esc(ctx.facultad?.nombre || t('No aplica (CAI Genérico)', 'Not applicable (Generic CAI)'))}`), dato(t('Estado', 'Status'), ui.chipEstado(pad.estado)), dato(t('Créditos', 'Credits'), esc(pad.creditos ?? '—'))];
  const compsCai = (pad.competencias || []).map((c) => `${esc(comps.find((x) => x.id === c.competencia)?.nombre || c.competencia)} · ${t('nivel', 'level')} ${esc(c.nivel)}`);

  cont.innerHTML = `${k.migas(ctx, t('Este es tu CAI', 'This is your CAI'))}
  ${k.encabezado(ctx, { titulo: t('Este es tu CAI', 'This is your CAI'), icono: 'campo' })}
  ${k.pestanas(ctx, 'general')}
  <div class="pila" style="margin-top:16px">
    ${k.avisoLectura(ctx)}
    <section class="tarjeta">
      <h2 class="tarjeta__titulo">${icono('birrete', 22)}${t('Información general del CAI', 'CAI general information')} <span class="mono texto-3" style="font-size:12px">T_C01</span> ${ui.marca('DOCUMENTADO', ruta ? 'E2 RF-CAIR-001 (p. 38)' : 'E2 RF-CAIG-001 (p. 30)')}</h2>
      <dl class="resumen">${info.join('')}
        ${dato(t('Responsable', 'Responsible'), esc(ruta ? `${(await import('../nucleo/sesion.js')).persona(pad.responsable)?.nombreCompleto || '—'} · ${pad.correoResponsable || ''}` : `${ctx.oficina?.nombre || '—'} · ${pad.correoArea || ''}`))}
        ${dato(t('Competencias o capacidades', 'Competences or capacities'), compsCai.length ? compsCai.join('<br>') : t('No requiere', 'Not required'))}</dl>
    </section>
    <form id="f-general" class="pila" novalidate>
      <section class="tarjeta">
        <h2 class="tarjeta__titulo">${icono('documento', 22)}${t('Justificación', 'Rationale')} <span class="mono texto-3" style="font-size:12px">T_C02</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-002; RF-CAIR-002')}</h2>
        <div class="campo"><label for="just">${t('Justificación del CAI', 'CAI rationale')}<span class="obligatorio"></span></label>
          <textarea class="control" id="just" rows="7" data-obligatorio data-max="${cai.MAX_TEXTO}" data-editar>${esc(p.justificacion)}</textarea></div>
        ${iaJust ? `<div class="fila" style="gap:10px"><button type="button" class="btn btn--lila btn--sm" id="ia-just" data-editar>${icono('chispa', 16)}${t('Generar con IA', 'Generate with AI')}</button>
          <span class="texto-3" style="font-size:12.5px">${t('Texto de prueba revisable; nunca se guarda sin su confirmación.', 'Editable test text; never saved without confirmation.')} ${ui.marca('REQUIERE_VALIDACION', 'IA opcional por configuración (Q-7.1-05)')}</span></div>` : ''}
      </section>
      <section class="tarjeta">
        <h2 class="tarjeta__titulo">${icono('diana', 22)}${t('REA general', 'General expected learning outcome')} <span class="mono texto-3" style="font-size:12px">T_C03</span> ${ui.marca('DOCUMENTADO', ruta ? 'E2 RF-CAIR-003: en la Ruta se muestra como apartado propio' : 'E2 RF-CAIG-003')}</h2>
        <div class="rejilla" style="grid-template-columns:minmax(160px,220px) 1fr">
          <div class="campo"><label for="g-verbo">${t('Verbo', 'Verb')}<span class="obligatorio"></span></label><select class="control" id="g-verbo" data-obligatorio data-editar><option value="">${t('Seleccione…', 'Select…')}</option>${verbos.map((v) => `<option ${p.reaGeneral?.verbo === v.verbo ? 'selected' : ''}>${esc(v.verbo)}</option>`).join('')}</select></div>
          <div class="campo"><label for="g-desc">${t('Descripción', 'Description')}<span class="obligatorio"></span></label><textarea class="control" id="g-desc" rows="3" data-obligatorio data-max="${cai.MAX_TEXTO}" data-editar>${esc(p.reaGeneral?.descripcion)}</textarea></div>
        </div>
      </section>
    </form>
    <div class="acciones-pie" style="margin-top:0">
      <a class="btn btn--borde" href="#/campos/${esc(pad.id)}">${icono('flecha', 18, 'ico--girar')}${t('Tablero', 'Dashboard')}</a><span style="flex:1"></span>
      <button class="btn btn--primario" id="guardar" data-editar>${icono('guardar', 18)}${t('Guardar', 'Save')}</button>
      <a class="btn btn--suave" href="#/campos/${esc(pad.id)}/estructura">${t('Ir a Estructura', 'Go to Structure')} ${icono('flecha', 18)}</a>
    </div>
  </div>`;
  k.montarNavegacion(cont, ctx);
  ui.montarContadores(cont);
  k.bloquear(cont, ctx);
  cont.querySelector('#ia-just')?.addEventListener('click', () => {
    const ta = cont.querySelector('#just');
    ta.value = t(`[Texto de prueba generado por el asistente simulado] El CAI «${pad.campo}» se justifica por su aporte a la formación transversal de los estudiantes. Revise y ajuste este texto antes de guardar.`,
      `[Test text generated by the simulated assistant] The CAI «${pad.campo}» is justified by its contribution to students' cross-cutting education. Review and edit before saving.`);
    ta.dispatchEvent(new Event('input'));
  });
  cont.querySelector('#guardar').addEventListener('click', async () => {
    const pend = ui.validarFormulario(cont.querySelector('#f-general'));
    if (pend.some((x) => x.includes('admite hasta'))) { ui.toast(pend.find((x) => x.includes('admite hasta')), 'error'); return; }
    await k.guardar(ctx, { justificacion: cont.querySelector('#just').value.trim(), reaGeneral: { verbo: cont.querySelector('#g-verbo').value, descripcion: cont.querySelector('#g-desc').value.trim() } });
    ui.toast(pend.length ? t(`Guardado con ${pend.length} pendiente(s).`, `Saved with ${pend.length} pending item(s).`) : t('«Este es tu CAI» está completo.', '«This is your CAI» is complete.'), pend.length ? 'aviso' : 'ok');
    if (!pend.length) general(cont, { id });
  });
}

/* ======================= Estructura: momentos (HU-51 a HU-56) ======================= */
export async function estructura(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad, planeacion: p, t } = ctx;
  const dur = ctx.regla('duraciones-cai') || {};
  const tarjeta = (m) => {
    const pend = cai.pendientesMomento(m, pad);
    const nObs = k.obsPendientes(ctx, [`momento:${m.id}`]).length;
    const tipo = { DIAGNOSTICO: t('Prueba de conocimientos sin actividades', 'Knowledge test without activities'), NIVELATORIO: t('Curso autogestionable', 'Self-paced course'), ADICIONAL: pad.tipoCAI === 'RUTA' ? t('Materia del pensum', 'Curriculum subject') : t('Momento adicional', 'Additional moment') }[m.tipo];
    return `<article class="tarjeta tarjeta--compacta momento-tarjeta">
      <div class="fila fila--entre" style="gap:8px;align-items:flex-start">
        <div><div class="fila" style="gap:8px"><span class="etapa__num">${m.orden}</span><h3 style="margin:0;font-size:17px">${esc(nombreMomento(ctx, m))}</h3>
          ${cai.esFijo(m) ? ui.chip(t('Fijo', 'Fixed'), 'gris', 'candado') : ''}${nObs ? ui.chip(`${nObs} obs.`, 'ambar', 'alerta') : ''}</div>
          <p class="subtitulo" style="margin:4px 0 0">${esc(tipo)}${m.codigo ? ` · <span class="mono">${esc(m.codigo)}</span>` : ''}${m.horas ? ` · ${esc(m.horas)} h` : ''}${m.creditos ? ` · ${esc(m.creditos)} ${t('créditos', 'credits')}` : ''}</p></div>
        ${pend.length ? ui.chip(`${pend.length} ${t('pendiente(s)', 'pending')}`, 'ambar') : ui.chip(t('Completo', 'Complete'), 'verde', 'check')}
      </div>
      <div class="fila" style="gap:6px;margin-top:8px;flex-wrap:wrap">
        ${cai.tieneActividades(m) ? `${ui.chipDato(t('Modalidad', 'Mode'), m.modalidadActividad ? t(cai.MODALIDADES[m.modalidadActividad].es, cai.MODALIDADES[m.modalidadActividad].en) : t('sin seleccionar', 'not selected'))}
          ${ui.chipDato(t('Actividades', 'Activities'), (m.actividades || []).length)}` : ui.chipDato(t('Instrumentos', 'Instruments'), (m.instrumentos || []).length)}
      </div>
      <div class="fila" style="gap:6px;margin-top:10px;justify-content:flex-end">
        <a class="btn btn--suave btn--sm" href="#/campos/${esc(pad.id)}/documento?momento=${esc(m.id)}">${icono('documento', 15)}PDF</a>
        ${m.tipo === 'ADICIONAL' ? `<button class="btn btn--borde btn--sm btn--peligro-texto" data-eliminar="${esc(m.id)}" data-editar>${icono('papelera', 15)}${t('Eliminar', 'Delete')}</button>` : ''}
        <a class="btn btn--primario btn--sm" href="#/campos/${esc(pad.id)}/momento/${esc(m.id)}">${icono(ctx.editable ? 'lapiz' : 'lupa', 15)}${ctx.editable ? t('Configurar', 'Configure') : t('Ver', 'View')}</a>
      </div></article>`;
  };
  cont.innerHTML = `${k.migas(ctx, t('Estructura', 'Structure'))}
  ${k.encabezado(ctx, { titulo: t('Estructura del CAI', 'CAI structure'), icono: 'capas' })}
  ${k.pestanas(ctx, 'estructura')}
  <div class="con-lateral" style="margin-top:16px">
    <div class="pila" style="min-width:0">
      ${k.avisoLectura(ctx)}
      <div class="fila fila--entre"><div><h2 class="titulo-seccion" style="margin:0;font-size:20px">${t('Momentos del CAI', 'CAI moments')} ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-004 a 008; RF-CAIR-004 a 008')}</h2>
        <p class="subtitulo">${t('Diagnóstico y Nivelatorio son fijos y no se eliminan. Los momentos adicionales se agregan, editan y eliminan según estado y permisos.', 'Diagnostic and Levelling are fixed. Additional moments can be added, edited and deleted.')}
        ${pad.tipoCAI === 'RUTA' ? t('En la Ruta, los momentos 3 en adelante corresponden a las demás materias del pensum (E7 59:52).', 'In the Learning Path, moments 3+ match the other curriculum subjects (E7 59:52).') : ''}</p></div>
        <button class="btn btn--primario" id="agregar" data-editar>${icono('mas', 18)}${t('Agregar momento', 'Add moment')}</button></div>
      <div class="rejilla rejilla--2">${p.momentos.map(tarjeta).join('')}</div>
    </div>
    <div class="pila">
      <section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo" style="font-size:16px">${icono('reloj', 20)}${t('Duraciones de referencia', 'Reference durations')}</h3>
        <ul class="pend-mini" style="font-size:13px">
          <li>${t('Nivelatorio', 'Levelling')}: ${esc(dur.nivelatorioHoras)} h (${esc(dur.nivelatorioLenguaHoras)} h ${t('en lengua extranjera', 'in a foreign language')})</li>
          <li>${t('Momentos', 'Moments')}: ${esc(dur.momentoHoras)} h</li>
          <li>${t('Actividades', 'Activities')}: ${pad.tipoCAI === 'RUTA' ? `${esc(dur.semanasRuta)} ${t('semanas (Ruta)', 'weeks (Path)')}` : `${esc(dur.semanasGenerico)} ${t('semanas (Genérico)', 'weeks (Generic)')}`}</li></ul>
        <p class="subtitulo">${t('Ayuda, no validación', 'Guidance, not validation')} ${ui.marca('REQUIERE_VALIDACION', 'Duraciones mencionadas en reunión (E7); F-Q-21')}</p>
      </section>
      ${ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: 'CAI_CMA30 · fase C (estructura)', tareas: [
        { id: 'T_C04', nombre: 'Configurar Diagnóstico' }, { id: 'T_C05', nombre: 'Competencias del Diagnóstico' }, { id: 'T_C06', nombre: 'Configurar Nivelatorio' },
        { id: 'T_C07', nombre: 'Modalidad de actividad del momento' }, { id: 'T_C10', nombre: 'Crear actividades' }, { id: 'G_C16', nombre: '¿Agregar un momento adicional?' }, { id: 'T_C21', nombre: 'Crear momento adicional' }],
        hechas: [...(cai.pendientesMomento(p.momentos[0], pad).length ? [] : ['T_C04', 'T_C05']), ...(cai.pendientesMomento(p.momentos[1], pad).length ? [] : ['T_C06', 'T_C07', 'T_C10']), ...(p.momentos.length > 2 ? ['G_C16', 'T_C21'] : [])] })}
    </div>
  </div>`;
  k.montarNavegacion(cont, ctx);
  k.bloquear(cont, ctx);
  cont.querySelector('#agregar').addEventListener('click', () => modalMomento(ctx, (m) => { location.hash = `#/campos/${pad.id}/momento/${m.id}`; }));
  cont.querySelectorAll('[data-eliminar]').forEach((b) => b.addEventListener('click', () => {
    const m = p.momentos.find((x) => x.id === b.dataset.eliminar);
    const md = ui.modal({ titulo: t('Eliminar momento', 'Delete moment'), cuerpo: `<p>${t('Se eliminará el momento', 'The moment will be deleted:')} <b>${esc(m.nombre)}</b> ${t('con sus', 'with its')} ${(m.actividades || []).length} ${t('actividades', 'activities')}.</p>`,
      pie: `<button class="btn btn--suave" data-cerrar>${t('Cancelar', 'Cancel')}</button><button class="btn btn--peligro" id="ok-el">${t('Eliminar', 'Delete')}</button>` });
    md.elemento.querySelector('#ok-el').addEventListener('click', async () => {
      const resto = p.momentos.filter((x) => x.id !== m.id).map((x, i) => ({ ...x, orden: i + 1 }));
      await k.guardar(ctx, { momentos: resto }); md.cerrar(); ui.toast(t('Momento eliminado.', 'Moment deleted.')); estructura(cont, { id });
    });
  }));
}

/** HU-56 CA3: «Agregar momento» pide nombre, código, horas, créditos, prerrequisitos, justificación, REA y fases de la MCA (estas se describen en el momento). */
export function modalMomento(ctx, alCrear) {
  const { t } = ctx;
  const m = ui.modal({ titulo: t('Agregar momento', 'Add moment'), ancho: true, cuerpo: `<form id="f-mom" class="rejilla rejilla--2" novalidate>
      <div class="campo"><label>${t('Nombre del momento', 'Moment name')}<span class="obligatorio"></span></label><input class="control" name="nombre" data-obligatorio></div>
      <div class="campo"><label>${t('Código', 'Code')}<span class="obligatorio"></span></label><input class="control" name="codigo" data-obligatorio></div>
      <div class="campo"><label>${t('Horas de dedicación', 'Dedication hours')}<span class="obligatorio"></span></label><input class="control" type="number" min="1" name="horas" data-obligatorio value="${esc(ctx.regla('duraciones-cai')?.momentoHoras || '')}"><small class="campo__ayuda">${t('Referencia 96 h (F-Q-21), no es validación.', 'Reference 96 h (F-Q-21), not a validation.')}</small></div>
      <div class="campo"><label>${t('Créditos', 'Credits')}<span class="obligatorio"></span></label><input class="control" type="number" min="1" name="creditos" data-obligatorio></div>
      <div class="campo" style="grid-column:1/-1"><label>${t('Prerrequisitos', 'Prerequisites')}<span class="obligatorio"></span></label><div id="m-pre"></div></div>
      <div class="campo" style="grid-column:1/-1"><label>${t('Justificación', 'Rationale')}<span class="obligatorio"></span></label><textarea class="control" name="justificacion" rows="3" data-obligatorio data-max="${cai.MAX_TEXTO}"></textarea></div>
      <div class="campo" style="grid-column:1/-1"><label>REA<span class="obligatorio"></span></label><textarea class="control" name="rea" rows="3" data-obligatorio data-max="${cai.MAX_TEXTO}"></textarea></div>
      <p class="subtitulo" style="grid-column:1/-1">${t('Las nueve fases de la MCA, la modalidad y las actividades se diligencian al configurar el momento.', 'MCA phases, mode and activities are filled in when configuring the moment.')} ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-023; RF-CAIR-022; T_C21')}</p>
    </form><div id="pend-mom"></div>`,
  pie: `<button class="btn btn--suave" data-cerrar>${t('Cancelar', 'Cancel')}</button><button class="btn btn--primario" id="ok-mom">${icono('mas', 18)}${t('Crear momento', 'Create moment')}</button>` });
  const chips = ui.montarEntradaChips(m.elemento.querySelector('#m-pre'), { placeholder: t('Escriba un prerrequisito y pulse Enter', 'Type a prerequisite and press Enter') });
  ui.montarContadores(m.elemento);
  m.elemento.querySelector('#ok-mom').addEventListener('click', async () => {
    const form = m.elemento.querySelector('#f-mom');
    const pend = ui.validarFormulario(form);
    if (!chips.valores().length) pend.push(t('Prerrequisitos', 'Prerequisites'));
    if (pend.length) { m.elemento.querySelector('#pend-mom').innerHTML = ui.aviso(pend.map(esc).join('<br>'), 'rojo', 'alerta'); return; }
    const d = Object.fromEntries(new FormData(form));
    const nuevo = { ...cai.momentoAdicional(ctx.planeacion.momentos.length + 1), nombre: d.nombre.trim(), codigo: d.codigo.trim(), horas: Number(d.horas), creditos: Number(d.creditos),
      prerrequisitos: chips.valores(), justificacion: d.justificacion.trim(), rea: d.rea.trim() };
    await k.guardarMomento(ctx, nuevo);
    m.cerrar(); ui.toast(t('Momento creado. Complete fases, modalidad y actividades.', 'Moment created. Complete phases, mode and activities.'));
    alCrear?.(nuevo);
  });
}

/* ======================= HU-57 Acciones ======================= */
export async function acciones(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad, t } = ctx;
  const [postulados, mejoras] = await Promise.all([repo.listar('postulados'), repo.listar('mejoras')]);
  const a = ctx.planeacion.accionesFormativas;
  const generico = pad.tipoCAI === 'GENERICO';
  const min = cai.minMejoras(pad);
  cont.innerHTML = `${k.migas(ctx, t('Acciones', 'Actions'))}
  ${k.encabezado(ctx, { titulo: t('Acciones del CAI', 'CAI actions'), icono: 'planta' })}
  ${k.pestanas(ctx, 'acciones')}
  <div class="con-lateral" style="margin-top:16px">
    <div class="pila" style="min-width:0">
      ${k.avisoLectura(ctx)}
      <form id="f-acc" class="pila" novalidate>
        <section class="tarjeta">
          <h2 class="tarjeta__titulo">${icono('usuario', 22)}${t('Postulados de Persona Transhumana', 'Transhuman Person postulates')} <span class="mono texto-3" style="font-size:12px">T_C22</span> ${ui.marca('DOCUMENTADO', generico ? 'E2 RF-CAIG-025' : 'E2 RF-CAIR-024')}</h2>
          <div class="campo"><label for="postulado">${t('Postulado', 'Postulate')}<span class="obligatorio"></span> ${ui.marca('INFORMACION_FALTANTE', 'Catálogo de postulados con valores de prueba (Q-4.2-05)')}</label>
            <select class="control" id="postulado" data-editar><option value="">${t('Seleccione…', 'Select…')}</option>${postulados.map((x) => `<option value="${esc(x.id)}" ${a.postulado === x.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></div>
        </section>
        <section class="tarjeta">
          <div class="fila fila--entre"><h2 class="tarjeta__titulo" style="margin:0">${icono('chispa', 22)}${t('Mejoras del aprendizaje', 'Learning improvements')}
            ${generico ? ui.marca('DOCUMENTADO', 'E2 RF-CAIG-026: mínimo dos mejoras') : ui.marca('REQUIERE_VALIDACION', 'E2 RF-CAIR-025: selección obligatoria sin mínimo explícito (F-Q-22)')}</h2><span id="cuenta"></span></div>
          <p class="subtitulo">${generico ? t(`Seleccione como mínimo ${min} mejoras.`, `Select at least ${min} improvements.`) : t('Seleccione las mejoras que aplican (obligatorio, sin mínimo documentado).', 'Select the applicable improvements (required, no documented minimum).')}</p>
          <ul class="lista-checks">${mejoras.map((x) => `<li><label class="check"><input type="checkbox" name="mejora" value="${esc(x.id)}" data-editar ${a.mejoras.includes(x.id) ? 'checked' : ''}><span>${esc(x.nombre)}</span></label></li>`).join('')}</ul>
        </section>
        <section class="tarjeta">
          <h2 class="tarjeta__titulo">${icono('sincronizar', 22)}${t('Transformaciones', 'Transformations')} <span class="mono texto-3" style="font-size:12px">G_C17 · T_C23</span>
            ${generico ? ui.marca('DOCUMENTADO', 'E2 RF-CAIG-027: opción Sí/No') : ui.marca('REQUIERE_VALIDACION', 'E2 RF-CAIR-026: transformación con tipo y descripción (F-Q-22)')}</h2>
          ${generico ? `<fieldset class="campo" style="border:0;padding:0;margin:0"><legend>${t('¿Se registran transformaciones?', 'Are transformations recorded?')}<span class="obligatorio"></span></legend>
            <div class="fila" style="gap:18px"><label class="check"><input type="radio" name="transforma" value="si" data-editar ${a.generaTransformacion === true ? 'checked' : ''}><span>${t('Sí', 'Yes')}</span></label>
            <label class="check"><input type="radio" name="transforma" value="no" data-editar ${a.generaTransformacion === false ? 'checked' : ''}><span>No</span></label></div></fieldset>` : ''}
          <div id="bloque-tr" class="pila" style="margin-top:12px" ${!generico || a.generaTransformacion === true ? '' : 'hidden'}>
            <fieldset class="campo" style="border:0;padding:0;margin:0"><legend>${t('Tipo de transformación', 'Transformation type')}<span class="obligatorio"></span></legend>
              <div class="fila" style="gap:18px"><label class="check"><input type="radio" name="tipo" value="INDIVIDUAL" data-editar ${a.tipoTransformacion === 'INDIVIDUAL' ? 'checked' : ''}><span>Individual</span></label>
              <label class="check"><input type="radio" name="tipo" value="COLECTIVA" data-editar ${a.tipoTransformacion === 'COLECTIVA' ? 'checked' : ''}><span>${t('Colectiva', 'Collective')}</span></label></div></fieldset>
            <div class="campo" style="margin:0"><label for="desc-tr">${t('Descripción de la transformación', 'Transformation description')}<span class="obligatorio"></span></label>
              <textarea class="control" id="desc-tr" rows="4" data-max="${cai.MAX_TEXTO}" data-editar>${esc(a.descripcionTransformacion)}</textarea></div>
          </div>
        </section>
      </form>
      <div id="pend-acc"></div>
      <div class="acciones-pie" style="margin-top:0">
        <a class="btn btn--borde" href="#/campos/${esc(pad.id)}/estructura">${icono('flecha', 18, 'ico--girar')}${t('Estructura', 'Structure')}</a><span style="flex:1"></span>
        <button class="btn btn--borde" id="guardar" data-editar>${icono('guardar', 18)}${t('Guardar acciones', 'Save actions')}</button>
        <button class="btn btn--primario" id="finalizar" data-editar>${icono('enviar', 18)}${t('Finalizar planeación', 'Submit planning')}</button>
      </div>
    </div>
    <div class="pila">
      <section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo" style="font-size:16px">${icono('checkCirculo', 20)}${t('Completitud', 'Completeness')}</h3>
        <div class="kpi"><div class="kpi__valor">${ctx.comp.pct}%</div><p class="subtitulo" style="margin:0">${ctx.comp.completos} ${t('de', 'of')} ${ctx.comp.total}</p></div>${ui.barra(ctx.comp.pct)}
        ${ctx.comp.pendientes.length ? `<ul class="pend-mini">${ctx.comp.pendientes.map((x) => `<li>${icono('alerta', 14)}<a href="#/campos/${esc(pad.id)}/${esc(x.ruta)}">${esc(x.nombre)}</a></li>`).join('')}</ul>` : `<p class="subtitulo">${icono('check', 14)} ${t('Sin apartados pendientes.', 'No pending sections.')}</p>`}
      </section>
      ${ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: 'CAI_CMA30 · fase C (cierre)', tareas: [
        { id: 'T_C22', nombre: 'Postulados y mejoras' }, { id: 'G_C17', nombre: '¿Registrar transformaciones?' }, { id: 'T_C23', nombre: 'Tipo y descripción' },
        { id: 'T_C24', nombre: 'Finalizar planeación' }, { id: 'T_C25', nombre: 'Validar obligatorios y condiciones' }, { id: 'G_C20', nombre: '¿Hay pendientes?' }, { id: 'T_D01', nombre: '«En revisión» y bloqueo' }],
        actual: ['EN_REVISION', 'EN_REVISION_OBS'].includes(pad.estado) ? ['T_D01'] : [] })}
    </div>
  </div>`;
  k.montarNavegacion(cont, ctx);
  ui.montarContadores(cont);
  k.bloquear(cont, ctx);
  const form = cont.querySelector('#f-acc');
  const leer = () => {
    const tr = form.querySelector('[name=transforma]:checked')?.value;
    const genera = generico ? (tr === 'si' ? true : tr === 'no' ? false : null) : true;
    return { postulado: form.querySelector('#postulado').value, mejoras: [...form.querySelectorAll('[name=mejora]:checked')].map((x) => x.value), generaTransformacion: genera,
      tipoTransformacion: genera ? form.querySelector('[name=tipo]:checked')?.value || '' : '', descripcionTransformacion: genera ? form.querySelector('#desc-tr').value.trim() : '' };
  };
  const repintar = () => {
    const v = leer(); const n = v.mejoras.length;
    cont.querySelector('#cuenta').innerHTML = ui.chip(generico ? `${n} · ${t('mínimo', 'min.')} ${min}` : `${n} ${t('seleccionada(s)', 'selected')}`, n >= min ? 'verde' : 'ambar');
    if (generico) cont.querySelector('#bloque-tr').hidden = v.generaTransformacion !== true;
  };
  form.addEventListener('change', repintar); repintar();
  const guardar = async () => { await k.guardar(ctx, { accionesFormativas: leer() }); return cai.pendientesAcciones(ctx.planeacion, pad); };
  cont.querySelector('#guardar').addEventListener('click', async () => {
    const pend = await guardar();
    if (pend.length) { cont.querySelector('#pend-acc').innerHTML = ui.aviso(`${t('Se guardó como borrador. Falta', 'Saved as draft. Missing')}: ${esc(pend.join('; '))}.`, 'ambar', 'alerta'); ui.toast(t('Acciones guardadas con pendientes.', 'Actions saved with pending items.'), 'aviso'); return; }
    ui.toast(t('Acciones guardadas. La etapa está completa.', 'Actions saved. Stage complete.')); acciones(cont, { id });
  });
  cont.querySelector('#finalizar').addEventListener('click', async () => { await guardar(); finalizar(ctx, () => { location.hash = `#/campos/${pad.id}`; }); });
}

/** T_C24 → T_C25 (cma.planeacion.validar-finalizacion) → G_C20 → T_C26 o T_D01 (HU-57 CA3 y CA4). */
export function finalizar(ctx, alTerminar) {
  const { t, pad } = ctx;
  const comp = cai.completitud(ctx.planeacion, pad);
  if (comp.pendientes.length) {
    const grupos = [...new Set(comp.pendientes.map((a) => a.etapa))];
    ui.modal({ titulo: t('Apartados pendientes', 'Pending sections'), ancho: true,
      cuerpo: `${ui.aviso(t(`No se puede enviar a revisión: hay ${comp.pendientes.length} apartado(s) pendiente(s) (T_C26).`, `Cannot submit: ${comp.pendientes.length} pending section(s).`), 'ambar', 'alerta')}
        ${grupos.map((g) => `<h4 class="pend-grupo">${esc(g)}</h4><ul class="pend-lista">${comp.pendientes.filter((a) => a.etapa === g).map((a) => `<li>
          <div class="fila fila--entre"><b>${esc(a.momento ? nombreMomento(ctx, a.momento) : a.nombre)}</b><a class="btn btn--suave btn--sm" href="#/campos/${esc(pad.id)}/${esc(a.ruta)}" data-cerrar>${t('Ir al apartado', 'Go to section')} ${icono('chevronDerecha', 14)}</a></div>
          <ul class="pend-detalle">${a.detalle.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></li>`).join('')}</ul>`).join('')}
        <p class="subtitulo" style="margin-top:12px">${ui.marca('REQUIERE_VALIDACION', 'Lista de obligatorios derivada de HU-50 a HU-57; reglas de la Ruta F-Q-22')} cma.planeacion.validar-finalizacion (T_C25)</p>`,
      pie: `<button class="btn btn--primario" data-cerrar>${t('Entendido', 'OK')}</button>` });
    return { ok: false, pendientes: comp.pendientes };
  }
  const destino = pad.estado === 'OBSERVADO' ? 'EN_REVISION_OBS' : 'EN_REVISION';
  const sinAtender = k.obsPendientes(ctx).length;
  const m = ui.modal({ titulo: t('Finalizar planeación', 'Submit planning'),
    cuerpo: `${ui.aviso(t('Todos los apartados obligatorios están completos.', 'All required sections are complete.'), '', 'checkCirculo')}
      <p>${t('Al confirmar, el CAI pasa a', 'On confirmation the CAI moves to')} <b>«${esc(estadoCatalogo(destino)?.nombre)}»</b> ${t('y la edición queda bloqueada.', 'and editing is locked.')}</p>
      ${sinAtender ? ui.aviso(t(`Quedan ${sinAtender} observación(es) sin marcar como atendidas.`, `${sinAtender} comment(s) not marked as addressed.`), 'ambar', 'alerta') : ''}
      <p class="subtitulo">${ui.marca('REQUIERE_VALIDACION', 'Paso automático a «En revisión» (F-Q-03)')}</p>`,
    pie: `<button class="btn btn--suave" data-cerrar>${t('Cancelar', 'Cancel')}</button><button class="btn btn--primario" id="ok-fin">${t('Enviar a revisión', 'Submit for review')}</button>` });
  m.elemento.querySelector('#ok-fin').addEventListener('click', async () => {
    const r = await cambiarEstado(pad, destino, perfilActivo(), { comentario: 'Planeación del CAI finalizada y enviada a revisión (T_C24, T_D01)' });
    m.cerrar();
    if (!r.ok) { ui.toast(r.motivo, 'error', 6000); return; }
    ui.toast(t('El CAI fue enviado a revisión.', 'The CAI was submitted for review.'), 'ok', 5000);
    alTerminar?.();
  });
  return { ok: true };
}
