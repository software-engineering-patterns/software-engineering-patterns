---
title: Consumidor selectivo
slug: consumidor-selectivo
category: enterprise-integration
kind: pattern
summary: Un consumidor que declara criterios sobre las propiedades de los mensajes para que el sistema de mensajería le entregue solo los mensajes que quiere de un canal compartido.
aliases:
  - Selector de mensajes
  - Filtro de suscripción
  - Selective Consumer
  - Message Selector
  - Subscription Filter
tags:
  - messaging
  - filtering
  - routing
  - integration
  - eip
related:
  - filtro-de-mensajes
  - enrutador-basado-en-contenido
  - canal-por-tipo-de-datos
  - canal-de-publicación-suscripción
  - consumidores-en-competencia
  - suscriptor-duradero
  - despachador-de-mensajes
  - expiración-de-mensajes
---
# Consumidor selectivo

## Resumen

Un consumidor selectivo le dice al sistema de mensajería qué mensajes quiere, usando una expresión sobre los valores de encabezado que fijan los productores, y recibe solo esos. Varios consumidores pueden compartir un canal, cada uno viendo su propia porción. Cuando el broker evalúa la selección, los mensajes no deseados nunca cruzan la red hasta el consumidor.

## También conocido como

Selector de mensajes (message selector, el término de Jakarta Messaging, antes JMS, y el nombre de la página del patrón en el sitio de Enterprise Integration Patterns). Filtro de suscripción o política de filtro en los brokers en la nube.

## Intención

Permitir que un consumidor reciba solo los mensajes que cumplen sus criterios de un canal que lleva una mezcla más amplia, sin requerir un canal separado para cada combinación de criterios.

## Problema

Un minorista publica cada pedido en un tópico `orders`. Tres equipos se interesan por subconjuntos de esos pedidos:

- El centro de preparación de pedidos europeo quiere los pedidos que se envían a la UE.
- Revisión de fraude quiere los pedidos de más de 1000 dólares y cada pedido de marketplace sin importar su valor.
- El servicio de envoltura de regalos quiere los pedidos con opciones de regalo.

El primer enfoque le dio a cada equipo una suscripción a todo. Cada servicio recibía el chorro completo de pedidos, deserializaba cada carga, revisaba unos cuantos campos y descartaba entre el 80 y el 95 por ciento de lo que recibía. El servicio europeo pagaba ancho de banda entre regiones por pedidos estadounidenses que nunca usaba. Luego un cambio de esquema en el cuerpo de los pedidos rompió el analizador del servicio de envoltura de regalos, aunque los pedidos de regalo no habían cambiado, porque tenía que analizar cada mensaje para encontrar los pocos que quería.

La alternativa, crear un canal por interés (`orders-eu`, `orders-high-value`, `orders-marketplace`, `orders-gift`), le pasaba el problema al servicio de pedidos, que ahora tenía que conocer los intereses de cada consumidor y publicar cada pedido en varios lugares. Y el interés de revisión de fraude es una combinación de dos criterios, que no corresponde limpiamente a un canal.

## Contexto y fuerzas

- **Los consumidores quieren subconjuntos.** Los intereses a menudo son más estrechos que cualquier canal que razonablemente crearías.
- **Los intereses se solapan y cambian.** Un pedido puede importarle a varios equipos, y los equipos agregan criterios sin preguntarle al productor.
- **Los productores deberían seguir sin saber.** El servicio de pedidos debería publicar hechos sobre los pedidos, no mantener una lista de quién quiere qué.
- **El desperdicio es real.** Entregar mensajes solo para descartarlos cuesta ancho de banda, CPU y, en los servicios que cobran por uso, dinero.
- **La proliferación de canales también tiene costes.** Cada canal extra necesita nombre, permisos, supervisión y alguien que recuerde por qué existe.
- **Los selectores solo ven los encabezados.** Los brokers generalmente evalúan los filtros sobre las propiedades, no sobre el cuerpo, así que los productores deben promover los campos correctos.

## Solución

Haz que los productores adjunten valores de selección a cada mensaje como propiedades, y que cada consumidor registre un selector: un predicado sobre esas propiedades. El sistema de mensajería evalúa el selector y le entrega a ese consumidor solo los mensajes que coinciden. Hohpe y Woolf identifican tres partes: el productor especificador, que fija el valor de selección; el valor de selección en sí; y el consumidor selectivo, que solo recibe los mensajes que cumplen sus criterios.

