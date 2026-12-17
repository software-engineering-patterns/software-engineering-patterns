---
title: Historia de usuario
slug: historia-de-usuario
category: organizational
kind: pattern
summary: Describe una porción pequeña de funcionalidad desde el punto de vista de la persona que la quiere, como recordatorio de una conversación y de un conjunto de criterios de aceptación comprobables.
aliases:
  - Historia
  - Historia de usuario ágil
  - User Story
  - Story
  - Agile user story
tags:
  - agile
  - requirements
  - planning
  - extreme-programming
related:
  - definición-de-terminado
  - desarrollo-guiado-por-el-comportamiento
  - dado-cuando-entonces
  - esqueleto-ambulante
  - producto-mínimo-viable
  - spike
  - equipo-multifuncional
  - gran-diseño-por-adelantado
---
# Historia de usuario

## Resumen

Una historia de usuario es una descripción corta de algo que quiere una persona usuaria, escrita en su lenguaje, lo bastante pequeña para terminarse en unos cuantos días. Es deliberadamente incompleta: la tarjeta es un recordatorio para tener una conversación, y los detalles que produce esa conversación se recogen como criterios de aceptación que le dicen a todos cuándo está terminada la historia. Las historias reemplazan el gran documento de requisitos con un flujo de porciones pequeñas, valiosas y comprobables.

## También conocido como

Historia (Story); historia de usuario ágil (Agile user story). Los equipos a menudo dicen «ticket» o «tarjeta», aunque un ticket en un gestor de incidencias es solo el contenedor, no la historia.

## Intención

Mantener los requisitos centrados en el valor que recibe una persona real, dividir el trabajo en porciones que entreguen cada una algo usable, y llevar el detalle de un requisito de un documento a una conversación entre las personas que lo necesitan y las personas que lo construyen.

## Problema

Una cadena de supermercados quiere que los clientes pidan en línea y recojan en la tienda. El responsable de producto escribe una especificación de 40 páginas: horarios de recogida, sustituciones, notificaciones, retenciones de pago, pantallas de preparación de pedidos para el personal, registro de llegada en el cajón del aparcamiento. Ingeniería lo estima como un solo proyecto de cinco meses. A los tres meses, el equipo tiene un hermoso motor de reserva de horarios y nada que un cliente pueda usar. La especificación decía «el sistema deberá permitir al cliente seleccionar una ventana de recogida», pero nadie preguntó cuántas ventanas puede atender una tienda, así que el motor admite ventanas de 15 minutos que las tiendas no pueden cumplir. El documento era preciso sobre las cosas equivocadas y callaba sobre las correctas.

Los problemas de fondo son estructurales. Una especificación escrita por adelantado congela suposiciones antes de que alguien haya aprendido algo. Está organizada por componente del sistema, así que ninguna porción de ella vale la pena entregarse por sí sola. Y anima a quienes construyen a implementar las palabras en lugar de entender la necesidad, porque la persona que conocía la necesidad entregó un documento y se fue.

## Contexto y fuerzas

- **El valor llega solo cuando algo se entrega.** Un componente a medio construir no les da nada a las personas usuarias; una porción delgada de punta a punta les da algo hoy y te da retroalimentación.
- **Las palabras escritas son un canal con pérdidas.** El entendimiento más rico de un requisito vive en la cabeza de las personas usuarias y de los expertos del dominio, y se transfiere mejor mediante la conversación y los ejemplos.
- **Los planes necesitan unidades.** Los equipos igual tienen que estimar, priorizar y seguir el avance, así que necesitan unidades de trabajo lo bastante pequeñas y parecidas para compararlas.
- **«Terminado» debe ser verificable.** Sin criterios acordados, «terminado» significa «el desarrollador dejó de teclear».
- **Algo del detalle debe perdurar.** Las reglas reguladas, los casos límite y las decisiones tomadas en la conversación se tienen que escribir en algún sitio, o la conversación se pierde.
- **Las porciones pequeñas cuestan coordinación.** Dividir el trabajo muy fino crea más elementos que gestionar, y algunas porciones se sienten artificiales para los ingenieros que piensan en componentes.

