---
title: Almacenamiento local de hilo
slug: almacenamiento-local-de-hilo
category: concurrency
kind: pattern
summary: Dale a cada hilo (o a cada cadena de llamadas asíncronas) su propia copia de una variable lógicamente global, alcanzada mediante un punto de acceso compartido, para que no necesite candados y nunca se filtre entre solicitudes concurrentes.
aliases:
  - Almacenamiento específico de hilo
  - Almacenamiento local asíncrono
  - Propagación de contexto
  - Thread-Local Storage
  - Thread-Specific Storage
  - Async Local Storage
  - Context Propagation
tags:
  - concurrency
  - posa2
  - context
  - observability
related:
  - singleton
  - objeto-monitor
  - pool-de-hilos
  - copia-en-escritura
  - bloqueo-con-doble-verificación
  - concurrencia-estructurada
---
# Almacenamiento local de hilo

## Resumen

El almacenamiento local de hilo permite que muchos hilos usen un nombre lógicamente global, como `currentRequest` o `errno`, mientras cada hilo en realidad lee y escribe su propia copia privada. Como ninguna copia se comparte, no se necesita ningún candado. En los entornos de ejecución asíncronos como Node.js, la misma idea se aplica a una cadena de llamadas asíncronas en lugar de a un hilo, y recibe nombres como almacenamiento local asíncrono o propagación de contexto.

## También conocido como

Almacenamiento específico de hilo (Thread-Specific Storage), el nombre que usa POSA2. Async Local Storage (Node.js), `AsyncLocal<T>` (.NET), las variables de contexto (`contextvars` de Python) y la propagación de contexto (OpenTelemetry) son las variantes asíncronas.

## Intención

Permitir que varios hilos usen un punto de acceso lógicamente global para obtener un objeto que es local a cada hilo, sin incurrir en el costo de un candado en cada acceso y sin pasar el objeto por la firma de cada función.

## Problema

Un servicio de agendas multiinquilino maneja solicitudes de citas para cientos de clínicas. Cada línea de registro debe llevar el ID de correlación y el ID del inquilino de la solicitud para que soporte pueda rastrear una queja. Cada consulta a la base de datos debe ir al esquema del inquilino. Cada llamada saliente al proveedor de SMS debe reenviar el ID de correlación en un encabezado.

La primera versión pasaba un parámetro `ctx` por cada función. Funcionaba, pero `ctx` ahora aparece en cuatrocientas firmas, incluidas funciones auxiliares puras que solo lo pasan para que algo tres capas más abajo pueda registrar. Agregar un campo al contexto no toca nada, pero agregar registro a una función auxiliar que no recibía `ctx` significa cambiar a cada quien la llama hacia arriba en la pila.

