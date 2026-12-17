---
title: Canal por tipo de datos
slug: canal-por-tipo-de-datos
category: enterprise-integration
kind: pattern
summary: Usa un canal separado para cada tipo de datos, para que cada receptor sepa qué tipo de mensaje recibirá sin tener que inspeccionarlo.
aliases:
  - Canal tipado
  - Datatype Channel
  - Typed Channel
tags:
  - messaging
  - channel-design
  - schemas
  - integration
  - eip
related:
  - canal-de-mensajes
  - indicador-de-formato
  - enrutador-basado-en-contenido
  - consumidor-selectivo
  - canal-de-mensajes-inválidos
  - modelo-de-datos-canónico
  - canal-punto-a-punto
  - canal-de-publicación-suscripción
---
# Canal por tipo de datos

## Resumen

Un canal por tipo de datos lleva mensajes de exactamente un tipo. En lugar de mezclar órdenes de compra, actualizaciones de precios y ajustes de inventario en un solo canal y obligar a los receptores a averiguar qué es cada mensaje, le das a cada tipo su propio canal. Así, el nombre del canal le dice al receptor qué recibirá, y el receptor puede procesar cada mensaje de la misma forma.

## También conocido como

Canal tipado (typed channel). En la práctica, los equipos a menudo lo expresan como una convención de nombres, como `inventory.stock-adjusted.v1`, en lugar de llamarlo por su nombre.

## Intención

Permitir que un receptor sepa cómo procesar un mensaje según el canal por el que llegó, dedicando cada canal a un solo tipo de datos.

## Problema

Un minorista se integra con sus proveedores mediante un solo canal de entrada, `supplier.inbound`. Los proveedores envían por él tres tipos de documento: acuses de recibo de órdenes de compra, actualizaciones de listas de precios y informes de disponibilidad de inventario. El servicio receptor lee cada mensaje, mira el elemento raíz o unos cuantos campos, adivina qué documento es y lo despacha al manejador correcto.

Adivinar funcionó hasta que un proveedor añadió un array `items` a su lista de precios, que el despachador usaba como pista de «acuse de recibo de orden de compra». Durante dos días, las actualizaciones de precios se procesaron como acuses de recibo de pedidos, marcando como confirmados pedidos sin relación. Mientras tanto, cada tipo de documento nuevo requería cambiar el despachador, la única pieza de código de la que dependía cada integración con proveedores, y una ráfaga de listas de precios grandes retrasaba los informes de inventario que las páginas de la tienda necesitaban en minutos.

Los receptores no deberían tener que adivinar. El tipo de un mensaje debería ser obvio antes de que alguien lo abra.

## Contexto y fuerzas

- **Los receptores deben conocer el tipo para procesar un mensaje.** El análisis, la validación y la lógica de negocio dependen de él.
- **Inspeccionar el contenido para encontrar el tipo es frágil.** Las heurísticas se rompen cuando los formatos evolucionan, y esparcen la lógica de detección de tipos en cada receptor.
- **Los tipos distintos tienen niveles de servicio distintos.** Los informes de inventario pueden necesitar baja latencia; las listas de precios pueden ser grandes y pueden esperar. Compartir un canal implica compartir un atraso.
- **Los tipos distintos tienen audiencias distintas.** A compras le importan los acuses de recibo; a comercialización le importan los precios. Mezclarlos obliga a cada consumidor a leer y saltarse los datos del otro.
- **Los canales no son gratis.** Cada uno es configuración, supervisión, permisos y nombres que mantener. Cientos de canales pequeños se vuelven una carga por sí mismos.
- **Los tipos evolucionan.** Un cambio de esquema no debe romper a los receptores que todavía no se han actualizado.

## Solución

