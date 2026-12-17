---
title: Dirección de retorno
slug: dirección-de-retorno
category: enterprise-integration
kind: pattern
summary: El mensaje de solicitud lleva la dirección del canal a donde debe ir la respuesta, para que un respondedor pueda contestarle a cualquier solicitante sin conocerlo de antemano.
aliases:
  - Responder a
  - Return Address
  - Reply-To
tags:
  - messaging
  - integration
  - routing
  - request-reply
related:
  - solicitud-respuesta
  - identificador-de-correlación
  - hoja-de-ruta
  - activador-de-servicios
  - pasarela-de-mensajería
  - canal-de-mensajes-inválidos
  - canal-de-mensajes-muertos
  - enrutador-de-mensajes
---
# Dirección de retorno

## Resumen

Una dirección de retorno es un encabezado en un mensaje de solicitud que nombra el canal a donde debe enviarse la respuesta. El respondedor lo lee y envía su respuesta ahí, en lugar de a un canal de respuestas fijo y escrito en el código. Esto permite que un respondedor sirva a muchos solicitantes, que cada solicitante elija dónde caen sus respuestas, e incluso que un solicitante dirija la respuesta a un componente completamente distinto.

## También conocido como

Reply-To (responder a), el nombre que usan la mayoría de las APIs de mensajería (`JMSReplyTo` en Jakarta Messaging, `reply_to` en el Advanced Message Queuing Protocol (AMQP), `ReplyTo` en Azure Service Bus) y el encabezado `Reply-To` del correo electrónico.

## Intención

Decirle al respondedor a dónde enviar la respuesta, para que los respondedores se mantengan independientes de las aplicaciones que los llaman.

## Problema

Tu servicio de verificación de crédito contesta una pregunta: ¿puede este cliente empresarial hacer un pedido de este tamaño a crédito? Tres aplicaciones distintas se lo preguntan.

- El servicio de pedidos en línea pregunta durante el pago. Ejecuta diez instancias, y cada una necesita sus propias respuestas, porque cada una tiene en memoria al cliente que está esperando.
- La herramienta de gestión de relaciones con clientes (CRM) de los representantes de ventas pregunta cuando un representante redacta una cotización grande. Sus respuestas deberían caer en la propia cola del CRM.
- Un trabajo nocturno de revisión de cuentas pregunta por cada cuenta activa. Quiere que las respuestas no vayan a él sino a un agregador de resultados que construye un informe.

La primera versión del servicio de crédito envía cada respuesta a `credit.replies`. Ahora las instancias de pedidos reciben las respuestas de las demás y las del CRM, y deben filtrarlas o reenviarlas. Agregar el CRM implicó un cambio de código en el servicio de crédito para enviar sus respuestas a otro sitio, basándose en alguna suposición sobre quién preguntó. El trabajo nocturno es imposible sin otro caso especial más.

El servicio de crédito no debería necesitar saber quiénes son sus llamadores ni cómo están desplegados. Su trabajo es contestar la pregunta y poner la respuesta donde quien pregunta la quiera.

## Contexto y fuerzas

- **Los respondedores deberían ser reutilizables.** Un servicio que escribe en su código los canales de respuesta de sus llamadores debe cambiar cada vez que aparece un llamador nuevo.
- **Los solicitantes conocen su propia topología.** Solo quien llama sabe si las respuestas deberían ir a una cola de instancia, a una cola compartida o a otro componente.
- **Los mensajes no llevan un origen inherente.** A diferencia de una conexión TCP, un mensaje que se saca de una cola no tiene un camino integrado de vuelta al emisor.
- **Los canales de respuesta pueden ser temporales.** Muchos solicitantes crean una cola de corta vida por instancia o por sesión, cuyo nombre no se conoce de antemano.
- **Una dirección que proporciona quien llama es una entrada.** Si un atacante o un bug pueden fijarla, el respondedor podría enviar datos al lugar equivocado.
- **Algunas solicitudes no necesitan respuesta.** El respondedor debe comportarse de forma sensata cuando no se da ninguna dirección.

## Solución

El solicitante pone la dirección del canal de respuestas que eligió en un encabezado del mensaje de solicitud. El respondedor, cuando tiene un resultado, lee ese encabezado y envía la respuesta al canal nombrado. El respondedor no contiene ningún conocimiento de a dónde van las respuestas; simplemente sigue las instrucciones de cada solicitud.

El nombre viene del remitente de una carta en papel: quien contesta la carta no necesita conocer al remitente de antemano, porque el sobre dice a dónde escribir de vuelta. La dirección tampoco tiene que ser la del propio solicitante. Un solicitante puede dirigir las respuestas a otra aplicación que las procesará, lo que separa el componente que pregunta del componente que gestiona la respuesta.

