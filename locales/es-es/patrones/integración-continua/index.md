---
title: Integración continua
slug: integración-continua
category: devops
kind: pattern
summary: Cada persona desarrolladora fusiona cambios pequeños en una línea principal compartida al menos una vez al día, y un build y una ejecución de pruebas automatizados verifican cada fusión en cuestión de minutos.
aliases:
  - Continuous Integration
  - CI
tags:
  - devops
  - version-control
  - automated-testing
  - extreme-programming
related:
  - desarrollo-basado-en-el-tronco
  - pipeline-de-despliegue
  - entrega-continua
  - rama-de-funcionalidad-de-larga-vida
  - interruptor-de-funcionalidades
  - pirámide-de-pruebas
  - prueba-hermética
  - rama-por-abstracción
---
# Integración continua

## Resumen

La integración continua (CI, por sus siglas en inglés) es la práctica de fusionar el trabajo de cada persona desarrolladora en una sola línea principal compartida con frecuencia, al menos una vez al día, y de verificar cada fusión con un build automatizado y una suite de pruebas rápida que se prueba a sí misma. Cuando el build se rompe, corregirlo es la máxima prioridad del equipo. La recompensa es que la integración deja de ser un evento doloroso y se convierte en un no evento que ocurre muchas veces al día.

## También conocido como

CI. Mucha gente también usa «CI» para referirse al servidor o al servicio que ejecuta los builds (una «herramienta de CI»). Esa es una herramienta que apoya la práctica; tener una mientras todos trabajan en ramas de una semana no es integración continua.

## Intención

Mantener el trabajo de cada persona integrado con el de todos los demás para que los conflictos, los builds rotos y las regresiones se encuentren a los pocos minutos de introducirse, mientras son pequeños, baratos y todavía están frescos en la mente de quien los escribió.

## Problema

Imagina un equipo de ocho personas que construye un sistema de gestión de pedidos. Cada persona toma una funcionalidad, crea una rama y trabaja en ella durante dos o tres semanas. La ingeniera de precios renombra `Order.total` a `Order.grandTotal`. El ingeniero de inventario añade un nuevo paso de reserva que lee `Order.total`. Ambas ramas compilan y pasan sus pruebas de forma aislada.

Al final del sprint, todos fusionan. Desenredar los conflictos de fusión lleva un día. Después el build falla de formas que nadie predijo, porque dos cambios que cada uno tenía sentido ahora se contradicen. Las pruebas que pasaban en cada rama fallan en la combinación. Nadie sabe qué cambio causó qué fallo, así que todo el equipo pasa la «semana de integración» depurando junto, y la entrega se retrasa. El siguiente sprint, la gente se queda en ramas todavía más tiempo para evitar el dolor, lo que empeora la siguiente fusión.