Lo que pasa con los mensajes que no coinciden depende del canal:

- **En un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/)**, cada suscriptor recibe su propia copia, y una copia que no coincide simplemente no se le entrega a ese suscriptor. Este es el caso común y seguro.
- **En un [Canal punto a punto](../canal-punto-a-punto/)**, varios consumidores selectivos se vuelven en la práctica [Consumidores en competencia](../consumidores-en-competencia/) que solo compiten por los mensajes que coinciden. Un mensaje que no coincide con ningún consumidor se queda en la cola de forma indefinida, o hasta que la [Expiración de mensajes](../expiración-de-mensajes/) lo quite. Diseña los selectores para que cada valor de selección válido tenga quién lo tome.

Ayuda ser preciso con los vecinos. Un [Filtro de mensajes](../filtro-de-mensajes/) es un componente en un pipeline que descarta los mensajes que no coinciden para todos los que vienen después. Un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) envía cada mensaje a uno de varios canales, de forma central, y debe conocer todos los destinos. Un consumidor selectivo mantiene compartido el canal y pone la selección con cada consumidor, así que agregar un consumidor nuevo con criterios nuevos no toca ningún componente existente.

Los participantes son:

- **Productor especificador**: fija los valores de selección como propiedades del mensaje.
- **Canal**: un tópico o una cola cuyo broker puede evaluar selectores.
- **Selector**: una expresión, a menudo en un subconjunto de [SQL](https://en.wikipedia.org/wiki/SQL), sobre las propiedades del mensaje.
- **Consumidor selectivo**: registra el selector y recibe solo los mensajes que coinciden.

## Estructura

```mermaid
flowchart LR
    O[Order service] -->|"properties: region, totalCents, channel, gift"| T[[orders topic]]
    T -->|"region = 'EU'"| S1[(fulfillment-eu)]
    T -->|"totalCents >= 100000 OR channel = 'marketplace'"| S2[(fraud-review)]
    T -->|"gift = TRUE"| S3[(gift-wrapping)]
    S1 --> C1[EU fulfillment]
    S2 --> C2[Fraud review]
    S3 --> C3[Gift wrapping]
```

El servicio de pedidos publica una vez, con unas cuantas propiedades copiadas del pedido. Cada suscripción lleva una regla de filtro que evalúa el broker. Un mensaje cae en cada suscripción cuya regla cumple, y en ninguna de las demás. Los consumidores nunca ven pedidos que no pidieron.

## Ejemplo

Este ejemplo usa tópicos de Azure Service Bus mediante el SDK `@azure/service-bus`. El productor promueve los valores de selección a propiedades de la aplicación; cada equipo crea su suscripción con un filtro SQL; luego los consumidores reciben solo los pedidos que coinciden.

```typescript
import { ServiceBusClient, ServiceBusAdministrationClient } from "@azure/service-bus";

interface Order {
  orderId: string;
  shipTo: { country: string; region: "EU" | "NA" | "APAC" };
  totalCents: number;
  salesChannel: "web" | "app" | "marketplace";
  giftOptions?: { wrap: boolean; message?: string };
}

const connectionString = process.env.SERVICEBUS_CONNECTION_STRING!;
const TOPIC = "orders";

// Specifying producer: copy the selection values into properties.
export async function publishOrder(client: ServiceBusClient, order: Order): Promise<void> {
  const sender = client.createSender(TOPIC);
  try {
    await sender.sendMessages({
      messageId: order.orderId,
      subject: "OrderPlaced",
      contentType: "application/json",
      body: order,
      applicationProperties: {
        region: order.shipTo.region,
        totalCents: order.totalCents,
        channel: order.salesChannel,
        gift: order.giftOptions?.wrap ?? false,
      },
    });
  } finally {
    await sender.close();
  }
}

// Each consumer owns its selector. Creating the subscription with the rule
// avoids a window where the default "accept everything" rule applies.
export async function ensureSelectiveSubscription(
  admin: ServiceBusAdministrationClient,
  subscription: string,
  sqlExpression: string,
): Promise<void> {
  if (await admin.subscriptionExists(TOPIC, subscription)) return;
  await admin.createSubscription(TOPIC, subscription, {
    maxDeliveryCount: 10,
    defaultRuleOptions: { name: "selector", filter: { sqlExpression } },
  });
}

// Usage: the fraud-review service.
const admin = new ServiceBusAdministrationClient(connectionString);
await ensureSelectiveSubscription(
  admin,
  "fraud-review",
  "totalCents >= 100000 OR channel = 'marketplace'",
);

const client = new ServiceBusClient(connectionString);
const receiver = client.createReceiver(TOPIC, "fraud-review");

receiver.subscribe(
  {
    async processMessage(message) {
      const order = message.body as Order;
      console.log(`review order ${order.orderId}: ${order.totalCents} via ${order.salesChannel}`);
      // Returning normally completes the message; throwing abandons it for redelivery.
    },
    async processError(args) {
      console.error("fraud-review receiver error", args.error);
    },
  },
  { maxConcurrentCalls: 8 },
);
```

El servicio de revisión de fraude declara su interés en una línea y nunca ve un pedido web de 20 dólares. El servicio de preparación de pedidos europeo llamaría a `ensureSelectiveSubscription(admin, "fulfillment-eu", "region = 'EU'")` y ejecutaría su propio receptor. El servicio de pedidos cambia solo cuando se necesita un nuevo valor de selección, no cuando llega un consumidor nuevo.

Donde el broker no puede filtrar, como en Apache Kafka, todavía puedes aplicar el patrón en el cliente: lee cada registro, revisa el selector contra los encabezados antes de analizar el cuerpo y salta los registros que no coinciden, confirmando de todos modos sus offsets. Conservas el desacoplamiento pero pagas el ancho de banda.

## Cuándo usarlo

- Varios consumidores necesitan subconjuntos distintos, posiblemente solapados, de un flujo, y los subconjuntos pueden expresarse sobre unas cuantas propiedades.
- Los intereses de los consumidores cambian con más frecuencia que el productor, y quieres agregar criterios sin cambiar al productor ni crear canales.
- Entregar mensajes no deseados es caro: ancho de banda entre regiones, lecturas con cobro por uso o consumidores lentos.
- El broker admite selectores del lado del servidor (selectores de Jakarta Messaging, reglas de Service Bus, políticas de filtro de Amazon SNS, filtros de Google Cloud Pub/Sub, vinculaciones de tópicos de RabbitMQ).
- En una cola, tienes un conjunto pequeño y cerrado de valores de selección y un consumidor para cada uno, por ejemplo, un entorno de pruebas que lee solo los mensajes de prueba.

## Cuándo no usarlo

- Los subconjuntos son estables, pocos y corresponden a tipos de mensaje distintos. Un [Canal por tipo de datos](../canal-por-tipo-de-datos/) por tipo es más claro y más fácil de supervisar.
- La selección depende del cuerpo del mensaje, de lógica compleja o de datos externos. Los brokers filtran sobre las propiedades; usa un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) o filtra en el consumidor.
- En una cola punto a punto donde algunos valores de selección podrían no tener consumidor. Esos mensajes se acumulan sin que nadie los vea; enrútalos de forma explícita.
- La selección es una regla de negocio central («los pedidos de alto valor van a revisión de fraude») que debería vivir en un solo lugar auditable en lugar de en la configuración de un suscriptor.
- Necesitas que cada mensaje lo procese con el tiempo exactamente uno de varios manejadores especializados en un proceso. Un [Despachador de mensajes](../despachador-de-mensajes/) decide después de la recepción con acceso completo al cuerpo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los consumidores reciben solo lo que quieren; menos ancho de banda y menos análisis | Los productores deben promover los valores de selección a propiedades y mantenerlos exactos |
| Agregar un consumidor con criterios nuevos no necesita cambios en el productor ni en el canal | Los selectores son configuración dispersa entre los consumidores, más difícil de auditar |
| Menos canales que uno por interés | El filtrado del lado del broker cuesta CPU del broker; los selectores complejos reducen el rendimiento |
| Los intereses solapados son naturales en los tópicos | En las colas, los mensajes sin coincidencia pueden apilarse en silencio |
| Los consumidores quedan aislados de los cambios de esquema del cuerpo en los mensajes que se saltan | Los lenguajes de selectores son específicos de cada proveedor y se limitan a las propiedades |

