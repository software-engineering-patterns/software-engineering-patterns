---
title: Objeto tipo
slug: objeto-tipo
category: object-oriented-design
kind: pattern
summary: Modela las clases de una cosa como instancias de una clase "tipo" en lugar de como subclases, para que se puedan definir tipos nuevos como datos en tiempo de ejecución sin escribir ni desplegar código.
aliases:
  - Descriptor de artículo
  - Metaobjeto
  - Type Object
  - Item Descriptor
  - Metaobject
tags:
  - data-driven
  - modeling
  - extensibility
  - runtime-configuration
related:
  - peso-ligero
  - prototipo
  - estrategia
  - modelo-entidad-atributo-valor
  - reemplazar-código-de-tipo-con-subclases
  - mapeo-de-metadatos
  - motor-de-reglas
  - composición-sobre-herencia
---
# Objeto tipo

## Resumen

El Objeto tipo reemplaza una jerarquía de subclases con dos clases: una para las cosas mismas y otra para sus tipos. Cada cosa guarda una referencia a su objeto tipo, que lleva los datos y el comportamiento que comparten todas las cosas de ese tipo. Como ahora los tipos son objetos, puedes cargarlos desde una base de datos o un archivo y agregar un tipo nuevo sin cambiar código ni desplegar.

## También conocido como

Descriptor de artículo (Item Descriptor) y, en un sentido amplio, Metaobjeto (Metaobject). Ralph Johnson y Bobby Woolf describieron el patrón en *Pattern Languages of Program Design 3*; *Game Programming Patterns* de Robert Nystrom lo popularizó en el desarrollo de juegos, donde un objeto «raza» define lo que tienen en común todos los monstruos de esa raza.

## Intención

Permitir que una aplicación cree nuevas categorías de objetos en tiempo de ejecución representando cada categoría como una instancia de una clase tipo, y hacer que cada objeto delegue en su tipo las propiedades y el comportamiento que comparte toda la categoría.

## Problema

Tu tienda en línea empezó con tres tipos de producto, así que los desarrolladores los modelaron como clases:

```typescript
abstract class Product { abstract taxCode(): string; abstract returnWindowDays(): number }
class Book extends Product { /* taxCode "BOOK", 30 days, needs ISBN */ }
class Electronics extends Product { /* taxCode "GENERAL", 15 days, needs warranty months */ }
class Grocery extends Product { /* taxCode "FOOD", no returns, needs expiry date */ }
```

Luego el equipo de comercialización quiso vino (verificación de edad, otro código de impuestos, sin devoluciones), luego tarjetas de regalo (sin envío, sin impuesto al comprarlas), luego muebles (clase de envío por flete, devoluciones a 60 días, opción de montaje), luego «electrónica, reacondicionada» con una garantía más corta. Cada tipo nuevo es una subclase nueva, una revisión de código, una publicación y una migración coordinada del catálogo. El equipo de comercialización tiene cuarenta categorías más en una hoja de cálculo. Mientras tanto, las subclases difieren casi por completo en *datos* (un código de impuestos, una ventana de devolución, una lista de atributos obligatorios, una clase de envío), y las pocas diferencias de comportamiento son variaciones de las mismas reglas con parámetros distintos.

La jerarquía de clases se volvió un archivo de configuración que solo los desarrolladores pueden editar.

## Contexto y fuerzas

- **El número de tipos es grande y crece.** Los tipos nuevos llegan al ritmo del negocio, no al ritmo de las publicaciones.
- **Los tipos difieren sobre todo en datos.** Varían los códigos de impuestos, los límites, las duraciones, los campos obligatorios y los ajustes de presentación; los algoritmos que los usan no.
- **Los tipos les pertenecen a personas que no desarrollan.** Quienes comercializan, diseñan juegos u operan deberían poder agregarlos y ajustarlos.
- **Muchas instancias comparten cada tipo.** Miles de productos son «Libros»; guardar una sola vez los datos compartidos ahorra espacio y los mantiene consistentes.
- **El compilador es una red de seguridad a la que renunciarías.** Las subclases tienen verificación de tipos; los tipos definidos por datos deben validarse en tiempo de ejecución.
- **Algunos tipos realmente se comportan distinto.** Un modelo de datos solo puede expresar el comportamiento que anticipaste como parámetros configurables.

