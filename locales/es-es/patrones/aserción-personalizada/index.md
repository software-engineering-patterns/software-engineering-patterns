---
title: Aserción personalizada
slug: aserción-personalizada
category: testing
kind: pattern
summary: Envuelve una verificación recurrente y propia del dominio en una función de aserción con nombre que declara la expectativa en una línea y explica los fallos en términos del dominio.
aliases:
  - Aserción a medida
  - Matcher personalizado
  - Aserción del dominio
  - Custom Assertion
  - Bespoke Assertion
  - Custom Matcher
  - Domain Assertion
tags:
  - assertions
  - unit-testing
  - readability
  - diagnostics
related:
  - prueba-en-cuatro-fases
  - preparar-actuar-afirmar
  - constructor-de-datos-de-prueba
  - prueba-parametrizada
  - pruebas-de-aprobación
  - interfaz-que-revela-la-intención
  - prueba-frágil
---
# Aserción personalizada

## Resumen

Una aserción personalizada es una función auxiliar de pruebas que verifica una condición significativa sobre el sistema bajo prueba y falla con un mensaje que explica qué salió mal en el lenguaje del dominio. En lugar de cinco llamadas `expect` de bajo nivel que comparan campos uno por uno, la prueba dice `assertLedgerBalanced(entries)` o `expect(total).toEqualMoney(usd(42_00))`. La prueba se lee como una especificación, la lógica de verificación vive en un solo lugar, y un fallo te dice qué se rompió en lugar de qué línea de un bloque largo resultó fallar primero.

## También conocido como

Aserción a medida (bespoke assertion; Gerard Meszaros lista este alias en *xUnit Test Patterns*). En los frameworks con bibliotecas de matchers, la misma idea es un matcher personalizado (custom matcher): los matchers de Hamcrest en Java, los matchers con `expect.extend` en Jest y Vitest, las clases de aserciones personalizadas de AssertJ. Meszaros también nombra variaciones, entre ellas Custom Equality Assertion, Object Attribute Equality Assertion, Domain Assertion, Diagnostic Assertion y Verification Method.

## Intención

Elevar el paso de verificación de una prueba al nivel del dominio, eliminar la lógica de verificación duplicada entre pruebas y hacer que los fallos de las pruebas se diagnostiquen solos.

## Problema

