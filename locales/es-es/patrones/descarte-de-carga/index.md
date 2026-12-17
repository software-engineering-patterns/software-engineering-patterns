---
title: Descarte de carga
slug: descarte-de-carga
category: resilience
kind: pattern
summary: Cuando un servicio supera su capacidad, rechaza algunas solicitudes pronto y de forma barata para que las solicitudes que sí acepta sigan teniendo éxito a tiempo.
aliases:
  - Desprenderse de la carga
  - Control de admisión
  - Load Shedding
  - Shed Load
  - Admission Control
tags:
  - overload
  - fault-tolerance
  - distributed-systems
  - capacity
related:
  - contrapresión
  - limitación-de-tasa
  - estrangulamiento
  - interruptor-automático
  - degradación-elegante
  - propagación-de-plazos
  - nivelación-de-carga-basada-en-colas
  - tormenta-de-reintentos
---
# Descarte de carga

## Resumen

El descarte de carga es un servidor que se protege de más trabajo del que puede terminar. Cuando el servicio detecta que está al límite de su capacidad, rechaza de inmediato las solicitudes excedentes, con una respuesta de «demasiado ocupado» barata y explícita, en lugar de aceptarlo todo y no terminar nada a tiempo. El objetivo es mantener alto el goodput (respuestas útiles y a tiempo) mientras la demanda total sigue subiendo.

## También conocido como

Desprenderse de la carga (Shed Load, el nombre que usa Michael Nygard en *Release It!*), control de admisión (admission control), protección contra la sobrecarga.

## Intención

Mantener productivo un servicio bajo sobrecarga rechazando el trabajo que no puede completar a tiempo, prefiriendo descartar primero el trabajo menos importante y avisándoles con claridad a quienes llaman para que puedan retroceder o ir a otro sitio.

## Problema

Imagina un servicio de pedidos que gestiona con holgura 800 solicitudes por segundo por instancia. Sale un correo de marketing y el tráfico salta a 1500 solicitudes por segundo. El servicio no rechaza nada, así que cada solicitud se acepta, se analiza y se pone en el bucle de eventos o en la cola de un pool de hilos. La CPU llega al 100 por ciento. La latencia sube de 40 milisegundos a 8 segundos.

