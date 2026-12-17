---
title: Predicciones en dos fases
slug: predicciones-en-dos-fases
category: ai-and-ml
kind: pattern
summary: Divide una predicción entre un modelo pequeño y rápido que se ejecuta en el dispositivo y decide si pasó algo interesante, y un modelo más grande en la nube que se ejecuta solo cuando el primero dice que sí.
aliases:
  - Inferencia dividida entre borde y nube
  - Inferencia en dos etapas
  - Two-Phase Predictions
  - Edge-cloud split inference
  - Two-stage inference
tags:
  - machine-learning
  - edge-computing
  - model-serving
  - mobile
related:
  - cascada
  - función-de-servicio-sin-estado
  - servicio-por-lotes
  - alternativa-de-respaldo
  - degradación-elegante
  - evaluación-continua-del-modelo
  - versionado-de-modelos
---
# Predicciones en dos fases

## Resumen

Predicciones en dos fases divide una tarea de predicción entre dos modelos en dos lugares. Un modelo compacto en el dispositivo (un teléfono, una cámara, un sensor) gestiona la pregunta frecuente y simple, como «¿hay una persona en este fotograma?», y lo hace sin conexión y a bajo coste. Solo cuando dice que sí, el dispositivo envía la entrada a un modelo más grande y más preciso en la nube para la pregunta detallada. Obtienes la rapidez de respuesta y la privacidad de la inferencia en el dispositivo y la precisión de un modelo grande, sin pagar el coste de la nube por cada entrada.

## También conocido como

Inferencia dividida entre borde y nube (edge-cloud split inference), inferencia en dos etapas (two-stage inference), triaje en el dispositivo. La detección de palabras clave seguida del reconocimiento de voz en la nube es el caso más conocido.

## Intención

Servir predicciones en entornos con recursos limitados ejecutando un modelo pequeño en el borde para una decisión burda, y dejando la predicción cara y detallada a un modelo más grande solo para las entradas que la necesitan.

## Problema

Estás construyendo un timbre inteligente con vídeo. Los clientes quieren una notificación que diga qué pasó: «paquete entregado», «Alex está en la puerta», «persona desconocida». El modelo que puede distinguir esos casos pesa unos cientos de megabytes, necesita una GPU para ejecutarse en menos de un segundo y se reentrena cada pocas semanas conforme se etiquetan rostros y tipos de paquetes nuevos.

El timbre tiene un procesador ARM de bajo consumo, memoria limitada y una conexión Wi-Fi doméstica que se cae de vez en cuando. Captura un fotograma varias veces por segundo, todo el día. Transmitir cada fotograma a la nube costaría una fortuna en ancho de banda e inferencia, generaría preocupaciones de privacidad obvias y de todos modos fallaría cada vez que parpadeara el Wi-Fi. Ejecutar el modelo grande en el dispositivo es imposible. Encogerlo para que quepa costaría demasiada precisión en la pregunta detallada.

La mayoría de los fotogramas muestran un porche vacío. La pregunta cara solo necesita respuesta para la pequeña fracción de fotogramas donde de verdad hay alguien.

## Contexto y fuerzas

- **Los dispositivos en el borde tienen recursos limitados.** Los límites de memoria, cómputo, batería y temperatura descartan los modelos grandes.
- **La conectividad es intermitente.** El dispositivo debe seguir funcionando, al menos en parte, cuando no puede llegar a la nube.
- **La mayoría de las entradas no son interesantes.** Una palabra de activación se pronuncia unas cuantas veces al día; el micrófono oye audio constantemente. Filtrar localmente elimina la mayor parte del tráfico.
- **Algunas preguntas necesitan un modelo grande.** La clasificación detallada, el reconocimiento de vocabulario abierto y los resultados personalizados se benefician del tamaño del modelo y de datos frescos que solo tiene la nube.
- **La privacidad favorece el procesamiento local.** Enviar solo los fotogramas o los clips que importan reduce los datos que salen de la casa.
- **La latencia importa para la primera reacción.** Una luz que se enciende o un timbre que suena no deberían esperar un viaje de ida y vuelta por la red.
- **Dos modelos se van separando.** El modelo del borde se entrega con el firmware y se actualiza despacio; el modelo de la nube puede cambiar cada semana.

