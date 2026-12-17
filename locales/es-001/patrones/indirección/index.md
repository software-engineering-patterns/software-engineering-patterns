---
title: Indirección
slug: indirección
category: grasp
kind: pattern
summary: Pon un objeto intermedio entre dos componentes para que colaboren sin depender directamente uno del otro.
aliases:
  - Nivel de indirección
  - Indirection
  - Level of Indirection
tags:
  - grasp
  - responsibility-assignment
  - coupling
  - object-oriented-design
related:
  - bajo-acoplamiento
  - fabricación-pura
  - variaciones-protegidas
  - adaptador
  - mediador
  - fachada
  - intermediario-innecesario
  - principio-de-inversión-de-dependencias
---
# Indirección

## Resumen

La Indirección asigna una responsabilidad a un objeto intermedio cuyo trabajo es estar entre otros dos componentes, para que ninguno dependa directamente del otro. En lugar de que el servicio de pedidos llame al kit de desarrollo de software (SDK) de un proveedor de SMS, llama a un notificador, y el notificador llama al proveedor. El intermediario absorbe el cambio, y el costo es un salto más que leer.

## También conocido como

Nivel de indirección (Level of Indirection). La idea es mucho más antigua que [GRASP](https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)), el conjunto de patrones de asignación de responsabilidades de Craig Larman. Butler Lampson, en su conferencia del Premio Turing, le atribuyó a [David Wheeler](https://en.wikipedia.org/wiki/David_Wheeler_(computer_scientist)) el comentario "Any problem in computer science can be solved with another level of indirection" ("Cualquier problema en ciencias de la computación se puede resolver con otro nivel de indirección"; fuentes anteriores se lo atribuyen a Roger Needham). Hoy se conoce como el [teorema fundamental de la ingeniería de software](https://en.wikipedia.org/wiki/Fundamental_theorem_of_software_engineering), y suele viajar con un corolario humorístico: "excepto el problema de tener demasiados niveles de indirección".

## Intención

Desacoplar los componentes que necesitan colaborar dirigiendo su interacción a través de un intermediario, para que un cambio de un lado (un proveedor nuevo, un protocolo nuevo, una fuente de datos nueva) no se propague al otro.

## Problema

Una tienda en línea les envía mensajes a sus clientes: confirmaciones de pedidos, actualizaciones de envío, restablecimientos de contraseña, alertas de nuevo en existencia. Cada funcionalidad la construyó un equipo distinto, y cada equipo llamó directamente a los proveedores de mensajería. El módulo de pago importa el SDK del proveedor de correo. El módulo de envíos importa el SDK del proveedor de SMS y, para los clientes que lo aceptaron, el SDK de notificaciones push. El módulo de cuentas tiene su propio código de correo con un bucle de reintentos ligeramente distinto.

Luego pasan tres cosas en un trimestre. El área legal exige que cada mensaje respete una sola lista central de bajas. El proveedor de SMS sube sus precios, y el negocio quiere cambiar de proveedor en dos países. Soporte pide un registro de cada mensaje enviado a un cliente. Cada cambio ahora toca cada módulo que envía mensajes. Los tipos del proveedor (`SendMessageRequest`, sus códigos de error, sus encabezados de límite de tasa) están repartidos por el código de negocio. Nadie puede decir con certeza cuántos lugares envían SMS, porque la única forma de averiguarlo es buscar en el código el nombre del paquete del proveedor.

Los módulos están acoplados directamente a los proveedores. Nada entre ellos puede absorber una política, un cambio de proveedor o una auditoría.

## Contexto y fuerzas

- **Los clientes quieren expresar la intención, no la mecánica.** "Avísale a este cliente que su pedido se envió" es lo que les importa al pago y a los envíos. Qué proveedor, qué canal y qué política de reintentos usan es asunto de alguien más.
- **Los proveedores cambian con su propio calendario.** Los proveedores suben precios, deprecan API y se caen. Los servicios internos se reescriben.
- **La política transversal necesita un lugar donde vivir.** Las bajas, los horarios de silencio, la auditoría y la limitación de tasa aplican a cada mensaje. Si cada cliente llama directamente al proveedor, cada cliente debe implementarlas.
- **Las conexiones de muchos a muchos se multiplican.** Con cinco emisores y tres canales, las llamadas directas crean hasta quince acoplamientos. Un intermediario los convierte en ocho.
- **Cada salto cuesta algo.** Cada capa agrega código que leer, un lugar para errores, posible latencia y un nombre que quienes leen deben aprender.
- **Las llamadas directas son más fáciles de seguir.** "Ir a la definición" sobre una llamada directa cae en el código que se ejecuta.

## Solución

Asigna la responsabilidad de mediar entre los componentes a un objeto intermedio. Los clientes dependen del intermediario. El intermediario depende de los proveedores o, mejor, de interfaces que los proveedores implementan. Ahora el acoplamiento que antes estaba repartido entre cada par de componentes queda concentrado en un solo lugar, donde puedes cambiarlo una vez.

Larman lista la Indirección como uno de los patrones GRASP y le da el problema "¿dónde asignar una responsabilidad para evitar el acoplamiento directo entre dos (o más) cosas?". Su respuesta es darle esa responsabilidad a un objeto intermedio. El intermediario a menudo es una [Fabricación pura](../fabricación-pura/), una clase inventada para ese propósito (un `Notifier` no es nada que un cliente reconocería), pero también puede ser un objeto de dominio que naturalmente está en medio.

Los participantes son:

- **Clientes**: los componentes que necesitan un servicio, como `CheckoutService` y `ShippingService`.
- **Intermediario**: el objeto con el que hablan, como `Notifier`. Es dueño del enrutamiento, la política y la traducción.
- **Proveedores**: los componentes que hacen el trabajo, como una pasarela de correo o de SMS. Idealmente están detrás de interfaces pequeñas que define el intermediario.

La Indirección es un mecanismo general, y varios patrones del catálogo son formas específicas de ella:

- El [Adaptador](../adaptador/) es indirección que traduce una interfaz en otra.
- La [Fachada](../fachada/) es indirección que simplifica el acceso a todo un subsistema.
- El [Mediador](../mediador/) es indirección que coordina a muchos pares para que no se refieran unos a otros.
- El [Proxy](../proxy/) es indirección que controla el acceso a un objeto con la misma interfaz.
- La [inyección de dependencias](../inyección-de-dependencias/) y el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/) agregan indirección a nivel de tipos: el código de alto nivel depende de una interfaz en lugar de una clase concreta.

