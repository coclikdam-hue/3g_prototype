/**
 * Planeación del CAC: tablero, etapa 1 «Este es tu CAC» y etapa 2 «Estructura» (momentos y experiencias).
 * HU-62 a HU-66. BPMN CAC_CMA30 fases B y C: T_B01 a T_B08, G_B01, T_C01 a T_C10, G_C02, G_C04.
 * Fuentes: E2 RF-CMA-CAC-001 a 003; RF-CAC-001 a 015; RF-CAC-EXP-001 a 013 (p. 46–55); E7 1:33:07–1:37:34.
 */
import * as repo from '../datos/repositorio.js';
import { esc, esperar } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as cac from '../servicios/cac.js';
import { consultarBancoProblemas } from '../servicios/cgca.js';
import { consultarPersona } from '../servicios/personas.js';
import { ajustes } from '../servicios/simulador.js';
import * as k from './cac-comun.js';

const nombre = (lista, id) => lista.find((x) => x.id === id)?.nombre || id;

/* ======================= Tablero ======================= */
export async function tablero(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad, av } = ctx;
  const fin = cac.validarFinalizacionCac(ctx.planeacion, ctx.solicitudes, { requiereReconocimiento: ctx.regla('finalizar-requiere-reconocimiento-cac') !== false });
  const siguiente = cac.ETAPAS.find((e) => av.pct[e.id] < 100);
  const dl = (kk, v) => `<div><dt>${kk}</dt><dd>${v}</dd></div>`;
  const cuerpo = `<section class="tarjeta">
      <h3 class="tarjeta__titulo">${icono('campo')}Información del Campo de Aprendizaje Cultural ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-001')}</h3>
      <dl class="definiciones">${[dl('Denominación', esc(pad.campo)), dl('Código', `<span class="mono">${esc(pad.codigo)}</span>`), dl('Área/Facultad', esc(ctx.facultad?.nombre || '—')),
        dl('Sede/Unidad Regional', esc(ctx.unidad?.nombre || '—')), dl('Líder del CAC', esc(ctx.lider?.nombreCompleto || '—')), dl('Estado', ui.chipEstado(pad.estado))].join('')}</dl>
    </section>
    <div class="rejilla rejilla--2">${cac.ETAPAS.map((e, i) => {
      const pend = fin.pendientes.filter((p) => p.etapa === e.id);
      return `<a class="capacidad ${av.pct[e.id] === 100 ? 'capacidad--verde' : ''}" href="#/campos/${esc(pad.id)}/${e.id}">${icono(e.icono, 36)}
        <div style="flex:1;min-width:0"><h4>${i + 1}. ${esc(e.texto)}</h4>${ui.barra(av.pct[e.id], av.pct[e.id] === 100 ? '' : 'lila')}
        <p class="texto-3" style="font-size:12.5px;margin-top:6px">${av.pct[e.id]} % · ${pend.length ? `${pend.length} pendiente(s)` : 'Sin pendientes'}</p></div>
        <span class="capacidad__ir">${icono('chevronDerecha', 16)}</span></a>`;
    }).join('')}</div>
    <div class="fila" style="gap:10px;flex-wrap:wrap">
      ${siguiente ? `<a class="btn btn--primario" href="#/campos/${esc(pad.id)}/${siguiente.id}">${icono('flecha', 18)}Continuar: ${esc(siguiente.texto)}</a>` : ''}
      <a class="btn btn--borde" href="#/campos/${esc(pad.id)}/publicacion">${icono('enviar', 18)}Finalizar y publicar</a>
    </div>`;
  cont.innerHTML = k.pagina(ctx, { activa: '', migas: k.migas(ctx), cuerpo, nav: false });
  k.montarNavegacion(cont, ctx);
}