## Solución

Divide el concepto en dos clases:

- **Clase del objeto tipo** (`ProductType`, `Breed`, `AccountType`): cada instancia representa un tipo y guarda todo lo que comparten sus miembros, como el código de impuestos, la política de devoluciones y el esquema de atributos. A menudo también actúa como fábrica de sus instancias.
- **Clase del objeto tipado** (`Product`, `Monster`, `Account`): cada instancia representa una cosa y guarda una referencia a su objeto tipo más sus propios datos por instancia.

Los objetos tipados delegan en su tipo las preguntas a nivel de tipo: `product.returnWindowDays()` devuelve `this.type.returnWindowDays`. Los tipos nuevos se crean construyendo objetos tipo nuevos, normalmente a partir de filas de una base de datos o entradas de un archivo JSON.

Dos extensiones comunes hacen práctico el patrón. Primero, la **herencia de tipos**: un objeto tipo puede tener un tipo padre y heredar cualquier valor que no sobrescriba, así que «Electrónica reacondicionada» solo declara lo que difiere de «Electrónica». Segundo, la **selección de comportamiento**: donde los tipos sí necesitan comportamientos distintos, el objeto tipo guarda una clave que selecciona una [Estrategia](../estrategia/), para que los datos puedan elegir entre comportamientos que aporta el código.

Esto es [Composición sobre herencia](../composición-sobre-herencia/) aplicada a la clasificación. En lugar de «un Libro *es un* Producto», dices «este producto *tiene un* tipo, y su tipo es Libro».

## Estructura

```mermaid
classDiagram
    class ProductType {
        +id: string
        +name: string
        +parent: ProductType
        +taxCode: string
        +returnWindowDays: number
        +attributes: AttributeSpec[]
        +createProduct(sku, attrs) Product
    }
    class Product {
        +sku: string
        +type: ProductType
        +attributes: Record
        +returnWindowDays() number
    }
    class ProductTypeCatalog {
        +load(rows)
        +get(id) ProductType
    }
    Product --> ProductType : type
    ProductType --> ProductType : parent
    ProductTypeCatalog o-- ProductType : owns
```

Un `ProductTypeCatalog` carga las definiciones de tipos desde el almacenamiento y enlaza cada una con su padre. Un `ProductType` crea instancias de `Product` después de validar sus atributos contra su esquema. Cada `Product` responde las preguntas a nivel de tipo preguntándole a su tipo, que sube hasta su padre cuando no tiene un valor propio.

## Ejemplo

Las definiciones de tipos llegan como datos. En producción vendrían de una tabla que el equipo de comercialización edita en una pantalla de administración.

```typescript
type AttributeKind = "string" | "number" | "date";

interface AttributeSpec { name: string; kind: AttributeKind; required: boolean }

interface ProductTypeRow {
  id: string;
  name: string;
  parentId?: string;
  taxCode?: string;
  returnWindowDays?: number;
  shippingClass?: "parcel" | "freight" | "digital";
  ageRestricted?: boolean;
  attributes?: AttributeSpec[];
}

const rows: ProductTypeRow[] = [
  { id: "physical", name: "Physical goods", taxCode: "GENERAL", returnWindowDays: 30, shippingClass: "parcel", ageRestricted: false, attributes: [] },
  { id: "electronics", name: "Electronics", parentId: "physical", returnWindowDays: 15,
    attributes: [{ name: "warrantyMonths", kind: "number", required: true }] },
  { id: "electronics-refurb", name: "Refurbished electronics", parentId: "electronics",
    attributes: [{ name: "conditionGrade", kind: "string", required: true }] },
  { id: "wine", name: "Wine", parentId: "physical", taxCode: "ALCOHOL", returnWindowDays: 0, ageRestricted: true,
    attributes: [{ name: "vintage", kind: "number", required: false }] },
  { id: "gift-card", name: "Gift card", taxCode: "EXEMPT", returnWindowDays: 0, shippingClass: "digital", ageRestricted: false },
];
```

