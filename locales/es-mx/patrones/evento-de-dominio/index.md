---
title: Evento de dominio
slug: evento-de-dominio
category: domain-driven-design
kind: pattern
summary: Un registro inmutable de algo que pasó en el dominio y que les importa a las personas expertas en el dominio, nombrado en pasado y generado por el modelo para que otras partes del sistema puedan reaccionar.
aliases:
  - Evento de negocio
  - Domain Event
  - Business Event
tags:
  - domain-driven-design
  - events
  - eventual-consistency
  - decoupling
related:
  - agregado
  - servicio-de-aplicación
  - bandeja-de-salida-transaccional
  - fuente-de-eventos
  - mensaje-de-evento
  - transferencia-de-estado-transportada-por-eventos
  - contexto-delimitado
  - receptor-idempotente
---
# Evento de dominio

## Resumen

Un evento de dominio captura un hecho que le importa al negocio, como "factura pagada" o "envío retrasado", como un objeto en el modelo. El agregado que hizo el cambio genera el evento; los manejadores en otro lado reaccionan a él, dentro del mismo contexto delimitado o, después de una traducción, en otros contextos. Los eventos convierten los efectos secundarios ocultos en partes explícitas y con nombre del lenguaje ubicuo.

## También conocido como

Evento de negocio (Business Event). Dentro de un solo proceso el mecanismo a veces se llama "despacho de eventos de dominio"; una vez que un evento cruza un contexto delimitado normalmente se llama evento de integración.

## Intención

Hacer explícitas y de primera clase las cosas importantes que pasan en un dominio, para que el modelo pueda decir "esto pasó" sin saber quién necesita escucharlo, y para que las reacciones a un cambio puedan agregarse, quitarse o diferirse sin tocar el código que hizo el cambio.

## Problema

Un equipo de facturación es dueño de un agregado `Invoice`. Cuando llega el último pago, deben seguir varias cosas: los recordatorios de pago deberían detenerse, la retención de crédito de la persona cliente debería levantarse, el almacén debería liberar un envío retenido y contabilidad quiere un asiento en el libro mayor. La primera versión pone todo eso dentro de `Invoice.recordPayment`, o dentro del servicio que lo llama. El método ahora depende del programador de recordatorios, del sistema de crédito, del cliente del almacén y del libro mayor. Cada reacción nueva significa editar el código de pagos. Las pruebas de "registrar un pago" necesitan cuatro fakes. Y como todo pasa en una sola transacción, una llamada lenta al almacén mantiene un candado de base de datos sobre la factura.

Peor aún, se pierde la conversación de negocio. La gente de finanzas habla de "cuando se paga una factura" como un momento que dispara cosas. El código no tiene ese momento; tiene una comparación numérica enterrada a la mitad de un método, seguida de una lista de llamadas.

## Contexto y fuerzas

- **Las personas expertas hablan en eventos.** "Cuando se envía un pedido", "una vez que la póliza vence", "después de que se aprueba la reclamación". Los eventos suelen ser la parte más clara del lenguaje ubicuo, como muestran prácticas como [Event Storming](../event-storming/).
- **Los agregados deberían mantenerse pequeños y enfocados.** Un agregado protege sus propios invariantes; no debería orquestar otros agregados ni sistemas.
- **Algunas reacciones deben ser consistentes, la mayoría solo necesita ser eventual.** Detener los recordatorios puede retrasarse unos segundos. Pocas cosas necesitan de verdad confirmarse en la misma transacción que el pago. La [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency) entre agregados suele ser aceptable y mucho más barata.
- **Otros contextos delimitados necesitan enterarse.** Envíos y contabilidad viven en otro lado, con sus propios modelos y calendarios de liberación.
- **Los mensajes pueden perderse o duplicarse.** Una vez que los eventos salen del proceso, enfrentas los problemas habituales de los sistemas distribuidos.
- **La indirección tiene un costo.** Cada evento hace más difícil seguir el flujo de control en un depurador.

## Solución

