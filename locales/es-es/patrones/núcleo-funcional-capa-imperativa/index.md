---
title: Núcleo funcional, capa imperativa
slug: núcleo-funcional-capa-imperativa
category: functional
kind: pattern
summary: Pon las decisiones en funciones puras sobre valores simples y empuja toda la E/S a una capa externa delgada que reúne las entradas, llama al núcleo y lleva a cabo sus resultados.
aliases:
  - Sándwich impuro-puro-impuro
  - Núcleo puro
  - Capa con efectos
  - Functional Core
  - Imperative Shell
  - Impureim Sandwich
  - Pure Core
  - Effectful Shell
tags:
  - architecture
  - purity
  - testability
  - side-effects
related:
  - función-pura
  - objeto-humilde
  - arquitectura-hexagonal
  - mónada-libre
  - tagless-final
  - objeto-inmutable
  - separación-de-comandos-y-consultas
  - reductor
---
# Núcleo funcional, capa imperativa

## Resumen

Divide una funcionalidad en dos capas. El núcleo funcional es un conjunto de [funciones puras](https://en.wikipedia.org/wiki/Pure_function) que reciben datos simples, toman cada decisión y devuelven datos simples que describen lo que debería pasar. La capa imperativa es una capa delgada que lee el reloj, la base de datos y la red, llama al núcleo y luego realiza las acciones que devolvió el núcleo. Casi toda la lógica y casi todas las pruebas viven en el núcleo; la capa tiene pocas ramas y se cubre con un puñado de pruebas de integración.

## También conocido como

Sándwich impuro-puro-impuro (impureim sandwich, el nombre de Mark Seemann para la forma: lectura impura, decisión pura, escritura impura). Núcleo puro (pure core), capa con efectos (effectful shell).

## Intención

Hacer que la parte del sistema que contiene las decisiones interesantes sea trivial de probar y fácil de razonar, manteniéndola libre de [efectos secundarios](https://en.wikipedia.org/wiki/Side_effect_(computer_science)), y confinar los efectos a una pequeña capa externa que casi no tiene lógica propia.

## Problema

Un servicio de suscripciones renueva los planes de los clientes cada noche. El proceso de renovación, tal como se escribió al principio, recorre las suscripciones que vencen hoy y, para cada una, lee de la base de datos el método de pago del cliente, revisa si la tarjeta expiró, llama a `Date.now()` para calcular los periodos de gracia, cobra la tarjeta mediante la pasarela de pagos, actualiza la fila de la suscripción y envía un correo. Las reglas han crecido: los planes anuales tienen un periodo de gracia de 7 días, los mensuales de 3 días, un cobro fallido se reintenta el día 1 y el día 3, y una tercera falla cancela el plan.

Probar que «un plan mensual cuya tarjeta falló dos veces, ahora en el día 3 de gracia, se cancela» requiere una base de datos sembrada con las filas correctas, una pasarela de pagos simulada configurada para fallar, un reloj falso y un espía de correos, todo configurado en el orden correcto. Cada prueba son cincuenta líneas de preparación para una línea de aserción. Las pruebas son lentas, así que las personas desarrolladoras las ejecutan rara vez, y se rompen cada vez que cambia el SQL aunque la regla de negocio no haya cambiado.

Las reglas y la plomería están enredadas. No puedes probar una sin la otra.

## Contexto y fuerzas

- **Las reglas de negocio cambian seguido y merecen muchas pruebas rápidas.** Los periodos de gracia y los calendarios de reintentos son donde están los errores.
- **La E/S es lenta, inestable y difícil de simular.** Las bases de datos, las pasarelas y los relojes hacen las pruebas lentas y no deterministas.
- **Los mocks acoplan las pruebas a la implementación.** Verificar que «se llamó a `charge` una vez, luego a `update`» se rompe cuando reordenas llamadas inofensivas.
- **Algunas decisiones necesitan datos que solo obtienes a la mitad.** El resultado de un cobro determina el siguiente paso, lo que presiona contra una secuencia estricta de leer, decidir, escribir.
- **A las personas desarrolladoras les gusta escribir el código de arriba abajo.** Intercalar lecturas, decisiones y escrituras es el primer borrador natural.
- **La pureza en un lenguaje que no la hace cumplir** depende de la disciplina: TypeScript permitirá que una función del «núcleo» llame a `fetch`.

## Solución

Reestructura cada operación en tres pasos:

1. **Reunir** (capa): lee todo lo que necesita la decisión: filas de la base de datos, la hora actual, la configuración. Conviértelo en valores simples e inmutables.
2. **Decidir** (núcleo): llama a funciones puras con esos valores. Devuelven un resultado que describe el desenlace, a menudo una lista de comandos como «cobra esta tarjeta», «marca esta suscripción como vencida», «envía este correo».
3. **Actuar** (capa): lleva a cabo los comandos descritos, en orden, contra el mundo real.

Cuando una decisión depende del resultado de una acción (cobrar primero y luego decidir según el éxito), repite el sándwich: la capa realiza el cobro y luego le pasa el resultado a otra función pura. El núcleo nunca llama a la capa. Las dependencias apuntan hacia adentro, como en la [Arquitectura hexagonal](../arquitectura-hexagonal/), pero el núcleo ni siquiera llama a puertos: devuelve valores.

Los participantes son:

- **Funciones del núcleo**: puras, deterministas, síncronas. Las entradas y las salidas son datos simples, idealmente siguiendo el patrón [Objeto inmutable](../objeto-inmutable/).
- **Valores de decisión**: los datos que devuelve el núcleo, a menudo una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) de comandos o eventos.
- **Capa**: el código que habla con el mundo exterior. Tiene la menor cantidad posible de condicionales, idealmente ninguno más allá de despachar según los valores de decisión.
- **Raíz de composición**: donde la capa se conecta a la infraestructura real, como un manejador HTTP, un proceso programado o un punto de entrada de línea de comandos.

Gary Bernhardt, que le puso nombre al patrón, trazó la línea de forma simple: el núcleo tiene muchos caminos y ninguna dependencia, así que lo pruebas unitariamente a fondo; la capa tiene muchas dependencias y pocos caminos, así que la pruebas con integración de forma ligera.

## Estructura

```mermaid
flowchart LR
    subgraph Shell[Imperative shell]
        R[Read: DB, clock, config]
        A[Act: charge, update, email]
    end
    subgraph Core[Functional core]
        D[planRenewal: pure function]
    end
    R -->|plain values| D
    D -->|list of actions| A
    A -->|charge outcome| D2[applyChargeResult: pure function]
    D2 -->|more actions| A
```

Los datos fluyen en una dirección por sándwich. La capa lee, le entrega valores al núcleo y ejecuta lo que devuelve. Un segundo sándwich, más pequeño, maneja el resultado del cobro. Nada en la caja `Core` importa nada de la caja `Shell`.

## Ejemplo

El núcleo guarda las reglas de renovación. Recibe una instantánea de una suscripción y la hora actual y devuelve una decisión.

```typescript
// ---- Functional core: no imports from infrastructure, no Date.now(), no await.

type Plan = "monthly" | "annual";

interface Subscription {
  readonly id: string;
  readonly customerEmail: string;
  readonly plan: Plan;
  readonly priceCents: number;
  readonly renewsAt: Date;
  readonly failedAttempts: number;
  readonly cardExpiresAt: Date;
}

type Action =
  | { readonly type: "charge"; readonly subscriptionId: string; readonly amountCents: number }
  | { readonly type: "markPastDue"; readonly subscriptionId: string; readonly failedAttempts: number }
  | { readonly type: "cancel"; readonly subscriptionId: string; readonly reason: string }
  | { readonly type: "renew"; readonly subscriptionId: string; readonly nextRenewal: Date }
  | { readonly type: "email"; readonly to: string; readonly template: "card-expired" | "payment-failed" | "canceled" | "renewed" };

const DAY_MS = 86_400_000;
const GRACE_DAYS: Record<Plan, number> = { monthly: 3, annual: 7 };
const MAX_ATTEMPTS = 3;

export function planRenewal(sub: Subscription, now: Date): Action[] {
  if (now < sub.renewsAt) return [];

  const daysOverdue = Math.floor((now.getTime() - sub.renewsAt.getTime()) / DAY_MS);
  if (daysOverdue > GRACE_DAYS[sub.plan] || sub.failedAttempts >= MAX_ATTEMPTS) {
    return [
      { type: "cancel", subscriptionId: sub.id, reason: "payment not received within grace period" },
      { type: "email", to: sub.customerEmail, template: "canceled" },
    ];
  }
  if (sub.cardExpiresAt <= now) {
    return [{ type: "email", to: sub.customerEmail, template: "card-expired" }];
  }
  return [{ type: "charge", subscriptionId: sub.id, amountCents: sub.priceCents }];
}

export function applyChargeResult(sub: Subscription, succeeded: boolean): Action[] {
  if (succeeded) {
    const months = sub.plan === "annual" ? 12 : 1;
    const next = new Date(sub.renewsAt);
    next.setUTCMonth(next.getUTCMonth() + months);
    return [
      { type: "renew", subscriptionId: sub.id, nextRenewal: next },
      { type: "email", to: sub.customerEmail, template: "renewed" },
    ];
  }
  return [
    { type: "markPastDue", subscriptionId: sub.id, failedAttempts: sub.failedAttempts + 1 },
    { type: "email", to: sub.customerEmail, template: "payment-failed" },
  ];
}
```

La capa es aburrida a propósito. Lee, llama al núcleo y despacha las acciones.

```typescript
// ---- Imperative shell: all I/O lives here.

interface SubscriptionStore {
  dueOnOrBefore(date: Date): Promise<Subscription[]>;
  renew(id: string, nextRenewal: Date): Promise<void>;
  markPastDue(id: string, failedAttempts: number): Promise<void>;
  cancel(id: string, reason: string): Promise<void>;
}
interface PaymentGateway { charge(subscriptionId: string, amountCents: number): Promise<{ ok: boolean }> }
interface Mailer { send(to: string, template: string): Promise<void> }

export async function runNightlyRenewals(
  store: SubscriptionStore,
  payments: PaymentGateway,
  mailer: Mailer,
  clock: () => Date = () => new Date(),
): Promise<void> {
  const now = clock();
  for (const sub of await store.dueOnOrBefore(now)) {
    for (const action of planRenewal(sub, now)) {
      if (action.type === "charge") {
        const { ok } = await payments.charge(action.subscriptionId, action.amountCents);
        for (const followUp of applyChargeResult(sub, ok)) await perform(followUp);
      } else {
        await perform(action);
      }
    }
  }

  async function perform(action: Action): Promise<void> {
    switch (action.type) {
      case "renew": return store.renew(action.subscriptionId, action.nextRenewal);
      case "markPastDue": return store.markPastDue(action.subscriptionId, action.failedAttempts);
      case "cancel": return store.cancel(action.subscriptionId, action.reason);
      case "email": return mailer.send(action.to, action.template);
      case "charge": throw new Error("charge must be handled by the caller");
    }
  }
}
```

Las pruebas de las reglas no necesitan ninguna simulación. Cada una es una línea de entrada y una línea de salida esperada:

```typescript
import { strict as assert } from "node:assert";

const base: Subscription = {
  id: "sub_42",
  customerEmail: "ana@example.com",
  plan: "monthly",
  priceCents: 1_500,
  renewsAt: new Date("2026-03-01T00:00:00Z"),
  failedAttempts: 2,
  cardExpiresAt: new Date("2028-01-01T00:00:00Z"),
};

// Monthly plan, two failures, day 4: past the 3-day grace period, so cancel.
assert.deepEqual(
  planRenewal(base, new Date("2026-03-05T09:00:00Z")).map((a) => a.type),
  ["cancel", "email"],
);

// Same plan on day 2: try the charge again.
assert.deepEqual(planRenewal(base, new Date("2026-03-03T09:00:00Z"))[0], {
  type: "charge",
  subscriptionId: "sub_42",
  amountCents: 1_500,
});
```

La capa recibe una o dos pruebas de integración contra una base de datos real y una pasarela de pagos de prueba, revisando que las acciones se lleven a cabo, no qué acciones se eligen.

## Cuándo usarlo

- Una funcionalidad tiene reglas de negocio no triviales (precios, programación, elegibilidad, transiciones de flujos de trabajo) mezcladas con E/S.
- Tus pruebas son lentas o están llenas de mocks porque las reglas no pueden ejercitarse sin infraestructura.
- Quieres un comportamiento determinista que puedas repetir: dale las mismas entradas al núcleo y obtén las mismas decisiones, lo que es útil para depurar incidentes de producción.
- El trabajo encaja de forma natural en leer, decidir, escribir: manejadores de solicitudes, procesos por lotes, consumidores de mensajes, ciclos de juegos y funciones de actualización de la interfaz (la Arquitectura Elm es este patrón aplicado a las interfaces de usuario).
- Quieres un paso suave hacia la programación funcional en una base de código orientada a objetos sin bibliotecas nuevas ni maquinaria a nivel de tipos.

## Cuándo no usarlo

- El código es casi todo E/S con decisiones triviales, como un proxy o un proceso de copia de datos. Un núcleo con un solo `if` no vale la división.
- Las decisiones necesitan datos demasiado grandes para cargarse de antemano y deben llegar en flujo u obtenerse de forma perezosa, como recorrer mil millones de filas. Aquí encaja mejor un diseño de streaming, o una abstracción de efectos como la [Mónada libre](../mónada-libre/) o [Tagless final](../tagless-final/).
- La decisión depende de muchas rondas de E/S intercaladas con lógica, como un protocolo de negociación. Terminas con tantos sándwiches diminutos que la división deja de ayudar.
- Tiempo real estricto o caminos muy calientes donde construir listas intermedias de acciones cuesta demasiado.
- Las reglas pertenecen a la base de datos (procedimientos almacenados, restricciones) y el código de aplicación es delgado a propósito.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las reglas se prueban con valores simples: rápidas, deterministas, sin mocks | Requiere reunir las entradas de antemano, lo que puede obtener de más |
| El código del núcleo es fácil de leer y de razonar de forma local | Los flujos de trabajo de varios pasos necesitan varios sándwiches, lo que puede sentirse fragmentado |
| Las decisiones son datos, así que pueden registrarse, auditarse o previsualizarse | Los tipos de acciones agregan un pequeño vocabulario que mantener |
| No se necesita ningún framework ni biblioteca | TypeScript no hace cumplir la pureza; deben hacerlo la disciplina y el lint |
| Fomenta funciones pequeñas y componibles y datos inmutables | Las personas desarrolladoras acostumbradas al código de «hazlo sobre la marcha» necesitan cambiar hábitos |

La tensión central está entre reunir de antemano y obtener bajo demanda. Un núcleo puro solo puede decidir con los datos que se le entregaron, así que la capa debe anticipar lo que necesita el núcleo. Cuando ese conjunto es pequeño y predecible, que es el caso de la mayoría de las operaciones de negocio, el patrón es casi gratis y rinde mucho en capacidad de prueba. Cuando los datos necesarios dependen de decisiones anteriores en cadenas profundas, acepta varios sándwiches o recurre a una abstracción de efectos que permita que el código puro pida datos, al precio de más maquinaria.

## Notas de implementación

- **Pasa el tiempo como entrada.** `Date.now()` y los generadores de números aleatorios son entradas. Léelos en la capa y pásalos como argumentos.
- **Devuelve decisiones, no callbacks.** Devolver una lista de acciones etiquetadas mantiene inspeccionable el núcleo. Devolver clausuras que hacen E/S vuelve a colar la capa.
- **Mantén la capa libre de condicionales de negocio.** Si encuentras `if (sub.plan === "annual")` en la capa, muévelo al núcleo. Es la misma disciplina que el [Objeto humilde](../objeto-humilde/).
- **Haz cumplir la frontera.** Pon el núcleo en su propio módulo o paquete y prohíbe las importaciones de módulos de infraestructura con una regla de lint.
- **Respeta los roles de consulta y comando.** Las funciones del núcleo son consultas en el sentido de la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): responden preguntas. La capa emite los comandos.
- **Combínalo con pruebas basadas en propiedades.** Las funciones puras son objetivos ideales: «un cobro exitoso siempre mueve hacia adelante la fecha de renovación» puede revisarse sobre miles de suscripciones generadas.
- **Usa una forma de reductor para el estado de larga duración.** Para los sistemas de interfaz o con fuente de eventos, el núcleo suele ser `(state, event) => [state, actions]`, un [Reductor](../reductor/) que además devuelve comandos.

