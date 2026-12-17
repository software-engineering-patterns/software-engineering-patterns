---
title: Robo de trabajo
slug: robo-de-trabajo
category: concurrency
kind: pattern
summary: Dale a cada worker su propia cola doble de tareas y deja que los workers inactivos roben del extremo lejano de la cola de un worker ocupado, para que la carga se equilibre sola sin una cola central compartida.
aliases:
  - Planificador con robo de trabajo
  - Robo de tareas
  - Work Stealing
  - Work-stealing scheduler
  - Task stealing
tags:
  - scheduling
  - load-balancing
  - parallelism
  - multicore
related:
  - bifurcación-unión
  - pool-de-hilos
  - productor-consumidor
  - consumidores-en-competencia
  - búfer-circular
  - concurrencia-estructurada
  - barrera
---
# Robo de trabajo

## Resumen

En un planificador con robo de trabajo, cada hilo worker es dueño de una cola de doble extremo (deque) de tareas. Un worker mete las tareas que crea en el fondo de su propia deque y también saca trabajo del fondo. Cuando su deque está vacía, se vuelve un ladrón: elige a otro worker al azar y le roba una tarea de la *parte superior* de su deque. Los workers ocupados rara vez tocan el estado compartido, los workers inactivos encuentran trabajo rápido y la carga se equilibra sola, que es por lo que casi todo entorno de ejecución de tareas moderno lo usa.

## También conocido como

Planificador con robo de trabajo (Work-stealing scheduler), robo de tareas (Task stealing). La política opuesta, donde los workers ocupados empujan las tareas sobrantes hacia los inactivos o hacia una cola central, se llama reparto de trabajo (work sharing).

## Intención

