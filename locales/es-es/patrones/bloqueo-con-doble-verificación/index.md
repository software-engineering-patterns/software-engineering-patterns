---
title: Bloqueo con doble verificación
slug: bloqueo-con-doble-verificación
category: concurrency
kind: pattern
summary: Revisa una condición sin candado y, solo si parece no cumplirse, toma el candado y revisa de nuevo antes de hacer el trabajo caro de una sola vez.
aliases:
  - Optimización de bloqueo con doble verificación
  - DCL
  - Double-Checked Locking
  - Double-Checked Locking Optimization
tags:
  - concurrency
  - lazy-initialization
  - locking
  - memory-model
related:
  - inicialización-diferida
  - singleton
  - bloqueo-con-alcance
  - interfaz-segura-para-hilos
  - objeto-monitor
  - futuro-y-promesa
  - candado-de-lectura-escritura
---
# Bloqueo con doble verificación

## Resumen

El bloqueo con doble verificación protege una pieza de trabajo de una sola vez (o que rara vez se repite), como construir un objeto compartido o refrescar una credencial en caché. Quienes llaman primero prueban la condición sin ningún candado; solo cuando parece no cumplirse adquieren el candado, prueban de nuevo y hacen el trabajo si todavía se necesita. El camino rápido cuesta una lectura, el camino lento es correcto, y el trabajo ocurre exactamente una vez aunque lleguen muchas personas que llaman juntas. También es uno de los patrones peor implementados más famosos del software, así que los detalles importan.

## También conocido como

Optimización de bloqueo con doble verificación (Double-Checked Locking Optimization, el nombre que usan Douglas Schmidt y Tim Harrison, y POSA2). A menudo se abrevia como DCL.

## Intención

Reducir el coste de adquirir un candado en un camino caliente cuando el candado solo se necesita la primera vez (o la rara vez) que una condición se vuelve falsa, garantizando a la vez que el trabajo protegido se ejecute una vez y que quien llame vea su resultado completamente terminado.

## Problema

