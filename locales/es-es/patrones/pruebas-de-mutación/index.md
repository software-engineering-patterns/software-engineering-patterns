---
title: Pruebas de mutación
slug: pruebas-de-mutación
category: testing
kind: pattern
summary: Juzga una suite de pruebas sembrando bugs pequeños y deliberados en el código y verificando si las pruebas los notan.
aliases:
  - Análisis de mutación
  - Pruebas basadas en fallos
  - Mutation Testing
  - Mutation Analysis
  - Fault-Based Testing
tags:
  - test-quality
  - test-adequacy
  - coverage
  - automation
related:
  - pruebas-basadas-en-propiedades
  - pruebas-de-fuzzing
  - desarrollo-guiado-por-pruebas
  - prueba-de-caracterización
  - prueba-parametrizada
  - pirámide-de-pruebas
  - aserción-personalizada
---
# Pruebas de mutación

## Resumen

Las pruebas de mutación miden lo buenas que son tus pruebas para detectar bugs. Una herramienta hace muchos cambios pequeños al código de producción, uno a la vez (cambia un `>=` por `>`, reemplaza una condición con `true`, borra una sentencia), y ejecuta las pruebas contra cada copia cambiada. Un cambio con el que fallan las pruebas queda «muerto»; un cambio que pasa todas las pruebas «sobrevive» y señala un comportamiento que tu suite en realidad no verifica.

## También conocido como

Análisis de mutación (mutation analysis), cuando el énfasis está en medir una suite más que en escribir pruebas. Pruebas basadas en fallos (fault-based testing), la familia más amplia a la que pertenece.

## Intención

Darte una respuesta honesta y mecánica a «¿mis pruebas detectarían un bug aquí?», y mostrarte exactamente qué líneas y condiciones ejecutan tus pruebas sin verificarlas.

## Problema

