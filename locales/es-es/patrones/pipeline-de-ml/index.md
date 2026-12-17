---
title: Pipeline de ML
slug: pipeline-de-ml
category: ai-and-ml
kind: pattern
summary: Expresa la preparación de datos, el entrenamiento, la evaluación y el registro como un grafo versionado de pasos en contenedores que se pueden volver a ejecutar de forma independiente, para que un modelo se pueda reconstruir de forma automática y reproducible.
aliases:
  - Pipeline de flujo de trabajo
  - Pipeline de entrenamiento
  - Pipeline de MLOps
  - ML Pipeline
  - Workflow Pipeline
  - Training Pipeline
  - MLOps Pipeline
tags:
  - mlops
  - orchestration
  - reproducibility
  - automation
related:
  - versionado-de-modelos
  - almacén-de-características
  - transformación
  - evaluación-continua-del-modelo
  - pipeline-de-despliegue
  - tuberías-y-filtros
  - orquestación
  - puntos-de-control
---
# Pipeline de ML

## Resumen

Un pipeline de ML convierte los pasos que producen un modelo (ingesta, validación, transformación, entrenamiento, evaluación, registro) en un grafo declarado de pasos separados, cada uno con entradas y salidas tipadas, que ejecuta un orquestador. Como cada paso está aislado, versionado y registra sus artefactos, puedes volver a ejecutar un paso, usar la caché para el resto, reentrenar con un calendario o un disparador y saber exactamente cómo se hizo cualquier modelo. El pipeline, no el modelo, pasa a ser aquello que desarrollas y entregas.

## También conocido como

Pipeline de flujo de trabajo (Workflow Pipeline, el nombre que usan Lakshmanan, Robinson y Munn), pipeline de entrenamiento (Training Pipeline), pipeline de MLOps (MLOps Pipeline).

## Intención

Hacer que la producción de modelos sea repetible, automatizable e inspeccionable dividiéndola en pasos bien definidos que se puedan desarrollar, probar, escalar y volver a ejecutar de forma independiente, y conectando esos pasos mediante artefactos registrados en lugar de un estado compartido de notebook.

## Problema

