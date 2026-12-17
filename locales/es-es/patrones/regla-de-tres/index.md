---
title: Regla de tres
slug: regla-de-tres
category: principles
kind: principle
summary: Tolera la segunda copia de código similar y refactoriza para quitar la duplicación cuando aparezca la tercera, porque tres ejemplos revelan la abstracción correcta mucho mejor que dos.
aliases:
  - Tres strikes y refactorizas
  - Rule of Three
  - Three Strikes and You Refactor
tags:
  - refactoring
  - duplication
  - abstraction
  - evolutionary-design
related:
  - no-te-repitas
  - código-duplicado
  - no-vas-a-necesitarlo
  - generalidad-especulativa
  - extraer-función
  - parametrizar-función
  - programación-de-copiar-y-pegar
  - mantenlo-simple
---
# Regla de tres

## Resumen

La Regla de tres es una heurística de momento para quitar la duplicación. La primera vez que escribes algo, simplemente escríbelo. La segunda vez que escribes algo similar, nota la duplicación pero vive con ella. La tercera vez, refactoriza: extrae la parte compartida a un solo lugar. Esperar al tercer ejemplo cuesta un poco de duplicación por un rato breve, y a cambio obtienes una abstracción moldeada por la variación real y no por una suposición.

## Enunciado

La formulación más conocida aparece en *Refactoring* (1999) de Martin Fowler, donde Fowler se la atribuye a Don Roberts:

> La primera vez que haces algo, simplemente lo haces. La segunda vez que haces algo similar, haces una mueca ante la duplicación, pero haces lo duplicado de todos modos. La tercera vez que haces algo similar, refactorizas.

La regla a menudo se abrevia como «tres strikes y refactorizas». No dice que dos copias sean buenas. Dice que dos copias normalmente no son evidencia suficiente para diseñar bien una abstracción compartida, y que el coste de tolerarlas un rato es menor que el coste de extraer lo equivocado.

## Origen

Don Roberts trabajó con Ralph Johnson en la Universidad de Illinois en herramientas de refactorización, incluido el Smalltalk Refactoring Browser, y colaboró en *Refactoring*. Fowler registró la pauta de Roberts en el capítulo del libro sobre cuándo refactorizar, y desde entonces se ha repetido en esa forma. La entrada [Rule of Three](https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)) de Wikipedia resume la misma historia.

Una regla relacionada aparece en la literatura sobre la reutilización. Robert L. Glass, en *Facts and Fallacies of Software Engineering* (2002), describe dos «reglas de tres» para la reutilización: construir un componente reutilizable es más o menos tres veces más difícil que construir uno de un solo uso, y un componente debería probarse en tres aplicaciones distintas antes de ser lo suficientemente general para entrar en una biblioteca de reutilización. Las dos reglas comparten la misma intuición desde direcciones distintas. La generalidad se aprende de los ejemplos, y necesitas varios ejemplos para aprenderla.

La idea ganó nueva notoriedad con el ensayo de 2016 de Sandi Metz «The Wrong Abstraction», que sostenía que «la duplicación es mucho más barata que la abstracción equivocada» y describía cómo las abstracciones prematuras acumulan parámetros y condicionales hasta volverse más difíciles de cambiar que las copias que reemplazaron.

## Explicación

La duplicación es costosa. Cuando una regla de negocio vive en tres lugares, un cambio a la regla debe hacerse tres veces, y alguien se saltará uno. Por eso el [Código duplicado](../código-duplicado/) fue el primer smell de la edición original del catálogo de Fowler y por eso [No te repitas](../no-te-repitas/) (DRY) es uno de los principios más citados del campo.

Pero la abstracción también es costosa, de otra forma. Una abstracción es una apuesta sobre qué varía y qué se mantiene igual. Con un ejemplo, no tienes ninguna información sobre la variación. Con dos, puedes ver una diferencia, y no puedes saber si es el eje importante de cambio o un accidente. Si extraes una función compartida a partir de dos ejemplos, codificarás tu suposición en sus parámetros y en su nombre. Cuando llega el tercer caso y difiere de una forma que no previste, enfrentas una elección: doblar la abstracción con otro parámetro o bandera, o deshacerla. La mayoría la dobla, porque deshacerla parece un retroceso. Después de unas cuantas rondas, la abstracción es una maraña de opciones al servicio de llamadores que tienen poco en común.

Tres ejemplos cambian las probabilidades. Con tres, normalmente puedes ver qué partes son de verdad comunes y cuáles varían, y puedes nombrar la abstracción según lo que realmente hace. La regla cambia un periodo breve de duplicación tolerada por una probabilidad mucho mejor de un diseño correcto.

La Regla de tres es fácil de confundir con DRY, pero responden preguntas distintas. DRY, como lo definieron Andy Hunt y Dave Thomas, trata del *conocimiento*: cada pieza de conocimiento debería tener una representación única y autorizada. Te dice *cuál* es la meta. La Regla de tres te dice *cuándo* actuar ante la similitud textual. Dos fragmentos de código pueden parecerse y codificar conocimientos distintos (una coincidencia), en cuyo caso DRY no te pide fusionarlos en absoluto. Y la regla está cerca de [No vas a necesitarlo](../no-vas-a-necesitarlo/): ambas dicen que no construyas generalidad antes de tener evidencia de ella. YAGNI se aplica a las funcionalidades; la Regla de tres se aplica a las abstracciones.

