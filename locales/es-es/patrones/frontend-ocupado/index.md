---
title: Frontend ocupado
slug: frontend-ocupado
category: anti-patterns
kind: anti-pattern
summary: La capa que acepta las solicitudes de las personas usuarias también hace trabajo de larga duración o que consume muchos recursos, así que los trabajos lentos dejan sin recursos a las solicitudes ordinarias y todo el frontend se tiene que escalar para la tarea más pesada.
aliases:
  - Capa web sobrecargada
  - Bloquear el ciclo de eventos
  - Busy Front End
  - Overloaded web tier
  - Blocking the event loop
tags:
  - performance
  - scalability
  - cloud
  - background-processing
related:
  - nivelación-de-carga-basada-en-colas
  - solicitud-respuesta-asíncrona
  - consumidores-en-competencia
  - base-de-datos-ocupada
  - e-s-síncrona
  - mamparo
  - operación-de-larga-duración
  - cola-de-prioridad
---
# Frontend ocupado

## Resumen

Un frontend ocupado es una aplicación web o una API que hace trabajo pesado, como generar informes, redimensionar imágenes, comprimir exportaciones o llamar a sistemas lentos aguas abajo en cadenas largas, en los mismos procesos e hilos que responden a las solicitudes interactivas. Como esos recursos se comparten, unas cuantas solicitudes caras pueden volver lenta cada otra solicitud, incluidas las verificaciones de salud y los inicios de sesión. La corrección es mover el trabajo pesado a workers de backend separados, normalmente mediante una cola, y dejar que el frontend se quede pequeño, rápido y con buena capacidad de respuesta.

## También conocido como

