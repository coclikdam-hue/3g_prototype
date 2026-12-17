/**
 * Registro de tópicos «cma.*» de los BPMN → función JavaScript (HU-07 CA1; sección 2.3).
 * Al reemplazar la simulación por un worker de Camunda o una API, solo cambia la implementación.
 */
import * as academico from './academico.js';
import * as parametrizacion from './parametrizacion.js';
import * as pad from './pad.js';
import * as notificacion from './notificacion.js';
import * as planeacion from './planeacion.js';
import * as cgca from './cgca.js';
import * as estado from './estado.js';
import * as cac from './cac.js';
import * as personas from './personas.js';
import * as reconocimiento from './reconocimiento.js';

export const TOPICOS = [
  { topico: 'cma.academico.consultar-pad', funcion: 'consultarPadAcademico', fn: academico.consultarPadAcademico, tareas: 'CADI T_A02; CAI T_A02; CAC T_A01', externo: 'Academusoft' },
  { topico: 'cma.parametrizacion.validar-coincidencia', funcion: 'validarCoincidencia', fn: parametrizacion.validarCoincidencia, tareas: 'CADI T_A05; CAI T_A05' },
  { topico: 'cma.parametrizacion.validar-criterios-cac', funcion: 'validarCriteriosCac', fn: parametrizacion.validarCriteriosCac, tareas: 'CAC T_A04', aviso: 'F-Q-11' },
  { topico: 'cma.parametrizacion.guardar-cac', funcion: 'guardarParametrizacionCac', fn: parametrizacion.guardarParametrizacionCac, tareas: 'CAC T_A07' },
  { topico: 'cma.pad.validar-obligatorios', funcion: 'validarObligatoriosPad', fn: pad.validarObligatoriosPad, tareas: 'CADI T_B04; CAI T_B03' },
  { topico: 'cma.pad.registrar', funcion: 'registrarPad', fn: pad.registrarPad, tareas: 'CADI T_B05; CAI T_B06' },
  { topico: 'cma.notificacion.profesor-asignado', funcion: 'notificar', fn: notificacion.notificar, tareas: 'CADI T_B06', aviso: 'F-Q-06' },
  { topico: 'cma.notificacion.asignacion-cai', funcion: 'notificar', fn: notificacion.notificar, tareas: 'CAI T_B07', aviso: 'F-Q-06' },
  { topico: 'cma.cgca.consultar-recursos', funcion: 'consultarRecursosCgca', fn: cgca.consultarRecursosCgca, tareas: 'CADI T_C14 (MF03/MF04)', externo: 'CGCA', aviso: 'Integración por validar' },
  { topico: 'cma.banco-problemas.consultar', funcion: 'consultarBancoProblemas', fn: cgca.consultarBancoProblemas, tareas: 'CADI T_C07', externo: 'Banco de Problemas', aviso: 'Q-HU-01' },
  { topico: 'cma.planeacion.validar-rea', funcion: 'validarRea', fn: planeacion.validarRea, tareas: 'CADI T_C05' },
  { topico: 'cma.planeacion.generar-semanas', funcion: 'generarSemanas', fn: planeacion.generarSemanas, tareas: 'CADI T_C11; CAI T_C11' },
  { topico: 'cma.planeacion.generar-sesiones', funcion: 'generarSesiones', fn: planeacion.generarSesiones, tareas: 'CAC T_C12' },
  { topico: 'cma.planeacion.validar-lugares', funcion: 'validarLugares', fn: planeacion.validarLugares, tareas: 'CADI T_C13; CAI T_C13; CAC T_C14' },
  { topico: 'cma.planeacion.asignar-niveles', funcion: 'asignarNiveles', fn: planeacion.asignarNiveles, tareas: 'CADI T_C20' },
  { topico: 'cma.planeacion.validar-finalizacion', funcion: 'validarFinalizacion', fn: planeacion.validarFinalizacion, tareas: 'CADI T_C24; CAI T_C25' },
  { topico: 'cma.estado.*', funcion: 'cambiarEstado', fn: estado.cambiarEstado, tareas: 'CADI T_B05, T_D01, T_D05, T_D07, T_D09, T_E04; CAI T_D01, T_D04, T_D06, T_E03; CAC T_F03' },
  { topico: 'cma.cac.heredar-general', funcion: 'heredarDatosCac', fn: cac.heredarDatosCac, tareas: 'CAC T_C02' },
  { topico: 'cma.cac.guardar-general', funcion: 'guardarGeneral', fn: cac.guardarGeneral, tareas: 'CAC T_B08' },
  { topico: 'cma.cac.guardar-momento', funcion: 'guardarMomento', fn: cac.guardarMomento, tareas: 'CAC T_C03' },
  { topico: 'cma.cac.guardar-experiencia', funcion: 'guardarExperiencia', fn: cac.guardarExperiencia, tareas: 'CAC T_C10' },
  { topico: 'cma.cac.guardar-actividad', funcion: 'guardarActividad', fn: cac.guardarActividad, tareas: 'CAC T_C19' },
  { topico: 'cma.cac.guardar-articulacion', funcion: 'guardarArticulacion', fn: cac.guardarArticulacion, tareas: 'CAC T_D05' },
  { topico: 'cma.personas.consultar-lider', funcion: 'consultarPersona', fn: personas.consultarPersona, tareas: 'CAC T_C08; CADI T_B03', externo: 'Fuente de personas', aviso: 'Q-5.1-02, F-Q-27' },
  { topico: 'cma.academico.consultar-campos', funcion: 'consultarCamposDisponibles', fn: academico.consultarCamposDisponibles, tareas: 'CAC T_D02', aviso: 'F-Q-26' },
  { topico: 'cma.reconocimiento.validar-solicitud', funcion: 'validarSolicitud', fn: reconocimiento.validarSolicitud, tareas: 'CAC T_E04' },
  { topico: 'cma.cac.validar-finalizacion', funcion: 'validarFinalizacionCac', fn: cac.validarFinalizacionCac, tareas: 'CAC T_F02', aviso: 'F-Q-09' },
  { topico: 'cma.cac.publicar-ejecucion', funcion: 'publicarCac', fn: cac.publicarCac, tareas: 'CAC T_F04', aviso: 'F-Q-09' },
  { topico: 'cma.reconocimiento.consultar-participacion', funcion: 'consultarParticipacion', fn: reconocimiento.consultarParticipacion, tareas: 'CAC T_F05', externo: 'Ejecución CAC', aviso: 'F-Q-10' },
  { topico: 'cma.reconocimiento.generar-microcredencial', funcion: 'generarMicrocredencial', fn: reconocimiento.generarMicrocredencial, tareas: 'CAC T_F06', aviso: 'F-Q-31' },
  { topico: 'cma.reconocimiento.generar-insignia', funcion: 'generarInsignia', fn: reconocimiento.generarInsignia, tareas: 'CAC T_F07', aviso: 'F-Q-31' },
];

export const servicio = (topico) => TOPICOS.find((t) => t.topico === topico)?.fn;
