---
title: Spike
slug: spike
category: organizational
kind: pattern
summary: Dedica una cantidad de tiempo corta y fija a escribir código desechable para responder una pregunta específica, para que un trabajo arriesgado o imposible de estimar se convierta en algo que puedas planificar.
aliases:
  - Solución spike
  - Spike técnico
  - Spike de investigación
  - Spike Solution
  - Technical Spike
  - Research Spike
tags:
  - agile
  - extreme-programming
  - risk-reduction
  - estimation
related:
  - bala-trazadora
  - esqueleto-ambulante
  - tiempo-acotado
  - producto-mínimo-viable
  - registro-de-decisiones-de-arquitectura
  - parálisis-por-análisis
  - historia-de-usuario
---
# Spike

## Resumen

Un spike es un experimento pequeño y deliberadamente desechable: unas cuantas horas o días de código escrito solo para responder una pregunta que el equipo no puede responder pensando o leyendo. Tiene una pregunta precisa, un tiempo acotado fijo y un resultado escrito. El código se desecha; lo que conservas es el conocimiento, y por lo general una mejor estimación.

## También conocido como

Solución spike (Spike Solution, el término original de [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming)), spike técnico (Technical Spike), spike de investigación (Research Spike). Los equipos también distinguen los *spikes funcionales*, que exploran cómo interactuarían las personas usuarias con una funcionalidad, de los *spikes técnicos*, que exploran una tecnología o un diseño.

## Intención

Reducir de forma rápida y barata la incertidumbre sobre un enfoque técnico o funcional, para que el equipo pueda estimar, elegir un diseño o decidir no seguir adelante, sin comprometer código de producción con una idea no probada.

## Problema

A tu equipo le piden que los clientes puedan subir un CSV de hasta 200 000 filas de productos al sistema de inventario. Durante la planificación, la historia recibe estimaciones que van de dos días a tres semanas. El desacuerdo no es sobre el esfuerzo; es sobre hechos que nadie tiene. ¿El parser de streaming del que ya dependes puede gestionar campos entre comillas con saltos de línea dentro? ¿Validar cada fila contra el servicio de catálogo va a reventar el límite de 30 segundos por solicitud? ¿El bulk insert de la base de datos aguanta el ritmo, o necesitas un trabajo en segundo plano?

Podrías debatir una hora, leer documentación un día o empezar a construir la funcionalidad y descubrir las respuestas a la mitad, después de haberte comprometido con un diseño. Lo primero y lo segundo rara vez resuelven algo. Lo tercero es peor: para cuando descubres que el parser se atraganta con los saltos de línea dentro de los campos, tienes un controlador a medio construir, una migración y un compromiso de sprint que suponía el camino fácil.

## Contexto y fuerzas

- **Algunas preguntas solo las puede responder el código.** El rendimiento, el comportamiento de una biblioteca con tus datos y las peculiaridades de una API son empíricos. Las opiniones no convergen hasta que alguien ejecuta un experimento.
- **Las estimaciones necesitan conocimiento.** Una estimación hecha en la ignorancia es una suposición disfrazada de número. La planificación construida sobre ella hereda el error.
- **La investigación se expande hasta llenar el tiempo disponible.** Sin un límite, la investigación deriva en leerlo todo y en construir la funcionalidad «solo para estar seguros».
- **El código experimental es de baja calidad por diseño.** Se salta las pruebas, la gestión de errores y la estructura. Si se filtra a producción, se convierte en un pasivo.
- **El aprendizaje se debe compartir.** Una tarde de descubrimiento de un desarrollador vale poco si el resto del equipo nunca se entera del resultado.
- **No toda incógnita merece un spike.** Los spikes cuestan capacidad que podría ir a entregar valor.

## Solución

Extreme Programming, como lo describió Kent Beck y lo documentó Don Wells, trata un spike como un programa muy sencillo escrito para explorar una solución potencial, que atiende solo el problema bajo examen e ignora todas las demás preocupaciones. El nombre evoca clavar un clavo (spike) a través de todo el problema: estrecho, profundo y rápido, ignorando todo lo que no tenga que ver con la pregunta.

Un buen spike tiene cuatro partes:

- **Una pregunta.** Una pregunta precisa y respondible con una decisión asociada, como «¿Podemos validar 200 000 filas en menos de 30 segundos con el servicio de catálogo actual, sí o no?». Los objetivos vagos como «investigar la importación de CSV» producen resultados vagos.
- **Un tiempo acotado.** Un presupuesto fijo, a menudo de un día o dos, acordado antes de empezar. Cuando se acaba, te detienes e informas de lo que sabes. Consulta [Tiempo acotado](../tiempo-acotado/).
- **Código desechable.** Lo mínimo necesario para responder la pregunta, escrito fuera del código principal o en una rama que nunca se va a fusionar. Fija valores en el código, sáltate las pruebas, copia y pega.
- **Un resultado registrado.** La respuesta, la evidencia, la nueva estimación y cualquier decisión de seguimiento, escritos donde el equipo los vaya a encontrar. Una decisión de diseño significativa a menudo merece un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/).

Los participantes son:

- **El equipo o la persona dueña del producto**, que decide que la pregunta vale el coste y acuerda el tiempo acotado.
- **Quien hace el spike**, por lo general una persona o una pareja, que ejecuta el experimento.
- **El elemento de spike** en el backlog, que hace visible el trabajo y explícito su coste.
- **La historia de seguimiento**, que ahora se puede estimar, reescribir, dividir o descartar según el resultado.

### En qué se distingue de sus vecinos

