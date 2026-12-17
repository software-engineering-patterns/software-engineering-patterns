---
title: Peso ligero
slug: peso-ligero
category: object-oriented-design
kind: pattern
summary: Comparte un objeto inmutable entre muchos usos, guardando dentro de él el estado que es igual en todas partes y pasando desde afuera el estado que difiere.
aliases:
  - Flyweight
  - Objeto ligero
tags:
  - gof
  - structural
  - performance
  - memory
related:
  - pool-de-objetos
  - objeto-inmutable
  - objeto-de-valor
  - singleton
  - compuesto
  - memoización
  - mapa-de-identidad
  - método-de-fábrica
---
# Peso ligero

## Resumen

El Peso ligero reduce el uso de memoria cuando un programa necesita una cantidad muy grande de objetos similares. Divides el estado de cada objeto en estado *intrínseco*, que es idéntico en muchos objetos y se puede compartir, y estado *extrínseco*, que es único para cada uso. Un peso ligero compartido e inmutable guarda la parte intrínseca; quien llama conserva la parte extrínseca y la pasa cuando llama al peso ligero. Una fábrica se asegura de que cada peso ligero distinto se cree una sola vez.

## Intención

Usar el uso compartido para soportar de manera eficiente grandes cantidades de objetos de grano fino. Los objetos son de grano fino (asientos, caracteres, mosaicos de mapa, partículas), las cantidades son grandes (de decenas de miles a millones) y compartir es seguro porque la parte compartida nunca cambia.

## Problema

Tu sitio de venta de entradas muestra un mapa interactivo de asientos para un estadio de 60,000 lugares. La primera versión creaba un objeto `Seat` por asiento, y cada uno llevaba todo lo necesario para dibujarlo y ponerle precio: nombre de la sección, etiqueta del nivel, precio, color de relleno, color del contorno, ruta del ícono, características de accesibilidad y un texto con la política de reembolso, además de su propia fila, número, posición y estado.

En un navegador de escritorio era lento. En teléfonos de gama media la pestaña se cerraba por usar demasiada memoria durante las grandes preventas, justo cuando más importaba. Una instantánea del heap mostró el problema: cada asiento tenía sus propias copias de cadenas y arreglos que eran idénticos para miles de asientos. Solo hay alrededor de una docena de tipos distintos de asiento (club, gradería baja, gradería alta, accesible, acompañante, vista restringida), y aun así la página guardaba 60,000 copias de sus descripciones. Las pausas de recolección de basura durante el desplazamiento hacían que el mapa se trabara.

Los datos por asiento que realmente difieren son pocos: posición, fila, número, qué tipo de asiento es y si está disponible. Todo lo demás se comparte, pero el modelo de objetos no lo sabe.

## Contexto y fuerzas

- **La cantidad de objetos es grande.** Decenas de miles de instancias o más, a menudo creadas de una vez.
- **La mayor parte del estado se repite.** Grandes partes de cada objeto son idénticas en muchas instancias.
- **El estado repetido se puede hacer inmutable.** Un estado compartido que cambia filtraría los cambios a cada usuario.
- **El estado único puede vivir en otro lugar.** Quien llama puede calcular o guardar la parte que difiere y pasarla.
- **La identidad no importa.** El código no depende de que cada asiento sea un objeto distinto con su propia identidad `===`.
- **La claridad tiene un precio.** Dividir el estado y pasar datos extrínsecos en cada llamada hace el código menos evidente que un objeto simple por cosa.

## Solución

Identifica el estado intrínseco que comparten muchos objetos y muévelo a una clase de peso ligero inmutable. Quita el estado extrínseco de esa clase y dale parámetros para él a los métodos del peso ligero. Dirige toda la creación a través de una fábrica de pesos ligeros que guarde en caché las instancias por su clave intrínseca, de modo que pedir dos veces el mismo tipo devuelva el mismo objeto. Los clientes guardan el estado extrínseco de forma compacta (a menudo en arreglos) junto con una referencia o un índice al peso ligero.

Los participantes son:

- **Peso ligero**: la interfaz cuyas operaciones aceptan estado extrínseco, por ejemplo `SeatType.draw(surface, x, y, status)`.
- **Peso ligero concreto**: un objeto inmutable que guarda estado intrínseco, como un `SeatType` para «Gradería baja, accesible».
- **Fábrica de pesos ligeros**: crea y guarda en caché los pesos ligeros por clave, aquí `SeatTypeRegistry`. Los clientes nunca llaman directamente al constructor.
- **Cliente**: guarda el estado extrínseco (fila, número, posición, estado) y la referencia al peso ligero, y aporta el estado extrínseco en cada llamada. Aquí, `SeatMap`.

Como los pesos ligeros se comparten, deben ser [objetos inmutables](../objeto-inmutable/). Esa es la única regla que no puedes doblar.

La misma idea de conservar una copia de cada valor distinto aparece con otros nombres: [internamiento de cadenas](https://en.wikipedia.org/wiki/String_interning) para las cadenas y [hash consing](https://en.wikipedia.org/wiki/Hash_consing) para las estructuras de datos en los lenguajes funcionales.

## Estructura

```mermaid
classDiagram
    class SeatMap {
        -xs: Float32Array
        -ys: Float32Array
        -typeIndex: Uint8Array
        -status: Uint8Array
        +render(surface)
        +quote(seatIds) number
    }
    class SeatTypeRegistry {
        -cache: Map~string, SeatType~
        +get(spec) SeatType
    }
    class SeatType {
        +tier: string
        +priceCents: number
        +fill: string
        +features: string[]
        +draw(surface, x, y, status)
        +label(section, row, seatNumber) string
    }
    SeatMap --> SeatTypeRegistry : asks for
    SeatTypeRegistry o--> "many" SeatType : caches
    SeatMap ..> SeatType : passes extrinsic state
```

`SeatMap` guarda 60,000 asientos como arreglos tipados paralelos de estado extrínseco más una pequeña tabla con un puñado de pesos ligeros `SeatType`. Para dibujar el asiento *i*, busca el peso ligero por índice y llama a `draw` con la posición y el estado de ese asiento. El registro garantiza que especificaciones iguales den la misma instancia de `SeatType`.

## Ejemplo

El peso ligero guarda solo estado intrínseco y está congelado para que nada pueda cambiarlo por accidente:

```typescript
interface Surface {
  fillCircle(x: number, y: number, radius: number, color: string): void;
  strokeCircle(x: number, y: number, radius: number, color: string): void;
}

enum SeatStatus { Available = 0, Held = 1, Sold = 2 }

interface SeatTypeSpec {
  tier: "club" | "lower" | "upper";
  priceCents: number;
  accessible: boolean;
  restrictedView: boolean;
}

class SeatType {
  readonly fill: string;
  readonly features: readonly string[];

  constructor(readonly tier: SeatTypeSpec["tier"], readonly priceCents: number, accessible: boolean, restrictedView: boolean) {
    this.fill = { club: "#7c3aed", lower: "#2563eb", upper: "#0891b2" }[tier];
    this.features = Object.freeze([
      ...(accessible ? ["wheelchair space", "companion seat adjacent"] : []),
      ...(restrictedView ? ["restricted view"] : []),
    ]);
    Object.freeze(this);
  }

  draw(surface: Surface, x: number, y: number, status: SeatStatus): void {
    const color = status === SeatStatus.Available ? this.fill : "#9ca3af";
    surface.fillCircle(x, y, 4, color);
    if (this.features.length > 0) surface.strokeCircle(x, y, 5, "#f59e0b");
  }

  label(section: string, row: number, seatNumber: number): string {
    const price = (this.priceCents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
    const extras = this.features.length ? `, ${this.features.join(", ")}` : "";
    return `Section ${section}, row ${row}, seat ${seatNumber}: ${price}${extras}`;
  }
}

class SeatTypeRegistry {
  private readonly cache = new Map<string, SeatType>();
  private readonly list: SeatType[] = [];

  /** Returns the shared instance and its small integer index. */
  get(spec: SeatTypeSpec): { type: SeatType; index: number } {
    const key = `${spec.tier}|${spec.priceCents}|${spec.accessible}|${spec.restrictedView}`;
    let type = this.cache.get(key);
    if (!type) {
      if (this.list.length === 255) throw new RangeError("too many seat types for a Uint8Array index");
      type = new SeatType(spec.tier, spec.priceCents, spec.accessible, spec.restrictedView);
      this.cache.set(key, type);
      this.list.push(type);
    }
    return { type, index: this.list.indexOf(type) };
  }

  byIndex(index: number): SeatType {
    const type = this.list[index];
    if (!type) throw new RangeError(`unknown seat type ${index}`);
    return type;
  }

  get size() { return this.list.length; }
}
```

El cliente guarda el estado extrínseco de forma compacta. Los arreglos tipados mantienen 60,000 asientos en unos cuantos búferes contiguos en lugar de 60,000 objetos en el heap:

```typescript
interface SeatRecord { section: string; row: number; seat: number; x: number; y: number; spec: SeatTypeSpec }

class SeatMap {
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly rows: Uint16Array;
  private readonly numbers: Uint16Array;
  private readonly typeIndex: Uint8Array;
  private readonly status: Uint8Array;
  private readonly sectionIndex: Uint16Array;
  private readonly sectionNames: string[] = []; // each distinct name stored once (interned)

  constructor(records: readonly SeatRecord[], private readonly types: SeatTypeRegistry) {
    const n = records.length;
    this.xs = new Float32Array(n);
    this.ys = new Float32Array(n);
    this.rows = new Uint16Array(n);
    this.numbers = new Uint16Array(n);
    this.typeIndex = new Uint8Array(n);
    this.status = new Uint8Array(n); // all Available
    this.sectionIndex = new Uint16Array(n);
    const sectionIds = new Map<string, number>();
    records.forEach((r, i) => {
      this.xs[i] = r.x;
      this.ys[i] = r.y;
      this.rows[i] = r.row;
      this.numbers[i] = r.seat;
      let sectionId = sectionIds.get(r.section);
      if (sectionId === undefined) {
        sectionId = this.sectionNames.push(r.section) - 1;
        sectionIds.set(r.section, sectionId);
      }
      this.sectionIndex[i] = sectionId;
      this.typeIndex[i] = types.get(r.spec).index;
    });
  }

  render(surface: Surface): void {
    for (let i = 0; i < this.xs.length; i++) {
      this.types.byIndex(this.typeIndex[i]!).draw(surface, this.xs[i]!, this.ys[i]!, this.status[i]! as SeatStatus);
    }
  }

  markSold(seatId: number): void { this.status[seatId] = SeatStatus.Sold; }

  tooltip(seatId: number): string {
    return this.types.byIndex(this.typeIndex[seatId]!).label(this.sectionNames[this.sectionIndex[seatId]!]!, this.rows[seatId]!, this.numbers[seatId]!);
  }

  quote(seatIds: readonly number[]): number {
    return seatIds.reduce((sum, id) => sum + this.types.byIndex(this.typeIndex[id]!).priceCents, 0);
  }
}
```

Uso: carga el recinto una vez y luego renderiza y calcula precios sin asignar memoria por asiento.

```typescript
const registry = new SeatTypeRegistry();

function* generateVenue(): Generator<SeatRecord> {
  for (let section = 101; section <= 140; section++) {
    for (let row = 1; row <= 30; row++) {
      for (let seat = 1; seat <= 50; seat++) {
        yield {
          section: String(section),
          row,
          seat,
          x: (section - 101) * 260 + seat * 5,
          y: row * 9,
          spec: { tier: row <= 10 ? "lower" : "upper", priceCents: row <= 10 ? 14_500 : 6_500, accessible: row === 1 && seat <= 4, restrictedView: seat > 47 },
        };
      }
    }
  }
}

const map = new SeatMap([...generateVenue()], registry);
console.log(registry.size); // a handful of shared SeatTypes for 60,000 seats
map.markSold(12);
console.log(map.tooltip(0)); // "Section 101, row 1, seat 1: $145.00, wheelchair space, companion seat adjacent"
console.log(map.quote([200, 201]));
```

Los tipos de asiento se crean una vez y los comparten todos los asientos que coinciden. Renderizar no asigna nada por asiento, lo que además elimina la mayor parte de la presión de recolección de basura al desplazarse.

## Cuándo usarlo

- Necesitas muchísimos objetos (decenas de miles o más) y la memoria o la recolección de basura es un problema medido, no una suposición.
- La mayor parte del estado de cada objeto se puede hacer extrínseca, dejando un número pequeño de combinaciones intrínsecas distintas.
- El estado compartido puede ser inmutable.
- Tu código no depende de la identidad de los objetos de grano fino.
- Dominios típicos: glifos en la composición de texto, mosaicos y sprites en mapas y juegos, asientos en mapas de recintos, celdas en hojas de cálculo, partículas, valores pequeños en caché como enteros encajonados o cadenas internadas.

## Cuándo no usarlo

- El número de objetos es modesto. Unos cuantos miles de objetos simples rara vez son un problema en los entornos de ejecución modernos, y la división hace el código más difícil de leer.
- El estado intrínseco no se comparte realmente: si casi cada objeto tiene una combinación única, la caché de la fábrica solo agrega sobrecarga.
- El estado compartido debe cambiar por objeto. El estado compartido mutable es una fábrica de errores; dale a cada objeto su propia copia.
- Necesitas reutilizar objetos costosos de un cliente a la vez (conexiones a bases de datos, búferes). Eso es un [Pool de objetos](../pool-de-objetos/): los objetos de un pool se prestan de forma exclusiva y pueden guardar estado mutable, mientras que los pesos ligeros se comparten simultáneamente y deben ser inmutables.
- Necesitas un objeto canónico por fila de la base de datos para que las actualizaciones se vean en todas partes. Eso es un [Mapa de identidad](../mapa-de-identidad/), que trata de consistencia y no de memoria.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Gran reducción de memoria y de asignaciones cuando se comparte mucho | El código es menos directo: el estado se divide y se pasa de un lado a otro |
| Menos objetos significa menos trabajo de recolección de basura | Quienes llaman deben guardar y aportar correctamente el estado extrínseco |
| Los objetos inmutables compartidos son seguros entre hilos por construcción | Las búsquedas y los parámetros extra cuestan algo de CPU por operación |
| Los cambios a la presentación compartida (el color de un nivel) actualizan todos los usos a la vez | La caché de la fábrica puede crecer sin límite si las claves no se controlan |
| Fomenta un almacenamiento compacto y orientado a datos del estado de cada elemento | Se pierde la identidad y el razonamiento al estilo `instanceof` sobre elementos individuales |

La tensión central está entre la memoria y la claridad. Un objeto simple por elemento es el modelo más fácil de leer y depurar; el Peso ligero lo cambia por un modelo donde un «elemento» es en parte un índice en arreglos y en parte un objeto compartido. Haz el cambio cuando un perfilador muestre el costo, mantén el peso ligero pequeño y congelado, y oculta la división detrás de una clase cliente (como `SeatMap`) para que el resto de la aplicación siga viendo operaciones simples.

## Notas de implementación

- **Mide primero.** Usa instantáneas del heap o perfiles de asignación para confirmar que domina el estado duplicado. Muchos problemas de memoria percibidos son fugas, no duplicación.
- **Congela los pesos ligeros.** En TypeScript, los campos `readonly` evitan escrituras accidentales en tiempo de compilación y `Object.freeze` lo impone en tiempo de ejecución. Un peso ligero con un campo mutable es una variable global compartida disfrazada.
- **Controla el espacio de claves.** Construye las claves de caché solo con los campos intrínsecos, y limita la caché cuando las claves vengan de la entrada del usuario. Una caché basada en `WeakRef` puede permitir que los pesos ligeros sin uso se recolecten.
- **Guarda el estado extrínseco como datos.** Los arreglos tipados paralelos (una «estructura de arreglos») encajan de forma natural y aprovechan bien las cachés de la CPU. Aquí es donde el Peso ligero se encuentra con el diseño orientado a datos.
- **Combínalo con el Compuesto con cuidado.** En un [Compuesto](../compuesto/) de hojas compartidas, una hoja no puede guardar su padre ni su posición, porque tiene muchos. Pasa ese contexto hacia abajo durante el recorrido.
- **Fábrica, no constructor.** Haz el constructor privado o interno al módulo para que toda la creación pase por la fábrica; de lo contrario, los duplicados vuelven a colarse. Ver [Método de fábrica](../método-de-fábrica/).
- **El Peso ligero no es un Singleton.** Un [Singleton](../singleton/) tiene exactamente una instancia de una clase; una fábrica de pesos ligeros tiene una instancia por clave distinta, posiblemente muchas por clase.
- **Relacionado con el Objeto de valor y la Memoización.** Los pesos ligeros suelen ser [Objetos de valor](../objeto-de-valor/) que además se comparten. Una fábrica de pesos ligeros se parece a la [Memoización](../memoización/) de un constructor, pero su objetivo es compartir memoria, no ahorrar cómputo.

## Usos conocidos

- El internamiento de cadenas: `String.intern()` de Java, los literales de cadena en la Java Virtual Machine y los identificadores en muchos entornos de ejecución de lenguajes comparten una copia de cada cadena distinta.
- `Integer.valueOf` de Java guarda en caché los valores encajonados al menos en el rango de -128 a 127, así que los enteros pequeños iguales comparten un objeto. CPython hace lo mismo con los enteros pequeños.
- El trabajo de Paul Calder y Mark Linton sobre glifos en el toolkit InterViews, que el libro Design Patterns cita como el origen del patrón: cada carácter de un documento es un objeto glifo compartido posicionado por su contexto.
- `JTable` de Swing usa un solo componente renderizador de celdas para pintar cada celda, pasando el valor y la posición de cada celda en cada llamada.
- Los motores de juegos y los renderizadores de mapas comparten una definición de mosaico o sprite entre muchas colocaciones; el renderizado instanciado en la GPU aplica la misma idea a la geometría.

## Patrones relacionados

- [Pool de objetos](../pool-de-objetos/): reutiliza objetos prestándolos uno a la vez; los pesos ligeros los comparten muchos a la vez y son inmutables.
- [Objeto inmutable](../objeto-inmutable/): una condición previa para compartir sin riesgo.
- [Objeto de valor](../objeto-de-valor/): los pesos ligeros suelen ser objetos de valor a los que se les agrega el uso compartido.
- [Singleton](../singleton/): una instancia por clase; una fábrica de pesos ligeros mantiene una instancia por clave.
- [Compuesto](../compuesto/): los pesos ligeros suelen aparecer como hojas compartidas en compuestos grandes.
- [Memoización](../memoización/): guarda en caché los resultados de un cómputo; una fábrica de pesos ligeros guarda instancias en caché para compartirlas.
- [Mapa de identidad](../mapa-de-identidad/): un objeto por identidad de base de datos por consistencia, no para ahorrar memoria.
- [Método de fábrica](../método-de-fábrica/): la forma habitual de dirigir la creación a través de la caché de pesos ligeros.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Flyweight, con glifos en un editor de documentos.
- Paul R. Calder y Mark A. Linton, «Glyphs: Flyweight Objects for User Interfaces», *Proceedings of the 3rd Annual ACM SIGGRAPH Symposium on User Interface Software and Technology (UIST)*, 1990.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Flyweight aparece en el apéndice de patrones restantes.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014. El capítulo «Flyweight» aplica el patrón a mosaicos de terreno y bosques. <https://gameprogrammingpatterns.com/flyweight.html>
- Oracle, documentación de la API de Java SE para `Integer.valueOf(int)`. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html>
- Refactoring.Guru, «Flyweight». <https://refactoring.guru/design-patterns/flyweight>
- Wikipedia, «Flyweight pattern». <https://en.wikipedia.org/wiki/Flyweight_pattern>
