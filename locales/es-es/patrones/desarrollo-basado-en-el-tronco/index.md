---
title: Desarrollo basado en el tronco
slug: desarrollo-basado-en-el-tronco
category: devops
kind: pattern
summary: Todas las personas desarrolladoras integran cambios pequeños en una sola rama compartida, el tronco, al menos una vez al día, y evitan las ramas de larga vida, para que la base de código nunca se aleje mucho de un estado listo para entregarse.
aliases:
  - TBD
  - Desarrollo en la línea principal
  - Trunk-Based Development
  - Mainline Development
tags:
  - devops
  - version-control
  - branching
  - collaboration
related:
  - integración-continua
  - rama-de-funcionalidad-de-larga-vida
  - interruptor-de-funcionalidades
  - rama-por-abstracción
  - entrega-continua
  - monorepositorio
  - pipeline-de-despliegue
  - despliegue-continuo
---
# Desarrollo basado en el tronco

## Resumen

El desarrollo basado en el tronco es un modelo de ramas para el control de código fuente en el que cada persona desarrolladora hace commit a una sola rama compartida (el tronco, a menudo llamado `main`) al menos una vez al día, ya sea directamente o mediante ramas de vida muy corta que duran horas, no semanas. El trabajo sin terminar se esconde en el código, no en las ramas. Las entregas salen del tronco, o de ramas de entrega cortadas a partir de él que solo reciben correcciones seleccionadas con cherry-pick.

## También conocido como

TBD, desarrollo en la línea principal (Mainline Development). Algunos equipos llaman al tronco «main», «master» o «mainline»; el nombre no importa, solo que haya exactamente una rama en la que todos integran.

## Intención

Eliminar el dolor de las fusiones, los conflictos escondidos y la retroalimentación tardía que vienen de las ramas paralelas de larga vida, manteniendo el trabajo de todos en una sola línea de historia que se construye, se prueba y está lista para entregarse de forma continua.

## Problema

Un equipo de pagos usa un flujo de ramas popular: cada funcionalidad tiene su propia rama, una rama `develop` reúne las funcionalidades terminadas, y las ramas `release` las estabilizan antes de fusionarlas a `main`. Una persona desarrolladora empieza una rama para añadir un nuevo calendario de pagos a comercios. Entre comentarios de revisión, unas vacaciones y un cambio de alcance, la rama tiene cuatro semanas y va 180 commits detrás de `develop`.

Mientras tanto, otra persona refactorizó el módulo del libro contable del que depende el código de pagos. La fusión produce 23 conflictos. Algunos son textuales y fáciles. Otros son semánticos: el código se fusiona limpio, compila y en silencio usa una regla de redondeo desactualizada. Nadie lo nota hasta que, una semana después de la entrega, un informe de conciliación sale descuadrado en unos céntimos por transacción.

El equipo reacciona como suelen reaccionar los equipos: programa un «congelamiento de fusiones» antes de las entregas, evita refactorizar porque causa conflictos en las ramas de todos los demás y añade más proceso alrededor de las fusiones. Cada una de esas reacciones hace que las ramas vivan más tiempo, lo que empeora la siguiente fusión. El artículo de Fowler sobre patrones de ramas llama a esto miedo a la integración, y la entrada [Rama de funcionalidad de larga vida](../rama-de-funcionalidad-de-larga-vida/) lo describe como un antipatrón.

## Contexto y fuerzas

- **La divergencia se acumula.** El coste de una [fusión](https://en.wikipedia.org/wiki/Merge_(version_control)) crece con el número de cambios en ambos lados y con el tiempo que pasan separados.
- **Los conflictos semánticos son invisibles para Git.** Dos cambios pueden fusionarse sin un conflicto textual y aun así romper los supuestos del otro.
- **Refactorizar necesita una base de código compartida.** Renombrar o reestructurar código es barato en una rama y caro a través de diez.
- **Quienes desarrollan quieren hacer commit de trabajo sin terminar.** Los commits pequeños son una buena práctica, pero las funcionalidades a medio construir no se pueden exponer a las personas usuarias.
- **La revisión de código lleva tiempo.** Quienes revisan necesitan ver los cambios, y esperar la revisión es una razón común por la que las ramas envejecen.
- **Las entregas necesitan estabilidad.** A veces debes entregar una corrección sin entregar todo lo demás que está en curso.

## Solución

Haz del tronco el único lugar donde ocurre la integración, y mantenlo listo para entregarse.

- **Una sola rama compartida.** Todos integran en el tronco. No hay una rama `develop` de larga vida ni ramas de integración por equipo.
- **Integra al menos una vez al día.** Haz commit directamente al tronco (común en equipos pequeños, a menudo con programación en pareja) o usa ramas de funcionalidad de vida corta que duren uno o dos días como máximo, revisadas y fusionadas rápido.
- **Cambios pequeños.** Divide el trabajo en piezas que se puedan fusionar cada una de forma segura, aunque una funcionalidad lleve semanas en total.
- **Esconde el trabajo sin terminar en el código, no en las ramas.** Usa un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) para mantener apagadas para las personas usuarias las funcionalidades incompletas, y [Rama por abstracción](../rama-por-abstracción/) para reemplazar de forma incremental un componente grande detrás de una interfaz.
- **Mantén el tronco en verde.** Cada commit ejecuta el build de [Integración continua](../integración-continua/), y un tronco roto se corrige o se revierte de inmediato.
- **Entrega desde el tronco.** Despliega directamente los builds del tronco, o corta una rama de entrega en el último momento y aplícale solo correcciones seleccionadas con cherry-pick. Las correcciones llegan primero al tronco y después se pasan con cherry-pick a la rama de entrega, nunca al revés.

