---
title: Mover acumulación a parámetro colector
slug: mover-acumulación-a-parámetro-colector
category: refactorings
kind: refactoring
summary: Cuando un método largo va construyendo un resultado en una variable local, pasa ese acumulador como parámetro a métodos extraídos más pequeños, para que cada uno añada su parte a la misma colección.
aliases:
  - Parámetro colector
  - Move Accumulation to Collecting Parameter
  - Collecting Parameter
tags:
  - refactoring
  - functions
  - decomposition
  - composite
related:
  - extraer-función
  - función-larga
  - compuesto
  - visitante
  - constructor
  - reemplazar-bucle-con-pipeline
  - función-pura
  - dividir-bucle
---
# Mover acumulación a parámetro colector

## Resumen

Mover acumulación a parámetro colector parte un método largo que acumula un resultado (una lista de errores, las líneas de un informe, una cadena de marcado) extrayendo sus piezas a métodos más pequeños y pasándole el acumulador a cada uno como parámetro. Cada método extraído añade su contribución al mismo objeto, llamado el parámetro colector, en lugar de devolver un resultado parcial que el llamador tiene que fusionar. Joshua Kerievsky describió la refactorización en *Refactoring to Patterns* (2004); el patrón subyacente, Collecting Parameter (parámetro colector), viene de *Smalltalk Best Practice Patterns* de Kent Beck (1997).

## Motivación

[Extraer función](../extraer-función/) es la forma habitual de acortar una [Función larga](../función-larga/), y su consejo predeterminado es devolver valores en lugar de mutar argumentos. Ese consejo funciona bien para cálculos que producen un solo valor. Resulta incómodo cuando el trabajo del método original es acumular: empieza con una lista o un búfer vacíos, y docenas de líneas le van metiendo algo, a menudo de forma condicional, a menudo en bucles, a veces en recorridos recursivos sobre un árbol.

Si extraes esas piezas para que devuelvan sus resultados, obtienes una de dos formas:

- **Cada método extraído devuelve su propia colección,** y el llamador las concatena. Eso está bien para tres secciones planas. En un recorrido recursivo sobre un árbol profundo crea y copia un array intermedio en cada nodo, y el código de fusión distrae de la lógica.
- **Cada método devuelve varias cosas** (unas líneas y un recuento, unos errores y un indicador), que es la señal de alerta de la mecánica de Extraer función de que el fragmento está enredado con lo que lo rodea.

Un parámetro colector resuelve las dos. El llamador crea un acumulador y lo pasa hacia abajo. Cada método añade lo que conoce y no devuelve nada (o devuelve el acumulador para encadenar). El método de nivel superior se convierte en una lista corta de pasos con nombre, como en el patrón Composed Method de Beck, y la recursión sobre una estructura [Compuesto](../compuesto/) resulta natural: cada nodo se escribe a sí mismo en el colector y lo pasa a sus hijos.

