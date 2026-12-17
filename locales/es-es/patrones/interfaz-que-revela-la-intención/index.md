---
title: Interfaz que revela la intención
slug: interfaz-que-revela-la-intención
category: domain-driven-design
kind: pattern
summary: Nombra las clases, las operaciones y los parámetros por el efecto y el propósito que tienen en el dominio, no por cómo funcionan, para que quienes llaman puedan usarlos correctamente sin leer la implementación.
aliases:
  - Interfaces que revelan la intención
  - Selector que revela la intención
  - Intention-Revealing Interface
  - Intention-Revealing Interfaces
  - Intention-Revealing Selector
tags:
  - supple-design
  - naming
  - api-design
  - domain-modeling
related:
  - lenguaje-ubicuo
  - nombre-misterioso
  - cambiar-declaración-de-función
  - separación-de-comandos-y-consultas
  - ordena-no-preguntes
  - diseño-por-contrato
  - principio-de-la-mínima-sorpresa
  - ocultamiento-de-información
---
# Interfaz que revela la intención

## Resumen

Una interfaz que revela la intención describe lo que logra una operación y por qué quien llama la querría, en el vocabulario del dominio, mientras oculta cómo se hace. Una persona desarrolladora que lee `subscription.pauseUntil(date)` sabe lo que va a pasar; una que lee `subscription.update({ status: 2, resumeAt: date, flag: true })` tiene que abrir el método. Eric Evans hizo de este el primer patrón del «diseño flexible» en *Domain-Driven Design*, porque un modelo que solo puede usarse leyendo su código fuente no está haciendo su trabajo.

## También conocido como

Interfaces que revelan la intención (Intention-Revealing Interfaces; Evans usa el plural). Kent Beck describió la misma idea al nivel de métodos individuales como selector que revela la intención (Intention Revealing Selector) en *Smalltalk Best Practice Patterns*.

## Intención

Permitir que las personas desarrolladoras clientes entiendan y usen correctamente un objeto de dominio solo a partir de su interfaz, para que el significado del modelo sea visible en cada lugar de llamada y la implementación pueda cambiar sin romper la comprensión de nadie.

## Problema

Un servicio de facturación de suscripciones tiene una clase `Subscription`. A lo largo de tres años le creció un único método de mutación:

```typescript
subscription.update({
  status: "paused",
  effectiveDate: resumeDate,
  prorate: false,
  keepEntitlements: true,
  skipInvoice: true,
});
```

Soporte quiere pausar la suscripción de una persona cliente durante dos meses mientras viaja. ¿Qué banderas debería pasar la persona desarrolladora? ¿`effectiveDate` significa cuándo empieza la pausa o cuándo termina? ¿`status: "paused"` con `prorate: true` emite un crédito? ¿`skipInvoice` es obligatorio, o también suprime el correo de aviso de cancelación? La única forma de averiguarlo es leer 200 líneas de `update`, y después leer el planificador de facturas al que llama, porque el comportamiento real depende de ambos.

Cada persona que llama hace este recorrido. Algunos adivinan. Una integración pasó `status: "canceled"` con `prorate: true` con la intención de hacer un reembolso, y en cambio creó un crédito que se aplicó a la siguiente factura de una suscripción que ya no tenía ninguna. La revisión de código no lo detectó porque la llamada parecía plausible. La interfaz exponía el mecanismo (campos de estado y banderas) en lugar de las intenciones que de verdad tienen las personas clientes y el personal de soporte: pausar, reanudar, cancelar al final del periodo, cancelar ahora con reembolso, cambiar de plan.

Sin nombres que revelen la intención, el [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) deja de rendir frutos. La implementación está oculta en teoría, pero cada persona desarrolladora todavía debe entenderla para usar el objeto, así que toda su complejidad se filtra en la cabeza de todos.

## Contexto y fuerzas

