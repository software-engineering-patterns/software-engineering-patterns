---
title: Decorador
slug: decorador
category: object-oriented-design
kind: pattern
summary: Envuelve un objeto en otro objeto con la misma interfaz que agrega comportamiento antes o después de delegar, para que las responsabilidades se apilen en tiempo de ejecución sin subclases.
aliases:
  - Envoltorio
  - Decorator
  - Wrapper
tags:
  - gof
  - structural
  - composition
  - cross-cutting-concerns
related:
  - proxy
  - adaptador
  - compuesto
  - estrategia
  - cadena-de-responsabilidad
  - interceptor
  - composición-sobre-herencia
  - principio-abierto-cerrado
---
# Decorador

## Resumen

Un decorador implementa la misma interfaz que el objeto que envuelve, le reenvía cada llamada y agrega algo a la entrada o a la salida: logging, reintentos, caché, métricas, validación, compresión. Como un decorador parece exactamente igual que lo que envuelve, los decoradores se pueden anidar, y cada capa se mantiene pequeña y sin conocer a las demás. Es la forma orientada a objetos de agregar responsabilidades a un objeto en tiempo de ejecución, en lugar de a toda una clase en tiempo de compilación.

## También conocido como

Envoltorio (Wrapper), el alias que da el libro Design Patterns. El nombre se comparte con el [Adaptador](../adaptador/), al que también se llama envoltorio, así que sé explícito sobre a cuál te refieres. La sintaxis `@decorator` de TypeScript y la de Python son funcionalidades del lenguaje con una idea relacionada (envolver una función o clase), pero no son lo mismo que este patrón.

## Intención

Asignar responsabilidades adicionales a un objeto de forma dinámica. Los decoradores ofrecen una alternativa flexible a las subclases para extender la funcionalidad. Lo de «dinámica» importa: decides qué capas aplican cuando ensamblas el objeto, no cuando declaras la clase.

## Problema

Tu servicio de checkout llama a un proveedor de pagos a través de una interfaz `PaymentGateway` con un método, `charge`. Durante un año se acumularon requisitos. Operaciones quiere que cada cobro quede registrado con su duración y su resultado. El equipo de finanzas quiere una métrica por proveedor. El proveedor a veces devuelve un 503 (servicio no disponible), así que los cobros que fallan así deberían reintentarse, pero solo con una clave de idempotencia para que a un cliente nunca se le cobre dos veces. El equipo de fraude quiere que los cobros por encima de un umbral pasen por una verificación adicional. Y en el entorno de staging nada de esto debería tocar la red.

El primer intento fueron las subclases: `LoggingStripeGateway`, luego `RetryingLoggingStripeGateway`, y luego el mismo par para el segundo proveedor. Cada combinación es una clase, y el orden de las responsabilidades queda fijado en la jerarquía. Un segundo intento puso todo en un solo método `StripeGateway.charge` protegido por banderas (`if (config.retry)`, `if (config.log)`), lo que dejó el método de 200 líneas e hizo imposible encontrar el código específico del proveedor. Las pruebas de la lógica de reintentos ahora necesitan un servidor HTTP falso porque los reintentos y el HTTP viven en el mismo método.

Quieres que cada responsabilidad sea su propio objeto pequeño que puedas agregar, quitar o reordenar por entorno, sin tocar el cliente del proveedor y sin una clase por cada combinación.

## Contexto y fuerzas

- **Las responsabilidades son opcionales y combinables.** Producción quiere logging, métricas y reintentos; las pruebas no quieren ninguna; un proceso por lotes quiere reintentos pero no la verificación de fraude.
- **El orden importa.** El logging fuera del bucle de reintentos registra una entrada por cobro; dentro de él registra una por intento. Quieres que esa elección sea visible y fácil de cambiar.
- **El objeto central debe mantenerse enfocado.** El cliente del proveedor debería saber de HTTP y de la API del proveedor, nada más.
- **Las subclases no escalan.** Cada responsabilidad opcional duplica el número de subclases, y la herencia fija la combinación en tiempo de compilación.
- **Los llamadores no deberían notarlo.** El checkout depende de `PaymentGateway` y no debería cambiar cuando se agrega una capa.
- **Cada capa tiene un coste.** Cada envoltorio agrega un marco de pila, un lugar donde buscar al depurar y posiblemente latencia.

## Solución

