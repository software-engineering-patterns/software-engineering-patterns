---
title: Introducir objeto nulo
slug: introducir-objeto-nulo
category: refactorings
kind: refactoring
summary: Reemplaza las comprobaciones repetidas de un colaborador ausente con un objeto de la misma interfaz cuyos métodos hacen lo neutro, no hacer nada, para que los llamadores lo puedan usar sin preguntar si está ahí.
aliases:
  - Introduce Null Object
tags:
  - refactoring
  - null-handling
  - polymorphism
  - conditionals
related:
  - objeto-nulo
  - introducir-caso-especial
  - caso-especial
  - tipo-opción
  - reemplazar-condicional-con-polimorfismo
  - código-duplicado
  - principio-de-sustitución-de-liskov
  - ordena-no-preguntes
---
# Introducir objeto nulo

## Resumen

Introducir objeto nulo encuentra código que comprueba si un colaborador está ausente (`null`, `undefined`, un campo opcional) antes de cada uso, y reemplaza el valor ausente con un objeto que implementa la misma interfaz y no hace nada, o devuelve un valor neutro, cuando se le llama. Los llamadores dejan de preguntar «¿está ahí?» y simplemente lo llaman. La refactorización aparece en la primera edición de *Refactoring* de Martin Fowler (1999) y otra vez, con un recorrido guiado por patrones, en *Refactoring to Patterns* de Joshua Kerievsky (2004). Su resultado es el patrón [Objeto nulo](../objeto-nulo/), descrito por primera vez por Bobby Woolf. La segunda edición de *Refactoring* lo generalizó en [Introducir caso especial](../introducir-caso-especial/); esta página cubre la forma clásica, más estrecha, donde el objeto de reemplazo representa «aquí no hay nada» y su comportamiento es no hacer nada.

## Motivación

