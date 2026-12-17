---
title: Patrón Screenplay
slug: patrón-screenplay
category: testing
kind: pattern
summary: Modela las pruebas de aceptación automatizadas como actores que usan habilidades para realizar tareas y hacer preguntas, para que las pruebas describan los objetivos de las personas usuarias y escalen más allá de los objetos de página.
aliases:
  - Screenplay
  - Patrón Journey
  - Screenplay Pattern
  - Journey Pattern
tags:
  - acceptance-testing
  - test-automation
  - bdd
  - ui-testing
related:
  - objeto-de-página
  - desarrollo-guiado-por-el-comportamiento
  - dado-cuando-entonces
  - comando
  - principio-de-responsabilidad-única
  - principio-abierto-cerrado
  - composición-sobre-herencia
  - aserción-personalizada
---
# Patrón Screenplay

## Resumen

El patrón Screenplay estructura las [pruebas de aceptación](https://en.wikipedia.org/wiki/Acceptance_testing) automatizadas alrededor de las personas que usan el sistema. Un **actor** tiene **habilidades** (navegar por la web, llamar a una API), realiza **tareas** hechas de **interacciones** más pequeñas y hace **preguntas** sobre el estado del sistema. Cada una de estas piezas es un objeto pequeño con un solo propósito, así que las pruebas se leen como una descripción de lo que las personas usuarias intentan lograr, y el comportamiento nuevo se añade escribiendo clases pequeñas nuevas en lugar de hacer crecer las existentes.

## También conocido como

Screenplay. Las primeras versiones se llamaban patrón Journey, como en el artículo de 2016 «Page Objects Refactored: SOLID Steps to the Screenplay/Journey Pattern». El modelo subyacente se presentó primero como «Roles, Goals, Tasks, Actions».

## Intención

Mantener legibles y mantenibles las suites grandes de pruebas de aceptación modelando quién hace qué y por qué, separando los objetivos de las personas usuarias (tareas) de la mecánica de interactuar con una interfaz particular (interacciones y habilidades).

## Problema

Una empresa minorista tiene 400 pruebas de navegador para su tienda y su back office, organizadas con el patrón [Objeto de página](../objeto-de-página/). En tres años han pasado algunas cosas.

`CheckoutPage` creció a 90 métodos. Algunos son acciones individuales (`clickPlaceOrder`), otros son flujos completos (`checkoutAsGuestWithExpressShippingAndGiftWrap`), y otros son parches para una sola prueba. Cada equipo le añade cosas, los conflictos de merge son rutina, y nadie está seguro de qué métodos se siguen usando. La clase no tiene una sola razón para cambiar: cambia cuando cambia el marcado, cuando cambia un flujo y cuando alguien necesita una combinación nueva.

Las pruebas que involucran a dos personas son incómodas. «Una encargada de tienda crea un cupón y después un cliente lo aplica» obliga a la prueba a hacer malabares con dos contextos de navegador y un cliente de la API de administración, y los objetos de página no tienen idea de quién está actuando. Preparar el cupón mediante la interfaz del back office tarda 20 segundos; llamar a la API de administración tardaría 50 milisegundos, pero los objetos de página solo saben controlar páginas, así que las llamadas a la API terminan como funciones auxiliares improvisadas desperdigadas por los archivos de pruebas.

Las pruebas mismas se leen como secuencias de operaciones sobre páginas. Quienes revisan pueden ver que alguien hizo clic en «Aplicar», pero no qué objetivo expresa el escenario ni qué persona usuaria está involucrada. La jerarquía de objetos de página describe la estructura de la interfaz de usuario; lo que la prueba necesita describir es el comportamiento de las personas que la usan.

## Contexto y fuerzas

- **Las suites crecen.** Cientos de escenarios de muchos equipos necesitan una organización que escale sin clases dios centrales.
- **Las personas usuarias tienen objetivos, las interfaces tienen widgets.** Los objetivos («comprar una taza con un cupón») son estables; la forma de lograrlos en pantalla cambia.
- **Los escenarios involucran a varias personas y canales.** Clientes, encargados y agentes de soporte interactúan mediante la web, aplicaciones móviles y APIs en un mismo escenario.
- **La preparación debería usar el canal más rápido.** La misma tarea se puede realizar mediante la interfaz cuando es lo que se prueba y mediante una API cuando solo es preparación.
- **La legibilidad les importa a quienes no desarrollan.** El [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/) (BDD) depende de pruebas que las personas del negocio puedan seguir.
- **Más abstracción cuesta más.** Screenplay introduce más clases y más pequeñas, y un equipo tiene que aprender su vocabulario.

## Solución

Modela la prueba como un guion (screenplay), con estos participantes:

- **Actor**: una persona o un sistema externo que cumple un papel en el escenario, como «Morgan, la encargada de tienda» o «Pat, el cliente». Los actores son lo único a lo que las pruebas se dirigen directamente.
- **Habilidad**: lo que le permite a un actor interactuar con el sistema, envolviendo una biblioteca cliente: `BrowseTheWeb` guarda una página de navegador, `CallAnApi` guarda un cliente HTTP y credenciales. Las habilidades le dan capacidades al actor sin que el actor conozca los detalles de implementación.
- **Interacción**: una acción de bajo nivel mediante una habilidad, como navegar a una URL, hacer clic en un botón, escribir texto o enviar una solicitud POST.
- **Tarea**: una actividad a nivel de negocio compuesta de interacciones y otras tareas, como «añadir dos tazas al carrito» o «aplicar el cupón SPRING10». Las tareas se nombran según objetivos y no saben nada de quién las realiza.
- **Pregunta**: obtiene información sobre el estado del sistema tal como lo ve un actor, como el total del carrito o el estado de un pedido. Las pruebas hacen aserciones sobre las respuestas.

El actor realiza actividades con `attemptsTo(...)` y obtiene información respondiendo preguntas. Las tareas y las interacciones son pequeños objetos [Comando](../comando/): cada uno hace una cosa, tiene una descripción legible y se puede componer en tareas más grandes. Como cada clase tiene un solo trabajo, el diseño sigue el [Principio de responsabilidad única](../principio-de-responsabilidad-única/), y como el comportamiento nuevo llega como nuevas clases de tareas o preguntas, sigue el [Principio abierto-cerrado](../principio-abierto-cerrado/). Los actores ganan comportamiento mediante habilidades y composición, una aplicación de [Composición sobre herencia](../composición-sobre-herencia/).

En qué se distingue del patrón [Objeto de página](../objeto-de-página/): los objetos de página organizan el código de prueba según la estructura de la interfaz de usuario, mientras que Screenplay lo organiza según los actores y sus objetivos. Los dos no son excluyentes. Muchos códigos con Screenplay conservan pequeños módulos parecidos a objetos de página (o «targets») que guardan los localizadores, y las interacciones los usan. Lo que cambia es dónde viven los flujos: en las tareas, no en las páginas.

## Estructura

```mermaid
classDiagram
    class Actor {
        +name
        +whoCan(abilities)
        +attemptsTo(activities)
        +answer(question)
    }
    class Ability
    class BrowseTheWeb
    class CallAnApi
    class Performable {
        <<interface>>
        +performAs(actor)
    }
    class Task
    class Interaction
    class Question {
        <<interface>>
        +answeredBy(actor)
    }
    Ability <|-- BrowseTheWeb
    Ability <|-- CallAnApi
    Performable <|.. Task
    Performable <|.. Interaction
    Actor o-- Ability : has
    Actor ..> Performable : attemptsTo
    Actor ..> Question : answers
    Task o-- Performable : composed of
    Interaction ..> Ability : uses
    Question ..> Ability : uses
```

Una prueba crea actores y les da habilidades. Después le pide a cada actor que intente tareas. Las tareas se expanden en interacciones, y solo las interacciones y las preguntas llegan a las habilidades para tocar el navegador o la API. Por último, la prueba les hace preguntas a los actores y afirma sobre las respuestas. Cada flecha es una dependencia estrecha, que es por lo que las piezas se mantienen pequeñas.

## Ejemplo

Este es un núcleo de Screenplay deliberadamente pequeño en TypeScript, suficiente para mostrar las piezas en movimiento. En la práctica probablemente usarías una biblioteca como Serenity/JS, que ofrece los mismos conceptos con informes, muchas interacciones integradas e integraciones.

```typescript
// screenplay/core.ts
export interface Performable {
  performAs(actor: Actor): Promise<void>;
  toString(): string;
}

export interface Question<T> {
  answeredBy(actor: Actor): Promise<T>;
  toString(): string;
}

type AbilityClass<A> = abstract new (...args: never[]) => A;

export class Actor {
  private readonly abilities = new Map<Function, object>();

  constructor(readonly name: string, private readonly log: (line: string) => void = () => {}) {}

  whoCan(...abilities: object[]): this {
    for (const ability of abilities) this.abilities.set(ability.constructor, ability);
    return this;
  }

  abilityTo<A>(type: AbilityClass<A>): A {
    const ability = this.abilities.get(type);
    if (!ability) throw new Error(`${this.name} lacks the ability ${type.name}`);
    return ability as A;
  }

  async attemptsTo(...activities: Performable[]): Promise<void> {
    for (const activity of activities) {
      this.log(`${this.name} ${activity}`);
      await activity.performAs(this);
    }
  }

  answer<T>(question: Question<T>): Promise<T> {
    return question.answeredBy(this);
  }
}

export const task = (description: string, ...steps: Performable[]): Performable => ({
  performAs: (actor) => actor.attemptsTo(...steps),
  toString: () => description,
});
```

Las habilidades envuelven las bibliotecas cliente. Las interacciones son las únicas actividades ejecutables que las usan.

```typescript
// screenplay/abilities.ts
import type { Locator, Page } from "@playwright/test";
import type { Actor, Performable } from "./core";

export class BrowseTheWeb {
  private constructor(readonly page: Page) {}
  static using(page: Page) { return new BrowseTheWeb(page); }
}

export class CallAnApi {
  private constructor(private readonly baseUrl: string, private readonly token: string) {}
  static at(baseUrl: string, token: string) { return new CallAnApi(baseUrl, token); }

  async send<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const response = await fetch(new URL(path, this.baseUrl), {
      method,
      headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path} failed with ${response.status}`);
    return (await response.json()) as T;
  }
}