## Solución

Expresa cada requisito como una historia de usuario con tres partes, a las que Ron Jeffries llamó las «tres C»:

- **Tarjeta (Card)**: un enunciado corto, a menudo con la plantilla «Como *papel*, quiero *capacidad*, para *beneficio*». La plantilla es un empujón, no una ley; su trabajo es nombrar quién se beneficia y por qué.
- **Conversación (Conversation)**: la discusión entre la persona dueña de producto, los desarrolladores, los testers e idealmente personas usuarias reales, donde se resuelven los detalles justo antes de construir la historia.
- **Confirmación (Confirmation)**: criterios de aceptación, idealmente ejemplos concretos, que deciden si la historia está terminada. Escritos como ejemplos, se convierten de forma natural en [pruebas de aceptación](https://en.wikipedia.org/wiki/Acceptance_testing) automatizadas.

Las buenas historias cumplen la lista INVEST de Bill Wake: **I**ndependiente (se puede construir en cualquier orden), **N**egociable (los detalles están abiertos hasta la conversación), **V**aliosa (a alguien fuera del equipo le importa), **E**stimable (el equipo la entiende lo bastante para dimensionarla), **S** de pequeña (small: cabe con holgura en una iteración, por lo general unos días de trabajo) y **T** de comprobable (testable: puedes escribir la confirmación).

Los participantes son:

- **Cliente o persona dueña de producto**: es dueña del backlog y decide qué es valioso y en qué orden.
- **Equipo de entrega**: desarrolladores, testers y diseñadores que hacen preguntas, dividen historias, estiman y construyen. Un [Equipo multifuncional](../equipo-multifuncional/) puede llevar una historia de punta a punta sin pasarla a otro.
- **El backlog**: una lista ordenada de historias, más detallada arriba y más gruesa hacia abajo (las historias grandes sin dividir por lo general se llaman épicas).
- **Criterios de aceptación**: los ejemplos acordados que confirman la historia, comparados contra la [Definición de terminado](../definición-de-terminado/) del equipo para los estándares de calidad que aplican a cada historia.

La jugada central es dividir. Cuando una historia es demasiado grande, divídela a lo largo del recorrido de la persona usuaria y no a lo largo de la arquitectura: «recoger un pedido en la tienda» se convierte en «reservar un horario de recogida de una lista diaria fija», después «recibir un mensaje cuando el pedido esté listo», después «registrar la llegada desde el aparcamiento». Cada porción atraviesa la interfaz de usuario, la lógica y los datos, así que cada una se puede entregar.

## Estructura

```mermaid
flowchart LR
    Need[User need] --> Card["Card: As a role, I want X, so that Y"]
    Card --> Backlog[(Ordered backlog)]
    Backlog -->|top of backlog| Conv[Conversation: product, dev, test]
    Conv --> Split{Too big?}
    Split -->|yes| Card
    Split -->|no| Crit[Confirmation: acceptance criteria as examples]
    Crit --> Build[Build and automate checks]
    Build --> Done{Criteria pass and Definition of Done met?}
    Done -->|yes| Ship[Ship and gather feedback]
    Ship --> Need
```

Una necesidad se convierte en una tarjeta y entra al backlog. Conforme sube a la cima, el equipo tiene la conversación, la divide si es demasiado grande y acuerda ejemplos concretos. Los ejemplos se convierten en pruebas automatizadas, la historia se construye hasta que pasan y se cumple la definición de terminado, y entregarla produce retroalimentación que crea necesidades nuevas. El bucle es corto por diseño: días, no meses.

## Ejemplo

Las historias viven en la cabeza de las personas y en tarjetas, pero su confirmación puede vivir en código. Este ejemplo muestra dos cosas que un equipo de verdad podría escribir en TypeScript: un pequeño modelo tipado con un lint que señala problemas comunes de INVEST durante el refinamiento del backlog, y los criterios de aceptación de una historia escritos como pruebas ejecutables.

```typescript
export interface AcceptanceCriterion {
  given: string;
  when: string;
  then: string;
}

export interface UserStory {
  id: string;
  role: string;
  capability: string;
  benefit: string;
  estimatePoints?: number;
  dependsOn: string[];
  criteria: AcceptanceCriterion[];
}

export interface StoryWarning {
  storyId: string;
  letter: "I" | "N" | "V" | "E" | "S" | "T";
  message: string;
}

const TECHNICAL_ROLES = /^(developer|system|database|backend|api)$/i;
const IMPLEMENTATION_WORDS = /\b(table|endpoint|microservice|refactor|kafka|redis|schema)\b/i;

export function lintStory(story: UserStory, maxPoints = 8): StoryWarning[] {
  const warnings: StoryWarning[] = [];
  const warn = (letter: StoryWarning["letter"], message: string) =>
    warnings.push({ storyId: story.id, letter, message });

  if (story.dependsOn.length > 0) {
    warn("I", `depends on ${story.dependsOn.join(", ")}; consider reordering or merging`);
  }
  if (IMPLEMENTATION_WORDS.test(story.capability)) {
    warn("N", "capability names an implementation; describe the user's need instead");
  }
  if (TECHNICAL_ROLES.test(story.role.trim()) || story.benefit.trim() === "") {
    warn("V", "no user-facing role or benefit; who outside the team cares?");
  }
  if (story.estimatePoints === undefined) {
    warn("E", "not estimated; the team may need a conversation or a spike first");
  } else if (story.estimatePoints > maxPoints) {
    warn("S", `${story.estimatePoints} points exceeds ${maxPoints}; split along the user's path`);
  }
  if (story.criteria.length === 0) {
    warn("T", "no acceptance criteria; agree on concrete examples before starting");
  }
  return warnings;
}

