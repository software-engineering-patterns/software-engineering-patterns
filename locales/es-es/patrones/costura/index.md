---
title: Costura
slug: costura
category: testing
kind: pattern
summary: Un lugar donde puedes cambiar lo que hace un fragmento de código sin editar el código en ese lugar, que se usa para poner bajo prueba el código heredado.
aliases:
  - Costura de prueba
  - Costura heredada
  - Seam
  - Test Seam
  - Legacy Seam
tags:
  - legacy-code
  - testability
  - dependency-breaking
  - unit-testing
related:
  - doble-de-prueba
  - inyección-de-dependencias
  - método-brote
  - método-envolvente
  - prueba-de-caracterización
  - rama-por-abstracción
  - objeto-humilde
  - aplicación-higuera-estranguladora
---
# Costura

## Resumen

Una costura (seam) es un punto de un programa donde puedes intercambiar un comportamiento por otro sin editar el código en ese punto. Michael Feathers introdujo la idea en *Working Effectively with Legacy Code* como la clave para meter en un arnés de pruebas código sin pruebas: encuentra o crea una costura junto a cada dependencia incómoda (la base de datos, el reloj, la pasarela de pago), y tu prueba podrá sustituir ahí algo inofensivo. Toda costura viene con un punto de habilitación, el lugar donde decides qué comportamiento se usa.

## También conocido como

Costura de prueba (test seam). Martin Fowler usa «Legacy Seam» (costura heredada) cuando habla de las costuras como herramienta para observar y reemplazar partes de un sistema antiguo durante su modernización.

## Intención

Hacer posible ejecutar un fragmento de código existente de forma aislada, percibir lo que hace y reemplazar las partes que son lentas, no deterministas o peligrosas, cambiando el código de producción lo menos y de la forma más segura posible.

## Problema

Heredas un trabajo de facturación mensual. La clase que lo ejecuta mide 400 líneas y no tiene pruebas. Su método `run()` lee la hora actual con `new Date()`, abre una conexión a la base de datos mediante un singleton a nivel de módulo, construye un cliente HTTP para la pasarela de pago con una clave sacada del entorno, y llama a una función importada `sendEmail` cuando se rechaza un cargo. Finanzas quiere un cambio: los clientes cuya tarjeta falle tres meses seguidos deberían suspenderse en lugar de reintentarse.

Te gustaría escribir primero una prueba. No puedes. Instanciar la clase no hace nada interesante, y llamar a `run()` cobraría tarjetas reales contra una pasarela real, con datos reales, en cualquier día en que se ejecute la prueba. Podrías intentar reestructurar toda la clase alrededor de interfaces, pero esa es una edición grande a código sin red de seguridad, que es exactamente el riesgo que querías que las pruebas eliminaran.

