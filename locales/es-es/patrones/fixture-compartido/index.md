---
title: Fixture compartido
slug: fixture-compartido
category: testing
kind: pattern
summary: Construye una sola vez un fixture de prueba caro y reutilízalo en muchas pruebas, aceptando el riesgo de que las pruebas se afecten entre sí a cambio de una suite más rápida.
aliases:
  - Contexto compartido
  - Fixture reutilizado
  - Shared Fixture
  - Shared Context
  - Reused Fixture
tags:
  - test-fixtures
  - xunit-patterns
  - test-performance
  - integration-testing
related:
  - fixture-nuevo
  - prueba-en-cuatro-fases
  - madre-de-objetos
  - objeto-inmutable
  - inicialización-diferida
  - prueba-hermética
  - prueba-intermitente
  - objeto-falso
---
# Fixture compartido

## Resumen

Un fixture compartido se prepara una vez y después lo usan varias pruebas, a veces una suite completa, en lugar de reconstruirlo para cada prueba. Existe por una razón: algunos fixtures son demasiado lentos de construir por prueba. El precio es el acoplamiento, porque cualquier prueba que cambie el fixture puede cambiar el resultado de cada prueba que se ejecute después. Úsalo de forma deliberada, mantén inmutable la parte compartida siempre que puedas, y pon encima datos nuevos por prueba.

## También conocido como

Contexto compartido (shared context), fixture reutilizado (reused fixture). Gerard Meszaros, que describe el patrón en *xUnit Test Patterns*, también lista nombres menos halagadores que insinúan sus riesgos: Leftover Fixture (fixture sobrante) y Stale Fixture (fixture rancio).

## Intención

