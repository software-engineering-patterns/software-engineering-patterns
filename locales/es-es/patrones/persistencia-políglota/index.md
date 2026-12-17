---
title: Persistencia políglota
slug: persistencia-políglota
category: data
kind: pattern
summary: Usa distintas tecnologías de almacenamiento de datos para distintos tipos de datos dentro de un mismo sistema, eligiendo cada almacén según cómo se escriben, se leen y se mantienen consistentes sus datos.
aliases:
  - Persistencia con varios almacenes
  - Polyglot Persistence
  - Multi-store persistence
tags:
  - data-storage
  - nosql
  - architecture
  - microservices
related:
  - base-de-datos-por-servicio
  - base-de-datos-compartida
  - captura-de-datos-de-cambios
  - bandeja-de-salida-transaccional
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - desnormalización
  - martillo-de-oro
  - saga
---
# Persistencia políglota

## Resumen

La persistencia políglota significa elegir la tecnología de almacenamiento por tipo de dato en lugar de forzar todo dentro de una sola base de datos. Los pedidos pueden vivir en una base de datos relacional, los documentos de productos en un almacén de documentos, los carritos en un almacén de clave-valor y la búsqueda en un motor de búsqueda, cada uno elegido porque encaja con cómo se usan esos datos. El coste es real: más tecnologías que operar, y una consistencia entre almacenes que ninguna transacción por sí sola puede darte.

## También conocido como

Persistencia con varios almacenes (multi-store persistence). El nombre hace eco de la «programación políglota», el término de Neal Ford para usar varios lenguajes en una aplicación, y Martin Fowler le atribuye a Scott Leberknight ser el primero en usar «persistencia políglota».

## Intención

Asignar cada cuerpo de datos a un almacén cuyo modelo de datos, capacidades de consulta, garantías de consistencia y comportamiento de escalado le convengan, en lugar de doblar cada carga de trabajo alrededor de una sola base de datos de propósito general, mientras se mantiene un dueño claro y un camino de sincronización para los datos que cruzan almacenes.

## Problema

Una tienda en línea ejecuta todo en una sola base de datos relacional. Durante años esa fue la decisión correcta. Luego la carga de trabajo creció en varias direcciones a la vez.

El catálogo de productos tiene 2 millones de productos en 400 categorías, y cada categoría tiene sus propios atributos: el tamaño de pantalla para las televisiones, el número de hilos para las sábanas, el voltaje para las herramientas eléctricas. El equipo lo modela con una tabla de entidad-atributo-valor, y ahora cada página de producto monta un producto a partir de docenas de filas. La búsqueda de texto libre ejecuta consultas `LIKE '%term%'` que no pueden usar índices ni ordenar los resultados por relevancia, así que el equipo le agrega una exportación nocturna a un motor de búsqueda, y la clientela ve los precios de ayer en los resultados de búsqueda. Los carritos de compra se escriben en cada clic y expiran después de una semana, y representan el 60 por ciento del tráfico de escritura en la base de datos primaria siendo los datos de menor valor que contiene. Las recomendaciones («quienes compraron esto también compraron») necesitan recorridos de varios saltos que se convierten en SQL recursivo que nadie quiere tocar.