## Ejemplo

Una tienda en línea envía correos transaccionales. La confirmación del pedido fue primero.

```typescript
// emails/order-confirmation.ts
export function orderConfirmationLines(items: readonly { name: string; totalCents: number }[]): string[] {
  return items.map((item) => `${item.name}: $${(item.totalCents / 100).toFixed(2)}`);
}
```

Unas semanas después, el correo de envío necesitó el mismo tipo de línea. Quien lo desarrolló hizo una mueca y lo copió. Esa fue la decisión correcta. Un `formatUsd(cents)` compartido habría sido fácil de escribir, y habría sido la abstracción equivocada.

```typescript
// emails/shipment-notice.ts
export function shipmentLines(parcels: readonly { trackingNumber: string; declaredValueCents: number }[]): string[] {
  return parcels.map((p) => `Parcel ${p.trackingNumber}: $${(p.declaredValueCents / 100).toFixed(2)}`);
}
```

Luego la tienda se lanzó en Canadá y agregó los correos de reembolso. La tercera copia necesitaría importes negativos, una moneda distinta del dólar estadounidense y una configuración regional para el formato. Ahora los ejes reales de variación son visibles: la moneda, la configuración regional y el signo. Ninguno apareció en los dos primeros casos. Este es el momento de refactorizar.

```typescript
// money/format-money.ts
export type CurrencyCode = "USD" | "CAD" | "EUR";

export interface Money {
  amountMinor: number; // cents or equivalent minor unit; negative for refunds
  currency: CurrencyCode;
}

const formatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(money: Money, locale = "en-US"): string {
  const key = `${locale}|${money.currency}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: "currency", currency: money.currency });
    formatters.set(key, formatter);
  }
  return formatter.format(money.amountMinor / 100);
}
```

Los tres llamadores ahora delegan al único lugar que sabe cómo se muestra el dinero.

```typescript
import { formatMoney, type Money } from "../money/format-money.js";

export const orderConfirmationLines = (items: readonly { name: string; total: Money }[], locale: string) =>
  items.map((item) => `${item.name}: ${formatMoney(item.total, locale)}`);

export const shipmentLines = (parcels: readonly { trackingNumber: string; declaredValue: Money }[], locale: string) =>
  parcels.map((p) => `Parcel ${p.trackingNumber}: ${formatMoney(p.declaredValue, locale)}`);

export const refundLines = (refunds: readonly { reason: string; amount: Money }[], locale: string) =>
  refunds.map((r) => `Refund (${r.reason}): ${formatMoney(r.amount, locale)}`);

