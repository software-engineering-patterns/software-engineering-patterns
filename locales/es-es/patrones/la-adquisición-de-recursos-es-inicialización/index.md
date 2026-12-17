---
title: La adquisición de recursos es inicialización
slug: la-adquisición-de-recursos-es-inicialización
category: object-oriented-design
kind: pattern
summary: Ata cada recurso a la vida de un objeto que lo adquiere al crearse y lo libera automáticamente cuando sale de su ámbito, para que la limpieza ocurra en cada ruta de salida.
aliases:
  - RAII
  - Administración de recursos ligada al ámbito
  - SBRM
  - Resource Acquisition Is Initialization
  - Scope-Bound Resource Management
tags:
  - resource-management
  - exception-safety
  - idiom
  - cpp
related:
  - bloqueo-con-alcance
  - pool-de-conexiones
  - pool-de-objetos
  - arrendamiento
  - concurrencia-estructurada
  - unidad-de-trabajo
---
# La adquisición de recursos es inicialización

## Resumen

La adquisición de recursos es inicialización (RAII, por sus siglas en inglés) ata un recurso, como un descriptor de archivo, un candado, una conexión de base de datos de un pool o una transacción abierta, a un objeto. Crear el objeto adquiere el recurso; el fin del ámbito del objeto lo libera, automáticamente, ya sea que el ámbito termine de forma normal, mediante un `return` anticipado o porque una excepción se está propagando. El idioma viene de C++, donde los destructores lo vuelven el estilo predeterminado. TypeScript y el JavaScript moderno ahora lo soportan directamente con las declaraciones `using` y `await using`.

## También conocido como

RAII; Administración de recursos ligada al ámbito (Scope-Bound Resource Management, SBRM), un nombre que mucha gente encuentra más descriptivo. Las características de lenguaje muy relacionadas tienen otros nombres: `using` en C#, try-with-resources en Java, `with` en Python, `defer` en Go y Swift, y el trait `Drop` en Rust.

## Intención

Hacer imposible olvidar la liberación de un recurso atándola a algo que el lenguaje garantiza que ocurrirá: el fin de un ámbito. Cada tipo de recurso tiene su limpieza escrita una vez, en una clase, en lugar de una vez por cada lugar de uso.

## Problema

Un servicio de inventario mueve existencias entre almacenes. Cada transferencia toma prestada una conexión de un pool de base de datos, abre una transacción, bloquea dos filas de existencias, verifica las cantidades y actualiza ambas filas. Escrito en el estilo clásico, se ve así:

```typescript
async function transferStock(pool: Pool, sku: string, from: string, to: string, qty: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    try {
      const onHand = await readOnHand(client, sku, from);
      if (onHand < qty) return { ok: false as const, reason: "insufficient" };
      await move(client, sku, from, to, qty);
      await client.query("COMMIT");
      return { ok: true as const };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  } finally {
    client.release();
  }
}
```

Mira el `return` anticipado por existencias insuficientes. Se salta tanto el `COMMIT` como el `ROLLBACK`, así que la conexión devuelve al pool con una transacción abierta que retiene candados de filas. La siguiente solicitud que tome prestada esa conexión hereda la transacción de alguien más. En producción esto aparece como esperas de candados misteriosas y, al final, como el agotamiento del pool durante un pico de tráfico, que tumba todo el servicio.

El error no es exótico. Cada función que toca el pool repite el mismo baile de `try`/`finally` anidados, y cada repetición es otra oportunidad de hacer mal una ruta de salida. La recolección de basura no ayuda, porque recupera la memoria en algún momento posterior no especificado y no sabe nada de conexiones de base de datos ni de candados.

## Contexto y fuerzas

- **Los recursos son escasos y externos.** Las conexiones, los descriptores de archivo, los candados y los sockets son limitados, y retenerlos demasiado tiempo perjudica a otras solicitudes.
- **Las funciones tienen muchas rutas de salida.** Los retornos anticipados, los errores lanzados y las promesas rechazadas necesitan todos la misma limpieza.
- **El orden de limpieza importa.** Una transacción debe revertirse antes de que su conexión devuelva al pool; los candados se liberan en el orden inverso al que se adquirieron.
- **La recolección de basura no es determinista.** Los finalizadores pueden ejecutarse tarde o nunca, así que no se les puede confiar nada más que la memoria.
- **El código de limpieza duplicado se pudre.** Cuantos más lugares escriben `finally { release() }`, más lugares terminarán haciéndolo mal.
- **La limpieza también puede fallar.** Un rollback puede lanzar un error mientras ya se propaga un error anterior, y quieres conservar ambos.

