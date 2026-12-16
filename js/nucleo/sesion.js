/**
 * Sesión simulada y perfil activo (HU-04) [PROPUESTA TÉCNICA].
 * Simula el ingreso con cuenta institucional (E7 00:02:37). El perfil se conserva al recargar (CA6).
 */
import * as repo from '../datos/repositorio.js';
import { config, almacen } from '../config.js';

const CLAVE = `${config.prefijoAlmacen}perfil`;
let perfiles = [];
let personas = [];
let activo = null;
const oyentes = new Set();

export async function iniciar() {
  perfiles = await repo.listar('perfiles');
  personas = await repo.listar('funcionarios');
  const doc = repo.documento('perfiles');
  const guardado = almacen.get(CLAVE);
  activo = perfiles.find((p) => p.id === guardado) || perfiles.find((p) => p.id === doc?.perfilInicial) || perfiles[0];
  repo.definirUsuario(() => activo?.persona || 'sistema');
}

export const listaPerfiles = () => perfiles;
export const perfilActivo = () => activo;
export const persona = (id) => personas.find((p) => p.id === id) || null;
export const personaActiva = () => persona(activo?.persona);

export function cambiarPerfil(id) {
  const p = perfiles.find((x) => x.id === id);
  if (!p) return;
  activo = p;
  almacen.set(CLAVE, id);
  oyentes.forEach((f) => f(p));
}
export function alCambiarPerfil(fn) { oyentes.add(fn); return () => oyentes.delete(fn); }
