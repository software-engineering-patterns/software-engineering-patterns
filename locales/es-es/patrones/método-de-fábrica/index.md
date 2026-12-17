---
title: Método de fábrica
slug: método-de-fábrica
category: object-oriented-design
kind: pattern
summary: Define un método para crear un objeto y deja que las subclases o quienes lo llaman decidan qué clase concreta devuelve, para que el código que lo rodea dependa solo de una interfaz.
aliases:
  - Constructor virtual
  - Factory Method
  - Virtual Constructor
tags:
  - gof
  - creational
  - polymorphism
  - inheritance
related:
  - fábrica-abstracta
  - método-plantilla
  - prototipo
  - constructor
  - reemplazar-constructor-con-función-de-fábrica
  - constructor-inteligente
  - inyección-de-dependencias
  - principio-abierto-cerrado
---
# Método de fábrica

## Resumen

El Método de fábrica reemplaza un `new ConcreteClass()` directo dentro de código reutilizable por una llamada a un método cuyo trabajo es crear el objeto. Una subclase sobrescribe ese método para aportar su propio producto, de modo que el código reutilizable sigue trabajando con una interfaz y nunca conoce la clase concreta. El nombre también se usa de forma más laxa para cualquier función con nombre que crea objetos; esta página cubre ambos usos y los distingue.

## También conocido como

Constructor virtual, el alias que da el libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns): se comporta como un constructor que las subclases pueden sobrescribir, algo que la mayoría de los lenguajes no permiten con los constructores reales.

## Intención

Definir una interfaz para crear un objeto, pero dejar que las subclases decidan qué clase instanciar. El Método de fábrica permite que una clase delegue la instanciación a sus subclases. En la práctica, lo importante es que un flujo de trabajo general necesita crear un objeto auxiliar, y el tipo de auxiliar es lo único que varía.

## Problema

Tu sistema de almacén importa cada noche los niveles de inventario de los proveedores. El flujo de importación es siempre el mismo: abrir la fuente, leer los registros uno por uno, validar SKU y cantidades, insertarlos o actualizarlos en lotes de 500 y producir un resumen con recuentos y filas rechazadas. Ese flujo ha ido incorporando un gestión cuidadosa de fallos parciales, métricas e idempotencia, y está bien probado.

El primer proveedor enviaba archivos CSV, así que la clase de importación creaba directamente un lector de CSV:

```typescript
class InventoryImport {
  async run(path: string) {
    const reader = new CsvRecordReader(path, { delimiter: "," }); // hard-wired
    for await (const record of reader) { /* validate, batch, upsert */ }
  }
}
```

Luego un segundo proveedor envió JSON Lines, y un tercero quiere que se le consulte a través de una API HTTP paginada. La solución tentadora es un parámetro `format` y un `switch` en `run()`. Unos meses después el `switch` tiene cinco ramas, cada una con sus propios argumentos de constructor, la clase de importación importa todas las bibliotecas de análisis y las pruebas de la lógica de lotes necesitan fixtures CSV porque no hay forma de ejecutar el flujo sin un lector real. El flujo y la elección del lector están enredados, y cada proveedor nuevo edita la clase que debería ser la más estable.

## Contexto y fuerzas

- **Un flujo estable necesita un colaborador variable.** El algoritmo es fijo; el objeto que crea y usa no lo es.
- **El creador no debería conocer clases concretas.** Importar todas las implementaciones posibles acopla el núcleo a todas ellas.
- **Las variantes traen sus propios detalles de construcción.** Cada lector necesita opciones, credenciales o archivos distintos.
- **Las subclases ya son la unidad de variación.** En muchos frameworks extiendes una clase base, así que sobrescribir un método más es natural.
- **Las pruebas necesitan una costura.** Quieres ejecutar el flujo con un producto en memoria.
- **La herencia acopla fuertemente.** Una subclase por variante pesa más que pasar una función, y las jerarquías profundas envejecen mal.

## Solución

Dentro de la clase dueña del flujo (el creador), reemplaza la construcción directa por una llamada a un método, el método de fábrica, que devuelve la interfaz del producto. Decláralo abstracto o dale un valor predeterminado razonable. Cada subclase lo sobrescribe para devolver su propio producto concreto. El resto del creador solo llama a la interfaz del producto.

Los participantes son:

- **Producto**: la interfaz del objeto que se crea, como `RecordReader`.
- **Productos concretos**: `CsvRecordReader`, `JsonLinesRecordReader`.
- **Creador**: declara el método de fábrica y contiene el flujo que usa su resultado, como `InventoryImport` con `createReader()`.
- **Creadores concretos**: sobrescriben el método de fábrica, como `CsvInventoryImport`.

