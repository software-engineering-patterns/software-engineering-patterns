---
title: Inyección de dependencias
slug: inyección-de-dependencias
category: object-oriented-design
kind: pattern
summary: Dale a un objeto los colaboradores que necesita desde fuera, normalmente a través de su constructor, en lugar de dejar que los cree o los busque por su cuenta.
aliases:
  - DI
  - Inyección por constructor
  - Dependency Injection
  - Constructor Injection
tags:
  - inversion-of-control
  - testability
  - composition
  - decoupling
related:
  - inversión-de-control
  - localizador-de-servicios
  - principio-de-inversión-de-dependencias
  - estrategia
  - fábrica-abstracta
  - doble-de-prueba
  - costura
  - singleton
---
# Inyección de dependencias

## Resumen

La Inyección de dependencias (DI) significa que un objeto recibe los objetos de los que depende en lugar de construirlos o obtenerlos de un global. La forma más común es la inyección por constructor: la clase lista sus colaboradores como parámetros del constructor, y un solo lugar cerca del punto de entrada del programa construye el grafo de objetos. La DI no requiere un framework; un contenedor es una comodidad opcional encima de constructores simples.

## También conocido como

DI, Inyección por constructor (Constructor Injection, por su forma más común). Martin Fowler acuñó el nombre en su artículo de 2004 «Inversion of Control Containers and the Dependency Injection pattern», y lo eligió como una etiqueta más específica que [Inversión de control](../inversión-de-control/).

## Intención

Separar el uso de una dependencia de su creación y configuración, para que una clase dependa solo de las abstracciones que llama y la decisión sobre qué implementación usar viva en un solo lugar fuera de la clase.

## Problema

Tu servicio de facturación de suscripciones tiene un `RenewalService` que cobra a los clientes cuyo plan se renueva hoy. La primera versión lo hacía todo por su cuenta:

```typescript
class RenewalService {
  private readonly db = new PostgresSubscriptions(process.env.DATABASE_URL!);
  private readonly payments = new StripeLikeClient(process.env.PAYMENTS_KEY!);
  private readonly mailer = new SmtpMailer("smtp.internal", 587);

  async renewDue(): Promise<void> {
    const due = await this.db.findDueOn(new Date());
    // charge each one, email a receipt
  }
}
```

Funciona hasta que intentas probarlo. Una prueba unitaria de «una tarjeta rechazada pone la suscripción en periodo de gracia» necesita una base de datos real, credenciales de pago reales y un servidor SMTP, y depende de la fecha de hoy. No puedes ejecutar la misma lógica contra un proveedor de pagos sandbox en staging sin editar la clase. Cuando el equipo de pagos cambia de proveedor, cada clase que escribió `new StripeLikeClient(...)` tiene que cambiar. Y nadie puede saber desde fuera qué necesita `RenewalService`: sus dependencias están enterradas en inicializadores de campos y variables de entorno.

La clase está haciendo dos trabajos: la política de renovación y decidir cómo se ensambla el mundo en el que se ejecuta. El segundo trabajo es el problema.

## Contexto y fuerzas

- **La lógica de negocio debería poder probarse sin infraestructura.** Las pruebas rápidas necesitan [dobles de prueba](../doble-de-prueba/) para bases de datos, relojes, pasarelas de pago y correo.
- **Las implementaciones varían por entorno.** Producción, staging, el desarrollo local y las pruebas quieren cada uno distintos proveedores de pago, almacenes y relojes.
- **Las dependencias deberían ser visibles.** Quien lee, quien revisa y el compilador deberían ver qué necesita una clase.
- **Los grafos de objetos se vuelven profundos.** Un manejador necesita un servicio que necesita un repositorio que necesita un pool. Alguien tiene que construir todo eso, una vez, en el orden correcto, con las vidas útiles correctas.
- **Las vidas útiles difieren.** Un pool de conexiones se comparte en todo el proceso, una unidad de trabajo vive durante una solicitud, un objeto de valor se crea en cada llamada.
- **El cableado es código repetitivo.** Construir todo a mano se vuelve tedioso en aplicaciones grandes, lo que tienta a los equipos hacia los contenedores y su magia.
- **La indirección cuesta legibilidad.** Si «ir a la definición» aterriza en una interfaz y la clase concreta se elige en un archivo de configuración, quienes llegan nuevos se pierden.

