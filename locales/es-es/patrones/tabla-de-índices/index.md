---
title: Tabla de índices
slug: tabla-de-índices
category: cloud
kind: pattern
summary: Construye tus propios índices secundarios como tablas extra indexadas por los campos que consultas, para que un almacén de datos que solo busca por clave primaria pueda responder otras consultas de forma eficiente.
aliases:
  - Tabla de índice secundario
  - Tabla de búsqueda
  - Tabla de índice invertido
  - Index Table
  - Secondary index table
  - Lookup table
  - Inverted index table
tags:
  - cloud
  - data
  - nosql
  - query-performance
related:
  - vista-materializada
  - fragmentación
  - desnormalización
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - captura-de-datos-de-cambios
  - caché-lateral
---
# Tabla de índices

## Resumen

Una tabla de índices es una tabla que mantienes tú mismo, cuya clave es un campo por el que necesitas buscar y cuyo valor apunta a (o copia) los registros que tienen ese valor del campo. Le da a un almacén que solo puede buscar cosas por clave primaria, como muchos almacenes clave-valor y de columnas anchas, un camino rápido para otras consultas. Lo pagas con escrituras extra, almacenamiento extra y el trabajo de mantener el índice consistente con los datos.

## También conocido como

Tabla de índice secundario (secondary index table), tabla de búsqueda (lookup table), tabla de índice invertido (inverted index table). La documentación de las bases de datos a menudo llama al equivalente integrado «índice secundario global», que es la misma idea mantenida por la base de datos por ti.

## Intención

