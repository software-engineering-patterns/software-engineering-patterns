---
title: Canal de un solo socket
slug: canal-de-un-solo-socket
category: distributed-systems
kind: pattern
summary: Envía cada solicitud entre dos servidores por una sola conexión TCP de larga duración para que las solicitudes lleguen y se procesen en el orden en que se enviaron.
aliases:
  - Single-Socket Channel
tags:
  - distributed-systems
  - networking
  - ordering
  - replication
related:
  - canalización-de-solicitudes
  - lote-de-solicitudes
  - cola-de-actualización-singular
  - líder-y-seguidores
  - registro-replicado
  - latido
  - pool-de-conexiones
  - receptor-idempotente
---
# Canal de un solo socket

## Resumen

Un canal de un solo socket mantiene toda la comunicación de un servidor hacia otro en una sola conexión [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) de larga duración. TCP ya garantiza que los bytes lleguen en orden, sin huecos ni duplicados, así que mientras el receptor lea y procese las solicitudes de esa conexión una a la vez, las solicitudes se procesan exactamente en el orden en que se enviaron. Obtienes gratis del transporte el orden y la retransmisión, sin construirlos tú.

## Intención

Preservar el orden de las solicitudes de un emisor hacia un receptor, como un líder que replica entradas del registro hacia un seguidor, de forma barata y fiable, apoyándote en la entrega en orden de TCP sobre una conexión en lugar de en una secuenciación a nivel de aplicación a través de muchas conexiones.

## Problema

Un líder en un almacén de metadatos replicado envía solicitudes de anexado a cada seguidor: la entrada 101, luego la 102, luego la 103. La primera implementación usa un [Pool de conexiones](../pool-de-conexiones/) y un cliente HTTP, porque así es como el equipo llama a todos los demás servicios. Bajo carga, el pool entrega tres conexiones distintas para las tres solicitudes. La entrada 103 llega primero por una conexión nueva, la entrada 101 se atasca detrás de un handshake lento, y la entrada 102 se reintenta después de un reinicio de la conexión. El seguidor ve 103, 102, 101.

La revisión de consistencia del seguidor rechaza los anexados fuera de orden, así que el líder retrocede y vuelve a enviar, y el rendimiento se desploma. Peor aún, un latido que lleva un nuevo índice de confirmación puede adelantar al anexado al que se refiere. El equipo empieza a agregar números de secuencia, búferes de reordenamiento y detección de huecos encima de HTTP, lo cual es una reimplementación lenta y llena de errores de lo que TCP ya hace dentro de una sola conexión.

## Contexto y fuerzas

