---
title: Reemplazar variable derivada con consulta
slug: reemplazar-variable-derivada-con-consulta
category: refactorings
kind: refactoring
summary: Quita una variable guardada cuyo valor siempre se puede calcular a partir de otros datos, y calcúlalo bajo demanda, para que nunca pueda desincronizarse.
aliases:
  - Replace Derived Variable with Query
tags:
  - refactoring
  - mutable-data
  - data
  - consistency
related:
  - reemplazar-temporal-con-consulta
  - datos-mutables
  - introducir-aserción
  - eliminar-código-muerto
  - combinar-funciones-en-transformación
  - memoización
  - dividir-variable
  - encapsular-variable
---
# Reemplazar variable derivada con consulta

## Resumen

Reemplazar variable derivada con consulta quita un campo o una variable que guarda un valor que podrías calcular a partir de otros datos, y reemplaza cada lectura con una función que hace el cálculo. Un total acumulado que cada mutador tiene que acordarse de actualizar se convierte en un getter que suma los artículos. Los datos ahora tienen una sola [fuente única de verdad](https://en.wikipedia.org/wiki/Single_source_of_truth), y toda una clase de bugs de «se me olvidó actualizar el total» desaparece. Martin Fowler la añadió a la segunda edición de *Refactoring* (2018), en el capítulo sobre organizar datos.

## Motivación

Los datos mutables son una de las mayores fuentes de bugs en el código de negocio ordinario. Cada asignación es un lugar donde el estado del programa puede hacerse inconsistente, y cuantos más lugares asignan un valor, más difícil es razonar sobre él. Una variable derivada es un dato mutable con un giro: su valor correcto ya está completamente determinado por otros datos, así que cada asignación a ella es trabajo redundante que solo puede salir mal.

Imagina una clase de carrito de compras con un array `items` y un campo `totalCents`. El constructor pone el total en cero, `addItem` le suma, `removeItem` le resta, y `changeQuantity` lo ajusta por la diferencia. Son tres lugares que hay que mantener al paso de los artículos, más cada método futuro que alguien añada. Cuando dentro de seis meses una colega escriba `clear()` y reinicie los artículos pero no el total, nada deja de compilar. Un cliente simplemente ve un carrito vacío que cuesta 42 $.

El razonamiento de Fowler en *Refactoring* es que un cálculo hace explícito el significado de los datos y quita el riesgo de que el valor guardado no coincida con la fuente. Un getter llamado `totalCents` cuyo cuerpo dice «suma de cantidad por precio unitario» le dice a quien lee exactamente qué es el total. Un campo con ese nombre solo le dice que alguien, en algún sitio, se supone que lo mantiene correcto.

Señales típicas:

- Un campo que varios métodos actualizan «de paso» cada vez que cambia otro campo.
- Comentarios como «acuérdate de actualizar el recuento cuando cambies esta lista».
- Bugs que aparecen como un resumen que no coincide con los detalles: una insignia que dice «3 sin leer» sobre una bandeja de entrada con dos mensajes sin leer.
- Pruebas que preparan un objeto y después también tienen que fijar su campo derivado, o que se rompen cuando se les olvida.
- El olor [Datos mutables](../datos-mutables/) en general, cuando intentas reducir el alcance y el número de asignaciones.

Hay una excepción importante, que Fowler también señala. Si los datos de origen son inmutables, un valor derivado calculado una vez al construir no puede desviarse, porque nada de lo que depende puede cambiar. En ese caso, guardar el valor derivado en un campo es inofensivo y a veces útil. La refactorización trata de los valores derivados cuyas fuentes siguen moviéndose.

## Mecánica

El truco de la mecánica es demostrar que el cálculo es correcto antes de confiar en él, usando una aserción que compare el valor guardado con el calculado mientras los dos todavía existen.

1. **Identifica cada punto donde se actualiza la variable.** Usa el «buscar todas las referencias» de tu editor, y filtra las escrituras. Si la variable es un campo público que se escribe desde fuera de la clase, aplica primero [Encapsular variable](../encapsular-variable/) para que cada escritura pase por un solo lugar. Si una variable se usa para más de un propósito, usa [Dividir variable](../dividir-variable/) para separarlos.
2. **Crea una función que calcule el valor a partir de sus fuentes.** Ponle el nombre de lo que significa el valor, no de cómo se calcula.
3. **Usa [Introducir aserción](../introducir-aserción/) para verificar que la variable y el cálculo coincidan** dondequiera que se lea la variable. En TypeScript esto puede ser un pequeño helper `assert` o el módulo `node:assert` de Node.
4. **Ejecuta las pruebas.** Si una aserción se dispara, encontraste o un error en tu cálculo o un bug existente donde el valor guardado ya se desvía. De cualquier forma, detente y entiéndelo antes de seguir. Encontrar un bug latente en este paso es común, y es justo el tipo de bug que esta refactorización elimina.
5. **Reemplaza cada lector de la variable con una llamada a la función nueva.** Si convertiste el cálculo en un getter con el mismo nombre, muchos lectores cambian automáticamente.
6. **Ejecuta las pruebas.**
7. **Aplica [Eliminar código muerto](../eliminar-código-muerto/) a la declaración y a cada actualización de la variable.** Vuelve a ejecutar las pruebas. Haz commit.

Si la aserción del paso 3 alguna vez se dispara en código de producción que publicaste de forma temporal, eso también es información valiosa, pero es mejor mantener toda esta secuencia dentro de una rama de vida corta y confiar en las pruebas.

## Ejemplo

Un sistema de almacén lleva el inventario de cada producto en varios contenedores. La clase `StockLevel` guarda un campo `onHand` que los métodos de movimiento actualizan sobre la marcha.

```typescript
interface BinQuantity {
  binId: string;
  quantity: number;
}

export class StockLevel {
  private bins = new Map<string, number>();
  private onHand = 0; // must equal the sum of all bins

  constructor(readonly sku: string, initial: readonly BinQuantity[] = []) {
    for (const { binId, quantity } of initial) {
      this.bins.set(binId, quantity);
      this.onHand += quantity;
    }
  }

  receive(binId: string, quantity: number): void {
    this.bins.set(binId, (this.bins.get(binId) ?? 0) + quantity);
    this.onHand += quantity;
  }

  pick(binId: string, quantity: number): void {
    const current = this.bins.get(binId) ?? 0;
    if (quantity > current) throw new Error(`Bin ${binId} holds only ${current}`);
    this.bins.set(binId, current - quantity);
    this.onHand -= quantity;
  }

  transfer(fromBin: string, toBin: string, quantity: number): void {
    this.pick(fromBin, quantity);
    this.receive(toBin, quantity);
  }

  // Added later for cycle counts. Forgot to touch onHand.
  correctCount(binId: string, countedQuantity: number): void {
    this.bins.set(binId, countedQuantity);
  }

  get totalOnHand(): number {
    return this.onHand;
  }

  canFulfill(quantity: number): boolean {
    return this.onHand >= quantity;
  }
}
```

El bug es visible en cuanto lo buscas: `correctCount` cambia un contenedor pero deja `onHand` en paz. Después de que un recuento cíclico encuentra 3 unidades donde el sistema creía que había 10, `canFulfill(8)` sigue diciendo que sí, y a un pedido se le promete inventario que no existe.

**Pasos 1 a 3: encuentra las actualizaciones, escribe el cálculo y añade la aserción.** Las actualizaciones son el constructor, `receive` y `pick` (`transfer` pasa por esas dos). El cálculo es una suma sobre los contenedores. Antes de cambiar cualquier lector, añade una aserción en cada lectura.

```typescript
import assert from "node:assert/strict";

export class StockLevel {
  // ...fields and mutators unchanged...

  private calculatedOnHand(): number {
    let sum = 0;
    for (const quantity of this.bins.values()) sum += quantity;
    return sum;
  }

  get totalOnHand(): number {
    assert.equal(this.onHand, this.calculatedOnHand());
    return this.onHand;
  }

  canFulfill(quantity: number): boolean {
    assert.equal(this.onHand, this.calculatedOnHand());
    return this.onHand >= quantity;
  }
}
```

**Paso 4: ejecuta las pruebas.** Si la suite de pruebas tiene un caso de `correctCount` acompañado de una verificación de inventario, la aserción se dispara y expone el desvío. Si no lo tiene, este es un buen momento para escribir esa prueba. Documenta el bug que estás a punto de corregir como efecto secundario de la refactorización. En sentido estricto, corregirlo cambia el comportamiento; dilo en el mensaje del commit para que nadie se sorprenda.

**Pasos 5 a 7: cambia los lectores, y después borra el campo.** En cuanto cada lector usa el cálculo, el campo y sus actualizaciones son código muerto.

```typescript
interface BinQuantity {
  binId: string;
  quantity: number;
}

export class StockLevel {
  private readonly bins = new Map<string, number>();

  constructor(readonly sku: string, initial: readonly BinQuantity[] = []) {
    for (const { binId, quantity } of initial) this.bins.set(binId, quantity);
  }

  receive(binId: string, quantity: number): void {
    this.bins.set(binId, (this.bins.get(binId) ?? 0) + quantity);
  }

  pick(binId: string, quantity: number): void {
    const current = this.bins.get(binId) ?? 0;
    if (quantity > current) throw new Error(`Bin ${binId} holds only ${current}`);
    this.bins.set(binId, current - quantity);
  }

  transfer(fromBin: string, toBin: string, quantity: number): void {
    this.pick(fromBin, quantity);
    this.receive(toBin, quantity);
  }

  correctCount(binId: string, countedQuantity: number): void {
    this.bins.set(binId, countedQuantity);
  }

  get totalOnHand(): number {
    let sum = 0;
    for (const quantity of this.bins.values()) sum += quantity;
    return sum;
  }

  canFulfill(quantity: number): boolean {
    return this.totalOnHand >= quantity;
  }
}

// Usage
const level = new StockLevel("WIDGET-42", [
  { binId: "A-01", quantity: 6 },
  { binId: "B-07", quantity: 4 },
]);
level.transfer("A-01", "B-07", 2);
level.correctCount("B-07", 3); // cycle count found less than expected
console.log(level.totalOnHand); // 7
console.log(level.canFulfill(8)); // false
```

Cada mutador ahora hace una sola cosa. Añadir un tipo de movimiento nuevo, como `scrap` o `returnToVendor`, no puede romper el total, porque no hay ningún total que romper. La clase también es más pequeña, y el significado de «en existencia» queda escrito en un solo getter.

### Una variante: derivada de entradas inmutables

A veces la fuente es un valor que nunca cambia después de construirse, por ejemplo una instantánea de factura cargada del almacenamiento. Entonces un campo derivado fijado una vez en el constructor es seguro:

```typescript
export class InvoiceSnapshot {
  readonly totalCents: number;

  constructor(readonly lines: readonly { amountCents: number }[]) {
    this.totalCents = lines.reduce((sum, line) => sum + line.amountCents, 0);
  }
}
```

Con arrays y campos `readonly`, TypeScript mismo protege el invariante. Puedes dejar esto en paz, o producir esos valores derivados en bloque con [Combinar funciones en transformación](../combinar-funciones-en-transformación/), que construye un registro enriquecido de solo lectura a partir de los datos de origen.

## Cuándo usarlo

- **Cuando un campo se mantiene en paralelo con los datos que resume.** Totales, recuentos, indicadores como `isEmpty` o `hasErrors`, valores de «última actualización» que reflejan la entrada más reciente de una lista.
- **Cuando has visto, o puedes imaginar, un bug donde el resumen no coincide con los detalles.** Ese bug va a repetirse con cada mutador nuevo hasta que desaparezca la copia guardada.
- **Cuando varios métodos contienen la misma línea de «y también actualiza X».** Esa duplicación es el coste de conservar un valor derivado, que se paga en cada escritura.
- **Cuando estás reduciendo el alcance del estado mutable** antes de un cambio más grande, como hacer inmutable una clase o moverla a través de una frontera de módulo.
- **Cuando el cálculo es barato en relación con con qué frecuencia se lee.** Sumar unas cuantas docenas de artículos en cada lectura es despreciable en casi cualquier aplicación.

## Cuándo no usarlo

- **Cuando el cálculo de verdad es caro y se lee en un camino crítico,** y un perfilador lo confirma. Sumar un millón de entradas del libro contable en cada vista de página es un coste real. Entonces conserva un valor guardado, pero haz explícita la caché: calcúlala en un solo lugar, invalídala en un solo lugar, y considera la [Memoización](../memoización/) con una fuente inmutable como clave, o un contador de versión que la caché verifique.
- **Cuando los datos de origen son inmutables.** Un valor calculado una vez a partir de datos que no pueden cambiar no puede desviarse. La refactorización no aporta nada.
- **Cuando el valor «derivado» en realidad es un registro de la historia.** El saldo de una cuenta que resulta de aplicar transacciones puede parecer derivado, pero si las transacciones antiguas se archivan, se depuran o se corrigen según una política, el saldo guardado pasa a ser un hecho por derecho propio. No lo reemplaces con una consulta sobre datos que ya no conservas.
- **Cuando la fuente vive en otro proceso o servicio.** Recalcular un recuento de pedidos llamando a una API remota en cada lectura cambia un bug de consistencia por problemas de latencia y disponibilidad. Ahí, una copia en caché o desnormalizada deliberada, con un mecanismo de actualización claro, es el mejor diseño.
- **Cuando la variable se guarda en una base de datos para consultarla.** Una columna desnormalizada que se usa para ordenar o indexar es una decisión de diseño de persistencia, no una variable a nivel de clase. Trátala con herramientas de base de datos como columnas calculadas, triggers o el patrón [Vista materializada](../vista-materializada/), no con esta refactorización.

## Refactorización inversa

Fowler no nombra una inversa. El movimiento contrario, guardar un valor calculado para no recalcularlo, es el uso de una caché. Cuando lo necesites, trátalo como una optimización de rendimiento con una estrategia de invalidación explícita y no como una refactorización, y conserva el cálculo para poder hacer aserciones contra la caché en las pruebas.

## Patrones relacionados

- [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/): la misma idea en el ámbito de una sola función, que convierte una variable local en una llamada.
- [Datos mutables](../datos-mutables/): el olor de código que esta refactorización reduce al quitar asignaciones redundantes.
- [Introducir aserción](../introducir-aserción/): el paso de seguridad que demuestra que el cálculo coincide con el valor guardado antes de borrarlo.
- [Eliminar código muerto](../eliminar-código-muerto/): el paso final, que borra el campo y sus actualizaciones.
- [Encapsular variable](../encapsular-variable/): un paso preparatorio cuando el valor derivado se escribe desde fuera de su clase.
- [Dividir variable](../dividir-variable/): desenreda una variable usada para dos propósitos antes de decidir si alguno es derivado.
- [Combinar funciones en transformación](../combinar-funciones-en-transformación/): un hogar para los valores derivados calculados una vez a partir de datos de solo lectura.
- [Memoización](../memoización/): la alternativa disciplinada cuando el cálculo es demasiado caro para repetirlo.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 9, «Organizing Data», incluye Replace Derived Variable with Query con su mecánica y ejemplos. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Derived Variable with Query», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceDerivedVariableWithQuery.html>
- Martin Fowler, «Changes for the 2nd Edition of Refactoring», martinfowler.com. Lista las refactorizaciones nuevas de la segunda edición. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. El principio de acceso uniforme, que deja que un campo guardado pase a ser una consulta calculada sin cambiar a los llamadores.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Cómo poner una clase bajo prueba antes de cambiar su gestión del estado.
- Wikipedia, «Single source of truth». <https://en.wikipedia.org/wiki/Single_source_of_truth>
- Wikipedia, «Database normalization». El mismo principio de no guardar datos redundantes, aplicado a los esquemas. <https://en.wikipedia.org/wiki/Database_normalization>
