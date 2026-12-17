---
title: Método plantilla
slug: método-plantilla
category: object-oriented-design
kind: pattern
summary: Define una vez el esqueleto de un algoritmo en una clase base y deja que las subclases completen pasos específicos, para que la secuencia general se mantenga fija mientras los detalles varían.
aliases:
  - Template Method
tags:
  - gof
  - behavioral
  - inheritance
  - frameworks
related:
  - estrategia
  - método-de-fábrica
  - principio-de-hollywood
  - composición-sobre-herencia
  - extraer-superclase
  - legado-rechazado
  - problema-del-yoyó
  - principio-de-sustitución-de-liskov
---
# Método plantilla

## Resumen

El Método plantilla pone el esquema fijo de un algoritmo en un método de una clase base y deja algunos pasos abstractos, o sobrescribibles con un valor predeterminado, para que las subclases los aporten. La clase base controla el orden y las invariantes; las subclases solo llenan los espacios en blanco. Es el patrón detrás de la mayoría de los frameworks de "extiende esta clase y sobrescribe estos métodos", y el uso principal de la [herencia](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) que todavía se sostiene bien.

## Intención

Definir el esqueleto de un algoritmo en una operación, delegando algunos pasos a las subclases, para que las subclases puedan redefinir ciertos pasos sin cambiar la estructura del algoritmo. Es casi la redacción del libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns).

## Problema

Una tienda en línea importa cada noche datos de productos desde varias fuentes. Un proveedor deja un archivo CSV en una URL. Un socio del marketplace expone una API JSON. Una tercera fuente, que se agregará el próximo trimestre, enviará XML.

Cada importación la escribió un desarrollador distinto, y a cada una le creció su propia versión de los mismos pasos: traer los datos crudos, analizarlos en registros de productos, validar cada registro, escribir los buenos en el catálogo y reportar lo que pasó. Con el tiempo las copias se desviaron. La importación CSV rechaza precios negativos; la importación JSON lo olvidó. La importación JSON escribe en un solo lote; la importación CSV escribe fila por fila y es diez veces más lenta. Solo una de ellas reporta las filas omitidas, así que el tablero de operaciones muestra números que no se pueden comparar. Cuando el equipo del catálogo pidió que cada importación registrara su duración, hubo que cambiar tres archivos, y uno se quedó sin cambiar.

Los pasos que realmente difieren son pocos: cómo traer los datos y cómo analizarlos. Todo lo que los rodea (validación, escritura, reporte, medición de tiempo) debería ser idéntico y estar escrito una sola vez. Quieres una forma de fijar la secuencia y los pasos compartidos en un solo lugar mientras cada fuente aporta su propia forma de traer y analizar.

## Contexto y fuerzas

- **Una secuencia estable con pasos variables.** El orden de las operaciones es el mismo para cada variante; solo difieren algunos pasos.
- **Las invariantes deben cumplirse para todas las variantes.** Una subclase nueva no debe saltarse la validación, el manejo de errores ni el reporte.
- **La duplicación ya provocó desviaciones.** Copias del mismo flujo discrepan de formas que nadie quiso.
- **Quienes extienden deberían hacer lo mínimo.** Agregar una fuente debería significar escribir dos métodos, no reimplementar el flujo.
- **La herencia acopla fuertemente.** Las subclases dependen de los detalles internos y del orden de llamadas de la clase base, y los cambios en la clase base se propagan hacia abajo.
- **El lenguaje puede no ayudar.** TypeScript no tiene la palabra clave `final`, así que nada impide que una subclase sobrescriba el método plantilla mismo.

## Solución

Escribe el algoritmo una vez como un método en una clase base abstracta: el método plantilla. Haz que llame en orden a un conjunto de métodos de paso. Marca como abstractos los pasos que toda subclase debe proporcionar. Da a los pasos opcionales una implementación predeterminada que las subclases pueden sobrescribir; a estos se les llama métodos gancho. Las subclases implementan los pasos abstractos y sobrescriben los ganchos que les importan, y nunca sobrescriben el método plantilla mismo.

