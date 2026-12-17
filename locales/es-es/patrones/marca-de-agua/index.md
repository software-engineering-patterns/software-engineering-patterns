---
title: Marca de agua
slug: marca-de-agua
category: data
kind: pattern
summary: Rastrea hasta dónde ha avanzado el tiempo del evento en un flujo, para que los operadores sepan cuándo una ventana de tiempo está lo bastante completa para emitirse y qué datos cuentan como tardíos.
aliases:
  - Marca de agua de tiempo del evento
  - Marca de agua baja
  - Watermark
  - Event-time watermark
  - Low watermark
tags:
  - stream-processing
  - event-time
  - late-data
  - data-engineering
related:
  - ventanas
  - procesamiento-de-flujos
  - arquitectura-kappa
  - arquitectura-lambda
  - captura-de-datos-de-cambios
  - contrapresión
---
# Marca de agua

## Resumen

Una marca de agua es una marca de tiempo que fluye por un pipeline de procesamiento de flujos junto con los datos y afirma «no se esperan más eventos con un tiempo del evento anterior a este». Los operadores la usan para decidir cuándo puede cerrarse una ventana por tiempo del evento y emitirse su resultado, y para clasificar como tardío todo lo que llegue detrás de ella. Una marca de agua es un juicio sobre la completitud, no una garantía, así que un buen diseño la combina con una política explícita para los rezagados en los que se equivoca.

## También conocido como

Marca de agua de tiempo del evento (event-time watermark), marca de agua baja (low watermark). No tiene relación con la «marca de nivel máximo» (high-water mark) que se usa en las cargas por lotes incrementales (la clave o la marca de tiempo más grande copiada hasta ahora), aunque las ideas riman: ambas resumen el progreso como un solo valor.

## Intención

Darle a cada operador de un pipeline una estimación compartida y monótonamente creciente del avance del tiempo del evento, para que los cálculos basados en el tiempo puedan producir resultados en un momento predecible en lugar de esperar para siempre, y para que los datos tardíos se detecten y se traten a propósito en lugar de mezclarse o perderse en silencio.

## Problema

Una empresa de electricidad transmite a Kafka las lecturas de dos millones de contadores inteligentes. Cada lectura lleva el momento en que el contador la tomó. El equipo de facturación quiere el consumo por contador por intervalo de 15 minutos, y quienes operan la red quieren los mismos totales por subestación en el minuto siguiente al fin de cada intervalo.

El pipeline usa ventanas fijas de 15 minutos sobre la marca de tiempo del contador (consulta [Ventanas](../ventanas/)). La pregunta es cuándo emitir el total de 12:00 a 12:15. No a las 12:15 según el reloj del servidor: los contadores envían sus lecturas por lotes, los enlaces móviles se caen, una partición de Kafka va detrás de las demás, y una lectura tomada a las 12:14:58 puede llegar a las 12:16 o, desde un contador en un sótano con mala recepción, a las 13:40. Emite demasiado pronto y los totales están mal. Espera a «todos» los datos y esperarás para siempre, porque en un flujo ilimitado no puedes saber que llegó la última lectura de las 12:14.

Peor aún, durante una repetición de los datos del mes pasado después de corregir un error, el reloj del servidor no dice nada sobre el tiempo del evento: un día entero de lecturas pasa en unos cuantos minutos. Necesitas una noción de «tiempo» que venga de los datos mismos.

## Contexto y fuerzas

- **El tiempo del evento y el tiempo de procesamiento divergen.** La brecha (el desfase) entre ellos varía por fuente, por partición y a lo largo del día.
- **La completitud es imposible de conocer en general.** Algunas entradas, como un archivo de registro con marcas de tiempo ordenadas, permiten una estimación perfecta. La mayoría de las fuentes reales no.
- **La frescura tiene valor.** Quien opera la red prefiere una respuesta al 99,5 por ciento ahora que una al 100 por ciento mañana.
- **La corrección también tiene valor.** La facturación debe incluir eventualmente cada lectura.
- **Las particiones avanzan de forma desigual.** Una partición lenta o inactiva puede retener todo lo que está aguas abajo si se gestiona de forma ingenua.
- **Hay que liberar el estado.** Cada ventana que se mantiene abierta esperando a los rezagados cuesta memoria.
- **Las repeticiones deben comportarse como las ejecuciones en vivo.** La lógica atada a la hora del reloj se comporta distinto durante una repetición.

