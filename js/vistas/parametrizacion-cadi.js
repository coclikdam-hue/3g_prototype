/**
 * Parametrización CADI (HU-08 a HU-11) — CADI_CMA30 fase A.
 * Perfil: Administrador CADI. Funcionalidad que proviene de CMA 2.0 (en CMA 1.9 no existe parametrización).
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

const GRUPO = 'AdministradorCADI';
const TAREAS_A = [
  { id: 'T_A01', nombre: 'Seleccionar modalidad del CADI' },
  { id: 'T_A02', nombre: 'Consultar PAD en el Sistema Académico' },
  { id: 'G_A01', nombre: '¿PAD registrado en Académico?' },
  { id: 'T_A03', nombre: 'Seleccionar PAD semilla' },
  { id: 'T_A04', nombre: 'Asociar programas y pensum' },
  { id: 'T_A05', nombre: 'Validar coincidencia (3 criterios)' },
  { id: 'G_A02', nombre: '¿Coinciden los tres criterios?' },
  { id: 'T_A06', nombre: 'Crear parametrización independiente' },
  { id: 'T_A07', nombre: 'Parametrizar el PAD en el CMA' },
  { id: 'T_A08', nombre: 'Guardar parametrización' },
];
const PASOS = [{ id: 'modalidad', texto: 'Modalidad y consulta' }, { id: 'asociacion', texto: 'Semilla y asociaciones' }, { id: 'resumen', texto: 'Resumen y guardar' }];
const MODALIDAD = { PREGRADO: 'Pregrado', POSGRADO: 'Posgrado' };

let asis = null; // estado del asistente (variables del proceso)
const nuevoAsistente = () => ({ paso: 'modalidad', modalidad: null, resultados: null, fechaExtracto: null, semilla: null, origenDatos: null, candidatos: [], asociaciones: [], independientes: [], idioma: 'ES', hechas: [] });
const marcarHecha = (...ids) => ids.forEach((i) => { if (!asis.hechas.includes(i)) asis.hechas.push(i); });

const sinPermiso = (cont) => {
  cont.innerHTML = `${ui.migas([{ texto: 'Administración', ruta: '#/administracion' }, { texto: 'Parametrización CADI' }])}
    <div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('candado', 36)}</div><h2>Parametrización CADI</h2>
    <p>Esta pantalla solo está disponible para el perfil <b>Administrador CADI</b> (HU-08 CA1). Cambie de perfil desde la tarjeta del usuario.</p></div></div>`;
};

/* ======================= Listado ======================= */
export async function listado(cont, { nueva } = {}) {
  if (!tieneGrupo(GRUPO)) return sinPermiso(cont);
  const [pars, programas] = await Promise.all([repo.listar('parametrizaciones', { tipoCampo: 'CADI' }), repo.listar('programas')]);
  const prog = (id) => programas.find((p) => p.id === id)?.nombre || id || '—';
  cont.innerHTML = `
    ${ui.migas([{ texto: 'Administración', ruta: '#/administracion' }, { texto: 'Parametrización CADI' }])}
    ${ui.encabezadoCampo({ icono: 'engranaje', rotulo: 'Campo de Aprendizaje (CADI) · Fase A', titulo: 'Parametrización CADI',
      subtitulo: 'Parametrizaciones a partir de un PAD semilla del Sistema Académico',
      chips: [ui.chipDato('Origen', 'CMA 2.0 (E2 RF-CMA-PAR-001 a 005)'), ui.chipDato('Parametrizaciones', pars.length), ui.marca('DOCUMENTADO', 'En CMA 1.9 no existe parametrización; proviene de CMA 2.0')],
      acciones: `<a class="btn btn--primario" href="#/administracion/parametrizacion-cadi/nueva" data-grupos="${GRUPO}">${icono('mas', 18)}Nueva parametrización</a>` })}
    <div class="tarjeta"><div id="tabla-par"></div></div>`;
  ui.montarTabla(cont.querySelector('#tabla-par'), {
    busqueda: { campos: ['codigo', 'nombre'], placeholder: 'Buscar por código o nombre…' },
    filtros: [{ id: 'modalidad', etiqueta: 'Modalidad', opciones: [{ valor: 'PREGRADO', texto: 'Pregrado' }, { valor: 'POSGRADO', texto: 'Posgrado' }] },
      { id: 'origenDatos', etiqueta: 'Fuente', opciones: [{ valor: 'ACADEMICO', texto: 'Académico' }, { valor: 'CMA', texto: 'CMA' }] }],
    columnas: [
      { id: 'codigo', titulo: 'Código', ordenable: true },
      { id: 'nombre', titulo: 'PAD semilla', ordenable: true, render: (f) => `<b>${esc(f.nombre)}</b>${f.independienteDe ? `<div class="texto-3" style="font-size:12px">Independiente de ${esc(f.independienteDe)}</div>` : ''}` },
      { id: 'programa', titulo: 'Programa', render: (f) => esc(prog(f.semilla.programa)) },
      { id: 'modalidad', titulo: 'Modalidad', ordenable: true, render: (f) => esc(MODALIDAD[f.modalidad]) },
      { id: 'origenDatos', titulo: 'Fuente', render: (f) => (f.origenDatos === 'ACADEMICO' ? ui.chip('Académico', 'verde', 'base')
        : `${ui.chip('CMA', 'azul')}${f.pendienteRegistroAcademico ? `<div style="margin-top:4px">${ui.chip('Pendiente de registro en Académico', 'ambar', 'alerta')}</div>` : ''}`) },
      { id: 'asociaciones', titulo: 'Asociaciones', render: (f) => (f.asociaciones.length ? f.asociaciones.map((a) => `<span class="chip-dato" style="margin:2px">${esc(a)}</span>`).join('') : '<span class="texto-3">—</span>') },
      { id: 'idioma', titulo: 'Idioma', render: (f) => `${esc(f.idioma === 'EN' ? 'Inglés' : 'Español')} ${ui.marca('REQUIERE_VALIDACION', 'F-Q-15: dónde y quién define el idioma del CADI')}` },
      { id: 'fechaActualizacion', titulo: 'Fecha y usuario', ordenable: true, render: (f) => `${fmtFecha(f.fechaActualizacion)}<div class="texto-3" style="font-size:12px">${esc(persona(f.usuarioActualizacion)?.nombreCompleto || f.usuarioActualizacion)}</div>` },
      { id: 'acc', titulo: 'Acciones', render: (f) => (f.pendienteRegistroAcademico ? `<button class="btn btn--suave btn--sm" data-sincronizar="${esc(f.id)}" data-grupos="${GRUPO}">${icono('sincronizar', 15)}Sincronizar con Académico</button>` : '') },
    ],
    filas: pars.map((p) => ({ ...p, codigo: p.semilla.codigo, nombre: p.semilla.nombre })),
    claseFila: (f) => (f.id === nueva ? 'fila-nueva' : ''),
    vacio: 'No hay parametrizaciones',
    alPintar: (tb) => {
      tb.querySelectorAll('[data-sincronizar]').forEach((b) => b.addEventListener('click', () => sincronizar(b.dataset.sincronizar, b, cont)));
    },
  });
}

