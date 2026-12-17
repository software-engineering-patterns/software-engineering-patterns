---
title: Mensaje de documento
slug: mensaje-de-documento
category: enterprise-integration
kind: pattern
summary: Un mensaje que transfiere una estructura de datos autocontenida entre aplicaciones y deja al receptor la decisión de qué hacer con ella.
aliases:
  - Mensaje de datos
  - Document Message
  - Data Message
tags:
  - messaging
  - integration
  - data-transfer
  - distributed-systems
related:
  - mensaje
  - mensaje-de-comando
  - mensaje-de-evento
  - comprobante-de-reclamo
  - modelo-de-datos-canónico
  - transferencia-de-estado-transportada-por-eventos
  - objeto-de-transferencia-de-datos
  - entrega-garantizada
---
# Mensaje de documento

## Resumen

Un mensaje de documento es un [Mensaje](../mensaje/) cuyo trabajo es mover datos. Lleva un registro completo y que se describe a sí mismo, como una orden de compra, un perfil de cliente o una lista de precios, de una aplicación a otra. No le dice al receptor qué hacer; el receptor decide cómo usar los datos, ya sea guardarlos, indexarlos o responder con ellos.

## También conocido como

Mensaje de datos (data message). Los equipos de integración también dicen «mensaje de carga» o simplemente «documento», un término que viene del intercambio de documentos de negocio como el [intercambio electrónico de datos](https://en.wikipedia.org/wiki/Electronic_data_interchange) (EDI).

## Intención

Transferir una estructura de datos entre aplicaciones de forma confiable, como una unidad, para que el receptor obtenga todo lo que necesita sin llamar de vuelta al emisor.

## Problema

Tu servicio de catálogo de productos es el sistema de registro para los productos: nombres, descripciones, precios, dimensiones y códigos de unidad de mantenimiento de inventario (SKU). El servicio de búsqueda necesita una copia para construir su índice. El servicio de precios necesita una copia para calcular las promociones. El servicio del almacén necesita las dimensiones para empacar.

La primera versión usa la [Base de datos compartida](../base-de-datos-compartida/): todos leen directamente las tablas del catálogo. Eso se viene abajo la primera vez que el equipo del catálogo renombra una columna. La segunda versión hace que cada consumidor llame a la API REST del catálogo cada vez que necesita un producto. Ahora el indexador de búsqueda emite 200,000 solicitudes durante una reindexación completa, el servicio de catálogo se vuelve el cuello de botella de todos los demás equipos, y cuando está caído, la búsqueda no puede reconstruirse.

Lo que los consumidores realmente quieren son los datos mismos, entregados a ellos, en una forma que puedan guardar y usar en su propio calendario. No quieren que se les diga qué hacer con ellos, y el equipo del catálogo no quiere saberlo. El catálogo debería poder decir «este es el producto KB-201 tal como está ahora» y seguir adelante.

## Contexto y fuerzas

- **El emisor es dueño de los datos, los receptores son dueños de su uso.** Acoplar el catálogo a «actualiza el índice de búsqueda» o «recalcula las promociones» filtraría las preocupaciones de cada consumidor hacia el productor.
- **La completitud le gana a la conversación excesiva.** Un receptor que recibe medio registro y debe llamar de vuelta por el resto queda acoplado de nuevo en el tiempo con el emisor.
- **El tamaño importa.** Los sistemas de mensajería tienen límites de tamaño (a menudo decenas o cientos de kilobytes, a veces unos cuantos megabytes), y los mensajes grandes son lentos de mover y de guardar.
- **El orden y la obsolescencia importan.** Dos actualizaciones del mismo producto pueden llegar fuera de orden. Un documento viejo no debe sobrescribir uno más nuevo.
- **La entrega importa más que los tiempos.** Perder una orden de compra es un error grave; recibirla un minuto tarde normalmente no.
- **Los formatos evolucionan.** El catálogo agregará campos, y los consumidores despliegan en sus propios calendarios, así que el formato del documento debe tolerar el cambio.

## Solución

Pon la estructura de datos en el cuerpo de un mensaje y envíalo. El mensaje lleva el registro completo, o una unidad completa y significativa de él, junto con metadatos que lo identifican: un tipo de documento, una versión de esquema, la clave de negocio y una versión o marca de tiempo que permite a los receptores detectar copias obsoletas.

Hohpe y Woolf contrastan el mensaje de documento con sus dos hermanos. Un [Mensaje de comando](../mensaje-de-comando/) le pide al receptor que ejecute una operación específica. Un [Mensaje de evento](../mensaje-de-evento/) anuncia que algo pasó, y sus tiempos son el punto principal. Un mensaje de documento enfatiza el contenido: los datos son lo que cuenta, y el receptor decide qué hacer con ellos. También señalan que, para los documentos, la confiabilidad normalmente importa más que la velocidad, así que la [Entrega garantizada](../entrega-garantizada/) es una compañera común, mientras que la expiración de mensajes normalmente no lo es.

Los mensajes de documento viajan por cualquiera de los dos tipos de canal. En un [Canal punto a punto](../canal-punto-a-punto/), un receptor recibe el documento, como con una orden de compra enviada a un solo proveedor. En un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/), cada suscriptor recibe una copia, como con los datos de producto replicados a búsqueda, precios y el almacén.

