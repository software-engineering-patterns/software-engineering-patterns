---
title: Núcleo compartido
slug: núcleo-compartido
category: domain-driven-design
kind: pattern
summary: Dos equipos comparten explícitamente una parte pequeña del modelo de dominio y de su código, de la que son dueños juntos, y acuerdan que ninguno la cambia sin el otro.
aliases:
  - Shared Kernel
tags:
  - domain-driven-design
  - context-mapping
  - strategic-design
  - team-collaboration
related:
  - contexto-delimitado
  - mapa-de-contextos
  - asociación
  - cliente-proveedor
  - conformista
  - lenguaje-publicado
  - base-de-datos-compartida
  - integración-continua
---
# Núcleo compartido

## Resumen

Un núcleo compartido es un subconjunto deliberadamente pequeño de un modelo de dominio (código y, a menudo, un fragmento de esquema de base de datos) que dos contextos delimitados comparten y del que sus equipos son dueños juntos. Dentro del núcleo, los cambios necesitan el acuerdo de ambos equipos y deben pasar las pruebas de ambos. Fuera de él, cada equipo conserva su propio modelo y avanza a su propio ritmo. Es una de las relaciones que dibujas en un [Mapa de contextos](../mapa-de-contextos/).

## Intención

Reducir la duplicación y la traducción entre dos contextos delimitados estrechamente relacionados compartiendo la parte del modelo en la que de verdad están de acuerdo, mientras esa parte compartida se mantiene pequeña, explícita y protegida por un proceso de cambio conjunto.

## Problema

Una aseguradora tiene dos equipos. Uno construye la gestión de pólizas (cotizar, emitir y renovar pólizas). El otro construye reclamaciones. Ambos necesitan las mismas nociones de `PolicyNumber` (un identificador con formato y dígito verificador), `Money` (cantidades con moneda y reglas de redondeo) y `CoveragePeriod` (un rango de fechas con inicio inclusivo y fin exclusivo). Cada equipo escribió sus propias versiones. El `CoveragePeriod` del equipo de reclamaciones trata la fecha de fin como inclusiva. Durante meses nadie lo nota, hasta que una reclamación presentada el último día de una póliza es aceptada por reclamaciones y rechazada por el servicio de pólizas, y la persona cliente recibe dos cartas contradictorias.

Los equipos intentan una [Asociación](../asociación/) con una capa de traducción entre ellos, pero cada cambio a los conceptos compartidos ahora necesita ediciones equivalentes en ambos lados más código de mapeo en medio, y la traducción misma tiene errores. También consideran fusionar los dos contextos en uno, pero los modelos de reclamaciones y de pólizas de verdad difieren en casi todo lo demás: una «póliza» en reclamaciones es una instantánea de la cobertura en el momento del siniestro, mientras que en la gestión de pólizas es un contrato vivo y versionado.

Lo que necesitan es una forma de compartir exactamente los conceptos que de verdad son iguales, y nada más.

## Contexto y fuerzas