## Solución

Envuelve cada tipo de recurso en una pequeña clase. El constructor (o una fábrica asíncrona estática, porque los constructores no pueden ser asíncronos) adquiere el recurso y falla si no puede. Un método de liberación lo suelta, y es seguro llamarlo más de una vez. Luego declara las instancias con una construcción ligada al ámbito para que el lenguaje llame al método de liberación en cada salida del ámbito, en el orden inverso a la declaración.

En C++, esa construcción es el destructor de una variable local. En TypeScript 5.2 y posteriores, es la declaración `using`, que llama a `[Symbol.dispose]()`, o `await using`, que espera `[Symbol.asyncDispose]()`. Vienen de la propuesta Explicit Resource Management de ECMAScript.

Participantes:

- **Recurso**: la cosa externa escasa (conexión, transacción, candado, archivo).
- **Manejador del recurso**: el objeto que es dueño del recurso. Lo adquiere al crearse, lo libera al desecharse y a menudo es la única forma de usar el recurso.
- **Ámbito**: el bloque cuyo fin dispara la liberación. Define exactamente cuánto tiempo se retiene el recurso.
- **Cliente**: declara los manejadores en el ámbito y los usa, sin código de limpieza propio.

El patrón aplica la idea de «escribirlo una vez» en el nivel correcto: cada clase de recurso sabe cómo liberar su recurso, y el lenguaje sabe cuándo.

## Estructura

```mermaid
sequenceDiagram
    participant F as transferStock
    participant C as LeasedConnection
    participant T as Transaction
    F->>C: acquire(pool)
    F->>T: begin(connection)
    F->>T: query, query
    alt success
        F->>T: commit()
    else error or early return
        Note over F: no explicit cleanup code
    end
    Note over F: scope ends
    F->>T: [Symbol.asyncDispose]() rolls back if not committed
    F->>C: [Symbol.dispose]() releases to pool
```

La función adquiere una conexión y luego una transacción sobre ella. Pase lo que pase en el cuerpo, salir del bloque libera primero la transacción (revirtiéndola si no se confirmó) y después la conexión (regresándola al pool). El orden es el inverso a la declaración, que coincide con la dependencia entre ellas.

## Ejemplo

Los manejadores envuelven una interfaz mínima de pool con la forma del popular driver `pg` para PostgreSQL.

```typescript
interface QueryResult { rows: Record<string, unknown>[] }
interface PoolClient {
  query(sql: string, params?: unknown[]): Promise<QueryResult>;
  release(): void;
}
interface Pool { connect(): Promise<PoolClient> }

class LeasedConnection implements Disposable {
  #released = false;
  private constructor(readonly client: PoolClient) {}

  static async acquire(pool: Pool): Promise<LeasedConnection> {
    return new LeasedConnection(await pool.connect());
  }

  [Symbol.dispose](): void {
    if (this.#released) return;
    this.#released = true;
    this.client.release();
  }
}

class Transaction implements AsyncDisposable {
  #finished = false;
  private constructor(private readonly client: PoolClient) {}

  static async begin(client: PoolClient): Promise<Transaction> {
    await client.query("BEGIN");
    return new Transaction(client);
  }

  query(sql: string, params: unknown[] = []): Promise<QueryResult> {
    if (this.#finished) throw new Error("transaction already finished");
    return this.client.query(sql, params);
  }

  async commit(): Promise<void> {
    await this.client.query("COMMIT");
    this.#finished = true;
  }

  async [Symbol.asyncDispose](): Promise<void> {
    if (this.#finished) return;
    this.#finished = true;
    await this.client.query("ROLLBACK");
  }
}
```

La función de negocio ahora contiene solo lógica de negocio. Cada ruta de salida, incluido el retorno anticipado, revierte y libera:

```typescript
type TransferResult = { ok: true } | { ok: false; reason: "insufficient-stock"; onHand: number };

async function transferStock(pool: Pool, sku: string, from: string, to: string, qty: number): Promise<TransferResult> {
  using conn = await LeasedConnection.acquire(pool);
  await using tx = await Transaction.begin(conn.client);

  const { rows } = await tx.query(
    "SELECT on_hand FROM stock WHERE sku = $1 AND warehouse = $2 FOR UPDATE",
    [sku, from],
  );
  const onHand = Number(rows[0]?.on_hand ?? 0);
  if (onHand < qty) return { ok: false, reason: "insufficient-stock", onHand };

  await tx.query("UPDATE stock SET on_hand = on_hand - $1 WHERE sku = $2 AND warehouse = $3", [qty, sku, from]);
  await tx.query(
    "INSERT INTO stock (sku, warehouse, on_hand) VALUES ($1, $2, $3) " +
      "ON CONFLICT (sku, warehouse) DO UPDATE SET on_hand = stock.on_hand + EXCLUDED.on_hand",
    [sku, to, qty],
  );
  await tx.commit();
  return { ok: true };
}

const result = await transferStock(pool, "PUMP-220V", "DAL-1", "PHX-2", 12);
if (!result.ok) console.warn(`Only ${result.onHand} on hand in DAL-1`);
```

