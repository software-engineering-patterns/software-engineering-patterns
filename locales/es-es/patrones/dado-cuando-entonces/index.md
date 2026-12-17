---
title: Dado-cuando-entonces
slug: dado-cuando-entonces
category: testing
kind: pattern
summary: Describe cada comportamiento como un escenario con un contexto inicial, un evento y resultados esperados, escrito en el lenguaje del negocio para que las mismas oraciones sirvan como requisito, conversación y prueba.
aliases:
  - GWT
  - Escenario de Gherkin
  - Given-When-Then
  - Gherkin scenario
tags:
  - bdd
  - acceptance-testing
  - specification-by-example
  - test-structure
related:
  - desarrollo-guiado-por-el-comportamiento
  - preparar-actuar-afirmar
  - prueba-en-cuatro-fases
  - desarrollo-guiado-por-pruebas
  - patrón-screenplay
  - objeto-de-página
  - prueba-parametrizada
---
# Dado-cuando-entonces

## Resumen

Dado-cuando-entonces (GWT, por Given-When-Then) es una plantilla para escribir un solo ejemplo del comportamiento de un sistema: **dado** (Given) cierto contexto, **cuando** (When) ocurre un evento, **entonces** (Then) debería seguir cierto resultado. Surgió del [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/) como una forma de redactar criterios de aceptación que las personas del negocio pueden leer y quienes desarrollan pueden automatizar. Las tres cláusulas corresponden a las tres partes de una prueba, así que un escenario puede ser a la vez un requisito, un punto de partida para la conversación y una verificación ejecutable.

## También conocido como

