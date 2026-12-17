---
title: Canalización de solicitudes
slug: canalización-de-solicitudes
category: distributed-systems
kind: pattern
summary: Envía varias solicitudes por una conexión sin esperar cada respuesta, para que los viajes de ida y vuelta por la red se solapen en lugar de sumarse.
aliases:
  - Pipelining
  - Solicitudes canalizadas
  - Request Pipeline
  - Pipelined requests
tags:
  - distributed-systems
  - networking
  - latency
  - throughput
related:
  - canal-de-un-solo-socket
  - lote-de-solicitudes
  - cola-de-actualización-singular
  - lista-de-espera-de-solicitudes
  - identificador-de-correlación
  - contrapresión
  - registro-replicado
  - líder-y-seguidores
---
# Canalización de solicitudes

## Resumen

Una canalización de solicitudes permite que un cliente ponga la siguiente solicitud en el cable antes de que haya llegado la respuesta a la anterior. Las solicitudes y las respuestas siguen viajando por una conexión ordenada, pero los viajes de ida y vuelta se solapan, así que el rendimiento queda limitado por el ancho de banda y la velocidad del servidor en lugar de por la latencia de la red. Un tope en el número de solicitudes en vuelo evita que el cliente abrume al servidor.

## También conocido como

Pipelining, solicitudes canalizadas (pipelined requests). HTTP/1.1 llama a la misma idea [HTTP pipelining](https://en.wikipedia.org/wiki/HTTP_pipelining); Redis la documenta como «pipelining».

## Intención

Mejorar el rendimiento y reducir la latencia de punta a punta en una conexión con un tiempo de ida y vuelta largo, manteniendo varias solicitudes en vuelo a la vez, conservando el orden en que se enviaron y acotando cuánto trabajo sin confirmar puede acumularse.

## Problema

Imagina una base de datos de pedidos replicada. El líder anexa cada pedido aceptado a su [Registro de escritura anticipada](../registro-de-escritura-anticipada/) y luego envía las entradas nuevas a cada seguidor. El bucle de replicación más simple envía un lote de entradas, espera a que el seguidor lo confirme y solo entonces envía el siguiente.

El líder y un seguidor están en zonas de disponibilidad distintas con un [tiempo de ida y vuelta](https://en.wikipedia.org/wiki/Round-trip_delay) de 2 milisegundos. El seguidor tarda alrededor de 0,2 milisegundos en anexar un lote a su propio registro. Con solicitud y respuesta estrictas, el líder puede enviar como mucho 500 lotes por segundo a ese seguidor, y la conexión pasa aproximadamente el 90 % de su tiempo inactiva, esperando a que los paquetes crucen la red. Ante una ráfaga de pedidos, las entradas se encolan en el líder, la latencia de confirmación sube y nadie encuentra un cuello de botella en el CPU, el disco ni el ancho de banda. El cuello de botella es la espera.

Abrir más conexiones ocultaría la latencia, pero el seguidor debe aplicar las entradas en el orden del registro. Varias conexiones las entregarían fuera de orden y obligarían al seguidor a reordenar, almacenar en búfer y detectar huecos. Lo que quieres es conservar una conexión ordenada (un [Canal de un solo socket](../canal-de-un-solo-socket/)) y dejar de esperar después de cada envío.

## Contexto y fuerzas

- **La latencia domina.** Cuando el tiempo de ida y vuelta es mucho mayor que el tiempo que el servidor dedica a cada solicitud, la conexión está casi siempre inactiva bajo solicitud y respuesta estrictas.
- **El orden importa.** La replicación, el envío de registros y muchos protocolos con estado necesitan que las solicitudes se procesen en el orden en que se emitieron. Una sola conexión te da ese orden gratis.
- **El servidor tiene memoria finita.** Cada solicitud en vuelo ocupa búferes en ambos lados. La canalización sin límite convierte un servidor lento en un problema de memoria.
- **Los fallos son más difíciles de atribuir.** Cuando hay diez solicitudes en vuelo y la conexión se cae, el cliente debe decidir cuáles tuvieron efecto.
- **Bloqueo de cabeza de línea.** En una conexión ordenada, una solicitud lenta retrasa cada respuesta detrás de ella. Consulta [bloqueo de cabeza de línea](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **Simplicidad del código que llama.** Quienes llaman quieren escribir `await send(request)` y no razonar sobre ventanas y números de secuencia.

## Solución

Separa el envío de la recepción. El cliente escribe las solicitudes en la conexión en cuanto están listas, siempre que el número de solicitudes sin respuesta se mantenga por debajo de un límite, el **máximo de solicitudes en vuelo**. Un lector separado consume las respuestas a medida que llegan y completa la solicitud pendiente correspondiente. Cuando se alcanza el límite, las solicitudes nuevas esperan en una cola local hasta que una respuesta libera un lugar.

Los participantes son:

- **Quien llama**: código que emite solicitudes y espera sus resultados.
- **Cliente canalizado**: es dueño de la conexión, de la tabla de solicitudes en vuelo y de la cola de espera. Le asigna a cada solicitud un [Identificador de correlación](../identificador-de-correlación/) para que las respuestas puedan emparejarse aunque el protocolo las permita fuera de orden.
- **Emisor**: escribe las solicitudes en la conexión mientras el recuento en vuelo esté por debajo del límite.
- **Receptor**: lee las respuestas, empareja cada una con su solicitud pendiente, la completa y libera un lugar.
- **Servidor**: procesa las solicitudes de la conexión en orden de llegada y escribe las respuestas en el mismo orden. Del lado del servidor, una [Cola de actualización singular](../cola-de-actualización-singular/) encaja de forma natural, porque procesa las solicitudes una a la vez y en orden.

El límite en vuelo es una ventana deslizante, la misma idea que usa TCP para su ventana de congestión. Fíjalo aproximadamente en el número de solicitudes que el servidor puede terminar durante un viaje de ida y vuelta. Por la [ley de Little](https://en.wikipedia.org/wiki/Little%27s_law), el rendimiento es igual al número de solicitudes en vuelo dividido entre el tiempo que cada una pasa en el sistema, así que una ventana de 10 sobre un viaje de ida y vuelta de 2 milisegundos permite hasta 5000 solicitudes por segundo, comparadas con 500 sin canalización.

## Estructura

```mermaid
sequenceDiagram
    participant C as Pipelined client
    participant S as Server
    C->>S: request 1
    C->>S: request 2
    C->>S: request 3
    Note over C: window of 3 is full, request 4 waits locally
    S-->>C: response 1
    C->>S: request 4
    S-->>C: response 2
    S-->>C: response 3
    S-->>C: response 4
```

El cliente envía tres solicitudes una tras otra. Cuando la ventana se llena, la solicitud 4 espera en la cola del cliente. En cuanto llega la respuesta 1, se abre un lugar y la solicitud 4 sale, mientras las respuestas 2 y 3 todavía están cruzando la red. El servidor nunca ve más de tres solicitudes sin respuesta de este cliente, y las procesa en el orden en que llegaron.

## Ejemplo

El cliente de abajo funciona sobre cualquier transporte ordenado y enmarcado (un socket TCP con marcos con prefijo de longitud, un WebSocket o un doble de prueba). Etiqueta cada solicitud con un ID de correlación, mantiene como mucho `maxInFlight` solicitudes pendientes, encola el resto y hace fallar todo lo pendiente cuando se cierra la conexión.

```typescript
export interface Frame {
  correlationId: number;
  payload: unknown;
}

export interface FramedTransport {
  send(frame: Frame): void;
  onFrame(handler: (frame: Frame) => void): void;
  onClose(handler: (reason: Error) => void): void;
}

interface Pending {
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface Queued {
  payload: unknown;
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
}

export class PipelinedClient {
  private nextId = 1;
  private readonly inFlight = new Map<number, Pending>();
  private readonly waiting: Queued[] = [];
  private closedWith: Error | undefined;

  constructor(
    private readonly transport: FramedTransport,
    private readonly maxInFlight = 16,
    private readonly maxQueued = 1_000,
    private readonly timeoutMs = 5_000,
  ) {
    transport.onFrame((frame) => this.handleResponse(frame));
    transport.onClose((reason) => this.failAll(reason));
  }

  request<T>(payload: unknown): Promise<T> {
    if (this.closedWith) return Promise.reject(this.closedWith);
    if (this.waiting.length >= this.maxQueued) {
      return Promise.reject(new Error("pipeline queue full; slow down"));
    }
    return new Promise<T>((resolve, reject) => {
      this.waiting.push({ payload, resolve: resolve as (p: unknown) => void, reject });
      this.drain();
    });
  }

  get outstanding(): number {
    return this.inFlight.size;
  }

  private drain(): void {
    while (this.inFlight.size < this.maxInFlight && this.waiting.length > 0) {
      const next = this.waiting.shift()!;
      const correlationId = this.nextId++;
      const timer = setTimeout(
        () => this.failAll(new Error(`request ${correlationId} timed out`)),
        this.timeoutMs,
      );
      this.inFlight.set(correlationId, { resolve: next.resolve, reject: next.reject, timer });
      this.transport.send({ correlationId, payload: next.payload });
    }
  }

  private handleResponse(frame: Frame): void {
    const pending = this.inFlight.get(frame.correlationId);
    if (!pending) return; // late response after a timeout; ignore
    this.inFlight.delete(frame.correlationId);
    clearTimeout(pending.timer);
    pending.resolve(frame.payload);
    this.drain();
  }

  // On an ordered channel, one lost response means the stream is unreliable:
  // fail everything and let the caller reconnect and resend.
  private failAll(reason: Error): void {
    this.closedWith = reason;
    for (const pending of this.inFlight.values()) {
      clearTimeout(pending.timer);
      pending.reject(reason);
    }
    this.inFlight.clear();
    for (const queued of this.waiting.splice(0)) queued.reject(reason);
  }
}
```

Aquí un líder replica las entradas del registro de pedidos hacia un seguidor. Ya no espera cada confirmación antes de enviar el siguiente lote, y aun así las entradas llegan en el orden del registro porque comparten una conexión.

```typescript
interface LogEntry { index: number; term: number; command: { type: "PlaceOrder"; orderId: string } }
interface AppendRequest { kind: "append"; leaderTerm: number; entries: LogEntry[] }
interface AppendResponse { success: boolean; matchIndex: number }

class FollowerReplicator {
  private matchIndex = 0;

  constructor(private readonly client: PipelinedClient, private readonly term: number) {}

  async replicate(entries: LogEntry[]): Promise<void> {
    const response = await this.client.request<AppendResponse>({
      kind: "append",
      leaderTerm: this.term,
      entries,
    } satisfies AppendRequest);
    if (!response.success) throw new Error(`follower rejected entries at ${entries[0]?.index}`);
    this.matchIndex = Math.max(this.matchIndex, response.matchIndex);
  }

  get acknowledgedUpTo(): number {
    return this.matchIndex;
  }
}

declare const transport: FramedTransport;
declare function nextEntriesFromLog(): AsyncIterable<LogEntry[]>;

const replicator = new FollowerReplicator(new PipelinedClient(transport, 8), 42);
const inFlight: Promise<void>[] = [];
for await (const batch of nextEntriesFromLog()) {
  inFlight.push(replicator.replicate(batch)); // do not await here: that would undo the pipeline
}
await Promise.all(inFlight);
console.log(`follower acknowledged up to index ${replicator.acknowledgedUpTo}`);
```

El bucle no espera a propósito cada llamada. La ventana de 8 en el cliente, no el bucle, decide cuántos lotes están pendientes. El límite `maxQueued` es la señal de [Contrapresión](../contrapresión/): cuando el seguidor se queda muy atrás, `request` rechaza y el líder puede frenar su entrada o marcar al seguidor como rezagado.

## Cuándo usarlo

- El tiempo de ida y vuelta entre el cliente y el servidor es grande comparado con el tiempo de procesamiento del servidor por solicitud, como en los enlaces entre zonas o entre regiones.
- Las solicitudes de una conexión deben procesarse en orden, así que abrir conexiones paralelas rompería la corrección.
- Un líder replica un registro hacia los seguidores y quiere un rendimiento alto sin renunciar al orden.
- Un cliente emite muchos comandos pequeños e independientes a un servidor que los procesa rápido, como un almacén de clave-valor o una caché.
- Ya usas un [Canal de un solo socket](../canal-de-un-solo-socket/) y quieres evitar que se quede inactivo.

## Cuándo no usarlo

- Cada solicitud depende del resultado de la anterior (leer un valor y luego decidir qué escribir). Nada puede estar en vuelo hasta que llegue la respuesta.
- El servidor no garantiza el procesamiento en orden en una conexión y el protocolo no tiene identificadores de correlación. La canalización produce entonces respuestas que no corresponden.
- Las solicitudes tienen costes muy distintos, así que una lenta al frente detendría a muchas rápidas detrás de ella. Usa en su lugar un protocolo multiplexado con flujos independientes.
- Las solicitudes no son [idempotentes](https://en.wikipedia.org/wiki/Idempotence) y no puedes saber, después de un fallo de la conexión, cuáles se aplicaron.
- Los tiempos de ida y vuelta son diminutos (el mismo host, el mismo rack) y el estado extra no vale la pena.
- Necesitas menos mensajes en lugar de menos esperas. Combinar solicitudes en un mensaje es un [Lote de solicitudes](../lote-de-solicitudes/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El rendimiento ya no está limitado a una solicitud por viaje de ida y vuelta | Más estado en el cliente: tabla de solicitudes en vuelo, cola de espera, temporizadores |
| Conserva el orden de las solicitudes en una conexión | Bloqueo de cabeza de línea: una respuesta lenta retrasa cada respuesta detrás de ella |
| Funciona con los protocolos de solicitud y respuesta existentes cuando el servidor procesa en orden | Después de un fallo de la conexión, se desconoce el resultado de varias solicitudes en vuelo |
| Una ventana ajustable da un control de flujo natural | Una ventana demasiado grande desperdicia memoria del servidor y alarga la recuperación |
| Se combina bien con el agrupamiento en lotes para un rendimiento aún mayor | La gestión de errores es más gruesa: una respuesta perdida suele hacer fallar toda la canalización |

La tensión central está entre el rendimiento y el radio de impacto. Una ventana más grande mantiene más ocupado el enlace y absorbe más latencia, pero también significa que hay más solicitudes en el limbo cuando algo sale mal, más memoria en los búferes y más trabajo detenido detrás de una sola solicitud lenta. Empieza con una ventana cercana al producto de ancho de banda por retraso de tu enlace expresado en solicitudes, mide, y redúcela si crece la latencia de cola. Haz seguras las solicitudes reintentadas con manejadores idempotentes o números de secuencia, para que «vuelve a enviar todo después de la última confirmada» sea siempre una recuperación correcta.

## Notas de implementación

- **Canalización de solicitudes contra lote de solicitudes.** Un [Lote de solicitudes](../lote-de-solicitudes/) empaqueta muchas solicitudes en un mensaje de red, reduciendo la sobrecarga por mensaje. Una canalización envía mensajes separados sin esperar entre ellos, reduciendo el tiempo inactivo. Son complementarios: los productores de Kafka agrupan los registros por partición y también mantienen varios lotes en vuelo por conexión.
- **Canalización de solicitudes contra fusión de solicitudes.** La [Fusión de solicitudes](../fusión-de-solicitudes/) une en una sola las solicitudes concurrentes idénticas. La canalización mantiene distinta cada solicitud.
- **El orden al reintentar.** Si el cliente reintenta una solicitud fallida mientras las posteriores ya tuvieron éxito, el orden se pierde. Kafka resuelve esto acotando `max.in.flight.requests.per.connection` y, con el productor idempotente habilitado, usando números de secuencia por partición para que el broker pueda rechazar los duplicados y las escrituras fuera de orden.
- **Gestión de fallos.** En un canal ordenado, el comportamiento correcto más simple es el del ejemplo: cuando cualquier solicitud agota su tiempo de espera, trata la conexión como rota, haz fallar todas las solicitudes en vuelo, reconéctate y vuelve a enviar desde la última posición confirmada.
- **Lado del servidor.** El servidor debe leer la siguiente solicitud mientras todavía escribe la respuesta anterior, y debe responder en orden. Combínalo con una [Cola de actualización singular](../cola-de-actualización-singular/) para los cambios de estado, y con una [Lista de espera de solicitudes](../lista-de-espera-de-solicitudes/) cuando las respuestas dependen de otros nodos.
- **Pruebas.** Usa un transporte en memoria que retrase las respuestas una cantidad controlable. Comprueba que nunca haya más de `maxInFlight` marcos pendientes, que las respuestas resuelvan las promesas correctas y que cerrar el transporte rechace cada llamada pendiente y encolada.

## Usos conocidos

- HTTP/1.1 definió la canalización (el RFC 9112 conserva la regla de que las respuestas vuelven en el orden de las solicitudes). Los navegadores la desactivaron en su mayoría por el bloqueo de cabeza de línea y los proxies con errores, y HTTP/2 la reemplazó con flujos multiplexados.
- Los clientes de Redis admiten la canalización, enviando muchos comandos antes de leer las respuestas.
- Los productores de Apache Kafka mantienen hasta `max.in.flight.requests.per.connection` solicitudes sin confirmar por conexión con un broker.
- Las implementaciones de Raft como la de etcd canalizan los mensajes AppendEntries hacia los seguidores, y la tesis de Raft describe la canalización como una optimización.
- El líder de Apache ZooKeeper transmite las propuestas a los seguidores por una sola conexión por seguidor sin esperar cada confirmación.

## Patrones relacionados

- [Canal de un solo socket](../canal-de-un-solo-socket/): proporciona la conexión ordenada sobre la que se ejecuta la canalización.
- [Lote de solicitudes](../lote-de-solicitudes/): agrupa solicitudes en un mensaje; la canalización solapa mensajes separados. A menudo se usan juntos.
- [Cola de actualización singular](../cola-de-actualización-singular/): procesa en el servidor las solicitudes canalizadas una a la vez, en orden.
- [Lista de espera de solicitudes](../lista-de-espera-de-solicitudes/): permite que un servidor retenga una solicitud canalizada hasta que respondan otros nodos, sin bloquear al lector de la conexión.
- [Identificador de correlación](../identificador-de-correlación/): empareja las respuestas con las solicitudes cuando hay más de una pendiente.
- [Contrapresión](../contrapresión/): los límites de la ventana y de la cola son un mecanismo de contrapresión.
- [Registro replicado](../registro-replicado/) y [Líder y seguidores](../líder-y-seguidores/): el escenario más común para la replicación canalizada.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Request Pipeline», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/request-pipeline.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- R. Fielding, M. Nottingham y J. Reschke (editores), RFC 9112, «HTTP/1.1», IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9112>
- Documentación de Redis, «Redis pipelining». <https://redis.io/docs/latest/develop/using-commands/pipelining/>
- Documentación de Apache Kafka, configuración del productor (`max.in.flight.requests.per.connection`, `enable.idempotence`). <https://kafka.apache.org/documentation/>
- Wikipedia, «HTTP pipelining». <https://en.wikipedia.org/wiki/HTTP_pipelining>
