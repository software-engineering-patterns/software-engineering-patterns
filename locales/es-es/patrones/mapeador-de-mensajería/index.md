---
title: Mapeador de mensajería
slug: mapeador-de-mensajería
category: enterprise-integration
kind: pattern
summary: Mueve los datos entre los objetos de dominio y los mensajes en un mapeador separado, para que ni el modelo de dominio ni la infraestructura de mensajería sepan del otro.
aliases:
  - Messaging Mapper
tags:
  - messaging
  - endpoints
  - serialization
  - mapping
related:
  - mapeador-de-datos
  - pasarela-de-mensajería
  - traductor-de-mensajes
  - objeto-de-transferencia-de-datos
  - mensaje-de-documento
  - mensaje-de-evento
  - mapeador
  - modelo-de-datos-canónico
---
# Mapeador de mensajería

## Resumen

Un mapeador de mensajería convierte objetos de dominio en mensajes y mensajes de vuelta en objetos de dominio. Vive entre los dos mundos, así que las clases de dominio no llevan código de serialización ni tipos del broker, y el código de mensajería no lleva reglas de negocio. Hace para la mensajería lo que un [Mapeador de datos](../mapeador-de-datos/) hace para las bases de datos: gestiona el [desajuste de impedancia](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) entre un modelo de objetos rico y conectado y un formato de transmisión plano y autocontenido.

## Intención

Mantener el modelo de dominio y la infraestructura de mensajería independientes entre sí, sin dejar de mover datos entre objetos y mensajes, incluidas las referencias a objetos, las colecciones y los valores calculados.

## Problema

Un servicio de pedidos de comercio electrónico modela los pedidos como objetos de dominio en toda regla. Un `Order` tiene un objeto de valor `OrderId`, una referencia a un agregado `Customer`, una lista de objetos `OrderLine` que apuntan cada uno a un `Product`, un total `Money` calculado a partir de las líneas y métodos como `confirm()` y `cancel()` que hacen cumplir las reglas de negocio. Cuando se hace un pedido, el servicio debe publicar un evento `OrderPlaced` para otros servicios.

El atajo obvio es [serializar](https://en.wikipedia.org/wiki/Serialization) con `JSON.stringify(order)`. Falla de varias formas a la vez:

- Serializa los campos que la clase tenga en ese momento, incluido el estado privado, las cachés cargadas de forma perezosa y todo el objeto `Customer` con su historial de direcciones y sus métodos de pago. Otros servicios ahora dependen de campos internos, y los datos personales se filtran a cada suscriptor.
- Las referencias a objetos no sobreviven. El `Product` de cada línea se incrusta completo, se duplica entre líneas o falla por una referencia circular de vuelta al pedido.
- Los valores `Money` y `Date` se serializan en la forma que produzcan sus métodos `toJSON`, que puede no ser la que esperan los consumidores.
- En la dirección contraria, `JSON.parse` produce un objeto simple sin métodos y sin revisar ninguna invariante. El código que lo trata como un `Order` le está mintiendo al sistema de tipos.

El segundo atajo es agregarle a `Order` los métodos `toMessage()` y `fromMessage()`. Ahora la clase de dominio sabe de encabezados de mensajes, versiones de esquema y los tipos de propiedades del broker. Cada cambio al formato de transmisión toca el modelo de dominio, y el modelo de dominio no puede compilarse ni probarse sin la biblioteca de mensajería.

## Contexto y fuerzas

- **Los objetos de dominio son grafos; los mensajes son documentos.** Los objetos se refieren unos a otros y comparten identidad. Un mensaje debe ser autocontenido, o llevar identificadores que el receptor pueda resolver.
- **Los mensajes son un contrato público.** Su forma debe seguir estable aunque el modelo interno evolucione.
- **El modelo de dominio debería estar limpio.** Las clases de negocio no deberían depender de bibliotecas de serialización, APIs de brokers ni del versionado del formato de transmisión.
- **El código de mensajería debería ser tonto.** Las pasarelas y los extremos deberían mover mensajes, no saber de invariantes de negocio.
- **Algunos datos no deberían salir.** El estado interno, los datos personales y las cachés derivadas deben excluirse de forma deliberada, no por accidente.
- **La reconstrucción debe respetar las invariantes.** Convertir un mensaje de vuelta en un objeto de dominio debería pasar por la misma validación que crearlo.

## Solución

Crea una clase mapeadora (o un conjunto de funciones) que sea dueña de la conversión en ambas direcciones. Lee el objeto de dominio a través de su interfaz pública y construye un mensaje con exactamente los campos que define el contrato. Del lado receptor, lee el mensaje, lo valida, resuelve las referencias y construye los objetos de dominio mediante sus fábricas o constructores normales.

Los participantes son:

- **Objetos de dominio**: no saben de mensajería. Exponen los datos que necesita el mapeador mediante accesores normales.
- **Contrato del mensaje**: el tipo del cuerpo del mensaje y sus encabezados, del que es dueña la frontera de integración y no el dominio.
- **Mapeador de mensajería**: conoce tanto los objetos de dominio como el contrato del mensaje. Decide qué incluir, cómo representar las referencias (incrustar o identificar), cómo dar formato a los valores (dinero, fechas, enumeraciones) y cómo versionar el resultado.
- **Infraestructura de mensajería**: una [Pasarela de mensajería](../pasarela-de-mensajería/) o un extremo que envía y recibe la salida del mapeador sin inspeccionarla.

La decisión clave para cada referencia del grafo de objetos es si **incrustar** los datos referenciados o **referenciarlos** por identificador. Incrusta lo que los receptores necesitan para actuar sin volver a llamar, y lo que representa una instantánea del momento del evento (el precio pagado, la dirección de envío usada). Referencia lo que los receptores pueden buscar, lo que es grande o lo que es sensible (el perfil completo del cliente).

Separa este patrón de dos vecinos cercanos. Un [Traductor de mensajes](../traductor-de-mensajes/) convierte un formato de mensaje en otro, de mensaje a mensaje, normalmente en la capa de integración entre aplicaciones. Un mapeador de mensajería convierte entre objetos y mensajes, dentro de una aplicación. Y un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) es una estructura de datos pasiva para cruzar una frontera; el tipo del cuerpo del mensaje en un mapeador de mensajería a menudo es un DTO, y el mapeador es el código que lo llena y lo lee. El patrón genérico [Mapeador](../mapeador/) de Fowler describe el mismo papel de separación entre dos subsistemas independientes cualesquiera.

