---
title: Datos mutables
slug: datos-mutables
category: code-smells
kind: code-smell
summary: Datos que se cambian en su lugar después de crearse, desde código lejano a donde se leen, así que una parte del programa rompe a otra en silencio.
aliases:
  - Estado mutable compartido
  - Mutable Data
  - Shared Mutable State
tags:
  - state
  - immutability
  - refactoring
  - side-effects
related:
  - datos-globales
  - objeto-inmutable
  - objeto-de-valor
  - función-pura
  - encapsular-variable
  - separar-consulta-de-modificador
  - reemplazar-variable-derivada-con-consulta
  - copia-en-escritura
---
# Datos mutables

## Resumen

Los datos mutables son estado que se actualiza en su lugar: un objeto cuyos campos se reasignan, un arreglo al que se le hace push o que se ordena, una variable que se reasigna muchas veces con significados distintos. La mutación no está mal en sí misma, pero cada cambio en su lugar es un [efecto secundario](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) que otro código podría no esperar. Fowler y Beck agregaron este olor en la segunda edición de *Refactoring*, influidos por la visión de la programación funcional de que los datos no deberían cambiar en absoluto, y su consejo es restringir el alcance de cualquier mutación lo más que puedas.

## Síntomas

- Funciones que reciben un objeto y lo modifican, y además lo devuelven, así que los llamadores no pueden saber si recibieron una copia.
- Llamadas a métodos que modifican en su lugar (`sort`, `reverse`, `splice`, `push`) sobre arreglos que vinieron de otro lado.
- Valores guardados que se podrían calcular a partir de otros valores (un campo `total` junto a las líneas que suma), mantenidos al día a mano.
- Una variable que se reasigna para varios propósitos a lo largo de una función.
- Setters en objetos que no deberían cambiar después de crearse, como el ID de un pedido o el monto de un pago.
- Bugs que desaparecen cuando agregas una copia defensiva, o que aparecen solo cuando dos funcionalidades usan el mismo objeto.
- «Acción fantasmal a distancia»: un valor cambia y el depurador muestra que la escritura ocurre en un módulo del que no sospechabas.

## Por qué perjudica