Lo que separa la Indirección de las [Variaciones protegidas](../variaciones-protegidas/) es el propósito frente al medio. Las Variaciones protegidas son la meta: evitar que un cambio previsto dañe al resto del sistema. La Indirección es una de las principales formas de alcanzarla. Puedes agregar indirección sin proteger nada (un envoltorio que solo reenvía), y puedes proteger variaciones sin un objeto intermediario (datos de configuración, un protocolo estable).

## Estructura

```mermaid
classDiagram
    class CheckoutService
    class ShippingService
    class Notifier {
        +notify(customerId, message) Promise~DeliveryResult[]~
    }
    class Channel {
        <<interface>>
        +kind ChannelKind
        +send(address, message) Promise~void~
    }
    class EmailChannel
    class SmsChannel
    class PreferencesStore {
        <<interface>>
        +forCustomer(customerId) Promise~Preferences~
    }
    CheckoutService --> Notifier
    ShippingService --> Notifier
    Notifier --> Channel : routes to
    Notifier --> PreferencesStore : checks opt-outs
    Channel <|.. EmailChannel
    Channel <|.. SmsChannel
```

Los clientes solo conocen `Notifier`. El notificador busca las preferencias del cliente, aplica la política y dirige el mensaje a cada canal permitido. Los canales son pequeños adaptadores alrededor de los SDK de los proveedores. Cambiar de proveedor de SMS significa escribir una nueva implementación de `SmsChannel` y cambiar una línea del cableado. Agregar auditoría significa editar el notificador. Ninguno de los dos cambios llega al pago ni a los envíos.

