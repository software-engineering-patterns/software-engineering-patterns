---
title: Búfer circular
slug: búfer-circular
category: concurrency
kind: pattern
summary: Guarda una cola acotada en un array fijo y preasignado cuyas posiciones de lectura y escritura dan la vuelta, para que los datos fluyan entre productores y consumidores sin asignaciones ni cerrojos.
aliases:
  - Búfer cíclico
  - Cola circular
  - Anillo
  - Ring Buffer
  - Circular buffer
  - Circular queue
  - Cyclic buffer
tags:
  - concurrency
  - data-structures
  - low-latency
  - lock-free
related:
  - productor-consumidor
  - contrapresión
  - pool-de-objetos
  - nivelación-de-carga-basada-en-colas
  - descarte-de-carga
  - registro-segmentado
  - bucle-de-eventos
---
# Búfer circular

## Resumen

Un búfer circular es un array de tamaño fijo que se usa como cola. Una posición de escritura y una posición de lectura se persiguen alrededor del array, volviendo al inicio cuando llegan al final. Como la memoria se asigna una sola vez y cada posición tiene un solo dueño, un búfer circular pasa datos entre un productor y un consumidor sin asignaciones, sin basura y, en el caso de un solo productor y un solo consumidor, sin cerrojos.

## También conocido como

Búfer cíclico (Circular buffer, Cyclic buffer), cola circular (Circular queue) y, en el LMAX Disruptor, simplemente «el anillo» (the ring).

## Intención

Proporcionar un canal acotado de primero en entrar, primero en salir (FIFO) con operaciones de tiempo constante, uso de memoria predecible y coordinación mínima entre el lado que escribe y el lado que lee.

## Problema

Una pasarela de trading recibe actualizaciones de precios de mercado del feed de una bolsa, hasta varios cientos de miles por segundo, y se las entrega a un motor de riesgo que se ejecuta en otro hilo. La primera implementación usa una cola de lista enlazada protegida por un mutex. Bajo carga, tres cosas salen mal.

Cada actualización asigna un nodo de lista, así que el recolector de basura se ejecuta constantemente y causa pausas de decenas de milisegundos, una eternidad en el trading. El mutex se disputa en cada actualización, así que el productor y el consumidor pasan más tiempo pasándose el cerrojo que trabajando. Y la cola no tiene límite: cuando el motor de riesgo se queda atrás durante una ráfaga, la cola crece hasta que al proceso se le acaba la memoria, mucho después de que los datos en ella dejaron de ser útiles.

La misma forma aparece en escenarios más pequeños. Un componente de métricas quiere «las últimas 1000 latencias de solicitudes» para un cálculo de percentiles. Un array que crece con `push` y se recorta con `shift` copia elementos en cada recorte, y una lista sin límite tiene fugas.

## Contexto y fuerzas

