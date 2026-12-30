/**
 * Conexión de CMA 3.0 con el ecosistema MEDIT [PROPUESTA TÉCNICA].
 * Usa la capa común js/ecosistema.js (idéntica en los cuatro prototipos):
 *  - si MEDIT desactiva el módulo CMA 3.0 o suspende la institución, muestra un aviso en lugar de la aplicación;
 *  - envía a la auditoría de MEDIT cada cambio de estado y cada reconocimiento;
 *  - acepta el perfil con el que se entra desde el portal: #/campos/pad-0018?perfil=GestorConocimiento.
 * Sin datos de los otros sitios, CMA 3.0 funciona igual que antes.
 */
import * as repo from '../datos/repositorio.js';
import * as sesion from './sesion.js';
import { esc } from './util.js';

const eco = window.Ecosistema;

/** Texto del bloqueo, o '' si CMA 3.0 puede abrirse. */
const bloqueo = () => (eco.suspendida() ? 'La universidad suspendió temporalmente el ingreso. Los datos se conservan.'
  : !eco.modulo('cma3') ? 'El módulo CMA 3.0 está inactivo para la universidad. Los datos se conservan y vuelven al activarlo en MEDIT.' : '');

/** Si el módulo está inactivo pinta el aviso y devuelve true. */
export function bloqueado(raiz) {
  const motivo = bloqueo();
  // Si MEDIT cambia el módulo desde otra pestaña, la página se pone al día.
  eco.alCambiar((que) => { if ((que.includes('medit') || que.includes('todo')) && bloqueo() !== motivo) location.reload(); });
  if (!motivo) return false;
  raiz.innerHTML = `<main class="eco-pausa"><img src="assets/img/logo-cma.png" alt="" width="72"><h1>CMA 3.0 no está disponible</h1><p>${esc(motivo)}</p>
    <p class="fila" style="justify-content:center"><a class="btn btn--primario" href="${esc(eco.url('medit', '#modulos-ucund'))}">Abrir MEDIT</a><a class="btn btn--suave" href="${esc(eco.url('portal'))}">Ir al portal</a></p></main>`;
  return true;
}

/** Perfil pedido en el enlace. Se quita de la dirección para que «Atrás» y recargar no lo repitan. */
export function perfilDelEnlace() {
  const [camino, consulta] = location.hash.split('?');
  const q = new URLSearchParams(consulta || ''); const id = q.get('perfil');
  if (!id) return '';
  q.delete('perfil');
  history.replaceState(null, '', `${camino}${q.size ? `?${q}` : ''}`);
  if (!sesion.listaPerfiles().some((p) => p.id === id)) return '';
  sesion.cambiarPerfil(id);
  return sesion.perfilActivo().rotulo;
}

const actor = () => sesion.personaActiva()?.nombreCompleto || 'Sistema';
export const registrar = (accion, tipo = 'Planeación') => eco.registrar(accion, tipo, actor());

/** Cada cambio de estado queda en la bitácora de CMA 3.0 y en la auditoría de MEDIT. Los registros de un escenario no se repiten. */
export function conectarAuditoria() {
  repo.alCambiar(async ({ entidad, registro, accion }) => {
    if (accion !== 'crear') return;
    if (entidad === 'bitacora' && Date.now() - new Date(registro.fecha) < 60000 && registro.estadoAnterior !== registro.estadoNuevo) {
      const pad = await repo.obtener('pads', registro.pad);
      const [de, a] = await Promise.all([registro.estadoAnterior, registro.estadoNuevo].map(async (c) => (await repo.listar('estados', { codigo: c }))[0]?.nombre || c));
      registrar(`«${pad?.campo || registro.pad}» pasó ${de ? `de ${de} ` : ''}a ${a}`);
    }
  });
}

/** Accesos a los otros sitios para el lanzador de aplicaciones. */
export const enlaces = () => [['medit', 'Gobierno del ecosistema, módulos y auditoría'], ['portal', 'Servicios para la comunidad universitaria'], ['verificador', 'Autenticidad de las credenciales']]
  .map(([id, texto]) => ({ nombre: eco.SITIOS[id].nombre, url: eco.url(id), texto }));
