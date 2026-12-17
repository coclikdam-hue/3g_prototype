/**
 * Adaptador JSON [PROPUESTA TÉCNICA] (HU-01 CA3).
 * Lee los archivos de /data según data/manifiesto.json y guarda los cambios de la sesión en
 * localStorage. Los archivos originales nunca se modifican.
 */
import { config, almacen } from '../config.js';

const cache = new Map();         // entidad -> arreglo de registros
let manifiesto = null;
const docs = new Map();          // documentos sueltos (textos)

const claveAlmacen = (entidad) => `${config.prefijoAlmacen}datos:${entidad}`;

async function leerJson(ruta) {
  const r = await fetch(`${config.rutaDatos}/${ruta}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`No se pudo leer ${ruta} (${r.status})`);
  return r.json();
}

export async function iniciar() {
  manifiesto = await leerJson('manifiesto.json');
  const archivos = new Map();
  const entradas = Object.entries(manifiesto.entidades);
  // Una entidad puede venir de un archivo («archivo») o de varios («archivos», un registro u
  // arreglo por archivo; p. ej. data/cma/planeaciones/pad-0018.json).
  const rutas = (def) => def.archivos || [def.archivo];
  entradas.forEach(([, def]) => rutas(def).forEach((r) => {
    if (!archivos.has(r)) archivos.set(r, leerJson(r));
  }));
  for (const [entidad, def] of entradas) {
    const guardado = almacen.get(claveAlmacen(entidad));
    if (guardado) { cache.set(entidad, JSON.parse(guardado)); continue; }
    if (def.archivos) {
      const partes = await Promise.all(def.archivos.map((r) => archivos.get(r)));
      cache.set(entidad, structuredClone(partes.flat()));
      continue;
    }
    const contenido = await archivos.get(def.archivo);
    cache.set(entidad, structuredClone(def.clave ? contenido[def.clave] : contenido));
  }
  for (const [nombre, ruta] of Object.entries(manifiesto.documentos || {})) {
    docs.set(nombre, await leerJson(ruta));
  }
  // Documento completo de perfiles (incluye perfilInicial)
  docs.set('perfiles', await archivos.get(manifiesto.entidades.perfiles.archivo));
}

function persistir(entidad) {
  almacen.set(claveAlmacen(entidad), JSON.stringify(cache.get(entidad)));
}

function coincide(reg, filtros) {
  return Object.entries(filtros || {}).every(([k, v]) => {
    if (typeof v === 'function') return v(reg[k], reg);
    if (Array.isArray(v)) return v.includes(reg[k]);
    return reg[k] === v;
  });
}

export async function listar(entidad, filtros) {
  if (!cache.has(entidad)) throw new Error(`Entidad no registrada en el manifiesto: ${entidad}`);
  return structuredClone(cache.get(entidad).filter((r) => coincide(r, filtros)));
}

export async function obtener(entidad, id) {
  const r = (cache.get(entidad) || []).find((x) => x.id === id);
  return r ? structuredClone(r) : null;
}

export async function guardar(entidad, registro) {
  const lista = cache.get(entidad);
  if (!lista) throw new Error(`Entidad no registrada en el manifiesto: ${entidad}`);
  const i = lista.findIndex((x) => x.id === registro.id);
  if (i >= 0) lista[i] = structuredClone(registro); else lista.push(structuredClone(registro));
  persistir(entidad);
  return structuredClone(registro);
}

export async function eliminar(entidad, id) {
  const lista = cache.get(entidad) || [];
  const i = lista.findIndex((x) => x.id === id);
  if (i < 0) return false;
  lista.splice(i, 1);
  persistir(entidad);
  return true;
}

export function documento(nombre) { return structuredClone(docs.get(nombre)); }

export function definiciones() { return structuredClone(manifiesto?.entidades || {}); }

export function entidadesModificadas() {
  return [...cache.keys()].filter((e) => almacen.get(claveAlmacen(e)) !== null);
}

/** Escenarios de demostración declarados en el manifiesto (sección 2.1, data/escenarios). */
export function escenarios() { return structuredClone(manifiesto?.escenarios || []); }
export async function leerEscenario(id) {
  const e = (manifiesto?.escenarios || []).find((x) => x.id === id);
  if (!e) throw new Error(`Escenario no registrado en el manifiesto: ${id}`);
  return leerJson(e.archivo);
}

export function restablecer() {
  almacen.keys()
    .filter((k) => k.startsWith(`${config.prefijoAlmacen}datos:`))
    .forEach((k) => almacen.remove(k));
}
