/**
 * Arranque del prototipo CMA 3.0: repositorio, sesión simulada, motor de estados, plantilla y
 * enrutador por hash (HU-01, HU-02, HU-04). [PROPUESTA TÉCNICA]
 */
import * as repo from './datos/repositorio.js';
import * as sesion from './nucleo/sesion.js';
import * as motor from './flujo/maquina-estados.js';
import * as enrutador from './nucleo/enrutador.js';
import { aplicarPermisos, puedeMenu } from './nucleo/permisos.js';
import * as plantilla from './componentes/plantilla.js';
import { esc } from './nucleo/util.js';
import * as inicio from './vistas/inicio.js';
import * as modulo from './vistas/modulo.js';
import * as componentes from './vistas/componentes.js';
import * as depuracion from './vistas/depuracion.js';
import * as administracion from './vistas/administracion.js';
import * as parametrizacionCadi from './vistas/parametrizacion-cadi.js';
import * as administracionPad from './vistas/administracion-pad.js';
import * as padFormulario from './vistas/pad-formulario.js';
import * as misCampos from './vistas/mis-campos.js';
import * as campoTablero from './vistas/campo-tablero.js';
import * as campoContexto from './vistas/campo-contexto.js';
import * as campoPad from './vistas/campo-pad.js';
import * as campoRea from './vistas/campo-rea.js';
import * as campoFases from './vistas/campo-fases.js';
import * as campoProblema from './vistas/campo-problema.js';
import * as campoActividades from './vistas/campo-actividades.js';
import * as campoActividad from './vistas/campo-actividad.js';
import * as campoRecursos from './vistas/campo-recursos.js';
import * as campoAcciones from './vistas/campo-acciones.js';
import * as campoDocumento from './vistas/campo-documento.js';
import * as campoRevision from './vistas/campo-revision.js';
import * as campoPublicacion from './vistas/campo-publicacion.js';
import * as repo2 from './datos/repositorio.js';
import { perfilActivo } from './nucleo/sesion.js';
import * as parametrizacionCai from './vistas/parametrizacion-cai.js';
import * as administracionCai from './vistas/administracion-cai.js';
import * as caiPlan from './vistas/cai-planeacion.js';
import * as caiMomento from './vistas/cai-momento.js';
import * as caiActividad from './vistas/cai-actividad.js';
import * as caiRevision from './vistas/cai-revision.js';
import * as caiDocumento from './vistas/cai-documento.js';
import * as parametrizacionCac from './vistas/parametrizacion-cac.js';
import * as cacPlan from './vistas/cac-planeacion.js';
import * as cacActividad from './vistas/cac-actividad.js';
import * as cacCierre from './vistas/cac-cierre.js';
import * as credenciales from './vistas/credenciales.js';
import * as analitica from './vistas/analitica.js';
import * as competencias from './vistas/competencias.js';
import * as recursos from './vistas/recursos.js';
import * as demostracion from './vistas/demostracion.js';
import * as ecosistema from './nucleo/ecosistema.js';
import { toast } from './componentes/ui.js';

/** Las pantallas compartidas de /campos/:id se resuelven según el tipo de campo (CADI, CAI o CAC; incrementos 6 y 7). */
const porTipo = (cadi, caiVista, cacVista = cadi) => async (c, p) => {
  const pad = await repo2.obtener('pads', p.id);
  return (pad?.tipoCampo === 'CAI' ? caiVista : pad?.tipoCampo === 'CAC' ? cacVista : cadi)(c, p);
};

const MODULOS = [];
const MENU = ['campos', 'planeacion', 'recursos', 'analitica', 'credenciales', 'administracion'];