La tensión central está entre la selección descentralizada y la visibilidad central. Los consumidores selectivos permiten que cada equipo exprese su propio interés, lo que escala a nivel organizacional y mantiene simples a los productores. El precio es que «quién recibe qué» ya no está escrito en un solo lugar, y un error tipográfico en un selector descarta mensajes en silencio en lugar de levantar un error. Mantén simples los selectores, versiónalos junto con el código del consumidor y alerta sobre las suscripciones cuyos recuentos de mensajes parezcan incorrectos.

## Notas de implementación

- **Promueve un conjunto pequeño y estable de propiedades.** Trátalas como parte del contrato del mensaje, documentadas junto con el esquema. Evita promover campos que puedan renombrarse.
- **Revisa los mensajes sin coincidencia en las colas.** Si usas selectores en un canal punto a punto, agrega un consumidor que atrape todo, un tiempo de expiración o una revisión periódica de los mensajes antiguos.
- **Cuidado con la regla predeterminada.** Algunos brokers crean una suscripción con un filtro que acepta todo; crea el selector de forma atómica o borra de inmediato la regla predeterminada.
- **Vigila la conversión de tipos.** Los lenguajes de selectores comparan los tipos de forma estricta o flexible según el broker. Un número enviado como cadena puede no coincidir en silencio con `totalCents >= 100000`.
- **Prueba los selectores con muestras reales.** Conserva un conjunto de mensajes representativos y verifica a qué suscripciones llega cada uno.
- **Prefiere el filtrado del lado del broker donde esté disponible.** La selección del lado del cliente da el mismo desacoplamiento pero no los ahorros.

