/**
 * HU-47. Parametrizar un CAI según su tipo (Ruta de Aprendizaje o Genérico) e idioma.
 * BPMN CAI_CMA30 fase A: SE_CAI, T_A01, G_A01, T_A02 (cma.academico.consultar-pad), T_A03, T_A04,
 * T_A05 (cma.parametrizacion.validar-coincidencia), G_A02, T_A06, T_A07, T_A08, T_A09.
 * Fuentes: E2 RF-CAI-PAR-001 a 004 (p. 4–5); RF-CAIR-029 (p. 44); E7 5:39–6:07; 1:11:56.
 */
import * as repo from '../datos/repositorio.js';
import { tieneGrupo } from '../nucleo/permisos.js';
import { persona } from '../nucleo/sesion.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { navegar } from '../nucleo/enrutador.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { consultarPadAcademico } from '../servicios/academico.js';
import { validarCoincidencia } from '../servicios/parametrizacion.js';
import { TIPOS_CAI } from '../servicios/cai.js';

const GRUPO = 'AdministradorCAI';
const TAREAS = [
  { id: 'T_A01', nombre: 'Seleccionar tipo de CAI' },
  { id: 'G_A01', nombre: 'Tipo de CAI' },
  { id: 'T_A02', nombre: 'Consultar PAD, programas y pensum (Ruta)' },
  { id: 'T_A03', nombre: 'Seleccionar PAD semilla' },
  { id: 'T_A04', nombre: 'Asociar programas y pensum' },
  { id: 'T_A05', nombre: 'Validar coincidencia (3 criterios)' },
  { id: 'G_A02', nombre: '¿Coinciden los tres criterios?' },
  { id: 'T_A06', nombre: 'Crear parametrización independiente' },
  { id: 'T_A07', nombre: 'Parametrizar CAI Genérico' },
  { id: 'T_A08', nombre: 'Seleccionar idioma' },
  { id: 'T_A09', nombre: 'Guardar parametrización' },
];
const RUTA_BASE = '#/administracion/parametrizacion-cai';
const POR_ANALOGIA = 'Parametrización independiente por analogía con CADI, por validar';

let asis = null;
const nuevo = () => ({ paso: 'tipo', tipoCAI: null, resultados: null, fechaExtracto: null, semilla: null, candidatos: [], asociaciones: [], independientes: [], idioma: 'ES', hechas: [] });
const hecha = (...ids) => ids.forEach((i) => { if (!asis.hechas.includes(i)) asis.hechas.push(i); });

const sinPermiso = (cont) => {
  cont.innerHTML = `${ui.migas([{ texto: 'Administración', ruta: '#/administracion' }, { texto: 'Parametrización CAI' }])}
    <div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('candado', 36)}</div><h2>Parametrización CAI</h2>
    <p>Esta pantalla solo está disponible para el perfil <b>Administrador CAI</b> (HU-47). Cambie de perfil desde la tarjeta del usuario.</p></div></div>`;
};

