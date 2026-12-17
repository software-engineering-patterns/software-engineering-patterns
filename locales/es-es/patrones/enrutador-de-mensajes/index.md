---
title: Enrutador de mensajes
slug: enrutador-de-mensajes
category: enterprise-integration
kind: pattern
summary: Un filtro que lee cada mensaje entrante y lo reenvía, sin cambios, a exactamente uno de varios canales de salida elegido según un conjunto de condiciones.
aliases:
  - Enrutador
  - Message Router
  - Router
tags:
  - messaging
  - routing
  - integration
  - eip
related:
  - enrutador-basado-en-contenido
  - filtro-de-mensajes
  - lista-de-destinatarios
  - enrutador-dinámico
  - hoja-de-ruta
  - tuberías-y-filtros
  - canal-de-mensajes
  - canal-de-mensajes-inválidos
---
# Enrutador de mensajes

## Resumen

Un enrutador de mensajes consume mensajes de un canal y vuelve a publicar cada uno, sin modificarlo, en uno de varios canales de salida según un conjunto de condiciones. Los emisores publican en una sola dirección estable, y la decisión sobre a dónde va un mensaje después vive en un componente pequeño en lugar de estar repartida por cada emisor. El enrutador de mensajes es el patrón general; el [Enrutador basado en contenido](../enrutador-basado-en-contenido/), el [Filtro de mensajes](../filtro-de-mensajes/), la [Lista de destinatarios](../lista-de-destinatarios/) y el [Enrutador dinámico](../enrutador-dinámico/) son sus formas especializadas.

## También conocido como

Enrutador (router). Muchos frameworks de integración usan la palabra «router» a secas para el componente, y tanto Apache Camel como Spring Integration exponen los enrutadores como bloques de construcción de primera clase.

## Intención

Desacoplar los pasos individuales de procesamiento para que los mensajes puedan pasarse a filtros distintos según un conjunto de condiciones, sin que el emisor sepa qué receptor gestionará el mensaje y sin que los receptores sepan unos de otros.

## Problema

Imagina una tienda en línea que vende a clientes en Norteamérica y Europa. Los pedidos llegan por un canal, `orders.accepted`, desde la tienda web, la app móvil y una integración con un marketplace. La preparación de pedidos está dividida: un almacén en Estados Unidos envía los pedidos norteamericanos, un almacén en la UE envía los europeos y un socio de drop-ship gestiona los muebles de gran tamaño sin importar a dónde vayan.

La primera versión ponía la lógica de enrutamiento en cada emisor. La tienda web revisaba el país y publicaba en `fulfillment.us` o `fulfillment.eu`. El backend móvil hacía lo mismo con una lista de países ligeramente distinta. La integración con el marketplace se olvidó por completo de los muebles de drop-ship. Cuando el negocio abrió un almacén en el Reino Unido después de su salida de la UE, tres equipos tuvieron que cambiar y volver a desplegar su código, y durante una semana los pedidos del Reino Unido fueron a dos lugares distintos según la app que usara el cliente.

La alternativa, enviar cada pedido a cada almacén y dejar que cada uno descarte lo que no quiere, desperdicia ancho de banda, le da a cada almacén acceso a pedidos que no le corresponde leer y convierte «¿quién gestiona este pedido?» en una pregunta que nadie puede responder leyendo una sola pieza de código.

Lo que quieres es un solo lugar que conozca las reglas de enrutamiento, se coloque entre los emisores y los posibles receptores, y reenvíe cada mensaje al canal correcto.

## Contexto y fuerzas

- **Los emisores no deberían conocer la topología.** Si un emisor decide el destino, cada cambio de topología se vuelve un cambio en cada emisor.
- **Los receptores no deberían filtrar el tráfico de los demás.** Difundir y descartar desperdicia recursos y filtra datos a componentes que no deberían verlos.
- **Las reglas de enrutamiento cambian con más frecuencia que la lógica de negocio.** Los almacenes nuevos, los socios nuevos y los acuerdos de conmutación por error aparecen en su propio calendario.
- **La decisión debe ser barata y determinista.** Un enrutador está en el camino crítico de cada mensaje, así que no puede permitirse búsquedas lentas ni resultados ambiguos.
- **Los mensajes deberían llegar sin cambios.** Mezclar el enrutamiento con la transformación hace que ambos sean más difíciles de razonar y de probar.
- **Los mensajes no enrutables deben ir a algún lugar visible.** Un mensaje que no coincide con ninguna regla y desaparece en silencio es un pedido perdido.

## Solución

