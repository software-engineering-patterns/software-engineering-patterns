---
title: Propiedad colectiva del código
slug: propiedad-colectiva-del-código
category: organizational
kind: pattern
summary: Cualquier desarrollador del equipo puede cambiar cualquier parte del código, y todo el equipo responde por todo él.
aliases:
  - Código compartido
  - Propiedad colectiva
  - Propiedad del equipo
  - Collective Code Ownership
  - Shared Code
  - Collective Ownership
tags:
  - extreme-programming
  - teamwork
  - knowledge-sharing
  - code-quality
related:
  - programación-en-pareja
  - programación-en-grupo
  - revisión-de-código
  - integración-continua
  - desarrollo-basado-en-el-tronco
  - desarrollador-héroe
  - inner-source
  - equipo-alineado-al-flujo
---
# Propiedad colectiva del código

## Resumen

La propiedad colectiva del código significa que ningún archivo, módulo o servicio le pertenece a una sola persona. Cualquiera del equipo que vea un problema o necesite un cambio puede hacerlo, en cualquier parte del código, y el equipo en su conjunto es responsable de la calidad de cada parte. Cambia la comodidad del territorio personal por flujo, resiliencia y entendimiento compartido.

## También conocido como

Código compartido (Shared Code, el nombre que usa Kent Beck en la segunda edición de *Extreme Programming Explained*), propiedad colectiva (Collective Ownership), propiedad del equipo (Team Ownership).

## Intención

Eliminar la cola que se forma frente a los dueños individuales, difundir el conocimiento del sistema en el equipo para que ninguna persona sea un punto único de fallo, y hacer que mejorar el código sea trabajo de todos en lugar de un favor que le pides a su dueño.

## Problema

Imagina un equipo de seis personas que construye un sistema de gestión de pedidos. En dos años, el código se repartió en feudos. Priya escribió el motor de precios y revisa cada cambio a él. Marco es dueño del módulo de reserva de inventario. El código de cálculo de impuestos lo escribió alguien que se fue la primavera pasada, y nadie lo toca a menos que tenga que hacerlo.

Una funcionalidad nueva, «reservar existencias y mostrar el precio final con impuestos en el checkout», cruza las tres áreas. La desarrolladora asignada no puede simplemente hacer el cambio. Le escribe un ticket a Priya, que está ocupada con su propio trabajo del sprint, y un mensaje a Marco, que está de vacaciones una semana. El cambio de impuestos lo hace ella misma, nerviosa, porque nadie más lo entiende tampoco. La funcionalidad lleva tres semanas en lugar de cuatro días, y la mayor parte de ese tiempo es espera.

