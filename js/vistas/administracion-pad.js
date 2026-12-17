/**
 * Administración del PAD: listado por perfil (HU-12) con acciones según perfil y estado.
 * E2 RF-AG-001, 002, 006, 010 a 013; reglas 1–7 (p. 9–10).
 * Matriz de acciones por rol y estado: [PROPUESTA TÉCNICA] pendiente Q-1.2-10.
 */
import * as repo from '../datos/repositorio.js';
import * as sesion from '../nucleo/sesion.js';
import { filtrarPorAmbito, tieneGrupo, aplicarPermisos } from '../nucleo/permisos.js';
import * as motor from '../flujo/maquina-estados.js';
import { esc, fmtFecha, ahora } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { verBitacora } from './depuracion.js';

export const ADMIN_PAD = ['AdministradorGeneral', 'AdministradorDecano', 'CoordinadorPrograma', 'AdministradorDirectorPosgrado', 'CoordinadorPosgrado'];
export const ADMIN_PREGRADO = ['AdministradorGeneral', 'AdministradorDecano', 'CoordinadorPrograma'];
export const ADMIN_POSGRADO = ['AdministradorDirectorPosgrado', 'CoordinadorPosgrado'];
const REVISORES = ['RevisorFacultad', 'RevisorPosgrados', 'RevisorEFAD'];
export const TIPOS = { CADI_PREGRADO: 'CADI Pregrado', CADI_POSGRADO: 'CADI Posgrado' };

/** Grupos que administran un PAD según su tipo (HU-13: Pregrado / Posgrado). */
export const gruposAdmin = (pad) => (pad.tipo === 'CADI_POSGRADO' ? ADMIN_POSGRADO : ADMIN_PREGRADO);

export async function render(cont, { query = {} } = {}) {
  const perfil = sesion.perfilActivo();
  const [todos, programas, estados, tiposCadi] = await Promise.all([repo.listar('pads', { tipoCampo: 'CADI' }), repo.listar('programas'), repo.listar('estados'), repo.listar('tiposCadi')]);
  const pads = filtrarPorAmbito(todos);
  const prog = (id) => programas.find((p) => p.id === id)?.nombre || id || '—';
  const esAdmin = tieneGrupo(ADMIN_PAD);
  cont.innerHTML = `
    ${ui.migas([{ texto: 'Planeación' }])}
    ${ui.encabezadoCampo({ icono: 'calendario', rotulo: 'Planes de Aprendizaje Digital (PAD)', titulo: 'Administración del PAD',
      subtitulo: esAdmin ? 'PAD de su ámbito con estado, responsable y fechas' : 'PAD visibles para su perfil',
      chips: [ui.chipDato('Perfil', perfil.rotulo), ui.chipDato('PAD en su ámbito', `${pads.length} de ${todos.length}`), ui.marca('PROPUESTA_TECNICA', 'Acciones por rol y estado pendientes de validación (Q-1.2-10)')],
      acciones: `<a class="btn btn--primario" href="#/planeacion/nuevo" data-grupos="${ADMIN_PAD.join(',')}" data-sin-permiso="ocultar">${icono('mas', 18)}Crear PAD</a>` })}
    ${ambitoTexto(perfil)}
    <div class="tarjeta"><div id="tabla-pad"></div></div>`;
  const filas = pads.map((p) => ({ ...p, nombrePrograma: prog(p.programa), nombreResponsable: sesion.persona(p.responsable)?.nombreCompleto || '—', tipoTexto: TIPOS[p.tipo] || p.tipo }));
  ui.montarTabla(cont.querySelector('#tabla-pad'), {
    busqueda: { campos: ['campo', 'codigo', 'nombreResponsable'], placeholder: 'Buscar por nombre, código o responsable…' },
    filtros: [
      { id: 'estado', etiqueta: 'Estado', opciones: estados.filter((e) => e.activo).map((e) => ({ valor: e.codigo, texto: e.nombre })) },
      { id: 'tipo', etiqueta: 'Tipo', opciones: Object.entries(TIPOS).map(([v, t]) => ({ valor: v, texto: t })) },
      { id: 'programa', etiqueta: 'Programa', opciones: [...new Set(pads.map((p) => p.programa))].map((v) => ({ valor: v, texto: prog(v) })) },
    ],
    columnas: [
      { id: 'estado', titulo: 'Estado', ordenable: true, render: (f) => ui.chipEstado(f.estado) },
      { id: 'campo', titulo: 'Nombre', ordenable: true, render: (f) => `<b>${esc(f.campo)}</b>${f.valorPrueba ? ` ${ui.marca('PROPUESTA_TECNICA', 'Registro de prueba')}` : ''}` },
      { id: 'codigo', titulo: 'Código', ordenable: true },
      { id: 'nombrePrograma', titulo: 'Programa', ordenable: true },
      { id: 'tipoTexto', titulo: 'Tipo', ordenable: true, render: (f) => `${esc(f.tipoTexto)}${f.tipoCadi ? `<div class="texto-3" style="font-size:12px">${esc(tiposCadi.find((t) => t.id === f.tipoCadi)?.nombre || f.tipoCadi)}</div>` : ''}` },
      { id: 'nombreResponsable', titulo: 'Responsable', ordenable: true },
      { id: 'fechaAsignacion', titulo: 'Asignación', ordenable: true, render: (f) => fmtFecha(f.fechaAsignacion, false) },
      { id: 'fechaActualizacion', titulo: 'Último cambio', ordenable: true, render: (f) => fmtFecha(f.fechaActualizacion) },
      { id: 'acciones', titulo: 'Acciones', render: (f) => acciones(f) },
    ],
    filas,
    claseFila: (f) => (f.id === query.nuevo ? 'fila-nueva' : ''),
    vacio: 'No hay PAD en el ámbito del perfil activo',
    alPintar: (tb) => { aplicarPermisos(tb); conectarAcciones(tb, cont); },
  });
}