Dale a cada decorador la misma interfaz que el componente que decora, y una referencia al componente. Cada método del decorador hace su trabajo extra y delega en el componente envuelto. Un cliente construye la pila que necesita envolviendo un componente concreto en un decorador, envolviendo ese en otro, y así sucesivamente, y luego pasa el objeto más externo al código que necesita un `PaymentGateway`.

Los participantes son:

- **Componente**: la interfaz que comparten todos, por ejemplo `PaymentGateway`.
- **Componente concreto**: el objeto que hace el trabajo real, como `HttpPaymentGateway`.
- **Decorador**: un objeto que implementa la interfaz del componente y guarda una referencia a otro componente. Una clase decoradora base que reenvía cada método por omisión es común cuando la interfaz tiene varios métodos.
- **Decoradores concretos**: `LoggingGateway`, `RetryingGateway`, `MetricsGateway`, cada uno agregando una responsabilidad.

Los decoradores se apoyan en la [composición sobre herencia](../composición-sobre-herencia/) y mantienen el componente [abierto a la extensión y cerrado a la modificación](../principio-abierto-cerrado/): extiendes el comportamiento agregando una clase, no editando el cliente del proveedor.

## Estructura

```mermaid
classDiagram
    class PaymentGateway {
        <<interface>>
        +charge(request) Promise~ChargeResult~
    }
    class HttpPaymentGateway {
        +charge(request) Promise~ChargeResult~
    }
    class LoggingGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    class RetryingGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    class MetricsGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    PaymentGateway <|.. HttpPaymentGateway
    PaymentGateway <|.. LoggingGateway
    PaymentGateway <|.. RetryingGateway
    PaymentGateway <|.. MetricsGateway
    LoggingGateway o--> PaymentGateway : wraps
    RetryingGateway o--> PaymentGateway : wraps
    MetricsGateway o--> PaymentGateway : wraps
```

Cada decorador es un `PaymentGateway` y a la vez tiene un `PaymentGateway`. En tiempo de ejecución los objetos forman una cadena: `Logging → Metrics → Retrying → Http`. Una llamada entra por el decorador más externo, cada capa hace su parte y pasa la llamada hacia dentro, y el resultado viaja de vuelta hacia fuera por las mismas capas en orden inverso.

## Ejemplo

La interfaz del componente y el componente concreto. El cliente del proveedor conoce su API y nada más.

```typescript
interface ChargeRequest {
  orderId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  paymentMethodToken: string;
  idempotencyKey: string;
}

type ChargeResult =
  | { status: "succeeded"; chargeId: string }
  | { status: "declined"; reason: string };

interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeResult>;
}

class TransientPaymentError extends Error {}

class HttpPaymentGateway implements PaymentGateway {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const res = await fetch(new URL("/v1/charges", this.baseUrl), {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
        "idempotency-key": req.idempotencyKey,
      },
      body: JSON.stringify({ amount: req.amountCents, currency: req.currency, source: req.paymentMethodToken }),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status >= 500 || res.status === 429) throw new TransientPaymentError(`provider returned ${res.status}`);
    const body = (await res.json()) as { id?: string; error?: { message: string } };
    return res.ok && body.id
      ? { status: "succeeded", chargeId: body.id }
      : { status: "declined", reason: body.error?.message ?? "unknown" };
  }
}
```

Cada decorador hace un trabajo y delega el resto:

```typescript
interface Logger { info(msg: string, data: object): void; warn(msg: string, data: object): void }
interface Metrics { timing(name: string, ms: number, tags: Record<string, string>): void }

class LoggingGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly log: Logger) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const started = performance.now();
    try {
      const result = await this.inner.charge(req);
      this.log.info("charge finished", { orderId: req.orderId, status: result.status, ms: performance.now() - started });
      return result;
    } catch (err) {
      this.log.warn("charge failed", { orderId: req.orderId, error: String(err), ms: performance.now() - started });
      throw err;
    }
  }
}

class MetricsGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly metrics: Metrics, private readonly provider: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const started = performance.now();
    let outcome = "error";
    try {
      const result = await this.inner.charge(req);
      outcome = result.status;
      return result;
    } finally {
      this.metrics.timing("payments.charge", performance.now() - started, { provider: this.provider, outcome });
    }
  }
}

class RetryingGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly attempts = 3, private readonly baseDelayMs = 200) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.inner.charge(req); // same idempotency key on every attempt
      } catch (err) {
        if (!(err instanceof TransientPaymentError) || attempt >= this.attempts) throw err;
        const delay = this.baseDelayMs * 2 ** (attempt - 1) * (0.5 + Math.random());
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}
```

