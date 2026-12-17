---
title: Constructor de datos de prueba
slug: constructor-de-datos-de-prueba
category: testing
kind: pattern
summary: Construye los objetos que necesita una prueba con un pequeño constructor que da valores predeterminados seguros, para que cada prueba declare solo los valores que le importan.
aliases:
  - Constructor para pruebas
  - Constructor de prueba
  - Test Data Builder
  - Builder for tests
  - Test Builder
tags:
  - test-data
  - unit-testing
  - readability
  - maintainability
related:
  - madre-de-objetos
  - constructor
  - interfaz-fluida
  - objeto-inmutable
  - prueba-en-cuatro-fases
  - fixture-nuevo
  - aserción-personalizada
  - prueba-parametrizada
---
# Constructor de datos de prueba

## Resumen

Un constructor de datos de prueba es una clase (o función) pequeña que sabe cómo hacer una instancia válida de un objeto del dominio, partiendo de valores predeterminados sensatos. Una prueba le pide un objeto al constructor y sobrescribe solo los campos que importan para el comportamiento que se prueba, así que la prueba se lee como una declaración de lo que tiene de especial este caso. Cuando cambia el constructor del objeto del dominio, arreglas un constructor de datos en lugar de cientos de pruebas.

## También conocido como

Constructor para pruebas (builder for tests), constructor de prueba (test builder). Nat Pryce introdujo el nombre en un artículo de 2007 que lo presentaba como alternativa a la [Madre de objetos](../madre-de-objetos/), y el patrón se hizo ampliamente conocido gracias al libro de Steve Freeman y Nat Pryce *Growing Object-Oriented Software, Guided by Tests*.

## Intención

Hacer que la preparación de las pruebas sea corta, revele la intención y resista el cambio, separando «cómo construyo un objeto válido de este tipo» (escrito una vez, en el constructor de datos) de «qué tiene de distinto el objeto que necesita esta prueba» (escrito en cada prueba).

## Problema

Imagina el servicio de pedidos de una tienda en línea. Un `Order` guarda un cliente, una dirección de envío, una lista de partidas con precios en céntimos, una moneda, un estado y una marca de tiempo de creación. El constructor lo valida todo: la moneda debe coincidir con cada partida, las cantidades deben ser positivas y la dirección debe tener un código postal. Ese es buen código de producción. También es un impuesto sobre cada prueba.

Una prueba de «los pedidos de más de 100 $ tienen envío gratis» tiene que construir un pedido completo y válido. Así que escribe un cliente con correo, una dirección con calle, ciudad y código postal, dos partidas con SKUs y cantidades, una moneda, un estado y una fecha. Treinta líneas de preparación rodean un solo hecho interesante: el subtotal es mayor que 100 $. Quien lee tiene que recorrer las treinta líneas para encontrarlo, y no puede saber cuáles de los otros valores son deliberados y cuáles son relleno.

Ahora multiplica eso por las doscientas pruebas que tocan pedidos. Cuando el equipo añade un campo obligatorio `channel` («web», «mobile», «store»), cada una de esas pruebas deja de compilar. A la mayoría no les importa el canal en absoluto. Esta es la fragilidad que describió Nat Pryce: el código de preparación duplicado entre pruebas acopla cada prueba a la forma del constructor.