## Solución

Divide el problema en una pregunta burda y una detallada, y pon cada una donde encaje.

- **La fase 1 (borde)** responde una pregunta simple, por lo general binaria, con alta exhaustividad: palabra de activación o no, persona o no, anomalía o no. Constrúyela con una arquitectura pequeña, encógela con [cuantización](https://en.wikipedia.org/wiki/Quantization_(signal_processing)), poda o [destilación de conocimiento](https://en.wikipedia.org/wiki/Knowledge_distillation), y ejecútala con un runtime en el dispositivo. Ajusta su umbral para que rara vez se le escapen los positivos; los falsos positivos solo cuestan una llamada a la nube.
- **La fase 2 (nube)** responde la pregunta detallada para las entradas que deja pasar la fase 1. Es un modelo de tamaño completo detrás de un endpoint en línea, típicamente una [Función de servicio sin estado](../función-de-servicio-sin-estado/), y se puede reentrenar y volver a desplegar de forma independiente.
- **El dispositivo** decide cuándo llamar a la fase 2, limita la tasa de esas llamadas, gestiona los tiempos de espera agotados y recurre a un resultado solo de la fase 1 cuando la nube no está disponible.

Una variación ejecuta ambas fases en el dispositivo, cargando el segundo modelo solo bajo demanda, o reemplaza el modelo de la nube por uno fuera de línea que procesa los datos subidos más tarde mediante el [Servicio por lotes](../servicio-por-lotes/).

Los participantes son:

- **Modelo del borde**: un detector pequeño, rápido y de alta exhaustividad que se ejecuta en el dispositivo.
- **Compuerta**: la lógica de umbral y de limitación de tasa que decide qué entradas van a la fase 2.
- **Modelo de la nube**: un modelo grande y preciso que sirve predicciones detalladas por la red.
- **Gestor de respaldo**: produce un resultado útil y degradado cuando la fase 2 no está disponible.
- **Telemetría**: registra las puntuaciones de la fase 1 y los resultados de la fase 2, para que ambos modelos se puedan evaluar y reentrenar.

Esto difiere de la [Cascada](../cascada/), que encadena modelos entrenados juntos para enrutar los casos inusuales dentro de un solo entorno de servicio. En Predicciones en dos fases, la división la determina dónde pueden ejecutarse los modelos, y las dos fases por lo general se entrenan, despliegan y versionan por separado.

## Estructura

```mermaid
sequenceDiagram
    participant Camera
    participant Edge as Edge model (device)
    participant Gate
    participant Cloud as Cloud model (endpoint)
    participant App as User notification
    Camera->>Edge: frame
    Edge->>Gate: person score
    alt score below threshold
        Gate-->>Camera: discard frame
    else score above threshold and not rate-limited
        Gate->>Cloud: frame (JPEG) with edge model version
        alt cloud answers in time
            Cloud-->>Gate: detailed label and confidence
            Gate->>App: "Package delivered"
        else timeout or offline
            Gate->>App: "Someone is at your door" (fallback)
        end
    end
```

Cada fotograma pasa por la fase 1, que es barata. La compuerta descarta la mayoría. El fotograma raro que pasa se envía a la fase 2, junto con metadatos como la versión del modelo del borde. Si la fase 2 responde, la persona usuaria recibe una notificación precisa; si no, recibe de todos modos una burda, porque el modelo del borde ya sabe que algo pasó.

## Ejemplo

Este TypeScript se ejecuta en el procesador de aplicaciones del timbre. El modelo del borde está oculto detrás de una interfaz; en la práctica envuelve un runtime en el dispositivo como LiteRT (antes TensorFlow Lite) u ONNX Runtime con un modelo cuantizado. La llamada a la nube usa `fetch` con un tiempo de espera.

```typescript
export interface Frame {
  capturedAt: Date;
  jpeg: ArrayBuffer;
}

export interface EdgeDetector {
  readonly version: string;
  personScore(frame: Frame): Promise<number>; // 0..1, high recall by design
}

export type DoorEvent = "package_delivery" | "known_visitor" | "unknown_person" | "no_person";

export interface CloudPrediction {
  event: DoorEvent;
  visitorName?: string;
  confidence: number;
  modelVersion: string;
}

export interface Notifier {
  send(message: string, frame: Frame): Promise<void>;
}

export class CloudClassifier {
  constructor(
    private readonly endpoint: string,
    private readonly deviceToken: string,
  ) {}

  async classify(frame: Frame, edgeVersion: string, timeoutMs: number): Promise<CloudPrediction> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      headers: {
        "content-type": "image/jpeg",
        authorization: `Bearer ${this.deviceToken}`,
        "x-edge-model-version": edgeVersion,
        "x-captured-at": frame.capturedAt.toISOString(),
      },
      body: frame.jpeg,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Cloud classifier returned ${response.status}`);
    return (await response.json()) as CloudPrediction;
  }
}

