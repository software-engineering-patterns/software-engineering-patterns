---
title: Definición de terminado
slug: definición-de-terminado
category: organizational
kind: pattern
summary: Acordad una sola lista de verificación explícita y compartida de criterios de calidad que cada pieza de trabajo debe cumplir antes de que alguien pueda decir que está terminada.
aliases:
  - DoD
  - Criterios de terminado
  - Definition of Done
  - Done Criteria
tags:
  - agile
  - scrum
  - quality
  - process
related:
  - historia-de-usuario
  - pipeline-de-despliegue
  - integración-continua
  - revisión-de-código
  - desarrollo-guiado-por-el-comportamiento
  - tiempo-acotado
  - límite-de-trabajo-en-curso
  - prueba-de-humo
---
# Definición de terminado

## Resumen

Una definición de terminado (DoD, Definition of Done) es una lista corta y explícita de criterios de calidad que un equipo aplica a cada elemento de trabajo antes de que cuente como completo: por ejemplo, código revisado, pruebas pasando, documentación actualizada, desplegado en staging. La comparten todas las personas que trabajan en el producto y no cambia de una historia a otra. Su propósito es que «terminado» signifique lo mismo para todos, para que el trabajo terminado sea de verdad entregable y no arrastre trabajo escondido.

## También conocido como