// A target names a UI element and knows how to find it on a page.
export interface Target { description: string; locate(page: Page): Locator }
export const target = (description: string, locate: (page: Page) => Locator): Target => ({ description, locate });

export const Navigate = {
  to: (path: string): Performable => ({
    performAs: async (actor: Actor) => { await actor.abilityTo(BrowseTheWeb).page.goto(path); },
    toString: () => `navigates to ${path}`,
  }),
};

export const Click = {
  on: (t: Target): Performable => ({
    performAs: async (actor) => { await t.locate(actor.abilityTo(BrowseTheWeb).page).click(); },
    toString: () => `clicks on ${t.description}`,
  }),
};

export const Enter = {
  theValue: (value: string) => ({
    into: (t: Target): Performable => ({
      performAs: async (actor) => { await t.locate(actor.abilityTo(BrowseTheWeb).page).fill(value); },
      toString: () => `enters "${value}" into ${t.description}`,
    }),
  }),
};
```

Las tareas y las preguntas hablan el lenguaje de la tienda. Fíjate en que `CreateCoupon` usa la API porque, en esta suite, crear el cupón es preparación y no el comportamiento que se prueba.

```typescript
// store/tasks.ts
import { BrowseTheWeb, CallAnApi, Click, Enter, Navigate, target } from "../screenplay/abilities";
import { task, type Performable, type Question } from "../screenplay/core";

