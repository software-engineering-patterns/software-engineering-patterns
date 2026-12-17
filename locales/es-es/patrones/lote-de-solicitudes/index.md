---
title: Lote de solicitudes
slug: lote-de-solicitudes
category: distributed-systems
kind: pattern
summary: Combina muchas solicitudes pequeñas en un mensaje de red para que la sobrecarga por mensaje se pague una vez por lote en lugar de una vez por solicitud.
aliases:
  - Agrupamiento en lotes
  - Agrupamiento de solicitudes
  - Request Batch
  - Batching
  - Request batching
tags:
  - distributed-systems
  - networking
  - throughput
  - performance
related:
  - canalización-de-solicitudes
  - canal-de-un-solo-socket
  - cola-de-actualización-singular
  - registro-de-escritura-anticipada
  - fusión-de-solicitudes
  - contrapresión
  - registro-replicado
---
# Lote de solicitudes

## Resumen

Un lote de solicitudes junta varias solicitudes en el cliente y las envía al servidor como un solo mensaje. El servidor procesa todo el lote y devuelve una respuesta con un resultado individual para cada solicitud. Como las sobrecargas de red, serialización y disco se pagan por mensaje y no por solicitud, el mismo hardware procesa muchas más solicitudes por segundo, a costa de un retraso pequeño y acotado mientras se llena el lote.

## También conocido como

Agrupamiento en lotes (batching), agrupamiento de solicitudes (request batching). Kafka llama «linger» al tiempo de espera; las bases de datos llaman confirmación en grupo (group commit) a la versión del lado del almacenamiento.

## Intención

Aumentar el rendimiento y reducir el coste por solicitud enviando muchas solicitudes juntas, mientras se acota la latencia extra que cada solicitud puede sufrir al esperar a que se llene el lote.

## Problema

Un servicio de inventario recibe reservas de existencias desde el checkout. Cada reserva es diminuta: un SKU, una cantidad y un ID de pedido, unos 80 bytes de carga. El servicio de inventario es un clúster replicado, y cada escritura pasa por su líder, que la anexa a un [Registro de escritura anticipada](../registro-de-escritura-anticipada/), obliga al registro a escribirse en disco y la replica.

Durante una venta relámpago, el checkout envía 20 000 reservas por segundo. Cada una se vuelve su propio mensaje de red con sus propios encabezados, su propia llamada al sistema en ambos extremos, su propia pasada de serialización y, en el líder, su propio vaciado a disco. Un vaciado cuesta alrededor de un milisegundo incluso en almacenamiento rápido, así que un líder que vacía por solicitud se topa con un techo cercano a 1000 escrituras por segundo, por pequeña que sea cada escritura. La red también es ineficiente: la sobrecarga de TCP y del enmarcado puede ser mayor que los 80 bytes de carga. El clúster se satura en una fracción de lo que sus discos y enlaces podrían mover, y agregar más instancias de checkout solo alarga la cola.

Ninguno de los costes individuales depende mucho de cuántos datos lleva el mensaje. Un vaciado de 64 KB cuesta más o menos lo mismo que uno de 80 bytes. El desperdicio está en pagar esos costes fijos miles de veces.

## Contexto y fuerzas

- **Los costes fijos por mensaje dominan.** Los encabezados, las llamadas al sistema, los cambios de contexto, las confirmaciones y los vaciados a disco cuestan más o menos lo mismo si el mensaje lleva una solicitud o cien.
- **Los presupuestos de latencia son reales.** Esperar a llenar un lote agrega retraso a cada solicitud que contiene. Quienes llaman no aceptarán esperas sin límite.
- **La carga es dispareja.** Bajo carga pesada, los lotes se llenan al instante. Bajo carga ligera, un lote podría nunca llenarse, así que el tiempo también debe disparar un envío.
- **Fallo parcial.** Una solicitud de un lote puede fallar la validación mientras las demás tienen éxito. Quienes llaman necesitan resultados individuales.
- **Límites de tamaño de los mensajes.** Los servidores, los brokers y los proxies limitan el tamaño de los mensajes. Un lote que crece sin límite se rechaza.
- **Equidad y memoria.** Un cliente que retiene solicitudes en un búfer debe limitar ese búfer, o un servidor lento se convierte en presión de memoria en el cliente.

## Solución

Pon un agrupador entre quienes llaman y la conexión. Quienes llaman envían solicitudes individuales y obtienen una promesa por su resultado individual. El agrupador acumula las solicitudes pendientes y las vacía como un solo mensaje cuando se cumple cualquiera de estas condiciones:

1. El lote llega a un límite de tamaño (un recuento, un tamaño en bytes, o ambos).
2. La solicitud más antigua del lote ha esperado el **tiempo de espera del lote** (linger), un pequeño retraso configurado, como 5 milisegundos.

El servidor desempaqueta el lote, procesa cada solicitud (idealmente aplicándolas con un solo anexado al registro y un solo vaciado) y responde con una lista de resultados en el mismo orden o indexados por ID de solicitud. Luego, el agrupador completa la promesa de cada quien llama con su propio resultado o error.

Los participantes son:

- **Quien llama**: envía una solicitud y espera un resultado. No sabe que ocurre el agrupamiento.
- **Agrupador**: almacena las solicitudes en búfer, decide cuándo vaciar y mapea los resultados de vuelta a quienes llamaron.
- **Mensaje de lote**: el formato de cable que lleva muchas solicitudes y, de vuelta, muchos resultados.
- **Servidor**: procesa el lote como unidad por eficiencia, pero informa del éxito o el fallo por solicitud.

El lote es una preocupación de transporte y eficiencia, no una transacción. A menos que tu protocolo diga otra cosa, las solicitudes dentro de un lote son independientes: algunas pueden fallar mientras otras tienen éxito.

## Estructura

```mermaid
sequenceDiagram
    participant A as Caller A
    participant B as Caller B
    participant C as Caller C
    participant Bt as Batcher
    participant S as Server
    A->>Bt: reserve SKU-1
    B->>Bt: reserve SKU-2
    C->>Bt: reserve SKU-3
    Note over Bt: size limit reached or linger time elapsed
    Bt->>S: batch [SKU-1, SKU-2, SKU-3]
    Note over S: one log append, one flush
    S-->>Bt: results [ok, out of stock, ok]
    Bt-->>A: ok
    Bt-->>B: out of stock
    Bt-->>C: ok
```

Tres quienes llaman envían de forma independiente. El agrupador retiene sus solicitudes hasta que se dispara una de las condiciones de vaciado, y luego envía un solo mensaje. El servidor escribe las tres en su registro con un solo vaciado y devuelve tres resultados. El agrupador enruta cada resultado de vuelta a quien lo pidió.

## Ejemplo

Este agrupador vacía por recuento, por tamaño estimado o después de un tiempo de espera del lote, lo que ocurra primero. Limita el número de solicitudes en búfer y notifica los resultados individuales.

```typescript
export type BatchResult<R> = { ok: true; value: R } | { ok: false; error: string };

export interface BatcherOptions<Q, R> {
  maxBatchSize: number;   // requests per batch
  maxBatchBytes: number;  // estimated payload bytes per batch
  lingerMs: number;       // longest a request waits for company
  maxBuffered: number;    // backpressure limit
  sizeOf: (request: Q) => number;
  sendBatch: (requests: Q[]) => Promise<BatchResult<R>[]>;
}

interface Entry<Q, R> {
  request: Q;
  resolve: (value: R) => void;
  reject: (error: Error) => void;
}

export class RequestBatcher<Q, R> {
  private buffer: Entry<Q, R>[] = [];
  private bufferBytes = 0;
  private lingerTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: BatcherOptions<Q, R>) {}

  submit(request: Q): Promise<R> {
    if (this.buffer.length >= this.options.maxBuffered) {
      return Promise.reject(new Error("batcher full; retry later"));
    }
    return new Promise<R>((resolve, reject) => {
      this.buffer.push({ request, resolve, reject });
      this.bufferBytes += this.options.sizeOf(request);

      if (
        this.buffer.length >= this.options.maxBatchSize ||
        this.bufferBytes >= this.options.maxBatchBytes
      ) {
        this.flush();
      } else if (this.lingerTimer === undefined) {
        this.lingerTimer = setTimeout(() => this.flush(), this.options.lingerMs);
      }
    });
  }

  flush(): void {
    if (this.lingerTimer !== undefined) {
      clearTimeout(this.lingerTimer);
      this.lingerTimer = undefined;
    }
    if (this.buffer.length === 0) return;

    const batch = this.buffer.splice(0, this.options.maxBatchSize);
    this.bufferBytes = this.buffer.reduce((sum, e) => sum + this.options.sizeOf(e.request), 0);
    if (this.buffer.length > 0) {
      this.lingerTimer = setTimeout(() => this.flush(), this.options.lingerMs);
    }

    this.options
      .sendBatch(batch.map((e) => e.request))
      .then((results) => {
        if (results.length !== batch.length) {
          throw new Error(`expected ${batch.length} results, got ${results.length}`);
        }
        results.forEach((result, i) => {
          const entry = batch[i]!;
          if (result.ok) entry.resolve(result.value);
          else entry.reject(new Error(result.error));
        });
      })
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error : new Error(String(error));
        for (const entry of batch) entry.reject(reason);
      });
  }
}
```

