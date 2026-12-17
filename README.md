# Prototipo CMA 3.0 — Campo Multidimensional de Aprendizaje

Prototipo funcional en HTML, CSS y JavaScript puro (sin compilación), construido por incrementos
según «Historias de Usuario CMA 3.0 - Prototipo» (77 historias, 9 incrementos).

## Cómo abrirlo
Necesita un servidor estático (los módulos ES y la lectura de JSON no funcionan con doble clic):

```bash
cd prototipo
python -m http.server 8000      # o: npx http-server -p 8000
# abrir http://localhost:8000
```

## Estado
| Incremento | Historias | Estado |
|---|---|---|
| 0. Base visual, datos y simulación | HU-01 a HU-07 | Aprobado |
| 1. CADI fases A y B: parametrización y registro de PAD | HU-08 a HU-15 | Aprobado |
| 2. CADI: Mis campos y planeación «Este es tu CADI» | HU-16 a HU-22 | Aprobado |
| 3. CADI fase C: Estructura (problema, experiencias, actividades, recursos) | HU-23 a HU-35 | Aprobado |
| 4. CADI: acciones formativas y finalización | HU-36 a HU-39 | Aprobado |
| 5. CADI: revisión, aprobación y virtualización (fases D y E) | HU-40 a HU-46 | Aprobado |
| 6. CAI Ruta de Aprendizaje y Genérico | HU-47 a HU-59 | Aprobado |
| 7. CAC: planeación, articulación y reconocimientos | HU-60 a HU-72 | Construido, en revisión |
| 8 | HU-73 a HU-77 | Pendiente |

## Estructura (sección 2.1)
- `index.html` — SPA con menú lateral, encabezado y contenedor de vistas.
- `css/tokens.css` — colores, tipografía, radios y sombras (únicos valores visuales). `layout.css`, `componentes.css`, `vistas.css`.
- `js/config.js` — adaptador de datos (`json` | `api`), demora simulada, interruptor de errores.
- `js/datos/repositorio.js` — única puerta a los datos: `listar`, `obtener`, `guardar`, `eliminar`.
- `js/datos/adaptador-json.js` — lee `data/` según `data/manifiesto.json`; guarda cambios en localStorage.
- `js/datos/adaptador-api.js` — misma interfaz, vacía (interfaz real pendiente, Q-5.1-01).
- `js/servicios/` — una función por tópico «cma.*» de los BPMN (registro en `topicos.js`), agrupadas por dominio.
- `js/flujo/maquina-estados.js` — estados, transiciones por perfil y bitácora.
- `js/nucleo/` — sesión (perfil simulado), permisos, enrutador y utilidades.
- `js/componentes/` — íconos, componentes de la línea gráfica y plantilla.
- `js/vistas/` — una vista por pantalla.
- `data/catalogos`, `data/externos` (Academusoft, CGCA, Moodle, personas, Banco de Problemas), `data/cma`.

## Reemplazar datos de prueba por datos reales
1. Reemplazar los archivos de `data/externos/` por extractos con la misma estructura (conservar `idOrigen`), o
2. Implementar `js/datos/adaptador-api.js` y cambiar `adaptador: 'json'` por `'api'` en `js/config.js`.

Los registros llevan `id`, `idOrigen`, `fuente`, `estado`, `fechaCreacion`, `fechaActualizacion`,
`usuarioActualizacion`; los valores sin respaldo documental llevan `valorPrueba: true`.

## Rutas del incremento 1
- `#/administracion` → Parametrización CADI (perfil Administrador CADI): listado, asistente, ruta manual, sincronizar con Académico.
- `#/planeacion` → Administración de PAD (perfiles administradores), `#/planeacion/nuevo` registro de PAD, `#/planeacion/:id/editar`.
- `#/depuracion` → «Reglas configurables» (campos propuestos M03, obligatorios de prueba).

