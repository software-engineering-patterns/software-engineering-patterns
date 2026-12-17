---
title: Versionado semántico
slug: versionado-semántico
category: devops
kind: pattern
summary: Codifica la promesa de compatibilidad de cada entrega en un número de versión MAJOR.MINOR.PATCH para que quienes consumen puedan actualizar de forma segura y automática.
aliases:
  - SemVer
  - Semantic Versioning
tags:
  - versioning
  - releases
  - dependencies
  - api-design
related:
  - versionado-de-api
  - deprecación-de-api
  - infierno-de-dependencias
  - expandir-y-contraer
  - lector-tolerante
  - contratos-dirigidos-por-el-consumidor
  - principio-de-equivalencia-entre-reutilización-y-liberación
  - monorepositorio
---
# Versionado semántico

## Resumen

El versionado semántico le da a cada entrega de una biblioteca o API un número de tres partes, MAJOR.MINOR.PATCH, y le asigna un significado fijo a cada parte: un incremento mayor rompe la compatibilidad, un incremento menor agrega funcionalidades compatibles hacia atrás y un incremento de parche corrige bugs sin cambiar la interfaz. Como el número enuncia una promesa, quienes consumen pueden declarar rangos como «cualquier 2.x igual o mayor que 2.4.0» y dejar que las herramientas tomen las correcciones y las funcionalidades sin miedo a un cambio incompatible sorpresa.

## También conocido como

SemVer. El esquema lo define la especificación Semantic Versioning 2.0.0 en semver.org.

## Intención

Hacer legible por máquinas el impacto de compatibilidad de una entrega, para que quienes producen comuniquen de forma explícita los cambios incompatibles y quienes consumen puedan automatizar las actualizaciones seguras mientras rechazan las inseguras.

## Problema

Supón que tu equipo publica `@acme/inventory-client`, un paquete de TypeScript que usan todos los servicios de pedidos, de preparación de pedidos y de informes para apartar inventario. Las entregas se numeran por fecha, o por lo que se sintió bien ese día: 4.7, luego 4.8, luego 5.0 porque marketing lo pidió, luego 5.0.1, que en silencio renombró `reserve()` a `reserveStock()`.

