---
title: Función de aptitud de arquitectura
slug: función-de-aptitud-de-arquitectura
category: organizational
kind: pattern
summary: Una verificación automatizada y objetiva que te dice si el sistema todavía tiene una característica de arquitectura que te importa.
aliases:
  - Función de aptitud
  - Función de aptitud arquitectónica
  - Prueba de arquitectura
  - Architecture Fitness Function
  - Fitness Function
  - Architectural Fitness Function
  - Architecture Test
tags:
  - architecture
  - evolutionary-architecture
  - automation
  - continuous-delivery
related:
  - registro-de-decisiones-de-arquitectura
  - pipeline-de-despliegue
  - integración-continua
  - ingeniería-del-caos
  - contratos-dirigidos-por-el-consumidor
  - pirámide-de-pruebas
  - monolito-modular
  - gran-bola-de-lodo
---
# Función de aptitud de arquitectura

## Resumen

Una función de aptitud de arquitectura es una verificación automatizada que mide lo bien que cumple un sistema un objetivo de arquitectura: una regla de dependencias, un presupuesto de latencia, un límite de acoplamiento, una propiedad de seguridad. Se ejecuta de forma repetida, por lo general en el pipeline de construcción, y falla de forma ruidosa cuando el sistema se desvía. La idea viene de *Building Evolutionary Architectures* de Neal Ford, Rebecca Parsons y Patrick Kua, que toma el término [función de aptitud](https://en.wikipedia.org/wiki/Fitness_function) de la computación evolutiva.

## También conocido como

Función de aptitud (Fitness Function), función de aptitud arquitectónica (Architectural Fitness Function), prueba de arquitectura (Architecture Test). El «desarrollo guiado por funciones de aptitud» describe escribirlas primero, en el espíritu del desarrollo guiado por pruebas.

## Intención

Convertir las intenciones de arquitectura que normalmente viven en diagramas y en la cabeza de las personas en verificaciones ejecutables y objetivas, para que la arquitectura pueda evolucionar rápido sin erosionar en silencio las características que importan.

## Problema

Un equipo construye un [Monolito modular](../monolito-modular/) para una aseguradora. Su arquitectura es clara el primer día: los módulos `policies`, `claims` y `billing` se comunican solo mediante la API pública de cada módulo, el código del dominio nunca importa infraestructura, y el endpoint de cotización responde en menos de 300 milisegundos en el percentil 95. Todo está escrito en un conjunto de registros de decisiones.

Dieciocho meses y cuarenta desarrolladores después, nada de eso es cierto. Un desarrollador bajo presión de fecha límite importó un repositorio de `claims` directamente desde `billing` «solo esta vez». Otro puso una consulta a la base de datos dentro de una entidad del dominio. Una actualización de biblioteca añadió 150 milisegundos a los cálculos de cotización, y nadie lo notó porque las pruebas funcionales seguían pasando. Cada violación fue pequeña y parecía razonable en su pull request. La revisión de código no las detectó porque quienes revisan verifican lo que cambió, no lo que el cambio le hace al conjunto.

La arquitectura se erosionó como suelen erosionarse las arquitecturas: un atajo plausible a la vez, sin nada que dijera «esto cruza una línea que acordamos». Para cuando alguien mira, el sistema va bien encaminado hacia una [Gran bola de lodo](../gran-bola-de-lodo/), y restaurar las fronteras es un proyecto en sí mismo.

## Contexto y fuerzas

- **La arquitectura se deteriora sin retroalimentación.** Las pruebas unitarias y funcionales verifican el comportamiento; no dicen nada de la estructura, el rendimiento u otros [requisitos no funcionales](https://en.wikipedia.org/wiki/Non-functional_requirement).
- **Las personas son malas para las verificaciones globales.** Quienes revisan ven diffs, no grafos de dependencias ni tendencias de rendimiento.
- **El cambio es constante.** Quieres que los equipos cambien el sistema con libertad, lo que significa que las barandillas deben ser automáticas.
- **No todo es medible.** Algunas cualidades, como «fácil de entender», se resisten a las verificaciones objetivas.
- **Las verificaciones tienen costes.** Las verificaciones lentas o inestables se desactivan; las demasiado estrictas bloquean el cambio legítimo.
- **Las características compiten.** Optimizar una (por ejemplo, el rendimiento) puede degradar otra (por ejemplo, la modularidad), así que necesitas ver varias a la vez.

## Solución

Identifica las características de arquitectura que más importan para este sistema, y para cada una escribe una función automatizada que la mida y devuelva un aprobado, un reprobado o un puntaje. Ejecuta estas funciones de forma continua: en cada commit cuando son rápidas, cada noche o por entrega cuando son lentas, y en producción cuando necesitan tráfico real.

Ford, Parsons y Kua clasifican las funciones de aptitud según varias dimensiones. Las más útiles son:

- **Atómica u holística.** Una función atómica verifica una característica de forma aislada (sin ciclos entre paquetes). Una holística verifica juntas varias características que interactúan (la latencia bajo carga mientras se ejecuta un escaneo de seguridad).
- **Disparada o continua.** Las funciones disparadas se ejecutan ante un evento, como un commit o un despliegue. Las funciones continuas monitorizan de forma constante, como las alertas de producción.
- **Estática o dinámica.** Una función estática tiene un umbral fijo (bundle de menos de 250 KB). Una dinámica cambia con el contexto (límites de latencia que dependen de la carga).
- **Automatizada o manual.** La automatización es el objetivo, pero una verificación manual con un dueño claro y una lista de verificación también cuenta.

Los participantes son:

- **Característica de arquitectura**: la cualidad que quieres proteger, como la modularidad, el rendimiento o la seguridad.
- **Función de aptitud**: el código que la mide y declara el umbral.
- **Contexto de ejecución**: la etapa del pipeline, el trabajo programado o el monitor de producción que la ejecuta.
- **Registro de decisión**: el razonamiento del umbral, para que la gente sepa por qué existe la función y cuándo es seguro cambiarla.

La jugada clave es la última: una función de aptitud es la forma ejecutable de una decisión de arquitectura. Un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/) explica por qué billing no debe meterse en claims; una función de aptitud se asegura de que no lo haga.

## Estructura

```mermaid
flowchart LR
    ADR[Decision records] -->|define goals and thresholds| FF[Fitness functions]
    Code[Commit] --> P[Deployment pipeline]
    P --> U[Unit and functional tests]
    P --> FFS[Atomic fitness functions: dependencies, size, cycles]
    P --> FFL[Holistic fitness functions: load and security tests]
    FF --> FFS
    FF --> FFL
    Prod[Production] --> FFC[Continual fitness functions: SLO monitors]
    FFS & FFL & FFC -->|fail or trend| Team[Team decides: fix or revise decision]
```

Las decisiones aportan los objetivos. Las funciones atómicas rápidas se ejecutan junto a las pruebas unitarias en cada commit; las holísticas más lentas se ejecutan después en el [Pipeline de despliegue](../pipeline-de-despliegue/); las continuas vigilan producción. Cada fallo va al equipo, que o corrige el código o revisa deliberadamente la decisión y su umbral.

## Ejemplo

Estas funciones de aptitud para el monolito de la aseguradora se ejecutan con el runner de pruebas integrado de Node. La primera hace cumplir las fronteras de los módulos y la regla entre dominio e infraestructura escaneando las importaciones. La segunda mantiene un presupuesto de rendimiento usando el archivo de resultados que escribe una prueba de carga. Ambas son lo bastante rápidas para ejecutarse en cada commit.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const SRC = "src";
const MODULES = ["policies", "claims", "billing"] as const;
type ModuleName = (typeof MODULES)[number];

interface ImportEdge {
  file: string;
  target: string;
}

async function* sourceFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(full);
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith(".test.ts")) yield full;
  }
}

