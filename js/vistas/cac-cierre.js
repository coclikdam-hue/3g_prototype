/**
 * Etapas 3 y 4 de la planeación del CAC y cierre:
 * - Articulación (HU-69): T_D01, G_D01, T_D02 (cma.academico.consultar-campos), T_D03, T_D04, T_D05.
 * - Microcredenciales e insignias digitales (HU-70): T_E01, G_E01, T_E02, T_E03, T_E04, G_E03, G_E05.
 * - Finalizar y publicar (HU-72): T_F01 a T_F07, G_F01 a G_F03.
 * Fuentes: E2 RF-CAC-ART-001 a 006; RF-CAC-MIC-001 a 017 (p. 58–62); RF-CMA-CAC-002 (p. 46); reglas generales 6–7 (p. 63).
 */
import * as repo from '../datos/repositorio.js';
import { perfilActivo, persona } from '../nucleo/sesion.js';
import { cambiarEstado } from '../flujo/maquina-estados.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { consultarCamposDisponibles } from '../servicios/academico.js';
import * as cac from '../servicios/cac.js';
import * as rec from '../servicios/reconocimiento.js';
import * as k from './cac-comun.js';

/* ======================= Etapa 3: Articulación ======================= */
export async function articulacion(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const todos = await repo.listar('pads');
  const nombreCampo = (pid) => { const p = todos.find((x) => x.id === pid); return p ? `${p.codigo} · ${p.campo}` : pid; };
  let lista = structuredClone(ctx.planeacion.articulaciones);
  let noAplica = !!ctx.planeacion.noAplica;
  let tipo = noAplica ? 'NO_APLICA' : '';
  let disponibles = null;
  let editando = null;

  function pintar(msg = '') {
    const cuerpo = `<section class="tarjeta formulario-cac">
      <h3 class="tarjeta__titulo">${icono('nodos')}Articulación con otros Campos de Aprendizaje <span class="mono texto-3" style="font-size:12px">T_D01 · G_D01</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-ART-001 a 006')}</h3>
      ${ui.aviso(`Los campos disponibles deberían venir del «módulo Académico»; en el prototipo se listan los campos registrados en el CMA. ${ui.marca('REQUIERE_VALIDACION', 'F-Q-26')}`, 'ambar', 'alerta')}
      <fieldset class="grupo-lugar" style="margin-top:12px"><legend>Tipo de articulación</legend><div class="fila" style="gap:16px;flex-wrap:wrap">
        ${Object.entries(cac.TIPOS_ARTICULACION).map(([v, t]) => `<label class="fila" style="gap:6px"><input type="radio" name="tipo-art" value="${v}" ${tipo === v ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>
      ${tipo && tipo !== 'NO_APLICA' ? `<div class="sub-tarjeta" style="margin-top:12px">
        <div class="fila fila--entre"><h4 style="margin:0">${icono('buscar', 16)}${esc(cac.TIPOS_ARTICULACION[tipo])} disponibles <span class="mono texto-3" style="font-size:12px">T_D02 · cma.academico.consultar-campos</span></h4>
          <button type="button" class="btn btn--borde btn--sm" id="consultar" data-editar>${icono('sincronizar', 15)}Consultar</button></div>
        <div id="disp" style="margin-top:8px">${disponibles ? disponiblesHtml() : '<p class="texto-3">Consulte los campos disponibles para seleccionar uno o varios.</p>'}</div>
        <div class="rejilla rejilla--2" style="margin-top:10px">
          ${k.campo('Campo de experiencia relacionado', `<textarea class="control" id="a-exp" rows="2">${esc(editando?.experiencia || '')}</textarea>`, { ayuda: 'Texto abierto (RF-CAC-ART-004).' })}
          ${k.campo('Propósito de la articulación', `<textarea class="control" id="a-prop" rows="2">${esc(editando?.proposito || '')}</textarea>`, { ayuda: 'Texto abierto (RF-CAC-ART-005).' })}
        </div>
        <div class="fila" style="justify-content:flex-end"><button type="button" class="btn btn--primario btn--sm" id="agregar" data-editar>${icono(editando?.id ? 'check' : 'mas', 15)}${editando?.id ? 'Actualizar articulación' : 'Agregar articulación'}</button></div>
      </div>` : ''}
      ${tipo === 'NO_APLICA' ? `<p style="margin-top:12px">${ui.chip('No aplica', 'gris')} El CAC no se articula con otro Campo de Aprendizaje (regla 3).</p>` : ''}
      <div id="msg">${msg}</div></section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('lista')}Articulaciones registradas (${noAplica && tipo === 'NO_APLICA' ? 'No aplica' : lista.length})</h3>
        <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Tipo</th><th>Campos asociados</th><th>Experiencia relacionada</th><th>Propósito</th><th></th></tr></thead><tbody>
        ${tipo === 'NO_APLICA' ? '<tr><td colspan="5" class="tabla__vacia">«No aplica»: no se asocia ningún campo.</td></tr>' : lista.map((a, i) => `<tr><td>${ui.chip(a.tipo, 'verde-claro')}</td><td>${a.campos.map((c) => `<div>${esc(nombreCampo(c))}</div>`).join('')}</td>
          <td>${esc(a.experiencia || '—')}</td><td>${esc(a.proposito || '—')}</td><td class="fila" style="gap:4px;flex-wrap:nowrap">${ui.accion('lapiz', 'Editar', `data-edit="${i}" data-editar`)}
          ${ui.accion('papelera', 'Eliminar', `data-del="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</td></tr>`).join('') || '<tr><td colspan="5" class="tabla__vacia">Sin articulaciones.</td></tr>'}
        </tbody></table></div>
        <div class="fila" style="justify-content:flex-end;margin-top:12px"><button type="button" class="btn btn--primario" id="guardar" data-editar>${icono('guardar', 18)}Guardar articulación</button></div>
        <p class="texto-3" style="font-size:12.5px;margin:6px 0 0">T_D05 · cma.cac.guardar-articulacion</p></section>`;
    cont.innerHTML = k.pagina(ctx, { activa: 'articulacion', migas: k.migas(ctx, { texto: 'Articulación' }), titulo: 'Articulación', icono: 'nodos', cuerpo });
    k.montarNavegacion(cont, ctx);
    montar();
    k.bloquear(cont, ctx);
  }
  function disponiblesHtml() {
    if (disponibles.error) return ui.aviso(esc(disponibles.error), 'rojo', 'alerta');
    const sel = editando?.campos || [];
    return `<div class="fila fila--entre" style="margin-bottom:6px"><small>${disponibles.datos.length} campo(s)</small>${ui.datoSimulado('Campos registrados en el CMA (F-Q-26)', disponibles.fechaExtracto)}</div>
      <ul class="lista-res">${disponibles.datos.map((p) => `<li><label class="fila" style="gap:8px;flex:1;cursor:pointer"><input type="checkbox" data-campo="${esc(p.id)}" ${sel.includes(p.id) ? 'checked' : ''}>
        <div><b>${esc(p.campo)}</b><small>${esc(p.codigo)}</small></div></label>${ui.chipEstado(p.estado)}</li>`).join('') || '<li class="texto-3">No hay campos de este tipo.</li>'}</ul>`;
  }
  const leerForm = () => {
    if (!editando) editando = { campos: [] };
    editando.campos = [...cont.querySelectorAll('[data-campo]:checked')].map((x) => x.dataset.campo);
    editando.experiencia = cont.querySelector('#a-exp')?.value.trim() || '';
    editando.proposito = cont.querySelector('#a-prop')?.value.trim() || '';
  };
  function montar() {
    cont.querySelectorAll('[name=tipo-art]').forEach((r) => r.addEventListener('change', () => {
      tipo = r.value; disponibles = null; editando = null;
      if (tipo === 'NO_APLICA' && lista.length) pintar(ui.aviso('Al guardar con «No aplica» se retiran las articulaciones registradas (regla 3).', 'ambar', 'alerta')); else pintar();
    }));
    cont.querySelector('#consultar')?.addEventListener('click', async () => {
      if (cont.querySelector('#a-exp')) leerForm();
      cont.querySelector('#disp').innerHTML = ui.spinner('Consultando campos disponibles…');
      try { const r = await consultarCamposDisponibles(tipo); disponibles = { ...r, datos: r.datos.filter((p) => p.id !== ctx.pad.id) }; } catch (e) { disponibles = { error: e.message }; }
      pintar();
    });
    cont.querySelector('#agregar')?.addEventListener('click', () => {
      leerForm();
      if (!editando.campos.length) { pintar(ui.aviso('Seleccione uno o varios campos (T_D03).', 'rojo', 'alerta')); return; }
      const reg = { id: editando.id || `art-${Date.now().toString(36)}`, tipo, campos: editando.campos, experiencia: editando.experiencia, proposito: editando.proposito };
      const i = lista.findIndex((a) => a.id === reg.id);
      if (i >= 0) lista[i] = reg; else lista.push(reg);
      noAplica = false; editando = null; disponibles = null;
      pintar(ui.aviso('Articulación agregada. Recuerde «Guardar articulación».', '', 'info'));
    });
    cont.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', async () => {
      editando = structuredClone(lista[Number(b.dataset.edit)]); tipo = editando.tipo;
      try { const r = await consultarCamposDisponibles(tipo); disponibles = { ...r, datos: r.datos.filter((p) => p.id !== ctx.pad.id) }; } catch (e) { disponibles = { error: e.message }; }
      pintar();
    }));
    cont.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { lista.splice(Number(b.dataset.del), 1); pintar(); }));
    cont.querySelector('#guardar').addEventListener('click', async () => {
      if (tipo !== 'NO_APLICA' && !lista.length) { pintar(ui.aviso('Agregue al menos una articulación o seleccione «No aplica».', 'rojo', 'alerta')); return; }
      noAplica = tipo === 'NO_APLICA';
      if (noAplica) lista = [];
      await k.guardar(ctx, { articulaciones: lista, noAplica });
      ui.toast('Articulación guardada (T_D05).');
      pintar();
    });
  }
  pintar();
}

/* ======================= Etapa 4: Microcredenciales e insignias ======================= */
const estadoChip = (s) => ui.chip(rec.ESTADOS[s.estado]?.nombre || s.estado, rec.ESTADOS[s.estado]?.tono || 'gris');
const voboTexto = (s) => `${(s.vobos || []).length} de ${rec.ORDEN_VOBO.length} Vo. Bo.`;

export async function reconocimientos(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const ms = ctx.planeacion.momentos;
  let selM = ms[0]?.id || ''; let selE = [];
  const momentoSel = () => ms.find((m) => m.id === selM);
  function pintar() {
    const m = momentoSel(); const exps = m?.experiencias || [];
    const completo = exps.length > 0 && selE.length === exps.length;
    const tipo = !selE.length ? null : completo ? 'MICROCREDENCIAL' : 'INSIGNIA';
    const porResponder = ctx.solicitudes.filter((s) => s.estado === 'APROBADA' && !s.respuestaOtro);
    const cuerpo = `${porResponder.length && ctx.editable ? `<div class="aviso aviso--verde" id="g-e05">${icono('checkCirculo', 18)}<div><b>${porResponder.length} solicitud(es) con los tres Vo. Bo.</b> (${porResponder.map((s) => esc(s.nombre)).join(', ')}).
        <p style="margin:6px 0"><b>¿Solicitar otro reconocimiento?</b> <span class="mono texto-3" style="font-size:12px">G_E05</span></p>
        <div class="fila" style="gap:8px"><button class="btn btn--primario btn--sm" id="otro-si">Sí, otro reconocimiento</button><button class="btn btn--suave btn--sm" id="otro-no">No por ahora</button></div></div></div>` : ''}
      <section class="tarjeta formulario-cac" id="seleccion">
      <h3 class="tarjeta__titulo">${icono('insignia')}Seleccionar momento y experiencias a reconocer <span class="mono texto-3" style="font-size:12px">T_E01 · G_E01</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-MIC-001 y 002')}</h3>
      <p class="tarjeta__sub">Microcredencial por el logro completo del momento (todas sus experiencias); insignia digital por experiencia individual.</p>
      ${ms.length ? `<div class="rejilla rejilla--2">${k.campo('Momento', `<select class="control" id="r-mom">${ms.map((x) => `<option value="${esc(x.id)}" ${selM === x.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select>`)}</div>
        <div class="pila" style="gap:6px;margin-top:8px">${exps.map((e) => `<label class="opcion-mini"><input type="checkbox" data-exp="${esc(e.id)}" ${selE.includes(e.id) ? 'checked' : ''}><span><b>${esc(k.nombreExp(e))}</b><small>${cac.experienciaCompleta(e) ? 'Completa' : 'Experiencia pendiente en la estructura'}</small></span></label>`).join('') || '<p class="texto-3">El momento no tiene experiencias.</p>'}</div>
        <div style="margin-top:10px" id="r-tipo">${tipo ? ui.aviso(tipo === 'MICROCREDENCIAL' ? '<b>Logro completo del momento:</b> se diligencia una solicitud de <b>microcredencial</b> (T_E02).'
          : `<b>Experiencias individuales:</b> se diligencia una solicitud de <b>insignia digital</b> por cada experiencia seleccionada (${selE.length}) (T_E03).`, '', 'info') : '<p class="texto-3">Seleccione las experiencias.</p>'}</div>
        <div class="fila" style="justify-content:flex-end"><button class="btn btn--primario" id="diligenciar" ${tipo ? '' : 'disabled'} data-editar>${icono('documento', 18)}Diligenciar solicitud</button></div>`
      : ui.aviso('Primero registre momentos y experiencias en la Estructura.', 'ambar', 'alerta')}
      </section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('lista')}Solicitudes de reconocimiento (${ctx.solicitudes.length})</h3>
        <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Tipo</th><th>Nombre</th><th>Momento / experiencia</th><th>Estado</th><th>Vo. Bo.</th><th></th></tr></thead><tbody>
        ${ctx.solicitudes.map((s) => { const mm = ms.find((x) => x.id === s.momento); return `<tr><td>${ui.chip(rec.TIPOS[s.tipo], s.tipo === 'MICROCREDENCIAL' ? 'verde-claro' : 'lila')}</td><td><b>${esc(s.nombre || 'Sin nombre')}</b></td>
          <td>${esc(mm?.nombre || s.momento)}${s.tipo === 'INSIGNIA' ? `<br><small class="texto-3">${esc((s.experiencias || []).map((e) => k.nombreExp(mm?.experiencias?.find((x) => x.id === e) || { nombre: e })).join(', '))}</small>` : ''}</td>
          <td>${estadoChip(s)}</td><td>${voboTexto(s)}</td><td><a class="btn btn--suave btn--sm" href="#/campos/${esc(ctx.pad.id)}/reconocimientos/${esc(s.id)}">${icono('flecha', 15)}Abrir</a></td></tr>`; }).join('') || '<tr><td colspan="6" class="tabla__vacia">Sin solicitudes.</td></tr>'}
        </tbody></table></div></section>`;
    cont.innerHTML = k.pagina(ctx, { activa: 'reconocimientos', migas: k.migas(ctx, { texto: 'Microcredenciales e insignias' }), titulo: 'Microcredenciales e insignias digitales', icono: 'insignia', cuerpo });
    k.montarNavegacion(cont, ctx);
    cont.querySelector('#r-mom')?.addEventListener('change', (e) => { selM = e.target.value; selE = []; pintar(); });
    cont.querySelectorAll('[data-exp]').forEach((x) => x.addEventListener('change', () => { selE = [...cont.querySelectorAll('[data-exp]:checked')].map((y) => y.dataset.exp); pintar(); }));
    cont.querySelector('#otro-si')?.addEventListener('click', async () => { await responder(true); cont.querySelector('#seleccion').scrollIntoView({ block: 'start' }); });
    cont.querySelector('#otro-no')?.addEventListener('click', () => responder(false));
    cont.querySelector('#diligenciar')?.addEventListener('click', async () => {
      const mm = momentoSel(); const tipoSol = selE.length === mm.experiencias.length ? 'MICROCREDENCIAL' : 'INSIGNIA';
      const grupos = tipoSol === 'MICROCREDENCIAL' ? [selE] : selE.map((e) => [e]);
      const creadas = [];
      for (const g of grupos) creadas.push(await repo.guardar('solicitudesReconocimiento', await borrador(ctx, mm, tipoSol, g)));
      ui.toast(creadas.length > 1 ? `Se crearon ${creadas.length} solicitudes de insignia en borrador.` : 'Solicitud creada en borrador.');
      location.hash = `#/campos/${ctx.pad.id}/reconocimientos/${creadas[0].id}`;
    });
    k.bloquear(cont, ctx);
  }
  async function responder(si) {
    for (const s of ctx.solicitudes.filter((x) => x.estado === 'APROBADA' && !x.respuestaOtro)) await repo.guardar('solicitudesReconocimiento', { ...s, respuestaOtro: si ? 'SI' : 'NO' });
    ctx.solicitudes = await repo.listar('solicitudesReconocimiento', { pad: ctx.pad.id });
    if (!si) ui.toast('Puede continuar con «Finalizar y publicar».');
    pintar();
  }
  pintar();
}

/** T_E04: precarga los datos ya registrados (RF-CAC-MIC-005 y 017; HU-70 CA3). Solicitante = Líder del CAC (F-Q-28). */
async function borrador(ctx, m, tipo, experiencias) {
  const lider = ctx.lider || {};
  const exps = m.experiencias.filter((e) => experiencias.includes(e.id));
  const acts = exps.flatMap((e) => e.actividades || []);
  return {
    tipo, pad: ctx.pad.id, momento: m.id, experiencias, estado: 'BORRADOR', creadaPor: lider.id, fuente: 'CMA',
    solicitante: { sede: lider.sede || ctx.unidad?.nombre || '', facultad: ctx.facultad?.nombre || '', programa: ctx.programa?.nombre || '', nombre: lider.nombreCompleto || '', identificacion: lider.documento || '', correo: lider.correo || '' },
    resultadoGlobal: tipo === 'MICROCREDENCIAL' ? 'COMPLETO' : 'NO_COMPLETO', valorAprobatorio: '', modalidad: [...new Set(acts.map((a) => a.modalidad).filter(Boolean))].length === 1 ? acts[0].modalidad : '',
    nombre: '', descripcion: tipo === 'MICROCREDENCIAL' ? m.rea : exps[0]?.descripcion || '', rea: m.rea, duracion: { valor: null, unidad: '' },
    habilidades: [], competencias: [], caducidad: false, tiempo: '', perfilAcreditado: '', imagen: '', vobos: [], historial: [{ fecha: new Date().toISOString(), accion: 'Borrador creado', persona: lider.id }],
  };
}

/** Vista del formato digitalizado (solo lectura), compartida con la bandeja de Vo. Bo. */
export function formatoHtml(s, { cacPad, momento } = {}) {
  const dl = (kk, v) => `<div><dt>${kk}</dt><dd>${v || '—'}</dd></div>`;
  const so = s.solicitante || {};
  const exps = (s.experiencias || []).map((e) => k.nombreExp(momento?.experiencias?.find((x) => x.id === e) || { nombre: e }));
  return `<section class="tarjeta formato-miuf">
    <div class="formato-miuf__cab"><div><b>Solicitud de ${s.tipo === 'MICROCREDENCIAL' ? 'Microcredenciales' : 'Insignias'} Digitales</b><small>Macroproceso misional: ${rec.FORMATO.macroproceso}</small></div>
      <div class="mono" style="font-size:12px;text-align:right">Código ${rec.FORMATO.codigo} · Versión ${rec.FORMATO.version}<br>Vigencia ${rec.FORMATO.vigencia}</div></div>
    ${ui.marca('CONTRADICCION_DOCUMENTAL', 'Ambos formatos citan el mismo código MIUF085 (F-Q-29)')}
    <h4>Datos del solicitante</h4><dl class="definiciones">${[dl('Sede', esc(so.sede)), dl('Facultad', esc(so.facultad)), dl('Programa académico', esc(so.programa)), dl('Nombres y apellidos', esc(so.nombre)), dl('Identificación', esc(so.identificacion)), dl('Correo electrónico', esc(so.correo))].join('')}</dl>
    <h4>Campo de Aprendizaje y ${s.tipo === 'MICROCREDENCIAL' ? 'momento acreditable' : 'experiencia'}</h4><dl class="definiciones">${[dl('Campo de Aprendizaje', esc(`${cacPad?.codigo || ''} · ${cacPad?.campo || ''}`)), dl('Momento', esc(momento?.nombre)), dl('Experiencias', esc(exps.join('; '))),
      dl('Resultado global', s.resultadoGlobal === 'COMPLETO' ? 'Logro completo del momento' : 'Logro no completo'), dl('Valor aprobatorio', esc(s.valorAprobatorio)), dl('Modalidad', esc(s.modalidad))].join('')}</dl>
    <h4>Metadatos</h4><dl class="definiciones">${[dl('Nombre', esc(s.nombre)), dl(s.tipo === 'MICROCREDENCIAL' ? 'Descripción del momento' : 'Descripción de la experiencia vivenciada', esc(s.descripcion)), dl('Logro esperado (REA)', esc(s.rea)),
      dl('Duración', s.duracion?.valor ? `${esc(s.duracion.valor)} ${esc(s.duracion.unidad)}` : ''), dl('Habilidades', (s.habilidades || []).map(esc).join('; ')), dl('Competencias', (s.competencias || []).map(esc).join('; ')),
      dl('Caducidad', s.caducidad ? `Sí · ${esc(s.tiempo)}` : 'No'), dl('Perfil del acreditado', esc(s.perfilAcreditado)), dl('Imagen', esc(s.imagen))].join('')}</dl>
    <h4>Firmas y aprobaciones ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-MIC-016')} ${ui.marca('INFORMACION_FALTANTE', 'Orden, firma digital y devolución (F-Q-30)')}</h4>
    <div class="firmas">${[{ nombre: 'Solicitante', v: s.estado !== 'BORRADOR' ? { nombre: so.nombre, cargo: 'Líder del CAC', fecha: (s.historial || []).find((h) => h.accion === 'Enviada a Vo. Bo.')?.fecha } : null },
      ...rec.ORDEN_VOBO.map((o) => ({ nombre: o.nombre, v: (s.vobos || []).find((x) => x.rol === o.rol) }))].map((f) => `<div class="firma ${f.v ? 'firma--hecha' : ''}"><small>${esc(f.nombre)}</small>
        ${f.v ? `<span class="firma__trazo">${esc(f.v.nombre)}</span><b>${esc(f.v.nombre)}</b><span>${esc(f.v.cargo)}</span><small class="texto-3">${fmtFecha(f.v.fecha)} · firma simulada</small>` : '<span class="texto-3">Pendiente</span>'}</div>`).join('')}</div>
  </section>`;
}

export async function solicitud(cont, { id, sol }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const orig = ctx.solicitudes.find((x) => x.id === sol);
  if (!orig) { k.vistaNoDisponible(cont); return; }
  const s = structuredClone(orig);
  const m = ctx.planeacion.momentos.find((x) => x.id === s.momento);
  const editable = ctx.editable && ['BORRADOR', 'DEVUELTA'].includes(s.estado);
  let chipsH; let chipsC;
  function pintar(errores = []) {
    const so = s.solicitante;
    const titulo = s.tipo === 'MICROCREDENCIAL' ? 'Solicitud de microcredencial' : 'Solicitud de insignia digital';
    const cuerpo = `${s.estado === 'DEVUELTA' ? ui.aviso(`<b>Devuelta:</b> ${esc(s.motivoDevolucion || '')} ${ui.marca('INFORMACION_FALTANTE', 'Rama de devolución por validar (F-Q-30)')}`, 'ambar', 'alerta') : ''}
      ${!editable ? formatoHtml(s, { cacPad: ctx.pad, momento: m }) : `<form id="f-sol" class="pila formulario-cac" novalidate>
      <section class="tarjeta"><div class="formato-miuf__cab"><div><b>${titulo}</b><small>${rec.FORMATO.macroproceso} · ${s.tipo === 'MICROCREDENCIAL' ? 'T_E02' : 'T_E03'}</small></div><div class="mono" style="font-size:12px;text-align:right">${rec.FORMATO.codigo} · v${rec.FORMATO.version} · ${rec.FORMATO.vigencia}</div></div>
        ${ui.marca('CONTRADICCION_DOCUMENTAL', 'Ambos formatos citan el código MIUF085 (F-Q-29)')}</section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('usuario')}Datos del solicitante ${ui.marca('DOCUMENTADO', s.tipo === 'MICROCREDENCIAL' ? 'E2 RF-CAC-MIC-004' : 'E2 RF-CAC-MIC-011')} ${ui.marca('REQUIERE_VALIDACION', 'Quién es el solicitante (F-Q-28): se precarga el Líder del CAC')}</h3>
        <div class="rejilla rejilla--3">${[['sede', 'Sede'], ['facultad', 'Facultad'], ['programa', 'Programa académico'], ['nombre', 'Nombres y apellidos'], ['identificacion', 'Identificación'], ['correo', 'Correo electrónico']]
          .map(([kk, n]) => k.campo(n, `<input class="control" data-so="${kk}" value="${esc(so[kk])}">`, { ob: true })).join('')}</div></section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('hoja')}CAC y ${s.tipo === 'MICROCREDENCIAL' ? 'momento acreditable' : 'experiencia'} ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-MIC-005, 006, 012 y 017: datos precargados')}</h3>
        <dl class="definiciones"><div><dt>Campo de Aprendizaje</dt><dd>${esc(ctx.pad.codigo)} · ${esc(ctx.pad.campo)}</dd></div><div><dt>Momento</dt><dd>${esc(m?.nombre)}</dd></div>
          <div><dt>Experiencias</dt><dd>${esc((s.experiencias || []).map((e) => k.nombreExp(m?.experiencias?.find((x) => x.id === e) || { nombre: e })).join('; '))}</dd></div></dl>
        <div class="rejilla rejilla--3" style="margin-top:10px">
          ${k.campo('Resultado global', `<select class="control" data-k="resultadoGlobal"><option value="COMPLETO" ${s.resultadoGlobal === 'COMPLETO' ? 'selected' : ''}>Logro completo del momento</option><option value="NO_COMPLETO" ${s.resultadoGlobal === 'NO_COMPLETO' ? 'selected' : ''}>Logro no completo</option></select>`, { ob: true })}
          ${k.campo('Valor aprobatorio para el otorgamiento', `<input class="control" data-k="valorAprobatorio" value="${esc(s.valorAprobatorio)}">`, { ob: true })}
          ${k.campo('Modalidad', `<select class="control" data-k="modalidad"><option value="">Seleccione…</option>${cac.MODALIDADES.map((x) => `<option ${s.modalidad === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`, { ob: true })}
        </div></section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('lista')}Metadatos ${ui.marca('DOCUMENTADO', s.tipo === 'MICROCREDENCIAL' ? 'E2 RF-CAC-MIC-007 y 008' : 'E2 RF-CAC-MIC-013 y 014')}</h3>
        <div class="rejilla rejilla--2">
          ${k.campo(`Nombre de la ${s.tipo === 'MICROCREDENCIAL' ? 'microcredencial' : 'insignia'}`, `<input class="control" data-k="nombre" data-max="30" value="${esc(s.nombre)}">`, { ob: true, ayuda: 'Máximo 30 caracteres.' })}
          ${k.campo('Duración de la experiencia', `<div class="fila" style="gap:6px;flex-wrap:nowrap"><input class="control" type="number" min="1" step="1" id="dur-v" value="${esc(s.duracion?.valor ?? '')}" style="max-width:110px">
            <select class="control" id="dur-u"><option value="">Unidad…</option>${rec.UNIDADES_DURACION.map((u) => `<option ${s.duracion?.unidad === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div>`, { ob: true })}
          ${k.campo(s.tipo === 'MICROCREDENCIAL' ? 'Descripción del momento' : 'Descripción de la experiencia vivenciada', `<textarea class="control" rows="3" data-k="descripcion">${esc(s.descripcion)}</textarea>`, { ob: true })}
          ${k.campo('Logro esperado (REA)', `<textarea class="control" rows="3" data-k="rea">${esc(s.rea)}</textarea>`, { ob: true })}
          ${k.campo('Habilidades', '<div id="hab"></div>', { ob: true, ayuda: 'Listado en ítems: frases breves; pulse Enter para agregar.' })}
          ${k.campo('Competencias', '<div id="com"></div>', { ob: true, ayuda: 'Listado en ítems: frases breves; pulse Enter para agregar.' })}
          <fieldset class="grupo-lugar"><legend>Caducidad<span class="obligatorio"></span></legend><div class="fila" style="gap:16px"><label class="fila" style="gap:6px"><input type="radio" name="cad" value="si" ${s.caducidad ? 'checked' : ''}>Sí</label><label class="fila" style="gap:6px"><input type="radio" name="cad" value="no" ${s.caducidad ? '' : 'checked'}>No</label></div></fieldset>
          ${s.caducidad ? k.campo('Tiempo', `<input class="control" data-k="tiempo" value="${esc(s.tiempo)}" placeholder="p. ej. 2 años">`, { ob: true }) : '<div></div>'}
          ${k.campo('Perfil del acreditado', `<textarea class="control" rows="4" data-k="perfilAcreditado" data-max="500">${esc(s.perfilAcreditado)}</textarea>`, { ob: true, ancho: true, ayuda: 'Motivos específicos de la entrega: competencias, logros, evidencias y experiencias. Máximo 500 caracteres.' })}
          ${k.campo('Imagen o logo (JPG o PNG)', `<input class="control" type="file" id="img" accept=".jpg,.jpeg,.png"><div class="fila" style="gap:8px;margin-top:6px" id="img-prev">${s.imagenDatos ? `<img src="${s.imagenDatos}" alt="" class="miniatura-rec">` : ''}${s.imagen ? `<span class="chip chip--gris">${icono('imagen', 14)}${esc(s.imagen)}</span>` : '<small class="texto-3">Sin imagen.</small>'}</div>`, { ob: true, ancho: true })}
        </div></section>
      <div id="errores">${errores.length ? k.pendientesHtml(errores, 'La solicitud no es válida. Corrija (G_E03 → No)') : ''}</div>
      <div class="acciones-pie"><a class="btn btn--borde" href="#/campos/${esc(ctx.pad.id)}/reconocimientos">Volver</a><span style="flex:1"></span>
        <button type="button" class="btn btn--borde" id="s-borrador">${icono('guardar', 18)}Guardar borrador</button>
        <button type="button" class="btn btn--primario" id="s-enviar">${icono('enviar', 18)}Validar y enviar a Vo. Bo.</button></div>
      </form>`}
      ${(s.historial || []).length ? `<section class="tarjeta"><h3 class="tarjeta__titulo">${icono('historial')}Historial</h3><ul class="bitacora">${s.historial.map((h) => `<li><div class="bitacora__cuando">${fmtFecha(h.fecha)}</div><div class="bitacora__que">${esc(h.accion)}</div>
        <div class="bitacora__quien">${esc(persona(h.persona)?.nombreCompleto || h.persona || '')}${h.motivo ? ` · ${esc(h.motivo)}` : ''}</div></li>`).join('')}</ul></section>` : ''}`;
    cont.innerHTML = k.pagina(ctx, { activa: 'reconocimientos', sel: { solicitud: s.id }, migas: k.migas(ctx, { texto: 'Microcredenciales e insignias', ruta: `#/campos/${ctx.pad.id}/reconocimientos` }, { texto: s.nombre || titulo }), titulo, icono: 'insignia', cuerpo, nav: false });
    k.montarNavegacion(cont, ctx);
    if (!editable) return;
    ui.montarContadores(cont);
    chipsH = ui.montarEntradaChips(cont.querySelector('#hab'), { valores: s.habilidades, placeholder: 'Escriba una habilidad y pulse Enter' });
    chipsC = ui.montarEntradaChips(cont.querySelector('#com'), { valores: s.competencias, placeholder: 'Escriba una competencia y pulse Enter' });
    cont.querySelectorAll('[name=cad]').forEach((r) => r.addEventListener('change', () => { leer(); pintar(); }));
    cont.querySelector('#img').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      leer(); s.imagen = f.name; s.imagenDatos = '';
      if (/\.(jpe?g|png)$/i.test(f.name) && f.size < 300000) { const fr = new FileReader(); fr.onload = () => { s.imagenDatos = fr.result; pintar(); }; fr.readAsDataURL(f); } else pintar(/\.(jpe?g|png)$/i.test(f.name) ? [] : ['La imagen debe ser JPG o PNG.']);
    });
    cont.querySelector('#s-borrador').addEventListener('click', async () => { leer(); await repo.guardar('solicitudesReconocimiento', s); ui.toast('Borrador de la solicitud guardado.'); });
    cont.querySelector('#s-enviar').addEventListener('click', async () => {
      leer();
      const r = await rec.enviarAVobo(s, perfilActivo().persona); // T_E04 · G_E03
      if (!r.ok) { pintar(r.errores); cont.querySelector('#errores').scrollIntoView({ block: 'center' }); return; }
      ui.toast('Solicitud válida: enviada al Vo. Bo. del Coordinador (T_E05).');
      location.hash = `#/campos/${ctx.pad.id}/reconocimientos`;
    });
  }
  function leer() {
    const f = cont.querySelector('#f-sol'); if (!f) return;
    f.querySelectorAll('[data-so]').forEach((x) => { s.solicitante[x.dataset.so] = x.value.trim(); });
    f.querySelectorAll('[data-k]').forEach((x) => { s[x.dataset.k] = x.value; });
    s.duracion = { valor: f.querySelector('#dur-v').value === '' ? null : Number(f.querySelector('#dur-v').value), unidad: f.querySelector('#dur-u').value };
    s.habilidades = chipsH.valores(); s.competencias = chipsC.valores();
    s.caducidad = f.querySelector('[name=cad]:checked')?.value === 'si';
    if (!s.caducidad) s.tiempo = '';
  }
  pintar();
}

/* ======================= Finalizar y publicar (HU-72) ======================= */
export async function publicacion(cont, { id }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const estFin = ctx.regla('estado-finalizacion-cac'); const estPub = ctx.regla('estado-publicacion-cac');
  const plataforma = ctx.regla('plataforma-ejecucion-cac') || 'Moodle o APP CAC – por validar';
  let participacion = null;
  let generados = await repo.listar('reconocimientosCac', { pad: ctx.pad.id });
  let pendientesGen = [];

  function pintar() {
    const fin = cac.validarFinalizacionCac(ctx.planeacion, ctx.solicitudes, { requiereReconocimiento: ctx.regla('finalizar-requiere-reconocimiento-cac') !== false });
    const finalizado = [estFin, estPub].includes(ctx.pad.estado); const publicado = ctx.pad.estado === estPub;
    const cuerpo = `<section class="tarjeta"><h3 class="tarjeta__titulo">${icono('checkCirculo')}1. Finalizar planeación del CAC <span class="mono texto-3" style="font-size:12px">T_F01 · T_F02 · G_F01 · T_F03</span></h3>
        ${ui.aviso(`Finalización, publicación y estados del CAC son una propuesta del prototipo: el estado se toma de la regla «estado-finalizacion-cac» (${esc(estFin)}), editable en la consola de depuración. ${ui.marca('PROPUESTA_TECNICA', 'F-Q-09')}`, 'ambar', 'alerta')}
        <div class="rejilla rejilla--4" style="margin-top:10px">${cac.ETAPAS.map((e) => `<div class="sub-tarjeta"><small>${esc(e.texto)}</small>${ui.barra(ctx.av.pct[e.id], ctx.av.pct[e.id] === 100 ? '' : 'lila')}<b>${ctx.av.pct[e.id]} %</b></div>`).join('')}</div>
        <div class="fila" style="margin-top:12px;gap:10px">${finalizado ? ui.chip('Planeación finalizada', 'verde', 'check') : `<button class="btn btn--primario" id="finalizar" data-editar>${icono('check', 18)}Finalizar planeación del CAC</button>`}
          ${!finalizado && fin.pendientes.length ? `<span class="texto-3">${fin.pendientes.length} pendiente(s)</span>` : ''}</div></section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('enviar')}2. Publicar para ejecución <span class="mono texto-3" style="font-size:12px">T_F04 · cma.cac.publicar-ejecucion</span></h3>
        <dl class="definiciones"><div><dt>Plataforma de destino</dt><dd>${esc(plataforma)} ${ui.marca('REQUIERE_VALIDACION', 'F-Q-09')}</dd></div>
          ${ctx.planeacion.publicacion ? `<div><dt>Publicado</dt><dd>${fmtFecha(ctx.planeacion.publicacion.fecha)}</dd></div>` : ''}</dl>
        <div class="fila" style="margin-top:10px">${publicado ? ui.chip('Publicado para ejecución (simulado)', 'verde', 'check') : `<button class="btn btn--primario" id="publicar" ${ctx.pad.estado === estFin ? '' : 'disabled'} data-editar>${icono('enviar', 18)}Publicar para ejecución</button>
          ${ctx.pad.estado === estFin ? '' : '<span class="texto-3">Disponible al finalizar la planeación.</span>'}`}</div></section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('insignia')}3. Generación de reconocimientos (simulada) <span class="mono texto-3" style="font-size:12px">T_F05 · G_F02 · T_F06 · T_F07 · G_F03</span></h3>
        <p class="tarjeta__sub">Microcredencial si el participante completó todas las experiencias del momento; si no, una insignia por cada experiencia completada. Nunca microcredencial por logro parcial. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-MIC-002')}
          ${ui.marca('INFORMACION_FALTANTE', 'Fuente de participación (F-Q-10) y emisión real (F-Q-31)')}</p>
        <div class="fila" style="gap:10px"><button class="btn btn--borde" id="consultar" ${publicado ? '' : 'disabled'}>${icono('base', 18)}Consultar participación</button>
          <button class="btn btn--primario" id="generar" ${publicado && participacion && !participacion.error ? '' : 'disabled'} data-editar>${icono('chispa', 18)}Generar reconocimientos</button>
          ${publicado ? '' : '<span class="texto-3">Disponible con el CAC publicado.</span>'}</div>
        <div id="part" style="margin-top:12px">${participacionHtml()}</div>
        ${pendientesGen.length ? `<h4 style="margin:14px 0 6px">Casos pendientes</h4><ul>${pendientesGen.map((p) => `<li><b>${esc(p.part.nombre)}</b>: ${esc(p.motivo)}</li>`).join('')}</ul>` : ''}
        ${generados.length ? `<h4 style="margin:14px 0 6px">Reconocimientos generados (${generados.length})</h4><div class="rejilla rejilla--3">${generados.map((g) => tarjetaRec(g, ctx)).join('')}</div>` : ''}
      </section>`;
    cont.innerHTML = k.pagina(ctx, { activa: 'publicacion', migas: k.migas(ctx, { texto: 'Finalizar y publicar' }), titulo: 'Finalizar y publicar', icono: 'enviar', cuerpo });
    k.montarNavegacion(cont, ctx);
    cont.querySelector('#finalizar')?.addEventListener('click', () => {
      const f = cac.validarFinalizacionCac(ctx.planeacion, ctx.solicitudes, { requiereReconocimiento: ctx.regla('finalizar-requiere-reconocimiento-cac') !== false });
      if (!f.valido) {
        ui.modal({ titulo: 'Etapas pendientes', ancho: true, cuerpo: `${ui.aviso(`No se puede finalizar: hay ${f.pendientes.length} pendiente(s) (G_F01 → No).`, 'rojo', 'alerta')}
          ${cac.ETAPAS.map((e) => { const p = f.pendientes.filter((x) => x.etapa === e.id); return p.length ? `<h4 style="margin:12px 0 4px">${esc(e.texto)}</h4><ul>${p.map((x) => `<li>${esc(x.texto)}</li>`).join('')}</ul>
            <a href="#/campos/${esc(ctx.pad.id)}/${x0(p, e)}" data-cerrar>Ir a ${esc(e.texto)}</a>` : ''; }).join('')}`,
        pie: '<button class="btn btn--primario" data-cerrar>Entendido</button>' });
        return;
      }
      const md = ui.modal({ titulo: 'Finalizar planeación del CAC', cuerpo: `<p>Las cuatro etapas están completas. El CAC pasará a «${esc(estFin)}» y la planeación quedará bloqueada. ${ui.marca('PROPUESTA_TECNICA', 'F-Q-09')}</p>`,
        pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok-fin">Finalizar</button>' });
      md.elemento.querySelector('#ok-fin').addEventListener('click', async () => {
        const r = await cambiarEstado(ctx.pad, estFin, perfilActivo(), { comentario: 'Finalizar planeación del CAC (CAC T_F01 a T_F03)' });
        md.cerrar();
        if (!r.ok) { ui.toast(r.motivo, 'error'); return; }
        ui.toast('Planeación del CAC finalizada.'); ctx.pad = r.registro; ctx.editable = false; ctx.motivo = 'La planeación del CAC está finalizada: la edición está bloqueada.'; pintar();
      });
    });
    cont.querySelector('#publicar')?.addEventListener('click', async () => {
      const r = await cambiarEstado(ctx.pad, estPub, perfilActivo(), { comentario: `Publicar para ejecución en ${plataforma} (CAC T_F04)` });
      if (!r.ok) { ui.toast(r.motivo, 'error'); return; }
      ctx.pad = r.registro; await cac.publicarCac(ctx.pad.id, plataforma);
      ctx.planeacion = cac.normalizar((await repo.listar('planeacionesCac', { pad: ctx.pad.id }))[0]);
      ui.toast('CAC publicado para ejecución (simulado).'); pintar();
    });
    cont.querySelector('#consultar')?.addEventListener('click', async () => {
      cont.querySelector('#part').innerHTML = ui.spinner('Consultando participación…');
      try { participacion = await rec.consultarParticipacion(ctx.pad.id); } catch (e) { participacion = { error: e.message }; }
      pintar();
    });
    cont.querySelector('#generar')?.addEventListener('click', async () => {
      const r = rec.aplicarRegla(participacion.datos, ctx.solicitudes);
      for (const g of generados) await repo.eliminar('reconocimientosCac', g.id);
      generados = [];
      for (const g of r.generados) generados.push(await repo.guardar('reconocimientosCac', g));
      pendientesGen = r.pendientes;
      ui.toast(`${generados.filter((g) => g.tipo === 'MICROCREDENCIAL').length} microcredencial(es) y ${generados.filter((g) => g.tipo === 'INSIGNIA').length} insignia(s) generadas (simulado).`);
      pintar();
    });
    k.bloquear(cont, { ...ctx, editable: ctx.esLider });
  }
  const x0 = (p, e) => (p[0].ruta && e.id === 'estructura' ? p[0].ruta : e.id);
  function participacionHtml() {
    if (!participacion) return '';
    if (participacion.error) return ui.aviso(esc(participacion.error), 'rojo', 'alerta');
    const m = (mid) => ctx.planeacion.momentos.find((x) => x.id === mid);
    return `<div class="fila fila--entre" style="margin-bottom:6px"><small>${participacion.datos.length} participante(s)</small>${ui.datoSimulado('Ejecución CAC (F-Q-10)', participacion.fechaExtracto)}</div>
      <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Participante</th><th>Momento</th><th>Experiencias completadas</th><th>Resultado esperado</th></tr></thead><tbody>
      ${participacion.datos.map((p) => { const del = p.experienciasDelMomento || []; const h = p.experienciasCompletadas || []; const todo = del.length && del.every((e) => h.includes(e));
        return `<tr><td><b>${esc(p.nombre)}</b></td><td>${esc(m(p.momento)?.nombre || p.momento)}</td><td>${h.length} de ${del.length}</td>
        <td>${todo ? ui.chip('Microcredencial', 'verde-claro') : h.length ? ui.chip(`${h.length} insignia(s)`, 'lila') : ui.chip('Sin reconocimiento', 'gris')}</td></tr>`; }).join('')}</tbody></table></div>`;
  }
  pintar();
}

/** Tarjeta de reconocimiento simulada: nombre, imagen y metadatos de la solicitud (HU-72 CA6). */
export function tarjetaRec(g, ctx, solicitudes = ctx?.solicitudes || []) {
  const s = solicitudes.find((x) => x.id === g.solicitud) || {};
  return `<article class="tarjeta-rec tarjeta-rec--${g.tipo === 'MICROCREDENCIAL' ? 'micro' : 'insignia'}">
    <div class="tarjeta-rec__img">${s.imagenDatos ? `<img src="${s.imagenDatos}" alt="">` : icono('insignia', 40)}</div>
    <div><small>${esc(rec.TIPOS[g.tipo])} · simulada</small><h4>${esc(s.nombre || '—')}</h4><p><b>${esc(g.nombreParticipante)}</b></p>
      <p class="texto-3">${esc(s.rea || '')}</p>
      <p class="texto-3" style="font-size:12px">${s.duracion?.valor ? `${esc(s.duracion.valor)} ${esc(s.duracion.unidad)} · ` : ''}${esc(s.modalidad || '')}${s.caducidad ? ` · caduca: ${esc(s.tiempo)}` : ''}</p>
      ${(s.habilidades || []).length ? `<div class="fila" style="gap:4px;flex-wrap:wrap">${s.habilidades.map((h) => ui.chip(h, 'verde-claro')).join('')}</div>` : ''}
      <small class="texto-3">${fmtFecha(g.fecha)} · ${esc(s.imagen || '')}</small></div></article>`;
}