El flujo del creador suele ser un [Método plantilla](../método-plantilla/), y el método de fábrica es uno de sus ganchos. La diferencia de énfasis es que el Método de fábrica trata de qué objeto se crea, mientras que el Método plantilla trata de qué pasos de un algoritmo se personalizan.

Vale la pena separar dos usos más laxos del nombre. Un *método de fábrica estático* (por ejemplo `Temperature.fromCelsius(21)`) es una alternativa con nombre a un constructor; oculta la construcción y puede devolver instancias en caché o de subtipos, pero no implica que una subclase sobrescriba nada. Joshua Bloch lo recomienda en *Effective Java*, y [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/) es la refactorización que lo introduce. Un *método de fábrica parametrizado* recibe un argumento que nombra el tipo de producto y devuelve una de varias clases. Ambos son útiles; ninguno es, por sí solo, el patrón del GoF.

## Estructura

```mermaid
classDiagram
    class InventoryImport {
        <<abstract>>
        +run(source) Promise~ImportSummary~
        #createReader(source)* RecordReader
    }
    class CsvInventoryImport {
        #createReader(source) RecordReader
    }
    class JsonLinesInventoryImport {
        #createReader(source) RecordReader
    }
    class RecordReader {
        <<interface>>
        +records() AsyncIterable~RawRecord~
    }
    class CsvRecordReader
    class JsonLinesRecordReader
    InventoryImport <|-- CsvInventoryImport
    InventoryImport <|-- JsonLinesInventoryImport
    InventoryImport --> RecordReader : uses
    RecordReader <|.. CsvRecordReader
    RecordReader <|.. JsonLinesRecordReader
    CsvInventoryImport ..> CsvRecordReader : creates
    JsonLinesInventoryImport ..> JsonLinesRecordReader : creates
```

`InventoryImport.run()` llama a `createReader()` y luego habla solo con `RecordReader`. Cada creador concreto sobrescribe ese único método. Las dos jerarquías se ejecutan en paralelo: una subclase de creador por cada clase de producto. Esa estructura paralela es a la vez la fortaleza del patrón (cada emparejamiento es explícito) y su principal coste.

## Ejemplo

La interfaz del producto y dos lectores concretos. Ambos producen la misma forma de registro crudo, sea cual sea el formato del archivo.

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

interface RawRecord { sku: string; quantity: string; warehouse: string }

interface RecordReader { records(): AsyncIterable<RawRecord> }

async function* linesOf(path: string): AsyncGenerator<string> {
  const rl = createInterface({ input: createReadStream(path, "utf8"), crlfDelay: Infinity });
  for await (const line of rl) if (line.trim() !== "") yield line;
}

class CsvRecordReader implements RecordReader {
  constructor(private readonly path: string, private readonly delimiter = ",") {}

  async *records(): AsyncGenerator<RawRecord> {
    let header: string[] | undefined;
    for await (const line of linesOf(this.path)) {
      const cells = line.split(this.delimiter).map((c) => c.trim()); // no quoted fields in this feed
      if (!header) { header = cells; continue; }
      const row = Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""]));
      yield { sku: row.sku ?? "", quantity: row.qty ?? "", warehouse: row.warehouse ?? "" };
    }
  }
}

class JsonLinesRecordReader implements RecordReader {
  constructor(private readonly path: string) {}

  async *records(): AsyncGenerator<RawRecord> {
    for await (const line of linesOf(this.path)) {
      const obj = JSON.parse(line) as { item: string; onHand: number; site: string };
      yield { sku: obj.item, quantity: String(obj.onHand), warehouse: obj.site };
    }
  }
}
```

El creador contiene el flujo, que es la parte valiosa, y deja abierta una decisión:

```typescript
interface StockLevel { sku: string; quantity: number; warehouse: string }
interface StockStore { upsertMany(levels: StockLevel[]): Promise<void> }
interface ImportSummary { imported: number; rejected: Array<{ record: RawRecord; reason: string }> }

abstract class InventoryImport {
  constructor(private readonly store: StockStore, private readonly batchSize = 500) {}

  protected abstract createReader(source: string): RecordReader;

