---
title: Fábrica
slug: fábrica
category: domain-driven-design
kind: pattern
summary: Un objeto o método cuyo único trabajo es crear un objeto de dominio complejo o un agregado completo en un estado válido, para que los clientes pidan lo que necesitan sin saber cómo se arma.
aliases:
  - Fábrica de dominio
  - Fábrica de agregados
  - Factory
  - Domain Factory
  - Aggregate Factory
tags:
  - domain-driven-design
  - object-creation
  - invariants
  - aggregates
related:
  - agregado
  - repositorio
  - método-de-fábrica
  - fábrica-abstracta
  - constructor
  - constructor-inteligente
  - objeto-de-valor
  - reemplazar-constructor-con-función-de-fábrica
---
# Fábrica

## Resumen

En el diseño guiado por el dominio, una fábrica encapsula la creación de un objeto complejo o de un agregado completo. El cliente declara su intención («crea un envío para este pedido») y recibe un objeto completo que ya cumple cada invariante. Los pasos de armado, la elección de las partes y las reglas que hacen válido el resultado se quedan dentro de la fábrica en lugar de filtrarse al código de aplicación.

## También conocido como

Fábrica de dominio (Domain Factory), fábrica de agregados (Aggregate Factory). Eric Evans usa el nombre simple «Factory» y señala que puede tomar la forma de un objeto independiente, de un método de fábrica en una raíz de agregado o de un método de fábrica en un objeto relacionado.

## Intención

Separar la responsabilidad de crear un objeto de dominio complejo de la responsabilidad de ser ese objeto, para que la construcción sea atómica, el resultado siempre sea válido y los clientes dependan de lo que se crea y no de cómo.

## Problema

Un sistema de almacén crea un `Shipment` por cada pedido. Un envío es un [Agregado](../agregado/): es dueño de paquetes, cada paquete tiene un límite de peso fijado por la empresa de mensajería, cada paquete recibe un número de rastreo y el destino debe ser una región que la empresa de mensajería atiende. La primera versión construye los envíos en el servicio de aplicación:

1. Crea un envío vacío.
2. Recorre las líneas del pedido, empezando un paquete nuevo cada vez que el peso excedería el límite.
3. Pide números de rastreo a la pasarela de la empresa de mensajería.
4. Comprueba el destino.
5. Guarda.

Los mismos pasos aparecen después en el flujo de devoluciones y en una herramienta de back office para dividir envíos. Una copia olvida el límite de peso. Otra guarda el envío antes de tener números de rastreo, así que por un momento la base de datos contiene un envío que viola las reglas de negocio, y un proceso de informes lo recoge. La clase `Shipment` expone setters para los paquetes y los números de rastreo, porque el código externo los necesitaba, así que nada impide más mal uso.

El constructor del agregado no puede arreglar esto por sí solo. Dividir las líneas en paquetes necesita las reglas de la empresa de mensajería, y los números de rastreo vienen de una pasarela, así que un constructor que hiciera todo eso arrastraría infraestructura y políticas dentro de la entidad.

## Contexto y fuerzas

