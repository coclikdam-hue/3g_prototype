/**
 * Tópicos cma.reconocimiento.* — microcredenciales e insignias digitales del CAC (HU-70 a HU-72).
 * Fuentes: E2 RF-CAC-MIC-001 a 017 (p. 59–62); formato MIUF085 (versión 1).
 * Solicitante [REQUIERE VALIDACIÓN] (F-Q-28); formato [CONTRADICCIÓN DOCUMENTAL] (F-Q-29);
 * orden de los Vo. Bo. y devolución [INFORMACIÓN FALTANTE] (F-Q-30); emisión real (F-Q-31).
 */
import * as repo from '../datos/repositorio.js';
import { consultaExterna } from './simulador.js';
import { ahora } from '../nucleo/util.js';
import { notificar } from './notificacion.js';

export const TIPOS = { MICROCREDENCIAL: 'Microcredencial', INSIGNIA: 'Insignia digital' };
export const ESTADOS = {
  BORRADOR: { nombre: 'Borrador', tono: 'gris' }, EN_VOBO: { nombre: 'En Vo. Bo.', tono: 'lila' },
  DEVUELTA: { nombre: 'Devuelta', tono: 'ambar' }, APROBADA: { nombre: 'Aprobada', tono: 'verde' },
};
export const UNIDADES_DURACION = ['horas', 'días', 'meses', 'años'];
/** Orden del formato: Coordinador, Decano y Dirección de Interacción Social Universitaria (RF-CAC-MIC-016; F-Q-30). */
export const ORDEN_VOBO = [
  { rol: 'CoordinadorCAC', nombre: 'Vo. Bo. Coordinador', tarea: 'T_E05' },
  { rol: 'Decano', nombre: 'Vo. Bo. Decano', tarea: 'T_E06' },
  { rol: 'DireccionInteraccionSocial', nombre: 'Vo. Bo. Directora de Interacción Social Universitaria', tarea: 'T_E07' },
];
export const FORMATO = { macroproceso: 'Interacción Social Universitaria', codigo: 'MIUF085', version: '1', vigencia: '2026-07-08' };

/** Rol al que le corresponde el siguiente Vo. Bo. (null si no está en Vo. Bo.). */
export const turnoVobo = (s) => (s.estado === 'EN_VOBO' ? ORDEN_VOBO[(s.vobos || []).length] || null : null);

/**
 * cma.reconocimiento.validar-solicitud — CAC T_E04 · G_E03.
 * Nombre ≤ 30, perfil del acreditado ≤ 500, imagen JPG o PNG, tiempo si hay caducidad (RF-CAC-MIC-004 a 015).
 */
export function validarSolicitud(s = {}) {
  const errores = [];
  const v = (x) => !String(x ?? '').trim();
  const so = s.solicitante || {};
  [['sede', 'Sede'], ['facultad', 'Facultad'], ['programa', 'Programa académico'], ['nombre', 'Nombres y apellidos'], ['identificacion', 'Identificación'], ['correo', 'Correo electrónico']]
    .forEach(([k, n]) => { if (v(so[k])) errores.push(`Solicitante: ${n}`); });
  if (!v(so.correo) && !/^\S+@\S+\.\S+$/.test(so.correo)) errores.push('Solicitante: correo electrónico no válido');
  if (v(s.resultadoGlobal)) errores.push('Resultado global');
  if (v(s.valorAprobatorio)) errores.push('Valor aprobatorio para el otorgamiento');
  if (v(s.modalidad)) errores.push('Modalidad');
  if (v(s.nombre)) errores.push(`Nombre de la ${s.tipo === 'INSIGNIA' ? 'insignia' : 'microcredencial'}`);
  if ((s.nombre || '').length > 30) errores.push('El nombre admite hasta 30 caracteres.');
  if (v(s.descripcion)) errores.push(s.tipo === 'INSIGNIA' ? 'Descripción de la experiencia vivenciada' : 'Descripción del momento');
  if (v(s.rea)) errores.push('Logro esperado (REA)');
  if (!(Number(s.duracion?.valor) > 0) || !UNIDADES_DURACION.includes(s.duracion?.unidad)) errores.push('Duración de la experiencia (valor y unidad)');
  if (!(s.habilidades || []).length) errores.push('Habilidades (al menos una)');
  if (!(s.competencias || []).length) errores.push('Competencias (al menos una)');
  if (s.caducidad === null || s.caducidad === undefined) errores.push('Caducidad (Sí o No)');
  if (s.caducidad && v(s.tiempo)) errores.push('Tiempo de caducidad');
  if (v(s.perfilAcreditado)) errores.push('Perfil del acreditado');
  if ((s.perfilAcreditado || '').length > 500) errores.push('El perfil del acreditado admite hasta 500 caracteres.');
  if (v(s.imagen)) errores.push('Imagen (JPG o PNG)');
  else if (!/\.(jpe?g|png)$/i.test(s.imagen)) errores.push('La imagen debe ser JPG o PNG.');
  return { valido: errores.length === 0, errores };
}

const registrar = (s, accion, persona, extra = {}) => ({ ...s, historial: [...(s.historial || []), { fecha: ahora(), accion, persona, ...extra }] });

