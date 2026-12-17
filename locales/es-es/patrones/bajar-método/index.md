---
title: Bajar método
slug: bajar-método
category: refactorings
kind: refactoring
summary: Mueve un método de una superclase a la única subclase, o a las pocas subclases, que de verdad lo necesitan, para que el padre deje de prometer un comportamiento que la mayoría de sus hijas no puede proporcionar.
aliases:
  - Push Down Method
tags:
  - refactoring
  - inheritance
  - cohesion
  - object-oriented
related:
  - subir-método
  - bajar-campo
  - legado-rechazado
  - principio-de-sustitución-de-liskov
  - reemplazar-condicional-con-polimorfismo
  - extraer-superclase
  - eliminar-subclase
  - reemplazar-subclase-con-delegado
---
# Bajar método

## Resumen

Bajar método saca un método de una superclase y lo mueve a la subclase, o a las subclases, donde es relevante. Todo lo demás en la jerarquía deja de heredarlo. Es la inversa de [Subir método](../subir-método/), y es como corriges una superclase que acumuló comportamiento que solo un tipo de hija de verdad admite. En términos de Martin Fowler, es una de las curas principales del olor [Legado rechazado](../legado-rechazado/).

## Motivación

Un método en una superclase hace una promesa: cada instancia de cada subclase puede hacer esto. Cuando esa promesa es falsa, la jerarquía empieza a mentir. Lo ves de algunas formas reconocibles:

- Una subclase sobrescribe el método solo para lanzar «no admitido», devolver un valor de relleno o no hacer nada.
- Los llamadores revisan el tipo concreto con `instanceof` (o un código de tipo) antes de llamar al método, porque saben que solo tiene sentido para un tipo de objeto.
- El cuerpo del método lee campos que solo se asignan para una subclase y son `undefined` o cero para las demás.
- La documentación dice «llama a esto solo sobre X» junto a un método declarado en el padre.

Estas son señales de que el método está demasiado arriba. Probablemente terminó ahí por una razón razonable en su momento: la superclase se escribió primero, cuando solo había un tipo de objeto, o alguien lo subió anticipando que otras subclases lo necesitarían. Después la jerarquía creció en otra dirección.

El coste de dejarlo es real. Cada persona que escribe una subclase tiene que pensar en un método que no aplica. Cada llamador que tiene una referencia de la superclase lo puede llamar y obtener un sinsentido o una excepción en tiempo de ejecución en lugar de un error de compilación. Y el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/) se rompe de forma silenciosa: una subclase que lanza una excepción desde un método heredado no es sustituible por su padre.

Bajar método hace que el sistema de tipos diga la verdad. En cuanto el método vive en la subclase, el compilador solo te deja llamarlo sobre una referencia de ese tipo de subclase. Los llamadores que antes revisaban en tiempo de ejecución ahora estrechan primero el tipo, cosa que TypeScript hace de forma natural con `instanceof` y las uniones discriminadas.

Fowler añade una advertencia importante: esta refactorización funciona cuando los llamadores ya saben que están tratando con una subclase en particular. Si los llamadores invocan el método sobre referencias de la superclase y confían en que cada subclase haga algo apropiado, aunque «apropiado» signifique «nada», entonces el método es parte de un contrato polimórfico. En ese caso quieres [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/), posiblemente con un valor predeterminado sensato en la superclase, en lugar de Bajar método.

## Mecánica

1. **Encuentra cada llamador del método** y anota el tipo estático mediante el que cada uno lo llama. Los llamadores que ya tienen un tipo de subclase no resultan afectados. Los llamadores que tienen un tipo de superclase van a necesitar estrecharlo.
2. **Copia el método en cada subclase que lo necesita.** Si el método usa miembros de la superclase que son `private`, hazlos `protected`, o bájalos también.
3. **Quita el método de la superclase.** Si otros métodos de la superclase lo llaman, no lo puedes quitar sin más; baja también esos métodos, o deja una declaración `abstract` y reconsidera si esta es de verdad la refactorización correcta.
4. **Compila.** En TypeScript, cada llamada mediante una referencia de la superclase ahora falla la verificación de tipos. Esa lista es tu cola de trabajo. Para cada una, estrecha el tipo (`if (item instanceof PhysicalProduct)`) o cambia el tipo declarado de la variable si el llamador siempre tuvo la subclase en la mano.
5. **Borra el método de cualquier subclase que no lo necesite,** incluidas las sobrescrituras que lanzaban una excepción o devolvían un valor de relleno.
6. **Ejecuta las pruebas.**

