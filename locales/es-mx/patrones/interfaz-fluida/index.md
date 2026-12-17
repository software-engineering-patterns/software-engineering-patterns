---
title: Interfaz fluida
slug: interfaz-fluida
category: object-oriented-design
kind: pattern
summary: Diseña una API para que las llamadas se encadenen y se lean como una oración del dominio del problema, normalmente haciendo que cada método devuelva un objeto que ofrece el siguiente paso razonable.
aliases:
  - API fluida
  - Encadenamiento de métodos
  - Fluent Interface
  - Fluent API
  - Method chaining
tags:
  - api-design
  - dsl
  - readability
  - method-chaining
related:
  - constructor
  - constructor-de-datos-de-prueba
  - objeto-de-consulta
  - separación-de-comandos-y-consultas
  - cadenas-de-mensajes
  - objeto-inmutable
  - especificación
  - estado-de-tipo
---
# Interfaz fluida

## Resumen

Una interfaz fluida es una API diseñada para que se lea bien en el lugar de la llamada: encadenas llamadas como `orders().paid().placedInLast(30).largestFirst().first(20)`, y el código se lee casi como lo diría una persona experta en el dominio. El mecanismo es el [encadenamiento de métodos](https://en.wikipedia.org/wiki/Method_chaining), donde cada llamada devuelve un objeto al que llamar después, pero el patrón trata de diseñar un pequeño lenguaje interno, no de devolver `this`. Martin Fowler y Eric Evans le pusieron nombre en 2005.

## También conocido como

API fluida (Fluent API). El encadenamiento de métodos (method chaining) se usa a menudo como sinónimo, pero es solo la técnica; una cadena de setters genéricos está encadenada sin ser fluida. *Domain-Specific Languages* de Fowler trata las interfaces fluidas como una forma de construir un [lenguaje de dominio específico](https://en.wikipedia.org/wiki/Domain-specific_language) (DSL) interno.

## Intención

Hacer que una API se lea como una descripción de lo que quiere quien llama, eligiendo nombres de métodos del dominio y dando forma a sus tipos de retorno para que cada llamada lleve de forma natural a la siguiente. La entrada del bliki de Fowler subraya que la meta principal es la fluidez del código resultante, y que diseñar para esa fluidez requiere más esfuerzo que diseñar una API ordinaria de comandos y consultas.

## Problema

Considera la pantalla de historial de pedidos de una herramienta de back-office. Los agentes de soporte filtran los pedidos por cliente, estado, rango de fechas y valor mínimo, los ordenan y los recorren por páginas. Al repositorio le creció un método de búsqueda:

```typescript
const results = await repo.searchOrders(
  "cust-77",
  ["paid", "shipped"],
  new Date("2026-11-01"),
  undefined,
  50_000,
  "total_cents",
  "DESC",
  20,
);
```

Nadie puede leer esa llamada sin tener abierta la firma del método. ¿Cuál `undefined` es ese? ¿`50_000` es un mínimo o un máximo, en dólares o en centavos? Agregar "pedidos con reembolso" significa un noveno parámetro y ediciones en cada lugar de llamada. Esto es una [Lista de parámetros larga](../lista-de-parámetros-larga/), y la corrección habitual, un objeto de opciones, ayuda con los nombres pero todavía se lee como un formulario y no como una solicitud, y no hace nada para impedir combinaciones contradictorias como "más recientes primero" y "más grandes primero" ambas activadas.

También hay un problema de reutilización. La herramienta de soporte, la exportación de finanzas y el tablero de fraude quieren cada uno ligeras variaciones de la misma búsqueda base ("pedidos pagados o enviados por más de $500 en los últimos 30 días"). Con una lista de parámetros, cada uno copia los argumentos base y ajusta uno.

## Contexto y fuerzas

- **Los lugares de llamada se leen mucho más a menudo que las definiciones de la API.** Una API usada en cientos de lugares devuelve muchas veces el esfuerzo de diseño adicional.
- **El vocabulario del dominio ayuda.** `placedInLast(30)` dice más que `{ placedFrom: subDays(now, 30) }`.
- **Las partes opcionales se combinan libremente.** Las búsquedas, las consultas, los datos de prueba y la configuración tienen muchas partes opcionales sin un orden fijo.
- **Algunas partes deben ir en orden.** "Cada 15 minutos entre las 9 y las 17" no tiene sentido como "entre las 9 y las 17 cada".
- **El encadenamiento choca con la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/).** Un método que modifica el estado y además devuelve un objeto para encadenar es a la vez un comando y una consulta.
- **Depurar cadenas es más difícil.** Una expresión larga pone muchos pasos en una línea, lo que perjudica las trazas de pila y los puntos de interrupción.
- **Las cadenas mutables generan alias.** Si cada llamada muta y devuelve `this`, dos llamadores que comparten un objeto base interferirán entre sí.

## Solución

Diseña un objeto cuyos métodos se nombren en el lenguaje del dominio y devuelvan un objeto en el que esté disponible el siguiente método razonable. Termina la cadena con un método terminal que produce el resultado (`toSql()`, `build()`, `execute()`).

Decisiones que hacen que una interfaz fluida sea buena y no solo encadenada:

- **Nombra los métodos para quien lee.** `largestFirst()` en lugar de `orderBy("total_cents", "DESC")`. Fowler llama a la interfaz fluida una especie de DSL interno justamente por esta razón.
- **Devuelve objetos nuevos en lugar de mutar.** Cada llamada devuelve un [Objeto inmutable](../objeto-inmutable/) nuevo, así que las cadenas parciales se pueden compartir y extender con seguridad.
- **Usa los tipos para guiar el orden cuando el orden importa.** Una interfaz progresiva devuelve un tipo distinto en cada etapa, así que el editor ofrece solo los siguientes pasos válidos, una forma ligera de [Estado de tipo](../estado-de-tipo/).
- **Conserva una operación terminal clara.** Construir la descripción y ejecutarla son cosas separadas, lo que mantiene la cadena libre de efectos secundarios hasta el final.

Los participantes son:

- **Objeto fluido**: guarda la descripción acumulada y expone los métodos de encadenamiento.
- **Tipos de etapa** (opcionales): interfaces que restringen los métodos disponibles en cada paso.
- **Método terminal**: convierte la descripción en un resultado.
- **Cliente**: escribe la cadena.

Una interfaz fluida se traslapa con el [Constructor](../constructor/) pero no es lo mismo. Un constructor separa la construcción de un objeto complejo de su representación, y puede ser fluido o no. Una interfaz fluida puede no construir nada en absoluto: las bibliotecas de aserciones, los pipelines de streams y las API de enrutamiento HTTP son fluidas sin ser constructores. También difiere del olor [Cadenas de mensajes](../cadenas-de-mensajes/): `order.getCustomer().getAddress().getCity()` navega por los detalles internos de objetos distintos, mientras que una cadena fluida sigue hablando con un solo objeto conceptual.

## Estructura

```mermaid
classDiagram
    class OrderSearch {
        -state: SearchState
        +forCustomer(id) OrderSearch
        +inStatus(statuses) OrderSearch
        +placedInLast(days) OrderSearch
        +worthAtLeast(cents) OrderSearch
        +largestFirst() OrderSearch
        +first(n) OrderSearch
        +toSql() SqlQuery
    }
    class SearchState {
        <<immutable>>
    }
    class SqlQuery {
        +text: string
        +values: unknown[]
    }
    OrderSearch *-- SearchState
    OrderSearch ..> OrderSearch : returns new
    OrderSearch ..> SqlQuery : produces
```

Cada método de encadenamiento copia el `SearchState` actual, cambia una parte y devuelve un `OrderSearch` nuevo. Nada se comparte ni se muta, así que una búsqueda base se puede guardar en una constante y la pueden extender muchos llamadores. El `toSql()` terminal convierte la descripción en una [consulta parametrizada](../consulta-parametrizada/), y solo entonces algo toca la base de datos.

## Ejemplo

El objeto fluido habla el lenguaje de las búsquedas de pedidos. Es inmutable: cada método devuelve una instancia nueva mediante un auxiliar privado.

```typescript
type OrderStatus = "pending" | "paid" | "shipped" | "canceled";

interface SearchState {
  readonly customerId?: string;
  readonly statuses: readonly OrderStatus[];
  readonly placedFrom?: Date;
  readonly minTotalCents?: number;
  readonly sort: { readonly column: "placed_at" | "total_cents"; readonly direction: "ASC" | "DESC" };
  readonly limit: number;
}

interface SqlQuery { text: string; values: unknown[] }

export class OrderSearch {
  private constructor(private readonly state: SearchState) {}

  static orders(): OrderSearch {
    return new OrderSearch({ statuses: [], sort: { column: "placed_at", direction: "DESC" }, limit: 100 });
  }

  forCustomer(customerId: string): OrderSearch { return this.#with({ customerId }); }

  inStatus(...statuses: OrderStatus[]): OrderSearch { return this.#with({ statuses }); }

  paid(): OrderSearch { return this.inStatus("paid", "shipped"); }

  placedInLast(days: number, now: Date = new Date()): OrderSearch {
    if (days <= 0) throw new RangeError("days must be positive");
    return this.#with({ placedFrom: new Date(now.getTime() - days * 86_400_000) });
  }

  worthAtLeast(cents: number): OrderSearch { return this.#with({ minTotalCents: cents }); }

  largestFirst(): OrderSearch { return this.#with({ sort: { column: "total_cents", direction: "DESC" } }); }

  newestFirst(): OrderSearch { return this.#with({ sort: { column: "placed_at", direction: "DESC" } }); }

  first(n: number): OrderSearch {
    if (!Number.isInteger(n) || n < 1 || n > 500) throw new RangeError("page size must be 1-500");
    return this.#with({ limit: n });
  }

  toSql(): SqlQuery {
    const where: string[] = [];
    const values: unknown[] = [];
    const param = (v: unknown) => { values.push(v); return `$${values.length}`; };

    const s = this.state;
    if (s.customerId) where.push(`customer_id = ${param(s.customerId)}`);
    if (s.statuses.length) where.push(`status = ANY(${param(s.statuses)})`);
    if (s.placedFrom) where.push(`placed_at >= ${param(s.placedFrom)}`);
    if (s.minTotalCents !== undefined) where.push(`total_cents >= ${param(s.minTotalCents)}`);

    const text = [
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders",
      where.length ? `WHERE ${where.join(" AND ")}` : "",
      `ORDER BY ${s.sort.column} ${s.sort.direction}`,
      `LIMIT ${param(s.limit)}`,
    ].filter(Boolean).join(" ");
    return { text, values };
  }

  #with(patch: Partial<SearchState>): OrderSearch {
    return new OrderSearch({ ...this.state, ...patch });
  }
}
```

Los lugares de llamada ahora se leen como la solicitud que haría un agente de soporte, y las bases compartidas son seguras porque nada muta:

```typescript
const now = new Date("2026-12-11T12:00:00Z");

// A named, reusable base search.
const bigRecentOrders = OrderSearch.orders().paid().worthAtLeast(50_000).placedInLast(30, now);

const supportView = bigRecentOrders.forCustomer("cust-77").newestFirst().first(20);
const financeView = bigRecentOrders.largestFirst().first(500);

console.log(supportView.toSql());
// {
//   text: "SELECT ... FROM orders WHERE customer_id = $1 AND status = ANY($2) AND placed_at >= $3
//          AND total_cents >= $4 ORDER BY placed_at DESC LIMIT $5",
//   values: ["cust-77", ["paid", "shipped"], 2026-11-11T12:00:00.000Z, 50000, 20]
// }
console.log(financeView.toSql().text.includes("customer_id")); // false: the base was not changed
```

Cuando el orden importa, una interfaz progresiva usa un tipo por etapa. Aquí un calendario de recordatorios debe indicar una frecuencia, luego una unidad y luego una ventana de tiempo, y el editor no ofrecerá nada más:

```typescript
interface ReminderSchedule { intervalMinutes: number; window: { from: string; to: string } | "always" }

interface UnitStep { minutes(): WindowStep; hours(): WindowStep }
interface WindowStep { between(from: string, to: string): ReminderSchedule; anyTime(): ReminderSchedule }

function every(n: number): UnitStep {
  const window = (intervalMinutes: number): WindowStep => ({
    between: (from, to) => ({ intervalMinutes, window: { from, to } }),
    anyTime: () => ({ intervalMinutes, window: "always" }),
  });
  return { minutes: () => window(n), hours: () => window(n * 60) };
}

const paymentReminder = every(4).hours().between("09:00", "18:00");
// every(4).between(...) is a compile error: UnitStep has no 'between'
```

## Cuándo usarlo

- Una API se llama desde muchos lugares y la legibilidad de los lugares de llamada importa más que el tamaño de la implementación.
- Las solicitudes tienen muchas partes opcionales que se combinan libremente: filtros de búsqueda, constructores de consultas, datos de prueba, clientes HTTP, esquemas de validación.
- Estás construyendo un DSL interno para un dominio con su propio vocabulario, como calendarios, reglas de precios o enrutamiento.
- Quieres compartir configuraciones parciales (una consulta base, una solicitud predeterminada) y extenderlas con seguridad, cosa que un objeto fluido inmutable soporta bien.
- Los pasos tienen un orden natural que los tipos pueden hacer cumplir, así que una interfaz progresiva impide secuencias inválidas en tiempo de compilación.
- La preparación de las pruebas es ruidosa; un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/) fluido hace que cada prueba declare solo lo que le importa.

