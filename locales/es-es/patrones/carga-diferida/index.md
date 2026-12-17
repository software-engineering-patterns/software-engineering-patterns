---
title: Carga diferida
slug: carga-diferida
category: enterprise-application
kind: pattern
summary: Carga un objeto sin algunos de sus datos relacionados, y trae esos datos de la base de datos solo cuando el código realmente los pide.
aliases:
  - Carga perezosa
  - Carga postergada
  - Lazy Load
  - Lazy Loading
  - Deferred Loading
tags:
  - persistence
  - performance
  - object-relational-mapping
  - orm
related:
  - inicialización-diferida
  - proxy
  - mapeador-de-datos
  - mapa-de-identidad
  - registro-activo
  - mapeo-de-clave-foránea
  - evaluación-perezosa
  - repositorio
---
# Carga diferida

## Resumen

Una carga diferida es un objeto que no contiene todos los datos que necesitas, pero sabe cómo obtenerlos. Cuando cargas un pedido, su cliente y sus líneas todavía no se leen; el pedido tiene un marcador de posición que los trae de la base de datos la primera vez que los usas. Esto mantiene pequeñas las cargas cuando la mayoría de quienes llaman necesitan solo parte del grafo, con el riesgo de muchas consultas pequeñas cuando resulta que quien llama lo necesita todo.

## También conocido como

Carga perezosa (Lazy Loading), carga postergada (Deferred Loading). La documentación de los mapeadores objeto-relacionales (ORM) usa los tres términos para la misma idea.

## Intención

Evitar leer datos de la base de datos hasta que se necesiten, para que cargar un objeto no arrastre todo su grafo de objetos relacionados.

## Problema

Un `Order` hace referencia a un `Customer`, a una lista de objetos `OrderLine`, a una `Address` de envío y a un registro de pago. Un `Customer` hace referencia a todos sus pedidos, cada uno de los cuales hace referencia de vuelta a clientes, líneas, productos y proveedores. En una base de datos, estas son solo claves foráneas. En memoria, son referencias a objetos, y si cargas de forma anticipada cada objeto referenciado, pedir un pedido puede traer una buena parte de la base de datos.

La mayor parte del tiempo no lo necesitas. La pantalla de «cambiar dirección de envío» necesita el pedido y su dirección. La verificación de fraude necesita el pedido y su cliente. La lista de embalaje necesita las líneas. Cargarlo todo para cada caso de uso desperdicia memoria, tiempo de base de datos y ancho de banda de red. Escribir un buscador aparte para cada combinación («pedido con cliente», «pedido con líneas», «pedido con cliente y líneas») reparte las decisiones de carga por toda la base de código y aun así adivina mal.

Quieres que un pedido se pueda cargar de forma barata, y que sus datos relacionados lleguen solo si el código los toca y cuando los toca.

## Contexto y fuerzas

- **Los grafos de objetos están conectados; los subgrafos útiles son pequeños.** Seguir cada referencia de forma anticipada carga mucho más de lo que necesita cualquier caso de uso.
- **Quienes llaman no saben de antemano qué van a tocar.** El código genérico (serializadores, plantillas, métodos de dominio) puede o no seguir una referencia.
- **Cada carga diferida es un viaje de ida y vuelta.** Una consulta pequeña es barata; cientos en un bucle no lo son. Este es el «problema de las consultas N+1»: una consulta para una lista más una por cada elemento.
- **La transparencia compite con la previsibilidad.** Una carga invisible para quien llama es cómoda y hace difícil razonar sobre el rendimiento.
- **Las sesiones terminan.** Una carga diferida necesita una conexión o sesión viva; accederla después de que la sesión se cierra falla.
- **En JavaScript y TypeScript, la E/S es asíncrona.** Un acceso simple a una propiedad no puede bloquearse esperando una consulta, así que la pereza debe aparecer como una `Promise` en algún lado.

## Solución

En lugar de un objeto relacionado completamente cargado, pon un sustituto en el campo. El sustituto sabe cómo cargar los datos reales (normalmente un mapeador y una clave foránea) y lo hace en el primer acceso, y luego conserva el resultado. Martin Fowler describe cuatro formas de construir el sustituto:

- **Inicialización diferida**: el campo empieza vacío y el getter revisa si está vacío y entonces carga. Es simple, y mete código de persistencia en el objeto de dominio. Es la técnica general de [Inicialización diferida](../inicialización-diferida/) aplicada al acceso a la base de datos.
- **Proxy virtual**: un objeto con la misma interfaz que el real que carga el objeto real cuando se llama a cualquier método. Es un [Proxy](../proxy/). Mantiene limpio el dominio, pero el proxy no es el objeto real, lo que confunde las verificaciones de identidad y las pruebas de tipo.
- **Contenedor de valor**: un envoltorio pequeño cuyo método `get` carga y devuelve el valor. El objeto de dominio sabe que contiene algo perezoso, lo cual es explícito y no transparente.
- **Fantasma**: el objeto real, creado solo con su id, que carga el resto de sus propios campos cuando se lee cualquiera de ellos por primera vez. Se preserva la identidad; cada accesor necesita una guarda.