console.log(formatMoney({ amountMinor: 1250, currency: "USD" }));   // "$12.50"
console.log(refundLines([{ reason: "damaged", amount: { amountMinor: -1999, currency: "CAD" } }], "en-CA"));
```

Compara esto con lo que habría producido una extracción a partir de dos ejemplos: `formatUsd(cents: number)`. Cuando llegara Canadá, el siguiente paso probable habría sido `formatUsd(cents, currency?)`, un nombre que ahora miente, y luego una bandera `locale`, y quizá un booleano `showSign`. El tercer ejemplo dejó que la abstracción se nombrara y se moldeara según el concepto real, `Money`, que también es un patrón por derecho propio (ver [Dinero](../dinero/)).

## Cuándo usarlo

- Notas que aparece código similar por segunda vez y te tienta extraerlo de inmediato.
- El código duplicado es pequeño y local, así que vivir con dos copias por un rato es barato.
- Todavía no sabes qué partes del código similar variarán de forma independiente.
- El código está en un área de cambio activo donde todavía llegan requisitos.
- Quieres un valor por defecto para todo el equipo, fácil de recordar, que desanime tanto la proliferación de copiar y pegar como los frameworks prematuros.

## Cuándo no usarlo

- El código duplicado codifica una sola regla de negocio que debe cambiar al unísono, como una tasa de impuestos o una regla de validación. Extráelo la segunda vez, o incluso la primera, porque el conocimiento ya está claro.
- Las copias son grandes. Dos copias de una función de 300 líneas ya son caras y arriesgadas; extrae en cuanto las entiendas.
- La similitud es una coincidencia. Dos fragmentos de código que se parecen pero representan conceptos distintos deberían quedarse separados incluso con cinco copias.
- Estás publicando una biblioteca o una API pública, donde la abstracción es el producto y debes diseñarla de forma deliberada, a menudo a partir de más de tres casos de uso.
- Una corrección de error tuvo que aplicarse a ambas copias. Esa es evidencia suficiente de que las copias son un solo concepto.

## Cómo aplicar el principio

Deja una pista en la segunda copia. Un comentario corto como «similar a `orderConfirmationLines`» ayuda a quien escriba la tercera copia a ver el patrón. Algunos equipos prefieren un ticket o una etiqueta; el punto es hacer notoria la tercera aparición.

En la tercera copia, compara las tres una junto a otra antes de escribir nada. Marca lo que es idéntico, lo que difiere y por qué difiere. Las diferencias se vuelven parámetros o variaciones polimórficas; las partes idénticas se vuelven el cuerpo.

Prefiere refactorizaciones pequeñas y mecánicas. [Extraer función](../extraer-función/) sobre la parte común, luego [Parametrizar función](../parametrizar-función/) para las diferencias, y luego mueve a los llamadores uno por uno. Mantén las pruebas en verde entre los pasos.

Nombra la abstracción según el concepto, no según el código. `formatMoney` describe lo que significa; `formatLine2` describe de dónde vino. Si no encuentras un buen nombre, quizá no has encontrado un concepto real, lo que es una razón para esperar.

Estate dispuesto a integrar en línea. Si una abstracción anterior ha acumulado banderas y casos especiales, intégrala de vuelta en sus llamadores y vuelve a empezar desde las copias. Metz recomienda exactamente esto, y a menudo es más rápido que desenredar en su lugar la abstracción equivocada.

## Mal uso y límites

El número tres es una heurística, no una ley. Tratarlo como un umbral rígido lleva a resultados absurdos: alguien se niega a extraer una invariante obviamente compartida porque «solo hay dos», o un equipo conserva una cuarta y una quinta copia porque nadie quiso ser quien refactorizara. El juicio debería imponerse al recuento en ambas direcciones.

La regla también puede volverse un pretexto para la [Programación de copiar y pegar](../programación-de-copiar-y-pegar/). «Refactorizaremos en la tercera» solo funciona si alguien de verdad lo hace. En la práctica, la tercera copia a menudo la escribe otra persona que nunca vio las dos primeras. La búsqueda de código, la revisión y las pistas hacen que la regla se pueda hacer cumplir.

No dice nada sobre qué abstracción elegir. Tres ejemplos son mejores que dos, pero todavía pueden engañar. La regla mejora tus probabilidades; no reemplaza el pensamiento de diseño.

Por último, la regla trata de la duplicación dentro de una base de código que controlas. La duplicación a través de fronteras entre servicios o equipos a veces es deliberada, para evitar el acoplamiento, y ahí el recuento correcto puede ser «nunca».

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las abstracciones se basan en la variación real y no en suposiciones | La duplicación temporal puede causar cambios que se pasan por alto |
| Evita las «abstracciones equivocadas» plagadas de banderas | Depende de que alguien note la tercera aparición |
| Un valor por defecto simple y memorable para todo un equipo | Un recuento fijo ignora el tamaño y el riesgo del código duplicado |
| Mantiene el código temprano fácil de leer y de cambiar | Se puede usar para justificar los hábitos de copiar y pegar |
| Se combina de forma natural con YAGNI y el diseño incremental | No ofrece ninguna guía sobre qué abstracción elegir |

La tensión central está entre el coste de la duplicación y el coste de una abstracción equivocada. Los costes de la duplicación crecen con cada copia y con cada cambio a la regla. Las abstracciones equivocadas cuestan poco al principio y mucho después, porque se extienden por los llamadores y se resisten a que las quiten. La Regla de tres fija un punto de cruce por defecto que conviene en la mayoría de los casos pequeños y locales. Adelanta el punto cuando el código duplicado es grande o lleva conocimiento crítico, y atrásalo cuando la similitud podría ser una coincidencia.

## Patrones relacionados

- [No te repitas](../no-te-repitas/): la meta de una representación única del conocimiento; la Regla de tres decide cuándo actuar para lograrla.
- [Código duplicado](../código-duplicado/): el code smell al que la regla te dice cómo responder a tiempo.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): la misma actitud de evidencia primero aplicada a las funcionalidades.
- [Generalidad especulativa](../generalidad-especulativa/): el smell que se produce al abstraer antes de que llegue la evidencia.
- [Extraer función](../extraer-función/): el primer movimiento habitual una vez que aparece la tercera copia.
- [Parametrizar función](../parametrizar-función/): convierte en parámetros las diferencias observadas.
- [Programación de copiar y pegar](../programación-de-copiar-y-pegar/): el antipatrón en el que se convierte la regla si nadie refactoriza.
- [Mantenlo simple](../mantenlo-simple/): un poco de duplicación a menudo es más simple que una abstracción prematura.

## Referencias y lecturas adicionales

- Martin Fowler, con Kent Beck, John Brant, William Opdyke y Don Roberts, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Robert L. Glass, *Facts and Fallacies of Software Engineering*, Addison-Wesley, 2002.
- Sandi Metz, «The Wrong Abstraction», sandimetz.com, 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999. El enunciado original de DRY.
- Martin Fowler, «Beck Design Rules», martinfowler.com, 2015. Sobre el orden entre «sin duplicación» y «revela la intención». <https://martinfowler.com/bliki/BeckDesignRules.html>
- Wikipedia, «Rule of three (computer programming)». <https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)>
- Wikipedia, «Duplicate code». <https://en.wikipedia.org/wiki/Duplicate_code>
