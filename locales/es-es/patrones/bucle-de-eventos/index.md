---
title: Bucle de eventos
slug: bucle-de-eventos
category: concurrency
kind: pattern
summary: Ejecuta muchas actividades concurrentes en un solo hilo esperando repetidamente el siguiente evento y ejecutando su manejador hasta terminar.
aliases:
  - Bucle de mensajes
  - Bucle de ejecución
  - Bucle principal
  - Event Loop
  - Message loop
  - Run loop
  - Main loop
tags:
  - concurrency
  - asynchronous-io
  - single-threaded
  - nodejs
related:
  - reactor
  - proactor
  - mitad-síncrono-mitad-asíncrono
  - pool-de-hilos
  - futuro-y-promesa
  - modelo-de-actores
  - contrapresión
  - objeto-activo
---
# Bucle de eventos

## Resumen

Un bucle de eventos es un solo hilo que espera repetidamente a que algo pase (un socket se vuelve legible, se dispara un temporizador, una persona usuaria hace clic), elige el callback registrado para ese evento y lo ejecuta hasta terminar antes de tomar el siguiente. Como solo se ejecuta un callback a la vez, los manejadores nunca compiten entre sí por la memoria compartida, y miles de operaciones lentas pueden estar en curso sin miles de hilos.

## También conocido como

Bucle de mensajes o bomba de mensajes (message loop o message pump, en la programación de interfaces gráficas de Windows), bucle de ejecución (run loop, en las plataformas de Apple), bucle principal (main loop, en GLib y en los motores de juegos) y despachador de eventos.

## Intención

Gestionar un gran número de actividades concurrentes que mayormente esperan en un solo hilo, convirtiendo cada actividad en una secuencia de pasos cortos y no bloqueantes que se planifican cuando su entrada está lista.

## Problema

Supón que operas una pasarela de API para una tienda en línea. Cada solicitud hace tres llamadas a servicios de backend y pasa el 95 por ciento de su vida esperando la red. Con un hilo del sistema operativo por solicitud, 10 000 personas comprando al mismo tiempo significan 10 000 hilos, cada uno con su propia pila (a menudo 1 MB reservado por defecto), y cada uno necesita que el kernel lo planifique. La memoria se acaba, los cambios de contexto se comen la CPU, y cada pieza de estado compartido, como una caché o un pool de conexiones, necesita cerrojos. Este es el «problema C10K» que Dan Kegel describió en 1999.

Los hilos no están haciendo nada la mayor parte del tiempo. Existen solo para recordar dónde estaba cada solicitud cuando empezó a esperar. Si pudieras guardar ese «dónde estaba» en un objeto pequeño en lugar de en toda una pila de hilo, y hacer que un hilo reaccione cada vez que termine cualquiera de las 10 000 esperas, necesitarías mucha menos memoria y ningún cerrojo.

## Contexto y fuerzas