/* ======================= Etapa 1: Este es tu CAC ======================= */
export async function general(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad } = ctx;
  const [verbos, problemas, aportes, postulados, enfoques] = await Promise.all([repo.listar('verbos'), repo.listar('problemas'), repo.listar('tiposAporte'), repo.listar('postuladosTrashumana'), repo.listar('enfoquesEvidencia')]);
  const g = structuredClone(ctx.planeacion.general);
  const ia = ctx.regla('ia-activa');
  const dl = (kk, v) => `<div><dt>${kk}</dt><dd>${v}</dd></div>`;

  function pintar(pend = []) {
    const cuerpo = `<form id="f-gen" class="pila formulario-cac" novalidate>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('campo')}1. Información del CAC <span class="mono texto-3" style="font-size:12px">T_B01</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-001')}</h3>
        <dl class="definiciones">${[dl('Denominación', esc(pad.campo)), dl('Código', `<span class="mono">${esc(pad.codigo)}</span>`), dl('Área/Facultad', esc(ctx.facultad?.nombre || '—')),
          dl('Sede/Unidad Regional', esc(ctx.unidad?.nombre || '—')), dl('Líder del CAC', esc(ctx.lider?.nombreCompleto || '—')), dl('Estado', ui.chipEstado(pad.estado))].join('')}</dl>
        <p class="texto-3" style="font-size:12.5px;margin:8px 0 0">Los contenidos se diligencian en ${ctx.idioma === 'EN' ? 'inglés' : 'español'}, el idioma del CAC (RF-CAC-IDI-001 regla 3).</p></section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('documento')}2. Justificación <span class="mono texto-3" style="font-size:12px">T_B02</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-002')}</h3>
        ${k.campo('Justificación del CAC', `<textarea class="control" id="g-just" rows="6" data-max="${cac.MAX_TEXTO}">${esc(g.justificacion)}</textarea>`, { ob: true, id: 'g-just' })}
        ${ia ? `<div class="fila" style="gap:10px"><button type="button" class="btn btn--lila btn--sm" id="ia-just" data-editar>${icono('chispa', 16)}Generar con IA</button>
          <span class="texto-3" style="font-size:12.5px">Propuesta de prueba revisable; no se guarda sin su confirmación. ${ui.marca('REQUIERE_VALIDACION', 'IA en la justificación del CAC (Q-7.1-05)')}</span></div>` : ''}</section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('diana')}3. Resultado Esperado de Aprendizaje General <span class="mono texto-3" style="font-size:12px">T_B03</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-003')}</h3>
        <div class="rejilla" style="grid-template-columns:minmax(140px,220px) minmax(0,1fr)">
          ${k.campo('Verbo de acción', `<select class="control" id="g-verbo"><option value="">Seleccione…</option>${verbos.map((v) => `<option ${g.reaGeneral.verbo === v.verbo ? 'selected' : ''}>${esc(v.verbo)}</option>`).join('')}</select>`, { ob: true, id: 'g-verbo' })}
          ${k.campo('Descripción', `<textarea class="control" id="g-rea" rows="3">${esc(g.reaGeneral.descripcion)}</textarea>`, { ob: true, id: 'g-rea' })}
        </div></section>
      <section class="tarjeta"><div class="fila fila--entre"><h3 class="tarjeta__titulo" style="margin:0">${icono('bandera')}4. Banco de Problemas Traslocales <span class="mono texto-3" style="font-size:12px">T_B04</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-004')}</h3>
          <button type="button" class="btn btn--borde btn--sm" id="abrir-banco" data-editar>${icono('buscar', 16)}Buscar en el banco</button></div>
        <p class="tarjeta__sub">El problema orienta todo el CAC: no se crea ni se divide en etapas (RF-CAC-004; E7 1:34:01).</p>
        <ul class="lista-res" id="lista-prob">${g.problemas.map((pid) => `<li><div><b>${esc(nombre(problemas, pid))}</b><small>${esc(problemas.find((x) => x.id === pid)?.lineaTraslocal || '')}</small></div>
          ${ui.accion('papelera', 'Retirar', `data-retirar="${esc(pid)}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</li>`).join('') || '<li class="texto-3">Sin problemas asociados (opcional).</li>'}</ul>
        <h4 style="margin:16px 0 8px">Tipos de aporte esperado<span class="obligatorio"></span> <span class="mono texto-3" style="font-size:12px">T_B05</span> <span class="chip chip--verde-claro" id="n-aportes">${g.aportes.length} seleccionado(s)</span></h4>
        <div class="rejilla rejilla--3">${aportes.map((a) => `<label class="opcion-mini"><input type="checkbox" data-aporte="${esc(a.id)}" ${g.aportes.includes(a.id) ? 'checked' : ''}><span><b>${esc(a.nombre)}</b></span></label>`).join('')}</div></section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('usuario')}5. Postulado de Persona Trashumana<span class="obligatorio"></span> <span class="mono texto-3" style="font-size:12px">T_B06</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-005: selección única; 12 postulados')}</h3>
        <div class="pila" style="gap:6px">${postulados.map((p) => `<label class="opcion-mini"><input type="radio" name="postulado" value="${esc(p.id)}" ${g.postulado === p.id ? 'checked' : ''}><span>${esc(p.nombre)}</span></label>`).join('')}</div></section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('checkCirculo')}6. Enfoque de evidencias<span class="obligatorio"></span> <span class="mono texto-3" style="font-size:12px">T_B07</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-006')}</h3>
        <div class="rejilla rejilla--3">${enfoques.map((e) => `<label class="opcion-mini"><input type="radio" name="enfoque" value="${esc(e.id)}" ${g.enfoque === e.id ? 'checked' : ''}><span><b>${esc(e.nombre)}</b></span></label>`).join('')}</div></section>
      <div id="pend">${pend.length ? k.pendientesHtml(pend, 'No se guardó. Faltan obligatorios (G_B01 → No)') : ''}</div>
      <div class="fila" style="justify-content:flex-end"><button type="button" class="btn btn--primario" id="guardar" data-editar>${icono('guardar', 18)}Guardar «Este es tu CAC»</button></div>
    </form>`;
    cont.innerHTML = k.pagina(ctx, { activa: 'general', migas: k.migas(ctx, { texto: 'Este es tu CAC' }), titulo: 'Este es tu CAC', icono: 'campo', cuerpo });
    k.montarNavegacion(cont, ctx);
    ui.montarContadores(cont);
    montar();
    k.bloquear(cont, ctx);
  }
  const leer = () => {
    const f = cont.querySelector('#f-gen');
    g.justificacion = f.querySelector('#g-just').value; g.reaGeneral = { verbo: f.querySelector('#g-verbo').value, descripcion: f.querySelector('#g-rea').value };
    g.aportes = [...f.querySelectorAll('[data-aporte]:checked')].map((x) => x.dataset.aporte);
    g.postulado = f.querySelector('[name=postulado]:checked')?.value || ''; g.enfoque = f.querySelector('[name=enfoque]:checked')?.value || '';
  };
  function montar() {
    cont.querySelectorAll('[data-aporte]').forEach((x) => x.addEventListener('change', () => { leer(); cont.querySelector('#n-aportes').textContent = `${g.aportes.length} seleccionado(s)`; }));
    cont.querySelectorAll('[data-retirar]').forEach((b) => b.addEventListener('click', () => { leer(); g.problemas = g.problemas.filter((x) => x !== b.dataset.retirar); pintar(); }));
    cont.querySelector('#ia-just')?.addEventListener('click', async (ev) => {
      leer(); ev.target.disabled = true; await esperar(ajustes().demoraMs);
      const propuesta = `${pad.campo}: este Campo de Aprendizaje Cultural se justifica por su pertinencia con el territorio de ${ctx.unidad?.nombre || 'la unidad regional'} y por los aportes de ${g.aportes.map((a) => nombre(aportes, a).toLowerCase()).join(', ') || 'prevención, soluciones o creación de oportunidades'} que espera generar con la comunidad. [Texto de prueba de la IA simulada]`;
      const m = ui.modal({ titulo: 'Propuesta de justificación (IA simulada)', cuerpo: `${ui.aviso('Revise y ajuste la propuesta antes de usarla. No se guarda hasta pulsar «Guardar».', '', 'chispa')}<textarea class="control" id="prop" rows="6">${esc(propuesta)}</textarea>`,
        pie: '<button class="btn btn--suave" data-cerrar>Descartar</button><button class="btn btn--primario" id="usar">Usar propuesta</button>' });
      m.elemento.querySelector('#usar').addEventListener('click', () => { g.justificacion = m.elemento.querySelector('#prop').value; m.cerrar(); pintar(); });
      ev.target.disabled = false;
    });
    cont.querySelector('#abrir-banco').addEventListener('click', () => { leer(); abrirBanco(); });
    cont.querySelector('#guardar').addEventListener('click', async () => {
      leer();
      const pend = cac.pendientesGeneral(g);
      if (g.justificacion.length > cac.MAX_TEXTO) pend.push(`Justificación: máximo ${cac.MAX_TEXTO} caracteres`);
      if (pend.length) { pintar(pend); cont.querySelector('#pend').scrollIntoView({ block: 'center' }); return; }
      await k.guardar(ctx, { general: g });
      if (!pad.informacionDiligenciada) ctx.pad = await repo.guardar('pads', { ...pad, informacionDiligenciada: true });
      ui.toast('«Este es tu CAC» guardado (T_B08). Continúe con la Estructura.');
      pintar();
    });
  }
  // T_B04: ventana de selección del Banco de Problemas Traslocales (RF-CAC-004)
  function abrirBanco() {
    let sel = [...g.problemas]; let res = null;
    const m = ui.modal({ titulo: 'Banco de Problemas Traslocales', ancho: true, cuerpo: `<div class="fila" style="gap:8px;flex-wrap:nowrap"><input class="control" id="bp-texto" placeholder="Buscar problema…"><button class="btn btn--borde" id="bp-buscar">${icono('buscar', 16)}Buscar</button></div>
      <div id="bp-res" style="margin-top:10px">${ui.spinner('Consultando el banco…')}</div><p style="margin:10px 0 0"><b id="bp-n">${sel.length}</b> seleccionado(s)</p>`,
    pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="bp-agregar">Agregar seleccionados</button>' });
    const raiz = m.elemento;
    const lista = () => {
      if (res.error) return ui.aviso(esc(res.error), 'rojo', 'alerta');
      return `<div class="fila fila--entre" style="margin-bottom:6px"><small>${res.datos.length} resultado(s)</small>${ui.datoSimulado('Banco de Problemas', res.fechaExtracto)}</div>
        <ul class="lista-res">${res.datos.map((p) => `<li class="${sel.includes(p.id) ? 'seleccionado' : ''}"><label class="fila" style="gap:8px;flex:1;cursor:pointer"><input type="checkbox" data-bp="${esc(p.id)}" ${sel.includes(p.id) ? 'checked' : ''}>
          <div><b>${esc(p.nombre)}</b><small>${esc(p.lineaTraslocal || '')}</small></div></label>${sel.includes(p.id) ? ui.chip('Seleccionado', 'verde') : ''}</li>`).join('') || '<li class="texto-3">Sin resultados.</li>'}</ul>`;
    };
    const enlazar = () => raiz.querySelectorAll('[data-bp]').forEach((x) => x.addEventListener('change', () => {
      sel = x.checked ? [...new Set([...sel, x.dataset.bp])] : sel.filter((y) => y !== x.dataset.bp);
      raiz.querySelector('#bp-n').textContent = sel.length; raiz.querySelector('#bp-res').innerHTML = lista(); enlazar();
    }));
    const buscar = async () => {
      raiz.querySelector('#bp-res').innerHTML = ui.spinner('Consultando el banco…');
      try { res = await consultarBancoProblemas(raiz.querySelector('#bp-texto').value); } catch (e) { res = { error: e.message }; }
      raiz.querySelector('#bp-res').innerHTML = lista(); enlazar();
    };
    raiz.querySelector('#bp-buscar').addEventListener('click', buscar);
    raiz.querySelector('#bp-texto').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } });
    raiz.querySelector('#bp-agregar').addEventListener('click', () => { g.problemas = sel; m.cerrar(); pintar(); ui.toast(`${sel.length} problema(s) asociados. Recuerde guardar.`, 'aviso'); });
    buscar();
  }
  pintar();
}

/* ---------------- Datos heredados (RF-CAC-011; RF-CAC-EXP-006 y 007) ---------------- */
async function heredadosHtml(ctx, { solo = null } = {}) {
  const [problemas, aportes, postulados, enfoques] = await Promise.all([repo.listar('problemas'), repo.listar('tiposAporte'), repo.listar('postuladosTrashumana'), repo.listar('enfoquesEvidencia')]);
  const h = cac.heredarDatosCac(ctx.planeacion);
  const items = {
    problemas: ['Banco de Problemas Traslocales', h.problemas.map((x) => nombre(problemas, x)).join('; ') || '—'],
    aportes: ['Tipo de aporte esperado', h.aportes.map((x) => nombre(aportes, x)).join(', ') || '—'],
    postulado: ['Postulado Persona Trashumana', h.postulado ? nombre(postulados, h.postulado) : '—'],
    enfoque: ['Enfoque de evidencias', h.enfoque ? nombre(enfoques, h.enfoque) : '—'],
  };
  const claves = solo || Object.keys(items);
  return `<div class="sub-tarjeta heredados"><h4>${icono('candado', 16)}Datos heredados del CAC (solo lectura) <span class="mono texto-3" style="font-size:12px">T_C02 · cma.cac.heredar-general</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-011; RF-CAC-EXP-006 y 007')}</h4>
    <dl class="definiciones">${claves.map((c) => `<div><dt>${items[c][0]}</dt><dd>${esc(items[c][1])}</dd></div>`).join('')}</dl></div>`;
}

/* ======================= Etapa 2: Estructura (momentos) ======================= */
export async function estructura(cont, { id, query = {} }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad } = ctx;
  const hered = await heredadosHtml(ctx);
  const pintar = () => {
    const ms = ctx.planeacion.momentos;
    const cuerpo = `<section class="tarjeta">
      <div class="fila fila--entre"><h3 class="tarjeta__titulo" style="margin:0">${icono('capas')}Momentos del CAC (${ms.length})</h3>
        <button class="btn btn--primario" id="nuevo" data-editar>${icono('mas', 18)}Añadir momento</button></div>
      <p class="tarjeta__sub">Sin límite de momentos y sin Diagnóstico ni Nivelatorio. Cada momento agrupa experiencias y estas, actividades. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-007 a 015')}
        ${ui.marca('REQUIERE_VALIDACION', 'Relación de los momentos con el «módulo Académico» (F-Q-26)')}</p>
      ${pad.estado === 'EN_EDICION' && !cac.pendientesGeneral(ctx.planeacion.general).length ? '' : ui.aviso('Complete primero «Este es tu CAC»: sus datos se heredan en todos los momentos.', 'ambar', 'alerta')}
      <div class="pila" style="margin-top:12px">${ms.map((m, i) => {
        const exps = m.experiencias || []; const ok = exps.filter(cac.experienciaCompleta).length;
        return `<article class="tarjeta tarjeta--compacta momento-cac"><div class="fila fila--entre" style="gap:10px;flex-wrap:wrap">
          <div style="min-width:0"><h4 style="margin:0">${icono('diana', 16)} Momento ${i + 1}: ${esc(m.nombre)}</h4><p class="texto-2" style="margin:4px 0 0;font-size:13.5px"><b>REA:</b> ${esc(m.rea)}</p>
            <p class="texto-3" style="margin:4px 0 0;font-size:12.5px">${exps.length} experiencia(s) · ${ok} completa(s)</p></div>
          <div class="fila" style="gap:6px"><a class="btn btn--suave btn--sm" href="#/campos/${esc(pad.id)}/momento/${esc(m.id)}">${icono('flecha', 15)}Experiencias</a>
            <button class="btn btn--borde btn--sm" data-editar-m="${esc(m.id)}" data-editar>${icono('lapiz', 15)}Editar</button>
            <button class="btn btn--borde btn--sm btn--peligro-texto" data-eliminar-m="${esc(m.id)}" data-editar>${icono('papelera', 15)}Eliminar</button></div></div>
          ${ui.barra(exps.length ? Math.round((ok / exps.length) * 100) : 0, ok === exps.length && exps.length ? '' : 'lila')}</article>`;
      }).join('') || '<div class="vacio"><p>Aún no hay momentos. Use «Añadir momento».</p></div>'}</div></section>`;
    cont.innerHTML = k.pagina(ctx, { activa: 'estructura', migas: k.migas(ctx, { texto: 'Estructura' }), titulo: 'Estructura', icono: 'capas', cuerpo });
    k.montarNavegacion(cont, ctx);
    cont.querySelector('#nuevo').addEventListener('click', () => modalMomento(ctx, null, hered, pintar));
    cont.querySelectorAll('[data-editar-m]').forEach((b) => b.addEventListener('click', () => modalMomento(ctx, ctx.planeacion.momentos.find((m) => m.id === b.dataset.editarM), hered, pintar)));
    cont.querySelectorAll('[data-eliminar-m]').forEach((b) => b.addEventListener('click', () => {
      const m = ctx.planeacion.momentos.find((x) => x.id === b.dataset.eliminarM);
      const md = ui.modal({ titulo: 'Eliminar momento', cuerpo: `<p>¿Eliminar «${esc(m.nombre)}»? También se eliminan sus ${(m.experiencias || []).length} experiencia(s) y sus actividades.</p>`,
        pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--peligro" id="ok-del">Eliminar</button>' });
      md.elemento.querySelector('#ok-del').addEventListener('click', async () => {
        await k.guardar(ctx, { momentos: ctx.planeacion.momentos.filter((x) => x.id !== m.id) }); md.cerrar(); ui.toast('Momento eliminado.'); pintar();
      });
    }));
    k.bloquear(cont, ctx);
  };
  pintar();
  if (query.nuevo && ctx.editable) modalMomento(ctx, null, hered, pintar);
}

/** T_C01 a T_C03: añadir o editar un momento (nombre y REA; IA opcional y revisable). */
function modalMomento(ctx, existente, hered, alGuardar) {
  const m = existente ? structuredClone(existente) : { id: `mom-${Date.now().toString(36)}`, nombre: '', rea: '', experiencias: [] };
  const ia = ctx.regla('ia-activa');
  const md = ui.modal({ titulo: existente ? 'Editar momento' : 'Añadir momento', ancho: true, cuerpo: `<form id="f-mom" novalidate class="pila">
      ${k.campo('Nombre del momento', `<input class="control" id="m-nombre" value="${esc(m.nombre)}">`, { ob: true, id: 'm-nombre' })}
      ${k.campo('Resultado Esperado de Aprendizaje (REA) del momento', `<textarea class="control" id="m-rea" rows="3">${esc(m.rea)}</textarea>`, { ob: true, id: 'm-rea' })}
      ${ia ? `<div class="fila" style="gap:10px"><button type="button" class="btn btn--lila btn--sm" id="m-ia">${icono('chispa', 16)}Generar con IA</button><span class="texto-3" style="font-size:12.5px">Propone nombre y REA; revíselos antes de guardar. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-012')}</span></div>` : ''}
      ${hered}<div id="m-pend"></div></form>`,
  pie: `<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="m-guardar">${icono('guardar', 16)}Guardar momento</button>` });
  const r = md.elemento;
  r.querySelector('#m-ia')?.addEventListener('click', async (ev) => {
    ev.target.disabled = true; await esperar(ajustes().demoraMs);
    const n = ctx.planeacion.momentos.length + (existente ? 0 : 1);
    const rg = ctx.planeacion.general.reaGeneral;
    if (!r.querySelector('#m-nombre').value.trim()) r.querySelector('#m-nombre').value = `Momento ${n}: acercamiento al territorio`;
    r.querySelector('#m-rea').value = `${rg.verbo || 'Reconoce'} ${rg.descripcion || 'los saberes del territorio'} (propuesta de prueba para el momento ${n}).`;
    ui.toast('Propuesta generada: revísela y ajústela antes de guardar.', 'aviso'); ev.target.disabled = false;
  });
  r.querySelector('#m-guardar').addEventListener('click', async () => {
    m.nombre = r.querySelector('#m-nombre').value.trim(); m.rea = r.querySelector('#m-rea').value.trim();
    const pend = cac.pendientesMomento(m);
    if (pend.length) { r.querySelector('#m-pend').innerHTML = k.pendientesHtml(pend, 'Faltan obligatorios (G_C02 → No)'); return; }
    const lista = existente ? ctx.planeacion.momentos.map((x) => (x.id === m.id ? m : x)) : [...ctx.planeacion.momentos, m];
    await k.guardar(ctx, { momentos: lista });
    md.cerrar();
    if (existente) { ui.toast('Momento actualizado; se conservan sus experiencias.'); alGuardar(); return; }
    ui.toast('Momento guardado (T_C03). Registre ahora sus experiencias.');
    location.hash = `#/campos/${ctx.pad.id}/momento/${m.id}`;
  });
}