Los participantes son:

- **Tronco**: la única línea compartida de desarrollo.
- **Ramas de funcionalidad de vida corta**: opcionales, privadas de una persona o de una pareja, fusionadas en uno o dos días.
- **Ramas de entrega**: opcionales, cortadas del tronco, solo reciben correcciones y se borran cuando la entrega se retira.
- **Build de CI**: verifica cada cambio en el tronco.
- **Interruptores y abstracciones**: los mecanismos dentro del código que reemplazan a las ramas para esconder el trabajo sin terminar.

## Estructura

```mermaid
gitGraph
    commit id: "orders: add field"
    branch fix-rounding
    commit id: "fix rounding"
    checkout main
    merge fix-rounding
    commit id: "payouts: schedule (toggle off)"
    commit id: "ledger: extract interface"
    branch release-2026.12
    commit id: "cherry-pick hotfix"
    checkout main
    commit id: "payouts: weekly option"
    commit id: "ledger: new impl behind interface"
```

El tronco (`main`) recibe commits pequeños de todos. Una rama de vida corta como `fix-rounding` existe durante unas horas, se revisa y se fusiona de vuelta. La funcionalidad de pagos llega como varios commits a lo largo de varios días, todos en el tronco, con su interruptor apagado hasta que está completa. Una rama de entrega se corta cuando hace falta y solo recibe una corrección seleccionada con cherry-pick que primero se hizo en el tronco. En ningún momento se separan por mucho tiempo dos líneas de desarrollo.

## Ejemplo

El desarrollo basado en el tronco es sobre todo un hábito, pero unas cuantas líneas de código ayudan a mantenerlo honesto. La primera pieza es una verificación que se ejecuta en la CI en cada pull request y rechaza las ramas que han vivido demasiado o que se alejaron demasiado del tronco. Usa comandos simples de Git, así que funciona con cualquier servicio de alojamiento.

```typescript
// scripts/check-branch-freshness.ts
import { execFileSync } from "node:child_process";

const MAX_AGE_HOURS = 48;
const MAX_BEHIND = 50;
const MAX_CHANGED_LINES = 400;

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

interface BranchReport {
  ageHours: number;
  behind: number;
  changedLines: number;
}

function inspect(trunk: string): BranchReport {
  const mergeBase = git("merge-base", "HEAD", trunk);
  const firstCommitTime = git("log", "--format=%ct", "--reverse", `${mergeBase}..HEAD`).split("\n")[0];
  const ageHours = firstCommitTime ? (Date.now() / 1000 - Number(firstCommitTime)) / 3600 : 0;
  const behind = Number(git("rev-list", "--count", `HEAD..${trunk}`));
  const shortstat = git("diff", "--shortstat", `${mergeBase}...HEAD`);
  const changedLines = [...shortstat.matchAll(/(\d+) (?:insertion|deletion)/g)]
    .reduce((sum, m) => sum + Number(m[1]), 0);
  return { ageHours, behind, changedLines };
}

const trunk = process.env.TRUNK_REF ?? "origin/main";
git("fetch", "origin", "main");
const report = inspect(trunk);
const problems: string[] = [];

if (report.ageHours > MAX_AGE_HOURS) {
  problems.push(`branch is ${report.ageHours.toFixed(0)} h old (limit ${MAX_AGE_HOURS} h): merge what is done, toggle off the rest`);
}
if (report.behind > MAX_BEHIND) {
  problems.push(`branch is ${report.behind} commits behind the trunk: rebase and rerun the build`);
}
if (report.changedLines > MAX_CHANGED_LINES) {
  problems.push(`${report.changedLines} changed lines (limit ${MAX_CHANGED_LINES}): split into smaller changes`);
}

console.log(report);
if (problems.length > 0) {
  console.error(problems.map((p) => `- ${p}`).join("\n"));
  process.exitCode = 1;
}
```

