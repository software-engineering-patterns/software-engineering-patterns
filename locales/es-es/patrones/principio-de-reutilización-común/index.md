---
title: Principio de reutilización común
slug: principio-de-reutilización-común
category: principles
kind: principle
summary: No obligues a quienes usan un componente a depender de cosas que no necesitan; las clases que se reutilizan juntas van juntas, y el resto va en otro sitio.
aliases:
  - CRP
  - Common Reuse Principle
tags:
  - package-design
  - component-design
  - reuse
  - dependencies
related:
  - principio-de-segregación-de-interfaces
  - principio-de-cierre-común
  - principio-de-equivalencia-entre-reutilización-y-publicación
  - infierno-de-dependencias
  - principio-de-dependencias-acíclicas
  - objeto-dios
  - bajo-acoplamiento
---
# Principio de reutilización común

## Resumen

El Principio de reutilización común (CRP, por sus siglas en inglés) dice que un componente debería contener solo cosas que quienes lo usan tienden a usar juntas. Si dependes de un componente por una función, dependes de todo él: recibes sus liberaciones, recompilas cuando cambia, arrastras sus dependencias transitivas y heredas sus errores y vulnerabilidades. El CRP te pide mantener separadas las clases que no se reutilizan juntas, para que ningún consumidor pague por código que nunca llama.

## Enunciado

La formulación de Robert C. Martin en *Clean Architecture* es: «No obligues a quienes usan un componente a depender de cosas que no necesitan».

Su formulación anterior, en *Agile Software Development: Principles, Patterns, and Practices*, plantea el lado positivo: las clases de un paquete se reutilizan juntas, y si reutilizas una de las clases de un paquete, las reutilizas todas.

El CRP es, por lo tanto, una afirmación sobre qué clases *no* deberían compartir un componente tanto como sobre cuáles sí. Las clases que están muy ligadas entre sí (una colección y sus iteradores, un agregado y sus tipos de valor) van juntas. Las clases que solo comparten un tema, como las «utilidades», no.

## Origen

Martin introdujo el CRP en su columna de 1996 en *C++ Report* «Granularity», junto con el [Principio de equivalencia entre reutilización y publicación](../principio-de-equivalencia-entre-reutilización-y-publicación/) y el [Principio de cierre común](../principio-de-cierre-común/). Los tres son los principios de [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) de componentes, reunidos en su libro de 2002 y reformulados para los componentes en *Clean Architecture* (2017).

Martin describe el CRP como la versión genérica del [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/) (ISP). El ISP dice que un cliente no debería depender de métodos que no usa; el CRP dice que un cliente no debería depender de clases (o de módulos completos) que no usa. Ambos descansan en la misma observación: depender de cualquier cosa es depender de todo eso, porque un cambio en cualquier parte puede obligarte a recompilar, volver a probar o volver a desplegar.

## Explicación

Cuando tu servicio depende de un componente, tres cosas fluyen de ese componente hacia ti:

- **Las liberaciones.** Cada versión nueva es una decisión para ti: actualizar, probar, desplegar o quedarte atrás. Si el componente agrupa diez cosas sin relación, recibes liberaciones por cambios en nueve cosas que no usas.
- **Las dependencias transitivas.** Lo que el componente importa, tú lo importas. Un auxiliar diminuto que está junto a un renderizador de PDF arrastra el renderizador, sus fuentes y sus bindings nativos a tu compilación. Así suele empezar el [Infierno de dependencias](../infierno-de-dependencias/).
- **El riesgo.** Una vulnerabilidad en cualquier parte del componente es un hallazgo contra tu servicio. Los escáneres de seguridad no saben que solo llamas a `formatMoney`.

En el código del navegador hay una cuarta: el tamaño del bundle. El tree shaking ayuda cuando una biblioteca está escrita para ello, pero los módulos con efectos secundarios, los archivos barril que reexportan todo y los paquetes CommonJS a menudo lo frustran.

