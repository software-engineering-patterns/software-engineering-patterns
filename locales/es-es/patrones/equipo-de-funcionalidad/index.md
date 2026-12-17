---
title: Equipo de funcionalidad
slug: equipo-de-funcionalidad
category: organizational
kind: pattern
summary: Un equipo multifuncional y de larga vida que toma funcionalidades completas para el cliente y cambia cada componente que toca la funcionalidad, en lugar de ser dueño de un componente y esperar a los demás.
aliases:
  - Equipo entre componentes
  - Feature Team
  - Cross-Component Team
tags:
  - team-organization
  - large-scale-agile
  - less
  - flow
related:
  - equipo-multifuncional
  - equipo-de-dos-pizzas
  - equipo-alineado-al-flujo
  - equipo-de-subsistema-complicado
  - propiedad-colectiva-del-código
  - ley-de-conway
  - equipo-de-plataforma
  - arquitectura-de-cortes-verticales
---
# Equipo de funcionalidad

## Resumen

Un equipo de funcionalidad es un equipo estable y multifuncional que toma del backlog una funcionalidad centrada en el cliente y la entrega de punta a punta, cambiando los componentes, las capas y los repositorios que la funcionalidad necesite. Su opuesto es el equipo de componente, que es dueño de un módulo y aporta una pieza de cada funcionalidad. Los equipos de funcionalidad cambian la propiedad profunda de un solo componente por muchas menos entregas entre equipos y un camino más corto de la idea al cliente.

## También conocido como

Equipo entre componentes (Cross-Component Team). Craig Larman y Bas Vodde, quienes escribieron el tratamiento más completo de la idea, describen a los equipos de funcionalidad como de larga vida, multifuncionales y entre componentes.

## Intención

Organizar los equipos alrededor del trabajo que valoran los clientes (las funcionalidades) en lugar de alrededor de la arquitectura (los componentes), para que un solo equipo pueda terminar un elemento valioso sin hacer cola detrás de otros equipos.

## Problema

Una empresa de reservas de viajes tiene cinco equipos de componente: Web UI, Mobile UI, Booking API, Pricing Engine y Payments. Producto pide «pagar en tres mensualidades». El trabajo se divide en cinco tareas, una por equipo. Cada equipo tiene su propio backlog y sus propias prioridades. Pricing termina su parte en el sprint uno. Payments está ocupado con un cambio regulatorio y asume la tarea en el sprint tres. El equipo de Web UI construye contra una respuesta simulada de pagos que resulta estar mal. Mobile hace su parte en el sprint cuatro. La integración saca a la luz dos malentendidos de los que nadie es dueño. La funcionalidad se entrega después de tres meses, aunque la suma del trabajo real fue de unas tres semanas.

Nadie fue lento. Cada equipo optimizó su propio componente y su propio backlog. La funcionalidad pasó la mayor parte de su vida esperando en colas entre equipos, y las únicas personas que vieron la funcionalidad completa fueron la responsable de producto y un jefe de proyecto cuyo trabajo a tiempo completo pasó a ser seguir dependencias. Esta es la trampa del equipo de componente: la estructura de la organización refleja la arquitectura, como predice la [Ley de Conway](../ley-de-conway/), y así cada cambio visible para el cliente debe cruzar esa estructura.

## Contexto y fuerzas

- **Las funcionalidades para el cliente atraviesan los componentes.** Casi cada cambio valioso toca varias capas: interfaz de usuario, API, lógica del dominio, almacenamiento.
- **Las entregas entre equipos son caras.** Cada entrega añade tiempo de espera, pierde contexto y crea riesgo de integración.
- **Los especialistas son reales.** Algunos componentes (un motor de precios, una integración de pagos) necesitan un conocimiento profundo que lleva meses adquirir.
- **La calidad del código necesita cuidado.** Cuando cualquiera puede cambiar cualquier componente, el diseño se puede erosionar a menos que haya estándares compartidos y custodia.
- **Las prioridades se fragmentan.** Con equipos de componente, la prioridad de la funcionalidad es el mínimo de cinco backlogs; nadie puede hacerla ir más rápido por su cuenta.
- **Aprender lleva tiempo.** Los equipos que tocan muchos componentes deben aprenderlos, y las primeras funcionalidades son más lentas.

## Solución

Forma equipos estables de cinco a nueve personas con la mezcla de habilidades (frontend, backend, pruebas, operaciones, diseño) necesaria para entregar la mayoría de las funcionalidades. Dale a cada equipo un área centrada en el cliente en la que centrarse, y déjalo cambiar cualquier componente que la funcionalidad necesite. Respalda esta organización con prácticas que mantengan sano el código compartido: [Propiedad colectiva del código](../propiedad-colectiva-del-código/), integración continua, estándares de código compartidos y guardianes de componentes que acompañan en lugar de vigilar la puerta.

