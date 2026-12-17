---
title: Objeto humilde
slug: objeto-humilde
category: testing
kind: pattern
summary: Saca la lógica del código que es difícil de probar (interfaz, temporizadores, callbacks de frameworks, E/S) y llévala a un componente separado y fácil de probar, dejando atrás una capa delgada demasiado simple para necesitar pruebas.
aliases:
  - Diálogo humilde
  - Ejecutable humilde
  - Vista humilde
  - Humble Object
  - Humble Dialog
  - Humble Executable
  - Humble View
tags:
  - testability
  - unit-testing
  - separation-of-concerns
  - boundaries
related:
  - núcleo-funcional-capa-imperativa
  - vista-pasiva
  - modelo-vista-presentador
  - arquitectura-hexagonal
  - doble-de-prueba
  - costura
  - inyección-de-dependencias
  - modelo-de-presentación
---
# Objeto humilde

## Resumen

Hay código que es difícil de probar por el lugar donde se ejecuta: dentro de un framework de interfaz, en un temporizador, en un callback de una cola de mensajes, detrás de una transacción de base de datos. El patrón objeto humilde (humble object) divide ese componente en dos. Todas las decisiones se mueven a un objeto o una función simples que puedes probar de forma rápida y directa. Lo que queda en la frontera, el objeto humilde, solo reúne las entradas, llama a la lógica y aplica el resultado, y se mantiene tan simple que apenas necesita pruebas.

## También conocido como

Diálogo humilde (humble dialog), por el artículo de Michael Feathers de 2002 «The Humble Dialog Box», que aplicaba la idea a los diálogos de escritorio. Gerard Meszaros lo generalizó en *xUnit Test Patterns* y nombró variaciones como Humble Dialog, Humble Executable y Humble Transaction Controller. Vista humilde (humble view) es común en las discusiones de arquitectura de interfaces.

## Intención

Hacer comprobable la lógica cuando está fuertemente acoplada a un entorno que es lento, asíncrono o incómodo de construir en una prueba, separando esa lógica del código atado al entorno que la aloja.

## Problema

Una clínica médica envía recordatorios por mensaje de texto antes de las citas: uno 24 horas antes y otro 2 horas antes. Un trabajo programado se ejecuta cada cinco minutos. La primera versión tiene este aspecto:

```typescript
cron.schedule("*/5 * * * *", async () => {
  const { rows } = await db.query("select * from appointments where starts_at < now() + interval '25 hours'");
  for (const appt of rows) {
    const hoursLeft = (appt.starts_at.getTime() - Date.now()) / 3_600_000;
    if (appt.status === "canceled" || !appt.phone) continue;
    if (hoursLeft <= 24 && !(await alreadySent(appt.id, 24))) { /* format, send, record */ }
    if (hoursLeft <= 2 && !(await alreadySent(appt.id, 2))) { /* format, send, record */ }
  }
});
```

Las reglas de negocio viven dentro de un callback de cron, mezcladas con SQL, el reloj del sistema y un cliente de SMS. Para probar «no envíes el recordatorio de 24 horas si la cita se reservó solo con tres horas de anticipación» necesitas una base de datos con fixtures, un servidor de SMS falso, una forma de disparar el callback y control sobre `Date.now()`. Cada prueba tarda segundos y es frágil. Así que el equipo escribe tres pruebas, y el bug en el que las personas pacientes que reservan tarde reciben dos mensajes en un minuto llega a producción.

La misma forma aparece en todas partes: un componente de React que calcula descuentos dentro de un gestor de eventos, un gestor de Lambda que valida y enruta dentro del callback del framework, un consumidor de mensajes que decide los reintentos dentro del gestor del cliente del broker. La lógica es simple. El entorno la hace cara de alcanzar.

## Contexto y fuerzas

