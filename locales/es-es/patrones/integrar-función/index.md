---
title: Integrar función
slug: integrar-función
category: refactorings
kind: refactoring
summary: Reemplaza las llamadas a una función con el cuerpo de la función, y después borra la función, cuando el cuerpo es tan claro como el nombre o la indirección ya no se justifica.
aliases:
  - Integrar método
  - Inline Function
  - Inline Method
tags:
  - refactoring
  - readability
  - functions
  - indirection
related:
  - extraer-función
  - integrar-variable
  - elemento-perezoso
  - intermediario-innecesario
  - eliminar-intermediario
  - integrar-clase
  - cambiar-declaración-de-función
  - generalidad-especulativa
---
# Integrar función

## Resumen

Integrar función reemplaza cada llamada a una función con el cuerpo de esa función y después borra la función. La usas cuando el nombre de una función no le dice a quien lee nada que su cuerpo no diga ya, cuando una cadena de funciones solo delega a la siguiente, o como paso temporal para reagrupar código mal dividido antes de volver a extraerlo. Es la inversa de [Extraer función](../extraer-función/), y en la primera edición de *Refactoring* de Martin Fowler se llamaba Inline Method (integrar método).

## Motivación

Las funciones pequeñas y bien nombradas suelen ser un regalo para quien lee. Cada nombre explica la intención, y solo abres el cuerpo cuando te importan los detalles. Pero la indirección tiene un precio. Cada función es un nombre más que aprender, un salto más en «ir a la definición» y un lugar más donde quien lee se pregunta si está pasando algo sutil. Cuando el cuerpo de una función ya es tan claro como su nombre, la función cuesta más de lo que devuelve, y deberías integrarla en sus llamadores.

Fowler da tres razones principales para integrar en la segunda edición de *Refactoring*:

- **El cuerpo es tan claro como el nombre.** Una función llamada `isPaid(order)` cuyo cuerpo es `order.status === "paid"` añade un salto sin añadir significado. Si la expresión se lee bien por sí sola, déjala sola.
- **La indirección se apiló.** El código que evolucionó a lo largo de varias rondas de cambios a menudo termina con funciones que llaman a funciones que llaman a funciones, cada capa pasando sus argumentos directo. Quienes leen tienen que recorrer la cadena para encontrar la única línea que hace trabajo. Este es el olor [Elemento perezoso](../elemento-perezoso/) a nivel de función, y a nivel de clase se convierte en [Intermediario innecesario](../intermediario-innecesario/).
- **Quieres reagrupar.** A veces un conjunto de funciones está dividido por las líneas equivocadas. La corrección más rápida es integrarlas todas en una función grande, ver el conjunto y después aplicar de nuevo [Extraer función](../extraer-función/) siguiendo mejores fronteras. Kent Beck llama a la primera mitad de este movimiento «One Pile» (una sola pila) en *Tidy First?*: cuando las piezas confunden, vuelve a reunirlas antes de dividirlas otra vez.

Integrar también es una limpieza común después de otras refactorizaciones. Si usaste [Cambiar declaración de función](../cambiar-declaración-de-función/) con un envoltorio de migración, la función antigua se convierte en un reenvío delgado, e Integrar función es como la quitas en cuanto los llamadores se trasladan. Si se añadió una abstracción para un futuro que nunca llegó, integrarla es una respuesta directa a la [Generalidad especulativa](../generalidad-especulativa/).

