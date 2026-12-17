---
title: Lenguaje ubicuo
slug: lenguaje-ubicuo
category: domain-driven-design
kind: pattern
summary: "Construye con las personas expertas en el dominio un vocabulario compartido y preciso, y úsalo en todas partes: en la conversación, los documentos, las pruebas y el código."
aliases:
  - Lenguaje del dominio
  - Lenguaje compartido
  - Ubiquitous Language
  - Domain Language
  - Shared Language
tags:
  - domain-modeling
  - collaboration
  - naming
  - strategic-design
related:
  - contexto-delimitado
  - mapa-de-contextos
  - modelo-de-dominio
  - interfaz-que-revela-la-intención
  - event-storming
  - objeto-de-valor
  - capa-anticorrupción
  - dominio-central
---
# Lenguaje ubicuo

## Resumen

Un lenguaje ubicuo es un vocabulario que las personas desarrolladoras y las expertas en el dominio construyen juntas y luego usan sin traducción: en las reuniones, en los tickets, en los nombres de las pruebas y en los nombres de clases, métodos y eventos. Cuando una palabra cambia en la conversación, cambia en el código, y cuando el código necesita un concepto nuevo, el equipo busca con las personas expertas la palabra para nombrarlo. El lenguaje se limita a un [Contexto delimitado](../contexto-delimitado/), donde cada término tiene exactamente un significado.

## También conocido como

Lenguaje del dominio (Domain Language), lenguaje compartido (Shared Language). Eric Evans introdujo el nombre en *Domain-Driven Design* (2003); algunos equipos simplemente lo llaman «el glosario», aunque un glosario es solo un artefacto del lenguaje, no el lenguaje en sí.

## Intención

Eliminar la capa de traducción entre cómo habla el negocio de su trabajo y cómo lo modela el software, para que los malentendidos salgan a la luz temprano, el modelo se mantenga honesto y el código pueda ser leído y cuestionado por las personas que mejor conocen el dominio.

## Problema

Imagina a un equipo que construye software de agenda para una red de clínicas de fisioterapia. Quienes gestionan las clínicas hablan de *citas*, *reservas*, *inasistencias*, *cancelaciones tardías* y la *lista de espera*. Las personas desarrolladoras hablan de *slots*, *registros* y una columna *status* con valores del 0 al 6. La persona dueña del producto escribe los tickets en un tercer dialecto: «Cuando el usuario cancele el slot con menos de 24 h, activa la bandera para que facturación lo recoja».

Cada conversación necesita un traductor. Una administradora dice: «Una inasistencia después de una reprogramación tardía sigue contando como cancelación tardía para el cargo», y una persona desarrolladora tiene que mapear eso a «status 4 después de status 2 con `modifiedAt` dentro de las 24 horas antes de `slotStart`». Algunas de esas traducciones están mal, y nadie lo nota porque quienes gestionan no pueden leer el código y quienes desarrollan no entienden del todo la política. El error aparece tres meses después como un paciente al que se le cobró dos veces.

Peor aún, las palabras de quienes desarrollan se alejan de la realidad. «Slot» en el código significa tanto un periodo abierto en el calendario de un terapeuta como una cita reservada, según un `patientId` que admite nulos. Cuando el negocio pide sesiones grupales, donde un periodo tiene varios pacientes, no hay un lugar limpio para poner el cambio, porque el código nunca tuvo el concepto de una cita como algo distinto de la disponibilidad. El modelo se construyó sobre un vocabulario que el dominio nunca usó, así que no puede crecer como crece el dominio.

Este es el problema que atiende el lenguaje ubicuo: dos grupos de personas inteligentes que no logran entenderse del todo, y una base de código que codifica el malentendido.

## Contexto y fuerzas

