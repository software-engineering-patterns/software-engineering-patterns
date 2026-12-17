---
title: Compuesto
slug: compuesto
category: object-oriented-design
kind: pattern
summary: Compone objetos en estructuras de árbol y permite que los clientes traten un solo objeto y un grupo de objetos a través de la misma interfaz.
aliases:
  - Árbol de objetos
  - Composite
  - Object Tree
tags:
  - gof
  - structural
  - recursion
  - trees
related:
  - decorador
  - iterador
  - visitante
  - intérprete
  - cadena-de-responsabilidad
  - peso-ligero
  - constructor
  - comando
---
# Compuesto

## Resumen

El Compuesto da a los objetos individuales (hojas) y a los contenedores de objetos (compuestos) una interfaz compartida, y permite que los contenedores tengan cualquiera de los dos tipos. Los clientes llaman a una operación en la raíz de un [árbol](https://en.wikipedia.org/wiki/Tree_(data_structure)) y la operación se propaga recursivamente por él, así que el cliente nunca tiene que preguntar «¿esto es una cosa o muchas?». Es la forma estándar de modelar jerarquías de parte y todo como documentos, menús, sistemas de archivos, paquetes de productos y organigramas.

## También conocido como

Árbol de objetos es un nombre informal. El patrón a veces se describe como «jerarquía parte-todo», que es la frase que usa el libro Design Patterns en su intención.

## Intención

Componer objetos en estructuras de árbol para representar jerarquías de parte y todo, y permitir que los clientes traten de manera uniforme los objetos individuales y las composiciones de objetos. La segunda mitad es lo importante. Los árboles son fáciles de construir; el patrón trata de que a los clientes no les importe la diferencia entre un nodo y un subárbol.

## Problema

Una tienda en línea de equipo para café vende productos individuales (un molinillo, una tetera, una bolsa de café en grano) y kits. Un kit «Básicos para goteo» contiene una tetera, un gotero y dos paquetes de filtros. Luego marketing crea un kit «Barista en casa para principiantes» que contiene un molinillo, dos bolsas de café en grano y todo el kit Básicos para goteo, con un 10 % adicional de descuento.

La primera implementación guardaba los kits como una lista de SKU (unidades de mantenimiento de inventario) y calculaba el precio de un kit en el servicio del carrito con un bucle. Cuando los kits empezaron a contener kits, alguien agregó un segundo bucle para un nivel de anidamiento. Ahora la misma lógica de «si es un kit, recorre sus partes» aparece en el cálculo de precios, en el peso de envío, en la verificación de disponibilidad de inventario, en la lista de embalaje y en el flujo de devoluciones. Cada copia gestiona el anidamiento de forma ligeramente distinta. La verificación de disponibilidad solo baja un nivel, así que el sitio vende alegremente kits para principiantes cuando el almacén se quedó sin filtros. Cada funcionalidad nueva que toca artículos del catálogo tiene que saber de kits, y cada funcionalidad escrita por alguien que lo olvidó tiene un error.

La verificación repetida de tipo «uno o grupo» es el olor. Quieres que un kit responda «¿cuánto cuestas?» y «¿cuántos puedo vender?» de la misma forma que un producto individual.

## Contexto y fuerzas

- **La estructura es recursiva.** Los grupos contienen artículos y otros grupos, a cualquier profundidad.
- **Los clientes quieren un solo vocabulario.** El carrito, la calculadora de envío y la lista de embalaje no deberían ramificarse según el tipo de artículo.
- **El comportamiento de un grupo suele ser una agregación del comportamiento de sus hijos.** El precio es una suma con descuento, el peso es una suma, la disponibilidad es un mínimo sobre las partes.
- **Aparecen nuevos tipos de hoja.** Las tarjetas de regalo, las descargas digitales y los servicios deberían caber en los kits sin tocar el código de los kits.
- **Algunas operaciones solo tienen sentido para los grupos.** Agregar un hijo a un producto individual no significa nada, lo que va en contra de tener una sola interfaz uniforme.
- **Las invariantes abarcan el árbol.** Un kit no debe contenerse a sí mismo, ni directa ni indirectamente, y una parte compartida debe contarse correctamente.

## Solución

Define una interfaz de componente que declare las operaciones que necesitan los clientes. Impleméntala en clases hoja, que hacen el trabajo por sí mismas, y en una clase compuesta, que guarda una lista de componentes hijos e implementa cada operación delegando en sus hijos y combinando los resultados. Como un compuesto es en sí mismo un componente, los compuestos pueden contener compuestos, y la recursión surge de forma natural.

Los participantes son:

- **Componente**: la interfaz compartida, por ejemplo `CatalogItem` con `priceCents()`, `weightGrams()` y `requirements()`.
- **Hoja**: un objeto sin hijos que implementa las operaciones directamente, como `Product`.
- **Compuesto**: un objeto que guarda hijos e implementa las operaciones recorriéndolos, como `Bundle`. También ofrece la gestión de hijos (`add`, y a menudo `remove`).
- **Cliente**: trabaja con cualquier `CatalogItem` a través de la interfaz del componente.

En medio del patrón hay una decisión de diseño: dónde declarar la gestión de hijos. El libro Design Patterns discute la *transparencia* (declarar `add` y `remove` en el componente, para que los clientes nunca necesiten conocer el tipo concreto, a costa de hojas que deben rechazarlos) frente a la *seguridad* (declararlos solo en el compuesto, para que el sistema de tipos impida agregar hijos a una hoja, a costa de una verificación de tipo al construir árboles). En TypeScript, la seguridad suele ser la mejor opción predeterminada: los árboles se construyen en pocos lugares y se usan en muchos.

## Estructura

```mermaid
classDiagram
    class CatalogItem {
        <<interface>>
        +sku: string
        +name: string
        +priceCents() number
        +weightGrams() number
        +requirements(multiplier, into) Map
        +outline(depth) string[]
    }
    class Product {
        +priceCents() number
        +weightGrams() number
    }
    class Bundle {
        -entries: BundleEntry[]
        +add(item, quantity) Bundle
        +priceCents() number
        +weightGrams() number
    }
    CatalogItem <|.. Product
    CatalogItem <|.. Bundle
    Bundle o--> "0..*" CatalogItem : children
```

`Product` y `Bundle` implementan ambos `CatalogItem`. La agregación de `Bundle` de vuelta hacia `CatalogItem` (no hacia `Product`) es lo que hace recursiva la estructura: los hijos de un paquete pueden ser productos u otros paquetes. Un cliente que tiene un `CatalogItem` llama a `priceCents()`; un producto devuelve su precio, y un paquete le pregunta a cada hijo y aplica su descuento.

## Ejemplo

La interfaz del componente cubre lo que la tienda necesita de cualquier artículo vendible. `requirements` aplana un artículo en los SKU hoja que consume, que es la forma correcta de verificar el inventario cuando la misma parte aparece en varias ramas.

```typescript
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

interface CatalogItem {
  readonly sku: string;
  readonly name: string;
  priceCents(): number;
  weightGrams(): number;
  /** Adds the leaf SKUs this item consumes, times multiplier, to the map. */
  requirements(multiplier: number, into: Map<string, number>): Map<string, number>;
  outline(depth?: number): string[];
}

class Product implements CatalogItem {
  constructor(
    readonly sku: string,
    readonly name: string,
    private readonly unitPriceCents: number,
    private readonly unitWeightGrams: number,
  ) {}

  priceCents() { return this.unitPriceCents; }
  weightGrams() { return this.unitWeightGrams; }

  requirements(multiplier: number, into: Map<string, number>) {
    return into.set(this.sku, (into.get(this.sku) ?? 0) + multiplier);
  }

  outline(depth = 0) {
    return [`${"  ".repeat(depth)}${this.name} (${this.sku}) ${money(this.unitPriceCents)}`];
  }
}

interface BundleEntry { item: CatalogItem; quantity: number }

class Bundle implements CatalogItem {
  private readonly entries: BundleEntry[] = [];

  constructor(readonly sku: string, readonly name: string, private readonly discountPercent = 0) {}

  add(item: CatalogItem, quantity = 1): this {
    if (!Number.isInteger(quantity) || quantity < 1) throw new RangeError(`Invalid quantity ${quantity}`);
    if (item === this || (item instanceof Bundle && item.contains(this))) {
      throw new Error(`Adding ${item.sku} to ${this.sku} would create a cycle`);
    }
    this.entries.push({ item, quantity });
    return this;
  }

  contains(target: CatalogItem): boolean {
    return this.entries.some(({ item }) => item === target || (item instanceof Bundle && item.contains(target)));
  }

  priceCents() {
    const gross = this.entries.reduce((sum, e) => sum + e.item.priceCents() * e.quantity, 0);
    return Math.round((gross * (100 - this.discountPercent)) / 100);
  }

  weightGrams() {
    return this.entries.reduce((sum, e) => sum + e.item.weightGrams() * e.quantity, 0);
  }

  requirements(multiplier: number, into: Map<string, number>) {
    for (const e of this.entries) e.item.requirements(multiplier * e.quantity, into);
    return into;
  }

  outline(depth = 0) {
    const pad = "  ".repeat(depth);
    const off = this.discountPercent ? `, ${this.discountPercent}% off` : "";
    return [
      `${pad}${this.name} (${this.sku}) ${money(this.priceCents())}${off}`,
      ...this.entries.flatMap((e) =>
        e.item.outline(depth + 1).map((line, i) => (i === 0 && e.quantity > 1 ? `${line} x${e.quantity}` : line)),
      ),
    ];
  }
}
```

La construcción del árbol ocurre en un solo lugar, normalmente a partir de los datos del catálogo:

```typescript
const grinder = new Product("GRND-200", "Burr grinder", 12_900, 2_300);
const kettle = new Product("KTL-GOOSE", "Gooseneck kettle", 5_900, 1_100);
const dripper = new Product("DRP-02", "Ceramic dripper", 2_400, 450);
const filters = new Product("FLT-100", "Paper filters, 100 pack", 650, 180);
const beans = new Product("BEAN-1KG", "Espresso beans, 1 kg", 2_400, 1_000);

const pourOver = new Bundle("KIT-POUR", "Pour-Over Essentials", 5)
  .add(kettle)
  .add(dripper)
  .add(filters, 2);

const starter = new Bundle("KIT-START", "Home Barista Starter", 10)
  .add(grinder)
  .add(beans, 2)
  .add(pourOver)
  .add(filters); // the same leaf can appear in several branches
```

Ahora cada cliente trata un kit exactamente igual que un producto. El carrito no sabe cuál es cuál, y la verificación de inventario agrega la demanda a lo largo de todo el árbol antes de compararla con lo que hay disponible:

```typescript
interface CartLine { item: CatalogItem; quantity: number }

function cartTotals(lines: readonly CartLine[]) {
  return {
    subtotalCents: lines.reduce((s, l) => s + l.item.priceCents() * l.quantity, 0),
    shippingGrams: lines.reduce((s, l) => s + l.item.weightGrams() * l.quantity, 0),
  };
}

function sellable(item: CatalogItem, onHand: ReadonlyMap<string, number>): number {
  const needed = item.requirements(1, new Map());
  let max = Number.POSITIVE_INFINITY;
  for (const [sku, perUnit] of needed) max = Math.min(max, Math.floor((onHand.get(sku) ?? 0) / perUnit));
  return Number.isFinite(max) ? max : 0;
}

const cart: CartLine[] = [
  { item: starter, quantity: 1 },
  { item: beans, quantity: 3 },
];

const stock = new Map([["GRND-200", 14], ["KTL-GOOSE", 9], ["DRP-02", 30], ["FLT-100", 20], ["BEAN-1KG", 50]]);

console.log(cartTotals(cart));
console.log(sellable(starter, stock)); // 6: filters run out first (3 per kit, 20 on hand)
console.log(starter.outline().join("\n"));
// Home Barista Starter (KIT-START) ... , 10% off
//   Burr grinder (GRND-200) $129.00
//   Espresso beans, 1 kg (BEAN-1KG) $24.00 x2
//   Pour-Over Essentials (KIT-POUR) ... , 5% off
//     Gooseneck kettle (KTL-GOOSE) $59.00
//     ...
```

Una tarjeta de regalo, una suscripción o una descarga digital se vuelve otra clase que implementa `CatalogItem`, y se puede colocar en cualquier paquete sin editar `Bundle`, el carrito ni la verificación de inventario.

## Cuándo usarlo

- Tu dominio tiene una jerarquía genuina de parte y todo de profundidad arbitraria: kits de kits, carpetas de carpetas, secciones de secciones, equipos de equipos.
- Los clientes deberían tratar igual un artículo individual y un grupo de artículos, y encuentras repetida en varias funcionalidades la lógica de «si es un grupo, recórrelo».
- El comportamiento del grupo es una agregación natural del comportamiento de los hijos (suma, mínimo, todos, alguno, concatenación).
- Necesitas construir estructuras en tiempo de ejecución a partir de datos, como un menú desde la configuración o un árbol de reglas desde un archivo de políticas.
- Quieres que los tipos de hoja nuevos encajen en los grupos existentes sin cambiar el código de los grupos.

## Cuándo no usarlo

- La jerarquía tiene una forma fija y poco profunda (un pedido siempre tiene líneas, y las líneas nunca contienen pedidos). Los tipos simples con campos explícitos son más claros.
- Las hojas y los grupos necesitan operaciones muy distintas. Forzarlos detrás de una sola interfaz produce métodos que lanzan «no soportado» en la mitad de las clases.
- La estructura es un grafo con nodos compartidos y ciclos en lugar de un árbol. Las operaciones recursivas del Compuesto suponen un árbol; en un grafo cuentan doble o nunca terminan.
- Las operaciones cambian mucho más a menudo que los tipos de nodo. Si sigues agregando operaciones nuevas (exportación, auditoría, impuestos), considera un [Visitante](../visitante/) o funciones simples sobre una unión discriminada.
- Necesitas reglas fuertes por tipo sobre lo que un grupo puede contener («un palé puede contener cajas pero no otros palés»). Una interfaz de componente uniforme hace incómodo expresar esas restricciones en los tipos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes usan una sola interfaz para un artículo o para todo un árbol | La interfaz del componente puede volverse tan general que no diga nada específico |
| La recursión vive en una clase en lugar de en cada llamador | Restringir qué hijos acepta un compuesto requiere verificaciones en tiempo de ejecución |
| Los tipos nuevos de hoja y de compuesto se conectan sin cambios en los clientes | Los árboles profundos pueden volver costosas y difíciles de perfilar las llamadas simples |
| Encaja de forma natural con estructuras guiadas por datos construidas en tiempo de ejecución | No se pueden tener a la vez la transparencia (métodos de hijos en las hojas) y la seguridad (métodos de hijos solo en los compuestos) |
| Las operaciones se componen bien: suma, mínimo y esquema siguen la misma forma | Los hijos compartidos y los ciclos necesitan un tratamiento explícito |

La tensión central está entre la uniformidad y la especificidad. Cuanto más oculta la interfaz del componente la diferencia entre hojas y compuestos, más simples se vuelven los clientes, pero menos puede decir el sistema de tipos sobre qué se permite dónde. Limita la interfaz del componente a operaciones que tengan sentido para cada nodo, deja la gestión de hijos en el compuesto y valida las reglas estructurales (sin ciclos, tipos de hijo permitidos) al construir, para que el resto del código pueda confiar en el árbol.

## Notas de implementación

- **Protégete contra los ciclos al insertar.** Un paquete que se contiene a sí mismo a través de un hijo anidado convierte cada llamada recursiva en un desbordamiento de pila. Verifícalo en `add`, como hace el ejemplo, o valida al cargar desde los datos.
- **Ten cuidado con los hijos compartidos.** Si la misma hoja aparece en dos ramas, agrega antes de comparar. El ingenuo «mínimo sobre los hijos de la disponibilidad de cada hijo» sobrestima el inventario cuando las partes se comparten, y por eso el ejemplo aplana primero los requisitos.
- **Decide si los hijos conocen a su padre.** Una referencia al padre facilita la navegación hacia arriba (migas de pan, estilos en cascada), pero debe mantenerse consistente cuando los nodos se mueven. Muchos árboles, incluido el DOM, la mantienen.
- **Usa la caché con cuidado.** Los compuestos pueden guardar en caché agregados costosos como el precio, pero cada cambio debajo de ellos debe invalidar la caché hacia arriba en la cadena. Los árboles inmutables evitan el problema: reconstruye en lugar de mutar.
- **Considera una unión discriminada en TypeScript.** Para árboles con muchos datos, `type Item = { kind: "product"; ... } | { kind: "bundle"; children: Item[] }` más funciones recursivas es una versión funcional de la misma idea. El compilador impone el tratamiento exhaustivo, y agregar una operación no toca los tipos de nodo.
- **Recorre con un iterador.** Expón un generador (`*walk()`) cuando los clientes necesiten visitar cada nodo; eso es un [Iterador](../iterador/) sobre un compuesto, y mantiene el orden de recorrido en un solo lugar.
- **Prueba con árboles pequeños.** Una hoja, un compuesto vacío, un compuesto de un nivel, un compuesto anidado y un hijo compartido cubren la mayoría de los errores.

## Usos conocidos

- El DOM (Document Object Model) del navegador: cada `Node` puede tener nodos hijos, y operaciones como `textContent` funcionan sobre un solo nodo de texto o sobre todo un subárbol.
- Java AWT y Swing: `Container` extiende `Component` y contiene componentes hijos, así que un panel se distribuye y se pinta como cualquier widget.
- JUnit 3: `TestSuite` implementa `Test` y contiene pruebas u otras suites, así que ejecutar una prueba o todo el proyecto usa la misma llamada.
- React y otros frameworks de componentes renderizan un árbol donde un componente puede devolver elementos primitivos u otros componentes.
- Los grafos de escena de los motores 3D, por ejemplo `Object3D` en three.js, donde las transformaciones se aplican a un nodo y a todos sus hijos.
- El ejemplo que motiva el patrón en el libro Design Patterns: `Graphic`, con `Line` y `Text` como hojas y `Picture` como el compuesto.

## Patrones relacionados

- [Decorador](../decorador/): también es un envoltorio recursivo con la misma interfaz, pero un decorador tiene exactamente un hijo y agrega comportamiento; un compuesto tiene muchos hijos y los agrega.
- [Iterador](../iterador/): recorre un compuesto sin exponer su estructura.
- [Visitante](../visitante/): agrega operaciones nuevas sobre una estructura compuesta sin cambiar las clases de los nodos.
- [Intérprete](../intérprete/): representa el árbol sintáctico abstracto de una gramática como un compuesto y lo evalúa recursivamente.
- [Cadena de responsabilidad](../cadena-de-responsabilidad/): a menudo usa los enlaces de hijo a padre de un compuesto para pasar una solicitud hacia arriba, como en la propagación de eventos de interfaz.
- [Peso ligero](../peso-ligero/): comparte objetos hoja en compuestos grandes, como los caracteres de un documento.
- [Constructor](../constructor/): ensambla árboles compuestos complejos paso a paso.
- [Comando](../comando/): un macrocomando es un compuesto de comandos.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Composite, incluida la discusión sobre transparencia y seguridad.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Trata juntos Iterator y Composite usando menús anidados.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver «Replace Implicit Tree with Composite» y «Replace One/Many Distinctions with Composite».
- MDN Web Docs, «Node». <https://developer.mozilla.org/en-US/docs/Web/API/Node>
- Refactoring.Guru, «Composite». <https://refactoring.guru/design-patterns/composite>
- Wikipedia, «Composite pattern». <https://en.wikipedia.org/wiki/Composite_pattern>