Quienes consumen no pueden saber a partir del número qué actualizaciones son seguras. Algunos equipos fijan la versión exacta y nunca actualizan, así que se pierden una corrección crítica de un bug de redondeo que vende inventario de más. Otros flotan a «latest» y se rompen a las 2 a.m. cuando sale una función renombrada en lo que parecía una entrega menor. Un tercer servicio depende del cliente de forma indirecta mediante una biblioteca de informes compartida, que fijó otra versión exacta, y ahora el administrador de paquetes o instala dos copias o de plano se niega a resolver. Este enredo es el [infierno de dependencias](https://en.wikipedia.org/wiki/Dependency_hell), y empeora con cada paquete que agregas.

El problema de fondo es que un número de versión es la única señal que ven la mayoría de las herramientas, y aquí no lleva ninguna información sobre la compatibilidad.

## Contexto y fuerzas

- **Quienes consumen quieren las correcciones sin esfuerzo.** Los parches de seguridad y las correcciones de bugs deberían llegar con una actualización rutinaria, no con un proyecto de migración.
- **Quienes consumen temen más a las roturas de lo que quieren funcionalidades.** Si cualquier actualización los puede romper, dejan de actualizar por completo.
- **Quienes producen necesitan evolucionar.** Una biblioteca congelada para siempre para no romperle nada a nadie acumula errores que nunca puede corregir.
- **Las dependencias transitivas multiplican las restricciones.** Un administrador de paquetes debe encontrar una versión que satisfaga cada rango del grafo; fijar versiones exactas lo hace casi imposible.
- **Las personas juzgan mal la compatibilidad.** Lo que cuenta como «incompatible» es sutil: quitar un campo opcional de una respuesta, restringir un tipo o cambiar un valor predeterminado pueden romperle algo a alguien.
- **Las herramientas solo leen números.** La resolución de rangos, los bots de actualización automática y los lockfiles trabajan con cadenas de versión, así que el significado tiene que vivir en la cadena.

## Solución

Adopta la convención de [versionado de software](https://en.wikipedia.org/wiki/Software_versioning) definida por la especificación Semantic Versioning:

1. **Declara una API pública.** Anota qué cubre: las funciones y los tipos exportados, los endpoints HTTP, las claves de configuración, las banderas de la CLI, los formatos de archivo. El número de versión habla solo de esta superficie.
2. **Numera las entregas MAJOR.MINOR.PATCH.** Incrementa PATCH para las correcciones de bugs compatibles hacia atrás, MINOR para la funcionalidad nueva compatible hacia atrás (incluidas las deprecaciones) y MAJOR para cualquier cambio incompatible. Incrementar una parte vuelve a cero las partes a su derecha.
3. **Nunca modifiques una versión publicada.** Una vez que se publica 2.4.1, su contenido queda fijo. Corrige los errores con una entrega nueva.
4. **Trata 0.y.z como desarrollo inicial.** Cualquier cosa puede cambiar en cualquier momento, y la API pública no debe considerarse estable. La versión 1.0.0 es el momento en que empiezas a hacer la promesa.
5. **Usa sufijos de prerrelease y de build.** Una prerrelease como `3.0.0-rc.1` se ordena antes que `3.0.0` y señala inestabilidad. Los metadatos de build como `+sha.5114f85` son informativos y se ignoran al comparar la precedencia.

Los participantes son:

- **Productor**: el equipo dueño del paquete o la API, que decide el incremento de cada entrega.
- **Contrato de la API pública**: la superficie documentada que describe la versión.
- **Número de versión**: la promesa codificada.
- **Consumidor**: el código que depende del paquete y declara un rango aceptable.
- **Resolvedor**: el administrador de paquetes o el bot de actualizaciones que elige versiones concretas que satisfagan cada rango declarado.

## Estructura

```mermaid
flowchart LR
    C[Change merged] --> K{Effect on public API?}
    K -- incompatible --> MA[Bump MAJOR<br/>reset MINOR and PATCH]
    K -- new, compatible --> MI[Bump MINOR<br/>reset PATCH]
    K -- fix only --> PA[Bump PATCH]
    K -- none --> NO[No release needed]
    MA --> PUB[Publish immutable version]
    MI --> PUB
    PA --> PUB
    PUB --> RES[Resolver matches consumer ranges]
    RES --> U1[Consumer on ^2.4.0 gets 2.x updates]
    RES --> U2[Consumer must opt in to 3.0.0]
```

Cada cambio se clasifica según su efecto sobre la API pública declarada. La clasificación determina el incremento, el incremento produce una versión nueva inmutable y los resolvedores usan el rango declarado por quien consume para decidir si esa versión se toma automáticamente. Las entregas menores y de parche llegan solas a quienes consumen; una entrega mayor espera hasta que cada consumidor decida migrar.

## Ejemplo

El siguiente módulo implementa las partes del versionado semántico que necesita un pipeline de entregas: el análisis con la gramática oficial, la comparación de precedencia (incluidas las reglas de prerrelease), la verificación de un rango con caret tal como lo interpreta npm y el cálculo de la siguiente versión a partir de commits escritos al estilo de Conventional Commits.

```typescript
export interface SemVer {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  readonly prerelease: readonly (string | number)[];
  readonly build: readonly string[];
}

// Grammar from semver.org, without named groups.
const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export function parse(text: string): SemVer {
  const match = SEMVER_PATTERN.exec(text.trim());
  if (!match) throw new Error(`Not a semantic version: "${text}"`);
  const [, major, minor, patch, pre, build] = match;
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease: pre ? pre.split(".").map((id) => (/^\d+$/.test(id) ? Number(id) : id)) : [],
    build: build ? build.split(".") : [],
  };
}

export function format(v: SemVer): string {
  const pre = v.prerelease.length > 0 ? `-${v.prerelease.join(".")}` : "";
  const build = v.build.length > 0 ? `+${v.build.join(".")}` : "";
  return `${v.major}.${v.minor}.${v.patch}${pre}${build}`;
}

function compareIdentifiers(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "number") return -1; // numeric identifiers sort before alphanumeric ones
  if (typeof b === "number") return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

// Negative if a < b, zero if equal precedence, positive if a > b. Build metadata is ignored.
export function compare(a: SemVer, b: SemVer): number {
  const core = a.major - b.major || a.minor - b.minor || a.patch - b.patch;
  if (core !== 0) return Math.sign(core);

  const aPre = a.prerelease.length > 0;
  const bPre = b.prerelease.length > 0;
  if (!aPre || !bPre) return Number(bPre) - Number(aPre); // a release outranks its pre-releases

  const length = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < length; i++) {
    const x = a.prerelease[i];
    const y = b.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const result = compareIdentifiers(x, y);
    if (result !== 0) return Math.sign(result);
  }
  return 0;
}

// npm-style caret range: ^1.2.3 means >=1.2.3 <2.0.0, ^0.2.3 means >=0.2.3 <0.3.0.
export function satisfiesCaret(version: SemVer, base: SemVer): boolean {
  if (compare(version, base) < 0) return false;
  const sameCore =
    version.major === base.major && version.minor === base.minor && version.patch === base.patch;
  if (version.prerelease.length > 0 && !(base.prerelease.length > 0 && sameCore)) return false;
  if (base.major > 0) return version.major === base.major;
  if (base.minor > 0) return version.major === 0 && version.minor === base.minor;
  return version.major === 0 && version.minor === 0 && version.patch === base.patch;
}

export type ChangeKind = "breaking" | "feature" | "fix" | "internal";

export function classifyCommit(message: string): ChangeKind {
  const [header = "", ...body] = message.split("\n");
  const breakingFooter = body.some((line) => /^BREAKING[ -]CHANGE:/.test(line));
  if (/^\w+(\([^)]*\))?!:/.test(header) || breakingFooter) return "breaking";
  if (/^feat(\([^)]*\))?:/.test(header)) return "feature";
  if (/^fix(\([^)]*\))?:/.test(header)) return "fix";
  return "internal";
}

export function bump(current: SemVer, changes: readonly ChangeKind[]): SemVer {
  const fresh = { prerelease: [], build: [] };
  const { major, minor, patch } = current;
  if (changes.includes("breaking")) {
    // Before 1.0.0 nothing is promised; by convention breaking changes bump MINOR.
    return major === 0
      ? { ...fresh, major: 0, minor: minor + 1, patch: 0 }
      : { ...fresh, major: major + 1, minor: 0, patch: 0 };
  }
  if (changes.includes("feature")) return { ...fresh, major, minor: minor + 1, patch: 0 };
  if (changes.includes("fix")) return { ...fresh, major, minor, patch: patch + 1 };
  return current;
}
```

Así es como lo usa el trabajo de entrega del cliente de inventario, y así reacciona el rango de un consumidor:

```typescript
const current = parse("2.4.1");
const commits = [
  "fix(stock): round reserved quantities down instead of up",
  "feat(stock): add reserveBatch() for multi-line orders",
  "docs: explain warehouse codes",
];

const next = bump(current, commits.map(classifyCommit));
console.log(format(next)); // "2.5.0"

// The order service declared "@acme/inventory-client": "^2.4.0".
const declared = parse("2.4.0");
console.log(satisfiesCaret(next, declared));               // true: picked up automatically
console.log(satisfiesCaret(parse("3.0.0"), declared));     // false: needs a deliberate upgrade
console.log(satisfiesCaret(parse("2.6.0-rc.1"), declared)); // false: pre-releases are opt-in
console.log(compare(parse("3.0.0-rc.2"), parse("3.0.0-rc.10")) < 0); // true: numeric comparison
```

Fíjate en que `rc.2` se ordena antes que `rc.10` porque los identificadores numéricos se comparan como números. Ordenar como cadenas simples lo hace mal, y esa es una razón para usar una implementación real en lugar de comparar cadenas en los scripts de entrega.

## Cuándo usarlo

- Publicas una biblioteca, un SDK, una API de plugins o una CLI de la que dependen otros equipos o el público mediante un administrador de paquetes.
- Quienes consumen declaran rangos de versiones y dependen de un resolvedor para elegir versiones concretas.
- Quieres que las herramientas de actualización automática fusionen con confianza las actualizaciones de parche y menores.
- Necesitas una regla clara y aplicable sobre cuándo se requieren una guía de migración y una ventana de deprecación.
- Varios paquetes de un grafo de dependencias deben ponerse de acuerdo en una versión compatible de una dependencia compartida.

## Cuándo no usarlo

- Para una aplicación de usuario final o un sitio web sin consumidores programáticos. Nadie resuelve un rango contra tu sitio de marketing; un número de build o el [versionado por calendario](https://calver.org/) comunican más.
- Para los paquetes que se mueven al mismo paso dentro de un [Monorepositorio](../monorepositorio/) y nunca se consumen desde fuera; ahí, el hash del commit es la versión.
- Para una API web donde tú controlas el despliegue y los clientes no pueden elegir una versión. Usa el [Versionado de API](../versionado-de-api/) con versiones explícitas y de larga vida como `/v2` en lugar de un número de tres partes que cambia cada semana.
- Cuando no estás dispuesto a cumplir la promesa. Un número SemVer que miente es peor que una fecha, porque las herramientas confían en él.
- Para los formatos de datos o los protocolos con lectores y escritores independientes, donde las reglas de compatibilidad hacia adelante y hacia atrás (un [Lector tolerante](../lector-tolerante/), las reglas de evolución de esquemas) importan más que un solo número.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La compatibilidad es legible por personas y herramientas | Decidir qué es «incompatible» requiere criterio y disciplina |
| Quienes consumen reciben las correcciones automáticamente mediante los rangos | Cada corrección de bug que cambia el comportamiento es incompatible para alguien (la ley de Hyrum) |
| Los resolvedores pueden deduplicar las dependencias compartidas | Los incrementos mayores pueden partir un ecosistema en islas incompatibles |
| Da un disparador claro para las guías de migración y las deprecaciones | Fomenta entregas mayores grandes y poco frecuentes que son dolorosas de adoptar |
| Ampliamente entendido; lo soportan todos los administradores de paquetes importantes | No dice nada sobre la calidad, el rendimiento ni la seguridad de una entrega |

La tensión central está entre la honestidad y la comodidad. La ley de Hyrum observa que, con suficientes usuarios, alguien va a depender de cada comportamiento observable de tu sistema, así que una lectura estricta haría mayor casi cada cambio. Quienes incrementan la versión mayor demasiado seguido entrenan a quienes consumen a ignorar los incrementos mayores o a fijar para siempre; quienes la incrementan demasiado poco les rompen cosas a otros en entregas menores y destruyen la confianza. La resolución práctica es definir la API pública de forma estrecha y explícita, probarla con comparación automatizada de APIs y con [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/), y evolucionarla con [Expandir y contraer](../expandir-y-contraer/) para que la mayoría de los cambios sean aditivos y menores, con las eliminaciones agrupadas en versiones mayores bien anunciadas.

## Notas de implementación

- **Automatiza el incremento.** Calcula la siguiente versión a partir de los mensajes de commit (Conventional Commits) o de notas por cambio (como lo hace la herramienta Changesets) en lugar de que una persona teclee un número al momento de la entrega.
- **Compara la API pública en CI.** Las herramientas que extraen la superficie de tipos exportados de un paquete de TypeScript pueden hacer fallar un build cuando una eliminación o un cambio de firma no viene acompañado de un incremento mayor.
- **Depreca en una menor, elimina en una mayor.** Marca la función vieja como deprecada, entrega su reemplazo y elimínala solo en la siguiente mayor. Consulta [Deprecación de API](../deprecación-de-api/).
- **Entrega prerreleases para las mayores.** Publica `3.0.0-rc.1` bajo una etiqueta de distribución aparte para que quienes adoptan temprano puedan probar sin que todos los demás la reciban.
- **Mantén un changelog.** Agrupa las entradas bajo Added, Changed, Deprecated, Removed, Fixed y Security para que quienes consumen puedan ver qué contiene un incremento.
- **Vigila los cambios a nivel de tipos.** En TypeScript, restringir el tipo de un parámetro, ampliar un tipo de retorno o volver obligatoria una propiedad opcional es incompatible aunque el comportamiento en tiempo de ejecución no cambie.
- **Sal pronto de 0.x.** Quedarte en 0.y.z durante años mientras sistemas de producción dependen de ti no les da ninguna protección a quienes consumen. Entrega la 1.0.0 en cuanto haya usuarios reales que dependan de la API.
- **Nunca vuelvas a publicar.** Si 2.4.1 salió rota, publica 2.4.2. La mayoría de los registros prohíben sobrescribir una versión, y deberías tratar eso como una funcionalidad.

## Usos conocidos

- npm, Yarn y pnpm interpretan los rangos con caret (`^`) y con tilde (`~`) según el versionado semántico, usando la biblioteca `node-semver`.
- Cargo, el administrador de paquetes de Rust, trata un requisito de versión sin adornos como un requisito con caret según las reglas de SemVer.
- Los módulos de Go requieren etiquetas de versión semántica, y un módulo con versión mayor 2 o superior debe incluir la versión mayor en su ruta de importación («semantic import versioning»).
- Composer para PHP y Bundler para Ruby resuelven las restricciones de dependencias usando rangos al estilo de SemVer.
- Los charts de Helm llevan una versión SemVer para el chart mismo.

## Patrones relacionados

- [Versionado de API](../versionado-de-api/): versiona el contrato de una API de red; SemVer versiona un artefacto distribuido.
- [Deprecación de API](../deprecación-de-api/): el proceso que anuncia las eliminaciones antes de la entrega mayor que las realiza.
- [Infierno de dependencias](../infierno-de-dependencias/): el antipatrón del que los rangos de SemVer ayudan a escapar a un resolvedor.
- [Expandir y contraer](../expandir-y-contraer/): mantiene aditivos la mayoría de los cambios para que salgan como entregas menores.
- [Lector tolerante](../lector-tolerante/): hace que quienes consumen sean resilientes a los cambios aditivos, para que las entregas menores de verdad sean seguras.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): verifica que una entrega no rompa a los consumidores conocidos, respaldando el número con pruebas.
- [Principio de equivalencia entre reutilización y liberación](../principio-de-equivalencia-entre-reutilización-y-liberación/): la unidad de reutilización es la unidad de entrega, que es la que recibe un número de versión.
- [Monorepositorio](../monorepositorio/): una alternativa donde los consumidores internos siempre compilan contra la cabeza, lo que reduce la necesidad de rangos de versiones.

## Referencias y lecturas adicionales

- Tom Preston-Werner, «Semantic Versioning 2.0.0». La especificación, incluida la expresión regular oficial. <https://semver.org/spec/v2.0.0.html>
- npm Docs, «About semantic versioning». <https://docs.npmjs.com/about-semantic-versioning>
- npm, `node-semver`, la implementación de referencia de los rangos que usa npm. <https://github.com/npm/node-semver>
- Conventional Commits 1.0.0, una convención de mensajes de commit que corresponde a los incrementos de SemVer. <https://www.conventionalcommits.org/en/v1.0.0/>
- Olivier Lacan, «Keep a Changelog» 1.1.0. <https://keepachangelog.com/en/1.1.0/>
- Russ Cox, «Semantic Import Versioning», research!rsc, 2018. <https://research.swtch.com/vgo-import>
- Hyrum Wright, «Hyrum's Law». <https://www.hyrumslaw.com/>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 21, «Dependency Management». <https://abseil.io/resources/swe-book>
- Calendar Versioning, un esquema alternativo para aplicaciones y entregas basadas en el tiempo. <https://calver.org/>
- Wikipedia, «Software versioning». <https://en.wikipedia.org/wiki/Software_versioning>
