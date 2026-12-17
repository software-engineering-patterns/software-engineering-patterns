---
title: Doble despacho
slug: doble-despacho
category: object-oriented-design
kind: pattern
summary: Elige el código que se ejecuta según los tipos en tiempo de ejecución de dos objetos haciendo dos llamadas virtuales encadenadas, cada una de las cuales resuelve uno de los tipos.
aliases:
  - Polimorfismo múltiple
  - Double Dispatch
  - Multiple polymorphism
tags:
  - polymorphism
  - behavioral
  - dispatch
  - type-systems
related:
  - visitante
  - polimorfismo
  - reemplazar-condicional-con-polimorfismo
  - tipo-de-datos-algebraico
  - principio-abierto-cerrado
  - intérprete
  - compuesto
---
# Doble despacho

## Resumen

Las llamadas a métodos ordinarias en los lenguajes orientados a objetos eligen una implementación a partir del tipo en tiempo de ejecución de un objeto, el receptor. El Doble despacho elige una implementación a partir de los tipos en tiempo de ejecución de dos objetos: la primera llamada resuelve el tipo del receptor, y ese receptor luego llama de vuelta al argumento, pasándose a sí mismo, así que la segunda llamada resuelve el otro tipo. Dan Ingalls describió la técnica en 1986 para Smalltalk, y es el motor dentro del patrón [Visitante](../visitante/).

## También conocido como