Nada de esto son fallos de las bases de datos relacionales en general. Son señales de que a un solo almacén se le está pidiendo ser un almacén de documentos, un motor de búsqueda, una caché y una [base de datos de grafos](https://en.wikipedia.org/wiki/Graph_database) al mismo tiempo, y es mediocre en las cuatro cosas mientras los pedidos y los pagos que de verdad necesitan transacciones relacionales compiten con ellas por la capacidad.

## Contexto y fuerzas

- **Los datos tienen formas distintas.** Los hechos tabulares, los documentos variables, los blobs de clave-valor, el texto para ordenar por relevancia y los grafos de relaciones tienen cada uno almacenes diseñados para ellos.
- **Los patrones de acceso difieren.** Las búsquedas puntuales, la relevancia de texto completo, los recorridos por rangos de tiempo y los recorridos de grafos favorecen índices y motores distintos.
- **Las necesidades de consistencia difieren.** Los pagos necesitan transacciones atómicas; los carritos y las recomendaciones toleran la [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency).
- **Las necesidades de escalado difieren.** Los carritos necesitan escalado horizontal barato de las escrituras; los pedidos necesitan garantías fuertes más que escala.
- **Cada almacén extra cuesta operación.** Los respaldos, las actualizaciones, la supervisión, la seguridad, el conocimiento de guardia y las licencias se multiplican.
- **La consistencia entre almacenes es difícil.** Ninguna transacción abarca una base de datos relacional y un motor de búsqueda.

## Solución

Particiona los datos según cómo se usan, elige un almacén por partición y haz que un almacén sea la fuente de verdad de cada hecho. Los otros almacenes que necesitan los mismos datos los reciben mediante un camino de propagación asíncrono y fiable y se tratan como copias derivadas y reconstruibles.

Los participantes son:

- **Sistemas de registro**: los almacenes dueños de cada tipo de dato. Un hecho tiene exactamente un dueño.
- **Almacenes derivados**: almacenes que guardan proyecciones de datos cuyo dueño está en otro sitio, como un índice de búsqueda construido a partir del catálogo.
- **Camino de propagación**: el mecanismo que mueve los cambios de los sistemas de registro a los almacenes derivados, normalmente una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) o una [Captura de datos de cambios](../captura-de-datos-de-cambios/) que alimenta un registro o una cola.
- **Capa de acceso a datos**: los repositorios o puertos de la aplicación que esconden la API de cada almacén detrás de interfaces orientadas al dominio.

En la tienda, eso podría verse así: los pedidos y los pagos en una base de datos relacional (sistema de registro, con transacciones); el catálogo de productos en un almacén de documentos (sistema de registro del contenido de los productos); el índice de búsqueda derivado del catálogo más los precios; los carritos en un almacén de clave-valor con expiración; y un almacén de grafos derivado del historial de pedidos para las recomendaciones.

Mantén el patrón distinto de sus vecinos. [Base de datos por servicio](../base-de-datos-por-servicio/) trata de la propiedad: cada servicio tiene una base de datos privada. Permite la persistencia políglota, pero cada servicio todavía podría usar el mismo tipo de base de datos. La persistencia políglota trata de la elección de tecnología por carga de trabajo, y también aplica dentro de una sola aplicación. El polo opuesto es la [Base de datos compartida](../base-de-datos-compartida/), donde cada componente usa un solo esquema, y su primo antipatrón es el [Martillo de oro](../martillo-de-oro/), usar un almacén conocido para todo porque es conocido.

## Estructura

```mermaid
flowchart LR
    APP[Shop application]
    APP -->|orders, payments| RDB[(Relational DB: system of record)]
    APP -->|product content| DOC[(Document store: system of record)]
    APP -->|carts with expiry| KV[(Key-value store)]
    APP -->|search queries| SE[(Search engine: derived)]
    RDB -->|outbox / CDC| LOG[[Change log]]
    DOC -->|change stream| LOG
    LOG --> IDX[Indexer]
    IDX --> SE
    LOG --> GB[Graph builder]
    GB --> G[(Graph store: derived)]
```

La aplicación escribe cada hecho en su sistema de registro. Los cambios fluyen por un registro hacia los indexadores que mantienen los almacenes derivados. Las lecturas van al almacén que mejor responda esa pregunta. Si un almacén derivado se pierde o se corrompe, lo reconstruyes repitiendo desde los sistemas de registro.

## Ejemplo

La aplicación depende de puertos estrechos con forma de dominio, uno por almacén. Los casos de uso nunca ven un driver.

