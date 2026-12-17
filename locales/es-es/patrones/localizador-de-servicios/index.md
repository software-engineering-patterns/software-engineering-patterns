---
title: Localizador de servicios
slug: localizador-de-servicios
category: object-oriented-design
kind: pattern
summary: Ofrece un registro central al que el código le pide, en tiempo de ejecución, la implementación de un servicio que necesita, para que quienes llaman dependan del registro en lugar de clases concretas.
aliases:
  - Registro de servicios (en proceso)
  - Service Locator
  - Service Registry (in-process)
tags:
  - instance-lookup
  - decoupling
  - global-state
  - dependency-management
related:
  - inyección-de-dependencias
  - inversión-de-control
  - registro
  - singleton
  - objeto-nulo
  - registro-de-servicios
  - plugin
  - doble-de-prueba
---
# Localizador de servicios

## Resumen

Un Localizador de servicios es un objeto que sabe cómo conseguir cada servicio que una aplicación podría necesitar. El código que necesita una pasarela de pagos o un logger se lo pide al localizador (`locator.get(PaymentGateway)`) en lugar de construir una clase concreta. Desacopla a quienes llaman de las implementaciones, pero cada llamador ahora depende del localizador y oculta sus dependencias reales dentro del cuerpo de los métodos, por lo que muchos profesionales lo tratan como un recurso de respaldo frente a la [Inyección de dependencias](../inyección-de-dependencias/) y no como primera opción.

## También conocido como

A veces se le llama registro de servicios en proceso. No lo confundas con el [Registro de servicios](../registro-de-servicios/) de los microservicios, que lleva la cuenta de las ubicaciones de red de las instancias de servicio en ejecución; los dos comparten una idea pero resuelven problemas distintos a escalas distintas.

## Intención

Desacoplar el código que usa un servicio del código que elige y crea la implementación del servicio, haciendo pasar cada solicitud de un servicio por un único punto de búsqueda bien conocido que se puede configurar al arrancar o cambiar en tiempo de ejecución.

## Problema

Tu plataforma de comercio electrónico acepta webhooks de una docena de socios: proveedores de pago, paqueterías, marketplaces. Un pequeño framework carga una clase manejadora por nombre desde la configuración y la llama con `new HandlerClass()`; se escribió hace años, muchos equipos dependen de él y siempre llama a un constructor sin argumentos.

El `CarrierStatusHandler` necesita el repositorio de pedidos, el servicio de notificaciones y un reloj. No puede recibirlos por su constructor, así que la primera versión los construía por su cuenta:

```typescript
export class CarrierStatusHandler {
  private readonly orders = new PostgresOrderRepository(process.env.DATABASE_URL!);
  private readonly notifications = new SmsNotifier(process.env.SMS_KEY!);
  // ...
}
```

Ahora cada manejador abre su propio pool de base de datos, las pruebas necesitan infraestructura real y cambiar el proveedor de SMS significa editar treinta clases manejadoras. No puedes cambiar el framework este trimestre. Necesitas una forma de que el código que se instancia fuera de tu control obtenga servicios compartidos y configurables.

## Contexto y fuerzas

- **Algunos objetos los construye código que no controlas.** Los frameworks heredados, los cargadores basados en reflexión y algunos toolkits de interfaz llaman a constructores sin parámetros.
- **Las implementaciones deben elegirse en un solo lugar.** Producción, staging y las pruebas necesitan servicios distintos sin editar a quienes los consumen.
- **Los servicios deberían compartirse.** Un pool de base de datos y un cliente HTTP por proceso, no uno por manejador.
- **Las dependencias deberían ser visibles.** Quien lee debería saber qué necesita una clase sin leer el cuerpo de cada método.
- **Las pruebas deberían estar aisladas.** Un registro global compartido por todas las pruebas es fácil de dejar sucio.
- **Las fallas deberían ser tempranas.** Descubrir un registro faltante a las 3 a.m. con el primer webhook de un tipo raro es peor que fallar al arrancar.

