---
title: Rama de funcionalidad de larga vida
slug: rama-de-funcionalidad-de-larga-vida
category: anti-patterns
kind: anti-pattern
summary: Una rama que se mantiene separada de la línea principal durante semanas o meses, así que la integración se pospone hasta una fusión grande y arriesgada al final.
aliases:
  - Infierno de fusiones
  - Infierno de integración
  - Fusión total
  - Long-Lived Feature Branch
  - Merge Hell
  - Integration Hell
  - Big Bang Merge
tags:
  - version-control
  - continuous-integration
  - delivery
  - collaboration
related:
  - desarrollo-basado-en-el-tronco
  - interruptor-de-funcionalidades
  - integración-continua
  - rama-por-abstracción
  - revisión-de-código
  - lanzamiento-oscuro
  - expandir-y-contraer
  - pipeline-de-despliegue
---
# Rama de funcionalidad de larga vida

## Resumen

Una rama de funcionalidad de larga vida es una [rama](https://en.wikipedia.org/wiki/Branching_(version_control)) que mantiene una funcionalidad, o un proyecto entero, separada de la línea principal durante semanas o meses. Trabajar en ella parece productivo porque nada más interfiere, pero la línea principal sigue avanzando. Cuando la rama por fin se fusiona, el equipo enfrenta una integración grande y llena de conflictos que nadie ha probado, justo cuando la fecha límite está más cerca. El problema no es crear ramas en sí; es el tiempo que pasa entre integraciones.

## También conocido como

Infierno de fusiones, infierno de integración, fusión total. Los equipos también dicen «la rama del infierno» o «la rama épica». La práctica opuesta es el [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/), donde las ramas viven horas o uno o dos días.

## Síntomas

- **Ramas que se miden en sprints.** Una rama con el nombre de una épica o de un trimestre (`feature/new-checkout`, `q3-platform`) lleva semanas abierta.
- **Pull requests con miles de líneas cambiadas.** Las revisiones se leen por encima y se aprueban con un «LGTM» porque nadie puede tener el cambio en la cabeza.
- **Días de fusión.** El equipo reserva tiempo en la agenda, a veces varios días, solo para fusionar. Los desarrolladores temen el rebase.
- **«Funciona en mi rama».** Las pruebas pasan en la rama y fallan después de la fusión, porque la línea principal cambió el código del que depende la rama.
- **Miedo a refactorizar.** La gente evita renombrar o reestructurar el código compartido porque va a crear conflictos para quien tenga abierta la rama larga.
- **Correcciones copiadas con cherry-pick entre ramas.** Una corrección de un bug llega a main y se copia a mano a la rama de funcionalidad, o al revés, y las copias se desvían.
- **La publicación espera a la rama.** Otro trabajo terminado no se puede entregar porque la publicación está acoplada a una rama que no está lista.

## Causas

- **Las funcionalidades son demasiado grandes.** El trabajo se planifica como un solo entregable grande en lugar de una serie de pasos pequeños que se pueden fusionar.
- **No se permite código sin terminar en main.** Sin un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) ni [Rama por abstracción](../rama-por-abstracción/), la única forma de esconder el trabajo incompleto es mantenerlo fuera de la línea principal.
- **Cuellos de botella en la revisión y la aprobación.** Cuando lograr que se fusione un cambio lleva días de espera, los desarrolladores agrupan el trabajo para reducir el número de esperas, lo que hace cada revisión más grande y todavía más lenta.
- **Compilaciones lentas o poco fiables.** Si el [Pipeline de despliegue](../pipeline-de-despliegue/) tarda horas o falla al azar, la gente evita integrar a menudo.
- **Modelos de ramas mal aplicados.** Los flujos de trabajo diseñados para ciclos de publicación largos, con ramas de desarrollo y de funcionalidades de larga vida, los adoptan equipos que despliegan a diario.
- **El deseo de aislamiento.** Los desarrolladores quieren un lugar tranquilo para trabajar sin que los cambios de otras personas rompan su código. El aislamiento parece seguro a corto plazo y mueve el dolor al final.

## Consecuencias

- **El coste de fusionar crece más rápido que la edad de la rama.** El análisis de Martin Fowler sobre los patrones de ramas señala que el esfuerzo de integración crece de forma desproporcionada con el tamaño de los cambios de cada lado, porque el número de interacciones posibles entre los cambios también crece.
- **Los conflictos semánticos se cuelan.** Los peores conflictos no son los que marca el control de versiones. Si main renombra un concepto o cambia el significado de una función mientras la rama añade llamadores nuevos del significado antiguo, la fusión tiene éxito en lo textual y falla en tiempo de ejecución.
- **Integración continua solo de nombre.** Un servidor de CI (integración continua) que ejecuta compilaciones en una rama no integra nada. La [Integración continua](../integración-continua/) significa integrar con el trabajo de todos los demás al menos a diario.
- **Retroalimentación tardía.** Las personas usuarias, las personas dueñas del producto y operaciones ven la funcionalidad solo al final, cuando cambiar de dirección es más caro.
- **La refactorización se detiene.** Como reestructurar causa conflictos, los equipos dejan en paz los problemas de diseño, y la base de código se deteriora.
- **Menor desempeño en la entrega.** La investigación publicada por Forsgren, Humble y Kim en *Accelerate* encontró que los equipos con ramas de vida corta (menos de unas tres ramas activas, fusionadas al menos a diario) tienden a desempeñarse mejor en las medidas de entrega y estabilidad.