- **Las personas desarrolladoras leen interfaces mucho más que implementaciones.** La mayoría de los usos de una clase ocurren en lugares de llamada escritos por personas que no la escribieron.
- **Los nombres son la documentación más barata.** Un buen nombre viaja con el código; los comentarios y las wikis se desfasan.
- **Los métodos genéricos se sienten flexibles.** Un solo `update` con opciones parece cubrir todos los casos, y justo por eso no revela ninguno.
- **Las personas expertas en el dominio tienen palabras precisas.** «Pausar», «cancelar al final del periodo» y «bajar de plan» significan cosas distintas para el equipo de facturación. El código puede o cargar esos significados o desdibujarlos.
- **Los detalles de implementación cambian.** Que una pausa sea una bandera de estado, una fila de calendario aparte o un evento debería poder cambiar libremente.
- **Nombrar es difícil.** Encontrar la palabra correcta requiere conversar con las personas expertas en el dominio, y un nombre específico pero equivocado puede engañar más que uno vago.

## Solución

Nombra cada elemento público (tipos, métodos, parámetros, resultados) por el efecto que tiene y el propósito al que sirve, usando el [Lenguaje ubicuo](../lenguaje-ubicuo/) del dominio. Describe el *qué*, nunca el *cómo*. La guía de Evans se reduce a unos cuantos hábitos prácticos:

- **Declara el efecto, no el medio.** `cancelAtPeriodEnd()` en lugar de `setStatus(4)`; `isOverdue()` en lugar de `checkDateFlag()`.
- **Haz que cada operación sea una sola intención.** Divide un método guiado por banderas en una operación por significado. Un parámetro booleano que cambia lo que hace un método normalmente son dos métodos.
- **Escribe la llamada antes que el código.** Evans recomienda escribir primero una prueba de un comportamiento nuevo, desde el punto de vista del cliente, para que la interfaz tome forma según cómo se va a usar.
- **Encapsula el mecanismo por completo.** Si quienes llaman necesitan conocer el algoritmo para usar una operación con seguridad, la interfaz falló, por bien nombrada que esté.
- **Usa también los tipos para revelar la intención.** Un parámetro de tipo `ResumeDate` o un resultado de tipo `CancellationQuote` dice más que `Date` y `number`.

Los participantes son:

- **Objeto o servicio de dominio**: el elemento cuya interfaz se está diseñando.
- **Persona desarrolladora cliente**: quien lee y debería entender el efecto desde el lugar de llamada.
- **Lenguaje ubicuo**: el vocabulario compartido del que vienen los nombres.
- **Pruebas**: ejemplos ejecutables escritos desde el punto de vista del cliente que fijan el significado.

Las interfaces que revelan la intención funcionan mejor junto con los otros patrones de diseño flexible. La [Separación de comandos y consultas](../separación-de-comandos-y-consultas/), que Evans desarrolla como funciones sin efectos secundarios, hace evidente qué llamadas cambian el estado. Las aserciones, en el espíritu del [Diseño por contrato](../diseño-por-contrato/), declaran las poscondiciones que promete el nombre.

## Estructura

```mermaid
classDiagram
    class Subscription {
        +pauseUntil(resumeOn, today) void
        +resume() void
        +cancelAtPeriodEnd() void
        +quoteCancellation(policy, today) CancellationQuote
        +cancelNow(policy, today) CancellationQuote
        +changePlan(plan, timing) void
        +isActiveOn(day) boolean
        -state
        -pendingPlan
    }
    class SupportConsole {
        +handlePauseRequest()
    }
    SupportConsole --> Subscription : calls by intention
```

Cada una de las operaciones públicas corresponde a una cosa que quiere una persona cliente o un agente de soporte. La representación del estado es privada. La consola de soporte nunca necesita saber si pausar está implementado como un valor de estado, una entrada de calendario o una factura suprimida, porque `pauseUntil` promete el resultado.

## Ejemplo

