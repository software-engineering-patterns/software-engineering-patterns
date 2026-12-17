---
title: Pipeline de despliegue
slug: pipeline-de-despliegue
category: devops
kind: pattern
summary: Un camino automatizado y por etapas del commit a producción que construye un artefacto una sola vez y lo somete a verificaciones cada vez más caras, rechazándolo en el primer fallo.
aliases:
  - Pipeline de build
  - Pipeline de CI/CD
  - Pipeline de entrega
  - Deployment Pipeline
  - Build Pipeline
  - CI/CD Pipeline
  - Release Pipeline
tags:
  - devops
  - automation
  - release-engineering
  - testing
related:
  - integración-continua
  - entrega-continua
  - despliegue-continuo
  - compila-una-vez-despliega-muchas
  - pirámide-de-pruebas
  - prueba-de-humo
  - infraestructura-como-código
  - gitops
---
# Pipeline de despliegue

## Resumen

Un pipeline de despliegue es la manifestación automatizada de tu proceso para llevar el software del control de versiones a producción. Cada commit dispara un build que produce un solo artefacto inmutable, que después pasa por una secuencia de etapas (pruebas unitarias rápidas, después pruebas de aceptación, después verificaciones de rendimiento y de seguridad, después el despliegue a los entornos) donde cada etapa es más cara y más parecida a producción que la anterior. Un candidato que falla cualquier etapa se rechaza; uno que las pasa todas queda comprobado como listo para entregarse.

## También conocido como

