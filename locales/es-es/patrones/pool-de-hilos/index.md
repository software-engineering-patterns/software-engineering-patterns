---
title: Pool de hilos
slug: pool-de-hilos
category: concurrency
kind: pattern
summary: Mantén un conjunto fijo de hilos worker de vida larga que toman tareas de una cola compartida, para que el trabajo se ejecute de forma concurrente sin pagar por crear un hilo por tarea ni dejar que el número de hilos crezca sin límite.
aliases:
  - Pool de workers
  - Hilo worker
  - Workers replicados
  - Ejecutor
  - Thread Pool
  - Worker Pool
  - Worker Thread
  - Replicated Workers
  - Executor
tags:
  - concurrency
  - scheduling
  - resource-management
  - throughput
related:
  - productor-consumidor
  - pool-de-objetos
  - mamparo
  - bifurcación-unión
  - robo-de-trabajo
  - líder-seguidores
  - mitad-síncrono-mitad-asíncrono
  - objeto-activo
---
# Pool de hilos

## Resumen

Un pool de hilos es un conjunto pequeño, fijo (o acotado) de hilos worker más una cola de tareas. El código que tiene trabajo que hacer envía una tarea y recibe un descriptor de su resultado; el worker que esté libre toma la siguiente tarea de la cola y la ejecuta. Los hilos se crean una vez y se reutilizan, el número que se ejecuta a la vez tiene un tope y la cola absorbe las ráfagas. Así es como casi todo servidor, entorno de ejecución y sistema por lotes ejecuta trabajo concurrente.

## También conocido como

