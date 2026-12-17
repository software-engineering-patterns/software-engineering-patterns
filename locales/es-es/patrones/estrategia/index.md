---
title: Estrategia
slug: estrategia
category: object-oriented-design
kind: pattern
summary: Define una familia de algoritmos intercambiables detrás de una sola interfaz, para que el código que los usa pueda elegir uno en tiempo de ejecución sin saber cómo funciona.
aliases:
  - Política
  - Strategy
  - Policy
tags:
  - gof
  - behavioral
  - polymorphism
  - composition
related:
  - estado
  - método-plantilla
  - comando
  - decorador
  - principio-abierto-cerrado
  - composición-sobre-herencia
  - reemplazar-lógica-condicional-con-estrategia
  - función-de-orden-superior
---
# Estrategia

## Resumen

La Estrategia pone cada variante de un algoritmo en su propio objeto detrás de una interfaz compartida, y deja que el código que necesita el algoritmo (el contexto) guarde una referencia a la variante que corresponda. Cambiar el comportamiento se vuelve cuestión de pasar un objeto distinto, no de editar un bloque `if`/`switch` que no deja de crecer. En TypeScript, una estrategia a menudo es solo una función con un tipo bien elegido.

## También conocido como

Política (Policy). El nombre viene del libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns), que da Policy como alias; quienes programan en C++ también conocen el «diseño basado en políticas», un primo en tiempo de compilación construido con plantillas.

## Intención

Definir una familia de algoritmos, encapsular cada uno y hacerlos intercambiables, para que el algoritmo pueda variar de forma independiente de los clientes que lo usan. Es casi la redacción del propio libro, y se sostiene muy bien tres décadas después.

## Problema

Imagina el servicio de checkout de una tienda en línea. Necesita una cotización de envío para cada carrito. En la primera versión había una regla: una tarifa fija de 5,99 $. Luego el negocio agregó envío gratis por encima de 75 $. Después los artículos pesados necesitaron precios por peso. Luego una empresa de mensajería premium necesitó una cotización en tiempo real desde su API, y el equipo del marketplace quiso que los vendedores eligieran su propia regla.

La función ahora tiene este aspecto:

```typescript
async function quoteShipping(cart: Cart, method: string): Promise<number> {
  if (method === "flat") return cart.subtotalCents >= 7_500 ? 0 : 599;
  if (method === "weight") return 300 + Math.ceil(cart.weightGrams / 500) * 150;
  if (method === "express") {
    const res = await fetch(/* carrier API */ "...");
    // 40 lines of request building, parsing, and error handling
  }
  // ...and three more branches, each with its own edge cases
  throw new Error("unknown method");
}
```

Cada regla nueva implica editar esta función, volver a probar cada rama y fusionar cambios alrededor de otros equipos que también la están editando. La integración con la empresa de mensajería arrastra asuntos de HTTP a un código que debería tratar de precios. Las pruebas unitarias de la tarifa fija tienen que esquivar la rama de red. Lo peor de todo: se hace `switch` sobre la misma cadena `method` en el correo de confirmación del pedido y en el panel de administración, así que cada regla nueva toca tres lugares. Este es el olor [Switches repetidos](../switches-repetidos/), y es la puerta de entrada clásica a la Estrategia.

## Contexto y fuerzas

- **Los algoritmos varían, el flujo que los rodea no.** El checkout siempre necesita una cotización, luego un total y luego un pago. Solo cambia la regla de cotización.
- **Siguen llegando variantes nuevas.** Producto, ventas y los socios inventan reglas más rápido de lo que puedes publicar el servicio central.
- **Las variantes tienen dependencias distintas.** Una necesita una tabla de tarifas, otra un cliente HTTP, otra nada en absoluto. Mezclar esas dependencias en una función hace que todo sea difícil de construir y probar.
- **La elección se hace en tiempo de ejecución.** La configuración, el cliente, el vendedor o un experimento deciden qué regla se aplica.
- **A los llamadores no debería importarles.** El flujo de checkout no debería saber si un precio salió de aritmética o de una llamada remota.
- **La indirección tiene un coste.** Cada interfaz es una cosa más que nombrar, encontrar y leer. Dos ramas estables rara vez justifican una.