/* ======================= Listado ======================= */
export async function listado(cont, { nueva } = {}) {
  if (!tieneGrupo(GRUPO)) return sinPermiso(cont);
  const [pars, programas] = await Promise.all([repo.listar('parametrizaciones', { tipoCampo: 'CAI' }), repo.listar('programas')]);
  const prog = (id) => programas.find((p) => p.id === id)?.nombre || id || '—';
  cont.innerHTML = `
    ${ui.migas([{ texto: 'Administración', ruta: '#/administracion' }, { texto: 'Parametrización CAI' }])}
    ${ui.encabezadoCampo({ icono: 'nodos', rotulo: 'Campo de Aprendizaje (CAI) · Fase A', titulo: 'Parametrización CAI',
      subtitulo: 'Ruta de Aprendizaje desde un PAD semilla del Sistema Académico; Genérico con parametrización directa en el CMA',
      chips: [ui.chipDato('Origen', 'E2 RF-CAI-PAR-001 a 004'), ui.chipDato('Parametrizaciones', pars.length), ui.marca('DOCUMENTADO', 'Ruta documentada en CMA 2.0; criterios del Genérico por definir (F-Q-11)')],
      acciones: `<a class="btn btn--primario" href="${RUTA_BASE}/nueva" data-grupos="${GRUPO}">${icono('mas', 18)}Nueva parametrización</a>` })}
    <div class="tarjeta"><div id="tabla-par"></div></div>`;
  ui.montarTabla(cont.querySelector('#tabla-par'), {
    busqueda: { campos: ['codigo', 'nombre'], placeholder: 'Buscar por código o nombre…' },
    filtros: [{ id: 'tipoCAI', etiqueta: 'Tipo de CAI', opciones: Object.entries(TIPOS_CAI).map(([v, t]) => ({ valor: v, texto: t })) },
      { id: 'idioma', etiqueta: 'Idioma', opciones: [{ valor: 'ES', texto: 'Español' }, { valor: 'EN', texto: 'Inglés' }] }],
    columnas: [
      { id: 'tipoCAI', titulo: 'Tipo', ordenable: true, render: (f) => ui.chip(TIPOS_CAI[f.tipoCAI], f.tipoCAI === 'RUTA' ? 'verde-claro' : 'lila') },
      { id: 'codigo', titulo: 'Código', ordenable: true, render: (f) => `<span class="mono">${esc(f.codigo)}</span>` },
      { id: 'nombre', titulo: 'Nombre', ordenable: true, render: (f) => `<b>${esc(f.nombre)}</b>${f.independienteDe ? `<div style="margin-top:4px">${ui.chip('Independiente', 'azul')} ${ui.marca('REQUIERE_VALIDACION', POR_ANALOGIA)}</div>` : ''}` },
      { id: 'programa', titulo: 'Programa', render: (f) => (f.tipoCAI === 'GENERICO' ? '<span class="texto-3">No está en los pensum (E7 6:07)</span>' : esc(prog(f.semilla?.programa))) },
      { id: 'origenDatos', titulo: 'Fuente', render: (f) => (f.origenDatos === 'ACADEMICO' ? ui.chip('Académico', 'verde', 'base') : `${ui.chip('CMA', 'azul')}${f.tipoCAI === 'GENERICO' ? ` ${ui.marca('INFORMACION_FALTANTE', 'Criterios del CAI Genérico por definir (F-Q-11)')}` : ''}`) },
      { id: 'asociaciones', titulo: 'Asociaciones', render: (f) => ((f.asociaciones || []).length ? f.asociaciones.map((a) => `<span class="chip-dato" style="margin:2px">${esc(a)}</span>`).join('') : '<span class="texto-3">—</span>') },
      { id: 'idioma', titulo: 'Idioma', ordenable: true, render: (f) => esc(f.idioma === 'EN' ? 'Inglés' : 'Español') },
      { id: 'fechaActualizacion', titulo: 'Fecha y usuario', ordenable: true, render: (f) => `${fmtFecha(f.fechaActualizacion)}<div class="texto-3" style="font-size:12px">${esc(persona(f.usuarioActualizacion)?.nombreCompleto || f.usuarioActualizacion)}</div>` },
    ],
    filas: pars.map((p) => ({ ...p, codigo: p.semilla?.codigo, nombre: p.semilla?.nombre })),
    claseFila: (f) => (f.id === nueva ? 'fila-nueva' : ''),
    vacio: 'No hay parametrizaciones de CAI',
  });
}

/* ======================= Asistente ======================= */
export async function asistente(cont) {
  if (!tieneGrupo(GRUPO)) return sinPermiso(cont);
  asis = nuevo();
  pintar(cont);
}

const PASOS = () => [
  { id: 'tipo', texto: 'Tipo de CAI' },
  { id: asis.tipoCAI === 'GENERICO' ? 'generico' : 'asociacion', texto: asis.tipoCAI === 'GENERICO' ? 'Parametrización directa' : 'Semilla y asociaciones' },
  { id: 'resumen', texto: 'Idioma y guardar' },
];

