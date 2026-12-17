---
title: Equipo de dos pizzas
slug: equipo-de-dos-pizzas
category: organizational
kind: pattern
summary: Mantén cada equipo lo bastante pequeño para que dos pizzas lo alimenten, y dale la propiedad total de una parte bien definida del producto para que pueda avanzar sin pedir permiso.
aliases:
  - Regla de las dos pizzas
  - Equipo pequeño autónomo
  - Two-Pizza Team
  - Two-Pizza Rule
  - Small Autonomous Team
tags:
  - team-size
  - team-organization
  - autonomy
  - ownership
related:
  - equipo-alineado-al-flujo
  - equipo-multifuncional
  - equipo-de-funcionalidad
  - ley-de-conway
  - maniobra-inversa-de-conway
  - servicio-por-equipo
  - arquitectura-de-microservicios
  - agregar-personas-a-un-proyecto-retrasado
---
# Equipo de dos pizzas

## Resumen

Un equipo de dos pizzas es lo bastante pequeño para alimentarse con dos pizzas, lo que en la práctica significa entre cinco y diez personas. El tamaño es la parte memorable, pero el patrón solo funciona cuando el equipo pequeño también es dueño de algo de punta a punta: un servicio, una capacidad del negocio o una porción del producto, con la autoridad para cambiarlo, entregarlo y operarlo. El tamaño pequeño mantiene barata la comunicación; la propiedad evita que el equipo necesite permiso.

## También conocido como

Regla de las dos pizzas (Two-Pizza Rule), equipo pequeño autónomo (Small Autonomous Team). Amazon describió después una evolución de la idea con el nombre de equipos con «líder de un solo hilo» (single-threaded leader), donde el énfasis pasó del número de personas a tener un líder y un equipo centrados por completo en una sola cosa.

## Intención

Limitar el tamaño de los equipos para que la coordinación se quede dentro del equipo y siga siendo barata, y combinar ese límite con fronteras de propiedad claras para que la mayor parte del trabajo la pueda terminar un solo equipo sin esperar a otros.

## Problema

Imagina una tienda en línea cuyo checkout, catálogo e historial de pedidos viven en un solo código mantenido por un único «equipo web» de 28 personas ingenieras. Cada lunes hay una reunión de planificación de dos horas en la que la mayoría está sentada en silencio. Un cambio al motor de promociones necesita la aprobación de tres ingenieros sénior que tienen la agenda llena durante días. Dos desarrolladores pasan una semana construyendo versiones que se solapan del mismo cálculo de descuentos porque ninguno sabía que el otro había empezado. Las entregas ocurren cada tres semanas porque nadie puede decir con confianza que los cambios de las 28 personas no se rompen entre sí.