## Solución

Extrae el algoritmo que varía detrás de una interfaz. Escribe una implementación por variante. Dale al contexto una referencia a una implementación (normalmente por su constructor, que es simple [Inyección de dependencias](../inyección-de-dependencias/)) y haz que delegue en esa referencia el paso que varía. La selección ocurre una vez, en el borde del sistema, en lugar de repetirse en cada rama del flujo.

Los participantes son:

- **Estrategia**: la interfaz común a todas las variantes, por ejemplo `ShippingStrategy` con un método `quote(cart)`.
- **Estrategias concretas**: los algoritmos individuales, como `FlatRateShipping` o `CarrierApiShipping`.
- **Contexto**: el objeto que usa una estrategia, como `Checkout`. Es dueño del flujo y llama a la estrategia para el paso que varía. Puede pasar los datos que la estrategia necesita o pasarse a sí mismo para que la estrategia tome lo que necesite.
- **Cliente** (o una fábrica o un registro): decide qué estrategia concreta recibe el contexto.

El mecanismo de fondo es el [polimorfismo](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)): el contexto llama a un método y el objeto detrás decide qué pasa. La Estrategia es también el caso de libro de [Composición sobre herencia](../composición-sobre-herencia/). En lugar de crear subclases de `Checkout` como `FlatRateCheckout` y `ExpressCheckout`, compones un solo `Checkout` con distintos objetos de cotización, y puedes cambiar la composición en tiempo de ejecución.

## Estructura

```mermaid
classDiagram
    class Checkout {
        -shipping: ShippingStrategy
        +total(cart) Promise~Total~
    }
    class ShippingStrategy {
        <<interface>>
        +quote(cart) Promise~Quote~
    }
    class FlatRateShipping {
        +quote(cart) Promise~Quote~
    }
    class WeightBasedShipping {
        +quote(cart) Promise~Quote~
    }
    class CarrierApiShipping {
        +quote(cart) Promise~Quote~
    }
    Checkout o--> ShippingStrategy : delegates to
    ShippingStrategy <|.. FlatRateShipping
    ShippingStrategy <|.. WeightBasedShipping
    ShippingStrategy <|.. CarrierApiShipping
```

El contexto `Checkout` guarda una `ShippingStrategy`. Cuando calcula un total, le pide una cotización a esa estrategia y sigue con su propio flujo (impuestos, redondeo, totales). Cada estrategia concreta implementa la interfaz a su manera y trae sus propias dependencias. La flecha desde `Checkout` apunta solo a la interfaz, así que agregar una cuarta estrategia no cambia nada en `Checkout`, que es el [Principio abierto-cerrado](../principio-abierto-cerrado/) en acción.

## Ejemplo

El ejemplo conserva el dominio de envíos del problema. La interfaz de la estrategia es pequeña y asíncrona, porque una variante necesita la red y la interfaz debe ajustarse a la variante más exigente.

```typescript
interface CartLine { sku: string; quantity: number; unitPriceCents: number; weightGrams: number }

interface Cart {
  lines: readonly CartLine[];
  destinationCountry: string;
}

interface ShippingQuote {
  amountCents: number;
  carrier: string;
  estimatedDays: number;
}

interface ShippingStrategy {
  readonly id: string;
  quote(cart: Cart): Promise<ShippingQuote>;
}

const subtotal = (cart: Cart) =>
  cart.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
const weight = (cart: Cart) =>
  cart.lines.reduce((sum, l) => sum + l.weightGrams * l.quantity, 0);

class FlatRateShipping implements ShippingStrategy {
  readonly id = "flat";
  constructor(private readonly feeCents: number, private readonly freeOverCents: number) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const free = subtotal(cart) >= this.freeOverCents;
    return { amountCents: free ? 0 : this.feeCents, carrier: "postal", estimatedDays: 5 };
  }
}

class WeightBasedShipping implements ShippingStrategy {
  readonly id = "weight";
  constructor(private readonly baseCents: number, private readonly perHalfKiloCents: number) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const units = Math.ceil(weight(cart) / 500);
    return { amountCents: this.baseCents + units * this.perHalfKiloCents, carrier: "ground", estimatedDays: 4 };
  }
}

class CarrierApiShipping implements ShippingStrategy {
  readonly id = "express";
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const response = await fetch(new URL("/v2/rates", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ country: cart.destinationCountry, grams: weight(cart) }),
      signal: AbortSignal.timeout(1_500),
    });
    if (!response.ok) throw new Error(`carrier rate request failed: ${response.status}`);
    const body = (await response.json()) as { price_cents: number; transit_days: number };
    return { amountCents: body.price_cents, carrier: "express-co", estimatedDays: body.transit_days };
  }
}
```

