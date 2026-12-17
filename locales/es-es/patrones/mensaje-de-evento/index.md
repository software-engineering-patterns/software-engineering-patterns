---
title: Mensaje de evento
slug: mensaje-de-evento
category: enterprise-integration
kind: pattern
summary: Un mensaje que anuncia que algo pasó, para que cualquier aplicación interesada pueda reaccionar, sin que el emisor le pida a nadie que haga nada.
aliases:
  - Notificación de eventos
  - Event Message
  - Event Notification
tags:
  - messaging
  - integration
  - events
  - publish-subscribe
related:
  - mensaje
  - mensaje-de-comando
  - mensaje-de-documento
  - canal-de-publicación-suscripción
  - evento-de-dominio
  - transferencia-de-estado-transportada-por-eventos
  - suscriptor-duradero
  - observador
---
# Mensaje de evento

## Resumen

Un mensaje de evento es un [Mensaje](../mensaje/) que les dice a otras aplicaciones que algo pasó: se capturó un pago, un envío salió del almacén, un sensor cruzó un umbral. El emisor enuncia un hecho y sigue adelante; no sabe ni le importa qué aplicaciones reaccionan, si es que alguna lo hace. Los mensajes de evento normalmente viajan por un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) para que cada suscriptor interesado reciba su propia copia.

## También conocido como

