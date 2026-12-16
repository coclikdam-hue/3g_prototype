/** Tópicos cma.planeacion.* */
import * as repo from '../datos/repositorio.js';

/** cma.planeacion.validar-rea — CADI T_C05. La suma de porcentajes de los REA específicos debe ser 100 %. */
export function validarRea(reas = []) {
  const total = reas.reduce((s, r) => s + Number(r.porcentaje || 0), 0);
  return { valido: total === 100, total, faltante: 100 - total };
}

/** cma.planeacion.generar-semanas — CADI T_C11; CAI T_C11. Bloques semanales según duración. */
export function generarSemanas({ semanaInicio = 1, duracionSemanas = 1 } = {}) {
  return Array.from({ length: Math.max(0, Number(duracionSemanas)) }, (_, i) => ({ semana: Number(semanaInicio) + i, etiqueta: `Semana ${Number(semanaInicio) + i}` }));
}

/** cma.planeacion.generar-sesiones — CAC T_C12. Sesiones por semanas, días u horas. */
export function generarSesiones({ unidad = 'semanas', cantidad = 1 } = {}) {
  const nombre = { semanas: 'Semana', dias: 'Día', horas: 'Hora' }[unidad] || 'Sesión';
  return Array.from({ length: Math.max(0, Number(cantidad)) }, (_, i) => ({ numero: i + 1, etiqueta: `${nombre} ${i + 1}` }));
}

/**
 * cma.planeacion.validar-lugares — CADI T_C13; CAI T_C13; CAC T_C14.
 * @param {{grupo:string, opcion:string}[]} lugares
 */
export async function validarLugares(lugares = []) {
  const prohibidas = await repo.listar('combinacionesLugar');
  const grupos = new Set(lugares.map((l) => l.grupo));
  const choque = prohibidas.find((c) => c.grupos.every((g) => grupos.has(g)));
  return choque ? { valido: false, mensaje: choque.mensaje } : { valido: true };
}

/** cma.planeacion.asignar-niveles — CADI T_C20. Tabla de niveles 1 a 4 (E2 RF-CADIP-008). */
export async function asignarNiveles(ubicacionSemestral) {
  const niveles = await repo.listar('nivelesDesempeno');
  const n = niveles.find((x) => x.semestres.includes(Number(ubicacionSemestral)));
  return n ? { nivel: n.nivel, fuente: n.fuente }
    : { nivel: null, aviso: `Sin nivel documentado para el semestre ${ubicacionSemestral} (Q-HU-04).` };
}

/**
 * cma.planeacion.validar-finalizacion — CADI T_C24; CAI T_C25.
 * @param {object} planeacion
 * @param {{id:string, nombre:string, completo:(p:object)=>boolean}[]} apartados
 */
export function validarFinalizacion(planeacion, apartados = []) {
  const pendientes = apartados.filter((a) => !a.completo(planeacion)).map((a) => a.nombre);
  return { valido: pendientes.length === 0, pendientes };
}
