/**
 * Configuración de un momento del CAI.
 * - Diagnóstico (HU-51): código, objetivo, instrumentos de la Fase 6, fases 7 y 8 y competencias opcionales; sin actividades.
 * - Nivelatorio (HU-52) y momentos adicionales (HU-56): datos, nueve fases de la MCA, modalidad de actividad
 *   con problema o experiencia (HU-53) y actividades (HU-54 a HU-56).
 * BPMN CAI_CMA30: T_C04, G_C01, T_C05, T_C06, G_C03, T_C07, G_C04, T_C08, G_C06, T_C09, G_C08, T_C21.
 * Fuentes: E2 RF-CAIG-004 a 016 (p. 31–34); RF-CAIR-004 a 015 (p. 39–42); E1 RF-CAIR-005; E7 54:37–1:00:44.
 */
import * as repo from '../datos/repositorio.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as cai from '../servicios/cai.js';
import * as k from './cai-comun.js';
import { nombreMomento } from './cai-planeacion.js';

export async function render(cont, { id, m: idMomento }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const original = ctx.planeacion.momentos.find((x) => x.id === idMomento);
  if (!original) { k.vistaNoDisponible(cont); return; }
  const m = structuredClone(original);
  if (m.tipo === 'DIAGNOSTICO') return diagnostico(cont, ctx, m);
  return conActividades(cont, ctx, m);
}

const campo = (etq, control, { ob = false, ayuda = '', ancho = false } = {}) => `<div class="campo" ${ancho ? 'style="grid-column:1/-1"' : ''}><label>${etq}${ob ? '<span class="obligatorio"></span>' : ''}</label>${control}${ayuda ? `<small class="campo__ayuda">${ayuda}</small>` : ''}</div>`;
const pie = (ctx, extra = '') => `<div class="acciones-pie" style="margin-top:0">
  <a class="btn btn--borde" href="#/campos/${esc(ctx.pad.id)}/estructura">${icono('flecha', 18, 'ico--girar')}${ctx.t('Estructura', 'Structure')}</a><span style="flex:1"></span>
  ${extra}<button class="btn btn--primario" id="guardar" data-editar>${icono('guardar', 18)}${ctx.t('Guardar momento', 'Save moment')}</button></div>`;
const listaPendientes = (ctx, pend) => (pend.length ? ui.aviso(`<b>${ctx.t('Pendientes del momento', 'Pending in this moment')} (${pend.length}):</b><ul style="margin:4px 0 0 18px;padding:0">${pend.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`, 'ambar', 'alerta')
  : ui.aviso(ctx.t('El momento está completo.', 'The moment is complete.'), '', 'checkCirculo'));