```typescript
// Ports: one per store, shaped by the domain, not by the database.
export interface CartStore {
  get(cartId: string): Promise<Cart | undefined>;
  save(cart: Cart, ttlSeconds: number): Promise<void>;
  delete(cartId: string): Promise<void>;
}

export interface CatalogDocuments {
  getMany(productIds: readonly string[]): Promise<Map<string, ProductDocument>>;
}

export interface ProductSearchIndex {
  search(query: string, filters: Record<string, string>, limit: number): Promise<string[]>; // ranked product IDs
  upsert(doc: SearchDocument): Promise<void>;
  remove(productId: string): Promise<void>;
}

export interface OrderDatabase {
  transaction<T>(work: (tx: OrderTx) => Promise<T>): Promise<T>;
}

export interface OrderTx {
  currentPrices(skus: readonly string[]): Promise<Map<string, number>>;
  insertOrder(order: NewOrder): Promise<string>;
  appendOutbox(event: OutboxEvent): Promise<void>;
}

export interface Cart { cartId: string; customerId: string; lines: { sku: string; quantity: number }[] }
export interface ProductDocument { productId: string; title: string; attributes: Record<string, string>; imageUrls: string[] }
export interface SearchDocument { productId: string; title: string; attributes: Record<string, string>; priceCents: number }
export interface NewOrder { customerId: string; lines: { sku: string; quantity: number; unitPriceCents: number }[] }
export interface OutboxEvent { type: string; aggregateId: string; payload: unknown }
```

Hacer un pedido lee el carrito del almacén de clave-valor, luego hace el trabajo que necesita transacciones en la base de datos relacional, incluido un registro en la bandeja de salida para que los otros almacenes se pongan al día.

```typescript
export class CheckoutService {
  constructor(
    private readonly carts: CartStore,
    private readonly orders: OrderDatabase,
  ) {}

  async placeOrder(cartId: string): Promise<string> {
    const cart = await this.carts.get(cartId);
    if (!cart || cart.lines.length === 0) throw new Error("Cart is empty or expired");

    const orderId = await this.orders.transaction(async (tx) => {
      const prices = await tx.currentPrices(cart.lines.map((l) => l.sku));
      const lines = cart.lines.map((l) => {
        const unitPriceCents = prices.get(l.sku);
        if (unitPriceCents === undefined) throw new Error(`SKU ${l.sku} is no longer sold`);
        return { ...l, unitPriceCents };
      });
      const id = await tx.insertOrder({ customerId: cart.customerId, lines });
      await tx.appendOutbox({ type: "OrderPlaced", aggregateId: id, payload: { customerId: cart.customerId, lines } });
      return id;
    });

    // The order is committed. Losing the cart delete is harmless: it expires on its own.
    await this.carts.delete(cartId).catch(() => undefined);
    return orderId;
  }
}
```

Las consultas de búsqueda van al motor de búsqueda para ordenar por relevancia, luego completan el contenido de los productos desde el almacén de documentos, que es la fuente de verdad del contenido.

```typescript
export class ProductSearchService {
  constructor(
    private readonly index: ProductSearchIndex,
    private readonly catalog: CatalogDocuments,
  ) {}

  async search(query: string, filters: Record<string, string>) {
    const ids = await this.index.search(query, filters, 24);
    const docs = await this.catalog.getMany(ids);
    // Keep the search engine's ranking; drop hits whose product was deleted since indexing.
    return ids.flatMap((id) => {
      const doc = docs.get(id);
      return doc ? [doc] : [];
    });
  }
}

// Indexer: consumes catalog and price changes and keeps the derived search index current.
export async function onCatalogChange(
  index: ProductSearchIndex,
  change: { productId: string; deleted: boolean; doc?: ProductDocument; priceCents?: number },
): Promise<void> {
  if (change.deleted || !change.doc || change.priceCents === undefined) {
    await index.remove(change.productId);
    return;
  }
  await index.upsert({
    productId: change.productId,
    title: change.doc.title,
    attributes: change.doc.attributes,
    priceCents: change.priceCents,
  });
}
```

