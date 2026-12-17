---
title: Singleton
slug: singleton
category: object-oriented-design
kind: pattern
summary: Garantiza que una clase tenga exactamente una instancia y da al programa una forma conocida de llegar a ella, normalmente a costa de un estado global oculto.
aliases:
  - Instancia única
  - Singleton
tags:
  - gof
  - creational
  - global-state
  - lifecycle
related:
  - multiton
  - inyección-de-dependencias
  - localizador-de-servicios
  - inicialización-diferida
  - bloqueo-con-doble-verificación
  - registro
  - datos-globales
  - fábrica-abstracta
---
# Singleton

## Resumen

El Singleton hace que una clase sea responsable de tener una sola instancia y de entregarla a quien la pida, normalmente a través de un método estático `getInstance()`. Resuelve un problema real (algunos recursos deben existir exactamente una vez por proceso) e introduce uno bien conocido: cada llamador depende ahora de una variable global. La mayoría del código moderno conserva la parte de «una instancia» y descarta la parte de «acceso global», creando la instancia una vez y pasándola.

## Intención

Garantizar que una clase tenga una sola instancia y proporcionar un punto de acceso global a ella. Esa es la definición del libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns), y agrupa dos ideas distintas. Mantenerlas separadas en tu cabeza es la clave para usar bien el patrón: «exactamente una» es una decisión de ciclo de vida, mientras que «alcanzable desde cualquier parte» es una decisión de dependencias.

## Problema

Tu servicio de pedidos habla con PostgreSQL a través de un pool de conexiones. El pool abre hasta 20 conexiones, y la base de datos permite 100 conexiones en total entre todos los servicios. Al principio, cada repositorio creaba su propio pool en su constructor:

```typescript
class OrderRepository {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
}
class InventoryRepository {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
}
// ...and five more repositories
```

Bajo carga, siete pools de 20 conexiones cada uno intentan abrir 140 conexiones, la base de datos rechaza las nuevas y las solicitudes fallan en todos los servicios que comparten esa base de datos. La misma forma de error aparece con otros recursos que deben ser únicos por proceso: una caché en proceso que debería compartirse, un registro de métricas que no debe registrar dos veces el mismo contador, un limitador de tasa cuyos contadores no significan nada si se reparten entre instancias.

La solución obvia es «debe haber exactamente un pool». La pregunta es cómo imponerlo y cómo lo encuentran los siete repositorios.

## Contexto y fuerzas

- **Algunos recursos deben ser únicos por proceso.** Dos instancias desperdician capacidad, dividen el estado o corrompen recursos compartidos.
- **Muchas partes del código necesitan el recurso.** Pasarlo por cada constructor resulta tedioso.
- **La inicialización puede ser costosa o asíncrona.** Quieres que ocurra una vez, posiblemente de forma diferida, y nunca dos veces de manera concurrente.
- **Las pruebas necesitan aislamiento.** Cada prueba quiere una instancia nueva o falsa, y el estado que se filtra entre pruebas provoca fallos intermitentes.
- **Las dependencias deben ser visibles.** Una clase que echa mano de una global oculta lo que necesita, y eso sorprende a lectores y pruebas.
- **«Una vez por proceso» es más difuso de lo que parece.** Los hilos de trabajo, las instancias serverless, los bundles múltiples y los paquetes duplicados pueden tener cada uno su propia copia.

## Solución