export function describe(story: UserStory): string {
  return `As a ${story.role}, I want ${story.capability}, so that ${story.benefit}.`;
}
```

Durante el refinamiento el equipo ejecuta el lint sobre la parte de arriba del backlog. Es un punto de partida para la conversación, no una puerta:

```typescript
const backlog: UserStory[] = [
  {
    id: "PICK-12",
    role: "shopper",
    capability: "to choose a pickup slot from today's available windows",
    benefit: "I can collect my groceries on my way home from work",
    estimatePoints: 3,
    dependsOn: [],
    criteria: [
      {
        given: "the store offers 17:00-18:00 with 2 of 20 slots left",
        when: "I open the pickup page at 15:30",
        then: "I see 17:00-18:00 marked as 'almost full'",
      },
      {
        given: "the 17:00-18:00 window has 0 slots left",
        when: "I open the pickup page",
        then: "the window is shown but cannot be selected",
      },
    ],
  },
  {
    id: "PICK-13",
    role: "backend",
    capability: "a slots table with a Redis cache",
    benefit: "",
    dependsOn: ["PICK-12"],
    criteria: [],
  },
];

for (const story of backlog) {
  for (const w of lintStory(story)) console.log(`${w.storyId} [${w.letter}] ${w.message}`);
}
// PICK-13 [I] depends on PICK-12; consider reordering or merging
// PICK-13 [N] capability names an implementation; describe the user's need instead
// PICK-13 [V] no user-facing role or benefit; who outside the team cares?
// PICK-13 [E] not estimated; the team may need a conversation or a spike first
// PICK-13 [T] no acceptance criteria; agree on concrete examples before starting
```

PICK-13 es una tarea técnica disfrazada de historia. La corrección es incorporarla a PICK-12, cuya porción ya necesita un lugar para guardar los horarios.

La confirmación de PICK-12 pasa a ser entonces ejecutable. Cada ejemplo de la conversación corresponde a una prueba, con las mismas palabras, usando el runner de pruebas integrado de Node:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

interface PickupWindow { start: string; end: string; capacity: number; booked: number }
interface WindowView { label: string; status: "open" | "almost-full" | "full"; selectable: boolean }

export function presentWindows(windows: PickupWindow[], almostFullBelow = 3): WindowView[] {
  return windows.map((w) => {
    const left = w.capacity - w.booked;
    const status = left <= 0 ? "full" : left < almostFullBelow ? "almost-full" : "open";
    return { label: `${w.start}-${w.end}`, status, selectable: left > 0 };
  });
}

test("PICK-12: a window with 2 of 20 slots left is marked almost full", () => {
  const [view] = presentWindows([{ start: "17:00", end: "18:00", capacity: 20, booked: 18 }]);
  assert.equal(view.status, "almost-full");
  assert.equal(view.selectable, true);
});

test("PICK-12: a full window is shown but cannot be selected", () => {
  const [view] = presentWindows([{ start: "17:00", end: "18:00", capacity: 20, booked: 20 }]);
  assert.deepEqual(view, { label: "17:00-18:00", status: "full", selectable: false });
});
```

