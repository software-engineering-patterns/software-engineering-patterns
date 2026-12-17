---
title: Inicialización diferida
slug: inicialización-diferida
category: object-oriented-design
kind: pattern
summary: Retrasa la creación de un objeto, el cálculo de un valor o la adquisición de un recurso hasta la primera vez que realmente se necesita, y conserva el resultado para cada uso posterior.
aliases:
  - Instanciación perezosa
  - Inicialización bajo demanda
  - Lazy Initialization
  - Lazy Instantiation
  - Initialization on Demand
tags:
  - creational
  - performance
  - startup-time
related:
  - carga-diferida
  - evaluación-perezosa
  - memoización
  - singleton
  - bloqueo-con-doble-verificación
  - proxy
  - futuro-y-promesa
  - pool-de-objetos
---
# Inicialización diferida

## Resumen

La inicialización diferida reemplaza «constrúyelo en el constructor» por «constrúyelo la primera vez que alguien lo pida y luego recuérdalo». El primer acceso paga el coste y cada acceso posterior obtiene el valor guardado. Acorta el arranque y se salta trabajo que una ejecución dada nunca necesita, a cambio de mover ese coste, y cualquier fallo, a un primer uso impredecible.

## También conocido como

Instanciación perezosa (Lazy Instantiation), Inicialización bajo demanda (Initialization on Demand). Kircher y Jain describen la forma de administración de recursos como Lazy Acquisition en *Pattern-Oriented Software Architecture, Volume 3*.

## Intención

Diferir la creación de un objeto costoso, el cálculo de un valor caro o la adquisición de un recurso escaso hasta el momento en que se requiere por primera vez, y hacer ese trabajo como máximo una vez.

## Problema

Un servicio de checkout se ejecuta como una función serverless. Cada arranque en frío construye el mismo conjunto de colaboradores en el ámbito del módulo: analiza desde disco una tabla de impuestos por código postal de 40 000 filas, compila unos cientos de reglas antifraude y abre una conexión al almacén de datos de informes.

La mayoría de las invocaciones son simples actualizaciones del carrito que no necesitan nada de esto. Aun así, cada arranque en frío paga por los tres, lo que agrega cerca de 1,2 segundos antes del primer byte. La conexión al almacén es lo peor: solo la usa un endpoint de informes de fin de día, pero cada instancia abre una, y en los días de mucha carga cientos de instancias agotan el límite de conexiones del almacén mientras están ociosas.

La corrección obvia, «créalo cuando se necesite», tiene sus propias trampas. Si dos solicitudes concurrentes en una instancia fría ven «todavía no creado», ambas abren una conexión al almacén y una se fuga. Si el primer intento falla porque la red tuvo un tropiezo, una caché ingenua guarda el fallo y cada solicitud posterior también falla. Y si la tabla de impuestos se carga de forma perezosa durante el checkout de un cliente, ese cliente espera los 400 milisegundos extra en lugar del despliegue.

## Contexto y fuerzas

- **Parte del trabajo es costoso y a menudo no se usa.** Muchas ejecuciones nunca tocan una dependencia dada, así que construirla de forma anticipada desperdicia tiempo y memoria.
- **El tiempo de arranque importa.** Los arranques en frío, las herramientas de línea de comandos, las suites de pruebas y las aplicaciones de escritorio resultan lentos cuando todo se construye por adelantado.
- **Los recursos escasos deberían retenerse solo cuando se necesitan.** Las conexiones, los descriptores de archivo y las licencias son limitados.
- **El primer acceso concurrente es real.** Los hilos, o las llamadas asíncronas que se solapan en JavaScript, pueden competir por inicializar lo mismo.
- **Los fallos se desplazan.** Un error que habría tumbado el arranque ahora sale a la superficie a la mitad de una solicitud.
- **La latencia se vuelve desigual.** Quien llama primero paga por todos; la latencia de cola sufre.

## Solución

Reemplaza el campo que guarda el objeto por un contenedor que empieza vacío. Al acceder, si el contenedor está vacío, ejecuta la inicialización, guarda el resultado y devuélvelo; si no, devuelve el resultado guardado. Envuelve el paso de verificar y luego crear para que quienes llaman primero de forma concurrente compartan una sola inicialización en lugar de que cada uno empiece la suya, y decide de forma explícita qué pasa cuando la inicialización falla.

Los participantes son:

