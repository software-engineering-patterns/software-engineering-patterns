---
title: Pool de objetos
slug: pool-de-objetos
category: object-oriented-design
kind: pattern
summary: Mantén un conjunto acotado de objetos inicializados y reutilizables y préstalos bajo demanda, para que la costosa creación ocurra rara vez y el número de objetos vivos nunca rebase un límite.
aliases:
  - Pool de recursos
  - Pooling
  - Object Pool
  - Resource Pool
tags:
  - creational
  - performance
  - resource-management
related:
  - pool-de-conexiones
  - pool-de-hilos
  - peso-ligero
  - la-adquisición-de-recursos-es-inicialización
  - mamparo
  - contrapresión
  - inicialización-diferida
  - optimización-prematura
---
# Pool de objetos

## Resumen

Un pool de objetos crea objetos costosos por adelantado o a la primera demanda, entrega uno cuando un cliente lo pide y lo recupera cuando el cliente termina, para que el siguiente cliente pueda reutilizarlo. Acota cuántos de esos objetos existen a la vez y hace que los clientes esperen, o fallen rápido, cuando todos están en uso. Los pools de conexiones a bases de datos son el ejemplo más conocido, y el patrón general se aplica a cualquier recurso costoso, reutilizable e intercambiable.

## También conocido como

Pool de recursos (Resource Pool), Pooling. Mark Grand lo cataloga como Object Pool en *Patterns in Java*; Michael Kircher y Prashant Jain describen la forma general como Pooling en *Pattern-Oriented Software Architecture, Volume 3*.

## Intención

Mejorar el rendimiento y controlar el uso de recursos reutilizando objetos que son costosos de crear o limitados en número, en lugar de crear y destruir uno en cada uso.

## Problema

Un servicio de contabilidad genera los PDF de las facturas controlando un navegador headless. Cada generación necesita una página del navegador: arrancar una tarda unos 300 milisegundos y 100 MB de memoria, mientras que generar una factura en una página ya caliente tarda 40 milisegundos. A fin de mes, el servicio genera 50 000 facturas en ráfagas.

La primera implementación abría una página por factura y la cerraba después. El tiempo de generación lo dominaba el arranque, y cerca del 90 por ciento se desperdiciaba. Peor aún, nada limitaba la concurrencia: una ráfaga de 200 solicitudes en paralelo abría 200 páginas, el contenedor se quedaba sin memoria y el orquestador lo mataba, perdiendo todas las generaciones en curso.

El equipo probó mantener una sola página compartida. El rendimiento se desplomó porque ahora las generaciones hacían cola una detrás de otra, y de vez en cuando la factura de un cliente recogía fuentes y cookies que había dejado la generación del cliente anterior.

Lo que el servicio necesita es un número pequeño y fijo de páginas calientes, cada una usada por una sola generación a la vez, limpiada entre usos, reemplazada si falla, y una cola para las solicitudes que llegan cuando todas las páginas están ocupadas.

## Contexto y fuerzas

- **La creación es costosa.** La construcción implica arrancar procesos, handshakes de red, autenticación o asignaciones grandes que empequeñecen el coste de usar el objeto.
- **Los objetos son reutilizables e intercambiables.** Cualquier instancia libre sirve igual de bien a cualquier cliente después de reiniciarla.
- **El recurso es limitado.** La base de datos permite 100 conexiones, la licencia permite 8 puestos, la memoria permite 4 páginas de navegador.
- **La demanda llega en ráfagas.** Sin un límite, los picos crean más objetos de los que el sistema puede sostener.
- **La reutilización arriesga filtrar estado.** Un objeto devuelto sucio puede exponer los datos de un cliente al siguiente.
- **Quienes piden prestado olvidan devolver.** Todo pool debe sobrevivir a clientes que fallan, agotan su tiempo o simplemente nunca liberan.

## Solución

Pon un pool delante de la creación de objetos. Los clientes le piden al pool que adquiera un objeto en lugar de construir uno, y lo devuelven liberándolo cuando terminan. El pool guarda los objetos libres en una lista, crea objetos nuevos solo mientras esté por debajo de su máximo y hace que quienes llaman esperen (con un tiempo límite) cuando todo está en uso. Al liberar, reinicia el objeto y se lo entrega directamente a quien esté esperando o lo devuelve a la lista de libres. Los objetos que no pasan la validación se destruyen y se reemplazan.

Los participantes son:

- **Pool**: es dueño de la lista de libres, el conjunto de prestados, la cola de espera y el límite de tamaño. Expone `acquire`, `release` y `close`, y normalmente un auxiliar `use(fn)` que garantiza la liberación.
- **Fábrica**: sabe crear, reiniciar, validar y destruir el tipo del pool, para que el pool mismo siga siendo genérico.
- **Objeto reutilizable**: el recurso costoso e intercambiable, como una conexión, una página o un búfer.
- **Cliente**: pide prestado un objeto para una unidad de trabajo y lo devuelve pronto.

