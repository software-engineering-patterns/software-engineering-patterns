---
title: Cola de actualización singular
slug: cola-de-actualización-singular
category: distributed-systems
kind: pattern
summary: Canaliza cada cambio a una pieza de estado a través de una cola que procesa un solo worker, para que las actualizaciones ocurran una a la vez, en orden, sin candados.
aliases:
  - Cola de actualización de un solo hilo
  - Escritor único
  - Singular Update Queue
  - Single-threaded update queue
  - Single writer
tags:
  - distributed-systems
  - concurrency
  - ordering
  - state-management
related:
  - modelo-de-actores
  - bucle-de-eventos
  - objeto-activo
  - productor-consumidor
  - registro-de-escritura-anticipada
  - lote-de-solicitudes
  - lista-de-espera-de-solicitudes
  - contrapresión
---
# Cola de actualización singular

## Resumen

Una cola de actualización singular serializa todos los cambios a algún estado poniéndolos en una cola que consume exactamente un worker. Muchos clientes pueden enviar actualizaciones de forma concurrente, pero el worker las aplica una tras otra, en el orden de envío, y completa el futuro de cada cliente cuando su actualización termina. Obtienes la seguridad de un candado y un orden predecible, sin bloquear a quienes llaman y sin contención de candados.

## También conocido como

Cola de actualización de un solo hilo (single-threaded update queue), escritor único (single writer). El catálogo de Joshi la llama Singular Update Queue. El principio del escritor único, como lo describe Martin Thompson, es la misma idea vista desde el lado del rendimiento.

## Intención

Hacer seguras y ordenadas las actualizaciones al estado compartido procesándolas de forma secuencial en un solo camino de ejecución, mientras se permite que quienes llaman envíen trabajo de forma asíncrona y se mantienen libres los hilos que llaman (o el bucle de eventos).

## Problema

Un servicio de monedero guarda en memoria los saldos de los clientes y hace durable cada cambio anexándolo a un [Registro de escritura anticipada](../registro-de-escritura-anticipada/) antes de confirmarlo. El manejador de un cargo es así: lee el saldo, revisa que cubra el importe, anexa un registro de «cargado» al registro y luego actualiza el saldo.

El servicio se ejecuta en Node.js, que es de un solo hilo, así que el equipo supuso que no podía haber una condición de carrera. Hay una. El anexado al registro es asíncrono, y mientras un cargo espera su escritura a disco, el bucle de eventos ejecuta otro cargo para el mismo monedero. Ambos leen un saldo de 100, ambos deciden que un cargo de 80 está bien, ambos anexan, y el monedero termina en menos 60. En un servidor multihilo, el mismo error aparece sin ningún `await`, solo porque dos hilos se intercalan.

La solución habitual es un candado por monedero. Los candados funcionan, pero traen sus propios problemas: quienes llaman se bloquean o deben encolarse por su cuenta, retener un candado durante la E/S a disco alarga la contención, dos candados tomados en distinto orden se interbloquean, y el orden en que quienes esperan adquieren el candado a menudo no está especificado. El registro, mientras tanto, necesita las entradas en un orden bien definido para que reproducirlo después de una caída reconstruya exactamente los mismos saldos.

## Contexto y fuerzas

- **Productores concurrentes.** Las solicitudes llegan a la vez por muchas conexiones, hilos o tareas asíncronas.
- **Las invariantes abarcan lecturas y escrituras.** «El saldo nunca es negativo» requiere que la revisión y la escritura ocurran sin nada más en medio.
- **El orden debe ser determinista.** Un registro de escritura anticipada, una máquina de estados replicada o una pista de auditoría necesitan un solo orden total de las actualizaciones.
- **Quienes llaman no deberían bloquearse.** En un bucle de eventos, bloquear detiene todo; en un pool de hilos, los hilos bloqueados son capacidad desperdiciada.
- **Los candados son difíciles de hacer bien.** El orden de los candados, su granularidad y su alcance a través de fronteras asíncronas son fuentes clásicas de errores.
- **Un worker es un techo de rendimiento.** El procesamiento secuencial limita el rendimiento a lo que puede hacer un worker, así que cada actualización debe ser corta, o la parte lenta debe agruparse en lotes.

## Solución

Dale al estado un solo dueño: un worker que es el único código autorizado para modificarlo. Cada quien llama y quiere cambiar el estado envuelve el cambio como una solicitud, la pone en la cola del dueño y recibe un futuro (en TypeScript, una `Promise`) para el resultado. El worker saca las solicitudes de la cola una a la vez, aplica cada una al estado y completa su futuro.

