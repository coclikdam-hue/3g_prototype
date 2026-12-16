/**
 * HU-19 a HU-21. Resultados Esperados de Aprendizaje (M04).
 * REA general (E2 RF-CADIP-003), REA específicos con porcentaje que suma 100 % (RF-CADIP-004;
 * E1 RF-CADIP-010, RF-CADIPOS-011) y redacción guiada con IA simulada (RF-CADIP-005).
 * BPMN CADI: T_C03, G_C00, T_C04, T_C05 (cma.planeacion.validar-rea), G_C01.
 */
import * as repo from '../datos/repositorio.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { validarRea } from '../servicios/planeacion.js';
import { proponerRea, ESTRUCTURAS_REA } from '../servicios/asistente.js';
import * as ui from '../componentes/ui.js';
import * as c from './campo-comun.js';

const COLORES = ['#22a06b', '#3b7dd8', '#7c5cc4', '#2bb3a6', '#c98a12', '#d14343', '#5b3fa3', '#16825f'];

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const verbos = (await repo.listar('verbos')).map((v) => v.verbo);
  let orden = 'orden';

  const pintar = () => {
    const { pad, planeacion } = ctx;
    const reas = [...(planeacion.rea || [])].sort((a, b) => a.orden - b.orden);
    const vista = orden === 'contribucion' ? [...reas].sort((a, b) => b.porcentaje - a.porcentaje) : reas;
    const val = validarRea(reas);
    const ok = val.valido;
    const msg = ok ? 'La contribución suma 100 %.' : val.faltante > 0 ? `Faltan ${val.faltante} % para llegar a 100 %.` : `Sobran ${-val.faltante} %: ajuste los porcentajes.`;
    let acum = 0;
    const gradiente = reas.length ? reas.map((r, i) => { const a = acum; acum += Number(r.porcentaje); return `${COLORES[i % COLORES.length]} ${Math.min(a, 100)}% ${Math.min(acum, 100)}%`; }).join(', ') + (acum < 100 ? `, #e3e8e6 ${acum}% 100%` : '') : '#e3e8e6 0 100%';
    const g = planeacion.reaGeneral || {};
    const nAct = (cod) => (planeacion.actividades || []).filter((a) => a.rea === cod);

    cont.innerHTML = `${c.migasCampo(ctx, 'Resultados Esperados de Aprendizaje')}
    ${c.encabezado(ctx, { titulo: 'Resultados Esperados de Aprendizaje', icono: 'diana' })}
    ${c.pestanasCampo(ctx, 'rea')}
    <div class="con-lateral con-lateral--rea" style="margin-top:16px">
      <div class="pila" style="min-width:0">
        ${c.avisoLectura(ctx)}
        <div class="rea-arriba">
          <section class="tarjeta rea-general">
            <div class="rea-general__rotulo">${icono('capas', 30)}<b>REA general del campo</b></div>
            <div class="rea-general__texto">
              ${g.verbo ? `<p><b class="texto-verde">${esc(g.verbo)}</b> ${esc(g.descripcion)}</p>` : `<p class="texto-3">Sin REA general registrado.</p>`}
              <div class="fila" style="gap:8px">${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-003: verbo + descripción según el Documento Maestro del programa')}
              <button class="btn btn--suave btn--sm" id="editar-general" data-editar>${icono('lapiz', 15)}${g.verbo ? 'Editar' : 'Registrar'} REA general</button></div>
            </div>
            <ul class="rea-general__meta">
              <li>${icono('capas', 17)}Tipo: General</li>
              <li title="Se calcula de las actividades (Incremento 3)">${icono('nodos', 17)}Etapas: ${[...new Set((planeacion.actividades || []).map((a) => a.etapa))].join(', ') || '—'}</li>
              <li title="Se calcula de las actividades (Incremento 3)">${icono('lista', 17)}Actividades: ${(planeacion.actividades || []).length}</li>
            </ul>
          </section>
          <section class="tarjeta tarjeta--compacta">
            <h3 class="tarjeta__titulo" style="font-size:16px">Distribución de contribución por REA</h3>
            <div class="fila" style="gap:18px;flex-wrap:nowrap">
              <div class="dona" style="background:conic-gradient(${gradiente})"><div><b>${val.total}%</b><small>Contribución total</small></div></div>
              <ul class="leyenda">${reas.map((r, i) => `<li><span style="background:${COLORES[i % COLORES.length]}"></span>${esc(r.codigo)}<b>${r.porcentaje}%</b></li>`).join('') || '<li class="texto-3">Sin REA</li>'}</ul>
            </div>
          </section>
        </div>
        <section class="tarjeta tarjeta--compacta">
          <div class="fila" style="gap:14px;flex-wrap:nowrap">${icono('diana', 26)}<b style="white-space:nowrap">Contribución total del campo</b>
            <div style="flex:1">${ui.barra(Math.min(val.total, 100), ok ? '' : 'rojo')}</div>
            <b class="${ok ? 'texto-verde' : 'texto-rojo'}" style="font-size:20px" data-total>${val.total}%</b>
            ${ok ? ui.chip('Cumplida', 'verde', 'checkCirculo') : ui.chip('Incompleta', 'rojo', 'alerta')}</div>
          ${ok ? '' : `<div style="margin-top:10px">${ui.aviso(`${esc(msg)} La sumatoria de los porcentajes debe corresponder al 100 % (RF-CADIP-004); no se puede continuar a las fases hasta corregirla.`, 'rojo', 'alerta')}</div>`}
        </section>
        <section class="tarjeta">
          <div class="fila fila--entre" style="margin-bottom:10px">
            <h2 class="tarjeta__titulo" style="margin:0">${icono('capas', 22)}REA específicos del campo (${reas.length})</h2>
            <div class="fila" style="gap:10px">
              <label class="fila" style="gap:6px">${icono('orden', 15)}Ordenar por
                <select class="control" id="orden" style="width:auto;min-height:34px;height:34px;padding:4px 30px 4px 10px">
                  <option value="orden" ${orden === 'orden' ? 'selected' : ''}>Orden definido</option>
                  <option value="contribucion" ${orden === 'contribucion' ? 'selected' : ''}>Contribución (mayor a menor)</option></select></label>
              <button class="btn btn--primario btn--sm" id="agregar" data-editar>${icono('mas', 16)}Agregar REA</button>
            </div>
          </div>
          <div class="tabla-contenedor"><table class="tabla tabla--rea"><thead><tr><th>#</th><th>Resultado esperado de aprendizaje (REA)</th><th>Contribución</th>
            <th title="Se calcula de las actividades relacionadas (D-13)">Etapas</th><th title="Se calcula de las actividades relacionadas (D-13)">Actividades</th><th></th></tr></thead><tbody>
            ${vista.map((r) => {
              const i = reas.indexOf(r);
              return `<tr><td><span class="chip chip--verde-claro mono">${esc(r.codigo)}</span></td>
              <td><b class="texto-verde">${esc(r.verbo)}</b> ${esc(r.descripcion)}</td>
              <td style="min-width:120px"><b>${r.porcentaje}%</b>${ui.barra(r.porcentaje)}</td>
              <td>${[...new Set(nAct(r.codigo).map((a) => a.etapa))].map((e) => ui.chip(`E${e}`, 'verde-claro')).join(' ') || '<span class="texto-3">—</span>'}</td>
              <td>${icono('lista', 16)} ${nAct(r.codigo).length}</td>
              <td class="acciones" style="white-space:nowrap">
                ${ui.accion('lapiz', 'Editar', `data-edit="${i}" data-editar`)}
                ${ui.accion('chevronAbajo', 'Subir', `data-mover="${i}" data-dir="-1" data-editar ${i === 0 || orden !== 'orden' ? 'disabled' : ''}`).replace('class="btn-accion"', 'class="btn-accion btn-accion--subir"')}
                ${ui.accion('chevronAbajo', 'Bajar', `data-mover="${i}" data-dir="1" data-editar ${i === reas.length - 1 || orden !== 'orden' ? 'disabled' : ''}`)}
                ${ui.accion('papelera', 'Eliminar', `data-borrar="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}
              </td></tr>`;
            }).join('') || '<tr><td colspan="6" class="tabla__vacia">Aún no hay REA específicos. Use «Agregar REA».</td></tr>'}
            </tbody><tfoot><tr><td></td><td><b>Σ Total de contribución</b></td><td colspan="4"><b class="${ok ? 'texto-verde' : 'texto-rojo'}">${val.total}%</b></td></tr></tfoot></table></div>
          <p class="subtitulo" style="margin-top:8px">La columna «Validación» por REA de M04 se omite: no hay validación individual documentada (D-13). ${ui.marca('PROPUESTA_TECNICA', 'D-13')}</p>
        </section>
        <div class="acciones-pie" style="margin-top:0">
          <a class="btn btn--borde" href="#/campos/${esc(pad.id)}/pad">${icono('flecha', 18, 'ico--girar')}Anterior</a>
          <span style="flex:1"></span>
          ${ok ? '' : `<span class="texto-rojo">${esc(msg)}</span>`}
          <button class="btn btn--primario" id="continuar" ${ok || !ctx.editable ? '' : 'disabled'}>Continuar a fases MCA ${icono('flecha', 18)}</button>
        </div>
      </div>
      ${ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: 'CADI_CMA30 · fase C', tareas: [
        { id: 'T_C03', nombre: 'Registrar REA general' }, { id: 'G_C00', nombre: '¿Agregar REA específico?' }, { id: 'T_C04', nombre: 'Registrar REA específico y porcentaje' },
        { id: 'T_C05', nombre: 'Validar suma 100 % (cma.planeacion.validar-rea)' }, { id: 'G_C01', nombre: '¿Suma 100 %?' }],
        hechas: [g.verbo ? 'T_C03' : '', reas.length ? 'T_C04' : '', ok ? 'T_C05' : '', ok ? 'G_C01' : ''].filter(Boolean), actual: ok ? [] : ['T_C05', 'G_C01'] })}
    </div>`;
    c.montarNavegacion(cont);
    c.bloquear(cont, ctx);
    cont.querySelector('#orden').addEventListener('change', (e) => { orden = e.target.value; pintar(); });
    cont.querySelector('#editar-general').addEventListener('click', () => modalGeneral());
    cont.querySelector('#agregar').addEventListener('click', () => modalRea(null));
    cont.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => modalRea(Number(b.dataset.edit))));
    cont.querySelectorAll('[data-mover]').forEach((b) => b.addEventListener('click', () => mover(Number(b.dataset.mover), Number(b.dataset.dir))));
    cont.querySelectorAll('[data-borrar]').forEach((b) => b.addEventListener('click', () => borrar(Number(b.dataset.borrar))));
    cont.querySelector('#continuar').addEventListener('click', () => { location.hash = `#/campos/${pad.id}/fases`; });
  };

  const ordenados = () => [...(ctx.planeacion.rea || [])].sort((a, b) => a.orden - b.orden);
  const guardarReas = async (reas, aviso) => {
    await c.guardarPlaneacion(ctx, { rea: reas.map((r, i) => ({ ...r, orden: i + 1 })) });
    pintar();
    const v = validarRea(ctx.planeacion.rea);
    ui.toast(`${aviso} Total: ${v.total} %.`, v.valido ? 'ok' : 'aviso');
  };
  const mover = (i, dir) => { const r = ordenados(); [r[i], r[i + dir]] = [r[i + dir], r[i]]; guardarReas(r, 'Orden actualizado.'); };
  const borrar = (i) => {
    const r = ordenados(); const x = r[i];
    const m = ui.modal({ titulo: 'Eliminar REA', cuerpo: `<p>¿Eliminar <b>${esc(x.codigo)}</b>: ${esc(x.verbo)} ${esc(x.descripcion)}?</p>`,
      pie: '<button class="btn btn--borde" data-cerrar>Cancelar</button><button class="btn btn--peligro" id="ok">Eliminar</button>' });
    m.elemento.querySelector('#ok').addEventListener('click', () => { m.cerrar(); r.splice(i, 1); guardarReas(r, `${x.codigo} eliminado.`); });
  };
  const opcionesVerbo = (sel) => `<option value="">Seleccione…</option>${verbos.map((v) => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('')}`;
  const notaVerbos = ui.marca('INFORMACION_FALTANTE', 'Catálogo oficial de verbos pendiente (Q-4.2-05); valores de prueba de M04 en data/catalogos/verbos.json');

  /** HU-19: verbo + descripción del REA general. */
  function modalGeneral() {
    const g = ctx.planeacion.reaGeneral || {};
    const m = ui.modal({ titulo: 'REA general del campo', cuerpo: `<form id="f-gen" novalidate class="pila">
      <div class="campo"><label for="g-verbo">Verbo<span class="obligatorio"></span> ${notaVerbos}</label><select class="control" id="g-verbo" data-obligatorio>${opcionesVerbo(g.verbo)}</select></div>
      <div class="campo"><label for="g-desc">Descripción<span class="obligatorio"></span></label><textarea class="control" id="g-desc" rows="4" data-obligatorio>${esc(g.descripcion || '')}</textarea>
      <small class="campo__ayuda">Redáctelo de acuerdo con el Documento Maestro del programa (RF-CADIP-003).</small></div></form>`,
      pie: '<button class="btn btn--borde" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok">Guardar</button>' });
    m.elemento.querySelector('#ok').addEventListener('click', async () => {
      const f = m.elemento.querySelector('#f-gen');
      if (ui.validarFormulario(f).length) return;
      await c.guardarPlaneacion(ctx, { reaGeneral: { verbo: f.querySelector('#g-verbo').value, descripcion: f.querySelector('#g-desc').value.trim() } });
      m.cerrar(); pintar(); ui.toast('REA general guardado.');
    });
  }

  /** HU-20 CA2 y HU-21: agregar o editar un REA específico, con redacción guiada opcional. */
  function modalRea(i) {
    const reas = ordenados();
    const r = i == null ? { verbo: '', descripcion: '', porcentaje: '' } : reas[i];
    const otros = reas.filter((_, k) => k !== i).reduce((s, x) => s + Number(x.porcentaje || 0), 0);
    const ia = ctx.regla('ia-redaccion-rea');
    const m = ui.modal({ titulo: i == null ? 'Agregar REA' : `Editar ${r.codigo}`, ancho: !!ia, cuerpo: `<div class="${ia ? 'modal-rea' : ''}">
      <form id="f-rea" novalidate class="pila">
        <div class="campo"><label for="r-verbo">Verbo<span class="obligatorio"></span> ${notaVerbos}</label><select class="control" id="r-verbo" data-obligatorio>${opcionesVerbo(r.verbo)}</select></div>
        <div class="campo"><label for="r-desc">Descripción<span class="obligatorio"></span></label><textarea class="control" id="r-desc" rows="4" data-obligatorio>${esc(r.descripcion)}</textarea></div>
        <div class="campo"><label for="r-pct">Porcentaje de contribución<span class="obligatorio"></span></label>
          <input class="control" id="r-pct" type="number" min="1" max="100" step="1" value="${esc(r.porcentaje)}" data-obligatorio style="max-width:140px"></div>
        <div id="acum"></div>
      </form>
      ${ia ? `<section class="ia-rea">
        <h4>${icono('chispa', 20)}Redacción guiada con IA ${ui.marca('REQUIERE_VALIDACION', 'E2 RF-CADIP-005; inclusión en el MVP por validar (Q-7.1-05). Simulación sin servicio externo.')}</h4>
        <div class="fila" style="gap:8px">${Object.entries(ESTRUCTURAS_REA).map(([k, e]) => `<label class="opcion-mini"><input type="radio" name="estructura" value="${k}" ${k === '1' ? 'checked' : ''}><span><b>${e.nombre}</b><small>${e.texto}</small></span></label>`).join('')}</div>
        <div class="campo"><label for="ia-objeto">Objeto</label><input class="control" id="ia-objeto" placeholder="las brechas digitales"></div>
        <div class="campo"><label for="ia-estrategia">Estrategia</label><input class="control" id="ia-estrategia" placeholder="identificando sus causas y actores"></div>
        <div class="campo"><label for="ia-contexto">Contexto</label><input class="control" id="ia-contexto" placeholder="en contextos urbanos y rurales"></div>
        <button type="button" class="btn btn--lila btn--sm" id="ia-generar">${icono('chispa', 16)}Generar con IA</button>
        <div id="ia-propuesta"></div>
      </section>` : ''}</div>`,
      pie: '<button class="btn btn--borde" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok">Guardar</button>' });
    const el = m.elemento;
    const pct = el.querySelector('#r-pct');
    const acum = () => {
      const t = otros + Number(pct.value || 0);
      el.querySelector('#acum').innerHTML = `<div class="fila" style="gap:10px"><small>Total acumulado con este REA:</small><b class="${t === 100 ? 'texto-verde' : 'texto-rojo'}">${t}%</b>
        ${t === 100 ? ui.chip('Cumplida', 'verde') : ui.chip(t < 100 ? `Faltan ${100 - t} %` : `Sobran ${t - 100} %`, t < 100 ? 'ambar' : 'rojo')}</div>`;
    };
    pct.addEventListener('input', acum); acum();
    el.querySelector('#ia-generar')?.addEventListener('click', async (e) => {
      const verbo = el.querySelector('#r-verbo').value;
      const caja = el.querySelector('#ia-propuesta');
      if (!verbo) { caja.innerHTML = ui.aviso('Seleccione primero el verbo del REA.', 'ambar', 'alerta'); return; }
      const b = e.currentTarget; b.disabled = true; caja.innerHTML = ui.spinner('Generando propuesta…');
      const p = await proponerRea({ estructura: Number(el.querySelector('[name=estructura]:checked').value), verbo,
        objeto: el.querySelector('#ia-objeto').value, estrategia: el.querySelector('#ia-estrategia').value, contexto: el.querySelector('#ia-contexto').value });
      b.disabled = false;
      if (!p.descripcion) { caja.innerHTML = ui.aviso('Diligencie al menos el objeto.', 'ambar', 'alerta'); return; }
      caja.innerHTML = `<div class="ia-propuesta"><small>Propuesta para revisar</small><p><b>${esc(p.verbo)}</b> ${esc(p.descripcion)}</p>
        <button type="button" class="btn btn--suave btn--sm" id="ia-usar">${icono('check', 15)}Usar esta propuesta</button></div>`;
      caja.querySelector('#ia-usar').addEventListener('click', () => { el.querySelector('#r-desc').value = p.descripcion; ui.toast('Propuesta copiada a la descripción. Puede editarla antes de guardar.', 'aviso'); });
    });
    el.querySelector('#ok').addEventListener('click', async () => {
      const f = el.querySelector('#f-rea');
      const pend = ui.validarFormulario(f);
      const v = Number(pct.value);
      if (!pend.length && (!Number.isInteger(v) || v < 1 || v > 100)) {
        const campo = pct.closest('.campo'); campo.classList.add('campo--error');
        campo.insertAdjacentHTML('beforeend', `<div class="campo__error">${icono('alerta', 14)}El porcentaje debe ser un entero entre 1 y 100.</div>`); return;
      }
      if (pend.length) return;
      const datos = { verbo: f.querySelector('#r-verbo').value, descripcion: f.querySelector('#r-desc').value.trim(), porcentaje: v };
      if (i == null) {
        const n = Math.max(0, ...reas.map((x) => Number(String(x.codigo).replace(/\D/g, '')) || 0)) + 1;
        reas.push({ codigo: `REA-${String(n).padStart(2, '0')}`, ...datos, orden: reas.length + 1 });
      } else reas[i] = { ...reas[i], ...datos };
      m.cerrar();
      await guardarReas(reas, i == null ? 'REA agregado.' : 'REA actualizado.');
    });
  }

  pintar();
}
