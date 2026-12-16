/** Enrutador por hash (#/inicio, #/campos/:id/planeacion/…) [PROPUESTA TÉCNICA]. */
const rutas = [];
let alNavegar = () => {};

/** patron: '/campos/:id/planeacion' */
export function ruta(patron, vista, opciones = {}) {
  const claves = [];
  const re = new RegExp('^' + patron.replace(/\/:([^/]+)/g, (_, k) => { claves.push(k); return '/([^/]+)'; }) + '/?$');
  rutas.push({ patron, re, claves, vista, ...opciones });
}

export function resolver(hash = location.hash) {
  const camino = (hash.replace(/^#/, '') || '/inicio').split('?')[0];
  for (const r of rutas) {
    const m = camino.match(r.re);
    if (m) {
      const query = Object.fromEntries(new URLSearchParams(hash.split('?')[1] || ''));
      return { ...r, camino, query, params: { ...Object.fromEntries(r.claves.map((k, i) => [k, decodeURIComponent(m[i + 1])])), query } };
    }
  }
  return null;
}

export function iniciar(fn) {
  alNavegar = fn;
  window.addEventListener('hashchange', () => alNavegar(resolver()));
  alNavegar(resolver());
}
export const navegar = (hash) => { if (location.hash === hash) alNavegar(resolver()); else location.hash = hash; };
export const refrescar = () => alNavegar(resolver());
