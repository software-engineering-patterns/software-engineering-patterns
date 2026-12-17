---
title: Módulo de dominio
slug: módulo-de-dominio
category: domain-driven-design
kind: pattern
summary: Un grupo con nombre de conceptos de dominio muy relacionados dentro de un contexto delimitado, elegido para que su frontera cuente parte de la historia del modelo y mantenga bajo el acoplamiento entre grupos.
aliases:
  - Paquete
  - Módulo (DDD)
  - Module
  - Package
tags:
  - domain-driven-design
  - modularity
  - cohesion
  - code-organization
related:
  - contexto-delimitado
  - lenguaje-ubicuo
  - agregado
  - módulo
  - monolito-modular
  - alta-cohesión
  - bajo-acoplamiento
  - principio-de-dependencias-acíclicas
---
# Módulo de dominio

## Resumen

En el diseño guiado por el dominio, un módulo agrupa las partes de un modelo que van juntas conceptualmente, como los agregados, los objetos de valor y los servicios de «facturación», y le da a ese grupo un nombre tomado del lenguaje ubicuo. Los módulos dividen un solo contexto delimitado en capítulos que quien lee puede entender de uno en uno. Sus fronteras son parte del diseño, así que merecen el mismo cuidado y la misma refactorización que las clases.

## También conocido como

Paquete (Package), por la construcción de Java que tenía en mente Eric Evans. En TypeScript la unidad suele ser un directorio con un punto de entrada `index.ts`, o un paquete del workspace. Esta entrada trata del patrón de modelado de DDD. La entrada orientada a objetos [Módulo](../módulo/) cubre el modismo a nivel de código de ocultar estado y funciones detrás de una pequeña API exportada, que empezó como un truco de closures de JavaScript; los módulos de DDD suelen usar ese mecanismo, pero su propósito es dividir un modelo por significado.

## Intención

Contar la historia del modelo con un grano más grueso que el de las clases, para que las personas puedan entender un modelo grande por partes, y para que la estructura física del código siga la estructura conceptual del dominio, con alta cohesión dentro de cada módulo y bajo acoplamiento entre ellos.

## Problema

Un contexto de facturación empieza pequeño, con una carpeta por rol técnico: `entities/`, `services/`, `repositories/`, `events/`. Dos años después `entities/` contiene sesenta archivos. Las facturas, las notas de crédito, los planes de pago, las cartas de reclamación de deuda, las reglas de impuestos y las listas de precios están lado a lado en orden alfabético. Una persona desarrolladora que trabaja en cobros abre cinco carpetas para seguir un concepto. Nada en la disposición dice que cobros depende de facturación pero no al revés, así que alguien importa un helper de cobros en el agregado de factura, y ahora los dos no pueden entenderse ni cambiarse por separado. Cuando el equipo quiere separar los cobros en su propio servicio, nadie puede decir dónde están las costuras.

Las personas expertas en el dominio nunca organizaron su pensamiento por «entidades» y «servicios». Hablan de facturación, cobros y precios. El código perdió el vocabulario que ellas usan para el panorama general.

## Contexto y fuerzas

- **Límites cognitivos.** Las personas solo pueden tener en mente unos cuantos conceptos a la vez. Un modelo de cientos de clases necesita una estructura de nivel más alto.
- **El lenguaje ubicuo también tiene palabras grandes.** Las personas expertas nombran áreas de su trabajo, y esos nombres deberían aparecer en el código, como se describe en [Lenguaje ubicuo](../lenguaje-ubicuo/).
- **Cohesión y acoplamiento.** La [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) trata de que las cosas que cambian juntas se queden juntas; el [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) trata de cuánto necesita saber una parte de otra. Los buenos módulos suben la primera y bajan el segundo.
- **La separación técnica en capas también es real.** El código de persistencia y el código de dominio deberían mantenerse aparte, y esa presión empuja a organizar por capa.
- **Las fronteras se endurecen.** Una vez que existe la frontera de un módulo, las importaciones y los hábitos del equipo se acumulan a su alrededor. Renombrar o dividir los módulos después es costoso, así que muchos equipos nunca lo hacen.
- **Valores predeterminados de las herramientas.** Los frameworks y los generadores a menudo crean la estructura por tipo técnico, lo que empuja a los equipos en la dirección equivocada.

## Solución

Organiza la capa de dominio de un contexto delimitado en módulos nombrados según conceptos del dominio. Elige las fronteras de los módulos como eliges las fronteras de las clases: alrededor de conceptos que son cohesivos, que cambian juntos y que las personas expertas discuten juntos. Luego haz deliberada la interfaz de cada módulo:

- **Nombra los módulos con el lenguaje ubicuo.** `invoicing`, `collections`, `pricing`, nunca `utils` ni `models`.
- **Pon un agregado y todo lo que le pertenece en el mismo módulo.** Dividir un [Agregado](../agregado/) entre módulos oculta su frontera de consistencia.
- **Expón una superficie pública pequeña.** Cada módulo tiene un punto de entrada que exporta lo que otros módulos pueden usar. Todo lo demás es interno.
- **Mantén las dependencias en un solo sentido.** Ordena los módulos para que las dependencias formen un grafo acíclico dirigido, siguiendo el [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/). Si dos módulos se necesitan mutuamente, la frontera probablemente está mal, o un [Evento de dominio](../evento-de-dominio/) debería reemplazar la llamada en sentido inverso.
- **Separa en capas dentro de los módulos, no a través de ellos.** Pon el código de dominio de un concepto en su módulo; los adaptadores de infraestructura pueden vivir en una estructura paralela o en una subcarpeta `infrastructure` del módulo, siempre que el código de dominio no dependa de ellos.
- **Refactoriza los módulos a medida que el modelo se profundiza.** Evans señala que los módulos tienden a congelarse mientras las clases evolucionan. Trata el nombre o la frontera engañosa de un módulo como un problema del modelo y corrígelo.

Los participantes son los **módulos** mismos, sus **interfaces públicas**, las **dependencias** entre ellos y las **comprobaciones** (ajustes del compilador, reglas de lint, pruebas de arquitectura) que mantienen honestas esas dependencias.

Un módulo no es un [Contexto delimitado](../contexto-delimitado/). Todos los módulos de un contexto delimitado comparten un modelo y un lenguaje ubicuo; un término significa lo mismo en cada módulo del contexto. Cuando una palabra empieza a significar cosas distintas en módulos distintos, encontraste una frontera de contexto delimitado, no una frontera de módulo.

## Estructura

```mermaid
flowchart TB
    subgraph Billing["Billing bounded context"]
        Pricing["pricing<br/>PriceList, TaxRule"]
        Invoicing["invoicing<br/>Invoice, CreditNote"]
        Collections["collections<br/>PaymentPlan, DunningLetter"]
    end
    Invoicing --> Pricing
    Collections --> Invoicing
    Collections -.->|subscribes to InvoiceOverdue| Invoicing
```

El contexto de facturación contiene tres módulos. `pricing` es el más estable y no depende de nada más. `invoicing` usa pricing para calcular los totales. `collections` depende de la interfaz pública de invoicing y reacciona a sus eventos, pero invoicing no sabe nada de collections. Cada flecha pasa solo por el punto de entrada público de un módulo.

## Ejemplo

La disposición de archivos del contexto de facturación, organizada por concepto del dominio:

```text
src/billing/
  pricing/
    index.ts            // public: PriceList, Money, TaxRule
    price-list.ts
    tax-rule.ts
  invoicing/
    index.ts            // public: Invoice, InvoiceId, InvoiceOverdue, InvoiceRepository
    invoice.ts
    invoice-number-sequence.ts   // internal
  collections/
    index.ts            // public: DunningPolicy, startDunning
    payment-plan.ts
    dunning-letter.ts
    dunning-policy.ts
```

El punto de entrada de `invoicing` exporta solo lo que los otros módulos deberían usar. Su secuencia de numeración interna no se exporta.

```typescript
// src/billing/invoicing/index.ts
export { Invoice, type InvoiceId } from "./invoice.js";
export type { InvoiceOverdue } from "./invoice.js";
export type { InvoiceRepository } from "./invoice.js";

// src/billing/invoicing/invoice.ts
import { type Money, addMoney } from "../pricing/index.js";
import { nextInvoiceNumber } from "./invoice-number-sequence.js";

export type InvoiceId = string & { readonly __brand: "InvoiceId" };

export interface InvoiceOverdue {
  type: "InvoiceOverdue";
  invoiceId: InvoiceId;
  customerId: string;
  amountDue: Money;
  daysOverdue: number;
}

export interface InvoiceRepository {
  findOverdue(asOf: Date): Promise<Invoice[]>;
}

export class Invoice {
  private constructor(
    readonly id: InvoiceId,
    readonly number: string,
    readonly customerId: string,
    readonly dueDate: Date,
    private readonly lineTotals: readonly Money[],
  ) {}

  static issue(id: InvoiceId, customerId: string, dueDate: Date, lineTotals: Money[]): Invoice {
    if (lineTotals.length === 0) throw new Error("An invoice needs at least one line");
    return new Invoice(id, nextInvoiceNumber(dueDate), customerId, dueDate, lineTotals);
  }

  get total(): Money {
    return this.lineTotals.reduce(addMoney);
  }

  overdueEvent(asOf: Date): InvoiceOverdue | undefined {
    const days = Math.floor((asOf.getTime() - this.dueDate.getTime()) / 86_400_000);
    if (days <= 0) return undefined;
    return { type: "InvoiceOverdue", invoiceId: this.id, customerId: this.customerId, amountDue: this.total, daysOverdue: days };
  }
}
```

