---
title: Flujo de lava
slug: flujo-de-lava
category: anti-patterns
kind: anti-pattern
summary: El código experimental o a medio terminar se endurece en producción, y como nadie recuerda por qué está ahí, nadie se atreve a quitarlo.
aliases:
  - Código fosilizado
  - Lava Flow
  - Dead Code
  - Fossilized code
tags:
  - dead-code
  - technical-debt
  - legacy-code
  - maintainability
  - refactoring
related:
  - código-muerto
  - eliminar-código-muerto
  - ancla-de-barco
  - generalidad-especulativa
  - interruptor-de-funcionalidades
  - prueba-de-caracterización
  - registro-de-decisiones-de-arquitectura
  - gran-bola-de-lodo
---
# Flujo de lava

## Resumen

El flujo de lava es lo que pasa cuando código escrito con prisa, como experimento o para una dirección que el equipo abandonó después, llega a producción y después se solidifica como lava enfriada. Nadie recuerda por qué existe, nadie puede demostrar que no se usa, y por eso cada desarrollador nuevo trabaja alrededor de él. Con el tiempo la base de código se convierte en capas de código endurecido y entendido a medias que todos pagan por mantener y que nadie está dispuesto a tocar.

## También conocido como

Brown y sus colegas listan «Dead Code» (código muerto) como nombre alternativo en *AntiPatterns* (1998). En este catálogo, el [Código muerto](../código-muerto/) es un olor de código aparte: código que de forma demostrable nunca se ejecuta. El flujo de lava es más amplio y más incómodo. Incluye código que podría ejecutarse, por razones que nadie puede explicar, y trata tanto del miedo y la incertidumbre alrededor de ese código como del código mismo. También vas a oír «código fosilizado» o «capas arqueológicas».

## Síntomas

- **Varias versiones de lo mismo.** Existen `calculateFee`, `calculateFeeV2`, `calculateFeeNew` y `legacyFee`, y no estás seguro de cuál llama el checkout.
- **Bloques comentados que nadie borra.** A menudo con una nota como «conservar por ahora» de un autor que se fue hace años.
- **Comentarios de «no tocar».** Advertencias sin ninguna explicación de qué se rompería.
- **Parámetros, campos e indicadores de configuración que parecen no usarse.** Un indicador `useNewEngine` que siempre es true en todos los entornos, o un parámetro de función que cada llamador pasa como `null`.
- **Abstracciones abandonadas.** Una interfaz con una implementación y una segunda implementación a medio escribir, de una migración que se detuvo a la mitad.
- **Código sin pruebas y sin llamadores que puedas encontrar**, pero que se exporta, se recorre por reflexión o es alcanzable mediante una consulta basada en cadenas, así que las herramientas estáticas no pueden demostrar que esté muerto.
- **Marcadores TODO y TBD más antiguos que el equipo actual.**
- **Una incorporación que incluye «ignora esa carpeta».**

## Causas

- **Prototipos promovidos a producción.** Se escribió código exploratorio para aprender algo. Funcionó lo bastante bien, llegó la fecha límite y se entregó sin reescribirse.
- **Cambios de dirección sin limpieza.** El equipo empezó a migrar a un nuevo motor de comisiones, después cambiaron las prioridades. Los dos motores se quedan, unidos por código pegamento.
- **Conocimiento perdido.** Los desarrolladores que sabían qué código estaba vivo y cuál era experimental se fueron. Brown y sus colegas lo enfatizan: el flujo de lava es un síntoma de un desarrollo que avanzó sin una arquitectura documentada ni gestión de la configuración.
- **Miedo sin evidencia.** Sin pruebas ni telemetría de producción, borrar código es una apuesta, y la persona que lo borra carga con la culpa si algo se rompe. Conservarlo no cuesta nada visible.
- **Ninguna propiedad.** El código compartido que pertenece a «todos» no lo limpia nadie.
- **Copiar y modificar como estrategia de cambio.** En lugar de cambiar una función, los desarrolladores la copian con un nombre nuevo y cambian la copia, dejando la original para quien todavía la llame.

