---
title: Reemplazar lógica condicional con estrategia
slug: reemplazar-lógica-condicional-con-estrategia
category: refactorings
kind: refactoring
summary: Mueve cada rama de un condicional que elige entre variantes de un cálculo a su propio objeto estrategia, y deja que el anfitrión delegue en la estrategia que se le haya dado.
aliases:
  - Replace Conditional Logic with Strategy
tags:
  - refactoring
  - conditionals
  - polymorphism
  - composition
related:
  - estrategia
  - reemplazar-condicional-con-polimorfismo
  - reemplazar-código-de-tipo-con-subclases
  - complejidad-condicional
  - switches-repetidos
  - principio-abierto-cerrado
  - composición-sobre-herencia
  - inyección-de-dependencias
---
# Reemplazar lógica condicional con estrategia

## Resumen

Reemplazar lógica condicional con estrategia toma un método cuya lógica condicional elige una de varias variantes de un cálculo, mueve cada variante a su propio objeto detrás de una interfaz común y hace que la clase original delegue en la estrategia que guarda. El resultado es el [patrón Strategy](https://en.wikipedia.org/wiki/Strategy_pattern) de *Design Patterns*. Joshua Kerievsky nombró y describió esta refactorización en *Refactoring to Patterns* (2004). Es pariente cercana de [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/) de Fowler, con una diferencia importante: las variantes se convierten en objetos separados con los que se compone el anfitrión, en lugar de subclases del anfitrión.

## Motivación

Algunos métodos están dominados por un condicional que responde una sola pregunta: ¿qué variante de este algoritmo se aplica? Una cotización de envío calculada de una forma para terrestre, de otra para exprés y de una tercera para carga. El cálculo de capital de un préstamo que difiere para préstamos a plazo, créditos renovables y líneas asesoradas (el ejemplo de Kerievsky). Una regla fiscal que difiere por jurisdicción. El método normalmente empieza con dos ramas y crece una por cada cambio del negocio, hasta que es el olor [Complejidad condicional](../complejidad-condicional/): largo, anidado y arriesgado de tocar porque cada variante comparte el mismo cuerpo y las mismas variables locales.

Poner cada variante en su propia clase te da:

- **Aislamiento.** Cada estrategia guarda la lógica de una variante y solo los datos que necesita. Cambiar los precios exprés no puede romper los precios de carga, porque ya no comparten el cuerpo de un método.
- **Pruebas independientes.** Puedes probar cada estrategia con unas cuantas llamadas directas, sin construir un objeto anfitrión en el estado exacto que selecciona una rama.
- **Extensión sin edición.** Añadir una variante significa añadir una clase y registrarla, no editar un condicional por el que pasan todas las demás variantes. Ese es el [Principio abierto-cerrado](../principio-abierto-cerrado/) en la práctica.
- **Elección en tiempo de ejecución.** Como el anfitrión guarda una estrategia en lugar de ser una, la variante se puede elegir desde la configuración, cambiarse por un doble de prueba o cambiar durante la vida del objeto.

Ese último punto es la razón principal para elegir esta refactorización en lugar de Reemplazar condicional con polimorfismo. El movimiento de Fowler crea una subclase del propio anfitrión por cada variante, lo que funciona bien cuando la variante es fija durante la vida del objeto y el anfitrión no tiene mucho más que hacer. Pero la herencia te da un solo eje de variación. Si la clase anfitriona ya tiene subclases, o la variante puede cambiar después de la construcción (un envío que baja de exprés a terrestre), o el mismo cálculo lo necesitan varios anfitriones no relacionados, heredar del anfitrión es la herramienta equivocada. La discusión de Kerievsky sobre este compromiso es en esencia [Composición sobre herencia](../composición-sobre-herencia/) aplicada a un método.

Kerievsky también es franco sobre el coste: más clases, más indirección y la necesidad de pasar datos entre el anfitrión y la estrategia. Si el condicional es pequeño y estable, recomienda dejarlo en paz, o simplemente aplicar [Descomponer condicional](../descomponer-condicional/) para hacerlo legible.

## Mecánica

Estos pasos siguen la secuencia de Kerievsky, adaptada a TypeScript.

1. **Identifica el contexto:** la clase cuyo método contiene el condicional (el anfitrión). Escribe o confirma pruebas que cubran cada rama.
2. **Crea una clase estrategia** con el nombre del comportamiento (por ejemplo `ShippingRate`), y usa [Mover función](../mover-función/) para mover a ella todo el método del cálculo. Deja en el anfitrión un método que delegue para que los llamadores no resulten afectados.
3. **Decide cómo obtiene sus datos la estrategia.** Pasa los valores necesarios como parámetros, o pasa el anfitrión mismo y deja que la estrategia le pida lo que necesita. Prefiere pasar valores específicos cuando son pocos; pasar el anfitrión acopla la estrategia a toda la interfaz del anfitrión.
4. **Dale al anfitrión un campo que guarde la estrategia** y proporciónala mediante el constructor (o una fábrica), para que el anfitrión ya no la construya en línea. Esta es una pequeña aplicación de la [Inyección de dependencias](../inyección-de-dependencias/).
5. **Aplica [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/) dentro de la estrategia:** convierte cada rama en una implementación de la interfaz de la estrategia. En TypeScript, una interfaz con varias clases que la implementan suele ser más limpia que una clase base abstracta. Mueve una rama a la vez y ejecuta las pruebas después de cada una.
6. **Mueve la selección** a donde se crea el anfitrión. El condicional que elige una variante no desaparece; se reduce a una sola búsqueda (un mapa de clave a estrategia, o una fábrica) en un solo lugar.
7. **Borra el antiguo campo de tipo** si el anfitrión guardaba un código solo para dirigir el condicional.

En TypeScript puedes detenerte antes. Si una estrategia tiene un solo método y no tiene estado, un tipo función (`(shipment: Parcel) => number`) es una estrategia perfectamente buena, y un registro de funciones indexado por el nombre de la variante reemplaza la jerarquía de clases. Usa clases cuando las estrategias necesitan parámetros de constructor, varios métodos o nombres que aparezcan en los stack traces y en los logs.

## Ejemplo

Un servicio de preparación de pedidos cotiza costes de envío. A la clase `Shipment` le creció un condicional con una rama por cada método de envío.

```typescript
type ShippingMethod = "ground" | "express" | "freight" | "pickup";

interface Parcel {
  weightKg: number;
  distanceKm: number;
  declaredValueCents: number;
}

class Shipment {
  constructor(
    readonly orderId: string,
    readonly parcel: Parcel,
    public method: ShippingMethod,
  ) {}

  costCents(): number {
    const { weightKg, distanceKm, declaredValueCents } = this.parcel;
    switch (this.method) {
      case "ground": {
        const base = 499 + Math.ceil(weightKg) * 120;
        return distanceKm > 800 ? base + 300 : base;
      }
      case "express": {
        const base = 1_499 + Math.ceil(weightKg) * 260;
        const insurance = Math.round(declaredValueCents * 0.01);
        return base + insurance;
      }
      case "freight": {
        if (weightKg < 70) throw new Error("Freight requires at least 70 kg");
        return 9_900 + Math.ceil(distanceKm / 100) * 1_250;
      }
      case "pickup":
        return 0;
    }
  }
}
```

Funciona, y el `switch` es exhaustivo sobre un tipo unión, así que el compilador lo verifica. El problema es el crecimiento. El próximo trimestre trae la entrega el mismo día con un recargo por zona de la ciudad, precios de carga por transportista y una regla promocional de «terrestre gratis en compras de más de 75 $». Cada una cae en este método, y las reglas de `express` ya están enredadas con lógica de seguros que el envío terrestre no usa. La misma elección de método también dirige las estimaciones de entrega en otro archivo, con su propio `switch`: el olor [Switches repetidos](../switches-repetidos/).

**Paso 1: define la interfaz de la estrategia** y mueve el cálculo detrás de ella. La estrategia solo necesita el paquete, así que pasa eso en lugar de todo el envío.

```typescript
interface ShippingRate {
  readonly method: ShippingMethod;
  costCents(parcel: Parcel): number;
}
```

**Paso 2: una implementación por rama.** Mueve una rama a la vez, delegando desde el `switch` a la clase nueva, y ejecuta las pruebas después de cada una.

```typescript
class GroundRate implements ShippingRate {
  readonly method = "ground";
  costCents({ weightKg, distanceKm }: Parcel): number {
    const base = 499 + Math.ceil(weightKg) * 120;
    return distanceKm > 800 ? base + 300 : base;
  }
}

class ExpressRate implements ShippingRate {
  readonly method = "express";
  constructor(private readonly insuranceRate = 0.01) {}
  costCents({ weightKg, declaredValueCents }: Parcel): number {
    const base = 1_499 + Math.ceil(weightKg) * 260;
    return base + Math.round(declaredValueCents * this.insuranceRate);
  }
}

class FreightRate implements ShippingRate {
  readonly method = "freight";
  costCents({ weightKg, distanceKm }: Parcel): number {
    if (weightKg < 70) throw new RangeError("Freight requires at least 70 kg");
    return 9_900 + Math.ceil(distanceKm / 100) * 1_250;
  }
}

class PickupRate implements ShippingRate {
  readonly method = "pickup";
  costCents(): number {
    return 0;
  }
}
```

Fíjate en que `ExpressRate` ahora recibe su tasa de seguro como parámetro del constructor. Ese tipo de configuración por variante es incómodo en un `switch` compartido y natural en una estrategia.

**Paso 3: el anfitrión delega,** y la selección se mueve a un solo registro.

```typescript
class Shipment {
  constructor(
    readonly orderId: string,
    readonly parcel: Parcel,
    private rate: ShippingRate,
  ) {}

  get method(): ShippingMethod {
    return this.rate.method;
  }

  costCents(): number {
    return this.rate.costCents(this.parcel);
  }

  changeRate(rate: ShippingRate): void {
    this.rate = rate;
  }
}

const shippingRates: Record<ShippingMethod, ShippingRate> = {
  ground: new GroundRate(),
  express: new ExpressRate(),
  freight: new FreightRate(),
  pickup: new PickupRate(),
};
```

Tipar el registro como `Record<ShippingMethod, ShippingRate>` conserva la verificación de exhaustividad que tenías con el `switch`: añade `"same-day"` a la unión y el compilador se queja hasta que registres una estrategia para él.

Y el uso:

```typescript
const parcel: Parcel = { weightKg: 3.2, distanceKm: 950, declaredValueCents: 45_000 };
const shipment = new Shipment("ORD-3301", parcel, shippingRates.express);

console.log(shipment.method, shipment.costCents()); // "express" 2989

// The customer downgrades at checkout: same shipment, different strategy.
shipment.changeRate(shippingRates.ground);
console.log(shipment.method, shipment.costCents()); // "ground" 1279

// In a test, any object with the right shape will do.
const flatRate: ShippingRate = { method: "ground", costCents: () => 500 };
console.log(new Shipment("ORD-TEST", parcel, flatRate).costCents()); // 500
```

La baja de categoría es el caso que descarta heredar de `Shipment`: un objeto no puede cambiar de clase, pero sí puede cambiar de estrategia. Si el `switch` de la estimación de entrega también se mueve a `ShippingRate` como un segundo método, el switch repetido también desaparece.

## Cuándo usarlo

- **Cuando un condicional elige entre variantes de un mismo cálculo,** y esas variantes siguen creciendo en número o en complejidad.
- **Cuando la variante se tiene que elegir o cambiar en tiempo de ejecución,** desde la configuración, la elección de la persona usuaria, un feature flag o un cambio de estado posterior.
- **Cuando el anfitrión ya tiene una jerarquía de herencia,** o varias clases no relacionadas necesitan la misma familia de cálculos. Heredar del anfitrión multiplicaría las clases o duplicaría la lógica.
- **Cuando las variantes necesitan su propia configuración o sus propias dependencias,** como tablas de tarifas por transportista o un servicio fiscal externo.
- **Cuando quieres probar cada variante de forma aislada,** o sustituir una simple en las pruebas.

## Cuándo no usarlo

- **Cuando el condicional es pequeño y estable.** Dos ramas que no han cambiado en un año son más claras como un `if`. Usa [Descomponer condicional](../descomponer-condicional/) para nombrarlas en su lugar.
- **Cuando la variante es fija durante la vida del objeto y el anfitrión no tiene otra jerarquía.** [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/), o [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/), te da la misma separación con un objeto menos.
- **Cuando las variantes necesitan la mayor parte del estado privado del anfitrión.** Si cada estrategia le vuelve a pedir al anfitrión media docena de campos, el comportamiento pertenece al anfitrión, y la estrategia es solo un desvío. Considera en su lugar [Método plantilla](../método-plantilla/).
- **Cuando la variación son datos, no comportamiento.** Si terrestre y exprés solo difieren en un precio base y una tarifa por kilogramo, una tabla de números es más simple que cuatro clases.
- **Cuando la «variante» en realidad es un estado del ciclo de vida** con transiciones entre estados. Ese es el patrón [Estado](../estado/): estructuralmente parecido, pero cada estado decide el siguiente.

## Refactorización inversa

Kerievsky no nombra una inversa. Cuando las estrategias resultan innecesarias (solo se usa una, o las variantes se colapsaron en una), integra la estrategia de vuelta en el anfitrión con el Inline Class de Fowler y pon cualquier variación que quede de vuelta en un condicional simple. Hazlo sin culpa: un patrón que ya no paga su indirección es un coste.

## Patrones relacionados

- [Estrategia](../estrategia/): el patrón de diseño que produce esta refactorización.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la versión de Fowler, con subclases del anfitrión; también se usa dentro del paso 5.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): la alternativa basada en herencia cuando el código de tipo se fija en la construcción.
- [Complejidad condicional](../complejidad-condicional/): el olor que trata esta refactorización.
- [Switches repetidos](../switches-repetidos/): el mismo condicional en varios lugares; una estrategia con varios métodos los quita todos.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): añadir una estrategia extiende el comportamiento sin editar las ramas existentes.
- [Composición sobre herencia](../composición-sobre-herencia/): el principio de diseño detrás de elegir una estrategia en lugar de subclases.
- [Inyección de dependencias](../inyección-de-dependencias/): cómo recibe el anfitrión su estrategia.

## Referencias y lecturas adicionales

- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. La fuente de Replace Conditional Logic with Strategy, con su mecánica y un ejemplo desarrollado de cálculo de préstamos. <https://www.industriallogic.com/xp/refactoring/conditionalWithStrategy.html>
- Martin Fowler, «Refactoring to Patterns» (página del libro), martinfowler.com. <https://martinfowler.com/books/r2p.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Strategy.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Replace Conditional with Polymorphism y Move Function, las dos usadas en la mecánica. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Conditional with Polymorphism», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo 1 presenta Strategy y el argumento a favor de la composición sobre la herencia.
- Refactoring.Guru, «Strategy». <https://refactoring.guru/design-patterns/strategy>
- Wikipedia, «Strategy pattern». <https://en.wikipedia.org/wiki/Strategy_pattern>
