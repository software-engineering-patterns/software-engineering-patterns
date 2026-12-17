---
title: Ventanas
slug: ventanas
category: data
kind: pattern
summary: Corta un flujo ilimitado de eventos en grupos finitos basados en el tiempo para que puedas agregar, unir y emitir resultados de forma continua.
aliases:
  - Ventanas de flujos
  - Agregación por ventanas
  - Windowing
  - Stream windowing
  - Windowed aggregation
tags:
  - stream-processing
  - event-time
  - aggregation
  - data-engineering
related:
  - procesamiento-de-flujos
  - marca-de-agua
  - arquitectura-kappa
  - arquitectura-lambda
  - vista-materializada
  - captura-de-datos-de-cambios
  - contrapresión
---
# Ventanas

## Resumen

Las ventanas agrupan los eventos de un flujo ilimitado en trozos finitos, normalmente por tiempo, para que las operaciones que necesitan un principio y un fin (sumas, conteos, promedios, uniones, los N primeros) tengan algo finito sobre qué trabajar. Las tres formas de batalla son las ventanas fijas (tumbling), las ventanas de salto (hopping, o deslizantes) y las ventanas de sesión. Cada ventana recoge eventos, guarda agregados parciales en el estado y emite un resultado cuando el sistema decide que la ventana está completa.

## También conocido como

Ventanas de flujos (stream windowing), agregación por ventanas (windowed aggregation). Algunos productos dicen «ventana deslizante» para lo que esta página llama una ventana de salto, y reservan «deslizante» para una ventana que se mueve con cada evento.

## Intención

Hacer que la agregación sobre un flujo interminable esté bien definida acotándola en el tiempo (o en número de eventos), y asignar cada evento a las ventanas según el momento en que ocurrió el evento y no el momento en que llegó, para que los resultados sean correctos y reproducibles incluso cuando los datos aparecen tarde o fuera de orden.

## Problema

Supón que operas una plataforma de pagos con tarjeta y el equipo de fraude pide una regla simple: marcar cualquier tarjeta que haga más de cinco compras en diez minutos. Otro equipo quiere los ingresos por comercio por minuto en un cuadro de mando en vivo. Un tercero quiere saber cuánto tiempo navegan las personas compradoras antes de comprar.

En un proceso por lotes esto es fácil: cargas los datos de ayer, agrupas por tarjeta y cubo de diez minutos, y cuentas. En un flujo no hay «datos de ayer». Los eventos nunca dejan de llegar, así que «contar las compras por tarjeta» no tiene respuesta, solo una respuesta hasta ahora. Si mantienes un total corriente para siempre, el número crece sin límite y nunca te dice nada sobre los últimos diez minutos. Si usas el reloj de la máquina que procesa («contar lo que llegó en los últimos diez minutos»), la respuesta cambia según los retrasos de red, el rezago del consumidor y si estás repitiendo los datos de la semana pasada después de corregir un error. Un teléfono que guardó en un búfer tres compras mientras estaba sin conexión en un túnel las entrega veinte minutos tarde, y una ventana por tiempo de procesamiento las pone en el cubo equivocado o se pierde por completo el patrón de fraude.

Necesitas una forma de decir «estos eventos van juntos» que sea precisa, acotada y basada en cuándo ocurrieron realmente las cosas.

## Contexto y fuerzas