Alguien propuso un `let currentTenant` a nivel de módulo. Eso funciona en una prueba y falla en producción: el servicio maneja muchas solicitudes de forma concurrente, y mientras la solicitud A espera a la base de datos, la solicitud B sobrescribe `currentTenant`. Cuando A se reanuda, escribe la cita de A en la clínica de B. Una variable global compartida entre trabajo concurrente es una [condición de carrera](https://en.wikipedia.org/wiki/Race_condition) con una ergonomía excelente.

Lo que quieres es algo que se lea como una variable global pero sea privado para cada unidad de trabajo concurrente.

## Contexto y fuerzas

- **Algunos datos son ambientales.** Los IDs de correlación, la persona usuaria actual, la configuración regional, un manejador de transacción y los spans de trazas son relevantes en todas partes y no le pertenecen a ninguna función en particular.
- **Los parámetros explícitos son honestos pero ruidosos.** Hacen visibles las dependencias y también entierran el código de negocio bajo la plomería.
- **Las variables globales compartidas son cómodas pero inseguras** en cuanto hay más de una solicitud en vuelo.
- **Los candados alrededor de una variable global compartida no ayudan.** El problema no son las escrituras a medias; es que cada solicitud necesita un valor distinto.
- **El estado escondido daña la facilidad de prueba.** Todo lo que una función lee de forma implícita debe prepararse en cada prueba que la llama.

## Solución

Proporciona un punto de acceso que use cada hilo, y haz que se resuelva tras bambalinas a un objeto por hilo.

Los participantes, como los describe POSA2, son:

- **Proxy del objeto específico de hilo**: el único nombre global que usa el código de aplicación, como `requestContext.get()`. Busca el objeto del hilo que llama.
- **Clave**: un identificador para esta variable local de hilo en particular, creado una sola vez.
- **Fábrica de claves**: crea las claves y, en algunas implementaciones, registra funciones de limpieza.
- **Conjunto de objetos específicos de hilo**: una tabla de la que es dueño cada hilo y que mapea las claves a los objetos de ese hilo. Como solo el hilo dueño toca su tabla, las búsquedas no necesitan candado.
- **Objeto específico de hilo**: el valor en sí, uno por hilo por clave.

La mayoría de los lenguajes integran esto. C y C++ tienen `thread_local` y `pthread_key_create`, Java tiene `ThreadLocal<T>`, Rust tiene `thread_local!`, y .NET tiene `[ThreadStatic]` y `ThreadLocal<T>`.

En el código asíncrono una solicitud no es dueña de un hilo: salta entre hilos, o comparte un solo hilo con todas las demás solicitudes. Los valores locales de hilo se filtrarían de una solicitud a otra. Por eso los entornos de ejecución asíncronos atan el almacenamiento a la cadena lógica de llamadas en su lugar. Cuando empieza una solicitud, ejecutas su manejador dentro de un contexto; cada callback, continuación de promesa y temporizador creado desde ese manejador hereda el contexto, y las demás solicitudes nunca lo ven.

## Estructura

```mermaid
flowchart LR
    subgraph ReqA["Request A call chain"]
        A1["handler"] --> A2["bookingService"] --> A3["logger"]
    end
    subgraph ReqB["Request B call chain"]
        B1["handler"] --> B2["bookingService"] --> B3["logger"]
    end
    P["requestContext.get()"]
    A3 --> P
    B3 --> P
    P --> SA["Store for A: tenant clinic-17, corr 9f2c"]
    P --> SB["Store for B: tenant clinic-42, corr 77ab"]
```

Ambas cadenas de llamadas usan la misma función, `requestContext.get()`, y los mismos caminos de código. El entorno de ejecución enruta cada búsqueda al almacén que le pertenece a la cadena que llama, así que el logger en la solicitud A ve la clínica 17 y el logger en la solicitud B ve la clínica 42, aun cuando las dos solicitudes se intercalan en un solo hilo.

## Ejemplo

Node.js proporciona `AsyncLocalStorage` en `node:async_hooks`. Este ejemplo lo envuelve en un contexto de solicitud pequeño y tipado, y luego lo usa para el registro, el enrutamiento por inquilino y la propagación de encabezados salientes.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

export interface RequestContext {
  readonly correlationId: string;
  readonly tenantId: string;
  readonly userId: string | undefined;
  readonly startedAt: number;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const requestContext = {
  run<T>(context: RequestContext, fn: () => Promise<T>): Promise<T> {
    return storage.run(context, fn);
  },

  get(): RequestContext {
    const ctx = storage.getStore();
    if (!ctx) throw new Error("no request context: called outside requestContext.run()");
    return ctx;
  },

  tryGet(): RequestContext | undefined {
    return storage.getStore();
  },
};

export const log = {
  info(message: string, fields: Record<string, unknown> = {}): void {
    const ctx = requestContext.tryGet();
    console.log(
      JSON.stringify({
        level: "info",
        message,
        correlationId: ctx?.correlationId,
        tenantId: ctx?.tenantId,
        elapsedMs: ctx ? Date.now() - ctx.startedAt : undefined,
        ...fields,
      }),
    );
  },
};
```

El contexto es inmutable. Si una pieza de código necesita agregar algo (una persona usuaria autenticada, por ejemplo), empieza un `run` anidado con un objeto nuevo en lugar de mutar el compartido. Ahora el código de negocio, que no recibe ningún parámetro de contexto:

```typescript
interface Db {
  query<T>(schema: string, sql: string, params: unknown[]): Promise<T[]>;
}
declare const db: Db;

async function findOpenSlots(clinicRoomId: string, day: string): Promise<string[]> {
  const { tenantId } = requestContext.get();
  const rows = await db.query<{ starts_at: string }>(
    `tenant_${tenantId}`,
    "select starts_at from slots where room_id = $1 and day = $2 and booked = false",
    [clinicRoomId, day],
  );
  log.info("slots loaded", { count: rows.length });
  return rows.map((r) => r.starts_at);
}

async function sendConfirmationSms(phone: string, text: string): Promise<void> {
  const { correlationId } = requestContext.get();
  await fetch("https://sms.example.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-correlation-id": correlationId },
    body: JSON.stringify({ to: phone, text }),
  });
}

