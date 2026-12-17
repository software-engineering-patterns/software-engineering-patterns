---
title: Registro de decisiones de arquitectura
slug: registro-de-decisiones-de-arquitectura
category: organizational
kind: pattern
summary: Un documento corto, numerado e inmutable que registra una decisión de arquitectura significativa junto con su contexto y sus consecuencias.
aliases:
  - Registro ligero de decisiones de arquitectura
  - Registro de decisiones
  - Architecture Decision Record
  - ADR
  - Lightweight Architecture Decision Record
  - Decision Log
tags:
  - architecture
  - documentation
  - decision-making
  - knowledge-sharing
related:
  - proceso-de-solicitud-de-comentarios
  - función-de-aptitud-de-arquitectura
  - el-arquitecto-también-implementa
  - revisión-de-código
  - ley-de-conway
  - flujo-de-lava
  - parálisis-por-análisis
---
# Registro de decisiones de arquitectura

## Resumen

Un registro de decisiones de arquitectura (ADR, Architecture Decision Record) es un archivo de texto corto que recoge una decisión significativa para la arquitectura: el contexto que la forzó, la elección hecha y las consecuencias que se siguen. Los ADR se numeran, se guardan en el control de versiones junto al código y nunca se reescriben una vez aceptados; en su lugar, una decisión posterior sustituye a una anterior. Juntos forman un registro de decisiones que explica por qué el sistema es como es.

## También conocido como

ADR, registro ligero de decisiones de arquitectura (Lightweight Architecture Decision Record), registro de decisiones (Decision Log, para la colección). Michael Nygard le dio nombre al formato en su publicación de 2011 «Documenting Architecture Decisions».

## Intención

Conservar el razonamiento detrás de las decisiones de diseño significativas para que los futuros desarrolladores puedan entenderlas, respetarlas o revisarlas de forma deliberada, sin tener que depender de la memoria de quien haya estado en la sala.

## Problema

Un equipo de pagos recibe a un ingeniero nuevo, Sam. En su primera semana Sam nota que el servicio de libro mayor escribe cada cambio de saldo como un evento de solo anexado en lugar de actualizar una columna de saldo. Parece demasiado complicado. También descubre que el servicio habla con el sistema de fraude mediante una cola de mensajes, aunque una llamada HTTP síncrona sería más sencilla, y que todos los importes de dinero son enteros en unidades menores en lugar de decimales.

Sam enfrenta una decisión que enfrenta cada desarrollador en un código antiguo. Puede aceptar estas decisiones a ciegas, lo que significa que no podrá saber cuándo dejan de ser correctas. O puede cambiarlas, con el riesgo de deshacer algo que se hizo por una razón que nadie anotó. Pregunta por ahí. La persona que eligió el event sourcing se fue hace dos años. Alguien recuerda «algo de auditoría». La página de la wiki sobre la integración con fraude describe un diseño que se abandonó antes del lanzamiento.

El equipo pasa una semana redescubriendo un requisito regulatorio de una pista de auditoría inmutable que el diseño original había resuelto a la perfección. Las decisiones no tenían nada de malo. Lo que faltaba era su razonamiento, recogido cerca del código, en una forma que perdurara.

## Contexto y fuerzas

- **Las decisiones sobreviven a quienes las toman.** Las personas cambian de equipo; el código que moldearon se queda.
- **El contexto es lo que hace correcta una decisión.** La misma elección puede ser sabia bajo un conjunto de restricciones y tonta bajo otro, así que las restricciones se tienen que registrar junto a ella.
- **Los documentos grandes se pudren.** Los documentos de arquitectura exhaustivos son caros de escribir y rara vez se mantienen al día.
- **Los desarrolladores leen código, no wikis.** La documentación guardada lejos del código se descubre tarde o nunca.
- **Las decisiones cambian.** Necesitas una forma de revisarlas sin borrar la historia.
- **Escribir lleva tiempo.** Un formato que se siente pesado se va a omitir bajo presión.

## Solución