## Solución

Haz que cada clase declare sus dependencias como parámetros del constructor, tipados con la interfaz más estrecha que necesite. La clase nunca llama a `new` sobre un colaborador con comportamiento y nunca mete la mano en un global. Luego construye el grafo de objetos en un solo lugar en el borde de la aplicación, que Mark Seemann llama la [raíz de composición](https://blog.ploeh.dk/2011/07/28/CompositionRoot/): la función `main`, el arranque del servidor o la preparación de las pruebas.

Los participantes son:

- **Cliente (consumidor)**: la clase que necesita servicios, como `RenewalService`.
- **Abstracción del servicio**: la interfaz de la que depende el cliente, como `PaymentGateway`. El cliente es dueño de esta interfaz, que es el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/).
- **Implementación del servicio**: una clase concreta, como un cliente HTTP de pagos o un falso en memoria.
- **Inyector**: el código que crea las implementaciones y se las pasa a los clientes. Es escrito a mano (DI pura) o un contenedor de DI.

Hay tres estilos clásicos de inyección:

- **Inyección por constructor**: las dependencias son parámetros del constructor. El objeto está completo y es válido en cuanto existe. Prefiere esta.
- **Inyección por setter (propiedad)**: las dependencias se asignan después de la construcción. Útil para dependencias opcionales con un valor predeterminado razonable; arriesgada porque el objeto se puede usar antes de estar listo.
- **Inyección por método (parámetro)**: la dependencia se pasa al método que la usa, útil cuando varía en cada llamada (un contexto de solicitud, una señal de cancelación).

La DI es una forma específica de lograr la [Inversión de control](../inversión-de-control/): el control sobre la *creación* de las dependencias sale de la clase. Su principal alternativa es el [Localizador de servicios](../localizador-de-servicios/), donde la clase todavía pide sus dependencias, solo que a un registro central. Con la DI la clase no pide nada; se le da lo que necesita.

## Estructura

```mermaid
classDiagram
    class RenewalService {
        -subscriptions: SubscriptionStore
        -payments: PaymentGateway
        -notifier: Notifier
        -clock: Clock
        +renewDue() Promise~RenewalReport~
    }
    class SubscriptionStore {
        <<interface>>
    }
    class PaymentGateway {
        <<interface>>
    }
    class Notifier {
        <<interface>>
    }
    class Clock {
        <<interface>>
    }
    class CompositionRoot {
        +main()
    }
    RenewalService --> SubscriptionStore
    RenewalService --> PaymentGateway
    RenewalService --> Notifier
    RenewalService --> Clock
    SubscriptionStore <|.. PostgresSubscriptionStore
    PaymentGateway <|.. HttpPaymentGateway
    Notifier <|.. EmailNotifier
    Clock <|.. SystemClock
    CompositionRoot ..> RenewalService : constructs
    CompositionRoot ..> PostgresSubscriptionStore : constructs
    CompositionRoot ..> HttpPaymentGateway : constructs
```

`RenewalService` apunta solo a interfaces. La raíz de composición es el único componente que conoce cada clase concreta: crea las implementaciones y se las entrega al constructor de `RenewalService`. Intercambiar una implementación significa editar la raíz, no el servicio. Las pruebas hacen el papel de una segunda raíz de composición que pasa falsos.

## Ejemplo

Empieza con las abstracciones que el servicio necesita. Son pequeñas y llevan el nombre de lo que el servicio hace con ellas, no el de un proveedor.

```typescript
interface Subscription {
  id: string;
  customerEmail: string;
  priceCents: number;
  paymentMethodId: string;
  renewsOn: string; // ISO date, YYYY-MM-DD
  status: "active" | "grace" | "canceled";
}

interface SubscriptionStore {
  findDueOn(date: string): Promise<Subscription[]>;
  markRenewed(id: string, nextRenewal: string): Promise<void>;
  markInGrace(id: string): Promise<void>;
}

type ChargeResult = { ok: true; chargeId: string } | { ok: false; reason: string };

interface PaymentGateway {
  charge(paymentMethodId: string, amountCents: number, idempotencyKey: string): Promise<ChargeResult>;
}

interface Notifier {
  send(to: string, subject: string, body: string): Promise<void>;
}

interface Clock {
  today(): string;
}

interface RenewalReport { renewed: number; failed: number }
```

