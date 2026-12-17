---
title: Doble de prueba
slug: doble-de-prueba
category: testing
kind: pattern
summary: Reemplaza a un colaborador real del código que se prueba por un objeto sustituto construido para la prueba, para que puedas controlar sus entradas, observar sus salidas y mantener la prueba rápida y determinista.
aliases:
  - Sustituto de prueba
  - Impostor
  - Test Double
  - Test stand-in
  - Imposter
tags:
  - unit-testing
  - isolation
  - xunit
  - dependency-injection
related:
  - objeto-ficticio
  - stub-de-prueba
  - espía-de-prueba
  - objeto-simulado
  - objeto-falso
  - inyección-de-dependencias
  - costura
  - virtualización-de-servicios
---
# Doble de prueba

## Resumen

Un doble de prueba es cualquier objeto que sustituye a una dependencia real durante una prueba, como un doble de acción sustituye a un actor. Gerard Meszaros acuñó el término como paraguas de cinco tipos más específicos: [Objeto ficticio](../objeto-ficticio/), [Stub de prueba](../stub-de-prueba/), [Espía de prueba](../espía-de-prueba/), [Objeto simulado](../objeto-simulado/) y [Objeto falso](../objeto-falso/). Saber cuál necesitas, y decirlo, hace más claras las pruebas y frena el hábito común de llamar «mock» a todo.

## También conocido como

Sustituto de prueba (test stand-in), impostor. En el habla informal, muchas personas que desarrollan dicen «mock» para cualquier tipo de doble, y muchas bibliotecas llaman `mock` a sus funciones para crear dobles sin importar lo que haga el doble. Ese uso impreciso es la confusión que el vocabulario de este patrón se creó para corregir.

## Intención

Aislar al sistema bajo prueba (SUT) de los colaboradores que son lentos, no deterministas, no están disponibles, son difíciles de poner en un estado dado o tienen efectos secundarios que no puedes inspeccionar, sustituyéndolos durante la prueba por objetos que controlas por completo.

## Problema

El servicio de restablecimiento de contraseñas de una tienda busca a una persona usuaria por correo, crea un token de un solo uso, lo guarda, envía por correo un enlace de restablecimiento y escribe una entrada de auditoría. En producción, la búsqueda del usuario consulta una base de datos, el correo pasa por un proveedor externo, el log de auditoría se transmite a un sistema de seguridad, y la expiración del token depende de la hora actual.

Intenta hacer pruebas unitarias de eso con los colaboradores reales. Cada prueba necesita una base de datos con datos precargados. Cada ejecución envía correo real, lo que cuesta dinero y molesta a quien sea dueño de la bandeja de prueba. La aserción sobre la expiración es intermitente porque el reloj avanza entre la llamada y la verificación. No puedes probar «el proveedor de correo está caído» sin tumbar el proveedor. Y cuando quieres saber si se envió un correo, no hay a quién preguntarle: el enviador real devuelve `void` y el mensaje ya se fue.

Lo que necesitas es una forma de poner sustitutos donde están esos colaboradores: unos que respondan lo que tú elijas, recuerden lo que se les preguntó y se ejecuten en microsegundos.

## Contexto y fuerzas

- **Las dependencias reales son lentas o no están disponibles.** Las bases de datos, las redes y las APIs de terceros hacen que las pruebas sean lentas, intermitentes y dependientes de los entornos.
- **Algunos resultados son invisibles.** Un método que envía un correo o publica un evento no deja nada en el SUT sobre lo cual afirmar; el efecto ocurre en un colaborador.
- **Algunas entradas son difíciles de producir.** Las respuestas de error, los timeouts y los datos de casos límite son difíciles de sacarle a un sistema real cuando los necesitas.
- **Los dobles pueden mentir.** Un sustituto que se comporta distinto de lo real produce pruebas que pasan mientras producción falla.
- **El acoplamiento a la implementación duele.** Los dobles que verifican cada llamada interna hacen que las pruebas fallen con refactorizaciones inofensivas; ver [Prueba frágil](../prueba-frágil/).
- **El SUT debe aceptar un sustituto.** Solo puedes intercambiar un colaborador si el código te da un lugar para hacerlo.

## Solución

Dale al SUT sus colaboradores desde fuera, mediante un parámetro del constructor, un argumento de función u otra [Costura](../costura/), y en las pruebas pásale objetos que implementan la misma interfaz pero están construidos para la prueba. La [Inyección de dependencias](../inyección-de-dependencias/) es la forma habitual de crear esa costura.

Después elige el tipo de doble según lo que la prueba necesita del colaborador:

- **Objeto ficticio**: se pasa solo para satisfacer una lista de parámetros; nunca se usa realmente. Si se usa, la prueba debería fallar.
- **Stub de prueba**: entrega respuestas predefinidas a las llamadas del SUT, para controlar sus *entradas indirectas* (los valores que recibe de los colaboradores).
- **Espía de prueba**: registra las llamadas que recibe, para que la prueba pueda inspeccionar después las *salidas indirectas* del SUT (las llamadas que hace a los colaboradores).
- **Objeto simulado**: se configura de antemano con las llamadas que debería recibir, y las verifica por sí mismo, haciendo fallar la prueba ante una llamada inesperada o faltante.
- **Objeto falso**: una implementación funcional y simplificada, como un repositorio en memoria, que se comporta como lo real sin su coste.

Una guía aproximada: los stubs y los falsos alimentan al SUT; los espías y los simulados lo observan. Un solo doble escrito a mano puede cumplir varios papeles, y muchos «mocks» de bibliotecas son en realidad espías que también pueden hacer de stub. Lo que importa es que la intención de la prueba sea clara.

## Estructura

```mermaid
classDiagram
    class PasswordResetService {
        +requestReset(email) Promise~void~
    }
    class Mailer {
        <<interface>>
        +send(message) Promise~void~
    }
    class SmtpMailer {
        +send(message) Promise~void~
    }
    class SpyMailer {
        +sent: EmailMessage[]
        +send(message) Promise~void~
    }
    PasswordResetService --> Mailer : depends on
    Mailer <|.. SmtpMailer : production
    Mailer <|.. SpyMailer : test double
```

El SUT depende de una interfaz, no de un colaborador concreto. El cableado de producción pasa la implementación real; las pruebas pasan un doble. Como el doble satisface el mismo tipo, el SUT no puede distinguirlos, y ese es todo el punto. El diagrama muestra una dependencia; en la práctica, cada dependencia del SUT recibe el tipo de doble que necesite la prueba.

## Ejemplo

El servicio de restablecimiento de contraseñas depende de cinco colaboradores, todos pasados por el constructor:

```typescript
// password-reset.ts
export interface User { id: string; email: string }
export interface ResetToken { value: string; userId: string; expiresAt: Date }
export interface EmailMessage { to: string; subject: string; body: string }

export interface UserDirectory { findByEmail(email: string): Promise<User | undefined> }
export interface TokenStore {
  save(token: ResetToken): Promise<void>;
  find(value: string): Promise<ResetToken | undefined>;
}
export interface Mailer { send(message: EmailMessage): Promise<void> }
export interface AuditLog { record(event: string, details: Record<string, string>): void }
export interface Clock { now(): Date }

export class PasswordResetService {
  constructor(
    private readonly users: UserDirectory,
    private readonly tokens: TokenStore,
    private readonly mailer: Mailer,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
    private readonly newTokenValue: () => string = () => crypto.randomUUID(),
  ) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user) return; // never reveal whether an account exists

    const token: ResetToken = {
      value: this.newTokenValue(),
      userId: user.id,
      expiresAt: new Date(this.clock.now().getTime() + 30 * 60_000),
    };
    await this.tokens.save(token);
    await this.mailer.send({
      to: user.email,
      subject: "Reset your password",
      body: `Use this link within 30 minutes: https://shop.example.com/reset?token=${token.value}`,
    });
    this.audit.record("password-reset-requested", { userId: user.id });
  }
}
```

Aquí hay un doble de cada tipo, escritos a mano para que se noten las diferencias:

```typescript
// doubles.ts
import assert from "node:assert/strict";
import type { AuditLog, Clock, EmailMessage, Mailer, ResetToken, TokenStore, User, UserDirectory } from "./password-reset.js";

// Dummy: fails loudly if the SUT touches it at all.
export function dummy<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      throw new Error(`Dummy ${name} was used (accessed "${String(property)}")`);
    },
  });
}

// Stubs: canned answers that control the SUT's indirect inputs.
export const stubDirectory = (...users: User[]): UserDirectory => ({
  findByEmail: async (email) => users.find((u) => u.email === email),
});
export const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

// Spy: records what the SUT sent, for assertions afterward.
export class SpyMailer implements Mailer {
  readonly sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
}

// Mock: knows what it expects and verifies itself.
type AuditCall = { event: string; details: Record<string, string> };

export class MockAuditLog implements AuditLog {
  private readonly expected: AuditCall[] = [];
  private readonly actual: AuditCall[] = [];
  expect(event: string, details: Record<string, string>): this {
    this.expected.push({ event, details });
    return this;
  }
  record(event: string, details: Record<string, string>): void {
    this.actual.push({ event, details });
  }
  verify(): void {
    assert.deepEqual(this.actual, this.expected, "audit log calls did not match expectations");
  }
}