Los participantes son:

- **Clientes**: envían solicitudes de actualización y esperan sus resultados. Nunca tocan el estado directamente.
- **Cola**: un búfer de solicitudes primero en entrar, primero en salir, acotado para que una avalancha de solicitudes se vuelva [Contrapresión](../contrapresión/) en lugar de un crecimiento de memoria sin límite.
- **Worker**: el único consumidor. Ejecuta en orden el manejador de actualización de cada solicitud. Solo el worker muta el estado.
- **Estado**: los datos que se protegen, como saldos en memoria, un registro o los metadatos de un clúster.
- **Finalización**: un futuro o callback por solicitud, que el worker resuelve con el resultado.

Como solo un worker toca el estado, ninguna actualización puede observar otra actualización a medio terminar, y el orden de la cola es el orden de las actualizaciones. Esta es la disposición [productor-consumidor](https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem) con exactamente un consumidor, y la misma idea está en la base del buzón del [Modelo de actores](../modelo-de-actores/) y de un [Bucle de eventos](../bucle-de-eventos/).

Un refinamiento útil es dejar que el worker drene todo lo que está encolado en ese momento, lo aplique y luego haga un paso costoso (un vaciado del registro) para todo el grupo antes de completar todos sus futuros. Eso es el [Lote de solicitudes](../lote-de-solicitudes/) del lado del servidor, también conocido como confirmación en grupo.

## Estructura

```mermaid
flowchart LR
    C1[Client 1] -->|submit| Q[(Bounded FIFO queue)]
    C2[Client 2] -->|submit| Q
    C3[Client 3] -->|submit| Q
    Q -->|take one at a time| W[Single worker]
    W -->|apply| S[(State and write-ahead log)]
    W -.->|resolve future| C1
    W -.->|resolve future| C2
    W -.->|resolve future| C3
```

Los clientes envían de forma concurrente y de inmediato reciben un futuro. La cola fija un orden. El único worker aplica cada solicitud al estado, incluida cualquier escritura durable, y luego resuelve el futuro correspondiente. Los clientes nunca compiten entre sí, porque ninguno de ellos toca el estado.

## Ejemplo

La cola de abajo serializa manejadores asíncronos. Es genérica, acotada y drena las solicitudes en grupos para que el manejador pueda vaciar el registro una vez por grupo.

```typescript
export class QueueFullError extends Error {
  constructor() {
    super("update queue is full");
    this.name = "QueueFullError";
  }
}

interface Item<Req, Res> {
  request: Req;
  resolve: (result: Res) => void;
  reject: (error: Error) => void;
}

export class SingularUpdateQueue<Req, Res> {
  private readonly items: Item<Req, Res>[] = [];
  private running = false;

  constructor(
    // Applies a group of requests in order and returns one outcome per request.
    private readonly handleGroup: (requests: Req[]) => Promise<(Res | Error)[]>,
    private readonly capacity = 10_000,
    private readonly maxGroupSize = 256,
  ) {}

  submit(request: Req): Promise<Res> {
    if (this.items.length >= this.capacity) return Promise.reject(new QueueFullError());
    return new Promise<Res>((resolve, reject) => {
      this.items.push({ request, resolve, reject });
      if (!this.running) void this.run();
    });
  }

  private async run(): Promise<void> {
    this.running = true;
    try {
      while (this.items.length > 0) {
        const group = this.items.splice(0, this.maxGroupSize);
        try {
          const outcomes = await this.handleGroup(group.map((i) => i.request));
          group.forEach((item, n) => {
            const outcome = outcomes[n];
            if (outcome instanceof Error) item.reject(outcome);
            else item.resolve(outcome as Res);
          });
        } catch (error) {
          const reason = error instanceof Error ? error : new Error(String(error));
          for (const item of group) item.reject(reason);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
```

El servicio de monedero es dueño de sus saldos mediante la cola. El manejador revisa cada cargo contra el saldo tal como ya lo cambiaron las solicitudes anteriores del mismo grupo, anexa todos los registros aceptados, vacía una vez y solo entonces publica los nuevos saldos.

