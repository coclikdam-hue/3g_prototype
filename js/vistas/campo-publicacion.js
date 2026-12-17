/**
 * Pestaña «Publicación» usada para la virtualización (D-12).
 * HU-45: montar el curso en Moodle (manual, fuera del CMA; aquí simulado) y registrar el ID del curso.
 * HU-46: cerrar el flujo CADI en «Aprobado–Virtualizado» y ver la trazabilidad completa.
 * BPMN CADI_CMA30: G_E01, T_E01 (Moodle Pregrado), T_E02 (Moodle Posgrado), G_E02, T_E03, T_E04; MF07–MF09.
 * Fuentes: E5 00:01:56, 00:13:09, 00:15:29–00:15:56; RF-CMA-TAB-004, 005 y 008; E2 RF-AG-009.
 */
import * as repo from '../datos/repositorio.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as sesion from '../nucleo/sesion.js';
import { bitacora, estado as estadoCatalogo } from '../flujo/maquina-estados.js';
import * as rev from '../servicios/revision.js';
import * as c from './campo-comun.js';

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const { pad } = ctx;
  const perfil = sesion.perfilActivo();
  const [correspondencias, cursos, bit] = await Promise.all([repo.listar('correspondencias', { pad: pad.id }), repo.listar('cursosMoodle'), bitacora(pad.id)]);
  const corr = correspondencias.find((x) => x.sistema === 'MOODLE');
  const pendiente = await rev.pendienteDeVirtualizar(pad, correspondencias);
  const esVirtualidad = perfil.grupo === 'Virtualidad';
  const inst = rev.instanciaMoodle(pad);
  const nombreInst = inst === 'POSGRADO' ? 'Moodle Posgrado' : 'Moodle Pregrado';
  const simulado = cursos.filter((x) => x.pad === pad.id).pop();

  const registro = corr
    ? `${ui.aviso(`Curso virtual vinculado: <b class="mono">${esc(corr.idCurso)}</b> en ${esc(corr.instancia === 'POSGRADO' ? 'Moodle Posgrado' : 'Moodle Pregrado')} · registrado el ${fmtFecha(corr.fechaRegistro)} por ${esc(sesion.persona(corr.registradoPor)?.nombreCompleto || corr.registradoPor || '—')}.`, '', 'checkCirculo')}`
    : pendiente && esVirtualidad
      ? `<ol class="pasos-virt">
          <li><b>Montar el curso en ${esc(nombreInst)}</b> con la plantilla institucional. Es una operación manual fuera del CMA (3 a 3,5 horas por campo). ${ui.marca('DOCUMENTADO', 'E5 00:15:29–00:15:56')}
            <div class="fila" style="gap:8px;margin-top:8px"><button class="btn btn--borde btn--sm" id="simular">${icono('sincronizar', 15)}Simular montaje</button>
            ${simulado ? `<span class="texto-3" style="font-size:13px">Curso simulado: <span class="mono">${esc(simulado.idCursoMoodle)}</span></span>` : ''}</div></li>
          <li><b>Registrar el ID del curso Moodle</b> para vincular el PAD con su curso virtual.
            <form id="f-moodle" novalidate class="fila" style="gap:8px;margin-top:8px;align-items:flex-end">
              <div class="campo" style="margin:0;flex:1;min-width:200px"><label for="id-moodle">ID del curso Moodle<span class="obligatorio"></span></label>
              <input class="control" id="id-moodle" data-obligatorio value="${esc(simulado?.idCursoMoodle || '')}" placeholder="Ej.: identificador del curso en ${esc(nombreInst)}"></div>
              <button class="btn btn--primario" id="registrar" type="submit">${icono('check', 18)}Registrar y virtualizar</button></form></li>
        </ol>`
      : pendiente
        ? ui.aviso(`El PAD está aprobado y pendiente de virtualizar. El ID del curso lo registra Virtualidad ${ui.marca('REQUIERE_VALIDACION', 'F-Q-07')}.`, 'ambar', 'info')
        : ui.aviso(`La virtualización se habilita cuando el PAD queda en «Aprobado EFAD». Estado actual: «${esc(estadoCatalogo(ctx.pad.estado)?.nombre || ctx.pad.estado)}».`, '', 'info');

  cont.innerHTML = `${c.migasCampo(ctx, 'Publicación')}
  ${c.encabezado(ctx, { titulo: 'Publicación y virtualización', icono: 'enviar', conEstado: true })}
  ${c.pestanasCampo(ctx, 'publicacion')}
  <div class="con-lateral" style="margin-top:16px">
    <div class="pila" style="min-width:0">
      <section class="tarjeta">
        <h2 class="tarjeta__titulo">${icono('enviar', 22)}Virtualización en Moodle ${ui.marca('DOCUMENTADO', 'E5 00:01:56; RF-CMA-TAB-004, 005 y 008')}</h2>
        <p class="subtitulo">Instancia de destino según el nivel del programa: <b>${esc(nombreInst)}</b>. La exportación automática del PAD a Moodle no se ofrece ${ui.marca('INFORMACION_FALTANTE', 'F-Q-08; Q-7.2-03')}.</p>
        ${registro}
      </section>
      <section class="tarjeta">
        <h2 class="tarjeta__titulo">${icono('historial', 22)}Trazabilidad del PAD ${ui.marca('DOCUMENTADO', 'E1 RF-AG-012; E2 RF-AG-009')}</h2>
        ${bit.length ? `<ul class="bitacora">${bit.map((f) => `<li><div class="bitacora__cuando">${fmtFecha(f.fecha)}</div>
          <div class="bitacora__que">${f.estadoAnterior ? `${ui.chipEstado(f.estadoAnterior)} ${icono('flecha', 16)} ` : ''}${ui.chipEstado(f.estadoNuevo)}</div>
          <div class="bitacora__quien">${esc(f.comentario)} · ${esc(f.nombrePersona)} (${esc(sesion.listaPerfiles().find((p) => p.grupo === f.perfil)?.rotulo || f.perfil)})</div></li>`).join('')}</ul>`
          : '<p class="texto-3">Sin cambios registrados.</p>'}
      </section>
    </div>
    <div class="pila">
      ${ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: 'CADI_CMA30 · fase E (virtualización)', tareas: [
        { id: 'G_E01', nombre: '¿Pregrado o Posgrado?' }, { id: 'T_E01', nombre: 'Montar en Moodle Pregrado' }, { id: 'T_E02', nombre: 'Montar en Moodle Posgrado' },
        { id: 'T_E03', nombre: 'Registrar ID del curso' }, { id: 'T_E04', nombre: 'Estado «Aprobado–Virtualizado»' }],
        actual: pendiente ? [inst === 'POSGRADO' ? 'T_E02' : 'T_E01'] : [],
        hechas: corr ? ['G_E01', inst === 'POSGRADO' ? 'T_E02' : 'T_E01', 'T_E03', 'T_E04'] : pendiente ? ['G_E01'] : [] })}
    </div>
  </div>`;
  c.montarNavegacion(cont);

  cont.querySelector('#simular')?.addEventListener('click', async () => {
    const curso = await rev.simularMontaje(pad);
    ui.toast(`Curso simulado creado en ${nombreInst}: ${curso.idCursoMoodle}.`); render(cont, { id });
  });
  cont.querySelector('#f-moodle')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (ui.validarFormulario(e.currentTarget).length) return;
    const r = await rev.registrarIdMoodle(await repo.obtener('pads', pad.id), cont.querySelector('#id-moodle').value, perfil);
    if (!r.ok) { ui.toast(r.motivo, 'error', 7000); return; }
    ui.toast('ID del curso registrado. El PAD quedó «Aprobado–Virtualizado».', 'ok', 5000); render(cont, { id });
  });
}