## Estructura

```mermaid
flowchart LR
    subgraph Domain
        O[Order] --> L[OrderLine]
        O --> C[Customer]
        L --> P[Product]
    end
    subgraph Mapper
        M[OrderMessageMapper]
    end
    subgraph Messaging
        G[Messaging Gateway] --> CH[(orders.placed channel)]
    end
    O -. read via public API .-> M
    M -- OrderPlacedMessage --> G
    CH -- OrderPlacedMessage --> M2[OrderMessageMapper in receiver]
    M2 -- builds via factories --> D2[Receiver's domain objects]
```

Del lado emisor, el mapeador recorre las partes del grafo de objetos que necesita el contrato y produce un mensaje plano: el ID del pedido y el total, una instantánea de cada línea y solo el ID del cliente. La pasarela lo envía. Del lado receptor, un mapeador (posiblemente otra clase, en otro servicio, para otro modelo de dominio) lee el mensaje y construye los objetos propios del receptor.

## Ejemplo

Las clases de dominio de abajo son TypeScript simple con invariantes. No importan nada de mensajería.

```typescript
// domain/order.ts
export class Money {
  private constructor(readonly amountMinor: number, readonly currency: string) {}
  static of(amountMinor: number, currency: string): Money {
    if (!Number.isInteger(amountMinor)) throw new Error("Money must be in whole minor units");
    return new Money(amountMinor, currency);
  }
  times(n: number): Money { return Money.of(this.amountMinor * n, this.currency); }
  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return Money.of(this.amountMinor + other.amountMinor, this.currency);
  }
}

export interface Product { readonly sku: string; readonly name: string; readonly weightGrams: number }
export interface Customer { readonly id: string; readonly email: string; readonly loyaltyTier: "none" | "silver" | "gold" }

export class OrderLine {
  constructor(readonly product: Product, readonly quantity: number, readonly unitPrice: Money) {
    if (quantity <= 0) throw new Error("Quantity must be positive");
  }
  get subtotal(): Money { return this.unitPrice.times(this.quantity); }
}

export class Order {
  private constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  static place(id: string, customer: Customer, lines: OrderLine[], placedAt = new Date()): Order {
    if (lines.length === 0) throw new Error("An order needs at least one line");
    return new Order(id, customer, lines, placedAt);
  }

  get total(): Money {
    return this.lines.map((l) => l.subtotal).reduce((a, b) => a.plus(b));
  }
}
```

El contrato del mensaje es un tipo separado y versionado. El mapeador es dueño de la conversión en ambas direcciones, incrustando instantáneas de las líneas y referenciando al cliente por ID.