- **Cliente**: lee el valor a través de un accesor, sin saber si se acaba de crear.
- **Contenedor perezoso**: guarda «todavía no inicializado», «inicializando» o el valor. `Lazy<T>` y `AsyncLazy<T>` abajo son contenedores.
- **Fábrica**: la función que hace el trabajo costoso, ejecutada como máximo una vez por cada inicialización exitosa.

En código síncrono de un solo hilo, el contenedor es una simple verificación de nulo. En JavaScript asíncrono, guarda la promesa en lugar del valor, para que quienes llegan durante la inicialización esperen la misma promesa. En lenguajes multihilo, usa la primitiva segura para hilos de la plataforma (`Lazy<T>` de .NET, `by lazy` de Kotlin, `OnceLock` de Rust, el modismo de la clase contenedora de Java) en lugar de escribir a mano un [Bloqueo con doble verificación](../bloqueo-con-doble-verificación/).

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Uninitialized
    Uninitialized --> Initializing : first access
    Initializing --> Ready : factory succeeds
    Initializing --> Uninitialized : factory fails (retry on next access)
    Ready --> Ready : later access returns stored value
```

El contenedor empieza sin inicializar. El primer acceso ejecuta la fábrica; los accesos que llegan durante la inicialización la esperan en lugar de empezar otra. El éxito lleva al contenedor a listo, donde se queda. El fallo lo devuelve al estado sin inicializar, para que un error transitorio no envenene cada llamada posterior. Algunos diseños guardan los fallos a propósito; elijas lo que elijas, hazlo explícito.

## Ejemplo

Dos contenedores pequeños cubren la mayoría de las necesidades. El síncrono protege contra la inicialización reentrante; el asíncrono comparte la promesa en curso y la limpia si falla.

```typescript
type LazyState<T> =
  | { kind: "pending"; factory: () => T }
  | { kind: "initializing" }
  | { kind: "ready"; value: T };

class Lazy<T> {
  #state: LazyState<T>;

  constructor(factory: () => T) {
    this.#state = { kind: "pending", factory };
  }

  get value(): T {
    const state = this.#state;
    if (state.kind === "ready") return state.value;
    if (state.kind === "initializing") throw new Error("Circular lazy initialization");
    this.#state = { kind: "initializing" };
    try {
      const value = state.factory();
      this.#state = { kind: "ready", value };
      return value;
    } catch (error) {
      this.#state = state; // allow a retry on the next access
      throw error;
    }
  }

  get isInitialized(): boolean {
    return this.#state.kind === "ready";
  }
}

class AsyncLazy<T> {
  #promise: Promise<T> | undefined;

  constructor(private readonly factory: () => Promise<T>) {}

  get(): Promise<T> {
    this.#promise ??= this.factory().catch((error: unknown) => {
      this.#promise = undefined; // do not cache the failure
      throw error;
    });
    return this.#promise;
  }
}
```

Los servicios guardan campos perezosos en lugar de campos construidos de forma anticipada:

```typescript
import { readFileSync } from "node:fs";

class TaxService {
  // 40,000 rows; parsed only if this instance ever computes tax.
  readonly #ratesByPostalCode = new Lazy(() => {
    const rows = readFileSync("data/tax-rates.csv", "utf8").trim().split("\n").slice(1);
    return new Map(rows.map((row): [string, number] => {
      const [postalCode = "", ratePercent = "0"] = row.split(",");
      return [postalCode, Number(ratePercent)];
    }));
  });

  taxCents(postalCode: string, subtotalCents: number): number {
    const rate = this.#ratesByPostalCode.value.get(postalCode) ?? 0;
    return Math.round((subtotalCents * rate) / 100);
  }
}

interface Warehouse {
  query<Row>(sql: string, params: unknown[]): Promise<Row[]>;
}

declare function connectWarehouse(url: string): Promise<Warehouse>;

class RevenueReports {
  readonly #warehouse: AsyncLazy<Warehouse>;

  constructor(url: string) {
    this.#warehouse = new AsyncLazy(() => connectWarehouse(url));
  }

  async monthlyRevenue(month: string): Promise<number> {
    const db = await this.#warehouse.get();
    const [row] = await db.query<{ total_cents: number }>(
      "select sum(total_cents) as total_cents from orders where to_char(placed_at, 'YYYY-MM') = $1",
      [month],
    );
    return row?.total_cents ?? 0;
  }
}
```

Uso en una instancia fría. Las actualizaciones del carrito nunca tocan ninguno de los campos perezosos. Cuando el endpoint de informes recibe tres solicitudes concurrentes, comparten un solo intento de conexión:

```typescript
const tax = new TaxService();          // instant: nothing parsed yet
const reports = new RevenueReports("postgres://reports.internal:5432/warehouse");

