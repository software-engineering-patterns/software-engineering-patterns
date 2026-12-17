---
title: Procesamiento de flujos
slug: procesamiento-de-flujos
category: data
kind: pattern
summary: Calcula resultados de forma continua sobre flujos ilimitados de eventos a medida que llegan, conservando estado entre eventos, en lugar de esperar a procesar por lotes los datos guardados.
aliases:
  - Procesamiento de flujos de eventos
  - Streaming
  - Procesamiento de flujo de datos
  - Stream Processing
  - Event stream processing
  - Dataflow processing
tags:
  - streaming
  - real-time
  - event-driven
  - stateful-processing
related:
  - arquitectura-kappa
  - arquitectura-lambda
  - ventanas
  - marca-de-agua
  - mapreduce
  - consumidor-dirigido-por-eventos
  - captura-de-datos-de-cambios
  - contrapresión
---
# Procesamiento de flujos

## Resumen

El procesamiento de flujos trata los datos como una secuencia ilimitada de eventos y calcula sobre ella de forma continua: filtra, enriquece, une y agrega cada evento momentos después de que ocurre. Un procesador de flujos conserva estado (conteos, sesiones, tablas de búsqueda) entre eventos, particiona ese estado por clave entre trabajadores y lo guarda en puntos de control para que los fallos no pierdan ni cuenten dos veces los resultados. Convierte las preguntas de «qué pasó ayer» en respuestas de «qué está pasando ahora».

## También conocido como

