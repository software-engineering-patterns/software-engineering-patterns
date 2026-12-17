---
title: Interceptor
slug: interceptor
category: object-oriented-design
kind: pattern
summary: Deja que un framework llame a extensiones registradas en puntos bien definidos de su procesamiento, pasándoles un objeto de contexto, para que se puedan agregar servicios nuevos sin cambiar el framework.
aliases:
  - Interceptor
tags:
  - posa
  - frameworks
  - extensibility
  - cross-cutting-concerns
related:
  - cadena-de-responsabilidad
  - decorador
  - canalización-de-solicitudes
  - proxy
  - observador
  - plugin
  - arquitectura-de-microkernel
  - principio-abierto-cerrado
---
# Interceptor

## Resumen

Un interceptor es una pieza de código que un framework llama automáticamente cuando ocurre cierto evento dentro de él: llega una solicitud, un mensaje está a punto de enviarse, una llamada terminó. El framework define los puntos de intercepción y la interfaz, le entrega a cada interceptor registrado un objeto de contexto que describe el evento y le permite observar o cambiar lo que pasa después. La autenticación, la auditoría, las métricas y el rastreo se agregan al framework sin que nadie edite el código del framework.

## Intención

Permitir que se agreguen servicios a un framework de forma transparente y que se disparen automáticamente cuando ocurren ciertos eventos, definiendo puntos de intercepción, una interfaz de interceptor y un despachador que invoca a los interceptores registrados con un objeto de contexto. Es la intención que da *Pattern-Oriented Software Architecture, Volume 2* (POSA2), en palabras un poco más breves.

## Problema

Supón que mantienes el bus de comandos interno que usa cada servicio de una plataforma de gestión de pedidos. Los equipos envían comandos como `PlaceOrder`, `CancelOrder` e `IssueRefund`, y tu bus enruta cada uno a su manejador. Funciona, y a los equipos les gusta.

Luego empiezan las peticiones. El equipo de seguridad quiere que cada comando se verifique contra los permisos de quien llama. Finanzas quiere un registro de auditoría de cada reembolso, incluido quién lo emitió y si tuvo éxito. El equipo de plataforma quiere histogramas de latencia por tipo de comando. El equipo de observabilidad quiere un span de rastreo alrededor de cada manejador. Un equipo de producto quiere rechazar comandos durante una ventana de mantenimiento.

Podrías agregar cada una de estas cosas al método `dispatch` del bus. En un trimestre, `dispatch` tiene 300 líneas de condicionales, cada publicación del bus carga con las preocupaciones de cinco equipos, y el equipo de producto que quería un interruptor de mantenimiento tiene que esperar tu calendario de publicaciones. Peor aún, la siguiente petición es una que no puedes predecir, y la única forma de satisfacerla es volver a cambiar el framework.

