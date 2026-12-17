---
title: Sirviente
slug: sirviente
category: object-oriented-design
kind: pattern
summary: Pon una operación compartida por varias clases sin relación en un solo objeto auxiliar que recibe como parámetros los objetos a los que sirve, en lugar de copiar la operación en cada clase.
aliases:
  - Objeto auxiliar
  - Servant
  - Helper object
tags:
  - behavioral
  - reuse
  - interfaces
related:
  - estrategia
  - visitante
  - delegación
  - servicio-de-dominio
  - mixin
  - comando
  - objeto-dios
---
# Sirviente

## Resumen

Un Sirviente es un objeto que aporta una pieza coherente de comportamiento a todo un grupo de clases. Las clases servidas implementan una pequeña interfaz que expone solo lo que el sirviente necesita, y los métodos del sirviente reciben un objeto servido como parámetro y actúan sobre él. El comportamiento se escribe una vez, las clases servidas se mantienen enfocadas en su propio trabajo y las clases nuevas se unen al grupo implementando la interfaz.

## También conocido como

Objeto auxiliar (Helper object). Ten cuidado con el nombre en los sistemas distribuidos: en CORBA (Common Object Request Broker Architecture) y sus sucesores, un «servant» es el objeto del lenguaje de programación que implementa la interfaz de un objeto remoto, que es una idea sin relación.

## Intención

Definir la funcionalidad común de un grupo de clases en un solo lugar, sin ponerla en cada clase y sin obligar a esas clases a entrar en una jerarquía de herencia compartida.

## Problema

El módulo de programación de citas de una empresa de servicio técnico tiene tres tipos de cosas en un calendario: citas con clientes, horarios de entrega de refacciones y ventanas de mantenimiento de sistemas internos. Vienen de equipos distintos y tienen poco en común más allá de tener un inicio y un fin. Cada clase tiene sus propios campos (nombre del cliente, dirección, sistema afectado) y sus propias reglas.

Las tres necesitan el mismo puñado de operaciones: desplazarse algunos minutos, moverse a un nuevo inicio conservando la duración y ajustarse al horario laboral cuando quien planea las suelta en un fin de semana o después de la hora de cierre. El primer equipo escribió `postpone` en `Appointment`. El segundo equipo lo copió en `DeliverySlot` y de paso corrigió un error del horario de verano. El tercer equipo copió el original, sin la corrección, en `MaintenanceWindow`. Ahora el horario laboral cambia de las 9:00 a las 8:00, y alguien tiene que encontrar y editar tres copias ligeramente distintas.

La alternativa obvia, una clase base compartida `CalendarItem`, tampoco encaja. `DeliverySlot` ya extiende una clase base de logística, `MaintenanceWindow` viene de una biblioteca, y forzar todo dentro de una jerarquía para compartir cuatro métodos acoplaría entre sí los modelos de tres equipos.

## Contexto y fuerzas

- **Comportamiento compartido, clases sin relación.** La operación es idéntica en clases que no tienen una superclase común natural.
- **Herencia simple.** TypeScript, Java y C# permiten una sola clase base, y a menudo ya está ocupada.
- **El comportamiento tiene sus propias dependencias.** Ajustarse al horario laboral necesita un calendario y reglas de zona horaria que las clases servidas no deberían tener que conocer.
- **Las clases servidas deberían mantenerse pequeñas.** Agregar los mismos cuatro métodos a cada clase hace cada una más grande y más difícil de leer, y duplica las pruebas.
- **El contrato debe ser estrecho.** La lógica compartida solo necesita un inicio y un fin. Exponer más invita a que la lógica crezca hacia lugares a los que no pertenece.
- **Que se pueda descubrir importa.** Si el comportamiento vive fuera de la clase, quienes leen deben saber dónde buscarlo.

## Solución

Identifica los datos y las operaciones mínimas que necesita el comportamiento compartido y exprésalos como una interfaz (aquí `Schedulable`, con `getWindow` y `setWindow`). Cada clase servida implementa esa interfaz. Escribe una clase sirviente cuyos métodos reciban un parámetro `Schedulable` e implementen el comportamiento por completo en términos de la interfaz.

Hay dos formas de usarlo:

1. **El cliente llama directamente al sirviente**, pasándole el objeto servido: `scheduler.snapToBusinessHours(slot)`. El objeto servido es pasivo.
2. **El objeto servido le pide al sirviente**, pasándose a sí mismo: `appointment.postpone(30, scheduler)` llama internamente a `scheduler.shiftBy(this, 30)`. Los clientes conservan un método conocido en el objeto de dominio, y la lógica sigue viviendo en un solo lugar.

