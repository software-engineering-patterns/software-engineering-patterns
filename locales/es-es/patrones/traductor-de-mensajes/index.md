---
title: Traductor de mensajes
slug: traductor-de-mensajes
category: enterprise-integration
kind: pattern
summary: Un filtro entre dos sistemas que convierte los mensajes de un formato de datos a otro para que las aplicaciones con modelos de datos distintos puedan intercambiarlos.
aliases:
  - Transformador
  - Traductor
  - Message Translator
  - Transformer
  - Translator
tags:
  - messaging
  - transformation
  - integration
  - eip
related:
  - normalizador
  - modelo-de-datos-canónico
  - enriquecedor-de-contenido
  - filtro-de-contenido
  - envoltura-de-sobre
  - mapeador-de-mensajería
  - adaptador
  - capa-anticorrupción
---
# Traductor de mensajes

## Resumen

Un traductor de mensajes se coloca entre dos aplicaciones y convierte cada mensaje del formato que produce el emisor al formato que espera el receptor. Ninguna de las dos aplicaciones tiene que aprender el modelo de datos de la otra, así que cada una puede conservar su propio vocabulario y evolucionar a su propio ritmo. Es el equivalente en mensajería del [Adaptador](../adaptador/) orientado a objetos, aplicado a datos en tránsito en lugar de a llamadas a métodos.

## También conocido como

Transformador (transformer, el término que usan Spring Integration y muchas plataformas de integración), traductor. En las herramientas de extracción, transformación y carga (ETL), la misma idea se llama simplemente un paso de transformación o de mapeo.

## Intención

Permitir que sistemas que usan formatos de datos distintos se comuniquen mediante mensajería, colocando entre ellos un componente dedicado que traduce un formato al otro.

## Problema

Tu empresa opera un sistema de gestión de pedidos que publica un evento `OrderPlaced` por cada pedido nuevo: JSON, nombres de campo en camelCase, importes como céntimos enteros, marcas de tiempo en ISO 8601 con zona horaria y códigos de país en ISO 3166 alfa-2. Acabas de firmar con un proveedor logístico externo cuyo sistema de almacén acepta solicitudes de envío por una cola de mensajes. Su documentación pide campos en snake_case, importes decimales como cadenas con dos dígitos, fechas como `YYYYMMDD`, un código de país de tres letras y una lista plana de partidas con sus propios números de SKU.

Los dos atajos tentadores duelen. Podrías cambiar el sistema de pedidos para que publique el formato del proveedor logístico, pero entonces el esquema de eventos del sistema de pedidos lo dicta un solo proveedor, y el siguiente proveedor querrá otra cosa. O podrías pedirle al proveedor que consuma tu formato, lo cual rechazará amablemente. Una tercera opción, hacer la conversión dentro del código de publicación del sistema de pedidos, acopla tu servicio central a un formato externo y significa que un cambio de proveedor obliga a liberar una nueva versión de tu sistema más crítico.

Necesitas que la conversión viva en algún lugar que ninguno de los dos lados tenga como parte de su dominio, donde pueda probarse, versionarse y reemplazarse por sí sola.

## Contexto y fuerzas

- **Cada aplicación tiene su propio modelo, por buenas razones.** Los formatos reflejan la historia, los proveedores y el lenguaje del dominio. Obligarlos a coincidir suele ser imposible y a menudo indeseable.
- **La integración no debería filtrarse al código del dominio.** Los nombres de campo y los formatos de fecha del proveedor no pertenecen a tu agregado de pedido.
- **Los formatos difieren en varios niveles a la vez.** Hohpe y Woolf describen capas de transformación: el protocolo de transporte, la representación de los datos (JSON contra XML contra texto de ancho fijo, codificaciones de caracteres, compresión), los tipos de datos (céntimos contra decimales, formatos de fecha, listas de códigos) y las estructuras de datos (un pedido anidado contra líneas planas, relaciones de uno a muchos).
- **Los mapeos cambian.** Los proveedores publican versiones nuevas, se agregan códigos, y un traductor que era correcto el mes pasado puede estar mal hoy.
- **La traducción puede fallar.** Los campos faltantes, los códigos desconocidos y los valores fuera de rango deben hacerse visibles, no adivinarse.
- **La integración de muchos a muchos explota.** Con n sistemas que traducen directamente entre sí, necesitas hasta n×(n−1) traductores.

## Solución

