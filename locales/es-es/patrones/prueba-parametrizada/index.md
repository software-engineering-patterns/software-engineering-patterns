---
title: Prueba parametrizada
slug: prueba-parametrizada
category: testing
kind: pattern
summary: Escribe un solo cuerpo de prueba y córrelo contra una tabla de entradas y salidas esperadas, para que cada caso nuevo sea una fila de datos en lugar de una copia de la prueba.
aliases:
  - Prueba guiada por tablas
  - Prueba guiada por datos
  - Prueba tabular
  - Parameterized Test
  - Table-Driven Test
  - Data-Driven Test
  - Tabular Test
tags:
  - unit-testing
  - test-design
  - duplication
  - boundary-values
related:
  - pruebas-basadas-en-propiedades
  - aserción-personalizada
  - constructor-de-datos-de-prueba
  - prueba-en-cuatro-fases
  - preparar-actuar-afirmar
  - pruebas-de-aprobación
  - no-te-repitas
---
# Prueba parametrizada

## Resumen

Una prueba parametrizada separa la lógica de una prueba de los datos con los que se ejecuta. Escribes una sola vez la preparación, la acción y la verificación, y das una tabla de casos, cada uno con sus entradas, su resultado esperado y un nombre. El ejecutor de pruebas convierte cada fila en su propia prueba en el informe, así que añadir cobertura para un nuevo límite es una línea, y la tabla misma se convierte en una especificación legible del comportamiento.

## También conocido como

Prueba guiada por tablas (table-driven test, el nombre habitual en la comunidad de Go), prueba guiada por datos (data-driven test), prueba tabular (tabular test). Gerard Meszaros describe la prueba tabular como una variación de la prueba parametrizada en *xUnit Test Patterns*; en esa variación, varias filas comparten un método de prueba y se informan juntas. La mayoría de los ejecutores modernos informan de cada fila por separado, que es la forma que recomienda esta página.

## Intención

Eliminar la duplicación entre pruebas que solo difieren en sus datos, hacer visible de un vistazo el conjunto de casos cubiertos, y hacer que añadir un caso nuevo sea lo bastante barato para que la gente de verdad lo haga.

## Problema

Una tienda en línea promete fechas de entrega en el checkout. La regla suena simple: el envío estándar tarda tres días hábiles, el exprés uno, los pedidos hechos después del corte de las 14:00 se despachan el siguiente día hábil, y los fines de semana y los días festivos no cuentan. Los clientes lo notan de inmediato cuando la promesa está mal, así que el equipo quiere pruebas exhaustivas.

Las primeras pruebas se escriben una por una:

```typescript
it("delivers standard orders placed Monday morning on Thursday", () => {
  expect(estimateDelivery(new Date("2026-03-02T10:00:00Z"), "standard")).toBe("2026-03-05");
});

it("delivers standard orders placed Monday afternoon on Friday", () => {
  expect(estimateDelivery(new Date("2026-03-02T15:00:00Z"), "standard")).toBe("2026-03-06");
});

// ...eleven more, each a copy with two values changed
```

Para la decimocuarta copia, aparecen tres problemas. Primero, la información interesante (las entradas y salidas) queda enterrada en código repetitivo, así que quien revisa no puede ver qué combinaciones están cubiertas y cuáles faltan. ¿Hay una prueba para un pedido hecho exactamente a las 14:00? ¿Para un pedido en sábado? ¿Para un día festivo en el día de despacho? Responder significa leer cada prueba. Segundo, cuando la firma de la función cambia para recibir la zona horaria del almacén, catorce pruebas necesitan la misma edición. Tercero, escribir un caso nuevo cuesta lo suficiente como para que la gente deje de hacerlo, así que el límite exactamente a las 14:00 nunca recibe una prueba, y ahí es donde vive el bug.

## Contexto y fuerzas