Los participantes son:

- **Dueño**: el objeto con el campo perezoso, como `Order`.
- **Marcador de posición**: el proxy, el contenedor de valor o el fantasma que sustituye a los datos relacionados.
- **Cargador**: el mapeador o la consulta que trae los datos, capturado cuando se carga el dueño.
- **Sesión o conexión**: debe seguir disponible cuando ocurre la carga.

La carga diferida difiere de sus vecinos en su alcance. La [Inicialización diferida](../inicialización-diferida/) es cualquier creación diferida de un valor costoso; la carga diferida es esa idea especializada para el mapeo objeto-relacional, donde lo costoso es una lectura de la base de datos y lo difícil es la identidad, las sesiones y los viajes de ida y vuelta. La [Evaluación perezosa](../evaluación-perezosa/) es una estrategia de evaluación de expresiones a nivel del lenguaje. [Proxy](../proxy/) es el patrón estructural detrás de una de las cuatro implementaciones.

## Estructura

```mermaid
sequenceDiagram
    participant C as Caller
    participant O as Order
    participant H as Value holder
    participant L as Customer loader
    participant D as Database
    C->>O: findRecent()
    Note over O,H: Order built with customer = holder(customerId)
    C->>H: order.customer.load()
    alt not loaded yet
        H->>L: load(customerId)
        L->>D: SELECT ... WHERE id = ANY(ids)
        D-->>L: rows
        L-->>H: Customer
    end
    H-->>C: Customer (cached for later calls)
```

El mapeador construye cada pedido con un contenedor de valor para su cliente en lugar del cliente mismo. La primera llamada a `load` le pide el cliente al cargador; el cargador junta todos los ids pedidos en el mismo tick y los trae en una sola consulta. Las llamadas posteriores devuelven el cliente en caché sin tocar la base de datos.

## Ejemplo

TypeScript no puede ocultar una llamada a la base de datos detrás de una propiedad síncrona, así que la forma honesta es un contenedor de valor que devuelve una promesa. Guarda en caché la promesa en curso, para que quienes llaman de forma concurrente compartan una sola carga, y olvida una carga fallida para que pueda reintentarse.

```typescript
export class Lazy<T> {
  private pending: Promise<T> | undefined;
  private value: { readonly current: T } | undefined;

  constructor(private readonly loader: () => Promise<T>) {}

  static of<T>(value: T): Lazy<T> {
    const lazy = new Lazy(() => Promise.resolve(value));
    lazy.value = { current: value };
    return lazy;
  }

  get isLoaded(): boolean {
    return this.value !== undefined;
  }

  load(): Promise<T> {
    if (this.value) return Promise.resolve(this.value.current);
    this.pending ??= this.loader().then(
      (current) => {
        this.value = { current };
        return current;
      },
      (error: unknown) => {
        this.pending = undefined; // allow a retry
        throw error;
      },
    );
    return this.pending;
  }
}
```

Un cargador ingenuo ejecuta una consulta por pedido. Un cargador por lotes junta cada clave pedida durante el mismo turno del bucle de eventos y las trae juntas, lo que convierte N+1 consultas en 2.

```typescript
export class BatchLoader<K, V> {
  private queue = new Map<K, Array<{ resolve: (v: V | undefined) => void; reject: (e: unknown) => void }>>();

  constructor(private readonly fetchMany: (keys: K[]) => Promise<Map<K, V>>) {}

  load(key: K): Promise<V | undefined> {
    return new Promise((resolve, reject) => {
      if (this.queue.size === 0) queueMicrotask(() => void this.flush());
      const waiters = this.queue.get(key) ?? [];
      waiters.push({ resolve, reject });
      this.queue.set(key, waiters);
    });
  }

  private async flush(): Promise<void> {
    const batch = this.queue;
    this.queue = new Map();
    try {
      const found = await this.fetchMany([...batch.keys()]);
      for (const [key, waiters] of batch) waiters.forEach((w) => w.resolve(found.get(key)));
    } catch (error) {
      for (const waiters of batch.values()) waiters.forEach((w) => w.reject(error));
    }
  }
}
```

El dominio y el mapeador que conecta los marcadores de posición:

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly riskScore: number) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly totalCents: number,
    readonly placedAt: Date,
    readonly customer: Lazy<Customer>,
  ) {}
}