La forma clásica hace privado el constructor, guarda la única instancia en un campo estático y expone un accesor estático que crea la instancia en el primer uso ([inicialización diferida](https://en.wikipedia.org/wiki/Lazy_initialization)) y la devuelve después.

Los participantes son:

- **Singleton**: la clase con el constructor privado, el campo estático de la instancia y el accesor estático.
- **Clientes**: cualquier código que llama al accesor.

Ese es todo el patrón. Su sencillez es la razón de que se abuse de él. Como el accesor es estático, los llamadores llegan a él directamente en lugar de recibirlo, y obtienes los problemas de las [variables globales](https://en.wikipedia.org/wiki/Global_variable): acoplamiento oculto, pruebas que dependen del orden y estado que cualquier código puede cambiar. Esos problemas llevaron a muchos profesionales (incluidos algunos de los autores originales, en entrevistas posteriores) a considerar el Singleton como el patrón más cuestionable del libro.

La alternativa que ahora prefieren la mayoría de los equipos separa las dos ideas. Crea exactamente una instancia en el punto de entrada del programa (la raíz de composición) y pásala a las clases que la necesitan a través de sus constructores, usando [Inyección de dependencias](../inyección-de-dependencias/) a mano o mediante un contenedor configurado con un ciclo de vida «singleton». Sigues teniendo un solo pool; ya no tienes una global.

## Estructura

```mermaid
classDiagram
    class Database {
        -Database instance$
        -pool: Pool
        -Database(config)
        +getInstance()$ Database
        +query(sql, params) Promise~Rows~
    }
    class OrderRepository
    class InventoryRepository
    OrderRepository ..> Database : getInstance()
    InventoryRepository ..> Database : getInstance()
```

`Database` oculta su constructor y guarda su única instancia en un campo estático (mostrado con $ para los miembros estáticos). Los repositorios llaman directamente a `Database.getInstance()`. Observa las flechas de dependencia: apuntan a una clase concreta, mediante una llamada estática, desde cualquier parte de la base de código. Con inyección de dependencias, el mismo diagrama mostraría a los repositorios dependiendo de una interfaz `Database` que reciben en sus constructores, y solo la raíz de composición sabría que hay exactamente una.

## Ejemplo

Primero la forma clásica, adaptada a las realidades de JavaScript. La configuración del pool es asíncrona, así que la instancia se guarda en caché como una promesa; de lo contrario, dos llamadores que lleguen antes de que termine la primera inicialización crearían dos pools.

```typescript
import { Pool, type QueryResultRow } from "pg";

class Database {
  private static instance: Promise<Database> | undefined;

  private constructor(private readonly pool: Pool) {}

  static getInstance(): Promise<Database> {
    Database.instance ??= Database.connect();
    return Database.instance;
  }

  private static async connect(): Promise<Database> {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
    await pool.query("select 1"); // fail fast if the database is unreachable
    return new Database(pool);
  }

  async query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await this.pool.query<T>(sql, params);
    return result.rows;
  }

  async close(): Promise<void> {
    await this.pool.end();
    Database.instance = undefined;
  }
}

class OrderRepository {
  async findOpen(customerId: string) {
    const db = await Database.getInstance(); // hidden dependency
    return db.query<{ id: string; total_cents: number }>(
      "select id, total_cents from orders where customer_id = $1 and status = 'open'",
      [customerId],
    );
  }
}
```

Esto funciona y resuelve la avalancha de conexiones: todos los repositorios comparten un pool. Ahora míralo desde una prueba. `OrderRepository` tiene un constructor vacío, así que nada te dice que necesita una base de datos. Para probarlo con un falso debes meterte en un campo estático privado, o configurar `DATABASE_URL` y ejecutar un PostgreSQL real. Las pruebas que se ejecutan en paralelo en el mismo proceso comparten la misma instancia y pueden ver los datos unas de otras. Y `Database` no se puede cambiar por una réplica de lectura en un módulo sin afectar a todos.

La forma inyectada conserva la instancia única y traslada la decisión a un solo lugar:

```typescript
interface Db {
  query<T extends QueryResultRow>(sql: string, params?: unknown[]): Promise<T[]>;
}

class PgDb implements Db {
  constructor(private readonly pool: Pool) {}
  async query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    return (await this.pool.query<T>(sql, params)).rows;
  }
}

class OrderRepo {
  constructor(private readonly db: Db) {}
  findOpen(customerId: string) {
    return this.db.query<{ id: string; total_cents: number }>(
      "select id, total_cents from orders where customer_id = $1 and status = 'open'",
      [customerId],
    );
  }
}

class InventoryRepo {
  constructor(private readonly db: Db) {}
  onHand(sku: string) {
    return this.db.query<{ warehouse: string; quantity: number }>("select warehouse, quantity from stock where sku = $1", [sku]);
  }
}

// Composition root (main.ts): the only place that knows there is exactly one pool.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
const db = new PgDb(pool);
const orders = new OrderRepo(db);
const inventory = new InventoryRepo(db);

process.once("SIGTERM", () => void pool.end());
```

La prueba ahora es trivial, y dos pruebas pueden ejecutarse en paralelo con falsos distintos:

```typescript
const fakeDb: Db = {
  query: async <T extends QueryResultRow>() => [{ id: "ord_1", total_cents: 4_200 }] as unknown as T[],
};
const open = await new OrderRepo(fakeDb).findOpen("cus_7");
// open[0].id === "ord_1"
```

En Node.js, un `export const db = new PgDb(pool)` a nivel de módulo también es un singleton, porque los módulos se evalúan una vez y se guardan en caché. Es una forma perfectamente válida de mantener la instancia en la raíz de composición. Solo vuelve a ser el problema clásico cuando el código profundo lo importa directamente en lugar de recibirlo.

## Cuándo usarlo

- Un recurso debe existir exactamente una vez por proceso por corrección o por capacidad: un pool de conexiones, una caché compartida en memoria, un registro de métricas, un controlador de dispositivo de hardware.
- La instancia es genuinamente sin estado o de solo lectura después del arranque (un logger configurado una vez, la configuración ya analizada) y pasarla por todas partes agregaría ruido sin aportar claridad.
- Estás escribiendo la raíz de composición o el pegamento del framework, y una instancia a nivel de módulo es la forma más sencilla de crear el único objeto que luego vas a inyectar.
- Una API de la plataforma exige una instancia por proceso y la estás envolviendo.
- Tu contenedor de inyección de dependencias admite un ciclo de vida singleton: registra el servicio de esa manera y obtén «exactamente uno» sin acceso global.

## Cuándo no usarlo

- El objetivo real es el acceso cómodo, no la unicidad. Pasa el objeto; la comodidad es también lo que promete [Datos globales](../datos-globales/).
- El objeto guarda estado mutable, específico de la solicitud o del usuario. Un singleton lo filtrará entre solicitudes y usuarios.
- Necesitas una instancia por clave (por inquilino, por región, por base de datos). Eso es un [Multiton](../multiton/) o simplemente un mapa que mantiene una fábrica.
- Las pruebas necesitan sustituir o reiniciar el objeto. Un accesor estático les estorba a cada paso.
- «Uno por proceso» no es en realidad uno: con hilos de trabajo, clústeres, funciones serverless o varias instancias de la aplicación, cada una tiene su propia copia, y cualquier garantía en la que te apoyabas (un solo contador, un solo cerrojo) es falsa.
- Te tienta usarlo como directorio para muchos servicios. Eso es un [Localizador de servicios](../localizador-de-servicios/), con desventajas similares.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Garantiza una sola instancia de un recurso escaso o compartido | El acceso global oculta dependencias; los constructores ya no dicen la verdad |
| La creación diferida pospone la configuración costosa hasta el primer uso | Difícil de sustituir en pruebas; el estado se filtra entre pruebas que comparten el proceso |
| Sencillo de escribir y de entender | Acopla a los llamadores a una clase concreta mediante una llamada estática |
| No hace falta pasar el objeto a través de muchas capas | La inicialización diferida tiene condiciones de carrera en entornos multihilo, salvo que se sincronice con cuidado |
| El ciclo de vida se centraliza en una clase | Viola el principio de responsabilidad única: la clase administra su propio ciclo de vida y además hace su trabajo real |

La tensión central es que el Singleton empaqueta una restricción razonable (una instancia) con una comodidad costosa (acceso global). Acepta la restricción siempre que el dominio la exija; desconfía de la comodidad. La pauta que mejor ha resistido es decidir la unicidad en la raíz de composición y pasar la instancia hacia abajo. Conservas todos los beneficios excepto no tener que escribir un parámetro de constructor, y recuperas dependencias honestas y pruebas fáciles.

## Notas de implementación

- **Guarda en caché la promesa, no el resultado,** para la inicialización asíncrona en JavaScript, como en el ejemplo. De lo contrario, cada uno de los primeros llamadores concurrentes inicia su propia inicialización.
- **Seguridad entre hilos en otros entornos.** En Java y C#, la inicialización diferida debe sincronizarse. Prefiere los modismos que el lenguaje soporta (una clase contenedora estática o un `enum` en Java, `Lazy<T>` en .NET) en lugar de un [Bloqueo con doble verificación](../bloqueo-con-doble-verificación/) escrito a mano, que es famoso por lo fácil que es equivocarse.
- **Duplicación de módulos.** Si terminan dos copias de un paquete en `node_modules` (versiones distintas, o un paquete enlazado dos veces), cada una tiene su propia instancia a nivel de módulo. Lo mismo ocurre entre bundles y entre hilos de trabajo.
- **Ofrece un reinicio para pruebas si debes conservar un singleton clásico.** Un método `resetForTests()` o un setter para la instancia es feo, pero es mejor que pruebas que dependen del orden de ejecución.
- **Evita los singletons mutables.** Un singleton que solo guarda configuración o un pool es casi inofensivo. Uno que acumula estado (un «usuario actual», un contexto de solicitud) es una fábrica de errores; usa parámetros explícitos o almacenamiento local asíncrono.
- **Cuida el apagado.** Un singleton que mantiene conexiones necesita una ruta de cierre, o las pruebas y los apagados ordenados se quedan colgados esperando manejadores abiertos.
- **Refactoriza para quitarlo de forma gradual.** Agrega un parámetro de constructor con valor predeterminado `Database.getInstance()`, migra a los llamadores para que lo pasen y luego elimina el valor predeterminado. Kerievsky llama al movimiento completo «Inline Singleton».

## Usos conocidos

- `Runtime.getRuntime()` de Java devuelve el único objeto `Runtime` de la aplicación Java actual.
- Node.js guarda los módulos en caché después de la primera carga, así que un módulo que exporta una instancia la comparte con cada importador de ese proceso (ver la documentación de módulos de Node.js).
- Los beans de Spring y los servicios de ASP.NET Core registrados con `AddSingleton` tienen un ciclo de vida singleton administrado por el contenedor, sin accesor estático.
- Los frameworks de logging suelen exponer un logger raíz o un repositorio de loggers para todo el proceso.
- El libro Design Patterns menciona un administrador de impresión, un sistema de archivos y un administrador de ventanas como recursos de los que un sistema debería tener solo uno.

## Patrones relacionados

- [Multiton](../multiton/): una instancia por clave en lugar de una en total, con las mismas preocupaciones de acceso global.
- [Inyección de dependencias](../inyección-de-dependencias/): el reemplazo habitual, que conserva una instancia y hace explícita la dependencia.
- [Localizador de servicios](../localizador-de-servicios/): un registro global de servicios, a menudo implementado como singleton, que comparte sus desventajas.
- [Inicialización diferida](../inicialización-diferida/): la técnica que la mayoría de los singletons usan para posponer la creación.
- [Bloqueo con doble verificación](../bloqueo-con-doble-verificación/): un modismo de concurrencia para singletons diferidos en entornos multihilo, con trampas bien conocidas.
- [Registro](../registro/): un objeto conocido para encontrar otros objetos, a menudo un singleton él mismo.
- [Datos globales](../datos-globales/): el olor de código en el que se convierte un singleton mal usado.
- [Fábrica abstracta](../fábrica-abstracta/): las fábricas concretas se implementan con frecuencia como singletons.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Singleton.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Ítem 3, «Enforce the singleton property with a private constructor or an enum type».
- Mark Seemann y Steven van Deursen, *Dependency Injection: Principles, Practices, and Patterns*, Manning, 2019. Trata los ciclos de vida, incluido el ciclo de vida singleton, y por qué Ambient Context y Service Locator son problemáticos.
- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», 2004. <https://martinfowler.com/articles/injection.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver «Limit Instantiation with Singleton» e «Inline Singleton».
- Microsoft, «Dependency injection in .NET», documentación de .NET. Describe los ciclos de vida de servicio transient, scoped y singleton. <https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection>
- Node.js, «Modules: CommonJS modules», documentación de Node.js, sección sobre caché. <https://nodejs.org/api/modules.html>
- Refactoring.Guru, «Singleton». <https://refactoring.guru/design-patterns/singleton>
- Wikipedia, «Singleton pattern». <https://en.wikipedia.org/wiki/Singleton_pattern>