Participantes:

- **Sirviente** (`SchedulingServant`): implementa el comportamiento compartido; guarda cualquier configuración que necesite, como el horario laboral.
- **Interfaz servida** (`Schedulable`): declara lo que el sirviente necesita de los objetos a los que sirve.
- **Clases servidas** (`Appointment`, `DeliverySlot`, `MaintenanceWindow`): implementan la interfaz y por lo demás siguen con lo suyo.
- **Cliente**: decide cuándo se ejecuta el comportamiento, ya sea a través del sirviente o a través de un objeto servido.

¿En qué se diferencia de la [Estrategia](../estrategia/)? Una estrategia es uno de varios algoritmos intercambiables en los que delega un solo contexto. Un sirviente normalmente es una sola implementación que sirve a muchas clases distintas; la variación está en a quién se sirve, no en cómo se hace el trabajo. Un sirviente también se puede intercambiar, pero ese no es su propósito.

## Estructura

```mermaid
classDiagram
    class Schedulable {
        <<interface>>
        +id string
        +getWindow() TimeWindow
        +setWindow(window) void
    }
    class SchedulingServant {
        -hours: BusinessHours
        +shiftBy(item, minutes) void
        +moveTo(item, start) void
        +snapToBusinessHours(item) void
        +overlaps(a, b) boolean
    }
    class Appointment
    class DeliverySlot
    class MaintenanceWindow
    class Planner
    Schedulable <|.. Appointment
    Schedulable <|.. DeliverySlot
    Schedulable <|.. MaintenanceWindow
    SchedulingServant ..> Schedulable : operates on
    Planner --> SchedulingServant : calls
    Appointment ..> SchedulingServant : may delegate to
```

El sirviente depende solo de la interfaz. Las tres clases servidas no dependen de nada nuevo excepto, en el segundo estilo de uso, del sirviente mismo. Quien planea (el cliente) usa el sirviente para operar sobre cualquier mezcla de elementos del calendario. Agregar un cuarto tipo de elemento significa implementar dos métodos, no copiar una familia de algoritmos.

## Ejemplo

```typescript
interface TimeWindow { readonly start: Date; readonly end: Date }

interface Schedulable {
  readonly id: string;
  getWindow(): TimeWindow;
  setWindow(window: TimeWindow): void;
}

class Appointment implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly customerName: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }

  // Usage style 2: the served object delegates to the servant.
  postpone(minutes: number, servant: SchedulingServant): void {
    servant.shiftBy(this, minutes);
  }
}

class DeliverySlot implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly address: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }
}

class MaintenanceWindow implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly system: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }
}
```

El sirviente guarda las reglas de negocio y la configuración que necesitan. Nunca pregunta qué clase concreta recibió:

```typescript
interface BusinessHours {
  openHour: number;  // UTC hour, inclusive
  closeHour: number; // UTC hour, exclusive
  closedWeekdays: readonly number[]; // 0 = Sunday
}

const MINUTE = 60_000;

class SchedulingServant {
  constructor(private readonly hours: BusinessHours) {}

  shiftBy(item: Schedulable, minutes: number): void {
    const { start, end } = item.getWindow();
    item.setWindow({
      start: new Date(start.getTime() + minutes * MINUTE),
      end: new Date(end.getTime() + minutes * MINUTE),
    });
  }

  moveTo(item: Schedulable, newStart: Date): void {
    const { start, end } = item.getWindow();
    const duration = end.getTime() - start.getTime();
    item.setWindow({ start: newStart, end: new Date(newStart.getTime() + duration) });
  }

  snapToBusinessHours(item: Schedulable): void {
    const { start, end } = item.getWindow();
    const duration = end.getTime() - start.getTime();
    const openMs = (this.hours.closeHour - this.hours.openHour) * 60 * MINUTE;
    if (duration > openMs) throw new RangeError(`${item.id} is longer than a business day`);

    let candidate = this.nextOpenInstant(start);
    if (candidate.getTime() + duration > this.closingOf(candidate).getTime()) {
      const nextDay = new Date(Date.UTC(candidate.getUTCFullYear(), candidate.getUTCMonth(), candidate.getUTCDate() + 1));
      candidate = this.nextOpenInstant(nextDay);
    }
    this.moveTo(item, candidate);
  }

  overlaps(a: Schedulable, b: Schedulable): boolean {
    const x = a.getWindow();
    const y = b.getWindow();
    return x.start < y.end && y.start < x.end;
  }

  private closingOf(day: Date): Date {
    return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), this.hours.closeHour));
  }

  private nextOpenInstant(from: Date): Date {
    let cursor = new Date(from);
    for (let i = 0; i < 14; i++) {
      if (!this.hours.closedWeekdays.includes(cursor.getUTCDay())) {
        const opening = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate(), this.hours.openHour));
        if (cursor < opening) return opening;
        if (cursor < this.closingOf(cursor)) return cursor;
      }
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate() + 1));
    }
    throw new Error("no business hours in the next two weeks");
  }
}
```

