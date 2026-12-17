/**
 * Menú «Analítica»: catálogo de reportes (HU-73), tablero institucional CADI y reporte por programa (HU-74).
 * Fuentes: E2 RF-CMA-REP-001 a 009 y RF-CMA-TAB-001 a 010 (p. 14–18) [DOCUMENTADO]. Sin mockup específico:
 * se usa la línea gráfica de M01 y M04. Los conteos se calculan siempre con los datos (regla 6).
 */
import * as repo from '../datos/repositorio.js';
import { perfilActivo } from '../nucleo/sesion.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as an from '../servicios/analitica.js';

const migasBase = [{ texto: 'Analítica', ruta: '#/analitica' }];
const nivelTxt = { PREGRADO: 'Pregrado', POSGRADO: 'Posgrado' };

/** Tarjeta de indicador: número protagonista con su rótulo (sin gráfico). */
const stat = (rotulo, valor, detalle = '', id = '') =>
  `<div class="stat" ${id ? `data-ind="${esc(id)}"` : ''}><span class="stat__rotulo">${esc(rotulo)}</span><b class="stat__valor">${esc(valor)}</b>${detalle ? `<small>${esc(detalle)}</small>` : ''}</div>`;

/** Barras horizontales de una sola serie: magnitud en un solo tono; etiqueta y valor en texto. */
function barras(filas, { max = null, formato = (f) => `${f.n}`, titulo = '' } = {}) {
  const tope = max ?? Math.max(1, ...filas.map((f) => f.valor));
  return `<ul class="barras-h" ${titulo ? `aria-label="${esc(titulo)}"` : ''}>${filas.map((f) => `<li title="${esc(`${f.etiqueta}: ${formato(f)}`)}">
    <span class="barras-h__et">${esc(f.etiqueta)}</span>
    <span class="barras-h__pista"><span class="barras-h__barra" style="width:${tope ? Math.max(f.valor ? 2 : 0, (f.valor / tope) * 100) : 0}%"></span></span>
    <span class="barras-h__val">${esc(formato(f))}</span></li>`).join('')}</ul>`;
}

