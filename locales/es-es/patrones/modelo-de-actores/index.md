---
title: Modelo de actores
slug: modelo-de-actores
category: concurrency
kind: pattern
summary: Construye un sistema concurrente a partir de actores, cada uno dueño de un estado privado y un buzón, que interactúan solo enviándose mensajes asíncronos y procesan un mensaje a la vez.
aliases:
  - Actores
  - Actor Model
  - Actors
tags:
  - message-passing
  - isolation
  - distributed-systems
  - fault-tolerance
related:
  - procesos-secuenciales-comunicantes
  - objeto-activo
  - déjalo-fallar
  - árbol-de-supervisores
  - cola-de-actualización-singular
  - estado-mutable-compartido
  - futuro-y-promesa
  - fuente-de-eventos
---
# Modelo de actores

## Resumen

Un actor es una unidad de cómputo con estado privado, una dirección y un buzón. Los actores nunca comparten memoria; se envían mensajes asíncronos, y cada actor procesa su buzón un mensaje a la vez. Como solo el actor toca su propio estado, y solo de forma secuencial, desaparece toda una clase de errores de bloqueo, y el mismo modelo de programación se extiende desde un proceso hasta un clúster de máquinas.

## También conocido como

Actores (Actors). Erlang y Elixir los llaman procesos, Microsoft Orleans llama a su variante «grains» o actores virtuales, y algunas plataformas (Cloudflare Durable Objects, los actores de Dapr) ofrecen unidades parecidas a actores bajo sus propios nombres.

## Intención

Hacer segura la concurrencia reemplazando el [Estado mutable compartido](../estado-mutable-compartido/) y los candados con dueños de estado aislados y de un solo hilo que se comunican solo mediante mensajes, para que el sistema escale horizontalmente y contenga los fallos de forma natural.

## Problema

Considera un servicio de inventario durante una venta relámpago. Cientos de solicitudes de checkout por segundo intentan reservar los mismos pocos SKUs. La primera versión es una función asíncrona ordinaria:

```typescript
async function reserve(sku: string, quantity: number): Promise<boolean> {
  const stock = await db.getAvailable(sku);
  if (stock < quantity) return false;
  await db.setAvailable(sku, stock - quantity); // another request may have read the same stock
  return true;
}
```