Quien planea usa un solo sirviente para los tres tipos de elemento:

```typescript
const scheduler = new SchedulingServant({ openHour: 8, closeHour: 17, closedWeekdays: [0, 6] });
const at = (iso: string) => new Date(iso);

const visit = new Appointment("apt-311", "R. Okafor", { start: at("2026-12-11T09:00Z"), end: at("2026-12-11T10:00Z") });
const parts = new DeliverySlot("dlv-88", "14 Mill Lane", { start: at("2026-12-12T10:00Z"), end: at("2026-12-12T12:00Z") });
const patch = new MaintenanceWindow("mnt-7", "billing-db", { start: at("2026-12-11T16:00Z"), end: at("2026-12-11T18:00Z") });

// Usage style 1: the client calls the servant.
for (const item of [visit, parts, patch]) scheduler.snapToBusinessHours(item);

// Usage style 2: the served object delegates.
visit.postpone(30, scheduler);

console.log(parts.getWindow().start.toISOString()); // 2026-12-14T08:00:00.000Z (Saturday moved to Monday)
console.log(patch.getWindow().start.toISOString()); // 2026-12-14T08:00:00.000Z (did not fit before Friday's close)
console.log(scheduler.overlaps(parts, patch));       // true: the planner should resolve the clash
```

Cuando cambia el horario laboral, cambia un argumento del constructor. Cuando cambian las reglas del horario de verano o de los días festivos, cambia una clase y una sola suite de pruebas cubre cada tipo de elemento.

## Cuándo usarlo

- Varias clases sin un ancestro común útil necesitan la misma operación, y la estás copiando entre ellas.
- La operación compartida necesita solo una porción pequeña y estable de cada clase (una posición, una ventana de tiempo, un precio, una dirección).
- La operación tiene dependencias o configuración (calendarios, tablas de impuestos, un reloj) que las clases servidas no deberían cargar.
- Quieres mantener las clases de dominio pequeñas y enfocadas, con la aritmética transversal en un solo lugar probado.
- La herencia no está disponible o no es deseable porque las clases ya extienden otra cosa o pertenecen a equipos distintos.

## Cuándo no usarlo

- El comportamiento pertenece a una clase y usa la mayoría de sus datos. Ponlo en esa clase; sacarlo invita a la [Envidia de funcionalidad](../envidia-de-funcionalidad/) y a un [Modelo de dominio anémico](../modelo-de-dominio-anémico/).
- Necesitas varios algoritmos intercambiables para el mismo trabajo. Eso es la [Estrategia](../estrategia/).
- La operación debe comportarse distinto para cada clase concreta. Un sirviente que hace switch sobre el tipo se volvió un [Visitante](../visitante/) pobre; usa el Visitante o el polimorfismo.
- El sirviente necesitaría ver detalles privados de cada clase servida. Una interfaz servida amplia filtra el encapsulamiento; reconsidera la frontera.
- El lenguaje te da una herramienta más ligera, como una función simple sobre una interfaz, un [Mixin](../mixin/) o los métodos de extensión, y el sirviente no tiene estado. En TypeScript, un módulo de funciones sobre `Schedulable` a menudo basta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El comportamiento compartido se escribe y se prueba una vez | El comportamiento vive lejos de los datos, así que quienes leen deben saber que el sirviente existe |
| Funciona entre jerarquías de clases sin relación | La interfaz servida puede crecer hasta exponer demasiado |
| Las clases servidas se mantienen pequeñas y enfocadas | Es fácil derivar hacia una clase «utilitaria» procedural que sabe de todo |
| El sirviente puede llevar configuración y dependencias | Los objetos servidos que delegan deben recibir un sirviente, lo que agrega un parámetro o una dependencia |
| Las clases nuevas se unen implementando una interfaz estrecha | Los getters y setters de la interfaz pueden debilitar las invariantes de las clases servidas |