Crea un canal por tipo de mensaje y haz que los emisores publiquen cada mensaje en el canal de su tipo. Los receptores se suscriben a los canales de los tipos que gestionan (cada canal es una [cola de mensajes](https://en.wikipedia.org/wiki/Message_queue) o un tópico en el broker) y pueden suponer que todo lo que llega por un canal tiene ese tipo. El nombre del canal se vuelve parte del contrato, junto con el esquema del propio mensaje.

Los participantes son:

- **Emisor**: conoce el tipo de cada mensaje que produce y elige el canal correspondiente.
- **Canales por tipo de datos**: un [Canal de mensajes](../canal-de-mensajes/) por tipo. Cada uno puede ser un [Canal punto a punto](../canal-punto-a-punto/) o un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/), según la semántica de entrega que necesite el tipo.
- **Receptores**: se suscriben por tipo y procesan los mensajes sin detección de tipo. Aun así validan, porque una convención de canal no es una garantía.
- **Canal de mensajes inválidos**: a donde un receptor envía un mensaje que no coincide con el tipo de su canal, para que el error sea visible. Consulta [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/).

Si un emisor no puede separar los tipos (por ejemplo, una pasarela de proveedores que lo recibe todo en un solo extremo), pon un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) en el borde para clasificar los mensajes en canales por tipo de datos una sola vez, para que el resto del sistema nunca vea un flujo mezclado.

El canal por tipo de datos tiene una alternativa común: conservar un solo canal y etiquetar cada mensaje con su tipo en un encabezado, el patrón [Indicador de formato](../indicador-de-formato/), y hacer que los receptores despachen según la etiqueta o filtren con un [Consumidor selectivo](../consumidor-selectivo/). Eso funciona bien cuando los tipos están muy relacionados y comparten una audiencia. Una etiqueta en un encabezado sigue siendo mucho mejor que adivinar a partir del contenido.

