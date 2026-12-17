---
title: Reescritura total
slug: reescritura-total
category: anti-patterns
kind: anti-pattern
summary: Tirar un sistema que funciona y reconstruirlo desde cero, con el cambio al sistema nuevo ocurriendo todo de una vez al final.
aliases:
  - Gran reescritura
  - Reescritura desde los cimientos
  - Reescribir desde cero
  - Big Bang Rewrite
  - Grand Rewrite
  - Ground-up Rewrite
  - Rewrite from Scratch
tags:
  - legacy-systems
  - modernization
  - risk-management
  - project-management
related:
  - aplicación-higuera-estranguladora
  - efecto-del-segundo-sistema
  - rama-por-abstracción
  - ejecución-en-paralelo
  - prueba-de-caracterización
  - capa-anticorrupción
  - gran-bola-de-lodo
  - lanzamiento-oscuro
---
# Reescritura total

## Resumen

Una reescritura total reemplaza un sistema existente construyendo uno nuevo desde cero en paralelo, y luego cambiando a cada persona usuaria, cada funcionalidad y todos los datos en una sola transición. Es atractiva porque el código viejo es doloroso y empezar de cero se siente más rápido que desenredarlo. En la práctica, el sistema nuevo pasa meses o años persiguiendo un blanco en movimiento, no entrega nada de valor hasta el final y descubre en la transición los cientos de comportamientos no documentados que el sistema viejo manejaba en silencio. Joel Spolsky lo llamó "the single worst strategic mistake that any software company can make" (el peor error estratégico que puede cometer cualquier empresa de software).

## También conocido como

Gran reescritura, reescritura desde los cimientos, reescribir desde cero, "versión 2.0". El enfoque a veces se llama la "gran reescritura" o, una vez que se estancó, "la nueva plataforma".

## Síntomas

- **Un proyecto largo sin personas usuarias en producción.** El sistema nuevo lleva más de un año estando "a seis meses de terminarse". Hay demos; no hay tráfico real.
- **Dos sistemas, un equipo.** Los mismos ingenieros mantienen el sistema heredado para los clientes que pagan y construyen su reemplazo. Las correcciones urgentes al sistema viejo los siguen jalando de regreso.
- **Congelamiento de funcionalidades en el sistema viejo.** A los gerentes de producto se les dice que esperen a la nueva plataforma, así que el negocio deja de moverse mientras la reescritura se pone al día.
- **Una hoja de cálculo de paridad que no deja de crecer.** Cada pocas semanas alguien descubre otro reporte, integración o caso límite que el sistema viejo soporta y el nuevo no.
- **Una sola fecha de transición.** El plan termina con una migración de fin de semana en la que el sistema viejo se apaga y todo se mueve de una vez, sin paso atrás.
- **Alcance agregado "ya que estamos en eso".** La reescritura también es la oportunidad de cambiar el modelo de datos, la UI, los precios y el stack tecnológico, todo a la vez.

## Causas

- **El código difícil de leer parece peor de lo que es.** El argumento central de Spolsky: el código viejo acumula correcciones de bugs para situaciones reales (una peculiaridad de un navegador, una condición de poca memoria, los datos raros de un cliente). Cada corrección parece ruido para quien lo lee por primera vez, así que el código parece desechable. No lo es; es conocimiento.
- **Subestimar el sistema existente.** Nadie tiene una especificación completa de lo que hace el sistema viejo. La especificación real es el código más sus datos de producción, y gran parte de ella vive en ramas que nadie recuerda haber escrito.
- **Sobrestimar el sistema nuevo.** Las estimaciones para el trabajo desde cero suponen un dominio limpio, pero el dominio es exactamente igual de desordenado que antes. Brooks advirtió que el segundo sistema que diseña un arquitecto tiende a sobrecargarse con cada idea pospuesta del primero, el [Efecto del segundo sistema](../efecto-del-segundo-sistema/).
- **La moda tecnológica.** Un lenguaje, un framework o una arquitectura nuevos se vuelven la justificación, y una reescritura parece la única forma de adoptarlos.
- **Falta de pruebas.** Sin pruebas automatizadas, el cambio incremental en el sistema viejo se siente demasiado riesgoso, así que empezar de nuevo parece más seguro.
- **Incentivos organizacionales.** Una reescritura es un proyecto visible y financiable con un nombre claro; la mejora incremental constante es más difícil de vender.

