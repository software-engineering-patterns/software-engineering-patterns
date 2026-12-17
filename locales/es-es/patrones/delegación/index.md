---
title: Delegación
slug: delegación
category: object-oriented-design
kind: pattern
summary: Haz que un objeto entregue parte de su trabajo a otro objeto que guarda, en lugar de heredar ese trabajo de una superclase, para que la reutilización venga de una composición que tú controlas.
aliases:
  - Reenvío
  - Patrón de delegación
  - Delegation
  - Forwarding
  - Delegation pattern
tags:
  - composition
  - code-reuse
  - inheritance
  - prototypes
related:
  - composición-sobre-herencia
  - decorador
  - proxy
  - estrategia
  - reemplazar-superclase-con-delegado
  - reemplazar-subclase-con-delegado
  - intermediario-innecesario
  - mixin
---
# Delegación

## Resumen

Delegar significa que un objeto responde algunas solicitudes pasándoselas a otro objeto, su delegado, en lugar de manejarlas por su cuenta o de heredar su manejo de una superclase. El objeto que delega elige exactamente qué exponer, puede intercambiar al delegado en tiempo de ejecución y conserva sus propias invariantes. La delegación es el mecanismo que hay debajo de muchos patrones conocidos, como la [Estrategia](../estrategia/), el [Decorador](../decorador/) y el [Proxy](../proxy/), y es la forma práctica de la [Composición sobre herencia](../composición-sobre-herencia/).

## También conocido como

Reenvío (Forwarding) y patrón de delegación (Delegation pattern). En sentido estricto son cosas distintas, y la diferencia importa:

- **La delegación en el sentido de Henry Lieberman** (1986) es un mecanismo del lenguaje: cuando un objeto pasa un mensaje a su delegado, `this` (o `self`) sigue refiriéndose al receptor original. La cadena de prototipos de JavaScript y el lenguaje Self funcionan así.
- **El [reenvío](https://en.wikipedia.org/wiki/Forwarding_(object-oriented_programming))** es lo que hace la mayoría del código basado en clases: el envoltorio llama a un método del auxiliar, y dentro de ese método `this` es el auxiliar.
- **El delegado en el sentido de Cocoa** es un objeto que un framework consulta para personalizar el comportamiento, como una vista de tabla que le pregunta a su delegado qué altura debe tener una fila.

La mayor parte de la «delegación» cotidiana en TypeScript es reenvío, a veces con el delegador pasándose a sí mismo para que el delegado pueda llamarlo de vuelta. Esta página cubre los tres y dice cuál usa cada ejemplo. El [artículo de Wikipedia sobre la delegación](https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)) trata con más profundidad el sentido a nivel del lenguaje.

## Intención

Reutilizar comportamiento componiendo objetos en tiempo de ejecución en lugar de heredar de clases en tiempo de compilación, para que el objeto que reutiliza controle su propia interfaz y pueda cambiar el objeto en el que se apoya. El libro *Design Patterns* describe la delegación como una forma de hacer que la composición sea tan poderosa para la reutilización como la herencia.

## Problema

Considera la parte de control de existencias de un sistema de almacén. Los niveles de existencias son un mapeo de SKU a cantidad, y alguien notó que JavaScript ya tiene un `Map`. Así que la primera versión tiene este aspecto:

```typescript
class StockLevels extends Map<string, number> {
  reserve(sku: string, quantity: number): void {
    const available = this.get(sku) ?? 0;
    if (quantity > available) throw new Error(`Insufficient stock for ${sku}`);
    this.set(sku, available - quantity);
  }
}
```

