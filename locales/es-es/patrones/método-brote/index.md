---
title: Método brote
slug: método-brote
category: testing
kind: pattern
summary: Escribe el comportamiento nuevo como un método nuevo y completamente probado y llámalo desde el código heredado sin pruebas, en lugar de mezclar lógica nueva en el método antiguo.
aliases:
  - Clase brote
  - Sprout Method
  - Sprout Class
tags:
  - legacy-code
  - testability
  - refactoring
  - unit-testing
related:
  - método-envolvente
  - costura
  - prueba-de-caracterización
  - extraer-función
  - extraer-clase
  - función-pura
  - desarrollo-guiado-por-pruebas
  - regla-del-boy-scout
---
# Método brote

## Resumen

Cuando debes añadir una función a un método que no tiene pruebas y que no puedes probar fácilmente, escribe el comportamiento nuevo como un método aparte, desarrolla ese método con pruebas e inserta una sola llamada a él desde el código heredado. El código antiguo sigue sin pruebas, pero todo lo que añadiste está cubierto. Cuando ni siquiera la clase anfitriona se puede crear en una prueba, haz brotar una clase nueva completa.

## También conocido como

Clase brote (sprout class) es el mismo movimiento a nivel de clase. Ambos vienen de *Working Effectively with Legacy Code* de Michael Feathers, del capítulo «I Don't Have Much Time and I Have to Change It».

## Intención

Añadir comportamiento nuevo al código heredado de forma que la parte nueva quede limpia, aislada y probada, sin pagar primero el coste de poner bajo prueba todo el método antiguo.

## Problema

Tu servicio de pedidos tiene un método `finalizeOrder` de 250 líneas. Valida el carrito, aplica promociones, reserva existencias, escribe en tres tablas, publica un evento y envía un recibo. Se escribió hace años, no tiene pruebas, y construir un `OrderService` en una prueba requiere una conexión a la base de datos, un cliente del broker de mensajes y un objeto de configuración con cuarenta campos.

Marketing quiere puntos de fidelización: un punto por cada dólar completo gastado en artículos elegibles, sin contar las tarjetas de regalo, puntos dobles para los miembros Gold y un bono de 50 puntos en el primer pedido de un cliente. La edición obvia es añadir veinte líneas en mitad de `finalizeOrder`, justo después de aplicar las promociones, usando las variables locales que ya están en alcance. Esa edición es rápida, y te deja con reglas de negocio nuevas enterradas en un método que nadie puede probar. La siguiente persona que toque la regla no tendrá forma de saber si las tarjetas de regalo se excluyeron a propósito o por accidente.

La alternativa responsable, poner primero bajo prueba todo `finalizeOrder`, podría llevar días. Tienes una tarde.

## Contexto y fuerzas

- **La fecha límite es real.** Romper cada dependencia del método anfitrión antes de cambiarlo suele ser más trabajo que la función.
- **La lógica nueva merece pruebas.** Las reglas de fidelización son nuevas, específicas y probablemente van a cambiar; son justo el código que más necesita pruebas.
- **Las variables locales tientan.** El método antiguo ya tiene en alcance el subtotal, el cliente y las partidas, lo que tienta al código nuevo a meterse en línea.
- **El código antiguo sigue sin pruebas.** Hagas lo que hagas, el punto de llamada en el método heredado sigue desprotegido, así que la edición ahí debe ser diminuta.
- **Las clases y métodos pequeños son más fáciles de mover.** El código escrito por separado hoy es más fácil de reutilizar o reubicar mañana que el código enredado con su anfitrión.

## Solución

Trata la función nueva como una unidad de código aparte que da la casualidad de que se llama desde un lugar antiguo.