GWT. Los equipos que usan Cucumber y herramientas parecidas suelen decir simplemente «un escenario» o «un escenario de Gherkin», por el lenguaje [Gherkin](https://cucumber.io/docs/gherkin/reference/) que formaliza las palabras clave.

## Intención

Capturar cada regla del sistema como un ejemplo concreto, redactado en el vocabulario del dominio, con una estructura fija que separe las precondiciones de la acción que dispara el comportamiento y del resultado observable, para que el ejemplo se pueda discutir antes de que exista el código y verificarse automáticamente después.

## Problema

Un negocio de suscripciones pide «mejoras de plan prorrateadas». El ticket dice: «Cuando un cliente mejora su plan a mitad del ciclo, cóbrale la diferencia prorrateada». Una desarrolladora lo implementa. Después empiezan las discusiones. Producto esperaba que el prorrateo fuera por día; ella lo hizo por segundo. Finanzas suponía que los cambios a un plan menor emitirían un crédito; el código no emite nada. Soporte quiere saber qué pasa cuando un cliente mejora su plan el último día del periodo. El ticket no respondía ninguna de estas preguntas, porque describía la regla en abstracto y nadie escribió un solo ejemplo.

Mientras tanto, las pruebas unitarias sí existen, y pasan. Se llaman `test_change_plan_2` y `handles upgrade`, construyen suscripciones con números mágicos, y nadie fuera de ingeniería las puede leer. Así que cuando la responsable de producto pregunta «¿cobramos bien si alguien mejora su plan el día 11?», la única respuesta honesta es «déjame comprobarlo».

La brecha está entre las personas que saben cuál debería ser la regla y los artefactos que demuestran cuál es. Los requisitos abstractos son ambiguos, y las pruebas técnicas son ilegibles para las personas que podrían resolver la ambigüedad.

## Contexto y fuerzas

- **Los ejemplos le ganan a las abstracciones.** «Mejorar de 10 $ a 40 $ el 11 de abril cuesta 20 $» resuelve preguntas que un párrafo de prosa deja abiertas.
- **Varios públicos deben leer lo mismo.** Quienes son dueños del producto, quienes prueban y quienes desarrollan necesitan una descripción compartida y sin ambigüedad.
- **Los requisitos se alejan del código.** Un documento escrito antes del desarrollo queda obsoleto tras el primer cambio; un ejemplo ejecutable falla cuando queda obsoleto.
- **El código de prueba tiene su propia estructura.** Quienes desarrollan ya separan la preparación, la acción y las verificaciones; la redacción de negocio debería corresponder a eso, no pelear con ello.
- **El lenguaje natural es impreciso.** La prosa libre invita a pasos vagos («Entonces funciona») que no se pueden automatizar o que esconden varios comportamientos en uno.
- **Las herramientas tienen un coste.** Una capa de lenguaje natural sobre las pruebas añade código de pegamento que hay que mantener.

## Solución

Escribe cada comportamiento como un escenario con tres cláusulas:

- **Dado** (Given) describe el contexto: el estado del mundo antes del comportamiento. Se escribe en pasado o presente («un cliente en el plan básico», «hoy es 11 de abril»). No describe acciones de la persona usuaria que forman parte del comportamiento que se discute.
- **Cuando** (When) describe el único evento o acción que dispara el comportamiento («el cliente mejora al plan pro»).
- **Entonces** (Then) describe los resultados observables que le importan al negocio («se le facturan 20 $», «su plan es pro»). Los resultados deberían ser cosas que una persona usuaria u otro sistema pudieran ver, no campos internos.

Las precondiciones o los resultados adicionales se encadenan con **Y** (And) o **Pero** (But). Cada escenario cubre un comportamiento con un solo Cuando. Un título encima del escenario nombra la regla que ilustra.

Los participantes son:

- **Escenario**: el texto de dado-cuando-entonces, escrito de forma colaborativa, a menudo en una conversación de los «tres amigos» entre producto, pruebas y desarrollo.
- **Definiciones de pasos** (o código de prueba simple): el pegamento que convierte cada cláusula en llamadas al sistema.
- **Mundo** (o contexto de prueba): el estado por escenario que construyen los pasos Dado, sobre el que actúa el paso Cuando y que inspeccionan los pasos Entonces.
- **Sistema bajo prueba**: el código del dominio, al que se llega mediante una API de servicio, un driver de interfaz como un [Objeto de página](../objeto-de-página/), o un actor del [Patrón Screenplay](../patrón-screenplay/).

Puedes usar el patrón con o sin una herramienta dedicada. En código de prueba simple, dado-cuando-entonces es simplemente [Preparar-actuar-afirmar](../preparar-actuar-afirmar/) con nombres de negocio. Con una herramienta como Cucumber, SpecFlow (ahora Reqnroll) o Behave, el escenario vive en un archivo de feature de texto plano y la herramienta asocia cada línea con una definición de paso.

## Estructura

```mermaid
flowchart LR
    S["Scenario text: Given / When / Then"] --> G["Given steps build the World"]
    G --> W["When step triggers one behavior"]
    W --> T["Then steps check observable outcomes"]
    T --> R["Pass or fail, reported per scenario"]
```

Un escenario se lee de arriba abajo. Los pasos Dado dejan el mundo en un estado conocido, el paso Cuando realiza exactamente una acción contra el sistema, y los pasos Entonces afirman sobre lo que cambió. El informe es por escenario, así que un fallo nombra la regla que se rompió («Mejorar a mitad de un periodo se prorratea») en lugar de una función.

## Ejemplo

Un servicio de facturación cambia el plan de un cliente y cobra la diferencia de precio prorrateada en las mejoras de plan. Recibe un reloj y un destino de facturas para que las pruebas puedan controlar ambos.

```typescript
export type PlanId = "basic" | "pro";

export const monthlyPriceCents: Record<PlanId, number> = { basic: 1_000, pro: 4_000 };

export interface Subscription {
  customerId: string;
  plan: PlanId;
  periodStart: Date;
  periodEnd: Date;
}

export interface Invoice {
  customerId: string;
  amountCents: number;
  description: string;
}

export class BillingService {
  constructor(
    private readonly now: () => Date,
    private readonly issueInvoice: (invoice: Invoice) => void,
  ) {}

  changePlan(subscription: Subscription, to: PlanId): Subscription {
    const difference = monthlyPriceCents[to] - monthlyPriceCents[subscription.plan];
    if (difference > 0) {
      const periodMs = subscription.periodEnd.getTime() - subscription.periodStart.getTime();
      const remainingMs = Math.max(0, subscription.periodEnd.getTime() - this.now().getTime());
      const amountCents = Math.round((difference * remainingMs) / periodMs);
      if (amountCents > 0) {
        this.issueInvoice({
          customerId: subscription.customerId,
          amountCents,
          description: `Prorated upgrade from ${subscription.plan} to ${to}`,
        });
      }
    }
    return { ...subscription, plan: to };
  }
}
```

La primera forma no necesita ninguna herramienta. Los nombres de las pruebas y las funciones auxiliares locales llevan el lenguaje de dado-cuando-entonces, y el cuerpo se lee como el escenario:

```typescript
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BillingService, type Invoice, type PlanId, type Subscription } from "./billing.js";

function givenCustomerOnPlanForApril(plan: PlanId): Subscription {
  return {
    customerId: "cus_42",
    plan,
    periodStart: new Date("2026-04-01T00:00:00Z"),
    periodEnd: new Date("2026-05-01T00:00:00Z"),
  };
}

function billingOn(isoDate: string) {
  const invoices: Invoice[] = [];
  const service = new BillingService(() => new Date(isoDate), (i) => invoices.push(i));
  return { service, invoices };
}

describe("Mid-cycle plan changes", () => {
  it("prorates an upgrade made part way through the period", () => {
    // Given a basic customer for April, and today is April 11
    const subscription = givenCustomerOnPlanForApril("basic");
    const { service, invoices } = billingOn("2026-04-11T00:00:00Z");

    // When they upgrade to pro
    const updated = service.changePlan(subscription, "pro");

    // Then they pay 20 of 30 days of the $30 difference, and are on pro
    assert.deepEqual(invoices.map((i) => i.amountCents), [2_000]);
    assert.equal(updated.plan, "pro");
  });

  it("issues no invoice for a downgrade", () => {
    // Given a pro customer for April, and today is April 11
    const subscription = givenCustomerOnPlanForApril("pro");
    const { service, invoices } = billingOn("2026-04-11T00:00:00Z");

    // When they downgrade to basic
    service.changePlan(subscription, "basic");

    // Then nothing is invoiced
    assert.equal(invoices.length, 0);
  });
});
```

La segunda forma pone los escenarios en un archivo de feature que una persona dueña del producto puede leer y editar. Esto es Gherkin:

```gherkin
Feature: Mid-cycle plan changes

  Scenario: Upgrading part way through a period is prorated
    Given a customer on the "basic" plan for April 2026
    And today is "2026-04-11"
    When the customer changes to the "pro" plan
    Then they are invoiced 2000 cents
    And their plan is "pro"

  Scenario: Downgrading is never invoiced
    Given a customer on the "pro" plan for April 2026
    And today is "2026-04-11"
    When the customer changes to the "basic" plan
    Then no invoice is issued
```

Las definiciones de pasos ligan cada línea con el código. Con Cucumber para JavaScript, una clase World personalizada guarda el estado por escenario:

```typescript
import assert from "node:assert/strict";
import { Given, When, Then, World, setWorldConstructor } from "@cucumber/cucumber";
import { BillingService, monthlyPriceCents, type Invoice, type PlanId, type Subscription } from "../../src/billing.js";

class BillingWorld extends World {
  subscription?: Subscription;
  today = new Date();
  invoices: Invoice[] = [];
}
setWorldConstructor(BillingWorld);

function toPlan(name: string): PlanId {
  if (!(name in monthlyPriceCents)) throw new Error(`Unknown plan in scenario: ${name}`);
  return name as PlanId;
}

Given("a customer on the {string} plan for April 2026", function (this: BillingWorld, plan: string) {
  this.subscription = {
    customerId: "cus_42",
    plan: toPlan(plan),
    periodStart: new Date("2026-04-01T00:00:00Z"),
    periodEnd: new Date("2026-05-01T00:00:00Z"),
  };
});

Given("today is {string}", function (this: BillingWorld, isoDate: string) {
  this.today = new Date(`${isoDate}T00:00:00Z`);
});

When("the customer changes to the {string} plan", function (this: BillingWorld, plan: string) {
  if (!this.subscription) throw new Error("No subscription in context; missing a Given step?");
  const service = new BillingService(() => this.today, (i) => this.invoices.push(i));
  this.subscription = service.changePlan(this.subscription, toPlan(plan));
});

Then("they are invoiced {int} cents", function (this: BillingWorld, cents: number) {
  assert.deepEqual(this.invoices.map((i) => i.amountCents), [cents]);
});

Then("their plan is {string}", function (this: BillingWorld, plan: string) {
  assert.equal(this.subscription?.plan, plan);
});

Then("no invoice is issued", function (this: BillingWorld) {
  assert.equal(this.invoices.length, 0);
});
```

Las definiciones de pasos usan `function` en lugar de funciones flecha a propósito: Cucumber liga `this` al World, y una función flecha no lo vería. Los pasos se reutilizan entre escenarios, así que una regla nueva («mejorar el último día no cuesta nada») a menudo es un escenario nuevo sin código nuevo.

## Cuándo usarlo

- Criterios de aceptación para historias de usuario, donde producto, pruebas y desarrollo necesitan ponerse de acuerdo en ejemplos concretos antes de empezar el trabajo.
- Reglas de negocio con muchos casos límite (precios, facturación, elegibilidad, calendarios) que se benefician de un catálogo de ejemplos con nombre.
- Documentación viva: cuando quieres que la especificación y la suite de regresión sean el mismo artefacto.
- Equipos que practican el [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/) o la especificación con ejemplos.
- Pruebas unitarias simples, como comentarios o nombres de pruebas, cuando quieres redacción del dominio sin ninguna herramienta.

## Cuándo no usarlo

- Pruebas unitarias de bajo nivel de código técnico (analizadores, cachés, estructuras de datos) que ninguna persona del negocio va a ver jamás. [Preparar-actuar-afirmar](../preparar-actuar-afirmar/) es más corto y no pierde nada.
- Cuando nadie fuera del equipo de desarrollo va a leer ni escribir los archivos de feature. Una capa de Gherkin entonces cuesta código de pegamento y no compra nada.
- Recorridos largos de usuario con muchas acciones. Varios pasos Cuando en un escenario normalmente significan varios comportamientos; divídelos, o prueba el recorrido de otra forma.
- Escenarios que necesitan tablas de datos grandes o entradas calculadas. Una [Prueba parametrizada](../prueba-parametrizada/) en código, o un Scenario Outline con una tabla de Examples corta, es más claro que docenas de escenarios casi idénticos.
- Como sustituto de la conversación. Escribir Gherkin a solas en un escritorio después de terminar el código produce scripts de prueba en español, no un entendimiento compartido.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los ejemplos concretos quitan la ambigüedad de los requisitos | El código de pegamento (definiciones de pasos) hay que escribirlo y mantenerlo |
| Legible para quienes no desarrollan, así que pueden revisar y corregir las reglas | El lenguaje natural invita a pasos vagos o a nivel de interfaz que son frágiles |
| Los escenarios sirven también como pruebas de regresión y documentación viva | Los archivos de feature y las definiciones de pasos pueden derivar en una segunda suite de pruebas más lenta |
| Los fallos se notifican por regla de negocio | La coincidencia por expresiones regulares o de otro tipo hace más difícil refactorizar los pasos que refactorizar el código |
| La misma estructura funciona en código sin ninguna herramienta | Los equipos a menudo adoptan la herramienta y se saltan la colaboración que le da valor |

La tensión central está entre el lenguaje compartido y el coste de ingeniería. Gherkin hace visible el comportamiento para las personas que no leen código, y esa visibilidad vale mucho cuando las reglas de negocio son sutiles y están en disputa. Cuesta una capa de traducción que quienes desarrollan deben mantener. Si los escenarios se escriben con el negocio y los lee el negocio, paga el coste. Si los escriben quienes desarrollan para quienes desarrollan, conserva el vocabulario de dado-cuando-entonces en los nombres de las pruebas y en los comentarios y sáltate la herramienta.

## Notas de implementación

- **Escribe de forma declarativa, no imperativa.** «Dado un cliente en el plan básico» sobrevive a un rediseño de la interfaz; «Dado que hago clic en Planes, Y hago clic en Básico, Y hago clic en Guardar» no. Mantén la mecánica de la interfaz dentro de las definiciones de pasos o de un [Objeto de página](../objeto-de-página/).
- **Un Cuando por escenario.** Si necesitas dos, probablemente tienes dos comportamientos. Un Dado puede describir acciones anteriores como ya hechas («Dado que el cliente ya mejoró su plan una vez este mes»).
- **Los pasos Entonces verifican resultados observables.** Afirma sobre facturas, mensajes y estado visible, no sobre campos privados o columnas de base de datos de las que el negocio nunca ha oído hablar.
- **Mantén independientes los escenarios.** Cada escenario construye su propio mundo con sus pasos Dado. El estado compartido entre escenarios causa fallos que dependen del orden; ver [Fixture nuevo](../fixture-nuevo/).
- **Usa Background con moderación.** El `Background` de Gherkin ejecuta pasos Dado comunes antes de cada escenario de un archivo. Uno largo esconde contexto que quien lee necesita.
- **Scenario Outlines para tablas pequeñas.** `Scenario Outline` con una tabla de `Examples` ejecuta un escenario por fila; úsalo para un puñado de filas ilustrativas, no para datos exhaustivos.
- **Mantén delgadas las definiciones de pasos.** Deberían traducir la redacción a llamadas al dominio, a funciones auxiliares de prueba o a una capa de [Screenplay](../patrón-screenplay/), no contener lógica propia.
- **Que se ejecuten rápido.** Liga la mayoría de los escenarios a la capa de servicios en lugar del navegador, para que se ejecuten en segundos y se queden en el build principal.

## Usos conocidos

- Dan North describió dado-cuando-entonces, desarrollado con Chris Matts, en «Introducing BDD», publicado por primera vez en la revista *Better Software* en 2006.
- Cucumber (Ruby, Java, JavaScript y otros lenguajes) define el lenguaje Gherkin con las palabras clave `Given`, `When`, `Then`, `And` y `But`, traducidas a docenas de idiomas.
- Behave para Python, Reqnroll (el sucesor de SpecFlow) para .NET y Behat para PHP ejecutan escenarios de Gherkin.
- Los bloques `describe`/`it` de RSpec y al estilo de Jest a menudo se escriben con redacción de dado-cuando-entonces en los nombres de contextos y ejemplos, sin una capa de Gherkin.

## Patrones relacionados

- [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/): la práctica que introdujo dado-cuando-entonces como su formato de escenarios.
- [Preparar-actuar-afirmar](../preparar-actuar-afirmar/): el equivalente orientado a quienes desarrollan; Dado corresponde a preparar, Cuando a actuar, Entonces a afirmar.
- [Prueba en cuatro fases](../prueba-en-cuatro-fases/): la formulación de xUnit que añade el desmontaje, que los frameworks de pasos ofrecen mediante hooks.
- [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/): los escenarios GWT a menudo impulsan el ciclo externo, con pruebas unitarias en el ciclo interno.
- [Patrón Screenplay](../patrón-screenplay/): una forma de estructurar el código detrás de los pasos alrededor de actores, tareas y preguntas.
- [Objeto de página](../objeto-de-página/): mantiene los detalles de la interfaz fuera de los escenarios cuando los pasos controlan un navegador.
- [Prueba parametrizada](../prueba-parametrizada/): la contraparte a nivel de código de un Scenario Outline.

## Referencias y lecturas adicionales

- Dan North, «Introducing BDD», *Better Software*, marzo de 2006. <https://dannorth.net/introducing-bdd/>
- Martin Fowler, «GivenWhenThen», martinfowler.com, 2013. <https://martinfowler.com/bliki/GivenWhenThen.html>
- Cucumber, «Gherkin Reference». <https://cucumber.io/docs/gherkin/reference/>
- Gojko Adzic, *Specification by Example: How Successful Teams Deliver the Right Software*, Manning, 2011.
- Matt Wynne y Aslak Hellesøy, *The Cucumber Book: Behaviour-Driven Development for Testers and Developers*, Pragmatic Bookshelf, 2012.
- John Ferguson Smart, *BDD in Action: Behavior-Driven Development for the Whole Software Lifecycle*, Manning, 2014.
- Wikipedia, «Behavior-driven development». <https://en.wikipedia.org/wiki/Behavior-driven_development>
- Wikipedia, «Given-When-Then». <https://en.wikipedia.org/wiki/Given-When-Then>
