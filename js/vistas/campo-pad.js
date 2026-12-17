/**
 * HU-18. PAD: justificación y prerrequisitos registrados (M03 paso «Justificación»; M02 campo).
 * E2 RF-CADIP-002 (p. 18); RF-CADIPOS-002; E1 RF-CADIPOS-004 y 005. BPMN CADI T_C02.
 * Los 7 pasos de M03 se agrupan en las etapas documentadas (D-04).
 */
import * as sesion from '../nucleo/sesion.js';
import { esc, fmtFecha, esperar } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { bitacora } from '../flujo/maquina-estados.js';
import { ajustes } from '../servicios/simulador.js';
import * as ui from '../componentes/ui.js';
import * as c from './campo-comun.js';

/** Pasos de la planeación agrupados por etapa (D-04). */
export function pasosPlaneacion(ctx, actual) {
  const { apartados, planeacion, etapas, pad } = ctx;
  const grupos = [...new Set(apartados.filter((a) => a.incremento).map((a) => a.etapa))];
  return `<aside class="tarjeta tarjeta--compacta pasos-pad">
    <h3 class="tarjeta__titulo" style="font-size:17px">Pasos de la planeación ${ui.marca('REQUIERE_VALIDACION', 'D-04: los 7 pasos de M03 se agrupan en las etapas documentadas (E2 RF-CADIP-001 a 026)')}</h3>
    ${grupos.map((g) => `<p class="estructura__grupo">${esc(g)}</p><ol class="pasos-pad__lista">${apartados.filter((a) => a.etapa === g).map((a) => {
      const ok = c.COMPLETO[a.clave]?.(planeacion, etapas);
      const disp = a.incremento <= c.INCREMENTO;
      const cls = `${a.clave === actual || (a.ruta === actual && a.clave !== 'reaGeneral') ? 'actual' : ''} ${ok ? 'hecho' : ''} ${disp ? '' : 'off'}`;
      const cuerpo = `<span class="pasos-pad__num">${ok ? icono('check', 14) : icono(a.icono, 15)}</span><span>${esc(a.nombre)}</span>`;
      return `<li class="${cls}">${disp ? `<a href="#/campos/${esc(pad.id)}/${esc(a.ruta)}">${cuerpo}</a>` : `<span title="Incremento ${a.incremento}">${cuerpo}</span>`}</li>`;
    }).join('')}</ol>`).join('')}
    <div class="pasos-pad__avance"><div class="fila fila--entre"><b>${icono('checkCirculo', 18)} Avance de la planeación</b><b>${ctx.comp.pct}%</b></div>${ui.barra(ctx.comp.pct)}</div>
  </aside>`;
}

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const { pad, planeacion } = ctx;
  const max = Number(ctx.regla('justificacion-max-caracteres')) || 4000;
  const posgrado = c.NIVEL(pad) === 'Posgrado';
  const iaJust = posgrado && ctx.regla('ia-justificacion-posgrado');
  const prerreq = pad.prerrequisitos?.length ? pad.prerrequisitos : ctx.par?.semilla?.prerrequisitos || [];
  const bit = (await bitacora(pad.id)).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));

  cont.innerHTML = `${c.migasCampo(ctx, 'Plan de Aprendizaje Digital (PAD)')}
  ${c.encabezado(ctx, { titulo: 'Plan de Aprendizaje Digital — PAD', icono: 'documento' }).replace('<div class="fila" style="gap:8px">', `<div class="fila" style="gap:8px">${ui.chipDato('Campo', pad.campo)}`)}
  ${c.pestanasCampo(ctx, 'pad')}
  <div class="tres-col" style="margin-top:16px">
    ${pasosPlaneacion(ctx, 'justificacion')}
    <div class="pila" style="min-width:0">
      ${c.avisoLectura(ctx)}
      <section class="tarjeta">
        <div class="fila fila--entre"><h2 class="tarjeta__titulo" style="margin:0">${icono('documento', 24)}Plan de Aprendizaje Digital</h2>${ui.chipEstado(pad.estado)}</div>
        <div class="pad-datos">
          <div><small>${icono('lista', 15)}Código</small><b class="mono">${esc(pad.codigo)}</b></div>
          <div><small>${icono('nodos', 15)}Origen</small><b>Planeación ${esc(pad.tipoCampo || 'CADI')}</b></div>
          <div><small>${icono('calendario', 15)}Fecha de actualización</small><b>${fmtFecha(planeacion.fechaActualizacion || pad.fechaActualizacion)}</b></div>
          <div class="pad-datos__ancho"><small>${icono('usuarios', 15)}Responsables</small><div class="fila" style="gap:6px">${(pad.responsables || []).map((r) =>
            `<span class="multiple__chip">${esc(sesion.persona(r.persona)?.nombreCompleto || r.persona)}${r.rol === 'Líder' ? ' (Líder)' : ''}</span>`).join('')}</div></div>
        </div>
        <div class="fila" style="gap:14px;margin-top:14px"><b>Completitud de la planeación</b><span class="kpi__valor" style="font-size:22px">${ctx.comp.pct}%</span>
          <div style="flex:1">${ui.barra(ctx.comp.pct)}</div><small class="texto-3">${ctx.comp.completos} de ${ctx.comp.total} apartados</small></div>
      </section>

      <section class="tarjeta">
        <div class="fila fila--entre"><h2 class="tarjeta__titulo" style="margin:0">${icono('documento', 22)}Justificación ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-002 (p. 18); RF-CADIPOS-002; E1 RF-CADIPOS-004')}</h2>
          <span class="chip chip--verde-claro">Este es tu CADI</span></div>
        <form id="f-just" novalidate>
          <div class="campo" style="margin-top:12px">
            <label for="just">Justificación<span class="obligatorio"></span> <span class="subtitulo" style="font-weight:400">Pertinencia, necesidad y relevancia del campo.</span></label>
            <textarea class="control" id="just" name="justificacion" rows="8" data-obligatorio data-max="${max}" data-editar
              data-mensaje="La justificación es obligatoria para continuar (RF-CADIP-002).">${esc(planeacion.justificacion || '')}</textarea>
            <small class="campo__ayuda">Límite configurable: ${max.toLocaleString('es-CO')} caracteres ${ui.marca('REQUIERE_VALIDACION', 'D-06: valor de prueba en data/catalogos/reglas.json')}</small>
          </div>
          ${iaJust ? `<div class="fila" style="gap:10px"><button type="button" class="btn btn--lila btn--sm" id="ia-just" data-editar>${icono('chispa', 16)}Generar con IA</button>
            <small class="texto-3">${ui.marca('REQUIERE_VALIDACION', 'E1 RF-CADIPOS-005; Q-7.1-05')} Texto de prueba editable; no usa un servicio externo.</small></div>` : ''}
        </form>
        <h3 class="tarjeta__titulo" style="font-size:16px;margin-top:18px">${icono('nodos', 18)}Prerrequisitos registrados</h3>
        <div class="fila" style="gap:6px">${prerreq.length ? prerreq.map((p) => `<span class="multiple__chip">${esc(p)}</span>`).join('') : '<span class="texto-3">Sin prerrequisitos registrados en el PAD.</span>'}</div>
        <p class="subtitulo" style="margin-top:6px">Se registran al crear el PAD (HU-13) y se consultan aquí para justificar la pertinencia del campo.</p>
      </section>
      <div class="acciones-pie" style="margin-top:0">
        <a class="btn btn--borde" href="#/campos/${esc(pad.id)}/contexto">${icono('flecha', 18, 'ico--girar')}Anterior</a>
        <span style="flex:1"></span>
        <span class="texto-3" id="motivo-sig"></span>
        <button class="btn btn--borde" id="guardar" data-editar>${icono('guardar', 18)}Guardar borrador</button>
        <button class="btn btn--primario" id="siguiente">Siguiente: REA ${icono('flecha', 18)}</button>
      </div>
    </div>
    <aside class="tarjeta tarjeta--compacta">
      <h3 class="tarjeta__titulo" style="font-size:16px">${icono('historial', 20)}Versiones y cambios</h3>
      <p class="subtitulo">Historial de estados del PAD (bitácora, D-10).</p>
      ${bit.length ? `<ul class="bitacora">${bit.map((f) => `<li><div class="bitacora__cuando">${fmtFecha(f.fecha)}</div><div class="bitacora__que">${ui.chipEstado(f.estadoNuevo)}</div>
        <div class="bitacora__quien">${esc(f.comentario)} · ${esc(f.nombrePersona)}</div></li>`).join('')}</ul>` : '<p class="texto-3">Sin cambios registrados.</p>'}
    </aside>
  </div>`;
  c.montarNavegacion(cont);
  ui.montarContadores(cont);
  c.bloquear(cont, ctx);

  const ta = cont.querySelector('#just');
  const sig = cont.querySelector('#siguiente');
  const motivo = cont.querySelector('#motivo-sig');
  const revisar = () => {
    const vacia = !ta.value.trim();
    sig.disabled = ctx.editable && vacia;
    motivo.textContent = ctx.editable && vacia ? 'La justificación es obligatoria para continuar.' : '';
  };
  ta.addEventListener('input', revisar);
  revisar();
  const guardar = async () => {
    await c.guardarPlaneacion(ctx, { justificacion: ta.value.trim() });
  };
  cont.querySelector('#guardar').addEventListener('click', async () => { await guardar(); ui.toast('Borrador de la justificación guardado.'); });
  sig.addEventListener('click', async () => {
    if (ctx.editable) {
      if (ui.validarFormulario(cont.querySelector('#f-just')).length) return;
      await guardar();
    }
    location.hash = `#/campos/${pad.id}/rea`;
  });
  cont.querySelector('#ia-just')?.addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true; const t = b.innerHTML; b.innerHTML = ui.spinner('Generando…');
    await esperar(ajustes().demoraMs);
    ta.value = `[Texto de prueba generado por el asistente simulado] El campo «${pad.campo}» se justifica por su pertinencia para el programa y su relación con los prerrequisitos ${prerreq.join(', ') || 'registrados'}. Revise y ajuste este texto antes de guardar.`;
    ta.dispatchEvent(new Event('input'));
    b.innerHTML = t; b.disabled = false;
    ui.toast('Propuesta generada. Revísela y edítela antes de guardar.', 'aviso');
  });
}