/** HU-10 CA4: busca en el extracto un PAD con el mismo código; si existe, llena idOrigen (RF-CMA-PAR-005). */
async function sincronizar(id, boton, cont) {
  const par = await repo.obtener('parametrizaciones', id);
  boton.disabled = true; boton.innerHTML = '<span class="spinner" style="width:14px;height:14px"></span> Consultando…';
  try {
    const r = await consultarPadAcademico({ modalidad: par.modalidad, texto: par.semilla.codigo });
    const pad = r.datos.find((p) => p.codigo === par.semilla.codigo);
    if (!pad) { ui.toast(`El código ${par.semilla.codigo} todavía no está registrado en Académico.`, 'aviso'); listado(cont); return; }
    await repo.guardar('parametrizaciones', { ...par, padSemilla: pad.idOrigen, origenDatos: 'ACADEMICO', pendienteRegistroAcademico: false,
      semilla: { ...par.semilla, planEstudios: pad.planEstudios }, sincronizadoEn: r.fechaExtracto });
    ui.toast(`Sincronizado con Académico (${pad.idOrigen}). Ya puede asociar otros programas y pensum.`);
    listado(cont, { nueva: id });
  } catch (e) { ui.toast(e.message, 'error', 6000); listado(cont); }
}

/* ======================= Asistente ======================= */
export async function asistente(cont) {
  if (!tieneGrupo(GRUPO)) return sinPermiso(cont);
  asis = nuevoAsistente();
  pintar(cont);
}