El módulo `collections` depende de la interfaz pública de invoicing, y de nada más. Sus propias reglas (cuándo enviar qué carta) se quedan dentro de él.

```typescript
// src/billing/collections/dunning-policy.ts
import type { InvoiceOverdue } from "../invoicing/index.js";

export type DunningStage = "friendly-reminder" | "formal-notice" | "final-demand";

export class DunningPolicy {
  constructor(private readonly thresholds = { formal: 14, final: 30 }) {}

  stageFor(event: InvoiceOverdue): DunningStage {
    if (event.daysOverdue >= this.thresholds.final) return "final-demand";
    if (event.daysOverdue >= this.thresholds.formal) return "formal-notice";
    return "friendly-reminder";
  }
}

// src/billing/collections/index.ts
export { DunningPolicy, type DunningStage } from "./dunning-policy.js";
```

Las convenciones se deterioran a menos que algo las compruebe. Una prueba de arquitectura corta, ejecutada con el resto de la suite, falla cuando un módulo importa los detalles internos de otro módulo o cuando una dependencia apunta en la dirección equivocada.

```typescript
// test/architecture.test.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import assert from "node:assert/strict";
import { test } from "node:test";

const root = "src/billing";
const allowed: Record<string, string[]> = {
  pricing: [],
  invoicing: ["pricing"],
  collections: ["invoicing", "pricing"],
};

function* sourceFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* sourceFiles(path);
    else if (path.endsWith(".ts")) yield path;
  }
}

test("billing modules respect their boundaries", () => {
  const violations: string[] = [];
  for (const file of sourceFiles(root)) {
    const owner = relative(root, file).split(sep)[0]!;
    const source = readFileSync(file, "utf8");
    for (const [, target] of source.matchAll(/from\s+["']\.\.\/([^"']+)["']/g)) {
      const [module, ...rest] = target!.split("/");
      if (!module || module === owner) continue;
      if (!allowed[owner]?.includes(module)) violations.push(`${file}: ${owner} may not depend on ${module}`);
      if (rest.join("/") !== "index.js") violations.push(`${file}: import ${module} through its index.js only`);
    }
  }
  assert.deepEqual(violations, []);
});
```

La prueba es simple a propósito: trata las importaciones relativas un nivel hacia arriba, que es como los módulos se hacen referencia entre sí. Los equipos con bases de código más grandes suelen recurrir a una herramienta dedicada en su lugar.

## Cuándo usarlo

- Un contexto delimitado creció más allá de lo que una persona puede revisar en el listado de una sola carpeta, aproximadamente unas cuantas docenas de tipos de dominio.
- Las personas expertas en el dominio ya dividen su trabajo en áreas con nombre, y quieres que el código refleje ese vocabulario.
- Te estás preparando para dividir un sistema más adelante y quieres que las costuras sean visibles y se hagan cumplir desde ahora, como en un [Monolito modular](../monolito-modular/).
- Varias personas desarrolladoras o parejas trabajan en el mismo contexto y siguen chocando en los mismos archivos.
- Quieres que las personas nuevas en el equipo se orienten por concepto en lugar de por tipo técnico.

## Cuándo no usarlo

- En un contexto pequeño con un puñado de tipos. Una sola carpeta es más clara que tres carpetas con dos archivos cada una.
- Como sustituto de un contexto delimitado. Si la misma palabra significa cosas distintas en dos «módulos», necesitan modelos separados, no carpetas separadas.
- Cuando la agrupación sería puramente técnica (todos los repositorios juntos, todos los DTO juntos). Eso organiza por capa, que es una preocupación distinta del modelado.
- Cuando todavía no puedes nombrar los conceptos. Las fronteras de módulo prematuras basadas en conjeturas se endurecen rápido; espera a que el modelo se asiente un poco.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los modelos grandes pasan a ser comprensibles en partes con nombre | Las fronteras elegidas demasiado pronto son caras de mover |
| La estructura del código habla el lenguaje ubicuo | Los cambios transversales tocan varios módulos |
| Las interfaces públicas que se hacen cumplir reducen el acoplamiento accidental | Necesita herramientas o pruebas para mantenerse honesto |
| Las costuras claras facilitan la extracción posterior en servicios | Puede confundirse con los contextos delimitados, desdibujando una frontera más importante |
| El trabajo en paralelo es más fácil cuando los módulos tienen dueños | Archivos de punto de entrada extra y disciplina en las importaciones |