Modela cada suceso importante como un objeto de evento inmutable con un nombre en pasado tomado del lenguaje ubicuo, una marca de tiempo, la identidad del agregado que lo generó y los datos que quien lo lee necesita para entender lo que pasó. El agregado registra los eventos como parte de sus cambios de estado. Después de persistir el cambio, la capa de aplicación despacha los eventos a los manejadores.

Los participantes son:

- **Evento de dominio**: un valor inmutable pequeño, nombrado como un hecho (`InvoicePaid`, no `PayInvoice`). Lleva un identificador para que los manejadores puedan detectar duplicados.
- **Agregado que lo genera**: el [Agregado](../agregado/) cuyo cambio de estado constituye el evento. Decide cuándo ocurre el evento; esa decisión es una regla de negocio.
- **Recolector**: el lugar donde los eventos esperan hasta despacharse, normalmente una lista en el agregado que el [Servicio de aplicación](../servicio-de-aplicación/) vacía.
- **Despachador**: un mecanismo de [publicación-suscripción](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) en proceso que enruta cada evento a sus manejadores.
- **Manejadores**: código que reacciona, normalmente ejecutando otro caso de uso contra otro agregado, o traduciendo el evento para el mundo exterior.
- **Bandeja de salida y traductor** (para la entrega entre contextos): un almacén que guarda los mensajes salientes en la misma transacción que el agregado, más un mapeo de los eventos de dominio internos a mensajes de integración estables y versionados.

Los eventos de dominio son primero un patrón de modelado y después un patrón de mensajería. El trabajo de modelado (encontrar los eventos que les importan a las personas expertas y nombrarlos bien) aporta valor aunque cada manejador se ejecute de forma síncrona en el mismo proceso.

## Estructura

```mermaid
sequenceDiagram
    participant AS as Application service
    participant Inv as Invoice aggregate
    participant DB as Database (aggregate + outbox)
    participant D as Dispatcher
    participant H as Local handler
    participant Relay as Outbox relay
    AS->>Inv: recordPayment(amount)
    Inv-->>Inv: record PaymentRecorded, InvoicePaid
    AS->>Inv: pullEvents()
    AS->>DB: save invoice, append integration events (one transaction)
    AS->>D: dispatch(events)
    D->>H: InvoicePaid
    Relay->>DB: read unpublished messages
    Relay-->>Relay: publish to broker for other contexts
```

El servicio de aplicación llama al agregado, que registra eventos a medida que cambia de estado. El servicio recolecta esos eventos, guarda el agregado junto con los mensajes de integración salientes y despacha los eventos de dominio a los manejadores locales. Un proceso de retransmisión aparte reenvía las filas de la bandeja de salida a un broker de mensajes, donde otros contextos delimitados los consumen.

## Ejemplo

Un contexto de facturación. `Invoice` genera `PaymentRecorded` por cada pago e `InvoicePaid` cuando el saldo llega a cero. Decidir que una factura está pagada es trabajo del agregado; reaccionar a ello no lo es.

```typescript
// ---- Domain events: immutable, past tense, self-describing ----
interface EventBase {
  readonly eventId: string;
  readonly occurredAt: Date;
  readonly invoiceId: string;
}
export interface PaymentRecorded extends EventBase {
  readonly type: "PaymentRecorded";
  readonly amountCents: number;
}
export interface InvoicePaid extends EventBase {
  readonly type: "InvoicePaid";
  readonly customerId: string;
  readonly totalCents: number;
}
export type InvoiceEvent = PaymentRecorded | InvoicePaid;

// ---- Aggregate: decides when events happen ----
export class Invoice {
  private pending: InvoiceEvent[] = [];

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly totalCents: number,
    private paidCents = 0,
  ) {}

  get isPaid(): boolean {
    return this.paidCents >= this.totalCents;
  }

  recordPayment(amountCents: number, now: Date): void {
    if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error("Payment must be a positive amount");
    if (this.isPaid) throw new Error(`Invoice ${this.id} is already paid`);

    this.paidCents += amountCents;
    this.pending.push({ type: "PaymentRecorded", eventId: crypto.randomUUID(), occurredAt: now, invoiceId: this.id, amountCents });

    if (this.isPaid) {
      this.pending.push({
        type: "InvoicePaid", eventId: crypto.randomUUID(), occurredAt: now,
        invoiceId: this.id, customerId: this.customerId, totalCents: this.totalCents,
      });
    }
  }

  pullEvents(): InvoiceEvent[] {
    const raised = this.pending;
    this.pending = [];
    return raised;
  }
}
```