Tu servicio de facturación llama a un proveedor de pagos que usa credenciales de cliente de [OAuth](https://en.wikipedia.org/wiki/OAuth). Cada solicitud necesita un token de acceso, y un token dura una hora. Obtener uno es lento (un viaje redondo por la red) y el proveedor lo limita por tasa.

La primera versión revisa «¿tengo un token fresco?» y obtiene uno si no. Con poco tráfico funciona. Luego un despliegue reinicia el servicio en horas pico, y llegan 200 solicitudes en el primer segundo. Cada una ve «no hay token», cada una llama al extremo de tokens, y el proveedor rechaza la mayoría por exceder su límite de tasa. Esas solicitudes fallan, y la expiración de la siguiente hora dispara la misma estampida a menor escala. Esa es una [condición de carrera](https://en.wikipedia.org/wiki/Race_condition) con una [manada atronadora](https://en.wikipedia.org/wiki/Thundering_herd_problem) incluida.

La corrección obvia es poner toda la secuencia de «revisar y quizá obtener» bajo un candado. Es correcta, pero ahora cada solicitud, durante toda la hora en que el token es válido, se forma en un candado solo para leer una cadena que casi nunca cambia. En un entorno de ejecución multihilo esa serialización aparece como contención en cada solicitud; en un entorno de ejecución asíncrono agrega un salto de cola y convierte solicitudes concurrentes en una fila india cuando cualquiera de ellas tarda en liberar.

Quieres el candado solo cuando puede importar: cuando el token falta o está vencido.

## Contexto y fuerzas

- **La condición casi siempre ya se cumple.** La inicialización ocurre una vez; el refresco ocurre una vez por hora. Las lecturas ocurren miles de veces por segundo.
- **El trabajo protegido no debe ejecutarse dos veces.** El trabajo duplicado desperdicia dinero, dispara límites de tasa o, para los verdaderos singletons, crea dos instancias que deberían ser una.
- **Los candados cuestan algo en cada adquisición**, incluso los que no tienen contención, y los candados con contención serializan a quienes llaman.
- **Quienes leen nunca deben ver un resultado a medio construir.** En muchas plataformas, sin un orden de memoria explícito, otro hilo puede observar la referencia a un objeto nuevo antes de observar los campos del objeto. Esta es la fuerza que rompió el patrón durante años.
- **A menudo existen alternativas más simples.** Muchos lenguajes ya incluyen una primitiva perezosa o de una sola vez que hace todo esto correctamente.

## Solución

Prueba la condición dos veces: una sin el candado y otra con él.

1. Lee el estado compartido sin bloquear. Si la condición se cumple (el objeto existe, el token está fresco), retorna de inmediato. Este es el camino rápido, y se toma casi siempre.
2. Si no, adquiere el candado.
3. Lee el estado compartido de nuevo, bajo el candado. Otra persona que llama pudo haber completado el trabajo mientras esperabas. Si la condición ahora se cumple, libera el candado y retorna.
4. Todavía no se cumple: haz el trabajo, construye el resultado por completo, y solo entonces publícalo en el campo compartido.
5. Libera el candado.

Los participantes son:

- **Estado protegido**: el campo compartido que guarda el resultado (el singleton, el token, la configuración analizada).
- **Condición**: el predicado que dice si se necesita el trabajo («¿está asignado el campo?», «¿el token sigue fresco?»).
- **Candado**: un [mutex](https://en.wikipedia.org/wiki/Lock_(computer_science)) que serializa el camino lento.
- **Inicializador**: el trabajo caro que se ejecuta como máximo una vez por cada transición necesaria.

La regla crítica es la publicación segura. La primera lectura sin candado del paso 1 es una lectura que no está sincronizada con la escritura del paso 4. En la Java Virtual Machine (JVM) antes de Java 5, y en C++ antes de C++11, los compiladores y los procesadores podían reordenar los almacenamientos que construyen un objeto con el almacenamiento que publica su dirección. Quien leía podía ver una referencia no nula a un objeto cuyo constructor no había terminado de forma visible. La corrección es una [barrera de memoria](https://en.wikipedia.org/wiki/Memory_barrier): en Java, declara el campo `volatile` (que el [modelo de memoria de Java](https://en.wikipedia.org/wiki/Java_memory_model) revisado en JSR 133 hizo suficiente); en C++11 y posteriores, usa `std::atomic` con orden de adquisición y liberación, o simplemente usa `std::call_once` o una variable estática local de la función.

## Estructura

```mermaid
flowchart TD
    A[Caller needs the resource] --> B{First check: ready? no lock}
    B -- yes --> R[Return cached result]
    B -- no --> C[Acquire lock]
    C --> D{Second check: ready? under lock}
    D -- yes --> E[Release lock] --> R
    D -- no --> F[Do the expensive work]
    F --> G[Publish complete result]
    G --> E
```

La mayoría de quienes llaman van directo de la primera revisión al regreso y nunca tocan el candado. Cuando la condición no se cumple, quienes llaman se forman en el candado. El primero que pasa hace el trabajo y publica. Cada quien detrás de él encuentra la condición cumplida en su segunda revisión y retorna sin repetir el trabajo. Quita la segunda revisión y cada quien en la fila repite el trabajo por turnos, que es el error que querías corregir.

## Ejemplo

JavaScript ejecuta tu código en un solo hilo, así que no hay memoria rasgada de la cual preocuparse, pero `await` crea exactamente la misma carrera de revisar y luego actuar: entre «falta el token» y «guarda el token nuevo», cualquier número de otras solicitudes pueden ejecutarse. Este proveedor de tokens en TypeScript usa bloqueo con doble verificación con un pequeño mutex asíncrono.

```typescript
export class AsyncMutex {
  private tail: Promise<void> = Promise.resolve();

  async runExclusive<T>(work: () => Promise<T>): Promise<T> {
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((resolve) => (release = resolve));
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }
}

export interface AccessToken {
  value: string;
  expiresAt: number; // epoch milliseconds
}

export class TokenProvider {
  private token: AccessToken | undefined;
  private readonly refreshLock = new AsyncMutex();

  constructor(
    private readonly fetchToken: () => Promise<AccessToken>,
    private readonly refreshSkewMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async getToken(): Promise<string> {
    const current = this.token;
    if (current && this.isFresh(current)) return current.value; // first check, no lock

    return this.refreshLock.runExclusive(async () => {
      const latest = this.token;
      if (latest && this.isFresh(latest)) return latest.value; // second check, under lock

      const fresh = await this.fetchToken();
      this.token = fresh; // publish only a complete token
      return fresh.value;
    });
  }

  /** Called when the provider rejects a token early (revoked, rotated keys). */
  invalidate(rejected: string): void {
    if (this.token?.value === rejected) this.token = undefined;
  }

  private isFresh(token: AccessToken): boolean {
    return token.expiresAt - this.refreshSkewMs > this.now();
  }
}
```

Aquí está conectado a un cliente de pagos. El método `invalidate` compara valores para que una solicitud lenta que tiene un token antiguo no pueda descartar uno más nuevo que otra solicitud ya obtuvo.

```typescript
const tokens = new TokenProvider(async () => {
  const response = await fetch("https://auth.payments.example.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.PAYMENTS_CLIENT_ID ?? "",
      client_secret: process.env.PAYMENTS_CLIENT_SECRET ?? "",
    }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`token endpoint returned ${response.status}`);
  const body = (await response.json()) as { access_token: string; expires_in: number };
  return { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1_000 };
});

export async function capturePayment(paymentId: string, amountCents: number): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await tokens.getToken();
    const response = await fetch(`https://api.payments.example.com/v1/payments/${paymentId}/capture`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ amountCents }),
    });
    if (response.status === 401 && attempt === 0) {
      tokens.invalidate(token); // token was rejected early; refresh once and retry
      continue;
    }
    if (!response.ok) throw new Error(`capture failed with ${response.status}`);
    return;
  }
}

