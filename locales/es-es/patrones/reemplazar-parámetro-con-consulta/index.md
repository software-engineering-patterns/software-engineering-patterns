---
title: Reemplazar parámetro con consulta
slug: reemplazar-parámetro-con-consulta
category: refactorings
kind: refactoring
summary: Cuando una función puede averiguar por sí misma el valor de un parámetro, quita el parámetro y haz que la función calcule o busque el valor.
aliases:
  - Reemplazar parámetro con método
  - Replace Parameter with Query
  - Replace Parameter with Method
tags:
  - refactoring
  - parameters
  - functions
related:
  - reemplazar-consulta-con-parámetro
  - lista-de-parámetros-larga
  - preservar-el-objeto-completo
  - reemplazar-temporal-con-consulta
  - cambiar-declaración-de-función
  - eliminar-argumento-bandera
  - extraer-función
---
# Reemplazar parámetro con consulta

## Resumen

Reemplazar parámetro con consulta quita un parámetro cuyo valor la función podría determinar por sí misma, a partir de otro parámetro o de un estado al que ya puede llegar, y lo reemplaza con una llamada a una consulta (una función que calcula el valor sin efectos secundarios). El llamador ya no tiene que averiguar y pasar algo que la función llamada podría encontrar por sí misma. En la primera edición de *Refactoring* de Martin Fowler se llamaba Replace Parameter with Method (reemplazar parámetro con método). Su inversa exacta es [Reemplazar consulta con parámetro](../reemplazar-consulta-con-parámetro/), y saber cuándo ir hacia un lado o hacia el otro es la mayor parte de la habilidad.

## Motivación

Una lista de parámetros es una declaración de lo que una función necesita de su llamador. Cada parámetro es un pequeño trabajo que le entregas a cada llamador: encuentra este valor, calcúlalo correctamente, pásalo en la posición correcta. Cuando la función podría hacer ese trabajo por sí misma, el parámetro es duplicación. El llamador y la función llamada «saben» los dos cómo derivar el valor, y pueden desviarse.

Señales típicas:

- **El llamador deriva el argumento de otro argumento.** `price(order, tierFor(order))`: la función recibe el pedido, así que puede llamar a `tierFor` por sí misma.
- **El llamador pasa un campo del objeto al que pertenece el método.** `this.feeFor(this.plan)` dentro de una clase, donde `feeFor` podría leer `this.plan` directamente.
- **Cada llamador calcula el argumento de la misma forma.** Si las cinco llamadas escriben `isWeekend(date)` antes de llamar a `rateFor(date, isWeekend(date))`, el segundo argumento es un fragmento de [Código duplicado](../código-duplicado/) repartido entre los llamadores.
- **Los llamadores pueden pasar valores inconsistentes.** Si `nights` y `checkIn`/`checkOut` son todos parámetros, un llamador puede pasar `nights = 3` para una estancia de dos noches. Quitar el parámetro derivable hace imposible ese bug.

El resultado es una firma más corta (menos casos de [Lista de parámetros larga](../lista-de-parámetros-larga/)), un solo lugar que define cómo se calcula el valor, y llamadores más simples de escribir y más difíciles de equivocar. Fowler enuncia el principio con claridad: si una llamada pasa un valor que la función podría determinar igual de fácil por sí misma, eso es una forma de duplicación, y deberías quitarla.

La responsabilidad pasa del llamador a la función llamada. Eso normalmente es correcto cuando el valor es un hecho sobre algo que la función ya tiene. Es incorrecto cuando el valor es una decisión que debería tomar el llamador, o cuando calcularlo obligaría a la función a buscar algo de lo que no debería depender.