/** Envía la solicitud válida al primer Vo. Bo. (T_E04 → T_E05). */
export async function enviarAVobo(s, persona) {
  const v = validarSolicitud(s);
  if (!v.valido) return { ok: false, errores: v.errores };
  const guardada = await repo.guardar('solicitudesReconocimiento', registrar({ ...s, estado: 'EN_VOBO', vobos: [] }, 'Enviada a Vo. Bo.', persona));
  return { ok: true, solicitud: guardada };
}

/** Registra el Vo. Bo. del rol en turno con nombre, cargo y firma simulada (HU-71 CA2). */
export async function darVobo(s, perfil, { nombre, cargo, firma }) {
  const turno = turnoVobo(s);
  if (!turno || turno.rol !== perfil.grupo) return { ok: false, motivo: 'No es el turno de este perfil.' };
  if (!firma || !String(nombre).trim() || !String(cargo).trim()) return { ok: false, motivo: 'Registre firma, nombre y cargo.' };
  const vobos = [...(s.vobos || []), { rol: perfil.grupo, persona: perfil.persona, nombre, cargo, fecha: ahora(), firma: true }];
  const aprobada = vobos.length === ORDEN_VOBO.length;
  const guardada = await repo.guardar('solicitudesReconocimiento', registrar({ ...s, vobos, estado: aprobada ? 'APROBADA' : 'EN_VOBO' }, turno.nombre, perfil.persona));
  if (aprobada) await notificar(s.creadaPor || s.solicitantePersona, `La solicitud «${s.nombre}» recibió los tres Vo. Bo.`, { tipo: 'RECONOCIMIENTO_APROBADO', solicitud: s.id, pad: s.pad });
  return { ok: true, solicitud: guardada, aprobada };
}

/** «Devolver»: regresa la solicitud al líder (rama por validar, F-Q-30). */
export async function devolver(s, perfil, motivo) {
  const guardada = await repo.guardar('solicitudesReconocimiento', registrar({ ...s, estado: 'DEVUELTA', vobos: [], motivoDevolucion: motivo }, 'Devuelta al líder (rama por validar)', perfil.persona, { motivo }));
  await notificar(s.creadaPor || s.solicitantePersona, `La solicitud «${s.nombre}» fue devuelta: ${motivo}`, { tipo: 'RECONOCIMIENTO_DEVUELTO', solicitud: s.id, pad: s.pad });
  return guardada;
}

/** cma.reconocimiento.consultar-participacion — CAC T_F05. Fuente no documentada (F-Q-10). */
export function consultarParticipacion(padId) {
  return consultaExterna('Ejecución CAC (fuente no documentada)', 'cma.reconocimiento.consultar-participacion', async () =>
    repo.listar('participacionCac', { pad: padId }));
}

/** cma.reconocimiento.generar-microcredencial — CAC T_F06 (simulado; emisión por definir, F-Q-31). */
export const generarMicrocredencial = (solicitud, part) => ({ tipo: 'MICROCREDENCIAL', solicitud: solicitud.id, pad: solicitud.pad, momento: solicitud.momento, experiencias: solicitud.experiencias, participante: part.participante, nombreParticipante: part.nombre, simulado: true, fecha: ahora() });
/** cma.reconocimiento.generar-insignia — CAC T_F07 (simulado; emisión por definir, F-Q-31). */
export const generarInsignia = (solicitud, part, experiencia) => ({ tipo: 'INSIGNIA', solicitud: solicitud.id, pad: solicitud.pad, momento: solicitud.momento, experiencias: [experiencia], participante: part.participante, nombreParticipante: part.nombre, simulado: true, fecha: ahora() });

/**
 * G_F02: microcredencial si completó todas las experiencias del momento; si no, una insignia por cada
 * experiencia completada (RF-CAC-MIC-002). Nunca microcredencial por logro parcial.
 * Sin solicitud aprobada o sin experiencias completadas, el caso queda pendiente (F-Q-31).
 */
export function aplicarRegla(participacion, solicitudes) {
  const aprobadas = solicitudes.filter((s) => s.estado === 'APROBADA');
  const generados = []; const pendientes = [];
  participacion.forEach((part) => {
    const del = part.experienciasDelMomento || []; const hechas = part.experienciasCompletadas || [];
    const completo = del.length > 0 && del.every((e) => hechas.includes(e));
    if (completo) {
      const sol = aprobadas.find((s) => s.tipo === 'MICROCREDENCIAL' && s.momento === part.momento);
      if (sol) generados.push(generarMicrocredencial(sol, part));
      else pendientes.push({ part, motivo: 'Completó el momento, pero no hay una solicitud de microcredencial aprobada para él.' });
      return;
    }
    if (!hechas.length) { pendientes.push({ part, motivo: 'Sin experiencias completadas: no recibe reconocimiento (F-Q-31).' }); return; }
    hechas.forEach((e) => {
      const sol = aprobadas.find((s) => s.tipo === 'INSIGNIA' && (s.experiencias || []).includes(e));
      if (sol) generados.push(generarInsignia(sol, part, e));
      else pendientes.push({ part, motivo: `Completó ${e}, pero no hay una solicitud de insignia aprobada para esa experiencia.` });
    });
  });
  return { generados, pendientes };
}
