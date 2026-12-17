---
title: Revisión de código
slug: revisión-de-código
category: organizational
kind: pattern
summary: Haz que alguien distinto del autor examine cada cambio antes de fusionarlo, para encontrar defectos, compartir conocimiento y mantener coherente el código.
aliases:
  - Revisión por pares
  - Revisión de código moderna
  - Revisión de pull requests
  - Code Review
  - Peer Review
  - Modern Code Review
  - Pull Request Review
tags:
  - code-quality
  - collaboration
  - knowledge-sharing
  - version-control
related:
  - programación-en-pareja
  - programación-en-grupo
  - propiedad-colectiva-del-código
  - integración-continua
  - desarrollo-basado-en-el-tronco
  - rama-de-funcionalidad-de-larga-vida
  - discusión-del-cobertizo-para-bicicletas
  - registro-de-decisiones-de-arquitectura
---
# Revisión de código

## Resumen

La revisión de código es la práctica de que una o más personas distintas del autor lean un cambio y lo aprueben, o pidan mejoras, antes de que pase a formar parte del código compartido. Empezó como una inspección formal basada en reuniones y hoy por lo general es una revisión ligera, asíncrona y apoyada en herramientas de un pull request o una lista de cambios. Su objetivo declarado es encontrar defectos; en la práctica, sus mayores beneficios son compartir conocimiento, mantener la consistencia y detectar los problemas de diseño antes de que se propaguen.

## También conocido como

