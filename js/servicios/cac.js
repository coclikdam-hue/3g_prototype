/**
 * Tópicos cma.cac.* y reglas de la planeación del CAC (Incremento 7, HU-60 a HU-72).
 * Fuentes: E2 RF-CMA-CAC-001 a 003, RF-CAC-001 a 015, RF-CAC-EXP-001 a 013, RF-CAC-ACT-001 a 009,
 * RF-CAC-ART-001 a 006 y RF-CAC-MIC-001 a 017 (p. 46–63). Inclusión del CAC en el MVP por validar (Q-7.1-01).
 */
import * as repo from '../datos/repositorio.js';
import { ahora } from '../nucleo/util.js';

export const MAX_TEXTO = 4000;
export const UNIDADES = { semanas: 'Semanas', dias: 'Días', horas: 'Horas' };
export const MODALIDADES = ['Presencial', 'Virtual', 'Híbrida'];
export const GRUPOS_PARTICIPANTES = { INTERNA: 'Comunidad interna', EXTERNA: 'Comunidad externa' };
export const TIPOS_ARTICULACION = { CADI: 'CADI', CAI: 'CAI', CAC: 'CAC', NO_APLICA: 'No aplica' };
export const FASES = [
  'Fase 1. Planeación', 'Fase 2. Socialización previa de contenido', 'Fase 3. Interacción tecnológica', 'Fase 4. Participación',
  'Fase 5. Trabajo colaborativo y co-creativo', 'Fase 6. Recolección de datos', 'Fase 7. Análisis de datos',
  'Fase 8. Retroalimentación, mejora y transformación', 'Fase 9. Logro del aprendizaje',
];
export const ETAPAS = [
  { id: 'general', texto: 'Este es tu CAC', icono: 'campo' },
  { id: 'estructura', texto: 'Estructura', icono: 'capas' },
  { id: 'articulacion', texto: 'Articulación', icono: 'nodos' },
  { id: 'reconocimientos', texto: 'Microcredenciales e insignias digitales', icono: 'insignia' },
];
/** «Otra» en la población objetivo exige «Especifique cuál» (RF-CAC-EXP-004). */
export const POBLACION_OTRA = 'pob-e47';
const vacio = (v) => !String(v ?? '').trim();

export const planeacionVacia = (pad) => ({
  id: `pln-${pad.id}`, pad: pad.id, fuente: 'CMA', estado: 'ACTIVO',
  general: { justificacion: '', reaGeneral: { verbo: '', descripcion: '' }, problemas: [], aportes: [], postulado: '', enfoque: '' },
  momentos: [], articulaciones: [], noAplica: false,
});
export function normalizar(p) {
  const base = planeacionVacia({ id: p.pad });
  return { ...base, ...p, general: { ...base.general, ...(p.general || {}) }, momentos: p.momentos || [], articulaciones: p.articulaciones || [] };
}
export const experienciaVacia = (numero) => ({
  numero, nombre: '', descripcion: '', grupo: '', poblacion: '', poblacionOtra: '',
  caracterizacion: { perfil: '', cantidad: null, rol: '', condiciones: '' }, lider: '',
  fases: Object.fromEntries(FASES.map((_, i) => [`f${i + 1}`, ''])), fases78: '', actividades: [], completa: false,
});
export const actividadVacia = (enfoque = '') => ({
  nombre: '', unidad: 'semanas', duracion: 1, inicio: 1, horasSesion: null, sesionesCantidad: 1, modalidad: '', ambito: '',
  sesiones: [], descripcion: '', evidencia: '', enfoque, recursos: [], software: [], softwareOtro: '',
  f4: false, f5: false, trabajoF4: '', trabajoF5: '', integrantes: null, instrumentos: [], completa: false,
});

/** cma.cac.heredar-general — CAC T_C02. Datos únicos del CAC que se replican en momentos y experiencias (RF-CAC-011). */
export function heredarDatosCac(planeacion) {
  const { problemas, aportes, postulado, enfoque } = planeacion?.general || {};
  return { problemas: problemas || [], aportes: aportes || [], postulado: postulado || '', enfoque: enfoque || '' };
}