Hacer rápidas las consultas sobre campos que no son clave en almacenes de datos que no admiten [índices secundarios](https://en.wikipedia.org/wiki/Database_index#Secondary_index), o que los admiten solo dentro de una partición, manteniendo tablas separadas indexadas por los campos que usan esas consultas.

## Problema

Una tienda de abarrotes en línea guarda su historial de pedidos en un [almacén clave-valor](https://en.wikipedia.org/wiki/Key%E2%80%93value_database) particionado por ID de pedido. Buscar el pedido `ord_7f3a...` es una lectura de un solo dígito de milisegundos, sin importar cuántos miles de millones de pedidos haya. Esa fue toda la razón para elegir el almacén.

Luego producto pide tres pantallas nuevas. Los clientes quieren «mis pedidos», que necesita cada pedido de un ID de cliente. Los agentes de soporte quieren encontrar un pedido por el código de rastreo del repartidor. Operaciones quiere cada pedido en estatus `picking` en una tienda dada, para equilibrar al personal. Ninguna de estas consultas usa el ID del pedido. La única respuesta del almacén es un escaneo completo de todas las particiones, que tarda minutos y cuesta dinero en cada llamada. Ejecutarlo desde una página de cara a los clientes está fuera de discusión.

Una base de datos relacional agregaría un índice y seguiría adelante. Este almacén no puede, o solo puede indexar dentro de una partición, lo que no ayuda cuando los pedidos de un cliente están repartidos en miles de particiones.

## Contexto y fuerzas

- **El acceso por clave primaria es rápido y escalable; todo lo demás es un escaneo.** Ese es el trato que hiciste cuando elegiste un almacén clave-valor particionado.
- **Los patrones de lectura son conocidos y repetidos.** «Pedidos por cliente» se ejecuta millones de veces al día con la misma forma.
- **Las escrituras se multiplican.** Cada índice que agregas convierte una escritura en varias.
- **La consistencia entre tablas no es gratis.** La mayoría de los almacenes particionados no pueden actualizar dos claves de forma atómica, o pueden hacerlo solo dentro de una partición.
- **El almacenamiento es barato; los escaneos no.** Duplicar algunos datos para evitar escaneos normalmente es un buen trato, hasta que los duplicados se desincronizan.
- **Las necesidades de consulta cambian.** Cada nueva forma de consulta puede necesitar un índice nuevo, que debe rellenarse a partir de los datos existentes.

## Solución

Para cada campo por el que necesitas consultar, crea una tabla de índices cuya clave sea el valor de ese campo (o una combinación de él con algo que haga la clave única y ordenable) y cuyas entradas identifiquen los registros que coinciden. Luego consulta primero la tabla de índices, y obtén los registros completos de la tabla principal si hace falta.

Hay tres formas comunes de una entrada de índice:

- **Solo la clave (normalizada)**: la entrada guarda solo la clave primaria del registro principal. La más pequeña y la más fácil de mantener correcta, pero cada consulta necesita una segunda búsqueda por resultado.
- **Totalmente desnormalizada**: la entrada guarda una copia completa del registro. Una búsqueda responde la consulta, pero cada actualización del registro debe actualizar cada copia. Esto es la [Desnormalización](../desnormalización/) aplicada a la indexación.
- **Parcialmente desnormalizada**: la entrada guarda la clave primaria más los campos que muestra la consulta más común (para «mis pedidos»: fecha, total, estatus). La mayoría de las consultas se responden desde el índice; la página de detalle obtiene el registro completo.

Los participantes son:

- **Tabla principal**: el sistema de registro, indexado por clave primaria.
- **Tablas de índices**: una por camino de acceso, indexadas por el campo indexado, a menudo con una clave de ordenamiento como una marca de tiempo para que funcionen las consultas por rango.
- **Mantenedor del índice**: código de aplicación, un trigger de la base de datos o un consumidor de [Captura de datos de cambios](../captura-de-datos-de-cambios/) que actualiza las tablas de índices cuando cambia la tabla principal.
- **Código de consulta**: lee el índice y luego, de forma opcional, resuelve los registros desde la tabla principal.

La tabla de índices es una herramienta más estrecha que la [Vista materializada](../vista-materializada/). Una vista materializada precalcula el *resultado* de una consulta, a menudo agregando o uniendo datos. Una tabla de índices solo mapea un valor de campo a los registros que lo tienen. Las tablas de índices también son una forma común de localizar datos en un esquema de [Fragmentación](../fragmentación/), donde una tabla de búsqueda mapea una clave a su fragmento.

## Estructura

```mermaid
flowchart LR
    W[Write path] --> M[(Orders<br/>key: orderId)]
    W --> I1[(OrdersByCustomer<br/>key: customerId + placedAt)]
    W --> I2[(OrdersByTrackingCode<br/>key: trackingCode)]
    Q1[My orders query] --> I1
    Q2[Support lookup] --> I2
    I1 -.orderId.-> M
    I2 -.orderId.-> M
```

Las escrituras van a la tabla principal y a cada tabla de índices. La consulta de «mis pedidos» lee un rango de `OrdersByCustomer`, ya ordenado por tiempo, y obtiene suficientes datos de resumen para mostrar la lista sin tocar la tabla principal. La búsqueda de soporte lee una entrada de `OrdersByTrackingCode` y luego obtiene el pedido completo por su clave.

## Ejemplo

El repositorio de abajo mantiene un índice parcialmente desnormalizado de «pedidos por cliente» y un índice de solo clave de «pedidos por código de rastreo» encima de una interfaz clave-valor genérica. Escribe primero el registro principal, luego los índices, y al leer verifica los aciertos del índice contra la tabla principal, para que una entrada de índice desactualizada o huérfana nunca muestre datos incorrectos.

```typescript
interface KeyValueStore {
  get<T>(table: string, key: string): Promise<T | undefined>;
  put<T>(table: string, key: string, value: T): Promise<void>;
  delete(table: string, key: string): Promise<void>;
  // Range read over keys that start with prefix, in key order.
  query<T>(table: string, prefix: string, options: { limit: number; descending?: boolean }): Promise<Array<{ key: string; value: T }>>;
}

type OrderStatus = "placed" | "picking" | "out-for-delivery" | "delivered" | "canceled";

interface Order {
  id: string;
  customerId: string;
  storeId: string;
  status: OrderStatus;
  trackingCode: string | null;
  placedAt: string;               // ISO 8601, sorts lexicographically
  lines: Array<{ sku: string; quantity: number; priceCents: number }>;
  totalCents: number;
  version: number;
}

// Partially denormalized: enough to render the "my orders" list.
interface CustomerOrderEntry { orderId: string; placedAt: string; status: OrderStatus; totalCents: number; version: number }

const customerKey = (o: Pick<Order, "customerId" | "placedAt" | "id">) => `${o.customerId}#${o.placedAt}#${o.id}`;

export class OrderRepository {
  constructor(private readonly kv: KeyValueStore) {}

  async save(order: Order): Promise<void> {
    const previous = await this.kv.get<Order>("orders", order.id);

    // 1. Main table first: it is the source of truth.
    await this.kv.put("orders", order.id, order);

    // 2. Then the indexes. A crash between steps leaves a missing or stale entry, never a wrong order.
    await this.kv.put<CustomerOrderEntry>("orders_by_customer", customerKey(order), {
      orderId: order.id,
      placedAt: order.placedAt,
      status: order.status,
      totalCents: order.totalCents,
      version: order.version,
    });

    if (previous?.trackingCode && previous.trackingCode !== order.trackingCode) {
      await this.kv.delete("orders_by_tracking", previous.trackingCode);
    }
    if (order.trackingCode) {
      await this.kv.put("orders_by_tracking", order.trackingCode, { orderId: order.id });
    }
  }

  async recentForCustomer(customerId: string, limit = 20): Promise<CustomerOrderEntry[]> {
    const rows = await this.kv.query<CustomerOrderEntry>("orders_by_customer", `${customerId}#`, { limit, descending: true });
    return rows.map((r) => r.value);
  }

  async findByTrackingCode(trackingCode: string): Promise<Order | undefined> {
    const entry = await this.kv.get<{ orderId: string }>("orders_by_tracking", trackingCode);
    if (!entry) return undefined;
    const order = await this.kv.get<Order>("orders", entry.orderId);
    // Verify: the index may point at an order whose code has since changed.
    if (!order || order.trackingCode !== trackingCode) {
      await this.kv.delete("orders_by_tracking", trackingCode); // repair the orphan
      return undefined;
    }
    return order;
  }
}
```

Usándolo desde las dos pantallas:

```typescript
declare const kv: KeyValueStore;
const repo = new OrderRepository(kv);

// Customer app: "My orders", newest first, no main-table reads at all.
const history = await repo.recentForCustomer("cus_2041");
for (const o of history) console.log(o.placedAt.slice(0, 10), o.status, (o.totalCents / 100).toFixed(2));

// Support desk: driver reads out a tracking code.
const order = await repo.findByTrackingCode("TRK-88K2-Q9");
console.log(order ? `${order.id}: ${order.lines.length} lines, ${order.status}` : "no such tracking code");
```

Vale la pena notar dos cosas. La clave del índice de clientes incluye `placedAt`, así que una lectura por rango de prefijo devuelve los pedidos ya ordenados por tiempo, que es como obtienes «los 20 más recientes» sin ordenar en memoria. Y como el estatus en ese índice es una copia desnormalizada, una caída después del paso 1 puede mostrar brevemente «placed» cuando el pedido ya está en «picking». El campo `version` permite que un reconciliador en segundo plano encuentre y arregle esas entradas; para una etiqueta de estatus en una lista de historial, unos segundos de desactualización son aceptables. Para la búsqueda por rastreo, donde los datos incorrectos enviarían a un agente de soporte al pedido equivocado, el código verifica contra la tabla principal cada vez.

## Cuándo usarlo

- Tu almacén de datos ofrece acceso rápido por clave primaria pero no índices secundarios, o solo locales a la partición, y tienes consultas frecuentes sobre otros campos.
- Un número pequeño de caminos de acceso domina tu tráfico de lectura y se conocen de antemano.
- El volumen de lectura en esos caminos es mucho mayor que el volumen de escritura, así que las escrituras extra del índice se pagan solas.
- Necesitas consultas por rango sobre un campo que no es clave (por fecha, por banda de precio) y puedes codificar ese campo en una clave de índice ordenable.
- Necesitas localizar qué fragmento guarda un registro cuando la clave de fragmentación no es lo que tienen quienes llaman.

## Cuándo no usarlo

- Tu base de datos ya proporciona índices secundarios que cubren tus necesidades. Úsalos; la base de datos los mantiene consistentes por ti, a menudo de forma atómica.
- Los datos cambian muy a menudo, sobre todo los campos indexados. Cada cambio se vuelve un borrado y una inserción en cada índice, y la sobrecarga puede superar el ahorro en las lecturas.
- El campo indexado tiene una cardinalidad muy baja, como un booleano o un estatus de cinco valores sobre miles de millones de filas. Cada clave del índice se vuelve una partición caliente que guarda una lista enorme; agrega un segundo componente (ID de tienda, cubeta de fecha) o usa otro enfoque.
- Las consultas son improvisadas e impredecibles, como la exploración de analistas o la búsqueda de texto completo. Usa un almacén analítico o un motor de búsqueda alimentado por la [Captura de datos de cambios](../captura-de-datos-de-cambios/).
- Necesitas una consistencia estricta y atómica entre el registro y su índice y tu almacén no puede proporcionar transacciones de varias claves. Estarás peleando contra el almacén.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Convierte los escaneos completos en lecturas de una sola partición | Cada escritura se vuelve varias escrituras |
| Funciona en almacenes sin soporte de índices secundarios | El índice y la tabla principal pueden divergir sin escrituras atómicas de varias claves |
| Las entradas desnormalizadas pueden responder consultas con una lectura | Los datos duplicados deben actualizarse en cada lugar donde viven |
| Las claves de índice ordenables permiten consultas por rango eficientes | Cada nueva forma de consulta necesita un índice nuevo y un relleno |
| Cada índice puede particionarse según su propio patrón de acceso | Las claves de baja cardinalidad crean particiones calientes |

La tensión central es la velocidad de lectura contra el costo y la corrección de las escrituras. Cada índice hace barata una consulta y cada escritura más cara y más frágil. Mantén pequeño el conjunto de índices y guiado por consultas reales, elige la forma menos desnormalizada que cumpla tu meta de latencia y decide por índice si los lectores deben verificar contra la tabla principal o pueden tolerar una desactualización breve.

## Notas de implementación

- **Ordena las escrituras a propósito.** Escribe primero el registro principal, luego los índices, para que las fallas produzcan entradas faltantes o desactualizadas en lugar de entradas que apuntan a nada. O escribe mediante una bandeja de salida y deja que un consumidor actualice los índices de forma asíncrona.
- **Usa transacciones donde estén disponibles.** Algunos almacenes permiten transacciones de varios elementos dentro de ciertos límites, como las transacciones de DynamoDB o las transacciones de grupos de entidades de Azure Table storage dentro de una partición. Úsalas cuando el índice y el registro puedan compartir una partición o los límites lo permitan.
- **Haz idempotentes las actualizaciones del índice.** Usa claves deterministas para que una actualización reintentada sobrescriba en lugar de duplicar.
- **Reconcilia en segundo plano.** Un proceso periódico que compara las entradas del índice con la tabla principal encuentra los huérfanos y las copias desactualizadas antes que las personas usuarias.
- **Rellena los índices nuevos de forma segura.** Empieza primero con la escritura dual, luego escanea los datos existentes para poblar el índice, luego cambia a los lectores.
- **Evita las claves calientes.** Reparte los valores de baja cardinalidad agregando un sufijo de cubeta y consultando todas las cubetas.
- **Considera las alternativas administradas.** Los índices secundarios globales de DynamoDB y los storage-attached indexes de Cassandra mantienen tablas de índices por ti, normalmente con consistencia eventual.

## Usos conocidos

- Los índices secundarios globales de Amazon DynamoDB son tablas de índices administradas, mantenidas de forma asíncrona por el servicio, con sus propias claves de partición y de ordenamiento.
- La guía de diseño de Azure Table storage de Microsoft describe patrones de índices secundarios dentro de una partición y entre particiones, y un patrón de «entidades de índice» para consultar sobre propiedades que no son clave.
- La guía de modelado de datos de Apache Cassandra favorece las tablas específicas por consulta, que son tablas de índices mantenidas a mano e indexadas por el predicado de la consulta.
- Los motores de búsqueda como Apache Lucene construyen [índices invertidos](https://en.wikipedia.org/wiki/Inverted_index), la misma idea aplicada a cada término de un documento.

## Patrones relacionados

- [Vista materializada](../vista-materializada/): precalcula los resultados de las consultas, incluidos los joins y los agregados; una tabla de índices solo mapea claves a registros.
- [Fragmentación](../fragmentación/): particiona los datos entre almacenes; una tabla de índices tipo búsqueda puede registrar qué fragmento guarda cada clave.
- [Desnormalización](../desnormalización/): copiar datos para acelerar las lecturas, lo que aplican las entradas de índice total y parcialmente desnormalizadas.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): separa los modelos de lectura del modelo de escritura; las tablas de índices son un tipo simple de modelo de lectura.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una forma confiable de mantener actualizadas las tablas de índices a partir del flujo de cambios de la tabla principal.
- [Caché lateral](../caché-lateral/): otra forma de acelerar las lecturas, guardando resultados en caché bajo demanda en lugar de mantener un índice en cada escritura.

## Referencias y lecturas adicionales

- Microsoft, «Index Table pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/index-table>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto y Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014.
- Microsoft, «Design patterns for Azure Table storage», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/storage/tables/table-storage-design-patterns>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 6 analiza la partición de los índices secundarios por documento y por término. <https://dataintensive.net/>
- Amazon Web Services, «Using Global Secondary Indexes in DynamoDB», Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html>
- Microsoft, «Materialized View pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Microsoft, «Sharding pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
- Wikipedia, «Database index». <https://en.wikipedia.org/wiki/Database_index>