Para una limpieza puntual que no merece una clase, `DisposableStack` actúa como guardia de ámbito, y cualquier objeto con un método `[Symbol.dispose]` funciona con `using`:

```typescript
function timed(metric: string, record: (name: string, ms: number) => void): Disposable {
  const started = performance.now();
  return { [Symbol.dispose]: () => record(metric, performance.now() - started) };
}

async function nightlyReorderReport(pool: Pool, record: (name: string, ms: number) => void) {
  using _timer = timed("reports.reorder.duration_ms", record);
  using cleanup = new DisposableStack();
  const conn = cleanup.use(await LeasedConnection.acquire(pool));
  cleanup.defer(() => console.info("reorder report finished"));

  const { rows } = await conn.client.query("SELECT sku FROM stock WHERE on_hand < reorder_point");
  return rows.map((r) => String(r.sku));
}
```

Para compilar esto, apunta a un entorno de ejecución que soporte la administración explícita de recursos o incluye `esnext.disposable` en tu ajuste `lib` y aporta un polyfill para `Symbol.dispose`, `Symbol.asyncDispose` y `DisposableStack`, como describen las notas de la versión 5.2 de TypeScript.

## Cuándo usarlo

- Cualquier recurso que deba liberarse de forma determinista: conexiones de un pool, transacciones, descriptores de archivo, sockets, candados, directorios temporales, suscripciones, procesos hijos.
- Funciones con varias rutas de salida, sobre todo retornos anticipados y errores lanzados.
- Varios recursos adquiridos en secuencia que deben liberarse en orden inverso.
- API de bibliotecas donde quieres que quienes llaman no puedan olvidar la limpieza; devuelve un manejador desechable.
- Pruebas que crean recursos de prueba (archivos temporales, servidores, esquemas de base de datos) que deben desmontarse aunque falle una aserción.

## Cuándo no usarlo

- El recurso es memoria simple en un lenguaje con recolección de basura. Deja que el recolector haga su trabajo.
- La vida del recurso no coincide con ningún ámbito léxico, como una conexión que retiene un objeto de servicio de larga vida o una sesión que abarca muchas solicitudes. Usa propiedad explícita, un [Pool de conexiones](../pool-de-conexiones/) o un [Arrendamiento](../arrendamiento/) con expiración.
- La limpieza debe ocurrir entre procesos o máquinas. La salida de un ámbito en un proceso no puede liberar un candado distribuido si ese proceso se cae; eso necesita arrendamientos y tiempos límite.
- Tu entorno de ejecución y tus herramientas todavía no soportan `using` y no puedes usar un polyfill. Un auxiliar de tipo execute-around, como `withConnection(pool, async (conn) => ...)`, da la misma garantía mediante un callback.
- El manejador escaparía del ámbito, por ejemplo al devolverse o guardarse. Un manejador liberado al que todavía se hace referencia es un error de uso después de liberar esperando a ocurrir.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La limpieza se ejecuta en cada ruta de salida, incluidos los errores y los retornos anticipados | Requiere soporte del lenguaje (destructores, `using`, `with`) o envoltorios disciplinados |
| La lógica de liberación se escribe una vez por tipo de recurso | La vida queda atada a un ámbito, lo que no encaja con todos los recursos |
| La liberación en orden inverso coincide de forma natural con las dependencias | El trabajo oculto al final del ámbito puede sorprender a quienes leen, sobre todo la liberación asíncrona |
| Hace explícita en el código la propiedad de los recursos | Los errores durante la liberación requieren un manejo cuidadoso (TypeScript los envuelve en `SuppressedError`) |
| Se compone con pools, candados y transacciones | Un manejador que escapa de su ámbito se libera mientras todavía se le hace referencia |

La tensión central está entre el control automático y el explícito. RAII saca la limpieza de la vista para que no puedas olvidarla, que es justo lo que hace el código más corto y más seguro, y también lo que hace que el fin de un bloque realice trabajo real, posiblemente lento o fallido. Mantén los métodos de liberación rápidos, idempotentes y silenciosos, y el trato está abrumadoramente a tu favor para cualquier recurso cuya vida tenga forma de ámbito.