Un pequeño despachador con tipos enruta cada evento a los manejadores registrados para su tipo. El helper `Extract` le da a cada manejador el tipo de evento preciso que pidió.

```typescript
type EventOfType<K extends InvoiceEvent["type"]> = Extract<InvoiceEvent, { type: K }>;
type AnyHandler = (event: InvoiceEvent) => Promise<void>;

export class DomainEventDispatcher {
  private readonly handlers = new Map<InvoiceEvent["type"], AnyHandler[]>();

  on<K extends InvoiceEvent["type"]>(type: K, handler: (event: EventOfType<K>) => Promise<void>): void {
    const list = this.handlers.get(type) ?? [];
    list.push((event) => handler(event as EventOfType<K>));
    this.handlers.set(type, list);
  }

  async dispatch(events: readonly InvoiceEvent[]): Promise<void> {
    for (const event of events) {
      for (const handler of this.handlers.get(event.type) ?? []) await handler(event);
    }
  }
}
```

El servicio de aplicación guarda la factura, escribe un mensaje de integración traducido en la bandeja de salida en la misma transacción y luego despacha los eventos de dominio a los manejadores locales. Solo `InvoicePaid` se publica fuera del contexto; `PaymentRecorded` se queda interno.

```typescript
export interface IntegrationMessage {
  id: string;
  type: string;
  schemaVersion: number;
  occurredAt: string;
  payload: Record<string, unknown>;
}

interface InvoiceRepository { get(id: string): Promise<Invoice>; save(invoice: Invoice): Promise<void> }
interface Outbox { append(messages: readonly IntegrationMessage[]): Promise<void> }
interface TransactionRunner { inTransaction<T>(work: () => Promise<T>): Promise<T> }

// The published contract is separate from the internal event shape.
function toIntegrationMessage(event: InvoicePaid): IntegrationMessage {
  return {
    id: event.eventId,
    type: "billing.invoice-paid",
    schemaVersion: 1,
    occurredAt: event.occurredAt.toISOString(),
    payload: { invoiceId: event.invoiceId, customerId: event.customerId, amountCents: event.totalCents },
  };
}

export class PaymentsService {
  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly dispatcher: DomainEventDispatcher,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async recordPayment(invoiceId: string, amountCents: number): Promise<void> {
    const events = await this.tx.inTransaction(async () => {
      const invoice = await this.invoices.get(invoiceId);
      invoice.recordPayment(amountCents, this.now());
      const raised = invoice.pullEvents();
      await this.invoices.save(invoice);
      const outgoing = raised.filter((e): e is InvoicePaid => e.type === "InvoicePaid").map(toIntegrationMessage);
      await this.outbox.append(outgoing);
      return raised;
    });
    await this.dispatcher.dispatch(events);
  }
}

// ---- Wiring: reactions are added without touching Invoice ----
interface ReminderSchedule { cancelFor(invoiceId: string): Promise<void> }
declare const reminders: ReminderSchedule;
declare const invoices: InvoiceRepository;
declare const outbox: Outbox;
declare const tx: TransactionRunner;

const dispatcher = new DomainEventDispatcher();
dispatcher.on("InvoicePaid", async (event) => {
  await reminders.cancelFor(event.invoiceId); // idempotent: canceling twice is fine
});
dispatcher.on("PaymentRecorded", async (event) => {
  console.info(`payment of ${event.amountCents} cents on ${event.invoiceId}`);
});

const payments = new PaymentsService(invoices, outbox, tx, dispatcher);
await payments.recordPayment("inv-2026-0042", 12_500);
```

