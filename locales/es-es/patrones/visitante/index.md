---
title: Visitante
slug: visitante
category: object-oriented-design
kind: pattern
summary: Representa una operación sobre los elementos de una estructura de objetos como un objeto separado, para que puedas agregar operaciones nuevas sin cambiar las clases de los elementos.
aliases:
  - Visitor
tags:
  - gof
  - behavioral
  - double-dispatch
  - syntax-trees
related:
  - doble-despacho
  - compuesto
  - intérprete
  - iterador
  - tipo-de-datos-algebraico
  - principio-abierto-cerrado
  - estrategia
---
# Visitante

## Resumen

El Visitante toma una operación que de otro modo estaría repartida como un método en cada clase de una estructura (evaluar, imprimir, validar) y la reúne en un solo objeto visitante con un método por tipo de elemento. Cada elemento tiene un único método `accept(visitor)` que llama de vuelta al método correcto del visitante, una técnica llamada [doble despacho](https://en.wikipedia.org/wiki/Double_dispatch). Así puedes agregar operaciones nuevas escribiendo visitantes nuevos, sin tocar las clases de los elementos.

## Intención

Representar una operación que se realiza sobre los elementos de una estructura de objetos. El Visitante te permite definir una operación nueva sin cambiar las clases de los elementos sobre los que opera. Es la redacción del libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns), y es precisa sobre el trato: las operaciones nuevas son baratas, los tipos de elemento nuevos no.

## Problema

Un motor de promociones permite que el equipo de marketing construya reglas de elegibilidad para descuentos: «clientes oro que compren la tetera KETTLE-01 o gasten al menos 100 $, a menos que el carrito contenga una tarjeta de regalo». Las reglas son árboles hechos de unos cuantos tipos de nodo: subtotal mínimo, contiene SKU, nivel del cliente y los combinadores todos-de, alguno-de y no. Marketing los construye en una pantalla de administración, y los árboles se guardan como JSON.

La primera operación fue la evaluación: ¿cumple este carrito los requisitos? Así que cada clase de nodo obtuvo un método `evaluate(cart)`. Luego la pantalla de administración necesitó una descripción legible, así que cada clase obtuvo `describe()`. Después el equipo de caché necesitó saber qué SKU menciona una regla, para que la tienda invalide las promociones cuando esos productos cambien: cada clase obtuvo `referencedSkus()`. Luego el equipo de precios quiso una estimación de coste para rechazar reglas demasiado costosas de ejecutar en el checkout. Después cumplimiento quiso una verificación de reglas que apunten a categorías protegidas.

Cada requisito nuevo edita las seis clases de nodo. Las clases de nodo, que deberían ser un vocabulario pequeño y estable, ahora importan auxiliares de formato, claves de caché y listas de cumplimiento. El código para «describir una regla» está repartido en seis archivos, así que revisarlo implica abrirlos todos. Y cada equipo necesita cambiar los mismos archivos centrales para su propia funcionalidad, así que chocan constantemente.

Los tipos de nodo casi no cambian. Las operaciones siguen llegando. Quieres cada operación en un solo lugar.

## Contexto y fuerzas

- **La estructura es estable.** El conjunto de tipos de elemento (aquí, tipos de nodo de reglas) cambia rara vez, y agregar uno es un evento deliberado y revisado.
- **Las operaciones se multiplican.** Llegan con regularidad análisis, transformaciones y representaciones nuevas de la estructura, a menudo de equipos distintos.
- **Cada operación necesita lógica específica por tipo.** Describir un nodo todos-de es distinto de describir una verificación de SKU, así que no puedes escribir un solo método genérico.
- **Las operaciones deberían ser cohesivas.** Toda la lógica de «describir» pertenece junta, junto con cualquier estado que acumule.
- **Las clases de elemento deberían mantenerse enfocadas.** Deberían modelar el dominio, no hospedar cada preocupación que quiera recorrerlas.
- **El despacho simple no basta.** La mayoría de los lenguajes orientados a objetos eligen un método según el tipo de un solo objeto; necesitas que la elección dependa tanto de la operación como del tipo de elemento.

## Solución