export class OrderMapper {
  private readonly customers: BatchLoader<string, Customer>;

  constructor(private readonly db: Database) {
    this.customers = new BatchLoader(async (ids) => {
      const rows = await db.query<{ id: string; name: string; risk_score: number }>(
        "SELECT id, name, risk_score FROM customers WHERE id = ANY($1)",
        [ids],
      );
      return new Map(rows.map((r) => [r.id, new Customer(r.id, r.name, r.risk_score)]));
    });
  }

  async findPlacedSince(since: Date): Promise<Order[]> {
    const rows = await this.db.query<{ id: string; total_cents: number; placed_at: Date; customer_id: string }>(
      "SELECT id, total_cents, placed_at, customer_id FROM orders WHERE placed_at >= $1 ORDER BY placed_at",
      [since],
    );
    return rows.map(
      (r) =>
        new Order(r.id, r.total_cents, r.placed_at, new Lazy(async () => {
          const customer = await this.customers.load(r.customer_id);
          if (!customer) throw new Error(`Customer ${r.customer_id} missing for order ${r.id}`);
          return customer;
        })),
    );
  }
}
```

Un informe de fraude que necesita los clientes solo de los pedidos de alto valor. Los pedidos pequeños nunca cargan a su cliente, y los grandes comparten una sola consulta por lotes:

```typescript
async function flagRiskyOrders(mapper: OrderMapper, since: Date): Promise<string[]> {
  const orders = await mapper.findPlacedSince(since); // 1 query
  const large = orders.filter((o) => o.totalCents >= 100_000);
  const customers = await Promise.all(large.map((o) => o.customer.load())); // 1 batched query
  return large.filter((_, i) => customers[i].riskScore > 70).map((o) => o.id);
}
```

Si el bucle hubiera esperado `o.customer.load()` pedido por pedido, cada llamada se despacharía por separado y el problema N+1 volvería. El procesamiento por lotes solo ayuda cuando las solicitudes se emiten juntas.

## Cuándo usarlo

- Los datos relacionados son grandes o costosos de cargar y muchos casos de uso no los necesitan: historial de pedidos, archivos adjuntos, pistas de auditoría, columnas de texto grandes.
- Los grafos de objetos están profundamente conectados y la carga anticipada traería mucho más de lo que toca cualquier operación.
- Qué asociaciones se necesitan depende de decisiones en tiempo de ejecución, como una regla que inspecciona al cliente solo en pedidos grandes.
- Puedes agrupar las cargas diferidas en lotes, o la cantidad de objetos por operación es lo bastante pequeña como para que las consultas por objeto sean aceptables.

## Cuándo no usarlo

- Sabes que quien llama necesitará los datos relacionados, por ejemplo una pantalla de lista que muestra el nombre del cliente de cada pedido. Cárgalos de forma anticipada con un join o una consulta por lotes desde el principio.
- Dentro de bucles sobre muchos objetos sin procesamiento por lotes. Ese es el problema N+1 de libro de texto.
- Cuando los objetos sobreviven a su sesión, por ejemplo cuando se serializan en una respuesta de API después de cerrar la conexión. Las cargas diferidas entonces fallan o, peor aún, abren conexiones nuevas en momentos impredecibles.
- A través de una frontera de red donde cada carga es una llamada remota. La latencia se multiplica; trae lo que necesitas en una sola solicitud (consulta [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/)).
- Cuando un SQL predecible y revisable importa más que la comodidad, por ejemplo en rutas de lectura críticas para el rendimiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Carga solo lo que un caso de uso realmente toca | Es fácil causar consultas N+1 sin darse cuenta |
| Mantiene simples los buscadores; sin métodos combinatorios «con X e Y» | El acceso a la base de datos se esconde detrás de accesos a campos de apariencia inocente |
| Menor uso de memoria en grafos grandes y conectados | Las cargas pueden fallar tarde, cuando la sesión o la conexión ya no existen |
| Permite que las decisiones en tiempo de ejecución determinen qué se carga | Los proxies y los fantasmas complican las verificaciones de identidad, igualdad y tipo |
| Puede combinarse con procesamiento por lotes para seguir siendo eficiente | El rendimiento depende de patrones de acceso difíciles de ver en una revisión de código |

La tensión central está entre cargar demasiado y consultar demasiado a menudo. La carga anticipada hace predecible el rendimiento y desperdicia trabajo cuando los datos no se usan; la carga diferida ahorra ese trabajo y convierte un solo join en docenas de viajes de ida y vuelta cuando, después de todo, los datos sí se usan. No hay un valor por defecto universalmente correcto. La respuesta práctica es decidir por caso de uso: diferida por defecto para asociaciones grandes o poco usadas, anticipada (o por lotes) para las consultas específicas que sabes que las van a recorrer, y supervisión que cuente las consultas por solicitud para que una regresión aparezca antes de que la sientan las personas usuarias.

## Notas de implementación

- **Cuenta las consultas en las pruebas.** Una prueba que afirma «este endpoint ejecuta como máximo 3 consultas» detecta pronto las regresiones N+1.
- **Pasa por el mapa de identidad.** Un cliente cargado de forma diferida debe resolverse a través del [Mapa de identidad](../mapa-de-identidad/), o dos pedidos de un mismo cliente obtienen dos objetos cliente.
- **Prefiere marcadores de posición explícitos en TypeScript.** Los contenedores de valor que devuelven promesas hacen visible el coste. Los proxies transparentes construidos con el objeto `Proxy` de JavaScript no pueden hacer que un acceso síncrono a una propiedad espere por E/S.
- **Guarda en caché las promesas en curso, no solo los resultados.** De lo contrario, dos llamadas concurrentes disparan dos cargas.
- **Gestiona a propósito las sesiones cerradas.** Carga lo que necesita una respuesta antes de cerrar la sesión, o falla de forma ruidosa; evita abrir conexiones nuevas en silencio.
- **Conoce los valores por defecto de tu ORM.** Algunos ORMs hacen anticipadas por defecto las asociaciones muchos a uno y diferidas las colecciones; otros te piden activar explícitamente la carga diferida. Lee los valores por defecto antes de afinar.
- **Evita la carga diferida dentro de los serializadores.** Convertir una entidad a JSON toca cada propiedad y puede disparar una cascada de consultas.

## Usos conocidos

- Hibernate y JPA admiten asociaciones diferidas mediante proxies generados y envoltorios de colecciones diferidas, con estrategias de carga configurables por asociación y por consulta.
- Entity Framework Core admite la carga diferida mediante proxies o un servicio de carga diferida inyectado; hay que activarla explícitamente y está documentada junto con la carga anticipada y la explícita.
- SQLAlchemy ofrece varias «técnicas de carga de relaciones», con la carga diferida por select como valor por defecto y opciones como `selectinload` y `joinedload` para la carga anticipada.
- Active Record de Ruby on Rails carga las asociaciones de forma diferida y ofrece `includes`, `preload` y `eager_load` para evitar las consultas N+1.
- La biblioteca DataLoader, muy usada con servidores GraphQL, agrupa en lotes y guarda en caché las cargas diferidas como lo muestra el ejemplo de arriba.

## Patrones relacionados

- [Inicialización diferida](../inicialización-diferida/): la técnica general de diferir la creación; la carga diferida la aplica a la persistencia.
- [Proxy](../proxy/): el proxy virtual es una de las cuatro formas de implementar una carga diferida.
- [Evaluación perezosa](../evaluación-perezosa/): el primo a nivel del lenguaje que difiere la evaluación de expresiones.
- [Mapa de identidad](../mapa-de-identidad/): los objetos cargados de forma diferida deben resolverse a través de él para preservar la identidad.
- [Mapeador de datos](../mapeador-de-datos/): normalmente es el componente que instala los marcadores de posición al construir los objetos.
- [Mapeo de clave foránea](../mapeo-de-clave-foránea/): la clave foránea que guarda un marcador de posición es lo que usa para cargar el objeto relacionado.
- [Registro activo](../registro-activo/): los frameworks construidos sobre él suelen cargar las asociaciones de forma diferida, que es donde las consultas N+1 son más comunes.
- [Repositorio](../repositorio/): un buen lugar para ofrecer opciones explícitas de carga anticipada por caso de uso.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 11 define Lazy Load y sus cuatro variantes: inicialización diferida, proxy virtual, contenedor de valor y fantasma. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Lazy Load», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Proxy, incluido el proxy virtual.
- Microsoft, «Lazy Loading of Related Data», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/querying/related-data/lazy>
- Microsoft, «Efficient Querying», documentación de Entity Framework Core, sobre cómo evitar viajes de ida y vuelta innecesarios. <https://learn.microsoft.com/en-us/ef/core/performance/efficient-querying>
- Documentación de SQLAlchemy, «Relationship Loading Techniques». <https://docs.sqlalchemy.org/en/20/orm/queryguide/relationships.html>
- Ruby on Rails Guides, «Active Record Query Interface», sección sobre la carga anticipada de asociaciones. <https://guides.rubyonrails.org/active_record_querying.html>
- DataLoader, repositorio de código fuente y documentación, GitHub. <https://github.com/graphql/dataloader>
- Wikipedia, «Lazy loading». <https://en.wikipedia.org/wiki/Lazy_loading>
