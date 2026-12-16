/**
 * Simulación de sistemas externos (HU-07) [PROPUESTA TÉCNICA].
 * Demora configurable (CA2) e interruptor para forzar errores de integración (CA4).
 */
import { config, almacen } from '../config.js';
import { ahora } from '../nucleo/util.js';

const CLAVE = `${config.prefijoAlmacen}depuracion`;
const leer = () => { try { return JSON.parse(almacen.get(CLAVE)) || {}; } catch { return {}; } };

export function ajustes() {
  const a = leer();
  return { demoraMs: a.demoraMs ?? config.demoraSimuladaMs, forzarError: a.forzarError ?? config.forzarErrorIntegracion };
}
export function definirAjustes(cambios) {
  almacen.set(CLAVE, JSON.stringify({ ...ajustes(), ...cambios }));
}

export class ErrorIntegracion extends Error {
  constructor(sistema, topico) {
    super(`Error simulado de integración con ${sistema} (${topico}). La interfaz real no está documentada (Q-5.1-01).`);
    this.sistema = sistema; this.topico = topico;
  }
}

/** Ejecuta `fn` como si fuera una llamada al sistema externo `sistema`. */
export async function consultaExterna(sistema, topico, fn) {
  const { demoraMs, forzarError } = ajustes();
  await new Promise((r) => setTimeout(r, demoraMs));
  if (forzarError) throw new ErrorIntegracion(sistema, topico);
  const datos = await fn();
  return { datos, sistema, topico, simulado: true, fechaExtracto: ahora() };
}
