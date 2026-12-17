---
title: Filtro de contenido
slug: filtro-de-contenido
category: enterprise-integration
kind: pattern
summary: Quita de cada mensaje los datos que un receptor no necesita y simplifica su estructura, para que el receptor obtenga solo lo que debería ver.
aliases:
  - Filtro de campos
  - Proyección de mensajes
  - Content Filter
  - Field filter
  - Message projection
tags:
  - messaging
  - transformation
  - integration
  - privacy
related:
  - enriquecedor-de-contenido
  - filtro-de-mensajes
  - comprobante-de-reclamo
  - traductor-de-mensajes
  - consumidor-selectivo
  - modelo-de-datos-canónico
  - capa-anticorrupción
  - normalizador
---
# Filtro de contenido

## Resumen

Un filtro de contenido toma un mensaje y deja pasar uno más pequeño: descarta los campos que un receptor no necesita y a menudo aplana estructuras profundas o repetitivas en una forma simple. Cada mensaje sigue pasando; solo que cada uno lleva menos. Es el inverso de un enriquecedor de contenido, y no debe confundirse con un filtro de mensajes, que descarta mensajes completos.

## También conocido como

Filtro de campos (field filter), proyección de mensajes (message projection). En términos de bases de datos, la operación es una [proyección](https://en.wikipedia.org/wiki/Projection_(relational_algebra)): conservar algunas columnas y descartar el resto.

## Intención

Simplificar el tratamiento de un mensaje grande o complejo cuando a un receptor solo le interesan unos cuantos datos, e impedir que lleguen al receptor los datos que no debe ver.

## Problema

Una empresa de cajas por suscripción publica un evento `OrderCompleted` desde su sistema de pedidos. El evento está construido para consumidores internos y se nota: nombre del cliente, correo, teléfono, direcciones completas de envío y de facturación, los últimos cuatro dígitos y el mes de vencimiento de la tarjeta, mensajes de regalo, un árbol anidado de líneas con paquetes dentro de paquetes, cifras internas de margen y la puntuación de fraude.

Aparecen dos consumidores nuevos. Un proveedor de analítica de marketing quiere medir qué paquetes se venden en qué regiones. Un socio de contabilidad de carbono quiere los pesos de los artículos y las regiones de destino para estimar las emisiones de los envíos. Ninguno necesita, y ninguno debería recibir, nombres, correos, datos de tarjetas, mensajes de regalo ni márgenes. Ambos tienen problemas con el árbol anidado de paquetes.

Enviarles el evento completo filtraría [datos personales](https://en.wikipedia.org/wiki/Personal_data) y secretos comerciales a terceros, ampliaría el alcance de cada auditoría de privacidad y obligaría a dos equipos externos a analizar una estructura que seguirá cambiando a medida que el equipo interno agregue campos. Pedirle al sistema de pedidos que publique un evento a la medida por consumidor lo acopla a las necesidades de cada socio. Algo en medio tiene que recortar cada mensaje a lo que cada receptor debería obtener.

## Contexto y fuerzas

- **Los productores publican mensajes ricos.** Los eventos internos y las exportaciones de aplicaciones empaquetadas llevan todo, porque muchos consumidores necesitan subconjuntos distintos.
- **Los receptores necesitan poco.** La mayoría de los consumidores usan un puñado de campos, y cada campo extra es un campo del que podrían empezar a depender.
- **Algunos datos no deben cruzar una frontera.** La ley de privacidad, los contratos y la política de seguridad limitan lo que cada receptor puede guardar. La [minimización de datos](https://en.wikipedia.org/wiki/Data_minimization) es un principio legal en algunas jurisdicciones, no solo buen gusto.
- **La estructura importa tanto como el tamaño.** Las aplicaciones empaquetadas a menudo exportan jerarquías profundas y repetitivas modeladas según sus tablas internas, y los receptores quieren un registro plano.
- **Los esquemas de los productores evolucionan.** Si un receptor ve cada campo, cada cambio interno se vuelve un cambio externo.
- **Cada filtro es un mapeo más que mantener.** Los mapeos se pudren cuando nadie es su dueño.

## Solución

Pon un filtro de contenido en el camino hacia cada receptor que necesite una vista reducida. El filtro lee cada mensaje y construye uno nuevo que contiene solo los campos seleccionados, posiblemente renombrados, con menor detalle o aplanados. No busca nada nuevo ni decide si el mensaje debería entregarse; solo reduce.

Los participantes son:

- **Mensaje de origen**: el mensaje completo y rico tal como lo publica el productor.
- **Filtro de contenido**: un transformador que selecciona, aplana y, en algunos casos, enmascara campos.
- **Mensaje filtrado**: el mensaje reducido, con su propio esquema, cuyo dueño es la frontera y no el productor.
- **Receptor**: ve solo el mensaje filtrado.

Es fácil confundir este patrón con tres vecinos:

- Un [Filtro de mensajes](../filtro-de-mensajes/) quita mensajes completos de un canal según una condición. Un filtro de contenido quita partes de cada mensaje. Uno responde «¿este mensaje debería pasar?», el otro «¿qué debería contener este mensaje?».
- Un [Consumidor selectivo](../consumidor-selectivo/) permite que un receptor elija qué mensajes tomar de un canal. Como el filtro de mensajes, trabaja con mensajes completos.
- Un [Enriquecedor de contenido](../enriquecedor-de-contenido/) agrega datos; un filtro de contenido los quita. A menudo trabajan en pareja, y el [Comprobante de reclamo](../comprobante-de-reclamo/) es exactamente esa pareja: filtra un elemento grande y lo guarda, y luego lo vuelve a meter enriqueciendo donde se necesita.

Un filtro de contenido es un [Traductor de mensajes](../traductor-de-mensajes/) particular. Cuando el mensaje reducido también renombra los conceptos al vocabulario del receptor, empieza a actuar como un lado de una [Capa anticorrupción](../capa-anticorrupción/).

## Estructura

```mermaid
flowchart LR
    Orders[Order system] -->|"OrderCompleted: customer, payment, addresses, nested lines, margins"| Topic[(orders.completed)]
    Topic --> F1[Analytics filter]
    Topic --> F2[Emissions filter]
    F1 -->|"orderRef, region, bundles, totals"| Vendor[Analytics vendor]
    F2 -->|"orderRef, destination region, weights"| Partner[Carbon partner]
```

El sistema de pedidos publica un evento rico. Cada camino externo tiene su propio filtro que produce un mensaje pequeño y plano para un receptor. Los receptores nunca ven el evento original, y cada filtro es el único lugar donde revisar lo que cruza esa frontera.

## Ejemplo

El evento completo es profundo y está lleno de datos sensibles. El mensaje filtrado para el proveedor de analítica es plano, pequeño y seguro de compartir.

```typescript
import { createHmac } from "node:crypto";

interface Address { line1: string; line2?: string; city: string; region: string; postalCode: string; country: string }

interface OrderLine {
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number;      // internal margin data
  weightGrams: number;
  children?: OrderLine[];     // bundles contain lines, which may contain bundles
}

interface OrderCompleted {
  orderId: string;
  completedAt: string;
  customer: { id: string; fullName: string; email: string; phone?: string };
  shippingAddress: Address;
  billingAddress: Address;
  payment: { method: "card" | "wallet"; last4?: string; expiryMonth?: string };
  giftMessage?: string;
  fraudScore: number;
  lines: OrderLine[];
  totals: { subtotalCents: number; discountCents: number; shippingCents: number; taxCents: number };
}

// What the analytics vendor receives: flat and free of direct identifiers.
interface AnalyticsOrder {
  schema: "analytics.order.v1";
  orderRef: string;            // keyed hash, stable per order, not reversible by the vendor
  customerRef: string;         // keyed hash, lets the vendor count repeat customers
  completedOn: string;         // date only
  country: string;
  region: string;
  postalPrefix: string;        // coarsened location
  items: { sku: string; quantity: number; bundleSku?: string }[];
  revenueCents: number;
}
```

El filtro es una lista de permitidos explícita. Nada que no se nombre aquí sale nunca, incluidos los campos que el equipo de pedidos agregue el próximo año:

```typescript
export class AnalyticsContentFilter {
  constructor(private readonly pseudonymKey: Buffer) {}

  filter(order: OrderCompleted): AnalyticsOrder {
    const { country, region, postalCode } = order.shippingAddress;
    return {
      schema: "analytics.order.v1",
      orderRef: this.pseudonym("order", order.orderId),
      customerRef: this.pseudonym("customer", order.customer.id),
      completedOn: order.completedAt.slice(0, 10),
      country,
      region,
      postalPrefix: postalCode.replace(/\s+/g, "").slice(0, 3),
      items: flattenLines(order.lines),
      revenueCents: order.totals.subtotalCents - order.totals.discountCents,
    };
  }

  private pseudonym(kind: string, id: string): string {
    return createHmac("sha256", this.pseudonymKey).update(`${kind}:${id}`).digest("base64url").slice(0, 22);
  }
}

// Flatten the bundle tree into one list; keep only which top-level bundle an item came from.
function flattenLines(lines: OrderLine[], bundleSku?: string): AnalyticsOrder["items"] {
  return lines.flatMap((line) =>
    line.children?.length
      ? flattenLines(line.children, bundleSku ?? line.sku)
      : [{ sku: line.sku, quantity: line.quantity, ...(bundleSku ? { bundleSku } : {}) }],
  );
}
```

Conectarlo en el camino de salida, más una prueba que vigila la frontera. La prueba serializa la salida filtrada y revisa que ningún valor sensible de la entrada sobreviva:

```typescript
interface Bus {
  consume<T>(topic: string, handler: (message: T) => Promise<void>): void;
  publish(topic: string, message: unknown): Promise<void>;
}

declare const bus: Bus;
declare const pseudonymKey: Buffer;
declare const sampleOrder: OrderCompleted;

const analyticsFilter = new AnalyticsContentFilter(pseudonymKey);

bus.consume<OrderCompleted>("orders.completed", async (order) => {
  await bus.publish("partners.analytics.orders", analyticsFilter.filter(order));
});

// Boundary test: nothing sensitive leaks, whatever the order contains.
const out = JSON.stringify(analyticsFilter.filter(sampleOrder));
const forbidden = [
  sampleOrder.orderId,
  sampleOrder.customer.id,
  sampleOrder.customer.fullName,
  sampleOrder.customer.email,
  sampleOrder.shippingAddress.line1,
  sampleOrder.payment.last4,
  sampleOrder.giftMessage,
].filter((v): v is string => Boolean(v));
for (const value of forbidden) {
  if (out.includes(value)) throw new Error(`content filter leaked a sensitive value: ${value}`);
}
```

Observa la decisión de diseño: el filtro construye un objeto nuevo campo por campo en lugar de borrar de una copia los campos que se sabe que son sensibles. Una lista de denegados falla abierta; el día que alguien agregue `customer.dateOfBirth`, se filtra. Una lista de permitidos falla cerrada.

## Cuándo usarlo

- Un receptor necesita un subconjunto pequeño de un mensaje grande, y quieres evitar que dependa del resto.
- Los mensajes cruzan una frontera de confianza, de privacidad u organizacional, y algunos campos no deben pasar.
- Una aplicación empaquetada exporta estructuras profundas y repetitivas y el receptor quiere un registro plano.
- El ancho de banda, el almacenamiento o el precio por mensaje del receptor hacen que el tamaño importe.
- Quieres que el esquema interno del productor evolucione sin romper a los consumidores externos.

## Cuándo no usarlo

- Quieres detener algunos mensajes por completo, no recortarlos. Eso es un [Filtro de mensajes](../filtro-de-mensajes/) o un [Consumidor selectivo](../consumidor-selectivo/).
- El receptor necesita datos que le faltan al mensaje. Filtrar no ayuda; necesitas un [Enriquecedor de contenido](../enriquecedor-de-contenido/).
- La parte grande es un solo adjunto o blob que un paso posterior necesita. Usa un [Comprobante de reclamo](../comprobante-de-reclamo/) para que los datos puedan recuperarse otra vez.
- El consumidor es un servicio interno del mismo equipo y usa la mayoría de los campos. Un filtro agrega un mapeo que mantener por poca ganancia.
- Los datos sensibles nunca debieron estar en el evento. Arregla el contrato del productor; un filtro posterior no quita los datos del tópico en el que se publicaron.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los receptores obtienen mensajes pequeños y simples que son más fáciles de procesar | Una transformación y un esquema más que mantener por receptor |
| Los datos sensibles se quedan fuera de los sistemas que no deberían guardarlos | Filtrar implica pérdida; los datos que se descartan aquí no pueden recuperarse más adelante |
| El productor puede cambiar campos internos sin romper a los receptores | Los filtros se desvían si nadie es su dueño cuando cambia el esquema de origen |
| Aplanar oculta la estructura de la aplicación empaquetada | La seudonimización y la reducción de detalle necesitan un diseño cuidadoso para proteger de verdad la privacidad |
| Reduce el ancho de banda, el almacenamiento y el coste en el receptor | El mensaje completo sigue existiendo antes en el camino y debe protegerse ahí |

La tensión central está entre el minimalismo y las necesidades futuras. Un filtro estricto mantiene desacoplados a los receptores y contenidos los datos sensibles, pero cada campo que descartas es un campo que un receptor podría querer después, y pedirlo implica un cambio en la frontera. Esa fricción normalmente es una ventaja: convierte cada ampliación de lo que cruza la frontera en una decisión deliberada y revisada. Empieza con el mensaje más pequeño que cubra la necesidad del receptor, y agrega campos cuando se pidan.

## Notas de implementación

- **Usa una lista de permitidos, no una de denegados.** Construye la salida a partir de campos con nombre. Así, los campos nuevos del origen se quedan dentro de forma predeterminada.
- **Dale al mensaje filtrado su propio esquema y su propia versión.** Es un contrato con el receptor, separado del esquema del productor.
- **Seudonimiza con un hash con clave.** Un hash simple de un correo o de un ID puede revertirse adivinando. Usa una clave secreta (HMAC) y rótala según tu política de retención. Recuerda que los datos seudonimizados a menudo siguen siendo datos personales ante la ley.
- **Reduce el detalle en lugar de descartar cuando sea útil.** Fechas en lugar de marcas de tiempo, prefijos postales en lugar de códigos completos, rangos de edad en lugar de fechas de nacimiento.
- **Filtra tan cerca del origen como sea posible.** Los datos que nunca llegan a un tópico compartido no pueden filtrarse desde ahí. Cuando el productor es tuyo, publicar un evento separado y mínimo puede ser mejor que filtrar después.
- **Prueba la frontera.** Una prueba de fugas como la de arriba, ejecutada con datos de prueba realistas, es un seguro barato.
- **Usa herramientas declarativas para los casos simples.** Muchas plataformas pueden descartar o renombrar campos por configuración; reserva el código para aplanar y enmascarar.

## Usos conocidos

- El EIP Content Filter de Apache Camel, que normalmente se implementa con XPath, JSONPath o un procesador que construye un mensaje reducido.
- Las transformaciones de mensaje individual de Kafka Connect como ReplaceField, que incluyen, excluyen o renombran campos a medida que los registros fluyen entre Kafka y sistemas externos.
- Los transformadores de entrada de Amazon EventBridge, que seleccionan campos de un evento con rutas JSON y construyen una entrada más pequeña para un destino.
- GraphQL, donde cada consulta de un cliente selecciona exactamente los campos que quiere de un esquema más rico.
- Los pipelines de logging que ocultan o descartan los campos sensibles antes de enviar los registros a un servicio de logs de terceros.

## Patrones relacionados

- [Enriquecedor de contenido](../enriquecedor-de-contenido/): la operación inversa, que agrega los datos que el receptor necesita.
- [Filtro de mensajes](../filtro-de-mensajes/): descarta mensajes completos según una condición; un filtro de contenido recorta cada mensaje.
- [Comprobante de reclamo](../comprobante-de-reclamo/): filtra un elemento grande, lo guarda y lo vuelve a meter después enriqueciendo.
- [Traductor de mensajes](../traductor-de-mensajes/): el patrón general de transformación; un filtro de contenido es un traductor que reduce.
- [Consumidor selectivo](../consumidor-selectivo/): permite que un consumidor elija qué mensajes recibe, en lugar de qué campos.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): un modelo compartido desde el que los filtros a menudo proyectan.
- [Capa anticorrupción](../capa-anticorrupción/): una frontera que traduce y reduce otro modelo al tuyo.
- [Normalizador](../normalizador/): convierte muchos formatos en uno; los filtros a menudo van después de él.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. La entrada original del catálogo para Content Filter. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Content Filter», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentFilter.html>
- Documentación de Apache Camel, «Content Filter». <https://camel.apache.org/components/latest/eips/content-filter-eip.html>
- Amazon Web Services, «Amazon EventBridge input transformation», Amazon EventBridge User Guide. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-transform-target-input.html>
- GraphQL Foundation, «Queries», documentación de GraphQL. <https://graphql.org/learn/queries/>
- Microsoft, «Claim-Check pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Wikipedia, «Data minimization». <https://en.wikipedia.org/wiki/Data_minimization>
- Wikipedia, «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