/* ======================= Momento: experiencias ======================= */
export async function momento(cont, { id, m: idM }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const m = ctx.planeacion.momentos.find((x) => x.id === idM);
  if (!m) { k.vistaNoDisponible(cont); return; }
  const [poblaciones] = await Promise.all([repo.listar('poblacionObjetivo')]);
  const hered = await heredadosHtml(ctx);
  const base = `#/campos/${ctx.pad.id}/momento/${m.id}`;
  const pintar = () => {
    const exps = m.experiencias || [];
    const cuerpo = `<section class="tarjeta"><h3 class="tarjeta__titulo">${icono('diana')}${esc(m.nombre)}</h3><p style="margin:0 0 10px"><b>REA del momento:</b> ${esc(m.rea)}</p>${hered}</section>
      <section class="tarjeta"><div class="fila fila--entre"><h3 class="tarjeta__titulo" style="margin:0">${icono('usuarios')}Experiencias del momento (${exps.length})</h3>
        <a class="btn btn--primario" href="${base}/experiencia/nueva" data-editar>${icono('mas', 18)}Agregar experiencia</a></div>
        <p class="tarjeta__sub">Cada experiencia define a quién va dirigida, su líder, las nueve fases de la MCA y sus actividades. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-EXP-001 a 013')}</p>
        <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>N.º</th><th>Experiencia</th><th>Grupo y población</th><th>Líder</th><th>Actividades</th><th>Estado</th><th></th></tr></thead><tbody>
        ${exps.map((e) => `<tr><td>${esc(e.numero)}</td><td><a href="${base}/experiencia/${esc(e.id)}"><b>${esc(e.nombre)}</b></a></td>
          <td>${esc(cac.GRUPOS_PARTICIPANTES[e.grupo] || '—')}<br><small class="texto-3">${esc(e.poblacion === cac.POBLACION_OTRA ? e.poblacionOtra : nombre(poblaciones, e.poblacion) || '—')}</small></td>
          <td>${esc((e.lider && ctx.lider && e.lider === ctx.lider.id) ? `${ctx.lider.nombreCompleto} (Líder del CAC)` : (e.lider ? nombrePersona(e.lider) : '—'))}</td>
          <td>${(e.actividades || []).filter((a) => a.completa).length} / ${(e.actividades || []).length}</td>
          <td>${cac.experienciaCompleta(e) ? ui.chip('Completa', 'verde', 'check') : ui.chip('Pendiente', 'ambar')}</td>
          <td class="fila" style="gap:4px;flex-wrap:nowrap"><a class="btn-accion" title="Abrir" href="${base}/experiencia/${esc(e.id)}">${icono('lapiz', 17)}</a>
            ${ui.accion('papelera', 'Eliminar', `data-del="${esc(e.id)}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</td></tr>`).join('') || '<tr><td colspan="7" class="tabla__vacia">Sin experiencias. Use «Agregar experiencia».</td></tr>'}
        </tbody></table></div></section>`;
    cont.innerHTML = k.pagina(ctx, { activa: 'estructura', sel: { momento: m.id }, migas: k.migas(ctx, { texto: 'Estructura', ruta: `#/campos/${ctx.pad.id}/estructura` }, { texto: m.nombre }), titulo: m.nombre, icono: 'diana', cuerpo });
    k.montarNavegacion(cont, ctx);
    cont.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      const e = m.experiencias.find((x) => x.id === b.dataset.del);
      const md = ui.modal({ titulo: 'Eliminar experiencia', cuerpo: `<p>¿Eliminar «${esc(e.nombre)}» y sus ${(e.actividades || []).length} actividad(es)?</p>`, pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--peligro" id="ok-del">Eliminar</button>' });
      md.elemento.querySelector('#ok-del').addEventListener('click', async () => {
        m.experiencias = m.experiencias.filter((x) => x.id !== e.id);
        await k.guardar(ctx, { momentos: ctx.planeacion.momentos.map((x) => (x.id === m.id ? m : x)) }); md.cerrar(); pintar();
      });
    }));
    k.bloquear(cont, ctx);
  };
  const personas = await repo.listar('funcionarios');
  const nombrePersona = (pid) => personas.find((p) => p.id === pid)?.nombreCompleto || pid;
  pintar();
}