- **Las personas expertas en el dominio y las desarrolladoras piensan distinto.** Las expertas conocen las reglas, las excepciones y la historia; las desarrolladoras saben lo que el software puede hacer. Ningún grupo puede producir un buen modelo por sí solo.
- **La traducción pierde información.** Cada vez que un concepto se reformula con otras palabras, se pierden matices. Varias traducciones en cadena pierden mucho.
- **El lenguaje natural es ambiguo.** La misma palabra ([polisemia](https://en.wikipedia.org/wiki/Polysemy)) puede significar cosas distintas para ventas, facturación y operaciones. «Cliente», «cuenta» y «pedido» son notorios.
- **El código es la autoridad final.** Digan lo que digan los documentos, el sistema en ejecución hace lo que dice el código. Si el código usa palabras distintas, el significado del código gana por omisión.
- **El lenguaje debe evolucionar.** A medida que el equipo aprende, encuentra mejores palabras y distinciones más finas. Un vocabulario congelado congela el modelo.
- **La precisión cuesta esfuerzo.** Ponerse de acuerdo sobre qué significa «activo», y nombrar los otros estados, requiere conversaciones incómodas. Saltárselas es más barato hoy y más caro después.

## Solución

Haz del modelo la columna vertebral de un lenguaje que todo el equipo, incluidas las personas expertas, usa para todo lo relacionado con el sistema. En palabras de Evans, el equipo debería comprometerse a ejercitar ese lenguaje sin descanso en toda la comunicación dentro del equipo y en el código.

En la práctica eso significa:

- **Los nombres en el código vienen del dominio.** Las clases, los métodos, los eventos, los módulos, las tablas de la base de datos cuando sea práctico y los nombres de las pruebas usan los términos que usan las personas expertas. Si ellas dicen «reprogramar», el método es `reschedule`, no `updateSlot`.
- **Los conceptos nuevos reciben palabras nuevas, acordadas con las personas expertas.** Cuando quienes desarrollan descubren una distinción que el dominio no ha nombrado (por ejemplo, la diferencia entre disponibilidad y una cita), buscan un nombre con las personas expertas en lugar de inventar uno privado.
- **Cambiar el lenguaje significa cambiar el modelo.** Si las personas expertas empiezan a decir «sesión» en lugar de «cita» porque llegan las sesiones grupales, eso es un cambio de modelo, y el código se refactoriza para coincidir.
- **La ambigüedad es una señal.** Cuando un término significa dos cosas, divídelo en dos términos o reconoce que estás cruzando hacia otro [Contexto delimitado](../contexto-delimitado/).
- **Habla el modelo en voz alta.** Evans recomienda recorrer escenarios en términos del modelo: «Cuando un paciente no asiste a una cita reprogramada, se aplica el cargo por cancelación tardía». Las oraciones torpes revelan modelos torpes.

Los participantes son:

- **Personas expertas en el dominio**: quienes hacen o son dueñas del trabajo, y quienes arbitran qué significan las palabras.
- **Personas desarrolladoras**: quienes convierten el lenguaje en un [Modelo de dominio](../modelo-de-dominio/) y exponen sus huecos.
- **El modelo y su código**: la forma ejecutable del lenguaje.
- **Artefactos de apoyo**: un glosario corto, diagramas, ejemplos de escenarios y pruebas de aceptación escritas en el lenguaje. Apoyan al lenguaje; no reemplazan hablarlo.

## Estructura

```mermaid
flowchart LR
    Experts[Domain experts] -- "scenarios, rules, terms" --> Talk((Shared conversations))
    Devs[Developers] -- "questions, model sketches" --> Talk
    Talk --> Lang[Ubiquitous Language]
    Lang --> Code[Model and code names]
    Lang --> Tests[Tests and examples]
    Lang --> Docs[Glossary and diagrams]
    Code -- "awkward names reveal gaps" --> Talk
    Tests -- "failing scenarios refine terms" --> Talk
```

El lenguaje nace en la conversación entre las personas expertas y las desarrolladoras, a menudo durante talleres como [Event Storming](../event-storming/). Fluye hacia el código, las pruebas y los documentos. La fricción en el código (un nombre de método que no puedes explicar a una persona experta, un escenario de prueba que la persona experta disputa) vuelve a la conversación, que refina el lenguaje. El ciclo nunca termina realmente; se ralentiza a medida que el modelo madura.

## Ejemplo

Este es el código de agenda antes de que el equipo adoptara el vocabulario de las personas expertas. Funciona, pero nadie que gestione una clínica podría revisarlo.

```typescript
// Before: developer vocabulary
interface Slot {
  id: string;
  therapistId: string;
  start: Date;
  patientId: string | null;
  status: number; // 0 open, 1 booked, 2 moved, 3 canceled, 4 noshow, 5 done, 6 late
}

function updateSlot(slot: Slot, newStatus: number, now: Date): Slot {
  const hoursBefore = (slot.start.getTime() - now.getTime()) / 3_600_000;
  if (newStatus === 3 && hoursBefore < 24) return { ...slot, status: 6 };
  return { ...slot, status: newStatus };
}
```

Después de varias sesiones con quienes gestionan las clínicas, el equipo acordó estos términos: una *ventana de disponibilidad* es tiempo que ofrece un terapeuta; una *cita* es la reserva de un paciente en ese tiempo; una cita puede estar *reservada*, *reprogramada*, *cancelada*, *atendida* o ser una *inasistencia*; una cancelación con menos de 24 horas antes del inicio es una *cancelación tardía*, que genera un *cargo por cancelación tardía*. El código ahora dice exactamente eso.

```typescript
type AppointmentId = string & { readonly __brand: "AppointmentId" };
type PatientId = string & { readonly __brand: "PatientId" };
type TherapistId = string & { readonly __brand: "TherapistId" };

type AppointmentStatus = "booked" | "canceled" | "lateCanceled" | "attended" | "noShow";

export type AppointmentEvent =
  | { type: "AppointmentRescheduled"; appointmentId: AppointmentId; from: Date; to: Date }
  | { type: "AppointmentCanceled"; appointmentId: AppointmentId; late: boolean }
  | { type: "PatientMarkedNoShow"; appointmentId: AppointmentId }
  | { type: "LateCancellationFeeIncurred"; appointmentId: AppointmentId; patientId: PatientId };

export class CancellationPolicy {
  constructor(private readonly lateWindowHours = 24) {}

  isLateCancellation(startsAt: Date, canceledAt: Date): boolean {
    const hoursNotice = (startsAt.getTime() - canceledAt.getTime()) / 3_600_000;
    return hoursNotice < this.lateWindowHours;
  }
}

export class Appointment {
  private status: AppointmentStatus = "booked";
  private wasRescheduledLate = false;

  constructor(
    readonly id: AppointmentId,
    readonly patientId: PatientId,
    readonly therapistId: TherapistId,
    private startsAt: Date,
  ) {}

  reschedule(to: Date, at: Date, policy: CancellationPolicy): AppointmentEvent[] {
    this.ensureStillBooked();
    const from = this.startsAt;
    this.wasRescheduledLate = policy.isLateCancellation(from, at);
    this.startsAt = to;
    return [{ type: "AppointmentRescheduled", appointmentId: this.id, from, to }];
  }

  cancel(at: Date, policy: CancellationPolicy): AppointmentEvent[] {
    this.ensureStillBooked();
    const late = policy.isLateCancellation(this.startsAt, at);
    this.status = late ? "lateCanceled" : "canceled";
    const events: AppointmentEvent[] = [{ type: "AppointmentCanceled", appointmentId: this.id, late }];
    if (late) events.push(this.lateCancellationFee());
    return events;
  }

  markNoShow(): AppointmentEvent[] {
    this.ensureStillBooked();
    this.status = "noShow";
    const events: AppointmentEvent[] = [{ type: "PatientMarkedNoShow", appointmentId: this.id }];
    // Clinic rule: a no-show after a late reschedule is charged like a late cancellation.
    if (this.wasRescheduledLate) events.push(this.lateCancellationFee());
    return events;
  }

  get currentStatus(): AppointmentStatus {
    return this.status;
  }

  private lateCancellationFee(): AppointmentEvent {
    return { type: "LateCancellationFeeIncurred", appointmentId: this.id, patientId: this.patientId };
  }

  private ensureStillBooked(): void {
    if (this.status !== "booked") {
      throw new Error(`Appointment ${this.id} is ${this.status}, not booked`);
    }
  }
}
```

Las pruebas se leen como las oraciones de la propia administradora, así que puedes recorrerlas juntos y preguntar: «¿Esto es correcto?».

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const policy = new CancellationPolicy();
const at = (iso: string) => new Date(iso);

test("a no-show after a late reschedule incurs the late-cancellation fee", () => {
  const appointment = new Appointment(
    "apt-17" as AppointmentId, "pat-4" as PatientId, "thr-2" as TherapistId,
    at("2026-03-10T09:00:00Z"),
  );
  appointment.reschedule(at("2026-03-11T09:00:00Z"), at("2026-03-09T18:00:00Z"), policy);

  const events = appointment.markNoShow();

  assert.deepEqual(events.map((e) => e.type), ["PatientMarkedNoShow", "LateCancellationFeeIncurred"]);
});

test("canceling two days ahead is not a late cancellation", () => {
  const appointment = new Appointment(
    "apt-18" as AppointmentId, "pat-4" as PatientId, "thr-2" as TherapistId,
    at("2026-03-12T09:00:00Z"),
  );
  appointment.cancel(at("2026-03-10T08:00:00Z"), policy);
  assert.equal(appointment.currentStatus, "canceled");
});
```

Mira lo que cambió. Los números mágicos se convirtieron en estados con nombre que las personas expertas reconocen. Una regla que vivía en la cabeza de alguien («una inasistencia después de una reprogramación tardía cuenta como cancelación tardía») se convirtió en una línea de código visible con las palabras de las personas expertas. Los eventos se nombran en pasado, como el personal de la clínica describe lo que pasó, lo que los convierte en ejemplos naturales de [Evento de dominio](../evento-de-dominio/). Y la idea separada de una ventana de disponibilidad ahora queda libre para modelarse por su cuenta, que es exactamente lo que necesitarán las sesiones grupales.

## Cuándo usarlo

- Estás construyendo un [Modelo de dominio](../modelo-de-dominio/) para un dominio con reglas reales y personas expertas reales, donde equivocarse en las reglas sale caro.
- Las personas desarrolladoras y el negocio se malinterpretan una y otra vez, o los errores se remontan a un requisito que «todos entendieron distinto».
- La revisión de código se atasca una y otra vez en «¿qué significa en realidad esta bandera?».
- Estás empezando trabajo de diseño guiado por el dominio (DDD): el lenguaje va primero, y los patrones tácticos se construyen sobre él.
- Varios equipos o departamentos usan las mismas palabras con significados distintos, y necesitas descubrir dónde están las fronteras.

## Cuándo no usarlo

- Para software puramente técnico sin un dominio de negocio del cual hablar (una biblioteca de compresión, un driver de dispositivo). Usa vocabulario técnico preciso en su lugar; no hay personas expertas en el dominio con quienes alinearse.
- Para aplicaciones CRUD simples (crear, leer, actualizar, borrar) donde el modelo de datos es el dominio y basta un [Guion de transacción](../guion-de-transacción/). Un glosario ligero es suficiente.
- Como un diccionario para toda la empresa que obliga a cada departamento a usar un solo significado de «cliente». Un lenguaje ubicuo es válido dentro de un [Contexto delimitado](../contexto-delimitado/); forzarlo más allá crea un modelo inflado y comprometido.
- Cuando no hay ningún acceso a personas expertas en el dominio. Todavía puedes nombrar bien las cosas, pero no puedes construir un lenguaje compartido en solitario; sé honesto en que estás adivinando.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Menos malentendidos entre el negocio y las personas desarrolladoras | Requiere tiempo sostenido de las personas expertas en el dominio, que suelen estar ocupadas |
| Las personas expertas pueden leer y cuestionar las pruebas e incluso el código | Acordar términos precisos puede ser lento y políticamente delicado |
| Los huecos del modelo salen a la luz temprano como oraciones torpes | Renombrar el código cuando cambia el lenguaje tiene un coste real de refactorización |
| Las personas nuevas en el equipo aprenden juntos el dominio y el código | Los términos del dominio pueden chocar con términos técnicos o nombres de frameworks |
| Hace visibles las fronteras de contexto donde las palabras cambian de significado | Un glosario que nadie mantiene se desvía y da una falsa confianza |

La tensión central está entre la precisión y el esfuerzo. Un lenguaje de verdad compartido exige conversación, renombrado y refactorización continuos, lo que compite con entregar funcionalidades. Los equipos que tratan el glosario como un documento que se escribe una vez pagan el coste sin el beneficio. Pon el esfuerzo donde el dominio es complejo y valioso, tu [Dominio central](../dominio-central/), y acepta un toque más ligero para las áreas de apoyo.

## Notas de implementación

- **Escucha la traducción.** Cuando alguien dice «eso es básicamente un...» o «en el código lo llamamos...», has encontrado un hueco.
- **Deja que las personas expertas ganen las disputas de nombres en el modelo de dominio.** Las personas desarrolladoras son dueñas de los nombres técnicos (adaptadores, repositorios, controladores); las expertas son dueñas de los nombres del dominio.
- **Prefiere las palabras específicas a las genéricas.** `Manager`, `Processor`, `Data`, `Info` y `Status` con códigos numéricos son señales de alerta. Consulta [Interfaz que revela la intención](../interfaz-que-revela-la-intención/).
- **Escribe las pruebas de aceptación en el lenguaje.** Los escenarios Given/When/Then en términos del dominio sirven también como un glosario vivo que no puede alejarse del código.
- **Mantén un glosario corto junto al código.** Un archivo markdown en el módulo, revisado en los pull requests, le gana a una página de wiki que nadie actualiza.
- **Cuida la traducción en los bordes.** Otros contextos y sistemas externos usarán sus propias palabras. Traduce en la frontera con una [Capa anticorrupción](../capa-anticorrupción/) en lugar de dejar que se filtren los términos ajenos.
- **Atento a las palabras que se dividen.** Si «reserva» significa una cosa en la recepción y otra en facturación, eso es evidencia de dos contextos, que un [Mapa de contextos](../mapa-de-contextos/) debería registrar.
- **Inglés frente al idioma local.** Los equipos cuyas personas expertas hablan otro idioma a veces conservan los términos del dominio sin traducir dentro de código que por lo demás está en inglés. Eso está bien si mantiene honesto el lenguaje.

## Usos conocidos

- Los propios ejemplos de Evans en *Domain-Driven Design*, incluido el modelo de transporte de carga, muestran el lenguaje evolucionando a medida que el equipo aprende.
- Las herramientas de desarrollo guiado por el comportamiento (BDD) como Cucumber usan escenarios Gherkin escritos en el lenguaje del dominio, una forma común de hacer ejecutable el lenguaje.
- La guía de Microsoft sobre el análisis de dominio para microservicios parte del lenguaje ubicuo de cada contexto delimitado.
- Los talleres de Event Storming, creados por Alberto Brandolini, se usan mucho para descubrir el lenguaje de un dominio mediante los eventos de dominio.

## Patrones relacionados

- [Contexto delimitado](../contexto-delimitado/): la frontera dentro de la cual rige un lenguaje ubicuo; un término con dos significados implica dos contextos.
- [Mapa de contextos](../mapa-de-contextos/): muestra cómo se relacionan los lenguajes de los distintos contextos y dónde ocurre la traducción.
- [Modelo de dominio](../modelo-de-dominio/): el modelo de objetos que expresa el lenguaje en código.
- [Interfaz que revela la intención](../interfaz-que-revela-la-intención/): nombrar las operaciones por lo que significan, la disciplina del lenguaje a nivel de código.
- [Event Storming](../event-storming/): un formato de taller para descubrir rápido el lenguaje.
- [Objeto de valor](../objeto-de-valor/): les da nombre a pequeños conceptos del dominio que de otro modo serían primitivos.
- [Capa anticorrupción](../capa-anticorrupción/): protege el lenguaje del vocabulario ajeno en los puntos de integración.
- [Dominio central](../dominio-central/): donde invertir en un lenguaje rico rinde más.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 2, «Communication and the Use of Language». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Martin Fowler, «UbiquitousLanguage», martinfowler.com, 2006. <https://martinfowler.com/bliki/UbiquitousLanguage.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
- Alberto Brandolini, *Introducing EventStorming*, Leanpub.
- Microsoft, «Use domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Wikipedia, «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
