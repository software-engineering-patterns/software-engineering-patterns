---
title: Arquitectura de cebolla
slug: arquitectura-de-cebolla
category: architecture
kind: pattern
summary: Organiza una aplicación en anillos concéntricos con el modelo de dominio en el centro, donde cada anillo solo puede depender de anillos más cercanos al centro y la infraestructura vive en el exterior.
aliases:
  - Arquitectura en cebolla
  - Onion Architecture
tags:
  - architecture-style
  - domain-driven-design
  - dependency-inversion
  - testability
related:
  - arquitectura-hexagonal
  - arquitectura-limpia
  - arquitectura-en-capas
  - modelo-de-dominio
  - repositorio
  - servicio-de-aplicación
  - servicio-de-dominio
  - principio-de-inversión-de-dependencias
---
# Arquitectura de cebolla

## Resumen

La Arquitectura de cebolla, descrita por Jeffrey Palermo en 2008, pone el modelo de dominio en el centro de la aplicación y lo envuelve en anillos: servicios de dominio, luego servicios de aplicación, luego el anillo exterior de interfaz de usuario, infraestructura y pruebas. La regla es que el código solo puede depender de anillos más cercanos al centro. Las interfaces para el acceso a datos y otra infraestructura se declaran en los anillos interiores y se implementan en el exterior, así que la base de datos es un detalle en el borde y no los cimientos sobre los que se apoya todo.

## Intención

Controlar el acoplamiento en las aplicaciones de negocio de larga vida haciendo que el modelo de dominio sea independiente de la infraestructura, para que las reglas de negocio se puedan probar y cambiar sin tocar el acceso a datos, la interfaz de usuario ni el código de terceros, y para que la infraestructura se pueda reemplazar sin tocar las reglas de negocio.

## Problema

Imagina un sistema de agenda para una clínica construido con las tres capas clásicas: interfaz de usuario arriba, lógica de negocio en medio, acceso a datos abajo. La capa de negocio hace referencia directa a la capa de acceso a datos, porque necesita cargar y guardar citas. Con el tiempo, la clase `Appointment` de la capa de negocio se convirtió en la entidad generada por el ORM, con colecciones de carga perezosa y anotaciones de base de datos. La regla «un profesional no puede tener citas que se traslapen» se impone en parte en un procedimiento almacenado y en parte en un método de servicio, y ese método abre una transacción de base de datos para hacerlo.

Ahora la clínica quiere reservaciones en línea a través de la API de un socio, cambiar a otra base de datos y una suite de pruebas confiable para las reglas de agenda. Nada de eso es fácil. La lógica de negocio no se puede compilar sin el proyecto de acceso a datos. Las pruebas necesitan una base de datos. Pasar a la base de datos nueva significa reescribir la capa de negocio, ya que está moldeada alrededor del ORM viejo.

El diagnóstico de Palermo fue que las capas tradicionales tienen al revés la dirección de una dependencia. La capa de negocio no debería depender del acceso a datos; el acceso a datos debería depender de la capa de negocio.

## Contexto y fuerzas

- **El dominio es el activo de larga vida.** Los frameworks, las bases de datos y la tecnología de interfaz de usuario se renuevan cada pocos años; las reglas de agenda se quedan.
- **Las reglas de negocio necesitan pruebas rápidas y aisladas.** Levantar una base de datos para cada verificación de una regla es lento y frágil.
- **Aun así hay que llegar a la infraestructura.** La aplicación debe cargar y guardar datos, enviar mensajes y llamar a servicios externos.
- **Los equipos necesitan una regla simple y verificable.** «Depende solo hacia dentro» se puede imponer con referencias entre proyectos o con reglas de lint.
- **Más estructura, más código.** Las interfaces, los mapeos y la configuración de la inyección de dependencias cuestan un esfuerzo que una aplicación simple quizá no recupere.

## Solución

Acomoda el código en anillos concéntricos e impón una regla: **todo el acoplamiento va hacia el centro**.

Los anillos originales de Palermo, de dentro hacia fuera, son:

- **Modelo de dominio**: las entidades y los objetos de valor que representan el estado y el comportamiento del negocio. No depende de nada más en la aplicación. Ver [Modelo de dominio](../modelo-de-dominio/).
- **Servicios de dominio**: la lógica de dominio que no pertenece a una sola entidad, más las interfaces que el dominio necesita del exterior, como las interfaces de [Repositorio](../repositorio/). Ver [Servicio de dominio](../servicio-de-dominio/).
- **Servicios de aplicación**: los casos de uso que orquestan el dominio: cargan agregados mediante las interfaces de repositorio, llaman a la lógica de dominio y guardan los resultados. Ver [Servicio de aplicación](../servicio-de-aplicación/).
- **Anillo exterior: interfaz de usuario, infraestructura, pruebas**: todo lo que toca el mundo exterior. Las implementaciones de repositorios, los controladores web, los manejadores de mensajes, los adaptadores de archivos y de correo, y la suite de pruebas viven aquí, lado a lado.

