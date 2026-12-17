---
title: Arquitectura monolítica
slug: arquitectura-monolítica
category: architecture
kind: pattern
summary: Construye, prueba y despliega toda la aplicación como una sola unidad que se ejecuta en un solo proceso y normalmente comparte una base de datos.
aliases:
  - Monolito
  - Unidad desplegable única
  - Monolithic Architecture
  - Monolith
  - Single Deployable Unit
tags:
  - architecture-style
  - deployment
  - simplicity
related:
  - monolito-modular
  - arquitectura-de-microservicios
  - arquitectura-en-capas
  - gran-bola-de-lodo
  - aplicación-higuera-estranguladora
  - persistencia-monolítica
  - mantenlo-simple
  - arquitectura-orientada-a-servicios
---
# Arquitectura monolítica

## Resumen

Una arquitectura monolítica empaqueta todas las partes de una aplicación, la gestión de la interfaz de usuario, la lógica de negocio y el acceso a datos, en una sola unidad desplegable. Los componentes se llaman entre sí como funciones ordinarias en un solo proceso y normalmente comparten una base de datos. Es la forma más simple de construir, probar, desplegar y depurar un sistema, y es la opción por defecto correcta para la mayoría de las aplicaciones nuevas; sus costes aparecen a medida que crecen la base de código y el número de equipos.

## También conocido como