## Solución

Crea un objeto localizador con dos operaciones: registrar una implementación para una clave de servicio y obtener la implementación de una clave. Configúralo una vez al arrancar (el mismo lugar donde la [Inyección de dependencias](../inyección-de-dependencias/) construiría su grafo de objetos). Quienes consumen llaman a `get` cuando necesitan un servicio.

Los participantes son:

- **Interfaz del servicio**: aquello de lo que dependen quienes consumen, como `OrderRepository`.
- **Clave del servicio**: identifica un servicio. En TypeScript las interfaces no existen en tiempo de ejecución, así que las claves son tokens tipados (un `symbol` o un objeto que lleva un tipo fantasma).
- **Localizador de servicios**: el registro. Mapea claves a instancias o a fábricas, y puede guardar las instancias en caché.
- **Configurador**: el código de arranque que registra las implementaciones.
- **Consumidor**: el código que le pide servicios al localizador.

El artículo de Martin Fowler de 2004 plantea la elección con claridad. Tanto el Localizador de servicios como la Inyección de dependencias eliminan la dependencia de clases concretas; difieren en la dirección. Con la DI, la dependencia se empuja hacia la clase y la clase nunca menciona el mecanismo. Con un Localizador de servicios, la clase extrae la dependencia y debe conocer al localizador. Ambas son formas de desacoplamiento, pero solo la DI es una [Inversión de control](../inversión-de-control/) completa de la obtención de dependencias.

El localizador a menudo se hace accesible como un global ([Singleton](../singleton/) o estático), que es la fuente de la mayoría de sus problemas. Un localizador que se pasa de forma explícita a los pocos lugares que lo necesitan conserva la mayoría de los beneficios y menos de los costos.

## Estructura

```mermaid
classDiagram
    class ServiceLocator {
        -factories: Map
        -instances: Map
        +register(key, factory)
        +get(key) T
        +verify(keys)
    }
    class CarrierStatusHandler {
        +handle(event)
    }
    class OrderRepository {
        <<interface>>
    }
    class Notifier {
        <<interface>>
    }
    class Startup {
        +configure()
    }
    CarrierStatusHandler ..> ServiceLocator : get(Orders), get(Notify)
    Startup ..> ServiceLocator : register(...)
    ServiceLocator ..> OrderRepository : returns
    ServiceLocator ..> Notifier : returns
    OrderRepository <|.. PostgresOrderRepository
    Notifier <|.. SmsNotifier
```

Al arrancar, el configurador registra una fábrica para cada clave. Cuando el framework crea un `CarrierStatusHandler`, el manejador le pide al localizador los servicios que necesita. El localizador llama a la fábrica en el primer uso, guarda la instancia y la devuelve. El manejador depende de interfaces y del localizador, nunca de `PostgresOrderRepository` ni de `SmsNotifier`.

## Ejemplo

Un localizador tipado mantiene al compilador de tu lado. Una `ServiceKey<T>` lleva el tipo del servicio, así que `get` devuelve el tipo correcto sin conversiones en el lugar de la llamada.

```typescript
export class ServiceKey<T> {
  declare readonly _type: T; // phantom field: carries T at compile time only
  constructor(readonly name: string) {}
}

export class ServiceLocator {
  readonly #factories = new Map<ServiceKey<unknown>, () => unknown>();
  readonly #instances = new Map<ServiceKey<unknown>, unknown>();

  register<T>(key: ServiceKey<T>, factory: () => T): void {
    this.#factories.set(key, factory);
    this.#instances.delete(key);
  }

  get<T>(key: ServiceKey<T>): T {
    if (this.#instances.has(key)) return this.#instances.get(key) as T;
    const factory = this.#factories.get(key);
    if (!factory) throw new Error(`No service registered for ${key.name}`);
    const instance = factory() as T;
    this.#instances.set(key, instance);
    return instance;
  }

  // Fail at startup, not on the first request that needs a missing service.
  verify(keys: readonly ServiceKey<unknown>[]): void {
    const missing = keys.filter((k) => !this.#factories.has(k)).map((k) => k.name);
    if (missing.length) throw new Error(`Missing services: ${missing.join(", ")}`);
  }
}
```

