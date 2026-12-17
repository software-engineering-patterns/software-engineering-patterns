---
title: Ley de Conway
slug: ley-de-conway
category: organizational
kind: pattern
summary: Los sistemas que diseña una organización tienden a reflejar la estructura de comunicación de los equipos que los diseñan, así que las fronteras entre equipos se convierten en fronteras del software, lo planees o no.
aliases:
  - Hipótesis del reflejo
  - Fuerza homomórfica
  - Conway's Law
  - Mirroring Hypothesis
  - Homomorphic Force
tags:
  - organization
  - architecture
  - team-topology
  - socio-technical
related:
  - maniobra-inversa-de-conway
  - equipo-alineado-al-flujo
  - servicio-por-equipo
  - contexto-delimitado
  - arquitectura-de-microservicios
  - monolito-distribuido
  - gran-bola-de-lodo
  - equipo-de-funcionalidad
---
# Ley de Conway

## Resumen

La ley de Conway observa que la estructura de un sistema refleja la estructura de comunicación de la organización que lo construyó. Si tres equipos construyen un producto, tiendes a obtener tres componentes principales, unidos donde los equipos hablan entre sí. Trátala como una fuerza de diseño: puedes trabajar con ella, trabajar contra ella con un coste o llevarte una sorpresa con ella.

## También conocido como