/* ---------------- Validaciones ---------------- */
/** T_B08 · G_B01: obligatorios de «Este es tu CAC» (RF-CAC-002 a 006). */
export function pendientesGeneral(g = {}) {
  const p = [];
  if (vacio(g.justificacion)) p.push('Justificación');
  if (vacio(g.reaGeneral?.verbo)) p.push('REA general: verbo');
  if (vacio(g.reaGeneral?.descripcion)) p.push('REA general: descripción');
  if (!(g.aportes || []).length) p.push('Tipos de aporte esperado (uno o varios)');
  if (vacio(g.postulado)) p.push('Postulado de Persona Trashumana');
  if (vacio(g.enfoque)) p.push('Enfoque de evidencias');
  return p;
}
/** T_C03 · G_C02 (RF-CAC-009 y 010). */
export function pendientesMomento(m = {}) {
  const p = [];
  if (vacio(m.nombre)) p.push('Nombre del momento');
  if (vacio(m.rea)) p.push('REA del momento');
  return p;
}
/** T_C10 · G_C04 (RF-CAC-EXP-002 a 009). */
export function pendientesExperiencia(e = {}) {
  const p = [];
  if (vacio(e.nombre)) p.push('Nombre de la experiencia');
  if (!(Number(e.numero) >= 1)) p.push('Número de experiencia');
  if (vacio(e.descripcion)) p.push('Descripción');
  if (vacio(e.grupo)) p.push('Grupo participante');
  if (vacio(e.poblacion)) p.push('Población objetivo');
  else if (e.poblacion === POBLACION_OTRA && vacio(e.poblacionOtra)) p.push('Población objetivo: «Especifique cuál»');
  if (vacio(e.lider)) p.push('Líder de la experiencia');
  FASES.forEach((f, i) => { const v = e.fases?.[`f${i + 1}`]; if (vacio(v)) p.push(f); else if (String(v).length > MAX_TEXTO) p.push(`${f}: máximo ${MAX_TEXTO} caracteres`); });
  return p;
}
/** T_C19 · G_C08 (RF-CAC-ACT-002 a 009). Los lugares se validan aparte (T_C14). */
export function pendientesActividad(a = {}) {
  const p = [];
  if (vacio(a.nombre)) p.push('Nombre de la actividad');
  if (!UNIDADES[a.unidad]) p.push('Variable de tiempo');
  if (!(Number(a.duracion) >= 1)) p.push('Duración');
  if (!(Number(a.inicio) >= 1)) p.push('Inicio');
  if (a.unidad === 'horas' && !(Number(a.horasSesion) >= 1)) p.push('Horas por sesión');
  if (!(Number(a.sesionesCantidad) >= 1)) p.push('Sesiones a generar');
  if (vacio(a.modalidad)) p.push('Modalidad');
  if (a.unidad === 'horas' && vacio(a.ambito)) p.push('Ámbito de aplicación');
  (a.sesiones || []).forEach((s) => { if (!(s.lugares || []).length) p.push(`${s.etiqueta}: lugar`); });
  if (vacio(a.descripcion)) p.push('Descripción de la actividad');
  if ((a.recursos || []).some((r) => vacio(r.instruccion))) p.push('Instrucción de uso de los recursos');
  if ((a.software || []).includes('sw-5') && vacio(a.softwareOtro)) p.push('Nombre del software «Otro»');
  if (!a.f4 && !a.f5) p.push('Seleccione Fase 4, Fase 5 o ambas');
  if (a.f4 && vacio(a.trabajoF4)) p.push('Fase 4: trabajo del participante');
  if (a.f5 && vacio(a.trabajoF5)) p.push('Fase 5: trabajo colaborativo');
  if ((a.instrumentos || []).some((i) => vacio(i.instruccion))) p.push('Instrucción de recolección de los instrumentos');
  return p;
}
export const experienciaCompleta = (e) => !pendientesExperiencia(e).length && (e.actividades || []).some((a) => a.completa);
export const articulacionRegistrada = (p) => !!p.noAplica || (p.articulaciones || []).length > 0;

/* ---------------- Avance por etapa (RF-CMA-CAC-002; regla 4) ---------------- */
export function avance(planeacion, solicitudes = []) {
  const p = normalizar(planeacion);
  const exps = p.momentos.flatMap((m) => m.experiencias || []);
  const unidades = p.momentos.length + exps.length || 1;
  const hechas = p.momentos.filter((m) => !pendientesMomento(m).length && (m.experiencias || []).length).length + exps.filter(experienciaCompleta).length;
  const estructuraPct = p.momentos.length ? Math.round((hechas / unidades) * 100) : 0;
  const aprob = solicitudes.filter((s) => s.estado === 'APROBADA').length;
  const pct = {
    general: Math.round(((6 - pendientesGeneral(p.general).length) / 6) * 100),
    estructura: estructuraPct,
    articulacion: articulacionRegistrada(p) ? 100 : 0,
    reconocimientos: aprob ? 100 : solicitudes.some((s) => s.estado === 'EN_VOBO') ? 50 : solicitudes.length ? 25 : 0,
  };
  const total = Math.round(Object.values(pct).reduce((a, b) => a + b, 0) / 4);
  return { pct, total, completas: Object.values(pct).filter((x) => x === 100).length };
}

