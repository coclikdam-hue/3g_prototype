/** cma.personas.consultar-lider — CAC T_C08 y búsqueda de líder en CADI T_B03. Fuente real pendiente (Q-5.1-02, F-Q-27). */
import * as repo from '../datos/repositorio.js';
import { consultaExterna } from './simulador.js';

export function consultarPersona(documentoONombre = '') {
  const t = documentoONombre.trim().toLowerCase();
  return consultaExterna('Fuente de personas', 'cma.personas.consultar-lider', async () =>
    (await repo.listar('funcionarios')).filter((p) => !t || p.documento.toLowerCase().includes(t) || p.nombreCompleto.toLowerCase().includes(t)));
}