Una empresa minorista prevé la demanda semanal de 40 000 productos para que los almacenes puedan pedir inventario. El primer modelo salió del notebook de una científica de datos: una celda que consultaba las ventas, unas cuantas celdas de [ingeniería de características](https://en.wikipedia.org/wiki/Feature_engineering), una celda de entrenamiento, un gráfico de errores y una celda final que copiaba el archivo del modelo a una unidad compartida. Cada lunes alguien abría el notebook, ejecutaba las celdas de arriba abajo, revisaba el gráfico a ojo y le avisaba al equipo de plataforma para desplegar.

Esto funcionó hasta que dejó de funcionar. La científica de datos se fue de vacaciones y su suplente ejecutó las celdas en otro orden, entrenando con características calculadas a partir de los datos de la semana pasada. Un cambio de esquema en el origen convirtió un indicador de promoción de booleano a cadena, el notebook trató en silencio a cada producto como «en promoción» y las previsiones se duplicaron. Nadie lo notó hasta que los almacenes se llenaron de muebles de jardín. Cuando el equipo intentó reentrenar con más frecuencia para captar los cambios de temporada, descubrió que el notebook completo tardaba nueve horas en una máquina, sobre todo en un paso de características que solo necesitaba ejecutarse cuando cambiaban los datos crudos.

Sculley y sus colegas describen esta forma como «selvas de pipelines» y «código pegamento»: un sistema de ML en producción donde el modelo es una caja pequeña rodeada de scripts improvisados para la recopilación, la extracción y la verificación de datos sobre los que nadie puede razonar. El problema no es el modelo. Es que el proceso que construye el modelo existe solo como una secuencia de acciones manuales.

## Contexto y fuerzas

- **Los modelos se deterioran.** La [deriva de concepto](https://en.wikipedia.org/wiki/Concept_drift) significa que un modelo se debe reentrenar con regularidad, así que el proceso de construcción se ejecuta muchas veces, no una.
- **Los pasos tienen formas muy distintas.** La validación de datos es barata, el cálculo de características es paralelo sobre los datos y pesado, el entrenamiento puede necesitar GPUs, la evaluación necesita la línea base de producción. Un solo script en una sola máquina no le queda bien a ninguno.
- **Los datos son una entrada, tanto como el código.** Una reconstrucción con el mismo código y datos distintos da un modelo distinto, así que la reproducibilidad requiere fijar ambos.
- **Los fallos silenciosos son los peligrosos.** Los datos malos rara vez tumban el entrenamiento; producen un modelo plausible pero equivocado.
- **La velocidad de experimentación importa.** Las personas científicas de datos necesitan iterar rápido, y un proceso pesado que frena los experimentos se va a esquivar.
- **La propiedad está dividida.** Los ingenieros de datos, los científicos de datos y los ingenieros de plataforma son dueños cada uno de partes del flujo y necesitan interfaces claras entre ellas.

## Solución

Descompón la producción de modelos en pasos conectados como un [grafo acíclico dirigido](https://en.wikipedia.org/wiki/Directed_acyclic_graph) (DAG). Cada paso es una unidad en un contenedor con entradas y salidas declaradas y tipadas. Los pasos nunca comparten memoria ni archivos locales; se comunican solo mediante artefactos escritos en almacenamiento duradero y registrados en un almacén de metadatos. Un orquestador ejecuta el grafo, en [orden topológico](https://en.wikipedia.org/wiki/Topological_sorting), en el cómputo que necesite cada paso.

Los participantes son:

- **Definición del pipeline**: código que declara los pasos, sus dependencias y sus parámetros. Se versiona en el control de código fuente como cualquier otro código.
- **Pasos (componentes)**: programas autocontenidos, como la ingesta de datos, la validación de datos, la transformación, el entrenamiento, la evaluación y el registro. Cada uno es [idempotente](https://en.wikipedia.org/wiki/Idempotence): las mismas entradas producen salidas equivalentes.
- **Artefactos**: conjuntos de datos, estadísticas, esquemas, características transformadas, modelos entrenados y informes de evaluación, cada uno guardado de forma inmutable e identificado por URI y hash de contenido.
- **Almacén de metadatos**: registra cada ejecución, cada ejecución de un paso y qué artefactos consumió y produjo cada una. De aquí salen el linaje y la caché.
- **Orquestador**: programa los pasos, reintenta los fallos, guarda en caché los resultados cuyas entradas no cambiaron y expone el historial de ejecuciones.
- **Compuertas**: pasos cuyo trabajo es detener el pipeline, como una verificación de esquema que falla ante datos inesperados o un paso de evaluación que se niega a registrar un modelo peor que el actual.
- **Disparadores**: lo que inicia una ejecución: un calendario, la llegada de datos nuevos, un cambio de código o una alerta de la [Evaluación continua del modelo](../evaluación-continua-del-modelo/).

La salida de una ejecución exitosa es una versión registrada del modelo con su linaje completo, que se entrega al [Versionado de modelos](../versionado-de-modelos/) para su promoción. El pipeline no despliega directamente a las personas usuarias; produce un candidato.

## Estructura

```mermaid
flowchart LR
    T((Trigger)) --> I[Ingest]
    I --> V{Validate data}
    V -->|schema or stats violation| X[Stop and alert]
    V --> F[Transform features]
    F --> TR[Train]
    TR --> E{Evaluate vs production}
    E -->|worse| X
    E -->|better| RG[Register model version]
    I -. artifacts and lineage .-> M[(Metadata store)]
    F -. artifacts and lineage .-> M
    TR -. artifacts and lineage .-> M
    E -. artifacts and lineage .-> M
```

Un disparador inicia una ejecución. La ingesta toma una fotografía de los datos crudos para que la ejecución quede fijada a ella. La validación compara el esquema y las estadísticas de la fotografía con lo esperado y detiene la ejecución si divergen. La transformación calcula las características, idealmente con el mismo código que usa el servicio (ver [Transformación](../transformación/)). El entrenamiento produce un artefacto del modelo, y la evaluación lo compara con el modelo que está actualmente en producción usando los mismos datos reservados. Solo se registra un modelo que pasa la compuerta. Cada paso registra lo que leyó y escribió, así que una ejecución posterior puede saltarse cualquier paso cuyas entradas no hayan cambiado.

## Ejemplo

Los pipelines reales se ejecutan en un orquestador como Kubeflow Pipelines, Apache Airflow o un servicio en la nube, con cada paso en su propio contenedor. El TypeScript de abajo muestra la mecánica esencial en miniatura: pasos tipados, un ejecutor de DAG con caché por hash de contenido, registro del linaje y compuertas. Los cuerpos de los pasos llaman a los servicios que hacen el trabajo pesado.

```typescript
import { createHash } from "node:crypto";

export interface Artifact {
  readonly uri: string;
  readonly sha256: string;
}

export interface StepContext {
  readonly runId: string;
  readonly params: Readonly<Record<string, string | number>>;
}

export interface Step<I extends Record<string, Artifact>, O extends Record<string, Artifact>> {
  readonly name: string;
  readonly version: string; // bump when the step's code changes behavior
  readonly dependsOn: readonly string[];
  run(inputs: I, ctx: StepContext): Promise<O>;
}

export class GateFailure extends Error {
  constructor(public readonly step: string, reason: string) {
    super(`${step} gate failed: ${reason}`);
    this.name = "GateFailure";
  }
}

export interface MetadataStore {
  findCached(cacheKey: string): Promise<Record<string, Artifact> | undefined>;
  record(entry: {
    runId: string; step: string; cacheKey: string;
    inputs: Record<string, Artifact>; outputs: Record<string, Artifact>; cached: boolean;
  }): Promise<void>;
}

type AnyStep = Step<Record<string, Artifact>, Record<string, Artifact>>;

export class PipelineRunner {
  constructor(private readonly steps: readonly AnyStep[], private readonly metadata: MetadataStore) {}

  async run(ctx: StepContext): Promise<Map<string, Record<string, Artifact>>> {
    const outputs = new Map<string, Record<string, Artifact>>();
    for (const step of this.topologicalOrder()) {
      const inputs = Object.assign({}, ...step.dependsOn.map((d) => outputs.get(d)!)) as Record<string, Artifact>;
      const cacheKey = this.cacheKey(step, inputs, ctx);

      const cached = await this.metadata.findCached(cacheKey);
      const produced = cached ?? (await step.run(inputs, ctx));
      await this.metadata.record({ runId: ctx.runId, step: step.name, cacheKey, inputs, outputs: produced, cached: !!cached });
      outputs.set(step.name, produced);
    }
    return outputs;
  }

  // Same step code, same parameters, same input content: reuse the earlier result.
  private cacheKey(step: AnyStep, inputs: Record<string, Artifact>, ctx: StepContext): string {
    const inputHashes = Object.entries(inputs).sort().map(([k, a]) => `${k}=${a.sha256}`);
    return createHash("sha256")
      .update(JSON.stringify([step.name, step.version, inputHashes, ctx.params]))
      .digest("hex");
  }

  private topologicalOrder(): AnyStep[] {
    const byName = new Map(this.steps.map((s) => [s.name, s]));
    const visited = new Set<string>();
    const visiting = new Set<string>();
    const order: AnyStep[] = [];
    const visit = (name: string): void => {
      if (visited.has(name)) return;
      if (visiting.has(name)) throw new Error(`cycle at ${name}`);
      const step = byName.get(name);
      if (!step) throw new Error(`unknown step ${name}`);
      visiting.add(name);
      step.dependsOn.forEach(visit);
      visiting.delete(name);
      visited.add(name);
      order.push(step);
    };
    this.steps.forEach((s) => visit(s.name));
    return order;
  }
}
```

Aquí está el pipeline de previsión de demanda construido con esas piezas. Los pasos de validación y de evaluación son compuertas; el paso de registro entrega el resultado al registro de modelos.

```typescript
declare const warehouse: { snapshotSales(weeks: number): Promise<Artifact> };
declare const dataChecks: { profile(a: Artifact): Promise<{ nullRate: Record<string, number>; schemaMatches: boolean }> };
declare const featureJob: { compute(sales: Artifact, transformVersion: string): Promise<Artifact> };
declare const trainingJob: { fit(features: Artifact, params: Record<string, string | number>): Promise<Artifact> };
declare const evaluator: { mape(model: Artifact | "production", holdout: Artifact): Promise<number> };
declare const modelRegistry: { register(model: Artifact, lineageRunId: string): Promise<string> };
declare const metadataStore: MetadataStore;

const none = {} as Record<string, Artifact>;

const ingest: AnyStep = {
  name: "ingest", version: "1", dependsOn: [],
  run: async (_in, ctx) => ({ sales: await warehouse.snapshotSales(Number(ctx.params.weeks)) }),
};

const validate: AnyStep = {
  name: "validate", version: "3", dependsOn: ["ingest"],
  run: async ({ sales }) => {
    const profile = await dataChecks.profile(sales);
    if (!profile.schemaMatches) throw new GateFailure("validate", "sales schema changed");
    const worst = Object.entries(profile.nullRate).find(([, rate]) => rate > 0.02);
    if (worst) throw new GateFailure("validate", `${worst[0]} is ${(worst[1] * 100).toFixed(1)}% null`);
    return none;
  },
};

const transform: AnyStep = {
  name: "transform", version: "7", dependsOn: ["ingest", "validate"],
  run: async ({ sales }) => ({ features: await featureJob.compute(sales, "demand-features@7") }),
};

const train: AnyStep = {
  name: "train", version: "4", dependsOn: ["transform"],
  run: async ({ features }, ctx) => ({ model: await trainingJob.fit(features, ctx.params) }),
};

const evaluate: AnyStep = {
  name: "evaluate", version: "2", dependsOn: ["train", "transform"],
  run: async ({ model, features }) => {
    const [candidate, production] = await Promise.all([
      evaluator.mape(model, features), evaluator.mape("production", features),
    ]);
    // Require a real improvement, not noise.
    if (candidate > production * 0.98) {
      throw new GateFailure("evaluate", `MAPE ${candidate.toFixed(3)} vs production ${production.toFixed(3)}`);
    }
    return none;
  },
};

const register: AnyStep = {
  name: "register", version: "1", dependsOn: ["train", "evaluate"],
  run: async ({ model }, ctx) => {
    await modelRegistry.register(model, ctx.runId);
    return none;
  },
};

const pipeline = new PipelineRunner([ingest, validate, transform, train, evaluate, register], metadataStore);

try {
  await pipeline.run({ runId: crypto.randomUUID(), params: { weeks: 104, learningRate: 0.05, maxDepth: 8 } });
} catch (error) {
  if (error instanceof GateFailure) console.warn(`pipeline stopped safely: ${error.message}`);
  else throw error;
}
```

Cambiar solo `learningRate` vuelve a ejecutar el entrenamiento, la evaluación y el registro, mientras que los resultados de la ingesta, la validación y la transformación vienen de la caché. Un cambio de esquema en el indicador de promoción ahora detiene la ejecución en la compuerta de validación en lugar de producir previsiones duplicadas, y cada modelo registrado apunta de vuelta a un ID de ejecución cuyo linaje nombra la fotografía exacta de las ventas y el código de características. (En el paso de evaluación, un pipeline real calificaría contra una división reservada dedicada en lugar de las características de entrenamiento; el atajo mantiene corto el ejemplo).

## Cuándo usarlo

- Un modelo se reentrena más que de vez en cuando, con un calendario o en respuesta a la deriva.
- Más de una persona o equipo contribuye a los pasos que construyen un modelo.
- Los pasos tienen necesidades de cómputo muy distintas, como el cálculo distribuido de características y el entrenamiento con GPU.
- Necesitas reproducibilidad y linaje para auditorías, depuración o decisiones reguladas.
- Quieres pasar de un notebook al entrenamiento continuo, la automatización de «nivel 1» que describe la guía de MLOps de Google.
- Los pasos caros se deberían guardar en caché para que los experimentos iteren rápido.

## Cuándo no usarlo

- La investigación exploratoria donde los pasos mismos cambian cada hora; formalizar demasiado pronto congela la forma equivocada. Promueve el trabajo a un pipeline una vez que se estabilice.
- Un modelo entrenado una vez y reentrenado rara vez o nunca, como un clasificador congelado incrustado en una versión del firmware de un dispositivo.
- Llamar a un modelo fundacional hospedado mediante una API sin entrenamiento ni ajuste fino; no hay nada que construir, aunque la evaluación todavía se puede automatizar.
- Cuando una ejecución completa tarda minutos en una máquina y la gestiona una sola persona. Un solo script bien probado bajo control de versiones, con una verificación de datos al inicio, puede bastar hasta que aparezcan las fuerzas de arriba.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Modelos reproducibles con linaje desde los datos hasta la predicción | El orquestador, el almacén de metadatos y los contenedores son infraestructura real que operar |
| Las compuertas detectan los datos malos y los modelos débiles antes de la publicación | Depurar a través de contenedores es más difícil que ir paso a paso en un notebook |
| La caché y el cómputo por paso hacen que reentrenar sea más rápido y más barato | Las fronteras entre pasos añaden sobrecarga de serialización y costes de almacenamiento de artefactos |
| Las interfaces claras permiten que los equipos sean dueños de los pasos de forma independiente | Una granularidad de pasos mal elegida crea monolitos o un enjambre de pasos diminutos |
| Hace posible el entrenamiento continuo y los disparadores de reentrenamiento automatizados | Los umbrales de las compuertas necesitan ajuste; demasiado estrictos bloquean buenos modelos, demasiado laxos dejan pasar los malos |

La tensión central está entre el rigor y la velocidad de iteración. Cada frontera, esquema y compuerta añade seguridad y cuesta flexibilidad, y las personas científicas de datos van a rodear un pipeline que convierte un experimento de una línea en una hora de espera. Resuélvelo permitiendo que el mismo código de los pasos se ejecute localmente contra muestras pequeñas y en el orquestador a escala completa, usando la caché de forma agresiva para que solo se vuelvan a ejecutar los pasos que cambiaron, y empezando con pocos pasos gruesos (ingesta, validación, entrenamiento, evaluación) que solo divides cuando las necesidades de cómputo o la propiedad de un paso divergen.

## Notas de implementación

- **Distingue esto de un pipeline de despliegue.** Un [Pipeline de despliegue](../pipeline-de-despliegue/) compila y publica código. Un pipeline de ML es en sí mismo código que un pipeline de despliegue debería probar y publicar; sus ejecuciones producen modelos. Las configuraciones maduras tienen ambos, más un camino de publicación para los modelos mediante el [Versionado de modelos](../versionado-de-modelos/).
- **Distingue esto de Tuberías y filtros.** [Tuberías y filtros](../tuberías-y-filtros/) transmite registros a través de etapas dentro del proceso o por mensajería. Los pasos de un pipeline de ML intercambian artefactos completos por lotes, y su valor viene de la caché, el linaje y las compuertas.
- **Comparte el código de transformación con el servicio.** El desfase entre entrenamiento y servicio es el fallo clásico. Usa [Transformación](../transformación/) o un [Almacén de características](../almacén-de-características/) para que el paso de transformación y el camino de servicio ejecuten la misma lógica.
- **Fija los datos, no solo el código.** La ingesta debería tomar una fotografía o referenciar una versión inmutable de los datos de origen; una consulta contra una tabla viva no es reproducible.
- **Valida las distribuciones, no solo los esquemas.** Una columna con el tipo correcto y el doble de la media habitual es el fallo más común. Compara las estadísticas con una línea base.
- **Haz que los pasos sean idempotentes y reintentables.** El orquestador los va a reintentar y volver a ejecutar. Para los pasos de entrenamiento largos, escribe [Puntos de control](../puntos-de-control/) para que un reintento continúe en lugar de reiniciar.
- **Versiona el código de los pasos de forma explícita.** Las claves de la caché deben incluir la versión del código del paso, o una corrección de bug se va a saltar porque las entradas parecen no haber cambiado.
- **Prueba el pipeline mismo.** Ejecútalo de punta a punta en la integración continua con un conjunto de datos de prueba diminuto, y haz pruebas unitarias de la lógica de cada paso. El ML Test Score de Breck y sus colegas es una lista de verificación útil.
- **Aquí prefiere la orquestación a la coreografía.** Un motor central de [Orquestación](../orquestación/) con un historial de ejecuciones visible le queda mucho mejor al trabajo de ML que pasos que reaccionan a los eventos de los demás.

## Usos conocidos

- TensorFlow Extended (TFX) define componentes estándar (ExampleGen, StatisticsGen, SchemaGen, ExampleValidator, Transform, Trainer, Evaluator, Pusher) y los ejecuta en orquestadores como Kubeflow Pipelines o Apache Airflow.
- Kubeflow Pipelines ejecuta pasos en contenedores como un DAG sobre Kubernetes con seguimiento de artefactos y caché.
- Vertex AI Pipelines y los pipelines de Azure Machine Learning proporcionan ejecución gestionada de pipelines con linaje y reutilización de pasos.
- Apache Airflow se usa mucho para programar DAGs de entrenamiento y de calificación por lotes.
- La plataforma Michelangelo de Uber estandarizó el flujo de gestionar datos, entrenar, evaluar y desplegar modelos entre los equipos de Uber.

## Patrones relacionados

- [Versionado de modelos](../versionado-de-modelos/): recibe cada modelo registrado y gobierna su publicación a los consumidores.
- [Almacén de características](../almacén-de-características/): aporta características consistentes y versionadas a los pasos de transformación y entrenamiento.
- [Transformación](../transformación/): mantiene idéntico el preprocesamiento entre el pipeline y el servicio.
- [Evaluación continua del modelo](../evaluación-continua-del-modelo/): vigila la producción y dispara el pipeline cuando cae la calidad.
- [Pipeline de despliegue](../pipeline-de-despliegue/): la contraparte para la publicación de código, que debería probar y entregar la propia definición del pipeline.
- [Tuberías y filtros](../tuberías-y-filtros/): una descomposición relacionada para transmitir registros, sin caché de artefactos ni compuertas.
- [Orquestación](../orquestación/): el estilo de coordinación que usa el ejecutor de un pipeline de ML.
- [Puntos de control](../puntos-de-control/): permiten que los pasos de entrenamiento largos continúen después de un fallo.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 6, «Reproducibility Design Patterns», que cubre Workflow Pipeline. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley et al., «Hidden Technical Debt in Machine Learning Systems», Advances in Neural Information Processing Systems 28 (NeurIPS), 2015. <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Denis Baylor et al., «TFX: A TensorFlow-Based Production-Scale Machine Learning Platform», Proceedings of the 23rd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining, 2017. <https://doi.org/10.1145/3097983.3098021>
- Eric Breck, Shanqing Cai, Eric Nielsen, Michael Salib y D. Sculley, «The ML Test Score: A Rubric for ML Production Readiness and Technical Debt Reduction», IEEE International Conference on Big Data, 2017.
- Google Cloud, «MLOps: Continuous delivery and automation pipelines in machine learning», Cloud Architecture Center. <https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning>
- Danilo Sato, Arif Wider y Christoph Windheuser, «Continuous Delivery for Machine Learning», martinfowler.com, 2019. <https://martinfowler.com/articles/cd4ml.html>
- Documentación de TensorFlow, «TFX: ML Production Pipelines». <https://www.tensorflow.org/tfx>
- Documentación de Kubeflow, «Kubeflow Pipelines». <https://www.kubeflow.org/docs/components/pipelines/>
- Microsoft, «What are machine learning pipelines?», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-ml-pipelines>
- Jeremy Hermann y Mike Del Balso, «Meet Michelangelo: Uber's Machine Learning Platform», blog de Uber Engineering, 2017. <https://www.uber.com/blog/michelangelo-machine-learning-platform/>