La receta del CRP es dividir los componentes según las líneas de los consumidores. Pregunta: ¿qué clases usa cada consumidor? Si los consumidores se agrupan en conjuntos que usan partes disjuntas, cada conjunto sugiere un componente.

El culpable habitual es el paquete «common», «shared» o «utils». Empieza pequeño y crece por acumulación, porque añadir un auxiliar ahí es la forma más fácil de compartirlo. Dos años después contiene formato de fechas, un envoltorio de cliente HTTP, un lector de banderas de funcionalidades, generación de PDF y un cargador a S3, y cada servicio de la empresa depende de él. Es el primo a nivel de componente del [Objeto dios](../objeto-dios/).

El CRP tira hacia componentes pequeños. Eso lo pone en tensión tanto con el REP (que favorece menos unidades de liberación y más grandes para reducir el coste) como con el CCP (que favorece agrupar las cosas que cambian juntas, sin importar quién las usa). El consejo de Martin es que el equilibrio cambia a lo largo de la vida de un proyecto: al principio, lo que más importa es la facilidad de desarrollo y el CCP lleva la delantera; a medida que otros equipos empiezan a reutilizar el código, el CRP gana peso.

## Ejemplo

El equipo de plataforma de una tienda es dueño de `@shop/common`. Seis servicios dependen de él. Antes de dividirlo, el equipo quiere datos sobre quién usa qué, así que escribe un pequeño analizador con la API del compilador de TypeScript que registra qué importaciones con nombre toma cada consumidor del paquete.

```typescript
// tools/import-usage.ts
import { readFile } from "node:fs/promises";
import ts from "typescript";

export async function namedImportsFrom(files: readonly string[], packageName: string): Promise<Set<string>> {
  const used = new Set<string>();
  for (const file of files) {
    const source = ts.createSourceFile(file, await readFile(file, "utf8"), ts.ScriptTarget.ES2022, true);
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const specifier = statement.moduleSpecifier.text;
      if (specifier !== packageName && !specifier.startsWith(`${packageName}/`)) continue;
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) used.add((element.propertyName ?? element.name).text);
      } else if (bindings && ts.isNamespaceImport(bindings)) {
        used.add("*"); // namespace import: cannot tell, assume everything
      }
    }
  }
  return used;
}

export interface UsageReport { consumer: string; used: string[]; unusedShare: number }

export function report(exported: readonly string[], usage: ReadonlyMap<string, Set<string>>): UsageReport[] {
  return [...usage].map(([consumer, used]) => {
    const names = used.has("*") ? [...exported] : exported.filter((e) => used.has(e));
    return { consumer, used: names, unusedShare: 1 - names.length / exported.length };
  });
}
```

Ejecutarlo sobre los seis servicios produce una imagen clara:

```typescript
const exported = ["Money", "formatMoney", "parseMoney", "renderInvoicePdf", "uploadToBucket", "isFeatureEnabled", "retry"];

const usage = new Map<string, Set<string>>([
  ["checkout", new Set(["Money", "formatMoney", "retry", "isFeatureEnabled"])],
  ["catalog", new Set(["Money", "formatMoney"])],
  ["invoicing", new Set(["Money", "formatMoney", "renderInvoicePdf", "uploadToBucket"])],
  ["search", new Set(["isFeatureEnabled", "retry"])],
]);

for (const r of report(exported, usage)) {
  console.log(`${r.consumer}: uses ${r.used.length} of ${exported.length} (${Math.round(r.unusedShare * 100)}% unused)`);
}
// checkout: uses 4 of 7 (43% unused)
// catalog: uses 2 of 7 (71% unused)
// invoicing: uses 4 of 7 (43% unused)
// search: uses 2 of 7 (71% unused)
```

