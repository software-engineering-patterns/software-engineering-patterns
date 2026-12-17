---
title: Dispersión-recolección
slug: dispersión-recolección
category: enterprise-integration
kind: pattern
summary: Envía la misma solicitud a varios destinatarios en paralelo y luego reúne sus respuestas y las combina en una sola respuesta.
aliases:
  - Reparto y reunión
  - Difusión-agregación
  - Scatter-Gather
  - Fan-out/Fan-in
  - Broadcast-Aggregate
tags:
  - messaging
  - integration
  - parallelism
  - fan-out
related:
  - lista-de-destinatarios
  - agregador
  - canal-de-publicación-suscripción
  - procesador-de-mensajes-compuesto
  - solicitudes-de-cobertura
  - composición-de-api
  - bifurcación-unión
  - identificador-de-correlación
---
# Dispersión-recolección

## Resumen

La dispersión-recolección envía una solicitud a varios destinatarios a la vez, espera sus respuestas y las combina en una sola. La mitad de «dispersión» es una [Lista de destinatarios](../lista-de-destinatarios/) o un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/); la mitad de «recolección» es un [Agregador](../agregador/). Es el patrón detrás de «pide cotizaciones a cada paquetería y muestra la más barata», «pregunta a cada shard y fusiona los resultados» y «llama a cada banco y elige la mejor tasa».

## También conocido como

Reparto y reunión (fan-out/fan-in, el nombre que usan Azure Durable Functions y muchos motores de flujos de trabajo), difusión-agregación (broadcast-aggregate). Hohpe y Woolf llaman a las dos variantes distribución y subasta.

## Intención

Obtener la mejor respuesta, o la más completa, de un conjunto de respondedores independientes, en aproximadamente el tiempo del respondedor más lento que estés dispuesto a esperar, y presentársela a quien llama como una sola respuesta.

## Problema

Tu página de pago muestra opciones de envío. Las tarifas vienen de cuatro paqueterías, cada una con su propia API: una es rápida y fiable, una es lenta los lunes, una agota su tiempo de espera de vez en cuando y una paquetería regional solo atiende algunos códigos postales. El cliente debería ver las opciones más baratas y más rápidas en menos de un segundo, sin esperar a la paquetería que está teniendo un mal día.

Llamar a las paqueterías una tras otra suma sus latencias: 300 + 450 + 900 + 200 milisegundos son casi dos segundos, y un solo tiempo de espera agotado lo empeora. Llamar solo a tu paquetería favorita deja dinero sobre la mesa. Necesitas preguntarles a todas al mismo tiempo, decidir cuánto esperar y elegir o fusionar las respuestas que volvieron, tratando las respuestas tardías o faltantes como un resultado normal y no como un error.

La misma forma aparece en los intermediarios de préstamos que consultan bancos, en la búsqueda de vuelos que consulta aerolíneas, en un motor de búsqueda que consulta los shards del índice y en un motor de precios que reúne ofertas de proveedores. En cada caso la solicitud es la misma, los respondedores son independientes y la respuesta depende de varias de sus respuestas.

## Contexto y fuerzas

- **Los respondedores son independientes y se ejecutan en paralelo.** La latencia total debería estar cerca de la respuesta esperada más lenta, no de la suma.
- **Los respondedores difieren en velocidad y fiabilidad.** Esperar al más lento significa que tu [latencia de cola](https://en.wikipedia.org/wiki/Tail_latency) es la peor de las suyas.
- **No se necesita cada respuesta.** A menudo tres de cuatro cotizaciones bastan para elegir un buen precio.
- **El conjunto de destinatarios puede ser conocido o abierto.** A veces tú eliges las paqueterías; a veces cualquier proveedor interesado puede ofertar.
- **Las respuestas deben correlacionarse.** En un sistema basado en mensajes, las respuestas de muchas solicitudes comparten un canal y deben relacionarse con la solicitud correcta.
- **El coste escala con el reparto.** Cada solicitud se multiplica en N llamadas, N cobros y N veces la carga sobre la infraestructura compartida.

## Solución

Divide el trabajo en una fase de dispersión y una fase de recolección, unidas por un identificador de correlación y una política de terminación.

1. **Dispersión.** Asígnale a la solicitud un [Identificador de correlación](../identificador-de-correlación/) y envíala a cada destinatario. Hay dos variantes:
   - **Distribución**: una [Lista de destinatarios](../lista-de-destinatarios/) envía la solicitud a un conjunto de destinatarios conocido y elegido. Tú controlas a quién se le pregunta y sabes cuántas respuestas esperar.
   - **Subasta**: un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) difunde la solicitud a quien se suscriba. Los destinatarios pueden unirse sin cambiar al solicitante, pero ya no sabes cuántas respuestas esperar.