El objeto tipo resuelve los valores heredados a través de su padre, valida los atributos y actúa como fábrica de los productos de su tipo:

```typescript
type Attrs = Record<string, string | number>;

export class ProductType {
  constructor(private readonly row: ProductTypeRow, readonly parent?: ProductType) {}

  get id() { return this.row.id; }
  get name() { return this.row.name; }

  #inherit<K extends keyof ProductTypeRow>(key: K): NonNullable<ProductTypeRow[K]> {
    const own = this.row[key];
    if (own !== undefined) return own as NonNullable<ProductTypeRow[K]>;
    if (this.parent) return this.parent.#inherit(key);
    throw new Error(`Product type ${this.id} has no ${String(key)}`);
  }

  get taxCode() { return this.#inherit("taxCode"); }
  get returnWindowDays() { return this.#inherit("returnWindowDays"); }
  get shippingClass() { return this.#inherit("shippingClass"); }
  get ageRestricted() { return this.#inherit("ageRestricted"); }

  // Attribute specs accumulate down the hierarchy.
  get attributes(): AttributeSpec[] {
    return [...(this.parent?.attributes ?? []), ...(this.row.attributes ?? [])];
  }

  isA(ancestorId: string): boolean {
    return this.id === ancestorId || (this.parent?.isA(ancestorId) ?? false);
  }

  createProduct(sku: string, title: string, priceCents: number, attrs: Attrs): Product {
    for (const spec of this.attributes) {
      const value = attrs[spec.name];
      if (value === undefined) {
        if (spec.required) throw new Error(`${this.name} requires attribute "${spec.name}"`);
        continue;
      }
      const ok = spec.kind === "number" ? typeof value === "number" : typeof value === "string";
      if (!ok) throw new Error(`Attribute "${spec.name}" must be a ${spec.kind}`);
    }
    return new Product(sku, title, priceCents, this, attrs);
  }
}

export class Product {
  constructor(
    readonly sku: string,
    readonly title: string,
    readonly priceCents: number,
    readonly type: ProductType,
    readonly attributes: Readonly<Attrs>,
  ) {}

  canReturn(daysSincePurchase: number): boolean {
    return daysSincePurchase <= this.type.returnWindowDays;
  }

  needsAgeCheck(): boolean {
    return this.type.ageRestricted;
  }
}
```

Un catálogo construye los tipos una vez y enlaza los padres, rechazando ciclos y padres desconocidos al cargar en lugar de en el checkout:

```typescript
export class ProductTypeCatalog {
  readonly #types = new Map<string, ProductType>();

  constructor(rows: readonly ProductTypeRow[]) {
    const byId = new Map(rows.map((r) => [r.id, r]));
    const build = (id: string, seen: Set<string>): ProductType => {
      const existing = this.#types.get(id);
      if (existing) return existing;
      const row = byId.get(id);
      if (!row) throw new Error(`Unknown product type ${id}`);
      if (seen.has(id)) throw new Error(`Cycle in product types at ${id}`);
      seen.add(id);
      const parent = row.parentId ? build(row.parentId, seen) : undefined;
      const type = new ProductType(row, parent);
      this.#types.set(id, type);
      return type;
    };
    for (const row of rows) build(row.id, new Set());
  }

  get(id: string): ProductType {
    const type = this.#types.get(id);
    if (!type) throw new Error(`Unknown product type ${id}`);
    return type;
  }
}

const catalog = new ProductTypeCatalog(rows);

const laptop = catalog.get("electronics-refurb").createProduct(
  "LAP-REF-0042", "14-inch laptop, refurbished", 54_900,
  { warrantyMonths: 6, conditionGrade: "A" },
);
console.log(laptop.type.taxCode);         // "GENERAL", inherited from physical
console.log(laptop.canReturn(20));        // false: 15-day window from electronics
console.log(laptop.type.isA("physical")); // true

const rioja = catalog.get("wine").createProduct("WINE-RIO-2019", "Rioja Reserva 2019", 2_400, { vintage: 2019 });
console.log(rioja.needsAgeCheck());       // true
```

