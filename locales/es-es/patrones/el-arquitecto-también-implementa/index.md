---
title: El arquitecto también implementa
slug: el-arquitecto-también-implementa
category: organizational
kind: pattern
summary: Las personas que toman las decisiones de arquitectura también escriben código de producción, para que sus diseños sigan anclados en lo que el código realmente necesita.
aliases:
  - Arquitecto práctico
  - Arquitecto que programa
  - Architect Also Implements
  - Hands-On Architect
  - Coding Architect
tags:
  - architecture
  - team-structure
  - feedback
  - organizational-patterns
related:
  - registro-de-decisiones-de-arquitectura
  - función-de-aptitud-de-arquitectura
  - esqueleto-ambulante
  - programación-en-pareja
  - proceso-de-solicitud-de-comentarios
  - equipo-habilitador
  - gran-diseño-por-adelantado
  - ley-de-conway
---
# El arquitecto también implementa

## Resumen

El arquitecto también implementa dice que quien le da forma a la arquitectura de un sistema también debería escribir una parte significativa de su código. Los arquitectos que construyen junto al equipo aprenden rápido dónde sus diseños ayudan y dónde estorban, y el equipo aprende la arquitectura viéndola en código que funciona en lugar de en diagramas. El patrón viene del catálogo de patrones organizacionales de James Coplien y Neil Harrison.

## También conocido como

Arquitecto práctico (Hands-On Architect), arquitecto que programa (Coding Architect). El ensayo de Martin Fowler «Who Needs an Architect?» describe un contraste relacionado entre un arquitecto que toma todas las decisiones importantes desde arriba y uno que trabaja de cerca con los desarrolladores y les ayuda a crecer.

## Intención

Mantener las decisiones de arquitectura conectadas con las realidades de la implementación, darle al arquitecto una retroalimentación rápida sobre las consecuencias de sus decisiones y permitir que los desarrolladores aprendan la arquitectura mediante la colaboración directa en lugar de mediante documentos heredados.

## Problema

Una empresa de logística tiene un grupo de arquitectura de tres ingenieros sénior. Producen arquitecturas de referencia, revisan diseños y aprueban las decisiones tecnológicas de doce equipos de entrega. Ninguno ha hecho un commit en dieciocho meses.

Su estándar más reciente dice que cada servicio debe publicar eventos de dominio mediante una biblioteca de eventos compartida con un registro de esquemas y una tabla outbox. Parece limpio en el diagrama. En la práctica, el comportamiento de reintentos de la biblioteca duplica eventos bajo carga, la migración del outbox bloquea una tabla muy usada durante minutos, y el cliente del registro de esquemas añade 200 milisegundos a los arranques en frío de las funciones serverless que usan dos equipos. Cada equipo descubre estos problemas por separado y los rodea de forma distinta. Los arquitectos se enteran meses después, en una revisión de diseño, como quejas que suenan a resistencia al estándar.

