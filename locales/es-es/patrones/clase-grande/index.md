---
title: Clase grande
slug: clase-grande
category: code-smells
kind: code-smell
summary: Una clase que intenta hacer demasiado, lo que se nota en demasiados campos, demasiados métodos o demasiado código, así que es difícil de entender, probar y cambiar con seguridad.
aliases:
  - Clase inflada
  - Large Class
  - Bloated Class
  - Blob
tags:
  - cohesion
  - maintainability
  - refactoring
  - code-quality
related:
  - objeto-dios
  - cambio-divergente
  - función-larga
  - grupos-de-datos
  - extraer-clase
  - extraer-superclase
  - principio-de-responsabilidad-única
  - alta-cohesión
---
# Clase grande

## Resumen

Una clase grande es una clase que asumió más de un trabajo. Normalmente lo notas por el tamaño: docenas de campos, una lista larga de métodos, un archivo por el que te desplazas durante minutos. El tamaño es el síntoma, no la enfermedad. La enfermedad es una baja [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)): grupos de campos y métodos que tienen poco que ver entre sí comparten una clase porque era el lugar cómodo para ponerlos. En *Refactoring*, Martin Fowler y Kent Beck observan que una clase con demasiados campos es un hogar natural para el [Código duplicado](../código-duplicado/), y que la cura casi siempre es encontrar las clases más pequeñas que se esconden dentro y sacarlas.

## Síntomas

- Muchos campos de instancia, sobre todo grupos de campos que comparten un prefijo o un sufijo (`billingStreet`, `billingCity`, `billingPostcode`; `retryCount`, `retryAt`, `retryReason`).
- Campos que solo usan unos cuantos métodos, y métodos que solo usan unos cuantos campos. Si dibujaras un grafo de qué métodos tocan qué campos, se dividiría en grupos.
- Constructores con listas de parámetros largas y código de preparación que la mayoría de los llamadores no necesita.
- El nombre de la clase es vago o lleva un sufijo como `Manager`, `Service`, `Helper` o `Processor` porque ningún nombre más específico abarca todo lo que hace.
- Distintos llamadores usan subconjuntos disjuntos de los métodos públicos.
- Muchas razones sin relación para cambiar: la clase aparece en commits sobre facturación, correos y informes por igual (eso es el [Cambio divergente](../cambio-divergente/)).
- Las pruebas necesitan fixtures grandes, y una prueba de una funcionalidad falla por un cambio en una funcionalidad sin relación dentro de la misma clase.
- El archivo crece en casi cada pull request, y los conflictos de merge en él son rutina.

## Por qué perjudica

Una clase es una unidad de comprensión. Cuando la abres, esperas poder tener su propósito en la cabeza. Una clase con cinco responsabilidades te obliga a cargar las cinco para cambiar cualquiera de ellas, porque no puedes saber fácilmente de qué campos depende de verdad el método que estás editando.

Las clases grandes también **esconden conceptos**. Un grupo de campos llamados `cardLast4`, `cardBrand`, `cardExpiryMonth` y `cardExpiryYear` es un método de pago que nunca recibió su propio nombre. Sin nombre, no tiene pruebas propias, ni invariantes (¿se permite una tarjeta vencida?), ni un lugar para la lógica que le corresponde, así que esa lógica queda repartida entre los métodos de la clase grande y a menudo duplicada.

**Concentran el cambio y el riesgo.** Cada funcionalidad toca el mismo archivo, lo que ralentiza las revisiones, hace, más frecuentes los conflictos de merge y más probables las regresiones, porque un cambio dirigido a una responsabilidad puede alterar otra a través del estado compartido.

Y **se resisten a la reutilización y a las pruebas**. No puedes reutilizar la lógica de recobro en otro sitio sin arrastrar el código de facturación, de notificaciones y de persistencia que tiene al lado. Para probar un comportamiento tienes que construir el objeto entero.

## Causas

- **Acumulación.** Cada funcionalidad añade «solo un campo más» a la clase que ya está abierta en el editor. Ningún cambio aislado parece malo.
- **Un nombre que invita a todo.** `OrderManager` puede aceptar cualquier código relacionado con pedidos, así que lo acepta.
- **Miedo a crear clases.** Algunos equipos tratan las clases nuevas como sobrecarga, o un framework hace incómodo conectarlas.
- **Pensamiento procedimental en un lenguaje de objetos.** Los datos y las funciones sobre ellos se juntan en una clase de servicio por funcionalidad en lugar de modelarse como varios objetos que colaboran.
- **Falta de vocabulario del dominio.** Nadie les ha puesto nombre a los conceptos (calendario de facturación, política de reintentos, método de pago), así que no hay nada hacia donde extraer.

## Ejemplo

Una plataforma de suscripciones tiene una clase `Subscription`. Empezó pequeña. Ahora gestiona el plan, el ciclo de facturación, la tarjeta guardada, los reintentos de pagos fallidos (recobro) y los correos a clientes.

