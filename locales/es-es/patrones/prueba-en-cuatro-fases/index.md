---
title: Prueba en cuatro fases
slug: prueba-en-cuatro-fases
category: testing
kind: pattern
summary: Estructura cada prueba como preparación, ejercicio, verificación y desmontaje, para que el fixture se construya y destruya de forma deliberada y cada prueba deje el mundo exactamente como lo encontró.
aliases:
  - Preparación-ejercicio-verificación-desmontaje
  - Four-Phase Test
  - Setup-Exercise-Verify-Teardown
tags:
  - unit-testing
  - xunit
  - test-structure
  - test-fixture
related:
  - preparar-actuar-afirmar
  - dado-cuando-entonces
  - fixture-nuevo
  - fixture-compartido
  - prueba-hermética
  - prueba-intermitente
  - doble-de-prueba
---
# Prueba en cuatro fases

## Resumen

Una prueba en cuatro fases se ejecuta en cuatro fases distintas: la **preparación** (setup) construye el [fixture de prueba](https://en.wikipedia.org/wiki/Test_fixture) (todo lo que necesita la prueba), el **ejercicio** (exercise) interactúa con el sistema bajo prueba, la **verificación** (verify) comprueba el resultado y el **desmontaje** (teardown) deja el mundo como estaba. Gerard Meszaros la nombró en *xUnit Test Patterns* como la forma básica de toda prueba de la familia xUnit. Su aporte distintivo, comparada con [Preparar-actuar-afirmar](../preparar-actuar-afirmar/), es que la limpieza es una fase de primera clase y no una ocurrencia tardía.

## También conocido como

Preparación-ejercicio-verificación-desmontaje (setup-exercise-verify-teardown). En la conversación cotidiana mucha gente lo llama preparar-actuar-afirmar, que cubre las primeras tres fases.

## Intención

Hacer que cada prueba sea independiente y repetible dándole un ciclo de vida claro: construir exactamente el fixture que necesita la prueba, usarlo una vez, verificar el resultado y liberar cada recurso que adquirió el fixture, haya pasado o fallado la prueba.

## Problema

Un servicio de pedidos tiene un trabajo nocturno que escribe los pedidos del día anterior en un archivo CSV para el equipo de finanzas. Sus pruebas escriben archivos reales, porque los bugs interesantes están en la gestión de archivos: escrituras parciales, nombres equivocados, archivos temporales antiguos. Las primeras pruebas se escribieron rápido. Cada una escribe en `./tmp/exports`, vuelve a leer el archivo y afirma.

En un mes, la suite tiene problemas. Una prueba que verifica que «no se escribe ningún archivo para un día sin pedidos» falla en la máquina de un desarrollador y pasa en la de otro, porque un archivo de una ejecución anterior sigue en el directorio. Dos pruebas que escriben `orders-2026-03-01.csv` pasan solas y fallan cuando el ejecutor ejecuta los archivos en paralelo. Una prueba que falla a medias deja un archivo `.tmp`, y la aserción de la siguiente ejecución sobre el contenido del directorio también falla, así que un solo bug real aparece como tres pruebas en rojo. Los agentes de CI se van llenando de basura poco a poco.

Las pruebas tenían preparación, una acción y aserciones. Lo que les faltaba era la cuarta fase: nadie era dueño de la limpieza, así que cada prueba filtraba estado a la siguiente. Estas son [Pruebas intermitentes](../prueba-intermitente/), y la causa es estructural.

## Contexto y fuerzas

- **Las pruebas deben ser independientes.** El resultado de una prueba no debería depender de qué pruebas se ejecutaron antes, o en paralelo con ella.
- **Algunos fixtures sobreviven a la prueba.** Los archivos, las filas de base de datos, los sockets abiertos, los procesos hijos, los temporizadores y las variables de entorno no los recoge el recolector de basura cuando devuelve la función de prueba.
- **Los fallos interrumpen el flujo.** Una aserción fallida lanza una excepción, así que el código de limpieza que está después nunca se ejecuta a menos que esté protegido.
- **La preparación es cara.** Crear una base de datos o arrancar un servidor por prueba es lento, lo que tienta a la gente a compartir fixtures y saltarse la limpieza.
- **Quien lee quiere el punto de la prueba.** El código de limpieza mezclado en mitad de una prueba esconde el comportamiento que se prueba.
- **Las pruebas puramente en memoria no necesitan desmontaje.** Forzar la fase donde no hay nada que liberar añade ruido.

## Solución

Dale a cada prueba cuatro fases, en este orden:

1. **Preparación.** Construye el fixture: el sistema bajo prueba (SUT), sus colaboradores (objetos reales o un [Doble de prueba](../doble-de-prueba/)), los datos de entrada y cualquier recurso externo. Registra cómo se va a liberar cada recurso en cuanto se adquiere.
2. **Ejercicio.** Interactúa con el SUT para disparar el comportamiento que se prueba, normalmente con una llamada.
3. **Verificación.** Comprueba el resultado: los valores devueltos, el nuevo estado, los efectos secundarios sobre los recursos o las llamadas hechas a los colaboradores.
4. **Desmontaje.** Libera lo que adquirió la preparación: borra archivos y directorios, revierte transacciones, cierra conexiones, detén servidores, restaura globales y relojes. El desmontaje se ejecuta ya sea que la verificación haya pasado o fallado.

Meszaros cataloga varias formas de implementar la preparación y el desmontaje. La preparación puede ser *en línea* (en el cuerpo de la prueba), *delegada* (a funciones auxiliares de creación que llama la prueba) o *implícita* (en un hook del framework como `beforeEach`). El desmontaje puede ser *por recolección de basura* (nada que hacer, lo predeterminado para objetos en memoria), *en línea* (un `try`/`finally` en la prueba), *implícito* (un hook `afterEach`) o *automatizado* (un registro que libera cada recurso creado durante la prueba). El patrón no prescribe cuál; prescribe que cada fase exista y esté claramente separada.

Los participantes son:

- **Método de prueba**: es dueño de las cuatro fases y de su orden.
- **Fixture**: todo lo que crea la preparación, incluidos los recursos externos.
- **Sistema bajo prueba**: el objeto o componente cuyo comportamiento se verifica.
- **Ejecutor de pruebas**: llama a los hooks, captura los fallos y garantiza que se ejecuten los hooks de desmontaje.

## Estructura

```mermaid
sequenceDiagram
    participant Runner as Test runner
    participant Test as Test method
    participant Fixture as Fixture (files, DB, server)
    participant SUT as System under test
    Runner->>Test: run
    Test->>Fixture: setup: create resources, register cleanup
    Test->>SUT: exercise: invoke behavior
    SUT->>Fixture: reads and writes
    Test->>SUT: verify: inspect result and state
    Test->>Fixture: verify: inspect side effects
    Runner->>Fixture: teardown: release resources (always, even on failure)
```

El ejecutor está a cargo de la última flecha. Ese es el punto estructural clave: el desmontaje no debe depender de que el cuerpo de la prueba llegue a su última línea, así que va en un bloque `finally` o en un hook que el ejecutor llama pase lo que pase.

## Ejemplo

Este es el trabajo de exportación. Escribe en un archivo temporal y lo renombra, para que nadie vea nunca un CSV escrito a medias.

```typescript
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export interface Order {
  id: string;
  placedAt: Date;
  customerEmail: string;
  totalCents: number;
}

export class DailyOrderExport {
  constructor(private readonly outputDir: string) {}

  async export(day: string, orders: readonly Order[]): Promise<string | undefined> {
    const rows = orders
      .filter((o) => o.placedAt.toISOString().startsWith(day))
      .map((o) => [o.id, o.placedAt.toISOString(), o.customerEmail, (o.totalCents / 100).toFixed(2)].join(","));
    if (rows.length === 0) return undefined;

    await mkdir(this.outputDir, { recursive: true });
    const target = path.join(this.outputDir, `orders-${day}.csv`);
    const temp = `${target}.tmp`;
    await writeFile(temp, ["id,placed_at,email,total", ...rows].join("\n") + "\n", "utf8");
    await rename(temp, target);
    return target;
  }
}
```

Las pruebas le dan a cada caso su propio directorio temporal, y registran su eliminación en el momento en que se crea. El ejecutor de pruebas de Node llama a los callbacks de `t.after` cuando termina la prueba, pase o falle:

```typescript
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DailyOrderExport, type Order } from "./daily-order-export.js";

// Delegated setup with automated teardown: whoever creates the directory schedules its removal.
async function tempExportDir(t: TestContext): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "order-export-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

const order = (id: string, placedAt: string, totalCents: number): Order => ({
  id,
  placedAt: new Date(placedAt),
  customerEmail: `${id}@example.com`,
  totalCents,
});

test("exports only the requested day's orders", async (t) => {
  // Setup
  const dir = await tempExportDir(t);
  const exporter = new DailyOrderExport(dir);
  const orders = [
    order("ord-1", "2026-03-01T09:15:00Z", 4_999),
    order("ord-2", "2026-03-02T00:05:00Z", 1_250),
    order("ord-3", "2026-03-01T23:59:00Z", 300),
  ];

  // Exercise
  const file = await exporter.export("2026-03-01", orders);

  // Verify
  assert.ok(file);
  const lines = (await readFile(file, "utf8")).trimEnd().split("\n");
  assert.deepEqual(lines, [
    "id,placed_at,email,total",
    "ord-1,2026-03-01T09:15:00.000Z,ord-1@example.com,49.99",
    "ord-3,2026-03-01T23:59:00.000Z,ord-3@example.com,3.00",
  ]);
  assert.deepEqual(await readdir(dir), ["orders-2026-03-01.csv"]); // no stray .tmp file

  // Teardown: handled by t.after, registered during setup
});

test("writes nothing for a day with no orders", async (t) => {
  const dir = await tempExportDir(t);
  const exporter = new DailyOrderExport(dir);

  const file = await exporter.export("2026-03-05", [order("ord-1", "2026-03-01T09:15:00Z", 4_999)]);

  assert.equal(file, undefined);
  assert.deepEqual(await readdir(dir), []);
});
```

La segunda prueba es la que antes era intermitente. Ahora pasa en cualquier máquina y en cualquier orden, porque su directorio es nuevo y está vacío, y se elimina después. Los comentarios de las fases aparecen solo en la primera prueba; en la segunda, las líneas en blanco llevan la estructura.

Cuando no hay un hook del framework disponible, o cuando una prueba es dueña de un recurso poco común, el desmontaje en línea con `try`/`finally` es la alternativa simple:

```typescript
test("export can be re-run for the same day", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "order-export-"));
  try {
    const exporter = new DailyOrderExport(dir);
    const orders = [order("ord-1", "2026-03-01T09:15:00Z", 4_999)];
    await exporter.export("2026-03-01", orders);

    const file = await exporter.export("2026-03-01", orders);

    assert.ok(file);
    assert.equal((await readFile(file, "utf8")).split("\n").length, 3); // header, one row, trailing newline
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
```

Esta tiene un paso en la preparación que llama al SUT (la primera exportación). Es deliberado: la primera ejecución es parte del contexto, la segunda es el comportamiento que se prueba. Mantén esas llamadas de preparación claramente encima de la línea en blanco que inicia la fase de ejercicio.

## Cuándo usarlo

- Pruebas que tocan cualquier cosa fuera del heap del proceso: archivos, bases de datos, colas, puertos, variables de entorno, singletons globales, temporizadores falsos.
- Pruebas de integración contra infraestructura real, donde una fila o un contenedor filtrados afectan a las pruebas posteriores.
- Suites que se ejecutan en paralelo o en orden aleatorio, donde la independencia es un requisito y no un lujo.
- Cualquier suite al estilo xUnit, como vocabulario compartido para discutir dónde va el código de preparación y de limpieza.
- Equipos que pelean contra [Pruebas intermitentes](../prueba-intermitente/) cuya causa de fondo es el estado sobrante.

## Cuándo no usarlo

- Pruebas unitarias puramente en memoria. La fase de desmontaje es la recolección de basura; escribirla no añade nada. [Preparar-actuar-afirmar](../preparar-actuar-afirmar/) es el mismo patrón menos la fase vacía.
- Escenarios orientados al negocio. [Dado-cuando-entonces](../dado-cuando-entonces/) habla el lenguaje de quien lee; la limpieza va en hooks detrás de los pasos.
- Cuando el entorno se desecha completo, por ejemplo un contenedor por trabajo de pruebas que se destruye después. El desmontaje por prueba aún puede ayudar a la independencia, pero la limpieza por ejecución sale gratis.
- Cuando un [Fixture compartido](../fixture-compartido/) es inevitablemente caro (una base de datos de referencia con datos precargados, digamos) y está diseñado para ser de solo lectura. Desmontarlo por prueba anularía su propósito; desmóntalo una vez por suite.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las pruebas son independientes y repetibles en cualquier orden | El código de desmontaje es código extra que escribir, revisar y hacer bien |
| Los fallos no filtran estado a las pruebas posteriores | Preparar y desmontar recursos externos por prueba puede ser lento |
| Vocabulario claro para dónde va cada tipo de código | La preparación y el desmontaje implícitos en hooks le esconden contexto a quien lee |
| Desaparecen las fugas de recursos en las máquinas de CI | Un desmontaje que falla puede enmascarar el fallo original de la prueba |
| Encaja en cualquier framework xUnit y sus hooks de ciclo de vida | Aplicado de más a pruebas en memoria, añade ceremonia |

La tensión central está entre el aislamiento y la velocidad. Un [Fixture nuevo](../fixture-nuevo/) construido y destruido en cada prueba da el aislamiento más fuerte, y para archivos o falsos en memoria es barato. Para bases de datos y servidores puede dominar el tiempo de ejecución de la suite, lo que empuja a los equipos hacia los fixtures compartidos, que reintroducen el acoplamiento entre pruebas. Un buen término medio es compartir la parte cara e inmutable (un servidor de base de datos) y darle a cada prueba una porción nueva y barata de ella (una transacción que se revierte en el desmontaje, o un esquema o prefijo de claves único).

## Notas de implementación

- **Registra la limpieza al adquirir.** El lugar más seguro para programar el desmontaje es la línea justo después de crear el recurso, como hace `tempExportDir`. No se puede olvidar, y se ejecuta aunque un paso posterior de la preparación lance una excepción.
- **Desmonta en orden inverso.** Los recursos suelen depender unos de otros (un servidor usa una base de datos). Libéralos en orden último en entrar, primero en salir. Muchos frameworks ejecutan los callbacks `after` en orden inverso al de registro por ti; comprueba el tuyo.
- **Haz robusto el desmontaje.** Usa `force: true` y opciones parecidas para que la limpieza de un recurso que nunca se creó del todo no lance una excepción y esconda el fallo real.
- **Restaura el estado global.** Las variables de entorno, el reloj del sistema, los singletons a nivel de módulo y los temporizadores falsos también son recursos externos. Restáuralos en el desmontaje o, mejor, inyéctalos para que no haya nada global que restaurar.
- **Prefiere transacciones para las bases de datos.** Inicia una transacción en la preparación y reviértela en el desmontaje. Es rápido y no deja nada, con la salvedad de que el código que confirma sus propias transacciones lo anula.
- **Mantén visible la preparación.** La preparación implícita en `beforeEach` ahorra líneas y cuesta legibilidad. La preparación delegada (una función auxiliar con nombre que llama la prueba) suele ser el mejor punto medio.
- **Haz herméticas las pruebas donde puedas.** Una [Prueba hermética](../prueba-hermética/) no depende de nada fuera de su propio fixture, lo que hace pequeña y segura la fase de desmontaje.

## Usos conocidos

- Gerard Meszaros nombró la prueba en cuatro fases en *xUnit Test Patterns* (2007) como la estructura canónica de las pruebas xUnit.
- `@BeforeEach` y `@AfterEach` de JUnit, `[SetUp]` y `[TearDown]` de NUnit, y los métodos `setUp` y `tearDown` de `unittest` de Python les dan a las fases de preparación y desmontaje un lugar dedicado.
- Los fixtures de pytest con `yield` ponen la preparación antes del `yield` y el desmontaje después, y ejecutan el desmontaje aunque falle la prueba.
- El ejecutor de pruebas integrado de Node ofrece los hooks `before`, `beforeEach`, `after` y `afterEach` más el `t.after` por prueba; Jest y Vitest ofrecen los mismos nombres de hooks.

## Patrones relacionados

- [Preparar-actuar-afirmar](../preparar-actuar-afirmar/): la versión de tres fases; la prueba en cuatro fases añade un desmontaje explícito.
- [Dado-cuando-entonces](../dado-cuando-entonces/): el mismo flujo redactado para personas del negocio, con el desmontaje en hooks.
- [Fixture nuevo](../fixture-nuevo/): una estrategia de preparación que construye un fixture nuevo para cada prueba, lo que simplifica el desmontaje.
- [Fixture compartido](../fixture-compartido/): una estrategia de preparación que reutiliza un fixture entre pruebas, lo que dificulta el desmontaje y el aislamiento.
- [Prueba hermética](../prueba-hermética/): mantiene el fixture autocontenido para que la preparación y el desmontaje estén completamente bajo el control de la prueba.
- [Doble de prueba](../doble-de-prueba/): a menudo se crea en la preparación para reemplazar a colaboradores que de otro modo necesitarían un desmontaje real.
- [Prueba intermitente](../prueba-intermitente/): el antipatrón que a menudo causa un desmontaje ausente o poco fiable.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <http://xunitpatterns.com/>
- Gerard Meszaros, «Four Phase Test», xunitpatterns.com. <http://xunitpatterns.com/Four%20Phase%20Test.html>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002.
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. <https://www.manning.com/books/unit-testing>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020. Ver los capítulos sobre pruebas.
- Documentación de Node.js, «Test runner». <https://nodejs.org/api/test.html>
- Wikipedia, «Test fixture». <https://en.wikipedia.org/wiki/Test_fixture>
- Wikipedia, «xUnit». <https://en.wikipedia.org/wiki/XUnit>
