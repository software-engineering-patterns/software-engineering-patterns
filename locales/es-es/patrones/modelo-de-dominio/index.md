---
title: Modelo de dominio
slug: modelo-de-dominio
category: enterprise-application
kind: pattern
summary: Representa el negocio como una red de objetos que contienen tanto los datos como las reglas que los rigen, para que la lógica compleja viva junto a los conceptos a los que pertenece.
aliases:
  - Modelo de dominio rico
  - Domain Model
  - Rich domain model
tags:
  - poeaa
  - domain-logic
  - object-oriented
  - domain-driven-design
related:
  - guion-de-transacción
  - módulo-de-tabla
  - capa-de-servicio
  - mapeador-de-datos
  - registro-activo
  - modelo-de-dominio-anémico
  - agregado
  - objeto-de-valor
---
# Modelo de dominio

## Resumen

Un modelo de dominio es un modelo de objetos del negocio en el que cada objeto lleva tanto sus datos como el comportamiento que se les aplica. En lugar de procedimientos que traen filas y toman decisiones, tienes objetos `Subscription`, `Plan` e `Invoice` que saben cómo mejorarse de plan, prorratearse y liquidarse a sí mismos. Es el patrón al que recurres cuando las reglas de negocio son numerosas, interactúan y cambian, y es la base sobre la que se construye el [diseño guiado por el dominio](https://en.wikipedia.org/wiki/Domain-driven_design).

## También conocido como

Modelo de dominio rico (Rich domain model), para contrastarlo con el antipatrón [Modelo de dominio anémico](../modelo-de-dominio-anémico/), donde los objetos contienen datos pero no comportamiento.

## Intención

Poner cada regla de negocio en el objeto que es dueño de los datos que necesita, para que las reglas se definan una sola vez, se compongan mediante llamadas a métodos ordinarias y polimorfismo, y puedan probarse en memoria sin una base de datos.

## Problema

Gestionas la facturación de un producto de software como servicio. La suscripción de un cliente puede estar en un plan mensual o anual, puede subir o bajar de plan a mitad del ciclo, puede pausarse y puede llevar un cupón. Las mejoras de plan se prorratean por día. Las bajas de plan surten efecto en la siguiente renovación. Las suscripciones pausadas no pueden mejorar de plan. Los planes anuales reciben dos meses gratis. Los cupones se aplican a algunos planes y no a otros, y algunos caducan después de tres ciclos de facturación.

Empezaste con procedimientos: `upgradeSubscription`, `renewSubscription`, `applyCoupon`. Cada uno carga filas, revisa el estado, calcula dinero y escribe filas. Ahora la regla de prorrateo aparece en tres procedimientos, escrita de forma ligeramente distinta en cada uno. La regla «las suscripciones pausadas no pueden cambiar de plan» se aplica en `upgradeSubscription` y se olvida en la herramienta de administración. Un informe de bug dice que a un cliente anual se le cobró un prorrateo mensual, y corregirlo implica encontrar cada lugar que calcula una tarifa diaria.

Las reglas no son difíciles una por una. Son difíciles porque interactúan, y el código procedimental no les da un solo hogar.

## Contexto y fuerzas

- **Las reglas interactúan.** El prorrateo depende del plan, del intervalo de facturación, del cupón y del estado de la suscripción. Cambiar una afecta a las demás.
- **Las reglas cambian a menudo.** El equipo de precios agregará un tipo de plan o una promoción cada trimestre.
- **La consistencia importa.** Cada camino que cambia una suscripción debe aplicar las mismas reglas, incluidas la herramienta de administración y el trabajo de renovación por lotes.
- **Capacidad de prueba.** Quieres probar «mejora de plan el día 10 de un ciclo de 30 días» en milisegundos, sin una base de datos.
- **La persistencia es una preocupación aparte.** Un esquema relacional optimizado para el almacenamiento y los informes rara vez coincide con la forma que facilita expresar el comportamiento. Esa brecha es el [desajuste de impedancia objeto-relacional](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch).
- **Coste de entrada.** Un modelo de dominio necesita infraestructura de mapeo, habilidad de diseño y un entendimiento compartido del negocio. Es excesivo para la simple captura de datos.

## Solución

Modela los conceptos del negocio como clases. Dale a cada clase los datos de los que es dueña y las operaciones que cambian o interpretan esos datos. Deja que los objetos colaboren: una `Subscription` le pide un precio a su `Plan` y le pide a un valor `Money` que se prorratee. Haz cumplir las invariantes dentro de los objetos, para que no se pueda llegar a un estado inválido por ningún camino. Mantén la persistencia fuera del modelo: carga y guarda los objetos mediante un [Mapeador de datos](../mapeador-de-datos/) o un [Repositorio](../repositorio/) o, para modelos que se parecen mucho a las tablas, usa [Registro activo](../registro-activo/).

Los participantes son:

- **Entidades**: objetos con identidad y ciclo de vida, como `Subscription` y `Customer`. Consulta [Entidad](../entidad/).
- **Objetos de valor**: valores inmutables que se comparan por contenido, como `Money` o `BillingPeriod`. Consulta [Objeto de valor](../objeto-de-valor/) y [Dinero](../dinero/).
- **Políticas y estrategias**: reglas intercambiables, como distintas políticas de prorrateo por plan, a menudo implementadas con [Estrategia](../estrategia/).
- **Frontera de persistencia**: mapeadores o repositorios que cargan y guardan objetos, para que el modelo no sepa de SQL.
- **Capa de coordinación**: una [Capa de servicio](../capa-de-servicio/) o servicio de aplicación que carga objetos, llama a sus métodos y confirma la transacción.

El modelo es el lugar donde el vocabulario de una persona experta en el negocio aparece directamente en el código. Cuando el equipo de precios dice «una suscripción pausada no puede cambiar de plan», hay un método `changePlan` en `Subscription` que se niega cuando está pausada.

## Estructura

```mermaid
classDiagram
    class Subscription {
      +id
      +status
      +changePlan(plan, on) Money
      +pause()
      +renew(on) Invoice
    }
    class Plan {
      +code
      +interval
      +price: Money
      +rank
    }
    class Money {
      +amountCents
      +currency
      +add(Money) Money
      +multiply(ratio) Money
    }
    class BillingPeriod {
      +start
      +end
      +fractionRemaining(on) number
    }
    class Invoice
    Subscription --> Plan : current
    Subscription --> BillingPeriod : period
    Plan --> Money
    Subscription ..> Invoice : creates
```

`Subscription` es la entidad dueña de las reglas sobre su propio ciclo de vida. Delega las preguntas de precio a `Plan`, la aritmética de tiempo a `BillingPeriod` y la aritmética de moneda a `Money`. Cada clase es pequeña y enfocada, y el comportamiento interesante surge de su colaboración. Ninguna clase del diagrama sabe de la base de datos.

## Ejemplo

```typescript
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export class Money {
  private constructor(readonly amountCents: number, readonly currency: string) {}
  static of(amountCents: number, currency: string): Money {
    if (!Number.isInteger(amountCents)) throw new DomainError("Money must be whole cents");
    return new Money(amountCents, currency);
  }
  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.of(this.amountCents - other.amountCents, this.currency);
  }
  multiply(ratio: number): Money {
    return Money.of(Math.round(this.amountCents * ratio), this.currency);
  }
  isPositive(): boolean {
    return this.amountCents > 0;
  }
  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new DomainError("Currency mismatch");
  }
}

const DAY_MS = 86_400_000;

export class BillingPeriod {
  constructor(readonly start: Date, readonly end: Date) {
    if (end <= start) throw new DomainError("Billing period must end after it starts");
  }
  fractionRemaining(on: Date): number {
    const total = (this.end.getTime() - this.start.getTime()) / DAY_MS;
    const left = Math.max(0, (this.end.getTime() - on.getTime()) / DAY_MS);
    return Math.ceil(left) / Math.round(total);
  }
  next(interval: "month" | "year"): BillingPeriod {
    const end = new Date(this.end);
    if (interval === "month") end.setUTCMonth(end.getUTCMonth() + 1);
    else end.setUTCFullYear(end.getUTCFullYear() + 1);
    return new BillingPeriod(this.end, end);
  }
}

export class Plan {
  constructor(
    readonly code: string,
    readonly interval: "month" | "year",
    readonly price: Money,
    readonly rank: number, // higher rank = more expensive tier
  ) {}
  isUpgradeFrom(other: Plan): boolean {
    return this.rank > other.rank;
  }
}

export interface InvoiceLine { description: string; amount: Money }

export class Subscription {
  private pendingPlan: Plan | null = null;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private plan: Plan,
    private period: BillingPeriod,
    private status: "active" | "paused" | "canceled",
  ) {}

  get currentPlan(): Plan { return this.plan; }
  get scheduledPlan(): Plan | null { return this.pendingPlan; }

  /** Upgrades apply now and return the prorated charge; downgrades wait for renewal. */
  changePlan(newPlan: Plan, on: Date): InvoiceLine | null {
    if (this.status !== "active") throw new DomainError(`Cannot change plan while ${this.status}`);
    if (newPlan.code === this.plan.code) throw new DomainError("Already on this plan");
    if (newPlan.interval !== this.plan.interval) throw new DomainError("Switch billing interval at renewal");

    if (!newPlan.isUpgradeFrom(this.plan)) {
      this.pendingPlan = newPlan;
      return null;
    }
    const remaining = this.period.fractionRemaining(on);
    const charge = newPlan.price.subtract(this.plan.price).multiply(remaining);
    this.plan = newPlan;
    this.pendingPlan = null;
    return charge.isPositive()
      ? { description: `Upgrade to ${newPlan.code}, prorated`, amount: charge }
      : null;
  }

  pause(): void {
    if (this.status !== "active") throw new DomainError(`Cannot pause while ${this.status}`);
    this.status = "paused";
  }

  renew(on: Date): InvoiceLine {
    if (this.status !== "active") throw new DomainError(`Cannot renew while ${this.status}`);
    if (on < this.period.end) throw new DomainError("Period has not ended yet");
    if (this.pendingPlan) {
      this.plan = this.pendingPlan;
      this.pendingPlan = null;
    }
    this.period = this.period.next(this.plan.interval);
    return { description: `${this.plan.code} renewal`, amount: this.plan.price };
  }
}
```

El modelo en uso, primero desde una operación de [Capa de servicio](../capa-de-servicio/) y luego desde una prueba unitaria simple:

```typescript
interface SubscriptionRepository {
  get(id: string): Promise<Subscription>;
  save(subscription: Subscription): Promise<void>;
}
interface PlanCatalog { byCode(code: string): Promise<Plan> }
interface Billing { charge(customerId: string, line: InvoiceLine): Promise<void> }

export async function changePlan(
  deps: { subscriptions: SubscriptionRepository; plans: PlanCatalog; billing: Billing },
  subscriptionId: string,
  planCode: string,
): Promise<void> {
  const subscription = await deps.subscriptions.get(subscriptionId);
  const plan = await deps.plans.byCode(planCode);
  const charge = subscription.changePlan(plan, new Date()); // all the rules live here
  await deps.subscriptions.save(subscription);
  if (charge) await deps.billing.charge(subscription.customerId, charge);
}

// In-memory test, no database involved.
const usd = (cents: number) => Money.of(cents, "USD");
const basic = new Plan("basic", "month", usd(1_000), 1);
const pro = new Plan("pro", "month", usd(4_000), 2);
const sub = new Subscription(
  "sub_1", "cus_1", basic,
  new BillingPeriod(new Date("2026-03-01T00:00:00Z"), new Date("2026-03-31T00:00:00Z")),
  "active",
);
const line = sub.changePlan(pro, new Date("2026-03-16T00:00:00Z"));
console.assert(line?.amount.amountCents === 1_500, "half a cycle of a $30 difference");
```

Cada camino que cambia un plan, ya sea el portal de clientes, la herramienta de administración o un script de soporte, pasa por `Subscription.changePlan`. La regla de que las suscripciones pausadas no pueden cambiar de plan existe exactamente en un lugar, y la prueba del prorrateo se ejecuta en microsegundos. La función de servicio es corta porque el modelo hace el razonamiento.

## Cuándo usarlo

- Las reglas de negocio son complejas, numerosas e interactúan entre sí: precios, elegibilidad, programación, suscripción de seguros, reclamaciones, facturación.
- Las mismas reglas deben aplicarse de forma consistente desde muchos puntos de entrada.
- Las reglas cambian con frecuencia y quieres que cada cambio caiga en un solo lugar.
- Quieres pruebas unitarias rápidas y sin base de datos para el comportamiento de negocio.
- El equipo puede invertir en el modelado y tiene acceso a personas que entienden el negocio.
- Se espera que el sistema viva y crezca durante años.

## Cuándo no usarlo

- La aplicación es sobre todo formularios sobre datos: crear, leer, actualizar y eliminar con validación ligera. Un [Guion de transacción](../guion-de-transacción/) o un [Módulo de tabla](../módulo-de-tabla/) es más barato y más claro.
- El trabajo está dominado por informes, actualizaciones masivas basadas en conjuntos o analítica, donde SQL es el lenguaje natural y cargar objetos uno por uno es lento.
- Al equipo le falta experiencia en diseño orientado a objetos y no hay tiempo para adquirirla; un modelo de dominio mal diseñado es peor que buen código procedimental.
- Tu «modelo de dominio» serían clases con getters y setters mientras la lógica se queda en los servicios. Eso es un [Modelo de dominio anémico](../modelo-de-dominio-anémico/): pagas el mapeo y no obtienes ninguno de los beneficios.
- Un prototipo de vida corta o código de integración donde las reglas nunca se volverán a revisar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada regla vive en un solo lugar, junto a los datos que usa | Mayor coste inicial en diseño, mapeo e infraestructura |
| Gestiona con elegancia la complejidad que crece e interactúa | Requiere habilidad en diseño orientado a objetos y conocimiento del dominio |
| El comportamiento de negocio se puede probar en memoria | El mapeo objeto-relacional agrega complejidad y trampas de rendimiento (consultas N+1, sorpresas de la carga diferida) |
| El polimorfismo y los objetos de valor eliminan la proliferación de condicionales | Las operaciones basadas en conjuntos y los informes encajan con dificultad |
| El código habla el vocabulario del negocio | Es fácil sobrediseñar en dominios simples |
| Quienes llaman y se olvidan de algo no pueden saltarse las invariantes | Los grafos de objetos pueden crecer y volverse lentos de cargar si no se trazan fronteras |

La tensión central es la complejidad contra el coste. Fowler presenta los tres patrones de lógica de dominio como puntos en una curva: el guion de transacción es el más barato para la lógica simple, pero su esfuerzo sube abruptamente a medida que crece la complejidad, mientras que el modelo de dominio cuesta más al empezar y crece mucho más despacio. Lo difícil es saber en qué parte de la curva estás. Si ves reglas duplicadas entre procedimientos, condicionales que evalúan el mismo código de tipo en muchos lugares, o bugs por reglas aplicadas de forma inconsistente, el dominio ya superó a los procedimientos.

## Notas de implementación

- **Mantén la persistencia fuera.** Usa un [Mapeador de datos](../mapeador-de-datos/) (la mayoría de los mapeadores objeto-relacionales, como Hibernate, Entity Framework Core o el modo data mapper de TypeORM) para que el modelo pueda probarse sin una base de datos. [Registro activo](../registro-activo/) es aceptable cuando el modelo refleja de cerca las tablas.
- **Traza fronteras.** Agrupa los objetos que deben cambiar juntos en un [Agregado](../agregado/) con una sola raíz, y carga o guarda el agregado como unidad. Esto mantiene pequeños los grafos de objetos y cortas las transacciones.
- **Usa objetos de valor con generosidad.** `Money`, `BillingPeriod` y `EmailAddress` eliminan categorías enteras de bugs y hacen que los métodos se lean como el lenguaje del negocio.
- **Evita exponer setters.** Los setters públicos invitan a quienes llaman a saltarse las reglas. Expón en su lugar métodos que revelen la intención, como `pause()` y `changePlan()`.
- **Mantén delgada la capa de servicio.** Los servicios de aplicación deben cargar, llamar y guardar. Si contienen sentencias `if` sobre reglas de negocio, esas reglas probablemente pertenecen al modelo.
- **Vigila el rendimiento de las consultas.** Usa la [Carga diferida](../carga-diferida/) con cuidado, y escribe directamente consultas de solo lectura para pantallas y informes, sin pasar por el modelo. Esa división es el punto de partida de la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/).