/* ------------------------------------------------------------------ */
/* HU-73 Catálogo                                                      */
/* ------------------------------------------------------------------ */
export async function catalogo(cont) {
  const reportes = await repo.listar('reportes');
  const variantes = reportes.reduce((n, r) => n + (r.variantes?.length || 0), 0);
  const tableros = [
    { id: 'tablero', nombre: 'Panel institucional de seguimiento CADI', descripcion: 'Cobertura CADI 1.0 y 1.9, vinculación con Moodle, comportamiento por facultad, estados y detalle con exportación CSV.', ruta: '#/analitica/tablero', fuente: 'E2 RF-CMA-TAB-001 a 008' },
    { id: 'programa', nombre: 'Reporte de PAD por programa', descripcion: 'Indicadores, cobertura, versiones, estados y hallazgos del programa con descarga en PDF.', ruta: '#/analitica/programa', fuente: 'E2 RF-CMA-TAB-009 y 010' },
  ];
  const todos = [...tableros.map((t) => ({ ...t, tablero: true })), ...reportes.map((r) => ({ ...r, ruta: `#/analitica/reporte/${r.id}` }))];
  cont.innerHTML = `${ui.migas([{ texto: 'Analítica' }])}
    ${ui.encabezadoCampo({ icono: 'barras', rotulo: 'Módulo de Analítica', titulo: 'Reportes y tablero', subtitulo: 'Consulte, filtre, genere y exporte información de los Campos de Aprendizaje.',
      chips: [ui.chipDato('Perfil', perfilActivo().rotulo), ui.marca('DOCUMENTADO', 'E2 RF-CMA-REP-001 y 009 (p. 14–15)')] })}
    <div class="rejilla rejilla--3" style="margin-bottom:var(--e-4)">
      ${stat('Reportes disponibles', todos.length, `${reportes.length} reportes y ${tableros.length} tableros`, 'disponibles')}
      ${stat('Consultas configuradas', reportes.filter((r) => r.estado === 'ACTIVO').length, 'Reportes activos del catálogo', 'consultas')}
      ${stat('Variantes', variantes, 'Variantes por periodo del reporte de lugares', 'variantes')}
    </div>
    <section class="tarjeta">
      <div class="fila fila--entre" style="flex-wrap:wrap;gap:12px"><h3 class="tarjeta__titulo">${icono('documento', 20)}Catálogo de reportes</h3>
        <div class="buscador" style="width:320px;max-width:100%">${icono('buscar', 16)}<input type="search" id="rep-buscar" placeholder="Buscar por nombre o descripción"></div></div>
      <ul class="lista-reportes" id="rep-lista"></ul>
    </section>`;
  const lista = cont.querySelector('#rep-lista');
  const pintar = (t = '') => {
    const v = todos.filter((r) => !t || `${r.nombre} ${r.descripcion}`.toLowerCase().includes(t));
    lista.innerHTML = v.length ? v.map((r) => `<li class="reporte" data-reporte="${esc(r.id)}">
      <span class="reporte__ic">${icono(r.tablero ? 'barras' : 'documento', 22)}</span>
      <div><b>${esc(r.nombre)}</b>${r.tablero ? ` ${ui.chip('Tablero', 'verde')}` : ''}<p>${esc(r.descripcion)}</p><small class="texto-3">${esc(r.fuente)}${r.variantes?.length ? ` · Variantes: ${r.variantes.map((x) => esc(x.nombre)).join(', ')}` : ''}</small></div>
      <a class="btn btn--primario btn--sm" href="${esc(r.ruta)}">${icono('flecha', 15)}Generar reporte</a></li>`).join('')
      : '<li class="tabla__vacia">Ningún reporte coincide con la búsqueda.</li>';
  };
  cont.querySelector('#rep-buscar').addEventListener('input', (e) => pintar(e.target.value.trim().toLowerCase()));
  pintar();
}