Los participantes son:

- **Equipo de funcionalidad**: un [Equipo multifuncional](../equipo-multifuncional/) que toma funcionalidades completas del backlog.
- **Área de requisitos** (opcional a escala): una agrupación de funcionalidades centrada en el cliente, como «planificación del viaje» o «cambios después de la reserva», en la que se centran unos cuantos equipos de funcionalidad para poder construir conocimiento del dominio.
- **Un solo backlog de producto**: las funcionalidades se priorizan en un solo lugar, no se dividen en tareas por componente.
- **Guardianes de componentes o comunidades de práctica**: desarrolladores con experiencia que revisan los cambios arriesgados a un componente, les enseñan a los demás y mantienen coherente su diseño, sin ser dueños de un backlog aparte.
- **Infraestructura de ingeniería compartida**: construcción, pruebas y despliegue que funcionan en todo el código, a menudo provistos por un [Equipo de plataforma](../equipo-de-plataforma/).

La diferencia con un [Equipo alineado al flujo](../equipo-alineado-al-flujo/) es sobre todo de énfasis. Los equipos alineados al flujo, de Team Topologies, están alineados a un flujo de cambio del negocio y por lo general son dueños de un conjunto acotado de servicios. Los equipos de funcionalidad, de Large-Scale Scrum (LeSS), se definen por su libertad de trabajar en todos los componentes de un código compartido. Muchas organizaciones terminan con algo intermedio.

## Estructura

```mermaid
flowchart TB
    B[Single product backlog] --> T1[Feature team Red]
    B --> T2[Feature team Blue]
    T1 --> UI[Web and mobile UI]
    T1 --> API[Booking API]
    T1 --> PR[Pricing engine]
    T2 --> UI
    T2 --> API
    T2 --> PAY[Payments]
    G[Component guardians] -. review and coach .-> PR
    G -. review and coach .-> PAY
```

Las funcionalidades fluyen de un backlog a un equipo. El equipo cambia los componentes que la funcionalidad necesite, así que las flechas se abren de los equipos hacia los componentes en lugar de los componentes hacia las tareas. Los guardianes se muestran con líneas punteadas porque aconsejan y revisan; no son una cola aparte por la que deba pasar el trabajo.

## Ejemplo

Puedes hacer visible el coste de los equipos de componente con datos que ya tienes. El TypeScript de abajo toma elementos recientes del backlog (con los componentes que tocó cada uno, derivados de la historia de commits) y calcula, para una distribución de equipos dada, por cuántos equipos tuvo que pasar cada funcionalidad. Comparar la distribución actual de equipos de componente con una distribución propuesta de equipos de funcionalidad da un número concreto de las entregas entre equipos que eliminarías.

```typescript
type Component = "web-ui" | "mobile-ui" | "booking-api" | "pricing-engine" | "payments";

interface BacklogItem {
  id: string;
  title: string;
  components: readonly Component[];
  requirementArea: string;
}

interface TeamLayout {
  name: string;
  // Returns the teams needed to deliver the item.
  teamsFor(item: BacklogItem): ReadonlySet<string>;
}

interface HandoffReport {
  layout: string;
  averageTeamsPerItem: number;
  itemsNeedingThreeOrMoreTeams: string[];
  handoffs: number; // sum over items of (teams - 1)
}

function analyze(items: readonly BacklogItem[], layout: TeamLayout): HandoffReport {
  let totalTeams = 0;
  let handoffs = 0;
  const heavy: string[] = [];
  for (const item of items) {
    const teams = layout.teamsFor(item);
    totalTeams += teams.size;
    handoffs += Math.max(0, teams.size - 1);
    if (teams.size >= 3) heavy.push(item.id);
  }
  return {
    layout: layout.name,
    averageTeamsPerItem: Number((totalTeams / items.length).toFixed(2)),
    itemsNeedingThreeOrMoreTeams: heavy,
    handoffs,
  };
}

const componentOwners: Record<Component, string> = {
  "web-ui": "web-team",
  "mobile-ui": "mobile-team",
  "booking-api": "booking-team",
  "pricing-engine": "pricing-team",
  payments: "payments-team",
};

const componentTeams: TeamLayout = {
  name: "component teams",
  teamsFor: (item) => new Set(item.components.map((c) => componentOwners[c])),
};

const featureTeamsByArea: Record<string, string> = {
  "trip-planning": "team-red",
  "checkout": "team-blue",
  "post-booking": "team-green",
};

const featureTeams: TeamLayout = {
  name: "feature teams",
  teamsFor: (item) => {
    const team = featureTeamsByArea[item.requirementArea];
    if (!team) throw new Error(`No team for requirement area ${item.requirementArea}`);
    return new Set([team]);
  },
};
```

