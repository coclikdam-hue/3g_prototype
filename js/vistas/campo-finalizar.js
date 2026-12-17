/**
 * HU-38. Finalizar la planeación y validar apartados obligatorios.
 * BPMN CADI_CMA30: T_C23 (finalizar) → T_C24 cma.planeacion.validar-finalizacion → G_C11
 * (¿hay pendientes?) → T_C25 (completar) o T_D01 cma.estado.en-revision.
 * Fuentes: E2 RF-CADIP-026, RF-CADIPOS-022; E1 RF-CADIP-034, RF-CADIPOS-037; E7 42:52–43:20 y 47:53.
 */
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { perfilActivo } from '../nucleo/sesion.js';
import { cambiarEstado, estado as estadoCatalogo } from '../flujo/maquina-estados.js';
import { validarFinalizacion, validarRea } from '../servicios/planeacion.js';
import * as c from './campo-comun.js';

/** Detalle de lo que falta en cada apartado, para que el modal sea accionable (CA1). */
function detalle(clave, ctx) {
  const p = ctx.planeacion;
  switch (clave) {
    case 'rea': {
      const v = validarRea(p.rea || []);
      return (p.rea || []).length ? [`Los REA específicos suman ${v.total} %; deben sumar 100 % (RF-CADIP-004).`] : ['No hay REA específicos.'];
    }
    case 'fasesMca': return [`Faltan ${[2, 3, 4, 5, 6, 7, 8, 9].filter((n) => !String(p.fasesMca?.[n] || '').trim()).map((n) => `fase ${n}`).join(', ')}.`];
    case 'problema': return [c.NIVEL(ctx.pad) === 'Posgrado' ? 'Registre al menos una solución de problema (E1 RF-CADIPOS-016).' : 'Registre al menos una solución de problema.'];
    case 'actividades': {
      const acts = p.actividades || [];
      const sinAct = ctx.etapas.filter((e) => !acts.some((a) => a.etapa === e.numero)).map((e) => `Etapa ${e.numero} «${e.nombre}» sin actividad.`);
      const incompletas = acts.filter((a) => !a.completa).map((a) => `Actividad «${a.nombre || 'sin nombre'}» con campos obligatorios pendientes.`);
      return [...sinAct, ...incompletas];
    }
    case 'acciones': return c.pendientesAcciones(p);
    default: return [];
  }
}

/** T_C24: valida apartados obligatorios y la regla configurable de mínimos (CA2, CA3). */
export function validar(ctx) {
  const obligatorios = ctx.apartados.filter((a) => a.obligatorio && a.incremento);
  const r = validarFinalizacion(ctx.planeacion, obligatorios.map((a) => ({ ...a, completo: (p) => c.COMPLETO[a.clave](p, ctx.etapas) })));
  const pendientes = obligatorios.filter((a) => r.pendientes.includes(a.nombre)).map((a) => ({ ...a, detalle: detalle(a.clave, ctx) }));
  if (ctx.regla('minimos-problema-experiencias')) {
    const p = ctx.planeacion; const det = [];
    if ((p.problemas || []).length < 1) det.push('Mínimo una solución de problema.');
    if ((p.experiencias || []).length < 2) det.push(`Mínimo dos experiencias formativas (hay ${(p.experiencias || []).length}).`);
    if (det.length) pendientes.push({ clave: 'minimos', nombre: 'Regla de mínimos (problema y experiencias)', etapa: 'Estructura', ruta: 'problema', detalle: det, regla: true });
  }
  return pendientes;
}

/**
 * T_C23: abre el modal de pendientes (G_C11 Sí → T_C25) o confirma y cambia el estado (T_D01).
 * @param {object} ctx contexto de campo-comun.cargar
 * @param {() => void} alTerminar se llama después del cambio de estado
 */
export function finalizar(ctx, alTerminar) {
  const pendientes = validar(ctx);
  const id = ctx.pad.id;
  if (pendientes.length) {
    const grupos = [...new Set(pendientes.map((a) => a.etapa))];
    const m = ui.modal({
      titulo: 'Apartados pendientes', ancho: true,
      cuerpo: `${ui.aviso(`No se puede enviar a revisión: hay ${pendientes.length} apartado(s) pendiente(s). Complételos y vuelva a finalizar (T_C25).`, 'ambar', 'alerta')}
        ${grupos.map((g) => `<h4 class="pend-grupo">${esc(g)}</h4><ul class="pend-lista">${pendientes.filter((a) => a.etapa === g).map((a) => `<li>
          <div class="fila fila--entre"><b>${esc(a.nombre)}</b>${a.regla ? ui.marca('REQUIERE_VALIDACION', 'Regla configurable en data/catalogos/reglas.json (F-Q-12)') : ''}
          <a class="btn btn--suave btn--sm" href="#/campos/${esc(id)}/${esc(a.ruta)}" data-cerrar>Ir al apartado ${icono('chevronDerecha', 14)}</a></div>
          ${a.detalle.length ? `<ul class="pend-detalle">${a.detalle.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`).join('')}
        <p class="subtitulo" style="margin-top:12px">Validación de apartados ${ui.marca('REQUIERE_VALIDACION', 'Lista de obligatorios derivada de HU-38 CA2; regla de mínimos F-Q-12')} · cma.planeacion.validar-finalizacion (T_C24)</p>`,
      pie: '<button class="btn btn--primario" data-cerrar>Entendido</button>',
    });
    return { ok: false, pendientes, modal: m };
  }
  const destino = ctx.pad.estado === 'OBSERVADO' ? 'EN_REVISION_OBS' : 'EN_REVISION';
  const m = ui.modal({
    titulo: 'Finalizar planeación',
    cuerpo: `${ui.aviso('Todos los apartados obligatorios están completos.', '', 'checkCirculo')}
      <p>Al confirmar, el PAD pasa a <b>«${esc(estadoCatalogo(destino)?.nombre)}»</b> y la edición queda bloqueada hasta que un revisor lo observe (E7 47:53).</p>
      ${c.obsPendientes(ctx).length ? ui.aviso(`Quedan ${c.obsPendientes(ctx).length} observación(es) sin marcar como atendidas. Puede enviar igual; el revisor las verá.`, 'ambar', 'alerta') : ''}
      <p class="subtitulo">Paso automático a «En revisión» ${ui.marca('REQUIERE_VALIDACION', 'F-Q-03')}. La confirmación previa es una propuesta técnica del prototipo.</p>`,
    pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok-finalizar">Enviar a revisión</button>',
  });
  m.elemento.querySelector('#ok-finalizar').addEventListener('click', async () => {
    const r = await cambiarEstado(ctx.pad, destino, perfilActivo(), { comentario: 'Planeación finalizada y enviada a revisión (T_C23, T_D01)' });
    m.cerrar();
    if (!r.ok) { ui.toast(r.motivo, 'error', 6000); return; }
    ui.toast('La planeación fue enviada a revisión.', 'ok', 5000);
    alTerminar?.();
  });
  return { ok: true, modal: m };
}