/* ------------------------------------------------------------------ */
/* HU-73 Reporte generado                                              */
/* ------------------------------------------------------------------ */
export async function reporte(cont, { id, query = {} }) {
  const def = await repo.obtener('reportes', id);
  if (!def) { cont.innerHTML = `${ui.migas([...migasBase, { texto: 'Reporte' }])}<div class="tarjeta"><div class="vacio"><h2>Reporte no encontrado</h2></div></div>`; return; }
  const params = { dias: query.dias, variante: query.variante };
  const r = await an.generarReporte(id, params);
  const fechas = new Set(r.fechas || []);
  const valor = (f, c) => (fechas.has(c.id) ? fmtFecha(f[c.id]) : f[c.id]);
  const controles = id === 'sin-edicion'
    ? `<label class="fila" style="gap:8px">Periodo sin edición (días) <input class="control" type="number" id="rep-dias" min="0" value="${esc(r.limite)}" style="width:110px"></label>${ui.marca('REQUIERE_VALIDACION', 'Periodo configurable; lo define el área responsable (E2 RF-CMA-REP-006). Valor por defecto: regla «dias-sin-edicion».')}`
    : id === 'lugares'
      ? `<label class="fila" style="gap:8px">Variante <select class="control" id="rep-variante" style="width:auto">${def.variantes.map((v) => `<option value="${esc(v.id)}" ${(params.variante || 'V20') === v.id ? 'selected' : ''}>${esc(v.nombre)}</option>`).join('')}</select></label>`
      : '';
  cont.innerHTML = `${ui.migas([...migasBase, { texto: def.nombre }])}
    ${ui.encabezadoCampo({ icono: 'documento', rotulo: 'Reporte', titulo: def.nombre, subtitulo: def.descripcion, chips: [ui.chipDato('Registros', r.filas.length), ui.marca(def.estadoInfo, def.fuente)],
      acciones: `<button class="btn btn--suave" id="rep-csv">${icono('descargar', 16)}Exportar CSV</button>` })}
    ${r.nota ? ui.aviso(`${esc(r.nota)} ${ui.marca('REQUIERE_VALIDACION', 'Interpretación del prototipo')}`, '', 'info') : ''}
    ${controles ? `<div class="tarjeta fila" style="gap:16px;flex-wrap:wrap;margin-bottom:var(--e-4)">${controles}</div>` : ''}
    ${r.periodos?.length ? `<section class="tarjeta" style="margin-bottom:var(--e-4)"><h3 class="tarjeta__titulo">${icono('calendario', 20)}Cambios de estado por periodo</h3>
      ${barras(r.periodos.map((p) => ({ etiqueta: p.periodo, valor: p.n, n: p.n })), { titulo: 'Cambios de estado por mes' })}</section>` : ''}
    ${r.resumen?.length ? `<section class="tarjeta" style="margin-bottom:var(--e-4)"><h3 class="tarjeta__titulo">${icono('mapa', 20)}Lugares más seleccionados</h3>
      ${barras(r.resumen.map((p) => ({ etiqueta: p.lugar, valor: p.n, n: p.n })), { titulo: 'Lugares por número de selecciones' })}</section>` : ''}
    <section class="tarjeta"><div id="rep-tabla"></div></section>`;
  ui.montarTabla(cont.querySelector('#rep-tabla'), {
    columnas: r.columnas.map((c) => ({ id: c.id, titulo: c.titulo, ordenable: true, render: (f) => esc(valor(f, c)) })),
    filas: r.filas, busqueda: { campos: r.columnas.map((c) => c.id), placeholder: 'Buscar en el reporte' }, vacio: 'El reporte no encontró registros con los datos actuales.',
  });
  cont.querySelector('#rep-csv').addEventListener('click', () => {
    an.descargar(`reporte-${id}.csv`, an.csv(r.columnas.map((c) => ({ titulo: c.titulo, valor: (f) => valor(f, c) })), r.filas));
    ui.toast('Se descargó el CSV del reporte.');
  });
  cont.querySelector('#rep-dias')?.addEventListener('change', (e) => { location.hash = `#/analitica/reporte/${id}?dias=${encodeURIComponent(e.target.value)}`; });
  cont.querySelector('#rep-variante')?.addEventListener('change', (e) => { location.hash = `#/analitica/reporte/${id}?variante=${encodeURIComponent(e.target.value)}`; });
}

/* ------------------------------------------------------------------ */
/* HU-74 Tablero institucional CADI                                    */
/* ------------------------------------------------------------------ */
const COLUMNAS_DETALLE = [
  { id: 'codigo', titulo: 'Código', valor: (r) => r.codigo || '—', clase: 'mono nowrap' },
  { id: 'pad', titulo: 'PAD', valor: (r) => r.pad || 'Sin PAD' },
  { id: 'facultad', titulo: 'Facultad', valor: (r) => r.nombreFacultad },
  { id: 'tipo', titulo: 'Tipo', valor: (r) => r.tipo },
  { id: 'semilla', titulo: 'Semilla', valor: (r) => (r.conPad ? (r.semilla ? 'Sí' : 'No') : '—') },
  { id: 'ubicacion', titulo: 'Ubicación', valor: (r) => r.ubicacion },
  { id: 'creditos', titulo: 'Créditos', valor: (r) => r.creditos },
  { id: 'moodle', titulo: 'ID Moodle', valor: (r) => r.idMoodle || '—' },
  { id: 'c10', titulo: 'CADI 1.0', valor: (r) => (r.c10 ? 'Sí' : 'No') },
  { id: 'c10d', titulo: 'Código, nombre y estado CADI 1.0', valor: (r) => (r.c10 ? `${r.c10.codigoCadi} · ${r.c10.nombre} · ${r.c10.estadoCadi}` : '—') },
  { id: 'c19', titulo: 'CADI 1.9', valor: (r) => (r.c19 ? 'Sí' : 'No') },
  { id: 'c19c', titulo: 'Código CADI 1.9', valor: (r) => r.c19?.codigoCadi || '—' },
  { id: 'v20', titulo: 'Versión 2.0', valor: (r) => (r.v20 ? 'Sí' : 'No') },
];