export async function bookAppointment(roomId: string, day: string, phone: string): Promise<string> {
  const slots = await findOpenSlots(roomId, day);
  if (slots.length === 0) throw new Error("no open slots");
  await sendConfirmationSms(phone, `Your appointment is booked for ${slots[0]}`);
  log.info("appointment booked", { slot: slots[0] });
  return slots[0]!;
}
```

Finalmente, el borde del sistema establece el contexto una vez por solicitud:

```typescript
import { createServer } from "node:http";

createServer((req, res) => {
  const context: RequestContext = {
    correlationId: String(req.headers["x-correlation-id"] ?? randomUUID()),
    tenantId: String(req.headers["x-tenant-id"] ?? "unknown"),
    userId: undefined,
    startedAt: Date.now(),
  };

  void requestContext.run(context, async () => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const slot = await bookAppointment(
        url.searchParams.get("room") ?? "",
        url.searchParams.get("day") ?? "",
        url.searchParams.get("phone") ?? "",
      );
      res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify({ slot }));
    } catch (error) {
      log.info("booking failed", { error: String(error) });
      res.writeHead(409).end();
    }
  });
}).listen(8080);
```

Dos solicitudes para clínicas distintas pueden intercalarse en cada `await` de arriba, y cada una todavía registra, consulta y llama hacia afuera con su propio inquilino e ID de correlación. Las funciones de negocio se mantienen libres de plomería, y el único lugar que sabe cómo se crea el contexto es la frontera de la solicitud.

## Cuándo usarlo

- Datos transversales con alcance de solicitud (IDs de correlación, spans de trazas, inquilino, configuración regional, la persona usuaria actual) se necesitan en lo profundo de la pila de llamadas por código que por lo demás no tiene nada que ver con ellos.
- Una caché o un búfer por hilo evita la contención de candados en un camino crítico, por ejemplo, un generador de números aleatorios, un formateador de fechas o una arena de asignación por hilo.
- Estás envolviendo una API heredada que reporta resultados mediante una variable global, como el [errno](https://en.wikipedia.org/wiki/Errno.h) de C, y debes hacerla segura para hilos.
- Un framework necesita atar un recurso, como una transacción de base de datos, a la unidad de trabajo actual para que las llamadas anidadas se unan a ella automáticamente.

## Cuándo no usarlo

- Los datos son una entrada real de la lógica de la función. Un cálculo de precio que depende de la moneda del cliente debería recibir la moneda como parámetro, para que la dependencia sea visible y fácil de probar.
- Los hilos vienen de un [Pool de hilos](../pool-de-hilos/) y no puedes limpiar de forma confiable los valores al final de cada tarea. Los valores se filtran a la siguiente tarea que reutiliza el hilo, que es como los datos de un cliente terminan en la línea de registro de otro.
- Necesitas compartir estado entre hilos. Eso pide un [Objeto monitor](../objeto-monitor/) u otra estructura sincronizada, no copias privadas.
- El "contexto" en realidad es configuración global que nunca varía por solicitud. Una constante simple de módulo o un [Singleton](../singleton/) es más simple.
- En los entornos de ejecución asíncronos, no uses en absoluto el almacenamiento local de hilo para los datos de las solicitudes; usa la variante local asíncrona, porque muchas solicitudes comparten un solo hilo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin candados: cada hilo o cadena de llamadas es dueño de su copia | Dependencia escondida: las funciones leen datos que no aparecen en su firma |
| Quita los parámetros de contexto de cientos de firmas | Las pruebas deben preparar el contexto, o el código falla a la distancia |
| Hace seguras para hilos las APIs heredadas basadas en variables globales | Los valores se filtran entre tareas cuando no se limpian los hilos de un pool |
| Permite que los frameworks propaguen trazas y transacciones automáticamente | Las variantes asíncronas tienen un costo extra medible por operación asíncrona |
| Un solo punto de acceso es fácil de encontrar y cambiar | Fácil de usar en exceso hasta que se vuelve un cajón de sastre de estado global |

La tensión central está entre lo explícito y la comodidad. Cada valor que mueves al almacenamiento local de hilo desaparece de las firmas de las funciones, lo que quita ruido y también quita información. Resérvalo para los datos verdaderamente ambientales (quién, qué inquilino, qué traza) y conserva en los parámetros todo lo que cambie el resultado de una función.

## Notas de implementación

- **Limpia los hilos de los pools.** En Java, llama a `ThreadLocal.remove()` en un bloque `finally` al final de cada tarea. Los valores filtrados causan revolturas de datos y, en los servidores de aplicaciones, fugas de memoria de los classloaders.
- **Haz inmutables los valores del contexto.** Mutar un objeto de contexto compartido desde una tarea hija también lo cambia para la madre y las hermanas. Crea un contexto nuevo y ejecuta la hija dentro de él en su lugar.
- **Conoce dónde se rompe la propagación.** El contexto asíncrono sobrevive a `await`, a los temporizadores y a las cadenas de promesas, pero puede perderse en pools de hilos personalizados, en algunos complementos nativos y en emisores de eventos registrados antes de que existiera el contexto. Prueba los caminos que importan.
- **Falla de forma ruidosa cuando falta el contexto.** Un `get()` que lanza un error, como el de arriba, encuentra de inmediato un `run()` faltante; un `tryGet()` es para código, como el logger, que puede ejecutarse fuera de las solicitudes.
- **Los worker threads son aparte.** En Node.js, las variables a nivel de módulo ya son por worker, que es almacenamiento local de hilo gratis, pero nada se propaga a través de `postMessage` a menos que lo envíes.
- **Hilos virtuales de Java y concurrencia estructurada.** `ScopedValue` de Java ofrece una alternativa inmutable y acotada a `ThreadLocal` que le va bien a muchos hilos baratos y encaja con la [Concurrencia estructurada](../concurrencia-estructurada/).

## Usos conocidos

- La biblioteca estándar de C hace local de hilo a `errno` en los programas multihilo, el ejemplo que motiva el artículo original del patrón.
- `ThreadLocal` de Java lo usan `TransactionSynchronizationManager` y `SecurityContextHolder` de Spring, y el contexto de diagnóstico mapeado (MDC) de los frameworks de registro Log4j y Logback.
- `AsyncLocalStorage` de Node.js sostiene el contexto de solicitud y el trazado en el SDK de JavaScript de OpenTelemetry.
- `AsyncLocal<T>` de .NET lleva `Activity.Current` para el trazado distribuido a través de `await`.
- El módulo `contextvars` de Python proporciona estado local de contexto que funciona correctamente con las tareas de `asyncio`.

## Patrones relacionados

- [Singleton](../singleton/): una instancia para todo el proceso; el almacenamiento local de hilo da una instancia por hilo detrás de un punto de acceso global parecido.
- [Objeto monitor](../objeto-monitor/): la respuesta opuesta al estado compartido, sincronizando el acceso a una sola copia en lugar de darle a cada hilo la suya.
- [Pool de hilos](../pool-de-hilos/): la fuente principal de fugas locales de hilo, porque los hilos sobreviven a las tareas que fijan los valores.
- [Copia en escritura](../copia-en-escritura/): otra forma de evitar los candados, compartiendo instantáneas inmutables.
- [Bloqueo con doble verificación](../bloqueo-con-doble-verificación/): POSA2 lo usa para crear cada clave específica de hilo exactamente una vez.
- [Concurrencia estructurada](../concurrencia-estructurada/): los valores de contexto con alcance y heredados encajan de forma natural en los árboles de tareas.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> El capítulo 5 cubre Thread-Specific Storage.
- Douglas C. Schmidt, Timothy H. Harrison y Nat Pryce, "Thread-Specific Storage for C/C++: An Object Behavioral Pattern for Accessing per-Thread State Efficiently", conferencia Pattern Languages of Programs (PLoP), 1997. <https://www.dre.vanderbilt.edu/~schmidt/PDF/TSS-pattern.pdf>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, sección 3.3, "Thread Confinement". <https://jcip.net/>
- Documentación de Node.js, "Asynchronous context tracking". <https://nodejs.org/api/async_context.html>
- Oracle, API de Java SE 21, "ThreadLocal". <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/ThreadLocal.html>
- Microsoft, ".NET API reference: AsyncLocal<T> Class". <https://learn.microsoft.com/en-us/dotnet/api/system.threading.asynclocal-1>
- Documentación de Python, "contextvars: Context Variables". <https://docs.python.org/3/library/contextvars.html>
- Wikipedia, "Thread-local storage". <https://en.wikipedia.org/wiki/Thread-local_storage>
