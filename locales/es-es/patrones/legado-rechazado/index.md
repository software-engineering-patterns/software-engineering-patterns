---
title: Legado rechazado
slug: legado-rechazado
category: code-smells
kind: code-smell
summary: Una subclase hereda métodos o datos que no quiere, y los ignora, los sobrescribe para que no hagan nada o lanza un error, lo que indica una jerarquía que no encaja.
aliases:
  - Herencia rechazada
  - Refused Bequest
tags:
  - inheritance
  - polymorphism
  - refactoring
  - code-quality
related:
  - principio-de-sustitución-de-liskov
  - composición-sobre-herencia
  - bajar-método
  - bajar-campo
  - reemplazar-superclase-con-delegado
  - reemplazar-subclase-con-delegado
  - principio-de-segregación-de-interfaces
  - problema-del-yoyó
---
# Legado rechazado

## Resumen

La [herencia](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) es un legado: una subclase recibe cada método y cada campo de su padre. El legado rechazado es lo que hueles cuando una subclase no quiere parte de lo que recibió. Deja sin usar campos heredados, sobrescribe métodos heredados con cuerpos vacíos o lanza «no admitido» desde ellos. Fowler y Beck señalan en *Refactoring* que la forma leve, una subclase que ignora parte de la implementación heredada, es común y a menudo inofensiva. La forma fuerte es cuando una subclase rechaza la *interfaz* del padre: los llamadores que tienen una referencia al tipo padre ya no pueden confiar en que un método funcione. Eso rompe el [principio de sustitución de Liskov](https://en.wikipedia.org/wiki/Liskov_substitution_principle) y hay que corregirlo.

## Síntomas

- Sobrescrituras que lanzan errores: `throw new Error("Not supported")`, `throw new UnsupportedOperationError()`.
- Sobrescrituras con cuerpos vacíos, o que devuelven un valor de relleno (`return 0`, `return []`) solo para satisfacer al padre.
- Campos heredados que nunca se leen ni se escriben en la subclase, o que su constructor fija con marcadores.
- Llamadores que verifican el tipo concreto antes de llamar a un método: `if (!(method instanceof GiftCard)) method.refund(...)`.
- Una subclase que usa solo uno o dos métodos auxiliares de un padre grande, como si heredara para reutilizar código y no porque sea un tipo del padre.
- Documentación del padre con excepciones: «todos los métodos de pago se pueden reembolsar, excepto las tarjetas de regalo».
- Pruebas del contrato del padre que se tienen que saltar para una subclase.

## Por qué perjudica

Una jerarquía de clases hace una promesa: cualquier cosa que puedas hacer con el padre, la puedes hacer con cualquier hijo. El código que acepta el tipo padre confía en esa promesa sin fijarse en qué subclase recibió. Cuando una subclase rechaza parte del legado, la promesa pasa a ser falsa, y el fallo aparece en tiempo de ejecución en código que no hizo nada mal, a menudo lejos de la subclase.

La reacción habitual es defensiva: los llamadores añaden verificaciones `instanceof`, y ahora tienes [Switches repetidos](../switches-repetidos/) sobre el tipo, que es justo lo que el polimorfismo debía quitar. Cada subclase nueva obliga a revisar cada una de esas verificaciones.

Incluso la forma leve tiene costes. Los campos heredados sin usar confunden a quienes leen («¿un producto digital tiene peso?»), inflan los objetos e invitan al mal uso. Los padres moldeados por la unión de las necesidades de todas las subclases crecen hasta hacerse difíciles de cambiar, y cada cambio al padre corre el riesgo de romper subclases que solo estaban tomando código prestado. Quienes leen rebotan de arriba abajo por la jerarquía para averiguar qué comportamiento aplica, el [Problema del yoyó](../problema-del-yoyó/).

## Causas

- **Herencia para reutilizar código.** Una clase extiende otra para obtener unos cuantos métodos útiles, sin ser un subtipo verdadero. El ejemplo clásico de la biblioteca estándar de Java es `java.util.Stack` extendiendo `Vector`, lo que le da a una pila cada operación de lista, incluida la inserción en medio.
- **Una generalización prematura.** El padre se diseñó alrededor de las dos primeras subclases; la tercera no encaja, pero extender era la forma más rápida de entregar.
- **Taxonomía del mundo real por encima del comportamiento.** «Una tarjeta de regalo es un método de pago» es verdad en una conversación. Si admite cada operación de tu clase `PaymentMethod` es otra pregunta.
- **Clases base obesas.** Un padre con muchas responsabilidades garantiza que algunas subclases no las van a querer todas.

## Ejemplo

Un sistema de checkout modela los métodos de pago con una clase base. Las tarjetas llegaron primero, así que la clase base admite todo lo que admite una tarjeta.

```typescript
export abstract class PaymentMethod {
  constructor(readonly customerId: string) {}

  abstract authorize(amountCents: number): Promise<string>; // returns an authorization ID
  abstract capture(authorizationId: string): Promise<void>;
  abstract refund(authorizationId: string, amountCents: number): Promise<void>;
  abstract saveForFutureUse(): Promise<void>;
}

export class CardPayment extends PaymentMethod {
  constructor(customerId: string, private readonly token: string) { super(customerId); }

  async authorize(amountCents: number) { return gateway.authorize(this.token, amountCents); }
  async capture(id: string) { await gateway.capture(id); }
  async refund(id: string, amountCents: number) { await gateway.refund(id, amountCents); }
  async saveForFutureUse() { await vault.store(this.customerId, this.token); }
}

export class GiftCardPayment extends PaymentMethod {
  constructor(customerId: string, private readonly code: string) { super(customerId); }

  async authorize(amountCents: number) { return giftCards.hold(this.code, amountCents); }
  async capture(id: string) { await giftCards.redeem(id); }
  async refund(): Promise<void> {
    throw new Error("Gift card payments cannot be refunded; issue store credit instead");
  }
  async saveForFutureUse(): Promise<void> {
    // Gift cards are single-use; silently do nothing.
  }
}

// A caller written against the base class.
export async function cancelOrder(payment: PaymentMethod, authorizationId: string, amountCents: number) {
  await payment.refund(authorizationId, amountCents); // throws for gift cards
}

declare const gateway: {
  authorize(token: string, cents: number): Promise<string>;
  capture(id: string): Promise<void>;
  refund(id: string, cents: number): Promise<void>;
};
declare const vault: { store(customerId: string, token: string): Promise<void> };
declare const giftCards: { hold(code: string, cents: number): Promise<string>; redeem(id: string): Promise<void> };
```

`GiftCardPayment` rechaza dos partes de su legado: una de forma ruidosa (`refund` lanza un error) y otra en silencio (`saveForFutureUse` no hace nada, así que una casilla de «recordar este método de pago» parece funcionar y no funciona). `cancelOrder` compila, pasa la revisión y falla en producción con el primer pedido cancelado que se pagó con tarjeta de regalo.

La corrección es hacer que los tipos digan la verdad. El contrato base conserva solo lo que admite cada método de pago. Las capacidades opcionales se convierten en interfaces separadas que una clase implementa solo si de verdad las tiene, en el espíritu del [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/). Los llamadores que necesitan una capacidad la piden en sus tipos de parámetros, o la verifican una vez y toman un camino alternativo explícito.

```typescript
export interface PaymentMethod {
  readonly customerId: string;
  authorize(amountCents: number): Promise<string>;
  capture(authorizationId: string): Promise<void>;
}

export interface Refundable {
  refund(authorizationId: string, amountCents: number): Promise<void>;
}

export interface Storable {
  saveForFutureUse(): Promise<void>;
}

export class CardPayment implements PaymentMethod, Refundable, Storable {
  constructor(readonly customerId: string, private readonly token: string) {}
  async authorize(amountCents: number) { return gateway.authorize(this.token, amountCents); }
  async capture(id: string) { await gateway.capture(id); }
  async refund(id: string, amountCents: number) { await gateway.refund(id, amountCents); }
  async saveForFutureUse() { await vault.store(this.customerId, this.token); }
}

export class GiftCardPayment implements PaymentMethod {
  constructor(readonly customerId: string, private readonly code: string) {}
  async authorize(amountCents: number) { return giftCards.hold(this.code, amountCents); }
  async capture(id: string) { await giftCards.redeem(id); }
}

const isRefundable = (p: PaymentMethod): p is PaymentMethod & Refundable =>
  typeof (p as Partial<Refundable>).refund === "function";

export async function cancelOrder(payment: PaymentMethod, authorizationId: string, amountCents: number) {
  if (isRefundable(payment)) {
    await payment.refund(authorizationId, amountCents);
  } else {
    await storeCredit.issue(payment.customerId, amountCents); // the business rule, made explicit
  }
}

declare const gateway: {
  authorize(token: string, cents: number): Promise<string>;
  capture(id: string): Promise<void>;
  refund(id: string, cents: number): Promise<void>;
};
declare const vault: { store(customerId: string, token: string): Promise<void> };
declare const giftCards: { hold(code: string, cents: number): Promise<string>; redeem(id: string): Promise<void> };
declare const storeCredit: { issue(customerId: string, cents: number): Promise<void> };
```

Todavía hay una verificación de tipo en `cancelOrder`, pero es otro tipo de verificación. Pregunta por una capacidad declarada, el compilador sabe qué puede llamar cada rama, y la regla de «las tarjetas de regalo reciben crédito en tienda» ahora vive en el código en lugar de en un mensaje de error. Del mismo modo, la UI del checkout puede ofrecer «guardar este método de pago» solo para un `Storable`.

La segunda forma común es la herencia para reutilizar. Supón que una bitácora de auditoría de solo añadir se escribió como `class AuditLog extends Array<AuditEntry>` para obtener gratis la iteración y `filter`. También hereda `splice`, `pop` y la asignación por índice, que convierten «de solo añadir» en un deseo. [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/) lo corrige: guarda un array privado, expón `append` y un iterador de solo lectura, y reenvía solo las operaciones que la bitácora debería tener.

## Refactorizaciones que ayudan

- [Bajar método](../bajar-método/) y [Bajar campo](../bajar-campo/): la corrección tradicional para la forma leve. Mueve lo que solo usan algunas subclases a esas subclases, o a un hermano nuevo, para que el padre guarde solo lo común.
- [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/): cuando la subclase heredó para reutilizar y no admite la interfaz del padre, guarda al antiguo padre como un campo y reenvía solo lo que necesitas.
- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/): cuando el comportamiento que varía se modela mejor como una parte intercambiable que como una subclase.
- [Extraer superclase](../extraer-superclase/): introduce un padre común más pequeño (o una interfaz) que cada subclase pueda respetar por completo.
- [Colapsar jerarquía](../colapsar-jerarquía/): cuando una subclase rechaza tanto que apenas difiere de su padre, o apenas pertenece junto a él.