## Ejemplo

Un equipo construye un flujo de checkout nuevo en `feature/new-checkout` durante seis semanas. Mientras tanto, en main, otro equipo cambia cómo se representa el dinero: los importes pasan de dólares en coma flotante a céntimos enteros para corregir errores de redondeo.

```typescript
// main, week 3: amounts become integer cents everywhere, and cartTotal now returns cents.
export interface Cart { id: string; items: { sku: string; price: number; quantity: number }[] }
export const cartTotal = (cart: Cart): number =>
  cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);

// feature/new-checkout, written in week 1 against the old model and never rebased.
export async function submitNewCheckout(cart: Cart, applyGiftCard: (amount: number) => Promise<number>) {
  const total = cartTotal(cart);  // returned dollars in week 1; returns cents after the merge
  const remaining = await applyGiftCard(total);  // the gift-card API still expects dollars
  if (remaining > 0.5) {
    // "charge only if more than 50 cents remains"
    return { status: "charge-required" as const, amount: remaining };
  }
  return { status: "paid-by-gift-card" as const };
}
```

Cuando la rama se fusiona en la semana 6, Git no informa de ningún conflicto en este archivo: los nombres de la función y de los campos no cambiaron, solo su significado. Los tipos siguen pasando la verificación, porque tanto los dólares como los céntimos son `number`. En producción, un carrito de 20,00 dólares se envía al servicio de tarjetas de regalo como 2000 dólares, lo que vacía por completo una tarjeta de regalo de 50 dólares y después le pide al cliente que pague los 1950 dólares restantes. Una fusión diaria habría sacado a la luz el cambio de unidad cuando el código del checkout eran unas cuantas docenas de líneas, escritas por personas que todavía recordaban el porqué.

## Solución refactorizada

Integra cambios pequeños en la línea principal al menos a diario, y mantén escondido el trabajo sin terminar detrás de un interruptor de publicación en lugar de detrás de una rama. Un interruptor de funcionalidades decide en tiempo de ejecución si la ruta nueva está activa; la rama por abstracción te permite reemplazar un componente en su lugar. Las ramas siguen existiendo, para la revisión, pero duran horas.

```typescript
// A branded type turns the dollars-versus-cents mix-up into a compile error.
type Cents = number & { readonly __unit: "cents" };
const cents = (n: number): Cents => Math.round(n) as Cents;

export interface Cart { id: string; customerId: string; items: { sku: string; priceCents: Cents; quantity: number }[] }
export const cartTotalCents = (cart: Cart): Cents =>
  cents(cart.items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0));

export interface FeatureFlags { isEnabled(flag: "new-checkout", ctx: { customerId: string }): boolean }

export interface CheckoutFlow { submit(cart: Cart): Promise<{ status: "paid" | "charge-required"; amount?: Cents }> }

export class LegacyCheckout implements CheckoutFlow {
  async submit(cart: Cart) {
    return { status: "charge-required" as const, amount: cartTotalCents(cart) };
  }
}

// Merged to main in small pieces over several weeks, dark until the flag is on.
export class NewCheckout implements CheckoutFlow {
  constructor(private readonly applyGiftCard: (amount: Cents) => Promise<Cents>) {}
  async submit(cart: Cart) {
    const remaining = await this.applyGiftCard(cartTotalCents(cart));
    return remaining > 50 ? { status: "charge-required" as const, amount: remaining } : { status: "paid" as const };
  }
}

export class CheckoutRouter implements CheckoutFlow {
  constructor(private readonly flags: FeatureFlags, private readonly legacy: CheckoutFlow, private readonly next: CheckoutFlow) {}
  submit(cart: Cart) {
    const useNew = this.flags.isEnabled("new-checkout", { customerId: cart.customerId });
    return (useNew ? this.next : this.legacy).submit(cart);
  }
}

// Usage: staff accounts first, then a percentage rollout.
const staff = new Set(["cust-staff-7"]);
const checkout = new CheckoutRouter(
  { isEnabled: (_flag, ctx) => staff.has(ctx.customerId) },
  new LegacyCheckout(),
  new NewCheckout(async (amount) => cents(Math.max(0, amount - 5_000))),
);
checkout.submit({ id: "cart-1", customerId: "cust-staff-7", items: [{ sku: "MUG-01", priceCents: cents(1_500), quantity: 2 }] })
  .then((r) => console.log(r.status));
```

Cada día, el código nuevo del checkout se fusiona en main y pasa por el mismo pipeline que todo lo demás. Cuando cambia el modelo del dinero, el código nuevo cambia con él el mismo día. Producto puede probar la funcionalidad en producción mediante el indicador, y la publicación de la funcionalidad queda desacoplada de su despliegue.