El contexto conoce el flujo y nada sobre cómo se hacen las cotizaciones:

```typescript
interface Total { subtotalCents: number; shippingCents: number; taxCents: number; totalCents: number }

class Checkout {
  constructor(private readonly shipping: ShippingStrategy, private readonly taxRate: number) {}

  async total(cart: Cart): Promise<Total> {
    const subtotalCents = subtotal(cart);
    const { amountCents: shippingCents } = await this.shipping.quote(cart);
    const taxCents = Math.round((subtotalCents + shippingCents) * this.taxRate);
    return { subtotalCents, shippingCents, taxCents, totalCents: subtotalCents + shippingCents + taxCents };
  }
}
```

La selección ocurre una vez, en el borde. Un registro mapea la elección del cliente a una estrategia, así que la cadena `"express"` se interpreta en exactamente un lugar:

```typescript
const strategies = new Map<string, ShippingStrategy>(
  [
    new FlatRateShipping(599, 7_500),
    new WeightBasedShipping(300, 150),
    new CarrierApiShipping("https://rates.express-co.example", "secret-from-config"),
  ].map((s) => [s.id, s]),
);

function checkoutFor(methodId: string): Checkout {
  const strategy = strategies.get(methodId);
  if (!strategy) throw new Error(`Unknown shipping method: ${methodId}`);
  return new Checkout(strategy, 0.08);
}

const cart: Cart = {
  destinationCountry: "US",
  lines: [{ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999, weightGrams: 1_200 }],
};

const total = await checkoutFor("weight").total(cart);
console.log(total); // { subtotalCents: 4999, shippingCents: 750, taxCents: 460, totalCents: 6209 }
```

