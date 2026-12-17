---
title: Mixin
slug: mixin
category: object-oriented-design
kind: pattern
summary: Empaqueta una porción reutilizable de comportamiento como una clase parametrizada por su superclase, para que puedas agregarla a muchas clases sin relación sin una jerarquía de herencia profunda.
aliases:
  - Mix-in
  - Subclase abstracta
  - Mixin
  - Abstract subclass
tags:
  - inheritance
  - code-reuse
  - composition
  - typescript
related:
  - composición-sobre-herencia
  - decorador
  - delegación
  - método-plantilla
  - componente-de-orden-superior
  - principio-de-sustitución-de-liskov
  - objeto-de-extensión
  - legado-rechazado
---
# Mixin

## Resumen

Un mixin es un fragmento de clase: un paquete de campos y métodos que se escribe una vez y luego se combina con muchas clases base distintas. En TypeScript y JavaScript, un mixin normalmente es una función que recibe una clase y devuelve una subclase de ella con comportamiento adicional. Los mixins te permiten compartir capacidades transversales como marcas de tiempo, borrado lógico o registro de eventos entre clases sin relación, sin obligarlas a entrar en una sola jerarquía alta.

## También conocido como

Mix-in, y subclase abstracta (abstract subclass), el término que usaron Gilad Bracha y William Cook para una definición de subclase cuya superclase se deja abierta. Los lenguajes con soporte de primera clase llaman a la idea con otros nombres: los módulos de Ruby, las declaraciones `mixin` de Dart y las clases mixin de Python combinadas mediante [herencia múltiple](https://en.wikipedia.org/wiki/Multiple_inheritance).

## Intención

Definir un incremento reutilizable de comportamiento de forma independiente de cualquier superclase particular, y aplicarlo a las clases que lo necesiten, produciendo clases nuevas cuyo comportamiento es la composición de la base y los mixins. El artículo de Bracha y Cook de 1990 «Mixin-based Inheritance» mostró que este único mecanismo puede expresar los estilos de herencia de Smalltalk, Beta y CLOS. El nombre mismo viene del sistema [Flavors](https://en.wikipedia.org/wiki/Flavors_(programming_language)) del MIT, llamado así por los ingredientes (dulces, nueces) que se mezclan con el helado.

## Problema

Considera la capa de dominio de un sistema de gestión de pedidos. Tiene las clases `Order`, `Invoice`, `Customer` y `Shipment`. Varias capacidades las atraviesan:

- La mayoría de las entidades necesitan las marcas de tiempo `createdAt` y `updatedAt`, actualizadas en cada cambio.
- Las facturas y los clientes deben tener borrado lógico por razones de auditoría en lugar de eliminarse.
- Los pedidos y las facturas usan concurrencia optimista, así que llevan un número de versión que se verifica al guardar.
- Los pedidos, las facturas y los envíos registran eventos de dominio para el outbox.

La primera idea es una clase base, `Entity`, que hace las cuatro cosas. Ahora `Customer` hereda un número de versión que nunca usa y `Shipment` hereda un borrado lógico que no debe soportar, que es el olor [Legado rechazado](../legado-rechazado/). La segunda idea es una cadena: `TimestampedEntity`, luego `SoftDeletableEntity extends TimestampedEntity`, luego `VersionedEntity extends SoftDeletableEntity`. Eso funciona hasta que `Shipment` necesita versiones pero no borrado lógico, y de pronto el orden de la cadena está mal para alguien.

Copiar el código en cada clase es la tercera idea, y termina con cuatro implementaciones ligeramente distintas de `touch()`, una de las cuales olvida actualizar `updatedAt` al restaurar. Quieres cada capacidad escrita una vez y combinada libremente, por clase, con el compilador sabiendo todavía lo que puede hacer cada clase.

## Contexto y fuerzas

- **Las capacidades son ortogonales.** Las marcas de tiempo, el borrado lógico, las versiones y el registro de eventos no dependen unos de otros y aplican a distintos subconjuntos de clases.
- **La herencia simple es una camisa de fuerza.** TypeScript, Java y C# permiten una sola superclase, así que una jerarquía no puede expresar cada combinación.
- **Las capacidades necesitan acceso a `this`.** Leen y escriben los campos propios de la entidad y deben poder llamarse como métodos, así que las funciones auxiliares simples se sienten incómodas.
- **Los tipos deberían seguir siendo precisos.** Después de componer, `invoice.softDelete()` debería pasar la verificación de tipos y `shipment.softDelete()` no.
- **El orden de composición puede importar.** Cuando dos capacidades sobrescriben el mismo método, el resultado depende de cuál se aplique al final.
- **El acoplamiento oculto es un peligro conocido.** Los mixins que dependen en silencio de los campos o los nombres de métodos de otros se vuelven difíciles de cambiar.

## Solución

Escribe cada capacidad como una función de una clase base a una subclase que agrega la capacidad. Aplica las funciones en secuencia para construir la clase concreta. Como la superclase es un parámetro, el mismo mixin puede ir encima de cualquier base, y la [cadena de prototipos](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain) que resulta es una cadena lineal ordinaria.

Los participantes son:

- **Clase base**: la clase que se extiende, que aporta el comportamiento central del dominio.
- **Mixin**: una función `(Base) => class extends Base { ... }` que agrega campos y métodos. Puede declarar una restricción sobre lo que la base debe proporcionar.
- **Clase mezclada**: el resultado de aplicar uno o más mixins a una base. Los clientes la usan como cualquier otra clase.
- **Cliente**: el código que usa la clase mezclada, a menudo a través de una interfaz que describe una capacidad.

Un mixin difiere del [Decorador](../decorador/) en cuándo y dónde compone. Un decorador envuelve un objeto en tiempo de ejecución y le reenvía las llamadas; un mixin construye una clase nueva en tiempo de definición, y cada instancia de esa clase tiene el comportamiento. Difiere de la [Delegación](../delegación/) en que el comportamiento se vuelve parte del objeto mismo en lugar de vivir en un auxiliar al que el objeto reenvía. Muchos equipos tratan los mixins como el término medio entre la [Composición sobre herencia](../composición-sobre-herencia/) completa y la herencia clásica: todavía heredas, pero de piezas pequeñas y enfocadas que eliges por clase.

## Estructura

```mermaid
classDiagram
    class AggregateRoot {
        +id: string
    }
    class Timestamped {
        <<mixin>>
        +createdAt: Date
        +updatedAt: Date
        +touch()
    }
    class SoftDeletable {
        <<mixin>>
        +deletedAt: Date or null
        +softDelete()
        +restore()
    }
    class Versioned {
        <<mixin>>
        +version: number
        +assertVersion(expected)
    }
    class Invoice
    AggregateRoot <|-- Timestamped : applied to
    Timestamped <|-- SoftDeletable : applied to
    SoftDeletable <|-- Versioned : applied to
    Versioned <|-- Invoice
```

Cada mixin se dibuja como una clase porque, una vez aplicado, lo es: `Versioned(SoftDeletable(Timestamped(AggregateRoot)))` produce una cadena de tres subclases anónimas encima de `AggregateRoot`, e `Invoice` extiende la parte superior de la cadena. Una clase distinta, como `Shipment`, puede aplicar solo `Timestamped` y `Versioned` y obtener una cadena distinta y más corta construida con las mismas definiciones de mixins.

## Ejemplo

TypeScript soporta este estilo directamente: una expresión de clase puede extender un valor de tipo constructor. El tipo constructor del mixin debe usar un parámetro rest de `any[]`; es un requisito del lenguaje para las clases mixin, no un descuido.

```typescript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Constructor<T = object> = new (...args: any[]) => T;

function Timestamped<TBase extends Constructor>(Base: TBase) {
  return class extends Base {
    createdAt = new Date();
    updatedAt = new Date();

    touch(): void {
      this.updatedAt = new Date();
    }
  };
}

// A constrained mixin: it only applies to bases that already have touch().
function SoftDeletable<TBase extends Constructor<{ touch(): void }>>(Base: TBase) {
  return class extends Base {
    deletedAt: Date | null = null;

    get isDeleted(): boolean {
      return this.deletedAt !== null;
    }

    softDelete(): void {
      if (this.deletedAt) return;
      this.deletedAt = new Date();
      this.touch();
    }

    restore(): void {
      this.deletedAt = null;
      this.touch();
    }
  };
}

function Versioned<TBase extends Constructor>(Base: TBase) {
  return class extends Base {
    version = 1;

    assertVersion(expected: number): void {
      if (expected !== this.version) {
        throw new Error(`Stale write: expected version ${expected}, found ${this.version}`);
      }
    }

    bumpVersion(): void {
      this.version += 1;
    }
  };
}
```

Las clases de dominio eligen solo lo que necesitan. La clase base lleva lo que es cierto de cada agregado:

```typescript
class AggregateRoot {
  constructor(readonly id: string) {}
}

class Invoice extends Versioned(SoftDeletable(Timestamped(AggregateRoot))) {
  #lines: { sku: string; amountCents: number }[] = [];

  constructor(id: string, readonly customerId: string) {
    super(id);
  }

  addLine(sku: string, amountCents: number, expectedVersion: number): void {
    this.assertVersion(expectedVersion);
    if (this.isDeleted) throw new Error(`Invoice ${this.id} is deleted`);
    this.#lines.push({ sku, amountCents });
    this.bumpVersion();
    this.touch();
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.amountCents, 0);
  }
}

class Shipment extends Versioned(Timestamped(AggregateRoot)) {
  constructor(id: string, readonly carrier: string) {
    super(id);
  }
}

const invoice = new Invoice("inv-2041", "cust-77");
invoice.addLine("KETTLE-01", 4_999, 1);
invoice.softDelete();
console.log(invoice.totalCents, invoice.version, invoice.isDeleted); // 4999 2 true

const shipment = new Shipment("shp-9", "ground");
// shipment.softDelete(); // compile error: Property 'softDelete' does not exist
```

Los clientes a los que les importa una capacidad pueden depender de ella por tipo, sin conocer la clase concreta. `InstanceType<ReturnType<typeof SoftDeletable>>` es engorroso, así que una pequeña interfaz con nombre se lee mejor:

```typescript
interface SoftDeletableEntity {
  readonly id: string;
  readonly isDeleted: boolean;
  softDelete(): void;
}

function purgeRequest(entities: SoftDeletableEntity[]): string[] {
  for (const e of entities) e.softDelete();
  return entities.map((e) => e.id);
}

purgeRequest([invoice]); // OK, Invoice is structurally a SoftDeletableEntity
```

Fíjate en la restricción de `SoftDeletable`: aplicarlo directamente a `AggregateRoot` no compila, porque `AggregateRoot` no tiene `touch()`. La restricción convierte una dependencia oculta entre mixins en una dependencia verificada.

## Cuándo usarlo

- Varias clases sin relación necesitan la misma capacidad pequeña y autocontenida, y una clase base común se la impondría a clases que no deberían tenerla.
- La capacidad necesita vivir en el objeto, con acceso a `this`, porque quienes llaman la invocan como método o los frameworks la inspeccionan como propiedad.
- Quieres combinar capacidades por clase en distintos subconjuntos, cosa que una sola cadena de herencia no puede expresar.
- Tu lenguaje o framework tiene mixins o traits de primera clase (Ruby, Scala, Dart, Python), así que el idioma le resulta familiar al equipo.
- Estás construyendo un framework o una biblioteca donde los usuarios componen clases base a partir de capacidades documentadas.

## Cuándo no usarlo

- El comportamiento puede ser un objeto separado que la clase guarda y llama. La [Delegación](../delegación/) o la composición simple son más fáciles de probar y de razonar, y mantienen más pequeña la superficie pública de la clase.
- Los mixins dependen de los campos de otros o sobrescriben los mismos métodos. El acoplamiento oculto y el comportamiento que depende del orden son exactamente lo que hizo que React abandonara los mixins en favor de otros enfoques.
- Necesitas agregar comportamiento a objetos individuales en tiempo de ejecución. Eso es el [Decorador](../decorador/).
- En los componentes de React, prefiere los hooks o un [Componente de orden superior](../componente-de-orden-superior/); el propio equipo de React documentó por qué los mixins causaban problemas a escala.
- Bastaría una función que recibe la entidad como parámetro. Si `touch(entity)` es suficiente, una función de módulo es más simple que una fábrica de clases.
- La clase resultante se comparte a través de fronteras de paquetes con archivos de declaración. Las clases mixin anónimas complican los tipos emitidos, sobre todo con miembros privados o protegidos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada capacidad se escribe una vez y se reutiliza entre clases sin relación | El comportamiento se reparte entre varias definiciones, así que leer una clase significa leer sus mixins |
| Las clases toman exactamente las capacidades que necesitan | Los choques de nombres entre mixins se resuelven en silencio por el orden de aplicación |
| Los métodos mezclados tienen acceso completo a `this` y se llevan bien con los frameworks | Las cadenas de prototipos se alargan y las trazas de pila muestran clases anónimas |
| El compilador lleva la cuenta de qué capacidades tiene cada clase | Las firmas de tipos y los mensajes de error de los tipos mixin son difíciles de leer |
| Las restricciones pueden hacer explícitas las dependencias entre mixins | Sigue siendo herencia: el mixin y la clase comparten estado y pueden romperse mutuamente |

La tensión central está entre la comodidad y el acoplamiento. Un mixin sigue siendo herencia, así que comparte el estado y el espacio de nombres de la base; lo que arregla es la rigidez de una sola jerarquía, no el acoplamiento fuerte que trae la herencia. Los traits de Scala son un pariente cercano que usa la misma idea de linealización. Usa mixins para capacidades pequeñas, estables y ortogonales con pocos campos y nombres claros, y recurre a la composición en cuanto un mixin necesite coordinarse con otro mixin o le crezca un ciclo de vida complicado. Los traits en el sentido de Schärli y sus colegas, como los de Pharo y PHP, atacan algunos de estos problemas detectando los conflictos en lugar de resolverlos en silencio; ver [traits](https://en.wikipedia.org/wiki/Trait_(computer_programming)) para la comparación.

## Notas de implementación

- **Mantén los mixins pequeños y ortogonales.** Una capacidad, un puñado de miembros y ningún conocimiento de otros mixins excepto mediante restricciones declaradas.
- **Pon prefijos o espacios de nombres al estado interno.** Dos mixins con un campo `status` chocarán en silencio. Los campos privados de ECMAScript (`#field`) son por clase y lo evitan, a costa de ser invisibles para otros mixins y subclases.
- **Cuida los parámetros del constructor.** La firma rest `any[]` significa que el mixin no puede tipar los argumentos del constructor de la base. Evita los mixins con parámetros de constructor propios; inicializa los campos con valores predeterminados.
- **La emisión de declaraciones tiene límites.** Con `declaration: true`, las clases exportadas construidas con mixins que tienen miembros privados o protegidos pueden provocar errores, porque las expresiones de clase anónimas no se pueden describir en un archivo `.d.ts`. Mantén públicos los miembros de los mixins o mantén internas las clases mezcladas.
- **El orden de aplicación es parte del diseño.** Si dos mixins sobrescriben el mismo método y llaman a `super`, el más externo se ejecuta primero. Documenta el orden o, mejor, evita las sobrescrituras que se traslapan.
- **El manual de TypeScript también describe una alternativa.** Aplica los mixins copiando los miembros del prototipo a una clase declarada con interfaces coincidentes (fusión de declaraciones). Evita las fábricas de clases pero se salta parte de la verificación de tipos; prefiere el estilo de fábrica que se muestra aquí para el código nuevo.
- **Prueba los mixins sobre una base mínima.** Aplica cada mixin a una clase de prueba diminuta y verifica su comportamiento una vez, en lugar de volver a probarlo en cada entidad.

## Usos conocidos

- La biblioteca estándar de Ruby construye las colecciones sobre los módulos `Enumerable` y `Comparable`: una clase define `each` o `<=>`, incluye el módulo y gana docenas de métodos.
- El módulo `socketserver` de Python ofrece `ThreadingMixIn` y `ForkingMixIn`, que se combinan con las clases de servidor para elegir un modelo de concurrencia.
- Los traits de Scala y las declaraciones `mixin` de Dart hacen de la composición con mixins una característica del lenguaje con reglas de linealización definidas.
- El manual de TypeScript documenta el patrón de fábrica de clases usado en esta página como la forma recomendada de escribir mixins.
- La antigua API `createClass` de React soportaba mixins; más tarde el equipo de React publicó «Mixins Considered Harmful», explicando los problemas que vieron y las alternativas que recomendaban.

## Patrones relacionados

- [Composición sobre herencia](../composición-sobre-herencia/): los mixins suavizan la rigidez de la herencia simple, pero el principio a menudo apunta a la delegación.
- [Decorador](../decorador/): agrega comportamiento a un objeto en tiempo de ejecución envolviéndolo; un mixin agrega comportamiento a cada instancia de una clase en tiempo de definición.
- [Delegación](../delegación/): el comportamiento vive en un objeto separado al que la clase reenvía, en lugar de en la cadena de prototipos propia de la clase.
- [Método plantilla](../método-plantilla/): un mixin a menudo llama a un método gancho que la base debe proporcionar, como `SoftDeletable` llama a `touch()`.
- [Componente de orden superior](../componente-de-orden-superior/): el análogo en React de una fábrica de clases, que envuelve componentes en lugar de extender clases.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): una clase mezclada todavía debe respetar los contratos de su base, que los mixins que sobrescriben pueden romper en silencio.
- [Objeto de extensión](../objeto-de-extensión/): agrega interfaces a un objeto existente sin cambiar su clase, mientras que un mixin cambia la clase.
- [Legado rechazado](../legado-rechazado/): el olor que los mixins ayudan a evitar, cuando una clase base compartida les entrega a las subclases comportamiento que no quieren.

## Referencias y lecturas adicionales

- Gilad Bracha y William Cook, «Mixin-based Inheritance», en *Proceedings of OOPSLA/ECOOP '90*, ACM, 1990. El artículo que definió los mixins como subclases abstractas.
- David A. Moon, «Object-Oriented Programming with Flavors», en *Proceedings of OOPSLA '86*, ACM, 1986. El sistema donde se originaron los mixins.
- Manual de TypeScript, «Mixins». <https://www.typescriptlang.org/docs/handbook/mixins.html>
- Dan Abramov, «Mixins Considered Harmful», blog de React, 2016. <https://legacy.reactjs.org/blog/2016/07/13/mixins-considered-harmful.html>
- Documentación de Dart, «Mixins». <https://dart.dev/language/mixins>
- Documentación de Scala, «Class Composition with Mixins». <https://docs.scala-lang.org/tour/mixin-class-composition.html>
- Documentación de Python, «socketserver». <https://docs.python.org/3/library/socketserver.html>
- Wikipedia, «Mixin». <https://en.wikipedia.org/wiki/Mixin>