Este es el problema de integración que la [Programación extrema](https://en.wikipedia.org/wiki/Extreme_programming) se propuso resolver. El coste de integrar crece mucho más rápido que el tamaño del cambio: dos diffs pequeños rara vez chocan, dos grandes casi siempre lo hacen, y el tiempo para encontrar la causa crece con cada línea que cambió desde el último estado bueno conocido.

## Contexto y fuerzas

- **El dolor de fusionar crece con la divergencia.** Cuanto más tiempo se mantienen separadas dos líneas de trabajo, más se alejan y más difícil es reconciliarlas.
- **La retroalimentación pierde valor con el tiempo.** Un fallo detectado cinco minutos después de un commit apunta a un puñado de líneas. El mismo fallo detectado dos semanas después apunta a cientos.
- **Las personas desarrolladoras quieren aislamiento.** Trabajar en solitario en una rama se siente seguro y te permite hacer commit de trabajo a medias sin molestar a nadie.
- **Una línea principal compartida necesita disciplina.** Si cualquiera puede empujar cualquier cosa, una línea principal rota bloquea a todos.
- **Las pruebas cuestan tiempo.** Una suite exhaustiva da confianza, pero un build de 90 minutos hace impráctica la integración frecuente.
- **Las funcionalidades sin terminar también tienen que fusionarse.** Integrar a diario significa que el código de las funcionalidades incompletas llega a la línea principal antes de estar listo para las personas usuarias.

## Solución

Integra pronto y a menudo, y deja que la automatización te diga de inmediato si la integración funcionó. El artículo de Fowler lista las prácticas centrales, que se reducen a una lista corta:

- **Mantén una sola línea principal en el [control de versiones](https://en.wikipedia.org/wiki/Version_control)** con todo lo necesario para construir el producto: código fuente, pruebas, scripts de build, migraciones de esquema y configuración.
- **Automatiza el build** para que un solo comando compile, pase el linter y pruebe el sistema a partir de una copia limpia ([automatización del build](https://en.wikipedia.org/wiki/Build_automation)).
- **Haz que el build se pruebe a sí mismo.** Un build en verde debería significar que el software funciona, lo que requiere una suite automatizada con sentido.
- **Todos empujan a la línea principal al menos una vez al día.** El trabajo llega en incrementos pequeños, y cada uno deja la línea principal lista para entregarse.
- **Cada push dispara un build** en una máquina de integración limpia y parecida a producción, no solo en el portátil de quien lo escribió.
- **Corrige de inmediato los builds rotos.** Una línea principal en rojo es un evento de detener la línea; primero revierte, después depura.
- **Mantén rápido el build.** Apunta a un build de commit de unos diez minutos o menos, y mueve las pruebas más lentas a etapas posteriores.
- **Haz visible el estado** para que todos sepan si la línea principal está sana y quién la está corrigiendo.

Los participantes son:

- **Estación de trabajo de desarrollo**: donde ejecutas localmente el mismo build antes de empujar.
- **Línea principal**: la única rama compartida que representa la verdad actual.
- **Build de integración**: el trabajo automatizado que obtiene la línea principal después de cada push y ejecuta el build de commit.
- **Suite de pruebas**: sobre todo pruebas unitarias rápidas, con la forma de una [Pirámide de pruebas](../pirámide-de-pruebas/), con [Pruebas herméticas](../prueba-hermética/) para que los resultados no dependan de la red ni del estado compartido.
- **Acuerdo del equipo**: el contrato social de que un build roto es problema de todos y nadie amontona más commits mientras está en rojo.

Las funcionalidades sin terminar se fusionan detrás de un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) o se construyen de forma incremental con [Rama por abstracción](../rama-por-abstracción/), así que fusionar a diario nunca te obliga a entregarles media funcionalidad a las personas usuarias.

## Estructura

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant Main as Mainline
    participant CI as Integration build
    participant Team
    Dev->>Dev: pull latest mainline, run local build
    Dev->>Main: push small change
    Main->>CI: trigger build
    CI->>CI: compile, lint, unit tests (under 10 min)
    alt build green
        CI->>Team: mainline healthy
    else build red
        CI->>Team: alert: mainline broken
        Dev->>Main: revert or fix immediately
    end
```

El ciclo es corto y se repite muchas veces al día. Traes los cambios, construyes localmente y empujas un cambio pequeño. El build de integración verifica la combinación en una máquina limpia. Un resultado en verde significa que tu trabajo está integrado y que todos los demás van a construir encima de él. Un resultado en rojo detiene la línea: quien lo escribió revierte o corrige en cuestión de minutos, y nadie empuja trabajo no relacionado encima de un build roto. El [Pipeline de despliegue](../pipeline-de-despliegue/) extiende este ciclo con etapas más lentas que se ejecutan después de que pasa el build de commit.

## Ejemplo

El build de integración por lo general se configura en un servicio de CI, pero la lógica que importa vive en tu repositorio para que las personas desarrolladoras puedan ejecutar exactamente lo mismo de forma local. Este script de TypeScript es el build de commit de un servicio de gestión de pedidos. Ejecuta cada paso en orden, se detiene en el primer fallo y hace cumplir un presupuesto de tiempo para que un build que crece poco a poco se note en lugar de tolerarse en silencio.

```typescript
// scripts/commit-build.ts
import { spawn } from "node:child_process";

interface BuildStep {
  name: string;
  command: string;
  args: string[];
}

interface StepResult {
  name: string;
  ok: boolean;
  durationMs: number;
}

const steps: BuildStep[] = [
  { name: "install", command: "npm", args: ["ci", "--no-audit"] },
  { name: "typecheck", command: "npx", args: ["tsc", "--noEmit"] },
  { name: "lint", command: "npx", args: ["eslint", "src", "--max-warnings=0"] },
  { name: "unit tests", command: "npx", args: ["vitest", "run", "--reporter=dot"] },
  { name: "migrations check", command: "node", args: ["scripts/check-migrations.js"] },
];

const BUDGET_MS = 10 * 60_000; // a commit build slower than this discourages frequent integration

function runStep(step: BuildStep): Promise<StepResult> {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn(step.command, step.args, { stdio: "inherit", env: { ...process.env, CI: "true" } });
    child.on("close", (code) =>
      resolve({ name: step.name, ok: code === 0, durationMs: performance.now() - started }),
    );
    child.on("error", () =>
      resolve({ name: step.name, ok: false, durationMs: performance.now() - started }),
    );
  });
}

async function main(): Promise<number> {
  const results: StepResult[] = [];
  for (const step of steps) {
    console.log(`\n=== ${step.name} ===`);
    const result = await runStep(step);
    results.push(result);
    if (!result.ok) break; // fail fast: the first red step is the useful one
  }

  const total = results.reduce((sum, r) => sum + r.durationMs, 0);
  console.table(results.map((r) => ({ step: r.name, ok: r.ok, seconds: (r.durationMs / 1000).toFixed(1) })));

  if (results.some((r) => !r.ok)) {
    console.error("Commit build FAILED. Fix or revert before pushing anything else.");
    return 1;
  }
  if (total > BUDGET_MS) {
    console.warn(`Commit build passed but took ${Math.round(total / 1000)} s, over the ${BUDGET_MS / 1000} s budget.`);
    return process.env.ENFORCE_BUILD_BUDGET === "true" ? 1 : 0;
  }
  console.log("Commit build green.");
  return 0;
}

process.exitCode = await main();
```

El segundo script captura el lado del hábito que le toca a quien desarrolla: traer la línea principal más reciente, demostrar que la combinación compila y solo entonces empujar. Conéctalo a un script de npm como `npm run integrate`.

```typescript
// scripts/integrate.ts
import { execFileSync } from "node:child_process";

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

const status = git("status", "--porcelain");
if (status !== "") {
  console.error("Commit or stash your changes before integrating.");
  process.exit(1);
}

git("fetch", "origin", "main");
const behind = Number(git("rev-list", "--count", "HEAD..origin/main"));
if (behind > 0) {
  console.log(`Rebasing onto ${behind} new mainline commit(s)...`);
  git("rebase", "origin/main");
}

// Run the exact same build the integration server runs.
execFileSync("npx", ["tsx", "scripts/commit-build.ts"], { stdio: "inherit" });

git("push", "origin", "HEAD:main");
console.log("Integrated. Watch the mainline build until it goes green.");
```

Los equipos que revisan cada cambio mediante pull requests obtienen el mismo efecto manteniendo diminutos los pull requests, fusionándolos en cuestión de horas y ejecutando este build sobre el resultado fusionado (algunos servicios de alojamiento lo hacen con una cola de fusión). Lo que importa es la frecuencia y la verificación, no los comandos exactos de Git.

## Cuándo usarlo

- Más de una persona cambia la misma base de código, y quieres dejar de pagar por fusiones grandes y tardías.
- Quieres entregar a menudo, o al menos poder hacerlo. La CI es la base de la [Entrega continua](../entrega-continua/).
- Puedes construir y probar el sistema de forma automática a partir de una copia limpia, o estás dispuesto a invertir para llegar ahí.
- Hoy las regresiones se encuentran tarde, por testers manuales o por las personas usuarias, y nadie puede decir qué cambio las causó.
- Estás adoptando el [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/) y necesitas la red de seguridad que hace viable un tronco compartido.

## Cuándo no usarlo

- No tienes pruebas automatizadas en las que valga la pena confiar. Un build que solo compila da una falsa confianza; empieza escribiendo una suite pequeña, rápida y con sentido, y después integra de forma continua.
- Proyectos de código abierto donde las contribuciones vienen de desconocidos en quienes no se confía. Ahí el modelo correcto son los pull requests de vida corta con verificaciones de CI, pero que cada persona que contribuye integre a diario no es realista.
- Prototipos desechables o spikes de una sola persona, donde no hay nadie más con quién integrar y el código no va a sobrevivir la semana.
- Como etiqueta de «ejecutamos un servidor de builds». Si las ramas viven semanas, añadir una herramienta de CI no te da integración continua; primero corrige el hábito de la [Rama de funcionalidad de larga vida](../rama-de-funcionalidad-de-larga-vida/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los conflictos de fusión se mantienen pequeños y los resuelve quien los causó | Requiere invertir en un build y una suite de pruebas automatizados, rápidos y fiables |
| Las regresiones se encuentran en minutos y se rastrean hasta un cambio pequeño | Exige disciplina del equipo: detener la línea en rojo, nunca empujar encima de un build roto |
| La línea principal casi siempre está en un estado funcional | Las funcionalidades incompletas llegan a la línea principal y deben esconderse con interruptores o abstracciones |
| El código compartido evoluciona en conjunto, así que refactorizar en toda la base de código es seguro | Las pruebas inestables erosionan rápido la confianza y deben corregirse o ponerse en cuarentena |
| Habilita entregas frecuentes y de bajo riesgo | La infraestructura de build cuesta dinero y atención conforme crece la base de código |

La tensión central está entre el aislamiento y la integración. El aislamiento se siente productivo porque los cambios de nadie más te interrumpen, pero solo pospone el coste de combinar el trabajo, y el coste pospuesto crece. La integración continua elige pagar costes de integración pequeños muchas veces al día a cambio de nunca pagar uno enorme. Esa elección solo funciona si integrar es barato, y por eso la velocidad del build y la fiabilidad de las pruebas no son preocupaciones secundarias: deciden si la práctica sobrevive.

## Notas de implementación

- **Trata el tiempo del build como un presupuesto.** Vigila en un panel la duración del build de commit. Cuando se acerque a pasar de diez minutos, paraleliza, guarda en caché las dependencias, separa las pruebas lentas en una etapa posterior o borra las pruebas redundantes.
- **Pon en cuarentena rápido las pruebas inestables.** Una prueba que falla al azar le enseña a la gente a ignorar los builds en rojo. Sácala de la suite que controla el paso, abre un ticket y corrígela.
- **Revierte antes de depurar.** Revertir un commit roto lleva segundos y desbloquea al equipo. La depuración puede pasar en la máquina de quien lo escribió.
- **Construye sobre el resultado fusionado.** Probar una rama de forma aislada no es integración. Construye el commit tal como va a existir en la línea principal, que es lo que hacen las colas de fusión y los builds de «pre-fusión sobre main».
- **Versiona todo lo que necesita el build**, incluidas las migraciones de base de datos (consulta [Migraciones de base de datos versionadas](../migraciones-de-base-de-datos-versionadas/)) y las definiciones de infraestructura.
- **Mantén hermético el build.** Fija las versiones de las dependencias, evita llamadas a entornos de prueba compartidos en la etapa de commit y haz el build reproducible en cualquier máquina limpia.
- **Mide la frecuencia de integración.** Cuenta con qué frecuencia fusiona cada persona a la línea principal. Si la respuesta es «cada semana», tienes un servidor de CI, no integración continua.

## Usos conocidos

- La Programación extrema hizo de la integración continua una de sus prácticas centrales a finales de los años noventa, y CruiseControl de ThoughtWorks fue uno de los primeros servidores dedicados de CI.
- Google ejecuta pruebas antes y después del envío contra un solo repositorio compartido, como se describe en *Software Engineering at Google*.
- Los servicios alojados como GitHub Actions, GitLab CI/CD, CircleCI y Azure Pipelines, y los servidores autoalojados como Jenkins, ejecutan builds de integración para millones de proyectos.
- GitHub y GitLab ofrecen colas de fusión que prueban cada cambio contra la línea principal más reciente antes de que entre, lo que mantiene en verde la línea principal con mucho tráfico de fusiones.

## Patrones relacionados

- [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/): el modelo de ramas que hace natural la integración diaria; la CI es el ciclo de verificación que lo hace seguro.
- [Pipeline de despliegue](../pipeline-de-despliegue/): extiende el build de commit con etapas posteriores y más lentas hacia producción.
- [Entrega continua](../entrega-continua/): se construye sobre la CI para que cada build en verde de la línea principal sea un candidato a entrega.
- [Rama de funcionalidad de larga vida](../rama-de-funcionalidad-de-larga-vida/): el antipatrón que la CI reemplaza.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): permite que el trabajo sin terminar se fusione a diario sin llegar a las personas usuarias.
- [Rama por abstracción](../rama-por-abstracción/): permite que los cambios grandes entren en pasos pequeños que siempre funcionan.
- [Pirámide de pruebas](../pirámide-de-pruebas/): la forma de las pruebas que mantiene rápido el build de commit.
- [Prueba hermética](../prueba-hermética/): mantiene deterministas los builds de integración.

## Referencias y lecturas adicionales

- Martin Fowler, «Continuous Integration», martinfowler.com, 2006, revisado a fondo en 2024. <https://martinfowler.com/articles/continuousIntegration.html>
- Martin Fowler y Matthew Foemmel, «Continuous Integration» (versión original de 2000), martinfowler.com. <https://martinfowler.com/articles/originalContinuousIntegration.html>
- Kent Beck y Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004.
- Paul M. Duvall, Steve Matyas y Andrew Glover, *Continuous Integration: Improving Software Quality and Reducing Risk*, Addison-Wesley, 2007.
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, capítulo 3, «Continuous Integration». <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 23, «Continuous Integration». <https://abseil.io/resources/swe-book/html/ch23.html>
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- DORA, «Capabilities: Continuous integration». <https://dora.dev/capabilities/continuous-integration/>
- Microsoft, «What is Continuous Integration?», Microsoft Learn. <https://learn.microsoft.com/en-us/devops/develop/what-is-continuous-integration>
- Wikipedia, «Continuous integration». <https://en.wikipedia.org/wiki/Continuous_integration>