## Consecuencias

- **Cada lector paga un impuesto.** Los desarrolladores pasan tiempo entendiendo código que quizá no importe, y no pueden distinguir qué código sí importa.
- **Los bugs se corrigen en el lugar equivocado.** Un desarrollador parchea `calculateFeeV2` mientras producción llama a `calculateFee`, y el informe del bug se cierra mientras los clientes lo siguen viendo.
- **Los cambios se dispersan.** Las refactorizaciones, los cambios de tipos y las actualizaciones de dependencias deben actualizar por igual el código muerto y el vivo, porque el compilador no puede distinguirlos.
- **Exposición de seguridad.** Los endpoints y gestores olvidados siguen ejecutándose en producción, sin parches y sin monitorización.
- **El flujo crece.** El código nuevo se construye encima de la lava antigua porque está ahí, lo que hace más difícil quitar el código antiguo. Cada capa hace más probable la siguiente.
- **El sistema deriva hacia una [Gran bola de lodo](../gran-bola-de-lodo/).** Las capas endurecidas con un propósito poco claro son uno de los ingredientes principales del lodo.

El flujo de lava a menudo se confunde con el [Ancla de barco](../ancla-de-barco/). Un ancla de barco es un componente que el equipo sabe que es inútil (una biblioteca cara, un framework que nadie adoptó) y que conserva por lo que costó. El flujo de lava es código cuya utilidad se desconoce, que se conserva por lo que podría costar quitarlo. La cura para un ancla de barco es una decisión; la cura para el flujo de lava es la evidencia.

## Ejemplo

Un servicio de pagos calcula las comisiones de los comercios. Ha pasado por dos proyectos de «nuevo motor de comisiones», y ninguno se terminó.

```typescript
export interface Transaction {
  merchantId: string;
  amountCents: number;
  currency: string;
  cardPresent: boolean;
  batchId?: string;
}

// DO NOT REMOVE: used by reconciliation? (2019)
export function legacyFee(amountCents: number): number {
  return Math.round(amountCents * 0.029) + 30;
}

export function calculateFee(tx: Transaction, opts: { useNewEngine?: boolean; region?: string | null } = {}): number {
  if (opts.useNewEngine) return calculateFeeV2(tx);
  // const fee = legacyFee(tx.amountCents);
  // if (tx.currency !== "USD") return fee + fxSurcharge(tx);
  const rate = tx.cardPresent ? 0.026 : 0.029;
  return Math.round(tx.amountCents * rate) + 30;
}

// New engine, phase 1 of 3. TODO: tiers, FX, batches
export function calculateFeeV2(tx: Transaction): number {
  const base = tx.cardPresent ? 0.026 : 0.029;
  const fee = Math.round(tx.amountCents * base) + 30;
  return tx.batchId ? adjustForBatch(fee, tx.batchId) : fee;
}

// Not sure what this does, Priya wrote it for the Q3 pilot
function adjustForBatch(fee: number, batchId: string): number {
  return batchId.startsWith("PILOT-") ? Math.max(fee - 10, 0) : fee;
}

export const FEE_FLAGS = { useNewEngine: true, enableFxSurcharge: false, pilotBatches: true };

// Callers across the codebase, found by searching:
//   checkout:       calculateFee(tx, { useNewEngine: FEE_FLAGS.useNewEngine, region: null })
//   reconciliation: registry["legacyFee"](row.amount)   <- string lookup, invisible to "find references"
```

Mira lo que tiene que averiguar una persona recién llegada antes de cambiar la tarifa con tarjeta presente. Producción pone `useNewEngine` en true, así que el cuerpo propio de `calculateFee` está muerto en la práctica, pero la tarifa aparece en ambas funciones, y corregir solo una es un riesgo real. La opción `region` se acepta y se ignora. ¿El descuento por lotes del piloto sigue vigente para los comercios reales? ¿De verdad la conciliación usa `legacyFee` mediante una consulta por cadena, o esa consulta se quitó el año pasado? Nada de esto se puede responder a partir del código, así que el movimiento que parece seguro es añadir una tercera función. Así crece el flujo.

