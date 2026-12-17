/**
 * HU-60 y HU-61. Parametrizar el CAC desde un PAD semilla, definir su idioma, registrar sus datos y
 * asignar el Líder del CAC. También es la «Administración del CAC» (listado) del perfil Administrador CAC.
 * BPMN CAC_CMA30 fase A: SE_CAC, T_A01 (cma.academico.consultar-pad), T_A02, G_A01, T_A03,
 * T_A04 (cma.parametrizacion.validar-criterios-cac), G_A02, T_A05, T_A06, T_A07 (cma.parametrizacion.guardar-cac).
 * Fuentes: E2 RF-CMA-PAR-009 y 010 (p. 5–6); RF-CAC-ADM-001 a 006 (p. 11); RF-CAC-IDI-001 (p. 47–48); RF-CAC-001 (p. 48).
 */
import * as repo from '../datos/repositorio.js';
import { tieneGrupo } from '../nucleo/permisos.js';
import { perfilActivo, persona } from '../nucleo/sesion.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { consultarPadAcademico } from '../servicios/academico.js';
import { validarCriteriosCac, guardarParametrizacionCac } from '../servicios/parametrizacion.js';
import { registrarPad } from '../servicios/pad.js';
import { notificar } from '../servicios/notificacion.js';
import * as cac from '../servicios/cac.js';

export const GRUPO = 'AdministradorCAC';
const RUTA = '#/planeacion/cac';
const TAREAS = [
  { id: 'T_A01', nombre: 'Consultar y filtrar PAD en el Sistema Académico' },
  { id: 'T_A02', nombre: 'Seleccionar PAD semilla' },
  { id: 'T_A03', nombre: 'Realizar asociaciones académicas del CAC' },
  { id: 'T_A04', nombre: 'Validar criterios y condiciones académicas' },
  { id: 'G_A02', nombre: '¿Cumple los criterios académicos?' },
  { id: 'T_A05', nombre: 'Seleccionar idioma del CAC' },
  { id: 'T_A06', nombre: 'Registrar datos del CAC y asignar Líder' },
  { id: 'T_A07', nombre: 'Guardar parametrización y asociaciones' },
];
const PASOS = [
  { id: 'semilla', texto: 'PAD semilla' }, { id: 'asociaciones', texto: 'Asociaciones académicas' },
  { id: 'datos', texto: 'Idioma, datos y líder' }, { id: 'resumen', texto: 'Guardar' },
];

let asis = null;
const nuevo = () => ({ paso: 'semilla', resultados: null, fechaExtracto: null, semilla: null, asociaciones: [], validacion: null, idioma: 'ES',
  datos: { campo: '', codigo: '', facultad: '', unidadRegional: '', responsable: '' }, hechas: [] });
const hecha = (...ids) => ids.forEach((i) => { if (!asis.hechas.includes(i)) asis.hechas.push(i); });

const sinPermiso = (cont) => {
  cont.innerHTML = `${ui.migas([{ texto: 'Planeación' }, { texto: 'Administración del CAC' }])}
    <div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('candado', 36)}</div><h2>Administrador CAC</h2>
    <p>Esta opción solo está disponible para el perfil <b>Administrador CAC</b>, independiente del Administrador CAI (E2 RF-CAC-ADM-001; regla 4).</p></div></div>`;
};

