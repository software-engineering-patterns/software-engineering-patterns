---
title: Extraer función
slug: extraer-función
category: refactorings
kind: refactoring
summary: Toma un fragmento de código que hace una cosa reconocible, muévelo a su propia función y ponle a esa función el nombre de para qué sirve el fragmento.
aliases:
  - Extraer método
  - Extract Function
  - Extract Method
tags:
  - refactoring
  - readability
  - functions
  - decomposition
related:
  - integrar-función
  - extraer-variable
  - función-larga
  - código-duplicado
  - reemplazar-temporal-con-consulta
  - dividir-fase
  - descomponer-condicional
  - comentarios
---
# Extraer función

## Resumen

Extraer función toma un fragmento de código que hace una cosa reconocible, lo mueve a una función nueva y reemplaza el fragmento con una llamada a esa función. La función nueva recibe el nombre de para qué sirve el código, no de cómo lo hace. Es la [refactorización](https://en.wikipedia.org/wiki/Code_refactoring) más común que existe, y es como la mayoría de las funciones largas y enredadas empiezan a hacerse legibles. En la primera edición de *Refactoring* de Martin Fowler se llamaba Extract Method (extraer método), y la mayoría de los editores todavía usan ese nombre.

## Motivación

La mejor razón para extraer una función es separar la intención de la implementación. Cuando lees un bloque de código y tienes que detenerte a averiguar qué hace, ese bloque merece un nombre. En cuanto lo tiene, la siguiente persona que lee ve el nombre, entiende el propósito y solo se mete en el cuerpo cuando le importan los detalles.

La regla práctica de Fowler en la segunda edición de *Refactoring* es extraer un fragmento cada vez que necesites esfuerzo para averiguar qué hace, aunque el resultado sea una función de una línea. Eso sorprende a quienes aprendieron a temerles a las funciones pequeñas por el rendimiento o por «ir saltando». Los dos miedos están en su mayoría superados:

- **Rendimiento.** Los compiladores y los motores de JavaScript modernos hacen el [inlining](https://en.wikipedia.org/wiki/Inline_expansion) de las funciones pequeñas y calientes por ti. Una llamada a función casi nunca es tu cuello de botella, y si un perfilador dice que lo es, puedes integrar esa llamada. Ver [Optimización prematura](../optimización-prematura/).
- **Navegación.** Las funciones cortas solo te cuestan navegación cuando están mal nombradas. Un buen nombre significa que no necesitas abrir la función en absoluto. «Ir a la definición» se encarga del resto.

Señales típicas que piden Extraer función:

- Una [Función larga](../función-larga/), donde necesitas desplazarte para entenderla, o donde las líneas en blanco y los comentarios la dividen en «párrafos».
- Un comentario que explica qué hacen las siguientes líneas. El comentario suele ser el nombre que debió tener la función (ver [Comentarios](../comentarios/)).
- [Código duplicado](../código-duplicado/), donde el mismo fragmento aparece en dos o más lugares. Extrae una vez, llama dos veces.
- Un condicional cuyas ramas o cuya condición son difíciles de leer (ver [Descomponer condicional](../descomponer-condicional/)).
- Un bucle que hace varias cosas, donde cada cuerpo merece su propio nombre después de [Dividir bucle](../dividir-bucle/).
- Código que mezcla niveles de [abstracción](https://en.wikipedia.org/wiki/Abstraction_(computer_science)): reglas de negocio junto a formato de cadenas junto a llamadas a la base de datos.

Extraer función también es un paso habilitador. Muchas refactorizaciones más grandes, como [Mover función](../mover-función/), [Dividir fase](../dividir-fase/), [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/) y [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/), empiezan sacando un fragmento a su propia función para que se pueda mover, reutilizar o sobrescribir.

Kent Beck describió el estado objetivo como el patrón Composed Method (método compuesto) en *Smalltalk Best Practice Patterns*: cada método hace una tarea identificable, y cada operación dentro de él está al mismo nivel de abstracción. Extraer función es el movimiento que repites para llegar ahí.

## Mecánica

Hazlo en pasos pequeños, con las pruebas pasando después de cada uno. Si tienes un [entorno de desarrollo integrado](https://en.wikipedia.org/wiki/Integrated_development_environment) con soporte automatizado para «Extract Function» (Visual Studio Code, WebStorm y la mayoría de los editores que entienden TypeScript lo tienen), deja que la herramienta haga los pasos 2 a 5, y después revisa lo que produjo.

1. **Crea una función nueva y ponle el nombre de su intención.** Pregunta «¿qué hace esto?», no «¿cómo lo hace?». Si no se te ocurre un buen nombre, es una señal de que el fragmento no es una unidad coherente; prueba con un fragmento más pequeño o más grande. Un nombre provisional está bien por un minuto, pero renómbrala antes de hacer commit.
2. **Copia el fragmento a la función nueva.** Por ahora deja el original en su lugar.
3. **Busca las variables que el fragmento usa pero no declara.** Son variables locales y parámetros de la función de origen.
   - Las variables que el fragmento solo lee se convierten en parámetros.
   - Las variables declaradas solo para usarse dentro del fragmento se mueven a la función nueva.
   - Una variable que el fragmento asigna y que el llamador usa después se convierte en el valor de retorno. Si hay exactamente una, devuélvela. Si hay varias, eso normalmente significa que el fragmento hace demasiado: elige un fragmento más pequeño, o usa primero [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/) o [Dividir variable](../dividir-variable/). Devolver un objeto o una tupla funciona como último recurso.
   - Fíjate en los parámetros que el fragmento muta. Prefiere devolver un valor nuevo en lugar de mutar un argumento.
4. **Compila.** En TypeScript con `strict` activado, el verificador de tipos detecta de inmediato la mayoría de las variables que se te pasaron: cualquier cosa que olvidaste es un error de «nombre desconocido».
5. **Reemplaza el fragmento original con una llamada a la función nueva.** Asigna el valor de retorno a la variable que necesita el llamador.
6. **Ejecuta las pruebas.** El comportamiento tiene que ser exactamente el mismo que antes. Haz commit.
7. **Busca duplicados.** Busca otro código que haga lo mismo, y reemplázalo con una llamada a la función nueva usando [Reemplazar código en línea con llamada a función](../reemplazar-código-en-línea-con-llamada-a-función/).

Si el paso 3 se convierte en una lista larga de parámetros y salidas, detente. El fragmento está enredado con lo que lo rodea. Retrocede, desenreda primero con [Deslizar sentencias](../deslizar-sentencias/) para agrupar las líneas relacionadas, o extrae una pieza más pequeña. La herramienta de último recurso de Fowler para una función que se resiste a la extracción por sus variables locales es [Reemplazar función con comando](../reemplazar-función-con-comando/), que convierte las locales en campos.

## Ejemplo

Esta es una función que imprime un recibo de un pedido en una tienda en línea. Funciona, tiene pruebas, y a nadie le gusta leerla.

```typescript
interface LineItem {
  sku: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
}

interface Order {
  id: string;
  customerName: string;
  placedAt: Date;
  items: LineItem[];
  couponCode?: string;
  shippingCountry: string;
}

export function printReceipt(order: Order): string {
  const lines: string[] = [];

  // header
  lines.push("==============================");
  lines.push(`Receipt for order ${order.id}`);
  lines.push(`Customer: ${order.customerName}`);
  lines.push(`Date: ${order.placedAt.toISOString().slice(0, 10)}`);
  lines.push("==============================");

  // items and subtotal
  let subtotal = 0;
  for (const item of order.items) {
    const lineTotal = item.quantity * item.unitPriceCents;
    subtotal += lineTotal;
    lines.push(
      `${item.quantity} x ${item.description.padEnd(20)} ${(lineTotal / 100).toFixed(2)}`,
    );
  }

  // discount: 10% off with SAVE10, capped at $25
  let discount = 0;
  if (order.couponCode === "SAVE10") {
    discount = Math.min(Math.round(subtotal * 0.1), 2_500);
  }

  // shipping: free over $50 domestic, flat $15 international
  let shipping = 0;
  if (order.shippingCountry !== "US") {
    shipping = 1_500;
  } else if (subtotal - discount < 5_000) {
    shipping = 599;
  }

  const total = subtotal - discount + shipping;
  lines.push(`Subtotal: ${(subtotal / 100).toFixed(2)}`);
  if (discount > 0) lines.push(`Discount: -${(discount / 100).toFixed(2)}`);
  lines.push(`Shipping: ${(shipping / 100).toFixed(2)}`);
  lines.push(`Total: ${(total / 100).toFixed(2)}`);
  return lines.join("\n");
}
```

Los comentarios están haciendo el trabajo que deberían hacer los nombres, y el formato de dinero `(x / 100).toFixed(2)` aparece cinco veces. Extraigamos por pasos, ejecutando las pruebas después de cada uno.

**Paso 1: sin variables locales.** El encabezado usa solo `order` y `lines`. En lugar de pasarle `lines` y mutarlo, haz que la función nueva devuelva sus propias líneas.

```typescript
function receiptHeader(order: Order): string[] {
  return [
    "==============================",
    `Receipt for order ${order.id}`,
    `Customer: ${order.customerName}`,
    `Date: ${order.placedAt.toISOString().slice(0, 10)}`,
    "==============================",
  ];
}
```

**Paso 2: una expresión duplicada.** Dar formato al dinero es una línea, pero aparece cinco veces y su intención no es obvia de un vistazo. Una función de una línea está bien.

```typescript
function formatMoney(cents: number): string {
  return (cents / 100).toFixed(2);
}
```

**Paso 3: una variable que se lee.** La regla de descuento lee `subtotal` y `order.couponCode` y produce un valor. Las entradas de solo lectura se convierten en parámetros; el único valor asignado se convierte en el valor de retorno.

```typescript
const SAVE10_RATE = 0.1;
const SAVE10_CAP_CENTS = 2_500;

function discountFor(couponCode: string | undefined, subtotalCents: number): number {
  if (couponCode !== "SAVE10") return 0;
  return Math.min(Math.round(subtotalCents * SAVE10_RATE), SAVE10_CAP_CENTS);
}

function shippingFor(country: string, discountedSubtotalCents: number): number {
  if (country !== "US") return 1_500;
  return discountedSubtotalCents < 5_000 ? 599 : 0;
}
```

**Paso 4: un bucle que hace dos cosas.** El bucle de artículos acumula el subtotal y además da formato a las líneas. Extraerlo tal cual necesitaría dos salidas, que es la señal de advertencia de la mecánica. Así que primero aplica [Dividir bucle](../dividir-bucle/), y después extrae cada mitad. El subtotal se convierte en una consulta, lo que además te deja quitar el `let` mutable.

```typescript
function lineTotal(item: LineItem): number {
  return item.quantity * item.unitPriceCents;
}

function subtotalOf(items: readonly LineItem[]): number {
  return items.reduce((sum, item) => sum + lineTotal(item), 0);
}

function itemLines(items: readonly LineItem[]): string[] {
  return items.map(
    (item) => `${item.quantity} x ${item.description.padEnd(20)} ${formatMoney(lineTotal(item))}`,
  );
}
```

**Después.** La función de nivel superior ahora se lee como el índice de un recibo.

```typescript
export function printReceipt(order: Order): string {
  const subtotal = subtotalOf(order.items);
  const discount = discountFor(order.couponCode, subtotal);
  const shipping = shippingFor(order.shippingCountry, subtotal - discount);
  const total = subtotal - discount + shipping;

  return [
    ...receiptHeader(order),
    ...itemLines(order.items),
    ...totalsLines({ subtotal, discount, shipping, total }),
  ].join("\n");
}

function totalsLines(t: { subtotal: number; discount: number; shipping: number; total: number }): string[] {
  return [
    `Subtotal: ${formatMoney(t.subtotal)}`,
    ...(t.discount > 0 ? [`Discount: -${formatMoney(t.discount)}`] : []),
    `Shipping: ${formatMoney(t.shipping)}`,
    `Total: ${formatMoney(t.total)}`,
  ];
}
```

Y el uso no cambia, que es justo el punto: los llamadores y las pruebas nunca lo notan.

```typescript
const receipt = printReceipt({
  id: "ORD-1042",
  customerName: "Dana Reyes",
  placedAt: new Date("2026-03-14T10:22:00Z"),
  items: [
    { sku: "MUG-01", description: "Ceramic mug", quantity: 2, unitPriceCents: 1_250 },
    { sku: "TEA-07", description: "Loose-leaf tea", quantity: 1, unitPriceCents: 1_899 },
  ],
  couponCode: "SAVE10",
  shippingCountry: "US",
});
console.log(receipt);
```

Fíjate en lo que ganaste más allá de la legibilidad. Las reglas de descuento y de envío ahora son cada una una [Función pura](../función-pura/) a la que puedes hacerle [pruebas unitarias](https://en.wikipedia.org/wiki/Unit_testing) directamente, sin construir un pedido completo ni analizar una cadena. Las matemáticas de precios están separadas del formato, que es el primer paso hacia [Dividir fase](../dividir-fase/): una fase calcula un modelo de recibo, una segunda lo renderiza como texto, HTML o PDF. Y a una responsable de producto que pregunte «¿cómo se calcula el envío?» ahora le puedes mostrar una función de cinco líneas.

## Cuándo usarlo

- **Cuando tienes que leer un fragmento dos veces para entenderlo.** Si un comentario explica qué hace un bloque, extrae el bloque y usa el comentario como nombre de la función.
- **Cuando una función hace varias cosas en secuencia.** Extrae cada paso para que la función padre se lea como una lista corta de pasos con nombre. Ver [Función larga](../función-larga/).
- **Cuando el mismo fragmento aparece en más de un lugar.** Extrae una vez y llámalo desde cada lugar para quitar el [Código duplicado](../código-duplicado/).
- **Cuando quieres probar una pieza de lógica por sí sola.** Un cálculo puro y extraído es mucho más fácil de probar que las mismas líneas enterradas dentro de un gestor.
- **Cuando estás preparando un cambio más grande.** Extraer la parte que necesitas cambiar la aísla, así que la siguiente refactorización o funcionalidad toca una sola función pequeña.

## Cuándo no usarlo

- **Cuando no encuentras un buen nombre.** Una función llamada `doStuff`, `processPart2` o `helper` esconde código sin explicarlo. Eso es peor que dejarlo en línea. Busca otra frontera, o déjalo como está hasta que el dominio sea más claro. Ver [Nombre misterioso](../nombre-misterioso/).
- **Cuando el cuerpo ya lo dice tan claro como lo diría un nombre.** Extraer `order.items.length === 0` a `hasNoItems(order)` puede ayudar; extraer `a + b` a `add(a, b)` no. La prueba es si quien lee tiene que pensar para entender el código en línea.
- **Cuando el fragmento está enredado con lo que lo rodea.** Si la extracción necesita cinco parámetros y devuelve tres valores, estás moviendo el enredo en lugar de quitarlo. Desenreda primero, o extrae una pieza más pequeña. Una [Lista de parámetros larga](../lista-de-parámetros-larga/) es el síntoma visible.
- **Cuando dispersarías un solo concepto.** Picar un algoritmo cohesivo de 15 líneas en cinco funciones de tres líneas que solo tienen sentido juntas obliga a quien lee a volver a montarlo. Extrae siguiendo líneas de significado, no recuentos de líneas.
- **Cuando no hay pruebas ni una herramienta fiable.** La extracción manual en un código de tipado dinámico sin pruebas puede cambiar el comportamiento en silencio: una variable que se pasó, un orden de evaluación distinto, un `return` anticipado perdido. Pon primero el código bajo prueba, como describe Michael Feathers en *Working Effectively with Legacy Code*, o usa la refactorización automatizada de tu editor.
- **Cuando el fragmento tiene salidas anticipadas.** Un `return`, `break` o `continue` a mitad del fragmento cambia el flujo de control en el llamador. Todavía puedes extraer, pero tienes que traducir la salida a un valor de retorno que el llamador verifique, lo que a menudo es una señal para reestructurar primero con [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/).
- **En un camino caliente real donde la medición dice que la llamada importa.** Raro en TypeScript, pero posible en bucles numéricos ajustados en algunos motores. Mide primero.

## Refactorización inversa

[Integrar función](../integrar-función/) es la inversa exacta. Úsala cuando el cuerpo de una función es tan claro como su nombre, cuando la indirección se apiló en una cadena de funciones que solo se delegan entre sí, o como paso temporal: integra de vuelta en una sola un grupo de funciones mal divididas, y después vuelve a extraer siguiendo mejores fronteras. Ese movimiento de integrar y volver a extraer a menudo es la forma más rápida de corregir una ronda anterior de extracción demasiado entusiasta.

## Patrones relacionados

- [Integrar función](../integrar-función/): la inversa; deshace una extracción que no se ganó su lugar.
- [Extraer variable](../extraer-variable/): la hermana más ligera, que nombra una expresión de forma local en lugar de crear una función.
- [Función larga](../función-larga/): el olor de código que Extraer función trata con más frecuencia.
- [Código duplicado](../código-duplicado/): extrae el fragmento compartido una vez y llámalo desde cada lugar donde aparecía.
- [Comentarios](../comentarios/): un comentario que describe un bloque normalmente es un nombre de función esperando a nacer.
- [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/): convierte las variables temporales en funciones, lo que quita las locales que hacen incómoda la extracción.
- [Dividir fase](../dividir-fase/): una reestructuración más grande construida con varias extracciones, que separa el cálculo de la presentación.
- [Descomponer condicional](../descomponer-condicional/): Extraer función aplicada a la condición y a cada rama de un `if`.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): renombra o reforma la función extraída en cuanto su papel sea más claro.
- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): el principio de diseño que las funciones pequeñas y bien nombradas ponen en práctica a la escala más pequeña.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 abre con Extract Function, incluida su mecánica y la justificación de «intención contra implementación». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Extract Function», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/extractFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de «Extract Method».
- Martin Fowler, «FunctionLength», martinfowler.com, 2016. El argumento de Fowler a favor de funciones pequeñas con el nombre de su intención. <https://martinfowler.com/bliki/FunctionLength.html>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. Presenta el patrón Composed Method que produce Extract Function.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. La refactorización «Compose Method» se construye sobre la extracción repetida.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 3, «Functions».
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Cómo poner bajo prueba el código sin pruebas para que la extracción sea segura.
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, tesis doctoral, University of Illinois at Urbana-Champaign, 1992. Un tratamiento formal pionero de las refactorizaciones que preservan el comportamiento.
- Documentación de Visual Studio Code, «Refactoring», incluidos Extract Method y Extract Function para TypeScript. <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, «Code refactoring». <https://en.wikipedia.org/wiki/Code_refactoring>