Inserta un enrutador entre el canal de entrada y los canales de salida candidatos. El enrutador es un tipo especial de filtro en una cadena de [Tuberías y filtros](../tuberías-y-filtros/): consume un mensaje, evalúa sus reglas (una forma pequeña, a nivel de aplicación, de [enrutamiento](https://en.wikipedia.org/wiki/Routing)) y publica el mismo mensaje en exactamente un canal de salida. A diferencia de otros filtros, no cambia el contenido del mensaje.

Los participantes son:

- **Canal de entrada**: el único [Canal de mensajes](../canal-de-mensajes/) en el que publican los emisores.
- **Enrutador**: contiene un conjunto ordenado de reglas y la asociación de cada regla con un canal de salida. Evalúa las reglas para cada mensaje y lo reenvía.
- **Canales de salida**: uno por cada destino posible. Los receptores se suscriben solo al suyo.
- **Canal por defecto o de no enrutables**: a donde van los mensajes cuando ninguna regla coincide, para que una persona o un proceso automatizado pueda ocuparse de ellos. Para los mensajes que están mal formados y no solo son inesperados, usa un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/).

Las condiciones de enrutamiento se dividen en dos familias. Las condiciones basadas en contenido inspeccionan el mensaje (un encabezado, un campo del cuerpo, su tipo). Las condiciones basadas en contexto inspeccionan el entorno: si un destino está en mantenimiento, lo cargada que está cada salida o qué ranura de despliegue está activa. La primera familia es tan común que tiene su propio patrón, el [Enrutador basado en contenido](../enrutador-basado-en-contenido/). Esta página trata al enrutador como el mecanismo general, incluidas ambas familias.

Un enrutador de mensajes no tiene estado por defecto: cada mensaje se enruta de forma independiente. Un enrutador con estado recuerda los mensajes anteriores, por ejemplo, para descartar duplicados o para enrutar una serie de mensajes relacionados al mismo destino. El enrutamiento con estado es poderoso y más difícil de escalar, así que recurre a él solo cuando lo necesites.

## Estructura

```mermaid
flowchart LR
    S1[Storefront] --> IN[(orders.accepted)]
    S2[Mobile backend] --> IN
    S3[Marketplace adapter] --> IN
    IN --> R{Message Router}
    R -->|furniture| DS[(fulfillment.dropship)]
    R -->|US, CA, MX| US[(fulfillment.us)]
    R -->|EU countries| EU[(fulfillment.eu)]
    R -->|no rule matched| UN[(orders.unroutable)]
    DS --> W1[Drop-ship partner]
    US --> W2[US warehouse]
    EU --> W3[EU warehouse]
```

Todos los emisores publican en `orders.accepted` y no saben nada más. El enrutador evalúa sus reglas en orden, así que la regla de los muebles gana sobre las reglas de país. Cada almacén se suscribe a su propio canal. Todo lo que no coincide con ninguna regla cae en `orders.unroutable`, donde se dispara una alerta y una persona lo revisa. Agregar un almacén en el Reino Unido implica agregar una regla y un canal; ningún emisor cambia.

## Ejemplo

El código del lado de la aplicación de abajo muestra un enrutador construido contra una abstracción mínima de canal. En producción, los canales serían colas o tópicos en un [broker de mensajes](https://en.wikipedia.org/wiki/Message_broker); la lógica del enrutador es la misma.

```typescript
export interface Message<T> {
  id: string;
  headers: Readonly<Record<string, string>>;
  body: T;
}

export interface OutputChannel<T> {
  readonly name: string;
  send(message: Message<T>): Promise<void>;
}

export interface InputChannel<T> {
  readonly name: string;
  consume(handler: (message: Message<T>) => Promise<void>): () => Promise<void>;
}

export interface RouteRule<T> {
  name: string;
  matches(message: Message<T>): boolean;
  to: OutputChannel<T>;
}

export interface RouterMetrics {
  routed(rule: string, channel: string): void;
}

export class MessageRouter<T> {
  constructor(
    private readonly rules: readonly RouteRule<T>[],
    private readonly unroutable: OutputChannel<T>,
    private readonly metrics: RouterMetrics,
  ) {}

  /** Forwards the message, unchanged, to the first matching channel. */
  async route(message: Message<T>): Promise<string> {
    const rule = this.rules.find((r) => r.matches(message));
    const target = rule?.to ?? this.unroutable;
    await target.send(message);
    this.metrics.routed(rule?.name ?? "unroutable", target.name);
    return target.name;
  }

  start(input: InputChannel<T>): () => Promise<void> {
    return input.consume(async (message) => {
      await this.route(message);
    });
  }
}
```

Las reglas del dominio de pedidos combinan condiciones basadas en contenido (país, categoría del producto) con una basada en contexto (conmutación por error cuando el almacén de la UE está en mantenimiento):

```typescript
interface AcceptedOrder {
  orderId: string;
  shipTo: { country: string; postalCode: string };
  lines: { sku: string; category: "furniture" | "electronics" | "apparel"; quantity: number }[];
}

const NORTH_AMERICA = new Set(["US", "CA", "MX"]);
const EUROPE = new Set(["DE", "FR", "NL", "BE", "IT", "ES", "AT", "IE", "PL", "SE"]);

interface WarehouseStatus {
  isAcceptingOrders(warehouse: "us" | "eu"): boolean;
}

function orderRules(
  channels: Record<"dropship" | "us" | "eu", OutputChannel<AcceptedOrder>>,
  status: WarehouseStatus,
): RouteRule<AcceptedOrder>[] {
  return [
    {
      name: "oversized-to-dropship",
      matches: (m) => m.body.lines.some((l) => l.category === "furniture"),
      to: channels.dropship,
    },
    {
      name: "north-america",
      matches: (m) => NORTH_AMERICA.has(m.body.shipTo.country),
      to: channels.us,
    },
    {
      name: "europe",
      matches: (m) => EUROPE.has(m.body.shipTo.country) && status.isAcceptingOrders("eu"),
      to: channels.eu,
    },
    {
      // Context-based failover: EU orders ship from the US while the EU site is down.
      name: "europe-failover",
      matches: (m) => EUROPE.has(m.body.shipTo.country) && !status.isAcceptingOrders("eu"),
      to: channels.us,
    },
  ];
}
```

Conectarlo son unas cuantas líneas al arrancar. El cliente del broker en `connect` es el que ofrezca tu plataforma:

```typescript
declare function connect<T>(name: string): InputChannel<T> & OutputChannel<T>;
declare const warehouseStatus: WarehouseStatus;

const router = new MessageRouter<AcceptedOrder>(
  orderRules(
    {
      dropship: connect("fulfillment.dropship"),
      us: connect("fulfillment.us"),
      eu: connect("fulfillment.eu"),
    },
    warehouseStatus,
  ),
  connect("orders.unroutable"),
  { routed: (rule, channel) => console.info("routed", { rule, channel }) },
);

const stop = router.start(connect<AcceptedOrder>("orders.accepted"));
process.on("SIGTERM", () => void stop());
```

Como las reglas son datos simples y `route` devuelve el nombre del canal elegido, la tabla de enrutamiento es fácil de probar unitariamente con canales en memoria. Una prueba dirigida por tablas con una fila por país y categoría es la mejor documentación de tu topología que tendrás jamás.

## Cuándo usarlo

- Varios emisores publican mensajes que deben llegar a uno de varios receptores, y la elección depende del mensaje o del entorno.
- Las reglas de enrutamiento cambian de forma independiente de los emisores, por ejemplo, cuando se agregan almacenes, socios o regiones.
- Quieres evitar que los receptores vean mensajes que no son suyos, por protección de datos o por coste.
- Necesitas un enrutamiento de conmutación por error o de mantenimiento que el personal de operaciones pueda cambiar sin volver a desplegar a los emisores.
- Estás construyendo un flujo de [Tuberías y filtros](../tuberías-y-filtros/) y quieres ramificaciones entre los filtros.

## Cuándo no usarlo

- Cada receptor interesado debería recibir una copia. Eso es un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/), o una [Lista de destinatarios](../lista-de-destinatarios/) cuando el enrutador debe elegir varios destinos.
- Los mensajes de tipos distintos llegan a un solo canal solo porque nadie los separó. Corrige el diseño de canales con un [Canal por tipo de datos](../canal-por-tipo-de-datos/) en lugar de enrutar por tipo para siempre.
- El receptor puede ignorar de forma barata los mensajes que no quiere y no hay ninguna preocupación de confidencialidad. Un [Consumidor selectivo](../consumidor-selectivo/) o un filtro de suscripción del lado del broker es más simple.
- El camino es un flujo de trabajo de varios pasos que se decide por mensaje. Una [Hoja de ruta](../hoja-de-ruta/) o un [Gestor de procesos](../gestor-de-procesos/) encaja mejor que cadenas de enrutadores.
- Solo hay un destino y ninguna perspectiva de otro. Un enrutador con una sola regla es solo latencia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los emisores publican en un canal estable y nunca cambian cuando cambia la topología | Agrega un salto, un componente desplegable y algo de latencia a cada mensaje |
| Las reglas de enrutamiento viven en un solo lugar, legibles y fáciles de probar | El enrutador debe conocer cada destino, así que se vuelve un punto de acoplamiento y de cambio |
| Los receptores ven solo los mensajes que son para ellos | Una regla con bugs enruta mal el tráfico de todos los emisores a la vez |
| Admite el enrutamiento basado en contexto, como la conmutación por error y el mantenimiento | El enrutamiento con estado es más difícil de escalar y de recuperar |
| Fácil de observar: cada decisión de enrutamiento puede registrarse y contarse | Usado en exceso, una cadena de enrutadores hace difícil seguir el flujo |

La tensión central está entre la centralización y el acoplamiento. Poner todas las reglas en un enrutador hace visible la topología y mantiene ignorantes a los emisores, que es justamente el punto. También significa que el enrutador conoce cada destino y debe cambiar cada vez que aparece o desaparece uno. Cuando eso se vuelve doloroso (por ejemplo, cuando muchos equipos agregan receptores de forma independiente), deja que los receptores declaren lo que quieren, mediante un [Enrutador dinámico](../enrutador-dinámico/) o filtros de suscripción del broker, en lugar de editar una lista central de reglas.

## Notas de implementación

- **Haz explícito el orden de las reglas.** Usa una lista ordenada y la semántica de «gana la primera coincidencia». Las condiciones que se solapan en un mapa sin orden son una fuente de bugs no deterministas.
- **Ten siempre un valor por defecto.** Enruta los mensajes sin coincidencia a un canal visible y alerta sobre él. Nunca los descartes en silencio.
- **Mantén al enrutador ignorante del contenido.** Lee los encabezados o unos cuantos campos bien conocidos. Si necesitas transformar el mensaje para decidir, el enrutador está haciendo demasiado; pon un [Traductor de mensajes](../traductor-de-mensajes/) antes de él.
- **Prefiere los encabezados para las claves de enrutamiento.** Poner la clave de enrutamiento en un encabezado permite que el enrutador no analice cuerpos grandes y que el broker haga el enrutamiento de forma nativa.
- **Usa el broker cuando pueda hacer el trabajo.** Los exchanges de RabbitMQ, las políticas de filtro de suscripción de Amazon SNS y los filtros de tópico de Azure Service Bus enrutan dentro del broker. Un enrutador a nivel de aplicación se gana su lugar cuando las reglas necesitan datos que el broker no puede ver.
- **Conserva las garantías de entrega.** Confirma el mensaje de entrada solo después de que el envío al canal de salida tenga éxito; de lo contrario, una caída entre ambos pierde el mensaje.
- **Prueba la tabla, no la fontanería.** Prueba unitariamente las reglas con canales en memoria y conserva una prueba de integración contra el broker real.

## Usos conocidos

- Apache Camel ofrece el enrutamiento basado en contenido mediante su construcción `choice`, junto con enrutadores dinámicos, listas de destinatarios y hojas de ruta, todos con los nombres de los patrones del libro.
- Spring Integration ofrece enrutadores por tipo de carga, por valor de encabezado, basados en expresiones y de lista de destinatarios.
- Los exchanges direct, topic y headers de RabbitMQ enrutan los mensajes a las colas por clave de enrutamiento o por valores de encabezado dentro del broker.
- Las políticas de filtro de suscripción de Amazon SNS y las reglas de suscripción a tópicos de Azure Service Bus permiten que el broker entregue a cada suscriptor solo los mensajes que coinciden.

## Patrones relacionados

- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): la especialización más común, que enruta solo según el contenido del mensaje.
- [Filtro de mensajes](../filtro-de-mensajes/): un enrutador con un solo canal de salida que reenvía o descarta.
- [Lista de destinatarios](../lista-de-destinatarios/): enruta un mensaje a varios canales en lugar de a uno.
- [Enrutador dinámico](../enrutador-dinámico/): un enrutador cuyas reglas configuran en tiempo de ejecución los propios receptores.
- [Hoja de ruta](../hoja-de-ruta/): adjunta toda la ruta al mensaje en lugar de decidir salto por salto.
- [Tuberías y filtros](../tuberías-y-filtros/): la arquitectura en la que un enrutador es un filtro que ramifica.
- [Canal de mensajes](../canal-de-mensajes/): la entrada y las salidas que conecta el enrutador.
- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): a donde van los mensajes mal formados, a diferencia de los que solo son no enrutables.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 3 presenta Message Router; el capítulo 7, «Message Routing», cubre sus variantes.
- Gregor Hohpe y Bobby Woolf, «Message Router», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageRouter.html>
- Documentación de Apache Camel, «Enterprise Integration Patterns». <https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Documentación de referencia de Spring Integration, «Routers». <https://docs.spring.io/spring-integration/reference/router.html>
- Documentación de RabbitMQ, «AMQP 0-9-1 Model Explained» (exchanges y enrutamiento). <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Amazon Web Services, «Amazon SNS message filtering». <https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Microsoft, «Service Bus queues, topics, and subscriptions», documentación de Azure. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Wikipedia, «Content-based routing». <https://en.wikipedia.org/wiki/Content-based_routing>
- Wikipedia, «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