## Consecuencias

- **El valor se pospone hasta el final.** Mientras dura el proyecto, el negocio paga por dos sistemas y obtiene las funcionalidades de uno, a menudo el más viejo.
- **El blanco se mueve.** El sistema viejo sigue cambiando porque los clientes y los reguladores siguen pidiendo cosas. Cada cambio se tiene que construir dos veces o la reescritura se queda más atrás.
- **Se pierde el comportamiento oculto.** Las reglas de redondeo, los valores predeterminados implícitos, las peculiaridades de los reintentos y la lógica de limpieza de datos de las que dependen los clientes desaparecen. Los bugs reportados después de la transición a menudo son "el sistema viejo hacía esto".
- **El riesgo de la transición se concentra.** La migración de datos, las integraciones y la recapacitación de las personas usuarias ocurren en una sola ventana. Si algo sale muy mal, revertir puede ser imposible porque los datos ya divergieron.
- **Daño competitivo.** La historia de advertencia de Spolsky fue Netscape, cuya decisión de reescribir su navegador lo dejó años sin una versión importante mientras los competidores avanzaban.
- **Moral y rotación.** Los proyectos largos sin personas usuarias desmoralizan, y las personas que entendían el sistema viejo a menudo se van antes de que se entregue el nuevo.

## Ejemplo

Se está reemplazando un sistema de facturación de suscripciones. El equipo de la reescritura porta la lógica a partir de lo que dice la documentación, y la transición cambia a todos los clientes de una vez.

```typescript
interface Invoice { customerId: string; lines: { description: string; amountCents: number }[]; totalCents: number }
interface Subscription { customerId: string; planCents: number; seats: number; startedOn: Date }

// New billing engine, written from the specification.
export class NewBillingEngine {
  invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice {
    const days = (periodEnd.getTime() - periodStart.getTime()) / 86_400_000;
    const amount = Math.round((sub.planCents * sub.seats * days) / 30);
    return {
      customerId: sub.customerId,
      lines: [{ description: `${sub.seats} seats`, amountCents: amount }],
      totalCents: amount,
    };
  }
}

// Cutover job, scheduled for one weekend.
export async function cutover(
  subscriptions: AsyncIterable<Subscription>,
  saveToNewSystem: (s: Subscription) => Promise<void>,
  disableLegacyBilling: () => Promise<void>,
): Promise<void> {
  for await (const sub of subscriptions) await saveToNewSystem(sub);
  await disableLegacyBilling(); // no way back once invoices start going out
}
```

Lo que la especificación nunca dijo: el sistema heredado prorrateaba por mes calendario, no por bloques de 30 días; condonaba los cargos de los asientos agregados en los últimos tres días de un periodo; y redondeaba cada asiento por separado, así que los totales diferían por un centavo en las cuentas grandes. Nada de esto estaba documentado, los clientes o la conciliación del equipo de finanzas dependían de todo ello, y todo sale a la luz en la primera corrida de facturas, después de que el trabajo de facturación heredado se apagó.

## Solución refactorizada

Reemplaza el sistema de forma incremental. Pon una costura de ruteo delante del sistema viejo, mueve un trozo de comportamiento a la vez detrás de ella, verifica cada trozo contra el comportamiento viejo en producción y retira el código viejo a medida que cada trozo se pruebe a sí mismo. Esta es la [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/), apoyada por la [Ejecución en paralelo](../ejecución-en-paralelo/), la [Rama por abstracción](../rama-por-abstracción/) y el [Lanzamiento oscuro](../lanzamiento-oscuro/).

