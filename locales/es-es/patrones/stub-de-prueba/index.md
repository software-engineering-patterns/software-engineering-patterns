---
title: Stub de prueba
slug: stub-de-prueba
category: testing
kind: pattern
summary: Reemplaza a un colaborador por un objeto que devuelve respuestas predefinidas, para que una prueba pueda poner el código que se prueba en cualquier situación, incluidos los errores, sin tocar la dependencia real.
aliases:
  - Stub
  - Respondedor
  - Saboteador
  - Test Stub
  - Responder
  - Saboteur
tags:
  - unit-testing
  - test-doubles
  - isolation
  - state-verification
related:
  - doble-de-prueba
  - objeto-simulado
  - espía-de-prueba
  - objeto-falso
  - objeto-ficticio
  - virtualización-de-servicios
  - inyección-de-dependencias
  - separación-de-comandos-y-consultas
---
# Stub de prueba

## Resumen

Un stub de prueba es un [Doble de prueba](../doble-de-prueba/) que responde las llamadas que hace el sistema bajo prueba (SUT) con valores que elige la prueba. Controla las *entradas indirectas* del SUT: los datos y errores que el SUT recibe de sus colaboradores en lugar de sus propios parámetros. Los stubs no verifican nada por sí mismos; la prueba afirma sobre lo que el SUT hace con las respuestas. Son el doble más simple y, en la mayoría de las suites, el más común.

## También conocido como

Stub. Meszaros nombra dos variantes: un **respondedor** (responder) devuelve valores válidos (un precio exitoso, un cliente encontrado), y un **saboteador** (saboteur) devuelve errores o lanza excepciones, para llevar al SUT por sus caminos de fallo. No confundas un stub de prueba con un [método stub](https://en.wikipedia.org/wiki/Method_stub), la implementación provisional que escribes en el código de producción mientras la real no está terminada.

## Intención

Hacer que el comportamiento del SUT ante un conjunto dado de respuestas de sus colaboradores sea comprobable y repetible, reemplazando a esos colaboradores por objetos cuyas respuestas controla por completo la prueba.

## Problema

Una página de checkout muestra la opción de envío más barata que llega dentro de la ventana de entrega prometida. Detrás, un servicio de envíos pide cotizaciones a tres empresas de mensajería por sus APIs HTTP y elige la mejor. Las reglas son fáciles de enunciar y están llenas de casos límite: una empresa de mensajería caída se debe saltar, las cotizaciones más lentas que la ventana se deben ignorar, los empates necesitan un ganador determinista, y si ninguna empresa de mensajería puede entregar a tiempo, el checkout debe mostrar un error claro en lugar de un precio de cero.

Probar estas reglas contra las empresas de mensajería reales es inútil. Sus APIs de sandbox devuelven los precios que quieren, cambian sin aviso y nunca están caídas justo cuando necesitas probar la rama de «la empresa de mensajería está caída». No puedes hacer que dos empresas de mensajería devuelvan el mismo precio para probar un empate. Y cada prueba tarda segundos en la red.

La lógica que quieres probar vive por completo en el servicio de envíos. Lo que necesita de las empresas de mensajería es solo entrada: un precio y un tiempo de tránsito, o un error. Quieres dictar esa entrada.

## Contexto y fuerzas

- **El comportamiento del SUT depende de lo que devuelven los colaboradores.** Las ramas de encontrado o no encontrado, barato o caro, éxito o fallo las impulsan las entradas indirectas.
- **Los colaboradores reales son difíciles de dirigir.** Lograr que un servicio remoto devuelva un error específico, un resultado vacío o un valor de caso límite cuando lo pides suele ser imposible.
- **Los caminos de fallo son los que más importan y los que menos se prueban.** Los timeouts, las caídas y los datos malformados son de donde salen los incidentes de producción.
- **Las pruebas deberían afirmar sobre los resultados, no sobre cómo se llegó a ellos.** Verificar qué consultas hizo el SUT acopla la prueba a detalles de implementación.
- **Los stubs solo saben lo que les dices.** Un stub que devuelve una forma que el colaborador real nunca produce hace una prueba que no demuestra nada.

## Solución

Haz que el SUT dependa de una interfaz para el colaborador y pásale, en la prueba, un objeto que implemente esa interfaz devolviendo valores preparados. La prueba entonces:

1. **Configura el stub** con las respuestas que necesita el escenario, ya sea fijas en una pequeña clase stub o establecidas mediante un stub configurable.
2. **Ejercita el SUT**, que llama al stub y recibe las respuestas predefinidas como si vinieran del colaborador real.
3. **Verifica el resultado o el estado del SUT.** El stub no participa en la verificación.

Los participantes son:

- **Sistema bajo prueba**: el código cuya lógica depende de las respuestas del colaborador.
- **Interfaz del colaborador**: el papel que consulta el SUT, como `CarrierRates`.
- **Stub de prueba**: implementa la interfaz y devuelve los valores o errores que eligió la prueba. Un respondedor devuelve valores; un saboteador falla.
- **Prueba**: configura el stub, ejercita el SUT y afirma sobre el resultado.

La diferencia con los dobles vecinos es de dirección. Un stub mete datos *hacia* el SUT. Un [Espía de prueba](../espía-de-prueba/) y un [Objeto simulado](../objeto-simulado/) observan las llamadas que *salen* del SUT. Un [Objeto falso](../objeto-falso/) también mete datos, pero mediante una implementación funcional con estado real (un almacén en memoria en el que escribes y del que lees), mientras que un stub solo devuelve lo que se le dijo. Los stubs encajan de forma natural con la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): haz stubs de las consultas y verifica los comandos con un espía o un simulado.