- **Algunos entornos se resisten a las pruebas.** Los toolkits de interfaz, los programadores de tareas, los servidores, los brokers de mensajes y las transacciones necesitan una preparación pesada, tiempo real o infraestructura real.
- **La lógica merece pruebas rápidas.** Las decisiones de negocio tienen muchos casos y cambian a menudo; necesitan pruebas baratas y exhaustivas.
- **Los simulados pueden tapar el problema.** Simular el framework te permite probar, pero las pruebas se acoplan a los detalles del framework y siguen ejecutando la lógica en un anfitrión incómodo.
- **El código de frontera tiene que existir de todas formas.** Algo debe leer el reloj, consultar la base de datos y enviar el mensaje.
- **La integración sigue importando.** Separar la lógica no demuestra que el cableado funcione; todavía necesitas algunas pruebas a través de la frontera real.
- **Dividir de más cuesta legibilidad.** Separar cada gestor de dos líneas en dos componentes hace más difícil de seguir el código simple.

## Solución

Divide el componente difícil de probar en dos partes:

- **Lógica comprobable**: una función o un objeto simples que reciben todo lo que necesitan como argumentos (datos, la hora actual, configuración) y devuelven las decisiones como valores (qué enviar, qué mostrar, qué confirmar). No sabe nada del framework.
- **Objeto humilde**: la parte que debe vivir en el entorno incómodo. Reúne las entradas del entorno, llama a la lógica y ejecuta las decisiones devueltas. No contiene condicionales que valga la pena probar; idealmente es código en línea recta.

Los participantes son:

- **Entorno**: el framework, el programador de tareas, el toolkit de interfaz o la infraestructura que llama al objeto humilde.
- **Objeto humilde**: un adaptador delgado entre el entorno y la lógica.
- **Componente de lógica**: las decisiones extraídas, probadas directamente con [pruebas unitarias](https://en.wikipedia.org/wiki/Unit_testing) rápidas.
- **Valores de decisión**: datos simples que la lógica devuelve y que el objeto humilde aplica, como una lista de recordatorios por enviar o un modelo de vista para mostrar.

Hay dos formas de conectar las partes. En la primera, la lógica devuelve valores y el objeto humilde actúa sobre ellos, lo que convierte la lógica en una función pura y no necesita ningún [Doble de prueba](../doble-de-prueba/). En la segunda, la lógica vuelve a llamar al objeto humilde mediante una interfaz (`view.showError(...)`), y las pruebas sustituyen la vista por una falsa. Meszaros describe ambas; la primera suele ser más fácil de probar y de razonar.

Cómo se relaciona con entradas parecidas:

- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/) es un estilo arquitectónico que empuja todos los efectos secundarios a una capa exterior en todo un programa. El objeto humilde es un movimiento local, motivado por las pruebas, que puedes hacer en cualquier frontera incómoda individual, y la lógica extraída no necesita ser puramente funcional.
- La [Vista pasiva](../vista-pasiva/) y el [Modelo-vista-presentador](../modelo-vista-presentador/) son el objeto humilde aplicado a las interfaces de usuario: la vista pasa a ser humilde, el presentador guarda la lógica.
- En la [Arquitectura hexagonal](../arquitectura-hexagonal/), los adaptadores cumplen el papel humilde alrededor de un núcleo comprobable.

## Estructura

```mermaid
flowchart LR
    Env["Environment<br/>(scheduler, UI, broker)"] --> H["Humble object<br/>gather, call, apply"]
    H -->|inputs as plain data| L["Logic<br/>pure decisions"]
    L -->|decisions as plain data| H
    H --> IO["Side effects<br/>(DB, SMS, DOM)"]
    T["Fast unit tests"] --> L
    IT["Few integration tests"] -.-> H
```

El entorno llama al objeto humilde. El objeto humilde lee lo que necesita, se lo entrega a la lógica como datos simples, recibe datos simples de vuelta y los aplica. Las pruebas unitarias rápidas apuntan directamente a la lógica y cubren cada regla. Un pequeño número de pruebas de integración más lentas ejercitan el objeto humilde para verificar el cableado.

## Ejemplo

Primero, la lógica extraída. Recibe las citas, el conjunto de recordatorios ya enviados, la hora actual y una política, y devuelve los recordatorios por enviar. No toca ningún reloj, base de datos ni red.