La [hipótesis del reflejo](https://en.wikipedia.org/wiki/Mirroring_hypothesis) (Mirroring Hypothesis) en la investigación de gestión, que pone a prueba la misma idea de forma empírica. El propio artículo de Mel Conway describe un «homomorfismo» entre la organización y el sistema (Homomorphic Force). El uso deliberado de la ley para moldear la arquitectura tiene su propia entrada, [Maniobra inversa de Conway](../maniobra-inversa-de-conway/).

## Intención

Reconocer que la forma en que se agrupa a las personas y la forma en que se comunican restringen los diseños que pueden producir, y usar ese conocimiento al elegir las fronteras entre equipos, al leer una arquitectura existente o al planificar un cambio en cualquiera de las dos.

## Problema

Imagina una tienda en línea con un equipo web, un equipo móvil, un equipo de «backend» y un grupo de administración de bases de datos (DBA). Producto quiere una funcionalidad de «guardar para después» en el carrito. El equipo web construye el botón, el equipo móvil construye su propio botón, el equipo de backend añade un endpoint y el grupo de DBA añade una tabla y un procedimiento almacenado, porque en esta empresa todos los cambios de esquema pasan por ellos.

Seis meses después, el diagrama de arquitectura se parece al organigrama. Hay un cliente web, un cliente móvil con reglas de negocio un poco distintas, un backend grande y compartido por el que pasa cada funcionalidad y una sola base de datos compartida cuyos procedimientos almacenados guardan lógica que nadie más se atreve a tocar. Cada funcionalidad necesita cuatro equipos, cuatro backlogs y un tren de entregas para coordinarlos. Nadie eligió este diseño en una revisión de arquitectura. Creció a partir de quién se sentaba junto a quién y quién tenía que levantar tickets con quién.

Después la empresa decide «pasarse a microservicios». Un arquitecto dibuja doce servicios alrededor de las capacidades del negocio. Los cuatro equipos se quedan como están. Un año después los doce servicios existen, pero se despliegan juntos, comparten la base de datos, y un cambio al checkout todavía toca al equipo web, al equipo móvil, al equipo de backend y a los DBA. La organización produjo un [Monolito distribuido](../monolito-distribuido/), porque la estructura de comunicación nunca cambió.

## Contexto y fuerzas

- **La comunicación es cara a través de las fronteras.** Las personas dentro de un equipo hablan constantemente y de forma barata. Entre equipos usan tickets, reuniones y documentos, que son lentos.
- **Las interfaces siguen los caminos de comunicación.** Donde dos grupos deben ponerse de acuerdo, negocian una interfaz. Donde un solo grupo es dueño de ambos lados, la frontera se disuelve.
- **Los diseños los hacen las personas disponibles.** Un diseño que necesita una colaboración que la organización no admite se va a degradar hacia uno que sí admite.
- **Las organizaciones cambian por razones que no tienen que ver con el software.** Los presupuestos, las líneas de informe, las adquisiciones y las ubicaciones de las oficinas mueven las fronteras entre equipos, y el software deriva tras ellas.
- **La arquitectura sobrevive a las reorganizaciones.** El código moldeado por los equipos del año pasado restringe a los equipos de este año.
- **La coordinación crece más rápido que el número de personas.** El número de caminos de comunicación posibles en un grupo de _n_ personas es _n(n-1)/2_, que es la aritmética detrás de las observaciones de Fred Brooks en [The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month).

## Solución

No puedes apagar la ley de Conway, así que haz que trabaje a tu favor. De ella se siguen tres jugadas prácticas.

1. **Lee la arquitectura a través de la organización.** Cuando un sistema tiene una frontera incómoda, busca la frontera entre equipos que la causó. Cuando un componente es un «servicio Dios» que todos tocan, busca el equipo por el que tiene que pasar cada funcionalidad.
2. **Alinea las fronteras entre equipos con las fronteras que quieres.** Si quieres servicios desplegables de forma independiente alrededor de las capacidades del negocio, necesitas equipos que sean dueños de esas capacidades de punta a punta. Esta es la [Maniobra inversa de Conway](../maniobra-inversa-de-conway/), y el [Equipo alineado al flujo](../equipo-alineado-al-flujo/) es la forma de equipo que suele resultar.
3. **Mantén ambas cosas sincronizadas con el tiempo.** Mide dónde cruzan las dependencias del código las líneas entre equipos, y trata un desajuste creciente como un problema de diseño que corregir, ya sea en el código o en los equipos.

Los participantes son:

- **La organización**: los equipos, quiénes los integran y sus líneas de informe.
- **La estructura de comunicación**: quién habla de verdad con quién, con frecuencia y de forma barata. A menudo es distinta del organigrama.
- **El diseño del sistema**: los componentes, las interfaces entre ellos y las dependencias a través de esas interfaces.
- **El homomorfismo**: la correspondencia entre los caminos de comunicación y las interfaces que describió Conway.

## Estructura

```mermaid
flowchart LR
    subgraph Organization
        W[Web team]
        M[Mobile team]
        B[Backend team]
        D[DBA group]
    end
    subgraph System
        WC[Web client]
        MC[Mobile client]
        API[Shared backend API]
        DB[(Shared database)]
    end
    W -- builds --> WC
    M -- builds --> MC
    B -- builds --> API
    D -- builds --> DB
    W -. tickets .-> B
    M -. tickets .-> B
    B -. tickets .-> D
    WC --> API
    MC --> API
    API --> DB
```

Las líneas punteadas son caminos de comunicación entre equipos, sobre todo tickets y reuniones. Las líneas continuas de la derecha son dependencias en tiempo de ejecución. Tienen la misma forma. Cada equipo se convierte en una capa, y cada entrega de trabajo entre equipos se convierte en una interfaz entre capas. Si quieres que el sistema de la derecha tenga otro aspecto, primero la organización de la izquierda tiene que cambiar.

## Ejemplo

La ley de Conway trata de personas, pero la puedes observar en el código. Una práctica útil es comparar quién es dueño de cada módulo con qué módulos dependen entre sí. La investigación llama a esto congruencia sociotécnica. El script de abajo lee un mapa de propiedad (los mismos datos que guarda un archivo `CODEOWNERS`) y un grafo de importaciones, y después informa de qué dependencias cruzan las líneas entre equipos y con qué frecuencia un cambio en el código de un equipo obliga a otro equipo a actuar.

```typescript
type TeamId = string;
type ModulePath = string;

interface Dependency {
  from: ModulePath;
  to: ModulePath;
}

interface CoChange {
  modules: ModulePath[]; // modules touched together in one commit
}

interface CrossTeamEdge {
  fromTeam: TeamId;
  toTeam: TeamId;
  dependencies: number;
  coChanges: number;
}

export function ownerOf(path: ModulePath, owners: ReadonlyMap<ModulePath, TeamId>): TeamId {
  // Longest matching prefix wins, as in a CODEOWNERS file.
  let best: { prefix: string; team: TeamId } | undefined;
  for (const [prefix, team] of owners) {
    if (path.startsWith(prefix) && (!best || prefix.length > best.prefix.length)) {
      best = { prefix, team };
    }
  }
  return best?.team ?? "unowned";
}

export function crossTeamCoupling(
  dependencies: readonly Dependency[],
  history: readonly CoChange[],
  owners: ReadonlyMap<ModulePath, TeamId>,
): CrossTeamEdge[] {
  const edges = new Map<string, CrossTeamEdge>();
  const edge = (a: TeamId, b: TeamId): CrossTeamEdge => {
    const key = `${a}->${b}`;
    let found = edges.get(key);
    if (!found) {
      found = { fromTeam: a, toTeam: b, dependencies: 0, coChanges: 0 };
      edges.set(key, found);
    }
    return found;
  };

  for (const { from, to } of dependencies) {
    const a = ownerOf(from, owners);
    const b = ownerOf(to, owners);
    if (a !== b) edge(a, b).dependencies++;
  }

  for (const commit of history) {
    const teams = [...new Set(commit.modules.map((m) => ownerOf(m, owners)))].sort();
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) edge(teams[i], teams[j]).coChanges++;
    }
  }

  return [...edges.values()].sort(
    (x, y) => y.coChanges - x.coChanges || y.dependencies - x.dependencies,
  );
}

export function congruence(history: readonly CoChange[], owners: ReadonlyMap<ModulePath, TeamId>): number {
  // Share of commits that stayed inside one team. 1.0 means teams never had to coordinate.
  if (history.length === 0) return 1;
  const singleTeam = history.filter(
    (c) => new Set(c.modules.map((m) => ownerOf(m, owners))).size === 1,
  ).length;
  return singleTeam / history.length;
}
```

Aquí está aplicado a la tienda en línea del planteamiento del problema. En la práctica, las dependencias vienen de un bundler o de una herramienta de análisis estático, y la historia viene de `git log --name-only`.

```typescript
const owners = new Map<ModulePath, TeamId>([
  ["apps/web/", "web"],
  ["apps/mobile/", "mobile"],
  ["services/backend/", "backend"],
  ["db/procedures/", "dba"],
]);

const dependencies: Dependency[] = [
  { from: "apps/web/cart/SaveForLater.tsx", to: "services/backend/cart/routes.ts" },
  { from: "apps/mobile/cart/SaveForLater.tsx", to: "services/backend/cart/routes.ts" },
  { from: "services/backend/cart/repository.ts", to: "db/procedures/save_cart_item.sql" },
];

const history: CoChange[] = [
  { modules: ["apps/web/cart/SaveForLater.tsx", "services/backend/cart/routes.ts"] },
  { modules: ["services/backend/cart/repository.ts", "db/procedures/save_cart_item.sql"] },
  { modules: ["apps/mobile/cart/SaveForLater.tsx", "services/backend/cart/routes.ts"] },
  { modules: ["apps/web/catalog/ProductPage.tsx"] },
];

for (const e of crossTeamCoupling(dependencies, history, owners)) {
  console.log(`${e.fromTeam} <-> ${e.toTeam}: ${e.coChanges} joint changes, ${e.dependencies} dependencies`);
}
console.log(`congruence: ${(congruence(history, owners) * 100).toFixed(0)}%`); // 25%
```

Solo una cuarta parte de los cambios se quedó dentro de un solo equipo. Ese número es el coste de la ley de Conway hecho visible: tres de cada cuatro cambios necesitaron una conversación entre equipos. Ejecuta el mismo script después de reorganizar en un equipo de «carrito» dueño del componente web, el componente móvil, el endpoint y la tabla juntos, y la misma historia da casi el 100 %. El código no cambió; cambiaron las fronteras.

## Cuándo usarlo

La ley de Conway siempre está en efecto. Úsala de forma deliberada en estas situaciones:

- Estás planificando una reorganización y quieres predecir qué le va a hacer a la arquitectura.
- Estás diseñando un sistema nuevo y eligiendo cuántos equipos lo van a construir y cómo dividir el trabajo.
- Estás diagnosticando por qué una funcionalidad «sencilla» necesita cuatro equipos y un tren de entregas.
- Estás migrando a microservicios o a un [Monolito modular](../monolito-modular/) y necesitas que las fronteras de los módulos se sostengan.
- Estás fusionando organizaciones después de una adquisición y debes decidir qué sistemas sobreviven y cómo se van a integrar.
- Estás revisando una arquitectura y quieres saber qué fronteras son reales y cuáles existen solo en el diagrama.

## Cuándo no usarlo

- Como razón para reorganizar cada vez que la arquitectura se siente incómoda. Las reorganizaciones son caras y disruptivas; a veces basta con un cambio de código o una interfaz más clara.
- Como excusa determinista («la organización nos obligó») para evitar el trabajo de diseño. La ley describe una atracción fuerte, no una regla de hierro.
- Para organizaciones muy pequeñas, como un solo equipo de cinco personas, donde todos se comunican con todos y la ley te dice poco.
- Como herramienta de predicción precisa. Predice la forma de un diseño, no su calidad, y muchas otras fuerzas (el código heredado, los proveedores, la regulación) también moldean los sistemas.
- Para justificar dividir un dominio cohesivo entre equipos solo para que coincida con un organigrama existente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Explica muchos problemas de arquitectura que el análisis técnico por sí solo no ve | Es fácil usarla mal como un eslogan que justifica cualquier reorganización |
| Da una palanca (el diseño de los equipos) para cambiar la arquitectura a escala | Cambiar los equipos es más lento y más político que cambiar el código |
| Fomenta alinear la propiedad con las fronteras, lo que reduce la coordinación | Una alineación perfecta puede endurecer fronteras que después deberían moverse |
| Hace medibles los costes de coordinación mediante los datos de propiedad y de cambios conjuntos | Los organigramas formales a menudo difieren de la comunicación real, así que un análisis ingenuo engaña |
| Conecta las decisiones de arquitectura con las decisiones de personal y de financiación | Las organizaciones cambian por razones no técnicas, así que la alineación se deteriora |

La tensión central está entre la organización que tienes y la arquitectura que quieres. Como cada una moldea a la otra, ninguna se puede diseñar por separado. Trata las fronteras entre equipos como una decisión de arquitectura, y trata las fronteras de la arquitectura como una afirmación sobre cómo se van a comunicar los equipos. Cuando discrepan, decide a propósito cuál debería moverse.

## Notas de implementación

- **Mapea la estructura de comunicación real.** El organigrama es un punto de partida. Pregunta a dónde va la gente de verdad para tomar decisiones, qué canales de Slack son los más activos y qué equipos se bloquean entre sí. Los caminos informales moldean los diseños tanto como los formales.
- **Mira los datos de cambios conjuntos.** La historia del control de versiones te dice qué código cambia junto. Si los módulos de distintos equipos siempre cambian juntos, o la frontera o la propiedad está mal.
- **Cuidado con los equipos compartidos en medio.** Un solo equipo por el que tiene que pasar cada funcionalidad (un equipo de backend compartido, un grupo de DBA, un equipo de integración) se convierte en una capa y en un cuello de botella.
- **La distancia también importa.** Conway notó que la estructura de comunicación de la organización incluye la distancia física y de zona horaria. Los equipos remotos y distribuidos se comunican de formas distintas, y las interfaces entre ellos tienden a ser más formales.
- **No corrijas de más.** Algo de comunicación entre equipos es sana. El objetivo es que las conversaciones frecuentes y de mucho ancho de banda ocurran dentro de un equipo, y que las conversaciones entre equipos traten de interfaces estables.
- **Revisa después de las reorganizaciones.** Una reorganización cambia en silencio las fuerzas sobre tu arquitectura. Revisa qué servicios tienen ahora una propiedad dividida, o ningún dueño.

## Usos conocidos

- Melvin Conway publicó la idea en 1968 en *Datamation*, después de que *Harvard Business Review* rechazara el artículo. Fred Brooks la llamó «Conway's Law» en *The Mythical Man-Month* (1975).
- *The New Hacker's Dictionary* de Eric S. Raymond da una ilustración muy conocida: si cuatro grupos trabajan en un compilador, obtienes un compilador de cuatro pasadas.
- Microsoft Research encontró que las métricas organizacionales predecían la propensión a fallos de los componentes de Windows Vista mejor que muchas métricas de código (Nagappan, Murphy y Basili, 2008).
- Investigadores de Harvard Business School compararon productos comerciales y de código abierto y encontraron que las organizaciones con acoplamiento débil tendían a producir software más modular, lo que respalda la hipótesis del reflejo (MacCormack, Rusnak y Baldwin).
- James Lewis y Martin Fowler citan la ley de Conway como una razón central por la que los microservicios se organizan alrededor de las capacidades del negocio, con equipos multifuncionales dueños de cada servicio.
- Los equipos de dos pizzas de Amazon y su modelo de propiedad de servicios a menudo se describen como una aplicación de la ley a escala de toda la empresa.

## Patrones relacionados

- [Maniobra inversa de Conway](../maniobra-inversa-de-conway/): el uso deliberado de esta ley, cambiando primero los equipos para obtener la arquitectura que quieres.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): la forma de equipo que produce sistemas alineados con el flujo del negocio.
- [Servicio por equipo](../servicio-por-equipo/): aplica la ley directamente haciendo que la propiedad de los servicios y las fronteras entre equipos sean lo mismo.
- [Contexto delimitado](../contexto-delimitado/): una frontera de dominio que funciona mejor cuando un solo equipo es su dueño.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): una arquitectura que depende de hacer coincidir la estructura de los equipos para tener éxito.
- [Monolito distribuido](../monolito-distribuido/): un resultado común de dividir los servicios sin dividir los equipos.
- [Gran bola de lodo](../gran-bola-de-lodo/): lo que obtienes cuando nadie es dueño de las fronteras y todos cambian todo.
- [Equipo de funcionalidad](../equipo-de-funcionalidad/): una forma de equipo que atraviesa los componentes, con efectos distintos sobre la arquitectura.

## Referencias y lecturas adicionales

- Melvin E. Conway, «How Do Committees Invent?», *Datamation*, abril de 1968. <https://www.melconway.com/Home/Committees_Paper.html>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975 (edición de aniversario 1995).
- Martin Fowler, «Conway's Law», martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Alan MacCormack, John Rusnak y Carliss Baldwin, «Exploring the Duality between Product and Organizational Architectures: A Test of the 'Mirroring' Hypothesis», *Research Policy*, 2012.
- Nachiappan Nagappan, Brendan Murphy y Victor Basili, «The Influence of Organizational Structure on Software Quality: An Empirical Case Study», International Conference on Software Engineering (ICSE), 2008.
- James D. Herbsleb y Rebecca E. Grinter, «Splitting the Organization and Integrating the Code: Conway's Law Revisited», International Conference on Software Engineering (ICSE), 1999.
- Marcelo Cataldo, James D. Herbsleb y Kathleen M. Carley, «Socio-Technical Congruence: A Framework for Assessing the Impact of Technical and Work Dependencies on Software Development Productivity», Empirical Software Engineering and Measurement (ESEM), 2008.
- Wikipedia, «Conway's law». <https://en.wikipedia.org/wiki/Conway%27s_law>
