---
title: Maniobra inversa de Conway
slug: maniobra-inversa-de-conway
category: organizational
kind: pattern
summary: Diseña la estructura de tus equipos para que coincida con la arquitectura de software que quieres, para que la ley de Conway atraiga el sistema hacia esa arquitectura en lugar de alejarlo de ella.
aliases:
  - Maniobra de Conway invertida
  - Conway inverso
  - Inverse Conway Maneuver
  - Reverse Conway Maneuver
  - Inverse Conway
tags:
  - organization
  - architecture
  - team-topology
  - socio-technical
related:
  - ley-de-conway
  - equipo-alineado-al-flujo
  - servicio-por-equipo
  - contexto-delimitado
  - descomposición-por-subdominio
  - arquitectura-de-microservicios
  - función-de-aptitud-de-arquitectura
  - monolito-distribuido
---
# Maniobra inversa de Conway

## Resumen

La maniobra inversa de Conway convierte la [Ley de Conway](../ley-de-conway/) de una observación en una herramienta. En lugar de dejar que tus equipos actuales dicten la arquitectura, decides qué arquitectura quieres y después moldeas los equipos, la propiedad y los caminos de comunicación para que coincidan con ella. La organización se convierte en el primer borrador del diseño.

## También conocido como

Maniobra de Conway invertida (Reverse Conway Maneuver), o simplemente «Conway inverso» (Inverse Conway). El Technology Radar de Thoughtworks la puso en el anillo Trial en enero de 2015, y *Team Topologies* de Matthew Skelton y Manuel Pais la convirtió en una idea central del diseño de equipos.

## Intención

Obtener una arquitectura objetivo construyendo primero la estructura de equipos que la produciría de forma natural, y después mantener alineadas las fronteras entre equipos y las fronteras del sistema conforme ambas evolucionan.

## Problema

Una empresa de logística opera una sola plataforma de envíos. Su departamento de ingeniería está organizado por capa técnica: un equipo de frontend, un equipo de API, un equipo de datos y un equipo de operaciones. La dirección quiere dividir la plataforma en servicios de cotización, reserva, seguimiento y facturación, para que cada parte del negocio pueda moverse a su propio ritmo.

Los arquitectos publican un hermoso diagrama objetivo con cuatro servicios, cada uno dueño de sus datos. Después no pasa gran cosa. El equipo de API divide su código en cuatro carpetas, pero los sigue entregando juntos porque es un solo equipo con un solo backlog. El equipo de datos conserva un solo esquema compartido, porque es un solo equipo y así puede gestionar el trabajo. El equipo de frontend conserva una sola app que llama a los cuatro «servicios» mediante un cliente compartido. Cada funcionalidad todavía necesita a todos los equipos. Después de dieciocho meses, hay cuatro desplegables que deben entregarse juntos y que comparten una base de datos: un [Monolito distribuido](../monolito-distribuido/).

La arquitectura fracasó porque la organización seguía teniendo la forma de la antigua. La ley de Conway trabajaba contra el plan cada día, en cada reunión de planificación y en cada entrega entre equipos, y ningún diagrama podía ganarle en la votación.

## Contexto y fuerzas

- **La comunicación moldea el diseño.** Los equipos construyen interfaces donde tienen que coordinarse y mezclan el código donde no.
- **Los planes de arquitectura son débiles, las estructuras de equipos son fuertes.** La gente sigue su backlog, a su jefe y su rotación de guardia, no un diagrama en una wiki.
- **Reorganizar es costoso.** Altera las relaciones, las carreras y la entrega. Hacerlo dos veces porque el primer intento estuvo mal es peor.
- **El código existente se resiste a los equipos nuevos.** Los equipos nuevos heredan un código cuyas costuras dibujaron los equipos antiguos, así que durante un tiempo la propiedad va a ser desordenada.
- **La carga cognitiva es finita.** Un equipo solo puede ser dueño de cierta cantidad de dominio y tecnología antes de que baje la calidad. Las fronteras objetivo tienen que caber en lo que un equipo puede tener en la cabeza.
- **El negocio sigue moviéndose.** Debes seguir entregando funcionalidades mientras cambia la estructura.

## Solución

Trabaja hacia atrás desde la arquitectura que quieres hasta los equipos que la producirían.