Pool de workers (Worker Pool), hilo worker (Worker Thread), workers replicados (Replicated Workers), ejecutor (Executor, el nombre en Java de la abstracción que envía tareas a un pool). Consulta el artículo de Wikipedia sobre el [pool de hilos](https://en.wikipedia.org/wiki/Thread_pool).

## Intención

Desacoplar el envío de una tarea del hilo que la ejecuta, reutilizar los hilos en muchas tareas para evitar los costes de creación y acotar el número de tareas que se ejecutan de forma concurrente para que el sistema se degrade de forma predecible bajo carga.

## Problema

A fin de mes, un servicio de facturación genera facturas en PDF para 20 000 clientes, y los clientes también pueden descargar cualquier factura cuando quieran. Renderizar un PDF (acomodar tablas, incrustar fuentes, comprimir imágenes) tarda unos 150 milisegundos de tiempo de CPU puro.

El servicio se ejecuta en Node.js. En la primera versión, el renderizado ocurre en el hilo principal. Durante la corrida de fin de mes, cada otra solicitud (inicios de sesión, el extremo de descarga, las revisiones de salud) espera detrás de la factura que se esté renderizando. El [Bucle de eventos](../bucle-de-eventos/) está bloqueado, la latencia salta de 20 milisegundos a varios segundos, y el orquestador reinicia la instancia «no saludable» a la mitad del lote.

La segunda versión arranca un hilo worker nuevo por cada factura. Cada hilo cuesta una instancia nueva del motor de JavaScript, varios megabytes de memoria y decenas de milisegundos para arrancar. Arrancar 20 000 de ellos a la vez agota la memoria mucho antes de que la CPU esté ocupado. Incluso unos cuantos cientos a la vez dejan a la máquina cambiando de contexto entre hilos en lugar de renderizar.

Quieres el trabajo pesado de CPU fuera del hilo principal, ejecutándose en tantos núcleos como tengas, con un tope firme sobre cuántos hilos existen y una respuesta definida para lo que pasa cuando el trabajo llega más rápido de lo que los núcleos pueden procesar.

## Contexto y fuerzas

- **Los hilos son caros de crear** y consumen memoria para sus pilas (o, en JavaScript, para toda una instancia aislada del motor).
- **Más hilos que núcleos no significa más rendimiento** para el trabajo limitado por CPU; pasado cierto punto significa más cambios de contexto y fallos de caché.
- **El trabajo limitado por E/S necesita más hilos que núcleos**, porque los hilos pasan gran parte de su tiempo esperando.
- **La carga llega en ráfagas.** Una cola absorbe una ráfaga; una cola sin límite convierte una ráfaga larga en una caída por falta de memoria o en una latencia sin límite.
- **Quienes llaman quieren resultados**, no solo disparar y olvidar, y los fallos deben llegarle a quien llama.
- **Las tareas fallan.** Un worker caído no debe tumbar el pool ni perder la pista de la tarea que estaba ejecutando.

## Solución

Crea los workers de antemano y aliméntalos desde una cola:

1. **Enviar**: quien llama le entrega una tarea al pool y recibe un [Futuro y promesa](../futuro-y-promesa/) para su resultado.
2. **Encolar**: si todos los workers están ocupados, la tarea espera en una cola acotada. Cuando la cola está llena, una **política de rechazo** decide qué pasa: rechazar con un error, ejecutar la tarea en el hilo de quien llama, descartar la más antigua o bloquear a quien llama.
3. **Ejecutar**: un worker inactivo toma la siguiente tarea, la ejecuta y completa el futuro de quien llamó con el resultado o el error.
4. **Reutilizar**: el worker vuelve a tomar tareas. Si se cae, el pool lo reemplaza.
5. **Apagar**: deja de aceptar tareas, deja que las tareas encoladas y en ejecución terminen (o cancélalas), y luego detén a los workers.

Los participantes son:

- **Cliente**: envía tareas y espera los resultados.
- **Tarea**: una unidad de trabajo autocontenida con su entrada.
- **Cola de tareas**: un búfer acotado de [Productor-consumidor](../productor-consumidor/) entre los clientes y los workers.
- **Workers**: hilos de vida larga que repiten en bucle «toma una tarea, ejecútala».
- **Gestor del pool**: crea y reemplaza a los workers, aplica la política de rechazo y gestiona el apagado.

Dimensiona el pool según el trabajo. Para las tareas limitadas por CPU, empieza con un worker por núcleo (menos uno si el hilo principal también necesita un núcleo). Para el trabajo mixto, *Java Concurrency in Practice* da una regla práctica muy conocida: hilos = núcleos × utilización objetivo de CPU × (1 + tiempo de espera / tiempo de cómputo). Luego mide.

## Estructura

```mermaid
flowchart LR
    C1[Download endpoint] -->|submit| Q[(Bounded task queue)]
    C2[Month-end batch] -->|submit| Q
    Q -->|full| X[Rejection policy: 503 or wait]
    Q --> W1[Worker 1]
    Q --> W2[Worker 2]
    Q --> W3[Worker 3]
    W1 -->|result or error| F[Caller's promise]
    W2 --> F
    W3 --> F
```

Los clientes nunca hablan directamente con los workers. Envían a la cola y reciben una promesa. Cada worker toma una tarea a la vez y completa la promesa correspondiente. Cuando la cola está llena, la política de rechazo le responde al cliente de inmediato, así que la sobrecarga se vuelve un «ahora no» rápido y explícito en lugar de un crecimiento de memoria sin límite. El número de workers, no el número de solicitudes, decide cuánto CPU puede consumir el trabajo.

## Ejemplo

Node.js ejecuta JavaScript en un solo hilo, pero `worker_threads` te da hilos paralelos reales. Este pool mantiene un conjunto fijo de ellos, encola las tareas hasta un límite, rechaza más allá de él, reemplaza a los workers caídos y se apaga de forma ordenada.

```typescript
// worker-pool.ts
import { Worker } from "node:worker_threads";

export class PoolSaturatedError extends Error {
  constructor(public readonly queued: number) {
    super(`worker pool saturated: ${queued} tasks queued`);
    this.name = "PoolSaturatedError";
  }
}

type Reply<O> = { ok: true; value: O } | { ok: false; error: string };
interface Task<I, O> { input: I; resolve: (value: O) => void; reject: (error: Error) => void }

export class WorkerPool<I, O> {
  private readonly idle: Worker[] = [];
  private readonly running = new Map<Worker, Task<I, O>>();
  private readonly queue: Task<I, O>[] = [];
  private accepting = true;
  private onDrained: (() => void) | undefined;

  constructor(
    private readonly script: URL,
    private readonly options: { size: number; maxQueue: number },
  ) {
    for (let i = 0; i < options.size; i++) this.idle.push(this.spawn());
  }

  run(input: I): Promise<O> {
    if (!this.accepting) return Promise.reject(new Error("worker pool is shutting down"));
    if (this.queue.length >= this.options.maxQueue) {
      return Promise.reject(new PoolSaturatedError(this.queue.length)); // rejection policy
    }
    return new Promise<O>((resolve, reject) => {
      this.queue.push({ input, resolve, reject });
      this.dispatch();
    });
  }

  get stats() {
    return { idle: this.idle.length, busy: this.running.size, queued: this.queue.length };
  }

  async shutdown(): Promise<void> {
    this.accepting = false;
    if (this.queue.length > 0 || this.running.size > 0) {
      await new Promise<void>((resolve) => (this.onDrained = resolve));
    }
    await Promise.all(this.idle.splice(0).map((worker) => worker.terminate()));
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop()!;
      const task = this.queue.shift()!;
      this.running.set(worker, task);
      worker.postMessage(task.input);
    }
    if (this.queue.length === 0 && this.running.size === 0) this.onDrained?.();
  }

  private spawn(): Worker {
    const worker = new Worker(this.script);
    worker.on("message", (reply: Reply<O>) => {
      const task = this.running.get(worker);
      this.running.delete(worker);
      if (reply.ok) task?.resolve(reply.value);
      else task?.reject(new Error(reply.error));
      this.idle.push(worker);
      this.dispatch();
    });
    worker.on("error", (error: Error) => {
      this.running.get(worker)?.reject(error); // uncaught error: worker is about to exit
      this.running.delete(worker);
    });
    worker.on("exit", () => {
      const task = this.running.get(worker);
      this.running.delete(worker);
      task?.reject(new Error("worker exited while running a task"));
      const index = this.idle.indexOf(worker);
      if (index >= 0) this.idle.splice(index, 1);
      if (this.accepting || this.queue.length > 0) this.idle.push(this.spawn()); // replace it
      this.dispatch();
    });
    return worker;
  }
}
```

El script del worker se ejecuta dentro de cada hilo. Atrapa él mismo los errores de las tareas y los devuelve como datos, así que un fallo ordinario de renderizado no cuesta un hilo.

```typescript
// invoice-worker.ts
import { parentPort } from "node:worker_threads";
import { renderInvoicePdf, type InvoiceData } from "./invoice-renderer.js";

parentPort?.on("message", async (invoice: InvoiceData) => {
  try {
    const pdf = await renderInvoicePdf(invoice); // CPU-heavy, runs off the main thread
    parentPort?.postMessage({ ok: true, value: pdf });
  } catch (error) {
    parentPort?.postMessage({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});
```

La aplicación comparte un pool entre el extremo de descarga y el lote de fin de mes. El extremo convierte la saturación en un `503 Service Unavailable` con un encabezado `Retry-After`; el lote limita sus propios envíos para nunca disparar la política de rechazo.

```typescript
// invoices.ts
import { availableParallelism } from "node:os";
import { WorkerPool, PoolSaturatedError } from "./worker-pool.js";
import type { InvoiceData } from "./invoice-renderer.js";

const pdfPool = new WorkerPool<InvoiceData, Uint8Array>(
  new URL("./invoice-worker.js", import.meta.url),
  { size: Math.max(1, availableParallelism() - 1), maxQueue: 200 },
);

export async function handleInvoiceDownload(invoiceId: string) {
  const invoice = await loadInvoice(invoiceId);
  try {
    const pdf = await pdfPool.run(invoice);
    return { status: 200, headers: { "content-type": "application/pdf" }, body: pdf };
  } catch (error) {
    if (error instanceof PoolSaturatedError) {
      return { status: 503, headers: { "retry-after": "5" }, body: "Busy generating invoices, try again shortly." };
    }
    throw error;
  }
}

export async function runMonthEndBilling(customerIds: string[]): Promise<string[]> {
  const failed: string[] = [];
  const inFlight = new Set<Promise<void>>();
  for (const customerId of customerIds) {
    const job: Promise<void> = (async () => {
      const invoice = await createInvoice(customerId);
      const pdf = await pdfPool.run(invoice);
      await storeAndEmail(invoice, pdf);
    })()
      .catch(() => void failed.push(customerId)) // retried in the next run
      .finally(() => inFlight.delete(job));
    inFlight.add(job);
    if (inFlight.size >= 50) await Promise.race(inFlight); // leave queue room for downloads
  }
  await Promise.all(inFlight);
  return failed;
}

process.once("SIGTERM", () => void pdfPool.shutdown());

declare function loadInvoice(id: string): Promise<InvoiceData>;
declare function createInvoice(customerId: string): Promise<InvoiceData>;
declare function storeAndEmail(invoice: InvoiceData, pdf: Uint8Array): Promise<void>;
```

El hilo principal ahora solo coordina. En una máquina de ocho núcleos, siete workers renderizan en paralelo, la latencia de inicio de sesión y de las revisiones de salud se mantiene plana durante la corrida, y la memoria está acotada por siete instancias del motor más un máximo de 200 facturas encoladas.

## Cuándo usarlo

- Tienes muchas tareas independientes, de cortas a medianas, y crear un hilo por tarea es demasiado lento o usa demasiada memoria.
- El trabajo pesado de CPU de otro modo bloquearía un bucle de eventos o un hilo de solicitudes.
- Necesitas un tope duro sobre la concurrencia para proteger la CPU, la memoria o un recurso posterior.
- Un servidor acepta solicitudes más rápido de lo que puede procesarlas y necesita un comportamiento definido ante la sobrecarga.
- Quieres un solo lugar para observar y ajustar la concurrencia: profundidad de la cola, workers ocupados, recuentos de rechazos.

## Cuándo no usarlo

- El trabajo está limitado por E/S y tu entorno de ejecución ya es asíncrono. En Node.js, las llamadas de red y de base de datos no necesitan hilos worker; el bucle de eventos gestiona miles de ellas.
- Las tareas son de vida larga (horas, o en la práctica para siempre, como un listener de conexiones). Dales hilos dedicados en lugar de ocupar permanentemente a los workers del pool.
- Las tareas se bloquean esperando otras tareas del mismo pool. Con un pool acotado, esto produce un interbloqueo por inanición de hilos; usa pools separados o la [Bifurcación-unión](../bifurcación-unión/), cuyo planificador de [Robo de trabajo](../robo-de-trabajo/) está diseñado para las subtareas recursivas.
- Quieres reutilizar objetos caros (conexiones, analizadores) en lugar de ejecutar tareas. Eso es un [Pool de objetos](../pool-de-objetos/); un pool de hilos ejecuta trabajo, un pool de objetos presta recursos.
- Las tareas necesitan garantías de orden entre los envíos. Varios workers terminan en cualquier orden; usa un ejecutor de un solo worker o una [Cola de actualización singular](../cola-de-actualización-singular/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reutiliza los hilos, lo que elimina el coste de creación por tarea | El tamaño del pool y el de la cola necesitan ajuste, y los valores correctos cambian con la carga de trabajo |
| Pone un tope a la concurrencia, lo que da un uso de recursos predecible | Las tareas que se bloquean entre sí pueden interbloquear un pool acotado |
| La cola absorbe las ráfagas; el rechazo hace explícita la sobrecarga | Las tareas encoladas añaden latencia que quienes llaman no ven hasta que es grande |
| Separa el envío de tareas de la política de ejecución | El estado local del hilo se fuga entre las tareas que comparten un worker |
| Lugar central para métricas, nombres y gestión de errores | Un pool compartido permite que una carga de trabajo ruidosa mate de inanición a otra |

La tensión central está entre el rendimiento y el aislamiento. Un solo pool grande y compartido usa el hardware de forma eficiente, pero una carga de trabajo lenta o desbordada puede ocupar a cada worker y matar de inanición a todo lo demás. Pools separados por carga de trabajo (el patrón [Mamparo](../mamparo/)) contienen el daño a costa de capacidad ociosa en cada uno. La cola tiene su propia versión de la tensión: una cola larga evita rechazar trabajo pero convierte la sobrecarga en latencia, a menudo peor que un rechazo honesto. Mantén las colas lo bastante cortas para que una tarea encolada todavía termine dentro de la paciencia de quien llama.

## Notas de implementación

- **Acota la cola y elige una política de rechazo.** `Executors.newFixedThreadPool` de Java usa una cola sin límite; bajo una sobrecarga sostenida crece hasta que se acaba la memoria. Construye un `ThreadPoolExecutor` con una cola acotada y un `RejectedExecutionHandler` explícito.
- **Dimensiona a partir de mediciones.** Limitado por CPU: alrededor de un worker por núcleo. Limitado por E/S en un entorno de ejecución bloqueante: usa la fórmula de núcleos, utilización y espera, y verifícala con pruebas de carga. La [ley de Little](https://en.wikipedia.org/wiki/Little%27s_law) relaciona la longitud de la cola, el rendimiento y la latencia.
- **Aísla las cargas de trabajo.** Dale pools separados al trabajo crítico y al trabajo masivo, o una cola de prioridad, para que un proceso por lotes no pueda matar de inanición a las solicitudes interactivas. El lote del ejemplo limita su propio recuento en curso por la misma razón.
- **Gestiona la muerte de los workers.** Reemplaza a los workers caídos y haz fallar la tarea que estaban ejecutando, como hace el manejador de `exit` del ejemplo.
- **Evita las esperas anidadas.** Una tarea que envía una subtarea al mismo pool y la espera puede interbloquearse cuando todos los workers lo hacen a la vez.
- **Limpia el estado local del hilo.** Cualquier cosa que una tarea guarde en el almacenamiento local del hilo sobrevive en la siguiente tarea de ese worker.
- **Transfiere, no copies, los búferes grandes** entre hilos en Node.js pasando una lista de transferencia a `postMessage`, cuando el búfer no está compartido con nada más.
- **Apaga de forma ordenada** ante las señales de terminación: deja de aceptar, vacía y luego termina.
- **Nombra los hilos y exporta métricas**: tamaño del pool, recuento de ocupados, profundidad de la cola, rechazos y latencia de las tareas dividida en tiempo de espera y de ejecución.

## Usos conocidos

- `ExecutorService` y `ThreadPoolExecutor` de Java, y el `ForkJoinPool` detrás de los streams paralelos.
- El pool de hilos gestionado de .NET, que usan `Task.Run` y gran parte de la infraestructura asíncrona.
- libuv, la biblioteca debajo de Node.js, ejecuta las operaciones del sistema de archivos, las consultas DNS y parte de la criptografía en un pool de hilos cuyo tamaño es 4 por defecto y puede cambiarse con `UV_THREADPOOL_SIZE`.
- `concurrent.futures.ThreadPoolExecutor` y `ProcessPoolExecutor` de Python.
- Los contenedores de servlets como Apache Tomcat ejecutan cada solicitud en un worker de un pool acotado configurado por `maxThreads`.
- Piscina, una biblioteca de pool de hilos worker muy usada para Node.js.

## Patrones relacionados

- [Productor-consumidor](../productor-consumidor/): la cola de tareas en el corazón de cada pool de hilos.
- [Pool de objetos](../pool-de-objetos/): agrupa objetos reutilizables que quienes llaman toman prestados; un pool de hilos ejecuta tareas por ti.
- [Mamparo](../mamparo/): pools separados por dependencia o carga de trabajo para contener los fallos y la sobrecarga.
- [Bifurcación-unión](../bifurcación-unión/): divide una tarea grande en subtareas sobre un pool diseñado para la recursión.
- [Robo de trabajo](../robo-de-trabajo/): una estrategia de planificación donde los workers inactivos toman tareas de las colas de los workers ocupados.
- [Líder/seguidores](../líder-seguidores/): una variante del pool donde los hilos se turnan para esperar eventos, evitando una cola de entrega.
- [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/): una arquitectura donde una capa asíncrona encola trabajo para un pool síncrono.
- [Objeto activo](../objeto-activo/): encola llamadas a métodos para ejecutarlas en su propio hilo o pool y devuelve futuros.

## Referencias y lecturas adicionales

- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, capítulo 6, «Task Execution», y capítulo 8, «Applying Thread Pools». <https://jcip.net/>
- Douglas Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Cubre Leader/Followers y Half-Sync/Half-Async, las arquitecturas de servidor basadas en pools.
- Oracle, «ThreadPoolExecutor», documentación de la API de Java SE 21. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html>
- Microsoft, «The managed thread pool», documentación de .NET. <https://learn.microsoft.com/en-us/dotnet/standard/threading/the-managed-thread-pool>
- Documentación de Node.js, «Worker threads». <https://nodejs.org/api/worker_threads.html>
- Documentación de libuv, «Thread pool work scheduling». <https://docs.libuv.org/en/v1.x/threadpool.html>
- Documentación de Python, «concurrent.futures: Launching parallel tasks». <https://docs.python.org/3/library/concurrent.futures.html>
- Wikipedia, «Thread pool». <https://en.wikipedia.org/wiki/Thread_pool>