Mantener ocupado a cada worker con tareas creadas de forma dinámica y de tamaño desigual, con tan poca sincronización y tanta [localidad](https://en.wikipedia.org/wiki/Locality_of_reference) de caché como sea posible.

## Problema

Un equipo de búsqueda tiene que reindexar un catálogo de productos después de un cambio de esquema. El catálogo es un árbol de categorías: «Hogar» contiene «Cocina», que contiene «Electrodomésticos pequeños», que contiene «Teteras», y así sucesivamente, con productos en cada nivel. Algunas ramas son diminutas; «Electrónica» sola tiene el 40 % de los productos. Nadie conoce de antemano la forma del árbol; descubres los hijos solo al obtener la página de una categoría.

El primer intento le entrega una categoría de nivel superior a cada uno de ocho workers. Siete terminan en minutos, y el worker de «Electrónica» se ejecuta durante una hora. El segundo intento pone cada tarea en una sola cola compartida de la que extraen todos los workers. El equilibrio ahora es bueno, pero cada categoría obtenida mete docenas de tareas nuevas, y la cola compartida se vuelve el objeto más caliente del programa: en un entorno de ejecución multihilo cada inserción y extracción compite por el mismo candado o atómico, y la cola crece a lo ancho, reteniendo en memoria cientos de miles de tareas de productos pendientes a la vez.

El trabajo necesita equilibrio dinámico como el de la cola compartida, sin la cola compartida.

## Contexto y fuerzas

- **Las tareas crean tareas.** El trabajo recursivo y con forma de árbol ([Bifurcación-unión](../bifurcación-unión/), recorrido de grafos, analizadores, crawlers) genera su propio trabajo mientras se ejecuta.
- **Los costes de las tareas son impredecibles.** El particionamiento estático no puede saber cuál rama es la cara.
- **Las colas compartidas generan contención.** Una sola cola que cada worker toca en cada operación limita el escalamiento en muchos núcleos.
- **La localidad paga.** Una tarea creada por un worker normalmente trabaja sobre datos que ese worker acaba de tocar y todavía tiene en caché.
- **La memoria debería mantenerse acotada.** La expansión a lo ancho de un árbol grande puede retener mucho más trabajo pendiente que la expansión en profundidad.
- **Los workers inactivos son desperdicio.** Pero buscar trabajo también cuesta algo, así que la búsqueda debe ser barata y rara cuando todos están ocupados.

## Solución

Dale a cada worker una [cola de doble extremo](https://en.wikipedia.org/wiki/Double-ended_queue) con dos tipos de acceso:

- **El dueño trabaja en el fondo.** Mete las tareas recién creadas en el fondo y saca del fondo. Eso es último en entrar, primero en salir, así que el dueño avanza en profundidad, sobre las tareas más frescas y amigables con la caché, y mantiene corta su deque.
- **Los ladrones toman de la parte superior.** Cuando la deque propia de un worker está vacía, elige una víctima, normalmente al azar, y roba la tarea más antigua de la parte superior de la deque de la víctima. En las cargas de trabajo recursivas la tarea más antigua tiende a ser el subproblema restante más grande (un subárbol completo), así que un robo transfiere mucho trabajo y los ladrones vuelven rara vez.

Como el dueño y los ladrones trabajan en extremos opuestos, solo entran en conflicto cuando a la deque le queda un elemento. Las implementaciones concurrentes como la deque de Chase-Lev hacen casi gratuitas la inserción y la extracción del dueño, y usan una sola operación de [comparar e intercambiar](https://en.wikipedia.org/wiki/Compare-and-swap) para resolver la carrera por el último elemento.

Robert Blumofe y Charles Leiserson demostraron en 1999 que el robo de trabajo aleatorio ejecuta un cómputo multihilo completamente estricto con trabajo total *T₁* y longitud de camino crítico *T∞* en *P* procesadores en un tiempo esperado de *T₁/P + O(T∞)*, lo que es asintóticamente óptimo, y con un espacio de como máximo *P* veces el espacio secuencial. La idea se remonta al menos al trabajo de 1981 de F. Warren Burton y M. Ronan Sleep sobre programas funcionales, y el lenguaje Cilk la hizo práctica.

Los participantes son:

- **Worker**: un hilo (o, en el ejemplo, un bucle asíncrono) que ejecuta tareas.
- **Deque**: una por worker; el fondo para el dueño, la parte superior para los ladrones.
- **Tarea**: una unidad de trabajo que puede generar más tareas en la deque de su worker.
- **Selección de víctima**: normalmente aleatoria uniforme, a veces sesgada hacia los núcleos cercanos.
- **Detección de terminación y aparcamiento**: cómo duermen los workers inactivos cuando no hay nada que robar, y cómo sabe el planificador que todo el trabajo terminó.

## Estructura

```mermaid
flowchart LR
    subgraph W1[Worker 1: busy]
        D1["deque: top [crawl Electronics/TV] ... [reindex P-17] bottom"]
    end
    subgraph W2[Worker 2: busy]
        D2["deque: top [crawl Garden] ... bottom"]
    end
    subgraph W3[Worker 3: idle]
        D3["deque: empty"]
    end
    W1 -- "push/pop bottom (LIFO)" --> D1
    W2 -- "push/pop bottom (LIFO)" --> D2
    W3 -. "steal top (oldest, biggest)" .-> D1
```

Los workers 1 y 2 están ocupados, cada uno avanzando en profundidad en el fondo de su propia deque sin tocar la de nadie más. El worker 3 se quedó sin trabajo, elige al worker 1 al azar y roba la tarea de la parte superior de la deque del worker 1, que es toda una subcategoría sin explorar. El worker 3 entonces expande ese subárbol en su propia deque y se mantiene ocupado mucho tiempo sin volver a robar.

## Ejemplo

Este planificador aplica la política a un rastreo asíncrono. En un solo hilo de JavaScript los «workers» son bucles asíncronos concurrentes, así que el ejemplo acota la E/S en curso al número de workers y muestra la disciplina de planificación (LIFO en la deque propia, robar la más antigua en FIFO, dormir y despertar, terminación) exactamente como la usa un entorno de ejecución multihilo. En un entorno de ejecución multihilo la deque necesitaría el algoritmo de Chase-Lev sin candados; aquí el bucle de eventos hace atómica cada operación.

```typescript
export class WorkDeque<T> {
  private items: (T | undefined)[] = new Array(16);
  private top = 0;    // next index a thief takes
  private bottom = 0; // next free index for the owner

  get size(): number {
    return this.bottom - this.top;
  }

  pushBottom(item: T): void {
    if (this.size === this.items.length) this.grow();
    this.items[this.bottom % this.items.length] = item;
    this.bottom++;
  }

  popBottom(): T | undefined {
    if (this.size === 0) return undefined;
    this.bottom--;
    return this.take(this.bottom);
  }

  stealTop(): T | undefined {
    if (this.size === 0) return undefined;
    const item = this.take(this.top);
    this.top++;
    return item;
  }

  private take(index: number): T | undefined {
    const slot = index % this.items.length;
    const item = this.items[slot];
    this.items[slot] = undefined; // let the garbage collector reclaim finished tasks
    return item;
  }

  private grow(): void {
    const next = new Array<T | undefined>(this.items.length * 2);
    for (let i = this.top; i < this.bottom; i++) next[i % next.length] = this.items[i % this.items.length];
    this.items = next;
  }
}

export type Job = (spawn: (child: Job) => void) => Promise<void>;
export interface WorkerStats { executed: number; stolen: number }

export class WorkStealingScheduler {
  private readonly deques: WorkDeque<Job>[];
  private readonly stats: WorkerStats[];
  private readonly sleepers: Array<() => void> = [];
  private readonly errors: unknown[] = [];
  private outstanding = 0; // queued plus running

  constructor(private readonly workers: number, private readonly random: () => number = Math.random) {
    this.deques = Array.from({ length: workers }, () => new WorkDeque<Job>());
    this.stats = Array.from({ length: workers }, () => ({ executed: 0, stolen: 0 }));
  }

  async run(roots: readonly Job[]): Promise<WorkerStats[]> {
    roots.forEach((job, i) => this.submit(i % this.workers, job));
    await Promise.all(this.deques.map((_, id) => this.workerLoop(id)));
    if (this.errors.length > 0) throw new AggregateError(this.errors, `${this.errors.length} jobs failed`);
    return this.stats;
  }

  private submit(workerId: number, job: Job): void {
    this.outstanding++;
    this.deques[workerId].pushBottom(job);
    this.sleepers.shift()?.(); // wake one idle worker so it can steal
  }

  private async workerLoop(id: number): Promise<void> {
    for (;;) {
      const job = this.deques[id].popBottom() ?? this.steal(id);
      if (job) {
        try {
          await job((child) => this.submit(id, child)); // children go to this worker's own deque
        } catch (error) {
          this.errors.push(error);
        } finally {
          this.stats[id].executed++;
          if (--this.outstanding === 0) for (const wake of this.sleepers.splice(0)) wake();
        }
        continue;
      }
      if (this.outstanding === 0) return; // nothing queued or running anywhere: done
      await new Promise<void>((resolve) => this.sleepers.push(resolve));
    }
  }

  private steal(thief: number): Job | undefined {
    const start = Math.floor(this.random() * this.workers);
    for (let k = 0; k < this.workers; k++) {
      const victim = (start + k) % this.workers;
      if (victim === thief) continue;
      const job = this.deques[victim].stealTop();
      if (job) {
        this.stats[thief].stolen++;
        return job;
      }
    }
    return undefined;
  }
}
```

El rastreo en sí es un trabajo recursivo. Cada página de categoría genera un trabajo por subcategoría y un trabajo por producto, y el planificador se encarga de quién ejecuta qué.

```typescript
interface CategoryPage { id: string; childCategoryIds: string[]; productIds: string[] }

declare function fetchCategory(id: string): Promise<CategoryPage>;
declare function reindexProduct(productId: string): Promise<void>;

let reindexed = 0;

const crawl = (categoryId: string): Job => async (spawn) => {
  const page = await fetchCategory(categoryId);
  for (const childId of page.childCategoryIds) spawn(crawl(childId));
  for (const productId of page.productIds) {
    spawn(async () => {
      await reindexProduct(productId);
      reindexed++;
    });
  }
};

const scheduler = new WorkStealingScheduler(8);
const stats = await scheduler.run(["electronics", "home", "garden", "toys"].map(crawl));

console.log(`reindexed ${reindexed} products`);
console.table(stats); // a high "stolen" count on one worker shows it helped with Electronics
```

Cuatro raíces para ocho workers dejarían inactivos a la mitad de los workers con una asignación estática. Aquí los workers inactivos roban de inmediato los trabajos más antiguos de los ocupados, que son rastreos de subcategorías, así que en unas cuantas obtenciones los ocho están ocupados y siguen así hasta el último producto. Cada worker sigue avanzando en profundidad en su propia deque, lo que mantiene pequeño el número de trabajos de productos pendientes.

## Cuándo usarlo

- Las tareas generan subtareas de forma dinámica: divide y vencerás recursivo, recorrido de árboles y grafos, crawlers, compiladores, sistemas de compilación.
- Los costes de las tareas varían mucho y no pueden predecirse, así que el particionamiento estático deja workers inactivos.
- Muchos núcleos competirían por una sola cola compartida.
- Estás construyendo o eligiendo un entorno de ejecución de tareas de propósito general que debe rendir bien sin ajuste por carga de trabajo.

## Cuándo no usarlo

- Las tareas son uniformes y se conocen de antemano. Una división estática o un bucle paralelo simple es más barato y más fácil de razonar.
- Las tareas llegan desde fuera (solicitudes HTTP, mensajes de cola) en lugar de generarse por las tareas en ejecución. Una cola compartida con [Consumidores en competencia](../consumidores-en-competencia/) o un [Pool de hilos](../pool-de-hilos/) es más simple, y la contención rara vez es el cuello de botella a las tasas de solicitudes.
- Las tareas deben ejecutarse en un orden global estricto o por prioridad. El robo reordena la ejecución; usa una cola de prioridad o una sola cola ordenada.
- Las tareas están atadas a recursos (una GPU, un socket específico, un toolkit de interfaz con afinidad de hilo) y no pueden ejecutarse en cualquier worker.
- Tienes un puñado de workers y tareas gruesas. La maquinaria cuesta más que el desequilibrio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Equilibrio de carga automático para trabajo irregular y dinámico | Las deques concurrentes son sutiles; las versiones correctas sin candados necesitan un orden de memoria cuidadoso |
| Los dueños rara vez se sincronizan; la contención aparece solo cuando alguien está inactivo | El orden de ejecución no es determinista, lo que complica la depuración |
| La ejecución local LIFO mantiene calientes las cachés y acotada la memoria | Las tareas robadas pierden localidad y pueden tocar memoria remota |
| Demostrablemente eficiente para cómputos de bifurcación-unión | Los workers inactivos que giran en intentos de robo desperdician CPU a menos que se estacionen |
| No hay cuello de botella central a medida que crece el número de núcleos | No hay prioridad global ni justicia entre las tareas |

La tensión central está entre la localidad y el equilibrio. Ejecutar tus propias tareas en profundidad es lo más eficiente que puede hacer un worker, y el robo rompe esa localidad a propósito para corregir el desequilibrio. El robo de trabajo resuelve la tensión haciendo que el robo sea raro y grande: los ladrones toman la tarea más antigua y más grande, así que cada robo compra un tramo largo de trabajo local. Cuando el robo se vuelve frecuente, normalmente significa que las tareas son demasiado pequeñas o que la carga de trabajo es demasiado plana para beneficiarse de él.

## Notas de implementación

- **Usa una deque probada.** La deque circular de Chase-Lev es el diseño estándar sin candados; las implementaciones correctas para modelos de memoria débiles son sutiles, así que prefiere una biblioteca o un entorno de ejecución en lugar de escribir la tuya.
- **Estaciona a los workers inactivos.** Girar en robos fallidos quema CPU. Los planificadores reales intentan unas cuantas rondas de robo, luego duermen, y se les despierta cuando aparece trabajo nuevo, muy parecido a `sleepers` en el ejemplo.
- **Detecta la terminación correctamente.** Cuenta las tareas encoladas más las que se están ejecutando, como hace `outstanding`, o usa un contador de fases. Revisar solo que todas las deques estén vacías pasa por alto las tareas que se están ejecutando y están por generar hijos.
- **Roba la mitad, a veces.** Algunos entornos de ejecución roban la mitad de la deque de una víctima de una vez para reducir el número de robos en las cargas de trabajo planas.
- **Cuidado con la unión.** En los entornos de ejecución de bifurcación-unión, un worker que espera a un hijo debería ejecutar otras tareas (propias o robadas) mientras espera, en lugar de bloquear el hilo.
- **Mide los robos.** Los contadores por worker de tareas ejecutadas y robadas, como `WorkerStats` aquí, muestran rápido si el trabajo es de grano demasiado fino o está mal distribuido.

## Usos conocidos

- Cilk y OpenCilk, los lenguajes de investigación donde se desarrolló y analizó el robo de trabajo.
- `ForkJoinPool` de Java, que también sirve como el ejecutor por defecto de los streams paralelos y de los métodos asíncronos de `CompletableFuture`.
- El pool de hilos de .NET, que le da a cada hilo worker una cola local y permite que los hilos inactivos roben de los demás.
- El planificador del entorno de ejecución de Go, donde cada procesador lógico tiene una cola de ejecución local de goroutines y los procesadores inactivos roban de los demás.
- Tokio, el entorno de ejecución asíncrono de Rust, cuyo planificador multihilo usa colas por worker con robo.
- Rayon para Rust e Intel oneTBB para C++.

## Patrones relacionados

- [Bifurcación-unión](../bifurcación-unión/): la estructura de programa que el robo de trabajo planifica mejor; la bifurcación-unión es *qué* ejecutar en paralelo, el robo de trabajo es *dónde* y *cuándo*.
- [Pool de hilos](../pool-de-hilos/): un conjunto de workers reutilizables; un pool con una sola cola compartida es la alternativa de reparto de trabajo.
- [Productor-consumidor](../productor-consumidor/): un búfer compartido entre productores y consumidores, que es exactamente la cola central que el robo de trabajo evita.
- [Consumidores en competencia](../consumidores-en-competencia/): equilibrio de carga entre procesos o máquinas mediante una cola de mensajes compartida.
- [Búfer circular](../búfer-circular/): el array circular detrás de las deques de Chase-Lev y de la `WorkDeque` del ejemplo.
- [Concurrencia estructurada](../concurrencia-estructurada/): alcances que son dueños de las tareas generadas, que los entornos de ejecución con robo de trabajo a menudo ejecutan.
- [Barrera](../barrera/): una alternativa basada en fases donde los workers se esperan entre sí en lugar de compartir trabajo.

## Referencias y lecturas adicionales

- Robert D. Blumofe y Charles E. Leiserson, «Scheduling Multithreaded Computations by Work Stealing», *Journal of the ACM*, 46(5), 1999. <https://doi.org/10.1145/324133.324234>
- Matteo Frigo, Charles E. Leiserson y Keith H. Randall, «The Implementation of the Cilk-5 Multithreaded Language», Proceedings of the ACM SIGPLAN Conference on Programming Language Design and Implementation (PLDI), 1998. <https://doi.org/10.1145/277650.277725>
- David Chase y Yossi Lev, «Dynamic Circular Work-Stealing Deque», Proceedings of the ACM Symposium on Parallelism in Algorithms and Architectures (SPAA), 2005. <https://doi.org/10.1145/1073970.1073974>
- Nimar S. Arora, Robert D. Blumofe y C. Greg Plaxton, «Thread Scheduling for Multiprogrammed Multiprocessors», Proceedings of the ACM Symposium on Parallel Algorithms and Architectures (SPAA), 1998.
- F. Warren Burton y M. Ronan Sleep, «Executing Functional Programs on a Virtual Tree of Processors», Proceedings of the Conference on Functional Programming Languages and Computer Architecture, 1981.
- Maurice Herlihy, Nir Shavit, Victor Luchangco y Michael Spear, *The Art of Multiprocessor Programming*, 2.ª edición, Morgan Kaufmann, 2020.
- Carl Lerche, «Making the Tokio scheduler 10x faster», blog de Tokio, 2019. <https://tokio.rs/blog/2019-10-scheduler>
- Oracle, documentación de la API de Java SE 21, «ForkJoinPool». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ForkJoinPool.html>
- Wikipedia, «Work stealing». <https://en.wikipedia.org/wiki/Work_stealing>
