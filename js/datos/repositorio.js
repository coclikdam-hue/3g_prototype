/**
 * Repositorio único de datos (HU-01 CA2) [PROPUESTA TÉCNICA].
 * Las vistas y servicios SOLO acceden a datos por este módulo. El adaptador se elige en js/config.js.
 * Al guardar se completan los metadatos mínimos de P7 7.2.1 (id, idOrigen, fuente, estado,
 * fechaCreacion, fechaActualizacion, usuarioActualizacion).
 */
import { config, almacen } from '../config.js';
import * as adaptadorJson from './adaptador-json.js';
import * as adaptadorApi from './adaptador-api.js';
import { ahora } from '../nucleo/util.js';

const adaptadores = { json: adaptadorJson, api: adaptadorApi };
const adaptador = adaptadores[config.adaptador];
if (!adaptador) throw new Error(`Adaptador desconocido: ${config.adaptador}`);

let usuarioActual = () => 'sistema';
/** La sesión indica quién hace los cambios (persona del perfil activo). */
export function definirUsuario(fn) { usuarioActual = fn; }

const oyentes = new Set();
const avisar = (entidad, registro, accion) => oyentes.forEach((f) => f({ entidad, registro, accion }));
/** Suscripción a cambios de datos (para refrescar chips, campana, etc.). */
export function alCambiar(fn) { oyentes.add(fn); return () => oyentes.delete(fn); }

export const iniciar = () => adaptador.iniciar();
export const listar = (entidad, filtros) => adaptador.listar(entidad, filtros);
export const obtener = (entidad, id) => adaptador.obtener(entidad, id);
export const documento = (nombre) => adaptador.documento(nombre);
export const definiciones = () => adaptador.definiciones();
export const entidadesModificadas = () => adaptador.entidadesModificadas();

function nuevoId(entidad) {
  const pref = adaptador.definiciones()[entidad]?.prefijo || entidad.slice(0, 3);
  return `${pref}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/**
 * Registro de ediciones de PAD y planeaciones para el reporte «Historial de estados» (E2 RF-CMA-REP-005,
 * número de ediciones) [PROPUESTA TÉCNICA]. Se guarda junto con los datos de la sesión y se borra al restablecer.
 */
const ENTIDADES_EDICION = ['pads', 'planeaciones', 'planeacionesCac'];
const CLAVE_EDICIONES = `${config.prefijoAlmacen}datos:_ediciones`;
function registrarEdicion(entidad, r, accion) {
  try {
    const lista = JSON.parse(almacen.get(CLAVE_EDICIONES) || '[]');
    lista.push({ entidad, id: r.id, pad: entidad === 'pads' ? r.id : r.pad, accion, fecha: r.fechaActualizacion, usuario: r.usuarioActualizacion });
    almacen.set(CLAVE_EDICIONES, JSON.stringify(lista.slice(-1000)));
  } catch { /* almacenamiento no disponible */ }
}
/** Ediciones registradas en la sesión de demostración. */
export function ediciones() {
  try { return JSON.parse(almacen.get(CLAVE_EDICIONES) || '[]'); } catch { return []; }
}

export async function guardar(entidad, registro) {
  const existe = registro.id ? await adaptador.obtener(entidad, registro.id) : null;
  const r = {
    idOrigen: null, fuente: 'CMA', estado: 'ACTIVO',
    ...(existe || {}), ...registro,
    id: registro.id || nuevoId(entidad),
    fechaCreacion: existe?.fechaCreacion || registro.fechaCreacion || ahora(),
    fechaActualizacion: ahora(),
    usuarioActualizacion: usuarioActual(),
  };
  const guardado = await adaptador.guardar(entidad, r);
  if (ENTIDADES_EDICION.includes(entidad)) registrarEdicion(entidad, guardado, existe ? 'actualizar' : 'crear');
  avisar(entidad, guardado, existe ? 'actualizar' : 'crear');
  return guardado;
}

export async function eliminar(entidad, id) {
  const ok = await adaptador.eliminar(entidad, id);
  if (ok) avisar(entidad, { id }, 'eliminar');
  return ok;
}

/** Borra lo guardado en la sesión y recarga los JSON originales (HU-01 CA6). */
export function restablecer() {
  adaptador.restablecer();
  location.reload();
}

export const escenarios = () => adaptador.escenarios();

/**
 * Carga un escenario de demostración [PROPUESTA TÉCNICA]: cada registro del escenario se fusiona
 * con el registro del mismo id (o se crea). Se deshace con «Restablecer datos de demostración».
 */
export async function cargarEscenario(id) {
  const esc = await adaptador.leerEscenario(id);
  // «eliminar»: [{ entidad, filtros }]; un filtro { distinto: v } excluye ese valor.
  for (const { entidad, filtros } of esc.eliminar || []) {
    const f = Object.fromEntries(Object.entries(filtros || {}).map(([k, v]) => [k, v && typeof v === 'object' && 'distinto' in v ? (x) => x !== v.distinto : v]));
    for (const r of await adaptador.listar(entidad, f)) await eliminar(entidad, r.id);
  }
  for (const [entidad, registros] of Object.entries(esc.cambios || {})) {
    for (const r of registros) {
      const existe = await adaptador.obtener(entidad, r.id);
      await guardar(entidad, { ...(existe || {}), ...r });
    }
  }
  return esc;
}

export const nombreAdaptador = config.adaptador;
