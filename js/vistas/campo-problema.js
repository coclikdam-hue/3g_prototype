/**
 * HU-23, HU-24, HU-25 (asignación) y HU-34 (competencias Saber Pro, solo Pregrado). Pantalla M06.
 * Solución de problema (E2 RF-CADIP-007), etapas de solución (RF-CADIP-009, D-02), experiencias
 * formativas (RF-CADIP-022 y 024) y niveles de desempeño (RF-CADIP-008 y 023).
 * BPMN CADI: T_C07, T_C08, G_C02, T_C09, G_C05, G_C06, T_C19, T_C20.
 */
import * as repo from '../datos/repositorio.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { asignarNiveles } from '../servicios/planeacion.js';
import { consultarBancoProblemas } from '../servicios/cgca.js';
import * as ui from '../componentes/ui.js';
import * as c from './campo-comun.js';

/** Etapas y experiencias que aún no tienen actividad (compuerta G_C05). */
export function sinActividad(ctx) {
  const acts = ctx.planeacion.actividades || [];
  return [
    ...ctx.etapas.filter((e) => !acts.some((a) => a.etapa === e.numero)).map((e) => `Etapa ${e.numero}: ${e.nombre}`),
    ...(ctx.planeacion.experiencias || []).filter((x) => !acts.some((a) => a.experiencia === x.id)).map((x) => `Experiencia: ${x.nombre}`),
  ];
}

/** Editor de competencias Saber Pro (HU-34 CA2 y CA3). */
function editorCompetencias(catalogo, seleccion = [], nivel) {
  const sel = (id) => seleccion.find((s) => s.competencia === id);
  return `<fieldset class="competencias"><legend>${icono('insignia', 18)}Competencias Saber Pro ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-007 y 022; solo Pregrado (rama Pregrado de G_C06)')}</legend>
    <p class="subtitulo">Nivel de desempeño asignado por la ubicación semestral: <b>${nivel.nivel ? `Nivel ${nivel.nivel}` : 'sin nivel'}</b> ${nivel.nivel ? ui.marca('DOCUMENTADO', 'E2 RF-CADIP-008 (T_C20, cma.planeacion.asignar-niveles)') : ui.marca('INFORMACION_FALTANTE', nivel.aviso)} (solo lectura).</p>
    ${catalogo.map((cp) => {
      const s = sel(cp.id);
      return `<div class="competencia"><label class="fila" style="gap:8px"><input type="checkbox" data-comp="${esc(cp.id)}" ${s ? 'checked' : ''}><b>${esc(cp.nombre)}</b>
        ${cp.conComponentes ? '' : '<small class="texto-3">Solo niveles de desempeño, sin componentes, afirmaciones ni evidencias</small>'}</label>
        <div class="competencia__detalle" data-detalle="${esc(cp.id)}" ${s ? '' : 'hidden'}>
          ${cp.conComponentes ? `<small class="texto-3">Componentes ${ui.marca('INFORMACION_FALTANTE', cp.notaComponentes)}</small>
            ${cp.componentes.map((k) => `<label class="competencia__comp"><input type="checkbox" data-componente="${esc(k.id)}" data-de="${esc(cp.id)}" ${s?.componentes?.includes(k.id) ? 'checked' : ''}>
              <span><b>${esc(k.nombre)}</b><small>Afirmaciones: ${k.afirmaciones.map(esc).join('; ')}<br>Evidencias: ${k.evidencias.map(esc).join('; ')}</small></span></label>`).join('')}`
          : `<small>Nivel de desempeño: <b>${nivel.nivel ? `Nivel ${nivel.nivel}` : '—'}</b></small>`}
        </div></div>`;
    }).join('')}
  </fieldset>`;
}
function montarCompetencias(raiz) {
  raiz.querySelectorAll('[data-comp]').forEach((cb) => cb.addEventListener('change', () => { raiz.querySelector(`[data-detalle="${cb.dataset.comp}"]`).hidden = !cb.checked; }));
}
function leerCompetencias(raiz, nivel) {
  return [...raiz.querySelectorAll('[data-comp]:checked')].map((cb) => ({
    competencia: cb.dataset.comp,
    componentes: [...raiz.querySelectorAll(`[data-de="${cb.dataset.comp}"]:checked`)].map((x) => x.dataset.componente),
    nivelDesempeno: nivel.nivel,
  }));
}