El nombre viene de los antipatrones de rendimiento para aplicaciones en la nube de Microsoft en el Azure Architecture Center. En los círculos de Node.js la forma más visible es «bloquear el ciclo de eventos». Los equipos de operaciones a veces simplemente dicen «la capa web está haciendo trabajo por lotes». Fíjate en que aquí «frontend» significa la capa del lado del servidor que recibe las solicitudes, no el código del navegador, aunque el mismo principio aplica al hilo principal de un navegador, donde el trabajo pesado pertenece a un [web worker](https://en.wikipedia.org/wiki/Web_worker).

## Síntomas

- **Picos de latencia en endpoints sin relación.** Cuando alguien pide una exportación grande, la página del producto y el endpoint de inicio de sesión también se vuelven lentos.
- **CPU o memoria altos en las instancias web durante operaciones específicas.** El perfilado muestra que la mayor parte del tiempo se va en compresión, procesamiento de imágenes, renderizado de PDF o transformación de datos, no en el manejo de las solicitudes.
- **Tiempos de espera agotados en las solicitudes largas.** Las exportaciones o las cargas fallan en el tiempo de espera por inactividad del balanceador de carga (a menudo de 30 a 120 segundos), y las personas usuarias reintentan, lo que agrega más carga.
- **Verificaciones de salud que fallan bajo carga.** El orquestador marca como no saludables instancias que sí lo están porque el ciclo de eventos o el pool de hilos estaba demasiado ocupado para responder, y luego las reinicia, lo que mata el trabajo en curso.
- **Escalado automático que nunca alcanza.** El frontend escala hacia fuera por el CPU, pero cada instancia nueva también acepta trabajos pesados, así que el costo crece sin arreglar la latencia.
- **Métricas de retraso del ciclo de eventos o de inanición del pool de hilos.** En Node.js, `perf_hooks.monitorEventLoopDelay` reporta retrasos de cientos de milisegundos. En los servidores con pool de hilos, las solicitudes en cola crecen mientras todos los hilos están ocupados.

## Causas

- **Era el lugar más simple donde ponerlo.** La solicitud tiene todas las entradas, así que el manejador hace el trabajo y devuelve el resultado. Para entradas pequeñas esto está bien, y se entrega rápido.
- **Las entradas crecieron.** La exportación que procesaba 500 filas en el lanzamiento procesa 500,000 filas dos años después. Nadie revisó el diseño.
- **Expectativas síncronas de la interfaz de usuario.** La pantalla muestra un indicador de carga y espera una liga de descarga, así que el backend se construye para producir el archivo dentro de la solicitud.
- **No hay infraestructura de procesamiento en segundo plano.** Sin una cola y un worker ya instalados, agregarlos se siente como un proyecto, así que el trabajo se queda en la capa web.
- **Malentender lo asíncrono.** Los equipos suponen que las funciones `async` o los hilos en segundo plano adicionales hacen que el trabajo sea gratis. En Node.js, el trabajo limitado por CPU dentro de una función async sigue corriendo en el único hilo principal. En los servidores con pool de hilos, lanzar muchos hilos en segundo plano desde el proceso web compite por los mismos núcleos y la misma memoria.

## Consecuencias

- **Bloqueo de cabeza de línea.** En un entorno de ejecución con [ciclo de eventos](https://en.wikipedia.org/wiki/Event_loop), un cálculo síncrono de 2 segundos retrasa 2 segundos cada otra solicitud de ese proceso.
- **Escalamiento acoplado.** Tienes que dimensionar cada instancia del frontend para el trabajo más pesado, y escalar toda la capa cuando solo los trabajos necesitan capacidad.
- **Trabajo perdido.** Los despliegues, los reinicios y las fallas de las verificaciones de salud matan los trabajos en curso, porque la vida del trabajo está atada a una conexión HTTP.
- **Amplificación de los reintentos.** Las personas usuarias y los clientes reintentan las solicitudes que agotaron su tiempo de espera, así que el mismo trabajo pesado corre varias veces de forma concurrente, una versión local de una [Tormenta de reintentos](../tormenta-de-reintentos/).
- **Poca resiliencia.** Un bug que vuelve lento o glotón de memoria un trabajo tira el sitio interactivo, porque no hay ningún [Mamparo](../mamparo/) entre ellos.

## Ejemplo

Una API de administración de comercio electrónico ofrece una exportación de ventas. El manejador carga un mes de pedidos, calcula estadísticas por producto, genera el CSV y lo comprime, todo dentro de la solicitud. Usa los objetos `Request` y `Response` estándar de la Fetch API, como los soportan Node.js 18 y posteriores y otros entornos de ejecución modernos.

```typescript
import { gzipSync } from "node:zlib";

interface OrderLine { orderId: string; sku: string; quantity: number; unitPriceCents: number; placedAt: Date }
interface SalesRepository { linesBetween(from: Date, to: Date): Promise<OrderLine[]> }

export function makeExportHandler(sales: SalesRepository) {
  return async function handleExport(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const from = new Date(url.searchParams.get("from") ?? "");
    const to = new Date(url.searchParams.get("to") ?? "");
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return new Response("from and to are required ISO dates", { status: 400 });
    }

    const lines = await sales.linesBetween(from, to); // can be hundreds of thousands of rows

    // CPU-bound work on the request path
    const bySku = new Map<string, { units: number; revenueCents: number; orders: Set<string> }>();
    for (const l of lines) {
      const s = bySku.get(l.sku) ?? { units: 0, revenueCents: 0, orders: new Set<string>() };
      s.units += l.quantity;
      s.revenueCents += l.quantity * l.unitPriceCents;
      s.orders.add(l.orderId);
      bySku.set(l.sku, s);
    }
    const csv = ["sku,units,revenue,orders"]
      .concat([...bySku].map(([sku, s]) => `${sku},${s.units},${(s.revenueCents / 100).toFixed(2)},${s.orders.size}`))
      .join("\n");
    const body = gzipSync(csv); // blocks the event loop for the whole compression

    return new Response(body, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Encoding": "gzip",
        "Content-Disposition": 'attachment; filename="sales.csv"',
      },
    });
  };
}
```

Con un rango de fechas pequeño esto devuelve en 200 ms y nadie lo nota. Cuando una persona usuaria de finanzas exporta un año, la llamada a la base de datos toma 20 segundos y la agregación y `gzipSync` retienen el hilo principal varios segundos más. Durante esos segundos, el mismo proceso de Node.js no puede aceptar ni responder ninguna otra solicitud. Las verificaciones de salud fallan, el orquestador reinicia la instancia, la exportación muere y la persona usuaria vuelve a hacer clic en el botón.

## Solución refactorizada

Separa la aceptación de la solicitud de la realización del trabajo. El frontend valida la solicitud, registra un trabajo, pone un mensaje en una cola y devuelve `202 Accepted` con una URL de estado, que es el patrón de [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/). Un pool separado de workers consume la cola ([Consumidores en competencia](../consumidores-en-competencia/)), escribe el resultado en un almacenamiento de blobs y marca el trabajo como terminado. La cola absorbe las ráfagas, como en la [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/), y los workers escalan según la profundidad de la cola, de forma independiente de la capa web.

```typescript
import { gzip } from "node:zlib";
import { promisify } from "node:util";

// Shared contracts
export interface ExportJob { id: string; requestedBy: string; from: string; to: string }
export type JobStatus =
  | { state: "queued" | "running" }
  | { state: "done"; downloadUrl: string }
  | { state: "failed"; reason: string };

interface JobQueue { send(job: ExportJob): Promise<void>; receive(handler: (job: ExportJob) => Promise<void>): void }
interface JobStore { set(id: string, status: JobStatus): Promise<void>; get(id: string): Promise<JobStatus | undefined> }
interface BlobStore { put(key: string, body: Uint8Array, contentType: string): Promise<void>; signedUrl(key: string, ttlSeconds: number): Promise<string> }

// Front end: quick, bounded work only.
export function makeExportApi(queue: JobQueue, jobs: JobStore) {
  return {
    async start(req: Request, userId: string): Promise<Response> {
      const { from, to } = (await req.json()) as { from?: string; to?: string };
      if (!from || !to || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to))) {
        return Response.json({ error: "from and to are required ISO dates" }, { status: 400 });
      }
      const job: ExportJob = { id: crypto.randomUUID(), requestedBy: userId, from, to };
      await jobs.set(job.id, { state: "queued" });
      await queue.send(job);
      return Response.json({ id: job.id }, { status: 202, headers: { Location: `/exports/${job.id}` } });
    },

    async status(jobId: string): Promise<Response> {
      const status = await jobs.get(jobId);
      return status ? Response.json(status) : new Response(null, { status: 404 });
    },
  };
}

// Back-end worker: a separate deployment that scales on queue length.
const gzipAsync = promisify(gzip); // runs on libuv's thread pool, not the main thread

export function startExportWorker(queue: JobQueue, jobs: JobStore, blobs: BlobStore, sales: SalesRepository): void {
  queue.receive(async (job) => {
    await jobs.set(job.id, { state: "running" });
    try {
      const lines = await sales.linesBetween(new Date(job.from), new Date(job.to));
      const csv = buildSalesCsv(lines);
      const key = `exports/${job.id}.csv.gz`;
      await blobs.put(key, await gzipAsync(csv), "application/gzip");
      await jobs.set(job.id, { state: "done", downloadUrl: await blobs.signedUrl(key, 3600) });
    } catch (err) {
      await jobs.set(job.id, { state: "failed", reason: err instanceof Error ? err.message : String(err) });
      throw err; // let the queue redeliver or dead-letter according to its policy
    }
  });
}

function buildSalesCsv(lines: OrderLine[]): string {
  const bySku = new Map<string, { units: number; revenueCents: number; orders: Set<string> }>();
  for (const l of lines) {
    const s = bySku.get(l.sku) ?? { units: 0, revenueCents: 0, orders: new Set<string>() };
    s.units += l.quantity;
    s.revenueCents += l.quantity * l.unitPriceCents;
    s.orders.add(l.orderId);
    bySku.set(l.sku, s);
  }
  return ["sku,units,revenue,orders"]
    .concat([...bySku].map(([sku, s]) => `${sku},${s.units},${(s.revenueCents / 100).toFixed(2)},${s.orders.size}`))
    .join("\n");
}
```

El cliente hace un POST a `/exports`, recibe `202` con un encabezado `Location` en unos cuantos milisegundos, y consulta la URL de estado (o recibe un [Webhook](../webhook/) o una notificación push) hasta que ve `done`. La capa web nunca toca los datos pesados. Si un worker se cae, la cola vuelve a entregar el mensaje, así que haz que el trabajo sea idempotente: escribir en una clave derivada del ID del trabajo significa que una segunda ejecución sobrescribe el mismo archivo.

Del lado de la infraestructura, el worker es su propio despliegue, su propia app de contenedor o su propia función serverless disparada por la cola, con su propia regla de escalamiento (por ejemplo, una instancia por cada 20 mensajes en cola, hasta un máximo). Dale más memoria y tiempos de espera más largos que a la capa web. Manda los trabajos urgentes por una [Cola de prioridad](../cola-de-prioridad/) si algunas exportaciones no deben esperar detrás de las grandes.

Si el trabajo está limitado por CPU pero es corto (decenas de milisegundos), una cola completa puede ser más de lo que necesitas. En Node.js, `worker_threads` o un pool de workers saca el cálculo del hilo principal dentro del mismo proceso. Eso protege la latencia de las solicitudes pero sigue compartiendo el CPU y la memoria de la instancia, así que es una corrección parcial.

Para confirmar el problema y la corrección, mide el frontend en lugar de adivinar. Da seguimiento al retraso del ciclo de eventos (Node.js lo expone mediante `perf_hooks.monitorEventLoopDelay`) o a la longitud de la cola del pool de hilos, junto con la latencia del percentil 99 de un endpoint barato como una verificación de salud. Antes del cambio, la latencia de cola de ese endpoint barato sube cada vez que alguien corre una exportación. Después, el endpoint barato se mantiene plano mientras la profundidad de la cola y el CPU de los workers absorben la carga. Una prueba de carga que mezcla unas cuantas solicitudes pesadas con muchas ligeras muestra la diferencia mucho mejor que una que solo martilla un único endpoint.

## Cuándo usarlo

Hacer el trabajo en el frontend es aceptable cuando:

- **El trabajo es pequeño y está acotado.** Renderizar una página, validar la entrada y transformar unos cuantos cientos de filas son deberes normales del frontend. Fija límites explícitos (máximo de filas, tamaño máximo de archivo) para que siga siendo así.
- **La persona usuaria debe tener el resultado de inmediato y es rápido.** Un cálculo de impuestos o una búsqueda corta que termina en menos de 100 ms debería seguir siendo síncrono.
- **El tráfico es bajo y está aislado.** Una herramienta interna con unas cuantas personas usuarias al día, desplegada por separado de los servicios de cara al cliente, no necesita una cola.
- **Estás haciendo un prototipo.** Construye primero la versión síncrona para aprender la forma del trabajo, y luego muévela una vez que conozcas los tamaños reales.

## Cuándo no usarlo

- **Trabajo cuyo costo crece con los datos de las personas usuarias.** Las exportaciones, las importaciones, los informes y las operaciones masivas tarde o temprano van a exceder los límites de tiempo de las solicitudes.
- **Trabajo limitado por CPU en entornos de ejecución con ciclo de eventos.** Node.js, Deno y los hilos principales de los navegadores se detienen por completo mientras dura.
- **Trabajos que deben sobrevivir a los reinicios.** Cualquier cosa que deba terminar aunque la instancia se vuelva a desplegar necesita una cola durable.
- **Frontends compartidos de cara al cliente.** Los trabajos pesados de unas cuantas personas usuarias no deberían degradar la experiencia de todos los demás.
- **Llamadas que se abren en abanico hacia sistemas lentos aguas abajo.** Las cadenas largas de llamadas aguas abajo acaparan conexiones e hilos; combina con las correcciones de la [E/S síncrona](../e-s-síncrona/) y mueve la orquestación a un worker.

## Patrones relacionados

- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): la cura principal; una cola entre el frontend y los workers suaviza las ráfagas.
- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): el protocolo para devolver `202 Accepted` y una URL de estado.
- [Operación de larga duración](../operación-de-larga-duración/): el diseño de API para exponer esos trabajos a los clientes.
- [Consumidores en competencia](../consumidores-en-competencia/): permite que varios workers compartan la cola y escalen hacia fuera.
- [Mamparo](../mamparo/): aísla el trabajo pesado para que no pueda agotar los recursos compartidos.
- [Base de datos ocupada](../base-de-datos-ocupada/): el mismo problema de sobrecarga en la capa de datos; sacar trabajo de la base de datos no debería empujarlo a la ruta de las solicitudes.
- [E/S síncrona](../e-s-síncrona/): bloquear hilos en la E/S es una forma relacionada de dejar sin recursos al frontend.

## Referencias y lecturas adicionales

- Microsoft, «Busy Front End antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-front-end/>
- Microsoft, «Background jobs», buenas prácticas del Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/background-jobs>
- Microsoft, «Queue-Based Load Leveling pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft, «Asynchronous Request-Reply pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply>
- Node.js, «Don't Block the Event Loop (or the Worker Pool)». <https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop>
- Documentación de Node.js, «Worker threads». <https://nodejs.org/api/worker_threads.html>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Patrones fundamentales de mensajería, canales y consumidores en competencia.
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Patrones de estabilidad como los mamparos y los tiempos de espera, que evitan que el trabajo lento tire un sistema. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