/** cma.cac.validar-finalizacion — CAC T_F02 · G_F01 [PROPUESTA TÉCNICA] (F-Q-09). */
export function validarFinalizacionCac(planeacion, solicitudes = [], { requiereReconocimiento = true } = {}) {
  const p = normalizar(planeacion);
  const pendientes = [];
  pendientesGeneral(p.general).forEach((x) => pendientes.push({ etapa: 'general', texto: x }));
  if (!p.momentos.length) pendientes.push({ etapa: 'estructura', texto: 'Agregue al menos un momento' });
  p.momentos.forEach((m) => {
    pendientesMomento(m).forEach((x) => pendientes.push({ etapa: 'estructura', texto: `${m.nombre || 'Momento'}: ${x}` }));
    if (!(m.experiencias || []).length) pendientes.push({ etapa: 'estructura', texto: `${m.nombre || 'Momento'}: sin experiencias` });
    (m.experiencias || []).forEach((e) => {
      if (pendientesExperiencia(e).length) pendientes.push({ etapa: 'estructura', texto: `${e.nombre || 'Experiencia'}: ${pendientesExperiencia(e).length} dato(s) obligatorio(s) sin diligenciar`, ruta: `momento/${m.id}/experiencia/${e.id}` });
      else if (!(e.actividades || []).some((a) => a.completa)) pendientes.push({ etapa: 'estructura', texto: `${e.nombre}: sin actividades completas`, ruta: `momento/${m.id}/experiencia/${e.id}` });
    });
  });
  if (!articulacionRegistrada(p)) pendientes.push({ etapa: 'articulacion', texto: 'Registre la articulación o marque «No aplica»' });
  if (requiereReconocimiento && !solicitudes.some((s) => s.estado === 'APROBADA')) pendientes.push({ etapa: 'reconocimientos', texto: 'Al menos una solicitud de reconocimiento con los tres Vo. Bo.' });
  return { valido: !pendientes.length, pendientes, aviso: 'Regla de finalización del CAC no documentada (F-Q-09).' };
}

/* ---------------- Persistencia (tópicos) ---------------- */
async function planeacionDe(padId) {
  const [p] = await repo.listar('planeacionesCac', { pad: padId });
  return normalizar(p || planeacionVacia({ id: padId }));
}
/** cma.cac.guardar-general — CAC T_B08 */
export async function guardarGeneral(padId, general) {
  const p = await planeacionDe(padId);
  return repo.guardar('planeacionesCac', { ...p, general: { ...p.general, ...general } });
}
/** cma.cac.guardar-momento — CAC T_C03 */
export async function guardarMomento(padId, momento) {
  const p = await planeacionDe(padId);
  const i = p.momentos.findIndex((m) => m.id === momento.id);
  if (i >= 0) p.momentos[i] = momento; else p.momentos.push(momento);
  return repo.guardar('planeacionesCac', p);
}
/** cma.cac.guardar-experiencia — CAC T_C10 */
export async function guardarExperiencia(padId, idMomento, experiencia) {
  const p = await planeacionDe(padId);
  const m = p.momentos.find((x) => x.id === idMomento);
  const i = m.experiencias.findIndex((e) => e.id === experiencia.id);
  if (i >= 0) m.experiencias[i] = experiencia; else m.experiencias.push(experiencia);
  return repo.guardar('planeacionesCac', p);
}
/** cma.cac.guardar-actividad — CAC T_C19 */
export async function guardarActividad(padId, idMomento, idExp, actividad) {
  const p = await planeacionDe(padId);
  const e = p.momentos.find((x) => x.id === idMomento)?.experiencias.find((x) => x.id === idExp);
  const i = e.actividades.findIndex((a) => a.id === actividad.id);
  if (i >= 0) e.actividades[i] = actividad; else e.actividades.push(actividad);
  return repo.guardar('planeacionesCac', p);
}
/** cma.cac.guardar-articulacion — CAC T_D05 */
export async function guardarArticulacion(padId, { articulaciones, noAplica }) {
  const p = await planeacionDe(padId);
  return repo.guardar('planeacionesCac', { ...p, articulaciones: noAplica ? [] : articulaciones, noAplica: !!noAplica });
}
/** cma.cac.publicar-ejecucion — CAC T_F04 [PROPUESTA TÉCNICA] (F-Q-09). */
export async function publicarCac(padId, plataforma) {
  const p = await planeacionDe(padId);
  return repo.guardar('planeacionesCac', { ...p, publicacion: { fecha: ahora(), plataforma } });
}
