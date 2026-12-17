/**
 * Revisión, aprobación y virtualización del CADI (HU-40 a HU-46).
 * BPMN CADI_CMA30 fases D y E: G_D01, T_D02–T_D09; G_E01, T_E01–T_E04.
 * Los niveles y su orden Facultad → EFAD son [PROPUESTA TÉCNICA] (F-Q-01).
 */
import * as repo from '../datos/repositorio.js';
import { ahora } from '../nucleo/util.js';
import { cambiarEstado } from '../flujo/maquina-estados.js';
import { notificar } from './notificacion.js';

export const REVISORES = ['RevisorFacultad', 'RevisorPosgrados', 'RevisorEFAD'];
export const COORDINADORES = ['CoordinadorPrograma', 'CoordinadorPosgrado'];
const esPosgrado = (pad) => String(pad.tipo || '').endsWith('POSGRADO');
const esCai = (pad) => pad.tipoCampo === 'CAI';
const etiqueta = (pad) => (esCai(pad) ? 'CAI' : 'PAD');
/** HU-58 CA3: el CAI tiene un solo nivel de revisión en el prototipo (Administrador CAI o Revisor General). */
export const REVISORES_CAI = ['AdministradorCAI', 'RevisorGeneral'];
const regla = async (id) => (await repo.listar('reglas')).find((r) => r.id === id)?.valor;

/** Nivel de revisión del perfil (RF-CMA-CONF-001). */
export function nivelRevisor(perfil) {
  return { RevisorFacultad: 'FACULTAD', RevisorPosgrados: 'POSGRADOS', RevisorEFAD: 'EFAD', CoordinadorPrograma: 'FACULTAD', CoordinadorPosgrado: 'POSGRADOS', AdministradorCAI: 'GENERAL', RevisorGeneral: 'GENERAL' }[perfil?.grupo] || null;
}
export const NOMBRE_NIVEL = { FACULTAD: 'Facultad', POSGRADOS: 'Posgrados', EFAD: 'EFAD', GENERAL: 'General (CAI)' };

/**
 * HU-40 CA1: ¿el PAD está disponible para el nivel del perfil?
 * Facultad: CADI Pregrado en revisión. Posgrados: CADI Posgrado en revisión. EFAD: aprobados por el primer nivel.
 */
export async function disponibleParaNivel(pad, nivel) {
  const enRevision = ['EN_REVISION', 'EN_REVISION_OBS'].includes(pad.estado);
  if (nivel === 'GENERAL') return enRevision && esCai(pad);
  if (esCai(pad)) return false;
  if (nivel === 'FACULTAD') return enRevision && !esPosgrado(pad);
  if (nivel === 'POSGRADOS') return enRevision && esPosgrado(pad);
  if (nivel === 'EFAD') return pad.estado === 'APROBADO_FACULTAD' && (!esPosgrado(pad) || !(await regla('efad-no-revisa-posgrado')));
  return false;
}

/** HU-45 CA1: aprobados pendientes de virtualizar (sin ID Moodle). */
export async function pendienteDeVirtualizar(pad, correspondencias) {
  if (correspondencias.some((c) => c.pad === pad.id && c.sistema === 'MOODLE')) return false;
  if (esCai(pad)) return pad.estado === 'APROBADO' && !!(await regla('virtualizacion-cai'));
  if (pad.estado === 'APROBADO_EFAD') return true;
  return pad.estado === 'APROBADO_FACULTAD' && esPosgrado(pad) && !!(await regla('efad-no-revisa-posgrado'));
}

/** Instancia Moodle de destino según el nivel del programa (HU-45 CA2; E5 00:01:56). */
export const instanciaMoodle = (pad) => (esCai(pad) ? pad.instanciaMoodle || null : esPosgrado(pad) ? 'POSGRADO' : 'PREGRADO');
export const NOMBRE_INSTANCIA = { PREGRADO: 'Moodle Pregrado', POSGRADO: 'Moodle Posgrado', INSTITUCION: 'Moodle Institución' };

export async function observaciones(idPad) {
  return (await repo.listar('revisiones', { pad: idPad })).sort((a, b) => String(a.fecha).localeCompare(b.fecha));
}