## Usos conocidos

- PoEAA de Fowler describe el patrón y lo contrasta con el guion de transacción y el módulo de tabla usando un ejemplo de reconocimiento de ingresos.
- *Domain-Driven Design* de Eric Evans construye todo un enfoque de diseño sobre un modelo de dominio rico, con un ejemplo de envíos y enrutamiento de carga.
- La aplicación de referencia eShopOnContainers de Microsoft implementa su microservicio de pedidos con un modelo de dominio al estilo DDD, documentado en la guía de arquitectura de microservicios de .NET.
- Las aplicaciones de Ruby on Rails que ponen comportamiento en sus modelos Active Record son una forma ligera del patrón.

## Patrones relacionados

- [Guion de transacción](../guion-de-transacción/): la alternativa procedimental; más simple para la lógica simple, más difícil de hacer crecer.
- [Módulo de tabla](../módulo-de-tabla/): una clase por tabla sobre conjuntos de registros; un punto intermedio entre ambos.
- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el antipatrón de clases de dominio despojadas de comportamiento.
- [Capa de servicio](../capa-de-servicio/): la capa de coordinación que define las operaciones y las fronteras de transacción alrededor del modelo.
- [Mapeador de datos](../mapeador-de-datos/): mantiene el modelo independiente de la base de datos.
- [Registro activo](../registro-activo/): persistencia más simple para modelos que reflejan el esquema.
- [Repositorio](../repositorio/): una interfaz parecida a una colección para cargar y guardar agregados.
- [Agregado](../agregado/), [Entidad](../entidad/), [Objeto de valor](../objeto-de-valor/): los bloques de construcción que usa el diseño guiado por el dominio para estructurar un modelo de dominio.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulos 2 y 9. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Domain Model», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/domainModel.html>
- Martin Fowler, «AnemicDomainModel», martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft, «Design a microservice domain model», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Una visión funcional de los mismos objetivos. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Wikipedia, «Domain model». <https://en.wikipedia.org/wiki/Domain_model>
