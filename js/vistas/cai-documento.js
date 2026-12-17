/**
 * Documento imprimible del CAI completo o de un momento (HU-56 CA5). Diagnóstico y Nivelatorio se
 * descargan sin la sección Acciones (E2 RF-CAIG-028). Se guarda como PDF con la impresión del navegador
 * [PROPUESTA TÉCNICA], como en HU-39. Todos los rótulos siguen el idioma del CAI (RF-CAIR-029).
 */
import * as repo from '../datos/repositorio.js';
import { esc, fmtFecha, ahora } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as sesion from '../nucleo/sesion.js';
import { estado as estadoCatalogo } from '../flujo/maquina-estados.js';
import * as cai from '../servicios/cai.js';
import * as k from './cai-comun.js';
import { nombreMomento } from './cai-planeacion.js';

export async function render(cont, { id, query = {} }) {
  const ctx = await k.cargar(id);
  if (!ctx) { k.vistaNoDisponible(cont); return; }
  const { pad, planeacion: p, t } = ctx;
  const solo = query.momento ? p.momentos.find((m) => m.id === query.momento) : null;
  const [fases, software, instrumentos, postulados, mejoras, lineas, dimensiones, banco, comps, etapas] = await Promise.all([
    repo.listar('fasesMca'), repo.listar('software'), repo.listar('instrumentos'), repo.listar('postulados'), repo.listar('mejoras'),
    repo.listar('lineasTraslocales'), repo.listar('dimensiones'), repo.listar('problemas'), repo.listar('competenciasCai'), repo.listar('etapasProblema')]);
  fases.sort((a, b) => a.numero - b.numero);
  const nom = (lista, v) => lista.find((x) => x.id === v)?.nombre || v || '—';
  const txt = (v) => (String(v ?? '').trim() ? esc(v) : `<span class="texto-3">${t('Sin diligenciar', 'Not filled in')}</span>`);
  const ruta = pad.tipoCAI === 'RUTA';
  const incluirAcciones = !solo || solo.tipo === 'ADICIONAL';
  const a = p.accionesFormativas;
  let n = 0; const h2 = (s) => `<h2>${++n}. ${s}</h2>`;

  const recurso = (r) => `<li><b>${r.tipo === 'CGCA' ? 'CGCA' : r.tipo === 'EXTERNO' ? t('Externo', 'External') : t('Propio', 'Own')}</b> · ${esc(r.nombre)}${r.url ? `<br>URL: <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a>` : ''}${r.instruccion ? `<br>${t('Instrucción', 'Instruction')}: ${esc(r.instruccion)}` : ''}</li>`;
  const actividad = (m, act) => {
    const f = act.fases45 || {};
    return `<section class="doc__act"><h4 style="margin-top:0">${esc(act.nombre)}</h4>
      <p>${t('Semanas', 'Weeks')} ${esc(act.semanaInicio)}–${Number(act.semanaInicio) + Number(act.duracionSemanas || 1) - 1} · ${act.completa ? t('Completa', 'Complete') : t('En curso', 'In progress')}</p>
      <table><thead><tr><th style="width:18%">${t('Semana', 'Week')}</th><th style="width:28%">${t('Lugar', 'Place')}</th><th>${t('Descripción', 'Description')}</th></tr></thead><tbody>
        ${(act.semanas || []).map((s) => `<tr><td>${esc(s.etiqueta)}</td><td>${esc((s.lugares || []).map((l) => l.opcion).join(' + ') || '—')}</td><td>${txt(s.descripcion)}</td></tr>`).join('')}</tbody></table>
      <p><b>${t('Recursos (Fase 2)', 'Resources (Phase 2)')}:</b></p>${(act.recursos || []).length ? `<ul>${act.recursos.map(recurso).join('')}</ul>` : `<p class="texto-3">${t('Sin recursos.', 'No resources.')}</p>`}
      <p><b>${t('Entorno digital y recursos tecnológicos (Fase 3)', 'Digital environment and technology (Phase 3)')}:</b> ${esc(act.entornoDigital || '—')} · ${esc((act.software || []).map((s) => nom(software, s)).join(', ') || '—')}${act.softwareOtro ? `, ${esc(act.softwareOtro)}` : ''}</p>
      ${m.tipo === 'NIVELATORIO' ? `<p><b>${t('Orientación de trabajo autónomo (Fase 4)', 'Autonomous work guidance (Phase 4)')}:</b> ${txt(f.trabajoAutonomo)}</p>`
        : `<p><b>${t('Fases', 'Phases')}:</b> ${[f.f4 ? '4' : '', f.f5 ? '5' : ''].filter(Boolean).join(' y ') || '—'}${!ruta && f.f5 ? ` · ${t('Tamaño del grupo', 'Group size')}: ${esc(f.tamanoGrupo ?? '—')}` : ''}</p>
        <p><b>${ruta ? t('Trabajo del creador de oportunidades (Estudiante)', 'Opportunity creator work (Student)') : t('Trabajo del participante', 'Participant work')}:</b> ${txt(f.trabajoParticipante)}</p>
        <p><b>${ruta ? t('Trabajo gestor del conocimiento (profesor)', 'Knowledge manager work (lecturer)') : t('Trabajo del mentor', 'Mentor work')}:</b> ${txt(f.trabajoMentor)}</p>`}
      <p><b>${t('Instrumentos (Fase 6)', 'Instruments (Phase 6)')}:</b> ${esc((act.instrumentos || []).map((i) => `${nom(instrumentos, i.instrumento)} (${i.instruccion})`).join('; ') || '—')}</p>
      <p><b>${t('Fases 7 y 8', 'Phases 7 and 8')}:</b> ${txt(act.fases78)}</p></section>`;
  };
  const momentoHtml = (m) => {
    if (m.tipo === 'DIAGNOSTICO') return `<h3>${esc(nombreMomento(ctx, m))} (${esc(m.codigo || '—')})</h3>
      <p><b>${t('Objetivo', 'Objective')}:</b> ${txt(m.objetivo)}</p>
      <p><b>${t('Instrumentos de la Fase 6', 'Phase 6 instruments')}:</b> ${esc((m.instrumentos || []).map((i) => `${nom(instrumentos, i.instrumento)} (${i.instruccion})`).join('; ') || '—')}</p>
      <p><b>${t('Fases 7 y 8', 'Phases 7 and 8')}:</b> ${txt(m.fases78)}</p>
      ${(m.competencias || []).length ? `<p><b>${t('Competencias o capacidades', 'Competences or capacities')}:</b></p><ul>${m.competencias.map((c) => `<li>${esc(nom(comps, c.competencia))} · ${t('nivel', 'level')} ${esc(c.nivel)} (${esc(c.descriptor)}) · ${esc(c.afirmaciones.join('; '))}</li>`).join('')}</ul>` : ''}`;
    const q = m.problema; const e = m.experiencia;
    return `<h3>${esc(nombreMomento(ctx, m))} (${esc(m.codigo || '—')})</h3>
      <table class="doc__datos"><tbody>
        <tr><td>${t('Horas de dedicación', 'Hours')}</td><td>${esc(m.horas ?? '—')}${m.tipo === 'ADICIONAL' ? ` · ${t('Créditos', 'Credits')}: ${esc(m.creditos ?? '—')}` : ''}</td></tr>
        <tr><td>${t('Prerrequisitos', 'Prerequisites')}</td><td>${esc((m.prerrequisitos || []).join(', ') || '—')}</td></tr>
        <tr><td>${t('Justificación', 'Rationale')}</td><td>${txt(m.justificacion)}</td></tr><tr><td>REA</td><td>${txt(m.rea)}</td></tr>
        <tr><td>${t('Modalidad de actividad', 'Activity mode')}</td><td>${m.modalidadActividad ? esc(t(cai.MODALIDADES[m.modalidadActividad].es, cai.MODALIDADES[m.modalidadActividad].en)) : '—'}</td></tr></tbody></table>
      <table><thead><tr><th style="width:34%">${t('Fase de la MCA', 'MCA phase')}</th><th>${t('Descripción', 'Description')}</th></tr></thead><tbody>${fases.map((f) => `<tr><td>${f.numero}. ${esc(f.nombre)}</td><td>${txt(m.fasesMca?.[f.numero])}</td></tr>`).join('')}</tbody></table>
      ${q ? `<p><b>${t('Problema', 'Problem')}:</b> ${esc(nom(banco, q.problemaBanco))} · ${t('lo plantea', 'posed by')} ${esc(q.plantea === 'MENTOR' ? 'mentor' : t('participante', 'participant'))} · ${esc(nom(lineas, q.linea))} · ${esc((q.dimensiones || []).map((d) => nom(dimensiones, d)).join(', '))}<br>${txt(q.descripcion)}</p>
        <ol>${etapas.map((x, i) => `<li><b>${esc(x.nombre)}:</b> ${txt(q.etapas?.[i + 1])}</li>`).join('')}</ol>` : ''}
      ${e ? `<p><b>${t('Experiencia', 'Experience')}:</b> ${esc(e.nombre)} · ${esc((e.dimensiones || []).map((d) => nom(dimensiones, d)).join(', '))}<br>${txt(e.descripcion)}</p>` : ''}
      <h4>${t('Actividades', 'Activities')} (${(m.actividades || []).length})</h4>${(m.actividades || []).map((x) => actividad(m, x)).join('') || `<p class="texto-3">${t('Sin actividades.', 'No activities.')}</p>`}`;
  };

  cont.innerHTML = `${k.migas(ctx, t('Descargar PDF', 'Download PDF'))}
  <div class="doc-barra">
    <a class="btn btn--borde" href="#/campos/${esc(pad.id)}/${solo ? `momento/${esc(solo.id)}` : ''}">${icono('flecha', 18, 'ico--girar')}${t('Volver', 'Back')}</a>
    <button class="btn btn--primario" id="imprimir">${icono('documento', 18)}${t('Guardar como PDF', 'Save as PDF')}</button>
    <span class="subtitulo">${solo ? t('PDF del momento', 'Moment PDF') : t('PDF del CAI completo', 'Full CAI PDF')} ${ui.marca('PROPUESTA_TECNICA', 'Impresión del navegador (HU-56 CA5; RF-CAIG-028)')}</span>
  </div>
  <article class="doc" id="documento">
    <header class="doc__cab"><img src="assets/img/UCdeC_logo.png" alt="Escudo de la Universidad de Cundinamarca">
      <div><h1>${t('Planeación CAI', 'CAI planning')} · ${esc(pad.campo)}${solo ? ` · ${esc(nombreMomento(ctx, solo))}` : ''}</h1>
      <p>CMA 3.0 · ${esc(k.tipoTexto(ctx))} · ${t('Estado', 'Status')}: ${esc(estadoCatalogo(pad.estado)?.nombre || pad.estado)} · ${t('Generado', 'Generated')}: ${fmtFecha(ahora())}</p></div></header>
    ${h2(t('Información general', 'General information'))}
    <table class="doc__datos"><tbody>
      <tr><td>${t('Denominación', 'Name')}</td><td>${esc(pad.campo)} (${esc(pad.codigo)})</td></tr>
      <tr><td>${t('Tipo de CAI', 'CAI type')}</td><td>${esc(k.tipoTexto(ctx))}</td></tr>
      <tr><td>${ruta ? t('Área', 'Area') : t('Oficina a cargo', 'Office in charge')}</td><td>${esc(k.areaTexto(ctx))}</td></tr>
      <tr><td>${t('Créditos', 'Credits')}</td><td>${esc(pad.creditos ?? '—')}</td></tr>
      <tr><td>${t('Responsable', 'Responsible')}</td><td>${esc(ruta ? sesion.persona(pad.responsable)?.nombreCompleto || '—' : ctx.oficina?.nombre || '—')}</td></tr>
    </tbody></table>
    ${solo ? '' : `${h2(t('Justificación', 'Rationale'))}<p>${txt(p.justificacion)}</p>
      ${h2(t('REA general', 'General expected learning outcome'))}<p>${p.reaGeneral?.verbo ? `<b>${esc(p.reaGeneral.verbo)}</b> ${esc(p.reaGeneral.descripcion)}` : txt('')}</p>`}
    ${h2(solo ? t('Momento', 'Moment') : t('Estructura: momentos', 'Structure: moments'))}
    ${(solo ? [solo] : p.momentos).map(momentoHtml).join('')}
    ${incluirAcciones ? `${h2(t('Acciones', 'Actions'))}
    <table class="doc__datos"><tbody>
      <tr><td>${t('Postulado de Persona Transhumana', 'Transhuman Person postulate')}</td><td>${a.postulado ? esc(nom(postulados, a.postulado)) : txt('')}</td></tr>
      <tr><td>${t('Mejoras', 'Improvements')}</td><td>${a.mejoras.length ? esc(a.mejoras.map((x) => nom(mejoras, x)).join('; ')) : txt('')}</td></tr>
      <tr><td>${t('Transformación', 'Transformation')}</td><td>${a.generaTransformacion === false ? 'No' : a.tipoTransformacion ? `${esc(a.tipoTransformacion === 'COLECTIVA' ? t('Colectiva', 'Collective') : 'Individual')}: ${esc(a.descripcionTransformacion)}` : txt('')}</td></tr>
    </tbody></table>` : `<p class="subtitulo">${t('El PDF del Diagnóstico y del Nivelatorio no incluye la sección Acciones (RF-CAIG-028).', 'Diagnostic and Levelling PDFs exclude the Actions section (RF-CAIG-028).')}</p>`}
    <p class="doc__pie">${t('Documento generado por el prototipo CMA 3.0 con datos de prueba.', 'Document generated by the CMA 3.0 prototype with test data.')}</p>
  </article>`;
  cont.querySelector('#imprimir').addEventListener('click', () => {
    try { window.print(); } catch { ui.toast('El navegador no permitió abrir la impresión en esta vista.', 'aviso', 6000); }
  });
}
