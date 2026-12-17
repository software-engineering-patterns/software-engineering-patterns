---
title: Extraer clase
slug: extraer-clase
category: refactorings
kind: refactoring
summary: Divide una clase que hace el trabajo de dos moviendo un grupo coherente de campos y métodos a una clase nueva, y haz que la original guarde una referencia a ella.
aliases:
  - Extract Class
tags:
  - refactoring
  - classes
  - cohesion
  - decomposition
related:
  - integrar-clase
  - clase-grande
  - cambio-divergente
  - grupos-de-datos
  - mover-campo
  - mover-función
  - principio-de-responsabilidad-única
  - reemplazar-primitivo-con-objeto
---
# Extraer clase

## Resumen

Extraer clase toma una clase que creció hasta cargar dos o más responsabilidades, elige un grupo coherente de campos y los métodos que trabajan sobre ellos, y mueve ese grupo a una clase nueva. La clase original conserva una referencia a la nueva y delega en ella donde los llamadores todavía necesitan la interfaz antigua. Es la contraparte a nivel de clase de [Extraer función](../extraer-función/): una forma de darle a un concepto escondido un nombre y una frontera. Su inversa es [Integrar clase](../integrar-clase/).

## Motivación

Las clases rara vez empiezan demasiado grandes. Alguien escribe una clase `Subscription` con un plan, un estado y una fecha de renovación. Un mes después, el equipo de facturación añade la marca de la tarjeta del cliente y sus últimos cuatro dígitos para que el correo de renovación pueda decir «vamos a cobrar a tu Visa acabada en 4242». Después las fechas de caducidad, para que el sistema pueda avisar de las tarjetas a punto de caducar. Después un método para dar formato a la etiqueta de la tarjeta, un método para verificar si ha caducado, un campo para el token del proveedor de pagos. Cada adición fue razonable por sí sola. Juntas convirtieron `Subscription` en dos clases que comparten un nombre.

La guía de Fowler en *Refactoring* es que una clase debería ser una abstracción nítida que gestiona unas cuantas responsabilidades claras. Cuando ves un subconjunto de los datos y un subconjunto de los métodos que parecen ir juntos, y que cambian juntos, hay una clase intentando salir. Señales concretas:

- **Un grupo de campos comparte un prefijo o un sufijo**: `cardBrand`, `cardLast4`, `cardExpMonth`, `cardExpYear`. El prefijo es el nombre de la clase que falta.
- **Un grupo de métodos usa solo algunos campos.** Si pudieras trazar una línea a través de la clase donde los métodos de cada lado tocan solo los campos de su lado, la clase tiene baja [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)).
- **Cambios distintos tocan partes distintas.** Los cambios de precios editan una mitad de la clase y los cambios de métodos de pago editan la otra mitad. Ese es el [Cambio divergente](../cambio-divergente/).
- **Los mismos campos aparecen juntos también en otros lugares**, como parámetros de funciones u otras clases. Ese es el olor [Grupos de datos](../grupos-de-datos/), y el grupo quiere ser una clase.
- **Presión de subtipos sobre parte de la clase.** Si te tienta crear subclases porque solo algunas características varían (tarjetas contra transferencias bancarias), la parte que varía probablemente quiere primero su propia clase.

Una prueba útil, adaptada de Fowler: pregúntate qué pasaría si quitaras uno de estos campos o métodos. Si un grupo de otros campos perdería sentido con él, ese grupo es candidato a la extracción.

La ganancia es el [Principio de responsabilidad única](../principio-de-responsabilidad-única/) aplicado a código real en lugar de a una pizarra. Cada clase se hace más pequeña y más fácil de probar, la clase nueva se puede reutilizar (los clientes también tienen tarjetas, no solo las suscripciones), y los cambios en un área dejan de propagarse a pruebas sin relación. Extraer clase también es la cura principal para una [Clase grande](../clase-grande/) y el primer paso para salir de un [Objeto dios](../objeto-dios/).

## Mecánica