function pintar(cont) {
  const pasos = PASOS();
  const i = pasos.findIndex((p) => p.id === asis.paso);
  const actual = { tipo: asis.tipoCAI === 'RUTA' ? ['T_A02'] : ['T_A01'], asociacion: ['T_A04', 'T_A05'], generico: ['T_A07'], resumen: ['T_A08', 'T_A09'] }[asis.paso];
  cont.innerHTML = `
    ${ui.migas([{ texto: 'Administración', ruta: '#/administracion' }, { texto: 'Parametrización CAI', ruta: RUTA_BASE }, { texto: 'Nueva' }])}
    ${ui.encabezadoCampo({ icono: 'nodos', rotulo: 'Campo de Aprendizaje (CAI) · Fase A', titulo: 'Nueva parametrización CAI',
      chips: [ui.chipDato('Tipo', asis.tipoCAI ? TIPOS_CAI[asis.tipoCAI] : 'sin seleccionar'), asis.semilla ? ui.chipDato('PAD semilla', asis.semilla.codigo) : '',
        ui.marca('DOCUMENTADO', 'Sin ramas por Pregrado o Posgrado (E7 1:11:56)')].filter(Boolean) })}
    ${ui.pasos(pasos, asis.paso, pasos.slice(0, Math.max(0, i)).map((p) => p.id))}
    <div class="con-lateral"><div id="paso" class="pila"></div>
    ${ui.flujoLateral({ titulo: 'Flujo CAI · fase A', proceso: 'CAI_CMA30 · carril Administrador CAI', tareas: TAREAS, actual, hechas: asis.hechas })}</div>`;
  const zona = cont.querySelector('#paso');
  ({ tipo: pasoTipo, asociacion: pasoAsociacion, generico: pasoGenerico, resumen: pasoResumen })[asis.paso](zona, cont);
}