function ambitoTexto(p) {
  const a = p.ambito || {};
  const t = {
    AdministradorDecano: 'Como Decano solo ve los CADI de su facultad (E2 regla 2).',
    CoordinadorPrograma: 'Como Coordinador consulta y gestiona los PAD de su programa, sin cambiar estados (E2 regla 3).',
    AdministradorDirectorPosgrado: 'Como Director de Posgrado solo ve los CADI de Posgrado y puede cambiar estados (E2 regla 4).',
    CoordinadorPosgrado: 'Como Coordinador de Posgrado solo ve los CADI de Posgrado, sin cambiar estados (E2 regla 5).',
    GestorConocimiento: 'Como Gestor del Conocimiento ve los PAD en los que es responsable.',
  }[p.grupo];
  return t ? `<div style="margin-bottom:16px">${ui.aviso(esc(t) + (a.facultad ? ` <span class="texto-3">(ámbito de prueba: ${esc(a.facultad)}${a.programa ? ` / ${esc(a.programa)}` : ''})</span>` : ''))}</div>` : '';
}

/** CA4: acciones por perfil y estado. */
function acciones(f) {
  const g = gruposAdmin(f).join(',');
  const editable = motor.esEditable(f.estado);
  const cambia = sesion.perfilActivo()?.cambiaEstados;
  return `<div class="acciones">
    ${editable ? ui.accion('lapiz', 'Editar', `data-editar="${esc(f.id)}" data-grupos="${g}"`) : ui.accion('lapiz', `Editar: no disponible en estado «${motor.estado(f.estado)?.nombre}»`, 'disabled')}
    ${ui.accion('usuarios', 'Responsables', `data-responsables="${esc(f.id)}"`)}
    ${tieneGrupo(REVISORES) ? ui.accion('lupa', 'Revisar (HU-40)', `data-revisar="${esc(f.id)}"`) : ''}
    ${ui.accion('sincronizar', cambia ? 'Gestionar estado' : 'Gestionar estado: su perfil no cambia estados (E2 reglas 3 y 5)', `data-estado="${esc(f.id)}" ${cambia && tieneGrupo(ADMIN_PAD) ? '' : 'disabled'}`)}
    ${ui.accion('historial', 'Versiones (bitácora)', `data-versiones="${esc(f.id)}"`)}
    ${ui.accion('documento', 'Descargar PDF de la planeación (HU-39)', `data-pdf="${esc(f.id)}"`)}
    ${ui.accion('libro', 'Descargar recursos: se construye con los recursos de la Fase 2 (HU-29)', 'disabled')}
    ${f.informacionDiligenciada ? ui.accion('papelera', 'Eliminar: solo se permite si el PAD no tiene información diligenciada (RF-AG-013)', 'disabled').replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')
      : ui.accion('papelera', 'Eliminar', `data-eliminar="${esc(f.id)}" data-grupos="${g}"`).replace('class="btn-accion"', 'class="btn-accion btn-accion--peligro"')}
  </div>`;
}

