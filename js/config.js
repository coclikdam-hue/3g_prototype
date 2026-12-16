/**
 * Configuración del prototipo CMA 3.0 [PROPUESTA TÉCNICA].
 * Cambiar `adaptador` de "json" a "api" selecciona la implementación de js/datos/adaptador-api.js
 * sin modificar las vistas (HU-01 CA4).
 */
export const config = {
  adaptador: 'json',            // "json" | "api"
  rutaDatos: './data',
  persistencia: 'localStorage', // los cambios de la sesión no modifican los JSON originales
  prefijoAlmacen: 'cma3:',
  periodoPrueba: '2026-1',
  demoraSimuladaMs: 400,        // demora de las consultas a sistemas externos simulados (HU-07 CA2)
  forzarErrorIntegracion: false, // interruptor de depuración (HU-07 CA4); se puede cambiar en #/depuracion
  urlApi: '',                    // para el adaptador API (sin definir: Q-5.1-01)
};

/** Acceso seguro a localStorage: si el navegador lo bloquea, la sesión funciona en memoria. */
const memoria = new Map();
const ls = (() => { try { const k = '__cma3__'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch { return null; } })();
export const almacen = {
  get: (k) => (ls ? ls.getItem(k) : memoria.get(k) ?? null),
  set: (k, v) => { try { ls ? ls.setItem(k, v) : memoria.set(k, v); } catch { memoria.set(k, v); } },
  remove: (k) => { ls ? ls.removeItem(k) : memoria.delete(k); },
  keys: () => (ls ? Object.keys(ls) : [...memoria.keys()]),
};
