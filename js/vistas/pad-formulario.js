/**
 * Crear y editar el PAD CADI (HU-13, HU-14, HU-15) — CADI_CMA30 fase B.
 * G_B00 → G_B01 (Pregrado/Posgrado) → T_B01/T_B02 → G_B02 → T_B03 → T_B04 → G_B03 → T_B05 → T_B06.
 */
import * as repo from '../datos/repositorio.js';
import * as sesion from '../nucleo/sesion.js';
import { tieneGrupo } from '../nucleo/permisos.js';
import { navegar } from '../nucleo/enrutador.js';
import * as motor from '../flujo/maquina-estados.js';
import { esc, ahora } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { consultarPersona } from '../servicios/personas.js';
import { validarObligatoriosPad, registrarPad } from '../servicios/pad.js';
import { notificar } from '../servicios/notificacion.js';
import { ADMIN_PAD, ADMIN_PREGRADO, ADMIN_POSGRADO, TIPOS, gruposAdmin } from './administracion-pad.js';

const TAREAS_B = [
  { id: 'G_B01', nombre: 'Modalidad del CADI' },
  { id: 'T_B01', nombre: 'Diligenciar datos CADI Pregrado (con Tipo de CADI)' },
  { id: 'T_B02', nombre: 'Diligenciar datos CADI Posgrado' },
  { id: 'T_B03', nombre: 'Asignar líder propuesto' },
  { id: 'T_B04', nombre: 'Validar campos obligatorios' },
  { id: 'G_B03', nombre: '¿Campos obligatorios completos?' },
  { id: 'T_B05', nombre: 'Registrar el PAD «En edición»' },
  { id: 'T_B06', nombre: 'Notificar al profesor asignado' },
];
const ETIQUETAS = { tipo: 'Tipo de PAD', tipoCadi: 'Tipo de CADI', parametrizacion: 'Parametrización', campo: 'Campo de aprendizaje', codigo: 'Código', facultad: 'Facultad',
  programa: 'Programa', creditos: 'Créditos', ubicacionSemestral: 'Ubicación semestral', responsable: 'Líder propuesto', relacion: 'Relación', prerrequisitos: 'Prerrequisitos' };

let f = null; // estado del formulario

/* ---------- Buscador de líder (HU-14), reutilizable ---------- */
export function montarBuscadorLider(el, { alSeleccionar }) {
  el.innerHTML = `<div class="fila"><div class="buscador" style="width:320px">${icono('buscar', 16)}<input type="search" placeholder="Número de documento o nombre" aria-label="Buscar funcionario por documento o nombre"></div>
    <button type="button" class="btn btn--borde btn--sm">${icono('usuario', 16)}Buscar funcionario</button><span class="texto-3" style="font-size:12px">cma.personas.consultar-lider</span></div><div class="bl-res" style="margin-top:10px"></div>`;
  const inp = el.querySelector('input'); const res = el.querySelector('.bl-res');
  const buscar = async () => {
    res.innerHTML = ui.spinner('Consultando la fuente de personas…');
    try {
      const r = await consultarPersona(inp.value);
      res.innerHTML = `<div class="fila fila--entre" style="margin-bottom:6px"><span class="texto-3">${r.datos.length} resultado(s)</span>${ui.datoSimulado('Fuente de personas', r.fechaExtracto)}</div>
        <div class="tabla-contenedor" style="max-height:240px;overflow:auto"><table class="tabla"><thead><tr><th>Nombre</th><th>Documento</th><th>Correo institucional</th><th>Cargo</th><th></th></tr></thead><tbody>
        ${r.datos.map((p) => `<tr><td><b>${esc(p.nombreCompleto)}</b></td><td class="mono">${esc(p.documento)}</td><td>${esc(p.correo)}</td><td>${esc(p.cargo)}</td><td><button type="button" class="btn btn--primario btn--sm" data-per="${esc(p.id)}">Seleccionar</button></td></tr>`).join('') || '<tr><td colspan="5" class="tabla__vacia">Sin coincidencias</td></tr>'}
        </tbody></table></div>`;
      res.querySelectorAll('[data-per]').forEach((b) => b.addEventListener('click', () => alSeleccionar(r.datos.find((p) => p.id === b.dataset.per))));
    } catch (e) { res.innerHTML = ui.aviso(esc(e.message), 'rojo', 'alerta'); }
  };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } });
  el.querySelector('button').addEventListener('click', buscar);
}