```typescript
type WalletCommand =
  | { type: "credit"; walletId: string; amountCents: number }
  | { type: "debit"; walletId: string; amountCents: number };

interface LedgerRecord { walletId: string; deltaCents: number; at: string }

interface DurableLog {
  append(records: LedgerRecord[]): Promise<void>; // writes and fsyncs
}

class InsufficientFundsError extends Error {}

export class WalletService {
  private readonly balances = new Map<string, number>();
  private readonly updates: SingularUpdateQueue<WalletCommand, number>;

  constructor(private readonly log: DurableLog) {
    this.updates = new SingularUpdateQueue((commands) => this.apply(commands));
  }

  credit(walletId: string, amountCents: number): Promise<number> {
    return this.updates.submit({ type: "credit", walletId, amountCents });
  }

  debit(walletId: string, amountCents: number): Promise<number> {
    return this.updates.submit({ type: "debit", walletId, amountCents });
  }

  balanceOf(walletId: string): number {
    return this.balances.get(walletId) ?? 0;
  }

  private async apply(commands: WalletCommand[]): Promise<(number | Error)[]> {
    const working = new Map<string, number>();
    const records: LedgerRecord[] = [];
    const outcomes: (number | Error)[] = [];
    const at = new Date().toISOString();

    for (const command of commands) {
      const current = working.get(command.walletId) ?? this.balanceOf(command.walletId);
      const delta = command.type === "credit" ? command.amountCents : -command.amountCents;
      if (current + delta < 0) {
        outcomes.push(new InsufficientFundsError(`wallet ${command.walletId} has ${current}`));
        continue;
      }
      working.set(command.walletId, current + delta);
      records.push({ walletId: command.walletId, deltaCents: delta, at });
      outcomes.push(current + delta);
    }

    await this.log.append(records); // one flush for the whole group
    for (const [walletId, balance] of working) this.balances.set(walletId, balance);
    return outcomes;
  }
}

declare const ledgerLog: DurableLog;
const wallets = new WalletService(ledgerLog);
await wallets.credit("w-17", 100_00);

const results = await Promise.allSettled([
  wallets.debit("w-17", 80_00),
  wallets.debit("w-17", 80_00), // rejected: the first debit already took the funds
]);
console.log(results.map((r) => r.status)); // [ "fulfilled", "rejected" ]
```

Los dos cargos compiten exactamente como en el problema, pero ahora no pueden intercalarse. El segundo ve el saldo que dejó el primero, y el registro tiene los registros en el orden en que se aplicaron. Si el anexado al registro lanza una excepción, ningún saldo cambia y cada solicitud del grupo se rechaza, así que la memoria y el disco nunca están en desacuerdo.

## Cuándo usarlo

- Muchas solicitudes concurrentes modifican el mismo estado, y las invariantes implican leerlo y luego escribirlo.
- Las actualizaciones deben aplicarse y registrarse en un solo orden determinista, como en un registro de escritura anticipada o una máquina de estados replicada.
- Quieres evitar los candados de grano fino, en especial a través de E/S asíncrona, donde retener un candado es incómodo.
- Cada actualización es corta, o la parte lenta (un vaciado a disco, un envío por red) puede compartirse entre un grupo de actualizaciones.
- Estás construyendo la gestión de metadatos de un clúster, un anexador de registros, una máquina de estados de consenso o un actor por entidad.

## Cuándo no usarlo

- Las actualizaciones son independientes y tocan datos separados, así que el procesamiento en paralelo sería seguro y más rápido. Particiona el estado y dale a cada partición su propia cola en lugar de una cola para todo.
- Las actualizaciones individuales son lentas y no pueden agruparse, así que un worker se vuelve un cuello de botella y la latencia de la cola se dispara.
- El trabajo es mayormente de lectura. Canalizar las lecturas por el escritor agrega latencia sin ganancia de seguridad; deja que los lectores vean una instantánea inmutable que publica el worker.
- Una transacción de base de datos ya da el aislamiento que necesitas, y el estado vive en esa base de datos, no en tu proceso.
- Necesitas prioridad o equidad entre quienes llaman. Una cola simple de primero en entrar, primero en salir no ofrece ninguna de las dos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin candados, sin interbloqueos, sin actualizaciones perdidas en el estado protegido | El rendimiento está limitado por un worker |
| Un solo orden determinista de las actualizaciones | Una actualización lenta retrasa cada actualización detrás de ella |
| Quienes llaman no se bloquean y reciben un futuro | La profundidad de la cola agrega latencia bajo carga; necesita límites y supervisión |
| Punto natural para la confirmación en grupo y el agrupamiento en lotes | Un error en el worker afecta todo lo encolado detrás si no se gestiona por elemento |
| Fácil de razonar y de probar de forma determinista | Las lecturas que necesitan el estado más reciente deben encolarse o aceptar una instantánea un poco desactualizada |