## Notas de implementación

- **Haz idempotente la liberación.** Lleva una bandera para que la doble liberación (liberación explícita seguida de la salida del ámbito) sea inofensiva.
- **Adquiere en la fábrica, no después de ella.** Un manejador construido a medias que todavía no adquirió su recurso, o que lo adquirió pero falló más adelante en la construcción, es el error clásico de RAII. Usa una fábrica asíncrona estática y construye el manejador solo después de que la adquisición tenga éxito.
- **No lances errores desde la liberación a la ligera.** Cuando el cuerpo ya lanzó un error, un segundo error de la liberación se envuelve en `SuppressedError` en JavaScript; en C++, lanzar desde un destructor durante la propagación termina el programa.
- **Usa `await using` para la limpieza asíncrona.** Un `using` simple sobre un objeto que solo tiene `Symbol.asyncDispose` es un error de tipo, lo que resulta una barrera de protección útil.
- **Los guardias de candados son el caso canónico.** El `std::lock_guard` de C++ y el patrón [Bloqueo con alcance](../bloqueo-con-alcance/) son RAII especializado en la exclusión mutua.
- **Confirma de forma explícita, revierte de forma implícita.** Para las transacciones, el valor predeterminado seguro al salir del ámbito es revertir; el éxito debe ser un acto deliberado.
- **Pruebas.** Usa un pool falso que cuente las conexiones pendientes y verifica que sea cero después de cada prueba, incluidas las pruebas que ejercitan las rutas de error.

## Usos conocidos

- La biblioteca estándar de C++: `std::unique_ptr`, `std::shared_ptr`, `std::lock_guard`, `std::scoped_lock`, `std::fstream` y los contenedores liberan todos sus recursos en los destructores.
- Rust aplica la idea a cada valor con dueño mediante el trait `Drop`; `MutexGuard` libera su candado cuando se desecha.
- Las sentencias y declaraciones `using` de C# llaman a `IDisposable.Dispose`; el try-with-resources de Java llama a `AutoCloseable.close`; la sentencia `with` de Python llama a los métodos del administrador de contexto.
- TypeScript 5.2 agregó `using` y `await using`, y Node.js y los navegadores modernos han ido agregando soporte nativo para `Symbol.dispose` y `DisposableStack`.

## Patrones relacionados

- [Bloqueo con alcance](../bloqueo-con-alcance/): RAII aplicado a los candados, para que una sección crítica termine exactamente donde termina su ámbito.
- [Pool de conexiones](../pool-de-conexiones/) y [Pool de objetos](../pool-de-objetos/): los manejadores RAII son la forma segura de pedir prestado a un pool y garantizar la devolución.
- [Arrendamiento](../arrendamiento/): propiedad acotada en el tiempo para recursos distribuidos donde no se puede confiar en la salida del ámbito.
- [Concurrencia estructurada](../concurrencia-estructurada/): la misma idea ligada al ámbito aplicada a tareas concurrentes, que no pueden sobrevivir a su bloque.
- [Unidad de trabajo](../unidad-de-trabajo/): a menudo se envuelve en un manejador desechable para que una unidad no confirmada se descarte al salir del ámbito.

## Referencias y lecturas adicionales

- Bjarne Stroustrup, *The Design and Evolution of C++*, Addison-Wesley, 1994. Discute el origen del idioma y del nombre.
- Bjarne Stroustrup, *The C++ Programming Language*, 4.ª edición, Addison-Wesley, 2013.
- Bjarne Stroustrup, «Why doesn't C++ provide a 'finally' construct?», C++ Style and Technique FAQ. <https://www.stroustrup.com/bs_faq2.html#finally>
- cppreference.com, «RAII». <https://en.cppreference.com/w/cpp/language/raii>
- TC39, propuesta «ECMAScript Explicit Resource Management». <https://github.com/tc39/proposal-explicit-resource-management>
- Documentación de TypeScript, notas de la versión «TypeScript 5.2», «using Declarations and Explicit Resource Management». <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- MDN Web Docs, «using». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using>
- Microsoft Learn, «using statement: ensure the correct use of disposable objects». <https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/using>
- Steve Klabnik y Carol Nichols, *The Rust Programming Language*, «Running Code on Cleanup with the Drop Trait». <https://doc.rust-lang.org/book/ch15-03-drop.html>
- Douglas Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Incluye Scoped Locking.
- Wikipedia, «Resource acquisition is initialization». <https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization>
