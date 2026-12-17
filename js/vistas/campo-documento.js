/**
 * HU-39. Descargar el PDF de la planeación del CADI.
 * Documento imprimible con actividades, recursos y URL del CGCA visible y enlazada; se guarda como PDF
 * con la impresión del navegador [PROPUESTA TÉCNICA]. Disponible en cualquier estado y no altera el flujo.
 * Fuentes: E1 RF-CADIP-030 y RF-CADIPOS-038 (p. 24, 29); E2 RF-AG-011; E2 RF-CMA-REV-006.
 */
import * as repo from '../datos/repositorio.js';
import { esc, fmtFecha, ahora } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as sesion from '../nucleo/sesion.js';
import { estado as estadoCatalogo } from '../flujo/maquina-estados.js';
import * as c from './campo-comun.js';

const txt = (v) => (String(v ?? '').trim() ? esc(v) : '<span class="texto-3">Sin diligenciar</span>');

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  const { pad, planeacion: p, etapas, programa, facultad } = ctx;
  const [fases, software, instrumentos, postulados, mejoras, unidades, lineas, dimensiones, banco] = await Promise.all([
    repo.listar('fasesMca'), repo.listar('software'), repo.listar('instrumentos'), repo.listar('postulados'), repo.listar('mejoras'),
    repo.listar('unidadesRegionales'), repo.listar('lineasTraslocales'), repo.listar('dimensiones'), repo.listar('problemas')]);
  const nom = (lista, v, campo = 'nombre') => lista.find((x) => x.id === v)?.[campo] || v || '—';
  const responsable = sesion.persona(pad.responsable)?.nombreCompleto || pad.responsable;
  const a = c.acciones(p);
  const reas = [...(p.rea || [])].sort((x, y) => (x.orden || 0) - (y.orden || 0));
  const acts = [...(p.actividades || [])].sort((x, y) => (x.semanaInicio || 0) - (y.semanaInicio || 0));
  const origen = (act) => (act.etapa ? `Etapa ${act.etapa}: ${etapas.find((e) => e.numero === act.etapa)?.nombre || ''}` : `Experiencia: ${(p.experiencias || []).find((e) => e.id === act.experiencia)?.nombre || act.experiencia}`);
  const recurso = (r) => {
    if (r.tipo === 'CGCA') return `<li><b>CGCA</b> · ${esc(r.nombre)}${r.autor ? ` · ${esc(r.autor)}` : ''}<br>URL: ${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a>` : '<span class="texto-3">sin URL</span>'}${r.instruccion ? `<br>Instrucción: ${esc(r.instruccion)}` : ''}</li>`;
    if (r.tipo === 'EXTERNO') return `<li><b>Externo</b> · ${esc(r.nombre)}${r.url ? `<br>URL: <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a>` : ''}${r.instruccion ? `<br>Instrucción: ${esc(r.instruccion)}` : ''}</li>`;
    return `<li><b>Propio</b> · ${esc(r.nombre || r.archivo?.nombre)}${r.archivo ? ` (archivo ${esc(r.archivo.nombre)})` : ''}${r.instruccion ? `<br>Instrucción: ${esc(r.instruccion)}` : ''}</li>`;
  };

  cont.innerHTML = `${c.migasCampo(ctx, 'Descargar PDF')}
  <div class="doc-barra">
    <a class="btn btn--borde" href="#/campos/${esc(pad.id)}">${icono('flecha', 18, 'ico--girar')}Volver al campo</a>
    <button class="btn btn--primario" id="imprimir">${icono('documento', 18)}Guardar como PDF</button>
    <span class="subtitulo">Use «Guardar como PDF» en el diálogo de impresión. ${ui.marca('PROPUESTA_TECNICA', 'Impresión del navegador con hoja de estilos de impresión (HU-39)')}</span>
  </div>
  <article class="doc" id="documento">
    <header class="doc__cab"><img src="assets/img/UCdeC_logo.png" alt="Escudo de la Universidad de Cundinamarca">
      <div><h1>Planeación ${esc(pad.tipoCampo || 'CADI')} · ${esc(pad.campo)}</h1>
      <p>CMA 3.0 · Campo Multidimensional de Aprendizaje · Estado: ${esc(estadoCatalogo(pad.estado)?.nombre || pad.estado)} · Generado: ${fmtFecha(ahora())}</p></div></header>

    <h2>1. Datos del PAD</h2>
    <table class="doc__datos"><tbody>
      <tr><td>Campo de aprendizaje</td><td>${esc(pad.campo)} (${esc(pad.codigo || '—')})</td></tr>
      <tr><td>Nivel</td><td>${esc(c.NIVEL(pad))}</td></tr>
      <tr><td>Facultad</td><td>${esc(facultad?.nombre || pad.facultad || '—')}</td></tr>
      <tr><td>Programa</td><td>${esc(programa?.nombre || pad.programa || '—')}</td></tr>
      <tr><td>Créditos · ubicación semestral</td><td>${esc(pad.creditos ?? '—')} · ${esc(pad.ubicacionSemestral ?? '—')}</td></tr>
      <tr><td>Profesor responsable</td><td>${esc(responsable || '—')}</td></tr>
    </tbody></table>

    <h2>2. Justificación</h2><p>${txt(p.justificacion)}</p>

    <h2>3. Resultados esperados de aprendizaje</h2>
    <p><b>REA general:</b> ${p.reaGeneral?.verbo ? `<b>${esc(p.reaGeneral.verbo)}</b> ${esc(p.reaGeneral.descripcion)}` : txt('')}</p>
    <table><thead><tr><th>Código</th><th>REA específico</th><th>Contribución</th></tr></thead><tbody>
      ${reas.map((r) => `<tr><td>${esc(r.codigo)}</td><td><b>${esc(r.verbo)}</b> ${esc(r.descripcion)}</td><td>${esc(r.porcentaje)} %</td></tr>`).join('') || '<tr><td colspan="3">Sin REA específicos</td></tr>'}
      <tr><th colspan="2">Total</th><th>${reas.reduce((s, r) => s + Number(r.porcentaje || 0), 0)} %</th></tr></tbody></table>

    <h2>4. Fases de la Metodología Campo de Aprendizaje</h2>
    <table><thead><tr><th style="width:34%">Fase</th><th>Cómo se vive en el campo</th></tr></thead><tbody>
      ${[...fases].sort((x, y) => x.numero - y.numero).map((f) => `<tr><td>${f.numero}. ${esc(f.nombre)}</td><td>${f.editable ? txt(p.fasesMca?.[f.numero]) : esc(f.textoPredeterminado)}</td></tr>`).join('')}</tbody></table>

    <h2>5. Solución de problema y experiencias</h2>
    ${(p.problemas || []).map((s) => `<h3>${esc(nom(banco, s.problema))} (${esc(nom(banco, s.problema, 'idOrigen'))})</h3>
      <p>Unidad regional: ${esc(nom(unidades, s.unidadRegional))} · Línea traslocal: ${esc(nom(lineas, s.lineaTraslocal))} · Dimensiones: ${esc((s.dimensiones || []).map((d) => nom(dimensiones, d)).join(', ') || '—')} · REA: ${esc(s.rea || '—')}</p>`).join('') || '<p class="texto-3">Sin soluciones de problema.</p>'}
    ${(p.experiencias || []).length ? `<h3>Experiencias de aprendizaje</h3><ul>${p.experiencias.map((e) => `<li>${esc(e.nombre)} (${esc(e.rea || '—')})</li>`).join('')}</ul>` : ''}

    <h2>6. Actividades y recursos</h2>
    ${acts.map((act) => `<section class="doc__act">
      <h3 style="margin-top:0">${esc(act.nombre)}</h3>
      <p>${esc(origen(act))} · Semanas ${esc(act.semanaInicio)} a ${Number(act.semanaInicio) + Number(act.duracionSemanas || 1) - 1} · REA ${esc(act.rea || '—')} · ${act.completa ? 'Completa' : 'En curso'}</p>
      <p><b>Lugares:</b> ${esc((act.lugares || []).map((l) => l.opcion).join(' + ') || '—')}</p>
      <p><b>Descripción:</b> ${txt(act.descripcion)}</p>
      <p><b>Recursos:</b></p>${(act.recursos || []).length ? `<ul>${act.recursos.map(recurso).join('')}</ul>` : '<p class="texto-3">Sin recursos.</p>'}
      <p><b>Software:</b> ${esc((act.software || []).map((s) => nom(software, s)).join(', ') || '—')}${act.softwareOtro ? `, ${esc(act.softwareOtro)}` : ''}</p>
      <p><b>Instrumentos:</b> ${esc((act.instrumentos || []).map((i) => nom(instrumentos, i.instrumento)).join(', ') || '—')}</p>
    </section>`).join('') || '<p class="texto-3">Sin actividades.</p>'}

    <h2>7. Acciones formativas</h2>
    <table class="doc__datos"><tbody>
      <tr><td>Postulado de Persona Transhumana</td><td>${a.postulado ? esc(nom(postulados, a.postulado)) : txt('')}</td></tr>
      <tr><td>Mejoras</td><td>${a.mejoras.length ? esc(a.mejoras.map((m) => nom(mejoras, m)).join('; ')) : txt('')}</td></tr>
      <tr><td>¿Genera transformaciones?</td><td>${a.generaTransformacion == null ? txt('') : a.generaTransformacion ? `Sí · ${esc(a.tipoTransformacion === 'COLECTIVA' ? 'Colectiva' : 'Individual')}: ${esc(a.descripcionTransformacion)}` : 'No'}</td></tr>
    </tbody></table>

    <p class="doc__pie">Documento generado por el prototipo CMA 3.0 con datos de prueba. Los catálogos marcados como valores de prueba no son oficiales (Q-4.2-05).</p>
  </article>`;

  cont.querySelector('#imprimir').addEventListener('click', () => {
    try { window.print(); } catch { ui.toast('El navegador no permitió abrir la impresión en esta vista. Abra el prototipo en una pestaña propia.', 'aviso', 6000); }
  });
}
