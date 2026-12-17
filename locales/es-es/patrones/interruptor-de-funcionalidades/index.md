---
title: Interruptor de funcionalidades
slug: interruptor-de-funcionalidades
category: devops
kind: pattern
summary: Envuelve un camino de código en un interruptor de tiempo de ejecución para poder desplegar código sin lanzarlo, y encender o apagar un comportamiento para algunas o todas las personas usuarias sin un despliegue nuevo.
aliases:
  - Indicador de funcionalidad
  - Conmutador de funcionalidad
  - Funcionalidad condicional
  - Feature Toggle
  - Feature Flag
  - Feature Switch
  - Feature Flipper
  - Conditional Feature
tags:
  - devops
  - release-engineering
  - configuration
  - experimentation
related:
  - desarrollo-basado-en-el-tronco
  - entrega-continua
  - lanzamiento-canario
  - lanzamiento-oscuro
  - pruebas-a-b
  - rama-por-abstracción
  - configuración-externalizada
  - estrategia
---
# Interruptor de funcionalidades

## Resumen

Un interruptor de funcionalidades es una condicional en tu código cuyo valor se decide en tiempo de ejecución, a partir de la configuración o de un servicio de interruptores, y no en tiempo de build. Te permite fusionar y desplegar código que no está listo para las personas usuarias, lanzar una funcionalidad de forma gradual o a grupos elegidos, ejecutar experimentos y apagar en segundos una funcionalidad que se comporta mal. Los interruptores son poderosos y baratos de añadir, y por eso mismo necesitan una gestión activa: cada interruptor es complejidad temporal que al final debes quitar.

## También conocido como

Indicador de funcionalidad (Feature Flag), conmutador de funcionalidad (Feature Switch o Feature Flipper), funcionalidad condicional (Conditional Feature). «Feature flag» es hoy el término más común en las herramientas y la documentación. No lo confundas con el mal olor de código [Argumento bandera](../argumento-bandera/), que es un parámetro booleano que hace que una función haga dos cosas distintas.

## Intención

Desacoplar el despliegue del código del lanzamiento de las funcionalidades, para que el código pueda llegar a producción de forma continua mientras la decisión de quién ve qué, y cuándo, se toma por separado y se puede revertir al instante.

## Problema

Un supermercado en línea está reconstruyendo su checkout para admitir pagos divididos (una parte con tarjeta de regalo, otra con tarjeta de crédito). El trabajo va a llevar seis semanas. El equipo practica el [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/) y despliega varias veces al día, así que el checkout a medio construir tiene que vivir en la misma base de código que hoy atiende a cada cliente.

Mantenerlo en una rama durante seis semanas recrearía el dolor de las fusiones que el equipo dejó atrás. Fusionarlo sin protección les mostraría a los clientes una pantalla de pago rota. Y el plan de lanzamiento tiene sus propias exigencias: el responsable de producto quiere que primero lo prueben los empleados, después el 5 % de los clientes, después todos, con la posibilidad de retroceder al instante si suben los fallos de pago. Marketing quiere el lanzamiento público en un martes específico, sin importar cuándo entre el último commit. Y el equipo de operaciones quiere una forma de apagar la costosa consulta del saldo de las tarjetas de regalo en las horas punta si el proveedor de tarjetas de regalo tiene problemas.

Ninguna de estas necesidades tiene que ver con el código en sí. Todas tratan de controlar, en tiempo de ejecución, qué camino de código se ejecuta para quién.

## Contexto y fuerzas

- **La integración quiere fusiones pequeñas y frecuentes**; las funcionalidades llevan semanas.
- **El momento del lanzamiento es una decisión de negocio**, a menudo desconectada de cuándo se termina el código.
- **El riesgo es más fácil de gestionar por etapas.** Exponer un cambio primero al 1 % de las personas usuarias limita el daño de un bug.
- **Revertir volviendo a desplegar es lento**; cambiar un valor es rápido.
- **Cada condicional añade caminos que probar.** Dos interruptores dan cuatro combinaciones, diez dan 1024.
- **Los interruptores antiguos son peligrosos.** Un indicador olvidado se puede cambiar por accidente, o reutilizarse con un significado nuevo.
- **Distintos interruptores tienen distintas vidas y distintos dueños.** Un interruptor de lanzamiento vive semanas; un interruptor de permisos puede vivir años.