Los participantes son:

- **Clase abstracta**: define el método plantilla (`run` abajo) y declara las operaciones primitivas que llama.
- **Operaciones primitivas**: pasos abstractos que las subclases deben implementar, como `fetchRaw` y `parse`.
- **Ganchos**: pasos con un valor predeterminado razonable, a menudo vacío, que las subclases pueden sobrescribir, como `shouldSkip` y `afterImport`.
- **Clases concretas**: implementan las operaciones primitivas y cualquier gancho, por ejemplo `SupplierCsvImport` y `PartnerApiImport`.

El control fluye de la clase base a la subclase, no al revés. La subclase no llama al framework; el framework llama a la subclase cuando es el momento. Esta inversión se conoce como el [Principio de Hollywood](../principio-de-hollywood/) ("no nos llames, nosotros te llamamos") y es una forma a pequeña escala de [inversión de control](https://en.wikipedia.org/wiki/Inversion_of_control).

## Estructura

```mermaid
classDiagram
    class CatalogImport {
        <<abstract>>
        +run() Promise~ImportSummary~
        #fetchRaw()* Promise~string~
        #parse(raw)* ProductRecord[]
        #shouldSkip(record) boolean
        #afterImport(summary) Promise~void~
    }
    class SupplierCsvImport {
        #fetchRaw() Promise~string~
        #parse(raw) ProductRecord[]
        #shouldSkip(record) boolean
    }
    class PartnerApiImport {
        #fetchRaw() Promise~string~
        #parse(raw) ProductRecord[]
        #afterImport(summary) Promise~void~
    }
    CatalogImport <|-- SupplierCsvImport
    CatalogImport <|-- PartnerApiImport
```

Quien llama invoca `run()` en cualquier importación. `run()` vive solo en `CatalogImport`: llama a `fetchRaw`, luego a `parse`, luego para cada registro a `shouldSkip` y a la validación compartida, luego escribe y luego llama a `afterImport`. Los métodos marcados con asterisco son abstractos y cada subclase debe aportarlos; los demás son ganchos con valores predeterminados. Las subclases nunca ven la secuencia, solo sus propios pasos.

## Ejemplo

La clase base es dueña del flujo, las reglas de validación, la medición de tiempo y el reporte. Las subclases no pueden olvidar ninguno de ellos.

```typescript
interface ProductRecord {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

interface ImportSummary {
  source: string;
  imported: number;
  skipped: number;
  rejected: { row: number; reason: string }[];
  durationMs: number;
}

interface ProductRepository {
  upsertMany(records: readonly ProductRecord[]): Promise<void>;
}

function validationProblem(r: ProductRecord): string | undefined {
  if (!/^[A-Z0-9-]{3,32}$/.test(r.sku)) return `invalid SKU "${r.sku}"`;
  if (!Number.isInteger(r.priceCents) || r.priceCents < 0) return "price must be a non-negative integer";
  if (!Number.isInteger(r.stock) || r.stock < 0) return "stock must be a non-negative integer";
  return undefined;
}

abstract class CatalogImport {
  protected abstract readonly source: string;

  constructor(private readonly repository: ProductRepository) {}

  // The template method. Subclasses must not override it.
  async run(): Promise<ImportSummary> {
    const started = Date.now();
    const records = this.parse(await this.fetchRaw());

    const accepted: ProductRecord[] = [];
    const rejected: ImportSummary["rejected"] = [];
    let skipped = 0;

    records.forEach((record, index) => {
      if (this.shouldSkip(record)) {
        skipped++;
        return;
      }
      const problem = validationProblem(record);
      if (problem) rejected.push({ row: index + 1, reason: problem });
      else accepted.push(record);
    });

    await this.repository.upsertMany(accepted);

    const summary: ImportSummary = {
      source: this.source,
      imported: accepted.length,
      skipped,
      rejected,
      durationMs: Date.now() - started,
    };
    await this.afterImport(summary);
    return summary;
  }

  // Primitive operations: every import must supply these.
  protected abstract fetchRaw(): Promise<string>;
  protected abstract parse(raw: string): ProductRecord[];

  // Hooks: sensible defaults, override when needed.
  protected shouldSkip(_record: ProductRecord): boolean {
    return false;
  }
  protected async afterImport(_summary: ImportSummary): Promise<void> {}
}
```

Cada importación concreta es pequeña y solo dice lo que es distinto en su fuente:

```typescript
class SupplierCsvImport extends CatalogImport {
  protected readonly source = "acme-supplier-csv";

  constructor(repository: ProductRepository, private readonly feedUrl: string) {
    super(repository);
  }

  protected async fetchRaw(): Promise<string> {
    const response = await fetch(this.feedUrl, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`feed download failed: ${response.status}`);
    return response.text();
  }

  // Header: sku,name,price,stock. The supplier never quotes fields.
  protected parse(raw: string): ProductRecord[] {
    return raw
      .trim()
      .split("\n")
      .slice(1)
      .map((line) => {
        const [sku = "", name = "", price = "", stock = ""] = line.split(",");
        return { sku, name, priceCents: Math.round(Number(price) * 100), stock: Number(stock) };
      });
  }

  // The supplier includes sample rows for its own testing.
  protected shouldSkip(record: ProductRecord): boolean {
    return record.sku.startsWith("SAMPLE-");
  }
}

class PartnerApiImport extends CatalogImport {
  protected readonly source = "marketplace-partner-api";

  constructor(
    repository: ProductRepository,
    private readonly baseUrl: string,
    private readonly token: string,
    private readonly notify: (message: string) => Promise<void>,
  ) {
    super(repository);
  }

  protected async fetchRaw(): Promise<string> {
    const response = await fetch(new URL("/v1/products?status=active", this.baseUrl), {
      headers: { authorization: `Bearer ${this.token}` },
    });
    if (!response.ok) throw new Error(`partner API failed: ${response.status}`);
    return response.text();
  }

  protected parse(raw: string): ProductRecord[] {
    const body = JSON.parse(raw) as { items: { id: string; title: string; price_cents: number; qty: number }[] };
    return body.items.map((i) => ({ sku: i.id, name: i.title, priceCents: i.price_cents, stock: i.qty }));
  }

  // The partner wants to hear about rejected rows so they can fix their data.
  protected async afterImport(summary: ImportSummary): Promise<void> {
    if (summary.rejected.length > 0) {
      await this.notify(`${summary.rejected.length} products rejected in tonight's import`);
    }
  }
}
```

El planificador trata igual a todas las importaciones:

```typescript
class InMemoryProducts implements ProductRepository {
  readonly bySku = new Map<string, ProductRecord>();
  async upsertMany(records: readonly ProductRecord[]): Promise<void> {
    for (const r of records) this.bySku.set(r.sku, r);
  }
}