La respuesta de la dirección es contratar. Se suman seis ingenieros nuevos. La velocidad baja. Esta es la [ley de Brooks](https://en.wikipedia.org/wiki/Brooks%27s_law) en acción: cada persona nueva añade caminos de comunicación, coste de arranque y sobrecarga de coordinación. Con 28 personas hay 378 conversaciones posibles entre pares; con 34 hay 561. Nadie tiene esas conversaciones, así que el conocimiento se fragmenta y la gente toma decisiones con supuestos obsoletos.

El problema no es que los ingenieros sean lentos. Es que la unidad de trabajo (el equipo) es demasiado grande para coordinarse de manera informal y demasiado enredada para coordinarse de manera formal.

## Contexto y fuerzas

- **El coste de comunicación crece más rápido que el número de personas.** El número de canales entre pares es n(n-1)/2, así que duplicar el equipo más o menos cuadruplica los caminos.
- **El esfuerzo individual baja en los grupos grandes.** El [efecto Ringelmann](https://en.wikipedia.org/wiki/Ringelmann_effect) y la [holgazanería social](https://en.wikipedia.org/wiki/Social_loafing) describen cómo la gente contribuye menos cuando su contribución es más difícil de ver.
- **Los equipos pequeños no pueden hacerlo todo.** Un equipo de seis no puede ser dueño de toda una plataforma de comercio electrónico. Algo se tiene que dividir, y dividir crea fronteras.
- **Las fronteras crean dependencias.** Cada división introduce interfaces entre equipos, y las fronteras mal colocadas se convierten en colas de peticiones entre equipos.
- **La autonomía necesita propiedad.** Un equipo pequeño que debe pedirle permiso a un grupo de bases de datos, a un grupo de entregas y a un comité de arquitectura antes de entregar es pequeño pero no rápido.
- **Los equipos necesitan suficiente redundancia.** Si es demasiado pequeño, unas vacaciones o una renuncia detienen al equipo.

## Solución

Pon un tope al tamaño del equipo en el punto en que todos pueden mantenerse informados mediante la conversación: dos pizzas es la medida popular, y de cinco a nueve personas es el rango práctico común. Después divide el sistema para que cada equipo sea dueño de una parte coherente de él, con una interfaz publicada hacia el resto de la organización.

Los participantes son:

- **El equipo**: de cinco a nueve personas con las habilidades para construir, probar, entregar y operar aquello de lo que son dueñas. Eso por lo general lo convierte en un [Equipo multifuncional](../equipo-multifuncional/).
- **El alcance propio**: un servicio, un conjunto de servicios o una capacidad del negocio como «precios» o «devoluciones». La propiedad incluye la guardia, el backlog y el roadmap.
- **La interfaz**: una API, un flujo de eventos o un contrato documentado mediante el cual otros equipos consumen el alcance. Los equipos hablan mucho con más frecuencia mediante interfaces que mediante reuniones.
- **El único dueño de las prioridades**: un líder o dueño de producto que fija las prioridades del equipo, para que el equipo no sirva a varios amos.
- **Una métrica de aptitud**: una medida del resultado propio del equipo (tasa de conversión para el checkout, latencia de reembolsos para las devoluciones) que el equipo puede mover sin otros.

La jugada estructural es dividir según las capacidades del negocio, no según las capas técnicas. Un «equipo de base de datos» o un «equipo de frontend» pequeño sigue dependiendo de todos los demás equipos para cada funcionalidad. La [Ley de Conway](../ley-de-conway/) predice que tu arquitectura va a reflejar estas fronteras entre equipos, así que la [Maniobra inversa de Conway](../maniobra-inversa-de-conway/) sugiere dibujar las fronteras entre equipos donde quieres que estén las fronteras de la arquitectura.

## Estructura

```mermaid
flowchart LR
    subgraph Checkout["Checkout team (6)"]
        C[checkout-service]
    end
    subgraph Pricing["Pricing team (7)"]
        P[pricing-service]
        PR[promotions-service]
    end
    subgraph Catalog["Catalog team (5)"]
        CA[catalog-service]
    end
    C -- "GET /prices" --> P
    C -- "GET /products" --> CA
    PR -- "price-changed events" --> CA
```

Cada caja es un equipo con un número de personas dentro del límite, y cada uno es dueño por completo de sus servicios. Las flechas son interfaces, no reuniones: el equipo de checkout consume precios mediante una API y puede entregar según su propio calendario siempre que respete el contrato. Cuando las flechas entre dos equipos se hacen pesadas (muchas llamadas, cambios conjuntos frecuentes), es señal de que la frontera está en el lugar equivocado.

## Ejemplo

Los patrones organizacionales no se implementan en código, pero sí se pueden verificar en código. Muchas empresas mantienen un catálogo de servicios (Backstage y herramientas similares) que registra qué equipo es dueño de qué componente. El TypeScript de abajo es un lint del catálogo que se ejecuta en la integración continua. Señala los equipos que pasan del límite de tamaño, los servicios sin dueño o con varios dueños y los equipos que se convirtieron en centros de dependencias entre equipos, lo que por lo general significa que una frontera está mal colocada.

```typescript
interface Team {
  id: string;
  members: readonly string[];
  productOwner: string;
}

interface Service {
  name: string;
  owners: readonly string[];   // team ids
  dependsOn: readonly string[]; // service names
}

interface Finding {
  severity: "error" | "warning";
  subject: string;
  message: string;
}

interface CatalogPolicy {
  maxTeamSize: number;           // the two-pizza limit
  minTeamSize: number;           // below this, one absence stalls the team
  maxCrossTeamDependencies: number;
}

const pairwiseChannels = (size: number): number => (size * (size - 1)) / 2;

export function lintCatalog(
  teams: readonly Team[],
  services: readonly Service[],
  policy: CatalogPolicy,
): Finding[] {
  const findings: Finding[] = [];
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const ownerOf = new Map<string, string>();

  for (const team of teams) {
    const size = team.members.length;
    if (size > policy.maxTeamSize) {
      findings.push({
        severity: "error",
        subject: team.id,
        message: `${size} members (${pairwiseChannels(size)} channels); split along a business capability`,
      });
    } else if (size < policy.minTeamSize) {
      findings.push({ severity: "warning", subject: team.id, message: `only ${size} members; fragile to absence` });
    }
  }

  for (const service of services) {
    const known = service.owners.filter((id) => teamById.has(id));
    if (known.length === 0) {
      findings.push({ severity: "error", subject: service.name, message: "no owning team" });
    } else if (known.length > 1) {
      findings.push({
        severity: "error",
        subject: service.name,
        message: `shared by ${known.join(", ")}; shared ownership means nobody owns it`,
      });
    } else {
      ownerOf.set(service.name, known[0]!);
    }
  }

  const crossTeamEdges = new Map<string, Set<string>>();
  for (const service of services) {
    const from = ownerOf.get(service.name);
    if (!from) continue;
    for (const dep of service.dependsOn) {
      const to = ownerOf.get(dep);
      if (to && to !== from) {
        const set = crossTeamEdges.get(from) ?? new Set<string>();
        set.add(to);
        crossTeamEdges.set(from, set);
      }
    }
  }
  for (const [teamId, others] of crossTeamEdges) {
    if (others.size > policy.maxCrossTeamDependencies) {
      findings.push({
        severity: "warning",
        subject: teamId,
        message: `depends on ${others.size} other teams (${[...others].join(", ")}); review boundaries`,
      });
    }
  }
  return findings;
}
```

Aquí está en uso, como un paso del pipeline dueño del repositorio del catálogo:

```typescript
const teams: Team[] = [
  { id: "checkout", productOwner: "amara", members: ["amara", "li", "jo", "sam", "ravi", "eve"] },
  { id: "pricing", productOwner: "nico", members: ["nico", "ana", "tom", "kai", "mia", "ben", "zoe", "lee", "ida", "max", "ola"] },
  { id: "catalog", productOwner: "uma", members: ["uma", "raj", "ivy"] },
];

const services: Service[] = [
  { name: "checkout-service", owners: ["checkout"], dependsOn: ["pricing-service", "catalog-service", "tax-service"] },
  { name: "pricing-service", owners: ["pricing"], dependsOn: [] },
  { name: "promotions-service", owners: ["pricing", "catalog"], dependsOn: ["catalog-service"] },
  { name: "catalog-service", owners: ["catalog"], dependsOn: [] },
  { name: "tax-service", owners: [], dependsOn: [] },
];

const findings = lintCatalog(teams, services, { maxTeamSize: 9, minTeamSize: 4, maxCrossTeamDependencies: 3 });
for (const f of findings) console.log(`[${f.severity}] ${f.subject}: ${f.message}`);
// [error] pricing: 11 members (55 channels); split along a business capability
// [warning] catalog: only 3 members; fragile to absence
// [error] promotions-service: shared by pricing, catalog; shared ownership means nobody owns it
// [error] tax-service: no owning team
if (findings.some((f) => f.severity === "error")) throw new Error("catalog policy violated");
```

La salida es un punto de partida para la conversación, no un veredicto. Un equipo de precios de 11 personas podría dividirse en «precios base» y «promociones», lo que también resuelve la propiedad compartida de `promotions-service`. El punto de poner la regla en código es que la organización note la deriva la misma semana en que ocurre y no un año después.

## Cuándo usarlo

- Un equipo creció a más de unas diez personas y las reuniones, la planificación y la revisión de código se hicieron visiblemente más lentas.
- Vas hacia servicios desplegables de forma independiente y necesitas que cada servicio tenga exactamente un dueño que rinda cuentas.
- El producto se puede dividir en capacidades del negocio que cambian por razones distintas (búsqueda, checkout, devoluciones, notificaciones).
- Quieres que los equipos sean dueños de resultados (una métrica) en lugar de productos de trabajo (una lista de tickets).
- Estás escalando una organización de ingeniería y quieres que el crecimiento añada equipos en lugar de agrandar los existentes.

## Cuándo no usarlo

- Todo el producto es lo bastante pequeño para un solo equipo. Dividir una empresa de diez personas en dos equipos de cinco añade una frontera y no compra nada.
- El trabajo todavía no se puede dividir, por ejemplo en un prototipo temprano donde el modelo del dominio cambia cada semana. Mantén un solo equipo hasta que aparezcan costuras estables.
- Planificas reducir los equipos sin darles propiedad, autoridad para entregar ni acceso operativo. Los equipos pequeños dependientes son peores que un equipo grande, porque ahora cada funcionalidad necesita una negociación entre equipos.
- El trabajo requiere una experiencia profunda y rara que no se puede repartir entre varios equipos pequeños. Considera un [Equipo de subsistema complicado](../equipo-de-subsistema-complicado/) en lugar de forzar esa experiencia en cada equipo.
- Estás usando el tamaño de los equipos como control de plantilla o como forma de recortar costes. El patrón trata del flujo, y aplicarlo como regla de presupuesto produce equipos con poco personal y alcance completo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Pocos canales de comunicación; las decisiones se toman en la conversación | Más equipos significan más interfaces que diseñar, versionar y mantener |
| Propiedad y rendición de cuentas claras de cada componente | El trabajo que abarca varias capacidades requiere coordinación entre equipos |
| Los equipos pueden entregar según su propio calendario | Es probable la duplicación entre equipos (herramientas similares, código similar) |
| El crecimiento añade equipos en lugar de frenar a los existentes | Los equipos pequeños son sensibles a las ausencias y a la rotación |
| La métrica de un equipo hace visible su impacto | Las malas fronteras fijan una mala arquitectura, según la ley de Conway |

La tensión central está entre la velocidad local y la coherencia global. Los equipos pequeños y autónomos se mueven rápido dentro de su frontera, y el precio se paga en las fronteras: trabajo de integración, contratos de API y una tentación constante de duplicar. El patrón vale la pena cuando las fronteras coinciden con la forma en que el negocio cambia de verdad, para que la mayor parte del trabajo se quede dentro de un solo equipo. Cuando la mayoría de las funcionalidades cruzan tres equipos, la organización optimizó cada equipo y frenó el conjunto, y la corrección es volver a dibujar las fronteras, no añadir reuniones de coordinación.

## Notas de implementación

- **El tamaño es un techo, no un objetivo.** De cinco a siete es un rango cómodo. Por debajo de cuatro, el equipo no puede absorber las ausencias; por encima de nueve, empiezan a formarse subgrupos por su cuenta.
- **Sé dueño de la operación, no solo de la construcción.** Un equipo que le lanza el código por encima de la valla a operaciones no es autónomo. Dale a cada equipo su propio pipeline de despliegue, sus paneles y su rotación de guardia.
- **Un backlog, un dueño de las prioridades.** Si dos responsables de producto pueden cada uno añadir trabajo de máxima prioridad, el equipo es en la práctica dos medios equipos.
- **Divide por capacidad, no por capa.** Un equipo pequeño de frontend y un equipo pequeño de backend son dos equipos que deben coordinarse en cada funcionalidad. Prefiere las fronteras de [Equipo de funcionalidad](../equipo-de-funcionalidad/) o de [Equipo alineado al flujo](../equipo-alineado-al-flujo/).
- **Vigila los mapas de dependencias.** Sigue qué equipos bloquean a cuáles otros. Un equipo que aparece en cada cadena de dependencias es o una plataforma (conviértelo en un [Equipo de plataforma](../equipo-de-plataforma/) con interfaces de autoservicio) o una señal de una frontera mal colocada.
- **Mantén estables los equipos.** Mover a las personas entre equipos cada trimestre destruye el contexto compartido que hace efectivos a los equipos pequeños. Mueve el trabajo a los equipos, no los equipos al trabajo.
- **Espera duplicación y gestiónala con ligereza.** Algo de solapamiento es el precio de la autonomía; las bibliotecas compartidas y un [Camino dorado](../camino-dorado/) lo reducen sin volver a introducir la aprobación central.

## Usos conocidos

- Amazon popularizó la regla. Su whitepaper de AWS «Introduction to DevOps on AWS» cita a Jeff Bezos: «We try to create teams that are no larger than can be fed by two pizzas» (tratamos de crear equipos que no sean más grandes de lo que pueden alimentar dos pizzas). La historia de la empresa de Brad Stone y el libro Working Backwards de dos exejecutivos de Amazon describen cómo se desarrolló la regla y cómo evolucionó después hacia los líderes de un solo hilo.
- La Guía de Scrum recomienda que los Scrum Teams tengan por lo general 10 personas o menos.
- Team Topologies recomienda equipos de más o menos cinco a nueve personas, basándose en investigaciones sobre el tamaño de los grupos como el [número de Dunbar](https://en.wikipedia.org/wiki/Dunbar%27s_number).
- El modelo de squads de Spotify, descrito por Henrik Kniberg y Anders Ivarsson en 2012, usaba squads pequeños y autónomos con responsabilidad de punta a punta.

## Patrones relacionados

- [Equipo multifuncional](../equipo-multifuncional/): la mezcla de habilidades que permite a un equipo pequeño terminar el trabajo sin entregas entre equipos.
- [Equipo de funcionalidad](../equipo-de-funcionalidad/): una forma de dibujar la frontera para que un equipo pequeño pueda entregar funcionalidades completas para el cliente.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): el nombre de Team Topologies para un equipo pequeño alineado a un flujo de cambio del negocio.
- [Ley de Conway](../ley-de-conway/): explica por qué las fronteras entre equipos se convierten en fronteras del sistema.
- [Maniobra inversa de Conway](../maniobra-inversa-de-conway/): moldear deliberadamente los equipos para obtener la arquitectura que quieres.
- [Servicio por equipo](../servicio-por-equipo/): la versión del lado de los microservicios de un dueño por componente.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): el estilo de arquitectura que a menudo acompaña a los equipos pequeños y autónomos.
- [Agregar personas a un proyecto retrasado](../agregar-personas-a-un-proyecto-retrasado/): el antipatrón al que invita hacer crecer un equipo en lugar de añadir equipos.

## Referencias y lecturas adicionales

- Martin Fowler, «Two Pizza Team», martinfowler.com, 2023. <https://martinfowler.com/bliki/TwoPizzaTeam.html>
- Amazon Web Services, «Introduction to DevOps on AWS», whitepaper de AWS, sección «Communication and collaboration». <https://docs.aws.amazon.com/whitepapers/latest/introduction-devops-aws/communication-collaboration.html>
- Colin Bryar y Bill Carr, *Working Backwards: Insights, Stories, and Secrets from Inside Amazon*, St. Martin's Press, 2021.
- Brad Stone, *The Everything Store: Jeff Bezos and the Age of Amazon*, Little, Brown and Company, 2013.
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, edición de aniversario, Addison-Wesley, 1995. <https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- J. Richard Hackman, *Leading Teams: Setting the Stage for Great Performances*, Harvard Business School Press, 2002.
- Ken Schwaber y Jeff Sutherland, *The Scrum Guide*, 2020. <https://scrumguides.org/scrum-guide.html>
- Henrik Kniberg y Anders Ivarsson, «Scaling Agile @ Spotify with Tribes, Squads, Chapters and Guilds», 2012.