Cada almacén hace aquello en lo que es bueno. La base de datos relacional gestiona la transacción que debe ser atómica. El almacén de clave-valor absorbe el ir y venir de los carritos con expiración integrada. El motor de búsqueda ordena por relevancia. El almacén de documentos guarda el contenido flexible de los productos. La bandeja de salida y el indexador hacen del índice de búsqueda una copia derivada y reconstruible en lugar de una segunda fuente de verdad.

## Cuándo usarlo

- Partes distintas de tus datos tienen formas o patrones de acceso claramente diferentes, y un solo almacén está atendiendo mal a algunas de ellas.
- Una carga de trabajo necesita una capacidad de la que carece tu base de datos principal o que hace mal: relevancia de texto completo, recorrido de grafos, compresión de series de tiempo, rendimiento de escritura muy alto con expiración.
- Puedes nombrar un solo sistema de registro para cada hecho y construir una propagación fiable hacia los almacenes derivados.
- Tu equipo, o un proveedor de servicios gestionados, puede operar con competencia los almacenes adicionales, incluidos los respaldos y las actualizaciones.
- Los servicios ya son dueños de sus datos (por ejemplo, bajo [Base de datos por servicio](../base-de-datos-por-servicio/)), así que cada uno puede elegir su almacén de forma independiente.

## Cuándo no usarlo

