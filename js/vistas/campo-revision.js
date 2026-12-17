/**
 * Pestaña «Revisión» del campo.
 * - Revisor (Facultad, Posgrados, EFAD) o Coordinador: HU-41 observaciones por apartado y devolución;
 *   HU-43 aprobación en el primer nivel; HU-44 revisión de estructura EFAD.
 * - Profesor gestor: HU-42 ver las observaciones, marcarlas como atendidas y volver a finalizar.
 * BPMN CADI_CMA30: T_D02–T_D09; T_D06 → G_C10 → T_C23.
 * Fuentes: E2 RF-CMA-REV-001 a 006; RF-AG-009; E7 46:09–48:34; E5 00:13:37.
 */
import * as repo from '../datos/repositorio.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as sesion from '../nucleo/sesion.js';
import { estado as estadoCatalogo } from '../flujo/maquina-estados.js';
import { validarRea } from '../servicios/planeacion.js';
import * as rev from '../servicios/revision.js';
import * as c from './campo-comun.js';
import { finalizar } from './campo-finalizar.js';

/** Resumen de solo lectura de cada apartado, para revisar sin salir de la pestaña. */
function resumen(clave, ctx, cat) {
  const p = ctx.planeacion;
  const corto = (t, n = 280) => { const s = String(t || '').trim(); return s ? esc(s.length > n ? `${s.slice(0, n)}…` : s) : '<span class="texto-3">Sin diligenciar</span>'; };
  switch (clave) {
    case 'contexto': return `${esc(ctx.programa?.nombre || '—')} · ${esc(ctx.facultad?.nombre || '—')} · semestre ${esc(ctx.pad.ubicacionSemestral ?? '—')} · ${esc(ctx.pad.creditos ?? '—')} créditos`;
    case 'justificacion': return corto(p.justificacion);
    case 'reaGeneral': return p.reaGeneral?.verbo ? `<b>${esc(p.reaGeneral.verbo)}</b> ${corto(p.reaGeneral.descripcion)}` : corto('');
    case 'rea': return (p.rea || []).length ? `${(p.rea || []).map((r) => `${esc(r.codigo)} (${esc(r.porcentaje)} %)`).join(' · ')} · total ${validarRea(p.rea).total} %` : corto('');
    case 'fasesMca': return `${[2, 3, 4, 5, 6, 7, 8, 9].filter((n) => String(p.fasesMca?.[n] || '').trim()).length} de 8 fases descritas`;
    case 'problema': return (p.problemas || []).map((s) => esc(cat.banco.find((b) => b.id === s.problema)?.nombre || s.problema)).join(' · ') || corto('');
    case 'experiencias': return (p.experiencias || []).map((e) => esc(e.nombre)).join(' · ') || '<span class="texto-3">Sin experiencias (opcional)</span>';
    case 'actividades': { const a = p.actividades || []; return `${a.length} actividades · ${a.filter((x) => x.completa).length} completas · ${ctx.etapas.filter((e) => a.some((x) => x.etapa === e.numero)).length} de ${ctx.etapas.length} etapas con actividad`; }
    case 'recursos': return `${(p.actividades || []).reduce((n, a) => n + (a.recursos || []).length, 0)} recursos asociados a actividades`;
    case 'acciones': { const a = c.acciones(p); return a.postulado ? `${esc(cat.postulados.find((x) => x.id === a.postulado)?.nombre || a.postulado)} · ${a.mejoras.length} mejoras · transformaciones: ${a.generaTransformacion == null ? '—' : a.generaTransformacion ? `sí (${a.tipoTransformacion === 'COLECTIVA' ? 'colectiva' : 'individual'})` : 'no'}` : corto(''); }
    default: return '';
  }
}

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const { pad } = ctx;
  const perfil = sesion.perfilActivo();
  const nivel = rev.nivelRevisor(perfil);
  const esRevisor = rev.REVISORES.includes(perfil.grupo);
  const esCoordinador = rev.COORDINADORES.includes(perfil.grupo);
  const disponible = nivel ? await rev.disponibleParaNivel(pad, nivel) : false;
  const modoRevision = (esRevisor || esCoordinador) && disponible;
  const esGestor = perfil.grupo === 'GestorConocimiento' && pad.responsable === perfil.persona;
  const [banco, postulados, reglas] = await Promise.all([repo.listar('problemas'), repo.listar('postulados'), repo.listar('reglas')]);
  const regla = (rid) => reglas.find((r) => r.id === rid)?.valor;
  const cat = { banco, postulados };
  const obs = ctx.observaciones;
  const nuevas = obs.filter((o) => !o.devuelta);
  const apartados = [...ctx.apartados.filter((a) => a.incremento), { clave: 'general', nombre: 'Observación general', icono: 'info', etapa: 'General', ruta: 'revision' }];
  const nombreApt = (k) => apartados.find((a) => a.clave === k)?.nombre || k;
  const quien = (o) => sesion.persona(o.revisor)?.nombreCompleto || o.revisor;
  const filaObs = (o, { quitar = false, atender = false } = {}) => `<li class="obs ${o.atendida ? 'obs--atendida' : ''}">
    <div class="fila fila--entre" style="gap:8px"><b>${esc(nombreApt(o.apartado))}</b>
      <span class="fila" style="gap:6px">${o.atendida ? ui.chip('Atendida', 'verde', 'check') : o.devuelta ? ui.chip('Pendiente', 'ambar') : ui.chip('Sin enviar', 'lila')}
      ${quitar ? ui.accion('papelera', 'Eliminar observación', `data-quitar-obs="${esc(o.id)}"`) : ''}</span></div>
    <p>${esc(o.observacion)}</p>
    <small class="texto-3">Nivel ${esc(rev.NOMBRE_NIVEL[o.nivel] || o.nivel)} · ${esc(quien(o))} · ${fmtFecha(o.fecha)}</small>
    ${atender ? `<label class="check" style="margin-top:6px"><input type="checkbox" data-atender="${esc(o.id)}" ${o.atendida ? 'checked' : ''}><span>Marcar como atendida</span></label>` : ''}</li>`;

  // ----- Panel lateral según el perfil -----
  let lateral;
  if (modoRevision) {
    const coordAviso = esCoordinador ? ui.aviso(`${regla('coordinador-puede-observar') ? 'La regla de prueba permite' : 'La regla de prueba no permite'} que el Coordinador devuelva el PAD. E7 indica que el coordinador «observa o devuelve», pero E2 (reglas 3 y 5) le impide cambiar estados. ${ui.marca('CONTRADICCION_DOCUMENTAL', 'F-C-03; F-Q-04')}`, 'ambar', 'alerta') : '';
    lateral = `<section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo" style="font-size:16px">${icono('lupa', 20)}Revisión · nivel ${esc(rev.NOMBRE_NIVEL[nivel])}</h3>
        <p class="subtitulo">Estado: ${ui.chipEstado(pad.estado)}</p>
        ${coordAviso}
        <h4 class="pend-grupo">Observaciones de esta revisión (${nuevas.length})</h4>
        ${nuevas.length ? `<ul class="obs-lista">${nuevas.map((o) => filaObs(o, { quitar: true })).join('')}</ul>` : '<p class="texto-3" style="font-size:13px">Use «Agregar observación» en los apartados que requieren ajuste.</p>'}
        <div class="pila" style="gap:8px;margin-top:12px">
          <button class="btn btn--borde" id="devolver">${icono('flecha', 18, 'ico--girar')}Devolver con observaciones</button>
          ${esRevisor ? `<button class="btn btn--primario" id="aprobar" ${nuevas.length ? 'disabled title="Hay observaciones sin enviar: devuelva el PAD o elimínelas antes de aprobar"' : ''}>${icono('checkCirculo', 18)}${nivel === 'EFAD' ? 'Aprobar estructura' : 'Aprobar'}</button>` : ''}
          <a class="btn btn--suave" href="#/campos/${esc(pad.id)}/documento">${icono('documento', 18)}Ver planeación completa (PDF)</a>
        </div>
      </section>`;
  } else {
    const pendientes = c.obsPendientes(ctx);
    const motivo = esGestor ? (pad.estado === 'OBSERVADO' ? 'Atienda las observaciones, ajuste la planeación y vuelva a finalizar.' : `El PAD está en «${estadoCatalogo(pad.estado)?.nombre}».`)
      : nivel ? `El PAD está en «${estadoCatalogo(pad.estado)?.nombre}»: no está disponible para revisión en el nivel ${rev.NOMBRE_NIVEL[nivel]}.` : `Su perfil (${perfil.rotulo}) consulta las observaciones.`;
    lateral = `<section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo" style="font-size:16px">${icono('lupa', 20)}Estado de la revisión</h3>
        <p class="subtitulo">${ui.chipEstado(pad.estado)}</p>
        <p style="font-size:13.5px">${esc(motivo)}</p>
        ${esGestor && ctx.editable ? `<p style="font-size:13px">${pendientes.length ? `${pendientes.length} observación(es) sin atender.` : 'Todas las observaciones están atendidas.'}</p>
          <button class="btn btn--primario" id="refinalizar" style="width:100%">${icono('enviar', 18)}Finalizar planeación</button>` : ''}
      </section>`;
  }
  lateral += ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: 'CADI_CMA30 · fase D (revisión)', tareas: [
    { id: 'T_D02', nombre: 'Revisar nivel Facultad (Pregrado)' }, { id: 'T_D03', nombre: 'Revisar nivel Posgrados' },
    { id: 'T_D04', nombre: 'Registrar observaciones' }, { id: 'T_D05', nombre: 'Estado «Observado»' }, { id: 'T_D06', nombre: 'Ajustar y volver a finalizar' },
    { id: 'T_D07', nombre: 'Aprobar primer nivel' }, { id: 'T_D08', nombre: 'Revisar estructura EFAD' }, { id: 'T_D09', nombre: 'Aprobado EFAD' }],
    actual: { EN_REVISION: ['T_D02', 'T_D03'], EN_REVISION_OBS: ['T_D02', 'T_D03'], OBSERVADO: ['T_D06'], APROBADO_FACULTAD: ['T_D08'] }[pad.estado] || [],
    hechas: [...(obs.length ? ['T_D04'] : []), ...(obs.some((o) => o.devuelta) ? ['T_D05'] : []), ...(['APROBADO_FACULTAD', 'APROBADO_EFAD', 'APROBADO_VIRTUALIZADO'].includes(pad.estado) ? ['T_D07'] : []), ...(['APROBADO_EFAD', 'APROBADO_VIRTUALIZADO'].includes(pad.estado) ? ['T_D08', 'T_D09'] : [])] });

  // ----- Contenido principal -----
  const grupos = [...new Set(apartados.map((a) => a.etapa))];
  const principal = modoRevision
    ? `${ui.aviso(`Modo revisión: la planeación se consulta en solo lectura. Agregue observaciones en los apartados que requieren ajuste ${ui.marca('DOCUMENTADO', 'E2 RF-CMA-REV-004; E7 46:39–48:08')}.`, '', 'info')}
      ${grupos.map((g) => `<h4 class="pend-grupo">${esc(g)}</h4>${apartados.filter((a) => a.etapa === g).map((a) => {
        const propias = obs.filter((o) => o.apartado === a.clave);
        return `<article class="tarjeta tarjeta--compacta apt-rev">
          <div class="fila fila--entre" style="gap:8px"><b class="fila" style="gap:8px">${icono(a.icono || 'documento', 18)}${esc(a.nombre)}</b>
            <span class="fila" style="gap:6px">${a.clave !== 'general' ? `<a class="btn btn--suave btn--sm" href="#/campos/${esc(pad.id)}/${esc(a.ruta)}">Ver</a>` : ''}
            <button class="btn btn--borde btn--sm" data-observar="${esc(a.clave)}">${icono('mas', 14)}Agregar observación</button></span></div>
          ${a.clave !== 'general' ? `<p class="apt-rev__resumen">${resumen(a.clave, ctx, cat)}</p>` : ''}
          ${propias.length ? `<ul class="obs-lista">${propias.map((o) => filaObs(o)).join('')}</ul>` : ''}</article>`;
      }).join('')}`).join('')}`
    : `<section class="tarjeta">
        <h2 class="tarjeta__titulo">${icono('lupa', 22)}Observaciones de la revisión ${ui.marca('DOCUMENTADO', 'E7 48:08–48:34; E2 RF-CMA-REV-004')}</h2>
        ${obs.filter((o) => o.devuelta).length ? `<ul class="obs-lista">${obs.filter((o) => o.devuelta).map((o) => filaObs(o, { atender: esGestor && ctx.editable })).join('')}</ul>`
          : '<p class="texto-3">El PAD no tiene observaciones registradas.</p>'}
      </section>`;

  cont.innerHTML = `${c.migasCampo(ctx, 'Revisión')}
  ${c.encabezado(ctx, { titulo: 'Revisión de la planeación', icono: 'lupa', conEstado: true })}
  ${c.pestanasCampo(ctx, 'revision')}
  <div class="con-lateral" style="margin-top:16px">
    <div class="pila" style="min-width:0">${principal}</div>
    <div class="pila">${lateral}</div>
  </div>`;
  c.montarNavegacion(cont);
  const volver = () => render(cont, { id });

  // Agregar observación (HU-41 CA1)
  cont.querySelectorAll('[data-observar]').forEach((b) => b.addEventListener('click', () => {
    const m = ui.modal({ titulo: `Agregar observación · ${nombreApt(b.dataset.observar)}`,
      cuerpo: `<form id="f-obs" novalidate><div class="campo"><label for="txt-obs">Observación<span class="obligatorio"></span></label>
        <textarea class="control" id="txt-obs" rows="5" data-obligatorio placeholder="Describa el ajuste que requiere el apartado"></textarea></div></form>`,
      pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok-obs">Agregar</button>' });
    m.elemento.querySelector('#ok-obs').addEventListener('click', async () => {
      if (ui.validarFormulario(m.elemento.querySelector('#f-obs')).length) return;
      await rev.registrarObservacion({ pad: pad.id, nivel, apartado: b.dataset.observar, observacion: m.elemento.querySelector('#txt-obs').value.trim(), revisor: perfil.persona });
      m.cerrar(); ui.toast('Observación agregada. Se envía al devolver el PAD.'); volver();
    });
  }));
  cont.querySelectorAll('[data-quitar-obs]').forEach((b) => b.addEventListener('click', async () => { await repo.eliminar('revisiones', b.dataset.quitarObs); ui.toast('Observación eliminada.'); volver(); }));

  // Devolver (HU-41 CA2 y CA3; CA4 para coordinadores)
  cont.querySelector('#devolver')?.addEventListener('click', async () => {
    const r = await rev.devolver(await repo.obtener('pads', pad.id), perfil);
    if (!r.ok) { ui.toast(r.motivo, 'error', 7000); return; }
    ui.toast('El PAD fue devuelto con observaciones y se notificó al profesor.', 'ok', 5000); volver();
  });

  // Aprobar (HU-43, HU-44)
  cont.querySelector('#aprobar')?.addEventListener('click', async () => {
    const posgrado = c.NIVEL(pad) === 'Posgrado';
    const destino = nivel === 'EFAD' ? 'APROBADO_EFAD' : posgrado ? (regla('estado-aprobacion-posgrado') || 'APROBADO_FACULTAD') : 'APROBADO_FACULTAD';
    const m = ui.modal({ titulo: nivel === 'EFAD' ? 'Aprobar estructura (EFAD)' : `Aprobar en nivel ${rev.NOMBRE_NIVEL[nivel]}`,
      cuerpo: `<p>El PAD pasará a <b>«${esc(estadoCatalogo(destino)?.nombre)}»</b>${nivel === 'EFAD' ? ' y quedará disponible para Virtualidad' : ' y quedará disponible para la revisión EFAD'}.</p>
        ${posgrado && nivel !== 'EFAD' ? `<p class="subtitulo">Estado de aprobación de Posgrados ${ui.marca('REQUIERE_VALIDACION', 'F-Q-16: por defecto «Aprobado–Facultad»')}</p>` : ''}
        ${nivel !== 'EFAD' ? `<p class="subtitulo">Orden Facultad → EFAD ${ui.marca('PROPUESTA_TECNICA', 'F-Q-01')}</p>` : ''}`,
      pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok-aprobar">Aprobar</button>' });
    m.elemento.querySelector('#ok-aprobar').addEventListener('click', async () => {
      const r = await rev.aprobar(await repo.obtener('pads', pad.id), perfil);
      m.cerrar();
      if (!r.ok) { ui.toast(r.motivo, 'error', 7000); return; }
      ui.toast(`PAD aprobado: «${estadoCatalogo(r.registro.estado)?.nombre}».`, 'ok', 5000); volver();
    });
  });

  // Profesor: atender y volver a finalizar (HU-42)
  cont.querySelectorAll('[data-atender]').forEach((i) => i.addEventListener('change', async () => {
    const o = obs.find((x) => x.id === i.dataset.atender);
    await rev.marcarAtendida(o, i.checked);
    ui.toast(i.checked ? 'Observación marcada como atendida.' : 'Observación marcada como pendiente.'); volver();
  }));
  cont.querySelector('#refinalizar')?.addEventListener('click', () => finalizar(ctx, () => { location.hash = `#/campos/${pad.id}`; }));
}