Los contratos de servicio y sus claves viven juntos, en un módulo que quienes consumen pueden importar sin arrastrar ninguna implementación:

```typescript
export interface Order { id: string; customerPhone: string; status: "paid" | "shipped" | "delivered" }

export interface OrderRepository {
  find(id: string): Promise<Order | undefined>;
  updateStatus(id: string, status: Order["status"]): Promise<void>;
}

export interface Notifier {
  text(phone: string, message: string): Promise<void>;
}

export const Services = {
  orders: new ServiceKey<OrderRepository>("OrderRepository"),
  notifier: new ServiceKey<Notifier>("Notifier"),
} as const;

// One process-wide locator, configured at startup.
export const locator = new ServiceLocator();
```

El framework heredado sigue construyendo el manejador sin argumentos. Resuelve sus servicios en el constructor, no en lo profundo de los métodos, así que al menos sus dependencias están listadas en un lugar evidente:

```typescript
interface CarrierEvent { orderId: string; status: "in_transit" | "delivered" }

export class CarrierStatusHandler {
  readonly #orders = locator.get(Services.orders);
  readonly #notifier = locator.get(Services.notifier);

  async handle(event: CarrierEvent): Promise<void> {
    const order = await this.#orders.find(event.orderId);
    if (!order) return; // unknown order: ignore, carrier retries are noisy
    if (event.status === "delivered" && order.status !== "delivered") {
      await this.#orders.updateStatus(order.id, "delivered");
      await this.#notifier.text(order.customerPhone, `Order ${order.id} was delivered.`);
    }
  }
}
```

El arranque registra las implementaciones reales y verifica los registros antes de aceptar tráfico:

```typescript
import { PostgresOrderRepository } from "./infra/postgres-orders.js";
import { SmsNotifier } from "./infra/sms.js";
import { createPool } from "./infra/db.js";

const pool = await createPool(process.env.DATABASE_URL ?? "postgres://localhost/shop");
locator.register(Services.orders, () => new PostgresOrderRepository(pool));
locator.register(Services.notifier, () => new SmsNotifier(process.env.SMS_KEY ?? ""));
locator.verify(Object.values(Services));
```

Una prueba reemplaza los registros antes de crear el manejador. Esto funciona, pero fíjate en el costo: nada en la firma del manejador le dijo a la prueba qué servicios registrar, y hay que reiniciar el global para que la siguiente prueba no vea estos falsos.

```typescript
const texts: string[] = [];
locator.register(Services.orders, () => ({
  find: async (id) => ({ id, customerPhone: "+15550100", status: "shipped" }),
  updateStatus: async () => {},
}));
locator.register(Services.notifier, () => ({ text: async (_phone, msg) => void texts.push(msg) }));

await new CarrierStatusHandler().handle({ orderId: "o-42", status: "delivered" });
console.log(texts); // ["Order o-42 was delivered."]
```

La mejor jugada a largo plazo es convertir al localizador en la raíz de composición de una pequeña isla: deja que el framework cree un adaptador delgado que resuelva los servicios desde el localizador y se los pase a un `CarrierStatusService` por su constructor. Así la llamada al localizador vive en una frontera, y la lógica de abajo es código ordinario con inyección de dependencias.

## Cuándo usarlo

