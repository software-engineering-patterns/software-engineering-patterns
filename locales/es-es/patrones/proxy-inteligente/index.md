---
title: Proxy inteligente
slug: proxy-inteligente
category: enterprise-integration
kind: pattern
summary: Intercepta los mensajes de solicitud dirigidos a un servicio de solicitud-respuesta, cambia la dirección de retorno de quien solicita por la tuya y reenvía cada respuesta a donde debía llegar, para que puedas observar o ajustar el intercambio.
aliases:
  - Smart Proxy
tags:
  - messaging
  - system-management
  - request-reply
  - observability
related:
  - solicitud-respuesta
  - dirección-de-retorno
  - identificador-de-correlación
  - escucha-de-línea
  - desvío
  - proxy
  - almacén-de-mensajes
  - bus-de-control
---
# Proxy inteligente

## Resumen

Un proxy inteligente se ubica frente a un servicio de mensajería que responde las solicitudes en el canal que nombre quien solicita. Registra la [Dirección de retorno](../dirección-de-retorno/) de cada solicitud, la reemplaza con un canal de respuestas que es del proxy y, cuando devuelve la respuesta, la reenvía a la dirección original. Como el proxy ve las dos mitades de cada intercambio, puede medir los tiempos de respuesta, contar las fallas, registrar los pares o enriquecer las respuestas, todo sin cambiar a quien solicita ni al servicio.

## Intención

Rastrear, medir o modificar el tráfico de solicitud-respuesta de un servicio que envía las respuestas a una dirección de retorno proporcionada por quien solicita, algo que una simple escucha sobre un canal de salida fijo no puede ver.

## Problema

Supón que una empresa de logística opera un servicio de tarifas de envío en su broker de mensajes. Los almacenes, la tienda web y la aplicación del centro de atención telefónica envían mensajes `RateRequest` a la cola `rates.requests`. Siguiendo el patrón [Solicitud-respuesta](../solicitud-respuesta/), cada solicitante incluye un encabezado reply-to con el nombre de su propia cola privada, y el servicio de tarifas publica ahí cada respuesta.

El equipo de operaciones tiene un acuerdo de nivel de servicio que vigilar: el 95 por ciento de las cotizaciones en menos de 500 milisegundos. Para comprobarlo, necesitan el tiempo entre cada solicitud y su respuesta. Una [Escucha de línea](../escucha-de-línea/) en la cola de solicitudes ve las solicitudes. Pero ¿dónde escuchan las respuestas? No hay un canal de respuestas único. Cada solicitante tiene el suyo, algunos son colas temporales que existen solo durante la vida de una conexión, y aparecen nuevos solicitantes sin que nadie le avise a operaciones. Escucharlos todos es imposible, y cambiar el servicio de tarifas para que también publique datos de tiempos implica tocar un servicio que es de otro equipo por una preocupación puramente operativa.

La misma estructura bloquea otras cosas útiles: registrar pares completos de solicitud-respuesta para depurar, agregar una caché frente a un servicio costoso o marcar cada respuesta con un encabezado de versión. Cada una necesita un componente que vea juntas la solicitud y la respuesta correspondiente.

## Contexto y fuerzas

- **Las respuestas están dispersas.** El patrón [Dirección de retorno](../dirección-de-retorno/) permite que cada solicitante elija su canal de respuestas, lo cual es bueno para quienes solicitan y malo para quien quiera una vista central.
- **El servicio y sus clientes no deberían cambiar.** La instrumentación es una necesidad operativa; no debería requerir cambios de código en cada parte.
- **Se requiere correlación.** Para emparejar una respuesta con su solicitud, necesitas un [Identificador de correlación](../identificador-de-correlación/) estable que pase por el servicio.
- **El proxy agrega un salto.** Cada solicitud y cada respuesta ahora cruzan un componente más, lo que cuesta latencia y agrega un punto de falla.
- **El estado tiene que vivir en algún lado.** Entre la solicitud y la respuesta, el proxy debe recordar la dirección de retorno original. Esa memoria puede perderse, puede crecer sin límite y complica el escalamiento.

## Solución

Inserta un proxy inteligente entre quienes solicitan y el servicio. Quienes solicitan siguen enviando al mismo canal lógico de solicitudes, pero lo consume el proxy. Por cada solicitud, el proxy:

1. Guarda la dirección de retorno original (y cualquier dato que necesite, como una marca de tiempo) indexada por el identificador de correlación del mensaje.
2. Reemplaza la dirección de retorno con el canal de respuestas propio del proxy.
3. Reenvía la solicitud al canal de entrada real del servicio.