El flujo de trabajo alrededor del código:

1. **Divide la funcionalidad** en pasos que sean seguros de fusionar cada uno: una interfaz nueva, una implementación vacía, un endpoint, una pantalla.
2. **Crea ramas para la revisión, no para el aislamiento.** Una rama de vida corta o un pull request que vive un día como mucho, lo bastante pequeño para revisarlo como se debe.
3. **Esconde el comportamiento sin terminar** con un interruptor, o construye el reemplazo detrás de una abstracción como en [Rama por abstracción](../rama-por-abstracción/).
4. **Cambia los contratos compartidos por pasos** usando [Expandir y contraer](../expandir-y-contraer/): añade la forma nueva, migra a los llamadores y después quita la antigua.
5. **Quita los interruptores** una vez que la funcionalidad se publicó por completo, para que no se conviertan en su propio tipo de deuda.
6. **Abarata la integración.** Las compilaciones rápidas, las pruebas fiables y una [Revisión de código](../revisión-de-código/) ágil (o la programación en pareja) son lo que hace realista fusionar a diario.

## Cuándo usarlo

Una rama que vive mucho tiempo a veces es una elección deliberada y razonable:

- **Contribuciones de código abierto de personas externas.** Las personas que contribuyen sin permisos de commit trabajan en forks, y quienes mantienen el proyecto aceptan que la integración ocurra cuando un parche esté listo.
- **Ramas de mantenimiento de versiones.** Una rama para la versión 2.x que solo recibe correcciones retroportadas es de larga vida por diseño. No es una rama de funcionalidad, y no se espera que nada se fusione de vuelta en bloque.
- **Experimentos que esperas desechar.** Una rama de spike o de prototipo que nunca se va a fusionar no carga riesgo de integración.
- **Seguimiento de un proveedor o del proyecto de origen.** Una rama que refleja una base de código de terceros que sincronizas periódicamente.
- **Cambios mecánicos y automatizados.** Una migración automatizada grande (un codemod) a veces se puede regenerar contra el main más reciente en lugar de fusionarse, lo que elimina el coste de la fusión.

## Cuándo no usarlo

- **Cuando varias personas están cambiando la misma base de código.** Cuanto más trabajo concurrente, más rápido diverge la rama.
- **Cuando la funcionalidad toca modelos o contratos compartidos.** Ahí es exactamente donde se esconden los conflictos semánticos.
- **Cuando despliegas con frecuencia.** Una rama que no se puede entregar bloquea el flujo del que depende la entrega continua.
- **Cuando la única razón es que la funcionalidad no está terminada.** Usa un interruptor o una abstracción en su lugar.
- **Cuando las revisiones son el cuello de botella.** Las ramas largas empeoran las revisiones; arregla el proceso de revisión en su lugar.

## Patrones relacionados

- [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/): la práctica que reemplaza las ramas de larga vida con ramas muy cortas y una integración frecuente con la línea principal.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): esconde el trabajo sin terminar en tiempo de ejecución para que se pueda fusionar pronto.
- [Rama por abstracción](../rama-por-abstracción/): reemplaza un componente grande dentro de la línea principal, paso a paso, en lugar de en una rama.
- [Integración continua](../integración-continua/): la práctica que las ramas de larga vida socavan, incluso cuando hay un servidor de CI en funcionamiento.
- [Expandir y contraer](../expandir-y-contraer/): cambia las interfaces y los esquemas compartidos en pasos compatibles hacia atrás.
- [Lanzamiento oscuro](../lanzamiento-oscuro/): entrega a producción código fusionado pero inactivo para ejercitarlo de forma segura.
- [Revisión de código](../revisión-de-código/): funciona mejor con cambios pequeños; las ramas largas producen revisiones demasiado grandes para ser útiles.
- [Pipeline de despliegue](../pipeline-de-despliegue/): los pipelines rápidos y fiables hacen práctica la integración frecuente.

## Referencias y lecturas adicionales

- Martin Fowler, «Patterns for Managing Source Code Branches», martinfowler.com, 2020. Un tratamiento a fondo de la línea principal, las ramas de funcionalidades, la frecuencia de integración y sus concesiones. <https://martinfowler.com/articles/branching-patterns.html>
- Martin Fowler, «FeatureBranch», martinfowler.com. <https://martinfowler.com/bliki/FeatureBranch.html>
- Martin Fowler, «Continuous Integration», martinfowler.com, revisado en 2024. <https://martinfowler.com/articles/continuousIntegration.html>
- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Paul Hammant y colaboradores, Trunk Based Development. <https://trunkbaseddevelopment.com/>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010.
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution Press, 2018. Documenta la relación entre el desarrollo basado en el tronco y el desempeño en la entrega.
- Martin Fowler, «BranchByAbstraction», martinfowler.com. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Wikipedia, «Branching (version control)». <https://en.wikipedia.org/wiki/Branching_(version_control)>
