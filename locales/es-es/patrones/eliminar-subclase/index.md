---
title: Eliminar subclase
slug: eliminar-subclase
category: refactorings
kind: refactoring
summary: Reemplaza las subclases que ya no cargan suficiente comportamiento distinto con un campo en la superclase, para que la variación pase a ser datos en lugar de un tipo.
aliases:
  - Reemplazar subclase con campos
  - Remove Subclass
  - Replace Subclass with Fields
tags:
  - refactoring
  - inheritance
  - simplification
related:
  - reemplazar-código-de-tipo-con-subclases
  - colapsar-jerarquía
  - reemplazar-constructor-con-función-de-fábrica
  - elemento-perezoso
  - generalidad-especulativa
  - extraer-función
  - integrar-clase
---
# Eliminar subclase

## Resumen

Eliminar subclase toma un grupo de subclases que solo difieren en unos pocos datos, o en nada, y las reemplaza con un campo en la superclase. La variación que antes se expresaba como «¿qué clase es esta?» pasa a ser «¿qué valor guarda este campo?». En la primera edición de *Refactoring* de Martin Fowler se llamaba Replace Subclass with Fields (reemplazar subclase con campos); la segunda edición le cambió el nombre y la hizo la inversa de [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/).

## Motivación

Las subclases, la herramienta que te da la [herencia](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)), son una buena forma de expresar variación en el comportamiento. Son una forma pesada de expresar variación en los datos. Cada subclase es un tipo que quienes leen tienen que encontrar, entender y tener presente, y una jerarquía invita a creer que los tipos se comportan distinto. Cuando no es así, la jerarquía engaña.

Las subclases se quedan huecas de algunas formas comunes:

- **Se construyeron antes de necesitarse.** Alguien esperaba que a cada tipo le crecieran sus propias reglas, y nunca pasó. Eso es [Generalidad especulativa](../generalidad-especulativa/).
- **Su comportamiento se fue a otro sitio.** Una refactorización movió la lógica interesante a un servicio, un objeto de política o una tabla de búsqueda, y dejó a cada subclase con un getter que devuelve una constante.
- **Ahora difieren en configuración, no en código.** La gente del negocio quiere añadir un tipo nuevo desde una pantalla de administración. Si cada tipo es una clase, cada tipo nuevo es un despliegue.

En los tres casos las subclases son un [Elemento perezoso](../elemento-perezoso/): estructura que cuesta más entender de lo que aporta. El propio ejemplo de Fowler en la segunda edición es una clase `Person` con subclases `Male` y `Female` que solo responden un código de género; las subclases no hacen nada que no pudiera hacer un campo.

El punto no es que la herencia sea mala. Es que la forma del código debería coincidir con la forma de la variación. Si los tipos difieren en lo que *hacen*, las subclases encajan. Si solo difieren en lo que *son*, un campo encaja. Eliminar subclase es como pasas de la primera forma a la segunda cuando la variación cambió debajo de ti.

## Mecánica

Estos pasos siguen la segunda edición de Fowler. Prueba después de cada uno.

1. **Envuelve la construcción de las subclases en funciones de fábrica.** Usa [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/) en el constructor de cada subclase, para que los llamadores ya no digan `new DigitalProduct(...)`. Si la elección de la subclase la hace un condicional (por ejemplo, al parsear un registro), mueve ese condicional a una sola fábrica.
2. **Encapsula las pruebas de tipo.** Si algún código revisa la subclase con `instanceof`, usa [Extraer función](../extraer-función/) para envolver cada comprobación en una función con un buen nombre, y después muévela a la superclase como un método (`isDigital()`). Ahora nadie fuera de la jerarquía depende de los nombres de las subclases.
3. **Crea un campo en la superclase** para representar la variación. Inicialízalo mediante el constructor.
4. **Cambia los métodos que hacen referencia a la subclase** para que usen el campo nuevo. Cada getter sobrescrito que devolvía una constante pasa a ser una lectura del campo (o una búsqueda indexada por él).
5. **Borra la subclase.** Actualiza la fábrica para que llame al constructor de la superclase con el valor correcto del campo.
6. **Prueba.** Repite los pasos 4 a 6 para cada subclase.

El paso 2 es el que la gente se salta y después lamenta. Una comprobación `instanceof` en una plantilla, un serializador o un evento de analítica sobrevive al borrado de la clase solo como un error de compilación si tienes suerte, y como una comprobación silenciosamente falsa si el código no tenía tipos.

