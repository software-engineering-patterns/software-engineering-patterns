---
title: Líder/seguidores
slug: líder-seguidores
category: concurrency
kind: pattern
summary: Un pool de hilos se turna para ser el único líder que espera el siguiente evento; el líder le pasa el liderazgo a un seguidor antes de procesar el evento él mismo, así que no hay cola ni traspaso entre hilos.
aliases:
  - Líder/seguidor
  - Leader/Followers
  - Leader/Follower
tags:
  - concurrency
  - posa2
  - thread-pool
  - networking
  - performance
related:
  - mitad-síncrono-mitad-asíncrono
  - reactor
  - pool-de-hilos
  - proactor
  - productor-consumidor
  - robo-de-trabajo
  - objeto-monitor
---
# Líder/seguidores

## Resumen

Líder/seguidores es un modelo de concurrencia para servidores que leen eventos de un conjunto compartido de fuentes. Un pool de hilos se turna: exactamente un hilo, el líder, espera en las fuentes de eventos. Cuando llega un evento, el líder promueve a uno de los seguidores que esperan para que sea el nuevo líder, y luego procesa el evento él mismo. Como el hilo que detecta un evento también es el hilo que lo procesa, no hay cola entre ellos y ningún dato pasa de un hilo a otro.

## También conocido como

Líder/seguidor (Leader/Follower). En este catálogo el slug lleva el sufijo `-concurrency` para distinguirlo de los esquemas de replicación de líder y seguidor que se usan en las bases de datos distribuidas, que comparten el nombre pero resuelven un problema distinto.

## Intención