/* ======================= Listado ======================= */
export async function listado(cont, { query = {} } = {}) {
  if (!tieneGrupo(GRUPO)) return sinPermiso(cont);
  const [pads, facultades, pls, sols] = await Promise.all([repo.listar('pads', { tipoCampo: 'CAC' }), repo.listar('facultades'), repo.listar('planeacionesCac'), repo.listar('solicitudesReconocimiento')]);
  const filas = pads.map((p) => {
    const pl = pls.find((x) => x.pad === p.id) || cac.planeacionVacia(p);
    return { ...p, nombreFacultad: facultades.find((f) => f.id === p.facultad)?.nombre || '—', nombreLider: persona(p.responsable)?.nombreCompleto || '—',
      av: cac.avance(pl, sols.filter((s) => s.pad === p.id)) };
  });
  cont.innerHTML = `${ui.migas([{ texto: 'Planeación' }, { texto: 'Administración del CAC' }])}
    ${ui.encabezadoCampo({ icono: 'hoja', rotulo: 'Campo de Aprendizaje Cultural (CAC) · Fase A', titulo: 'Administración del CAC',
      subtitulo: 'Parametrización desde un PAD semilla del Sistema Académico, idioma, datos del CAC y Líder del CAC',
      chips: [ui.chipDato('Origen', 'E2 RF-CAC-ADM-001 a 006'), ui.chipDato('CAC', filas.length), ui.marca('REQUIERE_VALIDACION', 'Inclusión del CAC en el MVP por validar (Q-7.1-01)')],
      acciones: `<a class="btn btn--primario" href="${RUTA}/nuevo" data-grupos="${GRUPO}">${icono('mas', 18)}Parametrizar CAC</a>` })}
    <div class="tarjeta"><div id="tabla-cac"></div></div>`;
  ui.montarTabla(cont.querySelector('#tabla-cac'), {
    busqueda: { campos: ['campo', 'codigo', 'nombreLider'], placeholder: 'Buscar por denominación, código o líder…' },
    filtros: [{ id: 'idioma', etiqueta: 'Idioma', opciones: [{ valor: 'ES', texto: 'Español' }, { valor: 'EN', texto: 'Inglés' }] }],
    columnas: [
      { id: 'estado', titulo: 'Estado', ordenable: true, render: (f) => ui.chipEstado(f.estado) },
      { id: 'campo', titulo: 'Denominación', ordenable: true, render: (f) => `<a href="#/campos/${esc(f.id)}"><b>${esc(f.campo)}</b></a>` },
      { id: 'codigo', titulo: 'Código', ordenable: true, render: (f) => `<span class="mono">${esc(f.codigo)}</span>` },
      { id: 'nombreFacultad', titulo: 'Área/Facultad', ordenable: true },
      { id: 'idioma', titulo: 'Idioma', render: (f) => (f.idioma === 'EN' ? 'Inglés' : 'Español') },
      { id: 'nombreLider', titulo: 'Líder del CAC', ordenable: true },
      { id: 'av', titulo: 'Avance', render: (f) => `<div style="min-width:120px"><small>${f.av.completas} de 4 etapas</small>${ui.barra(f.av.total)}</div>` },
      { id: 'acc', titulo: '', render: (f) => `<a class="btn btn--suave btn--sm" href="#/campos/${esc(f.id)}">${icono('flecha', 15)}Abrir</a>` },
    ],
    filas, claseFila: (f) => (f.id === query.nuevo ? 'fila-nueva' : ''), vacio: 'No hay CAC registrados.',
  });
}

/* ======================= Asistente ======================= */
export async function asistente(cont) {
  if (!tieneGrupo(GRUPO)) return sinPermiso(cont);
  asis = nuevo();
  await pintar(cont);
}

async function pintar(cont) {
  const i = PASOS.findIndex((p) => p.id === asis.paso);
  const actual = { semilla: asis.resultados ? ['T_A02'] : ['T_A01'], asociaciones: ['T_A03', 'T_A04'], datos: ['T_A05', 'T_A06'], resumen: ['T_A07'] }[asis.paso];
  cont.innerHTML = `${ui.migas([{ texto: 'Planeación' }, { texto: 'Administración del CAC', ruta: RUTA }, { texto: 'Parametrizar CAC' }])}
    ${ui.encabezadoCampo({ icono: 'hoja', rotulo: 'Campo de Aprendizaje Cultural (CAC) · Fase A', titulo: 'Parametrizar CAC',
      chips: [asis.semilla ? ui.chipDato('PAD semilla', asis.semilla.codigo) : ui.chipDato('PAD semilla', 'sin seleccionar'), ui.chipDato('Idioma', asis.idioma === 'EN' ? 'Inglés' : 'Español'),
        ui.marca('DOCUMENTADO', 'La parametrización inicia siempre con un PAD del Sistema Académico (E2 RF-CAC-ADM regla 2)')] })}
    ${ui.pasos(PASOS, asis.paso, PASOS.slice(0, Math.max(0, i)).map((p) => p.id))}
    <div class="con-lateral"><div id="paso" class="pila"></div>
    ${ui.flujoLateral({ titulo: 'Flujo CAC · fase A', proceso: 'CAC_CMA30 · carril Administrador CAC', tareas: TAREAS, actual, hechas: asis.hechas })}</div>`;
  const zona = cont.querySelector('#paso');
  await ({ semilla: pasoSemilla, asociaciones: pasoAsociaciones, datos: pasoDatos, resumen: pasoResumen })[asis.paso](zona, cont);
}