export async function render(cont, { id, query = {} }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const [banco, unidades, lineas, dims, saberPro] = await Promise.all([
    repo.listar('problemas'), repo.listar('unidadesRegionales'), repo.listar('lineasTraslocales'), repo.listar('dimensiones'), repo.listar('competenciasSaberPro')]);
  const pregrado = c.NIVEL(ctx.pad) === 'Pregrado';
  const nivel = await asignarNiveles(ctx.par?.semilla?.ubicacionSemestral ?? ctx.pad.ubicacionSemestral);
  let modo = query.modo === 'experiencia' ? 'experiencia' : 'problema';
  let elegido = 0;
  const nombre = (lista, v, campo = 'nombre') => lista.find((x) => x.id === v)?.[campo] || v || '—';
  const reaTxt = (cod) => { const r = (ctx.planeacion.rea || []).find((x) => x.codigo === cod); return r ? `${r.codigo} · ${r.verbo} ${r.descripcion}` : '—'; };
  const urlAct = (q) => `#/campos/${ctx.pad.id}/actividad/${q}`;

  const pintar = () => {
    const { planeacion, pad } = ctx;
    const probs = planeacion.problemas || [];
    const exps = planeacion.experiencias || [];
    const acts = planeacion.actividades || [];
    const pend = sinActividad(ctx);
    const p = probs[elegido];
    const bp = p ? banco.find((b) => b.id === p.problema) : null;
    const nodosBanco = [['causas', 'Causas', 'engranaje'], ['territorio', 'Territorio', 'casa'], ['actores', 'Actores', 'usuarios'], ['posiblesSoluciones', 'Posibles soluciones', 'chispa']]
      .filter(([k]) => Array.isArray(bp?.[k]) && bp[k].length);

    cont.innerHTML = `${c.migasCampo(ctx, 'Problema / Experiencia de aprendizaje')}
    ${c.encabezado(ctx, { titulo: 'Problema / Experiencia de aprendizaje', icono: 'bandera' })}
    ${c.pestanasCampo(ctx, 'problema')}
    ${c.avisoLectura(ctx)}
    <section class="tarjeta tarjeta--compacta modo-trabajo">
      <b>Modo de trabajo</b>
      <div class="interruptor-doble" role="tablist">
        <button role="tab" data-modo="problema" aria-selected="${modo === 'problema'}">${icono('diana', 18)}Solución de problema (${probs.length})</button>
        <button role="tab" data-modo="experiencia" aria-selected="${modo === 'experiencia'}">${icono('planta', 18)}Experiencia de aprendizaje (${exps.length})</button>
      </div>
      <div style="flex:1">${pend.length ? ui.aviso(`<b>Sin actividad asignada (G_C05):</b> ${pend.map(esc).join(' · ')}`, 'ambar', 'alerta') : ui.aviso('Todas las etapas y experiencias tienen actividad asignada (G_C05).', '', 'checkCirculo')}</div>
    </section>
    ${modo === 'problema' ? `
    <div class="problema-rejilla">
      <aside class="tarjeta tarjeta--compacta">
        <div class="fila fila--entre"><h3 class="tarjeta__titulo" style="font-size:16px;margin:0">Soluciones de problema</h3>
          <button class="btn btn--primario btn--sm" id="agregar-p" data-editar>${icono('mas', 15)}Agregar</button></div>
        <p class="subtitulo">${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-007: agregar, consultar, editar y eliminar')}${c.NIVEL(pad) === 'Posgrado' ? ' En Posgrado se exige al menos una (E1 RF-CADIPOS-016).' : ''}</p>
        <ul class="lista-sel">${probs.map((x, i) => `<li class="${i === elegido ? 'activa' : ''}"><button data-elegir="${i}">${icono('diana', 18)}<span><b>${esc(nombre(banco, x.problema))}</b><small>${esc(x.rea || '')}</small></span></button>
          <span class="acciones">${ui.accion('lapiz', 'Editar', `data-edit-p="${i}" data-editar`)}${ui.accion('papelera', 'Eliminar', `data-borrar-p="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</span></li>`).join('')
          || '<li class="texto-3" style="padding:10px">Aún no hay soluciones de problema.</li>'}</ul>
      </aside>
      <section class="tarjeta">
        <h3 class="tarjeta__titulo">${icono('nodos', 22)}Mapa del problema ${ui.marca('PROPUESTA_TECNICA', 'D-15: el centro muestra los datos documentados; los nodos del banco solo aparecen si el Banco de Problemas los trae (Q-HU-01)')}</h3>
        ${p ? `<div class="mapa-problema">
          <div class="mp-nodo mp-nodo--a">${icono('casa', 18)}<b>Unidad regional o sede</b><span>${esc(nombre(unidades, p.unidadRegional))}</span></div>
          <div class="mp-nodo mp-nodo--b">${icono('nodos', 18)}<b>Línea traslocal</b><span>${esc(nombre(lineas, p.lineaTraslocal))}</span></div>
          <div class="mp-centro">${icono('bandera', 26)}<b>${esc(bp?.nombre || '—')}</b><small class="mono">${esc(bp?.idOrigen || '')}</small></div>
          <div class="mp-nodo mp-nodo--c">${icono('capas', 18)}<b>Dimensiones ${ui.marca('REQUIERE_VALIDACION', 'D-16: 7 dimensiones del MEDIT')}</b><span>${(p.dimensiones || []).map((d) => esc(nombre(dims, d))).join(', ') || '—'}</span></div>
          <div class="mp-nodo mp-nodo--d">${icono('diana', 18)}<b>REA específico</b><span>${esc(reaTxt(p.rea))}</span></div>
          ${nodosBanco.map(([k, t, ic]) => `<div class="mp-nodo">${icono(ic, 18)}<b>${t}</b><ul>${bp[k].map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}
        </div>
        ${nodosBanco.length ? '' : `<p class="subtitulo" style="margin-top:8px">${ui.marca('INFORMACION_FALTANTE', 'Q-HU-01')} El Banco de Problemas de prueba no trae causas, territorio, actores ni posibles soluciones; esos nodos de M06 no se muestran.</p>`}
        ${pregrado && (p.competencias || []).length ? `<p class="subtitulo"><b>Competencias Saber Pro:</b> ${p.competencias.map((k) => esc(nombre(saberPro, k.competencia))).join(', ')} · Nivel ${esc(nivel.nivel ?? '—')}</p>` : ''}`
        : `<div class="vacio"><div class="vacio__icono">${icono('bandera', 32)}</div><p>Agregue una solución de problema para ver su mapa.</p></div>`}
      </section>
      ${ctx.regla('ia-activa') ? ui.panelAsistente({ titulo: 'IA educativa', descripcion: 'Fuentes sugeridas para comprender el problema (HU-23 CA6).',
        sugerencias: p ? [{ icono: 'libro', titulo: 'Fuentes científicas (sugeridas)', texto: `Respuesta de prueba: el asistente sugeriría artículos sobre «${bp?.nombre || ''}». No hay fuentes reales cargadas.` },
          { icono: 'usuarios', titulo: 'Fuentes comunitarias (sugeridas)', texto: 'Respuesta de prueba: diagnósticos o relatos del territorio. No hay fuentes reales cargadas.' }] : [] }) : ''}
    </div>
    <section class="tarjeta" style="margin-top:16px">
      <h3 class="tarjeta__titulo">${icono('bandera', 22)}Etapas de solución del problema ${ui.marca('CONTRADICCION_DOCUMENTAL', 'D-02: M06 muestra 5 pasos; se usan las 4 etapas de E2 RF-CADIP-009, con una única actividad por etapa')}</h3>
      <div class="rejilla rejilla--4">${ctx.etapas.map((e) => {
        const a = acts.find((x) => x.etapa === e.numero);
        return `<article class="etapa">
          <div class="fila" style="gap:10px"><span class="etapa__num">${e.numero}</span><b>${esc(e.nombre)}</b></div>
          <div>${a ? `<p style="margin:0"><b>${esc(a.nombre)}</b></p><small class="texto-3">Sem ${a.semanaInicio} · ${a.duracionSemanas} sem</small>` : '<p class="texto-3" style="margin:0">Sin actividad asignada</p>'}</div>
          <div class="fila fila--entre">${a ? (a.completa ? ui.chip('Completa', 'verde', 'check') : ui.chip('En curso', 'lila')) : ui.chip('Pendiente', 'gris')}
            ${a ? `<a class="btn btn--borde btn--sm" href="${urlAct(`${a.id}?volver=problema`)}">${icono('lapiz', 15)}${ctx.editable ? 'Editar actividad' : 'Ver actividad'}</a>`
              : `<a class="btn btn--primario btn--sm ${ctx.editable ? '' : 'sin-permiso'}" ${ctx.editable ? `href="${urlAct(`nueva?etapa=${e.numero}&volver=problema`)}"` : `aria-disabled="true" title="${esc(ctx.motivo)}"`}>${icono('mas', 15)}Asignar actividad</a>`}</div>
        </article>`;
      }).join('')}</div>
    </section>` : `
    <section class="tarjeta">
      <div class="fila fila--entre"><div><h3 class="tarjeta__titulo" style="margin:0">${icono('planta', 22)}Experiencias formativas ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-022 a 024')}</h3>
        <p class="subtitulo">Cada experiencia admite una o varias actividades, sin límite máximo (RF-CADIP-024). Mínimo de experiencias configurable (F-Q-12).</p></div>
        <button class="btn btn--primario" id="agregar-x" data-editar>${icono('mas', 16)}Agregar experiencia</button></div>
      <div class="rejilla rejilla--2" style="margin-top:12px">${exps.map((x, i) => {
        const suyas = acts.filter((a) => a.experiencia === x.id);
        return `<article class="tarjeta tarjeta--compacta experiencia">
          <div class="fila fila--entre"><b>${esc(x.nombre)}</b><span class="acciones">${ui.accion('lapiz', 'Editar', `data-edit-x="${i}" data-editar`)}${ui.accion('papelera', 'Eliminar', `data-borrar-x="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</span></div>
          <p class="subtitulo">${esc(x.descripcion)}</p>
          <dl class="definiciones"><dt>REA específico</dt><dd>${esc(reaTxt(x.rea))}</dd><dt>Dimensiones</dt><dd>${(x.dimensiones || []).map((d) => esc(nombre(dims, d))).join(', ') || '—'}</dd>
          ${pregrado ? `<dt>Competencias Saber Pro</dt><dd>${(x.competencias || []).map((k) => esc(nombre(saberPro, k.competencia))).join(', ') || '—'} · Nivel ${esc(nivel.nivel ?? '—')}</dd>` : ''}</dl>
          <div class="fila fila--entre" style="margin-top:8px"><b>${icono('lista', 16)} ${suyas.length} actividad${suyas.length === 1 ? '' : 'es'}</b>
            <a class="btn btn--suave btn--sm ${ctx.editable ? '' : 'sin-permiso'}" ${ctx.editable ? `href="${urlAct(`nueva?experiencia=${x.id}&volver=experiencia`)}"` : 'aria-disabled="true"'}>${icono('mas', 15)}Agregar actividad</a></div>
          <ul class="mini-acts">${suyas.map((a) => `<li><a href="${urlAct(`${a.id}?volver=experiencia`)}">${esc(a.nombre)}</a>${a.completa ? ui.chip('Completa', 'verde') : ui.chip('En curso', 'lila')}</li>`).join('')}</ul>
        </article>`;
      }).join('') || '<p class="texto-3">Aún no hay experiencias formativas.</p>'}</div>
    </section>`}`;
    c.montarNavegacion(cont);
    c.bloquear(cont, ctx);
    cont.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => { modo = b.dataset.modo; pintar(); }));
    cont.querySelectorAll('[data-elegir]').forEach((b) => b.addEventListener('click', () => { elegido = Number(b.dataset.elegir); pintar(); }));
    cont.querySelector('#agregar-p')?.addEventListener('click', () => modalProblema(null));
    cont.querySelectorAll('[data-edit-p]').forEach((b) => b.addEventListener('click', () => modalProblema(Number(b.dataset.editP))));
    cont.querySelectorAll('[data-borrar-p]').forEach((b) => b.addEventListener('click', () => borrar('problemas', Number(b.dataset.borrarP))));
    cont.querySelector('#agregar-x')?.addEventListener('click', () => modalExperiencia(null));
    cont.querySelectorAll('[data-edit-x]').forEach((b) => b.addEventListener('click', () => modalExperiencia(Number(b.dataset.editX))));
    cont.querySelectorAll('[data-borrar-x]').forEach((b) => b.addEventListener('click', () => borrar('experiencias', Number(b.dataset.borrarX))));
  };

  const opciones = (lista, sel, campo = 'nombre') => `<option value="">Seleccione…</option>${lista.map((x) => `<option value="${esc(x.id)}" ${x.id === sel ? 'selected' : ''}>${esc(x[campo])}</option>`).join('')}`;
  const opcionesRea = (sel) => `<option value="">Seleccione…</option>${(ctx.planeacion.rea || []).map((r) => `<option value="${esc(r.codigo)}" ${r.codigo === sel ? 'selected' : ''}>${esc(r.codigo)} · ${esc(r.verbo)} ${esc(r.descripcion.slice(0, 60))}…</option>`).join('')}`;
  const pie = '<button class="btn btn--borde" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok">Guardar</button>';
  const sinRea = () => (ctx.planeacion.rea || []).length ? '' : ui.aviso('Registre primero los REA específicos (pestaña REA).', 'ambar', 'alerta');

  async function guardarLista(clave, lista, msg) { await c.guardarPlaneacion(ctx, { [clave]: lista }); pintar(); ui.toast(msg); }

  function borrar(clave, i) {
    const lista = [...(ctx.planeacion[clave] || [])]; const x = lista[i];
    const acts = clave === 'experiencias' ? (ctx.planeacion.actividades || []).filter((a) => a.experiencia === x.id) : [];
    const m = ui.modal({ titulo: clave === 'problemas' ? 'Eliminar solución de problema' : 'Eliminar experiencia', cuerpo: `<p>¿Eliminar «${esc(clave === 'problemas' ? nombre(banco, x.problema) : x.nombre)}»?${acts.length ? ` También se eliminarán sus ${acts.length} actividades.` : ''}</p>`,
      pie: '<button class="btn btn--borde" data-cerrar>Cancelar</button><button class="btn btn--peligro" id="ok">Eliminar</button>' });
    m.elemento.querySelector('#ok').addEventListener('click', async () => {
      m.cerrar(); lista.splice(i, 1);
      if (acts.length) await c.guardarPlaneacion(ctx, { actividades: (ctx.planeacion.actividades || []).filter((a) => a.experiencia !== x.id) });
      elegido = 0; guardarLista(clave, lista, 'Eliminado.');
    });
  }

  /** HU-23 CA2 y CA3: formulario de solución de problema (con competencias en Pregrado). */
  function modalProblema(i) {
    const lista = [...(ctx.planeacion.problemas || [])];
    const x = i == null ? { dimensiones: [], competencias: [] } : lista[i];
    const m = ui.modal({ titulo: i == null ? 'Agregar solución de problema' : 'Editar solución de problema', ancho: true, pie, cuerpo: `${sinRea()}
      <form id="f-p" novalidate class="rejilla rejilla--2" style="margin-top:8px">
        <div class="campo"><label>Unidad regional o sede<span class="obligatorio"></span> ${ui.marca('INFORMACION_FALTANTE', 'Catálogo pendiente (Q-4.2-05)')}</label><select class="control" name="unidadRegional" data-obligatorio>${opciones(unidades, x.unidadRegional)}</select></div>
        <div class="campo"><label>Línea traslocal<span class="obligatorio"></span> ${ui.marca('INFORMACION_FALTANTE', 'Catálogo pendiente (Q-4.2-05)')}</label><select class="control" name="lineaTraslocal" data-obligatorio>${opciones(lineas, x.lineaTraslocal)}</select></div>
        <div class="campo" style="grid-column:1/-1"><label>Problema del Banco de Problemas<span class="obligatorio"></span></label>
          <div class="fila" style="gap:8px;flex-wrap:nowrap"><input class="control" id="buscar-bp" placeholder="Buscar problema por nombre"><button type="button" class="btn btn--borde" id="btn-bp">${icono('buscar', 16)}Buscar</button></div>
          <select class="control" name="problema" data-obligatorio style="margin-top:8px">${opciones(banco, x.problema)}</select><div id="res-bp"></div></div>
        <div class="campo"><label>Dimensiones relacionadas<span class="obligatorio"></span> ${ui.marca('REQUIERE_VALIDACION', 'D-16')}</label><div id="dims" data-obligatorio></div></div>
        <div class="campo"><label>REA específico asociado<span class="obligatorio"></span></label><select class="control" name="rea" data-obligatorio>${opcionesRea(x.rea)}</select></div>
      </form>
      ${pregrado ? editorCompetencias(saberPro, x.competencias, nivel) : `<p class="subtitulo">${ui.marca('REQUIERE_VALIDACION', 'F-Q-18')} En CADI de Posgrado no se muestran competencias Saber Pro (rama Posgrado de G_C06).</p>`}` });
    const el = m.elemento;
    const selDims = ui.montarSelectorMultiple(el.querySelector('#dims'), { opciones: dims.map((d) => ({ valor: d.id, texto: d.nombre })), seleccion: x.dimensiones || [] });
    montarCompetencias(el);
    el.querySelector('#btn-bp').addEventListener('click', async () => {
      const res = el.querySelector('#res-bp'); res.innerHTML = ui.spinner('Consultando Banco de Problemas…');
      try {
        const r = await consultarBancoProblemas(el.querySelector('#buscar-bp').value);
        el.querySelector('[name=problema]').innerHTML = opciones(r.datos, x.problema);
        res.innerHTML = `<small>${r.datos.length} resultado(s). ${ui.datoSimulado('Banco de Problemas', r.fechaExtracto)}</small>`;
      } catch (err) { res.innerHTML = ui.aviso(esc(err.message), 'rojo', 'alerta'); }
    });
    el.querySelector('#ok').addEventListener('click', async () => {
      const f = el.querySelector('#f-p');
      if (ui.validarFormulario(f).length) return;
      const d = Object.fromEntries(['unidadRegional', 'lineaTraslocal', 'problema', 'rea'].map((k) => [k, f.querySelector(`[name=${k}]`).value]));
      const reg = { ...x, id: x.id || `sol-${Date.now().toString(36)}`, ...d, dimensiones: selDims.valores(), competencias: pregrado ? leerCompetencias(el, nivel) : [] };
      if (i == null) { lista.push(reg); elegido = lista.length - 1; } else lista[i] = reg;
      m.cerrar(); guardarLista('problemas', lista, 'Solución de problema guardada (T_C07).');
    });
  }

  /** HU-24: experiencia formativa (con competencias en Pregrado, RF-CADIP-022). */
  function modalExperiencia(i) {
    const lista = [...(ctx.planeacion.experiencias || [])];
    const x = i == null ? { nombre: '', descripcion: '', dimensiones: [], competencias: [] } : lista[i];
    const m = ui.modal({ titulo: i == null ? 'Agregar experiencia formativa' : 'Editar experiencia formativa', ancho: true, pie, cuerpo: `${sinRea()}
      <form id="f-x" novalidate class="rejilla rejilla--2" style="margin-top:8px">
        <div class="campo" style="grid-column:1/-1"><label>Nombre<span class="obligatorio"></span></label><input class="control" name="nombre" data-obligatorio value="${esc(x.nombre)}"></div>
        <div class="campo" style="grid-column:1/-1"><label>Descripción<span class="obligatorio"></span></label><textarea class="control" name="descripcion" rows="3" data-obligatorio>${esc(x.descripcion)}</textarea></div>
        <div class="campo"><label>REA específico asociado<span class="obligatorio"></span></label><select class="control" name="rea" data-obligatorio>${opcionesRea(x.rea)}</select></div>
        <div class="campo"><label>Dimensiones<span class="obligatorio"></span> ${ui.marca('REQUIERE_VALIDACION', 'D-16')}</label><div id="dims" data-obligatorio></div></div>
      </form>
      ${pregrado ? editorCompetencias(saberPro, x.competencias, nivel) : ''}` });
    const el = m.elemento;
    const selDims = ui.montarSelectorMultiple(el.querySelector('#dims'), { opciones: dims.map((d) => ({ valor: d.id, texto: d.nombre })), seleccion: x.dimensiones || [] });
    montarCompetencias(el);
    el.querySelector('#ok').addEventListener('click', async () => {
      const f = el.querySelector('#f-x');
      if (ui.validarFormulario(f).length) return;
      const reg = { ...x, id: x.id || `exp-${Date.now().toString(36)}`, nombre: f.querySelector('[name=nombre]').value.trim(), descripcion: f.querySelector('[name=descripcion]').value.trim(),
        rea: f.querySelector('[name=rea]').value, dimensiones: selDims.valores(), competencias: pregrado ? leerCompetencias(el, nivel) : [] };
      if (i == null) lista.push(reg); else lista[i] = reg;
      m.cerrar(); guardarLista('experiencias', lista, 'Experiencia formativa guardada (T_C08).');
    });
  }

  pintar();
}
