---
title: Prueba hermética
slug: prueba-hermética
category: testing
kind: pattern
summary: Haz que cada prueba lleve consigo todo aquello de lo que depende, para que dé el mismo resultado en cualquier máquina, en cualquier momento y en cualquier orden.
aliases:
  - Pruebas herméticas
  - Prueba autocontenida
  - Hermetic Test
  - Hermetic Testing
  - Self-Contained Test
tags:
  - determinism
  - isolation
  - reliability
  - continuous-integration
related:
  - prueba-intermitente
  - doble-de-prueba
  - objeto-falso
  - fixture-nuevo
  - virtualización-de-servicios
  - pirámide-de-pruebas
  - inyección-de-dependencias
  - fixture-compartido
---
# Prueba hermética

## Resumen

Una prueba hermética está sellada frente a todo lo que no prepara de forma explícita: bases de datos compartidas, servicios de terceros en vivo, el reloj de pared, la zona horaria de la máquina, los puertos de red, los archivos que dejaron ejecuciones anteriores y las demás pruebas. Todo lo que necesita lo crea, lo controla y lo desmonta ella misma. El resultado es una prueba que pasa o falla por el código, no por el clima.

## También conocido como

Pruebas herméticas (hermetic testing); prueba autocontenida (self-contained test). Google, que popularizó el término, lo aplica a todas las escalas, desde una sola prueba unitaria hasta una pila de «servidor hermético» que se arranca en una sola máquina para una prueba grande.

## Intención

Hacer que los resultados de las pruebas dependan solo del código y de la prueba misma, para que valga la pena investigar cada fallo y se pueda confiar en cada aprobación.

## Problema

Un equipo de facturación tiene un trabajo que envía correos a los clientes el día antes de que venza una factura. Su prueba de integración se ejecuta contra la base de datos de staging compartida, llama al servicio real de preferencias de clientes en el entorno de staging, lee la hora actual con `new Date()`, escribe un archivo de auditoría en `/tmp/reminders.csv` y arranca un servidor HTTP stub en el puerto 8080.