1. **Elige las fronteras objetivo.** Básalas en las capacidades del negocio o en los subdominios (consulta [Descomposición por subdominio](../descomposición-por-subdominio/) y [Contexto delimitado](../contexto-delimitado/)), dimensionadas para que un equipo pueda ser dueño de cada una.
2. **Diseña los equipos alrededor de esas fronteras.** Forma equipos multifuncionales y de larga vida, por lo general [equipos alineados al flujo](../equipo-alineado-al-flujo/), cada uno dueño de una frontera de punta a punta: interfaz de usuario, lógica, datos y operación.
3. **Asigna una propiedad explícita.** Cada módulo, servicio, pipeline y base de datos tiene exactamente un equipo dueño. La propiedad compartida de un componente recrea en silencio los antiguos caminos de comunicación.
4. **Moldea los caminos de comunicación.** Decide qué equipos deberían hablar a menudo (colaboran en una interfaz emergente) y cuáles deberían interactuar solo mediante una API estable. Haz que el segundo tipo sea el predeterminado.
5. **Mueve el código hacia los equipos.** Refactoriza de forma gradual, a menudo con una [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/), para que el código de cada equipo se pueda construir y desplegar por separado.
6. **Protege las fronteras.** Usa [funciones de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/) que hagan fallar el build cuando el código cruce una frontera entre equipos por otro lugar que no sea su interfaz publicada.

Los participantes son:

- **Arquitectura objetivo**: las fronteras que quieres, expresadas como dominios o servicios.
- **Equipos**: grupos de larga vida, cada uno dueño de una o más fronteras.
- **Mapa de propiedad**: el registro autoritativo de qué equipo es dueño de qué.
- **Modos de interacción**: cómo se espera que los equipos trabajen entre sí (colaboración, consumir un servicio, facilitación, en los términos de *Team Topologies*).
- **Barandillas**: verificaciones automatizadas que mantienen el código alineado con el mapa de propiedad.

## Estructura

```mermaid
flowchart TB
    T[Target architecture: quoting, booking, tracking, billing] --> O[Design teams around target boundaries]
    O --> Q[Quoting team]
    O --> B[Booking team]
    O --> K[Tracking team]
    O --> L[Billing team]
    Q --> QS[Quoting service and data]
    B --> BS[Booking service and data]
    K --> KS[Tracking service and data]
    L --> LS[Billing service and data]
    QS -- published API --> BS
    BS -- events --> KS
    BS -- events --> LS
    G[Fitness functions] -. enforce .-> QS
    G -. enforce .-> BS
    G -. enforce .-> KS
    G -. enforce .-> LS
```

La secuencia va de arriba hacia abajo. Primero viene la arquitectura objetivo, los equipos se diseñan a partir de ella y después cada equipo construye y es dueño de una parte. Las interfaces entre servicios corresponden a los caminos de interacción planificados entre equipos. Las funciones de aptitud mantienen honesto el código cuando las fechas límite tientan a alguien a tomar un atajo a través de una frontera.

## Ejemplo

La maniobra es sobre todo organizacional, pero las barandillas son código. Esta verificación en TypeScript se ejecuta en la integración continua sobre un monorepositorio. Lee el mapa de propiedad que codifica la estructura de equipos objetivo y falla cuando el código de un equipo importa las partes internas de otro equipo en lugar de su punto de entrada público. La infraestructura, como los pipelines de despliegue separados y los permisos de base de datos, hace cumplir las mismas reglas en tiempo de ejecución.

```typescript
type Team = "quoting" | "booking" | "tracking" | "billing" | "platform";

interface Boundary {
  team: Team;
  root: string;      // directory the team owns
  publicApi: string; // the only file other teams may import
}

interface ImportEdge {
  file: string;      // importing file
  specifier: string; // resolved path of the imported module
}

interface Violation {
  file: string;
  imported: string;
  fromTeam: Team;
  toTeam: Team;
  reason: string;
}

// The target organization, expressed as code. Changing a team boundary is a reviewed change here.
const boundaries: readonly Boundary[] = [
  { team: "quoting", root: "domains/quoting/", publicApi: "domains/quoting/index.ts" },
  { team: "booking", root: "domains/booking/", publicApi: "domains/booking/index.ts" },
  { team: "tracking", root: "domains/tracking/", publicApi: "domains/tracking/index.ts" },
  { team: "billing", root: "domains/billing/", publicApi: "domains/billing/index.ts" },
  { team: "platform", root: "platform/", publicApi: "platform/index.ts" },
];

// Allowed team-to-team dependencies. Anything else needs a conversation, not just a pull request.
const allowed: ReadonlyMap<Team, ReadonlySet<Team>> = new Map([
  ["quoting", new Set<Team>(["platform"])],
  ["booking", new Set<Team>(["quoting", "platform"])],
  ["tracking", new Set<Team>(["platform"])], // learns about bookings through events only
  ["billing", new Set<Team>(["platform"])],
  ["platform", new Set<Team>()],
]);

function boundaryOf(path: string): Boundary | undefined {
  return boundaries.find((b) => path.startsWith(b.root));
}

export function checkTeamBoundaries(edges: readonly ImportEdge[]): Violation[] {
  const violations: Violation[] = [];

  for (const { file, specifier } of edges) {
    const from = boundaryOf(file);
    const to = boundaryOf(specifier);
    if (!from || !to || from.team === to.team) continue;

    if (!allowed.get(from.team)?.has(to.team)) {
      violations.push({
        file, imported: specifier, fromTeam: from.team, toTeam: to.team,
        reason: `${from.team} may not depend on ${to.team}; agree an interaction mode first`,
      });
    } else if (specifier !== to.publicApi) {
      violations.push({
        file, imported: specifier, fromTeam: from.team, toTeam: to.team,
        reason: `import ${to.publicApi} instead of ${to.team} internals`,
      });
    }
  }
  return violations;
}
```

