---
title: Interruptor automático
slug: interruptor-automático
category: resilience
kind: pattern
summary: Deja de llamar por un rato a una dependencia que está fallando, falla rápido en su lugar y sondea con cuidado antes de volver a confiar en ella.
aliases:
  - Breaker
  - Disyuntor
  - Circuit Breaker
tags:
  - fault-tolerance
  - distributed-systems
  - microservices
  - stability
related:
  - reintento
  - tiempo-de-espera
  - mamparo
  - alternativa-de-respaldo
  - retroceso-exponencial-con-fluctuación
  - monitorización-de-extremos-de-salud
  - descarte-de-carga
---
# Interruptor automático

## Resumen

Un interruptor automático envuelve las llamadas a una dependencia remota y las ve fallar. Cuando los fallos cruzan un umbral, el interruptor se «abre» y rechaza de inmediato las llamadas siguientes, sin tocar la dependencia. Después de un periodo de enfriamiento deja pasar unas cuantas llamadas de prueba, y solo se vuelve a cerrar cuando esas tienen éxito. El resultado es que un servicio enfermo deja de arrastrar consigo a cada uno de quienes lo llaman.

## También conocido como

Breaker, disyuntor. Algunas bibliotecas llaman a todo el mecanismo un «fusible», aunque un fusible es de un solo uso y un interruptor se restablece solo.

## Intención

Evitar que una dependencia que falla o está lenta agote los recursos de quien llama, darle a la dependencia espacio para recuperarse y convertir los fallos lentos y caros en fallos rápidos, baratos y explícitos que quien llama pueda gestionar.

## Problema

Imagina un servicio de checkout que llama a un proveedor de pagos por HTTP. Una tarde, el proveedor empieza a tardar 30 segundos en responder y luego agota el tiempo de espera. Cada solicitud de checkout ahora retiene una conexión, un hilo o un espacio del bucle de eventos y un pedazo de memoria durante 30 segundos antes de fallar. Las solicitudes se apilan detrás. El pool de conexiones se vacía, el servicio de checkout deja de responder las revisiones de salud, el balanceador de carga lo marca como no sano, y las páginas de producto que llaman a checkout para obtener un resumen del carrito también empiezan a colgarse.

