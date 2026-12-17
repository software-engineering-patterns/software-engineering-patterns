---
title: Polimorfismo
slug: polimorfismo
category: grasp
kind: pattern
summary: Cuando el comportamiento varía según el tipo, dale a cada tipo su propia implementación de una operación compartida en lugar de probar el tipo con condicionales.
aliases:
  - Polymorphism
tags:
  - grasp
  - polymorphism
  - responsibility-assignment
  - conditionals
related:
  - estrategia
  - estado
  - variaciones-protegidas
  - reemplazar-condicional-con-polimorfismo
  - switches-repetidos
  - principio-abierto-cerrado
  - tipo-de-datos-algebraico
  - principio-de-sustitución-de-liskov
---
# Polimorfismo

## Resumen

El Polimorfismo, como principio GRASP (General Responsibility Assignment Software Patterns), te dice dónde debería vivir el comportamiento cuando difiere según el tipo: en los tipos mismos, detrás de una operación que todos implementan. En lugar de código que pregunta «¿qué clase de cosa es esta?» y se ramifica, cada clase de cosa responde por sí misma. Agregar una clase nueva significa entonces agregar un tipo nuevo, no buscar cada `switch` que conoce la lista vieja.

## Intención

Manejar las alternativas que varían según el tipo, y crear componentes intercambiables, asignando el comportamiento que varía a los tipos para los que varía, mediante operaciones con la misma firma. Así quienes llaman dependen de la operación compartida y nunca de la lista de tipos.

Larman tomó prestado el nombre de la característica del lenguaje, lo que puede confundir. Esta entrada trata de una decisión de diseño (dónde poner el comportamiento que varía según el tipo), mientras que el [polimorfismo](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) en el sentido de los lenguajes de programación es el mecanismo que hace funcionar esa decisión.

## Problema

Una tienda en línea vende tres tipos de productos: bienes físicos enviados desde un almacén, descargas digitales y tarjetas de regalo entregadas por correo. El código de cumplimiento empezó solo con bienes físicos, y cada tipo nuevo se agregó con una verificación de tipo:

```typescript
function fulfill(line: OrderLine) {
  if (line.kind === "physical") warehouse.reserve(line.sku, line.quantity);
  else if (line.kind === "digital") licenses.issue(line.sku, line.customerId);
  else if (line.kind === "giftCard") giftCards.issue(line.amountCents, line.recipientEmail!);
}

function isReturnable(line: OrderLine, deliveredDaysAgo: number) {
  if (line.kind === "physical") return deliveredDaysAgo <= 30;
  if (line.kind === "digital") return false;
  if (line.kind === "giftCard") return false;
}

function shippingWeightGrams(line: OrderLine) {
  return line.kind === "physical" ? line.weightGrams! * line.quantity : 0;
}
```

La misma prueba de tipo aparece en el cumplimiento, las devoluciones, el envío, los impuestos y el correo de confirmación: el smell de los [Switches repetidos](../switches-repetidos/). `OrderLine` tiene campos opcionales que solo tienen sentido para un tipo (`weightGrams`, `recipientEmail`), protegidos por aserciones de no nulo que le mienten al compilador. Cuando el negocio agrega suscripciones, alguien actualiza cuatro de los cinco switches. El quinto devuelve en silencio `undefined` desde `isReturnable`, que es falsy, y nadie se da cuenta hasta que un cliente se queja.

## Contexto y fuerzas

- **El comportamiento de verdad difiere según el tipo.** Enviar, devolver y cumplir una tarjeta de regalo no son variaciones de un parámetro; son procedimientos distintos.
- **Siguen llegando tipos nuevos.** Las suscripciones, los paquetes y los alquileres están en la hoja de ruta.
- **Los condicionales dispersan el conocimiento.** Cada `if (kind === ...)` es una copia de la lista de tipos, y las copias se desalinean.
- **Los datos específicos de cada tipo vienen incluidos.** Cada tipo tiene campos que los demás no tienen. Ponerlos todos en una sola forma invita combinaciones inválidas.
- **También llegan operaciones nuevas.** Si las operaciones cambian más a menudo que los tipos, poner las operaciones en los tipos significa editar cada tipo por cada operación nueva.

## Solución