Un paso de CI le pasa el grafo de importaciones resuelto (de la API del compilador de TypeScript o de una herramienta como dependency-cruiser) y falla ante cualquier violación:

```typescript
const edges: ImportEdge[] = [
  { file: "domains/booking/createBooking.ts", specifier: "domains/quoting/index.ts" },
  { file: "domains/booking/createBooking.ts", specifier: "domains/quoting/pricing/surcharges.ts" },
  { file: "domains/tracking/eta.ts", specifier: "domains/booking/repository.ts" },
  { file: "domains/billing/invoice.ts", specifier: "platform/index.ts" },
];

const violations = checkTeamBoundaries(edges);
for (const v of violations) {
  console.error(`${v.file} -> ${v.imported}: ${v.reason}`);
}
if (violations.length > 0) {
  throw new Error(`${violations.length} team boundary violation(s)`);
}
// booking reaches into quoting internals; tracking reads booking's repository directly.
```

La parte interesante es el mapa `allowed`. Codifica la estructura de comunicación planificada. Cuando el equipo de seguimiento quiere leer directamente los datos de reservas, la verificación falla, y la corrección es una decisión entre equipos (publicar un evento, añadir una API) en lugar de un atajo silencioso. La barandilla convierte la ley de Conway en un artefacto revisable y versionado.

## Cuándo usarlo

- Tienes una arquitectura objetivo que la estructura de equipos actual no puede producir, por ejemplo equipos por capas y un objetivo de servicios por capacidad.
- Estás empezando un producto nuevo grande y puedes diseñar los equipos antes de que exista el código, que es el momento más barato.
- Una migración a microservicios o a un [Monolito modular](../monolito-modular/) se sigue atascando porque cada cambio necesita a varios equipos.
- Los equipos se esperan constantemente entre sí, y el análisis muestra que las esperas siguen las fronteras entre equipos y no las fronteras del dominio.
- Estás creciendo más allá del punto donde todos se pueden coordinar de manera informal, más o menos después de dos o tres equipos.

## Cuándo no usarlo

- Todavía no entiendes el dominio lo bastante bien para elegir fronteras estables. Reorganizar alrededor de suposiciones las hace permanentes; empieza con un [Monolito modular](../monolito-modular/) y aprende.
- La organización es un solo equipo. No hay estructura de comunicación entre equipos que cambiar.
- La restricción real está en otro sitio, como pruebas manuales lentas o un comité de aprobación de entregas. Los equipos nuevos no van a arreglar eso.
- No puedes cambiar de verdad las estructuras de equipos, las líneas de informe ni la propiedad. Anunciar la maniobra sin la autoridad para hacerla produce una reorganización solo en papel.
- Como ritual anual. Las reorganizaciones frecuentes destruyen la confianza y el conocimiento del dominio que hacen efectivos a los equipos de larga vida.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Usa la ley de Conway como una fuerza a favor de la arquitectura en lugar de en contra | Requiere autoridad organizacional real, no solo influencia arquitectónica |
| Reduce la coordinación para la mayoría de los cambios una vez que los equipos son dueños de capacidades completas | Altera a las personas, las relaciones y la entrega durante la transición |
| Hace explícita la propiedad, lo que mejora las operaciones y la rendición de cuentas | Las fronteras equivocadas son caras de deshacer, porque ahora también son personas además de código |
| Les da a quienes diseñan la arquitectura y a quienes gestionan un vocabulario compartido | Algunas habilidades especializadas se reparten demasiado entre muchos equipos |
| Combina bien con las verificaciones automatizadas de fronteras | Los componentes y las bases de datos compartidos existentes siguen desordenados durante mucho tiempo |