/* ---- T_A01 y T_A02 ---- */
function pasoTipo(zona, cont) {
  zona.innerHTML = `
    <section class="tarjeta">
      <h3 class="tarjeta__titulo">${icono('capas')}Tipo de CAI <span class="mono texto-3" style="font-size:12px">T_A01 · G_A01</span></h3>
      <p class="tarjeta__sub">El tipo es obligatorio y divide el flujo (tipoCAI = RUTA | GENERICO, FCA 3.1). ${ui.marca('DOCUMENTADO', 'E2 RF-CAI-PAR-001')}</p>
      <div class="rejilla rejilla--2">
        ${ui.opcion({ nombre: 'tipoCAI', valor: 'RUTA', titulo: 'Ruta de Aprendizaje', texto: 'Desde un PAD semilla del Sistema Académico, con programas y pensum asociados', ic: 'nodos', marcada: asis.tipoCAI === 'RUTA' })}
        ${ui.opcion({ nombre: 'tipoCAI', valor: 'GENERICO', titulo: 'Genérico', texto: 'Parametrización directa en el CMA; no está en los pensum (E7 6:07)', ic: 'campo', marcada: asis.tipoCAI === 'GENERICO' })}
      </div>
      ${asis.tipoCAI === 'RUTA' ? `<div class="fila" style="margin-top:16px"><button class="btn btn--primario" id="consultar">${icono('buscar', 18)}Consultar PAD en el Sistema Académico</button>
        <span class="texto-3" style="font-size:12.5px">T_A02 · cma.academico.consultar-pad</span></div>` : ''}
      ${asis.tipoCAI === 'GENERICO' ? `<div class="fila" style="margin-top:16px;justify-content:flex-end"><button class="btn btn--primario" id="seguir-gen">${icono('flecha', 18)}Continuar a la parametrización</button></div>` : ''}
    </section>
    <section class="tarjeta" id="resultados" ${asis.resultados ? '' : 'hidden'}></section>`;
  zona.querySelectorAll('input[name="tipoCAI"]').forEach((r) => r.addEventListener('change', () => {
    asis = { ...nuevo(), tipoCAI: r.value, hechas: ['T_A01', 'G_A01'] }; pintar(cont);
  }));
  zona.querySelector('#seguir-gen')?.addEventListener('click', () => { asis.paso = 'generico'; pintar(cont); });
  zona.querySelector('#consultar')?.addEventListener('click', async () => {
    const res = zona.querySelector('#resultados');
    res.hidden = false; res.innerHTML = ui.spinner('Consultando el Sistema Académico…');
    try {
      const r = await consultarPadAcademico({ tipoCampo: 'CAI' });
      asis.resultados = r.datos; asis.fechaExtracto = r.fechaExtracto; hecha('T_A02'); pintar(cont);
    } catch (e) { res.innerHTML = ui.aviso(`${esc(e.message)} Intente de nuevo o desactive el error forzado en la consola de depuración.`, 'rojo', 'alerta'); }
  });
  if (!asis.resultados) return;
  const res = zona.querySelector('#resultados');
  res.innerHTML = `<div class="fila fila--entre" style="margin-bottom:10px"><h3 class="tarjeta__titulo" style="margin:0">${icono('documento')}PAD de Rutas de Aprendizaje en Académico (${asis.resultados.length})</h3>${ui.datoSimulado('Academusoft', asis.fechaExtracto)}</div><div id="tabla-ac"></div>`;
  ui.montarTabla(res.querySelector('#tabla-ac'), {
    busqueda: { campos: ['codigo', 'nombre'], placeholder: 'Buscar por código o nombre…' },
    columnas: [{ id: 'codigo', titulo: 'Código', ordenable: true }, { id: 'nombre', titulo: 'Nombre', ordenable: true, render: (f) => `<b>${esc(f.nombre)}</b>` },
      { id: 'nombrePrograma', titulo: 'Programa' }, { id: 'ubicacionSemestral', titulo: 'Ubicación semestral' }, { id: 'creditos', titulo: 'Créditos' },
      { id: 'sel', titulo: '', render: (f) => `<button class="btn btn--primario btn--sm" data-semilla="${esc(f.idOrigen)}">Seleccionar como semilla</button>` }],
    filas: asis.resultados, vacio: 'No hay PAD de Rutas de Aprendizaje en el extracto',
    alPintar: (tb) => tb.querySelectorAll('[data-semilla]').forEach((b) => b.addEventListener('click', () => seleccionarSemilla(b.dataset.semilla, cont))),
  });
}

/* ---- T_A03 a T_A06 ---- */
async function seleccionarSemilla(idOrigen, cont) {
  const p = asis.resultados.find((x) => x.idOrigen === idOrigen);
  asis.semilla = { idOrigen: p.idOrigen, codigo: p.codigo, nombre: p.nombre, programa: p.programa, planEstudios: p.planEstudios, ubicacionSemestral: p.ubicacionSemestral, creditos: p.creditos, prerrequisitos: p.prerrequisitos || [] };
  const pensum = (await repo.listar('pensum')).filter((c) => c.tipoCampo === 'CAI');
  asis.candidatos = validarCoincidencia(asis.semilla, pensum);
  asis.asociaciones = asis.candidatos.filter((c) => c.coincide && c.candidato.programa === p.programa).map((c) => c.candidato.idOrigen);
  asis.independientes = [];
  hecha('T_A03', 'T_A05');
  asis.paso = 'asociacion'; pintar(cont);
}

