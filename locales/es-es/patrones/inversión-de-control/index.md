---
title: Inversión de control
slug: inversión-de-control
category: object-oriented-design
kind: pattern
summary: Deja que un framework o un contenedor sea dueño del flujo de control y llame a tu código en los momentos correctos, en lugar de que tu código llame a una biblioteca paso a paso.
aliases:
  - IoC
  - Principio de Hollywood
  - Inversion of Control
  - Hollywood Principle
tags:
  - frameworks
  - callbacks
  - extensibility
  - decoupling
related:
  - inyección-de-dependencias
  - principio-de-hollywood
  - método-plantilla
  - localizador-de-servicios
  - observador
  - plugin
  - bucle-de-eventos
  - principio-de-inversión-de-dependencias
---
# Inversión de control

## Resumen

La Inversión de control (IoC) cambia quién está al mando. En el código ordinario, tu programa llama a funciones de biblioteca en el orden que elige. Con IoC, un framework ejecuta el bucle principal y llama a tu código mediante callbacks, métodos sobrescribibles o manejadores registrados cuando algo ocurre. Tu código aporta las partes que varían; el framework aporta el flujo que no varía.

## También conocido como

IoC, y el [Principio de Hollywood](../principio-de-hollywood/) («No nos llames, nosotros te llamamos»). Martin Fowler rastrea el término hasta el artículo de 1988 de Ralph Johnson y Brian Foote «Designing Reusable Classes», y la formulación de Hollywood hasta un artículo de Richard Sweet sobre el entorno de programación Mesa.

## Intención

Mover el flujo genérico de una aplicación (cuándo empezar, qué hacer después, cómo gestionar los fallos, cuándo detenerse) a código reutilizable, y dejar que el código específico de la aplicación se conecte a ese flujo en puntos de extensión definidos.

## Problema

Tu equipo ejecuta una docena de workers en segundo plano. Cada uno envía facturas, sincroniza inventario o hace caducar carritos. Cada uno se escribió como un script con su propio bucle:

```typescript
while (true) {
  const msg = await queue.receive("invoices");
  if (!msg) { await sleep(1_000); continue; }
  try {
    await sendInvoice(JSON.parse(msg.body));
    await queue.ack(msg);
  } catch (err) {
    console.error(err);
    // retry? dead-letter? nobody remembers what this worker does
  }
}
```

Cada copia es ligeramente distinta. Uno reintenta para siempre, otro nunca reintenta, otro olvida confirmar después del éxito y vuelve a procesar cada mensaje. Ninguno se apaga limpiamente con `SIGTERM`, así que los despliegues pierden el trabajo en curso. Añadir métricas significa editar doce bucles. La parte interesante de cada worker (qué hacer con un mensaje de factura) son cinco líneas, enterradas en cincuenta líneas de fontanería que todos reescriben y nadie hace del todo bien.

La fontanería debería escribirse una vez. La pregunta es cómo llegan a ejecutarse dentro de ella esas cinco líneas interesantes.

## Contexto y fuerzas

- **El flujo es el mismo, los pasos difieren.** Recibir, decodificar, gestionar, confirmar, reintentar y apagar son idénticos entre workers; solo cambia «gestionar».
- **El flujo de control es donde se esconden los errores.** Los reintentos, los tiempos límite, el orden y el apagado son sutiles. Centralizarlos los corrige en todas partes.
- **Quienes desarrollan la aplicación deberían enfocarse en la lógica de dominio.** No deberían necesitar entender el protocolo de la cola para enviar una factura.
- **Los puntos de extensión deben ser estables.** Una vez que muchos equipos se conectan a un framework, cambiar el contrato de los callbacks es costoso.
- **El flujo invertido es más difícil de seguir.** Cuando el framework te llama, no puedes leer el programa de arriba abajo; necesitas conocer el ciclo de vida del framework.
- **La depuración cruza una frontera.** Las trazas de pila empiezan dentro del framework, y el orden de las llamadas está documentado en lugar de ser visible.

## Solución