2. **Respuesta.** Cada destinatario responde a un canal de respuestas compartido (una [Dirección de retorno](../dirección-de-retorno/)), copiando el identificador de correlación.
3. **Recolección.** Un [Agregador](../agregador/) reúne las respuestas por identificador de correlación y decide cuándo tiene suficientes, usando una política de terminación: esperar a todas, una fecha límite, la primera respuesta aceptable, o una fecha límite con liberación anticipada ante una respuesta lo bastante buena.
4. **Combinación.** El agregador selecciona la mejor respuesta, las fusiona o las devuelve todas, y envía una respuesta al solicitante original.

Los participantes son el solicitante, el mecanismo de dispersión, los destinatarios, el canal de respuestas, el agregador con su política de terminación y su función de combinación, y la respuesta final.

Es fácil confundir la dispersión-recolección con tres vecinos. Un [Procesador de mensajes compuesto](../procesador-de-mensajes-compuesto/) envía *partes distintas* de un mensaje a procesadores distintos, mientras que la dispersión-recolección envía *la misma solicitud* a varios. Las [Solicitudes de cobertura](../solicitudes-de-cobertura/) envían la misma solicitud a réplicas del mismo servicio y toman la primera respuesta, solo para reducir la latencia, mientras que la dispersión-recolección les pregunta a respondedores que dan respuestas distintas y las compara. La [Composición de API](../composición-de-api/) llama a varios servicios con consultas distintas para montar una respuesta, lo que se parece más a un procesador de mensajes compuesto que a una subasta de cotizaciones.

## Estructura

```mermaid
sequenceDiagram
    participant C as Checkout
    participant SG as Scatter-Gather
    participant A as Carrier A
    participant B as Carrier B
    participant D as Carrier C
    C->>SG: rate request (correlation 9f3)
    par scatter
        SG->>A: quote 9f3
        SG->>B: quote 9f3
        SG->>D: quote 9f3
    end
    A-->>SG: 12.40 USD, 3 days
    D-->>SG: 9.95 USD, 5 days
    Note over SG: deadline reached, B still pending
    SG->>B: cancel
    SG-->>C: best options from A and C
```

El proceso de pago envía una solicitud de tarifas. La dispersión-recolección la envía a tres paqueterías en paralelo. Dos responden antes de la fecha límite; la tercera sigue pendiente, así que su solicitud se cancela y se registra su ausencia. La etapa de recolección devuelve las opciones que tiene, ordenadas. El proceso de pago nunca trata con paqueterías individuales.

## Ejemplo

Esta es una dispersión-recolección en tiempo de solicitud, la forma más común en el código de servicios: el solicitante espera, así que el estado de recolección vive en memoria mientras dura la llamada. La función admite una fecha límite estricta, un número mínimo de respuestas y una prueba opcional de «lo bastante buena» que libera antes.

