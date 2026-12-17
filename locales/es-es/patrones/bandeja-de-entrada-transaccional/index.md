---
title: Bandeja de entrada transaccional
slug: bandeja-de-entrada-transaccional
category: distributed-systems
kind: pattern
summary: Registra el ID de cada mensaje entrante en una tabla de bandeja de entrada en la misma transacción de base de datos que el cambio de estado que causa, para que los mensajes que se vuelven a entregar se detecten y se procesen solo una vez.
aliases:
  - Bandeja de entrada
  - Patrón de bandeja de entrada
  - Consumidor idempotente
  - Transactional Inbox
  - Inbox
  - Inbox pattern
  - Idempotent Consumer
tags:
  - distributed-systems
  - microservices
  - messaging
  - idempotency
  - reliability
related:
  - bandeja-de-salida-transaccional
  - receptor-idempotente
  - clave-de-idempotencia
  - saga
  - canal-de-mensajes-muertos
  - consumidores-en-competencia
  - entrega-garantizada
---
# Bandeja de entrada transaccional

## Resumen

Los brokers de mensajes entregan al menos una vez, así que un consumidor a veces recibirá el mismo mensaje dos veces. La bandeja de entrada transaccional guarda el ID de cada mensaje procesado en una tabla de bandeja de entrada, e inserta ese ID en la misma transacción local de base de datos que el cambio de negocio que dispara el mensaje. Un mensaje que se vuelve a entregar encuentra su ID ya presente y se confirma sin aplicarse de nuevo, lo que te da un procesamiento efectivamente una sola vez sobre una entrega al menos una vez.

## También conocido como

Bandeja de entrada (inbox), patrón de bandeja de entrada (inbox pattern). El catálogo de Chris Richardson llama al objetivo general consumidor idempotente (Idempotent Consumer); la tabla de bandeja de entrada es la forma más común de implementarlo. Algunos frameworks, como NServiceBus, incluyen la bandeja de entrada en una funcionalidad llamada «Outbox» que cubre ambas direcciones.

## Intención

Hacer que un consumidor de mensajes aplique los efectos de cada mensaje exactamente una vez, incluso cuando el broker vuelve a entregar mensajes, atando el registro de «este mensaje se procesó» a la misma confirmación atómica que el procesamiento en sí.

## Problema

Un servicio de envíos se suscribe a los eventos `PaymentAuthorized` y, por cada uno, crea un envío y reduce la capacidad diaria de una paquetería. El broker garantiza la entrega al menos una vez. Esa garantía es honesta: si el consumidor se cae después de confirmar su transacción de base de datos pero antes de confirmar el mensaje, o si la confirmación se pierde en la red, o si un grupo de consumidores se rebalancea, el broker vuelve a enviar el mensaje.

La mayor parte del tiempo, un duplicado es inofensivo. A veces no lo es. Un segundo envío para el mismo pedido significa dos paquetes y un cliente confundido. Una segunda reducción de la capacidad de la paquetería significa que la paquetería parece llena cuando no lo está. Más arriba, un productor que usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) está diseñado para volver a publicar después de una caída, así que los duplicados son una parte normal y esperada del sistema, no un error raro del broker.

La solución obvia es «revisa si ya hicimos esto», pero ¿dónde vive esa revisión? Un conjunto en memoria de IDs vistos desaparece al reiniciar y no se comparte entre instancias. Una revisión en Redis seguida de una escritura en la base de datos deja un hueco: una caída entre las dos y el mensaje queda marcado como procesado pero sus efectos se pierden, o al revés. El registro del procesamiento debe confirmarse de forma atómica con el efecto.