Fíjate en que esta es una refactorización a nivel de código fuente para lectores humanos. Tiene poco que ver con el rendimiento. Los compiladores y los motores de JavaScript ya hacen [expansión en línea](https://en.wikipedia.org/wiki/Inline_expansion) en las llamadas calientes, así que rara vez ganas velocidad integrando a mano. Integra por claridad, y mide antes de integrar por velocidad.

## Mecánica

Trabaja en pasos pequeños y ejecuta las pruebas después de cada uno. Algunos editores, como JetBrains WebStorm, ofrecen una acción automatizada de «Inline» para funciones que gestiona los casos simples, pero aun así deberías entender lo que hace para poder revisar el resultado.

1. **Verifica que la función no sea polimórfica.** Si es un método que sobrescribe una subclase, o una implementación de una interfaz a la que los llamadores llegan a través de la interfaz, no la puedes integrar: la llamada no sabe qué cuerpo se va a ejecutar. Integra solo funciones con exactamente una implementación.
2. **Encuentra todos los llamadores.** Usa «buscar todas las referencias» de tu editor en lugar de una búsqueda de texto, porque una búsqueda de texto se salta las llamadas a través de alias y encuentra funciones sin relación que comparten el nombre. Si la función se exporta desde un paquete publicado, no controlas a todos los llamadores; ver la lista de «Cuándo no usarlo» más abajo.
3. **Reemplaza cada llamada con el cuerpo.** Sustituye los argumentos por los parámetros conforme avanzas. Si un parámetro se usa más de una vez y el argumento es una expresión con efectos secundarios o un coste real, asígnalo primero a una variable local para que se evalúe exactamente una vez.
4. **Prueba después de cada reemplazo.** No tienes que integrar todas las llamadas de una sentada. Integrar una llamada a la vez y hacer commit entre ellas mantiene cada paso trivial de revisar.
5. **Quita la definición de la función** en cuanto no queden llamadores. Vuelve a ejecutar las pruebas.

Varias cosas hacen más difícil la sustitución, y cada una merece un momento de cuidado:

- **Retornos anticipados.** Un `return` a mitad del cuerpo de la función devolvería desde el llamador una vez integrado. Reestructura primero el cuerpo en una sola expresión o en una asignación condicional, o decide que la función no es una buena candidata.
- **Recursión.** Una función recursiva no se puede integrar en sí misma; déjala como función.
- **`this` y las clausuras.** El cuerpo de un método hace referencia a `this`, y una función anidada puede capturar variables locales. Cuando mueves el cuerpo a un llamador en otra clase o módulo, esas referencias necesitan reescribirse, y puede que los miembros privados no se alcancen desde ahí en absoluto.
- **Orden de evaluación.** Una llamada a función evalúa todos sus argumentos antes de ejecutar el cuerpo. Después de integrar, una expresión de argumento puede ejecutarse más tarde, o no ejecutarse si termina del lado derecho de `&&`. Eso solo importa cuando los argumentos tienen efectos secundarios, lo que es una buena razón para revisar.

Si el cuerpo es tan complejo que estos problemas se acumulan, el consejo de Fowler es detenerse: una función difícil de integrar probablemente es una función que merece existir.

## Ejemplo

Esta es una parte de un servicio de preparación de pedidos en un sistema de almacén. Ha crecido a lo largo de varios pull requests, cada uno añadiendo un pequeño auxiliar, y ahora leer `release` significa abrir cinco funciones para encontrar dos líneas de lógica.

```typescript
type OrderStatus = "pending" | "paid" | "shipped" | "canceled";

interface OrderLine {
  sku: string;
  quantity: number;
}

interface Order {
  id: string;
  status: OrderStatus;
  onHold: boolean;
  warehouseId: string;
  lines: OrderLine[];
}

interface InventoryClient {
  reserve(warehouseId: string, sku: string, quantity: number): Promise<void>;
}

export class FulfillmentService {
  constructor(private readonly inventory: InventoryClient) {}

  async release(order: Order): Promise<boolean> {
    if (!this.canRelease(order)) return false;
    await this.reserveStock(order);
    return true;
  }

  private canRelease(order: Order): boolean {
    return this.isReleasable(order);
  }

  private isReleasable(order: Order): boolean {
    return this.isPaid(order) && this.isNotOnHold(order);
  }

  private isPaid(order: Order): boolean {
    return order.status === "paid";
  }

  private isNotOnHold(order: Order): boolean {
    return !order.onHold;
  }

  private async reserveStock(order: Order): Promise<void> {
    await this.doReserve(order.warehouseId, order.lines);
  }

  private async doReserve(warehouseId: string, lines: OrderLine[]): Promise<void> {
    for (const line of lines) {
      await this.inventory.reserve(warehouseId, line.sku, line.quantity);
    }
  }
}
```

Algunas de estas funciones se ganan su nombre y otras no. `canRelease` es un simple paso hacia `isReleasable`. `isPaid` e `isNotOnHold` envuelven expresiones que ya se leen como lenguaje natural. `doReserve` es un auxiliar «do» clásico al que `reserveStock` reenvía sin añadir nada.

**Paso 1: integra el paso directo.** `canRelease` tiene un llamador y no se sobrescribe (es privada, y la clase no está diseñada para tener subclases). Reemplaza la llamada con su cuerpo, ejecuta las pruebas y bórrala.

```typescript
async release(order: Order): Promise<boolean> {
  if (!this.isReleasable(order)) return false;
  await this.reserveStock(order);
  return true;
}
```

**Paso 2: integra los predicados triviales.** Reemplaza cada llamada dentro de `isReleasable` con la expresión que envuelve. Ningún argumento tiene efectos secundarios, así que el orden de evaluación no importa.

```typescript
private isReleasable(order: Order): boolean {
  return order.status === "paid" && !order.onHold;
}
```

Fíjate en que conservamos `isReleasable`. Combina dos reglas en un concepto de negocio, «este pedido puede salir del almacén», y es probable que ese concepto crezca (verificaciones de fraude, validación de direcciones). El nombre dice algo que el cuerpo no.

**Paso 3: integra el reenvío.** `doReserve` recibe las piezas del pedido como parámetros separados. Cuando lo integres, sustituye `order.warehouseId` y `order.lines` por los parámetros.

```typescript
export class FulfillmentService {
  constructor(private readonly inventory: InventoryClient) {}

  async release(order: Order): Promise<boolean> {
    if (!this.isReleasable(order)) return false;
    await this.reserveStock(order);
    return true;
  }

  private isReleasable(order: Order): boolean {
    return order.status === "paid" && !order.onHold;
  }

  private async reserveStock(order: Order): Promise<void> {
    for (const line of order.lines) {
      await this.inventory.reserve(order.warehouseId, line.sku, line.quantity);
    }
  }
}
```

Los llamadores no ven ninguna diferencia, que es como debería percibirse una refactorización desde fuera:

```typescript
const inventory: InventoryClient = {
  async reserve(warehouseId, sku, quantity) {
    console.log(`reserve ${quantity} x ${sku} in ${warehouseId}`);
  },
};

const service = new FulfillmentService(inventory);
const released = await service.release({
  id: "ORD-2201",
  status: "paid",
  onHold: false,
  warehouseId: "WH-EAST",
  lines: [
    { sku: "BOLT-M8", quantity: 200 },
    { sku: "NUT-M8", quantity: 200 },
  ],
});
console.log(released); // true
```

La clase pasó de siete miembros a cuatro, y cada función restante tiene un nombre que añade información. Quien lee ahora puede ver toda la regla de liberación sin salir de la pantalla.

**Una nota sobre reagrupar.** Supón que, en cambio, `reserveStock` y una hermana `releaseStock` se hubieran dividido cada una en tres auxiliares siguiendo líneas arbitrarias («validar», «construir solicitud», «enviar»). Integrar las seis en sus dos padres a menudo revela que la costura real es otra: quizá las dos comparten un paso de «líneas agrupadas por almacén» que merece ser una sola función. Integra primero, mira el conjunto y después vuelve a extraer. El desvío por una función más grande suele ser más rápido que intentar reacomodar las piezas pequeñas en su lugar.

## Cuándo usarlo

- **Cuando el cuerpo lo dice tan claro como el nombre.** Una función de una línea que envuelve una expresión que se lee con naturalidad (`order.lines.length === 0`, `!user.disabled`) normalmente se puede ir, a menos que el nombre capture un concepto del dominio que la expresión no.
- **Cuando las funciones solo reenvían a otras funciones.** Una cadena donde cada capa le pasa los mismos argumentos a la siguiente añade saltos sin añadir significado. Colápsala para que quienes leen lleguen a la lógica en un solo paso.
- **Cuando un grupo de funciones está dividido por las fronteras equivocadas.** Intégralas de vuelta en un solo lugar, y después extrae siguiendo las costuras que revela el conjunto.
- **Cuando quitas un envoltorio de migración.** Después de una migración con [Cambiar declaración de función](../cambiar-declaración-de-función/), el nombre antiguo es un reenvío. Intégralo en los llamadores que queden y bórralo.
- **Cuando limpias abstracciones construidas para un futuro que no llegó.** Un gancho de estrategia con una sola implementación y sin perspectiva de una segunda es candidato. Ver [Generalidad especulativa](../generalidad-especulativa/).
- **Cuando una función está mal nombrada y no encuentras un buen nombre.** A veces el movimiento honesto es integrarla, ver el código en contexto y decidir si existe una mejor extracción.

## Cuándo no usarlo

- **Cuando la función es polimórfica.** Si las subclases sobrescriben el método, o los llamadores llegan a él a través de una interfaz con varias implementaciones, integrar un cuerpo en una llamada cambia el comportamiento para las demás.
- **Cuando la función es parte de una interfaz publicada.** No puedes integrar en llamadores que no controlas. En su lugar, márcala como obsoleta con un reemplazo claro, e integra solo dentro de tu propio código. Ver [Deprecación de API](../deprecación-de-api/).
- **Cuando el nombre captura un concepto del dominio.** `isEligibleForFreeShipping(order)` puede contener hoy una sola comparación, pero el nombre es la regla de negocio. Integrarla dispersa la regla entre las llamadas, y el siguiente cambio a la regla se convierte en una [Cirugía de escopeta](../cirugía-de-escopeta/).
- **Cuando hay muchos llamadores y el cuerpo es más que trivial.** Integrar un cuerpo de cinco líneas en veinte lugares crea [Código duplicado](../código-duplicado/). Integra solo si el cuerpo es tan corto que la duplicación es inofensiva.
- **Cuando el cuerpo tiene retornos anticipados, recursión o uso intenso de estado privado.** Estas cosas hacen propensa a errores la sustitución. Si integrar requiere reestructurar primero el cuerpo, pregúntate si la función está haciendo un trabajo real.
- **Cuando el motivo es la velocidad.** Los motores ya integran las llamadas calientes. Integra a mano por rendimiento solo cuando un perfilador muestre que la llamada misma es el coste, lo cual es raro.

## Refactorización inversa

[Extraer función](../extraer-función/) es la inversa exacta: toma un fragmento, le da un nombre y lo reemplaza con una llamada. Las dos se usan juntas a menudo. Integra un grupo confuso de funciones para ver el conjunto, y después vuelve a extraer siguiendo mejores líneas. Si te descubres integrando una función que extrajiste la semana pasada, eso no es un fracaso; es el ritmo normal de aprender dónde están las costuras reales de un fragmento de código.

## Patrones relacionados

- [Extraer función](../extraer-función/): la inversa, y el siguiente paso natural después de integrar para reagrupar.
- [Integrar variable](../integrar-variable/): la misma idea para una variable local cuyo nombre no le añade nada a su expresión.
- [Elemento perezoso](../elemento-perezoso/): el olor de código de una función o clase que hace demasiado poco para justificar su existencia.
- [Intermediario innecesario](../intermediario-innecesario/): la versión a nivel de clase del reenvío excesivo, que se trata con [Eliminar intermediario](../eliminar-intermediario/).
- [Integrar clase](../integrar-clase/): integra una clase que hace demasiado poco en otra, como hace Integrar función con las funciones.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): su mecánica de migración deja reenvíos que Integrar función quita.
- [Generalidad especulativa](../generalidad-especulativa/): la indirección añadida para necesidades imaginadas es un blanco frecuente de la integración.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 cubre Inline Function junto con Extract Function. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Inline Function», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/inlineFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de «Inline Method».
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. La limpieza «One Pile»: reúne las piezas dispersas antes de reorganizarlas.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Usa la integración como paso en varias refactorizaciones dirigidas a patrones, incluida «Inline Singleton».
- Martin Fowler, «FunctionLength», martinfowler.com, 2016. El argumento a favor de funciones pequeñas que revelan su intención, que también te dice cuándo una función no se está ganando su lugar. <https://martinfowler.com/bliki/FunctionLength.html>
- Documentación de Visual Studio Code, «Refactoring». Describe las acciones de código del editor, incluidas las refactorizaciones que proporciona el servicio de lenguaje de TypeScript. <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, «Inline expansion». La optimización del compilador, relacionada con esta refactorización pero distinta. <https://en.wikipedia.org/wiki/Inline_expansion>
- Wikipedia, «Code refactoring». <https://en.wikipedia.org/wiki/Code_refactoring>
