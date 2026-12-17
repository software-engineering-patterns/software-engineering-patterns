---
title: Comunidad de práctica
slug: comunidad-de-práctica
category: organizational
kind: pattern
summary: Un grupo voluntario y entre equipos de personas que comparten un oficio se reúne con regularidad para aprender unas de otras y hacer crecer prácticas compartidas de las que ningún equipo es dueño.
aliases:
  - CoP
  - Gremio
  - Capítulo
  - Community of Practice
  - Guild
  - Chapter
tags:
  - knowledge-sharing
  - team-structure
  - learning
  - engineering-culture
related:
  - equipo-habilitador
  - inner-source
  - camino-dorado
  - equipo-alineado-al-flujo
  - registro-de-decisiones-de-arquitectura
  - proceso-de-solicitud-de-comentarios
  - retrospectiva
  - equipo-de-plataforma
---
# Comunidad de práctica

## Resumen

Una comunidad de práctica es un grupo de personas de distintos equipos que comparten un oficio, como la ingeniería de frontend, las pruebas o la operación de bases de datos, y que se reúnen con regularidad para mejorar juntas en él. No tiene backlog de entrega ni línea de informe. Su producto es conocimiento compartido: preguntas respondidas, convenciones acordadas, ejemplos reutilizables y personas que saben a quién preguntar.

## También conocido como

CoP. El modelo de ingeniería de Spotify popularizó «gremio» (guild) para una comunidad de toda la empresa y de membresía abierta, y «capítulo» (chapter) para un grupo más pequeño de personas con la misma habilidad dentro de un área de la empresa. Algunas organizaciones dicen «práctica», «círculo» o «grupo de interés».

## Intención

Conectar a las personas que hacen el mismo tipo de trabajo en distintos equipos para que el conocimiento fluya de lado a lado en la organización, las prácticas converjan donde converger ayuda y nadie tenga que resolver solo un problema ya resuelto.

## Problema

Imagina una empresa con doce equipos de producto organizados alrededor de los recorridos del cliente: búsqueda, checkout, cuentas, preparación de pedidos, y así. Cada equipo es multifuncional y es dueño de sus servicios de punta a punta, que es justo lo que quieres para la velocidad de entrega. Cada equipo tiene una o dos personas a las que les importa mucho la accesibilidad, y a nadie más.

En un año, el equipo de checkout aprende a hacer que su formulario de pago funcione con lectores de pantalla, por las malas, después de una queja de un cliente. Tres meses después el equipo de cuentas se topa con el mismo problema en su formulario de registro y pasa dos sprints redescubriendo la misma corrección. Mientras tanto el equipo de búsqueda adopta otra herramienta de pruebas de accesibilidad, el equipo de preparación de pedidos escribe sus propias reglas de lint, y nadie sabe que cuatro equipos construyeron cada uno un verificador de contraste de color a medio terminar. Cuando la única ingeniera del equipo de cuentas preocupada por la accesibilidad se va, el conocimiento se va con ella.