1. **Decide cómo dividir las responsabilidades.** Anota qué campos y métodos pertenecen al concepto nuevo. Si la división no es clara, a menudo es mejor empezar por los datos y dejar que los métodos los sigan.
2. **Crea la clase nueva** y ponle el nombre de la responsabilidad que asume. Si el nombre de la clase antigua ya no encaja con lo que queda, renómbrala también (o planifica hacerlo).
3. **Crea un enlace de la clase antigua a la nueva.** Normalmente la clase antigua construye una instancia y es su dueña, en un campo. Evita un enlace de vuelta de la nueva a la antigua a menos que de verdad lo necesites; las referencias en una sola dirección son más simples.
4. **Usa [Mover campo](../mover-campo/) con cada campo que quieras mover.** Prueba después de cada uno. Por ahora conserva los accesores antiguos en la clase original como métodos que delegan, para que los llamadores todavía no cambien.
5. **Usa [Mover función](../mover-función/) para mover los métodos a la clase nueva.** Empieza con los métodos de más bajo nivel (los que otros llaman en lugar de los que llaman a otros), para que cada movimiento tenga menos dependencias que reconectar. Prueba después de cada movimiento.
6. **Revisa las interfaces de las dos clases.** Quita los métodos que delegan y que ningún llamador necesita, renombra los métodos cuyos nombres solo tenían sentido en el contexto antiguo, y decide si la clase nueva se debería exponer a los clientes.
7. **Decide si expones el objeto nuevo.** Si lo expones, decide si es una referencia o un valor inmutable. Si puede ser un valor, [Cambiar referencia a valor](../cambiar-referencia-a-valor/) hace seguro compartirlo.

## Ejemplo

Esta es una clase de suscripción de un producto de software como servicio. Ha ido acumulando datos de la tarjeta de pago con el tiempo.

```typescript
type Plan = "starter" | "team" | "business";

const MONTHLY_PRICE_CENTS: Record<Plan, number> = {
  starter: 900,
  team: 2_900,
  business: 9_900,
};

export class Subscription {
  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    public cardBrand: string,
    public cardLast4: string,
    public cardExpMonth: number,
    public cardExpYear: number,
    public cardProviderToken: string,
  ) {}

  monthlyChargeCents(): number {
    return MONTHLY_PRICE_CENTS[this.plan] * this.seats;
  }

  cardLabel(): string {
    return `${this.cardBrand} ending ${this.cardLast4}`;
  }

  cardExpiresBefore(date: Date): boolean {
    // Cards are valid through the last day of the expiry month.
    const firstInvalidDay = new Date(this.cardExpYear, this.cardExpMonth, 1);
    return firstInvalidDay <= date;
  }

  renewalNotice(): string {
    const warning = this.cardExpiresBefore(this.renewsOn)
      ? " Your card expires before then, please update it."
      : "";
    return (
      `Your ${this.plan} plan renews on ${this.renewsOn.toDateString()}. ` +
      `We will charge ${this.cardLabel()} ${(this.monthlyChargeCents() / 100).toFixed(2)}.` +
      warning
    );
  }
}
```

Los cinco campos `card*` comparten un prefijo, y `cardLabel` y `cardExpiresBefore` usan solo esos. La página de configuración de la cuenta, que trata con clientes y no con suscripciones, duplicó la lógica de la etiqueta. Es evidencia suficiente.

**Pasos 2 y 3: crea la clase y enlázala.** Constrúyela en el constructor antiguo para que los llamadores no resulten afectados.

```typescript
export class PaymentCard {
  constructor(
    readonly brand: string,
    readonly last4: string,
    readonly expMonth: number,
    readonly expYear: number,
    readonly providerToken: string,
  ) {
    if (!/^d{4}$/.test(last4)) throw new RangeError("last4 must be four digits");
    if (expMonth < 1 || expMonth > 12) throw new RangeError("expMonth must be 1-12");
  }
}
```