- **Muchos casos, un comportamiento.** Las reglas con límites (cortes, umbrales, calendarios, tramos de impuestos) necesitan muchos ejemplos para precisarse, y los ejemplos solo difieren en los datos.
- **La cobertura debería ser visible.** Quienes revisan necesitan ver qué casos existen y cuáles faltan, idealmente como una tabla.
- **Los fallos deben ser específicos.** Cuando un caso se rompe, el informe debe decir cuál, con un nombre significativo, y los demás casos deben seguir ejecutándose.
- **La duplicación hace caras de cambiar las pruebas.** Las pruebas copiadas y pegadas multiplican el coste de cada cambio de firma.
- **Los cuerpos de prueba genéricos pueden volverse ingeniosos.** Un cuerpo compartido que se ramifica según los datos de la fila para decidir qué verificar es más difícil de leer que pruebas separadas.
- **Los ejemplos son finitos.** Una tabla verifica solo los casos que a alguien se le ocurrieron.

## Solución

Divide la prueba en dos partes:

1. **Una tabla de casos**: un array de registros simples. Cada fila tiene un `name` legible para personas, las entradas y la salida esperada. Las filas son solo datos, sin lógica.
2. **Un cuerpo de prueba**: una función que recibe una fila, hace los pasos de la [Prueba en cuatro fases](../prueba-en-cuatro-fases/) (preparar, ejercitar, verificar, desmontar) y afirma la salida esperada.

Después deja que el framework (o un bucle simple) registre una prueba por fila. Cada fila pasa o falla de forma independiente, aparece en el informe con su nombre y a menudo se puede ejecutar sola.

Los participantes son:

- **Tabla de casos**: las filas, tipadas para que un campo faltante sea un error de compilación.
- **Cuerpo de prueba**: la lógica compartida, libre de condicionales sobre el contenido de la fila.
- **Integración con el ejecutor**: `it.each` en Vitest y Jest, `@ParameterizedTest` con fuentes en JUnit 5, `[TestCase]` en NUnit, `pytest.mark.parametrize`, o `t.Run` dentro de un bucle en Go.
- **Nombre del caso**: una descripción que identifica la fila en la salida de los fallos, como «estándar, pedido el lunes justo a la hora de corte».