## Cuándo no usarlo

- La API tiene unos cuantos parámetros obligatorios y ninguno opcional. Una llamada simple a una función con parámetros con nombre es más clara.
- Los métodos tienen efectos secundarios que quienes llaman necesitan ver. Ocultar una escritura en la base de datos a la mitad de una cadena es una trampa para la depuración; mantén los comandos separados de la descripción fluida.
- La cadena necesitaría ramificaciones, bucles o manejo de errores a la mitad. El código fluido se lee bien solo cuando es lineal; si quienes llaman construyen cadenas con sentencias `if` alrededor de cada paso, un objeto de opciones puede ser más claro.
- No puedes permitirte el esfuerzo de diseño. Una API medio fluida con nombres genéricos (`.set("x", 1).set("y", 2)`) te da los costos del encadenamiento sin la legibilidad.
- La mutación es necesaria por rendimiento y el objeto se compartirá. Un objeto fluido mutable que devuelve `this` invita a errores de alias.
- El dominio todavía no tiene un vocabulario asentado. Los nombres fluidos fijan un lenguaje que puede cambiar; espera a que los términos sean estables.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los lugares de llamada se leen como enunciados del dominio | Más esfuerzo de diseño e implementación que una API simple |
| Las partes opcionales se combinan sin listas de parámetros largas | Cada método de encadenamiento difumina la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/) a menos que el objeto sea inmutable |
| Las cadenas inmutables permiten compartir con seguridad configuraciones parciales | Las cadenas largas son más difíciles de depurar y dan trazas de pila menos precisas |
| Los tipos progresivos guían a quienes llaman y bloquean secuencias inválidas | Los tipos de etapa se multiplican y pueden ser difíciles de seguir para quienes mantienen el código |
| El autocompletado de los editores se vuelve documentación | Los métodos nombrados para leerse pueden ser incómodos de llamar de forma aislada o desde otros lenguajes |