## Ejemplo

El intermediario define las formas que necesita de los proveedores, así que los tipos de los proveedores nunca se filtran hacia arriba:

```typescript
type ChannelKind = "email" | "sms" | "push";

interface OutboundMessage {
  template: "order-confirmed" | "order-shipped" | "password-reset" | "back-in-stock";
  subject: string;
  body: string;
  transactional: boolean; // transactional messages ignore marketing opt-outs
}

interface Preferences {
  addresses: Partial<Record<ChannelKind, string>>;
  optedOut: ReadonlySet<ChannelKind>;
}

interface PreferencesStore {
  forCustomer(customerId: string): Promise<Preferences>;
}

interface Channel {
  readonly kind: ChannelKind;
  send(address: string, message: OutboundMessage): Promise<void>;
}

interface DeliveryResult { channel: ChannelKind; ok: boolean; error?: string }
```

El notificador es donde viven la política y el enrutamiento. Es el único lugar que sabe qué canales existen:

```typescript
class Notifier {
  readonly #channels: ReadonlyMap<ChannelKind, Channel>;

  constructor(
    channels: readonly Channel[],
    private readonly preferences: PreferencesStore,
    private readonly audit: (entry: { customerId: string; template: string; results: DeliveryResult[] }) => void,
  ) {
    this.#channels = new Map(channels.map((c) => [c.kind, c]));
  }

  async notify(customerId: string, message: OutboundMessage): Promise<DeliveryResult[]> {
    const prefs = await this.preferences.forCustomer(customerId);
    const targets = [...this.#channels.values()].filter((c) => {
      const address = prefs.addresses[c.kind];
      if (!address) return false;
      return message.transactional || !prefs.optedOut.has(c.kind);
    });

    const results = await Promise.all(
      targets.map(async (channel): Promise<DeliveryResult> => {
        try {
          await channel.send(prefs.addresses[channel.kind]!, message);
          return { channel: channel.kind, ok: true };
        } catch (err) {
          return { channel: channel.kind, ok: false, error: err instanceof Error ? err.message : String(err) };
        }
      }),
    );

    this.audit({ customerId, template: message.template, results });
    return results;
  }
}
```

Cada canal es un adaptador pequeño. Este envuelve la API HTTP de un proveedor; cambiar de proveedor significa escribir otra clase con el mismo `kind`:

```typescript
class HttpSmsChannel implements Channel {
  readonly kind = "sms";
  constructor(private readonly baseUrl: string, private readonly apiKey: string, private readonly sender: string) {}

  async send(address: string, message: OutboundMessage): Promise<void> {
    const response = await fetch(new URL("/v1/messages", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ from: this.sender, to: address, text: message.body }),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`SMS vendor returned ${response.status}`);
  }
}

class ConsoleEmailChannel implements Channel {
  readonly kind = "email";
  async send(address: string, message: OutboundMessage): Promise<void> {
    console.log(`[email to ${address}] ${message.subject}`);
  }
}
```

Los clientes ahora declaran la intención y nada más:

```typescript
class ShippingService {
  constructor(private readonly notifier: Notifier) {}

  async markShipped(orderId: string, customerId: string, trackingUrl: string): Promise<void> {
    // ...update shipment state...
    await this.notifier.notify(customerId, {
      template: "order-shipped",
      subject: `Order ${orderId} is on its way`,
      body: `Track your parcel: ${trackingUrl}`,
      transactional: true,
    });
  }
}

const preferences: PreferencesStore = {
  forCustomer: async () => ({ addresses: { email: "sam@example.com", sms: "+15555550123" }, optedOut: new Set(["sms"]) }),
};

const notifier = new Notifier(
  [new ConsoleEmailChannel(), new HttpSmsChannel("https://sms.vendor.example", "key-from-config", "ShopCo")],
  preferences,
  (entry) => console.log("audit", JSON.stringify(entry)),
);

await new ShippingService(notifier).markShipped("ord-1001", "cust-7", "https://track.example/abc");
```

