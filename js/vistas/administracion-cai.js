/**
 * HU-48 y HU-49. Listado del CAI, formulario por tipo (Ruta o Genérico), competencias o capacidades,
 * registro «En edición» y notificación al responsable.
 * BPMN CAI_CMA30 fase B: G_B01, T_B01 (Ruta), T_B02 (Genérico), T_B03 (cma.pad.validar-obligatorios),
 * G_B03, T_B04, G_B04, T_B05, T_B06 (cma.pad.registrar), T_B07 (cma.notificacion.asignacion-cai).
 * Fuentes: E2 RF-CAI-ADM-001 a 011 (p. 10); E1 RF-ADM-003 a 011 (p. 10–12); E2 RF-PC-001 a 006; E7 50:51; 58:27; 1:08:14–1:09:40.
 */
import * as repo from '../datos/repositorio.js';
import * as sesion from '../nucleo/sesion.js';
import { filtrarPorAmbito, tieneGrupo, aplicarPermisos } from '../nucleo/permisos.js';
import { navegar } from '../nucleo/enrutador.js';
import * as motor from '../flujo/maquina-estados.js';
import { esc, fmtFecha, ahora } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { validarObligatoriosPad, registrarPad } from '../servicios/pad.js';
import { notificar } from '../servicios/notificacion.js';
import { TIPOS_CAI, TRANSVERSAL } from '../servicios/cai.js';
import { montarBuscadorLider } from './pad-formulario.js';
import { verBitacora } from './depuracion.js';

export const GRUPO = 'AdministradorCAI';
export const GRUPOS_CAI = ['AdministradorCAI', 'ResponsableCAI'];
const BASE = '#/planeacion/cai';
const ETIQUETAS = { tipoCAI: 'Tipo de CAI', parametrizacion: 'Parametrización', campo: 'Campo de aprendizaje', codigo: 'Código', facultad: 'Facultad', programa: 'Programa',
  responsable: 'Líder propuesto', correoResponsable: 'Correo institucional del líder', oficina: 'Oficina a cargo', correoArea: 'Correo institucional del área', relacion: 'Relación' };
const TAREAS = [
  { id: 'G_B01', nombre: 'Tipo de CAI' },
  { id: 'T_B01', nombre: 'Datos del CAI Ruta y líder propuesto' },
  { id: 'T_B02', nombre: 'Datos del CAI Genérico y oficina a cargo' },
  { id: 'T_B03', nombre: 'Validar campos obligatorios' },
  { id: 'G_B03', nombre: '¿Campos obligatorios completos?' },
  { id: 'T_B04', nombre: '¿Requiere competencias o capacidades?' },
  { id: 'T_B05', nombre: 'Asignar competencias y nivel de desempeño' },
  { id: 'T_B06', nombre: 'Registrar el CAI «En edición»' },
  { id: 'T_B07', nombre: 'Notificar la asignación' },
];