El servicio de catálogo usa solo los tipos de dinero, y aun así incluye en su imagen de contenedor el renderizador de PDF y sus dependencias nativas de fuentes, y se volvió a desplegar tres veces el trimestre pasado por correcciones en el diseño de las facturas. Los grupos son obvios: dinero (que usan casi todos), resiliencia y banderas (que usan los servicios de backend) y documentos (que usa solo la facturación). El equipo divide en consecuencia.

```typescript
// @shop/money: tiny, stable, used everywhere
export interface Money { readonly amountMinor: number; readonly currency: string }

export function formatMoney(money: Money, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: money.currency }).format(money.amountMinor / 100);
}

// @shop/documents: heavy dependencies, used by invoicing only
import type { Money } from "@shop/money";
import { formatMoney } from "@shop/money";

export interface InvoiceLine { description: string; quantity: number; unitPrice: Money }

export async function renderInvoicePdf(invoiceNumber: string, lines: readonly InvoiceLine[]): Promise<Uint8Array> {
  const rows = lines.map((l) => `${l.quantity} x ${l.description} @ ${formatMoney(l.unitPrice)}`);
  return renderPdf({ title: `Invoice ${invoiceNumber}`, rows }); // wraps the PDF engine
}

declare function renderPdf(doc: { title: string; rows: string[] }): Promise<Uint8Array>;

// catalog service: now depends on @shop/money only
import { formatMoney } from "@shop/money";

export function priceLabel(amountMinor: number): string {
  return formatMoney({ amountMinor, currency: "USD" });
}
```

El servicio de catálogo ahora tiene una sola dependencia pequeña que cambia rara vez. Las correcciones del diseño de las facturas liberan `@shop/documents` y no tocan a nadie más. El tipo `Money` y su formato se quedaron juntos porque cada consumidor que usa uno usa el otro.

## Cuándo usarlo

- Un paquete compartido lo consumen varios equipos o servicios que usan cada uno una porción distinta de él.
- Los consumidores se quejan de actualizaciones, recompilaciones o nuevos despliegues disparados por cambios que no les importan.
- Un consumidor ligero arrastra dependencias transitivas pesadas (módulos nativos, SDK grandes) a través de un paquete compartido.
- El escaneo de seguridad señala vulnerabilidades en partes de una dependencia que el servicio nunca llama.
- Publicas una biblioteca para usuarios externos que valoran las dependencias pequeñas y enfocadas y los bundles pequeños.

## Cuándo no usarlo

- Dentro de un solo desplegable que se compila y se publica como una unidad, donde depender de un módulo que no usas no cuesta nada en el momento de liberar.
- Cuando dividir separaría clases que siempre cambian juntas; el [Principio de cierre común](../principio-de-cierre-común/) normalmente debería ganar mientras el código es joven y sobre todo se está cambiando.
- Cuando el coste de liberación de muchos paquetes pequeños pesa más que el coste del código innecesario (por ejemplo, un equipo que todavía no puede automatizar la publicación).
- Cuando el tree shaking y las exportaciones por subruta ya les dan a los consumidores el aislamiento que necesitan sin unidades de liberación separadas. A veces la corrección más barata son entradas `"exports"` en un paquete en lugar de cinco paquetes.

## Cómo aplicar el principio

1. **Recopila datos de uso.** Escanea las importaciones de los consumidores, como en el ejemplo, o usa el grafo de módulos de tu herramienta de compilación. Anota qué partes usa cada consumidor.
2. **Encuentra los grupos.** Agrupa las exportaciones que casi siempre se usan juntas. Las exportaciones que usa un consumidor y que los demás nunca tocan son candidatas a salir.
3. **Mira el peso transitivo.** Incluso un grupo de tamaño parecido merece su propio componente si trae consigo dependencias pesadas.
4. **Divide, y conserva el paquete antiguo como fachada por un tiempo.** Reexporta desde los paquetes nuevos en el antiguo y márcalo como obsoleto, para que los consumidores puedan migrar con su propio calendario. Esto respeta el [Principio de equivalencia entre reutilización y publicación](../principio-de-equivalencia-entre-reutilización-y-publicación/).
5. **Revisa el grafo.** Los componentes nuevos no deben formar ciclos (ver el [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/)). Los tipos compartidos normalmente van en el paquete más estable y más pequeño, y los paquetes más pesados dependen de él.
6. **Deja de añadir a «common».** Pon el código compartido nuevo en un componente nombrado según lo que hace. Un nombre como `money` o `documents` resiste la acumulación mucho mejor que `utils`.