## Solución refactorizada

No puedes refactorizar lo que no entiendes, y no puedes entender el flujo de lava leyéndolo. Así que la refactorización tiene dos fases: reunir evidencia y después quitar con confianza. La refactorización [Eliminar código muerto](../eliminar-código-muerto/) de Fowler es el último paso, no el primero.

Fase uno: pon una lápida en cada camino sospechoso. Una lápida es una llamada pequeña que registra, en producción, que un camino se ejecutó.

```typescript
interface Metrics { increment(name: string, tags: Record<string, string>): void }
declare const metrics: Metrics;

// Records that a suspect code path ran. Remove the path once the counter stays at zero.
export function tombstone(path: string, addedOn: string): void {
  metrics.increment("tombstone.hit", { path, addedOn });
}

export function legacyFee(amountCents: number): number {
  tombstone("fees.legacyFee", "2026-11-02");
  return Math.round(amountCents * 0.029) + 30;
}

function adjustForBatch(fee: number, batchId: string): number {
  tombstone("fees.adjustForBatch", "2026-11-02");
  return batchId.startsWith("PILOT-") ? Math.max(fee - 10, 0) : fee;
}
```

Déjala funcionar durante un ciclo de negocio completo: la conciliación de fin de mes, los informes trimestrales, el trabajo anual que nadie recuerda. Combina los contadores con una búsqueda de consultas basadas en cadenas, reflexión y llamadores externos como otros servicios o trabajos programados. Pregúntales a las personas que podrían saber, y registra lo que aprendas en un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/) para que el conocimiento te sobreviva.

Fase dos: una vez que tienes la evidencia (digamos que `legacyFee` todavía se ejecuta cada mes y que el camino del piloto nunca se ejecuta), dale forma al módulo alrededor de lo que de verdad está vivo.

```typescript
export interface Transaction {
  merchantId: string;
  amountCents: number;
  currency: string;
  cardPresent: boolean;
}

export interface FeeSchedule { cardPresentRate: number; cardNotPresentRate: number; fixedCents: number }

export const standardSchedule: FeeSchedule = { cardPresentRate: 0.026, cardNotPresentRate: 0.029, fixedCents: 30 };

// Reconciliation recomputes historic card-not-present fees; see ADR-0042.
export const reconciliationSchedule: FeeSchedule = { ...standardSchedule, cardPresentRate: 0.029 };

export function feeFor(tx: Transaction, schedule: FeeSchedule = standardSchedule): number {
  const rate = tx.cardPresent ? schedule.cardPresentRate : schedule.cardNotPresentRate;
  return Math.round(tx.amountCents * rate) + schedule.fixedCents;
}

// Usage
const tx: Transaction = { merchantId: "m-17", amountCents: 10_000, currency: "USD", cardPresent: true };
console.assert(feeFor(tx) === 290);
console.assert(feeFor(tx, reconciliationSchedule) === 320);
```