## Usos conocidos

- El screencast de Destroy All Software de Gary Bernhardt y su charla «Boundaries» (2012) introdujeron el nombre y lo demostraron con un cliente de Twitter.
- La Arquitectura Elm estructura cada aplicación de Elm como una función `update` pura que devuelve un modelo nuevo y comandos, con el entorno de ejecución como la capa.
- Los reductores de Redux son funciones puras sobre el estado y las acciones, con middleware como los thunks y las sagas como la capa con efectos.
- Los textos de Mark Seemann sobre el «impureim sandwich» aplican la misma estructura a los manejadores de solicitudes de ASP.NET.

## Patrones relacionados

- [Función pura](../función-pura/): el bloque de construcción del núcleo.
- [Objeto humilde](../objeto-humilde/): el patrón de pruebas con el mismo instinto; haz la parte difícil de probar tan delgada que casi no necesite pruebas.
- [Arquitectura hexagonal](../arquitectura-hexagonal/): también aísla el dominio de la infraestructura, pero mediante puertos que el dominio llama; aquí el núcleo no llama a nada.
- [Mónada libre](../mónada-libre/) y [Tagless final](../tagless-final/): técnicas más pesadas que permiten que el código puro pida efectos a la mitad del cómputo cuando un solo sándwich no basta.
- [Objeto inmutable](../objeto-inmutable/): la forma natural para los valores que cruzan la frontera.
- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): el núcleo responde consultas; la capa emite comandos.
- [Reductor](../reductor/): una forma común del núcleo en los sistemas dirigidos por eventos y de interfaz.

## Referencias y lecturas adicionales

- Gary Bernhardt, «Functional Core, Imperative Shell», screencast de Destroy All Software, 2012. <https://www.destroyallsoftware.com/screencasts/catalog/functional-core-imperative-shell>
- Gary Bernhardt, «Boundaries», charla en SCNA, 2012. <https://www.destroyallsoftware.com/talks/boundaries>
- Mark Seemann, «Impureim sandwich», blog ploeh, 2020. <https://blog.ploeh.dk/2020/03/02/impureim-sandwich/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Muestra los flujos de trabajo como pipelines puros con la E/S empujada a los bordes. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Alistair Cockburn, «Hexagonal Architecture», 2005. <https://alistair.cockburn.us/hexagonal-architecture>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007, «Humble Object». <http://xunitpatterns.com/Humble%20Object.html>
- Guía de Elm, «The Elm Architecture». <https://guide.elm-lang.org/architecture/>
- Wikipedia, «Pure function». <https://en.wikipedia.org/wiki/Pure_function>