La tensión central está entre la estabilidad y la fidelidad. Una estructura de módulos solo es útil si la gente confía en ella, lo que aboga por mantenerla estable. Pero el modelo se profundiza con el tiempo, y una disposición de módulos que reflejaba el entendimiento del año pasado ahora engaña. Evans advierte que los módulos a menudo se tratan como fijos mientras las clases dentro de ellos evolucionan libremente. Trata la refactorización de módulos como una refactorización normal del modelo: pequeña, frecuente y guiada por la comprensión, con comprobaciones en su lugar para que un renombre no rompa las fronteras en silencio.

## Notas de implementación

- **¿Módulo, contexto delimitado o servicio?** Los módulos dividen un modelo. Un [Contexto delimitado](../contexto-delimitado/) es una frontera entre modelos. Un servicio es una unidad de despliegue. Un contexto delimitado a menudo contiene varios módulos; un [Monolito modular](../monolito-modular/) a menudo contiene varios contextos delimitados, cada uno hecho de módulos.
- **Empaqueta por funcionalidad, no por capa.** Agrupar por concepto del dominio a menudo se llama «package by feature». Dentro de un módulo todavía puedes separar el código de dominio, de aplicación y de infraestructura.
- **Usa las características de visibilidad del lenguaje.** TypeScript no tiene visibilidad privada de paquete, así que apóyate en los archivos de punto de entrada, el campo `exports` del `package.json` para los paquetes del workspace y las comprobaciones de lint o de arquitectura. Java tiene visibilidad privada de paquete y el Java Platform Module System; .NET tiene `internal` y ensamblados separados.
- **Ten en cuenta los principios de paquetes.** El [Principio de cierre común](../principio-de-cierre-común/) (agrupa lo que cambia junto) y el [Principio de dependencias estables](../principio-de-dependencias-estables/) (depende en dirección de la estabilidad) de Robert C. Martin dan una guía concreta sobre dónde trazar las líneas y hacia dónde deberían ir las flechas.
- **Eventos para las dependencias inversas.** Cuando un módulo aguas arriba debe disparar algo aguas abajo, publica un [Evento de dominio](../evento-de-dominio/) al que se suscriba el módulo aguas abajo en lugar de importar código de aguas abajo.
- **Tipos compartidos.** Los tipos de valor de verdad compartidos como `Money` pertenecen al módulo más estable (aquí `pricing`) o a un pequeño módulo compartido que no depende de nada.

## Usos conocidos

- Spring Modulith trata cada subpaquete directo del paquete principal de la aplicación como un módulo de aplicación, verifica que los módulos solo usen la API pública de los demás y documenta la estructura de módulos.
- ArchUnit permite que los equipos de Java expresen las reglas de dependencias de módulos y capas como pruebas unitarias.
- El sistema de compilación Nx ofrece una regla de lint `enforce-module-boundaries`, y dependency-cruiser valida las reglas de importación en bases de código JavaScript y TypeScript.
- El Java Platform Module System, introducido en Java 9, permite que un módulo declare qué paquetes exporta y qué módulos requiere.

## Patrones relacionados

- [Contexto delimitado](../contexto-delimitado/): la frontera más grande entre modelos; los módulos subdividen un contexto.
- [Lenguaje ubicuo](../lenguaje-ubicuo/): la fuente de los nombres de los módulos.
- [Agregado](../agregado/): la unidad que nunca debería dividirse entre módulos.
- [Módulo](../módulo/): el modismo de encapsulamiento a nivel de código del mismo nombre; los módulos de DDD lo usan, pero eligen sus fronteras por el significado del dominio.
- [Monolito modular](../monolito-modular/): una arquitectura que aplica fronteras modulares a la escala de toda una aplicación.
- [Alta cohesión](../alta-cohesión/) y [Bajo acoplamiento](../bajo-acoplamiento/): las cualidades que las buenas fronteras de módulo maximizan y minimizan.
- [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/): mantiene libre de ciclos el grafo de dependencias de los módulos.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 5, «A Model Expressed in Software», sección «Modules (a.k.a. Packages)». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 9, «Modules». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. Cubre los principios de cohesión y acoplamiento de componentes. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- David L. Parnas, «On the Criteria to Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- Documentación de referencia de Spring Modulith. <https://docs.spring.io/spring-modulith/reference/>
- Wikipedia, «Modular programming». <https://en.wikipedia.org/wiki/Modular_programming>
- Wikipedia, «Package principles». <https://en.wikipedia.org/wiki/Package_principles>