async function pintar(cont) {
  const actuales = { modalidad: asis.manual ? ['T_A07'] : asis.modalidad ? ['T_A02'] : ['T_A01'], asociacion: ['T_A04', 'T_A05'], resumen: ['T_A08'] }[asis.paso];
  cont.innerHTML = `
    ${ui.migas([{ texto: 'Administración', ruta: '#/administracion' }, { texto: 'Parametrización CADI', ruta: '#/administracion/parametrizacion-cadi' }, { texto: 'Nueva' }])}
    ${ui.encabezadoCampo({ icono: 'engranaje', rotulo: 'Campo de Aprendizaje (CADI) · Fase A', titulo: 'Nueva parametrización CADI',
      chips: [asis.modalidad ? ui.chipDato('Modalidad', MODALIDAD[asis.modalidad]) : ui.chipDato('Modalidad', 'sin seleccionar'), asis.semilla ? ui.chipDato('PAD semilla', asis.semilla.codigo) : ''] })}
    ${ui.pasos(PASOS, asis.paso, PASOS.slice(0, PASOS.findIndex((p) => p.id === asis.paso)).map((p) => p.id))}
    <div class="con-lateral"><div id="paso" class="pila"></div>
    ${ui.flujoLateral({ titulo: 'Flujo CADI · fase A', proceso: 'CADI_CMA30 · carril Administrador CADI', tareas: TAREAS_A, actual: actuales, hechas: asis.hechas })}</div>`;
  const zona = cont.querySelector('#paso');
  if (asis.paso === 'modalidad') return asis.manual ? pasoManual(zona, cont) : pasoModalidad(zona, cont);
  if (asis.paso === 'asociacion') return pasoAsociacion(zona, cont);
  return pasoResumen(zona, cont);
}