Los participantes son:

- **Emisor**: el sistema de registro dueño de los datos.
- **Documento**: la estructura de datos autocontenida, con un identificador, una versión de esquema y un número de versión o una marca de tiempo.
- **Canal**: punto a punto para un solo destinatario, de publicación-suscripción para la replicación.
- **Receptores**: cada uno guarda o usa el documento para sus propios fines, normalmente insertando o actualizando una copia local.

El mensaje de respuesta en un intercambio de [Solicitud-respuesta](../solicitud-respuesta/) muy a menudo es un mensaje de documento: la solicitud hace una pregunta, la respuesta lleva los datos que la contestan.

## Estructura

```mermaid
flowchart LR
    C[Catalog service] -->|ProductDocument v7 for KB-201| T((catalog.products topic))
    T --> S[Search indexer]
    T --> P[Pricing service]
    T --> W[Warehouse service]
    S --> SI[(Search index)]
    P --> PD[(Price rules store)]
    W --> WD[(Packing data)]
```

El catálogo publica un documento de producto completo cada vez que un producto cambia. Cada suscriptor recibe su propia copia y la inserta o actualiza en su propio almacén, conservando los campos que le importan. Ningún suscriptor llama de vuelta al catálogo, y al catálogo no le importa, ni sabe, cuántos suscriptores hay. Si un suscriptor está desconectado, su suscripción duradera conserva los documentos hasta que devuelva.

## Ejemplo

El catálogo publica un documento de producto completo. Observa el tipo de documento explícito, la versión de esquema y una versión por producto que crece de forma monótona.

```typescript
export interface ProductDocument {
  sku: string;
  version: number; // increases on every change to this product
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  dimensionsMm: { length: number; width: number; height: number };
  weightGrams: number;
  status: "active" | "discontinued";
  updatedAt: string; // ISO 8601
}

export interface DocumentEnvelope<T> {
  documentType: string;   // for example "catalog.Product"
  schemaVersion: number;  // format of the body
  documentId: string;     // business key
  messageId: string;      // unique per message
  sentAt: string;
  body: T;
}

export interface Publisher {
  publish(topic: string, key: string, message: DocumentEnvelope<unknown>): Promise<void>;
}

export class ProductDocumentPublisher {
  constructor(private readonly publisher: Publisher) {}

  async publish(product: ProductDocument): Promise<void> {
    await this.publisher.publish("catalog.products", product.sku, {
      documentType: "catalog.Product",
      schemaVersion: 2,
      documentId: product.sku,
      messageId: crypto.randomUUID(),
      sentAt: new Date().toISOString(),
      body: product,
    });
  }
}
```

Usar el SKU como clave del mensaje importa en los logs particionados como Apache Kafka, donde los mensajes con la misma clave se mantienen en orden dentro de una partición. En los brokers sin esa garantía, la verificación de versión en el receptor hace el mismo trabajo.

Cada receptor conserva solo lo que necesita y se niega a dejar que un documento más viejo sobrescriba uno más nuevo.

