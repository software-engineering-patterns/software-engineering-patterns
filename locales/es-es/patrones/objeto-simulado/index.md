---
title: Objeto simulado
slug: objeto-simulado
category: testing
kind: pattern
summary: Reemplaza a un colaborador por un objeto al que se le dice de antemano qué llamadas esperar y que hace fallar la prueba cuando el código que se prueba no hace exactamente esas llamadas.
aliases:
  - Mock
  - Doble de prueba basado en expectativas
  - Mock Object
  - Expectation-based test double
tags:
  - unit-testing
  - test-doubles
  - interaction-testing
  - tdd
related:
  - doble-de-prueba
  - espía-de-prueba
  - stub-de-prueba
  - objeto-falso
  - inyección-de-dependencias
  - ordena-no-preguntes
  - prueba-frágil
  - desarrollo-guiado-por-pruebas
---
# Objeto simulado

## Resumen

Un objeto simulado (mock object) es un [Doble de prueba](../doble-de-prueba/) que verifica el comportamiento. Antes de que la prueba ejercite el código, le dices al simulado qué llamadas debería recibir y con qué argumentos; durante la prueba, el simulado comprobueba cada llamada conforme llega; al final, le pides al simulado que verifique que no falte nada de lo esperado. Los simulados prueban las *salidas indirectas* de un objeto, los comandos que envía a sus vecinos, que a menudo son el único resultado observable del código que estás probando.

## También conocido como

Mock, doble de prueba basado en expectativas. En el uso cotidiano, «mock» se ha convertido en sinónimo de cualquier doble de prueba, y muchas bibliotecas llaman mock a todo doble que crean. Esta entrada usa el significado estrecho de Mackinnon, Freeman y Craig y de Meszaros: un doble con expectativas preprogramadas que se verifica a sí mismo.

## Intención

Permitir que una prueba especifique y verifique cómo un objeto habla con sus colaboradores, para que puedas probar objetos cuyo trabajo es coordinar a otros y que tienen poco o ningún estado propio que inspeccionar.

## Problema

Un sistema de almacenes tiene un servicio de preparación de pedidos. Cuando se libera un pedido, el servicio comprobueba los niveles de inventario en los almacenes, elige uno que pueda enviar el pedido completo y le envía un comando de «programar envío» al programador de ese almacén. Si ningún almacén puede enviarlo, el servicio no debe programar nada y, en cambio, debe notificar al cliente que el pedido está en espera de existencias.

Nada de eso deja estado en el servicio de preparación de pedidos. Devuelve `void`. Todo su valor está en qué comandos envía y a quién. Una prueba que solo verifica el valor devuelto no prueba nada. Podrías conectar un programador real e inspeccionar una base de datos de envíos, pero entonces la prueba es lenta, necesita una base de datos y falla por razones que no tienen nada que ver con la lógica de selección. Y los casos que más importan son sobre lo que *no* debe pasar: un artículo en espera nunca debe programarse, y un envío nunca debe programarse dos veces, porque cada envío programado pone a un preparador de pedidos a recorrer por el almacén.

Necesitas un sustituto del programador y del notificador que pueda decir: «Esperaba exactamente esta llamada, y recibí otra cosa».

## Contexto y fuerzas

- **Algunos objetos son pura interacción.** Los coordinadores, los controladores y los servicios que siguen [Ordena, no preguntes](../ordena-no-preguntes/) producen efectos en sus vecinos, no valores.
- **Las llamadas equivocadas son caras.** Los pagos duplicados, los envíos dobles y los correos a la persona equivocada son fallos de interacción, no de cálculo.
- **«No debe llamarse» es un requisito real.** Afirmar la ausencia de una llamada necesita un doble que note las llamadas.
- **Las pruebas de interacción se acoplan al diseño.** Cuantas más llamadas especifica una prueba, más la rompe una refactorización inofensiva de esas llamadas.
- **Fallar temprano ayuda al diagnóstico.** Un simulado que falla en la llamada inesperada muestra el stack trace del código culpable; una aserción al final solo informa de que los totales estaban mal.
- **Quien lee necesita ver la intención.** Un muro de configuración de expectativas puede enterrar de qué trata la prueba.