Imagina el módulo de facturación de un negocio de suscripciones. Registra cada evento financiero como un conjunto de líneas de [contabilidad por partida doble](https://en.wikipedia.org/wiki/Double-entry_bookkeeping): un reembolso carga a «reembolsos» y abona a «cuentas por cobrar», un prorrateo divide un cargo entre dos planes, y una conversión de moneda registra asientos en dos monedas. Un invariante debe cumplirse después de cada operación: para cada moneda, los cargos son iguales a los abonos.

Las pruebas verifican ese invariante a mano. Una típica termina así:

```typescript
const usd = entries.filter((e) => e.currency === "USD");
const debits = usd.filter((e) => e.side === "debit").reduce((s, e) => s + e.amountCents, 0);
const credits = usd.filter((e) => e.side === "credit").reduce((s, e) => s + e.amountCents, 0);
expect(debits).toBe(credits);
```

Ese bloque aparece, con pequeñas diferencias, en cuarenta pruebas. Algunas verifican solo USD, así que un bug que desbalancea los asientos en EUR se cuela. Algunas suman con dólares en punto flotante en lugar de céntimos enteros. Cuando una falla, el mensaje dice `expected 129900 to be 130000`, y quien desarrolla debe volver a leer la prueba, ejecutarla de nuevo con un depurador e imprimir los asientos para descubrir que una línea de prorrateo se registró dos veces.

Las comparaciones de dinero tienen el mismo problema. Las pruebas escriben `expect(invoice.total.amountCents).toBe(4200)` y olvidan verificar la moneda, o comparan objetos completos con `toEqual` y obtienen una diferencia estructural de campos internos que esconde lo único que importa.

Cada prueba reimplementa una regla del dominio, algunas lo hacen mal, y todas explican mal los fallos.

## Contexto y fuerzas

- **Las pruebas son documentación.** El paso de verificación debería leerse como el resultado esperado, no como la aritmética que se usa para verificarlo.
- **La lógica de verificación duplicada se desvía.** Cuarenta copias de una verificación de invariante se convierten en cuarenta invariantes ligeramente distintos.
- **Los fallos deberían diagnosticarse solos.** Una prueba que falla en la integración continua (CI) debería decirte qué está mal sin una sesión de depuración.
- **Las aserciones genéricas no saben nada del dominio.** `toEqual` compara estructura, no significado; no puede saber que dos valores `Money` con monedas distintas nunca son iguales.
- **Las funciones auxiliares pueden esconder demasiado.** Una aserción que verifica doce cosas en silencio hace sorprendentes los fallos y vaga la intención de la prueba.
- **Las funciones auxiliares de aserción también son código.** Una aserción personalizada con bugs puede dejar pasar todo, así que necesita ser simple y estar probada.

## Solución

Extrae la verificación recurrente a una función con nombre (o a un matcher del framework) que:

1. **Recibe los valores del dominio como argumentos**, como una lista de asientos contables o un importe de dinero real y uno esperado.
2. **Hace la verificación con las reglas del dominio**, en un solo lugar.
3. **Falla con un mensaje del dominio** que incluye los valores reales relevantes: qué moneda está desbalanceada y por cuánto, qué asientos estuvieron involucrados.
4. **Lanza el tipo de fallo de aserción del framework**, para que el ejecutor de pruebas la informe como una aserción fallida y no como un error inesperado.

Los participantes son:

- **Prueba**: llama a la aserción en su fase de verificación, normalmente con una sola línea.
- **Aserción personalizada**: la función o el matcher que encapsula la verificación y el mensaje de fallo.
- **Facilidades de aserción integradas**: el `AssertionError` del framework, su impresor de diferencias o su contexto de matchers, sobre los que se construye la aserción personalizada.
- **Tipos del dominio**: los valores que se verifican, a menudo producidos por un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/) en la fase de preparación.

Hay dos formas comunes. Una **aserción como función** (`assertLedgerBalanced(entries)`) funciona en cualquier framework de pruebas y es la opción más simple. Un **matcher registrado** (`expect(entries).toBeBalanced()`) se conecta al estilo fluido `expect` del framework, obtiene la negación (`not.toBeBalanced()`) gratis y puede participar en las coincidencias asimétricas dentro de `toEqual`.

Una aserción personalizada es distinta de una verificación de [Pruebas de aprobación](../pruebas-de-aprobación/), que compara una salida completa contra un snapshot guardado y aprobado por una persona. Una aserción personalizada codifica una regla; una prueba de aprobación registra un ejemplo. También es distinta de una expectativa de un [Objeto simulado](../objeto-simulado/), que verifica las interacciones con los colaboradores en lugar del estado de un resultado.

## Estructura

```mermaid
sequenceDiagram
    participant T as Test
    participant S as System under test
    participant A as Custom assertion
    participant F as Test framework
    T->>S: exercise (post refund)
    S-->>T: ledger entries
    T->>A: assertLedgerBalanced(entries)
    A->>A: sum debits and credits per currency
    alt balanced
        A-->>T: return
    else unbalanced
        A->>F: throw AssertionError("EUR unbalanced by 4.50 ...")
        F-->>T: test fails with domain message
    end
```

La prueba le entrega su resultado a la aserción y sigue adelante. La aserción es dueña de la regla y del mensaje. Cuando falla, el framework muestra el mensaje personalizado y el punto de llamada en la prueba, así que quien lee ve tanto la regla rota como la prueba que la rompió.

## Ejemplo

Los tipos del dominio son pequeños: dinero en céntimos enteros, y asientos contables.