Cuando dos partes de un programa tienen referencias al mismo objeto, un cambio hecho mediante una referencia es visible mediante la otra. Esto es el [aliasing](https://en.wikipedia.org/wiki/Aliasing_(computing)), y el artículo «AliasingBug» de Fowler describe qué tan sorprendente es cuando un fragmento de código actualiza un valor que otro fragmento consideraba suyo.

- **El razonamiento local falla.** Para saber cuál es un valor en la línea 40, necesitas conocer cada fragmento de código que lo pudo haber cambiado desde que se creó, incluido código en otros módulos que tiene una referencia.
- **Los bugs dependen del orden.** Llamar a dos funciones en otro orden, o llamar a una dos veces, produce resultados distintos. Las operaciones idempotentes dejan de serlo en silencio.
- **Los datos derivados se vuelven viejos.** Si `totalCents` se guarda y se actualiza a mano, una sola actualización olvidada lo hace incorrecto. Cada ruta de código nueva que cambia las líneas tiene que acordarse del total.
- **La concurrencia se vuelve difícil.** El estado mutable compartido necesita candados u otra coordinación entre hilos. Los datos inmutables se pueden compartir con libertad.
- **La caché y la detección de cambios se rompen.** La memoización y los frameworks de interfaz de usuario como React comparan referencias para detectar cambios. Mutar un objeto en su lugar mantiene la misma referencia, así que el cambio pasa desapercibido.

La mutación empeora conforme crece su alcance. Un contador local en un ciclo de diez líneas es inofensivo. Un campo en un objeto muy compartido, mutado por varias funcionalidades, es un campo minado. El peor caso son los [Datos globales](../datos-globales/) que además son mutables.

## Causas

- **Hábitos y valores predeterminados imperativos.** En JavaScript, TypeScript, Java y muchos otros lenguajes, los objetos y los arreglos son mutables por defecto, y el código más corto a menudo muta.
- **Suposiciones sobre el rendimiento.** Copiar se siente como un desperdicio. Para la mayoría de los datos de negocio el costo es pequeño, y el compartir estructural lo hace más pequeño.
- **Valores derivados guardados.** Guardar un valor calculado es una forma simple de evitar recalcularlo, hasta que las entradas cambian y el valor guardado no.
- **Objetos pasados por referencia sin contratos.** Nada en una firma simple de TypeScript dice si una función va a modificar su argumento.
- **Evolución al estilo builder.** Un objeto empieza su vida configurándose paso a paso y conserva sus setters mucho después de su creación.

## Ejemplo

Una tienda en línea guarda el carrito de compras en una sesión. Una función aplica un código de promoción. Otra, agregada después para la página de producto, muestra cuánto ahorraría una promoción.

```typescript
interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
}

interface Cart {
  id: string;
  lines: CartLine[];
  appliedPromoCodes: string[];
  totalCents: number;
}

export function applyPromotion(cart: Cart, promo: Promotion): Cart {
  for (const line of cart.lines) {
    if (promo.skus.includes(line.sku)) {
      line.discountCents += Math.round(line.unitPriceCents * line.quantity * promo.rate);
    }
  }
  cart.appliedPromoCodes.push(promo.code);
  cart.totalCents = cart.lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity - line.discountCents,
    0,
  );
  return cart;
}

// Added later, for the "you could save" banner.
export function previewSavingsCents(cart: Cart, promo: Promotion): number {
  const before = cart.totalCents;
  const after = applyPromotion(cart, promo).totalCents;
  return before - after;
}

// Added later still, for the "cheapest items" sidebar.
const cheapestFirst = sessionCart.lines.sort((a, b) => a.unitPriceCents - b.unitPriceCents);
```

La vista previa se ve correcta y devuelve el número correcto. También aplica la promoción al carrito real del cliente, que está en la sesión. Cada vista de página agrega otro descuento, porque `applyPromotion` no verifica repeticiones, y `appliedPromoCodes` crece con duplicados. Mientras tanto, el `sort` de la barra lateral reordena las líneas del carrito real, así que la página de checkout muestra los artículos en un orden distinto al que el cliente los agregó. Ninguna de estas funciones es larga ni obviamente incorrecta. El problema es que cada una cambia datos que no le pertenecen.

Aquí está la versión refactorizada. Los tipos son `readonly`, las funciones devuelven valores nuevos en lugar de cambiar sus entradas, y el total se calcula bajo demanda en lugar de guardarse.

```typescript
interface CartLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly discountCents: number;
}

interface Cart {
  readonly id: string;
  readonly lines: readonly CartLine[];
  readonly appliedPromoCodes: readonly string[];
}

export function cartTotalCents(cart: Cart): number {
  return cart.lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity - line.discountCents,
    0,
  );
}

export function withPromotion(cart: Cart, promo: Promotion): Cart {
  if (cart.appliedPromoCodes.includes(promo.code)) return cart;

  const lines = cart.lines.map((line) =>
    promo.skus.includes(line.sku)
      ? { ...line, discountCents: line.discountCents + Math.round(line.unitPriceCents * line.quantity * promo.rate) }
      : line,
  );
  return { ...cart, lines, appliedPromoCodes: [...cart.appliedPromoCodes, promo.code] };
}

export function previewSavingsCents(cart: Cart, promo: Promotion): number {
  return cartTotalCents(cart) - cartTotalCents(withPromotion(cart, promo));
}

// Applying a promotion is now an explicit, visible update of the session.
session.cart = withPromotion(session.cart, promo);

// toSorted (ES2023) returns a new array and leaves the cart alone.
const cheapestFirst = session.cart.lines.toSorted((a, b) => a.unitPriceCents - b.unitPriceCents);
```

Aquí entraron varias refactorizaciones. [Reemplazar variable derivada con consulta](../reemplazar-variable-derivada-con-consulta/) quitó el total guardado, así que no se puede volver viejo. La vista previa ya no tiene efectos secundarios, que es la meta de [Separar consulta de modificador](../separar-consulta-de-modificador/). El carrito y sus líneas ahora se comportan cada uno como un [Objeto de valor](../objeto-de-valor/): para «cambiar» uno, construyes uno nuevo. Las líneas sin cambios se reutilizan en lugar de copiarse, así que el costo de una actualización es proporcional a lo que cambió. La única mutación que queda, asignar el carrito nuevo a la sesión, ocurre en un solo lugar obvio.

Fíjate en lo que `readonly` te da y lo que no. Es una verificación en tiempo de compilación: impide que tu propio código TypeScript escriba en los campos, y `readonly CartLine[]` quita `push` y `sort` del tipo. No congela el objeto en tiempo de ejecución, y los llamadores de JavaScript o los casts con `as` todavía lo pueden mutar. Si necesitas una garantía en tiempo de ejecución, usa `Object.freeze` (que es superficial) en los builds de desarrollo, o una biblioteca como Immer que produce resultados congelados.

## Refactorizaciones que ayudan

Fowler enumera una caja de herramientas de refactorizaciones para este olor, y cada una limita dónde y cómo pueden cambiar los datos:

- [Encapsular variable](../encapsular-variable/): manda todas las actualizaciones por unas cuantas funciones, para que las puedas ver y controlar.
- [Dividir variable](../dividir-variable/): cuando una variable se reasigna para propósitos distintos, dale a cada propósito su propia variable, idealmente una `const`.
- [Deslizar sentencias](../deslizar-sentencias/) y [Extraer función](../extraer-función/): separa el código que no actualiza datos del código que sí, para que las partes puras se puedan razonar por sí solas.
- [Separar consulta de modificador](../separar-consulta-de-modificador/): asegúrate de que los llamadores no necesiten disparar un efecto secundario solo para obtener un valor.
- [Eliminar método de asignación](../eliminar-método-de-asignación/): quita los setters de los campos que no deberían cambiar después de la construcción.
- [Reemplazar variable derivada con consulta](../reemplazar-variable-derivada-con-consulta/): calcula los valores derivados en lugar de guardarlos y actualizarlos.
- [Combinar funciones en clase](../combinar-funciones-en-clase/) y [Combinar funciones en transformación](../combinar-funciones-en-transformación/): limita el código que puede actualizar un dato a una sola clase o a una sola transformación.
- [Cambiar referencia a valor](../cambiar-referencia-a-valor/): reemplaza un objeto compartido y actualizable con un valor inmutable que se reemplaza completo.

## Cuándo usarlo

La mutación es una elección razonable cuando:

- Su alcance es diminuto: un acumulador o contador local dentro de una función, invisible para cualquier otro.
- El objeto le pertenece a exactamente un componente y nunca escapa, por ejemplo un builder usado durante la construcción o el búfer interno de un analizador.
- El perfilado muestra que copiar es un costo real, como en arreglos numéricos grandes, ciclos de juegos o analizadores de streams. Mantén la mutación encapsulada detrás de una interfaz que se vea inmutable desde fuera.
- Los datos son una entidad con identidad y un ciclo de vida, como una [Entidad](../entidad/) en un modelo de dominio, cuyos cambios de estado son el punto. Incluso entonces, cámbiala solo mediante métodos que protejan sus invariantes.
- El framework o la API que usas está construida sobre la mutación, como el DOM, y pelear contra ella agregaría más riesgo del que quita.

## Cuándo no usarlo

Quita o contén la mutación cuando:

- Los datos se comparten entre funcionalidades, componentes, hilos o solicitudes.
- Una función modifica un argumento que el llamador no esperaba que cambiara.
- Los datos son globales, están en caché o se guardan en una sesión (ver [Datos globales](../datos-globales/)).
- Guardas un valor que se podría derivar de otros campos.
- La detección de cambios depende de las referencias, como en el estado de React, los selectores memoizados o las cachés con claves por identidad de objeto.
- Ya aparecieron bugs que dependen del orden de las llamadas o de llamar algo dos veces.

## Patrones relacionados

- [Datos globales](../datos-globales/): el problema del alcance. Global y mutable juntos es la combinación más riesgosa.
- [Objeto inmutable](../objeto-inmutable/): el patrón de diseño para los objetos que no pueden cambiar después de construirse.
- [Objeto de valor](../objeto-de-valor/): valores pequeños del dominio que se comparan por contenido y se reemplazan en lugar de modificarse.
- [Función pura](../función-pura/): las funciones que no mutan nada son el compañero natural de los datos inmutables.
- [Copia en escritura](../copia-en-escritura/): una técnica de implementación que comparte los datos hasta que alguien los cambia, lo que hace barata la inmutabilidad.
- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): mantiene la mutación y otros efectos en los bordes de un sistema.
- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): el principio detrás de Separar consulta de modificador.
- [Lente](../lente/): una herramienta funcional para actualizar estructuras inmutables anidadas sin spreads escritos a mano.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «AliasingBug», martinfowler.com. <https://martinfowler.com/bliki/AliasingBug.html>
- Martin Fowler, «ValueObject», martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Incluye el ítem «Minimize mutability».
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998.
- Manual de TypeScript, «Object Types» (propiedades readonly). <https://www.typescriptlang.org/docs/handbook/2/objects.html>
- MDN Web Docs, «Object.freeze()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- MDN Web Docs, «Array.prototype.toSorted()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted>
- Documentación de Immer. <https://immerjs.github.io/immer/>
- Wikipedia, «Immutable object». <https://en.wikipedia.org/wiki/Immutable_object>