- **El orden importa.** La replicación, las notificaciones de cambios de estado y muchos protocolos solo son correctos cuando se procesan en el orden de envío.
- **TCP da orden, pero solo por conexión.** Dos conexiones son dos flujos independientes sin orden entre ellos.
- **Las conexiones son costosas de abrir.** Los handshakes de TCP y TLS agregan viajes de ida y vuelta, así que igualmente quieres reutilizar las conexiones.
- **Las conexiones fallan.** Cuando una conexión se rompe, algunas solicitudes pueden haberse procesado y otras no; el emisor no puede saber cuáles solo con TCP.
- **Una solicitud lenta bloquea al resto.** El orden estricto en un flujo significa [bloqueo de cabeza de línea](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **El rendimiento sigue importando.** Esperar cada respuesta antes de enviar la siguiente solicitud desperdicia la conexión.

## Solución

Entre cada par de servidores que necesitan orden, abre exactamente una conexión y envía cada solicitud por ella. No entregues las solicitudes a un pool de propósito general, y no abras una conexión nueva por solicitud.

Del lado emisor, el canal es dueño del socket. Quienes llaman encolan solicitudes; el canal las escribe en el socket en el orden de encolado, enmarcadas para que el receptor pueda encontrar los límites de los mensajes (por ejemplo, con un prefijo de longitud). Cada solicitud lleva un ID de correlación para que las respuestas puedan emparejarse con quienes llamaron.

Del lado receptor, cada conexión la lee un solo lector que procesa las solicitudes estrictamente en orden, normalmente entregándolas a una [Cola de actualización singular](../cola-de-actualización-singular/). Las respuestas vuelven por la misma conexión, en el mismo orden.

Cuando la conexión se rompe, el canal hace fallar cada solicitud pendiente, abre una conexión nueva y deja que el protocolo de arriba decida qué volver a enviar. Ese protocolo debe tolerar duplicados, porque una solicitud pudo haberse procesado aunque su respuesta se haya perdido. En un [Registro replicado](../registro-replicado/), la revisión del índice del registro del seguidor hace esto de forma natural; en otros sitios, lo hace un [Receptor idempotente](../receptor-idempotente/).

Los participantes son:

- **Canal**: es dueño de un socket por par, enmarca y escribe las solicitudes en orden, empareja las respuestas y gestiona las reconexiones.
- **Enmarcado**: un prefijo de longitud o un delimitador que convierte el flujo de bytes de TCP en mensajes discretos.
- **IDs de correlación**: permiten que las respuestas encuentren a quienes llamaron, y hacen posible detectar una respuesta perdida o que no corresponde.
- **Bucle del receptor**: lee los marcos de la conexión y los procesa de forma secuencial.
- **Política de reintentos**: lo que hace la capa superior con las solicitudes que fallaron cuando se rompió la conexión.

## Estructura

```mermaid
sequenceDiagram
    participant L as Leader channel
    participant S as TCP connection
    participant F as Follower reader
    participant Q as Singular update queue
    L->>S: frame #1 append(101)
    L->>S: frame #2 append(102)
    L->>S: frame #3 heartbeat(commit=102)
    S->>F: #1, #2, #3 in send order
    F->>Q: handle #1, then #2, then #3
    Q-->>F: results in order
    F-->>L: responses #1, #2, #3 on the same connection
```

El emisor escribe tres marcos sin esperar las respuestas. TCP los entrega en orden, y el seguidor los procesa uno a la vez, así que el latido que avanza el índice de confirmación nunca puede aplicarse antes que los anexados que cubre.

## Ejemplo

El ejemplo es un canal del lado del cliente para Node.js que usa el módulo `net` integrado. Enmarca mensajes JSON con un prefijo de longitud de 4 bytes, conserva el orden de envío a través de una reconexión y trata una solicitud con tiempo de espera agotado como un canal roto, porque en un flujo ordenado una respuesta faltante significa que ya no puedes confiar en lo que sigue.

```typescript
import { createConnection, type Socket } from "node:net";

interface Frame<T = unknown> { id: number; type: string; body: T }

export class ChannelBrokenError extends Error {
  constructor(reason: string) {
    super(`channel broken: ${reason}`);
    this.name = "ChannelBrokenError";
  }
}

interface Pending {
  resolve: (body: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

export class SingleSocketChannel {
  private socket?: Socket;
  private connecting?: Promise<Socket>;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private buffered = Buffer.alloc(0);

  constructor(
    private readonly host: string,
    private readonly port: number,
    private readonly requestTimeoutMs = 5_000,
  ) {}

  async send<Res>(type: string, body: unknown): Promise<Res> {
    // Ids are assigned before any await, so they reflect call order.
    const id = this.nextId++;
    const socket = await this.connect(); // awaiting one shared promise resumes callers in call order
    return new Promise<Res>((resolve, reject) => {
      const timer = setTimeout(() => this.break(`request ${id} timed out`), this.requestTimeoutMs);
      this.pending.set(id, { resolve: resolve as (b: unknown) => void, reject, timer });
      const payload = Buffer.from(JSON.stringify({ id, type, body } satisfies Frame));
      const header = Buffer.alloc(4);
      header.writeUInt32BE(payload.length);
      socket.write(Buffer.concat([header, payload]));
    });
  }

  close(): void {
    this.break("closed by caller");
  }

  private connect(): Promise<Socket> {
    if (this.socket && !this.socket.destroyed) return Promise.resolve(this.socket);
    this.connecting ??= new Promise<Socket>((resolve, reject) => {
      const socket = createConnection({ host: this.host, port: this.port });
      socket.setNoDelay(true); // small frames should not wait for Nagle's algorithm
      socket.setKeepAlive(true, 10_000);
      socket.once("connect", () => {
        this.socket = socket;
        this.connecting = undefined;
        resolve(socket);
      });
      socket.on("data", (chunk) => this.onData(chunk));
      socket.on("error", (err) => {
        this.connecting = undefined;
        reject(new ChannelBrokenError(err.message));
        this.break(err.message);
      });
      socket.on("close", () => this.break("connection closed"));
    });
    return this.connecting;
  }

  private onData(chunk: Buffer): void {
    this.buffered = Buffer.concat([this.buffered, chunk]);
    while (this.buffered.length >= 4) {
      const length = this.buffered.readUInt32BE(0);
      if (this.buffered.length < 4 + length) return;
      const frame = JSON.parse(this.buffered.subarray(4, 4 + length).toString("utf8")) as Frame;
      this.buffered = this.buffered.subarray(4 + length);
      const waiter = this.pending.get(frame.id);
      if (!waiter) continue; // late reply to a request we already failed
      clearTimeout(waiter.timer);
      this.pending.delete(frame.id);
      waiter.resolve(frame.body);
    }
  }

  // Fail everything in flight; the next send opens a fresh connection.
  private break(reason: string): void {
    const socket = this.socket;
    this.socket = undefined;
    this.buffered = Buffer.alloc(0);
    socket?.destroy();
    for (const [id, waiter] of this.pending) {
      clearTimeout(waiter.timer);
      waiter.reject(new ChannelBrokenError(reason));
      this.pending.delete(id);
    }
  }
}
```

Un líder mantiene un canal por seguidor durante todo su periodo y envía por él los anexados y los latidos. Cuando el canal se rompe, el líder no adivina qué se aplicó; deja que la respuesta del seguidor al siguiente anexado le diga dónde reanudar.

```typescript
interface AppendEntries { term: number; prevIndex: number; prevTerm: number; entries: unknown[]; leaderCommit: number }
interface AppendResult { term: number; success: boolean; matchIndex: number }

const followers = new Map([
  ["meta-2", new SingleSocketChannel("meta-2.internal", 7_400)],
  ["meta-3", new SingleSocketChannel("meta-3.internal", 7_400)],
]);

async function replicate(follower: string, request: AppendEntries): Promise<AppendResult | undefined> {
  try {
    return await followers.get(follower)!.send<AppendResult>("append", request);
  } catch (error) {
    if (error instanceof ChannelBrokenError) return undefined; // retry on the next heartbeat tick
    throw error;
  }
}
```

El lado receptor es igual de importante. Los marcos de cada conexión deben procesarse uno tras otro, por ejemplo, encadenando los manejadores en una promesa por conexión (`queue = queue.then(() => handle(frame))`) o metiéndolos en una cola de actualización de un solo hilo. Procesar de forma concurrente los marcos de una conexión echaría por tierra el orden que el canal existe para proporcionar.

## Cuándo usarlo

- Un líder envía entradas del registro, latidos o cambios de estado a los seguidores, y procesarlos fuera de orden sería incorrecto o un desperdicio.
- Una sesión de cliente necesita que sus solicitudes se apliquen en el orden en que las emitió, como con las garantías de orden de cliente primero en entrar, primero en salir ([FIFO](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics))).
- Dos servidores intercambian un flujo constante de mensajes, así que una conexión persistente amortiza los costes del handshake.
- Quieres orden y retransmisión a nivel del transporte en lugar de mantener tú mismo números de secuencia y búferes de reordenamiento.