En los lenguajes tipados puedes llevar la idea al código: un manejador de canal parametrizado por su tipo de mensaje hace que publicar el tipo equivocado en un canal sea un error en tiempo de compilación. Eso es la [seguridad de tipos](https://en.wikipedia.org/wiki/Type_safety) extendida a través de la frontera del proceso, impuesta por el compilador del lado del emisor y por la validación del lado del receptor.

## Estructura

```mermaid
flowchart LR
    G[Supplier gateway] --> R{Content-Based Router}
    R -->|PurchaseOrderAck| C1[(supplier.po-ack.v1)]
    R -->|PriceListUpdate| C2[(supplier.price-list.v2)]
    R -->|StockReport| C3[(supplier.stock-report.v1)]
    C1 --> P[Purchasing service]
    C2 --> M[Merchandising service]
    C3 --> S[Storefront availability]
    C3 --> P
    P -.->|wrong type| X[(supplier.invalid)]
```

La pasarela de proveedores todavía recibe un flujo mezclado del mundo exterior, pero un enrutador en el borde lo clasifica una vez, por tipo de documento explícito. De ahí en adelante, cada tipo viaja por su propio canal con su propia versión en el nombre. Compras lee los acuses de recibo y los informes de inventario, comercialización lee las listas de precios y la tienda lee los informes de inventario. Una ráfaga de listas de precios grandes ya no retrasa los informes de inventario, porque ya no comparten un atraso. Un mensaje que no cumple con el esquema de su canal va al canal de mensajes inválidos.

## Ejemplo

Empieza declarando cada canal junto con su tipo y una verificación en tiempo de ejecución. El parámetro genérico liga el nombre del canal con su tipo de carga.

```typescript
interface ChannelDefinition<T> {
  readonly name: string;
  readonly is: (value: unknown) => value is T;
}

function defineChannel<T>(name: string, is: (value: unknown) => value is T): ChannelDefinition<T> {
  return { name, is };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

interface PurchaseOrderAck { poNumber: string; supplierId: string; accepted: boolean; promisedDate: string }
interface PriceListUpdate { supplierId: string; effectiveFrom: string; prices: { sku: string; unitCostCents: number }[] }
interface StockReport { supplierId: string; asOf: string; levels: { sku: string; available: number }[] }

export const SupplierChannels = {
  poAck: defineChannel<PurchaseOrderAck>("supplier.po-ack.v1", (v): v is PurchaseOrderAck =>
    isRecord(v) && typeof v.poNumber === "string" && typeof v.accepted === "boolean"),
  priceList: defineChannel<PriceListUpdate>("supplier.price-list.v2", (v): v is PriceListUpdate =>
    isRecord(v) && typeof v.effectiveFrom === "string" && Array.isArray(v.prices)),
  stockReport: defineChannel<StockReport>("supplier.stock-report.v1", (v): v is StockReport =>
    isRecord(v) && typeof v.asOf === "string" && Array.isArray(v.levels)),
} as const;
```

Una fachada de mensajería tipada envuelve al cliente del broker sin tipos. Su método `publish` solo acepta una carga que coincida con el tipo del canal, y su método `subscribe` valida cada mensaje entrante contra el guard del canal antes de que el manejador lo vea.

```typescript
interface RawBroker {
  publish(channel: string, body: string, headers: Record<string, string>): Promise<void>;
  subscribe(channel: string, handler: (body: string, headers: Record<string, string>) => Promise<void>): Promise<void>;
}

export class TypedMessaging {
  constructor(private readonly broker: RawBroker, private readonly invalidChannel = "supplier.invalid") {}

  publish<T>(channel: ChannelDefinition<T>, payload: T, correlationId: string): Promise<void> {
    return this.broker.publish(channel.name, JSON.stringify(payload), {
      "content-type": "application/json",
      "correlation-id": correlationId,
    });
  }

  subscribe<T>(channel: ChannelDefinition<T>, handler: (payload: T) => Promise<void>): Promise<void> {
    return this.broker.subscribe(channel.name, async (body, headers) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(body);
      } catch {
        parsed = undefined;
      }
      if (!channel.is(parsed)) {
        await this.broker.publish(this.invalidChannel, body, { ...headers, "x-expected-channel": channel.name });
        return;
      }
      await handler(parsed);
    });
  }
}
```

El uso se lee de forma natural, y el compilador protege el lado del emisor:

```typescript
declare const broker: RawBroker;
declare const storefront: { updateAvailability(sku: string, available: number): Promise<void> };
const messaging = new TypedMessaging(broker);

await messaging.subscribe(SupplierChannels.stockReport, async (report) => {
  // report is a StockReport here; no type sniffing.
  for (const { sku, available } of report.levels) {
    await storefront.updateAvailability(sku, available);
  }
});

await messaging.publish(
  SupplierChannels.stockReport,
  { supplierId: "acme-tools", asOf: "2026-05-04T06:00:00Z", levels: [{ sku: "DRILL-18V", available: 140 }] },
  "batch-2026-05-04",
);

// Compile-time error: a PriceListUpdate is not a StockReport.
// await messaging.publish(SupplierChannels.stockReport, { supplierId: "acme-tools", effectiveFrom: "2026-06-01", prices: [] }, "x");
```

Los guards escritos a mano mantienen el ejemplo libre de dependencias. En un sistema real, genera tanto los tipos de TypeScript como los validadores a partir de un solo esquema (JSON Schema, Avro o Protocol Buffers) para que no puedan desviarse entre sí. El capítulo del manual de TypeScript sobre el estrechamiento explica las firmas de predicados de tipo que se usan arriba.

## Cuándo usarlo

- Varios tipos de mensaje fluyen entre los mismos sistemas, y de lo contrario los receptores inspeccionarían el contenido para distinguirlos.
- Los tipos tienen consumidores distintos, así que mezclarlos obliga a los consumidores a leer y descartar los mensajes de los demás.
- Los tipos necesitan niveles de servicio, retención, permisos de seguridad o escalado distintos.
- Quieres que el catálogo de canales sirva también como documentación: cada nombre de canal te dice qué fluye por él.
- Estás diseñando una integración nueva y puedes elegir la disposición de los canales desde el principio.

## Cuándo no usarlo

- Los tipos son numerosos, están muy relacionados y se consumen juntos, como docenas de tipos de evento de un agregado que cada consumidor quiere en orden. Un solo canal con un [Indicador de formato](../indicador-de-formato/) conserva el orden entre tipos y evita la proliferación de canales.
- Importa el orden por entidad entre tipos, por ejemplo, «pedido creado» debe procesarse antes de «pedido cancelado». Separarlos en canales distintos pierde su orden relativo.
- El broker cobra o pone límites por canal y necesitarías miles. Agrupa por familia de tipos en su lugar.
- El emisor no puede conocer el tipo. Entonces enruta en el borde con un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) en lugar de pasarle el problema a cada receptor.
- La única diferencia entre los «tipos» es un número de versión del mismo concepto y los consumidores pueden gestionar ambos. Un [Lector tolerante](../lector-tolerante/) puede evitar por completo un canal nuevo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los receptores conocen el tipo por el canal; no hay que olfatear el contenido | Más canales que crear, asegurar, supervisar y nombrar |
| Cada tipo tiene su propio atraso, escalado y permisos | Se pierde el orden entre tipos distintos |
| Los nombres de los canales documentan la integración | Los emisores deben saber a qué canal pertenece cada tipo |
| Habilita verificaciones en tiempo de compilación en el código cliente tipado | Un tipo nuevo requiere un canal nuevo, lo que puede necesitar cambios de infraestructura |
| Los mensajes malos son fáciles de detectar como «tipo equivocado para este canal» | Los canales de grano fino pueden proliferar en cientos de tópicos casi vacíos |

