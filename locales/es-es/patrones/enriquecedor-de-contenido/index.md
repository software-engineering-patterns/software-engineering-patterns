---
title: Enriquecedor de contenido
slug: enriquecedor-de-contenido
category: enterprise-integration
kind: pattern
summary: Agrega los datos que un receptor necesita pero que el emisor no tiene, buscándolos, calculándolos o tomándolos del entorno mientras el mensaje está en tránsito.
aliases:
  - Enriquecedor
  - Enriquecedor de datos
  - Content Enricher
  - Enricher
  - Data enricher
tags:
  - messaging
  - transformation
  - integration
  - data
related:
  - filtro-de-contenido
  - comprobante-de-reclamo
  - traductor-de-mensajes
  - transferencia-de-estado-transportada-por-eventos
  - normalizador
  - dispersión-recolección
  - envoltura-de-sobre
  - caché-lateral
---
# Enriquecedor de contenido

## Resumen

Un enriquecedor de contenido se ubica en el camino de un mensaje y completa los datos que el receptor requiere pero que el emisor nunca tuvo. Lee claves del mensaje entrante, obtiene o calcula los campos faltantes (de una base de datos, otro servicio, un cálculo o el entorno de ejecución) y reenvía un mensaje más completo. El emisor sigue siendo simple y el receptor obtiene lo que necesita.

## También conocido como

Enriquecedor (enricher), enriquecedor de datos (data enricher; la página del patrón en el sitio web de EIP se llama DataEnricher).

## Intención

Permitir que un emisor se comunique con un receptor que necesita más información de la que tiene el emisor, sin que ninguno de los dos tenga que conocer los datos del otro ni los sistemas que son dueños de ellos.

## Problema

Un minorista de muebles en línea publica un evento `OrderPlaced` desde su tienda. El evento es esbelto, como deberían serlo los eventos: un ID de pedido, un ID de cliente y líneas de SKU y cantidad. El sistema de reserva de paqueterías, un producto empaquetado que se comunica con tres empresas de fletes, necesita algo muy distinto para reservar una entrega: el nombre, el teléfono y la dirección de entrega completa de quien recibe; el peso total y la dimensión del paquete más grande; si algún artículo necesita entrega con dos personas; y el nivel de servicio al que tiene derecho el cliente.

Nada de eso está en el evento. La tienda podría incluirlo, pero entonces la tienda tendría que cargar perfiles de clientes y dimensiones de productos en cada pago, y ganaría una dependencia de las necesidades de un sistema que no debería conocer. El siguiente consumidor querrá datos distintos otra vez, y el evento crecerá hasta ser una copia de media base de datos. El sistema de paqueterías podría buscar los datos por su cuenta, pero es un producto empaquetado sin forma de llamar al servicio de clientes.

Necesitas a alguien en medio que sepa dónde viven los datos faltantes y los agregue.

## Contexto y fuerzas

- **Los emisores saben de lo que son dueños.** La tienda es dueña del pedido; los perfiles de clientes y las dimensiones de productos pertenecen a otros sistemas.
- **Los receptores tienen exigencias fijas.** Las aplicaciones empaquetadas y las APIs de socios requieren campos específicos y no van a perseguir referencias.
- **Los mensajes esbeltos envejecen bien.** Los eventos pequeños con identificadores son más fáciles de evolucionar que los gordos construidos para un consumidor.
- **Las búsquedas cuestan algo.** Cada enriquecimiento es una llamada remota que agrega latencia y puede fallar.
- **Los datos cambian.** La dirección al momento del enriquecimiento puede diferir de la dirección al momento del pedido; tienes que decidir cuál es la correcta.
- **Algunos datos faltantes no son una búsqueda.** Los totales pueden calcularse; las marcas de tiempo y los nombres de entorno vienen del entorno de ejecución.

## Solución

Pon un enriquecedor entre el emisor y el receptor. Para cada mensaje, el enriquecedor extrae las claves que necesita, obtiene los datos extra, los fusiona en el mensaje y envía el mensaje enriquecido. Según de dónde vengan los datos, el libro de EIP distingue tres fuentes:

- **Cálculo**: deriva los datos de lo que ya está en el mensaje, como un peso total o un código de estado a partir de un código postal.
- **Entorno**: los toma del entorno de ejecución, como una marca de tiempo o el nombre del centro de datos.
- **Otro sistema**: los busca en una base de datos o un servicio, que es el caso más común y más interesante.

Los participantes son:

- **Mensaje entrante**: lleva las claves (ID de cliente, SKUs) pero no los datos.
- **Enriquecedor**: sabe qué recursos consultar y cómo fusionar sus respuestas.
- **Recursos**: los sistemas de registro que son dueños de los datos faltantes.
- **Mensaje enriquecido**: los datos originales más las adiciones, en la forma que espera el receptor.