Notificación de eventos (event notification), el nombre que Martin Fowler usa para los eventos que llevan poco más que «esto pasó». Los mensajes de evento son la unidad de comunicación en la [arquitectura dirigida por eventos](https://en.wikipedia.org/wiki/Event-driven_architecture).

## Intención

Notificar a otras aplicaciones de un cambio de forma fiable y asíncrona, sin acoplar a quien notifica con las aplicaciones que responden.

## Problema

Tu servicio de pagos captura un pago con tarjeta. Varias cosas deberían seguir. El servicio de pedidos marca el pedido como pagado. El servicio de correo envía un recibo. El modelo del equipo de fraude registra la transacción. El almacén de datos de finanzas registra el ingreso. El próximo trimestre, el programa de fidelización querrá otorgar puntos.

El enfoque ingenuo hace que el servicio de pagos llame a cada uno, o que le envíe a cada uno un [Mensaje de comando](../mensaje-de-comando/): «marca el pedido como pagado», «envía el recibo», «registra el ingreso». Ahora el servicio de pagos sabe de cada proceso posterior. Cada nueva reacción requiere un cambio de código y un despliegue en pagos. Si el servicio de correo está caído, el procesamiento de pagos debe decidir si falla, reintenta u omite. El equipo de pagos se vuelve un cuello de botella para funciones que no tienen nada que ver con los pagos.

Dale la vuelta a la pregunta. El servicio de pagos es la autoridad sobre un hecho: el pago P-88 del pedido 1042 se capturó a las 14:03:07. Todos los demás quieren saber ese hecho. Si pagos puede anunciarlo una vez, mediante un canal que se lo entregue a quien esté escuchando, las flechas de dependencia apuntan en la dirección correcta: los consumidores dependen de pagos, no al revés.

## Contexto y fuerzas

- **El productor no debería conocer a sus consumidores.** Acoplar al productor con una lista creciente de reacciones lo hace frágil y lento de cambiar.
- **Los tiempos importan.** El valor de un evento a menudo está en su oportunidad: una verificación de fraude de un pago que ocurrió ayer es menos útil.
- **El contenido varía.** Algunos consumidores solo necesitan «pasó»; otros necesitan suficientes datos para actuar sin llamar de vuelta. Decidir cuánto incluir es la decisión principal de diseño.
- **Los consumidores llegan y se van.** Un suscriptor nuevo debería poder empezar a escuchar sin ningún cambio en el productor.
- **La entrega es asíncrona y al menos una vez.** Los suscriptores pueden recibir duplicados y pueden ir atrasados; deben lidiar con ello.
- **Los eventos son hechos.** Algo que ya pasó no puede ser rechazado ni deshecho por un receptor, lo que cambia cómo se gestionan los errores.

## Solución

Cuando ocurre un cambio de estado, publica un mensaje que lo describa. Nombra el evento en pasado (`PaymentCaptured`, `ShipmentDispatched`), dale un identificador único y una marca de tiempo, identifica su origen y envíalo a un canal de publicación-suscripción. Cada suscriptor recibe su propia copia y reacciona de forma independiente.

Hohpe y Woolf distinguen las tres intenciones de mensaje por lo que más importa. En un [Mensaje de comando](../mensaje-de-comando/), es la operación que se invoca. En un [Mensaje de documento](../mensaje-de-documento/), es el contenido. En un mensaje de evento, los tiempos y el hecho del cambio importan más, y el contenido puede ser mínimo. También relacionan los estilos push y pull del patrón [Observador](../observador/) con la mensajería: en un modelo push, el evento lleva el estado cambiado; en un modelo pull, el evento solo dice que algo cambió, y los receptores interesados solicitan los detalles, a menudo con [Solicitud-respuesta](../solicitud-respuesta/).

Los participantes son:

- **Productor**: la aplicación dueña del cambio de estado que publica el evento.
- **Mensaje de evento**: lleva un tipo, un identificador único, el origen, la hora en que ocurrió, el sujeto (qué entidad cambió) y una carga opcional.
- **Canal de publicación-suscripción**: entrega una copia a cada suscriptor. Un [Suscriptor duradero](../suscriptor-duradero/) sigue recibiendo eventos incluso mientras está desconectado.
- **Suscriptores**: aplicaciones independientes que reaccionan, cada una por sus propias razones.

El espectro de diseño para el tamaño de la carga va de delgado a grueso:

- **Notificación delgada** (pull): `{ type: "PaymentCaptured", paymentId: "P-88" }`. Pequeña y estable, pero los suscriptores que necesitan detalles deben llamar de vuelta, lo que reintroduce el acoplamiento temporal y la carga en el productor.
- **Evento grueso** (push): el evento lleva el importe, la moneda, el identificador del pedido y el método. Los suscriptores actúan por su cuenta, a costa de un contrato más grande. En el extremo, esto se convierte en la [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/), donde el evento sirve también como documento.

## Estructura

```mermaid
flowchart LR
    P[Payment service] -->|PaymentCaptured| T((payments.events))
    T --> O[Order service: mark paid]
    T --> E[Email service: send receipt]
    T --> F[Fraud scoring: log transaction]
    T --> W[Finance warehouse: record revenue]
    T -.later.-> L[Loyalty service: award points]
```

El servicio de pagos publica un evento `PaymentCaptured`. El canal entrega una copia a cada suscripción. Cada suscriptor decide qué hacer. Cuando el equipo de fidelización publica su servicio, se suscribe al mismo canal; el servicio de pagos queda intacto. Si el servicio de correo está caído, su suscripción duradera acumula los eventos hasta que se recupere, y pagos nunca se entera.

## Ejemplo

Este ejemplo usa un sobre modelado a partir de la especificación [CloudEvents](https://cloudevents.io/), un formato neutral respecto a los proveedores para los metadatos de eventos que se mantiene bajo la Cloud Native Computing Foundation (CNCF). Sus atributos obligatorios son `specversion`, `id`, `source` y `type`.

```typescript
export interface CloudEvent<T> {
  specversion: "1.0";
  id: string;              // unique per source
  source: string;          // URI-reference identifying the producer
  type: string;            // reverse-DNS style event type
  time: string;            // when it happened, ISO 8601
  subject?: string;        // the entity the event is about
  datacontenttype?: string;
  data: T;
}

export interface PaymentCaptured {
  paymentId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  method: "card" | "wallet" | "bank-transfer";
  capturedAt: string;
}

export interface EventPublisher {
  publish(topic: string, event: CloudEvent<unknown>): Promise<void>;
}

export class PaymentEvents {
  constructor(private readonly publisher: EventPublisher) {}

  async paymentCaptured(payment: PaymentCaptured): Promise<void> {
    await this.publisher.publish("payments.events", {
      specversion: "1.0",
      id: crypto.randomUUID(),
      source: "/services/payments",
      type: "com.example.payments.PaymentCaptured.v1",
      time: payment.capturedAt,
      subject: `payments/${payment.paymentId}`,
      datacontenttype: "application/json",
      data: payment,
    });
  }
}
```

Un suscriptor filtra por tipo, ignora los eventos que no entiende (los tipos de evento nuevos nunca deben romper a los suscriptores antiguos) y deduplica por identificador de evento.

```typescript
export interface Subscription {
  subscribe(
    topic: string,
    subscriptionName: string,
    handler: (event: CloudEvent<unknown>) => Promise<void>,
  ): void;
}

export interface SeenEvents {
  // Returns false if the id was already recorded.
  markSeen(source: string, id: string): Promise<boolean>;
}

type EventHandler = (event: CloudEvent<unknown>) => Promise<void>;

export class EventRouter {
  private readonly handlers = new Map<string, EventHandler>();

  constructor(private readonly seen: SeenEvents) {}

  on<T>(type: string, handler: (data: T, event: CloudEvent<T>) => Promise<void>): this {
    this.handlers.set(type, (event) => handler(event.data as T, event as CloudEvent<T>));
    return this;
  }

  async dispatch(event: CloudEvent<unknown>): Promise<void> {
    const handler = this.handlers.get(event.type);
    if (!handler) return; // not interesting to this subscriber
    if (!(await this.seen.markSeen(event.source, event.id))) return; // duplicate
    await handler(event);
  }
}
```

Dos suscriptores independientes reaccionan al mismo evento. Ninguno sabe del otro, y el servicio de pagos no sabe de ninguno.

```typescript
declare const broker: EventPublisher & Subscription;
declare const emailSeen: SeenEvents;
declare const ordersSeen: SeenEvents;
declare function sendReceipt(orderId: string, amountCents: number, currency: string): Promise<void>;
declare function markOrderPaid(orderId: string, paymentId: string, at: string): Promise<void>;

// Email service
const emailRouter = new EventRouter(emailSeen).on<PaymentCaptured>(
  "com.example.payments.PaymentCaptured.v1",
  (p) => sendReceipt(p.orderId, p.amountCents, p.currency),
);
broker.subscribe("payments.events", "email-receipts", (e) => emailRouter.dispatch(e));

// Order service
const orderRouter = new EventRouter(ordersSeen).on<PaymentCaptured>(
  "com.example.payments.PaymentCaptured.v1",
  (p, event) => markOrderPaid(p.orderId, p.paymentId, event.time),
);
broker.subscribe("payments.events", "orders", (e) => orderRouter.dispatch(e));

// Payment service, after the capture is committed
const events = new PaymentEvents(broker);
await events.paymentCaptured({
  paymentId: "P-88",
  orderId: "ord-1042",
  amountCents: 25_800,
  currency: "USD",
  method: "card",
  capturedAt: new Date().toISOString(),
});
```

Cada nombre de suscripción («email-receipts», «orders») recibe su propia copia de cada evento. Varias instancias del servicio de pedidos que comparten la suscripción «orders» actúan como [Consumidores en competencia](../consumidores-en-competencia/), así que cada evento se procesa una vez por aplicación suscrita, no una vez por instancia.

## Cuándo usarlo

- Varias aplicaciones necesitan reaccionar al mismo cambio, y esperas que esa lista crezca.
- El productor no debería depender de los sistemas que reaccionan, ni siquiera saber de ellos.
- Quieres agregar comportamiento nuevo (analítica, auditoría, notificaciones) sin cambiar el sistema donde ocurre el cambio.
- Las reacciones posteriores pueden ocurrir un poco después y de forma independiente, en lugar de dentro de la transacción del productor.
- Estás construyendo flujos de trabajo coreografiados, donde cada servicio reacciona a los eventos de los demás en lugar de que se le diga qué hacer (consulta [Coreografía](../coreografía/)).

## Cuándo no usarlo

- Necesitas que una aplicación específica realice una acción específica y saber si la realizó. Eso es un [Mensaje de comando](../mensaje-de-comando/), posiblemente con una respuesta.
- El productor necesita una respuesta antes de poder continuar. Los eventos son de un solo sentido.
- El «evento» en realidad es una instrucción disfrazada, como `SendWelcomeEmailRequested` consumido por exactamente un servicio. Nombrarlo como evento oculta el acoplamiento en lugar de eliminarlo.
- El flujo de trabajo tiene reglas estrictas de orden y compensación a lo largo de muchos pasos. La coreografía pura de eventos se vuelve difícil de seguir; una [Orquestación](../orquestación/) con comandos puede ser más clara.
- Tu objetivo es replicar un registro completo a otros sistemas. Un [Mensaje de documento](../mensaje-de-documento/) o la transferencia de estado transportada por eventos expresa esa intención directamente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El productor está desacoplado de los consumidores; los suscriptores nuevos no necesitan cambios en el productor | Es difícil ver el flujo general, ya que ningún lugar lista quién reacciona |
| Reparto natural en abanico a muchas reacciones independientes | Los suscriptores pueden atrasarse, así que el sistema es eventualmente consistente |
| La disponibilidad del productor no depende de la disponibilidad de los suscriptores | La entrega al menos una vez significa que cada suscriptor debe gestionar duplicados |
| Los eventos forman un rastro de auditoría de qué pasó y cuándo | Los esquemas de eventos se vuelven contratos públicos difíciles de cambiar |
| Fomenta modelar el negocio en términos de hechos | Los eventos delgados provocan avalanchas de llamadas de vuelta; los gruesos amplían el contrato |

La tensión central está entre el desacoplamiento y la visibilidad. Los mensajes de evento permiten que el productor deje de preocuparse por las consecuencias, que es justo por lo que escalan a nivel organizacional. La misma propiedad significa que nadie tiene el panorama completo de lo que pasa después de que se captura un pago. Contrarréstalo con herramientas, no reintroduciendo el acoplamiento: un catálogo de eventos que liste los tipos y los suscriptores, [Rastreo distribuido](../rastreo-distribuido/) a través de los saltos de eventos e identificadores de correlación que unan los eventos de una transacción de negocio.

## Notas de implementación

- **Nombra los eventos en pasado.** `OrderPlaced`, no `PlaceOrder`. Si no puedes expresarlo como un hecho, probablemente es un comando.
- **Publica después de consolidar, de forma fiable.** Publicar antes de la consolidación en la base de datos anuncia cosas que pueden no ocurrir; publicar después puede perderse en una caída. Una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) resuelve ambas cosas.
- **Incluye identidad y tiempo.** Un identificador de evento único permite la deduplicación; una hora de ocurrencia (distinta de la hora de envío) permite a los suscriptores razonar sobre el orden y la obsolescencia.
- **Mantén deliberada la carga.** Empieza con lo que la mayoría de los suscriptores necesitan para actuar sin llamar de vuelta, y resiste la tentación de agregar cada campo «por si acaso». Cada campo se vuelve parte de un contrato público.
- **Tolera los eventos y los campos desconocidos.** Los suscriptores deben ignorar los tipos de evento y las propiedades que no entienden, o cada cambio del productor rompe a alguien.
- **No dependas de un orden global.** La mayoría de los brokers ordenan solo dentro de una partición o de una sesión. Usa la entidad como clave de los eventos si el orden por entidad importa, y revisa versiones o marcas de tiempo en los suscriptores.
- **Distínguelo de los eventos de dominio.** Un [Evento de dominio](../evento-de-dominio/) es un concepto de modelado dentro de un contexto delimitado; un mensaje de evento es cómo transmites algunos de esos hechos a otras aplicaciones. No todo evento de dominio merece publicarse.

## Usos conocidos

- CloudEvents es una especificación de la CNCF para describir los datos de eventos de forma común, admitida por Azure Event Grid, Knative Eventing y otras plataformas.
- Amazon EventBridge, Azure Event Grid y Google Cloud Eventarc enrutan mensajes de evento de los servicios de nube y de las aplicaciones hacia los suscriptores.
- Apache Kafka se usa ampliamente como log de eventos, con muchos grupos de consumidores que leen los mismos eventos de forma independiente.
- Los webhooks, como los que ofrecen GitHub y Stripe, entregan mensajes de evento por HTTP a URLs proporcionadas por los suscriptores.
- NServiceBus y MassTransit modelan los eventos como mensajes que se publican a todos los suscriptores, a diferencia de los comandos que se envían a un extremo.

## Patrones relacionados

- [Mensaje](../mensaje/): el patrón general; un mensaje de evento es una de sus intenciones.
- [Mensaje de comando](../mensaje-de-comando/): le pide a un receptor que actúe; un evento no le pide nada a nadie.
- [Mensaje de documento](../mensaje-de-documento/): enfatiza el contenido sobre los tiempos; un evento grueso se acerca a uno.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): el canal habitual para los eventos, que le da a cada suscriptor su propia copia.
- [Suscriptor duradero](../suscriptor-duradero/): conserva los eventos para los suscriptores que están temporalmente desconectados.
- [Observador](../observador/): el patrón dentro del proceso que los mensajes de evento extienden entre aplicaciones.
- [Evento de dominio](../evento-de-dominio/): el concepto de modelado que los mensajes de evento a menudo llevan.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): eventos que llevan suficiente estado para que los suscriptores mantengan copias locales.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Event Message», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventMessage.html>
- Martin Fowler, «What do you mean by 'Event-Driven'?», martinfowler.com, 2017. Separa la notificación de eventos, la transferencia de estado transportada por eventos, el event sourcing y CQRS. <https://martinfowler.com/articles/201701-event-driven.html>
- Martin Fowler, «Event Collaboration», martinfowler.com. <https://martinfowler.com/eaaDev/EventCollaboration.html>
- CloudEvents, «CloudEvents Specification», versión 1.0, CNCF. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- Chris Richardson, «Pattern: Domain event», microservices.io. <https://microservices.io/patterns/data/domain-event.html>
- Ben Stopford, *Designing Event-Driven Systems*, O'Reilly, 2018. <https://www.confluent.io/designing-event-driven-systems/>
- Microsoft, «Asynchronous messaging options», Azure Architecture Center. Analiza los eventos frente a los comandos y los mensajes. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Wikipedia, «Event-driven architecture». <https://en.wikipedia.org/wiki/Event-driven_architecture>
