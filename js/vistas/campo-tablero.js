/**
 * HU-16 CA2 a CA9. Tablero del campo (M01): ruta del campo, completitud, estado, etapas de solución
 * del problema (D-01), pestañas, estructura del campo, mapa de relaciones e indicadores (D-11).
 */
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { bitacora, estado as estadoCatalogo } from '../flujo/maquina-estados.js';
import * as ui from '../componentes/ui.js';
import * as c from './campo-comun.js';
import { finalizar } from './campo-finalizar.js';

/** Ruta del campo (CA3): tres tramos con los estados reales del catálogo. */
const TRAMOS = [
  { id: 'planeacion', nombre: 'Planeación', estados: ['EN_EDICION', 'OBSERVADO'] },
  { id: 'revision', nombre: 'En revisión', estados: ['EN_REVISION', 'EN_REVISION_OBS'] },
  { id: 'aprobado', nombre: 'Aprobado', estados: ['APROBADO', 'APROBADO_FACULTAD', 'APROBADO_EFAD', 'APROBADO_VIRTUALIZADO'] },
];

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const { pad, planeacion, apartados, etapas, comp } = ctx;
  const bit = await bitacora(pad.id);
  const ultima = bit.length ? bit.reduce((a, b) => (a.fecha > b.fecha ? a : b)).fecha : pad.fechaActualizacion;
  const actualizacion = [ultima, planeacion.fechaActualizacion].filter(Boolean).sort().pop();
  // «Aprobado–Virtualizado» cierra el flujo: los tres tramos quedan completados (HU-46 CA2).
  const iTramo = pad.estado === 'APROBADO_VIRTUALIZADO' ? TRAMOS.length : Math.max(0, TRAMOS.findIndex((t) => t.estados.includes(pad.estado)));
  const est = estadoCatalogo(pad.estado);
  const proxima = comp.pendientes[0];

  const tramo = (t, i) => {
    const estadoT = i < iTramo ? ['Completado', 'verde'] : i === iTramo ? ['En curso', 'lila'] : ['Pendiente', 'gris'];
    const detalle = t.estados.map((e) => estadoCatalogo(e)?.nombre).join(', ');
    return `<li class="ruta__paso ruta__paso--${i < iTramo ? 'hecho' : i === iTramo ? 'actual' : 'pendiente'}" title="Estados del catálogo: ${esc(detalle)}${i === iTramo ? `. Estado actual: ${esc(est?.nombre)}` : ''}">
      <span class="ruta__punto">${i < iTramo ? icono('check', 14) : ''}</span>
      <div><div class="fila fila--entre"><b>${t.nombre}</b>${ui.chip(estadoT[0], estadoT[1])}</div>
      <p class="subtitulo">${i === iTramo ? `Estado actual: ${esc(est?.nombre)}` : `Estados: ${esc(detalle)}`}</p>
      ${t.id === 'planeacion' ? `<div class="fila" style="gap:8px">${ui.barra(i < iTramo ? 100 : comp.pct)}<b class="texto-verde">${i < iTramo ? 100 : comp.pct}%</b></div>` : ''}</div></li>`;
  };

  const fila = (a) => {
    const ok = c.COMPLETO[a.clave]?.(planeacion, etapas);
    const disponible = a.incremento && a.incremento <= c.INCREMENTO;
    const nObs = c.obsPendientes(ctx, [a.clave]).length;
    const marcaObs = nObs ? `<span class="estructura__obs" title="${nObs} observación(es) del revisor sin atender">${icono('alerta', 16)}</span>` : '';
    const marcaEstado = a.incremento == null ? `<span title="${esc(a.nota)}">${ui.chip('Fuera del alcance', 'gris')}</span>`
      : ok ? `<span class="estructura__ok" title="Completo">${icono('checkCirculo', 20)}</span>`
        : `<span class="estructura__pend" title="${a.obligatorio ? 'Obligatorio pendiente' : 'Opcional'}"></span>`;
    const nombre = `${icono(a.icono, 18)}<span>${esc(a.nombre)}${a.obligatorio || a.incremento == null ? '' : ` <small class="texto-3">(${a.clave === 'contexto' ? 'consulta' : 'opcional'})</small>`}</span>`;
    return `<li>${disponible ? `<a href="#/campos/${esc(pad.id)}/${esc(a.ruta)}">${nombre}${marcaObs}</a>`
      : `<span class="estructura__off" title="${esc(a.incremento ? `Se construye en el Incremento ${a.incremento}` : a.nota)}">${nombre}</span>`}${marcaEstado}</li>`;
  };
  const grupos = [...new Set(apartados.map((a) => a.etapa))];

  const actividadesPorEtapa = (n) => (planeacion.actividades || []).filter((a) => a.etapa === n).length;
  const nRecursos = (planeacion.actividades || []).reduce((n, a) => n + (a.recursos || []).length, 0);
  const nActividades = (planeacion.actividades || []).length;

  cont.innerHTML = `${c.migasCampo(ctx)}${c.encabezado(ctx)}
  <div class="tablero">
    <aside class="pila tablero__lado">
      <section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo">Ruta del campo</h3>
        <p class="subtitulo">Proceso de planeación, revisión y aprobación del campo.</p>
        <ol class="ruta">${TRAMOS.map(tramo).join('')}</ol>
      </section>
      <section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo">Estructura del campo ${ui.marca('PROPUESTA_TECNICA', apartados[0]?.notaEstado)}</h3>
        ${grupos.map((g) => `<p class="estructura__grupo">${esc(g)}</p><ul class="estructura">${apartados.filter((a) => a.etapa === g).map(fila).join('')}</ul>`).join('')}
      </section>
    </aside>
    <div class="pila" style="min-width:0">
      <section class="tarjeta tablero__resumen">
        <div class="kpi">${ui.circular(0, { color: 'var(--borde-fuerte)' }).replace('<b>0%</b>', '<b style="font-size:13px;color:var(--texto-3)">Por definir</b>')}
          <div><p class="kpi__titulo">Avance general del campo</p><p class="subtitulo">Fórmula no documentada ${ui.marca('PROPUESTA_TECNICA', 'D-11: solo se calcula la completitud')}</p></div></div>
        <div class="kpi"><span class="enc-campo__icono" style="width:52px;height:52px">${icono('checkCirculo', 26)}</span>
          <div style="flex:1"><p class="kpi__titulo">Completitud de la planeación</p><div class="kpi__valor" data-completitud>${comp.pct}%</div>
          <p class="subtitulo">${comp.completos} de ${comp.total} apartados obligatorios</p>${ui.barra(comp.pct)}</div></div>
        <div class="tablero__estado"><span>${icono('insignia', 34)}</span><div><small>Estado del campo</small><b>${esc(est?.nombre || pad.estado)}</b>
          <small>Última actualización: ${fmtFecha(actualizacion)}</small></div></div>
      </section>

      <section class="tarjeta">
        <div class="fila fila--entre"><h3 class="tarjeta__titulo" style="margin:0">Etapas de solución del problema ${ui.marca('CONTRADICCION_DOCUMENTAL', 'D-01: el mockup muestra otros nombres; se usan los de E2 RF-CADIP-009. Las 9 fases de la MCA tienen su propia pestaña.')}</h3>
        <a class="btn btn--suave btn--sm" href="#/campos/${esc(pad.id)}/fases">${icono('nodos', 16)}Fases de la MCA</a></div>
        <div class="rejilla rejilla--4" style="margin-top:12px">${etapas.map((e) => `<article class="etapa">
          <div class="fila" style="gap:10px"><span class="etapa__num">${e.numero}</span><b>${esc(e.nombre)}</b></div>
          <div class="fila fila--entre etapa__pie">${ui.chip(actividadesPorEtapa(e.numero) ? 'Con actividades' : 'Sin actividades', actividadesPorEtapa(e.numero) ? 'verde' : 'gris')}
          <a href="#/campos/${esc(pad.id)}/actividades">${actividadesPorEtapa(e.numero)} actividad${actividadesPorEtapa(e.numero) === 1 ? '' : 'es'} ${icono('chevronDerecha', 14)}</a></div></article>`).join('')}</div>
      </section>

      ${c.pestanasCampo(ctx, '')}

      <div class="tablero__abajo">
        ${ctx.regla('ia-activa') ? ui.panelAsistente({
          descripcion: 'Sugerencias calculadas a partir de los apartados pendientes de la planeación.',
          sugerencias: comp.pendientes.length
            ? [{ icono: 'documento', titulo: 'Apartados pendientes', texto: `Complete ${comp.pendientes.length} apartado(s): ${comp.pendientes.map((a) => a.nombre).join(', ')}.` }]
            : [{ icono: 'checkCirculo', titulo: 'Planeación completa', texto: 'Todos los apartados obligatorios están completos.' }],
        }) : ''}
        <section class="tarjeta tarjeta--compacta">
          <h3 class="tarjeta__titulo">${icono('nodos', 20)}Mapa de relaciones del campo</h3>
          <div class="mapa">
            <div class="mapa__nodo mapa__nodo--rea">${icono('capas', 22)}<b>REA</b><span>(${(planeacion.rea || []).length})</span></div>
            <div class="mapa__nodo mapa__nodo--act">${icono('lista', 22)}<b>Actividades</b><span>(${nActividades})</span></div>
            <div class="mapa__centro">${icono('campo', 26)}<b>Campo ${esc(pad.tipoCampo || 'CADI')}</b></div>
            <div class="mapa__nodo mapa__nodo--rec">${icono('libro', 22)}<b>Recursos</b><span>(${nRecursos})</span></div>
            <div class="mapa__nodo mapa__nodo--evi" title="Fuera del alcance (D-12)">${icono('imagen', 22)}<b>Evidencias</b><span>fuera del alcance</span></div>
          </div>
        </section>
        <section class="tarjeta tarjeta--compacta">
          <h3 class="tarjeta__titulo">${icono('barras', 20)}Indicadores del campo ${ui.marca('PROPUESTA_TECNICA', 'D-11: fórmulas no documentadas')}</h3>
          ${[['usuarios', 'Colaboración', 'Participación del equipo'], ['capas', 'Trazabilidad', 'Registro y versiones'], ['insignia', 'Calidad de datos', 'Consistencia y completitud']].map(([ic, t, s]) =>
            `<div class="indicador">${icono(ic, 22)}<div><b>${t}</b><small>${s}</small></div><span class="texto-3">por definir</span></div>`).join('')}
          <div class="indicador indicador--accion">${icono('checkCirculo', 22)}<div><b>Próxima acción</b><small>${!ctx.editable ? esc(ctx.motivo) : proxima ? esc(proxima.nombre) : 'Planeación completa: finalícela para enviarla a revisión'}</small></div>
            <div class="fila" style="gap:6px;justify-content:flex-end">
            ${ctx.editable && proxima ? (proxima.incremento <= c.INCREMENTO ? `<a class="btn btn--suave btn--sm" href="#/campos/${esc(pad.id)}/${esc(proxima.ruta)}">Realizar ahora ${icono('chevronDerecha', 14)}</a>`
              : `<span class="texto-3" title="Se construye en el Incremento ${proxima.incremento}">Incremento ${proxima.incremento}</span>`) : ''}
            ${ctx.editable ? `<button class="btn btn--primario btn--sm" data-finalizar>${icono('enviar', 14)}Finalizar planeación</button>` : ''}</div></div>
        </section>
      </div>
    </div>
  </div>`;
  c.montarNavegacion(cont);
  cont.querySelector('[data-finalizar]')?.addEventListener('click', () => finalizar(ctx, () => render(cont, { id })));
}