Los nombres de las pruebas citan el ID de la historia y el ejemplo, así que un build que falla apunta directo de vuelta a la conversación que produjo la regla. Los equipos que practican el [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/) llevan esto más lejos con escenarios [Dado-cuando-entonces](../dado-cuando-entonces/) que puede leer la persona dueña de producto.

## Cuándo usarlo

- El equipo entrega de forma iterativa y puede entregar o mostrar incrementos pequeños cada una o dos semanas.
- Los requisitos son inciertos o van a cambiar conforme las personas usuarias vean software funcionando.
- Las personas que entienden la necesidad están disponibles para hablar con las que la construyen, al menos con regularidad.
- Necesitas unidades de trabajo para priorizar y pronosticar, y quieres que esas unidades signifiquen algo para el negocio.
- Quieres pruebas de aceptación que se rastreen hasta una necesidad declarada de una persona usuaria.

## Cuándo no usarlo

- El trabajo es genuinamente técnico sin efecto visible para las personas usuarias, como actualizar un motor de base de datos. Llámalo tarea y dale un resultado claro; forzar un «Como base de datos, quiero...» no ayuda a nadie.
- El requisito es una regla externa fija, como una regulación o un protocolo publicado, donde la especificación ya existe y no es negociable. Haz referencia a ella y escribe criterios de aceptación contra ella.
- Nadie que entienda la necesidad está disponible para la conversación. La tarjeta sola es demasiado delgada, y vas a construir rápido lo equivocado.
- El trabajo es investigación con un resultado desconocido. Usa un [Spike](../spike/) con tiempo acotado para aprender lo suficiente para escribir historias.
- Los contratos exigen un alcance completo y aprobado por adelantado. Las historias igual pueden organizar el trabajo internamente, pero no van a reemplazar el contrato.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene cada unidad de trabajo atada a una persona usuaria y a un beneficio | La tarjeta corta es fácil de confundir con todo el requisito |
| Las porciones pequeñas se entregan temprano y producen retroalimentación | Dividir bien es una habilidad; las malas divisiones crean porciones que nadie puede usar |
| La conversación transfiere el conocimiento tácito que los documentos pierden | Depende del acceso a las personas que tienen ese conocimiento |
| Los criterios de aceptación dan una definición de terminado compartida y comprobable | El detalle repartido en muchas historias es difícil de ver como un todo |
| Los tamaños comparables hacen posibles la planificación y el pronóstico | Los equipos pueden hacer trampa con los puntos o tratar la plantilla como un ritual |

La tensión central está entre la conversación y la documentación. Las historias apuestan a que el entendimiento se construye hablando y se confirma con ejemplos, lo que funciona cuando la gente de producto y los ingenieros trabajan de cerca y el dominio se puede aprender. Tienen dificultades cuando el conocimiento está repartido entre muchas partes interesadas, cuando el sistema es tan grande que nadie puede ver el todo a partir de una pila de tarjetas, o cuando el equipo rota y las conversaciones se pierden. Conserva las historias como la unidad de entrega, y añade el contexto persistente justo (un mapa de historias, un glosario del dominio, unas cuantas notas de arquitectura) para sostener el panorama general.

## Notas de implementación

