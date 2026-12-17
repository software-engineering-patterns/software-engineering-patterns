---
title: Documentación como código
slug: documentación-como-código
category: devops
kind: pattern
summary: Escribe, revisa, prueba, versiona y publica la documentación con las mismas herramientas y el mismo flujo de trabajo que usas para el código, por lo general archivos de texto plano en el repositorio construidos por el pipeline de CI.
aliases:
  - Documentación como el código
  - Docs as Code
  - Docs Like Code
  - Documentation as Code
tags:
  - documentation
  - continuous-integration
  - developer-experience
  - version-control
related:
  - integración-continua
  - pipeline-de-despliegue
  - registro-de-decisiones-de-arquitectura
  - revisión-de-código
  - infraestructura-como-código
  - manual-de-operaciones
  - inner-source
  - políticas-como-código
---
# Documentación como código

## Resumen

La documentación como código trata la documentación como parte de primera clase del código. Los documentos viven como archivos de texto plano, por lo general en [Markdown](https://en.wikipedia.org/wiki/Markdown) o en un [lenguaje de marcado ligero](https://en.wikipedia.org/wiki/Lightweight_markup_language) similar, bajo control de versiones junto al código que describen. Cambian en los mismos pull requests, pasan por las mismas revisiones, las verifican pruebas automatizadas en la integración continua y las publica un pipeline, típicamente mediante un [generador de sitios estáticos](https://en.wikipedia.org/wiki/Static_site_generator).

## También conocido como

Documentación como el código (Docs Like Code, el título del libro de Anne Gentle sobre el enfoque), Documentation as Code.

## Intención

Mantener la documentación precisa y al día poniéndola donde ya trabajan quienes desarrollan, dándole las mismas redes de seguridad que al código (revisión, historia, verificaciones automatizadas, builds repetibles) y haciendo que un cambio a la documentación sea tan barato como un cambio al código.

## Problema

Un equipo construye una API de pagos. Sus documentos de referencia viven en una wiki, sus notas de arquitectura en un drive compartido y sus procedimientos de guardia en una base de conocimiento aparte. Un desarrollador renombra el campo `amount` a `amountMinor` y cambia su unidad de dólares a céntimos. El cambio de código se revisa, se prueba y se entrega en una hora. La página de la wiki se actualiza tres semanas después, cuando un socio ya se ha integrado con la documentación antigua y le cobra a un cliente cien veces de más.

Si miras de cerca, la documentación nunca fue parte del cambio. Quien revisó no la podía ver en el pull request. Nada falló cuando la documentación y el código discrepaban. La wiki no tenía una historia atada a las entregas, así que nadie podía saber qué versión de la API describía una página. Editar la wiki significaba otro inicio de sesión, otro editor y ninguna vista previa del aspecto que tendría un ejemplo de código. Quienes desarrollan, con razón, hicieron la parte que se revisaba y pusieron el resto en una lista.

La [documentación de software](https://en.wikipedia.org/wiki/Software_documentation) se pudre cuando vive fuera de los bucles de retroalimentación que mantienen sano el código. El problema no es que a quienes desarrollan no les importe; es que el flujo de trabajo hace que la documentación sea opcional e invisible.

## Contexto y fuerzas

- **La documentación y el código derivan.** Cada cambio de código arriesga dejar mal alguna página, y cuanto más lejos esté la documentación del código, menos probable es que alguien lo note.
- **Quienes desarrollan viven en su editor y en su repositorio.** Una herramienta aparte añade fricción, y la fricción significa que la documentación se salta.
- **La revisión detecta errores.** La revisión entre pares es la mejor barrera de calidad que tienen la mayoría de los equipos, pero solo para lo que aparece en el diff.
- **Las versiones importan.** Quienes usan la versión 2 y la versión 3 de un producto necesitan documentación distinta, algo que una sola wiki en vivo gestiona mal.
- **Quienes escriben no siempre son quienes desarrollan.** Las personas redactoras técnicas, el personal de soporte y quienes gestionan el producto también contribuyen, y Git puede ser una barrera para ellos.
- **Algunos documentos necesitan un diseño rico o una edición no técnica.** Las páginas de marketing y los textos legales pueden encajar mejor en otras herramientas.

## Solución

Aplica a la documentación la cadena de herramientas de entrega de software:

- **Texto plano bajo control de versiones.** Escribe la documentación en Markdown, reStructuredText o AsciiDoc, guardada en el mismo repositorio que el código (o en un repositorio dedicado a la documentación con el mismo flujo de trabajo).
- **Cambia la documentación junto con el código.** Un pull request que cambia el comportamiento también cambia la documentación, y la revisión cubre ambas cosas. Algunos equipos hacen que la documentación faltante bloquee la revisión o que sea parte de la [Definición de terminado](../definición-de-terminado/).
- **Verificaciones automatizadas en CI.** La [Integración continua](../integración-continua/) construye el sitio y ejecuta pruebas: enlaces rotos, front matter inválido, revisión de ortografía y de estilo, ejemplos de código que compilen y documentos de referencia generados que coincidan con el esquema de la API.
- **Generada donde sea posible.** Las referencias de la API vienen de documentos OpenAPI, de definiciones de tipos o de comentarios de documentación, para que la fuente de verdad sea el código mismo.
- **Publicación automatizada.** Un [Pipeline de despliegue](../pipeline-de-despliegue/) construye el sitio estático y lo publica al fusionar, con builds de vista previa para cada pull request y salida versionada para cada entrega.
- **Propiedad compartida.** Quienes desarrollan, quienes redactan y quienes revisan contribuyen mediante el mismo flujo de trabajo, con un archivo CODEOWNERS o similar que dirige las revisiones a las personas correctas.

Los participantes son:

- **Archivos fuente**: la documentación en texto plano, con metadatos en el front matter.
- **Repositorio y proceso de revisión**: donde se proponen, discuten y aprueban los cambios.
- **Pruebas de documentación**: linters y verificaciones que hacen fallar el build ante los errores.
- **Generador del sitio**: convierte la fuente en HTML, PDF u otras salidas.
- **Pipeline de publicación**: despliega las vistas previas y las entregas.
- **Contribuidores y responsables**: escriben y revisan, con responsables que rinden cuentas por cada área.

## Estructura

```mermaid
flowchart LR
    Dev[Developer or writer] --> PR[Pull request: code and docs]
    PR --> CI[CI: build, link check, style lint, sample tests]
    CI --> Preview[Preview site]
    Preview --> Review[Review by code and docs owners]
    Review --> Merge[Merge to main]
    Merge --> Build[Static site build]
    Build --> Publish[Published, versioned docs]
```

Una persona contribuidora cambia el código y la documentación juntos en un solo pull request. CI construye la documentación, ejecuta las verificaciones y despliega una vista previa para que quienes revisan puedan leer la página renderizada, no solo el diff. Quienes revisan aprueban ambas mitades juntas. Al fusionar, el pipeline construye y publica el sitio; al entregar, publica una copia versionada. El bucle es exactamente el que el equipo ya usa para el código, y de eso se trata.

## Ejemplo

El corazón de la documentación como código en la práctica es un conjunto de verificaciones que hacen que la documentación haga fallar el build igual que el código. Este script en TypeScript se ejecuta en CI sobre Node.js. Recorre el directorio `docs`, valida el front matter (cada página necesita un responsable y una fecha de revisión), comprueba que los enlaces relativos apunten a archivos reales y marca las páginas que no se han revisado en mucho tiempo. Sale con un código distinto de cero para que el pull request no se pueda fusionar con documentación rota.

```typescript
import { readFile, readdir, access } from "node:fs/promises";
import path from "node:path";

interface DocProblem {
  file: string;
  line?: number;
  message: string;
  severity: "error" | "warning";
}

interface FrontMatter {
  title?: string;
  owner?: string;
  lastReviewed?: string;
}

const STALE_AFTER_DAYS = 180;

async function* markdownFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* markdownFiles(full);
    else if (entry.name.endsWith(".md")) yield full;
  }
}

function parseFrontMatter(text: string): FrontMatter | undefined {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return undefined;
  const fields: FrontMatter = {};
  for (const line of match[1].split("\n")) {
    const [key, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (key === "title" || key === "owner" || key === "lastReviewed") fields[key] = value;
  }
  return fields;
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

export async function checkDocs(root: string, today = new Date()): Promise<DocProblem[]> {
  const problems: DocProblem[] = [];

  for await (const file of markdownFiles(root)) {
    const text = await readFile(file, "utf8");
    const fm = parseFrontMatter(text);

    if (!fm) {
      problems.push({ file, message: "Missing front matter.", severity: "error" });
    } else {
      if (!fm.title) problems.push({ file, message: "Missing title.", severity: "error" });
      if (!fm.owner) problems.push({ file, message: "Missing owner (team responsible for this page).", severity: "error" });
      const reviewed = fm.lastReviewed ? new Date(fm.lastReviewed) : undefined;
      if (!reviewed || Number.isNaN(reviewed.getTime())) {
        problems.push({ file, message: "lastReviewed must be an ISO date.", severity: "error" });
      } else {
        const ageDays = (today.getTime() - reviewed.getTime()) / 86_400_000;
        if (ageDays > STALE_AFTER_DAYS) {
          problems.push({ file, message: `Not reviewed for ${Math.floor(ageDays)} days.`, severity: "warning" });
        }
      }
    }

    const lines = text.split("\n");
    let inFence = false;
    for (const [index, line] of lines.entries()) {
      if (line.trimStart().startsWith("`".repeat(3))) inFence = !inFence;
      if (inFence) continue;
      for (const m of line.matchAll(/\]\((?!https?:|mailto:|#)([^)#\s]+)(#[^)]*)?\)/g)) {
        const target = path.resolve(path.dirname(file), m[1]);
        const candidates = [target, path.join(target, "index.md"), `${target}.md`];
        const found = (await Promise.all(candidates.map(exists))).some(Boolean);
        if (!found) problems.push({ file, line: index + 1, message: `Broken link: ${m[1]}`, severity: "error" });
      }
    }
  }
  return problems;
}

// Usage in CI, for example: npx tsx scripts/check-docs.ts
const problems = await checkDocs("docs");
for (const p of problems) {
  const where = p.line ? `${p.file}:${p.line}` : p.file;
  console.log(`${p.severity.toUpperCase()} ${where} ${p.message}`);
}
const errors = problems.filter((p) => p.severity === "error").length;
console.log(`${problems.length} problems, ${errors} errors`);
if (errors > 0) {
  throw new Error("Documentation checks failed.");
}
```

Una configuración real añade más verificaciones al mismo trabajo: un linter de prosa como Vale para las reglas de la guía de estilo, un paso que compila cada ejemplo de TypeScript delimitado contra la biblioteca actual y una comparación entre la referencia de la API publicada y el documento OpenAPI generado a partir del código. Cada verificación convierte una clase de deterioro silencioso de la documentación en un build en rojo que alguien tiene que corregir antes de fusionar.

## Cuándo usarlo

- Documentación para quienes desarrollan: referencias de API, guías de SDK, READMEs, tutoriales y guías prácticas de un producto construido por personas ingenieras.
- Documentación operativa que debe coincidir con el sistema, como un [Manual de operaciones](../manual-de-operaciones/) para cada servicio, guardado junto al código del servicio.
- Registros de diseño como un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/), que se benefician de la historia y la revisión.
- Productos con varias versiones admitidas, donde la documentación debe publicarse por entrega.
- Proyectos de código abierto y de [Inner source](../inner-source/), donde quienes contribuyen ya usan pull requests.

## Cuándo no usarlo

- Contenido mantenido sobre todo por personas que no usan Git y no pueden aprenderlo razonablemente, como los playbooks de un equipo de ventas; una wiki o un CMS (sistema de gestión de contenidos) va a recibir más contribuciones.
- Documentos muy visuales o con mucho diseño, como las páginas de marketing o los folletos impresos, donde el texto plano pelea con el medio.
- Notas rápidas e informales del equipo y actas de reuniones, donde la revisión y CI añaden fricción sin un beneficio a la altura.
- Organizaciones que no están dispuestas a financiar la cadena de herramientas; un pipeline de documentación con verificaciones que fallan y se ignoran es peor que una wiki sencilla.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La documentación cambia en el mismo pull request que el código, así que deriva menos. | Git, Markdown y los pull requests son una barrera para quienes contribuyen sin ser desarrolladores. |
| La revisión, la historia, el blame y la reversión vienen gratis con el control de versiones. | Construir y mantener el generador del sitio y las verificaciones de CI es trabajo de ingeniería real. |
| Las verificaciones automatizadas detectan enlaces rotos, ejemplos malos y problemas de estilo antes que quienes leen. | El texto plano limita el diseño, los medios incrustados y la edición colaborativa en tiempo real. |
| La publicación versionada hace coincidir la documentación con las entregas. | Las verificaciones se pueden volver ruidosas, y las verificaciones ruidosas se desactivan. |
| Quienes desarrollan escriben más documentación cuando el flujo de trabajo les es familiar. | Poner la documentación en el repositorio no la hace, por sí solo, bien escrita ni bien organizada. |

La tensión central está entre el rigor y la accesibilidad. Cuanto más haces que la documentación se comporte como código, más fiable se vuelve para quienes desarrollan y más intimidante para todos los demás. Los equipos lo resuelven de distintas formas: editores web que abren pull requests tras bambalinas, personas redactoras técnicas que son dueñas de la estructura y el estilo mientras quienes desarrollan son dueños de la precisión, o una división donde la documentación para desarrolladores sigue la documentación como código y el resto del contenido se queda en un CMS. Recuerda también que el patrón arregla el flujo de trabajo, no la escritura: todavía se necesitan marcos de estructura como Diátaxis y una guía de estilo clara.

## Notas de implementación

- **Documentación como código frente a infraestructura como código y políticas como código.** La [Infraestructura como código](../infraestructura-como-código/) y las [Políticas como código](../políticas-como-código/) hacen versionables y probables las definiciones que ejecutan las máquinas. La documentación como código aplica el mismo flujo de trabajo a texto escrito para personas; los archivos no se ejecutan, pero el pipeline a su alrededor sí.
- **Documentación como código frente a los registros de decisiones de arquitectura.** Un ADR es un tipo específico de documento; la documentación como código es el flujo de trabajo que pueden compartir los ADR, los manuales de operaciones y las guías.
- **Pon la propiedad en los archivos.** Un campo `owner` o una entrada en CODEOWNERS dirige las revisiones y les da a las páginas antiguas una persona clara a quién preguntar.
- **Ten vista previa de cada pull request.** Quienes revisan detectan mucho más en la página renderizada que en un diff de Markdown.
- **Empieza con pocas verificaciones.** La revisión de enlaces y el éxito del build son baratos y de alto valor. Añade poco a poco el linting de estilo, primero como advertencias, para que el equipo no aprenda a ignorar los builds en rojo.
- **Genera las referencias a partir de la fuente.** Las referencias de API escritas a mano derivan; las generadas no pueden, siempre que el generador se ejecute en CI.
- **Baja la barrera para contribuir.** Un enlace de «Editar esta página» que abre el archivo en el editor web de la plataforma de alojamiento hace que las correcciones pequeñas sean fáciles para cualquiera.
- **Prueba los ejemplos de código.** Extrae los ejemplos delimitados y compílalos o ejecútalos; los ejemplos son de donde copian quienes leen, así que es donde los errores más duelen.

## Usos conocidos

- El sistema interno de documentación de Google, g3doc, guarda la documentación en Markdown junto al código fuente; *Software Engineering at Google* describe el enfoque en su capítulo de documentación.
- La documentación de Kubernetes es Markdown en un repositorio público de GitHub, construida con el generador de sitios estáticos Hugo y revisada mediante pull requests.
- La documentación del producto de GitLab vive en el repositorio de GitLab y se cambia junto con las funcionalidades.
- Read the Docs construye y aloja documentación versionada a partir de repositorios usando Sphinx o MkDocs para muchos proyectos de código abierto.
- La comunidad Write the Docs promueve el enfoque y mantiene una guía sobre él.

## Patrones relacionados

- [Integración continua](../integración-continua/): ejecuta las verificaciones de la documentación en cada cambio.
- [Pipeline de despliegue](../pipeline-de-despliegue/): construye, muestra en vista previa y publica el sitio de documentación.
- [Revisión de código](../revisión-de-código/): revisa juntos la documentación y el código en un solo pull request.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): un tipo de documento que encaja de forma natural en un flujo de documentación como código.
- [Manual de operaciones](../manual-de-operaciones/): la documentación operativa que más se beneficia de vivir junto al servicio.
- [Infraestructura como código](../infraestructura-como-código/): la misma idea de «ponlo bajo control de versiones y pruébalo» aplicada a la infraestructura.
- [Políticas como código](../políticas-como-código/): la misma idea aplicada a las reglas y a las verificaciones de cumplimiento.
- [Inner source](../inner-source/): la contribución abierta entre equipos, que la documentación como código facilita para la documentación.

## Referencias y lecturas adicionales

- Anne Gentle, *Docs Like Code*, Just Write Click, 2017. <https://www.docslikecode.com/>
- Write the Docs, «Docs as Code». <https://www.writethedocs.org/guide/docs-as-code/>
- Jared Bhatti, Zachary Sarah Corleissen, Jen Lambourne, David Nunez y Heidi Waterhouse, *Docs for Developers: An Engineer's Field Guide to Technical Writing*, Apress, 2021. <https://link.springer.com/book/10.1007/978-1-4842-7217-6>
- Titus Winters, Tom Manshreck y Hyrum Wright, *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020, capítulo 10, «Documentation». <https://abseil.io/resources/swe-book/html/ch10.html>
- Andrew Etter, *Modern Technical Writing: An Introduction to Software Documentation*, autopublicado, 2016.
- Daniele Procida, «Diátaxis: a systematic approach to technical documentation authoring». <https://diataxis.fr/>
- Google, «Google developer documentation style guide». <https://developers.google.com/style>
- Michael Nygard, «Documenting Architecture Decisions», blog de Cognitect, 2011. <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Vale, un linter de prosa para el estilo de la documentación. <https://vale.sh/>
