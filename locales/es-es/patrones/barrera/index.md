---
title: Barrera
slug: barrera
category: concurrency
kind: pattern
summary: Haz que un grupo fijo de workers paralelos espere en un punto de sincronización hasta que todos hayan llegado, y luego libéralos juntos hacia la siguiente fase.
aliases:
  - Barrera cíclica
  - Encuentro
  - Barrera de sincronización
  - Barrier
  - Cyclic barrier
  - Rendezvous
  - Synchronization barrier
tags:
  - synchronization
  - parallelism
  - phases
  - bulk-synchronous
related:
  - bifurcación-unión
  - robo-de-trabajo
  - pool-de-hilos
  - suspensión-con-guarda
  - objeto-monitor
  - concurrencia-estructurada
  - mapreduce
---
# Barrera

## Resumen

Una barrera es un punto de sincronización para un número conocido de partes. Cada parte que llega a la barrera se detiene y espera; cuando llega la última, todas se liberan a la vez y continúan hacia la siguiente fase. Una barrera cíclica luego se restablece sola, así que el mismo grupo puede repetir el ciclo: calcular una fase, encontrarse en la barrera, calcular la siguiente fase. Es la columna vertebral de los algoritmos paralelos por fases como las simulaciones, los resolvedores iterativos y los cómputos de esténcil.

## También conocido como

Barrera cíclica (Cyclic barrier, el `CyclicBarrier` de Java), encuentro (Rendezvous) y barrera de sincronización (Synchronization barrier). Una barrera en un bloque de hilos de GPU a menudo se llama simplemente «syncthreads», por el `__syncthreads()` de CUDA.

## Intención

Separar un cómputo paralelo en fases de modo que ningún worker empiece la fase *n + 1* hasta que cada worker haya terminado la fase *n*, mientras se mantienen vivos a lo largo de las fases los workers, sus hilos y su estado local.

## Problema

