---
title: Caché lateral
slug: caché-lateral
category: cloud
kind: pattern
summary: Deja que la aplicación revise primero una caché, cargue desde el almacén de datos ante un fallo y ponga el resultado en la caché, e invalide las entradas en caché cuando cambie los datos subyacentes.
aliases:
  - Caché de carga diferida
  - Caché de consulta lateral
  - Cache-Aside
  - Lazy loading cache
  - Look-aside cache
tags:
  - caching
  - performance
  - data
  - scalability
related:
  - caché-de-lectura-directa
  - caché-de-escritura-directa
  - caché-de-escritura-diferida
  - vista-materializada
  - fusión-de-solicitudes
  - sin-caché
  - carga-diferida
  - base-de-datos-ocupada
---
# Caché lateral

## Resumen

En la caché lateral, la aplicación es dueña de la lógica de caché. Para leer, busca en la caché; ante un acierto usa el valor en caché, y ante un fallo lee el almacén de datos, escribe el valor en la caché y lo devuelve. Para escribir, actualiza el almacén de datos y luego quita (o actualiza) la entrada en caché. La caché nunca le habla a la base de datos por su cuenta; está a un lado del camino de los datos, de donde viene el nombre.

## También conocido como

Caché de carga diferida (lazy loading cache, el término que usa AWS para esta estrategia), caché de consulta lateral (look-aside cache), caché llenada bajo demanda. El nombre de carga diferida se refiere a la caché, no al patrón de carga de objetos [Carga diferida](../carga-diferida/), aunque la idea está relacionada.

## Intención

Mejorar el rendimiento de las lecturas y reducir la carga sobre un almacén de datos manteniendo los datos que se leen con frecuencia en una caché rápida, cargada bajo demanda, con la aplicación controlando qué se guarda en caché, durante cuánto tiempo y cuándo se invalida.

## Problema

La página de producto de una tienda en línea lee el nombre, la descripción, el precio, las imágenes y los atributos del producto de una base de datos relacional. Cada vista de la página ejecuta tres consultas con joins. Con el tráfico normal, la base de datos aguanta. Durante una venta de temporada, el tráfico se triplica, y los mismos pocos cientos de productos populares se leen miles de veces por segundo. El CPU de la base de datos sube al 95 por ciento, las consultas de checkout (que también necesitan la base de datos) empiezan a agotar su tiempo de espera, y el equipo escala la base de datos de forma vertical a un gran coste, por datos que cambian unas cuantas veces al día.

