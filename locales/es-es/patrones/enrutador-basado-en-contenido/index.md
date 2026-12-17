---
title: Enrutador basado en contenido
slug: enrutador-basado-en-contenido
category: enterprise-integration
kind: pattern
summary: Inspecciona cada mensaje y envíalo a exactamente uno de varios canales de salida según lo que contiene el mensaje.
aliases:
  - Enrutador de contenido
  - Elección
  - Content-Based Router
  - Content Router
  - Choice
tags:
  - messaging
  - integration
  - routing
related:
  - enrutador-de-mensajes
  - filtro-de-mensajes
  - enrutador-dinámico
  - lista-de-destinatarios
  - hoja-de-ruta
  - consumidor-selectivo
  - canal-de-mensajes-inválidos
  - motor-de-reglas
---
# Enrutador basado en contenido

## Resumen

Un enrutador basado en contenido lee cada mensaje entrante, evalúa su contenido (campos del cuerpo, encabezados o ambos) y reenvía el mensaje a uno de varios canales de salida. Los emisores publican en un solo canal y no necesitan saber qué sistema gestiona qué caso. La decisión de enrutamiento vive en un solo lugar que puedes leer, probar y cambiar.

## También conocido como

Enrutador de contenido; «choice» (elección) en varios frameworks de integración; [enrutamiento basado en contenido](https://en.wikipedia.org/wiki/Content-based_routing) en términos generales de redes y middleware.

## Intención

Desacoplar a los emisores del conjunto de receptores sacando la decisión de «¿quién gestiona este mensaje?» del emisor y poniéndola en un componente dedicado que decide a partir del contenido del mensaje.

## Problema

Un minorista en línea recibe pedidos mediante un solo servicio de pago, pero los sirve mediante tres sistemas muy distintos. Los bienes físicos con envío nacional van al sistema principal de gestión de almacenes. Los envíos internacionales van a un socio logístico externo que gestiona las aduanas. Las tarjetas de regalo y las licencias de software van a un servicio de preparación de pedidos digital que nunca toca una caja.

La primera versión del pago simplemente llamaba a los tres sistemas con sentencias `if`: revisa el carrito, luego llama a la API correcta. Luego los materiales peligrosos (baterías de litio) necesitaron una paquetería separada. Luego un programa de marketplace agregó un cuarto sistema para los pedidos servidos por vendedores externos. Cada cambio implicaba editar y volver a desplegar el pago, un servicio cuyo trabajo real es cobrar y confirmar pedidos. El equipo de pago se volvió el cuello de botella de cada decisión de preparación de pedidos, y la lógica de «a dónde va este pedido» estaba esparcida en sentencias `if` en tres lugares.

Quieres que el pago publique «se realizó un pedido» una sola vez, y quieres que otra cosa decida a dónde va.

## Contexto y fuerzas

- **Los emisores no deberían conocer la topología de los receptores.** Cada receptor que un emisor conoce es un punto de acoplamiento que cambia con el negocio.
- **Cada mensaje debe procesarse exactamente una vez.** Para los pedidos, enviar una copia a dos sistemas de preparación de pedidos envía dos paquetes.
- **Las reglas de enrutamiento cambian.** Productos, regiones y socios nuevos llegan con regularidad, y quieres esos cambios en un solo lugar pequeño.
- **La decisión depende de datos del mensaje.** El país, el tipo de producto, el nivel del cliente o el importe determinan la elección, más que solo el tipo de mensaje.
- **Los casos desconocidos no deben desaparecer.** Un mensaje que no coincide con ninguna regla es un bug o un caso de negocio nuevo, nunca algo para descartar en silencio.
- **El enrutamiento debería ser barato.** El enrutador está en el camino de cada mensaje, así que debe ser rápido y no debe necesitar búsquedas lentas para cada decisión.

## Solución

Inserta un enrutador entre el canal del emisor y los canales de los receptores. Para cada mensaje, el enrutador evalúa una lista ordenada de condiciones ([predicados](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic)) sobre el mensaje) y reenvía el mensaje al canal de la primera condición que coincide. Si nada coincide, envía el mensaje a un canal por defecto o a un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/).