async function importsIn(dir: string): Promise<ImportEdge[]> {
  const edges: ImportEdge[] = [];
  const importPattern = /^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm;
  for await (const file of sourceFiles(dir)) {
    const text = await readFile(file, "utf8");
    for (const match of text.matchAll(importPattern)) {
      const spec = match[1]!;
      const target = spec.startsWith(".") ? path.normalize(path.join(path.dirname(file), spec)) : spec;
      edges.push({ file, target });
    }
  }
  return edges;
}

function moduleOf(p: string): ModuleName | undefined {
  const [root, name] = path.normalize(p).split(path.sep);
  return root === SRC ? MODULES.find((m) => m === name) : undefined;
}

test("modules depend on each other only through their public api", async () => {
  const violations = (await importsIn(SRC)).filter(({ file, target }) => {
    const from = moduleOf(file);
    const to = moduleOf(target);
    if (!from || !to || from === to) return false;
    return path.normalize(target) !== path.join(SRC, to, "api");
  });
  assert.deepEqual(
    violations.map((v) => `${v.file} -> ${v.target}`),
    [],
    "Cross-module imports must go through src/<module>/api (see ADR 4)",
  );
});

test("domain code never imports infrastructure", async () => {
  const violations: string[] = [];
  for (const m of MODULES) {
    for (const { file, target } of await importsIn(path.join(SRC, m, "domain"))) {
      if (target.includes(`${path.sep}infrastructure`) || ["pg", "node:http"].includes(target)) {
        violations.push(`${file} -> ${target}`);
      }
    }
  }
  assert.deepEqual(violations, [], "Domain must stay free of infrastructure (see ADR 2)");
});

