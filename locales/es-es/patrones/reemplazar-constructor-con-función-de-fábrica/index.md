---
title: Reemplazar constructor con función de fábrica
slug: reemplazar-constructor-con-función-de-fábrica
category: refactorings
kind: refactoring
summary: Reemplaza las llamadas directas a un constructor con una función con nombre que crea el objeto, para que la creación pueda tener un nombre con significado, elegir una subclase, reutilizar instancias o validar primero.
aliases:
  - Reemplazar constructor con método de fábrica
  - Reemplazar constructores con métodos de creación
  - Replace Constructor with Factory Function
  - Replace Constructor with Factory Method
  - Replace Constructors with Creation Methods
tags:
  - refactoring
  - object-creation
  - constructors
  - encapsulation
related:
  - método-de-fábrica
  - fábrica
  - constructor
  - reemplazar-código-de-tipo-con-subclases
  - eliminar-método-de-asignación
  - cambiar-declaración-de-función
  - eliminar-argumento-bandera
---
# Reemplazar constructor con función de fábrica

## Resumen

Reemplazar constructor con función de fábrica esconde el constructor de una clase detrás de una función ordinaria (o un método estático) que crea y devuelve el objeto. Los llamadores escriben `createExpressShipment(order)` en lugar de `new Shipment(order, "express", true)`. Como la fábrica es solo una función, puede tener un nombre que diga qué tipo de objeto obtienes, puede devolver una subclase o una instancia en caché, y puede validar las entradas antes de que exista cualquier objeto. La primera edición de Martin Fowler la llamaba Replace Constructor with Factory Method (reemplazar constructor con método de fábrica); *Effective Java* de Joshua Bloch plantea el mismo argumento como «considera métodos de fábrica estáticos en lugar de constructores».

## Motivación

Los constructores son funciones especiales, y lo que los hace especiales también es su limitación. En TypeScript, y en la mayoría de los lenguajes basados en clases:

- **Un constructor tiene un solo nombre: el nombre de la clase.** `new Shipment(...)` no te puede decir si estás haciendo un envío estándar, exprés o de carga. Recurres a códigos de tipo y argumentos bandera que los llamadores tienen que acertar.
- **Un constructor se tiene que llamar con `new`.** Eso hace incómodo pasarlo como función, y el código que quiere «algo que cree envíos» tiene que saber que está tratando con una clase.
- **Un constructor siempre crea una instancia nueva de exactamente esa clase.** No puede devolver una subclase elegida según sus argumentos, reutilizar una instancia existente, ni devolver `null` o un resultado de error ante una entrada inválida. (Técnicamente JavaScript permite que un constructor devuelva otro objeto, pero el código TypeScript que depende de eso es sorprendente y difícil de tipar bien.)
- **Una clase puede tener una sola implementación de constructor.** TypeScript admite firmas sobrecargadas, pero un solo cuerpo tiene que gestionar cada combinación, lo que tiende a producir una maraña de parámetros opcionales y verificaciones de tipo.

Una función de fábrica no tiene ninguno de estos límites. Tiene un nombre que tú eliges, y puedes tener tantas como necesites. Se puede pasar como valor. Puede devolver cualquier subtipo, decidir entre un objeto nuevo y uno en caché, o devolver un `Result` en lugar de lanzar una excepción. Y como los llamadores dependen de la función y no de `new ClassName`, después puedes cambiar lo que devuelve sin tocarlos.

Ese último punto suele ser la motivación real. El propio ejemplo de Fowler reemplaza `new Employee(name, "E")`, donde `"E"` es un código de tipo para ingeniero, con `createEngineer(name)`. En cuanto los llamadores usan la fábrica, el código de tipo queda escondido, y puedes seguir con [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/) sin que ningún llamador lo note. La fábrica es la costura que hace seguro el cambio más grande.

### En qué se diferencia de los patrones de creación

Este catálogo tiene varias entradas sobre la creación de objetos, y es fácil mezclarlas:

- **Esta refactorización** es un cambio pequeño y local: envolver un constructor en una función con un mejor nombre. Sin interfaces nuevas, sin jerarquía de creadores.
- **[Método de fábrica](../método-de-fábrica/)** es el patrón del Gang of Four en el que una superclase define un método de creación y las subclases lo sobrescriben para decidir qué clase concreta crear. Trata de la creación polimórfica mediante herencia. Una función de fábrica producida por esta refactorización no la sobrescribe nadie.
- **[Fábrica](../fábrica/)** nombra la idea general de un objeto o una función cuyo trabajo es crear otros objetos, incluido el sentido del diseño guiado por el dominio de una fábrica para agregados complejos.
- **[Fábrica abstracta](../fábrica-abstracta/)** proporciona una interfaz para crear familias de objetos relacionados, para que el código cliente pueda cambiar de familia de una vez.
- **[Constructor](../constructor/)** (el patrón builder) separa la construcción paso a paso de un objeto complejo de su representación final. Recurre a él cuando hay muchas partes opcionales, en lugar de unos cuantos tipos distintos con nombre.