## Cuándo usarlo

Tolerar un legado rechazado es razonable cuando:

- La subclase solo ignora parte de la *implementación* heredada (un auxiliar que nunca llama, un campo protegido que no necesita) y respeta por completo la interfaz pública del padre. Fowler y Beck dicen que a menudo no vale la pena corregir esta forma leve.
- El padre viene de un framework que no puedes cambiar, y el framework exige que lo extiendas dejando la mayoría de los ganchos sin hacer nada (los métodos del ciclo de vida de los componentes de UI, por ejemplo).
- El método rechazado está documentado como opcional en el contrato del padre, y cada llamador ya gestiona por diseño el resultado de «no admitido» (las interfaces de colecciones de Java siguen este enfoque con las operaciones opcionales).
- La jerarquía es interna, pequeña y está a punto de reemplazarse.

## Cuándo no usarlo

Corrige la jerarquía cuando:

- Una sobrescritura lanza un error o no hace nada en silencio para una operación que los llamadores del tipo padre esperan que funcione.
- Los llamadores empezaron a verificar los tipos concretos de las subclases antes de llamar a los métodos heredados.
- Una subclase heredó sobre todo para reutilizar código y expone operaciones del padre que corromperían sus propias invariantes.
- Las pruebas de contrato escritas para el padre se tienen que saltar o tratar como caso especial para una subclase.