El ensamblado ocurre en un solo lugar, por entorno. El orden es explícito y fácil de cambiar:

```typescript
function buildGateway(env: "production" | "test", deps: { log: Logger; metrics: Metrics }): PaymentGateway {
  if (env === "test") {
    return { charge: async (req) => ({ status: "succeeded", chargeId: `test_${req.orderId}` }) };
  }
  const http = new HttpPaymentGateway("https://api.payments.example", "sk_live_from_secret_store");
  // Log once per charge (outside), measure per attempt (inside retry).
  return new LoggingGateway(new RetryingGateway(new MetricsGateway(http, deps.metrics, "acme-pay")), deps.log);
}

const gateway = buildGateway("production", {
  log: { info: (m, d) => console.log(m, d), warn: (m, d) => console.warn(m, d) },
  metrics: { timing: () => {} },
});

const result = await gateway.charge({
  orderId: "ord_8812",
  amountCents: 4_999,
  currency: "USD",
  paymentMethodToken: "pm_card_visa",
  idempotencyKey: crypto.randomUUID(),
});
```

Cada decorador se puede probar por separado con un gateway interno falso de dos líneas: un falso que lanza `TransientPaymentError` dos veces y luego tiene éxito es todo lo que necesitan las pruebas de reintentos. No hace falta un servidor HTTP.