Para cada [decisión significativa para la arquitectura](https://en.wikipedia.org/wiki/Architectural_decision), escribe un archivo markdown corto y súbelo al repositorio, por lo general en `docs/adr/` o `docs/decisions/`. Numera los archivos de forma secuencial. La plantilla original de Nygard tiene cinco partes:

- **Título**: una frase nominal corta, como «Usar event sourcing para el libro mayor».
- **Estado**: propuesto, aceptado, deprecado o sustituido (con un enlace al registro que lo sustituye).
- **Contexto**: las fuerzas en juego, incluidas las restricciones técnicas, regulatorias y organizacionales, escritas de forma neutral.
- **Decisión**: lo que el equipo va a hacer, en voz activa («Vamos a ...»).
- **Consecuencias**: lo que resulta más fácil y más difícil como resultado, incluidas las desventajas.

Una vez aceptado un registro, trátalo como inmutable. Si la decisión cambia, escribe un ADR nuevo que sustituya al antiguo, y actualiza solo la línea de estado del antiguo. La colección se lee entonces como el cuaderno de bitácora de un barco: puedes rastrear cómo evolucionó la arquitectura y por qué.

Los participantes son:

- **Registro de decisión**: un archivo por decisión, lo bastante corto para leerse en unos minutos.
- **Registro de decisiones**: la colección numerada, por lo general con un índice.
- **Autor**: la persona o la pareja que propone la decisión; a menudo quien está haciendo el trabajo, no solo un arquitecto.
- **Revisores**: las personas afectadas, que comentan mediante el mismo flujo de [Revisión de código](../revisión-de-código/) que usa el equipo para el código.

Varias plantillas han crecido a partir de la original de Nygard. MADR (Markdown Any Decision Records) añade de forma explícita las opciones consideradas y los factores de decisión. Otras añaden una fecha, quiénes decidieron y enlaces a registros relacionados. Elige una y mantenla corta.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Proposed: author opens pull request
    Proposed --> Accepted: reviewers agree, PR merged
    Proposed --> Rejected: team declines
    Accepted --> Deprecated: no longer relevant
    Accepted --> Superseded: newer ADR replaces it
    Superseded --> [*]
    Deprecated --> [*]
    Rejected --> [*]
```

Un ADR empieza como una propuesta en un pull request. Fusionarlo con el estado Aceptado lo convierte en parte del registro. Más adelante, un ADR nuevo puede sustituirlo; el antiguo se queda en su lugar, marcado como Sustituido y con un enlace hacia adelante. Vale la pena conservar también las propuestas rechazadas, porque responden la pregunta recurrente «¿alguien consideró X?».

## Ejemplo

Un registro típico tiene este aspecto:

```markdown
# 7. Store monetary amounts as integer minor units

Date: 2026-03-04

## Status

Accepted

## Context

We handle EUR, USD, and JPY. Floating-point arithmetic produced rounding
errors in refund calculations (incident 2026-02-17). Our database and
the card processor both accept integer minor units.

## Decision

We will represent every monetary amount as an integer number of minor
units plus an ISO 4217 currency code. We will not use floating-point
types for money anywhere in the ledger or its APIs.

## Consequences

Arithmetic is exact. Each currency's minor-unit exponent must be known
(JPY has none). Display code must format amounts explicitly. Existing
API clients sending decimals need a migration window.
```

Los equipos por lo general añaden herramientas pequeñas para que crear y sustituir registros sea trivial. Esta herramienta de línea de comandos en TypeScript crea el siguiente ADR numerado y marca uno anterior como sustituido, manteniendo los enlaces en ambas direcciones.

```typescript
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const ADR_DIR = "docs/adr";

interface AdrFile {
  number: number;
  fileName: string;
}

function slugify(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function listAdrs(): Promise<AdrFile[]> {
  await mkdir(ADR_DIR, { recursive: true });
  const names = await readdir(ADR_DIR);
  return names
    .map((fileName) => ({ fileName, match: /^(\d{4})-.*\.md$/.exec(fileName) }))
    .filter((f): f is { fileName: string; match: RegExpExecArray } => f.match !== null)
    .map(({ fileName, match }) => ({ number: Number(match[1]), fileName }))
    .sort((a, b) => a.number - b.number);
}

function template(n: number, title: string, supersedes?: AdrFile): string {
  const today = new Date().toISOString().slice(0, 10);
  const link = supersedes ? `\n\nSupersedes [ADR ${supersedes.number}](${supersedes.fileName})` : "";
  return [
    `# ${n}. ${title}`,
    `Date: ${today}`,
    `## Status\n\nProposed${link}`,
    "## Context\n\nTODO: the forces at play.",
    "## Decision\n\nWe will ...",
    "## Consequences\n\nTODO: what becomes easier and harder.",
  ].join("\n\n") + "\n";
}

async function markSuperseded(old: AdrFile, replacement: AdrFile): Promise<void> {
  const file = path.join(ADR_DIR, old.fileName);
  const text = await readFile(file, "utf8");
  const updated = text.replace(
    /## Status\n\n[^\n]+/,
    `## Status\n\nSuperseded by [ADR ${replacement.number}](${replacement.fileName})`,
  );
  if (updated === text) throw new Error(`No status section found in ${old.fileName}`);
  await writeFile(file, updated);
}

export async function newAdr(title: string, supersedesNumber?: number): Promise<string> {
  const existing = await listAdrs();
  const n = (existing.at(-1)?.number ?? 0) + 1;
  const created: AdrFile = { number: n, fileName: `${String(n).padStart(4, "0")}-${slugify(title)}.md` };

  const old = supersedesNumber === undefined ? undefined : existing.find((a) => a.number === supersedesNumber);
  if (supersedesNumber !== undefined && !old) throw new Error(`ADR ${supersedesNumber} does not exist`);

  await writeFile(path.join(ADR_DIR, created.fileName), template(n, title, old));
  if (old) await markSuperseded(old, created);
  return created.fileName;
}

// Usage: npx tsx adr.ts "Publish ledger events through a transactional outbox" 3
const [title, supersedes] = process.argv.slice(2);
if (!title) {
  console.error('Usage: adr "<title>" [supersedes-number]');
  process.exit(1);
}
console.log(await newAdr(title, supersedes ? Number(supersedes) : undefined));
```

La herramienta hace tres cosas que importan: nunca reutiliza un número, nunca borra ni reescribe el cuerpo de un registro aceptado, y mantiene bidireccionales los enlaces de sustitución para que quien llegue a un registro antiguo sea enviado al actual.

## Cuándo usarlo

- Una decisión es difícil de revertir: una base de datos, un estilo de mensajería, una frontera de servicio, un esquema de autenticación, una convención de API pública.
- El equipo sigue discutiendo la misma pregunta una y otra vez, o los recién llegados siguen preguntando «¿por qué está así?».
- Las personas rotan entre equipos a menudo, o el sistema lo van a mantener personas que no lo construyeron.
- Necesitas una pista de auditoría del razonamiento de diseño para el cumplimiento o para una revisión de seguridad.
- Una decisión se tomó mediante un [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/) y quieres un registro conciso y duradero del resultado.

## Cuándo no usarlo

- La elección es local y fácil de revertir, como el nombre de una función auxiliar o una biblioteca usada dentro de un módulo. Un comentario en el código basta.
- La decisión ya está codificada y explicada por un estándar ampliamente entendido o por un valor predeterminado del framework que el equipo simplemente sigue.
- El equipo escribiría ADR solo para cumplir con una lista de verificación del proceso, produciendo texto repetitivo que nadie lee. Corrige primero el incentivo.
- Todavía estás explorando y no has decidido nada. Haz primero un [Spike](../spike/); registra la decisión cuando haya una.
- La «decisión» es en realidad una larga discusión de diseño con muchas preguntas abiertas. Usa un RFC o un documento de diseño para la discusión, y después destila un ADR.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Barato de escribir: una página, texto plano, en el repositorio | Solo es tan bueno como la disciplina para escribirlos en el momento de decidir |
| Vive junto al código y se versiona con él | Los ADR retroactivos reconstruyen el contexto de forma imperfecta |
| La historia se conserva mediante la sustitución, no se sobrescribe | Un registro largo se hace difícil de navegar sin un índice o etiquetas |
| Les da a los recién llegados y a los futuros mantenedores el «por qué» | Se puede volver burocrático si cada elección pequeña requiere uno |
| Hace revisables las decisiones mediante pull requests normales | Registra el razonamiento, no el cumplimiento; el código se puede alejar de la decisión |

La tensión central está entre registrar y lo que cuesta hacerlo. Registra muy poco y pierdes el razonamiento; registra demasiado y nadie lee los registros, o el equipo deja de escribirlos. El punto ideal son las decisiones caras de revertir o que probablemente se van a cuestionar. Y como un ADR solo describe la intención, empareja los importantes con una [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/) que verifique que el código todavía los respeta.

## Notas de implementación

- **Escríbelo cuando decidas.** El contexto está más fresco en el momento de la decisión. Los registros retroactivos de decisiones heredadas importantes igual valen la pena, pero márcalos como tales.
- **Sé honesto con las consecuencias.** Las consecuencias negativas son la parte más valiosa. Un registro que solo lista beneficios se lee como publicidad y no inspirará confianza.
- **Revisa los ADR como pull requests.** Estado Propuesto mientras el PR está abierto, Aceptado al fusionar. Esto reutiliza un flujo de trabajo que todos ya conocen.
- **Enlaza en ambos sentidos.** Los registros sustituidos apuntan hacia adelante; los registros nuevos apuntan hacia atrás. Enlaza los ADR desde el código que afectan cuando ayude, por ejemplo en el README de un módulo.
- **No edites la historia.** Corregir una errata está bien; cambiar lo que se decidió no. Para eso es la sustitución.
- **Acota el registro.** Un registro por repositorio o por sistema es lo usual. Las decisiones de toda la organización pueden vivir en un registro central a la que hacen referencia los registros de los equipos.
- **Evita las decisiones que se pudren.** Un código lleno de restos sin explicación es un [Flujo de lava](../flujo-de-lava/); los ADR facilitan distinguir qué es intencional y qué se puede quitar.

## Usos conocidos

- Michael Nygard introdujo el formato en Cognitect en 2011, y de ahí se difundió ampliamente.
- El Technology Radar de Thoughtworks puso los «registros ligeros de decisiones de arquitectura» en su anillo Adopt.
- El Azure Well-Architected Framework de Microsoft recomienda mantener un registro de decisiones de arquitectura.
- El equipo de ingeniería de Spotify ha escrito públicamente sobre cuándo escriben ADR sus equipos.
- Las herramientas abiertas incluyen `adr-tools` de Nat Pryce y la plantilla MADR mantenida por la comunidad de adr.github.io.

## Patrones relacionados

- [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/): la discusión antes de una decisión; un ADR es el registro conciso después de ella.
- [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/): convierte una decisión registrada en una verificación automatizada.
- [El arquitecto también implementa](../el-arquitecto-también-implementa/): los arquitectos que construyen tienden a escribir registros de decisiones más realistas.
- [Revisión de código](../revisión-de-código/): el mecanismo usual para proponer y aceptar los ADR.
- [Ley de Conway](../ley-de-conway/): muchas decisiones significativas tratan de fronteras que reflejan la estructura de los equipos, y merecen un registro.
- [Flujo de lava](../flujo-de-lava/): el antipatrón del código sobrante sin explicación que un registro de decisiones ayuda a prevenir.
- [Parálisis por análisis](../parálisis-por-análisis/): el modo de fallo cuando un equipo no puede comprometerse con ninguna decisión; un ADR corto con consecuencias explícitas ayuda a los equipos a comprometerse y seguir adelante.

## Referencias y lecturas adicionales

- Michael Nygard, «Documenting Architecture Decisions», blog de Cognitect, 2011. La descripción original. <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Sitio de la comunidad Architectural Decision Records, incluida la plantilla MADR. <https://adr.github.io/>
- Martin Fowler, «Architecture Decision Record», martinfowler.com. <https://martinfowler.com/bliki/ArchitectureDecisionRecord.html>
- Microsoft, «Maintain an architecture decision record (ADR)», Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record>
- Thoughtworks Technology Radar, «Lightweight Architecture Decision Records». <https://www.thoughtworks.com/radar/techniques/lightweight-architecture-decision-records>
- Spotify Engineering, «When Should I Write an Architecture Decision Record», 2020. <https://engineering.atspotify.com/2020/04/when-should-i-write-an-architecture-decision-record>
- Andrew Harmel-Law, «Scaling the Practice of Architecture, Conversationally», martinfowler.com, 2021. Usa los ADR dentro de un proceso de consejo. <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
- Nat Pryce, adr-tools. <https://github.com/npryce/adr-tools>
- Michael Keeling, *Design It! From Programmer to Software Architect*, Pragmatic Bookshelf, 2017. <https://pragprog.com/titles/mkdsa/design-it/>
- Wikipedia, «Architectural decision». <https://en.wikipedia.org/wiki/Architectural_decision>
