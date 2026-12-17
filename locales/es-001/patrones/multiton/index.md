---
title: Multiton
slug: multiton
category: object-oriented-design
kind: pattern
summary: Garantiza exactamente una instancia de una clase por clave y da a quienes llaman un único punto de acceso que devuelve la instancia de una clave, creándola en la primera solicitud.
aliases:
  - Registro de singletons
  - Singleton con clave
  - Registry of Singletons
  - Keyed Singleton
tags:
  - creational
  - instance-control
  - caching
  - global-state
related:
  - singleton
  - peso-ligero
  - pool-de-objetos
  - registro
  - inicialización-diferida
  - mapa-de-identidad
  - inyección-de-dependencias
  - método-de-fábrica
---
# Multiton

## Resumen

El Multiton generaliza el [Singleton](../singleton/) de "una instancia" a "una instancia por clave". Una clase guarda un mapa privado de claves a instancias y expone una búsqueda como `forRegion("eu-west")` que devuelve la instancia existente para esa clave o la crea la primera vez. Cada llamada que pide la misma clave obtiene el mismo objeto, así que los recursos costosos o con estado se comparten en lugar de duplicarse.

## También conocido como

Registro de singletons (Registry of Singletons), Singleton con clave (Keyed Singleton). El [artículo de Wikipedia](https://en.wikipedia.org/wiki/Multiton_pattern) usa "multiton"; algunos textos de Java describen la misma idea como un "registro de singletons", que es también como el libro Design Patterns sugiere que se busquen por nombre los singletons con subclases.

## Intención

Controlar la creación de instancias para que haya como máximo una instancia viva por cada clave en un espacio de claves conocido o en crecimiento, y dar a todo el programa un solo lugar para obtener esa instancia.

## Problema

Tu servicio de pedidos envía a clientes en tres regiones. Cada región tiene su propia base de datos de inventario, y cada cliente de base de datos guarda un pool de conexiones de veinte sockets, una caché de sentencias preparadas y una verificación de salud en segundo plano. Abrir uno es lento (un handshake TLS por socket) y mantener uno es costoso.

La primera versión creaba un cliente dondequiera que se necesitara:

```typescript
async function reserveStock(order: Order): Promise<void> {
  const db = await InventoryDb.connect(regionConfig[order.region]);
  await db.reserve(order.lines);
}
```

Bajo carga, cada solicitud abría un pool nuevo, las bases de datos llegaban a sus límites de conexiones y los temporizadores de verificación de salud se fugaban. Alguien convirtió el cliente en un Singleton, lo que arregló la fuga para una región y rompió las otras dos. Alguien más agregó un `Map<Region, InventoryDb>` a nivel de módulo, y luego un segundo módulo agregó su propio mapa, así que el proceso volvió a tener dos pools por región. Un tercer desarrollador notó que dos primeras solicitudes concurrentes para `"ap-south"` fallaban ambas en el mapa y ambas se conectaban.

Lo que quieres es fácil de decir: un cliente por región, creado la primera vez que alguien lo necesita, compartido por todos después y imposible de construir de cualquier otra forma.

## Contexto y fuerzas

- **Las instancias son costosas o tienen estado.** Las conexiones, las cachés, los buckets de límite de tasa y los descriptores de archivo no deberían duplicarse para el mismo recurso subyacente.
- **La identidad importa por clave.** Dos objetos para la misma moneda, el mismo inquilino o la misma impresora discreparían sobre el estado o desperdiciarían recursos.
- **El espacio de claves es conocido o crece despacio.** Un puñado de regiones, unos cientos de monedas, un conjunto de inquilinos que cambia a diario y no en cada solicitud.
- **Quienes llaman están repartidos por toda la base de código.** Pasar un mapa a todas partes se siente pesado, así que la gente recurre a un punto de acceso global.
- **El acceso global es un pasivo.** Una búsqueda estática es acoplamiento oculto: las pruebas no pueden sustituir falsos con facilidad, y el estado se filtra entre casos de prueba.
- **Puede que las instancias tengan que desaparecer.** Un inquilino se da de baja, una región se vacía; un mapa que crece sin fin es una fuga de memoria disfrazada.
- **La creación puede ser asíncrona y concurrente.** En JavaScript, dos llamadas pueden fallar ambas en la caché antes de que cualquiera haya terminado de crear la instancia.

## Solución

Haz privado el constructor. Guarda un mapa privado y estático de clave a instancia. Expón un accesor estático que busque la clave, cree y guarde la instancia si no la encuentra, y la devuelva. La creación es perezosa ([Inicialización diferida](../inicialización-diferida/)) a menos que el espacio de claves sea un conjunto pequeño y cerrado, en cuyo caso puedes crear todas las instancias por adelantado.

Los participantes son:

- **Clase Multiton**: el tipo cuyas instancias se controlan. Oculta su constructor.
- **Clave**: un valor que identifica una instancia, como un código de región, un código de moneda o un ID de inquilino. Las claves deben tener una igualdad estable (cadenas, números o una forma de cadena canónica de una clave compuesta).
- **Mapa de instancias**: el almacenamiento privado de clave a instancia. En TypeScript, un `Map`, a menudo un `Map<Key, Promise<Instance>>` cuando la creación es asíncrona.
- **Accesor**: el método estático (`for(key)`, `of(code)`, `getInstance(name)`) que devuelve la instancia de una clave.
- **Operaciones opcionales de ciclo de vida**: métodos para liberar una clave o limpiar todas, para el apagado y para las pruebas.

La estructura de datos de fondo es solo un [arreglo asociativo](https://en.wikipedia.org/wiki/Associative_array). Lo que lo vuelve un patrón es la garantía: como nadie más puede llamar al constructor, el mapa es la única fuente de instancias.

## Estructura

```mermaid
classDiagram
    class InventoryDb {
        -instances: Map$
        -constructor(region, pool)
        +forRegion(region)$ Promise~InventoryDb~
        +release(region)$ Promise~void~
        +reserve(lines) Promise~void~
    }
    class Client {
        +placeOrder(order)
    }
    class Pool {
        +query(sql, params)
        +end()
    }
    Client ..> InventoryDb : forRegion(order.region)
    InventoryDb --> Pool : owns one
    InventoryDb --> InventoryDb : instances by key
```

Un cliente llama al accesor estático `forRegion` con una clave. El accesor revisa el mapa privado; si la encuentra devuelve la instancia guardada, y si no, construye una nueva con el constructor privado, la guarda y la devuelve. Cada instancia es dueña de su propio pool. Los clientes nunca ven el mapa ni llaman a `new`.

## Ejemplo

El cliente de inventario de abajo es un Multiton con la región como clave. La creación es asíncrona porque conectarse toma tiempo, así que el mapa guarda promesas: una segunda llamada que llega mientras la primera conexión todavía se está haciendo obtiene la misma promesa en curso en lugar de iniciar otra conexión. Una conexión fallida se quita del mapa para que la siguiente llamada pueda reintentar.

```typescript
type Region = "us-east" | "eu-west" | "ap-south";

interface Pool {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  end(): Promise<void>;
}

interface OrderLine { sku: string; quantity: number }

// Assume this is provided by your database driver.
declare function createPool(connectionString: string, size: number): Promise<Pool>;

const connectionStrings: Record<Region, string> = {
  "us-east": "postgres://inventory.us-east.internal/inv",
  "eu-west": "postgres://inventory.eu-west.internal/inv",
  "ap-south": "postgres://inventory.ap-south.internal/inv",
};

export class InventoryDb {
  static readonly #instances = new Map<Region, Promise<InventoryDb>>();

  private constructor(readonly region: Region, private readonly pool: Pool) {}

  static forRegion(region: Region): Promise<InventoryDb> {
    const existing = InventoryDb.#instances.get(region);
    if (existing) return existing;

    const created = createPool(connectionStrings[region], 20).then(
      (pool) => new InventoryDb(region, pool),
    );
    InventoryDb.#instances.set(region, created);
    // Do not cache failures: drop the entry so a later call can retry.
    created.catch(() => InventoryDb.#instances.delete(region));
    return created;
  }

  static async release(region: Region): Promise<void> {
    const pending = InventoryDb.#instances.get(region);
    InventoryDb.#instances.delete(region);
    const db = await pending?.catch(() => undefined);
    await db?.pool.end();
  }

  static async releaseAll(): Promise<void> {
    await Promise.all([...InventoryDb.#instances.keys()].map((r) => InventoryDb.release(r)));
  }

  async reserve(lines: readonly OrderLine[]): Promise<void> {
    for (const line of lines) {
      const rows = await this.pool.query<{ reserved: boolean }>(
        "UPDATE stock SET on_hand = on_hand - $1 WHERE sku = $2 AND on_hand >= $1 RETURNING true AS reserved",
        [line.quantity, line.sku],
      );
      if (rows.length === 0) throw new Error(`Out of stock in ${this.region}: ${line.sku}`);
    }
  }
}
```

Quienes llaman piden la región que necesitan y nunca administran la conexión:

```typescript
interface Order { id: string; region: Region; lines: OrderLine[] }

async function placeOrder(order: Order): Promise<void> {
  const db = await InventoryDb.forRegion(order.region);
  await db.reserve(order.lines);
}

// Two concurrent first requests for the same region share one connect.
const [a, b] = await Promise.all([
  InventoryDb.forRegion("eu-west"),
  InventoryDb.forRegion("eu-west"),
]);
console.log(a === b); // true

// On shutdown, close every pool that was opened.
process.once("SIGTERM", () => void InventoryDb.releaseAll());
```

Cuando el espacio de claves es pequeño y cerrado, un Multiton puede crear todas las instancias de forma anticipada y hacer segura la comparación por identidad. Un tipo de moneda es el caso clásico: `Currency.of("USD") === Currency.of("USD")` se cumple, así que puedes comparar monedas con `===` y usarlas como claves de mapa.

```typescript
export class Currency {
  static readonly #byCode = new Map<string, Currency>();

  private constructor(readonly code: string, readonly minorUnits: number) {}

  static {
    for (const [code, minor] of [["USD", 2], ["EUR", 2], ["JPY", 0], ["KWD", 3]] as const) {
      Currency.#byCode.set(code, new Currency(code, minor));
    }
  }

  static of(code: string): Currency {
    const currency = Currency.#byCode.get(code.toUpperCase());
    if (!currency) throw new RangeError(`Unsupported currency: ${code}`);
    return currency;
  }
}

const price = { amountMinor: 1_999, currency: Currency.of("usd") };
console.log(price.currency === Currency.of("USD")); // true
```

Una nota sobre las pruebas: como ambas clases guardan estado estático, las pruebas que las tocan deben reiniciarlo. `releaseAll()` en un gancho `afterEach` mantiene independientes las pruebas de inventario, pero nada permite que una prueba inyecte un pool falso. Esa limitación es la razón principal para leer las ventajas y desventajas de abajo antes de elegir este patrón.

## Cuándo usarlo

- Necesitas como máximo un objeto por recurso externo (un cliente por shard de base de datos, un limitador de tasa por clave de API, un driver de impresora por dispositivo) y crear duplicados desperdiciaría recursos o corrompería el estado.
- Un tipo de valor tiene un conjunto pequeño y cerrado de miembros y la comparación por identidad es útil, como con monedas, unidades de medida o métodos HTTP.
- Las instancias son costosas de crear y se piden repetidamente con la misma clave desde partes no relacionadas de un programa.
- Estás escribiendo una biblioteca y las instancias deben compartirse entre llamadores que no pueden coordinarse, como con los loggers con nombre.
- Las primeras solicitudes concurrentes no deben crear duplicados, y quieres que esa regla se haga cumplir en un solo lugar.

## Cuándo no usarlo

- Solo existe una instancia, siempre. Usa el [Singleton](../singleton/), o mejor, crea un objeto al arrancar y pásalo.
- La aplicación puede ser dueña de las instancias. Un mapa construido al arrancar y entregado a quienes lo consumen mediante [Inyección de dependencias](../inyección-de-dependencias/) da el mismo compartir sin estado estático y es mucho más fácil de probar.
- El espacio de claves no tiene límite o lo determina la entrada del usuario (IDs de sesión, IDs de solicitud). El mapa crece para siempre; usa una caché con desalojo o un [Pool de objetos](../pool-de-objetos/).
- Quieres compartir estado intrínseco inmutable entre muchos objetos ligeros. Eso es el [Peso ligero](../peso-ligero/), que normalmente vive detrás de una fábrica y no necesita un punto de acceso global.
- Necesitas un objeto en memoria por fila de base de datos dentro de una unidad de trabajo. Eso es un [Mapa de identidad](../mapa-de-identidad/), con alcance de sesión en lugar de proceso.
- Las instancias deben ser intercambiables y reciclarse en lugar de identificarse por clave. Eso es un [Pool de objetos](../pool-de-objetos/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Exactamente una instancia por clave, garantizada por la clase misma | Estado global y estático: acoplamiento oculto entre cada llamador y la clase |
| La creación perezosa significa que solo pagas por las claves que se usan | Las pruebas no pueden sustituir un falso sin ganchos adicionales, y el estado se filtra entre pruebas |
| La comparación por identidad (`===`) es válida para instancias de la misma clave | El mapa puede crecer sin límite y fugar memoria y recursos |
| Un solo lugar para manejar la concurrencia, los reintentos y el apagado | La vida útil es la del proceso a menos que construyas lógica de liberación |
| Quienes llaman no necesitan cableado; cualquier módulo puede obtener una instancia | Las dependencias son invisibles en las firmas de los constructores, lo que perjudica la legibilidad |

La tensión central está entre compartir con comodidad y la propiedad explícita. Un Multiton hace que compartir no cueste nada porque cualquier código puede llamar al accesor, y esa misma comodidad es lo que vuelve invisible la dependencia y global el estado. Si tu aplicación tiene una ruta de arranque clara, construye ahí el mapa por clave y pásalo al código que lo necesita; conservas la garantía de uno por clave sin el accesor estático. Reserva el Multiton clásico para bibliotecas y conjuntos cerrados de valores, donde no hay una raíz de composición que sea dueña de las instancias.

## Notas de implementación

- **Guarda promesas para la creación asíncrona.** Guardar la instancia solo después del `await` deja que las llamadas concurrentes creen duplicados. Guardar la promesa de inmediato cierra esa ventana. Quita las promesas rechazadas para que una falla transitoria no quede guardada para siempre.
- **Normaliza las claves.** `"usd"` y `"USD"` deberían corresponder a una sola instancia. Para claves compuestas, construye una cadena canónica (`${tenantId}:${region}`) porque el `Map` de JavaScript compara las claves de objeto por referencia.
- **Planea la liberación.** Ofrece `release(key)` y `releaseAll()` para dar de baja inquilinos, para el apagado ordenado y para las pruebas. Para cachés de instancias que se pueden recrear, un mapa de [referencias débiles](https://en.wikipedia.org/wiki/Weak_reference) (`WeakRef` más `FinalizationRegistry`) permite recolectar las instancias sin usar, aunque el momento de la recolección no está garantizado.
- **Cuidado con la duplicación de módulos.** En Node.js, dos copias de un paquete en `node_modules`, o un módulo cargado tanto como ESM como CommonJS, te dan dos mapas y dos instancias "únicas" por clave. Si eso importa, ancla el mapa en `globalThis` bajo una clave `Symbol.for`.
- **Los entornos multihilo necesitan bloqueo.** En Java o C#, usa un mapa concurrente con una operación atómica de calcular si falta (`ConcurrentHashMap.computeIfAbsent`, `ConcurrentDictionary.GetOrAdd` con valores `Lazy<T>`) en lugar de verificar y luego insertar.
- **Oculta el Multiton detrás de una interfaz para poder probarlo.** Quienes lo consumen pueden depender de una función `(region: Region) => Promise<Inventory>` que se conecta a `InventoryDb.forRegion` en producción y a un falso en memoria en las pruebas. Esa pequeña costura elimina la mayor parte del dolor de las pruebas.
- **No lo confundas con una caché.** Una caché puede entregar instancias distintas con el tiempo a medida que las entradas expiran; un Multiton promete la misma instancia durante la vida de la clave.

## Usos conocidos

- `java.util.Currency.getInstance` de Java devuelve un objeto `Currency` por código ISO 4217; su documentación indica que nunca hay más de una instancia para una moneda dada.
- `logging.getLogger(name)` de Python devuelve el mismo objeto logger en cada llamada con el mismo nombre, que es como módulos separados comparten la configuración de logging.
- `java.util.logging.Logger.getLogger(name)` de Java y la familia `LoggerFactory.getLogger` de SLF4J siguen el mismo enfoque de instancias con nombre.
- Los tipos `enum` de Java son un Multiton en tiempo de compilación: un conjunto fijo de instancias, una por constante, que se buscan por nombre con `valueOf`.

## Patrones relacionados

- [Singleton](../singleton/): el caso especial con una sola clave. El Multiton hereda todas las preocupaciones de estado global del Singleton.
- [Peso ligero](../peso-ligero/): también comparte instancias por clave, pero para reducir la memoria de muchos objetos inmutables de grano fino; la fábrica es un detalle de implementación, no un punto de acceso global.
- [Pool de objetos](../pool-de-objetos/): administra varias instancias intercambiables que se piden prestadas y se devuelven; el Multiton administra instancias distintas identificadas por clave.
- [Registro](../registro/): un objeto bien conocido para encontrar otros objetos; un Multiton es un registro que además es dueño de la creación de sus entradas.
- [Inicialización diferida](../inicialización-diferida/): la forma habitual en que un Multiton crea cada instancia en la primera solicitud.
- [Mapa de identidad](../mapa-de-identidad/): un objeto en memoria por identidad de base de datos, con alcance de una unidad de trabajo en lugar de todo el proceso.
- [Inyección de dependencias](../inyección-de-dependencias/): la alternativa habitual; un mapa por clave inyectado da el mismo compartir sin acceso estático.
- [Método de fábrica](../método-de-fábrica/): el accesor es un método de fábrica que a veces devuelve un objeto existente en lugar de uno nuevo.

## Referencias y lecturas adicionales

- Wikipedia, "Multiton pattern". <https://en.wikipedia.org/wiki/Multiton_pattern>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada de Singleton discute un registro de singletons que se buscan por nombre, la raíz de este patrón.
- Wikipedia, "Singleton pattern". <https://en.wikipedia.org/wiki/Singleton_pattern>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Trata los métodos de fábrica estáticos que controlan las instancias y los tipos enum como un conjunto fijo de instancias.
- Oracle, documentación de la API de Java SE 21, "Currency". <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Currency.html>
- Python Software Foundation, "logging: Logging facility for Python". <https://docs.python.org/3/library/logging.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Ver "Registry" e "Identity Map". <https://martinfowler.com/eaaCatalog/registry.html>
- Mark Seemann y Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. Explica por qué el acceso estático ambiental es un problema y cómo administrar las vidas útiles de forma explícita. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