## Solución

Pon en el código un punto de decisión (el punto de interruptor) que le pregunte a un enrutador de interruptores si una funcionalidad está encendida para el contexto actual, y da la respuesta desde una configuración que pueda cambiar sin un despliegue.

El artículo de Pete Hodgson en martinfowler.com clasifica los interruptores según cuánto tiempo viven y lo dinámica que es su decisión. Las categorías importan porque necesitan una gestión distinta:

- **Interruptores de lanzamiento**: esconden código incompleto o sin probar. Son de vida corta (de días a semanas) y por lo general estáticos por entorno. Quítalos en cuanto la funcionalidad esté lanzada por completo.
- **Interruptores de experimento**: dirigen a las personas usuarias a cohortes para [Pruebas A/B](../pruebas-a-b/). Se deciden en cada petición, deben ser consistentes para cada persona usuaria y viven lo que necesite el experimento para reunir datos significativos.
- **Interruptores de operaciones**: controlan aspectos operativos, como desactivar una funcionalidad cara bajo carga. Algunos son de vida corta; los de vida larga funcionan como interruptores de apagado de emergencia.
- **Interruptores de permisos**: exponen funcionalidades a personas usuarias específicas, como testers beta, empleados o clientes premium. Pueden vivir años y a menudo son una funcionalidad de producto por derecho propio.

Los participantes son:

- **Punto de interruptor**: el lugar del código que se ramifica según el estado del interruptor. Mantenlos pocos y en los bordes.
- **Enrutador de interruptores**: evalúa un interruptor para un contexto dado (persona usuaria, tenant, región, petición) y devuelve su estado o su variante.
- **Configuración de interruptores**: las reglas, guardadas en un archivo, una base de datos o un servicio de gestión de interruptores, que se pueden cambiar en tiempo de ejecución.
- **Contexto del interruptor**: los datos que usa el enrutador, como el ID de la persona usuaria, el tipo de cuenta o el país.
- **Registro de interruptores**: la lista de todos los interruptores con su tipo, su dueño, su fecha de creación y su caducidad, para que se puedan gestionar y retirar.

## Estructura

```mermaid
flowchart LR
    Request[Request with user context] --> Point[Toggle point in checkout code]
    Point --> Router[Toggle router]
    Config[(Toggle configuration)] --> Router
    Admin[Product or ops team] -->|change rules at run time| Config
    Router -->|on| NewPath[Split payment checkout]
    Router -->|off| OldPath[Existing checkout]
```

El código del checkout le hace una pregunta al enrutador («¿el pago dividido está encendido para esta persona usuaria?») en lugar de leer la configuración por su cuenta. El enrutador aplica las reglas actuales: listas de permitidos explícitas, despliegues por porcentaje, predeterminados por entorno. La gente cambia esas reglas sin tocar el código. Ambos caminos de código están desplegados; el interruptor solo elige entre ellos, y por eso el mismo mecanismo sirve para propósitos de lanzamiento, experimento, operaciones y permisos.

## Ejemplo

Este enrutador de interruptores en TypeScript admite listas de permitidos explícitas, despliegues por porcentaje con asignación estable a cubos (la misma persona usuaria siempre recibe la misma respuesta) y un registro que guarda el tipo, el dueño y la fecha de caducidad de cada interruptor. Los nombres de los interruptores son un tipo unión, así que una errata es un error de compilación y quitar un interruptor hace que el compilador señale cada punto de interruptor.

