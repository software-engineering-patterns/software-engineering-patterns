---
title: Preparar-actuar-afirmar
slug: preparar-actuar-afirmar
category: testing
kind: pattern
summary: Organiza cada prueba en tres bloques visibles, preparar la situación, hacer la única cosa que se prueba y verificar el resultado, para que cualquier persona que la lea vea de un vistazo qué se está probando.
aliases:
  - AAA
  - 3A
  - Arrange-Act-Assert
tags:
  - unit-testing
  - test-structure
  - readability
related:
  - dado-cuando-entonces
  - prueba-en-cuatro-fases
  - aserción-personalizada
  - constructor-de-datos-de-prueba
  - fixture-nuevo
  - prueba-parametrizada
  - desarrollo-guiado-por-pruebas
---
# Preparar-actuar-afirmar

## Resumen

Preparar-actuar-afirmar (AAA, por Arrange-Act-Assert) estructura el cuerpo de una prueba en tres bloques en un orden fijo: preparar los objetos y datos que necesita la prueba, actuar invocando el único comportamiento que se prueba, y afirmar que ocurrió el resultado esperado. Los bloques se separan visualmente, normalmente con una línea en blanco, a veces con comentarios. Es la organización más usada para las [pruebas unitarias](https://en.wikipedia.org/wiki/Unit_testing), porque hace legible el propósito de una prueba en segundos.

## También conocido como

AAA, o «3A», el nombre que usó Bill Wake cuando describió el patrón en 2001.

## Intención

Hacer que cada prueba cuente una historia corta y predecible, para que quien la lea encuentre el comportamiento que se prueba, las precondiciones de las que depende y la expectativa que verifica sin leer la prueba línea por línea.

## Problema

Imagina un archivo de pruebas de un servicio de inventario que ha crecido durante dos años. Una prueba recibe existencias, reserva algunas, verifica la disponibilidad, vuelve a reservar, verifica el error, libera una reserva y verifica la disponibilidad otra vez. Otra prueba crea el inventario a mitad de camino, después de dos aserciones sobre otro objeto. Una tercera llama al método que se prueba dentro de un argumento de `assert.equal`, así que la llamada y la verificación son una sola línea, y quien la lee tiene que descifrar qué parte es el comportamiento y qué parte es la expectativa.

Cuando una de estas pruebas falla en la integración continua, la persona de guardia abre el archivo y ve una línea roja en mitad de 40 líneas de preparación, llamadas y verificaciones entremezcladas. ¿El fallo fue en la primera reserva o en la segunda? ¿El estado está mal por el comportamiento que se prueba o por un paso anterior? Nadie lo puede saber sin un depurador. Peor aún, nadie puede saber *para qué* era la prueba, así que nadie sabe si la corrección correcta va en el código o en la prueba.

La causa de fondo no es el código malo que se prueba. Son pruebas sin una forma consistente. Cada una se escribió en el orden que se le ocurrió a quien la escribió, y cada una hace varias cosas.

## Contexto y fuerzas

- **Las pruebas se leen mucho con más frecuencia de lo que se escriben.** Se leen durante la revisión de código, cuando fallan, y cuando alguien quiere saber cómo se supone que se usa una clase.
- **Una prueba debería verificar un comportamiento.** Una prueba que ejercita tres comportamientos falla por tres razones y no documenta claramente ninguno.
- **La preparación suele ser larga; la acción casi nunca.** La línea interesante se pierde fácilmente entre los preparativos.
- **La consistencia baja el coste de leer.** Si cada prueba en un código tiene la misma forma, la mirada de quien lee va directo al bloque de en medio.
- **Algunos comportamientos producen un valor, otros cambian el estado, otros lanzan excepciones.** La estructura tiene que funcionar para los tres.
- **La ceremonia también es un coste.** Los comentarios obligatorios y las capas de funciones auxiliares en una prueba de tres líneas añaden ruido.

## Solución

Escribe cada prueba como tres bloques, en este orden, y mantenlos separados:

- **Preparar.** Crea el [sistema bajo prueba](https://en.wikipedia.org/wiki/System_under_test) (SUT), sus colaboradores y los datos de entrada. Pon el SUT en el estado que necesita el escenario. Nada aquí debería ser lo que estás probando.
- **Actuar.** Invoca el comportamiento que se prueba, idealmente en una sola sentencia. Captura el valor devuelto, o el error lanzado, en una variable.
- **Afirmar.** Verifica el resultado: el valor devuelto, el nuevo estado del SUT o la interacción con un colaborador. Afirma solo cosas que se siguen de la acción.

Una línea en blanco entre los bloques suele bastar. Comentarios como `// Arrange` ayudan cuando los bloques son largos o cuando un equipo está aprendiendo el hábito, y son ruido cuando cada bloque es una línea.

Las reglas que hacen funcionar el patrón son breves. Cada prueba tiene exactamente una acción. Las aserciones nunca van antes de la acción (salvo las aserciones de guarda que verifican la preparación, que van al final del bloque de preparar). Y el bloque de actuar no contiene preparación ni verificaciones, para que quien lee pueda señalarlo y decir «de esto trata la prueba».

## Estructura

```mermaid
flowchart LR
    A["Arrange: build SUT, collaborators, inputs"] --> B["Act: call one behavior"]
    B --> C["Assert: check result, state, or interactions"]
```

El flujo corre estrictamente de izquierda a derecha, una sola vez. Si te descubres queriendo una flecha de Afirmar de vuelta a Actuar, tienes dos pruebas en una, y la cura es dividirlas. El bloque de preparar puede ser tan largo como lo necesite el escenario, aunque uno largo es una pista para extraer un constructor o una función auxiliar de fixture. El bloque de actuar debería ser lo bastante corto para leerse de un vistazo.

## Ejemplo

El servicio de inventario de abajo lleva el registro de las existencias disponibles y las reservas de una tienda en línea. Recibe una función de reloj para que las pruebas puedan controlar el tiempo.

```typescript
type Sku = string;

export class OutOfStockError extends Error {
  constructor(readonly sku: Sku, readonly requested: number, readonly available: number) {
    super(`Cannot reserve ${requested} of ${sku}; only ${available} available`);
    this.name = "OutOfStockError";
  }
}

export interface Reservation {
  id: string;
  sku: Sku;
  quantity: number;
  expiresAt: Date;
}

export class Inventory {
  private readonly onHand = new Map<Sku, number>();
  private readonly reserved = new Map<Sku, number>();
  private nextId = 1;

  constructor(private readonly now: () => Date, private readonly holdMinutes = 15) {}

  receive(sku: Sku, quantity: number): void {
    this.onHand.set(sku, (this.onHand.get(sku) ?? 0) + quantity);
  }

  available(sku: Sku): number {
    return (this.onHand.get(sku) ?? 0) - (this.reserved.get(sku) ?? 0);
  }

  reserve(sku: Sku, quantity: number): Reservation {
    const available = this.available(sku);
    if (quantity > available) throw new OutOfStockError(sku, quantity, available);
    this.reserved.set(sku, (this.reserved.get(sku) ?? 0) + quantity);
    const expiresAt = new Date(this.now().getTime() + this.holdMinutes * 60_000);
    return { id: `res-${this.nextId++}`, sku, quantity, expiresAt };
  }
}
```

Este es el tipo de prueba que describía la sección del problema. Funciona, pero prueba tres comportamientos y entremezcla preparación, acciones y verificaciones:

```typescript
test("inventory works", () => {
  const inventory = new Inventory(() => new Date("2026-03-01T10:00:00Z"));
  inventory.receive("KETTLE-01", 10);
  assert.equal(inventory.reserve("KETTLE-01", 3).quantity, 3);
  assert.equal(inventory.available("KETTLE-01"), 7);
  assert.throws(() => inventory.reserve("KETTLE-01", 8));
  inventory.receive("KETTLE-01", 5);
  assert.equal(inventory.reserve("KETTLE-01", 8).expiresAt.toISOString(), "2026-03-01T10:15:00.000Z");
});
```

Dividida por comportamiento y organizada como preparar-actuar-afirmar, la misma cobertura se lee como una especificación. Las pruebas usan el ejecutor de pruebas integrado de Node y aserciones estrictas:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { Inventory, OutOfStockError } from "./inventory.js";

const tenAm = () => new Date("2026-03-01T10:00:00Z");

test("reserving stock reduces what is available", () => {
  // Arrange
  const inventory = new Inventory(tenAm);
  inventory.receive("KETTLE-01", 10);

  // Act
  inventory.reserve("KETTLE-01", 3);

  // Assert
  assert.equal(inventory.available("KETTLE-01"), 7);
});

test("a reservation expires after the hold period", () => {
  const inventory = new Inventory(tenAm, 15);
  inventory.receive("KETTLE-01", 10);

  const reservation = inventory.reserve("KETTLE-01", 1);

  assert.deepEqual(reservation.expiresAt, new Date("2026-03-01T10:15:00Z"));
});

test("reserving more than is available is rejected and changes nothing", () => {
  const inventory = new Inventory(tenAm);
  inventory.receive("KETTLE-01", 2);

  const act = () => inventory.reserve("KETTLE-01", 5);

  assert.throws(act, OutOfStockError);
  assert.equal(inventory.available("KETTLE-01"), 2);
});
```

Fíjate en algunos detalles. La primera prueba usa comentarios porque es la primera del archivo y fija la convención; las demás se apoyan en líneas en blanco. La tercera prueba captura la acción como una función, `act`, porque `assert.throws` necesita llamarla; la acción sigue siendo una sola línea con nombre. Y la tercera prueba tiene dos aserciones. Está bien: ambas describen el único resultado de una sola acción («se rechaza y no cambia nada»). La regla es un comportamiento por prueba, no una aserción por prueba.

Cuando el bloque de preparar crezca, sácalo en lugar de dejar que ahogue a la acción. Una pequeña función auxiliar mantiene visible el escenario:

```typescript
function inventoryWith(stock: Record<Sku, number>): Inventory {
  const inventory = new Inventory(tenAm);
  for (const [sku, quantity] of Object.entries(stock)) inventory.receive(sku, quantity);
  return inventory;
}

test("reservations for one SKU do not affect another", () => {
  const inventory = inventoryWith({ "KETTLE-01": 4, "TEAPOT-02": 6 });

  inventory.reserve("KETTLE-01", 4);

  assert.equal(inventory.available("TEAPOT-02"), 6);
});
```

## Cuándo usarlo

- Casi todas las pruebas unitarias y la mayoría de las de integración escritas en un framework al estilo [xUnit](https://en.wikipedia.org/wiki/XUnit) (Jest, Vitest, Mocha, node:test, JUnit, NUnit, pytest).
- En las guías de revisión de código, donde una forma compartida les da a quienes revisan algo concreto que verificar («¿dónde está la acción?»).
- En equipos que practican el [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/), donde escribir primero el bloque de afirmar y trabajar hacia atrás es un hábito común.
- En pruebas que se van a leer como documentación de cómo se supone que se llama una API.
- Al refactorizar una suite de pruebas heredada: dividir las pruebas largas por sus líneas de acción es un primer paso seguro y mecánico.

## Cuándo no usarlo

- En escenarios que deben leer o escribir personas fuera del equipo. [Dado-cuando-entonces](../dado-cuando-entonces/) usa la misma idea de tres partes en lenguaje del dominio y se ajusta mejor a ese público.
- En pruebas que necesitan limpiar explícitamente recursos externos como archivos temporales, filas de base de datos o servidores. Usa la [Prueba en cuatro fases](../prueba-en-cuatro-fases/), que añade una fase de desmontaje, o apóyate en los hooks de fixtures.
- En pruebas de flujos deliberadamente secuenciales (un flujo de checkout de extremo a extremo, por ejemplo) donde el punto es la secuencia. Forzarlas a una sola acción esconde los pasos; nombra los pasos.
- En las [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/), donde el bloque de «preparar» es un generador y la forma es «para todas las entradas, esta propiedad se cumple».
- En las pruebas de snapshot o [Pruebas de aprobación](../pruebas-de-aprobación/), donde el bloque de afirmar es una sola comparación contra un archivo aprobado y las etiquetas añaden poco.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Quien lee encuentra al instante el comportamiento que se prueba | Fomenta más pruebas y más pequeñas, algo que algunos equipos resisten como duplicación |
| Cada prueba verifica un comportamiento, así que los fallos apuntan a una causa | La preparación compartida se copia entre pruebas a menos que extraigas funciones auxiliares |
| Una forma uniforme agiliza la revisión de código | Las etiquetas en pruebas triviales son ruido |
| Los bloques de preparar largos quedan a la vista, lo que te empuja hacia mejores fixtures | Los flujos de varios pasos no caben en una sola acción sin contorsiones |
| Funciona con cualquier framework de pruebas y no necesita herramientas | No dice nada sobre la limpieza, que algunas pruebas necesitan |

La tensión central está entre la legibilidad y la duplicación. Una sola prueba que ejercita todo un flujo es corta en líneas totales y difícil de leer; diez pruebas de preparar-actuar-afirmar son más largas en total y cada una es fácil. Normalmente gana la opción legible, porque las pruebas se leen cuando algo está roto y quien lee tiene prisa. Paga la duplicación con el [Constructor de datos de prueba](../constructor-de-datos-de-prueba/), la [Madre de objetos](../madre-de-objetos/) o pequeñas funciones fábrica, no volviendo a unir las pruebas.

## Notas de implementación

- **Una acción, una línea, cuando se pueda.** Si la acción requiere varias sentencias, pregúntate si la API es incómoda de llamar. A veces la prueba te está diciendo algo sobre el diseño.
- **Nombra el resultado de la acción.** `const reservation = inventory.reserve(...)` se lee mejor que afirmar directamente sobre la expresión de la llamada, y mantiene separadas la acción y la aserción.
- **Las aserciones de guarda pertenecen a preparar.** Una verificación de que la preparación es la que crees (por ejemplo, que existe un archivo de fixture) va al final del bloque de preparar, para que no se confunda con el resultado.
- **Varias aserciones están bien cuando describen un solo resultado.** Verificar tanto el error lanzado como el estado sin cambios es un resultado. Verificar dos comportamientos sin relación son dos pruebas. Una [Aserción personalizada](../aserción-personalizada/) puede agrupar verificaciones relacionadas bajo un nombre con significado.
- **Mantén honesto el bloque de preparar.** Prefiere un [Fixture nuevo](../fixture-nuevo/) por prueba; la preparación compartida escondida en `beforeEach` hace que el bloque de preparar mienta por omisión.
- **Usa el nombre de la prueba para el «por qué».** Nombra la prueba según el comportamiento y la expectativa («rechaza reservas que superan las existencias disponibles»), para que los tres bloques solo tengan que mostrar el «cómo».
- **Los linters pueden ayudar.** Algunas reglas de lint marcan las pruebas sin aserciones, o las aserciones en hooks; detectan las formas más comunes de romper el patrón.
- **Las entradas que varían van en una tabla.** Cuando varias pruebas comparten una acción y solo difieren en los datos, una [Prueba parametrizada](../prueba-parametrizada/) conserva la estructura y elimina las copias.

## Usos conocidos

- Bill Wake describió la organización «3A» en su sitio XP123 en 2001, y se difundió por la comunidad de Extreme Programming.
- Las buenas prácticas de pruebas unitarias de .NET de Microsoft recomiendan explícitamente la organización Arrange, Act, Assert.
- *Unit Testing Principles, Practices, and Patterns* de Vladimir Khorikov usa AAA como la estructura de pruebas estándar en todo el libro y discute sus variaciones.
- Muchas plantillas de pruebas de los IDE y generadores de código emiten por defecto los comentarios `// Arrange`, `// Act`, `// Assert`.

## Patrones relacionados

- [Dado-cuando-entonces](../dado-cuando-entonces/): la misma forma de tres partes expresada en lenguaje de negocio para escenarios guiados por comportamiento.
- [Prueba en cuatro fases](../prueba-en-cuatro-fases/): la formulación de Meszaros, que añade una fase explícita de desmontaje después de la verificación.
- [Aserción personalizada](../aserción-personalizada/): mantiene el bloque de afirmar corto y revelador de la intención.
- [Constructor de datos de prueba](../constructor-de-datos-de-prueba/): mantiene corto el bloque de preparar cuando los objetos son complejos.
- [Fixture nuevo](../fixture-nuevo/): le da a cada prueba su propia preparación para que las pruebas sigan siendo independientes.
- [Prueba parametrizada](../prueba-parametrizada/): reutiliza un cuerpo de preparar-actuar-afirmar con muchas entradas.
- [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/): la práctica en la que más a menudo se escriben las pruebas AAA, a menudo empezando por la aserción.

## Referencias y lecturas adicionales

- William C. Wake, «3A: Arrange, Act, Assert», XP123. <https://xp123.com/3a-arrange-act-assert/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Ver «Four-Phase Test». <http://xunitpatterns.com/Four%20Phase%20Test.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. <https://www.manning.com/books/unit-testing>
- Microsoft, «Best practices for writing unit tests», documentación de .NET. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002.
- Roy Osherove, *The Art of Unit Testing*, 2.ª edición, Manning, 2013.
- Martin Fowler, «GivenWhenThen», martinfowler.com, 2013. <https://martinfowler.com/bliki/GivenWhenThen.html>
- Wikipedia, «Unit testing». <https://en.wikipedia.org/wiki/Unit_testing>
