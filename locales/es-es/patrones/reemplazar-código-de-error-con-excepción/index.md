---
title: Reemplazar código de error con excepción
slug: reemplazar-código-de-error-con-excepción
category: refactorings
kind: refactoring
summary: Deja de señalar los fallos con valores de retorno especiales como -1, null o un código de estado, y lanza una excepción que el llamador no pueda ignorar en silencio.
aliases:
  - Reemplazar código de retorno con excepción
  - Replace Error Code with Exception
  - Replace Return Code with Exception
tags:
  - refactoring
  - error-handling
  - exceptions
  - api-design
related:
  - tipo-resultado
  - excepciones-como-control-de-flujo
  - ocultamiento-de-errores
  - falla-rápido
  - introducir-caso-especial
  - separar-consulta-de-modificador
  - introducir-aserción
---
# Reemplazar código de error con excepción

## Resumen

Reemplazar código de error con excepción cambia una función que notifica los fallos mediante su valor de retorno (un `-1`, un `false`, un `null` o un estado numérico) para que en su lugar lance una [excepción](https://en.wikipedia.org/wiki/Exception_handling). El valor de retorno normal entonces significa solo éxito, y el fallo viaja por un canal aparte que los llamadores no pueden ignorar por accidente. Martin Fowler catalogó el movimiento en la primera edición de *Refactoring* (1999), y sigue en el catálogo de refactorizaciones en línea. Pertenece a una familia de decisiones sobre cómo notifica los fallos el código, y es la correcta solo cuando el fallo es inusual para el llamador; esta página también cubre cuándo ir en la otra dirección.

## Motivación

Los [códigos de retorno](https://en.wikipedia.org/wiki/Return_code) vienen de lenguajes sin excepciones. En C, una función devuelve `-1` y asigna `errno`, y se espera que cada llamador lo compruebe. El problema es la palabra «espera». Nada obliga a la comprobación, y en la práctica muchos llamadores se la saltan, sobre todo los escritos con prisa, los que están tres capas por encima y los que están en caminos de código que nadie prueba.

Los códigos de error causan varios problemas distintos:

- **Son fáciles de ignorar.** Un llamador que olvida comparar contra `-1` sigue adelante con un valor falso. El fallo aparece después, en otro lugar, con un síntoma engañoso. Esto es lo opuesto de [Falla rápido](../falla-rápido/), y con frecuencia se convierte en [Ocultamiento de errores](../ocultamiento-de-errores/).
- **Sobrecargan el valor de retorno.** Cuando `-1` significa «no encontrado» y cualquier otro número significa «el índice», el tipo de retorno mezcla dos significados. Ese es el [problema del semipredicado](https://en.wikipedia.org/wiki/Semipredicate_problem): ¿qué pasa cuando un resultado legítimo resulta igual al valor de error?
- **Hay que pasarlos hacia arriba a mano.** Si el código que puede gestionar el fallo está a tres llamadas del código que la detecta, cada función intermedia necesita una línea `if (result < 0) return result;`. Esa fontanería desplaza a la lógica real.
- **Cargan poca información.** Un `-2` te dice que algo falló pero no qué pedido, qué producto ni cuántas unidades faltaban.

Una excepción corrige todo esto. No se puede ignorar por accidente: si nadie la captura, la operación se detiene y el fallo se notifica. Se salta automáticamente las capas intermedias. Carga un tipo sobre el que el gestor se puede ramificar, un mensaje, campos estructurados y un stack trace. Y el tipo de retorno de la función ahora describe solo el caso de éxito.

La propia advertencia de Fowler es el corazón de usar bien esta refactorización: las excepciones se deberían usar para el comportamiento excepcional, para fallos que el llamador inmediato no espera como parte del flujo normal. Si un fallo es rutinario, parte del negocio de todos los días (una búsqueda que no encuentra nada, una validación que rechaza la entrada de la persona usuaria, un código de cupón que no existe), una excepción es la herramienta equivocada. Usar excepciones para resultados ordinarios es el antipatrón [Excepciones como control de flujo](../excepciones-como-control-de-flujo/), y en ese caso la segunda edición de *Refactoring* te dirige a Replace Exception with Precheck (reemplazar excepción con verificación previa), dejando que el llamador pruebe la condición primero. En TypeScript, un [Tipo resultado](../tipo-resultado/) explícito es otra opción fuerte para los fallos esperados. Elegir entre estas es la decisión real; la mecánica es fácil.

## Mecánica

1. **Decide si el fallo es excepcional.** Pregúntate si un llamador típico espera este resultado como parte del trabajo normal. Si sí, detente y considera en su lugar un [Tipo resultado](../tipo-resultado/) o una verificación previa. Si no, continúa.
2. **Define el tipo de excepción.** Crea una subclase de `Error` con el nombre de el fallo (`InsufficientStockError`, no `InventoryError2`), con campos para los datos que necesita un gestor o un log. Decide si los tipos de error existentes ya la cubren.
3. **Encuentra cada llamador y decide cómo debería gestionar el fallo cada uno.** Los llamadores que comprueban el código y se recuperan reciben un `try/catch` alrededor de la llamada. Los llamadores que solo propagan el código normalmente pueden simplemente dejar de comprobar. Los llamadores que ignoraban el código no reciben nada, lo que a menudo es la corrección de un bug que deberías mencionar en el commit.
4. **Si hay muchos llamadores, migra por etapas.** El enfoque de Fowler es crear una función nueva que lance la excepción, implementada en términos de la antigua o viceversa, mover a los llamadores uno a la vez y borrar la función antigua cuando ya no le queden llamadores. Ejecuta las pruebas después de cada llamador.
5. **Cambia la función para que lance la excepción** en el lugar donde antes devolvía el código, y cambia su tipo de retorno para que ya no incluya el valor de error.
6. **Quita las comprobaciones de códigos de error** y el código repetitivo de propagación en las capas intermedias.
7. **Compila y prueba,** incluidas pruebas que afirmen que la excepción se lanza con el tipo y los datos correctos.

## Ejemplo

Un servicio de almacén reserva existencias para una línea de pedido. El autor original usó códigos de error, y los llamadores muestran el coste.

```typescript
const ERR_UNKNOWN_SKU = -1;
const ERR_INSUFFICIENT_STOCK = -2;
const ERR_WAREHOUSE_LOCKED = -3;

class Inventory {
  private readonly onHand = new Map<string, number>();
  private locked = false;

  constructor(initial: Record<string, number>) {
    for (const [sku, qty] of Object.entries(initial)) this.onHand.set(sku, qty);
  }

  lockForStocktake(): void {
    this.locked = true;
  }

  /** Returns the remaining quantity, or a negative error code. */
  reserve(sku: string, quantity: number): number {
    if (this.locked) return ERR_WAREHOUSE_LOCKED;
    const available = this.onHand.get(sku);
    if (available === undefined) return ERR_UNKNOWN_SKU;
    if (available < quantity) return ERR_INSUFFICIENT_STOCK;
    this.onHand.set(sku, available - quantity);
    return available - quantity;
  }
}

interface OrderLine {
  sku: string;
  quantity: number;
}

function reserveOrder(inventory: Inventory, lines: OrderLine[]): number {
  for (const line of lines) {
    const result = inventory.reserve(line.sku, line.quantity);
    if (result < 0) return result; // propagate
  }
  return 0;
}

function placeOrder(inventory: Inventory, lines: OrderLine[]): string {
  const result = reserveOrder(inventory, lines);
  if (result === ERR_INSUFFICIENT_STOCK) return "Some items are out of stock.";
  if (result === ERR_WAREHOUSE_LOCKED) return "Ordering is paused, try again shortly.";
  return "Order placed.";
}
```

Aquí se esconden tres bugs y olores. `placeOrder` olvidó `ERR_UNKNOWN_SKU`, así que un pedido que contiene un producto inexistente muestra «Order placed.». `reserveOrder` existe en parte para reenviar códigos. Y cuando se acaban las existencias, nadie puede saber qué SKU (stock keeping unit, unidad de mantenimiento de existencias) lo causó ni cuántas unidades había disponibles, así que el cliente recibe un mensaje vago. También hay un cuarto problema, más sutil, que esta refactorización no resuelve por sí sola: las líneas anteriores se quedan reservadas cuando falla una línea posterior. Las excepciones hacen más fácil gestionar eso en un solo lugar, como vas a ver.

¿Un faltante de existencias es excepcional? En este negocio, la tienda comprueba la disponibilidad antes de mostrar el botón de pago, así que para cuando se ejecuta `reserve` un faltante significa una carrera con otro comprador o un problema de datos. Es raro y el llamador inmediato no puede hacer mucho al respecto. Un SKU desconocido es un error de programación o de datos. Un almacén bloqueado es una condición operativa. Las tres califican.

**Paso 1: define los tipos de excepción,** con los datos que necesita un gestor.

```typescript
export class ReservationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class UnknownSkuError extends ReservationError {
  constructor(readonly sku: string) {
    super(`Unknown SKU ${sku}`);
  }
}

export class InsufficientStockError extends ReservationError {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Only ${available} of ${sku} available, ${requested} requested`);
  }
}