Desde el lado de los arquitectos, los equipos parecen indisciplinados. Desde el lado de los equipos, los arquitectos parecen desconectados. Ambas visiones tienen algo de razón, y la causa raíz es estructural: las personas que deciden nunca sienten las consecuencias de sus decisiones, y las personas que las sienten no tienen un canal fácil de vuelta. Este es el fallo clásico de la [torre de marfil](https://en.wikipedia.org/wiki/Ivory_tower).

## Contexto y fuerzas

- **Las decisiones de arquitectura son caras de revertir.** Quieres que las personas que las toman tengan la mejor información posible.
- **El código es donde está la verdad.** El rendimiento, la facilidad de prueba y la fricción de una abstracción solo aparecen cuando alguien construye con ella.
- **Los arquitectos tienen responsabilidades amplias.** El tiempo dedicado a programar es tiempo que no se dedica a la alineación entre equipos, a las discusiones con las partes interesadas y a la planificación a largo plazo.
- **Las rutas críticas necesitan personas fiables.** Un arquitecto al que arrastran a reuniones es un dueño arriesgado para el trabajo urgente de producción.
- **La autoridad sin credibilidad no se sostiene.** Los equipos siguen con mucha más disposición la guía de alguien que claramente entiende su trabajo diario que la de alguien que no.
- **Las habilidades se deterioran.** Un ingeniero sénior que deja de programar pierde contacto con las herramientas y los modismos actuales en un par de años.

## Solución

Haz que la implementación sea parte del trabajo del arquitecto. El arquitecto trabaja dentro de un equipo de entrega (o rota por los equipos) y escribe código de producción, sobre todo código que encarna la arquitectura: la primera porción a través de una frontera nueva, la abstracción compartida que todos van a usar, la integración más difícil. Programa en pareja con los desarrolladores en ese trabajo y se queda involucrado el tiempo suficiente para vivir con el resultado.

Coplien y Harrison emparejan este patrón con uno complementario, *Architect Controls Product* (el arquitecto controla el producto): una persona o un grupo pequeño mantiene coherente la arquitectura. El arquitecto también implementa mantiene honesto ese control. La autoridad del arquitecto viene de construir, no solo de aprobar.

Los participantes son:

- **Arquitecto**: toma o facilita las decisiones de arquitectura y escribe código de producción, sobre todo las piezas fundamentales.
- **Desarrolladores**: construyen funcionalidades sobre la arquitectura, programan en pareja con el arquitecto e informan de los problemas pronto.
- **Artefactos de arquitectura**: registros de decisiones, funciones de aptitud e implementaciones de referencia que el arquitecto escribe como código o junto a él.
- **Bucle de retroalimentación**: la experiencia propia del arquitecto usando el diseño, más la conversación directa con los desarrolladores que lo usan.

Una regla práctica que adoptan muchos equipos: el arquitecto no debería ser dueño de una tarea en la ruta crítica de una entrega, porque el trabajo de arquitectura lo va a interrumpir. En su lugar debería construir cosas importantes pero tolerantes al calendario, como la implementación de referencia de un estilo de integración nuevo, una biblioteca compartida o el [Esqueleto ambulante](../esqueleto-ambulante/) de un sistema nuevo.

## Estructura

```mermaid
flowchart TD
    A[Architect] -->|proposes design| D[Architectural decision]
    A -->|writes first implementation| C[Reference code in the product]
    D --> C
    C -->|friction, defects, performance| A
    Dev[Developers] -->|pair on and extend| C
    Dev -->|feedback in daily work| A
    D --> R[Decision record and fitness functions]
```

La decisión del arquitecto se convierte rápido en código, a menudo código que el arquitecto escribe en persona con desarrolladores a su lado. Lo que ese código revela vuelve directo al arquitecto, que ajusta la decisión antes de que se propague. Los desarrolladores aprenden el diseño a partir del código y de la programación en pareja, y la decisión queda registrada para que quienes la lean después sepan por qué existe.

## Ejemplo

Supón que el arquitecto decidió que cada gestor de comandos de una plataforma de pedidos debe ser idempotente y debe publicar eventos mediante un outbox transaccional. En lugar de escribir un documento de estándares, el arquitecto implementa el primer gestor y el pequeño helper que hace fácil seguir la decisión. Este código de TypeScript es el tipo de contribución que produce el patrón.

```typescript
export interface Tx {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export interface DomainEvent {
  type: string;
  aggregateId: string;
  payload: Record<string, unknown>;
}

export interface CommandResult<R> {
  result: R;
  events: DomainEvent[];
}

// The architectural decision, made executable: idempotency plus outbox in one place.
export function defineCommandHandler<C extends { idempotencyKey: string }, R>(
  name: string,
  handle: (tx: Tx, command: C) => Promise<CommandResult<R>>,
) {
  return async (db: Database, command: C): Promise<R> =>
    db.transaction(async (tx) => {
      const prior = await tx.query<{ response: R }>(
        "SELECT response FROM processed_commands WHERE handler = $1 AND idempotency_key = $2",
        [name, command.idempotencyKey],
      );
      if (prior[0]) return prior[0].response;

      const { result, events } = await handle(tx, command);

      for (const event of events) {
        await tx.query(
          "INSERT INTO outbox (event_type, aggregate_id, payload) VALUES ($1, $2, $3)",
          [event.type, event.aggregateId, JSON.stringify(event.payload)],
        );
      }
      await tx.query(
        "INSERT INTO processed_commands (handler, idempotency_key, response) VALUES ($1, $2, $3)",
        [name, command.idempotencyKey, JSON.stringify(result)],
      );
      return result;
    });
}

// The first real handler, written by the architect while pairing with the team.
interface PlaceOrder {
  idempotencyKey: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export const placeOrder = defineCommandHandler<PlaceOrder, { orderId: string }>(
  "place-order",
  async (tx, cmd) => {
    if (cmd.lines.length === 0) throw new Error("An order needs at least one line");
    const totalCents = cmd.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const orderId = crypto.randomUUID();
    await tx.query(
      "INSERT INTO orders (id, customer_id, total_cents, status) VALUES ($1, $2, $3, 'placed')",
      [orderId, cmd.customerId, totalCents],
    );
    return {
      result: { orderId },
      events: [{ type: "OrderPlaced", aggregateId: orderId, payload: { customerId: cmd.customerId, totalCents } }],
    };
  },
);

// Usage from an HTTP route or message consumer:
// const { orderId } = await placeOrder(db, { idempotencyKey: req.headers["idempotency-key"], ...body });
```

Escribir esto le enseñó al arquitecto tres cosas que un documento habría escondido. La tabla `processed_commands` necesita una política de retención o crece para siempre. Guardar la respuesta como JSON significa que los gestores deben devolver valores serializables, lo que descarta devolver instancias de clases. Y la verificación de idempotencia por sí sola no detiene dos solicitudes concurrentes con la misma clave: ambas pueden pasar el `SELECT` antes de que cualquiera inserte. Una restricción única sobre `(handler, idempotency_key)` hace que la segunda transacción falle y se revierta, y quien llama reintenta y obtiene la respuesta guardada. El diseño final resolvió las tres antes de que cualquier otro equipo lo adoptara.

## Cuándo usarlo

- Estás tomando decisiones de arquitectura que van a moldear cómo trabajan muchos desarrolladores durante años, y quieres probarlas primero contra código real.
- Los equipos se quejan de que los estándares de arquitectura no se ajustan a su realidad, o los rodean en silencio.
- Se está introduciendo un estilo de arquitectura, una plataforma o un enfoque de integración nuevo y alguien necesita construir la primera instancia real.
- La organización es lo bastante pequeña (de uno a varios equipos) para que el arquitecto pueda dedicar de forma realista un tercio o más de su tiempo a programar.
- Quieres desarrollar la habilidad de arquitectura en los desarrolladores mediante la programación en pareja en lugar de mediante puertas de revisión.

## Cuándo no usarlo

- El papel del arquitecto trata sobre todo de decisiones de portafolio, proveedores o cumplimiento a nivel de toda la empresa que no corresponden a ningún código en particular. Programar en un solo equipo no le daría una retroalimentación representativa.
- El arquitecto terminaría siendo dueño de trabajo de entrega en la ruta crítica mientras también lo arrastran a reuniones entre equipos, lo que lo convierte en un cuello de botella para ambas cosas.
- La organización usa la etiqueta «arquitecto» para un papel de pura facilitación y tiene un equipo de ingeniería fuerte y de confianza que ya es dueño de las decisiones de diseño. Añadir tareas de implementación ahí aporta poco.
- Estás bajo una presión de entrega aguda y el tiempo de programación del arquitecto saldría por completo de horas extra. Ese es un camino al agotamiento, no a un mejor diseño.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los diseños se validan contra código real antes de propagarse | Menos tiempo para la coordinación entre equipos y la planificación a largo plazo |
| Los arquitectos conservan sus habilidades técnicas actuales y su credibilidad | Los arquitectos se pueden convertir en un cuello de botella de la entrega si se les da trabajo en la ruta crítica |
| Los desarrolladores aprenden la arquitectura programando en pareja, no leyendo | Riesgo de que el arquitecto favorezca el código y la perspectiva de su propio equipo |
| La retroalimentación sobre las malas decisiones llega en días, no en meses | Es más difícil de formar: necesita personas fuertes tanto en diseño como en programación |
| Las decisiones de arquitectura llegan como código funcional y reutilizable | Los arquitectos pueden derivar hacia «solo programar» y descuidar el papel de arquitectura |

La tensión central está entre la amplitud y la profundidad. Un arquitecto que nunca programa tiene la visión más amplia y la retroalimentación más débil; un arquitecto que solo programa tiene una retroalimentación profunda y nada de tiempo para levantar la vista. El patrón pide una división deliberada, y esa división hay que protegerla en ambas direcciones: no se debe arrastrar a los arquitectos por completo a las reuniones, y ellos no deberían refugiarse por completo en el código.

## Notas de implementación

- **Elige el código correcto.** Las piezas fundamentales, las implementaciones de referencia y las pruebas de concepto que pasan a ser código de producción son ideales. El trabajo de funcionalidades con fechas límite duras no lo es.
- **Programa en pareja, no delegues.** El punto es el entendimiento compartido. Si el arquitecto escribe la base solo y la lanza por encima de la valla, pierdes la mitad del valor.
- **Rota entre equipos.** En una organización de varios equipos, un arquitecto que pasa unos meses integrado en cada equipo obtiene una retroalimentación más amplia que uno que se queda en un solo equipo.
- **Convierte las decisiones en artefactos de código.** Registra las decisiones como un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/), y después codifica las importantes como una [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/) para que se hagan cumplir sin que el arquitecto esté vigilando.
- **Ten en cuenta la ley de Conway.** La posición del arquitecto en la organización moldea la arquitectura que produce, como predice la [Ley de Conway](../ley-de-conway/). Integrarlo en los equipos hace que la estructura de comunicación, y por lo tanto el diseño, sea menos de arriba hacia abajo.
- **Vigila el antipatrón opuesto.** Un arquitecto que diseña todo por adelantado y después lo programa solo está practicando un [Gran diseño por adelantado](../gran-diseño-por-adelantado/) con pasos extra.

