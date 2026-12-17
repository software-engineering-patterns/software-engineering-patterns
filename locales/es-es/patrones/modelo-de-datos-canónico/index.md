---
title: Modelo de datos canónico
slug: modelo-de-datos-canónico
category: enterprise-integration
kind: pattern
summary: Define un formato de datos independiente de cualquier aplicación para los mensajes que intercambian los sistemas, para que cada sistema traduzca solo hacia y desde ese formato en lugar de hacia el formato de cada uno de los demás sistemas.
aliases:
  - Modelo canónico
  - Modelo de datos común
  - Modelo de datos empresarial
  - Canonical Data Model
  - Canonical Model
  - Common Data Model
  - Enterprise Data Model
tags:
  - messaging
  - message-transformation
  - data-modeling
  - integration
related:
  - normalizador
  - traductor-de-mensajes
  - contexto-delimitado
  - lenguaje-publicado
  - capa-anticorrupción
  - lector-tolerante
  - contratos-dirigidos-por-el-consumidor
  - bus-de-mensajes
---
# Modelo de datos canónico

## Resumen

Un modelo de datos canónico es un formato compartido, independiente de cualquier aplicación, para los datos que intercambian los sistemas. Cada aplicación traduce entre su propio modelo interno y el canónico, y nunca directamente al formato de otra aplicación. Con N aplicaciones necesitas alrededor de 2N traductores en lugar de hasta N × (N − 1), y agregar una aplicación implica escribir traductores para un formato, no para el de cada uno de los demás.

## También conocido como

Modelo canónico (canonical model), modelo de datos común (common data model), modelo de datos empresarial (enterprise data model, cuando su alcance es toda una organización), modelo de información común (common information model).

## Intención

Minimizar las dependencias entre aplicaciones integradas que usan formatos de datos distintos, introduciendo un formato intermedio en el que todas están de acuerdo y del que ninguna es dueña.

## Problema