## Rutas del incremento 2
- `#/campos` → Mis campos (perfil Gestor del Conocimiento; otros perfiles consultan su ámbito).
- `#/campos/:id` → tablero del campo (M01); `/contexto` (M02), `/pad` justificación (M03), `/rea` (M04), `/fases` fases de la MCA.
- Las planeaciones viven en `data/cma/planeaciones/<pad>.json`; el manifiesto admite `archivos: [...]` para entidades de varios archivos.
- Catálogos nuevos: `verbos.json`, `fases-mca.json`, `etapas-problema.json`, `apartados-cadi.json`. Reglas nuevas: `ia-justificacion-posgrado`, `ia-redaccion-rea`.

## Rutas del incremento 3
- `#/campos/:id/problema` → Solución de problema / Experiencia de aprendizaje (M06), mapa del problema, etapas y control G_C05.
- `#/campos/:id/actividad/:act` → asistente de actividad (`nueva` con `?etapa=N` o `?experiencia=id`, `&volver=`): información general e idioma, lugares, recursos CGCA/externos/propios, software, fases 4 y 5, instrumentos, fases 7 y 8, competencias (Pregrado).
- `#/campos/:id/actividades` → lienzo por etapas, línea de tiempo, cronograma editable y tabla de actividades (M05).
- `#/campos/:id/recursos` → recursos consolidados de todas las actividades.
- Catálogos nuevos (valores de prueba salvo dimensiones MEDIT): `dimensiones`, `unidades-regionales`, `lineas-traslocales`, `software`, `instrumentos`, `lengua-extranjera`, `competencias-saberpro`, `competencias-especificas`.
- `pad-0025` es un PAD de prueba parametrizado en inglés (escenario 1 de lengua extranjera).

## Rutas del incremento 4
- `#/campos/:id/acciones` → acciones formativas: postulado de Persona Transhumana, mínimo dos mejoras y transformaciones (G_C08); botón «Finalizar planeación».
- «Finalizar planeación» (tablero y acciones) valida los apartados obligatorios (T_C24): con pendientes abre un modal agrupado por etapa con enlaces; sin pendientes pide confirmación y pasa el PAD a «En revisión» (o «En revisión (observado)») con la edición bloqueada y registro en la bitácora.
- `#/campos/:id/documento` → documento imprimible de la planeación («Guardar como PDF»); se abre desde el menú «⋮» del encabezado del campo o desde «Descargar PDF» en Administración del PAD.
- Escenarios de demostración en `data/escenarios/` (lanzador ▦): «CADI incompleto» (REA al 90 % y etapa 4 sin actividad) y «CADI con estructura completa» (solo faltan las acciones formativas). «Restablecer datos de demostración» los deshace.
- Catálogos nuevos (valores de prueba): `postulados.json`, `mejoras.json`. Regla nueva: `minimos-problema-experiencias` (desactivada, F-Q-12).

## Rutas del incremento 5
- `#/campos` para Revisor Facultad, Revisor Posgrados y Revisor EFAD muestra la bandeja de revisión de su nivel; para Virtualidad, la bandeja de PAD por virtualizar. «Ver todos los campos del ámbito» abre la lista de consulta (`#/campos?vista=todos`).
- `#/campos/:id/revision` → pestaña Revisión: el revisor agrega observaciones por apartado, devuelve o aprueba; el profesor ve las observaciones, las marca como atendidas y vuelve a finalizar. Las pestañas y el tablero marcan los apartados con observaciones sin atender.
- `#/campos/:id/publicacion` → pestaña Publicación: «Simular montaje» en Moodle, registro obligatorio del ID del curso y cierre en «Aprobado–Virtualizado», con la trazabilidad completa.
- Escenarios nuevos: «CADI en revisión» y «Recorrido CADI completo» (deja pad-0018 al inicio y borra sus observaciones, correspondencias y cambios de estado posteriores al registro).
- Transiciones nuevas en `estados.json`: aprobación de Posgrados, observación EFAD y virtualización sin EFAD (solo con la regla `efad-no-revisa-posgrado`). Reglas nuevas: `coordinador-puede-observar` (desactivada, F-C-03), `estado-aprobacion-posgrado` (F-Q-16), `efad-no-revisa-posgrado` (desactivada, F-Q-01). Se cambian en la consola de depuración.

