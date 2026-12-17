---
title: Especificación
slug: especificación
category: object-oriented-design
kind: pattern
summary: Envuelve en su propio objeto una regla de negocio que responde "¿este objeto cumple los requisitos?", para que la regla pueda nombrarse, combinarse con and, or y not, y reutilizarse para verificar, consultar y construir.
aliases:
  - Objeto especificación
  - Criterios
  - Specification
  - Specification object
  - Criteria
tags:
  - domain-driven-design
  - business-rules
  - predicates
  - composition
related:
  - compuesto
  - intérprete
  - objeto-de-consulta
  - repositorio
  - estrategia
  - objeto-de-valor
  - motor-de-reglas
  - visitante
---
# Especificación

## Resumen

Una especificación es un objeto pequeño con una sola pregunta que responder: ¿este candidato cumple la regla? Convierte una regla de negocio como «pedidos elegibles para despacho el mismo día» en algo con nombre y que se puede probar, en lugar de una expresión booleana copiada entre servicios, consultas y pantallas. Las especificaciones se combinan con `and`, `or` y `not`, así que las reglas complejas se construyen a partir de reglas simples, y la misma regla puede validar un objeto en memoria, seleccionar los objetos que coinciden en el almacenamiento o describir cómo debe ser un objeto nuevo.

## También conocido como

Objeto especificación (Specification object). Muchas bibliotecas y API de consulta llaman a la misma idea Criterios (Criteria; por ejemplo, la Criteria API de Hibernate y la clase `Criteria` de Doctrine), aunque esas suelen estar más cerca del [Objeto de consulta](../objeto-de-consulta/) porque describen consultas a la base de datos y no reglas de dominio.

## Intención

Separar la declaración de cómo hacer coincidir a un candidato del candidato mismo y del código que usa la coincidencia. Darle a cada regla de negocio un nombre del dominio, hacerla un valor de primera clase que se pueda pasar de un lado a otro y combinar, y usar una sola definición de la regla en todos los lugares donde aplica.

## Problema

Imagina un sistema de gestión de almacenes para una tienda en línea. El negocio promete despacho el mismo día para los pedidos que están pagados, se hicieron antes del corte de las 14:00, se envían a Estados Unidos o Canadá y no tienen artículos peligrosos (que necesitan un manejo especial y salen en un camión aparte).

Esa regla aparece en al menos cuatro lugares. La página de pago muestra una insignia de «se envía hoy». Un trabajo programado saca de la base de datos todos los pedidos que cumplen los requisitos a las 14:05 y se los entrega al equipo de preparación de pedidos. El puesto de embalaje vuelve a revisar un pedido antes de imprimir una etiqueta, porque un pedido puede cancelarse o editarse después de prepararse. Y el panel de atención al cliente filtra los pedidos de la misma manera para que los agentes puedan responder «¿por qué el mío no se envió hoy?».

En la primera versión, cada lugar tiene su propia copia:

```typescript
// checkout badge
const shipsToday = order.status === "paid" && order.placedAt < cutoff && ["US", "CA"].includes(order.shippingCountry) && !order.hasHazardousItems;

// nightly job
const rows = await db.query("SELECT * FROM orders WHERE status = 'paid' AND placed_at < ? AND shipping_country IN ('US','CA')", [cutoff]);
```

Encuentra el error: la versión SQL olvidó la condición de artículos peligrosos. Nadie lo notó hasta que un palé de baterías de litio apareció en el camión equivocado. Luego marketing agrega una regla de que los clientes de nivel oro tienen despacho el mismo día hasta las 16:00, y el cambio tiene que hacerse en cuatro archivos escritos por tres equipos, con la copia SQL en un lenguaje distinto al del resto. La regla existe en el negocio, todo el mundo habla de ella por su nombre y, aun así, el código no tiene un solo lugar que diga qué es.

## Contexto y fuerzas

