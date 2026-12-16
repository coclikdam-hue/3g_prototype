/**
 * Asistente «IA educativa» simulado (D-09; Q-7.1-05) [PROPUESTA TÉCNICA].
 * No llama a ningún servicio externo: arma propuestas con los datos que escribe el usuario y
 * siempre las devuelve para revisión, nunca las aplica (E2 RF-CADIP-005).
 */
import { esperar } from '../nucleo/util.js';
import { ajustes } from './simulador.js';

/** Estructuras de redacción del REA (E2 RF-CADIP-005, p. 18–19). */
export const ESTRUCTURAS_REA = {
  1: { nombre: 'Opción 1', orden: ['objeto', 'estrategia', 'contexto'], texto: 'Verbo + Objeto + Estrategia + Contexto' },
  2: { nombre: 'Opción 2', orden: ['objeto', 'contexto', 'estrategia'], texto: 'Verbo + Objeto + Contexto + Estrategia' },
};

/**
 * Propuesta de REA concatenando los campos según la estructura elegida (HU-21 CA3).
 * @returns {Promise<{verbo:string, descripcion:string, texto:string}>}
 */
export async function proponerRea({ estructura = 1, verbo, objeto = '', estrategia = '', contexto = '' }) {
  await esperar(ajustes().demoraMs);
  const partes = { objeto, estrategia, contexto };
  const cuerpo = ESTRUCTURAS_REA[estructura].orden.map((k) => String(partes[k] || '').trim().replace(/[.,;]+$/, '')).filter(Boolean).join(', ');
  const descripcion = cuerpo ? `${cuerpo}.` : '';
  return { verbo, descripcion, texto: `${verbo} ${descripcion}` };
}