```typescript
interface BillingEngine { invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice }

interface RolloutPolicy {
  mode(customerId: string): "legacy" | "shadow" | "new";
}

// The seam: callers depend on this, not on either engine.
export class BillingRouter implements BillingEngine {
  constructor(
    private readonly legacy: BillingEngine,
    private readonly modern: BillingEngine,
    private readonly rollout: RolloutPolicy,
    private readonly reportMismatch: (legacy: Invoice, modern: Invoice) => void,
  ) {}

  invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice {
    const mode = this.rollout.mode(sub.customerId);
    if (mode === "new") return this.modern.invoiceFor(sub, periodStart, periodEnd);

    const legacyInvoice = this.legacy.invoiceFor(sub, periodStart, periodEnd);
    if (mode === "shadow") {
      // Parallel run: compute both, serve legacy, record differences.
      try {
        const candidate = this.modern.invoiceFor(sub, periodStart, periodEnd);
        if (candidate.totalCents !== legacyInvoice.totalCents) this.reportMismatch(legacyInvoice, candidate);
      } catch (err) {
        console.error("modern billing failed in shadow mode", err);
      }
    }
    return legacyInvoice;
  }
}

// Usage: start with internal accounts in shadow mode, then widen.
const shadowCohort = new Set(["cust-internal-1", "cust-internal-2"]);
const router = new BillingRouter(
  legacyEngine,
  new NewBillingEngine(),
  { mode: (id) => (shadowCohort.has(id) ? "shadow" : "legacy") },
  (a, b) => console.warn(`invoice mismatch for ${a.customerId}: ${a.totalCents} vs ${b.totalCents}`),
);

declare const legacyEngine: BillingEngine;
```

La primera ejecución en la sombra expone el prorrateo por mes calendario y el redondeo por asiento como discrepancias, mientras los clientes siguen recibiendo facturas correctas del motor viejo. El equipo corrige el motor nuevo, amplía la cohorte y cambia grupos pequeños a `"new"` solo cuando las discrepancias llegan a cero. En cada paso hay un sistema funcionando en producción y una forma de regresar de una sola línea.

Una secuencia práctica:

1. **Fija el comportamiento actual** con una [Prueba de caracterización](../prueba-de-caracterización/) alrededor del trozo que planeas mover, usando entradas reales de producción donde puedas.
2. **Introduce la costura.** Un proxy HTTP, una clase de ruteo o una interfaz en la base de código vieja. Los llamadores dejan de hablar directamente con la implementación vieja.
3. **Elige un trozo delgado y valioso.** Una línea de producto, una región, un reporte. Prefiere trozos donde el sistema nuevo entregue algo que el viejo no puede, para que el negocio vea valor pronto.
4. **Sombrea, compara y luego cambia.** Corre ambos, registra las diferencias, corrígelas y luego rutea tráfico real en incrementos pequeños.
5. **Borra sobre la marcha.** Quitar el código heredado de los trozos migrados mantiene al sistema viejo encogiéndose en lugar de vivir para siempre.
6. **Aísla los modelos.** Si el diseño nuevo usa un modelo de dominio distinto, pon una [Capa anticorrupción](../capa-anticorrupción/) entre ellos para que ninguno se filtre en el otro.

La colección Patterns of Legacy Displacement en martinfowler.com describe muchas variaciones más, como la intercepción de eventos y la imitación del sistema heredado, para sistemas donde es difícil encontrar una costura de ruteo limpia.

## Cuándo usarlo

Una reescritura completa con una sola transición de vez en cuando es la decisión correcta, cuando entras con los ojos abiertos:

- **El sistema es pequeño.** Si un equipo competente lo puede reescribir en unas cuantas semanas, el riesgo de la brecha es pequeño y la maquinaria incremental puede costar más de lo que ahorra.
- **La plataforma de verdad desapareció.** Un hardware, un sistema operativo o un entorno de ejecución que ya no se puede correr ni asegurar puede no dejar ninguna costura por donde estrangular.
- **El comportamiento está totalmente especificado y probado.** Un compilador, la implementación de un protocolo o un motor de cálculo con una suite de conformidad exhaustiva se puede reescribir contra esa suite.
- **El sistema viejo es un prototipo.** La idea de la arquitectura de sacrificio de Fowler acepta que algo de código se escribe para aprender y luego se reemplaza. Planear la reescritura desde el principio cambia la economía.
- **Nadie depende de sus peculiaridades.** Una herramienta interna con un puñado de personas usuarias que te pueden decir todo lo que necesitan.

## Cuándo no usarlo

- **Cuando el sistema viejo genera dinero todos los días.** No lo puedes congelar, y no te puedes permitir una transición fallida.
- **Cuando nadie puede enunciar todo lo que hace el sistema.** El comportamiento no documentado es exactamente lo que pierde una reescritura.
- **Cuando la queja principal es la calidad del código.** La refactorización y el reemplazo incremental arreglan el código desordenado sin desechar el conocimiento que contiene.
- **Cuando la reescritura también es un rediseño del producto.** Cambiar la tecnología y el comportamiento al mismo tiempo vuelve ambigua cada diferencia: ¿bug o intencional?
- **Cuando el calendario es de más de unos cuantos meses.** Entre más larga la brecha, más se mueve el blanco y más probable es que el proyecto se cancele antes de entregar nada.

## Patrones relacionados

- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): la alternativa principal; reemplaza el sistema un trozo a la vez detrás de una costura de ruteo.
- [Ejecución en paralelo](../ejecución-en-paralelo/): corre el viejo y el nuevo lado a lado y compara sus salidas antes de cambiar el tráfico.
- [Rama por abstracción](../rama-por-abstracción/): reemplaza un componente dentro de una base de código de forma incremental, detrás de una interfaz, sin una rama de larga vida.
- [Efecto del segundo sistema](../efecto-del-segundo-sistema/): la tendencia de un reemplazo a estar sobrediseñado, lo que vuelve las reescrituras todavía más largas y riesgosas.
- [Prueba de caracterización](../prueba-de-caracterización/): fija lo que de verdad hace el sistema viejo antes de reemplazar nada.
- [Capa anticorrupción](../capa-anticorrupción/): mantiene separados el modelo viejo y el nuevo durante una migración gradual.
- [Gran bola de lodo](../gran-bola-de-lodo/): la condición que por lo general motiva la reescritura; Foote y Yoder hablan de la reconstrucción como una de las respuestas a ella.
- [Lanzamiento oscuro](../lanzamiento-oscuro/): ejercita la ruta nueva con tráfico de producción antes de que las personas usuarias dependan de ella.

## Referencias y lecturas adicionales

- Joel Spolsky, "Things You Should Never Do, Part I", Joel on Software, abril de 2000. El argumento clásico contra reescribir desde cero, con Netscape como ejemplo. <https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/>
- Martin Fowler, "StranglerFigApplication", martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Ian Cartwright, Rob Horn y James Lewis, "Patterns of Legacy Displacement", martinfowler.com. <https://martinfowler.com/articles/patterns-legacy-displacement/>
- Martin Fowler, "SacrificialArchitecture", martinfowler.com, 2014. <https://martinfowler.com/bliki/SacrificialArchitecture.html>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, edición de aniversario, Addison-Wesley, 1995. Incluye "The Second-System Effect".
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Técnicas para cambiar código heredado de forma segura en lugar de reemplazarlo.
- Brian Foote y Joseph Yoder, "Big Ball of Mud", Pattern Languages of Program Design 4, Addison-Wesley, 2000. Habla de la reconstrucción junto con el crecimiento poco a poco.
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019. Patrones de migración incremental, incluidos la higuera estranguladora y la ejecución en paralelo.
- Wikipedia, "Rewrite (programming)". <https://en.wikipedia.org/wiki/Rewrite_(programming)>