- **Los agregados deben ser válidos desde que nacen.** Un [invariante](https://en.wikipedia.org/wiki/Class_invariant) que se cumple «después de llamar a estos cinco métodos en orden» no es un invariante. La creación debería ser un paso atómico que produzca un objeto válido o falle.
- **La lógica de creación puede ser más grande que el comportamiento del objeto.** Elegir las partes, aplicar las políticas y generar las identidades es una responsabilidad por sí misma.
- **Los clientes no deberían conocer los detalles internos.** Si el código de aplicación arma los paquetes, queda acoplado a la estructura interna del agregado, que se supone que el agregado oculta.
- **Los constructores son limitados.** En TypeScript un constructor no puede ser async, no puede tener un nombre descriptivo y siempre devuelve una instancia de su propia clase.
- **La reconstitución es distinta de la creación.** Cargar un envío guardado no debe volver a ejecutar las reglas de creación ni generar números de rastreo nuevos.
- **Más tipos, más indirección.** Una fábrica por clase añade archivos y nombres que pueden no aportar nada para los objetos simples.

## Solución

Mueve la creación a un elemento dedicado cuyo nombre y firma hablen el lenguaje ubicuo. Evans da tres formas:

- **Fábrica independiente**: un objeto aparte (a menudo en la capa de dominio, a veces con puertos hacia la infraestructura) que construye un agregado. Úsala cuando la creación necesita colaboradores o políticas que el agregado no debería conocer.
- **Método de fábrica en una raíz de agregado**: por ejemplo, `Order.place(...)` como método estático, o un método de instancia como `customer.openSupportTicket(...)` que crea un agregado nuevo usando datos de uno existente.
- **Método de fábrica en otro objeto**: cuando un agregado es el productor natural de otro, como un `Calendar` que programa una `CalendarEntry`.

Sea cual sea la forma, sigue estas reglas:

- La creación es atómica. La fábrica devuelve un agregado válido o lanza una excepción. Nunca devuelve algo construido a medias.
- El constructor propio del agregado pasa a ser privado o interno, así que la fábrica es la única entrada para las instancias nuevas.
- La fábrica hace cumplir los invariantes que abarcan todo el agregado. Cada parte (como un [Objeto de valor](../objeto-de-valor/)) sigue validándose a sí misma.
- La interfaz de la fábrica describe la intención del cliente y recibe tipos del dominio, no filas de base de datos.
- Reconstituir un agregado existente desde el almacenamiento es un camino aparte, que normalmente solo usa el [Repositorio](../repositorio/), y se salta las reglas del momento de creación como la generación de identidad.

Los participantes son el **cliente** (normalmente un servicio de aplicación), la **fábrica**, el **producto** (el agregado y sus partes) y cualquier **política o puerto** que la fábrica necesite, como un generador de identidades o una tabla de tarifas de la empresa de mensajería.

## Estructura

```mermaid
classDiagram
    class ShipmentFactory {
        +createFor(order, destination) Promise~Shipment~
    }
    class Shipment {
        -constructor()
        +static create(...)
        +static reconstitute(snapshot)
        +markDispatched()
    }
    class Parcel
    class CarrierPolicy {
        +maxParcelWeightGrams
        +serves(region)
    }
    class TrackingNumbers {
        <<interface>>
        +next(count)
    }
    ApplicationService --> ShipmentFactory : asks to create
    ShipmentFactory --> CarrierPolicy : applies
    ShipmentFactory --> TrackingNumbers : reserves
    ShipmentFactory --> Shipment : creates
    Shipment "1" *-- "1..*" Parcel
    ShipmentRepository --> Shipment : reconstitutes
```

El servicio de aplicación le entrega a la fábrica un pedido y un destino. La fábrica aplica la política de la empresa de mensajería, divide los artículos en paquetes, reserva los números de rastreo y pasa las partes terminadas a una función de creación en `Shipment` que comprueba los invariantes de todo el agregado. El repositorio usa un punto de entrada distinto, `reconstitute`, para reconstruir los envíos guardados sin volver a ejecutar la lógica de creación.

## Ejemplo

```typescript
// ---- Value objects and parts ----
export class Weight {
  private constructor(readonly grams: number) {}
  static ofGrams(grams: number): Weight {
    if (!Number.isInteger(grams) || grams <= 0) throw new Error(`Invalid weight: ${grams}`);
    return new Weight(grams);
  }
}

export interface ShippableItem { sku: string; quantity: number; unitWeight: Weight }
export interface Parcel { trackingNumber: string; items: ShippableItem[]; totalGrams: number }
export interface Address { line1: string; city: string; postalCode: string; region: string }

// ---- The aggregate: private constructor, two explicit entry points ----
export class Shipment {
  private constructor(
    readonly id: string,
    readonly orderId: string,
    readonly destination: Address,
    private readonly parcels: readonly Parcel[],
    private status: "pending" | "dispatched",
  ) {}

  /** Creation: checks aggregate-wide invariants. Used by factories. */
  static create(id: string, orderId: string, destination: Address, parcels: Parcel[]): Shipment {
    if (parcels.length === 0) throw new Error("A shipment needs at least one parcel");
    const tracking = new Set(parcels.map((p) => p.trackingNumber));
    if (tracking.size !== parcels.length) throw new Error("Tracking numbers must be unique");
    return new Shipment(id, orderId, destination, parcels, "pending");
  }

  /** Reconstitution: trusts stored data. Used only by the repository. */
  static reconstitute(snapshot: ShipmentSnapshot): Shipment {
    return new Shipment(snapshot.id, snapshot.orderId, snapshot.destination, snapshot.parcels, snapshot.status);
  }

  get parcelCount(): number { return this.parcels.length; }
  get trackingNumbers(): string[] { return this.parcels.map((p) => p.trackingNumber); }

  markDispatched(): void {
    if (this.status === "dispatched") throw new Error(`Shipment ${this.id} already dispatched`);
    this.status = "dispatched";
  }
}

export interface ShipmentSnapshot {
  id: string; orderId: string; destination: Address; parcels: Parcel[]; status: "pending" | "dispatched";
}
```

La fábrica independiente contiene la política de creación: qué reglas de la empresa de mensajería se aplican, cómo se dividen los artículos en paquetes y de dónde vienen las identidades.

```typescript
export interface CarrierPolicy {
  maxParcelGrams: number;
  servesRegion(region: string): boolean;
}
export interface TrackingNumberSource { reserve(count: number): Promise<string[]> }
export interface IdGenerator { next(): string }

export class UnserviceableDestinationError extends Error {}

export class ShipmentFactory {
  constructor(
    private readonly carrier: CarrierPolicy,
    private readonly tracking: TrackingNumberSource,
    private readonly ids: IdGenerator,
  ) {}

  async createFor(orderId: string, items: ShippableItem[], destination: Address): Promise<Shipment> {
    if (!this.carrier.servesRegion(destination.region)) {
      throw new UnserviceableDestinationError(`Carrier does not serve ${destination.region}`);
    }

    const groups = this.packIntoParcels(items);
    const numbers = await this.tracking.reserve(groups.length);
    const parcels = groups.map((group, i) => ({
      trackingNumber: numbers[i]!,
      items: group,
      totalGrams: group.reduce((sum, it) => sum + it.unitWeight.grams * it.quantity, 0),
    }));

    return Shipment.create(this.ids.next(), orderId, destination, parcels);
  }

  // First-fit packing, one unit at a time, so no parcel exceeds the carrier limit.
  private packIntoParcels(items: ShippableItem[]): ShippableItem[][] {
    const limit = this.carrier.maxParcelGrams;
    const parcels: { items: Map<string, ShippableItem>; grams: number }[] = [];

    for (const item of items) {
      if (item.unitWeight.grams > limit) throw new Error(`${item.sku} exceeds the parcel weight limit`);
      for (let unit = 0; unit < item.quantity; unit++) {
        let target = parcels.find((p) => p.grams + item.unitWeight.grams <= limit);
        if (!target) {
          target = { items: new Map(), grams: 0 };
          parcels.push(target);
        }
        const existing = target.items.get(item.sku);
        target.items.set(item.sku, { ...item, quantity: (existing?.quantity ?? 0) + 1 });
        target.grams += item.unitWeight.grams;
      }
    }
    return parcels.map((p) => [...p.items.values()]);
  }
}
```

El servicio de aplicación ahora declara su intención en una línea y nunca toca los paquetes ni los números de rastreo:

```typescript
declare const shipments: { save(shipment: Shipment): Promise<void> };

const factory = new ShipmentFactory(
  { maxParcelGrams: 20_000, servesRegion: (region) => ["US-CA", "US-OR", "US-WA"].includes(region) },
  { reserve: async (count) => Array.from({ length: count }, (_, i) => `1Z999AA1${String(i).padStart(8, "0")}`) },
  { next: () => crypto.randomUUID() },
);

const shipment = await factory.createFor(
  "order-7781",
  [
    { sku: "DESK-OAK", quantity: 1, unitWeight: Weight.ofGrams(18_000) },
    { sku: "LAMP-01", quantity: 2, unitWeight: Weight.ofGrams(1_500) },
  ],
  { line1: "100 Main St", city: "Portland", postalCode: "97201", region: "US-OR" },
);

await shipments.save(shipment);
console.log(shipment.parcelCount, shipment.trackingNumbers); // 2 parcels: the desk with one lamp, then the second lamp
```

Una prueba de la regla de empaquetado necesita solo la fábrica y dos fakes triviales. Una prueba de `Shipment.markDispatched` usa `Shipment.reconstitute` con una instantánea y nunca toca la fábrica.

## Cuándo usarlo

- Crear un agregado involucra varias partes, políticas o identidades generadas, y equivocarse en cualquiera lo deja inválido.
- Varios casos de uso o adaptadores necesitan la misma lógica de creación.
- La creación necesita colaboradores (fuentes de identidad, tablas de tarifas, datos de referencia) de los que el agregado mismo no debería depender.
- Un agregado se crea de forma natural a partir de otro, como cuando una persona cliente abre un ticket o un calendario programa una entrada. Usa un método de fábrica en el agregado existente.
- La construcción debe ser asíncrona o debe elegir entre varios tipos concretos, algo que un constructor de TypeScript no puede hacer.

## Cuándo no usarlo

- Para objetos simples cuyo constructor (o una función estática `create`) puede validar todos los invariantes solo con los argumentos. Basta un [Constructor inteligente](../constructor-inteligente/).
- Cuando la única motivación es evitar `new` por razones de estilo. Una fábrica que reenvía sus argumentos a un constructor es ruido.
- Para cargar objetos existentes desde el almacenamiento. Eso es reconstitución, el trabajo del [Repositorio](../repositorio/), y no debe volver a ejecutar la política de creación.
- Cuando la complejidad está en configurar muchas partes opcionales paso a paso, sobre todo en las pruebas. Un [Constructor](../constructor/) (Builder) o un constructor de datos de prueba encaja mejor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los agregados son válidos desde el momento en que existen | Añade un tipo y una indirección por cada agregado complejo |
| La política de creación tiene un solo hogar, nombrado en el lenguaje del dominio | Las reglas de creación pueden alejarse del agregado que protegen |
| Los clientes quedan desacoplados de la estructura interna del agregado | Necesita un constructor privado o convenciones de módulo para impedir que se la salten |
| La creación puede ser async y usar puertos de infraestructura | Es tentador que crezca hasta convertirse en un localizador de servicios de propósito general |
| La creación y la reconstitución quedan claramente separadas | Dos puntos de entrada que mantener consistentes a medida que evoluciona el agregado |

La tensión central es dónde vive un invariante. Las reglas sobre el agregado terminado (números de rastreo únicos, al menos un paquete) pertenecen al agregado, para que se cumplan sin importar quién lo cree. Las reglas sobre cómo elegir las partes (límites de la empresa de mensajería, estrategia de empaquetado) pertenecen a la fábrica, porque son política y no identidad. Cuando pones los invariantes del agregado solo en la fábrica, cualquier otro camino de creación puede saltárselos; cuando pones la política en el agregado, acumula dependencias que no debería tener. El ejemplo los divide en consecuencia: `Shipment.create` protege al agregado, `ShipmentFactory` aplica la política.

## Notas de implementación

- **Fábrica de DDD frente a las fábricas del Gang of Four.** El [Método de fábrica](../método-de-fábrica/) y la [Fábrica abstracta](../fábrica-abstracta/) tratan de dejar que las subclases o las familias decidan qué clase concreta instanciar, por flexibilidad y polimorfismo. La fábrica de DDD trata de la integridad de la creación compleja. Una fábrica de DDD puede usar esos patrones internamente, pero su propósito son agregados válidos, no productos intercambiables.
- **Fábrica frente a Builder.** Un [Constructor](../constructor/) (Builder) arma un objeto paso a paso bajo el control del cliente, y luego lo produce. Una fábrica de DDD recibe la intención del cliente en una sola llamada y decide ella misma los pasos.
- **Fábrica frente a Constructor inteligente.** Un [Constructor inteligente](../constructor-inteligente/) valida un solo valor a partir de sus entradas. Una fábrica coordina muchas partes y puede consultar políticas o puertos.
- **Ocultar el constructor.** El `private constructor` de TypeScript funciona cuando la función de creación es un método estático de la clase. Para las fábricas independientes, haz que la fábrica llame a un método estático `create` que comprueba los invariantes, como hace el ejemplo, o mantén el constructor interno a un módulo y exporta solo la fábrica.
- **Identidad.** Decide si la fábrica asigna la identidad (como aquí) o si el cliente pasa una. Las identidades generadas por el cliente ayudan a la idempotencia de los comandos reintentados.
- **Fallo.** Lanza un error de dominio específico o devuelve un tipo de resultado. Nunca devuelvas `null` ni un objeto rellenado a medias.
- **Refactorizar hacia una fábrica.** [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/) es el primer paso pequeño y mecánico; extraer una fábrica independiente suele seguir cuando la creación reúne colaboradores.

## Usos conocidos

- *Implementing Domain-Driven Design* de Vaughn Vernon muestra métodos de fábrica en las raíces de agregado en sus contextos de ejemplo, como un `Calendar` que programa instancias de `CalendarEntry` y un `Forum` que inicia una `Discussion`; el repositorio IDDD_Samples contiene el código.
- Los mapeadores objeto-relacional admiten la separación entre creación y reconstitución: Entity Framework Core puede enlazarse a constructores privados, y la especificación Jakarta Persistence (implementada por Hibernate) acepta un constructor protegido sin argumentos, así que el camino público de creación puede seguir siendo una fábrica.

## Patrones relacionados

- [Agregado](../agregado/): el producto habitual de una fábrica de DDD; la fábrica asegura que empiece su vida siendo consistente.
- [Repositorio](../repositorio/): se encarga de la otra mitad del ciclo de vida, guardar y reconstituir los agregados existentes.
- [Método de fábrica](../método-de-fábrica/): el patrón del Gang of Four para diferir a las subclases la elección de la clase concreta.
- [Fábrica abstracta](../fábrica-abstracta/): el patrón del Gang of Four para crear familias de objetos relacionados.
- [Constructor](../constructor/): construcción paso a paso bajo el control del cliente.
- [Constructor inteligente](../constructor-inteligente/): validación al construir para valores individuales, a menudo usada para las partes que arma una fábrica.
- [Objeto de valor](../objeto-de-valor/): las partes autovalidadas de la mayoría de los agregados.
- [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/): la refactorización que introduce una función de creación con nombre.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 6, «The Life Cycle of a Domain Object». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 11, «Factories». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La fuente de Factory Method, Abstract Factory y Builder.
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Muestra la construcción restringida de tipos de dominio en estilo funcional. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, «Replace Constructor with Factory Function».
- Wikipedia, «Factory (object-oriented programming)». <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
- Vaughn Vernon, IDDD_Samples, GitHub. <https://github.com/VaughnVernon/IDDD_Samples>