Los participantes son:

- **Canal de entrada**: donde publican los emisores, sin saber de la división que viene después.
- **Enrutador**: contiene las reglas, las evalúa y reenvía. No cambia el mensaje y no guarda estado entre mensajes.
- **Reglas**: predicados ordenados, cada uno emparejado con un destino. Las reglas son código, configuración o entradas en una tabla.
- **Canales de salida**: uno por destino, cada uno consumido por el sistema dueño de ese caso.
- **Canal por defecto o de inválidos**: captura los mensajes que ninguna regla reclama.

Un enrutador basado en contenido es un tipo específico de [Enrutador de mensajes](../enrutador-de-mensajes/). Cada uno de sus hermanos difiere en una sola dimensión:

- Un [Filtro de mensajes](../filtro-de-mensajes/) tiene una sola salida y reenvía o descarta.
- Una [Lista de destinatarios](../lista-de-destinatarios/) envía un mensaje a varios destinos a la vez.
- Un [Enrutador dinámico](../enrutador-dinámico/) tiene reglas que los receptores cambian en tiempo de ejecución mediante un canal de control.
- Un [Consumidor selectivo](../consumidor-selectivo/) mueve la decisión a los receptores, cada uno de los cuales elige los mensajes que quiere de un canal compartido.

## Estructura

```mermaid
flowchart LR
    C[Checkout] --> IN[(orders.placed)]
    IN --> R{Content-Based Router}
    R -->|all items digital| D[(fulfillment.digital)]
    R -->|contains hazmat| H[(fulfillment.hazmat)]
    R -->|destination not US| I[(fulfillment.international)]
    R -->|domestic, physical| W[(fulfillment.warehouse)]
    R -->|no rule matched| X[(orders.unroutable)]
```

El pago publica cada pedido en un canal. El enrutador prueba las reglas en orden y reenvía cada pedido a exactamente una salida. El orden de las reglas importa: un pedido internacional que contiene baterías debe ir a la paquetería de materiales peligrosos, así que esa regla va antes de la internacional. Todo lo inesperado cae en un canal que alguien supervisa.

## Ejemplo

Este enrutador usa una tabla de reglas ordenada. Cada regla tiene un nombre para los logs y las métricas, un predicado y un destino. El enrutador no tiene estado y no sabe nada de los sistemas de preparación de pedidos específicos más allá de los nombres de sus canales.

```typescript
interface OrderLine {
  sku: string;
  quantity: number;
  kind: "physical" | "digital";
  hazardClass?: string; // for example "UN3481" for lithium-ion batteries
}

interface OrderPlaced {
  orderId: string;
  shipTo?: { country: string; postalCode: string };
  lines: OrderLine[];
  sellerId?: string; // set for marketplace orders
}

interface Message<T> {
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  readonly name: string;
  send(message: Message<T>): Promise<void>;
}

export interface Route<T> {
  name: string;
  matches: (message: Message<T>) => boolean;
  to: Channel<T>;
}

export class ContentBasedRouter<T> {
  constructor(
    private readonly routes: readonly Route<T>[],
    private readonly unroutable: Channel<T>,
    private readonly onRouted?: (routeName: string, message: Message<T>) => void,
  ) {}

  async route(message: Message<T>): Promise<string> {
    const route = this.routes.find((r) => r.matches(message));
    if (!route) {
      await this.unroutable.send({
        ...message,
        headers: { ...message.headers, "x-routing-failure": "no matching route" },
      });
      this.onRouted?.("unroutable", message);
      return "unroutable";
    }
    await route.to.send(message);
    this.onRouted?.(route.name, message);
    return route.name;
  }
}
```

Las reglas se leen como la conversación de negocio que las produjo. Cada predicado es una pequeña función pura, lo que hace fácil probar unitariamente la tabla sin un broker.

