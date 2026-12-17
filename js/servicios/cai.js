/**
 * Reglas del CAI (Incremento 6, HU-47 a HU-59). La variable que divide el flujo es el tipo de CAI
 * (Ruta de Aprendizaje o Genérico), no la modalidad (FCA 3.1). La planeación se organiza por
 * momentos: Diagnóstico, Nivelatorio y momentos adicionales (BPMN CAI_CMA30, fase C).
 * Completitud por apartados (D-11) y lista de obligatorios: [PROPUESTA TÉCNICA].
 */
import * as repo from '../datos/repositorio.js';
import { cambiarEstado } from '../flujo/maquina-estados.js';
import { validarLugares } from './planeacion.js';
import { notificar } from './notificacion.js';

export const TIPOS_CAI = { RUTA: 'Ruta de Aprendizaje', GENERICO: 'Genérico' };
export const TIPOS_CAI_EN = { RUTA: 'Learning Path', GENERICO: 'Generic' };
export const MODALIDADES = {
  PROBLEMA: { es: 'Soluciona un problema', en: 'Solves a problem' },
  EXPERIENCIA: { es: 'Vive una experiencia', en: 'Lives an experience' },
  COMBINADO: { es: 'Combinado (primero problema, luego experiencia)', en: 'Combined (problem first, then experience)' },
};
export const TRANSVERSAL = 'TRANSVERSAL';
export const MAX_TEXTO = 4000;
const vacio = (v) => !String(v ?? '').trim();

/* ---------------- Momentos ---------------- */
export const momentoDiagnostico = () => ({ id: 'mom-diagnostico', tipo: 'DIAGNOSTICO', orden: 1, nombre: 'Diagnóstico', codigo: '', objetivo: '', instrumentos: [], fases78: '', competencias: [] });
const baseMomento = () => ({ codigo: '', horas: null, prerrequisitos: [], justificacion: '', rea: '', fasesMca: {}, modalidadActividad: '', problema: null, experiencia: null, actividades: [] });
export const momentoNivelatorio = () => ({ id: 'mom-nivelatorio', tipo: 'NIVELATORIO', orden: 2, nombre: 'Nivelatorio', ...baseMomento() });
export const momentoAdicional = (orden) => ({ id: `mom-${Date.now().toString(36)}`, tipo: 'ADICIONAL', orden, nombre: '', creditos: null, ...baseMomento() });
export const problemaVacio = () => ({ plantea: '', descripcion: '', linea: '', dimensiones: [], problemaBanco: '', etapas: { 1: '', 2: '', 3: '', 4: '' } });
export const experienciaVacia = () => ({ nombre: '', descripcion: '', dimensiones: [] });
export const accionesVacias = () => ({ postulado: '', mejoras: [], generaTransformacion: null, tipoTransformacion: '', descripcionTransformacion: '' });

/** Planeación vacía del CAI: Diagnóstico y Nivelatorio existen siempre y no se eliminan (HU-51 CA4; HU-52 CA3). */
export const planeacionVaciaCai = (pad) => ({
  id: null, pad: pad.id, tipoCampo: 'CAI', justificacion: '', reaGeneral: { verbo: '', descripcion: '' },
  momentos: [momentoDiagnostico(), momentoNivelatorio()], accionesFormativas: accionesVacias(),
});

/** Asegura Diagnóstico y Nivelatorio y ordena los momentos. */
export function normalizar(p) {
  const momentos = [...(p.momentos || [])];
  if (!momentos.some((m) => m.tipo === 'DIAGNOSTICO')) momentos.unshift(momentoDiagnostico());
  if (!momentos.some((m) => m.tipo === 'NIVELATORIO')) momentos.splice(1, 0, momentoNivelatorio());
  momentos.sort((a, b) => (a.orden || 0) - (b.orden || 0));
  return { ...p, momentos, accionesFormativas: { ...accionesVacias(), ...(p.accionesFormativas || {}) } };
}

export const tieneActividades = (m) => m.tipo !== 'DIAGNOSTICO';
export const esFijo = (m) => m.tipo === 'DIAGNOSTICO' || m.tipo === 'NIVELATORIO';
export const incluyeProblema = (m) => ['PROBLEMA', 'COMBINADO'].includes(m.modalidadActividad);
export const incluyeExperiencia = (m) => ['EXPERIENCIA', 'COMBINADO'].includes(m.modalidadActividad);