```typescript
// src/toggles/router.ts
import { createHash } from "node:crypto";

export type ToggleName =
  | "checkout.split-payments"
  | "checkout.gift-card-balance-lookup"
  | "search.ranking-v2";

export type ToggleKind = "release" | "experiment" | "ops" | "permission";

export interface ToggleDefinition {
  kind: ToggleKind;
  owner: string;
  expires?: string; // ISO date; required for release and experiment toggles
  defaultEnabled: boolean;
}

export interface ToggleRule {
  enabled?: boolean;          // overrides everything below when set
  allowUserIds?: string[];
  allowSegments?: string[];   // for example "employees", "beta"
  rolloutPercent?: number;    // 0..100, by stable user bucket
}

export interface ToggleContext {
  userId: string;
  segments: string[];
}

export const registry: Record<ToggleName, ToggleDefinition> = {
  "checkout.split-payments": { kind: "release", owner: "checkout-team", expires: "2027-02-28", defaultEnabled: false },
  "checkout.gift-card-balance-lookup": { kind: "ops", owner: "payments-sre", defaultEnabled: true },
  "search.ranking-v2": { kind: "experiment", owner: "search-team", expires: "2027-01-15", defaultEnabled: false },
};

// Hash toggle name and user together so different toggles get independent buckets.
export function bucket(toggle: ToggleName, userId: string): number {
  const digest = createHash("sha256").update(`${toggle}:${userId}`).digest();
  return digest.readUInt32BE(0) % 100;
}

export class ToggleRouter {
  constructor(private rules: Partial<Record<ToggleName, ToggleRule>>) {}

  updateRules(rules: Partial<Record<ToggleName, ToggleRule>>): void {
    this.rules = rules; // called by a poller or a push subscription; no redeploy needed
  }

  isEnabled(name: ToggleName, ctx: ToggleContext): boolean {
    const rule = this.rules[name];
    if (!rule) return registry[name].defaultEnabled;
    if (rule.enabled !== undefined) return rule.enabled;
    if (rule.allowUserIds?.includes(ctx.userId)) return true;
    if (rule.allowSegments?.some((s) => ctx.segments.includes(s))) return true;
    if (rule.rolloutPercent !== undefined) return bucket(name, ctx.userId) < rule.rolloutPercent;
    return registry[name].defaultEnabled;
  }
}

export function expiredToggles(today = new Date()): ToggleName[] {
  return (Object.keys(registry) as ToggleName[]).filter((name) => {
    const expires = registry[name].expires;
    return expires !== undefined && new Date(expires) < today;
  });
}
```

El checkout usa el interruptor en exactamente un lugar: donde elige qué flujo de pago construir. Todo lo que está más abajo recibe un objeto [Estrategia](../estrategia/) y nunca mira los interruptores, lo que evita que la condicional se disperse por la base de código.

```typescript
// src/checkout/payment-flow.ts
import { ToggleRouter, type ToggleContext } from "../toggles/router.js";

export interface Cart { id: string; totalCents: number }
export interface PaymentInstruction { method: "card" | "gift-card"; amountCents: number }

export interface PaymentFlow {
  plan(cart: Cart, giftCardBalanceCents: number): PaymentInstruction[];
}

const singleCardFlow: PaymentFlow = {
  plan: (cart) => [{ method: "card", amountCents: cart.totalCents }],
};

const splitPaymentFlow: PaymentFlow = {
  plan(cart, giftCardBalanceCents) {
    const fromGiftCard = Math.min(giftCardBalanceCents, cart.totalCents);
    const remainder = cart.totalCents - fromGiftCard;
    const steps: PaymentInstruction[] = [];
    if (fromGiftCard > 0) steps.push({ method: "gift-card", amountCents: fromGiftCard });
    if (remainder > 0) steps.push({ method: "card", amountCents: remainder });
    return steps;
  },
};

export async function preparePayment(
  cart: Cart,
  ctx: ToggleContext,
  toggles: ToggleRouter,
  lookupGiftCardBalance: (userId: string) => Promise<number>,
): Promise<PaymentInstruction[]> {
  // Toggle point 1 (release toggle): which flow?
  const flow = toggles.isEnabled("checkout.split-payments", ctx) ? splitPaymentFlow : singleCardFlow;

  // Toggle point 2 (ops toggle): skip the costly lookup when operations has switched it off.
  const balance = toggles.isEnabled("checkout.gift-card-balance-lookup", ctx)
    ? await lookupGiftCardBalance(ctx.userId)
    : 0;

  return flow.plan(cart, balance);
}

// Rollout: employees first, then 5% of customers, adjusted at run time.
const toggles = new ToggleRouter({
  "checkout.split-payments": { allowSegments: ["employees"], rolloutPercent: 5 },
});

const instructions = await preparePayment(
  { id: "cart-8812", totalCents: 12_450 },
  { userId: "user-3391", segments: ["employees"] },
  toggles,
  async () => 5_000,
);
console.log(instructions); // gift card for 5000, card for 7450
```

