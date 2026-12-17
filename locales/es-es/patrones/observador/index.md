---
title: Observador
slug: observador
category: object-oriented-design
kind: pattern
summary: Permite que un objeto anuncie sus cambios a cualquier número de objetos interesados mediante una interfaz de suscripción, para que quien anuncia nunca necesite saber quién escucha ni qué hace con la noticia.
aliases:
  - Dependientes
  - Publicación-suscripción
  - Listener
  - Observer
  - Dependents
  - Publish-Subscribe
tags:
  - gof
  - behavioral
  - events
  - decoupling
related:
  - canal-de-publicación-suscripción
  - mediador
  - señales
  - modelo-vista-controlador
  - evento-de-dominio
  - arquitectura-dirigida-por-eventos
  - comando
---
# Observador

## Resumen

El Observador permite que un objeto (el sujeto) mantenga una lista de dependientes (los observadores) y les notifique automáticamente cada vez que cambia su estado. El sujeto solo sabe que sus observadores implementan una pequeña interfaz de notificación, así que puedes agregar, quitar o reemplazar las reacciones a un cambio sin tocar el código que hace el cambio. Cada llamada a `addEventListener` en un navegador es una instancia de este patrón.

## También conocido como

Dependientes (Dependents), Publicación-suscripción (Publish-Subscribe), Listener. El libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) da los dos primeros; «Dependents» viene del mecanismo de Smalltalk-80 del que surgió el patrón. «Listener» es el nombre cotidiano en Java, JavaScript y la mayoría de los toolkits de interfaz de usuario. Hoy «publicación-suscripción» suele significar algo más grande, un estilo de mensajería basado en un intermediario, que esta página distingue más abajo.

## Intención

Definir una dependencia de uno a muchos entre objetos para que, cuando un objeto cambia de estado, todos sus dependientes sean notificados y actualizados automáticamente, sin que el objeto que cambia quede acoplado a las clases concretas de sus dependientes.

## Problema

Toma el libro de inventario de una pequeña tienda en línea. Registra cada ajuste de existencias: mercancía recibida, pedidos surtidos, artículos dañados dados de baja. Cuando se escribió el libro por primera vez, hacía una sola cosa después de cada ajuste: guardar la nueva cantidad.

Luego compras pidió una alerta cuando un producto baja de su punto de reorden. El equipo de la tienda necesitaba limpiar la caché de la página del producto para que los clientes dejaran de ver «disponible» en artículos agotados. Finanzas quería una pista de auditoría. Atención a clientes quería un tablero en vivo. Cada petición agregó una línea a `adjust()`:

```typescript
adjust(sku: string, delta: number, reason: string): void {
  const after = (this.onHand.get(sku) ?? 0) + delta;
  this.onHand.set(sku, after);
  this.purchasing.checkReorderPoint(sku, after);
  this.storefrontCache.invalidate(sku);
  this.auditLog.append({ sku, delta, reason });
  this.dashboardSocket.broadcast({ sku, after });
}
```

El libro ahora importa código de compras, caché, auditoría y websockets. No puedes probarlo sin cuatro falsos. Un websocket que falla puede abortar un ajuste de existencias que ya se guardó. Agregar una quinta reacción significa editar una clase que solo debería saber de existencias, y cada equipo que quiere reaccionar a los cambios de existencias tiene que negociar con el equipo dueño del libro. Las flechas de dependencia apuntan al revés: la contabilidad de bajo nivel conoce cada funcionalidad a la que le importa.

## Contexto y fuerzas

- **Un cambio, muchas reacciones.** Un solo cambio de estado le importa a varias partes del sistema, y la lista sigue creciendo.
- **La fuente debería mantenerse ignorante.** El objeto que cambia no debería depender de las funcionalidades que reaccionan, o se vuelve un concentrador que todos los equipos editan.
- **Las reacciones van y vienen en tiempo de ejecución.** Un tablero se suscribe cuando un usuario lo abre y debe detenerse cuando se cierra la pestaña.
- **La consistencia importa.** Los observadores necesitan ver el estado después del cambio, no a la mitad.
- **Las fallas no deben propagarse.** Una reacción rota no debería detener a las demás ni corromper el cambio mismo.
- **El flujo implícito es difícil de seguir.** Cuanto más desacoplas, más difícil es responder leyendo el código «¿qué pasa cuando cambian las existencias?».

## Solución

Dale al sujeto una forma de registrar y quitar observadores, y una sola interfaz de notificación que esos observadores implementan. Cuando el estado del sujeto cambia, recorre su lista y llama a cada observador. Al sujeto no le importa lo que hace un observador, y a los observadores no les importan los demás.

Los participantes son:

- **Sujeto**: conoce a sus observadores y ofrece las operaciones `subscribe` y `unsubscribe`. En el ejemplo es el `StockLedger`.
- **Observador**: la interfaz de notificación, a menudo un solo método o, en TypeScript, un tipo de función como `(event: StockChanged) => void`.
- **Sujeto concreto**: guarda el estado de interés y notifica a los observadores cuando cambia.
- **Observadores concretos**: las reacciones, como la alerta de reorden y la invalidación de caché. Cada uno guarda el estado que necesite para mantenerse consistente con el sujeto.

Hay dos formas de entregar la noticia. En el **modelo push** el sujeto envía los detalles del cambio (qué producto, cantidad antes y después). En el **modelo pull** solo envía «algo cambió» y los observadores consultan al sujeto lo que necesitan. Push es más eficiente y evita que los observadores dependan de la interfaz de consulta del sujeto; pull mantiene pequeña la notificación y deja que cada observador lea exactamente lo que quiere. La mayor parte del código moderno hace push de un objeto de evento tipado.

El Observador es una aplicación del [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): el libro depende de una abstracción que le pertenece (el tipo del listener), y las funcionalidades dependen del libro, nunca al revés.

## Estructura

```mermaid
classDiagram
    class Observable~E~ {
        <<interface>>
        +subscribe(listener, options) Subscription
    }
    class Subject~E~ {
        -listeners: Set~Listener~
        +subscribe(listener, options) Subscription
        +emit(event)
    }
    class StockLedger {
        -onHand: Map
        +stockChanged: Observable~StockChanged~
        +adjust(sku, delta, reason)
    }
    class ReorderAlert
    class CacheInvalidator
    class AuditTrail
    Observable <|.. Subject
    StockLedger *-- Subject : owns
    Subject o--> "0..*" ReorderAlert : notifies
    Subject o--> "0..*" CacheInvalidator : notifies
    Subject o--> "0..*" AuditTrail : notifies
```

El libro es dueño de un `Subject` y lo expone al mundo exterior solo como un `Observable`, así que quienes llaman pueden suscribirse pero no pueden falsificar un cambio de existencias. Después de cada ajuste, el libro emite un evento `StockChanged`. El sujeto llama por turno a cada listener registrado. Los listeners nunca se llaman entre sí, y el libro nunca conoce sus tipos concretos.

## Ejemplo

Primero, un pequeño sujeto reutilizable. Devuelve un manejador de suscripción en lugar de pedir a quienes llaman que guarden una referencia a su función, soporta la cancelación mediante un `AbortSignal`, itera sobre una instantánea para que los listeners puedan desuscribirse durante una notificación y aísla las fallas para que un listener malo no deje sin atender a los demás.

```typescript
type Listener<E> = (event: E) => void;

interface Subscription {
  unsubscribe(): void;
}

interface Observable<E> {
  subscribe(listener: Listener<E>, options?: { signal?: AbortSignal }): Subscription;
}

class Subject<E> implements Observable<E> {
  private readonly listeners = new Set<Listener<E>>();

  constructor(private readonly onListenerError: (error: unknown) => void = console.error) {}

  subscribe(listener: Listener<E>, options: { signal?: AbortSignal } = {}): Subscription {
    // Wrap so the same function can be subscribed twice and removed independently.
    const entry: Listener<E> = (event) => listener(event);
    this.listeners.add(entry);
    const unsubscribe = (): void => {
      this.listeners.delete(entry);
    };
    options.signal?.addEventListener("abort", unsubscribe, { once: true });
    return { unsubscribe };
  }

  emit(event: E): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch (error) {
        this.onListenerError(error);
      }
    }
  }

  get size(): number {
    return this.listeners.size;
  }
}
```

El libro es dueño del sujeto y publica un evento tipado e inmutable después de que su propio estado es consistente:

```typescript
interface StockChanged {
  readonly sku: string;
  readonly before: number;
  readonly after: number;
  readonly reason: string;
  readonly at: Date;
}

class StockLedger {
  private readonly onHand = new Map<string, number>();
  private readonly changes = new Subject<StockChanged>();
  readonly stockChanged: Observable<StockChanged> = this.changes;

  quantity(sku: string): number {
    return this.onHand.get(sku) ?? 0;
  }

  adjust(sku: string, delta: number, reason: string): void {
    const before = this.quantity(sku);
    const after = before + delta;
    if (after < 0) throw new RangeError(`Cannot remove ${-delta} of ${sku}; only ${before} on hand`);
    this.onHand.set(sku, after);
    // Notify last, once the ledger is consistent.
    this.changes.emit({ sku, before, after, reason, at: new Date() });
  }
}
```

Cada equipo conecta su propia reacción sin editar el libro:

```typescript
const ledger = new StockLedger();

const reorderPoints = new Map([["KETTLE-01", 5], ["MUG-02", 20]]);
const reorderQueue: string[] = [];
ledger.stockChanged.subscribe(({ sku, before, after }) => {
  const point = reorderPoints.get(sku);
  // Fire only when crossing the threshold, not on every sale below it.
  if (point !== undefined && before > point && after <= point) reorderQueue.push(sku);
});

const productPageCache = new Map<string, string>([["KETTLE-01", "<html>...</html>"]]);
ledger.stockChanged.subscribe(({ sku }) => productPageCache.delete(sku));

const auditTrail: string[] = [];
ledger.stockChanged.subscribe((e) =>
  auditTrail.push(`${e.at.toISOString()} ${e.sku} ${e.before} -> ${e.after} (${e.reason})`),
);

// A support dashboard listens only while it is open.
const dashboard = new AbortController();
ledger.stockChanged.subscribe((e) => console.log("live:", e.sku, e.after), { signal: dashboard.signal });

ledger.adjust("KETTLE-01", 8, "received PO-7731");
ledger.adjust("KETTLE-01", -4, "order 1042");
dashboard.abort(); // the tab closed; no more live updates
ledger.adjust("KETTLE-01", -1, "order 1043");

console.log(reorderQueue);          // ["KETTLE-01"]
console.log(productPageCache.size); // 0
console.log(auditTrail.length);     // 3
```

El libro ya no importa nada de compras, caché ni auditoría. Sus pruebas verifican cantidades y, si les importa, suscriben un listener que registra los eventos en un arreglo.

## Cuándo usarlo

- Un cambio en un objeto debe disparar reacciones en otros, y no quieres que el objeto que cambia sepa cuáles son esas reacciones.
- El conjunto de interesados varía en tiempo de ejecución: las vistas se abren y se cierran, los plugins se cargan, las sesiones empiezan y terminan.
- Varias funcionalidades independientes reaccionan al mismo evento en proceso y pertenecen a personas distintas.
- Estás construyendo una interfaz de usuario donde las vistas deben mantenerse sincronizadas con un modelo, el hogar original del patrón en [Modelo-vista-controlador](../modelo-vista-controlador/).
- Una capa inferior necesita informar a una capa superior sin depender de ella, por ejemplo un objeto de dominio que reporta un [Evento de dominio](../evento-de-dominio/) al código de aplicación.

## Cuándo no usarlo

- Hay exactamente una reacción y es parte del mismo caso de uso. Una llamada directa a un método es más clara y más fácil de depurar.
- La reacción debe tener éxito para que el cambio cuente (cobrar la tarjeta y luego marcar el pedido como pagado). Ocultar un paso obligatorio detrás de una notificación hace fácil ignorar las fallas; llámalo explícitamente o usa una transacción.
- Los listeners viven en otros procesos o deben sobrevivir a los reinicios. Usa un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) con un intermediario, que agrega durabilidad, reintentos y garantías de entrega que una lista en memoria no te puede dar.
- Muchos objetos necesitan coordinarse entre sí de formas complejas. Muchos observadores observándose unos a otros se vuelve una red de llamadas ocultas; un [Mediador](../mediador/) centraliza esa lógica.
- Estás derivando valores a partir de otros valores en una interfaz de usuario. Las [Señales](../señales/) y primitivas reactivas similares rastrean las dependencias automáticamente y evitan recálculos redundantes, cosa que los observadores escritos a mano no hacen.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El sujeto queda desacoplado de los observadores concretos; las dependencias apuntan de las funcionalidades hacia el núcleo | El flujo de control es implícito; «¿qué pasa cuando esto cambia?» necesita un depurador o una búsqueda, no una lectura |
| Se agregan reacciones nuevas sin editar al sujeto | Las suscripciones olvidadas mantienen vivos a los objetos y siguen ejecutándose (el problema del listener caducado) |
| Los observadores se pueden agregar y quitar en tiempo de ejecución | El orden de notificación normalmente no está especificado, y el código que depende de él en silencio se rompe después |
| Cada reacción es pequeña y se puede probar por separado | Un cambio barato puede disparar una cascada costosa de actualizaciones, incluidos bucles de actualización |
| La difusión es natural: una sola emisión llega a cada interesado | El manejo de errores es incómodo: ¿quién se entera de una falla en un listener que el sujeto nunca conoció? |

La tensión central es desacoplamiento contra trazabilidad. El Observador hace que el sujeto ignore a sus dependientes, que es justamente el punto, y esa misma ignorancia hace más difícil ver el comportamiento del sistema. Una llamada directa se puede seguir con «ir a la definición»; una notificación no. Usa el Observador en fronteras reales donde la fuente de verdad no deba conocer las reacciones, mantén los tipos de evento explícitos y pocos, y dale a cada observador un solo trabajo claro para que el grafo oculto siga siendo lo bastante pequeño para tenerlo en la cabeza.

## Notas de implementación