// Fake: a real, working implementation that is simply in memory.
export class InMemoryTokenStore implements TokenStore {
  private readonly tokens = new Map<string, ResetToken>();
  async save(token: ResetToken): Promise<void> {
    this.tokens.set(token.value, token);
  }
  async find(value: string): Promise<ResetToken | undefined> {
    return this.tokens.get(value);
  }
}
```

Y las pruebas que los usan. Cada prueba nombra con su tipo el papel que cumple cada doble:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { PasswordResetService, type User } from "./password-reset.js";
import { dummy, fixedClock, InMemoryTokenStore, MockAuditLog, SpyMailer, stubDirectory } from "./doubles.js";

const alice: User = { id: "usr_1", email: "alice@example.com" };

test("a reset request stores a token that expires in 30 minutes", async () => {
  const tokens = new InMemoryTokenStore();
  const service = new PasswordResetService(
    stubDirectory(alice), tokens, new SpyMailer(), { record: () => {} },
    fixedClock("2026-05-04T12:00:00Z"), () => "tok_abc",
  );

  await service.requestReset("Alice@Example.com ");

  const stored = await tokens.find("tok_abc");
  assert.equal(stored?.userId, "usr_1");
  assert.deepEqual(stored?.expiresAt, new Date("2026-05-04T12:30:00Z"));
});

test("a reset request emails the link to the user", async () => {
  const mailer = new SpyMailer();
  const service = new PasswordResetService(
    stubDirectory(alice), new InMemoryTokenStore(), mailer, { record: () => {} },
    fixedClock("2026-05-04T12:00:00Z"), () => "tok_abc",
  );

  await service.requestReset("alice@example.com");

  assert.equal(mailer.sent.length, 1);
  assert.equal(mailer.sent[0]?.to, "alice@example.com");
  assert.match(mailer.sent[0]?.body ?? "", /token=tok_abc/);
});

test("a reset request is audited", async () => {
  const audit = new MockAuditLog().expect("password-reset-requested", { userId: "usr_1" });
  const service = new PasswordResetService(
    stubDirectory(alice), new InMemoryTokenStore(), new SpyMailer(), audit, fixedClock("2026-05-04T12:00:00Z"),
  );

  await service.requestReset("alice@example.com");

  audit.verify();
});

test("an unknown email does nothing at all", async () => {
  const service = new PasswordResetService(
    stubDirectory(), dummy<TokenStore>("tokens"), dummy<Mailer>("mailer"),
    dummy<AuditLog>("audit"), dummy<Clock>("clock"),
  );

  await service.requestReset("mallory@example.com");
});
```

La última prueba no tiene aserción y no la necesita: los objetos ficticios lanzan una excepción si pasa cualquier cosa más allá de la búsqueda en el directorio, así que «no hace nada» se verifica por construcción. Los logs de auditoría en línea `{ record: () => {} }` de las dos primeras pruebas son el stub más simple posible, uno que no hace nada; a esas pruebas no les importa la auditoría.

## Cuándo usarlo

- El colaborador real es lento, no determinista (reloj, números aleatorios, red) o costoso (APIs de pago, correo, SMS).
- Necesitas entradas que el colaborador real rara vez produce: errores, timeouts, resultados vacíos, datos inusuales.
- El comportamiento que se prueba es una interacción con un colaborador, como enviar un mensaje, y no hay otra forma de observarlo.
- El colaborador real todavía no existe, o pertenece a otro equipo, y quieres desarrollar contra su interfaz.
- Quieres pruebas unitarias que se ejecuten en milisegundos y en cualquier entorno, como la base de una [Pirámide de pruebas](../pirámide-de-pruebas/).

## Cuándo no usarlo