Ejecútalo con los elementos del trimestre pasado:

```typescript
const lastQuarter: BacklogItem[] = [
  { id: "TRV-101", title: "Pay in three installments", requirementArea: "checkout",
    components: ["web-ui", "mobile-ui", "booking-api", "pricing-engine", "payments"] },
  { id: "TRV-117", title: "Show fare rules before booking", requirementArea: "trip-planning",
    components: ["web-ui", "mobile-ui", "pricing-engine"] },
  { id: "TRV-122", title: "Change seat after booking", requirementArea: "post-booking",
    components: ["web-ui", "booking-api"] },
  { id: "TRV-130", title: "Fix rounding in tax line", requirementArea: "checkout",
    components: ["pricing-engine"] },
];

for (const layout of [componentTeams, featureTeams]) {
  console.log(analyze(lastQuarter, layout));
}
// { layout: "component teams", averageTeamsPerItem: 2.75, itemsNeedingThreeOrMoreTeams: ["TRV-101", "TRV-117"], handoffs: 7 }
// { layout: "feature teams", averageTeamsPerItem: 1, itemsNeedingThreeOrMoreTeams: [], handoffs: 0 }
```

La segunda línea es idealizada; en la realidad un equipo de funcionalidad todavía le pide a un guardián que revise un cambio arriesgado de precios, y algunos elementos van a abarcar varias áreas de requisitos. Aun así, pasar de siete entregas a más o menos cero para el mismo trabajo es el argumento en una tabla. La lista de componentes por elemento sale barata de la historia de tu control de versiones, así que puedes ejecutar este análisis antes de reorganizar a nadie.

## Cuándo usarlo

- La mayoría de los elementos valiosos del backlog tocan tres o más componentes, y el tiempo de entrega está dominado por la espera entre equipos.
- Varios equipos trabajan en un producto con un código compartido o un monorepositorio, y quieres un solo backlog de producto.
- Las personas responsables de proyecto o de programa pasan sus días siguiendo las dependencias entre equipos de funcionalidades ordinarias.
- Los problemas de integración se descubren tarde porque ningún equipo ve una funcionalidad funcionando de punta a punta.
- Estás adoptando un framework ágil a gran escala como Large-Scale Scrum (LeSS), que da por hecho los equipos de funcionalidad.

## Cuándo no usarlo

- Un componente requiere una experiencia rara y cambia poco, como un códec, un módulo de criptografía o un solucionador de precios. Mantén para él un pequeño [Equipo de subsistema complicado](../equipo-de-subsistema-complicado/) de especialistas.
- Los componentes son productos separados con sus propios clientes, ciclos de entrega y contratos (una plataforma interna para desarrolladores, una API pública). Trátalos como productos de un [Equipo de plataforma](../equipo-de-plataforma/).
- Tus herramientas de construcción, pruebas y despliegue no aguantan que muchos equipos cambien el mismo código. Arregla primero la integración continua, o los equipos de funcionalidad van a pasar su tiempo en conflictos de fusión.
- La regulación o un contrato exige un dueño nombrado que apruebe cada cambio a un componente, y esa aprobación no se puede delegar a un modelo de guardianes.
- La organización es un solo equipo. Los equipos de funcionalidad resuelven un problema de coordinación entre varios equipos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Muchas menos entregas entre equipos y menor tiempo de entrega por funcionalidad | Cada equipo debe aprender muchos componentes; al principio es más lento |
| Un solo equipo ve y prueba la funcionalidad completa | El diseño de los componentes se puede erosionar sin guardianes y estándares |
| Un solo backlog de producto aclara las prioridades | El conocimiento especializado profundo se reparte demasiado |
| Los equipos se pueden mover entre áreas de requisitos sin reorganizar el código | Requiere una integración continua fuerte y herramientas compartidas |
| Reduce la sobrecarga de gestión de proyectos para seguir dependencias | Los cambios concurrentes de varios equipos al mismo componente causan conflictos |

La tensión central está entre el flujo y la profundidad. Los equipos de componente conocen a fondo su componente y lo mantienen ordenado, pero cada funcionalidad espera en su cola. Los equipos de funcionalidad entregan funcionalidades rápido, pero nadie vive todo el día en un solo componente, así que su diseño depende de prácticas compartidas en lugar del cuidado de un solo dueño. La respuesta de Larman y Vodde es conservar la profundidad mediante comunidades de práctica y guardianes, y aceptar un periodo de aprendizaje a cambio del flujo. Si no puedes invertir en ese aprendizaje y en esas prácticas, un híbrido (equipos de funcionalidad más unos cuantos equipos de especialistas) es un lugar razonable para detenerte.

