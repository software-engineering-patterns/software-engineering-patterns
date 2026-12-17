---
title: Desarrollo guiado por el comportamiento
slug: desarrollo-guiado-por-el-comportamiento
category: testing
kind: pattern
summary: Poneos de acuerdo sobre el comportamiento del software mediante ejemplos concretos escritos en el lenguaje del negocio, y después automatizad esos ejemplos como especificaciones ejecutables.
aliases:
  - BDD
  - Especificaciones ejecutables
  - Behavior-Driven Development
  - Executable Specifications
tags:
  - collaboration
  - acceptance-testing
  - specification-by-example
  - agile
related:
  - desarrollo-guiado-por-pruebas
  - dado-cuando-entonces
  - lenguaje-ubicuo
  - patrón-screenplay
  - objeto-de-página
  - pirámide-de-pruebas
  - objeto-falso
---
# Desarrollo guiado por el comportamiento

## Resumen

El desarrollo guiado por el comportamiento (BDD, por behavior-driven development) es una forma en que las personas del negocio, quienes prueban y quienes desarrollan se ponen de acuerdo sobre lo que debería hacer una función discutiendo ejemplos concretos, registrándolos en un formato estructurado de lenguaje sencillo y automatizándolos para que se ejecuten contra el código real. Los ejemplos se convierten al mismo tiempo en [pruebas de aceptación](https://en.wikipedia.org/wiki/Acceptance_testing) y documentación viva. BDD empezó como una reformulación del desarrollo guiado por pruebas y creció hasta convertirse en una práctica de colaboración.

## También conocido como

BDD. Muy relacionado con la especificación con ejemplos (specification by example) y con el desarrollo guiado por pruebas de aceptación (ATDD); los tres se solapan mucho, y BDD pone el mayor peso en el lenguaje compartido y la conversación.

## Intención

Cerrar la brecha entre lo que el negocio quiere decir y lo que construyen quienes desarrollan, haciendo de los ejemplos concretos la especificación compartida y manteniendo esa especificación ejecutable para que no pueda alejarse del código.

## Problema

Una empresa de reservas de hotel decide que «los huéspedes pueden cancelar gratis hasta 48 horas antes de la llegada». La persona dueña del producto escribe esa oración en un ticket. El desarrollador lo implementa con una verificación de `checkIn - now >= 48 hours`. La tester prueba una cancelación con una semana de anticipación y otra con una hora. La función sale.

Después llegan las preguntas. ¿La «llegada» es la hora de check-in impresa en la reserva (15:00) o la medianoche de la fecha de llegada? ¿Qué recibe de vuelta un huésped que cancela con 30 horas de anticipación: nada, o todo menos la primera noche, como ha estado prometiendo el centro de atención telefónica? ¿Y un huésped en Tokio que reserva un hotel en Lisboa: qué reloj cuenta? Cada persona tenía en la cabeza una respuesta distinta y razonable, y ninguna estaba escrita donde las demás pudieran verla. El código ahora contiene una interpretación, el artículo del centro de ayuda otra y el equipo de soporte una tercera.

Una [historia de usuario](https://en.wikipedia.org/wiki/User_story) con una regla de una línea es un marcador de posición para una conversación. Cuando la conversación nunca ocurre, u ocurre sin ejemplos concretos, los malentendidos salen a la luz como defectos después del lanzamiento, que es el lugar más caro para encontrarlos.

## Contexto y fuerzas

- **Las reglas en lenguaje natural son ambiguas.** «Hasta 48 horas antes de la llegada» suena preciso hasta que preguntas por las zonas horarias y los límites.
- **Los ejemplos exponen rápido el desacuerdo.** Las personas que están de acuerdo en una regla abstracta a menudo no lo están en un caso específico.
- **Las personas expertas del negocio no leen código.** Una especificación que solo ellas pueden leer no les sirve a quienes desarrollan, y lo contrario es igual de cierto.
- **La documentación se pudre.** Las páginas de wiki que describen el comportamiento quedan obsoletas al día siguiente del lanzamiento a menos que algo las verifique.
- **Las pruebas automatizadas de extremo a extremo son caras.** Cada ejemplo automatizado a través de la interfaz añade tiempo de ejecución y fragilidad.
- **La ceremonia es tentadora.** Los equipos pueden adoptar las herramientas y el formato de archivo saltándose las conversaciones, lo que conserva todo el coste y pierde el beneficio.

## Solución

Trabaja con tres prácticas, que la documentación de Cucumber nombra descubrimiento, formulación y automatización:

1. **Descubrimiento.** Antes de construir una historia, un grupo pequeño (a menudo una persona de producto, una que desarrolla y una que prueba, apodadas «los tres amigos») la explora mediante ejemplos concretos. Cada regla recibe ejemplos que la ilustran, y cada desacuerdo o incógnita se registra como pregunta. El mapa de ejemplos (example mapping), con tarjetas de colores para historias, reglas, ejemplos y preguntas, es un formato ligero popular.
2. **Formulación.** El equipo escribe los ejemplos clave en un formato estructurado en lenguaje del dominio, lo más común el [Dado-cuando-entonces](../dado-cuando-entonces/) de Gherkin: el contexto, el evento, el resultado esperado. Las palabras vienen del dominio del negocio, idealmente del [Lenguaje ubicuo](../lenguaje-ubicuo/) del equipo.
3. **Automatización.** Quienes desarrollan conectan cada paso con el código mediante *definiciones de pasos*, para que los escenarios se ejecuten como pruebas. Normalmente se escriben antes del código de producción, así que fallan primero y guían el desarrollo, exactamente como en el [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/), pero al nivel del comportamiento del negocio.

Los participantes son:

- **Archivos de feature**: las especificaciones, legibles para todos, en el control de versiones junto al código.
- **Definiciones de pasos**: pegamento delgado que asocia el texto de cada paso con llamadas a la aplicación.
- **Contexto de prueba (el «mundo»)**: estado por escenario compartido entre pasos, reconstruido desde cero para cada escenario.
- **Driver de la aplicación**: cómo llegan las definiciones de pasos al sistema, idealmente mediante una capa de dominio o de servicios y no mediante la interfaz.
- **Ejecutor y informe**: ejecuta los escenarios y publica los resultados como documentación viva.

Dan North acuñó el término mientras enseñaba TDD, después de notar que la palabra «prueba» seguía llevando a la gente hacia las preguntas equivocadas. Hablar de «comportamiento» y nombrar las pruebas como oraciones («debería reembolsar el importe completo cuando...») ayudó a quienes desarrollaban a centrarse en lo que el código debería hacer.

## Estructura

```mermaid
flowchart LR
    Story[User story] --> Discovery[Discovery: three amigos and examples]
    Discovery --> Questions[Open questions to the business]
    Questions --> Discovery
    Discovery --> Formulation[Formulation: Gherkin scenarios]
    Formulation --> Steps[Step definitions]
    Steps --> App[Application via domain or API layer]
    App --> Report[Results as living documentation]
    Report --> Discovery
```

El trabajo fluye de izquierda a derecha para cada historia, pero vuelve atrás constantemente. El descubrimiento genera preguntas que van al negocio y regresan como más ejemplos. Los escenarios formulados se automatizan mediante definiciones de pasos que llaman a la aplicación, y los resultados informan de qué comportamientos funcionan. Cuando el comportamiento cambia después, la conversación vuelve a empezar desde los escenarios, que para entonces son la descripción más precisa del sistema que existe.

## Ejemplo

La sesión de descubrimiento sobre las cancelaciones produjo tres reglas, cada una con ejemplos, y una pregunta respondida: los plazos se miden desde la hora de check-in de la reserva, en tiempo absoluto. Esta es la formulación:

```gherkin
Feature: Refunds for canceled bookings
  Guests who cancel get a refund that depends on how close to check-in they cancel.

  Rule: Cancellations 48 hours or more before check-in are refunded in full

    Example: Ana cancels three days ahead
      Given Ana has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ana cancels at "2026-07-07T09:00:00Z"
      Then Ana is refunded 420.00 USD

    Example: Exactly 48 hours ahead still counts as free cancellation
      Given Ana has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ana cancels at "2026-07-08T15:00:00Z"
      Then Ana is refunded 420.00 USD

  Rule: Later cancellations forfeit the first night

    Example: Ben cancels the evening before
      Given Ben has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ben cancels at "2026-07-09T18:00:00Z"
      Then Ben is refunded 280.00 USD

  Rule: Nothing is refunded once check-in time has passed

    Example: Cara cancels after check-in time
      Given Cara has booked 2 nights at 200.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Cara cancels at "2026-07-10T16:00:00Z"
      Then Cara is refunded 0.00 USD
```

Cada ejemplo nombra a una persona, un precio concreto y una hora exacta, y el caso límite que causó la discusión queda por escrito. El segundo ejemplo por sí solo habría evitado la ambigüedad original.

El código del dominio es TypeScript ordinario. Las reglas de reembolso viven en una sola función pura:

```typescript
// src/cancellation.ts
const HOUR_MS = 3_600_000;
export const FREE_CANCELLATION_HOURS = 48;

export interface Booking {
  id: string;
  guest: string;
  checkIn: Date;
  nights: number;
  nightlyRateCents: number;
  status: "confirmed" | "canceled";
}

export interface PaymentGateway {
  refund(bookingId: string, amountCents: number): Promise<void>;
}

export interface BookingRepository {
  findByGuest(guest: string): Promise<Booking | undefined>;
  save(booking: Booking): Promise<void>;
}

export function refundCents(booking: Booking, canceledAt: Date): number {
  const hoursBeforeCheckIn = (booking.checkIn.getTime() - canceledAt.getTime()) / HOUR_MS;
  if (hoursBeforeCheckIn >= FREE_CANCELLATION_HOURS) return booking.nights * booking.nightlyRateCents;
  if (hoursBeforeCheckIn > 0) return (booking.nights - 1) * booking.nightlyRateCents;
  return 0;
}

export class CancellationService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly payments: PaymentGateway,
  ) {}

  async cancel(guest: string, canceledAt: Date): Promise<number> {
    const booking = await this.bookings.findByGuest(guest);
    if (!booking || booking.status === "canceled") throw new Error(`No active booking for ${guest}`);
    const refund = refundCents(booking, canceledAt);
    if (refund > 0) await this.payments.refund(booking.id, refund);
    await this.bookings.save({ ...booking, status: "canceled" });
    return refund;
  }
}
```

La automatización usa Cucumber.js. Un mundo personalizado construye un servicio nuevo para cada escenario, conectado a colaboradores en memoria (cada uno un [Objeto falso](../objeto-falso/)), así que los escenarios se ejecutan en milisegundos sin una base de datos ni un proveedor de pagos:

```typescript
// features/support/world.ts
import { setWorldConstructor, World, type IWorldOptions } from "@cucumber/cucumber";
import {
  CancellationService,
  type Booking,
  type BookingRepository,
  type PaymentGateway,
} from "../../src/cancellation.js";

class InMemoryBookings implements BookingRepository {
  private readonly byGuest = new Map<string, Booking>();
  async findByGuest(guest: string) { return this.byGuest.get(guest); }
  async save(booking: Booking) { this.byGuest.set(booking.guest, booking); }
}

class RecordingPayments implements PaymentGateway {
  readonly refunds: { bookingId: string; amountCents: number }[] = [];
  async refund(bookingId: string, amountCents: number) { this.refunds.push({ bookingId, amountCents }); }
}

export class BookingWorld extends World {
  readonly bookings = new InMemoryBookings();
  readonly payments = new RecordingPayments();
  readonly cancellations = new CancellationService(this.bookings, this.payments);
  readonly refundedCents = new Map<string, number>();

  constructor(options: IWorldOptions) {
    super(options);
  }
}

setWorldConstructor(BookingWorld);
```

```typescript
// features/step_definitions/cancellation.steps.ts
import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import type { BookingWorld } from "../support/world.js";

const toCents = (amount: number) => Math.round(amount * 100);

Given(
  "{word} has booked {int} nights at {float} USD per night, checking in at {string}",
  async function (this: BookingWorld, guest: string, nights: number, rate: number, checkIn: string) {
    await this.bookings.save({
      id: `bk-${guest.toLowerCase()}`,
      guest,
      checkIn: new Date(checkIn),
      nights,
      nightlyRateCents: toCents(rate),
      status: "confirmed",
    });
  },
);

When("{word} cancels at {string}", async function (this: BookingWorld, guest: string, at: string) {
  this.refundedCents.set(guest, await this.cancellations.cancel(guest, new Date(at)));
});

Then("{word} is refunded {float} USD", function (this: BookingWorld, guest: string, amount: number) {
  assert.equal(this.refundedCents.get(guest), toCents(amount));
});
```

Tres definiciones de pasos sirven a los cuatro ejemplos, y los ejemplos nuevos normalmente no necesitan código nuevo en absoluto. Los escenarios se saltan la interfaz a propósito. Un conjunto aparte y mucho más pequeño de pruebas de navegador verifica que el botón de cancelar llame a este servicio, manteniendo la suite en línea con la [Pirámide de pruebas](../pirámide-de-pruebas/).

## Cuándo usarlo

- Funciones con reglas de negocio que las personas podrían interpretar de forma distinta con razón: precios, elegibilidad, reembolsos, cumplimiento, flujos de trabajo.
- Equipos donde producto, pruebas y desarrollo son personas distintas que necesitan una definición de «terminado» compartida y verificable.
- Dominios con reglas regulatorias o contractuales, donde los ejemplos ejecutables sirven también de evidencia y documentación.
- Cuando los defectos resultan una y otra vez ser malentendidos y no errores de código.
- Sistemas de larga vida cuyo comportamiento debe seguir documentado conforme la gente llega y se va.

## Cuándo no usarlo

- Cuando ninguna persona del negocio va a participar en el descubrimiento. El Gherkin escrito solo por quienes desarrollan, solo para quienes desarrollan, es una forma más lenta de escribir pruebas unitarias.
- Para el comportamiento técnico sin significado de negocio, como las políticas de reintentos, la caché o los casos límite de análisis; las pruebas unitarias simples o las [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/) encajan mejor.
- Para combinaciones exhaustivas de entradas. Una docena de ejemplos ilustrativos aclaran una regla; doscientas filas en una tabla la oscurecen.
- Cuando cada escenario debe ejecutarse a través del navegador. Eso convierte la documentación viva en un [Cono de helado](../cono-de-helado/) lento e intermitente.
- En equipos diminutos donde la persona dueña del producto y quien desarrolla son la misma persona y las reglas son simples.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Expone los malentendidos antes de escribir el código | Requiere tiempo regular de las personas del negocio |
| Las especificaciones siguen siendo precisas porque se ejecutan | El pegamento de las definiciones de pasos es código extra que mantener |
| Legible para quienes no programan; sirve también de documentación | Los escenarios mal escritos (clics en la interfaz, detalle técnico) son frágiles e ilegibles |
| Fomenta el lenguaje del dominio en el código y en la conversación | Las herramientas pueden convertirse en el objetivo y reemplazar las conversaciones que debían apoyar |
| Da una definición de terminado clara y compartida | Los escenarios que se ejecutan a través de la interfaz son lentos e intermitentes |

La tensión central está entre la conversación y la automatización. El valor de BDD viene sobre todo del descubrimiento, de personas que discuten sobre un ejemplo concreto antes de que alguien escriba código. El coste viene sobre todo de la automatización: definiciones de pasos, entornos de prueba y mantenimiento de la suite. Los equipos que automatizan sin hablar pagan el coste y se pierden el valor. Los equipos que hablan sin automatizar obtienen la claridad una vez y ven cómo los ejemplos se alejan del código. Mantén pocos escenarios, declarativos y centrados en el negocio, y automatízalos por debajo de la interfaz.

## Notas de implementación

- **Escribe de forma declarativa.** «Cuando Ana cancela a las ...» describe la intención; «Cuando hago clic en el botón Cancelar» describe una interfaz que va a cambiar. Empuja la mecánica a las definiciones de pasos o a una capa de [Patrón Screenplay](../patrón-screenplay/) o de [Objeto de página](../objeto-de-página/).
- **Un comportamiento por escenario.** Un escenario con cinco pasos Cuando es un script, no una especificación.
- **Reinicia el estado en cada escenario.** Cucumber crea un mundo nuevo para cada escenario; mantenlo así y evita los fixtures compartidos.
- **Usa reglas y ejemplos, no muros de tablas.** La palabra clave `Rule` de Gherkin agrupa los ejemplos bajo la regla de negocio que ilustran.
- **Mantén delgado el pegamento.** Las definiciones de pasos traducen palabras a llamadas. La lógica en las definiciones de pasos es código de prueba sin pruebas.
- **Distingue las partes.** [Dado-cuando-entonces](../dado-cuando-entonces/) es un formato para un ejemplo; BDD es toda la práctica de descubrimiento, formulación y automatización. Puedes escribir pruebas unitarias con dado-cuando-entonces sin hacer BDD, y puedes hacer descubrimiento de BDD sin nada de Gherkin.

## Usos conocidos

- Dan North construyó JBehave, el primer framework de BDD, para Java.
- Cucumber, escrito originalmente en Ruby por Aslak Hellesøy, popularizó Gherkin y hoy tiene implementaciones oficiales para varios lenguajes, incluidos JavaScript y Java.
- behave (Python), Reqnroll y su predecesor SpecFlow (.NET) y Serenity BDD (Java) implementan el mismo modelo.
- RSpec y Jasmine tomaron prestado el vocabulario de BDD (`describe`, `it`, `should`), que sobrevive en la mayoría de los ejecutores de pruebas de JavaScript.

## Patrones relacionados

- [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/): el padre de BDD; TDD guía el diseño del código, BDD guía el acuerdo sobre el comportamiento.
- [Dado-cuando-entonces](../dado-cuando-entonces/): el formato de escenarios que usan la mayoría de los equipos de BDD.
- [Lenguaje ubicuo](../lenguaje-ubicuo/): el vocabulario compartido del dominio en el que deberían escribirse los escenarios.
- [Patrón Screenplay](../patrón-screenplay/): estructura la capa de automatización alrededor de actores y tareas.
- [Objeto de página](../objeto-de-página/): esconde la mecánica de la interfaz cuando los escenarios deben controlar una interfaz de usuario.
- [Pirámide de pruebas](../pirámide-de-pruebas/): mantiene la mayoría de los escenarios automatizados por debajo de la interfaz.
- [Objeto falso](../objeto-falso/): implementaciones funcionales y ligeras que permiten que los escenarios se ejecuten rápido.

## Referencias y lecturas adicionales

- Dan North, «Introducing BDD», publicado por primera vez en la revista *Better Software*, marzo de 2006. <https://dannorth.net/blog/introducing-bdd/>
- Gojko Adzic, *Specification by Example: How Successful Teams Deliver the Right Software*, Manning, 2011. <https://www.manning.com/books/specification-by-example>
- Matt Wynne y Aslak Hellesøy, con Steve Tooke, *The Cucumber Book: Behaviour-Driven Development for Testers and Developers*, 2.ª edición, Pragmatic Bookshelf, 2017. <https://pragprog.com/titles/hwcuc2/the-cucumber-book-second-edition/>
- John Ferguson Smart y Jan Molak, *BDD in Action*, 2.ª edición, Manning, 2023. <https://www.manning.com/books/bdd-in-action-second-edition>
- Martin Fowler, «GivenWhenThen», martinfowler.com, 2013. <https://martinfowler.com/bliki/GivenWhenThen.html>
- Martin Fowler, «SpecificationByExample», martinfowler.com. <https://martinfowler.com/bliki/SpecificationByExample.html>
- Cucumber, «Behaviour-Driven Development». <https://cucumber.io/docs/bdd/>
- Cucumber, «Gherkin Reference». <https://cucumber.io/docs/gherkin/reference/>
- Wikipedia, «Behavior-driven development». <https://en.wikipedia.org/wiki/Behavior-driven_development>
