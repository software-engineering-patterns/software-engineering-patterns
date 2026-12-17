---
title: Proxy
slug: proxy
category: object-oriented-design
kind: pattern
summary: Coloca un objeto sustituto con la misma interfaz frente a un objeto real para controlar el acceso a él, ya sea llamándolo a través de una red, creándolo de forma diferida o verificando primero los permisos.
aliases:
  - Sustituto
  - Proxy
  - Surrogate
tags:
  - gof
  - structural
  - access-control
  - lazy-loading
  - remote-objects
related:
  - decorador
  - adaptador
  - fachada
  - carga-diferida
  - inicialización-diferida
  - embajador
  - proxy-inteligente
  - invocación-de-procedimiento-remoto
---
# Proxy

## Resumen

Un proxy implementa la misma interfaz que algún objeto real (el sujeto) y se sitúa entre él y sus clientes. Los clientes creen que hablan con el sujeto; el proxy decide cuándo, si y cómo llega la llamada a él. Los tipos clásicos son el proxy remoto (el sujeto vive en otro proceso), el proxy virtual (el sujeto es costoso y se crea solo cuando se necesita) y el proxy de protección (quienes llaman deben tener permiso para realizar la operación).

## También conocido como

Sustituto (Surrogate), el alias que da el libro Design Patterns. Muchos frameworks llaman «stubs» o «stubs de cliente» a los proxies remotos generados.

## Intención

Proporcionar un sustituto o representante de otro objeto para controlar el acceso a él. El énfasis está en el *control*: el proxy administra la relación con el sujeto, incluido dónde vive, cuándo existe y quién puede usarlo.

## Problema

Tu servicio de pedidos necesita los niveles de inventario del servicio de inventario, que se ejecuta en otro lugar y expone una API HTTP. El código de pedidos llama a `inventory.available(sku)` en una docena de lugares, y algunas pantallas de administración llaman a `inventory.adjust(sku, delta, reason)` para corregir recuentos después de un inventario físico.

Aparecen tres problemas. Primero, cada lugar de llamada construye URL, agrega encabezados de autenticación, analiza JSON y mapea errores HTTP, así que la red se filtra a la lógica de negocio y las pruebas unitarias necesitan un simulador de HTTP. Segundo, construir el cliente es costoso: resuelve la dirección del servicio mediante descubrimiento y carga certificados de cliente TLS (Transport Layer Security). Las herramientas de línea de comandos que nunca tocan el inventario pagan igualmente ese coste de arranque porque el cliente se crea de forma anticipada al iniciar. Tercero, los ajustes deben restringirse: solo el personal con el rol correcto puede ajustar el inventario, y los ajustes grandes necesitan un supervisor. Hoy esa verificación está copiada en las dos pantallas de administración que saben de ella, y una tercera pantalla agregada el mes pasado la olvidó.

Los tres problemas tienen la misma forma. Algo necesita interponerse entre los llamadores y el inventario real, con exactamente la misma interfaz, para que los llamadores no se enteren.

## Contexto y fuerzas

- **Los clientes deberían programar contra una sola interfaz.** La lógica de pedidos quiere `InventoryService`, no detalles de HTTP, descubrimiento o autorización.
- **El sujeto es remoto, costoso o sensible.** Cada uno de esos casos pide un tipo distinto de control.
- **El control debe ser consistente.** Una verificación de permisos que cada llamador debe recordar tarde o temprano se olvidará.
- **La sustituibilidad importa.** Las pruebas y las herramientas deberían poder cambiar a un falso o a una implementación local sin cambiar a los llamadores.
- **La transparencia nunca es perfecta.** Una llamada remota puede fallar y es más lenta que una local; un objeto diferido puede fallar en el primer uso. El proxy no puede ocultarlo por completo.
- **Cada capa agrega latencia e indirección,** lo que importa en las rutas críticas.

## Solución

Define la interfaz del sujeto y haz que el proxy la implemente. El proxy guarda (o sabe cómo obtener) una referencia al sujeto real. Cada método realiza la lógica de control adecuada al tipo de proxy y luego reenvía al sujeto o, en el caso de un proxy remoto, envía la solicitud por la red él mismo.

Los participantes son:

- **Sujeto**: la interfaz que comparten el objeto real y el proxy, aquí `InventoryService`.
- **Sujeto real**: el objeto que el proxy representa. En un proxy remoto, el sujeto real vive en otro proceso y el proxy es su representante local.
- **Proxy**: implementa la interfaz del sujeto y controla el acceso. Tipos comunes:
  - *Proxy remoto*: codifica las llamadas y las envía a un sujeto en otro espacio de direcciones (`RemoteInventory`).
  - *Proxy virtual*: pospone la creación de un sujeto costoso hasta su primer uso (`LazyInventory`).
  - *Proxy de protección*: verifica los permisos de quien llama antes de reenviar (`AuthorizingInventory`).
  - *Referencia inteligente*: agrega contabilidad en cada acceso, como recuento de referencias, bloqueos o caché.

