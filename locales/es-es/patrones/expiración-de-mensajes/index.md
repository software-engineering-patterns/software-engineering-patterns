---
title: Expiración de mensajes
slug: expiración-de-mensajes
category: enterprise-integration
kind: pattern
summary: Marca un mensaje con la hora después de la cual ya no es útil, para que el sistema de mensajería o el receptor lo descarte en lugar de actuar sobre datos obsoletos.
aliases:
  - Tiempo de vida del mensaje
  - TTL del mensaje
  - Message Expiration
  - Message Time-to-Live
  - Message TTL
tags:
  - messaging
  - integration
  - freshness
  - time-to-live
related:
  - canal-de-mensajes-muertos
  - mensaje
  - tiempo-de-espera
  - propagación-de-plazos
  - solicitud-respuesta
  - canal-de-mensajes-inválidos
  - nivelación-de-carga-basada-en-colas
  - receptor-idempotente
---
# Expiración de mensajes

## Resumen

La expiración de mensajes le asigna una vida útil a un mensaje: ya sea una duración, el [tiempo de vida](https://en.wikipedia.org/wiki/Time_to_live) (TTL) del mensaje, o una marca de tiempo de expiración absoluta. Si el mensaje no se ha consumido para entonces, el sistema de mensajería lo descarta o lo mueve a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/), y un receptor cuidadoso también se niega a actuar sobre él. El punto es evitar que los mensajes obsoletos disparen acciones que ya no tienen sentido.

## También conocido como

Tiempo de vida del mensaje (message time-to-live), TTL del mensaje, hora de expiración absoluta.

## Intención

Permitir que el emisor declare cuánto tiempo sigue siendo significativo un mensaje, para que una entrega tardía se degrade en un descarte limpio y observable en lugar de una acción equivocada.

## Problema

Una plataforma de viajes envía un comando de «oferta de viaje» a la app de un conductor mediante una cola: un pasajero a dos manzanas quiere un viaje, acepta en menos de 20 segundos. Una tarde, el servicio de notificaciones push se atasca cuatro minutos. Cuando se recupera, vacía la cola a toda velocidad, y cientos de conductores reciben ofertas de pasajeros que ya consiguieron coche, cancelaron o se fueron caminando. Los conductores aceptan, conducen hacia esquinas vacías y la cola de soporte se llena.

No se perdió nada; ese era el problema. El [middleware orientado a mensajes](https://en.wikipedia.org/wiki/Message-oriented_middleware) está construido para la [Entrega garantizada](../entrega-garantizada/): conserva los mensajes hasta que alguien los toma, sin importar cuánto tiempo pase. Para muchos mensajes eso es exactamente lo correcto. Una factura sigue siendo una factura mañana. Pero una cotización, una oferta, un código de un solo uso, una invalidación de caché o un indicador de «la persona está escribiendo» tienen fecha de caducidad. Entregados tarde, son peores que no haberse entregado, porque el receptor no puede distinguir un mensaje fresco de uno obsoleto a menos que el mensaje lo diga.

## Contexto y fuerzas

- **Las colas absorben retrasos a propósito.** Hacer de búfer durante las caídas es una de las razones principales para usar mensajería, y garantiza que algunos mensajes estarán desfasados cuando lleguen.
- **El valor decae con el tiempo.** Algunos mensajes pierden valor de forma gradual (una cotización bursátil), otros caen a cero o por debajo de golpe (una oferta que expiró).
- **Solo el emisor conoce la fecha de caducidad.** El receptor ve un mensaje, no el contexto de negocio que dice «esto importa durante 20 segundos».
- **Los relojes no coinciden.** Los relojes del emisor, el broker y el receptor se desvían, así que una marca de tiempo absoluta es tan buena como la sincronización de los relojes.
- **Los descartes silenciosos ocultan problemas.** Si los mensajes expirados desaparecen sin dejar rastro, nadie nota que un consumidor estuvo cuatro minutos atrasado toda la tarde.
- **Los atrasos necesitan alivio.** Después de una caída, procesar una montaña de mensajes obsoletos retrasa a los frescos que vienen detrás.

## Solución

Haz que el emisor fije una expiración en cada mensaje cuyo valor esté limitado en el tiempo, y haz que tanto la infraestructura como el receptor la respeten.

- **Emisor**: fija un TTL relativo («válido por 20 segundos») o una expiración absoluta («válido hasta las 18:04:12Z»). Los brokers que aceptan un TTL lo convierten en una hora absoluta cuando se envía el mensaje.
- **Sistema de mensajería**: descarta los mensajes que expiran antes de entregarse, o los mueve a un canal de mensajes muertos para que alguien pueda ver que expiraron.
- **Receptor**: revisa la expiración otra vez al recibir, porque los brokers pueden no expirar cada mensaje a tiempo, y porque el mensaje puede expirar mientras espera en el búfer de prefetch del consumidor o en su propia cola dentro del proceso.
- **Canal de mensajes muertos o métrica**: registra las expiraciones, para que un aumento de mensajes expirados se convierta en una alerta y no en un misterio.

La expiración responde a «¿este mensaje todavía vale la pena procesarse?». No responde a «¿cuánto tiempo debe esperar el emisor una respuesta?»; eso es un [Tiempo de espera](../tiempo-de-espera/) del lado del emisor, a menudo fijado con el mismo valor. En un intercambio de [Solicitud-respuesta](../solicitud-respuesta/), ambos van juntos: si el solicitante deja de esperar después de 5 segundos, la solicitud también debería expirar después de 5 segundos, para que el respondedor no haga trabajo que nadie leerá.

## Estructura

```mermaid
flowchart LR
    S[Sender] -->|"message, expires 18:04:12Z"| Q[(Channel)]
    Q -->|delivered before expiry| R[Receiver]
    Q -->|expired in channel| DLC[(Dead Letter Channel)]
    R -->|expired on receipt| DROP[Discard and count]
    R -->|still fresh| H[Business handler]
```

El emisor estampa una expiración. Mientras el mensaje espera en el canal, el broker puede expirarlo y enrutarlo a un canal de mensajes muertos. Si el broker lo entrega, el receptor revisa la expiración una vez más antes de llamar a la lógica de negocio, y registra cualquier descarte tardío. Los mensajes frescos fluyen sin cambios.

## Ejemplo

El servicio de despacho publica ofertas para conductores con un encabezado de expiración absoluta. El consumidor del servicio de notificaciones revisa la expiración antes de enviar al teléfono del conductor, tolerando una pequeña desviación de reloj.

```typescript
import { randomUUID } from "node:crypto";

interface MessageHeaders {
  messageId: string;
  type: string;
  createdAt: string; // ISO 8601
  expiresAt?: string; // ISO 8601; absent means "never expires"
}

interface Message<T> {
  headers: MessageHeaders;
  body: T;
}

interface TripOffer {
  offerId: string;
  driverId: string;
  pickup: { lat: number; lng: number };
  fareCents: number;
}

interface Producer {
  send(queue: string, message: Message<unknown>, options?: { ttlMs?: number }): Promise<void>;
}

export async function offerTrip(producer: Producer, offer: TripOffer, validForMs = 20_000): Promise<void> {
  const now = Date.now();
  const message: Message<TripOffer> = {
    headers: {
      messageId: randomUUID(),
      type: "dispatch.trip-offer",
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + validForMs).toISOString(),
    },
    body: offer,
  };
  // Pass the TTL to the broker too, so it can drop the message while it waits in the queue.
  await producer.send("driver-notifications", message, { ttlMs: validForMs });
}
```

El lado consumidor envuelve al manejador de negocio en una verificación de expiración. Es un decorador pequeño y reutilizable, así que cada consumidor aplica la misma regla.

```typescript
type Handler<T> = (message: Message<T>) => Promise<void>;

interface ExpiryOptions {
  clockSkewToleranceMs: number;
  now?: () => number;
  onExpired: (message: Message<unknown>, lateByMs: number) => Promise<void>;
}

export function rejectExpired<T>(handler: Handler<T>, options: ExpiryOptions): Handler<T> {
  const now = options.now ?? Date.now;
  return async (message) => {
    const { expiresAt } = message.headers;
    if (expiresAt) {
      const expiry = Date.parse(expiresAt);
      if (Number.isNaN(expiry)) throw new Error(`Unparseable expiresAt: ${expiresAt}`);
      const lateBy = now() - expiry - options.clockSkewToleranceMs;
      if (lateBy > 0) {
        await options.onExpired(message, lateBy);
        return; // acknowledge and drop: retrying an expired message never helps
      }
    }
    await handler(message);
  };
}

// Usage in the notification service
const handleOffer = rejectExpired<TripOffer>(
  async ({ body }) => {
    await pushToDriver(body.driverId, {
      title: "New trip nearby",
      offerId: body.offerId,
      fareCents: body.fareCents,
    });
  },
  {
    clockSkewToleranceMs: 500,
    onExpired: async (message, lateByMs) => {
      metrics.increment("messages.expired", { type: message.headers.type });
      if (lateByMs > 60_000) console.warn(`Offer ${message.headers.messageId} arrived ${lateByMs} ms late`);
      await deadLetters.send("driver-notifications.expired", message);
    },
  },
);

consume("driver-notifications", handleOffer);

declare function pushToDriver(driverId: string, payload: Record<string, unknown>): Promise<void>;
declare function consume<T>(queue: string, handler: Handler<T>): void;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };
declare const deadLetters: { send(queue: string, message: Message<unknown>): Promise<void> };
```

Vale la pena copiar dos decisiones. El mensaje expirado se confirma, no se rechaza para reentrega, ya que volver a entregarlo solo puede hacerlo más antiguo. Y la verificación de expiración ocurre justo antes del efecto secundario, no cuando el mensaje se saca por primera vez del broker, porque un consumidor ocupado puede retener un mensaje precargado el tiempo suficiente para que expire.

## Cuándo usarlo

- El mensaje representa una oferta, una cotización, una puja o una reserva provisional con una fecha límite de negocio.
- El mensaje es una solicitud cuyo solicitante se habrá rendido después de un tiempo conocido.
- El mensaje lleva una instantánea (un precio, una ubicación, un estado) que reemplazan mensajes más nuevos, así que una copia antigua es ruido.
- Después de una caída, quieres que el atraso se reduzca solo en lugar de volver a ejecutar trabajo obsoleto.
- El mensaje dispara una notificación de cara a la persona usuaria que confundiría o molestaría si se entregara tarde.

## Cuándo no usarlo

- El mensaje registra un hecho que sigue siendo cierto, como «se realizó el pedido 1182» o «pago capturado». Expirarlo pierde datos de los que dependen otros sistemas.
- El mensaje es un comando que debe ejecutarse tarde o temprano, como «emitir reembolso». Usa en su lugar la [Entrega garantizada](../entrega-garantizada/), los reintentos y las alertas.
- Estás tratando de arreglar un consumidor lento. La expiración oculta el síntoma; escala o arregla el consumidor, y considera la [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/) o la contrapresión.
- Los relojes entre el emisor y el receptor no son fiables y la vida útil es tan corta (decenas de milisegundos) que la desviación la domina.
- Quieres limitar cuánto tiempo se guardan los datos por cumplimiento. Usa políticas de retención en el canal y el almacenamiento, que se aplican a todos los mensajes, en lugar de un TTL por mensaje.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Evita acciones basadas en datos obsoletos | Los mensajes se descartan deliberadamente; un TTL equivocado pierde trabajo real |
| Los atrasos después de una caída se reducen solos | Depende de relojes razonablemente sincronizados |
| El emisor, que conoce la fecha límite de negocio, la fija | Los brokers difieren en cuándo y con qué fiabilidad expiran los mensajes |
| Los mensajes expirados pueden alimentar un canal de mensajes muertos para tener visibilidad | La expiración silenciosa sin métricas oculta el retraso de los consumidores |
| Los solicitantes y los respondedores pueden acordar la misma fecha límite | Agrega un encabezado que cada productor y consumidor debe respetar de forma consistente |

La tensión central está entre la frescura y la completitud. La mensajería normalmente se elige porque no pierde cosas; la expiración pierde cosas intencionalmente. Eso es correcto solo cuando un mensaje tardío vale menos que ningún mensaje. Fija los TTL a partir de la fecha límite de negocio, no de una suposición sobre lo rápidos que son los consumidores, y cuenta siempre las expiraciones. Si el recuento alguna vez es más que ocasional, el TTL no es tu problema: tus consumidores son demasiado lentos.

## Notas de implementación

- **Prefiere la expiración absoluta en la transmisión.** Un TTL relativo es ambiguo una vez que un mensaje se copió, pasó por un puente o se reintentó, porque nadie sabe cuándo empezó a correr el reloj. Conviértelo en una marca de tiempo absoluta en el emisor.
- **Conoce la semántica de tu broker.** Algunos brokers expiran los mensajes solo cuando llegan a la cabeza de la cola, así que los mensajes expirados pueden ocupar espacio detrás de un consumidor lento. Algunos mueven los mensajes expirados a un destino de mensajes muertos solo si lo habilitas. Lee la documentación de tu broker en lugar de suponer.
- **Revisa otra vez en el consumidor.** La expiración del broker es una optimización de mejor esfuerzo. La verificación del consumidor es la garantía.
- **Ten en cuenta la [desviación de reloj](https://en.wikipedia.org/wiki/Clock_skew).** Mantén los servidores sincronizados con NTP y agrega a la comparación una pequeña tolerancia, medida en cientos de milisegundos.
- **No reintentes los mensajes expirados.** Confírmalos y regístralos. Un mensaje expirado que rebota entre las colas de reintento y de mensajes muertos es puro desperdicio.
- **Propaga las fechas límite.** Si procesar un mensaje llama a servicios posteriores, pasa el tiempo restante, como en la [Propagación de plazos](../propagación-de-plazos/), para que toda la cadena se detenga cuando el mensaje deje de importar.
- **Prueba con un reloj inyectable.** La opción `now` del ejemplo hace que «este mensaje tiene 25 segundos de antigüedad» sea una preparación de prueba de una sola línea.

## Usos conocidos

- JMS permite que un productor fije un tiempo de vida; el proveedor calcula a partir de él el encabezado `JMSExpiration` y no debería entregar el mensaje después de esa hora.
- AMQP 1.0 define un campo `ttl` en el encabezado del mensaje y un campo `absolute-expiry-time` en las propiedades del mensaje.
- RabbitMQ admite TTL por cola y por mensaje, y puede mandar los mensajes expirados a mensajes muertos mediante un exchange de mensajes muertos.
- Azure Service Bus le da a cada mensaje un tiempo de vida, y puede mover los mensajes expirados a la subcola de mensajes muertos de la entidad cuando está habilitado el envío a mensajes muertos por expiración.
- Los registros DNS y los paquetes IP usan la misma idea con el nombre TTL: un resolvedor deja de confiar en un registro en caché después de su TTL, y los routers descartan los paquetes cuyo recuento de saltos llega a cero.

## Patrones relacionados

- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): a donde van los mensajes expirados cuando quieres inspeccionarlos.
- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): para los mensajes mal formados, a diferencia de los que solo llegaron tarde.
- [Tiempo de espera](../tiempo-de-espera/): el límite de espera del lado del emisor; la expiración es el límite de utilidad del lado del mensaje.
- [Propagación de plazos](../propagación-de-plazos/): lleva la misma fecha límite a través de las llamadas síncronas posteriores.
- [Solicitud-respuesta](../solicitud-respuesta/): las solicitudes deberían expirar cuando el solicitante deja de esperar.
- [Entrega garantizada](../entrega-garantizada/): el valor por defecto opuesto, que conserva los mensajes hasta que se consumen.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): hace de búfer de trabajo a propósito; la expiración decide qué trabajo en el búfer todavía importa.
- [Mensaje](../mensaje/): la expiración es uno de los campos de encabezado estándar que puede llevar un mensaje.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Presenta Message Expiration entre los patrones de construcción de mensajes.
- Gregor Hohpe, «Message Expiration», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageExpiration.html>
- Especificación Jakarta Messaging 3.1, Eclipse Foundation. Define el tiempo de vida de los mensajes y el encabezado `JMSExpiration`. <https://jakarta.ee/specifications/messaging/3.1/>
- OASIS, *Advanced Message Queuing Protocol (AMQP) Version 1.0*, parte 3: Messaging, 2012. <https://docs.oasis-open.org/amqp/core/v1.0/os/amqp-core-messaging-v1.0-os.html>
- Documentación de RabbitMQ, «Time-to-Live and Expiration». <https://www.rabbitmq.com/docs/ttl>
- Documentación de RabbitMQ, «Dead Letter Exchanges». <https://www.rabbitmq.com/docs/dlx>
- Microsoft, «Message expiration (Time to Live)», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-expiration>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, «Time to live». <https://en.wikipedia.org/wiki/Time_to_live>