- Tu base de datos actual soporta la carga de trabajo con un ajuste razonable. Las bases de datos relacionales modernas también ofrecen columnas JSON, búsqueda de texto completo y extensiones que pueden bastar.
- El equipo es pequeño y no tiene capacidad para operar, asegurar y supervisar varias tecnologías de datos.
- Los datos necesitan consistencia fuerte entre lo que se volverían almacenes separados. Dividirlos te obliga a una compensación al estilo [Saga](../saga/) donde antes bastaba una transacción.
- Eliges los almacenes por moda o por el currículum, sin un patrón de acceso específico en el que falle el almacén actual.
- Una [base de datos multimodelo](https://en.wikipedia.org/wiki/Multi-model_database) o una sola plataforma gestionada cubre los modelos necesarios con una sola huella operativa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada carga de trabajo obtiene un almacén adecuado a su modelo y patrón de acceso | Más tecnologías que aprender, operar, asegurar, respaldar y pagar |
| Los datos calientes y de poco valor (carritos, sesiones) dejan de competir con las transacciones críticas | No hay transacciones atómicas entre almacenes; la consistencia se vuelve eventual |
| Los almacenes pueden escalar de forma independiente | Los pipelines de sincronización son componentes nuevos y propensos a fallar |
| Las capacidades especializadas (ordenar por relevancia, recorrer grafos) se vuelven prácticas | Los datos se duplican, así que debes decidir y hacer cumplir qué copia gana |
| Los almacenes derivados pueden reconstruirse o reemplazarse sin tocar la fuente | La depuración abarca varios sistemas, con herramientas y lenguajes de consulta distintos |

La tensión central está entre el ajuste y la simplicidad operativa. Cada almacén nuevo mejora una carga de trabajo y hace que todo el sistema sea más difícil de operar y de razonar. Agrega almacenes uno a la vez, cada uno para un problema concreto que hayas medido, e insiste en dos reglas: cada hecho tiene un solo sistema de registro, y cada almacén derivado puede reconstruirse a partir de las fuentes. Con esas reglas, la persistencia políglota es una arquitectura deliberada. Sin ellas, se vuelve un conjunto de bases de datos que poco a poco discrepan.

## Notas de implementación

- **Evita las escrituras dobles.** Escribir en la base de datos relacional y luego en el motor de búsqueda desde la misma solicitud los deja inconsistentes cada vez que falla la segunda escritura. Usa una bandeja de salida o [Captura de datos de cambios](../captura-de-datos-de-cambios/) en su lugar.
- **Haz reconstruibles los almacenes derivados.** Mantén un proceso de relleno documentado y probado que reindexe desde la fuente; lo necesitarás después de cambios de mapeo e incidentes.
- **Haz idempotentes a los consumidores.** La propagación volverá a entregar; los upserts por ID con revisiones de versión resuelven eso.
- **Expón con honestidad la desactualización.** Si los resultados de búsqueda pueden ir unos segundos detrás del catálogo, completa los datos desde la fuente de verdad antes de mostrar los precios, como hace el ejemplo con el contenido de los productos.
- **Esconde los almacenes detrás de puertos.** Las interfaces con forma de dominio mantienen legibles los casos de uso y hacen posible reemplazar un almacén después.
- **Estandariza la operación.** Usa servicios gestionados donde puedas, y mantén consistentes entre almacenes los respaldos, las métricas y las alertas.
- **Cuidado con la [Dependencia del proveedor](../dependencia-del-proveedor/)**, sobre todo con los almacenes gestionados propietarios cuyos lenguajes de consulta y funciones no tienen equivalente en otro sitio.

## Usos conocidos

- La entrada de bliki de Martin Fowler de 2011 esboza la aplicación web de una tienda hipotética que reparte las sesiones, los carritos de compra, el catálogo de productos, los datos financieros y las recomendaciones entre distintos tipos de almacenes, mientras advierte a quienes leen que no traten las elecciones específicas de tecnología como recomendaciones.
- Muchos sistemas de comercio electrónico y de medios combinan una base de datos transaccional primaria con Elasticsearch u OpenSearch para la búsqueda, alimentados por eventos de cambio.
- La guía del Azure Architecture Center de Microsoft sobre los modelos de datos describe cómo elegir entre almacenes relacionales, de clave-valor, de documentos, de grafos, de series de tiempo y de búsqueda según la carga de trabajo.
- Las arquitecturas de microservicios que siguen [Base de datos por servicio](../base-de-datos-por-servicio/) con frecuencia terminan siendo políglotas, ya que cada servicio elige el almacén que le encaja.

## Patrones relacionados

- [Base de datos por servicio](../base-de-datos-por-servicio/): le da a cada servicio un almacén privado; a menudo es la precondición organizacional de la persistencia políglota.
- [Base de datos compartida](../base-de-datos-compartida/): la elección opuesta, un solo esquema para todos los componentes.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): transmite los cambios de un sistema de registro a los almacenes derivados.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): publica los cambios de forma fiable junto con una transacción local.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): modelos de lectura separados, a menudo alojados en almacenes distintos del modelo de escritura.
- [Desnormalización](../desnormalización/): los almacenes derivados normalmente guardan copias desnormalizadas con la forma de sus consultas.
- [Saga](../saga/): coordina las transacciones de negocio que ahora abarcan almacenes sin una transacción compartida.
- [Martillo de oro](../martillo-de-oro/): el antipatrón de usar una herramienta conocida, o una base de datos, para cada problema.

## Referencias y lecturas adicionales

- Pramod J. Sadalage y Martin Fowler, *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*, Addison-Wesley, 2012. <https://martinfowler.com/books/nosql.html>
- Martin Fowler, «PolyglotPersistence», martinfowler.com, 2011. <https://martinfowler.com/bliki/PolyglotPersistence.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 12 trata cómo derivar datos entre almacenes especializados. <https://dataintensive.net/>
- Chris Richardson, «Pattern: Database per service», microservices.io. <https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018.
- Microsoft, «Understand data models», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/technology-choices/understand-data-store-models>
- Martin Kleppmann, «Turning the database inside-out with Apache Samza», blog de Confluent, 2015. <https://www.confluent.io/blog/turning-the-database-inside-out-with-apache-samza/>
- Wikipedia, «Polyglot persistence». <https://en.wikipedia.org/wiki/Polyglot_persistence>