Escribe el flujo una vez, como un framework, y define puntos de extensión donde se llama al código de la aplicación. La aplicación registra o aporta su código; el framework decide cuándo invocarlo. Esta es la diferencia clave entre una biblioteca y un [framework de software](https://en.wikipedia.org/wiki/Software_framework): tú llamas a una biblioteca, un framework te llama a ti.

Hay varios mecanismos para la inversión, e IoC es el nombre de lo que comparten:

- **Callbacks y manejadores**: pasas una función o un objeto que implementa una interfaz, y el framework lo llama ante los eventos. Es la forma más común en TypeScript, desde `addEventListener` hasta los manejadores de rutas HTTP. Ver [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)).
- **Ganchos por subclases**: el framework define un algoritmo en una clase base y tú sobrescribes los pasos, que es el [Método plantilla](../método-plantilla/).
- **Bucles de eventos y observadores**: el framework es dueño de un [Bucle de eventos](../bucle-de-eventos/) y despacha eventos a [Observadores](../observador/) registrados.
- **Inyección de dependencias**: un contenedor controla la creación y el cableado de tus objetos en lugar de que tus objetos creen a sus colaboradores. Esto es la [Inyección de dependencias](../inyección-de-dependencias/), una forma más estrecha de IoC aplicada a la obtención de dependencias.
- **Plugins**: el anfitrión descubre y carga tu módulo y llama a sus puntos de entrada, como en el patrón [Plugin](../plugin/).

Los participantes son:

- **Framework (anfitrión)**: es dueño del bucle principal o del ciclo de vida y de las políticas que lo rodean.
- **Punto de extensión**: el contrato que llama el framework, como una interfaz, un tipo de callback o un método abstracto.
- **Componente de la aplicación**: tu código, que implementa el punto de extensión.
- **Registro**: cómo llega el componente al framework (argumento del constructor, llamada a `register()`, decorador, configuración o descubrimiento).

## Estructura

```mermaid
sequenceDiagram
    participant Main as Application main
    participant Runner as JobRunner (framework)
    participant Queue
    participant Handler as InvoiceHandler (your code)
    Main->>Runner: register("invoices", handler)
    Main->>Runner: start()
    loop until stopped
        Runner->>Queue: receive()
        Queue-->>Runner: message
        Runner->>Handler: handle(payload, context)
        Handler-->>Runner: resolved or thrown
        Runner->>Queue: ack() or retry / dead-letter
    end
    Main->>Runner: stop() on SIGTERM
    Runner->>Runner: drain in-flight jobs
```

La aplicación hace dos llamadas al framework: registrar e iniciar. Después de eso, las flechas van en la otra dirección. El ejecutor es dueño del bucle, decide cuándo llamar al manejador, interpreta el resultado y aplica la política de reintentos y confirmación. El manejador nunca ve la cola y nunca decide qué pasa después de que devuelve.

## Ejemplo

El lado del framework define el punto de extensión y el ciclo de vida. Los manejadores reciben una carga útil decodificada y un pequeño contexto; todo lo demás es trabajo del ejecutor.

```typescript
interface QueueMessage { id: string; body: string; attempt: number }

interface Queue {
  receive(topic: string, waitMs: number): Promise<QueueMessage | undefined>;
  ack(topic: string, id: string): Promise<void>;
  retryLater(topic: string, id: string, delayMs: number): Promise<void>;
  deadLetter(topic: string, id: string, reason: string): Promise<void>;
}

export interface JobContext {
  attempt: number;
  signal: AbortSignal;
  log(message: string): void;
}

export interface JobHandler<T> {
  decode(body: string): T;
  handle(payload: T, ctx: JobContext): Promise<void>;
  maxAttempts?: number;
}

export class JobRunner {
  readonly #handlers = new Map<string, JobHandler<unknown>>();
  readonly #stop = new AbortController();
  readonly #loops: Promise<void>[] = [];

  constructor(private readonly queue: Queue) {}

  register<T>(topic: string, handler: JobHandler<T>): this {
    this.#handlers.set(topic, handler as JobHandler<unknown>);
    return this;
  }

  start(): void {
    for (const [topic, handler] of this.#handlers) {
      this.#loops.push(this.#run(topic, handler));
    }
  }

  async stop(): Promise<void> {
    this.#stop.abort();
    await Promise.all(this.#loops); // let in-flight jobs finish
  }

  async #run(topic: string, handler: JobHandler<unknown>): Promise<void> {
    const signal = this.#stop.signal;
    while (!signal.aborted) {
      const msg = await this.queue.receive(topic, 5_000);
      if (!msg) continue;

      const ctx: JobContext = {
        attempt: msg.attempt,
        signal,
        log: (m) => console.log(`[${topic}:${msg.id}] ${m}`),
      };
      try {
        await handler.handle(handler.decode(msg.body), ctx);
        await this.queue.ack(topic, msg.id);
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        if (msg.attempt >= (handler.maxAttempts ?? 5)) {
          await this.queue.deadLetter(topic, msg.id, reason);
        } else {
          await this.queue.retryLater(topic, msg.id, 2 ** msg.attempt * 1_000);
        }
      }
    }
  }
}
```

El lado de la aplicación ahora es solo lógica de dominio. Implementa el punto de extensión y se lo entrega al framework:

```typescript
interface InvoiceRequested { orderId: string; customerEmail: string; totalCents: number }

interface InvoiceService {
  render(orderId: string, totalCents: number): Promise<Uint8Array>;
  email(to: string, pdf: Uint8Array, signal: AbortSignal): Promise<void>;
}

class SendInvoiceHandler implements JobHandler<InvoiceRequested> {
  readonly maxAttempts = 3;
  constructor(private readonly invoices: InvoiceService) {}

  decode(body: string): InvoiceRequested {
    const data = JSON.parse(body) as Partial<InvoiceRequested>;
    if (!data.orderId || !data.customerEmail || typeof data.totalCents !== "number") {
      throw new Error("malformed InvoiceRequested message");
    }
    return data as InvoiceRequested;
  }

  async handle(msg: InvoiceRequested, ctx: JobContext): Promise<void> {
    const pdf = await this.invoices.render(msg.orderId, msg.totalCents);
    await this.invoices.email(msg.customerEmail, pdf, ctx.signal);
    ctx.log(`invoice sent for ${msg.orderId} (attempt ${ctx.attempt})`);
  }
}

// main.ts
declare const queue: Queue;
declare const invoiceService: InvoiceService;

const runner = new JobRunner(queue)
  .register("invoices", new SendInvoiceHandler(invoiceService));

runner.start();
process.once("SIGTERM", () => void runner.stop().then(() => process.exit(0)));
```

Fíjate en lo que se movió. El reintento con backoff, la cola de mensajes muertos, la confirmación y el apagado ordenado ahora existen en un solo lugar y son correctos para cada worker. Un manejador se puede probar de forma unitaria llamando directamente a `handle` con un contexto falso. Y como `SendInvoiceHandler` recibe `InvoiceService` por su constructor, el ejemplo también muestra la forma más estrecha de IoC, la inyección de dependencias, viviendo cómodamente dentro de la más amplia.

## Cuándo usarlo

- Muchos componentes comparten el mismo ciclo de vida o flujo de control (gestión de solicitudes, procesamiento de trabajos, eventos de interfaz, ejecución de pruebas) y difieren solo en unos cuantos pasos.
- El flujo implica políticas sutiles como reintentos, orden, límites de concurrencia, transacciones o apagado que deberían implementarse una vez y correctamente.
- Estás construyendo un framework, un SDK o una plataforma que otros equipos extienden sin modificarla.
- El programa es reactivo por naturaleza: espera eventos (solicitudes HTTP, mensajes, clics, temporizadores) y responde a ellos.
- Quieres que el código de la aplicación se pueda probar aislado de la infraestructura que lo impulsa.

## Cuándo no usarlo

- El flujo es único de un programa y es poco probable que se reutilice. Un script simple, de arriba abajo, es más fácil de leer y depurar que un framework casero.
- El flujo de control mismo es la lógica de negocio (una conciliación específica de varios pasos con reglas que se ramifican). Ocultarlo dentro de un framework oscurece justo lo que quienes leen más necesitan ver; escríbelo como un [Guion de transacción](../guion-de-transacción/) directo o un flujo de trabajo explícito.
- Solo necesitas obtener las dependencias de otra forma. Eso es la [Inyección de dependencias](../inyección-de-dependencias/) o el [Localizador de servicios](../localizador-de-servicios/); no necesitas invertir todo el flujo.
- Tu equipo no controla o no entiende el ciclo de vida del framework. Un framework desconocido que llama a tu código en órdenes no documentados produce errores «mágicos».
- El rendimiento requiere un control estrecho sobre la planificación y la asignación que un framework general te quitaría.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El flujo genérico y sus políticas difíciles se escriben y corrigen una vez | El flujo del programa es implícito; debes aprender el ciclo de vida del framework para seguirlo |
| El código de la aplicación es pequeño, enfocado en el dominio y fácil de probar | Las trazas de pila y la depuración empiezan dentro de código que no escribiste |
| Consistencia entre componentes (cada worker reintenta de la misma forma) | Los puntos de extensión te restringen; todo lo que el framework no anticipó es incómodo |
| Los componentes nuevos se conectan sin cambiar el framework | Cambiar el contrato de un punto de extensión afecta a cada plugin y a cada equipo |
| Permite la reutilización al nivel de la arquitectura, no solo de funciones | Fácil de sobrediseñar: un «framework» construido para un solo caso de uso |

La tensión central está entre reutilizar el control y ver el control. Un framework hace automático lo correcto quitándote el flujo, y eso es exactamente lo que hace más difícil rastrear el programa cuando algo sale mal. Invierte el control donde el flujo sea genuinamente genérico y bien entendido, mantén los puntos de extensión pocos y documentados, y conserva las decisiones de dominio en tu código en lugar de en la configuración del framework.

## Notas de implementación