## Usos conocidos

- Coplien y Harrison documentan el patrón a partir de sus estudios de organizaciones de software, incluidos equipos muy productivos que observaron mientras construían su lenguaje de patrones.
- Muchas organizaciones que usan una carrera de ingeniería staff o principal (en lugar de una familia de puestos de arquitecto separada) esperan que esas personas sigan escribiendo código, que es este patrón con otro nombre.
- Los proyectos de código abierto trabajan así de forma rutinaria: los mantenedores que fijan la arquitectura de un proyecto por lo general son sus contribuidores más activos.

## Patrones relacionados

- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): recoge el razonamiento detrás de las decisiones que el arquitecto validó en código.
- [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/): automatiza el cumplimiento de las decisiones para que el arquitecto no tenga que vigilarlas.
- [Esqueleto ambulante](../esqueleto-ambulante/): una primera tarea de programación ideal para un arquitecto en un sistema nuevo.
- [Programación en pareja](../programación-en-pareja/): el vehículo principal para transferir el entendimiento de la arquitectura.
- [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/): una forma de reunir opiniones amplias antes de que el arquitecto construya la primera versión.
- [Equipo habilitador](../equipo-habilitador/): una forma de equipo en la que expertos en arquitectura ayudan a otros equipos trabajando a su lado.
- [Gran diseño por adelantado](../gran-diseño-por-adelantado/): el enfoque que este patrón contrapesa.
- [Ley de Conway](../ley-de-conway/): explica por qué el lugar donde se sienta el arquitecto moldea el sistema.