## Rutas del incremento 6 (CAI)
- `#/administracion/parametrizacion-cai` → Parametrización CAI (Administrador CAI): Ruta de Aprendizaje asociada al pensum (consulta PAD CAI de Académico) o Genérico, en español o inglés.
- `#/planeacion/cai` → Administración del CAI: registro por tipo (Ruta: facultad/programa o «Transversal» y líder; Genérico: oficina a cargo y correo del área) y competencias opcionales con nivel.
- `#/campos/:id` dispara la vista según el tipo de campo (CADI o CAI). Rutas CAI: `/general` (información, justificación ≤ 4000, REA general), `/estructura` (Diagnóstico, Nivelatorio y momentos adicionales), `/momento/:m`, `/momento/:m/actividad/:act` (asistente de 6 pasos con lugar por semana), `/acciones`, `/revision`, `/publicacion`, `/documento` (completo o `?momento=`).
- Revisión de un solo nivel «General (CAI)» (Administrador CAI y Revisor General); aprobación al estado de la regla `estado-aprobacion-cai` (F-Q-19); virtualización con la regla `virtualizacion-cai` y selección de instancia Moodle (Pregrado, Posgrado o Institución).
- Datos nuevos: `oficinas.json`, `competencias-cai.json`, PAD CAI de Académico y pensum CAI, `pad-cai-001` (Ruta, parcial) y `pad-cai-002` (Genérico). Escenarios «CAI Ruta listo para acciones» y «CAI Genérico en revisión». Reglas: obligatorios por tipo y duraciones de prueba.
- El idioma del campo (ES/EN) cambia rótulos de la planeación CAI.

## Rutas del incremento 7 (CAC)
- `#/planeacion/cac` → Administración del CAC (Administrador CAC): listado y asistente semilla → asociaciones → datos (idioma, denominación, código, facultad, unidad, líder) → resumen. Crea parametrización, PAD tipo CAC y planeación vacía.
- `#/campos/:id` (CAC, Líder del CAC): tablero con 4 etapas. `/general` (justificación con IA, problema del Banco, aportes, postulado transhumanista, enfoque), `/estructura` (momentos), `/momento/:m`, `/momento/:m/experiencia/:e` (datos, grupo y población objetivo, líder, 9 fases), `/momento/:m/experiencia/:e/actividad/:a` (asistente de 6 pasos con lugar por sesión), `/articulacion`, `/reconocimientos`, `/reconocimientos/:sol` (formato MIUF085), `/publicacion` (finalizar, publicar, consultar participación y generar).
- `#/credenciales` → bandeja de Vo.Bo. (Coordinador CAC, Decano, Dirección de Interacción Social, en ese orden) y reconocimientos generados; `#/credenciales/:sol` detalle con firma o devolución.
- Escenarios nuevos: «CAC con las cuatro etapas completas» (`cac-listo`) y «Recorrido CAC desde el inicio» (`recorrido-cac`).
- Reglas nuevas: `estado-finalizacion-cac`, `estado-publicacion-cac`, `plataforma-ejecucion-cac` (Moodle o APP CAC, por validar) y `finalizar-requiere-reconocimiento-cac`.

## Herramientas
- `#/componentes` — galería de componentes (HU-05).
- `#/depuracion` — entidades cargadas, motor de estados con permisos y bitácora, sistemas simulados y tópicos.
- Lanzador (ícono de cuadrícula) → «Restablecer datos de demostración».