La tensión central está entre la reutilización y la cohesión. Un sirviente elimina la duplicación sin herencia, pero aleja el comportamiento de los objetos que cambia. Es el trato correcto cuando el comportamiento es genuinamente genérico (aritmética de tiempo, geometría, formato) y la interfaz es diminuta. Es el trato equivocado cuando el comportamiento en realidad forma parte de las responsabilidades de una clase, porque entonces el sirviente crece hasta volverse un [Objeto dios](../objeto-dios/) que manipula contenedores de datos pasivos.

## Notas de implementación

- **Diseña la interfaz a partir de las necesidades del sirviente.** Lista exactamente lo que el sirviente lee y escribe, y no expongas más. Dos métodos es un buen tamaño.
- **Prefiere devolver valores nuevos a asignar campos.** Si los objetos servidos pueden ser inmutables, dale al sirviente funciones como `shifted(window, minutes)` y deja que cada clase decida cómo aplicar el resultado. Eso mantiene las invariantes dentro de las clases servidas.
- **Mantén los sirvientes sin estado o solo con configuración.** Un sirviente que acumula estado en cada llamada no se puede compartir con seguridad.
- **Inyecta el sirviente.** Trátalo como cualquier otro colaborador y pásalo por constructores o mediante [Inyección de dependencias](../inyección-de-dependencias/), sobre todo cuando los objetos servidos delegan en él.
- **Nómbralo por el servicio.** `SchedulingServant`, `MoveServant` o simplemente `Scheduler` están bien; evita `Helper` o `Utils`, que atraen código sin relación.
- **Pruebas.** Prueba el sirviente contra un falso mínimo que implemente la interfaz. Cada clase servida entonces solo necesita una prueba de que su implementación de la interfaz es correcta.

## Usos conocidos

- El artículo de Wikipedia sobre el patrón usa figuras geométricas y un `MoveServant` que mueve cualquier figura `Movable`, con los dos estilos de uso descritos arriba.
- Pecinovský, Pavlíčková y Pavlíček usaron el sirviente como un patrón temprano y simple en su enfoque de «patrones de diseño primero» para enseñar programación.
- La clase `java.util.Collections` de Java ofrece algoritmos como `sort`, `shuffle` y `reverse` que operan sobre cualquier `List`: la forma estática y sin estado de un sirviente.
- En el [Diseño guiado por el dominio](https://en.wikipedia.org/wiki/Domain-driven_design), un [Servicio de dominio](../servicio-de-dominio/) que opera sobre varias entidades a través de sus interfaces es un sirviente con nombre de dominio.

## Patrones relacionados

- [Estrategia](../estrategia/): un contexto, muchos algoritmos intercambiables; el Sirviente es un algoritmo que sirve a muchas clases.
- [Visitante](../visitante/): también mantiene las operaciones fuera de las clases sobre las que actúan, pero despacha según la clase concreta; el Sirviente la ignora.
- [Delegación](../delegación/): el objeto servido que le entrega el trabajo al sirviente es delegación, con el sirviente como delegado.
- [Servicio de dominio](../servicio-de-dominio/): el nombre de DDD para el comportamiento de dominio sin estado que no pertenece a una sola entidad.
- [Mixin](../mixin/): comparte comportamiento componiéndolo dentro de cada clase en lugar de mantenerlo en un objeto separado.
- [Comando](../comando/): envuelve una solicitud como objeto; un sirviente envuelve una familia de operaciones relacionadas sobre un tipo.
- [Objeto dios](../objeto-dios/): en lo que se convierte un sirviente cuando su interfaz y sus responsabilidades crecen sin control.

## Referencias y lecturas adicionales

- Rudolf Pecinovský, Jarmila Pavlíčková y Luboš Pavlíček, «Let's Modify the Objects-First Approach into Design-Patterns-First», *Proceedings of the 11th Annual Conference on Innovation and Technology in Computer Science Education (ITiCSE)*, ACM, 2006.
- Wolfgang Pree, *Design Patterns for Object-Oriented Software Development*, Addison-Wesley, 1995. Analiza cómo los frameworks separan el comportamiento compartido de las clases a las que sirve mediante métodos plantilla y gancho.
- Wikipedia, «Servant (design pattern)». <https://en.wikipedia.org/wiki/Servant_(design_pattern)>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Para el contraste con Strategy y Visitor.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Ver la discusión sobre los servicios.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Move Function» y «Extract Class» para mover comportamiento compartido. <https://martinfowler.com/books/refactoring.html>
- Michi Henning y Steve Vinoski, *Advanced CORBA Programming with C++*, Addison-Wesley, 1999. Para el significado de «servant» en CORBA, sin relación con este.