```typescript
// billing/money.ts
export type Currency = "USD" | "EUR" | "GBP";

export interface Money {
  readonly amountCents: number;
  readonly currency: Currency;
}

export const usd = (cents: number): Money => ({ amountCents: cents, currency: "USD" });
export const eur = (cents: number): Money => ({ amountCents: cents, currency: "EUR" });

export const formatMoney = (m: Money): string =>
  `${(m.amountCents / 100).toFixed(2)} ${m.currency}`;

// billing/ledger.ts
export interface LedgerEntry {
  readonly account: string;
  readonly side: "debit" | "credit";
  readonly amountCents: number;
  readonly currency: Currency;
  readonly memo: string;
}
```

La primera aserción personalizada es una función simple. Funciona con cualquier ejecutor, usa el propio `AssertionError` de Node y se recorta del stack trace para que el fallo apunte a la prueba.

```typescript
// test/assertions/ledger.ts
import { AssertionError } from "node:assert";
import type { Currency, LedgerEntry } from "../../billing/ledger";
import { formatMoney } from "../../billing/money";

export function assertLedgerBalanced(entries: readonly LedgerEntry[]): void {
  if (entries.length === 0) {
    throw new AssertionError({
      message: "Expected a balanced ledger, but no entries were posted",
      stackStartFn: assertLedgerBalanced,
    });
  }

  const net = new Map<Currency, number>();
  for (const e of entries) {
    const signed = e.side === "debit" ? e.amountCents : -e.amountCents;
    net.set(e.currency, (net.get(e.currency) ?? 0) + signed);
  }

  const problems = [...net]
    .filter(([, cents]) => cents !== 0)
    .map(([currency, cents]) => {
      const heavier = cents > 0 ? "debits" : "credits";
      const lines = entries
        .filter((e) => e.currency === currency)
        .map((e) => `    ${e.side.padEnd(6)} ${e.account.padEnd(22)} ${formatMoney(e)}  ${e.memo}`)
        .join("\n");
      return `  ${currency}: ${heavier} exceed by ${formatMoney({ amountCents: Math.abs(cents), currency })}\n${lines}`;
    });

  if (problems.length > 0) {
    throw new AssertionError({
      message: `Expected debits to equal credits in every currency:\n${problems.join("\n")}`,
      actual: Object.fromEntries(net),
      expected: Object.fromEntries([...net.keys()].map((c) => [c, 0])),
      operator: "assertLedgerBalanced",
      stackStartFn: assertLedgerBalanced,
    });
  }
}
```

La segunda es un matcher registrado de Vitest para el dinero. Se niega a tratar como iguales importes en monedas distintas e imprime los valores como los leería una persona.

```typescript
// test/assertions/money-matchers.ts
import { expect } from "vitest";
import { formatMoney, type Money } from "../../billing/money";

interface MoneyMatchers<R = unknown> {
  toEqualMoney(expected: Money): R;
}

declare module "vitest" {
  interface Assertion<T = any> extends MoneyMatchers<T> {}
  interface AsymmetricMatchersContaining extends MoneyMatchers {}
}

expect.extend({
  toEqualMoney(received: Money, expected: Money) {
    const sameCurrency = received.currency === expected.currency;
    const pass = sameCurrency && received.amountCents === expected.amountCents;
    const reason = sameCurrency ? "" : " (currencies differ)";
    return {
      pass,
      message: () =>
        this.isNot
          ? `expected ${formatMoney(received)} not to equal ${formatMoney(expected)}`
          : `expected ${formatMoney(received)} to equal ${formatMoney(expected)}${reason}`,
      actual: formatMoney(received),
      expected: formatMoney(expected),
    };
  },
});
```

Registra el matcher una vez en el archivo de preparación de Vitest (`setupFiles` en la configuración), y las pruebas se leen como afirmaciones sobre la facturación:

```typescript
// test/refunds.test.ts
import { describe, expect, it } from "vitest";
import { issuePartialRefund, prorateUpgrade } from "../billing/refunds";
import { eur, usd } from "../billing/money";
import { assertLedgerBalanced } from "./assertions/ledger";
import { anInvoice } from "./builders";

describe("partial refunds", () => {
  it("posts a balanced set of entries", () => {
    const invoice = anInvoice().withTotal(usd(129_00)).build();

    const result = issuePartialRefund(invoice, usd(30_00));

    assertLedgerBalanced(result.entries);
    expect(result.refunded).toEqualMoney(usd(30_00));
  });

  it("keeps the invoice currency for euro customers", () => {
    const invoice = anInvoice().withTotal(eur(80_00)).build();

    const result = issuePartialRefund(invoice, eur(10_00));

    expect(result.remainingBalance).toEqualMoney(eur(70_00));
  });
});

describe("plan upgrades", () => {
  it("balances proration across both plans", () => {
    const entries = prorateUpgrade({ fromPlan: "basic", toPlan: "pro", daysRemaining: 12 });
    assertLedgerBalanced(entries);
  });
});
```

Cuando el código de prorrateo registra un abono sin su cargo correspondiente, el fallo ya no dice `expected 129900 to be 130000`. Dice:

```text
Expected debits to equal credits in every currency:
  USD: credits exceed by 4.50 USD
    debit  accounts-receivable    12.00 USD  pro plan, 12 days
    credit revenue:pro            12.00 USD  pro plan, 12 days
    credit revenue:basic           4.50 USD  basic plan credit
```

El bug es visible en el informe: un abono del plan básico no tiene cargo correspondiente.

## Cuándo usarlo

- La misma verificación de varios pasos aparece en varias pruebas, con pequeñas variaciones que pueden o no ser intencionales.
- La verificación codifica una regla del dominio (libros balanceados, transiciones de estado válidas, igualdad de dinero) que la igualdad genérica no puede expresar.
- Los fallos en un área son difíciles de diagnosticar con los mensajes predeterminados, y quienes desarrollan siguen añadiendo `console.log` para entenderlas.
- Comparas objetos cuya igualdad significativa difiere de la igualdad estructural: ignorar IDs o marcas de tiempo generados, comparar dinero con su moneda, comparar fechas con precisión de día.
- Quieres pruebas legibles para personas que conocen el dominio pero no el framework.

## Cuándo no usarlo

- La verificación ocurre una sola vez. Déjala en línea; una función auxiliar que usa una sola prueba es indirección sin recompensa.
- Un matcher integrado ya lo dice con claridad (`toContain`, `toMatchObject`, `toThrow` con un mensaje).
- La aserción agruparía verificaciones sin relación bajo un nombre vago como `assertOrderIsCorrect`; divídela o conserva las aserciones explícitas.
- Quieres verificar una salida grande y compleja cuya forma esperada es más fácil de revisar que de describir; considera en su lugar las [Pruebas de aprobación](../pruebas-de-aprobación/).
- La función auxiliar necesitaría lógica con ramas según el caso de prueba para decidir qué verificar. Esa lógica va en pruebas separadas o en una [Prueba parametrizada](../prueba-parametrizada/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las pruebas declaran los resultados en lenguaje del dominio | Quien lee debe ir a buscar qué verifica la aserción |
| Una implementación de cada regla, así que las pruebas coinciden | Un bug en la aserción puede hacer que muchas pruebas pasen indebidamente |
| Los mensajes de fallo explican el problema en términos del dominio | Escribir buenos mensajes cuesta esfuerzo de entrada |
| Quita la aritmética duplicada de los cuerpos de las pruebas | El registro de matchers tipados añade código repetitivo específico del framework |
| Los matchers se componen con la negación y las coincidencias asimétricas | Las aserciones demasiado amplias esconden qué propiedad falló |

La tensión central es abstracción frente a transparencia. Una aserción personalizada acorta la prueba escondiendo la lógica de verificación, y esconder lógica solo es seguro cuando el nombre dice exactamente qué se verifica y el mensaje de fallo revela los detalles. Mantén cada aserción estrecha (una regla, un nombre), deja que su mensaje lleve la evidencia, y el intercambio te favorece. Cuando una aserción empieza a aceptar indicadores de opciones para activar y desactivar verificaciones, se ha convertido en un segundo framework de pruebas; divídela.

## Notas de implementación

- **Falla con el tipo de aserción del framework.** Lanzar un `Error` simple funciona, pero los ejecutores y los IDE presentan `AssertionError` (con `actual` y `expected`) como un fallo de aserción como se debe, a menudo con una diferencia.
- **Recorta el stack.** La opción `stackStartFn` de Node (o `Error.captureStackTrace`) mantiene el fallo apuntando a la línea de la prueba en lugar de al interior de la función auxiliar.
- **Incluye evidencia en el mensaje.** Muestra los valores que hicieron fallar la regla, formateados para personas. Un mensaje es el depurador más barato que vas a escribir.
- **Prueba la aserción.** Meszaros llama a esto un Custom Assertion Test: unas cuantas pruebas que le dan a la aserción entradas que pasan y que fallan y verifican su resultado y su mensaje. Vale la pena para cualquier cosa que tenga aritmética.
- **Escríbela primero con pruebas, por extracción.** Escribe primero las verificaciones torpes en línea en dos o tres pruebas, después extrae la parte común. Nombrarás la aserción a partir de una necesidad real en lugar de adivinar.
- **Cuida la negación.** Con los matchers registrados, asegúrate de que el mensaje se lea bien para `.not`; Vitest y Jest exponen `this.isNot` para esto.
- **Mantenla libre de efectos secundarios.** Una aserción que muta su entrada o llama al sistema bajo prueba hace que las pruebas dependan del orden.
- **Combínala con constructores.** Un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/) recorta la fase de preparación y una aserción personalizada recorta la verificación, dejando la acción como el centro visible de una [Prueba en cuatro fases](../prueba-en-cuatro-fases/) o de una prueba de [Preparar-actuar-afirmar](../preparar-actuar-afirmar/).