```typescript
// integration/order-placed.mapper.ts
import { Money, Order, OrderLine, type Customer, type Product } from "../domain/order";

export interface OrderPlacedMessageV1 {
  headers: { "message-type": "OrderPlaced"; "schema-version": "1"; "message-id": string };
  body: {
    orderId: string;
    customerId: string;
    placedAt: string;
    currency: string;
    totalMinor: number;
    lines: { sku: string; name: string; quantity: number; unitPriceMinor: number }[];
  };
}

export interface ReferenceResolver {
  customerById(id: string): Promise<Customer>;
  productBySku(sku: string): Promise<Product>;
}

export class OrderPlacedMapper {
  constructor(private readonly newMessageId: () => string) {}

  toMessage(order: Order): OrderPlacedMessageV1 {
    const total = order.total;
    return {
      headers: { "message-type": "OrderPlaced", "schema-version": "1", "message-id": this.newMessageId() },
      body: {
        orderId: order.id,
        customerId: order.customer.id, // reference, not the whole customer
        placedAt: order.placedAt.toISOString(),
        currency: total.currency,
        totalMinor: total.amountMinor,
        lines: order.lines.map((line) => ({
          sku: line.product.sku,
          name: line.product.name,  // snapshot for display, in case the name changes later
          quantity: line.quantity,
          unitPriceMinor: line.unitPrice.amountMinor,
        })),
      },
    };
  }

  async fromMessage(message: OrderPlacedMessageV1, resolve: ReferenceResolver): Promise<Order> {
    if (message.headers["schema-version"] !== "1") {
      throw new Error(`Unsupported OrderPlaced schema ${message.headers["schema-version"]}`);
    }
    const { body } = message;
    const customer = await resolve.customerById(body.customerId);
    const lines = await Promise.all(
      body.lines.map(async (l) =>
        new OrderLine(await resolve.productBySku(l.sku), l.quantity, Money.of(l.unitPriceMinor, body.currency)),
      ),
    );
    const order = Order.place(body.orderId, customer, lines, new Date(body.placedAt));
    if (order.total.amountMinor !== body.totalMinor) {
      throw new Error(`Total mismatch for order ${body.orderId}`);
    }
    return order;
  }
}
```

El código emisor compone el mapeador con una pasarela, y ninguno de los dos conoce el interior del otro:

```typescript
import { randomUUID } from "node:crypto";
import type { Order } from "../domain/order";
import { OrderPlacedMapper, type OrderPlacedMessageV1 } from "./order-placed.mapper";

interface OrderEventsGateway { publish(message: OrderPlacedMessageV1): Promise<void> }

export async function placeOrder(
  order: Order,
  mapper: OrderPlacedMapper,
  events: OrderEventsGateway,
): Promise<void> {
  // ...persist the order first...
  await events.publish(mapper.toMessage(order));
}

const mapper = new OrderPlacedMapper(randomUUID);
```

Mira lo que decidió el mapeador. El correo y el nivel de fidelización del cliente se quedan dentro del servicio de pedidos. Los nombres de los productos se copian como una instantánea porque un recibo debería mostrar lo que vio el cliente, aunque el catálogo cambie mañana. El total se envía por conveniencia y se revisa a la entrada, lo que detecta temprano los errores de mapeo. La reconstrucción pasa por `Order.place` y el constructor de `OrderLine`, así que un mensaje mal formado no puede producir un pedido que viole las invariantes del dominio.

## Cuándo usarlo

- Tienes un modelo de dominio con sustancia (objetos con comportamiento e invariantes) y necesitas intercambiar sus datos mediante mensajería.
- El contrato del mensaje debe seguir estable mientras el modelo de dominio evoluciona, o viceversa.
- Los objetos de dominio forman grafos con referencias, colecciones o valores calculados que no se mapean uno a uno a un mensaje.
- Necesitas controlar con precisión qué datos salen del servicio, por razones de privacidad, tamaño o contrato.
- Varios tipos de mensaje se construyen a partir de los mismos objetos de dominio, y quieres ese conocimiento en un solo lugar que pueda probarse.

## Cuándo no usarlo

- La aplicación no tiene un modelo de dominio real, y sus datos ya son un registro simple que coincide con el mensaje. Un solo tipo y un validador bastan.
- Estás convirtiendo de mensaje a mensaje entre aplicaciones. Eso es un [Traductor de mensajes](../traductor-de-mensajes/), normalmente fuera de la aplicación.
- El código generado a partir de un esquema (Protocol Buffers, Avro, OpenAPI) ya ofrece los tipos de mensaje, y tu dominio es lo bastante delgado para usarlos directamente sin daño.
- Un script de una sola vez o un prototipo donde el coste del acoplamiento nunca se va a pagar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El modelo de dominio sigue libre de preocupaciones de mensajería y serialización | Otra clase por tipo de mensaje que escribir y mantener sincronizada |
| Control explícito sobre lo que sale del servicio | El código de mapeo es repetitivo y fácil de equivocar de forma sutil |
| El contrato y el modelo pueden evolucionar de forma independiente | Resolver las referencias al recibir puede requerir búsquedas extra |
| La reconstrucción pasa por las fábricas y las invariantes del dominio | Dos representaciones del mismo concepto pueden confundir a quien recién llega |
| La lógica de mapeo es fácil de probar unitariamente de forma aislada | Mapear por reflexión reduce el código repetitivo pero reintroduce un acoplamiento oculto |