Una [Bala trazadora](../bala-trazadora/) y un [Esqueleto ambulante](../esqueleto-ambulante/) también son piezas de código tempranas y delgadas, pero se conservan y se hacen crecer hasta convertirse en el producto. Un spike se desecha, que es justo lo que le permite ser rápido y sucio. Un [Producto mínimo viable](../producto-mínimo-viable/) pone a prueba una hipótesis de negocio con clientes reales; un spike pone a prueba una hipótesis técnica o de diseño con código, por lo general sin clientes involucrados. Una [prueba de concepto](https://en.wikipedia.org/wiki/Proof_of_concept) es cercana en espíritu, pero el término a menudo implica un artefacto más grande y demostrable dirigido a las partes interesadas, mientras que un spike existe para la toma de decisiones del propio equipo.

## Estructura

```mermaid
flowchart TD
    Q[Unknown blocks an estimate or design] --> F[Frame one answerable question]
    F --> T[Agree a timebox]
    T --> E[Write throwaway experiment]
    E --> R{Answered before the box ends?}
    R -- yes --> W[Record result and new estimate]
    R -- no --> P[Report partial findings]
    P --> D{Worth another box?}
    D -- yes --> F
    D -- no --> W
    W --> S[Rewrite, split, or drop the real story]
    E -. code is discarded .-> X[Delete branch]
```

El flujo empieza con una incógnita concreta que bloquea la planificación. El equipo la reduce a una pregunta y un presupuesto, y alguien escribe el experimento más pequeño que podría responderla. Si el tiempo se acaba primero, quien hace el spike informa igualmente, y el equipo decide de forma consciente si vale la pena otro bloque de tiempo. De cualquier forma, el producto es una decisión registrada y una mejor historia, y el código experimental se borra.

## Ejemplo

El spike de importación de CSV pregunta: «Con nuestro stack actual, ¿podemos leer y validar 200 000 filas en 30 segundos, y si no, en qué se va el tiempo?». Aquí está el tipo de TypeScript desechable que un desarrollador podría escribir en un directorio de pruebas. Toma deliberadamente atajos que el código de producción no debe tomar: sin reintentos, sin gestión de errores más allá de contar, configuración en constantes.

```typescript
// spikes/csv-import/measure.ts : throwaway, do not merge
import { createReadStream } from "node:fs";
import { parse } from "csv-parse";
import { performance } from "node:perf_hooks";

const FILE = process.argv[2] ?? "./fixtures/products-200k.csv";
const CATALOG_URL = "http://localhost:8081/v1/skus/validate";
const BATCH_SIZE = 500;
const BUDGET_MS = 30_000;

interface Row { sku: string; quantity: string; warehouse: string }

interface Timings { parseMs: number; validateMs: number; rows: number; invalid: number; batches: number }

async function validateBatch(rows: Row[]): Promise<number> {
  const response = await fetch(CATALOG_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ skus: rows.map((r) => r.sku) }),
  });
  const body = (await response.json()) as { unknownSkus: string[] };
  return body.unknownSkus.length;
}

async function main(): Promise<Timings> {
  const timings: Timings = { parseMs: 0, validateMs: 0, rows: 0, invalid: 0, batches: 0 };
  const parser = createReadStream(FILE).pipe(parse({ columns: true, relax_quotes: true }));

  let batch: Row[] = [];
  let mark = performance.now();
  for await (const record of parser as AsyncIterable<Row>) {
    batch.push(record);
    timings.rows++;
    if (batch.length === BATCH_SIZE) {
      timings.parseMs += performance.now() - mark;
      const started = performance.now();
      timings.invalid += await validateBatch(batch);
      timings.validateMs += performance.now() - started;
      timings.batches++;
      batch = [];
      mark = performance.now();
    }
  }
  if (batch.length > 0) {
    timings.invalid += await validateBatch(batch);
    timings.batches++;
  }
  return timings;
}

const t = await main();
const total = t.parseMs + t.validateMs;
console.table({
  rows: t.rows,
  batches: t.batches,
  invalidRows: t.invalid,
  parseSeconds: (t.parseMs / 1000).toFixed(1),
  validateSeconds: (t.validateMs / 1000).toFixed(1),
  withinBudget: total <= BUDGET_MS,
});
```

Ejecutar esto contra un archivo de prueba realista, incluidas filas con saltos de línea entre comillas, responde la pregunta con números. Supón que leer tardó 4 segundos y validar 41 segundos, dominados por 400 llamadas secuenciales al servicio de catálogo. El verdadero entregable del spike es entonces el resultado escrito, guardado con la historia:

```typescript
// docs/spikes/2026-11-csv-import.ts : the recorded outcome, typed so tooling can index it
export const csvImportSpike = {
  question: "Can we parse and validate 200k rows inside the 30 s request limit?",
  timeboxDays: 1.5,
  spentDays: 1,
  answer: "No, not synchronously.",
  evidence: {
    parseSeconds: 4,
    validateSeconds: 41,
    bottleneck: "sequential catalog validation, about 100 ms per batch of 500",
    parserHandlesEmbeddedNewlines: true,
  },
  decision: "Accept the upload, return 202, validate and insert in a background job; report progress.",
  followUpStories: [
    { title: "Upload CSV and enqueue import job", estimatePoints: 3 },
    { title: "Background import worker with batch validation", estimatePoints: 5 },
    { title: "Import progress and error report page", estimatePoints: 3 },
  ],
  codeDisposition: "spike branch deleted; fixture file kept for the worker's tests",
} as const;
```

Una suposición de tres semanas se convirtió en tres historias estimables y una decisión de diseño, por un día de esfuerzo. El worker de producción se va a escribir desde cero, con pruebas, informado por el spike pero sin construirse sobre él.

## Cuándo usarlo

- El equipo no puede estimar una historia por una incógnita técnica específica, y las estimaciones varían muchísimo por esa razón.
- Debes elegir entre dos bibliotecas, protocolos o diseños, y el factor decisivo es empírico (velocidad, corrección con tus datos, facilidad de integración).
- La documentación de una API de terceros es escasa o contradictoria y necesitas ver cómo se comporta de verdad.
- Una pregunta funcional, como si una interacción propuesta es usable siquiera, se puede responder con una maqueta burda en la que se pueda hacer clic.
- Un supuesto arriesgado está debajo de un trabajo planificado grande y quieres ponerlo a prueba antes de comprometerte.

## Cuándo no usarlo

- La pregunta se puede responder leyendo documentación media hora o preguntándole a alguien que sabe. Haz eso.
- Ya sabes la respuesta y el «spike» es en realidad el primer trozo de la funcionalidad. Llámalo historia y escríbelo bien.
- La incógnita trata de lo que los clientes quieren o por lo que van a pagar. Eso pide investigación con personas usuarias o un experimento de [Producto mínimo viable](../producto-mínimo-viable/), no código.
- Necesitas una base sobre la cual construir. Construye una [Bala trazadora](../bala-trazadora/), para que el trabajo se conserve.
- El equipo está usando los spikes para posponer indefinidamente las decisiones difíciles. Eso es [Parálisis por análisis](../parálisis-por-análisis/) con etiqueta de backlog.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Convierte suposiciones en estimaciones basadas en evidencia | Consume capacidad sin entregar valor visible para las personas usuarias |
| Expone los riesgos decisivos antes de comprometerte | Es tentador conservar el código desechable, y se filtra a producción |
| La libertad de tomar atajos hace rápidos los experimentos | Un experimento estrecho puede dar una respuesta engañosamente optimista |
| El tiempo acotado pone un tope al coste de la incertidumbre | Los equipos pueden abusar de los spikes para evitar comprometerse |
| Los resultados registrados difunden el conocimiento en el equipo | Los resultados quedan obsoletos si el entorno cambia antes de que empiece el trabajo real |

La tensión central está entre la velocidad y la fiabilidad. Un spike es rápido porque ignora todo excepto la pregunta, pero los mismos atajos pueden hacer que su respuesta esté mal: una medición contra un servicio local inactivo, o un archivo de prueba con solo filas limpias, va a parecer mejor que la realidad. Mantén honestos los spikes decidiendo de antemano qué evidencia te haría cambiar de opinión, probando con datos realistas y declarando las condiciones junto al resultado. Después protege el otro extremo de la tensión borrando el código, para que sus atajos nunca se conviertan en comportamiento de producción.

## Notas de implementación

- **Escribe la pregunta como una decisión.** «¿Deberíamos usar la biblioteca A o la B para generar PDF?» es mejor que «revisar bibliotecas de PDF», porque te dice cuándo terminaste.
- **Haz visibles los spikes.** Ponlos en el panel como elementos propios para que su coste se vea en la planificación. Muchos equipos le dan a un spike un tiempo acotado fijo en lugar de puntos de historia, ya que el esfuerzo tiene un tope en lugar de estimarse.
- **Mantén corto el tiempo.** Uno o dos días es lo típico. Si un spike necesita dos semanas, la pregunta es demasiado amplia; divídela.
- **Borra el código de forma deliberada.** Pon los spikes en un directorio de pruebas o en una rama con un nombre como `spike/` y bórralo una vez escrito el resultado. Conserva los archivos o datos de prueba útiles.
- **Haz pareja en los spikes arriesgados.** Dos personas interpretan los resultados con más escepticismo que una.
- **Informa incluso cuando se acabe el tiempo.** «No pudimos hacer que el SDK se autenticara en un día» es un resultado válido y valioso.

## Patrones relacionados

- [Tiempo acotado](../tiempo-acotado/): cada spike tiene tiempo acotado; el límite es lo que evita que la investigación se expanda.
- [Bala trazadora](../bala-trazadora/): la contraparte que se conserva; constrúyela una vez que el spike mostró que el enfoque es viable.
- [Esqueleto ambulante](../esqueleto-ambulante/): el sistema de producción mínimo de punta a punta que a menudo sigue a una ronda de spikes.
- [Producto mínimo viable](../producto-mínimo-viable/): pone a prueba hipótesis de mercado y de clientes en lugar de técnicas.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): un lugar duradero para registrar qué decidió un spike de diseño y por qué.
- [Historia de usuario](../historia-de-usuario/): el elemento de trabajo que un spike hace estimable.
- [Parálisis por análisis](../parálisis-por-análisis/): el antipatrón que los spikes contrarrestan, y en el que se pueden convertir si se abusa de ellos.

## Referencias y lecturas adicionales

- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999. Introduce las soluciones spike como parte de la planificación de XP.
- Kent Beck y Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004.
- Kent Beck y Martin Fowler, *Planning Extreme Programming*, Addison-Wesley, 2000. Trata los spikes como una forma de estimar historias desconocidas.
- Mike Cohn, *Agile Estimating and Planning*, Prentice Hall, 2005.
- Don Wells, «Create a Spike Solution», extremeprogramming.org. <http://www.extremeprogramming.org/rules/spike.html>
- Agile Alliance, «Spike», Agile Glossary. <https://agilealliance.org/glossary/spike/>
- Wikipedia, «Spike (software development)». <https://en.wikipedia.org/wiki/Spike_(software_development)>