## Ejemplo

Una tienda en línea tiene una clase base `Product` con dos subclases. Hace años tenían lógica de precios distinta; esa lógica ahora vive en un servicio de impuestos. Lo que queda:

```typescript
export abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}

  abstract get requiresShipping(): boolean;
  abstract get taxCategory(): "physical-goods" | "digital-services";
}

export class PhysicalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly weightGrams: number) {
    super(sku, name, priceCents);
  }
  get requiresShipping(): boolean {
    return true;
  }
  get taxCategory(): "physical-goods" {
    return "physical-goods";
  }
}

export class DigitalProduct extends Product {
  get requiresShipping(): boolean {
    return false;
  }
  get taxCategory(): "digital-services" {
    return "digital-services";
  }
}

// Elsewhere in the checkout code
function shippingWeightGrams(cart: Product[]): number {
  return cart
    .filter((p): p is PhysicalProduct => p instanceof PhysicalProduct)
    .reduce((sum, p) => sum + p.weightGrams, 0);
}

const cart: Product[] = [
  new PhysicalProduct("MUG-01", "Ceramic mug", 1_250, 410),
  new DigitalProduct("EBK-22", "Brewing guide (PDF)", 900),
];
```

El equipo del catálogo ahora quiere vender tarjetas de regalo, que son físicas (se envían) pero se gravan como un servicio. Con subclases eso significa una tercera clase, y cada combinación futura significa otra más.

**Paso 1: fábricas.** Los llamadores dejan de nombrar subclases.

```typescript
export function createPhysicalProduct(sku: string, name: string, priceCents: number, weightGrams: number): Product {
  return new PhysicalProduct(sku, name, priceCents, weightGrams);
}

export function createDigitalProduct(sku: string, name: string, priceCents: number): Product {
  return new DigitalProduct(sku, name, priceCents);
}
```

**Paso 2: encapsula la prueba de tipo.** El `instanceof` del proceso de pago se convierte en una pregunta que responde el producto.

```typescript
// On Product
get isShippable(): boolean {
  return this.requiresShipping;
}
```

`shippingWeightGrams` ahora filtra por `p.isShippable` y lee `weightGrams`, que vas a subir en un momento.

**Pasos 3 a 5: los campos reemplazan a las subclases.** Los dos hechos independientes, «¿se envía?» y «¿cómo se grava?», se convierten en dos campos. El peso sube como un campo que es cero para las cosas que no se envían.

```typescript
type TaxCategory = "physical-goods" | "digital-services";
type Fulfillment = "ship" | "download";

interface ProductSpec {
  sku: string;
  name: string;
  priceCents: number;
  fulfillment: Fulfillment;
  taxCategory: TaxCategory;
  weightGrams?: number;
}

export class Product {
  readonly sku: string;
  readonly name: string;
  readonly priceCents: number;
  readonly fulfillment: Fulfillment;
  readonly taxCategory: TaxCategory;
  readonly weightGrams: number;

  constructor(spec: ProductSpec) {
    if (spec.fulfillment === "ship" && spec.weightGrams === undefined) {
      throw new Error(`Shippable product ${spec.sku} needs a weight`);
    }
    this.sku = spec.sku;
    this.name = spec.name;
    this.priceCents = spec.priceCents;
    this.fulfillment = spec.fulfillment;
    this.taxCategory = spec.taxCategory;
    this.weightGrams = spec.fulfillment === "ship" ? (spec.weightGrams ?? 0) : 0;
  }

  get isShippable(): boolean {
    return this.fulfillment === "ship";
  }
}

export function createPhysicalProduct(sku: string, name: string, priceCents: number, weightGrams: number): Product {
  return new Product({ sku, name, priceCents, weightGrams, fulfillment: "ship", taxCategory: "physical-goods" });
}

export function createDigitalProduct(sku: string, name: string, priceCents: number): Product {
  return new Product({ sku, name, priceCents, fulfillment: "download", taxCategory: "digital-services" });
}

function shippingWeightGrams(cart: readonly Product[]): number {
  return cart.filter((p) => p.isShippable).reduce((sum, p) => sum + p.weightGrams, 0);
}
```

Y la tarjeta de regalo ya no es una clase nueva. Es una nueva combinación de valores, que igual de fácil puede venir de la base de datos del catálogo:

```typescript
const cart = [
  createPhysicalProduct("MUG-01", "Ceramic mug", 1_250, 410),
  createDigitalProduct("EBK-22", "Brewing guide (PDF)", 900),
  new Product({
    sku: "GC-50",
    name: "Gift card, $50",
    priceCents: 5_000,
    fulfillment: "ship",
    taxCategory: "digital-services",
    weightGrams: 20,
  }),
];

console.log(shippingWeightGrams(cart)); // 430
```

Hay dos cosas que notar. Primero, las fábricas sobrevivieron. Son baratas, documentan los casos comunes, y gracias a ellas borrar las subclases no tocó a ningún llamador. Segundo, quitar las subclases dejó ver que «físico contra digital» en realidad eran dos dimensiones independientes. La jerarquía las había fusionado; los campos las separan. Ese es un efecto secundario frecuente y útil de esta refactorización.

## Cuándo usarlo

- **Cuando las subclases solo sobrescriben getters que devuelven constantes.** Eso son datos disfrazados de tipos.
- **Cuando los tipos nuevos deberían ser configuración.** Si las personas responsables de producto u operadoras necesitan añadir tipos sin un despliegue, los tipos tienen que ser datos.
- **Cuando las subclases fueron especulativas.** La jerarquía se diseñó para una divergencia que nunca llegó.
- **Cuando el comportamiento ya se fue.** Después de que el comportamiento se mueve a un servicio, una tabla de políticas o un objeto [Estrategia](../estrategia/), las subclases a menudo son cascarones vacíos.
- **Cuando la jerarquía fusiona dimensiones independientes.** Si te descubres queriendo un `ShippableDigitalProduct`, campos separados para cada dimensión son un mejor modelo.

## Cuándo no usarlo

- **Cuando las subclases todavía guardan comportamiento real.** Si `PhysicalProduct` calcula el peso volumétrico y `DigitalProduct` genera claves de licencia, quitarlas significa empujar esa lógica a condicionales sobre el campo nuevo, que es el olor [Switches repetidos](../switches-repetidos/) que después tendrías que deshacer.
- **Cuando las subclases cargan campos que no tienen sentido en las demás.** Subirlos significa que cada instancia carga campos opcionales, y el sistema de tipos ya no impide los estados inválidos. Considera en su lugar una unión discriminada.
- **Cuando el código de fuera depende de los tipos de las subclases.** Una API pública de una biblioteca, un formato de serialización indexado por el nombre de la clase o un contenedor de inyección de dependencias conectado por tipo necesitan todos un plan de migración antes de que borres clases.
- **Cuando las subclases no difieren en nada.** Si hay una subclase que no añade nada y no se necesita ningún campo de tipo, lo que quieres es [Colapsar jerarquía](../colapsar-jerarquía/), que fusiona las clases sin introducir un campo.

## Refactorización inversa

[Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/) es la inversa. Espera ir de un lado a otro a lo largo de la vida de un sistema: un tipo que empieza como campo se gana una subclase en cuanto crece su comportamiento, y una subclase cuyo comportamiento se va a otro sitio vuelve a ser un campo.

## Patrones relacionados

- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): la inversa, que promueve un campo de tipo a subclases cuando el comportamiento empieza a variar.
- [Colapsar jerarquía](../colapsar-jerarquía/): fusiona una subclase con su padre cuando ya no son distintos; Eliminar subclase es para cuando la diferencia sobrevive como datos.
- [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/): el primer paso, para que borrar subclases no rompa a los llamadores.
- [Extraer función](../extraer-función/): se usa para envolver las comprobaciones `instanceof` antes de moverlas a la superclase.
- [Elemento perezoso](../elemento-perezoso/): el olor de una clase que hace demasiado poco para justificarse.
- [Generalidad especulativa](../generalidad-especulativa/): el olor detrás de las subclases que se añadieron para un futuro que nunca llegó.
- [Integrar clase](../integrar-clase/): el movimiento análogo para un objeto delegado que ya no se justifica.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 12, «Dealing with Inheritance», incluye Remove Subclass. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Remove Subclass», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/removeSubclass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La misma refactorización con su nombre original, Replace Subclass with Fields.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La discusión de la introducción sobre la herencia de clases frente a la composición de objetos.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Habla de cuándo alejarse de los patrones, incluidas las jerarquías sobrediseñadas.
- Manual de TypeScript, «Narrowing», para la alternativa de la unión discriminada cuando las variantes cargan campos distintos. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
