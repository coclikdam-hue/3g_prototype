/**
 * HU-22. «Así vivimos las fases de la Metodología Campo de Aprendizaje (MCA)».
 * Fase 1 con texto predeterminado no editable; fases 2 a 9 obligatorias (E2 RF-CADIP-006;
 * RF-CADIPOS-006; E1 RF-CADIPOS-012 a 014). BPMN CADI T_C06. Sin mockup específico (D-01).
 */
import * as repo from '../datos/repositorio.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as c from './campo-comun.js';
import { pasosPlaneacion } from './campo-pad.js';

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const fases = (await repo.listar('fasesMca')).sort((a, b) => a.numero - b.numero);
  const { pad, planeacion } = ctx;
  const textos = planeacion.fasesMca || {};
  const editables = fases.filter((f) => f.editable);
  const hechas = () => editables.filter((f) => String(cont.querySelector(`[data-fase="${f.numero}"]`)?.value ?? textos[f.numero] ?? '').trim()).length;

  cont.innerHTML = `${c.migasCampo(ctx, 'Fases de la MCA')}
  ${c.encabezado(ctx, { titulo: 'Fases de la Metodología Campo de Aprendizaje', icono: 'nodos' })}
  ${c.pestanasCampo(ctx, 'fases')}
  <div class="con-lateral con-lateral--izq" style="margin-top:16px">
    ${pasosPlaneacion(ctx, 'fasesMca')}
    <div class="pila" style="min-width:0">
      ${c.avisoLectura(ctx)}
      <section class="tarjeta">
        <div class="fila fila--entre">
          <div><h2 class="tarjeta__titulo" style="margin:0">${icono('nodos', 24)}Así vivimos las fases de la MCA ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-006 (p. 19); RF-CAIG-006 (nombres de las nueve fases)')}</h2>
          <p class="subtitulo">Describa cómo se vive cada fase en el campo. La Fase 1 es predeterminada; las fases 2 a 9 son obligatorias.</p></div>
          <div class="fila" style="gap:10px"><b id="cuenta"></b><div style="width:140px" id="barra-fases"></div></div>
        </div>
        <form id="f-fases" novalidate>
          <ol class="fases">${fases.map((f) => `<li class="fase ${f.editable ? '' : 'fase--fija'}">
            <span class="fase__num">${f.numero}</span>
            <div class="campo" style="flex:1;margin:0">
              <label for="fase-${f.numero}">${esc(f.nombre)}${f.obligatoria ? '<span class="obligatorio"></span>' : ''}
                ${f.editable ? '<span data-estado-fase></span>' : `${ui.chip('Predeterminada', 'gris', 'candado')} ${ui.marca('INFORMACION_FALTANTE', f.notaTexto || 'Q-HU-03')}`}</label>
              ${f.editable
                ? `<textarea class="control" id="fase-${f.numero}" rows="3" data-fase="${f.numero}" data-obligatorio data-editar
                    placeholder="Describa cómo se vive la fase «${esc(f.nombre)}» en este campo">${esc(textos[f.numero] || '')}</textarea>`
                : `<div class="control control--lectura">${esc(f.textoPredeterminado)}</div>`}
            </div></li>`).join('')}</ol>
        </form>
      </section>
      <div class="acciones-pie" style="margin-top:0">
        <a class="btn btn--borde" href="#/campos/${esc(pad.id)}/rea">${icono('flecha', 18, 'ico--girar')}Anterior</a>
        <span style="flex:1"></span>
        <button class="btn btn--borde" id="borrador" data-editar>${icono('guardar', 18)}Guardar borrador</button>
        <button class="btn btn--primario" id="guardar" data-editar>${icono('check', 18)}Guardar fases</button>
        <a class="btn btn--suave" href="#/campos/${esc(pad.id)}">Ir al tablero ${icono('flecha', 18)}</a>
      </div>
    </div>
  </div>`;
  c.montarNavegacion(cont);
  c.bloquear(cont, ctx);

  const actualizar = () => {
    const n = hechas();
    cont.querySelector('#cuenta').textContent = `${n} de ${editables.length} fases descritas`;
    cont.querySelector('#barra-fases').innerHTML = ui.barra(Math.round((n / editables.length) * 100));
    cont.querySelectorAll('[data-fase]').forEach((t) => {
      t.closest('.campo').querySelector('[data-estado-fase]').innerHTML = t.value.trim() ? ui.chip('Descrita', 'verde', 'check') : ui.chip('Pendiente', 'ambar');
    });
  };
  cont.querySelectorAll('[data-fase]').forEach((t) => t.addEventListener('input', actualizar));
  actualizar();

  const leer = () => Object.fromEntries([...cont.querySelectorAll('[data-fase]')].map((t) => [t.dataset.fase, t.value.trim()]));
  cont.querySelector('#borrador').addEventListener('click', async () => {
    await c.guardarPlaneacion(ctx, { fasesMca: leer() });
    ui.toast('Borrador de las fases guardado.');
    await render(cont, { id });
  });
  cont.querySelector('#guardar').addEventListener('click', async () => {
    const pend = ui.validarFormulario(cont.querySelector('#f-fases'));
    await c.guardarPlaneacion(ctx, { fasesMca: leer() });
    if (pend.length) { ui.toast(`Se guardó, pero faltan ${pend.length} fase(s) por describir.`, 'aviso'); return; }
    await render(cont, { id });
    const etapa = ctx.apartados.filter((a) => a.etapa === 'Este es tu CADI' && a.obligatorio);
    const completa = etapa.every((a) => c.COMPLETO[a.clave](ctx.planeacion, ctx.etapas));
    ui.toast(completa ? 'Fases guardadas. La etapa «Este es tu CADI» está completa.' : `Fases guardadas. En «Este es tu CADI» falta: ${etapa.filter((a) => !c.COMPLETO[a.clave](ctx.planeacion, ctx.etapas)).map((a) => a.nombre).join(', ')}.`, completa ? 'ok' : 'aviso', 5000);
  });
}
