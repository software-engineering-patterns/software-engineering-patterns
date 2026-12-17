---
title: E/S síncrona
slug: e-s-síncrona
category: anti-patterns
kind: anti-pattern
summary: Bloquear el hilo que llama o el bucle de eventos mientras termina una operación de E/S, así que el proceso no puede hacer otro trabajo mientras tanto.
aliases:
  - E/S bloqueante
  - Síncrono sobre asíncrono
  - Synchronous I/O
  - Blocking I/O
  - Sync-over-Async
tags:
  - performance
  - concurrency
  - asynchronous-programming
  - scalability
related:
  - bucle-de-eventos
  - espera-activa
  - infierno-de-callbacks
  - pool-de-hilos
  - futuro-y-promesa
  - solicitud-respuesta-asíncrona
  - e-s-conversadora
  - reactor
---
# E/S síncrona

## Resumen

La E/S síncrona significa que un hilo, o en Node.js el único [bucle de eventos](https://en.wikipedia.org/wiki/Event_loop), se queda inactivo mientras espera a que termine una lectura de disco, una llamada de red o una consulta a la base de datos. Mientras espera, no puede atender a nadie más. En un servidor de un hilo por solicitud, eso desperdicia hilos y memoria hasta que se agota el pool. En un entorno de ejecución con bucle de eventos, una sola llamada bloqueante congela cada solicitud del proceso. La corrección es usar, de punta a punta, las interfaces de [E/S asíncrona](https://en.wikipedia.org/wiki/Asynchronous_I/O) que tu plataforma ya ofrece.

## También conocido como

El catálogo de antipatrones de rendimiento de Azure de Microsoft lo llama Synchronous I/O. Los desarrolladores también dicen "E/S bloqueante", y en los círculos de .NET "sync-over-async" (síncrono sobre asíncrono) describe la variante en la que el código se bloquea esperando el resultado de una operación asíncrona (por ejemplo, con `.Result` o `.Wait()`). En Node.js, la forma más común es llamar a las funciones `*Sync`, como `readFileSync`, desde un manejador de solicitudes.

## Síntomas

- **CPU bajo, latencia alta, rendimiento bajo.** El servidor está casi inactivo, y aun así las solicitudes se encolan. El cuello de botella es la espera, no el cálculo.
- **Inanición del pool de hilos.** En los entornos de ejecución basados en hilos, el número de hilos ocupados sube hasta el límite del pool, las solicitudes nuevas esperan un hilo y el entorno de ejecución inyecta lentamente más hilos, que gastan memoria en sus pilas.
- **Retraso del bucle de eventos.** En Node.js, las métricas de retraso del bucle de eventos se disparan, las verificaciones de salud agotan su tiempo de espera y las solicitudes sin relación se vuelven lentas cada vez que una solicitud toca un archivo grande o un recurso lento.
- **Una latencia proporcional a la dependencia más lenta para todos.** Una sola llamada lenta retiene solicitudes que ni siquiera usan esa dependencia.
- **Olores de código.** `readFileSync`, `execSync`, `pbkdf2Sync`, `zlib.gzipSync` en los manejadores; `.Result`, `.Wait()` o `Thread.sleep` en el código del servidor; llamadas síncronas de un cliente HTTP dentro de métodos async.

## Causas

- **Las API síncronas son más simples de escribir.** Una llamada bloqueante se lee de arriba abajo; el código asíncrono temprano con callbacks era más difícil de seguir. El `async`/`await` moderno elimina la mayor parte de esa excusa.
- **Código escrito para scripts que se mudó a servidores.** `readFileSync` está bien en una herramienta de línea de comandos o al arrancar, y luego se reutiliza en un manejador de solicitudes.
- **Bibliotecas heredadas sin interfaces asíncronas.** Los drivers o SDK más viejos solo ofrecen llamadas bloqueantes.
- **Migración parcial.** Un controlador asíncrono llama a un repositorio síncrono, o un método síncrono se bloquea esperando a uno asíncrono, así que se pierde el beneficio.
- **Bloqueo escondido.** Una biblioteca de logs que escribe de forma síncrona al disco, un lector de configuración que vuelve a leer un archivo en cada llamada, o una función de hash pesada en CPU que bloquea tanto como la E/S.

## Consecuencias

- **Poca escalabilidad.** La concurrencia queda limitada por los hilos (en los servidores de un hilo por solicitud) o por un solo hilo (en los servidores con bucle de eventos) en lugar de por la capacidad real de los recursos. Esto es el corazón del [problema C10k](https://en.wikipedia.org/wiki/C10k_problem).
- **Memoria desperdiciada.** Cada hilo bloqueado conserva una pila, a menudo de alrededor de un megabyte por defecto, sin hacer nada.
- **Bloqueo de cabeza de línea.** En un bucle de eventos, una sola operación síncrona lenta retrasa cada otra solicitud, temporizador y verificación de salud del proceso.
- **Lentitud en cascada.** Los llamadores agotan su tiempo de espera y reintentan, lo que agrega carga y puede desembocar en una [Tormenta de reintentos](../tormenta-de-reintentos/).
- **Interbloqueos en algunos entornos de ejecución.** Bloquearse esperando un resultado asíncrono mientras se retiene un contexto de sincronización puede provocar un interbloqueo, una falla muy conocida de .NET.

## Ejemplo

Un servicio de documentos en Node.js devuelve facturas en PDF. Lee una plantilla del disco, renderiza, comprime, escribe una línea de auditoría y verifica un token de descarga con un hash al estilo de las contraseñas. Cada paso usa la API síncrona.

```typescript
import { createServer } from "node:http";
import { readFileSync, appendFileSync } from "node:fs";
import { pbkdf2Sync, timingSafeEqual } from "node:crypto";
import { gzipSync } from "node:zlib";

declare function renderInvoice(template: Buffer, invoiceId: string): Buffer;
declare function lookupTokenRecord(invoiceId: string): { salt: string; hash: Buffer };

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const invoiceId = url.searchParams.get("id") ?? "";
  const token = url.searchParams.get("token") ?? "";

  // CPU-heavy, blocks the event loop for tens of milliseconds.
  const record = lookupTokenRecord(invoiceId);
  const derived = pbkdf2Sync(token, record.salt, 210_000, 32, "sha256");
  if (!timingSafeEqual(derived, record.hash)) {
    res.writeHead(403).end();
    return;
  }

  const template = readFileSync("/srv/templates/invoice.tmpl");    // disk I/O, blocks
  const pdf = renderInvoice(template, invoiceId);
  const body = gzipSync(pdf);                                       // CPU work, blocks
  appendFileSync("/var/log/invoice-downloads.log", `${new Date().toISOString()} ${invoiceId}\n`); // blocks

  res.writeHead(200, { "content-type": "application/pdf", "content-encoding": "gzip" });
  res.end(body);
}).listen(8080);
```

Con poca carga esto se siente rápido. Con 200 descargas concurrentes, cada solicitud bloquea el único bucle de eventos para la derivación de la llave, las lecturas de disco, la compresión y la escritura del log, una tras otra. Las solicitudes se atienden estrictamente en secuencia. La latencia p99 sube a segundos, la sonda de disponibilidad agota su tiempo de espera y el orquestador reinicia un proceso perfectamente sano.

## Solución refactorizada

Usa API asíncronas para la E/S, empuja el trabajo pesado en CPU al pool de workers del entorno de ejecución, manda los cuerpos grandes como stream en lugar de guardarlos en un búfer y guarda en caché lo que no cambia. El manejador es `async` de arriba abajo, así que el bucle de eventos queda libre entre los pasos.

```typescript
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { pbkdf2, timingSafeEqual } from "node:crypto";
import { createGzip } from "node:zlib";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";

const pbkdf2Async = promisify(pbkdf2); // runs on libuv's thread pool, not the event loop

declare function renderInvoice(template: Buffer, invoiceId: string): Promise<Buffer>;
declare function lookupTokenRecord(invoiceId: string): Promise<{ salt: string; hash: Buffer }>;

// Read the template once and reuse it; it changes only on deploy.
let templatePromise: Promise<Buffer> | undefined;
const loadTemplate = () => (templatePromise ??= readFile("/srv/templates/invoice.tmpl"));

// One append stream for the process; writes are buffered and asynchronous.
const auditLog = createWriteStream("/var/log/invoice-downloads.log", { flags: "a" });

async function isTokenValid(invoiceId: string, token: string): Promise<boolean> {
  const record = await lookupTokenRecord(invoiceId);
  const derived = await pbkdf2Async(token, record.salt, 210_000, 32, "sha256");
  return timingSafeEqual(derived, record.hash);
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    const invoiceId = url.searchParams.get("id") ?? "";
    const token = url.searchParams.get("token") ?? "";

    if (!(await isTokenValid(invoiceId, token))) {
      res.writeHead(403).end();
      return;
    }

    const pdf = await renderInvoice(await loadTemplate(), invoiceId);
    auditLog.write(`${new Date().toISOString()} ${invoiceId}\n`);

    res.writeHead(200, { "content-type": "application/pdf", "content-encoding": "gzip" });
    await pipeline(Readable.from([pdf]), createGzip(), res); // compress in chunks with backpressure
  } catch (error) {
    if (!res.headersSent) res.writeHead(500).end();
    else res.destroy(error as Error);
  }
}).listen(8080);
```

Los cambios clave:

- **API asíncronas de archivos y de criptografía.** `readFile` y la forma con callback de `pbkdf2` le pasan el trabajo al pool de hilos de libuv y reanudan el manejador cuando termina. Mientras tanto, el bucle de eventos atiende otras solicitudes.
- **Compresión por streaming.** `pipeline` comprime en trozos y respeta la [Contrapresión](../contrapresión/) de un cliente lento, en lugar de construir todo el búfer comprimido en una sola llamada síncrona.
- **Sin lecturas de datos estáticos por solicitud.** La plantilla se carga una vez, lo que elimina por completo la E/S (ver [Sin caché](../sin-caché/)).
- **Logs asíncronos.** Un solo stream de anexado agrupa las escrituras en segundo plano.

En los entornos de ejecución de un hilo por solicitud, como los servlets clásicos de Java o ASP.NET, aplica el mismo principio con una mecánica distinta: usa drivers de base de datos y clientes HTTP asíncronos, devuelve `Task` o `CompletableFuture` desde los controladores y nunca te bloquees esperando un resultado asíncrono. Los hilos virtuales de Java vuelven a hacer baratas las llamadas bloqueantes para muchas cargas de trabajo, lo que mueve la concesión, pero bloquearse dentro de secciones synchronized o de llamadas nativas todavía puede fijar los hilos portadores.

Más pautas:

- **Mide el retraso del bucle de eventos.** Node.js expone `perf_hooks.monitorEventLoopDelay()`. Alerta cuando el retraso p99 pase de unas cuantas decenas de milisegundos.
- **Separa el trabajo limitado por CPU.** La E/S asíncrona no ayuda con los cálculos largos en el bucle de eventos. Usa worker threads o un servicio separado para el renderizado pesado, el procesamiento de imágenes o el análisis de JSON grandes.
- **Hazlo asíncrono hasta el fondo.** Una sola llamada bloqueante en medio de una cadena asíncrona bloquea el hilo de todos modos.
- **No corrijas de más con sondeo.** Reemplazar una espera bloqueante con un ciclo que revisa una bandera es [Espera activa](../espera-activa/), que desperdicia CPU en lugar de hilos.
- **Las operaciones largas merecen otra interacción.** Si una solicitud de forma legítima tarda minutos, usa la [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/) para que el cliente consulte o reciba un callback, en lugar de mantener abierta una conexión.

## Cuándo usarlo

La E/S síncrona es la elección correcta y deliberada en estas situaciones:

- **Arranque y apagado.** Leer de forma síncrona la configuración o los certificados antes de que el servidor empiece a escuchar es simple e inofensivo.
- **Herramientas de línea de comandos y scripts.** Un programa de un solo usuario que hace una cosa a la vez no gana nada con la complejidad asíncrona.
- **Operaciones locales muy rápidas donde domina la sobrecarga asíncrona.** Leer un archivo diminuto de un sistema de archivos en memoria dentro de un ciclo caliente de un trabajo por lotes puede ser más rápido de forma síncrona.
- **Entornos de ejecución diseñados para bloquear de forma barata.** Los lenguajes con hilos ligeros, como las goroutines de Go o los hilos virtuales de Java, te dejan escribir código con estilo bloqueante mientras el entorno de ejecución multiplexa la E/S por debajo.

## Cuándo no usarlo

- **En los manejadores de solicitudes de servidores con bucle de eventos.** Una sola llamada bloqueante detiene cada solicitud del proceso.
- **En servidores de un hilo por solicitud con alta concurrencia.** Los hilos bloqueados agotan el pool mucho antes de que el CPU esté ocupado.
- **Al llamar a servicios remotos.** La latencia de la red es impredecible; nunca retengas un hilo ni el bucle por ella.
- **Al bloquearte esperando un resultado asíncrono.** Síncrono sobre asíncrono combina los costos de ambos modelos y puede provocar interbloqueos.
- **En bibliotecas que usan otros.** El código de una biblioteca no puede conocer el modelo de concurrencia del llamador, así que debería exponer interfaces asíncronas.

## Patrones relacionados

- [Bucle de eventos](../bucle-de-eventos/): el modelo de concurrencia que la E/S síncrona rompe de forma más visible.
- [Reactor](../reactor/): el patrón detrás de los servidores dirigidos por eventos y no bloqueantes.
- [Pool de hilos](../pool-de-hilos/): el recurso que las llamadas bloqueantes agotan en los servidores basados en hilos.
- [Futuro y promesa](../futuro-y-promesa/): la abstracción que hace legible el código asíncrono con `async`/`await`.
- [Infierno de callbacks](../infierno-de-callbacks/): el problema de legibilidad que alguna vez empujó a los equipos hacia el código síncrono.
- [Espera activa](../espera-activa/): el primo que quema CPU; los dos desperdician recursos mientras esperan.
- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): desacopla las operaciones largas de la vida de la solicitud.
- [E/S conversadora](../e-s-conversadora/): muchas llamadas de E/S pequeñas; combinadas con la E/S síncrona, cada una bloquea.

## Referencias y lecturas adicionales

- Microsoft, "Synchronous I/O antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/synchronous-io/>
- Microsoft, "Performance antipatterns for cloud applications", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Node.js, "Overview of Blocking vs Non-Blocking". <https://nodejs.org/en/learn/asynchronous-work/overview-of-blocking-vs-non-blocking>
- Node.js, "Don't Block the Event Loop (or the Worker Pool)". <https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop>
- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Describe Reactor, Proactor y patrones relacionados para servidores no bloqueantes.
- Dan Kegel, "The C10K problem", 1999 y revisiones posteriores. <http://www.kegel.com/c10k.html>
- Wikipedia, "Asynchronous I/O". <https://en.wikipedia.org/wiki/Asynchronous_I/O>
- Wikipedia, "Event loop". <https://en.wikipedia.org/wiki/Event_loop>
