---
title: Explosión combinatoria
slug: explosión-combinatoria
category: code-smells
kind: code-smell
summary: Muchos métodos o clases casi idénticos, uno por cada combinación de unas cuantas opciones independientes, así que el código crece de forma multiplicativa cada vez que se agrega una opción.
aliases:
  - Explosión de clases
  - Explosión de métodos
  - Combinatorial Explosion
  - Class Explosion
  - Method Explosion
tags:
  - maintainability
  - duplication
  - refactoring
  - object-oriented-design
related:
  - especificación
  - decorador
  - puente
  - intérprete
  - estrategia
  - argumento-bandera
  - jerarquías-de-herencia-paralelas
  - código-duplicado
---
# Explosión combinatoria

## Resumen

La explosión combinatoria es el olor del código que tiene un método o una clase por cada combinación de unas cuantas decisiones independientes: `findByCategory`, `findByCategoryAndBrand`, `findByCategoryAndBrandUnderPrice`, y así sucesivamente, o `CsvExporter`, `GzipCsvExporter`, `EncryptedGzipCsvExporter`. William C. Wake le pone nombre en su *Refactoring Workbook*, y *Refactoring to Patterns* de Joshua Kerievsky también lo incluye. El nombre viene de las matemáticas, donde la [explosión combinatoria](https://en.wikipedia.org/wiki/Combinatorial_explosion) describe lo rápido que crece el número de combinaciones. En el código, tres opciones de sí o no ya significan ocho variantes. La cura es convertir cada opción en una pieza componible y combinar las piezas en tiempo de ejecución.

## Síntomas

- Nombres de métodos formados por una raíz compartida más una cola creciente de calificativos unidos con `And`, `With` o `By`.
- Nombres de clases que concatenan funcionalidades: `RetryingAuditedSmsNotifier`.
- Cuerpos que son 90 por ciento idénticos, y difieren solo en qué filtros, pasos o envoltorios incluyen.
- Solicitudes de funcionalidades que se contestan con "todavía no tenemos un método para esa combinación", seguido de un método nuevo.
- Huecos en la cuadrícula: algunas combinaciones existen, otras no, y nadie sabe si las que faltan están prohibidas o simplemente nunca se escribieron.
- Una función con varios parámetros que son cada uno un [Argumento bandera](../argumento-bandera/), cuyo cuerpo es una maraña de condiciones sobre sus combinaciones. Es el mismo olor escondido dentro de una sola firma.

## Por qué perjudica

**El crecimiento es multiplicativo.** Con opciones de tamaños N, M y K, la cobertura completa necesita N por M por K variantes. Agregar una opción más de sí o no duplica la cuenta. Ningún equipo las escribe todas, así que el código termina con un subconjunto arbitrario determinado por las solicitudes que llegaron por casualidad.

**La duplicación viene incluida.** Cada variante repite la lógica compartida. Un bug en el filtro de precio se tiene que corregir en cada método que filtra por precio, y alguno se va a pasar por alto. Ver [Código duplicado](../código-duplicado/).

**La API es impredecible.** Los llamadores no pueden adivinar si existe una combinación. Leen la lista de métodos, encuentran el más parecido y luego filtran el resto en memoria, a menudo cargando muchos más datos de los que necesitan.

**Las pruebas son imposibles de terminar.** Las pruebas o cubren cada variante (caro y repetitivo) o una muestra (lo que deja sin probar la mayoría de las variantes). Ninguna de las dos te dice que cada opción funciona por sí sola y se compone correctamente con las demás, que es lo que de verdad quieres saber.

**Bloquea las dimensiones nuevas.** Una solicitud como "también filtrar por color" ya no es una funcionalidad; es un proyecto para duplicar el número de métodos. Los equipos empiezan a decirles que no a solicitudes razonables por la forma del código.

## Causas

- **Agregar exactamente lo que se pidió.** Cada requisito nuevo llega como "buscar por categoría y marca", y la respuesta más rápida es un método con ese nombre.
- **La herencia como única herramienta para la variación.** Cada funcionalidad se agrega con una subclase, y cada par de funcionalidades necesita su propia subclase.
- **Métodos de consulta que reflejan las pantallas de la interfaz de usuario.** Cada pantalla recibe un método de repositorio dedicado.
- **Una abstracción que falta.** El código no tiene el concepto de "un filtro" o "un paso" como valor, así que la combinación no se puede representar como datos; se tiene que representar como código.

## Ejemplo

El repositorio de productos de una tienda en línea ha crecido a razón de un método por pantalla.

```typescript
interface Product {
  sku: string;
  category: string;
  brand: string;
  priceCents: number;
  stock: number;
  rating: number;
}

class ProductRepository {
  constructor(private readonly products: readonly Product[]) {}

  findByCategory(category: string): Product[] {
    return this.products.filter((p) => p.category === category);
  }
  findByCategoryUnderPrice(category: string, maxCents: number): Product[] {
    return this.products.filter((p) => p.category === category && p.priceCents <= maxCents);
  }
  findInStockByCategory(category: string): Product[] {
    return this.products.filter((p) => p.category === category && p.stock > 0);
  }
  findInStockByCategoryAndBrand(category: string, brand: string): Product[] {
    return this.products.filter((p) => p.category === category && p.brand === brand && p.stock > 0);
  }
  findInStockByCategoryUnderPrice(category: string, maxCents: number): Product[] {
    return this.products.filter((p) => p.category === category && p.priceCents < maxCents && p.stock > 0);
  }
  findTopRatedInStockByCategory(category: string, minRating: number): Product[] {
    return this.products.filter((p) => p.category === category && p.stock > 0 && p.rating >= minRating);
  }
}
```

Seis métodos cubren un puñado de las 16 combinaciones de cuatro filtros opcionales encima de la categoría. Fíjate bien en `findInStockByCategoryUnderPrice`: usa `<` donde `findByCategoryUnderPrice` usa `<=`, así que un producto de 50.00 dólares aparece en una pantalla y no en la otra. Nadie lo hizo a propósito. Y cuando el equipo de móviles pide "en existencia, por marca, debajo de un precio, mejor calificados", la única respuesta es un séptimo método.

Cada filtro es independiente de los demás, así que convierte cada uno en un valor y compónlos. Este es el patrón [Especificación](../especificación/):

```typescript
type Spec<T> = (item: T) => boolean;

const all = <T>(...specs: Spec<T>[]): Spec<T> => (item) => specs.every((s) => s(item));
const any = <T>(...specs: Spec<T>[]): Spec<T> => (item) => specs.some((s) => s(item));
const not = <T>(spec: Spec<T>): Spec<T> => (item) => !spec(item);

const inCategory = (category: string): Spec<Product> => (p) => p.category === category;
const ofBrand = (brand: string): Spec<Product> => (p) => p.brand === brand;
const pricedAtMost = (maxCents: number): Spec<Product> => (p) => p.priceCents <= maxCents;
const inStock: Spec<Product> = (p) => p.stock > 0;
const ratedAtLeast = (min: number): Spec<Product> => (p) => p.rating >= min;

class ProductRepository {
  constructor(private readonly products: readonly Product[]) {}

  find(spec: Spec<Product>): Product[] {
    return this.products.filter(spec);
  }
}

// Usage: any combination, no new repository methods
declare const catalog: readonly Product[];
const repo = new ProductRepository(catalog);

const budgetRunningShoes = repo.find(all(inCategory("running-shoes"), pricedAtMost(5_000), inStock));
const mobileQuery = repo.find(
  all(inCategory("running-shoes"), ofBrand("Stride"), pricedAtMost(12_000), ratedAtLeast(4.5), inStock),
);
const clearance = repo.find(all(inCategory("jackets"), not(inStock)));
const giftIdeas = repo.find(all(any(inCategory("socks"), inCategory("insoles")), pricedAtMost(1_500)));
```

El repositorio tiene un solo método. Cada filtro se escribe una vez, así que "debajo de un precio" tiene una sola definición y el bug de `<` contra `<=` no puede ocurrir. Cada filtro se prueba una vez por sí solo, y unas cuantas pruebas verifican los combinadores. Agregar un filtro de color es una línea, no una duplicación. Kerievsky describe este movimiento como Replace Implicit Language with Interpreter (reemplazar un lenguaje implícito con un [Intérprete](../intérprete/)): los nombres de los métodos eran un lenguaje de consulta implícito, y ahora el lenguaje es explícito.

Las pruebas también cambian de forma. En lugar de una prueba por método del repositorio, escribes una prueba pequeña por especificación (`pricedAtMost(5_000)` acepta un producto de exactamente 5,000 centavos y rechaza uno de 5,001) y unas cuantas para los combinadores (`all()` sin argumentos coincide con todo, `not` invierte). Esas pruebas, más una prueba de integración de que el repositorio aplica cualquier especificación que reciba, cubren cada combinación, incluidas las que nadie ha pedido todavía.

En un sistema real, el repositorio habla con una base de datos, y filtrar en memoria no es una opción. La misma idea sigue aplicando: haz que cada especificación produzca un fragmento de consulta (una cláusula `WHERE` y sus parámetros, o una llamada a un constructor de consultas) además de, o en lugar de, un predicado en memoria. Muchos constructores de consultas y mapeadores objeto-relacionales ya funcionan así.

La variante del olor con clases tiene la misma forma y una cura distinta. Un módulo de notificaciones con `EmailNotifier`, `SmsNotifier`, `RetryingEmailNotifier`, `RetryingSmsNotifier`, `AuditedRetryingEmailNotifier` multiplica los canales por las funcionalidades transversales. Envolver convierte cada funcionalidad en una capa, que es el patrón [Decorador](../decorador/):

```typescript
interface Notifier { send(to: string, message: string): Promise<void> }

class EmailNotifier implements Notifier {
  async send(to: string, message: string) { /* call email provider */ }
}
class SmsNotifier implements Notifier {
  async send(to: string, message: string) { /* call SMS provider */ }
}

class Retrying implements Notifier {
  constructor(private readonly inner: Notifier, private readonly attempts: number) {}
  async send(to: string, message: string) {
    for (let i = 1; ; i++) {
      try { return await this.inner.send(to, message); }
      catch (error) { if (i >= this.attempts) throw error; }
    }
  }
}

class Audited implements Notifier {
  constructor(private readonly inner: Notifier, private readonly log: (entry: string) => void) {}
  async send(to: string, message: string) {
    await this.inner.send(to, message);
    this.log(`notified ${to}`);
  }
}

const orderShipped: Notifier = new Audited(new Retrying(new SmsNotifier(), 3), console.log);
await orderShipped.send("+15555550100", "Your order has shipped.");
```

Dos canales y dos funcionalidades necesitan cuatro clases, no ocho, y una tercera funcionalidad agrega una clase en lugar de duplicar la cuenta. Cuando las dos dimensiones son ambas "tipos de cosa" en lugar de un núcleo más capas opcionales (por ejemplo, formatos de reporte por canales de entrega), el [Puente](../puente/) las divide en dos jerarquías unidas por composición.

## Refactorizaciones que ayudan

- [Parametrizar función](../parametrizar-función/): el primer paso cuando las variantes difieren solo en un valor, como fusionar `findCheapShoes` y `findCheapJackets` en una función con un parámetro de categoría.
- [Reemplazar lógica condicional con estrategia](../reemplazar-lógica-condicional-con-estrategia/): cuando las variantes difieren en un algoritmo, pasa el algoritmo como una [Estrategia](../estrategia/).
- [Introducir objeto parámetro](../introducir-objeto-parámetro/): cuando se pasan juntos muchos criterios opcionales, un objeto de criterios con campos opcionales es una alternativa más simple que las especificaciones completas.
- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/): cuando una jerarquía de clases multiplica funcionalidades, mueve cada funcionalidad a un delegado que se pueda componer.
- [Eliminar argumento bandera](../eliminar-argumento-bandera/) y [Extraer función](../extraer-función/): cuando la explosión está dentro de una función, separa primero la contribución de cada opción.