## Decisiones vigentes
- Nombres de personas ficticios en `data/externos/personas/funcionarios.json` (D-18), en lugar de los de los mockups.
- Donde el mockup contradice la documentación se aplica lo documentado conservando el diseño (sección 2.7).
- Tipografía Outfit (licencia SIL OFL) como equivalente libre; paleta muestreada de los mockups (Q-HU-06).
- Parametrización CADI vive en Administración; la administración de PAD en Planeación.
- Registro de PAD: Pregrado (Admin General, Decano, Coordinador); Posgrado (Director y Coordinador de Posgrado).
- La lista de campos obligatorios del PAD es una regla de prueba editable (`data/catalogos/reglas.json`).
- Descargas y «Revisar» se habilitan en incrementos posteriores.
- Completitud = apartados obligatorios completos / obligatorios (D-11). La lista de 7 obligatorios sale de HU-38 CA2 y está marcada por validar.
- Etapas del problema con los nombres de E2 RF-CADIP-009 (D-01); las 9 fases de la MCA van en su propia pestaña.
- Avance general, Colaboración, Trazabilidad y Calidad de datos se muestran «por definir» (D-11). Evidencias queda fuera del alcance (D-12).
- La IA (justificación Posgrado y redacción de REA) es simulada: arma la propuesta con lo escrito y nunca la aplica sin revisión.
- pad-0018 se mantiene «En edición» para poder editar la planeación (el mockup M01 lo muestra «En revisión»).
- Cuatro etapas por campo con una actividad cada una; el REA de la actividad se toma del REA de la solución o experiencia de origen.
- PAD en español: lengua extranjera «No» o «Parcialmente» (justificación ≥ 50 palabras); PAD en inglés: «Totalmente» y nivel 5 forzados.
- Objetivos de las etapas y secciones de la semana no documentados: se muestran «por definir».
- Pantallas pequeñas (≤ 760 px): el menú lateral se abre con el botón de menú del encabezado; pestañas, pasos y tablas se desplazan en horizontal; los bloques se apilan (`css/movil.css`, propuesta técnica: los mockups solo muestran escritorio).
- Los adjuntos (recursos propios, instrumentos) solo guardan el nombre del archivo; vista y descarga simuladas.
- Mejoras: se usa «seleccionar» porque el profesor elige de una lista (E1 RF-CADIP-032 y RF-CADIPOS-035, «mejoras de aprendizaje aplicables»); E2 RF-CADIP-025 dice «registrar». Decisión del 17-12-2026. El catálogo sigue con valores de prueba (Q-4.2-05).
- Antes de pasar a «En revisión» se pide confirmación (propuesta del prototipo); el paso automático sigue por validar (F-Q-03).
- El PDF usa la impresión del navegador; las URL del CGCA quedan visibles y enlazadas.
- Orden de revisión Facultad (Pregrado) o Posgrados → EFAD → Virtualidad (propuesta, F-Q-01). Posgrados aprueba a «Aprobado–Facultad» por defecto (F-Q-16).
- Las observaciones se acumulan como «sin enviar» y se envían al devolver; «Aprobar» se deshabilita mientras haya observaciones sin enviar. Al devolver se notifica al profesor en la campana.
- El coordinador puede registrar observaciones; devolver depende de la regla de prueba `coordinador-puede-observar` (contradicción F-C-03).
- El montaje en Moodle es manual y fuera del CMA; el prototipo lo simula y no ofrece exportación (F-Q-08).
- CAI: el responsable del Genérico se toma de la oficina (dato de prueba, F-Q-24); la parametrización independiente del CAI se hace por analogía con CADI y está por validar; Diagnóstico y Nivelatorio son fijos y no se eliminan.
- CAI: la virtualización está marcada «por validar» y se habilita con regla; las duraciones (48/144/96 horas, 16 semanas Ruta, 2 a 4 Genérico) son valores de prueba editables.
- CAC: catálogos documentados en E2 (postulados transhumanistas RF-CAC-005, población objetivo interna/externa RF-CAC-EXP-004, tipos de aporte y enfoques de evidencia). La lista de postulados de E2 podría reemplazar el catálogo de prueba de CADI (Q-4.2-05). Los ámbitos del CAC siguen como valores de prueba (F-Q-33).
- CAC: el solicitante del reconocimiento es el Líder (F-Q-28); Vo.Bo. Coordinador → Decano → Dirección de Interacción Social (F-Q-30); estados «Planeación finalizada» y «Publicado para ejecución» provisionales (F-Q-09).
- CAC: la etapa 4 se cuenta completa con al menos una solicitud aprobada; una insignia por experiencia; lugar por sesión; el Decano de prueba pertenece a la Facultad de Ciencias Agropecuarias.
- CAC: la interfaz queda en español con un distintivo del idioma; el contenido se registra en el idioma elegido.