Aplicar esta refactorización a menudo es el primer paso hacia uno de esos patrones, y a menudo el único paso que necesitas.

## Mecánica

1. **Crea una función de fábrica.** Su cuerpo llama al constructor con los mismos argumentos, o con valores fijos para los argumentos que ahora implica el nombre (por ejemplo, un código de tipo). Dale un nombre que diga lo que crea.
2. **Reemplaza cada llamada al constructor con una llamada a la función de fábrica.** Ejecuta las pruebas después de cada una, o después de cada lote de reemplazos mecánicos.
3. **Limita la visibilidad del constructor todo lo que puedas.** En TypeScript, márcalo como `private` si la fábrica es un método estático de la clase. Si la fábrica es una función de nivel superior en el mismo módulo, el compilador no puede hacer cumplir que solo ella llame a `new`, así que apóyate en no exportar el valor de la clase (exporta solo su tipo), en una regla de lint o en una convención de revisión de código.

La segunda edición de Fowler usa una función de nivel superior y señala que la restricción de visibilidad es difícil de expresar en JavaScript. En TypeScript, un método estático con un `private constructor` te da esa garantía gratis, a costa de que la fábrica viva en la clase. Las dos opciones son razonables; elige según si quieres el constructor sellado.

## Ejemplo

Un servicio de preparación de pedidos crea envíos. El constructor recibe un código de tipo de nivel de servicio y un indicador booleano, y acumuló una lista de reglas que los llamadores tienen que conocer.

```typescript
type ServiceLevel = "standard" | "express" | "freight";

export class Shipment {
  constructor(
    readonly orderId: string,
    readonly serviceLevel: ServiceLevel,
    readonly weightGrams: number,
    readonly requiresSignature: boolean,
  ) {}

  get carrierCode(): string {
    switch (this.serviceLevel) {
      case "standard": return "POST";
      case "express": return "AIR";
      case "freight": return "LTL";
    }
  }

  get promisedDays(): number {
    return this.serviceLevel === "express" ? 1 : this.serviceLevel === "standard" ? 5 : 10;
  }
}
```

Los llamadores reparten las reglas de negocio: los envíos exprés siempre requieren firma, la carga es solo para paquetes de más de 30 kilogramos, y nadie recuerda qué booleano significa qué.

```typescript
// checkout
const s1 = new Shipment(order.id, "express", parcel.weightGrams, true);

// warehouse bulk import
const s2 = new Shipment(row.orderId, "freight", row.weightGrams, false);

// customer service re-ship tool
const s3 = new Shipment(ticket.orderId, "standard", ticket.weightGrams, false);
```

**Paso 1: crea fábricas con nombre.** Pon en ellas las reglas que cada llamador repetía. Un constructor privado impide que alguien se salte esas reglas.

```typescript
export class Shipment {
  private constructor(
    readonly orderId: string,
    readonly serviceLevel: ServiceLevel,
    readonly weightGrams: number,
    readonly requiresSignature: boolean,
  ) {}

  static standard(orderId: string, weightGrams: number): Shipment {
    return new Shipment(orderId, "standard", weightGrams, false);
  }

  static express(orderId: string, weightGrams: number): Shipment {
    return new Shipment(orderId, "express", weightGrams, true);
  }

  static freight(orderId: string, weightGrams: number): Shipment {
    if (weightGrams < 30_000) {
      throw new RangeError(`Freight requires at least 30 kg, got ${weightGrams / 1000} kg`);
    }
    return new Shipment(orderId, "freight", weightGrams, false);
  }

  // carrierCode and promisedDays unchanged
}
```

**Paso 2: reemplaza las llamadas al constructor.** Las llamadas ahora se leen como el lenguaje del negocio.

```typescript
const s1 = Shipment.express(order.id, parcel.weightGrams);
const s2 = Shipment.freight(row.orderId, row.weightGrams);
const s3 = Shipment.standard(ticket.orderId, ticket.weightGrams);
```

**Paso 3: el constructor ya es privado,** así que cualquier `new Shipment(...)` que quede es un error de compilación.

Las fábricas abren puertas que el constructor mantenía cerradas. El importador masivo recibe el nivel de servicio como una cadena desde una hoja de cálculo, así que quiere una sola función que elija la fábrica correcta y informe las filas malas sin lanzar excepciones:

```typescript
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function shipmentFromRow(row: {
  orderId: string;
  serviceLevel: string;
  weightGrams: number;
}): Result<Shipment> {
  try {
    switch (row.serviceLevel) {
      case "standard": return { ok: true, value: Shipment.standard(row.orderId, row.weightGrams) };
      case "express": return { ok: true, value: Shipment.express(row.orderId, row.weightGrams) };
      case "freight": return { ok: true, value: Shipment.freight(row.orderId, row.weightGrams) };
      default: return { ok: false, error: `Unknown service level "${row.serviceLevel}"` };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

const results = importedRows.map(shipmentFromRow);
const failures = results.filter((r) => !r.ok);
```