La segunda pieza muestra cómo el trabajo que lleva semanas aun así llega al tronco a diario. La funcionalidad de calendario de pagos se construye de forma incremental. El nuevo camino de código sale en cada despliegue, pero solo se ejecuta para los comercios cuando su interruptor está encendido, y el camino antiguo sigue siendo el predeterminado hasta que la funcionalidad está completa.

```typescript
// src/payouts/payout-planner.ts
export interface Merchant {
  id: string;
  country: string;
  balanceCents: number;
}

export interface PayoutPlan {
  merchantId: string;
  dates: string[]; // ISO dates
}

export interface Toggles {
  isEnabled(name: "payouts.flexible-schedule", context: { merchantId: string }): boolean;
}

// Old behavior: daily payouts. Kept intact until the new schedule is finished.
function dailyPlan(merchant: Merchant, from: Date, days: number): PayoutPlan {
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(from.getTime() + i * 86_400_000).toISOString().slice(0, 10),
  );
  return { merchantId: merchant.id, dates };
}

// New behavior, landing on the trunk in small commits. Weekly works today; monthly comes next week.
function flexiblePlan(merchant: Merchant, from: Date, days: number, cadence: "daily" | "weekly"): PayoutPlan {
  if (cadence === "daily") return dailyPlan(merchant, from, days);
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(from.getTime() + i * 86_400_000);
    if (day.getUTCDay() === 1) dates.push(day.toISOString().slice(0, 10)); // Mondays
  }
  return { merchantId: merchant.id, dates };
}

export function planPayouts(
  merchant: Merchant,
  preferredCadence: "daily" | "weekly",
  toggles: Toggles,
  from = new Date(),
  days = 28,
): PayoutPlan {
  return toggles.isEnabled("payouts.flexible-schedule", { merchantId: merchant.id })
    ? flexiblePlan(merchant, from, days, preferredCadence)
    : dailyPlan(merchant, from, days);
}
```

Ambos caminos se compilan, se verifican con el sistema de tipos y se prueban en cada commit. Cuando el equipo del libro contable refactoriza `Merchant`, actualiza ambos caminos en el mismo commit, y nadie descubre un conflicto un mes después.

## Cuándo usarlo

- Un equipo (o varios equipos) trabaja en la misma base de código y quiere dejar de pagar por fusiones dolorosas y tardías.
- Practicas, o quieres adoptar, la [Integración continua](../integración-continua/) y la [Entrega continua](../entrega-continua/). La integración diaria en una sola rama es lo que las hace posibles.
- Hoy las refactorizaciones grandes están bloqueadas porque entrarían en conflicto con las ramas abiertas de todos.
- Tienes, o puedes construir, una suite de pruebas automatizadas fiable que se ejecute en cada commit.
- Servicios que se despliegan desde una sola versión a la vez, donde no hay razón para mantener líneas de desarrollo paralelas.

## Cuándo no usarlo

- Proyectos de código abierto que aceptan contribuciones de personas que no conoces y con quienes no puedes coordinarte a diario. Los forks y los pull requests, revisados al ritmo de quienes mantienen el proyecto, encajan mejor, aunque mantener pequeños los pull requests sigue ayudando.
- Cuando debes mantener varias versiones entregadas en paralelo durante mucho tiempo (por ejemplo, un producto en las instalaciones del cliente con clientes en las versiones 4, 5 y 6). Sigues queriendo un tronco para el trabajo nuevo, pero las ramas de mantenimiento de larga vida son un requisito real.
- Equipos sin pruebas automatizadas. Hacer commit a una rama compartida sin verificación propaga las roturas al instante; construye primero la red de seguridad de pruebas.
- Contextos muy regulados donde la política exige que cada cambio pase una revisión formal y lenta antes de llegar a la rama compartida. Las ramas de vida corta con esa revisión todavía pueden funcionar, pero solo si la revisión es lo bastante rápida como para mantenerlas cortas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los conflictos de fusión se mantienen pequeños y los resuelve quien los causó | Requiere un build de CI rápido y fiable; un tronco roto bloquea a todos |
| Los conflictos semánticos salen a la luz en un día, no en el momento de entregar | El trabajo sin terminar debe esconderse con interruptores o abstracciones, lo que añade código y disciplina |
| Refactorizar en toda la base de código sigue siendo barato | Necesita revisión de código rápida, o programación en pareja, para mantener cortas las ramas |
| Habilita la entrega continua y las entregas frecuentes | Quienes están acostumbrados a las ramas aisladas pueden sentirse incómodos al principio |
| Una sola fuente clara de verdad sobre cómo es el código ahora | Los interruptores que se dejan demasiado tiempo se convierten en su propia deuda técnica |