- **La mayor parte del trabajo es esperar.** Los servicios de red, las interfaces de usuario y los servidores de archivos pasan mucho más tiempo esperando la entrada y la salida (E/S) que calculando.
- **Los hilos son caros.** Cada uno cuesta memoria de pila, contabilidad del kernel y cambios de contexto, y el número que puedes crear tiene un límite.
- **El estado compartido es difícil de proteger.** Los hilos con desalojo pueden intercalarse en cualquier lugar, así que cada variable compartida necesita sincronización y cada cerrojo invita al [interbloqueo](https://en.wikipedia.org/wiki/Deadlock).
- **Los sistemas operativos ofrecen notificación de disponibilidad.** Llamadas como `epoll`, `kqueue` y los I/O completion ports permiten que un hilo espere en miles de fuentes a la vez.
- **La latencia debe mantenerse baja para todos.** Un manejador lento retrasa a cada otra actividad que comparte el hilo.
- **El código debería mantenerse legible.** Dividir la lógica en callbacks la dispersa; las promesas y `async`/`await` existen para volver a juntarla.

## Solución

Dedica un hilo a un bucle con los siguientes pasos:

1. Ejecuta las tareas que ya estén listas, una a la vez, cada una hasta terminar.
2. Si no hay nada listo, calcula cuánto falta para el siguiente temporizador.
3. Bloquéate en el demultiplexor de eventos (por ejemplo, `epoll_wait`) a lo mucho ese tiempo, esperando la disponibilidad o la finalización de la E/S.
4. Convierte cada evento que llegó en una tarea lista buscando el callback registrado para él.
5. Repite hasta que no haya temporizadores pendientes, ni fuentes de E/S abiertas, ni tareas encoladas.

Los participantes son:

- **Fuentes de eventos**: sockets, archivos, temporizadores, señales, entrada de las personas usuarias y mensajes publicados desde otros hilos.
- **Demultiplexor de eventos**: la facilidad del sistema operativo que espera en muchas fuentes a la vez e indica cuáles están listas.
- **Colas de tareas**: listas ordenadas de callbacks listos para ejecutarse. Los bucles reales a menudo tienen varias, con prioridades. JavaScript ejecuta todas las microtareas encoladas (continuaciones de promesas) después de cada tarea, antes de tomar la siguiente.
- **Almacén de temporizadores**: normalmente un montículo mínimo ordenado por hora de vencimiento.
- **Manejadores**: callbacks cortos y no bloqueantes. Un manejador que necesita esperar registra un callback nuevo (o hace `await`, que es lo mismo) y retorna.

La regla de oro se desprende directamente: nunca bloquees el bucle. Un manejador que calcula durante 200 milisegundos, o que hace una lectura síncrona de archivo, detiene a cada otra actividad durante ese tiempo.

El bucle de eventos es el núcleo de planificación debajo de varios patrones del catálogo. El patrón [Reactor](../reactor/) describe cómo un bucle demultiplexa los eventos de disponibilidad y los despacha a los manejadores registrados; el patrón [Proactor](../proactor/) describe la variante donde el sistema operativo realiza la E/S y el bucle despacha los eventos de finalización. El bucle de eventos en sí es la idea más amplia: un hilo, una cola, ejecución hasta terminar, sean cuales sean las fuentes de eventos.

## Estructura

```mermaid
flowchart TD
    Start([loop start]) --> Ready{tasks ready?}
    Ready -- yes --> Run[run next task to completion]
    Run --> Micro[drain microtask queue]
    Micro --> Ready
    Ready -- no --> Alive{timers, I/O, or tasks pending?}
    Alive -- no --> Exit([exit])
    Alive -- yes --> Wait[block in demultiplexer until next timer or I/O event]
    Wait --> Enqueue[expired timers and I/O callbacks become ready tasks]
    Enqueue --> Ready
```

El bucle alterna entre dos modos. Mientras haya trabajo listo, ejecuta tareas una tras otra, vaciando la cola de microtareas después de cada una. Cuando no hay nada listo, duerme dentro del demultiplexor, y despierta porque llegó E/S o porque vence el temporizador más próximo. Cada despertar convierte eventos en tareas listas, y el bucle continúa. El bucle sale solo cuando nada podría producir otro evento jamás.

## Ejemplo

El primer ejemplo es un pequeño bucle de eventos determinista con tiempo virtual. No tiene E/S real, lo que lo hace útil en las pruebas de lógica de planificación, y muestra cada pieza en movimiento: una cola de listos, un montículo de temporizadores, la ejecución hasta terminar y el paso de «dormir hasta el siguiente temporizador».

```typescript
type Task = () => void;

interface Timer {
  dueAt: number;
  task: Task;
  canceled: boolean;
}

export class VirtualEventLoop {
  private readonly ready: Task[] = [];
  private readonly timers: Timer[] = []; // kept sorted; fine for tests, use a heap in production
  private clock = 0;

  now(): number {
    return this.clock;
  }

  post(task: Task): void {
    this.ready.push(task);
  }

  setTimeout(task: Task, delayMs: number): () => void {
    const timer: Timer = { dueAt: this.clock + Math.max(0, delayMs), task, canceled: false };
    // Insert after timers with the same due time, so equal timers fire in FIFO order.
    const index = this.timers.findIndex((t) => t.dueAt > timer.dueAt);
    this.timers.splice(index === -1 ? this.timers.length : index, 0, timer);
    return () => { timer.canceled = true; };
  }

  run(): void {
    for (;;) {
      while (this.ready.length > 0) {
        const task = this.ready.shift()!;
        try {
          task(); // run to completion; nothing else interleaves
        } catch (error) {
          console.error("unhandled error in task", error);
        }
      }
      const next = this.timers.shift();
      if (!next) return; // nothing can produce more work
      if (next.canceled) continue;
      this.clock = next.dueAt; // "sleep" until the earliest timer
      this.ready.push(next.task);
    }
  }
}

// Usage: a reservation hold that expires unless payment arrives first.
const loop = new VirtualEventLoop();
const holds = new Map<string, () => void>();

function holdSeat(seatId: string): void {
  const cancel = loop.setTimeout(() => {
    holds.delete(seatId);
    console.log(`${loop.now()} ms: hold on ${seatId} expired`);
  }, 15 * 60_000);
  holds.set(seatId, cancel);
}

function paymentReceived(seatId: string): void {
  holds.get(seatId)?.();
  holds.delete(seatId);
  console.log(`${loop.now()} ms: ${seatId} paid`);
}

loop.post(() => holdSeat("12A"));
loop.post(() => holdSeat("12B"));
loop.setTimeout(() => paymentReceived("12A"), 4 * 60_000);
loop.run();
// 240000 ms: 12A paid
// 900000 ms: hold on 12B expired
```

Fíjate en que `holds` es un `Map` simple sin cerrojos. Cada tarea se ejecuta sola, así que leer y luego borrar en `paymentReceived` no puede interrumpirse.

El segundo ejemplo es código cotidiano de Node.js que respeta el bucle. Ponerle precio a un catálogo grande es trabajo de CPU, así que la función le cede el control al bucle entre pedazos, dejando pasar las revisiones de salud y las otras solicitudes. Un histograma de retraso indica cuánto esperaron las tareas por el bucle, la mejor métrica individual para saber si se está rompiendo la regla.

```typescript
import { setImmediate as yieldToLoop } from "node:timers/promises";
import { monitorEventLoopDelay } from "node:perf_hooks";

interface Product { sku: string; baseCents: number; category: string }
interface PriceRule { category: string; multiplier: number }

export async function repriceCatalog(
  products: readonly Product[],
  rules: readonly PriceRule[],
  signal?: AbortSignal,
): Promise<Map<string, number>> {
  const bySku = new Map<string, number>();
  const multiplier = new Map(rules.map((r) => [r.category, r.multiplier]));
  const chunkSize = 5_000;

  for (let start = 0; start < products.length; start += chunkSize) {
    signal?.throwIfAborted();
    for (const p of products.slice(start, start + chunkSize)) {
      bySku.set(p.sku, Math.round(p.baseCents * (multiplier.get(p.category) ?? 1)));
    }
    await yieldToLoop(); // let queued I/O callbacks run before the next chunk
  }
  return bySku;
}

const lag = monitorEventLoopDelay({ resolution: 20 });
lag.enable();
setInterval(() => {
  const p99Ms = lag.percentile(99) / 1e6;
  if (p99Ms > 100) console.warn(`event loop p99 delay ${p99Ms.toFixed(1)} ms`);
  lag.reset();
}, 10_000).unref();
```

## Cuándo usarlo

- Servidores cuyas solicitudes mayormente esperan la red, las bases de datos u otros servicios: pasarelas de API, proxies, servidores de chat y de notificaciones.
- Interfaces de usuario, donde un hilo debe ser dueño de los widgets y reaccionar a la entrada, los temporizadores y las solicitudes de redibujado.
- Programas que necesitan muchos temporizadores, conexiones o suscripciones concurrentes pero poco cómputo paralelo.
- Código que se beneficia de un estado compartido simple: cachés, tablas de sesiones en memoria y contadores sin cerrojos.
- Sistemas embebidos y con recursos limitados donde los hilos escasean o no están disponibles.

## Cuándo no usarlo

- Trabajo pesado de CPU como el procesamiento de imágenes, la compresión o la generación de informes grandes. Muévelo a un [Pool de hilos](../pool-de-hilos/) o a procesos worker, y deja que el bucle solo coordine.
- Bases de código que dependen de bibliotecas bloqueantes, como un driver de base de datos síncrono. Una llamada bloqueante congela todo el bucle. El patrón [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/) une los dos mundos.
- Cargas de trabajo que necesitan varios núcleos en un proceso y comparten mucho estado. Un solo bucle usa un núcleo; escalar significa varios procesos o bucles, cada uno con su propio estado.
- Garantías duras de latencia por tarea. Un planificador de ejecución hasta terminar no puede desalojar a un manejador largo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Gestiona decenas de miles de esperas concurrentes con poca memoria | Un manejador bloqueante o lento detiene todo |
| No hay carreras de datos entre los manejadores del mismo bucle | Usa un núcleo por bucle; el paralelismo necesita más procesos o workers |
| El orden predecible dentro de un bucle facilita razonar y probar | La lógica se divide en cada punto de espera, incluso con `async`/`await` |
| No hay cerrojos, así que no hay interbloqueos causados por cerrojos | Los invariantes todavía pueden romperse a través de los puntos `await` |
| Es muy barato crear una actividad concurrente nueva | Las colas sin límite esconden la sobrecarga hasta que se acaba la memoria |

La tensión central está entre la simplicidad y el aislamiento. Un bucle de eventos te da concurrencia sin hilos, lo que elimina toda una clase de errores, pero cada actividad comparte un mismo destino: el manejador más lento fija la latencia para todos. Conservas el beneficio solo con disciplina: manejadores cortos, APIs no bloqueantes en todas partes, el trabajo de CPU descargado y el retraso del bucle medido en producción. Recuerda también que «de un solo hilo» no significa «atómico a través de los awaits». Una revisión de saldo, un `await` y luego un cargo todavía pueden intercalarse con el cargo de otra solicitud.

## Notas de implementación

- **Mide el retraso del bucle.** `monitorEventLoopDelay` de Node y los observadores de tareas largas del navegador te dicen cuándo los manejadores tardan demasiado. Alerta sobre los percentiles altos, no sobre los promedios.
- **Conoce tus microtareas.** En JavaScript, los callbacks de las promesas se ejecutan antes del siguiente callback de temporizador o de E/S. Una cadena recursiva de promesas resueltas puede matar de inanición a la E/S igual que un bucle ocupado.
- **Acota las colas.** Un bucle de eventos acepta trabajo más rápido de lo que puede terminarlo si nada empuja de vuelta. Aplica [Contrapresión](../contrapresión/), por ejemplo, pausando las lecturas de un socket hasta que el lado escribible se vacíe.
- **Descarga y luego reincorpora.** Envía el trabajo de CPU a worker threads y publica el resultado de vuelta como un evento. Esa es la idea del [Objeto activo](../objeto-activo/) en la frontera del bucle.
- **Un bucle por núcleo.** Ejecuta un proceso por núcleo detrás de un balanceador de carga, o usa un entorno de ejecución que ejecute varios bucles, cada uno dueño de su propio estado.
- **Prueba con tiempo virtual.** Un bucle determinista como el del primer ejemplo, o temporizadores falsos en tu ejecutor de pruebas, hacen que la lógica de tiempos de espera se pueda probar sin dormir.

## Usos conocidos

- Node.js ejecuta JavaScript en un bucle de eventos que proporciona libuv, que envuelve `epoll`, `kqueue` y los I/O completion ports.
- Los navegadores web ejecutan el JavaScript de cada página en un bucle de eventos definido por el HTML Living Standard, con colas de tareas y de microtareas.
- `asyncio` de Python, el entorno de ejecución Tokio de Rust y Netty en Java construyen su E/S asíncrona sobre bucles de eventos.
- nginx y Redis atienden a muchos clientes desde bucles de eventos de un solo hilo por worker.
- Los toolkits de escritorio usan bucles de ejecución: el bucle de mensajes de Win32, el `NSRunLoop` de Cocoa y el bucle principal de GLib que usa GTK.

## Patrones relacionados

- [Reactor](../reactor/): el diseño específico para demultiplexar los eventos de disponibilidad y despacharlos a los manejadores; el motor habitual dentro de un bucle de eventos.
- [Proactor](../proactor/): despacha los eventos de finalización de las operaciones que el sistema operativo realizó de forma asíncrona.
- [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/): combina un bucle de eventos con un pool de workers bloqueantes.
- [Pool de hilos](../pool-de-hilos/): adonde va el trabajo pesado de CPU o bloqueante para que el bucle siga respondiendo.
- [Futuro y promesa](../futuro-y-promesa/): la abstracción que hace legible el código guiado por el bucle.
- [Modelo de actores](../modelo-de-actores/): cada actor procesa su buzón un mensaje a la vez, lo que es un pequeño bucle de eventos por actor.
- [Contrapresión](../contrapresión/): mantiene acotadas las colas del bucle bajo carga.

## Referencias y lecturas adicionales

- Wikipedia, «Event loop». <https://en.wikipedia.org/wiki/Event_loop>
- Documentación de Node.js, «The Node.js Event Loop». <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- Documentación de libuv, «Design overview». <https://docs.libuv.org/en/v1.x/design.html>
- WHATWG, HTML Living Standard, «Event loops» en «Web application APIs». <https://html.spec.whatwg.org/multipage/webappapis.html>
- MDN Web Docs, «JavaScript execution model». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model>
- Dan Kegel, «The C10K problem». <http://www.kegel.com/c10k.html>
- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Cubre Reactor, Proactor y Half-Sync/Half-Async.
- John Ousterhout, «Why Threads Are A Bad Idea (for most purposes)», charla invitada, USENIX Annual Technical Conference, 1996.
