---
title: Caché de lectura directa
slug: caché-de-lectura-directa
category: data
kind: pattern
summary: Pon una caché frente a un almacén de datos para que quienes llaman solo le pregunten a la caché, y la caché misma cargue desde el almacén las entradas que faltan.
aliases:
  - Caché con carga
  - Caché que se llena sola
  - Read-Through Cache
  - Loading cache
  - Self-populating cache
tags:
  - caching
  - performance
  - data-access
  - scalability
related:
  - caché-lateral
  - caché-de-escritura-directa
  - caché-de-escritura-diferida
  - fusión-de-solicitudes
  - carga-diferida
  - vista-materializada
  - sin-caché
  - base-de-datos-ocupada
---
# Caché de lectura directa

## Resumen

Una caché de lectura directa se coloca entre tu aplicación y un almacén de datos más lento, y es dueña del trabajo de llenarse a sí misma. Quienes llaman le piden una clave a la caché; en un acierto obtienen el valor en caché, y en un fallo la caché llama a un cargador que configuraste, guarda el resultado y lo devuelve. El código de aplicación nunca habla con la base de datos para esas lecturas, así que la política de caché vive en un solo lugar en lugar de repetirse en cada punto de llamada.

## También conocido como

Caché con carga (loading cache, el nombre que usan Caffeine y Guava en el mundo de Java), caché que se llena sola (self-populating cache). Alguna documentación de proveedores simplemente dice «read-through» como una propiedad de un producto de caché en lugar de como nombre de patrón.

## Intención

Hacer que las lecturas en caché se vean como lecturas simples. Sacar la lógica de «revisa la caché, carga ante un fallo, guarda el resultado» de la aplicación y meterla en la caché, para que se escriba una vez, se comporte igual en todas partes y pueda agregar protecciones como colapsar las cargas concurrentes de la misma clave.

## Problema

Imagina un servicio de catálogo de productos para una tienda en línea. Cada página de producto, tarjeta de resultado de búsqueda y línea del carrito necesita los detalles del producto: nombre, precio, imágenes, indicador de inventario. Los detalles viven en una base de datos relacional, y una sola búsqueda de producto une cuatro tablas y tarda unos 15 ms. Las páginas de producto son calientes: unos cuantos miles de productos reciben casi todo el tráfico, y una venta relámpago puede mandar 20 000 solicitudes por segundo a un solo artículo.