Esta es la suscripción después de la refactorización. Cada método nombra una intención y hace cumplir sus propias reglas.

```typescript
type PlanId = "basic-monthly" | "pro-monthly" | "pro-annual";

type RefundPolicy = "prorated-refund" | "no-refund";
type PlanChangeTiming = "immediately" | "at-next-renewal";

export interface CancellationQuote {
  refundCents: number;
  endsOn: Date;
}

export class SubscriptionRuleViolation extends Error {}

type State =
  | { kind: "active" }
  | { kind: "paused"; resumeOn: Date }
  | { kind: "ending"; endsOn: Date }
  | { kind: "canceled"; endedOn: Date };

const MAX_PAUSE_DAYS = 90;
const DAY_MS = 86_400_000;

export class Subscription {
  private state: State = { kind: "active" };
  private pendingPlan: PlanId | null = null;

  constructor(
    readonly id: string,
    private plan: PlanId,
    private periodStart: Date,
    private periodEnd: Date,
    private readonly paidCents: number,
  ) {}

  pauseUntil(resumeOn: Date, today: Date): void {
    if (this.state.kind !== "active") {
      throw new SubscriptionRuleViolation(`Cannot pause a subscription that is ${this.state.kind}`);
    }
    const days = Math.ceil((resumeOn.getTime() - today.getTime()) / DAY_MS);
    if (days < 1 || days > MAX_PAUSE_DAYS) {
      throw new SubscriptionRuleViolation(`A pause must last 1 to ${MAX_PAUSE_DAYS} days`);
    }
    this.state = { kind: "paused", resumeOn };
  }

  resume(): void {
    if (this.state.kind !== "paused") {
      throw new SubscriptionRuleViolation("Only a paused subscription can be resumed");
    }
    this.state = { kind: "active" };
  }

  cancelAtPeriodEnd(): void {
    if (this.state.kind === "canceled") return; // already done; idempotent by design
    this.state = { kind: "ending", endsOn: this.periodEnd };
  }

  quoteCancellation(policy: RefundPolicy, today: Date): CancellationQuote {
    if (policy === "no-refund") return { refundCents: 0, endsOn: today };
    const total = this.periodEnd.getTime() - this.periodStart.getTime();
    const unused = Math.max(0, this.periodEnd.getTime() - today.getTime());
    return { refundCents: Math.floor((this.paidCents * unused) / total), endsOn: today };
  }

  cancelNow(policy: RefundPolicy, today: Date): CancellationQuote {
    const quote = this.quoteCancellation(policy, today);
    this.state = { kind: "canceled", endedOn: today };
    return quote;
  }

  get currentPlan(): PlanId {
    return this.plan;
  }

  get scheduledPlanChange(): PlanId | null {
    return this.pendingPlan;
  }

  changePlan(plan: PlanId, timing: PlanChangeTiming): void {
    if (this.state.kind === "canceled") {
      throw new SubscriptionRuleViolation("A canceled subscription cannot change plan");
    }
    if (timing === "immediately") {
      this.plan = plan;
      this.pendingPlan = null;
    } else {
      this.pendingPlan = plan;
    }
  }

  isActiveOn(day: Date): boolean {
    switch (this.state.kind) {
      case "active":
        return day < this.periodEnd;
      case "paused":
        return day >= this.state.resumeOn && day < this.periodEnd;
      case "ending":
        return day < this.state.endsOn;
      case "canceled":
        return day < this.state.endedOn;
    }
  }
}
```

Ahora lee los lugares de llamada. Dicen lo que quiere el negocio sin una sola bandera.