/* ======================= Listado (HU-48 CA1) ======================= */
export async function listado(cont, { query = {} } = {}) {
  const perfil = sesion.perfilActivo();
  const [todos, estados, oficinas, programas] = await Promise.all([repo.listar('pads', { tipoCampo: 'CAI' }), repo.listar('estados'), repo.listar('oficinas'), repo.listar('programas')]);
  const pads = filtrarPorAmbito(todos);
  const esAdmin = tieneGrupo(GRUPO);
  const area = (p) => (p.tipoCAI === 'GENERICO' ? oficinas.find((o) => o.id === p.oficina)?.nombre || '—' : p.programa === TRANSVERSAL ? 'Transversal' : programas.find((g) => g.id === p.programa)?.nombre || '—');
  cont.innerHTML = `
    ${ui.migas([{ texto: 'Planeación' }, { texto: 'CAI' }])}
    ${ui.encabezadoCampo({ icono: 'nodos', rotulo: 'Campo de Aprendizaje (CAI) · Fase B', titulo: 'Administración del CAI',
      subtitulo: esAdmin ? 'Rutas de Aprendizaje y CAI Genéricos con estado, responsable y fechas' : 'CAI en los que usted es responsable',
      chips: [ui.chipDato('Perfil', perfil.rotulo), ui.chipDato('CAI', `${pads.length} de ${todos.length}`), ui.marca('DOCUMENTADO', 'E2 RF-CAI-ADM-001 a 006; E1 RF-ADM-003 a 006')],
      acciones: `<a class="btn btn--primario" href="${BASE}/nuevo" data-grupos="${GRUPO}" data-sin-permiso="ocultar">${icono('mas', 18)}Crear CAI</a>` })}
    <div class="tarjeta"><div id="tabla-cai"></div></div>`;
  const filas = pads.map((p) => ({ ...p, tipoTexto: TIPOS_CAI[p.tipoCAI] || p.tipoCAI, area: area(p),
    nombreResponsable: p.tipoCAI === 'GENERICO' ? area(p) : sesion.persona(p.responsable)?.nombreCompleto || '—' }));
  ui.montarTabla(cont.querySelector('#tabla-cai'), {
    busqueda: { campos: ['campo', 'codigo', 'nombreResponsable'], placeholder: 'Buscar por nombre, código o responsable…' },
    filtros: [
      { id: 'estado', etiqueta: 'Estado', opciones: estados.filter((e) => e.activo).map((e) => ({ valor: e.codigo, texto: e.nombre })) },
      { id: 'tipoCAI', etiqueta: 'Tipo', opciones: Object.entries(TIPOS_CAI).map(([v, t]) => ({ valor: v, texto: t })) },
    ],
    columnas: [
      { id: 'estado', titulo: 'Estado', ordenable: true, render: (f) => ui.chipEstado(f.estado) },
      { id: 'campo', titulo: 'Nombre', ordenable: true, render: (f) => `<a href="#/campos/${esc(f.id)}"><b>${esc(f.campo)}</b></a>${f.valorPrueba ? ` ${ui.marca('PROPUESTA_TECNICA', 'Registro de prueba')}` : ''}` },
      { id: 'codigo', titulo: 'Código', ordenable: true, render: (f) => `<span class="mono">${esc(f.codigo)}</span>` },
      { id: 'tipoTexto', titulo: 'Tipo', ordenable: true, render: (f) => ui.chip(f.tipoTexto, f.tipoCAI === 'RUTA' ? 'verde-claro' : 'lila') },
      { id: 'nombreResponsable', titulo: 'Responsable', ordenable: true, render: (f) => `${esc(f.nombreResponsable)}${f.tipoCAI === 'GENERICO' ? '<div class="texto-3" style="font-size:12px">Área (E7 1:08:14)</div>' : ''}` },
      { id: 'fechaAsignacion', titulo: 'Asignación', ordenable: true, render: (f) => fmtFecha(f.fechaAsignacion, false) },
      { id: 'fechaActualizacion', titulo: 'Último cambio', ordenable: true, render: (f) => fmtFecha(f.fechaActualizacion) },
      { id: 'acc', titulo: 'Acciones', render: (f) => acciones(f) },
    ],
    filas,
    claseFila: (f) => (f.id === query.nuevo ? 'fila-nueva' : ''),
    vacio: 'No hay CAI en el ámbito del perfil activo',
    alPintar: (tb) => { aplicarPermisos(tb); conectar(tb, cont, query); },
  });
}