Define la operación una vez, en una interfaz o una clase abstracta, y haz que cada tipo la implemente. El código que necesita el comportamiento llama a la operación sobre el objeto que tenga. La regla de Larman es: cuando alternativas o comportamientos relacionados varían según el tipo (la clase), asigna la responsabilidad del comportamiento, mediante operaciones polimórficas, a los tipos para los que varía el comportamiento. También advierte contra probar el tipo de un objeto y usar lógica condicional para ejecutar alternativas que varían según el tipo.

Los participantes son:

- **El tipo compartido** (aquí `OrderLine`), que declara operaciones como `fulfill`, `isReturnable` y `shippingWeightGrams`.
- **Los tipos variantes** (aquí `PhysicalLine`, `DigitalLine`, `GiftCardLine`), cada uno con solo sus propios datos e implementando cada operación.
- **Los clientes** (aquí el código de cumplimiento, devoluciones y envío), que recorren las líneas y llaman a las operaciones sin inspeccionar su tipo.

El Polimorfismo está muy relacionado con el [Experto en información](../experto-en-información/): cada variante es la experta en cómo se cumple. También es el mecanismo más común detrás de las [Variaciones protegidas](../variaciones-protegidas/), porque la interfaz es un punto estable que protege a los clientes de la variación.

## Estructura

```mermaid
classDiagram
    class OrderLine {
        <<interface>>
        +sku: string
        +priceCents() number
        +shippingWeightGrams() number
        +isReturnable(deliveredDaysAgo) boolean
        +fulfill(services) Promise~string~
    }
    class PhysicalLine
    class DigitalLine
    class GiftCardLine
    OrderLine <|.. PhysicalLine
    OrderLine <|.. DigitalLine
    OrderLine <|.. GiftCardLine
    class Order {
        -lines: OrderLine[]
        +fulfill(services) Promise~string[]~
        +shippingWeightGrams() number
    }
    Order o--> OrderLine
```

`Order` guarda una lista de valores `OrderLine` y le pide a cada uno que haga su parte. Nunca nombra un tipo de línea concreto. Agregar `SubscriptionLine` significa escribir una clase que implementa la interfaz; `Order` y todos los demás clientes se quedan como están.

## Ejemplo

```typescript
interface FulfillmentServices {
  reserveStock(sku: string, quantity: number): Promise<string>;
  issueLicense(sku: string, customerId: string): Promise<string>;
  issueGiftCard(amountCents: number, recipientEmail: string): Promise<string>;
}

interface OrderLine {
  readonly sku: string;
  priceCents(): number;
  shippingWeightGrams(): number;
  isReturnable(deliveredDaysAgo: number): boolean;
  fulfill(services: FulfillmentServices): Promise<string>;
}

class PhysicalLine implements OrderLine {
  constructor(
    readonly sku: string,
    private readonly quantity: number,
    private readonly unitPriceCents: number,
    private readonly unitWeightGrams: number,
  ) {}

  priceCents() { return this.unitPriceCents * this.quantity; }
  shippingWeightGrams() { return this.unitWeightGrams * this.quantity; }
  isReturnable(deliveredDaysAgo: number) { return deliveredDaysAgo <= 30; }
  fulfill(s: FulfillmentServices) { return s.reserveStock(this.sku, this.quantity); }
}

class DigitalLine implements OrderLine {
  constructor(readonly sku: string, private readonly customerId: string, private readonly price: number) {}

  priceCents() { return this.price; }
  shippingWeightGrams() { return 0; }
  isReturnable() { return false; } // license keys cannot be taken back
  fulfill(s: FulfillmentServices) { return s.issueLicense(this.sku, this.customerId); }
}

class GiftCardLine implements OrderLine {
  readonly sku = "GIFT-CARD";
  constructor(private readonly amountCents: number, private readonly recipientEmail: string) {
    if (amountCents < 1_000 || amountCents > 50_000) throw new Error("gift cards are 10 to 500 dollars");
  }

  priceCents() { return this.amountCents; }
  shippingWeightGrams() { return 0; }
  isReturnable() { return false; }
  fulfill(s: FulfillmentServices) { return s.issueGiftCard(this.amountCents, this.recipientEmail); }
}
```

Al código cliente ya no le quedan pruebas de tipo:

```typescript
class Order {
  constructor(readonly id: string, private readonly lines: readonly OrderLine[]) {}

  totalCents() { return this.lines.reduce((sum, l) => sum + l.priceCents(), 0); }
  shippingWeightGrams() { return this.lines.reduce((sum, l) => sum + l.shippingWeightGrams(), 0); }
  needsShipping() { return this.shippingWeightGrams() > 0; }
  returnableLines(deliveredDaysAgo: number) { return this.lines.filter((l) => l.isReturnable(deliveredDaysAgo)); }
  fulfill(services: FulfillmentServices) { return Promise.all(this.lines.map((l) => l.fulfill(services))); }
}

const order = new Order("ord_2207", [
  new PhysicalLine("TENT-2P", 1, 18_900, 2_400),
  new DigitalLine("TRAIL-MAPS-PRO", "cus_88", 1_299),
  new GiftCardLine(5_000, "sam@example.com"),
]);

console.log(order.totalCents());          // 25199
console.log(order.needsShipping());       // true
console.log(order.returnableLines(12).map((l) => l.sku)); // ["TENT-2P"]
```

Ahora el compilador te protege. Agrega `SubscriptionLine implements OrderLine` y olvida `isReturnable`, y la compilación falla. Compáralo con la cadena de `if` original, donde una rama faltante compilaba y devolvía `undefined`.

### La alternativa funcional

TypeScript también soporta otro estilo: una unión discriminada (una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union)) con sentencias `switch` exhaustivas. No es el Polimorfismo de GRASP, pero resuelve el mismo problema desde el otro lado, y deberías saber cuándo preferirlo:

```typescript
type Line =
  | { kind: "physical"; sku: string; quantity: number; unitPriceCents: number; unitWeightGrams: number }
  | { kind: "digital"; sku: string; customerId: string; priceCents: number }
  | { kind: "giftCard"; amountCents: number; recipientEmail: string };

function weightGrams(line: Line): number {
  switch (line.kind) {
    case "physical": return line.unitWeightGrams * line.quantity;
    case "digital":
    case "giftCard": return 0;
    default: { const unreachable: never = line; return unreachable; }
  }
}
```

Con la verificación `never`, agregar una variante hace que cada `switch` incompleto deje de compilar, así que el problema de la desalineación desaparece. Los dos estilos se intercambian a lo largo del [problema de la expresión](https://en.wikipedia.org/wiki/Expression_problem): las clases hacen baratos los tipos nuevos y caras las operaciones nuevas; las uniones hacen baratas las operaciones nuevas y caros los tipos nuevos.

## Cuándo usarlo

- La misma prueba de tipo (`kind`, `type`, `instanceof`) aparece en varias funciones: la señal clásica.
- Se agregan variantes nuevas más a menudo que operaciones nuevas.
- Cada variante tiene sus propios datos que no tienen sentido para las demás.
- Quieres un punto de conexión donde otros equipos o terceros agreguen variantes sin editar tu código.
- Estás envolviendo varios sistemas externos (motores de impuestos, proveedores de pagos, paqueterías) detrás de una interfaz, como hace Larman con los adaptadores para distintas calculadoras de impuestos.

## Cuándo no usarlo

- Se agregan operaciones nuevas más a menudo que variantes nuevas, y las variantes son un conjunto cerrado que te pertenece. Una unión discriminada con switches exhaustivos, un [Tipo de datos algebraico](../tipo-de-datos-algebraico/) o un [Visitante](../visitante/) a menudo es más simple.
- Hay dos variantes y un solo lugar que las distingue. Un solo condicional es más claro que una jerarquía de interfaces.
- La variación está en un algoritmo elegido en tiempo de ejecución y no en el tipo de objeto. Eso es la [Estrategia](../estrategia/).
- La variación depende del estado interno cambiante de un objeto y no de su tipo. Eso es el [Estado](../estado/).
- Los «tipos» son solo datos sin diferencias de comportamiento, como categorías que se usan para informes. Usa un campo, no una jerarquía de clases.
- Las subclases tendrían que rechazar operaciones heredadas (lanzando «not supported»). Eso rompe el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/) y señala que la interfaz compartida está mal.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina las pruebas de tipo repetidas; el comportamiento de cada variante vive en una clase | Agregar una operación nueva significa editar cada variante |
| Se agregan variantes nuevas sin cambiar a los clientes | La lógica de una operación queda repartida entre varios archivos |
| Los datos específicos de una variante viven solo en esa variante | Las jerarquías de herencia profundas se vuelven rígidas; prefiere interfaces y composición |
| El compilador obliga a que cada variante implemente cada operación | El comportamiento puede ser más difícil de encontrar: «ir a la definición» cae en la interfaz |
| Encaja de forma natural con los plugins y los adaptadores a sistemas externos | Las variantes pueden absorber dependencias (servicios, clientes) que no deberían conocer |