## Mal uso y límites

Llevado al extremo, el CRP produce un paquete por función. El incidente de left-pad de 2016, en el que quitar un paquete de npm de once líneas rompió compilaciones en todo el ecosistema de JavaScript, muestra el coste de un grafo de dependencias hecho de partes muy pequeñas: cada paquete es una liberación, una persona que lo mantiene y un riesgo para la cadena de suministro. Pequeño es bueno; microscópico no.

El CRP tampoco puede ver el futuro. Un consumidor que hoy solo usa los tipos de dinero puede necesitar los documentos el próximo trimestre. Está bien: depender de dos componentes es fácil. El error es mantener todo junto «por si acaso».

Por último, «usado junto» no es lo mismo que «relacionado». Dos auxiliares pueden tratar ambos de fechas y aun así tener consumidores completamente distintos. Al CRP le importa el uso, no el tema, y por eso los cajones de sastre nombrados por tema, como «date-utils», todavía pueden violarlo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los consumidores reciben solo las liberaciones que los afectan | Más componentes, cada uno con su coste de liberación y de mantenimiento |
| Árboles de dependencias transitivas, imágenes y bundles más pequeños | Una sola funcionalidad puede necesitar cambios en varios componentes pequeños |
| Menor superficie de ataque y menos hallazgos de vulnerabilidades irrelevantes | Requiere datos de uso y una revisión periódica |
| Nombres y propósitos de componentes más claros | Llevado al exceso, produce un grafo frágil de paquetes diminutos |

La tensión central es, de nuevo, entre las personas que reutilizan un componente y las que lo cambian. El CRP protege a los consumidores del código que no usan; el Principio de cierre común protege a quienes mantienen de repartir un cambio en muchos lugares. Una buena frontera de componente es una con la que ambos grupos pueden vivir, y su ubicación se mueve a medida que crece el número de consumidores.

## Patrones relacionados

- [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/): la misma idea para los métodos de una interfaz; el CRP la aplica a componentes completos.
- [Principio de cierre común](../principio-de-cierre-común/): la fuerza opuesta, que junta en un componente el código que cambia junto.
- [Principio de equivalencia entre reutilización y publicación](../principio-de-equivalencia-entre-reutilización-y-publicación/): el tercer principio de cohesión, que hace de cada componente una unidad de liberación versionada.
- [Infierno de dependencias](../infierno-de-dependencias/): un resultado común de ignorar el CRP (árboles transitivos inflados) y de exagerarlo (demasiados paquetes diminutos).
- [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/): dividir componentes no debe crear ciclos.
- [Objeto dios](../objeto-dios/): el análogo a nivel de clase de un paquete «common» que no deja de crecer.
- [Bajo acoplamiento](../bajo-acoplamiento/): la meta más amplia a la que sirve el CRP a nivel de componentes.

## Referencias y lecturas adicionales

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, capítulo 13, «Component Cohesion». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, «Granularity», *C++ Report*, noviembre-diciembre de 1996.
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 21, «Dependency Management».
- Documentación de TypeScript, «Using the Compiler API». <https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API>
- Documentación de Node.js, «Modules: Packages», sobre el campo `exports`. <https://nodejs.org/api/packages.html>
- Wikipedia, «Package principles». <https://en.wikipedia.org/wiki/Package_principles>
- Wikipedia, «npm left-pad incident». <https://en.wikipedia.org/wiki/Npm_left-pad_incident>
