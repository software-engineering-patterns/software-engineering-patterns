---
title: Extremo de mensajes
slug: extremo-de-mensajes
category: enterprise-integration
kind: pattern
summary: La parte de una aplicación que la conecta con un canal de mensajería, para que el resto del código envíe y reciba datos sin saber nada de mensajería.
aliases:
  - Extremo
  - Endpoint de mensajes
  - Message Endpoint
  - Endpoint
tags:
  - messaging
  - integration
  - encapsulation
  - eip
related:
  - pasarela-de-mensajería
  - activador-de-servicios
  - adaptador-de-canal
  - mapeador-de-mensajería
  - consumidor-por-sondeo
  - consumidor-dirigido-por-eventos
  - cliente-transaccional
  - canal-de-mensajes
---
# Extremo de mensajes

## Resumen

Un extremo de mensajes es el código que se coloca entre una aplicación y el sistema de mensajería (el [middleware orientado a mensajes](https://en.wikipedia.org/wiki/Message-oriented_middleware)). Del lado del envío, convierte los datos de la aplicación en mensajes y los pone en un canal; del lado de la recepción, toma los mensajes de un canal y los convierte de vuelta en llamadas que la aplicación entiende. Todo lo relacionado con brokers, serialización, encabezados, confirmaciones y reintentos se queda dentro del extremo, así que el resto de la aplicación solo trabaja con sus propios tipos del dominio.

## También conocido como

Endpoint. La mayoría de los frameworks de integración usan la palabra para cualquier componente conectado a un canal.

## Intención

Conectar una aplicación con un canal de mensajería mediante una capa dedicada de código que conoce tanto la interfaz de la aplicación como la API cliente del sistema de mensajería, para que ninguna de las dos tenga que saber de la otra.

## Problema

Considera un servicio de inventario que debe reaccionar a los pedidos nuevos reservando inventario y debe anunciar cuando el inventario está bajo. La primera implementación llama directamente a la biblioteca cliente del broker desde el código del dominio. La función `reserveStock` abre un canal, analiza un búfer JSON, revisa un encabezado para encontrar la versión del mensaje, llama a la lógica de negocio, confirma el delivery tag y captura los errores para decidir si vuelve a encolar. La función `adjustStock`, tres archivos más allá, construye a mano una carga JSON, fija un tipo de contenido, genera un ID de mensaje y publica en un nombre de exchange fijo en el código.

Seis meses después, el equipo quiere pasar de un broker a otro. Cada archivo que toca la lógica de inventario importa la biblioteca del broker, y cada prueba unitaria necesita un broker falso. Peor aún, la lógica de confirmación se copió en cuatro manejadores, y uno de ellos confirma antes de que se consolide la escritura en la base de datos, así que una caída en el momento equivocado pierde una reserva en silencio.

El código del dominio debería tratar de inventario. Los detalles de mensajería deberían vivir en un solo lugar, construidos una vez y construidos correctamente.

## Contexto y fuerzas

- **Las APIs de mensajería son de bajo nivel.** Las conexiones, los canales, los delivery tags, los recuentos de prefetch y los modos de confirmación no tienen nada que ver con tu negocio.
- **Las aplicaciones piensan en términos del dominio.** Un servicio quiere llamar a `reserve(orderId, lines)`, no decodificar un búfer de bytes.
- **La corrección vive en los detalles.** Cuándo confirmar, cómo gestionar los mensajes venenosos y cómo propagar los IDs de correlación son cosas fáciles de hacer mal cuando cada manejador las hace a mano.
- **Facilidad de prueba.** La lógica del dominio debería poder probarse sin un broker. El comportamiento de mensajería debería poder probarse sin el dominio.
- **Portabilidad.** Los brokers cambian. Cuantos menos archivos importen la biblioteca cliente, más barato es el cambio.
- **El encapsulamiento tiene un coste.** Una envoltura delgada que solo renombra la API del broker agrega indirección sin valor.

## Solución

Escribe un extremo de mensajes para cada punto donde la aplicación toca un canal. Un extremo es código del que la aplicación es dueña y que está hecho a la medida tanto de la aplicación como del cliente de mensajería. Hohpe y Woolf describen un extremo como emisor o receptor; una instancia no hace ambas cosas, y está ligada a un canal particular. Una aplicación que envía y recibe en varios canales tiene varios extremos.

Un extremo de envío:

1. Acepta un comando o un evento del dominio desde la aplicación.
2. Lo convierte en un mensaje: elige un formato de cuerpo, agrega encabezados (tipo, versión, ID de correlación, marca de tiempo) y serializa. El paso de conversión a menudo es un [Mapeador de mensajería](../mapeador-de-mensajería/).
3. Lo publica en el canal e informa del éxito o el fallo en términos del dominio.

Un extremo de recepción:

1. Toma los mensajes del canal, ya sea extrayéndolos ([Consumidor por sondeo](../consumidor-por-sondeo/)) o siendo llamado ([Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/)).
2. Valida y deserializa el mensaje, rechazando lo que no puede gestionar.
3. Invoca a la aplicación, normalmente un método de servicio. Un extremo que hace esto es un [Activador de servicios](../activador-de-servicios/).
4. Confirma, reintenta o rechaza el mensaje según el resultado, a menudo dentro de una transacción ([Cliente transaccional](../cliente-transaccional/)).

El extremo de mensajes es el término general. La mayoría de los patrones nombrados arriba describen un aspecto de un extremo: cómo se presenta ante la aplicación ([Pasarela de mensajería](../pasarela-de-mensajería/)), cómo consume ([Consumidor por sondeo](../consumidor-por-sondeo/), [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/), [Consumidores en competencia](../consumidores-en-competencia/), [Consumidor selectivo](../consumidor-selectivo/)), cómo gestiona las transacciones y los duplicados ([Cliente transaccional](../cliente-transaccional/), [Receptor idempotente](../receptor-idempotente/)) y cómo invoca a la aplicación ([Activador de servicios](../activador-de-servicios/)). Un [Adaptador de canal](../adaptador-de-canal/) es un extremo que conectas a una aplicación que nunca se diseñó para la mensajería, como una base de datos o un sistema heredado.

## Estructura

```mermaid
flowchart LR
    subgraph Inventory service
        D[Domain logic<br/>InventoryService]
        SE[Sending endpoint<br/>StockEventsPublisher]
        RE[Receiving endpoint<br/>OrderPlacedReceiver]
    end
    IN[(orders.placed)] --> RE
    RE -->|reserve| D
    D -->|stockLow| SE
    SE --> OUT[(inventory.stock-low)]
```

La lógica del dominio en el centro no importa nada de código de mensajería. El extremo de recepción está ligado a `orders.placed`; decodifica los mensajes y llama al dominio. El dominio llama al extremo de envío mediante una interfaz de la que es dueño, y el extremo publica en `inventory.stock-low`. Cambiar de broker implica reescribir dos clases pequeñas.

## Ejemplo

El dominio es dueño de sus interfaces. Declara lo que necesita publicar, en sus propios términos:

```typescript
// Domain layer: no messaging imports.
export interface StockLevelEvents {
  stockLow(event: { sku: string; available: number; threshold: number }): Promise<void>;
}

export class OutOfStockError extends Error {
  constructor(public readonly sku: string) {
    super("Out of stock: " + sku);
  }
}

export class InventoryService {
  constructor(
    private readonly repo: { reserve(orderId: string, sku: string, qty: number): Promise<number> },
    private readonly events: StockLevelEvents,
    private readonly lowStockThreshold = 10,
  ) {}

  async reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<void> {
    for (const line of lines) {
      const remaining = await this.repo.reserve(orderId, line.sku, line.quantity);
      if (remaining < this.lowStockThreshold) {
        await this.events.stockLow({ sku: line.sku, available: remaining, threshold: this.lowStockThreshold });
      }
    }
  }
}
```

El cliente de mensajería se describe con una interfaz pequeña. Cualquier biblioteca de broker real puede estar detrás de ella:

```typescript
export interface Delivery {
  body: Uint8Array;
  headers: Record<string, string>;
  ack(): Promise<void>;
  reject(requeue: boolean): Promise<void>;
}

export interface BrokerClient {
  publish(channel: string, body: Uint8Array, headers: Record<string, string>): Promise<void>;
  consume(channel: string, onDelivery: (d: Delivery) => Promise<void>): Promise<() => Promise<void>>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
```

El extremo de envío implementa la interfaz del dominio y sabe de canales, encabezados y serialización:

```typescript
export class StockEventsPublisher implements StockLevelEvents {
  private static readonly channel = "inventory.stock-low";

  constructor(private readonly broker: BrokerClient, private readonly source = "inventory-service") {}

  async stockLow(event: { sku: string; available: number; threshold: number }): Promise<void> {
    await this.broker.publish(StockEventsPublisher.channel, encoder.encode(JSON.stringify(event)), {
      "message-id": crypto.randomUUID(),
      "message-type": "StockLow",
      "message-version": "1",
      "content-type": "application/json",
      source: this.source,
      "occurred-at": new Date().toISOString(),
    });
  }
}
```

El extremo de recepción está ligado a un canal, decodifica, llama al dominio y es dueño de la política de confirmación:

```typescript
interface OrderPlacedMessage {
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

function parseOrderPlaced(d: Delivery): OrderPlacedMessage | undefined {
  if (d.headers["message-type"] !== "OrderPlaced") return undefined;
  try {
    const value = JSON.parse(decoder.decode(d.body)) as Partial<OrderPlacedMessage>;
    return typeof value.orderId === "string" && Array.isArray(value.lines) ? (value as OrderPlacedMessage) : undefined;
  } catch {
    return undefined;
  }
}

export class OrderPlacedReceiver {
  private static readonly channel = "orders.placed";

  constructor(
    private readonly broker: BrokerClient,
    private readonly inventory: InventoryService,
    private readonly log: Pick<Console, "info" | "warn" | "error">,
  ) {}

  start(): Promise<() => Promise<void>> {
    return this.broker.consume(OrderPlacedReceiver.channel, (d) => this.handle(d));
  }

  private async handle(d: Delivery): Promise<void> {
    const message = parseOrderPlaced(d);
    if (!message) {
      this.log.warn("rejecting malformed message", { id: d.headers["message-id"] });
      await d.reject(false); // broker dead-letters it; retrying will not help
      return;
    }
    try {
      await this.inventory.reserve(message.orderId, message.lines);
      await d.ack(); // only after the reservation is committed
    } catch (error) {
      if (error instanceof OutOfStockError) {
        this.log.info("out of stock, not retrying", { orderId: message.orderId, sku: error.sku });
        await d.ack();
        return;
      }
      this.log.error("transient failure, requeueing", { orderId: message.orderId, error });
      await d.reject(true);
    }
  }
}
```

La composición ocurre al arrancar, el único lugar que conoce ambos lados:

```typescript
declare const broker: BrokerClient;
declare const stockRepository: { reserve(orderId: string, sku: string, qty: number): Promise<number> };

const inventory = new InventoryService(stockRepository, new StockEventsPublisher(broker));
const stopReceiving = await new OrderPlacedReceiver(broker, inventory, console).start();
```

Ahora `InventoryService` puede probarse unitariamente con un `StockLevelEvents` falso y un repositorio en memoria. Los extremos se prueban por separado con un `BrokerClient` falso, que es donde verificas que un mensaje mal formado se rechace sin volver a encolarse y que la confirmación ocurra después de la reserva.

## Cuándo usarlo

- Cualquier aplicación que envía o recibe mensajes. Todo cliente de mensajería tiene extremos; la pregunta es si los diseñas o dejas que simplemente sucedan.
- Quieres que el código del dominio sea fácil de probar y de leer sin conceptos de broker.
- De lo contrario, varios manejadores duplicarían la lógica de confirmación, reintento, validación y encabezados.
- Esperas cambiar de broker, ejecutar contra brokers distintos en entornos distintos o admitir tanto mensajería como HTTP para la misma operación.
- Necesitas un solo lugar para hacer cumplir convenciones transversales: IDs de mensaje, correlación, encabezados de rastreo, versiones de esquema.

## Cuándo no usarlo

- Un script corto o una herramienta de un solo uso que publica unos cuantos mensajes. Una envoltura delgada puede costar más de lo que ahorra.
- Cuando un framework ya ofrece la capa de extremos (por ejemplo, los listeners dirigidos por anotaciones) y tu código es solo el manejador. No envuelvas la envoltura; escribe un método de [Activador de servicios](../activador-de-servicios/) y configura el framework.
- Cuando la aplicación no puede modificarse, como un producto empaquetado o una base de datos. Usa en su lugar un [Adaptador de canal](../adaptador-de-canal/) fuera de ella.
- Cuando te tienta ocultar que la llamada es asíncrona. Un extremo que finge que una operación remota y eventualmente consistente es una llamada local síncrona invita al mal uso; expón la asincronía en la interfaz.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El código del dominio está libre de APIs de broker y es más fácil de probar | Otra capa de código que escribir y mantener |
| Las reglas de confirmación, reintento y validación viven en un solo lugar por canal | Un extremo con fugas (que expone delivery tags o errores del broker) no da ninguno de los beneficios |
| Cambiar de broker solo toca los extremos | Las interfaces del mínimo común denominador pueden ocultar funciones útiles del broker |
| Un hogar natural para las convenciones: IDs, correlación, rastreo, versionado | Muchos canales implican muchos extremos, lo que puede sentirse repetitivo |
| Una costura clara para las pruebas de contrato y de integración | Ocultar demasiado bien la mensajería puede hacer que el comportamiento asíncrono parezca síncrono |

La tensión central está entre el aislamiento y la fidelidad. Un buen extremo aísla al dominio de la mensajería tan a fondo que el dominio podría controlarse en su lugar con HTTP o con un arnés de pruebas. Pero la mensajería tiene una semántica real (entrega al menos una vez, orden, latencia, modos de fallo) que la aplicación todavía debe respetar. Los mejores extremos ocultan la mecánica y exponen la semántica: se encargan de los bytes y las confirmaciones, mientras sus interfaces dejan claro que una llamada puede entregarse dos veces, más tarde o nunca.

## Notas de implementación

- **Confirma después de que se consolida el efecto secundario.** Si confirmas demasiado pronto, una caída pierde el mensaje; si lo haces demasiado tarde, lo procesas dos veces. Combina la entrega al menos una vez con un [Receptor idempotente](../receptor-idempotente/).
- **Distingue los fallos venenosos de los transitorios.** Los mensajes mal formados o permanentemente inválidos deberían ir de inmediato a un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/) o a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/). Los fallos transitorios merecen un reintento, con un límite.
- **Publica de forma fiable.** Publicar un evento después de una consolidación en la base de datos puede perder el evento si el proceso se cae entre ambos. El patrón [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) hace que el extremo escriba en la base de datos y deje que un relevo publique.
- **Mantén asíncrona la interfaz del dominio.** Devuelve promesas y evita los métodos de solicitud de apariencia síncrona que se bloquean esperando una respuesta, a menos que implementes explícitamente la [Solicitud-respuesta](../solicitud-respuesta/).
- **Un extremo, un canal, una dirección.** Separar el envío y la recepción en clases distintas mantiene cada una pequeña y fácil de probar.
- **Propaga el contexto.** Copia los IDs de correlación y el contexto de rastreo de los mensajes entrantes a los salientes. Estándares como CloudEvents y W3C Trace Context te dan nombres compartidos para ellos.