DoD, criterios de terminado (Done Criteria). En [Scrum](https://en.wikipedia.org/wiki/Scrum_(project_management)), la definición de terminado es formalmente el compromiso asociado al Incremento.

## Intención

Hacer que el estándar de calidad del trabajo terminado sea explícito, compartido y consistente, para que los informes de avance sean honestos, los incrementos sean entregables y el trabajo sin terminar no se acumule en silencio como [deuda técnica](https://en.wikipedia.org/wiki/Technical_debt).

## Problema

Al final de una iteración, un equipo que construye un panel de pagos informa de ocho historias terminadas. La dueña de producto intenta entregar tres de ellas y descubre que una no tiene pruebas para sus caminos de error, otra nunca se desplegó más allá del portátil de un desarrollador, y otra cambió la API pública sin actualizar la documentación de referencia de la que dependen los integradores socios. Los desarrolladores se sorprenden: para ellos, «terminado» significaba «el código funciona en mi rama y el pull request está fusionado».

Nadie mintió. Cada persona tenía una definición de terminado privada y razonable. El desarrollador pensaba en el código, la tester en la cobertura de pruebas, la dueña de producto en algo que los clientes puedan usar. La brecha entre esas definiciones es trabajo real (pruebas, documentación, despliegue, revisión de seguridad) que nadie planificó y nadie ve hasta el día de la entrega. Se acumula sprint tras sprint como «trabajo sin terminar», y una entrega se convierte en un proyecto de estabilización de tamaño desconocido.

## Contexto y fuerzas

- **«Terminado» es ambiguo.** Los distintos papeles piensan de forma natural en distintos puntos finales.
- **El trabajo escondido distorsiona la planificación.** Si la velocidad cuenta elementos que todavía necesitan pruebas y despliegue, los pronósticos son ficción.
- **La presión sobre la calidad llega a su punto máximo al final de una caja de tiempo.** Sin un estándar explícito, las pruebas y la documentación son lo primero que se recorta.
- **Las listas de verificación se pueden convertir en burocracia.** Una lista de treinta elementos que nadie lee es peor que cinco que todos respetan.
- **Las capacidades crecen con el tiempo.** Un equipo que todavía no puede desplegar de forma automática no puede incluir hoy «desplegado en producción», pero debería aspirar a ello.
- **Muchos equipos, un producto.** Cuando varios equipos contribuyen a una entrega, sus definiciones deben ser compatibles o la integración falla.

## Solución

Escribid, como equipo, los criterios que cada incremento debe cumplir, haced visible la lista y aplicadla a cada elemento sin excepción. El trabajo que no cumple la definición de terminado no está terminado: no se muestra, no se cuenta y no se entrega. Según la Guía de Scrum de 2020, un elemento que no cumple la definición de terminado no se puede entregar ni presentar en la Sprint Review, y vuelve al Product Backlog para considerarse en el futuro.

Los participantes son:

- **La definición de terminado**: una lista corta y específica de criterios, idealmente verificables, que aplica a todos los elementos de trabajo. Las entradas típicas cubren la revisión de código, las pruebas automatizadas, el análisis estático, la documentación, las verificaciones de seguridad y el despliegue a cierto entorno.
- **El equipo**: es dueño de la definición y la mantiene, y se exige cumplirla. Cuando una organización tiene una definición de terminado estándar, la Guía de Scrum la trata como el mínimo que los equipos deben seguir.
- **Criterios de aceptación**: condiciones por elemento que describen *qué* debe hacer una [Historia de usuario](../historia-de-usuario/) específica. La definición de terminado describe el *estándar de calidad* que aplica a cada elemento. Un elemento está terminado cuando cumple ambos.
- **Automatización**: las verificaciones del [Pipeline de despliegue](../pipeline-de-despliegue/) y de la [Integración continua](../integración-continua/) que hacen cumplir de forma mecánica todos los criterios posibles.
- **La retrospectiva**: el momento regular en el que el equipo fortalece la definición conforme crecen sus capacidades.

### En qué se distingue de sus vecinos

Los criterios de aceptación y los escenarios del [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/) son por historia; la definición de terminado es universal. Las puertas de calidad de un pipeline de despliegue son la *aplicación* automatizada de partes de una definición de terminado, pero la definición también cubre cosas que ningún pipeline verifica, como la revisión de la persona dueña de producto o un runbook actualizado. La [Revisión de código](../revisión-de-código/) por lo general es un elemento de la lista. Algunos equipos también mantienen una «definición de listo» que describe cuándo un elemento está lo bastante claro para empezar; esa gobierna la entrada al trabajo, mientras que la definición de terminado gobierna la salida.

## Estructura

```mermaid
flowchart LR
    S[Story with acceptance criteria] --> W[Work]
    W --> A{Acceptance criteria met?}
    A -- no --> W
    A -- yes --> D{Definition of Done met?}
    D -- no --> W
    D -- yes --> I[Part of the releasable increment]
    DoD[Shared Definition of Done] -. applies to every item .-> D
    CI[Pipeline checks] -. automate part of .-> D
```

Cada historia trae sus propios criterios de aceptación, pero pasa por la misma puerta de la definición de terminado. Las verificaciones automatizadas del pipeline satisfacen la mayoría de los criterios; unos cuantos siguen siendo juicios humanos. Solo los elementos que pasan ambas puertas se suman al incremento. Las flechas de retroalimentación vuelven al trabajo, nunca avanzan a «terminado con excepciones».

## Ejemplo

Una forma práctica de mantener honesta una definición de terminado es codificarla como datos y evaluar en el pipeline todo lo que se pueda. Este TypeScript expresa la definición del equipo de pagos como una lista de criterios con nombre, algunos automatizados y otros que requieren una aprobación humana registrada.

```typescript
interface ChangeEvidence {
  itemId: string;
  approvals: { reviewer: string; author: boolean }[];
  testResults: { passed: number; failed: number; skipped: number };
  lineCoveragePercent: number;
  changedFiles: string[];
  openApiChanged: boolean;
  docsUpdated: boolean;
  staticAnalysisErrors: number;
  highSeverityVulnerabilities: number;
  stagingDeploy?: { version: string; smokeTestsPassed: boolean };
  signOffs: Partial<Record<"product-owner" | "security", string>>; // role -> who signed
}

type Check = { kind: "automated"; test: (e: ChangeEvidence) => boolean } | { kind: "sign-off"; role: keyof ChangeEvidence["signOffs"] };

interface Criterion {
  id: string;
  description: string;
  check: Check;
  appliesTo?: (e: ChangeEvidence) => boolean; // default: every item
}

export const paymentsDefinitionOfDone: readonly Criterion[] = [
  {
    id: "peer-reviewed",
    description: "Reviewed and approved by at least one engineer other than the author",
    check: { kind: "automated", test: (e) => e.approvals.some((a) => !a.author) },
  },
  {
    id: "tests-green",
    description: "All automated tests pass, none skipped without a linked ticket",
    check: { kind: "automated", test: (e) => e.testResults.failed === 0 && e.testResults.skipped === 0 },
  },
  {
    id: "coverage",
    description: "Line coverage of changed modules is at least 80%",
    check: { kind: "automated", test: (e) => e.lineCoveragePercent >= 80 },
  },
  {
    id: "static-analysis",
    description: "No static analysis errors and no high-severity dependency vulnerabilities",
    check: { kind: "automated", test: (e) => e.staticAnalysisErrors === 0 && e.highSeverityVulnerabilities === 0 },
  },
  {
    id: "api-docs",
    description: "Public API reference updated when the OpenAPI contract changes",
    check: { kind: "automated", test: (e) => e.docsUpdated },
    appliesTo: (e) => e.openApiChanged,
  },
  {
    id: "on-staging",
    description: "Deployed to staging and smoke tests pass",
    check: { kind: "automated", test: (e) => e.stagingDeploy?.smokeTestsPassed === true },
  },
  {
    id: "security-review",
    description: "Security sign-off for changes touching card data handling",
    check: { kind: "sign-off", role: "security" },
    appliesTo: (e) => e.changedFiles.some((f) => f.startsWith("src/card-vault/")),
  },
  {
    id: "po-accepted",
    description: "Product owner has accepted the item against its acceptance criteria",
    check: { kind: "sign-off", role: "product-owner" },
  },
];

export interface DoneReport {
  itemId: string;
  done: boolean;
  unmet: { id: string; description: string }[];
}

export function evaluateDone(e: ChangeEvidence, dod: readonly Criterion[]): DoneReport {
  const unmet = dod
    .filter((c) => c.appliesTo?.(e) ?? true)
    .filter((c) => (c.check.kind === "automated" ? !c.check.test(e) : !e.signOffs[c.check.role]))
    .map(({ id, description }) => ({ id, description }));
  return { itemId: e.itemId, done: unmet.length === 0, unmet };
}
```

El pipeline llama a `evaluateDone` antes de que un elemento se pueda mover a «Done» en el panel, y publica el resultado en el pull request.

```typescript
const evidence: ChangeEvidence = {
  itemId: "PAY-482",
  approvals: [{ reviewer: "mira", author: false }],
  testResults: { passed: 412, failed: 0, skipped: 0 },
  lineCoveragePercent: 86.4,
  changedFiles: ["src/refunds/partial-refund.ts", "openapi/payments.yaml"],
  openApiChanged: true,
  docsUpdated: false,
  staticAnalysisErrors: 0,
  highSeverityVulnerabilities: 0,
  stagingDeploy: { version: "2026.12.11-3", smokeTestsPassed: true },
  signOffs: { "product-owner": "dana" },
};

const report = evaluateDone(evidence, paymentsDefinitionOfDone);
if (!report.done) {
  console.log(`${report.itemId} is not done:`);
  for (const u of report.unmet) console.log(`  - ${u.id}: ${u.description}`);
  process.exitCode = 1;
}
// PAY-482 is not done:
//   - api-docs: Public API reference updated when the OpenAPI contract changes
```

La funcionalidad de reembolso parcial funciona, la dueña de producto la aceptó y se ejecuta en staging. Todavía no está terminada, porque los integradores verían un cambio sin documentar. Esa es justo la brecha que pilló por sorpresa al equipo de pagos antes. El criterio de seguridad no aplica, porque no cambió ningún archivo de la bóveda de tarjetas. Mantener la definición en el control de versiones también le da al equipo una historia de cómo ha crecido su estándar de calidad.

## Cuándo usarlo

- Cualquier equipo que entregue software de forma incremental, donde «terminado» necesite significar «entregable» sin más trabajo escondido.
- Varios papeles (desarrolladores, testers, diseñadores, operaciones) contribuyen a cada elemento y cada uno puede suponer un punto final distinto.
- Varios equipos contribuyen a un producto y sus incrementos se deben integrar de forma limpia; necesitan una definición compartida o compatible.
- Los números de velocidad o rendimiento se usan para pronosticar, y deben contar solo el trabajo de verdad terminado.
- Las entregas se convirtieron en fases de estabilización, una señal de que el trabajo sin terminar se está amontonando.

## Cuándo no usarlo

- Como sustituto de los criterios de aceptación por elemento. La definición de terminado no dice nada de lo que debería hacer una funcionalidad en particular.
- Para trabajo desechable como un [Spike](../spike/), cuyo producto es conocimiento y no un incremento entregable; dale sus propios criterios de salida ligeros.
- Como una larga lista de cumplimiento impuesta desde fuera del equipo y nunca revisada. Una definición de la que nadie es dueño se marca sin más, no se respeta.
- Cuando agrupa aspiraciones que el equipo todavía no puede cumplir («desplegado en producción» sin acceso a producción). Entonces cada elemento falla, y la definición se ignora. Empieza con lo alcanzable y sube el estándar de forma deliberada.
- Como una puerta añadida solo al final de una entrega. Su valor viene de aplicarla a cada elemento conforme se termina.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Significado compartido y explícito de «terminado» entre los papeles | Requiere esfuerzo acordarla y mantenerla al día |
| Los informes de avance y los pronósticos reflejan trabajo entregable | Los elementos tardan más en terminarse, al menos al principio, porque el trabajo escondido ahora es visible |
| Evita que el trabajo sin terminar se amontone en crisis de entrega | Se puede convertir en un ritual de marcar casillas si los criterios son vagos o no se hacen cumplir |
| La calidad se mantiene constante incluso bajo la presión de la caja de tiempo | Una definición única para todo puede ser pesada para cambios triviales |
| Fomenta la automatización de las verificaciones repetibles | Las definiciones de toda la organización pueden chocar con el contexto de un equipo |

La tensión central está entre el rigor y lo práctico. Una definición fuerte hace fiable cada incremento, pero cada criterio cuesta tiempo en cada elemento, y una lista demasiado ambiciosa se desmorona en excepciones. Una definición débil es fácil de cumplir y deja el trabajo escondido en su lugar. La salida es tratar la definición como un acuerdo vivo: empieza con criterios que el equipo pueda cumplir con honestidad en cada elemento, automatízalos para que cuesten poco y añade un criterio más fuerte a la vez en las retrospectivas conforme crecen las capacidades. Aplicada así, una cadencia de [Tiempo acotado](../tiempo-acotado/) hace ceder el alcance, nunca el estándar.

## Notas de implementación

- **Mantenla corta y verificable.** De cinco a diez criterios específicos le ganan a una página de aspiraciones. «Pruebas escritas» es vago; «todas las pruebas pasan, ninguna omitida» es verificable.
- **Automatiza lo que puedas.** Deja que el pipeline haga cumplir las pruebas, el análisis, los umbrales de cobertura y el despliegue; reserva las aprobaciones humanas para los juicios genuinos.
- **Hazla visible.** Ponla en el panel, en el repositorio y en la plantilla de pull request.
- **Usa los criterios condicionales con moderación.** Reglas como «revisión de seguridad cuando cambie código que gestiona tarjetas» son útiles, pero demasiadas condiciones hacen difícil razonar sobre la definición.
- **Nunca marques algo como parcialmente terminado.** Un elemento que no cumple la definición vuelve al trabajo o al backlog; no lo cuentes con una nota al pie.
- **Revísala en las retrospectivas.** Subir el estándar, por ejemplo de «desplegado en staging» a «desplegado en producción detrás de un indicador», es señal de un equipo que madura.
- **Alinéala entre equipos.** Cuando varios equipos comparten un producto, acordad una definición común, y dejad que los equipos añadan encima criterios locales más estrictos.
- **Combínala con límites de flujo.** Con un [Límite de trabajo en curso](../límite-de-trabajo-en-curso/), solo los elementos que cumplen la definición liberan un espacio, lo que evita que el trabajo «casi terminado» se esconda fuera del límite.

## Patrones relacionados

- [Historia de usuario](../historia-de-usuario/): lleva los criterios de aceptación específicos del elemento que acompañan a la definición de terminado.
- [Pipeline de despliegue](../pipeline-de-despliegue/): automatiza y hace cumplir buena parte de la definición.
- [Integración continua](../integración-continua/): hace de «integrado y probado» un criterio que se verifica en cada commit.
- [Revisión de código](../revisión-de-código/): una entrada casi universal de la lista.
- [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/): expresa los criterios de aceptación como escenarios ejecutables.
- [Prueba de humo](../prueba-de-humo/): un criterio común para «desplegado y funcionando» en un entorno.
- [Tiempo acotado](../tiempo-acotado/): fija el tiempo y hace ceder el alcance, con la definición de terminado manteniendo constante la calidad.
- [Límite de trabajo en curso](../límite-de-trabajo-en-curso/): usa la definición para decidir cuándo un elemento sale del sistema.

## Referencias y lecturas adicionales

- Ken Schwaber y Jeff Sutherland, *The Scrum Guide*, 2020. Define la definición de terminado como el compromiso del Incremento. <https://scrumguides.org/scrum-guide.html>
- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009.
- Ken Schwaber, *Agile Project Management with Scrum*, Microsoft Press, 2004.
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010.
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018.
- Agile Alliance, «Definition of Done», Agile Glossary. <https://agilealliance.org/glossary/definition-of-done/>
- Martin Fowler, «TechnicalDebt», martinfowler.com. <https://martinfowler.com/bliki/TechnicalDebt.html>
- Wikipedia, «Scrum (project management)». <https://en.wikipedia.org/wiki/Scrum_(project_management)>