## Solución

Genera una marca de agua cerca de la fuente y propágala por el grafo de [flujo de datos](https://en.wikipedia.org/wiki/Dataflow_programming). Una marca de agua con valor *W* es una promesa, perfecta o heurística, de que el operador no verá más eventos con marcas de tiempo anteriores a *W*. Los operadores disparan las ventanas por tiempo del evento cuyo fin es igual o anterior a *W*, y tratan como tardío todo lo que llegue después con una marca de tiempo inferior a *W*.

Hay dos tipos:

- **Las marcas de agua perfectas** son posibles cuando la fuente te da conocimiento completo, por ejemplo, un solo registro ordenado o una fuente particionada donde cada partición está en orden de marca de tiempo. Nada llega nunca tarde.
- **Las marcas de agua heurísticas** son estimaciones. La más común es el *desorden acotado*: la marca de agua va detrás de la mayor marca de tiempo vista hasta ahora por un retraso fijo, como 30 segundos. Las fuentes más inteligentes usan conocimiento sobre sus entradas, como el archivo sin procesar más antiguo de un directorio o el rezago de una cola. Las marcas de agua heurísticas pueden ser demasiado rápidas (los eventos llegan detrás de ellas y son tardíos) o demasiado lentas (los resultados se retrasan).

Los participantes son:

- **Generador de marcas de agua**: en la fuente, por partición, calcula la marca de agua a partir de las marcas de tiempo observadas y los metadatos de la fuente.
- **Combinador de marcas de agua**: dondequiera que los flujos se fusionan (varias particiones, una unión, una combinación), la marca de agua combinada es el *mínimo* de las entradas, porque la entrada más lenta acota lo que se puede prometer.
- **Detector de inactividad**: marca como inactiva una partición que no ha producido nada en un tiempo, para que deje de retener el mínimo.
- **Operadores y disparadores por tiempo del evento**: disparan las ventanas y los temporizadores cuando la marca de agua los pasa.
- **Política de tardanza**: un horizonte de tardanza permitida durante el cual los eventos tardíos actualizan los resultados ya disparados, y una salida lateral para todo lo que llegue después.

Las marcas de agua nunca deben retroceder. Un operador que recibe un valor menor que uno que ya vio lo ignora.

## Estructura

```mermaid
flowchart LR
    P0["Partition 0<br/>wm = max(ts) - delay"] --> C["Combiner<br/>min over active partitions"]
    P1["Partition 1<br/>wm = max(ts) - delay"] --> C
    P2["Partition 2 (idle)<br/>excluded"] -.-> C
    C -->|"watermark W"| Op["Window operator"]
    Op -->|"window ended by W: on-time result"| Out["Results"]
    Op -->|"late, within allowed lateness: updated result"| Out
    Op -->|"later than allowed lateness"| Side["Late side output"]
```

Cada lector de partición deriva su propia marca de agua a partir de las marcas de tiempo que ve. El combinador toma el mínimo sobre las particiones que siguen activas, así que una partición lenta retrasa los resultados (correctamente) mientras que una partición vacía no los detiene para siempre. El operador de ventanas emite cada ventana una vez cuando la marca de agua pasa su fin, conserva el estado de la ventana un poco más para absorber los eventos tardíos y emitir correcciones, luego lo descarta y enruta todo lo que llegue después a una salida lateral para auditoría o reparación por lotes.

## Ejemplo

El TypeScript de abajo implementa marcas de agua por partición con desorden acotado y detección de inactividad, y un operador de ventanas de 15 minutos con tardanza permitida. Los frameworks proporcionan ambos; la idea es mostrar las reglas que siguen.

```typescript
export class BoundedOutOfOrderness {
  private maxTimestamp = Number.NEGATIVE_INFINITY;

  constructor(private readonly maxDelayMs: number) {}

  observe(eventTime: number): void {
    this.maxTimestamp = Math.max(this.maxTimestamp, eventTime);
  }

  /** Events at or below this time are not expected any more. */
  current(): number {
    return this.maxTimestamp - this.maxDelayMs - 1;
  }
}

interface PartitionState {
  generator: BoundedOutOfOrderness;
  lastActivity: number; // processing time
}

export class PartitionedWatermark {
  private readonly partitions = new Map<number, PartitionState>();
  private emitted = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly maxDelayMs: number,
    private readonly idleTimeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  observe(partition: number, eventTime: number): void {
    let state = this.partitions.get(partition);
    if (!state) {
      state = { generator: new BoundedOutOfOrderness(this.maxDelayMs), lastActivity: 0 };
      this.partitions.set(partition, state);
    }
    state.generator.observe(eventTime);
    state.lastActivity = this.now();
  }

  /** Minimum over active partitions; never moves backward. */
  current(): number {
    const active = [...this.partitions.values()].filter(
      (p) => this.now() - p.lastActivity < this.idleTimeoutMs,
    );
    if (active.length > 0) {
      const candidate = Math.min(...active.map((p) => p.generator.current()));
      this.emitted = Math.max(this.emitted, candidate);
    }
    return this.emitted; // all idle: hold the watermark where it is
  }
}

export type WindowOutput =
  | { kind: "on-time" | "late-update"; meterId: string; windowStart: number; kwh: number }
  | { kind: "dropped"; meterId: string; eventTime: number; kwh: number };

export class MeterIntervalTotals {
  private readonly totals = new Map<string, { meterId: string; windowStart: number; kwh: number; fired: boolean }>();
  private watermark = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly windowMs: number,
    private readonly allowedLatenessMs: number,
    private readonly output: (result: WindowOutput) => void,
  ) {}

  add(meterId: string, eventTime: number, kwh: number): void {
    const windowStart = eventTime - (eventTime % this.windowMs);
    const windowEnd = windowStart + this.windowMs;
    if (windowEnd + this.allowedLatenessMs <= this.watermark) {
      this.output({ kind: "dropped", meterId, eventTime, kwh }); // state is gone; send to repair job
      return;
    }
    const id = `${meterId}|${windowStart}`;
    const entry = this.totals.get(id) ?? { meterId, windowStart, kwh: 0, fired: false };
    entry.kwh += kwh;
    this.totals.set(id, entry);
    if (entry.fired) this.output({ kind: "late-update", meterId, windowStart, kwh: entry.kwh });
  }

  onWatermark(watermark: number): void {
    if (watermark <= this.watermark) return;
    this.watermark = watermark;
    for (const [id, entry] of this.totals) {
      const windowEnd = entry.windowStart + this.windowMs;
      if (!entry.fired && windowEnd <= watermark) {
        entry.fired = true;
        this.output({ kind: "on-time", meterId: entry.meterId, windowStart: entry.windowStart, kwh: entry.kwh });
      }
      if (windowEnd + this.allowedLatenessMs <= watermark) this.totals.delete(id); // free state
    }
  }
}
```

Conectarlo a una fuente particionada se ve así. El sumidero hace upsert por contador y ventana, así que un `late-update` simplemente sobrescribe el total anterior.

```typescript
interface MeterReading {
  meterId: string;
  takenAt: number; // event time, set by the meter
  kwh: number;
}

const MINUTE = 60_000;
const watermarks = new PartitionedWatermark(2 * MINUTE, 5 * MINUTE);
const totals = new MeterIntervalTotals(15 * MINUTE, 60 * MINUTE, (result) => {
  if (result.kind === "dropped") void sendToRepairQueue(result);
  else void upsertIntervalTotal(result.meterId, result.windowStart, result.kwh, result.kind);
});

export function onRecord(partition: number, reading: MeterReading): void {
  watermarks.observe(partition, reading.takenAt);
  totals.add(reading.meterId, reading.takenAt, reading.kwh);
}

// Called after each poll batch and on a periodic timer, so idle partitions are noticed.
export function onTick(): void {
  totals.onWatermark(watermarks.current());
}

declare function upsertIntervalTotal(meterId: string, windowStart: number, kwh: number, kind: string): Promise<void>;
declare function sendToRepairQueue(result: WindowOutput): Promise<void>;
```

El límite de dos minutos produce resultados rápidos y normalmente completos para el cuadro de mando de la red. La tardanza permitida de una hora permite que la facturación absorba las lecturas de los contadores con conexiones inestables. Todo lo que llegue después va a una cola de reparación, donde un proceso por lotes recalcula el intervalo afectado a partir del archivo crudo. Cada uno de los tres números es una decisión de negocio expresada en código.

## Cuándo usarlo

- Calculas ventanas, temporizadores o uniones por tiempo del evento sobre un flujo cuyos eventos pueden llegar fuera de orden.
- Los resultados deben emitirse en un punto predecible en lugar de «cuando termine el proceso», porque el proceso nunca termina.
- Repites datos históricos por el mismo pipeline y necesitas que se comporte como en vivo.
- Tu fuente tiene varias particiones o entradas que avanzan a velocidades distintas.
- Necesitas saber, y medir, cuántos datos llegan tarde.

## Cuándo no usarlo

- Solo necesitas comportamiento por tiempo de procesamiento, como contadores de rendimiento o alertas sobre lo retrasado que va un consumidor. Usa la hora del reloj.
- Los datos están acotados y se procesan como un lote. El fin de la entrada es una marca de agua perfecta, y no necesitas nada más.
- Se requiere exactitud y la tardanza es ilimitada, por ejemplo, en la liquidación financiera donde una corrección tardía puede llegar semanas después. Usa una conciliación por lotes (o la capa de lotes de una [Arquitectura lambda](../arquitectura-lambda/)) como la fuente de verdad y trata los resultados de streaming como provisionales.
- Cada clave necesita su propia noción de avance, por ejemplo, dispositivos cuyos relojes están completamente mal. Una sola marca de agua no puede expresar eso; los temporizadores por clave o los disparadores por tiempo de procesamiento pueden servir mejor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Permite que las ventanas por tiempo del evento se disparen en un momento bien definido | Las marcas de agua heurísticas son conjeturas y a veces se equivocarán |
| Los mismos resultados en vivo y durante la repetición | Una partición lenta retrasa la salida de todo el pipeline |
| Acota el estado al darles a las ventanas un punto después del cual pueden liberarse | La gestión de las particiones inactivas puede declarar tardíos datos que solo estaban callados |
| Hace la tardanza medible y explícita | La tardanza permitida significa que los consumidores aguas abajo deben aceptar actualizaciones |
| Separa limpiamente «dónde en el tiempo» de «cuándo emitir» | Ajustar el retraso y la tardanza requiere conocer la distribución del desfase de los datos |

La tensión central está entre la latencia y la completitud. Una marca de agua que va muy cerca de los datos emite resultados frescos y declara más datos como tardíos; una que va muy atrás rara vez se equivoca pero hace esperar a todos. La respuesta del Dataflow Model, y el valor predeterminado correcto, es dejar de tratar esto como un solo mando: usa la marca de agua para el resultado principal a tiempo, añade disparadores tempranos si necesitas cifras especulativas antes, y añade tardanza permitida más actualizaciones (o un camino de reparación por lotes) para la corrección. Mide la distribución real de los retrasos de tus fuentes y elige el límite a partir de los datos, no de la intuición.

## Notas de implementación

- **Genera las marcas de agua por partición, dentro de la fuente.** Una marca de agua generada después de fusionar las particiones ve marcas de tiempo intercaladas y resulta demasiado agresiva o sin sentido.
- **Toma siempre el mínimo en las fusiones.** Las uniones, las combinaciones y el reparticionado (las redistribuciones) combinan entradas; su marca de agua de salida es el mínimo de sus entradas.
- **Gestiona explícitamente la inactividad.** Sin ello, una partición de Kafka que no recibe tráfico detiene todas las ventanas. Con ello, una partición que se reanuda después de un periodo callado puede entregar datos que el pipeline ya considera tardíos. Dimensiona en consecuencia el tiempo de espera de inactividad.
- **Protégete contra el desfase de reloj en los productores.** Un dispositivo con el reloj puesto en el año siguiente empujará la marca de tiempo máxima, y por lo tanto la marca de agua, muy hacia el futuro, haciendo tardío todo lo demás. Recorta o rechaza las marcas de tiempo inverosímiles en la ingesta.
- **Monitoriza la marca de agua.** Representa en gráficas el rezago de la marca de agua (tiempo de procesamiento menos marca de agua) y el conteo de eventos tardíos y descartados. Una marca de agua atascada es el equivalente en el procesamiento de flujos de un interbloqueo, y es silenciosa a menos que la vigiles.
- **Haz idempotentes los sumideros.** Las actualizaciones tardías y las repeticiones significan que la misma ventana puede escribirse más de una vez; haz upsert por clave y ventana.
- **Prueba con desorden sintético.** Desordena las marcas de tiempo, retrasa una partición y pausa otra en las pruebas, luego comprueba los conteos de eventos a tiempo, tardíos y descartados.

## Usos conocidos

- Google MillWheel introdujo las marcas de agua bajas en producción en Google, y Google Cloud Dataflow y Apache Beam llevan el concepto adelante.
- Apache Flink genera las marcas de agua mediante `WatermarkStrategy`, incluidos el desorden acotado y la detección de inactividad, y admite tardanza permitida y salidas laterales para los datos tardíos.
- Spark Structured Streaming usa `withWatermark` para acotar el estado de las agregaciones y las uniones por tiempo del evento.
- Azure Stream Analytics aplica políticas de tolerancia al desorden y a la llegada tardía, que actúan como una marca de agua.
- Kafka Streams rastrea el tiempo del flujo por tarea y aplica un periodo de gracia por ventana, un mecanismo muy relacionado.

## Patrones relacionados

- [Ventanas](../ventanas/): define a qué ventana por tiempo del evento pertenece un evento; la marca de agua decide cuándo esa ventana está terminada.
- [Procesamiento de flujos](../procesamiento-de-flujos/): el patrón más amplio que las marcas de agua hacen correcto para los datos fuera de orden.
- [Arquitectura kappa](../arquitectura-kappa/): depende del avance del tiempo del evento para que repetir el registro reproduzca los resultados pasados.
- [Arquitectura lambda](../arquitectura-lambda/): una alternativa que acepta resultados de streaming imperfectos y los corrige con recálculos por lotes.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una fuente cuyas posiciones ordenadas en el registro pueden sostener marcas de agua casi perfectas.
- [Contrapresión](../contrapresión/): ralentiza a los productores cuando los operadores se quedan atrás, lo que también ralentiza el avance de la marca de agua.

## Referencias y lecturas adicionales

- Tyler Akidau, Slava Chernyak y Reuven Lax, *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*, O'Reilly Media, 2018. El capítulo 3 está dedicado a las marcas de agua.
- Tyler Akidau et al., «The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing», *Proceedings of the VLDB Endowment* 8(12), 2015. <https://doi.org/10.14778/2824032.2824076>
- Tyler Akidau et al., «Watermarks in Stream Processing Systems: Semantics and Comparative Analysis of Apache Flink and Google Cloud Dataflow», *Proceedings of the VLDB Endowment* 14(12), 2021. <https://doi.org/10.14778/3476311.3476389>
- Tyler Akidau et al., «MillWheel: Fault-Tolerant Stream Processing at Internet Scale», *Proceedings of the VLDB Endowment* 6(11), 2013.
- Tyler Akidau, «The world beyond batch: Streaming 102», O'Reilly Radar, 2016. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-102/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 11, «Stream Processing». <https://dataintensive.net/>
- Documentación de Apache Flink, «Timely Stream Processing». <https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/>
- Documentación de Apache Beam, «Beam Programming Guide», sección sobre las marcas de agua y los datos tardíos. <https://beam.apache.org/documentation/programming-guide/>
- Microsoft, «Understand time handling in Azure Stream Analytics», documentación de Azure. <https://learn.microsoft.com/en-us/azure/stream-analytics/stream-analytics-time-handling>