Un constructor no podría haber devuelto un `Result`. Y después, cuando los envíos exprés necesiten campos extra para los datos aduaneros de la aerolínea de carga, puedes aplicar [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/) y hacer que `Shipment.express` devuelva un `ExpressShipment`. Ningún llamador cambia, porque ningún llamador nombró nunca la clase concreta.

Las funciones de fábrica también son valores simples, lo que ayuda dondequiera que se espera una función:

```typescript
const reshipFactories = { standard: Shipment.standard, express: Shipment.express } as const;
const make = reshipFactories[ticket.requestedLevel];
const reship = make(ticket.orderId, ticket.weightGrams);
```

Los métodos estáticos de este ejemplo no usan `this`, así que pasarlos sin enlazar es seguro.

## Cuándo usarlo

- **Cuando el constructor recibe un código de tipo o un indicador que los llamadores tienen que acertar.** Las fábricas con nombre como `express` y `freight` reemplazan el código con un significado. Ver [Eliminar argumento bandera](../eliminar-argumento-bandera/).
- **Cuando quieres devolver una subclase, o podrías quererlo después.** La fábrica es la costura para [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/) y para devolver distintas implementaciones de una interfaz.
- **Cuando la creación a veces debería reutilizar una instancia.** Guardar en caché, internar o devolver una constante compartida (como `Money.zero("USD")`) es imposible con `new`.
- **Cuando una entrada inválida debería producir un resultado en lugar de una excepción,** o cuando la validación debería ejecutarse antes de que exista cualquier objeto.
- **Cuando varias formas de crear un objeto reciben los mismos tipos de parámetros.** `Temperature.fromCelsius(21)` y `Temperature.fromFahrenheit(70)` no pueden ser los dos constructores con un solo número.
- **Cuando necesitas una función de creación como valor,** para la inyección de dependencias, tablas de configuración o código de orden superior.

## Cuándo no usarlo

- **Cuando la clase tiene una sola forma obvia de crearse.** `new Point(x, y)` es perfectamente claro. Un envoltorio `createPoint` añade un nombre sin añadir significado.
- **Cuando un framework tiene que instanciar la clase.** Los contenedores de inyección de dependencias, los ORM y los frameworks basados en decoradores a menudo llaman directamente a los constructores. Mantén el constructor accesible para ellos, y añade fábricas para el código de la aplicación si todavía las quieres.
- **Cuando se esperan subclases.** Un constructor `private` impide que las subclases llamen a `super(...)`. Usa `protected` si las subclases son parte del diseño.
- **Cuando el objeto tiene muchas partes opcionales.** Diez fábricas para diez combinaciones son peores que un solo [Constructor](../constructor/) (builder) o un solo objeto de opciones.
- **Cuando de verdad necesitas creación polimórfica.** Si distintos contextos tienen que crear distintas familias de objetos, una sola función de fábrica se va a convertir en una sentencia switch. Usa en su lugar [Método de fábrica](../método-de-fábrica/) o [Fábrica abstracta](../fábrica-abstracta/).

## Refactorización inversa

El catálogo de Fowler no tiene una inversa con nombre. Cuando una función de fábrica resulta no añadir nada (llama al constructor con los mismos argumentos y no tiene un mejor nombre), aplica [Integrar función](../integrar-función/) en sus llamadores y vuelve a hacer público el constructor.

## Patrones relacionados

- [Método de fábrica](../método-de-fábrica/): el patrón del Gang of Four para la creación mediante métodos que se pueden sobrescribir; esta refactorización a menudo es su primer paso.
- [Fábrica](../fábrica/): la idea más amplia de un objeto o una función creadora dedicada.
- [Fábrica abstracta](../fábrica-abstracta/): crear familias de objetos relacionados detrás de una interfaz.
- [Constructor](../constructor/): la mejor herramienta cuando la creación involucra muchas partes opcionales.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): la refactorización que esta habilita con más frecuencia.
- [Eliminar método de asignación](../eliminar-método-de-asignación/): mueve los valores a la construcción; las fábricas con nombre mantienen legibles los constructores resultantes.
- [Eliminar argumento bandera](../eliminar-argumento-bandera/): un código de tipo o un booleano que se pasa a un constructor es un argumento bandera, y las fábricas con nombre lo quitan.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): úsala para renombrar las fábricas en cuanto sus papeles se asienten.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 11, «Refactoring APIs», incluye Replace Constructor with Factory Function con el ejemplo de `createEngineer`. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Constructor with Factory Function», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceConstructorWithFactoryFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La original Replace Constructor with Factory Method.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Ítem 1, «Consider static factory methods instead of constructors».
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. «Replace Constructors with Creation Methods» y las refactorizaciones posteriores hacia Factory.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Factory Method y Abstract Factory.
- Alexander Shvets, «Replace Constructor with Factory Method», Refactoring.Guru. <https://refactoring.guru/replace-constructor-with-factory-method>
- Wikipedia, «Factory method pattern». <https://en.wikipedia.org/wiki/Factory_method_pattern>