```typescript
export interface Responder<Q, A> {
  name: string;
  ask(request: Q, signal: AbortSignal): Promise<A>;
}

export interface GatherPolicy<A> {
  deadlineMs: number;
  minReplies: number;                   // fewer than this at the deadline counts as failure
  goodEnough?: (reply: A) => boolean;   // release early when a reply is this good
}

export interface Gathered<A> {
  replies: { responder: string; reply: A; elapsedMs: number }[];
  failed: { responder: string; reason: string }[];
  timedOut: string[];
}

export class NotEnoughRepliesError extends Error {
  constructor(public readonly gathered: Gathered<unknown>, needed: number) {
    super(`only ${gathered.replies.length} of ${needed} required replies arrived`);
    this.name = "NotEnoughRepliesError";
  }
}

export function scatterGather<Q, A>(
  request: Q,
  responders: readonly Responder<Q, A>[],
  policy: GatherPolicy<A>,
): Promise<Gathered<A>> {
  const controller = new AbortController();
  const started = performance.now();
  const gathered: Gathered<A> = { replies: [], failed: [], timedOut: [] };
  const pending = new Set(responders.map((r) => r.name));

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      gathered.timedOut = [...pending];
      controller.abort(); // cancel whatever is still in flight
      if (gathered.replies.length >= policy.minReplies) resolve(gathered);
      else reject(new NotEnoughRepliesError(gathered, policy.minReplies));
    };
    const timer = setTimeout(finish, policy.deadlineMs);

    for (const responder of responders) {
      responder
        .ask(request, controller.signal)
        .then((reply) => {
          if (settled) return;
          gathered.replies.push({ responder: responder.name, reply, elapsedMs: performance.now() - started });
          if (policy.goodEnough?.(reply)) finish();
        })
        .catch((error: unknown) => {
          if (!settled) gathered.failed.push({ responder: responder.name, reason: String(error) });
        })
        .finally(() => {
          pending.delete(responder.name);
          if (pending.size === 0) finish();
        });
    }
  });
}
```

El caso de uso de las tarifas de envío. Primero se filtran las paqueterías (la variante de distribución: tú eliges a quién preguntar) y luego se les pregunta en paralelo con una fecha límite de 800 milisegundos. Una oferta de envío gratis es lo bastante buena para dejar de esperar.

```typescript
interface RateRequest {
  correlationId: string;
  originPostalCode: string;
  destinationPostalCode: string;
  destinationCountry: string;
  weightGrams: number;
}

interface RateQuote {
  carrier: string;
  service: string;
  priceCents: number;
  currency: "USD";
  transitDays: number;
}

interface CarrierClient extends Responder<RateRequest, RateQuote[]> {
  serves(request: RateRequest): boolean;
}

declare const carriers: CarrierClient[];

export async function shippingOptions(request: RateRequest): Promise<RateQuote[]> {
  const eligible = carriers.filter((c) => c.serves(request));

  try {
    const gathered = await scatterGather(request, eligible, {
      deadlineMs: 800,
      minReplies: 1,
      goodEnough: (quotes) => quotes.some((q) => q.priceCents === 0 && q.transitDays <= 3),
    });

    if (gathered.timedOut.length > 0 || gathered.failed.length > 0) {
      console.info("partial carrier response", {
        correlationId: request.correlationId,
        timedOut: gathered.timedOut,
        failed: gathered.failed.map((f) => f.responder),
      });
    }

    return gathered.replies
      .flatMap((r) => r.reply)
      .sort((a, b) => a.priceCents - b.priceCents || a.transitDays - b.transitDays)
      .slice(0, 5);
  } catch (error) {
    if (error instanceof NotEnoughRepliesError) {
      return [{ carrier: "house", service: "standard", priceCents: 899, currency: "USD", transitDays: 7 }]; // flat-rate fallback
    }
    throw error;
  }
}
```

Los detalles que importan: la señal de cancelación aborta las llamadas a paqueterías en curso una vez decidida la respuesta, para que no sigas pagando por trabajo que nadie leerá; las paqueterías que agotaron su tiempo de espera se notifican por separado de las que fallaron, porque «lenta» y «rota» piden arreglos distintos; y quien llama tiene una [Alternativa de respaldo](../alternativa-de-respaldo/) cuando nadie responde a tiempo.

