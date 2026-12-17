---
title: Tráfico de información privilegiada
slug: tráfico-de-información-privilegiada
category: code-smells
kind: code-smell
summary: Dos módulos intercambian detalles privados entre sí a espaldas de sus interfaces públicas, así que ninguno puede cambiar sin romper al otro.
aliases:
  - Intimidad inapropiada
  - Insider Trading
  - Inappropriate Intimacy
tags:
  - coupling
  - encapsulation
  - refactoring
  - code-quality
related:
  - envidia-de-funcionalidad
  - cadenas-de-mensajes
  - intermediario-innecesario
  - ley-de-deméter
  - ocultamiento-de-información
  - bajo-acoplamiento
  - mover-función
  - ocultar-delegado
---
# Tráfico de información privilegiada

## Resumen

El tráfico de información privilegiada es lo que hueles cuando dos módulos saben demasiado de los detalles internos del otro: uno lee y escribe directamente los campos del otro, depende de cómo guarda sus datos, o se coordina con él en silencio mediante un estado que ninguno de los dos posee del todo. Martin Fowler renombró el olor en la segunda edición de *Refactoring* (2018); la primera edición (1999) lo llamaba «Inappropriate Intimacy» (intimidad inapropiada). Algo de intercambio de datos entre módulos es inevitable. El olor trata de cuánto se intercambia y por qué canal: cuando el intercambio ocurre a espaldas de la interfaz pública en lugar de a través de ella, el [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) crece en silencio hasta que ya no puedes cambiar un módulo por sí solo.

## Síntomas

- La clase A lee o asigna directamente los campos de la clase B, y B hace lo mismo con A. La dependencia va en ambas direcciones.
- Un módulo exporta un tipo cuyos campos son todos públicos y mutables «porque el otro módulo los necesita», y el otro módulo de verdad necesita casi todos.
- Un cambio en cómo un módulo guarda algo (un array pasa a ser un mapa, los céntimos pasan a ser un objeto `Money`) rompe código en un segundo módulo al que nunca le debió importar.
- Las invariantes las mantienen dos módulos juntos. Por ejemplo, el módulo de pedidos fija un descuento y el módulo de clientes vuelve a calcular los puntos de fidelización a partir de los mismos números, y los dos tienen que coincidir.
- Las pruebas de un módulo tienen que construir e inspeccionar el estado interno del otro.
- Una subclase sobrescribe o lee miembros protegidos de su padre de formas que el autor del padre nunca planeó, y cada cambio al padre se tiene que verificar contra esa subclase.
- Los grafos de imports muestran un ciclo entre dos paquetes que se supone que están separados (ver [Dependencia circular](../dependencia-circular/)).

## Por qué perjudica

El [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) existe para que un módulo pueda cambiar sus detalles internos sin avisarle a nadie. El tráfico de información privilegiada cancela esa promesa. Cada detalle privado del que depende otro módulo pasa a ser, en efecto, parte de la interfaz pública, excepto que nadie lo escribió, nadie lo prueba como interfaz y nadie sabe que está ahí hasta que un cambio lo rompe.

El coste aparece de tres formas. Primero, **los cambios se esparcen**: renombras un campo en el módulo de pedidos y tienes que corregir el módulo de clientes, el trabajo de fidelización y dos scripts de informes. Esa es una [Cirugía de escopeta](../cirugía-de-escopeta/) causada por detalles internos filtrados. Segundo, **las invariantes no tienen un solo dueño**. Si dos módulos escriben en el descuento de un pedido, ninguno puede garantizar que el descuento sea válido, y los bugs aparecen en el hueco entre ellos. Tercero, **los módulos dejan de ser separables**. No puedes extraer uno a su propio paquete, servicio o equipo sin arrastrar al otro, porque su frontera existe solo en la estructura de carpetas, no en el código.

Las dependencias en dos direcciones son especialmente caras. Una dependencia en una dirección te deja razonar sobre el módulo de abajo por sí solo. Una dependencia en dos direcciones significa que ninguno se puede entender, probar ni desplegar por sí solo.

## Causas

- **Conveniencia.** El otro módulo ya tiene los datos, y un acceso directo a un campo es una línea, mientras que añadir un método significa tocar el código de alguien más.
- **Módulos divididos por la línea equivocada.** El comportamiento que va junto se puso en dos clases, así que cada una necesita los datos de la otra para hacer su trabajo.
- **Datos que se desplazaron.** Un campo empezó en una clase, una segunda clase fue tomando poco a poco toda la lógica que lo usa, y el campo nunca se movió.
- **Herencia usada para reutilizar.** Las subclases se meten en el estado protegido por comodidad. Fowler señala que las subclases siempre saben más de sus padres de lo que a los padres les gustaría.
- **Un concepto que falta.** Dos módulos comparten una responsabilidad (precios, fidelización, reglas de programación de citas) que merece su propio módulo, pero nadie le ha puesto nombre, así que vive mitad en cada uno.

