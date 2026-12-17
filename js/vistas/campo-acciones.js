/**
 * HU-36 y HU-37. Acciones formativas del CADI: postulado de Persona Transhumana, mínimo dos mejoras
 * y transformaciones (G_C08). Incluye «Finalizar planeación» (HU-38).
 * BPMN CADI_CMA30: T_C21, G_C08, T_C22, T_C23. Sin mockup específico.
 * Fuentes: E2 RF-CADIP-025 (p. 24), RF-CADIPOS-021 (p. 28); E1 RF-CADIP-031 a 033, RF-CADIPOS-034 a 036.
 */
import * as repo from '../datos/repositorio.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as c from './campo-comun.js';
import { finalizar, validar } from './campo-finalizar.js';

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const [postulados, mejoras] = await Promise.all([repo.listar('postulados'), repo.listar('mejoras')]);
  const { pad } = ctx;
  const a = c.acciones(ctx.planeacion);
  const pendFinal = validar(ctx);

  cont.innerHTML = `${c.migasCampo(ctx, 'Acciones formativas')}
  ${c.encabezado(ctx, { titulo: 'Acciones formativas', icono: 'planta' })}
  ${c.pestanasCampo(ctx, 'acciones')}
  <div class="con-lateral" style="margin-top:16px">
    <div class="pila" style="min-width:0">
      ${c.avisoLectura(ctx)}
      <form id="f-acciones" class="pila" novalidate>
        <section class="tarjeta">
          <h2 class="tarjeta__titulo">${icono('usuario', 22)}Persona Transhumana ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-025; RF-CADIPOS-021; E1 RF-CADIPOS-034')}</h2>
          <p class="subtitulo">Seleccione el postulado de Persona Transhumana asociado a comportamientos que orienta el campo (T_C21).</p>
          <div class="campo">
            <label for="postulado">Postulado de Persona Transhumana<span class="obligatorio"></span> ${ui.marca('INFORMACION_FALTANTE', 'Catálogo de postulados con valores de prueba (Q-4.2-05)')}</label>
            <select class="control" id="postulado" data-obligatorio data-editar>
              <option value="">Seleccione…</option>
              ${postulados.map((p) => `<option value="${esc(p.id)}" ${a.postulado === p.id ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}
            </select>
            <p class="ayuda" id="comportamientos"></p>
          </div>
        </section>

        <section class="tarjeta">
          <div class="fila fila--entre"><h2 class="tarjeta__titulo" style="margin:0">${icono('chispa', 22)}Mejoras de aprendizaje
            ${ui.marca('DOCUMENTADO', 'E1 RF-CADIP-032 y RF-CADIPOS-035: «seleccionar las mejoras de aprendizaje aplicables». E2 RF-CADIP-025 dice «registrar». Decisión del 17-12-2026: como el profesor elige de una lista, se usa «seleccionar».')}</h2>
            <span id="cuenta-mejoras"></span></div>
          <p class="subtitulo">Seleccione como mínimo ${c.MIN_MEJORAS} mejoras (RF-CADIP-025).</p>
          <ul class="lista-checks">${mejoras.map((m) => `<li><label class="check"><input type="checkbox" name="mejora" value="${esc(m.id)}" data-editar ${a.mejoras.includes(m.id) ? 'checked' : ''}>
            <span>${esc(m.nombre)}</span></label></li>`).join('')}</ul>
          <p class="ayuda">${ui.marca('INFORMACION_FALTANTE', 'Catálogo de mejoras con valores de prueba (Q-4.2-05)')}</p>
        </section>

        <section class="tarjeta">
          <h2 class="tarjeta__titulo">${icono('sincronizar', 22)}Transformaciones ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-025; E1 RF-CADIPOS-036; G_C08')}</h2>
          <fieldset class="campo" style="border:0;padding:0;margin:0">
            <legend>¿Se generan transformaciones?<span class="obligatorio"></span></legend>
            <div class="fila" style="gap:18px">
              <label class="check"><input type="radio" name="transforma" value="si" data-editar ${a.generaTransformacion === true ? 'checked' : ''}><span>Sí</span></label>
              <label class="check"><input type="radio" name="transforma" value="no" data-editar ${a.generaTransformacion === false ? 'checked' : ''}><span>No</span></label>
            </div>
          </fieldset>
          <div id="bloque-transformacion" class="pila" style="margin-top:12px" ${a.generaTransformacion === true ? '' : 'hidden'}>
            <fieldset class="campo" style="border:0;padding:0;margin:0">
              <legend>Tipo de transformación<span class="obligatorio"></span></legend>
              <div class="fila" style="gap:18px">
                <label class="check"><input type="radio" name="tipo" value="INDIVIDUAL" data-editar ${a.tipoTransformacion === 'INDIVIDUAL' ? 'checked' : ''}><span>Individual</span></label>
                <label class="check"><input type="radio" name="tipo" value="COLECTIVA" data-editar ${a.tipoTransformacion === 'COLECTIVA' ? 'checked' : ''}><span>Colectiva</span></label>
              </div>
            </fieldset>
            <div class="campo" style="margin:0">
              <label for="desc-transformacion">Descripción de la transformación<span class="obligatorio"></span></label>
              <textarea class="control" id="desc-transformacion" rows="4" data-editar placeholder="Describa la transformación que genera el campo">${esc(a.descripcionTransformacion)}</textarea>
            </div>
          </div>
          <p class="ayuda" style="margin-top:8px">Con «No» se ocultan el tipo y la descripción (E1 RF-CADIPOS-036).</p>
        </section>
      </form>
      <div id="pend-acciones"></div>
      <div class="acciones-pie" style="margin-top:0">
        <a class="btn btn--borde" href="#/campos/${esc(pad.id)}/actividades">${icono('flecha', 18, 'ico--girar')}Anterior</a>
        <span style="flex:1"></span>
        <button class="btn btn--borde" id="guardar" data-editar>${icono('guardar', 18)}Guardar acciones</button>
        <button class="btn btn--primario" id="finalizar" data-editar>${icono('enviar', 18)}Finalizar planeación</button>
      </div>
    </div>
    <div class="pila">
      <section class="tarjeta tarjeta--compacta">
        <h3 class="tarjeta__titulo" style="font-size:16px">${icono('checkCirculo', 20)}${ctx.editable ? 'Listo para finalizar' : 'Completitud de la planeación'}</h3>
        <div class="kpi"><div class="kpi__valor">${ctx.comp.pct}%</div><p class="subtitulo" style="margin:0">${ctx.comp.completos} de ${ctx.comp.total} apartados obligatorios</p></div>
        ${ui.barra(ctx.comp.pct)}
        ${pendFinal.length ? `<ul class="pend-mini">${pendFinal.map((p) => `<li>${icono('alerta', 14)}<a href="#/campos/${esc(pad.id)}/${esc(p.ruta)}">${esc(p.nombre)}</a></li>`).join('')}</ul>`
          : `<p class="subtitulo" style="margin-top:8px">${icono('check', 14)} Sin apartados pendientes.</p>`}
      </section>
      ${ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: 'CADI_CMA30 · fase C (cierre)', tareas: [
        { id: 'T_C21', nombre: 'Postulado y mínimo dos mejoras' }, { id: 'G_C08', nombre: '¿Se generan transformaciones?' },
        { id: 'T_C22', nombre: 'Tipo y descripción de la transformación' }, { id: 'T_C23', nombre: 'Finalizar planeación' },
        { id: 'T_C24', nombre: 'Validar apartados obligatorios' }, { id: 'G_C11', nombre: '¿Hay apartados pendientes?' }, { id: 'T_D01', nombre: 'Cambiar a «En revisión»' }],
        hechas: [a.postulado && a.mejoras.length >= c.MIN_MEJORAS ? 'T_C21' : '', a.generaTransformacion != null ? 'G_C08' : '', a.generaTransformacion === true && a.tipoTransformacion && a.descripcionTransformacion ? 'T_C22' : ''].filter(Boolean),
        actual: ['EN_REVISION', 'EN_REVISION_OBS'].includes(pad.estado) ? ['T_D01'] : [] })}
    </div>
  </div>`;
  c.montarNavegacion(cont);
  c.bloquear(cont, ctx);

  const form = cont.querySelector('#f-acciones');
  const leer = () => {
    const t = form.querySelector('[name=transforma]:checked')?.value;
    const genera = t === 'si' ? true : t === 'no' ? false : null;
    return {
      postulado: form.querySelector('#postulado').value,
      mejoras: [...form.querySelectorAll('[name=mejora]:checked')].map((x) => x.value),
      generaTransformacion: genera,
      tipoTransformacion: genera ? form.querySelector('[name=tipo]:checked')?.value || '' : '',
      descripcionTransformacion: genera ? form.querySelector('#desc-transformacion').value.trim() : '',
    };
  };
  const pintar = () => {
    const v = leer();
    const n = v.mejoras.length;
    cont.querySelector('#cuenta-mejoras').innerHTML = ui.chip(`${n} seleccionada${n === 1 ? '' : 's'} · mínimo ${c.MIN_MEJORAS}`, n >= c.MIN_MEJORAS ? 'verde' : 'ambar');
    const pos = postulados.find((p) => p.id === v.postulado);
    cont.querySelector('#comportamientos').textContent = pos ? `Comportamientos: ${pos.comportamientos}` : '';
    cont.querySelector('#bloque-transformacion').hidden = v.generaTransformacion !== true;
  };
  form.addEventListener('change', pintar);
  form.addEventListener('input', pintar);
  pintar();

  const guardar = async () => {
    const v = leer();
    await c.guardarPlaneacion(ctx, { accionesFormativas: v });
    const pend = c.pendientesAcciones(ctx.planeacion);
    return pend;
  };
  cont.querySelector('#guardar').addEventListener('click', async () => {
    const pend = await guardar();
    if (pend.length) {
      cont.querySelector('#pend-acciones').innerHTML = ui.aviso(`Se guardó como borrador. Para completar la etapa falta: ${esc(pend.join('; '))}.`, 'ambar', 'alerta');
      ui.toast(`Acciones guardadas con ${pend.length} pendiente(s).`, 'aviso');
      return;
    }
    ui.toast('Acciones formativas guardadas. La etapa está completa.');
    await render(cont, { id });
  });
  cont.querySelector('#finalizar').addEventListener('click', async () => {
    await guardar();
    finalizar(ctx, () => { location.hash = `#/campos/${pad.id}`; });
  });
}