El servicio responde, como siempre, a la dirección que trae el mensaje, que ahora es el canal de respuestas del proxy. Por cada respuesta, el proxy busca la entrada guardada por identificador de correlación, hace su trabajo (registrar la latencia, registrar el par, transformar la respuesta) y reenvía la respuesta a la dirección de retorno original.

Los participantes son:

- **Solicitantes.** Sin cambios. Envían solicitudes con una dirección de retorno y esperan ahí las respuestas.
- **Proxy inteligente.** Es dueño del lado de entrada de las solicitudes, de un canal de respuestas privado y de una tabla de intercambios pendientes.
- **Servicio.** Sin cambios. Respeta cualquier dirección de retorno que reciba y copia el identificador de correlación en las respuestas.
- **Tabla de intercambios pendientes.** Mapea el identificador de correlación a la dirección de retorno original y a los metadatos, con un límite de tiempo.
- **Destino de las mediciones.** Donde sea que informe el proxy: métricas, un [Almacén de mensajes](../almacén-de-mensajes/) o el [Bus de control](../bus-de-control/).

No lo confundas con el [Proxy](../proxy/) orientado a objetos de la Banda de los Cuatro. Ambos sustituyen a algo y reenvían llamadas, y la variante «referencia inteligente» del Proxy de GoF agrega contabilidad con el mismo espíritu. La diferencia es que un proxy inteligente trabaja con mensajes asíncronos y tiene que resolver el problema de devolver las respuestas a un destino que reescribió. Un [Embajador](../embajador/) es un proxy fuera del proceso, a nivel de despliegue, para las llamadas de red salientes; cumple un papel similar para los protocolos síncronos, donde la respuesta devuelve por la misma conexión y el problema de la dirección no existe.

## Estructura

```mermaid
sequenceDiagram
    participant W as Warehouse (requestor)
    participant P as Smart proxy
    participant S as Rate service
    W->>P: RateRequest (reply-to: warehouse.replies, corr: 81)
    Note over P: store 81 -> warehouse.replies, t0
    P->>S: RateRequest (reply-to: proxy.replies, corr: 81)
    S->>P: RateQuote (corr: 81) on proxy.replies
    Note over P: look up 81, record t1 - t0
    P->>W: RateQuote (corr: 81) on warehouse.replies
```

Quien solicita se dirige al mismo canal de siempre; operaciones simplemente apuntó ese canal al proxy en lugar de al servicio. El proxy reescribe solo la dirección de retorno, el servicio le responde al proxy y el proxy restaura el destino original. La entrada pendiente se borra una vez que se reenvía la respuesta, o expira si no llega ninguna respuesta a tiempo.

## Ejemplo

El cliente del broker se abstrae como una interfaz mínima. El proxy guarda los intercambios pendientes en memoria con una fecha límite, reporta la latencia y los tiempos de espera agotados, y reenvía las respuestas.

```typescript
export interface Message<T = unknown> {
  messageId: string;
  correlationId: string;
  replyTo?: string;
  headers: Record<string, string>;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  subscribe(channel: string, handler: (message: Message) => Promise<void>): void;
}

export interface ProxyMetrics {
  recordLatency(service: string, ms: number): void;
  recordTimeout(service: string): void;
  recordOrphanReply(service: string): void;
}

interface PendingExchange {
  originalReplyTo: string;
  sentAt: number;
  timer: ReturnType<typeof setTimeout>;
}

export interface SmartProxyOptions {
  serviceName: string;
  inboundChannel: string;  // where requestors send
  serviceChannel: string;  // the real service input
  proxyReplyChannel: string;
  replyTimeoutMs: number;
  now?: () => number;
}

export class SmartProxy {
  private readonly pending = new Map<string, PendingExchange>();
  private readonly now: () => number;

  constructor(
    private readonly broker: Broker,
    private readonly metrics: ProxyMetrics,
    private readonly options: SmartProxyOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  start(): void {
    this.broker.subscribe(this.options.inboundChannel, (m) => this.onRequest(m));
    this.broker.subscribe(this.options.proxyReplyChannel, (m) => this.onReply(m));
  }

  private async onRequest(request: Message): Promise<void> {
    if (!request.replyTo) {
      // One-way message: nothing to correlate, pass it through.
      await this.broker.send(this.options.serviceChannel, request);
      return;
    }
    if (this.pending.has(request.correlationId)) {
      // A redelivered request: keep the original timing, forward again.
      await this.broker.send(this.options.serviceChannel, {
        ...request,
        replyTo: this.options.proxyReplyChannel,
      });
      return;
    }

    const timer = setTimeout(() => {
      if (this.pending.delete(request.correlationId)) {
        this.metrics.recordTimeout(this.options.serviceName);
      }
    }, this.options.replyTimeoutMs);

    this.pending.set(request.correlationId, {
      originalReplyTo: request.replyTo,
      sentAt: this.now(),
      timer,
    });

    try {
      await this.broker.send(this.options.serviceChannel, {
        ...request,
        replyTo: this.options.proxyReplyChannel,
      });
    } catch (error) {
      clearTimeout(timer);
      this.pending.delete(request.correlationId);
      throw error; // let the broker redeliver the original request
    }
  }

  private async onReply(reply: Message): Promise<void> {
    const exchange = this.pending.get(reply.correlationId);
    if (!exchange) {
      // Late reply after timeout, or a reply from before a proxy restart.
      this.metrics.recordOrphanReply(this.options.serviceName);
      return;
    }

    this.metrics.recordLatency(this.options.serviceName, this.now() - exchange.sentAt);
    await this.broker.send(exchange.originalReplyTo, {
      ...reply,
      replyTo: undefined,
      headers: { ...reply.headers, "x-proxied-by": "rates-smart-proxy" },
    });

    clearTimeout(exchange.timer);
    this.pending.delete(reply.correlationId);
  }

  get inFlight(): number {
    return this.pending.size;
  }
}
```