Pipeline de build (Build Pipeline), pipeline de CI/CD (CI/CD Pipeline), pipeline de entrega (Release Pipeline). Humble y Farley usan «deployment pipeline»; muchas herramientas dicen «pipeline» para cualquier secuencia de trabajos de build, incluidas las que se quedan muy lejos de producción. Consulta también [CI/CD](https://en.wikipedia.org/wiki/CI/CD).

## Intención

Darle a cada cambio una retroalimentación rápida y fiable sobre si está listo para entregarse, hacer visible y repetible el camino a producción, y asegurar que lo que llega a producción es exactamente el artefacto que se probó.

## Problema

Piensa en un servicio de inventario con una buena suite de pruebas unitarias y un servidor de CI que la ejecuta en cada push. Más allá de eso, las cosas se enturbian. Las pruebas de aceptación se ejecutan cada noche contra un entorno compartido, y cuando fallan nadie sabe cuál de los 30 commits del día lo causó. La suite de rendimiento se ejecuta «antes de las entregas grandes». Cada entorno recibe su propio build desde la rama de entrega, con configuraciones específicas del entorno compiladas dentro, así que el binario que está en producción en realidad nunca se probó en ningún sitio. El despliegue a staging es un script en el portátil de alguien; el despliegue a producción es otro script del que es dueño operaciones.

Hazle al equipo una pregunta simple, «¿Puede el commit `a41c9e2` ir a producción?», y nadie puede responderla sin una tarde de arqueología. ¿Qué pruebas se ejecutaron contra él? ¿Qué entorno lo tiene? ¿Fue el mismo binario? El proceso existe, pero solo como conocimiento tribal y trabajos dispersos, así que no puede dar un veredicto claro.

## Contexto y fuerzas

- **La retroalimentación rápida y la retroalimentación exhaustiva empujan en sentidos opuestos.** Quienes desarrollan necesitan una respuesta en minutos; la confianza real necesita pruebas que tardan mucho más tiempo.
- **Lo que se prueba debe ser lo que se entrega.** Volver a construir por entorno puede cambiar las dependencias, los flags del compilador o la configuración, lo que anula los resultados de las pruebas anteriores.
- **Los entornos difieren en coste.** Los entornos parecidos a producción son caros y escasos; no puedes pasar cada commit por todos ellos en paralelo.
- **La visibilidad importa.** Quienes desarrollan, quienes prueban, operaciones y la dirección necesitan ver dónde está cada cambio y por qué se detuvo.
- **Los pasos manuales todavía tienen su lugar.** Las pruebas exploratorias, la aceptación por parte de las personas usuarias y algunas aprobaciones involucran a personas.
- **Los pipelines también son software.** Necesitan versionado, revisión y mantenimiento, o se pudren como cualquier otro código.

## Solución

Modela el camino a producción como una secuencia explícita de etapas automatizadas, disparada por cada commit, que opera sobre un solo artefacto construido al inicio.

1. **Etapa de commit.** Compila, ejecuta las pruebas unitarias rápidas y el análisis estático, y construye el artefacto desplegable. Este es el build de [Integración continua](../integración-continua/). Debe terminar en minutos, porque quienes desarrollan lo esperan.
2. **Repositorio de artefactos.** Guarda el artefacto con una versión única y un digest de contenido. Cada etapa posterior obtiene este artefacto; nada se reconstruye ([Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/)).
3. **Etapa de aceptación automatizada.** Despliega el artefacto a un entorno de pruebas parecido a producción, usando el mecanismo de despliegue de producción, y ejecuta las pruebas de punta a punta y las [pruebas de aceptación](https://en.wikipedia.org/wiki/Acceptance_testing).
4. **Más etapas automatizadas** según se necesiten: capacidad y rendimiento, escaneo de seguridad, compatibilidad. Estas pueden ejecutarse en paralelo entre sí.
5. **Etapas manuales** donde añadan valor: pruebas exploratorias o aceptación por parte de las personas usuarias sobre un candidato que ya pasó las verificaciones automatizadas, que quienes prueban toman cuando están listos.
6. **Etapa de entrega.** Despliega a producción el artefacto comprobado, seguida de una [Prueba de humo](../prueba-de-humo/). En la [Entrega continua](../entrega-continua/) esto es un botón; en el [Despliegue continuo](../despliegue-continuo/) es automático.

Dos reglas sostienen la estructura. Primero, un fallo en cualquier etapa detiene a ese candidato, y en su lugar se intentará con un commit más nuevo. Segundo, cada etapa solo acepta candidatos que pasaron todas las etapas anteriores, así que la confianza se acumula conforme el candidato avanza hacia la derecha.

Los participantes son:

- **Control de versiones**: el disparador y la fuente de verdad, incluida la definición misma del pipeline.
- **Etapas**: unidades de verificación, ordenadas de la más barata y rápida a la más cara y más parecida a producción.
- **Repositorio de artefactos**: guarda artefactos inmutables y versionados.
- **Entornos**: definidos con [Infraestructura como código](../infraestructura-como-código/) para que puedan crearse y compararse de forma fiable.
- **Registro del pipeline**: la evidencia de qué candidato pasó qué etapa, visible para todos.

## Estructura

```mermaid
flowchart LR
    VCS[Commit] --> Commit[Commit stage: compile, unit tests, build artifact]
    Commit --> Repo[(Artifact repository)]
    Repo --> Accept[Acceptance stage]
    Accept --> Perf[Performance stage]
    Accept --> Sec[Security stage]
    Perf --> UAT[Manual exploratory testing]
    Sec --> UAT
    UAT --> Prod[Production deploy and smoke test]
    Commit -.->|fail| Reject[Candidate rejected]
    Accept -.->|fail| Reject
    Perf -.->|fail| Reject
    Sec -.->|fail| Reject
```

Leída de izquierda a derecha, cada etapa cuesta más y te dice más. La etapa de commit descarta de forma barata la mayoría de los cambios malos, y por eso controla el paso a todo lo demás y por eso la [Pirámide de pruebas](../pirámide-de-pruebas/) pone ahí la mayoría de las pruebas. Las etapas posteriores se ejecutan con menos frecuencia, a veces solo sobre el candidato más nuevo, saltándose los intermedios. Las etapas que no dependen entre sí se ejecutan en paralelo, así que el pipeline a menudo es un [grafo acíclico dirigido](https://en.wikipedia.org/wiki/Directed_acyclic_graph) y no una línea recta. Cada etapa lee el mismo artefacto del repositorio.

## Ejemplo

La mayoría de los equipos expresan su pipeline en el formato de configuración de una herramienta de CI. Las ideas se ven con más facilidad en TypeScript simple, y algunos equipos sí escriben sus pipelines así con herramientas de pipeline programables. Este modelo define etapas con dependencias, construye el artefacto una sola vez en la etapa de commit, pasa su digest a cada etapa posterior, ejecuta en paralelo las etapas independientes y registra la evidencia de cada candidato.

```typescript
// pipeline/pipeline.ts
export interface Artifact {
  version: string;
  digest: string; // content hash; identifies exactly what was tested
}

export interface StageContext {
  commitSha: string;
  artifact?: Artifact;
}

export interface Stage {
  name: string;
  needs: string[];
  run(ctx: StageContext): Promise<Partial<StageContext> | void>;
}

export interface StageRecord {
  stage: string;
  status: "passed" | "failed" | "skipped";
  durationMs: number;
  error?: string;
}

export async function runPipeline(stages: Stage[], commitSha: string): Promise<StageRecord[]> {
  const ctx: StageContext = { commitSha };
  const records = new Map<string, StageRecord>();
  const pending = new Set(stages.map((s) => s.name));

  while (pending.size > 0) {
    const ready = stages.filter(
      (s) => pending.has(s.name) && s.needs.every((n) => records.get(n)?.status === "passed"),
    );
    const blocked = stages.filter(
      (s) => pending.has(s.name) && s.needs.some((n) => records.has(n) && records.get(n)!.status !== "passed"),
    );

    for (const stage of blocked) {
      records.set(stage.name, { stage: stage.name, status: "skipped", durationMs: 0 });
      pending.delete(stage.name);
    }
    if (ready.length === 0) {
      if (blocked.length === 0) throw new Error("Pipeline has a cycle or an unknown dependency");
      continue;
    }

    // Independent stages run in parallel.
    await Promise.all(
      ready.map(async (stage) => {
        pending.delete(stage.name);
        const started = performance.now();
        try {
          const output = await stage.run({ ...ctx });
          if (output) Object.assign(ctx, output);
          records.set(stage.name, { stage: stage.name, status: "passed", durationMs: performance.now() - started });
        } catch (error) {
          records.set(stage.name, {
            stage: stage.name,
            status: "failed",
            durationMs: performance.now() - started,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }),
    );
  }
  return stages.map((s) => records.get(s.name)!);
}
```

Aquí está el pipeline del servicio de inventario. La etapa de commit es la única que construye algo. Todas las demás etapas usan `ctx.artifact`, y los despliegues pasan por una sola función `deploy`, así que producción se despliega exactamente igual que staging.

```typescript
// pipeline/inventory-pipeline.ts
import { runPipeline, type Stage, type StageContext } from "./pipeline.js";
import { sh, buildImage, deploy, recordEvidence } from "./tasks.js";

function requireArtifact(ctx: StageContext) {
  if (!ctx.artifact) throw new Error("No artifact: the commit stage must run first");
  return ctx.artifact;
}

const stages: Stage[] = [
  {
    name: "commit",
    needs: [],
    async run(ctx) {
      await sh("npm ci && npx tsc --noEmit && npx vitest run --project unit");
      const artifact = await buildImage("inventory-api", ctx.commitSha); // the only build
      return { artifact };
    },
  },
  {
    name: "acceptance",
    needs: ["commit"],
    async run(ctx) {
      const artifact = requireArtifact(ctx);
      await deploy("acceptance", artifact);
      await sh("npx vitest run --project acceptance", { BASE_URL: "https://inventory.acceptance.internal" });
    },
  },
  {
    name: "performance",
    needs: ["acceptance"],
    async run(ctx) {
      await deploy("perf", requireArtifact(ctx));
      await sh("npx tsx perf/reserve-stock-load.ts --p99-budget-ms=250");
    },
  },
  {
    name: "security-scan",
    needs: ["commit"],
    async run(ctx) {
      await sh(`trivy image --exit-code 1 --severity HIGH,CRITICAL ${requireArtifact(ctx).digest}`);
    },
  },
  {
    name: "staging",
    needs: ["performance", "security-scan"],
    async run(ctx) {
      await deploy("staging", requireArtifact(ctx));
      await sh("npx vitest run --project smoke", { BASE_URL: "https://inventory.staging.internal" });
    },
  },
];

const commitSha = process.env.GIT_SHA!;
const records = await runPipeline(stages, commitSha);
await recordEvidence(commitSha, records); // what a release tool reads before deploying to production
console.table(records);
process.exitCode = records.every((r) => r.status === "passed") ? 0 : 1;
```

Fíjate en que el escaneo de seguridad solo necesita la etapa de commit, así que se ejecuta junto con aceptación y rendimiento. El registro de evidencia responde directamente la pregunta de la sección del problema: para cualquier commit, puedes ver qué etapas se ejecutaron, cuáles pasaron y qué digest de artefacto probaron.

## Cuándo usarlo

- Quieres [Entrega continua](../entrega-continua/) o [Despliegue continuo](../despliegue-continuo/); el pipeline es cómo se implementa cualquiera de los dos.
- Tu proceso de entrega involucra varios tipos de pruebas y varios entornos, y necesitas saber de un vistazo en qué punto está cada cambio.
- Se han rastreado incidentes de producción hasta «el build en producción no era el build que probamos».
- Varios equipos o roles (desarrollo, pruebas, operaciones, seguridad) necesitan una definición compartida y visible de «listo para entregarse».
- El cumplimiento normativo exige evidencia de qué se probó y aprobó antes de cada entrega.

## Cuándo no usarlo

- Bibliotecas publicadas en un registro de paquetes, donde el «pipeline» es un build, una ejecución de pruebas y un paso de publicación. Basta un flujo de CI simple con un trabajo de entrega; no inventes entornos que no existen.
- Prototipos muy tempranos sin personas usuarias, donde un solo build de commit es toda la retroalimentación que necesitas.
- Como sustituto de la retroalimentación rápida. Añadir etapas sin mantener corta la etapa de commit convierte el pipeline en una cola lenta y empuja a quienes desarrollan de vuelta a agrupar cambios.
- Cuando el mismo artefacto no se puede promover porque tiene valores específicos del entorno compilados dentro. Corrige eso primero sacando la configuración del build ([Configuración externalizada](../configuración-externalizada/)); si no, el pipeline demuestra menos de lo que parece.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Retroalimentación rápida de la etapa de commit, retroalimentación exhaustiva de las etapas posteriores | Construir y mantener el pipeline es trabajo de ingeniería continuo |
| Lo que llega a producción es exactamente lo que se probó | Necesita entornos parecidos a producción, que cuestan dinero |
| El estado y el historial de cada cambio son visibles | Las etapas posteriores lentas o inestables crean colas y erosionan la confianza |
| El despliegue se ensaya en cada entorno antes de producción | Las definiciones de pipeline en formatos propios de una herramienta pueden atarte a un proveedor |
| Produce un rastro de auditoría con evidencia de cada entrega | Los pipelines largos tientan a los equipos a saltarse etapas «solo esta vez» |

La tensión central está entre la velocidad de la retroalimentación y la profundidad de la confianza. Pon todo en una sola etapa y quienes desarrollan esperan una hora por commit; pon muy poco en el pipeline y el verde significa poco. El diseño por etapas lo resuelve ordenando las verificaciones de baratas a caras y haciendo que la etapa temprana y rápida rechace la mayoría de los cambios malos. El trabajo continuo es mantener honesta cada etapa (sin pruebas inestables, sin verificaciones saltadas) y lo bastante rápida como para que todo siga siendo el camino más fácil a producción.

## Notas de implementación

- **Mantén la definición del pipeline en el control de versiones** junto al código que construye, y revisa sus cambios como cualquier otro código.
- **Falla rápido, pero informa de todo.** Deja de promover de inmediato un candidato que falló, mientras sigues publicando los logs y los informes de pruebas para que la causa sea fácil de encontrar.
- **Las etapas posteriores toman el candidato más nuevo.** Si las pruebas de aceptación tardan 30 minutos y mientras tanto llegan cinco commits, prueba después el más nuevo en lugar de encolar los cinco.
- **Despliega con el mismo mecanismo en todas partes.** Si producción usa un script distinto, el pipeline nunca probó tu despliegue.
- **Trata la velocidad del pipeline como una métrica de producto.** Rastrea el tiempo de entrega del commit a producción y la duración de cada etapa.
- **Hazlo visible.** Una vista compartida de qué commit está en qué etapa evita las conversaciones de «¿ya se desplegó?».
- **Variaciones.** En [GitOps](../gitops/), la etapa de entrega escribe la nueva versión del artefacto en un repositorio de configuración, y un agente en el clúster la aplica. La idea del pipeline no cambia; solo difiere el mecanismo del último paso.

## Usos conocidos

- Humble y Farley describieron en detalle el pipeline de despliegue en *Continuous Delivery* (2010), a partir de su artículo anterior con Chris Read, «The Deployment Production Line» (2006), que surgió de proyectos de ThoughtWorks.
- GoCD, creado en ThoughtWorks, se diseñó alrededor de pipelines de despliegue con etapas explícitas y promoción de artefactos.
- Jenkins Pipeline, los pipelines de GitLab CI/CD, los workflows de GitHub Actions y Azure Pipelines expresan todos las etapas y las dependencias como código.
- Spinnaker, creado en Netflix, modela pipelines de entrega de varias etapas con estrategias de despliegue como canario y rojo/negro (azul-verde).

## Patrones relacionados

- [Integración continua](../integración-continua/): la etapa de commit del pipeline.
- [Entrega continua](../entrega-continua/): la disciplina que implementa el pipeline; el pipeline es su mecanismo central.
- [Despliegue continuo](../despliegue-continuo/): un pipeline cuya etapa de entrega se ejecuta de forma automática.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): la regla de que cada etapa usa el mismo artefacto.
- [Pirámide de pruebas](../pirámide-de-pruebas/): orienta qué pruebas van en qué etapa.
- [Prueba de humo](../prueba-de-humo/): la verificación rápida después de cada etapa de despliegue.
- [Infraestructura como código](../infraestructura-como-código/): mantiene reproducibles los entornos del pipeline.
- [GitOps](../gitops/): una variación de la etapa de entrega guiada por un repositorio de configuración.

## Referencias y lecturas adicionales

- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, capítulo 5, «Anatomy of the Deployment Pipeline». <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Martin Fowler, «DeploymentPipeline», martinfowler.com, 2013. <https://martinfowler.com/bliki/DeploymentPipeline.html>
- Jez Humble, «Patterns», continuousdelivery.com. <https://continuousdelivery.com/implementing/patterns/>
- Dave Farley, *Continuous Delivery Pipelines: How to Build Better Software Faster*, autopublicado, 2021.
- DORA, «Capabilities: Deployment automation». <https://dora.dev/capabilities/deployment-automation/>
- Documentación de Jenkins, «Pipeline». <https://www.jenkins.io/doc/book/pipeline/>
- Documentación de GitLab, «CI/CD pipelines». <https://docs.gitlab.com/ci/pipelines/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 8, «Release Engineering». <https://sre.google/sre-book/release-engineering/>
- Jez Humble, Chris Read y Dan North, «The Deployment Production Line», Proceedings of the Agile 2006 Conference, IEEE, 2006.
- Wikipedia, «Continuous delivery» (el artículo «Deployment pipeline» redirige ahí). <https://en.wikipedia.org/wiki/Continuous_delivery>