interface LoadTestSummary {
  endpoint: string;
  requests: number;
  p95Ms: number;
  errorRate: number;
}

test("quote endpoint stays within its latency budget", async () => {
  const summary = JSON.parse(await readFile("reports/load-test-quote.json", "utf8")) as LoadTestSummary;
  assert.ok(summary.requests >= 5_000, "Too few requests for a meaningful percentile");
  assert.ok(summary.p95Ms <= 300, `p95 was ${summary.p95Ms} ms; budget is 300 ms (see ADR 9)`);
  assert.ok(summary.errorRate < 0.001, `error rate ${summary.errorRate} exceeds 0.1%`);
});
```

Fíjate en que cada mensaje de fallo cita el registro de decisión detrás de la regla. Cuando una función falla, el desarrollador aprende qué se violó y dónde leer por qué, que es justo la información necesaria para decidir entre corregir el código y proponer un cambio a la decisión. En un proyecto real probablemente reemplazarías el escáner de importaciones hecho a mano con una herramienta dedicada como dependency-cruiser para TypeScript o ArchUnit para Java, que entienden los alias de rutas, las reexportaciones y las importaciones solo de tipos.

## Cuándo usarlo

- Se espera que el sistema evolucione durante años, con muchas personas contribuyendo, y quieres que sus cualidades clave sobrevivan a esa evolución.
- Tienes reglas de arquitectura (capas, fronteras de módulos, sin ciclos) que se siguen rompiendo de formas pequeñas.
- Atributos de calidad específicos tienen objetivos explícitos: presupuestos de latencia, tamaños de bundle, [objetivos de nivel de servicio](https://en.wikipedia.org/wiki/Service-level_objective) de disponibilidad, actualidad de las dependencias, cumplimiento de licencias.
- Estás migrando de arquitectura, por ejemplo con un enfoque de estrangulamiento, y quieres seguir de forma objetiva el avance hacia el objetivo.
- Ya tienes un [Pipeline de despliegue](../pipeline-de-despliegue/) donde pueden ejecutarse verificaciones automatizadas nuevas.

## Cuándo no usarlo

- La característica no se puede medir de forma significativa, y cualquier aproximación que puedas automatizar engañaría (por ejemplo, contar líneas de código como medida de la mantenibilidad).
- El sistema es un prototipo de vida corta o un [Spike](../spike/) cuya arquitectura se espera desechar.
- El equipo no se ha puesto de acuerdo en el objetivo de arquitectura. Codificar una regla disputada como un build que falla convierte una discusión de diseño en una pelea por el pipeline. Decidid primero, mediante un ADR o un RFC, y después automatizad.
- La verificación sería tan lenta o inestable que bloquearía la entrega sin añadir confianza. Muévela a una ejecución programada o rediséñala.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La erosión de la arquitectura se detecta en el commit que la causa | Escribir buenas funciones de aptitud requiere esfuerzo y experiencia |
| Las reglas son objetivas y visibles, no conocimiento tribal | Las métricas mal elegidas invitan a hacer trampa o codifican el objetivo equivocado |
| Los equipos pueden cambiar el código con libertad dentro de las barandillas | Los umbrales estrictos pueden bloquear el cambio legítimo y deliberado |
| Las tendencias muestran cómo evolucionan las características con el tiempo | Las verificaciones holísticas lentas alargan el bucle de retroalimentación |
| Hace explícitas las compensaciones entre características | Carga de mantenimiento: las verificaciones deben evolucionar con la arquitectura |

La tensión central está entre la protección y la agilidad. Las funciones de aptitud existen para que puedas evolucionar el sistema rápido, y aun así cada una es una restricción a la evolución. La salida es tratar los umbrales como decisiones, no como leyes: cada función de aptitud debería rastrearse hasta una razón registrada, y cambiar un umbral debería ser fácil, visible y deliberado, mediante la misma revisión que cambia cualquier otra decisión.

## Notas de implementación

- **Empieza con las características que duelen.** Elige dos o tres que de verdad se hayan erosionado o de las que dependa el negocio. Una docena de funciones de aptitud el primer día es una receta para el ruido.
- **Usa las herramientas existentes.** Reglas de dependencias: dependency-cruiser, ArchUnit o las fronteras de módulos que admita tu herramienta de construcción. Rendimiento: herramientas de pruebas de carga que exporten resúmenes. Seguridad: escáneres de dependencias y de contenedores. Los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) son funciones de aptitud para la compatibilidad entre servicios.
- **Coloca cada verificación según su velocidad.** Las verificaciones estructurales rápidas se ejecutan en cada commit junto a las pruebas unitarias de la [Pirámide de pruebas](../pirámide-de-pruebas/). Las pruebas de carga y de seguridad se ejecutan en etapas posteriores del pipeline. Los monitores de producción y los experimentos de [Ingeniería del caos](../ingeniería-del-caos/) actúan como funciones de aptitud continuas y holísticas.
- **Usa un trinquete en lugar de un cambio de golpe.** En un código heredado, registra las violaciones de hoy como línea base y falla solo con las nuevas. Reduce la línea base con el tiempo.
- **Explica los fallos.** Un mensaje de fallo debería nombrar la regla, el código infractor y dónde vive el razonamiento.
- **Revisa las funciones de aptitud como código de producción.** Son parte de la arquitectura. Los cambios a los umbrales merecen el mismo escrutinio que los cambios al código que protegen.

## Usos conocidos

- Ford, Parsons, Kua y después Pramod Sadalage documentan muchas funciones de aptitud del trabajo con clientes de Thoughtworks en *Building Evolutionary Architectures*.
- ArchUnit se usa mucho en códigos de Java para escribir reglas de arquitectura como pruebas unitarias.
- dependency-cruiser valida y visualiza reglas de dependencias para proyectos de JavaScript y TypeScript.
- Thoughtworks ha publicado una guía sobre el desarrollo guiado por funciones de aptitud, que aplica la idea escribiendo primero la prueba.
- Chaos Monkey de Netflix y sus sucesores, que prueban de forma continua la resiliencia en producción, se citan a menudo como funciones de aptitud holísticas y continuas.

## Patrones relacionados

- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): registra por qué existe una regla; la función de aptitud la hace cumplir.
- [Pipeline de despliegue](../pipeline-de-despliegue/): donde se ejecutan la mayoría de las funciones de aptitud disparadas.
- [Integración continua](../integración-continua/): les da a las funciones de aptitud rápidas su cadencia de commit en commit.
- [Ingeniería del caos](../ingeniería-del-caos/): una función de aptitud holística y continua para la resiliencia.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): funciones de aptitud para la compatibilidad entre servicios.
- [Pirámide de pruebas](../pirámide-de-pruebas/): ayuda a decidir en qué parte de la suite de pruebas va cada función de aptitud.
- [Monolito modular](../monolito-modular/): depende de que se hagan cumplir las fronteras de los módulos, un objetivo clásico de las funciones de aptitud.
- [Gran bola de lodo](../gran-bola-de-lodo/): el estado final que las funciones de aptitud buscan prevenir.

## Referencias y lecturas adicionales

- Neal Ford, Rebecca Parsons y Patrick Kua, *Building Evolutionary Architectures: Support Constant Change*, O'Reilly, 2017. Introdujo el término para la arquitectura de software.
- Neal Ford, Rebecca Parsons, Patrick Kua y Pramod Sadalage, *Building Evolutionary Architectures: Automated Software Governance*, 2.ª edición, O'Reilly, 2022. Sitio complementario: <https://evolutionaryarchitecture.com/>
- Mark Richards y Neal Ford, *Fundamentals of Software Architecture*, O'Reilly, 2020. Trata las características de arquitectura y su gobernanza.
- Paula Paul y Rosemary Wang, «Fitness function-driven development», Thoughtworks, 2019. <https://www.thoughtworks.com/insights/articles/fitness-function-driven-development>
- Documentación de ArchUnit. <https://www.archunit.org/>
- dependency-cruiser. <https://github.com/sverweij/dependency-cruiser>
- Martin Fowler, «Is High Quality Software Worth the Cost?», martinfowler.com, 2019. Sobre por qué se erosiona la calidad interna y por qué importa. <https://martinfowler.com/articles/is-quality-worth-cost.html>
- Wikipedia, «Fitness function». <https://en.wikipedia.org/wiki/Fitness_function>