Un pool no es una caché. Una caché mapea claves a valores específicos y cualquier número de lectores puede compartir una entrada; los objetos de un pool son intercambiables, y cada uno se presta a exactamente un cliente a la vez.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Pool
    participant F as Factory
    C->>P: acquire()
    alt idle object available and valid
        P-->>C: idle object
    else under max size
        P->>F: create()
        F-->>P: new object
        P-->>C: new object
    else pool exhausted
        P-->>P: queue caller until release or timeout
    end
    C->>C: do work
    C->>P: release(object)
    P->>F: reset(object)
    alt a caller is waiting
        P-->>C: hand object to waiting caller
    else
        P->>P: return to idle list
    end
```

La vista del cliente son dos llamadas, adquirir y liberar. Detrás de ellas el pool toma tres decisiones: reutilizar, crear o esperar al adquirir; y reiniciar y entregar, devolver a libres o destruir al liberar. La fábrica aísla todo lo específico del recurso.

## Ejemplo

Un pool genérico basado en promesas. Acota el total de objetos, encola a quienes llaman con un tiempo límite, valida al prestar y al devolver, reinicia entre usos y reemplaza los objetos rotos para que quienes esperan no queden varados.

```typescript
interface PoolFactory<T> {
  create(): Promise<T>;
  destroy(resource: T): Promise<void>;
  validate?(resource: T): boolean;
  reset?(resource: T): Promise<void> | void;
}

interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
}

interface Waiter<T> {
  resolve(resource: T): void;
  reject(error: unknown): void;
}

class PoolTimeoutError extends Error {
  override name = "PoolTimeoutError";
}

class PoolClosedError extends Error {
  override name = "PoolClosedError";
}

class ObjectPool<T> {
  private readonly idle: T[] = [];
  private readonly borrowed = new Set<T>();
  private readonly waiters: Waiter<T>[] = [];
  private creating = 0;
  private closed = false;

  constructor(private readonly factory: PoolFactory<T>, private readonly options: PoolOptions) {}

  async acquire(): Promise<T> {
    if (this.closed) throw new PoolClosedError("pool is closed");

    while (this.idle.length > 0) {
      const candidate = this.idle.pop()!;
      if (this.isValid(candidate)) return this.lend(candidate);
      await this.factory.destroy(candidate);
    }

    if (this.borrowed.size + this.creating < this.options.max) return this.lend(await this.createOne());

    return this.waitForRelease();
  }

  async release(resource: T): Promise<void> {
    if (!this.borrowed.delete(resource)) throw new Error("resource is not borrowed from this pool");
    try {
      await this.factory.reset?.(resource);
    } catch {
      return this.replace(resource);
    }
    if (this.closed || !this.isValid(resource)) return this.replace(resource);

    const waiter = this.waiters.shift();
    if (waiter) waiter.resolve(this.lend(resource));
    else this.idle.push(resource);
  }

  async use<R>(work: (resource: T) => Promise<R>): Promise<R> {
    const resource = await this.acquire();
    try {
      return await work(resource);
    } finally {
      await this.release(resource);
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    for (const waiter of this.waiters.splice(0)) waiter.reject(new PoolClosedError("pool is closed"));
    await Promise.all(this.idle.splice(0).map((r) => this.factory.destroy(r)));
  }

  get stats() {
    return { idle: this.idle.length, borrowed: this.borrowed.size, waiting: this.waiters.length };
  }

  private isValid(resource: T): boolean {
    return this.factory.validate?.(resource) ?? true;
  }

  private lend(resource: T): T {
    this.borrowed.add(resource);
    return resource;
  }

  private async createOne(): Promise<T> {
    this.creating++;
    try {
      return await this.factory.create();
    } finally {
      this.creating--;
    }
  }

  // Destroy a broken object; if someone is waiting, build its replacement for them.
  private async replace(resource: T): Promise<void> {
    await this.factory.destroy(resource);
    const waiter = this.closed ? undefined : this.waiters.shift();
    if (!waiter) return;
    try {
      waiter.resolve(this.lend(await this.createOne()));
    } catch (error) {
      waiter.reject(error);
    }
  }

  private waitForRelease(): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
        reject(new PoolTimeoutError(`no resource free within ${this.options.acquireTimeoutMs} ms`));
      }, this.options.acquireTimeoutMs);
      const waiter: Waiter<T> = {
        resolve: (r) => { clearTimeout(timer); resolve(r); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      };
      this.waiters.push(waiter);
    });
  }
}
```

El servicio de facturas aporta una fábrica para sus páginas de generación y nunca construye una directamente:

```typescript
interface RenderPage {
  readonly crashed: boolean;
  render(html: string): Promise<Uint8Array>;
  clearState(): Promise<void>; // drop cookies, storage, and per-tenant fonts
  close(): Promise<void>;
}