async function pasoAsociacion(zona, cont) {
  const programas = await repo.listar('programas');
  const prog = (id) => programas.find((p) => p.id === id)?.nombre || id;
  const s = asis.semilla;
  const crit = (ok, texto) => `<span class="criterio criterio--${ok ? 'si' : 'no'}">${icono(ok ? 'check' : 'cerrar', 13)}${esc(texto)}</span>`;
  zona.innerHTML = `
    <section class="tarjeta">
      <div class="fila fila--entre"><h3 class="tarjeta__titulo" style="margin:0">${icono('documento')}PAD semilla <span class="mono texto-3" style="font-size:12px">T_A03</span></h3>${ui.datoSimulado('Academusoft', asis.fechaExtracto)}</div>
      <dl class="resumen" style="margin-top:12px">
        <div><dt>Código</dt><dd>${esc(s.codigo)}</dd></div><div><dt>Nombre</dt><dd>${esc(s.nombre)}</dd></div><div><dt>Programa</dt><dd>${esc(prog(s.programa))}</dd></div>
        <div><dt>Ubicación semestral</dt><dd>${esc(s.ubicacionSemestral)}</dd></div><div><dt>Créditos</dt><dd>${esc(s.creditos)}</dd></div><div><dt>ID de origen</dt><dd class="mono">${esc(s.idOrigen)}</dd></div>
      </dl>
    </section>
    <section class="tarjeta">
      <h3 class="tarjeta__titulo">${icono('nodos')}Programas y pensum candidatos <span class="mono texto-3" style="font-size:12px">T_A04 · T_A05 · G_A02</span></h3>
      <p class="tarjeta__sub">Se asocian los candidatos que coinciden en código, ubicación semestral y créditos (E2 RF-CAI-PAR-002 y 003). Si no coinciden se ofrece la parametrización independiente ${ui.marca('REQUIERE_VALIDACION', POR_ANALOGIA)}</p>
      <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Programa</th><th>Pensum</th><th>Criterios</th><th>Acción</th></tr></thead><tbody>
      ${asis.candidatos.map((c) => {
        const id = c.candidato.idOrigen; const asociado = asis.asociaciones.includes(id); const indep = asis.independientes.includes(id);
        return `<tr><td><b>${esc(prog(c.candidato.programa))}</b><div class="texto-3" style="font-size:12px">${esc(c.candidato.nota || '')}</div></td>
          <td>${esc(c.candidato.planEstudios || '')}<div class="mono texto-3">${esc(id)}</div></td>
          <td><div class="fila" style="gap:4px">${crit(c.criterios.codigo, 'Código')}${crit(c.criterios.ubicacionSemestral, `Semestre ${c.candidato.ubicacionSemestral}`)}${crit(c.criterios.creditos, `${c.candidato.creditos} créditos`)}</div></td>
          <td>${c.coincide ? (asociado ? ui.chip('Asociado', 'verde', 'check') : `<button class="btn btn--primario btn--sm" data-asociar="${esc(id)}">Asociar</button>`)
            : (indep ? ui.chip('Parametrización independiente', 'azul', 'check') : `<button class="btn btn--borde btn--sm" data-independiente="${esc(id)}">Crear parametrización independiente</button>`)}</td></tr>`;
      }).join('') || '<tr><td colspan="4" class="tabla__vacia">No hay candidatos en el extracto</td></tr>'}
      </tbody></table></div>
      <h4 style="margin:18px 0 8px">Asociaciones (${asis.asociaciones.length})</h4>
      <div class="fila" style="gap:6px">${asis.asociaciones.map((a) => `<span class="multiple__chip">${esc(a)}<button type="button" data-quitar="${esc(a)}" aria-label="Quitar ${esc(a)}">${icono('cerrar', 12)}</button></span>`).join('') || '<span class="texto-3">Sin asociaciones</span>'}</div>
      ${asis.independientes.length ? `<h4 style="margin:18px 0 8px">Parametrizaciones independientes (${asis.independientes.length}) <span class="mono texto-3" style="font-size:12px">T_A06</span> ${ui.marca('REQUIERE_VALIDACION', POR_ANALOGIA)}</h4>
        <div class="fila" style="gap:6px">${asis.independientes.map((a) => `<span class="multiple__chip">${esc(a)}<button type="button" data-quitar-ind="${esc(a)}" aria-label="Quitar ${esc(a)}">${icono('cerrar', 12)}</button></span>`).join('')}</div>` : ''}
    </section>
    <div class="fila" style="justify-content:space-between"><button class="btn btn--suave" id="atras">Volver a la consulta</button><button class="btn btn--primario" id="seguir">${icono('flecha', 18)}Continuar</button></div>`;
  zona.querySelectorAll('[data-asociar]').forEach((b) => b.addEventListener('click', () => { asis.asociaciones.push(b.dataset.asociar); hecha('T_A04', 'G_A02'); pintar(cont); }));
  zona.querySelectorAll('[data-independiente]').forEach((b) => b.addEventListener('click', () => { asis.independientes.push(b.dataset.independiente); hecha('G_A02', 'T_A06'); pintar(cont); }));
  zona.querySelectorAll('[data-quitar]').forEach((b) => b.addEventListener('click', () => { asis.asociaciones = asis.asociaciones.filter((x) => x !== b.dataset.quitar); pintar(cont); }));
  zona.querySelectorAll('[data-quitar-ind]').forEach((b) => b.addEventListener('click', () => { asis.independientes = asis.independientes.filter((x) => x !== b.dataset.quitarInd); pintar(cont); }));
  zona.querySelector('#atras').addEventListener('click', () => { asis.paso = 'tipo'; pintar(cont); });
  zona.querySelector('#seguir').addEventListener('click', () => { hecha('T_A04', 'G_A02'); asis.paso = 'resumen'; pintar(cont); });
}