Un trabajo de CI puede llamar a `expiredToggles()` y hacer fallar el build, o abrir un ticket, cuando un interruptor de lanzamiento sobrevive a su fecha de caducidad. Eso convierte la limpieza de una buena intención en una obligación visible.

## Cuándo usarlo

- Practicas el desarrollo basado en el tronco o la integración continua y necesitas fusionar de forma segura funcionalidades sin terminar.
- Quieres lanzar una funcionalidad primero a un subconjunto de personas usuarias (empleados, testers beta, un porcentaje pequeño) y ampliarla poco a poco.
- Las fechas de lanzamiento las fija el negocio y no deberían requerir un despliegue en un momento específico.
- Necesitas un interruptor de apagado rápido para una funcionalidad arriesgada o cara, más rápido que un despliegue de reversión.
- Ejecutas experimentos que comparan variantes de una funcionalidad con personas usuarias reales.
- Algunas funcionalidades están disponibles solo para ciertos planes, clientes o regiones (interruptores de permisos).

## Cuándo no usarlo

- Como reemplazo de un sistema de configuración real o de un modelo de derechos de acceso. Si un «interruptor» va a vivir para siempre y a guiar la facturación, modélalo como configuración de producto con una propiedad adecuada; consulta [Configuración externalizada](../configuración-externalizada/).
- Para reescrituras estructurales grandes repartidas en muchos archivos. Prefiere [Rama por abstracción](../rama-por-abstracción/), y usa un solo interruptor en el único punto de cambio de la abstracción en lugar de docenas de verificaciones dispersas.
- Cuando no puedes comprometerte a quitar los interruptores de lanzamiento. Una base de código con cientos de interruptores antiguos es más difícil de entender y de probar que una con ramas de larga vida.
- Para cambios que no pueden coexistir, como un cambio incompatible del esquema de la base de datos. Los interruptores cambian código, no datos; usa [Expandir y contraer](../expandir-y-contraer/) para el lado de los datos.
- Para cambios diminutos y de bajo riesgo que simplemente pueden salir. No toda corrección de bug necesita un indicador.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Desacopla el despliegue del lanzamiento; el código sale de forma continua | Cada interruptor añade caminos de código, y las combinaciones crecen rápido |
| Despliegue gradual y reversión instantánea sin volver a desplegar | Los interruptores antiguos se acumulan como deuda técnica |
| Permite que el trabajo sin terminar se fusione a diario, evitando las ramas de larga vida | El comportamiento en producción depende del estado en tiempo de ejecución, lo que complica la depuración |
| Habilita experimentos, betas y funcionalidades por cliente | Un servicio de interruptores se convierte en una dependencia que debe ser rápida y estar disponible |
| Le da a operaciones un interruptor de apagado para las funcionalidades caras o arriesgadas | Reutilizar o configurar mal un interruptor puede causar incidentes graves |