El código del checkout reserva existencias un pedido a la vez y nunca ve el lote.

```typescript
interface Reservation { orderId: string; sku: string; quantity: number }
interface ReservationConfirmed { reservationId: string; expiresAt: string }

const reservations = new RequestBatcher<Reservation, ReservationConfirmed>({
  maxBatchSize: 200,
  maxBatchBytes: 64 * 1024,
  lingerMs: 5,
  maxBuffered: 10_000,
  sizeOf: (r) => r.orderId.length + r.sku.length + 16,
  sendBatch: async (requests) => {
    const response = await fetch("https://inventory.internal/v1/reservations:batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ requests }),
      signal: AbortSignal.timeout(2_000),
    });
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
    const body = (await response.json()) as { results: BatchResult<ReservationConfirmed>[] };
    return body.results;
  },
});

export async function reserveStock(orderId: string, sku: string, quantity: number) {
  try {
    const confirmed = await reservations.submit({ orderId, sku, quantity });
    return { status: "reserved" as const, reservationId: confirmed.reservationId };
  } catch (error) {
    return { status: "failed" as const, reason: (error as Error).message };
  }
}
```

En el servidor, el manejador correspondiente valida cada reserva, anexa cada una de las válidas al registro en una sola escritura, vacía una vez y construye la lista de resultados en el orden de las solicitudes. Una reserva para un SKU desconocido falla sola; las otras 199 del lote tienen éxito.

## Cuándo usarlo

- Las solicitudes son pequeñas y numerosas, y los costes fijos por mensaje (viajes de ida y vuelta por la red, llamadas al sistema, vaciados a disco) dominan su coste de procesamiento.
- El servidor puede procesar un grupo de solicitudes más barato que las mismas solicitudes una a la vez, por ejemplo, con un solo anexado al registro y un solo vaciado.
- Quienes llaman pueden tolerar unos cuantos milisegundos de latencia extra a cambio de un rendimiento mucho mayor.
- Replicas un registro y quieres enviar muchas entradas por mensaje de replicación.
- Un cliente hace muchas búsquedas independientes que el servidor puede responder con una sola consulta, como cargar 50 registros de productos por ID.

## Cuándo no usarlo

- La latencia importa más que el rendimiento y el tráfico es ligero, así que los lotes rara vez se llenan y cada solicitud paga el tiempo de espera completo.
- Las solicitudes ya son grandes. Agrupar cargas grandes sobre todo agrega presión de memoria y hace que un fallo afecte más trabajo.
- El servidor procesa cada solicitud de forma independiente sin un coste compartido que amortizar; agrupar entonces solo agrega una espera.
- Quienes llaman necesitan que las solicitudes de un lote tengan éxito o fallen juntas. Eso es una transacción; usa un protocolo que ofrezca una en lugar de suponer que un lote es atómico.
- El objetivo es eliminar las solicitudes idénticas duplicadas. Eso es la [Fusión de solicitudes](../fusión-de-solicitudes/).
- El objetivo es dejar de esperar las respuestas entre solicitudes. Eso es una [Canalización de solicitudes](../canalización-de-solicitudes/), que puedes combinar con el agrupamiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Rendimiento mucho mayor para las solicitudes pequeñas | Agrega hasta un tiempo de espera del lote de latencia por solicitud |
| Menos mensajes, llamadas al sistema y vaciados a disco | Cliente más complejo: búfer, temporizadores, enrutamiento de resultados |
| Mejor eficiencia de compresión y serialización con cargas más grandes | Un fallo de transporte hace fallar cada solicitud del lote |
| El servidor puede optimizar el trabajo masivo (un solo vaciado, una consulta masiva) | Notificar errores por solicitud necesita un formato de cable más rico |
| Punto natural para la contrapresión mediante el límite del búfer | Los lotes grandes aumentan el uso de memoria y la latencia de cola |

La tensión central es la latencia contra el rendimiento. Un tiempo de espera del lote más largo y lotes más grandes amortizan más sobrecarga, pero hacen que cada solicitud espere más y ponen más trabajo en riesgo cuando falla un lote. Un tiempo de espera de cero da la menor latencia bajo carga ligera y aun así agrupa de forma natural bajo carga pesada, porque las solicitudes que llegan mientras un lote anterior está en vuelo se acumulan solas. Muchos sistemas usan exactamente ese comportamiento adaptativo: enviar de inmediato cuando están inactivos, agrupar automáticamente cuando están ocupados. Ajusta el tiempo de espera del lote según tu presupuesto de latencia, no solo según el rendimiento pico.