La diferencia con un [Decorador](../decorador/) es el propósito, no la forma. Un decorador agrega responsabilidades opcionales que el cliente apila como quiere; un proxy controla el acceso a su sujeto y normalmente decide por su cuenta cómo se crea o se alcanza el sujeto.

## Estructura

```mermaid
classDiagram
    class InventoryService {
        <<interface>>
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class RemoteInventory {
        -baseUrl: string
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class LazyInventory {
        -subject: Promise~InventoryService~
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class AuthorizingInventory {
        -subject: InventoryService
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class OrderService
    OrderService --> InventoryService
    InventoryService <|.. RemoteInventory
    InventoryService <|.. LazyInventory
    InventoryService <|.. AuthorizingInventory
    AuthorizingInventory o--> InventoryService : guards
    LazyInventory o--> InventoryService : creates on first use
    RemoteInventory ..> InventoryAPI : HTTP
```

`OrderService` depende solo de `InventoryService`. En tiempo de ejecución recibe un `AuthorizingInventory`, que protege un `LazyInventory`, que construye un `RemoteInventory` en el primer uso; el proxy remoto habla entonces HTTP con el servicio de inventario real. Cada proxy es invisible para quien llama.

## Ejemplo

La interfaz del sujeto y el proxy remoto. Todo el detalle de red vive aquí, así que los llamadores nunca ven una URL.

```typescript
interface InventoryService {
  available(sku: string): Promise<number>;
  /** Returns the new on-hand quantity. */
  adjust(sku: string, delta: number, reason: string): Promise<number>;
}

class InventoryUnavailableError extends Error {}
class ForbiddenError extends Error {}

class RemoteInventory implements InventoryService {
  constructor(private readonly baseUrl: URL, private readonly accessToken: () => Promise<string>) {}

  async available(sku: string): Promise<number> {
    const body = await this.call<{ available: number }>("GET", `/v1/skus/${encodeURIComponent(sku)}/availability`);
    return body.available;
  }

  async adjust(sku: string, delta: number, reason: string): Promise<number> {
    const body = await this.call<{ onHand: number }>("POST", `/v1/skus/${encodeURIComponent(sku)}/adjustments`, { delta, reason });
    return body.onHand;
  }

  private async call<T>(method: "GET" | "POST", path: string, payload?: object): Promise<T> {
    let res: Response;
    try {
      res = await fetch(new URL(path, this.baseUrl), {
        method,
        headers: { authorization: `Bearer ${await this.accessToken()}`, "content-type": "application/json" },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: AbortSignal.timeout(2_000),
      });
    } catch (err) {
      throw new InventoryUnavailableError("inventory service unreachable", { cause: err });
    }
    if (res.status === 403) throw new ForbiddenError("inventory service refused the request");
    if (!res.ok) throw new InventoryUnavailableError(`inventory service returned ${res.status}`);
    return (await res.json()) as T;
  }
}
```

Un proxy virtual pospone la configuración costosa hasta la primera llamada y comparte una única creación en curso entre llamadores concurrentes:

```typescript
class LazyInventory implements InventoryService {
  private subject: Promise<InventoryService> | undefined;

  constructor(private readonly create: () => Promise<InventoryService>) {}

  private real(): Promise<InventoryService> {
    this.subject ??= this.create().catch((err: unknown) => {
      this.subject = undefined; // allow a later call to retry creation
      throw err;
    });
    return this.subject;
  }

  async available(sku: string) { return (await this.real()).available(sku); }
  async adjust(sku: string, delta: number, reason: string) { return (await this.real()).adjust(sku, delta, reason); }
}
```

Un proxy de protección impone las reglas en exactamente un lugar. Las lecturas pasan directamente; las escrituras se verifican:

```typescript
interface Principal { userId: string; roles: ReadonlySet<string> }

class AuthorizingInventory implements InventoryService {
  constructor(
    private readonly subject: InventoryService,
    private readonly currentPrincipal: () => Principal,
    private readonly supervisorThreshold = 100,
  ) {}

  available(sku: string) { return this.subject.available(sku); }

  adjust(sku: string, delta: number, reason: string) {
    const who = this.currentPrincipal();
    if (!who.roles.has("inventory:adjust")) {
      return Promise.reject(new ForbiddenError(`${who.userId} may not adjust stock`));
    }
    if (Math.abs(delta) > this.supervisorThreshold && !who.roles.has("inventory:supervisor")) {
      return Promise.reject(new ForbiddenError(`adjustments over ${this.supervisorThreshold} units need a supervisor`));
    }
    return this.subject.adjust(sku, delta, `${reason} [by ${who.userId}]`);
  }
}
```