Conectarlo es cuestión de configuración. Operaciones vuelve a apuntar `rates.requests` al proxy y mueve el servicio a una nueva cola de entrada.

```typescript
declare const broker: Broker;

const latencies: number[] = [];

const proxy = new SmartProxy(
  broker,
  {
    recordLatency: (_service, ms) => latencies.push(ms),
    recordTimeout: (service) => console.warn(`${service}: reply timed out`),
    recordOrphanReply: (service) => console.warn(`${service}: reply with no pending request`),
  },
  {
    serviceName: "shipping-rates",
    inboundChannel: "rates.requests",
    serviceChannel: "rates.service.in",
    proxyReplyChannel: "rates.proxy.replies",
    replyTimeoutMs: 5_000,
  },
);
proxy.start();

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
}

setInterval(() => {
  console.info(`shipping-rates p95=${p95(latencies)}ms inFlight=${proxy.inFlight}`);
  latencies.length = 0;
}, 60_000);
```

Dos detalles merecen atención. La entrada pendiente se crea antes de reenviar la solicitud, así que una respuesta muy rápida no puede llegar antes de que el proxy sepa que debe esperarla. Y las respuestas sin entrada pendiente se cuentan, no se descartan en silencio: un conteo creciente de huérfanas suele ser la primera señal de que el tiempo de espera es demasiado corto o de que el proxy se reinició.

## Cuándo usarlo

