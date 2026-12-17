---
title: Monorepositorio
slug: monorepositorio
category: devops
kind: pattern
summary: Mantén muchos proyectos, bibliotecas y servicios en un solo repositorio bajo control de versiones con herramientas compartidas, para que los cambios que los atraviesan lleguen de forma atómica.
aliases:
  - Repositorio monolítico
  - Repositorio único
  - Monorepo
  - Monolithic repository
  - Single repository
tags:
  - version-control
  - build-systems
  - code-organization
  - developer-productivity
related:
  - desarrollo-basado-en-el-tronco
  - integración-continua
  - versionado-semántico
  - principio-de-dependencias-acíclicas
  - compila-una-vez-despliega-muchas
  - pipeline-de-despliegue
  - ley-de-conway
  - arquitectura-de-microservicios
---
# Monorepositorio

## Resumen

Un monorepositorio guarda muchos proyectos distintos (aplicaciones, servicios y bibliotecas compartidas) en un solo repositorio de [control de versiones](https://en.wikipedia.org/wiki/Version_control), con una sola historia, un solo conjunto de herramientas y dependencias entre proyectos expresadas como referencias al código fuente en lugar de versiones publicadas. Un cambio que toca una biblioteca y a todos sus llamadores se puede revisar, probar y hacer commit como una sola unidad atómica. Para seguir siendo rápido a escala, un monorepositorio necesita un sistema de build que entienda el grafo de proyectos y que solo construya y pruebe lo que un cambio afecta.

## También conocido como

Repositorio monolítico (Monolithic repository), repositorio único (Single repository) o «un solo repo». La organización contraria, un repositorio por proyecto, por lo general se llama polyrepo o multirrepositorio.

## Intención

Hacer baratos y seguros los cambios entre proyectos poniendo todo el código relacionado en un lugar donde sea visible, se versione junto y se verifique junto, manteniendo los builds y la propiedad acotados a los proyectos que de verdad toca cada cambio.

## Problema

Una empresa minorista opera una API de checkout, una tienda en línea, un trabajo nocturno de informes y una docena de bibliotecas compartidas, cada una en su propio repositorio. La biblioteca `money`, que formatea y redondea los importes de dinero, tiene un bug: redondea los importes de impuestos de medio céntimo de forma inconsistente con la biblioteca de pagos.

Corregirlo lleva una semana. Cambias `money` y publicas la 3.2.0. Después abres pull requests en cinco repositorios que la consumen para subir la dependencia. Dos de ellos siguen en la 2.x por un cambio incompatible no relacionado del año pasado, así que primero necesitan una migración. El CI del trabajo de informes nunca se configuró para ejecutar pruebas de integración contra versiones nuevas de las bibliotecas, así que nadie nota que se rompe hasta que el informe financiero mensual sale mal. Mientras tanto, la tienda en línea fijó la 3.1.4 mediante una dependencia transitiva, así que producción ahora ejecuta dos reglas de redondeo distintas al mismo tiempo.

Cada frontera entre repositorios convirtió un cambio simple en un problema de coordinación: versiones que publicar, rangos que subir, pipelines de CI que disparar y equipos que perseguir. Las refactorizaciones grandes, como renombrar una función muy usada, se hacen prácticamente imposibles, así que el código acumula rodeos.

## Contexto y fuerzas

- **Cambios atómicos frente a historias independientes.** Quieres cambiar una biblioteca y sus llamadores juntos, pero cada equipo también quiere su propio ritmo.
- **Visibilidad frente a aislamiento.** Ver todo el código fomenta la reutilización y facilita el análisis de impacto; también facilita depender de cosas de las que no deberías.
- **El coste del build crece con el tamaño.** Construir y probar todo de forma ingenua en cada commit se vuelve insostenible con unos cuantos cientos de proyectos.
- **La propiedad debe seguir clara.** Un solo repositorio todavía debe decir qué equipo revisa qué directorio.
- **Supuestos de las herramientas.** Muchos hosts de control de versiones, IDEs y sistemas de CI suponen un proyecto por repositorio y se vuelven lentos con repositorios muy grandes.
- **Dependencias en diamante.** Con repositorios separados, dos bibliotecas pueden requerir versiones incompatibles de una tercera; con un solo repositorio, hay una sola versión de todo.

## Solución

Pon los proyectos en un solo repositorio y reemplaza las dependencias de versiones publicadas con dependencias de código fuente sobre la cabeza actual. Después añade la infraestructura que hace que esto sea viable:

- **Política de una sola versión.** Cada biblioteca interna existe en exactamente una versión: la del commit que estás viendo. Las dependencias de terceros también se fijan una sola vez para todo el repositorio donde sea posible.
- **Un grafo de proyectos explícito.** Cada proyecto declara los proyectos de los que depende. La herramienta de build lee este grafo, que debe ser un [grafo acíclico dirigido](https://en.wikipedia.org/wiki/Directed_acyclic_graph).
- **Builds solo de lo afectado.** Para cada cambio, calcula los proyectos cuyos archivos cambiaron más todo lo que depende de ellos, de forma transitiva, y construye y prueba solo esos. Guarda en caché las salidas del build por hash de contenido para que los proyectos sin cambios nunca se reconstruyan.
- **Aplicación de fronteras.** Reglas como «las aplicaciones no pueden importar otras aplicaciones» o «las bibliotecas de dominio no pueden importar bibliotecas de acceso a datos» se comprueban en CI, para que la visibilidad no se convierta en un desorden.
- **Propiedad por directorio.** Un archivo de code owners asocia rutas con equipos, y las revisiones se dirigen en consecuencia.
- **Flujo de trabajo basado en el tronco.** Ramas de vida corta que se fusionan a una sola línea principal, porque una rama de larga vida en un monorepositorio diverge de todo a la vez.

Los participantes son el **repositorio** (una sola historia), los **proyectos** (aplicaciones y bibliotecas en sus propios directorios), el **grafo de proyectos**, el **sistema de build** (que calcula los proyectos afectados y guarda las salidas en caché), las **reglas de propiedad** y el **CI**, que ejecuta el conjunto afectado en cada cambio.

Un monorepositorio es una decisión sobre dónde vive el código fuente. No es una decisión sobre cómo se despliega el software. Puedes mantener cien microservicios desplegados de forma independiente en un monorepositorio, y puedes construir un solo monolito desplegable a partir de muchos repositorios.

## Estructura

```mermaid
flowchart TB
    subgraph repo[One repository, one history]
        subgraph apps[apps/]
            A1[checkout-api]
            A2[storefront]
            A3[reporting-job]
        end
        subgraph libs[libs/]
            L1[orders-domain]
            L2[payments-client]
            L3[money]
        end
    end
    A1 --> L1
    A1 --> L2
    A2 --> L1
    A3 --> L3
    L1 --> L3
    L2 --> L3
    CH[Changed files] --> BS[Build system:<br/>map files to projects,<br/>walk reverse edges]
    BS --> AF[Affected set: build, test, cache]
```

Las aplicaciones dependen de las bibliotecas mediante el grafo de proyectos, no mediante un registro de paquetes. Cuando un commit cambia archivos bajo `libs/payments-client`, el sistema de build asocia esos archivos con su proyecto dueño, recorre el grafo hacia atrás para encontrar a cada dependiente (aquí, `checkout-api`) y ejecuta solo esos builds y pruebas, reutilizando los resultados en caché para todo lo demás. Un cambio a `money` afecta a todos los proyectos, que es exactamente la señal que quieres antes de fusionarlo.

## Ejemplo

El CI necesita responder tres preguntas en cada pull request: ¿qué proyectos afecta este cambio?, ¿en qué orden deberían construirse?, y ¿el cambio rompe alguna regla de fronteras? Las herramientas nombradas en Usos conocidos hacen esto por ti; el siguiente TypeScript muestra la lógica central para que el comportamiento quede claro.

```typescript
interface WorkspaceProject {
  readonly name: string;
  readonly root: string; // directory relative to the repository root
  readonly dependsOn: readonly string[];
  readonly tags: readonly string[]; // for example "type:app", "scope:payments"
}

interface BoundaryRule {
  readonly sourceTag: string;
  readonly allowedTargetTags: readonly string[];
}

interface AffectedResult {
  readonly projects: readonly string[];
  readonly runEverything: boolean;
}

export class ProjectGraph {
  private readonly byName = new Map<string, WorkspaceProject>();
  private readonly dependents = new Map<string, Set<string>>();

  constructor(projects: readonly WorkspaceProject[]) {
    for (const project of projects) this.byName.set(project.name, project);
    for (const project of projects) {
      for (const dep of project.dependsOn) {
        if (!this.byName.has(dep)) throw new Error(`${project.name} depends on unknown project ${dep}`);
        const set = this.dependents.get(dep) ?? new Set<string>();
        set.add(project.name);
        this.dependents.set(dep, set);
      }
    }
  }

  ownerOf(filePath: string): WorkspaceProject | undefined {
    let best: WorkspaceProject | undefined;
    for (const project of this.byName.values()) {
      const inside = filePath.startsWith(`${project.root}/`);
      if (inside && (!best || project.root.length > best.root.length)) best = project;
    }
    return best;
  }

  affectedBy(changedFiles: readonly string[]): AffectedResult {
    const queue: string[] = [];
    for (const file of changedFiles) {
      const owner = this.ownerOf(file);
      // A file outside every project (root config, lockfile) can affect anything.
      if (!owner) return { projects: this.topologicalOrder(), runEverything: true };
      queue.push(owner.name);
    }

    const affected = new Set<string>();
    while (queue.length > 0) {
      const name = queue.pop();
      if (name === undefined || affected.has(name)) continue;
      affected.add(name);
      for (const dependent of this.dependents.get(name) ?? []) queue.push(dependent);
    }
    return { projects: this.topologicalOrder().filter((n) => affected.has(n)), runEverything: false };
  }

  topologicalOrder(): string[] {
    const order: string[] = [];
    const state = new Map<string, "visiting" | "done">();
    const visit = (name: string, path: readonly string[]): void => {
      const current = state.get(name);
      if (current === "done") return;
      if (current === "visiting") throw new Error(`Dependency cycle: ${[...path, name].join(" -> ")}`);
      state.set(name, "visiting");
      for (const dep of this.byName.get(name)?.dependsOn ?? []) visit(dep, [...path, name]);
      state.set(name, "done");
      order.push(name); // dependencies first
    };
    for (const name of this.byName.keys()) visit(name, []);
    return order;
  }

  boundaryViolations(rules: readonly BoundaryRule[]): string[] {
    const violations: string[] = [];
    for (const project of this.byName.values()) {
      for (const rule of rules.filter((r) => project.tags.includes(r.sourceTag))) {
        for (const depName of project.dependsOn) {
          const dep = this.byName.get(depName);
          const allowed = dep?.tags.some((tag) => rule.allowedTargetTags.includes(tag)) ?? false;
          if (!allowed) violations.push(`${project.name} (${rule.sourceTag}) may not depend on ${depName}`);
        }
      }
    }
    return violations;
  }
}
```

Y aquí está en un script de CI para el repositorio de la empresa minorista:

```typescript
const graph = new ProjectGraph([
  { name: "money", root: "libs/money", dependsOn: [], tags: ["type:util"] },
  { name: "orders-domain", root: "libs/orders-domain", dependsOn: ["money"], tags: ["type:domain"] },
  { name: "payments-client", root: "libs/payments-client", dependsOn: ["money"], tags: ["type:data-access"] },
  { name: "checkout-api", root: "apps/checkout-api", dependsOn: ["orders-domain", "payments-client"], tags: ["type:app"] },
  { name: "storefront", root: "apps/storefront", dependsOn: ["orders-domain"], tags: ["type:app"] },
  { name: "reporting-job", root: "apps/reporting-job", dependsOn: ["money"], tags: ["type:app"] },
]);

const violations = graph.boundaryViolations([
  { sourceTag: "type:app", allowedTargetTags: ["type:domain", "type:data-access", "type:util"] },
  { sourceTag: "type:domain", allowedTargetTags: ["type:domain", "type:util"] },
  { sourceTag: "type:util", allowedTargetTags: ["type:util"] },
]);
if (violations.length > 0) throw new Error(`Boundary violations:\n${violations.join("\n")}`);

const changed = ["libs/payments-client/src/refunds.ts", "libs/payments-client/src/refunds.test.ts"];
const { projects } = graph.affectedBy(changed);
console.log(projects); // ["payments-client", "checkout-api"]

for (const project of projects) {
  await runTask(project, "build");
  await runTask(project, "test");
}

declare function runTask(project: string, task: "build" | "test"): Promise<void>;
```

Un cambio en los reembolsos reconstruye dos proyectos de seis. Un cambio a `money` reconstruiría los seis, y un cambio al lockfile raíz activa `runEverything`, porque una actualización de una dependencia compartida puede afectar cualquier cosa. Las herramientas reales añaden encima una caché remota, así que incluso los proyectos afectados se saltan el trabajo cuyas entradas producen un hash cuyo resultado alguien ya calculó.

## Cuándo usarlo

- Varios equipos son dueños de código que cambia junto con frecuencia: bibliotecas de dominio compartidas, SDKs de clientes y los servicios a los que llaman, sistemas de diseño y las aplicaciones que los usan.
- Quieres que las refactorizaciones a gran escala y las actualizaciones de dependencias ocurran en un solo cambio revisado en lugar de en una campaña a través de muchos repositorios.
- Sufres desfases de versiones entre las bibliotecas internas, o conflictos de dependencias en diamante entre ellas.
- Estás dispuesto a invertir en herramientas de build (detección de lo afectado, caché, verificación de fronteras) y a seguir invirtiendo conforme crece el repositorio.
- Tu organización prefiere estándares compartidos de linting, pruebas y CI sobre la variación por equipo.

## Cuándo no usarlo

- Cuando los proyectos no comparten nada y sus dueños son grupos sin relación. Un solo repositorio añade coste de herramientas sin cambios atómicos que ganar.
- Cuando el control de acceso exige que algunos equipos o contratistas no puedan leer cierto código. La mayoría de los hosts dan acceso de lectura por repositorio, y las restricciones a nivel de ruta son limitadas.
- Cuando publicas componentes de código abierto con su propia comunidad y su propio ritmo de entregas; quienes contribuyen desde fuera esperan un repositorio centrado.
- Cuando no puedes financiar la infraestructura de build. Un monorepositorio que reconstruye todo en cada commit es más lento que repositorios separados.
- Cuando los equipos necesitan deliberadamente cadenas de herramientas o versiones de lenguaje distintas que no pueden coexistir bajo un solo sistema de build.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Commits atómicos entre las bibliotecas y sus llamadores | Requiere un sistema de build consciente del grafo para seguir siendo rápido |
| Una sola versión de cada biblioteca interna; sin desfase de versiones | Cada equipo se ve afectado por las herramientas y las actualizaciones de dependencias de todo el repositorio |
| Descubrimiento, búsqueda de código y análisis de impacto fáciles | La visibilidad invita a un acoplamiento no deseado a menos que se hagan cumplir las fronteras |
| Las refactorizaciones grandes son viables y revisables | El control de acceso de lectura fino es difícil |
| CI, linting y convenciones compartidos de entrada | Las operaciones de Git, los clones y la indexación del IDE se vuelven lentos a una escala muy grande |
| Elimina la publicación interna y la subida de rangos | Un ritmo de entregas independiente necesita herramientas extra (etiquetas y changelogs por proyecto) |

La tensión central está entre el acoplamiento y la coordinación. Los repositorios separados hacen el acoplamiento explícito y caro, lo que protege las fronteras y hace lenta la coordinación. Un monorepositorio hace barata la coordinación, lo que también hace barato el acoplamiento accidental. Los monorepositorios funcionan cuando la organización combina el repositorio compartido con barandillas sólidas: reglas de dependencias que se hacen cumplir y que respetan el [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/), una propiedad clara del código y un sistema de build que mantiene rápida la retroalimentación. Sin eso, obtienes un repositorio grande que se comporta como un solo programa enredado.

## Notas de implementación

- **Empieza con workspaces.** Los workspaces de npm, Yarn y pnpm enlazan los paquetes locales entre sí. Las project references de TypeScript permiten que el compilador construya los paquetes de forma incremental en el orden de dependencias.
- **Añade una herramienta consciente del grafo cuando los builds se vuelvan lentos.** Nx y Turborepo añaden la detección de lo afectado y la caché a los workspaces de JavaScript; Bazel, Buck2 y Pants dan builds herméticos e independientes del lenguaje para repositorios muy grandes.
- **Trata con cuidado los archivos raíz.** Los lockfiles, la configuración compartida del compilador y las definiciones de CI afectan a todos los proyectos. Espera que los cambios a ellos disparen builds completos, y revísalos en consecuencia.
- **Mantén acíclico el grafo.** Haz fallar el CI ante los ciclos, como lo hace el ejemplo. Un ciclo hace inútil la detección de lo afectado e indefinido el orden del build.
- **Entrega de forma independiente cuando haga falta.** Los proyectos que se despliegan por separado todavía se pueden construir una vez y promover por los entornos; consulta [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/). Los paquetes que se publican hacia fuera todavía pueden usar el [Versionado semántico](../versionado-semántico/) mediante herramientas como Changesets.
- **Haz explícita la propiedad.** Un archivo CODEOWNERS dirige las revisiones y hace obvio a quién preguntarle.
- **Vigila el tamaño del repositorio.** Los sparse checkouts, los clones parciales y los monitores del sistema de archivos mantienen Git usable conforme crece la historia.
- **Úsalo con el desarrollo basado en el tronco.** Las ramas de funcionalidad de larga vida son especialmente caras cuando todo comparte una sola historia; el [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/) y la [Integración continua](../integración-continua/) son compañeros naturales.

## Usos conocidos

- Google guarda la gran mayoría de su código fuente en un solo repositorio, Piper, descrito por Potvin y Levenberg en 2016, con el sistema de build Blaze (publicado como código abierto con el nombre de Bazel).
- Meta construye un monorepositorio grande con Buck2 y su sistema de control de versiones Sapling.
- Microsoft movió el código de Windows a un solo repositorio de Git y construyó el Virtual File System for Git (después Scalar) para hacerlo práctico.
- Los proyectos de código abierto como Babel, Jest y el framework Angular mantienen muchos paquetes publicados en un solo repositorio.
- Nx, Turborepo, Lerna, Rush, Bazel y Pants son herramientas construidas específicamente para gestionar monorepositorios.

## Patrones relacionados

- [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/): el modelo de ramas que mantiene sana una sola historia compartida.
- [Integración continua](../integración-continua/): verifica cada cambio contra todo lo que afecta, algo que un monorepositorio hace posible calcular.
- [Versionado semántico](../versionado-semántico/): la alternativa de polyrepo para comunicar la compatibilidad entre bibliotecas que se entregan por separado.
- [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/): la regla que debe obedecer el grafo de proyectos.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): cómo los proyectos desplegables de forma independiente en un solo repositorio todavía obtienen sus propios artefactos.
- [Pipeline de despliegue](../pipeline-de-despliegue/): se ejecuta por proyecto, disparado por el conjunto afectado.
- [Ley de Conway](../ley-de-conway/): la estructura del repositorio tiende a reflejar la estructura de comunicación, en ambas direcciones.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): ortogonal a la decisión del monorepositorio; los servicios pueden vivir en un repositorio o en muchos.

## Referencias y lecturas adicionales

- Rachel Potvin y Josh Levenberg, «Why Google Stores Billions of Lines of Code in a Single Repository», *Communications of the ACM* 59(7), 2016. <https://doi.org/10.1145/2854146>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, en especial el capítulo 16, «Version Control and Branch Management», y el capítulo 18, «Build Systems and Build Philosophy». <https://abseil.io/resources/swe-book>
- Ciera Jaspan et al., «Advantages and Disadvantages of a Monolithic Repository: A Case Study at Google», ICSE Software Engineering in Practice, 2018.
- Dan Luu, «Advantages of monorepos», 2015. <https://danluu.com/monorepo/>
- Paul Hammant, «Monorepos», Trunk Based Development. <https://trunkbaseddevelopment.com/monorepos/>
- Documentación de Bazel. <https://bazel.build/>
- Documentación de Nx. <https://nx.dev/>
- npm Docs, «workspaces». <https://docs.npmjs.com/cli/v10/using-npm/workspaces>
- TypeScript Handbook, «Project References». <https://www.typescriptlang.org/docs/handbook/project-references.html>
- Wikipedia, «Monorepo». <https://en.wikipedia.org/wiki/Monorepo>