La tensión central está entre la flexibilidad y la complejidad. Cada interruptor te compra control sobre el momento del lanzamiento y el riesgo, y te cobra un camino de código extra que probar, entender y al final borrar. La [deuda técnica](https://en.wikipedia.org/wiki/Technical_debt) es fácil de ver en principio y fácil de olvidar en la práctica. Trata los interruptores de lanzamiento como inventario con un coste de mantenimiento: dale a cada uno un dueño y una fecha de caducidad, mantén pequeño el número de los que están en curso y bórralos en cuanto la funcionalidad esté encendida por completo. La historia de advertencia es la pérdida bursátil de Knight Capital en 2012, de unos 440 millones de dólares, en la que un indicador reutilizado activó código antiguo y dormido en un servidor que no había recibido el despliegue nuevo.

## Notas de implementación

- **Mantén los puntos de interruptor en los bordes.** Decide una vez, cerca del punto de entrada, y pasa hacia dentro un objeto de estrategia o de configuración. Las verificaciones `if (flags.x)` dispersas son difíciles de quitar.
- **Haz tipados los interruptores.** Una unión de nombres conocidos, como arriba, detecta las erratas y ayuda a quitarlos.
- **Asigna a cubos de forma determinista.** Haz hash del ID de la persona usuaria junto con el nombre del interruptor, para que la experiencia de una persona sea estable entre peticiones e independiente entre interruptores. Evita `Math.random()` en los despliegues de cara a las personas usuarias.
- **Evalúa localmente, actualiza de forma asíncrona.** Obtén las reglas en segundo plano y evalúalas en memoria, para que un servicio de interruptores lento nunca haga lentas las peticiones. Define predeterminados seguros para cuando el servicio no se pueda alcanzar.
- **Prueba ambos estados.** Ejecuta la suite de pruebas con los interruptores que están a punto de lanzarse encendidos, además de con los predeterminados de producción. Evita probar todas las combinaciones; prueba las que de verdad vas a ejecutar.
- **Nunca reutilices el nombre de un interruptor.** Retíralo y crea uno nuevo; ese es justamente el fallo que le costó a Knight Capital.
- **Audita los cambios.** Registra quién cambió qué interruptor y cuándo. Los cambios de interruptores son cambios en producción.
- **Distingue las técnicas relacionadas.** Un [Lanzamiento canario](../lanzamiento-canario/) dirige una fracción del tráfico a un despliegue nuevo de todo el servicio; un interruptor de funcionalidades dirige a las personas usuarias a un camino de código dentro del mismo despliegue. Un [Lanzamiento oscuro](../lanzamiento-oscuro/) ejecuta código nuevo en producción sin mostrarles sus resultados a las personas usuarias, a menudo usando un interruptor para hacerlo.

## Usos conocidos

- Flickr y Etsy describieron cómo usaban indicadores de funcionalidad para desplegar de forma continua desde un solo tronco entre 2009 y 2011.
- El sistema Gatekeeper de Facebook controla qué personas usuarias ven qué funcionalidades y se describe en «Rapid release at massive scale» (2017).
- Los servicios de interruptores comerciales y de código abierto incluyen LaunchDarkly, Unleash, Flagsmith, Split, ConfigCat y el gestor de funcionalidades de Azure App Configuration.
- OpenFeature, un proyecto de la Cloud Native Computing Foundation, define una API y SDKs neutrales respecto a los proveedores para evaluar indicadores de funcionalidad.

## Patrones relacionados

- [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/): los interruptores de lanzamiento son lo que hace práctico un solo tronco compartido.
- [Entrega continua](../entrega-continua/): los interruptores separan el despliegue del código del lanzamiento de las funcionalidades.
- [Lanzamiento canario](../lanzamiento-canario/): expone un despliegue nuevo a una fracción del tráfico; los interruptores exponen un camino de código dentro de un despliegue.
- [Lanzamiento oscuro](../lanzamiento-oscuro/): ejecuta código nuevo de forma invisible en producción, a menudo activado por un interruptor.
- [Pruebas A/B](../pruebas-a-b/): usa interruptores de experimento para asignar a las personas usuarias a variantes y medir los resultados.
- [Rama por abstracción](../rama-por-abstracción/): para los reemplazos grandes, usa un solo interruptor en una abstracción.
- [Configuración externalizada](../configuración-externalizada/): la idea más amplia de cambiar el comportamiento sin reconstruir.
- [Estrategia](../estrategia/): mantiene el comportamiento con interruptor detrás de una interfaz para que la condicional se quede en un solo lugar.

## Referencias y lecturas adicionales

- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Martin Fowler, «FeatureFlag», martinfowler.com. <https://martinfowler.com/bliki/FeatureFlag.html>
- Paul Hammant y colaboradores, «Feature Flags», trunkbaseddevelopment.com. <https://trunkbaseddevelopment.com/feature-flags/>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Microsoft, «Progressive experimentation with feature flags», Microsoft Learn. <https://learn.microsoft.com/en-us/devops/operate/progressive-experimentation-feature-flags>
- OpenFeature, «OpenFeature Specification». <https://openfeature.dev/specification/>
- Chuck Rossi, «Rapid release at massive scale», Engineering at Meta, 2017. <https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- U.S. Securities and Exchange Commission, resolución en el asunto de Knight Capital Americas LLC, Release No. 34-70694, 2013.
- Wikipedia, «Knight Capital Group». <https://en.wikipedia.org/wiki/Knight_Capital_Group>
- Wikipedia, «Feature toggle». <https://en.wikipedia.org/wiki/Feature_toggle>
