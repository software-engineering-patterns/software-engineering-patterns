---
title: Receptor idempotente
slug: receptor-idempotente
category: enterprise-integration
kind: pattern
summary: Diseña un receptor de mensajes para que procesar el mismo mensaje dos veces tenga el mismo efecto que procesarlo una vez.
aliases:
  - Consumidor idempotente
  - Consumidor deduplicador
  - Idempotent Receiver
  - Idempotent Consumer
  - Deduplicating consumer
tags:
  - messaging
  - idempotence
  - reliability
  - integration
related:
  - clave-de-idempotencia
  - entrega-garantizada
  - canal-de-mensajes-muertos
  - consumidores-en-competencia
  - cliente-transaccional
  - identificador-de-correlación
  - reintento
  - almacén-de-mensajes
---
# Receptor idempotente

## Resumen

Un receptor idempotente es un consumidor de mensajes que puede recibir con seguridad el mismo mensaje más de una vez. Reconoce y descarta los duplicados, o procesa mensajes cuyo significado vuelve inofensiva la repetición. Como casi todo sistema de mensajería práctico entrega «al menos una vez», esta es la mitad del trato que le toca al receptor para que la mensajería fiable sea correcta.

## También conocido como

Consumidor idempotente (idempotent consumer, el nombre que usa Chris Richardson en microservices.io y el nombre que usa Apache Camel). Algunos equipos llaman al mecanismo consumidor deduplicador (deduplicating consumer) o «bandeja de entrada».

## Intención

Hacer que el efecto de procesar un mensaje sea independiente de cuántas veces llega ese mensaje, para que el sistema de mensajería y el emisor tengan libertad de volver a entregar cada vez que no estén seguros de si un mensaje llegó.

## Problema

Imagina un servicio de facturación que consume mensajes `PaymentCaptured` de una cola y abona al saldo de la cuenta del cliente. El consumidor lee un mensaje, actualiza el saldo en su base de datos y luego le acusa recibo del mensaje al broker. Un día, un despliegue mata el proceso consumidor entre la confirmación en la base de datos y el acuse de recibo. El broker nunca recibió el acuse de recibo, así que después del tiempo de visibilidad le entrega el mensaje a otra instancia del consumidor. La cuenta recibe el abono dos veces.

Nada de esto es un error del broker. Un broker no puede saber si un consumidor que se quedó callado hizo el trabajo o no, así que hace lo único seguro y vuelve a entregar. Los emisores enfrentan la misma incertidumbre: un productor que agota su tiempo de espera esperando la confirmación de una publicación normalmente vuelve a enviar, y si la primera publicación sí llegó, la cola ahora tiene dos copias. Los reintentos en la red, los reenvíos desde un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) y las reproducciones después de una caída también producen duplicados.