interface Invoice {
  id: string;
  tenantId: string;
  html: string;
}

// Starts a headless browser page; roughly 300 ms and 100 MB each.
declare function openRenderPage(): Promise<RenderPage>;

const pages = new ObjectPool<RenderPage>(
  {
    create: () => openRenderPage(),
    destroy: (page) => page.close(),
    validate: (page) => !page.crashed,
    reset: (page) => page.clearState(),
  },
  { max: 4, acquireTimeoutMs: 10_000 },
);

async function renderInvoice(invoice: Invoice): Promise<Uint8Array> {
  return pages.use((page) => page.render(invoice.html));
}

declare const monthEndBatch: Invoice[];

// 500 invoices at once, never more than 4 pages alive.
const pdfs = await Promise.all(monthEndBatch.slice(0, 500).map(renderInvoice));
console.log(pdfs.length, pages.stats); // 500 { idle: 4, borrowed: 0, waiting: 0 }

// On shutdown:
await pages.close();
```

Las cuatro páginas pagan su coste de arranque una sola vez, la cola de espera absorbe las ráfagas, `clearState` mantiene separados a los clientes y una página que falla se reemplaza en lugar de entregarse a quien llama después.

## Cuándo usarlo

- Los objetos son costosos de crear (arranque de procesos, handshakes de TLS y de autenticación, grandes asignaciones nativas) y baratos de reiniciar.
- Un límite externo restringe cuántos pueden existir: límites de conexiones de la base de datos, puestos de licencia, descriptores de archivo, contextos de GPU.
- Necesitas acotar la concurrencia contra un sistema de destino, para que las solicitudes en exceso esperen en lugar de saturarlo.
- Un bucle en tiempo real (un juego, un motor de audio, una visualización) asigna y descarta muchos objetos de vida corta, y el perfilado muestra pausas de recolección de basura que provocan fotogramas perdidos.
- Los objetos del pool son intercambiables y se pueden devolver a un estado limpio conocido.

## Cuándo no usarlo

- Los objetos son baratos. Los asignadores modernos y los recolectores de basura generacionales hacen casi gratuitos los objetos pequeños de vida corta; meterlos en un pool agrega contabilidad, errores y a menudo vuelve las cosas más lentas. Es la clásica [Optimización prematura](../optimización-prematura/).
- Los objetos no se pueden reiniciar de forma fiable. Reutilizar un objeto que carga estado viejo es un error de corrección y de seguridad a punto de ocurrir.
- Una biblioteca madura ya gestiona un pool del recurso por ti. Usa el [Pool de conexiones](../pool-de-conexiones/) de tu driver de base de datos o el [Pool de hilos](../pool-de-hilos/) de tu plataforma en lugar de escribir el tuyo.
- Quieres compartir un objeto inmutable entre muchos clientes a la vez. Eso es el [Peso ligero](../peso-ligero/); un pool da uso exclusivo de objetos mutables.
- Necesitas valores buscados por clave. Eso es una caché, no un pool.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El coste de creación se paga una vez y se amortiza en muchos usos | Los clientes deben liberar de forma fiable; una fuga termina por agotar el pool |
| Un tope firme protege la memoria y los sistemas de destino | Esperar un objeto libre agrega latencia bajo carga |
| Una cola absorbe las ráfagas en lugar de tumbar el proceso | Los objetos sucios pueden filtrar datos entre clientes si el reinicio es incompleto |
| Menos asignaciones reducen la presión sobre la recolección de basura | Los objetos libres retienen memoria y recursos remotos aunque no se usen |
| Un solo lugar para agregar verificaciones de salud, métricas y límites | Dimensionarlo es difícil: muy pequeño estrangula el rendimiento, muy grande anula el tope |

La tensión central es reutilización contra aislamiento. Cada beneficio de un pool viene de entregar el mismo objeto a distintos clientes a lo largo del tiempo, y cada error de un pool viene del mismo hecho: estado filtrado, objetos filtrados o un objeto roto que se pasa a otro. Usa un pool solo cuando la creación sea demostrablemente costosa o el recurso esté limitado desde fuera, conserva la lógica de reinicio en la fábrica donde no se la puedan saltar y haz automática la liberación con un auxiliar `use` para que ningún cliente tenga que acordarse.

## Notas de implementación

- **Haz automática la liberación.** Expón un auxiliar `use(fn)` con `try`/`finally`, o devuelve un manejador que funcione con las declaraciones `await using` de TypeScript y `Symbol.asyncDispose`. Esto es [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/) aplicado al préstamo.
- **Pon siempre un tiempo límite a la adquisición.** Una espera sin límite convierte una fuga en un cuelgue. Falla rápido con un error claro, y trata ese error como una señal de [Contrapresión](../contrapresión/) para quienes llaman.
- **Valida al prestar, no solo al devolver.** Las conexiones remotas mueren mientras están libres. Verifica a bajo coste al prestar, y ejecuta una verificación periódica de libres o una vida máxima para los objetos que envejecen mal.
- **Dimensiona a partir de mediciones.** Parte del límite externo y de la capacidad del sistema de destino, no del número de solicitudes entrantes. En bases de datos, un pool pequeño a menudo rinde más que uno grande porque la base de datos misma tiene núcleos limitados.
- **Separa los pools por dependencia.** Un pool por sistema de destino evita que una dependencia lenta agote los recursos de las demás, que es el patrón [Mamparo](../mamparo/).
- **Crea de forma perezosa o calienta de forma anticipada.** El ejemplo crea bajo demanda, que es la [Inicialización perezosa](../inicialización-diferida/). Precalentar un número mínimo de objetos al arrancar elimina la latencia de la primera solicitud a costa de un arranque más lento.
- **Detecta fugas.** Registra la pila o el identificador de la solicitud al adquirir y registra en el log los objetos retenidos más allá de un umbral. La mayoría de los pools de producción ofrecen esto como un ajuste de «detección de fugas».
- **Expón métricas.** Libres, prestados, en espera, tiempo de espera y fallos de creación te dicen cuándo el pool es demasiado pequeño o cuándo una dependencia no está sana.

## Usos conocidos

- Pools de conexiones a bases de datos como HikariCP para Java y la clase `Pool` de node-postgres.
- `ArrayPool<T>` de .NET para búferes reutilizables y `Microsoft.Extensions.ObjectPool` para objetos generales en ASP.NET Core.
- `sync.Pool` de Go, un pool de objetos temporales que el recolector de basura puede vaciar en cualquier momento, usado para búferes en la biblioteca estándar.
- Apache Commons Pool, la biblioteca genérica de pools de Java detrás de varios pools de conexiones.
- Los motores de juegos usan pools para balas, partículas y enemigos para evitar asignaciones durante el juego, como describe *Game Programming Patterns* de Robert Nystrom.

## Patrones relacionados

- [Pool de conexiones](../pool-de-conexiones/): la especialización más común, para conexiones a bases de datos y de red.
- [Pool de hilos](../pool-de-hilos/): agrupa trabajadores y agrega una cola de tareas; envías trabajo en lugar de pedir prestado un objeto.
- [Peso ligero](../peso-ligero/): comparte objetos inmutables entre muchos clientes a la vez; un pool presta objetos mutables a un cliente a la vez.
- [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/): ata la liberación al ámbito para que quienes piden prestado no puedan olvidarla.
- [Mamparo](../mamparo/): usa pools separados y acotados para aislar los fallos entre dependencias.
- [Contrapresión](../contrapresión/): un pool agotado es una señal natural de contrapresión para quienes llaman desde arriba.
- [Inicialización perezosa](../inicialización-diferida/): los pools a menudo crean sus miembros de forma perezosa, hasta el máximo.
- [Optimización prematura](../optimización-prematura/): la trampa de meter en un pool objetos baratos sin medir.

## Referencias y lecturas adicionales

- Mark Grand, *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*, Wiley, 1998. Cataloga Object Pool como un patrón creacional.
- Michael Kircher y Prashant Jain, *Pattern-Oriented Software Architecture, Volume 3: Patterns for Resource Management*, Wiley, 2004. Describe Pooling junto con Lazy Acquisition, Eager Acquisition, Leasing y Evictor.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, «Object Pool». <https://gameprogrammingpatterns.com/object-pool.html>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 6, «Avoid creating unnecessary objects», advierte contra meter en pools objetos ligeros.
- Microsoft, «Object reuse with ObjectPool in ASP.NET Core». <https://learn.microsoft.com/en-us/aspnet/core/performance/objectpool>
- Microsoft, referencia de la clase `ArrayPool<T>`. <https://learn.microsoft.com/en-us/dotnet/api/system.buffers.arraypool-1>
- Biblioteca estándar de Go, documentación de `sync.Pool`. <https://pkg.go.dev/sync#Pool>
- El proyecto HikariCP y su artículo de wiki «About Pool Sizing». <https://github.com/brettwooldridge/HikariCP>
- Wikipedia, «Object pool pattern». <https://en.wikipedia.org/wiki/Object_pool_pattern>