En el portátil de un desarrollador en Nueva York, la prueba normalmente pasa. En la [integración continua](https://en.wikipedia.org/wiki/Continuous_integration) (CI), que se ejecuta en UTC, falla cada tarde después de las 19:00 hora local, porque «mañana» ya empezó en UTC. Falla cada vez que otro equipo recarga los datos de staging, cada vez que se está desplegando el servicio de preferencias, y cada vez que dos trabajos de CI caen en la misma máquina y se pelean por el puerto 8080. A veces falla porque el archivo de auditoría de ayer sigue en `/tmp` y la aserción lee líneas antiguas. Cada fallo tiene el mismo aspecto que el anterior: un build en rojo, una nueva ejecución, un build en verde.

Después de un mes, el equipo aprendió a ignorar la prueba, lo que es peor que no tener prueba, porque el único día en que falle por una razón real nadie la va a mirar. Este es el antipatrón de la [Prueba intermitente](../prueba-intermitente/), y las dependencias no herméticas son su causa más común.

## Contexto y fuerzas

- **El estado compartido es cómodo.** Una base de datos de staging ya tiene datos, y un servicio en vivo ya funciona. Construir reemplazos controlados cuesta esfuerzo.
- **El tiempo, la aleatoriedad y el entorno son entradas escondidas.** El código que llama a `Date.now()` o a `Math.random()`, o que lee `process.env`, recibe entradas que la prueba no ve.
- **El paralelismo multiplica la interferencia.** Las pruebas que comparten puertos, archivos o filas chocan en cuanto las ejecutas de forma concurrente.
- **La fidelidad importa.** Reemplazar una base de datos real con un mapa en memoria puede esconder bugs en el SQL; reemplazarla con una base de datos real en un contenedor cuesta segundos.
- **Quienes desarrollan vuelven a ejecutar los builds en rojo.** Una vez que se sabe que una suite es intermitente, los fallos reales se vuelven a ejecutar hasta ponerse en verde y se publican.
- **El determinismo abarata los fallos.** Una prueba que falla igual cada vez se puede depurar en un portátil; una que falla una de cada cincuenta ejecuciones normalmente no.

## Solución

Trata cada entrada de una prueba como algo que la prueba debe declarar y controlar. *Software Engineering at Google* lo dice sin rodeos: «Todas las pruebas deberían esforzarse por ser herméticas: una prueba debería contener toda la información necesaria para preparar, ejecutar y desmontar su entorno».

En la práctica, eso significa controlar cinco tipos de dependencia:

- **Tiempo y zona horaria.** Inyecta un reloj y pasa la zona horaria de forma explícita. Nunca dejes que el código que se prueba lea directamente el reloj del sistema.
- **Aleatoriedad e identificadores.** Inyecta un generador con semilla o una fábrica de IDs, para que los valores generados se conozcan de antemano.
- **Almacenes de datos.** Dale a cada prueba sus propios datos: un [Objeto falso](../objeto-falso/) en memoria, un esquema nuevo o una base de datos en un contenedor desechable. Nunca dependas de datos que cargó otra persona. Esto es un [Fixture nuevo](../fixture-nuevo/) aplicado a la infraestructura.
- **Servicios de red.** Reemplaza los servicios de terceros y los servicios hermanos con un [Doble de prueba](../doble-de-prueba/), un servidor stub local o la [Virtualización de servicios](../virtualización-de-servicios/) ejecutándose dentro del propio entorno de la prueba. Enlaza a un puerto efímero elegido por el sistema operativo.
- **Sistema de archivos y estado del proceso.** Escribe en un directorio temporal nuevo, fija las variables de entorno de forma explícita y restaura cualquier global que toques.

Los participantes son:

- **Prueba**: declara cada entrada y crea su propio entorno.
- **Sistema bajo prueba**: recibe sus dependencias mediante constructores o parámetros (ver [Inyección de dependencias](../inyección-de-dependencias/)) en lugar de ir a buscar globales.
- **Sustitutos controlados**: relojes fijos, generadores con semilla, falsos, stubs locales, contenedores.
- **Desmontaje**: libera los puertos, borra los archivos temporales y detiene los contenedores, incluso cuando la prueba falla.

## Estructura

```mermaid
flowchart LR
    subgraph Sealed[Test environment, created and destroyed per test]
        Test[Test] --> SUT[System under test]
        SUT --> Clock[Fixed clock]
        SUT --> Store[Fake or containerized store]
        SUT --> Stub[Local stub on ephemeral port]
        SUT --> Tmp[Fresh temp directory]
    end
    SUT -. no access .-> Shared[(Shared staging database)]
    SUT -. no access .-> Live[Live third-party APIs]
    SUT -. no access .-> Wall[System clock and time zone]
```

Todo lo que está dentro de la caja lo crea la prueba y muere con ella. Las líneas punteadas son las dependencias que una prueba hermética se niega a tener. Nada fuera de la caja puede cambiar el resultado, así que el mismo código produce el mismo resultado en un portátil, en la CI y cuando se ejecuta en paralelo con otras mil pruebas.

## Ejemplo

La corrección empieza en el código de producción. El trabajo de recordatorios recibe su reloj, su zona horaria, su acceso a datos, su enviador de correo, la URL del servicio y el directorio de salida como parámetros, en lugar de encontrarlos por su cuenta.

```typescript
// src/reminders.ts
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface Clock { now(): Date }

export interface Invoice {
  id: string;
  customerId: string;
  email: string;
  amountCents: number;
  dueDate: string; // YYYY-MM-DD in the business time zone
}

export interface InvoiceRepository {
  findUnpaidDueOn(date: string): Promise<Invoice[]>;
}

export interface Mailer {
  send(message: { to: string; subject: string; body: string }): Promise<void>;
}

export interface ReminderDeps {
  clock: Clock;
  timeZone: string;
  invoices: InvoiceRepository;
  mailer: Mailer;
  preferencesBaseUrl: string;
  auditDir: string;
}

function localDate(instant: Date, timeZone: string): string {
  // The en-CA locale formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(instant);
}

function nextDay(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

export async function sendDueTomorrowReminders(deps: ReminderDeps): Promise<string[]> {
  const tomorrow = nextDay(localDate(deps.clock.now(), deps.timeZone));
  const sent: string[] = [];

  for (const invoice of await deps.invoices.findUnpaidDueOn(tomorrow)) {
    const url = new URL(`/customers/${invoice.customerId}/preferences`, deps.preferencesBaseUrl);
    const response = await fetch(url, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) throw new Error(`preferences lookup failed: HTTP ${response.status}`);
    const preferences = (await response.json()) as { emailReminders: boolean };
    if (!preferences.emailReminders) continue;

    await deps.mailer.send({
      to: invoice.email,
      subject: `Invoice ${invoice.id} is due tomorrow`,
      body: `Amount due: $${(invoice.amountCents / 100).toFixed(2)}`,
    });
    sent.push(invoice.id);
  }

  await writeFile(join(deps.auditDir, `reminders-${tomorrow}.csv`), sent.map((id) => `${id}\n`).join(""));
  return sent;
}
```

Después la prueba construye un entorno sellado: un instante fijo elegido para caer justo en el límite de fecha de UTC, una zona horaria explícita, un repositorio en memoria, un enviador de correo que graba, un stub local de preferencias en un puerto que elige el sistema operativo y un directorio temporal privado. La limpieza se registra con `t.after`, así que se ejecuta aunque falle una aserción.

```typescript
// test/reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sendDueTomorrowReminders, type Invoice, type Mailer } from "../src/reminders.js";

class RecordingMailer implements Mailer {
  readonly sent: { to: string; subject: string; body: string }[] = [];
  async send(message: { to: string; subject: string; body: string }) {
    this.sent.push(message);
  }
}

async function startPreferencesStub(optedOut: ReadonlySet<string>) {
  const server = createServer((request, response) => {
    const match = request.url?.match(/^\/customers\/([^/]+)\/preferences$/);
    if (!match) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ emailReminders: !optedOut.has(match[1]!) }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const invoice = (id: string, customerId: string, dueDate: string): Invoice => ({
  id, customerId, dueDate, email: `${customerId}@example.com`, amountCents: 12_500,
});

test("reminds opted-in customers whose invoices are due tomorrow in the business time zone", async (t) => {
  const invoices = [
    invoice("INV-1001", "cus-ana", "2026-03-31"),
    invoice("INV-1002", "cus-ben", "2026-03-31"), // opted out of reminders
    invoice("INV-1003", "cus-cara", "2026-04-01"), // due the day after tomorrow
  ];
  const mailer = new RecordingMailer();
  const preferences = await startPreferencesStub(new Set(["cus-ben"]));
  const auditDir = await mkdtemp(join(tmpdir(), "reminders-"));
  t.after(async () => {
    await preferences.close();
    await rm(auditDir, { recursive: true, force: true });
  });

  const sent = await sendDueTomorrowReminders({
    // 23:30 UTC is still 19:30 on March 30 in New York, so "tomorrow" is March 31.
    clock: { now: () => new Date("2026-03-30T23:30:00Z") },
    timeZone: "America/New_York",
    invoices: { findUnpaidDueOn: async (date) => invoices.filter((i) => i.dueDate === date) },
    mailer,
    preferencesBaseUrl: preferences.baseUrl,
    auditDir,
  });

  assert.deepEqual(sent, ["INV-1001"]);
  assert.deepEqual(mailer.sent, [{
    to: "cus-ana@example.com",
    subject: "Invoice INV-1001 is due tomorrow",
    body: "Amount due: $125.00",
  }]);
  assert.equal(await readFile(join(auditDir, "reminders-2026-03-31.csv"), "utf8"), "INV-1001\n");
});
```

Esta prueba da la misma respuesta en cualquier máquina, en cualquier zona horaria, a cualquier hora y con cualquier número de copias ejecutándose en paralelo. El instante elegido también convierte el antiguo fallo intermitente en una verificación determinista: una versión del trabajo que usara fechas UTC calcularía el 1 de abril y fallaría siempre, no solo por la tarde.

El repositorio aquí es un falso en memoria, lo cual es correcto para una prueba rápida de la lógica del trabajo. El SQL detrás del `findUnpaidDueOn` real merece su propia prueba de integración hermética contra una base de datos arrancada en un contenedor para esa ejecución de pruebas, lo que conserva la fidelidad sin renunciar al aislamiento.

## Cuándo usarlo

- En cada prueba automatizada de una suite que se ejecuta en integración continua, como expectativa predeterminada.
- En las pruebas que tocan el tiempo, las fechas, las zonas horarias, la aleatoriedad o los identificadores generados.
- En las pruebas de integración que necesitan una base de datos, un broker de mensajes o una dependencia HTTP; dale a cada ejecución su propia instancia.
- En las suites que quieres ejecutar en paralelo o repartir entre máquinas.
- En cualquier prueba que alguna vez se haya «arreglado» volviéndola a ejecutar.

## Cuándo no usarlo

- En las verificaciones posteriores al despliegue cuyo único punto es ejercitar el entorno real, como una [Prueba de humo](../prueba-de-humo/) o la monitorización sintética. Mantenlas pocas, y fuera de la compuerta de integración.
- En las pruebas exploratorias o manuales contra un entorno de staging compartido, donde el objetivo es el realismo.
- En la verificación de contratos contra el despliegue real de un proveedor, cuando quieres saber a propósito si la versión de hoy de la API de un socio sigue coincidiendo con tus expectativas; ejecútala de forma programada, no en cada commit.
- Cuando el coste del aislamiento total supera con creces el riesgo, por ejemplo levantar una dependencia pesada para una verificación que un falso bien probado cubre adecuadamente. La hermeticidad es un objetivo al que hay que aproximarse, y la [Pirámide de pruebas](../pirámide-de-pruebas/) sugiere dónde gastar en fidelidad.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Determinista: los fallos se reproducen en cualquier máquina | Preparar dependencias controladas cuesta esfuerzo y código |
| Segura de ejecutar en paralelo y en cualquier orden | Los falsos y los stubs pueden alejarse de los servicios reales que imitan |
| Los fallos señalan cambios de código, no ruido del entorno | Los contenedores y las bases de datos por prueba añaden segundos de arranque |
| No depende de entornos compartidos que otros pueden romper | Puede pasar por alto problemas de integración que solo aparecen con infraestructura real |
| Obliga a tener dependencias explícitas, lo que mejora el diseño | Requiere que el código de producción acepte relojes, URLs y rutas inyectados |

La tensión central está entre el aislamiento y la fidelidad. Cuanto más del mundo real dejas fuera, más determinista resulta la prueba y menos demuestra sobre el mundo real. La solución es ser hermético y realista en lugares distintos: usa el motor de base de datos real, pero tu propia instancia; usa una pila HTTP real, pero tu propio servidor stub; usa las reglas reales de zonas horarias, pero un instante fijo. Respáldalo con pruebas de contratos dirigidos por el consumidor y un número pequeño de verificaciones deliberadamente no herméticas después del despliegue.

## Notas de implementación

- **Prohíbe las entradas escondidas en la revisión de código.** Las llamadas a `new Date()`, `Date.now()`, `Math.random()` y `process.env` en lo profundo de la lógica de negocio son bugs de hermeticidad esperando a ocurrir.
- **Usa los temporizadores falsos con cuidado.** Jest y Vitest pueden reemplazar el reloj y los temporizadores globales; esto ayuda con el código heredado, pero un reloj inyectado es más explícito y sobrevive a la refactorización.
- **Fija de todas formas la zona horaria en la CI** (por ejemplo `TZ=UTC`) como red de seguridad, mientras haces que el código pase la zona de forma explícita.
- **Enlaza al puerto 0** y lee el puerto asignado; nunca fijes puertos en el código de las pruebas.
- **Crea, no limpies.** Prefiere un directorio temporal o un esquema nuevo por prueba en lugar de limpiar uno compartido, que filtra estado cuando la limpieza falla. Compara con el [Fixture nuevo](../fixture-nuevo/) y el [Fixture compartido](../fixture-compartido/).
- **Bloquea la red en las pruebas unitarias.** Algunos equipos ejecutan las pruebas en una caja de arena o un contenedor sin acceso de red saliente, para que una llamada en vivo accidental falle de forma ruidosa en lugar de intermitente.
- **Detecta la dependencia del orden.** Ejecuta la suite con regularidad en orden aleatorio y en paralelo; los fallos que solo aparecen entonces revelan estado filtrado.
- **Conoce a los parientes.** Los builds herméticos, como en Bazel, aplican la misma idea a la compilación: el build declara todas sus entradas y obtiene la misma salida en todas partes.

## Usos conocidos

- La guía de Google en *Software Engineering at Google* pide que todas las pruebas se esfuercen por ser herméticas, y su plataforma de pruebas continuas históricamente solo admitía pruebas herméticas.
- El enfoque de «servidores herméticos» de Google ejecuta una pila completa de servidores en una sola máquina con backends falsos para las pruebas de extremo a extremo.
- Bazel hace cumplir los builds herméticos y la ejecución de pruebas en caja de arena.
- Testcontainers ofrece bases de datos, brokers y otros servicios desechables por ejecución de pruebas para muchos lenguajes, incluido Node.js.
- Jest, Vitest y Sinon ofrecen temporizadores y relojes falsos para controlar el tiempo en las pruebas de JavaScript.

## Patrones relacionados

- [Prueba intermitente](../prueba-intermitente/): el antipatrón que previenen las pruebas herméticas.
- [Doble de prueba](../doble-de-prueba/): la herramienta general para reemplazar una dependencia; la hermeticidad es el objetivo que a menudo pide uno.
- [Objeto falso](../objeto-falso/): una implementación funcional y ligera, como el repositorio en memoria del ejemplo.
- [Fixture nuevo](../fixture-nuevo/): el aislamiento de los datos de prueba dentro de una prueba; la hermeticidad extiende la idea al tiempo, la red y el entorno.
- [Fixture compartido](../fixture-compartido/): la elección opuesta, que cambia aislamiento por velocidad de preparación.
- [Virtualización de servicios](../virtualización-de-servicios/): dependencias de red simuladas; herméticas cuando cada entorno de prueba ejecuta su propia instancia, no cuando los equipos comparten una.
- [Inyección de dependencias](../inyección-de-dependencias/): la técnica de diseño que hace reemplazables los relojes, los almacenes y los servicios.
- [Pirámide de pruebas](../pirámide-de-pruebas/): las pruebas herméticas en cada capa mantienen fiable toda la pirámide.

## Referencias y lecturas adicionales

- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 11, «Testing Overview», por Adam Bender. <https://abseil.io/resources/swe-book/html/ch11.html>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 14, «Larger Testing», por Joseph Graves. <https://abseil.io/resources/swe-book/html/ch14.html>
- Chaitali Narla y Diego Salas, «Hermetic Servers», Google Testing Blog, 2012. <https://testing.googleblog.com/2012/10/hermetic-servers.html>
- Simon Stewart, «Test Sizes», Google Testing Blog, 2010. <https://testing.googleblog.com/2010/12/test-sizes.html>
- Martin Fowler, «Eradicating Non-Determinism in Tests», martinfowler.com, 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007.
- Documentación de Bazel, «Hermeticity». <https://bazel.build/basics/hermeticity>
- Testcontainers. <https://testcontainers.com/>
