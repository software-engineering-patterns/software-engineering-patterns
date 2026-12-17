---
title: Jerarquías de herencia paralelas
slug: jerarquías-de-herencia-paralelas
category: code-smells
kind: code-smell
summary: Dos jerarquías de clases que se reflejan entre sí, así que cada vez que agregas una subclase a una tienes que agregar una subclase correspondiente a la otra.
aliases:
  - Jerarquías espejo
  - Parallel Inheritance Hierarchies
  - Mirrored Hierarchies
tags:
  - object-oriented-design
  - inheritance
  - refactoring
  - coupling
related:
  - cirugía-de-escopeta
  - explosión-combinatoria
  - puente
  - visitante
  - fábrica-abstracta
  - mover-función
  - mover-campo
  - composición-sobre-herencia
---
# Jerarquías de herencia paralelas

## Resumen

Las jerarquías de herencia paralelas ocurren cuando dos [jerarquías de clases](https://en.wikipedia.org/wiki/Class_hierarchy) crecen al mismo paso: por cada `ParcelShipment` hay un `ParcelRateCalculator`, por cada `FreightShipment` un `FreightRateCalculator`. Martin Fowler y Kent Beck incluyeron el olor en la primera edición de *Refactoring* (1999) como un caso especial de la [Cirugía de escopeta](../cirugía-de-escopeta/): un cambio conceptual, un nuevo tipo de cosa, obliga a editar varias jerarquías a la vez. La cura habitual es hacer que una jerarquía haga referencia a la otra y luego mover comportamiento hasta que una de las dos desaparezca.

## Síntomas

- Agregar una subclase en una jerarquía siempre requiere agregar una subclase en otra. Olvidarlo falla en tiempo de ejecución, no en tiempo de compilación.
- Los nombres de clases en dos jerarquías comparten prefijos: `ParcelShipment`, `ParcelLabel`, `ParcelRateCalculator`. Fowler señala los prefijos que coinciden como la pista típica.
- Una fábrica o una búsqueda con una cadena de `instanceof` o un `switch` sobre el tipo que mapea cada clase de una jerarquía a su pareja en otra.
- Subclases de la segunda jerarquía que hacen un downcast de su argumento a la subclase correspondiente de la primera, porque solo funcionan con esa.
- Pull requests titulados "Agregar entrega el mismo día" que tocan cinco directorios y crean cinco archivos nuevos con el mismo prefijo.
- Un camino de producción que falla con "No rate calculator registered for SameDayShipment".

## Por qué perjudica

**Un concepto queda repartido en muchos lugares.** "Carga" es una sola idea de negocio, pero su comportamiento vive en tres clases en tres archivos. Para entender cómo funciona la carga tienes que encontrarlas todas, y para cambiarla tienes que cambiarlas todas de forma consistente.

**Agregar una variante es caro y propenso a errores.** El costo de un nuevo método de envío no es una clase; es una clase por jerarquía, más una entrada en cada mapeo. Esa es la clase de fricción que hace que los equipos se resistan a modelar bien los casos nuevos, así que la siguiente variante se mete a la fuerza en una clase existente con una bandera.

**El emparejamiento se impone por convención, no por el compilador.** Nada te impide crear `SameDayShipment` sin `SameDayRateCalculator`. La rama `default` de la fábrica lanza un error, y te enteras cuando le pasa a un cliente.

**Se cuelan los downcasts.** La calculadora de carga necesita campos específicos de carga (número de tarimas, rampa elevadora), así que recibe un `Shipment` general y lo convierte. Cada conversión es un lugar donde al sistema de tipos se le dijo que mirara para otro lado.

**Le sigue la duplicación.** La lógica compartida tiende a duplicarse entre las subclases paralelas, porque las jerarquías se organizan por tipo, y no hay un hogar natural para la lógica que abarca varios tipos dentro de la segunda jerarquía.

## Causas

- **Separar responsabilidades por tipo en lugar de por asunto.** Un equipo decide que el cálculo de tarifas y el etiquetado no deberían vivir en la clase de envío (a menudo por buenas razones), y luego recurre a la herencia para variarlos por tipo de envío.
- **Convenciones de un framework** que exigen una clase compañera por modelo, como un serializador, un validador o una vista por entidad.
- **Evitar un ciclo en las dependencias.** El módulo de envíos no debe depender de la biblioteca de impresión de etiquetas, así que el código de etiquetas va en un módulo separado, y una jerarquía separada se siente como la forma natural para él.
- **Crecimiento gradual.** La primera clase paralela fue una extracción razonable. La segunda y la tercera copiaron su forma.
- **La herencia como herramienta predeterminada para la variación**, donde bastaría la delegación o datos simples. Ver [Composición sobre herencia](../composición-sobre-herencia/).

## Ejemplo

Un servicio de logística soporta tres métodos de envío. Cada uno tiene una clase de envío, una calculadora de tarifas y un renderizador de etiquetas, conectados mediante verificaciones de tipo.

```typescript
abstract class Shipment {
  constructor(public readonly id: string, public readonly weightKg: number) {}
}
class ParcelShipment extends Shipment {}
class FreightShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly pallets: number, public readonly liftgate: boolean) {
    super(id, weightKg);
  }
}
class InternationalShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly destinationCountry: string) {
    super(id, weightKg);
  }
}

abstract class RateCalculator { abstract rateCents(s: Shipment): number }
class ParcelRateCalculator extends RateCalculator {
  rateCents(s: Shipment) { return 599 + Math.ceil(s.weightKg) * 110; }
}
class FreightRateCalculator extends RateCalculator {
  rateCents(s: Shipment) {
    const f = s as FreightShipment; // downcast
    return 12_000 * f.pallets + (f.liftgate ? 7_500 : 0);
  }
}
class InternationalRateCalculator extends RateCalculator {
  rateCents(s: Shipment) { return 2_499 + Math.ceil(s.weightKg) * 450; }
}

abstract class LabelRenderer { abstract render(s: Shipment): string }
class ParcelLabelRenderer extends LabelRenderer { render(s: Shipment) { return `PARCEL ${s.id}`; } }
class FreightLabelRenderer extends LabelRenderer {
  render(s: Shipment) { return `FREIGHT ${s.id} x${(s as FreightShipment).pallets} PALLETS`; }
}
class InternationalLabelRenderer extends LabelRenderer {
  render(s: Shipment) { return `INTL ${s.id} TO ${(s as InternationalShipment).destinationCountry}`; }
}

function rateCalculatorFor(s: Shipment): RateCalculator {
  if (s instanceof ParcelShipment) return new ParcelRateCalculator();
  if (s instanceof FreightShipment) return new FreightRateCalculator();
  if (s instanceof InternationalShipment) return new InternationalRateCalculator();
  throw new Error(`No rate calculator for ${s.constructor.name}`);
}
function labelRendererFor(s: Shipment): LabelRenderer {
  if (s instanceof ParcelShipment) return new ParcelLabelRenderer();
  if (s instanceof FreightShipment) return new FreightLabelRenderer();
  if (s instanceof InternationalShipment) return new InternationalLabelRenderer();
  throw new Error(`No label renderer for ${s.constructor.name}`);
}
```

Tres jerarquías, nueve clases, dos fábricas que se ramifican por tipo y tres downcasts. Fíjate en que `ParcelRateCalculator` e `InternationalRateCalculator` tienen la misma forma con números distintos; la jerarquía desanima a cualquiera a notarlo, porque cada una vive en su propia subclase de una base distinta. Agregar la entrega el mismo día significa cuatro clases nuevas y dos ediciones en las fábricas, y olvidar una compila sin problemas.

La estrategia que sugiere Fowler es hacer que las instancias de una jerarquía hagan referencia a las instancias de la otra, y luego usar [Mover función](../mover-función/) y [Mover campo](../mover-campo/) hasta que a la jerarquía que hace referencia no le quede nada. Aquí las calculadoras y los renderizadores no guardan estado y existen solo para variar el comportamiento por tipo de envío, así que su comportamiento se mueve a las clases de envío, donde ya viven los campos específicos:

```typescript
abstract class Shipment {
  constructor(public readonly id: string, public readonly weightKg: number) {}
  abstract rateCents(): number;
  abstract labelText(): string;
}

class ParcelShipment extends Shipment {
  rateCents() { return 599 + Math.ceil(this.weightKg) * 110; }
  labelText() { return `PARCEL ${this.id}`; }
}

class FreightShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly pallets: number, public readonly liftgate: boolean) {
    super(id, weightKg);
  }
  rateCents() { return 12_000 * this.pallets + (this.liftgate ? 7_500 : 0); }
  labelText() { return `FREIGHT ${this.id} x${this.pallets} PALLETS`; }
}

class InternationalShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly destinationCountry: string) {
    super(id, weightKg);
  }
  rateCents() { return 2_499 + Math.ceil(this.weightKg) * 450; }
  labelText() { return `INTL ${this.id} TO ${this.destinationCountry}`; }
}

// Usage
const batch: Shipment[] = [
  new ParcelShipment("shp_1", 1.4),
  new FreightShipment("shp_2", 640, 2, true),
  new InternationalShipment("shp_3", 3.2, "CA"),
];
for (const s of batch) console.log(s.labelText(), s.rateCents());
```

Ahora un método de envío nuevo es una sola clase, y el compilador se niega a construirla hasta que implemente `rateCents` y `labelText`. Las conversiones y las fábricas desaparecieron.

Ese movimiento es correcto cuando el comportamiento pertenece a los datos. A veces no es así: el renderizado de etiquetas podría ser un asunto de presentación de otro equipo, y meterlo en la clase de dominio mezclaría capas. En ese caso mantén separados los asuntos, pero reemplaza la jerarquía de clases paralela con algo que verifique el compilador. En TypeScript, una unión discriminada más un `Record` con llave por el discriminante lo hace con elegancia:

```typescript
type ShipmentData =
  | { kind: "parcel"; id: string; weightKg: number }
  | { kind: "freight"; id: string; weightKg: number; pallets: number; liftgate: boolean }
  | { kind: "international"; id: string; weightKg: number; destinationCountry: string };

type Renderers = { [K in ShipmentData["kind"]]: (s: Extract<ShipmentData, { kind: K }>) => string };

const labelRenderers: Renderers = {
  parcel: (s) => `PARCEL ${s.id}`,
  freight: (s) => `FREIGHT ${s.id} x${s.pallets} PALLETS`,
  international: (s) => `INTL ${s.id} TO ${s.destinationCountry}`,
};

function renderLabel(s: ShipmentData): string {
  // TypeScript cannot correlate s.kind with s here, so one local cast is needed.
  const render = labelRenderers[s.kind] as (x: ShipmentData) => string;
  return render(s);
}

console.log(renderLabel({ kind: "freight", id: "shp_2", weightKg: 640, pallets: 2, liftgate: true }));
```

Las dos "jerarquías" siguen existiendo, pero como un tipo y una tabla. Agregar `"same-day"` a la unión hace que `labelRenderers` no compile hasta que se agregue un renderizador, y cada renderizador recibe el tipo preciso sin downcast. El patrón [Visitante](../visitante/) logra la misma verificación en tiempo de compilación en un diseño basado en clases.

¿Cómo decides entre las dos curas? Pregunta hacia dónde fluye el cambio. Si los métodos de envío nuevos llegan seguido y las operaciones nuevas rara vez, pon las operaciones en las clases de envío: agregar un tipo es entonces una sola clase. Si las operaciones nuevas (formularios de aduanas, estimaciones de carbono, cotizaciones de seguro) llegan seguido y los tipos nuevos rara vez, mantén las operaciones en tablas o visitantes separados: agregar una operación es entonces una sola tabla. Este compromiso se conoce como el [problema de la expresión](https://en.wikipedia.org/wiki/Expression_problem), y las jerarquías paralelas son lo que obtienes cuando pagas el costo de las dos direcciones sin la verificación en tiempo de compilación de ninguna.

## Refactorizaciones que ayudan

- [Mover función](../mover-función/) y [Mover campo](../mover-campo/): los movimientos centrales de la estrategia de Fowler, que pasan comportamiento de la jerarquía que hace referencia a la referenciada hasta que la primera queda vacía.
- [Colapsar jerarquía](../colapsar-jerarquía/): cuando las subclases de una jerarquía difieren tan poco que basta una sola clase con datos.
- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/): cuando la variación tiene que vivir fuera de la clase principal pero debería guardarse como un campo en lugar de buscarse por tipo.
- [Eliminar subclase](../eliminar-subclase/): cuando las subclases de una jerarquía existen solo para cargar unas cuantas constantes, reemplázalas con campos. Su inversa, [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/), a menudo es como nació la primera jerarquía.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): para quitar las fábricas que se ramifican por tipo una vez que el comportamiento se movió.

