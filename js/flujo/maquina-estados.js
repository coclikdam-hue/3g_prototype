/**
 * Motor de estados y bitácora de trazabilidad (HU-06).
 * Catálogo y transiciones: data/catalogos/estados.json (sección 2.5 de las historias).
 * Catálogo [CONTRADICCIÓN DOCUMENTAL] F-C-01; transiciones [PROPUESTA TÉCNICA].
 */
import * as repo from '../datos/repositorio.js';
import { persona } from '../nucleo/sesion.js';
import { ahora } from '../nucleo/util.js';

let estados = [];
let transiciones = [];
let reglas = [];
const regla = (id) => reglas.find((r) => r.id === id)?.valor;

export async function iniciar() {
  estados = await repo.listar('estados');
  transiciones = await repo.listar('transiciones');
  reglas = await repo.listar('reglas');
}

export const catalogo = () => estados;
export const listaTransiciones = () => transiciones;
export const estado = (codigo) => estados.find((e) => e.codigo === codigo) || null;
/** CA5: En edición y Observado habilitan la edición; los demás la bloquean. */
export const esEditable = (codigo) => !!estado(codigo)?.editable;

function evaluar(t, registro, perfil) {
  const tipoCampo = registro.tipoCampo || 'CADI';
  if (!t.aplicaA.includes(tipoCampo)) return `La transición «${t.nombre}» no aplica a ${tipoCampo}.`;
  if (t.soloTipo && !t.soloTipo.includes(registro.tipo)) return `«${t.nombre}» solo aplica a ${t.soloTipo.join(', ')}.`;
  if (!perfil) return 'No hay perfil activo.';
  if (t.requiereRegla && !regla(t.requiereRegla)) return `«${t.nombre}» solo aplica si la regla «${t.requiereRegla}» está activa (${t.nota || 'por validar'}).`;
  const excepcion = t.permiteConRegla && regla(t.permiteConRegla);
  if (perfil.cambiaEstados === false && t.ejecuta !== 'Sistema' && !excepcion) return `El perfil ${perfil.rotulo} puede consultar y gestionar, pero no cambiar estados (E2 reglas 3 y 5).`;
  if (!t.grupos.includes(perfil.grupo)) return `«${t.nombre}» la ejecuta: ${t.grupos.join(', ')}.`;
  return null;
}

/** Transiciones que salen del estado actual, con indicación de si el perfil puede ejecutarlas. */
export function transicionesDisponibles(registro, perfil) {
  const actual = registro.estado ?? null;
  return transiciones
    .filter((t) => t.de.includes(actual))
    .filter((t) => t.aplicaA.includes(registro.tipoCampo || 'CADI'))
    .map((t) => ({ ...t, destino: estado(t.a), motivo: evaluar(t, registro, perfil) }));
}

/**
 * cambiarEstado (CA2): rechaza transiciones no definidas o no permitidas al perfil y explica el motivo.
 * Registra cada cambio en la bitácora (CA3).
 * @returns {Promise<{ok:boolean, motivo?:string, registro?:object, transicion?:object}>}
 */
export async function cambiarEstado(registro, destino, perfil, { comentario = '', entidad = 'pads' } = {}) {
  const actual = registro.estado ?? null;
  const dest = estado(destino);
  if (!dest) return { ok: false, motivo: `El estado «${destino}» no existe en el catálogo.` };
  if (!dest.activo) return { ok: false, motivo: `El estado «${dest.nombre}» está inactivo: no tiene transiciones documentadas (F-Q-02).` };
  reglas = await repo.listar('reglas'); // las reglas de prueba se pueden cambiar en la sesión
  // Puede haber varias transiciones al mismo destino (p. ej. Facultad o Posgrados): se usa la primera permitida.
  const candidatas = transiciones.filter((x) => x.de.includes(actual) && x.a === destino && x.aplicaA.includes(registro.tipoCampo || 'CADI'));
  if (!candidatas.length) {
    const de = actual ? estado(actual)?.nombre || actual : '(sin estado)';
    return { ok: false, motivo: `No hay una transición definida de «${de}» a «${dest.nombre}».` };
  }
  const t = candidatas.find((x) => !evaluar(x, registro, perfil));
  if (!t) return { ok: false, motivo: evaluar(candidatas[0], registro, perfil) };

  const guardado = await repo.guardar(entidad, { ...registro, estado: destino });
  await repo.guardar('bitacora', {
    pad: registro.id, entidad, estadoAnterior: actual, estadoNuevo: destino,
    perfil: perfil.grupo, persona: perfil.persona, fecha: ahora(),
    comentario: comentario || `${t.nombre} (${t.tareas})`, transicion: t.id, topico: t.topico,
  });
  return { ok: true, registro: guardado, transicion: t };
}

/** CA4: bitácora del PAD en orden cronológico. */
export async function bitacora(idRegistro) {
  const filas = await repo.listar('bitacora', { pad: idRegistro });
  return filas
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))
    .map((f) => ({ ...f, nombrePersona: persona(f.persona)?.nombreCompleto || f.persona }));
}