Un enriquecedor de contenido es un [Traductor de mensajes](../traductor-de-mensajes/) especializado que necesita datos externos. Su inverso es el [Filtro de contenido](../filtro-de-contenido/), que quita los datos que un receptor no necesita; los dos aparecen juntos a menudo, adelgazando un mensaje gordo para un receptor y enriqueciendo uno esbelto para otro. El [Comprobante de reclamo](../comprobante-de-reclamo/) es una combinación particular de ambos: quita una carga grande y la guarda, y después enriquece el mensaje recuperándola. Y la [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/) es la decisión de diseño opuesta, donde el emisor incluye los datos de entrada para que nadie necesite enriquecer.

## Estructura

```mermaid
flowchart LR
    Store[Storefront] -->|"OrderPlaced: orderId, customerId, lines"| Enricher[Delivery enricher]
    Enricher -->|customerId| Customers[(Customer service)]
    Enricher -->|SKUs| Catalog[(Product catalog)]
    Enricher -->|"DeliveryRequest: recipient, address, weight, service level"| Carrier[Carrier booking system]
```

La tienda envía el evento esbelto. El enriquecedor llama al servicio de clientes con el ID del cliente y al catálogo de productos con los SKUs, calcula los totales, estampa la solicitud y envía una solicitud de entrega completa al sistema de reserva de paqueterías. Ni la tienda ni el sistema de paqueterías saben que existen los otros servicios.

## Ejemplo

El enriquecedor de abajo muestra las tres fuentes: una búsqueda remota (cliente y productos), un cálculo (peso, dimensiones, bandera de dos personas) y el entorno (una marca de tiempo y el almacén que hará el envío). Los datos de productos cambian rara vez, así que se guardan en caché; los datos de clientes se obtienen frescos.

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  placedAt: string;
  lines: { sku: string; quantity: number }[];
}

interface Customer {
  id: string;
  fullName: string;
  phone: string;
  tier: "standard" | "plus";
  deliveryAddress: { line1: string; line2?: string; city: string; region: string; postalCode: string; country: string };
}

interface Product { sku: string; weightKg: number; longestSideCm: number; twoPersonDelivery: boolean }

interface DeliveryRequest {
  orderId: string;
  recipient: { name: string; phone: string };
  address: Customer["deliveryAddress"];
  totalWeightKg: number;
  longestSideCm: number;
  twoPersonDelivery: boolean;
  serviceLevel: "standard" | "white-glove";
  shipFrom: string;
  enrichedAt: string;
}

interface CustomerDirectory { get(id: string, signal: AbortSignal): Promise<Customer | undefined> }
interface ProductCatalog { getMany(skus: string[], signal: AbortSignal): Promise<Product[]> }

class EnrichmentFailedError extends Error {
  constructor(public readonly orderId: string, public readonly missing: string[]) {
    super(`cannot enrich order ${orderId}: missing ${missing.join(", ")}`);
    this.name = "EnrichmentFailedError";
  }
}
```

La caché es deliberadamente pequeña: un mapa con tiempo de vida delante del catálogo. En producción, esto podría ser una [caché](https://en.wikipedia.org/wiki/Cache_(computing)) compartida que siga el patrón [Caché lateral](../caché-lateral/).

```typescript
class CachedCatalog implements ProductCatalog {
  private readonly entries = new Map<string, { product: Product; expiresAt: number }>();

  constructor(private readonly inner: ProductCatalog, private readonly ttlMs: number) {}

  async getMany(skus: string[], signal: AbortSignal): Promise<Product[]> {
    const now = Date.now();
    const hits = skus.flatMap((sku) => {
      const entry = this.entries.get(sku);
      return entry && entry.expiresAt > now ? [entry.product] : [];
    });
    const misses = skus.filter((sku) => !hits.some((p) => p.sku === sku));
    const fetched = misses.length ? await this.inner.getMany(misses, signal) : [];
    for (const product of fetched) this.entries.set(product.sku, { product, expiresAt: now + this.ttlMs });
    return [...hits, ...fetched];
  }
}

class DeliveryEnricher {
  constructor(
    private readonly customers: CustomerDirectory,
    private readonly catalog: ProductCatalog,
    private readonly shipFrom: string,          // environment: which warehouse this instance serves
    private readonly now: () => Date = () => new Date(),
  ) {}