## Cuándo usarlo

Dos jerarquías espejo pueden ser un diseño deliberado:

- **Fronteras entre capas.** Las clases de dominio y sus mapeadores de persistencia, o las clases de dominio y sus componentes de vista, a menudo se mantienen separadas a propósito. Conserva la separación, pero impón el emparejamiento en tiempo de compilación con un registro tipado o un [Visitante](../visitante/).
- **Familias de objetos relacionados** que se crean juntos, donde una [Fábrica abstracta](../fábrica-abstracta/) hace explícito el emparejamiento: un `PostgresConnection` va con un `PostgresDialect`.
- **Dos dimensiones que varían de forma independiente.** Ese es el patrón [Puente](../puente/), y es lo opuesto a este olor: el puente mantiene dos jerarquías justo para que no tengan que crecer al mismo paso. Si cada abstracción necesita exactamente una implementación correspondiente, no tienes un puente.
- **Clases de prueba que reflejan las clases de producción**, un archivo de pruebas por clase, lo cual es una convención más que una dependencia de diseño.

## Cuándo no usarlo

Corrige el olor cuando:

- Cada variante nueva requiere una subclase correspondiente en otro lado, y el emparejamiento es uno a uno.
- La segunda jerarquía hace downcasts para alcanzar los campos de la primera.
- Las fábricas mapean tipos a sus parejas con cadenas de `instanceof` o búsquedas por cadena que pueden fallar en tiempo de ejecución.
- Las clases de la segunda jerarquía no guardan estado y existen solo para variar el comportamiento por tipo.
- Una clase pareja faltante ya causó un error en producción.