/* ---- T_A07: Genérico ---- */
function pasoGenerico(zona, cont) {
  const s = asis.semilla || {};
  zona.innerHTML = `<section class="tarjeta">
    <h3 class="tarjeta__titulo">${icono('lapiz')}Parametrizar CAI Genérico <span class="mono texto-3" style="font-size:12px">T_A07</span></h3>
    ${ui.aviso(`Criterios por definir (F-Q-11) ${ui.marca('INFORMACION_FALTANTE', 'E2 no documenta los criterios de parametrización del CAI Genérico')}. El formulario usa los datos mínimos del PAD semilla; los CAI Genéricos no están en los pensum (E7 6:07).`, 'ambar', 'info')}
    <form id="f-gen" class="rejilla rejilla--2" novalidate style="margin-top:12px">
      <div class="campo"><label class="obligatorio">${icono('documento', 18)}Código</label><input class="control" name="codigo" data-obligatorio value="${esc(s.codigo || '')}" placeholder="Ej.: CAI-GEN-002"></div>
      <div class="campo"><label class="obligatorio">${icono('campo', 18)}Nombre</label><input class="control" name="nombre" data-obligatorio value="${esc(s.nombre || '')}"></div>
      <div class="campo"><label class="obligatorio">${icono('base', 18)}Créditos ${ui.marca('REQUIERE_VALIDACION', 'Créditos del Genérico como valor de prueba (F-Q-11)')}</label>${ui.numero('creditos', s.creditos ?? 1, { min: 1, max: 12 })}</div>
      <div class="fila" style="grid-column:1/-1;justify-content:space-between"><button type="button" class="btn btn--suave" id="atras">Atrás</button><button class="btn btn--primario">${icono('flecha', 18)}Continuar</button></div>
    </form></section>`;
  ui.montarNumeros(zona);
  zona.querySelector('#atras').addEventListener('click', () => { asis.paso = 'tipo'; pintar(cont); });
  zona.querySelector('#f-gen').addEventListener('submit', (e) => {
    e.preventDefault();
    if (ui.validarFormulario(e.target).length) return;
    const d = Object.fromEntries(new FormData(e.target));
    asis.semilla = { idOrigen: null, codigo: d.codigo.trim(), nombre: d.nombre.trim(), creditos: Number(d.creditos) };
    hecha('T_A07'); asis.paso = 'resumen'; pintar(cont);
  });
}