## Usos conocidos

- Jest y Vitest admiten matchers personalizados mediante `expect.extend`, y el paquete de la comunidad jest-extended es una gran colección de ellos.
- Hamcrest, disponible para Java y varios otros lenguajes, está construido alrededor de objetos matcher componibles; `assertThat` de JUnit 4 aceptaba directamente matchers de Hamcrest.
- AssertJ fomenta las clases de aserciones propias de cada proyecto e incluye un generador que las crea a partir de las clases del dominio.
- Chai admite plugins que añaden aserciones propias del dominio a sus estilos `expect` y `should`.
- Testify para Go y el modelo de restricciones de NUnit ofrecen puntos de extensión comparables.

## Patrones relacionados

- [Prueba en cuatro fases](../prueba-en-cuatro-fases/): las aserciones personalizadas mantienen la fase de verificación en una línea clara.
- [Preparar-actuar-afirmar](../preparar-actuar-afirmar/): el mismo beneficio, en el vocabulario más común de tres pasos.
- [Constructor de datos de prueba](../constructor-de-datos-de-prueba/): la contraparte para la fase de preparación.
- [Prueba parametrizada](../prueba-parametrizada/): los casos guiados por tablas a menudo comparten una aserción personalizada.
- [Pruebas de aprobación](../pruebas-de-aprobación/): una alternativa cuando el resultado esperado es más fácil de revisar que de enunciar como regla.
- [Interfaz que revela la intención](../interfaz-que-revela-la-intención/): el principio de nombrado detrás de un buen nombre de aserción.
- [Prueba frágil](../prueba-frágil/): centralizar las verificaciones en un solo lugar reduce el número de pruebas que se rompen cuando cambian los detalles de una regla.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Custom Assertion y sus variaciones. <http://xunitpatterns.com/Custom%20Assertion.html>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Discute los diagnósticos de fallos legibles y los matchers de Hamcrest. <http://www.growing-object-oriented-software.com/>
- Documentación de Vitest, «Extending Matchers». <https://vitest.dev/guide/extending-matchers>
- Documentación de Jest, «Expect», incluido `expect.extend`. <https://jestjs.io/docs/expect>
- Documentación de Node.js, «Assert», incluido `AssertionError`. <https://nodejs.org/api/assert.html>
- Documentación de AssertJ, incluidas las aserciones personalizadas. <https://assertj.github.io/doc/>
- Sitio del proyecto Hamcrest. <https://hamcrest.org/>
- Wikipedia, «Assertion (software development)». <https://en.wikipedia.org/wiki/Assertion_(software_development)>
