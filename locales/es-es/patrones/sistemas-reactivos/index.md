---
title: Sistemas reactivos
slug: sistemas-reactivos
category: architecture
kind: pattern
summary: Construye sistemas a partir de componentes que se comunican con mensajes asíncronos, para que el conjunto siga respondiendo ante la carga y las fallas al ser resiliente, elástico y dirigido por mensajes.
aliases:
  - Arquitectura reactiva
  - Manifiesto reactivo
  - Reactive Systems
  - Reactive architecture
  - Reactive Manifesto
tags:
  - distributed-systems
  - resilience
  - scalability
  - messaging
related:
  - modelo-de-actores
  - contrapresión
  - árbol-de-supervisores
  - déjalo-fallar
  - mamparo
  - interruptor-automático
  - arquitectura-dirigida-por-eventos
  - nivelación-de-carga-basada-en-colas
---
# Sistemas reactivos

## Resumen

Un sistema reactivo es una arquitectura cuyos componentes se comunican solo mediante mensajes asíncronos, contienen sus propias fallas y agregan o quitan capacidad a medida que cambia la carga, de modo que el sistema en su conjunto sigue respondiendo a las personas usuarias con prontitud. El Manifiesto reactivo nombra cuatro propiedades: responsivo, resiliente, elástico y dirigido por mensajes. El paso de mensajes es el medio, la elasticidad y la resiliencia son las formas, y la capacidad de respuesta es el valor que ve la persona usuaria.

## También conocido como

Arquitectura reactiva. Al estilo a menudo se le menciona por su documento fundacional, el Manifiesto reactivo (Reactive Manifesto).

## Intención

Mantener un sistema responsivo, es decir, que responda dentro de un tiempo acotado, incluso cuando partes de él fallan y cuando la carga sube o baja bruscamente, diseñando cada componente para que esté aislado, sea asíncrono, esté supervisado y pueda frenar a quienes lo llaman.

## Problema

Una plataforma de pagos autoriza transacciones con tarjeta para tiendas en línea. Se construyó con el estilo síncrono habitual: cada solicitud HTTP entrante toma un hilo, llama al servicio de detección de fraude, llama al gateway de la red de tarjetas, escribe en la base de datos y responde. Con carga normal, responde en 150 milisegundos.

En la primera noche de una gran venta, el tráfico se triplica. El gateway de la red de tarjetas, compartido por todos los comercios, pasa de 80 milisegundos a dos segundos por llamada. Cada hilo de solicitud ahora espera dos segundos, el pool de hilos se llena, las solicitudes se encolan frente a él y la cola crece sin límite. La latencia sube más allá de los tiempos de espera de 10 segundos de las tiendas, así que las tiendas reintentan, lo que agrega más carga. El servicio de fraude, que estaba bien, también empieza a agotar su tiempo de espera, porque quienes lo llaman están todos atorados. El autoescalado agrega instancias, pero cada instancia nueva también se bloquea en el mismo gateway lento y se suma al montón. Un proceso trabajador sufre un error de memoria insuficiente por la cola sin límite y se lleva consigo 4,000 solicitudes en curso.

Nada de esto es un bug exótico. El sistema se diseñó para funcionar cuando todo es rápido y sano, y su estructura síncrona, fuertemente acoplada y sin límites convirtió una sola dependencia lenta en una caída de toda la plataforma.

## Contexto y fuerzas

- **Las personas usuarias juzgan por la capacidad de respuesta.** Una respuesta lenta suele ser peor que un «intenta de nuevo en un momento» rápido y honesto.
- **Las fallas son normales.** Las redes se particionan, las dependencias se vuelven lentas, los procesos se caen. Un diseño que supone lo contrario falla gravemente.
- **La carga es desigual.** Las ventas, los trabajos por lotes y los momentos virales producen picos muchas veces mayores que el promedio.
- **Bloquear acapara recursos.** Los hilos, las conexiones y la memoria retenidos mientras se espera no pueden atender a nadie más.
- **Las colas sin límite ocultan la sobrecarga** hasta que se acaba la memoria, y entonces todo falla de golpe.
- **La asincronía es más difícil de programar y depurar** que las llamadas en línea recta, y el orden de los mensajes, la entrega y el rastreo necesitan un diseño deliberado.