Procesamiento de flujos de eventos (event stream processing), streaming, procesamiento de flujo de datos (dataflow processing). El [procesamiento de eventos complejos](https://en.wikipedia.org/wiki/Complex_event_processing) es una especialidad relacionada centrada en detectar patrones entre eventos.

## Intención

Producir resultados correctos y de baja latencia a partir de datos que nunca dejan de llegar, procesando cada evento de forma incremental y manteniendo un estado durable y particionado, en lugar de recalcular repetidamente sobre los datos guardados.

## Problema

Una empresa de pagos quiere bloquear el fraude de prueba de tarjetas: un atacante que robó una lista de números de tarjeta prueba cada uno con una compra pequeña para ver cuáles funcionan. En retrospectiva la señal es clara: docenas de intentos de autorización sobre una tarjeta, o desde un dispositivo, en unos cuantos minutos, la mayoría rechazados.

La configuración actual copia los registros de autorización al almacén de datos cada hora, y un [proceso por lotes](https://en.wikipedia.org/wiki/Batch_processing) marca las tarjetas sospechosas. Para cuando se ejecuta, el atacante ya terminó y se fue. Ejecutar el proceso por lotes cada minuto no ayuda mucho: vuelve a recorrer una tabla que no deja de crecer, cuesta una fortuna y todavía se pierde los ataques que quedan entre dos ejecuciones.

Un primer intento de «tiempo real» es un consumidor que lee los eventos de autorización de una cola y guarda contadores por tarjeta en un mapa hash. Funciona en las pruebas. En producción, un despliegue reinicia el proceso y cada contador vuelve a cero. Los eventos de una app móvil llegan minutos tarde después de una caída de red y se cuentan en el cubo de cinco minutos equivocado. Una sola instancia no da abasto en el tráfico punta, y repartir el trabajo entre tres instancias rompe los conteos, porque los eventos de la misma tarjeta van a instancias distintas.

El equipo necesita un cómputo continuo con un estado que sobreviva a los reinicios, que escale por clave y que respete cuándo ocurrieron realmente los eventos.

## Contexto y fuerzas

- **La latencia tiene valor de negocio.** Las decisiones de fraude, inventario, precios y monitorización pierden valor minuto a minuto.
- **Los datos son ilimitados.** No hay un «fin de la entrada» en el que calcular una respuesta final.
- **El estado es necesario.** Las agregaciones, las uniones y la detección de patrones necesitan memoria de los eventos pasados.
- **Los fallos ocurren a mitad del flujo.** Los reinicios no deben perder estado ni contar dos veces los eventos.
- **Los eventos llegan tarde y fuera de orden.** Los clientes móviles, los reintentos y las particiones reordenan los eventos.
- **El rendimiento crece.** El procesador debe escalar horizontalmente sin romper la corrección por clave.
- **Los resultados pueden necesitar corrección.** Un conteo emitido temprano puede cambiar cuando lleguen eventos tardíos.

## Solución

Modela el procesamiento como un grafo de operadores que consumen uno o más flujos de entrada y producen flujos de salida, y ejecuta ese grafo de forma continua en un framework que gestiona el estado, el particionado, el tiempo y la recuperación.

Los participantes son:

- **Flujo de entrada durable**: un registro ordenado, particionado y que se puede repetir (Apache Kafka, Amazon Kinesis, Apache Pulsar), a menudo alimentado directamente por las aplicaciones o por la [Captura de datos de cambios](../captura-de-datos-de-cambios/).
- **Operadores**: sin estado (map, filter, enriquecer) y con estado (agregar, unir, deduplicar, detectar patrones).
- **Particionado por clave**: los eventos se enrutan por clave (número de tarjeta, ID de pedido) para que todos los eventos de una clave lleguen a la misma instancia de operador y a su estado.
- **Almacén de estado**: estado local y rápido por clave (en memoria o en un almacén embebido como RocksDB), respaldado mediante puntos de control periódicos o un registro de cambios.
- **Gestión del tiempo**: los operadores trabajan con el *tiempo del evento*, el momento en que ocurrió un evento, en lugar del *tiempo de procesamiento*. Las [Ventanas](../ventanas/) agrupan los eventos en cubos finitos, y la [Marca de agua](../marca-de-agua/) estima cuándo una ventana está lo bastante completa para emitirse.
- **Puntos de control**: el procesador registra de forma periódica y atómica sus desplazamientos de entrada junto con su estado, así que ante un fallo restaura ambos y repite desde los desplazamientos guardados. Combinado con sumideros idempotentes o transaccionales, esto da resultados efectivamente una sola vez.
- **Sumideros**: bases de datos, cachés, tópicos o sistemas de alertas que reciben los resultados.

La idea clave, como lo dicen Tyler Akidau y sus colegas en el Dataflow Model, es separar *qué* calculas de *dónde* en el tiempo del evento, *cuándo* en el tiempo de procesamiento se emiten los resultados y *cómo* se relacionan los refinamientos posteriores con los anteriores.

## Estructura

```mermaid
flowchart LR
    A[Card authorizations] --> T[(Partitioned log)]
    T -->|partition by card| P1[Operator instance 1]
    T -->|partition by card| P2[Operator instance 2]
    P1 <--> S1[(Local state: counts per card and window)]
    P2 <--> S2[(Local state)]
    S1 -.checkpoint offsets and state.-> CK[(Checkpoint storage)]
    S2 -.-> CK
    P1 --> O[(Alerts topic)]
    P2 --> O
    O --> B[Blocking service]
```

El registro particiona las autorizaciones por número de tarjeta, así que cada instancia de operador ve todos los eventos de sus tarjetas. Cada instancia actualiza el estado local por tarjeta y por ventana y emite una alerta cuando se cruza un umbral. Periódicamente, cada instancia escribe sus desplazamientos de entrada y su estado en el almacenamiento de puntos de control como una sola instantánea consistente. Después de un fallo, una instancia de reemplazo carga la última instantánea y sigue leyendo desde los desplazamientos registrados.

## Ejemplo

El TypeScript de abajo es un operador de flujos con clave y por tiempo del evento para la detección de prueba de tarjetas. Usa ventanas fijas de cinco minutos, una marca de agua que tolera dos minutos de retraso y puntos de control que guardan juntos el estado y los desplazamientos. Los sistemas de producción ejecutarían esta lógica en Apache Flink, Kafka Streams o un servicio gestionado; la estructura es la misma.

```typescript
interface Authorization {
  authId: string;
  cardFingerprint: string;
  merchantId: string;
  amountCents: number;
  approved: boolean;
  occurredAt: number; // epoch ms, event time from the card network
}

interface CardTestingAlert { cardFingerprint: string; windowStart: number; attempts: number; declineRate: number }

interface WindowState { attempts: number; declines: number; alerted: boolean }

interface Checkpoint {
  offsets: Record<number, string>;                   // partition -> next offset to read
  windows: [string, WindowState][];
  watermark: number;
}

const WINDOW_MS = 5 * 60_000;
const ALLOWED_LATENESS_MS = 2 * 60_000;
const MIN_ATTEMPTS = 8;
const MIN_DECLINE_RATE = 0.6;

export class CardTestingDetector {
  private windows = new Map<string, WindowState>();
  private maxEventTime = 0;
  private watermark = 0;
  private offsets: Record<number, string> = {};

  constructor(private readonly emit: (alert: CardTestingAlert) => Promise<void>,
              private readonly onLate: (a: Authorization) => void) {}

  static restore(cp: Checkpoint, emit: (a: CardTestingAlert) => Promise<void>, onLate: (a: Authorization) => void): CardTestingDetector {
    const d = new CardTestingDetector(emit, onLate);
    d.windows = new Map(cp.windows);
    d.watermark = cp.watermark;
    d.maxEventTime = cp.watermark + ALLOWED_LATENESS_MS;
    d.offsets = { ...cp.offsets };
    return d;
  }

  async process(event: Authorization, partition: number, nextOffset: string): Promise<void> {
    this.offsets[partition] = nextOffset;
    const windowStart = event.occurredAt - (event.occurredAt % WINDOW_MS);

    if (windowStart + WINDOW_MS <= this.watermark) {
      this.onLate(event); // window already closed: send to a side output for audit
      return;
    }

    const key = `${event.cardFingerprint}|${windowStart}`;
    const state = this.windows.get(key) ?? { attempts: 0, declines: 0, alerted: false };
    state.attempts += 1;
    if (!event.approved) state.declines += 1;
    this.windows.set(key, state);

    // Emit early, as soon as the pattern is clear; do not wait for the window to close.
    const declineRate = state.declines / state.attempts;
    if (!state.alerted && state.attempts >= MIN_ATTEMPTS && declineRate >= MIN_DECLINE_RATE) {
      state.alerted = true;
      await this.emit({ cardFingerprint: event.cardFingerprint, windowStart, attempts: state.attempts, declineRate });
    }

    this.advanceWatermark(event.occurredAt);
  }

  private advanceWatermark(eventTime: number): void {
    this.maxEventTime = Math.max(this.maxEventTime, eventTime);
    this.watermark = this.maxEventTime - ALLOWED_LATENESS_MS;
    for (const [key] of this.windows) {
      const windowStart = Number(key.slice(key.lastIndexOf("|") + 1));
      if (windowStart + WINDOW_MS <= this.watermark) this.windows.delete(key); // state cleanup
    }
  }

  checkpoint(): Checkpoint {
    return { offsets: { ...this.offsets }, windows: [...this.windows], watermark: this.watermark };
  }
}

// Usage: one detector per assigned set of partitions, checkpointing every 10 seconds.
interface Consumer {
  assign(offsets: Record<number, string>): Promise<void>;
  records(): AsyncIterable<{ partition: number; nextOffset: string; value: Authorization }>;
}
interface CheckpointStore { load(job: string): Promise<Checkpoint | undefined>; save(job: string, cp: Checkpoint): Promise<void> }
declare const consumer: Consumer;
declare const checkpoints: CheckpointStore;
declare function publishAlert(alert: CardTestingAlert): Promise<void>; // idempotent on (card, windowStart)

const saved = await checkpoints.load("card-testing");
const detector = saved
  ? CardTestingDetector.restore(saved, publishAlert, (e) => console.warn(`late event ${e.authId}`))
  : new CardTestingDetector(publishAlert, (e) => console.warn(`late event ${e.authId}`));
await consumer.assign(saved?.offsets ?? {});

let lastCheckpoint = Date.now();
for await (const record of consumer.records()) {
  await detector.process(record.value, record.partition, record.nextOffset);
  if (Date.now() - lastCheckpoint > 10_000) {
    await checkpoints.save("card-testing", detector.checkpoint()); // offsets and state together
    lastCheckpoint = Date.now();
  }
}
```

Tres decisiones hacen esto correcto y no solo rápido. Las ventanas tienen como clave el tiempo del evento, así que un evento móvil tardío cae en el cubo de cinco minutos en la que realmente ocurrió. Los desplazamientos y el estado se guardan en un solo punto de control, así que después de un fallo el detector repite exactamente los eventos que su estado restaurado no ha visto. Y como la repetición puede volver a disparar una alerta que se emitió antes del fallo, `publishAlert` es idempotente por tarjeta y ventana (consulta [Receptor idempotente](../receptor-idempotente/)). La marca de agua aquí es una heurística simple de «tiempo máximo del evento menos el retraso permitido»; los frameworks reales la calculan por partición y toman el mínimo.

## Cuándo usarlo

- Los resultados pierden valor rápidamente: detección de fraude, alertas, precios dinámicos, reservas de inventario, personalización.
- Los datos llegan de forma continua y quieres un cómputo incremental en lugar de recálculos completos repetidos.
- Necesitas mantener vistas derivadas (índices de búsqueda, cachés, modelos de lectura) sincronizadas con un flujo de cambios.
- Estás uniendo o correlacionando eventos de varias fuentes dentro de ventanas de tiempo.
- Estás construyendo una [Arquitectura kappa](../arquitectura-kappa/), donde el streaming es el único camino de procesamiento.

## Cuándo no usarlo

- Una frescura por hora o diaria basta; un proceso por lotes de [Extraer, cargar, transformar](../extraer-cargar-transformar/) es más simple de construir, probar y operar.
- Cada evento necesita solo una reacción independiente sin estado entre eventos; un [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/) simple basta.
- El análisis es exploratorio o ad hoc sobre datos históricos; una consulta al almacén de datos o un proceso por lotes al estilo [MapReduce](../mapreduce/) encaja mejor.
- Tu equipo todavía no puede operar un registro durable, un procesador con estado y el almacenamiento de puntos de control; el coste operativo es real.
- Un orden global exacto entre todos los eventos es un requisito estricto; los flujos dan orden por partición, no orden total.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Resultados en segundos en lugar de horas | Los sistemas con estado, distribuidos y siempre encendidos son difíciles de operar |
| El trabajo incremental es más barato que el recálculo repetido | El tiempo del evento, los datos tardíos y las ventanas añaden complejidad conceptual |
| Escala horizontalmente por clave | Las claves calientes crean un sesgo que el particionado por sí solo no puede corregir |
| El estado con puntos de control sobrevive a los fallos con resultados efectivamente una sola vez | Efectivamente una sola vez requiere sumideros idempotentes o transaccionales de extremo a extremo |
| Se unifica con los lotes cuando el procesador puede repetir la historia | Probar y depurar sistemas continuos es más difícil que los procesos por lotes |

La tensión central está entre la latencia y la completitud. Emite temprano y actúas rápido, pero sobre datos que pueden estar incompletos; espera la marca de agua y estás más completo, pero eres más lento, y algunos datos de todos modos llegarán tarde. Los buenos diseños de flujos hacen explícito ese intercambio por salida: resultados tempranos y especulativos para las alertas; resultados finales y corregidos para la facturación; y una salida lateral para todo lo que llegue más tarde de lo que estás dispuesto a esperar.

## Notas de implementación

- **Elige la clave con cuidado.** Particiona por la entidad cuyo estado necesitas. Volver a particionar a mitad del pipeline es posible pero cuesta una redistribución por la red.
- **Acota tu estado.** Cada operador con estado necesita una regla de limpieza (vencimiento de ventanas, tiempo de vida), o la memoria crece para siempre.
- **Guarda el estado y los desplazamientos de forma atómica en el punto de control.** Guardar uno sin el otro causa pérdidas o conteos dobles.
- **Haz los sumideros idempotentes o transaccionales.** Las repeticiones después de un fallo volverán a emitir la salida reciente.
- **Gestiona la [Contrapresión](../contrapresión/).** Cuando los sumideros se ralentizan, el procesador debe ralentizar sus lecturas en lugar de acumular en un búfer sin límite.
- **Enruta explícitamente los datos tardíos.** Envía los eventos que van detrás de la marca de agua a una salida lateral para que puedas medir el retraso y ajustar la demora permitida.
- **Prueba con tiempo controlado.** Alimenta eventos con marcas de tiempo elegidas y avanza la marca de agua explícitamente, en lugar de depender de la hora del reloj.

## Usos conocidos

- Apache Flink, un procesador de flujos con estado con ventanas por tiempo del evento, marcas de agua e instantáneas distribuidas para un estado exactamente una vez.
- Kafka Streams, una biblioteca de Java que ejecuta el procesamiento de flujos dentro de aplicaciones ordinarias, con un estado respaldado por tópicos de registro de cambios.
- Google Cloud Dataflow y Apache Beam, que implementan el Dataflow Model descrito por Akidau y sus colegas.
- Apache Spark Structured Streaming, que ejecuta consultas de streaming en el motor de Spark.
- Azure Stream Analytics y Amazon Managed Service for Apache Flink, servicios gestionados para procesos de streaming.

## Patrones relacionados

- [Arquitectura kappa](../arquitectura-kappa/): una arquitectura que hace del procesamiento de flujos el único camino de procesamiento, reprocesando la historia al repetir el registro.
- [Arquitectura lambda](../arquitectura-lambda/): combina una capa de velocidad de streaming con una capa de lotes.
- [Ventanas](../ventanas/): cómo un procesador de flujos agrupa los eventos ilimitados en cubos finitos para la agregación.
- [Marca de agua](../marca-de-agua/): cómo un procesador de flujos decide que una ventana está lo bastante completa para emitirse.
- [MapReduce](../mapreduce/): la contraparte por lotes; el procesamiento de flujos aplica operadores con clave parecidos de forma continua.
- [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/): reacciona a los mensajes uno por uno sin la maquinaria de estado, tiempo y puntos de control.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): convierte los cambios de las bases de datos en flujos que los procesadores pueden consumir.
- [Contrapresión](../contrapresión/): evita que una fuente rápida abrume a un operador o un sumidero lento.

## Referencias y lecturas adicionales

- Tyler Akidau, Slava Chernyak y Reuven Lax, *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*, O'Reilly Media, 2018. <https://www.oreilly.com/library/view/streaming-systems/9781491983867/>
- Tyler Akidau et al., «The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing», *Proceedings of the VLDB Endowment* 8(12), 2015. <https://www.vldb.org/pvldb/vol8/p1792-Akidau.pdf>
- Tyler Akidau, «The world beyond batch: Streaming 101», O'Reilly Radar, 2015. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 11, «Stream Processing». <https://dataintensive.net/>
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly Media, 2014. <https://www.oreilly.com/library/view/i-heart-logs/9781491909379/>
- Documentación de Apache Flink. <https://nightlies.apache.org/flink/flink-docs-stable/>
- Documentación de Apache Kafka, «Kafka Streams». <https://kafka.apache.org/documentation/streams/>
- Wikipedia, «Stream processing». <https://en.wikipedia.org/wiki/Stream_processing>