/* ---- T_A01 y T_A02 ---- */
async function pasoSemilla(zona, cont) {
  zona.innerHTML = `<section class="tarjeta">
      <h3 class="tarjeta__titulo">${icono('buscar')}Consultar PAD en el Sistema Académico <span class="mono texto-3" style="font-size:12px">T_A01 · cma.academico.consultar-pad</span></h3>
      <p class="tarjeta__sub">Consulte y filtre los PAD disponibles y seleccione el que servirá como semilla del CAC. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-ADM-002 y 003')}
        ${ui.marca('INFORMACION_FALTANTE', 'Qué PAD pueden ser semilla de un CAC no está documentado (F-Q-11): se listan PAD de prueba marcados como CAC')}</p>
      <button class="btn btn--primario" id="consultar">${icono('buscar', 18)}Consultar PAD</button>
    </section><section class="tarjeta" id="resultados" ${asis.resultados ? '' : 'hidden'}></section>`;
  zona.querySelector('#consultar').addEventListener('click', async () => {
    const res = zona.querySelector('#resultados');
    res.hidden = false; res.innerHTML = ui.spinner('Consultando el Sistema Académico…');
    try {
      const r = await consultarPadAcademico({ tipoCampo: 'CAC' });
      asis.resultados = r.datos; asis.fechaExtracto = r.fechaExtracto; hecha('T_A01'); await pintar(cont);
    } catch (e) { res.innerHTML = ui.aviso(`${esc(e.message)} Intente de nuevo o desactive el error forzado en la consola de depuración.`, 'rojo', 'alerta'); }
  });
  if (!asis.resultados) return;
  const res = zona.querySelector('#resultados');
  res.innerHTML = `<div class="fila fila--entre" style="margin-bottom:10px"><h3 class="tarjeta__titulo" style="margin:0">${icono('documento')}PAD disponibles (${asis.resultados.length})</h3>${ui.datoSimulado('Academusoft', asis.fechaExtracto)}</div><div id="tabla-ac"></div>`;
  ui.montarTabla(res.querySelector('#tabla-ac'), {
    busqueda: { campos: ['codigo', 'nombre', 'nombrePrograma'], placeholder: 'Filtrar por código, nombre o programa…' },
    filtros: [{ id: 'programa', etiqueta: 'Programa', opciones: [...new Map(asis.resultados.map((p) => [p.programa, p.nombrePrograma]))].map(([v, t]) => ({ valor: v, texto: t })) }],
    columnas: [{ id: 'codigo', titulo: 'Código', ordenable: true, render: (f) => `<span class="mono">${esc(f.codigo)}</span>` }, { id: 'nombre', titulo: 'Nombre', ordenable: true, render: (f) => `<b>${esc(f.nombre)}</b>` },
      { id: 'nombrePrograma', titulo: 'Programa' }, { id: 'ubicacionSemestral', titulo: 'Ubicación semestral' }, { id: 'creditos', titulo: 'Créditos' },
      { id: 'sel', titulo: '', render: (f) => `<button class="btn btn--primario btn--sm" data-semilla="${esc(f.id)}">Seleccionar como semilla</button>` }],
    filas: asis.resultados, vacio: 'Sin PAD con esos filtros.',
  });
  res.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-semilla]'); if (!b) return;
    const s = asis.resultados.find((x) => x.id === b.dataset.semilla);
    const prog = await repo.obtener('programas', s.programa);
    asis.semilla = { ...s, facultad: prog?.facultad };
    asis.asociaciones = [s.programa];
    asis.datos = { ...asis.datos, campo: s.nombre, codigo: s.codigo, facultad: prog?.facultad || '' };
    asis.paso = 'asociaciones'; hecha('T_A02', 'G_A01'); await pintar(cont);
  });
}

