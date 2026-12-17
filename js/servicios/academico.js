/** Tópicos cma.academico.* — Academusoft simulado (pool P_ACAD). */
import * as repo from '../datos/repositorio.js';
import { consultaExterna } from './simulador.js';

/**
 * cma.academico.consultar-pad — CADI T_A02; CAI T_A02; CAC T_A01.
 * @param {{modalidad?:'PREGRADO'|'POSGRADO', texto?:string, programa?:string, tipoCampo?:'CADI'|'CAI'}} filtros
 */
export function consultarPadAcademico(filtros = {}) {
  return consultaExterna('Academusoft', 'cma.academico.consultar-pad', async () => {
    const [pads, programas] = await Promise.all([repo.listar('padAcademico'), repo.listar('programas')]);
    const t = (filtros.texto || '').toLowerCase();
    return pads
      .filter((p) => !filtros.modalidad || p.modalidad === filtros.modalidad)
      .filter((p) => !filtros.programa || p.programa === filtros.programa)
      .filter((p) => (p.tipoCampo || 'CADI') === (filtros.tipoCampo || 'CADI'))
      .filter((p) => !t || `${p.codigo} ${p.nombre}`.toLowerCase().includes(t))
      .map((p) => ({ ...p, nombrePrograma: programas.find((g) => g.id === p.programa)?.nombre || p.programa }));
  });
}

/**
 * cma.academico.consultar-campos — CAC T_D02.
 * El origen «módulo Académico» está por validar (F-Q-26): se devuelven los campos registrados en el CMA.
 */
export function consultarCamposDisponibles(tipo) {
  return consultaExterna('Módulo Académico (por validar, F-Q-26)', 'cma.academico.consultar-campos', async () =>
    (await repo.listar('pads')).filter((p) => !tipo || p.tipoCampo === tipo));
}