No puedes arreglar esto haciendo que la entrega sea «exactamente una vez» de extremo a extremo. Es una versión del [problema de los dos generales](https://en.wikipedia.org/wiki/Two_Generals%27_Problem): sobre un enlace no fiable, el emisor y el receptor nunca pueden estar seguros de que ambos lados están de acuerdo en que un mensaje se procesó. Lo que sí puedes hacer es volver inofensivos los duplicados en el lugar donde ocurre el efecto secundario.

## Contexto y fuerzas

- **Al menos una vez es la norma.** La mayoría de los brokers (las colas estándar de Amazon SQS, RabbitMQ, los grupos de consumidores de Kafka, Azure Service Bus en modo peek-lock) vuelven a entregar los mensajes sin acuse de recibo. Perder un mensaje normalmente es peor que verlo dos veces, así que el sistema está ajustado hacia los duplicados.
- **El acuse de recibo y el efecto secundario son pasos separados.** Elijas el orden que elijas, una caída entre ellos deja un lado desactualizado.
- **Algunas operaciones son idempotentes por naturaleza.** «Fija la dirección de envío en X» puede ejecutarse dos veces sin problema; «suma 50 dólares al saldo» no.
- **Recordar cuesta almacenamiento.** Llevar el registro de cada ID de mensaje procesado para siempre es caro; olvidar demasiado pronto deja pasar los duplicados tardíos.
- **La concurrencia complica la revisión.** Con [Consumidores en competencia](../consumidores-en-competencia/), dos instancias pueden recibir el mismo mensaje en el mismo momento, así que «revisar y luego actuar» necesita una protección atómica.
- **El receptor a menudo hace más que escribir en su propia base de datos.** Las llamadas a sistemas externos, los correos y los mensajes salientes son efectos secundarios que una transacción local no puede revertir.

## Solución

Dale a cada mensaje una identidad estable, y haz que el procesamiento que hace el receptor de una identidad dada ocurra, en efecto, como máximo una vez. Hay dos caminos amplios para llegar ahí, y Hohpe y Woolf nombran ambos.

1. **Deduplicación explícita.** El receptor mantiene un registro de los identificadores de mensajes que ya procesó. Al llegar un mensaje, revisa el registro; si el ID está presente, acusa recibo del mensaje y no hace nada más. Si no, procesa el mensaje y registra el ID en la misma unidad de trabajo atómica que el cambio de negocio.
2. **Semántica de mensajes idempotente.** Diseña los mensajes para que la repetición sea inofensiva: envía valores absolutos («el saldo ahora es 150») o transiciones de estado con guardas («marca la factura 77 como pagada si está abierta») en lugar de deltas («suma 50»). Los números de versión y las actualizaciones condicionales entran en esta categoría.

En la práctica mezclas las dos. La idempotencia semántica es más barata y más robusta donde el dominio lo permite; la deduplicación explícita cubre el resto.

Los participantes son:

- **Emisor**: asigna un ID de mensaje único y estable, idealmente derivado del evento de negocio (por ejemplo, el ID del pago) para que un reenvío lleve el mismo ID.
- **Canal**: entrega al menos una vez y puede reordenar o duplicar.
- **Receptor idempotente**: envuelve al manejador de negocio con la revisión de duplicados.
- **Almacén de mensajes procesados**: una tabla, un almacén clave-valor o un log de IDs procesados, con un periodo de retención más largo que la ventana de reentrega más larga plausible.
- **Manejador de negocio**: el código que realiza el efecto secundario, sin saber de los duplicados.

La regla de diseño clave es la atomicidad. Registrar «procesé el mensaje M» y aplicar el efecto de M deben confirmarse juntos. Si se confirman por separado, una caída entre ellos recrea el problema original.

## Estructura

```mermaid
sequenceDiagram
    participant B as Broker
    participant R as Idempotent receiver
    participant S as Processed-message store
    participant H as Business handler
    B->>R: deliver message (id = m-42)
    R->>S: begin transaction; insert m-42
    alt id not seen before
        R->>H: handle(message)
        H-->>R: done
        R->>S: commit
        R->>B: acknowledge
    else id already present (unique violation)
        R->>S: rollback
        R->>B: acknowledge (duplicate, no effect)
    end
```

El receptor abre una transacción de base de datos, intenta insertar el ID del mensaje en una tabla con una restricción de unicidad y ejecuta la lógica de negocio en la misma transacción. Un duplicado hace fallar la inserción, así que el receptor revierte y acusa recibo sin efectos secundarios. Dos copias concurrentes del mismo mensaje compiten en la restricción de unicidad, y solo una puede ganar. El acuse de recibo va al final, después de la confirmación, así que una caída antes de él provoca una reentrega que el almacén rechazará.

## Ejemplo

El servicio de facturación de abajo consume mensajes `PaymentCaptured`. Guarda los IDs procesados en una tabla `processed_messages` con una clave primaria sobre `(consumer, message_id)`, dentro de la misma transacción que abona el saldo. El cliente de la base de datos es una interfaz delgada para que el ejemplo siga siendo independiente de un driver específico.

```typescript
interface Tx {
  query<T = unknown>(sql: string, params: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface InboundMessage<T> {
  id: string;          // stable ID set by the sender
  type: string;
  body: T;
  ack(): Promise<void>;
  nack(): Promise<void>;
}

interface PaymentCaptured {
  paymentId: string;
  accountId: string;
  amountCents: number;
  currency: string;
}

type Handler<T> = (tx: Tx, message: InboundMessage<T>) => Promise<void>;

export class IdempotentReceiver<T> {
  constructor(
    private readonly db: Database,
    private readonly consumerName: string,
    private readonly handler: Handler<T>,
    private readonly log: (event: string, data: Record<string, unknown>) => void = () => {},
  ) {}

  async receive(message: InboundMessage<T>): Promise<void> {
    try {
      const processed = await this.db.transaction(async (tx) => {
        const insert = await tx.query(
          `INSERT INTO processed_messages (consumer, message_id, processed_at)
           VALUES ($1, $2, now())
           ON CONFLICT (consumer, message_id) DO NOTHING`,
          [this.consumerName, message.id],
        );
        if (insert.rowCount === 0) return false; // already handled
        await this.handler(tx, message);
        return true;
      });
      if (!processed) this.log("duplicate-discarded", { id: message.id, type: message.type });
      await message.ack();
    } catch (error) {
      // Transaction rolled back, so neither the effect nor the ID was stored.
      this.log("processing-failed", { id: message.id, error: String(error) });
      await message.nack();
    }
  }
}

const creditAccount: Handler<PaymentCaptured> = async (tx, { body }) => {
  const result = await tx.query(
    `UPDATE accounts SET balance_cents = balance_cents + $1
     WHERE id = $2 AND currency = $3`,
    [body.amountCents, body.accountId, body.currency],
  );
  if (result.rowCount !== 1) throw new Error(`Unknown account ${body.accountId}`);
  await tx.query(
    `INSERT INTO ledger_entries (account_id, payment_id, amount_cents) VALUES ($1, $2, $3)`,
    [body.accountId, body.paymentId, body.amountCents],
  );
};

declare const db: Database;
declare function subscribe<T>(queue: string, onMessage: (m: InboundMessage<T>) => Promise<void>): void;

const receiver = new IdempotentReceiver<PaymentCaptured>(db, "billing.credit-account", creditAccount, (event, data) =>
  console.info(JSON.stringify({ event, ...data })),
);

subscribe<PaymentCaptured>("payments.captured", (message) => receiver.receive(message));
```

Algunas decisiones son deliberadas. `ON CONFLICT DO NOTHING` convierte la revisión y la reclamación en una sola sentencia atómica, así que dos instancias del consumidor que compiten por el mismo mensaje no pueden avanzar ambas. El nombre del consumidor es parte de la clave, porque dos servicios distintos que consumen `PaymentCaptured` deben procesarlo cada uno una vez. El acuse de recibo ocurre solo después de la confirmación. La inserción en el libro mayor también te da una segunda línea de defensa: un índice único sobre `ledger_entries.payment_id` rechazaría un abono duplicado aunque el ID del mensaje fuera de algún modo distinto, lo cual es idempotencia semántica basada en la clave de negocio.

Un trabajo periódico borra de `processed_messages` las filas más antiguas que la ventana de retención, por ejemplo 14 días cuando la retención máxima del broker es de 7 días.

## Cuándo usarlo

- Tu broker o tu transporte garantiza la entrega al menos una vez, lo que casi siempre es el caso.
- Procesar un mensaje tiene un efecto secundario que no debe repetirse: se mueve dinero, se reserva inventario, se envía un correo, se crea un pedido.
- Reenvías mensajes desde una cola de mensajes muertos o reproduces un flujo después de un incidente.
- Los emisores reintentan las publicaciones cuando agotan su tiempo de espera, así que los duplicados pueden entrar al canal antes de que el broker vea siquiera un acuse de recibo.
- Ejecutas [Consumidores en competencia](../consumidores-en-competencia/) y un consumidor lento puede perder su arrendamiento mientras otra instancia toma el mismo mensaje.

## Cuándo no usarlo

- El manejador ya es idempotente por naturaleza, por ejemplo, sobrescribe una entrada de caché o hace upsert de una proyección por clave con una revisión de versión. Una tabla de deduplicación agrega coste sin beneficio.
- Los efectos duplicados son inofensivos y baratos, como recalcular una métrica o refrescar una entrada de un índice de búsqueda.
- El broker ofrece una deduplicación que cubre toda tu ventana de fallo y solo te importan las publicaciones duplicadas (por ejemplo, las colas FIFO de Amazon SQS dentro de su intervalo de deduplicación de cinco minutos). Sé honesto, eso sí, sobre la reentrega del lado del consumidor, que la deduplicación del lado del broker normalmente no cubre.
- Estás diseñando una API HTTP síncrona donde el cliente controla los reintentos. Ahí el patrón [Clave de idempotencia](../clave-de-idempotencia/), que guarda la respuesta para una clave proporcionada por el cliente y la devuelve al reintentar, encaja mejor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Hace que la entrega al menos una vez se comporte como un procesamiento de exactamente una vez para el propio estado del receptor | Requiere un ID de mensaje estable asignado por el emisor, que no todo productor proporciona |
| Permite que los brokers, los emisores y quienes operan reintenten y reenvíen con libertad | Agrega una escritura por mensaje y una tabla que hay que podar |
| Gestiona los duplicados concurrentes cuando se respalda con una restricción de unicidad | Solo cubre los efectos secundarios que están dentro de la misma transacción que el registro de deduplicación |
| Mantiene al manejador de negocio ajeno a la semántica de entrega | Una ventana de retención demasiado corta deja pasar los duplicados tardíos |

La tensión central está entre el alcance de la garantía y su coste. Un registro de deduplicación en la misma transacción de base de datos que el cambio de negocio es barato y hermético, pero solo para esa base de datos. En el momento en que el manejador llama a un proveedor de pagos, envía un correo o publica otro mensaje, la transacción ya no puede cubrir el efecto. Entonces necesitas empujar la idempotencia hacia fuera: pasa el ID del mensaje como clave de idempotencia a la API externa, publica los mensajes salientes mediante una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) para que se confirmen junto con el registro de deduplicación, o acepta un «posiblemente dos veces» documentado para los efectos de bajo riesgo como las notificaciones.