Pon un traductor, un filtro en una cadena de [Tuberías y filtros](../tuberías-y-filtros/), entre el canal del emisor y el canal del receptor. Consume un mensaje en el formato de origen, produce un mensaje equivalente en el formato de destino y lo publica. Su único trabajo es la [transformación de datos](https://en.wikipedia.org/wiki/Data_transformation_(computing)): no decide a dónde van los mensajes (eso es un [Enrutador de mensajes](../enrutador-de-mensajes/)) y no contiene reglas de negocio.

Los participantes son:

- **Canal y formato de origen**: los mensajes tal como los produce el emisor.
- **Traductor**: analiza el origen, valida lo que necesita, mapea los campos, convierte los tipos y los códigos, reestructura y serializa el resultado.
- **Canal y formato de destino**: los mensajes tal como los espera el receptor.
- **Datos de referencia** (opcionales): tablas de códigos, como los códigos de país o las referencias cruzadas de SKU, que necesita el mapeo.
- **Canal de errores**: a donde van los mensajes que no pueden traducirse, normalmente un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/).

Mantén los traductores estrechos y compónlos. Una cadena de traductores pequeños, cada uno a cargo de una capa (decodificar, mapear tipos, reestructurar), es más fácil de probar que uno grande. Varias formas especializadas tienen sus propias entradas en el catálogo: una [Envoltura de sobre](../envoltura-de-sobre/) agrega y quita envolturas de transporte, un [Enriquecedor de contenido](../enriquecedor-de-contenido/) agrega datos que le faltan al origen, un [Filtro de contenido](../filtro-de-contenido/) quita datos que el destino no debería ver, y un [Normalizador](../normalizador/) enruta varios formatos de entrada a los traductores correspondientes para que todos salgan en un solo formato.

Para evitar el problema de n×(n−1), combina los traductores con un [Modelo de datos canónico](../modelo-de-datos-canónico/): cada sistema traduce hacia y desde un formato compartido, así que n sistemas necesitan aproximadamente 2n traductores.

## Estructura

```mermaid
flowchart LR
    OMS[Order management] -->|OrderPlaced v3 JSON| A[(orders.events)]
    A --> T[Message Translator]
    REF[(SKU and country<br/>reference data)] -.-> T
    T -->|shipment_request| B[(3pl.shipment-requests)]
    T -->|untranslatable| E[(3pl.invalid)]
    B --> WMS[Logistics provider WMS]
```

El sistema de pedidos publica su propio evento en su propio canal y no tiene idea de que existe un proveedor logístico. El traductor se suscribe, consulta los datos de referencia y publica una solicitud de envío en el formato del proveedor. Los mensajes que no puede traducir van a un canal de errores con el motivo adjunto. Cambiar de proveedor logístico implica reemplazar un traductor, no tocar el sistema de pedidos.

## Ejemplo

Estos son los dos formatos como tipos de TypeScript. El origen pertenece a tu dominio; el destino está copiado de la documentación del proveedor.

```typescript
// Source: our domain event.
interface OrderPlacedV3 {
  type: "OrderPlaced";
  version: 3;
  orderId: string;
  placedAt: string; // ISO 8601, e.g. "2026-03-14T09:26:53-05:00"
  customer: { name: string; email: string };
  shipTo: { line1: string; line2?: string; city: string; postalCode: string; country: string }; // alpha-2
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  currency: "USD" | "EUR" | "GBP";
}

// Target: the logistics provider's shipment request.
interface ShipmentRequest {
  client_ref: string;
  order_date: string; // YYYYMMDD
  consignee: { name: string; address: string[]; zip: string; city: string; country_iso3: string };
  items: { item_no: string; qty: number; declared_value: string }[];
  currency: string;
}
```

El traductor es una función pura más los datos de referencia que necesita. Devuelve un resultado en lugar de lanzar una excepción, para que quien lo llama pueda enviar los fallos al canal de errores con un motivo preciso.

```typescript
type TranslationResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string };

interface ReferenceData {
  iso3For(alpha2: string): string | undefined;
  vendorItemFor(sku: string): string | undefined;
}

const formatCents = (cents: number): string => (cents / 100).toFixed(2);

function toVendorDate(iso: string): string | undefined {
  // Keep the calendar date as the customer saw it, not the UTC date.
  const match = /^(\d{4})-(\d{2})-(\d{2})T/.exec(iso);
  return match ? match[1] + match[2] + match[3] : undefined;
}

export function translateOrder(
  event: OrderPlacedV3,
  ref: ReferenceData,
): TranslationResult<ShipmentRequest> {
  const country = ref.iso3For(event.shipTo.country);
  if (!country) return { ok: false, reason: "unknown country " + event.shipTo.country };

  const orderDate = toVendorDate(event.placedAt);
  if (!orderDate) return { ok: false, reason: "unparseable placedAt " + event.placedAt };

  const items: ShipmentRequest["items"] = [];
  for (const line of event.lines) {
    const itemNo = ref.vendorItemFor(line.sku);
    if (!itemNo) return { ok: false, reason: "no vendor item for SKU " + line.sku };
    items.push({ item_no: itemNo, qty: line.quantity, declared_value: formatCents(line.unitPriceCents * line.quantity) });
  }

  const { line1, line2, city, postalCode } = event.shipTo;
  return {
    ok: true,
    value: {
      client_ref: event.orderId,
      order_date: orderDate,
      consignee: {
        name: event.customer.name,
        address: line2 ? [line1, line2] : [line1],
        zip: postalCode,
        city,
        country_iso3: country,
      },
      items,
      currency: event.currency,
    },
  };
}
```