const Product = {
  quantity: target("the quantity field", (p) => p.getByLabel("Quantity")),
  addToCart: target("the Add to cart button", (p) => p.getByRole("button", { name: "Add to cart" })),
};
const Cart = {
  couponField: target("the coupon field", (p) => p.getByLabel("Coupon code")),
  applyCoupon: target("the Apply coupon button", (p) => p.getByRole("button", { name: "Apply coupon" })),
  total: target("the cart total", (p) => p.getByTestId("cart-total")),
};

export const AddToCart = {
  item: (sku: string, quantity = 1): Performable =>
    task(`adds ${quantity} x ${sku} to the cart`,
      Navigate.to(`/products/${sku}`),
      Enter.theValue(String(quantity)).into(Product.quantity),
      Click.on(Product.addToCart)),
};

export const ApplyCoupon = {
  withCode: (code: string): Performable =>
    task(`applies coupon ${code}`,
      Navigate.to("/cart"),
      Enter.theValue(code).into(Cart.couponField),
      Click.on(Cart.applyCoupon)),
};

export const CreateCoupon = {
  called: (code: string, percentOff: number): Performable => ({
    performAs: async (actor) => {
      await actor.abilityTo(CallAnApi).send("POST", "/api/admin/coupons", { code, percentOff });
    },
    toString: () => `creates coupon ${code} for ${percentOff}% off`,
  }),
};