- **Algunos conceptos de verdad son idénticos.** Los identificadores, el dinero y unos cuantos tipos de valor centrales a menudo significan exactamente lo mismo en dos contextos vecinos.
- **La duplicación se desvía.** Dos copias del mismo concepto, mantenidas por dos equipos, divergen de formas sutiles, como con las fechas de fin inclusivas y exclusivas.
- **La traducción no es gratis.** Mapear entre modelos casi idénticos añade código, demora en el desarrollo y sus propios errores.
- **La autonomía importa.** Cada equipo quiere publicar versiones sin esperar al otro. El código compartido es un punto de coordinación que frena a ambos equipos.
- **Lo compartido tiende a crecer.** Una vez que existe una biblioteca compartida, atrae todo lo que «ambos equipos podrían usar», y el acoplamiento crece en silencio.
- **Los equipos deben poder hablar.** La propiedad conjunta solo funciona entre equipos que se comunican a menudo y confían entre sí, lo que ata el patrón a la [ley de Conway](https://en.wikipedia.org/wiki/Conway%27s_law).

## Solución

Designa como compartida una parte pequeña y explícitamente delimitada del modelo. Ponla en su propio paquete o módulo con propiedad clara de ambos equipos. Acuerden reglas:

- **Mantenlo pequeño.** Incluye solo los conceptos que ambos contextos usan exactamente de la misma forma: normalmente objetos de valor (consulta [Objeto de valor](../objeto-de-valor/)), identificadores y quizá la forma de unos cuantos eventos. Excluye todo lo que un equipo necesite hacer evolucionar por su cuenta.
- **Cámbialo solo por acuerdo.** Ningún equipo cambia el núcleo de forma unilateral. Los cambios los revisa alguien de cada equipo.
- **Pruébalo desde ambos lados.** El núcleo tiene sus propias pruebas, y la compilación de cada equipo ejecuta sus pruebas contra el núcleo actual. Evans recomienda integrar el núcleo con frecuencia, en el espíritu de la [Integración continua](../integración-continua/), para que las roturas aparezcan en horas, no en el momento del lanzamiento.
- **Haz visible la frontera.** Nómbralo como núcleo compartido en el mapa de contextos, y haz que la estructura de paquetes muestre exactamente qué hay dentro.
- **Versiónalo a propósito.** Ya sea que ambos contextos compilen desde el mismo commit (un monorepo) o consuman un paquete versionado, decidan con qué rapidez debe adoptar cada uno una versión nueva.

Los participantes son los **dos contextos delimitados** y sus equipos, el **núcleo** en sí, el **proceso de cambio conjunto** y la **suite de pruebas compartida** que ejecutan ambas compilaciones.

El núcleo compartido se distingue de sus vecinos en el mapa de contextos. En una [Asociación](../asociación/), dos equipos se coordinan de cerca pero mantienen modelos separados. En una relación [Cliente-proveedor](../cliente-proveedor/), un equipo está aguas arriba y planifica según las necesidades del otro. En una relación [Conformista](../conformista/), el equipo aguas abajo adopta por completo el modelo aguas arriba sin tener voz en él. Un núcleo compartido es la única en la que dos equipos son dueños juntos del mismo código del modelo. Y es una relación de modelado, a diferencia de una [Base de datos compartida](../base-de-datos-compartida/), donde los equipos comparten el almacenamiento sin acordar un modelo, que suele ser lo peor de ambos mundos.

## Estructura

```mermaid
flowchart LR
    subgraph Policy["Policy administration context"]
        P[Policy model]
    end
    subgraph Kernel["Shared kernel (jointly owned)"]
        K1[PolicyNumber]
        K2[Money]
        K3[CoveragePeriod]
    end
    subgraph Claims["Claims context"]
        C[Claims model]
    end
    P --> Kernel
    C --> Kernel
    T[Kernel test suite] -.->|runs in both pipelines| Kernel
```

Ambos contextos dependen del núcleo; ninguno depende del modelo del otro. El núcleo tiene su propia suite de pruebas, que se ejecuta en los pipelines de compilación de ambos equipos junto con las pruebas propias de cada equipo. Los cambios al núcleo requieren la revisión de ambos equipos.

## Ejemplo

El núcleo es un pequeño paquete del workspace. Contiene tres objetos de valor que ambos contextos usan de forma idéntica. Su README y su archivo de dueños del código (no se muestran) nombran a ambos equipos como dueños.

```typescript
// packages/insurance-kernel/src/index.ts
// Shared Kernel: owned jointly by Policy Administration and Claims.
// Changes require approval from both teams. Keep this file small.

export class PolicyNumber {
  private constructor(readonly value: string) {}

  static parse(raw: string): PolicyNumber {
    const match = /^POL-(\d{7})-(\d)$/.exec(raw.trim().toUpperCase());
    if (!match) throw new Error(`Malformed policy number: ${raw}`);
    const [, digits, check] = match as unknown as [string, string, string];
    if (PolicyNumber.checkDigit(digits) !== Number(check)) throw new Error(`Bad check digit: ${raw}`);
    return new PolicyNumber(`POL-${digits}-${check}`);
  }

  static checkDigit(digits: string): number {
    const sum = [...digits].reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 3 : 1), 0);
    return (10 - (sum % 10)) % 10;
  }

  equals(other: PolicyNumber): boolean { return this.value === other.value; }
}

export type Currency = "USD" | "CAD";

export class Money {
  private constructor(readonly cents: number, readonly currency: Currency) {}

  static of(amount: number, currency: Currency): Money {
    return new Money(Math.round(amount * 100), currency);
  }

  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }

  format(): string { return `${(this.cents / 100).toFixed(2)} ${this.currency}`; }
}

/** Coverage from start (inclusive) to end (exclusive), as calendar dates in UTC. */
export class CoveragePeriod {
  private constructor(readonly start: string, readonly endExclusive: string) {}

  static of(start: string, endExclusive: string): CoveragePeriod {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(endExclusive)) {
      throw new Error("Dates must be YYYY-MM-DD");
    }
    if (endExclusive <= start) throw new Error("Coverage must end after it starts");
    return new CoveragePeriod(start, endExclusive);
  }

  covers(date: string): boolean {
    return date >= this.start && date < this.endExclusive;
  }
}
```

Cada contexto importa el núcleo y construye su propio modelo alrededor de él. Fíjate en que los dos conceptos de `Policy` son distintos y se quedan en sus propios contextos; solo cruzan los tipos de valor compartidos.

```typescript
// contexts/policy-admin/src/renewal.ts
import { CoveragePeriod, Money, PolicyNumber } from "@insurer/insurance-kernel";

export interface PolicyVersion {
  number: PolicyNumber;
  period: CoveragePeriod;
  annualPremium: Money;
}

export function renew(current: PolicyVersion, nextStart: string, nextEnd: string, premium: Money): PolicyVersion {
  return { number: current.number, period: CoveragePeriod.of(nextStart, nextEnd), annualPremium: premium };
}

// contexts/claims/src/first-notice-of-loss.ts
import { CoveragePeriod, PolicyNumber } from "@insurer/insurance-kernel";

export interface CoverageSnapshot { policy: PolicyNumber; period: CoveragePeriod; deductibleCents: number }

export function isLossCovered(snapshot: CoverageSnapshot, lossDate: string): boolean {
  return snapshot.period.covers(lossDate);
}
```

Las pruebas propias del núcleo fijan el comportamiento del que dependen ambos equipos. Ambos pipelines las ejecutan, así que un cambio que sorprendería a cualquiera de los dos equipos falla antes de fusionarse.

```typescript
// packages/insurance-kernel/test/kernel.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { CoveragePeriod, Money, PolicyNumber } from "../src/index.js";

test("coverage end date is exclusive", () => {
  const period = CoveragePeriod.of("2026-01-01", "2027-01-01");
  assert.equal(period.covers("2026-12-31"), true);
  assert.equal(period.covers("2027-01-01"), false);
});

test("policy numbers are normalized and check-digit validated", () => {
  const digit = PolicyNumber.checkDigit("1234567");
  assert.equal(PolicyNumber.parse(` pol-1234567-${digit} `).value, `POL-1234567-${digit}`);
  assert.throws(() => PolicyNumber.parse(`POL-1234567-${(digit + 1) % 10}`));
});

test("money adds in cents and refuses mixed currencies", () => {
  assert.equal(Money.of(10.25, "USD").add(Money.of(0.1, "USD")).format(), "10.35 USD");
  assert.throws(() => Money.of(1, "USD").add(Money.of(1, "CAD")));
});
```

El fallo del planteamiento del problema (fechas de fin inclusivas frente a exclusivas) ahora es imposible por construcción: hay un solo `CoveragePeriod`, y una prueba documenta su semántica.

## Cuándo usarlo

- Dos contextos delimitados usan unos cuantos conceptos exactamente de la misma forma, y las copias duplicadas ya se desviaron o es probable que lo hagan.
- Los dos equipos se comunican con facilidad, idealmente están en la misma organización con objetivos alineados, y pueden revisar rápido los cambios del otro.
- La traducción entre los contextos para estos conceptos sería mayormente mecánica y propensa a errores.
- Ambos equipos pueden ejecutar una suite de pruebas compartida en sus pipelines e integrarse con frecuencia.
- La parte compartida es estable: cambia rara vez en comparación con el resto de cada modelo.

## Cuándo no usarlo

- Cuando los equipos están lejos en lo organizacional, en zonas horarias distintas con poco solapamiento, o tienen prioridades en conflicto. La propiedad conjunta se convertirá en un cuello de botella o en un campo de batalla.
- Cuando un equipo claramente depende del otro. Eso pide una relación [Cliente-proveedor](../cliente-proveedor/) o, si el equipo aguas arriba no se va a adaptar a ti, una [Conformista](../conformista/) o una [Capa anticorrupción](../capa-anticorrupción/).
- Cuando los conceptos «compartidos» en realidad difieren en significado entre los contextos. Compartirlos obliga a un modelo de compromiso que no le sirve a ninguno.
- Como una biblioteca genérica de utilidades. Los helpers de registro, los clientes HTTP y las funciones de cadenas no son modelo de dominio y no pertenecen a un núcleo.
- Cuando más de dos o tres contextos lo compartirían. Cada dueño adicional multiplica la coordinación; considera un [Lenguaje publicado](../lenguaje-publicado/) en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina la duplicación y la desviación para los conceptos de verdad compartidos | Acopla en el núcleo los ciclos de lanzamiento de dos equipos |
| No hay capa de traducción para la parte compartida | Los cambios necesitan acuerdo entre equipos, lo que los frena |
| Una sola suite de pruebas documenta la semántica compartida | Tiende a crecer a menos que se mantenga pequeño de forma activa |
| Más barato que la integración completa de dos modelos | Un cambio incompatible puede bloquear a ambos equipos a la vez |
| Hace explícita la dependencia compartida en el mapa de contextos | Requiere confianza y comunicación frecuente entre los equipos |

La tensión central está entre la consistencia y la autonomía. Cada concepto que mueves al núcleo es una cosa menos que puede desviarse, y una cosa más que ningún equipo puede cambiar por sí solo. Los núcleos pequeños de tipos de valor estables dan la mayor parte del beneficio de consistencia con poco coste de autonomía. Los núcleos grandes que incluyen entidades, comportamiento o cualquier cosa que todavía se esté descubriendo atan a los equipos casi tan fuerte como si fueran un solo equipo, sin los beneficios de serlo de verdad. Cuando el núcleo sigue creciendo, pregúntate si los dos contextos deberían fusionarse, o si los conceptos compartidos deberían convertirse en un [Lenguaje publicado](../lenguaje-publicado/) del que sea dueño un solo lado.

## Notas de implementación

- **Código fuente, no solo un binario.** Evans describe el núcleo como modelo y código compartidos. Un artefacto compilado compartido que un equipo publica y el otro consume se acerca más a cliente-proveedor, a menos que ambos sean de verdad sus dueños.
- **Disposición del repositorio.** Un monorepo facilita que ambos pipelines compilen contra el mismo commit del núcleo. Con repositorios separados, publica el núcleo como un paquete versionado y acuerden una ventana corta para adoptar las versiones nuevas, usando el [Versionado semántico](../versionado-semántico/) para señalar los cambios incompatibles.
- **Herramientas de propiedad.** Los archivos de dueños del código que exigen un revisor de cada equipo convierten «cambiar por acuerdo» en una regla que se hace cumplir.
- **Qué incluir.** Identificadores, objetos de valor, enumeraciones de datos de referencia compartidos y a veces esquemas de eventos. Evita los agregados y los repositorios: su ciclo de vida y su persistencia casi siempre son específicos del contexto.
- **Esquemas de base de datos compartidos.** Evans permite que el núcleo incluya parte de un esquema de base de datos. Ten cuidado: compartir tablas es mucho más difícil de mantener pequeño y es el camino hacia una integración de [Base de datos compartida](../base-de-datos-compartida/).
- **Estrategia de salida.** Si los equipos se alejan o el núcleo pasa a ser conflictivo, bifúrcalo: cada equipo copia el núcleo a su propio contexto y añade traducción en la frontera. Ese es un cambio honesto hacia una relación distinta, que después registras en el mapa de contextos.

## Patrones relacionados

- [Contexto delimitado](../contexto-delimitado/): el núcleo está en el solapamiento de dos contextos delimitados.
- [Mapa de contextos](../mapa-de-contextos/): donde se registra la relación de núcleo compartido junto con las demás.
- [Asociación](../asociación/): cooperación estrecha entre equipos con modelos separados; a menudo la relación que rodea a un núcleo.
- [Cliente-proveedor](../cliente-proveedor/): una relación en un solo sentido, usada cuando un equipo depende del otro en lugar de compartir.
- [Conformista](../conformista/): el equipo aguas abajo adopta el modelo aguas arriba sin influencia sobre él.
- [Lenguaje publicado](../lenguaje-publicado/): un lenguaje compartido y documentado del que es dueño un lado, una alternativa cuando compartir código ata demasiado.
- [Base de datos compartida](../base-de-datos-compartida/): compartir el almacenamiento sin un modelo compartido, un estilo de integración hacia el que el núcleo no debería desviarse.
- [Integración continua](../integración-continua/): la práctica que mantiene sano el núcleo para ambos equipos.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 14, «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 3, «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021. Analiza el núcleo compartido entre los patrones de cooperación de la integración de contextos.
- DDD Crew, «Context Mapping», GitHub. <https://github.com/ddd-crew/context-mapping>
- Martin Fowler, «BoundedContext», martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Microsoft, «Use domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