**Paso 4: mueve los campos, uno a la vez, conservando los accesores que delegan.** Después de los cinco movimientos, la suscripción queda así por dentro, mientras que su superficie pública es la misma.

```typescript
export class Subscription {
  #card: PaymentCard;

  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    cardBrand: string,
    cardLast4: string,
    cardExpMonth: number,
    cardExpYear: number,
    cardProviderToken: string,
  ) {
    this.#card = new PaymentCard(cardBrand, cardLast4, cardExpMonth, cardExpYear, cardProviderToken);
  }

  get cardBrand(): string {
    return this.#card.brand;
  }
  get cardLast4(): string {
    return this.#card.last4;
  }
  // ...and so on for the other three fields
}
```

**Paso 5: mueve los métodos.** `cardLabel` y `cardExpiresBefore` se mueven a `PaymentCard`, y pierden su prefijo `card` porque ahora el nombre de la clase lo proporciona.

```typescript
export class PaymentCard {
  // ...constructor as above

  label(): string {
    return `${this.brand} ending ${this.last4}`;
  }

  expiresBefore(date: Date): boolean {
    const firstInvalidDay = new Date(this.expYear, this.expMonth, 1);
    return firstInvalidDay <= date;
  }
}
```

**Pasos 6 y 7: limpia las interfaces.** Los llamadores que solo leen campos de la tarjeta a través de la suscripción se cambian a `subscription.card`, y se borran los getters que delegan. La tarjeta es inmutable, así que exponerla es seguro, y reemplazar una tarjeta es una sola asignación en lugar de cinco.

```typescript
export class Subscription {
  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    public card: PaymentCard,
  ) {}

  monthlyChargeCents(): number {
    return MONTHLY_PRICE_CENTS[this.plan] * this.seats;
  }

  renewalNotice(): string {
    const warning = this.card.expiresBefore(this.renewsOn)
      ? " Your card expires before then, please update it."
      : "";
    return (
      `Your ${this.plan} plan renews on ${this.renewsOn.toDateString()}. ` +
      `We will charge ${this.card.label()} ${(this.monthlyChargeCents() / 100).toFixed(2)}.` +
      warning
    );
  }
}

// usage
const card = new PaymentCard("Visa", "4242", 6, 2026, "tok_9f8e7d");
const sub = new Subscription("acct_311", "team", 5, new Date(2026, 6, 1), card);
console.log(sub.renewalNotice());
// Your team plan renews on Wed Jul 01 2026. We will charge Visa ending 4242 145.00. Your card expires before then, please update it.

// The account settings page now reuses the same class.
console.log(card.label(), card.expiresBefore(new Date(2026, 5, 15)));
// Visa ending 4242 false

sub.card = new PaymentCard("Mastercard", "4444", 11, 2029, "tok_1a2b3c");
```

La firma final del constructor cambió, lo que es un cambio incompatible para cualquiera que construya suscripciones. En un código con muchas llamadas, conserva por un tiempo la forma antigua del constructor (o añade una fábrica estática) y migra los llamadores con [Cambiar declaración de función](../cambiar-declaración-de-función/). La refactorización aun así vale la pena: la regla de caducidad ahora tiene sus propias pruebas unitarias que no necesitan un plan, un número de asientos ni una fecha de renovación, y la siguiente funcionalidad, admitir el adeudo bancario como método de pago alternativo, tiene una costura obvia donde puede ir una interfaz `PaymentMethod`.

## Cuándo usarlo

- **Cuando un subconjunto de campos y métodos forma su propio concepto**, a menudo visible como un prefijo de nombre compartido o un grupo de campos que siempre se fijan juntos.
- **Cuando una clase cambia por razones sin relación.** Si dos equipos o dos tipos de solicitudes de funcionalidades siguen editando la misma clase en lugares distintos, divídela siguiendo esa línea.
- **Cuando quieres reutilizar parte de una clase en otro sitio.** Extraer la parte deja que otras clases la tengan sin heredar ni copiar el resto.
- **Cuando probar un comportamiento requiere construir mucho estado sin relación.** Una clase más pequeña solo necesita sus propios datos en una prueba.
- **Cuando solo varía parte de una clase.** Extraer la parte que varía te deja reemplazarla con implementaciones distintas (un paso hacia la [Estrategia](../estrategia/) o hacia [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/)) sin crear subclases de todo.

