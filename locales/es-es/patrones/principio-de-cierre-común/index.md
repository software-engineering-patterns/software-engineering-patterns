---
title: Principio de cierre común
slug: principio-de-cierre-común
category: principles
kind: principle
summary: Pon en el mismo componente el código que cambia por las mismas razones y al mismo tiempo, y mantén separado el código que cambia por razones distintas.
aliases:
  - CCP
  - Common Closure Principle
tags:
  - package-design
  - component-design
  - cohesion
  - maintainability
related:
  - principio-de-responsabilidad-única
  - principio-de-equivalencia-entre-reutilización-y-publicación
  - principio-de-reutilización-común
  - principio-abierto-cerrado
  - cirugía-de-escopeta
  - cambio-divergente
  - monolito-modular
  - principio-de-abstracciones-estables
---
# Principio de cierre común

## Resumen

El Principio de cierre común (CCP, por sus siglas en inglés) dice que el código que cambia junto debería vivir junto. Cuando un solo cambio de negocio te obliga a editar, compilar y liberar cinco componentes, esos componentes están divididos por las líneas equivocadas. El CCP te pide agrupar las clases y los módulos según las razones por las que cambian, para que la mayoría de los cambios caiga en un solo componente y deje en paz al resto del sistema.

## Enunciado

En *Clean Architecture*, Robert C. Martin lo plantea así: «Reúne en componentes las clases que cambian por las mismas razones y al mismo tiempo. Separa en componentes distintos las clases que cambian en momentos distintos y por razones distintas».

Su formulación anterior, en *Agile Software Development: Principles, Patterns, and Practices*, está planteada en términos de paquetes y de cierre: las clases de un paquete deberían estar cerradas juntas frente a los mismos tipos de cambios, para que un cambio que afecta al paquete afecte a todas sus clases y a ningún otro paquete.

La palabra «cierre» viene del [Principio abierto-cerrado](../principio-abierto-cerrado/). Ningún componente puede estar cerrado frente a todos los cambios posibles, así que eliges los tipos de cambio que esperas y te aseguras de que cada tipo toque la menor cantidad posible de componentes, idealmente uno.

## Origen

El CCP es uno de los tres principios de [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) de componentes que Martin introdujo en su columna de 1996 en *C++ Report* «Granularity», junto con el [Principio de equivalencia entre reutilización y publicación](../principio-de-equivalencia-entre-reutilización-y-publicación/) y el [Principio de reutilización común](../principio-de-reutilización-común/). Los tres se reunieron en su libro de 2002 y se reformularon para los componentes en *Clean Architecture* (2017).