En una versión asíncrona basada en mensajes, los mismos pasos se vuelven infraestructura: el solicitante publica la solicitud con un ID de correlación y un canal de respuestas, una lista de destinatarios o un tópico la reparte, y un agregador durable (consulta el ejemplo de [Agregador](../agregador/)) reúne las respuestas y aplica la fecha límite con un temporizador en lugar de `setTimeout`.

## Cuándo usarlo

- Varios respondedores independientes pueden responder cada uno la misma solicitud, y la mejor respuesta depende de comparar o fusionar sus respuestas.
- Quieres cotizaciones, ofertas o pujas en competencia: tarifas de envío, tasas de préstamo, precios de proveedores, pujas publicitarias.
- Los datos están particionados entre shards o regiones, y una consulta debe preguntarle a cada uno y fusionar los resultados.
- Quieres que la latencia total siga al respondedor esperado más lento, no a la suma de todos los respondedores.
- Puedes definir qué significa «suficientes respuestas»: todas, un recuento mínimo, una fecha límite o una respuesta lo bastante buena.

## Cuándo no usarlo

- Solo necesitas una respuesta y cualquier réplica puede darla. Envía a una, o usa [Solicitudes de cobertura](../solicitudes-de-cobertura/) si el problema es la latencia de cola.
- Cada respondedor necesita una parte distinta del mensaje. Eso es un [Procesador de mensajes compuesto](../procesador-de-mensajes-compuesto/).
- Los pasos dependen de los resultados de los otros, así que no pueden ejecutarse en paralelo. Usa una secuencia, una [Hoja de ruta](../hoja-de-ruta/) o un [Gestor de procesos](../gestor-de-procesos/).
- Los respondedores son caros o tienen límite de tasa y el reparto multiplicaría el coste más allá de lo que vale la mejor respuesta. Pregúntale a un subconjunto más pequeño y más inteligente.
- Necesitas resultados atómicos, de todo o nada, entre los respondedores. La dispersión-recolección reúne respuestas; no coordina confirmaciones. Ese es el trabajo de una [Saga](../saga/) o de un protocolo de transacciones.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La latencia se acerca al respondedor esperado más lento, no a la suma | El reparto multiplica la carga y el coste por el número de destinatarios |
| Mejores respuestas al comparar varias fuentes | La latencia de cola del conjunto es al menos la del peor respondedor esperado |
| Tolera respondedores lentos o fallidos con fechas límite y mínimos | Los resultados parciales son normales y cada quien llama debe gestionarlos |
| La variante de distribución da control; la variante de subasta da apertura | La variante de subasta no puede saber cuántas respuestas esperar |
| El solicitante ve una solicitud y una respuesta | La correlación, la cancelación y el estado de agregación agregan complejidad |

La tensión central está entre la completitud y la latencia, agudizada por el reparto. Si cada uno de diez respondedores es lento el uno por ciento de las veces, esperar a los diez significa que aproximadamente una solicitud de cada diez es lenta, un punto que Dean y Barroso plantean con fuerza en «The Tail at Scale». Cuantos más respondedores preguntes, más probable es que estés esperando a alguien. Así que decide de antemano cuánto vale la respuesta: fija una fecha límite según la paciencia de la persona usuaria, un mínimo según la definición del negocio de una respuesta útil, y acepta que la mejor cotización a veces llega demasiado tarde para contar.

## Notas de implementación