- Los objetos los crea un framework o un cargador que no puedes cambiar y que solo llama a constructores sin parámetros.
- Estás adaptando el desacoplamiento a una base de código heredada grande donde todavía no es viable pasar parámetros de constructor a través de cada capa. Un localizador es un paso intermedio razonable hacia la DI.
- Un anfitrión de plugins debe permitir que plugins escritos de forma independiente obtengan servicios del anfitrión (logging, configuración, almacenamiento) sin que el anfitrión conozca los constructores de los plugins.
- Un juego o una simulación necesita unos cuantos servicios realmente transversales (audio, entrada, logging) que casi todos los objetos usan, y la base de código ya favorece el acceso global; *Game Programming Patterns* de Robert Nystrom discute este caso.
- Necesitas intercambiar un servicio en tiempo de ejecución en todo el proceso (por ejemplo, reemplazar el audio por un [Objeto nulo](../objeto-nulo/) silencioso cuando se pierde el dispositivo).

## Cuándo no usarlo

- Controlas la construcción de los objetos. Usa [Inyección de dependencias](../inyección-de-dependencias/) por constructores; hace las dependencias visibles y verificables por el compilador.
- Estás escribiendo una biblioteca reutilizable. Una biblioteca que llama a un localizador global obliga a cada consumidor a configurar ese localizador; acepta las dependencias como parámetros.
- Ya tienes un contenedor de DI y te tienta llamar a `container.resolve()` desde las clases de la aplicación. Eso convierte el contenedor en un localizador y renuncia a los beneficios por los que lo adoptaste.
- Las pruebas se ejecutan en paralelo en el mismo proceso y comparten el localizador global; los registros de una prueba se filtrarán a otra.
- Necesitas encontrar servicios a través de una red. Eso es un [Registro de servicios](../registro-de-servicios/) con descubrimiento del lado del cliente o del servidor, no un localizador en proceso.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Funciona donde no puedes controlar los constructores | Las dependencias se ocultan en el cuerpo de los métodos; las firmas mienten sobre lo que una clase necesita |
| Quienes consumen dependen de interfaces, no de clases concretas | Cada consumidor ahora depende del localizador mismo |
| Fácil de introducir de forma incremental en código heredado | Los registros faltantes fallan en tiempo de ejecución, quizá mucho después del arranque |
| Las implementaciones se pueden intercambiar globalmente en tiempo de ejecución | El estado global mutable complica las pruebas y las ejecuciones de pruebas en paralelo |
| Las fábricas perezosas evitan construir servicios que no se usan | Reutilizarlo en otra aplicación requiere llevarse el localizador y su configuración |

La tensión central está entre el alcance y la honestidad. Un localizador puede llegar a cualquier objeto en cualquier lugar, incluidos objetos creados por código que no te pertenece, y ese alcance es la razón por la que sobrevive en frameworks y sistemas heredados. El precio es que las dependencias reales de una clase ya no se declaran en su interfaz, así que el compilador no puede verificarlas y quien lee no puede verlas. El argumento ampliamente citado de Mark Seemann de que el Localizador de servicios es un antipatrón descansa exactamente en este punto. Trata al localizador como una herramienta de frontera: úsalo donde la construcción no está en tus manos, resuelve una vez en esa frontera e inyecta de ahí hacia dentro.

## Notas de implementación