Hazlo por subclase: copia en la primera subclase, ejecuta las pruebas, después la siguiente. Los errores del compilador después del paso 3 son la red de seguridad principal, así que esta refactorización es mucho más segura en TypeScript con el modo `strict` que en JavaScript simple.

## Ejemplo

Una tienda en línea vende productos físicos y descargas digitales. La clase `Product` se escribió cuando la tienda solo vendía productos físicos, y todavía carga la lógica de envío.

```typescript
abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}

  shippingWeightGrams(): number {
    throw new Error("override in subclass");
  }

  requiresHazmatLabel(): boolean {
    return false;
  }
}

class PhysicalProduct extends Product {
  constructor(
    sku: string,
    name: string,
    priceCents: number,
    readonly weightGrams: number,
    readonly packagingGrams: number,
    readonly containsLithiumBattery: boolean,
  ) {
    super(sku, name, priceCents);
  }

  override shippingWeightGrams(): number {
    return this.weightGrams + this.packagingGrams;
  }

  override requiresHazmatLabel(): boolean {
    return this.containsLithiumBattery;
  }
}

class DigitalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly downloadUrl: string) {
    super(sku, name, priceCents);
  }

  override shippingWeightGrams(): number {
    return 0;
  }
}

// A caller in the fulfillment service
function buildParcel(items: Product[]) {
  const shippable = items.filter((i) => !(i instanceof DigitalProduct));
  return {
    weightGrams: shippable.reduce((sum, i) => sum + i.shippingWeightGrams(), 0),
    hazmat: shippable.some((i) => i.requiresHazmatLabel()),
  };
}
```

Todas las señales están aquí. `DigitalProduct` sobrescribe `shippingWeightGrams` para devolver un cero sin sentido. El cuerpo de la superclase lanza una excepción. Y el único llamador filtra por tipo los productos digitales antes de llamar a cualquiera de los dos métodos, así que el polimorfismo nunca se usa de verdad.

**Pasos 1 y 2.** Los llamadores de los dos métodos están en el servicio de preparación de pedidos y en el informe de recolección del almacén. `PhysicalProduct` ya tiene implementaciones completas, así que no hay nada que copiar; sus sobrescrituras pasan a ser las únicas definiciones.

**Paso 3: quita los métodos de la superclase, y quita `override`.**

```typescript
abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}
}

class PhysicalProduct extends Product {
  constructor(
    sku: string,
    name: string,
    priceCents: number,
    readonly weightGrams: number,
    readonly packagingGrams: number,
    readonly containsLithiumBattery: boolean,
  ) {
    super(sku, name, priceCents);
  }

  shippingWeightGrams(): number {
    return this.weightGrams + this.packagingGrams;
  }

  requiresHazmatLabel(): boolean {
    return this.containsLithiumBattery;
  }
}

class DigitalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly downloadUrl: string) {
    super(sku, name, priceCents);
  }
}
```

**Paso 4: corrige los llamadores que señala el compilador.** `buildParcel` no compila, porque `filter` con un `instanceof` negado sigue devolviendo `Product[]`. Reemplaza el filtro con una [guarda de tipo](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) que seleccione lo que quieres en lugar de excluir lo que no:

```typescript
function buildParcel(items: readonly Product[]) {
  const shippable = items.filter((i): i is PhysicalProduct => i instanceof PhysicalProduct);
  return {
    weightGrams: shippable.reduce((sum, i) => sum + i.shippingWeightGrams(), 0),
    hazmat: shippable.some((i) => i.requiresHazmatLabel()),
  };
}

// Usage
const cart: Product[] = [
  new PhysicalProduct("CHG-65W", "65W USB-C charger", 3_999, 180, 60, false),
  new PhysicalProduct("PWR-20K", "20,000 mAh power bank", 5_499, 410, 90, true),
  new DigitalProduct("EBK-TS5", "TypeScript in Depth (ebook)", 2_900, "https://downloads.example.com/ebk-ts5"),
];

console.log(buildParcel(cart)); // { weightGrams: 740, hazmat: true }
```

El filtro nuevo es mejor que el antiguo por una razón que va más allá de los tipos. Cuando la tienda añada una clase de tarjeta de regalo el próximo trimestre, el filtro antiguo `!(i instanceof DigitalProduct)` habría dejado pasar las tarjetas de regalo hasta el constructor de paquetes, donde lanzarían una excepción desde el `shippingWeightGrams` de la superclase. El filtro nuevo solo admite lo que puede gestionar.