Se ven dos decisiones de diseño. Primero, los manejadores locales se ejecutan después del commit, así que el pago nunca se revierte porque el servicio de recordatorios tuvo un tropiezo; si el proceso se cae entre el commit y el despacho, el recordatorio se cancela tarde o mediante un barrido periódico, lo que este negocio acepta. Segundo, todo aquello de lo que depende otro contexto pasa por la bandeja de salida, así que no puede perderse aunque el proceso muera.

## Cuándo usarlo

- Las personas expertas en el dominio describen el negocio en términos de cosas que pasan, y esos momentos disparan más trabajo.
- Un cambio en un agregado debería causar cambios en otros agregados, y la consistencia eventual entre ellos es aceptable.
- Otros contextos delimitados o servicios necesitan enterarse de los cambios sin que la fuente los llame directamente.
- Quieres un registro de lo que pasó y cuándo, en términos de negocio, apto para la auditoría.
- Se agregan seguido reacciones nuevas a eventos existentes, y quieres agregarlas sin editar el código que genera el evento.

## Cuándo no usarlo

- Para aplicaciones simples donde una llamada directa a un método es clara y a nadie más le importa el cambio. Un evento con exactamente un manejador que debe ejecutarse de forma síncrona es una llamada a función indirecta.
- Cuando la reacción debe ser atómica con el cambio y vive en el mismo agregado. Ponla en el método del agregado en su lugar.
- Como un comando disfrazado. "SendWelcomeEmail" formulado como "WelcomeEmailRequested" sigue siendo un comando; modélalo como tal.
- Cuando tu equipo todavía no puede operar la infraestructura para la entrega confiable entre procesos (retransmisión de la bandeja de salida, broker, consumidores idempotentes). Empieza con eventos en proceso.
- Para cambios técnicos de alta frecuencia (caché actualizada, fila modificada) que no tienen significado de negocio. Esas son notificaciones de infraestructura, no eventos de dominio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Hace explícitos los momentos de negocio en el código y en la conversación | El flujo de control se vuelve más difícil de rastrear y depurar |
| Desacopla el origen de un cambio de sus reacciones | El orden, la duplicación y la pérdida deben manejarse una vez que los eventos salen del proceso |
| Mantiene pequeños los agregados y cortas las transacciones | La consistencia eventual confunde a las personas usuarias y desarrolladoras que esperan efectos inmediatos |
| Hace posible la integración entre contextos delimitados sin llamadas directas | Los esquemas de los eventos se vuelven contratos difíciles de cambiar |
| Sostiene los rastros de auditoría, la analítica y más adelante la [Fuente de eventos](../fuente-de-eventos/) | Es fácil producir de más eventos que nadie usa |

La tensión central está entre el desacoplamiento y la trazabilidad. Cada evento que agregas afloja el vínculo entre causa y efecto, que es exactamente lo que hace al sistema fácil de extender, y exactamente lo que hace difícil responder "¿por qué pasó esto?" a las tres de la mañana. Mantén el equilibrio limitando los eventos a hechos que las personas expertas reconocen, manteniendo el registro de los manejadores en un solo lugar visible y propagando un identificador de correlación desde la solicitud que dispara todo a través de cada evento y manejador para que los rastros sigan conectados.

## Notas de implementación