## Cuándo usarlo

Vivir con unos cuantos métodos de combinación es razonable cuando:

- **Hay solo dos o tres variantes** y ninguna señal de que vengan más. Un conjunto pequeño y fijo de consultas con nombre es más fácil de leer que un framework de especificaciones.
- **Cada combinación es un concepto de negocio con nombre** y significado propio, como `findReorderCandidates`, en lugar de una pila arbitraria de filtros. Vale la pena conservar los nombres que significan algo para el negocio, y se pueden implementar internamente con especificaciones.
- **El rendimiento exige consultas afinadas a mano** para unas cuantas combinaciones calientes, cada una respaldada por un índice específico. Conserva esas con nombre y usa consultas componibles para el resto.
- **Las opciones no son independientes.** Si algunas combinaciones son ilegales, una lista explícita de las variantes soportadas documenta las reglas mejor que un combinador que permite cualquier cosa.

## Cuándo no usarlo

Refactoriza cuando:

- Los nombres de métodos o clases son concatenaciones de opciones independientes.
- Las variantes del mismo filtro o de la misma funcionalidad se han separado, como con el bug de `<` y `<=`.
- Cada requisito nuevo agrega una variante en lugar de reutilizar piezas.
- Los llamadores cargan resultados amplios y filtran en memoria porque la combinación que necesitan no existe.
- Agregar una opción duplicaría el número de métodos o de clases.