/* ---- T_A03, T_A04 y G_A02 ---- */
async function pasoAsociaciones(zona, cont) {
  const programas = await repo.listar('programas');
  zona.innerHTML = `<section class="tarjeta">
    <h3 class="tarjeta__titulo">${icono('nodos')}Asociaciones académicas <span class="mono texto-3" style="font-size:12px">T_A03</span></h3>
    ${ui.aviso(`Criterios del CAC no documentados (F-Q-11). Las asociaciones se registran como en la parametrización CADI y la validación responde siempre «válido». ${ui.marca('INFORMACION_FALTANTE', 'F-Q-11')}`, 'ambar', 'alerta')}
    <p class="tarjeta__sub">PAD semilla: <b>${esc(asis.semilla.codigo)} · ${esc(asis.semilla.nombre)}</b>. Seleccione los programas académicos asociados al CAC. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-ADM-004')}</p>
    <div class="rejilla rejilla--2">${programas.map((p) => `<label class="opcion-mini"><input type="checkbox" data-prog="${esc(p.id)}" ${asis.asociaciones.includes(p.id) ? 'checked' : ''}><span><b>${esc(p.nombre)}</b><small>${esc(p.nivel || '')}</small></span></label>`).join('')}</div>
    <div id="val" style="margin-top:12px">${asis.validacion ? ui.aviso(`${esc(asis.validacion.aviso)} (G_A02 → Sí)`, '', 'checkCirculo') : ''}</div>
    <div class="acciones-pie"><button class="btn btn--borde" id="atras">${icono('flecha', 18, 'ico--girar')}Cambiar semilla</button><span style="flex:1"></span>
      <button class="btn btn--borde" id="validar">${icono('check', 18)}Validar criterios</button>
      <button class="btn btn--primario" id="seguir" ${asis.validacion ? '' : 'disabled'}>Continuar ${icono('flecha', 18)}</button></div>
    <p class="texto-3" style="font-size:12.5px;margin:8px 0 0">La rama «No cumple» (G_A02 → No) volvería a las asociaciones con el motivo; no se simula porque los criterios no están documentados. ${ui.marca('PROPUESTA_TECNICA', 'Rama negativa')}</p>
  </section>`;
  const leer = () => { asis.asociaciones = [...zona.querySelectorAll('[data-prog]:checked')].map((x) => x.dataset.prog); };
  zona.querySelectorAll('[data-prog]').forEach((x) => x.addEventListener('change', () => { leer(); asis.validacion = null; zona.querySelector('#seguir').disabled = true; zona.querySelector('#val').innerHTML = ''; }));
  zona.querySelector('#atras').addEventListener('click', async () => { asis.paso = 'semilla'; await pintar(cont); });
  zona.querySelector('#validar').addEventListener('click', async () => {
    leer();
    if (!asis.asociaciones.length) { zona.querySelector('#val').innerHTML = ui.aviso('Seleccione al menos un programa.', 'rojo', 'alerta'); return; }
    asis.validacion = validarCriteriosCac(asis.asociaciones); hecha('T_A03', 'T_A04', 'G_A02'); await pintar(cont);
  });
  zona.querySelector('#seguir').addEventListener('click', async () => { leer(); asis.paso = 'datos'; await pintar(cont); });
}