## Cuándo no usarlo

- Las solicitudes son independientes y el orden no importa. Un [Pool de conexiones](../pool-de-conexiones/) o varias conexiones dan más paralelismo y evitan el bloqueo de cabeza de línea.
- Una solicitud lenta no debe retrasar a las demás. El orden en un solo flujo significa que cada solicitud posterior espera.
- El tráfico es raro y en ráfagas. Mantener una conexión abierta entre cada par de servidores en una malla grande cuesta descriptores de archivo y tráfico de keepalive con poco beneficio.
- Necesitas orden entre varios emisores. Un socket ordena las solicitudes de un emisor; el orden global necesita un [Registro replicado](../registro-replicado/) o un broker.
- El camino cruza proxies o balanceadores de carga que pueden enrutar cada solicitud a un backend distinto o reutilizar conexiones entre clientes.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El orden y la retransmisión vienen gratis de TCP | Bloqueo de cabeza de línea: una solicitud lenta retrasa a todas las que siguen |
| Sin handshake por solicitud; baja latencia para el tráfico constante | Una conexión puede no usar todo el ancho de banda ni todos los núcleos disponibles |
| Razonamiento simple: el orden de envío es igual al orden de procesamiento | Después de una ruptura, el emisor no puede saber qué solicitudes se procesaron |
| Encaja de forma natural con un receptor de un solo hilo | La detección de fallos de la conexión depende de tiempos de espera y keepalives |
| Menos sockets que un pool por par | Un error que procesa los marcos de forma concurrente rompe el orden en silencio |

La tensión central está entre el orden y el paralelismo. Una conexión, leída de forma secuencial, hace que el orden sea trivial y barato, pero serializa todo entre dos servidores. La mayoría de los sistemas conservan el canal único y recuperan el rendimiento enviando sin esperar cada respuesta ([Canalización de solicitudes](../canalización-de-solicitudes/)) y empaquetando muchas solicitudes pequeñas en un marco ([Lote de solicitudes](../lote-de-solicitudes/)), en lugar de repartir las solicitudes entre conexiones y perder el orden.

