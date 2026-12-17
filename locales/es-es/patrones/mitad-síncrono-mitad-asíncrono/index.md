---
title: Mitad síncrono, mitad asíncrono
slug: mitad-síncrono-mitad-asíncrono
category: concurrency
kind: pattern
summary: Divide un sistema concurrente en una capa asíncrona que gestiona los eventos de E/S de forma eficiente y una capa síncrona donde código bloqueante simple hace el trabajo real, unidas por una cola.
aliases:
  - Half-Sync/Half-Async
tags:
  - concurrency
  - architecture
  - posa2
  - queues
  - worker-threads
related:
  - reactor
  - proactor
  - objeto-activo
  - productor-consumidor
  - pool-de-hilos
  - líder-seguidores
  - bucle-de-eventos
  - nivelación-de-carga-basada-en-colas
---
# Mitad síncrono, mitad asíncrono

## Resumen

Mitad síncrono, mitad asíncrono es un patrón arquitectónico que divide un sistema concurrente en dos capas que usan cada una el modelo de programación en el que son buenas. Una capa asíncrona reacciona a los eventos de E/S sin bloquearse, una capa síncrona ejecuta código directo de estilo bloqueante en sus propios hilos, y una capa de encolado entre ellas pasa las solicitudes de una a la otra. Obtienes la eficiencia de la E/S guiada por eventos y la simplicidad del código secuencial, al precio de una cola y un salto de hilo.

## Intención

Desacoplar el procesamiento asíncrono y el síncrono de los servicios en un sistema concurrente, para que cada uno pueda programarse en su estilo natural sin que uno degrade al otro, y dejar que se comuniquen mediante una capa de encolado bien definida.

## Problema

Una plataforma de pagos recibe archivos de liquidación de las redes de tarjetas como webhooks. Cada webhook entrega un lote de unos cuantos miles de transacciones. El servicio debe acusar recibo del webhook rápido (la red reintenta después de unos segundos), luego analizar el lote, emparejar cada transacción con un pedido, calcular comisiones y conversiones de moneda y producir un informe de conciliación.