Declara una interfaz de visitante con un método por cada tipo de elemento concreto, como `visitMinSubtotal` y `visitAllOf`. Dale a cada elemento un método `accept(visitor)` que llame al método del visitante para su propio tipo, pasándose a sí mismo. Escribe cada operación como una clase que implementa la interfaz del visitante. Para ejecutar una operación, llama a `element.accept(operation)`.

Los participantes son:

- **Visitante**: la interfaz con un método `visitX` por tipo de elemento concreto. Hacerla genérica en el tipo del resultado, `RuleVisitor<R>`, permite que cada operación devuelva su propio tipo de valor.
- **Visitantes concretos**: las operaciones, como `Evaluate`, `Describe` y `ReferencedSkus`. Cada uno guarda su propio estado, como el carrito que se evalúa.
- **Elemento**: la interfaz con `accept(visitor)`.
- **Elementos concretos**: las clases de nodo. Cada `accept` es una línea y nunca cambia.
- **Estructura de objetos**: la colección o el árbol de elementos, a menudo un [Compuesto](../compuesto/). Aquí, los nodos compuestos guardan hijos, y los visitantes descienden recursivamente en ellos.

Las dos llamadas (`rule.accept(visitor)` y luego `visitor.visitAllOf(rule)`) son el doble despacho. La primera selecciona según el tipo del elemento, la segunda según el tipo del visitante, así que el método que se ejecuta depende de ambos.

## Estructura

```mermaid
classDiagram
    class Rule {
        <<interface>>
        +accept(visitor) R
    }
    class RuleVisitor~R~ {
        <<interface>>
        +visitMinSubtotal(rule) R
        +visitContainsSku(rule) R
        +visitCustomerTier(rule) R
        +visitAllOf(rule) R
        +visitAnyOf(rule) R
        +visitNot(rule) R
    }
    class MinSubtotal
    class ContainsSku
    class AllOf {
        +rules: Rule[]
    }
    class Evaluate
    class Describe
    class ReferencedSkus
    Rule <|.. MinSubtotal
    Rule <|.. ContainsSku
    Rule <|.. AllOf
    AllOf o--> Rule : children
    RuleVisitor <|.. Evaluate
    RuleVisitor <|.. Describe
    RuleVisitor <|.. ReferencedSkus
    Rule ..> RuleVisitor : accept calls
```

El diagrama omite `CustomerTierIs`, `AnyOf` y `Not` por espacio; siguen la misma forma. Los elementos dependen solo de la interfaz del visitante. Cada visitante concreto implementa cada método `visit`. Agregar una operación nueva significa agregar una caja a la derecha; agregar un tipo de elemento nuevo significa agregar un método a `RuleVisitor` y, por lo tanto, a cada visitante de la derecha.

## Ejemplo

Las clases de elemento son pequeñas. Su único comportamiento es `accept`.

```typescript
type Tier = "standard" | "gold" | "platinum";

interface RuleVisitor<R> {
  visitMinSubtotal(rule: MinSubtotal): R;
  visitContainsSku(rule: ContainsSku): R;
  visitCustomerTier(rule: CustomerTierIs): R;
  visitAllOf(rule: AllOf): R;
  visitAnyOf(rule: AnyOf): R;
  visitNot(rule: Not): R;
}

interface Rule {
  accept<R>(visitor: RuleVisitor<R>): R;
}

class MinSubtotal implements Rule {
  constructor(readonly cents: number) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitMinSubtotal(this); }
}

class ContainsSku implements Rule {
  constructor(readonly sku: string) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitContainsSku(this); }
}

class CustomerTierIs implements Rule {
  constructor(readonly tier: Tier) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitCustomerTier(this); }
}

class AllOf implements Rule {
  constructor(readonly rules: readonly Rule[]) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitAllOf(this); }
}

class AnyOf implements Rule {
  constructor(readonly rules: readonly Rule[]) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitAnyOf(this); }
}

class Not implements Rule {
  constructor(readonly rule: Rule) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitNot(this); }
}
```

Cada operación es una clase, con toda su lógica junta:

```typescript
interface CartSnapshot {
  subtotalCents: number;
  skus: ReadonlySet<string>;
  customerTier: Tier;
}

class Evaluate implements RuleVisitor<boolean> {
  constructor(private readonly cart: CartSnapshot) {}
  visitMinSubtotal(r: MinSubtotal): boolean { return this.cart.subtotalCents >= r.cents; }
  visitContainsSku(r: ContainsSku): boolean { return this.cart.skus.has(r.sku); }
  visitCustomerTier(r: CustomerTierIs): boolean { return this.cart.customerTier === r.tier; }
  visitAllOf(r: AllOf): boolean { return r.rules.every((child) => child.accept(this)); }
  visitAnyOf(r: AnyOf): boolean { return r.rules.some((child) => child.accept(this)); }
  visitNot(r: Not): boolean { return !r.rule.accept(this); }
}

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

class Describe implements RuleVisitor<string> {
  visitMinSubtotal(r: MinSubtotal): string { return `subtotal is at least ${dollars(r.cents)}`; }
  visitContainsSku(r: ContainsSku): string { return `cart contains ${r.sku}`; }
  visitCustomerTier(r: CustomerTierIs): string { return `customer is ${r.tier}`; }
  visitAllOf(r: AllOf): string { return `(${r.rules.map((c) => c.accept(this)).join(" and ")})`; }
  visitAnyOf(r: AnyOf): string { return `(${r.rules.map((c) => c.accept(this)).join(" or ")})`; }
  visitNot(r: Not): string { return `not ${r.rule.accept(this)}`; }
}

class ReferencedSkus implements RuleVisitor<string[]> {
  visitMinSubtotal(): string[] { return []; }
  visitContainsSku(r: ContainsSku): string[] { return [r.sku]; }
  visitCustomerTier(): string[] { return []; }
  visitAllOf(r: AllOf): string[] { return r.rules.flatMap((c) => c.accept(this)); }
  visitAnyOf(r: AnyOf): string[] { return r.rules.flatMap((c) => c.accept(this)); }
  visitNot(r: Not): string[] { return r.rule.accept(this); }
}
```

Usarlas es igual para todas las operaciones:

```typescript
const goldKettlePromo: Rule = new AllOf([
  new CustomerTierIs("gold"),
  new AnyOf([new ContainsSku("KETTLE-01"), new MinSubtotal(10_000)]),
  new Not(new ContainsSku("GIFT-CARD")),
]);

const cart: CartSnapshot = {
  subtotalCents: 6_499,
  skus: new Set(["KETTLE-01", "MUG-02"]),
  customerTier: "gold",
};

console.log(goldKettlePromo.accept(new Evaluate(cart)));   // true
console.log(goldKettlePromo.accept(new Describe()));
// (customer is gold and (cart contains KETTLE-01 or subtotal is at least $100.00) and not cart contains GIFT-CARD)
console.log(goldKettlePromo.accept(new ReferencedSkus())); // ["KETTLE-01", "GIFT-CARD"]
```

Cuando cumplimiento pida su verificación el próximo trimestre, escribirá una clase nueva que implemente `RuleVisitor<string[]>` y devuelva las violaciones. Ninguna clase de nodo cambia. Y cuando alguien agregue un séptimo tipo de nodo, el compilador listará cada visitante al que le falte el método nuevo, que es exactamente la lista de operaciones que necesitan una decisión.

En TypeScript a menudo obtienes los mismos beneficios con menos código mediante una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) y un `switch` exhaustivo, porque el lenguaje puede despachar directamente sobre el campo `kind`:

```typescript
type RuleNode =
  | { kind: "minSubtotal"; cents: number }
  | { kind: "containsSku"; sku: string }
  | { kind: "allOf"; rules: RuleNode[] }
  | { kind: "not"; rule: RuleNode };

function referencedSkus(node: RuleNode): string[] {
  switch (node.kind) {
    case "minSubtotal": return [];
    case "containsSku": return [node.sku];
    case "allOf": return node.rules.flatMap(referencedSkus);
    case "not": return referencedSkus(node.rule);
    default: {
      const unhandled: never = node; // compile error if a kind is missing
      throw new Error(`unknown rule ${JSON.stringify(unhandled)}`);
    }
  }
}
```