## Notas de implementación

- **Enmarca de forma explícita.** TCP es un flujo de bytes, no un flujo de mensajes. Un prefijo de longitud es lo más simple; pon un tope al tamaño máximo del marco para que una longitud corrupta no pueda agotar la memoria.
- **Desactiva Nagle para los marcos pequeños y sensibles a la latencia.** El [algoritmo de Nagle](https://en.wikipedia.org/wiki/Nagle%27s_algorithm) retrasa las escrituras pequeñas; `setNoDelay(true)` lo apaga.
- **Rompe el canal ante un tiempo de espera agotado.** Si falta una respuesta, todo lo que sigue es sospechoso. Cerrar la conexión y empezar de nuevo es más simple y más seguro que saltar hacia adelante.
- **Haz idempotente el protocolo de arriba.** Las solicitudes en vuelo durante una ruptura pueden haberse aplicado o no. Los índices del registro, los números de secuencia o las claves de idempotencia permiten que el receptor ignore las repeticiones.
- **Usa mensajes del patrón [Latido](../latido/).** Una conexión TCP inactiva puede estar muerta durante minutos antes de que el sistema operativo lo note; los latidos de aplicación en el mismo canal lo detectan rápido y evitan que los equipos intermedios la descarten.
- **Combínalo con contrapresión.** Pon un tope al número de solicitudes pendientes para que un receptor lento no haga que el emisor acumule datos sin límite.
- **Los protocolos multiplexados son otra elección.** HTTP/2 y QUIC ejecutan muchos flujos independientes sobre una conexión; el orden se mantiene dentro de un flujo, no entre flujos, y QUIC evita a propósito el bloqueo de cabeza de línea entre flujos.

## Usos conocidos

- Los clientes de Apache ZooKeeper hablan con un servidor por una conexión TCP por sesión, lo que sostiene la garantía de orden de cliente FIFO de ZooKeeper.
- Los productores de Apache Kafka mantienen una conexión por broker; el orden por partición depende de limitar las solicitudes en vuelo en esa conexión (`max.in.flight.requests.per.connection`) o de habilitar el productor idempotente.
- Las implementaciones de Raft como etcd envían los mensajes a cada par por conexiones de streaming de larga duración.
- Unmesh Joshi describe el patrón, con ZooKeeper y Kafka entre sus ejemplos, en *Patterns of Distributed Systems*.

## Patrones relacionados

- [Canalización de solicitudes](../canalización-de-solicitudes/): envía varias solicitudes por el canal sin esperar cada respuesta, recuperando el rendimiento.
- [Lote de solicitudes](../lote-de-solicitudes/): combina muchas solicitudes pequeñas en un marco del canal.
- [Cola de actualización singular](../cola-de-actualización-singular/): procesa una a la vez, en el receptor, las solicitudes del canal.
- [Líder y seguidores](../líder-y-seguidores/): el escenario más común, con un canal del líder hacia cada seguidor.
- [Registro replicado](../registro-replicado/): se apoya en la entrega en orden de los anexados y usa los índices del registro para recuperarse después de una ruptura.
- [Latido](../latido/): se envía por el mismo canal para detectar las conexiones muertas y los pares muertos.
- [Pool de conexiones](../pool-de-conexiones/): la elección opuesta, muchas conexiones intercambiables para solicitudes independientes sin orden.
- [Receptor idempotente](../receptor-idempotente/): hace seguro volver a enviar después de que se rompe el canal.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Incluye el patrón Single-Socket Channel. <https://martinfowler.com/articles/patterns-of-distributed-systems/single-socket-channel.html>
- Wesley Eddy (editor), «Transmission Control Protocol (TCP)», RFC 9293, IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9293>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira y Benjamin Reed, «ZooKeeper: Wait-free Coordination for Internet-scale Systems», *USENIX Annual Technical Conference*, 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Documentación de Apache Kafka, configuración del productor. <https://kafka.apache.org/documentation/>
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», *USENIX Annual Technical Conference*, 2014. <https://raft.github.io/raft.pdf>
- Jana Iyengar y Martin Thomson (editores), «QUIC: A UDP-Based Multiplexed and Secure Transport», RFC 9000, IETF, 2021. <https://www.rfc-editor.org/rfc/rfc9000>
- Wikipedia, «Head-of-line blocking». <https://en.wikipedia.org/wiki/Head-of-line_blocking>