```typescript
const today = new Date("2026-12-11");
const subscription = new Subscription(
  "sub_1042",
  "pro-monthly",
  new Date("2026-12-01"),
  new Date("2027-01-01"),
  2_900,
);

// Support: "pause my plan while I travel"
subscription.pauseUntil(new Date("2027-02-01"), today);

// Customer portal: show the refund before they confirm
const quote = subscription.quoteCancellation("prorated-refund", today);
console.log(`You would get ${(quote.refundCents / 100).toFixed(2)} back`);

// Sales: "upgrade them, but bill the new price from next renewal"
subscription.changePlan("pro-annual", "at-next-renewal");
```

Algunos detalles llevan el patrón más allá de los nombres de los métodos. `RefundPolicy` y `PlanChangeTiming` son tipos de literales de cadena, así que quien lee ve `"at-next-renewal"` en lugar de `true`. `quoteCancellation` es una consulta sin efectos secundarios, así que el portal puede llamarla libremente antes de que `cancelNow` confirme. Y la unión interna `State` es privada: si facturación mueve después las pausas a una tabla de calendario aparte, ningún llamador cambia.

## Cuándo usarlo

- Estás diseñando la superficie pública de un objeto de dominio, un servicio o un módulo que otras personas desarrolladoras van a llamar.
- Quienes llaman leen con regularidad una implementación para aprender a usarla, o le preguntan a quien la escribió qué banderas pasar.
- Un método recibe booleanos, enums o bolsas de opciones que alternan entre operaciones de negocio distintas.
- Las personas expertas en el dominio usan palabras precisas que el código no refleja, así que las conversaciones necesitan traducción.
- Estás revisando código y los lugares de llamada no cuentan una historia que una persona experta en el dominio reconocería.
- Un error vino de una llamada de apariencia plausible que significaba algo distinto de lo que quien llamaba pretendía.

## Cuándo no usarlo

- Para funciones auxiliares privadas muy dentro de un módulo, donde la claridad sigue importando pero el coste de renombrar es bajo y un vocabulario de dominio completo es excesivo.
- Cuando el vocabulario del dominio todavía no está asentado. Elige nombres provisionales, pero no pases días puliendo una API cuyos conceptos van a cambiar el próximo sprint; vuelve a ella cuando el lenguaje se estabilice.
- Para las API de infraestructura genérica cuyo propósito de verdad es mecánico (`putObject`, `readBytes`). El mecanismo es su intención.
- Cuando dividir una operación flexible produciría docenas de métodos casi idénticos sin significado de dominio. Algunas bolsas de opciones (por ejemplo, los filtros de búsqueda) son parámetros honestos, no intenciones ocultas.
- Como sustituto de arreglar un modelo equivocado. Renombrar `update` como `pauseUntil` no ayuda si el objeto en realidad no puede representar correctamente una pausa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los lugares de llamada se leen como enunciados del dominio y son fáciles de revisar | Encontrar buenos nombres lleva tiempo y conversación con personas expertas |
| Quienes llaman no necesitan entender la implementación | Más métodos, y más estrechos, agrandan la superficie pública |
| La implementación puede cambiar libremente detrás de intenciones estables | Renombrar operaciones públicas se propaga a quienes llaman y a otros equipos |
| El mal uso resulta más difícil porque cada operación hace cumplir sus propias reglas | Un nombre específico pero equivocado puede engañar más que uno vago |
| Las interfaces sirven además como documentación viva del modelo | Requiere disciplina mantener los nombres sincronizados mientras el dominio evoluciona |

La tensión central está entre la generalidad y el significado. Una interfaz general (un solo `update` con opciones) es pequeña y parece anticipar cada necesidad, pero le carga la comprensión a cada quien llama. Una interfaz con significado (un método por intención) le pide más a quien la diseña y tiene más puntos de entrada, pero cada uno es obvio. En el código de dominio, prefiere el significado: el dominio cambia en términos de intenciones («ahora permitimos pausas de hasta 90 días»), así que una interfaz organizada de la misma forma cambia en los mismos lugares. Guarda las interfaces genéricas, con forma de mecanismo, para la infraestructura, donde el mecanismo es el propósito.

## Notas de implementación