Monolito, unidad desplegable única. El catálogo microservices.io de Chris Richardson nombra el patrón «Monolithic Architecture» como la línea base contra la que se comparan los microservicios. No lo confundas con un [sistema monolítico](https://en.wikipedia.org/wiki/Monolithic_system) en el sentido de un mainframe o de un kernel monolítico, que son usos relacionados pero más antiguos de la palabra.

## Intención

Entregar una aplicación como una unidad cohesiva para que el desarrollo, las pruebas, el despliegue y la operación sean lo más simples posible, y para que los componentes puedan compartir directamente la memoria, los tipos y las transacciones.

## Problema

Un equipo de tres personas está construyendo un sistema de citas para una cadena de clínicas de fisioterapia. Los pacientes reservan citas en línea, el personal gestiona los horarios, el sistema envía recordatorios y cobra anticipos con tarjeta. El dominio todavía se está descubriendo; cada semana, alguien de la gerencia de una clínica explica una regla que nadie conocía («las valoraciones iniciales necesitan un espacio de 60 minutos, pero solo con terapeutas senior»).

El equipo podría dividir el sistema desde el primer día en un servicio de agenda, un servicio de pacientes, un servicio de pagos y un servicio de notificaciones. Pero cada división necesitaría su propio repositorio, pipeline, despliegue, supervisión y contrato de API, y reservar una cita se volvería una transacción distribuida entre tres de ellos. Cada vez que la gerencia de las clínicas reformulara una regla, el equipo estaría renegociando las fronteras de los servicios en lugar de cambiar una función.

Lo que el equipo necesita es el camino más corto entre «aprendimos una regla nueva» y «ya funciona en producción», con la menor cantidad de piezas móviles que puedan fallar.

## Contexto y fuerzas

- **Velocidad del desarrollo inicial.** Una base de código, un build y un despliegue le permiten a un equipo pequeño avanzar rápido.
- **Fronteras poco claras.** En un dominio joven, todavía no sabes dónde están las costuras estables, y la división equivocada es cara.
- **Consistencia.** Muchas operaciones de negocio piden de forma natural una transacción [ACID](https://en.wikipedia.org/wiki/ACID) sobre varios tipos de datos.
- **Coste operativo.** Cada desplegable extra significa más infraestructura, supervisión y carga de guardias.
- **Crecimiento.** A medida que crecen el código y el equipo, una sola base de código puede ralentizar los builds, las pruebas y la coordinación.
- **Perfil de escalado.** La mayoría de las aplicaciones pueden escalar ejecutando más copias de todo detrás de un balanceador de carga, lo que funciona hasta que una parte tiene necesidades muy distintas del resto.

## Solución

Construye la aplicación como un solo artefacto desplegable (un ejecutable, una imagen de contenedor, un archivo WAR, un bundle) que contiene todo el código. Ejecútalo como una o más instancias idénticas detrás de un balanceador de carga. Por dentro, organiza el código en componentes, lo más común con una [Arquitectura en capas](../arquitectura-en-capas/) (presentación, aplicación, dominio, acceso a datos) o con módulos alineados con el dominio. Todos los componentes comparten el proceso y normalmente una base de datos.

Los participantes son:

- **Puntos de entrada**: manejadores HTTP, ejecutores de trabajos en segundo plano y tareas de línea de comandos, todos en la misma base de código.
- **Lógica de aplicación y de dominio**: clases y funciones ordinarias que se llaman directamente entre sí.
- **Acceso a datos**: una sola base de datos, a la que se accede mediante repositorios o un mapeador objeto-relacional, con transacciones que abarcan lo que necesite el caso de uso.
- **Unidad de despliegue**: el único artefacto que se construye, se prueba y se publica junto.
- **Balanceador de carga**: reparte las solicitudes entre instancias idénticas para el escalado horizontal.

El [Monolito modular](../monolito-modular/) es un monolito con fronteras internas impuestas y alineadas con el dominio; piénsalo como un refinamiento bien estructurado de este patrón y no como un modelo de despliegue distinto. Una [Arquitectura de microservicios](../arquitectura-de-microservicios/) es la elección opuesta en cuanto al despliegue: muchas unidades que se despliegan de forma independiente. La [Gran bola de lodo](../gran-bola-de-lodo/) es en lo que se convierte un monolito cuando nadie cuida su estructura interna. Ese deterioro no es inherente al estilo, pero el estilo no hace nada para evitarlo.

## Estructura

```mermaid
flowchart TB
    Users[Browsers and mobile apps] --> LB[Load balancer]
    LB --> I1
    LB --> I2[Instance 2: same artifact]
    subgraph I1[Instance 1]
        direction TB
        Web[HTTP handlers] --> App[Booking, patients, payments, reminders]
        Jobs[Background jobs] --> App
        App --> DAL[Data access]
    end
    I1 --> DB[(Single database)]
    I2 --> DB
```

Cada instancia ejecuta el mismo artefacto con el mismo código. Una solicitud entra por un manejador HTTP, fluye por la lógica de negocio como llamadas simples a funciones y toca la base de datos dentro de una transacción. Los trabajos en segundo plano, como enviar recordatorios, se ejecutan en la misma base de código y comparten la misma lógica de dominio. Escalar significa agregar instancias; desplegar significa reemplazar todas las instancias con la versión nueva.

## Ejemplo

El sistema de citas, en una sola aplicación de TypeScript. El corazón del ejemplo es `bookAppointment`: verifica la disponibilidad, crea la reserva, registra el anticipo y programa un recordatorio en una sola transacción de base de datos. En un diseño distribuido esto necesitaría una [Saga](../saga/); aquí es una función.

```typescript
// domain.ts
export interface Slot { therapistId: string; startsAt: Date; minutes: number }
export interface Booking { id: string; patientId: string; slot: Slot; depositCents: number; status: "confirmed" }

export class SlotUnavailableError extends Error {}

export interface Tx {
  isSlotFree(slot: Slot): Promise<boolean>;
  insertBooking(booking: Booking): Promise<void>;
  insertPayment(row: { bookingId: string; chargeId: string; amountCents: number }): Promise<void>;
  insertReminder(row: { bookingId: string; sendAt: Date; channel: "sms" | "email" }): Promise<void>;
}

export interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>; // serializable isolation for bookings
}

export interface CardGateway {
  authorize(patientId: string, amountCents: number, idempotencyKey: string): Promise<{ chargeId: string }>;
  void(chargeId: string): Promise<void>;
}
```

```typescript
// booking-service.ts
import { randomUUID } from "node:crypto";
import { SlotUnavailableError, type Booking, type CardGateway, type Database, type Slot } from "./domain.js";

const DEPOSIT_CENTS = 2_500;

export class BookingService {
  constructor(private readonly db: Database, private readonly cards: CardGateway) {}

  async bookAppointment(patientId: string, slot: Slot): Promise<Booking> {
    const bookingId = randomUUID();
    const { chargeId } = await this.cards.authorize(patientId, DEPOSIT_CENTS, bookingId);

    try {
      return await this.db.transaction(async (tx) => {
        if (!(await tx.isSlotFree(slot))) throw new SlotUnavailableError("That slot was just taken");

        const booking: Booking = { id: bookingId, patientId, slot, depositCents: DEPOSIT_CENTS, status: "confirmed" };
        await tx.insertBooking(booking);
        await tx.insertPayment({ bookingId, chargeId, amountCents: DEPOSIT_CENTS });
        await tx.insertReminder({
          bookingId,
          sendAt: new Date(slot.startsAt.getTime() - 24 * 60 * 60 * 1000),
          channel: "sms",
        });
        return booking;
      });
    } catch (error) {
      await this.cards.void(chargeId); // the only step outside the transaction needs explicit undo
      throw error;
    }
  }
}
```

El punto de entrada HTTP y el trabajo de recordatorios viven en el mismo proceso y comparten los mismos objetos de servicio:

```typescript
// main.ts
import { createServer } from "node:http";
import { BookingService } from "./booking-service.js";
import { SlotUnavailableError } from "./domain.js";
import { database, cardGateway, reminders } from "./infrastructure.js";

const bookings = new BookingService(database, cardGateway);

const server = createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/bookings") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw) as { patientId: string; therapistId: string; startsAt: string; minutes: number };

    try {
      const booking = await bookings.bookAppointment(body.patientId, {
        therapistId: body.therapistId,
        startsAt: new Date(body.startsAt),
        minutes: body.minutes,
      });
      res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify(booking));
    } catch (error) {
      res.writeHead(error instanceof SlotUnavailableError ? 409 : 500).end();
    }
    return;
  }
  res.writeHead(404).end();
});

server.listen(Number(process.env.PORT ?? 3000));

// Background job in the same deployable: send due reminders every minute.
setInterval(() => {
  reminders.sendDue(new Date()).catch((error) => console.error("reminder job failed", error));
}, 60_000);
```

Todo lo que alguien que desarrolla necesita para entender una reserva está en un solo repositorio, navegable con «ir a la definición», se puede probar con un comando y se despliega con un pipeline. Cuando la gerencia de una clínica cambia la regla de recordatorios, el cambio es una edición de una línea y un despliegue. Si más adelante el trabajo de recordatorios necesita escalar por separado, o un segundo equipo se hace cargo de él, se puede sacar con el enfoque de la [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/). En producción con varias instancias, ejecuta el trabajo en una sola instancia (o usa un bloqueo de base de datos) para que los recordatorios no se envíen dos veces.

## Cuándo usarlo

- Estás empezando un producto nuevo o explorando un dominio nuevo y todavía no sabes dónde están las fronteras estables.
- Un equipo pequeño, o unos cuantos equipos que se coordinan con facilidad, son dueños de toda la aplicación.
- Las operaciones de negocio necesitan con frecuencia consistencia transaccional entre varios tipos de datos.
- La carga se puede gestionar ejecutando más copias de toda la aplicación.
- Quieres una sobrecarga operativa mínima: un pipeline, un despliegue, un juego de paneles.
- El sistema es una herramienta interna, una aplicación de línea de negocio o un producto cuya escala es modesta y predecible.

## Cuándo no usarlo

- Muchos equipos se bloquean entre sí por sus publicaciones, y la coordinación, más que el código, se volvió el cuello de botella. Considera primero un [Monolito modular](../monolito-modular/), y luego la [Arquitectura de microservicios](../arquitectura-de-microservicios/) para las partes que necesitan independencia.
- Una parte del sistema tiene necesidades de escalado, disponibilidad o seguridad radicalmente distintas, por ejemplo un pipeline de transcodificación de vídeo junto a un panel de administración.
- Distintas partes necesitan de verdad runtimes o lenguajes distintos.
- Un fallo en una funcionalidad no debe poder tumbar a las demás, y el aislamiento a nivel de proceso es la única garantía aceptable.
- El ciclo de build y pruebas se volvió tan lento que quienes desarrollan esperan decenas de minutos por retroalimentación y las herramientas de build incremental no lo pueden arreglar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Lo más simple de desarrollar, probar, desplegar y depurar | Cada cambio vuelve a desplegar toda la aplicación |
| Las llamadas dentro del proceso son rápidas y no pueden fallar parcialmente | Un solo dominio de fallos: una fuga o una caída afecta todo |
| Transacciones ACID locales en todo el dominio | Solo escala como un todo; no se pueden dimensionar las partes de forma independiente |
| Refactorización fácil en toda la base de código con soporte del IDE | Sin disciplina, el acoplamiento interno crece hasta una gran bola de lodo |
| Un solo juego de infraestructura, supervisión y guardias | Las bases de código grandes ralentizan los builds, las pruebas y la incorporación de gente nueva |
| Pruebas de punta a punta directas | Una sola pila tecnológica, y las actualizaciones tienen que hacerse todas a la vez |

La tensión central está entre la simplicidad ahora y la independencia después. Un monolito minimiza el número de piezas móviles, que es justo lo que necesitan un producto joven y un equipo pequeño. A medida que crece la organización, esa misma unidad se vuelve un recurso compartido alrededor del cual todos deben coordinarse: una publicación, una suite de pruebas, un esquema de base de datos. La respuesta rara vez es abandonar el monolito pronto. Invierte en la modularidad interna desde el principio, para que cuando una parte específica necesite independencia puedas extraerla a lo largo de una costura que ya existe. El consejo «Monolith First» de Fowler y el catálogo de Richardson presentan el monolito como un punto de partida legítimo, no como un error que haya que corregir.

## Notas de implementación

- **Estructura el interior.** Organiza por capacidad de negocio, no solo por capa técnica, y mantén explícitas las dependencias entre áreas. Eso deja abierta la opción de un [Monolito modular](../monolito-modular/) o de una extracción posterior.
- **Mantén las instancias sin estado.** Guarda el estado de las sesiones y de los trabajos en la base de datos o en una caché compartida para que cualquier instancia pueda atender cualquier solicitud y puedas escalar horizontalmente (ver la [Aplicación de doce factores](../aplicación-de-doce-factores/)).
- **Cuida la base de datos.** Un esquema compartido es una fortaleza hasta que cada módulo lee cada tabla. El antipatrón [Persistencia monolítica](../persistencia-monolítica/) describe lo que pasa cuando cargas de trabajo sin relación golpean todas el mismo almacén.
- **Coordina el trabajo en segundo plano.** Cuando se ejecutan varias instancias, los trabajos programados necesitan elección de líder, un bloqueo o un rol de worker dedicado, o se ejecutarán varias veces.
- **Despliega con seguridad.** Como todo se publica junto, usa [Interruptores de funcionalidades](../interruptor-de-funcionalidades/), [Despliegue azul-verde](../despliegue-azul-verde/) o [Lanzamientos canario](../lanzamiento-canario/) para reducir el riesgo de cada publicación.
- **Vigila los tiempos de build.** Los builds incrementales, la paralelización de las pruebas y una herramienta de build que entienda un [Monorepositorio](../monorepositorio/) pueden mantener rápida la retroalimentación mucho después de que crezca la base de código.

## Usos conocidos

- Muchos productos grandes han funcionado como monolitos durante años, incluidos la aplicación central de Ruby on Rails de Shopify y Stack Overflow, cuyo equipo ha descrito públicamente cómo atiende su tráfico con un número pequeño de servidores web que ejecutan una sola aplicación.
- Basecamp funciona como una sola aplicación Rails, como describe «The Majestic Monolith» de David Heinemeier Hansson.
- La mayoría de los frameworks web, como Ruby on Rails, Django, Laravel, ASP.NET Core y Spring Boot, usan por defecto una sola aplicación desplegable.

## Patrones relacionados

- [Monolito modular](../monolito-modular/): un monolito con fronteras de módulo impuestas y alineadas con el dominio.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): la alternativa que divide el despliegue según las capacidades de negocio.
- [Arquitectura en capas](../arquitectura-en-capas/): la estructura interna más común de un monolito.
- [Gran bola de lodo](../gran-bola-de-lodo/): el antipatrón hacia el que tiende un monolito descuidado.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): la forma incremental de sacar funcionalidad de un monolito.
- [Persistencia monolítica](../persistencia-monolítica/): el antipatrón de poner todo tipo de datos en un solo almacén sin importar sus necesidades.
- [Mantenlo simple](../mantenlo-simple/): el principio que favorece un monolito hasta que la complejidad exija otra cosa.
- [Arquitectura orientada a servicios](../arquitectura-orientada-a-servicios/): el estilo de integración empresarial que normalmente conecta varios monolitos.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns*, Manning, 2018. El capítulo 1 describe la arquitectura monolítica y sus fortalezas y debilidades. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Monolithic Architecture», microservices.io. <https://microservices.io/patterns/monolithic.html>
- Martin Fowler, «MonolithFirst», martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Martin Fowler, «MicroservicePremium», martinfowler.com, 2015. <https://martinfowler.com/bliki/MicroservicePremium.html>
- David Heinemeier Hansson, «The Majestic Monolith», Signal v. Noise, 2016. <https://signalvnoise.com/svn3/the-majestic-monolith/>
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019. <https://www.oreilly.com/library/view/monolith-to-microservices/9781492047834/>
- Brian Foote y Joseph Yoder, «Big Ball of Mud», Pattern Languages of Program Design 4, 1999. <https://www.laputan.org/mud/>
- Mark Richards y Neal Ford, *Fundamentals of Software Architecture*, O'Reilly Media, 2020. Compara estilos monolíticos como el de capas y el de microkernel con los distribuidos.
- Wikipedia, «Monolithic application». <https://en.wikipedia.org/wiki/Monolithic_application>