/* ---- HU-08: modalidad y consulta ---- */
async function pasoModalidad(zona, cont) {
  const programas = await repo.listar('programas');
  zona.innerHTML = `
    <section class="tarjeta">
      <h3 class="tarjeta__titulo">${icono('birrete')}Modalidad del CADI <span class="mono texto-3" style="font-size:12px">T_A01</span></h3>
      <p class="tarjeta__sub">Seleccione la modalidad antes de consultar. La parametrización de CADI contempla Pregrado y Posgrados (E2 regla 1).</p>
      <div class="rejilla rejilla--2">
        ${ui.opcion({ nombre: 'modalidad', valor: 'PREGRADO', titulo: 'Pregrado', texto: 'CADI de programas de pregrado', ic: 'birrete', marcada: asis.modalidad === 'PREGRADO' })}
        ${ui.opcion({ nombre: 'modalidad', valor: 'POSGRADO', titulo: 'Posgrado', texto: 'CADI de programas de posgrado', ic: 'insignia', marcada: asis.modalidad === 'POSGRADO' })}
      </div>
      <div class="fila" style="margin-top:16px"><button class="btn btn--primario" id="consultar" ${asis.modalidad ? '' : 'disabled title="Seleccione primero la modalidad"'}>${icono('buscar', 18)}Consultar PAD en el Sistema Académico</button>
      <span class="texto-3" style="font-size:12.5px">T_A02 · cma.academico.consultar-pad</span></div>
    </section>
    <section class="tarjeta" id="resultados" ${asis.resultados || asis.consultando ? '' : 'hidden'}></section>`;
  zona.querySelectorAll('input[name="modalidad"]').forEach((r) => r.addEventListener('change', () => {
    asis.modalidad = r.value; asis.resultados = null; marcarHecha('T_A01'); pintar(cont);
  }));
  zona.querySelector('#consultar').addEventListener('click', async () => {
    const res = zona.querySelector('#resultados');
    res.hidden = false; res.innerHTML = ui.spinner('Consultando el Sistema Académico…');
    try {
      const r = await consultarPadAcademico({ modalidad: asis.modalidad });
      asis.resultados = r.datos; asis.fechaExtracto = r.fechaExtracto; marcarHecha('T_A02');
      pintar(cont);
    } catch (e) { res.innerHTML = ui.aviso(`${esc(e.message)} Intente de nuevo o desactive el error forzado en la consola de depuración.`, 'rojo', 'alerta'); }
  });
  if (!asis.resultados) return;
  const res = zona.querySelector('#resultados');
  const progs = programas.filter((p) => p.nivel === asis.modalidad);
  res.innerHTML = `<div class="fila fila--entre" style="margin-bottom:10px"><h3 class="tarjeta__titulo" style="margin:0">${icono('documento')}PAD disponibles en Académico (${asis.resultados.length})</h3>${ui.datoSimulado('Academusoft', asis.fechaExtracto)}</div>
    <div id="tabla-ac"></div>
    <div class="aviso aviso--ambar" style="margin-top:14px">${icono('info', 18)}<div style="flex:1"><b>¿No encuentra el PAD?</b> Si todavía no existe en el Sistema Académico, puede parametrizarlo directamente en el CMA (G_A01 → No, E2 regla 5).</div>
      <button class="btn btn--borde btn--sm" id="manual">Parametrizar PAD no registrado en Académico</button></div>`;
  ui.montarTabla(res.querySelector('#tabla-ac'), {
    busqueda: { campos: ['codigo', 'nombre'], placeholder: 'Buscar por código o nombre…' },
    filtros: [{ id: 'programa', etiqueta: 'Programa', opciones: progs.map((p) => ({ valor: p.id, texto: p.nombre })) }],
    columnas: [{ id: 'codigo', titulo: 'Código', ordenable: true }, { id: 'nombre', titulo: 'Nombre', ordenable: true, render: (f) => `<b>${esc(f.nombre)}</b>` },
      { id: 'nombrePrograma', titulo: 'Programa', ordenable: true }, { id: 'ubicacionSemestral', titulo: 'Ubicación semestral', ordenable: true },
      { id: 'creditos', titulo: 'Créditos', ordenable: true },
      { id: 'sel', titulo: '', render: (f) => `<button class="btn btn--primario btn--sm" data-semilla="${esc(f.idOrigen)}">Seleccionar como semilla</button>` }],
    filas: asis.resultados,
    vacio: 'No hay PAD de esta modalidad en el extracto',
    alPintar: (tb) => tb.querySelectorAll('[data-semilla]').forEach((b) => b.addEventListener('click', () => seleccionarSemilla(b.dataset.semilla, cont))),
  });
  res.querySelector('#manual').addEventListener('click', () => { asis.manual = true; marcarHecha('G_A01'); pintar(cont); });
}