Dos solicitudes leen «quedan 3» en el mismo momento, ambas deciden que pueden proceder, y ambas escriben «quedan 2». La tienda ahora vendió cuatro teteras que no tiene. Esto es una [actualización perdida](https://en.wikipedia.org/wiki/Lost_update), y pasa incluso en Node.js de un solo hilo, porque cada `await` es un punto donde otra solicitud puede ejecutarse.

Las correcciones habituales tienen costes. Un candado de fila de la base de datos serializa las solicitudes, pero retiene una conexión por cada solicitud en espera y se interbloquea cuando un pedido reserva dos SKUs en orden opuesto a otro. Un candado distribuido agrega un viaje redondo por la red y un modo de fallo nuevo. Los reintentos optimistas se atascan justo bajo la contención que crea una venta relámpago. Y ninguno de ellos ayuda con el siguiente requisito: mantener en memoria las reservas de cada SKU por velocidad, repartidas entre varias máquinas, y sobrevivir a la caída de una de ellas.

## Contexto y fuerzas

- **El estado está caliente y disputado.** Un número pequeño de entidades (un SKU popular, una sala de chat, un lobby de juego, una cuenta bancaria) recibe la mayor parte del tráfico.
- **Los candados se componen mal.** El código que toma dos candados puede interbloquearse, y el código que olvida uno corrompe los datos.
- **El código secuencial es fácil de razonar.** Las personas desarrolladoras aciertan con «revisar, luego actuar» cuando nada más puede ejecutarse en medio.
- **Los sistemas se quedan chicos en una sola máquina.** Quieres el mismo modelo sea que la otra parte esté en el mismo proceso o en otro nodo, lo que es la [transparencia de ubicación](https://en.wikipedia.org/wiki/Location_transparency).
- **Los fallos deberían quedarse locales.** Un error disparado por el pedido de un cliente no debería tumbar el estado de todos los demás clientes.
- **Los mensajes son asíncronos.** Quien envía y espera cada respuesta pierde la mayor parte del beneficio, y aun así muchas interacciones son por naturaleza de solicitud-respuesta.

## Solución

Modela el sistema como una población de actores. Carl Hewitt, Peter Bishop y Richard Steiger introdujeron el modelo en 1973, y el libro de 1986 de Gul Agha le dio una base formal. En respuesta a un mensaje, un actor solo puede hacer tres cosas:

1. Enviar un número finito de mensajes a actores cuyas direcciones conoce.
2. Crear un número finito de actores nuevos.
3. Decidir cómo procesará el siguiente mensaje, lo que en la práctica significa actualizar su estado privado.

Todo lo demás se desprende de esa regla. El estado de un actor solo se alcanza a través de su buzón, y el actor procesa un mensaje a la vez, así que nunca hay un segundo hilo ni una segunda solicitud en curso dentro de él. La exclusión mutua viene de la estructura, no de los candados. Quienes envían no esperan: `tell` deja el mensaje en el buzón y retorna. Cuando se necesita una respuesta, la solicitud lleva una dirección de respuesta, y quien llama típicamente la envuelve en un futuro según el patrón [Futuro y promesa](../futuro-y-promesa/), con un auxiliar que a menudo se llama `ask`.

Los participantes son:

- **Actor**: estado privado más un comportamiento que procesa un mensaje.
- **Buzón**: una cola de mensajes que esperan al actor.
- **Referencia de actor (dirección)**: el único descriptor que tiene el resto del código; admite enviar y nada más.
- **Sistema de actores (entorno de ejecución)**: crea actores, los planifica sobre hilos, enruta los mensajes y, en los entornos de ejecución distribuidos, coloca a los actores en los nodos.
- **Supervisor**: un actor padre o una política del entorno de ejecución que decide qué pasa cuando un actor falla, típicamente reiniciándolo con estado fresco, como en [Déjalo fallar](../déjalo-fallar/) y el [Árbol de supervisores](../árbol-de-supervisores/).

Los entornos de ejecución típicos garantizan que los mensajes de un remitente a un receptor lleguen en el orden en que se enviaron, y nada más fuerte. La entrega entre máquinas es como máximo una vez a menos que tú agregues los acuses de recibo y los reintentos.

## Estructura

```mermaid
flowchart LR
    C1[Checkout request A] -- reserve --> MB
    C2[Checkout request B] -- reserve --> MB
    C3[Restock job] -- restock --> MB
    subgraph A[Actor: inventory/KETTLE-01]
        MB[(Mailbox)] --> B[Behavior: one message at a time]
        B --> S[(Private state: available, reservations)]
    end
    B -- reply --> C1
    B -- reply --> C2
    SUP[Supervisor] -. restarts on failure .-> A
```

Muchos remitentes dejan mensajes en un buzón de forma concurrente, y esa es la única estructura compartida. El actor vacía el buzón de forma secuencial, lee y escribe su estado privado, y responde enviando mensajes de vuelta. Si procesar un mensaje lanza un error, el supervisor reemplaza el estado del actor con una instancia fresca en lugar de dejar que un estado a medio actualizar atienda el siguiente mensaje.

## Ejemplo

El siguiente entorno de ejecución de actores mínimo basta para mostrar lo esencial: direcciones, buzones, procesamiento secuencial incluso a través de `await`, buzones acotados con un camino de cartas muertas, una política de supervisión de reiniciar ante un fallo y un auxiliar `ask` para la solicitud-respuesta.

```typescript
export interface ActorRef<M> {
  readonly address: string;
  tell(message: M): void;
}

export interface Actor<M> {
  receive(message: M, self: ActorRef<M>): void | Promise<void>;
}

class Mailbox<M> implements ActorRef<M> {
  private readonly queue: M[] = [];
  private draining = false;
  private actor: Actor<M>;

  constructor(
    readonly address: string,
    private readonly create: () => Actor<M>,
    private readonly system: ActorSystem,
    private readonly capacity: number,
  ) {
    this.actor = create();
  }

  tell(message: M): void {
    if (this.queue.length >= this.capacity) {
      this.system.deadLetter(this.address, message);
      return;
    }
    this.queue.push(message);
    if (!this.draining) {
      this.draining = true;
      queueMicrotask(() => void this.drain());
    }
  }

  private async drain(): Promise<void> {
    while (this.queue.length > 0) {
      const message = this.queue.shift() as M;
      try {
        await this.actor.receive(message, this); // the next message waits, even across awaits
      } catch (error) {
        this.system.reportFailure(this.address, error);
        this.actor = this.create(); // supervision: discard possibly corrupt state
      }
    }
    this.draining = false;
  }
}

export class ActorSystem {
  private readonly actors = new Map<string, ActorRef<unknown>>();

  spawn<M>(address: string, create: () => Actor<M>, capacity = 10_000): ActorRef<M> {
    if (this.actors.has(address)) throw new Error(`Actor ${address} already exists`);
    const ref = new Mailbox<M>(address, create, this, capacity);
    this.actors.set(address, ref);
    return ref;
  }

  lookup<M>(address: string): ActorRef<M> | undefined {
    return this.actors.get(address) as ActorRef<M> | undefined;
  }

  deadLetter(address: string, message: unknown): void {
    console.warn(`dead letter for ${address}`, message);
  }

  reportFailure(address: string, error: unknown): void {
    console.error(`actor ${address} failed; restarting`, error);
  }
}

export type ReplyTo<R> = (reply: R) => void;

export function ask<M, R>(target: ActorRef<M>, build: (replyTo: ReplyTo<R>) => M, timeoutMs = 1_000): Promise<R> {
  const { promise, resolve, reject } = Promise.withResolvers<R>();
  const timer = setTimeout(() => reject(new Error(`ask to ${target.address} timed out`)), timeoutMs);
  target.tell(build((reply) => {
    clearTimeout(timer);
    resolve(reply);
  }));
  return promise;
}
```

Ahora el actor de inventario. Fíjate en que espera una escritura durable al diario en mitad de una reserva, exactamente donde la función simple de arriba falló. El buzón garantiza que ningún otro mensaje para este SKU se procese hasta que la escritura termine y el estado se actualice.

```typescript
type ReserveResult =
  | { ok: true; remaining: number }
  | { ok: false; reason: "insufficient-stock" | "duplicate-order" };

type InventoryMessage =
  | { type: "reserve"; orderId: string; quantity: number; replyTo: ReplyTo<ReserveResult> }
  | { type: "release"; orderId: string }
  | { type: "restock"; quantity: number };

interface ReservationJournal {
  append(entry: { sku: string; orderId: string; delta: number }): Promise<void>;
}

class SkuInventory implements Actor<InventoryMessage> {
  private readonly reservations = new Map<string, number>();

  constructor(
    private readonly sku: string,
    private available: number,
    private readonly journal: ReservationJournal,
  ) {}

  async receive(message: InventoryMessage): Promise<void> {
    switch (message.type) {
      case "reserve": {
        if (this.reservations.has(message.orderId)) {
          return message.replyTo({ ok: false, reason: "duplicate-order" });
        }
        if (this.available < message.quantity) {
          return message.replyTo({ ok: false, reason: "insufficient-stock" });
        }
        await this.journal.append({ sku: this.sku, orderId: message.orderId, delta: -message.quantity });
        this.available -= message.quantity;
        this.reservations.set(message.orderId, message.quantity);
        return message.replyTo({ ok: true, remaining: this.available });
      }
      case "release": {
        const quantity = this.reservations.get(message.orderId);
        if (quantity === undefined) return;
        await this.journal.append({ sku: this.sku, orderId: message.orderId, delta: quantity });
        this.reservations.delete(message.orderId);
        this.available += quantity;
        return;
      }
      case "restock":
        this.available += message.quantity;
        return;
    }
  }
}
```

Cinco personas compran en carrera por tres teteras. No aparece ningún candado en ningún lado, y exactamente tres reservas tienen éxito:

```typescript
declare const journal: ReservationJournal;
declare function loadAvailable(sku: string): number; // from the last snapshot plus journal

const system = new ActorSystem();
const kettle = system.spawn<InventoryMessage>(
  "inventory/KETTLE-01",
  () => new SkuInventory("KETTLE-01", loadAvailable("KETTLE-01"), journal),
);

const results = await Promise.all(
  ["o-101", "o-102", "o-103", "o-104", "o-105"].map((orderId) =>
    ask<InventoryMessage, ReserveResult>(kettle, (replyTo) => ({ type: "reserve", orderId, quantity: 1, replyTo })),
  ),
);

console.log(results.filter((r) => r.ok).length); // 3
```

La fábrica que se pasa a `spawn` también es el camino de recuperación: cuando el actor falla, el entorno de ejecución la llama de nuevo, y la instancia nueva recarga su estado desde el diario, que es donde los actores y la [Fuente de eventos](../fuente-de-eventos/) encajan de forma natural.

## Cuándo usarlo

- Muchas entidades independientes (cuentas, carritos, dispositivos, sesiones de juego, salas de chat) reciben cada una un flujo de comandos y necesitan un estado consistente por entidad.
- La contención se concentra en unas cuantas entidades calientes, y quieres serialización por entidad sin un candado global.
- El sistema debe escalar entre máquinas, y quieres el mismo modelo de programación en local y en remoto.
- Los fallos deberían aislarse y recuperarse automáticamente reiniciando el componente afectado.
- La carga de trabajo es guiada por eventos por naturaleza: los mensajes de personas usuarias, dispositivos u otros servicios disparan cambios de estado y más mensajes.

## Cuándo no usarlo

- El problema es paralelismo de datos sobre un array o un conjunto de datos grande. Usa la [Bifurcación-unión](../bifurcación-unión/) o una colección paralela; los actores agregan el coste de los mensajes sin ayudar.
- Una operación necesita un cambio atómico entre muchas entidades. Los actores solo dan consistencia por actor; los invariantes entre actores necesitan una [Saga](../saga/) o un almacén transaccional.
- Tu sistema es un servicio CRUD directo de solicitud-respuesta sobre una base de datos que ya gestiona bien la concurrencia.
- Necesitas solicitud-respuesta estricta en todos lados. Si cada mensaje va seguido de un `ask` que bloquea a quien llama, construiste llamadas a procedimientos remotos lentas con pasos extra.
- El equipo no puede invertir en las herramientas de depuración y observabilidad que requieren los flujos de mensajes asíncronos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No hay candados alrededor del estado del actor; las carreras sobre ese estado son imposibles por construcción | Cada actor es un punto de serialización y puede volverse un cuello de botella |
| Un solo modelo desde un proceso hasta un clúster | Los flujos asíncronos son más difíciles de seguir y depurar que las pilas de llamadas |
| Los fallos se contienen y los supervisores las recuperan | No hay consistencia global; los invariantes entre varios actores necesitan protocolos extra |
| Encaja de forma natural con el estado por entidad, guardado en memoria por velocidad | Los buzones sin límite esconden la sobrecarga hasta que se acaba la memoria |
| El rendimiento por entidad es fácil de estimar, ya que un actor procesa un mensaje a la vez | El orden de los mensajes solo se garantiza por cada par de remitente y receptor |

La tensión central está entre el aislamiento y la coordinación. El aislamiento es lo que hace seguros y escalables a los actores: cada uno es un pequeño programa secuencial con su propio estado. Cada requisito que abarca varios actores tira en sentido contrario y debe cumplirse con protocolos explícitos, como solicitud-respuesta, sagas o consenso. Los actores funcionan mejor cuando eliges sus fronteras a lo largo de las líneas donde tu dominio ya tiene consistencia independiente, típicamente un actor por agregado o entidad, para que la mayoría de los mensajes necesiten un solo actor para ser correctos.

## Notas de implementación

- **Acota los buzones.** Un buzón sin límite convierte la sobrecarga en crecimiento de memoria y latencia. Acótalo, y decide qué pasa cuando está lleno: mandarlo a cartas muertas, rechazar al remitente o aplicar [Contrapresión](../contrapresión/).
- **Nunca bloquees dentro de un actor.** Una pausa síncrona o una llamada de E/S bloqueante detiene cada mensaje detrás de ella. En los entornos de ejecución que planifican muchos actores sobre pocos hilos, también detiene a otros actores.
- **Cuidado con los awaits.** El ejemplo mantiene ocupado al actor a través de `await`, que es el comportamiento seguro por defecto. Algunos entornos de ejecución en cambio permiten que un actor procese otros mensajes mientras espera («reentrada»); eso mejora el rendimiento y reintroduce intercalados sobre los que debes razonar.
- **Envía mensajes inmutables.** Si un mensaje lleva un objeto mutable que el remitente sigue cambiando, tienes estado compartido otra vez.
- **Haz idempotentes los mensajes.** Los entornos de ejecución de actores distribuidos pueden entregar como máximo una vez o al menos una vez; lleva un identificador de pedido o de solicitud, como hace `orderId` arriba, para que los reintentos sean inofensivos.
- **Elige la identidad con cuidado.** Los entornos de ejecución de actores virtuales como Orleans activan un actor bajo demanda por identidad, lo que elimina la gestión explícita del ciclo de vida. Los entornos de ejecución clásicos te exigen crear, ubicar y detener a los actores tú mismo.
- **Prueba los actores como máquinas de estados.** Dale una secuencia de mensajes a una sola instancia de actor y verifica las respuestas y el estado; la garantía secuencial hace deterministas estas pruebas.

## Usos conocidos

- Erlang y Elixir sobre la máquina virtual BEAM, donde los procesos ligeros, los buzones, los enlaces y los supervisores de OTP son el núcleo del lenguaje. Ericsson construyó conmutadores de telecomunicaciones sobre ella, y WhatsApp construyó su backend de mensajería sobre Erlang.
- Akka, el kit de herramientas de actores para la JVM, usado en servicios de Scala y Java.
- Microsoft Orleans, que introdujo los actores virtuales para .NET y se usó en los servicios en línea de Halo.
- Proto.Actor para Go, .NET y Kotlin, y el bloque de construcción de actores de Dapr.
- Ray, que ofrece actores para cargas de trabajo distribuidas de Python con estado.
- Cloudflare Durable Objects, objetos con estado de un solo hilo que se direccionan por identidad.

## Patrones relacionados

- [Procesos secuenciales comunicantes](../procesos-secuenciales-comunicantes/): también es paso de mensajes, pero los procesos son anónimos y hablan a través de canales con nombre, normalmente con entrega síncrona; los actores tienen nombre y envían de forma asíncrona a buzones.
- [Objeto activo](../objeto-activo/): un objeto cuyas llamadas a métodos se encolan y se ejecutan en su propio hilo, devolviendo futuros; un pariente orientado a objetos de un actor individual.
- [Déjalo fallar](../déjalo-fallar/): la filosofía de gestión de errores que la supervisión de actores hace práctica.
- [Árbol de supervisores](../árbol-de-supervisores/): organiza a los actores en jerarquías que reinician a los hijos que fallan.
- [Cola de actualización singular](../cola-de-actualización-singular/): una cola y un hilo que actualizan el estado, la misma idea aplicada a un solo componente.
- [Estado mutable compartido](../estado-mutable-compartido/): el problema que eliminan los actores.
- [Futuro y promesa](../futuro-y-promesa/): la forma habitual de esperar la respuesta de un actor.
- [Fuente de eventos](../fuente-de-eventos/): un diario durable a partir del cual un actor reiniciado reconstruye su estado.

## Referencias y lecturas adicionales

- Carl Hewitt, Peter Bishop y Richard Steiger, «A Universal Modular ACTOR Formalism for Artificial Intelligence», Proceedings of the 3rd International Joint Conference on Artificial Intelligence (IJCAI), 1973.
- Gul Agha, *Actors: A Model of Concurrent Computation in Distributed Systems*, MIT Press, 1986.
- Joe Armstrong, «Making reliable distributed systems in the presence of software errors», tesis doctoral, Royal Institute of Technology (KTH), Estocolmo, 2003.
- Joe Armstrong, *Programming Erlang: Software for a Concurrent World*, 2.ª edición, Pragmatic Bookshelf, 2013.
- Vaughn Vernon, *Reactive Messaging Patterns with the Actor Model*, Addison-Wesley, 2015.
- Philip A. Bernstein, Sergey Bykov, Alan Geller, Gabriel Kliot y Jorgen Thelin, «Orleans: Distributed Virtual Actors for Programmability and Scalability», informe técnico de Microsoft Research MSR-TR-2014-41, 2014.
- Microsoft, «Microsoft Orleans overview». <https://learn.microsoft.com/en-us/dotnet/orleans/overview>
- Documentación de Erlang/OTP, «Design Principles». <https://www.erlang.org/doc/system/design_principles.html>
- Documentación de Akka, «Introduction to Actors». <https://doc.akka.io/libraries/akka-core/current/typed/actors.html>
- Wikipedia, «Actor model». <https://en.wikipedia.org/wiki/Actor_model>