La tensión central es el problema de la expresión. El Polimorfismo organiza el código por variante: todo lo de las tarjetas de regalo está en `GiftCardLine`. Los condicionales y las uniones organizan el código por operación: todo lo del peso está en `weightGrams`. Ninguno es universalmente mejor. Elige el polimorfismo cuando el conjunto de tipos está abierto o creciendo y cada tipo es rico; elige las uniones cuando el conjunto está cerrado y se siguen agregando operaciones.

## Notas de implementación

- **Prefiere las interfaces a las clases base.** Una interfaz restringe el comportamiento sin compartir la implementación, así que las variantes se mantienen independientes. Usa una clase abstracta solo para código compartido real.
- **Pasa los servicios, no los guardes.** En el ejemplo, `fulfill` recibe `FulfillmentServices` en lugar de que cada línea guarde un cliente del almacén. Eso mantiene los objetos de dominio libres de infraestructura y fáciles de construir.
- **Crea las variantes en un solo lugar.** En algún lado, los datos en bruto (una fila de base de datos, una carga útil JSON) deben convertirse en la clase correcta. Mantén ese mapeo en una sola fábrica para que sea la única prueba de tipo que quede.
- **Evita los métodos «no procede».** Si la mitad de las variantes devuelve `0` o `false` para una operación, pregúntate si pertenece a la interfaz compartida o a una más estrecha, según el [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/).
- **No generalices de más.** Larman advierte contra «blindar el futuro» con polimorfismo para una variación especulativa. Introdúcelo cuando la variación sea real o claramente probable.
- **Llega mediante la refactorización.** [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/) es la ruta segura y paso a paso desde un switch de tipos hasta este diseño.

## Usos conocidos

- Las bibliotecas de colecciones: la interfaz `List` de Java con `ArrayList` y `LinkedList`, donde los clientes llaman a `get` y `add` sin conocer la representación.
- La jerarquía `Node` del Document Object Model, donde los elementos, los nodos de texto y los comentarios comparten operaciones como `cloneNode`.
- Los drivers de bases de datos detrás de interfaces estándar como Java Database Connectivity (JDBC), donde cada proveedor implementa las mismas operaciones `Connection` y `Statement`.
- El caso de estudio de punto de venta de Larman, que oculta varias calculadoras de impuestos de terceros detrás de una sola interfaz de adaptador.

## Patrones relacionados

- [Estrategia](../estrategia/): usa el polimorfismo para intercambiar un algoritmo que elige el cliente; el Polimorfismo de GRASP trata del comportamiento que varía con el tipo del objeto mismo.
- [Estado](../estado/): usa el polimorfismo para el comportamiento que varía conforme cambia el estado de un objeto.
- [Variaciones protegidas](../variaciones-protegidas/): el objetivo más amplio; una interfaz polimórfica es la forma más común de proteger a los clientes de la variación.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la refactorización que introduce este patrón.
- [Switches repetidos](../switches-repetidos/): el code smell que lo pide.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el polimorfismo mantiene a los clientes cerrados a la modificación y abiertos a variantes nuevas.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): la contraparte funcional, organizada por operación en lugar de por variante.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): la regla que debe seguir cada variante para que el polimorfismo sea seguro.

## Referencias y lecturas adicionales

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3.ª edición, Prentice Hall, 2004. El principio de Polimorfismo de GRASP, con el ejemplo del adaptador de calculadoras de impuestos.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. «Replace Conditional with Polymorphism» y el smell Repeated Switches. <https://martinfowler.com/books/refactoring.html>
- Luca Cardelli y Peter Wegner, «On Understanding Types, Data Abstraction, and Polymorphism», *ACM Computing Surveys*, vol. 17, núm. 4, 1985. Una taxonomía clásica de los tipos de polimorfismo. <https://doi.org/10.1145/6041.6042>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Strategy, State y Visitor se construyen sobre el polimorfismo.
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. El enlace dinámico y el Principio abierto-cerrado.
- Barbara Liskov y Jeannette Wing, «A Behavioral Notion of Subtyping», *ACM Transactions on Programming Languages and Systems*, 1994.
- TypeScript Handbook, «Narrowing», que trata las uniones discriminadas y la verificación exhaustiva con `never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, «Polymorphism (computer science)». <https://en.wikipedia.org/wiki/Polymorphism_(computer_science)>
- Wikipedia, «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