/* ======================= Experiencia ======================= */
export async function experiencia(cont, { id, m: idM, e: idE }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const m = ctx.planeacion.momentos.find((x) => x.id === idM);
  const existente = m && idE !== 'nueva' ? (m.experiencias || []).find((x) => x.id === idE) : null;
  if (!m || (idE !== 'nueva' && !existente)) { k.vistaNoDisponible(cont); return; }
  const e = structuredClone(existente || { id: null, ...cac.experienciaVacia((m.experiencias || []).length + 1) });
  const [poblaciones, personas] = await Promise.all([repo.listar('poblacionObjetivo'), repo.listar('funcionarios')]);
  const hered = await heredadosHtml(ctx, { solo: ['aportes', 'enfoque'] });
  const ia = ctx.regla('ia-activa');
  const baseM = `#/campos/${ctx.pad.id}/momento/${m.id}`;
  let busqueda = null;

  function pintar(pend = []) {
    const lider = personas.find((p) => p.id === e.lider);
    const pobs = poblaciones.filter((p) => p.grupo === e.grupo);
    const acts = e.actividades || [];
    const cuerpo = `<form id="f-exp" class="pila formulario-cac" novalidate>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('documento')}Datos generales <span class="mono texto-3" style="font-size:12px">T_C04</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-EXP-002')}</h3>
        <div class="rejilla" style="grid-template-columns:minmax(0,1fr) 140px">
          ${k.campo('Nombre de la experiencia', `<input class="control" data-k="nombre" value="${esc(e.nombre)}">`, { ob: true })}
          ${k.campo('Número', `<input class="control" type="number" min="1" step="1" data-k="numero" data-num value="${esc(e.numero)}">`, { ob: true })}
          ${k.campo('Descripción', `<textarea class="control" rows="3" data-k="descripcion">${esc(e.descripcion)}</textarea>`, { ob: true, ancho: true })}
        </div></section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('usuarios')}Grupo participante y población objetivo <span class="mono texto-3" style="font-size:12px">T_C05 · T_C06</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-EXP-003 a 005')}</h3>
        <div class="rejilla rejilla--2">
          ${k.campo('Grupo participante', `<select class="control" data-k="grupo" id="x-grupo"><option value="">Seleccione…</option>${Object.entries(cac.GRUPOS_PARTICIPANTES).map(([v, t]) => `<option value="${v}" ${e.grupo === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`, { ob: true })}
          ${k.campo('Población objetivo', `<select class="control" data-k="poblacion" id="x-pob" ${e.grupo ? '' : 'disabled'}><option value="">${e.grupo ? 'Seleccione…' : 'Primero el grupo'}</option>${pobs.map((p) => `<option value="${esc(p.id)}" ${e.poblacion === p.id ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select>`, { ob: true, ayuda: 'La lista depende del grupo (RF-CAC-EXP-004).' })}
          ${e.poblacion === cac.POBLACION_OTRA ? k.campo('Especifique cuál', `<input class="control" data-k="poblacionOtra" value="${esc(e.poblacionOtra)}">`, { ob: true }) : ''}
        </div>
        <h4 style="margin:14px 0 8px">Caracterización de participantes</h4>
        <div class="rejilla rejilla--2">
          ${k.campo('Perfil o características', `<textarea class="control" rows="2" data-c="perfil">${esc(e.caracterizacion.perfil)}</textarea>`)}
          ${k.campo('Cantidad prevista', `<input class="control" type="number" min="1" step="1" data-c="cantidad" data-num value="${esc(e.caracterizacion.cantidad ?? '')}">`)}
          ${k.campo('Rol en la experiencia', `<input class="control" data-c="rol" value="${esc(e.caracterizacion.rol)}">`)}
          ${k.campo('Condiciones de participación', `<textarea class="control" rows="2" data-c="condiciones">${esc(e.caracterizacion.condiciones)}</textarea>`)}
        </div>
        <p class="texto-3" style="font-size:12.5px;margin:6px 0 0">Obligatoriedad de la caracterización no documentada: se registra como opcional. ${ui.marca('REQUIERE_VALIDACION', 'E2 RF-CAC-EXP-005 dice «permitir registrar»')}</p></section>
      ${hered}
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('usuario')}Líder de la experiencia <span class="mono texto-3" style="font-size:12px">T_C07 · T_C08 · cma.personas.consultar-lider</span></h3>
        <p class="tarjeta__sub">Busque por número de documento o nombre. Puede ser distinto del Líder del CAC. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-EXP-008')} ${ui.marca('INFORMACION_FALTANTE', 'Fuente de cargo, sede y área (F-Q-27); permisos del líder de la experiencia (F-Q-32)')}</p>
        <div class="fila" style="gap:8px;flex-wrap:nowrap"><input class="control" id="x-buscar" placeholder="Documento o nombre"><button type="button" class="btn btn--borde" id="x-btn-buscar" data-editar>${icono('buscar', 16)}Buscar</button></div>
        <div id="x-res" style="margin-top:8px">${busqueda ? resultadosHtml() : ''}</div>
        ${lider ? `<dl class="definiciones" style="margin-top:10px" id="x-lider"><div><dt>Líder</dt><dd><b>${esc(lider.nombreCompleto)}</b>${lider.id === ctx.pad.responsable ? ' · Líder del CAC' : ''}</dd></div>
          <div><dt>Cargo</dt><dd>${esc(lider.cargo)}</dd></div><div><dt>Sede, seccional o extensión</dt><dd>${esc(lider.sede)}</dd></div><div><dt>Área</dt><dd>${esc(lider.area)}</dd></div></dl>` : `<p class="texto-3" id="x-lider">Sin líder seleccionado.</p>`}
      </section>
      <section class="tarjeta"><div class="fila fila--entre"><h3 class="tarjeta__titulo" style="margin:0">${icono('lista')}Fases del Modelo de Campos de Aprendizaje <span class="mono texto-3" style="font-size:12px">T_C09</span></h3>
        ${ia ? `<button type="button" class="btn btn--lila btn--sm" id="x-ia" data-editar>${icono('chispa', 16)}Generar con IA</button>` : ''}</div>
        <p class="tarjeta__sub">Nueve fases obligatorias, hasta ${cac.MAX_TEXTO} caracteres cada una. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-EXP-009 a 011')}</p>
        <div class="pila">${cac.FASES.map((f, i) => k.campo(f, `<textarea class="control" rows="2" data-fase="f${i + 1}" data-max="${cac.MAX_TEXTO}">${esc(e.fases[`f${i + 1}`])}</textarea>`, { ob: true })).join('')}
          ${k.campo('Descripción fases 7 y 8', `<textarea class="control" rows="2" data-k="fases78" data-max="${cac.MAX_TEXTO}">${esc(e.fases78)}</textarea>`, { ayuda: 'Cómo se desarrollarán el análisis y la retroalimentación (RF-CAC-EXP-010).' })}</div>
      </section>
      <div id="pend">${pend.length ? k.pendientesHtml(pend, 'No se guardó la experiencia. Faltan obligatorios (G_C04 → No)') : ''}</div>
      <div class="acciones-pie"><a class="btn btn--borde" href="${baseM}">Volver al momento</a><span style="flex:1"></span>
        <button type="button" class="btn btn--borde" id="x-borrador" data-editar>${icono('guardar', 18)}Guardar borrador</button>
        <button type="button" class="btn btn--primario" id="x-guardar" data-editar>${icono('check', 18)}Guardar experiencia</button></div>
    </form>
    <section class="tarjeta" id="actividades"><div class="fila fila--entre"><h3 class="tarjeta__titulo" style="margin:0">${icono('calendario')}Actividades de la experiencia (${acts.length})</h3>
      ${e.id ? `<a class="btn btn--primario" href="${baseM}/experiencia/${esc(e.id)}/actividad/nueva" data-editar>${icono('mas', 18)}Crear actividad</a>` : ''}</div>
      <p class="tarjeta__sub">${e.id ? 'Programación por semanas, días u horas; lugar por sesión; recursos, software, fases 4 y 5 e instrumentos.' : 'Guarde la experiencia para crear sus actividades.'} ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-ACT-001 a 009')}</p>
      ${acts.length ? `<div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Actividad</th><th>Programación</th><th>Modalidad</th><th>Sesiones</th><th>Estado</th><th></th></tr></thead><tbody>
        ${acts.map((a) => `<tr><td><a href="${baseM}/experiencia/${esc(e.id)}/actividad/${esc(a.id)}"><b>${esc(a.nombre)}</b></a></td><td>${esc(a.duracion)} ${esc(cac.UNIDADES[a.unidad]?.toLowerCase())} · inicio ${esc(a.inicio)}</td>
          <td>${esc(a.modalidad || '—')}</td><td>${(a.sesiones || []).length}</td><td>${a.completa ? ui.chip('Completa', 'verde', 'check') : ui.chip('Borrador', 'lila')}</td>
          <td class="fila" style="gap:4px;flex-wrap:nowrap"><a class="btn-accion" title="Editar" href="${baseM}/experiencia/${esc(e.id)}/actividad/${esc(a.id)}">${icono('lapiz', 17)}</a>
          ${ui.accion('papelera', 'Eliminar', `data-del-act="${esc(a.id)}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</td></tr>`).join('')}
      </tbody></table></div>` : ''}</section>`;
    cont.innerHTML = k.pagina(ctx, { activa: 'estructura', sel: { momento: m.id, experiencia: e.id }, titulo: e.nombre || 'Nueva experiencia', icono: 'usuarios', cuerpo,
      migas: k.migas(ctx, { texto: 'Estructura', ruta: `#/campos/${ctx.pad.id}/estructura` }, { texto: m.nombre, ruta: baseM }, { texto: e.nombre || 'Nueva experiencia' }) });
    k.montarNavegacion(cont, ctx);
    ui.montarContadores(cont);
    montar();
    k.bloquear(cont, ctx);
  }
  function resultadosHtml() {
    if (busqueda.error) return ui.aviso(esc(busqueda.error), 'rojo', 'alerta');
    return `<div class="fila fila--entre" style="margin-bottom:6px"><small>${busqueda.datos.length} resultado(s)</small>${ui.datoSimulado('Fuente de personas', busqueda.fechaExtracto)}</div>
      <ul class="lista-res">${busqueda.datos.map((p) => `<li><div><b>${esc(p.nombreCompleto)}</b><small>${esc(p.documento)} · ${esc(p.cargo)}</small></div>
        <button type="button" class="btn btn--suave btn--sm" data-lider="${esc(p.id)}" data-editar>Seleccionar</button></li>`).join('') || '<li class="texto-3">Sin resultados.</li>'}</ul>`;
  }
  const leer = () => {
    const f = cont.querySelector('#f-exp'); if (!f) return;
    f.querySelectorAll('[data-k]').forEach((x) => { e[x.dataset.k] = x.hasAttribute('data-num') ? (x.value === '' ? null : Number(x.value)) : x.value; });
    f.querySelectorAll('[data-c]').forEach((x) => { e.caracterizacion[x.dataset.c] = x.hasAttribute('data-num') ? (x.value === '' ? null : Number(x.value)) : x.value; });
    f.querySelectorAll('[data-fase]').forEach((x) => { e.fases[x.dataset.fase] = x.value; });
  };
  async function persistir(completa) {
    const reg = { ...e, id: e.id || `exp-${Date.now().toString(36)}`, completa };
    const lista = [...(m.experiencias || [])]; const i = lista.findIndex((x) => x.id === reg.id);
    if (i >= 0) lista[i] = reg; else lista.push(reg);
    m.experiencias = lista;
    await k.guardar(ctx, { momentos: ctx.planeacion.momentos.map((x) => (x.id === m.id ? m : x)) });
    const nueva = !e.id; e.id = reg.id; e.completa = completa;
    if (nueva) history.replaceState(null, '', `${baseM}/experiencia/${reg.id}`);
  }
  function montar() {
    cont.querySelector('#x-grupo').addEventListener('change', () => { leer(); e.poblacion = ''; e.poblacionOtra = ''; pintar(); });
    cont.querySelector('#x-pob').addEventListener('change', () => { leer(); pintar(); });
    const buscar = async () => {
      leer(); cont.querySelector('#x-res').innerHTML = ui.spinner('Consultando la fuente de personas…');
      try { busqueda = await consultarPersona(cont.querySelector('#x-buscar').value); } catch (err) { busqueda = { error: err.message }; }
      cont.querySelector('#x-res').innerHTML = resultadosHtml(); montarLider();
    };
    const montarLider = () => cont.querySelectorAll('[data-lider]').forEach((b) => b.addEventListener('click', () => { leer(); e.lider = b.dataset.lider; busqueda = null; pintar(); }));
    cont.querySelector('#x-btn-buscar').addEventListener('click', buscar);
    cont.querySelector('#x-buscar').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); buscar(); } });
    montarLider();
    cont.querySelector('#x-ia')?.addEventListener('click', async (ev) => {
      leer(); ev.target.disabled = true; await esperar(ajustes().demoraMs);
      let n = 0;
      cac.FASES.forEach((f, i) => { const kf = `f${i + 1}`; if (!String(e.fases[kf]).trim()) { e.fases[kf] = `${f.split('. ')[1]} de la experiencia «${e.nombre || 'sin nombre'}» (propuesta de prueba de la IA simulada; revísela).`; n += 1; } });
      pintar(); ui.toast(n ? `Se propusieron ${n} fase(s) vacías. Revíselas antes de guardar.` : 'Todas las fases ya tienen texto.', 'aviso');
    });
    cont.querySelector('#x-borrador').addEventListener('click', async () => {
      leer();
      if (!String(e.nombre).trim()) { pintar(['Nombre de la experiencia (necesario para guardar el borrador)']); return; }
      await persistir(false); ui.toast('Borrador de la experiencia guardado.'); pintar();
    });
    cont.querySelector('#x-guardar').addEventListener('click', async () => {
      leer();
      const pend = cac.pendientesExperiencia(e);
      if (pend.length) { pintar(pend); cont.querySelector('#pend').scrollIntoView({ block: 'center' }); return; }
      await persistir(true);
      ui.toast(e.actividades.length ? 'Experiencia guardada (T_C10).' : 'Experiencia guardada (T_C10). Cree ahora sus actividades.');
      pintar(); if (!e.actividades.length) cont.querySelector('#actividades').scrollIntoView({ block: 'start' });
    });
    cont.querySelectorAll('[data-del-act]').forEach((b) => b.addEventListener('click', async () => {
      leer(); e.actividades = e.actividades.filter((a) => a.id !== b.dataset.delAct); await persistir(e.completa); ui.toast('Actividad eliminada.'); pintar();
    }));
  }
  pintar();
}