function acciones(f) {
  const editable = motor.esEditable(f.estado);
  const peligro = (h) => h.replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"');
  return `<div class="acciones">
    ${ui.accion('campo', 'Abrir la planeación', `data-abrir="${esc(f.id)}"`)}
    ${editable ? ui.accion('lapiz', 'Editar', `data-editar="${esc(f.id)}" data-grupos="${GRUPO}"`) : ui.accion('lapiz', `Editar: no disponible en estado «${motor.estado(f.estado)?.nombre}»`, 'disabled')}
    ${ui.accion('historial', 'Versiones (bitácora)', `data-versiones="${esc(f.id)}"`)}
    ${ui.accion('documento', 'Descargar PDF de la planeación', `data-pdf="${esc(f.id)}"`)}
    ${f.informacionDiligenciada ? peligro(ui.accion('papelera', 'Eliminar: solo se permite si el CAI no tiene información diligenciada (RF-AG-013, por analogía)', 'disabled'))
      : peligro(ui.accion('papelera', 'Eliminar', `data-eliminar="${esc(f.id)}" data-grupos="${GRUPO}"`))}
  </div>`;
}

function conectar(tb, cont, query) {
  tb.querySelectorAll('[data-abrir]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/campos/${b.dataset.abrir}`; }));
  tb.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => { location.hash = `${BASE}/${b.dataset.editar}/editar`; }));
  tb.querySelectorAll('[data-pdf]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/campos/${b.dataset.pdf}/documento`; }));
  tb.querySelectorAll('[data-versiones]').forEach((b) => b.addEventListener('click', async () => verBitacora(await repo.obtener('pads', b.dataset.versiones))));
  tb.querySelectorAll('[data-eliminar]').forEach((b) => b.addEventListener('click', async () => {
    const pad = await repo.obtener('pads', b.dataset.eliminar);
    const m = ui.modal({ titulo: 'Eliminar CAI', cuerpo: `<p>Se eliminará el CAI <b>${esc(pad.campo)}</b> (${esc(pad.codigo)}), que no tiene información diligenciada.</p><p class="texto-3">Se recupera con «Restablecer datos de demostración».</p>`,
      pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--peligro" id="ok-el">Eliminar</button>' });
    m.elemento.querySelector('#ok-el').addEventListener('click', async () => {
      await repo.eliminar('pads', pad.id); ui.toast('CAI eliminado.'); m.cerrar(); listado(cont, { query });
    });
  }));
}

/* ======================= Formulario (HU-48) ======================= */
let f = null;

const sinPermiso = (cont) => {
  cont.innerHTML = `${ui.migas([{ texto: 'Planeación', ruta: BASE }, { texto: 'Crear CAI' }])}<div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('candado', 36)}</div>
    <h2>Crear CAI</h2><p>Crear y editar el CAI corresponde al perfil <b>Administrador CAI</b> (HU-48).</p></div></div>`;
};

export function crear(cont) {
  if (!tieneGrupo(GRUPO)) return sinPermiso(cont);
  f = { modo: 'crear', pad: { tipoCampo: 'CAI', responsables: [], competencias: [] }, hechas: [], pendientes: [] };
  pintar(cont);
}

export async function editar(cont, { id }) {
  if (!tieneGrupo(GRUPO)) return sinPermiso(cont);
  const pad = await repo.obtener('pads', id);
  if (!pad || pad.tipoCampo !== 'CAI') { cont.innerHTML = ui.aviso('El CAI no existe.', 'rojo', 'alerta'); return; }
  if (!motor.esEditable(pad.estado)) { cont.innerHTML = ui.aviso(`El CAI está en «${esc(motor.estado(pad.estado)?.nombre)}»: la edición está bloqueada.`, 'ambar', 'candado'); return; }
  f = { modo: 'editar', pad: structuredClone(pad), hechas: ['G_B01'], pendientes: [] };
  pintar(cont);
}

let OBLIG = [];
const obl = (campo) => (OBLIG.includes(campo) ? 'obligatorio' : '');

async function pintar(cont) {
  const p = f.pad;
  const [pars, programas, facultades, oficinas, reglas] = await Promise.all([repo.listar('parametrizaciones', { tipoCampo: 'CAI' }), repo.listar('programas'), repo.listar('facultades'), repo.listar('oficinas'), repo.listar('reglas')]);
  const regla = (id) => reglas.find((r) => r.id === id)?.valor;
  const ruta = p.tipoCAI === 'RUTA';
  OBLIG = (ruta ? regla('obligatorios-cai-ruta') : regla('obligatorios-cai-generico')) || [];
  const parsTipo = pars.filter((x) => x.tipoCAI === p.tipoCAI);
  const par = pars.find((x) => x.id === p.parametrizacion);
  const lider = ruta && p.responsable ? sesion.persona(p.responsable) : null;
  const ofi = oficinas.find((o) => o.id === p.oficina);
  const titulo = f.modo === 'crear' ? 'Crear CAI' : `Editar CAI · ${p.campo}`;
  const marcaTransversal = ui.marca('REQUIERE_VALIDACION', 'Facultad y programa «TRANSVERSAL» como en CMA 1.9: por validar (F-Q-23)');

  cont.innerHTML = `
    ${ui.migas([{ texto: 'Planeación', ruta: BASE }, { texto: titulo }])}
    ${ui.encabezadoCampo({ icono: 'nodos', rotulo: 'Campo de Aprendizaje (CAI) · Fase B', titulo,
      chips: [ui.chipDato('Perfil', sesion.perfilActivo().rotulo), p.tipoCAI ? ui.chipDato('Tipo', TIPOS_CAI[p.tipoCAI]) : '', par ? ui.chipDato('Idioma', par.idioma === 'EN' ? 'Inglés' : 'Español') : '', f.modo === 'editar' ? ui.chipEstado(p.estado) : ''].filter(Boolean) })}
    <div class="con-lateral"><form id="f-cai" class="pila" novalidate>
      ${f.pendientes.length ? `<div class="aviso aviso--rojo">${icono('alerta', 18)}<div><b>Faltan campos obligatorios (G_B03 → No).</b> El CAI no se registró:<ul style="margin:6px 0 0;padding-left:18px">${f.pendientes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>` : ''}
      <section class="tarjeta">
        <h3 class="tarjeta__titulo">${icono('capas')}Tipo de CAI <span class="mono texto-3" style="font-size:12px">G_B01</span></h3>
        <p class="tarjeta__sub">El tipo determina el formulario: en la Ruta el responsable es una persona; en el Genérico aparece un área (E7 1:08:14).</p>
        <div class="rejilla rejilla--2">
          ${ui.opcion({ nombre: 'tipoCAI', valor: 'RUTA', titulo: 'Ruta de Aprendizaje', texto: 'Líder propuesto y correo institucional', ic: 'nodos', marcada: ruta, deshabilitada: f.modo === 'editar' })}
          ${ui.opcion({ nombre: 'tipoCAI', valor: 'GENERICO', titulo: 'Genérico', texto: 'Oficina a cargo y correo del área', ic: 'campo', marcada: p.tipoCAI === 'GENERICO', deshabilitada: f.modo === 'editar' })}
        </div>
      </section>
      ${p.tipoCAI ? `
      <section class="tarjeta">
        <h3 class="tarjeta__titulo">${icono('documento')}Información del CAI <span class="mono texto-3" style="font-size:12px">${ruta ? 'T_B01' : 'T_B02'}</span></h3>
        <p class="tarjeta__sub">Los datos de la parametrización se precargan. ${ui.marca('DOCUMENTADO', ruta ? 'E2 RF-CAI-ADM-001 a 006 (Ruta)' : 'E2 RF-CAI-ADM-001 a 006; E7 1:09:11–1:09:40 (Genérico)')}</p>
        <div class="rejilla rejilla--2">
          <div class="campo"><label class="${obl('parametrizacion')}">${icono('engranaje', 18)}Parametrización</label>
            <select class="control" name="parametrizacion" ${f.modo === 'editar' ? 'disabled' : ''}><option value="">Seleccione…</option>${parsTipo.map((x) => `<option value="${esc(x.id)}" ${x.id === p.parametrizacion ? 'selected' : ''}>${esc(x.semilla?.codigo)} · ${esc(x.semilla?.nombre)} (${x.idioma === 'EN' ? 'inglés' : 'español'})</option>`).join('')}</select>
            ${parsTipo.length ? '' : '<span class="campo__ayuda">No hay parametrizaciones de este tipo. Créelas en Administración › Parametrización CAI.</span>'}</div>
          <div class="campo"><label class="${obl('campo')}">${icono('campo', 18)}Campo de aprendizaje</label><input class="control" name="campo" value="${esc(p.campo)}"></div>
          <div class="campo"><label class="${obl('codigo')}">${icono('documento', 18)}Código</label><input class="control" name="codigo" value="${esc(p.codigo)}"></div>
          <div class="campo"><label class="${obl('relacion')}">${icono('sincronizar', 18)}Relación ${ui.marca('INFORMACION_FALTANTE', 'Significado y valores del campo «Relación» no definidos (Q-HU-02)')}</label><input class="control" name="relacion" value="${esc(p.relacion)}" placeholder="Valor de prueba"></div>
          ${ruta ? `
          <div class="campo"><label class="${obl('facultad')}">${icono('birrete', 18)}Facultad ${marcaTransversal}</label>
            <select class="control" name="facultad"><option value="">Seleccione…</option><option value="${TRANSVERSAL}" ${p.facultad === TRANSVERSAL ? 'selected' : ''}>TRANSVERSAL</option>${facultades.map((x) => `<option value="${esc(x.id)}" ${x.id === p.facultad ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></div>
          <div class="campo"><label class="${obl('programa')}">${icono('birrete', 18)}Programa ${marcaTransversal}</label>
            <select class="control" name="programa"><option value="">Seleccione…</option><option value="${TRANSVERSAL}" ${p.programa === TRANSVERSAL ? 'selected' : ''}>TRANSVERSAL</option>${programas.map((x) => `<option value="${esc(x.id)}" ${x.id === p.programa ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></div>`
          : `
          <div class="campo"><label class="${obl('oficina')}">${icono('usuarios', 18)}Oficina a cargo (por sede)</label>
            <select class="control" name="oficina"><option value="">Seleccione…</option>${oficinas.map((o) => `<option value="${esc(o.id)}" ${o.id === p.oficina ? 'selected' : ''}>${esc(o.nombre)} · ${esc(o.sede)}</option>`).join('')}</select>
            <span class="campo__ayuda">${ui.datoSimulado('Fuente de personas')} Catálogo de oficinas de prueba.</span></div>
          <div class="campo"><label class="${obl('correoArea')}">${icono('enviar', 18)}Correo institucional del área</label><input class="control" name="correoArea" type="email" value="${esc(p.correoArea || ofi?.correo || '')}"></div>`}
          <div class="campo"><label>${icono('base', 18)}Créditos</label><input class="control control--lectura" value="${esc(p.creditos ?? par?.semilla?.creditos ?? '—')}" readonly aria-readonly="true"><span class="campo__ayuda">Tomado de la parametrización.</span></div>
        </div>
      </section>
      ${ruta ? `<section class="tarjeta">
        <h3 class="tarjeta__titulo">${icono('usuario')}Líder propuesto <span class="mono texto-3" style="font-size:12px">T_B01</span></h3>
        <p class="tarjeta__sub">En la Ruta el responsable siempre es una persona (gestor). ${ui.marca('DOCUMENTADO', 'E7 1:08:14; E2 RF-CAI-ADM-004')}</p>
        <div class="fila">${lider ? `<span class="multiple__chip" style="height:30px">${esc(lider.nombreCompleto)} <b>(Líder)</b><button type="button" id="quitar-lider" aria-label="Quitar líder">${icono('cerrar', 12)}</button></span>` : '<span class="texto-3">Sin líder asignado</span>'}</div>
        <div class="campo" style="max-width:420px;margin-top:12px"><label class="${obl('correoResponsable')}">${icono('enviar', 18)}Correo institucional del líder</label><input class="control" name="correoResponsable" type="email" value="${esc(p.correoResponsable || lider?.correo || '')}"></div>
        <div id="buscador" style="margin-top:12px"></div>
      </section>` : `<section class="tarjeta tarjeta--compacta">${ui.aviso(`Quién diligencia la planeación del CAI Genérico no está documentado ${ui.marca('INFORMACION_FALTANTE', 'F-Q-24')}. En el prototipo la diligencia el perfil Responsable CAI asociado a la oficina (valor de prueba).`, 'ambar', 'info')}</section>`}
      <div class="fila" style="justify-content:space-between"><a class="btn btn--suave" href="${BASE}">Cancelar</a>
        <button class="btn btn--primario btn--grande" data-grupos="${GRUPO}">${icono('checkCirculo', 20)}Validar y continuar</button></div>` : ''}
    </form>
    ${ui.flujoLateral({ titulo: 'Flujo CAI · fase B', proceso: 'CAI_CMA30 · carril Administrador CAI', tareas: TAREAS.filter((t) => t.id !== (ruta ? 'T_B02' : 'T_B01')), actual: !p.tipoCAI ? ['G_B01'] : [ruta ? 'T_B01' : 'T_B02'], hechas: f.hechas })}</div>`;
  aplicarPermisos(cont);
  const form = cont.querySelector('#f-cai');
  form.querySelectorAll('input[name="tipoCAI"]').forEach((r) => r.addEventListener('change', () => {
    f.pad = { tipoCampo: 'CAI', tipoCAI: r.value, tipo: `CAI_${r.value}`, responsables: [], competencias: [] }; f.pendientes = [];
    if (!f.hechas.includes('G_B01')) f.hechas.push('G_B01'); pintar(cont);
  }));
  if (!p.tipoCAI) return;
  form.querySelector('[name="parametrizacion"]').addEventListener('change', (e) => {
    leer(form);
    const x = pars.find((y) => y.id === e.target.value);
    f.pad.parametrizacion = e.target.value || null;
    if (x) Object.assign(f.pad, { campo: x.semilla?.nombre, codigo: x.semilla?.codigo, creditos: x.semilla?.creditos, idioma: x.idioma });
    pintar(cont);
  });
  form.querySelector('[name="oficina"]')?.addEventListener('change', (e) => {
    const o = oficinas.find((y) => y.id === e.target.value);
    if (o) form.querySelector('[name="correoArea"]').value = o.correo;
  });
  form.querySelector('#quitar-lider')?.addEventListener('click', () => { leer(form); f.pad.responsable = null; f.pad.responsables = []; f.pad.correoResponsable = ''; pintar(cont); });
  if (ruta) montarBuscadorLider(form.querySelector('#buscador'), {
    alSeleccionar: (per) => {
      leer(form);
      const hoy = ahora();
      Object.assign(f.pad, { responsable: per.id, correoResponsable: per.correo, fechaAsignacion: hoy, responsables: [{ persona: per.id, rol: 'Líder', correo: per.correo, fechaAsignacion: hoy }] });
      ui.toast(`Líder propuesto: ${per.nombreCompleto}`); pintar(cont);
    },
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); validarYContinuar(form, cont, oficinas, pars); });
}

function leer(form) {
  const d = Object.fromEntries(new FormData(form));
  for (const k of ['campo', 'codigo', 'relacion', 'facultad', 'programa', 'oficina', 'correoArea', 'correoResponsable']) if (k in d) f.pad[k] = String(d[k]).trim() || null;
}

/** T_B03 → G_B03: valida obligatorios y abre el modal de competencias o capacidades (T_B04, T_B05). */
function validarYContinuar(form, cont, oficinas, pars) {
  leer(form);
  const p = f.pad;
  if (p.tipoCAI === 'GENERICO' && p.oficina) {
    const o = oficinas.find((x) => x.id === p.oficina);
    p.responsable = o?.responsablePrueba || null;
    p.responsables = [{ persona: p.responsable, rol: 'Responsable (oficina a cargo)', correo: p.correoArea, fechaAsignacion: p.fechaAsignacion || ahora() }];
    p.fechaAsignacion = p.fechaAsignacion || ahora();
  }
  const lista = OBLIG.filter((c) => !(f.modo === 'editar' && c === 'parametrizacion')).map((c) => ({ campo: c, etiqueta: ETIQUETAS[c] || c }));
  const v = validarObligatoriosPad(p, lista);
  if (!f.hechas.includes('T_B03')) f.hechas.push('T_B03');
  if (!v.valido) { f.pendientes = v.pendientes; ui.toast(`Faltan ${v.pendientes.length} campo(s) obligatorio(s).`, 'error'); pintar(cont); window.scrollTo(0, 0); return; }
  f.pendientes = [];
  if (!f.hechas.includes('G_B03')) f.hechas.push('G_B03');
  const par = pars.find((x) => x.id === p.parametrizacion);
  if (par) { p.idioma = par.idioma; if (p.creditos == null) p.creditos = par.semilla?.creditos ?? null; }
  modalCompetencias(cont);
}

/** HU-49: ¿requiere competencias o capacidades? → catálogo y nivel de desempeño → registrar y notificar. */
async function modalCompetencias(cont) {
  const p = f.pad;
  // HU-75: solo se ofrecen las activas; una inactiva ya asignada se conserva.
  const asignadas = new Set((p.competencias || []).map((c) => c.competencia));
  const catalogo = (await repo.listar('competenciasCai')).filter((c) => c.estado !== 'INACTIVO' || asignadas.has(c.id));
  let requiere = p.requiereCompetencias ?? null;
  const sel = new Map((p.competencias || []).map((c) => [c.competencia, c.nivel]));
  const cuerpo = () => `
    <p class="subtitulo">Las competencias y capacidades provienen de la cartilla Saber Pro y las parametriza el administrador ${ui.marca('DOCUMENTADO', 'E7 58:27; E2 RF-CAI-ADM-011; RF-PC-001 a 006')}. Catálogo de prueba ${ui.marca('INFORMACION_FALTANTE', 'Catálogo administrado en Administración › Competencias y niveles (HU-75); valores de prueba')}</p>
    <fieldset class="campo" style="border:0;padding:0"><legend>¿Requiere competencias o capacidades?<span class="obligatorio"></span> <span class="mono texto-3" style="font-size:12px">T_B04 · G_B04</span></legend>
      <div class="fila" style="gap:18px"><label class="check"><input type="radio" name="requiere" value="si" ${requiere === true ? 'checked' : ''}><span>Sí</span></label>
      <label class="check"><input type="radio" name="requiere" value="no" ${requiere === false ? 'checked' : ''}><span>No</span></label></div></fieldset>
    ${requiere ? `<div class="tabla-contenedor"><table class="tabla"><thead><tr><th></th><th>Competencia o capacidad</th><th>Tipo</th><th>Nivel de desempeño</th></tr></thead><tbody>
      ${catalogo.map((c) => `<tr><td><input type="checkbox" data-comp="${esc(c.id)}" ${sel.has(c.id) ? 'checked' : ''} aria-label="Asignar ${esc(c.nombre)}"></td><td><b>${esc(c.nombre)}</b></td><td>${ui.chip(c.tipo === 'CAPACIDAD' ? 'Capacidad' : 'Competencia', c.tipo === 'CAPACIDAD' ? 'azul' : 'verde-claro')}</td>
        <td>${(c.niveles || []).length ? `<select class="control" data-nivel="${esc(c.id)}" style="min-width:180px" ${sel.has(c.id) ? '' : 'disabled'}><option value="">Seleccione…</option>${c.niveles.map((n) => `<option value="${n.nivel}" ${+sel.get(c.id) === n.nivel ? 'selected' : ''}>Nivel ${n.nivel} · ${esc(n.descriptor)}</option>`).join('')}</select>` : `<input type="hidden" data-nivel="${esc(c.id)}" value="0"><span class="texto-3">No requiere niveles</span>`}</td></tr>`).join('')}
      </tbody></table></div><p class="subtitulo" style="margin-top:6px">T_B05 · Seleccione al menos una y su nivel de desempeño.</p>` : ''}
    <div id="pend-comp"></div>
    <p class="subtitulo" style="margin-top:10px">Al registrar, el CAI queda «En edición» y se notifica ${p.tipoCAI === 'RUTA' ? `al correo del líder (${esc(p.correoResponsable)})` : `al correo del área (${esc(p.correoArea)})`} y en la campana del responsable ${ui.marca('REQUIERE_VALIDACION', 'Estado inicial automático y canal de notificación por validar (F-Q-06)')}</p>`;
  const m = ui.modal({ titulo: 'Competencias o capacidades', ancho: true, cuerpo: cuerpo(),
    pie: `<button class="btn btn--suave" data-cerrar>Volver al formulario</button><button class="btn btn--primario" id="ok-cai">${icono('checkCirculo', 18)}${f.modo === 'crear' ? 'Registrar CAI' : 'Guardar cambios'}</button>` });
  const zona = m.elemento.querySelector('.modal__cuerpo') || m.elemento;
  const leerSel = () => { zona.querySelectorAll('[data-comp]').forEach((c) => { if (c.checked) sel.set(c.dataset.comp, zona.querySelector(`[data-nivel="${c.dataset.comp}"]`).value); else sel.delete(c.dataset.comp); }); };
  const montar = () => {
    zona.querySelectorAll('[name="requiere"]').forEach((r) => r.addEventListener('change', () => { leerSel(); requiere = r.value === 'si'; repintar(); }));
    zona.querySelectorAll('[data-comp]').forEach((c) => c.addEventListener('change', () => { leerSel(); repintar(); }));
    zona.querySelectorAll('[data-nivel]').forEach((s) => s.addEventListener('change', leerSel));
  };
  const repintar = () => { zona.innerHTML = cuerpo(); montar(); };
  montar();
  m.elemento.querySelector('#ok-cai').addEventListener('click', async () => {
    leerSel();
    const pend = [];
    if (requiere == null) pend.push('Indique si el CAI requiere competencias o capacidades.');
    if (requiere && !sel.size) pend.push('Seleccione al menos una competencia o capacidad.');
    if (requiere && [...sel.values()].some((n) => n === '' || n === undefined)) pend.push('Indique el nivel de desempeño de cada competencia o capacidad.');
    if (pend.length) { zona.querySelector('#pend-comp').innerHTML = ui.aviso(pend.map(esc).join('<br>'), 'rojo', 'alerta'); return; }
    p.requiereCompetencias = requiere;
    p.competencias = requiere ? [...sel].map(([competencia, nivel]) => ({ competencia, nivel: Number(nivel) })) : [];
    m.cerrar();
    await registrar(cont);
  });
}

async function registrar(cont) {
  const p = f.pad;
  if (f.modo === 'editar') {
    await repo.guardar('pads', p);
    ui.toast('Cambios del CAI guardados.'); f = null; navegar(`${BASE}?nuevo=${p.id}`); return;
  }
  const perfil = sesion.perfilActivo();
  const r = await registrarPad({ ...p, informacionDiligenciada: false, valorPrueba: true }, perfil); // T_B06
  if (!r.ok) { ui.toast(r.motivo, 'error', 6000); return; }
  const correo = p.tipoCAI === 'RUTA' ? p.correoResponsable : p.correoArea;
  await notificar(p.responsable, `Se le asignó el CAI ${p.campo} (${TIPOS_CAI[p.tipoCAI]}) para su planeación. Aviso enviado a ${correo}.`, { tipo: 'ASIGNACION_CAI', pad: r.registro.id, correo, topico: 'cma.notificacion.asignacion-cai' }); // T_B07
  ui.toast(`CAI registrado «En edición» y notificado a ${correo}.`, 'ok', 5000);
  f = null;
  navegar(`${BASE}?nuevo=${r.registro.id}`);
}