```typescript
// reminders/plan.ts
export interface Appointment {
  id: string;
  patientFirstName: string;
  phone: string | null;
  startsAt: Date;
  timeZone: string; // IANA zone of the clinic, for example "America/Chicago"
  status: "booked" | "canceled";
}

export interface ReminderPolicy {
  leadTimesHours: readonly number[]; // for example [24, 2]
}

export interface Reminder {
  key: string; // appointmentId:leadHours, used for idempotency
  appointmentId: string;
  phone: string;
  message: string;
}

const HOUR_MS = 3_600_000;

export function planReminders(
  appointments: readonly Appointment[],
  alreadySent: ReadonlySet<string>,
  now: Date,
  policy: ReminderPolicy,
): Reminder[] {
  const reminders: Reminder[] = [];
  const leads = [...policy.leadTimesHours].sort((a, b) => a - b); // closest first

  for (const appt of appointments) {
    if (appt.status !== "booked" || !appt.phone) continue;
    const msUntilStart = appt.startsAt.getTime() - now.getTime();
    if (msUntilStart <= 0) continue;

    // Only the closest due reminder matters; a late booking should not get two texts at once.
    const due = leads.find((lead) => msUntilStart <= lead * HOUR_MS);
    if (due === undefined) continue;

    const key = `${appt.id}:${due}`;
    if (alreadySent.has(key)) continue;

    const time = new Intl.DateTimeFormat("en-US", {
      timeZone: appt.timeZone, weekday: "long", hour: "numeric", minute: "2-digit",
    }).format(appt.startsAt);
    reminders.push({
      key,
      appointmentId: appt.id,
      phone: appt.phone,
      message: `Hi ${appt.patientFirstName}, this is a reminder of your appointment on ${time}. Reply C to cancel.`,
    });
  }
  return reminders;
}
```

Después, el objeto humilde. Lee el reloj y la base de datos, llama a la lógica y envía. Hay un bucle y ninguna decisión de negocio.

```typescript
// reminders/job.ts
import { planReminders, type Appointment } from "./plan";

interface Db {
  query<Row>(sql: string, params?: unknown[]): Promise<{ rows: Row[] }>;
}
interface SmsClient {
  send(to: string, body: string): Promise<void>;
}

export async function runReminderJob(db: Db, sms: SmsClient, now: Date = new Date()): Promise<number> {
  const { rows: appointments } = await db.query<Appointment>(
    `select id, patient_first_name as "patientFirstName", phone, starts_at as "startsAt",
            time_zone as "timeZone", status
       from appointments where starts_at between $1 and $1::timestamptz + interval '25 hours'`,
    [now],
  );
  const { rows: sent } = await db.query<{ key: string }>(
    "select key from reminders_sent where sent_at > $1::timestamptz - interval '2 days'", [now],
  );

  const reminders = planReminders(appointments, new Set(sent.map((r) => r.key)), now, { leadTimesHours: [24, 2] });

  for (const reminder of reminders) {
    await sms.send(reminder.phone, reminder.message);
    await db.query("insert into reminders_sent (key, sent_at) values ($1, $2) on conflict do nothing", [reminder.key, now]);
  }
  return reminders.length;
}

// Wiring, at the process entry point:
// cron.schedule("*/5 * * * *", () => runReminderJob(pool, smsClient));
```

Las pruebas de las reglas son rápidas, síncronas y no necesitan dobles. El tiempo es solo un argumento.