## Referencias y lecturas adicionales

- James O. Coplien y Neil B. Harrison, *Organizational Patterns of Agile Software Development*, Pearson Prentice Hall, 2004. La fuente de «Architect Also Implements» y «Architect Controls Product».
- James O. Coplien, «A Generative Development-Process Pattern Language», en *Pattern Languages of Program Design*, editado por James O. Coplien y Douglas C. Schmidt, Addison-Wesley, 1995. Una forma anterior de estos patrones organizacionales.
- Martin Fowler, «Who Needs an Architect?», *IEEE Software*, 2003. <https://martinfowler.com/ieeeSoftware/whoNeedsArchitect.pdf>
- Gregor Hohpe, *The Software Architect Elevator*, O'Reilly, 2020. Sobre los arquitectos que se mueven entre la sala de juntas y el código.
- Joel Spolsky, «Don't Let Architecture Astronauts Scare You», Joel on Software, 2001. <https://www.joelonsoftware.com/2001/04/21/dont-let-architecture-astronauts-scare-you/>
- Andrew Harmel-Law, «Scaling the Practice of Architecture, Conversationally», martinfowler.com, 2021. <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
- Ward Cunningham y colaboradores, «Architect Also Implements», WikiWikiWeb. <https://wiki.c2.com/?ArchitectAlsoImplements>
- Wikipedia, «Organizational patterns». <https://en.wikipedia.org/wiki/Organizational_patterns>
