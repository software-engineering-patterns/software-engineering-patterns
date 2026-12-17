---
title: Principio de equivalencia entre reutilización y publicación
slug: principio-de-equivalencia-entre-reutilización-y-publicación
category: principles
kind: principle
summary: Lo que compartes para reutilizar debe empaquetarse, versionarse y liberarse como una unidad, para que quienes dependen de ello puedan elegir cuándo adoptar los cambios.
aliases:
  - REP
  - Principio de equivalencia de reutilización y liberación
  - Reuse-Release Equivalence Principle
  - Release Reuse Equivalency Principle
tags:
  - package-design
  - component-design
  - versioning
  - reuse
related:
  - principio-de-cierre-común
  - principio-de-reutilización-común
  - versionado-semántico
  - infierno-de-dependencias
  - programación-de-copiar-y-pegar
  - principio-de-dependencias-acíclicas
  - módulo
---
# Principio de equivalencia entre reutilización y publicación

## Resumen

El Principio de equivalencia entre reutilización y publicación (REP, por sus siglas en inglés) dice que la unidad que reutilizas y la unidad que liberas son la misma cosa. Si quieres que otros equipos dependan de tu código, tienes que darles algo con un nombre, un número de versión, notas de la versión y una promesa de compatibilidad. El código que se comparte de cualquier otra forma (copiado, incluido sin versiones o tomado de la punta de la rama principal de otra persona) no se está reutilizando de verdad; se está tomando prestado, y se rompe sin aviso.

## Enunciado

Robert C. Martin lo enuncia así: «El gránulo de reutilización es el gránulo de liberación».

De ahí se siguen dos consecuencias. Primero, un componente reutilizable debe seguirse mediante un proceso de liberación y recibir números de versión, para que quienes lo usan puedan decidir qué versión usar y cuándo actualizar. Segundo, las clases y los módulos agrupados en un componente deberían tener sentido juntos como un todo liberable: quien lo usa debería poder leer las notas de la versión y entender qué cambió en una cosa coherente, no en un cajón de sastre de utilidades sin relación.

## Origen

Martin introdujo el REP en «Granularity», una columna de 1996 en *C++ Report*, como el primero de tres principios de [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) de paquetes. Los otros dos son el [Principio de cierre común](../principio-de-cierre-común/) y el [Principio de reutilización común](../principio-de-reutilización-común/). Los primeros escritos de Martin lo llamaban Release Reuse Equivalency Principle; *Clean Architecture* usa el nombre Reuse/Release Equivalence Principle. La columna se amplió después en *Agile Software Development: Principles, Patterns, and Practices* (2002) y se reformuló para los componentes en *Clean Architecture* (2017).

Cuando Martin lo escribió por primera vez, la reutilización en los equipos de C++ a menudo significaba copiar archivos fuente de un proyecto a otro. Los gestores de paquetes que hacen baratas las liberaciones versionadas (Maven, npm, NuGet, Cargo y los demás) llegaron después, y convirtieron el REP de un consejo en el flujo de trabajo por defecto. El principio sigue importando porque las herramientas hacen fácil liberar sin hacerlo disciplinado.

## Explicación

Imagina que un equipo de plataforma escribe una biblioteca de precios y les dice a los equipos de pago y de facturación que «simplemente la importen de la carpeta compartida». Cada commit que hace el equipo de plataforma llega de inmediato a ambos consumidores. Un martes, el equipo de plataforma renombra un campo y corrige una regla de redondeo. El pago se rompe en producción porque nadie ahí sabía que venía el cambio; la facturación empieza en silencio a producir totales distintos. Ninguno de los consumidores pudo decir «todavía no», porque no había un «todavía»: solo existía el estado actual de la carpeta.

Esa situación es lo que el REP descarta. Reutilizar significa depender del código de otra persona sin leerlo ni ser su dueño. Eso solo funciona si:

- **Los cambios llegan en liberaciones discretas e identificables.** Puedes decir «estamos en la 3.4.1» y saber exactamente qué código es ese.
- **Tú eliges cuándo actualizar.** Una liberación nueva no te llega hasta que la pides, así que puedes programar el trabajo y probarlo.
- **Las liberaciones comunican la intención.** Un esquema de versiones como el [Versionado semántico](../versionado-semántico/) y un registro de cambios te dicen si una actualización es segura o requerirá trabajo.
- **Quien escribe el componente da soporte a las liberaciones anteriores por un tiempo.** Como mínimo, te dice cuánto tiempo recibirá correcciones una versión mayor.

La segunda mitad del principio trata de la cohesión. Si un componente agrupa el formato de monedas, un auxiliar de reintentos y el motor de impuestos, entonces cada liberación mezcla responsabilidades. Un equipo que solo quiere el auxiliar de reintentos recibe una versión nueva cada vez que cambian las reglas de impuestos, y tiene que leer un registro de cambios lleno de cosas que no le importan. La prueba de cohesión del REP es: ¿entendería quien lo usa las liberaciones de este componente como cambios a una sola cosa? Si no, divídelo.

El REP es el más permisivo de los tres principios de cohesión. Tira hacia componentes más grandes, porque cada liberación tiene un coste fijo (versionar, publicar, documentar) y menos componentes más grandes significan menos liberaciones que gestionar. El Principio de cierre común también tira hacia agrupar las cosas que cambian juntas. El Principio de reutilización común tira en sentido contrario, hacia componentes pequeños para que quienes los usan no dependan de cosas que no necesitan. Martin dibuja los tres como un triángulo de tensión en *Clean Architecture*: favorece el REP y el CCP y obtienes componentes cómodos para quienes los mantienen pero que disparan liberaciones innecesarias para quienes los usan; favorece el CRP y el REP y obtienes componentes agradables de reutilizar pero caros de cambiar.

## Ejemplo

Una tienda tiene un monorepo con varios paquetes de workspace. `@shop/pricing` lo consumen el servicio de pago y el servicio de facturación, que viven en otros repositorios. El equipo adopta el REP publicando `@shop/pricing` en un registro interno con versiones semánticas y añadiendo a la integración continua una compuerta de liberación que se niega a publicar un paquete cuya superficie pública cambió sin el incremento de versión correspondiente.

```typescript
// tools/release-gate.ts
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";

interface PackageManifest {
  name: string;
  version: string;
  private?: boolean;
}

type Bump = "none" | "patch" | "minor" | "major";

function parseVersion(version: string): [number, number, number] {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Unsupported version "${version}"`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function bumpBetween(previous: string, current: string): Bump {
  const [pMaj, pMin, pPat] = parseVersion(previous);
  const [cMaj, cMin, cPat] = parseVersion(current);
  if (cMaj > pMaj) return "major";
  if (cMaj === pMaj && cMin > pMin) return "minor";
  if (cMaj === pMaj && cMin === pMin && cPat > pPat) return "patch";
  return "none";
}

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

export async function checkPackage(dir: string): Promise<string[]> {
  const manifest = JSON.parse(await readFile(path.join(dir, "package.json"), "utf8")) as PackageManifest;
  if (manifest.private) return [];

  const tagPrefix = `${manifest.name}@`;
  const lastTag = git("tag", "--list", `${tagPrefix}*`, "--sort=-v:refname").split("\n")[0];
  if (!lastTag) return []; // first release

  const changedFiles = git("diff", "--name-only", lastTag, "HEAD", "--", dir).split("\n").filter(Boolean);
  if (changedFiles.length === 0) return [];

  const problems: string[] = [];
  const bump = bumpBetween(lastTag.slice(tagPrefix.length), manifest.version);
  if (bump === "none") {
    problems.push(`${manifest.name}: ${changedFiles.length} files changed since ${lastTag} but version is still ${manifest.version}`);
  }

  const publicApiChanged = changedFiles.some((f) => f.endsWith("src/index.ts") || f.endsWith("api-report.md"));
  if (publicApiChanged && bump === "patch") {
    problems.push(`${manifest.name}: public API changed, so a patch release is not enough`);
  }

  const changelog = await readFile(path.join(dir, "CHANGELOG.md"), "utf8").catch(() => "");
  if (!changelog.includes(`## ${manifest.version}`)) {
    problems.push(`${manifest.name}: CHANGELOG.md has no entry for ${manifest.version}`);
  }
  return problems;
}