Hay una restricción importante. La consulta con la que reemplazas el parámetro debería tener [transparencia referencial](https://en.wikipedia.org/wiki/Referential_transparency): con las mismas entradas, devuelve el mismo resultado, y llamarla no tiene [efectos secundarios](https://en.wikipedia.org/wiki/Side_effect_(computer_science)). Reemplazar un parámetro con una llamada a `new Date()`, a un objeto de configuración global o a un singleton mutable cambia la función de «calcula un resultado a partir de sus entradas» a «calcula un resultado a partir de sus entradas y de cómo se vea el mundo justo ahora». Eso la hace más difícil de probar y de razonar. Ese es el momento de detenerse, y a menudo el momento de aplicar la inversa.

## Mecánica

1. **Si hace falta, usa [Extraer función](../extraer-función/) sobre el cálculo del parámetro.** Quieres una consulta con nombre que calcule el valor a partir de lo que tiene la función llamada, por ejemplo `seasonFor(checkIn)` o `this.basePrice`. Si el cálculo ya es una función o un campo, sáltate este paso.
2. **Reemplaza las referencias al parámetro en el cuerpo de la función con llamadas a la consulta.** Corre las pruebas después de este paso. En este punto el parámetro todavía está declarado y todavía se pasa, pero el cuerpo lo ignora.
3. **Quita el parámetro** con [Cambiar declaración de función](../cambiar-declaración-de-función/). Actualiza a cada llamador para que deje de pasarlo. Vuelve a correr las pruebas.

En TypeScript con el modo `strict`, el paso 3 es seguro y mecánico: cada llamada con un argumento de más se vuelve un error de compilación, así que no se te puede pasar ninguna. En JavaScript simple, un argumento de más se ignora en silencio, así que puedes quitar los argumentos de los llamadores con calma, pero tampoco recibes ayuda para encontrarlos.

Si no todos los llamadores calculan el argumento de la misma forma, el paso 2 cambia el comportamiento para algunos de ellos. Revisa cada llamada antes de empezar. Un llamador que pasa un valor distinto a propósito es señal de que el parámetro es una entrada real, no una derivada.

## Ejemplo

Un sistema de reservaciones de una pequeña cadena de hoteles le pone precio a una reservación. La tarifa por noche depende de la temporada, que se determina por la fecha de entrada.

```typescript
type Season = "low" | "shoulder" | "high";

const NIGHTLY_RATE_CENTS: Record<Season, number> = {
  low: 9_500,
  shoulder: 12_000,
  high: 16_500,
};

export function seasonFor(date: Date): Season {
  const month = date.getUTCMonth(); // 0-based
  if (month >= 5 && month <= 7) return "high";
  if (month === 3 || month === 4 || month === 8) return "shoulder";
  return "low";
}

export class Reservation {
  constructor(
    readonly guestId: string,
    readonly checkIn: Date,
    readonly checkOut: Date,
    readonly roomCount: number,
  ) {}

  get nights(): number {
    const ms = this.checkOut.getTime() - this.checkIn.getTime();
    return Math.round(ms / 86_400_000);
  }

  totalCents(): number {
    return this.priceFor(this.nights, seasonFor(this.checkIn));
  }

  priceFor(nights: number, season: Season): number {
    const base = NIGHTLY_RATE_CENTS[season] * nights * this.roomCount;
    const longStayDiscount = nights >= 7 ? 0.1 : 0;
    return Math.round(base * (1 - longStayDiscount));
  }
}
```

`priceFor` recibe dos parámetros, y los dos son cosas que la reservación ya sabe. El llamador es la propia reservación, que se pasa sus propios datos a sí misma. Un segundo llamador se coló en otro lado, en el flujo de cancelación, y pasa la temporada que leyó de una caché desactualizada:

```typescript
// cancellation fee preview, elsewhere in the codebase
const fee = reservation.priceFor(reservation.nights, cachedSeason) * 0.2;
```

Esa segunda llamada puede discrepar de la primera. Si `cachedSeason` está mal, el cargo por cancelación se calcula con una tarifa distinta a la de la reservación. Este es el riesgo de inconsistencia que crean los parámetros derivables.

**Paso 1: las consultas existen.** `this.nights` ya es un getter, y `seasonFor` ya es una función. Agrega un getter para la temporada para que la clase se lea con naturalidad.

```typescript
get season(): Season {
  return seasonFor(this.checkIn);
}
```

**Paso 2: usa las consultas dentro del cuerpo.** Los parámetros todavía están declarados, pero se ignoran.

```typescript
priceFor(_nights: number, _season: Season): number {
  const base = NIGHTLY_RATE_CENTS[this.season] * this.nights * this.roomCount;
  const longStayDiscount = this.nights >= 7 ? 0.1 : 0;
  return Math.round(base * (1 - longStayDiscount));
}
```

Corre las pruebas. Si ahora falla la prueba de cancelación, encontraste un llamador que pasaba un valor distinto. Decide si eso era un bug (aquí lo era) o una entrada intencional (entonces detente y conserva el parámetro).

**Paso 3: quita los parámetros** y renombra el método, ya que ya no le pone precio «para» nada.

```typescript
export class Reservation {
  constructor(
    readonly guestId: string,
    readonly checkIn: Date,
    readonly checkOut: Date,
    readonly roomCount: number,
  ) {}

  get nights(): number {
    const ms = this.checkOut.getTime() - this.checkIn.getTime();
    return Math.round(ms / 86_400_000);
  }

  get season(): Season {
    return seasonFor(this.checkIn);
  }

  totalCents(): number {
    const base = NIGHTLY_RATE_CENTS[this.season] * this.nights * this.roomCount;
    const longStayDiscount = this.nights >= 7 ? 0.1 : 0;
    return Math.round(base * (1 - longStayDiscount));
  }
}

const reservation = new Reservation(
  "guest-381",
  new Date("2026-07-02T15:00:00Z"),
  new Date("2026-07-09T11:00:00Z"),
  1,
);
const fee = Math.round(reservation.totalCents() * 0.2);
console.log(reservation.season, reservation.nights, fee);
```

El flujo de cancelación y el flujo de reservación ahora comparten una sola definición del precio. La caché desactualizada desapareció de este cálculo, y nadie puede pasar una temporada que contradiga la fecha de entrada. Las dos consultas son puras: dependen solo de los campos inmutables de la reservación, así que quitar los parámetros no hizo más difícil probar el método.

Compara eso con una variación tentadora pero equivocada: reemplazar `season` con una búsqueda en una variable global `currentPricingSeason` que mantiene una pantalla de administración. Eso también quitaría el parámetro, pero haría que el precio dependiera de [Datos globales](../datos-globales/) mutables. El parámetro era mejor que esa consulta.

## Cuándo usarlo

- **Cuando la función llamada puede derivar el valor de sus otros parámetros.** Si el argumento siempre es `f(otherArgument)`, deja que la función llame a `f` por sí misma.
- **Cuando el valor es estado del objeto al que pertenece el método.** Un método que recibe `this.something` como argumento le está pidiendo a su llamador que haga su trabajo.
- **Cuando los llamadores podrían pasar valores inconsistentes.** Quitar un parámetro derivable quita toda una clase de bugs donde el argumento contradice el resto de la entrada.
- **Cuando cada llamador calcula el argumento de la misma forma.** Ese cálculo repetido es duplicación; centralízalo en la función llamada.
- **Después de [Preservar el objeto completo](../preservar-el-objeto-completo/).** En cuanto una función recibe un objeto, los parámetros que se derivaban de ese objeto a menudo se pueden reemplazar con consultas sobre él.

## Cuándo no usarlo

- **Cuando la consulta agregaría una dependencia no deseada.** Si calcular el valor significa que la función tiene que importar un repositorio, un servicio o un módulo que no debería conocer, conserva el parámetro. Los parámetros son cómo mantienes desacoplada una función.
- **Cuando la consulta no tiene transparencia referencial.** Leer el reloj, un generador de números aleatorios, una configuración global o un singleton mutable dentro de la función la vuelve no determinista. Conserva esos como parámetros, o aplica [Reemplazar consulta con parámetro](../reemplazar-consulta-con-parámetro/) si ya se colaron.
- **Cuando los llamadores pasan valores distintos de forma legítima.** Una vista previa de «qué pasaría si» que le pone precio a una reservación en otra temporada, o una prueba que quiere forzar un valor, está usando el parámetro como una entrada real. No es derivado; es elegido.
- **Cuando el cálculo es caro y el llamador ya tiene el resultado.** Si el llamador calculó el valor una vez y lo pasa a un bucle de mil llamadas, recalcularlo en cada llamada puede importar. Mide primero; la memoización dentro de la consulta suele ser una mejor corrección que conservar el parámetro.
- **Cuando el parámetro elige un comportamiento.** Un booleano o un enum que cambia de modo es otro problema; ver [Eliminar argumento bandera](../eliminar-argumento-bandera/).

## Refactorización inversa

[Reemplazar consulta con parámetro](../reemplazar-consulta-con-parámetro/) es la inversa exacta. Las dos expresan un compromiso sobre quién es responsable de proporcionar un valor. Reemplazar parámetro con consulta simplifica a los llamadores y quita duplicación. Reemplazar consulta con parámetro quita dependencias no deseadas de la función llamada y la hace pura. La misma función puede moverse en un sentido y luego en el otro conforme evoluciona un diseño: una función que consulta un objeto de configuración podría después recibir ese valor como parámetro para poder probarla, mientras que un parámetro que resultó ser siempre derivable podría quitarse. Elige según con cuál dependencia prefieres vivir.

## Patrones relacionados

- [Reemplazar consulta con parámetro](../reemplazar-consulta-con-parámetro/): la inversa; devuélvele un valor al llamador para hacer la función pura o desacoplada.
- [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/): la misma idea un nivel más abajo, que reemplaza una variable local con una función de consulta.
- [Preservar el objeto completo](../preservar-el-objeto-completo/): pasa el objeto fuente, y luego deriva los valores de él dentro de la función.
- [Lista de parámetros larga](../lista-de-parámetros-larga/): el olor de código que esta refactorización ayuda a reducir.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): la mecánica para quitar el parámetro y actualizar a los llamadores.
- [Extraer función](../extraer-función/): se usa para crear la consulta cuando la derivación está en línea en las llamadas.
- [Eliminar argumento bandera](../eliminar-argumento-bandera/): la herramienta correcta cuando el parámetro controla el comportamiento en lugar de cargar datos derivables.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 11, «Refactoring APIs», presenta Replace Parameter with Query junto a su inversa. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Parameter with Query», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceParameterWithQuery.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, llamada Replace Parameter with Method.
- Alexander Shvets, «Replace Parameter with Method Call», Refactoring.Guru. <https://refactoring.guru/replace-parameter-with-method-call>
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 7 sobre las rutinas de alta calidad y sus parámetros.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 3, «Functions», sobre mantener bajo el número de argumentos.
- Wikipedia, «Referential transparency». <https://en.wikipedia.org/wiki/Referential_transparency>