- **Escribe primero el cliente.** Esboza el lugar de llamada o una prueba antes del cuerpo del método. Si el lugar de llamada necesita un comentario que lo explique, el nombre no está terminado.
- **Refactoriza los nombres libremente mientras puedas.** Dentro de una base de código, [Cambiar declaración de función](../cambiar-declaración-de-función/) es barato con las herramientas modernas. A través de fronteras entre servicios, versiona la API y conserva el nombre antiguo como un alias obsoleto por un tiempo.
- **Vigila los argumentos bandera.** Un booleano que selecciona el comportamiento es una señal fuerte para dividir el método. Los tipos de unión de literales son una buena alternativa cuando las variantes de verdad son parámetros.
- **Separa las consultas de los comandos.** Nombra las consultas como preguntas o sustantivos (`isActiveOn`, `quoteCancellation`) y los comandos como verbos (`cancelNow`). Así quien lee sabe qué es seguro llamar dos veces.
- **Nombra los resultados, no solo los métodos.** Los tipos de retorno como `CancellationQuote` revelan la intención mejor que las tuplas o los números sueltos.
- **No te pases a la prosa.** `cancelSubscriptionImmediatelyAndRefundUnusedDays` es una intención deletreada como algoritmo. Las palabras cortas y fieles al dominio ganan.
- **Distínguelo de sus vecinos.** El [Lenguaje ubicuo](../lenguaje-ubicuo/) es el vocabulario compartido; este patrón es la disciplina de usarlo en la interfaz. El [Nombre misterioso](../nombre-misterioso/) es el olor de código que este patrón previene. [Ordena, no preguntes](../ordena-no-preguntes/) da forma a *qué* operaciones existen; este patrón da forma a *cómo se nombran*. Una [Interfaz fluida](../interfaz-fluida/) es un estilo de encadenar llamadas, que puede revelar la intención o no.

## Usos conocidos

- Los patrones de Smalltalk de Kent Beck, de donde Evans tomó la idea, dieron forma a las convenciones de nombres en las bibliotecas de clases de Smalltalk y después en la práctica orientada a objetos.
- La API `java.time` de Java (JSR 310) favorece operaciones que revelan la intención como `plusDays`, `withDayOfMonth` e `isBefore` por encima del estilo mutable, de asignar campos, de la clase `Calendar` más antigua.
- Las API de los proveedores de pagos suelen exponer operaciones distintas para capturar, reembolsar y cancelar un pago en lugar de un único endpoint de actualización con un campo de estado.

## Patrones relacionados

- [Lenguaje ubicuo](../lenguaje-ubicuo/): proporciona las palabras que usan las interfaces que revelan la intención.
- [Nombre misterioso](../nombre-misterioso/): el olor de código de los nombres que ocultan la intención.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): la refactorización que renombra y reformula una operación hacia su intención.
- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): hace visible qué operaciones cambian el estado, un principio compañero del diseño flexible.
- [Ordena, no preguntes](../ordena-no-preguntes/): mueve el comportamiento al objeto para que haya una intención que nombrar.
- [Diseño por contrato](../diseño-por-contrato/): declara las precondiciones y poscondiciones que promete un nombre que revela la intención.
- [Principio de la mínima sorpresa](../principio-de-la-mínima-sorpresa/): el principio más amplio de que una interfaz debería comportarse como sugiere su nombre.
- [Ocultamiento de información](../ocultamiento-de-información/): oculta el mecanismo para que solo sea visible la intención.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 10, «Supple Design». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code», y la entrada del catálogo de Change Function Declaration.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 2, «Meaningful Names».
- Martin Fowler, «FunctionLength», martinfowler.com, 2016, sobre separar la intención de la implementación. <https://martinfowler.com/bliki/FunctionLength.html>
- Wikipedia, «Self-documenting code». <https://en.wikipedia.org/wiki/Self-documenting_code>
