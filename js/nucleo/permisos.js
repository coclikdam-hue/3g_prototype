/**
 * Permisos por perfil (HU-04 CA2–CA5) [PROPUESTA TÉCNICA; matriz pendiente Q-1.2-10].
 * Cada acción de pantalla declara su grupo candidato con el atributo data-grupos="G1,G2".
 * Si el perfil activo no lo tiene, el control se deshabilita con el motivo (o se oculta con
 * data-sin-permiso="ocultar").
 */
import { perfilActivo } from './sesion.js';

export const GRUPO_SISTEMA = 'Sistema';

export function tieneGrupo(grupos) {
  const p = perfilActivo();
  if (!p) return false;
  const lista = Array.isArray(grupos) ? grupos : String(grupos).split(',').map((s) => s.trim());
  return lista.includes(p.grupo);
}

export const puedeMenu = (idMenu) => !!perfilActivo()?.menu?.includes(idMenu);

/** Coordinadores (reglas 3 y 5): consultan y gestionan, pero no cambian estados. */
export const puedeCambiarEstados = () => !!perfilActivo()?.cambiaEstados;

/** Aplica data-grupos a todos los controles dentro de `raiz`. */
export function aplicarPermisos(raiz = document) {
  const p = perfilActivo();
  raiz.querySelectorAll('[data-grupos]').forEach((el) => {
    const ok = tieneGrupo(el.dataset.grupos);
    const motivo = `Acción reservada para: ${el.dataset.grupos.split(',').join(', ')}. Perfil activo: ${p?.rotulo || '—'}.`;
    if (el.dataset.sinPermiso === 'ocultar') { el.hidden = !ok; return; }
    el.toggleAttribute('disabled', !ok);
    el.classList.toggle('sin-permiso', !ok);
    if (!ok) el.title = motivo; else if (el.title === motivo) el.removeAttribute('title');
  });
}

/**
 * Alcance de datos por perfil (CA5): el Decano ve solo su facultad; Director y Coordinador de
 * Posgrado solo Posgrado; el coordinador de programa su programa; el gestor sus propios campos.
 */
export function filtrarPorAmbito(registros) {
  const p = perfilActivo();
  if (!p) return [];
  const a = p.ambito || {};
  return registros.filter((r) => {
    if (p.grupo === 'GestorConocimiento' || p.grupo === 'ResponsableCAI' || p.grupo === 'LiderCAC') return r.responsable === p.persona;
    if (a.nivel === 'POSGRADO' && !String(r.tipo || '').endsWith('POSGRADO')) return false;
    if (a.facultad && r.facultad && r.facultad !== a.facultad) return false;
    if (a.programa && r.programa && r.programa !== a.programa) return false;
    return true;
  });
}