En los márgenes pasan cosas peores. Los desarrolladores que notan un nombre de función engañoso en el código de precios lo dejan así, porque renombrar cosas en el módulo de Priya se siente grosero. Los rodeos se amontonan en las fronteras de los módulos porque socialmente es más barato añadir un adaptador en tu propio código que corregir el problema real en el código de otra persona. Cuando Marco por fin cambia de trabajo, el equipo descubre que nadie más puede cambiar con seguridad la reserva de inventario. Su [factor bus](https://en.wikipedia.org/wiki/Bus_factor) para ese módulo era uno.

## Contexto y fuerzas

- **Los cambios cruzan fronteras.** Las funcionalidades reales rara vez respetan las líneas entre módulos trazadas según quién escribió qué primero.
- **La espera es el coste más grande.** Un cambio que necesita la atención de tres dueños queda detenido por el más ocupado de ellos.
- **El conocimiento se concentra de forma natural.** Quien escribe el código primero lo conoce mejor, y sin un esfuerzo deliberado esa ventaja se acumula.
- **La experiencia es real.** Algo de código es genuinamente sutil (concurrencia, dinero, criptografía), y alguien nuevo puede romperlo de formas que la persona experta detectaría de inmediato.
- **La responsabilidad se puede diluir.** Cuando todos son dueños de algo, es fácil que nadie lo cuide. Esta es la [tragedia de los comunes](https://en.wikipedia.org/wiki/Tragedy_of_the_commons) aplicada al código.
- **La consistencia importa.** Muchas manos en un solo código pueden producir muchos estilos a menos que el equipo comparta convenciones y herramientas.
- **Las redes de seguridad hacen asumible la libertad.** Solo puedes dejar que cualquiera cambie cualquier cosa si puedes saber rápido cuándo un cambio rompió algo.

## Solución

Haz que la unidad de propiedad sea el equipo, no el individuo. Cada desarrollador tiene permitido, y se espera que lo haga, cambiar cualquier código del que sea dueño el equipo cuando el trabajo lo requiera, y mejorar el código por el que pasa. Nadie necesita permiso de un «dueño» para editar un archivo.

La propiedad colectiva no funciona por sí sola. En Extreme Programming (XP) es una práctica dentro de un conjunto que se apoya mutuamente, y se apoya en las demás:

- **Una suite de pruebas automatizadas completa** te dice en minutos si tu cambio en código desconocido rompió algo.
- **La [Integración continua](../integración-continua/)** mantiene los cambios de todos fusionados en una sola línea principal muchas veces al día, para que las ediciones en código compartido choquen pronto y en pequeño.
- **La [Programación en pareja](../programación-en-pareja/)** o **la [Programación en grupo](../programación-en-grupo/)** mueven el conocimiento de forma continua: quien toca un área hace pareja con alguien que la conoce.
- **Un estándar de código** mantiene el código con el aspecto de que lo escribió un solo equipo, así que moverse entre áreas cuesta menos.
- **La rotación** del trabajo entre áreas evita la reespecialización silenciosa.

Los participantes son:

- **El equipo**: es dueño de todo el código, fija las convenciones y responde por su calidad.
- **Cada desarrollador**: libre de cambiar cualquier cosa, obligado a dejarla funcionando y consistente.
- **Redes de seguridad**: pruebas, CI, linters y revisión que detectan los errores rápido.
- **Áreas de experiencia más profunda**: algunas personas todavía pueden conocer mejor cierto código. Actúan como guías y parejas, no como guardianes de la puerta.

El artículo corto de Martin Fowler sobre la propiedad del código pone esto en un espectro. La propiedad *fuerte* significa que cada módulo tiene un dueño y solo él lo cambia. La propiedad *débil* significa que los módulos tienen dueños, pero otros pueden cambiarlos, idealmente después de hablar con el dueño. La propiedad *colectiva* quita por completo a los dueños individuales. Muchos equipos terminan en la práctica en la propiedad débil, y es un punto de parada razonable cuando las prácticas de apoyo de la propiedad colectiva todavía no están en su lugar.

## Estructura

```mermaid
flowchart LR
    subgraph Team["Team owns the whole codebase"]
        D1[Developer A]
        D2[Developer B]
        D3[Developer C]
    end
    D1 --> M1[Pricing]
    D1 --> M2[Inventory]
    D2 --> M2
    D2 --> M3[Tax]
    D3 --> M1
    D3 --> M3
    M1 & M2 & M3 --> CI[Shared tests and CI on one mainline]
    CI -->|fast feedback| Team
```

Cada desarrollador edita los módulos que necesite la tarea actual. Cada cambio fluye a una sola línea principal donde la suite de pruebas compartida y la CI lo verifican. La retroalimentación vuelve al equipo en lugar de a un dueño de módulo, y la programación en pareja difunde la familiaridad para que las flechas desde cada desarrollador se sigan multiplicando con el tiempo.

## Ejemplo

La propiedad colectiva es sobre todo un acuerdo social, pero puedes medir si está ocurriendo. Este script de TypeScript lee la historia de commits, encuentra las áreas donde un autor domina los cambios recientes y genera un archivo `CODEOWNERS` de GitHub que asigna la revisión a todo el equipo en lugar de a individuos. El informe de concentración le dice al equipo dónde rotar las parejas después.

```typescript
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

interface AreaStats {
  area: string;
  commitsByAuthor: Map<string, number>;
  total: number;
}

interface ConcentrationFinding {
  area: string;
  topAuthor: string;
  share: number;
  authorsWithCommits: number;
}

const AREAS = ["src/pricing", "src/inventory", "src/tax", "src/checkout"] as const;
const TEAM_HANDLE = "@acme/orders-team";

function commitAuthors(area: string, since: string): string[] {
  const out = execFileSync(
    "git",
    ["log", `--since=${since}`, "--no-merges", "--format=%ae", "--", area],
    { encoding: "utf8" },
  );
  return out.split("\n").filter((line) => line.length > 0);
}

function collectStats(since: string): AreaStats[] {
  return AREAS.map((area) => {
    const commitsByAuthor = new Map<string, number>();
    const authors = commitAuthors(area, since);
    for (const author of authors) {
      commitsByAuthor.set(author, (commitsByAuthor.get(author) ?? 0) + 1);
    }
    return { area, commitsByAuthor, total: authors.length };
  });
}

function findConcentration(stats: AreaStats[], threshold: number): ConcentrationFinding[] {
  const findings: ConcentrationFinding[] = [];
  for (const { area, commitsByAuthor, total } of stats) {
    if (total < 5) continue; // too little activity to judge
    const [topAuthor, topCount] = [...commitsByAuthor.entries()].sort((a, b) => b[1] - a[1])[0]!;
    const share = topCount / total;
    if (share >= threshold) {
      findings.push({ area, topAuthor, share, authorsWithCommits: commitsByAuthor.size });
    }
  }
  return findings;
}

function renderCodeOwners(): string {
  const lines = [
    "# Generated: the team owns everything. Review comes from any teammate.",
    `*  ${TEAM_HANDLE}`,
  ];
  return lines.join("\n") + "\n";
}

// Usage: run weekly in CI and post the findings to the team channel.
const stats = collectStats("6 months ago");
const findings = findConcentration(stats, 0.75);

writeFileSync(".github/CODEOWNERS", renderCodeOwners());

if (findings.length === 0) {
  console.log("No knowledge silos detected in the last six months.");
} else {
  for (const f of findings) {
    const pct = Math.round(f.share * 100);
    console.log(
      `${f.area}: ${pct}% of commits by ${f.topAuthor} (${f.authorsWithCommits} authors). ` +
        "Pair someone else on the next change here.",
    );
  }
}
```

Importan dos detalles. El archivo `CODEOWNERS` nombra un identificador de equipo, así que un pull request en `src/tax` lo puede aprobar cualquier compañero en lugar de esperar a una persona. Y el script presenta la concentración como un llamado a la acción («pon a alguien más en pareja en el siguiente cambio aquí»), no como un puntaje. Los recuentos de commits son una aproximación burda, y convertirlos en una métrica de desempeño los distorsionaría rápido.

## Cuándo usarlo

- Un solo equipo de más o menos dos a diez desarrolladores trabaja en un código o en un conjunto pequeño de servicios del que es dueño por completo.
- Las funcionalidades atraviesan a menudo varios módulos y el trabajo se atasca esperando a personas específicas.
- Tienes, o estás dispuesto a construir, una suite de pruebas automatizadas rápida e integración continua.
- El equipo ya programa en pareja, en grupo o revisa el trabajo de los demás, así que el conocimiento tiene un camino para difundirse.
- Te preocupa el factor bus de los módulos críticos o que un desarrollador se convierta en el cuello de botella de un área.

## Cuándo no usarlo

- El código lo comparten muchos equipos. La propiedad colectiva en toda una organización se convierte en la propiedad de nadie; usa la propiedad a nivel de equipo con fronteras claras, e [Inner source](../inner-source/) para las contribuciones a través de ellas.
- No hay pruebas automatizadas ni CI. Dejar que todos editen todo sin una red de seguridad sobre todo difunde los fallos.
- Algo del código tiene restricciones regulatorias o de seguridad que requieren revisores nombrados y responsables (por ejemplo, código de aviónica certificado o la gestión de tarjetas de pago). Conserva la propiedad colectiva en otros sitios y designa revisores ahí.
- El equipo es temporal o tiene una rotación muy alta, así que el entendimiento compartido nunca se acumula.
- Un componente necesita un conocimiento especializado raro que no se puede difundir razonablemente, como una primitiva criptográfica ajustada a mano. Trátalo como un componente aparte con un dueño explícito.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin esperar a dueños individuales; los cambios transversales fluyen | La responsabilidad se puede diluir si nadie se siente responsable de un área |
| El conocimiento se difunde, lo que sube el factor bus | Necesita pruebas, CI y un estándar de código fuertes para ser segura |
| Los problemas se corrigen donde están, no se rodean | Las personas expertas pueden sentir que se ignora su criterio |
| El código converge en un solo estilo y vocabulario de diseño compartidos | El conocimiento especializado profundo se puede adelgazar si todos son generalistas |
| Es más fácil mover a las personas entre tareas y absorber las ausencias | No escala más allá de un equipo sin estructura adicional |

La tensión central está entre el flujo y la custodia. La propiedad individual le da a cada módulo un guardián al que le importa mucho, a costa de colas y silos. La propiedad colectiva elimina las colas y los silos, con el riesgo de que a nadie le importe mucho nada. Las prácticas a su alrededor (programación en pareja, pruebas, estándares compartidos, retrospectivas sobre la salud del código) son las que reemplazan al guardián individual con un equipo al que sí le importa. Sin ellas, prefiere la propiedad débil.

## Notas de implementación

- **Haz explícita la propiedad a nivel de equipo.** Anota qué repositorios y servicios son del equipo. La propiedad colectiva dentro de una frontera clara funciona; la propiedad sin frontera no. Esto encaja bien con un [Equipo alineado al flujo](../equipo-alineado-al-flujo/) dueño de su flujo de punta a punta.
- **Haz pareja entre áreas de forma deliberada.** Cuando alguien toma trabajo en un área que no conoce, ponlo en pareja con alguien que sí la conozca. Rota las parejas a menudo.
- **Conserva la revisión, cambia su propósito.** La [Revisión de código](../revisión-de-código/) bajo la propiedad colectiva trata de compartir contexto y detectar errores, no de que un dueño conceda permiso.
- **Cuidado con los héroes.** Un [Desarrollador héroe](../desarrollador-héroe/) que reescribe en silencio el trabajo de todos, o que es la única persona de confianza para producción, socava la propiedad colectiva desde dentro.
- **Prefiere la integración pequeña y frecuente.** El [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/) mantiene pequeños los cambios al código compartido, lo que reduce los conflictos y las sorpresas.
- **Acordad el estándar de código y automatizadlo.** Los formateadores y los linters terminan los debates de estilo y hacen que cada archivo se sienta familiar.
- **Presupuesta tiempo para la salud del código.** Si todos son dueños del código, el equipo necesita tiempo explícito para cuidarlo, o los comunes se van a degradar.

## Usos conocidos

- Los equipos de Extreme Programming, siguiendo a Kent Beck, han practicado la propiedad colectiva desde finales de los noventa; fue una de las doce prácticas originales de XP.
- La funcionalidad `CODEOWNERS` de GitHub permite nombrar equipos en lugar de individuos como dueños, lo que muchas organizaciones usan para implementar la propiedad a nivel de equipo con revisión de cualquier compañero.
- El monorepositorio de Google usa archivos `OWNERS` que por lo general listan grupos de personas por directorio, una forma de propiedad débil descrita en *Software Engineering at Google*.

## Patrones relacionados

- [Programación en pareja](../programación-en-pareja/): la forma principal en que se difunde el conocimiento bajo la propiedad colectiva.
- [Programación en grupo](../programación-en-grupo/): lleva más lejos el compartir haciendo que todo el equipo trabaje junto en un cambio.
- [Revisión de código](../revisión-de-código/): una forma más ligera de difundir el contexto cuando no se programa en pareja.
- [Integración continua](../integración-continua/): la red de seguridad que hace razonable editar código desconocido.
- [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/): mantiene integrado el código compartido en pasos pequeños.
- [Desarrollador héroe](../desarrollador-héroe/): el antipatrón que contrarresta la propiedad colectiva.
- [Inner source](../inner-source/): extiende las contribuciones a través de las fronteras entre equipos conservando la propiedad a nivel de equipo.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): una forma de equipo que le da a la propiedad colectiva una frontera clara.

## Referencias y lecturas adicionales

- Kent Beck y Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004. Presenta el código compartido como una práctica corolario.
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999. La primera edición incluye la propiedad colectiva entre las doce prácticas.
- Martin Fowler, «CodeOwnership», martinfowler.com, 2006. Describe la propiedad fuerte, débil y colectiva. <https://martinfowler.com/bliki/CodeOwnership.html>
- Ward Cunningham y colaboradores, «Collective Code Ownership», WikiWikiWeb. <https://wiki.c2.com/?CollectiveCodeOwnership>
- Christian Bird, Nachiappan Nagappan, Brendan Murphy, Harald Gall y Premkumar Devanbu, «Don't Touch My Code! Examining the Effects of Ownership on Software Quality», Proceedings of ESEC/FSE, ACM, 2011. Un contrapunto empírico sobre los riesgos de muchos contribuidores menores.
- Titus Winters, Tom Manshreck y Hyrum Wright, *Software Engineering at Google*, O'Reilly, 2020.
- Matthew Skelton y Manuel Pais, *Team Topologies*, IT Revolution, 2019. Argumenta a favor de la propiedad del software por equipos, no por individuos. <https://teamtopologies.com/book>
- Documentación de GitHub, «About code owners». <https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners>
- Wikipedia, «Extreme programming practices». <https://en.wikipedia.org/wiki/Extreme_programming_practices>