/* ---------- Vista ---------- */
export async function crear(cont) {
  if (!tieneGrupo(ADMIN_PAD)) return sinPermiso(cont);
  f = { modo: 'crear', pad: { tipoCampo: 'CADI', prerrequisitos: [], responsables: [] }, hechas: [], pendientes: [] };
  if (tieneGrupo(ADMIN_PREGRADO) && !tieneGrupo(ADMIN_POSGRADO)) f.pad.tipo = 'CADI_PREGRADO';
  if (tieneGrupo(ADMIN_POSGRADO) && !tieneGrupo(ADMIN_PREGRADO)) f.pad.tipo = 'CADI_POSGRADO';
  if (f.pad.tipo) f.hechas.push('G_B01');
  pintar(cont);
}

export async function editar(cont, { id }) {
  const pad = await repo.obtener('pads', id);
  if (!pad) { cont.innerHTML = ui.aviso('El PAD no existe.', 'rojo', 'alerta'); return; }
  if (!tieneGrupo(gruposAdmin(pad))) return sinPermiso(cont);
  if (!motor.esEditable(pad.estado)) { cont.innerHTML = ui.aviso(`El PAD está en «${esc(motor.estado(pad.estado)?.nombre)}»: la edición está bloqueada.`, 'ambar', 'candado'); return; }
  f = { modo: 'editar', pad, hechas: ['G_B01'], pendientes: [] };
  pintar(cont);
}

function sinPermiso(cont) {
  cont.innerHTML = `${ui.migas([{ texto: 'Planeación', ruta: '#/planeacion' }, { texto: 'Crear PAD' }])}<div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('candado', 36)}</div>
    <h2>Crear PAD</h2><p>Crear y editar el PAD corresponde a los perfiles administradores del PAD: Pregrado (Administrador General, Decano, Coordinador) y Posgrado (Director y Coordinador de Posgrado), según HU-13.</p></div></div>`;
}