```typescript
// reminders/plan.test.ts
import { describe, expect, it } from "vitest";
import { planReminders, type Appointment } from "./plan";

const policy = { leadTimesHours: [24, 2] } as const;
const now = new Date("2026-04-13T15:00:00Z");
const hoursFromNow = (h: number) => new Date(now.getTime() + h * 3_600_000);

const appointment = (overrides: Partial<Appointment> = {}): Appointment => ({
  id: "appt-1", patientFirstName: "Sam", phone: "+15555550100",
  startsAt: hoursFromNow(20), timeZone: "America/Chicago", status: "booked", ...overrides,
});

describe("planReminders", () => {
  it("sends the 24-hour reminder once the window opens", () => {
    const [reminder] = planReminders([appointment()], new Set(), now, policy);
    expect(reminder?.key).toBe("appt-1:24");
    expect(reminder?.message).toContain("Tuesday");
  });

  it("sends only the 2-hour reminder for a late booking", () => {
    const reminders = planReminders([appointment({ startsAt: hoursFromNow(1.5) })], new Set(), now, policy);
    expect(reminders.map((r) => r.key)).toEqual(["appt-1:2"]);
  });

  it("does not resend a reminder that was already sent", () => {
    expect(planReminders([appointment()], new Set(["appt-1:24"]), now, policy)).toEqual([]);
  });

  it("skips canceled appointments and patients without a phone", () => {
    const appts = [appointment({ status: "canceled" }), appointment({ id: "appt-2", phone: null })];
    expect(planReminders(appts, new Set(), now, policy)).toEqual([]);
  });

  it("sends nothing for appointments that have already started", () => {
    expect(planReminders([appointment({ startsAt: hoursFromNow(-0.5) })], new Set(), now, policy)).toEqual([]);
  });
});
```

El bug de las reservas tardías del planteamiento del problema ahora es una prueba de una línea que se ejecuta en un milisegundo. El humilde `runReminderJob` recibe una o dos pruebas de integración contra una base de datos de prueba real y un cliente de SMS falso, para verificar que el SQL y el cableado estén bien.

## Cuándo usarlo

- La lógica vive dentro de un callback de framework, un gestor de eventos de interfaz, un trabajo programado, un gestor serverless o un consumidor de mensajes, y probarla requiere arrancar ese entorno.
- Las pruebas dependen del tiempo real, de hilos o de la entrega asíncrona, y por eso son lentas o intermitentes.
- Te descubres simulando las entrañas de un framework para alcanzar unas cuantas líneas de reglas de negocio.
- Un componente de interfaz mezcla el renderizado con cálculos o validaciones que merecen pruebas exhaustivas.
- Estás añadiendo pruebas a código heredado y necesitas una forma segura e incremental de sacar las reglas de un anfitrión imposible de probar.

## Cuándo no usarlo

- El componente no tiene lógica real; solo conecta un framework con un servicio. Dividirlo añade un archivo y ningún valor de prueba.
- El entorno ya es barato de probar, como un framework de funciones puras o una biblioteca de interfaz con pruebas de componentes rápidas y fiables.
- El riesgo interesante es la integración misma (la corrección del SQL, la configuración del framework); extraer la lógica no prueba eso, así que invierte en pruebas de integración.
- Extraerla requeriría pasar tanto estado del entorno a través de la frontera que el componente de lógica se convertiría en un espejo del framework.
- El código es un prototipo de vida corta donde la inversión en pruebas no se va a recuperar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica obtiene pruebas rápidas, deterministas y exhaustivas | Dos componentes donde había uno |
| Las pruebas necesitan pocos dobles de prueba o ninguno | La parte humilde aún necesita algunas pruebas de integración |
| El tiempo, la aleatoriedad y la E/S pasan a ser entradas explícitas | Mapear datos a través de la frontera añade código |
| La lógica pasa a ser reutilizable en otros anfitriones (CLI, API, trabajo) | Con el tiempo la lógica puede volver a filtrarse al lado humilde |
| Hace visible la frontera entre política y mecanismo | El abuso fragmenta código simple en capas innecesarias |

La tensión central es cuán humilde debe ser lo «humilde». El patrón solo funciona si el código de frontera es tan simple que no hacerle pruebas unitarias es un riesgo razonable. Cada condicional que se vuelve a colar en la capa («solo sáltate este caso aquí») es lógica que escapó de sus pruebas. Una regla práctica: si una línea del objeto humilde podría estar mal de una forma que una prueba de integración no detectaría en la primera ejecución, pertenece al componente de lógica.

## Notas de implementación