/** HU-41 CA1: observación por apartado. */
export function registrarObservacion({ pad, nivel, apartado, observacion, revisor }) {
  return repo.guardar('revisiones', { pad, nivel, apartado, observacion, revisor, fecha: ahora(), atendida: false, devuelta: false });
}

export const marcarAtendida = (obs, atendida = true) => repo.guardar('revisiones', { ...obs, atendida, fechaAtencion: atendida ? ahora() : null });

/** HU-41 CA2 y CA3: devuelve el PAD a «Observado» con al menos una observación nueva y notifica al profesor. */
export async function devolver(pad, perfil) {
  const nuevas = (await observaciones(pad.id)).filter((o) => !o.devuelta && !o.atendida);
  if (!nuevas.length) return { ok: false, motivo: `Registre al menos una observación antes de devolver el ${etiqueta(pad)} (HU-41 CA2).` };
  const r = await cambiarEstado(pad, 'OBSERVADO', perfil, { comentario: `Devuelto con ${nuevas.length} observación(es) (T_D04, T_D05)` });
  if (!r.ok) return r;
  await Promise.all(nuevas.map((o) => repo.guardar('revisiones', { ...o, devuelta: true })));
  await notificar(pad.responsable, `El ${etiqueta(pad)} ${pad.campo} fue devuelto con ${nuevas.length} observación(es). Ajuste la planeación y vuelva a finalizar.`, { tipo: 'PAD_OBSERVADO', pad: pad.id });
  return r;
}

/** HU-43 y HU-44: aprobación en el nivel del perfil. */
export async function aprobar(pad, perfil) {
  const nivel = nivelRevisor(perfil);
  const destino = nivel === 'EFAD' ? 'APROBADO_EFAD' : esPosgrado(pad) ? (await regla('estado-aprobacion-posgrado')) || 'APROBADO_FACULTAD' : 'APROBADO_FACULTAD';
  const r = await cambiarEstado(pad, destino, perfil, { comentario: `Aprobado en nivel ${NOMBRE_NIVEL[nivel] || nivel} (${nivel === 'EFAD' ? 'T_D09' : 'T_D07'})` });
  if (r.ok) await notificar(pad.responsable, `El PAD ${pad.campo} fue aprobado en el nivel ${NOMBRE_NIVEL[nivel] || nivel}.`, { tipo: 'PAD_APROBADO', pad: pad.id });
  return r;
}

/** HU-45 CA3: montaje manual fuera del CMA; el prototipo crea un curso simulado. */
export async function simularMontaje(pad) {
  const inst = instanciaMoodle(pad);
  const id = `PRUEBA-${Math.floor(20000 + Math.random() * 70000)}`;
  return repo.guardar('cursosMoodle', { idOrigen: id, fuente: 'Moodle', instancia: { POSGRADO: 'Posgrado', INSTITUCION: 'Institución' }[inst] || 'Pregrado', idCursoMoodle: id, nombreCurso: `${pad.campo} (curso simulado)`, pad: pad.id, valorPrueba: true });
}

/** HU-45 CA4 y HU-46 CA1: registra el ID del curso y cierra el flujo en «Aprobado–Virtualizado». */
export async function registrarIdMoodle(pad, idCurso, perfil, instancia = null) {
  if (!String(idCurso || '').trim()) return { ok: false, motivo: 'El ID del curso Moodle es obligatorio (HU-45 CA4).' };
  const inst = instancia || instanciaMoodle(pad);
  if (!inst) return { ok: false, motivo: 'Seleccione la instancia Moodle del CAI (HU-59 CA2).' };
  const r = await cambiarEstado(pad, 'APROBADO_VIRTUALIZADO', perfil, { comentario: `ID del curso Moodle ${idCurso} registrado (${esCai(pad) ? 'CAI T_E02, T_E03' : 'T_E03, T_E04'})` });
  if (!r.ok) return r;
  await repo.guardar('correspondencias', { pad: pad.id, sistema: 'MOODLE', instancia: inst, idCurso: String(idCurso).trim(), fechaRegistro: ahora(), registradoPor: perfil.persona });
  await notificar(pad.responsable, `El ${etiqueta(pad)} ${pad.campo} quedó virtualizado (curso Moodle ${idCurso}).`, { tipo: 'PAD_VIRTUALIZADO', pad: pad.id });
  return r;
}