```typescript
const isDigitalOnly = (o: OrderPlaced) => o.lines.every((l) => l.kind === "digital");
const hasHazmat = (o: OrderPlaced) => o.lines.some((l) => l.hazardClass !== undefined);
const isInternational = (o: OrderPlaced) => o.shipTo !== undefined && o.shipTo.country !== "US";
const isMarketplace = (o: OrderPlaced) => o.sellerId !== undefined;

const fulfillmentRouter = new ContentBasedRouter<OrderPlaced>(
  [
    { name: "digital", matches: (m) => isDigitalOnly(m.body), to: channel("fulfillment.digital") },
    { name: "marketplace", matches: (m) => isMarketplace(m.body), to: channel("fulfillment.marketplace") },
    { name: "hazmat", matches: (m) => hasHazmat(m.body), to: channel("fulfillment.hazmat") },
    { name: "international", matches: (m) => isInternational(m.body), to: channel("fulfillment.international") },
    { name: "warehouse", matches: (m) => m.body.shipTo !== undefined, to: channel("fulfillment.warehouse") },
  ],
  channel("orders.unroutable"),
  (routeName) => metrics.increment("orders.routed", { route: routeName }),
);

subscribe<OrderPlaced>("orders.placed", (message) => fulfillmentRouter.route(message).then(() => undefined));

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };
```

Una tabla como esta facilita las revisiones: agregar una región es una entrada, reordenar se ve en un diff y una prueba puede verificar «este pedido de muestra va a materiales peligrosos» para cada regla. Observa también lo que el enrutador no hace: no divide un pedido con líneas digitales y físicas mezcladas. Si eso se vuelve un requisito, pon un [Divisor](../divisor/) antes del enrutador y enruta cada parte por separado.

## Cuándo usarlo

- Un flujo lógico de mensajes debe procesarse por sistemas distintos según su contenido.
- Los emisores deberían seguir sin saber cuántos receptores existen y cómo se reparte la responsabilidad entre ellos.
- Cada mensaje debe ir a exactamente un destino.
- Las reglas de enrutamiento son lo bastante estables para vivir en código o en configuración que despliegas, y quieres que sean visibles en un solo lugar.
- Estás integrando sistemas heredados o externos que no pueden filtrar por sí mismos.

## Cuándo no usarlo

- El tipo de mensaje por sí solo decide el destino. Canales separados por tipo (el [Canal por tipo de datos](../canal-por-tipo-de-datos/)) son más simples que un enrutador.
- Varios receptores necesitan el mismo mensaje. Usa en su lugar una [Lista de destinatarios](../lista-de-destinatarios/) o un canal de publicación-suscripción.
- Los receptores quieren optar por los mensajes de forma independiente y el broker admite filtros de suscripción. Un [Consumidor selectivo](../consumidor-selectivo/) o el filtrado del lado del broker evitan un componente central.
- Los receptores llegan y se van en tiempo de ejecución y deben anunciar lo que gestionan. Un [Enrutador dinámico](../enrutador-dinámico/) encaja mejor que volver a desplegar la tabla de reglas.
- La lógica de enrutamiento necesita datos que no están en el mensaje, como el estado de crédito de un cliente. Enriquece primero el mensaje (con un [Enriquecedor de contenido](../enriquecedor-de-contenido/)) en lugar de hacer que el enrutador llame a otros servicios.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los emisores están desacoplados de la topología de los receptores | El enrutador debe conocer cada destino y sus reglas |
| La lógica de enrutamiento vive en un solo lugar fácil de probar | Agregar un receptor implica cambiar el enrutador |
| Cada mensaje va a exactamente un manejador | El enrutador se vuelve un componente compartido que toca cada equipo |
| Las reglas pueden ordenarse para expresar prioridad | Las reglas que se solapan dependen del orden, que es fácil de hacer mal |
| Los mensajes no enrutables aparecen en un canal dedicado | Agrega un salto de latencia y otra cosa que desplegar y supervisar |

La tensión central está entre el conocimiento central y la propiedad distribuida. Un enrutador basado en contenido es eficiente y fácil de razonar porque sabe todo sobre quién gestiona qué. Ese mismo conocimiento lo vuelve un punto de coordinación: cada receptor nuevo necesita un cambio en el enrutador. Para un puñado de destinos estables, ese es un buen trato. Cuando los destinos se multiplican o cambian cada semana, empuja la decisión hacia afuera, ya sea a los receptores (consumidor selectivo) o a un enrutador cuyas reglas mantienen los propios receptores (enrutador dinámico).