Funcionó durante un sprint. Luego salieron los problemas. Un desarrollador llamó a `stock.set("KETTLE-01", -4)` durante una corrección de datos, porque `set` es público y acepta cualquier número. Otro llamó a `stock.clear()` en un auxiliar de pruebas que por accidente se ejecutó contra una instancia compartida. El equipo de auditoría pidió que se registrara cada cambio de existencias, así que alguien sobrescribió `set` para agregar a un log de auditoría, y luego descubrió que el constructor de `Map` llama a `set` para cada entrada inicial, lo que producía registros de auditoría de datos que solo se habían cargado de la base de datos. Por último, el equipo quiso mover los niveles de existencias a Redis, y encontró que cada llamador dependía de la interfaz completa de `Map`, incluidos `forEach`, `entries` y `size`.

La herencia hizo que `StockLevels` prometiera todo lo que promete un `Map`, ató su comportamiento a las llamadas internas que `Map` se hace a sí mismo y fijó su almacenamiento en tiempo de compilación. Nada de eso era intencional. La clase quería un lugar para guardar números, no ser un mapa.

## Contexto y fuerzas

- **Quieres reutilización, no una relación «es un».** `StockLevels` usa un mapa; no es uno.
- **La interfaz pública debería ser tuya.** Exponer cada método heredado les da a quienes llaman formas de romper las invariantes.
- **Los detalles internos de la superclase no son un contrato estable.** Sobrescribir un método que la superclase se llama a sí misma te acopla a su implementación, el problema de la «clase base frágil».
- **Puede que el colaborador necesite cambiar.** En memoria hoy, un almacén remoto mañana, un falso en las pruebas.
- **El reenvío tiene un coste.** Cada operación expuesta necesita un método que pase la llamada, y demasiado reenvío produce clases que no hacen nada más.
- **A veces el auxiliar necesita a quien llama.** Un delegado que toma decisiones puede necesitar hacerle preguntas al objeto que delega, lo que introduce una referencia de vuelta.

## Solución

Guarda el auxiliar en un campo y reenvíale solo las solicitudes que tienen sentido para tu clase. Cuando el delegado necesite contexto, pasa el objeto que delega (o los datos que necesita) como argumento.

Los participantes son:

- **Delegador**: el objeto con el que hablan los clientes. Es dueño de la interfaz pública y de las invariantes.
- **Delegado**: el objeto que hace parte del trabajo. Está tipado por una interfaz para que se pueda reemplazar.
- **Cliente**: el código que usa al delegador y nunca ve al delegado.

El propio ejemplo de GoF es una `Window` que delega el cálculo del área a un `Rectangle` en lugar de heredar de él. El mismo movimiento aparece cada vez que una clase obtiene un colaborador por su constructor, que es simple [Inyección de dependencias](../inyección-de-dependencias/). Los patrones construidos sobre la delegación difieren en su intención: la Estrategia delega un algoritmo para que pueda variar, el Decorador delega a la misma interfaz mientras agrega comportamiento, el Proxy delega mientras controla el acceso y el [Estado](../estado/) delega a un objeto que cambia a medida que cambia el estado del delegador.

## Estructura

```mermaid
classDiagram
    class StockLevels {
        -store: StockStore
        -policy: ReorderPolicy
        +available(sku) number
        +reserve(sku, qty)
        +receive(sku, qty)
    }
    class StockStore {
        <<interface>>
        +get(sku) number
        +set(sku, qty)
    }
    class ReorderPolicy {
        <<interface>>
        +check(sku, levels) ReorderRequest or null
    }
    class InMemoryStockStore
    class MinMaxReorderPolicy
    StockLevels o--> StockStore : forwards storage
    StockLevels o--> ReorderPolicy : delegates decision
    StockStore <|.. InMemoryStockStore
    ReorderPolicy <|.. MinMaxReorderPolicy
    ReorderPolicy ..> StockLevels : calls back
```

`StockLevels` expone tres operaciones de dominio y conserva sus invariantes. Las solicitudes de almacenamiento se reenvían a un `StockStore`, que puede estar en memoria, en Redis o ser un falso de prueba. Las decisiones de reposición se delegan a una `ReorderPolicy`, y `StockLevels` se pasa a sí mismo a la política para que pueda leer los niveles actuales. Esa referencia de vuelta es la aproximación basada en clases a la delegación de Lieberman: el delegado trabaja en el contexto del receptor original.