Un minorista mediano opera una tienda en línea, un sistema de punto de venta en sus tiendas, un sistema de gestión de almacenes, un sistema de [planificación de recursos empresariales](https://en.wikipedia.org/wiki/Enterprise_resource_planning) (ERP) para finanzas y una herramienta de gestión de relaciones con clientes (CRM). Cada uno tiene su propia noción de un pedido. La tienda guarda los precios como cadenas decimales con un campo de moneda. El sistema de punto de venta usa céntimos enteros y supone euros. El ERP tiene una estructura de encabezado y líneas con sus propios números de cliente. Al almacén le importan los SKUs y las cantidades, y nada de los precios.

Las primeras integraciones se construyeron punto a punto. La tienda envía los pedidos al ERP en el formato del ERP y al almacén en el formato del almacén. El sistema de punto de venta hace lo mismo, con su propio par de traductores. Luego el CRM quiere los pedidos de ambos canales, así que aparecen dos traductores más. Cinco sistemas que intercambian pedidos entre todos podrían necesitar hasta 20 traducciones dirigidas, y cada cambio de formato en un sistema se propaga a cada traductor que lo toca. Cuando se reemplaza el ERP, el equipo descubre once piezas de código que producen mensajes en formato del ERP, de las que son dueños cuatro equipos.

La lógica de traducción no es difícil. El problema es su forma: una malla de dependencias por pares donde el modelo interno de cada sistema se filtra al código de integración de todos los demás.

## Contexto y fuerzas

- **Las aplicaciones conservan sus propios modelos.** El software empaquetado, los sistemas heredados y los productos adquiridos no van a adoptar un modelo interno común, y no deberían tener que hacerlo.
- **La traducción por pares escala mal.** El número posible de traductores crece con el cuadrado del número de aplicaciones.
- **Reemplazar un sistema debería ser algo local.** Quieres cambiar el ERP sin reescribir cada integración que lo toca.
- **Un formato compartido es un contrato compartido.** Todos dependen de él, así que cambiarlo es caro y necesita gobierno.
- **Ponerse de acuerdo es difícil.** Departamentos distintos de verdad quieren decir cosas distintas con «cliente» o «pedido». Un modelo que intenta satisfacerlos a todos puede volverse enorme y vago.
- **Los saltos extra cuestan algo.** Dos traducciones en lugar de una agregan tiempo de procesamiento y otro lugar para los errores.

## Solución

Diseña un formato de datos, independiente de cualquier aplicación participante, para cada tipo de mensaje de negocio que cruza las fronteras entre sistemas: `Order`, `Customer`, `Shipment`, etcétera. Publícalo como un esquema con una semántica clara: unidades, monedas, zonas horarias, esquemas de identificadores, campos obligatorios y opcionales. Cada aplicación que envía un mensaje traduce de su modelo interno al formato canónico; cada aplicación que recibe uno traduce del formato canónico a su modelo interno. La infraestructura de mensajería, los enrutadores y los servicios compartidos solo ven mensajes canónicos.

Los participantes son:

- **Esquema canónico**: los formatos de mensaje acordados, versionados y documentados, a menudo expresados en JSON Schema, Apache Avro, Protocol Buffers o XML Schema.
- **Traductores de aplicación**: un [Traductor de mensajes](../traductor-de-mensajes/) de entrada y uno de salida por aplicación y tipo de mensaje, que normalmente viven dentro o junto al [Adaptador de canal](../adaptador-de-canal/) de la aplicación.
- **Normalizadores**: donde varios formatos heredados alimentan el mismo mensaje canónico, un [Normalizador](../normalizador/) los convierte todos.
- **Gobierno**: un dueño y un proceso de cambios para el esquema, porque cada participante depende de él.

El modelo canónico es un formato de intercambio de datos, no un esquema de base de datos ni el modelo de dominio interno de ningún servicio. Mantén clara esa distinción. Nunca debería obligarse a las aplicaciones a usar tipos canónicos internamente; el punto es que sus tipos internos sigan siendo suyos.

También ayuda separar este patrón de sus vecinos. Un normalizador es un mecanismo que convierte muchos formatos de un mensaje a un solo formato; el modelo de datos canónico es el formato acordado en sí. Un [Lenguaje publicado](../lenguaje-publicado/), del diseño guiado por el dominio, es un lenguaje compartido bien documentado que se usa entre contextos delimitados, y un modelo canónico es una forma de proporcionarlo. Un [Núcleo compartido](../núcleo-compartido/) comparte código de modelo real entre dos equipos; un modelo canónico comparte solo el formato de transmisión.

## Estructura

```mermaid
flowchart LR
    SHOP[Online shop] -- shop to canonical --> BUS((Canonical Order messages))
    POS[Point of sale] -- POS to canonical --> BUS
    BUS -- canonical to ERP --> ERP[ERP]
    BUS -- canonical to WMS --> WMS[Warehouse]
    BUS -- canonical to CRM --> CRM[CRM]
```

Cada arista es un traductor del que es dueña la aplicación de ese lado. El centro lleva solo mensajes canónicos. Reemplazar el ERP implica escribir un nuevo traductor de canónico a ERP; la tienda, el sistema de punto de venta, el almacén y el CRM quedan intactos. Agregar una aplicación móvil como nuevo origen de pedidos implica un traductor de la aplicación a canónico, y cada consumidor existente recibe sus pedidos sin hacer nada.

## Ejemplo

Este ejemplo en TypeScript define la versión 2 de un mensaje canónico `Order`, con unidades y esquemas de identificadores explícitos, y un validador en tiempo de ejecución en la frontera. Luego muestra el traductor de salida de la tienda en línea y el traductor de entrada del ERP. Las dos aplicaciones nunca hacen referencia a los tipos de la otra.

```typescript
// canonical/order.v2.ts: published by the integration team, consumed by everyone.
export interface CanonicalMoney {
  amountMinor: number;   // integer minor units, for example cents
  currency: string;      // ISO 4217 code, for example "EUR"
}

export interface CanonicalOrderLine {
  sku: string;           // global SKU from the product information system
  quantity: number;
  unitPrice: CanonicalMoney;
}

export interface CanonicalOrderV2 {
  schema: "com.example.order/v2";
  orderId: string;       // globally unique, assigned by the sales channel
  channel: "web" | "store" | "mobile";
  customerId: string;    // golden customer ID from the master data service
  placedAt: string;      // ISO 8601 in UTC
  lines: CanonicalOrderLine[];
  total: CanonicalMoney;
}

export function assertCanonicalOrder(value: unknown): asserts value is CanonicalOrderV2 {
  const o = value as Partial<CanonicalOrderV2>;
  const problems: string[] = [];
  if (o.schema !== "com.example.order/v2") problems.push("schema");
  if (typeof o.orderId !== "string" || o.orderId.length === 0) problems.push("orderId");
  if (typeof o.customerId !== "string") problems.push("customerId");
  if (typeof o.placedAt !== "string" || !o.placedAt.endsWith("Z")) problems.push("placedAt must be UTC");
  if (!Array.isArray(o.lines) || o.lines.length === 0) problems.push("lines");
  for (const line of o.lines ?? []) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) problems.push(`quantity for ${line.sku}`);
    if (!Number.isInteger(line.unitPrice.amountMinor)) problems.push(`unitPrice for ${line.sku}`);
  }
  if (problems.length > 0) throw new Error(`Invalid canonical order: ${problems.join(", ")}`);
}
```

El modelo interno de la tienda usa cadenas decimales y sus propios números de cliente. Su traductor de salida es dueño de esa conversión:

```typescript
// shop/integration/to-canonical.ts
import type { CanonicalOrderV2 } from "../../canonical/order.v2";
import { assertCanonicalOrder } from "../../canonical/order.v2";

interface ShopOrder {
  id: string;
  webCustomerId: number;
  createdAt: Date;
  currency: "EUR" | "USD";
  items: { productCode: string; qty: number; price: string }[];
}

const toMinor = (decimal: string): number => Math.round(Number.parseFloat(decimal) * 100);

export function shopOrderToCanonical(
  order: ShopOrder,
  resolveCustomer: (webCustomerId: number) => string,
): CanonicalOrderV2 {
  const lines = order.items.map((item) => ({
    sku: item.productCode,
    quantity: item.qty,
    unitPrice: { amountMinor: toMinor(item.price), currency: order.currency },
  }));
  const canonical: CanonicalOrderV2 = {
    schema: "com.example.order/v2",
    orderId: `web-${order.id}`,
    channel: "web",
    customerId: resolveCustomer(order.webCustomerId),
    placedAt: order.createdAt.toISOString(),
    lines,
    total: {
      amountMinor: lines.reduce((sum, l) => sum + l.unitPrice.amountMinor * l.quantity, 0),
      currency: order.currency,
    },
  };
  assertCanonicalOrder(canonical); // fail at the sender, not at five receivers
  return canonical;
}
```

El traductor de entrada del ERP solo conoce el formato canónico y el formato de documento propio del ERP:

```typescript
// erp/integration/from-canonical.ts
import type { CanonicalOrderV2 } from "../../canonical/order.v2";
import { assertCanonicalOrder } from "../../canonical/order.v2";

interface ErpSalesDocument {
  docType: "SO";
  externalRef: string;
  debtor: string;
  postingDate: string; // YYYY-MM-DD
  currency: string;
  positions: { posNo: number; material: string; qty: number; netValue: number }[];
}

export function canonicalToErp(message: unknown, debtorFor: (customerId: string) => string): ErpSalesDocument {
  assertCanonicalOrder(message);
  return {
    docType: "SO",
    externalRef: message.orderId,
    debtor: debtorFor(message.customerId),
    postingDate: message.placedAt.slice(0, 10),
    currency: message.total.currency,
    positions: message.lines.map((line, index) => ({
      posNo: (index + 1) * 10,
      material: line.sku,
      qty: line.quantity,
      netValue: (line.unitPrice.amountMinor * line.quantity) / 100,
    })),
  };
}
```

Dos detalles aportan la mayor parte del valor. El esquema canónico declara de forma explícita sus unidades y sus esquemas de identificadores (unidades menores, códigos de moneda [ISO 4217](https://en.wikipedia.org/wiki/ISO_4217), marcas de tiempo en UTC, un ID de cliente de los datos maestros), lo que elimina los desacuerdos silenciosos que acumulan las integraciones por pares. Y ambos lados validan en la frontera, así que un mensaje mal formado se detecta donde se produjo. El campo `schema` funciona como marcador de versión, así que una v3 puede introducirse junto a la v2.

## Cuándo usarlo

- Varias aplicaciones intercambian los mismos tipos de datos de negocio, y el número de traducciones punto a punto está creciendo.
- Esperas reemplazar o agregar aplicaciones con el tiempo, y quieres que cada cambio siga siendo local.
- Ejecutas servicios de integración compartidos (enrutamiento, auditoría, analítica) que deberían entender un formato en lugar de muchos.
- Distintos sistemas no están de acuerdo en las unidades, los identificadores o las zonas horarias, y necesitas una definición autorizada en la frontera.
- Publicas datos a socios externos y quieres un contrato estable desacoplado de tus sistemas internos.

## Cuándo no usarlo

- Solo dos o tres sistemas intercambian datos. Los traductores directos son más simples y la capa canónica agrega saltos sin ganancia.
- Te tienta hacer del modelo canónico el modelo interno de cada servicio. Eso convierte un formato de transmisión en un monolito distribuido; mantén separados los modelos internos.
- Los dominios participantes de verdad quieren decir cosas distintas con la misma palabra, y forzar una definición borraría distinciones que importan. Modela un [Contexto delimitado](../contexto-delimitado/) por dominio, con traducción explícita entre ellos.
- No puedes asignar personal a su gobierno. Un modelo canónico sin dueño se degrada hasta volverse un cajón de sastre de campos opcionales.
- Los equipos necesitan evolucionar sus contratos de forma independiente y rápida. Los contratos estrechos y específicos de cada consumidor, revisados con [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/), pueden servirte mejor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los traductores crecen de forma lineal con el número de aplicaciones, no cuadrática | Cada mensaje se traduce dos veces, lo que agrega latencia y código |
| Reemplazar o agregar una aplicación es un cambio local | El modelo se vuelve una dependencia compartida que cambia lentamente |
| Una definición autorizada de las unidades, los identificadores y la semántica | Los modelos de toda la empresa tienden a inflarse hasta volverse estructuras vagas y mayormente opcionales |
| La infraestructura compartida gestiona un solo formato | Requiere gobierno, versionado y un dueño |
| Base natural para los contratos con socios externos | Puede ocultar diferencias semánticas genuinas entre dominios |

La tensión central es el alcance. Un modelo canónico para un tipo de mensaje bien entendido que comparten un puñado de sistemas es barato y se paga solo rápidamente. Un modelo canónico de toda la empresa que intenta describir cada concepto para cada departamento tiende a volverse el artefacto que más lento se mueve en la empresa, y cada cambio requiere la aprobación de equipos a los que no les importa. La crítica del diseño guiado por el dominio al «modelo de datos empresarial» aplica aquí: el significado varía según el contexto. La respuesta práctica es mantener los modelos canónicos pequeños, con un alcance limitado a un dominio o a un [Bus de mensajes](../bus-de-mensajes/), versionados y limitados a lo que de verdad cruza fronteras.

## Notas de implementación

- **Empieza por los mensajes reales, no por un modelo ideal.** Define el formato canónico a partir de lo que los sistemas intercambian hoy, y luego hazlo crecer. Un modelo de arriba hacia abajo de «todo sobre un cliente» rara vez sobrevive al contacto con el trabajo de integración.
- **Declara la semántica, no solo la estructura.** Un campo llamado `amount` no sirve de nada sin su unidad, su moneda y su regla de redondeo. Documéntalas en el esquema.
- **Versiona de forma deliberada.** Agrega campos opcionales en versiones compatibles; introduce una nueva versión mayor para los cambios incompatibles y ejecuta ambas hasta que los consumidores migren. Un registro de esquemas ayuda a hacer cumplir las reglas de compatibilidad.
- **Haz tolerantes a los lectores.** Los consumidores deberían ignorar los campos desconocidos, al estilo de un [Lector tolerante](../lector-tolerante/), para que los cambios aditivos no los rompan.
- **Que la aplicación sea dueña de sus traductores.** El equipo que conoce el modelo de la aplicación debería ser dueño de sus traductores, a menudo dentro de una [Capa anticorrupción](../capa-anticorrupción/). Un equipo central que escribe cada traductor se vuelve un cuello de botella.
- **Mantén explícitas las referencias a los datos maestros.** Decide qué identificadores de sistema usa el modelo canónico, y ofrece servicios de búsqueda para traducir los IDs locales.
- **Prueba con datos de prueba compartidos.** Publica mensajes canónicos de ejemplo junto con el esquema, y ejecuta cada traductor contra ellos en la suite de pruebas de cada aplicación.

## Usos conocidos

- Los estándares de la industria funcionan como modelos canónicos entre organizaciones: HL7 FHIR en el cuidado de la salud, ISO 20022 en la mensajería financiera y el OASIS Universal Business Language (UBL) para documentos de compras y facturación.
- El Common Information Model (CIM) de la Distributed Management Task Force ofrece un modelo canónico para describir la infraestructura de TI.
- CloudEvents, una especificación de la Cloud Native Computing Foundation, estandariza un sobre canónico para los metadatos de eventos, y deja la carga a cada dominio.
- Los despliegues de [bus de servicios empresariales](https://en.wikipedia.org/wiki/Enterprise_service_bus) comúnmente definen formatos de mensaje canónicos como el único formato permitido en el bus, con adaptadores que traducen en cada extremo.

## Patrones relacionados

- [Normalizador](../normalizador/): convierte muchos formatos entrantes de un mensaje al formato canónico.
- [Traductor de mensajes](../traductor-de-mensajes/): el bloque de construcción de cada arista de un modelo canónico.
- [Contexto delimitado](../contexto-delimitado/): explica por qué falla un modelo único para todo; un modelo canónico debería respetar las fronteras de los contextos.
- [Lenguaje publicado](../lenguaje-publicado/): el término del diseño guiado por el dominio para un lenguaje de intercambio compartido y documentado; un modelo canónico es una implementación común.
- [Capa anticorrupción](../capa-anticorrupción/): protege el modelo interno de una aplicación del canónico, y viceversa.
- [Lector tolerante](../lector-tolerante/): permite que los consumidores sobrevivan a los cambios aditivos en el esquema canónico.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): una alternativa o un complemento que mantiene los contratos estrechos y probados.
- [Bus de mensajes](../bus-de-mensajes/): una infraestructura de mensajería compartida que normalmente exige un formato canónico.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 8, «Message Transformation», presenta Canonical Data Model.
- Gregor Hohpe y Bobby Woolf, «Canonical Data Model», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo 14, «Maintaining Model Integrity», cubre los contextos delimitados, el Published Language y la Anti-Corruption Layer.
- Martin Fowler, «BoundedContext», martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Martin Fowler, «TolerantReader», martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021.
- Confluent, «Schema Registry», documentación de Confluent. <https://docs.confluent.io/platform/current/schema-registry/index.html>
- Especificación de CloudEvents. <https://cloudevents.io/>
- Wikipedia, «Canonical model». <https://en.wikipedia.org/wiki/Canonical_model>