  async run(source: string): Promise<ImportSummary> {
    const summary: ImportSummary = { imported: 0, rejected: [] };
    let batch: StockLevel[] = [];

    for await (const record of this.createReader(source).records()) {
      const quantity = Number(record.quantity);
      if (!/^[A-Z0-9-]{3,32}$/.test(record.sku)) { summary.rejected.push({ record, reason: "bad sku" }); continue; }
      if (!Number.isInteger(quantity) || quantity < 0) { summary.rejected.push({ record, reason: "bad quantity" }); continue; }

      batch.push({ sku: record.sku, quantity, warehouse: record.warehouse });
      if (batch.length === this.batchSize) { await this.store.upsertMany(batch); summary.imported += batch.length; batch = []; }
    }
    if (batch.length > 0) { await this.store.upsertMany(batch); summary.imported += batch.length; }
    return summary;
  }
}

class CsvInventoryImport extends InventoryImport {
  protected createReader(source: string): RecordReader { return new CsvRecordReader(source, ";"); }
}

class JsonLinesInventoryImport extends InventoryImport {
  protected createReader(source: string): RecordReader { return new JsonLinesRecordReader(source); }
}
```

Uso: el planificador elige el creador concreto una vez por proveedor, y todos los proveedores obtienen la misma validación, el mismo procesamiento por lotes y los mismos informes.

```typescript
const store: StockStore = { upsertMany: async (levels) => { /* INSERT ... ON CONFLICT DO UPDATE */ } };

const imports: Record<string, InventoryImport> = {
  "acme-tools": new CsvInventoryImport(store),
  "northwind-parts": new JsonLinesInventoryImport(store),
};

const summary = await imports["acme-tools"]!.run("/data/incoming/acme-2026-03-01.csv");
console.log(`imported ${summary.imported}, rejected ${summary.rejected.length}`);
```

Probar el flujo no necesita ningún archivo. Una subclase de prueba sobrescribe el método de fábrica para devolver un lector en memoria:

```typescript
class InMemoryImport extends InventoryImport {
  constructor(store: StockStore, private readonly rows: RawRecord[]) { super(store, 2); }
  protected createReader(): RecordReader {
    const rows = this.rows;
    return { async *records() { yield* rows; } };
  }
}