/* ---- HU-09: semilla y asociaciones ---- */
async function seleccionarSemilla(idOrigen, cont) {
  const p = asis.resultados.find((x) => x.idOrigen === idOrigen);
  asis.semilla = { idOrigen: p.idOrigen, codigo: p.codigo, nombre: p.nombre, programa: p.programa, planEstudios: p.planEstudios, ubicacionSemestral: p.ubicacionSemestral, creditos: p.creditos, prerrequisitos: p.prerrequisitos || [] };
  asis.origenDatos = 'ACADEMICO';
  const [pensum, programas] = await Promise.all([repo.listar('pensum'), repo.listar('programas')]);
  const nivel = (id) => programas.find((g) => g.id === id)?.nivel;
  asis.candidatos = validarCoincidencia(asis.semilla, pensum.filter((c) => (c.tipoCampo || 'CADI') === 'CADI' && nivel(c.programa) === asis.modalidad));
  asis.asociaciones = asis.candidatos.filter((c) => c.coincide && c.candidato.programa === p.programa).map((c) => c.candidato.idOrigen);
  asis.independientes = [];
  marcarHecha('G_A01', 'T_A03', 'T_A05');
  asis.paso = 'asociacion';
  pintar(cont);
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
      <p class="tarjeta__sub">Solo se asocian los candidatos que coinciden a la vez en código, ubicación semestral y créditos (E2 regla 3). Si alguno difiere, se crea una parametrización independiente (regla 4).</p>
      <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Programa</th><th>Pensum</th><th>Código</th><th>Criterios</th><th>Acción</th></tr></thead><tbody>
      ${asis.candidatos.map((c) => {
        const id = c.candidato.idOrigen;
        const asociado = asis.asociaciones.includes(id); const indep = asis.independientes.includes(id);
        return `<tr><td><b>${esc(prog(c.candidato.programa))}</b><div class="texto-3" style="font-size:12px">${esc(c.candidato.nota || '')}</div></td>
          <td>${esc(c.candidato.planEstudios || '')}<div class="mono texto-3">${esc(id)}</div></td><td class="mono">${esc(c.candidato.codigoMateria)}</td>
          <td><div class="fila" style="gap:4px">${crit(c.criterios.codigo, 'Código')}${crit(c.criterios.ubicacionSemestral, `Semestre ${c.candidato.ubicacionSemestral}`)}${crit(c.criterios.creditos, `${c.candidato.creditos} créditos`)}</div></td>
          <td>${c.coincide
            ? (asociado ? ui.chip('Asociado', 'verde', 'check') : `<button class="btn btn--primario btn--sm" data-asociar="${esc(id)}">Asociar</button>`)
            : (indep ? ui.chip('Parametrización independiente', 'azul', 'check') : `<button class="btn btn--borde btn--sm" data-independiente="${esc(id)}">Crear parametrización independiente</button>`)}</td></tr>`;
      }).join('') || '<tr><td colspan="5" class="tabla__vacia">No hay candidatos en el extracto</td></tr>'}
      </tbody></table></div>
      <h4 style="margin:18px 0 8px">Asociaciones (${asis.asociaciones.length})</h4>
      <div class="fila" style="gap:6px">${asis.asociaciones.map((a) => `<span class="multiple__chip">${esc(a)}<button type="button" data-quitar="${esc(a)}" aria-label="Quitar ${esc(a)}">${icono('cerrar', 12)}</button></span>`).join('') || '<span class="texto-3">Sin asociaciones</span>'}</div>
      ${asis.independientes.length ? `<h4 style="margin:18px 0 8px">Parametrizaciones independientes que se crearán (${asis.independientes.length}) <span class="mono texto-3" style="font-size:12px">T_A06</span></h4>
        <div class="fila" style="gap:6px">${asis.independientes.map((a) => `<span class="multiple__chip">${esc(a)}<button type="button" data-quitar-ind="${esc(a)}" aria-label="Quitar ${esc(a)}">${icono('cerrar', 12)}</button></span>`).join('')}</div>` : ''}
    </section>
    <div class="fila" style="justify-content:space-between"><button class="btn btn--suave" id="atras">Volver a la consulta</button><button class="btn btn--primario" id="seguir">${icono('flecha', 18)}Continuar al resumen</button></div>`;
  zona.querySelectorAll('[data-asociar]').forEach((b) => b.addEventListener('click', () => { asis.asociaciones.push(b.dataset.asociar); marcarHecha('T_A04', 'G_A02'); pintar(cont); }));
  zona.querySelectorAll('[data-independiente]').forEach((b) => b.addEventListener('click', () => { asis.independientes.push(b.dataset.independiente); marcarHecha('G_A02', 'T_A06'); pintar(cont); }));
  zona.querySelectorAll('[data-quitar]').forEach((b) => b.addEventListener('click', () => { asis.asociaciones = asis.asociaciones.filter((x) => x !== b.dataset.quitar); pintar(cont); }));
  zona.querySelectorAll('[data-quitar-ind]').forEach((b) => b.addEventListener('click', () => { asis.independientes = asis.independientes.filter((x) => x !== b.dataset.quitarInd); pintar(cont); }));
  zona.querySelector('#atras').addEventListener('click', () => { asis.paso = 'modalidad'; pintar(cont); });
  zona.querySelector('#seguir').addEventListener('click', () => { marcarHecha('T_A04', 'G_A02'); asis.paso = 'resumen'; pintar(cont); });
}

/* ---- HU-10: PAD no registrado en Académico ---- */
async function pasoManual(zona, cont) {
  const programas = (await repo.listar('programas')).filter((p) => p.nivel === asis.modalidad);
  zona.innerHTML = `<section class="tarjeta">
    <h3 class="tarjeta__titulo">${icono('lapiz')}Parametrizar PAD no registrado en Académico <span class="mono texto-3" style="font-size:12px">T_A07</span></h3>
    <p class="tarjeta__sub">Los PAD no registrados en Académico pueden parametrizarse directamente en el CMA (E2 regla 5). Se guardan con fuente «CMA», sin ID de origen, y luego pueden sincronizarse (regla 6).</p>
    <form id="f-manual" class="rejilla rejilla--2" novalidate>
      <div class="campo"><label class="obligatorio">Código</label><input class="control" name="codigo" data-obligatorio placeholder="Ej.: PAD-CADI-0031"></div>
      <div class="campo"><label class="obligatorio">Nombre</label><input class="control" name="nombre" data-obligatorio></div>
      <div class="campo"><label class="obligatorio">Programa</label><select class="control" name="programa" data-obligatorio><option value="">Seleccione…</option>${programas.map((p) => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join('')}</select></div>
      <div class="rejilla rejilla--2"><div class="campo"><label class="obligatorio">${icono('calendario', 18)}Ubicación semestral</label>${ui.numero('ubicacionSemestral', 1, { min: 1, max: 12 })}</div>
        <div class="campo"><label class="obligatorio">${icono('base', 18)}Créditos</label>${ui.numero('creditos', 2, { min: 1, max: 12 })}</div></div>
      <div class="fila" style="grid-column:1/-1;justify-content:space-between"><button type="button" class="btn btn--suave" id="cancelar">Volver a la consulta</button><button class="btn btn--primario">${icono('flecha', 18)}Continuar al resumen</button></div>
    </form></section>`;
  ui.montarNumeros(zona);
  zona.querySelector('#cancelar').addEventListener('click', () => { asis.manual = false; pintar(cont); });
  zona.querySelector('#f-manual').addEventListener('submit', (e) => {
    e.preventDefault();
    if (ui.validarFormulario(e.target).length) return;
    const d = Object.fromEntries(new FormData(e.target));
    asis.semilla = { idOrigen: null, codigo: d.codigo.trim(), nombre: d.nombre.trim(), programa: d.programa, planEstudios: null, ubicacionSemestral: Number(d.ubicacionSemestral), creditos: Number(d.creditos), prerrequisitos: [] };
    asis.origenDatos = 'CMA'; asis.asociaciones = []; asis.independientes = [];
    marcarHecha('G_A01', 'T_A07');
    asis.paso = 'resumen'; pintar(cont);
  });
}

/* ---- HU-11: resumen y guardar ---- */
async function pasoResumen(zona, cont) {
  const [programas, idiomas] = await Promise.all([repo.listar('programas'), repo.listar('idiomas')]);
  const prog = (id) => programas.find((p) => p.id === id)?.nombre || id;
  const s = asis.semilla;
  zona.innerHTML = `<section class="tarjeta">
    <h3 class="tarjeta__titulo">${icono('checkCirculo')}Resumen de la parametrización <span class="mono texto-3" style="font-size:12px">G_A03 · T_A08</span></h3>
    <p class="tarjeta__sub">Revise los datos antes de confirmar. La reutilización de la parametrización está condicionada a los criterios académicos (E2 regla 7).</p>
    <dl class="resumen">
      <div><dt>Modalidad</dt><dd>${esc(MODALIDAD[asis.modalidad])}</dd></div>
      <div><dt>PAD semilla</dt><dd>${esc(s.codigo)} · ${esc(s.nombre)}</dd></div>
      <div><dt>Programa</dt><dd>${esc(prog(s.programa))}</dd></div>
      <div><dt>Ubicación semestral / créditos</dt><dd>${esc(s.ubicacionSemestral)} / ${esc(s.creditos)}</dd></div>
      <div><dt>Fuente</dt><dd>${asis.origenDatos === 'ACADEMICO' ? ui.chip('Académico', 'verde', 'base') : `${ui.chip('CMA', 'azul')} ${ui.chip('Pendiente de registro en Académico', 'ambar', 'alerta')}`}</dd></div>
      <div><dt>Programas y pensum asociados</dt><dd>${asis.asociaciones.map(esc).join(', ') || '—'}</dd></div>
      ${asis.independientes.length ? `<div><dt>Parametrizaciones independientes</dt><dd>${asis.independientes.map(esc).join(', ')}</dd></div>` : ''}
    </dl>
    <div class="campo" style="max-width:320px;margin-top:16px"><label class="obligatorio">${icono('info', 18)}Idioma del PAD ${ui.marca('REQUIERE_VALIDACION', 'RF-CADIP-010 supone un PAD parametrizado en inglés sin indicar dónde se define (F-Q-15)')}</label>
      <select class="control" id="idioma">${idiomas.map((i) => `<option value="${esc(i.id)}" ${i.id === asis.idioma ? 'selected' : ''}>${esc(i.nombre)}</option>`).join('')}</select></div>
  </section>
  <div class="fila" style="justify-content:space-between"><button class="btn btn--suave" id="atras">Atrás</button><button class="btn btn--primario" id="guardar" data-grupos="${GRUPO}">${icono('guardar', 18)}Guardar parametrización</button></div>`;
  zona.querySelector('#idioma').addEventListener('change', (e) => { asis.idioma = e.target.value; });
  zona.querySelector('#atras').addEventListener('click', () => { asis.paso = asis.origenDatos === 'CMA' ? 'modalidad' : 'asociacion'; pintar(cont); });
  zona.querySelector('#guardar').addEventListener('click', async () => {
    const base = { tipoCampo: 'CADI', modalidad: asis.modalidad, idioma: asis.idioma, valorPrueba: true };
    const guardada = await repo.guardar('parametrizaciones', {
      ...base, padSemilla: s.idOrigen, semilla: s, asociaciones: asis.asociaciones, origenDatos: asis.origenDatos,
      independienteDe: null, pendienteRegistroAcademico: asis.origenDatos === 'CMA',
    });
    const pensum = await repo.listar('pensum');
    for (const idp of asis.independientes) {
      const c = pensum.find((x) => x.idOrigen === idp);
      await repo.guardar('parametrizaciones', {
        ...base, padSemilla: null, origenDatos: 'ACADEMICO', pendienteRegistroAcademico: false, independienteDe: guardada.id, asociaciones: [idp],
        semilla: { idOrigen: null, codigo: c.codigoMateria, nombre: s.nombre, programa: c.programa, planEstudios: c.planEstudios, ubicacionSemestral: c.ubicacionSemestral, creditos: c.creditos, prerrequisitos: [] },
      });
    }
    ui.toast(`Parametrización guardada${asis.independientes.length ? ` y ${asis.independientes.length} independiente(s)` : ''} (T_A08).`);
    asis = null;
    navegar(`#/administracion/parametrizacion-cadi?nueva=${guardada.id}`);
  });
}