## Ejemplo

El delegado de almacenamiento tiene una interfaz deliberadamente estrecha. `StockLevels` expone solo lo que tiene sentido para las existencias.

```typescript
interface StockStore {
  get(sku: string): number;
  set(sku: string, quantity: number): void;
}

class InMemoryStockStore implements StockStore {
  readonly #levels = new Map<string, number>();
  constructor(initial: Iterable<[string, number]> = []) {
    for (const [sku, qty] of initial) this.#levels.set(sku, qty);
  }
  get(sku: string) { return this.#levels.get(sku) ?? 0; }
  set(sku: string, quantity: number) { this.#levels.set(sku, quantity); }
}

interface ReorderRequest { sku: string; quantity: number }

interface ReorderPolicy {
  check(sku: string, levels: Pick<StockLevels, "available">): ReorderRequest | null;
}

class MinMaxReorderPolicy implements ReorderPolicy {
  constructor(private readonly rules: Record<string, { min: number; max: number }>) {}

  check(sku: string, levels: Pick<StockLevels, "available">): ReorderRequest | null {
    const rule = this.rules[sku];
    if (!rule) return null;
    const onHand = levels.available(sku);
    return onHand < rule.min ? { sku, quantity: rule.max - onHand } : null;
  }
}
```

El delegador es dueño de las reglas y de la pista de auditoría, y reenvía todo lo demás:

```typescript
interface StockChange { sku: string; delta: number; reason: "reserve" | "receive"; at: Date }

class StockLevels {
  readonly #audit: StockChange[] = [];

  constructor(
    private readonly store: StockStore,
    private readonly policy: ReorderPolicy,
    private readonly onReorder: (request: ReorderRequest) => void,
  ) {}

  available(sku: string): number {
    return this.store.get(sku); // plain forwarding
  }

  reserve(sku: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    const onHand = this.store.get(sku);
    if (quantity > onHand) throw new Error(`Insufficient stock for ${sku}: ${onHand} on hand`);
    this.#apply(sku, -quantity, "reserve");
    const request = this.policy.check(sku, this); // delegate gets the delegator
    if (request) this.onReorder(request);
  }

  receive(sku: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    this.#apply(sku, quantity, "receive");
  }

  history(): readonly StockChange[] {
    return this.#audit;
  }

  #apply(sku: string, delta: number, reason: StockChange["reason"]): void {
    this.store.set(sku, this.store.get(sku) + delta);
    this.#audit.push({ sku, delta, reason, at: new Date() });
  }
}

const stock = new StockLevels(
  new InMemoryStockStore([["KETTLE-01", 12], ["MUG-02", 40]]),
  new MinMaxReorderPolicy({ "KETTLE-01": { min: 5, max: 20 } }),
  (r) => console.log(`Reorder ${r.quantity} x ${r.sku}`),
);

stock.reserve("KETTLE-01", 8); // logs "Reorder 16 x KETTLE-01"
console.log(stock.available("KETTLE-01"), stock.history().length); // 4 1
// stock.set(...) and stock.clear() no longer exist, and loading data creates no audit records.
```

Fíjate en que la política recibe `Pick<StockLevels, "available">`, no toda la clase. Pasar al delegador es útil, pero estrechar lo que el delegado puede ver evita que la referencia de vuelta se vuelva una dependencia en dos sentidos sobre todo.

Para comparar, esta es la delegación en el sentido de Lieberman, que JavaScript te da mediante prototipos. El método se encuentra en el prototipo, pero `this` es el objeto que recibió la llamada:

```typescript
interface Warehouse { code: string; cutoffHour: number; label(): string }

const defaults: Warehouse = {
  code: "DEFAULT",
  cutoffHour: 15,
  label() { return `${this.code} (orders before ${this.cutoffHour}:00 ship today)`; },
};

const berlin: Warehouse = Object.create(defaults);
berlin.code = "BER-1";

console.log(berlin.label()); // "BER-1 (orders before 15:00 ship today)"
```

`berlin` no tiene `label` ni `cutoffHour` propios; delega ambos a `defaults`, y `label` ve `berlin.code` porque `this` sigue siendo `berlin`. Así funcionan por debajo las clases de JavaScript, y por eso la delegación y la herencia son parientes cercanos en ese lenguaje.

## Cuándo usarlo

- Quieres reutilizar el comportamiento de una clase sin exponer toda su interfaz ni heredar sus invariantes (ni su capacidad de romper las tuyas).
- El colaborador debería poder reemplazarse en tiempo de ejecución o en las pruebas: almacenamiento, transporte, reglas de precios, políticas.
- Una subclase sobrescribe métodos de la superclase que la superclase llama internamente, y sigues tropezando con el orden de esas llamadas.
- Un objeto necesita comportamiento de varias fuentes, cosa que la herencia simple no puede dar.
- Un framework te permite personalizar el comportamiento aportando un objeto al que llama de vuelta (un delegado al estilo de Cocoa, un objeto manejador de eventos, una interfaz de ganchos).
- Estás refactorizando para alejarte de la herencia con [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/) o [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/).

## Cuándo no usarlo

- La relación realmente es «es un», la subclase respeta el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/) y quieres la interfaz completa. Ahí la herencia es más corta y más clara.
- Reenviarías casi cada método sin cambios. Esa clase es un [Intermediario innecesario](../intermediario-innecesario/); quítala y deja que los clientes usen al delegado, o reconsidera la herencia.
- La indirección adicional quedaría en un bucle crítico y el perfilado muestra que importa. Es raro, pero real en código numérico.
- Solo necesitas agregar unos cuantos métodos a un tipo que controlas. Agrégalos, en lugar de construir un envoltorio.
- El delegado necesita gran parte del estado privado del delegador para hacer su trabajo. Eso es [Envidia de funcionalidad](../envidia-de-funcionalidad/) disfrazada, y la lógica probablemente pertenece al delegador.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El delegador controla su interfaz pública y sus invariantes | Cada operación expuesta necesita un método de reenvío |
| Los delegados se pueden intercambiar en tiempo de ejecución y falsificar en las pruebas | El comportamiento se reparte entre objetos, así que leer una clase cuenta menos de la historia |
| Sin dependencia de las llamadas internas de una superclase a sí misma | La identidad puede confundir: el delegador y el delegado son objetos distintos |
| Reutilización de varios colaboradores a la vez | Las referencias de vuelta del delegado al delegador pueden crear un acoplamiento fuerte en dos sentidos |
| Costuras claras para patrones como Estrategia, Decorador y Proxy | Las cadenas largas de delegación son difíciles de depurar y pueden ocultar [Cadenas de mensajes](../cadenas-de-mensajes/) |

La tensión central está entre el control y la comodidad. La herencia te da cada método gratis, incluidos los que no querías, y te acopla a cómo se llama a sí mismo el padre. La delegación te da solo lo que escribes, lo cual es más seguro y más flexible pero significa más código y más objetos. Elige la delegación cuando la interfaz que quieres ofrecer difiera de la interfaz de lo que estás reutilizando; elige la herencia cuando sean realmente la misma y el padre se haya diseñado para extenderse.

## Notas de implementación