## Ejemplo

Una tienda en línea tiene un módulo `orders` y un módulo `customers`. El código del checkout realiza un pedido, aplica un descuento de nivel gold y actualiza los puntos de fidelización. Fíjate con cuánta libertad se mete en las dos clases.

```typescript
// customers/customer.ts
import type { Order } from "../orders/order";

export class Customer {
  tier: "standard" | "gold" = "standard";
  pointsBalance = 0;
  lifetimeSpendCents = 0;
  orders: Order[] = [];

  constructor(readonly id: string, readonly email: string) {}

  // Reads the order's internal line array to find favorite products.
  favoriteSkus(): string[] {
    const counts = new Map<string, number>();
    for (const order of this.orders) {
      for (const line of order.lines) counts.set(line.sku, (counts.get(line.sku) ?? 0) + line.quantity);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([sku]) => sku);
  }
}

// orders/order.ts
import type { Customer } from "../customers/customer";

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  lines: OrderLine[] = [];
  discountCents = 0;
  status: "open" | "placed" = "open";

  constructor(readonly id: string, readonly customer: Customer) {}
}

// checkout/place-order.ts
export function placeOrder(order: Order): void {
  const subtotal = order.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  if (order.customer.tier === "gold") order.discountCents = Math.round(subtotal * 0.05);

  const paid = subtotal - order.discountCents;
  order.customer.pointsBalance += Math.floor(paid / 100);
  order.customer.lifetimeSpendCents += paid;
  if (order.customer.lifetimeSpendCents >= 500_000) order.customer.tier = "gold";

  order.customer.orders.push(order);
  order.status = "placed";
}
```

Nada aquí está mal en una sola ejecución. El problema es estructural. `Customer` importa `Order` y recorre sus líneas; `Order` importa `Customer`; `placeOrder` escribe cuatro campos en dos clases y es dueño de la regla que convierte el gasto en estatus gold. Si el equipo de fidelización cambia los puntos para que se acumulen por unidad de moneda en lugar de por cada cien céntimos, o si el equipo de pedidos cambia `lines` a un mapa con clave por SKU, el cambio se propaga a módulos que son de otras personas.

La versión refactorizada le da a cada módulo una pequeña interfaz pública y deja que cada uno sea dueño de sus invariantes. El pedido calcula sus propios totales y aplica los descuentos mediante un método. El cliente es dueño de las reglas de fidelización y expone una sola operación, `recordPurchase`. El historial de compras que necesitaba `Customer` se pasa como un valor acotado, no como un `Order` vivo.

```typescript
// customers/customer.ts
export interface PurchaseSummary { orderId: string; paidCents: number; skus: ReadonlyMap<string, number> }

export class Customer {
  #tier: "standard" | "gold" = "standard";
  #pointsBalance = 0;
  #lifetimeSpendCents = 0;
  readonly #purchases: PurchaseSummary[] = [];

  constructor(readonly id: string, readonly email: string) {}

  get isGold(): boolean { return this.#tier === "gold"; }
  get pointsBalance(): number { return this.#pointsBalance; }

  recordPurchase(purchase: PurchaseSummary): void {
    this.#purchases.push(purchase);
    this.#pointsBalance += Math.floor(purchase.paidCents / 100);
    this.#lifetimeSpendCents += purchase.paidCents;
    if (this.#lifetimeSpendCents >= 500_000) this.#tier = "gold";
  }

  favoriteSkus(limit = 5): string[] {
    const counts = new Map<string, number>();
    for (const p of this.#purchases) {
      for (const [sku, qty] of p.skus) counts.set(sku, (counts.get(sku) ?? 0) + qty);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([sku]) => sku);
  }
}

// orders/order.ts
import type { PurchaseSummary } from "../customers/customer";

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  readonly #lines: OrderLine[] = [];
  #discountRate = 0;
  #status: "open" | "placed" = "open";

  constructor(readonly id: string) {}

  addLine(line: OrderLine): void {
    if (this.#status !== "open") throw new Error(`Order ${this.id} is already placed`);
    this.#lines.push(line);
  }

  get subtotalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  get totalCents(): number {
    return this.subtotalCents - Math.round(this.subtotalCents * this.#discountRate);
  }

  place(discountRate: number): PurchaseSummary {
    this.#discountRate = discountRate;
    this.#status = "placed";
    const skus = new Map<string, number>();
    for (const l of this.#lines) skus.set(l.sku, (skus.get(l.sku) ?? 0) + l.quantity);
    return { orderId: this.id, paidCents: this.totalCents, skus };
  }
}

// checkout/place-order.ts
import { Customer, type PurchaseSummary } from "../customers/customer";
import { Order } from "../orders/order";

export function placeOrder(order: Order, customer: Customer): PurchaseSummary {
  const summary = order.place(customer.isGold ? 0.05 : 0);
  customer.recordPurchase(summary);
  return summary;
}

const customer = new Customer("c-42", "ada@example.com");
const order = new Order("o-1001");
order.addLine({ sku: "TEA-EARLGREY", quantity: 3, unitPriceCents: 899 });
const result = placeOrder(order, customer);
console.log(result.paidCents, customer.pointsBalance, customer.favoriteSkus());
```