## Notas de implementación

- **Elige el ID con cuidado.** Un ID de entrega asignado por el broker cambia en cada publicación, así que no detecta las publicaciones duplicadas. Prefiere un ID fijado por el productor, idealmente derivado del evento de negocio, y llévalo en un encabezado. Consulta [Identificador de correlación](../identificador-de-correlación/) para la idea relacionada de IDs que ligan las respuestas con las solicitudes.
- **Acusa recibo después de confirmar.** Acusar recibo primero convierte los duplicados en pérdidas.
- **Gestiona los mensajes envenenados.** Si el manejador falla de forma determinista, el mensaje vuelve para siempre. Limita las entregas y enruta los fallos a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/).
- **Piensa en el orden.** La deduplicación no reordena. Si una actualización más antigua puede llegar después de una más nueva, usa números de versión para que el receptor ignore el estado obsoleto, o pon un [Resecuenciador](../resecuenciador/) antes.
- **Separa «en curso» de «terminado» para el trabajo largo.** Cuando el efecto no puede compartir una transacción, algunas implementaciones guardan un estado (`in-progress`, `completed`) con una expiración, para que una caída a la mitad permita que una entrega posterior reintente en lugar de tratarse como terminada.
- **No dependas solo de una caché.** Un conjunto en memoria o un [filtro de Bloom](https://en.wikipedia.org/wiki/Bloom_filter) pueden rechazar a bajo coste los duplicados obvios, pero los desalojos y los reinicios pierden la memoria. Trátalos como una optimización delante de la revisión durable.
- **Prueba las ventanas de caída.** Mata al consumidor después de confirmar y antes de acusar recibo, y entrega el mismo mensaje a dos instancias a la vez. Ambas pruebas deberían dejar exactamente un asiento en el libro mayor.

## Usos conocidos

- El EIP Idempotent Consumer de Apache Camel, con repositorios intercambiables respaldados por memoria, archivos, JDBC, Redis y otros.
- El `IdempotentReceiverInterceptor` de Spring Integration, que usa un almacén de metadatos para descartar o marcar los duplicados.
- Powertools for AWS Lambda ofrece una utilidad de idempotencia que registra los resultados del manejador en DynamoDB, indexados por un hash del evento.
- El Outbox de NServiceBus guarda los IDs de los mensajes entrantes y los mensajes salientes en la transacción de la base de datos de negocio para deduplicar el procesamiento.
- La detección de duplicados de Azure Service Bus y la deduplicación de las FIFO de Amazon SQS quitan los envíos duplicados dentro de una ventana de tiempo en el broker; complementan, en lugar de reemplazar, la idempotencia del lado del receptor.

## Patrones relacionados

- [Clave de idempotencia](../clave-de-idempotencia/): la contraparte de solicitud-respuesta, donde una clave proporcionada por el cliente permite que una API devuelva el resultado original al reintentar.
- [Entrega garantizada](../entrega-garantizada/): la razón por la que existen los duplicados; la entrega fiable y la recepción idempotente trabajan en pareja.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): reenviar desde él es seguro solo cuando el receptor es idempotente.
- [Consumidores en competencia](../consumidores-en-competencia/): los consumidores concurrentes hacen necesaria la revisión atómica de duplicados.
- [Cliente transaccional](../cliente-transaccional/): permite que el receptor confirme el registro de deduplicación, el efecto y el acuse de recibo como una unidad donde el broker lo admite.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): extiende la misma transacción para cubrir los mensajes que envía el receptor.
- [Reintento](../reintento/): los reintentos del lado emisor son seguros solo porque el receptor los tolera.
- [Almacén de mensajes](../almacén-de-mensajes/): un almacén relacionado de mensajes que se guardan para análisis, en lugar de IDs que se guardan para deduplicar.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 10, «Messaging Endpoints», presenta Idempotent Receiver. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Idempotent Receiver», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/IdempotentReceiver.html>
- Chris Richardson, «Pattern: Idempotent Consumer», microservices.io. <https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- Documentación de Apache Camel, «Idempotent Consumer». <https://camel.apache.org/components/latest/eips/idempotentConsumer-eip.html>
- Documentación de referencia de Spring Integration, «Idempotent Receiver Enterprise Integration Pattern». <https://docs.spring.io/spring-integration/reference/handler-advice/idempotent-receiver.html>
- Microsoft, «Duplicate detection», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Amazon Web Services, «Exactly-once processing in Amazon SQS», Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-exactly-once-processing.html>
- Powertools for AWS Lambda (TypeScript), «Idempotency». <https://docs.powertools.aws.dev/lambda/typescript/latest/features/idempotency/>
- Particular Software, «Outbox», documentación de NServiceBus. <https://docs.particular.net/nservicebus/outbox/>
