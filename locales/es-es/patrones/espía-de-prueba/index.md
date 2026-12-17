---
title: Espía de prueba
slug: espía-de-prueba
category: testing
kind: pattern
summary: Sustituye a una dependencia, registra cada llamada que le hace el código que se prueba y deja que la prueba inspeccione esas llamadas después.
aliases:
  - Espía
  - Doble que graba
  - Test Spy
  - Spy
  - Recording double
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - behavior-verification
related:
  - doble-de-prueba
  - objeto-simulado
  - stub-de-prueba
  - objeto-falso
  - objeto-ficticio
  - preparar-actuar-afirmar
  - aserción-personalizada
  - observador
---
# Espía de prueba

## Resumen

Un espía de prueba reemplaza a una dependencia del código que se prueba y registra en silencio cómo se le llamó: qué métodos, con qué argumentos, cuántas veces, en qué orden. Después de que se ejecuta el código, la prueba lee ese registro y afirma sobre él con aserciones ordinarias. Los espías son la forma más directa de verificar efectos secundarios que no dejan rastro en un valor de retorno, como un correo enviado, un evento publicado o una métrica emitida.

## También conocido como

Espía (spy), doble que graba (recording double). Gerard Meszaros lo nombró en *xUnit Test Patterns* como uno de los cinco tipos de [doble de prueba](https://en.wikipedia.org/wiki/Test_double). Las bibliotecas de simulación difuminan el vocabulario: `jest.fn()` de Jest y `vi.fn()` de Vitest crean espías, Sinon los llama espías explícitamente, y el estilo `verify` de Mockito es de espía aunque los objetos se llamen mocks.

## Intención

Capturar las salidas indirectas del sistema bajo prueba (SUT), es decir, las llamadas que hace a otros componentes, para que la prueba pueda verificarlas a posteriori, en la fase de aserción, con las mismas herramientas que usa para todo lo demás.

## Problema

Un servicio de reembolsos hace tres cosas cuando se aprueba un reembolso: le pide a la pasarela de pago que devuelva el dinero, se lo avisa al cliente por correo y escribe un registro de auditoría. El método solo devuelve el ID del reembolso.

La primera prueba verifica el valor de retorno y pasa. Un mes después, una refactorización mueve la llamada del correo dentro de una rama que solo se ejecuta para reembolsos parciales, y los reembolsos totales dejan de notificar a los clientes. Todas las pruebas siguen en verde, porque ninguna prueba puede ver el correo. El requisito «notificar al cliente» nunca se probó en absoluto: Meszaros llama a esto un requisito no probado.

Podrías afirmar sobre una bandeja de correo real, pero eso es lento y frágil. Podrías usar un [Objeto simulado](../objeto-simulado/) configurado con expectativas antes del paso de actuar, pero entonces la prueba se lee al revés: las aserciones van primero, y cuando el simulado falla, falla en lo profundo del SUT con un mensaje sobre una «llamada inesperada» en lugar de una diferencia clara. Y algunos detalles no se pueden saber de antemano. El correo contiene el ID del reembolso, que genera el SUT, así que una expectativa fijada de entrada no puede listar los argumentos exactos.

## Contexto y fuerzas

- **Los efectos secundarios importan.** Muchos requisitos tratan sobre lo que una unidad causa en otro sitio, no sobre lo que devuelve.
- **Las pruebas se leen mejor como preparar, actuar, afirmar.** La verificación va después de la acción, junto a las demás aserciones.
- **Algunos argumentos son impredecibles.** Los IDs generados, las marcas de tiempo y los totales calculados son más fáciles de verificar a posteriori, extrayéndolos y comparándolos con las demás salidas del SUT.
- **Verificar de más hace frágiles las pruebas.** Cada llamada registrada sobre la que afirmas es una afirmación sobre la implementación. Afirma sobre demasiadas y la refactorización rompe las pruebas.
- **Los fallos deberían ser legibles.** Un fallo de prueba que muestra «se esperaba un correo a `ana@example.com`, hubo cero» vale mucho más que un stack trace desde dentro del SUT.
- **El SUT puede tragarse las excepciones.** Si el SUT captura los errores de sus dependencias, un simulado que lanza una excepción ante una llamada inesperada puede no sacar nunca a la luz el fallo.

## Solución

Construye un doble que implemente la interfaz de la dependencia, registre cada llamada en una lista que la prueba pueda leer, y devuelva algo inofensivo (o, combinado con un [Stub de prueba](../stub-de-prueba/), algo configurado). Instálalo en el SUT, ejecuta la acción, y después consulta lo grabado y afirma sobre ello.

Los participantes son:

- **Sistema bajo prueba**: el código cuyas llamadas salientes quieres verificar.
- **Componente del que se depende (DOC)**: la interfaz a la que llama el SUT, por ejemplo `CustomerNotifier`.
- **Espía de prueba**: una implementación del DOC que registra las llamadas. Meszaros llama interfaz de recuperación a los accesores que exponen lo grabado.
- **Método de prueba**: prepara el espía, ejercita el SUT y afirma sobre las llamadas registradas.

La diferencia con un objeto simulado está en cuándo y dónde ocurre la verificación. A un simulado se le dice de antemano qué esperar y verifica durante o al final de la ejecución, a menudo lanzando una excepción desde dentro del SUT. Un espía no espera nada; es un punto de observación pasivo, y la prueba hace todo el juicio después.

## Estructura

```mermaid
sequenceDiagram
    participant T as Test
    participant S as RefundService (SUT)
    participant N as NotifierSpy
    T->>N: create spy
    T->>S: construct with spy
    T->>S: approveRefund(request)
    S->>N: refundIssued(email, refundId, amount)
    N-->>N: record call
    S-->>T: refundId
    T->>N: read recorded calls
    T->>T: assert on calls and return value
```

La prueba es dueña del espía y se lo entrega al SUT. Durante el paso de actuar, el SUT llama al espía como si fuera el notificador real, y el espía escribe cada llamada en su registro. En el paso de afirmar, la prueba lee el registro y lo compara con lo que espera, a menudo cruzando valores que devolvió el SUT (aquí, el ID del reembolso).

## Ejemplo

El SUT y sus dependencias:

```typescript
export interface PaymentGateway {
  refund(paymentId: string, amountCents: number): Promise<{ refundId: string }>;
}

export interface CustomerNotifier {
  refundIssued(email: string, details: { refundId: string; amountCents: number; currency: string }): Promise<void>;
}

export interface AuditLog {
  record(event: { type: string; actor: string; subjectId: string; at: Date }): void;
}

export interface RefundRequest {
  paymentId: string;
  customerEmail: string;
  amountCents: number;
  currency: string;
  approvedBy: string;
}

export class RefundService {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly notifier: CustomerNotifier,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async approveRefund(request: RefundRequest): Promise<string> {
    const { refundId } = await this.gateway.refund(request.paymentId, request.amountCents);
    await this.notifier.refundIssued(request.customerEmail, {
      refundId,
      amountCents: request.amountCents,
      currency: request.currency,
    });
    this.audit.record({ type: "refund.approved", actor: request.approvedBy, subjectId: refundId, at: this.now() });
    return refundId;
  }
}
```

Un espía escrito a mano es una clase pequeña. A menudo es la opción más clara porque su interfaz de recuperación puede hablar el lenguaje del dominio.

```typescript
export class NotifierSpy implements CustomerNotifier {
  readonly refundNotices: Array<{ email: string; refundId: string; amountCents: number; currency: string }> = [];

  async refundIssued(email: string, details: { refundId: string; amountCents: number; currency: string }): Promise<void> {
    this.refundNotices.push({ email, ...details });
  }
}
```

Para funciones aisladas, una función espía genérica y tipada evita el código repetitivo. Esto es más o menos lo que hacen `jest.fn()` y `vi.fn()`, sin sus muchos extras.

```typescript
export interface SpyFn<A extends unknown[], R> {
  (...args: A): R;
  readonly calls: ReadonlyArray<A>;
}

export function createSpy<A extends unknown[], R>(impl: (...args: A) => R): SpyFn<A, R> {
  const calls: A[] = [];
  const spy = (...args: A): R => {
    calls.push(args);
    return impl(...args);
  };
  return Object.assign(spy, { calls });
}
```

Las pruebas. La pasarela es un stub (entrega una entrada indirecta, el ID del reembolso); el notificador y el log de auditoría son espías (capturan salidas indirectas).

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const request: RefundRequest = {
  paymentId: "pay_9001",
  customerEmail: "ana@example.com",
  amountCents: 4_500,
  currency: "EUR",
  approvedBy: "agent_17",
};

function setUp() {
  const gateway: PaymentGateway = { refund: async () => ({ refundId: `re_${Math.random().toString(36).slice(2)}` }) };
  const notifier = new NotifierSpy();
  const record = createSpy((_event: Parameters<AuditLog["record"]>[0]) => {});
  const service = new RefundService(gateway, notifier, { record }, () => new Date("2026-05-01T09:30:00Z"));
  return { service, notifier, record };
}

test("approving a refund tells the customer exactly once, with the refund ID", async () => {
  const { service, notifier } = setUp();

  const refundId = await service.approveRefund(request);

  assert.deepEqual(notifier.refundNotices, [
    { email: "ana@example.com", refundId, amountCents: 4_500, currency: "EUR" },
  ]);
});

test("approving a refund writes an audit record naming the approver", async () => {
  const { service, record } = setUp();

  const refundId = await service.approveRefund(request);

  assert.equal(record.calls.length, 1);
  const [event] = record.calls[0];
  assert.equal(event.type, "refund.approved");
  assert.equal(event.actor, "agent_17");
  assert.equal(event.subjectId, refundId);
});
```

Fíjate en cómo la primera prueba trata el ID de reembolso impredecible: toma el valor que devolvió el SUT y lo usa en el aviso esperado. Un simulado configurado antes del paso de actuar no podría hacer eso sin matchers de argumentos.

## Cuándo usarlo

- Un requisito trata sobre un efecto secundario: un mensaje enviado, un evento publicado, un log o una métrica escritos, una caché invalidada.
- Quieres que las aserciones aparezcan después del paso de actuar, en el orden que espera quien lee.
- Los argumentos contienen valores que solo conoces después de que se ejecuta el SUT, como IDs generados o marcas de tiempo.
- El SUT captura las excepciones de sus dependencias, así que un simulado que lanza excepciones ante llamadas inesperadas quedaría silenciado.
- La llamada ocurre en otro hilo, en un callback o dentro de un framework, donde fallar rápido desde dentro del doble no llegaría al ejecutor de pruebas.
- Necesitas verificar «no se llamó» con la misma claridad que «se llamó»: un registro vacío es fácil de afirmar.

## Cuándo no usarlo

- El resultado es visible en el valor de retorno o el estado del SUT. Afirma sobre eso; acopla mucho menos la prueba a la implementación.
- La dependencia es una consulta que le da datos al SUT. Usa un [Stub de prueba](../stub-de-prueba/); afirmar que ocurrió una lectura casi siempre es sobreespecificar.
- El SUT sostiene una conversación con estado con la dependencia. Un [Objeto falso](../objeto-falso/) te permite afirmar sobre el estado resultante en lugar de sobre las llamadas.
- El protocolo mismo es el requisito y el orden de muchas llamadas importa de forma estricta. Un [Objeto simulado](../objeto-simulado/) con expectativas ordenadas, o una prueba de protocolo dedicada, puede decirlo de forma más directa.
- La dependencia no se usa en el camino que se prueba. Pasa un [Objeto ficticio](../objeto-ficticio/).
- Tienes la tentación de espiar métodos privados del SUT mismo. Eso prueba la implementación, no el comportamiento; reestructura en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Hace comprobables los efectos secundarios invisibles | Cada llamada afirmada acopla la prueba a cómo está construido el SUT |
| Mantiene la verificación en la fase de afirmar, así que las pruebas se leen de arriba abajo | Es fácil verificar de más: afirmar sobre cada llamada hace frágiles las pruebas |
| Trata los argumentos impredecibles verificándolos a posteriori | Los fallos salen tarde, después de que se ejecutó el SUT, en lugar de en la llamada defectuosa |
| Funciona cuando el SUT se traga las excepciones o ejecuta código de forma asíncrona | Los espías genéricos registran llamadas con tipos laxos a menos que inviertas en tiparlos |
| Los espías escritos a mano dan una interfaz de recuperación legible y propia del dominio | Espiar objetos reales parciales mezcla de forma confusa el comportamiento real y el grabado |

La tensión central es visibilidad frente a acoplamiento. Un espía te deja ver todo lo que el SUT les dice a sus vecinos, y la tentación es verificarlo todo. Verifica solo las llamadas salientes que son parte del contrato de la unidad con el mundo exterior, las que una persona dueña del producto reconocería como requisitos («se notifica al cliente»), y deja sin afirmar las llamadas incidentales. La guía de Freeman y Pryce en *Growing Object-Oriented Software, Guided by Tests*, «permite las consultas; espera los comandos», se aplica igual de bien a los espías: deja que las lecturas ocurran libremente y verifica solo las llamadas que cambian el mundo.

## Notas de implementación

- **Prefiere una recuperación con forma de dominio.** `notifier.refundNotices` se lee mejor que `notifier.calls[0][1].details`. Envuelve los espías genéricos en una [Aserción personalizada](../aserción-personalizada/) cuando se repiten las mismas verificaciones.
- **Afirma sobre la lista completa de llamadas cuando es pequeña.** `deepEqual` contra un array de un elemento detecta tanto «se llamó dos veces» como «argumentos equivocados».
- **Combina con stubs a propósito.** Un espía también puede devolver valores configurados, lo que lo convierte en un stub que graba. Está bien, pero mantén claros los dos papeles en la redacción de la prueba.
- **Self Shunt.** Meszaros y otros describen una variación en la que la propia clase de prueba implementa la interfaz de la dependencia y le pasa `this` al SUT. En TypeScript, un objeto literal dentro de la prueba suele cumplir el mismo propósito de forma más limpia.
- **Espiar objetos reales.** `jest.spyOn` y `vi.spyOn` envuelven un método real y registran las llamadas sin dejar de llamar al original. Úsalo con moderación; restaura el original después (`mockRestore`) o el espía se filtra a pruebas posteriores.
- **Reinicia entre pruebas.** Un espía creado a nivel de módulo acumula llamadas entre pruebas. Crea los espías dentro de cada prueba o reinícialos en un hook `beforeEach`, en línea con un [Fixture nuevo](../fixture-nuevo/).

## Usos conocidos

- `jest.fn()` y `jest.spyOn()` de Jest registran las llamadas en `mock.calls` y `mock.results` para aserciones posteriores.
- `vi.fn()` y `vi.spyOn()` de Vitest ofrecen el mismo modelo.
- Sinon.JS ofrece espías independientes para JavaScript, con métodos de inspección de llamadas como `calledWith`.
- Mockito para Java admite la verificación al estilo espía con `verify` después del paso de actuar, y `ArgumentCaptor` para extraer argumentos.
- `unittest.mock.Mock` de Python registra `call_args_list` para aserciones a posteriori.

## Patrones relacionados

- [Doble de prueba](../doble-de-prueba/): el término paraguas; un espía es el doble que registra las llamadas salientes.
- [Objeto simulado](../objeto-simulado/): también verifica las llamadas salientes, pero contra expectativas fijadas antes del paso de actuar.
- [Stub de prueba](../stub-de-prueba/): controla las entradas indirectas; los espías observan las salidas indirectas, y un solo doble a menudo hace ambas cosas.
- [Objeto falso](../objeto-falso/): una implementación funcional; las pruebas afirman sobre su estado en lugar de sobre llamadas registradas.
- [Objeto ficticio](../objeto-ficticio/): nunca se llama; si un ficticio empieza a recibir llamadas, probablemente necesitas un espía o un stub.
- [Preparar-actuar-afirmar](../preparar-actuar-afirmar/): la forma de prueba que los espías admiten de manera natural.
- [Aserción personalizada](../aserción-personalizada/): empaqueta verificaciones repetidas sobre lo grabado por un espía.
- [Observador](../observador/): un espía a menudo es simplemente un observador de prueba suscrito a los eventos del SUT.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, «Test Spy», xunitpatterns.com. <http://xunitpatterns.com/Test%20Spy.html>
- Martin Fowler, «Mocks Aren't Stubs», martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, «TestDouble», martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 13, «Test Doubles». <https://abseil.io/resources/swe-book/html/ch13.html>
- Documentación de Jest, «Mock Functions». <https://jestjs.io/docs/mock-function-api>
- Documentación de Vitest, «Vi». <https://vitest.dev/api/vi.html>
- Wikipedia, «Test double». <https://en.wikipedia.org/wiki/Test_double>
