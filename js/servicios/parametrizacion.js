/** Tópicos cma.parametrizacion.* */
import * as repo from '../datos/repositorio.js';

/**
 * cma.parametrizacion.validar-coincidencia — CADI T_A05; CAI T_A05.
 * Asociación solo con coincidencia simultánea de código, ubicación semestral y créditos (E2 reglas 3 y 4).
 */
export function validarCoincidencia(padSemilla, asociaciones = []) {
  return asociaciones.map((c) => {
    const criterios = {
      codigo: c.codigoMateria === padSemilla.codigo,
      ubicacionSemestral: Number(c.ubicacionSemestral) === Number(padSemilla.ubicacionSemestral),
      creditos: Number(c.creditos) === Number(padSemilla.creditos),
    };
    return { candidato: c, criterios, coincide: Object.values(criterios).every(Boolean) };
  });
}

/** cma.parametrizacion.validar-criterios-cac — CAC T_A04. Criterios no documentados (F-Q-11). */
export function validarCriteriosCac(asociaciones = []) {
  return { valido: true, asociaciones, aviso: 'Criterios de parametrización del CAC no documentados (F-Q-11): se aceptan todas las asociaciones.' };
}

/** cma.parametrizacion.guardar-cac — CAC T_A07. */
export function guardarParametrizacionCac(parametrizacion) {
  return repo.guardar('parametrizaciones', { ...parametrizacion, tipoCampo: 'CAC' });
}
