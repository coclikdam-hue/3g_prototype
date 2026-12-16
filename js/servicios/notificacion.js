/**
 * Tópicos cma.notificacion.profesor-asignado (CADI T_B06) y cma.notificacion.asignacion-cai (CAI T_B07).
 * Bandeja simulada en la campana del encabezado; el canal real no está documentado (F-Q-06).
 */
import * as repo from '../datos/repositorio.js';
import { ahora } from '../nucleo/util.js';

export function notificar(destinatario, mensaje, datos = {}) {
  return repo.guardar('notificaciones', {
    para: destinatario, mensaje, leida: false, fecha: ahora(), ...datos,
  });
}

export async function marcarLeidas(persona) {
  const lista = await repo.listar('notificaciones', { para: persona, leida: false });
  await Promise.all(lista.map((n) => repo.guardar('notificaciones', { ...n, leida: true })));
}