Los datos son de lectura intensiva, rara vez cambian y son los mismos para cada visitante. Leerlos del sistema de registro en cada solicitud es el problema de la [Base de datos ocupada](../base-de-datos-ocupada/) en su forma más simple. Un almacén en memoria como [Redis](https://en.wikipedia.org/wiki/Redis) o [Memcached](https://en.wikipedia.org/wiki/Memcached) podría responder estas lecturas en menos de un milisegundo, pero no sabe cómo consultar la base de datos de productos, y el equipo no quiere acoplar el producto de caché a su esquema.

## Contexto y fuerzas

- **Las lecturas dominan.** Muchos conjuntos de datos se leen mucho con más frecuencia de lo que se escriben.
- **El almacén de datos es el cuello de botella.** Es más lento, más caro de escalar y está compartido con escrituras críticas.
- **Los requisitos de frescura varían.** Las descripciones de productos pueden estar unos minutos desactualizadas; los niveles de existencias y los saldos de cuentas a menudo no.
- **Las cachés no son autoritativas.** Los nodos de caché se reinician, desalojan entradas bajo presión de memoria y pueden no estar disponibles.
- **No todo vale la pena guardarlo en caché.** La mayoría de los datos se leen rara vez; llenar la caché por adelantado desperdicia memoria.
- **La concurrencia crea carreras.** Las lecturas y las escrituras se intercalan, y un orden descuidado de las operaciones deja datos desactualizados en la caché.

## Solución

Pon la lógica de caché en la aplicación (o en una capa de acceso a datos que use), alrededor de una caché que no sabe nada del almacén de datos.

**Camino de lectura**

1. Busca la clave en la caché.
2. Ante un acierto, devuelve el valor en caché.
3. Ante un fallo, lee del almacén de datos, guarda el valor en la caché con una expiración ([tiempo de vida](https://en.wikipedia.org/wiki/Time_to_live), o TTL) y devuélvelo.

**Camino de escritura**

1. Escribe el cambio en el almacén de datos.
2. Borra la entrada en caché, para que la siguiente lectura cargue el valor fresco.

Borrar en lugar de actualizar la entrada en caché es la opción habitual: un borrado es idempotente y barato, y evita escribir un valor calculado a partir de una lectura concurrente posiblemente más antigua.

Los participantes son:

- **Aplicación**: implementa la lógica de cargar ante un fallo e invalidar al escribir.
- **Caché**: un almacén clave-valor rápido con expiración, como Redis o Memcached, que no sabe nada del almacén de datos.
- **Almacén de datos**: el sistema de registro.

La caché lateral es una de varias estrategias de caché, y las diferencias están en quién hace la carga y la escritura. En una [Caché de lectura directa](../caché-de-lectura-directa/), la propia caché carga las entradas faltantes del almacén de datos mediante un cargador configurado, así que la aplicación solo le habla a la caché. En una [Caché de escritura directa](../caché-de-escritura-directa/), las escrituras pasan por la caché, que escribe en el almacén de forma síncrona. En una [Caché de escritura diferida](../caché-de-escritura-diferida/), la caché escribe en el almacén de forma asíncrona más tarde. La caché lateral no necesita nada de la caché más allá de get, set y delete, por eso funciona con cualquier producto de caché y es la opción más común. Una [Vista materializada](../vista-materializada/) es otra cosa: es una proyección precalculada y durable, no una copia transitoria cargada bajo demanda.

## Estructura

```mermaid
sequenceDiagram
    participant A as Application
    participant C as Cache
    participant D as Data store
    A->>C: GET product:v2:SKU-1042
    C-->>A: miss
    A->>D: SELECT product SKU-1042
    D-->>A: row
    A->>C: SET product:v2:SKU-1042 (TTL 10 min)
    Note over A,D: Later, a price change
    A->>D: UPDATE price for SKU-1042
    A->>C: DELETE product:v2:SKU-1042
```

La primera lectura falla y llena la caché; las lecturas siguientes aciertan hasta que la entrada expira o se borra. Un cambio de precio actualiza primero la base de datos, luego borra la entrada, así que la siguiente lectura la vuelve a llenar con el precio nuevo. El TTL es la red de seguridad: si se pierde una invalidación, la desactualización queda acotada por el TTL.

## Ejemplo

El catálogo de abajo envuelve una base de datos y una caché detrás de una pequeña interfaz (adáptala a tu cliente de Redis o Memcached). Agrega los detalles que hacen que la caché lateral funcione en producción: una clave versionada para que un cambio de esquema no lea formas antiguas, fluctuación en el TTL para que las entradas no expiren todas a la vez, caché negativa para los productos que no existen, una alternativa a la base de datos cuando la caché está caída y la fusión de los fallos concurrentes dentro de un proceso.

```typescript
// product-catalog.ts
export interface Product {
  sku: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  imageUrls: string[];
}

export interface CacheClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface ProductDatabase {
  findBySku(sku: string): Promise<Product | null>;
  updatePrice(sku: string, priceCents: number): Promise<void>;
}

interface CacheEntry {
  product: Product | null; // null records "does not exist"
}

export interface CatalogOptions {
  ttlSeconds: number;
  negativeTtlSeconds: number;
  keyVersion: string;
}

const withJitter = (seconds: number) => Math.round(seconds * (0.9 + Math.random() * 0.2));

export class ProductCatalog {
  private readonly inFlight = new Map<string, Promise<Product | null>>();

  constructor(
    private readonly db: ProductDatabase,
    private readonly cache: CacheClient,
    private readonly options: CatalogOptions = { ttlSeconds: 600, negativeTtlSeconds: 30, keyVersion: "v2" },
  ) {}

  async getProduct(sku: string): Promise<Product | null> {
    const key = this.key(sku);
    const cached = await this.readCache(key);
    if (cached !== undefined) return cached;

    // Many requests for one hot key can miss at the same moment; load it once per process.
    const pending = this.inFlight.get(key);
    if (pending) return pending;
    const load = this.loadAndFill(sku, key).finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, load);
    return load;
  }

  async updatePrice(sku: string, priceCents: number): Promise<void> {
    await this.db.updatePrice(sku, priceCents); // the database is the source of truth
    try {
      await this.cache.delete(this.key(sku)); // invalidate; the next read reloads
    } catch (error) {
      console.error(`Cache invalidation failed for ${sku}; stale for up to ${this.options.ttlSeconds}s`, error);
    }
  }

  private key(sku: string): string {
    return `product:${this.options.keyVersion}:${sku}`;
  }

  private async readCache(key: string): Promise<Product | null | undefined> {
    try {
      const raw = await this.cache.get(key);
      return raw === null ? undefined : (JSON.parse(raw) as CacheEntry).product;
    } catch (error) {
      console.warn(`Cache read failed for ${key}; using the database`, error);
      return undefined;
    }
  }

  private async loadAndFill(sku: string, key: string): Promise<Product | null> {
    const product = await this.db.findBySku(sku);
    const ttl = product ? withJitter(this.options.ttlSeconds) : this.options.negativeTtlSeconds;
    const entry: CacheEntry = { product };
    try {
      await this.cache.set(key, JSON.stringify(entry), ttl);
    } catch (error) {
      console.warn(`Cache fill failed for ${key}`, error); // still return the data
    }
    return product;
  }
}
```

Usarlo parece igual que usar cualquier repositorio. Quienes llaman no saben si un valor vino de la caché.

```typescript
// product-page.ts
import { ProductCatalog, type CacheClient, type ProductDatabase } from "./product-catalog.js";

declare const productDb: ProductDatabase; // your SQL access layer
declare const redisCache: CacheClient;    // a thin adapter over your Redis client

const catalog = new ProductCatalog(productDb, redisCache);

export async function handleProductPage(sku: string): Promise<Response> {
  const product = await catalog.getProduct(sku);
  if (!product) return new Response("Not found", { status: 404 });
  return Response.json(product, { headers: { "cache-control": "public, max-age=60" } });
}

export async function handlePriceChange(sku: string, priceCents: number): Promise<void> {
  await catalog.updatePrice(sku, priceCents);
}
```

Los niveles de existencias a propósito no están en `Product`. Cambian con cada pedido y deben ser precisos en el checkout, así que se leen directamente del servicio de inventario. Decidir qué *no* guardar en caché es la mitad del diseño.

## Cuándo usarlo

- Los datos se leen mucho con más frecuencia de lo que se escriben, y los mismos elementos se leen repetidamente.
- El producto de caché ofrece solo get, set y delete, sin soporte integrado de lectura directa ni de escritura directa.
- El patrón de acceso es impredecible, así que cargar bajo demanda es mejor que precargarlo todo.
- Una desactualización breve, acotada por un TTL, es aceptable para el negocio.
- Quieres que el sistema siga funcionando, más despacio, cuando la caché no está disponible.

## Cuándo no usarlo

- Los datos deben ser fuertemente consistentes con el almacén en cada lectura, como los saldos o el inventario reservado en el checkout.
- El conjunto de datos es lo bastante pequeño y estático para cargarse completo en memoria al arrancar; una simple copia dentro del proceso es más simple.
- Las escrituras son tan frecuentes como las lecturas, así que las entradas se invalidan antes de que se reutilicen.
- La caché sirve como almacén de sesiones o almacén primario de datos que no existen en ningún otro sitio; eso no es caché.
- Quieres que la caché sea dueña de la carga para que cada aplicación tenga un comportamiento idéntico; una [Caché de lectura directa](../caché-de-lectura-directa/) centraliza esa lógica.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Funciona con cualquier caché clave-valor; sin integración del lado de la caché | Cada camino de la aplicación debe implementar la lógica correctamente |
| Solo los datos que de verdad se leen ocupan memoria de la caché | Cada primera lectura de un elemento, y cada lectura después de una invalidación, es un fallo lento |
| El sistema se degrada a la velocidad de la base de datos cuando la caché falla | Las carreras entre lecturas y escrituras pueden dejar entradas desactualizadas hasta el TTL |
| La aplicación controla las claves, los TTL y la serialización | La expiración de una clave caliente puede causar una estampida de consultas idénticas a la base de datos |
| Gran reducción de la carga de la base de datos para los datos de lectura intensiva | La lógica de invalidación debe llegar a cada camino de escritura, incluidos los procesos por lotes |

La tensión central está entre la frescura y la carga. Los TTL más largos y una caché más amplia reducen la carga de la base de datos y la latencia, y amplían la ventana en la que las personas usuarias ven datos antiguos. La invalidación estrecha la ventana, pero solo para las escrituras que pasan por código que se acuerda de invalidar. Fija los TTL a partir de lo que el negocio puede tolerar para cada tipo de dato, invalida en cada camino de escritura que controles y trata el TTL como la garantía para los que no controlas.

## Notas de implementación

- **Conoce la carrera de la escritura desactualizada.** Un lector falla y lee la fila antigua; un escritor actualiza la fila y borra la clave; el lector luego escribe el valor antiguo en la caché. El TTL lo acota. El artículo de memcache de Facebook describe los «leases», tokens que permiten que la caché rechace esas escrituras tardías, y el mismo mecanismo estrangula las estampidas.
- **Evita las estampidas.** Cuando una clave caliente expira, muchas solicitudes fallan a la vez. Fusiona los fallos por proceso, como arriba, agrega fluctuación al TTL y, para las claves muy calientes, considera refrescar antes en segundo plano. La técnica general es la [Fusión de solicitudes](../fusión-de-solicitudes/); consulta también [estampida de caché](https://en.wikipedia.org/wiki/Cache_stampede).
- **Guarda brevemente en caché los resultados negativos.** Sin esto, las solicitudes de claves inexistentes siempre golpean la base de datos, lo que los atacantes pueden explotar.
- **Versiona tus claves.** Incluye una versión del esquema en la clave para que un despliegue que cambia la forma en caché no lea entradas antiguas.
- **Prefiere borrar en lugar de escribir al hacer escrituras.** Escribir el valor nuevo desde el escritor arriesga sobrescribir un valor más fresco de un escritor concurrente.
- **Vigila la tasa de aciertos.** Emite los aciertos, los fallos y los errores de llenado. Una tasa de aciertos baja significa que estás pagando por una caché que hace poco.
- **No guardes en caché sin medir.** El fallo opuesto, [Sin caché](../sin-caché/), es real, pero también lo es una caché que agrega latencia e inconsistencia para datos que nunca fueron un cuello de botella.

## Usos conocidos

- Facebook ejecutaba memcached como una «demand-filled look-aside cache» frente a MySQL, borrando las claves después de las escrituras a la base de datos, como describen Nishtala y sus colegas en NSDI 2013.
- AWS documenta esta estrategia para Amazon ElastiCache con el nombre de lazy loading, junto con la escritura directa.
- El Azure Architecture Center la describe como un patrón estándar para Azure Cache for Redis.
- Las anotaciones de caché de Spring Framework (`@Cacheable` y `@CacheEvict`) implementan la caché lateral de forma declarativa alrededor de las llamadas a métodos.

## Patrones relacionados

- [Caché de lectura directa](../caché-de-lectura-directa/): la caché carga por sí misma las entradas faltantes, así que la aplicación solo le habla a la caché.
- [Caché de escritura directa](../caché-de-escritura-directa/): las escrituras pasan por la caché hacia el almacén de forma síncrona, manteniendo fresca la caché al escribir.
- [Caché de escritura diferida](../caché-de-escritura-diferida/): las escrituras se guardan en búfer en la caché y se vacían al almacén después.
- [Vista materializada](../vista-materializada/): un modelo de lectura durable y precalculado en lugar de una copia transitoria bajo demanda.
- [Fusión de solicitudes](../fusión-de-solicitudes/): une las solicitudes idénticas concurrentes, la defensa principal contra las estampidas ante un fallo.
- [Carga diferida](../carga-diferida/): la idea a nivel de objetos de cargar los datos solo cuando se necesitan por primera vez.
- [Sin caché](../sin-caché/): el antipatrón que la caché lateral arregla con más frecuencia.
- [Base de datos ocupada](../base-de-datos-ocupada/): el síntoma que normalmente lleva a agregar una caché.

## Referencias y lecturas adicionales

- Microsoft, «Cache-Aside pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Microsoft, «Caching guidance», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Rajesh Nishtala y colegas, «Scaling Memcache at Facebook», 10th USENIX Symposium on Networked Systems Design and Implementation (NSDI 13), 2013. <https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala>
- Amazon Web Services, «Caching strategies», documentación de Amazon ElastiCache. <https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. <https://dataintensive.net/>
- Wikipedia, «Cache (computing)». <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia, «Cache stampede». <https://en.wikipedia.org/wiki/Cache_stampede>
