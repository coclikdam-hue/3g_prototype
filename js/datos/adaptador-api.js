/**
 * Adaptador API [PROPUESTA TÉCNICA] (HU-01 CA4).
 * Misma interfaz que adaptador-json.js. Está vacío a propósito: la interfaz técnica con
 * Academusoft, CGCA, Moodle y el backend del CMA no está documentada (Q-5.1-01, Q-5.1-02).
 * Para activarlo: en js/config.js cambie `adaptador: 'json'` por `adaptador: 'api'` y defina `urlApi`.
 */
const pendiente = (metodo) => {
  throw new Error(`adaptador-api.${metodo}() sin implementar: interfaz técnica pendiente (Q-5.1-01).`);
};

/** Prepara la conexión (autenticación, descubrimiento de servicios). */
export async function iniciar() { pendiente('iniciar'); }
/** GET {urlApi}/{entidad}?filtros → arreglo de registros con metadatos (P7 7.2.1). */
export async function listar(entidad, filtros) { pendiente('listar'); }
/** GET {urlApi}/{entidad}/{id} → registro o null. */
export async function obtener(entidad, id) { pendiente('obtener'); }
/** PUT/POST {urlApi}/{entidad} → registro guardado. */
export async function guardar(entidad, registro) { pendiente('guardar'); }
/** DELETE {urlApi}/{entidad}/{id} → booleano. */
export async function eliminar(entidad, id) { pendiente('eliminar'); }
/** Documento no tabular (por ejemplo textos de inicio). */
export function documento(nombre) { pendiente('documento'); }
export function definiciones() { return {}; }
export function entidadesModificadas() { return []; }
export function restablecer() {}
export function escenarios() { return []; }
export async function leerEscenario() { pendiente('leerEscenario'); }