## Cuándo no usarlo

- **Cuando la «responsabilidad» es un campo sin comportamiento.** Un envoltorio con una sola propiedad y sin reglas todavía no es una clase; deja el campo donde está, o usa [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/) si el valor tiene reglas propias.
- **Cuando la división cortaría a través de un grupo muy unido.** Si los métodos que quieres mover leen constantemente campos que quieres conservar, y viceversa, las dos mitades en realidad son un solo concepto. Extraer crea dos clases que conversan entre sí todo el tiempo ([Envidia de funcionalidad](../envidia-de-funcionalidad/) en las dos direcciones).
- **Cuando la clase es un contenedor de datos en una frontera.** Un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) que refleja un payload JSON o una fila de base de datos tiene la forma de su formato. Modela el concepto en tu código de dominio en lugar de reestructurar el tipo de transporte.
- **Cuando necesitarías de inmediato una referencia de vuelta.** Si la clase nueva solo puede hacer su trabajo llamando de vuelta a la antigua para la mayoría de sus datos, encontraste un generador de [Cadenas de mensajes](../cadenas-de-mensajes/), no una frontera limpia. Reconsidera la división.
- **Cuando la frontera es especulativa.** Dividir una clase de 120 líneas en cuatro clases de 30 líneas por si algún día se reutiliza una parte añade navegación sin beneficio. Espera a que la presión sea real; ver [Generalidad especulativa](../generalidad-especulativa/).

## Refactorización inversa

[Integrar clase](../integrar-clase/) es la inversa exacta: integra una clase que ya no se gana su lugar de vuelta en la clase que la usa. Las dos se usan a menudo en secuencia. Cuando las responsabilidades están mal divididas entre dos clases, integra una en la otra para obtener una sola clase combinada, y después vuelve a extraer siguiendo una línea mejor.

## Patrones relacionados

- [Integrar clase](../integrar-clase/): la inversa, que fusiona una clase que hace demasiado poco de vuelta en su usuario.
- [Clase grande](../clase-grande/): el olor de código que Extraer clase trata más directamente.
- [Cambio divergente](../cambio-divergente/): el olor de una clase que cambia por varias razones sin relación, que se cura separando esas razones.
- [Grupos de datos](../grupos-de-datos/): grupos de campos que viajan juntos y quieren ser una clase.
- [Mover campo](../mover-campo/) y [Mover función](../mover-función/): las refactorizaciones más pequeñas que llevan a cabo la extracción.
- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): el principio de diseño detrás de la división.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): el caso especial donde la clase extraída envuelve un solo valor.
- [Ocultar delegado](../ocultar-delegado/): qué hacer si los clientes empiezan a pasar a través de la clase original hacia la nueva más de lo que quieres.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 7, «Encapsulation», presenta Extract Class. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Extract Class», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/extractClass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, en el capítulo «Moving Features Between Objects».
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. El capítulo sobre el principio de responsabilidad única explica cómo dividir clases por razón de cambio.
- Craig Larman, *Applying UML and Patterns*, 3.ª edición, Prentice Hall, 2004. Los patrones GRASP High Cohesion e Information Expert dan vocabulario para decidir dónde va la división.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Varias refactorizaciones hacia Strategy y State empiezan con una clase extraída.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. El capítulo 20, «This Class Is Too Big and I Don't Want It to Get Any Bigger», cubre cómo encontrar responsabilidades en las clases grandes.
- Wikipedia, «Cohesion (computer science)». <https://en.wikipedia.org/wiki/Cohesion_(computer_science)>
- Wikipedia, «Single-responsibility principle». <https://en.wikipedia.org/wiki/Single-responsibility_principle>