## Notas de implementación

- **Ten siempre un valor por defecto.** Un canal explícito de no enrutables convierte los huecos en las reglas en elementos de trabajo visibles.
- **Haz explícito el orden.** Usa la semántica de primera coincidencia y mantén las reglas en una lista ordenada. Si, en cambio, las reglas deben ser mutuamente excluyentes, prueba que ningún mensaje de muestra coincida con dos.
- **Mantén los predicados puros y rápidos.** Sin llamadas de red, sin búsquedas en la base de datos. Si una decisión necesita datos externos, enriquece el mensaje antes en el pipeline.
- **Enruta por encabezados cuando puedas.** El enrutamiento basado en encabezados evita deserializar el cuerpo y funciona incluso cuando el cuerpo está cifrado o en un formato desconocido. Un [Indicador de formato](../indicador-de-formato/) es una clave de enrutamiento común.
- **No transformes en el enrutador.** Un enrutador que también reestructura los mensajes son dos componentes en uno. Pon en su lugar un [Traductor de mensajes](../traductor-de-mensajes/) en el canal de salida.
- **Emite una métrica por ruta.** Los recuentos por ruta son un panel de negocio barato y una alerta temprana cuando una regla deja de coincidir.
- **Considera un [Motor de reglas](../motor-de-reglas/) solo para reglas complejas y que cambian con frecuencia** cuyos dueños no desarrollan. Para la mayoría de los equipos, una tabla en código con pruebas es más fácil de cambiar de forma segura.

## Usos conocidos

- Apache Camel implementa el patrón con su EIP Choice (`choice().when(...).otherwise(...)`).
- Spring Integration ofrece enrutadores por tipo de carga, por valor de encabezado y basados en expresiones.
- Los exchanges direct, topic y headers de RabbitMQ enrutan los mensajes a las colas según claves de enrutamiento o valores de encabezado.
- Las reglas de Amazon EventBridge comparan los eventos contra patrones de eventos JSON y envían los eventos que coinciden a los destinos.
- Azure Logic Apps y plataformas de integración similares ofrecen acciones de condición y de switch que enrutan los mensajes por su contenido.

## Patrones relacionados

- [Enrutador de mensajes](../enrutador-de-mensajes/): el patrón general; un enrutador basado en contenido elige según el contenido del mensaje.
- [Filtro de mensajes](../filtro-de-mensajes/): un enrutador con una sola salida que reenvía o descarta.
- [Enrutador dinámico](../enrutador-dinámico/): un enrutador basado en contenido cuyas reglas actualizan los receptores en tiempo de ejecución.
- [Lista de destinatarios](../lista-de-destinatarios/): envía un mensaje a muchos destinos en lugar de a uno.
- [Consumidor selectivo](../consumidor-selectivo/): mueve la decisión de enrutamiento a cada receptor.
- [Hoja de ruta](../hoja-de-ruta/): adjunta una secuencia de destinos al mensaje en lugar de decidir un salto a la vez.
- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): a donde deberían ir los mensajes que no coinciden con ninguna regla.
- [Motor de reglas](../motor-de-reglas/): una opción cuando las reglas de enrutamiento le quedan grandes al código.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Define el Content-Based Router como un patrón de enrutamiento central.
- Gregor Hohpe, «Content-Based Router», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Gregor Hohpe, «Message Router», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageRouter.html>
- Documentación de Apache Camel, «Choice». <https://camel.apache.org/components/latest/eips/choice-eip.html>
- Referencia de Spring Integration, «Routers». <https://docs.spring.io/spring-integration/reference/router.html>
- Documentación de RabbitMQ, «Exchanges». <https://www.rabbitmq.com/docs/exchanges>
- Amazon Web Services, «Amazon EventBridge event patterns», Amazon EventBridge User Guide. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html>
- Claus Ibsen y Jonathan Anstey, *Camel in Action*, 2.ª edición, Manning, 2018.
- Wikipedia, «Content-based routing». <https://en.wikipedia.org/wiki/Content-based_routing>