```typescript
type Plan = "basic" | "pro" | "team";

export class Subscription {
  plan: Plan;
  seats: number;
  // billing cycle
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  billingInterval: "month" | "year";
  // stored card
  cardBrand: string;
  cardLast4: string;
  cardExpiryMonth: number;
  cardExpiryYear: number;
  // dunning
  failedAttempts = 0;
  nextRetryAt: Date | null = null;
  // notifications
  customerEmail: string;
  lastReminderSentAt: Date | null = null;

  constructor(init: {
    plan: Plan; seats: number; start: Date; interval: "month" | "year"; email: string;
    card: { brand: string; last4: string; expMonth: number; expYear: number };
  }) {
    this.plan = init.plan;
    this.seats = init.seats;
    this.billingInterval = init.interval;
    this.currentPeriodStart = init.start;
    this.currentPeriodEnd = Subscription.addInterval(init.start, init.interval);
    this.customerEmail = init.email;
    this.cardBrand = init.card.brand;
    this.cardLast4 = init.card.last4;
    this.cardExpiryMonth = init.card.expMonth;
    this.cardExpiryYear = init.card.expYear;
  }

  priceCents(): number {
    const perSeat = { basic: 900, pro: 2900, team: 4900 }[this.plan];
    const monthly = perSeat * this.seats;
    return this.billingInterval === "year" ? monthly * 10 : monthly;
  }

  advancePeriod(): void {
    this.currentPeriodStart = this.currentPeriodEnd;
    this.currentPeriodEnd = Subscription.addInterval(this.currentPeriodStart, this.billingInterval);
  }

  cardExpiresBefore(date: Date): boolean {
    const expiry = new Date(Date.UTC(this.cardExpiryYear, this.cardExpiryMonth, 1));
    return expiry <= date;
  }

  recordFailedPayment(now: Date): void {
    this.failedAttempts++;
    const delayDays = [1, 3, 7][this.failedAttempts - 1];
    this.nextRetryAt = delayDays ? new Date(now.getTime() + delayDays * 86_400_000) : null;
  }

  shouldCancelForNonPayment(): boolean {
    return this.failedAttempts >= 3 && this.nextRetryAt === null;
  }

  renewalReminderText(): string {
    return `Your ${this.plan} plan renews on ${this.currentPeriodEnd.toDateString()} ` +
      `for $${(this.priceCents() / 100).toFixed(2)}, charged to ${this.cardBrand} ending ${this.cardLast4}.`;
  }

  private static addInterval(from: Date, interval: "month" | "year"): Date {
    const d = new Date(from);
    if (interval === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }
}
```

Son apenas unas 80 líneas, pero los grupos ya se ven. `advancePeriod` y `addInterval` tocan solo los campos del periodo. `cardExpiresBefore` toca solo los campos de la tarjeta. `recordFailedPayment` y `shouldCancelForNonPayment` tocan solo los campos de recobro. En un código real, cada grupo desarrolla sus propios casos límite (prorrateo, actualizaciones de tarjeta, periodos de gracia), y la clase duplica su tamaño cada pocos meses.

Aplicar [Extraer clase](../extraer-clase/) una vez por grupo le da a cada concepto un nombre y un hogar:

```typescript
type Plan = "basic" | "pro" | "team";
type Interval = "month" | "year";

export class BillingPeriod {
  constructor(readonly start: Date, readonly interval: Interval) {}

  get end(): Date {
    const d = new Date(this.start);
    if (this.interval === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }

  next(): BillingPeriod {
    return new BillingPeriod(this.end, this.interval);
  }
}

export class PaymentCard {
  constructor(
    readonly brand: string,
    readonly last4: string,
    private readonly expMonth: number,
    private readonly expYear: number,
  ) {}

  expiresBefore(date: Date): boolean {
    return new Date(Date.UTC(this.expYear, this.expMonth, 1)) <= date;
  }

  describe(): string {
    return `${this.brand} ending ${this.last4}`;
  }
}

export class DunningSchedule {
  private static readonly retryDelaysDays = [1, 3, 7];
  #failedAttempts = 0;
  #nextRetryAt: Date | null = null;

  recordFailure(now: Date): void {
    this.#failedAttempts++;
    const delay = DunningSchedule.retryDelaysDays[this.#failedAttempts - 1];
    this.#nextRetryAt = delay ? new Date(now.getTime() + delay * 86_400_000) : null;
  }

  get nextRetryAt(): Date | null { return this.#nextRetryAt; }
  get exhausted(): boolean { return this.#failedAttempts >= DunningSchedule.retryDelaysDays.length && this.#nextRetryAt === null; }
}

export class Subscription {
  readonly dunning = new DunningSchedule();

  constructor(
    readonly plan: Plan,
    readonly seats: number,
    public period: BillingPeriod,
    public card: PaymentCard,
    readonly customerEmail: string,
  ) {}

  priceCents(): number {
    const perSeat = { basic: 900, pro: 2900, team: 4900 }[this.plan];
    return perSeat * this.seats * (this.period.interval === "year" ? 10 : 1);
  }

  renew(): void {
    this.period = this.period.next();
  }
}

export function renewalReminderText(sub: Subscription): string {
  return `Your ${sub.plan} plan renews on ${sub.period.end.toDateString()} ` +
    `for $${(sub.priceCents() / 100).toFixed(2)}, charged to ${sub.card.describe()}.`;
}

// Usage
const sub = new Subscription(
  "pro", 4,
  new BillingPeriod(new Date(Date.UTC(2026, 0, 15)), "month"),
  new PaymentCard("Visa", "4242", 3, 2027),
  "billing@acme.example",
);
sub.dunning.recordFailure(new Date());
if (sub.card.expiresBefore(sub.period.end)) console.log("Ask the customer to update their card");
console.log(renewalReminderText(sub));
```