- **Las reglas tienen nombres en el dominio.** La gente dice «elegible para el mismo día», «factura vencida» o «pago de alto riesgo». El código que solo tiene expresiones booleanas anónimas pierde ese vocabulario, que el [diseño guiado por el dominio](https://en.wikipedia.org/wiki/Domain-driven_design) llama lenguaje ubicuo.
- **Las reglas se reutilizan en papeles distintos.** La misma regla valida un objeto, selecciona muchos objetos del almacenamiento y a veces guía la creación de un objeto nuevo.
- **Las reglas cambian de forma independiente de las entidades que juzgan.** La clase `Order` no debería ganar un método nuevo cada vez que alguien inventa una nueva forma de clasificar pedidos.
- **Las reglas se construyen a partir de reglas más pequeñas.** «Elegible para el mismo día» es una conjunción de cuatro condiciones más simples, cada una útil por sí sola.
- **El almacenamiento necesita una forma distinta a la de la memoria.** Una base de datos no puede ejecutar tu predicado de TypeScript; cargar cada fila para filtrar en memoria no escala.
- **La indirección cuesta legibilidad.** Un `if` de una sola vez sobre dos campos es más claro que una jerarquía de clases, y muchas condiciones nunca se reutilizan.

## Solución

Crea un objeto para cada regla con un solo método predicado, por convención `isSatisfiedBy(candidate)`, que devuelve `true` o `false`. El método es un [predicado](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic)) en el sentido de los lógicos: una afirmación sobre un candidato que es verdadera o falsa. Dale a cada especificación un nombre del dominio. Agrega combinadores (`and`, `or`, `not`) que construyan especificaciones compuestas a partir de otras más simples, siguiendo las leyes del [álgebra de Boole](https://en.wikipedia.org/wiki/Boolean_algebra).

Eric Evans y Martin Fowler, quienes describieron primero el patrón, identifican tres usos:

1. **Validación**: verificar si un solo objeto cumple una regla («¿este pedido sigue siendo elegible?»).
2. **Selección**: encontrar todos los objetos de una colección o un almacén que cumplen una regla («dame cada pedido elegible»).
3. **Construcción a medida**: describir lo que un objeto nuevo debe cumplir, y dejar que un generador o un planificador cree uno que encaje («construye un envío que cumpla estas restricciones»).

Los participantes son:

- **Especificación**: la interfaz con `isSatisfiedBy` y los métodos combinadores.
- **Especificaciones hoja**: reglas concretas como `IsPaid` o `ShipsTo`, cada una con sus propios parámetros (la hora de corte, los países permitidos).
- **Especificaciones compuestas**: `And`, `Or` y `Not`, que contienen otras especificaciones y combinan sus respuestas. Es el patrón [Compuesto](../compuesto/) aplicado a las reglas.
- **Candidato**: el objeto de dominio que se juzga, que no sabe nada de las especificaciones.
- **Clientes**: los servicios, las implementaciones de [Repositorio](../repositorio/) y los validadores que reciben una especificación y le hacen preguntas.

Una especificación es un [Objeto de valor](../objeto-de-valor/) natural: inmutable, definido por sus parámetros, seguro de compartir.

## Estructura

```mermaid
classDiagram
    class Specification~T~ {
        <<abstract>>
        +isSatisfiedBy(candidate) boolean
        +toSql() SqlFragment
        +and(other) Specification~T~
        +or(other) Specification~T~
        +not() Specification~T~
    }
    class IsPaid
    class PlacedBefore {
        -cutoff: Date
    }
    class ShipsTo {
        -countries: string[]
    }
    class AndSpecification {
        -left: Specification~T~
        -right: Specification~T~
    }
    class OrSpecification
    class NotSpecification {
        -inner: Specification~T~
    }
    Specification <|-- IsPaid
    Specification <|-- PlacedBefore
    Specification <|-- ShipsTo
    Specification <|-- AndSpecification
    Specification <|-- OrSpecification
    Specification <|-- NotSpecification
    AndSpecification o--> Specification : left, right
    OrSpecification o--> Specification : left, right
    NotSpecification o--> Specification : inner
    OrderRepository ..> Specification : findMatching(spec)
```

Las especificaciones hoja guardan parámetros y evalúan una condición. Las especificaciones compuestas contienen otras especificaciones y combinan sus resultados, así que una regla como «pagado y hecho antes del corte y sin artículos peligrosos» se convierte en un árbol pequeño. Cada nodo puede responder dos preguntas: «¿este objeto en memoria te cumple?» y «¿qué condición SQL te expresa?». El repositorio acepta cualquier especificación y la convierte en una consulta, así que la regla vive en exactamente un lugar.

## Ejemplo

La clase base aporta los combinadores. Cada especificación implementa una verificación en memoria y una traducción a una condición SQL parametrizada, así que el mismo objeto sirve para la validación y para la selección.

```typescript
export interface SqlFragment {
  text: string;
  params: readonly unknown[];
}

export abstract class Specification<T> {
  abstract isSatisfiedBy(candidate: T): boolean;
  abstract toSql(): SqlFragment;

  and(other: Specification<T>): Specification<T> {
    return new AndSpecification(this, other);
  }
  or(other: Specification<T>): Specification<T> {
    return new OrSpecification(this, other);
  }
  not(): Specification<T> {
    return new NotSpecification(this);
  }
}

class AndSpecification<T> extends Specification<T> {
  constructor(private readonly left: Specification<T>, private readonly right: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return this.left.isSatisfiedBy(candidate) && this.right.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const l = this.left.toSql();
    const r = this.right.toSql();
    return { text: `(${l.text} AND ${r.text})`, params: [...l.params, ...r.params] };
  }
}

class OrSpecification<T> extends Specification<T> {
  constructor(private readonly left: Specification<T>, private readonly right: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return this.left.isSatisfiedBy(candidate) || this.right.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const l = this.left.toSql();
    const r = this.right.toSql();
    return { text: `(${l.text} OR ${r.text})`, params: [...l.params, ...r.params] };
  }
}

class NotSpecification<T> extends Specification<T> {
  constructor(private readonly inner: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return !this.inner.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const i = this.inner.toSql();
    return { text: `(NOT ${i.text})`, params: i.params };
  }
}
```

Las reglas específicas del dominio son pequeñas, tienen nombre y están parametrizadas. Cada una conoce su propia columna, así que los detalles de SQL se quedan fuera de los servicios que las usan.

```typescript
export type OrderStatus = "pending" | "paid" | "shipped" | "canceled";
export type CustomerTier = "standard" | "gold";

export interface Order {
  id: string;
  status: OrderStatus;
  placedAt: Date;
  shippingCountry: string;
  hasHazardousItems: boolean;
  customerTier: CustomerTier;
}

export class IsPaid extends Specification<Order> {
  isSatisfiedBy(order: Order): boolean {
    return order.status === "paid";
  }
  toSql(): SqlFragment {
    return { text: "status = ?", params: ["paid"] };
  }
}

export class PlacedBefore extends Specification<Order> {
  constructor(private readonly cutoff: Date) {
    super();
  }
  isSatisfiedBy(order: Order): boolean {
    return order.placedAt.getTime() < this.cutoff.getTime();
  }
  toSql(): SqlFragment {
    return { text: "placed_at < ?", params: [this.cutoff] };
  }
}

export class ShipsTo extends Specification<Order> {
  private readonly countries: ReadonlySet<string>;
  constructor(countries: readonly string[]) {
    super();
    if (countries.length === 0) throw new Error("ShipsTo needs at least one country");
    this.countries = new Set(countries);
  }
  isSatisfiedBy(order: Order): boolean {
    return this.countries.has(order.shippingCountry);
  }
  toSql(): SqlFragment {
    const list = [...this.countries];
    return { text: `shipping_country IN (${list.map(() => "?").join(", ")})`, params: list };
  }
}

export class ContainsHazardousItems extends Specification<Order> {
  isSatisfiedBy(order: Order): boolean {
    return order.hasHazardousItems;
  }
  toSql(): SqlFragment {
    return { text: "has_hazardous_items = TRUE", params: [] };
  }
}

export class IsTier extends Specification<Order> {
  constructor(private readonly tier: CustomerTier) {
    super();
  }
  isSatisfiedBy(order: Order): boolean {
    return order.customerTier === this.tier;
  }
  toSql(): SqlFragment {
    return { text: "customer_tier = ?", params: [this.tier] };
  }
}
```

La regla de negocio ahora se lee casi como la frase que usaría el equipo de operaciones. Una función fábrica la construye para un día dado, lo que mantiene el reloj fuera de las especificaciones mismas:

```typescript
export function sameDayDispatch(day: { standardCutoff: Date; goldCutoff: Date }): Specification<Order> {
  const beforeCutoff = new PlacedBefore(day.standardCutoff).or(
    new IsTier("gold").and(new PlacedBefore(day.goldCutoff)),
  );
  return new IsPaid()
    .and(beforeCutoff)
    .and(new ShipsTo(["US", "CA"]))
    .and(new ContainsHazardousItems().not());
}
```

El repositorio acepta cualquier especificación de pedidos y la convierte en una consulta. Nunca necesita un método nuevo como `findPaidUnshippedNonHazardousOrdersBefore`:

```typescript
interface Database {
  query<R>(sql: string, params: readonly unknown[]): Promise<R[]>;
}

interface OrderRow {
  id: string;
  status: OrderStatus;
  placed_at: Date;
  shipping_country: string;
  has_hazardous_items: boolean;
  customer_tier: CustomerTier;
}

export class OrderRepository {
  constructor(private readonly db: Database) {}

  async findMatching(spec: Specification<Order>, limit = 500): Promise<Order[]> {
    const where = spec.toSql();
    const rows = await this.db.query<OrderRow>(
      `SELECT id, status, placed_at, shipping_country, has_hazardous_items, customer_tier
       FROM orders WHERE ${where.text} ORDER BY placed_at LIMIT ?`,
      [...where.params, limit],
    );
    return rows.map((r) => ({
      id: r.id,
      status: r.status,
      placedAt: r.placed_at,
      shippingCountry: r.shipping_country,
      hasHazardousItems: r.has_hazardous_items,
      customerTier: r.customer_tier,
    }));
  }
}
```

Aquí está la misma especificación usada para la selección por el trabajo de despacho y para la validación en el puesto de embalaje:

```typescript
declare const db: Database;
declare function printLabel(order: Order): Promise<void>;
declare function moveToNextDayQueue(order: Order): Promise<void>;

const today = {
  standardCutoff: new Date("2026-12-11T14:00:00-05:00"),
  goldCutoff: new Date("2026-12-11T16:00:00-05:00"),
};
const eligible = sameDayDispatch(today);
const orders = new OrderRepository(db);

// Selection: the 2:05 p.m. job pulls every qualifying order in one query.
const batch = await orders.findMatching(eligible);

// Validation: the packing station rechecks each order, which may have changed since it was picked.
for (const order of batch) {
  if (eligible.isSatisfiedBy(order)) await printLabel(order);
  else await moveToNextDayQueue(order);
}
```

El error de la sección del problema no puede repetirse: la condición de artículos peligrosos existe una sola vez, y tanto el SQL como la verificación en memoria salen del mismo árbol. Las pruebas también son directas. Cada hoja recibe un puñado de pruebas guiadas por tablas, y `sameDayDispatch` recibe pruebas que se leen como la regla de negocio («un pedido oro hecho a las 15:00 hacia Canadá cumple los requisitos»), sin ninguna base de datos de por medio.

## Cuándo usarlo

- Una regla de negocio que clasifica objetos tiene un nombre en el dominio y aparece en más de un lugar, como una insignia de la interfaz, un trabajo por lotes y un validador.
- Necesitas la misma regla tanto para verificar un objeto como para seleccionar muchos del almacenamiento, y quieres que una sola definición impulse ambas cosas.
- Las reglas se construyen a partir de condiciones más pequeñas que son útiles por sí solas, y las personas usuarias o la configuración las combinan (búsquedas guardadas, reglas de elegibilidad, segmentación de promociones).
- A un [Repositorio](../repositorio/) le está brotando un método `findBy...` por cada combinación de condiciones.
- Quieres probar las reglas de elegibilidad o validación como unidades simples sin levantar almacenamiento ni un servicio.
- Necesitas describir las restricciones para construir un objeto nuevo, por ejemplo los requisitos que debe cumplir un envío, un horario o una asignación de contenedores generados.

## Cuándo no usarlo

- La condición aparece una vez y abarca dos campos. Un `if` en línea o un método bien nombrado en la entidad dice lo mismo sin tipos adicionales.
- La regla pertenece de forma natural a la entidad y depende solo de su propio estado, como `order.isCanceled()`. Un método en el objeto del [Modelo de dominio](../modelo-de-dominio/) es más simple y mantiene el comportamiento junto a los datos.
- Sobre todo necesitas consultas ad hoc flexibles a la base de datos (ordenamiento, joins, proyecciones, paginación). Un [Objeto de consulta](../objeto-de-consulta/) o tu constructor de consultas encaja mejor; una especificación describe una regla de dominio, no una consulta completa.
- Las reglas deben editarlas personas que no programan en tiempo de ejecución, o suman cientos con prioridades y resolución de conflictos. Eso apunta hacia un [Motor de reglas](../motor-de-reglas/).
- El algoritmo devuelve algo más rico que un sí o un no (un precio, una ruta, una puntuación). Eso es una [Estrategia](../estrategia/), no una especificación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las reglas de negocio reciben nombres y un solo hogar, acorde con el lenguaje del dominio | Más clases para lo que antes era una expresión booleana |
| Las reglas se componen con `and`, `or`, `not` en reglas nuevas sin rutas de código nuevas | Las traducciones en memoria y al almacenamiento pueden desalinearse a menos que se prueben ambas |
| Una sola definición sirve para validar, seleccionar y construir | No todo predicado se traduce a SQL; algunos obligan a filtrar en memoria |
| Los repositorios se reducen a un método `findMatching` en lugar de un método por combinación | Los árboles compuestos profundos son más difíciles de depurar que una condición plana |
| Las reglas hoja son triviales de probar unitariamente y fáciles de reutilizar | Pasar especificaciones a la capa de persistencia la acopla a los tipos de reglas de dominio |

La tensión central está entre la expresividad y lo directo. Una expresión booleana plana es fácil de leer una vez y difícil de mantener consistente en una base de código; un árbol de especificaciones es consistente por construcción y un poco más difícil de leer en un depurador. El patrón se gana su lugar cuando una regla tiene nombre, se reutiliza y cambia. Mantén las especificaciones hoja diminutas y obvias, dales nombre a las compuestas mediante funciones fábrica como `sameDayDispatch`, y asegúrate de que cada especificación que dice traducirse al almacenamiento tenga una prueba que demuestre que las dos formas coinciden.

## Notas de implementación

- **Mantén puras las especificaciones.** `isSatisfiedBy` debería leer el candidato y sus propios parámetros, nada más. Pasa el reloj, el corte o el inquilino mediante el constructor o una fábrica para que los resultados se puedan repetir y las pruebas no necesiten mocks.
- **Prueba las traducciones unas contra otras.** Para cada especificación, pasa un conjunto de objetos de prueba por `isSatisfiedBy` y por el SQL contra una base de datos de prueba real, y verifica que ambos devuelvan el mismo conjunto. Esto detecta desalineaciones como diferencias en el manejo de zonas horarias o de `NULL`.
- **Decide qué hacer con las reglas que no se pueden traducir.** Algunas reglas, como «la dirección pasa la API de validación de la empresa de mensajería», no pueden convertirse en SQL. Divide la especificación en una parte de almacenamiento y una parte en memoria, o haz que `toSql` lance un error para que nadie reciba en silencio resultados equivocados.
- **Considera un visitante en lugar de `toSql` en cada clase.** Poner el SQL dentro de cada especificación acopla las reglas de dominio a una sola tecnología de almacenamiento. Exponer el árbol a un [Visitante](../visitante/), o a un traductor que lo recorra, te permite agregar traducciones (SQL, un filtro de índice de búsqueda, una cadena de consulta REST) sin editar cada regla. Quienes usan Entity Framework a menudo obtienen esto gratis haciendo que las especificaciones expongan árboles de expresiones de LINQ.
- **Explica los fallos cuando la gente pregunte «¿por qué no?».** Una variante devuelve una lista de los nombres de las hojas no cumplidas en lugar de un booleano desnudo. Es barata de agregar a `And` e invaluable para los paneles de soporte y los mensajes de validación.
- **Usa funciones para la forma ligera.** En TypeScript, `type Spec<T> = (candidate: T) => boolean` más unos pequeños auxiliares `and`/`or`/`not` te dan reglas en memoria componibles casi sin ceremonia. Pasa a objetos cuando necesites traducción, nombres para los logs o parámetros que puedas inspeccionar.
- **La subsunción es una opción avanzada.** Evans y Fowler describen preguntar si una especificación es más general que otra («¿todo pedido que cumple A también cumple B?»). Es útil para el caché y para comparar requisitos, y las implementaciones reales la restringen a tipos de hoja simples porque el caso general es difícil.
- **Vigila la forma del árbol.** Un árbol de especificaciones es un diminuto [Intérprete](../intérprete/) de un lenguaje booleano. Si las personas usuarias pueden construir árboles arbitrarios, limita la profundidad y valida los tipos de hoja que aceptas antes de traducirlos a consultas.

## Usos conocidos

- Spring Data JPA ofrece una interfaz `Specification<T>` con los combinadores `and`, `or`, `not` y `where`, que los repositorios aceptan mediante `JpaSpecificationExecutor`.
- Ardalis.Specification es una biblioteca de .NET muy usada que implementa el patrón encima de Entity Framework Core; la aplicación de referencia eShopOnWeb de Microsoft la usa.
- La guía de Microsoft sobre la arquitectura de microservicios en .NET describe cómo implementar el patrón Specification con repositorios de Entity Framework Core.
- *Domain-Driven Design* de Evans construye sus ejemplos principales en torno al envío y el enrutamiento de carga, donde las especificaciones describen los requisitos de enrutamiento que deben cumplir los itinerarios generados.

## Patrones relacionados

- [Compuesto](../compuesto/): la estructura detrás de `And`, `Or` y `Not`; un árbol de especificaciones es un compuesto de predicados.
- [Intérprete](../intérprete/): un árbol de especificaciones es un pequeño intérprete de expresiones booleanas sobre objetos de dominio.
- [Objeto de consulta](../objeto-de-consulta/): representa una consulta a la base de datos como un objeto; una especificación representa una regla de dominio que puede traducirse a una consulta.
- [Repositorio](../repositorio/): el consumidor más común, que acepta una especificación en lugar de una lista creciente de métodos de búsqueda.
- [Estrategia](../estrategia/): también es un objeto que contiene comportamiento, pero elige entre algoritmos que calculan resultados; una especificación solo responde sí o no.
- [Objeto de valor](../objeto-de-valor/): las especificaciones deberían ser valores inmutables definidos por sus parámetros.
- [Visitante](../visitante/): una forma limpia de traducir un árbol de especificaciones a SQL o a otros lenguajes de consulta sin poner código de almacenamiento en cada regla.
- [Motor de reglas](../motor-de-reglas/): la alternativa más pesada cuando las reglas son muchas, se editan desde fuera o necesitan resolución de conflictos.

## Referencias y lecturas adicionales

- Eric Evans y Martin Fowler, «Specifications», 1997. El artículo que describió primero el patrón, incluidos la validación, la selección, la construcción a medida y la subsunción. <https://martinfowler.com/apsupp/spec.pdf>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Presenta Specification en el capítulo «Making Implicit Concepts Explicit» y desarrolla las especificaciones combinables en la discusión del diseño flexible. <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Ver «Query Object» y «Repository». <https://martinfowler.com/eaaCatalog/queryObject.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Ver «Composite» e «Interpreter».
- Microsoft, «Implement the infrastructure persistence layer with Entity Framework Core», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-implementation-entity-framework-core>
- Documentación de referencia de Spring Data JPA, «Specifications». <https://docs.spring.io/spring-data/jpa/reference/jpa/specifications.html>
- Steve Smith y colaboradores, Ardalis.Specification. <https://github.com/ardalis/Specification>
- Wikipedia, «Specification pattern». <https://en.wikipedia.org/wiki/Specification_pattern>
