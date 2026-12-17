/**
 * HU-58. Revisión y aprobación del CAI (un solo nivel: Administrador CAI o Revisor General), con el ciclo
 * Observado → En revisión (observado) de HU-41 y HU-42. «Aprobar» lleva al estado configurable
 * estado-aprobacion-cai, por defecto «Aprobado» (F-Q-19).
 * HU-59. Virtualización del CAI (por validar, F-Q-20): instancia Moodle editable sin valor por defecto.
 * BPMN CAI_CMA30: T_D01 a T_D06; T_E02, T_E03, EE_CAI.
 * Fuentes: E2 RF-CAI-ADM-007 y 008; RF-CMA-CONF-001; RF-CMA-REV-001 a 006; E1 RF-ADM-007 y 008; E5 00:01:56; 00:15:29–00:15:56.
 */
import * as repo from '../datos/repositorio.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as sesion from '../nucleo/sesion.js';
import { bitacora, estado as estadoCatalogo } from '../flujo/maquina-estados.js';
import * as rev from '../servicios/revision.js';
import * as cai from '../servicios/cai.js';
import * as k from './cai-comun.js';
import { finalizar, nombreMomento } from './cai-planeacion.js';

/* ======================= HU-58 ======================= */
export async function revision(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad, t } = ctx;
  const perfil = sesion.perfilActivo();
  const esRevisor = rev.REVISORES_CAI.includes(perfil.grupo);
  const modoRevision = esRevisor && await rev.disponibleParaNivel(pad, 'GENERAL');
  const esResponsable = perfil.grupo === 'ResponsableCAI' && pad.responsable === perfil.persona;
  const destino = ctx.regla('estado-aprobacion-cai') || 'APROBADO';
  const obs = ctx.observaciones;
  const nuevas = obs.filter((o) => !o.devuelta);
  const aps = [...cai.apartados(ctx.planeacion, pad), { clave: 'general', nombre: t('Observación general', 'General comment'), etapa: 'General', ruta: 'revision' }];
  const nombreApt = (a) => (a.momento ? nombreMomento(ctx, a.momento) : a.nombre);
  const quien = (o) => sesion.persona(o.revisor)?.nombreCompleto || o.revisor;
  const filaObs = (o, { quitar = false, atender = false } = {}) => `<li class="obs ${o.atendida ? 'obs--atendida' : ''}">
    <div class="fila fila--entre" style="gap:8px"><b>${esc(k.nombreApartado(ctx, o.apartado))}</b>
      <span class="fila" style="gap:6px">${o.atendida ? ui.chip(t('Atendida', 'Addressed'), 'verde', 'check') : o.devuelta ? ui.chip(t('Pendiente', 'Pending'), 'ambar') : ui.chip(t('Sin enviar', 'Not sent'), 'lila')}
      ${quitar ? ui.accion('papelera', 'Eliminar observación', `data-quitar-obs="${esc(o.id)}"`) : ''}</span></div>
    <p>${esc(o.observacion)}</p><small class="texto-3">${esc(quien(o))} · ${fmtFecha(o.fecha)}</small>
    ${atender ? `<label class="check" style="margin-top:6px"><input type="checkbox" data-atender="${esc(o.id)}" ${o.atendida ? 'checked' : ''}><span>${t('Marcar como atendida', 'Mark as addressed')}</span></label>` : ''}</li>`;
  const comp = ctx.comp;

  const lateral = modoRevision
    ? `<section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo" style="font-size:16px">${icono('lupa', 20)}Revisión · nivel General (CAI)</h3>
        <p class="subtitulo">Estado: ${ui.chipEstado(pad.estado)} · un solo nivel de revisión ${ui.marca('INFORMACION_FALTANTE', 'Niveles de revisión del CAI por definir (F-Q-19); HU-58 CA3')}</p>
        <h4 class="pend-grupo">Observaciones de esta revisión (${nuevas.length})</h4>
        ${nuevas.length ? `<ul class="obs-lista">${nuevas.map((o) => filaObs(o, { quitar: true })).join('')}</ul>` : '<p class="texto-3" style="font-size:13px">Use «Agregar observación» en los apartados que requieren ajuste.</p>'}
        <div class="pila" style="gap:8px;margin-top:12px">
          <button class="btn btn--borde" id="devolver">${icono('flecha', 18, 'ico--girar')}Devolver con observaciones</button>
          <button class="btn btn--primario" id="aprobar" ${nuevas.length ? 'disabled title="Hay observaciones sin enviar: devuelva el CAI o elimínelas antes de aprobar"' : ''}>${icono('checkCirculo', 18)}Aprobar</button>
          <a class="btn btn--suave" href="#/campos/${esc(pad.id)}/documento">${icono('documento', 18)}Ver planeación completa (PDF)</a>
        </div>
      </section>`
    : `<section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo" style="font-size:16px">${icono('lupa', 20)}${t('Estado de la revisión', 'Review status')}</h3>
        <p class="subtitulo">${ui.chipEstado(pad.estado)}</p>
        <p style="font-size:13.5px">${esc(esResponsable ? (pad.estado === 'OBSERVADO' ? t('Atienda las observaciones, ajuste la planeación y vuelva a finalizar.', 'Address the comments, adjust the planning and resubmit.') : `${t('El CAI está en', 'The CAI is')} «${estadoCatalogo(pad.estado)?.nombre}».`)
          : esRevisor ? `El CAI está en «${estadoCatalogo(pad.estado)?.nombre}»: no está disponible para revisión.` : `Su perfil (${perfil.rotulo}) consulta las observaciones.`)}</p>
        ${esResponsable && ctx.editable ? `<p style="font-size:13px">${k.obsPendientes(ctx).length} ${t('observación(es) sin atender.', 'comment(s) not addressed.')}</p>
          <button class="btn btn--primario" id="refinalizar" style="width:100%">${icono('enviar', 18)}${t('Finalizar planeación', 'Submit planning')}</button>` : ''}
      </section>`;

  const principal = modoRevision
    ? `${ui.aviso(`Modo revisión: la planeación se consulta en solo lectura. Agregue observaciones por apartado ${ui.marca('DOCUMENTADO', 'E2 RF-CMA-REV-004; RF-CAI-ADM-007')}.`, '', 'info')}
      ${[...new Set(aps.map((a) => a.etapa))].map((g) => `<h4 class="pend-grupo">${esc(g)}</h4>${aps.filter((a) => a.etapa === g).map((a) => {
        const propias = obs.filter((o) => o.apartado === a.clave);
        const det = comp.pendientes.find((x) => x.clave === a.clave);
        return `<article class="tarjeta tarjeta--compacta apt-rev">
          <div class="fila fila--entre" style="gap:8px"><b class="fila" style="gap:8px">${icono(a.momento ? 'diana' : 'documento', 18)}${esc(nombreApt(a))}</b>
            <span class="fila" style="gap:6px">${a.clave !== 'general' ? `<a class="btn btn--suave btn--sm" href="#/campos/${esc(pad.id)}/${esc(a.ruta)}">Ver</a>` : ''}
            <button class="btn btn--borde btn--sm" data-observar="${esc(a.clave)}">${icono('mas', 14)}Agregar observación</button></span></div>
          ${a.clave !== 'general' ? `<p class="apt-rev__resumen">${resumen(a, ctx)}${det ? ` · <span style="color:var(--rojo-700)">${det.detalle.length} pendiente(s)</span>` : ''}</p>` : ''}
          ${propias.length ? `<ul class="obs-lista">${propias.map((o) => filaObs(o)).join('')}</ul>` : ''}</article>`;
      }).join('')}`).join('')}`
    : `<section class="tarjeta"><h2 class="tarjeta__titulo">${icono('lupa', 22)}${t('Observaciones de la revisión', 'Review comments')} ${ui.marca('DOCUMENTADO', 'E2 RF-CMA-REV-004')}</h2>
        ${obs.filter((o) => o.devuelta).length ? `<ul class="obs-lista">${obs.filter((o) => o.devuelta).map((o) => filaObs(o, { atender: esResponsable && ctx.editable })).join('')}</ul>`
          : `<p class="texto-3">${t('El CAI no tiene observaciones registradas.', 'The CAI has no comments.')}</p>`}</section>`;

  cont.innerHTML = `${k.migas(ctx, t('Revisión', 'Review'))}
  ${k.encabezado(ctx, { titulo: t('Revisión de la planeación', 'Planning review'), icono: 'lupa' })}
  ${k.pestanas(ctx, 'revision')}
  <div class="con-lateral" style="margin-top:16px">
    <div class="pila" style="min-width:0">${principal}</div>
    <div class="pila">${lateral}
      ${ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: 'CAI_CMA30 · fase D (revisión)', tareas: [
        { id: 'T_D02', nombre: 'Revisar CAI' }, { id: 'G_D01', nombre: '¿Resultado de la revisión?' }, { id: 'T_D03', nombre: 'Registrar observaciones' },
        { id: 'T_D04', nombre: 'Estado «Observado»' }, { id: 'T_D05', nombre: 'Ajustar planeación' }, { id: 'T_D06', nombre: 'Aprobar (estado por definir)' }],
        actual: { EN_REVISION: ['T_D02'], EN_REVISION_OBS: ['T_D02'], OBSERVADO: ['T_D05'] }[pad.estado] || [],
        hechas: [...(obs.length ? ['T_D03'] : []), ...(obs.some((o) => o.devuelta) ? ['T_D04'] : []), ...(['APROBADO', 'APROBADO_VIRTUALIZADO'].includes(pad.estado) ? ['T_D02', 'G_D01', 'T_D06'] : [])] })}
    </div>
  </div>`;
  k.montarNavegacion(cont, ctx);
  const volver = () => revision(cont, { id });

  cont.querySelectorAll('[data-observar]').forEach((b) => b.addEventListener('click', () => {
    const apt = aps.find((a) => a.clave === b.dataset.observar);
    const m = ui.modal({ titulo: `Agregar observación · ${nombreApt(apt)}`, cuerpo: `<form id="f-obs" novalidate><div class="campo"><label for="txt-obs">Observación<span class="obligatorio"></span></label>
        <textarea class="control" id="txt-obs" rows="5" data-obligatorio></textarea></div></form>`,
      pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok-obs">Agregar</button>' });
    m.elemento.querySelector('#ok-obs').addEventListener('click', async () => {
      if (ui.validarFormulario(m.elemento.querySelector('#f-obs')).length) return;
      await rev.registrarObservacion({ pad: pad.id, nivel: 'GENERAL', apartado: apt.clave, observacion: m.elemento.querySelector('#txt-obs').value.trim(), revisor: perfil.persona });
      m.cerrar(); ui.toast('Observación agregada. Se envía al devolver el CAI.'); volver();
    });
  }));
  cont.querySelectorAll('[data-quitar-obs]').forEach((b) => b.addEventListener('click', async () => { await repo.eliminar('revisiones', b.dataset.quitarObs); volver(); }));
  cont.querySelector('#devolver')?.addEventListener('click', async () => {
    const r = await rev.devolver(await repo.obtener('pads', pad.id), perfil);
    if (!r.ok) { ui.toast(r.motivo, 'error', 7000); return; }
    ui.toast('El CAI fue devuelto con observaciones y se notificó al responsable.', 'ok', 5000); volver();
  });
  cont.querySelector('#aprobar')?.addEventListener('click', () => {
    const m = ui.modal({ titulo: 'Aprobar CAI', cuerpo: `<p>El CAI pasará a <b>«${esc(estadoCatalogo(destino)?.nombre || destino)}»</b>.</p>
      <p class="subtitulo">Estado por definir ${ui.marca('INFORMACION_FALTANTE', 'F-Q-19: estado de aprobación del CAI; configurable en la regla estado-aprobacion-cai')}</p>`,
      pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok-ap">Aprobar</button>' });
    m.elemento.querySelector('#ok-ap').addEventListener('click', async () => {
      const r = await cai.aprobarCai(await repo.obtener('pads', pad.id), perfil);
      m.cerrar();
      if (!r.ok) { ui.toast(r.motivo, 'error', 7000); return; }
      ui.toast(`CAI aprobado: «${estadoCatalogo(r.registro.estado)?.nombre}» (estado por definir, F-Q-19).`, 'ok', 5000); volver();
    });
  });
  cont.querySelectorAll('[data-atender]').forEach((i) => i.addEventListener('change', async () => {
    await rev.marcarAtendida(obs.find((x) => x.id === i.dataset.atender), i.checked); volver();
  }));
  cont.querySelector('#refinalizar')?.addEventListener('click', () => finalizar(ctx, () => { location.hash = `#/campos/${pad.id}`; }));
}

function resumen(a, ctx) {
  const p = ctx.planeacion; const t = ctx.t;
  const corto = (v, n = 220) => { const s = String(v || '').trim(); return s ? esc(s.length > n ? `${s.slice(0, n)}…` : s) : '<span class="texto-3">Sin diligenciar</span>'; };
  if (a.clave === 'informacion') return `${esc(k.tipoTexto(ctx))} · ${esc(k.areaTexto(ctx))} · ${esc(ctx.pad.creditos ?? '—')} ${t('créditos', 'credits')}`;
  if (a.clave === 'justificacion') return corto(p.justificacion);
  if (a.clave === 'reaGeneral') return p.reaGeneral?.verbo ? `<b>${esc(p.reaGeneral.verbo)}</b> ${corto(p.reaGeneral.descripcion)}` : corto('');
  if (a.clave === 'acciones') { const x = p.accionesFormativas; return x.postulado ? `${x.mejoras.length} mejoras · transformación: ${x.generaTransformacion === false ? 'no' : x.tipoTransformacion ? (x.tipoTransformacion === 'COLECTIVA' ? 'colectiva' : 'individual') : '—'}` : corto(''); }
  const m = a.momento;
  if (!m) return '';
  return m.tipo === 'DIAGNOSTICO' ? `${esc(m.codigo || '—')} · ${(m.instrumentos || []).length} instrumento(s) · ${(m.competencias || []).length} competencia(s)`
    : `${esc(m.codigo || '—')} · ${m.modalidadActividad ? esc(cai.MODALIDADES[m.modalidadActividad].es) : 'sin modalidad'} · ${(m.actividades || []).length} actividad(es)`;
}

/* ======================= HU-59 ======================= */
export async function publicacion(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad, t } = ctx;
  const perfil = sesion.perfilActivo();
  const [correspondencias, cursos, bit] = await Promise.all([repo.listar('correspondencias', { pad: pad.id }), repo.listar('cursosMoodle'), bitacora(pad.id)]);
  const corr = correspondencias.find((x) => x.sistema === 'MOODLE');
  const activa = ctx.regla('virtualizacion-cai');
  const pendiente = await cai.pendienteDeVirtualizarCai(pad, correspondencias);
  const esVirtualidad = perfil.grupo === 'Virtualidad';
  const simulado = cursos.filter((x) => x.pad === pad.id).pop();
  const avisoValidar = ui.aviso(`<b>Virtualización de CAI por validar.</b> El flujo de virtualización está definido para el CADI; su aplicación al CAI está pendiente ${ui.marca('REQUIERE_VALIDACION', 'F-Q-20; responsable del registro F-Q-07')}.`, 'ambar', 'alerta');

  const registro = !activa
    ? ui.aviso('La configuración no permite la virtualización del CAI (regla virtualizacion-cai inactiva en la consola de depuración).', '', 'candado')
    : corr ? ui.aviso(`Curso virtual vinculado: <b class="mono">${esc(corr.idCurso)}</b> en ${esc(rev.NOMBRE_INSTANCIA[corr.instancia] || corr.instancia)} · ${fmtFecha(corr.fechaRegistro)} · ${esc(sesion.persona(corr.registradoPor)?.nombreCompleto || '—')}.`, '', 'checkCirculo')
      : pendiente && esVirtualidad
        ? `<ol class="pasos-virt">
            <li><b>Seleccionar la instancia Moodle del CAI</b> ${ui.marca('REQUIERE_VALIDACION', 'HU-59 CA2: campo editable sin valor por defecto (pregrado, posgrado o institución)')}
              <div class="campo" style="max-width:320px;margin-top:8px"><label for="instancia">Instancia Moodle<span class="obligatorio"></span></label>
              <select class="control" id="instancia"><option value="">Seleccione…</option>${cai.INSTANCIAS_CAI.map((i) => `<option value="${i.id}" ${pad.instanciaMoodle === i.id ? 'selected' : ''}>${esc(i.nombre)}</option>`).join('')}</select></div></li>
            <li><b>Montar el curso en Moodle</b> (operación manual fuera del CMA). ${ui.marca('DOCUMENTADO', 'E5 00:15:29–00:15:56 (definido para CADI)')}
              <div class="fila" style="gap:8px;margin-top:8px"><button class="btn btn--borde btn--sm" id="simular">${icono('sincronizar', 15)}Simular montaje</button>
              ${simulado ? `<span class="texto-3" style="font-size:13px">Curso simulado: <span class="mono">${esc(simulado.idCursoMoodle)}</span></span>` : ''}</div></li>
            <li><b>Registrar el ID del curso Moodle</b> <span class="mono texto-3" style="font-size:12px">T_E02</span>
              <form id="f-moodle" novalidate class="fila" style="gap:8px;margin-top:8px;align-items:flex-end">
                <div class="campo" style="margin:0;flex:1;min-width:200px"><label for="id-moodle">ID del curso Moodle<span class="obligatorio"></span></label>
                <input class="control" id="id-moodle" data-obligatorio value="${esc(simulado?.idCursoMoodle || '')}"></div>
                <button class="btn btn--primario" type="submit">${icono('check', 18)}Registrar y virtualizar</button></form></li>
          </ol>`
        : pendiente ? ui.aviso('El CAI está aprobado y pendiente de virtualizar. El ID del curso lo registra Virtualidad.', 'ambar', 'info')
          : ui.aviso(`La virtualización se habilita cuando el CAI queda aprobado. Estado actual: «${esc(estadoCatalogo(pad.estado)?.nombre || pad.estado)}».`, '', 'info');

  cont.innerHTML = `${k.migas(ctx, t('Publicación', 'Publication'))}
  ${k.encabezado(ctx, { titulo: t('Publicación y virtualización', 'Publication and virtualisation'), icono: 'enviar' })}
  ${k.pestanas(ctx, 'publicacion')}
  <div class="con-lateral" style="margin-top:16px">
    <div class="pila" style="min-width:0">
      ${avisoValidar}
      <section class="tarjeta"><h2 class="tarjeta__titulo">${icono('enviar', 22)}Virtualización en Moodle</h2>${registro}</section>
      <section class="tarjeta"><h2 class="tarjeta__titulo">${icono('historial', 22)}Trazabilidad del CAI ${ui.marca('DOCUMENTADO', 'E2 RF-AG-009 (por analogía)')}</h2>
        ${bit.length ? `<ul class="bitacora">${bit.map((f) => `<li><div class="bitacora__cuando">${fmtFecha(f.fecha)}</div>
          <div class="bitacora__que">${f.estadoAnterior ? `${ui.chipEstado(f.estadoAnterior)} ${icono('flecha', 16)} ` : ''}${ui.chipEstado(f.estadoNuevo)}</div>
          <div class="bitacora__quien">${esc(f.comentario)} · ${esc(f.nombrePersona)}</div></li>`).join('')}</ul>` : '<p class="texto-3">Sin cambios registrados.</p>'}</section>
    </div>
    <div class="pila">${ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: 'CAI_CMA30 · fase E (por validar)', tareas: [{ id: 'T_E02', nombre: 'Registrar ID del curso Moodle' }, { id: 'T_E03', nombre: 'Estado «Aprobado–Virtualizado»' }, { id: 'EE_CAI', nombre: 'CAI aprobado y virtualizado' }],
      actual: pendiente ? ['T_E02'] : [], hechas: corr ? ['T_E02', 'T_E03', 'EE_CAI'] : [] })}</div>
  </div>`;
  k.montarNavegacion(cont, ctx);
  const inst = () => cont.querySelector('#instancia')?.value || '';
  cont.querySelector('#instancia')?.addEventListener('change', async () => { await repo.guardar('pads', { ...(await repo.obtener('pads', pad.id)), instanciaMoodle: inst() || null }); });
  cont.querySelector('#simular')?.addEventListener('click', async () => {
    if (!inst()) { ui.toast('Seleccione primero la instancia Moodle del CAI.', 'aviso'); return; }
    const p2 = await repo.guardar('pads', { ...(await repo.obtener('pads', pad.id)), instanciaMoodle: inst() });
    const curso = await rev.simularMontaje(p2);
    ui.toast(`Curso simulado: ${curso.idCursoMoodle}.`); publicacion(cont, { id });
  });
  cont.querySelector('#f-moodle')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!inst()) { ui.toast('Seleccione la instancia Moodle del CAI (HU-59 CA2).', 'error'); return; }
    if (ui.validarFormulario(e.currentTarget).length) return;
    const p2 = await repo.guardar('pads', { ...(await repo.obtener('pads', pad.id)), instanciaMoodle: inst() });
    const r = await rev.registrarIdMoodle(p2, cont.querySelector('#id-moodle').value, perfil, inst());
    if (!r.ok) { ui.toast(r.motivo, 'error', 7000); return; }
    ui.toast('ID registrado. El CAI quedó «Aprobado–Virtualizado».', 'ok', 5000); publicacion(cont, { id });
  });
}