- El colaborador real es un objeto de valor o una función pura, rápidos y deterministas. Úsalo; un doble añade código y solo puede ser menos fiel.
- Estás probando la integración misma, como consultas SQL o la serialización HTTP. Los dobles no pueden encontrar bugs en el código que reemplazan; usa infraestructura real, un contenedor o la [Virtualización de servicios](../virtualización-de-servicios/).
- Hacer dobles finos de tipos que no son tuyos (un driver de base de datos, un SDK de nube). Envuélvelos en tu propia interfaz y haz un doble de esa, o usa un falso en la frontera.
- Cuando casi todos los colaboradores de una prueba son dobles y la prueba afirma sobre llamadas internas. La prueba ahora verifica la forma de la implementación y se va a romper con cada refactorización; ver [Prueba frágil](../prueba-frágil/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Pruebas rápidas, deterministas e independientes del entorno | Los dobles pueden alejarse del comportamiento real, así que las pruebas pasan y producción falla |
| Control preciso sobre las entradas indirectas, incluidos los fallos | Código extra (o configuración de biblioteca) que escribir y mantener |
| Las salidas indirectas pasan a ser observables | Los dobles centrados en interacciones acoplan las pruebas a detalles de implementación |
| El desarrollo puede avanzar antes de que existan las dependencias | El abuso esconde bugs de integración que solo revelan los colaboradores reales |
| Empuja el diseño hacia dependencias explícitas e interfaces estrechas | Las pruebas llenas de dobles pueden ser difíciles de leer |

La tensión central está entre el aislamiento y la fidelidad. Cuanto más reemplazas, más rápida y centrada es la prueba, y menos te dice sobre el sistema tal como se ejecuta realmente. Usa dobles para lo que de verdad es incómodo (el tiempo, la aleatoriedad, la red, los efectos secundarios), prefiere objetos reales para todo lo demás, y respalda los dobles con un conjunto más pequeño de pruebas de integración o de contrato que verifiquen que los colaboradores reales se comportan como suponen los dobles.

## Notas de implementación

- **Nombra los dobles por su papel.** `stubDirectory`, `SpyMailer` e `InMemoryTokenStore` le dicen a quien lee para qué es cada uno. Una variable llamada `mockMailer` que en realidad es un espía confunde.
- **Prefiere el estado sobre la interacción cuando puedas.** Un almacén de tokens falso que puedes consultar suele ser mejor prueba que un simulado que espera que se llame `save` con argumentos exactos. Reserva los simulados para las salidas que no tienen estado que inspeccionar.
- **Haz stubs de las consultas, verifica los comandos.** Siguiendo la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/), haz stubs de los métodos que devuelven datos y no afirmes cuántas veces se llamaron; espía o simula los métodos que causan efectos secundarios.
- **Haz dobles solo de los tipos que son tuyos.** El consejo de Freeman y Pryce en *Growing Object-Oriented Software, Guided by Tests*: pon tu propia interfaz adaptadora delante de las APIs de terceros y haz un doble de esa.
- **Mantén honestos los dobles.** Ejecuta la misma suite de pruebas de contrato contra el falso y contra la implementación real, o usa [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) para los servicios remotos.
- **Escritos a mano o hechos con biblioteca.** Los dobles escritos a mano son explícitos y se verifican por tipos; las bibliotecas (`fn` de Jest y de Vitest, Sinon, Mockito, Moq, NSubstitute) ahorran tecleo cuando los dobles son numerosos. Cualquiera funciona; el vocabulario es el mismo.
- **Inyecta el tiempo y la aleatoriedad.** Los parámetros de reloj y de generador de IDs, como en el ejemplo, eliminan las fuentes más comunes de intermitencia casi sin coste.

## Usos conocidos

- Gerard Meszaros introdujo el término y la clasificación en cinco tipos en *xUnit Test Patterns* (2007); la entrada «TestDouble» del bliki de Martin Fowler lo popularizó.
- Jest y Vitest ofrecen `fn` y `spyOn` para espías y stubs, y el mocking de módulos para reemplazar módulos completos.
- Sinon.JS nombra sus construcciones `spy`, `stub`, `mock` y `fake`, siguiendo de cerca este vocabulario.
- Mockito (Java), Moq y NSubstitute (.NET) y `unittest.mock` (Python) son bibliotecas muy usadas para crear dobles.
- Muchos frameworks incluyen falsos en memoria, por ejemplo proveedores de base de datos en memoria y sistemas de archivos falsos en sus utilidades de prueba.

## Patrones relacionados

- [Objeto ficticio](../objeto-ficticio/): un doble que llena un parámetro y nunca se usa.
- [Stub de prueba](../stub-de-prueba/): un doble que le da al SUT entradas indirectas predefinidas.
- [Espía de prueba](../espía-de-prueba/): un doble que registra las salidas indirectas para aserciones posteriores.
- [Objeto simulado](../objeto-simulado/): un doble precargado con expectativas que verifica sus propias llamadas.
- [Objeto falso](../objeto-falso/): un doble con una implementación funcional y ligera.
- [Inyección de dependencias](../inyección-de-dependencias/): la forma habitual de permitir que una prueba le pase un doble al SUT.
- [Costura](../costura/): un lugar donde se puede cambiar el comportamiento sin editar el código en ese punto, donde se conectan los dobles.
- [Virtualización de servicios](../virtualización-de-servicios/): dobles a nivel de red, que sustituyen servicios remotos completos.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Ver «Test Double». <http://xunitpatterns.com/Test%20Double.html>
- Martin Fowler, «TestDouble», martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler, «Mocks Aren't Stubs», martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. <https://www.manning.com/books/unit-testing>
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004.
- Documentación de Jest, «Mock Functions». <https://jestjs.io/docs/mock-functions>
- Wikipedia, «Test double». <https://en.wikipedia.org/wiki/Test_double>