export interface TwoPhaseOptions {
  triggerThreshold: number; // low on purpose: phase 1 must not miss people
  cooldownMs: number;       // at most one cloud call per visit
  cloudTimeoutMs: number;
  now?: () => number;
}

export type FrameOutcome =
  | { phase: 1; action: "ignored" | "suppressed"; score: number }
  | { phase: 2; action: "notified"; prediction: CloudPrediction }
  | { phase: 2; action: "fallback"; reason: string };

export class TwoPhaseDoorbell {
  private lastCloudCallAt = Number.NEGATIVE_INFINITY;
  private readonly now: () => number;

  constructor(
    private readonly edge: EdgeDetector,
    private readonly cloud: CloudClassifier,
    private readonly notifier: Notifier,
    private readonly options: TwoPhaseOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  async onFrame(frame: Frame): Promise<FrameOutcome> {
    const score = await this.edge.personScore(frame);
    if (score < this.options.triggerThreshold) return { phase: 1, action: "ignored", score };
    if (this.now() - this.lastCloudCallAt < this.options.cooldownMs) {
      return { phase: 1, action: "suppressed", score };
    }
    this.lastCloudCallAt = this.now();

    try {
      const prediction = await this.cloud.classify(frame, this.edge.version, this.options.cloudTimeoutMs);
      if (prediction.event !== "no_person") {
        await this.notifier.send(describe(prediction), frame);
      }
      return { phase: 2, action: "notified", prediction };
    } catch (error) {
      // Phase 1 already knows someone is there; say so rather than say nothing.
      await this.notifier.send("Someone is at your door", frame);
      return { phase: 2, action: "fallback", reason: error instanceof Error ? error.message : String(error) };
    }
  }
}

function describe(prediction: CloudPrediction): string {
  switch (prediction.event) {
    case "package_delivery":
      return "A package was delivered";
    case "known_visitor":
      return `${prediction.visitorName ?? "A familiar visitor"} is at your door`;
    case "unknown_person":
      return "Someone you don't know is at your door";
    case "no_person":
      return "";
  }
}
```

Conectándolo todo en el dispositivo:

```typescript
declare function loadQuantizedDetector(path: string): Promise<EdgeDetector>;
declare function frames(): AsyncIterable<Frame>;
declare const pushNotifier: Notifier;
declare function recordTelemetry(outcome: FrameOutcome): void;

const doorbell = new TwoPhaseDoorbell(
  await loadQuantizedDetector("/opt/models/person-detector-int8.tflite"),
  new CloudClassifier("https://inference.example.com/v1/doorbell:classify", "device-token-from-provisioning"),
  pushNotifier,
  { triggerThreshold: 0.35, cooldownMs: 60_000, cloudTimeoutMs: 3_000 },
);

for await (const frame of frames()) {
  const outcome = await doorbell.onFrame(frame);
  if (outcome.phase === 2) recordTelemetry(outcome); // feeds evaluation of both models
}
```

Fíjate en para qué está optimizada cada fase. El umbral del borde de 0,35 es deliberadamente bajo, e intercambia llamadas extra a la nube por casi ningún visitante perdido. El tiempo de enfriamiento evita que una sola visita produzca docenas de subidas. La respuesta del modelo de la nube incluye su versión para que el análisis posterior pueda atribuir los errores correctamente, y el respaldo garantiza que el cliente se entere de un visitante aun durante una caída del Wi-Fi.

## Cuándo usarlo

- Las entradas llegan de forma continua a un dispositivo con recursos limitados, y solo una pequeña fracción necesita una predicción detallada.
- La predicción detallada necesita un modelo demasiado grande para el dispositivo, o datos (perfiles de personas usuarias, etiquetas recientes) que solo tiene el servidor.
- El dispositivo debe seguir siendo útil en parte cuando está sin conexión.
- El ancho de banda, el coste de la inferencia en la nube o la privacidad hacen inaceptable enviar cada entrada al servidor.
- La primera reacción (timbre, luz, sonido de activación) debe ocurrir en milisegundos, mientras que la respuesta detallada puede tardar un segundo.

## Cuándo no usarlo

- Un solo modelo compacto en el dispositivo ya alcanza tu objetivo de precisión. Un modelo es más simple de construir, probar y actualizar.
- El dispositivo siempre está en línea con ancho de banda de sobra, y las entradas son poco frecuentes. Envía todo a un solo modelo del lado del servidor.
- La fase 1 no puede alcanzar una alta exhaustividad a bajo coste. Si al modelo del borde se le escapan muchos positivos, la fase 2 nunca los ve y ninguna precisión de la nube los puede recuperar.
- Regulaciones estrictas prohíben enviar cualquier entrada cruda fuera del dispositivo. Entonces ambas fases deben ejecutarse localmente, o necesitas un diseño distinto como el aprendizaje federado.
- La pregunta burda y la detallada son en realidad la misma pregunta; dividirlas añade un segundo modelo sin filtrar nada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reduce el ancho de banda y el coste de inferencia en la nube filtrando la mayoría de las entradas en el dispositivo | Dos modelos que entrenar, versionar, desplegar y monitorizar en lugar de uno |
| Reacción local rápida y operación parcial sin conexión | Lo que se le escapa a la fase 1 es invisible para la fase 2 y difícil de medir |
| Un modelo grande y reentrenado con frecuencia donde importa la precisión | Las actualizaciones del modelo del borde dependen de los ciclos de publicación del firmware y se rezagan |
| Menos datos crudos salen del dispositivo | El desfase de versiones entre los modelos del borde y de la nube puede producir combinaciones raras |
| Cada fase se puede optimizar de forma independiente para su entorno | La latencia de punta a punta de los resultados detallados incluye un viaje de ida y vuelta por la red |

La tensión central es la exhaustividad de la fase 1 contra el coste. Bajar el umbral del borde detecta más eventos verdaderos y envía más falsos positivos a la nube; subirlo ahorra dinero y deja caer en silencio eventos que nadie verá jamás. Como la fase 2 no puede evaluar lo que nunca recibe, necesitas medir de forma deliberada lo que se le escapa a la fase 1: toma una muestra de una pequeña fracción de las entradas rechazadas (con el consentimiento de la persona usuaria) para etiquetarla, o haz auditorías periódicas fuera de línea con datos grabados.

## Notas de implementación

- **Diseña la fase 1 para la exhaustividad, no para la exactitud.** Elige su umbral a partir de una curva de precisión y exhaustividad con datos representativos del dispositivo, con un objetivo de exhaustividad como el 99 %.
- **Envía contexto con la carga útil.** Incluye la versión del modelo del borde, la puntuación de la fase 1 y la hora de captura para que la fase 2 las pueda registrar y la evaluación pueda segmentar por versión del borde.
- **Haz que la fase 2 sea independiente de la versión de la fase 1.** Un modelo de la nube que supone en silencio un paso de preprocesamiento particular del borde se rompe cuando quedan dispositivos antiguos. Versiona el contrato y prueba contra cada versión del borde que siga en uso; ver [Versionado de modelos](../versionado-de-modelos/).
- **Planifica el camino sin conexión.** Decide qué recibe la persona usuaria cuando la fase 2 no está disponible: un resultado burdo, una subida encolada para después, o ambos. Aplica de forma explícita el enfoque de [Alternativa de respaldo](../alternativa-de-respaldo/) y de [Degradación elegante](../degradación-elegante/).
- **Encoge los modelos con cuidado.** La cuantización y la destilación reducen el tamaño y la latencia pero mueven las distribuciones de las puntuaciones, así que recalibra los umbrales después de cada conversión y prueba en el hardware destino.
- **Mide ambas fases en producción.** Da seguimiento a las tasas de «ningún evento» de la fase 2 como indicador de los falsos positivos de la fase 1, y toma muestras de las entradas descartadas para estimar lo que se le escapa a la fase 1. La [Evaluación continua del modelo](../evaluación-continua-del-modelo/) aplica a ambos modelos.
- **Limita la tasa en el borde.** Una fase 1 que se porta mal (por ejemplo, una rama de árbol que se mueve con el viento) puede inundar la nube. Los tiempos de enfriamiento y las cuotas por dispositivo evitan que un solo dispositivo se convierta en una prueba de carga.

## Usos conocidos

- Los asistentes de voz detectan su palabra de activación con un pequeño modelo de [detección de palabras clave](https://en.wikipedia.org/wiki/Keyword_spotting) en el dispositivo y solo entonces transmiten el audio al reconocimiento de voz en la nube.
- Muchas cámaras de seguridad de consumo hacen detección de movimiento o de personas en el dispositivo y envían los clips a servicios en la nube para una clasificación más rica.
- Lakshmanan, Robinson y Munn presentan el patrón con un modelo en el dispositivo que detecta una clase de sonidos y un modelo en la nube que los clasifica en detalle.
- Los runtimes en el dispositivo como LiteRT (antes TensorFlow Lite), Core ML y ONNX Runtime Mobile existen en gran parte para ejecutar el lado de la fase 1 de estos sistemas.

## Patrones relacionados

- [Cascada](../cascada/): también encadena modelos, pero dentro de un solo entorno y por lo general entrenados en conjunto para gestionar los casos raros; Predicciones en dos fases divide según el lugar de despliegue y los límites de recursos.
- [Función de servicio sin estado](../función-de-servicio-sin-estado/): la forma usual de hospedar el modelo de la nube de la fase 2.
- [Servicio por lotes](../servicio-por-lotes/): una fase 2 alternativa cuando los resultados detallados pueden esperar a una ejecución fuera de línea.
- [Alternativa de respaldo](../alternativa-de-respaldo/): lo que hace el dispositivo cuando la fase 2 agota su tiempo de espera o la red está caída.
- [Degradación elegante](../degradación-elegante/): la postura de diseño más amplia que los resultados solo de la fase 1 ponen en práctica.
- [Evaluación continua del modelo](../evaluación-continua-del-modelo/): mide ambas fases, incluido lo que se le escapa y que la fase 2 nunca ve.
- [Versionado de modelos](../versionado-de-modelos/): mantiene compatibles los modelos del borde y de la nube mientras se actualizan con calendarios distintos.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 5, «Two-Phase Predictions». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Andrew G. Howard y colegas, «MobileNets: Efficient Convolutional Neural Networks for Mobile Vision Applications», 2017. <https://arxiv.org/abs/1704.04861>
- Geoffrey Hinton, Oriol Vinyals y Jeff Dean, «Distilling the Knowledge in a Neural Network», 2015. <https://arxiv.org/abs/1503.02531>
- Benoit Jacob y colegas, «Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference», CVPR 2018. <https://arxiv.org/abs/1712.05877>
- Google AI Edge, documentación de «LiteRT». <https://ai.google.dev/edge/litert>
- Documentación de ONNX Runtime. <https://onnxruntime.ai/>
- Wikipedia, «Edge computing». <https://en.wikipedia.org/wiki/Edge_computing>
- Wikipedia, «Keyword spotting». <https://en.wikipedia.org/wiki/Keyword_spotting>