Algunos manejadores son naturalmente [idempotentes](https://en.wikipedia.org/wiki/Idempotence), como «pon el estado del pedido en enviado». Muchos no lo son: «suma 1 a un contador», «inserta un envío», «envía un correo». Necesitas un mecanismo que funcione para todos ellos.

## Contexto y fuerzas

- **Al menos una vez es la garantía de entrega realista.** La entrega exactamente una vez a través de una red no es alcanzable en general; deduplicar en el consumidor es como obtienes efectos exactamente una vez.
- **Los efectos y la contabilidad deben coincidir.** La marca de «mensaje procesado» y el cambio de negocio deben confirmarse ambos o revertirse ambos.
- **Muchos manejadores no son naturalmente idempotentes.** Las inserciones, los incrementos y las llamadas a sistemas externos repiten su efecto cuando se repiten.
- **Los consumidores escalan.** Varias instancias pueden recibir el mismo mensaje reentregado casi al mismo tiempo, así que la revisión debe ser segura ante la concurrencia.
- **El almacenamiento no es gratis.** Registrar el ID de cada mensaje para siempre crece sin límite.
- **Los mensajes necesitan IDs estables.** La deduplicación solo funciona si el productor asigna un ID una vez y cada reentrega lleva el mismo.

## Solución

Crea una tabla `inbox` en la propia base de datos del consumidor, indexada por el ID del mensaje (a menudo combinado con el nombre del consumidor o del manejador, para que varios manejadores de un servicio puedan procesar el mismo mensaje de forma independiente). Cuando llega un mensaje:

1. Inicia una transacción local.
2. Inserta el ID del mensaje en la bandeja de entrada. Si la inserción choca con la restricción de clave primaria, el mensaje ya se procesó: no confirmes nada, confirma el mensaje y detente.
3. Aplica el cambio de negocio en la misma transacción.
4. Confirma la transacción y luego confirma el mensaje al broker.

Si el proceso se cae antes de la confirmación, no se registró nada y la reentrega se procesa normalmente. Si se cae después de la confirmación pero antes de confirmar el mensaje, la reentrega encuentra el ID y se salta. Los duplicados concurrentes compiten por la clave primaria: la base de datos deja ganar a una inserción y hace que la otra espere y luego falle.

Una segunda variante, a veces llamada bandeja de entrada de guardar y luego procesar, escribe el mensaje completo en la tabla de bandeja de entrada y confirma de inmediato al broker; luego un worker separado procesa en orden las filas de la bandeja de entrada y las marca como hechas. Esto desacopla el consumo del procesamiento, suaviza las ráfagas y te permite reordenar o reintentar de forma local, a costa de un segundo bucle de procesamiento.

Los participantes son:

- **Broker de mensajes**: entrega los mensajes al menos una vez.
- **Consumidor**: recibe los mensajes y ejecuta el manejador dentro de una transacción.
- **Tabla de bandeja de entrada**: registro durable de los IDs de los mensajes procesados, con una restricción de unicidad.
- **Manejador**: la lógica de negocio, que solo tiene que ser correcta para una sola ejecución.
- **Proceso de limpieza**: quita las filas de la bandeja de entrada más antiguas que la ventana máxima de reentrega del broker.

## Estructura

```mermaid
sequenceDiagram
    participant B as Message broker
    participant C as Shipping consumer
    participant D as Shipping database
    B->>C: PaymentAuthorized (id m-42)
    C->>D: BEGIN; INSERT inbox(m-42)
    C->>D: INSERT shipment; UPDATE courier capacity; COMMIT
    C--xB: ack lost (crash or network)
    B->>C: PaymentAuthorized (id m-42) again
    C->>D: BEGIN; INSERT inbox(m-42)
    D-->>C: duplicate key
    C->>D: ROLLBACK
    C->>B: ack
```

La primera entrega confirma juntos la fila de la bandeja de entrada y el cambio de negocio. La confirmación del mensaje se pierde, así que el broker lo vuelve a entregar. El segundo intento choca con la fila existente de la bandeja de entrada, así que el consumidor revierte su transacción vacía y confirma el mensaje. El envío existe exactamente una vez.

## Ejemplo

El consumidor de abajo usa la misma pequeña interfaz cliente de SQL que el ejemplo de la bandeja de salida. Se apoya en `INSERT ... ON CONFLICT DO NOTHING` de PostgreSQL, que devuelve cero filas afectadas para un duplicado en lugar de lanzar una excepción.

```typescript
interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}
interface Database {
  transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T>;
}

interface IncomingMessage<T> {
  id: string;   // assigned once by the producer, stable across redeliveries
  type: string;
  body: T;
}

type Handler<T> = (tx: SqlClient, message: IncomingMessage<T>) => Promise<void>;
type Outcome = "processed" | "duplicate";

export class InboxConsumer {
  constructor(private readonly db: Database, private readonly consumerName: string) {}

  async handle<T>(message: IncomingMessage<T>, handler: Handler<T>): Promise<Outcome> {
    return this.db.transaction(async (tx) => {
      const inserted = await tx.query(
        `INSERT INTO inbox (consumer, message_id, message_type, received_at)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (consumer, message_id) DO NOTHING`,
        [this.consumerName, message.id, message.type],
      );
      if (inserted.rowCount === 0) return "duplicate";
      await handler(tx, message); // runs once per message ID, inside the same transaction
      return "processed";
    });
  }
}
```

Este es el manejador de envíos. Inserta un envío y reduce la capacidad, y ninguna de las dos cosas es idempotente por sí sola.

```typescript
interface PaymentAuthorized {
  orderId: string;
  customerId: string;
  shippingAddressId: string;
}

class CourierFullError extends Error {}

const createShipment: Handler<PaymentAuthorized> = async (tx, message) => {
  const { orderId, shippingAddressId } = message.body;
  const capacity = await tx.query<{ courier_id: string }>(
    `UPDATE courier_capacity
        SET remaining = remaining - 1
      WHERE ship_date = current_date
        AND courier_id = (
          SELECT courier_id FROM courier_capacity
           WHERE ship_date = current_date AND remaining > 0
           ORDER BY remaining DESC
           LIMIT 1
           FOR UPDATE SKIP LOCKED)
      RETURNING courier_id`,
  );
  const courier = capacity.rows[0];
  if (!courier) throw new CourierFullError(`No courier capacity for order ${orderId}`);

  await tx.query(
    `INSERT INTO shipments (id, order_id, courier_id, address_id, status)
     VALUES ($1, $2, $3, $4, 'scheduled')`,
    [crypto.randomUUID(), orderId, courier.courier_id, shippingAddressId],
  );
};

interface BrokerDelivery {
  message: IncomingMessage<PaymentAuthorized>;
  ack(): Promise<void>;
  nack(options: { requeue: boolean }): Promise<void>;
}

declare const db: Database;
declare function subscribe(topic: string, onDelivery: (d: BrokerDelivery) => Promise<void>): void;

const inbox = new InboxConsumer(db, "shipping.create-shipment");

subscribe("payments", async (delivery) => {
  try {
    const outcome = await inbox.handle(delivery.message, createShipment);
    if (outcome === "duplicate") console.info(`Skipped duplicate ${delivery.message.id}`);
    await delivery.ack(); // ack only after commit
  } catch (error) {
    // Nothing committed, inbox row included, so a redelivery will try again.
    await delivery.nack({ requeue: !(error instanceof CourierFullError) });
  }
});
```

Dos detalles importan. La confirmación del mensaje ocurre estrictamente después de la confirmación de la transacción, nunca antes, así que una caída solo puede causar una reentrega, nunca un mensaje perdido. Y cuando el manejador lanza una excepción, la inserción en la bandeja de entrada se revierte con todo lo demás, así que un intento fallido no marca el mensaje como procesado. Un fallo de negocio como una paquetería llena no se reencola para siempre; en un sistema real iría a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) o dispararía un paso compensatorio en una [Saga](../saga/).