/* ---- T_A05 y T_A06 ---- */
async function pasoDatos(zona, cont) {
  const [facultades, unidades, personas, pars, pads] = await Promise.all([repo.listar('facultades'), repo.listar('unidadesRegionales'), repo.listar('funcionarios'), repo.listar('parametrizaciones', { tipoCampo: 'CAC' }), repo.listar('pads', { tipoCampo: 'CAC' })]);
  const d = asis.datos;
  const otroIdioma = pars.filter((p) => p.semilla?.codigo === asis.semilla.codigo).map((p) => p.idioma);
  zona.innerHTML = `<section class="tarjeta formulario-cac">
    <h3 class="tarjeta__titulo">${icono('chispa')}Idioma del CAC <span class="mono texto-3" style="font-size:12px">T_A05</span></h3>
    <p class="tarjeta__sub">Un solo idioma rige todo el CAC: experiencias, actividades y contenidos. Para trabajar en ambos idiomas se configura un CAC por idioma; el sistema no combina contenidos. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-IDI-001 y reglas 1–5')}</p>
    <div class="rejilla rejilla--2">
      ${ui.opcion({ nombre: 'idioma', valor: 'ES', titulo: 'Español', texto: 'Todo el CAC en español', ic: 'documento', marcada: asis.idioma === 'ES' })}
      ${ui.opcion({ nombre: 'idioma', valor: 'EN', titulo: 'Inglés', texto: 'Todo el CAC en inglés', ic: 'documento', marcada: asis.idioma === 'EN' })}
    </div>
    ${otroIdioma.length ? `<p class="texto-3" style="font-size:12.5px;margin:8px 0 0">Esta semilla ya tiene un CAC en ${otroIdioma.map((x) => (x === 'EN' ? 'inglés' : 'español')).join(' y ')}.</p>` : ''}
  </section>
  <section class="tarjeta formulario-cac"><form id="f-datos" novalidate>
    <h3 class="tarjeta__titulo">${icono('documento')}Datos del CAC y Líder <span class="mono texto-3" style="font-size:12px">T_A06</span></h3>
    ${ui.aviso(`La asignación del Líder del CAC por el Administrador CAC es una suposición del prototipo. ${ui.marca('REQUIERE_VALIDACION', 'F-Q-25')}`, 'ambar', 'alerta')}
    <div class="rejilla rejilla--2" style="margin-top:12px">
      <div class="campo"><label for="d-campo">Denominación<span class="obligatorio"></span></label><input class="control" id="d-campo" name="campo" data-obligatorio value="${esc(d.campo)}"></div>
      <div class="campo"><label for="d-codigo">Código<span class="obligatorio"></span></label><input class="control" id="d-codigo" name="codigo" data-obligatorio value="${esc(d.codigo)}"></div>
      <div class="campo"><label for="d-fac">Área/Facultad<span class="obligatorio"></span></label><select class="control" id="d-fac" name="facultad" data-obligatorio><option value="">Seleccione…</option>${facultades.map((f) => `<option value="${esc(f.id)}" ${d.facultad === f.id ? 'selected' : ''}>${esc(f.nombre)}</option>`).join('')}</select></div>
      <div class="campo"><label for="d-ur">Sede/Unidad Regional<span class="obligatorio"></span></label><select class="control" id="d-ur" name="unidadRegional" data-obligatorio><option value="">Seleccione…</option>${unidades.map((u) => `<option value="${esc(u.id)}" ${d.unidadRegional === u.id ? 'selected' : ''}>${esc(u.nombre)}</option>`).join('')}</select>
        <small class="campo__ayuda">${ui.marca('INFORMACION_FALTANTE', 'Catálogo de unidades regionales de prueba (Q-4.2-05)')}</small></div>
      <div class="campo"><label for="d-lider">Líder del CAC<span class="obligatorio"></span></label><select class="control" id="d-lider" name="responsable" data-obligatorio><option value="">Seleccione…</option>${personas.map((p) => `<option value="${esc(p.id)}" ${d.responsable === p.id ? 'selected' : ''}>${esc(p.nombreCompleto)} · ${esc(p.cargo)}</option>`).join('')}</select></div>
      <div class="campo"><label>Estado</label><div>${ui.chipEstado('EN_EDICION')} <small class="texto-3">al guardar</small></div></div>
    </div>
    <div id="msg-datos"></div>
    <div class="acciones-pie"><button type="button" class="btn btn--borde" id="atras">${icono('flecha', 18, 'ico--girar')}Asociaciones</button><span style="flex:1"></span>
      <button type="button" class="btn btn--primario" id="seguir">Continuar ${icono('flecha', 18)}</button></div>
  </form></section>`;
  const f = zona.querySelector('#f-datos');
  const leer = () => {
    asis.idioma = zona.querySelector('[name=idioma]:checked')?.value || 'ES';
    asis.datos = { campo: f.campo.value.trim(), codigo: f.codigo.value.trim(), facultad: f.facultad.value, unidadRegional: f.unidadRegional.value, responsable: f.responsable.value };
  };
  zona.querySelectorAll('[name=idioma]').forEach((r) => r.addEventListener('change', () => { leer(); hecha('T_A05'); }));
  zona.querySelector('#atras').addEventListener('click', async () => { leer(); asis.paso = 'asociaciones'; await pintar(cont); });
  zona.querySelector('#seguir').addEventListener('click', async () => {
    leer();
    const pend = ui.validarFormulario(f);
    if (pads.some((p) => p.codigo === asis.datos.codigo && p.idioma === asis.idioma)) { zona.querySelector('#msg-datos').innerHTML = ui.aviso('Ya existe un CAC con ese código en el mismo idioma.', 'rojo', 'alerta'); return; }
    if (pend.length) { zona.querySelector('#msg-datos').innerHTML = ui.aviso(`Faltan campos obligatorios (T_A06): ${pend.map(esc).join(' ')}`, 'rojo', 'alerta'); return; }
    hecha('T_A05', 'T_A06'); asis.paso = 'resumen'; await pintar(cont);
  });
}