Una cadena minorista simula el inventario de 400 almacenes regionales para los próximos 90 días para decidir dónde colocar las existencias de temporada navideña. Cada día simulado tiene dos pasos. Primero, cada almacén vende según su pronóstico de demanda. Segundo, los almacenes se reequilibran: cada uno mueve una fracción de la diferencia de existencias hacia sus vecinos, un modelo de transbordo lateral que es un [cómputo de esténcil](https://en.wikipedia.org/wiki/Stencil_code) clásico. Cuatro hilos worker se reparten los almacenes, 100 cada uno, y comparten los niveles de existencias en memoria compartida.

La primera versión paralela simplemente deja que cada worker recorra sus días en un bucle. Los resultados cambian de una ejecución a otra. La razón es una carrera de datos entre fases: el worker 2 llega al paso de reequilibrio del día 14 y lee las existencias de un vecino que es del worker 3, que todavía está aplicando las ventas del día 14, o que ya se adelantó al día 15. El reequilibrio lee una mezcla de ayer, hoy y mañana.

La segunda versión crea workers nuevos para cada paso de cada día y los une, una [Bifurcación-unión](../bifurcación-unión/) por paso. Los resultados ahora son correctos, pero 180 rondas de arrancar workers, copiar la configuración y calentar las cachés cuestan más que la simulación misma. Lo que la simulación necesita es mantener en marcha a los cuatro workers y hacer que se encuentren al final de cada paso.

## Contexto y fuerzas

- **Las fases dependen unas de otras de forma global.** El paso dos lee datos que cada worker escribió en el paso uno.
- **Los workers son de vida larga.** Crear hilos, cargar datos y calentar cachés por fase es demasiado caro.
- **El número de partes se conoce.** El mismo conjunto fijo de workers participa en cada fase.
- **El worker más lento marca el paso.** Todos esperan a la última llegada, así que el desequilibrio se convierte directamente en tiempo ocioso.
- **La visibilidad debe garantizarse.** Las escrituras hechas antes de la barrera deben ser visibles para cada parte después de ella, lo que en hardware real requiere una [barrera de memoria](https://en.wikipedia.org/wiki/Memory_barrier) además de una espera.
- **Una parte que falta cuelga a todos.** Si un worker se cae, los demás esperan para siempre a menos que la barrera pueda romperse.

## Solución

Dale al grupo un objeto barrera compartido que sepa cuántas partes esperar. Una implementación típica guarda tres piezas de estado:

- un **recuento de llegadas** para la fase actual,
- una **generación** (o número de fase) que se incrementa cada vez que la barrera se dispara, y
- una bandera de **rota** que se activa si alguna parte se rinde.

Cuando llega una parte, registra la generación actual e incrementa el recuento. Si no es la última, espera hasta que la generación cambie. La última llegada restablece el recuento a cero, incrementa la generación y despierta a todos. Esperar sobre la generación, en lugar de sobre el recuento, es lo que hace que la barrera sea reutilizable con seguridad: una parte rápida que corre hacia la siguiente fase y llega de nuevo no puede confundirse con una parte lenta que todavía no sale de la anterior. Los algoritmos clásicos logran lo mismo con la «inversión de sentido».

Muchas barreras también ofrecen una **acción de barrera**, código que la última llegada ejecuta exactamente una vez por fase antes de que nadie se libere, lo que es útil para intercambiar búferes, revisar la convergencia o registrar el progreso. El `CyclicBarrier` de Java acepta una; el ejemplo le devuelve `true` a la última llegada para que quien llama pueda hacer lo mismo.

Los participantes son:

- **Partes**: los workers que calculan y luego llegan.
- **Barrera**: el recuento compartido, la generación y la bandera de rota, más el mecanismo de espera y despertar.
- **Datos de fase compartidos**: lo que cada parte escribe en una fase y las otras leen en la siguiente.
- **Acción de barrera** (opcional): el trabajo por fase que se hace una vez, mientras todos están detenidos.

No confundas una barrera con sus vecinos. Una **unión** espera una vez, a tareas que luego terminan. Un **cerrojo de cuenta** (el `CountDownLatch` de Java, el `std::latch` de C++) es de una sola vez y separa llegar de esperar: algunas partes cuentan hacia atrás y otras esperan. Un **phaser** generaliza la barrera a partes que se registran y se dan de baja de forma dinámica. El modelo de [paralelismo síncrono por bloques](https://en.wikipedia.org/wiki/Bulk_synchronous_parallel) de Leslie Valiant convierte la barrera en todo un modelo de programación de superpasos.

## Estructura

```mermaid
sequenceDiagram
    participant W1 as Worker 1
    participant W2 as Worker 2
    participant W3 as Worker 3
    participant B as Barrier (parties = 3)
    W1->>B: arrive (count 1), wait
    W3->>B: arrive (count 2), wait
    Note over W2: still computing phase n
    W2->>B: arrive (count 3): last
    B->>B: count = 0, generation++
    B-->>W1: release
    B-->>W2: release
    B-->>W3: release
    Note over W1,W3: all start phase n + 1
```

Los workers 1 y 3 terminan la fase antes y esperan. El worker 2, el rezagado, llega al último; su llegada restablece el recuento, avanza la generación y libera a todos. Los tres empiezan la siguiente fase sabiendo que cada escritura de la fase anterior está completa y visible.

## Ejemplo

La simulación se ejecuta en worker threads de Node.js, que comparten memoria mediante un `SharedArrayBuffer`. La barrera misma vive en esa memoria compartida y usa `Atomics` para contar, esperar y despertar. `Atomics.wait` bloquea el hilo que llama, que es exactamente lo que necesita una barrera y es por lo que esto se ejecuta dentro de los workers y no en el bucle de eventos principal.

```typescript
// shared-barrier.ts
const COUNT = 0;
const GENERATION = 1;
const BROKEN = 2;

export class BrokenBarrierError extends Error {
  constructor(reason: string) {
    super(`barrier broken: ${reason}`);
    this.name = "BrokenBarrierError";
  }
}

export class SharedBarrier {
  private readonly state: Int32Array;

  static createBuffer(): SharedArrayBuffer {
    return new SharedArrayBuffer(3 * Int32Array.BYTES_PER_ELEMENT);
  }

  constructor(buffer: SharedArrayBuffer, private readonly parties: number) {
    this.state = new Int32Array(buffer);
  }

  /** Blocks until all parties arrive. Returns true for exactly one party per phase (the last to arrive). */
  arriveAndWait(timeoutMs = 30_000): boolean {
    if (Atomics.load(this.state, BROKEN) === 1) throw new BrokenBarrierError("another party failed");
    const generation = Atomics.load(this.state, GENERATION);
    const arrived = Atomics.add(this.state, COUNT, 1) + 1;

    if (arrived === this.parties) {
      Atomics.store(this.state, COUNT, 0);
      Atomics.add(this.state, GENERATION, 1);
      Atomics.notify(this.state, GENERATION);
      return true;
    }

    const deadline = Date.now() + timeoutMs;
    while (Atomics.load(this.state, GENERATION) === generation) {
      if (Atomics.load(this.state, BROKEN) === 1) throw new BrokenBarrierError("another party failed");
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        this.break();
        throw new BrokenBarrierError(`timed out after ${timeoutMs} ms`);
      }
      Atomics.wait(this.state, GENERATION, generation, remaining);
    }
    return false;
  }

  /** Releases every waiting party with an error; call it when a party cannot continue. */
  break(): void {
    Atomics.store(this.state, BROKEN, 1);
    Atomics.notify(this.state, GENERATION);
  }
}
```

Cada worker recorre los días con su parte de los almacenes. Las existencias viven en dos búferes compartidos: el paso de reequilibrio lee `current` (escrito por todos durante las ventas) y escribe `next` (solo sus propios almacenes), y los búferes se intercambian al final del día. Dos barreras por día mantienen separadas las fases.

```typescript
// simulation-worker.ts
import { parentPort, workerData } from "node:worker_threads";
import { SharedBarrier } from "./shared-barrier.js";

interface SimulationInput {
  barrierBuffer: SharedArrayBuffer;
  parties: number;
  stockA: SharedArrayBuffer;
  stockB: SharedArrayBuffer;
  neighbors: number[][]; // neighbors[i] lists warehouses adjacent to warehouse i
  owned: number[];       // warehouses this worker simulates
  days: number;
  transferRate: number;  // share of each stock difference moved per day
}

const input = workerData as SimulationInput;
const barrier = new SharedBarrier(input.barrierBuffer, input.parties);
let current = new Float64Array(input.stockA);
let next = new Float64Array(input.stockB);

const forecastDemand = (warehouse: number, day: number): number =>
  20 + ((warehouse * 7 + day * 13) % 11) + (day % 7 >= 5 ? 15 : 0); // weekend peak

try {
  for (let day = 0; day < input.days; day++) {
    for (const w of input.owned) current[w] = Math.max(0, current[w] - forecastDemand(w, day));

    barrier.arriveAndWait(); // every warehouse has sold before anyone reads a neighbor

    for (const w of input.owned) {
      let flow = 0;
      for (const n of input.neighbors[w]) flow += current[n] - current[w];
      next[w] = current[w] + input.transferRate * flow;
    }

    barrier.arriveAndWait(); // every next[w] is written before anyone reuses current
    [current, next] = [next, current];
  }
  parentPort?.postMessage({ ok: true });
} catch (error) {
  barrier.break(); // do not leave the other workers waiting forever
  throw error;
}
```

La segunda barrera es fácil de olvidar y es igual de necesaria que la primera. Sin ella, un worker rápido intercambiaría los búferes y empezaría el reequilibrio del día siguiente, escribiendo en el array que un worker lento todavía está leyendo.

El hilo principal asigna la memoria compartida, reparte los almacenes, arranca los workers y lee el resultado:

```typescript
// run-simulation.ts
import { Worker } from "node:worker_threads";
import { SharedBarrier } from "./shared-barrier.js";

const WAREHOUSES = 400;
const WORKERS = 4;
const DAYS = 90;
const perWorker = WAREHOUSES / WORKERS;

const stockA = new SharedArrayBuffer(WAREHOUSES * Float64Array.BYTES_PER_ELEMENT);
const stockB = new SharedArrayBuffer(WAREHOUSES * Float64Array.BYTES_PER_ELEMENT);
new Float64Array(stockA).fill(2_500); // opening stock per warehouse

// Regional hubs on a ring: each trades with the hub on either side.
const neighbors = Array.from({ length: WAREHOUSES }, (_, i) => [(i + WAREHOUSES - 1) % WAREHOUSES, (i + 1) % WAREHOUSES]);
const barrierBuffer = SharedBarrier.createBuffer();

const workers = Array.from({ length: WORKERS }, (_, w) =>
  new Worker(new URL("./simulation-worker.js", import.meta.url), {
    workerData: {
      barrierBuffer,
      parties: WORKERS,
      stockA,
      stockB,
      neighbors,
      owned: Array.from({ length: perWorker }, (_, k) => w * perWorker + k),
      days: DAYS,
      transferRate: 0.2,
    },
  }),
);

await Promise.all(
  workers.map((worker) => new Promise((resolve, reject) => {
    worker.once("message", resolve);
    worker.once("error", reject);
  })),
);

const finalStock = new Float64Array(DAYS % 2 === 0 ? stockA : stockB);
const shortages = finalStock.filter((units) => units < 100).length;
console.log(`warehouses below safety stock after ${DAYS} days: ${shortages}`);
```

La simulación ahora da la misma respuesta en cada ejecución, y los cuatro workers se mantienen vivos durante los 90 días. Las escrituras simples de `Float64Array` son seguras de leer después de la barrera porque las operaciones de `Atomics` son secuencialmente consistentes: todo lo que un worker escribió antes de su `Atomics.add` es visible para cada worker que observe la nueva generación.

## Cuándo usarlo

- Un algoritmo iterativo se ejecuta en fases al mismo paso, y cada fase lee los resultados que todos los workers produjeron en la anterior: simulaciones físicas y de negocio, cómputos de esténcil, resolvedores iterativos, algoritmos de grafos en superpasos.
- Los workers son caros de crear o tienen estado local valioso (cachés, particiones de datos), así que quieres conservarlos a lo largo de las fases.
- El número de participantes es fijo durante la ejecución.
- Necesitas un resultado determinista de código paralelo que de otro modo tendría carreras entre fases.
- Las pruebas de carga o de rendimiento requieren que muchos hilos o clientes empiecen una operación en el mismo momento.

## Cuándo no usarlo

- El cómputo tiene una sola fase. Usa la [Bifurcación-unión](../bifurcación-unión/) y une una vez al final.
- Los workers solo necesitan pasarse elementos entre sí. Una cola o un canal entre etapas ([Productor-consumidor](../productor-consumidor/)) permite que las etapas rápidas se adelanten en lugar de esperar.
- Las tareas son irregulares y se crean de forma dinámica. Las barreras hacen que todos esperen al más lento; el [Robo de trabajo](../robo-de-trabajo/) equilibra esas cargas en su lugar.
- Señales de una sola vez de «espera hasta que termine la inicialización». Un cerrojo de cuenta o un [Futuro y promesa](../futuro-y-promesa/) es la herramienta correcta.
- Los participantes están distribuidos entre máquinas con redes poco fiables. Una barrera distribuida necesita servicios de coordinación y gestión de fallos mucho más allá de este patrón.
- El conjunto de participantes cambia de una fase a otra. Usa una primitiva al estilo phaser con registro dinámico.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Modelo mental simple: las fases nunca se solapan | El worker más lento marca el paso de cada fase |
| Hace deterministas los algoritmos paralelos por fases | Una parte que falla o es lenta bloquea a todas las demás a menos que la barrera pueda romperse o agotar su tiempo de espera |
| Mantiene vivos a los workers y su estado a lo largo de las fases | Las esperas bloqueantes ocupan hilos, lo que es un problema en los bucles de eventos |
| Proporciona visibilidad de memoria entre fases | El coste de sincronización por fase limita lo finas que pueden ser las fases |
| Se combina con el doble búfer para una separación limpia de lectura y escritura | El número de partes es fijo en las barreras cíclicas |

La tensión central está entre la simplicidad y el tiempo ocioso. Una barrera facilita el razonamiento, ya que cada fase ve los resultados completos de la anterior, y paga eso con cada worker esperando al más lento. Mantén bajo ese coste equilibrando el trabajo por fase, haciendo las fases grandes en relación con el coste de la barrera y quitando las barreras que no se necesitan. Algunos algoritmos pueden reemplazar una barrera global con sincronización punto a punto entre vecinos, lo que permite que los workers lejanos se separen con seguridad.

## Notas de implementación

- **Cuenta generaciones, no solo llegadas.** Una barrera reutilizable debe distinguir las fases sucesivas; el contador de generaciones (o la inversión de sentido) es lo que evita que una parte rápida se cuele por la barrera de la siguiente fase.
- **Gestiona siempre los fallos.** Dales un tiempo de espera a las esperas y rompe la barrera cuando una parte falle, como hace el ejemplo. El `CyclicBarrier` de Java lanza `BrokenBarrierException` a cada hilo que espera por la misma razón.
- **Escala el algoritmo con el número de núcleos.** Un solo contador compartido se vuelve un punto caliente en máquinas grandes. Las barreras de árbol combinador y de diseminación, descritas por Mellor-Crummey y Scott, reparten el tráfico.
- **No bloquees un bucle de eventos.** En JavaScript, usa `Atomics.wait` solo en los workers. Para tareas asíncronas en un solo hilo, una barrera asíncrona construida con promesas (cada llegada espera una promesa compartida que resuelve la última llegada) da la misma semántica de fases sin bloquear.
- **Usa la última llegada.** El `true` que se devuelve (o una acción de barrera) es el lugar para el trabajo de una vez por fase, como una revisión de convergencia o el informe de progreso.
- **Prueba con tiempos sesgados.** Añade retrasos aleatorios a algunos workers en las pruebas; los errores de fase tienden a aparecer solo cuando un worker se adelanta mucho.

## Usos conocidos

- `CyclicBarrier` y `Phaser` de Java en `java.util.concurrent`.
- `System.Threading.Barrier` de .NET, que admite una acción posterior a la fase y recuentos de participantes dinámicos.
- `std::barrier` de C++20 (con una función de finalización) y el `std::latch` de una sola vez.
- `pthread_barrier_wait` de los hilos POSIX.
- `#pragma omp barrier` de OpenMP y la barrera implícita al final de un bucle paralelo.
- `MPI_Barrier` de MPI para programas de memoria distribuida.
- `__syncthreads()` de CUDA, que sincroniza todos los hilos de un bloque de hilos de GPU.
- Pregel de Google y los sistemas modelados a partir de él (Apache Giraph) ejecutan algoritmos de grafos en superpasos separados por barreras globales.

## Patrones relacionados

- [Bifurcación-unión](../bifurcación-unión/): su unión es una espera de una sola vez al final; una barrera es una espera recurrente entre fases entre workers de vida larga.
- [Robo de trabajo](../robo-de-trabajo/): equilibra el trabajo irregular de forma dinámica, la estrategia opuesta a hacer que todos esperen al más lento.
- [Pool de hilos](../pool-de-hilos/): aporta los workers; ten cuidado de no ejecutar las partes de una barrera en un pool más pequeño que el número de partes, o la barrera nunca se dispara.
- [Suspensión con guarda](../suspensión-con-guarda/): el patrón general de «esperar hasta que se cumpla una condición» que la barrera especializa.
- [Objeto monitor](../objeto-monitor/): una forma común de implementar una barrera con un candado y una variable de condición.
- [Concurrencia estructurada](../concurrencia-estructurada/): grupos de tareas con alcance que terminan con una unión, el primo de una sola vez de una barrera.
- [MapReduce](../mapreduce/): el shuffle entre map y reduce actúa como una barrera global a través de un clúster.

## Referencias y lecturas adicionales

- John M. Mellor-Crummey y Michael L. Scott, «Algorithms for Scalable Synchronization on Shared-Memory Multiprocessors», *ACM Transactions on Computer Systems*, 9(1), 1991. <https://doi.org/10.1145/103727.103729>
- Leslie G. Valiant, «A Bridging Model for Parallel Computation», *Communications of the ACM*, 33(8), 1990. <https://doi.org/10.1145/79173.79181>
- Maurice Herlihy, Nir Shavit, Victor Luchangco y Michael Spear, *The Art of Multiprocessor Programming*, 2.ª edición, Morgan Kaufmann, 2020.
- Allen B. Downey, *The Little Book of Semaphores*, Green Tea Press. <https://greenteapress.com/wp/semaphores/>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006.
- Oracle, documentación de la API de Java SE 21, «CyclicBarrier». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CyclicBarrier.html>
- Microsoft, «.NET API reference: Barrier class». <https://learn.microsoft.com/en-us/dotnet/api/system.threading.barrier>
- cppreference.com, «std::barrier». <https://en.cppreference.com/w/cpp/thread/barrier>
- Wikipedia, «Barrier (computer science)». <https://en.wikipedia.org/wiki/Barrier_(computer_science)>