const catalog = new InMemoryProducts();
const imports: CatalogImport[] = [
  new SupplierCsvImport(catalog, "https://feeds.acme-supplies.example/products.csv"),
  new PartnerApiImport(catalog, "https://api.partner.example", "token-from-vault", async (m) => console.warn(m)),
];

for (const job of imports) {
  const s = await job.run();
  console.log(`${s.source}: ${s.imported} imported, ${s.skipped} skipped, ${s.rejected.length} rejected in ${s.durationMs} ms`);
}
```

Cuando el equipo del catálogo pida la próxima regla nueva, como rechazar productos con nombre vacío, el cambio va en una función y todas las importaciones la recogen.

Para comparar, esta es la misma idea con composición en lugar de herencia. El esqueleto se vuelve una función y los pasos se vuelven un objeto de funciones, que es la [Estrategia](../estrategia/) aplicada a cada paso:

```typescript
interface ImportSteps {
  source: string;
  fetchRaw(): Promise<string>;
  parse(raw: string): ProductRecord[];
  shouldSkip?(record: ProductRecord): boolean;
}

async function runImport(steps: ImportSteps, repository: ProductRepository): Promise<number> {
  const records = steps.parse(await steps.fetchRaw()).filter((r) => !steps.shouldSkip?.(r));
  const valid = records.filter((r) => validationProblem(r) === undefined);
  await repository.upsertMany(valid);
  return valid.length;
}
```

Ambas versiones fijan la secuencia en un solo lugar. La versión con clases te da acceso protegido y un hogar natural para los métodos auxiliares compartidos; la versión con funciones es más fácil de probar, combinar y reconfigurar en tiempo de ejecución.

## Cuándo usarlo

- Varias clases implementan el mismo algoritmo con pequeñas diferencias, y las partes duplicadas empezaron a desviarse.
- Estás escribiendo un framework o una biblioteca y quieres ofrecer puntos de extensión garantizando que la preparación, la limpieza, el manejo de errores o el logging siempre se ejecuten.
- El orden de los pasos es una invariante que debes proteger, por ejemplo "validar antes de escribir" o "liberar siempre el candado".
- Las variantes son por naturaleza una familia de tipos que ya comparten una clase base.
- Quieres ofrecer puntos de extensión opcionales (ganchos) con valores predeterminados razonables para que la mayoría de las subclases no sobrescriba nada.
- Frameworks de pruebas con preparación y limpieza alrededor de cada prueba, o manejadores de solicitudes que despachan a manejadores por método.

## Cuándo no usarlo

- Las variantes necesitan cambiar en tiempo de ejecución o combinarse. La herencia fija la elección en la construcción; la [Estrategia](../estrategia/) te permite intercambiar o componer los pasos.
- Varían muchos pasos independientes. Cinco ganchos con dos o tres implementaciones cada uno necesitarían una subclase por combinación; pasa los pasos como objetos separados.
- El lenguaje o la base de código favorecen las funciones. Pasar un callback a una función es el mismo patrón con menos maquinaria; ver [Composición sobre herencia](../composición-sobre-herencia/).
- Las subclases necesitarían sobrescribir la mayoría de los pasos. Entonces no hay un esqueleto compartido, solo un nombre compartido, y obtienes un [Legado rechazado](../legado-rechazado/).
- La jerarquía ya es profunda. Cada nivel que agrega o sobrescribe pasos hace más difícil rastrear el flujo, el [Problema del yoyó](../problema-del-yoyó/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El algoritmo y sus invariantes se escriben una vez | Las subclases quedan fuertemente acopladas a la clase base y a su orden de llamadas |
| Las subclases implementan solo lo que difiere | El flujo se reparte entre clases; tienes que leer hacia arriba y hacia abajo en la jerarquía |
| Los ganchos dan puntos de extensión opcionales con valores predeterminados | Cambiar la clase base puede romper las subclases de formas sorprendentes (el problema de la clase base frágil) |
| Los frameworks pueden garantizar la preparación y la limpieza | La variante queda fija cuando se crea el objeto y no se puede cambiar en tiempo de ejecución |
| Familiar para la mayoría de quienes desarrollan; poca maquinaria extra | Nada en TypeScript impide que una subclase sobrescriba el método plantilla mismo |

La tensión central es herencia contra composición. El Método plantilla es el uso legítimo más limpio de la herencia: la clase base conserva el control y las subclases aportan piezas pequeñas y bien definidas. Aun así hereda los costos de la herencia: acoplamiento fuerte, una [clase base frágil](https://en.wikipedia.org/wiki/Fragile_base_class) y decisiones congeladas en la construcción. Úsalo cuando la familia de variantes sea estable y la clase base esté diseñada para extenderse. Cuando las variantes se multipliquen en varios ejes, o necesites cambiar el comportamiento en tiempo de ejecución, mueve los pasos a objetos que pasas.

## Notas de implementación

- **Protege el método plantilla.** TypeScript no tiene `final`. Documéntalo, considera una regla de lint o conserva el esqueleto en una función independiente que llame a la subclase, para que sobrescribirlo sea imposible.
- **Minimiza las operaciones primitivas.** Cada paso abstracto es una carga para cada subclase. Prefiere unos cuantos pasos abstractos y unos cuantos ganchos sobre muchos pasos diminutos.
- **Nombra los pasos por su papel.** Prefijos como `do` para las primitivas (como en `doGet`) o `before` y `after` para los ganchos le dicen a quien escribe la subclase qué debe y qué puede sobrescribir.
- **Haz que los ganchos se puedan ignorar sin riesgo.** El valor predeterminado de un gancho debería ser no hacer nada o el comportamiento común. Las subclases que sobrescriben un gancho no deberían necesitar llamar a `super`; si deben hacerlo, es fácil olvidarlo.
- **Mantén protegidos los pasos.** Los pasos no son parte de la interfaz pública. Quienes llaman usan el método plantilla; las subclases implementan los pasos. Esto también mantiene a las subclases honestas con el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/), porque cada subclase presenta el mismo contrato público.
- **Combínalo con el Método de fábrica.** Un paso que crea un objeto es un [Método de fábrica](../método-de-fábrica/), el caso especial creacional de este patrón.
- **Prueba el esqueleto con una subclase mínima.** Una subclase de prueba con resultados prefabricados de `fetchRaw` y `parse` ejercita la lógica compartida sin la red. Prueba también directamente cada paso concreto.
- **Llega por refactorización.** Cuando dos clases tienen métodos parecidos, aplica [Extraer superclase](../extraer-superclase/) y luego sube la secuencia compartida a un método plantilla, dejando las diferencias como pasos.

## Usos conocidos

- `java.util.AbstractList` de Java pide a las subclases `get` y `size` y construye encima la iteración, la búsqueda y la igualdad.
- `java.io.InputStream` de Java implementa su `read(byte[], int, int)` masivo en términos del `read()` abstracto de un solo byte.
- `HttpServlet.service` de la API de Servlets de Jakarta (antes Java) despacha a los métodos sobrescribibles `doGet`, `doPost` y relacionados.
- `TestCase` de JUnit 3 ejecuta `setUp`, la prueba y `tearDown` en un orden fijo; `unittest.TestCase` de Python sigue la misma forma.
- Los componentes de clase de React, donde el framework llama métodos del ciclo de vida como `componentDidMount` y `render` que la subclase sobrescribe.

## Patrones relacionados

- [Estrategia](../estrategia/): varía todo el algoritmo, o un paso, mediante composición; el Método plantilla varía los pasos mediante herencia.
- [Método de fábrica](../método-de-fábrica/): un paso de un método plantilla cuyo trabajo es crear un objeto.
- [Principio de Hollywood](../principio-de-hollywood/): la clase base llama a la subclase, no al revés.
- [Composición sobre herencia](../composición-sobre-herencia/): el principio que argumenta a favor de la alternativa basada en funciones cuando las variantes se multiplican.
- [Extraer superclase](../extraer-superclase/): la refactorización que normalmente va primero, antes de formar el método plantilla.
- [Legado rechazado](../legado-rechazado/): el olor cuando las subclases sobrescriben la mayoría de los pasos.
- [Problema del yoyó](../problema-del-yoyó/): lo que pasa cuando los métodos plantilla se apilan a lo largo de una jerarquía profunda.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): el contrato que cada subclase de la plantilla debe respetar.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Template Method.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Presenta el Principio de Hollywood junto con Template Method.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999. La refactorización "Form Template Method" de la primera edición.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver "Form Template Method".
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Un capítulo compara Template Method y Strategy como soluciones por herencia y por delegación al mismo problema.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 18, "Favor composition over inheritance", y el ítem 19, "Design and document for inheritance or else prohibit it".
- Refactoring.Guru, "Template Method". <https://refactoring.guru/design-patterns/template-method>
- Wikipedia, "Template method pattern". <https://en.wikipedia.org/wiki/Template_method_pattern>