- **Pasa el tiempo como dato.** Lee el reloj una sola vez en el objeto humilde y pásale `now`. Lo mismo vale para los números aleatorios, las variables de entorno y la configuración.
- **Devuelve decisiones, no efectos.** Una lista de recordatorios, un modelo de vista o un objeto comando es más fácil de afirmar que las llamadas a un simulado.
- **Mantén la capa en línea recta.** Los bucles sobre las decisiones devueltas están bien; las ramas basadas en reglas de negocio no.
- **Haz idempotentes los efectos.** El objeto humilde puede caerse a mitad de aplicar las decisiones. Claves como `appt-1:24` con `on conflict do nothing` mantienen segura una nueva ejecución.
- **Prueba la capa con moderación pero de verdad.** Una o dos pruebas de integración contra infraestructura real detectan errores de cableado y de consultas que las pruebas unitarias nunca detectarán.
- **Úsalo como técnica para código heredado.** La [Costura](../costura/) y las técnicas de brote (sprout) de Michael Feathers combinan de forma natural con el objeto humilde: extrae primero la lógica, después haz crecer las pruebas a su alrededor.
- **Inyecta las dependencias en el borde.** El objeto humilde recibe su base de datos y sus clientes mediante parámetros o la [Inyección de dependencias](../inyección-de-dependencias/), lo que también facilita preparar sus pruebas de integración.
- **Para las interfaces, elige un patrón de presentación.** La [Vista pasiva](../vista-pasiva/), el [Modelo de presentación](../modelo-de-presentación/) y el [Modelo-vista-presentador](../modelo-vista-presentador/) son formas establecidas de hacer humilde una vista.

## Usos conocidos

- Los frameworks de Modelo-Vista-Presentador y Modelo-Vista-VistaModelo, en plataformas de escritorio y móviles, mantienen humildes las vistas para que los presentadores y los modelos de vista se puedan probar de forma unitaria.
- *Clean Architecture* de Robert C. Martin describe a los presentadores y las vistas como una aplicación del patrón objeto humilde en las fronteras arquitectónicas.
- Las recomendaciones para plataformas serverless como AWS Lambda suelen aconsejar mantener delgado el gestor y mover la lógica a módulos que se puedan probar por separado, que es este patrón aplicado a los gestores de funciones.
- La charla «Boundaries» de Gary Bernhardt popularizó el estilo muy relacionado de núcleo funcional y capa imperativa, construido sobre la misma separación.

## Patrones relacionados

- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): la misma división aplicada como estilo para toda la arquitectura con un núcleo puro.
- [Vista pasiva](../vista-pasiva/): una vista humilde que el presentador controla por completo.
- [Modelo-vista-presentador](../modelo-vista-presentador/): el patrón de presentación que saca la lógica de interfaz de la vista humilde.
- [Modelo de presentación](../modelo-de-presentación/): el estado y la lógica de la vista en un modelo comprobable, con una vista delgada que se liga a él.
- [Arquitectura hexagonal](../arquitectura-hexagonal/): los adaptadores son objetos humildes alrededor de un núcleo de aplicación comprobable.
- [Doble de prueba](../doble-de-prueba/): necesario cuando la lógica vuelve a llamar al lado humilde; evitable cuando devuelve valores.
- [Costura](../costura/): el concepto de código heredado para los lugares donde puedes alterar el comportamiento para las pruebas, que a menudo crea esta división.
- [Inyección de dependencias](../inyección-de-dependencias/): le da infraestructura al objeto humilde sin fijarla en el código.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Humble Object y sus variaciones. <http://xunitpatterns.com/Humble%20Object.html>
- Michael Feathers, «The Humble Dialog Box», Object Mentor, 2002.
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004.
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. Capítulo «Presenters and Humble Objects».
- Martin Fowler, «Passive View», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Gary Bernhardt, «Boundaries», charla en SCNA, 2012. <https://www.destroyallsoftware.com/talks/boundaries>
- Vladimir Khorikov, *Unit Testing: Principles, Practices, and Patterns*, Manning, 2020. Discute el enfoque del objeto humilde para separar la lógica del dominio de los controladores. <https://www.manning.com/books/unit-testing>
- Wikipedia, «Separation of concerns». <https://en.wikipedia.org/wiki/Separation_of_concerns>