export const TheCartTotal: Question<string> = {
  answeredBy: async (actor) =>
    (await Cart.total.locate(actor.abilityTo(BrowseTheWeb).page).innerText()).trim(),
  toString: () => "the cart total",
};
```

La prueba reparte dos actores, le da a cada uno las habilidades que necesita su papel, y se lee como el escenario que describiría una persona dueña del producto. `expect.poll` de Playwright reintenta la pregunta hasta que la página se asienta.

```typescript
// e2e/coupons.spec.ts
import { expect, test } from "@playwright/test";
import { Actor } from "../screenplay/core";
import { BrowseTheWeb, CallAnApi } from "../screenplay/abilities";
import { AddToCart, ApplyCoupon, CreateCoupon, TheCartTotal } from "../store/tasks";
import { ADMIN_TOKEN, BASE_URL } from "./config";

test("a coupon created by a manager discounts a customer's cart", async ({ page }) => {
  const morgan = new Actor("Morgan the store manager", console.log)
    .whoCan(CallAnApi.at(BASE_URL, ADMIN_TOKEN));
  const pat = new Actor("Pat the customer", console.log)
    .whoCan(BrowseTheWeb.using(page));

  await morgan.attemptsTo(CreateCoupon.called("SPRING10", 10));

  await pat.attemptsTo(
    AddToCart.item("MUG-01", 2),
    ApplyCoupon.withCode("SPRING10"),
  );

  await expect.poll(() => pat.answer(TheCartTotal)).toBe("$27.00");
});
```

El log se lee como una narración: «Morgan the store manager creates coupon SPRING10 for 10% off», «Pat the customer adds 2 x MUG-01 to the cart», «Pat the customer applies coupon SPRING10». Los frameworks al estilo Serenity convierten exactamente esta información en informes de documentación viva.

Si el campo del cupón se mueve, cambia un solo target. Si el negocio quiere probar la creación de cupones mediante la interfaz del back office, escribes una segunda implementación de `CreateCoupon` que usa `BrowseTheWeb`, y `morgan` recibe esa habilidad. Ninguna clase existente crece.

## Cuándo usarlo

- Suites grandes de pruebas de aceptación, mantenidas por varios equipos, donde los objetos de página se inflaron y es difícil hacerse cargo de ellos.
- Escenarios con varios actores (cliente y agente de soporte, comprador y vendedor) o varios canales (web, móvil, API) en la misma prueba.
- Prácticas de BDD, donde los escenarios escritos en forma de [Dado-cuando-entonces](../dado-cuando-entonces/) deberían corresponder limpiamente a código nombrado según los objetivos de las personas usuarias.
- Suites que necesitan una preparación rápida mediante APIs y una verificación realista mediante la interfaz, elegidas por escenario.
- Documentación viva: quieres informes de pruebas que describan lo que hicieron las personas usuarias, paso a paso.

## Cuándo no usarlo

- Suites pequeñas con unas cuantas docenas de pruebas de interfaz y un solo rol de usuario; los objetos de página bien factorizados son más simples.
- Pruebas unitarias y de componentes. Screenplay añade una estructura que solo se paga en las pruebas de extremo a extremo y de aceptación.
- Equipos nuevos en la automatización de pruebas que todavía no han sentido el dolor de la expansión de los objetos de página; aprender un vocabulario nuevo al mismo tiempo que lo básico es mucho.
- Scripts de automatización desechables o exploratorios donde el mantenimiento a largo plazo no preocupa.
- Cuando el equipo no va a mantener la disciplina de tareas pequeñas con un solo propósito; Screenplay con tareas dios es lo mismo que objetos de página con pasos extra.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las pruebas se leen como objetivos de las personas usuarias, con un log narrativo natural | Más clases y conceptos que los objetos de página |
| Clases pequeñas con un solo propósito que rara vez generan conflictos | Curva de aprendizaje más empinada; hay que enseñar el vocabulario |
| Los múltiples actores y canales son de primera clase | Navegar muchos archivos pequeños puede sentirse indirecto |
| El comportamiento nuevo significa clases nuevas, no más grandes | Es fácil sobrediseñarlo para suites pequeñas |
| Las tareas pueden cambiar de canal (interfaz o API) sin cambiar las pruebas | Los frameworks difieren en los detalles de su API, así que el conocimiento no se transfiere del todo |

La tensión central es estructura frente a ceremonia. Screenplay compra escalabilidad dividiendo el código de prueba en muchas piezas diminutas y componibles, y eso solo se paga cuando la suite es lo bastante grande para que los objetos de página duelan. Adóptalo cuando puedas señalar un dolor concreto (objetos de página inflados, escenarios con varios actores, flujos duplicados), e introdúcelo de forma incremental: escenarios nuevos al estilo Screenplay, con los objetos de página existentes envueltos como targets o interacciones, en lugar de una reescritura de golpe.

## Notas de implementación

- **Nombra las tareas según objetivos.** «Aplicar el cupón SPRING10» en lugar de «rellenar el campo del cupón y hacer clic en el botón». Las interacciones describen la mecánica; las tareas describen la intención.
- **Mantén las tareas libres de aserciones.** Las preguntas devuelven respuestas; las pruebas deciden qué esperar. Algunos frameworks ofrecen una interacción `Ensure` para aserciones dentro del flujo, lo cual está bien siempre que las tareas mismas sigan sin aserciones.
- **Dales a los actores solo las habilidades que necesitan.** Un actor cliente sin `CallAnApi` no puede saltarse por accidente la interfaz que el escenario debería probar.
- **Haz precisas las descripciones.** El `toString` de cada actividad pasa a ser el informe; las descripciones equivocadas son peores que ninguna.
- **Gestiona la espera en las interacciones y las preguntas.** Reintenta las preguntas (como con `expect.poll`) o incorpora la espera en las interacciones para que las tareas sigan siendo síncronas en espíritu.
- **Reutiliza el conocimiento de las páginas como targets.** Los localizadores pueden vivir en módulos pequeños parecidos a objetos de página. Eso es un [Objeto de página](../objeto-de-página/) reducido a su núcleo útil.
- **Usa las preguntas con matchers personalizados.** Una [Aserción personalizada](../aserción-personalizada/) sobre la respuesta de una pregunta mantiene la verificación tan legible como las tareas.
- **Prefiere un framework establecido.** Serenity BDD (Java) y Serenity/JS (TypeScript) añaden informes, paralelismo y muchas interacciones ya hechas; un núcleo hecho a mano está bien para aprender o para necesidades muy pequeñas.

## Usos conocidos

- Serenity BDD añadió soporte nativo de Screenplay para Java en 2015, lo que hizo ampliamente conocido el patrón.
- Serenity/JS implementa el patrón para JavaScript y TypeScript, con integraciones para Playwright, WebdriverIO, Cucumber y otros ejecutores.
- Boa Constrictor, iniciado por Andrew Knight, es una implementación del patrón Screenplay para .NET.
- ScreenPy, iniciado por Perry Goy, es una implementación del patrón para Python.

## Patrones relacionados

- [Objeto de página](../objeto-de-página/): organiza según la estructura de la interfaz; Screenplay organiza según actores y objetivos y a menudo reutiliza los objetos de página como targets.
- [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/): la práctica cuyos escenarios implementan con más frecuencia las pruebas de Screenplay.
- [Dado-cuando-entonces](../dado-cuando-entonces/): el formato de escenarios que corresponde a las tareas de preparación, la acción que se prueba y las preguntas.
- [Comando](../comando/): las tareas y las interacciones son comandos con una descripción legible.
- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): el principio que motivó dividir los objetos de página en tareas, interacciones y preguntas.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el comportamiento nuevo llega como clases nuevas en lugar de ediciones a las existentes.
- [Composición sobre herencia](../composición-sobre-herencia/): los actores ganan capacidades mediante habilidades en lugar de clases base.
- [Aserción personalizada](../aserción-personalizada/): verificaciones legibles sobre las respuestas a las preguntas.

## Referencias y lecturas adicionales

- Andy Palmer, Antony Marcano, Jan Molak y John Ferguson Smart, «Beyond Page Objects: Next Generation Test Automation with Serenity and the Screenplay Pattern», InfoQ, 2016. <https://www.infoq.com/articles/Beyond-Page-Objects-Test-Automation-Serenity-Screenplay/>
- Antony Marcano, Andy Palmer, John Ferguson Smart y Jan Molak, «Page Objects Refactored: SOLID Steps to the Screenplay/Journey Pattern», DZone, 2016.
- Manual de Serenity/JS, «Screenplay Pattern», que incluye una historia del patrón. <https://serenity-js.org/handbook/design/screenplay-pattern/>
- Documentación de Serenity BDD, «Screenplay Fundamentals». <https://serenity-bdd.github.io/docs/screenplay/screenplay_fundamentals>
- John Ferguson Smart, *BDD in Action: Behavior-Driven Development for the Whole Software Lifecycle*, 2.ª edición, Manning, 2023. <https://www.manning.com/books/bdd-in-action-second-edition>
- Martin Fowler, «PageObject», martinfowler.com, 2013. <https://martinfowler.com/bliki/PageObject.html>
- Wikipedia, «Behavior-driven development». <https://en.wikipedia.org/wiki/Behavior-driven_development>