## Estructura

```mermaid
sequenceDiagram
    participant Test
    participant SUT as Shipping service
    participant A as Stub carrier A (responder)
    participant B as Stub carrier B (saboteur)
    Test->>A: configure: 899 cents, 2 days
    Test->>B: configure: throw "carrier down"
    Test->>SUT: choose(parcel)
    SUT->>A: quote(parcel)
    A-->>SUT: 899 cents, 2 days
    SUT->>B: quote(parcel)
    B-->>SUT: error
    SUT-->>Test: carrier A at 899 cents
    Test->>Test: assert on the returned choice
```

Las flechas hacia los stubs durante el ejercicio son llamadas que hace el SUT; la prueba nunca las inspecciona. La única aserción es sobre lo que devolvió el SUT, que es el punto de una prueba basada en stubs: el stub controla las entradas, y la salida propia del SUT te dice si su lógica es correcta.

## Ejemplo

El servicio de envíos consulta a todas las empresas de mensajería en paralelo, ignora los fallos y las cotizaciones lentas, y elige la más barata. Rompe los empates por tiempo de tránsito y después por nombre de la empresa de mensajería, así que el resultado es determinista.

```typescript
// cheapest-shipping.ts
export interface Parcel { weightGrams: number; destinationPostcode: string }
export interface CarrierQuote { carrier: string; amountCents: number; transitDays: number }

export interface CarrierRates {
  readonly carrier: string;
  quote(parcel: Parcel): Promise<CarrierQuote>;
}

export class NoCarrierAvailableError extends Error {
  constructor(readonly maxDays: number, readonly failures: readonly string[]) {
    super(`No carrier can deliver within ${maxDays} days`);
    this.name = "NoCarrierAvailableError";
  }
}

export class CheapestShipping {
  constructor(private readonly carriers: readonly CarrierRates[], private readonly maxDays: number) {}

  async choose(parcel: Parcel): Promise<CarrierQuote> {
    const results = await Promise.allSettled(this.carriers.map((c) => c.quote(parcel)));
    const failures: string[] = [];
    const eligible: CarrierQuote[] = [];
    results.forEach((result, i) => {
      if (result.status === "rejected") failures.push(this.carriers[i]!.carrier);
      else if (result.value.transitDays <= this.maxDays) eligible.push(result.value);
    });
    if (eligible.length === 0) throw new NoCarrierAvailableError(this.maxDays, failures);
    return eligible.toSorted(
      (a, b) => a.amountCents - b.amountCents || a.transitDays - b.transitDays || a.carrier.localeCompare(b.carrier),
    )[0]!;
  }
}
```

Los stubs son funciones diminutas. Una crea un respondedor, otra un saboteador y otra un stub configurable cuya respuesta depende de la entrada:

```typescript
// carrier-stubs.ts
import type { CarrierQuote, CarrierRates, Parcel } from "./cheapest-shipping.js";

export const responder = (carrier: string, amountCents: number, transitDays = 2): CarrierRates => ({
  carrier,
  quote: async () => ({ carrier, amountCents, transitDays }),
});

export const saboteur = (carrier: string, error: Error = new Error(`${carrier} unavailable`)): CarrierRates => ({
  carrier,
  quote: async () => {
    throw error;
  },
});

// Configurable stub: price by weight band, like a real rate card.
export const rateCard = (carrier: string, bands: Array<[maxGrams: number, cents: number]>, transitDays = 3): CarrierRates => ({
  carrier,
  quote: async (parcel: Parcel): Promise<CarrierQuote> => {
    const band = bands.find(([maxGrams]) => parcel.weightGrams <= maxGrams);
    if (!band) throw new Error(`${carrier} does not take parcels over ${bands.at(-1)?.[0]} g`);
    return { carrier, amountCents: band[1], transitDays };
  },
});
```