// After a restart, 200 concurrent captures trigger exactly one token request.
await Promise.all(pendingCaptures.map((p) => capturePayment(p.id, p.amountCents)));

declare const pendingCaptures: { id: string; amountCents: number }[];
```

Para la inicialización pura de una sola vez en JavaScript, existe un modismo aún más simple: guarda en caché la promesa misma (`this.ready ??= this.load()`). La primera persona que llama crea la promesa de forma síncrona, y cada una posterior espera la misma, así que no se necesita candado. El bloqueo con doble verificación se gana su lugar cuando la condición puede volverse falsa de nuevo (expiración, invalidación) o cuando un intento fallido no debe quedarse en caché para siempre.

## Cuándo usarlo

- Un recurso compartido es caro de crear o refrescar, se necesita en un camino caliente y casi siempre ya está disponible.
- La creación duplicada es dañina: choca con un límite de tasa, cuesta dinero, abre conexiones extra o rompe un invariante de «solo una instancia».
- El valor puede expirar o invalidarse, así que una primitiva simple de «inicializar una vez» no encaja.
- Tu plataforma te da una forma clara y documentada de publicar con seguridad (`volatile` en Java, atómicos con adquisición y liberación en C++ o Rust, o un bucle de eventos de un solo hilo).
- El perfilado muestra que el candado en el camino de lectura de verdad cuesta algo.

## Cuándo no usarlo

- Tu lenguaje tiene una primitiva perezosa o de una sola vez integrada (`Lazy<T>` en .NET, `OnceLock` en Rust, `sync.Once` en Go, el modismo de la clase contenedora en Java, las variables estáticas locales de función en C++11). Úsala; codifica el mismo patrón correctamente.
- No puedes explicar el modelo de memoria de tu plataforma lo suficientemente bien como para demostrar que la lectura sin candado es segura. La versión rota pasa todas las pruebas en x86 y falla en producción en hardware más débil.
- El objeto es barato de crear. La inicialización anticipada al arrancar elimina el problema por completo.
- El candado no tiene contención y el camino no es caliente. Un candado simple alrededor de toda la revisión es más simple y correcto.
- El estado protegido es una colección mutable que quienes llaman siguen leyendo y escribiendo. El bloqueo con doble verificación protege la publicación de un valor, no el acceso continuo; usa un [Candado de lectura-escritura](../candado-de-lectura-escritura/) o un [Objeto monitor](../objeto-monitor/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El camino rápido cuesta solo una lectura, sin adquirir el candado | Es notoriamente fácil equivocarse; la forma rota parece correcta |
| Garantiza que el trabajo caro se ejecute una vez por cada transición necesaria | La corrección depende del modelo de memoria del lenguaje, no solo del código |
| Evita los refrescos en manada atronadora de credenciales y cachés compartidas | Dos revisiones y un candado son más difíciles de leer que una primitiva perezosa |
| Funciona para valores que expiran, a diferencia de las primitivas de inicialización de una sola vez | Quienes llegan durante un refresco lento todavía esperan en el candado |
| Es fácil agregar observabilidad alrededor del camino lento | La gestión de fallos (¿qué pasa si la inicialización lanza un error?) necesita un diseño explícito |

La tensión central está entre la velocidad en el camino común y la confianza en la corrección. El patrón existe puramente como una optimización, y su lectura sin candado es exactamente el tipo de carrera de datos que los modelos de memoria están diseñados para hacer indefinida o sorprendente. Paga por el ingenio solo cuando puedas mostrar que el candado importa, y prefiere una primitiva de biblioteca que otra persona ya demostró correcta. Cuando sí lo escribas a mano, mantenlo pequeño, comenta la razón de ambas revisiones y mantén el paso de publicación como una sola asignación de un valor completamente construido.

## Notas de implementación

- **Publica una vez, publica completo.** Construye el objeto en una variable local y asígnalo al campo compartido en un solo paso al final. Nunca asignes el campo y luego lo llenes.
- **Marca el campo correctamente.** Java necesita `volatile` en el campo. C++ necesita `std::atomic<T*>` con `memory_order_acquire` en la lectura y `memory_order_release` en la escritura. En .NET, usa `Volatile.Read` y `Volatile.Write` o, mejor, `Lazy<T>`.
- **Copia a una local antes de revisar.** Lee el campo compartido una vez en una variable local y prueba la local, como hace el ejemplo. Leer el campo dos veces puede devolver dos valores distintos.
- **Decide qué significa un fallo.** Si la inicialización lanza un error, deja el campo sin asignar para que la siguiente persona que llama pueda intentarlo de nuevo. Guardar en caché para siempre una promesa rechazada es un error común en el modismo de «guardar la promesa en caché».
- **Refresca antes de la expiración.** Un margen (el ejemplo usa 60 segundos) significa que quienes llaman refrescan mientras el token antiguo todavía funciona, así que las solicitudes en curso no fallan en el límite.
- **Prueba con concurrencia.** Lanza muchas llamadas concurrentes contra un inicializador falso que cuente las llamadas y se resuelva lento, y luego verifica que el recuento sea uno. En lenguajes con hilos, agrega pruebas de estrés en hardware con orden débil como ARM, y usa herramientas como ThreadSanitizer o jcstress.
- **Memoria compartida en JavaScript.** Si alguna vez compartes estado entre worker threads con `SharedArrayBuffer`, las mismas preocupaciones del modelo de memoria vuelven; usa operaciones de `Atomics` tanto para la primera revisión como para la publicación.

## Usos conocidos

- `System.Lazy<T>` de .NET en su modo seguro para hilos y `LazyInitializer.EnsureInitialized` implementan el patrón por ti.
- `std::sync::OnceLock` de Rust y `sync.Once` de Go usan una revisión atómica en el camino rápido seguida de un camino lento con candado.
- C++11 garantiza la inicialización segura para hilos de las variables estáticas locales de función, y los compiladores típicamente la implementan con una revisión de una variable guardiana seguida de un candado.
- Muchas bibliotecas cliente de OAuth protegen el refresco del token con una revisión, un candado y una segunda revisión, como en el ejemplo.

## Patrones relacionados

- [Inicialización diferida](../inicialización-diferida/): la idea más amplia de posponer la creación hasta el primer uso; el bloqueo con doble verificación es una forma segura para hilos de hacerlo.
- [Singleton](../singleton/): el cliente clásico del patrón, y el escenario en el que su ruptura se hizo famosa.
- [Bloqueo con alcance](../bloqueo-con-alcance/): asegura que el candado del camino lento siempre se libere, incluso cuando la inicialización lanza un error.
- [Interfaz segura para hilos](../interfaz-segura-para-hilos/): otro patrón de POSA2 para mantener el coste del bloqueo fuera de las llamadas internas.
- [Objeto monitor](../objeto-monitor/): la alternativa más simple, siempre con candado, cuando el acceso es continuo en lugar de una sola vez.
- [Futuro y promesa](../futuro-y-promesa/): guardar en caché una promesa compartida es el modismo de JavaScript sin candado para la inicialización de una sola vez.
- [Candado de lectura-escritura](../candado-de-lectura-escritura/): la herramienta correcta cuando los datos protegidos se leen y se modifican repetidamente, no solo se publican una vez.

## Referencias y lecturas adicionales

- Douglas C. Schmidt y Tim Harrison, «Double-Checked Locking: An Optimization Pattern for Efficiently Initializing and Accessing Thread-safe Objects», en *Pattern Languages of Program Design 3*, Addison-Wesley, 1997. La descripción original del patrón. <https://www.dre.vanderbilt.edu/~schmidt/PDF/DC-Locking.pdf>
- Douglas Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Incluye el patrón Double-Checked Locking Optimization.
- Scott Meyers y Andrei Alexandrescu, «C++ and the Perils of Double-Checked Locking», *Dr. Dobb's Journal*, 2004. <https://www.aristeia.com/Papers/DDJ_Jul_Aug_2004_revised.pdf>
- David Bacon, Joshua Bloch, Jeff Bogda y colegas, «The 'Double-Checked Locking is Broken' Declaration». <https://www.cs.umd.edu/~pugh/java/memoryModel/DoubleCheckedLocking.html>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, capítulo 16, «The Java Memory Model». <https://jcip.net/>
- Microsoft, «Lazy<T> Class», documentación de la API de .NET. <https://learn.microsoft.com/en-us/dotnet/api/system.lazy-1>
- Documentación de la biblioteca estándar de Rust, «OnceLock». <https://doc.rust-lang.org/std/sync/struct.OnceLock.html>
- Documentación de la biblioteca estándar de Go, paquete `sync` (`Once`). <https://pkg.go.dev/sync>
- Wikipedia, «Double-checked locking». <https://en.wikipedia.org/wiki/Double-checked_locking>