## Solución

Define al colaborador como una interfaz de la que depende el sistema bajo prueba (SUT), y en la prueba pásale un simulado que la implemente. Usa el simulado en tres pasos que se alinean con las fases de una [Prueba en cuatro fases](../prueba-en-cuatro-fases/):

1. **Fija las expectativas** durante la preparación: las llamadas que el SUT debería hacer, con sus argumentos y, opcionalmente, su orden y número. Cualquier valor de retorno que necesite el SUT también se configura aquí.
2. **Ejercita** el SUT. Cada llamada entrante se comprobueba de inmediato contra las expectativas. Una llamada inesperada falla en ese momento.
3. **Verifica** después del ejercicio: el simulado confirma que ocurrió cada llamada esperada. Las llamadas faltantes fallan aquí.

Los participantes son:

- **Sistema bajo prueba**: el objeto cuyas llamadas salientes se especifican.
- **Interfaz del colaborador**: el papel con el que habla el SUT, como `ShipmentScheduler`.
- **Objeto simulado**: implementa la interfaz, guarda las expectativas, comprobueba las llamadas conforme llegan y verifica al final.
- **Prueba**: fija las expectativas, ejercita el SUT y llama a verify (o deja que la biblioteca lo haga automáticamente).

Lo que separa a un simulado de sus parientes es dónde ocurre la verificación. Un [Espía de prueba](../espía-de-prueba/) registra las llamadas y deja la verificación a aserciones que la prueba escribe después. Un [Stub de prueba](../stub-de-prueba/) solo entrega respuestas y no verifica nada. Un [Objeto falso](../objeto-falso/) es una implementación funcional cuyo estado inspeccionas. Un simulado lleva dentro de sí el comportamiento esperado.

El artículo original sobre los objetos simulados, «Endo-Testing» de Tim Mackinnon, Steve Freeman y Philip Craig, los presentó como una forma de probar desde dentro; más tarde, Freeman, Mackinnon, Nat Pryce y Joe Walnes argumentaron en «Mock Roles, not Objects» que su verdadero valor está en el diseño: escribir primero las expectativas te hace descubrir los papeles que un objeto necesita de sus vecinos antes de que esos vecinos existan.

## Estructura

```mermaid
sequenceDiagram
    participant Test
    participant Mock as Mock scheduler
    participant SUT as Fulfillment service
    Test->>Mock: expect schedule(order-7, warehouse-east)
    Test->>SUT: release(order-7)
    SUT->>Mock: schedule(order-7, warehouse-east)
    Mock-->>Mock: check against expectation (fail now if unexpected)
    Test->>Mock: verify()
    Mock-->>Test: pass, or fail listing missing calls
```

La prueba habla con el simulado dos veces, una antes y otra después del ejercicio. En medio, el simulado tiene el control: es quien decide si cada llamada es aceptable. Por eso los simulados dan buenas ubicaciones de fallo, y también por eso acoplan las pruebas a la conversación exacta entre objetos.

## Ejemplo

El servicio de preparación de pedidos depende de tres papeles: una consulta de niveles de inventario, un programador que acepta comandos y un notificador.

```typescript
// fulfillment.ts
export interface OrderLine { sku: string; quantity: number }
export interface Order { id: string; customerId: string; lines: readonly OrderLine[] }
export interface ShipmentRequest { orderId: string; warehouseId: string; lines: readonly OrderLine[] }

export interface StockLevels {
  onHand(warehouseId: string, sku: string): Promise<number>;
}
export interface ShipmentScheduler {
  schedule(request: ShipmentRequest): Promise<void>;
}
export interface BackorderNotifier {
  notifyBackorder(customerId: string, orderId: string): Promise<void>;
}

export class FulfillmentService {
  constructor(
    private readonly warehousesByPreference: readonly string[],
    private readonly stock: StockLevels,
    private readonly scheduler: ShipmentScheduler,
    private readonly notifier: BackorderNotifier,
  ) {}

  async release(order: Order): Promise<void> {
    for (const warehouseId of this.warehousesByPreference) {
      if (await this.canShipAll(warehouseId, order)) {
        await this.scheduler.schedule({ orderId: order.id, warehouseId, lines: order.lines });
        return;
      }
    }
    await this.notifier.notifyBackorder(order.customerId, order.id);
  }

  private async canShipAll(warehouseId: string, order: Order): Promise<boolean> {
    for (const line of order.lines) {
      if ((await this.stock.onHand(warehouseId, line.sku)) < line.quantity) return false;
    }
    return true;
  }
}
```