## Notas de implementación

- **Vacía con lo que ocurra primero.** Los límites de recuento, de bytes y de tiempo importan todos. El recuento solo se estanca bajo carga ligera; el tiempo solo produce lotes demasiado grandes bajo carga pesada.
- **Agrupamiento adaptativo.** En lugar de un tiempo de espera fijo, deja que las solicitudes se acumulen solo mientras un lote anterior está en vuelo. Así funcionan muchos replicadores de registros: el siguiente lote es todo lo que llegó desde que se envió el último.
- **Resultados por solicitud.** Devuelve un resultado por solicitud, ya sea por posición o indexado por un [Identificador de correlación](../identificador-de-correlación/). Nunca reduzcas un lote a una sola bandera de éxito o fallo a menos que el lote sea verdaderamente atómico.
- **Reintentos.** Si todo el lote falla en el transporte, reintentarlo puede aplicar algunas solicitudes dos veces. Haz [idempotentes](https://en.wikipedia.org/wiki/Idempotence) los manejadores del servidor, por ejemplo, con una [Clave de idempotencia](../clave-de-idempotencia/) por solicitud.
- **Confirmación en grupo en el servidor.** La contraparte del lado del servidor agrupa las escrituras al registro de muchas conexiones en un solo vaciado. Una [Cola de actualización singular](../cola-de-actualización-singular/) lo hace fácil: drena todo lo encolado, escríbelo, vacía una vez y luego completa todas las solicitudes en espera.
- **Relación con el algoritmo de Nagle.** El [algoritmo de Nagle](https://en.wikipedia.org/wiki/Nagle%27s_algorithm) de TCP agrupa las escrituras pequeñas a nivel de bytes. El agrupamiento a nivel de aplicación suele ser mejor porque conoce los límites de las solicitudes, y muchos sistemas desactivan Nagle para que sus propias decisiones de agrupamiento no se retrasen aún más.
- **Pruebas.** Inyecta `sendBatch` y un temporizador falso. Comprueba que los lotes se vacíen en el límite de tamaño, que una solicitud solitaria se vacíe después del tiempo de espera del lote, y que un transporte fallido rechace a cada quien llama del lote.

## Usos conocidos

- Los productores de Apache Kafka agrupan los registros por partición, controlados por `batch.size` y `linger.ms`.
- PostgreSQL ofrece `commit_delay` y `commit_siblings` para agrupar las confirmaciones de transacciones concurrentes en menos vaciados del WAL.
- La biblioteca DataLoader para servidores GraphQL junta las cargas de claves individuales emitidas en el mismo tick y llama una sola vez a una función de carga por lotes.
- Las implementaciones de Raft y ZooKeeper envían muchas entradas del registro por mensaje de replicación.
- Muchas APIs en la nube exponen extremos de lotes. `SendMessageBatch` de Amazon SQS informa del éxito o el fallo por entrada, y `BatchWriteItem` de Amazon DynamoDB devuelve los elementos que no pudo procesar para que quien llama los reintente.

## Patrones relacionados

- [Canalización de solicitudes](../canalización-de-solicitudes/): solapa los viajes de ida y vuelta en lugar de fusionar mensajes; los dos se combinan bien.
- [Canal de un solo socket](../canal-de-un-solo-socket/): la conexión ordenada por la que normalmente viajan los lotes.
- [Cola de actualización singular](../cola-de-actualización-singular/): permite que el servidor drene y aplique muchas solicitudes con una sola escritura al registro.
- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): donde el agrupamiento ahorra más, al compartir un vaciado entre muchas entradas.
- [Fusión de solicitudes](../fusión-de-solicitudes/): fusiona las solicitudes duplicadas; el agrupamiento mantiene distinta cada solicitud.
- [Contrapresión](../contrapresión/): el límite del búfer es la forma en que un agrupador hace retroceder a quienes llaman.
- [Registro replicado](../registro-replicado/): los líderes agrupan las entradas en mensajes de replicación.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Request Batch», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/request-batch.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Documentación de Apache Kafka, configuración del productor (`batch.size`, `linger.ms`). <https://kafka.apache.org/documentation/>
- Documentación de PostgreSQL, «WAL Configuration». <https://www.postgresql.org/docs/current/wal-configuration.html>
- GraphQL Foundation, DataLoader. <https://github.com/graphql/dataloader>
- Martin Thompson, «Smart Batching», blog Mechanical Sympathy, 2011.
- Wikipedia, «Nagle's algorithm». <https://en.wikipedia.org/wiki/Nagle%27s_algorithm>
