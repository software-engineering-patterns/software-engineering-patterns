---
title: Prueba intermitente
slug: prueba-intermitente
category: anti-patterns
kind: anti-pattern
summary: Una prueba automatizada que pasa o falla con el mismo código, según los tiempos, el orden o el entorno, y no según si el código es correcto.
aliases:
  - Prueba no determinista
  - Prueba errática
  - Flaky Test
  - Nondeterministic Test
  - Erratic Test
  - Intermittent Test
tags:
  - testing
  - nondeterminism
  - continuous-integration
  - concurrency
related:
  - prueba-frágil
  - cono-de-helado
  - prueba-hermética
  - fixture-nuevo
  - fixture-compartido
  - estado-mutable-compartido
  - doble-de-prueba
  - espera-activa
---
# Prueba intermitente

## Resumen

Una prueba intermitente es una que puede tanto pasar como fallar con exactamente el mismo código. Su resultado depende de algo que la prueba no controla: cuánto tarda una operación asíncrona, qué pruebas se ejecutaron antes, qué hora es, qué devuelve un servicio remoto o cómo se intercalan los hilos. Una sola prueba intermitente es una molestia; una suite llena de ellas destruye lo principal para lo que sirven las pruebas, que es una señal fiable de que un cambio rompió algo.

## También conocido como

Prueba no determinista, prueba intermitente (Intermittent Test). Gerard Meszaros cataloga la familia más amplia como el olor Erratic Test (prueba errática) en *xUnit Test Patterns*, con causas como Interacting Tests, Resource Leakage, Resource Optimism, Unrepeatable Test, Test Run War y Nondeterministic Test. La gente también dice que una prueba «flakea» o que es «flappy».

No confundas la prueba intermitente con la [Prueba frágil](../prueba-frágil/). Una prueba frágil falla cada vez después de un cambio sin relación en el código; es determinista pero está acoplada a las cosas equivocadas. Una prueba intermitente falla parte del tiempo sin ningún cambio.

## Síntomas

- **«Basta con volver a ejecutarla.»** La reacción estándar ante un build en rojo es pulsar reintentar, y normalmente se pone en verde.
- **Anotaciones y configuraciones de reintento.** La suite configura reejecuciones automáticas (`retries: 3` en Playwright, `jest.retryTimes` en Jest, una anotación `@Flaky`) y nadie se acuerda de por qué.
- **Pasa en local, falla en la CI (integración continua).** O al revés. La máquina de CI es más lenta, tiene más núcleos, ejecuta las pruebas en paralelo o está en otra zona horaria.
- **Falla solo en la suite completa.** La prueba pasa sola y falla cuando se ejecuta después de cierta otra prueba, o pasa sola y falla cuando se ejecuta en otro orden.
- **Fallos según la hora del día.** Pruebas que se rompen cerca de la medianoche, a fin de mes, el 29 de febrero o el día del cambio de horario de verano.
- **Llamadas a `sleep` en las pruebas.** Esperas fijas como `await delay(500)` que alguien subió a 2000 «porque la CI es lenta».
- **Una lista de cuarentena que solo crece.** Las pruebas se desactivan «temporalmente» y nunca vuelven.

## Causas

El primer estudio empírico grande del problema, de Luo, Hariri, Eloussi y Marinov (2014), examinó las correcciones de pruebas intermitentes en 51 proyectos de código abierto. De los commits que pudieron clasificar, el 45 % eran problemas de **espera asíncrona**, el 20 % eran problemas de **concurrencia** y el 12 % eran de **dependencia del orden de las pruebas**. El resto venía de fugas de recursos, red, tiempo, E/S, aleatoriedad, aritmética de coma flotante y colecciones sin orden. «Eradicating Non-Determinism in Tests» de Fowler agrupa las causas de forma parecida:

- **Comportamiento asíncrono.** La prueba inicia trabajo que termina después (un gestor de mensajes, un debounce, un trabajo en segundo plano) y después verifica el resultado después de un sleep fijo. En una máquina rápida el sleep es lo bastante largo; en un runner de CI ocupado no. Sondear con un retraso fijo es una forma, del lado de las pruebas, de [Espera activa](../espera-activa/).
- **Falta de aislamiento.** Las pruebas comparten una base de datos, un archivo, un puerto, una caché o una variable a nivel de módulo. Una prueba deja datos que cambian el resultado de otra. Meszaros llama a esto un problema de [Fixture compartido](../fixture-compartido/); en el código suele ser [Estado mutable compartido](../estado-mutable-compartido/).
- **Concurrencia en el sistema bajo prueba.** Una [condición de carrera](https://en.wikipedia.org/wiki/Race_condition) real en el código de producción aparece solo de vez en cuando. Aquí la intermitencia es la prueba haciendo su trabajo mal pero con honestidad.
- **Tiempo.** Llamadas al reloj del sistema, zonas horarias y casos límite del calendario.
- **Servicios remotos.** Las pruebas que llaman a un sandbox de pagos real, a un servicio de staging compartido o a internet pública heredan cada caída y cada lentitud de esos sistemas.
- **Orden no especificado.** Aserciones que suponen un orden que el código nunca prometió, por ejemplo filas de una consulta SQL sin `ORDER BY`, o resultados reunidos de tareas en paralelo.
- **Aleatoriedad.** Datos de prueba aleatorios sin una semilla fija, así que un valor raro dispara un fallo una vez al mes.
- **Fugas de recursos.** Conexiones o temporizadores sin cerrar que tarde o temprano agotan un pool, así que las pruebas posteriores fallan.

Luo y colegas también encontraron que la mayoría de las pruebas intermitentes (el 78 %) eran intermitentes desde el momento en que se escribieron, lo que sugiere que la corrección empieza en cómo se escriben las pruebas, no solo en cómo se reparan las antiguas.

## Consecuencias

- **Señal perdida.** John Micco informó en el Google Testing Blog en 2016 de que alrededor del 1,5 % de todas las ejecuciones de pruebas en Google daban un resultado intermitente, que casi el 16 % de las pruebas tenía algún nivel de intermitencia, y que alrededor del 84 % de las transiciones de verde a rojo observadas en las pruebas posteriores al envío involucraban una prueba intermitente. Cuando la mayor parte del rojo es ruido, la gente aprende a ignorar el rojo.
- **Bugs reales escondidos.** Si la causa raíz es una carrera en el código de producción, ignorar la prueba significa ignorar un bug de producción. Jeff Listfield lo señala en «Where do our flaky tests come from?» (2017).
- **Tiempo desperdiciado.** Los ingenieros depuran fallos que no tienen nada que ver con su cambio, y los pipelines gastan cómputo en reejecuciones.
- **Entrega más lenta.** Los merges se encolan detrás de los reintentos, y los equipos añaden pasos de aprobación manual porque ya no confían en la automatización.
- **Deterioro de la cobertura.** Las pruebas en cuarentena y las borradas se llevan su cobertura, a menudo de las partes más arriesgadas y más concurrentes del sistema.

## Ejemplo

Un servicio de recordatorios programa un correo 24 horas antes de una cita. Las pruebas de abajo se escribieron rápido y pasan la mayor parte del tiempo.

```typescript
// reminders.ts
export interface Appointment { id: string; patientEmail: string; startsAt: Date }
export interface Mailer { send(to: string, subject: string): Promise<void> }

export const scheduled: Appointment[] = []; // module-level store

export class ReminderService {
  constructor(private readonly mailer: Mailer) {}

  book(appt: Appointment): void {
    scheduled.push(appt);
    // Fire-and-forget: the caller cannot wait for this.
    void this.mailer.send(appt.patientEmail, "Appointment booked");
  }

  due(): Appointment[] {
    const cutoff = Date.now() + 24 * 60 * 60 * 1000;
    return scheduled.filter((a) => a.startsAt.getTime() <= cutoff);
  }
}
```

```typescript
// reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ReminderService, scheduled, type Mailer } from "./reminders.js";

const sent: string[] = [];
const slowMailer: Mailer = {
  async send(to) {
    await new Promise((r) => setTimeout(r, Math.random() * 80)); // simulated SMTP latency
    sent.push(to);
  },
};

test("booking sends a confirmation", async () => {
  new ReminderService(slowMailer).book({ id: "a1", patientEmail: "ana@example.test", startsAt: new Date("2030-01-01T09:00:00Z") });
  await new Promise((r) => setTimeout(r, 50)); // usually long enough
  assert.deepEqual(sent, ["ana@example.test"]);
});

test("appointment tomorrow morning is due", () => {
  const tomorrow9am = new Date();
  tomorrow9am.setDate(tomorrow9am.getDate() + 1);
  tomorrow9am.setHours(9, 0, 0, 0);
  const svc = new ReminderService(slowMailer);
  svc.book({ id: "b2", patientEmail: "ben@example.test", startsAt: tomorrow9am });
  assert.equal(svc.due().length, 1);
});
```

Cuenta las formas en que esto puede fallar de forma intermitente:

1. La primera prueba espera 50 ms un envío que tarda hasta 80 ms. Pasa más o menos el 60 % de las veces, más en un portátil rápido donde la gente la escribe, menos en la CI.
2. La segunda prueba solo es válida si las 9:00 de mañana están dentro de las 24 horas a partir de ahora, lo que se cumple después de las 9:00 de hoy y falla antes. Pasa por la tarde y falla en una ejecución de CI por la mañana, y en otra zona horaria la frontera se mueve.
3. `scheduled` lo comparten todas las pruebas del proceso. Ejecuta la primera prueba antes de la segunda y `due()` ve ambas citas; la de 2030 no vence, así que el recuento todavía resulta ser 1, hasta que alguien añade una tercera prueba que programa una cita cercana.
4. El `send` tardío de la segunda prueba cae en `sent` mientras otra prueba está haciendo aserciones sobre él.

## Solución refactorizada

La cura es hacer que cada fuente de no determinismo sea una entrada explícita que la prueba controla. El consejo de Fowler y los datos de correcciones de Luo y colegas coinciden: espera una condición en lugar de una duración, inyecta el tiempo, aísla el estado y reemplaza los servicios remotos con un [Doble de prueba](../doble-de-prueba/).

```typescript
// reminders.ts
export interface Appointment { id: string; patientEmail: string; startsAt: Date }
export interface Mailer { send(to: string, subject: string): Promise<void> }
export interface Clock { now(): Date }
export interface AppointmentStore { add(a: Appointment): void; all(): readonly Appointment[] }

export class InMemoryAppointmentStore implements AppointmentStore {
  readonly #items: Appointment[] = [];
  add(a: Appointment): void { this.#items.push(a); }
  all(): readonly Appointment[] { return [...this.#items]; }
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class ReminderService {
  constructor(
    private readonly mailer: Mailer,
    private readonly store: AppointmentStore,
    private readonly clock: Clock,
  ) {}

  // Returns the promise so callers (and tests) can await completion.
  async book(appt: Appointment): Promise<void> {
    this.store.add(appt);
    await this.mailer.send(appt.patientEmail, "Appointment booked");
  }

  due(): Appointment[] {
    const cutoff = this.clock.now().getTime() + DAY_MS;
    return this.store.all().filter((a) => a.startsAt.getTime() <= cutoff);
  }
}
```

```typescript
// reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryAppointmentStore, ReminderService, type Clock, type Mailer } from "./reminders.js";

class RecordingMailer implements Mailer {
  readonly sent: string[] = [];
  async send(to: string): Promise<void> { this.sent.push(to); }
}

const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

// Fresh fixture: every test builds its own world.
function setup(nowIso = "2030-03-10T12:00:00Z") {
  const mailer = new RecordingMailer();
  const service = new ReminderService(mailer, new InMemoryAppointmentStore(), fixedClock(nowIso));
  return { mailer, service };
}

test("booking sends a confirmation", async () => {
  const { mailer, service } = setup();
  await service.book({ id: "a1", patientEmail: "ana@example.test", startsAt: new Date("2030-03-12T09:00:00Z") });
  assert.deepEqual(mailer.sent, ["ana@example.test"]);
});

test("appointment within 24 hours is due, one just outside is not", async () => {
  const { service } = setup("2030-03-10T12:00:00Z");
  await service.book({ id: "in", patientEmail: "b@example.test", startsAt: new Date("2030-03-11T12:00:00Z") });
  await service.book({ id: "out", patientEmail: "c@example.test", startsAt: new Date("2030-03-11T12:00:00.001Z") });
  assert.deepEqual(service.due().map((a) => a.id), ["in"]);
});
```

Cada prueba ahora es dueña de su almacén, de su mailer y de su reloj (un [Fixture nuevo](../fixture-nuevo/)). No hay sleeps: `book` devuelve una promesa, así que la prueba espera la terminación real. La frontera de tiempo se prueba con exactitud, al milisegundo, y el resultado es el mismo en Tokio a las 3:00 y en Chicago a mediodía. El código de producción también mejoró: los llamadores ahora pueden gestionar un correo de confirmación fallido en lugar de perderlo en una promesa de disparar y olvidar.

Cuando de verdad no puedes esperar la terminación (un sistema externo procesa un mensaje después, o un navegador renderiza de forma asíncrona), sondea la condición con un tiempo de espera total generoso y un intervalo corto, en lugar de dormir un tiempo fijo. Herramientas de navegador como Playwright traen esto integrado como aserciones con espera automática; para los temporizadores de tu propio código, los temporizadores falsos (como los timer mocks de Jest o los mock timers de `node:test`) te permiten avanzar el tiempo de forma determinista.

Para una suite intermitente existente:

1. **Mide.** Registra cuándo pasa y cuándo falla cada prueba en cada commit. Una prueba que pasó y falló en el mismo commit es intermitente por definición.
2. **Pon en cuarentena con un responsable y una fecha límite.** Sácala de la ruta que bloquea los merges para que deje de erosionar la confianza, pero dale seguimiento como a un bug. Una cuarentena sin seguimiento es un borrado con pasos extra.
3. **Reprodúcela.** Ejecútala cientos de veces, en orden aleatorio, en paralelo, con la CPU bajo estrés y con el reloj puesto en casos límite. La mayoría de las pruebas intermitentes se pueden hacer fallar a voluntad.
4. **Corrige la causa, no el síntoma.** Subir un tiempo de espera o añadir un reintento esconde el problema. Si la causa es una carrera en el código de producción, encontraste un bug real.
5. **Prevén.** Aleatoriza el orden de las pruebas en la CI, ejecuta las pruebas nuevas varias veces antes del merge y usa un linter que detecte los sleeps y las llamadas directas al reloj en el código de pruebas.

## Cuándo usarlo

Nunca quieres una prueba intermitente, pero tolerar algo de intermitencia puede ser una concesión deliberada:

- **Pruebas de alto nivel contra sistemas externos reales.** Una [Prueba de humo](../prueba-de-humo/) nocturna contra el sandbox de un socio a veces va a fallar porque el sandbox está caído. Eso es aceptable si está fuera de la ruta que bloquea los merges y los fallos se clasifican como problemas del entorno.
- **Pruebas diseñadas para encontrar bugs de concurrencia.** Las pruebas de estrés y los planificadores aleatorizados son no deterministas a propósito. Pertenecen a una suite separada, con una semilla fija registrada en cada ejecución para que los fallos se puedan reproducir.
- **Pruebas basadas en propiedades y fuzzing con semillas aleatorias.** Las [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/) exploran entradas nuevas en cada ejecución; cuando encuentran un fallo, la herramienta informa de la semilla y de un caso reducido. Ese es un no determinismo útil, siempre que los fallos encontrados se corrijan siempre.
- **Cuarentena de corto plazo mientras se trabaja en una corrección.** El reintento automático con seguimiento puede mantener el pipeline en movimiento unos cuantos días mientras alguien se hace cargo de la causa raíz.

## Cuándo no usarlo

- **En la suite que bloquea los merges.** Cada prueba que funciona como puerta para un merge debe ser determinista, o la puerta no significa nada.
- **Cuando los reintentos se han hecho permanentes.** Una política de reintentos sin ticket y sin responsable esconde bugs reales y quema cómputo.
- **Cuando una prueba duerme un tiempo fijo.** Reemplaza el sleep con una promesa esperada, un evento o un sondeo acotado de la condición.
- **Cuando las pruebas comparten estado mutable.** Dale a cada prueba sus propios datos, puertos, directorios y almacenes en memoria.
- **Cuando el código lee de forma directa el reloj, la aleatoriedad o el entorno.** Inyéctalos para que las pruebas los puedan fijar.

## Patrones relacionados

- [Prueba frágil](../prueba-frágil/): falla de forma determinista después de cambios sin relación; las pruebas intermitentes fallan al azar sin cambios.
- [Cono de helado](../cono-de-helado/): las suites cargadas hacia arriba, llenas de pruebas de navegador y de extremo a extremo, son la mayor fuente de intermitencia.
- [Prueba hermética](../prueba-hermética/): las pruebas que no dependen de nada fuera de ellas mismas eliminan la mayor parte de la intermitencia del entorno.
- [Fixture nuevo](../fixture-nuevo/): construir estado nuevo en cada prueba elimina la dependencia del orden.
- [Fixture compartido](../fixture-compartido/): compartir la preparación entre pruebas es el camino habitual hacia las pruebas que interactúan.
- [Estado mutable compartido](../estado-mutable-compartido/): el antipatrón del código de producción detrás de muchos fallos intermitentes de concurrencia, y el del código de pruebas detrás de la dependencia del orden.
- [Doble de prueba](../doble-de-prueba/): reemplaza a los colaboradores lentos, remotos o no deterministas, como los relojes y los mailers.
- [Espera activa](../espera-activa/): los bucles de dormir y verificar en las pruebas comparten su desperdicio y su fragilidad.

## Referencias y lecturas adicionales

- Qingzhou Luo, Farah Hariri, Lamyaa Eloussi y Darko Marinov, «An Empirical Analysis of Flaky Tests», *Proceedings of the 22nd ACM SIGSOFT International Symposium on Foundations of Software Engineering (FSE)*, 2014. <https://doi.org/10.1145/2635868.2635920>
- John Micco, «Flaky Tests at Google and How We Mitigate Them», Google Testing Blog, 2016. <https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html>
- Jeff Listfield, «Where do our flaky tests come from?», Google Testing Blog, 2017. <https://testing.googleblog.com/2017/04/where-do-our-flaky-tests-come-from.html>
- Martin Fowler, «Eradicating Non-Determinism in Tests», martinfowler.com, 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. El olor Erratic Test y sus causas. <http://xunitpatterns.com/Erratic%20Test.html>
- Owain Parry, Gregory M. Kapfhammer, Michael Hilton y Phil McMinn, «A Survey of Flaky Tests», *ACM Transactions on Software Engineering and Methodology*, 2021. <https://doi.org/10.1145/3476105>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020. Cubre las pruebas herméticas, los tamaños de las pruebas y la intermitencia. <https://abseil.io/resources/swe-book>
- Documentación de Playwright, «Auto-waiting». <https://playwright.dev/docs/actionability>
- Documentación de Jest, «Timer Mocks». <https://jestjs.io/docs/timer-mocks>
- Wikipedia, «Flaky test». <https://en.wikipedia.org/wiki/Flaky_test>