/* ---------------- Validaciones ---------------- */
/** Pendientes de la actividad del momento (HU-54 a HU-56). */
export function pendientesActividad(a, m, pad) {
  const p = [];
  if (vacio(a.nombre)) p.push('Nombre de la actividad');
  if (!(Number.isInteger(+a.duracionSemanas) && +a.duracionSemanas >= 1)) p.push('Duración en semanas (entero ≥ 1)');
  if (!(Number.isInteger(+a.semanaInicio) && +a.semanaInicio >= 1)) p.push('Semana de inicio (entero ≥ 1)');
  (a.semanas || []).forEach((s) => {
    if (!(s.lugares || []).length) p.push(`${s.etiqueta}: lugar`);
    if (vacio(s.descripcion)) p.push(`${s.etiqueta}: descripción`);
    else if (String(s.descripcion).length > MAX_TEXTO) p.push(`${s.etiqueta}: descripción de más de ${MAX_TEXTO} caracteres`);
  });
  (a.recursos || []).filter((r) => vacio(r.instruccion)).forEach((r) => p.push(`Instrucción de uso de «${r.nombre}»`));
  if (!a.entornoDigital) p.push('Entorno digital (Fase 3)');
  const f = a.fases45 || {};
  if (m.tipo === 'NIVELATORIO') {
    if (vacio(f.trabajoAutonomo)) p.push('Orientación de trabajo autónomo (Fase 4)');
  } else {
    if (!f.f4 && !f.f5) p.push('Seleccione Fase 4, Fase 5 o ambas');
    const ruta = pad.tipoCAI === 'RUTA';
    if (vacio(f.trabajoParticipante)) p.push(ruta ? 'Trabajo del creador de oportunidades (Estudiante)' : 'Trabajo del participante');
    if (vacio(f.trabajoMentor)) p.push(ruta ? 'Trabajo gestor del conocimiento (profesor)' : 'Trabajo del mentor');
    if (!ruta && f.f5 && !(Number.isInteger(+f.tamanoGrupo) && +f.tamanoGrupo > 0)) p.push('Tamaño del grupo (entero mayor que cero)');
  }
  (a.instrumentos || []).forEach((x, i) => { if (vacio(x.instruccion)) p.push(`Instrucción del instrumento ${i + 1}`); });
  if (vacio(a.fases78)) p.push('Descripción conjunta de las fases 7 y 8');
  return p;
}

/** Valida los lugares de cada semana con la misma regla del CADI (HU-54 CA4). */
export async function lugaresInvalidos(a) {
  const malas = [];
  for (const s of a.semanas || []) { const v = await validarLugares(s.lugares || []); if (!v.valido) malas.push(`${s.etiqueta}: ${v.mensaje}`); }
  return malas;
}

/** Pendientes de un momento (HU-51 a HU-56). */
export function pendientesMomento(m, pad) {
  const p = [];
  const largo = (v, n) => String(v || '').length > MAX_TEXTO && p.push(`${n}: hasta ${MAX_TEXTO} caracteres`);
  if (m.tipo === 'DIAGNOSTICO') {
    if (vacio(m.codigo)) p.push('Código');
    if (vacio(m.objetivo)) p.push('Objetivo'); largo(m.objetivo, 'Objetivo');
    if (!(m.instrumentos || []).length) p.push('Al menos un instrumento de la Fase 6');
    (m.instrumentos || []).forEach((x, i) => { if (vacio(x.instruccion)) p.push(`Instrucción del instrumento ${i + 1}`); });
    if (vacio(m.fases78)) p.push('Descripción de las fases 7 y 8');
    if (pad.requiereCompetencias && !(m.competencias || []).length) p.push('Competencias o capacidades del Diagnóstico (el CAI las requiere)');
    return p;
  }
  if (m.tipo === 'ADICIONAL') {
    if (vacio(m.nombre)) p.push('Nombre del momento');
    if (!(+m.creditos > 0)) p.push('Créditos');
  }
  if (vacio(m.codigo)) p.push('Código');
  if (m.tipo === 'ADICIONAL' && !(+m.horas > 0)) p.push('Horas de dedicación');
  if (!(m.prerrequisitos || []).length) p.push('Prerrequisitos');
  if (vacio(m.justificacion)) p.push('Justificación'); largo(m.justificacion, 'Justificación');
  if (vacio(m.rea)) p.push('REA del momento'); largo(m.rea, 'REA');
  const sinFase = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => vacio(m.fasesMca?.[n]));
  if (sinFase.length) p.push(`Fases de la MCA sin describir: ${sinFase.join(', ')}`);
  if (!m.modalidadActividad) p.push('Modalidad de actividad del momento');
  if (incluyeProblema(m)) {
    const q = m.problema || {};
    if (!q.plantea) p.push('Problema: quién lo plantea');
    if (vacio(q.descripcion)) p.push('Problema: descripción');
    if (!q.linea) p.push('Problema: línea traslocal');
    if (!(q.dimensiones || []).length) p.push('Problema: dimensiones');
    if (!q.problemaBanco) p.push('Problema del Banco de Problemas');
    const sinEtapa = [1, 2, 3, 4].filter((n) => vacio(q.etapas?.[n]));
    if (sinEtapa.length) p.push(`Problema: etapas sin organizar (${sinEtapa.join(', ')})`);
  }
  if (incluyeExperiencia(m)) {
    const e = m.experiencia || {};
    if (vacio(e.nombre)) p.push('Experiencia: nombre');
    if (vacio(e.descripcion)) p.push('Experiencia: descripción');
    if (!(e.dimensiones || []).length) p.push('Experiencia: dimensiones');
  }
  if (!(m.actividades || []).length) p.push('Al menos una actividad');
  (m.actividades || []).filter((a) => !a.completa).forEach((a) => p.push(`Actividad «${a.nombre || 'sin nombre'}» incompleta`));
  return p;
}