Para interfaces de una sola función, un decorador también puede ser una [función de orden superior](https://en.wikipedia.org/wiki/Higher-order_function) que recibe una función y devuelve otra con la misma firma:

```typescript
type Charge = PaymentGateway["charge"];

const withTiming = (name: string, fn: Charge): Charge => async (req) => {
  const t = performance.now();
  try { return await fn(req); } finally { console.log(name, Math.round(performance.now() - t), "ms"); }
};
```

## Cuándo usarlo

- Necesitas agregar responsabilidades opcionales y combinables (logging, métricas, caché, reintentos, autorización, validación, compresión, cifrado) a objetos detrás de una interfaz.
- Distintos entornos o clientes necesitan distintas combinaciones de las mismas responsabilidades.
- Las subclases producirían una clase por cada combinación, o la clase a extender está sellada, es de terceros o es generada.
- Quieres mantener un objeto central enfocado en su dominio y empujar las responsabilidades transversales a clases separadas que se pueden probar por separado.
- Quieres agregar comportamiento a una instancia sin afectar a otras instancias de la misma clase.

## Cuándo no usarlo

- El comportamiento agregado cambia la interfaz (renombra métodos, cambia argumentos). Eso es un [Adaptador](../adaptador/).
- Necesitas controlar el acceso a un objeto, crearlo de forma diferida o hacer las veces de uno remoto, y el cliente no debería ensamblar las capas. Eso es un [Proxy](../proxy/), que tiene la misma forma pero un propósito distinto.
- La responsabilidad aplica a cada solicitud de un pipeline del framework (cada solicitud HTTP, cada mensaje). Un middleware o un [Interceptor](../interceptor/) registrado una vez es más simple que envolver cada objeto.
- La interfaz es amplia (veinte métodos) y al decorador le importa uno. Cada decorador debe reenviar todos los demás, lo cual es tedioso y propenso a errores; primero estrecha la interfaz.
- Los llamadores dependen de la identidad del objeto o del tipo concreto (`instanceof HttpPaymentGateway`). Un envoltorio rompe ambas cosas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las responsabilidades se agregan y combinan en tiempo de ejecución, por instancia | Muchos objetos pequeños; la pila es más difícil de ver que una sola clase |
| Cada responsabilidad es pequeña, enfocada y fácil de probar de forma unitaria | El orden del envoltorio cambia el comportamiento, y los órdenes equivocados son errores sutiles |
| El componente central queda intacto | Los objetos envueltos pierden su identidad y su tipo concreto |
| Evita la explosión de subclases por combinaciones | Cada método de una interfaz amplia debe reenviarse |
| La misma interfaz, así que los llamadores no cambian | Las trazas de pila y los depuradores muestran capas de delegación |

La tensión central está entre la componibilidad y la visibilidad. Los decoradores te permiten mezclar responsabilidades libremente, pero el comportamiento de una llamada ahora depende de una decisión de ensamblado tomada en otro lugar. Mantén ese ensamblado en una función por entorno, nombra los decoradores según la única responsabilidad que agregan y prueba la pila compuesta al menos una vez, porque el orden (por ejemplo, si la caché va dentro o fuera de la autorización) puede ser la diferencia entre algo correcto y algo inseguro.

## Notas de implementación

- **Mantén transparentes los decoradores.** Un decorador debe respetar el contrato del componente. Si se traga errores o cambia el tipo del resultado, los llamadores se sorprenderán. En ese caso, haz explícito ese comportamiento en la interfaz.
- **Piensa bien el orden.** Un reintento dentro de un [Interruptor automático](../interruptor-automático/) cuenta un fallo por llamada; un reintento fuera de él cuenta una por intento. Una caché fuera de la autorización puede servir los datos de un usuario a otro. Escribe el orden previsto junto al código de ensamblado.
- **Reenvía todo.** Con interfaces de varios métodos, escribe una clase base que reenvíe cada método a `inner`, y deja que los decoradores concretos sobrescriban solo lo que cambian. TypeScript solo señalará un método faltante si la clase hace `implements` de la interfaz.
- **Los reintentos necesitan idempotencia.** Un decorador de reintentos solo debe envolver operaciones que sea seguro repetir, o debe llevar una clave de idempotencia, como en el ejemplo. Ver [Reintento](../reintento/).
- **No lo confundas con los decoradores del lenguaje.** TypeScript 5.0 soporta los decoradores estándar de ECMAScript (`@logged` sobre una clase o un método), que son ganchos de metaprogramación aplicados en el momento de la definición. Pueden implementar este patrón para toda una clase, pero el patrón en sí trata de envolver objetos en tiempo de ejecución.
- **Usa tu contenedor de inyección de dependencias.** Muchos contenedores pueden registrar decoradores alrededor de un servicio, lo que mantiene declarativo el ensamblado.
- **Distínguelo de la Estrategia.** El libro Design Patterns lo dice muy bien: un decorador cambia la piel de un objeto, mientras que una [Estrategia](../estrategia/) cambia sus entrañas.

## Usos conocidos

- E/S de Java: `BufferedInputStream`, `DataInputStream` y `GZIPInputStream` envuelven cualquier `InputStream` y agregan búfer, lecturas tipadas o descompresión.
- Streams de .NET: `BufferedStream`, `GZipStream` y `CryptoStream` envuelven otro `Stream`.
- Los pipelines de `HttpClient` de .NET se construyen con instancias de `DelegatingHandler`, cada una envolviendo un manejador interno para agregar reintentos, logging o autenticación.
- La sintaxis de decoradores de funciones de Python (PEP 318) se usa mucho para envoltorios como `functools.lru_cache`, que agrega memoización a una función sin cambiar su firma.
- Los ejemplos del libro Design Patterns: bordes y barras de desplazamiento agregados a componentes visuales en los toolkits InterViews y ET++.

## Patrones relacionados

- [Proxy](../proxy/): la misma estructura, distinta intención; un proxy controla el acceso a su sujeto y normalmente lo administra, mientras que los decoradores agregan responsabilidades y es el cliente quien los apila.
- [Adaptador](../adaptador/): cambia la interfaz de un objeto; un decorador conserva la interfaz y cambia el comportamiento.
- [Compuesto](../compuesto/): un decorador es como un compuesto con exactamente un hijo, usado para agregar comportamiento en lugar de agregar resultados.
- [Estrategia](../estrategia/): cambia un objeto desde dentro intercambiando una parte; un decorador lo cambia desde fuera envolviéndolo.
- [Cadena de responsabilidad](../cadena-de-responsabilidad/): también es una cadena de objetos que se pasan una llamada, pero cada eslabón puede atender la solicitud y detenerse; los decoradores siempre delegan.
- [Interceptor](../interceptor/): ganchos a nivel de framework que aplican comportamiento transversal a muchos objetos, a menudo construidos con decoradores o proxies.
- [Composición sobre herencia](../composición-sobre-herencia/): el principio que hace preferibles los decoradores a las combinaciones de subclases.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): los decoradores extienden el comportamiento sin modificar la clase decorada.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Decorator.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo 3 usa los complementos de bebidas y la E/S de Java para explicar los decoradores.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver «Move Embellishment to Decorator».
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 18, «Favor composition over inheritance», construye una clase envoltorio que reenvía.
- PEP 318, «Decorators for Functions and Methods». <https://peps.python.org/pep-0318/>
- TypeScript Handbook, «Decorators». <https://www.typescriptlang.org/docs/handbook/decorators.html>
- Refactoring.Guru, «Decorator». <https://refactoring.guru/design-patterns/decorator>
- Wikipedia, «Decorator pattern». <https://en.wikipedia.org/wiki/Decorator_pattern>