Este es el dilema del [código heredado](https://en.wikipedia.org/wiki/Legacy_code) tal como lo plantea Feathers: para cambiar el código de forma segura necesitas pruebas, y para poner las pruebas en su lugar a menudo tienes que cambiar el código. Las costuras son la forma de romper ese ciclo con las ediciones más pequeñas y mecánicas posibles.

## Contexto y fuerzas

- **Las pruebas necesitan control.** Una prueba útil fija las entradas (incluidos el tiempo y la aleatoriedad) y observa las salidas (incluidos los efectos secundarios como correos y cargos).
- **El código heredado tiene cableados fijos sus colaboradores.** Los objetos se crean con `new` dentro de los métodos, los globales se leen directamente y los módulos se importan por una ruta fija.
- **Las ediciones sin pruebas son arriesgadas.** Cada cambio que haces para poner las pruebas en su lugar está, a su vez, desprotegido, así que esos cambios deben ser pequeños y casi mecánicos.
- **El comportamiento de producción no debe moverse.** El código debería comportarse idéntico en producción después de añadir la costura.
- **Las costuras cuestan claridad.** Cada parámetro, hook de sobrescritura o indirección de módulo que añades es algo que la siguiente persona que lea tendrá que entender.
- **Algunas costuras son más baratas que otras.** Un lenguaje y su cadena de herramientas ofrecen distintos lugares para intervenir, y difieren en lo explícitos y lo frágiles que son.

## Solución

Busca un lugar donde se pueda sustituir el comportamiento, y su punto de habilitación. Feathers da la definición sin rodeos: «Una costura es un lugar donde puedes alterar el comportamiento de tu programa sin editar en ese lugar». Describe tres tipos, y cada uno tiene una contraparte directa en TypeScript.

- **Costura de objeto.** Una llamada pasa por una referencia cuyo tipo concreto puede variar. El punto de habilitación es donde sea que el objeto se crea o se pasa. En TypeScript esto significa parámetros de constructor o de función ([inyección de dependencias](https://en.wikipedia.org/wiki/Dependency_injection) simple), o un método protegido que una subclase de prueba sobrescribe. Las costuras de objeto son las más explícitas y normalmente la mejor opción.
- **Costura de enlace.** La llamada se resuelve en tiempo de enlace o de carga, así que cambias lo que se enlaza. Los ejemplos de Feathers son C y los class paths de Java; el análogo en TypeScript es el sistema de módulos. Ejecutores de pruebas como Vitest y Jest pueden reemplazar un módulo en su registro (`vi.mock`, `jest.mock`), así que un `import { sendEmail }` se resuelve a un falso. El punto de habilitación es la configuración de pruebas, fuera del código.
- **Costura de preprocesamiento.** Un preprocesador o un paso de build reescribe el código antes de que se ejecute. En C es una macro; en un build de TypeScript es un `define` del bundler o un indicador de entorno reemplazada en tiempo de build. Son las costuras menos visibles y conviene reservarlas para los casos que las otras dos no alcanzan.

Los participantes son:

- **Código que se prueba**: el método heredado que quieres ejercitar.
- **Dependencia**: el colaborador que hace difícil de probar el código (reloj, base de datos, pasarela, enviador de correo).
- **Costura**: el punto de llamada donde se llega a la dependencia mediante algo reemplazable.
- **Punto de habilitación**: donde se toma la decisión sobre el comportamiento (un argumento de constructor, una subclase, un módulo simulado, un indicador de build).
- **Sustituto**: el [Doble de prueba](../doble-de-prueba/) que ocupa su lugar durante las pruebas.

Varias de las técnicas para romper dependencias del catálogo de Feathers existen principalmente para crear costuras de objeto: Parameterize Constructor, Extract and Override Call, Extract and Override Factory Method, Extract Interface. Cada una es una edición pequeña y casi mecánica que mantiene igual el comportamiento de producción.

## Estructura

```mermaid
flowchart LR
    Caller["Code under test"] --> Seam{{"Seam: call through a replaceable reference"}}
    Seam -->|"production wiring"| Real["Real dependency (gateway, clock, mailer)"]
    Seam -->|"test wiring"| Double["Test double"]
    Enabling["Enabling point (constructor, subclass, module mock)"] -.decides.-> Seam
```

El código que se prueba nunca cambia entre las ejecuciones de producción y de prueba. Siempre llama a través de la costura. Lo que difiere es la decisión que se toma en el punto de habilitación: el cableado de producción pasa el colaborador real, mientras que una prueba pasa un doble. Si no puedes nombrar el punto de habilitación, no encontraste una costura, solo una llamada.

## Ejemplo

Este es el trabajo de facturación tal como lo encontraste, reducido a las partes que importan.

```typescript
// monthly-billing-run.ts (before)
import { sendEmail } from "./mailer.js";
import { PaymentGatewayClient } from "./payment-gateway.js";
import { subscriptions } from "./db.js";

export class MonthlyBillingRun {
  async run(): Promise<number> {
    const today = new Date();
    const gateway = new PaymentGatewayClient(process.env.GATEWAY_KEY ?? "");
    const due = await subscriptions.findDue(today);
    let charged = 0;
    for (const sub of due) {
      const result = await gateway.charge(sub.customerId, sub.priceCents, `${sub.id}:${today.toISOString().slice(0, 7)}`);
      if (result.ok) {
        await subscriptions.markBilled(sub.id, today);
        charged++;
      } else {
        await sendEmail(sub.email, "Payment declined", `We could not charge your card (${result.declineCode}).`);
      }
    }
    return charged;
  }
}
```

Tres ediciones crean costuras de objeto sin cambiar el comportamiento. Parameterize Constructor mueve los colaboradores con cableado fijo a parámetros del constructor cuyos valores predeterminados son exactamente los valores de antes, así que cada llamador existente sigue funcionando. El enviador de correo se queda como import; llegarás a él mediante una costura de enlace.

```typescript
// monthly-billing-run.ts (after)
import { sendEmail } from "./mailer.js";
import { PaymentGatewayClient } from "./payment-gateway.js";
import { subscriptions } from "./db.js";

export interface Subscription { id: string; customerId: string; email: string; priceCents: number }
export interface ChargeResult { ok: boolean; declineCode?: string }
export interface ChargeGateway {
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<ChargeResult>;
}
export interface SubscriptionStore {
  findDue(asOf: Date): Promise<Subscription[]>;
  markBilled(id: string, billedAt: Date): Promise<void>;
}
export interface Clock { now(): Date }

const systemClock: Clock = { now: () => new Date() };

export class MonthlyBillingRun {
  constructor(
    private readonly store: SubscriptionStore = subscriptions,
    private readonly gateway: ChargeGateway = new PaymentGatewayClient(process.env.GATEWAY_KEY ?? ""),
    private readonly clock: Clock = systemClock,
  ) {}

  async run(): Promise<number> {
    const today = this.clock.now();
    const due = await this.store.findDue(today);
    let charged = 0;
    for (const sub of due) {
      const period = today.toISOString().slice(0, 7);
      const result = await this.gateway.charge(sub.customerId, sub.priceCents, `${sub.id}:${period}`);
      if (result.ok) {
        await this.store.markBilled(sub.id, today);
        charged++;
      } else {
        await sendEmail(sub.email, "Payment declined", `We could not charge your card (${result.declineCode}).`);
      }
    }
    return charged;
  }
}
```

Ahora una prueba puede fijar el reloj, falsear el almacén y la pasarela mediante las costuras de objeto, y reemplazar el enviador de correo mediante la costura de enlace. Vitest sube `vi.mock` por encima de los imports, así que `monthly-billing-run.ts` recibe el `sendEmail` falso.

```typescript
// monthly-billing-run.test.ts
import { describe, it, expect, vi } from "vitest";
import { sendEmail } from "./mailer.js";
import { MonthlyBillingRun, type ChargeGateway, type Subscription, type SubscriptionStore } from "./monthly-billing-run.js";

vi.mock("./mailer.js", () => ({ sendEmail: vi.fn(async () => undefined) }));
vi.mock("./db.js", () => ({ subscriptions: {} })); // keep the real database out of the test process

const alice: Subscription = { id: "sub_1", customerId: "cus_1", email: "alice@example.com", priceCents: 1_900 };
const bob: Subscription = { id: "sub_2", customerId: "cus_2", email: "bob@example.com", priceCents: 4_900 };

describe("MonthlyBillingRun", () => {
  it("charges due subscriptions and emails customers whose card is declined", async () => {
    const billed: string[] = [];
    const store: SubscriptionStore = {
      findDue: async () => [alice, bob],
      markBilled: async (id) => { billed.push(id); },
    };
    const gateway: ChargeGateway = {
      charge: async (customerId) => (customerId === "cus_1" ? { ok: true } : { ok: false, declineCode: "insufficient_funds" }),
    };
    const clock = { now: () => new Date("2026-03-01T06:00:00Z") };

    const charged = await new MonthlyBillingRun(store, gateway, clock).run();

    expect(charged).toBe(1);
    expect(billed).toEqual(["sub_1"]);
    expect(sendEmail).toHaveBeenCalledWith("bob@example.com", "Payment declined", expect.stringContaining("insufficient_funds"));
  });
});
```

Con esta prueba en verde, puedes añadir la regla de suspensión con su propia prueba. Fíjate en el intercambio que hiciste: las costuras de objeto ahora son parte de la forma pública de la clase, lo que es una mejora de diseño duradera, mientras que el módulo simulado es un truco exclusivo de pruebas que acopla la prueba a una ruta de archivo.

## Cuándo usarlo

- Necesitas cambiar código que no tiene pruebas y que, tal como está, no se puede instanciar ni ejecutar en un arnés de pruebas.
- Un método llega directamente a una dependencia lenta, no determinista o peligrosa: el reloj del sistema, los números aleatorios, las llamadas de red, el sistema de archivos, una base de datos de producción.
- Quieres observar un efecto secundario (un correo enviado, un cargo hecho) que el código nunca le devuelve a quien lo llama.
- Estás preparando una reestructuración más grande, como una [Rama por abstracción](../rama-por-abstracción/) o una [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/), y necesitas un lugar para redirigir las llamadas.
- Debes mantener pequeña la edición porque el código es arriesgado y la ventana para el cambio es corta.

## Cuándo no usarlo

- En código nuevo que estás diseñando ahora. Pasa las dependencias de forma explícita desde el principio con la [Inyección de dependencias](../inyección-de-dependencias/); una costura es una adaptación a posteriori.
- Cuando la lógica que te importa se puede extraer a una función pura sin ninguna dependencia. Prueba la función directamente y sáltate la sustitución.
- Cuando un módulo simulado sería la única costura y tendría que falsear medio programa. Eso es señal de que la prueba está en el nivel equivocado; considera una prueba de integración contra una dependencia real pero local.
- Como hogar permanente de costuras de preprocesamiento o simulaciones globales que nadie recuerda. Los puntos de habilitación escondidos hacen difícil razonar sobre el comportamiento de producción.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Pone bajo prueba código imposible de probar con ediciones pequeñas y de bajo riesgo | Añade parámetros, hooks de sobrescritura o indirecciones que quien lee debe entender |
| El comportamiento de producción sigue igual cuando los valores predeterminados coinciden con el cableado anterior | Los parámetros con valores predeterminados pueden esconder qué colaboradores usa realmente una clase |
| Las costuras de objeto suelen dejar el diseño mejor que antes | Las costuras de enlace (módulos simulados) acoplan las pruebas a rutas de archivo y al orden de carga |
| Permite que las pruebas controlen el tiempo, la aleatoriedad y los efectos secundarios | Demasiados dobles producen pruebas que verifican los simulados en lugar del código |
| Les da a las refactorizaciones posteriores un lugar para redirigir el comportamiento | Las costuras de subclase y sobrescritura se rompen si el método sobrescrito se renombra o se incorpora en línea |

La tensión central está entre poner las pruebas en su lugar rápido y mantener honesto el diseño. La costura más rápida (un módulo simulado o un método protegido sobrescrito) casi no le pide nada al código de producción, pero deja escondida la estructura real de dependencias. La costura más limpia (un parámetro de constructor explícito, tipado con una interfaz pequeña) requiere un poco más de edición y hace visibles las dependencias. Prefiere las costuras de objeto, usa las costuras de enlace para tener un punto de apoyo, y trata cada costura de enlace como una nota para volver a hacer explícita la dependencia una vez que las pruebas te protejan.

## Notas de implementación

- **Mantén los valores predeterminados idénticos al cableado anterior.** Parameterize Constructor solo es seguro cuando el valor predeterminado es exactamente lo que el código creaba antes. Revisa esta línea con cuidado: es la parte más arriesgada de la edición.
- **Extract and Override es un buen primer movimiento.** Cuando no puedes cambiar el constructor (porque un framework crea el objeto), mueve la llamada a la dependencia a un método `protected` y sobrescríbelo en una subclase de prueba.
- **Introduce interfaces pequeñas.** `ChargeGateway`, arriba, declara solo el único método que necesita la facturación. Una interfaz estrecha hace trivial escribir el doble y sigue el [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/).
- **Cuidado con los efectos secundarios de los imports.** Importar un módulo que abre una conexión al cargarse anula una costura de objeto; quizá necesites también una costura de enlace para ese módulo, como hace el ejemplo con `db.js`.
- **Las costuras también sirven en producción.** Fowler señala que los mismos lugares te permiten insertar sondas para la observabilidad y redirigir el flujo del programa durante el desplazamiento de sistemas heredados.
- **Una vez que existe una costura, los siguientes pasos se facilitan.** El [Método brote](../método-brote/) y el [Método envolvente](../método-envolvente/) añaden comportamiento nuevo junto al código antiguo; la [Prueba de caracterización](../prueba-de-caracterización/) registra lo que hace el código antiguo a través de las costuras que creaste.

## Usos conocidos

- `vi.mock` de Vitest y `jest.mock` de Jest reemplazan módulos en el registro del ejecutor, lo que es una costura de enlace para JavaScript y TypeScript.
- `unittest.mock.patch` de Python sustituye atributos en tiempo de ejecución, una costura construida sobre el [monkey patching](https://en.wikipedia.org/wiki/Monkey_patch).
- Las suites de pruebas de C y C++ suelen usar costuras de enlace enlazando objetos de prueba en lugar de las bibliotecas de producción.
- La nota «Legacy Seam» de Fowler describe las costuras como una técnica estándar en el trabajo de modernización de sistemas heredados.

## Patrones relacionados

- [Doble de prueba](../doble-de-prueba/): el sustituto que una costura te permite insertar.
- [Inyección de dependencias](../inyección-de-dependencias/): el diseño que hace de las costuras de objeto lo predeterminado en lugar de una adaptación a posteriori.
- [Método brote](../método-brote/) y [Método envolvente](../método-envolvente/): formas de añadir comportamiento al código heredado, normalmente justo después de abrir una costura.
- [Prueba de caracterización](../prueba-de-caracterización/): las pruebas que normalmente escribes una vez que una costura permite ejecutar el código en un arnés.
- [Objeto humilde](../objeto-humilde/): saca la lógica de una frontera difícil de probar, así que ahí se necesitan menos costuras.
- [Rama por abstracción](../rama-por-abstracción/): hace crecer una costura hasta una abstracción completa que te permite reemplazar una implementación de forma gradual.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): reemplaza un sistema pieza por pieza, a menudo enrutando las llamadas a través de costuras.

## Referencias y lecturas adicionales

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Capítulo 4, «The Seam Model», y el catálogo de técnicas para romper dependencias. <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Martin Fowler, «Legacy Seam», martinfowler.com, 2024. <https://martinfowler.com/bliki/LegacySeam.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <http://xunitpatterns.com/>
- Martin Fowler, «Mocks Aren't Stubs», martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Documentación de Vitest, «Mocking». <https://vitest.dev/guide/mocking>
- Wikipedia, «Legacy code». <https://en.wikipedia.org/wiki/Legacy_code>