/** Instrumentos de la Fase 6 con instrucciones (HU-51 CA2; HU-56 CA1). */
function instrumentosHtml(ctx, lista, catalogo) {
  const { t } = ctx;
  return `<div class="fila" style="gap:8px"><select class="control" id="ins-sel" style="width:auto"><option value="">${t('Seleccione un instrumento…', 'Select an instrument…')}</option>${catalogo.map((x) => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('')}</select>
    <button type="button" class="btn btn--primario btn--sm" id="ins-agregar" data-editar>${icono('mas', 15)}${t('Agregar instrumento', 'Add instrument')}</button></div>
    <div class="pila" style="margin-top:10px">${lista.map((x, i) => `<section class="sub-tarjeta">
      <div class="fila fila--entre"><h4 style="margin:0">${icono('lista', 18)}${esc(catalogo.find((y) => y.id === x.instrumento)?.nombre || x.instrumento)}</h4>
        ${ui.accion('papelera', t('Quitar instrumento', 'Remove instrument'), `data-quitar-ins="${i}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</div>
      <div class="rejilla rejilla--2">${campo(t('Descripción', 'Description'), `<textarea class="control" rows="2" data-ins="${i}" data-c="descripcion">${esc(x.descripcion)}</textarea>`)}
        ${campo(t('Instrucciones', 'Instructions'), `<textarea class="control" rows="2" data-ins="${i}" data-c="instruccion">${esc(x.instruccion)}</textarea>`, { ob: true })}</div></section>`).join('') || `<p class="texto-3">${t('Sin instrumentos agregados.', 'No instruments yet.')}</p>`}</div>`;
}
function montarInstrumentos(raiz, lista, leer, repintar) {
  raiz.querySelector('#ins-agregar')?.addEventListener('click', () => {
    const v = raiz.querySelector('#ins-sel').value; if (!v) return;
    leer(); lista.push({ id: `i-${Date.now().toString(36)}`, instrumento: v, descripcion: '', instruccion: '', adjuntos: [] }); repintar();
  });
  raiz.querySelectorAll('[data-quitar-ins]').forEach((b) => b.addEventListener('click', () => { leer(); lista.splice(Number(b.dataset.quitarIns), 1); repintar(); }));
}
const leerInstrumentos = (raiz, lista) => raiz.querySelectorAll('[data-ins]').forEach((x) => { lista[x.dataset.ins][x.dataset.c] = x.value; });

/* ======================= HU-51 Diagnóstico ======================= */
async function diagnostico(cont, ctx, m) {
  const { pad, t } = ctx;
  const [instrumentos, comps] = await Promise.all([repo.listar('instrumentos'), repo.listar('competenciasCai')]);
  const asignadas = (pad.competencias || []).map((c) => ({ ...comps.find((x) => x.id === c.competencia), nivelCai: c.nivel })).filter((c) => c.id);
  const pintar = () => {
    const pend = cai.pendientesMomento(m, pad);
    cont.innerHTML = `${k.migas(ctx, nombreMomento(ctx, m))}
    ${k.encabezado(ctx, { titulo: `${t('Momento', 'Moment')} 1 · ${nombreMomento(ctx, m)}`, icono: 'diana' })}
    ${k.pestanas(ctx, 'estructura')}
    <div class="con-lateral" style="margin-top:16px">
      <div class="pila" style="min-width:0">
        ${k.avisoLectura(ctx)}
        ${ui.aviso(`${t('El Diagnóstico es una prueba de conocimientos sin actividades y no se puede eliminar.', 'The Diagnostic is a knowledge test without activities and cannot be deleted.')} ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-005; RF-CAIR-005; E1 RF-CAIR-005; E7 54:37')}`, '', 'info')}
        <form id="f-diag" class="pila" novalidate>
          <section class="tarjeta">
            <h2 class="tarjeta__titulo">${icono('documento', 22)}${t('Datos del Diagnóstico', 'Diagnostic data')} <span class="mono texto-3" style="font-size:12px">T_C04</span></h2>
            <div class="rejilla" style="grid-template-columns:minmax(160px,240px) 1fr">
              ${campo(t('Código', 'Code'), `<input class="control" data-k="codigo" value="${esc(m.codigo)}" data-editar>`, { ob: true })}
              ${campo(t('Objetivo', 'Objective'), `<textarea class="control" rows="4" data-k="objetivo" data-max="${cai.MAX_TEXTO}" data-editar>${esc(m.objetivo)}</textarea>`, { ob: true })}
            </div>
          </section>
          <section class="tarjeta">
            <h2 class="tarjeta__titulo">${icono('lista', 22)}${t('Instrumentos de la Fase 6', 'Phase 6 instruments')} ${ui.marca('INFORMACION_FALTANTE', 'Catálogo de instrumentos de prueba (Q-4.2-05)')}</h2>
            <div id="zona-ins">${instrumentosHtml(ctx, m.instrumentos, instrumentos)}</div>
          </section>
          <section class="tarjeta">
            <h2 class="tarjeta__titulo">${icono('nodos', 22)}${t('Fases 7 y 8', 'Phases 7 and 8')} ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-008; RF-CAIR-008')}</h2>
            ${campo(t('Descripción conjunta de las fases 7 (análisis de datos) y 8 (retroalimentación, mejora y transformación)', 'Joint description of phases 7 and 8'), `<textarea class="control" rows="4" data-k="fases78" data-max="${cai.MAX_TEXTO}" data-editar>${esc(m.fases78)}</textarea>`, { ob: true })}
          </section>
          <section class="tarjeta">
            <h2 class="tarjeta__titulo">${icono('insignia', 22)}${t('Competencias o capacidades', 'Competences or capacities')} <span class="mono texto-3" style="font-size:12px">G_C01 · T_C05</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-005; RF-CAIR-005')}</h2>
            ${pad.requiereCompetencias ? `<p class="subtitulo">${t('El CAI requiere competencias o capacidades: asocie competencias, afirmaciones, evidencias, niveles y descriptores.', 'The CAI requires competences: link competences, statements, evidence, levels and descriptors.')}</p>
              <div class="rejilla rejilla--3">
                ${campo(t('Competencia o capacidad', 'Competence or capacity'), `<select class="control" id="cp-comp">${asignadas.map((c, i) => `<option value="${i}">${esc(c.nombre)}</option>`).join('')}</select>`)}
                ${campo(t('Nivel de desempeño', 'Performance level'), '<select class="control" id="cp-nivel"></select>')}
                <div class="campo"><label>${t('Descriptor', 'Descriptor')}</label><div class="control control--lectura" id="cp-desc"></div></div>
              </div>
              <div class="rejilla rejilla--2"><div id="cp-afi"></div><div id="cp-evi"></div></div>
              <button type="button" class="btn btn--primario btn--sm" id="cp-agregar" data-editar>${icono('mas', 15)}${t('Asociar', 'Link')}</button>
              <ul class="lista-comp">${m.competencias.map((x, i) => `<li><div><b>${esc(comps.find((c) => c.id === x.competencia)?.nombre || x.competencia)}</b><small>${t('Nivel', 'Level')} ${esc(x.nivel)} · ${esc(x.descriptor)}</small>
                <small>${t('Afirmaciones', 'Statements')}: ${x.afirmaciones.map(esc).join('; ')} · ${t('Evidencias', 'Evidence')}: ${x.evidencias.map(esc).join('; ') || '—'}</small></div>
                ${ui.accion('papelera', t('Quitar', 'Remove'), `data-quitar-cp="${i}" data-editar`)}</li>`).join('') || `<li class="texto-3">${t('Sin competencias asociadas.', 'No competences linked.')}</li>`}</ul>`
              : `<p class="texto-3">${t('El CAI no requiere competencias o capacidades (G_C01 → No).', 'The CAI does not require competences (G_C01 → No).')}</p>`}
          </section>
        </form>
        ${listaPendientes(ctx, pend)}
        ${pie(ctx, `<a class="btn btn--suave" href="#/campos/${esc(pad.id)}/documento?momento=${esc(m.id)}">${icono('documento', 18)}PDF</a>`)}
      </div>
      <div class="pila">${ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: 'CAI_CMA30 · Diagnóstico', tareas: [{ id: 'T_C04', nombre: 'Código, objetivo, instrumentos, fases 7 y 8' }, { id: 'G_C01', nombre: '¿Requiere competencias?' }, { id: 'T_C05', nombre: 'Competencias, afirmaciones, evidencias, niveles' }],
        hechas: pend.length ? [] : ['T_C04', 'G_C01', ...(pad.requiereCompetencias ? ['T_C05'] : [])], actual: pend.length ? ['T_C04'] : [] })}
        <section class="tarjeta tarjeta--compacta">${ui.aviso(`${t('Relación Diagnóstico–Nivelatorio por definir', 'Diagnostic–Levelling relation to be defined')} ${ui.marca('INFORMACION_FALTANTE', 'F-Q-13')}`, 'ambar', 'info')}</section></div>
    </div>`;
    k.montarNavegacion(cont, ctx);
    ui.montarContadores(cont);
    const raiz = cont.querySelector('#f-diag');
    const leer = () => { raiz.querySelectorAll('[data-k]').forEach((el) => { m[el.dataset.k] = el.value; }); leerInstrumentos(raiz, m.instrumentos); };
    montarInstrumentos(raiz, m.instrumentos, leer, () => pintar());
    if (pad.requiereCompetencias && asignadas.length) {
      const sC = raiz.querySelector('#cp-comp'); const sN = raiz.querySelector('#cp-nivel');
      const llenar = () => {
        const c = asignadas[sC.value];
        sN.innerHTML = c.niveles.map((n) => `<option value="${n.nivel}" ${n.nivel === c.nivelCai ? 'selected' : ''}>${t('Nivel', 'Level')} ${n.nivel}</option>`).join('');
        const desc = () => { raiz.querySelector('#cp-desc').textContent = c.niveles.find((n) => n.nivel === +sN.value)?.descriptor || ''; };
        sN.onchange = desc; desc();
        raiz.querySelector('#cp-afi').innerHTML = `<b>${t('Afirmaciones', 'Statements')}</b>${c.afirmaciones.map((a) => `<label class="fila" style="gap:6px"><input type="checkbox" data-afi="${esc(a)}">${esc(a)}</label>`).join('')}`;
        raiz.querySelector('#cp-evi').innerHTML = `<b>${t('Evidencias', 'Evidence')}</b>${c.evidencias.map((a) => `<label class="fila" style="gap:6px"><input type="checkbox" data-evi="${esc(a)}">${esc(a)}</label>`).join('')}`;
      };
      sC.addEventListener('change', llenar); llenar();
      raiz.querySelector('#cp-agregar').addEventListener('click', () => {
        const afi = [...raiz.querySelectorAll('[data-afi]:checked')].map((x) => x.dataset.afi);
        if (!afi.length) { ui.toast(t('Seleccione una o varias afirmaciones.', 'Select one or more statements.'), 'aviso'); return; }
        leer();
        const c = asignadas[sC.value]; const nivel = Number(sN.value);
        m.competencias.push({ competencia: c.id, afirmaciones: afi, evidencias: [...raiz.querySelectorAll('[data-evi]:checked')].map((x) => x.dataset.evi), nivel, descriptor: c.niveles.find((n) => n.nivel === nivel)?.descriptor || '' });
        pintar();
      });
    }
    raiz.querySelectorAll('[data-quitar-cp]').forEach((b) => b.addEventListener('click', () => { leer(); m.competencias.splice(Number(b.dataset.quitarCp), 1); pintar(); }));
    if (!ctx.editable) raiz.querySelectorAll('input, select, textarea, button').forEach((el) => { el.disabled = true; });
    k.bloquear(cont, ctx);
    cont.querySelector('#guardar').addEventListener('click', async () => {
      leer();
      if (ui.validarFormulario(raiz).some((x) => x.includes('admite hasta'))) { ui.toast(t('Hay textos de más de 4.000 caracteres.', 'Some texts exceed 4,000 characters.'), 'error'); return; }
      await k.guardarMomento(ctx, m);
      const p = cai.pendientesMomento(m, pad);
      ui.toast(p.length ? t(`Diagnóstico guardado con ${p.length} pendiente(s).`, `Saved with ${p.length} pending item(s).`) : t('Diagnóstico completo.', 'Diagnostic complete.'), p.length ? 'aviso' : 'ok');
      pintar();
    });
  };
  pintar();
}

/* ======================= HU-52, HU-53 y HU-56 ======================= */
async function conActividades(cont, ctx, m) {
  const { pad, t } = ctx;
  const [fases, lineas, dimensiones, banco, etapas] = await Promise.all([repo.listar('fasesMca'), repo.listar('lineasTraslocales'), repo.listar('dimensiones'), repo.listar('problemas'), repo.listar('etapasProblema')]);
  fases.sort((a, b) => a.numero - b.numero);
  const dur = ctx.regla('duraciones-cai') || {};
  const niv = m.tipo === 'NIVELATORIO';
  let chipsPre = null;
  const dims = (sel, pref) => `<div class="fila" style="gap:12px;flex-wrap:wrap">${dimensiones.map((d) => `<label class="fila" style="gap:6px"><input type="checkbox" data-${pref}-dim="${esc(d.id)}" ${(sel || []).includes(d.id) ? 'checked' : ''}>${esc(d.nombre)}</label>`).join('')}</div>`;

  const pintar = () => {
    const pend = cai.pendientesMomento(m, pad);
    const q = m.problema || cai.problemaVacio(); const e = m.experiencia || cai.experienciaVacia();
    cont.innerHTML = `${k.migas(ctx, nombreMomento(ctx, m))}
    ${k.encabezado(ctx, { titulo: `${t('Momento', 'Moment')} ${m.orden} · ${nombreMomento(ctx, m)}`, icono: 'diana' })}
    ${k.pestanas(ctx, 'estructura')}
    <div class="con-lateral" style="margin-top:16px">
      <div class="pila" style="min-width:0">
        ${k.avisoLectura(ctx)}
        ${niv ? ui.aviso(`${t('El Nivelatorio es un curso autogestionable y no se puede eliminar.', 'The Levelling moment is a self-paced course and cannot be deleted.')} ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-006; RF-CAIR-006; E7 55:08')}`, '', 'info') : ''}
        <form id="f-mom" class="pila" novalidate>
          <section class="tarjeta">
            <h2 class="tarjeta__titulo">${icono('documento', 22)}${t('Datos del momento', 'Moment data')} <span class="mono texto-3" style="font-size:12px">${niv ? 'T_C06' : 'T_C21'}</span></h2>
            <div class="rejilla rejilla--2">
              ${niv ? '' : campo(t('Nombre del momento', 'Moment name'), `<input class="control" data-k="nombre" value="${esc(m.nombre)}" data-editar>`, { ob: true })}
              ${campo(t('Código', 'Code'), `<input class="control" data-k="codigo" value="${esc(m.codigo)}" data-editar>`, { ob: true })}
              ${campo(t('Horas de dedicación', 'Dedication hours'), `<input class="control" type="number" min="1" data-k="horas" data-num value="${esc(m.horas ?? '')}" data-editar>`,
                { ob: !niv, ayuda: `${niv ? t(`Referencia: ${dur.nivelatorioHoras} h; ${dur.nivelatorioLenguaHoras} h en lengua extranjera.`, `Reference: ${dur.nivelatorioHoras} h; ${dur.nivelatorioLenguaHoras} h in a foreign language.`) : t(`Referencia: ${dur.momentoHoras} h.`, `Reference: ${dur.momentoHoras} h.`)} ${ui.marca('REQUIERE_VALIDACION', 'Ayuda, no validación (F-Q-21)')}` })}
              ${niv ? '' : campo(t('Créditos', 'Credits'), `<input class="control" type="number" min="1" data-k="creditos" data-num value="${esc(m.creditos ?? '')}" data-editar>`, { ob: true })}
              ${campo(t('Prerrequisitos', 'Prerequisites'), '<div id="m-pre"></div>', { ob: true, ancho: true })}
              ${campo(t('Justificación', 'Rationale'), `<textarea class="control" rows="4" data-k="justificacion" data-max="${cai.MAX_TEXTO}" data-editar>${esc(m.justificacion)}</textarea>`, { ob: true, ancho: true })}
              ${campo('REA', `<textarea class="control" rows="3" data-k="rea" data-max="${cai.MAX_TEXTO}" data-editar>${esc(m.rea)}</textarea>`, { ob: true, ancho: true })}
            </div>
          </section>
          <section class="tarjeta">
            <h2 class="tarjeta__titulo">${icono('nodos', 22)}${t('Las nueve fases de la MCA', 'The nine MCA phases')} ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-006; RF-CAIR-006')}</h2>
            <ol class="fases">${fases.map((f) => `<li class="fase"><span class="fase__num">${f.numero}</span><div class="campo" style="flex:1;margin:0">
              <label for="fase-${f.numero}">${esc(f.nombre)}<span class="obligatorio"></span></label>
              <textarea class="control" id="fase-${f.numero}" rows="2" data-fase="${f.numero}" data-editar>${esc(m.fasesMca?.[f.numero] || '')}</textarea></div></li>`).join('')}</ol>
          </section>
          <section class="tarjeta">
            <h2 class="tarjeta__titulo">${icono('bandera', 22)}${t('Modalidad de actividad del momento', 'Activity mode of the moment')} <span class="mono texto-3" style="font-size:12px">T_C07 · G_C04 · G_C06</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-009; RF-CAIR-009; E7 56:32')}</h2>
            <div class="rejilla rejilla--3">${Object.entries(cai.MODALIDADES).map(([v, x]) => ui.opcion({ nombre: 'modalidad', valor: v, titulo: t(x.es, x.en), ic: { PROBLEMA: 'bandera', EXPERIENCIA: 'planta', COMBINADO: 'nodos' }[v], marcada: m.modalidadActividad === v })).join('')}</div>
            ${cai.incluyeProblema(m) ? `<div class="sub-tarjeta" style="margin-top:14px">
              <h4>${icono('bandera', 18)}${t('Problema', 'Problem')} <span class="mono texto-3" style="font-size:12px">T_C08</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-014; RF-CAIR-014')}</h4>
              <div class="rejilla rejilla--2">
                ${campo(t('¿Quién plantea el problema?', 'Who poses the problem?'), `<div class="fila" style="gap:16px"><label class="check"><input type="radio" name="plantea" value="PARTICIPANTE" ${q.plantea === 'PARTICIPANTE' ? 'checked' : ''}><span>${t('Participante', 'Participant')}</span></label>
                  <label class="check"><input type="radio" name="plantea" value="MENTOR" ${q.plantea === 'MENTOR' ? 'checked' : ''}><span>Mentor</span></label></div>`, { ob: true })}
                ${campo(t('Problema del Banco de Problemas', 'Problem from the Problem Bank'), `<select class="control" data-q="problemaBanco"><option value="">${t('Seleccione…', 'Select…')}</option>${banco.map((b) => `<option value="${esc(b.id)}" ${q.problemaBanco === b.id ? 'selected' : ''}>${esc(b.nombre)}</option>`).join('')}</select>`, { ob: true, ayuda: ui.datoSimulado('Banco de Problemas') })}
                ${campo(t('Descripción del problema', 'Problem description'), `<textarea class="control" rows="3" data-q="descripcion" data-max="${cai.MAX_TEXTO}">${esc(q.descripcion)}</textarea>`, { ob: true, ancho: true })}
                ${campo(t('Línea traslocal', 'Translocal line'), `<select class="control" data-q="linea"><option value="">${t('Seleccione…', 'Select…')}</option>${lineas.map((l) => `<option value="${esc(l.id)}" ${q.linea === l.id ? 'selected' : ''}>${esc(l.nombre)}</option>`).join('')}</select>`, { ob: true })}
                ${campo(t('Dimensiones', 'Dimensions'), dims(q.dimensiones, 'q'), { ob: true })}
              </div>
              <h4 style="margin-top:10px">${t('Las cuatro etapas del problema', 'The four problem stages')} ${ui.marca('REQUIERE_VALIDACION', 'Contenido de cada etapa no detallado en E2 RF-CAIG-014: se registra cómo se organiza')}</h4>
              <div class="rejilla rejilla--2">${etapas.map((x, i) => campo(`${i + 1}. ${esc(x.nombre)}`, `<textarea class="control" rows="2" data-etapa="${i + 1}">${esc(q.etapas?.[i + 1] || '')}</textarea>`, { ob: true })).join('')}</div>
            </div>` : ''}
            ${cai.incluyeExperiencia(m) ? `<div class="sub-tarjeta" style="margin-top:14px">
              <h4>${icono('planta', 18)}${t('Experiencia', 'Experience')} <span class="mono texto-3" style="font-size:12px">T_C09</span> ${ui.marca('DOCUMENTADO', 'E2 RF-CAIG-015; RF-CAIR-015')}${m.modalidadActividad === 'COMBINADO' ? ` ${ui.chip(t('Después del problema', 'After the problem'), 'azul')}` : ''}</h4>
              <div class="rejilla rejilla--2">
                ${campo(t('Nombre de la experiencia', 'Experience name'), `<input class="control" data-e="nombre" value="${esc(e.nombre)}">`, { ob: true })}
                ${campo(t('Dimensiones', 'Dimensions'), dims(e.dimensiones, 'e'), { ob: true })}
                ${campo(t('Descripción', 'Description'), `<textarea class="control" rows="3" data-e="descripcion" data-max="${cai.MAX_TEXTO}">${esc(e.descripcion)}</textarea>`, { ob: true, ancho: true })}
              </div></div>` : ''}
          </section>
        </form>
        <section class="tarjeta">
          <div class="fila fila--entre"><h2 class="tarjeta__titulo" style="margin:0">${icono('lista', 22)}${t('Actividades del momento', 'Moment activities')} (${(m.actividades || []).length}) <span class="mono texto-3" style="font-size:12px">T_C10 · G_C15</span></h2>
            <button class="btn btn--primario btn--sm" id="nueva-act" data-editar>${icono('mas', 15)}${t('Nueva actividad', 'New activity')}</button></div>
          <p class="subtitulo">${pad.tipoCAI === 'RUTA' ? t(`Actividades de prueba de ${dur.semanasRuta} semanas en la Ruta.`, `Test activities of ${dur.semanasRuta} weeks in the Path.`) : t(`Actividades de prueba de ${dur.semanasGenerico} semanas en el Genérico.`, `Test activities of ${dur.semanasGenerico} weeks in the Generic CAI.`)} ${ui.marca('REQUIERE_VALIDACION', 'F-Q-21')}</p>
          <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>${t('Actividad', 'Activity')}</th><th>${t('Semanas', 'Weeks')}</th><th>${t('Estado', 'Status')}</th><th></th></tr></thead><tbody>
          ${(m.actividades || []).map((a) => `<tr><td><b>${esc(a.nombre || t('Sin nombre', 'Unnamed'))}</b></td><td>${esc(a.semanaInicio)} – ${esc(Number(a.semanaInicio) + Number(a.duracionSemanas) - 1)} (${esc(a.duracionSemanas)})</td>
            <td>${a.completa ? ui.chip(t('Completa', 'Complete'), 'verde', 'check') : ui.chip(t('Incompleta', 'Incomplete'), 'ambar')}</td>
            <td><div class="acciones"><a class="btn-accion" title="${ctx.editable ? t('Editar', 'Edit') : t('Ver', 'View')}" href="#/campos/${esc(pad.id)}/momento/${esc(m.id)}/actividad/${esc(a.id)}">${icono(ctx.editable ? 'lapiz' : 'lupa', 17)}</a>
              ${ui.accion('papelera', t('Eliminar', 'Delete'), `data-quitar-act="${esc(a.id)}" data-editar`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}</div></td></tr>`).join('') || `<tr><td colspan="4" class="tabla__vacia">${t('Sin actividades.', 'No activities.')}</td></tr>`}
          </tbody></table></div>
        </section>
        ${listaPendientes(ctx, pend)}
        ${pie(ctx, `<a class="btn btn--suave" href="#/campos/${esc(pad.id)}/documento?momento=${esc(m.id)}">${icono('documento', 18)}PDF</a>`)}
      </div>
      <div class="pila">${ui.flujoLateral({ titulo: 'Flujo BPMN', proceso: `CAI_CMA30 · ${niv ? 'Nivelatorio' : 'momento adicional'}`, tareas: [
        { id: niv ? 'T_C06' : 'T_C21', nombre: niv ? 'Configurar Nivelatorio' : 'Crear momento adicional' }, { id: 'T_C07', nombre: 'Modalidad de actividad' }, { id: 'T_C08', nombre: 'Problema y sus cuatro etapas' },
        { id: 'T_C09', nombre: 'Experiencia' }, { id: 'T_C10', nombre: 'Crear actividad' }, { id: 'G_C15', nombre: '¿Agregar otra actividad?' }],
        hechas: [...(m.codigo && m.justificacion ? [niv ? 'T_C06' : 'T_C21'] : []), ...(m.modalidadActividad ? ['T_C07'] : []), ...(cai.incluyeProblema(m) && m.problema?.descripcion ? ['T_C08'] : []), ...(cai.incluyeExperiencia(m) && m.experiencia?.nombre ? ['T_C09'] : []), ...((m.actividades || []).length ? ['T_C10'] : [])] })}</div>
    </div>`;
    k.montarNavegacion(cont, ctx);
    ui.montarContadores(cont);
    chipsPre = ui.montarEntradaChips(cont.querySelector('#m-pre'), { valores: m.prerrequisitos || [], placeholder: t('Escriba un prerrequisito y pulse Enter', 'Type a prerequisite and press Enter') });
    const form = cont.querySelector('#f-mom');
    form.querySelectorAll('[name="modalidad"]').forEach((r) => r.addEventListener('change', () => {
      leer(); m.modalidadActividad = r.value;
      if (cai.incluyeProblema(m) && !m.problema) m.problema = cai.problemaVacio();
      if (cai.incluyeExperiencia(m) && !m.experiencia) m.experiencia = cai.experienciaVacia();
      pintar();
    }));
    cont.querySelector('#nueva-act').addEventListener('click', async () => {
      leer(); await k.guardarMomento(ctx, m);
      location.hash = `#/campos/${pad.id}/momento/${m.id}/actividad/nueva`;
    });
    cont.querySelectorAll('[data-quitar-act]').forEach((b) => b.addEventListener('click', async () => {
      leer(); m.actividades = m.actividades.filter((a) => a.id !== b.dataset.quitarAct);
      await k.guardarMomento(ctx, m); ui.toast(t('Actividad eliminada.', 'Activity deleted.')); pintar();
    }));
    if (!ctx.editable) cont.querySelectorAll('#f-mom input, #f-mom select, #f-mom textarea, #f-mom button').forEach((el) => { el.disabled = true; });
    k.bloquear(cont, ctx);
    cont.querySelector('#guardar').addEventListener('click', async () => {
      leer();
      if (ui.validarFormulario(form).some((x) => x.includes('admite hasta'))) { ui.toast(t('Hay textos de más de 4.000 caracteres.', 'Some texts exceed 4,000 characters.'), 'error'); return; }
      await k.guardarMomento(ctx, m);
      const p = cai.pendientesMomento(m, pad);
      ui.toast(p.length ? t(`Momento guardado con ${p.length} pendiente(s).`, `Saved with ${p.length} pending item(s).`) : t('Momento completo.', 'Moment complete.'), p.length ? 'aviso' : 'ok');
      pintar();
    });
  };

  /** Lee el formulario visible hacia `m`. */
  function leer() {
    const form = cont.querySelector('#f-mom'); if (!form) return;
    form.querySelectorAll('[data-k]').forEach((el) => { m[el.dataset.k] = el.hasAttribute('data-num') ? (el.value === '' ? null : Number(el.value)) : el.value; });
    if (chipsPre) m.prerrequisitos = chipsPre.valores();
    m.fasesMca = Object.fromEntries([...form.querySelectorAll('[data-fase]')].map((x) => [x.dataset.fase, x.value.trim()]));
    if (cai.incluyeProblema(m)) {
      const q = m.problema || cai.problemaVacio();
      q.plantea = form.querySelector('[name="plantea"]:checked')?.value || '';
      form.querySelectorAll('[data-q]').forEach((x) => { q[x.dataset.q] = x.value; });
      q.dimensiones = [...form.querySelectorAll('[data-q-dim]:checked')].map((x) => x.dataset.qDim);
      q.etapas = Object.fromEntries([...form.querySelectorAll('[data-etapa]')].map((x) => [x.dataset.etapa, x.value]));
      m.problema = q;
    } else m.problema = null;
    if (cai.incluyeExperiencia(m)) {
      const e = m.experiencia || cai.experienciaVacia();
      form.querySelectorAll('[data-e]').forEach((x) => { e[x.dataset.e] = x.value; });
      e.dimensiones = [...form.querySelectorAll('[data-e-dim]:checked')].map((x) => x.dataset.eDim);
      m.experiencia = e;
    } else m.experiencia = null;
  }
  pintar();
}