## Usos conocidos

- Los selectores de mensajes de Jakarta Messaging usan un subconjunto de las expresiones condicionales de SQL-92 sobre los encabezados y las propiedades.
- Las suscripciones a tópicos de Azure Service Bus usan filtros SQL y filtros de correlación.
- Las políticas de filtro de suscripción de Amazon SNS seleccionan qué mensajes llegan a cada cola o extremo suscrito.
- Las suscripciones de Google Cloud Pub/Sub pueden filtrar por los atributos de los mensajes.
- Los exchanges de tópicos y de encabezados de RabbitMQ permiten que las vinculaciones de cada cola seleccionen qué mensajes recibe.
- Apache ActiveMQ y Apache Camel implementan selectores al estilo de JMS.

## Patrones relacionados

- [Filtro de mensajes](../filtro-de-mensajes/): descarta los mensajes que no coinciden en un pipeline; el consumidor selectivo selecciona por consumidor sin quitar mensajes a los demás.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): enrutamiento central a canales separados, la ubicación opuesta de la decisión.
- [Canal por tipo de datos](../canal-por-tipo-de-datos/): canales separados por tipo; a menudo la alternativa más simple.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): el canal donde los consumidores selectivos son más seguros.
- [Consumidores en competencia](../consumidores-en-competencia/): en lo que se convierten los consumidores selectivos sobre una cola.
- [Suscriptor duradero](../suscriptor-duradero/): a menudo se combinan, para que una suscripción filtrada conserve los mensajes mientras el consumidor está desconectado.
- [Despachador de mensajes](../despachador-de-mensajes/): selecciona un manejador después de la recepción, dentro del consumidor.
- [Expiración de mensajes](../expiración-de-mensajes/): limpia los mensajes con los que ningún selector coincide nunca.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Capítulo 10, «Messaging Endpoints».
- Gregor Hohpe y Bobby Woolf, «Selective Consumer», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSelector.html>
- Microsoft, «Topic filters and actions», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/topic-filters>
- Amazon Web Services, «Amazon SNS message filtering», Amazon SNS Developer Guide. <https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Google Cloud, «Filter messages from a subscription», documentación de Pub/Sub. <https://cloud.google.com/pubsub/docs/subscription-message-filter>
- RabbitMQ, tutorial «Topics» (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-five-javascript>
- Documentación de Apache ActiveMQ Classic, «Selectors». <https://activemq.apache.org/components/classic/documentation/selectors>
- Documentación de Apache Camel, «Selective Consumer». <https://camel.apache.org/components/latest/eips/selective-consumer.html>
- Jakarta EE, especificación «Jakarta Messaging». <https://jakarta.ee/specifications/messaging/>
- Wikipedia, «Publish-subscribe pattern». <https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