La tensión central está entre el aislamiento individual y la integración del equipo. Las ramas se sienten seguras para quien trabaja en ellas, pero esa seguridad es prestada: alguien la paga con intereses en el momento de fusionar. El desarrollo basado en el tronco se niega a pedir prestado. Le pide a cada persona desarrolladora que integre cambios pequeños de forma constante y que gestione el trabajo sin terminar en el código, lo que cuesta un poco cada día y evita los costes grandes e impredecibles de las fusiones tardías. Además, según la investigación de DORA, es una de las capacidades que predicen un mayor rendimiento en la entrega de software.

## Notas de implementación

- **Distínguelo de la integración continua.** El desarrollo basado en el tronco es el modelo de ramas; la CI es la práctica de construir y probar cada integración. Necesitas ambas: un tronco sin CI es un caos, y la CI sobre ramas de larga vida no es continua.
- **Haz rápida la revisión.** Los pull requests pequeños se revisan en minutos. Acordad un objetivo de tiempo de respuesta para las revisiones, o programad en pareja o en grupo para que la revisión ocurra mientras se escribe el código.
- **Usa colas de fusión en los repositorios con mucho movimiento.** Cuando se fusionan muchos cambios por hora, una cola de fusión prueba cada cambio contra el tronco más reciente y mantiene el tronco en verde.
- **Limpia los interruptores.** Cada interruptor de entrega necesita un dueño y una fecha de eliminación, o la base de código se llena de ramas muertas de otro tipo.
- **Corta las ramas de entrega tarde, si es que las cortas.** Si las necesitas, córtalas cerca de la entrega y corrige los bugs primero en el tronco. Nunca fusiones una rama de entrega de vuelta.
- **Combínalo con [Monorepositorio](../monorepositorio/)** cuando varios servicios o bibliotecas cambian juntos; un solo tronco para todo hace atómicos los cambios transversales.
- **Rastrea la edad y el tamaño de las ramas.** La verificación de frescura de arriba es una forma. Hacer visibles los números cambia los hábitos más que las reglas.

## Usos conocidos

- Google desarrolla casi todo su código en un solo tronco dentro de un repositorio enorme, como lo describen Potvin y Levenberg (2016) y *Software Engineering at Google*.
- Facebook (ahora Meta) describió su desarrollo web en un solo tronco con envíos frecuentes en «Rapid release at massive scale» (2017).
- El sitio trunkbaseddevelopment.com de Paul Hammant reúne descripciones del modelo y de su historia, incluido su uso en empresas grandes.
- El programa de investigación DORA lista el desarrollo basado en el tronco como una capacidad que impulsa el rendimiento en la entrega de software.

## Patrones relacionados

- [Integración continua](../integración-continua/): la práctica de verificación que hace seguro un tronco compartido.
- [Rama de funcionalidad de larga vida](../rama-de-funcionalidad-de-larga-vida/): el antipatrón que reemplaza el desarrollo basado en el tronco.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): esconde las funcionalidades incompletas en el tronco.
- [Rama por abstracción](../rama-por-abstracción/): permite que los reemplazos grandes ocurran en el tronco en pasos pequeños.
- [Entrega continua](../entrega-continua/): depende de un tronco que siempre esté listo para entregarse.
- [Despliegue continuo](../despliegue-continuo/): despliega de forma automática cada commit en verde del tronco.
- [Pipeline de despliegue](../pipeline-de-despliegue/): lleva cada commit del tronco hacia producción.
- [Monorepositorio](../monorepositorio/): un solo repositorio, a menudo combinado con un solo tronco.

## Referencias y lecturas adicionales

- Paul Hammant y colaboradores, «Trunk Based Development». <https://trunkbaseddevelopment.com/>
- Paul Hammant y colaboradores, «Short-Lived Feature Branches», trunkbaseddevelopment.com. <https://trunkbaseddevelopment.com/short-lived-feature-branches/>
- Martin Fowler, «Patterns for Managing Source Code Branches», martinfowler.com, 2020. <https://martinfowler.com/articles/branching-patterns.html>
- Martin Fowler, «FeatureBranch», martinfowler.com. <https://martinfowler.com/bliki/FeatureBranch.html>
- DORA, «Capabilities: Trunk-based development». <https://dora.dev/capabilities/trunk-based-development/>
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- Rachel Potvin y Josh Levenberg, «Why Google Stores Billions of Lines of Code in a Single Repository», *Communications of the ACM*, volumen 59, núm. 7, 2016.
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, capítulo 14, «Advanced Version Control». <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Wikipedia, «Branching (version control)», que cubre el desarrollo basado en el tronco. <https://en.wikipedia.org/wiki/Branching_(version_control)>