Como una función de TypeScript es un valor, no siempre necesitas clases. Cuando una estrategia no tiene estado y tiene una sola operación, un tipo de función es la forma más ligera del mismo patrón, y toda [función de orden superior](https://en.wikipedia.org/wiki/Higher-order_function) que recibe un callback lo está usando:

```typescript
type SortStrategy = (a: CartLine, b: CartLine) => number;

const byPrice: SortStrategy = (a, b) => a.unitPriceCents - b.unitPriceCents;
const byWeight: SortStrategy = (a, b) => b.weightGrams - a.weightGrams;

// Pack heaviest items first; show cheapest first on the receipt.
const packingOrder = cart.lines.toSorted(byWeight);
const receiptOrder = cart.lines.toSorted(byPrice);
```

Las pruebas también se simplifican. `Checkout` se puede probar con una estrategia falsa de dos líneas y sin red, y cada estrategia concreta se puede probar por su cuenta sin un checkout:

```typescript
const fixed: ShippingStrategy = { id: "test", quote: async () => ({ amountCents: 1_000, carrier: "test", estimatedDays: 1 }) };
const result = await new Checkout(fixed, 0.1).total(cart);
// result.totalCents === Math.round(4_999 + 1_000 + 599.9) === 6599
```

## Cuándo usarlo

- Tienes varias variantes de un algoritmo (precios, ordenamiento, enrutamiento, política de reintentos, compresión, autenticación) y el conjunto está creciendo.
- Un condicional sobre un código de tipo o una cadena de modo decide el algoritmo, y el mismo condicional aparece en varios lugares.
- Las variantes tienen dependencias distintas, y quieres que cada una se pueda construir y probar por su cuenta.
- El algoritmo debe elegirse o intercambiarse en tiempo de ejecución, a partir de la configuración, la entrada del usuario, un ajuste del inquilino o un experimento.
- Quieres que terceros u otros equipos agreguen variantes sin editar tu código central (un punto de extensión para plugins).
- Una familia de clases relacionadas difiere solo en un comportamiento; colápsalas en una clase más estrategias.

## Cuándo no usarlo

- Hay dos variantes y ninguna señal de una tercera. Un `if` es más claro que una interfaz, dos clases y un registro. Espera a la [Regla de tres](../regla-de-tres/).
- Las variantes necesitan entradas totalmente distintas. Si `quote` necesitara una lista de argumentos distinta por variante, la abstracción es falsa y los llamadores terminarán verificando el tipo de la estrategia de todos modos.
- El comportamiento debería cambiar automáticamente a medida que cambia el propio estado del objeto. Eso es el [Estado](../estado/), donde el objeto intercambia su propio comportamiento; con la Estrategia, elige el cliente.
- Solo varía un paso de un esqueleto fijo y las variantes son subclases de forma natural. El [Método plantilla](../método-plantilla/) puede ser más simple, a costa de la herencia.
- La variación es especulativa. Construir interfaces de estrategia para algoritmos que nadie ha pedido variar es [Generalidad especulativa](../generalidad-especulativa/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina los condicionales repetidos; cada variante vive en un solo lugar | Más tipos y archivos; el flujo es más difícil de seguir leyendo de arriba abajo |
| Se agregan variantes nuevas sin editar el contexto | Los clientes deben saber lo suficiente de las variantes para elegir una |
| Cada variante es pequeña, enfocada y fácil de probar de forma unitaria por separado | La interfaz debe servir a cada variante, así que puede volverse demasiado amplia o demasiado vaga |
| El comportamiento se puede intercambiar en tiempo de ejecución y componer con otros objetos | Pasar datos a estrategias que no los necesitan, o que las estrategias accedan de vuelta al contexto, agrega acoplamiento |
| Las pruebas del contexto usan falsos triviales en lugar de dependencias reales | La indirección hace que «ir a la definición» aterrice en una interfaz en lugar del código que se ejecuta |

La tensión central está entre la flexibilidad y lo directo. Una sentencia `switch` muestra cada regla en una pantalla, lo cual es agradable cuando hay tres reglas estables y doloroso cuando hay doce que pertenecen a cuatro equipos. La Estrategia cambia ese único lugar legible por muchos lugares pequeños y aislados con una costura limpia entre ellos. Haz el cambio cuando la variación sea real y recurrente, mantén la interfaz tan estrecha como lo permita la variante más difícil y pon la lógica de selección en un lugar evidente para que quienes leen todavía puedan encontrar qué estrategia se ejecuta.

## Notas de implementación

- **Decide cómo fluyen los datos.** O el contexto pasa los datos que cada llamada necesita (simple, desacoplado, pero la firma debe servir a cada variante) o se pasa a sí mismo para que las estrategias tomen los datos (flexible, pero acopla las estrategias al contexto). Prefiere pasar datos; recurre a lo segundo solo cuando las variantes necesiten subconjuntos muy distintos.
- **Prefiere funciones para estrategias sin estado y de un solo método.** Un `type Comparator = (a, b) => number` es una estrategia sin ceremonia. Cambia a clases u objetos cuando una estrategia necesite configuración, varios métodos o una identidad (como el `id` de arriba).
- **Haz opcional la estrategia cuando haya un valor predeterminado razonable.** Un contexto con una estrategia predeterminada es fácil de usar y sigue abierto al reemplazo. Una estrategia de [Objeto nulo](../objeto-nulo/) (por ejemplo, «sin descuento») a menudo elimina una verificación de nulos.
- **Mantén la selección en un solo lugar.** Un registro `Map`, una fábrica o tu contenedor de inyección de dependencias debería ser dueño del mapeo de la configuración a la estrategia. Si encuentras `instanceof FlatRateShipping` en el contexto, la abstracción tiene una fuga.
- **Usa el sistema de tipos para mantener el conjunto cerrado o abierto a propósito.** Si las variantes son un conjunto cerrado que te pertenece, una unión de literales de cadena más un `Record<ShippingMethodId, ShippingStrategy>` hace que el compilador señale una estrategia faltante. Si código externo debe agregar variantes, expón la interfaz y una función de registro.
- **Las estrategias sin estado se pueden compartir.** Una sola instancia puede servir a cada contexto y a cada solicitud. Las estrategias con estado mutable no deben compartirse entre solicitudes concurrentes.
- **Prueba ambos lados.** Prueba cada estrategia concreta como una unidad pura, prueba el contexto con una estrategia falsa y conserva una prueba de integración que ejecute el cableado real.
- **Llega por refactorización.** Rara vez necesitas empezar con la Estrategia. [Reemplazar lógica condicional con estrategia](../reemplazar-lógica-condicional-con-estrategia/) y [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/) describen la ruta segura y paso a paso del `switch` al patrón.

## Usos conocidos

- `Array.prototype.sort` de JavaScript y `Collections.sort` de Java reciben una función de comparación o un `Comparator`, la estrategia más usada en la práctica.
- Las colecciones de .NET aceptan implementaciones de `IComparer<T>` e `IEqualityComparer<T>` para cambiar el orden y la igualdad.
- Passport.js, el middleware de autenticación de Node.js, llama «estrategias» a sus mecanismos de autenticación y carga una por proveedor (contraseña local, OAuth, SAML, etcétera).
- `java.util.concurrent.ThreadPoolExecutor` de Java recibe un `RejectedExecutionHandler` que decide qué pasa cuando el pool está saturado.
- Los contenedores de Java AWT y Swing delegan la colocación de componentes a un `LayoutManager`, una estrategia de distribución.
- El libro Design Patterns cita las estrategias de división de líneas de los toolkits ET++ e InterViews como su ejemplo motivador.

## Patrones relacionados

- [Estado](../estado/): la misma estructura, pero el objeto cambia su propio comportamiento a medida que cambia su estado; con la Estrategia, elige el cliente.
- [Método plantilla](../método-plantilla/): varía parte de un algoritmo mediante herencia; la Estrategia varía todo el algoritmo mediante composición.
- [Comando](../comando/): también envuelve comportamiento en un objeto, pero para solicitar una acción después, encolarla o deshacerla, no para elegir entre algoritmos.
- [Decorador](../decorador/): cambia la «piel» de un objeto envolviéndolo; la Estrategia cambia sus «entrañas» reemplazando una parte interna (el contraste que hace el propio libro Design Patterns).
- [Principio abierto-cerrado](../principio-abierto-cerrado/): la Estrategia es una de las formas más directas de mantener un módulo abierto a la extensión y cerrado a la modificación.
- [Composición sobre herencia](../composición-sobre-herencia/): el principio de diseño que la Estrategia pone en práctica.
- [Reemplazar lógica condicional con estrategia](../reemplazar-lógica-condicional-con-estrategia/): la refactorización que introduce el patrón en código existente.
- [Función de orden superior](../función-de-orden-superior/): la forma funcional de la Estrategia, donde el algoritmo es simplemente un argumento de función.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Strategy.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo 1 presenta los patrones de diseño a través de Strategy.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Replace Conditional with Polymorphism». <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver «Replace Conditional Logic with Strategy».
- Joshua Bloch, *Effective Java*, 2.ª edición, Addison-Wesley, 2008, ítem 21, «Use function objects to represent strategies».
- Peter Norvig, «Design Patterns in Dynamic Languages», 1996. Muestra cómo las funciones de primera clase hacen casi invisibles muchos patrones, Strategy incluido. <https://norvig.com/design-patterns/>
- Refactoring.Guru, «Strategy». <https://refactoring.guru/design-patterns/strategy>
- Wikipedia, «Strategy pattern». <https://en.wikipedia.org/wiki/Strategy_pattern>