Cada prueba se lee como una pequeña tabla del comportamiento de las empresas de mensajería seguida de una expectativa sobre la elección:

```typescript
// cheapest-shipping.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { CheapestShipping, NoCarrierAvailableError, type Parcel } from "./cheapest-shipping.js";
import { rateCard, responder, saboteur } from "./carrier-stubs.js";

const parcel: Parcel = { weightGrams: 1_200, destinationPostcode: "97201" };

test("picks the cheapest carrier", async () => {
  const shipping = new CheapestShipping([responder("parcelco", 1_099), responder("swiftship", 899)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "swiftship");
});

test("skips a carrier that is down", async () => {
  const shipping = new CheapestShipping([saboteur("swiftship"), responder("parcelco", 1_099)], 5);

  const choice = await shipping.choose(parcel);

  assert.deepEqual(choice, { carrier: "parcelco", amountCents: 1_099, transitDays: 2 });
});

test("ignores quotes slower than the delivery window", async () => {
  const shipping = new CheapestShipping([responder("slowpost", 499, 7), responder("parcelco", 1_099, 3)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "parcelco");
});

test("breaks a price tie by speed", async () => {
  const shipping = new CheapestShipping([responder("parcelco", 899, 4), responder("swiftship", 899, 1)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "swiftship");
});

test("uses the carrier's weight band", async () => {
  const shipping = new CheapestShipping([rateCard("parcelco", [[1_000, 699], [5_000, 1_299]])], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.amountCents, 1_299);
});

test("reports which carriers failed when none can deliver", async () => {
  const shipping = new CheapestShipping([saboteur("swiftship"), responder("slowpost", 499, 9)], 5);

  await assert.rejects(shipping.choose(parcel), (error: unknown) => {
    assert.ok(error instanceof NoCarrierAvailableError);
    assert.deepEqual(error.failures, ["swiftship"]);
    return true;
  });
});
```

Fíjate en lo que estas pruebas no hacen: ninguna pregunta si se llamó a `quote`, ni cuántas veces. Si más adelante el servicio de envíos guarda las cotizaciones en caché o llama a las empresas de mensajería en otro orden, todas las pruebas siguen pasando, porque cada una solo verifica el resultado. Esa es la razón principal para preferir stubs sobre simulados con los colaboradores que responden preguntas.

## Cuándo usarlo

- La lógica del SUT se ramifica según lo que devuelve un colaborador, y necesitas ejercitar cada rama.
- Necesitas entradas de fallo (errores, timeouts, resultados vacíos, datos malformados) que el colaborador real no puede producir cuando lo pides. Los saboteadores son la forma más barata de probar la gestión de errores.
- El colaborador no es determinista, como un reloj, una fuente de números aleatorios o un feed de precios en vivo, y la prueba necesita un valor fijo.
- El colaborador es lento, remoto o todavía no está construido, y a la lógica que se prueba solo le importan sus respuestas.
- El colaborador es una consulta, en el sentido de la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/), así que no hay efecto secundario que verificar.

## Cuándo no usarlo

- El resultado que te importa es una llamada que hace el SUT, como enviar un mensaje o cobrar una tarjeta. Un stub no puede observarla; usa un [Espía de prueba](../espía-de-prueba/) o un [Objeto simulado](../objeto-simulado/).
- El colaborador tiene un estado significativo entre llamadas, como un repositorio en el que el SUT escribe y del que después lee. Hacer un stub de cada llamada resulta tedioso y frágil; un [Objeto falso](../objeto-falso/) lo modela mejor.
- El colaborador real es rápido y determinista, como un objeto de valor o un cálculo puro. Úsalo.
- El propósito de la prueba es verificar la integración misma: el formato de la solicitud HTTP, el SQL, el análisis de la respuesta. Un stub reemplaza justo el código que necesitas probar. Usa la dependencia real o un servidor stub a nivel de red ([Virtualización de servicios](../virtualización-de-servicios/)).
- El SUT nunca llama al colaborador en esta prueba. Pasa un [Objeto ficticio](../objeto-ficticio/), que expresa esa intención con más claridad.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Pone al SUT en cualquier situación, incluidos los fallos raros, cuando lo pides | Las respuestas predefinidas pueden alejarse de lo que devuelve el colaborador real |
| Las pruebas son rápidas y deterministas | Las pruebas pasan aunque la integración con el colaborador real esté rota |
| Las aserciones son sobre resultados, así que las pruebas sobreviven a la refactorización | Los stubs con lógica compleja se convierten en una segunda implementación que mantener |
| El tipo de doble más simple de escribir y de leer | Hacer stubs de cadenas de llamadas profundas señala, y puede esconder, un diseño con demasiado acoplamiento |
| Funciona escrito a mano o con cualquier biblioteca de dobles | Muchas llamadas con stub por prueba hacen difícil ver qué entrada importa |

