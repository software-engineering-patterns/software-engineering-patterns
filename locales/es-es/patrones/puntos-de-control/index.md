---
title: Puntos de control
slug: puntos-de-control
category: ai-and-ml
kind: pattern
summary: Guarda periódicamente el estado de entrenamiento completo de un modelo para que el entrenamiento se pueda reanudar después de un fallo, y para que los modelos intermedios se puedan evaluar, comparar y reutilizar.
aliases:
  - Puntos de control de entrenamiento
  - Guardado de puntos de control del modelo
  - Checkpoints
  - Training Checkpoints
  - Model Checkpointing
tags:
  - machine-learning
  - model-training
  - fault-tolerance
  - reproducibility
related:
  - versionado-de-modelos
  - aprendizaje-por-transferencia
  - pipeline-de-ml
  - instantánea
  - memento
  - evaluación-continua-del-modelo
---
# Puntos de control

## Resumen

Un punto de control es una fotografía de todo lo necesario para continuar el entrenamiento exactamente donde se detuvo: los pesos del modelo, el estado del optimizador, los contadores de paso y de época, el calendario de la tasa de aprendizaje y el estado del generador de números aleatorios. Guardar uno a intervalos regulares convierte una caída después de 40 horas de entrenamiento en una pérdida de minutos, te permite elegir el mejor modelo de cualquier punto del entrenamiento en lugar de solo el último, y te da puntos de partida para el ajuste fino y la experimentación.

## También conocido como