## Notas de implementación

- **Empieza con el backlog, no con el organigrama.** Reescribe los elementos del backlog como funcionalidades centradas en el cliente antes de reorganizar. Las tareas por componente en el backlog arrastran a los equipos de vuelta a pensar en componentes.
- **Usa áreas de requisitos a escala.** Con más de unos ocho equipos, agrupa las funcionalidades en áreas centradas en el cliente para que cada equipo pueda construir conocimiento del dominio en lugar de tocarlo todo.
- **Haz de los guardianes maestros.** Un guardián revisa los cambios arriesgados y programa en pareja con los equipos en el código que no conocen. Si el guardián se convierte en una cola de aprobación obligatoria, reconstruiste un equipo de componente.
- **Invierte en la integración continua.** Que muchos equipos cambien código compartido solo es seguro cuando todos integran al tronco con frecuencia y el build es rápido. Consulta [Integración continua](../integración-continua/) y [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/).
- **Difunde el conocimiento de forma deliberada.** La [Programación en pareja](../programación-en-pareja/) y la [Programación en grupo](../programación-en-grupo/) a través de las fronteras de los componentes acortan la curva de aprendizaje.
- **Mantén estables los equipos.** Los equipos de funcionalidad son de larga vida. Formar un equipo nuevo por funcionalidad es un equipo de proyecto, que pierde el aprendizaje cada vez.
- **Mide el tiempo de entrega.** Sigue el tiempo de «iniciado» a «en producción» por funcionalidad antes y después. Ese número, no el número de componentes que toca cada equipo, te dice si el cambio funcionó.

## Usos conocidos

- Large-Scale Scrum (LeSS) trata los equipos de funcionalidad como una regla estructural central y documenta su guía en less.works.
- Larman y Vodde sacaron su guía del acompañamiento a grandes grupos de producto, incluido el desarrollo de productos de telecomunicaciones, y sus libros incluyen material de casos de esas adopciones.
- Los squads de Spotify, como se describieron en 2012, eran equipos pequeños con responsabilidad de punta a punta sobre un área de funcionalidades, cercanos en espíritu a los equipos de funcionalidad.
- *Succeeding with Agile* de Mike Cohn trata la elección entre equipos de funcionalidad y de componente, y recomienda favorecer los equipos de funcionalidad.

## Patrones relacionados

- [Equipo multifuncional](../equipo-multifuncional/): la mezcla de habilidades que requiere un equipo de funcionalidad.
- [Equipo de dos pizzas](../equipo-de-dos-pizzas/): la restricción de tamaño que por lo general respetan los equipos de funcionalidad.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): la contraparte de Team Topologies, alineada a un flujo de cambio y por lo general dueña de un conjunto acotado de servicios.
- [Equipo de subsistema complicado](../equipo-de-subsistema-complicado/): la excepción deliberada para los componentes que necesitan una experiencia rara.
- [Propiedad colectiva del código](../propiedad-colectiva-del-código/): la práctica de código que hace seguro el trabajo entre componentes.
- [Ley de Conway](../ley-de-conway/): explica por qué los equipos de componente producen una entrega con forma de componentes.
- [Equipo de plataforma](../equipo-de-plataforma/): da infraestructura compartida para que los equipos de funcionalidad se mantengan centrados en las funcionalidades.
- [Arquitectura de cortes verticales](../arquitectura-de-cortes-verticales/): una arquitectura que coincide con la forma de trabajar de los equipos de funcionalidad, al organizar el código alrededor de las funcionalidades.

## Referencias y lecturas adicionales

- Craig Larman y Bas Vodde, *Scaling Lean & Agile Development: Thinking and Organizational Tools for Large-Scale Scrum*, Addison-Wesley, 2008. El capítulo sobre los equipos de funcionalidad es el tratamiento canónico.
- Craig Larman y Bas Vodde, *Practices for Scaling Lean & Agile Development: Large, Multisite, and Offshore Product Development with Large-Scale Scrum*, Addison-Wesley, 2010.
- LeSS Company, «Feature Teams», less.works. <https://less.works/less/structure/feature-teams>
- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009.
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Henrik Kniberg y Anders Ivarsson, «Scaling Agile @ Spotify with Tribes, Squads, Chapters and Guilds», 2012.
- Melvin E. Conway, «How Do Committees Invent?», *Datamation*, 1968. <https://en.wikipedia.org/wiki/Conway%27s_law>
- Wikipedia, «Large-Scale Scrum». <https://en.wikipedia.org/wiki/Large-Scale_Scrum>