Hacer que una suite de pruebas se ejecute más rápido repartiendo el coste de un [fixture de prueba](https://en.wikipedia.org/wiki/Test_fixture) caro entre muchas pruebas, mientras se contienen las interacciones entre esas pruebas.

## Problema

Un equipo de precios prueba un motor de cotizaciones que aplica descuentos, reglas de impuestos y conversión de moneda a los carritos. Las pruebas realistas necesitan el catálogo de productos real: 40 000 SKUs con categorías, clases de impuestos y definiciones de paquetes, cargados desde un archivo de snapshot e indexados para búsqueda. Cargar e indexar tarda cuatro segundos. La suite tiene 600 pruebas.

Con un [Fixture nuevo](../fixture-nuevo/), la suite pasaría 40 minutos sin hacer nada más que volver a cargar el mismo catálogo. Quienes desarrollan dejarían de ejecutarla en local, y la CI pasaría a ser el único lugar donde alguien se entera de las regresiones.

La solución obvia, cargar el catálogo una vez en un hook de nivel superior, funciona de maravilla hasta el día en que alguien escribe una prueba que marca un producto como descontinuado para verificar que no se pueda cotizar. Esa prueba pasa. También pasa la siguiente ejecución de la suite, pero ahora otras tres pruebas que cotizan ese producto fallan, aunque solo cuando se ejecutan después de la prueba de descontinuación, y solo en la CI, donde el orden es distinto. El equipo cambió pruebas lentas por pruebas erráticas.

El reto es conservar la velocidad y perder el comportamiento errático.

## Contexto y fuerzas

- **Alguna preparación es de verdad cara.** Cargar datos de referencia grandes, arrancar una base de datos o un navegador, levantar una aplicación, compilar o entrenar un modelo.
- **Las suites lentas no se ejecutan.** La retroalimentación que tarda minutos cambia para mal el comportamiento de quienes desarrollan.
- **El estado mutable compartido acopla las pruebas.** Las escrituras de una prueba pasan a ser las precondiciones de otra.
- **El orden de las pruebas no está garantizado.** Los ejecutores pueden barajar, filtrar o paralelizar las pruebas.
- **Los fixtures compartidos oscurecen las pruebas.** Cuando los datos de los que depende una prueba se construyeron en otro sitio, quien lee no puede ver por qué los valores esperados son los que son.
- **Los fixtures generales crecen.** Un fixture diseñado para servir a muchas pruebas acumula datos para todas ellas y se hace frágil ante el cambio.

## Solución

Crea el fixture una vez, con un alcance más amplio que una sola prueba (por archivo, por suite, por proceso trabajador o incluso antes de la ejecución de pruebas), y dales acceso a él a las pruebas. Después gestiona el riesgo con disciplina:

1. **Comparte solo lo que es caro.** El catálogo, el servidor de base de datos, el proceso del navegador. Mantén nuevos los datos baratos y específicos de cada prueba.
2. **Haz inmutable la parte compartida**, o trátala como de solo lectura por convención y haz cumplir esa convención. Meszaros llama a esto un Immutable Shared Fixture (fixture compartido inmutable), y elimina la mayor parte del peligro.
3. **Aísla las escrituras.** Cuando las pruebas deban escribir, que escriban en datos que solo ellas poseen: IDs únicos, una transacción por prueba, una copia por prueba.
4. **Haz que el acceso revele la intención.** Usa funciones auxiliares de búsqueda como `catalog.aStandardRatedProduct()` en lugar de SKUs fijos, para que la prueba diga qué tipo de datos necesita.

Meszaros describe varias formas de preparar el fixture:

- **Fixture preconstruido**: creado antes de la ejecución de pruebas, por ejemplo una imagen de base de datos con datos precargados.
- **Preparación diferida**: la primera prueba que necesita el fixture lo crea, y las pruebas posteriores lo reutilizan.
- **Preparación del fixture de la suite**: un hook del framework como `beforeAll`, `@BeforeAll` o `setUpClass` lo construye una vez por grupo.
- **Decorador de preparación**: un envoltorio alrededor de una suite que prepara antes y desmonta después.
- **Pruebas encadenadas**: cada prueba usa el estado que dejó la anterior. Esta es la variante más arriesgada y rara vez es buena idea.

Los participantes son el fixture compartido mismo, el hook o el accesor diferido que lo crea, las pruebas que lo leen y, en los diseños más seguros, una capa nueva por prueba para cualquier cosa mutable.

## Estructura

```mermaid
flowchart TB
    subgraph Suite["Test file or suite"]
        BA["beforeAll: load catalog once"] --> SF[("Shared fixture: frozen catalog")]
        subgraph T1["Test 1"]
            F1["fresh cart and promo"] --> E1["quote(cart)"]
        end
        subgraph T2["Test 2"]
            F2["fresh cart"] --> E2["quote(cart)"]
        end
        SF -.read only.-> E1
        SF -.read only.-> E2
    end
```

El catálogo caro se construye una vez en un hook a nivel de suite y se congela. Cada prueba construye sus propios objetos pequeños y baratos (un carrito, una promoción) y se los pasa al motor, que lee el catálogo compartido pero no puede cambiarlo. Una prueba que necesita un catálogo modificado deriva una copia privada en lugar de editar el compartido.

## Ejemplo

El motor que se prueba y un catálogo que es caro de cargar:

```typescript
import { readFile } from "node:fs/promises";

export interface Product {
  readonly sku: string;
  readonly priceCents: number;
  readonly taxClass: "standard" | "reduced" | "zero";
  readonly discontinued: boolean;
}

export class Catalog {
  private constructor(private readonly bySku: ReadonlyMap<string, Product>) {}

  static async load(path: string): Promise<Catalog> {
    const raw = JSON.parse(await readFile(path, "utf8")) as Product[];
    const index = new Map(raw.map((p) => [p.sku, Object.freeze({ ...p })]));
    return new Catalog(index);
  }

  get(sku: string): Product {
    const product = this.bySku.get(sku);
    if (!product) throw new Error(`Unknown SKU ${sku}`);
    return product;
  }

  find(predicate: (p: Product) => boolean): Product {
    for (const product of this.bySku.values()) if (predicate(product)) return product;
    throw new Error("No product matches the requested criteria");
  }

  // Returns a new catalog; the original is untouched.
  with(product: Product): Catalog {
    return new Catalog(new Map([...this.bySku, [product.sku, Object.freeze({ ...product })]]));
  }
}

const TAX_RATES = { standard: 0.2, reduced: 0.05, zero: 0 } as const;

export class QuoteEngine {
  constructor(private readonly catalog: Catalog) {}

  quote(lines: ReadonlyArray<{ sku: string; quantity: number }>, percentOff = 0): { netCents: number; taxCents: number } {
    let netCents = 0;
    let taxCents = 0;
    for (const { sku, quantity } of lines) {
      const product = this.catalog.get(sku);
      if (product.discontinued) throw new Error(`${sku} is discontinued`);
      const lineNet = Math.round(product.priceCents * quantity * (1 - percentOff / 100));
      netCents += lineNet;
      taxCents += Math.round(lineNet * TAX_RATES[product.taxClass]);
    }
    return { netCents, taxCents };
  }
}
```

Las pruebas comparten un solo catálogo, cargado de forma diferida y una sola vez por proceso trabajador. Cada prueba construye su propio motor y su propio carrito, y usa funciones auxiliares de búsqueda para no depender de SKUs específicos que podrían cambiar en el siguiente snapshot.

```typescript
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";

let catalogPromise: Promise<Catalog> | undefined;
function sharedCatalog(): Promise<Catalog> {
  // Lazy setup: the first caller pays the four seconds; everyone else reuses the result.
  catalogPromise ??= Catalog.load(new URL("./fixtures/catalog-snapshot.json", import.meta.url).pathname);
  return catalogPromise;
}

describe("QuoteEngine", () => {
  let catalog: Catalog;

  before(async () => {
    catalog = await sharedCatalog();
  });

  const anActive = (taxClass: Product["taxClass"]) => (p: Product) => !p.discontinued && p.taxClass === taxClass;

  test("standard-rated items carry 20 percent tax", () => {
    const product = catalog.find(anActive("standard"));
    const { netCents, taxCents } = new QuoteEngine(catalog).quote([{ sku: product.sku, quantity: 2 }]);

    assert.equal(netCents, product.priceCents * 2);
    assert.equal(taxCents, Math.round(netCents * 0.2));
  });

  test("a percentage discount reduces net before tax", () => {
    const product = catalog.find(anActive("reduced"));
    const { netCents, taxCents } = new QuoteEngine(catalog).quote([{ sku: product.sku, quantity: 1 }], 10);

    assert.equal(netCents, Math.round(product.priceCents * 0.9));
    assert.equal(taxCents, Math.round(netCents * 0.05));
  });

  test("discontinued products cannot be quoted", () => {
    // Derive a private catalog instead of mutating the shared one.
    const product = catalog.find(anActive("standard"));
    const privateCatalog = catalog.with({ ...product, discontinued: true });

    assert.throws(() => new QuoteEngine(privateCatalog).quote([{ sku: product.sku, quantity: 1 }]), /discontinued/);
    assert.equal(catalog.get(product.sku).discontinued, false); // the shared fixture is unchanged
  });
});
```

Tres decisiones hacen seguro este fixture compartido. Los productos se congelan con `Object.freeze`, así que un `product.discontinued = true` accidental lanza un `TypeError` en código en modo estricto en lugar de corromper en silencio las pruebas posteriores. El catálogo no expone métodos que muten; `with` devuelve una copia, una aplicación del patrón [Objeto inmutable](../objeto-inmutable/). Y las pruebas encuentran los datos por su significado («un producto activo con tasa estándar») en lugar de por un SKU fijo, así que se explican solas y sobreviven a las actualizaciones del catálogo.

La misma estructura funciona para la infraestructura. Una suite puede arrancar un contenedor de base de datos en un paso de preparación global y compartirlo entre todos los archivos de prueba, mientras cada prueba inserta filas bajo su propio ID de inquilino o de cliente generado, o se ejecuta dentro de una transacción que se revierte. El servidor es compartido; los datos son nuevos.

## Cuándo usarlo

- El fixture es caro de crear y se lee mucho más de lo que se escribe: datos de referencia, configuración, tablas de búsqueda grandes, artefactos compilados.
- La parte cara es infraestructura (un servidor de base de datos, un broker de mensajes, un navegador) y puedes aislar los datos de cada prueba dentro de ella.
- El tiempo de preparación medido domina la suite, y la lentitud está cambiando con qué frecuencia quienes desarrollan ejecutan las pruebas.
- Suites de aceptación o de extremo a extremo donde levantar el sistema bajo prueba una vez por prueba no es práctico.
- El fixture se puede hacer inmutable, o se les pueden dar copias privadas a las pruebas de forma barata.

## Cuándo no usarlo

- El fixture es barato. Construir un puñado de objetos en memoria por prueba cuesta microsegundos; compartirlos no compra nada y arriesga mucho. Usa un [Fixture nuevo](../fixture-nuevo/).
- Las pruebas necesitan mutar el fixture y no puedes darles copias privadas ni claves aisladas.
- El motivo es evitar escribir código de preparación, no ahorrar tiempo. Usa funciones auxiliares como una [Madre de objetos](../madre-de-objetos/); el código de preparación compartido está bien, el riesgo es el estado compartido.
- Las pruebas se ejecutan en paralelo y el fixture es mutable. Los escritores concurrentes convierten los fallos ocasionales en constantes.
- Estás considerando pruebas encadenadas, donde cada una depende de lo que sobró de la prueba anterior. Escribe en su lugar una prueba de escenario más larga.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Suites mucho más rápidas cuando la preparación es cara | Las pruebas pueden interactuar a través del estado compartido y causar fallos erráticos |
| Datos realistas y ricos que serían tediosos de construir por prueba | Las pruebas resultan más difíciles de leer porque sus precondiciones viven en otro sitio |
| Un solo lugar para mantener la preparación pesada | Los fixtures de propósito general crecen y se hacen frágiles ante el cambio |
| Funciona bien con infraestructura como contenedores y navegadores | La dependencia del orden esconde bugs y hace poco fiables las ejecuciones de una sola prueba |
| Las variantes inmutables son casi tan seguras como los fixtures nuevos | El desmontaje de los recursos compartidos es fácil de olvidar o de hacer mal |

La tensión central es velocidad frente a independencia. Cada prueba que comparte un fixture renuncia a parte de su aislamiento a cambio de tiempo. La solución es compartir lo menos posible, de la forma más inmutable posible: comparte la base cara y estable (un servidor, un catálogo congelado), y mantén nuevo y privado todo lo que cambia una prueba. Trata cualquier estado mutable compartido como un defecto esperando a ocurrir, y ejecuta la suite en orden aleatorio en la CI para que las dependencias escondidas salgan a la luz pronto y no en una mala semana.

## Notas de implementación

- **Congélalo.** En TypeScript, los tipos `readonly` detectan las mutaciones en tiempo de compilación y `Object.freeze` las detecta en tiempo de ejecución. Usa ambos para los fixtures compartidos.
- **Aleatoriza el orden.** Muchos ejecutores pueden barajar las pruebas. Hacerlo con regularidad expone la dependencia del orden que introduce un fixture compartido.
- **Nombra el alcance con honestidad.** `beforeAll` en un archivo comparte dentro de ese archivo; la preparación global comparte en toda la ejecución; una base de datos preconstruida comparte entre ejecuciones. Cuanto más amplio el alcance, más fuerte debe ser la disciplina de inmutabilidad.
- **Usa métodos de búsqueda.** Meszaros recomienda métodos de búsqueda con nombres que revelen la intención para reducir lo oscuro de las pruebas cuyos datos se construyeron en otro sitio.
- **Ejecuta pruebas individuales con regularidad.** Una prueba que falla sola pero pasa en la suite (una prueba solitaria) depende de una preparación que no hace.
- **Aísla las escrituras por clave.** Cuando muchas pruebas escriben en una base de datos compartida, dale a cada prueba identificadores únicos para que las consultas limitadas a esos identificadores solo vean sus filas.
- **Limpia el recurso compartido una vez.** Empareja cada `beforeAll` con un `afterAll`, y haz que el desmontaje tolere una preparación que falló a medias.

## Usos conocidos

- `@BeforeAll` y `@AfterAll` de JUnit 5 preparan y desmontan los fixtures una vez por clase de prueba.
- Los fixtures de pytest con `scope="module"` o `scope="session"` se comparten en un módulo o en toda la ejecución.
- Las opciones `globalSetup` y `globalTeardown` de Jest se ejecutan una vez por ejecución de pruebas, comúnmente para arrancar bases de datos o servidores compartidos.
- Los fixtures de Ruby on Rails cargan datos YAML en la base de datos de pruebas y se apoyan en transacciones por prueba para evitar que se filtren las escrituras.
- La documentación de Testcontainers describe cómo compartir un contenedor entre clases de prueba para evitar el coste repetido de arranque.

## Patrones relacionados

- [Fixture nuevo](../fixture-nuevo/): la estrategia opuesta; prefiérela a menos que el coste de preparación obligue a compartir.
- [Prueba en cuatro fases](../prueba-en-cuatro-fases/): un fixture compartido saca parte de la fase de preparación de la prueba individual.
- [Madre de objetos](../madre-de-objetos/): comparte código de preparación sin compartir estado, a menudo una mejor respuesta a la repetición.
- [Objeto inmutable](../objeto-inmutable/): la técnica que hace seguro un fixture compartido.
- [Inicialización diferida](../inicialización-diferida/): el mecanismo detrás de la preparación diferida de un fixture compartido.
- [Prueba hermética](../prueba-hermética/): los recursos externos compartidos amenazan la hermeticidad a menos que los datos estén aislados.
- [Prueba intermitente](../prueba-intermitente/): los fixtures compartidos mutables son una de las causas principales de la intermitencia.
- [Objeto falso](../objeto-falso/): un falso rápido puede abaratar tanto un fixture nuevo que compartir deja de ser necesario.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, «Shared Fixture», xunitpatterns.com. <http://xunitpatterns.com/Shared%20Fixture.html>
- Gerard Meszaros, «Erratic Test», xunitpatterns.com. <http://xunitpatterns.com/Erratic%20Test.html>
- Martin Fowler, «Eradicating Non-Determinism in Tests», martinfowler.com, 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- Documentación de pytest, «How to use fixtures». <https://docs.pytest.org/en/stable/how-to/fixtures.html>
- Documentación de Jest, «Setup and Teardown». <https://jestjs.io/docs/setup-teardown>
- JUnit 5 User Guide. <https://junit.org/junit5/docs/current/user-guide/>
- Testcontainers. <https://testcontainers.com/>
- Wikipedia, «Test fixture». <https://en.wikipedia.org/wiki/Test_fixture>