Una primera solución común es un [Test Utility Method](http://xunitpatterns.com/Test%20Utility%20Method.html) como `createOrder()`, o una madre de objetos con métodos fábrica con nombre: `TestOrders.freeShippingOrder()`, `TestOrders.canceledByCustomerOrder()`. Ayudan, pero cada nueva combinación de valores interesantes necesita un método nuevo, y los métodos esconden qué valores hacen especial al objeto. Seis meses después, la madre de objetos tiene cuarenta métodos casi duplicados y nadie se atreve a cambiar uno.

## Contexto y fuerzas

- **Los objetos del dominio deberían ser válidos al construirse.** No quieres relajar los constructores de producción solo para facilitar las pruebas.
- **Las pruebas deberían decir solo lo que importa.** El detalle irrelevante en la preparación esconde la causa del resultado esperado; Gerard Meszaros llama a esto una prueba oscura (Obscure Test).
- **La preparación debe ser barata de cambiar.** Un cambio de constructor no debería propagarse por cada archivo de pruebas.
- **Cada prueba quiere un objeto ligeramente distinto.** Los ejemplos fijos y con nombre no escalan con el número de combinaciones.
- **Las pruebas deben seguir siendo independientes.** Los objetos de prueba compartidos y mutables dejan que los cambios de una prueba se filtren a otra.
- **Los valores predeterminados pueden mentir.** Si un valor predeterminado le importa en silencio a una prueba, la prueba pasa por una razón que nadie escribió.

## Solución

Para cada tipo del dominio que las pruebas construyen a menudo, escribe un constructor de datos con tres propiedades.

1. **Cada campo tiene un valor predeterminado seguro.** Un constructor recién creado, sin nada sobrescrito, produce un objeto válido y sin nada notable: un cliente de aspecto real, una partida, una moneda normal.
2. **Cada campo se puede sobrescribir con un método que revela la intención.** `withShippingCountry("CA")`, `withLines(...)`, `placedAt(date)`. Estos métodos forman una pequeña [Interfaz fluida](../interfaz-fluida/) que se lee como una descripción del objeto.
3. **`build()` llama al constructor o la fábrica reales.** El constructor de datos nunca se salta la validación, así que las pruebas no pueden crear objetos que el código de producción nunca podría crear.

Los participantes son:

- **Producto**: el objeto del dominio que se construye, como `Order`.
- **Constructor de datos de prueba**: guarda el valor actual de cada campo, partiendo de los predeterminados, y expone los métodos `with...` y `build()`.
- **Constructores anidados**: constructores de las partes (cliente, dirección, partida), que el constructor padre usa para sus propios valores predeterminados y que las pruebas pueden pasarle.
- **Funciones de entrada**: funciones cortas como `anOrder()` y `aCustomer()` que crean un constructor y hacen que el código de prueba se lea de forma natural.

Los constructores se componen. El cliente predeterminado de un constructor de pedidos viene de `aCustomer().build()`, y una prueba a la que le importa el cliente pasa `aCustomer().withLoyaltyTier("gold")`. La prueba sigue sin decir nada sobre direcciones, SKUs ni marcas de tiempo.

Haz inmutable el constructor, o al menos haz que cada método `with...` devuelva una copia nueva. Así una prueba puede derivar variantes de una base común (`const base = anOrder().inCurrency("EUR")`) sin que una variante se filtre a otra, lo que importa cuando combinas constructores con una [Prueba parametrizada](../prueba-parametrizada/).

En qué se distingue de sus vecinos:

- El [Constructor](../constructor/) de la Banda de los Cuatro separa la construcción de un objeto complejo de su representación, a menudo para construir objetos paso a paso en código de producción. Un constructor de datos de prueba toma prestada la forma, pero su propósito son los valores predeterminados: existe para que las pruebas puedan omitir cosas.
- Una [Madre de objetos](../madre-de-objetos/) entrega ejemplos ya hechos y con nombre. Un constructor de datos de prueba entrega un punto de partida más los medios para variarlo. Los dos se combinan bien: un método de la madre de objetos puede ser un envoltorio de una línea alrededor de un constructor con algunas sobrescrituras.

## Estructura

```mermaid
classDiagram
    class Test
    class OrderBuilder {
        -customer: CustomerBuilder
        -lines: OrderLineBuilder[]
        -currency: Currency
        +withCustomer(b) OrderBuilder
        +withLines(...b) OrderBuilder
        +inCurrency(c) OrderBuilder
        +build() Order
    }
    class CustomerBuilder {
        +withEmail(e) CustomerBuilder
        +build() Customer
    }
    class OrderLineBuilder {
        +withSku(s) OrderLineBuilder
        +withUnitPrice(c) OrderLineBuilder
        +build() OrderLine
    }
    class Order
    Test --> OrderBuilder : anOrder().with...()
    OrderBuilder --> CustomerBuilder : default and override
    OrderBuilder --> OrderLineBuilder : default and override
    OrderBuilder ..> Order : build() via real constructor
```

La prueba empieza en `anOrder()`, sobrescribe lo que le importa y llama a `build()`. El constructor de pedidos guarda constructores anidados en lugar de partes terminadas, para poder construirlas tarde, después de aplicar cualquier sobrescritura (como una moneda). Solo `build()` toca el constructor real, lo que mantiene vigente toda la validación.

## Ejemplo

El código del dominio de abajo es TypeScript de producción ordinario: un `Order` con una fábrica que valida y una regla de envío.

```typescript
// domain/order.ts
export type Currency = "USD" | "EUR" | "CAD";

export interface Address {
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

export interface Customer {
  readonly id: string;
  readonly email: string;
  readonly loyaltyTier: "standard" | "gold";
}

export interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly currency: Currency;
}

export class Order {
  private constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly shippingAddress: Address,
    readonly lines: readonly OrderLine[],
    readonly currency: Currency,
    readonly placedAt: Date,
  ) {}

  static create(props: {
    id: string;
    customer: Customer;
    shippingAddress: Address;
    lines: readonly OrderLine[];
    currency: Currency;
    placedAt: Date;
  }): Order {
    if (props.lines.length === 0) throw new Error("An order needs at least one line");
    for (const line of props.lines) {
      if (line.quantity <= 0) throw new Error(`Invalid quantity for ${line.sku}`);
      if (line.currency !== props.currency) throw new Error(`Currency mismatch on ${line.sku}`);
    }
    if (!props.shippingAddress.postalCode) throw new Error("Postal code is required");
    return new Order(props.id, props.customer, props.shippingAddress, props.lines,
      props.currency, props.placedAt);
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}

export function shippingCostCents(order: Order): number {
  if (order.shippingAddress.country !== "US") return 2_500;
  if (order.customer.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 10_000 ? 0 : 799;
}
```

Los constructores de datos viven con las pruebas. Cada método `with...` devuelve un constructor nuevo, así que un valor de constructor se puede compartir y extender con seguridad.

```typescript
// test/builders.ts
import { Order, type Address, type Currency, type Customer, type OrderLine } from "../domain/order";

let nextId = 1;
const uniqueId = (prefix: string) => `${prefix}-${nextId++}`;

export class CustomerBuilder {
  private constructor(private readonly props: Customer) {}
  static default(): CustomerBuilder {
    return new CustomerBuilder({ id: uniqueId("cust"), email: "pat@example.com", loyaltyTier: "standard" });
  }
  withEmail(email: string) { return new CustomerBuilder({ ...this.props, email }); }
  withLoyaltyTier(loyaltyTier: Customer["loyaltyTier"]) {
    return new CustomerBuilder({ ...this.props, loyaltyTier });
  }
  build(): Customer { return { ...this.props }; }
}

export class OrderLineBuilder {
  private constructor(private readonly props: Omit<OrderLine, "currency">) {}
  static default(): OrderLineBuilder {
    return new OrderLineBuilder({ sku: "SKU-MUG-01", quantity: 1, unitPriceCents: 1_500 });
  }
  withSku(sku: string) { return new OrderLineBuilder({ ...this.props, sku }); }
  withQuantity(quantity: number) { return new OrderLineBuilder({ ...this.props, quantity }); }
  withUnitPrice(unitPriceCents: number) { return new OrderLineBuilder({ ...this.props, unitPriceCents }); }
  // The order decides the currency, so lines always match unless a test says otherwise.
  build(currency: Currency): OrderLine { return { ...this.props, currency }; }
}

interface OrderDraft {
  id: string;
  customer: CustomerBuilder;
  shippingAddress: Address;
  lines: readonly OrderLineBuilder[];
  currency: Currency;
  placedAt: Date;
}

export class OrderBuilder {
  private constructor(private readonly draft: OrderDraft) {}

  static default(): OrderBuilder {
    return new OrderBuilder({
      id: uniqueId("ord"),
      customer: CustomerBuilder.default(),
      shippingAddress: { street: "1 Main St", city: "Springfield", postalCode: "12345", country: "US" },
      lines: [OrderLineBuilder.default()],
      currency: "USD",
      placedAt: new Date("2026-03-01T10:00:00Z"),
    });
  }

  private with(changes: Partial<OrderDraft>) { return new OrderBuilder({ ...this.draft, ...changes }); }

  withCustomer(customer: CustomerBuilder) { return this.with({ customer }); }
  withLines(...lines: OrderLineBuilder[]) { return this.with({ lines }); }
  inCurrency(currency: Currency) { return this.with({ currency }); }
  placedAt(placedAt: Date) { return this.with({ placedAt }); }
  shippingTo(country: string) {
    return this.with({ shippingAddress: { ...this.draft.shippingAddress, country } });
  }
  withSubtotal(cents: number) { return this.withLines(aLine().withUnitPrice(cents)); }

  build(): Order {
    const d = this.draft;
    return Order.create({
      id: d.id,
      customer: d.customer.build(),
      shippingAddress: d.shippingAddress,
      lines: d.lines.map((l) => l.build(d.currency)),
      currency: d.currency,
      placedAt: d.placedAt,
    });
  }
}

export const anOrder = () => OrderBuilder.default();
export const aCustomer = () => CustomerBuilder.default();
export const aLine = () => OrderLineBuilder.default();
```

Cada prueba ahora declara solo el hecho que impulsa su resultado.

```typescript
// test/shipping.test.ts
import { describe, expect, it } from "vitest";
import { shippingCostCents } from "../domain/order";
import { aCustomer, aLine, anOrder } from "./builders";

describe("shipping cost", () => {
  it("is free for domestic orders of $100 or more", () => {
    const order = anOrder().withSubtotal(10_000).build();
    expect(shippingCostCents(order)).toBe(0);
  });

  it("charges standard shipping just under the threshold", () => {
    const order = anOrder().withSubtotal(9_999).build();
    expect(shippingCostCents(order)).toBe(799);
  });

  it("is free for gold customers regardless of subtotal", () => {
    const order = anOrder()
      .withCustomer(aCustomer().withLoyaltyTier("gold"))
      .withSubtotal(500)
      .build();
    expect(shippingCostCents(order)).toBe(0);
  });

  it("charges a flat international rate even for large orders", () => {
    const order = anOrder().shippingTo("CA").withSubtotal(50_000).build();
    expect(shippingCostCents(order)).toBe(2_500);
  });

  it("rejects lines with a non-positive quantity", () => {
    const draft = anOrder().withLines(aLine().withSku("SKU-PEN-02").withQuantity(0));
    expect(() => draft.build()).toThrow("Invalid quantity for SKU-PEN-02");
  });
});
```

Cuando el equipo después añade un campo obligatorio `channel` a `Order.create`, el cambio cae en un solo lugar: `OrderBuilder.default()` gana `channel: "web"`, más un método `viaChannel()` para las pocas pruebas a las que les importa. Las cinco pruebas de arriba no cambian.

## Cuándo usarlo

- Los objetos del dominio tienen varios campos obligatorios, objetos de valor anidados o validación que los hace tediosos de crear.
- Muchas pruebas construyen variaciones del mismo tipo, y a cada una le importa un campo distinto.
- Los constructores o los campos obligatorios cambian a menudo, y estás harto de arreglar docenas de pruebas por cambio.
- Tu madre de objetos creció hasta convertirse en una larga lista de métodos fábrica casi duplicados.
- Quieres pruebas que sirvan también de documentación: la línea de preparación debería leerse como la razón del resultado esperado.

## Cuándo no usarlo

- El tipo es un valor simple con dos o tres campos; una llamada al constructor o un objeto literal ya es claro.
- Solo una o dos pruebas construyen el objeto. Un constructor de datos para ellas es infraestructura especulativa.
- La prueba trata sobre la validación del constructor mismo; llama al constructor directamente para que los argumentos sean visibles.
- Tu lenguaje ofrece parámetros con nombre y con valores predeterminados que ya te dan el mismo efecto, y el objeto no tiene anidamiento. (En TypeScript, los objetos literales con spread sobre un objeto `defaults` pueden bastar para datos planos.)
- Necesitas conjuntos de datos grandes y realistas para pruebas de carga o de integración; un generador de datos o un archivo de fixtures encaja mejor que los constructores escritos a mano.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las pruebas muestran solo los valores que les importan | Una clase más que escribir y mantener por cada tipo importante del dominio |
| Los cambios de constructor se arreglan en un solo constructor de datos | Los valores predeterminados pueden esconder valores de los que depende en silencio una prueba |
| Se compone: los constructores anidados cubren grafos de objetos | Los constructores de datos pueden derivar en un modelo de dominio paralelo, solo para pruebas |
| Mantiene vigente la validación de producción mediante `build()` | Las cadenas fluidas invitan al abuso, con cadenas largas que vuelven a oscurecer la intención |
| Los constructores inmutables hacen seguras las bases compartidas y las variantes | Los valores predeterminados de IDs únicos y de reloj requieren cuidado para mantener deterministas las pruebas |

La tensión central está entre la brevedad y la explicitud. Los valores predeterminados hacen cortas las pruebas, y las pruebas cortas son más fáciles de leer, pero cada valor predeterminado es un valor que la prueba no declaró. Si una prueba pasa solo porque la moneda predeterminada es USD, esa dependencia es invisible. La regla que lo resuelve: una prueba debe fijar explícitamente cada valor del que depende su aserción, aunque sea igual al predeterminado. `anOrder().shippingTo("US").withSubtotal(10_000)` tiene unos cuantos caracteres más y declara toda la razón del resultado. Mantén los valores predeterminados aburridos a propósito, para que nunca disparen casos especiales por accidente.

## Notas de implementación

- **Prefiere constructores inmutables.** Un constructor cuyos métodos `with...` mutan `this` es más fácil de escribir, pero compartirlo entre pruebas (o entre casos de una prueba parametrizada) causa fallos que dependen del orden.
- **Nombra los métodos según el dominio.** `shippingTo("CA")` y `withSubtotal(...)` dicen más que `setAddressCountry`. Los métodos de más alto nivel que fijan varios campos a la vez están bien si su nombre explica la intención.
- **Haz que `build()` pase por la fábrica real.** Si las pruebas necesitan objetos inválidos para probar el rechazo, construye los datos de entrada inválidos, no un objeto del dominio inválido.
- **Mantén los valores predeterminados válidos y sin nada notable.** Un valor predeterminado que dispara un caso especial (un cliente gold, una dirección extranjera) hará que pruebas sin relación pasen por la razón equivocada.
- **Haz deterministas los valores generados.** Usa contadores en lugar de valores aleatorios para los IDs, y fechas fijas en lugar de `new Date()`, para que los fallos se puedan reproducir.
- **Genéralos si tienes muchos.** Para modelos grandes, las bibliotecas y los generadores de código pueden producir constructores a partir de los tipos, pero los escritos a mano te dan un mejor vocabulario del dominio. Empieza a mano con los cinco tipos que más construyes.
- **Combínalo con la aserción personalizada.** Los constructores acortan el paso de «preparar»; una [Aserción personalizada](../aserción-personalizada/) acorta el paso de «afirmar». Juntos le dejan a la [Prueba en cuatro fases](../prueba-en-cuatro-fases/) solo las líneas interesantes.
- **Objetos nuevos por prueba.** Los constructores admiten de forma natural un [Fixture nuevo](../fixture-nuevo/), ya que cada `build()` devuelve un grafo de objetos nuevo.

## Usos conocidos

- *Growing Object-Oriented Software, Guided by Tests* usa constructores de datos de prueba en todo su ejemplo trabajado y le dedica al patrón su propio capítulo sobre datos de prueba.
- Bibliotecas de Java como Lombok (`@Builder` con `toBuilder`) e Immutables generan clases constructoras que los equipos usan como base para los constructores de prueba.
- En el ecosistema .NET, AutoFixture automatiza la parte de los «valores predeterminados válidos» generando valores anónimos para cualquier tipo, y admite personalizaciones por prueba.
- En JavaScript y TypeScript, bibliotecas de fábricas como Fishery y factory.ts ofrecen el estilo de valores predeterminados más sobrescrituras para los datos de prueba.

## Patrones relacionados

- [Madre de objetos](../madre-de-objetos/): objetos de prueba prefabricados y con nombre; los constructores la reemplazan o la impulsan cuando se multiplican las variaciones.
- [Constructor](../constructor/): el patrón creacional cuya forma toma prestada el constructor de datos de prueba para otro propósito.
- [Interfaz fluida](../interfaz-fluida/): el estilo de API encadenada y legible que usan la mayoría de los constructores de prueba.
- [Objeto inmutable](../objeto-inmutable/): los constructores y productos inmutables evitan que los datos de prueba compartidos se filtren entre pruebas.
- [Prueba en cuatro fases](../prueba-en-cuatro-fases/): los constructores reducen la fase de preparación a lo esencial.
- [Fixture nuevo](../fixture-nuevo/): los constructores abaratan hacer un fixture nuevo e independiente para cada prueba.
- [Aserción personalizada](../aserción-personalizada/): la técnica equivalente para la fase de verificación.
- [Prueba parametrizada](../prueba-parametrizada/): las filas de la tabla a menudo guardan sobrescrituras del constructor en lugar de objetos completos.

## Referencias y lecturas adicionales

- Nat Pryce, «Test Data Builders: an alternative to the Object Mother pattern», *Mistaeks I Hav Made* (blog), 2007. <http://natpryce.com/articles/000714.html>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Ver Creation Method y Obscure Test. <http://xunitpatterns.com/Creation%20Method.html>
- Martin Fowler, «ObjectMother», martinfowler.com, 2006. <https://martinfowler.com/bliki/ObjectMother.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Builder original.
- Vladimir Khorikov, *Unit Testing: Principles, Practices, and Patterns*, Manning, 2020. <https://www.manning.com/books/unit-testing>
- Wikipedia, «Builder pattern». <https://en.wikipedia.org/wiki/Builder_pattern>
- Wikipedia, «Test fixture». <https://en.wikipedia.org/wiki/Test_fixture>