Nada en el código de checkout estaba roto. Una dependencia remota se volvió lenta, y como cada quien llama seguía esperando con cortesía y reintentando, la lentitud se propagó hacia afuera. Esto es una [falla en cascada](https://en.wikipedia.org/wiki/Cascading_failure): un fallo en un componente sobrecarga a sus vecinos, que luego fallan y sobrecargan a los suyos.

Dos observaciones hacen posible la solución. Primero, cuando una dependencia falló las últimas 50 llamadas seguidas, la llamada 51 casi seguramente también fallará, así que hacerla es puro desperdicio. Segundo, es más probable que la dependencia se recupere si quienes la llaman dejan de martillarla.

## Contexto y fuerzas

- **Las llamadas remotas fallan distinto que las llamadas locales.** Pueden colgarse, agotar su tiempo de espera, devolver errores o tener éxito lentamente. Una función local nunca te deja esperando 30 segundos para nada.
- **Esperar es caro.** Cada llamada bloqueada retiene recursos: sockets, espacios del pool, memoria, la paciencia de las personas usuarias.
- **Los reintentos multiplican la carga.** Reintentar contra un servicio en problemas es el reflejo correcto para un tropiezo transitorio y el incorrecto para una interrupción sostenida.
- **Igualmente quieres recuperar la dependencia.** Un corte permanente es fácil; saber cuándo volver a intentar es la parte difícil.
- **Quienes llaman necesitan una señal clara.** «El proveedor de pagos está caído, usa la alternativa» es mucho más útil que un tiempo de espera genérico después de 30 segundos.
- **Los falsos positivos duelen.** Un interruptor que se dispara con un solo error, o con errores causados por una entrada inválida, rechaza tráfico sano.

## Solución

Pon un proxy con estado frente a la dependencia. El proxy es una pequeña [máquina de estados finitos](https://en.wikipedia.org/wiki/Finite-state_machine) con tres estados:

- **Cerrado.** Operación normal. Las llamadas pasan. El interruptor registra los éxitos y los fallos en una ventana reciente. Cuando la tasa de fallos (o el recuento) cruza un umbral, pasa a Abierto.
- **Abierto.** Las llamadas fallan de inmediato con un error distintivo de «circuito abierto», sin contactar a la dependencia. Después de un periodo de enfriamiento configurado, el interruptor pasa a Semiabierto.
- **Semiabierto.** El interruptor permite que pase un número limitado de llamadas de prueba. Si tienen éxito, reinicia sus contadores y pasa a Cerrado. Si alguna falla, vuelve directo a Abierto y reinicia el enfriamiento.

Los participantes son:

- **Cliente**: el código que quiere llamar a la dependencia.
- **Interruptor automático**: guarda el estado, las estadísticas de fallos y la configuración (umbral, ventana, enfriamiento, número de pruebas).
- **Operación protegida**: la llamada remota, normalmente ya envuelta en un [Tiempo de espera](../tiempo-de-espera/).
- **Clasificador de fallos**: decide qué resultados cuentan como fallos. Un `503 Service Unavailable` cuenta; un `400 Bad Request` causado por la propia entrada inválida de quien llama normalmente no debería contar.

El interruptor no hace funcionar a la dependencia. Cambia lo que cuesta el fallo: en lugar de lento y voraz en recursos, el fallo se vuelve rápido y explícito, lo que permite que el cliente elija una [Alternativa de respaldo](../alternativa-de-respaldo/), encole el trabajo para después o informe un error claro.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Closed: success, or failure below threshold
    Closed --> Open: failure rate crosses threshold
    Open --> Open: call rejected immediately
    Open --> HalfOpen: cool-down elapsed
    HalfOpen --> Closed: trial calls succeed
    HalfOpen --> Open: any trial call fails
```

El cliente siempre habla con el interruptor, nunca directamente con la dependencia. En Cerrado, el interruptor reenvía cada llamada y registra el resultado. En Abierto, responde en nombre de la dependencia con un rechazo inmediato. En Semiabierto, reenvía un número pequeño y controlado de llamadas como sondeos. Cada transición es un buen momento para emitir una línea de log y una métrica, porque un interruptor que cambia de estado es una de las señales más útiles en un sistema distribuido.

## Ejemplo

Este interruptor en TypeScript usa una ventana deslizante de los resultados recientes, un recuento mínimo de llamadas para que un fallo temprano no pueda dispararlo, un enfriamiento y un límite de sondeos concurrentes en semiabierto.

```typescript
type BreakerState = "closed" | "open" | "half-open";

export class CircuitOpenError extends Error {
  constructor(public readonly circuitName: string, public readonly retryAfterMs: number) {
    super(`Circuit "${circuitName}" is open; retry after ${retryAfterMs} ms`);
    this.name = "CircuitOpenError";
  }
}

export interface CircuitBreakerOptions {
  name: string;
  failureRateThreshold: number; // 0..1, for example 0.5
  minimumCalls: number;         // do not judge on fewer calls than this
  windowSize: number;           // number of recent calls to remember
  openDurationMs: number;       // cool-down before probing
  halfOpenMaxCalls: number;     // concurrent probes allowed
  isFailure?: (error: unknown) => boolean;
  onStateChange?: (from: BreakerState, to: BreakerState) => void;
  now?: () => number;           // injectable clock for tests
}

export class CircuitBreaker {
  private state: BreakerState = "closed";
  private outcomes: boolean[] = []; // true = failure
  private openedAt = 0;
  private halfOpenInFlight = 0;
  private halfOpenSuccesses = 0;
  private readonly now: () => number;
  private readonly isFailure: (error: unknown) => boolean;

  constructor(private readonly options: CircuitBreakerOptions) {
    this.now = options.now ?? Date.now;
    this.isFailure = options.isFailure ?? (() => true);
  }

  get currentState(): BreakerState {
    if (this.state === "open" && this.now() - this.openedAt >= this.options.openDurationMs) {
      this.transition("half-open");
    }
    return this.state;
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    const state = this.currentState;

    if (state === "open") {
      const retryAfter = this.options.openDurationMs - (this.now() - this.openedAt);
      throw new CircuitOpenError(this.options.name, Math.max(0, retryAfter));
    }
    if (state === "half-open" && this.halfOpenInFlight >= this.options.halfOpenMaxCalls) {
      throw new CircuitOpenError(this.options.name, 0);
    }

    if (state === "half-open") this.halfOpenInFlight++;
    try {
      const result = await operation();
      this.recordSuccess(state);
      return result;
    } catch (error) {
      if (this.isFailure(error)) this.recordFailure(state);
      else this.recordSuccess(state); // caller errors say nothing about dependency health
      throw error;
    } finally {
      if (state === "half-open") this.halfOpenInFlight--;
    }
  }

  private recordSuccess(stateAtCall: BreakerState): void {
    if (stateAtCall === "half-open") {
      this.halfOpenSuccesses++;
      if (this.halfOpenSuccesses >= this.options.halfOpenMaxCalls) this.transition("closed");
      return;
    }
    this.push(false);
  }

  private recordFailure(stateAtCall: BreakerState): void {
    if (stateAtCall === "half-open") {
      this.transition("open");
      return;
    }
    this.push(true);
    const failures = this.outcomes.filter(Boolean).length;
    if (
      this.outcomes.length >= this.options.minimumCalls &&
      failures / this.outcomes.length >= this.options.failureRateThreshold
    ) {
      this.transition("open");
    }
  }

  private push(failed: boolean): void {
    this.outcomes.push(failed);
    if (this.outcomes.length > this.options.windowSize) this.outcomes.shift();
  }

  private transition(to: BreakerState): void {
    const from = this.state;
    if (from === to) return;
    this.state = to;
    this.outcomes = [];
    this.halfOpenSuccesses = 0;
    if (to === "open") this.openedAt = this.now();
    this.options.onStateChange?.(from, to);
  }
}
```

Este es el interruptor en uso, protegiendo a un proveedor de pagos. El tiempo de espera está dentro del interruptor para que las llamadas lentas cuenten como fallos, y el cliente recurre a encolar el pago cuando el circuito está abierto.

```typescript
class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

const paymentsBreaker = new CircuitBreaker({
  name: "payments-provider",
  failureRateThreshold: 0.5,
  minimumCalls: 20,
  windowSize: 50,
  openDurationMs: 30_000,
  halfOpenMaxCalls: 3,
  // A 4xx means our request was wrong, not that the provider is unhealthy.
  isFailure: (error) => !(error instanceof HttpError && error.status < 500),
  onStateChange: (from, to) => console.warn(`payments breaker: ${from} -> ${to}`),
});

interface ChargeRequest { orderId: string; amountCents: number; currency: string }
interface ChargeResult { status: "charged" | "queued"; reference: string }

async function chargeCard(request: ChargeRequest): Promise<ChargeResult> {
  try {
    return await paymentsBreaker.execute(async () => {
      const response = await fetch("https://payments.example.com/v1/charges", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": request.orderId },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(2_000),
      });
      if (!response.ok) throw new HttpError(response.status);
      const body = (await response.json()) as { id: string };
      return { status: "charged" as const, reference: body.id };
    });
  } catch (error) {
    if (error instanceof CircuitOpenError) {
      await enqueueForLater(request); // fallback: accept the order, charge when the provider recovers
      return { status: "queued", reference: request.orderId };
    }
    throw error;
  }
}

declare function enqueueForLater(request: ChargeRequest): Promise<void>;
```

Fíjate en tres detalles. La clave de idempotencia hace seguro un reintento posterior del mismo cargo (consulta [Clave de idempotencia](../clave-de-idempotencia/)). El tiempo de espera de 2 segundos garantiza que un proveedor colgado se cuente rápido como falla. Y la alternativa es una decisión de negocio: para esta tienda, aceptar el pedido y cobrar después es mejor que perder la venta.

## Cuándo usarlo

- Llamas a un servicio remoto, a una base de datos o a una API de terceros que puede volverse lenta o no estar disponible.
- Un fallo de esa dependencia puede acaparar recursos escasos en quien llama: hilos, conexiones, espacios del pool, memoria.
- Tienes una alternativa sensata cuando la dependencia está caída: un valor en caché, un valor predeterminado, una cola, una funcionalidad degradada o un error claro.
- Muchas instancias de tu servicio llaman a la misma dependencia, así que la presión colectiva de los reintentos podría impedir que se recupere.
- Quieres una señal clara y observable cuando una dependencia no está sana.

## Cuándo no usarlo

- Para llamadas a recursos puramente locales, dentro del proceso, donde el fallo es inmediato y barato igualmente.
- Como sustituto de la gestión de errores causados por tu propia entrada inválida. Los fallos de validación no son una interrupción.
- Cuando cada llamada apunta a un recurso distinto detrás de un extremo (por ejemplo, fragmentos por inquilino). Un solo interruptor dejaría que un fragmento malo bloqueara a todos; usa un interruptor por fragmento o ningún interruptor.
- Cuando la dependencia es obligatoria, no hay alternativa y las solicitudes son raras. Un tiempo de espera simple con un error claro puede ser todo lo que necesitas.
- Como el único mecanismo de resiliencia. Un interruptor sin tiempos de espera nunca ve fallar las llamadas lentas, y un interruptor sin alternativa solo falla más rápido.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detiene los fallos en cascada liberando rápido los recursos de quien llama | Añade estado, configuración y otro componente que probar |
| Le da a la dependencia en problemas espacio para recuperarse | Los umbrales mal ajustados causan disparos falsos o se disparan demasiado tarde |
| Convierte los fallos lentos en fallos rápidos, explícitos y gestionables | Mientras está abierto, fallan algunas solicitudes que podrían haber tenido éxito |
| Hace visible la salud de la dependencia mediante los cambios de estado | Los interruptores por instancia no coinciden entre sí; el estado compartido añade coste de coordinación |
| Hace posible la degradación elegante mediante alternativas | Puede ocultar una interrupción real si nadie alerta sobre el estado del interruptor |

La tensión central está entre la protección y la disponibilidad. Un interruptor sensible protege de forma agresiva a quien llama y a la dependencia, pero rechaza solicitudes que habrían tenido éxito. Un interruptor indulgente deja pasar más tráfico, pero reacciona lento ante una interrupción real. Resuélvelo con datos: fija el recuento mínimo de llamadas lo bastante alto para que el ruido estadístico no pueda dispararlo, basa el umbral en la tasa de fallos en lugar del recuento bruto y ajusta el enfriamiento al tiempo de recuperación típico de la dependencia. Luego alerta sobre los cambios de estado para que un interruptor abierto sea una alerta, no un secreto.

## Notas de implementación

- **Cuenta las llamadas lentas como fallos.** Siempre pon un [Tiempo de espera](../tiempo-de-espera/) dentro del interruptor. Algunas bibliotecas también miden una «tasa de llamadas lentas» por separado de la tasa de errores.
- **Clasifica los fallos.** Cuenta los tiempos de espera agotados, los errores de conexión y las respuestas `5xx`. Ignora las respuestas `4xx` causadas por quien llama, e ignora las cancelaciones que dispara quien llama.
- **Elige el alcance a propósito.** Un interruptor por dependencia es el punto de partida habitual. Usa alcances más finos (por extremo, por host, por inquilino) cuando partes de una dependencia fallan de forma independiente.
- **El estado por instancia normalmente está bien.** Cada instancia de tu servicio mantiene su propio interruptor. Convergen rápido porque todos ven los mismos fallos. El estado compartido y distribuido del interruptor rara vez vale su complejidad.
- **Combínalo con reintentos con cuidado.** Los reintentos van dentro del interruptor solo si quieres que cada reintento se cuente; más a menudo van fuera, con [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/), y se detienen en cuanto el interruptor indica que está abierto.
- **Prueba con un reloj inyectable.** La opción `now` del ejemplo permite que las pruebas adelanten el tiempo en lugar de dormir.
- **Expón el estado.** Publica el estado del interruptor como una métrica e inclúyelo en los extremos de salud, pero no hagas que tu propia revisión de disponibilidad falle solo porque un interruptor posterior está abierto, o propagarás la interrupción que querías contener.

## Usos conocidos

- Netflix Hystrix popularizó el patrón para los servicios Java; ahora está en modo de mantenimiento, y su documentación todavía explica bien el diseño.
- Resilience4j, el sucesor común en Java, ofrece ventanas deslizantes basadas en recuento y en tiempo, y umbrales de llamadas lentas.
- Polly proporciona interruptores automáticos para .NET.
- Opossum proporciona un interruptor automático para Node.js.
- Las service meshes como Istio y Envoy implementan una «detección de valores atípicos» (outlier detection) parecida a un interruptor que expulsa a los hosts no sanos de los pools de balanceo de carga.

## Patrones relacionados

- [Tiempo de espera](../tiempo-de-espera/): convierte los cuelgues en fallos que el interruptor puede contar; úsalo dentro de cada interruptor.
- [Reintento](../reintento/): gestiona los fallos breves y transitorios; el interruptor detiene los reintentos cuando un fallo es sostenido.
- [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): espacia los reintentos para que no se sincronicen en una estampida.
- [Mamparo](../mamparo/): limita cuántos recursos puede consumir una sola dependencia, complementando la protección basada en tiempo del interruptor.
- [Alternativa de respaldo](../alternativa-de-respaldo/): lo que hace el cliente cuando el interruptor dice que no.
- [Descarte de carga](../descarte-de-carga/): la contraparte del lado del servidor, donde el propio servicio sobrecargado rechaza trabajo.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): informa de la salud a los balanceadores de carga y a la supervisión, a menudo junto con el estado del interruptor.
- [Tormenta de reintentos](../tormenta-de-reintentos/): el antipatrón que un interruptor ayuda a evitar.

## Referencias y lecturas adicionales

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. El libro que nombró el patrón para el software. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Martin Fowler, «CircuitBreaker», martinfowler.com, 2014. <https://martinfowler.com/bliki/CircuitBreaker.html>
- Microsoft, «Circuit Breaker pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker>
- Chris Richardson, «Pattern: Circuit Breaker», microservices.io. <https://microservices.io/patterns/reliability/circuit-breaker.html>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 22, «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- Marc Brooker, «Timeouts, retries, and backoff with jitter», Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Documentación de Resilience4j, «CircuitBreaker». <https://resilience4j.readme.io/docs/circuitbreaker>
- Netflix, wiki de Hystrix, «How it Works». <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Wikipedia, «Circuit breaker design pattern». <https://en.wikipedia.org/wiki/Circuit_breaker_design_pattern>