- **Entrada ilimitada.** Un [flujo](https://en.wikipedia.org/wiki/Stream_processing) no tiene fin, así que cualquier agregado debe limitarse a un pedazo finito de él.
- **El tiempo del evento difiere del tiempo de procesamiento.** Los eventos llevan el momento en que ocurrieron; llegan después, a veces mucho después, y no en orden.
- **La latencia importa.** Los cuadros de mando y las reglas de fraude quieren resultados en segundos, no después de un lote nocturno.
- **La corrección también importa.** Finanzas quiere que los ingresos por minuto coincidan con el libro mayor, incluidos los eventos tardíos.
- **El estado cuesta memoria.** Cada ventana abierta guarda agregados parciales para cada clave, y las ventanas largas o solapadas multiplican ese estado.
- **Las repeticiones deben coincidir con las ejecuciones en vivo.** Cuando reprocesas la historia después de corregir un error, quieres las mismas respuestas que habrías obtenido en vivo.
- **Las preguntas de negocio vienen en formas distintas.** Los intervalos fijos de informe, las métricas móviles suavizadas y las ráfagas de actividad separadas por tiempo inactivo necesitan cada una una forma de ventana distinta.

## Solución

Divide el flujo con un **asignador de ventanas**, guarda el estado por ventana y dispara cada ventana cuando un **disparador** diga que está lista. Basa la asignación en el **tiempo del evento**, la marca de tiempo dentro del evento, para que la misma entrada siempre caiga en las mismas ventanas sin importar cuándo se procese.

Las formas de ventana comunes son:

- **Ventanas fijas (tumbling).** Tamaño fijo, sin solapamiento, sin huecos: de 12:00 a 12:01, de 12:01 a 12:02. Cada evento pertenece exactamente a una ventana. Úsalas para intervalos de informe como los ingresos por minuto.
- **Ventanas de salto (hopping).** Tamaño fijo, que avanzan por un paso más pequeño: diez minutos de largo, empezando cada minuto. Cada evento pertenece a tamaño entre paso ventanas (diez aquí). Úsalas para métricas móviles como «compras en los últimos diez minutos, actualizadas cada minuto». Apache Beam y Apache Flink las llaman ventanas deslizantes.
- **Ventanas de sesión.** Tamaño variable, por clave, cerradas por un hueco de inactividad: una sesión termina cuando una persona usuaria no ha hecho nada durante treinta minutos. Las sesiones se fusionan cuando un evento nuevo une dos de ellas.
- **Ventana global con disparadores personalizados.** Una ventana para todo el tiempo por clave, disparada por un conteo o un temporizador. Útil como válvula de escape, rara vez la primera opción.
- **Ventanas por conteo.** «Cada 100 eventos» en lugar de un lapso de tiempo. Simples, pero los resultados dependen del orden de llegada y son más difíciles de razonar.

Los participantes son:

- **Asignador de ventanas**: asigna la marca de tiempo de un evento a cero o más ventanas.
- **Estado de la ventana**: por clave y ventana, un agregado parcial (una suma corriente en lugar de una lista de eventos, cuando sea posible).
- **Función de agregación**: un plegado incremental con `init`, `add` y, para las sesiones, `merge`.
- **Disparador**: decide cuándo emitir. Normalmente «la [Marca de agua](../marca-de-agua/) pasó el final de la ventana», a veces con resultados especulativos tempranos o actualizaciones tardías.
- **Política de tardanza**: qué hacer con un evento cuya ventana ya se disparó: descartarlo, enviarlo a una salida lateral o actualizar el resultado.

Las ventanas responden *dónde* en el tiempo del evento se calcula cada resultado. La marca de agua responde *cuándo* en el tiempo de procesamiento es seguro emitirlo. Necesitas ambas, que es por lo que son entradas separadas del catálogo.

## Estructura

```mermaid
flowchart LR
    Source["Event source<br/>(Kafka topic, Kinesis stream)"] --> Assign["Window assigner<br/>tumbling / hopping / session"]
    Assign --> State["Per-key, per-window state<br/>(partial aggregates)"]
    WM["Watermark<br/>(event-time progress)"] --> Trigger["Trigger"]
    State --> Trigger
    Trigger -->|"window complete"| Sink["Results sink<br/>(table, topic, dashboard)"]
    Trigger -->|"late event"| Late["Side output or update"]
```

Los eventos entran con una clave significativa (tarjeta, comercio, persona usuaria). El asignador lee la marca de tiempo del evento y coloca el evento en una ventana (fija), en varias (de salto) o en una sesión nueva que puede fusionarse con las existentes. Solo se guarda el agregado parcial. El disparador vigila el avance del tiempo del evento, y cuando la marca de agua pasa el final de una ventana emite el resultado y libera el estado. Los eventos que llegan después de que su ventana se disparó van a una política de tardanza en lugar de perderse en silencio.

## Ejemplo

El siguiente TypeScript implementa asignadores de ventanas por tiempo del evento, un agregador incremental por ventanas y un generador de ventanas de sesión. Es la lógica que proporcionan frameworks como Flink, Beam y Kafka Streams; escribirla muestra exactamente qué guardan esos frameworks en el estado.

```typescript
/** A half-open event-time interval [start, end), in epoch milliseconds. */
export interface TimeWindow {
  readonly start: number;
  readonly end: number;
}

export interface WindowAssigner {
  assign(timestamp: number): TimeWindow[];
}

const floorTo = (ts: number, step: number, offset = 0): number =>
  ts - ((((ts - offset) % step) + step) % step);

export class TumblingWindows implements WindowAssigner {
  constructor(private readonly sizeMs: number, private readonly offsetMs = 0) {}

  assign(timestamp: number): TimeWindow[] {
    const start = floorTo(timestamp, this.sizeMs, this.offsetMs);
    return [{ start, end: start + this.sizeMs }];
  }
}

export class HoppingWindows implements WindowAssigner {
  constructor(private readonly sizeMs: number, private readonly advanceMs: number) {
    if (sizeMs % advanceMs !== 0) throw new Error("size must be a multiple of advance");
  }

  assign(timestamp: number): TimeWindow[] {
    const windows: TimeWindow[] = [];
    for (let start = floorTo(timestamp, this.advanceMs); start > timestamp - this.sizeMs; start -= this.advanceMs) {
      windows.push({ start, end: start + this.sizeMs });
    }
    return windows;
  }
}

export interface Aggregation<E, A> {
  init(): A;
  add(acc: A, event: E): A;
  merge(a: A, b: A): A;
}

export interface WindowResult<A> {
  key: string;
  window: TimeWindow;
  value: A;
}

interface Pane<A> {
  window: TimeWindow;
  acc: A;
}

export class WindowedAggregator<E, A> {
  private readonly panes = new Map<string, Pane<A>>(); // "key|start|end" -> pane
  private watermark = Number.NEGATIVE_INFINITY;
  lateEvents = 0;

  constructor(
    private readonly assigner: WindowAssigner,
    private readonly keyOf: (event: E) => string,
    private readonly timeOf: (event: E) => number,
    private readonly aggregation: Aggregation<E, A>,
    private readonly emit: (result: WindowResult<A>) => void,
  ) {}

  add(event: E): void {
    const key = this.keyOf(event);
    for (const window of this.assigner.assign(this.timeOf(event))) {
      if (window.end <= this.watermark) {
        this.lateEvents++; // window already fired; a real system might route this to a side output
        continue;
      }
      const id = `${key}|${window.start}|${window.end}`;
      const pane = this.panes.get(id) ?? { window, acc: this.aggregation.init() };
      pane.acc = this.aggregation.add(pane.acc, event);
      this.panes.set(id, pane);
    }
  }

  /** Called when the watermark advances: fire and discard every window that is now complete. */
  advanceWatermark(watermark: number): void {
    if (watermark <= this.watermark) return;
    this.watermark = watermark;
    const ready = [...this.panes.entries()]
      .filter(([, pane]) => pane.window.end <= watermark)
      .sort(([, a], [, b]) => a.window.end - b.window.end);
    for (const [id, pane] of ready) {
      this.panes.delete(id);
      this.emit({ key: id.split("|")[0], window: pane.window, value: pane.acc });
    }
  }
}

export class SessionWindower<E, A> {
  private readonly sessions = new Map<string, Pane<A>[]>();
  private watermark = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly gapMs: number,
    private readonly keyOf: (event: E) => string,
    private readonly timeOf: (event: E) => number,
    private readonly aggregation: Aggregation<E, A>,
    private readonly emit: (result: WindowResult<A>) => void,
  ) {}

  add(event: E): void {
    const key = this.keyOf(event);
    const ts = this.timeOf(event);
    if (ts + this.gapMs <= this.watermark) return; // too late to open or extend a session

    let merged: Pane<A> = {
      window: { start: ts, end: ts + this.gapMs },
      acc: this.aggregation.add(this.aggregation.init(), event),
    };
    const keep: Pane<A>[] = [];
    for (const s of this.sessions.get(key) ?? []) {
      const overlaps = s.window.start < merged.window.end && merged.window.start < s.window.end;
      if (!overlaps) {
        keep.push(s);
        continue;
      }
      merged = {
        window: {
          start: Math.min(s.window.start, merged.window.start),
          end: Math.max(s.window.end, merged.window.end),
        },
        acc: this.aggregation.merge(s.acc, merged.acc),
      };
    }
    keep.push(merged);
    this.sessions.set(key, keep);
  }

  advanceWatermark(watermark: number): void {
    this.watermark = Math.max(this.watermark, watermark);
    for (const [key, list] of this.sessions) {
      const open = list.filter((s) => s.window.end > this.watermark);
      for (const s of list) if (s.window.end <= this.watermark) this.emit({ key, window: s.window, value: s.acc });
      if (open.length) this.sessions.set(key, open);
      else this.sessions.delete(key);
    }
  }
}
```

Aquí están conectadas la regla de fraude y una métrica de sesiones de navegación. En producción la marca de agua viene de la fuente (consulta [Marca de agua](../marca-de-agua/)); aquí se avanza a mano para mantener autocontenido el ejemplo.

```typescript
interface CardPayment {
  cardId: string;
  merchantId: string;
  amountCents: number;
  occurredAt: number; // event time from the terminal, not arrival time
}

interface PageView {
  userId: string;
  path: string;
  occurredAt: number;
}

const MINUTE = 60_000;

const countPayments: Aggregation<CardPayment, number> = {
  init: () => 0,
  add: (n) => n + 1,
  merge: (a, b) => a + b,
};

const fraudCheck = new WindowedAggregator<CardPayment, number>(
  new HoppingWindows(10 * MINUTE, MINUTE),
  (p) => p.cardId,
  (p) => p.occurredAt,
  countPayments,
  ({ key, window, value }) => {
    if (value > 5) console.warn(`card ${key}: ${value} payments in [${new Date(window.start).toISOString()}, +10m)`);
  },
);

const sessions = new SessionWindower<PageView, { views: number; paths: Set<string> }>(
  30 * MINUTE,
  (v) => v.userId,
  (v) => v.occurredAt,
  {
    init: () => ({ views: 0, paths: new Set<string>() }),
    add: (acc, v) => ({ views: acc.views + 1, paths: new Set([...acc.paths, v.path]) }),
    merge: (a, b) => ({ views: a.views + b.views, paths: new Set([...a.paths, ...b.paths]) }),
  },
  ({ key, window, value }) =>
    console.log(`user ${key}: ${value.views} views over ${(window.end - window.start) / MINUTE} min`),
);

const t0 = Date.UTC(2026, 5, 1, 12, 0);
for (let i = 0; i < 7; i++) {
  fraudCheck.add({ cardId: "card-42", merchantId: "m-9", amountCents: 1_999, occurredAt: t0 + i * 45_000 });
}
sessions.add({ userId: "u-7", path: "/shoes", occurredAt: t0 });
sessions.add({ userId: "u-7", path: "/cart", occurredAt: t0 + 20 * MINUTE });

fraudCheck.advanceWatermark(t0 + 11 * MINUTE); // fires the windows that ended by 12:11
sessions.advanceWatermark(t0 + 51 * MINUTE);   // session ended at 12:50, so it fires
```

Tres detalles importan. Las marcas de tiempo vienen de la terminal de pago, así que repetir los mismos eventos la semana siguiente produce las mismas ventanas. El estado por ventana es un número, no una lista de pagos, lo que mantiene la memoria proporcional a las claves por las ventanas abiertas y no al volumen de eventos. Y el generador de ventanas de sesión fusiona las sesiones que se solapan, que es por lo que su agregación necesita una función `merge`.

## Cuándo usarlo

- Agregas o unes sobre un flujo ilimitado y la pregunta de negocio tiene un alcance de tiempo natural: por minuto, por hora, en los últimos diez minutos, por visita.
- Los eventos pueden llegar tarde o fuera de orden, y quieres resultados basados en cuándo ocurrieron las cosas.
- Necesitas métricas casi en tiempo real para cuadros de mando, alertas, reglas de fraude o telemetría del Internet de las cosas (IoT).
- Quieres que el reprocesamiento de los datos históricos produzca los mismos resultados que el pipeline en vivo, como en una [Arquitectura kappa](../arquitectura-kappa/).
- Estás uniendo dos flujos (clics con impresiones, pedidos con envíos) y necesitas acotar cuánto esperas una coincidencia.

## Cuándo no usarlo

- La pregunta es sobre toda la historia, como el gasto de toda la vida de un cliente. Mantén un agregado corriente o una [Vista materializada](../vista-materializada/) en su lugar.
- Los datos están acotados y llegan en lotes que puedes procesar después. Un `GROUP BY` simple sobre una tabla es más sencillo.
- Necesitas el valor actual de una entidad (el saldo de una cuenta, un conteo de inventario), no un resumen con alcance de tiempo. Eso es una tabla o un almacén de estado, no una ventana.
- El orden por llegada es lo que el negocio realmente quiere decir, por ejemplo, limitar la tasa de las solicitudes a medida que el servidor las recibe. La lógica por tiempo de procesamiento es más simple y correcta ahí.
- Las ventanas de salto con un paso diminuto sobre un tamaño largo (una ventana de 24 horas que avanza cada segundo) crearían decenas de miles de ventanas por evento. Usa una estructura distinta, como cubos preagregados que se suman al leer.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Convierte un flujo interminable en preguntas finitas que se pueden responder | Añade estado por clave y ventana que debe guardarse en puntos de control y restaurarse |
| Las ventanas por tiempo del evento dan resultados reproducibles entre repeticiones | Requiere una estrategia de marca de agua y una política de tardanza, ambas difíciles de ajustar |
| La agregación incremental mantiene pequeña la memoria | Algunos agregados (conteos exactos de distintos, medianas) no se reducen a un acumulador pequeño |
| Las formas de ventana se corresponden directamente con las preguntas de negocio | Las ventanas de salto multiplican el trabajo por tamaño entre paso |
| Las ventanas de sesión capturan el comportamiento de las personas usuarias sin límites fijos | Las fusiones de sesiones complican el estado y hacen más difíciles de explicar los resultados |

La tensión central está entre la latencia, la completitud y el coste, el mismo intercambio de tres vías que el artículo del Dataflow Model pone en su centro. Las ventanas cortas y el disparo temprano dan cifras frescas que pueden revisarse después. Esperar más a los rezagados da cifras completas que llegan tarde. Mantener las ventanas abiertas más tiempo, o conservar muchas que se solapan, cuesta memoria. Elige la forma de la ventana según la pregunta que se hace, después decide cuánto retraso estás dispuesto a asumir, y haz explícita esa decisión en el disparador y en la política de tardanza en lugar de esperar que los datos lleguen en orden.

## Notas de implementación

- **Prefiere la agregación incremental.** Guarda un acumulador, no los eventos. Cuando el agregado no puede ser incremental (un percentil, un conteo de distintos), considera un sketch como HyperLogLog o t-digest.
- **Alinea las ventanas a propósito.** Las ventanas fijas alineadas a la época ponen las ventanas de cada clave en los mismos límites, lo que produce ráfagas de salida en cada límite. La mayoría de los frameworks aceptan un desplazamiento para las zonas horarias (una ventana diaria alineada a la medianoche local).
- **Trata las ventanas como intervalos semiabiertos.** `[start, end)` evita contar dos veces un evento que cae justo en un límite.
- **Decide de antemano sobre los datos tardíos.** Las opciones son descartar, contar y descartar, salida lateral, o una tardanza permitida que vuelve a disparar un resultado actualizado. Los consumidores aguas abajo deben gestionar las actualizaciones si eliges lo último, normalmente haciendo upsert por clave y ventana.
- **Vigila el crecimiento del estado.** Las sesiones de millones de personas usuarias, o las ventanas de salto largas, pueden agotar la memoria. Usa un backend de estado que se desborde a disco (Flink usa RocksDB para esto) y monitoriza el tamaño del estado.
- **Prueba con un reloj controlable.** Alimenta eventos con marcas de tiempo explícitas y avanza la marca de agua a mano, como hace el ejemplo. Incluye eventos fuera de orden y tardíos en cada prueba.
- **Usa ventanas por tiempo de procesamiento solo a propósito.** Están bien para métricas operativas como «mensajes consumidos por segundo», donde la llegada es lo que quieres decir.

## Usos conocidos

- Apache Flink proporciona ventanas fijas, deslizantes, de sesión y globales sobre flujos con clave, con disparadores, desalojadores y tardanza permitida.
- Apache Beam, y Google Cloud Dataflow que lo ejecuta, ofrece ventanas fijas, deslizantes y de sesión basadas en el Dataflow Model.
- Kafka Streams admite ventanas fijas, de salto, deslizantes y de sesión, con un periodo de gracia para los registros tardíos.
- Azure Stream Analytics expone ventanas fijas, de salto, deslizantes, de sesión y de instantánea como funciones de SQL.
- Spark Structured Streaming agrupa por `window()` y `session_window()` sobre columnas de tiempo del evento con marcas de agua.

## Patrones relacionados

- [Procesamiento de flujos](../procesamiento-de-flujos/): el patrón más amplio; las ventanas son la forma en que los procesadores de flujos hacen finita la agregación.
- [Marca de agua](../marca-de-agua/): decide cuándo una ventana por tiempo del evento está lo bastante completa para dispararse; las ventanas deciden a qué ventana pertenece un evento.
- [Arquitectura kappa](../arquitectura-kappa/): se apoya en las ventanas por tiempo del evento para que repetir el registro reproduzca los resultados pasados.
- [Arquitectura lambda](../arquitectura-lambda/): combina una capa de velocidad con ventanas con una capa de lotes que la corrige después.
- [Vista materializada](../vista-materializada/): un sumidero común para los resultados de las ventanas, y la alternativa cuando necesitas agregados de todo el tiempo.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una fuente frecuente de los flujos de eventos sobre los que se aplican ventanas.
- [Contrapresión](../contrapresión/): evita que una agregación por ventanas lenta se vea abrumada cuando la entrada la supera.

## Referencias y lecturas adicionales

- Tyler Akidau, Slava Chernyak y Reuven Lax, *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*, O'Reilly Media, 2018. Los capítulos 2 y 4 cubren a fondo las ventanas.
- Tyler Akidau et al., «The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing», *Proceedings of the VLDB Endowment* 8(12), 2015. <https://doi.org/10.14778/2824032.2824076>
- Tyler Akidau, «The world beyond batch: Streaming 101», O'Reilly Radar, 2015. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/>
- Tyler Akidau, «The world beyond batch: Streaming 102», O'Reilly Radar, 2016. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-102/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 11, «Stream Processing». <https://dataintensive.net/>
- Documentación de Apache Flink, «Windows». <https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/>
- Documentación de Apache Beam, «Beam Programming Guide», sección sobre las ventanas. <https://beam.apache.org/documentation/programming-guide/>
- Documentación de Apache Kafka, «Streams DSL», sección sobre las ventanas. <https://kafka.apache.org/documentation/streams/developer-guide/dsl-api.html>
- Microsoft, «Introduction to Stream Analytics windowing functions», documentación de Azure. <https://learn.microsoft.com/en-us/azure/stream-analytics/stream-analytics-window-functions>