async function arrancar() {
  const raiz = document.getElementById('app');
  if (ecosistema.bloqueado(raiz)) return;
  try {
    await repo.iniciar();
    await sesion.iniciar();
    await motor.iniciar();
  } catch (err) {
    raiz.innerHTML = `<div style="padding:40px;font-family:sans-serif"><h2>No se pudieron cargar los datos del prototipo</h2>
      <p>${esc(err.message)}</p><p>Abra el prototipo desde un servidor estático local (por ejemplo <code>python -m http.server</code> en la carpeta del prototipo), no con doble clic sobre index.html.</p></div>`;
    throw err;
  }
  const perfil = ecosistema.perfilDelEnlace();
  ecosistema.conectarAuditoria();
  await plantilla.montar(raiz);
  if (perfil) toast(`Perfil activo: ${perfil}`);

  // Resultado visible de HU-01: entidades cargadas en la consola del navegador
  const defs = repo.definiciones();
  const tabla = await Promise.all(Object.keys(defs).map(async (e) => ({ entidad: e, archivo: defs[e].archivo || defs[e].archivos.join(", "), registros: (await repo.listar(e)).length })));
  console.info(`[CMA 3.0] Adaptador «${repo.nombreAdaptador}»: ${tabla.length} entidades cargadas`);
  console.table(tabla);

  enrutador.ruta('/inicio', (c) => inicio.render(c), { titulo: 'Inicio' });
  MODULOS.forEach((m) => enrutador.ruta(`/${m}`, (c) => modulo.render(c, { idMenu: m }), { titulo: m }));
  enrutador.ruta('/campos', (c, p) => misCampos.render(c, p), { titulo: 'Mis campos' });
  enrutador.ruta('/campos/:id', porTipo(campoTablero.render, caiPlan.tablero, cacPlan.tablero), { titulo: 'Tablero del campo' });
  enrutador.ruta('/campos/:id/general', porTipo(caiPlan.general, caiPlan.general, cacPlan.general), { titulo: 'Este es tu campo' });
  enrutador.ruta('/campos/:id/estructura', porTipo(caiPlan.estructura, caiPlan.estructura, cacPlan.estructura), { titulo: 'Estructura' });
  enrutador.ruta('/campos/:id/momento/:m', porTipo(caiMomento.render, caiMomento.render, cacPlan.momento), { titulo: 'Momento' });
  enrutador.ruta('/campos/:id/momento/:m/experiencia/:e', (c, p) => cacPlan.experiencia(c, p), { titulo: 'Experiencia del CAC' });
  enrutador.ruta('/campos/:id/momento/:m/experiencia/:e/actividad/:act', (c, p) => cacActividad.render(c, p), { titulo: 'Actividad del CAC' });
  enrutador.ruta('/campos/:id/articulacion', (c, p) => cacCierre.articulacion(c, p), { titulo: 'Articulación del CAC' });
  enrutador.ruta('/campos/:id/reconocimientos', (c, p) => cacCierre.reconocimientos(c, p), { titulo: 'Microcredenciales e insignias' });
  enrutador.ruta('/campos/:id/reconocimientos/:sol', (c, p) => cacCierre.solicitud(c, p), { titulo: 'Solicitud de reconocimiento' });
  enrutador.ruta('/campos/:id/momento/:m/actividad/:act', (c, p) => caiActividad.render(c, p), { titulo: 'Actividad del CAI' });
  enrutador.ruta('/campos/:id/contexto', (c, p) => campoContexto.render(c, p), { titulo: 'Contexto académico' });
  enrutador.ruta('/campos/:id/pad', (c, p) => campoPad.render(c, p), { titulo: 'PAD' });
  enrutador.ruta('/campos/:id/rea', (c, p) => campoRea.render(c, p), { titulo: 'REA' });
  enrutador.ruta('/campos/:id/fases', (c, p) => campoFases.render(c, p), { titulo: 'Fases de la MCA' });
  enrutador.ruta('/campos/:id/problema', (c, p) => campoProblema.render(c, p), { titulo: 'Problema / Experiencia' });
  enrutador.ruta('/campos/:id/actividades', (c, p) => campoActividades.render(c, p), { titulo: 'Etapas y actividades' });
  enrutador.ruta('/campos/:id/actividad/:act', (c, p) => campoActividad.render(c, p), { titulo: 'Actividad' });
  enrutador.ruta('/campos/:id/acciones', porTipo(campoAcciones.render, caiPlan.acciones), { titulo: 'Acciones' });
  enrutador.ruta('/campos/:id/revision', porTipo(campoRevision.render, caiRevision.revision), { titulo: 'Revisión' });
  enrutador.ruta('/campos/:id/publicacion', porTipo(campoPublicacion.render, caiRevision.publicacion, cacCierre.publicacion), { titulo: 'Publicación' });
  enrutador.ruta('/campos/:id/documento', porTipo(campoDocumento.render, caiDocumento.render), { titulo: 'Descargar PDF' });
  enrutador.ruta('/campos/:id/recursos', (c, p) => campoRecursos.render(c, p), { titulo: 'Recursos del campo' });
  enrutador.ruta('/administracion', (c) => administracion.render(c), { titulo: 'Administración' });
  enrutador.ruta('/administracion/parametrizacion-cadi', (c, p) => parametrizacionCadi.listado(c, { nueva: p.query.nueva }), { titulo: 'Parametrización CADI' });
  enrutador.ruta('/administracion/parametrizacion-cadi/nueva', (c) => parametrizacionCadi.asistente(c), { titulo: 'Nueva parametrización CADI' });
  enrutador.ruta('/administracion/parametrizacion-cai', (c, p) => parametrizacionCai.listado(c, { nueva: p.query.nueva }), { titulo: 'Parametrización CAI' });
  enrutador.ruta('/administracion/parametrizacion-cai/nueva', (c) => parametrizacionCai.asistente(c), { titulo: 'Nueva parametrización CAI' });
  // Los perfiles del CAI ven en «Planeación» la administración del CAI (HU-48).
  enrutador.ruta('/planeacion', (c, p) => (administracionCai.GRUPOS_CAI.includes(perfilActivo()?.grupo) ? administracionCai.listado(c, p)
    : perfilActivo()?.grupo === parametrizacionCac.GRUPO ? parametrizacionCac.listado(c, p) : administracionPad.render(c, p)), { titulo: 'Planeación' });
  enrutador.ruta('/planeacion/cac', (c, p) => parametrizacionCac.listado(c, p), { titulo: 'Administración del CAC' });
  enrutador.ruta('/planeacion/cac/nuevo', (c) => parametrizacionCac.asistente(c), { titulo: 'Parametrizar CAC' });
  enrutador.ruta('/credenciales', (c) => credenciales.bandeja(c), { titulo: 'Credenciales' });
  enrutador.ruta('/credenciales/:sol', (c, p) => credenciales.detalle(c, p), { titulo: 'Solicitud de reconocimiento' });
  enrutador.ruta('/planeacion/cai', (c, p) => administracionCai.listado(c, p), { titulo: 'Administración del CAI' });
  enrutador.ruta('/planeacion/cai/nuevo', (c) => administracionCai.crear(c), { titulo: 'Crear CAI' });
  enrutador.ruta('/planeacion/cai/:id/editar', (c, p) => administracionCai.editar(c, p), { titulo: 'Editar CAI' });
  enrutador.ruta('/planeacion/nuevo', (c) => padFormulario.crear(c), { titulo: 'Crear PAD' });
  enrutador.ruta('/planeacion/:id/editar', (c, p) => padFormulario.editar(c, p), { titulo: 'Editar PAD' });
  enrutador.ruta('/analitica', (c) => analitica.catalogo(c), { titulo: 'Analítica' });
  enrutador.ruta('/analitica/tablero', (c, p) => analitica.tablero(c, p), { titulo: 'Panel institucional CADI' });
  enrutador.ruta('/analitica/programa', (c, p) => analitica.programa(c, p), { titulo: 'Reporte por programa' });
  enrutador.ruta('/analitica/reporte/:id', (c, p) => analitica.reporte(c, p), { titulo: 'Reporte' });
  enrutador.ruta('/administracion/competencias', (c) => competencias.listado(c), { titulo: 'Competencias y niveles' });
  enrutador.ruta('/administracion/competencias/niveles', (c) => competencias.niveles(c), { titulo: 'Grupos de niveles de desempeño' });
  enrutador.ruta('/recursos', (c) => recursos.proveedores(c), { titulo: 'Proveedores de recursos' });
  enrutador.ruta('/recursos/:prov', (c, p) => recursos.recursos(c, p), { titulo: 'Recursos del proveedor' });
  enrutador.ruta('/recursos/:prov/cargas', (c, p) => recursos.cargas(c, p), { titulo: 'Historial de cargas' });
  enrutador.ruta('/demostracion', (c) => demostracion.panel(c), { titulo: 'Demostración' });
  enrutador.ruta('/demostracion/pendientes', (c) => demostracion.pendientes(c), { titulo: 'Pendientes de validación' });
  enrutador.ruta('/componentes', (c) => componentes.render(c), { titulo: 'Componentes' });
  enrutador.ruta('/depuracion', (c) => depuracion.render(c), { titulo: 'Consola de depuración' });

  const cont = document.getElementById('contenido');
  enrutador.iniciar(async (r) => {
    if (!r) { location.hash = '#/inicio'; return; }
    plantilla.cerrarFlotantes();
    plantilla.pintarMenu(`#${r.camino}`);
    cont.innerHTML = '';
    const idMenu = r.camino.split('/')[1];
    if (MENU.includes(idMenu) && !puedeMenu(idMenu)) await modulo.render(cont, { idMenu });
    else await r.vista(cont, r.params);
    aplicarPermisos(cont);
    document.title = `${r.titulo === 'Inicio' ? '' : `${r.titulo.charAt(0).toUpperCase()}${r.titulo.slice(1)} · `}CMA 3.0 — Campo Multidimensional de Aprendizaje`;
    cont.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  sesion.alCambiarPerfil(() => enrutador.refrescar());
}

arrancar();