Elegir las filas es donde está el oficio. Usa la [partición de equivalencia](https://en.wikipedia.org/wiki/Equivalence_partitioning) para encontrar los grupos de entradas que deberían comportarse igual, toma un representante de cada uno y añade [valores límite](https://en.wikipedia.org/wiki/Boundary-value_analysis) de ambos lados de cada umbral: 13:59 y 14:00, no 10:00 y 16:00.

En qué se distingue de sus vecinos: las [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/) también ejecutan un cuerpo de prueba sobre muchas entradas, pero un generador inventa las entradas y la prueba verifica una propiedad general (por ejemplo, «la fecha de entrega nunca cae en fin de semana»). Una prueba parametrizada usa ejemplos elegidos a mano con salidas esperadas exactas. Las dos se combinan bien: la tabla precisa las reglas que le importan a la gente, y las propiedades buscan los casos que a nadie se le ocurrieron.

## Estructura

```mermaid
flowchart LR
    T["Case table<br/>name, inputs, expected"] --> R["Runner<br/>it.each / loop"]
    R -->|row 1| B1["Test body"]
    R -->|row 2| B2["Test body"]
    R -->|row n| B3["Test body"]
    B1 --> S["System under test"]
    B2 --> S
    B3 --> S
    B1 --> Rep["Report: one result per named row"]
    B2 --> Rep
    B3 --> Rep
```

El ejecutor lee la tabla y crea una prueba por fila, pasándole la fila al mismo cuerpo. Cada cuerpo llama al sistema bajo prueba con las entradas de la fila y verifica la salida esperada de la fila. Los resultados se informan por fila, usando el nombre de la fila, así que un solo caso que falla es fácil de detectar y de volver a ejecutar.

## Ejemplo

La función que se prueba estima una fecha de entrega. Trabaja en UTC para mantener determinista el ejemplo.

```typescript
// shipping/delivery.ts
export type Service = "standard" | "express";

const TRANSIT_BUSINESS_DAYS: Record<Service, number> = { standard: 3, express: 1 };
const CUTOFF_HOUR_UTC = 14;

const isoDay = (d: Date): string => d.toISOString().slice(0, 10);

function isBusinessDay(d: Date, holidays: ReadonlySet<string>): boolean {
  const weekday = d.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(isoDay(d));
}

function nextDay(d: Date): Date {
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

export function estimateDelivery(
  orderedAt: Date,
  service: Service,
  holidays: ReadonlySet<string> = new Set(),
): string {
  if (Number.isNaN(orderedAt.getTime())) throw new RangeError("Invalid order timestamp");

  let day = new Date(Date.UTC(orderedAt.getUTCFullYear(), orderedAt.getUTCMonth(), orderedAt.getUTCDate()));
  const missedCutoff = orderedAt.getUTCHours() >= CUTOFF_HOUR_UTC;
  if (missedCutoff || !isBusinessDay(day, holidays)) {
    do day = nextDay(day); while (!isBusinessDay(day, holidays));
  }

  for (let remaining = TRANSIT_BUSINESS_DAYS[service]; remaining > 0; ) {
    day = nextDay(day);
    if (isBusinessDay(day, holidays)) remaining--;
  }
  return isoDay(day);
}
```

Las pruebas son una tabla tipada y un cuerpo. `it.each` de Vitest interpola `$name` de cada fila en el título de la prueba.

```typescript
// shipping/delivery.test.ts
import { describe, expect, it } from "vitest";
import { estimateDelivery, type Service } from "./delivery";

interface DeliveryCase {
  name: string;
  orderedAt: string; // ISO timestamp, UTC
  service: Service;
  holidays?: readonly string[];
  expected: string;
}

// 2026-03-02 is a Monday; 2026-05-25 is Memorial Day (a Monday).
const cases: readonly DeliveryCase[] = [
  { name: "standard, Monday morning", orderedAt: "2026-03-02T10:00:00Z", service: "standard", expected: "2026-03-05" },
  { name: "standard, one minute before cutoff", orderedAt: "2026-03-02T13:59:00Z", service: "standard", expected: "2026-03-05" },
  { name: "standard, exactly at cutoff", orderedAt: "2026-03-02T14:00:00Z", service: "standard", expected: "2026-03-06" },
  { name: "standard, Friday morning spans weekend", orderedAt: "2026-03-06T10:00:00Z", service: "standard", expected: "2026-03-11" },
  { name: "standard, Saturday order waits for Monday", orderedAt: "2026-03-07T09:00:00Z", service: "standard", expected: "2026-03-12" },
  { name: "express, Friday morning arrives Monday", orderedAt: "2026-03-06T10:00:00Z", service: "express", expected: "2026-03-09" },
  { name: "express, Friday after cutoff arrives Tuesday", orderedAt: "2026-03-06T16:30:00Z", service: "express", expected: "2026-03-10" },
  {
    name: "standard, holiday inside transit window",
    orderedAt: "2026-05-22T10:00:00Z", service: "standard", holidays: ["2026-05-25"], expected: "2026-05-28",
  },
  {
    name: "express, ordered on a holiday",
    orderedAt: "2026-05-25T08:00:00Z", service: "express", holidays: ["2026-05-25"], expected: "2026-05-27",
  },
];

describe("estimateDelivery", () => {
  it.each(cases)("$name", ({ orderedAt, service, holidays = [], expected }) => {
    const actual = estimateDelivery(new Date(orderedAt), service, new Set(holidays));
    expect(actual).toBe(expected);
  });

  it("rejects an invalid timestamp", () => {
    expect(() => estimateDelivery(new Date("not a date"), "standard")).toThrow(RangeError);
  });
});
```

El caso de error es una prueba aparte a propósito. Meterlo en la tabla necesitaría un indicador `expectError` y un `if` en el cuerpo, que es exactamente la lógica condicional en pruebas que el patrón debería evitar. Si tienes varios casos de error, dales su propia tabla y su propio cuerpo.

No necesitas soporte del framework. Con el ejecutor integrado de Node, un bucle hace el mismo trabajo, y este es, en espíritu, el aspecto de las pruebas guiadas por tablas de Go:

```typescript
// shipping/delivery.node.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateDelivery } from "./delivery";
import { cases } from "./delivery.cases";

for (const c of cases) {
  test(`estimateDelivery: ${c.name}`, () => {
    assert.equal(estimateDelivery(new Date(c.orderedAt), c.service, new Set(c.holidays ?? [])), c.expected);
  });
}
```

Aquí la tabla vive en su propio módulo, `delivery.cases.ts`, lo que facilita compartirla entre ejecutores o revisarla con una persona dueña del producto a la que le importan las promesas de entrega pero no TypeScript.

## Cuándo usarlo

- Un comportamiento necesita muchos ejemplos que solo difieren en entradas y salidas esperadas: cálculos, analizadores, validadores, calendarios, reglas de precios e impuestos, tablas de transiciones de estado.
- Estás cubriendo límites y particiones de forma sistemática y quieres que la cobertura se pueda revisar como una tabla.
- Un informe de bug te da una entrada concreta que falla; añadirla como una fila nueva es la prueba de regresión más rápida.
- Ya existen varias pruebas casi idénticas que siguen necesitando las mismas ediciones.
- Personas que no programan (analistas, dueños de producto) deberían poder leer o sugerir casos.

## Cuándo no usarlo

- Los casos necesitan una preparación distinta o aserciones distintas. Las pruebas separadas son más claras que un cuerpo lleno de sentencias `if`.
- Solo hay uno o dos casos; una tabla añade ceremonia sin beneficio.
- Cada caso es un escenario de negocio distinto con su propia historia; las pruebas individuales con nombre (quizá en forma de [Dado-cuando-entonces](../dado-cuando-entonces/)) comunican mejor.
- Quieres explorar un espacio de entradas enorme en lugar de enumerar ejemplos; usa las [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/).
- La salida esperada es grande y compleja (un informe generado, un documento JSON grande); las [Pruebas de aprobación](../pruebas-de-aprobación/) lo gestionan mejor que valores esperados escritos a mano en una tabla.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Añadir un caso cuesta una fila | Es fácil sobregeneralizar el cuerpo compartido con condicionales |
| Los casos cubiertos son visibles y se pueden revisar como una tabla | El stack trace de una fila que falla apunta al cuerpo compartido, no a la fila |
| Un solo lugar que actualizar cuando cambia la API | Las filas largas con muchos campos resultan difíciles de recorrer |
| Cada fila se informa y falla de forma independiente | Las tablas fomentan muchos casos parecidos en lugar de unos pocos bien elegidos |
| Funciona con cualquier ejecutor, incluso un bucle simple | Solo cubre los ejemplos que a alguien se le ocurrió escribir |

La tensión central está entre la generalidad y la claridad. El cuerpo compartido es todo el punto, pero cada vez que lo amplías para aceptar un tipo más de caso (un indicador opcional, otra aserción, un paso de preparación especial), resulta más difícil de leer y más fácil de hacer mal. Mantén aburrido el cuerpo y tontas las filas. Cuando un caso nuevo no encaje, escribe una prueba nueva o una segunda tabla, en lugar de enseñarle un truco nuevo al cuerpo existente.

## Notas de implementación

- **Nombra siempre las filas.** Los nombres basados en índices («caso 7») hacen crípticos los fallos. Pon el nombre primero en cada fila para que sirva también de documentación.
- **Tipa la tabla.** Una interfaz tipada para las filas detecta los campos faltantes y los errores tipográficos en tiempo de compilación.
- **Mantén las filas como datos.** Si las filas contienen closures o llamadas a constructores, mantenlas cortas y declarativas. Un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/) con una o dos sobrescrituras por fila funciona bien para entradas complejas; construye el objeto dentro del cuerpo a partir de las sobrescrituras de la fila para que cada fila reciba un objeto nuevo.
- **Evita el estado mutable compartido.** Las filas que comparten un objeto pueden filtrarse cambios entre sí, y algunos ejecutores ejecutan las filas de forma concurrente.
- **Usa el producto cruzado con moderación.** `describe.each` sobre una tabla e `it.each` sobre otra multiplican los casos rápidamente. Una [explosión combinatoria](https://en.wikipedia.org/wiki/Combinatorial_explosion) de pruebas lentas no le sirve a nadie; elige los pares a propósito.
- **Usa una aserción personalizada para resultados ricos.** Si la verificación necesita varias comprobaciones, una [Aserción personalizada](../aserción-personalizada/) mantiene corto el cuerpo y el mensaje de fallo específico de la fila.
- **Ordena y agrupa las filas.** Agrupa por partición (antes del corte, después del corte, fin de semana, día festivo) para que los vacíos sean visibles.
- **Verifica que las filas puedan fallar.** Al añadir un lote de filas, rompe temporalmente la implementación y confirma que fallan las filas esperadas; así detectas las tablas que prueban menos de lo que aparentan.

## Usos conocidos

- JUnit 5 ofrece `@ParameterizedTest` con fuentes como `@ValueSource`, `@CsvSource` y `@MethodSource`.
- El paquete estándar `testing` de Go no tiene sintaxis especial, y el modismo de la comunidad es un slice de structs que se recorre con `t.Run`, documentado en la wiki de Go como pruebas guiadas por tablas.
- pytest ofrece `@pytest.mark.parametrize`; NUnit ofrece `[TestCase]` y `[TestCaseSource]`; xUnit.net ofrece `[Theory]` con `[InlineData]`.
- Jest y Vitest ofrecen `it.each` y `describe.each`, con sintaxis de tabla tanto de arrays como de plantillas etiquetadas.
- GoogleTest admite pruebas parametrizadas por valor mediante `TEST_P` e `INSTANTIATE_TEST_SUITE_P`.

## Patrones relacionados

- [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/): entradas generadas y propiedades generales en lugar de filas elegidas a mano y salidas exactas.
- [Aserción personalizada](../aserción-personalizada/): mantiene corta la verificación del cuerpo compartido y descriptivos sus fallos.
- [Constructor de datos de prueba](../constructor-de-datos-de-prueba/): permite que cada fila declare solo las sobrescrituras que la hacen especial.
- [Prueba en cuatro fases](../prueba-en-cuatro-fases/): la estructura que sigue el cuerpo compartido para cada fila.
- [Preparar-actuar-afirmar](../preparar-actuar-afirmar/): la misma estructura en el vocabulario más común.
- [Pruebas de aprobación](../pruebas-de-aprobación/): lo que mejor encaja cuando las salidas esperadas son demasiado grandes para escribirlas en una tabla.
- [No te repitas](../no-te-repitas/): el principio que el patrón aplica al código de prueba, dentro de ciertos límites.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Parameterized Test y sus variaciones Tabular Test y Loop-Driven Test. <http://xunitpatterns.com/Parameterized%20Test.html>
- Wiki de Go, «TableDrivenTests». <https://go.dev/wiki/TableDrivenTests>
- Dave Cheney, «Prefer table driven tests», 2019. <https://dave.cheney.net/2019/05/07/prefer-table-driven-tests>
- JUnit 5 User Guide, «Parameterized Tests». <https://junit.org/junit5/docs/current/user-guide/>
- Referencia de la API de Vitest, `test.each` y `describe.each`. <https://vitest.dev/api/>
- Documentación de pytest, «How to parametrize fixtures and test functions». <https://docs.pytest.org/en/stable/how-to/parametrize.html>
- Documentación de Node.js, «Test runner». <https://nodejs.org/api/test.html>
- Wikipedia, «Data-driven testing». <https://en.wikipedia.org/wiki/Data-driven_testing>