El servicio recibe todo a través de su constructor. No importa ninguna infraestructura concreta.

```typescript
const addMonth = (isoDate: string): string => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
};

export class RenewalService {
  constructor(
    private readonly subscriptions: SubscriptionStore,
    private readonly payments: PaymentGateway,
    private readonly notifier: Notifier,
    private readonly clock: Clock,
  ) {}

  async renewDue(): Promise<RenewalReport> {
    const today = this.clock.today();
    const due = await this.subscriptions.findDueOn(today);
    const report: RenewalReport = { renewed: 0, failed: 0 };

    for (const sub of due) {
      const result = await this.payments.charge(sub.paymentMethodId, sub.priceCents, `renewal:${sub.id}:${today}`);
      if (result.ok) {
        await this.subscriptions.markRenewed(sub.id, addMonth(today));
        await this.notifier.send(sub.customerEmail, "Your subscription renewed", `Receipt ${result.chargeId}`);
        report.renewed++;
      } else {
        await this.subscriptions.markInGrace(sub.id);
        await this.notifier.send(sub.customerEmail, "Payment failed", `We could not charge your card: ${result.reason}`);
        report.failed++;
      }
    }
    return report;
  }
}
```

La raíz de composición cablea el grafo de producción. Esto es DI pura: sin contenedor, solo constructores. El compilador verifica cada parámetro.

```typescript
// main.ts: the only file that knows the concrete classes.
import { PostgresSubscriptionStore } from "./infra/postgres-subscriptions.js";
import { HttpPaymentGateway } from "./infra/http-payment-gateway.js";
import { EmailNotifier } from "./infra/email-notifier.js";
import { createPool } from "./infra/db.js";

const systemClock: Clock = { today: () => new Date().toISOString().slice(0, 10) };

async function main(): Promise<void> {
  const pool = await createPool(process.env.DATABASE_URL ?? "postgres://localhost/billing");
  const renewals = new RenewalService(
    new PostgresSubscriptionStore(pool),
    new HttpPaymentGateway(process.env.PAYMENTS_URL ?? "https://payments.example", process.env.PAYMENTS_KEY ?? ""),
    new EmailNotifier({ host: "smtp.internal", port: 587 }),
    systemClock,
  );

  const report = await renewals.renewDue();
  console.log(`Renewed ${report.renewed}, failed ${report.failed}`);
  await pool.end();
}

await main();
```