Tony Hoare ha llamado a su invención de la referencia nula su «error de mil millones de dólares». Un [puntero nulo](https://en.wikipedia.org/wiki/Null_pointer) es un valor de cada tipo de referencia que no admite ninguna de las operaciones del tipo, así que cada uso necesita una guarda. El `strictNullChecks` de TypeScript hace obligatorias esas guardas, lo que es una mejora enorme sobre fallar en tiempo de ejecución. Pero no reduce el número de guardas. Solo se asegura de que las escribas todas.

El olor al que apunta esta refactorización es uno específico: la misma comprobación de nulo, acompañada del mismo comportamiento predeterminado, repetida en muchas llamadas. Por ejemplo, un pedido puede tener o no un cupón, y en cada lugar donde el pedido se tasa, se muestra, se audita o se exporta, alguien escribe:

- `const discount = order.coupon ? order.coupon.discountFor(subtotal) : 0;`
- `const label = order.coupon?.code ?? "None";`
- `if (order.coupon && order.coupon.isExpired(now)) { … }`

Cada línea es pequeña y correcta. Juntas son [Código duplicado](../código-duplicado/) de un tipo sutil: la decisión «sin cupón significa descuento cero, la etiqueta 'None' y nunca vencido» está repartida por todo el código. Un llamador nuevo que olvida una guarda falla, o con el encadenamiento opcional produce en silencio `undefined` donde se esperaba un número. Y cuando el negocio decide que «sin cupón» debería mostrar una cadena vacía en lugar de «None», buscas cada lugar que eligió el valor predeterminado.

Un objeto nulo reúne esa decisión en una sola clase. `NoCoupon` responde a `discountFor` con cero, a `code` con «None» y a `isExpired` con `false`. Los llamadores confían en que el pedido siempre tiene un objeto cupón y [le dicen qué hacer](../ordena-no-preguntes/) en lugar de interrogarlo primero.

El encadenamiento opcional (`?.`) y la coalescencia nula (`??`) a veces se ofrecen como la alternativa moderna. Hacen más corta cada guarda, lo que se agradece, pero dejan la duplicación en su lugar: cada llamada sigue eligiendo su propio valor predeterminado. Si los valores predeterminados son iguales en todas partes, un objeto nulo es la mejor solución. Si difieren según la llamada, el encadenamiento opcional es honesto al respecto y un objeto nulo sería un error.

## Mecánica

Los pasos siguen la primera edición de Fowler, adaptados a TypeScript, donde una interfaz a menudo reemplaza a la subclase.

1. **Extrae una interfaz** para el colaborador si no existe, con las operaciones que usan los llamadores. (En un diseño basado en clases, puedes heredar en su lugar, como hizo Fowler originalmente.)
2. **Crea la clase nula** que implementa esa interfaz. Dale a cada método el comportamiento neutro: no hacer nada para los comandos, devolver cero, una colección vacía o un valor predeterminado inofensivo para las consultas. Añade una propiedad `isNull` solo si algún llamador de verdad necesita distinguir la diferencia.
3. **Encuentra los lugares que producen el valor ausente** (constructores, fábricas, búsquedas en repositorios, deserializadores) y haz que devuelvan una instancia de la clase nula en lugar de `null` o `undefined`. Cambia el tipo del campo o del retorno para que ya no sea opcional.
4. **Compila.** Con `strictNullChecks` activado, el compilador ahora señala cada expresión de encadenamiento opcional y cada comprobación `!== undefined` que se ha vuelto innecesaria, lo que te da una lista de pendientes precisa.
5. **Reemplaza cada guarda** cuyo valor predeterminado coincida con el comportamiento del objeto nulo con una llamada directa. Ejecuta las pruebas después de cada grupo.
6. **Mira las guardas que quedan.** Si un llamador usa un valor predeterminado distinto al del objeto nulo, decide si el comportamiento del objeto nulo está mal, o si ese llamador de verdad tiene necesidades especiales y debería conservar una comprobación explícita.
7. **Comparte la instancia** si la clase nula no tiene estado. Una sola instancia congelada evita asignaciones innecesarias y hace posibles las comparaciones por identidad.

## Ejemplo

Una tienda en línea tasa pedidos. Los cupones son opcionales, y cada módulo que toca un pedido lo sabe.

```typescript
interface Coupon {
  readonly code: string;
  discountFor(subtotalCents: number): number;
  isExpired(now: Date): boolean;
}

class PercentOffCoupon implements Coupon {
  constructor(
    readonly code: string,
    private readonly percent: number,
    private readonly expiresAt: Date,
  ) {}

  discountFor(subtotalCents: number): number {
    return Math.round((subtotalCents * this.percent) / 100);
  }

  isExpired(now: Date): boolean {
    return now >= this.expiresAt;
  }
}

interface Order {
  id: string;
  subtotalCents: number;
  coupon?: Coupon;
}

function totalCents(order: Order, now: Date): number {
  const usable = order.coupon !== undefined && !order.coupon.isExpired(now);
  const discount = usable ? order.coupon!.discountFor(order.subtotalCents) : 0;
  return order.subtotalCents - discount;
}

function receiptLine(order: Order): string {
  return `Coupon: ${order.coupon?.code ?? "None"}`;
}

function analyticsEvent(order: Order) {
  return {
    orderId: order.id,
    couponCode: order.coupon ? order.coupon.code : "None",
    discountCents: order.coupon?.discountFor(order.subtotalCents),
  };
}
```

Tres funciones, tres estilos de guarda, una aserción de no nulo (`!`) que el compilador no puede verificar, y un bug: `analyticsEvent` notifica `discountCents: undefined` para los pedidos sin cupón, lo que rompe un panel que suma el campo.

**Paso 1: crea la clase nula.** La interfaz ya existe, así que impleméntala con comportamiento neutro.

```typescript
class NoCoupon implements Coupon {
  readonly code = "None";

  discountFor(_subtotalCents: number): number {
    return 0;
  }

  isExpired(_now: Date): boolean {
    return false;
  }
}

export const NO_COUPON: Coupon = Object.freeze(new NoCoupon());
```

¿«Nunca vencido» es la respuesta correcta para la ausencia de cupón? Piénsalo con la persona experta del dominio. Aquí la única pregunta que hacen los llamadores es «¿debería aplicar este cupón?», y aplicar un descuento de cero es inofensivo, así que `false` funciona. Si algún llamador muestra «Tu cupón venció» cuando `isExpired` es verdadero, es bueno que el objeto nulo nunca lo dispare.

**Paso 2: haz obligatorio el campo y proporciona el objeto nulo donde se construyen los pedidos.**

```typescript
interface Order {
  id: string;
  subtotalCents: number;
  coupon: Coupon;
}

function createOrder(id: string, subtotalCents: number, coupon?: Coupon): Order {
  return { id, subtotalCents, coupon: coupon ?? NO_COUPON };
}
```

El único `??` que queda está en la frontera, donde entran al dominio datos de fuera con un cupón de verdad opcional. En todo el interior, la ausencia se representa con un objeto.

**Paso 3: quita las guardas.** Con el campo ya no opcional, el compilador (y una regla de linter como `no-unnecessary-condition` de typescript-eslint) señala cada guarda.

```typescript
function totalCents(order: Order, now: Date): number {
  const { coupon } = order;
  const discount = coupon.isExpired(now) ? 0 : coupon.discountFor(order.subtotalCents);
  return order.subtotalCents - discount;
}

function receiptLine(order: Order): string {
  return `Coupon: ${order.coupon.code}`;
}

function analyticsEvent(order: Order) {
  return {
    orderId: order.id,
    couponCode: order.coupon.code,
    discountCents: order.coupon.discountFor(order.subtotalCents),
  };
}
```

Y el uso:

```typescript
const now = new Date("2026-11-27T12:00:00Z");
const blackFriday = new PercentOffCoupon("BF20", 20, new Date("2026-11-30T00:00:00Z"));

const withCoupon = createOrder("ORD-77", 8_000, blackFriday);
const without = createOrder("ORD-78", 8_000);

console.log(totalCents(withCoupon, now), receiptLine(withCoupon)); // 6400 "Coupon: BF20"
console.log(totalCents(without, now), receiptLine(without)); // 8000 "Coupon: None"
console.log(analyticsEvent(without)); // { orderId: "ORD-78", couponCode: "None", discountCents: 0 }
```

La aserción de no nulo desapareció, el bug de analítica se corrigió como efecto secundario, y la siguiente persona desarrolladora que añada una funcionalidad que use cupones no puede olvidar una guarda, porque no hay nada que proteger.

## Cuándo usarlo

- **Cuando muchas llamadas comprueban el mismo colaborador ausente y hacen lo mismo cuando falta.** Ese valor predeterminado repetido es lo que captura el objeto nulo.
- **Cuando «ausente» tiene un comportamiento natural de no hacer nada.** Un logger que descarta mensajes, un descuento de cero, un listener de eventos que ignora los eventos, un conjunto vacío de permisos. Estos son los usos clásicos.
- **Cuando quieres una dependencia opcional sin ramificaciones.** Pasarle un `NullLogger` o un `NullMetrics` a un componente en las pruebas o en un despliegue mínimo es más limpio que hacer cada llamada `this.metrics?.increment(…)`.
- **Cuando las guardas se siguen olvidando.** Si los incidentes en producción una y otra vez se rastrean hasta un `undefined` sin comprobar, quitar la necesidad de la comprobación es más fiable que añadir más comprobaciones.

## Cuándo no usarlo

- **Cuando los llamadores necesitan valores predeterminados distintos.** Si un llamador trata un cupón ausente como cero y otro tiene que rechazar el pedido, el objeto nulo escondería una decisión que le pertenece a cada llamador. Conserva las comprobaciones explícitas, o modela la ausencia con un [Tipo opción](../tipo-opción/).
- **Cuando la ausencia es un error.** Un método de pago faltante en el proceso de pago debería detener la operación, no hacer nada en silencio. Aquí un objeto nulo convierte un fallo ruidoso en uno silencioso, lo que es una forma de [Ocultamiento de errores](../ocultamiento-de-errores/).
- **Cuando el caso «faltante» tiene comportamiento real, no solo neutro.** Un cliente desconocido que de todas formas recibe un plan de cobro predeterminado, un nombre de invitado y un conjunto reducido de funcionalidades no es un objeto nulo; eso es un [Caso especial](../caso-especial/). Usa [Introducir caso especial](../introducir-caso-especial/), la generalización de esta refactorización.
- **Cuando solo hay una o dos guardas.** Un solo `?.` es más claro que una clase nueva. Espera a que la duplicación sea real.
- **Cuando la interfaz es grande.** Una implementación nula de una interfaz de veinte métodos invita a los errores, y cada método nuevo de la interfaz también se tiene que añadir a la clase nula. Considera estrechar primero la interfaz.
- **Cuando las consultas al objeto nulo no tienen una respuesta neutra honesta.** Si `NoCustomer.creditLimit` razonablemente podría ser cero o infinito, cualquier elección va a engañar a algún llamador. Esa ambigüedad es una señal de que la ausencia debería seguir visible.

## Refactorización inversa

No hay una inversa con nombre en los catálogos de Fowler ni de Kerievsky. Para deshacer la refactorización, vuelve a hacer opcional el campo, devuelve `undefined` donde se producía el objeto nulo y deja que el compilador te muestre cada llamada que ahora necesita una guarda. Harías esto cuando los llamadores resultaron necesitar valores predeterminados distintos, o cuando el objeto nulo empezó a acumular lógica condicional propia.

## Patrones relacionados

- [Objeto nulo](../objeto-nulo/): el patrón de diseño que produce esta refactorización.
- [Introducir caso especial](../introducir-caso-especial/): la generalización de la segunda edición, para valores especiales con comportamiento real en lugar de comportamiento de no hacer nada.
- [Caso especial](../caso-especial/): el patrón empresarial de Fowler que engloba a Objeto nulo.
- [Tipo opción](../tipo-opción/): la alternativa que mantiene explícita la ausencia en el tipo, apropiada cuando los llamadores tienen que decidir qué hacer.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): el movimiento general del que este es un caso especial, con la comprobación de nulo como condicional.
- [Código duplicado](../código-duplicado/): las comprobaciones de nulo repetidas con el mismo valor predeterminado son la duplicación que esta quita.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): el objeto nulo tiene que respetar el contrato de la interfaz, o sustituirlo rompe a los llamadores.
- [Ordena, no preguntes](../ordena-no-preguntes/): los llamadores dejan de preguntar si existe un colaborador y simplemente le dicen qué hacer.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La original Introduce Null Object.
- Martin Fowler, «Introduce Special Case», catálogo de Refactoring, refactoring.com. La generalización de la segunda edición, que menciona Introduce Null Object como alias. <https://refactoring.com/catalog/introduceSpecialCase.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Incluye Introduce Null Object con un tratamiento paso a paso guiado por patrones. <https://www.industriallogic.com/xp/refactoring/nullObject.html>
- Bobby Woolf, «Null Object», en Robert C. Martin, Dirk Riehle y Frank Buschmann (eds.), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998. La descripción original del patrón.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El patrón Special Case. <https://martinfowler.com/eaaCatalog/specialCase.html>
- Tony Hoare, «Null References: The Billion Dollar Mistake», QCon London, 2009. <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- MDN Web Docs, «Optional chaining (?.)». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining>
- Wikipedia, «Null object pattern». <https://en.wikipedia.org/wiki/Null_object_pattern>