Tu equipo tiene una regla: ningún pull request se integra por debajo del 90 % de [cobertura de código](https://en.wikipedia.org/wiki/Code_coverage). El módulo de costes de envío está en el 100 % de cobertura de líneas, así que todos confían en él. Después, un cambio de precios mueve el umbral de envío gratis, un desarrollador cambia `>=` por `>` al refactorizar, y durante una semana a los clientes cuyo carrito suma exactamente 50,00 $ se les cobra el envío. Los tickets de soporte se acumulan. Todas las pruebas siguieron en verde.

No había nada incorrecto en el informe de cobertura. La cobertura te dice qué líneas se ejecutaron durante las pruebas. No dice nada sobre si alguna aserción habría cambiado si esas líneas se hubieran comportado distinto. Una prueba que llama a `shippingFeeCents(cart)` y solo afirma que el resultado es un número ejecuta cada línea y no protege nada. Las suites reales rara vez son tan descaradas, pero están llenas de vacíos más discretos: límites que nadie probó exactamente, indicadores que siempre son falsas en los fixtures, ramas cuyos dos resultados dan por casualidad el mismo valor para las entradas elegidas.

Necesitas una medida que premie verificar, no solo ejecutar.

## Contexto y fuerzas

- **La cobertura es barata y engañosa.** Es fácil de calcular y fácil de manipular, a menudo por accidente.
- **Los bugs reales son casi siempre pequeños.** La *hipótesis del programador competente* sostiene que quienes programan escriben código cercano a lo correcto, así que los fallos típicos son desviaciones pequeñas como un error por uno o un operador equivocado.
- **Los fallos pequeños se acoplan con los grandes.** El *efecto de acoplamiento* observa que las pruebas que detectan fallos simples tienden a detectar también los fallos complejos construidos a partir de ellas.
- **Ejecutar la suite no es gratis.** Cada mutante necesita al menos una ejecución parcial de pruebas, y un código modesto produce miles de mutantes.
- **Algunos mutantes no se pueden matar.** Un *mutante equivalente* cambia el código sin cambiar su comportamiento, y ninguna prueba puede distinguirlo del original.
- **La atención de quienes desarrollan es el recurso más escaso.** Un informe con 400 mutantes sobrevivientes se ignora; un informe con cinco relevantes se corrige.

## Solución

Trata cada mutante como un bug hipotético y pídele a la suite que lo encuentre. La *puntuación de mutación* es la fracción de mutantes no equivalentes que matan tus pruebas. Un mutante sobreviviente es un hallazgo concreto y revisable: «si esta línea dijera `>` en lugar de `>=`, nada fallaría».

Los participantes son:

- **Programa que se prueba**: el código de producción, normalmente limitado a los archivos o funciones que te importan en este momento.
- **Operadores de mutación**: reglas que producen mutantes. Los comunes reemplazan operadores relacionales (`<` por `<=`), operadores aritméticos (`+` por `-`), literales y condiciones booleanas (`a && b` por `a || b`, `cond` por `true`), quitan sentencias o llamadas a métodos, y reemplazan valores de retorno o literales de cadena con vacíos.
- **Mutantes**: copias del programa, cada una distinta del original por la aplicación de un operador.
- **Ejecutor de pruebas**: ejecuta las pruebas relevantes contra cada mutante. Las buenas herramientas ejecutan solo las pruebas que cubren la línea mutada, y se detienen en el primer fallo.
- **Informe**: lista los mutantes muertos, sobrevivientes, con timeout y sin cobertura, y calcula la puntuación.

La idea data del artículo de 1978 de Richard DeMillo, Richard Lipton y Frederick Sayward, que planteó la selección de datos de prueba alrededor de detectar fallos pequeños como estos. Las herramientas solo se pusieron al día décadas después, cuando las máquinas fueron lo bastante rápidas y las herramientas aprendieron a saltarse el trabajo redundante.

## Estructura

```mermaid
flowchart LR
    Source[Production code] --> Ops[Mutation operators]
    Ops --> M1[Mutant 1]
    Ops --> M2[Mutant 2]
    Ops --> Mn[Mutant N]
    M1 --> Run[Run covering tests]
    M2 --> Run
    Mn --> Run
    Run -->|a test fails| Killed[Killed]
    Run -->|all tests pass| Survived[Survived: review]
    Survived -->|behavior differs| NewTest[Add or sharpen a test]
    Survived -->|behavior identical| Equivalent[Mark equivalent]
```

La herramienta analiza el código fuente, normalmente a un [árbol de sintaxis abstracta](https://en.wikipedia.org/wiki/Abstract_syntax_tree), y aplica cada operador en cada ubicación elegible para producir mutantes. Por cada mutante ejecuta las pruebas que cubren esa ubicación. Una prueba que falla mata al mutante. Los sobrevivientes van a un informe, donde una persona decide si el mutante revela una prueba faltante o si es equivalente al original. Los mutantes sin ninguna prueba que los cubra se notifican por separado, ya que son vacíos de cobertura ordinarios.

## Ejemplo

Esta es una función de coste de envío de una tienda en línea, y las pruebas que le dieron el 100 % de cobertura de líneas.

```typescript
// src/shipping.ts
export type Destination = "domestic" | "international";
export type MemberTier = "none" | "plus";

export interface Cart {
  subtotalCents: number;
  itemCount: number;
  destination: Destination;
  memberTier: MemberTier;
}

export const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;
const BASE_FEE_CENTS: Record<Destination, number> = { domestic: 599, international: 1_999 };
const INCLUDED_ITEMS = 3;
const EXTRA_ITEM_FEE_CENTS = 150;

export function shippingFeeCents(cart: Cart): number {
  if (cart.itemCount === 0) return 0;

  const qualifiesForFree =
    cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
  if (cart.destination === "domestic" && qualifiesForFree) return 0;

  const extraItems = cart.itemCount > INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;
  return BASE_FEE_CENTS[cart.destination] + extraItems * EXTRA_ITEM_FEE_CENTS;
}
```

```typescript
// test/shipping.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { shippingFeeCents, type Cart } from "../src/shipping.js";

const cart = (overrides: Partial<Cart>): Cart => ({
  subtotalCents: 2_000,
  itemCount: 1,
  destination: "domestic",
  memberTier: "none",
  ...overrides,
});

test("an empty cart ships free", () => {
  assert.equal(shippingFeeCents(cart({ itemCount: 0 })), 0);
});

test("large domestic orders ship free", () => {
  assert.equal(shippingFeeCents(cart({ subtotalCents: 8_000 })), 0);
});

test("small domestic orders pay the base fee", () => {
  assert.equal(shippingFeeCents(cart({})), 599);
});

test("international orders pay per extra item", () => {
  assert.equal(shippingFeeCents(cart({ destination: "international", itemCount: 5 })), 2_299);
});
```

Una herramienta de mutación como StrykerJS, configurada para mutar `src/**/*.ts` y ejecutar estas pruebas, muestra algo así (abreviado):

```text
[Survived] EqualityOperator  src/shipping.ts:21
-   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
+   cart.subtotalCents > FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";

[Survived] ConditionalExpression  src/shipping.ts:21
-   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
+   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || false;

[Survived] EqualityOperator  src/shipping.ts:24
-   const extraItems = cart.itemCount > INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;
+   const extraItems = cart.itemCount >= INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;

Mutation score: 81.25% (13 killed, 3 survived)
```

Cada sobreviviente cuenta una historia distinta:

1. **El límite del umbral.** Ninguna prueba usa un subtotal de exactamente 5000 céntimos, así que `>=` y `>` no se pueden distinguir. Este es precisamente el bug de producción del planteamiento del problema.
2. **El beneficio para miembros.** Todos los fixtures tienen `memberTier: "none"`, así que la regla de «los miembros plus tienen envío gratis» podría desaparecer sin que falle ninguna prueba.
3. **El límite de los artículos extra.** Este es un mutante equivalente. Cuando `itemCount` es 3, el original calcula 0 artículos extra y el mutante calcula `3 - 3`, que también es 0. Ninguna entrada puede distinguirlos, así que lo marcas como equivalente (StrykerJS admite un comentario `// Stryker disable next-line` con una razón) o reescribes la línea como `Math.max(0, cart.itemCount - INCLUDED_ITEMS)`, lo que quita por completo la comparación redundante.

La corrección para los dos primeros son unas cuantas pruebas más precisas:

```typescript
test("the free-shipping threshold is inclusive", () => {
  assert.equal(shippingFeeCents(cart({ subtotalCents: 4_999 })), 599);
  assert.equal(shippingFeeCents(cart({ subtotalCents: 5_000 })), 0);
});

test("plus members ship free domestically regardless of subtotal", () => {
  assert.equal(shippingFeeCents(cart({ memberTier: "plus", subtotalCents: 100 })), 0);
});

test("plus members still pay for international shipping", () => {
  assert.equal(
    shippingFeeCents(cart({ memberTier: "plus", destination: "international" })),
    1_999,
  );
});
```

Vuelve a ejecutar la herramienta y la puntuación llega al 100 % de los mutantes que se pueden matar. Más útil que el número: la suite ahora fija las dos reglas de negocio que el informe de cobertura decía que ya estaban probadas.

Una configuración mínima de StrykerJS para este proyecto vive en `stryker.config.json`. Fija `testRunner` al ejecutor que usas (con el plugin correspondiente instalado), `mutate` a los globs del código fuente, `checkers` a `["typescript"]` para que los mutantes que no pasan la verificación de tipos se descarten antes de ejecutar cualquier prueba, y `thresholds.break` para hacer fallar el build por debajo de una puntuación elegida.

## Cuándo usarlo

- Reglas de negocio centrales (precios, elegibilidad, permisos, movimiento de dinero) donde una regresión silenciosa es cara.
- Cuando la cobertura es alta pero los defectos siguen escapándose, y necesitas averiguar por qué.
- Para revisar la calidad de las pruebas en un pull request, mutando solo las líneas cambiadas.
- Al decidir si las pruebas de un módulo heredado son lo bastante fiables para refactorizar contra ellas.
- Al enseñarle a un equipo cómo es una buena aserción; los mutantes sobrevivientes hacen concreta la lección.

## Cuándo no usarlo

- Sobre todo un código grande en cada ejecución de integración continua (CI). El coste es demasiado alto; limítalo al código cambiado o córrelo cada noche.
- Sobre código de pegamento, código generado, logging y configuración, donde los mutantes son casi todos ruido.
- Cuando la suite de pruebas es lenta o intermitente. Las pruebas de mutación multiplican el tiempo de ejecución y convierten cada prueba intermitente en falsos resultados de «muerto»; arregla primero la suite (ver [Prueba intermitente](../prueba-intermitente/)).
- Como objetivo a maximizar. Perseguir el 100 % invita a pruebas que afirman detalles de implementación y se rompen con cada refactorización.
- Para encontrar nuevas entradas que provocan caídas. Ese es el trabajo de las [Pruebas de fuzzing](../pruebas-de-fuzzing/), que mutan las entradas en lugar del código.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mide si las pruebas verifican el comportamiento, no solo si ejecutan el código | Caro: muchas ejecuciones de pruebas por archivo fuente |
| Produce hallazgos específicos y accionables en líneas exactas | Los mutantes equivalentes necesitan juicio humano y supresión |
| Expone las pruebas faltantes de límites y ramas que la cobertura esconde | Los informes pueden ser largos y ruidosos sin filtrado |
| Difícil de manipular sin escribir aserciones reales | Fomenta pruebas sobreespecificadas si la puntuación se convierte en un objetivo |
| Funciona con tu framework de pruebas existente | El soporte de herramientas varía según el lenguaje y el ejecutor de pruebas |

La tensión central está entre la exhaustividad y el coste, en tiempo de máquina y en atención humana. Mutar todo da el panorama más completo y el informe menos utilizable. La solución práctica, que respalda la experiencia publicada de Google, es mutar solo las líneas que toca un cambio, suprimir los operadores que rara vez llevan a pruebas útiles, y mostrar un puñado de sobrevivientes durante la revisión de código, cuando quien desarrolla ya está pensando en ese código.

## Notas de implementación

- **Ejecuta de forma incremental.** StrykerJS tiene un modo incremental que reutiliza los resultados del código y las pruebas sin cambios; PIT para Java ofrece un soporte de historial parecido. Las ejecuciones basadas en diferencias en los pull requests mantienen la retroalimentación en minutos.
- **Usa cobertura por prueba.** Las herramientas que saben qué pruebas ejecutan qué líneas ejecutan solo esas pruebas por mutante, que es la mayor aceleración individual.
- **Fija un timeout.** Algunos mutantes crean bucles infinitos (`i++` pasa a ser `i--`). Las herramientas tratan un timeout como una muerte, así que asegúrate de que el timeout sea generoso en relación con el tiempo normal de las pruebas.
- **Descarta los mutantes con tipos inválidos.** En TypeScript, un plugin verificador de tipos quita los mutantes que no compilarían, lo que ahorra tiempo y evita sobrevivientes falsos.
- **Lee los sobrevivientes, no solo los cuentes.** Un sobreviviente puede significar una prueba faltante, una aserción faltante, un mutante equivalente o código muerto. Quitar el código muerto es una forma perfectamente válida de matar un mutante.
- **Combínalo con otras técnicas.** Las pruebas de mutación califican una suite; las [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/) y la [Prueba parametrizada](../prueba-parametrizada/) son formas eficientes de escribir las pruebas cargadas de límites que piden.
- **Cuida tus dobles de prueba.** Las pruebas que simulan todo pueden matar mutantes en el código que se prueba y pasar por alto bugs de contrato entre componentes; la puntuación mide solo lo que ejercitan las pruebas.

## Usos conocidos

- StrykerJS (JavaScript y TypeScript), Stryker.NET y Stryker4s (Scala), del proyecto Stryker Mutator.
- PIT (PITest), la opción común para Java y otros lenguajes de la JVM, con plugins para Maven y Gradle.
- mutmut y Cosmic Ray para Python; cargo-mutants para Rust; Infection para PHP.
- Google ejecuta pruebas de mutación basadas en diferencias durante la revisión de código en varios lenguajes, como describen Petrović e Ivanković en «State of Mutation Testing at Google».

## Patrones relacionados

- [Pruebas de fuzzing](../pruebas-de-fuzzing/): mutan las entradas para encontrar caídas; las pruebas de mutación mutan el código para calificar las pruebas.
- [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/): generan muchas entradas contra propiedades enunciadas, lo que tiende a matar los mutantes de límites.
- [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/): las pruebas escritas primero, un comportamiento a la vez, tienden a puntuar bien porque cada línea existe para pasar una prueba.
- [Prueba de caracterización](../prueba-de-caracterización/): las pruebas de mutación te dicen si las pruebas de caracterización fijan suficiente comportamiento antes de una refactorización.
- [Prueba parametrizada](../prueba-parametrizada/): una forma compacta de añadir los casos límite que señalan los sobrevivientes.
- [Pirámide de pruebas](../pirámide-de-pruebas/): las pruebas de mutación son más baratas y más útiles en la capa unitaria rápida.
- [Aserción personalizada](../aserción-personalizada/): las aserciones más precisas matan más mutantes por prueba.

## Referencias y lecturas adicionales

- Richard A. DeMillo, Richard J. Lipton y Frederick G. Sayward, «Hints on Test Data Selection: Help for the Practicing Programmer», *Computer*, IEEE, 1978. <https://doi.org/10.1109/C-M.1978.218136>
- Yue Jia y Mark Harman, «An Analysis and Survey of the Development of Mutation Testing», *IEEE Transactions on Software Engineering*, 2011. <https://doi.org/10.1109/TSE.2010.62>
- Goran Petrović y Marko Ivanković, «State of Mutation Testing at Google», ICSE Software Engineering in Practice, 2018. <https://research.google/pubs/state-of-mutation-testing-at-google/>
- Documentación de Stryker Mutator. <https://stryker-mutator.io/docs/>
- PIT, pruebas de mutación para la JVM. <https://pitest.org/>
- Martin Fowler, «TestCoverage», martinfowler.com, 2012. <https://martinfowler.com/bliki/TestCoverage.html>
- Wikipedia, «Mutation testing». <https://en.wikipedia.org/wiki/Mutation_testing>