Una función, una tabla de tarifas y un calendario con nombre para el caso de la conciliación que antes se escondía detrás de una consulta por cadena. El camino muerto del piloto, la opción `region` ignorada, el indicador siempre en true y el código de tipo de cambio comentado ya no están. No se perdieron: el [control de versiones](https://en.wikipedia.org/wiki/Version_control) los recuerda, que es la respuesta a «¿pero y si lo necesitamos después?».

Prácticas que evitan que se forme lava nueva:

- **Marca los experimentos como experimentos.** Pon el código de spike en un lugar con un nombre claro, o detrás de un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) con un dueño y una fecha de vencimiento, y haz que un ticket de eliminación sea parte de terminar el experimento.
- **Borra en el mismo cambio que reemplaza.** Cuando escribas `feeFor`, migra a los llamadores y borra la función antigua en un solo cambio revisado, en lugar de dejarla «por seguridad».
- **Nunca hagas commit de código comentado.** El control de versiones ya guarda el historial.
- **Prueba lo que está vivo.** Las suites de [Prueba de caracterización](../prueba-de-caracterización/) alrededor de los caminos que conservas hacen que borrar todo lo demás dé menos miedo.
- **Usa las herramientas.** Los compiladores, los linters con verificaciones de exportaciones sin usar y los bundlers que hacen [tree shaking](https://en.wikipedia.org/wiki/Tree_shaking) encuentran barato el código demostrablemente muerto, y dejan tu atención para los casos inciertos.

## Cuándo usarlo

No hay ningún caso a favor del flujo de lava como diseño, pero hay razones para dejar un flujo en particular en su lugar por ahora:

- **El código está detrás de una interfaz estable y no está cambiando.** Si nadie necesita tocarlo, el impuesto de lectura es pequeño. Anótalo y sigue adelante.
- **El sistema está cerca del retiro.** Pasar semanas reuniendo evidencia sobre código que se va a apagar el próximo trimestre vale poco.
- **No tienes forma de observar producción.** Hasta que puedas añadir telemetría, borrar código incierto es una conjetura. Arregla primero la observabilidad.
- **Obligaciones contractuales o regulatorias.** Cierto código debe seguir siendo invocable para reproducir resultados históricos. En ese caso, etiquétalo con claridad y pruébalo, lo que convierte la lava en código heredado documentado.

## Cuándo no usarlo

- **Cuando el código incierto está en un camino que estás cambiando activamente.** Es cuando causa más confusión y más correcciones en el lugar equivocado.
- **Cuando conlleva riesgo de seguridad.** Los endpoints sin mantenimiento, los caminos de autenticación antiguos y los gestores sin usar se deberían demostrar muertos y quitarse, no tolerarse.
- **Cuando bloquea actualizaciones.** Si un camino muerto fija una versión antigua de una biblioteca o de un runtime, su coste ya no está oculto.
- **Cuando está frenando la incorporación.** Si los desarrolladores nuevos preguntan con frecuencia «¿esto se usa?», responde la pregunta de una vez por todas.

## Patrones relacionados

- [Código muerto](../código-muerto/): el olor de código para el código que de forma demostrable nunca se ejecuta; el flujo de lava es el problema más grande del código cuyo estado se desconoce.
- [Eliminar código muerto](../eliminar-código-muerto/): la refactorización que aplicas una vez que la evidencia dice que un camino está muerto.
- [Ancla de barco](../ancla-de-barco/): un componente que se sabe inútil y se conserva por su coste hundido, a diferencia del código de propósito desconocido que se conserva por miedo.
- [Generalidad especulativa](../generalidad-especulativa/): ganchos y abstracciones construidos para un futuro que nunca llegó, una fuente frecuente de lava.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): útil para los experimentos, y una fuente común de lava cuando los interruptores nunca se quitan.
- [Prueba de caracterización](../prueba-de-caracterización/): fija el comportamiento que conservas para que lo demás se pueda ir.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): preserva el «por qué» que el flujo de lava pierde.
- [Gran bola de lodo](../gran-bola-de-lodo/): en lo que se convierte un sistema cuando las capas de lava se acumulan sin control.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. La descripción original de Lava Flow como antipatrón de desarrollo de software. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Remove Dead Code y el olor Speculative Generality. <https://refactoring.com/>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Cómo construir suficientes pruebas alrededor de código desconocido para cambiarlo con seguridad.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. El argumento de las «ventanas rotas» para arreglar el deterioro pequeño antes de que se extienda.
- Martin Fowler, «Technical Debt», martinfowler.com. <https://martinfowler.com/bliki/TechnicalDebt.html>
- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. Incluye consejos para mantener bajo control el número de interruptores. <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, «Lava flow (programming)». <https://en.wikipedia.org/wiki/Lava_flow_(programming)>
- Wikipedia, «Dead code». <https://en.wikipedia.org/wiki/Dead_code>