Martin describe el CCP como el [Principio de responsabilidad única](../principio-de-responsabilidad-única/) reformulado para los componentes. El SRP dice que una clase debería tener una sola razón para cambiar; el CCP dice que un componente debería tener una sola razón para cambiar, o al menos que las cosas que cambian por una razón no deberían estar dispersas en muchos componentes. La idea de fondo es todavía más antigua: el artículo de 1972 de David Parnas sobre la descomposición de sistemas en módulos sostenía que las fronteras de los módulos deberían ocultar las decisiones de diseño con probabilidad de cambiar, que es el mismo instinto aplicado al [ocultamiento de información](https://en.wikipedia.org/wiki/Information_hiding).

## Explicación

¿Por qué importa dónde cae un cambio? Porque los componentes son las unidades que compilas, pruebas, liberas y despliegas. Un cambio confinado a un componente significa una revisión, una canalización, una liberación y un conjunto de consumidores en los que pensar. Un cambio repartido en cinco significa cinco de cada cosa, más la coordinación para liberarlos en el orden correcto.

Para la mayoría de las aplicaciones, la mantenibilidad importa más que la reutilización. Martin lo dice directamente: si el código debe cambiar, preferirías que todos los cambios ocurran en un solo componente a que se repartan entre muchos. Eso hace del CCP el principio que los equipos más sienten en el trabajo diario.

Una violación típica del CCP es la estructura por capas. Muchas bases de código empiezan con componentes nombrados según roles técnicos:

- `@shop/api` con todos los controladores HTTP,
- `@shop/services` con toda la lógica de negocio,
- `@shop/repositories` con todo el acceso a la base de datos,
- `@shop/models` con todos los tipos de datos.

Ahora el negocio pide envolver para regalo en el pago. Añades un campo al modelo del pedido, una columna en el repositorio, una regla en el servicio de pedidos y un parámetro en el controlador. Cambian cuatro componentes, se recompilan cuatro paquetes y se ejecutan cuatro conjuntos de pruebas, por una sola funcionalidad. El code smell para esto a nivel de clase es la [Cirugía de escopeta](../cirugía-de-escopeta/); el CCP es el mismo diagnóstico a nivel de componente.

El fallo opuesto también existe. Un componente que cambia por muchas razones sin relación (reglas de impuestos, plantillas de correo e integración con el almacén, todo en un paquete «core») causa [Cambio divergente](../cambio-divergente/): cada equipo lo toca, cada liberación agrupa trabajo sin relación y los conflictos de fusión se vuelven rutina.

La cura del CCP para ambas es organizar los componentes alrededor de los ejes de cambio que de verdad observas. En el software de negocio esos ejes suelen ser las capacidades de negocio (pedidos, envíos, precios, facturación) y los detalles externos volátiles (un proveedor de pagos específico, la API de una empresa de transporte específica). Agrupar por capacidad a menudo se llama «empaquetar por funcionalidad», en contraste con «empaquetar por capa».

El CCP tira hacia componentes más grandes: en caso de duda, pon en el mismo lugar las cosas que podrían cambiar juntas. Por eso está en tensión con el Principio de reutilización común, que tira hacia componentes más pequeños. Al principio de un proyecto, cuando el código sobre todo se cambia y no se reutiliza, el CCP normalmente gana.

## Ejemplo

El equipo de la tienda quiere evidencia antes de reorganizar, así que explora el control de versiones. Si dos componentes cambian juntos en la mayoría de los commits, probablemente pertenecen juntos. El script de abajo lee `git log`, asigna cada archivo a su paquete de workspace e informa de los pares de paquetes que cambian juntos con más frecuencia que un umbral.

```typescript
// tools/co-change.ts
import { execFileSync } from "node:child_process";

interface CoChange {
  pair: [string, string];
  together: number;
  ratio: number; // together / commits touching either package
}

export function packageOf(file: string): string | undefined {
  const match = /^packages\/([^/]+)\//.exec(file);
  return match?.[1];
}

export function readCommits(since: string): string[][] {
  const log = execFileSync("git", ["log", `--since=${since}`, "--name-only", "--pretty=format:--commit--"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return log
    .split("--commit--")
    .map((chunk) => chunk.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((files) => files.length > 0);
}

export function coChanges(commits: readonly string[][], minRatio = 0.5, minTogether = 5): CoChange[] {
  const touched = new Map<string, number>();
  const pairs = new Map<string, number>();

  for (const files of commits) {
    const pkgs = [...new Set(files.map(packageOf).filter((p): p is string => p !== undefined))].sort();
    for (const p of pkgs) touched.set(p, (touched.get(p) ?? 0) + 1);
    for (let i = 0; i < pkgs.length; i++) {
      for (let j = i + 1; j < pkgs.length; j++) {
        const key = `${pkgs[i]}|${pkgs[j]}`;
        pairs.set(key, (pairs.get(key) ?? 0) + 1);
      }
    }
  }

  const results: CoChange[] = [];
  for (const [key, together] of pairs) {
    const [a, b] = key.split("|") as [string, string];
    const either = (touched.get(a) ?? 0) + (touched.get(b) ?? 0) - together;
    const ratio = together / either;
    if (together >= minTogether && ratio >= minRatio) results.push({ pair: [a, b], together, ratio });
  }
  return results.sort((x, y) => y.ratio - x.ratio);
}

for (const { pair, together, ratio } of coChanges(readCommits("6 months ago"))) {
  console.log(`${pair.join(" + ")}: changed together in ${together} commits (${Math.round(ratio * 100)}%)`);
}
// api + services: changed together in 212 commits (81%)
// repositories + services: changed together in 187 commits (74%)
// models + repositories: changed together in 160 commits (69%)
```

La salida confirma la sospecha: las capas se mueven como una sola. El equipo reestructura por capacidad. El componente de envíos ahora contiene todo lo que cambia cuando cambian las reglas de envío, desde el manejador de la solicitud hasta la consulta a la tabla.

```typescript
// packages/shipping/src/index.ts
export interface ShippingQuote { carrier: string; service: string; costMinor: number; estimatedDays: number }

export interface Parcel { weightGrams: number; destinationCountry: string; giftWrapped: boolean }

export interface RateTable {
  ratesFor(destinationCountry: string): Promise<{ carrier: string; service: string; baseMinor: number; perKgMinor: number; days: number }[]>;
}

const GIFT_WRAP_SURCHARGE_MINOR = 350;

export async function quoteShipping(parcel: Parcel, rates: RateTable): Promise<ShippingQuote[]> {
  if (parcel.weightGrams <= 0) throw new RangeError("Parcel weight must be positive");
  const kg = Math.ceil(parcel.weightGrams / 1000);
  const options = await rates.ratesFor(parcel.destinationCountry);
  return options
    .map((r) => ({
      carrier: r.carrier,
      service: r.service,
      costMinor: r.baseMinor + r.perKgMinor * kg + (parcel.giftWrapped ? GIFT_WRAP_SURCHARGE_MINOR : 0),
      estimatedDays: r.days,
    }))
    .sort((a, b) => a.costMinor - b.costMinor);
}

// packages/shipping/src/http.ts
import type { RateTable } from "./index.js";
import { quoteShipping } from "./index.js";

export function shippingQuoteHandler(rates: RateTable) {
  return async (request: Request): Promise<Response> => {
    const body = (await request.json()) as { weightGrams: number; country: string; giftWrapped?: boolean };
    const quotes = await quoteShipping(
      { weightGrams: body.weightGrams, destinationCountry: body.country, giftWrapped: body.giftWrapped ?? false },
      rates,
    );
    return Response.json({ quotes });
  };
}
```

Añadir el envoltorio para regalo a los envíos ahora es un cambio en un componente. La interfaz `RateTable` deja fuera el driver de la base de datos: un paquete separado `@shop/shipping-postgres` la implementa, porque la tecnología de base de datos cambia por razones distintas y en momentos distintos que las reglas de envío. Esa división también es el CCP, y encaja con el [Principio de abstracciones estables](../principio-de-abstracciones-estables/): el paquete de la capacidad es estable y contiene la abstracción, el adaptador es volátil y concreto.

## Cuándo usarlo

- Una sola funcionalidad requiere de manera rutinaria editar varios componentes, cada uno con su propia compilación o liberación.
- Estás eligiendo la estructura de primer nivel de un servicio nuevo, una familia de bibliotecas o un [Monolito modular](../monolito-modular/).
- Distintos equipos son dueños de distintas capacidades de negocio y siguen chocando en paquetes compartidos.
- La coordinación de liberaciones (publicar A antes que B antes que C) se ha vuelto una tarea habitual.
- La historia de versiones muestra que ciertos paquetes casi siempre cambian juntos.

## Cuándo no usarlo

- En una aplicación pequeña con un solo desplegable y un puñado de carpetas, donde los «componentes» son solo directorios y un cambio transversal no cuesta nada extra.
- Cuando los principales consumidores están fuera de tu organización y valoran las dependencias pequeñas y enfocadas más de lo que tú valoras los cambios cómodos. Ahí normalmente debería ganar el [Principio de reutilización común](../principio-de-reutilización-común/).
- Cuando todavía no puedes saber qué cambios son probables. Adivinar los ejes de cambio demasiado pronto produce fronteras que tendrás que deshacer; espera la evidencia, o usa la [Regla de tres](../regla-de-tres/) como una guía aproximada.
- Como razón para fusionar todo en un solo componente. «Todo cambia junto» puede ser un síntoma de código enredado, no una razón para renunciar a las fronteras.

## Cómo aplicar el principio

1. **Lista los tipos de cambio que esperas.** Usa la hoja de ruta, el backlog y la historia de versiones. «Las reglas de impuestos cambian cada trimestre» y «quizá reemplacemos la integración con la empresa de transporte» son el tipo de afirmaciones que buscas.
2. **Mide el cambio conjunto.** Explora el control de versiones como en el ejemplo. Los pares de componentes que cambian juntos la mayor parte del tiempo son candidatos a fusionarse; un componente cuyos commits se dividen limpiamente en grupos sin relación es candidato a dividirse.
3. **Reestructura alrededor de las capacidades y mantén los detalles técnicos en los bordes.** Las reglas de negocio de una capacidad van juntas. Los detalles técnicos volátiles (drivers de base de datos, SDK de proveedores) van en componentes adaptadores separados que dependen de las interfaces de la capacidad.
4. **Muévete de forma incremental.** Mueve una capacidad a la vez, manteniendo funcionando la estructura antigua, y deja que las pruebas confirmen que nada cambió en el comportamiento.
5. **Vigila la otra dirección.** Después de fusionar, verifica que los consumidores no se vean ahora obligados a depender de componentes grandes por una parte pequeña (un problema del Principio de reutilización común). Si es así, divide según la necesidad de los consumidores.
6. **Vuelve a revisar a medida que envejece el sistema.** Las fuerzas cambian: los sistemas jóvenes favorecen el CCP, los sistemas maduros con muchos consumidores se inclinan hacia la reutilización.

## Mal uso y límites

El CCP depende de predecir el cambio, y las predicciones a menudo fallan. Las fronteras trazadas alrededor de los cambios que esperabas pueden ser ortogonales a los cambios que de verdad recibes. Trata la estructura como una hipótesis que hay que revisar, no como una decisión permanente.

Fusionar componentes porque cambian juntos puede esconder un problema más profundo. Si los pedidos y la facturación siempre cambian juntos porque la facturación lee directamente las tablas de pedidos, la corrección puede ser un mejor contrato entre ellos, no un componente más grande.

El CCP no dice nada sobre la dirección de las dependencias. Un componente bien cerrado todavía puede estar en un ciclo o depender de algo volátil; el [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/) y el Principio de dependencias estables cubren eso.

Por último, el planteamiento de «una sola razón para cambiar» es una heurística. Los componentes reales tienen varias partes interesadas. La meta es minimizar el número de componentes que toca un cambio típico, no alcanzar una partición matemáticamente pura.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La mayoría de los cambios toca, compila y libera un solo componente | Tira hacia componentes más grandes que cargan más de lo que necesita cualquier consumidor |
| Menos liberaciones coordinadas y menos conflictos de fusión entre equipos | Depende de predecir el cambio, lo que a menudo falla |
| Alinea la estructura del código con las capacidades de negocio y la propiedad de los equipos | Empaquetar por funcionalidad puede duplicar pequeños auxiliares técnicos entre componentes |
| Hace visible y corregible la Cirugía de escopeta a nivel de arquitectura | Puede disfrazar dependencias enredadas cuando se usa para justificar fusiones |

La tensión central está entre quien mantiene y quien consume. El CCP optimiza para las personas que cambian el código: menos componentes que tocar por cambio. El Principio de reutilización común optimiza para las personas que lo usan: menos dependencias innecesarias. La mayoría de los sistemas empiezan más cerca del extremo del CCP porque se cambian mucho más de lo que se reutilizan, y se desplazan hacia el CRP a medida que otros equipos empiezan a depender de ellos.

## Patrones relacionados

- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): la versión a nivel de clase de la misma idea.
- [Principio de equivalencia entre reutilización y publicación](../principio-de-equivalencia-entre-reutilización-y-publicación/): junto con el CCP, tira hacia unidades de liberación más grandes y coherentes.
- [Principio de reutilización común](../principio-de-reutilización-común/): el contrapeso que mantiene los componentes lo bastante pequeños para reutilizarse.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el origen de la palabra «cierre»; el CCP elige frente a qué cambios está cerrado cada componente.
- [Cirugía de escopeta](../cirugía-de-escopeta/): el smell a nivel de clase de un cambio que toca muchos lugares.
- [Cambio divergente](../cambio-divergente/): el smell opuesto, un módulo que cambia por muchas razones.
- [Monolito modular](../monolito-modular/): una arquitectura que normalmente aplica el CCP al organizar los módulos alrededor de las capacidades de negocio.
- [Principio de abstracciones estables](../principio-de-abstracciones-estables/): explica por qué los adaptadores volátiles deberían separarse de los componentes estables de las capacidades.

## Referencias y lecturas adicionales

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, capítulo 13, «Component Cohesion». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, «Granularity», *C++ Report*, noviembre-diciembre de 1996.
- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 15(12), 1972.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Describe Shotgun Surgery y Divergent Change.
- Adam Tornhill, *Software Design X-Rays*, Pragmatic Bookshelf, 2018. Trata el análisis del acoplamiento de cambios a partir del control de versiones.
- Wikipedia, «Package principles». <https://en.wikipedia.org/wiki/Package_principles>