- **Fija siempre una fecha límite.** Una dispersión-recolección sin una hereda la peor latencia de cada respondedor, para siempre. Combínala con un [Tiempo de espera](../tiempo-de-espera/) por llamada y con cancelación, para que las llamadas abandonadas dejen de consumir recursos.
- **Informa de forma explícita los resultados parciales.** Devuelve, junto con la respuesta, qué respondedores agotaron su tiempo de espera o fallaron. Supervisa esas tasas por respondedor; una paquetería que agota su tiempo de espera el 30 por ciento de las veces es una conversación con el proveedor, no un problema de ajuste.
- **Acota el reparto.** Filtra los destinatarios antes de dispersar (solo las paqueterías que atienden el destino) y limita la concurrencia cuando la lista de destinatarios puede ser grande.
- **Protege a los respondedores.** Una página popular que dispersa a cinco servicios convierte una solicitud de la persona usuaria en cinco solicitudes al backend. Agrega caché para las solicitudes repetibles y un [Interruptor automático](../interruptor-automático/) por respondedor, para que uno muerto se salte en lugar de esperarse.
- **Correlaciona en las versiones asíncronas.** Las respuestas en un canal compartido deben llevar el ID de correlación, y el agregador debe ignorar las respuestas de solicitudes que ya terminaron.
- **Variante de subasta: planifica para recuentos desconocidos.** Con la dispersión por publicación-suscripción no puedes esperar a «todas», así que usa una fecha límite o una regla de «la primera lo bastante buena».
- **Prueba con falsos controlables.** Los respondedores que responden después de un retraso configurable, fallan o nunca responden hacen que cada rama de la lógica de terminación pueda probarse.

## Usos conocidos

- El `ScatterGatherHandler` de Spring Integration combina un canal de publicación-suscripción (subasta) o un enrutador de lista de destinatarios (distribución) con un manejador de agregación.
- Apache Camel documenta la dispersión-recolección como una combinación de su lista de destinatarios o su multicast con una estrategia de agregación.
- El enrutador Scatter-Gather de MuleSoft envía un mensaje a varias rutas de forma concurrente y reúne sus resultados en un solo mensaje.
- El estado Parallel de AWS Step Functions ejecuta ramas fijas de forma concurrente y produce un array con sus resultados; Azure Durable Functions documenta la misma idea como el patrón fan-out/fan-in.
- Los motores de búsqueda distribuidos envían una consulta a cada shard y fusionan los mejores resultados de cada shard, la forma que analizan Dean y Barroso en «The Tail at Scale».

## Patrones relacionados

- [Lista de destinatarios](../lista-de-destinatarios/): la mitad de dispersión de la variante de distribución.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): la mitad de dispersión de la variante de subasta.
- [Agregador](../agregador/): la mitad de recolección; aporta las reglas de completitud y de combinación.
- [Procesador de mensajes compuesto](../procesador-de-mensajes-compuesto/): divide un mensaje y envía partes distintas a procesadores distintos.
- [Solicitudes de cobertura](../solicitudes-de-cobertura/): duplica una solicitud hacia réplicas equivalentes y conserva la primera respuesta, para reducir la latencia de cola.
- [Composición de API](../composición-de-api/): la composición síncrona de consultas distintas a servicios distintos en una respuesta.
- [Bifurcación-unión](../bifurcación-unión/): el ancestro, dentro del proceso y orientado al cómputo, del reparto y la reunión.
- [Identificador de correlación](../identificador-de-correlación/): relaciona las respuestas con su solicitud en las implementaciones asíncronas.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El patrón «Scatter-Gather» y el ejemplo del intermediario de préstamos. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Scatter-Gather», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Gregor Hohpe y Bobby Woolf, «Composed Messaging Example» (el intermediario de préstamos), sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ComposedMessagingExample.html>
- Jeffrey Dean y Luiz André Barroso, «The Tail at Scale», *Communications of the ACM* 56(2), 2013. <https://doi.org/10.1145/2408776.2408794>
- Referencia de Spring Integration, «Scatter-Gather». <https://docs.spring.io/spring-integration/reference/scatter-gather.html>
- Documentación de Apache Camel, «Scatter-Gather». <https://camel.apache.org/components/latest/eips/scatter-gather.html>
- Documentación de MuleSoft, «Scatter-Gather Router». <https://docs.mulesoft.com/mule-runtime/latest/scatter-gather-concept>
- Documentación de AWS, «Parallel workflow state», AWS Step Functions Developer Guide. <https://docs.aws.amazon.com/step-functions/latest/dg/state-parallel.html>
- Microsoft, «What are Durable Functions?» (patrón fan-out/fan-in), Microsoft Learn. <https://learn.microsoft.com/en-us/azure/durable-task/durable-functions/durable-functions-overview>