## Patrones relacionados

- [Especificación](../especificación/): la cura principal para las explosiones de consultas; cada criterio es un objeto o una función que se compone con los demás.
- [Decorador](../decorador/): la cura principal para las explosiones de funcionalidades en las jerarquías de clases.
- [Puente](../puente/): separa dos dimensiones independientes para que se combinen en lugar de multiplicarse.
- [Intérprete](../intérprete/): lo que recomienda Kerievsky cuando las combinaciones equivalen a un lenguaje de consulta implícito.
- [Estrategia](../estrategia/): hace intercambiable una dimensión de variación.
- [Argumento bandera](../argumento-bandera/): la misma explosión dentro de la firma de una función, con una rama para cada combinación.
- [Jerarquías de herencia paralelas](../jerarquías-de-herencia-paralelas/): un problema relacionado pero aditivo; dos jerarquías crecen en pares. La explosión combinatoria es multiplicativa; una clase por combinación.
- [Código duplicado](../código-duplicado/): las variantes son casi copias unas de otras.

## Referencias y lecturas adicionales

- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Describe Combinatorial Explosion como un olor.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Incluye Combinatorial Explosion entre sus olores y describe Replace Implicit Language with Interpreter. <https://www.industriallogic.com/refactoring-to-patterns/>
- Eric Evans y Martin Fowler, "Specifications", martinfowler.com. <https://martinfowler.com/apsupp/spec.pdf>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Describe el patrón Specification.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Describe Decorator, Bridge, Strategy e Interpreter, y habla de la explosión de subclases como motivación para Decorator y Bridge.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Wikipedia, "Combinatorial explosion". <https://en.wikipedia.org/wiki/Combinatorial_explosion>
- Wikipedia, "Decorator pattern". <https://en.wikipedia.org/wiki/Decorator_pattern>