## Patrones relacionados

- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): el principio que viola la forma fuerte de este olor.
- [Composición sobre herencia](../composición-sobre-herencia/): la pauta de diseño detrás de la mayoría de las correcciones.
- [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/): interfaces pequeñas y específicas por capacidad significan que nadie tiene que rechazar nada.
- [Clases alternativas con interfaces diferentes](../clases-alternativas-con-interfaces-diferentes/): el problema opuesto, donde clases que deberían compartir una interfaz no la comparten.
- [Problema del yoyó](../problema-del-yoyó/): la dificultad de lectura de las jerarquías profundas, que a menudo empeoran las sobrescrituras parciales.
- [Jerarquías de herencia paralelas](../jerarquías-de-herencia-paralelas/): otra señal de que la herencia carga un diseño al que no se ajusta.
- [Método plantilla](../método-plantilla/): un patrón legítimo donde las subclases pueden dejar vacíos por diseño los métodos gancho opcionales.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck), y capítulo 12, «Dealing with Inheritance». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, catálogo en línea de refactorizaciones, «Replace Superclass with Delegate». <https://refactoring.com/catalog/replaceSuperclassWithDelegate.html>
- Barbara Liskov y Jeannette Wing, «A Behavioral Notion of Subtyping», *ACM Transactions on Programming Languages and Systems*, 16(6), 1994. <https://doi.org/10.1145/197320.197383>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La fuente de «favor object composition over class inheritance» («prefiere la composición de objetos a la herencia de clases»).
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018, «Favor composition over inheritance».
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Los principios de Liskov y de segregación de interfaces.
- Oracle, documentación de la API de Java SE, «Class Stack». <https://docs.oracle.com/javase/8/docs/api/java/util/Stack.html>
- Wikipedia, «Liskov substitution principle». <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