- Necesitas métricas de [tiempo de respuesta](https://en.wikipedia.org/wiki/Response_time_(technology)) o de tasa de errores para un servicio de mensajería cuyas respuestas van a canales elegidos por quienes solicitan.
- Quieres registrar pares completos de solicitud-respuesta para depurar o auditar sin cambiar a quienes solicitan ni al servicio.
- Quieres agregar en un solo lugar un comportamiento transversal a las respuestas, como caché, marcado de encabezados o adaptación de formato.
- Estás verificando la [calidad de servicio](https://en.wikipedia.org/wiki/Quality_of_service) de un servicio de terceros contra un contrato.
- El servicio y quienes lo solicitan son de equipos distintos, y ninguno debería cargar con la instrumentación operativa.

## Cuándo no usarlo

- El servicio publica todas las respuestas en un solo canal fijo. Una [Escucha de línea](../escucha-de-línea/) en los canales de solicitudes y de respuestas es más simple.
- El intercambio es HTTP síncrono o RPC (llamada a procedimiento remoto). Usa middleware, una malla de servicios o un [Embajador](../embajador/); la respuesta ya devuelve por la misma conexión.
- El servicio no propaga los identificadores de correlación. Arregla eso primero, o el proxy no podrá emparejar los mensajes.
- El rastreo distribuido ya cubre el camino y te da la latencia que necesitas.
- Los presupuestos de latencia son tan estrechos que un salto extra por el broker en cada sentido es inaceptable.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Ve las dos mitades de cada intercambio sin cambiar a quienes solicitan ni al servicio | Agrega dos saltos por el broker y su latencia |
| Centraliza la medición y el manejo transversal de las respuestas | Un nuevo componente con estado que puede fallar y perder las entradas pendientes |
| Funciona con solicitantes que usan colas de respuestas temporales o privadas | Escalar horizontalmente necesita estado compartido o afinidad con el canal de respuestas |
| Detecta las respuestas lentas y perdidas mediante tiempos de espera | Las respuestas tardías después de un tiempo de espera necesitan una política: reenviar, descartar o mandar a mensajes muertos |
| Puede insertarse y quitarse mediante configuración | Depende de identificadores de correlación correctos de punta a punta |

La tensión central está entre la visibilidad y la simplicidad. El proxy inteligente es la única forma de ver los pares de solicitud-respuesta cuando las respuestas están dispersas, pero pone un componente con estado en el camino crítico de cada solicitud. Mantén pequeño ese componente. Un proxy que solo mide y reenvía es fácil de confiar; uno al que le crecen lógica de caché, enrutamiento y transformación se vuelve un servicio por derecho propio, y entonces debería diseñarse como tal.

## Notas de implementación

- **Decide qué pasa cuando el proxy se reinicia.** El estado pendiente en memoria se pierde. O aceptas una ráfaga de respuestas huérfanas (y decides si reenviarlas de todos modos llevando la dirección de retorno original en un encabezado), o guardas las entradas pendientes en un almacén compartido.
- **Llevar la dirección en el mensaje.** Una variante sin estado pone la dirección de retorno original en un encabezado personalizado de la solicitud reenviada. Solo funciona si el servicio copia los encabezados a las respuestas, y muchos no lo hacen.
- **Escalamiento.** Con varias instancias del proxy, usa una tabla de pendientes compartida o dale a cada instancia su propio canal de respuestas para que las respuestas vuelvan a la instancia que tiene el estado.
- **Respuestas tardías.** Reenviar una respuesta después de que quien solicita se rindió puede causar confusión, así que muchos equipos envían las respuestas tardías a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) en su lugar.
- **Úsalo con un desvío.** Combina el proxy con un [Desvío](../desvío/) para que operaciones pueda activar y desactivar la instrumentación mediante el [Bus de control](../bus-de-control/).
- **Pruebas.** Inyecta el reloj, simula una respuesta que llega antes de que `send` se resuelva, una respuesta después del tiempo de espera y una solicitud reentregada con el mismo identificador de correlación.

## Usos conocidos

- En *Enterprise Integration Patterns*, el caso de estudio de gestión de sistemas instrumenta el loan broker con un proxy inteligente que guarda la dirección de retorno de cada cliente, envía las respuestas a un canal fijo y las correlaciona para medir los tiempos de respuesta.
- Apache Camel, Spring Integration y frameworks de integración similares ofrecen los bloques de construcción (intercambios de solicitud-respuesta, encabezados reply-to, correlación) con los que los equipos arman proxies inteligentes; ninguno es una funcionalidad de producto dedicada, así que trátalos como bloques de construcción y no como implementaciones listas para usar.

## Patrones relacionados

- [Solicitud-respuesta](../solicitud-respuesta/): el intercambio que instrumenta el proxy inteligente.
- [Dirección de retorno](../dirección-de-retorno/): el encabezado que el proxy reescribe y restaura.
- [Identificador de correlación](../identificador-de-correlación/): cómo empareja el proxy una respuesta con su solicitud.
- [Escucha de línea](../escucha-de-línea/): la opción más simple y sin estado cuando las respuestas usan un canal fijo.
- [Desvío](../desvío/): enruta el tráfico por el proxy solo cuando lo quieres.
- [Proxy](../proxy/): el ancestro orientado a objetos, para las llamadas dentro del proceso.
- [Embajador](../embajador/): el proxy fuera del proceso para las llamadas de red síncronas.
- [Almacén de mensajes](../almacén-de-mensajes/): un destino natural para los pares de solicitud-respuesta que observa el proxy.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Smart Proxy», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SmartProxy.html>
- Gregor Hohpe y Bobby Woolf, «Loan Broker System Management», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementExample.html>
- Gregor Hohpe y Bobby Woolf, «Return Address», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ReturnAddress.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Proxy y su variante de referencia inteligente.
- Microsoft, «Ambassador pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 6, «Monitoring Distributed Systems». <https://sre.google/sre-book/monitoring-distributed-systems/>
- Wikipedia, «Proxy server». <https://en.wikipedia.org/wiki/Proxy_server>