Revisión por pares (Peer Review), revisión de código moderna (Modern Code Review, el término de investigación para la revisión ligera apoyada en herramientas), revisión de pull requests (Pull Request Review) y, para la variante formal, [inspección de software](https://en.wikipedia.org/wiki/Software_inspection) o inspección de Fagan.

## Intención

Poner un segundo par de ojos sobre cada cambio antes de integrarlo, para que los defectos, el código poco claro y la deriva del diseño se detecten pronto y el conocimiento de cada cambio se comparta con al menos otra persona.

## Problema

Un equipo de pagos de ocho personas fusiona directamente a la rama principal después de sus propias pruebas. En seis meses, tres incidentes se rastrean a cambios que cualquier colega habría cuestionado: una ruta de reembolso que usaba aritmética de coma flotante para el dinero, un bucle de reintentos sin límite y una migración de base de datos que bloqueó una tabla grande en horario de oficina. Mientras tanto, el código derivó en tres estilos distintos de gestión de errores, dos clientes HTTP y un módulo que solo entiende su autor. Cuando ese autor se va a otro equipo, nadie puede cambiar con confianza la lógica de liquidación.

Ninguno de estos problemas requería genialidad para detectarse. Cada uno solo requería que alguien distinto del autor viera el cambio e hiciera una pregunta antes de entregarlo. El proceso del equipo no les daba un momento en el que eso ocurriera, ni un lugar compartido donde se discutieran y se hicieran cumplir las convenciones.

## Contexto y fuerzas

- **Los autores no ven sus propios supuestos.** Lees lo que quisiste escribir, no lo que escribiste.
- **Los defectos son más baratos de corregir pronto.** Un bug encontrado en la revisión cuesta minutos; el mismo bug en producción cuesta un incidente.
- **La revisión lleva tiempo y atención.** Quienes revisan tienen su propio trabajo, y esperar la revisión añade tiempo de entrega.
- **Los cambios grandes vencen a quienes revisan.** La atención cae rápido conforme crece un diff, y los cambios enormes se aprueban sin leerse.
- **La revisión se puede convertir en control de acceso.** Quienes revisan pueden bloquear por gusto, y los autores pueden sentirse juzgados en lugar de ayudados.
- **Las herramientas y la automatización pueden cargar parte del peso.** El formato, el linting y la verificación de tipos no necesitan ojos humanos.

## Solución

Antes de fusionar un cambio, al menos una persona cualificada distinta del autor lo revisa, y la fusión queda bloqueada hasta que lo aprueba. Mantén los cambios pequeños, automatiza todo lo mecánico y centra la revisión humana en la corrección, el diseño, la legibilidad y las pruebas.

Los participantes son:

- **Autor**: prepara un cambio pequeño y autocontenido con una descripción clara de qué hace y por qué, y primero lo revisa él mismo.
- **Revisor**: lee el cambio, lo ejecuta si hace falta, hace preguntas, sugiere mejoras y aprueba cuando el cambio mejora la salud general del código, aunque no sea perfecto.
- **Dueños del código**: personas o equipos responsables de un área, que deben estar entre quienes revisan los cambios ahí. El archivo CODEOWNERS de GitHub y los plugins de dueños de Gerrit codifican esto.
- **Herramienta de revisión**: GitHub, GitLab, [Gerrit](https://en.wikipedia.org/wiki/Gerrit_(software)), herramientas al estilo de Phabricator o similares, que muestran el diff, guardan la discusión y registran la aprobación.
- **Automatización**: la [Integración continua](../integración-continua/), los linters, los formateadores, los verificadores de tipos y el [análisis estático de programas](https://en.wikipedia.org/wiki/Static_program_analysis), que se ejecutan antes de la revisión humana para que quienes revisan no gasten atención en problemas mecánicos.

La práctica moderna desciende de las inspecciones de Michael Fagan en IBM en los años setenta, que usaban reuniones formales, papeles definidos (moderador, lector, autor, inspectores) y listas de verificación. Funcionaban, pero eran caras. La revisión ligera apoyada en herramientas conservó la idea central (alguien más lee el cambio) y quitó la reunión. El estudio de 2013 de Alberto Bacchelli y Christian Bird en Microsoft encontró que aunque los desarrolladores mencionan encontrar defectos como su motivación principal, una gran parte de los comentarios de revisión tratan en cambio de mejoras al código, del entendimiento y de la transferencia de conocimiento.

La revisión de código es asíncrona y ocurre después de escribir el código. La [Programación en pareja](../programación-en-pareja/) y la [Programación en grupo](../programación-en-grupo/) son alternativas síncronas que revisan mientras se escribe el código. Muchos equipos las combinan: los cambios hechos en pareja reciben una revisión más ligera o ninguna, y los cambios individuales reciben una revisión completa.

## Estructura

```mermaid
sequenceDiagram
    participant A as Author
    participant CI as CI checks
    participant R as Reviewer (code owner)
    participant M as Main branch
    A->>CI: push small change
    CI-->>A: lint, types, tests pass
    A->>R: request review with description
    R-->>A: questions and suggestions
    A->>CI: push fixes
    CI-->>R: checks pass again
    R-->>A: approve this revision
    A->>M: merge
```

El autor sube un cambio y la automatización lo verifica primero. Un revisor dueño del código afectado lo lee y comenta. El autor responde con correcciones, que vuelven a ejecutar las verificaciones. La aprobación se aplica a una revisión específica; si el autor vuelve a subir algo después de la aprobación, muchos equipos exigen una nueva mirada. Solo entonces el cambio llega a la rama principal.

## Ejemplo

La mayor parte de la política de revisión vive en la configuración de una plataforma de alojamiento, pero vale la pena entender las reglas con precisión, y muchos equipos añaden una verificación propia para las reglas que le faltan a la plataforma. El TypeScript de abajo evalúa un pull request contra una política de revisión: dueños de código requeridos por ruta (con «gana la última regla que coincide», la misma precedencia que usa GitHub para CODEOWNERS), un número mínimo de aprobaciones, sin autoaprobación, aprobaciones invalidadas por commits nuevos y una advertencia de tamaño que empuja a los autores hacia cambios más pequeños.

```typescript
interface OwnershipRule {
  pattern: string;          // path prefix, for example "services/payments/"
  owners: readonly string[];
}

interface Review {
  reviewer: string;
  state: "approved" | "changes_requested" | "commented";
  commitSha: string;        // revision the reviewer saw
  teams: readonly string[];
}

interface PullRequest {
  author: string;
  headSha: string;
  changedFiles: readonly { path: string; additions: number; deletions: number }[];
  reviews: readonly Review[];
}

interface ReviewPolicy {
  minApprovals: number;
  dismissStaleApprovals: boolean;
  maxChangedLinesBeforeWarning: number;
}

interface PolicyResult {
  mergeable: boolean;
  missingOwners: string[];
  blockingReviewers: string[];
  validApprovals: string[];
  warnings: string[];
}

function ownersFor(path: string, rules: readonly OwnershipRule[]): readonly string[] {
  let owners: readonly string[] = [];
  for (const rule of rules) if (path.startsWith(rule.pattern)) owners = rule.owners; // last match wins
  return owners;
}

export function evaluate(pr: PullRequest, rules: readonly OwnershipRule[], policy: ReviewPolicy): PolicyResult {
  const latestByReviewer = new Map<string, Review>();
  for (const review of pr.reviews) {
    if (review.reviewer === pr.author) continue; // authors cannot approve their own change
    if (review.state !== "commented") latestByReviewer.set(review.reviewer, review);
  }

  const approvals = [...latestByReviewer.values()].filter(
    (r) => r.state === "approved" && (!policy.dismissStaleApprovals || r.commitSha === pr.headSha),
  );
  const blocking = [...latestByReviewer.values()].filter((r) => r.state === "changes_requested");

  const requiredOwners = new Set(pr.changedFiles.flatMap((f) => ownersFor(f.path, rules)));
  const satisfied = (owner: string) =>
    approvals.some((r) => r.reviewer === owner || r.teams.includes(owner));
  const missingOwners = [...requiredOwners].filter((o) => !satisfied(o));

  const warnings: string[] = [];
  const changedLines = pr.changedFiles.reduce((sum, f) => sum + f.additions + f.deletions, 0);
  if (changedLines > policy.maxChangedLinesBeforeWarning) {
    warnings.push(`${changedLines} changed lines; consider splitting so reviewers can read it carefully`);
  }
  const stale = [...latestByReviewer.values()].filter((r) => r.state === "approved" && r.commitSha !== pr.headSha);
  if (policy.dismissStaleApprovals && stale.length > 0) {
    warnings.push(`approvals from ${stale.map((r) => r.reviewer).join(", ")} predate the latest commit`);
  }

  return {
    mergeable: approvals.length >= policy.minApprovals && missingOwners.length === 0 && blocking.length === 0,
    missingOwners,
    blockingReviewers: blocking.map((r) => r.reviewer),
    validApprovals: approvals.map((r) => r.reviewer),
    warnings,
  };
}
```

Un pull request del equipo de pagos, ejecutado como una verificación de estado requerida:

```typescript
const rules: OwnershipRule[] = [
  { pattern: "", owners: ["@acme/backend"] },
  { pattern: "services/payments/", owners: ["@acme/payments"] },
  { pattern: "db/migrations/", owners: ["@acme/payments", "@acme/dba"] },
];

const pr: PullRequest = {
  author: "lucia",
  headSha: "c3f9e1a",
  changedFiles: [
    { path: "services/payments/refunds.ts", additions: 84, deletions: 12 },
    { path: "services/payments/refunds.test.ts", additions: 120, deletions: 0 },
    { path: "db/migrations/0042_add_refund_reason.sql", additions: 6, deletions: 0 },
  ],
  reviews: [
    { reviewer: "lucia", state: "approved", commitSha: "c3f9e1a", teams: ["@acme/payments"] },
    { reviewer: "dev", state: "approved", commitSha: "a71b0d2", teams: ["@acme/payments"] },
    { reviewer: "noor", state: "approved", commitSha: "c3f9e1a", teams: ["@acme/payments", "@acme/backend"] },
  ],
};

const result = evaluate(pr, rules, { minApprovals: 2, dismissStaleApprovals: true, maxChangedLinesBeforeWarning: 400 });
console.log(result);
// {
//   mergeable: false,
//   missingOwners: ["@acme/dba"],
//   blockingReviewers: [],
//   validApprovals: ["noor"],
//   warnings: ["approvals from dev predate the latest commit"]
// }
```

La aprobación propia de Lucia se ignora. Dev aprobó una revisión anterior, así que después de que Lucia volvió a subir cambios esa aprobación ya no cuenta. La aprobación de Noor satisface a los dueños de pagos, pero la migración también necesita a un revisor de bases de datos. Justo la migración que bloqueó una tabla en la historia del problema ahora no se puede fusionar sin la persona con más probabilidad de detectarlo. Fíjate en que 222 líneas cambiadas están por debajo del umbral de advertencia; mantener los cambios así de pequeños es lo que hace posible una revisión cuidadosa.

## Cuándo usarlo

- Más de una persona trabaja en el código, y nadie está programando en pareja o en grupo cada cambio.
- Los cambios tocan áreas de alto riesgo: dinero, seguridad, migraciones de datos, concurrencia, APIs públicas.
- Quieres que el conocimiento de cada cambio viva en al menos dos cabezas, y que las convenciones se discutan en contexto.
- La regulación o los contratos exigen evidencia de que los cambios se revisaron, como los controles de separación de funciones.
- Proyectos de código abierto o de [Inner source](../inner-source/) en los que personas fuera del equipo dueño proponen cambios.

## Cuándo no usarlo

- El cambio se escribió en pareja o en grupo. Ya lo revisó al menos otra persona en tiempo real; una revisión asíncrona extra sobre todo añade retraso. Muchos equipos hacen de esto una excepción explícita.
- Como sustituto de la automatización. Si quienes revisan gastan su tiempo en el formato, el orden de las importaciones o los errores de tipos, añade herramientas.
- Como la discusión principal del diseño. Proponer una arquitectura en un pull request de 2000 líneas desperdicia el tiempo del autor y del revisor; acordad primero el enfoque con un boceto de diseño, un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/) o un [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/).
- Para cambios triviales y de bajo riesgo en un equipo de alta confianza que practica «ship, show, ask» (entrega, muestra, pregunta): algunos cambios se pueden fusionar y mostrar después, o fusionar sin revisión alguna.
- Cuando el tiempo de respuesta de la revisión se mide en días y nadie lo va a corregir. Una puerta de revisión lenta empuja a los equipos hacia lotes grandes y hacia hábitos de [Rama de funcionalidad de larga vida](../rama-de-funcionalidad-de-larga-vida/) que cuestan más de lo que la revisión ahorra.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detecta defectos, patrones arriesgados y código poco claro antes de fusionar | Añade tiempo de espera a cada cambio |
| Difunde el conocimiento de cada cambio a al menos una persona más | Los cambios grandes reciben una revisión superficial y una falsa confianza |
| Mantiene consistentes las convenciones y el diseño en todo el código | Se puede convertir en control de acceso, detallismo excesivo o [Discusión del cobertizo para bicicletas](../discusión-del-cobertizo-para-bicicletas/) |
| Crea un registro auditable de quién revisó qué | La carga de revisión se concentra en unas cuantas personas sénior |
| Acompaña en contexto a los desarrolladores con menos experiencia | Encuentra tarde los problemas de diseño, después de escribir el código |

La tensión central está entre la minuciosidad y el flujo. Cada revisión es una cola, y cuanto más larga la cola, más grandes son los lotes que crean los autores para amortizar la espera, lo que hace más superficial cada revisión. Las prácticas publicadas de Google resuelven esto pidiendo a quienes revisan que respondan en un día hábil como máximo y que aprueben los cambios que mejoran la salud general del código aunque no sean perfectos, y el estudio de caso de 2018 de Sadowski y sus colegas describe revisiones de cambios mayormente pequeños completadas en cuestión de horas. Mantén los cambios pequeños, revisa rápido, automatiza las partes mecánicas y mueve antes la discusión del diseño, y la revisión se convierte en un bucle de retroalimentación rápido en lugar de una puerta.

## Notas de implementación

- **Mantén los cambios pequeños.** Unos cuantos cientos de líneas cambiadas es un techo práctico común. Separa las refactorizaciones de los cambios de comportamiento, y apila los cambios dependientes.
- **Escribe una descripción.** Di qué cambió, por qué y cómo se probó. Enlaza el ticket o el registro de decisión. Quienes revisan leen primero la descripción.
- **Automatiza primero.** Los formateadores, los linters, las verificaciones de tipos y las pruebas se ejecutan antes de la revisión. No les pidas a las personas que hagan lo que una máquina hace mejor.
- **Fija una expectativa de tiempo de respuesta.** Empieza las revisiones en horas, no en días. Trata las solicitudes de revisión con más prioridad que empezar trabajo nuevo.
- **Separa lo que se debe corregir de las sugerencias.** Antepón «nit:» u «opcional:» a los comentarios opcionales para que el autor sepa qué bloquea la fusión.
- **Sé amable y específico.** Comenta sobre el código, no sobre la persona. Explica por qué, y propón una alternativa cuando puedas.
- **Reparte la carga.** Rota a quienes revisan y usa dueños de código a nivel de equipo para que la revisión no dependa de una sola persona sénior, lo que además construye la [Propiedad colectiva del código](../propiedad-colectiva-del-código/).
- **Decide sobre las aprobaciones antiguas.** Exigir una nueva aprobación después de commits nuevos es más seguro; permitir correcciones pequeñas posteriores sin ella es más rápido. Elige de forma explícita.
- **Revisa las pruebas con la misma seriedad que el código.** Las pruebas faltantes o débiles son lo más común por lo que vale la pena bloquear.

## Usos conocidos

- El proceso de inspección de Michael Fagan en IBM, publicado en 1976, es el origen de la revisión de código sistemática.
- Google exige la revisión de prácticamente cada cambio a su repositorio principal y publica sus guías para revisores y autores como «Google Engineering Practices».
- El kernel de Linux revisa los parches en listas de correo, donde los mantenedores de cada subsistema aceptan o rechazan los cambios. El «given enough eyeballs, all bugs are shallow» (con suficientes ojos, todos los bugs son superficiales) de Eric Raymond, conocido como la [ley de Linus](https://en.wikipedia.org/wiki/Linus%27s_law), es el argumento del código abierto a favor de la revisión amplia.
- Los pull requests de GitHub con revisiones requeridas y CODEOWNERS, los merge requests de GitLab con reglas de aprobación y la votación por revisión de Gerrit son las implementaciones apoyadas en herramientas más comunes.

## Patrones relacionados

- [Programación en pareja](../programación-en-pareja/): revisión síncrona mientras se escribe; los cambios hechos en pareja a menudo necesitan poca o ninguna revisión posterior.
- [Programación en grupo](../programación-en-grupo/): revisión síncrona de todo el equipo que elimina la cola de revisión.
- [Propiedad colectiva del código](../propiedad-colectiva-del-código/): la revisión difunde el conocimiento que hace funcionar la propiedad compartida, y los dueños de código a nivel de equipo evitan los guardianes únicos.
- [Integración continua](../integración-continua/): las verificaciones automatizadas se ejecutan antes de la revisión humana y mantienen pequeñas las integraciones.
- [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/): combina con revisiones pequeñas y rápidas; las revisiones lentas alejan a los equipos de él.
- [Rama de funcionalidad de larga vida](../rama-de-funcionalidad-de-larga-vida/): el antipatrón que fomenta la revisión lenta y pesada.
- [Discusión del cobertizo para bicicletas](../discusión-del-cobertizo-para-bicicletas/): el modo de fallo de la revisión que gasta la atención en puntos triviales.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): saca las decisiones de diseño de los pull requests y las lleva a un registro revisable y duradero.

## Referencias y lecturas adicionales

- Michael E. Fagan, «Design and code inspections to reduce errors in program development», *IBM Systems Journal*, vol. 15, núm. 3, 1976. <https://doi.org/10.1147/sj.153.0182>
- Alberto Bacchelli y Christian Bird, «Expectations, Outcomes, and Challenges of Modern Code Review», *Proceedings of the 35th International Conference on Software Engineering (ICSE)*, IEEE, 2013. <https://doi.org/10.1109/ICSE.2013.6606617>
- Caitlin Sadowski, Emma Söderberg, Luke Church, Michal Sipko y Alberto Bacchelli, «Modern Code Review: A Case Study at Google», *Proceedings of the 40th International Conference on Software Engineering: Software Engineering in Practice (ICSE-SEIP)*, ACM, 2018. <https://doi.org/10.1145/3183519.3183525>
- Google, «Google Engineering Practices Documentation: Code Review». <https://google.github.io/eng-practices/review/>
- Jason Cohen, *Best Kept Secrets of Peer Code Review*, SmartBear Software, 2006.
- Rouan Wilsenach, «Ship / Show / Ask», martinfowler.com, 2021. <https://martinfowler.com/articles/ship-show-ask.html>
- Documentación de GitHub, «About code owners». <https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners>
- Eric S. Raymond, *The Cathedral and the Bazaar*, O'Reilly Media, 1999.
- Wikipedia, «Code review». <https://en.wikipedia.org/wiki/Code_review>