/* ---- T_A08 y T_A09 ---- */
async function pasoResumen(zona, cont) {
  const [programas, idiomas] = await Promise.all([repo.listar('programas'), repo.listar('idiomas')]);
  const prog = (id) => programas.find((p) => p.id === id)?.nombre || id;
  const s = asis.semilla;
  const ruta = asis.tipoCAI === 'RUTA';
  zona.innerHTML = `<section class="tarjeta">
    <h3 class="tarjeta__titulo">${icono('checkCirculo')}Resumen de la parametrización <span class="mono texto-3" style="font-size:12px">T_A08 · T_A09</span></h3>
    <dl class="resumen">
      <div><dt>Tipo de CAI</dt><dd>${esc(TIPOS_CAI[asis.tipoCAI])}</dd></div>
      <div><dt>${ruta ? 'PAD semilla' : 'Código y nombre'}</dt><dd>${esc(s.codigo)} · ${esc(s.nombre)}</dd></div>
      ${ruta ? `<div><dt>Programa</dt><dd>${esc(prog(s.programa))}</dd></div><div><dt>Ubicación semestral / créditos</dt><dd>${esc(s.ubicacionSemestral)} / ${esc(s.creditos)}</dd></div>
        <div><dt>Programas y pensum asociados</dt><dd>${asis.asociaciones.map(esc).join(', ') || '—'}</dd></div>
        ${asis.independientes.length ? `<div><dt>Parametrizaciones independientes</dt><dd>${asis.independientes.map(esc).join(', ')} ${ui.marca('REQUIERE_VALIDACION', POR_ANALOGIA)}</dd></div>` : ''}`
        : `<div><dt>Créditos</dt><dd>${esc(s.creditos)}</dd></div><div><dt>Fuente</dt><dd>${ui.chip('CMA', 'azul')} criterios por definir (F-Q-11)</dd></div>`}
    </dl>
    <div class="campo" style="max-width:340px;margin-top:16px"><label class="obligatorio">${icono('info', 18)}Idioma de la parametrización ${ui.marca('DOCUMENTADO', 'E2 RF-CAI-PAR-004; RF-CAIR-029: el idioma rige toda la planeación, documentos y mensajes, sin mezclar idiomas')}</label>
      <select class="control" id="idioma">${idiomas.map((i) => `<option value="${esc(i.id)}" ${i.id === asis.idioma ? 'selected' : ''}>${esc(i.nombre)}</option>`).join('')}</select></div>
  </section>
  <div class="fila" style="justify-content:space-between"><button class="btn btn--suave" id="atras">Atrás</button><button class="btn btn--primario" id="guardar" data-grupos="${GRUPO}">${icono('guardar', 18)}Guardar parametrización</button></div>`;
  zona.querySelector('#idioma').addEventListener('change', (e) => { asis.idioma = e.target.value; hecha('T_A08'); });
  zona.querySelector('#atras').addEventListener('click', () => { asis.paso = ruta ? 'asociacion' : 'generico'; pintar(cont); });
  zona.querySelector('#guardar').addEventListener('click', async () => {
    const base = { tipoCampo: 'CAI', tipoCAI: asis.tipoCAI, idioma: asis.idioma, valorPrueba: true };
    const guardada = await repo.guardar('parametrizaciones', ruta
      ? { ...base, padSemilla: s.idOrigen, semilla: s, asociaciones: asis.asociaciones, origenDatos: 'ACADEMICO', independienteDe: null }
      : { ...base, padSemilla: null, semilla: s, asociaciones: [], origenDatos: 'CMA', independienteDe: null, criteriosPendientes: 'F-Q-11' });
    if (ruta) {
      const pensum = await repo.listar('pensum');
      for (const idp of asis.independientes) {
        const c = pensum.find((x) => x.idOrigen === idp);
        await repo.guardar('parametrizaciones', { ...base, padSemilla: null, origenDatos: 'ACADEMICO', independienteDe: guardada.id, porAnalogia: true, asociaciones: [idp],
          semilla: { idOrigen: null, codigo: c.codigoMateria, nombre: s.nombre, programa: c.programa, planEstudios: c.planEstudios, ubicacionSemestral: c.ubicacionSemestral, creditos: c.creditos, prerrequisitos: [] } });
      }
    }
    ui.toast(`Parametrización del CAI ${TIPOS_CAI[asis.tipoCAI]} guardada en ${asis.idioma === 'EN' ? 'inglés' : 'español'} (T_A09).`);
    asis = null;
    navegar(`${RUTA_BASE}?nueva=${guardada.id}`);
  });
}