## Cuándo usarlo

- Tu broker entrega al menos una vez (casi todos lo hacen), y aplicar un mensaje dos veces causaría un error visible: registros duplicados, recuento doble, cargos dobles.
- Los efectos del manejador viven en una base de datos transaccional que controlas, así que la fila de la bandeja de entrada y el efecto pueden confirmarse juntos.
- Los productores de más arriba usan una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) o reintentos que vuelven a publicar a propósito después de los fallos.
- Participas en una [Saga](../saga/) y debes tolerar comandos y compensaciones repetidos.
- Quieres una auditoría local y consultable de qué mensajes ha procesado cada consumidor.

## Cuándo no usarlo

- El manejador es naturalmente idempotente, por ejemplo, un upsert que pone un campo en un valor que viene en el mensaje, con una revisión de versión. Una tabla de IDs no agrega nada.
- El efecto principal del manejador es una llamada externa (enviar un correo, cobrar a una tarjeta) que no puede unirse a tu transacción de base de datos. Pasa en su lugar una [Clave de idempotencia](../clave-de-idempotencia/) al sistema externo, o combina la bandeja de entrada con una bandeja de salida que programe la llamada.
- El consumidor no tiene un almacén transaccional, como un transformador sin estado que vuelve a publicar mensajes. Depende de la deduplicación posterior o de las funciones del broker.
- La propia deduplicación del broker es suficiente y su ventana cubre tus casos de reentrega, por ejemplo, una ventana corta de detección de duplicados en una cola alimentada por un solo productor.
- El rendimiento es extremo y perder o repetir un mensaje ocasional es aceptable, como con los flujos de telemetría.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Efectos exactamente una vez sobre una entrega al menos una vez | Una inserción extra, y una entrada de índice, por mensaje |
| Funciona para manejadores que no son naturalmente idempotentes | Solo cubre los efectos dentro de la misma transacción de base de datos |
| Seguro ante entregas duplicadas concurrentes gracias a la clave única | Requiere una política de limpieza, y borrar demasiado pronto vuelve a abrir la ventana de duplicados |
| Da un registro auditable de lo que procesó cada consumidor | Depende de que los productores asignen IDs de mensaje estables |
| La variante de guardar y luego procesar desacopla el consumo del procesamiento | La variante agrega un segundo bucle de procesamiento que construir y supervisar |