export class WarehouseLockedError extends ReservationError {
  constructor() {
    super("Warehouse is locked for stocktake");
  }
}
```

Una clase base común deja que un llamador atrape toda la familia con una sola comprobación `instanceof`, mientras que los gestores específicos todavía pueden distinguir los casos. Asignar `name` a partir de `new.target` da una salida de log legible para cada subclase.

**Paso 2: lanza excepciones en lugar de devolver códigos.** El tipo de retorno ahora significa una sola cosa: la cantidad restante.

```typescript
class Inventory {
  private readonly onHand = new Map<string, number>();
  private locked = false;

  constructor(initial: Record<string, number>) {
    for (const [sku, qty] of Object.entries(initial)) this.onHand.set(sku, qty);
  }

  lockForStocktake(): void {
    this.locked = true;
  }

  reserve(sku: string, quantity: number): number {
    if (this.locked) throw new WarehouseLockedError();
    const available = this.onHand.get(sku);
    if (available === undefined) throw new UnknownSkuError(sku);
    if (available < quantity) throw new InsufficientStockError(sku, quantity, available);
    this.onHand.set(sku, available - quantity);
    return available - quantity;
  }

  release(sku: string, quantity: number): void {
    this.onHand.set(sku, (this.onHand.get(sku) ?? 0) + quantity);
  }
}
```

**Paso 3: quita el reenvío y gestiona los fallos donde puedes actuar sobre ellas.** La función intermedia ya no reenvía nada. Gana la reversión que siempre necesitó, porque un `catch` le da un solo lugar para deshacer el trabajo parcial.

```typescript
function reserveOrder(inventory: Inventory, lines: readonly OrderLine[]): void {
  const reserved: OrderLine[] = [];
  try {
    for (const line of lines) {
      inventory.reserve(line.sku, line.quantity);
      reserved.push(line);
    }
  } catch (error) {
    for (const line of reserved) inventory.release(line.sku, line.quantity);
    throw error;
  }
}