- **El rendimiento y la latencia son ajustados.** Los costes por elemento, incluidas las asignaciones y los traspasos de cerrojos, dominan a tasas altas.
- **La memoria debe estar acotada.** Una cola que puede crecer sin límite convierte a un consumidor lento en una caída.
- **Las tasas difieren en ráfagas.** Los productores y los consumidores corren más o menos a la misma tasa promedio pero no en el mismo instante, así que se necesita algo de almacenamiento en búfer.
- **La contención es cara.** Los contadores y los cerrojos compartidos hacen rebotar líneas de caché entre los núcleos del procesador, y el tráfico de [coherencia de caché](https://en.wikipedia.org/wiki/Cache_coherence) resultante frena a ambos lados.
- **El desbordamiento necesita una política.** Cuando el búfer está lleno, alguien debe decidir si esperar, descartar el elemento más nuevo o sobrescribir el más antiguo.
- **El hardware premia el acceso secuencial.** Recorrer un array contiguo es mucho más amigable con las cachés y los precargadores que perseguir punteros de lista.

## Solución

Asigna una sola vez un array de capacidad fija. Guarda dos contadores: `head`, el número de elementos escritos en total, y `tail`, el número de elementos leídos en total. La casilla para un valor de contador es `counter mod capacity`. Cuando la capacidad es una [potencia de dos](https://en.wikipedia.org/wiki/Power_of_two), eso es un solo AND a nivel de bits con `capacity - 1`.

- **Vacío** cuando `head === tail`.
- **Lleno** cuando `head - tail === capacity`.
- **Escribir**: si no está lleno, guarda en la casilla `head & mask` y luego avanza `head`.
- **Leer**: si no está vacío, carga de la casilla `tail & mask` y luego avanza `tail`.

Usar contadores que siempre crecen, en lugar de índices que dan la vuelta, evita la ambigüedad clásica donde `head === tail` podría significar vacío o lleno, y no desperdicia ninguna casilla.

Los participantes son:

- **Almacenamiento**: el array preasignado de casillas, idealmente con valores o registros reutilizables en lugar de objetos recién asignados.
- **Productor**: el único que escribe `head` (en el caso de un solo productor).
- **Consumidor**: el único que escribe `tail` (en el caso de un solo consumidor).
- **Política de desbordamiento**: bloquear, rechazar o sobrescribir la entrada más antigua.

En el caso de un solo productor y un solo consumidor (SPSC), cada contador tiene exactamente un escritor, así que no se necesita cerrojo. El productor escribe primero la casilla y luego publica el nuevo `head` con un almacenamiento de liberación; el consumidor lee `head` con una carga de adquisición antes de leer la casilla. Varios productores o consumidores necesitan un paso de reclamo atómico, como comparar e intercambiar sobre el contador, que es lo que hace el secuenciador multiproductor del LMAX Disruptor.

Un búfer circular es una estructura de datos que implementa una cola acotada. Es el motor más común dentro de los diseños de [Productor-consumidor](../productor-consumidor/) en un solo proceso, mientras que la [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/) aplica la misma idea de almacenamiento en búfer entre servicios con un broker de mensajes durable.

## Estructura

```mermaid
flowchart LR
    S0[slot 0] --> S1[slot 1] --> S2[slot 2] --> S3[slot 3]
    S3 --> S4[slot 4] --> S5[slot 5] --> S6[slot 6] --> S7[slot 7]
    S7 -- wraps --> S0
    Consumer([consumer reads at tail]) -.-> S2
    Producer([producer writes at head]) -.-> S6
```

Las ocho casillas forman un ciclo. Las casillas 2 a 5 tienen elementos sin leer: el consumidor leerá la casilla 2 a continuación, y el productor escribirá la casilla 6 a continuación. Ambos se mueven en el sentido de las agujas del reloj. Cuando el productor alcanza al consumidor por detrás, el búfer está lleno y se aplica la política de desbordamiento; cuando el consumidor alcanza al productor, el búfer está vacío.

## Ejemplo

El primer ejemplo es un búfer circular de propósito general con una elección de política de desbordamiento. Aquí mantiene una ventana deslizante de las latencias recientes del checkout para calcular percentiles, sobrescribiendo la muestra más antigua cuando está lleno.

```typescript
type OverflowPolicy = "reject" | "overwrite-oldest";

export class RingBuffer<T> {
  private readonly slots: (T | undefined)[];
  private readonly mask: number;
  private head = 0; // total writes
  private tail = 0; // total reads

  constructor(capacity: number, private readonly policy: OverflowPolicy = "reject") {
    if (!Number.isInteger(capacity) || capacity < 1 || (capacity & (capacity - 1)) !== 0) {
      throw new RangeError("capacity must be a positive power of two");
    }
    this.slots = new Array<T | undefined>(capacity);
    this.mask = capacity - 1;
  }

  get size(): number { return this.head - this.tail; }
  get capacity(): number { return this.mask + 1; }

  push(item: T): boolean {
    if (this.size === this.capacity) {
      if (this.policy === "reject") return false;
      this.tail++; // drop the oldest to make room
    }
    this.slots[this.head & this.mask] = item;
    this.head++;
    return true;
  }

  shift(): T | undefined {
    if (this.size === 0) return undefined;
    const index = this.tail & this.mask;
    const item = this.slots[index];
    this.slots[index] = undefined; // let the garbage collector reclaim it
    this.tail++;
    return item;
  }

  *[Symbol.iterator](): IterableIterator<T> {
    for (let i = this.tail; i < this.head; i++) yield this.slots[i & this.mask] as T;
  }
}

const checkoutLatencyMs = new RingBuffer<number>(1024, "overwrite-oldest");

export function recordCheckoutLatency(ms: number): void {
  checkoutLatencyMs.push(ms);
}

export function latencyPercentile(p: number): number | undefined {
  const sorted = [...checkoutLatencyMs].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : undefined;
}
```

Los números de JavaScript son enteros exactos hasta 2^53, así que los contadores simples de aquí no se desbordarán en la práctica.

El segundo ejemplo es el caso del trading: un anillo SPSC sin cerrojos en un `SharedArrayBuffer`, compartido entre el hilo principal que lee el feed de la bolsa y un hilo worker que ejecuta las revisiones de riesgo. Cada casilla es un registro fijo de cuatro números, así que no se asigna nada por cada cambio de precio. Los contadores son de 32 bits y dan la vuelta, lo que es seguro porque la diferencia `head - tail` se calcula con aritmética de 32 bits y la capacidad está muy por debajo de 2^31.

```typescript
// tick-ring.ts
const HEAD = 0;
const TAIL = 1;
const FIELDS = 4; // instrumentId, price, quantity, timestampMs

export interface Tick { instrumentId: number; price: number; quantity: number; timestampMs: number }

export class TickRing {
  private readonly indices: Int32Array;
  private readonly data: Float64Array;
  private readonly mask: number;

  static allocate(capacity: number): SharedArrayBuffer {
    if ((capacity & (capacity - 1)) !== 0) throw new RangeError("capacity must be a power of two");
    // 8 bytes of counters, padded to 64 so the data starts on its own cache line.
    return new SharedArrayBuffer(64 + capacity * FIELDS * Float64Array.BYTES_PER_ELEMENT);
  }

  constructor(buffer: SharedArrayBuffer) {
    this.indices = new Int32Array(buffer, 0, 2);
    this.data = new Float64Array(buffer, 64);
    this.mask = this.data.length / FIELDS - 1;
  }

  /** Producer side only. Returns false when full, so the caller chooses the overflow policy. */
  tryPush(tick: Tick): boolean {
    const head = Atomics.load(this.indices, HEAD);
    const tail = Atomics.load(this.indices, TAIL);
    if (((head - tail) | 0) > this.mask) return false;
    const base = (head & this.mask) * FIELDS;
    this.data[base] = tick.instrumentId;
    this.data[base + 1] = tick.price;
    this.data[base + 2] = tick.quantity;
    this.data[base + 3] = tick.timestampMs;
    Atomics.store(this.indices, HEAD, (head + 1) | 0); // publish only after the slot is written
    Atomics.notify(this.indices, HEAD);
    return true;
  }

  /** Consumer side only. Fills `out` to avoid allocating. */
  tryPop(out: Tick): boolean {
    const tail = Atomics.load(this.indices, TAIL);
    if (Atomics.load(this.indices, HEAD) === tail) return false;
    const base = (tail & this.mask) * FIELDS;
    out.instrumentId = this.data[base]!;
    out.price = this.data[base + 1]!;
    out.quantity = this.data[base + 2]!;
    out.timestampMs = this.data[base + 3]!;
    Atomics.store(this.indices, TAIL, (tail + 1) | 0); // hand the slot back to the producer
    return true;
  }

  /** Consumer side, worker threads only: sleep until the producer publishes. */
  waitForData(timeoutMs: number): void {
    Atomics.wait(this.indices, HEAD, Atomics.load(this.indices, TAIL), timeoutMs);
  }
}
```

```typescript
// main.ts: the producer
import { Worker } from "node:worker_threads";
import { TickRing, type Tick } from "./tick-ring.js";

const buffer = TickRing.allocate(65_536);
const ring = new TickRing(buffer);
const risk = new Worker(new URL("./risk-worker.js", import.meta.url), { workerData: buffer });
let dropped = 0;

export function onExchangeTick(tick: Tick): void {
  if (!ring.tryPush(tick)) dropped++; // shed load; stale prices are worthless anyway
}

risk.on("error", (error) => console.error("risk worker failed", error, { dropped }));
```

```typescript
// risk-worker.ts: the consumer
import { workerData } from "node:worker_threads";
import { TickRing, type Tick } from "./tick-ring.js";

const ring = new TickRing(workerData as SharedArrayBuffer);
const tick: Tick = { instrumentId: 0, price: 0, quantity: 0, timestampMs: 0 };

for (;;) {
  while (ring.tryPop(tick)) checkExposure(tick);
  ring.waitForData(50);
}

declare function checkExposure(tick: Tick): void;
```

La política para el búfer lleno es una decisión de negocio. Para los datos de mercado, descartar un cambio de precio y contarlo es mejor que bloquear al lector del feed. Para los pedidos, en cambio, bloquearías o aplicarías [Contrapresión](../contrapresión/) al remitente.

## Cuándo usarlo

- Un FIFO acotado entre un productor y un consumidor, especialmente entre hilos, donde los costes de asignación y de bloqueo importan.
- Ventanas deslizantes de datos recientes: las últimas N líneas de registro, muestras de métricas o pasos de deshacer.
- E/S en flujo, como muestras de audio, paquetes de red y bytes de puerto serie, donde un dispositivo y un programa van a ritmos distintos.
- Sistemas de baja latencia que deben evitar las pausas de recolección de basura reutilizando casillas preasignadas.
- Comunicación entre un kernel y el espacio de usuario, o entre el hardware y un driver, mediante memoria compartida.

## Cuándo no usarlo

- La cola debe ser ilimitada o su tamaño es impredecible y cada elemento debe conservarse. Un búfer circular obliga a una decisión cuando está lleno.
- Los elementos deben sobrevivir a una caída o compartirse entre procesos en máquinas distintas. Usa un registro durable o un broker de mensajes; consulta [Registro segmentado](../registro-segmentado/) y [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/).
- Los elementos necesitan un orden por prioridad o una eliminación aleatoria. Un búfer circular es estrictamente FIFO.
- El rendimiento es modesto y una cola concurrente de la biblioteca estándar ya cumple con tus necesidades. Un anillo sin cerrojos hecho a mano es código sutil de mantener.
- Muchos productores y muchos consumidores compiten por el mismo anillo. Sin un diseño cuidadoso de secuenciador, el paso de reclamo se vuelve el cuello de botella.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Inserción y extracción O(1) sin asignaciones después de la preparación | La capacidad fija debe elegirse de antemano |
| La memoria acotada convierte la sobrecarga en una decisión explícita | Un búfer lleno obliga a bloquear, descartar o sobrescribir |
| Sin cerrojos en el caso SPSC | Las versiones con varios productores o varios consumidores son mucho más difíciles de hacer bien |
| Acceso secuencial amigable con la caché | Los errores de orden de memoria son sutiles y dependen de la plataforma |
| Estructura de datos simple y bien entendida | Sobredimensionar desperdicia memoria y esconde a los consumidores lentos; subdimensionar descarta datos |

La tensión central está entre la capacidad y la honestidad. Un anillo más grande absorbe ráfagas más largas pero retrasa el momento en que un consumidor lento se vuelve visible, y añade latencia a cada elemento que espera en él. Un anillo más pequeño mantiene baja la latencia y expone rápido la sobrecarga, a costa de decisiones de desbordamiento más frecuentes. Dimensiona el anillo para la ráfaga que esperas, no para la peor que puedas imaginar, y trata un búfer lleno como una señal para aplicar [Descarte de carga](../descarte-de-carga/) o contrapresión en lugar de como un error que esconder.

## Notas de implementación

- **Usa potencias de dos.** El enmascaramiento reemplaza a la división, y los contadores pueden dar la vuelta de forma natural.
- **Publica después de escribir.** El productor debe escribir la casilla antes de avanzar `head`, con orden de liberación; el consumidor debe leer `head` con orden de adquisición antes de leer la casilla. En JavaScript, `Atomics.load` y `Atomics.store` proporcionan esto.
- **Evita la compartición falsa.** Pon `head` y `tail` en líneas de caché separadas en los lenguajes que controlan la disposición de la memoria, para que el productor y el consumidor no se invaliden la caché entre sí. El Disruptor rellena sus contadores de secuencia por esta razón; consulta la [compartición falsa](https://en.wikipedia.org/wiki/False_sharing).
- **Guarda en caché el contador del otro lado.** Un productor puede recordar el último `tail` que vio y solo recargarlo cuando el anillo parezca lleno, ahorrando tráfico entre núcleos.
- **Prefiere registros reutilizables.** Guardar registros preasignados en las casillas, como hace el Disruptor, evita crear un objeto nuevo por elemento.
- **Elige una estrategia de espera.** Girar en ocupado da la latencia más baja y quema un núcleo; dormir o bloquear ahorra energía y añade retraso al despertar.
- **Prueba la vuelta.** Empieza los contadores cerca de su máximo en las pruebas para ejercitar la vuelta, y ejecuta pruebas de estrés largas de productor-consumidor que revisen los números de secuencia.

## Usos conocidos

- El LMAX Disruptor, una biblioteca de Java de LMAX Exchange, usa un búfer circular de eventos preasignados con contadores de secuencia rellenados; Apache Log4j 2 lo usa para sus loggers asíncronos.
- `io_uring` de Linux comunica a las aplicaciones con el kernel mediante anillos compartidos de envío y de finalización.
- El kernel de Linux proporciona `kfifo` y documenta convenciones de búferes circulares para los drivers.
- Las tarjetas de interfaz de red usan anillos de descriptores para las colas de transmisión y recepción.
- Los sistemas de audio pasan los datos de las muestras entre el callback de audio y la aplicación mediante búferes circulares.

## Patrones relacionados

- [Productor-consumidor](../productor-consumidor/): el patrón de coordinación; un búfer circular es una cola acotada común para implementarlo.
- [Contrapresión](../contrapresión/): lo que normalmente debería disparar un anillo lleno para los datos que no deben perderse.
- [Descarte de carga](../descarte-de-carga/): la política de desbordamiento alternativa cuando los datos antiguos no valen nada.
- [Pool de objetos](../pool-de-objetos/): comparte la idea de preasignar y reutilizar memoria en lugar de asignar por elemento.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): la misma idea de almacenamiento en búfer entre servicios, usando colas durables.
- [Registro segmentado](../registro-segmentado/): una alternativa durable de solo añadir cuando los elementos deben conservarse y volver a reproducirse.
- [Bucle de eventos](../bucle-de-eventos/): a menudo es el lado consumidor de un anillo, vaciándolo por lotes entre otros trabajos.

## Referencias y lecturas adicionales

- Martin Thompson, Dave Farley, Michael Barker, Patricia Gee y Andrew Stewart, «Disruptor: High performance alternative to bounded queues for exchanging data between concurrent threads», LMAX, 2011. <https://lmax-exchange.github.io/disruptor/disruptor.html>
- Sitio del proyecto LMAX Disruptor. <https://lmax-exchange.github.io/disruptor/>
- Martin Fowler, «The LMAX Architecture», martinfowler.com, 2011. <https://martinfowler.com/articles/lmax.html>
- Documentación del kernel de Linux, «Circular Buffers». <https://www.kernel.org/doc/html/latest/core-api/circular-buffers.html>
- Leslie Lamport, «Specifying Concurrent Program Modules», *ACM Transactions on Programming Languages and Systems*, 5(2), 1983. Contiene la cola circular clásica de un solo productor y un solo consumidor.
- Maurice Herlihy y Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008. Cubre las colas acotadas y sin cerrojos.
- MDN Web Docs, «Atomics». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics>
- Wikipedia, «Circular buffer». <https://en.wikipedia.org/wiki/Circular_buffer>
