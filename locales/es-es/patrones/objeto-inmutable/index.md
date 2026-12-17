---
title: Objeto inmutable
slug: objeto-inmutable
category: object-oriented-design
kind: pattern
summary: Construye objetos cuyo estado queda fijo en la construcción y expón operaciones que devuelven objetos nuevos en lugar de cambiar el antiguo, para que cualquier referencia se pueda compartir con seguridad.
aliases:
  - Inmutable
  - Objeto que no cambia
  - Immutable Object
  - Immutable
  - Unchangeable object
tags:
  - immutability
  - concurrency
  - value-semantics
  - functional
related:
  - objeto-de-valor
  - datos-privados-de-clase
  - copia-en-escritura
  - constructor
  - función-pura
  - datos-mutables
  - estado-mutable-compartido
  - cambiar-referencia-a-valor
---
# Objeto inmutable

## Resumen

Un [objeto inmutable](https://en.wikipedia.org/wiki/Immutable_object) no puede cambiar después de construirse. Su constructor valida y asigna todo, no tiene setters, y cada operación que parece una modificación devuelve un objeto nuevo mientras el original se queda como estaba. Como nada puede cambiar debajo de ti, un objeto inmutable se puede compartir entre funciones, hilos, cachés y callbacks asíncronos sin copias, bloqueos ni código defensivo.

## También conocido como

Inmutable (Immutable), objeto que no cambia (unchangeable object). En la programación funcional, los valores inmutables son lo predeterminado y la idea rara vez necesita un nombre.

## Intención

Hacer que el estado de un objeto quede fijo durante toda su vida para que razonar sobre él, compartirlo y guardarlo en caché sean trivialmente seguros, y para que todo objeto válido siga siendo válido para siempre.

## Problema

La página de checkout de una tienda en línea guarda un objeto `Order`. Cuando el cliente hace clic en «Pagar», la página le pasa el pedido a un servicio de pagos, que lee el total, llama al proveedor de pagos y, después de que el proveedor responde, escribe un recibo con las líneas del pedido.

El `Order` es mutable. Mientras la llamada de pago está en curso, el cliente, impaciente, cambia una cantidad en otra pestaña sincronizada con el mismo estado de la página. La página actualiza en su lugar la misma instancia de `Order`. El proveedor autorizó 43,19 $, pero el recibo, construido con las líneas mutadas después del await, lista artículos por 56,24 $. Soporte recibe un ticket, finanzas recibe una discrepancia de conciliación y nadie lo puede reproducir porque depende de los tiempos.

La misma familia de errores aparece de muchas formas:

- Una función guarda en caché un precio calculado con un objeto como clave, y alguien cambia el objeto después de guardarlo.
- Un objeto de configuración se pasa a dos servicios; uno lo «ajusta» para su propio uso y cambia en silencio el comportamiento del otro.
- Un `Date` guardado en una cita se pasa a un auxiliar que llama a `setHours` sobre él, y la cita se mueve.
- Un método que valida su entrada al empezar queda burlado porque quien llama muta la entrada después de la validación.

Cada corrección, en un mundo mutable, es una copia defensiva en algún lado. Olvidar una copia reintroduce el error.

## Contexto y fuerzas

- **Compartir ocurre en todas partes.** Las referencias fluyen hacia cachés, cargas útiles de eventos, logs, callbacks asíncronos y otros hilos. Cada poseedor supone que el valor que tiene se queda quieto.
- **El código asíncrono se intercala.** Incluso el JavaScript de un solo hilo ejecuta otro código en cada `await`, así que «nadie más está tocando esto» rara vez es cierto por mucho tiempo.
- **Las invariantes deberían cumplirse para siempre.** Un pedido cuyo total es negativo o cuya moneda está mezclada debería ser imposible, no solo improbable.
- **El cambio todavía tiene que expresarse.** Los usuarios editan carritos y los precios cambian, así que necesitas una forma barata de describir «esto, pero distinto».
- **Asignar memoria no es gratis.** Crear un objeto nuevo por cambio cuesta memoria y tiempo, lo que importa en bucles críticos y colecciones enormes.
- **El soporte del lenguaje varía.** El `readonly` de TypeScript existe solo en tiempo de compilación y es superficial; `Object.freeze` funciona en tiempo de ejecución, pero también es superficial.

## Solución

Diseña la clase para que su estado se asigne una vez y nunca más:

1. Haz de solo lectura cada campo, y haz que los campos que guardan colecciones u objetos guarden también objetos inmutables.
2. Valida todo en el constructor (o en una fábrica estática), para que una instancia que existe sea válida.
3. No ofrezcas setters. Para cada cambio que alguien pueda necesitar, ofrece un método que devuelva una instancia nueva con ese cambio aplicado, a menudo llamado `withX`, `plus` o `adding`.
4. Copia las entradas mutables al entrar, y nunca entregues referencias a algo mutable al salir.
5. Opcionalmente congela la instancia en tiempo de ejecución e impide las subclases que podrían añadir estado mutable.

Las instancias antiguas siguen siendo válidas y sin cambios. El código que necesita el estado nuevo usa la referencia nueva; el código que tiene la referencia antigua conserva una instantánea consistente. Las instancias nuevas pueden compartir las partes sin cambios con las antiguas (compartición estructural), lo que mantiene bajo el coste de «copiar».

Participantes:

- **Clase inmutable**: guarda el estado y expone consultas más métodos de derivación.
- **Fábrica o constructor**: la única puerta donde se valida y se asigna el estado.
- **Métodos de derivación**: devuelven instancias nuevas que reutilizan las partes sin cambios de la antigua.
- **Clientes**: guardan referencias y las reemplazan cuando quieren una versión más nueva.

Un objeto inmutable no es automáticamente un [Objeto de valor](../objeto-de-valor/). Un objeto de valor se define por la igualdad de su contenido y no tiene identidad; debería ser inmutable. Un objeto inmutable todavía puede llevar una identidad, como el ID de pedido de abajo, y representar una versión de una entidad que cambia.

## Estructura

```mermaid
classDiagram
    class Order {
        +id: string
        +lines: readonly OrderLine[]
        +discountPercent: number
        +create(id, currency)$ Order
        +withLine(sku, quantity, unitPrice) Order
        +withoutSku(sku) Order
        +withDiscount(percent) Order
        +subtotal Money
        +total Money
    }
    class OrderLine {
        +sku: string
        +quantity: number
        +unitPrice: Money
    }
    class Money {
        +cents: number
        +currency: Currency
        +plus(other) Money
        +times(factor) Money
    }
    Order "1" o-- "*" OrderLine : shares unchanged lines
    OrderLine --> Money
    Order ..> Order : with... returns new instance
```

Cada flecha apunta a un tipo inmutable. Los métodos de derivación de `Order` devuelven un `Order` nuevo que comparte con su predecesor los objetos `OrderLine` que no se tocaron. Dos versiones de un pedido pueden coexistir, y ninguna puede afectar a la otra.

## Ejemplo

```typescript
type Currency = "USD" | "EUR" | "GBP";

class Money {
  private constructor(readonly cents: number, readonly currency: Currency) {
    Object.freeze(this);
  }

  static of(cents: number, currency: Currency): Money {
    if (!Number.isSafeInteger(cents)) throw new RangeError(`cents must be an integer, got ${cents}`);
    return new Money(cents, currency);
  }

  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error(`cannot add ${other.currency} to ${this.currency}`);
    return new Money(this.cents + other.cents, this.currency);
  }

  times(factor: number): Money {
    return new Money(Math.round(this.cents * factor), this.currency);
  }

  equals(other: Money): boolean {
    return this.cents === other.cents && this.currency === other.currency;
  }

  toString(): string {
    return `${(this.cents / 100).toFixed(2)} ${this.currency}`;
  }
}

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPrice: Money;
}

class Order {
  private constructor(
    readonly id: string,
    readonly currency: Currency,
    readonly lines: readonly OrderLine[],
    readonly discountPercent: number,
  ) {
    Object.freeze(this);
  }

  static create(id: string, currency: Currency): Order {
    return new Order(id, currency, Object.freeze([]), 0);
  }

  withLine(sku: string, quantity: number, unitPrice: Money): Order {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
    if (unitPrice.currency !== this.currency) throw new Error("line currency must match order currency");
    const existing = this.lines.find((l) => l.sku === sku);
    const line: OrderLine = Object.freeze({ sku, quantity: (existing?.quantity ?? 0) + quantity, unitPrice });
    const lines = existing
      ? this.lines.map((l) => (l === existing ? line : l)) // untouched lines are shared, not copied
      : [...this.lines, line];
    return new Order(this.id, this.currency, Object.freeze(lines), this.discountPercent);
  }

  withoutSku(sku: string): Order {
    const lines = Object.freeze(this.lines.filter((l) => l.sku !== sku));
    return new Order(this.id, this.currency, lines, this.discountPercent);
  }

  withDiscount(percent: number): Order {
    if (percent < 0 || percent > 100) throw new RangeError("discount must be between 0 and 100");
    return new Order(this.id, this.currency, this.lines, percent);
  }

  get subtotal(): Money {
    return this.lines.reduce(
      (sum, l) => sum.plus(l.unitPrice.times(l.quantity)),
      Money.of(0, this.currency),
    );
  }

  get total(): Money {
    return this.subtotal.times(1 - this.discountPercent / 100);
  }
}
```

El flujo de checkout del problema ahora funciona sin importar lo que haga el cliente mientras el pago está pendiente:

```typescript
interface PaymentService {
  authorize(orderId: string, amount: Money): Promise<{ authorizationId: string }>;
}

async function checkout(order: Order, payments: PaymentService) {
  const { authorizationId } = await payments.authorize(order.id, order.total);
  // After the await, "order" is exactly what was authorized.
  return {
    authorizationId,
    receipt: order.lines.map((l) => `${l.quantity} x ${l.sku} @ ${l.unitPrice}`),
    charged: order.total.toString(),
  };
}

const usd = (cents: number) => Money.of(cents, "USD");

const submitted = Order.create("ord_5521", "USD")
  .withLine("MUG-12OZ", 2, usd(1_450))
  .withLine("BEANS-1LB", 1, usd(1_899))
  .withDiscount(10);

const fakePayments: PaymentService = {
  authorize: async () => ({ authorizationId: "auth_9f2c" }),
};

const pending = checkout(submitted, fakePayments);
const edited = submitted.withLine("MUG-12OZ", 1, usd(1_450)); // the customer keeps editing

const result = await pending;
console.log(result.charged);           // "43.19 USD"
console.log(edited.total.toString());  // "56.24 USD", a different version, untouched by checkout
console.log(submitted.lines === edited.lines); // false
console.log(submitted.lines[1] === edited.lines[1]); // true: the beans line is shared
```

El estado de la página guarda el `Order` vigente y lo reemplaza en cada edición. Frameworks como React y Redux dependen exactamente de esto: una referencia cambiada significa datos cambiados, así que una verificación barata con `===` reemplaza una comparación profunda.

## Cuándo usarlo

- Valores que se comparten ampliamente: dinero, fechas y horas, identificadores, configuración, cargas útiles de solicitudes y eventos.
- Datos que cruzan fronteras asíncronas, hilos o workers, donde la mutación intercalada sería una condición de carrera.
- Claves en mapas y conjuntos, y entradas a cachés y a la [memoización](https://en.wikipedia.org/wiki/Memoization), que se rompen si las claves cambian.
- Tipos de dominio con invariantes que quieres garantizadas durante toda la vida del objeto.
- Gestión de estado donde necesitas historial, deshacer, instantáneas o detección barata de cambios por referencia.
- Tipos de API pública, donde no puedes confiar en que quienes llaman no modifiquen lo que les entregas.

## Cuándo no usarlo

- Estructuras grandes y actualizadas con frecuencia en rutas críticas (una simulación de partículas, un búfer de píxeles, un solucionador de matrices), donde asignar memoria por cada cambio domina el tiempo de ejecución y los datos nunca salen de un solo dueño.
- Objetos cuyo propósito entero es cambiar en su lugar bajo un solo dueño, como un constructor, un búfer o un acumulador. Hazlos mutables y mantenlos privados; ver [Constructor](../constructor/).
- Recursos con identidad y ciclo de vida (conexiones, sockets, archivos abiertos). Su estado cambia por naturaleza.
- Cuando el lenguaje o las herramientas del equipo hacen que las actualizaciones inmutables sean tan verbosas que la gente les da la vuelta. Considera primero una biblioteca como Immer o las colecciones persistentes, y no pelees a ciegas con la plataforma.
- Grafos de objetos profundos con ciclos, donde reconstruir un camino en cada cambio se vuelve complejo. Un agregado mutable bien encapsulado puede ser más simple.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Seguro de compartir entre hilos, callbacks y cachés sin bloqueos ni copias | Cada cambio asigna un objeto nuevo; las implementaciones ingenuas copian demasiado |
| Las invariantes se verifican una vez y se cumplen para siempre | Actualizar datos profundamente anidados es verboso sin auxiliares |
| Razonar es más fácil: un valor leído una vez sigue siendo cierto | `readonly` y `Object.freeze` son superficiales; la inmutabilidad profunda requiere disciplina |
| Detección barata de cambios por referencia (`===`) | El código que guarda una referencia antigua puede actuar sobre datos desactualizados |
| Habilita gratis el historial, deshacer y las instantáneas | Algunas API y ORM esperan objetos mutables con setters |

La tensión central está entre la seguridad y el coste del cambio. La inmutabilidad convierte en imposibles toda una clase de errores de tiempos y de alias, y a cambio cada modificación crea algo nuevo. Con compartición estructural, objetos pequeños y recolectores de basura modernos, ese coste suele ser despreciable; el consejo de Bloch es hacer las clases inmutables a menos que haya una muy buena razón para hacerlas mutables, y limitar la mutabilidad lo más posible cuando la haya. Mide antes de cambiar seguridad por rendimiento.

## Notas de implementación

- **Lo superficial es la trampa.** `readonly` en TypeScript y `Object.freeze` en JavaScript protegen solo el nivel superior. Haz inmutables también los objetos anidados, o cópialos, y tipa los arrays como `readonly T[]` para que `push` sea un error de compilación.
- **Copia las entradas mutables.** Si aceptas un `Date` o un array, cópialo antes de guardarlo. Prefiere entradas inmutables, como milisegundos desde la época o valores `Temporal` donde estén disponibles.
- **Usa la compartición estructural.** Copia solo el camino que cambia y reutiliza el resto. Las estructuras de datos persistentes, como las describe Okasaki, llevan esto a su conclusión lógica.
- **Impide las subclases hostiles.** En Java, declara la clase `final`. En TypeScript, un constructor privado más una fábrica estática tiene un efecto parecido.
- **Los constructores mutables combinan bien con productos inmutables.** Cuando construir un objeto requiere muchos pasos, usa un [Constructor](../constructor/) y congela el resultado.
- **Guarda en caché los valores derivados con seguridad.** Como el estado nunca cambia, un hash o un total calculado de forma perezosa se puede guardar sin lógica de invalidación.
- **Pruebas.** Verifica que los métodos de derivación dejan sin cambios el original. Una simple verificación de `Object.isFrozen` detecta regresiones donde alguien olvida congelar.

## Usos conocidos

- Las cadenas en Java, C#, JavaScript y Python son inmutables, igual que los tipos numéricos envueltos de Java y `BigDecimal`.
- La API `java.time` (`LocalDate`, `Instant`, `Duration`) reemplazó el `java.util.Date` mutable con tipos inmutables, y los records de Java (JEP 395) dan portadores de datos superficialmente inmutables.
- Las colecciones estándar de Clojure y de Scala son persistentes e inmutables por omisión.
- Redux requiere que los reducers devuelvan objetos de estado nuevos en lugar de mutar los existentes, e Immer te permite escribir código con estilo de mutación que produce estado inmutable nuevo.
- El almacén de objetos de Git está direccionado por contenido y es inmutable: los commits, los árboles y los blobs nunca cambian una vez escritos.

## Patrones relacionados

- [Objeto de valor](../objeto-de-valor/): inmutable y comparado por su contenido; el Objeto inmutable es la propiedad más amplia en la que se apoyan los objetos de valor.
- [Datos privados de clase](../datos-privados-de-clase/): congela solo algunos atributos de una clase que por lo demás es mutable.
- [Copia en escritura](../copia-en-escritura/): una técnica de implementación que hace barato copiar hasta que ocurre una escritura, usada a menudo detrás de API que parecen inmutables.
- [Constructor](../constructor/): un auxiliar mutable para construir paso a paso un objeto inmutable.
- [Función pura](../función-pura/): las funciones que ni mutan sus entradas ni dependen de estado mutable combinan de forma natural con los objetos inmutables.
- [Datos mutables](../datos-mutables/) y [Estado mutable compartido](../estado-mutable-compartido/): el olor y el antipatrón que este patrón elimina.
- [Cambiar referencia a valor](../cambiar-referencia-a-valor/): la refactorización que convierte una referencia mutable compartida en un valor inmutable.

## Referencias y lecturas adicionales

- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 17, «Minimize mutability».
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. El capítulo 3 trata la inmutabilidad y la publicación segura.
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998.
- Martin Fowler, «Value Object», 2016. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Ver Value Objects.
- OpenJDK, «JEP 395: Records». <https://openjdk.org/jeps/395>
- MDN Web Docs, «Object.freeze()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- Documentación de Immer. <https://immerjs.github.io/immer/>
- Wikipedia, «Immutable object». <https://en.wikipedia.org/wiki/Immutable_object>