Observa lo que el traductor deja fuera: el correo electrónico del cliente. El proveedor no lo necesita, así que un traductor es un lugar natural para aplicar la minimización de datos. (Cuando quitar datos es el trabajo principal, eso es un [Filtro de contenido](../filtro-de-contenido/).)

La capa de mensajería alrededor de la función pura es delgada. Decodifica, traduce y luego publica o rechaza:

```typescript
interface Envelope { id: string; headers: Record<string, string>; body: string }

interface Channel {
  publish(envelope: Envelope): Promise<void>;
}

export function makeTranslatorHandler(ref: ReferenceData, out: Channel, invalid: Channel) {
  return async (incoming: Envelope): Promise<void> => {
    const event = JSON.parse(incoming.body) as OrderPlacedV3;
    if (event.type !== "OrderPlaced" || event.version !== 3) {
      await invalid.publish({ ...incoming, headers: { ...incoming.headers, "x-error": "unsupported type or version" } });
      return;
    }

    const result = translateOrder(event, ref);
    if (!result.ok) {
      await invalid.publish({ ...incoming, headers: { ...incoming.headers, "x-error": result.reason } });
      return;
    }

    await out.publish({
      id: incoming.id,
      headers: { "content-type": "application/json", "correlation-id": event.orderId },
      body: JSON.stringify(result.value),
    });
  };
}
```

Las pruebas son donde esta estructura rinde frutos. `translateOrder` es una función pura, así que puedes alimentarla con fixtures capturados de producción (sin datos personales) y compararlos con las cargas esperadas del proveedor, sin broker y sin red.

## Cuándo usarlo

- Dos aplicaciones deben intercambiar datos mediante mensajería y usan formatos, nombres de campo, tipos o listas de códigos distintos.
- Integras un sistema externo o heredado cuyo formato no puedes cambiar.
- Quieres mantener los formatos de proveedores o heredados fuera de tu modelo de dominio y de tus servicios centrales.
- Varios sistemas necesitan hablar entre sí y estás introduciendo un [Modelo de datos canónico](../modelo-de-datos-canónico/) para mantener manejable el número de mapeos.
- Necesitas quitar o reestructurar datos cuando salen de una frontera de confianza.

## Cuándo no usarlo