- **Tipa al delegado por interfaz.** Depende de `StockStore`, no de `InMemoryStockStore`, para que puedas sustituirlo.
- **Estrecha las referencias de vuelta.** Cuando un delegado necesite al delegador, pasa un tipo estrecho (`Pick` o una interfaz pequeña) en lugar de toda la clase.
- **Genera el reenvío solo cuando valga la pena.** TypeScript no tiene sintaxis integrada de delegación. La palabra clave `by` de Kotlin y características similares generan los métodos de reenvío; en TypeScript, escríbelos a mano y expón menos métodos en lugar de recurrir a un objeto `Proxy` que reenvía todo de forma dinámica.
- **Cuida `this` al pasar métodos.** `store.get` pasado como callback pierde su receptor. Usa funciones flecha o `bind`.
- **Cuida la identidad de los objetos.** Si quienes llaman comparan objetos o los usan como claves de mapa, decide si deben ver al delegador o al delegado, y sé consistente.
- **No reenvíes a todo.** Si los métodos de una clase son todos reenvíos de una línea, considera [Eliminar intermediario](../eliminar-intermediario/).
- **Prueba al delegador con un delegado falso.** `InMemoryStockStore` ya lo es; una `ReorderPolicy` stub que siempre devuelve `null` aísla la lógica de reservas.

## Usos conocidos

- La cadena de prototipos de JavaScript implementa la delegación en el sentido de Lieberman: las búsquedas de propiedades que fallan en un objeto continúan en su prototipo, con `this` ligado al objeto original.
- El lenguaje Self, que inspiró el modelo de objetos de JavaScript, se construyó sobre prototipos y delegación.
- Kotlin soporta la delegación de clases con la palabra clave `by`, generando métodos de reenvío a un delegado que implementa la misma interfaz.
- UIKit y AppKit de Apple usan objetos delegados en todas partes, por ejemplo `UITableViewDelegate`, que una vista de tabla consulta para decisiones de diseño y selección.
- `java.util.Collections.unmodifiableList` de Java y envoltorios similares reenvían las lecturas a una colección de respaldo y rechazan las escrituras.

## Patrones relacionados

- [Composición sobre herencia](../composición-sobre-herencia/): el principio; la delegación es su mecanismo cotidiano.
- [Estrategia](../estrategia/): delega un algoritmo a un objeto intercambiable.
- [Decorador](../decorador/): delega a un objeto con la misma interfaz mientras agrega comportamiento a su alrededor.
- [Proxy](../proxy/): delega a un sujeto real mientras controla el acceso a él.
- [Mixin](../mixin/): una forma alternativa de reutilizar comportamiento que lo mantiene dentro de la cadena de clases propia del objeto.
- [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/): la refactorización de la versión `extends Map` a la versión que delega.
- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/): convierte en delegados las variaciones expresadas como subclases.
- [Intermediario innecesario](../intermediario-innecesario/): el olor de la delegación en exceso.

## Referencias y lecturas adicionales

- Henry Lieberman, «Using Prototypical Objects to Implement Shared Behavior in Object-Oriented Systems», en *Proceedings of OOPSLA '86*, ACM, 1986. El artículo que definió la delegación como un mecanismo del lenguaje.
- David Ungar y Randall B. Smith, «Self: The Power of Simplicity», en *Proceedings of OOPSLA '87*, ACM, 1987. Un lenguaje basado en prototipos construido sobre la delegación.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El capítulo 1 discute la delegación y la composición frente a la herencia.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 18, «Favor composition over inheritance», con el ejemplo del envoltorio de reenvío y la distinción con la delegación verdadera.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. «Replace Superclass with Delegate», «Replace Subclass with Delegate», «Hide Delegate» y «Remove Middle Man». <https://martinfowler.com/books/refactoring.html>
- MDN Web Docs, «Inheritance and the prototype chain». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain>
- Documentación de Kotlin, «Delegation». <https://kotlinlang.org/docs/delegation.html>
- Apple Developer Documentation, «UITableViewDelegate». <https://developer.apple.com/documentation/uikit/uitableviewdelegate>
- Wikipedia, «Delegation pattern». <https://en.wikipedia.org/wiki/Delegation_pattern>