En la tercera parte de su serie, Palermo enumeró cuatro principios clave: la aplicación se construye alrededor de un modelo de objetos independiente; las capas interiores definen interfaces y las exteriores las implementan; la dirección del acoplamiento es hacia el centro; y todo el código del núcleo de la aplicación se puede compilar y ejecutar por separado de la infraestructura.

El mecanismo es el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): un anillo interior define la abstracción que necesita, el anillo exterior provee la implementación, y una raíz de composición los conecta al arrancar mediante la [inyección de dependencias](https://en.wikipedia.org/wiki/Dependency_injection).

Una diferencia con las capas tradicionales es fácil de pasar por alto: un anillo exterior puede llamar a cualquier anillo dentro de él, no solo al siguiente. Un controlador puede usar directamente un objeto de valor del dominio; lo que nunca puede hacer es que el dominio dependa del controlador.

## Estructura

```mermaid
flowchart TB
    subgraph Outer["Outer ring: UI, infrastructure, tests"]
        UI[HTTP controllers]
        Infra[SQL repositories, email sender]
        Tests[Test suite]
        subgraph AppSvc["Application services"]
            Book[BookAppointment]
            subgraph DomSvc["Domain services"]
                Policy[SchedulingPolicy]
                RepoI[[AppointmentRepository interface]]
                subgraph Core["Domain model"]
                    Appt[Appointment, TimeSlot]
                end
            end
        end
    end
    UI --> Book
    Tests --> Book
    Book --> Policy
    Book --> RepoI
    Policy --> Appt
    Infra -. implements .-> RepoI
```

Cada caja anidada solo puede referirse a las cajas que están dentro de ella. El repositorio SQL del anillo exterior implementa una interfaz del anillo de servicios de dominio; nada en el interior sabe que el repositorio SQL existe. Las pruebas están en el anillo exterior junto con la interfaz de usuario porque, como la interfaz de usuario, impulsan la aplicación desde fuera.

## Ejemplo

El modelo de dominio es TypeScript simple sin importaciones de fuera de sí mismo.

```typescript
// domain/model.ts
export class TimeSlot {
  constructor(readonly start: Date, readonly end: Date) {
    if (end <= start) throw new Error("A time slot must end after it starts");
  }
  overlaps(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
  get minutes(): number {
    return (this.end.getTime() - this.start.getTime()) / 60_000;
  }
}

export class Appointment {
  private constructor(
    readonly id: string,
    readonly practitionerId: string,
    readonly patientId: string,
    readonly slot: TimeSlot,
    private _status: "booked" | "canceled",
  ) {}

  static book(id: string, practitionerId: string, patientId: string, slot: TimeSlot): Appointment {
    return new Appointment(id, practitionerId, patientId, slot, "booked");
  }

  static restore(id: string, practitionerId: string, patientId: string, slot: TimeSlot, status: "booked" | "canceled"): Appointment {
    return new Appointment(id, practitionerId, patientId, slot, status);
  }

  get status() { return this._status; }

  cancel(now: Date): void {
    if (this.slot.start.getTime() - now.getTime() < 24 * 3_600_000) throw new Error("Cancellations need 24 hours' notice");
    this._status = "canceled";
  }
}
```

El anillo de servicios de dominio contiene la política de agenda y las interfaces que necesita el dominio:

```typescript
// domain/services.ts
import { type Appointment, TimeSlot } from "./model.js";

export interface AppointmentRepository {
  findForPractitioner(practitionerId: string, day: Date): Promise<Appointment[]>;
  add(appointment: Appointment): Promise<void>;
}

export class SchedulingPolicy {
  constructor(private readonly openingHour = 8, private readonly closingHour = 18) {}

  check(slot: TimeSlot, existing: readonly Appointment[]): void {
    if (slot.minutes < 15 || slot.minutes > 120) throw new Error("Appointments last 15 to 120 minutes");
    if (slot.start.getUTCHours() < this.openingHour || slot.end.getUTCHours() > this.closingHour) throw new Error("Outside clinic hours");
    const clash = existing.find((a) => a.status === "booked" && a.slot.overlaps(slot));
    if (clash) throw new Error(`Practitioner already booked (appointment ${clash.id})`);
  }
}
```

El anillo de servicios de aplicación orquesta un caso de uso. También define como interfaces sus propias necesidades hacia el exterior (notificaciones, generación de ID):

```typescript
// application/book-appointment.ts
import { Appointment, TimeSlot } from "../domain/model.js";
import { type AppointmentRepository, SchedulingPolicy } from "../domain/services.js";

export interface Notifier { appointmentBooked(appointment: Appointment): Promise<void> }

export class BookAppointment {
  constructor(
    private readonly appointments: AppointmentRepository,
    private readonly policy: SchedulingPolicy,
    private readonly notifier: Notifier,
    private readonly newId: () => string,
  ) {}

  async execute(input: { practitionerId: string; patientId: string; start: string; durationMinutes: number }): Promise<string> {
    const start = new Date(input.start);
    const slot = new TimeSlot(start, new Date(start.getTime() + input.durationMinutes * 60_000));
    const existing = await this.appointments.findForPractitioner(input.practitionerId, start);
    this.policy.check(slot, existing);
    const appointment = Appointment.book(this.newId(), input.practitionerId, input.patientId, slot);
    await this.appointments.add(appointment);
    await this.notifier.appointmentBooked(appointment);
    return appointment.id;
  }
}
```

El anillo exterior implementa las interfaces y conecta todo:

```typescript
// infrastructure/sql-appointment-repository.ts
import { Appointment, TimeSlot } from "../domain/model.js";
import type { AppointmentRepository } from "../domain/services.js";

interface Row { id: string; practitioner_id: string; patient_id: string; starts_at: Date; ends_at: Date; status: "booked" | "canceled" }
export interface Db { query<R>(sql: string, params: unknown[]): Promise<R[]> }

export class SqlAppointmentRepository implements AppointmentRepository {
  constructor(private readonly db: Db) {}

  async findForPractitioner(practitionerId: string, day: Date): Promise<Appointment[]> {
    const rows = await this.db.query<Row>(
      "SELECT * FROM appointments WHERE practitioner_id = $1 AND starts_at::date = $2::date",
      [practitionerId, day.toISOString()],
    );
    return rows.map((r) => Appointment.restore(r.id, r.practitioner_id, r.patient_id, new TimeSlot(r.starts_at, r.ends_at), r.status));
  }

  async add(a: Appointment): Promise<void> {
    await this.db.query(
      "INSERT INTO appointments (id, practitioner_id, patient_id, starts_at, ends_at, status) VALUES ($1, $2, $3, $4, $5, $6)",
      [a.id, a.practitionerId, a.patientId, a.slot.start, a.slot.end, a.status],
    );
  }
}

// main.ts (composition root, also in the outer ring)
declare const db: Db;
const bookAppointment = new BookAppointment(
  new SqlAppointmentRepository(db),
  new SchedulingPolicy(8, 18),
  { appointmentBooked: async (a) => console.log(`email patient ${a.patientId} about ${a.id}`) },
  () => crypto.randomUUID(),
);

const id = await bookAppointment.execute({ practitionerId: "dr-okafor", patientId: "p-311", start: "2027-03-02T09:30:00Z", durationMinutes: 30 });
```

(La raíz de composición importa `BookAppointment` del anillo de aplicación; las importaciones se omiten para mantener corto el fragmento.) Una prueba unitaria de `SchedulingPolicy` no necesita ninguna preparación, y una prueba de `BookAppointment` solo necesita un `AppointmentRepository` en memoria de una docena de líneas.

## Cuándo usarlo

- En una aplicación de negocio de larga vida con reglas de dominio reales, donde el dominio sobrevivirá al framework y a la base de datos actuales.
- En equipos que practican el diseño guiado por el dominio y quieren que el modelo de dominio se mantenga libre de preocupaciones de persistencia.
- En proyectos donde puedes imponer mecánicamente las fronteras de los anillos, por ejemplo con paquetes o proyectos separados y reglas de lint sobre las importaciones.
- En sistemas donde es probable que se reemplacen la base de datos o los proveedores externos, o donde las pruebas necesitan correr sin ellos.

## Cuándo no usarlo

- En aplicaciones CRUD centradas en los datos con poco comportamiento. Los anillos envolverían getters y setters, y el mapeo entre anillos sería la mayor parte del código.
- En herramientas de vida corta y prototipos.
- Cuando el equipo trata los anillos como carpetas sin imponer la regla de dependencias. Eso produce el costo de la estructura sin nada de la protección.
- Cuando solo necesitas la división entre interior y exterior. La [Arquitectura hexagonal](../arquitectura-hexagonal/) te da eso con menos capas prescritas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El dominio compila y corre sin infraestructura | Más proyectos, interfaces y código de mapeo |
| La infraestructura se puede reemplazar detrás de las interfaces de los anillos interiores | El mapeo entre filas de persistencia y objetos de dominio es repetitivo |
| Una regla de dependencias clara y que se puede imponer | La línea entre servicios de dominio y servicios de aplicación se debate a menudo |
| Las pruebas de las reglas son rápidas y no necesitan base de datos | Las interfaces de repositorio pueden volverse genéricas y con fugas si se diseñan sin cuidado |
| Mantiene el ORM fuera del modelo de dominio | Es excesiva para un CRUD simple |

La tensión central es la pureza frente al pragmatismo. Mantener el modelo de dominio libre de infraestructura compra longevidad y facilidad de prueba, y cuesta código de mapeo e indirección todos los días. Paga ese costo donde el dominio es rico; deja que las partes simples del sistema sean simples, incluso dentro de una base de código con forma de cebolla.

## Notas de implementación

- **Impón la regla de forma mecánica.** Pon cada anillo en su propio paquete o proyecto, o agrega una regla de lint de fronteras de importación. La revisión de código por sí sola no la sostendrá.
- **Las interfaces de repositorio pertenecen al dominio.** Dales forma alrededor de los agregados y de las preguntas del dominio (`findForPractitioner`), no de las tablas.
- **Mantén los tipos del ORM en el anillo exterior.** Mapea las filas a objetos de dominio en la implementación del repositorio, usando una fábrica de restauración como en el ejemplo.
- **Las pruebas están en el anillo exterior**, pero deberían ejercitar sobre todo los anillos interiores a través de sus interfaces públicas.
- **Distingue a los tres primos.** La de cebolla prescribe los anillos interiores (modelo de dominio, servicios de dominio, servicios de aplicación). La [hexagonal](../arquitectura-hexagonal/) prescribe solo un interior y un exterior, con puertos. La [Arquitectura limpia](../arquitectura-limpia/) nombra entidades, casos de uso, adaptadores de interfaz y frameworks, y agrega fronteras explícitas de entrada y salida. Las tres comparten la regla de dependencias hacia dentro.

## Usos conocidos

- Jeffrey Palermo introdujo el término en una serie de blog de tres partes en 2008 y la continuó con una cuarta parte, una retrospectiva, en 2013.
- La guía de arquitectura de .NET de Microsoft presenta la de cebolla junto con la hexagonal y la Arquitectura limpia como una sola familia, con la aplicación de referencia eShopOnWeb como ejemplo.
- Muchas plantillas de proyecto de .NET y Java para el diseño guiado por el dominio organizan las soluciones en proyectos Domain, Application e Infrastructure siguiendo esta disposición.

## Patrones relacionados

- [Arquitectura hexagonal](../arquitectura-hexagonal/): la división entre interior y exterior con puertos y adaptadores; la de cebolla agrega anillos con nombre dentro.
- [Arquitectura limpia](../arquitectura-limpia/): una síntesis posterior que generaliza los anillos y la regla de dependencias de la de cebolla.
- [Arquitectura en capas](../arquitectura-en-capas/): el estilo tradicional cuya dependencia del acceso a datos invierte la de cebolla.
- [Modelo de dominio](../modelo-de-dominio/): el centro de la cebolla.
- [Repositorio](../repositorio/): la interfaz que declara el dominio e implementa la infraestructura.
- [Servicio de aplicación](../servicio-de-aplicación/): el anillo que orquesta los casos de uso.
- [Servicio de dominio](../servicio-de-dominio/): contiene la lógica de dominio que abarca varias entidades.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): el principio que hace posible el acoplamiento hacia dentro.

## Referencias y lecturas adicionales

- Jeffrey Palermo, «The Onion Architecture: part 1», jeffreypalermo.com, 2008. <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/>
- Jeffrey Palermo, «The Onion Architecture: part 2», jeffreypalermo.com, 2008. <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-2/>
- Jeffrey Palermo, «The Onion Architecture: part 3», jeffreypalermo.com, 2008. <https://jeffreypalermo.com/2008/08/the-onion-architecture-part-3/>
- Jeffrey Palermo, «Onion Architecture: Part 4 – After Four Years», jeffreypalermo.com, 2013. <https://jeffreypalermo.com/2013/08/onion-architecture-part-4-after-four-years/>
- Microsoft, «Common web application architectures», guías de arquitectura de .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Wikipedia, «Hexagonal architecture (software)». Trata la de cebolla y la Arquitectura limpia como variantes. <https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)>