Cada clase nueva es lo bastante pequeña para probarla a fondo: `BillingPeriod.next` a través de fines de mes y años bisiestos, `DunningSchedule` a través de los recuentos de reintentos, `PaymentCard.expiresBefore` en el mes frontera. `Subscription` se redujo al plan, los asientos y el precio, que es lo que prometía el nombre. El texto del recordatorio se fue a una función, porque dar formato al texto de un correo es un asunto de presentación que cambia por razones distintas a las reglas de facturación.

## Refactorizaciones que ayudan

- [Extraer clase](../extraer-clase/): la herramienta principal. Encuentra un grupo de campos y los métodos que los usan, y muévelos a una clase nueva.
- [Extraer superclase](../extraer-superclase/): cuando el grupo es comportamiento compartido con otras clases, súbelo a un padre común. Prefiere la delegación cuando la relación «es un» sea dudosa.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): cuando los campos y los métodos aplican solo a algunos tipos de objeto (solo los planes «team» tienen administradores de asientos), divide por tipo.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): cuando la clase es grande por switches repetidos sobre un campo de tipo.
- [Introducir objeto parámetro](../introducir-objeto-parámetro/): los campos que siempre viajan juntos, una señal de [Grupos de datos](../grupos-de-datos/), a menudo se convierten en la primera clase extraída.
- [Extraer función](../extraer-función/) y [Mover función](../mover-función/): divide primero los métodos largos, para que puedas ver qué campos usa de verdad cada pieza, y después mueve las piezas a sus nuevos hogares.

Un truco útil de Fowler: fíjate en cómo usan la clase los clientes. Si distintos clientes usan distintos subconjuntos de sus funcionalidades, cada subconjunto es candidato a una clase separada.

## Cuándo usarlo

Dejar grande una clase es una elección razonable cuando:

- La clase es un solo concepto cohesivo con muchos atributos de forma natural, como un objeto de transferencia de datos generado para el payload grande de una API externa.
- Es una [Fachada](../fachada/) que a propósito ofrece una interfaz amplia y simple sobre varios subsistemas, y cada método es una delegación corta.
- Es código generado (protocol buffers, modelos de ORM, salida de un analizador) que no editas a mano.
- El código está previsto para borrarse o reemplazarse pronto, y dividirlo solo añadiría rotación.
- Dividirla dispersaría un algoritmo fuertemente acoplado (una máquina de estados, un solucionador numérico) entre clases que de todos modos tendrían que compartir todo su estado.

## Cuándo no usarlo

Divide la clase cuando:

- Puedes nombrar dos o más responsabilidades distintas, y los campos se agrupan siguiendo esas líneas.
- Los cambios de funcionalidades sin relación siguen cayendo en el mismo archivo, y las revisiones o los merges se están ralentizando por eso.
- Las pruebas de un comportamiento requieren preparar el estado de varios otros.
- El mismo grupito de campos está duplicado o se pasa de un lado a otro en otras partes.
- La clase está creciendo hacia un [Objeto dios](../objeto-dios/) del que depende el resto del sistema.

## Patrones relacionados

- [Objeto dios](../objeto-dios/): el antipatrón al final de este camino, donde una clase sabe y controla la mayor parte del sistema. La clase grande es el olor local; el objeto dios es la consecuencia arquitectónica.
- [Cambio divergente](../cambio-divergente/): una clase que cambia por muchas razones distintas. A menudo es el mismo problema visto desde el historial de versiones en lugar del código fuente.
- [Función larga](../función-larga/): el análogo a nivel de método, que con frecuencia se encuentra dentro de las clases grandes.
- [Grupos de datos](../grupos-de-datos/): grupos de campos que viajan juntos y quieren convertirse en su propia clase.
- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): el principio que te dice dónde cortar.
- [Alta cohesión](../alta-cohesión/): el principio GRASP que una división restaura.
- [Elemento perezoso](../elemento-perezoso/): el olor opuesto, una clase demasiado pequeña para justificarse. No corrijas de más con docenas de clases triviales.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, catálogo en línea de refactorizaciones, «Extract Class». <https://refactoring.com/catalog/extractClass.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 10, «Classes».
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. La fuente del principio de responsabilidad única tal como se enuncia comúnmente.
- William J. Brown, Raphael C. Malveau, Hays W. McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Describe «The Blob».
- Craig Larman, *Applying UML and Patterns*, 3.ª edición, Prentice Hall, 2004. Los principios GRASP, incluida la alta cohesión.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Wikipedia, «God object». <https://en.wikipedia.org/wiki/God_object>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