/* ---- T_A07 ---- */
async function pasoResumen(zona, cont) {
  const [fac, ur, programas] = await Promise.all([repo.obtener('facultades', asis.datos.facultad), repo.obtener('unidadesRegionales', asis.datos.unidadRegional), repo.listar('programas')]);
  const lider = persona(asis.datos.responsable);
  const fila = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  zona.innerHTML = `<section class="tarjeta">
    <h3 class="tarjeta__titulo">${icono('guardar')}Resumen y guardar <span class="mono texto-3" style="font-size:12px">T_A07 · cma.parametrizacion.guardar-cac</span></h3>
    <dl class="definiciones">${[
      fila('PAD semilla', `${esc(asis.semilla.codigo)} · ${esc(asis.semilla.nombre)}`),
      fila('Asociaciones', asis.asociaciones.map((a) => esc(programas.find((p) => p.id === a)?.nombre || a)).join(', ')),
      fila('Idioma', asis.idioma === 'EN' ? 'Inglés' : 'Español'), fila('Denominación', esc(asis.datos.campo)), fila('Código', `<span class="mono">${esc(asis.datos.codigo)}</span>`),
      fila('Área/Facultad', esc(fac?.nombre)), fila('Sede/Unidad Regional', esc(ur?.nombre)), fila('Líder del CAC', `${esc(lider?.nombreCompleto)} · ${esc(lider?.correo)}`), fila('Estado', ui.chipEstado('EN_EDICION')),
    ].join('')}</dl>
    <div id="msg"></div>
    <div class="acciones-pie"><button class="btn btn--borde" id="atras">${icono('flecha', 18, 'ico--girar')}Datos</button><span style="flex:1"></span>
      <button class="btn btn--primario" id="guardar">${icono('guardar', 18)}Guardar y crear el CAC</button></div></section>`;
  zona.querySelector('#atras').addEventListener('click', async () => { asis.paso = 'datos'; await pintar(cont); });
  zona.querySelector('#guardar').addEventListener('click', async (ev) => {
    ev.target.disabled = true;
    const perfil = perfilActivo();
    const par = await guardarParametrizacionCac({ origenDatos: 'ACADEMICO', semilla: { idOrigen: asis.semilla.idOrigen, codigo: asis.semilla.codigo, nombre: asis.semilla.nombre, programa: asis.semilla.programa, facultad: asis.semilla.facultad },
      asociaciones: asis.asociaciones, idioma: asis.idioma, criteriosValidados: false, aviso: asis.validacion?.aviso, usuarioActualizacion: perfil.persona, valorPrueba: true });
    const r = await registrarPad({ tipoCampo: 'CAC', parametrizacion: par.id, ...asis.datos, programa: asis.semilla.programa, idioma: asis.idioma,
      fechaAsignacion: new Date().toISOString(), informacionDiligenciada: false, valorPrueba: true }, perfil);
    if (!r.ok) { zona.querySelector('#msg').innerHTML = ui.aviso(esc(r.motivo), 'rojo', 'alerta'); ev.target.disabled = false; return; }
    await repo.guardar('planeacionesCac', cac.planeacionVacia(r.registro));
    await notificar(asis.datos.responsable, `Se le asignó el CAC ${asis.datos.campo} como Líder del CAC para su planeación.`, { tipo: 'ASIGNACION_CAC', pad: r.registro.id });
    hecha('T_A07');
    ui.toast(`CAC «${asis.datos.campo}» creado en «En edición» y asignado a ${lider?.nombreCompleto}.`);
    location.hash = `${RUTA}?nuevo=${r.registro.id}`;
  });
}