export async function tablero(cont, { query = {} } = {}) {
  const [base, facultades, estados] = await Promise.all([an.baseTablero(), repo.listar('facultades'), repo.listar('estados')]);
  const nEstado = (c) => estados.find((e) => e.codigo === c)?.nombre || c;
  const f = { texto: query.pad || '', nivel: query.nivel || '', facultad: query.facultad || '', analisis: query.analisis || '' };
  let orden = 'pad';
  cont.innerHTML = `${ui.migas([...migasBase, { texto: 'Panel institucional CADI' }])}
    ${ui.encabezadoCampo({ icono: 'barras', rotulo: 'Tablero', titulo: 'Panel institucional de seguimiento CADI', subtitulo: 'Cobertura CADI 1.0 y 1.9, vinculación con Moodle y comportamiento por facultad.',
      chips: [ui.marca('DOCUMENTADO', 'E2 RF-CMA-TAB-001 a 008 y reglas 1–7 (p. 15–18)'), ui.datoSimulado('Académico, CADI 1.0/1.9 y Moodle (valores de prueba)')] })}
    <div class="tarjeta filtros-tablero">
      <div class="buscador">${icono('buscar', 16)}<input type="search" id="tb-pad" placeholder="PAD o código" value="${esc(f.texto)}"></div>
      <label>Nivel educativo<select class="control" id="tb-nivel"><option value="">Todos</option><option value="PREGRADO">Pregrado</option><option value="POSGRADO">Posgrado</option></select></label>
      <label>Facultad<select class="control" id="tb-facultad"><option value="">Todas</option>${facultades.map((x) => `<option value="${esc(x.id)}">${esc(x.nombre)}</option>`).join('')}</select></label>
      <label>Análisis específico<select class="control" id="tb-analisis">${an.ANALISIS.map((a) => `<option value="${esc(a.id)}">${esc(a.nombre)}</option>`).join('')}</select></label>
      <button class="btn btn--suave btn--sm" id="tb-limpiar">Limpiar filtros</button>
    </div>
    <div id="tb-cuerpo"></div>`;
  const $ = (s) => cont.querySelector(s);
  $('#tb-nivel').value = f.nivel; $('#tb-facultad').value = f.facultad; $('#tb-analisis').value = f.analisis;
  const cuerpo = $('#tb-cuerpo');

  const pintar = () => {
    const regs = an.filtrar(base, f);
    const ind = an.indicadores(regs);
    const fac = an.porFacultad(regs, orden);
    const e19 = an.distribucionEstados(regs, '1.9'); const e20 = an.distribucionEstados(regs, '2.0');
    const panorama = [
      { etiqueta: 'Solo CADI 1.0', valor: ind.soloV10 }, { etiqueta: 'Solo CADI 1.9', valor: ind.soloV19 },
      { etiqueta: 'Ambas versiones', valor: ind.ambas }, { etiqueta: 'Sin CADI', valor: ind.sinCadi }, { etiqueta: 'Con versión 2.0 (CMA)', valor: ind.v20 }];
    cuerpo.innerHTML = `
      <div class="rejilla rejilla--5 indicadores-tablero">
        ${stat('PAD únicos', ind.total, '', 'total')}${stat('PAD con CADI 1.0', ind.con10, '', 'con10')}${stat('PAD con CADI 1.9', ind.con19, '', 'con19')}
        ${stat('PAD con ambas versiones', ind.ambas, '', 'ambas')}${stat('PAD sin CADI', ind.sinCadi, '', 'sinCadi')}
        ${stat('CADI 1.9 sin PAD', ind.sinPad, 'Se cuentan aparte', 'sinPad')}${stat('Cobertura CADI', `${ind.cobertura} %`, base.incluyeV20 ? 'PAD con 1.0, 1.9 o 2.0' : 'PAD con al menos CADI 1.0 o 1.9', 'cobertura')}
        ${stat('PAD con ID Moodle', ind.moodle, `${ind.coberturaMoodle} % de los PAD`, 'moodle')}${stat('PAD versión 2.0', ind.v20, '', 'v20')}
      </div>
      <p class="texto-3" style="font-size:13px;margin:6px 0 var(--e-4)">Los totales y porcentajes corresponden a los ${regs.length} registros de la consulta (regla 2). ${ui.marca('REQUIERE_VALIDACION', 'Si la versión 2.0 cuenta para la cobertura: regla «cobertura-incluye-v20» (desactivada).')}</p>
      <div class="rejilla rejilla--2" style="margin-bottom:var(--e-4)">
        <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('capas', 20)}Panorama general</h3>
          ${barras(panorama.map((x) => ({ ...x, n: x.valor })), { max: ind.total || 1, titulo: 'PAD por presencia de versiones CADI' })}
          <h4 style="margin:16px 0 8px">Estado CADI frente a ID Moodle</h4>
          <div class="tabla-contenedor"><table class="tabla tabla--compacta" id="tb-cruce"><thead><tr><th></th><th>Con ID Moodle</th><th>Sin ID Moodle</th></tr></thead><tbody>
            <tr><th scope="row">Con CADI</th><td>${ind.cadiConMoodle}</td><td>${ind.cadiSinMoodle}</td></tr>
            <tr><th scope="row">Sin CADI</th><td>${ind.sinCadiConMoodle}</td><td>${ind.sinCadiSinMoodle}</td></tr></tbody></table></div></section>
        <section class="tarjeta"><div class="fila fila--entre" style="flex-wrap:wrap;gap:8px"><h3 class="tarjeta__titulo">${icono('edificio', 20)}Comparativo por facultad</h3>
          <label class="fila" style="gap:6px;font-size:13px">Ordenar por<select class="control" id="tb-orden" style="width:auto;min-height:34px;height:34px">
            <option value="pad">Mayor número de PAD</option><option value="cadi">Menor cobertura CADI</option><option value="moodle">Menor cobertura Moodle</option></select></label></div>
          <div class="tabla-contenedor"><table class="tabla tabla--compacta" id="tb-facultades"><thead><tr><th>Facultad</th><th>PAD</th><th>Cobertura CADI</th><th>Cobertura Moodle</th></tr></thead><tbody>
            ${fac.map((x) => `<tr><td>${esc(x.nombre)}</td><td>${x.pad}</td><td class="nowrap"><span class="mini-barra"><span style="width:${x.cobertura}%"></span></span>${x.cobertura} %</td><td class="nowrap"><span class="mini-barra"><span style="width:${x.coberturaMoodle}%"></span></span>${x.coberturaMoodle} %</td></tr>`).join('') || '<tr><td colspan="4" class="tabla__vacia">Sin PAD en la consulta.</td></tr>'}
          </tbody></table></div>
          <p class="texto-3" style="font-size:12.5px">Los CADI 1.9 sin código académico no se asocian a una facultad y se excluyen de estos porcentajes (regla 4).</p></section>
      </div>
      <div class="rejilla rejilla--2" style="margin-bottom:var(--e-4)">
        <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('flujo', 20)}Distribución de estados CADI 1.9</h3>
          ${e19.total ? barras(e19.filas.map((x) => ({ etiqueta: nEstado(x.estado), valor: x.n, n: x.n, pct: x.pct })), { max: e19.total, formato: (x) => `${x.n} · ${x.pct} %`, titulo: 'Estados CADI 1.9' }) : '<p class="texto-3">Sin registros CADI 1.9 en la consulta.</p>'}</section>
        <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('flujo', 20)}Distribución de estados versión 2.0</h3>
          ${e20.total ? barras(e20.filas.filter((x) => x.n || an.ESTADOS_TABLERO.includes(x.estado)).map((x) => ({ etiqueta: nEstado(x.estado), valor: x.n, n: x.n, pct: x.pct })), { max: e20.total, formato: (x) => `${x.n} · ${x.pct} %`, titulo: 'Estados versión 2.0' }) : '<p class="texto-3">Sin PAD versión 2.0 en la consulta.</p>'}</section>
      </div>
      <section class="tarjeta hallazgo" style="margin-bottom:var(--e-4)">
        <div class="fila fila--entre" style="flex-wrap:wrap;gap:12px"><div class="fila" style="gap:12px">${icono('alerta', 22)}<div><b>Hallazgo: ${ind.sinPad} registro(s) CADI 1.9 sin PAD</b>
          <p class="texto-3" style="margin:2px 0 0;font-size:13px">Se contabilizan por separado y no entran en la cobertura por facultad cuando no tienen código académico.</p></div></div>
          <button class="btn btn--suave btn--sm" id="tb-ver-sinpad" ${ind.sinPad ? '' : 'disabled'}>Ver registros</button></div></section>
      <section class="tarjeta"><div class="fila fila--entre" style="flex-wrap:wrap;gap:12px"><h3 class="tarjeta__titulo">${icono('tabla', 20)}Detalle completo de CADI <span class="chip chip--gris">${regs.length}</span></h3>
        <button class="btn btn--suave btn--sm" id="tb-csv">${icono('descargar', 15)}Exportar CSV</button></div>
        <div id="tb-detalle"></div></section>`;
    ui.montarTabla(cuerpo.querySelector('#tb-detalle'), {
      columnas: COLUMNAS_DETALLE.map((c) => ({ id: c.id, titulo: c.titulo, render: (r) => (c.clase ? `<span class="${c.clase}">${esc(c.valor(r))}</span>` : esc(c.valor(r))) })),
      filas: regs, vacio: 'Ningún registro cumple los filtros.', claseFila: (r) => (r.conPad ? '' : 'fila--aviso'),
    });
    cuerpo.querySelector('#tb-orden').value = orden;
    cuerpo.querySelector('#tb-orden').addEventListener('change', (e) => { orden = e.target.value; pintar(); });
    cuerpo.querySelector('#tb-ver-sinpad').addEventListener('click', () => { f.analisis = 'sin-pad'; $('#tb-analisis').value = 'sin-pad'; pintar(); cuerpo.querySelector('#tb-detalle').scrollIntoView({ behavior: 'smooth' }); });
    cuerpo.querySelector('#tb-csv').addEventListener('click', () => {
      an.descargar('detalle-cadi.csv', an.csv(COLUMNAS_DETALLE, regs));
      ui.toast(`Se descargó el CSV con ${regs.length} registro(s) filtrados.`);
    });
  };
  $('#tb-pad').addEventListener('input', (e) => { f.texto = e.target.value; pintar(); });
  $('#tb-nivel').addEventListener('change', (e) => { f.nivel = e.target.value; pintar(); });
  $('#tb-facultad').addEventListener('change', (e) => { f.facultad = e.target.value; pintar(); });
  $('#tb-analisis').addEventListener('change', (e) => { f.analisis = e.target.value; pintar(); });
  $('#tb-limpiar').addEventListener('click', () => {
    Object.assign(f, { texto: '', nivel: '', facultad: '', analisis: '' });
    $('#tb-pad').value = ''; $('#tb-nivel').value = ''; $('#tb-facultad').value = ''; $('#tb-analisis').value = '';
    pintar();
  });
  pintar();
}

