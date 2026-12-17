/**
 * Consulta simulada del Centro de Gestión del Conocimiento y el Aprendizaje (CGCA) y del Banco
 * de Problemas. CADI T_C14 (mensajes MF03/MF04 con P_CGCA) y T_C07. Integración real pendiente
 * (CSV de proveedores, E7 00:27:26; P7 7.2.4; Q-HU-01) [REQUIERE VALIDACIÓN].
 */
import * as repo from '../datos/repositorio.js';
import { consultaExterna } from './simulador.js';

/** Búsqueda por título, autor o proveedor (E2 RF-CADIP-013). */
export function consultarRecursosCgca({ texto = '', campo = 'titulo' } = {}) {
  return consultaExterna('CGCA', 'cma.cgca.consultar-recursos', async () => {
    const [recursos, proveedores] = await Promise.all([repo.listar('recursosCgca'), repo.listar('proveedores')]);
    const t = texto.trim().toLowerCase();
    return recursos.map((r) => ({ ...r, nombreProveedor: proveedores.find((p) => p.id === r.proveedor)?.nombre || '—' }))
      .filter((r) => !t || String({ titulo: r.titulo, autor: r.autor, proveedor: r.nombreProveedor }[campo] || '').toLowerCase().includes(t));
  });
}

/** Búsqueda en el Banco de Problemas (E2 RF-CADIP-007). Estructura del banco pendiente (Q-HU-01). */
export function consultarBancoProblemas(texto = '') {
  return consultaExterna('Banco de Problemas', 'cma.banco-problemas.consultar', async () => {
    const t = texto.trim().toLowerCase();
    return (await repo.listar('problemas')).filter((p) => !t || p.nombre.toLowerCase().includes(t));
  });
}