La tensión central está entre la generalidad y el alcance. La bandeja de entrada hace seguro cualquier manejador, sin pedirte que lo rediseñes en torno a operaciones idempotentes, pero solo para los efectos que comparten su transacción de base de datos. Cualquier cosa fuera de esa frontera, un correo o una llamada a un proveedor de pagos, todavía se ejecuta dos veces cuando el mensaje llega dos veces. Usa la bandeja de entrada para el estado local y combínala con claves de idempotencia o una bandeja de salida para todo lo externo.

## Notas de implementación

- **Indexa por consumidor e ID de mensaje.** Dos manejadores de un servicio pueden necesitar procesar cada uno el mismo evento. Una clave compuesta (`consumer, message_id`) los mantiene independientes.
- **Usa el ID del productor, no el del broker.** Las etiquetas de entrega o los offsets del broker pueden cambiar en una reentrega o republicación. El ID de la fila de la bandeja de salida, que viaja en un encabezado del mensaje, es estable.
- **Elige la retención a propósito.** Conserva las filas de la bandeja de entrada al menos tanto como el retraso de reentrega más largo plausible, incluidas las reproducciones desde un registro retenido. De días a semanas es común; borra en lotes por `received_at`.
- **Cuidado con los mensajes venenosos.** Un manejador que siempre lanza una excepción revierte la fila de la bandeja de entrada cada vez, así que el mensaje se vuelve a entregar para siempre. Cuenta los intentos en una tabla separada o depende del número máximo de entregas del broker y de un destino de mensajes muertos.
- **Ten en cuenta el aislamiento.** La restricción única hace seguros los duplicados concurrentes en cualquier nivel de aislamiento; no necesitas transacciones serializables para la deduplicación en sí.
- **El orden es una preocupación aparte.** La bandeja de entrada evita las repeticiones, no el reordenamiento. Si el orden importa, particiona por clave de entidad o conserva una versión por entidad y rechaza los mensajes desactualizados.
- **Distínguela de sus vecinos.** El [Receptor idempotente](../receptor-idempotente/) es el patrón general de integración empresarial; la bandeja de entrada es una forma específica y transaccional de construir uno. Una [Clave de idempotencia](../clave-de-idempotencia/) la proporciona un cliente en una solicitud síncrona a una API, mientras que la bandeja de entrada deduplica mensajes asíncronos. La [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) es la imagen espejo del lado del productor, y las dos normalmente se despliegan juntas.

## Usos conocidos

- La funcionalidad Outbox de NServiceBus guarda los IDs de los mensajes entrantes en la base de datos del manejador y se salta los mensajes que ya procesó, además de guardar los mensajes salientes.
- La bandeja de salida transaccional de MassTransit para Entity Framework Core incluye una tabla de estado de bandeja de entrada que se usa para la deduplicación del lado del consumidor.
- Eventuate Tram, de Chris Richardson, registra los IDs de los mensajes procesados en una tabla para implementar consumidores idempotentes.
- Azure Service Bus ofrece detección de duplicados del lado del broker dentro de una ventana de tiempo configurable, un mecanismo complementario que elimina algunos duplicados, pero no todos.

## Patrones relacionados

- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): la contraparte del lado del productor; juntas dan un procesamiento efectivamente una sola vez de punta a punta.
- [Receptor idempotente](../receptor-idempotente/): el patrón general que implementa la bandeja de entrada.
- [Clave de idempotencia](../clave-de-idempotencia/): deduplicación para solicitudes síncronas y llamadas externas.
- [Saga](../saga/): los participantes de una saga deben tolerar comandos y compensaciones repetidos.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): a donde van los mensajes cuando el procesamiento falla repetidamente.
- [Consumidores en competencia](../consumidores-en-competencia/): consumidores escalados que pueden recibir de forma concurrente el mismo mensaje reentregado.
- [Entrega garantizada](../entrega-garantizada/): la garantía de al menos una vez del broker que hace necesaria la bandeja de entrada.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 3, «Interprocess communication in a microservice architecture». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Idempotent Consumer», microservices.io. <https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Chris Richardson, «Pattern: Transactional outbox», microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, «Idempotent Receiver». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/IdempotentReceiver.html>
- Particular Software, documentación de NServiceBus, «Outbox». <https://docs.particular.net/nservicebus/outbox/>
- Microsoft, «Duplicate detection», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 11, «Stream Processing».
- Pat Helland, «Life beyond Distributed Transactions: an Apostate's Opinion», Conference on Innovative Data Systems Research (CIDR), 2007.