/* ------------------------------------------------------------------ */
/* HU-74 Reporte por programa                                          */
/* ------------------------------------------------------------------ */
export async function programa(cont, { query = {} } = {}) {
  const [facultades, programas, estados] = await Promise.all([repo.listar('facultades'), repo.listar('programas'), repo.listar('estados')]);
  const nEstado = (c) => estados.find((e) => e.codigo === c)?.nombre || c || '—';
  const fac = query.facultad || ''; const prog = query.programa || '';
  cont.innerHTML = `${ui.migas([...migasBase, { texto: 'Reporte por programa' }])}
    ${ui.encabezadoCampo({ icono: 'birrete', rotulo: 'Reporte', titulo: 'Reporte de PAD por programa', subtitulo: 'Seleccione la facultad y el programa académico.',
      chips: [ui.marca('DOCUMENTADO', 'E2 RF-CMA-TAB-009 y 010 (p. 17)')], acciones: `<button class="btn btn--suave" id="pr-pdf" ${prog ? '' : 'disabled'}>${icono('descargar', 16)}Descargar PDF</button>` })}
    <div class="tarjeta filtros-tablero no-imprimir">
      <label>Facultad<select class="control" id="pr-fac"><option value="">Seleccione…</option>${facultades.map((x) => `<option value="${esc(x.id)}" ${x.id === fac ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
      <label>Programa académico<select class="control" id="pr-prog" ${fac ? '' : 'disabled'}><option value="">Seleccione…</option>${programas.filter((p) => p.facultad === fac).map((x) => `<option value="${esc(x.id)}" ${x.id === prog ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
    </div>
    <div id="pr-cuerpo" class="zona-impresion"></div>`;
  const $ = (s) => cont.querySelector(s);
  $('#pr-fac').addEventListener('change', (e) => { location.hash = `#/analitica/programa?facultad=${encodeURIComponent(e.target.value)}`; });
  $('#pr-prog').addEventListener('change', (e) => { location.hash = `#/analitica/programa?facultad=${encodeURIComponent(fac)}&programa=${encodeURIComponent(e.target.value)}`; });
  if (!prog) { $('#pr-cuerpo').innerHTML = `<div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('birrete', 36)}</div><h2>Seleccione un programa</h2><p>El análisis se presenta para los PAD del programa elegido.</p></div></div>`; return; }
  const p = programas.find((x) => x.id === prog);
  const r = await an.reportePrograma(prog);
  const i = r.indicadores;
  $('#pr-cuerpo').innerHTML = `
    <h2 class="solo-imprimir">Reporte de PAD por programa · ${esc(p?.nombre)}</h2>
    <div class="rejilla rejilla--5 indicadores-tablero">
      ${stat('Total de PAD', i.total, '', 'p-total')}${stat('PAD con CADI 1.9', i.con19, '', 'p-c19')}${stat('PAD con CADI 1.0', i.con10, '', 'p-c10')}
      ${stat('PAD con semilla', i.semilla, '', 'p-semilla')}${stat('Versión 2.0', i.v20, '', 'p-v20')}</div>
    <div class="rejilla rejilla--3" style="margin:var(--e-4) 0">
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('diana', 20)}Cobertura académica</h3>
        ${barras([{ etiqueta: 'Cobertura CADI', valor: i.cobertura }, { etiqueta: 'Con ID Moodle', valor: i.coberturaMoodle }], { max: 100, formato: (x) => `${x.valor} %` })}</section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('capas', 20)}Comparación de versiones</h3>
        ${barras([{ etiqueta: 'CADI 1.0', valor: i.con10 }, { etiqueta: 'CADI 1.9', valor: i.con19 }, { etiqueta: 'Versión 2.0', valor: i.v20 }].map((x) => ({ ...x, n: x.valor })), { max: i.total || 1 })}</section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('alerta', 20)}Hallazgos del programa</h3>
        ${r.hallazgos.length ? `<ul class="lista-hallazgos">${r.hallazgos.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : '<p class="texto-3">Sin hallazgos.</p>'}</section>
    </div>
    <div class="rejilla rejilla--2" style="margin-bottom:var(--e-4)">
      <section class="tarjeta"><h3 class="tarjeta__titulo">Estados CADI 1.9</h3>${r.estados19.total ? barras(r.estados19.filas.filter((x) => x.n).map((x) => ({ etiqueta: nEstado(x.estado), valor: x.n, n: x.n })), { max: r.estados19.total }) : '<p class="texto-3">Sin CADI 1.9.</p>'}</section>
      <section class="tarjeta"><h3 class="tarjeta__titulo">Estados versión 2.0</h3>${r.estados20.total ? barras(r.estados20.filas.filter((x) => x.n).map((x) => ({ etiqueta: nEstado(x.estado), valor: x.n, n: x.n })), { max: r.estados20.total }) : '<p class="texto-3">Sin PAD versión 2.0.</p>'}</section>
    </div>
    <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('tabla', 20)}PAD del programa</h3>
      <div class="fila no-imprimir" style="gap:12px;flex-wrap:wrap;margin-bottom:10px">
        <div class="buscador" style="width:260px">${icono('buscar', 16)}<input type="search" id="pr-buscar" placeholder="Buscar por código o nombre"></div>
        <label class="fila" style="gap:6px;font-size:13px">Registros por página<select class="control" id="pr-tam" style="width:auto;min-height:34px;height:34px"><option>5</option><option selected>10</option><option>25</option></select></label></div>
      <div class="tabla-contenedor"><table class="tabla tabla--compacta" id="pr-tabla"><thead><tr><th>Código</th><th>Nombre</th><th>Semestre</th><th>Créditos</th><th>Semilla</th><th>CADI 1.0</th><th>CADI 1.9</th><th>Versión 2.0</th><th>Estado CADI 1.9</th><th>Estado 2.0</th></tr></thead><tbody></tbody></table></div>
      <div class="paginacion no-imprimir" id="pr-pag"></div></section>`;
  let pagina = 1; let tam = 10; let texto = '';
  const pintarTabla = (todo = false) => {
    const filas = r.filas.filter((x) => !texto || `${x.codigo} ${x.pad}`.toLowerCase().includes(texto));
    const paginas = Math.max(1, Math.ceil(filas.length / tam)); pagina = Math.min(pagina, paginas);
    const vis = todo ? filas : filas.slice((pagina - 1) * tam, pagina * tam);
    $('#pr-tabla tbody').innerHTML = vis.length ? vis.map((x) => `<tr><td class="mono">${esc(x.codigo)}</td><td>${esc(x.pad)}</td><td>${esc(x.ubicacion)}</td><td>${esc(x.creditos)}</td><td>${x.semilla ? 'Sí' : 'No'}</td><td>${x.c10 ? 'Sí' : 'No'}</td><td>${x.c19 ? 'Sí' : 'No'}</td><td>${x.v20 ? 'Sí' : 'No'}</td><td>${esc(x.c19 ? nEstado(x.c19.estadoCadi) : '—')}</td><td>${esc(x.v20 ? nEstado(x.v20.estado) : '—')}</td></tr>`).join('')
      : '<tr><td colspan="10" class="tabla__vacia">Sin PAD que coincidan.</td></tr>';
    $('#pr-pag').innerHTML = `<span>${filas.length} PAD · página ${pagina} de ${paginas}</span>
      <button class="btn btn--suave btn--sm" data-pag="-1" ${pagina <= 1 ? 'disabled' : ''}>Anterior</button><button class="btn btn--suave btn--sm" data-pag="1" ${pagina >= paginas ? 'disabled' : ''}>Siguiente</button>`;
    $('#pr-pag').querySelectorAll('[data-pag]').forEach((b) => b.addEventListener('click', () => { pagina += Number(b.dataset.pag); pintarTabla(); }));
  };
  $('#pr-buscar').addEventListener('input', (e) => { texto = e.target.value.trim().toLowerCase(); pagina = 1; pintarTabla(); });
  $('#pr-tam').addEventListener('change', (e) => { tam = Number(e.target.value); pagina = 1; pintarTabla(); });
  $('#pr-pdf').addEventListener('click', () => {
    // Regla 7: el PDF corresponde a los filtros (búsqueda) e incluye todas las filas filtradas.
    pintarTabla(true);
    document.body.classList.add('imprimiendo-reporte');
    const fin = () => { document.body.classList.remove('imprimiendo-reporte'); pintarTabla(); window.removeEventListener('afterprint', fin); };
    window.addEventListener('afterprint', fin);
    window.print();
    setTimeout(() => { if (document.body.classList.contains('imprimiendo-reporte')) fin(); }, 1500);
  });
  pintarTabla();
}