La dependencia ahora va en una sola dirección: `orders` importa un tipo de `customers`, y `customers` no sabe nada de `Order`. Cada clase protege sus propios campos con miembros privados de clase, y lo único que cruza la frontera es un valor explícito (`PurchaseSummary`) y una consulta (`isGold`). Si quieres romper incluso esa dependencia de tipo, mueve `PurchaseSummary` a un pequeño módulo compartido del que dependan ambos, que es el remedio del «tercer módulo» de Fowler.

## Refactorizaciones que ayudan

- [Mover función](../mover-función/) y [Mover campo](../mover-campo/): pon el comportamiento y los datos del mismo lado de la frontera. Este es el primer movimiento, y a menudo el único necesario.
- [Ocultar delegado](../ocultar-delegado/): cuando un módulo tiene que pasar a través de otro, dale un método al módulo de en medio para que los llamadores dejen de depender de sus detalles internos.
- [Extraer clase](../extraer-clase/): cuando dos módulos comparten una responsabilidad, sácala a un tercer módulo con su propia interfaz clara.
- [Encapsular registro](../encapsular-registro/) y [Encapsular colección](../encapsular-colección/): deja de exponer campos y arrays mutables que otros pueden reescribir.
- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/) y [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/): cuando la intimidad es entre una clase padre y una hija, cambia la herencia por composición para que la relación pase por una interfaz pública.
- [Cambiar valor a referencia](../cambiar-valor-a-referencia/) o su inversa, [Cambiar referencia a valor](../cambiar-referencia-a-valor/): pasa una instantánea en lugar de un objeto vivo cuando el receptor solo necesita leer.

## Cuándo usarlo

Tolerar un acoplamiento estrecho es razonable en unos cuantos casos acotados:

- Las dos clases son en realidad un solo concepto dividido por legibilidad, viven en el mismo archivo o paquete y cambian juntas de todos modos (por ejemplo, un analizador y su tipo de token).
- Una clase es un auxiliar privado o un builder de otra, declarado en el mismo módulo y nunca exportado.
- Código de pruebas que inspecciona de forma deliberada los detalles internos del código bajo prueba, siempre que el código de producción no lo haga.
- Bucles internos críticos para el rendimiento donde una llamada a método o una copia extra es demasiado cara de forma medible y el código está bien aislado.
- Un spike o un script de migración de vida corta que se va a borrar.

## Cuándo no usarlo

Corrige el olor cuando:

- Los dos módulos son de personas o equipos distintos, o se espera dividirlos en paquetes o servicios separados.
- Las invariantes (totales, saldos, estados) se escriben desde más de un módulo.
- La dependencia entre los módulos es circular.
- Los cambios en un módulo rompen con regularidad las pruebas del otro.
- Una subclase depende de un estado protegido que el autor de su padre considera un detalle de implementación.

## Patrones relacionados

- [Envidia de funcionalidad](../envidia-de-funcionalidad/): una sola función más interesada en otra clase que en la suya. El tráfico de información privilegiada es la versión a nivel de módulo, a menudo en dos direcciones, del mismo desequilibrio.
- [Cadenas de mensajes](../cadenas-de-mensajes/): cadenas largas de navegación a través de la estructura de otros objetos, una forma común en que se filtra el conocimiento privilegiado.
- [Intermediario innecesario](../intermediario-innecesario/): el riesgo opuesto cuando abusas de Ocultar delegado; una clase que solo reenvía llamadas.
- [Clase de datos](../clase-de-datos/): los contenedores de datos pasivos invitan a otros módulos a manipular sus campos, que es como empieza buena parte del tráfico de información privilegiada.
- [Ley de Deméter](../ley-de-deméter/): la pauta de hablar solo con tus colaboradores inmediatos.
- [Ocultamiento de información](../ocultamiento-de-información/): el principio que viola este olor.
- [Bajo acoplamiento](../bajo-acoplamiento/): el objetivo de diseño que restauran las refactorizaciones.
- [Dependencia circular](../dependencia-circular/): el síntoma a nivel de paquete que a menudo acompaña la intimidad en dos direcciones.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición, Addison-Wesley, 1999, donde el olor aparece como «Inappropriate Intimacy».
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- David L. Parnas, «On the Criteria to Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- Karl J. Lieberherr e Ian M. Holland, «Assuring Good Style for Object-Oriented Programs», *IEEE Software*, 6(5), 1989. El artículo que presentó la Ley de Deméter.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
- Wikipedia, «Coupling (computer programming)». <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