Cada requisito del problema ahora cae en una sola clase. La lista central de bajas es el `PreferencesStore`. El cambio de proveedor es un `Channel` nuevo. El registro para soporte es el callback `audit`. Los envíos y el pago no cambiaron.

## Cuándo usarlo

- Varios clientes hablan con el mismo sistema externo, y quieres un solo lugar que cambiar cuando ese sistema cambie.
- Una política (consentimiento, cuotas, auditoría, reintentos, tiempos de espera) debe aplicarse de manera uniforme a cada llamada de cierto tipo.
- Los clientes y los proveedores forman una red de muchos a muchos, y un intermediario reduciría el número de conexiones.
- La interfaz de un proveedor es incómoda, inestable o ajena a tu dominio, y quieres traducirla una sola vez.
- Necesitas una costura para las pruebas: el intermediario o las interfaces de sus proveedores se pueden reemplazar con falsos.
- Esperas reemplazar un proveedor (un vendedor, una base de datos, un servicio interno) durante la vida del código.

## Cuándo no usarlo

- El intermediario reenviaría las llamadas sin cambios. Un envoltorio sin política, traducción ni enrutamiento es un [Intermediario innecesario](../intermediario-innecesario/); quítalo con [Eliminar intermediario](../eliminar-intermediario/).
- Hay un cliente y un proveedor, ambos bajo tu control, y ninguna señal de que alguno vaya a cambiar. Una llamada directa es más simple, y puedes introducir la indirección después, cuando aparezca el cambio.
- La latencia o las asignaciones de memoria en una ruta crítica importan más que la flexibilidad, y el salto se puede medir. Una llamada virtual es barata, pero un proxy de red o una frontera de serialización no lo son.
- Estás agregando capas "por flexibilidad" sin ningún cambio específico en mente. Eso es [Generalidad especulativa](../generalidad-especulativa/), y hace pagar a cada futuro lector.
- La indirección ocultaría fallas que el cliente debe manejar. Un intermediario que se traga los errores para mantener limpia su interfaz convierte los problemas visibles en silenciosos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes y los proveedores cambian de forma independiente | Un objeto más que nombrar, encontrar y entender |
| La política transversal vive en un solo lugar | Seguir una llamada significa saltar entre capas; "ir a la definición" puede caer en una interfaz |
| Los acoplamientos de muchos a muchos se reducen a muchos a uno y uno a muchos | El intermediario puede volverse un cuello de botella o un [Objeto dios](../objeto-dios/) si absorbe trabajo sin relación |
| Una costura natural para los dobles de prueba y la sustitución | Cada capa puede agregar latencia, sobre todo a través de fronteras entre procesos |
| Los tipos y las peculiaridades de los proveedores se quedan fuera del código de negocio | Las interfaces de intermediario mal elegidas filtran de todos modos detalles del proveedor, con costo y sin beneficio |

La tensión central está entre el desacoplamiento y lo directo. Cada nivel de indirección te compra un lugar para absorber el cambio y te cobra en legibilidad y a veces en rendimiento. Las capas se pagan solas cuando contienen decisiones reales: enrutamiento, traducción, política o una interfaz estable sobre una inestable. Son puro costo cuando solo reenvían. Un buen hábito es preguntar qué cambiaría si borraras el intermediario. Si la respuesta es "nada más que las sentencias de importación", bórralo.

## Notas de implementación