Puntos de control de entrenamiento (training checkpoints), guardado de puntos de control del modelo (model checkpointing). La técnica general fuera del aprendizaje automático es el [checkpointing de aplicaciones](https://en.wikipedia.org/wiki/Application_checkpointing).

## Intención

Hacer que las ejecuciones de entrenamiento largas sean resistentes a las interrupciones, y hacer que los estados intermedios de un modelo sean duraderos y direccionables para que puedas reanudar, revertir, seleccionar y ramificar a partir de ellos.

## Problema

Tu equipo entrena un modelo de previsión de demanda para 2000 tiendas en un clúster de máquinas GPU con descuento y desalojables. Una ejecución completa tarda tres días. La segunda noche el proveedor de nube reclama dos máquinas, el trabajo muere y el único artefacto es lo que el script de entrenamiento escribió al final, que es nada. La ejecución empieza de nuevo. Vuelve a pasar el segundo día del reinicio.

Mientras tanto, aparece un segundo problema en las ejecuciones que sí terminan. La pérdida de validación tocó fondo alrededor de la época 14, y después fue subiendo a medida que el modelo empezó a [sobreajustarse](https://en.wikipedia.org/wiki/Overfitting). El script guardó los pesos de la época 30, la peor de las épocas finales. Para obtener el modelo de la época 14, tendrías que reentrenar y detenerte en el momento correcto, que solo conoces en retrospectiva.

Un tercer equipo quiere hacer ajuste fino del modelo de previsión para una región nueva. Necesitan un punto de partida bien entrenado, no la arquitectura cruda. Y cuando alguien pregunta «¿qué cambió entre el modelo del mes pasado y este?», lo único que se puede comparar son dos archivos de pesos finales sin historial entre ellos.

Los tres problemas comparten una causa raíz: el estado de entrenamiento vive solo en memoria, y la memoria no sobrevive.

## Contexto y fuerzas

- **El entrenamiento es largo y caro.** De horas a semanas de cómputo; perderlo cuesta dinero real y tiempo de calendario.
- **Los fallos son rutinarios a escala.** Las máquinas desalojables, los fallos de hardware, los errores por falta de memoria y los despliegues que reinician nodos interrumpen los trabajos.
- **El mejor modelo rara vez es el último.** El sobreajuste, las tasas de aprendizaje inestables y las curvas de validación ruidosas hacen que el óptimo a menudo esté a la mitad del entrenamiento.
- **Los pesos solos no bastan para reanudar.** Los optimizadores adaptativos como Adam guardan estado por parámetro; los calendarios dependen del número de pasos; el barajado depende de la semilla aleatoria. Restaurar solo los pesos reanuda una ejecución sutilmente distinta.
- **Los puntos de control son grandes.** El estado completo de un modelo grande puede ser varias veces el tamaño de sus pesos, así que el almacenamiento y el tiempo de escritura son costes reales.
- **Las escrituras también se pueden interrumpir.** Un trabajo terminado a la mitad de un guardado puede dejar un archivo corrupto que parece válido.

## Solución

Decide cuál es el estado de entrenamiento completo, serialízalo a intervalos regulares en un almacenamiento duradero y haz que el script de entrenamiento restaure desde el último punto de control válido al arrancar.

El estado de entrenamiento incluye:

- Los parámetros del modelo (pesos y sesgos).
- El estado del optimizador (búferes de momento, estimaciones adaptativas de momentos).
- Los contadores: paso global, época y posición dentro de la época.
- El estado del calendario de la tasa de aprendizaje.
- El estado del generador de números aleatorios para el barajado, el dropout y el aumento de datos.
- Las métricas en el momento de guardar, sobre todo la pérdida de validación, para que puedas elegir entre los puntos de control después.

Guarda con un calendario (cada N pasos o minutos) y también bajo demanda, por ejemplo cuando la plataforma envía una señal de desalojo. Escribe en una ubicación temporal y renombra de forma atómica, para que una escritura parcial nunca pase a ser la «más reciente». Conserva un número acotado de puntos de control recientes más el mejor según la métrica de validación, y borra el resto.

Participantes:

- **Entrenador**: el bucle que actualiza el modelo y decide cuándo guardar un punto de control.
- **Estado de entrenamiento**: el conjunto completo y serializable de valores listados arriba.
- **Almacén de puntos de control**: almacenamiento duradero con escrituras atómicas, listado y retención.
- **Selector**: elige el punto de control desde el cual reanudar (el más reciente) o el que se va a exportar (el mejor).

## Estructura

```mermaid
sequenceDiagram
  participant J as Training job
  participant S as Checkpoint store
  J->>S: latest()
  S-->>J: checkpoint at step 4,000 (or none)
  J->>J: restore weights, optimizer, RNG, step
  loop every 500 steps
    J->>J: train
    J->>J: evaluate on validation set
    J->>S: save(state, metrics) via temp file and rename
    S->>S: keep last 3 and best
  end
  Note over J: preempted at step 5,320
  J->>S: latest()
  S-->>J: checkpoint at step 5,000
```

En cada arranque el trabajo le pide al almacén el punto de control más reciente y restaura desde él si existe. Durante el entrenamiento guarda periódicamente; el almacén hace cumplir la retención. Después de un desalojo, se pierden como mucho 500 pasos de trabajo. Al final, el selector exporta el mejor punto de control, no necesariamente el último.

## Ejemplo

El entrenador de abajo ajusta un modelo de abandono de clientes con [regresión logística](https://en.wikipedia.org/wiki/Logistic_regression) usando [descenso de gradiente estocástico](https://en.wikipedia.org/wiki/Stochastic_gradient_descent) con momento. Guarda el estado completo en los puntos de control, incluido el generador de números aleatorios con semilla, así que una ejecución reanudada produce el mismo resultado que una sin interrupciones. El almacén es una interfaz; la versión en memoria hace las veces del almacenamiento de objetos.

```typescript
type TrainingState = {
  step: number;
  epoch: number;
  weights: number[];
  velocity: number[]; // momentum optimizer state
  rngState: number;
  learningRate: number;
};

type Checkpoint = {
  id: string;
  state: TrainingState;
  validationLoss: number;
  savedAt: string;
};

interface CheckpointStore {
  save(checkpoint: Checkpoint): Promise<void>;
  latest(): Promise<Checkpoint | undefined>;
  best(): Promise<Checkpoint | undefined>;
}

class InMemoryCheckpointStore implements CheckpointStore {
  private readonly checkpoints: Checkpoint[] = [];
  constructor(private readonly keepLast = 3) {}

  async save(checkpoint: Checkpoint): Promise<void> {
    // Deep copy emulates serialization; a real store writes a temp object, then renames.
    this.checkpoints.push(structuredClone(checkpoint));
    const best = await this.best();
    const recent = this.checkpoints.slice(-this.keepLast);
    const keep = new Set([...recent, ...(best ? [best] : [])]);
    this.checkpoints.splice(0, this.checkpoints.length, ...this.checkpoints.filter((c) => keep.has(c)));
  }
  async latest() {
    return this.checkpoints.at(-1);
  }
  async best() {
    return [...this.checkpoints].sort((a, b) => a.validationLoss - b.validationLoss)[0];
  }
}

// Mulberry32: tiny seeded PRNG whose whole state is one integer.
function nextRandom(state: number): [value: number, nextState: number] {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

type Example = { features: number[]; churned: 0 | 1 };

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);

function logLoss(weights: number[], data: readonly Example[]): number {
  const total = data.reduce((sum, ex) => {
    const p = Math.min(Math.max(sigmoid(dot(weights, ex.features)), 1e-7), 1 - 1e-7);
    return sum - (ex.churned * Math.log(p) + (1 - ex.churned) * Math.log(1 - p));
  }, 0);
  return total / data.length;
}

async function train(
  store: CheckpointStore,
  trainSet: readonly Example[],
  validationSet: readonly Example[],
  options: { epochs: number; checkpointEvery: number; stopAtStep?: number },
): Promise<TrainingState> {
  const dims = trainSet[0].features.length;
  const resumed = await store.latest();
  const state: TrainingState = resumed
    ? structuredClone(resumed.state)
    : { step: 0, epoch: 0, weights: Array(dims).fill(0), velocity: Array(dims).fill(0), rngState: 42, learningRate: 0.1 };
  if (resumed) console.log(`resuming from ${resumed.id}`);

  const stepsPerEpoch = trainSet.length;
  const totalSteps = options.epochs * stepsPerEpoch;
  while (state.step < totalSteps) {
    const [r, next] = nextRandom(state.rngState);
    state.rngState = next;
    const ex = trainSet[Math.floor(r * trainSet.length)];

    const error = sigmoid(dot(state.weights, ex.features)) - ex.churned;
    for (let d = 0; d < dims; d++) {
      state.velocity[d] = 0.9 * state.velocity[d] + error * ex.features[d];
      state.weights[d] -= state.learningRate * state.velocity[d];
    }
    state.step++;
    if (state.step % stepsPerEpoch === 0) {
      state.epoch++;
      state.learningRate *= 0.95; // schedule state lives in the checkpoint too
    }

    if (state.step % options.checkpointEvery === 0) {
      await store.save({
        id: `step-${state.step}`,
        state: structuredClone(state),
        validationLoss: logLoss(state.weights, validationSet),
        savedAt: new Date().toISOString(),
      });
    }
    if (state.step === options.stopAtStep) throw new Error('preempted');
  }
  return state;
}

// Usage: simulate a preemption, then resume and export the best checkpoint.
const customers: Example[] = Array.from({ length: 200 }, (_, i) => {
  const tenureYears = (i % 10) / 2;
  const supportTickets = (i * 7) % 5;
  return { features: [1, tenureYears, supportTickets], churned: supportTickets > tenureYears ? 1 : 0 };
});
const store = new InMemoryCheckpointStore();

try {
  await train(store, customers.slice(0, 160), customers.slice(160), { epochs: 5, checkpointEvery: 100, stopAtStep: 430 });
} catch (err) {
  console.log((err as Error).message, 'at step 430');
}
await train(store, customers.slice(0, 160), customers.slice(160), { epochs: 5, checkpointEvery: 100 });

const best = await store.best();
console.log('export', best?.id, 'validation loss', best?.validationLoss.toFixed(4));
```

Tres detalles hacen que esto funcione. El punto de control guarda la `velocity` del optimizador, la tasa de aprendizaje y el estado del generador aleatorio, así que una ejecución reanudada continúa la misma trayectoria en lugar de una parecida. El almacén conserva el mejor punto de control incluso después de que sale de la ventana de «los últimos tres», que es lo que te permite exportar el modelo de la época 14 de la sección del Problema. Y la lógica de reanudación se ejecuta incondicionalmente al arrancar, así que el mismo comando inicia y reinicia el trabajo, que es lo que esperan los orquestadores.

## Cuándo usarlo

- Ejecuciones de entrenamiento más largas de lo que estás dispuesto a perder, lo que en la práctica significa cualquier cosa de más de unos minutos en infraestructura compartida o desalojable.
- Quieres [detención temprana](https://en.wikipedia.org/wiki/Early_stopping) sin adivinar de antemano cuándo detenerte: entrena más allá del óptimo y después elige el mejor punto de control.
- Ejecutas en instancias spot o desalojables para ahorrar dinero.
- Otro trabajo va a partir de este modelo: ajuste fino, [Aprendizaje por transferencia](../aprendizaje-por-transferencia/), destilación o arrancar en caliente un reentrenamiento con datos nuevos.
- Necesitas depurar la dinámica del entrenamiento, como un pico de pérdida en el paso 80 000, recargando el estado justo antes.

## Cuándo no usarlo

- El entrenamiento tarda segundos o minutos en un portátil y volver a ejecutarlo es más barato que escribir la lógica de guardado y reanudación.
- Solo necesitas el modelo final para servir; publicarlo es [Versionado de modelos](../versionado-de-modelos/), no puntos de control, y no necesita el estado del optimizador.
- Los puntos de control no se pueden guardar de forma segura, por ejemplo cuando los pesos del modelo memorizan datos de entrenamiento sensibles y el almacenamiento violaría las reglas de tratamiento de datos.
- Las escrituras de los puntos de control dominarían el tiempo de ejecución (guardados muy frecuentes de modelos muy grandes) y la tasa de fallos es baja; guarda con menos frecuencia o guarda de forma asíncrona.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los fallos cuestan minutos, no días | El coste de almacenamiento crece con el tamaño del modelo y la retención |
| Hace posible el cómputo desalojable más barato | El tiempo de guardado pausa el entrenamiento a menos que se haga de forma asíncrona |
| Elige el mejor modelo después del hecho | La lógica de reanudación es fácil de hacer sutilmente mal (falta el estado del generador aleatorio o del optimizador) |
| Puntos de partida para el ajuste fino y los experimentos | Los puntos de control antiguos pueden no cargarse después de cambios en el código o las bibliotecas |
| Historial para depurar la dinámica del entrenamiento | Los puntos de control pueden contener datos sensibles memorizados por el modelo |

La tensión central está entre la frecuencia de los puntos de control y la sobrecarga. Guardar con más frecuencia reduce el trabajo perdido y da una elección más fina del mejor modelo, pero cuesta almacenamiento, ancho de banda de E/S y rendimiento de entrenamiento. Una estimación útil: elige el intervalo de modo que el trabajo esperado perdido por fallo (más o menos la mitad del intervalo) sea comparable al tiempo acumulado que se gasta guardando entre fallos. Los puntos de control asíncronos, donde una copia del estado se escribe en segundo plano mientras el entrenamiento continúa, mueven bastante este equilibrio en los modelos grandes.

## Notas de implementación

- **Guarda todo el estado.** Los pesos solos bastan para la inferencia y para el [Aprendizaje por transferencia](../aprendizaje-por-transferencia/); reanudar el entrenamiento necesita además el optimizador, el calendario, los contadores y el generador aleatorio.
- **Escribe de forma atómica.** Escribe en una ruta temporal, verifica y después renombra o actualiza un puntero «más reciente». Nunca sobrescribas en su lugar el único punto de control bueno.
- **Gestiona las señales de desalojo.** Muchas plataformas envían un aviso de terminación antes de reclamar una máquina. Captúralo y guarda de inmediato.
- **Retén de forma deliberada.** Conserva los últimos pocos, los mejores pocos según la métrica de validación y quizá uno por época para análisis. Borra el resto automáticamente.
- **Registra el contexto.** Guarda la versión del código, el ID de la fotografía de los datos y los hiperparámetros junto a cada punto de control, para que lo puedas reproducir o explicar después.
- **Prueba la equivalencia de la reanudación.** Una prueba valiosa: entrena N pasos sin interrupción; entrena N/2, restaura, entrena N/2 más; verifica que los pesos finales coincidan (o coincidan dentro de una tolerancia en hardware no determinista).
- **Entrenamiento distribuido.** Cada trabajador puede tener un fragmento del estado. Coordina los guardados para que todos los fragmentos vengan del mismo paso, y prefiere la compatibilidad con puntos de control fragmentados del framework a uno propio.
- **No es lo mismo que las instantáneas del event sourcing.** Una [Instantánea](../instantánea/) en event sourcing guarda en caché un estado derivable de un log de eventos. Un punto de control de entrenamiento es el único registro de un estado que no se puede recalcular sin volver a ejecutar el entrenamiento. El patrón [Memento](../memento/) es la versión a nivel de objeto de la misma idea.

## Usos conocidos

- PyTorch documenta cómo guardar un diccionario con `model.state_dict()`, `optimizer.state_dict()`, la época y la pérdida para reanudar el entrenamiento.
- `tf.train.Checkpoint` y `tf.train.CheckpointManager` de TensorFlow guardan grafos de objetos y gestionan la retención.
- Keras ofrece el callback `ModelCheckpoint`, con una opción para guardar solo el mejor modelo según una métrica monitorizada.
- El `Trainer` de Hugging Face Transformers guarda puntos de control a intervalos de pasos configurables y acepta `resume_from_checkpoint`.
- Los servicios de entrenamiento en la nube como Amazon SageMaker documentan los puntos de control como un requisito para el entrenamiento gestionado con instancias spot.

## Patrones relacionados

- [Versionado de modelos](../versionado-de-modelos/): publica los puntos de control seleccionados como versiones del modelo con nombre y desplegables.
- [Aprendizaje por transferencia](../aprendizaje-por-transferencia/): arranca una tarea nueva desde un punto de control de un modelo entrenado en una relacionada.
- [Pipeline de ML](../pipeline-de-ml/): orquesta los pasos de entrenamiento y registra qué punto de control consumió cada paso posterior.
- [Evaluación continua del modelo](../evaluación-continua-del-modelo/): evalúa los modelos desplegados con el tiempo; los puntos de control te permiten comparar contra estados anteriores.
- [Instantánea](../instantánea/): una idea parecida de guardar y restaurar para los agregados con event sourcing, donde el estado es derivable en lugar de único.
- [Memento](../memento/): captura el estado interno de un objeto para poder restaurarlo después, el análogo dentro del proceso.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describe Checkpoints entre los patrones que modifican el entrenamiento del modelo. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- PyTorch, «Saving and Loading Models», PyTorch Tutorials. <https://pytorch.org/tutorials/beginner/saving_loading_models.html>
- TensorFlow, «Training checkpoints», guía de TensorFlow Core. <https://www.tensorflow.org/guide/checkpoint>
- Lutz Prechelt, «Early Stopping - But When?», en *Neural Networks: Tricks of the Trade*, Springer, 1998.
- Ian Goodfellow, Yoshua Bengio y Aaron Courville, *Deep Learning*, MIT Press, 2016, sección 7.8 sobre la detención temprana. <https://www.deeplearningbook.org/>
- Wikipedia, «Application checkpointing». <https://en.wikipedia.org/wiki/Application_checkpointing>
- Wikipedia, «Early stopping». <https://en.wikipedia.org/wiki/Early_stopping>