Aquí hay un simulado pequeño escrito a mano. Falla rápido ante llamadas inesperadas, comprobueba los argumentos en orden e informa de las llamadas faltantes en `verify`. A un simulado estricto como este a menudo se le llama simulado «estricto» u «ordenado».

```typescript
// expectation-mock.ts
import assert from "node:assert/strict";

export class ExpectationMock<Args extends unknown[]> {
  private readonly expected: Args[] = [];
  private received = 0;

  constructor(private readonly name: string) {}

  expect(...args: Args): this {
    this.expected.push(args);
    return this;
  }

  // Called by the double's methods; throws immediately on a surprise.
  call(...args: Args): void {
    const next = this.expected[this.received];
    if (!next) assert.fail(`Unexpected call: ${this.name}(${JSON.stringify(args)})`);
    assert.deepEqual(args, next, `Wrong arguments in call #${this.received + 1} to ${this.name}`);
    this.received++;
  }

  verify(): void {
    const missing = this.expected.slice(this.received);
    assert.equal(missing.length, 0, `${this.name} never received: ${JSON.stringify(missing)}`);
  }
}
```

Las pruebas usan un simulado para los dos papeles cuyas llamadas son el resultado, y un stub simple para los niveles de inventario, cuyas respuestas son entradas:

```typescript
// fulfillment.test.ts
import { test } from "node:test";
import {
  FulfillmentService, type BackorderNotifier, type Order, type ShipmentRequest,
  type ShipmentScheduler, type StockLevels,
} from "./fulfillment.js";
import { ExpectationMock } from "./expectation-mock.js";

const stockStub = (levels: Record<string, Record<string, number>>): StockLevels => ({
  onHand: async (warehouseId, sku) => levels[warehouseId]?.[sku] ?? 0,
});

function setup(levels: Record<string, Record<string, number>>) {
  const schedule = new ExpectationMock<[ShipmentRequest]>("schedule");
  const notify = new ExpectationMock<[string, string]>("notifyBackorder");
  const scheduler: ShipmentScheduler = { schedule: async (r) => schedule.call(r) };
  const notifier: BackorderNotifier = { notifyBackorder: async (c, o) => notify.call(c, o) };
  const service = new FulfillmentService(["east", "west"], stockStub(levels), scheduler, notifier);
  return { service, schedule, notify };
}

const order: Order = {
  id: "ord-7",
  customerId: "cus-3",
  lines: [{ sku: "KETTLE-01", quantity: 2 }, { sku: "TEAPOT-02", quantity: 1 }],
};

test("schedules from the first warehouse that can ship the whole order", async () => {
  const { service, schedule, notify } = setup({
    east: { "KETTLE-01": 5, "TEAPOT-02": 0 },
    west: { "KETTLE-01": 2, "TEAPOT-02": 4 },
  });
  schedule.expect({ orderId: "ord-7", warehouseId: "west", lines: order.lines });

  await service.release(order);

  schedule.verify();
  notify.verify(); // no expectations, so any call would already have failed
});

test("a backordered order is never scheduled and the customer is told", async () => {
  const { service, schedule, notify } = setup({ east: { "KETTLE-01": 1 }, west: {} });
  notify.expect("cus-3", "ord-7");

  await service.release(order);

  notify.verify();
  schedule.verify();
});
```

La segunda prueba muestra en qué son mejores los simulados. El requisito «nunca programar un pedido en espera» lo hace cumplir un simulado del programador sin expectativas: si `release` llega a llamar a `schedule`, el simulado lanza una excepción dentro de `release`, con un stack trace que apunta a la llamada.

Para comparar, esta es la primera prueba escrita con un espía, usando la función auxiliar `mock.fn` del ejecutor de pruebas de Node. A pesar de su nombre, registra las llamadas y te deja la verificación para después:

```typescript
import { mock, test } from "node:test";
import assert from "node:assert/strict";