- **Notifica después de que el estado es consistente.** Emite al final del método que muta. Si los observadores pueden ver un sujeto actualizado a medias, leerán valores equivocados, y si llaman de vuelta al sujeto pueden corromperlo.
- **Ofrece siempre una salida.** Devuelve una función para desuscribirse o un manejador desechable, o acepta un `AbortSignal`. El [problema del listener caducado](https://en.wikipedia.org/wiki/Lapsed_listener_problem), en el que un sujeto mantiene viva una vista muerta, es el error más común del Observador en aplicaciones de larga duración. Las referencias débiles ayudan en algunos lenguajes, pero hacen que la entrega dependa de los tiempos de la recolección de basura.
- **Itera sobre una instantánea.** Los observadores a menudo se desuscriben, o suscriben a otros, durante una notificación. Copiar primero la lista evita llamadas saltadas o duplicadas.
- **Protégete contra la reentrada y los bucles.** Si un observador cambia al sujeto, el sujeto vuelve a emitir mientras sigue emitiendo. Prohíbelo, encola las notificaciones anidadas hasta que termine la pasada actual o haz idempotentes las actualizaciones para que los bucles se extingan.
- **Decide entre entrega síncrona o asíncrona.** La entrega síncrona es predecible y deja que las excepciones salgan a la superficie; la asíncrona (con `queueMicrotask` o una cola) mantiene rápido al sujeto pero pierde el orden y las trazas de pila. El `EventEmitter` de Node.js es síncrono por diseño.
- **Agrupa a los sujetos ruidosos.** Una importación masiva que cambia diez mil filas no debería enviar diez mil notificaciones. Combina los cambios y emite una vez por lote.
- **Tipa los eventos.** Una unión discriminada o un sujeto por tipo de evento da a los observadores verificación en tiempo de compilación. Los nombres de eventos como cadenas sueltas son donde se esconden los errores de tecleo de los listeners.
- **Prueba los observadores como funciones simples.** Pásales un evento y verifica el resultado. Prueba al sujeto suscribiendo un espía y revisando lo que recibió.

## Usos conocidos

- El DOM del navegador: `EventTarget.addEventListener`, además de `MutationObserver`, `IntersectionObserver` y `ResizeObserver`, que llevan el patrón en el nombre.
- El `EventEmitter` de Node.js, la base de los streams, los servidores HTTP y gran parte de la biblioteca estándar.
- `java.util.Observable` y `Observer` de Java, obsoletos desde Java 9, y el `PropertyChangeListener` de JavaBeans que en la práctica los reemplazó.
- Los eventos de .NET y las interfaces `IObservable<T>` e `IObserver<T>` de la biblioteca de clases base.
- RxJS y las demás bibliotecas de ReactiveX, que extienden el Observador con finalización, errores y operadores componibles.
- El mecanismo de dependientes de Smalltalk-80 detrás del Modelo-vista-controlador original.

## Patrones relacionados

- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): el primo de mensajería; un intermediario se sitúa entre publicadores y suscriptores, a menudo entre procesos, con durabilidad. El Observador es en proceso y directo.
- [Mediador](../mediador/): centraliza cómo interactúan muchos objetos; el Observador distribuye las reacciones y mantiene ignorante a la fuente. Los mediadores a menudo se implementan con observadores.
- [Señales](../señales/): valores reactivos que rastrean sus dependencias automáticamente, un refinamiento del Observador para el estado derivado de la interfaz de usuario.
- [Modelo-vista-controlador](../modelo-vista-controlador/): la arquitectura en la que el Observador mantiene las vistas sincronizadas con los modelos.
- [Evento de dominio](../evento-de-dominio/): nombra el hecho de negocio que ocurrió; el Observador es una forma de entregarlo dentro de un proceso.
- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): aplica la misma idea a escala de sistema, con eventos que cruzan las fronteras de los servicios.
- [Comando](../comando/): convierte una solicitud en un objeto; los observadores a menudo reciben o encolan comandos en lugar de actuar directamente.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Observer.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo 2 construye una estación meteorológica con Observer.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, «Observer». <https://gameprogrammingpatterns.com/observer.html>
- Martin Fowler, «GUI Architectures», martinfowler.com, 2006. Explica la sincronización por observador en Modelo-vista-controlador y sus sucesores. <https://martinfowler.com/eaaDev/uiArchs.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Incluye un capítulo que deriva Observer paso a paso.
- Documentación de Node.js, «Events». <https://nodejs.org/api/events.html>
- MDN Web Docs, «EventTarget». <https://developer.mozilla.org/en-US/docs/Web/API/EventTarget>
- ReactiveX, sitio del proyecto e introducción. <https://reactivex.io/>
- Wikipedia, «Observer pattern». <https://en.wikipedia.org/wiki/Observer_pattern>
