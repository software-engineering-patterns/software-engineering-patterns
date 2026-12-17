---
title: Introducir aserción
slug: introducir-aserción
category: refactorings
kind: refactoring
summary: Cuando el código solo funciona si alguna condición es verdadera, enuncia esa condición en una aserción para que quienes leen vean la suposición y las violaciones fallen de inmediato.
aliases:
  - Introduce Assertion
tags:
  - refactoring
  - assertions
  - correctness
  - debugging
related:
  - diseño-por-contrato
  - falla-rápido
  - reemplazar-condicional-anidado-con-cláusulas-de-guarda
  - introducir-caso-especial
  - reemplazar-código-de-error-con-excepción
  - comentarios
---
# Introducir aserción

## Resumen

Introducir aserción toma una suposición en la que un fragmento de código se apoya en silencio, como «esta lista nunca está vacía aquí» o «la tasa de descuento está entre 0 y 1», y la escribe como una [aserción](https://en.wikipedia.org/wiki/Assertion_(software_development)): una sentencia que lanza una excepción si la condición alguna vez es falsa. La aserción no cambia nada cuando el programa es correcto. Su valor está en lo que le dice a quien lee y en lo rápido que detiene un programa que salió mal. Aparece en el capítulo «Simplifying Conditional Logic» de *Refactoring* de Martin Fowler y en la primera edición con el mismo nombre.

## Motivación

Toda función no trivial tiene suposiciones que son verdaderas solo por algo que pasó en otro sitio. La función de asignación supone que su llamador ya verificó el inventario total. La función de precios supone que la tasa se validó cuando se creó la promoción. El planificador supone que los espacios están ordenados por hora de inicio. Estos hechos normalmente son invisibles: viven en la cabeza de quien escribió el código, en un comentario o en ninguna parte. La siguiente persona que edita el llamador rompe la suposición sin saber que existía, y el fallo aparece tres módulos más allá como un recuento de inventario negativo o una factura por menos cuatro dólares.

Una aserción hace dos trabajos.

- **Documenta.** Una línea que dice `assert(slots are sorted)` es un comentario que el compilador y el runtime hacen cumplir. A diferencia de un comentario, no puede desactualizarse en silencio, porque en el momento en que deja de ser verdadera, falla. Ver [Comentarios](../comentarios/) para saber por qué las sentencias ejecutables le ganan a la prosa.
- **Falla rápido.** Cuando se viola una suposición, el programa se detiene en el punto donde el estado malo se hace visible por primera vez, con un mensaje que nombra la suposición rota. Ese es el principio [Falla rápido](../falla-rápido/) aplicado a una sola línea, y convierte una larga sesión de depuración en una traza de la pila.

Fowler es claro sobre el límite. Una aserción enuncia algo que *siempre* debería ser verdadero si el código es correcto. Si puede ser falso por una entrada de la persona usuaria, datos de la red o un archivo de configuración, no es una aserción; es validación, y necesita gestión de errores real. La prueba: si borraras cada aserción del programa, un programa correcto se comportaría exactamente igual. Las aserciones detectan errores de programación, no errores de las personas usuarias.

Esta también es la forma cotidiana y ligera del [Diseño por contrato](../diseño-por-contrato/). El lenguaje Eiffel de Bertrand Meyer integra en el lenguaje las [precondiciones](https://en.wikipedia.org/wiki/Precondition), las poscondiciones y los invariantes de clase. En TypeScript obtienes el mismo beneficio, una suposición a la vez, con una función que lanza una excepción.

## Mecánica

1. **Encuentra una suposición.** Busca comentarios que digan «nunca debería pasar», «siempre», «en este punto X está definido» o «el llamador garantiza». Busca aserciones de no nulo (`!`), conversiones de tipo (`as`) y ramas `default:` que devuelven tonterías. Cada una esconde una suposición.
2. **Confirma que de verdad siempre es verdadera.** Rastrea a los llamadores. Si algún camino de entrada puede hacer falsa la condición, detente: necesitas validación y gestión de errores, no una aserción.
3. **Escribe la aserción** en el punto donde el código empieza a depender de la condición. Dale un mensaje que diga lo que se esperaba, en términos del dominio.
4. **Quita lo que la aserción reemplaza.** Borra el comentario que describía la suposición y, si la aserción acota un tipo, la conversión o el `!` que hace innecesario.
5. **Ejecuta las pruebas.** El comportamiento no debe cambiar. Si ahora una prueba falla en la aserción, encontraste un bug, lo que es un buen resultado, pero corrígelo como un cambio aparte.

## Ejemplo

**Antes.** Un servicio de inventario asigna las líneas de los pedidos entre almacenes. Supone tres cosas: que el llamador ya verificó que el inventario total es suficiente, que la lista de almacenes está ordenada por prioridad de envío, y que las cantidades son enteros positivos. Nada de eso está escrito, excepto un comentario.

```typescript
interface WarehouseStock {
  warehouseId: string;
  priority: number; // lower ships first
  available: number;
}

interface Allocation {
  warehouseId: string;
  quantity: number;
}

// Caller has already confirmed enough total stock.
export function allocate(sku: string, quantity: number, stock: WarehouseStock[]): Allocation[] {
  const allocations: Allocation[] = [];
  let remaining = quantity;
  for (const w of stock) {
    if (remaining === 0) break;
    const take = Math.min(w.available, remaining);
    if (take > 0) {
      allocations.push({ warehouseId: w.warehouseId, quantity: take });
      remaining -= take;
    }
  }
  return allocations;
}
```

Cuando más adelante alguien añade un camino rápido que se salta la verificación de inventario, `allocate` devuelve una asignación parcial sin quejarse. El pedido se confirma, al cliente se le cobra, y el faltante se descubre días después en el almacén.

**Después.** Primero, una pequeña función de aserción. El tipo de retorno `asserts condition` de TypeScript, disponible desde TypeScript 3.7, le dice al compilador que la condición se cumple después de la llamada, así que las aserciones también acotan tipos.

```typescript
export class AssertionError extends Error {
  override name = "AssertionError";
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new AssertionError(message);
}
```

Ahora las suposiciones se convierten en código:

```typescript
export function allocate(sku: string, quantity: number, stock: readonly WarehouseStock[]): Allocation[] {
  assert(Number.isInteger(quantity) && quantity > 0, `allocate(${sku}): quantity must be a positive integer, got ${quantity}`);
  assert(
    stock.every((w, i) => i === 0 || stock[i - 1]!.priority <= w.priority),
    `allocate(${sku}): warehouses must be sorted by priority`,
  );

  const allocations: Allocation[] = [];
  let remaining = quantity;
  for (const w of stock) {
    if (remaining === 0) break;
    const take = Math.min(w.available, remaining);
    if (take > 0) {
      allocations.push({ warehouseId: w.warehouseId, quantity: take });
      remaining -= take;
    }
  }

  assert(remaining === 0, `allocate(${sku}): ${remaining} units unallocated; caller must check total stock first`);
  return allocations;
}
```

El comentario desapareció porque la última aserción dice lo mismo, con dientes. La función ahora tiene una precondición y una poscondición visibles.

Este es el beneficio del acotamiento en un segundo caso, más pequeño. Una búsqueda que «no puede» fallar antes necesitaba una aserción de no nulo:

```typescript
const priceBySku = new Map<string, number>([["MUG-01", 1_250], ["TEA-07", 1_899]]);

function unitPriceCents(sku: string): number {
  const price = priceBySku.get(sku);
  assert(price !== undefined, `no price for ${sku}; catalog and cart are out of sync`);
  return price; // narrowed to number, no "!" needed
}

console.log(allocate("MUG-01", 5, [
  { warehouseId: "east", priority: 1, available: 3 },
  { warehouseId: "west", priority: 2, available: 10 },
])); // [{ warehouseId: "east", quantity: 3 }, { warehouseId: "west", quantity: 2 }]
console.log(unitPriceCents("TEA-07")); // 1899
```

El operador `!` le dice «confía en mí» al compilador y nada en tiempo de ejecución. La aserción le dice lo mismo al compilador y lo verifica en tiempo de ejecución.

### ¿Aserciones o validación?

Compara esto con un endpoint de pago que recibe una cantidad de un formulario web. La cantidad puede ser cero, negativa o `"abc"` porque la gente teclea cosas. Verificarla es validación: devuelve una respuesta 400 con un mensaje útil. No llames a `assert` ahí. Si ves que una aserción se dispara en los logs de producción por una entrada de la persona usuaria, es señal de que a la frontera le falta su validación, y de que se está usando una aserción para un trabajo para el que no fue pensada.

## Cuándo usarlo

- **Cuando un comentario enuncia una suposición.** «Nunca es null aquí», «ya está ordenado», «el llamador lo verificó»: cada una es una aserción esperando a escribirse.
- **Cuando estás a punto de usar `!` o `as` para callar al verificador de tipos.** Una aserción te da el mismo acotamiento con una verificación en tiempo de ejecución y un mensaje útil.
- **Cuando la depuración sigue aterrizando lejos de la causa.** Las aserciones en las fronteras de los módulos y después de cálculos complejos detectan el estado corrupto donde empieza.
- **Cuando un algoritmo tiene un invariante.** Sumas que tienen que cuadrar, contadores que tienen que seguir siendo no negativos, colecciones que tienen que seguir ordenadas. Hacer una aserción del [invariante](https://en.wikipedia.org/wiki/Invariant_(mathematics)#Invariants_in_computer_science) después de cada mutación atrapa bugs durante el desarrollo y las pruebas.
- **Cuando estás refactorizando código arriesgado.** Las aserciones temporales sobre el estado intermedio te dan una red de seguridad extra mientras reestructuras; conserva las que resulten documentar algo real.

## Cuándo no usarlo

- **Para cualquier cosa que pueda ser falsa de forma legítima.** La entrada de las personas usuarias, los datos de otros servicios, el contenido de archivos y las variables de entorno necesitan validación con errores apropiados, no aserciones.
- **Para condiciones que el sistema de tipos ya garantiza.** Hacer una aserción de `typeof quantity === "number"` sobre un parámetro tipado como `number` en TypeScript estricto es ruido, a menos que el valor cruce una frontera sin tipos.
- **Cuando la verificación es cara en un camino crítico.** Hacer una aserción de que un array de 100 000 elementos está ordenado en cada llamada cuesta tiempo lineal. O verifica de forma barata (el primer y el último elemento), o verifica solo en los builds de desarrollo, o mueve la garantía a un tipo como una clase `SortedSlots` cuyo constructor verifique una vez.
- **Cuando te tienta hacer aserciones de todo.** Fowler advierte contra esto. Haz aserciones de lo que el código de verdad necesita y de lo que quien lee querría saber. Una función con más aserciones que lógica esconde su propósito.
- **Cuando la aserción tiene efectos secundarios.** `assert(queue.shift() !== undefined, ...)` cambia el estado. Si alguien después quita o desactiva las aserciones, el comportamiento cambia. Mantén puras las condiciones de las aserciones.
- **Cuando capturarías el error de la aserción para dirigir el flujo de control.** Si el código captura `AssertionError` y continúa, la condición no era una suposición. Usa una condicional normal o una cláusula de guarda (ver [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/)).

## Notas de implementación

A diferencia de Java (`-ea`), C (`NDEBUG`) o Python (`-O`), JavaScript no tiene un interruptor integrado que quite las aserciones en producción, así que tus aserciones se ejecutan en todas partes. Eso normalmente es lo que quieres para las verificaciones baratas: un fallo en producción con un mensaje preciso le gana a la corrupción silenciosa. Node.js incluye un módulo `assert` (`node:assert`) con firmas tipadas, y existen bibliotecas pequeñas como tiny-invariant para los bundles del navegador. Uses lo que uses, asegúrate de que el tipo de error sea distinto, para que la monitorización pueda distinguir «el programa tiene un bug» de «la persona usuaria cometió un error».

## Patrones relacionados

- [Diseño por contrato](../diseño-por-contrato/): la disciplina completa de precondiciones, poscondiciones e invariantes; Introducir aserción es su forma incremental de una línea.
- [Falla rápido](../falla-rápido/): el principio detrás; detente ante la primera señal de un estado imposible.
- [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/): las cláusulas de guarda gestionan casos inusuales pero legítimos y continúan o devuelven; las aserciones gestionan casos imposibles y lanzan una excepción.
- [Reemplazar código de error con excepción](../reemplazar-código-de-error-con-excepción/): para fallos esperados que los llamadores deberían gestionar, en lugar de errores de programación.
- [Introducir caso especial](../introducir-caso-especial/): una alternativa cuando el valor «imposible» resulta ser un caso legítimo con un valor predeterminado razonable.
- [Comentarios](../comentarios/): una suposición escrita como comentario normalmente queda mejor escrita como aserción.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 10, «Simplifying Conditional Logic», cubre Introduce Assertion y la regla de que las aserciones nunca deben ser necesarias para el comportamiento correcto. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Introduce Assertion», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/introduceAssertion.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. El tratamiento definitivo del diseño por contrato, las aserciones y los invariantes de clase.
- C. A. R. Hoare, «An Axiomatic Basis for Computer Programming», *Communications of the ACM* 12(10), 1969. El fundamento lógico de las precondiciones y las poscondiciones. <https://doi.org/10.1145/363235.363259>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. Incluye los consejos «Use Assertions to Prevent the Impossible» y «Crash Early».
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 8, «Defensive Programming», habla de cuándo usar aserciones y cuándo gestión de errores.
- Notas de la versión de TypeScript 3.7, «Assertion Functions». <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html>
- Documentación de Node.js, «Assert». <https://nodejs.org/api/assert.html>
- Wikipedia, «Assertion (software development)». <https://en.wikipedia.org/wiki/Assertion_(software_development)>