## Solución

El Manifiesto reactivo, publicado en 2014 por Jonas Bonér, Dave Farley, Roland Kuhn y Martin Thompson, describe cuatro propiedades que se refuerzan entre sí:

- **Responsivo.** El sistema responde de manera oportuna siempre que es posible, con límites de latencia consistentes. Esta es la meta.
- **Resiliente.** El sistema sigue respondiendo ante las fallas. Las fallas se contienen dentro de los componentes, aisladas unas de otras, y las recuperan supervisores, no quien hace la llamada.
- **Elástico.** El sistema sigue respondiendo ante cargas variables agregando y quitando recursos, lo que requiere que los componentes no tengan cuellos de botella centrales y puedan replicarse.
- **Dirigido por mensajes.** Los componentes interactúan mediante [paso de mensajes](https://en.wikipedia.org/wiki/Message_passing) asíncrono. Esto da bajo acoplamiento, transparencia de ubicación, aislamiento y la capacidad de aplicar [Contrapresión](../contrapresión/) al observar y limitar las colas de mensajes.

En la práctica, los participantes son:

- **Componentes** (a menudo actores o servicios) que son dueños de su estado y procesan un mensaje a la vez desde un buzón acotado, como en el [Modelo de actores](../modelo-de-actores/).
- **Buzones o colas acotados** que hacen visible la sobrecarga y permiten que un componente rechace o frene el trabajo entrante.
- **Supervisores** que vigilan a los componentes y los reinician a un estado bueno conocido cuando fallan, siguiendo [Déjalo fallar](../déjalo-fallar/) y organizados en un [Árbol de supervisores](../árbol-de-supervisores/).
- **Tiempos de espera y respuestas de falla rápida**, para que cada solicitud se complete a tiempo o reciba una respuesta explícita.
- **Pools elásticos** de trabajadores replicados que crecen y se reducen según la profundidad de la cola.

No confundas los sistemas reactivos con la [programación reactiva](https://en.wikipedia.org/wiki/Reactive_programming). La programación reactiva es un estilo de escribir código con flujos de datos asíncronos, como en RxJS o Project Reactor. Es una herramienta útil *dentro* de un componente, pero un solo servicio escrito con observables no es un sistema reactivo si tiene buffers sin límite, no tiene supervisión y comparte una base de datos en la que todo se bloquea. Un sistema reactivo también es más específico que la [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): los eventos son un tipo de mensaje, pero el diseño reactivo agrega exigencias explícitas sobre recursos acotados, contención de fallas y elasticidad.

## Estructura

```mermaid
flowchart LR
    Client -->|request| Edge[Edge: timeout, admission]
    Edge -->|message| MB[[Bounded mailbox]]
    MB --> W1[Worker 1]
    MB --> W2[Worker 2]
    MB -.->|scale out on depth| W3[Worker n]
    SUP[Supervisor] -. restarts .-> W1
    SUP -. restarts .-> W2
    W1 --> GW[Card gateway, behind circuit breaker]
    W2 --> GW
    Edge -->|full: reject fast| Client
```

El borde convierte cada solicitud en un mensaje con una fecha límite y lo ofrece a un buzón acotado. Si el buzón está lleno, el borde rechaza de inmediato con una respuesta clara de «ocupado», que es la contrapresión llegando al cliente. Los trabajadores toman mensajes, los procesan y responden de forma asíncrona. Cuando el buzón se llena demasiado, el pool agrega trabajadores hasta un límite; cuando se vacía, los trabajadores extra se retiran. Un supervisor reemplaza a cualquier trabajador que se caiga, de modo que un mensaje malo o una conexión corrupta no envenena al resto. Las llamadas a la dependencia lenta están detrás de un [Interruptor automático](../interruptor-automático/), así que un gateway que falla produce fallas rápidas y explícitas en lugar de esperas acumuladas.

## Ejemplo

Este componente reúne las cuatro propiedades en un solo proceso: un buzón acotado para la contrapresión, fechas límite por mensaje para la capacidad de respuesta, un pool elástico de trabajadores y trabajadores supervisados que se reemplazan tras una caída. En un sistema de producción, cada pieza normalmente vendría de un runtime como Akka o Erlang/OTP, o de infraestructura como un intermediario de mensajes y un autoescalador; la forma del código sigue siendo la misma.

```typescript
export class OverloadedError extends Error {}
export class DeadlineExceededError extends Error {}
export class EscalatedError extends Error {}

interface Envelope<T, R> {
  message: T;
  deadline: number;
  resolve: (result: R) => void;
  reject: (error: Error) => void;
}

interface Worker<T, R> {
  handle(message: T): Promise<R>;
}

interface ComponentOptions<T, R> {
  name: string;
  mailboxCapacity: number;
  minWorkers: number;
  maxWorkers: number;
  maxRestartsPerMinute: number;
  createWorker: () => Worker<T, R>; // a fresh worker has clean state
  onEscalate: (name: string, error: Error) => void;
}

export class ReactiveComponent<T, R> {
  private readonly mailbox: Envelope<T, R>[] = [];
  private readonly idle: Array<() => void> = [];
  private liveWorkers = 0;
  private restarts: number[] = [];
  private escalated = false;

  constructor(private readonly options: ComponentOptions<T, R>) {
    for (let i = 0; i < options.minWorkers; i++) this.spawn();
  }

  ask(message: T, timeoutMs: number): Promise<R> {
    if (this.escalated) return Promise.reject(new EscalatedError(`${this.options.name} is down`));
    if (this.mailbox.length >= this.options.mailboxCapacity) {
      return Promise.reject(new OverloadedError(`${this.options.name} is busy`)); // backpressure
    }
    return new Promise<R>((resolve, reject) => {
      const timer = setTimeout(() => reject(new DeadlineExceededError(`${this.options.name} timed out`)), timeoutMs);
      this.mailbox.push({
        message,
        deadline: Date.now() + timeoutMs,
        resolve: (r) => { clearTimeout(timer); resolve(r); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      if (this.mailbox.length > this.liveWorkers && this.liveWorkers < this.options.maxWorkers) this.spawn();
      this.idle.shift()?.();
    });
  }

  private spawn(): void {
    this.liveWorkers++;
    void this.run(this.options.createWorker());
  }

  private async run(initialWorker: Worker<T, R>): Promise<void> {
    let worker = initialWorker;
    for (;;) {
      const envelope = this.mailbox.shift();
      if (!envelope) {
        if (this.liveWorkers > this.options.minWorkers) { this.liveWorkers--; return; } // scale in
        await new Promise<void>((wake) => this.idle.push(wake));
        continue;
      }
      if (Date.now() > envelope.deadline) continue; // the caller has given up; skip the work
      try {
        envelope.resolve(await worker.handle(envelope.message));
      } catch (error) {
        const failure = error instanceof Error ? error : new Error(String(error));
        envelope.reject(failure);
        if (!this.recordRestart()) { this.escalate(failure); return; }
        worker = this.options.createWorker(); // let it crash: replace, do not repair
      }
    }
  }

  private recordRestart(): boolean {
    const now = Date.now();
    this.restarts = this.restarts.filter((t) => now - t < 60_000);
    this.restarts.push(now);
    return this.restarts.length <= this.options.maxRestartsPerMinute;
  }

  private escalate(error: Error): void {
    this.escalated = true;
    for (const envelope of this.mailbox.splice(0)) envelope.reject(new EscalatedError(error.message));
    this.options.onEscalate(this.options.name, error);
  }
}
```

Aquí está protegiendo la autorización de tarjetas. La capa HTTP traduce las fallas explícitas del componente en respuestas rápidas y honestas, así que las tiendas reciben un `503` con `Retry-After` en milisegundos en lugar de quedarse colgadas.

```typescript
interface AuthorizationRequest { merchantId: string; paymentId: string; amountCents: number; cardToken: string }
interface AuthorizationResult { paymentId: string; approved: boolean; authCode?: string }

declare function connectToCardGateway(): {
  authorize(req: AuthorizationRequest): Promise<AuthorizationResult>;
};
declare function alertOnCall(message: string): void;

const authorizer = new ReactiveComponent<AuthorizationRequest, AuthorizationResult>({
  name: "card-authorizer",
  mailboxCapacity: 500,
  minWorkers: 4,
  maxWorkers: 32,
  maxRestartsPerMinute: 20,
  createWorker: () => {
    const gateway = connectToCardGateway(); // each worker owns its connection
    return { handle: (req) => gateway.authorize(req) };
  },
  onEscalate: (name, error) => alertOnCall(`${name} escalated: ${error.message}`),
});

async function handleAuthorize(req: AuthorizationRequest): Promise<{ status: number; body: unknown; headers?: Record<string, string> }> {
  try {
    return { status: 200, body: await authorizer.ask(req, 3_000) };
  } catch (error) {
    if (error instanceof OverloadedError) return { status: 503, body: { error: "busy" }, headers: { "retry-after": "1" } };
    if (error instanceof DeadlineExceededError) return { status: 504, body: { error: "timeout", paymentId: req.paymentId } };
    if (error instanceof EscalatedError) return { status: 503, body: { error: "unavailable" }, headers: { "retry-after": "30" } };
    return { status: 502, body: { error: "gateway error" } };
  }
}
```

Compara esto con el escenario del problema. El buzón está acotado, así que la sobrecarga produce rechazos rápidos en lugar de agotar la memoria. Cada solicitud tiene una fecha límite, y se omite el trabajo para quienes llamaron y ya se rindieron. El pool crece hacia 32 trabajadores bajo carga y vuelve a bajar a 4. Un trabajador cuya conexión se rompe se reemplaza en lugar de repararse, y si los reemplazos siguen fallando, el componente deja de aceptar trabajo y escala el problema a una persona en lugar de dar tumbos. En toda una flota, las mismas ideas aparecen como colas respaldadas por un intermediario, autoescalado de consumidores y orquestadores que reinician contenedores fallidos.

## Cuándo usarlo

- Servicios que deben seguir respondiendo ante picos impredecibles, como pagos, venta de entradas, mensajería, videojuegos e ingesta de IoT.
- Sistemas con muchas dependencias lentas o poco confiables, donde bloquearse en ellas agotaría hilos y conexiones.
- Cargas de trabajo de alta concurrencia donde un hilo por solicitud es demasiado caro.
- Plataformas que necesitan escalar horizontalmente en muchas máquinas sin un coordinador central en la ruta de la solicitud.
- Sistemas de larga vida donde la autorreparación (reinicios supervisados, conmutación por error automática) es más barata que la intervención humana.

## Cuándo no usarlo

- Herramientas internas pequeñas y de poco tráfico, donde un diseño síncrono simple es más fácil de construir, leer y depurar.
- Flujos de trabajo que de verdad necesitan consistencia fuerte e inmediata entre muchos componentes en una sola transacción.
- Equipos sin las herramientas para sistemas asíncronos: rastreo distribuido, ids de correlación y monitoreo de colas. Sin ellas, las fallas se vuelven misterios.
- Como etiqueta para adoptar una biblioteca de programación reactiva en un servicio. La biblioteca no te da recursos acotados, supervisión ni elasticidad.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Latencia predecible bajo carga y ante fallas parciales | El código asíncrono y los flujos de mensajes son más difíciles de seguir y depurar |
| Las fallas se contienen y los supervisores las reparan | Más piezas móviles: buzones, supervisores, intermediarios, autoescaladores |
| La contrapresión hace la sobrecarga explícita y sobrevivible | Quienes llaman deben manejar el rechazo y los tiempos de espera como resultados normales |
| Escala horizontalmente agregando réplicas, sin cuellos de botella compartidos | La consistencia eventual entre componentes es la norma |
| El bajo acoplamiento permite despliegues independientes y transparencia de ubicación | El orden, la entrega duplicada y la idempotencia necesitan un diseño deliberado |

La tensión central está entre un comportamiento predecible bajo estrés y la simplicidad en condiciones normales. Un diseño síncrono es más fácil en un día tranquilo y falla gravemente en uno ajetreado; un diseño reactivo te pide tratar la sobrecarga, las fallas y los retrasos como entradas ordinarias en todas partes, lo que cuesta esfuerzo en cada funcionalidad. La inversión vale la pena donde los picos de carga y las fallas de dependencias son reales y frecuentes, y el esfuerzo debe ir primero a lo básico: colas acotadas, tiempos de espera y rechazo explícito.

## Notas de implementación

- **Acota todo.** Los buzones, las colas, los pools de conexiones y los presupuestos de reintentos necesitan límites. Un buffer sin límite solo pospone la falla y la empeora.
- **Dale a cada mensaje una fecha límite** y propágala hacia abajo, para que los componentes dejen de trabajar en solicitudes que nadie está esperando.
- **Prefiere el rechazo explícito a la lentitud silenciosa.** Un `503` rápido con `Retry-After` permite que los clientes se retiren; consulta [Descarte de carga](../descarte-de-carga/).
- **Supervisa, no atrapes todo.** Deja que un componente falle, y que su supervisor lo reinicie en un estado limpio con un presupuesto de reinicios. Escala el problema cuando el presupuesto se acabe.
- **Aísla los recursos** con [Mamparo](../mamparo/) para que una dependencia lenta no consuma a todos los trabajadores.
- **Suaviza los picos con colas** donde el trabajo pueda ser asíncrono, como en [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/).
- **Rastrea a través de los mensajes.** Lleva ids de correlación en cada mensaje y usa rastreo distribuido, o depurar será adivinar.
- **Prueba ante fallas.** Inyecta latencia y caídas en las pruebas y en staging, y vigila que se mantengan los límites de latencia.

## Usos conocidos

- Erlang/OTP, usado en conmutadores de telecomunicaciones y sistemas de mensajería, encarna la supervisión, los procesos aislados y el paso de mensajes.
- Akka (Scala y Java) ofrece actores, supervisión, clustering y Akka Streams, que implementa la especificación Reactive Streams para la contrapresión.
- La especificación Reactive Streams estandarizó el procesamiento asíncrono de flujos con contrapresión no bloqueante para la JVM, y se adoptó en Java 9 como `java.util.concurrent.Flow`.
- Project Reactor y Spring WebFlux, y Vert.x, ofrecen runtimes no bloqueantes para construir servicios reactivos en la JVM.

## Patrones relacionados

- [Modelo de actores](../modelo-de-actores/): el modelo computacional detrás de muchos runtimes reactivos, con estado aislado y buzones.
- [Contrapresión](../contrapresión/): cómo los consumidores le indican a los productores que bajen el ritmo; esencial para los sistemas dirigidos por mensajes.
- [Árbol de supervisores](../árbol-de-supervisores/): supervisión jerárquica que estructura la resiliencia.
- [Déjalo fallar](../déjalo-fallar/): la filosofía de reiniciar a un estado limpio en lugar de reparar a la defensiva.
- [Mamparo](../mamparo/): aísla los recursos para que las fallas queden contenidas.
- [Interruptor automático](../interruptor-automático/): convierte una dependencia que falla en fallas rápidas y explícitas.
- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): un estilo más amplio construido sobre eventos; los sistemas reactivos agregan recursos acotados, supervisión y elasticidad.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): absorbe los picos con una cola entre productores y consumidores.

## Referencias y lecturas adicionales

- Jonas Bonér, Dave Farley, Roland Kuhn y Martin Thompson, «The Reactive Manifesto», versión 2.0, 2014. <https://www.reactivemanifesto.org/>
- Roland Kuhn con Brian Hanafee y Jamie Allen, *Reactive Design Patterns*, Manning, 2017. <https://www.manning.com/books/reactive-design-patterns>
- Especificación Reactive Streams. <https://www.reactive-streams.org/>
- Joe Armstrong, «Making reliable distributed systems in the presence of software errors», tesis doctoral, Royal Institute of Technology (KTH), Estocolmo, 2003. El origen del enfoque «déjalo fallar» en Erlang.
- Documentación de Akka. <https://akka.io/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Patrones de estabilidad en los que se apoyan los sistemas reactivos.
- Wikipedia, «Reactive programming», para el significado distinto como estilo de programación. <https://en.wikipedia.org/wiki/Reactive_programming>