function placeOrder(inventory: Inventory, lines: readonly OrderLine[]): string {
  try {
    reserveOrder(inventory, lines);
    return "Order placed.";
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      return `Sorry, only ${error.available} of ${error.sku} left.`;
    }
    if (error instanceof WarehouseLockedError) {
      return "Ordering is paused, try again shortly.";
    }
    throw error; // unknown SKU and anything unexpected go to the global handler
  }
}
```

Y el uso:

```typescript
const inventory = new Inventory({ "MUG-01": 5, "TEA-07": 1 });

console.log(placeOrder(inventory, [{ sku: "MUG-01", quantity: 2 }, { sku: "TEA-07", quantity: 3 }]));
// "Sorry, only 1 of TEA-07 left."  (the two mugs were released)

console.log(placeOrder(inventory, [{ sku: "MUG-01", quantity: 2 }]));
// "Order placed."

placeOrder(inventory, [{ sku: "MUG-99", quantity: 1 }]);
// throws UnknownSkuError: Unknown SKU MUG-99, instead of silently succeeding
```

Fíjate en el `catch (error)`. Con la opción `strict` de TypeScript, `useUnknownInCatchVariables` hace que `error` tenga tipo `unknown`, así que tienes que estrecharlo con `instanceof` antes de leer sus campos. Eso es una ventaja: JavaScript puede lanzar cualquier cosa, y el compilador te obliga a comprobar. Fíjate también en el `throw error` final. Capturar todas las excepciones y devolver una cadena amigable reintroduciría exactamente el fallo silencioso que acabas de quitar.

Cuando envuelvas un error de bajo nivel en uno del dominio, pásalo como causa (`new ReservationError("…", { cause: error })`). La opción estándar `cause` de `Error`, disponible desde ES2022, conserva el stack original para depurar.

## Cuándo usarlo

- **Cuando los llamadores olvidan rutinariamente comprobar el código.** Si encuentras aunque sea un llamador que ignora un fallo, la API es demasiado fácil de usar mal.
- **Cuando el fallo es raro y el llamador inmediato no la puede corregir.** Un archivo de configuración faltante, un registro corrupto, una conexión perdida, un invariante violado: estos deberían detener la operación y llegar a un gestor que pueda registrar, reintentar o notificar.
- **Cuando varias capas no hacen nada más que reenviar el código.** Las excepciones se saltan esas capas y borran el código repetitivo.
- **Cuando el valor de error choca con resultados válidos.** Si `-1`, `0` o `null` también podrían ser una respuesta legítima, el tipo de retorno es ambiguo.
- **Cuando el gestor necesita detalles.** Un objeto excepción carga campos tipados y un stack trace; un entero no.

## Cuándo no usarlo

- **Cuando el fallo es un resultado ordinario y esperado.** «No hay ningún usuario con ese correo», «el cupón venció» y «el campo del formulario es inválido» son resultados de negocio, no excepciones. Devuélvelos explícitamente con un [Tipo resultado](../tipo-resultado/), una unión como `{ ok: true; value } | { ok: false; reason }`, o un `undefined` que el sistema de tipos rastree. Lanzar excepciones para ellos es [Excepciones como control de flujo](../excepciones-como-control-de-flujo/).
- **Cuando el llamador puede comprobar primero a bajo coste.** Si `inventory.has(sku)` responde la pregunta, dejar que los llamadores prueben antes de llamar (el Replace Exception with Precheck de Fowler) es más simple que lanzar y capturar.
- **Cuando cada llamador tiene que gestionar el fallo y el compilador debería hacerlo cumplir.** TypeScript no tiene excepciones verificadas: la firma de una función no declara lo que lanza. Si olvidar gestionar un fallo sería un bug serio, un tipo Result lo hace parte de la firma, cosa que una excepción no puede.
- **En un camino crítico donde los fallos son frecuentes.** Crear un `Error` captura un stack trace, lo que cuesta mucho más que devolver un valor. Para un parser que rechaza la mayoría de sus entradas, los códigos o los resultados son mejores.
- **A través de fronteras de procesos o de lenguajes.** Una API HTTP, una cola de mensajes o una herramienta de línea de comandos no pueden lanzarle una excepción a su llamador. Los códigos de estado y los códigos de salida son el contrato correcto ahí; traduce las excepciones a códigos en la frontera, y de vuelta en el otro lado.
- **Cuando existe un valor predeterminado sensato.** Si «sin descuento» o «cliente invitado» es una respuesta perfectamente buena, devuelve un valor de caso especial en lugar de fallar. Ver [Introducir caso especial](../introducir-caso-especial/).

## Refactorización inversa

La primera edición de *Refactoring* no tiene una inversa con este nombre, pero moverse en la otra dirección es común hoy en los códigos TypeScript. Cuando descubres que una excepción que se lanza en realidad es un resultado rutinario que los llamadores siempre capturan, reemplaza la excepción con un [Tipo resultado](../tipo-resultado/) devuelto, o con una verificación previa que el llamador ejecuta primero. La prueba es la misma en las dos direcciones: ¿cómo de sorprendente es este fallo para el código que llama a la función?

## Patrones relacionados

- [Tipo resultado](../tipo-resultado/): la alternativa principal, que hace de el fallo un valor de retorno explícito y tipado; mejor para los fallos esperados.
- [Excepciones como control de flujo](../excepciones-como-control-de-flujo/): el antipatrón que creas si aplicas esta refactorización a resultados ordinarios.
- [Ocultamiento de errores](../ocultamiento-de-errores/): en lo que se convierten los códigos de error ignorados y los bloques `catch` demasiado amplios.
- [Falla rápido](../falla-rápido/): el principio que apoyan las excepciones, detenerse a la primera señal de un estado inválido.
- [Introducir caso especial](../introducir-caso-especial/): cuando el «fallo» tiene un valor predeterminado sensato, devuelve un objeto que lo represente en lugar de señalar un error.
- [Separar consulta de modificador](../separar-consulta-de-modificador/): un `reserve` que cambia el estado y además notifica un código está haciendo dos cosas; separarlas a menudo aclara qué fallos son excepcionales.
- [Introducir aserción](../introducir-aserción/): para condiciones que nunca deberían ocurrir en código correcto, una aserción documenta la suposición de forma más directa que una excepción del dominio.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La original Replace Error Code with Exception, junto con Replace Exception with Test.
- Martin Fowler, «Replace Error Code with Exception», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceErrorCodeWithException.html>
- Martin Fowler, «Replace Exception with Precheck», catálogo de Refactoring, refactoring.com. El movimiento que hay que usar cuando un fallo no es excepcional. <https://refactoring.com/catalog/replaceExceptionWithPrecheck.html>
- Martin Fowler, «Replacing Throwing Exceptions with Notification in Validations», martinfowler.com, 2014. Por qué los fallos de validación no deberían ser excepciones. <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Capítulo 10, «Exceptions», incluido el consejo de usar excepciones solo para condiciones excepcionales.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. El capítulo 7, «Error Handling», de Michael Feathers, argumenta a favor de las excepciones sobre los códigos de retorno.
- Steve Klabnik y Carol Nichols, *The Rust Programming Language*, capítulo 9, «Error Handling». Un lenguaje que separa los errores recuperables (`Result`) de los irrecuperables (`panic!`), lo que es un modelo útil para esta decisión. <https://doc.rust-lang.org/book/ch09-00-error-handling.html>
- MDN Web Docs, «Error: cause». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause>
- Documentación de TypeScript, «useUnknownInCatchVariables». <https://www.typescriptlang.org/tsconfig/#useUnknownInCatchVariables>
- Wikipedia, «Exception handling». <https://en.wikipedia.org/wiki/Exception_handling>