Esta es la respuesta funcional al mismo problema, un [Tipo de datos algebraico](../tipo-de-datos-algebraico/) con [coincidencia de patrones](https://en.wikipedia.org/wiki/Pattern_matching). También se mapea directamente al JSON que guarda la pantalla de administración. Prefiérela para datos que te pertenecen; conserva el Visitante basado en clases cuando los elementos tengan comportamiento o invariantes propias, o cuando extiendas una biblioteca que ya expone una interfaz de visitante.

## Cuándo usarlo

- Los tipos de elemento de una estructura son estables, pero sigues agregando operaciones sobre ellos.
- Muchas operaciones distintas y sin relación necesitan lógica específica por tipo para cada elemento, y no quieres atiborrar con ellas las clases de los elementos.
- Trabajas con [árboles sintácticos abstractos](https://en.wikipedia.org/wiki/Abstract_syntax_tree): compiladores, linters, formateadores de código, constructores de consultas y motores de reglas.
- Las operaciones necesitan acumular estado a lo largo de un recorrido (una tabla de símbolos, un coste acumulado, una lista de violaciones), lo que encaja de forma natural en los campos de un visitante.
- Distintos equipos son dueños de distintas operaciones y no deberían necesitar editar clases de elementos compartidas.
- Tu lenguaje no tiene coincidencia de patrones sobre tipos y quieres que el compilador señale cada operación a la que le falte un tipo de elemento nuevo.

## Cuándo no usarlo

- Los tipos de elemento cambian a menudo. Cada tipo nuevo obliga a cambiar la interfaz del visitante y cada visitante, lo contrario de lo que el patrón optimiza.
- Solo hay una o dos operaciones. Los métodos en los elementos, o el polimorfismo simple, son más sencillos.
- Tu lenguaje tiene uniones discriminadas y coincidencia de patrones exhaustiva (TypeScript, Rust, Kotlin, Scala, F#, Java y C# modernos). La forma de unión y switch de arriba da la misma seguridad con menos ceremonia.
- Las operaciones necesitan acceso privado a los detalles internos de los elementos. Los visitantes trabajan a través de miembros públicos, así que tendrías que debilitar el encapsulamiento.
- Solo necesitas recorrer una estructura y hacer lo mismo en cada elemento. Eso es un [Iterador](../iterador/) o una simple función recursiva.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Se agregan operaciones nuevas sin tocar las clases de los elementos | Los tipos de elemento nuevos requieren cambiar cada visitante |
| La lógica y el estado de cada operación viven juntos en una clase | Las clases de elemento deben exponer suficiente estado público para que los visitantes funcionen |
| Las clases de elemento se mantienen pequeñas y enfocadas en el dominio | El despacho en dos pasos a través de `accept` es indirecto y confunde a quienes llegan nuevos |
| El compilador señala los visitantes a los que les falta un tipo de elemento | Código repetitivo: un `accept` por elemento y un método por elemento en cada visitante |
| Funciona entre jerarquías de clases que no comparten una clase base útil | Es fácil que el orden de recorrido se vuelva inconsistente cuando cada visitante desciende por su cuenta |

La tensión central es el [problema de la expresión](https://en.wikipedia.org/wiki/Expression_problem): puedes hacer fácil agregar tipos nuevos o fácil agregar operaciones nuevas, pero los diseños ordinarios no hacen fáciles ambas cosas. El código orientado a objetos clásico (un método por operación en cada clase) abarata los tipos nuevos y encarece las operaciones nuevas. El Visitante lo invierte. Elígelo cuando tu estructura sea estable y tus operaciones no, y sé honesto sobre cuál de las dos está cambiando realmente.

## Notas de implementación

- **Decide quién recorre.** Descender recursivamente dentro del visitante (como arriba) le da a cada operación control sobre el orden y el cortocircuito. Un recorredor separado que llama al visitante en cada nodo elimina el código de recursión repetido, pero dificulta la salida anticipada. Los compiladores a menudo ofrecen ambos.
- **Devuelve valores en lugar de mutar.** Un `RuleVisitor<R>` genérico permite que los visitantes devuelvan resultados, lo que se compone mejor que visitantes que escriben en un campo compartido. Usa campos acumuladores solo cuando el resultado se construya de forma natural poco a poco, como una tabla de símbolos.
- **Ofrece un visitante base predeterminado.** Una clase base cuyos métodos descienden a los hijos y devuelven un valor neutro permite que cada visitante concreto sobrescriba solo los nodos que le importan. Los visitantes de Babel y ESLint funcionan así, indexados por tipo de nodo.
- **Nombra los métodos por tipo.** Usa `visitAllOf` en lugar de sobrecargar `visit`; TypeScript no tiene sobrecarga en tiempo de ejecución, y los nombres distintos hacen explícito el despacho.
- **Considera el Visitante acíclico para jerarquías abiertas.** La variante de Robert C. Martin reemplaza la única interfaz de visitante por una interfaz pequeña por tipo de elemento y una verificación en tiempo de ejecución, de modo que los tipos de elemento nuevos no obliguen a cambiar cada visitante. Cambias la completitud en tiempo de compilación por esa flexibilidad.
- **Reconstruye árboles inmutables con visitantes transformadores.** Un visitante que devuelve nodos nuevos (`RuleVisitor<Rule>`) es la forma estándar de simplificar, optimizar o reescribir árboles sin mutarlos.
- **Prueba cada visitante con árboles pequeños.** Los visitantes son funciones puras del árbol y de sus entradas, lo que hace sencillas las pruebas guiadas por tablas.

## Usos conocidos

- Los plugins de Babel declaran un objeto visitante con métodos indexados por tipo de nodo sintáctico, y el recorredor de Babel los llama mientras recorre el árbol.
- Las reglas de ESLint devuelven un objeto de manejadores por tipo de nodo que el linter llama mientras recorre el árbol sintáctico.
- ANTLR puede generar una interfaz de visitante para cualquier gramática, con un método por regla de análisis.
- La plataforma de compiladores Roslyn de .NET ofrece las clases base `CSharpSyntaxVisitor` y `CSharpSyntaxWalker` para analizadores y correcciones de código.
- La API de procesamiento de anotaciones de Java define `ElementVisitor` y `TypeVisitor` en `javax.lang.model`.

## Patrones relacionados

- [Doble despacho](../doble-despacho/): el mecanismo que usa el Visitante para elegir el comportamiento según el tipo del elemento y el de la operación.
- [Compuesto](../compuesto/): la estructura habitual que recorre un visitante; los nodos compuestos pasan el visitante a sus hijos.
- [Intérprete](../intérprete/): define una gramática como una jerarquía de clases; el Visitante es la forma común de agregarle evaluación, impresión y análisis.
- [Iterador](../iterador/): recorre una estructura sin comportamiento específico por tipo; el Visitante agrega comportamiento por tipo de elemento.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): la alternativa funcional, donde la coincidencia de patrones reemplaza a `accept` y `visit`.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el Visitante mantiene las clases de elemento cerradas a la modificación y abiertas a operaciones nuevas, y renuncia a esa misma propiedad para los tipos de elemento nuevos.
- [Estrategia](../estrategia/): también empaqueta comportamiento en un objeto, pero una estrategia es un algoritmo con una interfaz, no un método por tipo de elemento.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Visitor.
- Robert Nystrom, *Crafting Interpreters*, Genever Benning, 2021, capítulo «Representing Code». Construye paso a paso un visitante de árboles sintácticos y discute el problema de la expresión. <https://craftinginterpreters.com/representing-code.html>
- Robert C. Martin, «Acyclic Visitor», en Robert C. Martin, Dirk Riehle y Frank Buschmann (editores), *Pattern Languages of Program Design 3*, Addison-Wesley, 1997.
- Jens Palsberg y C. Barry Jay, «The Essence of the Visitor Pattern», actas de la 22nd International Computer Software and Applications Conference (COMPSAC), IEEE, 1998.
- Philip Wadler, «The Expression Problem», mensaje a la lista de correo java-genericity, 1998. La nota que nombró el problema en uno de cuyos lados está el Visitante.
- Terence Parr, *The Definitive ANTLR 4 Reference*, Pragmatic Bookshelf, 2013. Trata los listeners y visitantes generados para árboles de análisis.
- Jamie Kyle, «Babel Plugin Handbook». <https://github.com/jamiebuilds/babel-handbook>
- Refactoring.Guru, «Visitor». <https://refactoring.guru/design-patterns/visitor>
- Wikipedia, «Visitor pattern». <https://en.wikipedia.org/wiki/Visitor_pattern>