- **Deja que el intermediario sea dueño de sus interfaces.** El `Channel` de arriba lo definen las necesidades del notificador, no ningún proveedor. Ese es el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): el módulo de alto nivel es dueño de la abstracción y los módulos de bajo nivel la implementan.
- **Mantén una responsabilidad por intermediario.** Un notificador que también formatea facturas y administra sesiones es un objeto dios con el nombre de un intermediario. Usa la [Alta cohesión](../alta-cohesión/) como verificación.
- **No filtres los tipos del proveedor a través del intermediario.** Si los clientes deben importar los códigos de error del proveedor para manejar las fallas del notificador, el acoplamiento sigue ahí. Traduce los errores a tus propios tipos.
- **Decide a propósito entre síncrono y asíncrono.** Un objeto en el mismo proceso es la forma más ligera. Una cola entre el cliente y el proveedor es una indirección más fuerte (desacoplamiento en el tiempo además de en los tipos) con un comportamiento ante fallas muy distinto.
- **Cuenta las capas.** De controlador a servicio a manager a pasarela a cliente a SDK son seis saltos para una llamada HTTP. Cada uno debería tener una razón que puedas enunciar.
- **Prueba en el intermediario.** La mayor parte de la lógica interesante (enrutamiento, política) vive ahí, así que pruébala con proveedores falsos, y dale a cada adaptador de proveedor su propia prueba de contrato acotada.

## Usos conocidos

- Los sistemas operativos usan la [memoria virtual](https://en.wikipedia.org/wiki/Virtual_memory): los programas usan direcciones virtuales y la tabla de páginas las mapea a la memoria física, así que el sistema operativo puede mover, compartir e intercambiar páginas sin que los programas lo noten.
- El Domain Name System agrega indirección entre los nombres de los servicios y las direcciones IP, para que los servidores puedan moverse sin que los clientes cambien.
- Las API de acceso a bases de datos como [Java Database Connectivity](https://en.wikipedia.org/wiki/Java_Database_Connectivity) (JDBC) y ODBC ponen una interfaz de driver entre las aplicaciones y los productos de bases de datos.
- Los propios ejemplos de Larman incluyen un `TaxCalculatorAdapter` que está entre un sistema de punto de venta y productos externos de cálculo de impuestos.
- Los brokers de mensajes como RabbitMQ y Apache Kafka ponen un canal entre los productores y los consumidores, lo que los desacopla en identidad y en tiempo.

## Patrones relacionados

- [Bajo acoplamiento](../bajo-acoplamiento/): la meta a la que normalmente sirve la Indirección; un intermediario reduce el número y la fuerza de las dependencias directas.
- [Fabricación pura](../fabricación-pura/): el intermediario a menudo es una clase inventada; la Fabricación pura explica por qué es aceptable inventarla.
- [Variaciones protegidas](../variaciones-protegidas/): el principio más amplio; la Indirección es uno de sus mecanismos más comunes.
- [Adaptador](../adaptador/): indirección cuyo trabajo es traducir una interfaz en otra.
- [Mediador](../mediador/): indirección que coordina a muchos pares para que nunca se refieran unos a otros.
- [Fachada](../fachada/): indirección que ofrece un solo punto de entrada simple a un subsistema.
- [Intermediario innecesario](../intermediario-innecesario/): el code smell de la indirección que no hace nada más que reenviar.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): indirección mediante abstracciones que le pertenecen al módulo de alto nivel.

## Referencias y lecturas adicionales

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3.ª edición, Prentice Hall, 2004. El capítulo "GRASP: More Objects with Responsibilities" presenta la Indirección junto con la Fabricación pura, el Polimorfismo y las Variaciones protegidas.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Adapter, Bridge, Facade, Mediator y Proxy son todos formas especializadas de indirección.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. "Middle Man", "Hide Delegate" y "Remove Middle Man" describen cuándo la indirección ayuda y cuándo daña. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Gateway", en el Catalog of Patterns of Enterprise Application Architecture. Un objeto que encapsula el acceso a un sistema externo. <https://martinfowler.com/eaaCatalog/gateway.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. El Principio de inversión de dependencias y su uso de abstracciones como intermediarios.
- Butler W. Lampson, "Principles for Computer System Design", conferencia del Premio Turing de 1992, impartida en 1993. Le atribuye a David Wheeler el comentario sobre la indirección. <https://bwlampson.site/Slides/TuringLecture.htm>
- Wikipedia, "Indirection". <https://en.wikipedia.org/wiki/Indirection>
- Wikipedia, "GRASP (object-oriented design)". <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