async function pintar(cont) {
  const p = f.pad;
  const [pars, programas, facultades, tiposCadi, reglas] = await Promise.all([repo.listar('parametrizaciones', { tipoCampo: 'CADI' }), repo.listar('programas'), repo.listar('facultades'), repo.listar('tiposCadi'), repo.listar('reglas')]);
  const regla = (id) => reglas.find((r) => r.id === id)?.valor;
  OBLIGATORIOS = regla('obligatorios-pad-cadi') || [];
  const perfil = sesion.perfilActivo();
  const amb = perfil.ambito || {};
  const modalidad = p.tipo === 'CADI_POSGRADO' ? 'POSGRADO' : 'PREGRADO';
  const progs = programas.filter((g) => g.nivel === modalidad && (!amb.facultad || g.facultad === amb.facultad) && (!amb.programa || g.id === amb.programa));
  const parsMod = pars.filter((x) => x.modalidad === modalidad);
  const par = pars.find((x) => x.id === p.parametrizacion);
  const lider = p.responsable ? sesion.persona(p.responsable) : null;
  const tarea = p.tipo === 'CADI_POSGRADO' ? 'T_B02' : 'T_B01';
  const desdePar = (campo) => (par && p._precargado?.includes(campo) ? `<span class="chip chip--verde" style="height:20px;font-size:11px">${par.origenDatos === 'ACADEMICO' ? 'tomado de Académico' : 'tomado de la parametrización (CMA)'}</span>` : '');
  const titulo = f.modo === 'crear' ? 'Crear PAD' : `Editar PAD · ${p.campo}`;

  cont.innerHTML = `
    ${ui.migas([{ texto: 'Planeación', ruta: '#/planeacion' }, { texto: titulo }])}
    ${ui.encabezadoCampo({ icono: 'documento', rotulo: 'Campo de Aprendizaje (CADI) · Fase B', titulo,
      chips: [ui.chipDato('Perfil', perfil.rotulo), p.tipo ? ui.chipDato('Tipo', TIPOS[p.tipo]) : '', f.modo === 'editar' ? ui.chipEstado(p.estado) : ''] })}
    <div class="con-lateral"><form id="f-pad" class="pila" novalidate>
      ${f.pendientes.length ? `<div class="aviso aviso--rojo">${icono('alerta', 18)}<div><b>Faltan campos obligatorios (G_B03 → No: mostrar pendientes).</b> El PAD no se registró:<ul style="margin:6px 0 0;padding-left:18px">${f.pendientes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>` : ''}

      <section class="tarjeta">
        <h3 class="tarjeta__titulo">${icono('capas')}Tipo de PAD <span class="mono texto-3" style="font-size:12px">G_B01</span></h3>
        <p class="tarjeta__sub">La selección del tipo es obligatoria y determina el formulario (E1 RF-AG-004; E2 RF-AG-003).</p>
        <div class="rejilla rejilla--2">
          ${ui.opcion({ nombre: 'tipo', valor: 'CADI_PREGRADO', titulo: 'CADI Pregrado', texto: 'Incluye Tipo de CADI', ic: 'birrete', marcada: p.tipo === 'CADI_PREGRADO', deshabilitada: f.modo === 'editar' || !tieneGrupo(ADMIN_PREGRADO), nota: tieneGrupo(ADMIN_PREGRADO) ? '' : 'Pregrado: Administrador General, Decano o Coordinador' })}
          ${ui.opcion({ nombre: 'tipo', valor: 'CADI_POSGRADO', titulo: 'CADI Posgrado', texto: 'Mismos campos sin Tipo de CADI', ic: 'insignia', marcada: p.tipo === 'CADI_POSGRADO', deshabilitada: f.modo === 'editar' || !tieneGrupo(ADMIN_POSGRADO), nota: tieneGrupo(ADMIN_POSGRADO) ? '' : 'Posgrado: Director o Coordinador de Posgrado' })}
        </div>
      </section>

      ${p.tipo ? `
      <section class="tarjeta">
        <h3 class="tarjeta__titulo">${icono('documento')}Información general del CADI <span class="mono texto-3" style="font-size:12px">${tarea}</span></h3>
        <p class="tarjeta__sub">Los datos del PAD semilla de la parametrización se precargan (HU-13 CA4).</p>
        <div class="rejilla rejilla--2">
          <div class="campo"><label class="${obl('parametrizacion')}">${icono('engranaje', 18)}Parametrización</label>
            <select class="control" name="parametrizacion" ${f.modo === 'editar' ? 'disabled' : ''}><option value="">Seleccione…</option>${parsMod.map((x) => `<option value="${esc(x.id)}" ${x.id === p.parametrizacion ? 'selected' : ''}>${esc(x.semilla.codigo)} · ${esc(x.semilla.nombre)}${x.pendienteRegistroAcademico ? ' (pendiente en Académico)' : ''}</option>`).join('')}</select>
            ${parsMod.length ? '' : '<span class="campo__ayuda">No hay parametrizaciones de esta modalidad. Las crea el Administrador CADI.</span>'}</div>
          ${p.tipo === 'CADI_PREGRADO' ? `<div class="campo"><label class="${obl('tipoCadi')}">${icono('capas', 18)}Tipo de CADI ${ui.marca('REQUIERE_VALIDACION', 'Documentado en CMA 1.9 (E1 RF-AG-005); vigencia en CMA 3.0 por validar (F-Q-17)')}</label>
            <select class="control" name="tipoCadi"><option value="">Seleccione…</option>${tiposCadi.map((t) => `<option value="${esc(t.id)}" ${t.id === p.tipoCadi ? 'selected' : ''}>${esc(t.nombre)}</option>`).join('')}</select></div>` : '<div></div>'}
          <div class="campo"><label class="${obl('campo')}">${icono('campo', 18)}Campo de aprendizaje ${desdePar('campo')}</label><input class="control" name="campo" value="${esc(p.campo)}"></div>
          <div class="campo"><label class="${obl('codigo')}">${icono('documento', 18)}Código ${desdePar('codigo')}</label><input class="control" name="codigo" value="${esc(p.codigo)}"></div>
          <div class="campo"><label class="${obl('facultad')}">${icono('birrete', 18)}Facultad ${desdePar('facultad')}</label>
            <select class="control" name="facultad"><option value="">Seleccione…</option>${facultades.filter((x) => !amb.facultad || x.id === amb.facultad).map((x) => `<option value="${esc(x.id)}" ${x.id === p.facultad ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></div>
          <div class="campo"><label class="${obl('programa')}">${icono('birrete', 18)}Programa ${desdePar('programa')}</label>
            <select class="control" name="programa"><option value="">Seleccione…</option>${progs.map((x) => `<option value="${esc(x.id)}" ${x.id === p.programa ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></div>
          <div class="rejilla rejilla--2">
            <div class="campo"><label class="${obl('creditos')}">${icono('base', 18)}Créditos ${desdePar('creditos')}</label>${ui.numero('creditos', p.creditos ?? '', { min: 1, max: 12 })}</div>
            <div class="campo"><label class="${obl('ubicacionSemestral')}">${icono('calendario', 18)}Ubicación semestral ${desdePar('ubicacionSemestral')}</label>${ui.numero('ubicacionSemestral', p.ubicacionSemestral ?? '', { min: 1, max: 12 })}</div>
          </div>
          <div class="campo"><label class="${obl('relacion')}">${icono('sincronizar', 18)}Relación ${ui.marca('INFORMACION_FALTANTE', 'Significado y valores del campo «Relación» no definidos (Q-HU-02)')}</label><input class="control" name="relacion" value="${esc(p.relacion)}" placeholder="Valor de prueba"></div>
          <div class="campo" style="grid-column:1/-1"><label class="${obl('prerrequisitos')}">${icono('nodos', 18)}Prerrequisitos ${desdePar('prerrequisitos')}</label><div id="prerrequisitos"></div></div>
          ${regla('campos-propuestos-m03') ? `
          <div class="campo"><label>Título del PAD ${ui.marca('REQUIERE_VALIDACION', 'Campo del mockup M03 sin respaldo documental (D-05)')}</label><input class="control" name="tituloPad" value="${esc(p.tituloPad)}"></div>
          <div class="campo"><label>Área temática ${ui.marca('REQUIERE_VALIDACION', 'D-05')}</label><input class="control" name="areaTematica" value="${esc(p.areaTematica)}"></div>
          <div class="campo"><label>Duración estimada ${ui.marca('REQUIERE_VALIDACION', 'D-05')}</label><input class="control" name="duracionEstimada" value="${esc(p.duracionEstimada)}"></div>
          <div class="campo"><label>Descripción breve ${ui.marca('REQUIERE_VALIDACION', 'D-05')}</label><input class="control" name="descripcionBreve" value="${esc(p.descripcionBreve)}"></div>` : ''}
        </div>
        ${regla('campos-propuestos-m03') ? '' : `<p class="subtitulo" style="margin-top:12px">Los campos del mockup M03 sin respaldo (Título, Área temática, Duración estimada, Descripción breve) están ocultos; se activan en la consola de depuración (D-05).</p>`}
      </section>

      <section class="tarjeta">
        <h3 class="tarjeta__titulo">${icono('usuarios')}Líder propuesto <span class="mono texto-3" style="font-size:12px">T_B03</span></h3>
        <p class="tarjeta__sub">Profesor Gestor del Conocimiento y el Aprendizaje responsable de la planeación (E1 RF-AG-007; E2 RF-AG-004).</p>
        <div class="campo"><span class="campo__etiqueta ${obl('responsable')}">Líder</span>
          <div class="fila">${lider ? `<span class="multiple__chip" style="height:30px">${esc(lider.nombreCompleto)} <b>(Líder)</b> · ${esc(lider.correo)}<button type="button" id="quitar-lider" aria-label="Quitar líder">${icono('cerrar', 12)}</button></span>` : '<span class="texto-3">Sin líder asignado</span>'}</div></div>
        <div id="buscador" style="margin-top:12px"></div>
      </section>

      <div class="fila" style="justify-content:space-between"><a class="btn btn--suave" href="#/planeacion">Cancelar</a>
        <button class="btn btn--primario btn--grande" data-grupos="${(p.tipo === 'CADI_POSGRADO' ? ADMIN_POSGRADO : ADMIN_PREGRADO).join(',')}">${icono('checkCirculo', 20)}${f.modo === 'crear' ? 'Validar y registrar PAD' : 'Guardar cambios'}</button></div>` : ''}
    </form>
    ${ui.flujoLateral({ titulo: 'Flujo CADI · fase B', proceso: 'CADI_CMA30 · carril Administración del PAD', tareas: TAREAS_B.filter((t) => t.id !== (p.tipo === 'CADI_POSGRADO' ? 'T_B01' : 'T_B02')), actual: !p.tipo ? ['G_B01'] : [tarea, 'T_B03'], hechas: f.hechas })}</div>`;

  const form = cont.querySelector('#f-pad');
  form.querySelectorAll('input[name="tipo"]').forEach((r) => r.addEventListener('change', () => {
    leer(form); f.pad.tipo = r.value; f.pad.parametrizacion = null; f.pad._precargado = []; if (r.value === 'CADI_POSGRADO') f.pad.tipoCadi = null;
    if (!f.hechas.includes('G_B01')) f.hechas.push('G_B01'); pintar(cont);
  }));
  if (!p.tipo) return;
  ui.montarNumeros(form);
  f.chipsPre = ui.montarEntradaChips(form.querySelector('#prerrequisitos'), { valores: p.prerrequisitos || [], placeholder: 'Escriba un prerrequisito y pulse Enter' });
  form.querySelector('[name="parametrizacion"]').addEventListener('change', async (e) => {
    leer(form);
    const x = pars.find((y) => y.id === e.target.value);
    f.pad.parametrizacion = e.target.value || null;
    if (x) {
      const g = programas.find((y) => y.id === x.semilla.programa);
      Object.assign(f.pad, { campo: x.semilla.nombre, codigo: x.semilla.codigo, programa: x.semilla.programa, facultad: g?.facultad, creditos: x.semilla.creditos, ubicacionSemestral: x.semilla.ubicacionSemestral, prerrequisitos: [...(x.semilla.prerrequisitos || [])] });
      f.pad._precargado = ['campo', 'codigo', 'programa', 'facultad', 'creditos', 'ubicacionSemestral', 'prerrequisitos'];
    }
    pintar(cont);
  });
  form.querySelector('[name="programa"]').addEventListener('change', (e) => {
    const g = programas.find((y) => y.id === e.target.value);
    if (g) form.querySelector('[name="facultad"]').value = g.facultad;
  });
  form.querySelector('#quitar-lider')?.addEventListener('click', () => { leer(form); f.pad.responsable = null; f.pad.responsables = []; pintar(cont); });
  montarBuscadorLider(form.querySelector('#buscador'), {
    alSeleccionar: (per) => {
      leer(form);
      const hoy = ahora();
      f.pad.responsable = per.id; f.pad.fechaAsignacion = hoy;
      f.pad.responsables = [{ persona: per.id, rol: 'Líder', correo: per.correo, fechaAsignacion: hoy }];
      if (!f.hechas.includes('T_B03')) f.hechas.push('T_B03');
      ui.toast(`Líder asignado: ${per.nombreCompleto}`);
      pintar(cont);
    },
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); enviar(form, cont, regla('obligatorios-pad-cadi') || []); });
}

let OBLIGATORIOS = []; // data/catalogos/reglas.json → obligatorios-pad-cadi
function obl(campo) { return OBLIGATORIOS.includes(campo) && !(campo === 'tipoCadi' && f.pad.tipo === 'CADI_POSGRADO') ? 'obligatorio' : ''; }

function leer(form) {
  const d = Object.fromEntries(new FormData(form));
  for (const k of ['tipoCadi', 'campo', 'codigo', 'facultad', 'programa', 'relacion', 'tituloPad', 'areaTematica', 'duracionEstimada', 'descripcionBreve']) if (k in d) f.pad[k] = d[k].trim() || null;
  for (const k of ['creditos', 'ubicacionSemestral']) if (k in d) f.pad[k] = d[k] === '' ? null : Number(d[k]);
  if (f.chipsPre) f.pad.prerrequisitos = f.chipsPre.valores();
}

async function enviar(form, cont, obligatorios) {
  leer(form);
  const perfil = sesion.perfilActivo();
  const lista = obligatorios.filter((c) => !(c === 'tipoCadi' && f.pad.tipo === 'CADI_POSGRADO')).filter((c) => !(f.modo === 'editar' && c === 'parametrizacion' && !f.pad.parametrizacion))
    .map((c) => ({ campo: c, etiqueta: ETIQUETAS[c] || c }));
  const v = validarObligatoriosPad(f.pad, lista); // T_B04
  if (!f.hechas.includes('T_B04')) f.hechas.push('T_B04');
  if (!v.valido) { f.pendientes = v.pendientes; ui.toast(`Faltan ${v.pendientes.length} campo(s) obligatorio(s).`, 'error'); pintar(cont); window.scrollTo(0, 0); return; }
  f.pendientes = [];
  const { _precargado, ...pad } = f.pad;
  if (f.modo === 'editar') {
    await repo.guardar('pads', pad);
    ui.toast('Cambios guardados.');
    navegar(`#/planeacion?nuevo=${pad.id}`);
    return;
  }
  const r = await registrarPad({ ...pad, informacionDiligenciada: false, valorPrueba: true }, perfil); // T_B05
  if (!r.ok) { ui.toast(r.motivo, 'error', 6000); return; }
  await notificar(pad.responsable, `Se le asignó el PAD ${pad.campo} para su planeación`, { tipo: 'ASIGNACION_PAD', pad: r.registro.id }); // T_B06
  ui.toast(`PAD registrado «En edición» y notificado a ${sesion.persona(pad.responsable)?.nombreCompleto}.`, 'ok', 5000);
  f = null;
  navegar(`#/planeacion?nuevo=${r.registro.id}`);
}