Los ejemplos originales de Beck reunían objetos en una colección a lo largo de un conjunto de métodos helper. El ejemplo de Kerievsky en *Refactoring to Patterns* construye una cadena XML a partir de un árbol de nodos de etiquetas, acumulando en un `StringBuffer`. La idea también aparece en el patrón [Notification](https://martinfowler.com/eaaDev/Notification.html) de Fowler, donde el código de validación reúne los errores en un objeto notificación en lugar de lanzar una excepción con el primero.

El coste es que los métodos extraídos ahora tienen un [efecto secundario](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) sobre su argumento. Es un coste real: esos métodos son menos reutilizables que una [Función pura](../función-pura/), su orden importa, y quien lee tiene que saber que un parámetro es una salida. Mantén el alcance estrecho, para que la mutación sea local a una operación, y el intercambio normalmente vale la pena.

## Mecánica

1. **Identifica el método de acumulación** y su acumulador: la variable local que empieza vacía y recibe resultados a lo largo del método. Asegúrate de que las pruebas cubran la salida completa.
2. **Elige el tipo del colector.** Un array, un constructor de cadenas o una clase pequeña dedicada. Una clase dedicada (como `ValidationErrors` o `SlipWriter`) vale la pena cuando añadir implica formateo, sangría o recuento, porque le da un solo hogar a esa lógica.
3. **Elige un fragmento que contribuya al acumulador** y extráelo a un método que reciba el acumulador como parámetro y le añada. Devuelve `void`, o devuelve el acumulador si encadenar se lee mejor.
4. **Reemplaza el fragmento con una llamada** que pase el acumulador. Ejecuta las pruebas.
5. **Repite** con cada otro fragmento hasta que el método original sea una secuencia de llamadas sobre el colector.
6. **Para una estructura recursiva,** mueve el método colector al tipo del nodo, para que cada nodo añada su propia contribución y después llame a sus hijos con el mismo colector.
7. **Mantén el colector local a la operación.** Créalo en el método de nivel superior y devuelve su contenido final. No lo guardes en un campo ni lo compartas entre llamadas.

## Ejemplo

Un almacén imprime hojas de embalaje. Los pedidos contienen artículos y paquetes, y los paquetes pueden contener otros artículos y paquetes (una caja de regalo que contiene un juego de tazas). La hoja lista todo con sangría, marca los artículos que están en pedido pendiente y termina con un recuento de piezas físicas que hay que recoger.

```typescript
type SlipEntry =
  | { kind: "item"; sku: string; name: string; quantity: number; backordered: boolean }
  | { kind: "bundle"; name: string; quantity: number; contents: SlipEntry[] };

interface PackingOrder {
  id: string;
  shipTo: string;
  entries: SlipEntry[];
}

export function packingSlip(order: PackingOrder): string {
  let out = `PACKING SLIP ${order.id}\nShip to: ${order.shipTo}\n\n`;
  let pieces = 0;
  let backorders = 0;

  for (const entry of order.entries) {
    if (entry.kind === "item") {
      out += `${entry.quantity} x ${entry.sku} ${entry.name}${entry.backordered ? " [BACKORDER]" : ""}\n`;
      if (entry.backordered) backorders++;
      else pieces += entry.quantity;
    } else {
      out += `${entry.quantity} x ${entry.name} (bundle)\n`;
      for (const child of entry.contents) {
        if (child.kind === "item") {
          const qty = child.quantity * entry.quantity;
          out += `    ${qty} x ${child.sku} ${child.name}${child.backordered ? " [BACKORDER]" : ""}\n`;
          if (child.backordered) backorders++;
          else pieces += qty;
        } else {
          out += `    (nested bundle ${child.name} not expanded)\n`;
        }
      }
    }
  }

  out += `\nPieces to pick: ${pieces}\n`;
  if (backorders > 0) out += `Backordered lines: ${backorders}\n`;
  return out;
}
```

El método acumula tres cosas a la vez (texto, un recuento de piezas, un recuento de pendientes), duplica la lógica de formateo de artículos para los dos niveles que conoce, y se rinde ante un anidamiento más profundo porque escribir a mano un tercer nivel era demasiado. Extraer la lógica de los artículos para que devuelva un valor necesitaría devolver una cadena y dos números. Un parámetro colector encaja.

**Paso 1: crea un colector** que sea dueño de la salida y de los totales acumulados, más la sangría que necesitan los niveles anidados.

```typescript
class SlipWriter {
  private readonly lines: string[] = [];
  private depth = 0;
  pieces = 0;
  backorders = 0;

  line(text: string): void {
    this.lines.push("    ".repeat(this.depth) + text);
  }

  indented(write: () => void): void {
    this.depth++;
    try {
      write();
    } finally {
      this.depth--;
    }
  }

  toString(): string {
    return this.lines.join("\n") + "\n";
  }
}
```

**Paso 2: extrae la lógica por entrada,** pasándole el escritor. Cada función añade su parte y no devuelve nada. La función de paquete vuelve a llamar a la función de entrada, así que la recursión gestiona cualquier profundidad. El multiplicador de cantidad se pasa hacia abajo porque un paquete de dos cajas de regalo significa el doble del contenido.

```typescript
function writeEntry(entry: SlipEntry, slip: SlipWriter, multiplier = 1): void {
  if (entry.kind === "item") writeItem(entry, slip, multiplier);
  else writeBundle(entry, slip, multiplier);
}

function writeItem(
  item: Extract<SlipEntry, { kind: "item" }>,
  slip: SlipWriter,
  multiplier: number,
): void {
  const qty = item.quantity * multiplier;
  slip.line(`${qty} x ${item.sku} ${item.name}${item.backordered ? " [BACKORDER]" : ""}`);
  if (item.backordered) slip.backorders++;
  else slip.pieces += qty;
}

function writeBundle(
  bundle: Extract<SlipEntry, { kind: "bundle" }>,
  slip: SlipWriter,
  multiplier: number,
): void {
  const qty = bundle.quantity * multiplier;
  slip.line(`${qty} x ${bundle.name} (bundle)`);
  slip.indented(() => {
    for (const child of bundle.contents) writeEntry(child, slip, qty);
  });
}
```

**Paso 3: la función de nivel superior se convierte en un método compuesto.** Crea el colector, delega y devuelve el resultado. El colector nunca escapa.

```typescript
export function packingSlip(order: PackingOrder): string {
  const slip = new SlipWriter();
  slip.line(`PACKING SLIP ${order.id}`);
  slip.line(`Ship to: ${order.shipTo}`);
  slip.line("");

  for (const entry of order.entries) writeEntry(entry, slip);

  slip.line("");
  slip.line(`Pieces to pick: ${slip.pieces}`);
  if (slip.backorders > 0) slip.line(`Backordered lines: ${slip.backorders}`);
  return slip.toString();
}
```

Y el uso, con un paquete anidado dentro de otro paquete, que el código antiguo no podía imprimir:

```typescript
console.log(
  packingSlip({
    id: "ORD-5120",
    shipTo: "Sam Okafor, 12 Harbor Rd, Portland, ME",
    entries: [
      { kind: "item", sku: "TEA-07", name: "Loose-leaf tea", quantity: 2, backordered: false },
      {
        kind: "bundle",
        name: "Holiday gift box",
        quantity: 2,
        contents: [
          { kind: "item", sku: "CARD-01", name: "Greeting card", quantity: 1, backordered: false },
          {
            kind: "bundle",
            name: "Mug pair",
            quantity: 1,
            contents: [{ kind: "item", sku: "MUG-01", name: "Ceramic mug", quantity: 2, backordered: true }],
          },
        ],
      },
    ],
  }),
);
// PACKING SLIP ORD-5120
// Ship to: Sam Okafor, 12 Harbor Rd, Portland, ME
//
// 2 x TEA-07 Loose-leaf tea
// 2 x Holiday gift box (bundle)
//     2 x CARD-01 Greeting card
//     2 x Mug pair (bundle)
//         4 x MUG-01 Ceramic mug [BACKORDER]
//
// Pieces to pick: 4
// Backordered lines: 1
```

Compáralo con la alternativa de devolver valores. `writeEntry` devolvería `{ lines: string[]; pieces: number; backorders: number }`, cada paquete fusionaría los resultados de sus hijos y volvería a sangrar sus líneas, y la fusión sería la parte más grande del código. Con el colector, cada función dice solo lo que aporta.

Si los tipos de entrada fueran clases en lugar de una unión discriminada, el paso 2 movería `writeTo(slip)` a cada clase, exactamente como hace Kerievsky con sus nodos de etiquetas. Cada nodo se escribe a sí mismo y delega en sus hijos, que es el patrón [Compuesto](../compuesto/) con un parámetro colector que lo atraviesa. Cuando necesitas varias operaciones no relacionadas sobre el mismo árbol (hojas de embalaje, facturas, totales de peso), un [Visitante](../visitante/) las separa de las clases de los nodos, y el visitante mismo a menudo hace el papel del colector.

## Cuándo usarlo

- **Cuando un método largo acumula resultados y quieres partirlo** en pasos con nombre sin hacer que cada paso devuelva resultados parciales que el llamador tenga que fusionar.
- **Cuando la acumulación atraviesa una estructura recursiva,** como un árbol de paquetes, el esquema de un documento o una jerarquía de menús, y cada nodo debería aportar su parte.
- **Cuando quieres todos los errores, no solo el primero.** Una validación que reúne cada problema en un objeto notificación les da a las personas usuarias una lista completa en lugar de corregir un campo a la vez.
- **Cuando añadir implica estado compartido,** como sangría, separadores, numeración o totales acumulados de los que una clase colectora dedicada puede ser dueña.
- **Cuando las colecciones intermedias serían un desperdicio,** por ejemplo al generar un informe o un documento grande donde concatenar arrays en cada nivel se acumula.

## Cuándo no usarlo

- **Cuando cada pieza devuelve un valor de forma natural.** Si las funciones extraídas pueden devolver un número o un array corto y el llamador los combina en una línea, devolver valores es más simple y mantiene puras las funciones. Prefiere [Extraer función](../extraer-función/) en su forma habitual.
- **Cuando la acumulación es una transformación simple de una colección.** `items.filter(…).map(…)` o un `reduce` (un [fold](https://en.wikipedia.org/wiki/Fold_(higher-order_function))) lo dicen mejor. Ver [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/).
- **Cuando el colector sobreviviría a la operación.** Un parámetro colector guardado en un campo, o compartido entre solicitudes, se convierte en estado mutable escondido con bugs de orden y riesgos de concurrencia.
- **Cuando la mutación sorprendería a los llamadores.** Las APIs públicas que mutan un argumento son fáciles de usar mal. Mantén los parámetros colectores dentro de un módulo, detrás de una función que crea el colector y devuelve el resultado terminado.
- **Cuando el resultado necesita una construcción compleja y validada.** Si el producto final es un objeto con reglas sobre qué partes son obligatorias y en qué orden, el patrón [Constructor](../constructor/) expresa esas reglas mejor que un colector abierto.

## Refactorización inversa

No hay una inversa con nombre. Para revertirla, cambia cada método colector para que devuelva su contribución, y después haz que los llamadores combinen los resultados, típicamente con la sintaxis de spread, `flatMap` o un fold. Vale la pena hacerlo cuando las piezas resultan ser independientes y reutilizables, o cuando quieres probar cada una como función pura sin preparar un colector.

## Patrones relacionados

- [Extraer función](../extraer-función/): el movimiento básico; esta refactorización es Extraer función con un acumulador que se pasa en lugar de un valor que se devuelve.
- [Función larga](../función-larga/): el olor que normalmente la provoca.
- [Compuesto](../compuesto/): la estructura de árbol que los parámetros colectores recorren de forma más natural.
- [Visitante](../visitante/): separa las operaciones de una jerarquía de nodos; un visitante a menudo es el colector.
- [Constructor](../constructor/): un colector con reglas sobre lo que es obligatorio, para construir objetos complejos paso a paso.
- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): la mejor opción cuando la acumulación es un filter, map o reduce simple.
- [Función pura](../función-pura/): lo que cedes en los métodos extraídos, y por qué el colector debería quedarse local.
- [Dividir bucle](../dividir-bucle/): desenreda un bucle que acumula varias cosas no relacionadas antes de que decidas cuáles necesitan un colector.

## Referencias y lecturas adicionales

- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. La fuente de Move Accumulation to Collecting Parameter, con un ejemplo que construye XML a partir de un árbol de nodos de etiquetas. <https://martinfowler.com/books/r2p.html>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. Define los patrones Collecting Parameter y Composed Method.
- Martin Fowler, «Notification», martinfowler.com, 2004. Un parámetro colector para los errores de validación. <https://martinfowler.com/eaaDev/Notification.html>
- Martin Fowler, «Replacing Throwing Exceptions with Notification in Validations», martinfowler.com, 2014. <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Extract Function y Replace Loop with Pipeline, las alternativas entre las que se ubica esta refactorización. <https://martinfowler.com/books/refactoring.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Los patrones Composite y Visitor.
- Wiki de Ward Cunningham, «Collecting Parameter». <https://wiki.c2.com/?CollectingParameter>
- Wikipedia, «Composite pattern». <https://en.wikipedia.org/wiki/Composite_pattern>