Los clientes tienen un tiempo de espera de 2 segundos, así que se rinden en casi todas las solicitudes. El servicio, sin saberlo, sigue trabajando en solicitudes cuyos solicitantes ya se fueron. Ahora gasta casi toda su capacidad en producir respuestas que nadie lee. El rendimiento parece alto en el panel, pero el goodput es casi cero. Peor aún, los clientes reintentan sus llamadas que agotaron el tiempo de espera, así que la demanda sube a 3000 solicitudes por segundo, y el servicio nunca se recupera por sí solo. Esta es la forma clásica de un [fallo en cascada](https://en.wikipedia.org/wiki/Cascading_failure) y de una [Tormenta de reintentos](../tormenta-de-reintentos/).

La lección dolorosa es que un servidor sobrecargado que lo acepta todo no atiende a casi nadie, mientras que uno que rechaza rápido la mitad del tráfico puede atender bien a la otra mitad.

## Contexto y fuerzas

- **La capacidad es finita y cambia.** Un despliegue, una dependencia lenta o un vecino ruidoso pueden reducir la capacidad sin aviso, así que un número fijo configurado el trimestre pasado rara vez es el correcto.
- **El trabajo encolado se echa a perder.** Las solicitudes que esperan en una cola más allá del tiempo de espera de quien llama son puro desperdicio cuando por fin se ejecutan.
- **Rechazar debe ser barato.** Si decir «no» cuesta casi lo mismo que decir «sí», el descarte no ayuda.
- **No todo el trabajo es igual.** Un checkout importa más que un widget de recomendaciones; una solicitud de cara a la persona usuaria importa más que una reindexación por lotes.
- **Quienes llaman reaccionan a los rechazos.** Un rechazo claro permite que los clientes retrocedan, conmuten a otro sitio o se degraden. Un tiempo de espera vago invita a reintentos a ciegas.
- **El autoescalado es demasiado lento para los picos.** La capacidad nueva tarda minutos; la sobrecarga llega en segundos.

## Solución

Pon una revisión de admisión en la puerta de entrada del servicio, antes de cualquier trabajo caro. Para cada solicitud entrante, la revisión consulta una señal de la carga actual y decide admitirla o rechazarla.

Las señales de carga útiles incluyen:

- **Concurrencia**: el número de solicitudes en vuelo. Por la [ley de Little](https://en.wikipedia.org/wiki/Little%27s_law), la concurrencia es igual al rendimiento por la latencia, así que un tope de concurrencia acota ambos.
- **Tiempo de espera en la cola**: cuánto tiempo estuvo una solicitud antes de que la tomara un worker. Esta es la medida más directa de si el servicio está dando abasto.
- **Utilización de recursos**: CPU, memoria u ocupación del pool de conexiones.
- **Plazo restante**: si el plazo de quien llama ya pasó o está por pasar, el trabajo no vale nada.

Los participantes son:

- **Controlador de admisión**: guarda los límites y los contadores actuales, y toma la decisión de admitir o rechazar.
- **Clasificador de prioridad**: le asigna a cada solicitud una criticidad, a partir de la ruta, la identidad de quien llama o un encabezado.
- **Cola acotada**: un área de espera corta opcional para las solicitudes que llegan en un momento ocupado, con una longitud máxima y una espera máxima.
- **Respuesta de rechazo**: una respuesta rápida y explícita como HTTP `503 Service Unavailable` con un encabezado `Retry-After`, o `RESOURCE_EXHAUSTED` de gRPC.

El descarte de carga es una decisión del lado del servidor basada en la propia salud del servidor. Eso lo separa de sus vecinos. La [Limitación de tasa](../limitación-de-tasa/) hace cumplir una cuota por cliente sin importar lo sano que esté el servidor. El [Estrangulamiento](../estrangulamiento/) limita o hace más lento el uso de recursos, a menudo por inquilino, contra un presupuesto acordado. La [Contrapresión](../contrapresión/) le pide al productor que baje la velocidad en lugar de descartar su trabajo. Un [Interruptor automático](../interruptor-automático/) es la imagen espejo del lado del cliente: quien llama deja de enviar a una dependencia que cree que no está sana.

## Estructura

```mermaid
flowchart LR
    C[Client] --> A{Admission controller}
    A -->|capacity free| W[Worker]
    A -->|busy, important| Q[Bounded queue]
    Q -->|slot frees in time| W
    Q -->|waited too long| R[503 + Retry-After]
    A -->|busy, sheddable or queue full| R
    W --> S[Response]
```

Una solicitud llega primero al controlador de admisión. Si hay un espacio libre, se ejecuta. Si el servicio está ocupado, las solicitudes importantes pueden esperar brevemente en una cola acotada, mientras que las solicitudes de baja prioridad se rechazan de inmediato. Cualquier cosa que espere más que su margen se rechaza en lugar de ejecutarse tarde. Cada rechazo es barato: sin analizar el cuerpo, sin llamada a la base de datos, sin reparto hacia servicios posteriores.

## Ejemplo

El descartador de abajo limita la concurrencia, mantiene una pequeña cola acotada con una espera máxima, reserva parte de la capacidad para el tráfico crítico y rechaza el tráfico descartable en el momento en que el servicio está ocupado.

```typescript
export type Priority = "critical" | "default" | "sheddable";

export class OverloadedError extends Error {
  constructor(
    public readonly reason: "queue-full" | "queue-timeout" | "low-priority",
    public readonly retryAfterSeconds: number,
  ) {
    super(`Request shed: ${reason}`);
    this.name = "OverloadedError";
  }
}

export interface LoadShedderOptions {
  maxConcurrent: number;       // requests allowed to run at once
  reservedForCritical: number; // 0..1, share of slots only critical work may use
  maxQueueLength: number;
  maxQueueWaitMs: number;
  onShed?: (priority: Priority, reason: OverloadedError["reason"]) => void;
}

interface Waiter {
  priority: Priority;
  admit: () => void;
  timer: ReturnType<typeof setTimeout>;
}

export class LoadShedder {
  private inFlight = 0;
  private readonly queue: Waiter[] = [];

  constructor(private readonly options: LoadShedderOptions) {}

  get concurrency(): number {
    return this.inFlight;
  }

  async run<T>(priority: Priority, work: () => Promise<T>): Promise<T> {
    await this.admit(priority);
    try {
      return await work();
    } finally {
      this.release();
    }
  }

  private limitFor(priority: Priority): number {
    if (priority === "critical") return this.options.maxConcurrent;
    return Math.floor(this.options.maxConcurrent * (1 - this.options.reservedForCritical));
  }

  private admit(priority: Priority): Promise<void> {
    const queuedAhead =
      priority === "critical" ? this.queue.some((w) => w.priority === "critical") : this.queue.length > 0;

    if (!queuedAhead && this.inFlight < this.limitFor(priority)) {
      this.inFlight++;
      return Promise.resolve();
    }
    if (priority === "sheddable") return this.shed(priority, "low-priority");
    if (this.queue.length >= this.options.maxQueueLength) return this.shed(priority, "queue-full");

    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        priority,
        admit: resolve,
        timer: setTimeout(() => {
          this.queue.splice(this.queue.indexOf(waiter), 1);
          this.options.onShed?.(priority, "queue-timeout");
          reject(new OverloadedError("queue-timeout", 1));
        }, this.options.maxQueueWaitMs),
      };
      // Critical work goes ahead of everything that is not critical.
      const firstNonCritical = this.queue.findIndex((w) => w.priority !== "critical");
      if (priority === "critical" && firstNonCritical !== -1) this.queue.splice(firstNonCritical, 0, waiter);
      else this.queue.push(waiter);
    });
  }

  private release(): void {
    this.inFlight--;
    const next = this.queue[0];
    if (next && this.inFlight < this.limitFor(next.priority)) {
      this.queue.shift();
      clearTimeout(next.timer);
      this.inFlight++;
      next.admit();
    }
  }

  private shed(priority: Priority, reason: OverloadedError["reason"]): Promise<never> {
    this.options.onShed?.(priority, reason);
    return Promise.reject(new OverloadedError(reason, 1));
  }
}
```

Aquí protege un servicio de pedidos construido sobre `node:http`. La prioridad viene de la ruta, la revisión ocurre antes de leer el cuerpo y un rechazo es un `503` rápido con `Retry-After`.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const shedder = new LoadShedder({
  maxConcurrent: 200,
  reservedForCritical: 0.2,
  maxQueueLength: 100,
  maxQueueWaitMs: 250,
  onShed: (priority, reason) => metrics.increment("requests_shed_total", { priority, reason }),
});

function classify(req: IncomingMessage): Priority {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  if (path.startsWith("/orders") && req.method === "POST") return "critical"; // checkout
  if (path.startsWith("/recommendations")) return "sheddable";
  return "default";
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  // Work whose caller has already given up is shed before it costs anything.
  const deadline = Number(req.headers["x-request-deadline"]);
  if (Number.isFinite(deadline) && deadline <= Date.now()) {
    res.writeHead(503, { "retry-after": "1" }).end();
    return;
  }

  try {
    await shedder.run(classify(req), () => handle(req, res));
  } catch (error) {
    if (error instanceof OverloadedError) {
      res.writeHead(503, { "retry-after": String(error.retryAfterSeconds), "content-type": "application/json" });
      res.end(JSON.stringify({ error: "overloaded", reason: error.reason }));
      return;
    }
    res.writeHead(500).end();
  }
});

server.listen(8080);

declare function handle(req: IncomingMessage, res: ServerResponse): Promise<void>;
declare const metrics: { increment(name: string, labels: Record<string, string>): void };
```

Tres detalles importan. La espera en la cola es corta (250 milisegundos), muy por debajo del tiempo de espera de quien llama, así que nada de lo que espera ya está echado a perder cuando se ejecuta. El tráfico descartable nunca se encola. Y el contador de descartes está etiquetado por prioridad y razón, así que un panel puede mostrar el momento en que el servicio empieza a protegerse.

## Cuándo usarlo

- El servicio recibe tráfico que no controla: APIs públicas, extremos de cara a la persona usuaria, plataformas internas compartidas.
- La carga puede tener picos más rápido de lo que el autoescalado puede añadir capacidad.
- Quienes llaman tienen tiempos de espera, así que el trabajo que se ejecuta tarde se desperdicia.
- Las solicitudes difieren en importancia y puedes distinguirlas de forma barata en la puerta.
- Has visto subir la latencia sin límite bajo carga, o un servicio que nunca se recuperó de un pico hasta que se reinició.

## Cuándo no usarlo

- Para consumidores fuera de línea o por lotes que toman trabajo a su propio ritmo de una cola durable. Ahí la cola ya absorbe la sobrecarga; usa en su lugar la [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/) y la [Contrapresión](../contrapresión/).
- Cuando el trabajo no puede descartarse de forma segura y quien llama no puede reintentar, como un mensaje no confirmado de un dispositivo que no lo volverá a enviar. Haz más lento al productor en su lugar.
- Como reemplazo de la planificación de capacidad. Descartar durante un pico de cinco minutos es sano; descartar el 30 por ciento del tráfico cada tarde significa que te falta aprovisionamiento.
- Cuando necesitas hacer cumplir la equidad entre clientes. Un descartador global rechaza a quien llegue en un mal momento; la [Limitación de tasa](../limitación-de-tasa/) o el [Estrangulamiento](../estrangulamiento/) por inquilino atienden la equidad.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene estables el goodput y la latencia a medida que la demanda excede la capacidad | Fallan algunas solicitudes que una flota más grande podría haber atendido |
| Evita el colapso lento y ayuda a que el servicio se recupere por sí solo | Los límites son difíciles de ajustar y se desvían a medida que cambian el código y el hardware |
| Les da a quienes llaman una señal clara y rápida para retroceder o conmutar | Los clientes que reintentan de inmediato ante un `503` pueden deshacer el beneficio |
| Te permite proteger el trabajo crítico descartando primero el trabajo de poco valor | Los esquemas de prioridad necesitan disciplina, o todo termina etiquetado como crítico |
| Barato de implementar dentro del proceso; sin infraestructura extra | Las decisiones por instancia pueden no coincidir cuando la carga es dispareja entre instancias |

La tensión central está entre atender tantas solicitudes como sea posible y atender bien las aceptadas. Un límite generoso admite más trabajo, pero deja que la latencia y las tasas de fallo suban hasta el borde del precipicio; uno estricto mantiene plana la latencia, pero rechaza solicitudes que el servicio podría haber atendido. Prefiere señales que midan lo que te importa, como el tiempo de espera en la cola o la concurrencia relativa a la latencia observada, en lugar de la CPU bruta, y prueba el límite con pruebas de carga que lo superen con creces.

## Notas de implementación

- **Descarta lo más pronto y lo más barato posible.** Rechaza antes de la autenticación si puedes, y sin duda antes de leer cuerpos grandes o llamar a dependencias. Un balanceador de carga o un proxy frente al servicio puede descartar todavía antes.
- **Prefiere los límites adaptativos.** Los límites de concurrencia estáticos se vuelven obsoletos. Los algoritmos adaptativos tomados del [control de congestión de TCP](https://en.wikipedia.org/wiki/TCP_congestion_control), como los limitadores de gradiente y AIMD (aumento aditivo, disminución multiplicativa) de la biblioteca concurrency-limits de Netflix, suben y bajan el límite según la latencia observada.
- **Considera LIFO o CoDel bajo sobrecarga.** Cuando una cola es larga, la solicitud más antigua es la que más probablemente esté echada a perder. La gestión de colas al estilo de [CoDel](https://en.wikipedia.org/wiki/CoDel) (retraso controlado) descarta las solicitudes que esperaron demasiado, lo que mantiene corta la cola permanente.
- **Haz que los reintentos cooperen.** Envía `Retry-After`, y asegúrate de que los clientes usen el [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/) y presupuestos de reintentos. El libro de SRE de Google recomienda que los clientes también se estrangulen a sí mismos cuando vean una tasa de rechazo alta.
- **Propaga los plazos.** Con la [Propagación de plazos](../propagación-de-plazos/), cada salto puede saber si una solicitud todavía vale la pena.
- **No descartes a ciegas las revisiones de salud.** Si la sonda de vida se rechaza bajo carga, un orquestador puede reiniciar instancias que solo estaban ocupadas, empeorando la sobrecarga. Trata las sondas como críticas, y mantenlas baratas.
- **Pruébalo.** Ejecuta pruebas de carga a dos o tres veces la capacidad y confirma que el goodput se mantenga plano y que la latencia de las solicitudes admitidas se quede dentro de tu [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/).

## Usos conocidos

- Los servicios de producción de Google usan etiquetas de criticidad en las solicitudes y descarte de carga por tarea, descritos en el capítulo «Handling Overload» del libro de SRE.
- Los servicios de Amazon descartan carga en función de la concurrencia en vuelo y el tiempo en la cola, como describe David Yanacek en la Amazon Builders' Library.
- La pasarela Zuul de Netflix implementa descarte de carga priorizado, y su biblioteca concurrency-limits proporciona limitadores adaptativos para servicios Java.
- El proxy Envoy ofrece un filtro de control de admisión que rechaza solicitudes de forma probabilística según las tasas de éxito recientes.
- El kernel de Linux y muchos enrutadores usan gestión activa de colas como CoDel para descartar paquetes antes de que se llenen los búferes.

## Patrones relacionados

- [Contrapresión](../contrapresión/): hace más lentos a los productores en lugar de descartar su trabajo; la mejor opción cuando el productor puede esperar.
- [Limitación de tasa](../limitación-de-tasa/): cuotas por cliente que se hacen cumplir sin importar la salud del servidor.
- [Estrangulamiento](../estrangulamiento/): limita el uso de recursos contra un presupuesto, a menudo por inquilino.
- [Interruptor automático](../interruptor-automático/): la contraparte del lado del cliente que deja de llamar a una dependencia sobrecargada.
- [Degradación elegante](../degradación-elegante/): reduce el coste de cada solicitud para que haya que descartar menos.
- [Propagación de plazos](../propagación-de-plazos/): le dice a cada salto cuándo una solicitud ya no vale nada.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): absorbe las ráfagas en una cola durable cuando el trabajo puede diferirse.
- [Tormenta de reintentos](../tormenta-de-reintentos/): el antipatrón que convierte una sobrecarga en una interrupción.

## Referencias y lecturas adicionales

- David Yanacek, «Using load shedding to avoid overload», Amazon Builders' Library. <https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 21, «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 22, «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne (editores), *The Site Reliability Workbook*, O'Reilly, 2018, capítulo 11, «Managing Load». <https://sre.google/workbook/managing-load/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Cubre Shed Load y Create Back Pressure como patrones de estabilidad. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Ben Maurer, «Fail at Scale», *ACM Queue*, volumen 13, número 8, 2015. Describe las colas LIFO adaptativas y de retraso controlado en Facebook.
- Netflix, biblioteca concurrency-limits. <https://github.com/Netflix/concurrency-limits>
- Documentación de Envoy, «Admission Control». <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/admission_control_filter>
- R. Fielding, M. Nottingham y J. Reschke (editores), RFC 9110, «HTTP Semantics», 2022, sección 15.6.4, «503 Service Unavailable». <https://www.rfc-editor.org/rfc/rfc9110.html#name-503-service-unavailable>