La tensión central está entre la legibilidad para quienes llaman y la simplicidad para quienes implementan. Una interfaz fluida concentra la complejidad dentro de la API, con nombres cuidadosos, estado copiado y a veces un tipo por etapa, para que cada lugar de llamada sea más simple. Ese es un buen trato para una API usada en cientos de lugares y uno malo para un auxiliar interno con tres llamadores. La advertencia de Fowler en su nota original sigue vigente: el esfuerzo se va en lograr que el resultado se lea con fluidez, y si no estás dispuesto a invertirlo, una API convencional es mejor.

## Notas de implementación

- **Prefiere los objetos fluidos inmutables.** Devolver una instancia nueva en cada llamada elimina los errores de alias y hace que el resultado de cualquier cadena parcial sea un valor reutilizable.
- **Separa la descripción de la ejecución.** Deja que la cadena construya una descripción y ejecútala en una llamada terminal, como hace `toSql()` aquí, o como los streams de Java difieren el trabajo hasta una operación terminal.
- **Valida temprano.** Verifica los argumentos en cada paso (`first(0)` lanza un error de inmediato) para que los errores apunten a la llamada equivocada, no al método terminal.
- **Formatea las cadenas con una llamada por línea.** Los formateadores como Prettier lo hacen con las cadenas largas; hace que los diffs y los puntos de interrupción funcionen línea por línea.
- **Usa tipos de etapa solo donde el orden sea real.** Cada interfaz de etapa es algo que quien mantiene el código debe entender. Para opciones en orden libre, basta un solo tipo fluido.
- **Heredar de clases fluidas es incómodo.** Los métodos heredados devuelven el tipo base y pierden los métodos de la subclase. El tipo polimórfico `this` de TypeScript ayuda con las API mutables; para las inmutables, prefiere la composición o un tipo propio genérico.
- **Mantén consistente el vocabulario.** Elige un tiempo verbal y un estilo (`placedInLast`, `worthAtLeast`) y apégate a ellos, como harías en cualquier [interfaz que revela la intención](../interfaz-que-revela-la-intención/).
- **Prueba leyendo.** La mejor revisión de una API fluida es un conjunto de lugares de llamada realistas; si no se leen bien en voz alta, cambia los nombres.