## Patrones relacionados

- [Cirugía de escopeta](../cirugía-de-escopeta/): el olor general de un cambio que toca muchos lugares. Las jerarquías paralelas son el caso donde los lugares son subclases.
- [Explosión combinatoria](../explosión-combinatoria/): una multiplicación distinta. Las jerarquías paralelas agregan clases en pares (N más N); la explosión combinatoria las multiplica (N por M), una clase por combinación.
- [Puente](../puente/): una división deliberada en dos jerarquías independientes; útil cuando las dimensiones varían de forma independiente, cosa que las jerarquías paralelas no hacen.
- [Visitante](../visitante/): una forma aprobada y verificada por el compilador de mantener una jerarquía de operaciones separada de una jerarquía de elementos.
- [Fábrica abstracta](../fábrica-abstracta/): hace explícitos los emparejamientos intencionales.
- [Composición sobre herencia](../composición-sobre-herencia/): la delegación a menudo quita la necesidad de una segunda jerarquía.
- [Mover función](../mover-función/) y [Mover campo](../mover-campo/): las refactorizaciones que recomienda Fowler.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición, Addison-Wesley, 1999, capítulo 3, "Bad Smells in Code" (con Kent Beck). La descripción original del olor.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Describe Move Function, Move Field y Replace Subclass with Delegate. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Describe Bridge, Visitor y Abstract Factory.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Refactoring.Guru, "Parallel Inheritance Hierarchies". <https://refactoring.guru/smells/parallel-inheritance-hierarchies>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
- Wikipedia, "Bridge pattern". <https://en.wikipedia.org/wiki/Bridge_pattern>