- **Evento de dominio frente a evento de integración.** Los eventos de dominio son internos a un [Contexto delimitado](../contexto-delimitado/) y pueden cambiar con el modelo. Los eventos de integración, enviados como un [Mensaje de evento](../mensaje-de-evento/) en un broker, son un contrato público. Traduce entre ellos de forma explícita, como hace el ejemplo, en lugar de publicar tus clases internas.
- **Evento de dominio frente a Fuente de eventos.** Con la [Fuente de eventos](../fuente-de-eventos/), los eventos son el sistema de registro y el estado del agregado se deriva de ellos. Puedes usar eventos de dominio sin fuente de eventos; la mayoría de los sistemas lo hacen.
- **Eventos delgados o gruesos.** Un evento delgado lleva identificadores y deja que los consumidores pidan los detalles. Un evento grueso lleva el estado que los consumidores necesitan, que es la [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/). Los eventos gruesos reducen el acoplamiento en tiempo de ejecución y aumentan el acoplamiento al esquema.
- **Cuándo despachar.** Despachar antes del commit permite que los manejadores se unan a la misma transacción, lo que es simple pero acopla los agregados y alarga los candados. Despachar después del commit es más seguro para el origen pero puede perder reacciones ante una caída. La [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) cierra ese hueco para todo lo que importa.
- **Manejadores idempotentes.** La entrega entre procesos es al menos una vez. Usa el identificador del evento para convertir a cada consumidor en un [Receptor idempotente](../receptor-idempotente/).
- **Nombra los eventos en pasado, desde el dominio.** `InvoicePaid` es un hecho. `InvoiceUpdated` no dice nada; `InvoiceStatusChangedToPaid` filtra la implementación.
- **El despacho estático es una trampa.** Los primeros artículos "Domain Events" de Udi Dahan usaban una llamada estática `DomainEvents.Raise` desde dentro de las entidades. El consenso posterior, reflejado en la guía de Microsoft, es recolectar los eventos en el agregado y despacharlos desde la capa de aplicación, lo que es más fácil de probar y de razonar.
- **Versiona desde el primer día.** Pon una versión de esquema en cada mensaje de integración y sigue cambios aditivos y compatibles hacia atrás.

## Usos conocidos

- Spring Data admite los eventos de dominio mediante la anotación `@DomainEvents` y la clase base `AbstractAggregateRoot`, publicando eventos cuando un agregado se guarda mediante un repositorio.
- La aplicación de referencia eShopOnContainers de Microsoft genera eventos de dominio en los agregados y los despacha mediante MediatR antes de guardar, como documenta la guía de arquitectura de microservicios .NET.
- Axon Framework para Java construye su modelo de programación alrededor de eventos aplicados por los agregados y atendidos por manejadores de eventos.

## Patrones relacionados

- [Agregado](../agregado/): genera eventos de dominio cuando su estado cambia de una forma significativa.
- [Servicio de aplicación](../servicio-de-aplicación/): recolecta los eventos después del caso de uso y los despacha o los guarda.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): hace confiable la publicación de eventos hacia otros servicios.
- [Fuente de eventos](../fuente-de-eventos/): guarda el flujo de eventos como la fuente de verdad en lugar de como un efecto secundario.
- [Mensaje de evento](../mensaje-de-evento/): el patrón de mensajería usado para llevar los eventos de integración entre contextos.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): un estilo de evento que lleva suficientes datos para que los consumidores no tengan que pedir más.
- [Contexto delimitado](../contexto-delimitado/): la frontera que separa los eventos de dominio internos de los eventos de integración publicados.
- [Receptor idempotente](../receptor-idempotente/): cómo los consumidores lidian con las entregas duplicadas.
- [Observador](../observador/): el patrón orientado a objetos en proceso al que se parece el despachador.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015. Agrega los eventos de dominio a los patrones del libro original. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 8, "Domain Events". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, "Domain Event", martinfowler.com, 2005. <https://martinfowler.com/eaaDev/DomainEvent.html>
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft, "Domain events: Design and implementation", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation>
- Chris Richardson, "Pattern: Domain event", microservices.io. <https://microservices.io/patterns/data/domain-event.html>
- Udi Dahan, "Domain Events - Salvation", udidahan.com, 2009. <https://udidahan.com/2009/06/14/domain-events-salvation/>
- Mathias Verraes, "Domain Events", verraes.net, 2014. <https://verraes.net/2014/11/domain-events/>
- Harry Percival y Bob Gregory, *Architecture Patterns with Python*, O'Reilly, 2020, capítulo 8, "Events and the Message Bus". <https://www.cosmicpython.com/book/chapter_08_events_and_message_bus.html>
- Referencia de Spring Data Commons, "Publishing Events from Aggregate Roots". <https://docs.spring.io/spring-data/commons/reference/repositories/core-domain-events.html>