1. Identifica en qué parte del método heredado debe ocurrir el comportamiento nuevo.
2. Decide qué necesita el código nuevo como entrada y qué devuelve. Prefiere valores simples pasados como argumentos sobre meterse en los campos del anfitrión.
3. Escribe un método nuevo con esa firma, usando el [desarrollo guiado por pruebas](https://en.wikipedia.org/wiki/Test-driven_development) o al menos pruebas escritas a la par. Si puede ser estático o una [Función pura](../función-pura/), hazlo así.
4. Inserta una llamada al método nuevo en el código heredado, pasándole los valores que necesita y usando su resultado.
5. Deja en paz el resto del método heredado por ahora.

Los participantes son:

- **Método anfitrión**: el método existente y sin pruebas que necesita comportamiento nuevo.
- **Brote**: el método (o la clase) nuevo que contiene toda la lógica nueva, probado por su cuenta.
- **Punto de llamada**: la única línea del anfitrión que invoca al brote.

Usa la **clase brote** cuando la clase anfitriona no se pueda instanciar para nada en un arnés de pruebas, de modo que incluso un método nuevo en ella sería imposible de probar. La lógica nueva va en una clase nueva y pequeña con su propio constructor, y el anfitrión crea o recibe una instancia de ella. Feathers reconoce el coste: una clase brote puede parecer rara, guardando comportamiento que podría decirse que pertenece al anfitrión. Trátala como un paso hacia un mejor diseño y no como el diseño en sí.

## Estructura

```mermaid
flowchart TD
    Host["finalizeOrder() (legacy, untested)"] -->|"one new line"| Sprout["calculateLoyaltyPoints() (new, tested)"]
    Tests["Unit tests"] --> Sprout
    Host --> Old1["validate, promotions, stock, persistence (unchanged)"]
```

El método anfitrión conserva sus pasos antiguos exactamente como estaban. El único cambio dentro de él es una llamada al brote y el uso de su resultado. Las pruebas ejercitan el brote directamente, con las entradas que quieran, y nunca necesitan construir el anfitrión.

## Ejemplo

Esta es la parte relevante del método heredado antes del cambio.

```typescript
// order-service.ts (before, abridged)
export class OrderService {
  constructor(private readonly db: Database, private readonly broker: BrokerClient, private readonly config: AppConfig) {}

  async finalizeOrder(cartId: string): Promise<string> {
    const cart = await this.db.carts.load(cartId);
    const customer = await this.db.customers.load(cart.customerId);
    // ...80 lines of validation and promotions...
    const orderId = await this.db.orders.insert({ cart, customer, totalCents: cart.totalCents });
    // ...60 lines of stock reservation and events...
    return orderId;
  }
}
```

Primero, el brote. Recibe solo datos simples, así que puede ser un método estático sin dependencias.

```typescript
// loyalty.ts
export type Tier = "standard" | "gold";

export interface PricedLine {
  sku: string;
  category: "merchandise" | "gift-card" | "shipping";
  lineTotalCents: number; // after promotions
}

export interface LoyaltyInput {
  lines: readonly PricedLine[];
  tier: Tier;
  isFirstOrder: boolean;
}

export const FIRST_ORDER_BONUS = 50;

export function calculateLoyaltyPoints({ lines, tier, isFirstOrder }: LoyaltyInput): number {
  const eligibleCents = lines
    .filter((line) => line.category === "merchandise")
    .reduce((sum, line) => sum + line.lineTotalCents, 0);
  const basePoints = Math.floor(eligibleCents / 100);
  const multiplier = tier === "gold" ? 2 : 1;
  return basePoints * multiplier + (isFirstOrder ? FIRST_ORDER_BONUS : 0);
}
```

Después, las pruebas, escritas antes de la función o a la par. Ninguna toca una base de datos.

```typescript
// loyalty.test.ts
import { describe, it, expect } from "vitest";
import { calculateLoyaltyPoints, FIRST_ORDER_BONUS, type PricedLine } from "./loyalty.js";

const shoes: PricedLine = { sku: "SHOE-42", category: "merchandise", lineTotalCents: 8_999 };
const giftCard: PricedLine = { sku: "GIFT-50", category: "gift-card", lineTotalCents: 5_000 };
const shipping: PricedLine = { sku: "SHIP-STD", category: "shipping", lineTotalCents: 599 };

describe("calculateLoyaltyPoints", () => {
  it("awards one point per whole dollar of merchandise", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes], tier: "standard", isFirstOrder: false })).toBe(89);
  });

  it("ignores gift cards and shipping", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes, giftCard, shipping], tier: "standard", isFirstOrder: false })).toBe(89);
  });

  it("doubles points for gold members but not the first-order bonus", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes], tier: "gold", isFirstOrder: true })).toBe(178 + FIRST_ORDER_BONUS);
  });

  it("awards only the bonus on a first order of gift cards", () => {
    expect(calculateLoyaltyPoints({ lines: [giftCard], tier: "standard", isFirstOrder: true })).toBe(FIRST_ORDER_BONUS);
  });
});
```

Por último, la edición al método heredado: unas cuantas líneas, todas lo bastante simples para verificarlas leyéndolas.

```typescript
// order-service.ts (after, abridged)
import { calculateLoyaltyPoints } from "./loyalty.js";

export class OrderService {
  constructor(private readonly db: Database, private readonly broker: BrokerClient, private readonly config: AppConfig) {}

  async finalizeOrder(cartId: string): Promise<string> {
    const cart = await this.db.carts.load(cartId);
    const customer = await this.db.customers.load(cart.customerId);
    // ...80 lines of validation and promotions, unchanged...
    const loyaltyPoints = calculateLoyaltyPoints({
      lines: cart.pricedLines,
      tier: customer.tier,
      isFirstOrder: customer.orderCount === 0,
    });
    const orderId = await this.db.orders.insert({ cart, customer, totalCents: cart.totalCents, loyaltyPoints });
    // ...60 lines of stock reservation and events, unchanged...
    return orderId;
  }
}
```

Fíjate en las decisiones. El brote recibe `isFirstOrder` como booleano en lugar del `customer` completo, así que la regla no depende de cómo es el registro del cliente. Es una función a nivel de módulo en lugar de un método privado, porque un método privado en una clase imposible de probar también sería imposible de probar; esta es la idea de la clase brote en su forma más ligera en TypeScript. Lo único que queda sin probar es el cableado: que `finalizeOrder` pase las partidas correctas y guarde el resultado. Mantén aburrido ese cableado, y cúbrelo después con una [Prueba de caracterización](../prueba-de-caracterización/) o una prueba de integración cuando abras el anfitrión.

## Cuándo usarlo

- Necesitas añadir un comportamiento distinto y descriptible (un cálculo, una regla de validación, una transformación) a un método sin pruebas.
- Poner bajo prueba el método o la clase anfitriones llevaría mucho más tiempo que el cambio mismo.
- El comportamiento nuevo se puede expresar con entradas y salidas fáciles de pasar y devolver.
- Quieres que la regla nueva sea reutilizable o fácil de reubicar cuando el código heredado por fin se reestructure.
- La clase anfitriona se puede construir en una prueba pero el método es un laberinto: haz brotar un método. La clase anfitriona no se puede construir: haz brotar una clase.

## Cuándo no usarlo

- El código anfitrión ya tiene pruebas decentes. Entonces cámbialo directamente, refactorizando sobre la marcha.
- El cambio es una modificación del comportamiento existente entretejida en todo el método (cambiar cómo se acumulan las promociones, por ejemplo), no un añadido. Hacer brotar no puede aislar una regla que está repartida en líneas antiguas; recurre a la [Prueba de caracterización](../prueba-de-caracterización/) y a una refactorización cuidadosa.
- El comportamiento nuevo debe ocurrir antes o después de todo un método existente. El [Método envolvente](../método-envolvente/) encaja mejor en ese caso.
- El brote necesitaría una docena de argumentos con estado del anfitrión. Es señal de que estás cortando en el lugar equivocado; busca una pieza más pequeña o una mejor [Costura](../costura/).
- Como razón para no mejorar nunca el anfitrión. Hacer brotar para siempre produce un anillo ordenado de funciones probadas alrededor de un núcleo sin pruebas que no deja de crecer.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica nueva está completamente probada desde el primer día | El método anfitrión sigue sin pruebas y sigue siendo arriesgado |
| Separación clara entre el código antiguo y el código nuevo | El comportamiento queda repartido en varios lugares, lo que puede hacer más difícil seguir el flujo general |
| Una edición muy pequeña y revisable al método heredado | El punto de llamada mismo (qué valores se pasan) queda sin verificar |
| El código nuevo tiende a salir como funciones puras pequeñas, fáciles de reutilizar | Las clases brote pueden parecer decisiones de diseño raras hasta que se refactoriza el anfitrión |
| Te permite cumplir una fecha límite sin añadir a la masa sin pruebas | Es fácil quedarse aquí y nunca pagar la deuda heredada |

La tensión central está entre la seguridad ahora y el diseño después. Hacer brotar te da hoy una respuesta honesta a «¿la regla nueva está bien?», y pospone la pregunta «¿el método antiguo está bien?». Esa postergación está bien, e incluso es sabia, bajo presión de tiempo, siempre que trates cada brote como un punto de apoyo. Cuando vuelvas a tener tiempo, los brotes que creaste son puntos de partida naturales para [Extraer función](../extraer-función/) y [Extraer clase](../extraer-clase/) en el anfitrión.

## Notas de implementación

- **Pasa valores, no el anfitrión.** Si el brote recibe `this` o el objeto anfitrión completo, hereda lo imposible de probar del anfitrión. Pasa los campos específicos que necesita.
- **Devuelve resultados en lugar de mutar.** Un brote que devuelve un valor es más fácil de probar que uno que escribe en una estructura pasada por referencia.
- **Nómbralo según la regla de negocio.** `calculateLoyaltyPoints` dice cuál es la regla; `processStep7` dice de dónde se cortó.
- **Pon el brote donde pertenece, no junto al anfitrión.** Una regla de fidelización pertenece a un módulo de fidelización, aunque hoy solo la llame el servicio de pedidos.
- **Revisa el punto de llamada con especial cuidado.** Es el único cambio desprotegido. Prográmalo en pareja o pide a alguien que lo lea despacio.
- **Hacer brotar y el [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/) encajan.** El brote es código nuevo con entradas claras, el lugar más fácil posible para escribir primero la prueba.

## Usos conocidos

- Feathers presenta el método brote y la clase brote como dos de las cuatro técnicas centrales para cambiar código bajo presión de tiempo, junto al método envolvente y la clase envolvente.
- El kata de refactorización Gilded Rose, que mantiene Emily Bache en muchos lenguajes, se usa comúnmente para practicar esto: el requisito de los «Conjured items» a menudo se hace brotar antes de refactorizar el resto del código.

## Patrones relacionados

- [Método envolvente](../método-envolvente/): la técnica compañera para añadir comportamiento antes o después de un método existente en lugar de en mitad.
- [Costura](../costura/): lo que creas cuando necesitas probar el anfitrión mismo, no solo el código nuevo.
- [Prueba de caracterización](../prueba-de-caracterización/): fija el comportamiento actual del anfitrión cuando después lo refactorizas.
- [Extraer función](../extraer-función/): la refactorización que saca código existente de un método; el método brote saca el código nuevo antes de que llegue a entrar.
- [Extraer clase](../extraer-clase/): donde suele terminar una clase brote una vez que se refactoriza el anfitrión.
- [Función pura](../función-pura/): la forma ideal de un brote.
- [Regla del Boy Scout](../regla-del-boy-scout/): hacer brotar es una forma de dejar el código un poco mejor de como lo encontraste sin una reescritura arriesgada.

## Referencias y lecturas adicionales

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Capítulo 6, «I Don't Have Much Time and I Have to Change It». <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002.
- Emily Bache, Gilded Rose Refactoring Kata. <https://github.com/emilybache/GildedRose-Refactoring-Kata>
- Nicolas Carlo, «The key points of Working Effectively with Legacy Code», Understand Legacy Code. <https://understandlegacycode.com/blog/key-points-of-working-effectively-with-legacy-code/>
- Wikipedia, «Legacy code». <https://en.wikipedia.org/wiki/Legacy_code>