El equipo lo construyó sobre Node.js porque el lado HTTP necesita malabarear cientos de conexiones lentas de forma barata, lo que un [bucle de eventos](https://en.wikipedia.org/wiki/Event_loop) hace bien. Luego el código de conciliación cayó en el mismo hilo. El emparejamiento y el cálculo de comisiones para un lote grande tardan unos cientos de milisegundos de CPU pura. Mientras se ejecuta un lote, el bucle de eventos no puede aceptar conexiones, responder revisiones de salud ni acusar recibo de otros webhooks, así que las redes agotan su tiempo de espera y reenvían, lo que empeora el trabajo acumulado.

Reescribir la conciliación como una cadena de pasos asíncronos diminutos que ceden el control al bucle de eventos arreglaría la latencia pero convertiría lógica de negocio legible en un laberinto de callbacks y troceado. Mover todo a hilos bloqueantes haría fácil la conciliación pero desperdiciaría un hilo en cada conexión ociosa. Ningún estilo le queda al sistema completo. Quieres cada mitad del problema en el estilo que le corresponde.

## Contexto y fuerzas

- **La E/S es asíncrona por naturaleza.** Las tarjetas de red, los discos y los sistemas operativos entregan los eventos cuando ocurren, y el código guiado por eventos gestiona muchas conexiones con pocos hilos.
- **La lógica de negocio es más fácil de escribir de forma síncrona.** El código secuencial con variables locales, bucles y excepciones es más fácil de escribir, revisar y depurar que las máquinas de estados o las cadenas de callbacks.
- **Los cálculos largos bloquean los bucles de eventos.** Cualquier paso pesado en CPU o bloqueante en el lado asíncrono detiene todos los demás eventos.
- **Los hilos no son gratis.** Un hilo por conexión cuesta memoria y [cambios de contexto](https://en.wikipedia.org/wiki/Context_switch) cuando las conexiones son muchas y casi todas están ociosas.
- **Los dos lados corren a velocidades distintas,** así que algo tiene que absorber las ráfagas entre ellos y hacer contrapresión cuando el lado lento se queda atrás.

## Solución

Divide el sistema en tres capas.

- **Capa de servicios asíncrona**: gestiona los eventos de E/S de bajo nivel sin bloquearse. En un sistema operativo son los manejadores de interrupciones; en una aplicación es un bucle de eventos de [Reactor](../reactor/) o de [Proactor](../proactor/). Hace lo mínimo: leer los bytes, validar el sobre, encolar un mensaje, acusar recibo.
- **Capa de encolado**: un búfer entre las dos mitades. Convierte los eventos asíncronos en mensajes que los servicios síncronos pueden consumir, proporciona control de flujo cuando el lado síncrono va atrás y es el único lugar donde se tocan las dos capas.
- **Capa de servicios síncrona**: uno o más hilos (o procesos) que ejecutan servicios de más alto nivel en un estilo bloqueante y secuencial. Cada uno toma un mensaje de la cola, lo procesa de principio a fin y puede bloquearse en una base de datos o en un archivo sin dañar a nadie más.
- **Fuentes externas de eventos**: la red, los dispositivos o los temporizadores que producen los eventos que gestiona la capa asíncrona.

La comunicación puede fluir en ambos sentidos. Los resultados del lado síncrono vuelven mediante una segunda cola (o un mensaje de finalización) para que el lado asíncrono los escriba.

## Estructura

```mermaid
flowchart TB
    subgraph Sync["Synchronous service layer"]
        W1["Worker thread 1"]
        W2["Worker thread 2"]
        W3["Worker thread 3"]
    end
    subgraph Queue["Queueing layer"]
        Q[("Bounded job queue")]
    end
    subgraph Async["Asynchronous service layer"]
        L["Event loop: HTTP server"]
    end
    N["Card network webhooks"] --> L
    L -- "enqueue batch" --> Q
    Q -- "dequeue" --> W1
    Q -- "dequeue" --> W2
    Q -- "dequeue" --> W3
    W1 -. "result message" .-> L
```

Los webhooks llegan al bucle de eventos, que analiza la solicitud, encola el lote y acusa recibo en milisegundos. Los hilos worker de la capa síncrona extraen lotes de la cola y ejecutan la conciliación como código secuencial simple. Cuando un worker termina, publica un mensaje de resultado, que el bucle de eventos recoge como un evento más.

## Ejemplo

En Node.js la capa asíncrona es el bucle de eventos del hilo principal, la capa síncrona es un pool de `worker_threads`, y la capa de encolado es una cola acotada en el hilo principal que alimenta a los workers ociosos mediante `postMessage`. Primero, la mitad síncrona. Es código bloqueante ordinario, y puede tardar lo que necesite.

```typescript
// reconcile-worker.ts: the synchronous service layer
import { parentPort } from "node:worker_threads";

export interface SettlementLine { txId: string; orderId: string; amountMinor: number; currency: string }
export interface SettlementBatch { batchId: string; network: string; lines: SettlementLine[] }
export interface ReconciliationReport { batchId: string; matched: number; unmatched: string[]; feesMinor: number }

const FEE_BASIS_POINTS: Record<string, number> = { visa: 14, mastercard: 15, amex: 25 };

function reconcile(batch: SettlementBatch): ReconciliationReport {
  const unmatched: string[] = [];
  let matched = 0;
  let feesMinor = 0;
  const rate = FEE_BASIS_POINTS[batch.network] ?? 20;
  for (const line of batch.lines) {
    if (!/^ORD-\d+$/.test(line.orderId)) {
      unmatched.push(line.txId);
      continue;
    }
    matched++;
    feesMinor += Math.round((line.amountMinor * rate) / 10_000);
  }
  return { batchId: batch.batchId, matched, unmatched, feesMinor };
}

parentPort!.on("message", (batch: SettlementBatch) => {
  parentPort!.postMessage({ ok: true, report: reconcile(batch) });
});
```

Luego, la capa de encolado. Está acotada para que una avalancha de webhooks se convierta en rechazos rápidos, no en un crecimiento de memoria sin límite.

```typescript
// reconcile-pool.ts: the queueing layer
import { Worker } from "node:worker_threads";
import type { SettlementBatch, ReconciliationReport } from "./reconcile-worker.js";

interface Job {
  batch: SettlementBatch;
  resolve: (report: ReconciliationReport) => void;
  reject: (error: unknown) => void;
}

export class QueueFullError extends Error {}

export class ReconcilePool {
  private readonly idle: Worker[] = [];
  private readonly queue: Job[] = [];
  private readonly busy = new Map<Worker, Job>();

  constructor(size: number, private readonly maxQueued: number) {
    for (let i = 0; i < size; i++) this.idle.push(this.spawn());
  }

  // Throws synchronously when full, so the caller can push back before acknowledging.
  submit(batch: SettlementBatch): Promise<ReconciliationReport> {
    if (this.queue.length >= this.maxQueued) {
      throw new QueueFullError(`queue full (${this.maxQueued})`);
    }
    return new Promise((resolve, reject) => {
      this.queue.push({ batch, resolve, reject });
      this.dispatch();
    });
  }

  get depth(): number {
    return this.queue.length;
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop()!;
      const job = this.queue.shift()!;
      this.busy.set(worker, job);
      worker.postMessage(job.batch);
    }
  }

  private spawn(): Worker {
    const worker = new Worker(new URL("./reconcile-worker.js", import.meta.url));
    worker.on("message", (msg: { ok: true; report: ReconciliationReport }) => {
      const job = this.busy.get(worker);
      this.busy.delete(worker);
      this.idle.push(worker);
      job?.resolve(msg.report);
      this.dispatch();
    });
    worker.on("error", (error) => {
      this.busy.get(worker)?.reject(error);
      this.busy.delete(worker);
      this.idle.push(this.spawn()); // replace the crashed worker
      this.dispatch();
    });
    return worker;
  }
}
```

Finalmente, la capa asíncrona: un servidor HTTP que nunca hace trabajo pesado por sí mismo.

```typescript
// server.ts: the asynchronous service layer
import { createServer } from "node:http";
import { availableParallelism } from "node:os";
import { ReconcilePool, QueueFullError } from "./reconcile-pool.js";
import type { SettlementBatch } from "./reconcile-worker.js";

const pool = new ReconcilePool(Math.max(1, availableParallelism() - 1), 200);

declare function saveReport(report: unknown): Promise<void>;

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhooks/settlements") {
    res.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const batch = JSON.parse(Buffer.concat(chunks).toString("utf8")) as SettlementBatch;

  let work: Promise<unknown>;
  try {
    work = pool.submit(batch);
  } catch (error) {
    if (!(error instanceof QueueFullError)) throw error;
    res.writeHead(503, { "retry-after": "30" }).end(); // tell the network to retry later
    return;
  }

  work
    .then(saveReport)
    .catch((error) => console.error(`batch ${batch.batchId} failed`, error));

  res.writeHead(202, { "content-type": "application/json" });
  res.end(JSON.stringify({ accepted: batch.batchId, queued: pool.depth }));
}).listen(8080);
```

El manejador acusa recibo con `202 Accepted` en cuanto el lote se encola. Si la cola está llena, `submit` lanza un error de inmediato y el manejador responde `503` con un encabezado `Retry-After`, que es control de flujo expresado en HTTP. El código de conciliación en el worker nunca ve un socket, y el código del servidor nunca ve una tabla de comisiones.

## Cuándo usarlo

- Tu sistema debe gestionar de forma eficiente muchas fuentes de E/S concurrentes y además ejecutar un procesamiento sustancial por solicitud.
- El procesamiento es pesado en CPU o llama a bibliotecas bloqueantes (procesamiento de imágenes, generación de PDFs, drivers de bases de datos heredados, compresión) que detendrían un bucle de eventos.
- Quieres que las personas desarrolladoras de aplicaciones escriban código secuencial sin aprender el framework guiado por eventos de abajo.
- La entrada llega en ráfagas que el lado de procesamiento no puede absorber a toda velocidad, así que necesitas un búfer y un punto de contrapresión.

## Cuándo no usarlo

- Cada solicitud necesita solo un poco de CPU y las bibliotecas de E/S ya son no bloqueantes. Un [Bucle de eventos](../bucle-de-eventos/) simple es más sencillo y más rápido.
- El trabajo por mensaje es diminuto comparado con el coste del salto por la cola y de copiar datos entre hilos. El patrón entonces añade latencia a cambio de nada.
- La latencia es crítica y el traspaso extra, los fallos de caché y el cambio de contexto importan. El patrón [Líder/seguidores](../líder-seguidores/) evita la cola dejando que el hilo que detecta un evento también lo procese.
- El trabajo debe sobrevivir a un reinicio del proceso. Una cola en memoria lo pierde todo ante una caída; usa un intermediario durable con la [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/) en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada capa usa el modelo de programación que le corresponde | Un salto por la cola en cada solicitud añade latencia y copias |
| El trabajo largo o bloqueante ya no detiene la E/S | Los datos que cruzan la frontera deben serializarse o compartirse con cuidado |
| La lógica de negocio secuencial es fácil de escribir y probar | Más piezas móviles: tamaño del pool, límites de la cola, gestión de caídas de workers |
| La cola da un punto natural de contrapresión y de observabilidad | Cambios de contexto y pérdida de localidad de la caché de la CPU entre capas |
| Las capas pueden escalarse y afinarse de forma independiente | La depuración abarca hilos; las trazas de pila se detienen en la cola |

La tensión central está entre la eficiencia y la simplicidad. Un sistema puramente asíncrono es esbelto pero difícil de programar; uno puramente síncrono es fácil de programar pero escala mal con las conexiones ociosas. Mitad síncrono, mitad asíncrono paga un coste fijo por solicitud (el traspaso) para comprar ambas cosas. Ese coste vale la pena cuando el trabajo por solicitud lo empequeñece, y es un desperdicio cuando no.

## Notas de implementación

- **Acota la cola y expón su profundidad.** La profundidad de la cola es el mejor indicador de que la capa síncrona está subdimensionada. Alerta sobre ella.
- **Dimensiona el pool de workers según el trabajo.** Para trabajo limitado por CPU, más o menos un worker por núcleo, dejando uno para el bucle de eventos. Para E/S bloqueante, más workers, limitados por lo que tolere el sistema posterior.
- **Mantén delgada la capa asíncrona.** Si un paso de análisis se vuelve pesado (el `JSON.parse` de un cuerpo muy grande, por ejemplo), muévelo también al otro lado de la frontera.
- **Copiar contra compartir.** `postMessage` usa la clonación estructurada; para cargas útiles binarias grandes, transfiere un `ArrayBuffer` en lugar de copiarlo.
- **Gestiona las caídas de los workers.** Rechaza el trabajo en vuelo, reemplaza el worker y sigue despachando, como hace `spawn` ante `error`.
- **Variaciones.** La capa de encolado puede ser un [Objeto activo](../objeto-activo/) cuando el lado síncrono es un solo servicio serializado, o un [Pool de hilos](../pool-de-hilos/) cuando los trabajos son independientes. El lado asíncrono puede ser un Reactor (eventos de disponibilidad) o un Proactor (operaciones completadas).

## Usos conocidos

- Los kernels de los sistemas operativos, el ejemplo original de POSA2: los manejadores de interrupciones forman la capa asíncrona, los procesos de usuario que hacen llamadas al sistema bloqueantes forman la capa síncrona, y los búferes del kernel como las colas de los sockets están entre ellas.
- Node.js ejecuta JavaScript en un bucle de eventos mientras libuv ejecuta las operaciones bloqueantes de sistema de archivos, DNS y criptografía en un pool de hilos separado.
- Los contenedores de servlets de Java como Tomcat aceptan las conexiones con selectores NIO y luego despachan cada solicitud a un hilo worker que ejecuta un servlet bloqueante.
- La investigación SEDA (staged event-driven architecture) de Matt Welsh y colegas generalizó la idea en cadenas de etapas guiadas por eventos conectadas por colas.

## Patrones relacionados

- [Reactor](../reactor/): una implementación común de la capa asíncrona, guiada por eventos de disponibilidad.
- [Proactor](../proactor/): una capa asíncrona alternativa guiada por eventos de finalización.
- [Objeto activo](../objeto-activo/): puede servir como la capa de encolado con un solo consumidor síncrono.
- [Pool de hilos](../pool-de-hilos/): la forma habitual de la capa síncrona.
- [Productor-consumidor](../productor-consumidor/): la capa de encolado es un búfer productor-consumidor.
- [Líder/seguidores](../líder-seguidores/): una alternativa de menor latencia que elimina la cola entre detectar y procesar los eventos.
- [Bucle de eventos](../bucle-de-eventos/): el mecanismo de tiempo de ejecución debajo de la capa asíncrona.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): la misma idea a la escala de los servicios distribuidos, con un intermediario durable como la cola.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> El capítulo 5 cubre Half-Sync/Half-Async.
- Douglas C. Schmidt y Charles D. Cranor, «Half-Sync/Half-Async: An Architectural Pattern for Efficient and Well-structured Concurrent I/O», en *Pattern Languages of Program Design 2*, editado por John Vlissides, James Coplien y Norman Kerth, Addison-Wesley, 1996.
- Douglas C. Schmidt, «Half Sync/Half Async», borrador de capítulo de POSA2. <https://www.dre.vanderbilt.edu/~schmidt/PDF/HS-HA.pdf>
- Matt Welsh, David Culler y Eric Brewer, «SEDA: An Architecture for Well-Conditioned, Scalable Internet Services», *Proceedings of the 18th ACM Symposium on Operating Systems Principles* (SOSP), 2001.
- Documentación de libuv, «Design overview». <https://docs.libuv.org/en/v1.x/design.html>
- Documentación de Node.js, «Worker threads». <https://nodejs.org/api/worker_threads.html>
- Node.js, «The Node.js Event Loop». <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- Wikipedia, «Staged event-driven architecture». <https://en.wikipedia.org/wiki/Staged_event-driven_architecture>