- **Divide en vertical.** Jugadas comunes para dividir: por paso del flujo de trabajo, por regla de negocio, por variación de datos, primero el camino feliz y después los casos límite, por «versión sencilla ahora, mejor versión después». Una historia que solo entrega una tabla de base de datos es una porción horizontal.
- **Escribe los criterios como ejemplos.** «Muestra la disponibilidad correctamente» no es comprobable; «quedan 2 de 20 muestra casi lleno» es una prueba.
- **Refina justo a tiempo.** Detalla la parte de arriba del backlog con una o dos semanas de anticipación. Detallar la parte de abajo es un [Gran diseño por adelantado](../gran-diseño-por-adelantado/) con notas adhesivas.
- **Mapea las historias.** El mapeo de historias de Jeff Patton organiza las historias bajo los pasos de un recorrido de la persona usuaria, lo que recupera el panorama general que pierde un backlog plano y ayuda a elegir una primera entrega que funcione de punta a punta, muy parecida a un [Esqueleto ambulante](../esqueleto-ambulante/).
- **No confíes de más en la plantilla.** «Como persona usuaria, quiero un botón» pasa la plantilla y no dice nada. Nombra un papel específico y un beneficio real.
- **Estimad juntos.** Las técnicas de dimensionamiento relativo como el [planning poker](https://en.wikipedia.org/wiki/Planning_poker) son útiles sobre todo porque el desacuerdo saca a la luz los malentendidos temprano.

## Usos conocidos

- Extreme Programming introdujo las historias como su unidad de planificación a finales de los noventa, y *Extreme Programming Explained* de Kent Beck las describe.
- Los equipos de Scrum expresan muy a menudo los elementos del Product Backlog como historias, aunque la Guía de Scrum misma no exige el formato.
- Los gestores de incidencias como Jira y Azure DevOps traen «Story» como tipo de elemento de trabajo integrado.
- Las herramientas al estilo de Cucumber y SpecFlow convierten la parte de confirmación de una historia en escenarios ejecutables.

## Patrones relacionados

- [Definición de terminado](../definición-de-terminado/): criterios de calidad que aplican a cada historia, complementando los criterios de aceptación propios de cada una.
- [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/): hace crecer la confirmación hasta convertirla en una especificación compartida y ejecutable.
- [Dado-cuando-entonces](../dado-cuando-entonces/): un formato común para escribir los criterios de aceptación de una historia.
- [Spike](../spike/): una investigación con tiempo acotado que produce suficiente conocimiento para escribir y estimar historias.
- [Esqueleto ambulante](../esqueleto-ambulante/): una primera porción delgada de punta a punta, a menudo las primeras historias de un producto nuevo.
- [Producto mínimo viable](../producto-mínimo-viable/): un conjunto de historias elegidas para poner a prueba una hipótesis de negocio con personas usuarias reales.
- [Equipo multifuncional](../equipo-multifuncional/): la forma de equipo que puede llevar una historia vertical de la idea a producción.
- [Gran diseño por adelantado](../gran-diseño-por-adelantado/): el enfoque contra el que reaccionan las historias.

## Referencias y lecturas adicionales

- Mike Cohn, *User Stories Applied: For Agile Software Development*, Addison-Wesley, 2004. El libro de referencia sobre cómo escribir, dividir y estimar historias. <https://www.mountaingoatsoftware.com/books/user-stories-applied>
- Kent Beck y Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004.
- Ron Jeffries, «Essential XP: Card, Conversation, Confirmation», 2001. <https://ronjeffries.com/xprog/articles/expcardconversationconfirmation/>
- Bill Wake, «INVEST in Good Stories, and SMART Tasks», XP123, 2003.
- Jeff Patton, *User Story Mapping: Discover the Whole Story, Build the Right Product*, O'Reilly Media, 2014.
- Martin Fowler, «UserStory», martinfowler.com. <https://martinfowler.com/bliki/UserStory.html>
- Gojko Adzic, *Specification by Example*, Manning, 2011.
- Wikipedia, «User story». <https://en.wikipedia.org/wiki/User_story>