const packages = process.argv.slice(2);
const problems = (await Promise.all(packages.map(checkPackage))).flat();
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
}
```

Los consumidores dependen entonces de una versión liberada en lugar de una ruta:

```typescript
// checkout-service/src/totals.ts
// package.json: "@shop/pricing": "^3.4.0"
import { priceCart, type CartLine, type PricedCart } from "@shop/pricing";

export function totalsForCheckout(lines: CartLine[], region: string): PricedCart {
  const priced = priceCart(lines, { region, roundingMode: "half-even" });
  if (priced.total.amountMinor < 0) throw new Error("Negative total after discounts");
  return priced;
}
```

Cuando el equipo de plataforma publica la 4.0.0 con el campo renombrado, el pago sigue en la 3.4.x hasta que su propio equipo programa la actualización, lee el registro de cambios y se ajusta. La facturación hace lo mismo con su propio calendario. El equipo de plataforma, por su parte, prometió llevar las correcciones a la 3.x durante seis meses, así que ninguno de los consumidores se ve obligado a actualizar con prisa.

Fíjate en lo que la compuerta de liberación no verifica: no decide si un cambio es incompatible. Eso todavía requiere juicio humano, con ayuda de herramientas que extraen la API pública (como API Extractor para TypeScript). El REP exige un proceso de liberación; no automatiza el buen juicio sobre lo que significa una liberación.

## Cuándo usarlo

- El código lo consume otro equipo, otro repositorio u otra organización, y los consumidores despliegan con su propio calendario.
- Publicas una biblioteca, un SDK o un paquete cliente en un registro, interno o público.
- Varios servicios comparten un paquete «común» y las actualizaciones siguen rompiendo a alguien de forma inesperada.
- Estás decidiendo si un conjunto de módulos pertenece a un paquete o a varios, y quieres verificar que las liberaciones de cada paquete se leerían como una sola historia coherente.
- Estás reemplazando el compartir con copiar y pegar entre proyectos por una reutilización real.

## Cuándo no usarlo

- Dentro de una sola aplicación desplegable que mantiene un solo equipo, donde todos los módulos cambian y se publican juntos. Versionar por separado las carpetas internas añade ceremonia sin ningún consumidor que se beneficie.
- En un monorepo que deliberadamente compila y despliega todo desde un solo commit («vivir en la punta»), donde los consumidores se actualizan de forma atómica en el mismo cambio. El monorepo todavía necesita disciplina, pero la disciplina es la refactorización atómica, no las liberaciones por paquete.
- En los prototipos desechables y las exploraciones, donde no hay reutilización que proteger.
- Cuando la «reutilización» es un auxiliar de diez líneas. Copiar una función diminuta y estable a veces es más barato que añadir una dependencia (ver las ventajas y desventajas más abajo).

## Cómo aplicar el principio

1. **Decide quiénes son los consumidores.** El REP importa en proporción a lo independientes que sean. Otro equipo en otro repositorio necesita liberaciones versionadas; una carpeta hermana en el mismo desplegable no.
2. **Elige un esquema de versiones y cíñete a él.** El Versionado semántico es la elección común. Documenta qué cuenta como un cambio incompatible, incluido el comportamiento, no solo los tipos.
3. **Automatiza la publicación, no el juicio.** Herramientas como Changesets, semantic-release o Lerna pueden incrementar versiones, escribir registros de cambios y publicar. Una persona todavía decide si un cambio es incompatible.
4. **Mantén coherentes las liberaciones de cada componente.** Si un registro de cambios suele listar cambios sin relación, divide el componente según las líneas que sugiere el [Principio de cierre común](../principio-de-cierre-común/).
5. **Publica una política de soporte.** Di cuánto tiempo reciben correcciones las versiones mayores anteriores, y marca como obsoleto antes de quitar.
6. **Haz explícita la API pública.** Exporta desde el punto de entrada del paquete solo lo que piensas mantener. Todo lo demás es un detalle de implementación que puede cambiar en un parche.

## Mal uso y límites

La mala lectura más común es «cada módulo debería ser su propio paquete versionado». Eso produce docenas de paquetes diminutos, cada uno con su propio coste de liberación, y un grafo de dependencias tan fino que las actualizaciones se convierten en un [Infierno de dependencias](../infierno-de-dependencias/): dependencias en diamante, conflictos de versiones y liberaciones coordinadas entre muchos paquetes para una sola funcionalidad.

El fallo opuesto es un solo paquete «common» o «utils» que junta todo lo compartido. Cumple el REP en el sentido estrecho (está versionado) y lo incumple en espíritu (sus liberaciones no tratan de una sola cosa). También viola el Principio de reutilización común, porque cada consumidor depende de todo él.

El REP tampoco dice nada sobre si la reutilización es una buena idea en primer lugar. Una dependencia es una relación de largo plazo. Para fragmentos de lógica pequeños y estables, la duplicación puede ser más barata que el acoplamiento, que es la tensión con la que tiene que vivir el principio [No te repitas](../no-te-repitas/). El REP te dice cómo reutilizar con responsabilidad una vez que decidiste hacerlo; no te dice que reutilices.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los consumidores controlan cuándo adoptan los cambios | Coste de liberación: versiones, registros de cambios, publicación, ventanas de soporte |
| Los cambios son identificables y reversibles por versión | Los consumidores pueden quedarse atrás mucho tiempo, y las versiones antiguas se acumulan |
| Las notas de la versión hacen visible el impacto de una actualización | Quienes mantienen deben dar soporte a varias versiones a la vez |
| Fomenta fronteras coherentes entre componentes | Empuja hacia componentes más grandes, lo que puede chocar con el Principio de reutilización común |
| Permite la reutilización a través de fronteras organizacionales | Demasiados paquetes finos llevan al infierno de dependencias |

La tensión central está entre la libertad de quien escribe para cambiar y la libertad de quien consume para quedarse donde está. Las liberaciones les dan estabilidad a los consumidores, y cada liberación es un coste que paga quien escribe para darla. La granularidad correcta está donde las liberaciones de un componente son lo bastante frecuentes para entregar valor y lo bastante coherentes para que cada una merezca la atención de un consumidor.

## Patrones relacionados

- [Principio de cierre común](../principio-de-cierre-común/): agrupa el código que cambia junto, lo que mantiene enfocada cada liberación.
- [Principio de reutilización común](../principio-de-reutilización-común/): el contrapeso, que mantiene los componentes lo bastante pequeños para que los consumidores no se vean obligados a adoptar liberaciones que no necesitan.
- [Versionado semántico](../versionado-semántico/): la forma más común de hacer que las liberaciones comuniquen la compatibilidad.
- [Infierno de dependencias](../infierno-de-dependencias/): lo que pasa cuando los componentes versionados se multiplican sin cuidado.
- [Programación de copiar y pegar](../programación-de-copiar-y-pegar/): la forma de «reutilización» que el REP reemplaza.
- [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/): las liberaciones solo funcionan si el grafo de componentes no tiene ciclos que obliguen a liberar al unísono.
- [Módulo](../módulo/): la unidad a nivel de código con la que se construyen los componentes.

## Referencias y lecturas adicionales

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, capítulo 13, «Component Cohesion». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, «Granularity», *C++ Report*, noviembre-diciembre de 1996.
- Tom Preston-Werner, «Semantic Versioning 2.0.0». <https://semver.org/>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 21, «Dependency Management». Trata las liberaciones versionadas frente a «vivir en la punta».
- Documentación de npm, «workspaces». <https://docs.npmjs.com/cli/v10/using-npm/workspaces>
- Wikipedia, «Package principles». <https://en.wikipedia.org/wiki/Package_principles>
- Wikipedia, «Software versioning». <https://en.wikipedia.org/wiki/Software_versioning>