La tensión central es la simplicidad y el orden contra el paralelismo. Un worker hace que la corrección sea fácil de ver y te da el orden que necesitan los registros y las réplicas, pero pone un techo al rendimiento. La salida habitual es fragmentar: una cola por partición, por cuenta o por rango de claves, para que cada cola siga siendo simple y el sistema en conjunto se ejecute en paralelo. Dentro de una cola, mantén corto cada paso y mueve el trabajo lento (E/S) a un paso agrupado que se ejecute una vez por lote.

## Notas de implementación

- **Cola de actualización singular contra candados.** Un [Objeto monitor](../objeto-monitor/) protege el estado haciendo que quienes llaman esperen un candado. La cola protege el estado haciendo que quienes llaman entreguen el trabajo. La segunda evita los errores de orden de los candados y encaja con el código asíncrono.
- **Cola de actualización singular contra el modelo de actores y el objeto activo.** Un actor del [Modelo de actores](../modelo-de-actores/) es una cola de actualización singular con una identidad y un buzón, escalada a millones de instancias. Un [Objeto activo](../objeto-activo/) pone la misma cola detrás de una interfaz de llamadas a métodos. Este patrón es el mecanismo mínimo en el que ambos se apoyan.
- **Acota la cola.** Una cola sin límite oculta la sobrecarga hasta que se acaba la memoria. Rechaza con un error claro, o bloquea al productor, cuando la cola está llena.
- **No esperes a otros nodos dentro del worker.** Si una actualización necesita respuestas de los seguidores, regístrala, devuelve el worker a la cola y estaciona el futuro del cliente en una [Lista de espera de solicitudes](../lista-de-espera-de-solicitudes/). De otro modo, un seguidor lento detiene cada actualización.
- **Publica instantáneas inmutables para los lectores.** Después de cada grupo, el worker puede publicar una copia congelada (o una estructura de datos persistente) que los lectores usan sin encolarse.
- **Pipelines de colas.** Los sistemas más grandes encadenan varias etapas de un solo worker, cada una con su propia cola: analizar, aplicar, persistir, responder. La cadena de procesadores de solicitudes de ZooKeeper sigue esta forma.
- **Pruebas.** Como el worker es el único que muta, puedes probarlo alimentándolo con una secuencia de solicitudes y comprobando los resultados y el estado resultante, sin condiciones de carrera ni esperas.

## Usos conocidos

- La arquitectura de LMAX ejecuta su lógica de negocio en un solo hilo alimentado por el búfer circular Disruptor, como lo describe Martin Fowler.
- Redis ejecuta los comandos en un solo hilo principal, por eso cada comando es atómico.
- Apache ZooKeeper procesa las solicitudes mediante una cadena de procesadores de solicitudes, cada uno con su propia cola y su propio hilo.
- El controlador de Apache Kafka, desde el rediseño de Kafka 1.1, procesa los eventos del controlador desde una cola de eventos de un solo hilo.
- La implementación de Raft de etcd impulsa la máquina de estados de Raft desde una goroutine que recibe las propuestas y los mensajes por canales.
- El bucle de eventos de Node.js es en sí mismo una cola de actualización singular para el código JavaScript; el error del problema muestra por qué no basta una vez que los manejadores esperan E/S.

## Patrones relacionados

- [Modelo de actores](../modelo-de-actores/): generaliza la idea a muchos actores independientes de un solo hilo con buzones.
- [Objeto activo](../objeto-activo/): oculta una cola de actualización singular detrás de una interfaz de objeto común.
- [Bucle de eventos](../bucle-de-eventos/): un despachador de un solo hilo; una cola de actualización singular a menudo se construye sobre uno.
- [Productor-consumidor](../productor-consumidor/): la disposición de colas general; aquí con exactamente un consumidor.
- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): necesita un solo orden de entradas, que la cola proporciona.
- [Lote de solicitudes](../lote-de-solicitudes/): el worker que drena un grupo y vacía una vez es el agrupamiento del lado del servidor.
- [Lista de espera de solicitudes](../lista-de-espera-de-solicitudes/): estaciona las respuestas que dependen de otros nodos para que el worker nunca espere.
- [Contrapresión](../contrapresión/): una cola acotada es la forma en que el worker hace retroceder a los productores.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Singular Update Queue», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/singular-update-queue.html>
- Martin Fowler, «The LMAX Architecture», martinfowler.com, 2011. <https://martinfowler.com/articles/lmax.html>
- LMAX, documentación de Disruptor. <https://lmax-exchange.github.io/disruptor/>
- Martin Thompson, «Single Writer Principle», blog Mechanical Sympathy, 2011.
- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Wikipedia, «Producer-consumer problem». <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