Agregar «Muebles» con envío por flete y una ventana de devolución de 60 días ahora es una fila nueva, no una clase nueva. Lo que todavía requiere código es un *comportamiento* genuinamente nuevo, por ejemplo un paso de programación de montaje específico de muebles. Para eso, agrega a la fila una clave opcional `fulfillmentStrategy` y mapéala en el código a una [Estrategia](../estrategia/), para que los datos elijan entre comportamientos que quienes desarrollan escribieron y probaron.

## Cuándo usarlo

- Tienes muchos tipos de una cosa y difieren principalmente en datos: límites, tarifas, duraciones, banderas, campos obligatorios.
- Los tipos nuevos deben agregarse o ajustarse sin publicar código, por personas que no desarrollan.
- Los tipos forman una jerarquía natural donde la mayoría de los valores se heredan y unos cuantos se sobrescriben.
- Muchas instancias comparten cada tipo, y quieres que esos datos compartidos se guarden y cambien en un solo lugar.
- Estás construyendo un juego, un catálogo, una herramienta de flujo de trabajo o un sistema de productos de seguros o bancarios donde quienes diseñan o analizan configuran «productos» o «razas».

## Cuándo no usarlo

- Hay pocos tipos y rara vez cambian. Las subclases, o una unión discriminada con un `switch`, conservan la verificación en tiempo de compilación y son más fáciles de leer; ver [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/).
- Los tipos difieren principalmente en *comportamiento*, no en datos. Los datos no pueden expresar algoritmos nuevos arbitrarios; terminarás construyendo un intérprete. Usa subclases o una [Estrategia](../estrategia/), o si las reglas de verdad deben ser configurables, un [Motor de reglas](../motor-de-reglas/) deliberado.
- Cada instancia, no cada tipo, necesita atributos arbitrarios. Ese es un problema del [Modelo entidad-atributo-valor](../modelo-entidad-atributo-valor/), con sus propios costes.
- Quieres objetos nuevos copiando un ejemplo configurado. Eso es el [Prototipo](../prototipo/), que clona una instancia en lugar de referirse a un tipo compartido.
- El objetivo es solo ahorrar memoria compartiendo estado inmutable entre muchos objetos pequeños, sin noción de tipos definidos por el usuario. Eso es el [Peso ligero](../peso-ligero/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los tipos nuevos son datos: sin cambio de código, sin despliegue | El compilador ya no verifica los tipos; la validación se mueve al tiempo de carga y de ejecución |
| Personas que no desarrollan pueden definir y ajustar tipos | El comportamiento más allá de los parámetros configurables todavía necesita código, y la frontera puede ser difusa |
| Los datos compartidos se guardan una vez y se cambian en un solo lugar | Dos objetos por concepto (tipo e instancia) hacen el modelo menos obvio de leer |
| Las jerarquías de tipos se pueden reorganizar sin refactorizar clases | Los datos malos (un ciclo, un valor faltante) pueden romper producción si no se validan |
| Escala a cientos de tipos sin explosión de clases | Tiende a crecer hasta volverse una plataforma interna si cada comportamiento se vuelve configurable |

La tensión central está entre la flexibilidad para quienes definen los tipos y la seguridad para quienes mantienen el código. Sacar los tipos del sistema de tipos y llevarlos a los datos le da el control al negocio y quita una publicación de cada cambio, pero también saca al compilador del circuito e invita a una lenta deriva hacia un lenguaje de programación casero. Traza la línea de forma explícita: los datos eligen valores y seleccionan entre comportamientos con nombre; el código define cuáles son esos comportamientos. Cuando la gente empiece a pedir condiciones y bucles en la tabla de tipos, detente y reconsidera, porque ese camino lleva al [Efecto de plataforma interna](../efecto-de-plataforma-interna/).

## Notas de implementación

- **Valida todo el catálogo al cargarlo.** Verifica que los padres existan, que no haya ciclos, que los valores heredados obligatorios se resuelvan y que las claves de estrategia correspondan a código conocido. Rechaza un catálogo malo antes de que llegue al checkout.
- **Haz inmutables los objetos tipo.** Cárgalos una vez, compártelos y recarga todo el catálogo de forma atómica cuando cambien las definiciones. Mutar un tipo mientras las instancias lo usan provoca lecturas inconsistentes.
- **Decide cómo funciona la herencia.** Nystrom discute copiar hacia abajo los valores heredados cuando se cargan los tipos frente a delegar en el padre en cada acceso. Copiar hacia abajo es más rápido y más fácil de razonar; delegar refleja las ediciones del padre sin recargar.
- **Guarda la referencia al tipo, no los datos del tipo.** Persiste `typeId` en cada fila de producto. Copiar los códigos de impuestos en cada producto anula el patrón y vuelve inconsistentes los cambios.
- **Versiona las definiciones de tipos cuando importe el historial.** Un pedido hecho bajo una política de devolución de 30 días debería conservar esa política aunque el tipo cambie después; guarda una instantánea de los valores relevantes en el pedido.
- **Conserva una salida de emergencia tipada.** Donde los tipos de verdad se comportan distinto, mapea un campo del tipo a una [Estrategia](../estrategia/) registrada en el código, en lugar de codificar el comportamiento como cadenas que hay que interpretar.
- **Prueba con datos reales del catálogo.** Ejecuta la validación del catálogo en integración continua contra una copia de las definiciones de producción para detectar los datos malos antes de promoverlos.

## Usos conocidos

- Los motores de juegos y los juegos suelen definir monstruos, objetos y armas como archivos de datos cuyas entradas son objetos tipo, como describe el capítulo «Type Object» de Nystrom.
- Los gestores de incidencias como Jira permiten que la administración defina los tipos de incidencia y sus campos como configuración en lugar de código.
- Las plataformas de comercio electrónico suelen modelar tipos de producto o plantillas de producto que definen qué atributos debe tener un producto.
- Smalltalk y otros lenguajes reflexivos hacen que las clases mismas sean objetos en tiempo de ejecución, la forma a nivel del lenguaje de la misma idea; ver [metaclase](https://en.wikipedia.org/wiki/Metaclass).

## Patrones relacionados

- [Peso ligero](../peso-ligero/): también comparte datos entre muchos objetos; los datos compartidos del objeto tipo se parecen al estado intrínseco de un peso ligero, pero el Objeto tipo trata de definir tipos en tiempo de ejecución.
- [Prototipo](../prototipo/): crea objetos clonando un ejemplo configurado en lugar de referirse a un tipo compartido.
- [Estrategia](../estrategia/): la forma habitual de permitir que un tipo definido por datos seleccione entre comportamientos escritos en código.
- [Modelo entidad-atributo-valor](../modelo-entidad-atributo-valor/): guarda atributos arbitrarios por instancia como filas; a menudo se usa junto con el Objeto tipo para definir qué atributos requiere cada tipo.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): el movimiento opuesto, apropiado cuando los tipos son pocos y difieren en comportamiento.
- [Mapeo de metadatos](../mapeo-de-metadatos/): otra forma de mover estructura del código a los datos.
- [Motor de reglas](../motor-de-reglas/): adonde terminas si los tipos deben llevar lógica configurable en lugar de valores configurables.
- [Composición sobre herencia](../composición-sobre-herencia/): el principio que el Objeto tipo aplica a la clasificación.

## Referencias y lecturas adicionales

- Ralph Johnson y Bobby Woolf, «Type Object», en Robert C. Martin, Dirk Riehle y Frank Buschmann (eds.), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998. La descripción original del patrón.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, «Type Object». <https://gameprogrammingpatterns.com/type-object.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Ver Flyweight, Prototype y Strategy para los patrones vecinos.
- Martin Fowler, *Analysis Patterns: Reusable Object Models*, Addison-Wesley, 1997. Discute la división entre nivel de conocimiento y nivel operativo, una idea de modelado muy cercana.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Replace Type Code with Subclasses» para la dirección opuesta. <https://martinfowler.com/books/refactoring.html>
- Wikipedia, «Metaobject». <https://en.wikipedia.org/wiki/Metaobject>
- Wikipedia, «Data-driven programming». <https://en.wikipedia.org/wiki/Data-driven_programming>