El trabajo propio del bus es enrutar. Estas son [preocupaciones transversales](https://en.wikipedia.org/wiki/Cross-cutting_concern): se aplican a cada comando, pero no pertenecen a ninguno. Lo que los equipos realmente necesitan es una forma autorizada de engancharse al bus en momentos específicos, ver lo que está pasando y, de vez en cuando, cambiarlo, sin bifurcarlo ni editarlo.

## Contexto y fuerzas

- **Los frameworks sobreviven a sus requisitos.** Un framework lo reutilizan muchas aplicaciones cuyas necesidades sus autores no pueden prever.
- **El núcleo debería mantenerse pequeño y estable.** Cada preocupación agregada al núcleo es una preocupación que paga cada usuario y que cada publicación debe cargar.
- **Las extensiones necesitan información real.** Un gancho de auditoría no sirve si no puede ver el comando, a quien llama y el resultado.
- **Algunas extensiones deben poder intervenir.** La autorización debe poder detener un comando; un filtro por inquilino puede necesitar reescribirlo.
- **Las extensiones no deben poder romperlo todo.** Un interceptor con acceso completo a los detalles internos del framework puede corromperlo; el acceso tiene que controlarse.
- **El orden importa.** La autorización debería ejecutarse antes de que la auditoría registre «intentado», y el rastreo debería envolverlo todo.
- **La sobrecarga importa.** Los puntos de intercepción están en la ruta crítica; cuando nadie escucha, deberían costar casi nada.

## Solución

Identifica los eventos del framework que les importarán a las extensiones y convierte cada uno en un punto de intercepción. Para cada punto, define una interfaz de interceptor con un método de callback, y un objeto de contexto que expone los datos del evento más un conjunto controlado de operaciones (leer el comando, reemplazar la carga útil, vetar la llamada). Ofrece en cada punto un despachador mediante el cual las aplicaciones registran y quitan interceptores. Cuando el framework llega al punto, construye el contexto y le pide al despachador que llame a cada interceptor registrado.

Los participantes son:

- **Framework concreto**: la infraestructura reutilizable (un bus de comandos, un object request broker, un servidor HTTP) que ejecuta el flujo central.
- **Puntos de intercepción**: momentos bien definidos del flujo, como «antes del despacho», «después del despacho» y «en caso de error».
- **Interceptor**: la interfaz que implementa una extensión, un callback por cada punto de intercepción que soporta.
- **Interceptores concretos**: los servicios mismos: autorización, auditoría, métricas.
- **Objeto de contexto**: la información y las operaciones disponibles en un punto de intercepción. Darles a los interceptores un contexto, en lugar del framework mismo, es lo que les impide meterse en los detalles internos.
- **Despachador**: guarda los interceptores registrados para un punto, los ordena y los invoca.
- **Aplicación**: registra los interceptores en los despachadores, a menudo al arrancar, a veces en tiempo de ejecución.

La diferencia clave con un callback simple es el diseño: quien escribe el framework decide de antemano dónde se permite la extensión, qué puede ver una extensión y qué puede cambiar. Eso hace de la intercepción un mecanismo de extensión planeado en lugar de una ocurrencia tardía, y mantiene el framework cerrado a la modificación mientras sigue abierto a la extensión, que es el [Principio abierto-cerrado](../principio-abierto-cerrado/) aplicado a la infraestructura.

## Estructura

```mermaid
sequenceDiagram
    participant App as Application
    participant Bus as CommandBus (framework)
    participant D as Dispatcher
    participant Auth as AuthorizationInterceptor
    participant Audit as AuditInterceptor
    participant H as Handler
    App->>D: register(Auth), register(Audit)
    App->>Bus: send(IssueRefund)
    Bus->>D: beforeDispatch(context)
    D->>Auth: beforeDispatch(context)
    Auth-->>D: ok (or context.reject)
    D->>Audit: beforeDispatch(context)
    Bus->>H: handle(command)
    H-->>Bus: result
    Bus->>D: afterDispatch(context with result)
    D->>Audit: afterDispatch(context)
    Bus-->>App: result
```

La aplicación registra los interceptores una vez. En cada comando, el bus llega a su punto de intercepción «antes del despacho», construye un contexto y se lo entrega al despachador, que llama a cada interceptor en orden. Cualquier interceptor puede vetar el comando mediante el contexto. Si ninguno lo hace, el bus llama al manejador, luego llega al punto «después del despacho» y repite el proceso con el resultado adjunto. El manejador nunca sabe que existen interceptores.

## Ejemplo

El bus de comandos de abajo tiene tres puntos de intercepción y un despachador que ordena los interceptores por prioridad. Los interceptores reciben un contexto que expone el comando y a quien llama, les permite adjuntar atributos para los interceptores posteriores y ofrece una sola forma controlada de detener el procesamiento.

```typescript
interface Command {
  readonly type: string;
  readonly payload: Record<string, unknown>;
}

interface Caller {
  userId: string;
  roles: readonly string[];
}

export class CommandRejectedError extends Error {
  constructor(public readonly commandType: string, public readonly reason: string) {
    super(`${commandType} rejected: ${reason}`);
    this.name = "CommandRejectedError";
  }
}

export class DispatchContext {
  readonly startedAt = performance.now();
  readonly attributes = new Map<string, unknown>();
  result?: unknown;
  error?: unknown;

  constructor(readonly command: Command, readonly caller: Caller) {}

  reject(reason: string): never {
    throw new CommandRejectedError(this.command.type, reason);
  }
}

export interface CommandInterceptor {
  readonly name: string;
  readonly priority?: number; // lower runs first
  beforeDispatch?(context: DispatchContext): void | Promise<void>;
  afterDispatch?(context: DispatchContext): void | Promise<void>;
  onError?(context: DispatchContext): void | Promise<void>;
}

type InterceptionPoint = "beforeDispatch" | "afterDispatch" | "onError";

class InterceptorDispatcher {
  private interceptors: CommandInterceptor[] = [];

  register(interceptor: CommandInterceptor): () => void {
    this.interceptors = [...this.interceptors, interceptor].sort(
      (a, b) => (a.priority ?? 100) - (b.priority ?? 100),
    );
    return () => {
      this.interceptors = this.interceptors.filter((i) => i !== interceptor);
    };
  }

  async fire(point: InterceptionPoint, context: DispatchContext): Promise<void> {
    // "after" and "error" run in reverse order so outer interceptors see the final outcome.
    const ordered = point === "beforeDispatch" ? this.interceptors : this.interceptors.toReversed();
    for (const interceptor of ordered) {
      await interceptor[point]?.(context);
    }
  }
}

type Handler = (command: Command, caller: Caller) => Promise<unknown>;

export class CommandBus {
  private readonly handlers = new Map<string, Handler>();
  readonly interceptors = new InterceptorDispatcher();

  handle(type: string, handler: Handler): void {
    this.handlers.set(type, handler);
  }

  async send<T = unknown>(command: Command, caller: Caller): Promise<T> {
    const handler = this.handlers.get(command.type);
    if (!handler) throw new Error(`No handler for ${command.type}`);

    const context = new DispatchContext(command, caller);
    try {
      await this.interceptors.fire("beforeDispatch", context);
      context.result = await handler(command, caller);
      await this.interceptors.fire("afterDispatch", context);
      return context.result as T;
    } catch (error) {
      context.error = error;
      await this.interceptors.fire("onError", context);
      throw error;
    }
  }
}
```

Ahora los interceptores concretos. Cada uno es un objeto pequeño enfocado en una preocupación, y ninguno toca los detalles internos del bus:

```typescript
const permissions: Record<string, string> = {
  IssueRefund: "finance",
  CancelOrder: "support",
};

const authorization: CommandInterceptor = {
  name: "authorization",
  priority: 10,
  beforeDispatch(context) {
    const required = permissions[context.command.type];
    if (required && !context.caller.roles.includes(required)) {
      context.reject(`caller lacks role "${required}"`);
    }
  },
};

const audit = (log: AuditLog): CommandInterceptor => ({
  name: "audit",
  priority: 20,
  async afterDispatch(context) {
    await log.append({ type: context.command.type, userId: context.caller.userId, outcome: "succeeded" });
  },
  async onError(context) {
    const outcome = context.error instanceof CommandRejectedError ? "rejected" : "failed";
    await log.append({ type: context.command.type, userId: context.caller.userId, outcome });
  },
});

const metrics = (histogram: Histogram): CommandInterceptor => ({
  name: "metrics",
  priority: 0,
  afterDispatch: (context) => histogram.observe(context.command.type, performance.now() - context.startedAt),
  onError: (context) => histogram.observe(`${context.command.type}:error`, performance.now() - context.startedAt),
});

interface AuditLog { append(entry: { type: string; userId: string; outcome: string }): Promise<void> }
interface Histogram { observe(label: string, ms: number): void }
declare const auditLog: AuditLog;
declare const commandLatency: Histogram;

// Application wiring
const bus = new CommandBus();
bus.handle("IssueRefund", async (command) => ({ refundId: `rf_${command.payload.orderId}` }));

bus.interceptors.register(metrics(commandLatency));
bus.interceptors.register(authorization);
bus.interceptors.register(audit(auditLog));

// A maintenance window can be switched on and off at run time.
const stopMaintenance = bus.interceptors.register({
  name: "maintenance",
  priority: 5,
  beforeDispatch: (context) => context.reject("platform is in a maintenance window"),
});
stopMaintenance();

const refund = await bus.send<{ refundId: string }>(
  { type: "IssueRefund", payload: { orderId: "ord_1042", amountCents: 2_500 } },
  { userId: "u_17", roles: ["finance"] },
);
console.log(refund.refundId); // rf_ord_1042
```

El bus no sabe nada de roles, logs de auditoría ni histogramas. Agregar un interceptor de rastreo el próximo mes es un objeto nuevo y una llamada a `register`. El objeto de contexto es el guardián: los interceptores pueden leer el comando, registrar atributos y rechazar, pero no pueden intercambiar manejadores ni vaciar el registro.

## Cuándo usarlo

- Estás construyendo un framework, un middleware o una plataforma que usan muchas aplicaciones cuyas necesidades transversales no puedes predecir.
- Varias preocupaciones independientes (seguridad, auditoría, métricas, rastreo, multiinquilino) necesitan observar o influir en el mismo flujo central.
- Las extensiones deben agregarse, quitarse o reordenarse sin recompilar ni volver a desplegar el framework, a veces en tiempo de ejecución.
- Quieres controlar con precisión lo que las extensiones pueden ver y hacer, en lugar de dejar que hereden del núcleo o lo parcheen.
- Ya tienes una estructura natural de eventos (entra la solicitud, sale la respuesta, error) que corresponde a un puñado de puntos de intercepción.

## Cuándo no usarlo

- Estás escribiendo código de aplicación con un flujo y una o dos preocupaciones. Llama directamente a las funciones.
- Necesitas envolver un solo objeto, no un framework. Un [Decorador](../decorador/) o un [Proxy](../proxy/) es más simple y no necesita registro, prioridades ni un tipo de contexto.
- Cada paso debería decidir si pasa el control al siguiente y puede cortar el flujo libremente. Eso es una [Cadena de responsabilidad](../cadena-de-responsabilidad/) o una [Canalización de solicitudes](../canalización-de-solicitudes/) de middleware, donde cada elemento llama de forma explícita a `next()`.
- Los listeners solo necesitan enterarse de que algo pasó y nunca deben influir en ello. Las notificaciones simples del [Observador](../observador/) bastan.
- Los puntos de intercepción serían tan finos (cada llamada a un método) que en realidad quieres programación orientada a aspectos o un proxy a nivel del lenguaje, con todos los costes de depuración que eso implica.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Se agregan servicios nuevos sin cambiar el framework | El flujo de control se vuelve implícito; leer el bus no te dice qué se ejecuta |
| Las preocupaciones se separan en objetos pequeños que se pueden probar de forma independiente | El orden de los interceptores es una fuente de errores sutiles |
| Los interceptores se pueden registrar y quitar en tiempo de ejecución | Cada punto de intercepción agrega sobrecarga, aunque rara vez se use |
| El objeto de contexto limita lo que las extensiones pueden tocar | Diseñar de antemano los puntos y el contexto correctos es difícil; muy pocos no sirven, demasiados son una carga de mantenimiento |
| Los frameworks obtienen una superficie de extensión estable y documentada | Un interceptor que se porta mal (lento, que lanza errores, que muta) degrada cada solicitud |

La tensión central está entre la apertura y el control. Cada punto de intercepción y cada campo del contexto es una promesa a quienes escriben extensiones, y las promesas son difíciles de retirar. Con muy pocos puntos la gente bifurca tu framework; con demasiados nunca podrás refactorizarlo. Parte de las preocupaciones que la gente realmente pide, expón el contexto más estrecho que las atienda y agrega puntos solo cuando un interceptor real necesite uno.

## Notas de implementación

- **Define el orden de forma explícita.** Usa prioridades o fases con nombre en lugar del orden de registro. Ejecuta los callbacks «después» en orden inverso para que el primer interceptor envuelva a todos los demás, como hace el ejemplo.
- **Decide cómo se propagan los errores.** ¿Un interceptor de auditoría que falla debería hacer fallar el comando? Normalmente no; envuelve los interceptores no críticos para que sus errores se registren y se descarten, y deja que solo los guardianes como la autorización lancen errores.
- **Mantén estrechos los contextos.** Expón datos y unas cuantas operaciones, no la instancia del framework. Un contexto que lo expone todo convierte el patrón en monkey patching.
- **Haz barato el caso vacío.** Omite construir contextos o iterar cuando no hay ningún interceptor registrado para un punto.
- **Considera una interfaz o muchas.** POSA2 discute tanto una sola interfaz de interceptor con muchos callbacks como una interfaz por punto de intercepción. Los métodos opcionales de TypeScript hacen cómoda la forma de una sola interfaz.
- **Evita sorpresas de reentrada.** Un interceptor que envía otro comando por el mismo bus puede dispararse a sí mismo de forma recursiva; detéctalo o prohíbelo.
- **Prueba los interceptores por separado.** Cada interceptor concreto se puede probar construyendo un contexto a mano; prueba el framework una vez con un interceptor que registra y verifica que los puntos se disparan en orden.

## Usos conocidos

- Los Portable Interceptors de CORBA, que permiten que los ORB (object request brokers) invoquen interceptores de solicitudes del lado del cliente y del servidor; POSA2 se basa mucho en este linaje.
- Los interceptores de Jakarta EE (antes Java EE), aplicados a los beans gestionados con `@AroundInvoke` y anotaciones relacionadas.
- Los interceptores de gRPC para llamadas unarias y de streaming, del lado del cliente y del servidor, en la mayoría de las implementaciones por lenguaje.
- Los interceptores de solicitudes y respuestas de Axios en los clientes HTTP de JavaScript.
- El `HandlerInterceptor` de Spring MVC, con los callbacks `preHandle`, `postHandle` y `afterCompletion`.
- Apache CXF y muchos enterprise service buses construyen toda su cadena de procesamiento con interceptores organizados en fases.

## Patrones relacionados

- [Cadena de responsabilidad](../cadena-de-responsabilidad/): cada manejador pasa el control de forma explícita; a los interceptores los llama un despachador en puntos fijos y no conducen el flujo por sí mismos.
- [Canalización de solicitudes](../canalización-de-solicitudes/): middleware que envuelve una solicitud con llamadas a `next()`; muchos frameworks llaman «interceptores» a su middleware, y en la práctica los dos se confunden.
- [Decorador](../decorador/): envuelve un objeto para agregar comportamiento; el Interceptor agrega comportamiento a los eventos de un framework, en cada solicitud que maneja.
- [Proxy](../proxy/): un sustituto que puede interceptar las llamadas a un objeto; los proxies dinámicos son una forma común de implementar puntos de intercepción.
- [Observador](../observador/): notificación sin influencia; un interceptor además puede vetar o modificar.
- [Plugin](../plugin/) y [Arquitectura de microkernel](../arquitectura-de-microkernel/): enfoques de extensibilidad más amplios en los que los interceptores son a menudo el mecanismo de enganche.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el principio que los puntos de intercepción ponen en práctica para los frameworks.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. La descripción original del patrón Interceptor. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Frank Buschmann, Kevlin Henney y Douglas C. Schmidt, *Pattern-Oriented Software Architecture, Volume 4: A Pattern Language for Distributed Computing*, Wiley, 2007. Ubica el Interceptor dentro de un lenguaje de patrones más amplio para el middleware.
- Jakarta EE, especificación «Jakarta Interceptors». <https://jakarta.ee/specifications/interceptors/>
- Documentación de gRPC, «Interceptors». <https://grpc.io/docs/guides/interceptors/>
- Documentación de Axios, «Interceptors». <https://axios-http.com/docs/interceptors>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Para Chain of Responsibility, Decorator y Proxy, los patrones con los que más a menudo se compara el Interceptor.
- Wikipedia, «Interceptor pattern». <https://en.wikipedia.org/wiki/Interceptor_pattern>