Los participantes son:

- **Solicitante**: elige el canal de respuestas y estampa su dirección en la solicitud.
- **Mensaje de solicitud**: lleva la dirección de retorno en un encabezado, normalmente junto con un [Identificador de correlación](../identificador-de-correlación/).
- **Respondedor**: lee la dirección de retorno y envía ahí la respuesta. Normalmente es un [Activador de servicios](../activador-de-servicios/) o una envoltura genérica de respuesta alrededor de un servicio.
- **Canal de respuestas**: el destino nombrado en el encabezado. Puede pertenecer al solicitante o a un tercero.

Una dirección de retorno responde a «¿a dónde debe ir la respuesta?». El identificador de correlación responde a «¿para qué solicitud es esta respuesta?». La mayoría de los diseños de [Solicitud-respuesta](../solicitud-respuesta/) necesitan ambos.

También se distingue de los patrones de enrutamiento. Una [Hoja de ruta](../hoja-de-ruta/) lleva todo un itinerario de pasos de procesamiento, y cada paso reenvía el mensaje al siguiente. Un [Enrutador de mensajes](../enrutador-de-mensajes/) decide los destinos a partir de reglas o del contenido. Una dirección de retorno es el caso más simple: un destino, elegido por el emisor, usado una vez para la respuesta.

## Estructura

```mermaid
flowchart LR
    O[Ordering instance 4] -->|replyTo=ordering.4.replies| Q((credit.requests))
    C[CRM tool] -->|replyTo=crm.credit-replies| Q
    N[Nightly review job] -->|replyTo=accounts.review-results| Q
    Q --> S[Credit check service]
    S -->|reply| R1((ordering.4.replies))
    S -->|reply| R2((crm.credit-replies))
    S -->|reply| R3((accounts.review-results))
    R3 --> A[Review results aggregator]
```

Los tres solicitantes envían a la misma cola de solicitudes. El servicio de crédito gestiona cada solicitud de la misma forma y luego envía la respuesta al canal que la solicitud haya nombrado. La instancia de pedidos 4 recibe solo sus propias respuestas. El CRM recibe sus respuestas en su cola. Las respuestas del trabajo nocturno van a un agregador, del que el trabajo nunca recibe noticias directamente.

## Ejemplo

El lado del respondedor lee la dirección de retorno, la revisa contra una política y envía ahí la respuesta. Las solicitudes con una dirección inválida se desvían, no se contestan.

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string;
  replyTo?: string;
  correlationId?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  consume(channel: string, handler: (message: Message) => Promise<void>): void;
}

// A caller-supplied destination is untrusted input.
export interface ReturnAddressPolicy {
  allows(address: string): boolean;
}

export class PrefixPolicy implements ReturnAddressPolicy {
  constructor(private readonly allowedPrefixes: readonly string[]) {}
  allows(address: string): boolean {
    return /^[a-z0-9.-]+$/.test(address) && this.allowedPrefixes.some((p) => address.startsWith(p));
  }
}

export interface CreditCheckRequest {
  customerId: string;
  amountCents: number;
  currency: string;
}

export interface CreditDecision {
  customerId: string;
  approved: boolean;
  availableCreditCents: number;
  reason?: string;
}

export class CreditCheckReplier {
  constructor(
    private readonly broker: Broker,
    private readonly policy: ReturnAddressPolicy,
    private readonly decide: (request: CreditCheckRequest) => Promise<CreditDecision>,
  ) {}

  start(requestChannel: string): void {
    this.broker.consume(requestChannel, (message) => this.onRequest(message));
  }

  private async onRequest(request: Message): Promise<void> {
    const { replyTo, messageId, correlationId } = request.headers;

    if (replyTo === undefined) {
      // No return address: nobody wants an answer. Decide anyway if it has side effects; here it does not.
      return;
    }
    if (!this.policy.allows(replyTo)) {
      await this.broker.send("credit.invalid-requests", request);
      return;
    }

    const decision = await this.decide(request.body as CreditCheckRequest);
    await this.broker.send(replyTo, {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: "credit.CreditDecision.v1",
        correlationId: correlationId ?? messageId,
      },
      body: decision,
    });
  }
}
```

Los solicitantes eligen sus propias direcciones. Observa que el trabajo nocturno envía las respuestas a otra aplicación.

```typescript
declare const broker: Broker;
declare const instanceId: string;
declare function evaluateCredit(request: CreditCheckRequest): Promise<CreditDecision>;
declare function activeAccounts(): AsyncIterable<{ customerId: string; exposureCents: number }>;