Nada de esto es un fallo de gestión en el sentido usual. Los equipos están alineados a flujos de valor, como deben, y esa alineación hace fuertes las líneas verticales y débiles las horizontales. El conocimiento sobre un oficio vive en cabezas individuales dispersas entre los equipos. Gran parte es [conocimiento tácito](https://en.wikipedia.org/wiki/Tacit_knowledge) que nunca llega a una wiki: qué herramienta de verdad funciona, qué enfoque parecía bueno y fracasó, qué aspecto tiene lo «bueno» en una revisión de código. Necesitas una forma de que esas personas dispersas se encuentren y sigan aprendiendo juntas sin reorganizar otra vez la empresa alrededor de las habilidades.

## Contexto y fuerzas

- **Los equipos se organizan para el flujo, no para el oficio.** Un [Equipo alineado al flujo](../equipo-alineado-al-flujo/) mezcla habilidades de forma deliberada, así que los especialistas terminan aislados de sus pares.
- **El conocimiento es sobre todo tácito.** La documentación recoge conclusiones, no criterio. El criterio se difunde mediante la conversación, la programación en pareja y viendo trabajar a otros.
- **La autonomía y la consistencia tiran en direcciones opuestas.** Los equipos quieren elegir sus propias herramientas; la organización paga cada elección divergente en incorporación, revisión de seguridad y mantenimiento.
- **El tiempo escasea.** Cada hora en una reunión de la comunidad es una hora que no se dedica al roadmap del equipo, y los responsables de producto lo notan.
- **Las imposiciones matan la participación.** La gente se involucra con una comunidad porque le ayuda, no porque un responsable la puso en su calendario.
- **La experiencia es irregular.** Las personas nuevas necesitan una forma segura de aprender de las expertas; las expertas necesitan una razón para seguir presentándose.

## Solución

Crea un grupo permanente y voluntario alrededor de un dominio de práctica compartido que atraviese las fronteras entre equipos, y dale la estructura y el apoyo justos para que se mantenga vivo.

Etienne Wenger describe tres elementos que necesita cada comunidad de práctica, y son una lista de verificación útil:

- **Dominio**: el área de competencia compartida que define la membresía, por ejemplo «construir interfaces web accesibles» u «operar PostgreSQL en producción». Un dominio nítido mantiene centrada a la comunidad; uno vago («excelencia en ingeniería») deriva en un club de interés general.
- **Comunidad**: las relaciones que hacen que la gente esté dispuesta a hacer preguntas ingenuas y compartir fracasos. Esto se construye mediante la interacción regular, no mediante una lista de correo.
- **Práctica**: el repertorio compartido que la comunidad desarrolla con el tiempo: patrones, herramientas, listas de verificación, historias, ejemplos de código y un vocabulario.

Los participantes son:

- **Miembros**: practicantes de muchos equipos. La mayoría participa en los márgenes, leyendo y preguntando de vez en cuando. Lave y Wenger llamaron a esto [participación periférica legítima](https://en.wikipedia.org/wiki/Legitimate_peripheral_participation), y es una virtud: la periferia es como aprenden las personas nuevas y como la comunidad llega a cada equipo.
- **Grupo central**: un puñado de miembros activos que conducen las sesiones, curan el material compartido y notan lo que la comunidad necesita después.
- **Coordinador**: una o dos personas, a menudo rotando, que mantienen el ritmo: reservan la sala, reúnen temas, animan a los ponentes. El papel es de facilitación, no de autoridad.
- **Patrocinador**: un líder que protege el tiempo (por ejemplo, unas cuantas horas al mes por miembro activo), financia el taller ocasional y resiste la tentación de dirigir la agenda.
- **Artefactos compartidos**: un canal de chat, un repositorio de ejemplos o guías, un archivo de grabaciones y a veces un conjunto de [registros de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/) para las convenciones que la comunidad acordó recomendar.

La comunidad no es dueña de la entrega y no debería convertirse en una puerta. Recomienda; los equipos deciden. Cuando una recomendación madura hasta convertirse en algo de lo que dependen muchos equipos, se gradúa: en un [Camino dorado](../camino-dorado/) mantenido por un [Equipo de plataforma](../equipo-de-plataforma/), en una biblioteca compartida mantenida mediante [Inner source](../inner-source/), o en una propuesta que pasa por un [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/).

## Estructura

```mermaid
flowchart LR
    subgraph Teams["Stream-aligned teams"]
        A["Search team"]
        B["Checkout team"]
        C["Accounts team"]
    end
    A -- "member" --> CoP
    B -- "member" --> CoP
    C -- "member" --> CoP
    CoP["Community of practice\n(core group + coordinator)"] --> Art["Shared artifacts:\nguides, examples, recordings"]
    Art -- "adopted voluntarily" --> Teams
    Sponsor["Sponsor"] -. "protected time, budget" .-> CoP
    Art -- "mature practice graduates" --> GP["Golden path / shared library"]
```

Los miembros conservan su casa en un equipo de entrega y además pertenecen a la comunidad. El trabajo de la comunidad se convierte en artefactos que los equipos extraen cuando les resultan útiles. El patrocinador aporta tiempo y un presupuesto modesto sin dirigir. Cuando una práctica pasa a ser algo en lo que se confía ampliamente, la propiedad sale de la comunidad hacia un equipo que pueda mantenerla como se debe.

## Ejemplo

Las comunidades de práctica son estructuras sociales, así que el código que las apoya es modesto. Aun así, un poco de herramientas ayuda a un coordinador a responder dos preguntas prácticas: ¿la comunidad de verdad está llegando a cada equipo, y sobre qué temas está preguntando la gente? El TypeScript de abajo modela a los miembros y la actividad de una comunidad, calcula el alcance y la salud de la participación, y monta la agenda de una sesión a partir de preguntas recopiladas del canal de chat de la comunidad.

```typescript
type ParticipationLevel = "core" | "active" | "peripheral";

interface Member {
  id: string;
  name: string;
  team: string;
}

interface ActivityEvent {
  memberId: string;
  kind: "attended" | "presented" | "asked" | "answered" | "contributed-guide";
  at: Date;
}

interface Question {
  id: string;
  askedBy: string;
  text: string;
  votes: number;
  answered: boolean;
  askedAt: Date;
}

interface CommunityHealth {
  teamsReached: number;
  teamsWithoutMembers: string[];
  levels: Record<ParticipationLevel, number>;
  busFactor: number; // core members who would have to leave before the community stalls
}

export class Community {
  private readonly members = new Map<string, Member>();
  private readonly events: ActivityEvent[] = [];
  private readonly questions: Question[] = [];

  constructor(
    public readonly domain: string,
    private readonly allTeams: readonly string[],
    private readonly now: () => Date = () => new Date(),
  ) {}

  join(member: Member): void {
    this.members.set(member.id, member);
  }

  record(event: ActivityEvent): void {
    if (!this.members.has(event.memberId)) throw new Error(`Unknown member ${event.memberId}`);
    this.events.push(event);
  }

  ask(question: Omit<Question, "votes" | "answered">): void {
    this.questions.push({ ...question, votes: 0, answered: false });
  }

  upvote(questionId: string): void {
    const q = this.questions.find((x) => x.id === questionId);
    if (q) q.votes++;
  }

  levelOf(memberId: string, windowDays = 90): ParticipationLevel {
    const since = this.now().getTime() - windowDays * 86_400_000;
    const recent = this.events.filter((e) => e.memberId === memberId && e.at.getTime() >= since);
    const leads = recent.filter((e) => e.kind === "presented" || e.kind === "contributed-guide").length;
    if (leads >= 2) return "core";
    if (recent.length >= 3) return "active";
    return "peripheral"; // still a legitimate, valuable way to belong
  }

  health(): CommunityHealth {
    const levels: Record<ParticipationLevel, number> = { core: 0, active: 0, peripheral: 0 };
    const teams = new Set<string>();
    for (const m of this.members.values()) {
      levels[this.levelOf(m.id)]++;
      teams.add(m.team);
    }
    return {
      teamsReached: teams.size,
      teamsWithoutMembers: this.allTeams.filter((t) => !teams.has(t)),
      levels,
      busFactor: levels.core,
    };
  }

  // Most-wanted open questions first; older questions break ties so nothing starves.
  nextAgenda(slots: number): Question[] {
    return this.questions
      .filter((q) => !q.answered)
      .sort((a, b) => b.votes - a.votes || a.askedAt.getTime() - b.askedAt.getTime())
      .slice(0, slots);
  }

  // Rotate facilitation among core and active members to spread the load.
  nextFacilitator(previous: readonly string[]): Member | undefined {
    const eligible = [...this.members.values()].filter((m) => this.levelOf(m.id) !== "peripheral");
    const recentlyServed = new Set(previous.slice(-eligible.length + 1));
    return eligible.find((m) => !recentlyServed.has(m.id)) ?? eligible[0];
  }
}
```

Aquí hay un coordinador preparando la sesión mensual de accesibilidad.

```typescript
const a11y = new Community("Accessible web interfaces", [
  "search", "checkout", "accounts", "fulfillment", "returns", "loyalty",
]);

a11y.join({ id: "u1", name: "Priya", team: "checkout" });
a11y.join({ id: "u2", name: "Marcus", team: "accounts" });
a11y.join({ id: "u3", name: "Lena", team: "search" });
a11y.join({ id: "u4", name: "Tomás", team: "fulfillment" });

const day = (d: number) => new Date(Date.UTC(2026, 10, d));
a11y.record({ memberId: "u1", kind: "presented", at: day(3) });
a11y.record({ memberId: "u1", kind: "contributed-guide", at: day(10) });
a11y.record({ memberId: "u2", kind: "asked", at: day(4) });
a11y.record({ memberId: "u2", kind: "attended", at: day(3) });
a11y.record({ memberId: "u2", kind: "answered", at: day(12) });

a11y.ask({ id: "q1", askedBy: "u2", text: "How do we test focus order in modal dialogs?", askedAt: day(5) });
a11y.ask({ id: "q2", askedBy: "u3", text: "Which contrast checker should we standardize on?", askedAt: day(6) });
a11y.upvote("q2");
a11y.upvote("q2");
a11y.upvote("q1");

const health = a11y.health();
console.log(`Reaching ${health.teamsReached} of 6 teams; missing: ${health.teamsWithoutMembers.join(", ")}`);
console.log(`Core members: ${health.busFactor}`); // 1 means the community depends on Priya alone

for (const q of a11y.nextAgenda(2)) console.log(`Agenda: ${q.text} (${q.votes} votes)`);
console.log(`Facilitator: ${a11y.nextFacilitator(["u1"])?.name ?? "nobody yet"}`);
```

La salida interesante no es la agenda; es el informe de salud. Dos equipos no tienen miembros, lo que le dice al coordinador dónde acercarse. Un [factor bus](https://en.wikipedia.org/wiki/Bus_factor) de uno dice que la comunidad es en realidad una sola persona entusiasta, que es la forma más común en que mueren las comunidades de práctica. Trata estos números como puntos de partida para la conversación, nunca como objetivos: recompensar a la gente por «presentaciones dadas» va a producir presentaciones, no aprendizaje.

## Cuándo usarlo

- La misma habilidad está repartida de forma delgada entre muchos equipos, así que los especialistas no tienen pares en su propio equipo.
- Sigues viendo el mismo problema resuelto varias veces en distintos equipos, o varias herramientas divergentes adoptadas para el mismo trabajo.
- La incorporación a un oficio (por ejemplo, escribir pruebas de punta a punta fiables) es lenta porque el saber hacer no está documentado y está disperso.
- Quieres que la consistencia surja del acuerdo entre practicantes en lugar de una imposición central.
- Está llegando una tecnología nueva (un lenguaje nuevo, un servicio de nube nuevo, un requisito de seguridad nuevo) y quienes la adoptan primero en distintos equipos deberían juntar lo que aprenden.

## Cuándo no usarlo

- Cuando el trabajo necesita capacidad dedicada y rendición de cuentas: si los equipos necesitan una ayuda práctica y sostenida para adoptar una capacidad, financia un [Equipo habilitador](../equipo-habilitador/) en lugar de esperar que los voluntarios encuentren el tiempo.
- Cuando necesitas una decisión para una fecha. Las comunidades recomiendan; son malas con las fechas límite. Usa un [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/) o un dueño explícito.
- Cuando el «dominio» es en realidad un componente compartido que necesita mantenimiento. Eso es un producto, y necesita un equipo dueño o un modelo de [Inner source](../inner-source/) con mantenedores nombrados.
- Cuando la dirección quiere un mecanismo de control. Una comunidad convertida en un comité de aprobación pierde la participación voluntaria y se convierte en un cuello de botella.
- Cuando solo hay dos o tres practicantes en toda la organización; un canal de chat compartido o programar en pareja con regularidad basta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Difunde el conocimiento tácito a través de las fronteras entre equipos | Cuesta tiempo que compite con el trabajo del roadmap |
| Reduce el esfuerzo duplicado y las herramientas divergentes | Depende de unos cuantos entusiastas; se apaga cuando se van o se agotan |
| Les da a los especialistas aislados pares, mentores y una señal de carrera | Los resultados son difusos y difíciles de medir, así que es un recorte de presupuesto fácil |
| Permite que la consistencia surja por acuerdo en lugar de por imposición | Puede derivar en un club de charla sin efecto en la práctica real |
| Crea una vía de entrada segura para las personas nuevas mediante la participación periférica | Riesgo de convertirse en una cámara de eco o una autoridad informal sin rendición de cuentas |

La tensión central está entre la energía voluntaria y el apoyo organizacional. Una comunidad vive de la motivación intrínseca, y una fuerte intervención de la dirección (seguimiento de asistencia, productos obligatorios, agendas fijadas desde arriba) drena esa motivación rápido. Y aun así una comunidad sin ningún apoyo es frágil, porque funciona con tardes no pagadas y la buena voluntad de un coordinador que tarde o temprano se va. El punto medio que funciona es tiempo protegido, un presupuesto modesto, reconocimiento en las conversaciones de desempeño y un patrocinador que pregunta «¿qué necesitáis?» en lugar de «¿qué habéis entregado?».

## Notas de implementación

- **Empieza con un dominio nítido y un dolor real.** «Nuestras pruebas inestables» atrae a la gente; «calidad» no.
- **Mantén un ritmo constante.** Una cadencia predecible (por ejemplo, una sesión cada dos semanas más un canal de chat siempre activo) importa más que cualquier sesión excelente aislada.
- **Haz bienvenida a la periferia.** Graba las sesiones, escribe resúmenes cortos y responde las preguntas en público para que las personas que nunca asisten igual se beneficien.
- **Rota al coordinador.** La rotación reparte la carga y evita que la comunidad se convierta en el proyecto de una sola persona.
- **Produce artefactos pequeños.** Un ejemplo trabajado en un repositorio le gana a una presentación larga. Wenger y sus coautores subrayan que el repertorio compartido es lo que hace de una comunidad una comunidad de práctica y no un club social.
- **Gradúa lo que madura.** Cuando una práctica recomendada pasa a ser algo en lo que confían los equipos, entrégasela a un dueño: un equipo de plataforma, un grupo de mantenedores de inner source o un ADR (registro de decisiones de arquitectura).
- **Retira las comunidades que ya cumplieron su trabajo.** Una comunidad alrededor de una migración debería terminar cuando termina la migración. Celebrar el final es más sano que dejar que se apague.
- **Distínguela de la retrospectiva de un equipo.** Una [Retrospectiva](../retrospectiva/) mejora la forma de trabajar de un equipo; una comunidad de práctica mejora un oficio en muchos equipos.

## Usos conocidos

- Los técnicos de servicio de campo de Xerox compartían de manera informal el conocimiento de reparación; Xerox después formalizó esto como la base de conocimiento Eureka, un ejemplo citado a menudo en la literatura sobre comunidades de práctica.
- El white paper «Scaling Agile» de Spotify describió los gremios y los capítulos como las estructuras horizontales que conectan a los especialistas entre los squads autónomos.
- *Team Topologies* recomienda las comunidades de práctica como complemento de sus cuatro tipos de equipo, con la salvedad de que son voluntarias y no reemplazan a los equipos habilitadores.
- Muchas organizaciones de ingeniería grandes tienen gremios de frontend, seguridad, pruebas e ingeniería de fiabilidad de sitios, por lo general respaldados por canales de chat, charlas grabadas y repositorios compartidos.

## Patrones relacionados

- [Equipo habilitador](../equipo-habilitador/): un equipo financiado con la misión de ayudar a otros a adoptar una capacidad; una comunidad es la contraparte voluntaria y a tiempo parcial.
- [Inner source](../inner-source/): código compartido mantenido entre equipos; las comunidades a menudo siembran proyectos de inner source.
- [Camino dorado](../camino-dorado/): donde terminan las recomendaciones de una comunidad cuando un equipo de plataforma las convierte en producto.
- [Equipo de plataforma](../equipo-de-plataforma/): un dueño frecuente de las prácticas que se gradúan de una comunidad.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): el tipo de equipo cuyos especialistas más necesitan una comunidad.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): una forma duradera de registrar las convenciones que recomienda una comunidad.
- [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/): para las decisiones que necesitan una fecha límite y un dueño explícito.
- [Retrospectiva](../retrospectiva/): aprendizaje dentro de un equipo, donde una comunidad aprende entre equipos.

## Referencias y lecturas adicionales

- Jean Lave y Etienne Wenger, *Situated Learning: Legitimate Peripheral Participation*, Cambridge University Press, 1991. El libro que introdujo el término.
- Etienne Wenger, *Communities of Practice: Learning, Meaning, and Identity*, Cambridge University Press, 1998. La teoría fundacional del dominio, la comunidad y la práctica.
- Etienne Wenger, Richard McDermott y William M. Snyder, *Cultivating Communities of Practice: A Guide to Managing Knowledge*, Harvard Business School Press, 2002. La guía práctica para las organizaciones.
- Etienne Wenger-Trayner y Beverly Wenger-Trayner, «Introduction to communities of practice». <https://www.wenger-trayner.com/introduction-to-communities-of-practice/>
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Henrik Kniberg y Anders Ivarsson, «Scaling Agile @ Spotify with Tribes, Squads, Chapters & Guilds», white paper, 2012.
- Emily Webber, *Building Successful Communities of Practice*, 2016.
- Wikipedia, «Community of practice». <https://en.wikipedia.org/wiki/Community_of_practice>