console.log(tax.taxCents("94103", 4_999)); // first call parses the table

const [oct, nov, dec] = await Promise.all([
  reports.monthlyRevenue("2026-10"),
  reports.monthlyRevenue("2026-11"),
  reports.monthlyRevenue("2026-12"),
]);
// connectWarehouse ran once; all three queries used the same connection.
```

Si `connectWarehouse` rechaza, las tres llamadas ven el error, el contenedor se reinicia y la siguiente solicitud lo vuelve a intentar. Sin el `catch` en `AsyncLazy`, un tropiezo de red de cinco segundos rompería los informes hasta que la instancia se reciclara.

## Cuándo usarlo

- Un objeto es costoso de construir y muchas ejecuciones del programa nunca lo usan: funcionalidades opcionales, endpoints poco usados, clientes de informe de errores.
- El tiempo de arranque es visible para el usuario o se cobra: arranques en frío serverless, herramientas de línea de comandos, el lanzamiento de apps móviles y de escritorio, suites de pruebas grandes.
- Un recurso escaso como una conexión o una licencia solo debería adquirirlo la instancia que lo necesita.
- Un valor depende de configuración o contexto que no está disponible en el momento de la construcción, pero sí lo estará en el primer uso.
- Estás rompiendo un ciclo en el orden de construcción, donde dos objetos se necesitan mutuamente, y uno puede diferir su acceso.
- Una propiedad calculada es costosa y el objeto es inmutable, así que calcularla una vez y guardarla es seguro.

## Cuándo no usarlo

- El objeto es barato. El contenedor, la verificación y la indirección cuestan más que el trabajo que difieres.
- El objeto siempre se usa. No ahorras nada y mueves el coste del arranque a la primera solicitud, donde le duele a un cliente en lugar de a un despliegue.
- La latencia predecible importa más que el tiempo de arranque. Los sistemas de trading, el control en tiempo real y las rutas de solicitud con objetivos estrictos de latencia de cola deberían calentarse de forma anticipada.
- Un fallo debería detener el despliegue. Una URL de base de datos mal configurada que se detecta al arrancar hace fallar una verificación de salud y se revierte; detectada de forma perezosa, hace fallar las solicitudes de los clientes.
- Necesitas carga perezosa de objetos de dominio relacionados desde una base de datos. Eso es la [Carga diferida](../carga-diferida/), que lidia con identidad, sesiones y recuento de consultas que un contenedor simple ignora.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Arranque más rápido y menos memoria cuando las funcionalidades no se usan | Quien llama primero paga el coste completo, lo que eleva la latencia de cola |
| Los recursos escasos se retienen solo donde se necesitan | Los errores de configuración y de conexión aparecen tarde, a la mitad de las solicitudes |
| Puede romper ciclos en el orden de construcción | El primer acceso concurrente requiere cuidado en todos los lenguajes, incluido JavaScript asíncrono |
| El contenedor es una abstracción única y reutilizable | Depurar es más difícil: «¿cuándo se creó esto?» depende del historial en tiempo de ejecución |
| Evita trabajo que depende de información todavía no disponible | Las transiciones de estado ocultas vuelven las pruebas dependientes del orden si se comparten instancias |

La tensión central es coste de arranque contra coste del primer uso. La inicialización diferida no elimina trabajo; lo mueve a un momento posterior y menos predecible, y a quien sea que llegue primero. Ese trato es excelente cuando gran parte del trabajo nunca ocurre y malo cuando siempre ocurre. Mide qué trabajo necesita realmente tu ejecución típica, difiere ese y calienta el resto de forma explícita antes de recibir tráfico.

## Notas de implementación

- **Guarda la promesa, no el valor, en código asíncrono.** Guardar solo el valor resuelto deja una ventana en la que cada llamada concurrente empieza su propia inicialización.
- **Decide cómo se comportan los fallos.** Limpiar el contenedor permite que los errores transitorios se curen; guardar el fallo evita martillar una dependencia rota. Si reintentas, agrega un backoff.
- **Usa las primitivas de la plataforma para los hilos.** `Lazy<T>` y `LazyInitializer` de .NET, `by lazy` de Kotlin (sincronizado por omisión), el modismo de la clase contenedora de inicialización bajo demanda de Java y `OnceLock` y `LazyLock` de Rust son todos correctos bajo concurrencia. El bloqueo con doble verificación escrito a mano estaba famosamente roto en Java antes del modelo de memoria de Java 5 y sigue siendo fácil de hacer mal.
- **Evita los singletons perezosos como globales ocultos.** La inicialización diferida es una forma común de implementar un [Singleton](../singleton/), y la combinación oculta tanto el momento de creación como las dependencias. Prefiere inyectar un contenedor perezoso.
- **No la confundas con la Evaluación perezosa ni con la Memoización.** La [Evaluación perezosa](../evaluación-perezosa/) es una estrategia a nivel del lenguaje para diferir expresiones. La [Memoización](../memoización/) guarda resultados por argumento; la inicialización diferida es su caso sin argumentos.
- **Oculta la pereza detrás de una interfaz cuando quienes llaman no deben saberlo.** Un [Proxy](../proxy/) virtual implementa la interfaz real e inicializa el objeto real en la primera llamada.
- **Ofrece una ruta de calentamiento.** Expón una forma de forzar la inicialización (llamar a `.value` o `.get()` desde una verificación de disponibilidad) para que producción pueda elegir el comportamiento anticipado sin cambios de código.
- **Prueba ambas rutas.** Verifica que la construcción no hace trabajo, que el primer acceso sí lo hace, que el primer acceso concurrente inicializa una vez y que un fallo seguido de un éxito se recupera.

## Usos conocidos

- `System.Lazy<T>` y `LazyInitializer` de .NET, con modos configurables de seguridad para hilos.
- El delegado `lazy` de Kotlin, `lazy var` de Swift y `lazy val` de Scala.
- `functools.cached_property` de Python, que calcula un atributo en el primer acceso y lo guarda en la instancia.
- `std::sync::OnceLock` y `LazyLock` de Rust en la biblioteca estándar.
- El modismo de la clase contenedora de inicialización bajo demanda de Java, que se apoya en la garantía de la JVM de que una clase se inicializa en su primer uso.
- Los navegadores soportan `loading="lazy"` en imágenes e iframes, difiriendo las solicitudes de red hasta que el elemento se acerca al área visible.

## Patrones relacionados

- [Carga diferida](../carga-diferida/): el patrón empresarial de Fowler para cargar objetos de dominio desde una base de datos bajo demanda; la inicialización diferida es una de sus técnicas de implementación.
- [Evaluación perezosa](../evaluación-perezosa/): la contraparte a nivel del lenguaje, donde las expresiones se evalúan solo cuando se necesitan sus valores.
- [Memoización](../memoización/): guarda resultados para cada entrada distinta; la inicialización diferida guarda el único resultado de un cálculo sin argumentos.
- [Singleton](../singleton/): a menudo se implementa de forma perezosa, aunque son ideas independientes.
- [Bloqueo con doble verificación](../bloqueo-con-doble-verificación/): una técnica de implementación segura para hilos con trampas bien conocidas.
- [Proxy](../proxy/): un proxy virtual oculta la inicialización diferida detrás de la interfaz del objeto real.
- [Futuro y promesa](../futuro-y-promesa/): el contenedor asíncrono guarda una promesa para que las llamadas concurrentes compartan una sola inicialización.
- [Pool de objetos](../pool-de-objetos/): los pools suelen crear sus miembros de forma perezosa, hasta un máximo.

## Referencias y lecturas adicionales

- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 83, «Use lazy initialization judiciously».
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. Trata la publicación segura, el modismo de la clase contenedora de inicialización diferida y por qué el bloqueo con doble verificación falla sin un modelo de memoria adecuado.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Lazy Load». <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Michael Kircher y Prashant Jain, *Pattern-Oriented Software Architecture, Volume 3: Patterns for Resource Management*, Wiley, 2004. Describe Lazy Acquisition y su contraparte, Eager Acquisition.
- Microsoft, «Lazy Initialization», documentación de .NET. <https://learn.microsoft.com/en-us/dotnet/framework/performance/lazy-initialization>
- Documentación de Kotlin, «Delegated properties», sección sobre propiedades perezosas. <https://kotlinlang.org/docs/delegated-properties.html>
- David Bacon, Joshua Bloch y otros, «The 'Double-Checked Locking is Broken' Declaration». <https://www.cs.umd.edu/~pugh/java/memoryModel/DoubleCheckedLocking.html>
- Wikipedia, «Lazy initialization». <https://en.wikipedia.org/wiki/Lazy_initialization>