La tensión central está entre el control y el realismo. Un stub te da control total sobre lo que ve el SUT, que es lo que hace comprobables los casos límite, y es ficción total, que es por lo que no puede detectar un malentendido sobre el colaborador real. Mantén honesta la ficción construyendo las respuestas del stub con los mismos tipos que devuelve el adaptador real, manteniendo tontos los stubs (sin lógica más allá de elegir una respuesta), y cubriendo el adaptador real con un conjunto más pequeño de pruebas de integración o de contrato.

## Notas de implementación

- **Mantén tontos los stubs.** Un stub debería elegir una respuesta, no calcularla. Cuando un stub desarrolla lógica real, tienes un [Objeto falso](../objeto-falso/); conviértelo en uno a propósito y pruébalo.
- **No afirmes sobre los stubs.** Verificar que se llamó a una consulta con stub duplica la aserción sobre el resultado y acopla la prueba a la implementación. Si sientes la necesidad, la llamada probablemente es un comando, y lo que quieres es un espía.
- **Nombra a los respondedores y saboteadores.** Funciones auxiliares como `responder` y `saboteur` hacen legible en una línea el escenario de cada prueba.
- **Haz el stub en tu propia frontera.** Haz un stub de tu interfaz `CarrierRates`, no del cliente HTTP dentro del adaptador. Hacer stubs de los métodos de una biblioteca de terceros codifica suposiciones sobre cómo se comporta.
- **Usa valores realistas.** Los precios, IDs y fechas con aspecto real hacen más fáciles de entender los fallos y evitan coincidencias accidentales con valores predeterminados como `0` o cadenas vacías.
- **Haz stubs del tiempo y la aleatoriedad en la fuente.** Inyecta un reloj y un generador de IDs, y pasa unos fijos en las pruebas, en lugar de parchear globales.
- **Los stubs de biblioteca están bien.** `fn().mockResolvedValue(...)` de Jest y Vitest, `stub().resolves(...)` de Sinon, `when(...).thenReturn(...)` de Mockito y `Setup(...).Returns(...)` de Moq crean stubs. Prefiere los escritos a mano cuando son igual de cortos, porque se verifican completamente por tipos y no requieren conocer ningún framework para leerlos.

## Usos conocidos

- *xUnit Test Patterns* de Gerard Meszaros define el stub de prueba junto con sus variantes de respondedor y saboteador, y las formas configurable y fija.
- Sinon.JS ofrece `sinon.stub()` con `returns`, `resolves`, `throws` y `rejects` para stubs respondedores y saboteadores.
- `when(...).thenReturn(...)` y `thenThrow(...)` de Mockito son la forma estándar de hacer stubs en Java.
- WireMock y herramientas parecidas hacen stubs de servicios HTTP completos a nivel de red, la misma idea aplicada en la frontera del proceso.
- Las buenas prácticas de pruebas unitarias de .NET de Microsoft distinguen los stubs de los mocks y recomiendan nombrar los dobles de prueba por su papel.

## Patrones relacionados

- [Doble de prueba](../doble-de-prueba/): la categoría paraguas; un stub es el doble que entrega entradas.
- [Objeto simulado](../objeto-simulado/): verifica las llamadas salientes; úsalo donde un stub no puede observar el resultado.
- [Espía de prueba](../espía-de-prueba/): registra las llamadas salientes para aserciones posteriores; a menudo se combina con stubs para las consultas.
- [Objeto falso](../objeto-falso/): una implementación funcional y ligera, mejor que los stubs cuando el colaborador tiene estado.
- [Objeto ficticio](../objeto-ficticio/): llena un parámetro que nunca se usa, donde incluso un stub sería demasiado.
- [Virtualización de servicios](../virtualización-de-servicios/): stubs a nivel de red, para servicios remotos completos.
- [Inyección de dependencias](../inyección-de-dependencias/): cómo llega el stub al SUT.
- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): haz stubs de las consultas, verifica los comandos.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Ver «Test Stub». <http://xunitpatterns.com/Test%20Stub.html>
- Martin Fowler, «Mocks Aren't Stubs», martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, «TestDouble», martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. Distingue los stubs (interacciones entrantes) de los mocks (interacciones salientes). <https://www.manning.com/books/unit-testing>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Microsoft, «Best practices for writing unit tests», documentación de .NET. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- Roy Osherove, *The Art of Unit Testing*, 2.ª edición, Manning, 2013.
- Wikipedia, «Test double». <https://en.wikipedia.org/wiki/Test_double>