El cableado ocurre una vez. Los llamadores reciben un `InventoryService` y nunca se enteran de qué proxies hay frente al real:

```typescript
declare function discoverService(name: string): Promise<URL>;
declare function loadClientToken(): Promise<string>;
declare function currentPrincipal(): Principal; // e.g. read from per-request context

const inventory: InventoryService = new AuthorizingInventory(
  new LazyInventory(async () => new RemoteInventory(await discoverService("inventory"), loadClientToken)),
  currentPrincipal,
);

class OrderService {
  constructor(private readonly inventory: InventoryService) {}

  async canFulfill(lines: readonly { sku: string; quantity: number }[]): Promise<boolean> {
    const levels = await Promise.all(lines.map((l) => this.inventory.available(l.sku)));
    return lines.every((l, i) => levels[i]! >= l.quantity);
  }
}

const orders = new OrderService(inventory);
console.log(await orders.canFulfill([{ sku: "BEAN-1KG", quantity: 2 }]));
```

JavaScript también tiene un objeto `Proxy` integrado que intercepta el acceso a las propiedades de cualquier objeto. Es la funcionalidad del lenguaje detrás de muchos proxies dinámicos, y puede construir un proxy genérico sin escribir un método por cada miembro de la interfaz:

```typescript
function traced<T extends object>(target: T, onCall: (method: string, ms: number) => void): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      const value: unknown = Reflect.get(obj, prop, receiver);
      if (typeof value !== "function") return value;
      return async (...args: unknown[]) => {
        const started = performance.now();
        try {
          return await value.apply(obj, args);
        } finally {
          onCall(String(prop), performance.now() - started);
        }
      };
    },
  });
}

const observed = traced(inventory, (method, ms) => console.log(`inventory.${method} took ${ms.toFixed(1)} ms`));
```

Los proxies genéricos como `traced` son cómodos, pero evitan la vista del compilador sobre cada método, así que resérvalos para preocupaciones verdaderamente uniformes y pruébalos bien.

## Cuándo usarlo

- El objeto real vive en otro proceso o máquina y quieres que los llamadores lo usen a través de una interfaz local (proxy remoto, stub de cliente).
- El objeto real es costoso de crear o cargar, y muchas rutas de código nunca lo usan (proxy virtual).
- El acceso debe verificarse de forma consistente antes de llegar al objeto real (proxy de protección).
- Necesitas contabilidad en cada acceso: recuento de referencias, bloqueos, auditoría, caché de resultados o seguimiento de cambios (referencia inteligente).
- Quieres sustituir el objeto real en pruebas o herramientas sin cambiar a los llamadores.

## Cuándo no usarlo

- Quieres agregar comportamiento opcional elegido por el cliente, como logging o métricas, en capas apilables. Eso es un [Decorador](../decorador/), aunque el código se parezca.
- La interfaz que necesita el cliente difiere de la del sujeto. Eso es un [Adaptador](../adaptador/).
- Quieres una interfaz más simple sobre varios objetos. Eso es una [Fachada](../fachada/).
- Ocultar la red engañaría a los llamadores. Una llamada remota que parece local invita a un uso conversador y cargado de latencia; se aplican las [falacias de la computación distribuida](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing). A veces un cliente explícitamente asíncrono y de grano grueso es más honesto que un proxy transparente.
- La preocupación pertenece fuera del proceso, como TLS mutuo, reintentos o enrutamiento para cada llamada saliente de un servicio. Un [Embajador](../embajador/) o un proxy de malla de servicios lo maneja sin cambios en el código.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los llamadores no conocen la ubicación, el ciclo de vida ni las reglas de acceso | La transparencia puede ocultar latencias y modos de fallo que los llamadores deberían respetar |
| El control de acceso y la contabilidad viven en un solo lugar | Una capa más que depurar, y las trazas de pila se alargan |
| Los sujetos costosos se crean solo cuando se necesitan | La creación diferida traslada los fallos del arranque al primer uso, lo que es más difícil de detectar |
| Sustitución sencilla para pruebas y herramientas locales | Las verificaciones de identidad (`===`, `instanceof`) sobre el proxy y el sujeto difieren |
| Los proxies genéricos (dinámicos o del lenguaje) cubren muchas interfaces a la vez | Los proxies dinámicos debilitan el tipado estático y pueden sorprender con la semántica de acceso a propiedades |

