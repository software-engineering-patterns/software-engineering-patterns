---
title: Reactor
slug: reactor
category: concurrency
kind: pattern
summary: Espera a muchas fuentes de eventos con un solo demultiplexor síncrono, y despacha cada evento listo al manejador registrado para él, todo en un solo hilo.
aliases:
  - Despachador
  - Notificador
  - Reactor
  - Dispatcher
  - Notifier
tags:
  - concurrency
  - event-driven
  - posa2
  - networking
  - io
related:
  - proactor
  - aceptador-conector
  - bucle-de-eventos
  - mitad-síncrono-mitad-asíncrono
  - líder-seguidores
  - observador
  - comando
---
# Reactor

## Resumen

Un reactor permite que un hilo sirva a muchas conexiones. El código de aplicación registra un manejador de eventos para cada fuente que le interesa (un socket que escucha, una conexión de cliente, un temporizador). El reactor espera a que cualquiera de ellas esté lista usando una sola llamada al sistema operativo, y luego llama al manejador correspondiente, que hace una pequeña cantidad de trabajo no bloqueante y retorna. El bucle se repite, así que se atiende a muchos clientes de forma concurrente sin un hilo por cliente.

## También conocido como

Despachador (Dispatcher) y Notificador (Notifier), ambos listados en POSA2. En el habla cotidiana, la gente a menudo solo dice «el bucle de eventos», aunque un [bucle de eventos](https://en.wikipedia.org/wiki/Event_loop) es el mecanismo más amplio y el reactor es una forma específica de estructurarlo.

## Intención

Permitir que una aplicación guiada por eventos demultiplexe y despache las solicitudes de servicio que le entregan uno o más clientes, esperando la disponibilidad de muchos descriptores a la vez e invocando el manejador registrado para cada descriptor listo.

## Problema

Un almacén opera unos cuantos cientos de escáneres de mano. Cada uno mantiene abierta una conexión TCP a un servicio de consulta de existencias y envía comandos de texto cortos: `STOCK SKU-1042`, `LOC SKU-1042`, `PING`. La mayor parte del tiempo una conexión está ociosa; una persona preparadora de pedidos escanea un artículo cada pocos segundos.

La primera versión creaba un hilo por conexión, y cada hilo se bloqueaba en `read`. Con trescientos escáneres eso significaba trescientos hilos, cada uno con su propia pila, casi todos dormidos, y un planificador cambiando constantemente entre ellos. Peor aún, la tabla de consulta era compartida, así que cada consulta tomaba un candado. Cuando el almacén agregó un segundo turno y más dispositivos, el uso de memoria y la contención de candados subieron con el número de conexiones aunque el trabajo real seguía siendo diminuto.

El trabajo por solicitud son microsegundos de CPU; la parte cara es esperar. Quieres algo que pueda esperar a las trescientas conexiones a la vez, notar cuál tiene datos y ejecutar solo el código para esa, sin dedicarle un hilo a cada una.

## Contexto y fuerzas

- **Muchas conexiones, poco trabajo cada una.** La mayoría de las conexiones están ociosas la mayor parte del tiempo, así que un hilo bloqueado por conexión es sobre todo memoria desperdiciada.
- **El sistema operativo puede esperar en muchos descriptores a la vez.** Llamadas como [select](https://en.wikipedia.org/wiki/Select_(Unix)), [epoll](https://en.wikipedia.org/wiki/Epoll) y [kqueue](https://en.wikipedia.org/wiki/Kqueue) indican cuáles de muchos descriptores están listos.
- **El código de aplicación no debería depender de esa API de bajo nivel.** Los servicios deberían escribirse como manejadores de «llegó una línea» o «se conectó un cliente», y deberían ser fáciles de agregar y quitar.
- **El código de un solo hilo es más fácil de hacer bien.** Si todos los manejadores se ejecutan en un hilo, el estado compartido no necesita candados.
- **Un manejador lento bloquea a todos.** Lo que sea que se ejecute en el hilo del reactor debe ser corto y nunca debe bloquearse.

## Solución

Separa la maquinaria genérica de espera y despacho de la gestión de eventos de la aplicación.

Los participantes son:

- **Descriptores**: recursos del sistema operativo que pueden producir eventos, como sockets, pipes y temporizadores.
- **Demultiplexor síncrono de eventos**: la llamada al sistema operativo que se bloquea hasta que uno o más descriptores están listos (`select`, `poll`, `epoll_wait`, `kevent`). Reporta disponibilidad, es decir, «una lectura no se bloquearía ahora», no trabajo completado.
- **Interfaz del manejador de eventos**: un contrato con un método gancho como `handleInput` que el reactor llama cuando el descriptor del manejador está listo.
- **Manejadores de eventos concretos**: los servicios de la aplicación. Un manejador aceptador acepta las conexiones nuevas y registra un manejador para cada una; un manejador de conexión lee un comando y escribe una respuesta.
- **Reactor** (llamado el despachador de iniciación en el artículo original de Schmidt): mantiene la tabla de manejadores registrados, ejecuta el bucle de eventos, llama al demultiplexor y despacha cada descriptor listo a su manejador.

Esto es la [inversión de control](https://en.wikipedia.org/wiki/Inversion_of_control) aplicada a la E/S: la aplicación no llama a `read` y espera; el reactor llama a la aplicación cuando leer no va a esperar.

## Estructura

```mermaid
sequenceDiagram
    participant App as Main program
    participant R as Reactor
    participant D as Demultiplexer (epoll)
    participant A as Acceptor handler
    participant H as Connection handler
    App->>R: register(acceptor, listening socket)
    App->>R: run()
    loop event loop
        R->>D: wait for ready handles
        D-->>R: listening socket ready
        R->>A: handleInput()
        A->>R: register(new connection handler)
        R->>D: wait for ready handles
        D-->>R: client socket ready
        R->>H: handleInput()
        H-->>R: return quickly
    end
```

El programa principal registra el aceptador y arranca el bucle. El reactor le pregunta al demultiplexor qué descriptores están listos. Cuando el socket que escucha está listo, el aceptador acepta al cliente y registra un manejador de conexión para él. Cuando un socket de cliente está listo, su manejador lee lo que esté disponible, procesa los comandos completos, escribe las respuestas y retorna. Todo ocurre en un hilo, un manejador a la vez.

## Ejemplo

Node.js ya es un reactor: libuv ejecuta el demultiplexor, y cada listener de `'data'` o `'connection'` es un manejador de eventos concreto. Para mostrar de forma explícita a los participantes, este ejemplo construye un reactor a nivel de aplicación encima de las notificaciones de disponibilidad de Node. El demultiplexor recolecta las señales de «listo» de los sockets que están en modo pausado, el reactor las despacha, y los manejadores leen solo lo que ya está en el búfer, así que ninguno espera nunca.

```typescript
import { createServer, type Server, type Socket } from "node:net";

type Handle = number;

interface EventHandler {
  readonly handle: Handle;
  handleInput(): void;
  handleClose(): void;
}

type Readiness = { handle: Handle; kind: "input" | "close" };

// The synchronous event demultiplexer: blocks (asynchronously) until something is ready.
class SocketDemultiplexer {
  private ready: Readiness[] = [];
  private wake: (() => void) | undefined;

  watchSocket(handle: Handle, socket: Socket): void {
    socket.pause();
    socket.on("readable", () => this.signal({ handle, kind: "input" }));
    socket.on("close", () => this.signal({ handle, kind: "close" }));
  }

  watchListener(handle: Handle, server: Server, pending: Socket[]): void {
    server.on("connection", (socket) => {
      pending.push(socket);
      this.signal({ handle, kind: "input" });
    });
  }

  async waitForEvents(): Promise<Readiness[]> {
    if (this.ready.length === 0) await new Promise<void>((resolve) => (this.wake = resolve));
    return this.ready.splice(0);
  }

  private signal(event: Readiness): void {
    this.ready.push(event);
    this.wake?.();
    this.wake = undefined;
  }
}

export class Reactor {
  private readonly handlers = new Map<Handle, EventHandler>();
  private nextHandle = 1;
  private running = false;

  constructor(readonly demux = new SocketDemultiplexer()) {}

  allocateHandle(): Handle {
    return this.nextHandle++;
  }

  register(handler: EventHandler): void {
    this.handlers.set(handler.handle, handler);
  }

  remove(handle: Handle): void {
    this.handlers.delete(handle);
  }

  async run(): Promise<void> {
    this.running = true;
    while (this.running) {
      for (const { handle, kind } of await this.demux.waitForEvents()) {
        const handler = this.handlers.get(handle);
        if (!handler) continue; // removed earlier in this batch
        try {
          if (kind === "input") handler.handleInput();
          else handler.handleClose();
        } catch (error) {
          console.error(`handler ${handle} failed`, error);
          this.remove(handle);
        }
      }
    }
  }

  stop(): void {
    this.running = false;
  }
}
```

Ahora los manejadores concretos. El aceptador convierte las conexiones nuevas en manejadores de conexión registrados. El manejador de conexión analiza los comandos delimitados por saltos de línea a partir de los bytes que estén en el búfer, y guarda las líneas parciales para la siguiente vez.

```typescript
class StockLookupHandler implements EventHandler {
  private partial = "";

  constructor(
    readonly handle: Handle,
    private readonly socket: Socket,
    private readonly reactor: Reactor,
    private readonly stock: ReadonlyMap<string, { onHand: number; bin: string }>,
  ) {}

  handleInput(): void {
    let chunk: Buffer | null;
    while ((chunk = this.socket.read() as Buffer | null) !== null) {
      this.partial += chunk.toString("utf8");
    }
    const lines = this.partial.split("\n");
    this.partial = lines.pop() ?? "";
    for (const line of lines) this.socket.write(this.reply(line.trim()) + "\n");
  }

  handleClose(): void {
    this.reactor.remove(this.handle);
  }

  private reply(command: string): string {
    const [verb, sku] = command.split(/\s+/);
    if (verb === "PING") return "PONG";
    const item = sku ? this.stock.get(sku) : undefined;
    if (!item) return `ERR unknown sku ${sku ?? ""}`.trim();
    if (verb === "STOCK") return `OK ${sku} ${item.onHand}`;
    if (verb === "LOC") return `OK ${sku} ${item.bin}`;
    return `ERR unknown command ${verb}`;
  }
}

class Acceptor implements EventHandler {
  private readonly pending: Socket[] = [];

  constructor(
    readonly handle: Handle,
    server: Server,
    private readonly reactor: Reactor,
    private readonly stock: ReadonlyMap<string, { onHand: number; bin: string }>,
  ) {
    reactor.demux.watchListener(handle, server, this.pending);
  }

  handleInput(): void {
    for (const socket of this.pending.splice(0)) {
      const handle = this.reactor.allocateHandle();
      this.reactor.demux.watchSocket(handle, socket);
      this.reactor.register(new StockLookupHandler(handle, socket, this.reactor, this.stock));
    }
  }

  handleClose(): void {
    this.reactor.remove(this.handle);
  }
}
```

Conectándolo todo:

```typescript
const stock = new Map([
  ["SKU-1042", { onHand: 37, bin: "A-03-2" }],
  ["SKU-2210", { onHand: 0, bin: "C-11-4" }],
]);

const reactor = new Reactor();
const server = createServer({ pauseOnConnect: true }).listen(7070);
reactor.register(new Acceptor(reactor.allocateHandle(), server, reactor, stock));

process.on("SIGTERM", () => {
  reactor.stop();
  server.close();
});

await reactor.run();
```

Fíjate en que el mapa de existencias lo comparten todas las conexiones sin un candado, porque cada manejador se ejecuta en el hilo del reactor, uno a la vez. Fíjate también en lo que los manejadores no deben hacer: una lectura síncrona de archivo, una expresión regular lenta o un bucle ocupado dentro de `handleInput` congelaría cada escáner del almacén.

## Cuándo usarlo

- Un servidor atiende muchas conexiones que están ociosas la mayor parte del tiempo, y el trabajo por evento es corto.
- Quieres evitar el coste de memoria y de planificación de un hilo por conexión, en el espíritu del [problema C10k](https://en.wikipedia.org/wiki/C10k_problem).
- Quieres que los manejadores compartan estado sin candados ejecutándolos todos en un hilo.
- El sistema operativo ofrece una API de disponibilidad eficiente (`epoll`, `kqueue`) y sockets no bloqueantes.
- Necesitas agregar, quitar y reemplazar servicios en tiempo de ejecución registrando y quitando manejadores.

## Cuándo no usarlo

- Los manejadores deben hacer cálculos largos o llamar a bibliotecas bloqueantes. Saca ese trabajo del hilo del reactor con [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/), o todo el servidor se detiene.
- El sistema operativo ofrece E/S eficiente basada en finalización, como hace Windows con los I/O completion ports. Un [Proactor](../proactor/) encaja directamente con ese modelo en lugar de emular la disponibilidad.
- Necesitas usar cada núcleo para procesar solicitudes. Un solo reactor usa uno; ejecuta un reactor por núcleo, o deja que varios hilos compartan uno con [Líder/seguidores](../líder-seguidores/).
- El número de conexiones es pequeño y cada una hace trabajo pesado y secuencial. Un hilo por conexión es más simple de escribir y depurar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un hilo sirve a miles de conexiones casi siempre ociosas | Cualquier manejador lento o bloqueante detiene todas las conexiones |
| No se necesitan candados para el estado compartido entre manejadores | Usa un núcleo a menos que ejecutes varios reactores |
| Separación limpia entre el despacho genérico y los servicios de la aplicación | Los manejadores deben escribirse como máquinas de estados no bloqueantes que guardan la entrada parcial |
| Los manejadores pueden registrarse y quitarse en tiempo de ejecución | El flujo de control está invertido y es más difícil de seguir en un depurador |
| Coste extra por evento predecible y bajo | La equidad depende de que los manejadores hagan una cantidad acotada de trabajo por llamada |

La tensión central está entre la escalabilidad y la disciplina que exige. El reactor escala porque nunca espera a ningún cliente en particular, y se mantiene correcto solo mientras ningún manejador espere tampoco. Cada llamada a una biblioteca dentro de un manejador tiene que revisarse en busca de bloqueos escondidos. Cuando esa disciplina es demasiado costosa para una parte del trabajo, empuja ese trabajo a una capa separada en lugar de relajar la regla.

## Notas de implementación

- **Lee hasta que el socket se bloquearía, y luego retorna.** Con demultiplexores disparados por flanco (`EPOLLET`), parar antes significa que puede que no se te notifique de nuevo. El ejemplo vacía `socket.read()` hasta que devuelve `null`.
- **Guarda la entrada parcial por conexión.** Los bytes llegan en trozos arbitrarios; un comando puede quedar dividido entre dos eventos.
- **Acota el trabajo por despacho.** Un cliente que envía una ráfaga enorme no debería dejar sin turno a los demás. Procesa un número limitado de comandos y luego devuelve el control al bucle.
- **Gestiona también las escrituras.** El ejemplo ignora por brevedad la contrapresión en `socket.write`. Un manejador de producción vigila la disponibilidad para escribir (en Node, el evento `'drain'`) y deja de leer cuando el búfer de salida está lleno.
- **Quita los manejadores con cuidado.** Un manejador puede quitarse mientras todavía hay eventos para él en el lote actual; el reactor debe saltárselos, como hace `run`.
- **Los temporizadores pertenecen al reactor.** Los reactores reales también gestionan los tiempos de espera, calculando el tiempo de espera del demultiplexor a partir del temporizador más cercano.
- **Prueba los manejadores sin sockets.** Alimenta `handleInput` desde un socket falso que devuelve trozos guionizados, incluidas líneas divididas y fusionadas.

## Usos conocidos

- Node.js y libuv, donde el bucle de eventos sondea con `epoll`, `kqueue` o event ports y ejecuta callbacks de JavaScript como manejadores.
- Nginx, que ejecuta un número pequeño de procesos worker, cada uno con su propio bucle de eventos.
- Redis, que atiende a los clientes desde un bucle de eventos de un solo hilo construido sobre su propia pequeña biblioteca de eventos.
- Netty y el `Selector` de Java NIO, donde un grupo de bucles de eventos de hilos reactor despacha a los manejadores de canal.
- `asyncio` de Python y el framework Twisted, cuyo objeto de bucle central se llama literalmente reactor en Twisted.
- El framework de C++ ACE, cuyo `ACE_Reactor` es la implementación de referencia del trabajo de Schmidt.

## Patrones relacionados

- [Proactor](../proactor/): la contraparte basada en finalización; el sistema operativo realiza la E/S y notifica cuando termina, en lugar de notificar cuando puede empezar.
- [Aceptador-conector](../aceptador-conector/): separa el establecimiento de las conexiones de su atención; el aceptador de arriba es una instancia simple.
- [Bucle de eventos](../bucle-de-eventos/): el mecanismo de tiempo de ejecución alrededor del cual se construye un reactor.
- [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/): usa un reactor como su capa asíncrona y le entrega el trabajo pesado a los hilos.
- [Líder/seguidores](../líder-seguidores/): permite que varios hilos se turnen para ejecutar el demultiplexor de un reactor.
- [Observador](../observador/): los manejadores se suscriben a eventos, aunque un reactor despacha cada evento a exactamente un manejador y es dueño de la espera.
- [Comando](../comando/): cada manejador registrado es, en efecto, un comando atado a un descriptor.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> El capítulo 3 cubre Reactor.
- Douglas C. Schmidt, «Reactor: An Object Behavioral Pattern for Demultiplexing and Dispatching Handles for Synchronous Events», en *Pattern Languages of Program Design*, editado por James Coplien y Douglas C. Schmidt, Addison-Wesley, 1995. <https://www.dre.vanderbilt.edu/~schmidt/PDF/reactor-siemens.pdf>
- Douglas C. Schmidt y Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2002.
- Dan Kegel, «The C10K problem». <http://www.kegel.com/c10k.html>
- Documentación de libuv, «Design overview». <https://docs.libuv.org/en/v1.x/design.html>
- Oracle, API de Java SE 21, «Selector». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/nio/channels/Selector.html>
- Node.js, «The Node.js Event Loop». <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- Wikipedia, «Reactor pattern». <https://en.wikipedia.org/wiki/Reactor_pattern>