// Credit service: knows nothing about its callers.
new CreditCheckReplier(
  broker,
  new PrefixPolicy(["ordering.", "crm.", "accounts."]),
  evaluateCredit,
).start("credit.requests");

// Ordering service instance: replies come back to this instance only.
async function requestCreditCheck(customerId: string, amountCents: number): Promise<string> {
  const messageId = crypto.randomUUID();
  await broker.send("credit.requests", {
    headers: {
      messageId,
      messageType: "credit.CheckCredit.v1",
      replyTo: `ordering.${instanceId}.replies`,
      correlationId: messageId,
    },
    body: { customerId, amountCents, currency: "USD" } satisfies CreditCheckRequest,
  });
  return messageId; // the caller waits for a reply with this correlation id
}

// Nightly review job: fire the requests, let the aggregator handle the answers.
async function runNightlyReview(runId: string): Promise<void> {
  for await (const account of activeAccounts()) {
    await broker.send("credit.requests", {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: "credit.CheckCredit.v1",
        replyTo: "accounts.review-results",
        correlationId: `${runId}:${account.customerId}`,
      },
      body: { customerId: account.customerId, amountCents: account.exposureCents, currency: "USD" },
    });
  }
}
```

El servicio de crédito nunca cambió para admitir al CRM ni al trabajo nocturno. El trabajo nocturno ni siquiera escucha las respuestas; el agregador en `accounts.review-results` las consume y usa el identificador de la ejecución dentro del identificador de correlación para agruparlas en un informe. Esa separación entre preguntar y gestionar es la parte de este patrón que los equipos pasan por alto con más frecuencia.

## Cuándo usarlo

- Un respondedor sirve a varios solicitantes, o lo hará en el futuro.
- Los solicitantes se ejecutan como varias instancias, cada una necesitando sus propias respuestas, o usan colas de respuesta temporales cuyos nombres no se conocen de antemano.
- El componente que debería procesar la respuesta es distinto del que envía la solicitud, como un trabajo por lotes que alimenta un [Agregador](../agregador/).
- Quieres que el respondedor pueda desplegarse y probarse sin conocer la topología de sus llamadores.
- Estás construyendo una capa genérica de solicitud-respuesta, como una [Pasarela de mensajería](../pasarela-de-mensajería/), que comparten muchos servicios.

## Cuándo no usarlo

- Hay exactamente un solicitante y un canal de respuestas fijo, y eso no va a cambiar. Un canal de respuestas configurado es más simple y evita validar la entrada de quien llama.
- La interacción es de un solo sentido. Los comandos y los eventos que no esperan respuesta no deberían llevar dirección de retorno, para que los respondedores no desperdicien trabajo enviando respuestas que nadie lee.
- El mensaje debe pasar por varios pasos de procesamiento antes de un destino final. Usa una [Hoja de ruta](../hoja-de-ruta/) o un [Gestor de procesos](../gestor-de-procesos/).
- Los destinos de las respuestas deben decidirse por una política central (cumplimiento, residencia de datos) en lugar de por quienes llaman. Enruta las respuestas mediante un [Enrutador de mensajes](../enrutador-de-mensajes/) que controle el equipo de plataforma.
- El transporte ya ofrece un camino de vuelta, como con las respuestas de HTTP o gRPC. Agregar ahí un encabezado reply-to duplica lo que hace la conexión.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los respondedores sirven a cualquier número de solicitantes sin cambios de código | El destino de la respuesta es una entrada que proporciona quien llama y que debe validarse |
| Los solicitantes eligen colas de instancia, colas compartidas o manejadores de terceros | Las respuestas a colas borradas o temporales fallan y necesitan un plan alternativo |
| Separa el componente que pregunta del que gestiona la respuesta | Los flujos son más difíciles de rastrear porque los destinos se deciden en tiempo de ejecución |
| Funciona con canales de respuesta temporales y con nombres dinámicos | El respondedor necesita permiso de envío a muchos destinos |
| Un encabezado pequeño y estándar que admiten la mayoría de los brokers | Sin un identificador de correlación, el solicitante todavía no puede emparejar las respuestas |

La tensión central está entre la flexibilidad y el control. Dejar que cada solicitud diga a dónde va su respuesta hace reutilizables a los respondedores y deja a los solicitantes libres de organizar su propia topología, pero le entrega una decisión de enrutamiento a quien llama. En un sistema interno de confianza, ese es casi siempre el intercambio correcto. A través de fronteras de confianza, restríngelo: permite solo un conjunto conocido de destinos, limita los permisos de envío del respondedor y enruta las solicitudes con direcciones inválidas a un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/).

## Notas de implementación

- **Usa el encabezado estándar del broker.** Prefiere `JMSReplyTo`, la propiedad `reply-to` de AMQP o `ReplyTo` de Service Bus antes que un campo personalizado, para que las herramientas y los frameworks lo reconozcan.
- **Valida la dirección.** Revisa la sintaxis y una lista de permitidos, y dale al respondedor solo los permisos de envío que necesita. De lo contrario, una solicitud mal formada o maliciosa puede hacer que el respondedor envíe datos a cualquier lugar al que pueda llegar.
- **Gestiona las respuestas que no pueden entregarse.** Una cola de respuesta temporal desaparece cuando su solicitante muere. Captura el fallo del envío, regístrala con el identificador de correlación y sigue adelante; no reintentes para siempre ni bloquees la cola de solicitudes. Algunos equipos envían esas respuestas a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/).
- **Decide qué significa una dirección faltante.** Normalmente significa «no se quiere respuesta». Documéntalo, y realiza el trabajo de todos modos si la solicitud es un comando con efectos secundarios.
- **Combínala con la correlación.** Copia el identificador de correlación de la solicitud (o el identificador del mensaje) en la respuesta para que el solicitante pueda emparejarla.
- **Considera los mecanismos de respuesta directa.** El direct reply-to de RabbitMQ y los subjects de bandeja de entrada de NATS son direcciones de retorno que evitan crear colas reales.
- **Prueba con varias direcciones.** Prueba unitariamente el respondedor con direcciones válidas, inválidas y faltantes, y con un stub de broker que haga fallar el envío de la respuesta.

## Usos conocidos

- Jakarta Messaging (antes JMS) define el encabezado `JMSReplyTo`, que contiene un `Destination`, a menudo una `TemporaryQueue` creada por el solicitante.
- AMQP 0-9-1 (que usa RabbitMQ) y AMQP 1.0 definen una propiedad de mensaje `reply-to`. El direct reply-to de RabbitMQ usa la dirección especial `amq.rabbitmq.reply-to`.
- La solicitud-respuesta de NATS fija un subject de bandeja de entrada único como el subject de respuesta de cada solicitud.
- Los mensajes de Azure Service Bus tienen las propiedades `ReplyTo` y `ReplyToSessionId` para enrutar las respuestas.
- El correo electrónico tiene el encabezado `Reply-To` definido en el RFC 5322, que le dice a un cliente de correo a dónde deben ir las respuestas, independientemente de la dirección `From`. El reverse-path de SMTP (la dirección de rebote) cumple un papel parecido para los fallos de entrega.

## Patrones relacionados

- [Solicitud-respuesta](../solicitud-respuesta/): la conversación en la que se usa una dirección de retorno.
- [Identificador de correlación](../identificador-de-correlación/): el encabezado compañero que empareja las respuestas con las solicitudes.
- [Hoja de ruta](../hoja-de-ruta/): lleva un itinerario de varios pasos, mientras que una dirección de retorno lleva un solo destino.
- [Enrutador de mensajes](../enrutador-de-mensajes/): decide los destinos por reglas en lugar de por instrucción del emisor.
- [Activador de servicios](../activador-de-servicios/): comúnmente lee la dirección de retorno y envía la respuesta en nombre de un servicio.
- [Pasarela de mensajería](../pasarela-de-mensajería/): fija la dirección de retorno para que el código de la aplicación nunca la vea.
- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): a donde van las solicitudes con direcciones de retorno inutilizables.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): un lugar para las respuestas que no pueden entregarse.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Return Address», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ReturnAddress.html>
- Eclipse Foundation, especificación *Jakarta Messaging 3.1*, incluido el encabezado `JMSReplyTo`. <https://jakarta.ee/specifications/messaging/3.1/>
- OASIS, *Advanced Message Queuing Protocol (AMQP) Version 1.0*, parte 3: Messaging, propiedades de los mensajes. <https://docs.oasis-open.org/amqp/core/v1.0/os/amqp-core-messaging-v1.0-os.html>
- RabbitMQ, «Direct Reply-to». <https://www.rabbitmq.com/docs/direct-reply-to>
- Microsoft, «Messages, payloads, and serialization», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- P. Resnick (editor), RFC 5322, «Internet Message Format», IETF, 2008. Define el encabezado `Reply-To`. <https://www.rfc-editor.org/rfc/rfc5322>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 3. <https://www.manning.com/books/microservices-patterns>
- Wikipedia, «Bounce address». <https://en.wikipedia.org/wiki/Bounce_address>
