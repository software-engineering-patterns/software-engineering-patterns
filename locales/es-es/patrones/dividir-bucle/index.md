---
title: Dividir bucle
slug: dividir-bucle
category: refactorings
kind: refactoring
summary: Convierte un bucle que hace varios trabajos en varios bucles que hacen un trabajo cada uno, para que cada uno se pueda entender, extraer y cambiar por separado.
aliases:
  - Fisión de bucles
  - Split Loop
  - Loop Fission
tags:
  - refactoring
  - loops
  - readability
  - decomposition
related:
  - reemplazar-bucle-con-pipeline
  - extraer-función
  - deslizar-sentencias
  - bucles
  - dividir-fase
  - optimización-prematura
  - dividir-variable
  - función-larga
---
# Dividir bucle

## Resumen

Dividir bucle toma un bucle cuyo cuerpo hace dos o más cosas sin relación y lo copia, para que cada copia haga exactamente una de esas cosas. El resultado recorre la misma colección más de una vez, lo que parece un desperdicio, pero cada bucle ahora tiene un propósito, una salida, y se puede extraer a una función con un buen nombre o reemplazar con un pipeline de colecciones. Martin Fowler la describe en la segunda edición de *Refactoring*, y los compiladores llevan mucho tiempo haciendo la misma transformación por otras razones bajo el nombre de [fisión de bucles](https://en.wikipedia.org/wiki/Loop_fission_and_fusion).

## Motivación

Un bucle que hace varias cosas es una pequeña [Función larga](../función-larga/) escondida dentro de otra más grande. Cada vez que quieres cambiar uno de sus trabajos, tienes que leer y entender todos, porque los trabajos comparten la variable del bucle, el cuerpo y a menudo unos cuantos acumuladores declarados justo encima. Mezclarlos también hace difícil ver qué variables pertenecen a qué cálculo, y un bug en un acumulador queda justo al lado de código que no intentabas tocar.

Dividir el bucle le da a cada cálculo su propio bloque. Cada bloque ahora tiene una entrada (la colección) y una salida (el valor acumulado). Esa forma es exactamente lo que quiere [Extraer función](../extraer-función/): un fragmento contiguo sin locales enredadas. También es lo que quiere [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): en cuanto un bucle calcula una sola cosa, normalmente se traduce limpiamente a `filter`, `map` y `reduce`.

La objeción que todo el mundo plantea es el rendimiento. Dos pasadas sobre una lista tienen que ser más lentas que una. La respuesta de Fowler es refactorizar primero y optimizar después, guiándote por mediciones. Recorrer dos veces un array en memoria de unos cuantos miles de elementos cuesta microsegundos; casi nunca es el cuello de botella de un programa real, y si un perfilador dice que lo es, puedes volver a fusionar los bucles después de haber aclarado el código. Un punto relacionado: en cuanto los bucles están separados y extraídos, a menudo descubres que algunos llamadores solo necesitan uno de los resultados, así que la división termina haciendo menos trabajo en total. Tratar la pasada extra como un coste antes de medir es [Optimización prematura](../optimización-prematura/).

El capítulo de Fowler sobre olores de código incluye los [Bucles](../bucles/) como un olor por derecho propio, con el argumento de que los pipelines de colecciones suelen expresar mejor la intención. Dividir bucle es el primer paso para tratar ese olor cuando el bucle hace varias cosas a la vez.

Los compiladores usan la fisión de bucles para mejorar la localidad de caché o permitir la vectorización, y la inversa, la fusión de bucles, para reducir la sobrecarga de los bucles. La refactorización toma prestada la transformación mecánica pero tiene otro objetivo: divides para quienes leen, no para el procesador.

## Mecánica

1. **Copia el bucle.** Duplica todo el bucle, incluido su encabezado, para tener dos bucles idénticos uno tras otro.
2. **Quita un trabajo de cada copia.** En la primera copia, borra las sentencias que pertenecen al segundo trabajo; en la segunda copia, borra las que pertenecen al primero. Si hay tres trabajos, haz tres copias.
3. **Busca efectos secundarios duplicados.** Si el cuerpo contiene una sentencia con un efecto externo, como escribir en un log, enviar un mensaje o mutar los elementos, asegúrate de que esa sentencia sobreviva en exactamente un bucle. Duplicar un efecto secundario es la única forma en que esta refactorización puede cambiar el comportamiento.
4. **Verifica que la colección se pueda recorrer dos veces.** Un array o un `Map` sí se puede. Un generador, un iterable asíncrono de un stream o un cursor de base de datos normalmente no: el segundo bucle no vería nada. Materialízalo primero en un array, o no lo dividas.
5. **Ejecuta las pruebas.**
6. **Desliza la declaración de cada acumulador junto a su bucle.** Usa [Deslizar sentencias](../deslizar-sentencias/) para que cada bucle y la variable que llena formen un solo bloque contiguo.
7. **Extrae cada bloque a una función.** Ponle a cada una el nombre del valor que calcula. Después considera si cada una se puede convertir en un pipeline.

## Ejemplo

Un servicio de logística construye un resumen diario de los paquetes que salieron de un almacén. Un solo bucle calcula todo.

```typescript
interface Parcel {
  trackingId: string;
  weightKg: number;
  promisedBy: Date;
  deliveredAt?: Date;
  destinationCountry: string;
}

interface DispatchSummary {
  totalWeightKg: number;
  heaviest?: Parcel;
  lateCount: number;
  countries: string[];
}

export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  let totalWeightKg = 0;
  let heaviest: Parcel | undefined;
  let lateCount = 0;
  const countries = new Set<string>();

  for (const parcel of parcels) {
    totalWeightKg += parcel.weightKg;
    if (!heaviest || parcel.weightKg > heaviest.weightKg) {
      heaviest = parcel;
    }
    const arrived = parcel.deliveredAt ?? now;
    if (arrived > parcel.promisedBy) {
      lateCount++;
    }
    countries.add(parcel.destinationCountry);
  }

  return { totalWeightKg, heaviest, lateCount, countries: [...countries].sort() };
}
```

El bucle calcula cuatro valores independientes. Ninguna de las cuatro sentencias lee nada que otra escriba, así que la división es segura. No hay efectos secundarios externos, y `parcels` es un array.

**Paso 1: copia el bucle cuatro veces y quita de cada copia todos los trabajos menos uno.**

```typescript
export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  let totalWeightKg = 0;
  for (const parcel of parcels) {
    totalWeightKg += parcel.weightKg;
  }

  let heaviest: Parcel | undefined;
  for (const parcel of parcels) {
    if (!heaviest || parcel.weightKg > heaviest.weightKg) {
      heaviest = parcel;
    }
  }

  let lateCount = 0;
  for (const parcel of parcels) {
    const arrived = parcel.deliveredAt ?? now;
    if (arrived > parcel.promisedBy) {
      lateCount++;
    }
  }

  const countries = new Set<string>();
  for (const parcel of parcels) {
    countries.add(parcel.destinationCountry);
  }

  return { totalWeightKg, heaviest, lateCount, countries: [...countries].sort() };
}
```

Las declaraciones se deslizaron hacia abajo para quedar con sus bucles como parte del mismo paso. Ejecuta las pruebas. La función es más larga, y está bien: ahora son cuatro párrafos con fronteras obvias.

**Paso 2: extrae cada párrafo a una función.** Cada uno tiene una sola entrada y una sola salida, así que la extracción es mecánica. De paso, los más simples se convierten de forma natural en pipelines.

```typescript
function totalWeight(parcels: readonly Parcel[]): number {
  return parcels.reduce((sum, p) => sum + p.weightKg, 0);
}

function heaviestParcel(parcels: readonly Parcel[]): Parcel | undefined {
  let heaviest: Parcel | undefined;
  for (const parcel of parcels) {
    if (!heaviest || parcel.weightKg > heaviest.weightKg) heaviest = parcel;
  }
  return heaviest;
}

function isLate(parcel: Parcel, now: Date): boolean {
  return (parcel.deliveredAt ?? now) > parcel.promisedBy;
}

function lateCount(parcels: readonly Parcel[], now: Date): number {
  return parcels.filter((p) => isLate(p, now)).length;
}

function destinationCountries(parcels: readonly Parcel[]): string[] {
  return [...new Set(parcels.map((p) => p.destinationCountry))].sort();
}

export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  return {
    totalWeightKg: totalWeight(parcels),
    heaviest: heaviestParcel(parcels),
    lateCount: lateCount(parcels, now),
    countries: destinationCountries(parcels),
  };
}

// Usage
const summary = summarizeDispatch(
  [
    { trackingId: "PK-1001", weightKg: 2.4, promisedBy: new Date("2026-03-02"), destinationCountry: "DE" },
    {
      trackingId: "PK-1002",
      weightKg: 7.9,
      promisedBy: new Date("2026-03-01"),
      deliveredAt: new Date("2026-03-03"),
      destinationCountry: "FR",
    },
  ],
  new Date("2026-03-04"),
);
console.log(summary.lateCount); // 2
```

`heaviestParcel` se queda como bucle. Podrías escribirlo como un `reduce`, pero el bucle ya es claro, y el sentido de dividir era darle un nombre, no eliminar cada `for`.

Fíjate en lo que te dio la división. La regla de los retrasos, que antes eran dos líneas enterradas en mitad del bucle, ahora es una [Función pura](../función-pura/) con nombre que el panel de atención al cliente puede reutilizar. Cuando el equipo de producto pida «paquetes retrasados por país», puedes componer `isLate` con una función de agrupación en lugar de añadir un quinto trabajo al bucle compartido. Y una prueba de la lista de países ya no necesita construir fechas.

Si después un perfilador muestra que `summarizeDispatch` se ejecuta sobre millones de paquetes en un camino crítico, puedes volver a fusionar los bucles dentro de una función, detrás de la misma firma. Vas a fusionar código que entiendes, con pruebas para cada cálculo.

## Cuándo usarlo

- **Cuando un bucle calcula dos o más resultados independientes.** Cada acumulador es un trabajo aparte y merece su propio bucle.
- **Cuando quieres extraer parte del cuerpo de un bucle pero comparte el bucle con código sin relación.** Dividir es el paso que hace posible [Extraer función](../extraer-función/).
- **Cuando planificas convertir un bucle en un pipeline.** Un bucle que hace una cosa se traduce a `filter`, `map` o `reduce`; un bucle que hace cuatro no. Divide primero, y después aplica [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/).
- **Cuando un trabajo cambia mucho con más frecuencia que los demás.** Si la regla de paquetes retrasados cambia cada trimestre y el total de peso nunca, separarlos significa que cada cambio toca menos código.
- **Cuando una variable se reutiliza entre trabajos dentro del bucle.** Dividir a menudo revela que una temporal servía para dos propósitos; continúa con [Dividir variable](../dividir-variable/).

## Cuándo no usarlo

- **Cuando los trabajos dependen unos de otros dentro de una iteración.** Si la segunda sentencia lee un valor que la primera calculó para el mismo elemento, o la iteración se detiene antes según una combinación de resultados, los trabajos no son independientes. Mejor extrae la parte compartida a una función, o deja el bucle entero.
- **Cuando la fuente solo se puede consumir una vez.** Los generadores, `for await` sobre un stream de red y los cursores de base de datos se agotan después de la primera pasada. Dividir haría que el segundo bucle no hiciera nada en silencio. Materializar un stream enorme en memoria para permitir la división suele ser un mal intercambio.
- **Cuando el cuerpo tiene efectos secundarios que tienen que ocurrir una vez por elemento con un intercalado fijo.** Por ejemplo, «escribe el registro y después actualiza el contador de progreso» para cada elemento. Dividir escribiría primero todos los registros y después actualizaría el contador, lo que puede cambiar lo que ven los observadores.
- **Cuando la medición muestra que el bucle es un punto crítico real.** Un bucle numérico ajustado sobre millones de elementos en un camino de renderizado, simulación o procesamiento de datos puede necesitar de verdad una sola pasada. Conserva el bucle fusionado, dale un nombre claro y prueba cada valor calculado.
- **Cuando cada iteración es cara.** Si calcular cada elemento cuesta una llamada remota o trabajo pesado (el cuerpo del bucle llama a `fetch`), recorrer dos veces duplica ese coste. Calcula los elementos una vez en un array, y después divide los bucles sobre ese array.
- **Cuando el bucle es corto y ya es claro.** Dos acumuladores simples en un bucle de cinco líneas quizá no valga la pena separarlos. Divide cuando la combinación le cueste esfuerzo a quien lee.

## Refactorización inversa

El catálogo de Fowler no tiene una inversa con nombre, pero la transformación inversa existe: la fusión de bucles, que combina varios bucles sobre la misma colección en uno. Úsala como una optimización deliberada en cuanto el perfilado muestre que las pasadas extra importan, y conserva el bucle fusionado dentro de una sola función con buen nombre para que los llamadores no resulten afectados.

## Patrones relacionados

- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): el siguiente paso habitual en cuanto cada bucle hace una cosa.
- [Extraer función](../extraer-función/): ponle a cada bucle dividido el nombre del valor que calcula.
- [Deslizar sentencias](../deslizar-sentencias/): mueve la declaración de cada acumulador junto a su propio bucle después de la división.
- [Bucles](../bucles/): el olor de código que Dividir bucle y Reemplazar bucle con pipeline tratan juntas.
- [Dividir fase](../dividir-fase/): la misma idea a mayor escala, que separa una función en etapas secuenciales.
- [Dividir variable](../dividir-variable/): dividir un bucle a menudo expone una variable que hace dos trabajos.
- [Optimización prematura](../optimización-prematura/): la razón para aceptar una pasada extra hasta que la medición diga lo contrario.
- [Función larga](../función-larga/): un bucle de varios propósitos es una de sus formas más comunes.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 8, «Moving Features», cubre Split Loop, y el capítulo 3 incluye Loops entre los olores de código. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Split Loop», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/splitLoop.html>
- Martin Fowler, «Refactoring with Loops and Collection Pipelines», martinfowler.com, 2015. Ejemplos desarrollados de cómo convertir bucles en pipelines, el seguimiento habitual de una división. <https://martinfowler.com/articles/refactoring-pipelines.html>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Habla de escribir código primero para quienes leen y de optimizar donde apunte la medición.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 16, «Controlling Loops», recomienda que cada bucle cumpla una sola función.
- Donald E. Knuth, «Structured Programming with go to Statements», *ACM Computing Surveys* 6(4), 1974. La fuente del comentario tan citado sobre la optimización prematura. <https://doi.org/10.1145/356635.356640>
- Wikipedia, «Loop fission and fusion». <https://en.wikipedia.org/wiki/Loop_fission_and_fusion>
