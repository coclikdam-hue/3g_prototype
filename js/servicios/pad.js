/** Tópicos cma.pad.* */
import * as repo from '../datos/repositorio.js';
import { cambiarEstado } from '../flujo/maquina-estados.js';

/**
 * cma.pad.validar-obligatorios — CADI T_B04; CAI T_B03.
 * @param {object} pad
 * @param {{campo:string, etiqueta:string}[]} obligatorios
 * @returns {{valido:boolean, pendientes:string[]}}
 */
export function validarObligatoriosPad(pad, obligatorios = []) {
  const vacio = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
  const pendientes = obligatorios.filter((o) => vacio(pad[o.campo])).map((o) => o.etiqueta);
  return { valido: pendientes.length === 0, pendientes };
}

/** cma.pad.registrar — CADI T_B05; CAI T_B06. Crea el PAD en «En edición». */
export async function registrarPad(pad, perfil) {
  const borrador = await repo.guardar('pads', { ...pad, estado: null });
  const r = await cambiarEstado(borrador, 'EN_EDICION', perfil, { comentario: 'Registro del PAD' });
  if (!r.ok) await repo.eliminar('pads', borrador.id);
  return r;
}