Una prueba es simplemente otra raíz de composición. Sin biblioteca de mocks, sin parchear módulos, sin variables de entorno:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("a declined card moves the subscription into grace", async () => {
  const sub: Subscription = {
    id: "sub_1", customerEmail: "ana@example.com", priceCents: 1_200,
    paymentMethodId: "pm_declines", renewsOn: "2026-03-01", status: "active",
  };
  const graced: string[] = [];
  const sent: string[] = [];

  const service = new RenewalService(
    {
      findDueOn: async () => [sub],
      markRenewed: async () => assert.fail("should not renew"),
      markInGrace: async (id) => void graced.push(id),
    },
    { charge: async () => ({ ok: false, reason: "card_declined" }) },
    { send: async (_to, subject) => void sent.push(subject) },
    { today: () => "2026-03-01" },
  );

  const report = await service.renewDue();

  assert.deepEqual(report, { renewed: 0, failed: 1 });
  assert.deepEqual(graced, ["sub_1"]);
  assert.deepEqual(sent, ["Payment failed"]);
});
```

Cuando el grafo crece a cientos de clases, un contenedor puede automatizar el cableado. En TypeScript, contenedores como InversifyJS, tsyringe y el de NestJS leen los tipos de los parámetros del constructor mediante metadatos de decoradores o tokens explícitos. El diseño de `RenewalService` no cambia en absoluto; solo cambia la raíz de composición. Esa es la prueba de una buena DI: tus clases no deberían saber si existe un contenedor.

## Cuándo usarlo

- Una clase habla con algo lento, no determinista o externo: bases de datos, servicios HTTP, colas, el sistema de archivos, el reloj, los números aleatorios.
- Necesitas implementaciones distintas por entorno (pagos sandbox contra pagos reales, almacenamiento en memoria contra almacenamiento real).
- Quieres pruebas unitarias que se ejecuten en milisegundos y no necesiten red.
- El comportamiento de una clase debería poder configurarse con una [Estrategia](../estrategia/) elegida al arrancar.
- Estás construyendo una aplicación con un punto de entrada claro donde se puede ensamblar todo el grafo de objetos.
- Varios componentes deberían compartir una instancia de un recurso (un pool, una caché) sin volverlo un [Singleton](../singleton/) global.

## Cuándo no usarlo

- El colaborador es un auxiliar estable, puro y en proceso, como un formateador de fechas, un tipo de valor `Money` o una función de análisis. Impórtalo y llámalo; inyectarlo agrega parámetros sin agregar una costura que alguien vaya a usar.
- El objeto es un valor o una entidad en lugar de un servicio. Las entidades deberían crearse con sus datos, no con repositorios inyectados.
- Un script o una pequeña herramienta de línea de comandos tiene una sola implementación de todo y ninguna prueba que necesite falsos. El código cableado de forma fija es más corto y más claro.
- Te tienta introducir un contenedor para gestionar una docena de clases. La DI pura en una raíz de composición es más simple hasta que el cableado mismo se vuelve una carga.
- No puedes controlar la construcción (algunos objetos los instancia el framework). Entonces un [Localizador de servicios](../localizador-de-servicios/) de alcance estrecho en esa frontera puede ser la elección pragmática.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las dependencias son explícitas en la firma del constructor | Los constructores pueden crecer mucho, y la raíz de composición se vuelve un archivo grande |
| Las pruebas unitarias pasan falsos simples, sin necesidad de simular módulos | Más interfaces e indirección; «ir a la definición» aterriza en una abstracción |
| Las implementaciones pueden cambiar por entorno sin tocar a quienes las consumen | Los contenedores agregan magia: los errores de cableado pueden aparecer en tiempo de ejecución en lugar de en tiempo de compilación |
| Los recursos compartidos y las vidas útiles se gestionan en un solo lugar | Los errores de vida útil (un objeto con alcance de solicitud capturado por un singleton) son errores sutiles |
| Fomenta clases pequeñas que dependen de abstracciones estrechas | El abuso produce interfaces con exactamente una implementación y ninguna prueba que necesite otra |

La tensión central está entre lo explícito y la comodidad. La inyección por constructor hace visible cada dependencia, que es su principal virtud, y esa visibilidad aparece como listas largas de parámetros y un archivo de cableado grande. Los contenedores ocultan el cableado para recuperar comodidad, y al hacerlo pueden ocultar justamente las dependencias que la DI debía exponer. Prefiere la DI pura hasta que el cableado duela, mantén el contenedor (si hay uno) confinado a la raíz de composición y trata un constructor con ocho parámetros como una señal de diseño de que la clase hace demasiado, no como una razón para pasarte a un localizador.

## Notas de implementación

- **Prefiere la inyección por constructor.** Hace irrepresentables los estados inválidos: un objeto sin sus dependencias no puede existir. Usa la inyección por setter solo para dependencias realmente opcionales, y dales un [Objeto nulo](../objeto-nulo/) como valor predeterminado.
- **Mantén el contenedor en la raíz.** Si las clases de la aplicación llaman a `container.resolve(...)`, construiste un [Localizador de servicios](../localizador-de-servicios/), con sus dependencias ocultas, encima de una herramienta de DI.
- **Cuida las vidas útiles.** Los contenedores suelen ofrecer las vidas útiles singleton (una por proceso), scoped (una por solicitud) y transient (nueva cada vez). Un singleton que retiene una dependencia scoped (una «dependencia cautiva») comparte en silencio el estado de una solicitud con todas las solicitudes.
- **Inyecta fábricas para valores de tiempo de ejecución.** Cuando una dependencia necesita datos que solo se conocen en el momento de la llamada (un ID de inquilino), inyecta una función fábrica o una [Fábrica abstracta](../fábrica-abstracta/) en lugar del contenedor.
- **Evita inyectar bolsas de configuración.** Pasa los valores específicos que una clase necesita, o un pequeño objeto de ajustes tipado, no todo `process.env`.
- **Trata un constructor largo como un olor.** Muchos parámetros normalmente significan demasiadas responsabilidades. Divide la clase, o agrupa las dependencias cohesivas detrás de una fachada.
- **Envuelve el tiempo y la aleatoriedad.** Una dependencia `Clock` o `IdGenerator` es barata y hace que la lógica dependiente del tiempo se pueda probar; a menudo es la primera [costura](../costura/) que vale la pena agregar al código heredado.
- **En TypeScript, las interfaces desaparecen en tiempo de ejecución.** Los contenedores no pueden resolver un tipo de interfaz por sí mismo, así que necesitan tokens (símbolos o clases) y normalmente la opción del compilador `emitDecoratorMetadata`. La DI pura esquiva esto.

## Usos conocidos

- El contenedor IoC de Spring Framework está construido en torno a la inyección por constructor y por setter de beans.
- Microsoft.Extensions.DependencyInjection es el contenedor integrado de ASP.NET Core y de los hosts genéricos de .NET, con vidas útiles singleton, scoped y transient.
- Angular tiene un inyector jerárquico; los componentes y servicios declaran sus dependencias mediante constructores o la función `inject()`.
- NestJS, un framework de servidor para Node.js, resuelve proveedores en controladores y servicios mediante inyección por constructor.
- Google Guice (en tiempo de ejecución, basado en reflexión) y Dagger (generación de código en tiempo de compilación) son contenedores de Java muy usados.
- InversifyJS y tsyringe de Microsoft ofrecen contenedores para aplicaciones TypeScript.

## Patrones relacionados

- [Inversión de control](../inversión-de-control/): el principio más amplio; la DI es la forma de IoC que aplica a la obtención de dependencias.
- [Localizador de servicios](../localizador-de-servicios/): la principal alternativa; la clase extrae las dependencias de un registro en lugar de que se las empujen.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): dice de qué depender (abstracciones que pertenecen al módulo de alto nivel); la DI es cómo esas abstracciones obtienen sus implementaciones.
- [Estrategia](../estrategia/): una estrategia normalmente llega a su contexto mediante DI.
- [Fábrica abstracta](../fábrica-abstracta/): inyecta una fábrica cuando el cliente debe crear dependencias en tiempo de ejecución.
- [Doble de prueba](../doble-de-prueba/): la DI es lo que hace sencillo sustituir falsos, stubs y mocks.
- [Costura](../costura/): un parámetro del constructor es una costura de objeto, el lugar donde el comportamiento puede cambiar sin editar la clase.
- [Singleton](../singleton/): la DI reemplaza los singletons globales con instancias únicas que se crean una vez y se pasan.

## Referencias y lecturas adicionales

- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», martinfowler.com, 2004. El artículo que nombró el patrón y lo comparó con Service Locator. <https://martinfowler.com/articles/injection.html>
- Mark Seemann y Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. El tratamiento más completo, incluidos la DI pura, las vidas útiles y los antipatrones. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Mark Seemann, «Composition Root», blog.ploeh.dk, 2011. <https://blog.ploeh.dk/2011/07/28/CompositionRoot/>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Trata el Principio de inversión de dependencias.
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Muestra cómo parametrizar los constructores crea costuras para las pruebas.
- Microsoft, «Dependency injection in .NET», Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/overview>
- Angular, «Dependency injection in Angular». <https://angular.dev/guide/di>
- Documentación de referencia de Spring Framework, «Introduction to the Spring IoC Container and Beans». <https://docs.spring.io/spring-framework/reference/core/beans/introduction.html>
- Wikipedia, «Dependency injection». <https://en.wikipedia.org/wiki/Dependency_injection>