const saved: StockLevel[] = [];
const result = await new InMemoryImport({ upsertMany: async (l) => { saved.push(...l); } }, [
  { sku: "BOLT-10", quantity: "40", warehouse: "SEA" },
  { sku: "bad sku", quantity: "1", warehouse: "SEA" },
  { sku: "NUT-10", quantity: "-3", warehouse: "SEA" },
]).run("ignored");
// result.imported === 1, result.rejected.length === 2
```

Si prefieres no usar subclases, haz la clase concreta y pásale la fábrica por su constructor, como en `new InventoryImport(store, (source) => new CsvRecordReader(source))`. Es la misma decisión trasladada de la herencia a la composición, en esencia una [Estrategia](../estrategia/) cuyo trabajo es crear, y en TypeScript a menudo es la mejor opción predeterminada.

## Cuándo usarlo

- Un flujo reutilizable o una clase de framework debe crear objetos cuyo tipo concreto solo conoce el código que la extiende (documentos en un framework de editor, lectores en un pipeline de importación, conexiones en un controlador).
- Ya personalizas el comportamiento mediante subclases, y la creación es una cosa más que las subclases deberían decidir.
- Quieres que las pruebas sustituyan un producto en memoria sin tocar el flujo.
- Las jerarquías de clases paralelas son naturales en tu dominio: cada tipo de importación tiene exactamente un tipo de lector.
- Necesitas un gancho donde las subclases puedan devolver una versión decorada o especializada de un producto predeterminado.

## Cuándo no usarlo

- Todavía no varía nada. Una llamada directa al constructor es más clara hasta que aparezca un segundo producto.
- Puedes pasar el producto, o una función que lo crea, por el constructor. La composición evita una subclase por variante y suele ser más simple en TypeScript.
- Necesitas varios productos relacionados que deben coincidir. Agrúpalos en una [Fábrica abstracta](../fábrica-abstracta/) en lugar de varios métodos de fábrica sin relación.
- Solo quieres un nombre legible para la construcción o la validación. Usa una fábrica estática, un [Constructor inteligente](../constructor-inteligente/) o [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/).
- El objeto necesita muchas partes opcionales ensambladas por pasos. Eso es [Constructor](../constructor/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El flujo del creador depende solo de la interfaz del producto | Requiere una subclase por producto, aunque la subclase sea de una línea |
| Se añaden productos nuevos sin editar el creador, según el [Principio abierto-cerrado](../principio-abierto-cerrado/) | Las jerarquías paralelas de creadores y productos tienden a crecer juntas |
| Una costura natural para pruebas: sobrescribe el método para devolver un falso | La herencia acopla las subclases a los detalles internos de la clase base |
| Una implementación predeterminada se puede sobrescribir de forma selectiva | La clase concreta se elige lejos de donde se usa, lo que es más difícil de rastrear |
| Encaja con frameworks construidos en torno a la extensión por subclases | Llamar un método sobrescribible desde un constructor base lo ejecuta antes de que la subclase esté inicializada |

La tensión central es herencia contra composición. El Método de fábrica se diseñó para frameworks en los que extiendes clases base, y ahí es idiomático y barato. En bases de código que prefieren la [Inyección de dependencias](../inyección-de-dependencias/) y las funciones pequeñas, pasar una función de fábrica logra la misma separación sin una clase por variante. Elige el gancho por subclase cuando la extensión por subclases ya es la forma de extender tu framework; de lo contrario, inyecta el creador.

## Notas de implementación

- **Nunca llames al método de fábrica desde el constructor base.** En TypeScript y Java, los campos de la subclase todavía no están inicializados cuando se ejecuta el constructor base, así que una sobrescritura que los lea ve `undefined`. Llámalo de forma diferida, como hace `run()`.
- **Abstracto o predeterminado.** Haz el método abstracto cuando no haya un valor predeterminado razonable; si no, proporciona uno y deja que las subclases lo sobrescriban solo cuando haga falta.
- **Devuelve el tipo de la interfaz.** Declara el tipo de retorno como la interfaz del producto incluso en las subclases, para que quienes llaman no empiecen a depender de clases concretas.
- **Las variantes parametrizadas necesitan exhaustividad.** Si el método recibe un argumento de tipo, tipéalo como una unión de literales de cadena y usa un `switch` exhaustivo con una verificación `never` para que no se pueda olvidar un tipo nuevo.
- **Ponle un nombre según su intención.** `createReader` o `newDocument` se leen mejor que `factory` o `make`.
- **Visibilidad protegida.** El método de fábrica suele ser un punto de extensión para subclases, no parte de la API pública.

## Usos conocidos

- `Collection.iterator()` de Java es un método de fábrica: cada clase de colección devuelve su propia implementación de `Iterator`, y el código genérico usa solo la interfaz. `[Symbol.iterator]()` de JavaScript cumple el mismo papel.
- `java.net.URLStreamHandler` de Java declara un `openConnection(URL)` abstracto que cada manejador de protocolo sobrescribe para devolver su propia `URLConnection`.
- El ejemplo que motiva el patrón en el libro Design Patterns es un framework de aplicaciones en el que se sobrescribe `Application.createDocument()` para crear el tipo correcto de documento, como en MacApp y ET++.
- Muchos frameworks de pruebas y frameworks web exponen ganchos «create» sobrescribibles, como las vistas basadas en clases de Django que sobrescriben `get_queryset()` para aportar los objetos con los que trabaja una vista genérica.

## Patrones relacionados

- [Fábrica abstracta](../fábrica-abstracta/): un conjunto de métodos de fábrica relacionados en un mismo objeto, usado para crear familias compatibles.
- [Método plantilla](../método-plantilla/): el flujo del creador suele ser un método plantilla, con el método de fábrica como uno de sus ganchos.
- [Prototipo](../prototipo/): evita la jerarquía paralela de creadores clonando una instancia configurada en lugar de usar subclases.
- [Constructor](../constructor/): para productos que necesitan un ensamblado paso a paso en lugar de una sola llamada de creación.
- [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/): la refactorización que introduce una fábrica con nombre en lugar de un constructor.
- [Constructor inteligente](../constructor-inteligente/): una función de fábrica que valida la entrada y devuelve solo valores válidos.
- [Inyección de dependencias](../inyección-de-dependencias/): pasar el producto o una fábrica es la alternativa basada en composición.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el creador se mantiene cerrado mientras los productos nuevos lo extienden.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Factory Method.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 1, «Consider static factory methods instead of constructors», explica la variante estática y en qué se diferencia del patrón del GoF.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Replace Constructor with Factory Function». <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver «Introduce Polymorphic Creation with Factory Method».
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo de fábricas llega al Factory Method partiendo de una «fábrica simple».
- Refactoring.Guru, «Factory Method». <https://refactoring.guru/design-patterns/factory-method>
- Wikipedia, «Factory method pattern». <https://en.wikipedia.org/wiki/Factory_method_pattern>
- Wikipedia, «Factory (object-oriented programming)». <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