- **Mantén estrechos los puntos de extensión.** Un solo método `handle(payload, ctx)` es más fácil de mantener estable que una clase base con diez ganchos sobrescribibles.
- **Prefiere la composición sobre la herencia para los ganchos.** Las interfaces de callback y los manejadores inyectados son más fáciles de probar y combinar que una jerarquía profunda de [Método plantilla](../método-plantilla/). Usa ganchos por subclases cuando el framework realmente necesite un esqueleto de algoritmo fijo.
- **Pasa un objeto de contexto.** Da a los manejadores lo que necesitan del framework (número de intento, señal de cancelación, logger) mediante un parámetro explícito en lugar de globales. Añade campos al contexto sin romper las firmas de los manejadores.
- **Define el contrato para los errores y la cancelación.** Di qué pasa cuando un manejador lanza un error, se cuelga o ignora un `AbortSignal`. La mayoría de los errores de los frameworks son errores del ciclo de vida.
- **Documenta el ciclo de vida como una secuencia.** Un diagrama de qué se llama, en qué orden y en qué ruta de fallo hace más por quienes lo usan que las páginas de referencia de la API.
- **No equipares IoC con los contenedores de DI.** Fowler escribió el artículo de 2004 que nombró la Inyección de dependencias precisamente porque «contenedor IoC» era demasiado vago: todo framework invierte el control de alguna forma. Usa IoC para la idea general y DI para el caso del cableado de dependencias.
- **Prueba ambos lados.** Prueba los manejadores directamente como objetos simples. Prueba el framework con manejadores falsos que lanzan errores, se cuelgan y tienen éxito, para demostrar sus políticas.

## Usos conocidos

- Los frameworks web como Express, ASP.NET Core y Spring MVC son dueños del bucle del servidor HTTP y llaman a tus manejadores de rutas y middleware.
- Los toolkits de interfaz y el DOM del navegador ejecutan un bucle de eventos e invocan los listeners registrados; React llama a tus componentes cuando decide renderizar.
- Los ejecutores de pruebas (JUnit, xUnit, Jest, `node:test`) descubren tus funciones de prueba y las llaman, con ganchos de preparación y limpieza alrededor de cada una.
- Los contenedores de servlets gestionan el ciclo de vida de los servlets mediante los callbacks `init`, `service` y `destroy`.
- Spring, Angular, NestJS y el host genérico de .NET combinan ciclos de vida impulsados por el framework con contenedores de inyección de dependencias.
- Los sistemas operativos invierten el control para los manejadores de señales y las rutinas de servicio de interrupciones.

## Patrones relacionados

- [Inyección de dependencias](../inyección-de-dependencias/): IoC aplicada a la creación y el cableado de las dependencias.
- [Principio de Hollywood](../principio-de-hollywood/): el principio de diseño «no nos llames, nosotros te llamamos», la forma de eslogan de IoC.
- [Método plantilla](../método-plantilla/): IoC mediante herencia; la clase base llama a tus pasos sobrescritos.
- [Localizador de servicios](../localizador-de-servicios/): una alternativa a la DI para obtener dependencias; invierte menos, porque tu código todavía pide.
- [Observador](../observador/): un mecanismo común de IoC; el sujeto llama a los observadores registrados cuando ocurren eventos.
- [Plugin](../plugin/): el anfitrión carga y llama a tu código mediante un punto de extensión definido.
- [Bucle de eventos](../bucle-de-eventos/): la estructura de tiempo de ejecución detrás de la mayor parte de la IoC en JavaScript y en los frameworks de interfaz.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): una idea distinta con un nombre parecido; trata de la dirección de las dependencias del código fuente, no de la dirección del flujo de control.

## Referencias y lecturas adicionales

- Ralph E. Johnson y Brian Foote, «Designing Reusable Classes», *Journal of Object-Oriented Programming*, 1(2), 1988. La discusión temprana de los frameworks que llaman al código de la aplicación.
- Martin Fowler, «InversionOfControl», bliki de martinfowler.com, 2005. Una breve historia del término y del Principio de Hollywood. <https://martinfowler.com/bliki/InversionOfControl.html>
- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», martinfowler.com, 2004. <https://martinfowler.com/articles/injection.html>
- Richard E. Sweet, «The Mesa Programming Environment», *ACM SIGPLAN Notices*, 1985. Fowler lo cita como la fuente de la «Ley de Hollywood».
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Template Method y la discusión de frameworks frente a toolkits.
- Mark Seemann y Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Wikipedia, «Inversion of control». <https://en.wikipedia.org/wiki/Inversion_of_control>
- Documentación de referencia de Spring Framework, «Introduction to the Spring IoC Container and Beans». <https://docs.spring.io/spring-framework/reference/core/beans/introduction.html>