La tensión central está entre el desacoplamiento y la duplicación. Un mapeador implica escribir, campo por campo, una conversión que un serializador genérico haría en una llamada. Esa duplicación es el precio de un modelo de dominio que puede cambiar sin romper a los suscriptores, y de un contrato que expone solo lo que debería. Págalo donde el dominio es rico y el contrato es compartido; sáltalo donde los datos son un registro simple que de todos modos pertenece a la transmisión.

## Notas de implementación

- **Decide entre incrustar o referenciar por campo**, y deja escrita la decisión en la documentación del contrato. Toma instantáneas de los valores que describen el momento del evento; referencia las entidades que los receptores pueden buscar.
- **Versiona el contrato, no el dominio.** Pon una versión de esquema en un encabezado, deja que el mapeador produzca la versión actual y que lea las versiones antiguas durante las migraciones.
- **Evita el mapeo basado en reflexión a través de la frontera.** Los mapeadores genéricos que copian campos por nombre convierten en silencio cada cambio de nombre de un campo privado en un cambio incompatible.
- **Las pruebas de ida y vuelta detectan la mayoría de los errores.** Mapea un objeto a un mensaje y de vuelta, y luego compara. Agrega mensajes de prueba de producción (sin datos personales) para detectar desviaciones.
- **Mantén sin estado a los mapeadores.** Pásales los resolutores y los generadores de IDs, para que el mapeo sea determinista y fácil de probar.
- **Combínalo con una pasarela.** Una [Pasarela de mensajería](../pasarela-de-mensajería/) gestiona a dónde y cómo viajan los mensajes; el mapeador gestiona lo que contienen.
- **Elige el estilo de mensaje correcto.** Un [Mensaje de evento](../mensaje-de-evento/) normalmente lleva una instantánea mínima; un [Mensaje de documento](../mensaje-de-documento/) lleva una representación más completa. El mapeador debería reflejar esa intención.

## Usos conocidos

- Los convertidores de mensajes de Spring, como las implementaciones de `MessageConverter` que usan Spring JMS y Spring Integration, implementan el papel de mapeo entre objetos de Java y mensajes del broker.
- Los convertidores de tipos y los formatos de datos de Apache Camel mapean entre objetos de Java y cuerpos de mensajes como JSON o XML.
- El `ObjectMessage` de Java Message Service (JMS) ilustra el enfoque opuesto, serializar objetos de Java completos, y se desaconseja ampliamente porque acopla a los receptores con las clases del emisor.
- Los equipos que practican el diseño guiado por el dominio escriben comúnmente mapeadores explícitos de agregados a eventos de integración, a menudo en la capa de infraestructura de una arquitectura hexagonal.

## Patrones relacionados

- [Mapeador de datos](../mapeador-de-datos/): el equivalente para bases de datos; mapea entre objetos y tablas manteniendo a ambos independientes.
- [Mapeador](../mapeador/): el patrón general de Fowler para un objeto mediador entre dos subsistemas independientes.
- [Pasarela de mensajería](../pasarela-de-mensajería/): envía y recibe los mensajes; normalmente delega la conversión en un mapeador.
- [Traductor de mensajes](../traductor-de-mensajes/): convierte de mensaje a mensaje, entre aplicaciones, en lugar de objeto a mensaje.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): la estructura pasiva que a menudo sirve como tipo del cuerpo del mensaje.
- [Mensaje de documento](../mensaje-de-documento/): un mensaje que lleva datos; su contenido normalmente lo produce un mapeador.
- [Mensaje de evento](../mensaje-de-evento/): un mensaje que anuncia que algo pasó; los mapeadores deciden cuánto estado lleva.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): cuando el contrato del mensaje es canónico, el mapeador traduce los objetos de dominio directamente a él.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 10, «Messaging Endpoints», presenta Messaging Mapper.
- Gregor Hohpe y Bobby Woolf, «Messaging Mapper», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingMapper.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Data Mapper». <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Mapper». <https://martinfowler.com/eaaCatalog/mapper.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Data Transfer Object». <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Documentación de Apache Camel, «Messaging Mapper». <https://camel.apache.org/components/latest/eips/messaging-mapper.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. El capítulo 13 cubre la integración de contextos delimitados con mensajería.
- Wikipedia, «Object–relational impedance mismatch». <https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch>
- Wikipedia, «Serialization». <https://en.wikipedia.org/wiki/Serialization>