function conectarAcciones(tb, cont) {
  tb.querySelectorAll('[data-revisar]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/campos/${b.dataset.revisar}/revision`; }));
  tb.querySelectorAll('[data-pdf]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/campos/${b.dataset.pdf}/documento`; }));
  tb.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/planeacion/${b.dataset.editar}/editar`; }));
  tb.querySelectorAll('[data-responsables]').forEach((b) => b.addEventListener('click', () => responsables(b.dataset.responsables, cont)));
  tb.querySelectorAll('[data-versiones]').forEach((b) => b.addEventListener('click', async () => verBitacora(await repo.obtener('pads', b.dataset.versiones))));
  tb.querySelectorAll('[data-estado]').forEach((b) => b.addEventListener('click', () => gestionarEstado(b.dataset.estado, cont)));
  tb.querySelectorAll('[data-eliminar]').forEach((b) => b.addEventListener('click', () => eliminar(b.dataset.eliminar, cont)));
}

/** RF-AG-006 (consultar) y RF-AG-007 (editar responsables). */
async function responsables(id, cont) {
  const pad = await repo.obtener('pads', id);
  const puedeEditar = tieneGrupo(gruposAdmin(pad)) && motor.esEditable(pad.estado);
  const m = ui.modal({ titulo: `Responsables · ${pad.campo}`, ancho: true, cuerpo: `
    <div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Rol</th><th>Número de documento</th><th>Nombre</th><th>Correo institucional</th><th>Fecha de asignación</th></tr></thead><tbody>
    ${(pad.responsables || []).map((r) => { const p = sesion.persona(r.persona); return `<tr><td>${ui.chip(r.rol, 'verde-claro')}</td><td class="mono">${esc(p?.documento)}</td><td>${esc(p?.nombreCompleto)}</td><td>${esc(r.correo || p?.correo)}</td><td>${fmtFecha(r.fechaAsignacion)}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="subtitulo" style="margin-top:8px">${ui.datoSimulado('Fuente de personas')} Documentos y correos de prueba.</p>
    ${puedeEditar ? `<h4 style="margin:18px 0 8px">Cambiar el líder ${ui.marca('DOCUMENTADO', 'E1 RF-AG-007; E2 RF-AG-007')}</h4><div id="buscador-lider"></div>`
      : `<div style="margin-top:14px">${ui.aviso(tieneGrupo(gruposAdmin(pad)) ? 'Los responsables solo se editan con el PAD en un estado editable.' : 'Su perfil puede consultar, pero no editar los responsables.', '', 'info')}</div>`}` });
  if (!puedeEditar) return;
  const { montarBuscadorLider } = await import('./pad-formulario.js');
  montarBuscadorLider(m.elemento.querySelector('#buscador-lider'), {
    alSeleccionar: async (per) => {
      const hoy = ahora();
      await repo.guardar('pads', { ...pad, responsable: per.id, fechaAsignacion: hoy, responsables: [{ persona: per.id, rol: 'Líder', correo: per.correo, fechaAsignacion: hoy }] });
      ui.toast(`Nuevo líder: ${per.nombreCompleto}.`);
      m.cerrar(); render(cont);
    },
  });
}

async function gestionarEstado(id, cont) {
  const pad = await repo.obtener('pads', id);
  const perfil = sesion.perfilActivo();
  const trans = motor.transicionesDisponibles(pad, perfil);
  const m = ui.modal({ titulo: `Gestionar estado · ${pad.campo}`, cuerpo: `
    <p>Estado actual: ${ui.chipEstado(pad.estado)}</p>
    <div class="campo" style="margin:12px 0"><label>Comentario para la bitácora</label><input class="control" id="coment"></div>
    <div class="pila" style="gap:8px">${trans.length ? trans.map((t) => `<div class="fila fila--entre" style="padding:8px 10px;border:1px solid var(--borde);border-radius:10px">
      <div><b>${esc(t.nombre)}</b> → ${ui.chipEstado(t.a)}<div class="texto-3" style="font-size:12px">${esc(t.tareas)}${t.motivo ? ` · <span style="color:var(--rojo-700)">${esc(t.motivo)}</span>` : ''}</div></div>
      <button class="btn btn--sm btn--primario" data-a="${esc(t.a)}" ${t.motivo ? 'disabled' : ''}>Aplicar</button></div>`).join('') : ui.aviso('No hay transiciones documentadas desde este estado.')}</div>
    <p class="subtitulo" style="margin-top:12px">${ui.marca('PROPUESTA_TECNICA', 'Transiciones de la sección 2.5')} Las revisiones y aprobaciones se hacen desde las bandejas (Incremento 5).</p>` });
  m.elemento.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', async () => {
    const r = await motor.cambiarEstado(pad, b.dataset.a, perfil, { comentario: m.elemento.querySelector('#coment').value });
    ui.toast(r.ok ? `Estado: ${motor.estado(b.dataset.a).nombre}` : r.motivo, r.ok ? 'ok' : 'error', 6000);
    if (r.ok) { m.cerrar(); render(cont); }
  }));
}

/** RF-AG-013 / regla 7: solo se elimina un PAD sin información diligenciada. */
async function eliminar(id, cont) {
  const pad = await repo.obtener('pads', id);
  const m = ui.modal({ titulo: 'Eliminar PAD', cuerpo: `<p>Se eliminará el PAD <b>${esc(pad.campo)}</b> (${esc(pad.codigo)}). No tiene información diligenciada (RF-AG-013).</p><p class="texto-3">En el prototipo se puede recuperar con «Restablecer datos de demostración».</p>`,
    pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--peligro" id="ok-el">Eliminar</button>' });
  m.elemento.querySelector('#ok-el').addEventListener('click', async () => {
    const perfil = sesion.perfilActivo();
    await repo.eliminar('pads', id);
    await repo.guardar('bitacora', { pad: id, estadoAnterior: pad.estado, estadoNuevo: null, perfil: perfil.grupo, persona: perfil.persona, fecha: ahora(), comentario: 'PAD eliminado sin información diligenciada (RF-AG-013)' });
    ui.toast('PAD eliminado.'); m.cerrar(); render(cont);
  });
}