La tensión central está entre la claridad y la proliferación. Un canal por tipo hace simple cada canal y directo cada receptor, y pone el sistema de tipos por fuera del mensaje, donde todos pueden verlo. Llevado demasiado lejos, produce un bosque de canales sin dueño claro, y separa mensajes cuyo orden relativo importa. Traza la línea donde difieren las audiencias y los niveles de servicio: dale a un tipo su propio canal cuando tenga consumidores o necesidades distintas, y usa un [Indicador de formato](../indicador-de-formato/) dentro de un canal cuando los tipos viajen juntos.

## Notas de implementación

- **Pon la versión en el nombre del canal o en el mensaje.** `price-list.v2` hace explícitos los cambios incompatibles; ejecuta los canales antiguo y nuevo en paralelo durante la migración. Los cambios aditivos pueden quedarse en el mismo canal.
- **Valida de todos modos al recibir.** Un canal por tipo de datos es una convención, no una imposición. Valida contra el esquema y envía lo que no coincida a un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/).
- **Usa un registro de esquemas donde esté disponible.** Herramientas como Confluent Schema Registry ligan un esquema a un tópico y rechazan las publicaciones incompatibles en el origen.
- **Elige la semántica por tipo.** Los comandos en su canal por tipo de datos normalmente son punto a punto; los eventos normalmente son de publicación-suscripción. El tipo decide la clase de canal.
- **Nombra de forma consistente.** Una convención como `<domain>.<type>.v<major>` mantiene los canales fáciles de descubrir y los permisos fáciles de expresar con comodines.
- **Combínalo con cuidado con un modelo canónico.** Un [Modelo de datos canónico](../modelo-de-datos-canónico/) define los tipos compartidos; los canales por tipo de datos le dan un hogar a cada uno de esos tipos.

## Usos conocidos

- Los despliegues de Apache Kafka comúnmente usan un tópico por tipo de evento o de registro, y la nomenclatura de subjects por defecto de Confluent Schema Registry liga cada tópico con un esquema.
- Los tópicos de Amazon SNS y de Azure Service Bus normalmente se crean por tipo de evento, con suscripciones por consumidor.
- Spring Integration te permite declarar los tipos de datos que acepta un canal, así que enviar una carga incompatible falla (o se convierte) en el canal.
- Los documentos de AsyncAPI describen los canales junto con los esquemas de mensaje que llevan, la forma documental de este patrón.

## Patrones relacionados

- [Canal de mensajes](../canal-de-mensajes/): el concepto general; un canal por tipo de datos es un canal con un contrato de un solo tipo.
- [Indicador de formato](../indicador-de-formato/): la alternativa de etiquetar cada mensaje con su tipo en un canal compartido.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): clasifica un flujo mezclado en canales por tipo de datos en el borde.
- [Consumidor selectivo](../consumidor-selectivo/): permite que un receptor tome solo algunos mensajes de un canal mezclado, la otra alternativa.
- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): a donde van los mensajes que no encajan con el tipo de su canal.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): define los tipos compartidos que llevan los canales por tipo de datos.
- [Canal punto a punto](../canal-punto-a-punto/) y [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): la semántica de entrega que elige cada canal por tipo de datos.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Capítulo 4, «Messaging Channels».
- Gregor Hohpe y Bobby Woolf, «Datatype Channel», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DatatypeChannel.html>
- Documentación de referencia de Spring Integration, «Message Channels». <https://docs.spring.io/spring-integration/reference/channel.html>
- Documentación de Confluent, «Schema Registry». <https://docs.confluent.io/platform/current/schema-registry/index.html>
- Documentación de AsyncAPI. <https://www.asyncapi.com/docs>
- Manual de TypeScript, «Narrowing». <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- JSON Schema. <https://json-schema.org/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. El capítulo 4, «Encoding and Evolution», cubre los esquemas y la compatibilidad.
- Wikipedia, «Type safety». <https://en.wikipedia.org/wiki/Type_safety>