```typescript
interface SearchEntry {
  sku: string;
  version: number;
  title: string;
  text: string;
  priceCents: number;
  visible: boolean;
}

export interface SearchIndex {
  get(sku: string): Promise<SearchEntry | undefined>;
  put(entry: SearchEntry): Promise<void>;
}

export class ProductSearchIndexer {
  constructor(private readonly index: SearchIndex) {}

  async onDocument(message: DocumentEnvelope<unknown>): Promise<void> {
    if (message.documentType !== "catalog.Product") return;
    if (message.schemaVersion > 2) {
      throw new Error(`Unsupported catalog.Product schema ${message.schemaVersion}`);
    }
    const product = message.body as ProductDocument; // validate with a schema in production

    const current = await this.index.get(product.sku);
    if (current && current.version >= product.version) {
      return; // stale or duplicate document: keep what we have
    }

    await this.index.put({
      sku: product.sku,
      version: product.version,
      title: product.name,
      text: product.description,
      priceCents: product.priceCents,
      visible: product.status === "active",
    });
  }
}
```

Uso, con el cliente del broker declarado:

```typescript
declare const broker: Publisher & {
  subscribe(topic: string, group: string, handler: (m: DocumentEnvelope<unknown>) => Promise<void>): void;
};
declare const searchIndex: SearchIndex;

const indexer = new ProductSearchIndexer(searchIndex);
broker.subscribe("catalog.products", "search-indexer", (m) => indexer.onDocument(m));

const catalog = new ProductDocumentPublisher(broker);
await catalog.publish({
  sku: "KB-201",
  version: 7,
  name: "Mechanical keyboard, tenkeyless",
  description: "Hot-swappable switches, aluminum case.",
  priceCents: 12_900,
  currency: "USD",
  dimensionsMm: { length: 360, width: 140, height: 40 },
  weightGrams: 980,
  status: "active",
  updatedAt: new Date().toISOString(),
});
```