  async enrich(order: OrderPlaced): Promise<DeliveryRequest> {
    const signal = AbortSignal.timeout(2_000);
    const skus = [...new Set(order.lines.map((l) => l.sku))];

    // Lookups are independent, so run them in parallel.
    const [customer, products] = await Promise.all([
      this.customers.get(order.customerId, signal),
      this.catalog.getMany(skus, signal),
    ]);

    const bySku = new Map(products.map((p) => [p.sku, p]));
    const missing = [
      ...(customer ? [] : [`customer ${order.customerId}`]),
      ...skus.filter((sku) => !bySku.has(sku)).map((sku) => `product ${sku}`),
    ];
    if (!customer || missing.length > 0) throw new EnrichmentFailedError(order.orderId, missing);

    // Computation: totals from the order lines and product data.
    const items = order.lines.map((l) => ({ product: bySku.get(l.sku)!, quantity: l.quantity }));
    const totalWeightKg = items.reduce((sum, i) => sum + i.product.weightKg * i.quantity, 0);
    const longestSideCm = Math.max(...items.map((i) => i.product.longestSideCm));
    const twoPersonDelivery = items.some((i) => i.product.twoPersonDelivery);

    return {
      orderId: order.orderId,
      recipient: { name: customer.fullName, phone: customer.phone },
      address: customer.deliveryAddress,
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      longestSideCm,
      twoPersonDelivery,
      serviceLevel: customer.tier === "plus" || twoPersonDelivery ? "white-glove" : "standard",
      shipFrom: this.shipFrom,
      enrichedAt: this.now().toISOString(), // environment: when the data was gathered
    };
  }
}
```

Conectarlo a un flujo de mensajes: los fallos de enriquecimiento que no se van a arreglar solos (un SKU desconocido) van a un canal de mensajes inválidos, mientras que los tiempos de espera agotados se vuelven a lanzar para que el broker vuelva a entregar después.

```typescript
interface Bus {
  consume<T>(topic: string, handler: (message: T) => Promise<void>): void;
  publish(topic: string, message: unknown): Promise<void>;
}

declare const bus: Bus;
declare const customerDirectory: CustomerDirectory;
declare const productCatalog: ProductCatalog;

const enricher = new DeliveryEnricher(customerDirectory, new CachedCatalog(productCatalog, 10 * 60_000), "warehouse-reno");