## Usos conocidos

- Jakarta Messaging (antes Java Message Service, JMS) define los productores y consumidores de mensajes como la API de extremos para las aplicaciones Java.
- Spring Integration modela cada componente conectado a un canal como un extremo, con variantes por sondeo y dirigidas por eventos.
- Los extremos de las rutas de Apache Camel son URIs como una cola, un tópico o un archivo, cada uno implementado por un componente.
- MassTransit y NServiceBus para .NET estructuran las aplicaciones alrededor de extremos de recepción y manejadores de mensajes.

## Patrones relacionados

- [Pasarela de mensajería](../pasarela-de-mensajería/): un extremo que le presenta a la aplicación una interfaz específica del dominio y oculta por completo la mensajería.
- [Activador de servicios](../activador-de-servicios/): un extremo de recepción que invoca un servicio existente, utilizable tanto desde la mensajería como desde otros llamadores.
- [Adaptador de canal](../adaptador-de-canal/): un extremo para una aplicación que no puede cambiarse para usar la mensajería por sí misma.
- [Mapeador de mensajería](../mapeador-de-mensajería/): la parte de un extremo que convierte entre objetos del dominio y mensajes.
- [Consumidor por sondeo](../consumidor-por-sondeo/) y [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/): las dos formas en que un extremo de recepción obtiene mensajes.
- [Cliente transaccional](../cliente-transaccional/): un extremo que liga el envío o la recepción a una transacción.
- [Canal de mensajes](../canal-de-mensajes/): aquello a lo que se conecta cada extremo.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 3 presenta Message Endpoint; el capítulo 10, «Messaging Endpoints», cubre sus variantes.
- Gregor Hohpe y Bobby Woolf, «Message Endpoint», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageEndpoint.html>
- Documentación de referencia de Spring Integration, «Message Endpoints». <https://docs.spring.io/spring-integration/reference/endpoint.html>
- Documentación de referencia de Spring Integration, «Messaging Gateways». <https://docs.spring.io/spring-integration/reference/gateway.html>
- Jakarta EE, especificación «Jakarta Messaging». <https://jakarta.ee/specifications/messaging/>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. El capítulo 3 cubre la comunicación entre procesos basada en mensajería y la bandeja de salida transaccional.
- Chris Richardson, «Pattern: Messaging», microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- Especificación CloudEvents. <https://cloudevents.io/>
- Wikipedia, «Message-oriented middleware». <https://en.wikipedia.org/wiki/Message-oriented_middleware>