/** HU-57: Genérico, mínimo dos mejoras y Sí/No de transformaciones; Ruta, mejoras obligatorias sin mínimo y transformación con tipo y descripción (F-Q-22). */
export const minMejoras = (pad) => (pad.tipoCAI === 'GENERICO' ? 2 : 1);
export function pendientesAcciones(p, pad) {
  const a = { ...accionesVacias(), ...(p.accionesFormativas || {}) };
  const pend = [];
  if (!a.postulado) pend.push('Postulado de Persona Transhumana');
  const min = minMejoras(pad);
  if ((a.mejoras || []).length < min) pend.push(pad.tipoCAI === 'GENERICO' ? `Mínimo ${min} mejoras (hay ${(a.mejoras || []).length})` : 'Seleccione las mejoras del aprendizaje');
  const pideTipo = pad.tipoCAI === 'RUTA' || a.generaTransformacion === true;
  if (pad.tipoCAI === 'GENERICO' && a.generaTransformacion == null) pend.push('Indicar si se registran transformaciones');
  if (pideTipo) {
    if (!a.tipoTransformacion) pend.push('Tipo de transformación');
    if (vacio(a.descripcionTransformacion)) pend.push('Descripción de la transformación');
  }
  return pend;
}

/** Apartados de la planeación del CAI con su etapa y ruta (HU-50 CA4: Este es tu CAI, Estructura y Acciones). */
export function apartados(p, pad) {
  return [
    { clave: 'informacion', nombre: 'Información general', etapa: 'Este es tu CAI', ruta: 'general', obligatorio: false, pendientes: () => [] },
    { clave: 'justificacion', nombre: 'Justificación', etapa: 'Este es tu CAI', ruta: 'general', obligatorio: true,
      pendientes: () => (vacio(p.justificacion) ? ['Justificación'] : String(p.justificacion).length > MAX_TEXTO ? [`Justificación: hasta ${MAX_TEXTO} caracteres`] : []) },
    { clave: 'reaGeneral', nombre: 'REA general', etapa: 'Este es tu CAI', ruta: 'general', obligatorio: true,
      pendientes: () => [...(p.reaGeneral?.verbo ? [] : ['Verbo del REA general']), ...(vacio(p.reaGeneral?.descripcion) ? ['Descripción del REA general'] : [])] },
    ...p.momentos.map((m) => ({ clave: `momento:${m.id}`, nombre: m.nombre || 'Momento sin nombre', etapa: 'Estructura', ruta: `momento/${m.id}`, obligatorio: true, momento: m, pendientes: () => pendientesMomento(m, pad) })),
    { clave: 'acciones', nombre: 'Acciones', etapa: 'Acciones', ruta: 'acciones', obligatorio: true, pendientes: () => pendientesAcciones(p, pad) },
  ];
}

/** Completitud = apartados obligatorios completos / obligatorios (D-11) [PROPUESTA TÉCNICA]. */
export function completitud(p, pad) {
  const ob = apartados(p, pad).filter((a) => a.obligatorio).map((a) => ({ ...a, detalle: a.pendientes() }));
  const pendientes = ob.filter((a) => a.detalle.length);
  const completos = ob.length - pendientes.length;
  return { total: ob.length, completos, pct: ob.length ? Math.round((completos / ob.length) * 100) : 0, pendientes };
}

/* ---------------- Revisión y virtualización ---------------- */
const regla = async (id) => (await repo.listar('reglas')).find((r) => r.id === id)?.valor;

/** HU-58 CA2: «Aprobar» lleva al estado configurable, por defecto «Aprobado» (F-Q-19). */
export async function aprobarCai(pad, perfil) {
  const destino = (await regla('estado-aprobacion-cai')) || 'APROBADO';
  const r = await cambiarEstado(pad, destino, perfil, { comentario: 'CAI aprobado en revisión general (T_D06; estado por definir, F-Q-19)' });
  if (r.ok) await notificar(pad.responsable, `El CAI ${pad.campo} fue aprobado.`, { tipo: 'CAI_APROBADO', pad: pad.id });
  return r;
}

/** HU-59 CA1: virtualización del CAI solo si la configuración lo permite. */
export const virtualizacionActiva = async () => !!(await regla('virtualizacion-cai'));
export async function pendienteDeVirtualizarCai(pad, correspondencias) {
  if (pad.tipoCampo !== 'CAI' || pad.estado !== 'APROBADO') return false;
  if (correspondencias.some((c) => c.pad === pad.id && c.sistema === 'MOODLE')) return false;
  return virtualizacionActiva();
}
export const INSTANCIAS_CAI = [{ id: 'PREGRADO', nombre: 'Moodle Pregrado' }, { id: 'POSGRADO', nombre: 'Moodle Posgrado' }, { id: 'INSTITUCION', nombre: 'Moodle Institución' }];