La tensión central está entre el compromiso y el aprendizaje. La maniobra funciona porque las fronteras entre equipos son pegajosas, y esa misma pegajosidad hace costosos los errores. Elige fronteras de las que estés seguro, alrededor de capacidades estables del negocio, y deja las áreas inciertas dentro de un solo equipo hasta que las entiendas. Trata el mapa de propiedad como un documento vivo que cambia mediante un proceso deliberado y revisado, no mediante una reorganización sorpresa.

## Notas de implementación

- **Empieza con la propiedad, no con los organigramas.** Los equipos se pueden reorientar hacia las nuevas fronteras antes de que cambien las líneas de informe. Una propiedad clara del código y de los servicios es la parte que cambia la estructura de comunicación.
- **Presupuesta la carga cognitiva de los equipos.** *Team Topologies* recomienda dimensionar las responsabilidades de un equipo según lo que puede entender y operar. Si una frontera es demasiado grande para un equipo, divide el dominio o mueve el trabajo indiferenciado a un [Equipo de plataforma](../equipo-de-plataforma/).
- **Gestiona por separado las áreas difíciles de especialistas.** Un dominio que necesita experiencia profunda (optimización de precios, codificación de vídeo) puede encajar mejor en un [Equipo de subsistema complicado](../equipo-de-subsistema-complicado/) que forzado dentro de un equipo alineado al flujo.
- **Planifica la transición.** Mover el código a dueños nuevos lleva meses. Usa un panel de migración explícito que liste cada componente, su dueño actual y su dueño objetivo.
- **Ayuda a los equipos con las habilidades nuevas.** Un equipo que de repente es dueño de su base de datos y de su guardia necesita acompañamiento. Un [Equipo habilitador](../equipo-habilitador/) puede cubrir esa brecha durante un tiempo.
- **Mide el efecto.** Sigue cuántos cambios tocan a más de un equipo, el tiempo de entrega de los cambios y la frecuencia de despliegue, antes y después. Si los cambios entre equipos no bajan, las fronteras están mal.
- **Espera que la red informal se quede atrás.** La gente sigue pidiéndoles ayuda a sus antiguos compañeros. Eso está bien durante un tiempo, pero vigila que los caminos antiguos no se conviertan en dependencias escondidas.

## Usos conocidos

- El Technology Radar de Thoughtworks recomendó la maniobra inversa de Conway como una técnica para probar en enero de 2015.
- El artículo «Microservices» de James Lewis y Martin Fowler de 2014 describe organizar los equipos alrededor de las capacidades del negocio para que los servicios resultantes sigan esas capacidades.
- La práctica de Amazon de equipos pequeños dueños de servicios, a menudo resumida como «you build it, you run it» (tú lo construyes, tú lo operas), es un ejemplo muy citado de diseñar los equipos para producir las fronteras de los servicios.
- *Team Topologies* (2019) construye sus tipos de equipo y sus modos de interacción alrededor de aplicar la maniobra de forma deliberada.

## Patrones relacionados

- [Ley de Conway](../ley-de-conway/): la observación que aprovecha esta maniobra.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): el tipo de equipo que la maniobra crea con más frecuencia.
- [Servicio por equipo](../servicio-por-equipo/): la regla de propiedad que resulta cuando la maniobra apunta a los microservicios.
- [Contexto delimitado](../contexto-delimitado/): un buen candidato para una frontera entre equipos.
- [Descomposición por subdominio](../descomposición-por-subdominio/): un método para elegir las fronteras objetivo.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): una arquitectura objetivo frecuente.
- [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/): verificaciones automatizadas que mantienen el código alineado con las fronteras entre equipos.
- [Monolito distribuido](../monolito-distribuido/): lo que obtienes cuando divides el código pero no los equipos.

## Referencias y lecturas adicionales

- Thoughtworks, «Inverse Conway Maneuver», Technology Radar, enero de 2015. <https://www.thoughtworks.com/radar/techniques/inverse-conway-maneuver>
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Melvin E. Conway, «How Do Committees Invent?», *Datamation*, abril de 1968. <https://www.melconway.com/Home/Committees_Paper.html>
- Martin Fowler, «Conway's Law», martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, «Team Topologies», martinfowler.com, 2023. <https://martinfowler.com/bliki/TeamTopologies.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021.
- Neal Ford, Rebecca Parsons y Patrick Kua, *Building Evolutionary Architectures*, O'Reilly, 2017.
- Wikipedia, «Conway's law». <https://en.wikipedia.org/wiki/Conway%27s_law>