## Usos conocidos

- jMock, la biblioteca de mocks de Java, es el ejemplo que usó Fowler al nombrar el patrón; sus autores, Steve Freeman y Nat Pryce, escribieron sobre la evolución de su DSL incrustado.
- La API de Streams de Java (`list.stream().filter(...).map(...).collect(...)`) y la sintaxis de métodos de LINQ de .NET son pipelines fluidos con ejecución diferida.
- Los constructores de SQL como jOOQ para Java, y Knex y Kysely para TypeScript, expresan las consultas como cadenas fluidas.
- Las bibliotecas de aserciones como Chai (`expect(total).to.be.above(0)`) y AssertJ usan cadenas fluidas para leerse como oraciones.
- jQuery popularizó la manipulación fluida del DOM en JavaScript (`$("#cart").addClass("open").fadeIn()`).
- Las bibliotecas de esquemas como Zod construyen validadores de forma fluida (`z.string().email().max(254)`).
- `HttpRequest.Builder` de Java es un constructor fluido de la biblioteca estándar.

## Patrones relacionados

- [Constructor](../constructor/): a menudo se implementa de forma fluida, pero trata de construir un objeto complejo; una interfaz fluida no necesita construir nada.
- [Constructor de datos de prueba](../constructor-de-datos-de-prueba/): un constructor fluido especializado en datos de prueba legibles.
- [Objeto de consulta](../objeto-de-consulta/): la búsqueda fluida de pedidos de arriba es un objeto de consulta con una superficie fluida.
- [Especificación](../especificación/): reglas de negocio componibles que a menudo se combinan de forma fluida (`isPaid().and(isLarge())`).
- [Objeto inmutable](../objeto-inmutable/): la base más segura para una interfaz fluida.
- [Estado de tipo](../estado-de-tipo/): la idea detrás de las interfaces progresivas, que codifica las secuencias válidas en tipos.
- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): el principio que las interfaces fluidas mutables tuercen y las inmutables respetan.
- [Cadenas de mensajes](../cadenas-de-mensajes/): el olor que se ve parecido pero navega por los detalles internos de muchos objetos.

## Referencias y lecturas adicionales

- Martin Fowler, "FluentInterface", bliki, 2005. La nota que nombró el patrón, acuñado con Eric Evans. <https://martinfowler.com/bliki/FluentInterface.html>
- Martin Fowler con Rebecca Parsons, *Domain-Specific Languages*, Addison-Wesley, 2010. Trata Method Chaining, Expression Builder y técnicas relacionadas de DSL internos. <https://martinfowler.com/books/dsl.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Contexto sobre las interfaces que revelan la intención y las funciones sin efectos secundarios.
- Steve Freeman y Nat Pryce, "Evolving an Embedded Domain-Specific Language in Java", en *Companion to OOPSLA 2006*, ACM, 2006. La historia del diseño de la API fluida de jMock.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 2, "Consider a builder when faced with many constructor parameters", muestra un constructor fluido.
- Documentación de Java SE, "Interface Stream". <https://docs.oracle.com/javase/8/docs/api/java/util/stream/Stream.html>
- Microsoft Learn, "Language Integrated Query (LINQ)". <https://learn.microsoft.com/en-us/dotnet/csharp/linq/>
- Wikipedia, "Fluent interface". <https://en.wikipedia.org/wiki/Fluent_interface>
