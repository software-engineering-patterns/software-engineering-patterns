---
title: Objeto ficticio
slug: objeto-ficticio
category: testing
kind: pattern
summary: Pasa un objeto de relleno que el código que se prueba nunca usa, solo para satisfacer una lista de parámetros o un constructor, para que la prueba siga siendo corta y diga con claridad qué no importa.
aliases:
  - Ficticio
  - Parámetro ficticio
  - Valor ficticio
  - Marcador de posición
  - Dummy Object
  - Dummy
  - Dummy parameter
  - Dummy value
  - Placeholder
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - test-readability
related:
  - doble-de-prueba
  - stub-de-prueba
  - objeto-falso
  - espía-de-prueba
  - objeto-nulo
  - madre-de-objetos
  - constructor-de-datos-de-prueba
  - principio-de-segregación-de-interfaces
---
# Objeto ficticio

## Resumen

Un objeto ficticio es un argumento que pasas solo porque una firma lo exige. El código que se prueba lo guarda o lo ignora, pero nunca lo llama en el camino que ejercita la prueba. Usar un ficticio mantiene la preparación irrelevante fuera de la prueba y le dice a quien lee, de un vistazo, «este parámetro no participa en lo que se está verificando». Un buen ficticio falla de forma ruidosa si algo lo llega a tocar.

## También conocido como

