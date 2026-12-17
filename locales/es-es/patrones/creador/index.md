---
title: Creador
slug: creador
category: grasp
kind: pattern
summary: Haz que una clase sea responsable de crear instancias de otra clase cuando las contiene, las agrega, las registra, las usa de cerca o tiene los datos para inicializarlas.
aliases:
  - Creator
tags:
  - grasp
  - responsibility-assignment
  - object-creation
  - object-oriented-design
related:
  - experto-en-información
  - bajo-acoplamiento
  - fábrica
  - método-de-fábrica
  - fábrica-abstracta
  - constructor
  - agregado
  - inyección-de-dependencias
---
# Creador

## Resumen

El Creador es el principio GRASP (General Responsibility Assignment Software Patterns) para decidir quién debería construir un objeto nuevo. Dale ese trabajo a una clase que contiene o agrega el objeto nuevo, lo registra, trabaja de cerca con él o ya tiene los datos necesarios para inicializarlo. El creador normalmente ya está acoplado al objeto creado, así que dejar que llame a `new` no agrega ninguna dependencia extra.

## Intención

Asignar la responsabilidad de crear un objeto a una clase que ya está conectada con él, para que la creación agregue el menor acoplamiento posible y las reglas para construir el objeto vivan junto a las reglas para usarlo.

## Problema

Estás construyendo un sistema de agenda para una cadena de clínicas. Un `Schedule` contiene las citas de un profesional de la salud para un día. Al principio, el manejador HTTP de «reservar cita» construía la cita él mismo:

```typescript
async function bookAppointment(req: BookingRequest) {
  const schedule = await schedules.load(req.practitionerId, req.date);
  const appt = new Appointment(crypto.randomUUID(), req.patientId, req.start, req.minutes);
  schedule.appointments.push(appt);
  await schedules.save(schedule);
}
```

Luego el backend móvil obtuvo su propio endpoint de reservas, luego la aplicación de escritorio de recepción, luego un trabajo de importación masiva. Cada uno llama a `new Appointment(...)` y lo mete en el array. Uno de ellos olvida verificar los solapamientos. Otro calcula la hora de fin con un redondeo distinto. Cuando el negocio agrega un margen entre citas, buscas en cuatro llamadores. Los manejadores dependen de `Schedule`, de `Appointment` y del array interno que los conecta, así que cada llamador está acoplado a cada detalle de la construcción.

La pregunta que nadie hizo fue: ¿quién debería crear un `Appointment`?

## Contexto y fuerzas

- **La creación es una de las actividades más comunes en un sistema orientado a objetos.** Cada `new` es una dependencia, así que dónde viven esas llamadas tiene un gran efecto en el acoplamiento.
- **Los contenedores imponen reglas sobre su contenido.** Una agenda debe rechazar las citas que se solapan. Si los de fuera crean e insertan citas, la agenda no puede garantizarlo.
- **La inicialización necesita datos.** El creador debe conocer los valores que necesita el objeto nuevo. Pasarlos a través de capas solo para llegar a un constructor lejano agrega ruido.
- **Algunas creaciones son complejas.** Elegir una subclase, reutilizar instancias de un pool o construir a partir de la configuración es una preocupación aparte que quizá no pertenezca a ninguna clase de dominio.
- **La facilidad de prueba importa.** Construir de forma fija colaboradores que llegan a la red hace que una clase sea difícil de probar.

## Solución

La regla de Larman: asigna a la clase B la responsabilidad de crear instancias de la clase A si se cumple una o más de las siguientes condiciones, y prefiere las primeras:

1. B contiene o agrega por composición a A.
2. B registra a A.
3. B usa de cerca a A.
4. B tiene los datos de inicialización de A (en cuyo caso B también es un [Experto en información](../experto-en-información/) para crear A).

Cuando varias clases cumplen los requisitos, elige la que contiene o agrega a A. Los participantes son simplemente:

- **Creador**: la clase que llama al constructor (aquí `Schedule`), normalmente exponiendo un método que revela la intención, como `book()`, en lugar de un `add()` público.
- **Creado**: la clase que se instancia (aquí `Appointment`), cuyo constructor puede estar oculto para todos excepto su creador.
- **Cliente**: el código que le pide al creador un objeto nuevo y lo recibe, sin llamar nunca a `new` sobre la clase creada.

El Creador trata de la construcción ordinaria de objetos de dominio. Cuando la creación es complicada (elegir entre implementaciones, ensamblar a partir de muchas partes, reutilizar instancias), entrégasela a una [Fábrica](../fábrica/), un [Constructor](../constructor/) o una [Fábrica abstracta](../fábrica-abstracta/) dedicados, que en términos de GRASP son [Fabricaciones puras](../fabricación-pura/).

## Estructura

```mermaid
classDiagram
    class BookingService {
        +book(cmd) Promise~Appointment~
    }
    class Schedule {
        -appointments: Appointment[]
        +book(patientId, start, minutes) Appointment
    }
    class Appointment {
        +id: string
        +patientId: string
        +start: Date
        +end: Date
        +overlaps(other) boolean
    }
    BookingService --> Schedule : asks to book
    Schedule "1" *-- "0..*" Appointment : creates and contains
```

El servicio de reservas carga una agenda y le pide que reserve. La agenda es la única clase que llama a `new Appointment`. Contiene las citas, así que puede verificar los solapamientos y los márgenes antes de agregar la nueva. El servicio depende solo de `Schedule`, no de cómo se construyen las citas.

## Ejemplo

`Schedule` es el creador porque agrega las citas y tiene la mayoría de los datos de inicialización (el profesional, la fecha, la regla del margen). Quien llama aporta solo lo que únicamente él sabe.

```typescript
type IdGenerator = () => string;

class Appointment {
  readonly end: Date;

  constructor(
    readonly id: string,
    readonly practitionerId: string,
    readonly patientId: string,
    readonly start: Date,
    readonly minutes: number,
  ) {
    this.end = new Date(start.getTime() + minutes * 60_000);
  }

  overlaps(other: { start: Date; end: Date }, bufferMinutes: number): boolean {
    const buffer = bufferMinutes * 60_000;
    return this.start.getTime() < other.end.getTime() + buffer
      && other.start.getTime() < this.end.getTime() + buffer;
  }
}

class Schedule {
  private readonly appointments: Appointment[] = [];

  constructor(
    readonly practitionerId: string,
    readonly day: string, // ISO date, e.g. "2026-05-14"
    private readonly bufferMinutes: number,
    private readonly newId: IdGenerator,
  ) {}

  // Creator: Schedule contains Appointments and holds most of the initializing data.
  book(patientId: string, start: Date, minutes: number): Appointment {
    if (start.toISOString().slice(0, 10) !== this.day) throw new Error("appointment is not on this day");
    if (minutes < 10 || minutes > 120) throw new Error("appointments last 10 to 120 minutes");

    const candidate = new Appointment(this.newId(), this.practitionerId, patientId, start, minutes);
    const clash = this.appointments.find((a) => a.overlaps(candidate, this.bufferMinutes));
    if (clash) throw new Error(`overlaps appointment ${clash.id}`);

    this.appointments.push(candidate);
    return candidate;
  }

  list(): readonly Appointment[] {
    return this.appointments;
  }
}
```

La capa de aplicación coordina la carga y el guardado, y nunca construye un `Appointment` por sí misma:

```typescript
interface ScheduleRepository {
  load(practitionerId: string, day: string): Promise<Schedule>;
  save(schedule: Schedule): Promise<void>;
}

interface BookAppointment {
  practitionerId: string;
  patientId: string;
  start: Date;
  minutes: number;
}

class BookingService {
  constructor(private readonly schedules: ScheduleRepository) {}

  async book(cmd: BookAppointment): Promise<Appointment> {
    const day = cmd.start.toISOString().slice(0, 10);
    const schedule = await this.schedules.load(cmd.practitionerId, day);
    const appointment = schedule.book(cmd.patientId, cmd.start, cmd.minutes);
    await this.schedules.save(schedule);
    return appointment;
  }
}

// Usage in a test, with an in-memory repository and predictable ids.
let next = 0;
const schedule = new Schedule("dr-okafor", "2026-05-14", 5, () => `appt-${++next}`);
schedule.book("pat-17", new Date("2026-05-14T09:00:00Z"), 30);
schedule.book("pat-22", new Date("2026-05-14T09:40:00Z"), 20); // fine: 10 minutes after the first ends
// schedule.book("pat-31", new Date("2026-05-14T09:32:00Z"), 15); // throws: inside the 5-minute buffer
```

Cada llamador (web, móvil, escritorio, trabajo de importación) pasa por `schedule.book()`, así que las reglas de solape y de margen se imponen una sola vez. El generador de IDs se inyecta para que las pruebas sean deterministas; esa es la [Inyección de dependencias](../inyección-de-dependencias/) ayudando a que el Creador siga siendo fácil de probar.

Si necesitas una protección más fuerte en TypeScript, que no tiene visibilidad privada de paquete, puedes dejar el constructor de `Appointment` fuera de las exportaciones públicas del módulo y exportar solo el tipo, para que solo `Schedule`, en el mismo módulo, pueda construir uno.

## Cuándo usarlo

- Existe una relación todo-parte: un pedido crea sus líneas, una factura sus partidas, una lista de reproducción sus entradas, una agenda sus citas.
- Una clase lleva un registro o una bitácora de los objetos creados, como un libro mayor que crea asientos o una pista de auditoría que crea eventos de auditoría.
- Una clase ya tiene la mayoría de los datos necesarios para inicializar el objeto nuevo, así que pasar esos datos a otro lado solo agregaría parámetros.
- El contenedor debe imponer invariantes entre sus partes (sin solapamientos, totales dentro de los límites, nombres únicos), así que debe controlar la inserción.
- Estás modelando un [Agregado](../agregado/) en el diseño guiado por el dominio: la raíz del agregado debería crear las entidades dentro de su frontera.

## Cuándo no usarlo

- La creación es compleja o condicional: elegir una subclase a partir de la configuración, construir un grafo de objetos profundo o reciclar instancias. Usa el [Método de fábrica](../método-de-fábrica/), la Fábrica abstracta, el Constructor o un [Pool de objetos](../pool-de-objetos/).
- El objeto creado es un colaborador de servicio (una pasarela de pagos, un servicio de correo, un reloj). Las clases deberían recibir a sus colaboradores, no construirlos; deja que una raíz de composición o un contenedor los cree.
- Seguir al Creador haría que una clase creara objetos con los que no tiene ninguna otra relación, solo porque resulta que tiene algunos datos. Eso agrega acoplamiento en lugar de reutilizarlo.
- Los objetos creados son [Entidades](../entidad/) independientes con su propio ciclo de vida, no partes del creador. Un cliente no «contiene» los pedidos que una tienda registra sobre él; un servicio de aplicación o una fábrica separados son más claros.
- Estás reconstituyendo objetos desde el almacenamiento. Cargar es una preocupación de persistencia, así que un repositorio o un [Mapeador de datos](../mapeador-de-datos/) debería reconstruir el objeto, no el contenedor de dominio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin acoplamiento nuevo: el creador ya conoce la clase creada | Puede atar el contenedor a clases concretas, lo que dificulta la sustitución |
| Las reglas de construcción y las invariantes del contenedor viven juntas | Los contenedores ganan métodos extra (`book`, `addLine`, `record`) por cada tipo de parte |
| Quienes llaman no pueden saltarse la validación construyendo e insertando partes por su cuenta | No es adecuado para creaciones que varían según la configuración o el entorno |
| Apoya las fronteras de los agregados en el diseño guiado por el dominio | Los constructores ocultos pueden ser incómodos para las pruebas que quieren construir partes directamente |
| Simple: sin clases fábrica extra para los casos ordinarios | Usado en exceso, dispersa `new` por las clases de dominio para cosas que deberían inyectarse |