La verificación de versión hace que el manejador sea [idempotente](https://en.wikipedia.org/wiki/Idempotence): volver a entregar la versión 7 no cambia nada, y una versión 6 tardía se ignora. Como cada mensaje es un documento completo, un receptor que perdió sus datos puede reconstruirse reproduciendo el tópico o pidiéndole al catálogo que vuelva a publicarlo todo, sin ningún protocolo de recuperación especial.

## Cuándo usarlo

- Un sistema de registro debe compartir sus datos con otras aplicaciones que los guardan o procesan de forma independiente.
- Estás replicando datos de referencia (productos, clientes, listas de precios, tipos de cambio) a servicios que necesitan copias locales por velocidad o autonomía.
- Estás intercambiando documentos de negocio entre organizaciones o departamentos: órdenes de compra, facturas, avisos de envío.
- Estás respondiendo una consulta en un intercambio de [Solicitud-respuesta](../solicitud-respuesta/), donde la respuesta lleva los datos solicitados.
- Los receptores deben poder trabajar mientras el emisor está desconectado, así que no pueden depender de llamar de vuelta para obtener los detalles.

## Cuándo no usarlo

- Quieres que el receptor realice una acción específica. Dilo con un [Mensaje de comando](../mensaje-de-comando/) en lugar de esperar que el receptor infiera la intención a partir de los datos.
- Lo interesante es que algo pasó y sus tiempos, no el estado completo. Un [Mensaje de evento](../mensaje-de-evento/) es más ligero y más claro.
- Los datos son grandes (imágenes, PDFs, exportaciones de varios megabytes). Guárdalos en otro lado y envía una referencia con un [Comprobante de reclamo](../comprobante-de-reclamo/).
- Los receptores necesitan una consistencia fuerte e inmediata con el origen. Los documentos replicados son eventualmente consistentes por naturaleza.
- Los datos son sensibles y la mayoría de los receptores solo necesitan unos cuantos campos. Difundir documentos completos esparce datos personales a sistemas que nunca deberían tenerlos; envía un documento filtrado por consumidor o usa un [Filtro de contenido](../filtro-de-contenido/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los receptores obtienen todo lo que necesitan, sin llamar de vuelta al emisor | Los mensajes son más grandes, lo que cuesta ancho de banda, almacenamiento y límites del broker |
| El emisor y los receptores están desacoplados en el tiempo y en el propósito | Cada receptor depende de la forma del documento, así que los cambios de esquema necesitan cuidado |
| Los documentos completos hacen simples las reproducciones y las reconstrucciones | Los receptores tienen copias eventualmente consistentes con el origen |
| Los números de versión hacen que el procesamiento sea idempotente y tolerante al orden | Difundir registros completos puede compartir de más datos sensibles |
| Funciona tanto en canales punto a punto como de publicación-suscripción | Los receptores deben deducir qué cambió, ya que el documento solo dice qué es |

La tensión central está entre la autosuficiencia y el tamaño. Cuanto más completo es el documento, menos depende el receptor del emisor, y más pesado y más ampliamente acoplado se vuelve el mensaje. Un mensaje delgado mantiene pequeño el contrato pero obliga a los receptores a llamar de vuelta por el detalle, lo que reintroduce el acoplamiento temporal que la mensajería debía eliminar. Una buena regla es incluir todo lo que define a la entidad como unidad, versionarlo y sacar del canal los adjuntos voluminosos.

## Notas de implementación

- **Versiona el formato y los datos por separado.** Una versión de esquema le dice al receptor cómo analizar; una versión por entidad le dice si la copia es más nueva que la que tiene.
- **Diseña para lectores tolerantes.** Los receptores deberían ignorar los campos desconocidos y proporcionar valores por defecto para los opcionales que falten, para que el emisor pueda agregar campos sin coordinar una liberación masiva.
- **Prefiere el estado completo a las actualizaciones parciales.** Un documento que dice «el precio cambió a 129.00» en realidad es un evento; un receptor que se lo pierde no tiene forma de recuperarse. Los documentos completos se curan solos.
- **Usa un formato canónico cuando muchos sistemas intercambian los mismos documentos.** Un [Modelo de datos canónico](../modelo-de-datos-canónico/) evita un traductor para cada par de sistemas.
- **Cuida los límites del broker.** Amazon SQS, por ejemplo, limita el tamaño de los mensajes, y los mensajes grandes hacen lento a cada consumidor. Comprime, recorta o usa un comprobante de reclamo.
- **Distínguelo de los objetos de transferencia.** Un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) es un portador de datos dentro del proceso o de RPC; un mensaje de documento es ese tipo de portador viajando de forma asíncrona por un canal, con sus propias preocupaciones de entrega y versionado.
- **Prueba con entregas fuera de orden y duplicadas.** Dale al receptor la versión 7, luego la versión 6, luego la versión 7 otra vez, y verifica el estado final.

## Usos conocidos

- Los estándares de EDI como ANSI ASC X12 y UN/EDIFACT definen documentos de negocio (órdenes de compra, facturas, avisos anticipados de envío) que los socios comerciales intercambian como mensajes.
- Los tópicos compactados por log de Apache Kafka se usan comúnmente para distribuir el estado completo más reciente de cada entidad, con su identificador como clave.
- Las herramientas de captura de datos de cambios como Debezium publican mensajes de cambio a nivel de fila que incluyen la fila completa después del cambio.
- Las respuestas en SOAP y en otros protocolos de solicitud-respuesta llevan documentos: el resultado de una consulta, serializado como XML o JSON.

## Patrones relacionados

- [Mensaje](../mensaje/): el patrón general; un mensaje de documento es una de sus intenciones.
- [Mensaje de comando](../mensaje-de-comando/): le pide al receptor que realice una acción, mientras que un documento deja la acción al receptor.
- [Mensaje de evento](../mensaje-de-evento/): anuncia un hecho y sus tiempos; cuando un evento lleva el estado completo, se confunde con un documento.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): el término de microservicios para los eventos que llevan suficientes datos para que los receptores mantengan copias locales.
- [Comprobante de reclamo](../comprobante-de-reclamo/): mantiene fuera del canal los cuerpos de documento grandes.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): un formato de documento compartido entre muchas aplicaciones.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): el primo dentro del proceso de un documento.
- [Entrega garantizada](../entrega-garantizada/): asegura que un documento no se pierda cuando un broker se reinicia.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Document Message», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DocumentMessage.html>
- Gregor Hohpe, «Message Construction», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- Martin Fowler, «What do you mean by 'Event-Driven'?», martinfowler.com, 2017. Describe la transferencia de estado transportada por eventos, donde los eventos actúan como documentos. <https://martinfowler.com/articles/201701-event-driven.html>
- Ben Stopford, *Designing Event-Driven Systems*, O'Reilly, 2018. Cubre el uso de logs para compartir datos entre servicios. <https://www.confluent.io/designing-event-driven-systems/>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El patrón Data Transfer Object.
- Microsoft, «Asynchronous messaging options», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Wikipedia, «Electronic data interchange». <https://en.wikipedia.org/wiki/Electronic_data_interchange>