- Ambos lados ya comparten un formato, o uno de ellos puede adoptar el del otro de forma barata. Un traductor que copia campos uno a uno es puro coste adicional.
- El receptor puede leer directamente el formato del emisor con un [Lector tolerante](../lector-tolerante/) que ignora lo que no necesita.
- La conversión necesita decisiones de negocio, estado de flujo de trabajo o llamadas a muchos servicios. Eso pertenece a un servicio o a un [Gestor de procesos](../gestor-de-procesos/), no a un traductor.
- El problema real es que los dos modelos significan cosas distintas, no que se escriban distinto. Proteger un dominio de los conceptos de un modelo ajeno es el trabajo de una [Capa anticorrupción](../capa-anticorrupción/), que puede contener traductores pero es una frontera de diseño, no un componente de tubería.
- Estás mapeando entre objetos del dominio y mensajes dentro de una sola aplicación. Eso es un [Mapeador de mensajería](../mapeador-de-mensajería/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El emisor y el receptor conservan sus propios formatos y evolucionan de forma independiente | Otro componente que desplegar, supervisar y versionar |
| Los formatos de proveedores y heredados quedan fuera del código del dominio | Los mapeos se desvían en silencio cuando cualquiera de los lados cambia su esquema |
| Las funciones de traducción puras son fáciles de probar con fixtures | Las traducciones con pérdida pueden descartar datos que alguien necesite después |
| Componibles: los traductores pequeños se encadenan en conversiones más grandes | Las cadenas largas agregan latencia y hacen más difícil la depuración |
| Un punto natural para la minimización de datos y la validación de formato | Los datos de referencia (tablas de códigos) se vuelven una dependencia con sus propios problemas de actualidad |

La tensión central está entre la independencia y la desviación. Un traductor permite que dos sistemas difieran en su formato para siempre, que es exactamente lo que quieres cuando no puedes o no deberías hacer que coincidan. El precio es que el traductor codifica el conocimiento de ambos esquemas, y cuando cualquiera de los dos cambia, el traductor también debe cambiar, a menudo sin que nadie te avise. Mantén los traductores pequeños y puros, versiona los esquemas de los que dependen, ejecuta pruebas de contrato (consulta [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/)) contra ambos lados y envía los fallos a algún lugar ruidoso.

## Notas de implementación

- **Separa el análisis del mapeo.** Decodifica los bytes a una estructura tipada y luego mapea de estructura tipada a estructura tipada. La mayoría de los bugs viven en el mapeo, y es más fácil de probar cuando es puro.
- **Valida la entrada de la que dependes.** En TypeScript, un cast después de `JSON.parse` es una promesa, no una verificación. Usa un validador de esquemas como JSON Schema o una biblioteca de tipos en tiempo de ejecución en la frontera.
- **Falla de forma ruidosa y específica.** Enruta los mensajes intraducibles a un canal de errores con un encabezado de motivo. Nunca rellenes con valores por defecto los datos obligatorios faltantes.
- **Conserva la identidad.** Lleva los identificadores de mensaje y de correlación a través de la traducción para que puedas rastrear la solicitud de envío de un proveedor hasta tu pedido (consulta [Identificador de correlación](../identificador-de-correlación/)).
- **Versiona de forma explícita.** Incluye un tipo y una versión en el mensaje o un [Indicador de formato](../indicador-de-formato/) para que el traductor sepa qué mapeo se aplica, y ejecuta los mapeos antiguos y nuevos en paralelo durante las migraciones.
- **Cuida los tipos numéricos.** El dinero en coma flotante y las conversiones de zona horaria son los bugs de traducción clásicos. Mantén el dinero en unidades menores enteras hasta el último paso, y decide de forma deliberada a qué fecha de calendario corresponde una marca de tiempo.
- **Prefiere los mapeos declarativos para los casos simples.** XSLT, JSONata o una tabla de mapeo pueden ser más fáciles de revisar para quienes no desarrollan. Recurre al código cuando el mapeo tenga lógica.

## Usos conocidos

- Apache Camel implementa el traductor de mensajes mediante procesadores, beans y formatos de datos para JSON, XML, CSV y más.
- Los transformadores de Spring Integration convierten cargas entre objetos, JSON, XML y mapas.
- XSLT se diseñó para transformar documentos XML y ha sido el caballo de batalla de la integración basada en XML durante décadas.
- Las plataformas de integración y los buses de servicios empresariales (MuleSoft, Azure Logic Apps, Boomi) centran sus herramientas en mapeadores visuales de datos que son traductores de mensajes.
- Las pasarelas de intercambio electrónico de datos (EDI) traducen entre documentos X12 o EDIFACT y los formatos internos.

## Patrones relacionados

- [Normalizador](../normalizador/): enruta muchos formatos de entrada al traductor correcto para que todos salgan en un solo formato.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): un formato compartido que mantiene el número de traductores lineal respecto al número de sistemas.
- [Enriquecedor de contenido](../enriquecedor-de-contenido/): un traductor que agrega datos que el origen no incluía.
- [Filtro de contenido](../filtro-de-contenido/): un traductor que quita o aplana datos.
- [Envoltura de sobre](../envoltura-de-sobre/): envuelve y desenvuelve los encabezados y el cifrado a nivel de transporte alrededor de un mensaje.
- [Mapeador de mensajería](../mapeador-de-mensajería/): mapea entre objetos del dominio y mensajes dentro de un extremo, en lugar de entre dos formatos de mensaje en tránsito.
- [Adaptador](../adaptador/): la contraparte orientada a objetos que convierte una interfaz en otra.
- [Capa anticorrupción](../capa-anticorrupción/): la frontera del diseño guiado por el dominio que a menudo usa traductores para mantener fuera un modelo ajeno.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 3 presenta Message Translator; el capítulo 8, «Message Transformation», cubre sus variantes.
- Gregor Hohpe y Bobby Woolf, «Message Translator», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Documentación de referencia de Spring Integration, «Transformer». <https://docs.spring.io/spring-integration/reference/transformer.html>
- Documentación de Apache Camel, «Enterprise Integration Patterns». <https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo 14 describe la capa anticorrupción y su uso de traductores.
- Martin Fowler, «TolerantReader», martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- JSON Schema. <https://json-schema.org/>
- Wikipedia, «Data transformation (computing)». <https://en.wikipedia.org/wiki/Data_transformation_(computing)>
- Wikipedia, «Data mapping». <https://en.wikipedia.org/wiki/Data_mapping>