La tensión central está entre la transparencia y la honestidad. Un proxy es valioso precisamente porque los llamadores no pueden distinguirlo del objeto real, pero algunas diferencias, como un viaje de ida y vuelta por la red o un fallo de permisos, son cosas para las que los llamadores deberían diseñar. Mantén la interfaz honesta sobre esas realidades (métodos asíncronos, errores tipados como `InventoryUnavailableError` y `ForbiddenError`), y deja que el proxy oculte solo lo que de verdad no le importa a quien llama.

## Notas de implementación

- **Haz que la interfaz se ajuste a la implementación más lenta.** Si el sujeto puede ser remoto, su interfaz debe ser asíncrona y sus errores explícitos, incluso para la implementación local.
- **La creación diferida necesita cuidado con la concurrencia.** Guarda en caché la promesa de creación, no el resultado, para que dos primeras llamadas concurrentes no creen dos sujetos, y límpiala ante un fallo para que un error transitorio no quede en caché para siempre.
- **Decide quién es dueño del sujeto.** Un proxy virtual o remoto normalmente crea y desecha su sujeto; un proxy de protección normalmente lo recibe. Documéntalo, sobre todo cuando el sujeto mantiene conexiones.
- **Los proxies de protección son una segunda línea de defensa.** El servicio remoto debe seguir imponiendo la autorización. Una verificación del lado del cliente da errores rápidos y amigables, pero nunca es la única verificación.
- **Los proxies con caché necesitan reglas de invalidación.** Guardar en caché `available` aunque sea unos segundos puede provocar sobreventa; decide cuánta desactualización puedes tolerar, o usa [Caché lateral](../caché-lateral/) con expiración explícita.
- **Conoce las funcionalidades del lenguaje.** `Proxy` y `Reflect` de JavaScript, `java.lang.reflect.Proxy` de Java y `DispatchProxy` de .NET crean proxies en tiempo de ejecución. Los stubs generados a partir de un lenguaje de definición de interfaces (gRPC, OpenAPI) son proxies remotos producidos en tiempo de construcción.
- **Choques de nombres.** La [Carga diferida](../carga-diferida/) incluye el proxy virtual como una de sus formas. El [Proxy inteligente](../proxy-inteligente/) de la integración empresarial es un patrón de mensajería que rastrea mensajes de solicitud-respuesta, no este patrón de objetos.

## Usos conocidos

- El objeto `Proxy` de JavaScript, estandarizado en ECMAScript 2015, impulsa el sistema de reactividad de Vue 3 y los objetos borrador de Immer.
- `java.lang.reflect.Proxy` de Java crea proxies dinámicos en tiempo de ejecución; Spring Framework usa proxies dinámicos del JDK o subclases generadas con CGLIB para aplicar transacciones y seguridad alrededor de los beans.
- Hibernate devuelve proxies para asociaciones cargadas de forma diferida, cargando la entidad real desde la base de datos en el primer acceso.
- gRPC y Java RMI (Remote Method Invocation) generan stubs de cliente que son proxies remotos de objetos del servidor.
- Las bibliotecas de simulación como Moq para .NET y Mockito para Java generan objetos proxy que registran y verifican llamadas.

## Patrones relacionados

- [Decorador](../decorador/): la misma estructura; los decoradores agregan responsabilidades apilables elegidas por el cliente, mientras que un proxy controla el acceso y a menudo administra a su sujeto.
- [Adaptador](../adaptador/): ofrece a su sujeto una interfaz distinta; un proxy ofrece la misma.
- [Fachada](../fachada/): una interfaz nueva y más simple sobre muchos objetos; un proxy sustituye a uno.
- [Carga diferida](../carga-diferida/): el patrón empresarial de carga pospuesta, con el proxy virtual como uno de sus estilos de implementación.
- [Inicialización diferida](../inicialización-diferida/): posponer la creación dentro de un objeto; un proxy virtual lo hace desde fuera, de forma transparente.
- [Embajador](../embajador/): un proxy fuera del proceso, desplegado junto a un servicio, que maneja las preocupaciones de red en su nombre.
- [Proxy inteligente](../proxy-inteligente/): un patrón de integración empresarial para rastrear mensajes en flujos de solicitud-respuesta; nombre parecido, problema distinto.
- [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/): el estilo de integración que los proxies remotos hacen parecer llamadas locales.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Proxy, incluidos los proxies remoto, virtual y de protección.
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. Incluye Proxy con un conjunto detallado de variantes.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo 11 trata los proxies remoto, virtual y de protección.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Ver «Lazy Load» para los proxies virtuales en el acceso a datos. <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- MDN Web Docs, «Proxy». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
- Microsoft, «Ambassador pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Refactoring.Guru, «Proxy». <https://refactoring.guru/design-patterns/proxy>
- Wikipedia, «Proxy pattern». <https://en.wikipedia.org/wiki/Proxy_pattern>