El equipo agrega la caché de la forma obvia. En el controlador de productos, alguien escribe «busca en Redis, si falta consulta la base de datos, luego guárdalo en Redis». Un mes después el servicio del carrito necesita los detalles del producto, así que una segunda persona desarrolladora copia ese bloque y cambia un poco el formato de la clave. El widget de recomendaciones recibe una tercera copia con un [tiempo de vida](https://en.wikipedia.org/wiki/Time_to_live) (TTL) distinto. Ahora hay tres formatos de clave para el mismo producto, tres TTL y tres formas de gestionar «producto no encontrado». Cuando empieza una venta relámpago, la entrada de caché del producto destacado expira, y 400 solicitudes concurrentes fallan en el mismo instante y ejecutan todas juntas la consulta de 15 ms. La CPU de la base de datos se dispara y la página de la venta se atasca.

Nada de esto es exótico. La lógica de la [caché](https://en.wikipedia.org/wiki/Cache_(computing)) simplemente estaba dispersa entre quienes llaman, y cada copia tenía sus propios huecos.

## Contexto y fuerzas

- **Las lecturas superan por mucho a las escrituras.** Los detalles de productos, los perfiles de usuario, la configuración y los datos de referencia se leen miles de veces por cada cambio.
- **La fuente es más lenta o más cara que la caché.** Una consulta a la base de datos, una llamada a una API remota o un cómputo cuestan mucho más que una búsqueda en memoria.
- **La consistencia de la política de caché importa.** Los formatos de clave, los TTL y la gestión de los datos faltantes no deberían depender de qué persona desarrolladora escribió el punto de llamada.
- **Los fallos concurrentes son peligrosos.** Cuando una entrada caliente expira, muchos quienes llaman pueden fallar juntos y arrollar la fuente en estampida.
- **Algo de desactualización es aceptable, dentro de límites.** El nombre de un producto puede tener un minuto de antigüedad; el saldo de una cuenta normalmente no.
- **El cargador debe poder expresarse como una función de la clave.** La caché solo puede cargar lo que puede calcular a partir de la clave sola.

## Solución

Dale a la caché un cargador: una función de clave a valor que sabe cómo obtener los datos del sistema de registro. Quienes llaman solo llaman a `cache.get(key)`. La caché revisa su propio almacenamiento; en un acierto devuelve el valor, y en un fallo invoca al cargador, guarda el resultado con un TTL y lo devuelve.

Los participantes son:

- **Cliente**: el código de aplicación que necesita un valor por clave y llama solo a la caché.
- **Caché de lectura directa**: guarda las entradas, decide los aciertos y los fallos, hace cumplir el TTL y los límites de tamaño, y coordina las cargas.
- **Cargador**: la función u objeto que lee un valor del sistema de registro. Se configura una vez, cuando se construye la caché.
- **Sistema de registro**: la base de datos o el servicio dueño de los datos.

Dos refinamientos convierten una caché de lectura directa ingenua en una buena. Primero, **la fusión de cargas**: si una carga para una clave ya está en curso, quienes llaman después esperan la misma promesa en lugar de iniciar la suya. Eso es la [Fusión de solicitudes](../fusión-de-solicitudes/) aplicada dentro de la caché, y elimina la estampida del problema de arriba. Segundo, **la caché negativa**: cuando la fuente indica «no encontrado», recuérdalo durante un tiempo corto, para que un bot que sondea ID de productos inexistentes no pueda convertir cada solicitud en una consulta a la base de datos.

La diferencia con la [Caché lateral](../caché-lateral/) es quién hace el trabajo. En la caché lateral, la aplicación revisa la caché, consulta la base de datos ante un fallo y escribe el resultado de vuelta. En la lectura directa, la aplicación le entrega un cargador a la caché una vez y nunca vuelve a ver el camino del fallo. El flujo de datos es el mismo; la responsabilidad se mueve.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant RC as Read-through cache
    participant L as Loader
    participant DB as System of record
    C->>RC: get(productId)
    alt entry present and fresh
        RC-->>C: cached value
    else miss or expired
        RC->>L: load(productId)
        L->>DB: SELECT ... WHERE id = ?
        DB-->>L: row
        L-->>RC: value
        RC->>RC: store with TTL
        RC-->>C: value
    end
```

El cliente nunca ve el cargador ni la base de datos. En un acierto la caché responde sola. En un fallo delega en el cargador, guarda lo que devuelve y responde. Si un segundo cliente pide la misma clave mientras la carga todavía está en curso, la caché le entrega el mismo resultado pendiente en lugar de volver a llamar al cargador.

## Ejemplo

Esta caché en TypeScript guarda las entradas en memoria con un TTL, desaloja la entrada menos usada recientemente cuando está llena, fusiona las cargas concurrentes, guarda «no encontrado» brevemente y permite que quienes escriben invaliden una clave de forma segura incluso mientras una carga está en curso.

```typescript
export interface CacheLoader<K, V> {
  load(key: K): Promise<V | undefined>;
}

export interface ReadThroughOptions<K> {
  ttlMs: number;
  negativeTtlMs: number; // how long to remember "not found"
  maxEntries: number;
  keyOf: (key: K) => string;
  now?: () => number;
}

interface Entry<V> {
  value: V | undefined;
  expiresAt: number;
}

export class ReadThroughCache<K, V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V | undefined>>();
  private readonly now: () => number;
  readonly stats = { hits: 0, misses: 0, loads: 0 };

  constructor(
    private readonly loader: CacheLoader<K, V>,
    private readonly options: ReadThroughOptions<K>,
  ) {
    this.now = options.now ?? Date.now;
  }

  async get(key: K): Promise<V | undefined> {
    const id = this.options.keyOf(key);
    const entry = this.entries.get(id);
    if (entry && entry.expiresAt > this.now()) {
      this.entries.delete(id); // move to the most recently used position
      this.entries.set(id, entry);
      this.stats.hits++;
      return entry.value;
    }

    this.stats.misses++;
    const pending = this.inFlight.get(id);
    if (pending) return pending;

    this.stats.loads++;
    const load: Promise<V | undefined> = this.loader
      .load(key)
      .then((value) => {
        // Skip the store if the key was invalidated while we were loading.
        if (this.inFlight.get(id) === load) this.store(id, value);
        return value;
      })
      .finally(() => {
        if (this.inFlight.get(id) === load) this.inFlight.delete(id);
      });
    this.inFlight.set(id, load);
    return load;
  }

  invalidate(key: K): void {
    const id = this.options.keyOf(key);
    this.entries.delete(id);
    this.inFlight.delete(id);
  }

  private store(id: string, value: V | undefined): void {
    const ttl = value === undefined ? this.options.negativeTtlMs : this.options.ttlMs;
    this.entries.delete(id);
    this.entries.set(id, { value, expiresAt: this.now() + ttl });
    while (this.entries.size > this.options.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
```

El cargador es el único código que sabe de SQL. Todo lo demás en el servicio le pregunta a la caché.

```typescript
interface Product {
  id: string;
  name: string;
  priceCents: number;
  inStock: boolean;
}

interface Db {
  queryOne<T>(sql: string, params: unknown[]): Promise<T | undefined>;
}

class ProductLoader implements CacheLoader<string, Product> {
  constructor(private readonly db: Db) {}

  load(productId: string): Promise<Product | undefined> {
    return this.db.queryOne<Product>(
      `SELECT p.id, p.name, pr.amount_cents AS "priceCents", s.on_hand > 0 AS "inStock"
         FROM products p
         JOIN prices pr ON pr.product_id = p.id AND pr.currency = 'USD'
         JOIN stock s ON s.product_id = p.id
        WHERE p.id = $1`,
      [productId],
    );
  }
}

export function createProductCache(db: Db) {
  return new ReadThroughCache<string, Product>(new ProductLoader(db), {
    ttlMs: 60_000,
    negativeTtlMs: 5_000,
    maxEntries: 50_000,
    keyOf: (id) => `product:v2:${id}`,
  });
}

// In a request handler:
export async function productPage(products: ReadThroughCache<string, Product>, id: string) {
  const product = await products.get(id);
  if (!product) return { status: 404 as const };
  return { status: 200 as const, body: product };
}
```

Cuando empieza la venta relámpago y 400 solicitudes fallan sobre el mismo producto, `stats.loads` sube en uno, no en 400. El prefijo de clave `product:v2:` existe para que un cambio en la forma de `Product` pueda desplegarse bajo un prefijo nuevo en lugar de leer entradas antiguas e incompatibles.

## Cuándo usarlo

- Los datos se leen mucho con más frecuencia de lo que cambian, y una cantidad acotada de desactualización es aceptable.
- Muchos puntos de llamada leen el mismo tipo de datos por clave, y quieres una sola política de caché para todos.
- Las claves calientes pueden recibir ráfagas de solicitudes concurrentes, así que fusionar las cargas protege la fuente.
- El valor puede calcularse a partir de la clave sola: una búsqueda por ID, una clave de configuración, un fragmento renderizado.
- Usas una biblioteca o un producto de caché que admite cargadores de forma nativa, así que el patrón casi no te cuesta nada.

## Cuándo no usarlo

- Los datos siempre deben estar al día, como los saldos de las cuentas, los recuentos de inventario en el momento de la reserva o las revisiones de permisos después de una revocación.
- Cada lectura es única (informes ad hoc, consultas de una sola vez), así que la tasa de aciertos sería casi cero.
- Cargar necesita un contexto que la clave no lleva, como los permisos de quien llama o un filtro específico de la solicitud. Pon ese contexto en la clave o usa la lógica explícita de la [Caché lateral](../caché-lateral/).
- La fuente ya es lo bastante rápida. Agregar una caché agrega un problema de consistencia sin ninguna ganancia de rendimiento.
- Necesitas que la caché refleje las escrituras de inmediato. Combínala con la [Caché de escritura directa](../caché-de-escritura-directa/) o con invalidación al escribir, o no uses caché.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una sola política de caché en un solo lugar, en lugar de copias en cada punto de llamada | Las lecturas pueden devolver datos desactualizados hasta que expire el TTL o alguien invalide |
| Quienes llaman se mantienen simples: `get(key)` y nada más | La primera solicitud de cada clave todavía paga el coste completo de la carga |
| Hogar natural para la fusión de cargas y la caché negativa | Los errores del cargador salen a la superficie a través de la caché, lo que hace menos obvias los fallos |
| Fácil de cambiar el almacén de respaldo o agregar métricas | La caché debe poder alcanzar la fuente, lo que la acopla al código de acceso a datos |
| Funciona bien tanto con cachés dentro del proceso como remotas | Una caché fría después de un despliegue o un reinicio manda una ráfaga de cargas a la fuente |

La tensión central es la frescura contra la carga. Un TTL largo mantiene tranquila la fuente y alta la tasa de aciertos, y sirve datos más antiguos. Un TTL corto mantiene frescos los datos, y manda más fallos a la base de datos. Elige el TTL por tipo de dato según lo desactualizado que puede estar, no a partir de un valor global por defecto, y combina la lectura directa con invalidación explícita (o un camino de escritura directa) para los datos que las personas usuarias cambian y esperan ver de inmediato.

## Notas de implementación

- **Fusiona las cargas.** Sin eso, una caché de lectura directa tiene el mismo problema de [estampida de caché](https://en.wikipedia.org/wiki/Cache_stampede) que la caché lateral ingenua. Las cachés remotas pueden fusionar por proceso; para protección entre procesos, agrega un candado corto o un comportamiento de «servir desactualizado mientras se revalida».
- **Decide qué hacer cuando falla el cargador.** Normalmente no deberías guardar el error en caché. Algunos sistemas sirven la entrada expirada como una [Alternativa de respaldo](../alternativa-de-respaldo/) cuando la fuente está caída, lo que a menudo es mejor que una página de error.
- **Guarda «no encontrado» en caché, brevemente.** Las entradas negativas con un TTL corto defienden contra la enumeración y contra los errores que piden claves faltantes en un bucle.
- **Versiona tus claves.** Pon una versión del esquema en la clave para que un despliegue que cambia la forma del valor no lea entradas antiguas.
- **Limita el tamaño.** Una caché en memoria sin límite es una fuga de memoria con buenas intenciones. Usa el menos usado recientemente (LRU) o una política de admisión más inteligente.
- **Vigila la tasa de aciertos.** Exporta los aciertos, los fallos y la latencia de carga. Una tasa de aciertos que cae después de un despliegue normalmente significa que cambió un formato de clave.
- **Agrupa las cargas en lotes donde sea posible.** Bibliotecas como Caffeine permiten que un cargador implemente un `loadAll` masivo, así que una página que muestra 40 productos emite una consulta en lugar de 40.
- **Prueba con un reloj inyectable**, como permite la opción `now`, para que las pruebas de expiración no duerman.

## Usos conocidos

- Caffeine y Guava: un `LoadingCache` se construye con un `CacheLoader` y lo llama ante un fallo.
- Ehcache y otras implementaciones de JSR 107 (JCache) admiten la lectura directa mediante un `CacheLoader` configurado.
- Amazon DynamoDB Accelerator (DAX) es una caché de lectura directa y de escritura directa frente a las tablas de DynamoDB: los clientes llaman a DAX con la API de DynamoDB, y DAX obtiene los datos de la tabla ante un fallo.
- Las redes de entrega de contenido se comportan como cachés de lectura directa para HTTP: un fallo en el borde obtiene los datos del origen y guarda la respuesta.
- Las cachés de páginas de los sistemas operativos leen directamente del disco cuando una página de un archivo no está en memoria.

## Patrones relacionados

- [Caché lateral](../caché-lateral/): el mismo flujo de datos, con la aplicación haciendo la carga en lugar de la caché.
- [Caché de escritura directa](../caché-de-escritura-directa/): el compañero del lado de la escritura que actualiza la caché a medida que se escriben los datos, manteniendo frescas las entradas de la lectura directa.
- [Caché de escritura diferida](../caché-de-escritura-diferida/): el compañero asíncrono del lado de la escritura, que cambia durabilidad por latencia de escritura.
- [Fusión de solicitudes](../fusión-de-solicitudes/): la técnica que impide que los fallos concurrentes arrollen la fuente en estampida.
- [Carga diferida](../carga-diferida/): la idea a nivel de objeto de cargar los datos solo cuando se necesitan por primera vez.
- [Vista materializada](../vista-materializada/): precalcula los modelos de lectura por adelantado en lugar de cargar bajo demanda.
- [Base de datos ocupada](../base-de-datos-ocupada/) y [Sin caché](../sin-caché/): los antipatrones que una caché de lectura directa suele corregir.

## Referencias y lecturas adicionales

- Amazon Web Services, «Caching Best Practices». Cubre la caché perezosa, la escritura directa y los TTL. <https://aws.amazon.com/caching/best-practices/>
- Amazon Web Services, «Caching strategies for Memcached», Amazon ElastiCache User Guide. <https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Amazon Web Services, «DAX and DynamoDB consistency models», Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html>
- Microsoft, «Caching guidance», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Microsoft, «Cache-Aside pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Ben Manes, wiki de Caffeine, «Population». <https://github.com/ben-manes/caffeine/wiki/Population>
- Documentación de Ehcache 3.10, «Cache Loaders and Writers». <https://www.ehcache.org/documentation/3.10/writers.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Wikipedia, «Cache (computing)». <https://en.wikipedia.org/wiki/Cache_(computing)>