La tensión central está entre reutilizar el acoplamiento existente y controlar la variación. El Creador dice: ya dependes de esta clase, así que crearla no cuesta nada extra. Eso es cierto para las partes de un todo. Deja de serlo cuando lo que se crea podría variar (implementaciones distintas, entornos distintos), porque entonces el creador queda atado de forma fija a una sola elección concreta. Usa el Creador para las partes del dominio, y pasa a una fábrica o a la inyección cuando aparezcan la variación o la complejidad.

## Notas de implementación

- **Prefiere la relación más fuerte.** La lista de Larman está ordenada. La contención le gana al registro, el registro le gana al uso cercano y el uso cercano le gana a simplemente tener los datos.
- **Expón verbos, no colecciones.** `schedule.book(...)` es mejor que `schedule.appointments.push(...)`. Devolver una vista de solo lectura de las partes evita que alguien se salte al creador.
- **Inyecta lo que varía, crea lo que pertenece.** Una agenda crea citas; recibe su generador de IDs y su reloj. Eso mantiene determinista el dominio en las pruebas.
- **Devuelve el objeto creado.** Quienes llaman a menudo necesitan su identificador para una respuesta o un evento. Devolverlo es más simple que obligarlos a buscarlo después en el contenedor.
- **Usa el Creador para la reconstrucción con cuidado.** Cuando un repositorio reconstruye una agenda a partir de filas, no debería llamar a `book()` (que volvería a ejecutar validaciones pensadas para reservas nuevas). Ofrece una ruta separada y con un nombre claro para la rehidratación.

## Usos conocidos

- En el Document Object Model (DOM), `Document.createElement()` crea elementos que pertenecen a ese documento, ya que el documento es dueño de sus nodos.
- El caso de estudio de punto de venta de Larman hace que `Sale` cree instancias de `SalesLineItem`, la ilustración canónica del patrón.
- Las bases de código de diseño guiado por el dominio comúnmente les dan a las raíces de agregado métodos como `order.addLine(...)` que construyen las entidades hijas internamente.

## Patrones relacionados

- [Experto en información](../experto-en-información/): cuando el creador tiene los datos de inicialización, el Creador es un caso especial del Experto.
- [Bajo acoplamiento](../bajo-acoplamiento/): el objetivo de fondo; el Creador elige la clase para la que la creación agrega el menor acoplamiento.
- [Fábrica](../fábrica/): la alternativa cuando la creación es demasiado compleja o variable para una clase de dominio.
- [Método de fábrica](../método-de-fábrica/): deja que las subclases decidan qué clase concreta instancia un creador.
- [Fábrica abstracta](../fábrica-abstracta/): crea familias de objetos relacionados sin nombrar clases concretas.
- [Constructor](../constructor/): separa la construcción paso a paso de un objeto complejo de su representación.
- [Agregado](../agregado/): la frontera del diseño guiado por el dominio dentro de la cual la raíz actúa como Creador.
- [Inyección de dependencias](../inyección-de-dependencias/): la forma correcta de obtener colaboradores que una clase debería usar pero no crear.

## Referencias y lecturas adicionales

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3.ª edición, Prentice Hall, 2004. El enunciado original del Creador y de su lista ordenada de condiciones.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Los patrones creacionales que se usan cuando el Creador no basta.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Los agregados, y las fábricas para la creación compleja.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Ítem 1, «Consider static factory methods instead of constructors».
- Mark Seemann y Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. Sobre por qué los servicios deberían inyectarse en lugar de crearse.
- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», 2004. <https://martinfowler.com/articles/injection.html>
- Wikipedia, «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
- Wikipedia, «Factory (object-oriented programming)». <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