Polimorfismo múltiple (Multiple polymorphism), el término del artículo original de Ingalls. El doble despacho es el caso especial de dos argumentos del [despacho múltiple](https://en.wikipedia.org/wiki/Multiple_dispatch), que algunos lenguajes (CLOS de Common Lisp, Julia) ofrecen de forma nativa.

## Intención

Seleccionar el comportamiento según los tipos concretos de dos participantes en una operación sin verificaciones de tipo, para que cada combinación tenga su propia implementación claramente ubicada y el compilador pueda ayudarte a mantener completo el conjunto de combinaciones.

## Problema

Un servicio de facturación calcula el impuesto sobre las ventas de cada línea de factura. El impuesto depende de dos cosas a la vez: qué se vende y dónde se vende. Un bien físico en un estado de EE. UU. paga la tasa estatal a menos que sea comida y el estado exente la comida. Una descarga digital en un estado de EE. UU. paga impuesto solo en los estados que gravan los bienes digitales. Un servicio no paga impuesto en el modelo simplificado. En un país de la UE, los bienes físicos pagan la tasa estándar del impuesto sobre el valor añadido (IVA), la comida y los libros electrónicos pagan una tasa reducida y los servicios pagan la tasa estándar.

La primera implementación tiene este aspecto:

```typescript
function taxFor(item: LineItem, place: Jurisdiction): number {
  if (place instanceof UsState) {
    if (item instanceof PhysicalGood) { /* food exemption, state rate */ }
    else if (item instanceof DigitalGood) { /* digital flag */ }
    else if (item instanceof ServiceItem) { return 0; }
  } else if (place instanceof EuCountry) {
    if (item instanceof PhysicalGood) { /* reduced rate for food */ }
    // ...
  }
  throw new Error("unsupported combination");
}
```

Cada tipo de producto o jurisdicción nuevos significa encontrar cada uno de esos nidos de verificaciones de tipo y agregar ramas. Olvida uno y el error sale a la superficie en tiempo de ejecución, en producción, con la primera factura que caiga en la combinación faltante. El polimorfismo ordinario no ayuda directamente: un método en `LineItem` conoce el tipo del artículo pero ve la jurisdicción solo a través de su interfaz, y viceversa. La sobrecarga parece que podría ayudar, pero en TypeScript no hay sobrecargas en tiempo de ejecución en absoluto, y en Java y C# las sobrecargas se eligen en tiempo de compilación a partir del tipo declarado, no del real.

## Contexto y fuerzas

- **El comportamiento depende de un par de tipos.** Ninguno de los dos tipos por sí solo determina el resultado.
- **El despacho simple es lo que te da el lenguaje.** Las llamadas virtuales seleccionan solo según el receptor.
- **Las verificaciones de tipo son frágiles.** Las cadenas de `instanceof` dispersan el conocimiento de cada combinación y fallan en silencio o en tiempo de ejecución cuando se agrega un tipo.
- **Quieres completitud en tiempo de compilación.** Agregar un tipo debería producir errores en cada lugar que deba manejarlo.
- **Las dos jerarquías cambian a ritmos distintos.** Las jurisdicciones se agregan a menudo; los tipos de producto rara vez. Qué lado cambia más decide qué lado es barato de extender.
- **El conocimiento cíclico tiene un coste.** Hacer que dos jerarquías se conozcan entre sí las acopla.

## Solución

Divide la decisión en dos llamadas virtuales.

1. El cliente llama a un método del primer objeto, pasándole el segundo: `item.taxIn(jurisdiction)`. El despacho simple resuelve el tipo concreto del artículo.
2. Dentro, cada artículo concreto llama a un método del segundo objeto cuyo nombre (o, en los lenguajes con sobrecarga, cuyo tipo de parámetro) codifica su propio tipo, pasándose a sí mismo: `jurisdiction.taxOnPhysical(this)`. El despacho simple ahora resuelve el tipo de la jurisdicción, y el tipo del artículo ya quedó fijado por el método que se llamó.

El método que finalmente se ejecuta, como `EuCountry.taxOnPhysical`, conoce ambos tipos concretos de forma estática y contiene solo la regla de ese par.

Participantes:

- **Elemento primario** (`LineItem` y sus subclases): declara el primer método de despacho y, en cada subclase, reenvía al método específico por tipo del otro participante.
- **Manejador secundario** (`Jurisdiction` y sus subclases): declara un método por tipo de elemento primario e implementa la regla de cada par.
- **Cliente**: llama al primer método y nunca verifica tipos.

El [Visitante](../visitante/) es exactamente esta disposición con el manejador secundario renombrado como «visitante», el primer método renombrado como `accept` y el objetivo de agregar operaciones nuevas sobre una jerarquía de elementos estable. El Doble despacho es el mecanismo; el Visitante es un diseño construido sobre él.

## Estructura

```mermaid
sequenceDiagram
    participant C as Invoice (client)
    participant I as PhysicalGood
    participant J as EuCountry
    C->>I: taxIn(jurisdiction)
    Note over I: dispatch 1 resolves item type
    I->>J: taxOnPhysical(this)
    Note over J: dispatch 2 resolves jurisdiction type
    J-->>I: tax in cents
    I-->>C: tax in cents
```

La factura guarda líneas tipadas como `LineItem` y una jurisdicción tipada como `Jurisdiction`. Llama a `taxIn`. La primera llamada virtual cae en `PhysicalGood`, que sabe que es físico y por eso llama a `taxOnPhysical`. La segunda llamada virtual cae en `EuCountry`. Dos saltos, ninguna verificación de tipo, y la regla vive en un método nombrado por su par.

## Ejemplo

Las tasas de abajo son ilustrativas, no asesoría fiscal.

```typescript
type Cents = number;

interface Jurisdiction {
  readonly code: string;
  taxOnPhysical(item: PhysicalGood): Cents;
  taxOnDigital(item: DigitalGood): Cents;
  taxOnService(item: ServiceItem): Cents;
}

interface LineItem {
  readonly sku: string;
  readonly priceCents: Cents;
  taxIn(place: Jurisdiction): Cents;
}

class PhysicalGood implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents, readonly isFood: boolean) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnPhysical(this); }
}

class DigitalGood implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents, readonly isEbook: boolean) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnDigital(this); }
}

class ServiceItem implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnService(this); }
}

const pct = (cents: Cents, rate: number): Cents => Math.round(cents * rate);

class UsState implements Jurisdiction {
  constructor(
    readonly code: string,
    private readonly rate: number,
    private readonly taxesDigital: boolean,
    private readonly exemptsFood: boolean,
  ) {}
  taxOnPhysical(item: PhysicalGood): Cents {
    return item.isFood && this.exemptsFood ? 0 : pct(item.priceCents, this.rate);
  }
  taxOnDigital(item: DigitalGood): Cents {
    return this.taxesDigital ? pct(item.priceCents, this.rate) : 0;
  }
  taxOnService(_item: ServiceItem): Cents { return 0; }
}

class EuCountry implements Jurisdiction {
  constructor(readonly code: string, private readonly standard: number, private readonly reduced: number) {}
  taxOnPhysical(item: PhysicalGood): Cents {
    return pct(item.priceCents, item.isFood ? this.reduced : this.standard);
  }
  taxOnDigital(item: DigitalGood): Cents {
    return pct(item.priceCents, item.isEbook ? this.reduced : this.standard);
  }
  taxOnService(item: ServiceItem): Cents { return pct(item.priceCents, this.standard); }
}
```

El cliente solo ve las dos interfaces:

```typescript
function invoiceTax(lines: readonly LineItem[], place: Jurisdiction): Cents {
  return lines.reduce((sum, line) => sum + line.taxIn(place), 0);
}

const cart: LineItem[] = [
  new PhysicalGood("COFFEE-1KG", 2_400, true),
  new PhysicalGood("GRINDER", 8_900, false),
  new DigitalGood("BREW-GUIDE-EPUB", 1_200, true),
  new ServiceItem("INSTALL", 5_000),
];

const places: Record<string, Jurisdiction> = {
  "US-WA": new UsState("US-WA", 0.065, true, true),
  "US-CA": new UsState("US-CA", 0.0725, false, true),
  NL: new EuCountry("NL", 0.21, 0.09),
};

for (const [code, place] of Object.entries(places)) {
  console.log(code, invoiceTax(cart, place));
}
// US-WA 657   (grinder 579 + e-book 78)
// US-CA 645   (grinder only)
// NL 3243     (216 + 1869 + 108 + 1050)
```

Agrega un tipo de artículo `Subscription` y el compilador te detiene hasta que `Jurisdiction` tenga `taxOnSubscription` y ambas jurisdicciones lo implementen. Agrega una `CanadianProvince` y escribes una clase; nada más cambia.

### La alternativa nativa de TypeScript

En TypeScript a menudo se modelan los conjuntos cerrados de variantes como uniones discriminadas en lugar de jerarquías de clases. Puedes obtener la misma garantía de «cada par manejado» con una tabla cuya clave son ambos discriminantes, usando un tipo de plantilla literal para que el compilador verifique toda la matriz:

```typescript
type Item =
  | { kind: "physical"; priceCents: Cents; isFood: boolean }
  | { kind: "digital"; priceCents: Cents; isEbook: boolean }
  | { kind: "service"; priceCents: Cents };
type Place = { kind: "us"; rate: number; taxesDigital: boolean } | { kind: "eu"; standard: number; reduced: number };

type Rule<I extends Item["kind"], P extends Place["kind"]> =
  (item: Extract<Item, { kind: I }>, place: Extract<Place, { kind: P }>) => Cents;
type RuleTable = { [K in `${Item["kind"]}:${Place["kind"]}`]:
  K extends `${infer I extends Item["kind"]}:${infer P extends Place["kind"]}` ? Rule<I, P> : never };

const rules: RuleTable = {
  "physical:us": (i, p) => (i.isFood ? 0 : pct(i.priceCents, p.rate)),
  "digital:us": (i, p) => (p.taxesDigital ? pct(i.priceCents, p.rate) : 0),
  "service:us": () => 0,
  "physical:eu": (i, p) => pct(i.priceCents, i.isFood ? p.reduced : p.standard),
  "digital:eu": (i, p) => pct(i.priceCents, i.isEbook ? p.reduced : p.standard),
  "service:eu": (i, p) => pct(i.priceCents, p.standard),
};

function taxOf(item: Item, place: Place): Cents {
  const rule = rules[`${item.kind}:${place.kind}`] as (i: Item, p: Place) => Cents;
  return rule(item, place);
}
```

Aquí el despacho es una búsqueda en tabla en lugar de dos llamadas virtuales, y una clave faltante es un error de compilación. La única conversión en `taxOf` es el precio de que TypeScript no correlacione por sí solo los dos discriminantes.

## Cuándo usarlo

- El resultado de una operación depende de los tipos concretos de dos objetos, como el manejo de colisiones entre entidades de un juego, el impuesto por artículo y jurisdicción o la conversión entre pares de formatos.
- Estás a punto de escribir bloques anidados de `instanceof` o de `switch` sobre dos códigos de tipo.
- Quieres que el compilador señale cada combinación faltante cuando se agrega un tipo.
- Estás implementando el [Visitante](../visitante/) y quieres entender por qué existe `accept`.
- Una jerarquía es estable y la otra crece: pon los métodos específicos por tipo en la interfaz del lado que crece para que crecer signifique agregar clases.

## Cuándo no usarlo

- El comportamiento depende de un solo tipo. Basta el polimorfismo simple, o [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/).
- Ambas jerarquías crecen a menudo. Cada tipo nuevo del lado primario toca cada clase del lado secundario. Este es el [problema de la expresión](https://en.wikipedia.org/wiki/Expression_problem), y el doble despacho solo mueve el dolor de lugar.
- Las combinaciones son casi todas iguales, con unas cuantas excepciones. Una regla predeterminada más una pequeña tabla de excepciones es más simple que N por M métodos.
- Tu lenguaje tiene despacho múltiple o [coincidencia de patrones](https://en.wikipedia.org/wiki/Pattern_matching) exhaustiva sobre tuplas (Julia, CLOS, Rust, Scala, OCaml). Usa la característica nativa.
- No puedes cambiar las clases primarias (vienen de una biblioteca). No puedes agregar el primer método de despacho, así que usa una tabla de búsqueda indexada por tipo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin verificaciones de tipo; la regla de cada par tiene su propio método con nombre | Las dos jerarquías se conocen mutuamente, una dependencia cíclica |
| El compilador señala las combinaciones faltantes cuando se agrega un tipo | Agregar un tipo primario toca cada clase secundaria |
| Funciona con lenguajes ordinarios de despacho simple | El flujo de control rebota entre objetos y es más difícil de rastrear |
| Se combina de forma natural con Visitante, Compuesto e Intérprete | N por M métodos crecen rápido; código repetitivo en cada clase primaria |
| Rápido: dos llamadas virtuales, sin reflexión | Las operaciones simétricas (A con B igual a B con A) requieren cuidado para no duplicar reglas |

La tensión central es qué eje de cambio abaratas. El doble despacho abarata agregar tipos secundarios (jurisdicciones, visitantes, operaciones) y encarece agregar tipos primarios. Si te equivocas sobre qué lado crece, obtienes lo peor de ambos. Revisa tu historial de cambios antes de elegir, y prefiere un diseño guiado por tablas o con coincidencia de patrones cuando ambos lados cambien a menudo.

## Notas de implementación

- **No dependas de la sobrecarga para el segundo despacho.** En Java y C#, escribir `visit(Physical)` y `visit(Digital)` como sobrecargas funciona solo porque la llamada ocurre dentro de la clase concreta, donde `this` tiene un tipo estático preciso. Llamada desde fuera con una variable del tipo base, la sobrecarga se elige de forma estática y se ejecuta el método equivocado. TypeScript no tiene sobrecargas en tiempo de ejecución, así que usa nombres de métodos distintos.
- **Maneja de forma explícita los pares simétricos.** Para las colisiones, decide si `asteroid.collideWith(ship)` y `ship.collideWith(asteroid)` comparten una regla, y redirige uno al otro.
- **Ofrece valores predeterminados a propósito.** Un manejador base abstracto con una implementación predeterminada ahorra código repetitivo pero trae de vuelta el problema de la caída silenciosa que el patrón debía eliminar. Prefiere métodos explícitos para todo lo que importe.
- **La aritmética es el caso clásico.** El artículo de Ingalls usó la coerción numérica: `Integer + Float` debería producir un `Float` sin importar el orden de los operandos. El protocolo `__add__` y `__radd__` de Python es una versión a nivel del lenguaje de la misma idea.
- **Pruebas.** Escribe una prueba guiada por tablas con una fila por par. Si a la tabla le falta una fila, al código también podría faltarle.

## Usos conocidos

- El artículo de Ingalls aplicó la técnica en Smalltalk a la aritmética de tipos mixtos y a mostrar objetos gráficos en distintos medios de salida, donde el código depende tanto de la figura como del medio.
- La API de árboles del compilador javac (`com.sun.source.tree.Tree.accept` con un `TreeVisitor`) y el `ASTVisitor` de Eclipse JDT son el Visitante, y por lo tanto doble despacho, sobre árboles sintácticos.
- Los operadores binarios de Python prueban el método del operando izquierdo y recurren al método reflejado del operando derecho (por ejemplo `__radd__`), así que el resultado depende de los tipos de ambos operandos.
- El tipo `dynamic` de C# realiza la resolución de sobrecargas en tiempo de ejecución según los tipos de los argumentos, lo que da doble despacho sin el callback.
- Julia y CLOS de Common Lisp eligen los métodos a partir de los tipos de todos los argumentos, lo que hace del doble despacho una característica integrada.

## Patrones relacionados

- [Visitante](../visitante/): la aplicación más conocida del doble despacho, que agrega operaciones sobre una jerarquía de elementos.
- [Polimorfismo](../polimorfismo/): el despacho simple, el bloque de construcción que el doble despacho encadena dos veces.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la refactorización para un eje de tipos; el doble despacho la extiende a dos.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): la alternativa funcional, donde la coincidencia exhaustiva sobre un par de variantes reemplaza las dos llamadas.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el doble despacho mantiene una jerarquía abierta a la extensión y la otra cerrada.
- [Intérprete](../intérprete/) y [Compuesto](../compuesto/): estructuras de árbol sobre las que a menudo operan el Visitante y el doble despacho.

## Referencias y lecturas adicionales

- Daniel H. H. Ingalls, «A Simple Technique for Handling Multiple Polymorphism», *Proceedings of OOPSLA '86*, ACM, 1986. <https://doi.org/10.1145/28697.28732>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El capítulo de Visitor discute el doble despacho.
- Scott Meyers, *More Effective C++: 35 New Ways to Improve Your Programs and Designs*, Addison-Wesley, 1996. El ítem 31, «Making functions virtual with respect to more than one object», desarrolla el manejo de colisiones.
- Philip Wadler, «The Expression Problem», correo a la lista java-genericity, 1998. <https://homepages.inf.ed.ac.uk/wadler/papers/expression/expression.txt>
- Sonya E. Keene, *Object-Oriented Programming in Common Lisp: A Programmer's Guide to CLOS*, Addison-Wesley, 1989. Multimétodos nativos.
- Documentación de Julia, «Methods». <https://docs.julialang.org/en/v1/manual/methods/>
- Wikipedia, «Double dispatch». <https://en.wikipedia.org/wiki/Double_dispatch>
