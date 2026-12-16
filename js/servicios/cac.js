/** Tópicos cma.cac.* — planeación del CAC (incremento 7). */
import * as repo from '../datos/repositorio.js';
import { ahora } from '../nucleo/util.js';

/** cma.cac.heredar-general — CAC T_C02. Precarga problema, aporte, postulado y enfoque. */
export function heredarDatosCac(cac) {
  const { problema, aporte, postulado, enfoque } = cac?.general || {};
  return { problema, aporte, postulado, enfoque };
}

async function guardarParte(cacId, parte, datos) {
  const cac = (await repo.obtener('planeacionesCac', cacId)) || { id: cacId };
  const coleccion = Array.isArray(cac[parte]) ? cac[parte] : [];
  const item = { id: datos.id || `${parte}-${Date.now().toString(36)}`, ...datos };
  const i = coleccion.findIndex((x) => x.id === item.id);
  if (i >= 0) coleccion[i] = item; else coleccion.push(item);
  await repo.guardar('planeacionesCac', { ...cac, [parte]: coleccion });
  return item;
}

/** cma.cac.guardar-general — CAC T_B08 */
export async function guardarGeneral(cacId, general) {
  const cac = (await repo.obtener('planeacionesCac', cacId)) || { id: cacId };
  return repo.guardar('planeacionesCac', { ...cac, general: { ...(cac.general || {}), ...general } });
}
/** cma.cac.guardar-momento — CAC T_C03 */
export const guardarMomento = (cacId, momento) => guardarParte(cacId, 'momentos', momento);
/** cma.cac.guardar-experiencia — CAC T_C10 */
export const guardarExperiencia = (cacId, experiencia) => guardarParte(cacId, 'experiencias', experiencia);
/** cma.cac.guardar-actividad — CAC T_C19 */
export const guardarActividad = (cacId, actividad) => guardarParte(cacId, 'actividades', actividad);
/** cma.cac.guardar-articulacion — CAC T_D05 */
export const guardarArticulacion = (cacId, articulacion) => guardarParte(cacId, 'articulaciones', articulacion);

/** cma.cac.validar-finalizacion — CAC T_F02 [PROPUESTA TÉCNICA] (F-Q-09). */
export function validarFinalizacionCac(cac) {
  const pendientes = [];
  if (!cac?.general) pendientes.push('Información general');
  if (!cac?.momentos?.length) pendientes.push('Momentos');
  if (!cac?.experiencias?.length) pendientes.push('Experiencias');
  return { valido: pendientes.length === 0, pendientes, aviso: 'Regla de finalización del CAC no documentada (F-Q-09).' };
}

/** cma.cac.publicar-ejecucion — CAC T_F04 [PROPUESTA TÉCNICA] (F-Q-09). */
export async function publicarCac(cacId) {
  const cac = await repo.obtener('planeacionesCac', cacId);
  return repo.guardar('planeacionesCac', { ...cac, publicado: true, fechaPublicacion: ahora() });
}