Ficticio (dummy), parámetro ficticio, valor ficticio, marcador de posición (placeholder). Gerard Meszaros lista estos nombres en *xUnit Test Patterns*, donde el objeto ficticio es el más simple de los cinco tipos de [doble de prueba](https://en.wikipedia.org/wiki/Test_double). Lo agrupa con los patrones de valores porque se elige por su irrelevancia y no por ningún comportamiento.

## Intención

Satisfacer un parámetro, campo o argumento de constructor obligatorio con el sustituto más barato posible cuando el valor es irrelevante para el comportamiento que se prueba, y hacer explícita esa irrelevancia.

## Problema

Quieres probar que una factura suma correctamente sus partidas. El constructor de `Invoice` recibe un `Customer`, porque la factura en algún momento va a imprimir una dirección de facturación y consultar un plazo de pago. Construir un cliente real significa construir un `Address`, un objeto `PaymentTerms` y un `CreditProfile`, que a su vez quiere un cliente de agencia de crédito. Nada de eso afecta la aritmética que viniste a probar.

Así que la prueba crece con diez líneas de preparación que no tienen nada que ver con su punto. Peor aún, esas líneas dicen algo equivocado: quien lee ve un cliente en Lisboa con plazo de 30 días y un límite de crédito de 5000 euros y supone, con razón, que esos detalles importan para el subtotal. Cuando alguien después añade un campo obligatorio a `Customer`, esta prueba también se rompe, aunque nunca le importaron los clientes. Meszaros llama al problema general una prueba oscura: los detalles esenciales de la prueba quedan enterrados bajo los incidentales.

Lo mismo pasa con los servicios. Un `ParcelPlanner` recibe en su constructor un logger, un cliente de métricas y un cliente de alertas, y estás probando un método puro que divide artículos en paquetes. Construir colaboradores reales, o simulados cuidadosamente configurados, para objetos que el método nunca toca es esfuerzo desperdiciado y ruido engañoso.

## Contexto y fuerzas

- **Las firmas las fijan las necesidades de producción.** Los constructores y métodos exigen argumentos que un camino de código particular quizá no use.
- **Las pruebas son documentación.** Cada valor en una prueba sugiere que importa. El detalle irrelevante engaña a quien lee.
- **El coste de preparación debería corresponder a la relevancia.** Construir objetos elaborados para parámetros sin uso hace más lenta la escritura y el mantenimiento.
- **El mal uso silencioso es peligroso.** Si un «ficticio» se usa en secreto, la prueba puede pasar por la razón equivocada.
- **Los sistemas de tipos resisten los marcadores de posición.** En TypeScript, `null` o `{}` normalmente necesitan un cast, y un cast que miente puede esconder una dependencia real.

## Solución

Pasa un objeto que cumpla con el tipo requerido, no tenga estado significativo y no haga nada. Nómbralo para que quien lee sepa que es un marcador de posición (`dummyCustomer`, `unusedLogger`). Idealmente, haz que lance un error descriptivo si se accede a cualquier miembro, para que el día en que el SUT empiece a depender de él, la prueba falle de inmediato y apunte a la causa.

Los participantes son:

- **Sistema bajo prueba (SUT)**: el código cuya firma exige el argumento.
- **Tipo del colaborador requerido**: la interfaz o clase con la que está declarado el parámetro.
- **Objeto ficticio**: un sustituto de ese tipo que nunca se usa de forma significativa.
- **Prueba**: pasa el ficticio y afirma solo sobre el comportamiento que no lo involucra.

Un ficticio se distingue de los demás dobles por lo que se espera de él. Un [Stub de prueba](../stub-de-prueba/) debe devolver valores útiles, un [Espía de prueba](../espía-de-prueba/) debe registrar llamadas y un [Objeto falso](../objeto-falso/) debe funcionar. Un ficticio solo tiene que existir.

## Estructura

```mermaid
flowchart LR
    T[Test] -->|creates| D["dummy Customer"]
    T -->|"new Invoice(dummy, taxPolicy)"| S[Invoice SUT]
    T -->|"addLine, subtotalCents"| S
    S -.->|"holds reference, never calls"| D
    D -.->|"throws if touched"| X[Descriptive error]
```

La prueba crea un ficticio y se lo entrega al SUT junto con los colaboradores que sí importan. El SUT guarda una referencia al ficticio pero, en el camino que ejercita la prueba, nunca lo lee ni lo llama. Si un cambio futuro llega a tocarlo, el ficticio lanza un error que lo nombra a él y al miembro al que se accedió.

## Ejemplo

El código de producción: una factura que necesita un cliente para mostrarse, y una política de impuestos para los totales.

```typescript
export interface Customer {
  readonly id: string;
  readonly billingAddress: { line1: string; city: string; country: string };
  paymentTermsDays(): number;
}

export interface TaxPolicy {
  rateFor(sku: string): number; // for example 0.23 for 23 percent
}

export class Invoice {
  private readonly lines: Array<{ sku: string; unitPriceCents: number; quantity: number }> = [];

  constructor(private readonly customer: Customer, private readonly taxPolicy: TaxPolicy) {}

  addLine(sku: string, unitPriceCents: number, quantity: number): void {
    if (quantity <= 0) throw new RangeError("quantity must be positive");
    this.lines.push({ sku, unitPriceCents, quantity });
  }

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  }

  taxCents(): number {
    return this.lines.reduce(
      (sum, l) => sum + Math.round(l.unitPriceCents * l.quantity * this.taxPolicy.rateFor(l.sku)),
      0,
    );
  }

  dueDate(issuedOn: Date): Date {
    const due = new Date(issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays());
    return due;
  }
}
```

Una fábrica de ficticios reutilizable. Usa un `Proxy` para que cualquier acceso a una propiedad lance una excepción, salvo las pocas búsquedas de símbolos y de `then` que hacen los entornos de ejecución y las bibliotecas de aserciones al inspeccionar o esperar un valor.

```typescript
export function dummy<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      if (typeof property === "symbol" || property === "then") return undefined;
      throw new Error(`Dummy ${name} was used: tried to access "${property}". Pass a real object, stub, or fake instead.`);
    },
  });
}
```

Las pruebas. Las pruebas de aritmética pasan un cliente ficticio, y la prueba de la fecha de vencimiento, que sí necesita al cliente, usa en su lugar un stub mínimo.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const flatTax: TaxPolicy = { rateFor: () => 0.2 };

test("subtotal sums unit price times quantity across lines", () => {
  const invoice = new Invoice(dummy<Customer>("customer"), flatTax);
  invoice.addLine("MUG-01", 1_250, 2);
  invoice.addLine("TEA-02", 899, 1);

  assert.equal(invoice.subtotalCents(), 3_399);
});

test("tax is computed per line and rounded to the cent", () => {
  const invoice = new Invoice(dummy<Customer>("customer"), flatTax);
  invoice.addLine("MUG-01", 1_249, 1);

  assert.equal(invoice.taxCents(), 250);
});

test("due date follows the customer's payment terms", () => {
  const net30: Customer = { ...dummy<Customer>("customer"), paymentTermsDays: () => 30 };
  const invoice = new Invoice(net30, dummy<TaxPolicy>("taxPolicy"));

  assert.deepEqual(invoice.dueDate(new Date("2026-04-01T00:00:00Z")), new Date("2026-05-01T00:00:00Z"));
});
```

Hay una trampa en la última prueba que vale la pena explicar: hacer spread de un proxy copia solo sus propiedades enumerables propias, y este proxy no tiene ninguna, así que `net30` es un objeto ordinario con un método. Si `dueDate` después lee `customer.billingAddress`, obtiene `undefined` en lugar de un error. Eso es aceptable para un stub, pero muestra por qué un ficticio debería pasarse tal cual y nunca «rellenarse» a medias. Cuando una prueba necesite algo de comportamiento, escribe un [Stub de prueba](../stub-de-prueba/) como se debe.

Esta es la misma idea aplicada a los constructores de servicios, donde los ficticios son más comunes:

```typescript
interface Logger { info(message: string, fields?: Record<string, unknown>): void }
interface Alerting { page(summary: string): Promise<void> }

export class ParcelPlanner {
  constructor(
    private readonly maxParcelGrams: number,
    private readonly logger: Logger,
    private readonly alerting: Alerting,
  ) {}

  split(items: ReadonlyArray<{ sku: string; grams: number }>): Array<Array<{ sku: string; grams: number }>> {
    const parcels: Array<Array<{ sku: string; grams: number }>> = [];
    let current: Array<{ sku: string; grams: number }> = [];
    let weight = 0;
    for (const item of [...items].sort((a, b) => b.grams - a.grams)) {
      if (item.grams > this.maxParcelGrams) throw new RangeError(`${item.sku} exceeds parcel limit`);
      if (weight + item.grams > this.maxParcelGrams) {
        parcels.push(current);
        current = [];
        weight = 0;
      }
      current.push(item);
      weight += item.grams;
    }
    if (current.length > 0) parcels.push(current);
    return parcels;
  }
}

test("items are packed heaviest first into parcels under the limit", () => {
  const planner = new ParcelPlanner(5_000, dummy<Logger>("logger"), dummy<Alerting>("alerting"));

  const parcels = planner.split([
    { sku: "KETTLE", grams: 1_800 },
    { sku: "CAST-IRON-PAN", grams: 3_900 },
    { sku: "MUG-01", grams: 400 },
  ]);

  assert.deepEqual(parcels.map((p) => p.map((i) => i.sku)), [["CAST-IRON-PAN"], ["KETTLE", "MUG-01"]]);
});
```

## Cuándo usarlo

- Un constructor o método exige un colaborador que el camino que se prueba nunca toca.
- Construir una instancia real del argumento es caro, involucra dependencias no relacionadas o invita detalles irrelevantes.
- Quieres que la prueba comunique que un parámetro es irrelevante, no solo dejar que quien lee lo adivine.
- Quieres una advertencia temprana si una dependencia supuestamente irrelevante pasa a ser relevante.
- Estás preparando un objeto de fixture (por ejemplo un pedido) cuyos campos obligatorios incluyen objetos que no le importan a la prueba.

## Cuándo no usarlo

- El SUT lee datos del argumento. Usa un [Stub de prueba](../stub-de-prueba/) o un objeto de valor real construido con un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/).
- La prueba necesita verificar una llamada al argumento. Usa un [Espía de prueba](../espía-de-prueba/) o un [Objeto simulado](../objeto-simulado/).
- El argumento es un tipo de valor simple, como una cadena o un registro pequeño. Un valor literal como `"irrelevant-sku"` es más claro que un proxy.
- El código de producción mismo necesita un colaborador inofensivo que no haga nada, como un logger que descarta la salida. Eso es un [Objeto nulo](../objeto-nulo/), una decisión de diseño de producción con comportamiento seguro, no un marcador de posición de prueba que lanza excepciones.
- Te descubres pasando tres o cuatro ficticios a cada prueba de una clase. Eso apunta a un constructor que hace demasiado; considera dividir la clase o aplicar el [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Quita de las pruebas la preparación irrelevante | Requiere casts o proxies en lenguajes con tipado estático |
| Dice explícitamente qué entradas no importan | Un ficticio que no lanza excepciones (como `{} as Customer`) puede esconder un uso real |
| Cuesta casi nada crearlo | Los ficticios frecuentes pueden enmascarar un problema de diseño en el SUT |
| Un ficticio que lanza excepciones detecta dependencias nuevas e inesperadas | Los proxies que lanzan excepciones pueden hacer tropezar a depuradores e impresores que inspeccionan objetos |
| Aísla las pruebas de los cambios en tipos irrelevantes | Las pruebas pueden cubrir en silencio menos de lo previsto si cambia el camino del SUT |

La tensión central es brevedad frente a seguridad. El ficticio más corto es `null` o `{} as Customer`: un token, cero ceremonia y ninguna protección si el SUT empieza a usarlo, momento en el que la prueba falla con un `TypeError` oscuro o, peor, pasa leyendo `undefined`. Un ficticio que lanza excepciones cuesta una función auxiliar una sola vez y después convierte cada mal uso en un error claro y con nombre. En TypeScript, escribe esa función auxiliar una vez por código y úsala en todas partes.

## Notas de implementación

- **Prefiere lanzar excepciones a quedarte callado.** `null as unknown as Customer` compila, pero un mal uso sale a la luz lejos de la causa. El proxy de arriba nombra al ficticio y al miembro.
- **Deja pasar las sondas del entorno de ejecución.** Los ejecutores de pruebas, `util.inspect` y `await` buscan símbolos y una propiedad `then`. Devolver `undefined` para esos evita fallos espurios.
- **Nombra los ficticios por su intención.** `dummy<Customer>("customer")` o una variable llamada `anyCustomer` le dicen más a quien lee que `customer`.
- **Los parámetros opcionales le ganan a los ficticios.** Si el código de producción de verdad funciona sin un colaborador, considera hacerlo opcional en lugar de obligar a cada llamador (y cada prueba) a dar uno.
- **También valores ficticios.** Para parámetros primitivos, Meszaros sugiere literales obviamente sin significado. Valores como `"unused-order-id"` o `-1` señalan la irrelevancia tan claramente como un objeto ficticio.
- **Bibliotecas de simulación.** Un simulado estricto sin expectativas se comporta como un ficticio que lanza excepciones: cualquier llamada hace fallar la prueba. Un simulado permisivo se comporta como un ficticio silencioso y hereda sus riesgos.

## Usos conocidos

- El ejemplo canónico de Meszaros le pasa un `DummyCustomer` a un constructor de `Invoice` al probar las partidas, el mismo escenario que el ejemplo de arriba.
- `mock(Customer.class)` de Mockito se usa con frecuencia como ficticio en las pruebas de Java: un marcador de posición que devuelve valores predeterminados cuando se le llama.
- Quienes usan Jest y Vitest suelen pasar marcadores de posición `{} as Logger` o `jest.fn()` para colaboradores que una prueba no ejercita.
- La documentación de `unittest.mock` de Python ofrece objetos `sentinel`, marcadores de posición únicos que las pruebas pasan por el código y comparan por identidad, un primo cercano del valor ficticio.

## Patrones relacionados

- [Doble de prueba](../doble-de-prueba/): el término paraguas; el ficticio es el doble sin ningún comportamiento.
- [Stub de prueba](../stub-de-prueba/): úsalo cuando el SUT de verdad lee del colaborador.
- [Espía de prueba](../espía-de-prueba/): úsalo cuando la prueba debe verificar las llamadas al colaborador.
- [Objeto falso](../objeto-falso/): úsalo cuando el SUT necesita que el colaborador funcione.
- [Objeto nulo](../objeto-nulo/): un objeto de producción con comportamiento seguro que no hace nada; un ficticio es un marcador de posición de prueba que nunca debería usarse.
- [Madre de objetos](../madre-de-objetos/): entrega objetos de prueba realistas y con nombre cuando los valores sí importan.
- [Constructor de datos de prueba](../constructor-de-datos-de-prueba/): construye objetos con valores predeterminados sensatos, a menudo una mejor opción que un ficticio para los objetos de valor.
- [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/): muchos ficticios por prueba a menudo señalan una interfaz demasiado amplia.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, «Dummy Object», xunitpatterns.com. <http://xunitpatterns.com/Dummy%20Object.html>
- Martin Fowler, «Mocks Aren't Stubs», martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, «TestDouble», martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Google Testing Blog, «Testing on the Toilet: Know Your Test Doubles», 2013. <https://testing.googleblog.com/2013/07/testing-on-toilet-know-your-test-doubles.html>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 13, «Test Doubles». <https://abseil.io/resources/swe-book/html/ch13.html>
- Microsoft, «Unit testing best practices for .NET», Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- MDN Web Docs, «Proxy». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