**Paso 5.** La sobrescritura de peso cero de `DigitalProduct` ya no está. Ejecuta las pruebas.

## Cuándo usarlo

- **Cuando un método de la superclase es relevante solo para una subclase o una minoría de ellas.** El lugar natural del método es donde significa algo.
- **Cuando las subclases sobrescriben un método heredado para lanzar una excepción, devolver un valor de relleno o no hacer nada.** Eso es [Legado rechazado](../legado-rechazado/), y bajar el método quita el legado.
- **Cuando los llamadores revisan el tipo concreto antes de llamar.** Si cada llamador ya estrecha con `instanceof` o un código de tipo, el método en realidad no es polimórfico, y su declaración en el padre es engañosa.
- **Cuando el método lee campos que solo asigna una subclase.** Baja el método, y después baja el campo con [Bajar campo](../bajar-campo/).
- **Cuando limpias después de un Subir método prematuro.** El comportamiento que se subió esperando que otras subclases lo necesitaran, cosa que nunca pasó, pertenece de vuelta abajo.

## Cuándo no usarlo

- **Cuando los llamadores dependen del polimorfismo.** Si el código llama al método sobre una mezcla de subclases mediante el tipo de la superclase y espera que cada una haga lo suyo, el método es parte del contrato. Consérvalo en la superclase, posiblemente como `abstract`, y ver [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/). Para los casos de «no hay nada que hacer», un valor predeterminado en la superclase o un [Objeto nulo](../objeto-nulo/) es más limpio que obligar a los llamadores a estrechar.
- **Cuando el método es parte de una interfaz publicada.** Quitar un método público de una superclase contra la que programan otros equipos o usuarios de una biblioteca es un cambio incompatible. Márcalo primero como obsoleto.
- **Cuando muchas subclases lo necesitan y una no.** Bajar un método a nueve de diez subclases lo duplica nueve veces. Prefiere una superclase intermedia para las nueve, o pregúntate si la que no encaja pertenece siquiera a la jerarquía.
- **Cuando otros métodos de la superclase lo llaman.** Si la lógica propia de la superclase depende del método, bajarlo rompe al padre. O el diseño del padre es un [Método plantilla](../método-plantilla/) y el método debería ser un paso abstracto, o el código que lo llama también tiene que moverse.
- **Cuando el problema real es la herencia misma.** Si una subclase rechaza muchos miembros heredados, bajarlos uno a uno trata los síntomas. [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/) o [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/) puede ser la solución honesta.

## Refactorización inversa

[Subir método](../subir-método/) es la inversa. Úsala cuando varias subclases cargan copias idénticas de un método que pertenece a todas ellas. Las dos a menudo se aplican de ida y vuelta conforme evoluciona una jerarquía; la pregunta decisiva cada vez es si cada subclase de verdad admite el comportamiento.

## Patrones relacionados

- [Subir método](../subir-método/): la inversa; sube el comportamiento cuando todas las subclases lo comparten.
- [Bajar campo](../bajar-campo/): la contraparte para el estado, que normalmente se aplica justo después de bajar los métodos que usan el campo.
- [Legado rechazado](../legado-rechazado/): el olor de código que esta refactorización trata con más frecuencia.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): las subclases que lanzan excepciones desde métodos heredados lo violan; bajar el método restaura la sustituibilidad.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la alternativa cuando los llamadores de verdad quieren que cada subclase responda.
- [Eliminar subclase](../eliminar-subclase/): si bajar métodos deja a una subclase sin nada distintivo, considera si debería existir.
- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/): cuando la relación de subclase misma es la que causa el comportamiento rechazado.
- [Extraer superclase](../extraer-superclase/): a veces el movimiento correcto es un padre intermedio nuevo para las subclases que comparten el método.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Capítulo 12, «Dealing with Inheritance». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Push Down Method», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/pushDownMethod.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de Push Down Method y el olor Refused Bequest.
- Barbara Liskov y Jeannette Wing, «A Behavioral Notion of Subtyping», *ACM Transactions on Programming Languages and Systems*, 16(6), 1994. La base formal del argumento de la sustituibilidad. <https://doi.org/10.1145/197320.197383>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. El capítulo sobre el Principio de sustitución de Liskov muestra cómo los métodos que no encajan en un subtipo causan sorpresas en tiempo de ejecución.
- Manual de TypeScript, «Narrowing», que cubre el estrechamiento con `instanceof` y las guardas de tipo definidas por el usuario. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, «Liskov substitution principle». <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
