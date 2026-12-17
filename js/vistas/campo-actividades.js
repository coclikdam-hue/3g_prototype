/**
 * HU-27 y HU-35. Lienzo de planificación por etapas (M05, «fases» renombrado «etapas», D-01),
 * línea de tiempo de actividades (RF-CADIP-011 y 019) y nivel de desempeño (RF-CADIP-008).
 * BPMN CADI: T_C11 (cma.planeacion.generar-semanas), T_C20 (cma.planeacion.asignar-niveles), G_C07.
 */
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { generarSemanas, asignarNiveles } from '../servicios/planeacion.js';
import { estado as estadoCatalogo } from '../flujo/maquina-estados.js';
import * as ui from '../componentes/ui.js';
import * as c from './campo-comun.js';
import { sinActividad } from './campo-problema.js';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** Rango «3–9 feb» por semana a partir de la fecha de inicio de prueba (HU-27 CA4; D-14). */
function fechasSemanas(inicio, n) {
  if (!inicio) return null;
  const [a, m, d] = String(inicio).split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const x = new Date(a, m - 1, d + i * 7); const y = new Date(a, m - 1, d + i * 7 + 6);
    return x.getMonth() === y.getMonth() ? `${x.getDate()}–${y.getDate()} ${MESES[x.getMonth()]}` : `${x.getDate()} ${MESES[x.getMonth()]}–${y.getDate()} ${MESES[y.getMonth()]}`;
  });
}

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const pregrado = c.NIVEL(ctx.pad) === 'Pregrado';
  const semestre = ctx.par?.semilla?.ubicacionSemestral ?? ctx.pad.ubicacionSemestral;
  const nivel = await asignarNiveles(semestre);

  const pintar = () => {
    const { pad, planeacion, etapas, comp } = ctx;
    const acts = [...(planeacion.actividades || [])].sort((a, b) => a.semanaInicio - b.semanaInicio);
    const exps = planeacion.experiencias || [];
    const semanas = Math.max(Number(ctx.regla('semanas-periodo')) || 16, ...acts.map((a) => a.semanaInicio + a.duracionSemanas - 1));
    const fechas = fechasSemanas(ctx.regla('fecha-inicio-periodo'), semanas);
    const origen = (a) => (a.etapa ? `Etapa ${a.etapa}` : exps.find((x) => x.id === a.experiencia)?.nombre || '—');
    const carga = Array.from({ length: semanas }, (_, i) => acts.filter((a) => i + 1 >= a.semanaInicio && i + 1 < a.semanaInicio + a.duracionSemanas).length);
    const pico = Math.max(0, ...carga);
    const pend = sinActividad(ctx);

    cont.innerHTML = `${c.migasCampo(ctx, 'Etapas y actividades')}
    ${c.encabezado(ctx, { titulo: 'Etapas y actividades del campo', icono: 'capas' })}
    ${c.pestanasCampo(ctx, 'actividades')}
    ${c.avisoLectura(ctx)}
    <div class="con-lateral con-lateral--rea">
      <div class="pila" style="min-width:0">
        <section class="tarjeta">
          <div class="lienzo-cabeza">
            <h2 class="tarjeta__titulo" style="margin:0">${icono('nodos', 24)}Lienzo de planificación por etapas ${ui.marca('PROPUESTA_TECNICA', 'HU-35 CA4; D-01: M05 dice «fases»; son las 4 etapas de solución del problema')}</h2>
            <div class="kpi">${ui.circular(comp.pct, { tam: 'sm' })}<div><b>Completitud</b><small class="texto-3"> ${comp.completos} de ${comp.total}</small></div></div>
            <div class="lienzo-dato">${icono('lista', 20)}<b>${acts.length}</b><small>actividades</small></div>
            <div class="lienzo-dato">${icono('planta', 20)}<b>${exps.length}</b><small>experiencias</small></div>
            <div class="tablero__estado" style="padding:8px 14px"><div><small>Estado de la planeación</small><b style="font-size:17px">${esc(estadoCatalogo(pad.estado)?.nombre)}</b></div></div>
          </div>
          <div class="rejilla rejilla--4" style="margin-top:14px">${etapas.map((e) => {
            const suyas = acts.filter((a) => a.etapa === e.numero);
            const completas = suyas.filter((a) => a.completa).length;
            const avance = suyas.length ? Math.round((completas / suyas.length) * 100) : 0;
            const recursos = suyas.reduce((n, a) => n + (a.recursos || []).length, 0);
            const est = !suyas.length ? ['Pendiente', 'gris'] : completas === suyas.length ? ['Completa', 'verde'] : ['En curso', 'lila'];
            return `<article class="etapa etapa--lienzo">
              <div class="fila" style="gap:10px"><span class="etapa__num">${e.numero}</span><b>${esc(e.nombre)}</b></div>
              <small><b>Objetivo:</b> <span class="texto-3">por definir</span> ${ui.marca('INFORMACION_FALTANTE', 'El objetivo de cada etapa no está documentado en E2 RF-CADIP-009')}</small>
              <dl class="etapa__datos"><dt>${icono('lista', 15)}Actividades</dt><dd>${suyas.length}</dd><dt>${icono('capas', 15)}Recursos asociados</dt><dd>${recursos}</dd></dl>
              ${suyas.map((a) => `<a href="#/campos/${esc(pad.id)}/actividad/${esc(a.id)}?volver=actividades" class="etapa__act">${esc(a.nombre)}</a>`).join('')}
              <div class="fila" style="gap:8px"><small>Avance</small><div style="flex:1">${ui.barra(avance)}</div><b>${avance}%</b></div>
              <div class="fila fila--entre">${ui.chip(est[0], est[1])}
                ${suyas.length ? '' : `<a class="btn btn--primario btn--sm ${ctx.editable ? '' : 'sin-permiso'}" ${ctx.editable ? `href="#/campos/${esc(pad.id)}/actividad/nueva?etapa=${e.numero}&volver=actividades"` : 'aria-disabled="true"'}>${icono('mas', 14)}Asignar</a>`}</div>
            </article>`;
          }).join('')}</div>
          ${pend.length ? `<div style="margin-top:12px">${ui.aviso(`<b>Sin actividad asignada (G_C05):</b> ${pend.map(esc).join(' · ')}`, 'ambar', 'alerta')}</div>` : ''}
        </section>

        <section class="tarjeta">
          <div class="fila fila--entre">
            <div><h2 class="tarjeta__titulo" style="margin:0">${icono('calendario', 24)}Línea de tiempo de actividades (editable) ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-011 y 019; T_C11')}</h2>
            <p class="subtitulo">Bloques semanales desde la semana de inicio. ${fechas ? `Fechas desde el inicio de periodo de prueba ${esc(ctx.regla('fecha-inicio-periodo'))} ${ui.marca('REQUIERE_VALIDACION', 'D-14: periodo académico no documentado')}` : ''} La columna «Responsable» de M05 no se muestra (D-14).</p></div>
            <div class="fila" style="gap:8px"><button class="btn btn--borde btn--sm" id="editar-crono" data-editar>${icono('lapiz', 15)}Editar cronograma</button>
              <button class="btn btn--primario btn--sm" id="agregar-act" data-editar>${icono('mas', 15)}Agregar actividad</button></div>
          </div>
          <div style="margin-top:12px">${ui.lineaTiempo(acts.map((a) => ({ nombre: `${a.completa ? '✓ ' : ''}${a.nombre}`, semanaInicio: a.semanaInicio, duracion: a.duracionSemanas })), semanas, { fechas })}</div>
          <div class="tabla-contenedor" style="margin-top:14px"><table class="tabla"><thead><tr><th>Actividad</th><th>Origen</th><th>Semanas</th><th>Lugares</th><th>Recursos</th><th>Estado</th><th></th></tr></thead><tbody>
          ${acts.map((a) => `<tr><td><b>${esc(a.nombre)}</b></td><td>${a.etapa ? ui.chip(origen(a), 'verde-claro') : `<small>${esc(origen(a))}</small>`}</td>
            <td>Sem ${a.semanaInicio}${a.duracionSemanas > 1 ? `–${a.semanaInicio + a.duracionSemanas - 1}` : ''} · ${a.duracionSemanas} sem</td>
            <td><small>${(a.lugares || []).map((l) => esc(l.opcion)).join(' + ') || '—'}</small></td><td>${(a.recursos || []).length}</td>
            <td>${a.completa ? ui.chip('Completa', 'verde', 'check') : ui.chip('En curso', 'lila')}</td>
            <td class="acciones">${ui.accion('lapiz', ctx.editable ? 'Editar' : 'Ver', `data-ir="#/campos/${esc(pad.id)}/actividad/${esc(a.id)}?volver=actividades"`)}
              ${ui.accion('papelera', 'Eliminar', `data-borrar="${esc(a.id)}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</td></tr>`).join('')
            || '<tr><td colspan="7" class="tabla__vacia">Sin actividades.</td></tr>'}</tbody></table></div>
        </section>
      </div>
      <div class="pila">
        <section class="tarjeta tarjeta--compacta">
          <h3 class="tarjeta__titulo" style="font-size:16px">${icono('insignia', 20)}Nivel de desempeño</h3>
          ${pregrado ? `<div class="kpi"><div class="kpi__valor">${nivel.nivel ? `Nivel ${nivel.nivel}` : '—'}</div></div>
            <p class="subtitulo">Asignado automáticamente por la ubicación semestral (semestre ${esc(semestre)}) a las competencias habilitadas y a las experiencias. Solo lectura.
            ${nivel.nivel ? ui.marca('DOCUMENTADO', 'E2 RF-CADIP-008 y 023; T_C20') : ui.marca('INFORMACION_FALTANTE', nivel.aviso)}</p>`
            : `<p class="subtitulo">No aplica en CADI de Posgrado (rama Posgrado de G_C06) ${ui.marca('REQUIERE_VALIDACION', 'F-Q-18')}</p>`}
        </section>
        ${ctx.regla('ia-activa') ? ui.panelAsistente({ descripcion: 'Lectura del cronograma (no modifica datos, D-09).', sugerencias: [
          { icono: 'calendario', titulo: 'Carga por semana', texto: acts.length ? `Máximo ${pico} actividad(es) simultánea(s) (semana ${carga.indexOf(pico) + 1}).` : 'Sin actividades.' },
          { icono: 'lista', titulo: 'Actividades por completar', texto: `${acts.filter((a) => !a.completa).length} de ${acts.length} actividades en curso.` }] }) : ''}
        ${ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: 'CADI_CMA30 · fase C (Estructura)', tareas: [
          { id: 'T_C07', nombre: 'Solución de problema' }, { id: 'T_C08', nombre: 'Experiencias' }, { id: 'T_C09', nombre: 'Crear actividad' }, { id: 'T_C10', nombre: 'Información general e idioma' },
          { id: 'T_C11', nombre: 'Generar semanas' }, { id: 'T_C12', nombre: 'Lugares' }, { id: 'T_C14', nombre: 'Recursos' }, { id: 'T_C15', nombre: 'Software' },
          { id: 'T_C16', nombre: 'Fases 4 y 5' }, { id: 'T_C17', nombre: 'Instrumentos' }, { id: 'T_C18', nombre: 'Fases 7 y 8' }, { id: 'T_C19', nombre: 'Competencias (Pregrado)' },
          { id: 'T_C20', nombre: 'Asignar niveles' }, { id: 'G_C05', nombre: '¿Quedan etapas o experiencias sin actividad?' }],
          hechas: [(planeacion.problemas || []).length ? 'T_C07' : '', exps.length ? 'T_C08' : '', acts.length ? 'T_C09' : '', pend.length ? '' : 'G_C05'].filter(Boolean) })}
      </div>
    </div>`;
    c.montarNavegacion(cont);
    c.bloquear(cont, ctx);
    cont.querySelector('#editar-crono').addEventListener('click', () => editarCronograma());
    cont.querySelector('#agregar-act').addEventListener('click', () => elegirOrigen());
    cont.querySelectorAll('[data-borrar]').forEach((b) => b.addEventListener('click', () => borrar(b.dataset.borrar)));
  };

  /** HU-27 CA3: cambiar semana de inicio y duración; regenera los bloques (T_C11). */
  function editarCronograma() {
    const acts = [...(ctx.planeacion.actividades || [])].sort((a, b) => a.semanaInicio - b.semanaInicio);
    const m = ui.modal({ titulo: 'Editar cronograma', ancho: true, cuerpo: `<div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Actividad</th><th>Semana de inicio</th><th>Duración (semanas)</th></tr></thead><tbody>
      ${acts.map((a) => `<tr><td>${esc(a.nombre)}</td><td><input class="control" type="number" min="1" step="1" data-ini="${esc(a.id)}" value="${a.semanaInicio}" style="max-width:110px"></td>
        <td><input class="control" type="number" min="1" step="1" data-dur="${esc(a.id)}" value="${a.duracionSemanas}" style="max-width:110px"></td></tr>`).join('')}</tbody></table></div>
      <p class="subtitulo" style="margin-top:8px">Al guardar se regeneran los bloques semanales de cada actividad y se conservan los registros de las semanas que siguen existiendo.</p>`,
    pie: '<button class="btn btn--borde" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok">Guardar cronograma</button>' });
    m.elemento.querySelector('#ok').addEventListener('click', async () => {
      let nuevas;
      try { nuevas = (ctx.planeacion.actividades || []).map((a) => {
        const ini = Number(m.elemento.querySelector(`[data-ini="${a.id}"]`).value); const dur = Number(m.elemento.querySelector(`[data-dur="${a.id}"]`).value);
        if (!(Number.isInteger(ini) && ini >= 1 && Number.isInteger(dur) && dur >= 1)) throw new Error(a.nombre);
        const previos = Object.fromEntries((a.bloques || []).map((b) => [b.semana, b.registro]));
        return { ...a, semanaInicio: ini, duracionSemanas: dur, bloques: generarSemanas({ semanaInicio: ini, duracionSemanas: dur }).map((b) => ({ ...b, registro: previos[b.semana] || '' })) };
      }); } catch (err) { ui.toast(`«${err.message}»: semana de inicio y duración deben ser enteros mayores o iguales a 1.`, 'error'); return; }
      await c.guardarPlaneacion(ctx, { actividades: nuevas });
      m.cerrar(); pintar(); ui.toast('Cronograma actualizado y bloques semanales regenerados (T_C11).');
    });
  }

  /** «Agregar actividad»: elige la etapa libre o la experiencia de origen (HU-25 CA1 y CA2). */
  function elegirOrigen() {
    const acts = ctx.planeacion.actividades || [];
    const libres = ctx.etapas.filter((e) => !acts.some((a) => a.etapa === e.numero));
    const exps = ctx.planeacion.experiencias || [];
    const m = ui.modal({ titulo: 'Agregar actividad', cuerpo: `<p class="subtitulo">Una única actividad por etapa del problema; una o varias por experiencia (RF-CADIP-009 y 024).</p>
      <div class="pila" style="gap:8px">${libres.map((e) => `<a class="opcion-mini" href="#/campos/${esc(ctx.pad.id)}/actividad/nueva?etapa=${e.numero}&volver=actividades">${icono('bandera', 18)}<span><b>Etapa ${e.numero}: ${esc(e.nombre)}</b><small>Sin actividad</small></span></a>`).join('')}
      ${exps.map((x) => `<a class="opcion-mini" href="#/campos/${esc(ctx.pad.id)}/actividad/nueva?experiencia=${esc(x.id)}&volver=actividades">${icono('planta', 18)}<span><b>${esc(x.nombre)}</b><small>Experiencia · ${acts.filter((a) => a.experiencia === x.id).length} actividades</small></span></a>`).join('')}
      ${!libres.length && !exps.length ? '<p class="texto-3">Todas las etapas tienen actividad. Registre una experiencia en «Problema / Experiencia» para agregar más.</p>' : ''}</div>` });
    m.elemento.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => m.cerrar()));
  }

  function borrar(actId) {
    const a = (ctx.planeacion.actividades || []).find((x) => x.id === actId);
    const m = ui.modal({ titulo: 'Eliminar actividad', cuerpo: `<p>¿Eliminar «${esc(a.nombre)}» con sus bloques semanales y recursos?</p>`,
      pie: '<button class="btn btn--borde" data-cerrar>Cancelar</button><button class="btn btn--peligro" id="ok">Eliminar</button>' });
    m.elemento.querySelector('#ok').addEventListener('click', async () => {
      await c.guardarPlaneacion(ctx, { actividades: ctx.planeacion.actividades.filter((x) => x.id !== actId) });
      m.cerrar(); pintar(); ui.toast('Actividad eliminada.');
    });
  }

  pintar();
}