Permitir que varios hilos compartan un conjunto de fuentes de eventos de forma eficiente turnándose para detectar, demultiplexar, despachar y procesar los eventos, mientras se evitan la sincronización, la copia de datos y los [cambios de contexto](https://en.wikipedia.org/wiki/Context_switch) de pasar eventos de un hilo a otro.

## Problema

Una pasarela de órdenes en una casa de bolsa recibe órdenes de las mesas de operación por unas cuantas conexiones TCP de vida larga. Cada orden debe decodificarse, revisarse contra los límites de riesgo y enrutarse a una bolsa dentro de un presupuesto de latencia estricto medido en microsegundos en la mediana y en unos cuantos milisegundos en la cola de la distribución.

El primer diseño fue el natural: un hilo de E/S lee tramas de los sockets y las pone en una cola, y un pool de hilos worker las toma y las procesa. Esto es [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/), y funciona. Pero la medición mostró que una gran parte de la latencia de cada orden se gastaba en la cola misma: bloquearla, asignar un nodo de la cola, despertar a un worker dormido y cambiar la CPU a ese worker, que luego traía los bytes de la trama a su propia caché de la CPU porque se habían leído en otro núcleo.

El otro diseño obvio, dejar que cada worker llame a `read` directamente sobre los sockets, se rompe de otra forma. Dos hilos que leen el mismo flujo TCP intercalan bytes, y con muchos hilos bloqueados en el mismo descriptor, un solo evento puede despertarlos a todos (el [problema de la manada atronadora](https://en.wikipedia.org/wiki/Thundering_herd_problem)) solo para que todos menos uno vuelvan a dormir.

Necesitas una forma de que muchos hilos compartan un conjunto de fuentes de eventos sin una cola de por medio, y sin dejar que se pisen entre sí.

## Contexto y fuerzas

- **Los traspasos cuestan latencia.** Cada paso de un evento de un hilo a otro añade bloqueos, asignación, un despertar y pérdida de localidad en la [caché de la CPU](https://en.wikipedia.org/wiki/CPU_cache).
- **Las fuentes de eventos a menudo no deben leerse de forma concurrente.** Un flujo con tramas, un demultiplexor como `select` o `epoll`, o una sesión de un intermediario de mensajes solo pueden tener un lector a la vez.
- **El procesamiento debería ejecutarse en paralelo.** Una vez que se leyó un evento, procesarlo no debería impedir que se lea el siguiente.
- **Despertar a todos los hilos por un evento desperdicia CPU.** Solo un hilo debería estar esperando en las fuentes en cualquier momento.
- **El número de hilos debería estar acotado,** independientemente del número de conexiones.

## Solución

Mantén un pool fijo de hilos, y dale a cada hilo tres roles posibles:

- **Líder**: el único hilo que espera en el conjunto de descriptores. Cuando llega un evento, lo toma, promueve a un seguidor a líder y se vuelve un procesador.
- **Seguidores**: hilos que esperan volverse el líder. No tocan las fuentes de eventos.
- **Procesando**: un hilo que procesa un evento que leyó como líder. Cuando termina, vuelve con los seguidores (o se vuelve líder de inmediato si no hay ninguno).

Los otros participantes son:

- **Conjunto de descriptores**: las fuentes de eventos (sockets, un demultiplexor, un lector de tramas) en las que espera el líder.
- **Manejador de eventos**: el código de aplicación que procesa un evento.
- **Conjunto de hilos**: la sincronización que registra quién es el líder y deja que los seguidores esperen su promoción. Es en esencia un candado sobre el conjunto de descriptores que el líder libera en cuanto tiene un evento, en lugar de después de procesarlo.

La jugada clave es el orden de las operaciones: detectar el evento, promover al siguiente líder y luego procesar. Promover antes de procesar es lo que permite que el siguiente evento se lea mientras este se procesa, y procesar en el mismo hilo es lo que elimina la cola.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Follower
    Follower --> Leader: promoted
    Leader --> Processing: event detected, promote a follower
    Processing --> Follower: done, a leader exists
    Processing --> Leader: done, no leader exists
```

Cada hilo pasa por los tres estados. En cualquier momento hay como máximo un líder. Los seguidores esperan en fila su promoción. Cuando el líder ve un evento, promueve al siguiente seguidor y empieza a procesar; si el evento se procesó y ningún otro hilo es el líder en ese momento, el hilo puede tomar el liderazgo de inmediato.

## Ejemplo

Este bosquejo en TypeScript implementa el protocolo con workers asíncronos que comparten un feed TCP con prefijo de longitud. El lector de tramas nunca debe tener dos lectores concurrentes, o las tramas se intercalarían. El liderazgo protege al lector, y se libera en el instante en que se lee una trama, para que enrutar una orden nunca retrase la lectura de la siguiente.

```typescript
import { connect, type Socket } from "node:net";

interface FrameSource {
  readFrame(): Promise<Buffer | null>; // null means the stream ended
}

// Length-prefixed frames over TCP. Not safe for concurrent readers.
class SocketFrameSource implements FrameSource {
  private buffered = Buffer.alloc(0);
  private readonly chunks: AsyncIterator<Buffer>;

  constructor(socket: Socket) {
    this.chunks = socket[Symbol.asyncIterator]();
  }

  async readFrame(): Promise<Buffer | null> {
    for (;;) {
      if (this.buffered.length >= 4) {
        const length = this.buffered.readUInt32BE(0);
        if (this.buffered.length >= 4 + length) {
          const frame = this.buffered.subarray(4, 4 + length);
          this.buffered = this.buffered.subarray(4 + length);
          return frame;
        }
      }
      const { value, done } = await this.chunks.next();
      if (done) return null;
      this.buffered = Buffer.concat([this.buffered, value]);
    }
  }
}

type Handler<E> = (event: E, workerId: number) => Promise<void>;

export class LeaderFollowersPool {
  private leaderTaken = false;
  private readonly followers: Array<() => void> = [];
  private stopping = false;

  constructor(
    private readonly source: FrameSource,
    private readonly handler: Handler<Buffer>,
    private readonly size: number,
  ) {}

  run(): Promise<void> {
    const workers = Array.from({ length: this.size }, (_, id) => this.work(id));
    return Promise.all(workers).then(() => undefined);
  }

  private async becomeLeader(): Promise<void> {
    if (!this.leaderTaken) {
      this.leaderTaken = true;
      return;
    }
    await new Promise<void>((resolve) => this.followers.push(resolve)); // wait as a follower
  }

  // Hand leadership directly to the next follower so no one can slip in between.
  private promoteNewLeader(): void {
    const next = this.followers.shift();
    if (next) next();
    else this.leaderTaken = false;
  }

  private async work(workerId: number): Promise<void> {
    while (true) {
      await this.becomeLeader();
      if (this.stopping) {
        this.promoteNewLeader(); // pass the shutdown along the line
        return;
      }

      let frame: Buffer | null;
      try {
        frame = await this.source.readFrame();
      } catch (error) {
        console.error("feed read failed", error);
        frame = null;
      }
      if (frame === null) this.stopping = true;
      this.promoteNewLeader(); // before processing: the next frame can be read now
      if (frame === null) return;

      try {
        await this.handler(frame, workerId); // processed by the thread that read it
      } catch (error) {
        console.error(`worker ${workerId}: order failed`, error);
      }
    }
  }
}
```

Usando el pool para la pasarela de órdenes:

```typescript
interface Order { clientOrderId: string; symbol: string; side: "buy" | "sell"; quantity: number; limitPrice: number }

declare const riskLimits: { check(order: Order): Promise<void> };
declare const exchangeRouter: { route(order: Order): Promise<string> };

const feed = connect({ host: "desk-feed.internal", port: 9400 });
await new Promise<void>((resolve, reject) => feed.once("connect", resolve).once("error", reject));

const pool = new LeaderFollowersPool(
  new SocketFrameSource(feed),
  async (frame, workerId) => {
    const order = JSON.parse(frame.toString("utf8")) as Order;
    await riskLimits.check(order);
    const venueOrderId = await exchangeRouter.route(order);
    console.log(`worker ${workerId}: ${order.clientOrderId} -> ${venueOrderId}`);
  },
  8,
);

await pool.run(); // resolves when the feed closes and every worker has finished
```

Una nota sobre lo que este ejemplo muestra y lo que no. En un solo bucle de eventos de JavaScript los «hilos» son tareas asíncronas, así que el protocolo es correcto (un lector a la vez, procesamiento superpuesto con la lectura, sin cola de tramas) pero el beneficio principal, evitar los traspasos entre hilos del sistema operativo y mantener los datos en la caché de un núcleo, necesita hilos reales. En Java, C++, Rust o Go, la misma estructura usa un mutex y una variable de condición para `becomeLeader` y `promoteNewLeader`, y el líder se bloquea en `epoll_wait` o `select` en lugar de en `readFrame`.

## Cuándo usarlo

- Un servidor con hilos reales del sistema operativo atiende muchas solicitudes cortas, y la medición muestra la cola entre los hilos de E/S y los workers como una parte medible de la latencia.
- Las fuentes de eventos deben leerse o demultiplexarse por un hilo a la vez, pero el procesamiento puede ejecutarse en paralelo.
- Quieres un número acotado de hilos sin asignaciones por evento en el camino crítico.
- Los eventos son independientes y puede procesarlos de principio a fin el hilo que los haya recibido.

## Cuándo no usarlo

- Las solicitudes son largas o pesadas en CPU. El coste del traspaso es entonces ruido, y [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/) es más simple de construir, observar y afinar.
- Necesitas un búfer entre la lectura y el procesamiento, por ejemplo, para absorber ráfagas o para aplicar prioridades. Líder/seguidores no tiene una cola donde guardar.
- Los eventos de una conexión deben procesarse en orden. Dos tramas consecutivas pueden procesarse por hilos distintos de forma concurrente; necesitas serialización por conexión encima.
- Tu entorno de ejecución es un solo bucle de eventos con E/S no bloqueante. Un [Reactor](../reactor/) hace el trabajo con menos maquinaria.
- El sistema operativo ya le entrega cada evento a exactamente un hilo que espera, como con los completion ports. Un [Proactor](../proactor/) sobre esa facilidad obtiene el mismo beneficio gratis.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin cola, sin asignación y sin traspaso entre hilos por evento | Más difícil de implementar correctamente que un pool alimentado por una cola |
| Los datos del evento se quedan en la caché de la CPU del hilo que los leyó | Sin búfer, así que sin priorización ni suavizado de ráfagas |
| Evita la manada atronadora: solo el líder espera en las fuentes | Se pierde el orden entre eventos de una misma fuente |
| Número de hilos acotado independientemente del número de conexiones | La promoción en sí necesita sincronización, lo que puede volverse un punto caliente |
| Funciona con cualquier demultiplexor que permita solo uno que espera | Más difícil de observar: no hay profundidad de cola que graficar |

La tensión central está entre la eficiencia bruta y la flexibilidad. Quitar la cola quita sus costes y también sus beneficios: el búfer que absorbe ráfagas, el lugar para medir el trabajo acumulado y el desacoplamiento que permite afinar las dos mitades por separado. Elige líder/seguidores cuando hayas medido que el traspaso importa, y mitad síncrono, mitad asíncrono en los demás casos.

## Notas de implementación

- **Promueve antes de procesar, siempre.** Si el líder procesa primero, el patrón se colapsa en un solo hilo haciendo todo el trabajo.
- **Pasa el liderazgo directamente.** Marca al nuevo líder como elegido dentro de `promoteNewLeader`, como hace el ejemplo dejando `leaderTaken` activado. Si no, un hilo que termina su trabajo puede tomar el liderazgo en el hueco y obtienes dos líderes.
- **Desactiva el descriptor mientras procesas.** Cuando el conjunto de descriptores es un demultiplexor sobre muchos sockets, el líder debe suspender el socket que está atendiendo (por ejemplo, con `EPOLLONESHOT`) para que el nuevo líder no vea otra vez el mismo evento de disponibilidad, y luego reactivarlo después de procesar.
- **Apaga pasando la estafeta.** Una bandera de detención más la promoción permiten que cada seguidor que espera despierte, vea la bandera, promueva al siguiente y salga.
- **Acota el pool a propósito.** Si cada hilo está procesando, nadie lidera y no se leen eventos. Dimensiona el pool para que, en el pico, por lo general al menos un hilo esté libre.

## Usos conocidos

- El object request broker CORBA de tiempo real TAO y el framework ACE proporcionan pools de hilos de líder/seguidores; ACE incluye un `ACE_TP_Reactor` que aplica el patrón a un Reactor.
- El artículo original de líder/seguidores motiva el patrón con los servidores de comunicación de primera línea de un sistema de procesamiento de transacciones en línea (OLTP) de alto volumen, la misma forma que la pasarela de órdenes de arriba.
- Muchos servidores de red de alto rendimiento que ejecutan una sola instancia de `epoll` compartida entre hilos worker usan un traspaso al estilo de líder/seguidores, a veces de forma implícita mediante `EPOLLEXCLUSIVE` o `EPOLLONESHOT`.

## Patrones relacionados

- [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/): la alternativa basada en colas; más simple y flexible, con un coste de traspaso por evento.
- [Reactor](../reactor/): demultiplexa y despacha eventos en un solo hilo; líder/seguidores deja que varios hilos compartan por turnos el conjunto de descriptores de un Reactor.
- [Proactor](../proactor/): con los completion ports, el sistema operativo hace el trabajo del líder de entregarle cada finalización a un hilo.
- [Pool de hilos](../pool-de-hilos/): líder/seguidores es un pool de hilos en el que los hilos buscan su propio trabajo en lugar de tomarlo de una cola.
- [Productor-consumidor](../productor-consumidor/): la forma que líder/seguidores evita deliberadamente.
- [Robo de trabajo](../robo-de-trabajo/): otra forma de reducir la contención de la cola, dándole a cada hilo su propia cola.
- [Objeto monitor](../objeto-monitor/): la forma habitual de implementar el protocolo de promoción con hilos reales.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> El capítulo 5 cubre Leader/Followers.
- Douglas C. Schmidt, Carlos O'Ryan, Michael Kircher, Irfan Pyarali y Frank Buschmann, «Leader/Followers: A Design Pattern for Efficient Multi-threaded I/O Demultiplexing and Dispatching», conferencia Pattern Languages of Programs (PLoP), 2000. <https://www.dre.vanderbilt.edu/~schmidt/PDF/lf.pdf>
- Douglas C. Schmidt y Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2002.
- Dan Kegel, «The C10K problem». <http://www.kegel.com/c10k.html>
- Proyecto Linux man-pages, «epoll(7)». <https://man7.org/linux/man-pages/man7/epoll.7.html>
- Wikipedia, «Thundering herd problem». <https://en.wikipedia.org/wiki/Thundering_herd_problem>