bus.consume<OrderPlaced>("orders.placed", async (order) => {
  try {
    await bus.publish("carrier.delivery-requests", await enricher.enrich(order));
  } catch (error) {
    if (error instanceof EnrichmentFailedError) {
      await bus.publish("orders.enrichment-failed", { order, missing: error.missing });
      return;
    }
    throw error; // transient: let the broker redeliver
  }
});
```

## Cuándo usarlo

- Un receptor, a menudo una aplicación empaquetada o la API de un socio, requiere datos de los que el emisor no es dueño y que no debería tener que obtener.
- Quieres que los eventos sigan siendo esbeltos y enfocados en su dueño, y adaptarlos por consumidor en el borde.
- Los datos faltantes pueden calcularse o tomarse del entorno, como totales, códigos o marcas de tiempo.
- Varios receptores necesitan adiciones distintas al mismo mensaje; dale a cada uno su propio enriquecedor en su propio camino.
- Un [Comprobante de reclamo](../comprobante-de-reclamo/) guardó antes parte de un mensaje y un paso posterior la necesita de vuelta.

## Cuándo no usarlo

- El receptor puede buscar los datos por sí mismo, y es un servicio que tú controlas. Déjalo; el enriquecedor solo agrega un salto.
- Los datos deben reflejar el estado al momento del evento (el precio que vio el cliente, la dirección que confirmó). Inclúyelos en el evento, usando la [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/), porque una búsqueda posterior puede devolver datos más nuevos.
- El enriquecimiento requiere muchas búsquedas lentas para mensajes de alto volumen, y la latencia importa. Considera replicar los datos de referencia cerca del enriquecedor o empujarlos hacia el emisor.
- El enriquecedor empezaría a decidir resultados de negocio (aprobar, fijar precios). Eso pertenece a un servicio, no a un paso de integración.
- Te descubres enriqueciendo solo para quitar después la mayor parte en un paso posterior. Arregla mejor el contrato del receptor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los emisores siguen siendo simples y solo son dueños de sus datos | Agrega latencia y llamadas remotas a cada mensaje |
| Los receptores obtienen mensajes completos en la forma que necesitan | El enriquecedor depende de cada recurso que consulta, y cualquiera de ellos puede romperlo |
| Los eventos siguen siendo esbeltos y reutilizables entre consumidores | Los datos buscados pueden ser más nuevos que el evento al que se adjuntan |
| Un solo lugar sabe dónde viven los datos de referencia | Las cachés agregan problemas de obsolescencia y de memoria |
| El enriquecimiento puede variar por camino de receptor | Los fallos necesitan una gestión cuidadosa: reintentar, apartar o reenviar de forma parcial |

La tensión central está entre los mensajes esbeltos y la exactitud temporal. Enriquecer en el borde mantiene pequeños los eventos y mantiene a cada emisor ignorante de las necesidades posteriores, lo cual es una gran ganancia para la capacidad de evolución. Pero el enriquecedor busca las cosas después de que ocurrió el evento, así que puede adjuntar datos que no eran ciertos cuando ocurrió el evento. Para los datos de referencia que cambian rara vez (dimensiones de productos, códigos de región), ese riesgo es pequeño y enriquecer es la decisión correcta. Para los datos que definen el hecho de negocio (precios, direcciones confirmadas), el emisor debería incluirlos.

## Notas de implementación

- **Decide qué pasa cuando faltan datos.** Falla y aparta el mensaje, reenvíalo con una bandera o reintenta después. Toma la decisión por campo; un número de teléfono faltante puede ser tolerable, una dirección faltante no.
- **Distingue los fallos transitorios de las permanentes.** Los tiempos de espera agotados merecen un reintento; un SKU desconocido no va a aparecer por sí solo.
- **Acota cada búsqueda con un tiempo de espera.** Un recurso lento no debería tener secuestrado el canal de mensajes. Consulta [Tiempo de espera](../tiempo-de-espera/).
- **Guarda en caché los datos de referencia, no los transaccionales.** Los atributos de productos funcionan bien en caché; los saldos y los niveles de inventario no.
- **Agrupa las búsquedas.** Obtén todos los SKUs en una sola llamada en lugar de una por línea.
- **Registra la procedencia.** Una marca de tiempo `enrichedAt`, y las versiones de los datos usados, hacen mucho más fáciles las investigaciones posteriores.
- **Prueba con falsos.** El enriquecedor recibe sus recursos como interfaces, así que las pruebas pueden cubrir clientes faltantes, SKUs desconocidos y tiempos de espera agotados sin red.

## Usos conocidos

- Apache Camel ofrece los procesadores `enrich` y `pollEnrich`, que llaman a otro extremo y fusionan el resultado con una estrategia de agregación.
- Spring Integration ofrece enriquecedores de encabezados y de cargas.
- Amazon EventBridge Pipes incluye un paso de enriquecimiento opcional que llama a una función Lambda, un flujo de trabajo de Step Functions, un destino de API o API Gateway antes de la entrega.
- Los pipelines de logs y telemetría (filtros de Logstash como GeoIP, o procesadores de OpenTelemetry Collector) agregan campos de host, región y ubicación a los registros en tránsito.
- Los servicios de [geocodificación](https://en.wikipedia.org/wiki/Geocoding) son un paso de enriquecimiento común, que agrega coordenadas a los registros de direcciones antes del enrutamiento o la analítica.

## Patrones relacionados

- [Filtro de contenido](../filtro-de-contenido/): la operación inversa, que quita los datos que un receptor no necesita.
- [Comprobante de reclamo](../comprobante-de-reclamo/): guarda datos fuera del mensaje y los vuelve a meter después enriqueciendo.
- [Traductor de mensajes](../traductor-de-mensajes/): el patrón general de transformación; un enriquecedor es un traductor con datos externos.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): la alternativa de poner los datos en el evento desde el origen.
- [Normalizador](../normalizador/): convierte formatos, a menudo antes del enriquecimiento para que el enriquecedor vea una sola forma.
- [Dispersión-recolección](../dispersión-recolección/): reparte hacia varios recursos y fusiona las respuestas, una técnica que un enriquecedor puede usar internamente.
- [Envoltura de sobre](../envoltura-de-sobre/): agrega metadatos de infraestructura alrededor de la carga en lugar de datos de negocio dentro de ella.
- [Caché lateral](../caché-lateral/): la forma habitual de mantener rápidas las búsquedas de enriquecimiento.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. La entrada original del catálogo para Content Enricher. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Content Enricher», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DataEnricher.html>
- Documentación de Apache Camel, «Content Enricher». <https://camel.apache.org/components/latest/eips/content-enricher.html>
- Documentación de Apache Camel, «Enrich». <https://camel.apache.org/components/latest/eips/enrich-eip.html>
- Referencia de Spring Integration, «Content Enricher». <https://docs.spring.io/spring-integration/reference/content-enrichment.html>
- Martin Fowler, «What do you mean by 'Event-Driven'?», martinfowler.com, 2017. Contrasta la notificación de eventos con la transferencia de estado transportada por eventos. <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft, «Claim-Check pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Wikipedia, «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