- **Usa claves tipadas.** Las claves de cadena con conversiones `as` en cada llamada invitan a errores de tecleo y tipos equivocados. Una `ServiceKey<T>` o un token basado en clases mantiene seguras en tipos las búsquedas.
- **Resuelve en el constructor, no en los métodos.** Extraer los servicios al inicio de la clase al menos documenta las dependencias en un solo lugar y falla en la construcción en lugar de a mitad de una operación.
- **Verifica al arrancar.** Comprueba que cada clave esperada esté registrada antes de atender tráfico.
- **Decide las vidas útiles de forma explícita.** El ejemplo guarda una instancia por clave. Si necesitas instancias por solicitud, registra una fábrica y documenta que `get` crea un objeto nuevo cada vez, o crea un localizador hijo con alcance por solicitud.
- **Ofrece un valor predeterminado seguro.** Nystrom recomienda registrar por omisión un [Objeto nulo](../objeto-nulo/) (por ejemplo, un servicio de audio silencioso) para que un proveedor faltante se degrade con elegancia en lugar de tumbar el programa. Hazlo solo con servicios donde «no hacer nada» sea realmente aceptable.
- **Reinicia en las pruebas.** Dale al localizador una forma de limpiar, o de tomar una instantánea y restaurar, los registros, y llámala en la limpieza de las pruebas. Mejor aún, pasa una instancia nueva del localizador al código bajo prueba.
- **No escondas el localizador detrás de más globales.** Un `Locator.instance` estático más un `Locator.get` estático hacen más difícil el reemplazo. Pasar el localizador a los pocos lugares que lo necesitan es una mejora barata.

## Usos conocidos

- Las aplicaciones Java EE usaban tradicionalmente búsquedas JNDI (Java Naming and Directory Interface) para obtener fuentes de datos y enterprise beans; el libro *Core J2EE Patterns* documenta el Service Locator como un envoltorio de esas búsquedas.
- En .NET, `IServiceProvider.GetService` es una interfaz de localizador; las guías de inyección de dependencias de Microsoft desaconsejan usarla como localizador de servicios en el código de la aplicación.
- `Context.getSystemService` de Android devuelve servicios de la plataforma, como el administrador de ubicación o de notificaciones, por nombre.
- `Injector.get` de Angular se puede usar como localizador, aunque el código de Angular normalmente prefiere la inyección por constructor o la función `inject()`.
- Los motores de juegos suelen exponer servicios del motor (audio, entrada, física) mediante acceso global al estilo de un localizador, como describe *Game Programming Patterns*.

## Patrones relacionados

- [Inyección de dependencias](../inyección-de-dependencias/): la alternativa principal; las dependencias se empujan hacia dentro en lugar de jalarse hacia fuera, así que siguen siendo visibles.
- [Inversión de control](../inversión-de-control/): el principio más amplio; un localizador invierte la elección de la implementación pero no el acto de obtenerla.
- [Registro](../registro/): el patrón empresarial de Fowler para un objeto bien conocido que encuentra otros objetos; un Localizador de servicios es un registro especializado en servicios.
- [Singleton](../singleton/): los localizadores a menudo se implementan como singletons y heredan sus problemas de estado global.
- [Objeto nulo](../objeto-nulo/): un registro predeterminado razonable para que un servicio faltante no haga nada en lugar de fallar.
- [Registro de servicios](../registro-de-servicios/): el primo distribuido que mapea nombres de servicios a direcciones de red.
- [Plugin](../plugin/): los plugins a menudo obtienen los servicios del anfitrión mediante un localizador que se les entrega al cargarlos.
- [Doble de prueba](../doble-de-prueba/): los falsos que registras en el localizador durante las pruebas.

## Referencias y lecturas adicionales

- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», martinfowler.com, 2004. La comparación estándar entre Service Locator y Dependency Injection. <https://martinfowler.com/articles/injection.html>
- Deepak Alur, John Crupi y Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2.ª edición, Prentice Hall, 2003. Contiene el patrón Service Locator para búsquedas JNDI.
- Mark Seemann, «Service Locator is an Anti-Pattern», blog.ploeh.dk, 2010. <https://blog.ploeh.dk/2010/02/03/ServiceLocatorisanAnti-Pattern/>
- Mark Seemann y Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. Trata el Service Locator en su capítulo de antipatrones. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, «Service Locator». <https://gameprogrammingpatterns.com/service-locator.html>
- Microsoft, «Dependency injection guidelines», Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/guidelines>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Registry». <https://martinfowler.com/eaaCatalog/registry.html>
- Wikipedia, «Service locator pattern». <https://en.wikipedia.org/wiki/Service_locator_pattern>
