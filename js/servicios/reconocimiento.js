/** Tópicos cma.reconocimiento.* — microcredenciales e insignias del CAC (incremento 7). */
import * as repo from '../datos/repositorio.js';
import { consultaExterna } from './simulador.js';
import { ahora } from '../nucleo/util.js';

/** cma.reconocimiento.validar-solicitud — CAC T_E04. Nombre ≤ 30, perfil del acreditado ≤ 500, imagen JPG o PNG. */
export function validarSolicitud(solicitud = {}) {
  const errores = [];
  if ((solicitud.nombre || '').length > 30) errores.push('El nombre admite hasta 30 caracteres.');
  if ((solicitud.perfilAcreditado || '').length > 500) errores.push('El perfil del acreditado admite hasta 500 caracteres.');
  if (solicitud.imagen && !/\.(jpe?g|png)$/i.test(solicitud.imagen)) errores.push('La imagen debe ser JPG o PNG.');
  return { valido: errores.length === 0, errores };
}

/** cma.reconocimiento.consultar-participacion — CAC T_F05. Fuente no documentada (F-Q-10). */
export function consultarParticipacion(cacId) {
  return consultaExterna('Ejecución CAC (fuente no documentada)', 'cma.reconocimiento.consultar-participacion', async () =>
    repo.listar('participacionCac', { cac: cacId }));
}

/** cma.reconocimiento.generar-microcredencial — CAC T_F06 (simulado; emisión por definir, F-Q-31). */
export async function generarMicrocredencial(solicitud, participante) {
  return { tipo: 'MICROCREDENCIAL', solicitud: solicitud.id, participante, simulado: true, fecha: ahora() };
}

/** cma.reconocimiento.generar-insignia — CAC T_F07 (simulado; emisión por definir, F-Q-31). */
export async function generarInsignia(solicitud, participante) {
  return { tipo: 'INSIGNIA', solicitud: solicitud.id, participante, simulado: true, fecha: ahora() };
}