test("spy version: schedules from the west warehouse", async () => {
  const schedule = mock.fn(async (_request: ShipmentRequest) => {});
  const notifyBackorder = mock.fn(async (_customerId: string, _orderId: string) => {});
  const service = new FulfillmentService(
    ["east", "west"],
    stockStub({ east: { "KETTLE-01": 5 }, west: { "KETTLE-01": 2, "TEAPOT-02": 4 } }),
    { schedule },
    { notifyBackorder },
  );

  await service.release(order);

  assert.deepEqual(schedule.mock.calls.map((c) => c.arguments), [
    [{ orderId: "ord-7", warehouseId: "west", lines: order.lines }],
  ]);
  assert.equal(notifyBackorder.mock.callCount(), 0);
});
```

Ambas son legítimas. La versión con espía se lee en el orden conocido de preparar-actuar-afirmar; la versión con simulado plantea de entrada la conversación esperada y falla en el punto exacto de una llamada equivocada.

## Cuándo usarlo

- El comportamiento que se prueba es un comando enviado a un colaborador: cobrar una tarjeta, programar un envío, publicar un evento, enviar un correo.
- Un requisito dice que algo *no* debe pasar, y una llamada de más sería costosa.
- Estás diseñando de fuera hacia dentro con el [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/) y quieres descubrir las interfaces que un objeto necesita de vecinos que todavía no existen.
- Los efectos del colaborador no se pueden observar de forma barata de ninguna otra manera, y un falso costaría más trabajo del que vale.
- El orden o el número exacto de llamadas es parte del contrato, como con un pago que debe autorizarse antes de capturarse.

## Cuándo no usarlo

- Para las consultas. Si un colaborador solo devuelve datos, usa un [Stub de prueba](../stub-de-prueba/) y afirma sobre el resultado del SUT; esperar que se llame una consulta acopla la prueba a un detalle de implementación.
- Cuando un [Objeto falso](../objeto-falso/) da una prueba basada en estado más clara, por ejemplo un repositorio en memoria que puedes consultar después de la acción.
- Para tipos que no son tuyos, como un cliente HTTP o un driver de base de datos. Simular sus métodos codifica tu suposición sobre cómo se comportan; envuélvelos en tu propia interfaz y simula esa, o pruébalos de verdad.
- Para objetos de valor y funciones puras. Usa lo real.
- Cuando una prueba necesita muchas expectativas en muchos simulados. Eso es un mal olor de diseño en el SUT (demasiados colaboradores) o una prueba que especifica la implementación, y va a convertirse en una [Prueba frágil](../prueba-frágil/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Prueba objetos que no tienen estado observable propio | Acopla las pruebas a la conversación entre objetos, así que la refactorización las rompe |
| Las llamadas inesperadas fallan de inmediato en la línea culpable | Configurar las expectativas antes de la acción puede hacer las pruebas más difíciles de leer |
| Expresa directamente «no debe llamarse» | Es fácil especificar de más argumentos, orden y números que no importan |
| Impulsa el descubrimiento de interfaces de papeles estrechas durante el diseño de fuera hacia dentro | Los simulados pueden codificar suposiciones equivocadas sobre los colaboradores, así que las pruebas pasan mientras la integración falla |
| No necesita infraestructura, así que las pruebas son rápidas y deterministas | Simular mucho suele ser señal de un diseño con demasiados colaboradores |

La tensión central está entre la precisión y la resistencia. Un simulado que especifica cada argumento y el orden de cada llamada detecta cada cambio de comportamiento, incluidos los cambios que querías hacer. «Mocks Aren't Stubs» de Fowler lo plantea como la diferencia entre las pruebas clásicas (basadas en estado) y las mockistas (basadas en interacción). Una postura práctica que le sirve a la mayoría de los equipos: simula solo los comandos salientes que son el punto de la prueba, en las fronteras de tu propio código, y usa stubs, falsos y objetos reales para todo lo demás.

## Notas de implementación

- **Simula papeles, no objetos.** Simula interfaces que describen un papel que necesita el SUT (`ShipmentScheduler`), no clases concretas con muchos métodos sin relación.
- **Simula solo los tipos que son tuyos.** Pon un adaptador alrededor de las APIs de terceros y simula el adaptador; prueba el adaptador mismo contra la API real.
- **Especifica lo menos posible.** Haz coincidir solo los argumentos que importan (muchas bibliotecas ofrecen matchers como «cualquier cadena» u «objeto que contiene»). No afirmes el orden a menos que el orden sea el requisito.
- **No verifiques las consultas con stub.** Si un método devuelve datos, configura su respuesta y detente ahí; afirmar que se llamó es redundante con afirmar el resultado.
- **Acuérdate de verificar.** Los simulados escritos a mano necesitan una llamada explícita a `verify()`; muchas bibliotecas verifican automáticamente al final de cada prueba, u ofrecen un hook para hacerlo. Un verify olvidado ignora en silencio las llamadas faltantes.
- **Usa los modos permisivo y estricto a propósito.** Un simulado estricto falla ante cualquier llamada inesperada; uno permisivo las ignora. El estricto es lo correcto cuando las llamadas de más son peligrosas; el permisivo es más amable con la refactorización.
- **Respalda los simulados con pruebas de contrato.** Como un simulado codifica una suposición sobre su colaborador, verifica esa suposición por separado, con pruebas de integración o [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/).

## Usos conocidos

- El enfoque de los objetos simulados se introdujo en el artículo «Endo-Testing: Unit Testing with Mock Objects» de Tim Mackinnon, Steve Freeman y Philip Craig en la conferencia XP2000.
- jMock, creado por miembros de ese grupo, y EasyMock fueron de las primeras bibliotecas de simulación en Java construidas alrededor de expectativas y verificación.
- Mockito popularizó en Java un estilo de «verificar después»; Moq y NSubstitute hacen lo mismo en .NET.
- `unittest.mock` de Python, `fn` de Jest y de Vitest, y `mock` y `spy` de Sinon.JS ofrecen simulados y espías en sus ecosistemas.
- *Growing Object-Oriented Software, Guided by Tests* de Steve Freeman y Nat Pryce es un ejemplo trabajado del tamaño de un libro de diseño de fuera hacia dentro guiado por simulados.

## Patrones relacionados

- [Doble de prueba](../doble-de-prueba/): la categoría paraguas; un simulado es el tipo que verifica sus propias llamadas.
- [Espía de prueba](../espía-de-prueba/): registra las llamadas para aserciones posteriores; la alternativa más común a un simulado para verificar salidas.
- [Stub de prueba](../stub-de-prueba/): entrega entradas en lugar de verificar salidas; a menudo se usa junto a un simulado en la misma prueba.
- [Objeto falso](../objeto-falso/): una implementación funcional y ligera, preferible cuando son posibles las verificaciones basadas en estado.
- [Inyección de dependencias](../inyección-de-dependencias/): cómo llega el simulado al SUT.
- [Ordena, no preguntes](../ordena-no-preguntes/): el estilo de diseño que produce objetos cuyo comportamiento se prueba mejor con simulados.
- [Prueba frágil](../prueba-frágil/): el antipatrón que causan los simulados sobreespecificados.
- [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/): la práctica en la que se inventaron los simulados y se desarrolló el estilo mockista.

## Referencias y lecturas adicionales

- Tim Mackinnon, Steve Freeman y Philip Craig, «Endo-Testing: Unit Testing with Mock Objects», conferencia XP2000, 2000.
- Steve Freeman, Tim Mackinnon, Nat Pryce y Joe Walnes, «Mock Roles, not Objects», OOPSLA 2004 companion. <https://www.jmock.org/oopsla2004.pdf>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Ver «Mock Object». <http://xunitpatterns.com/Mock%20Object.html>
- Martin Fowler, «Mocks Aren't Stubs», martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. Discute cuándo ayudan los simulados y cuándo hacen frágiles las pruebas. <https://www.manning.com/books/unit-testing>
- Documentación de Node.js, «Test runner: Mocking». <https://nodejs.org/api/test.html>
- Wikipedia, «Mock object». <https://en.wikipedia.org/wiki/Mock_object>
