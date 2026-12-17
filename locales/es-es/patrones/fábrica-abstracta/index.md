---
title: Fábrica abstracta
slug: fábrica-abstracta
category: object-oriented-design
kind: pattern
summary: Proporciona una interfaz para crear toda una familia de objetos relacionados, de modo que el código cliente obtenga un conjunto compatible sin nombrar ninguna clase concreta.
aliases:
  - Kit
  - Abstract Factory
tags:
  - gof
  - creational
  - polymorphism
  - dependency-inversion
related:
  - método-de-fábrica
  - constructor
  - prototipo
  - singleton
  - puente
  - inyección-de-dependencias
  - plugin
  - principio-de-inversión-de-dependencias
---
# Fábrica abstracta

## Resumen

La Fábrica abstracta le da al código cliente un objeto cuyo trabajo es crear una familia de productos relacionados: una conexión y un comando compatible, un botón y una barra de desplazamiento compatible, un cliente de cobros y un verificador de webhooks compatible. El cliente le pide cada producto a la fábrica a través de una interfaz y nunca nombra una clase concreta. Si cambias la fábrica, cambias toda la familia de una sola vez, con la garantía de que las piezas encajan entre sí.

## También conocido como

Kit. El libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) (a menudo llamado el libro de la Banda de los Cuatro, o GoF) da Kit como alias, por las clases «WidgetKit» del toolkit InterViews que lo inspiraron.

## Intención

Proporcionar una interfaz para crear familias de objetos relacionados o dependientes sin especificar sus clases concretas. El énfasis está en la palabra «familias»: una fábrica, varios productos y una regla de que nunca se mezclan productos de familias distintas.

## Problema

Supón que administras el servicio de pagos de un marketplace. Empezaste con un proveedor de pagos. Ahora finanzas quiere un segundo proveedor para clientes europeos, y la suite de pruebas necesita un proveedor falso que nunca toque la red. Cada proveedor aporta tres cosas que tu código usa: un cliente que captura cobros, un cliente que emite reembolsos y un verificador que revisa la firma de los webhooks entrantes.

Esos tres objetos no son independientes. Comparten credenciales, una versión de API y una URL base. Un reembolso emitido a través del proveedor B para un cobro capturado por el proveedor A falla en el mejor de los casos y te cuesta un ticket de soporte en el peor. Un webhook del proveedor A verificado con el esquema de firma del proveedor B se rechaza, así que los pedidos se quedan sin pagar.

La primera versión del código elige cada pieza por separado:

```typescript
const charges = region === "eu" ? new ContosoChargeClient(cfg) : new NorthwindChargeClient(cfg);
// ...200 lines later, in another file
const refunds = provider === "contoso" ? new ContosoRefundClient(cfg) : new NorthwindRefundClient(cfg);
// ...and in the webhook handler
const verifier = process.env.PAYMENTS === "contoso" ? new ContosoVerifier(secret) : new NorthwindVerifier(secret);
```

Tres condicionales, tres banderas distintas y nada que les impida contradecirse. Agregar el proveedor falso significa encontrar cada uno de ellos. Agregar un tercer proveedor real significa hacerlo otra vez. Eso es [Cirugía de escopeta](../cirugía-de-escopeta/), y el error que provoca (un par que no coincide) solo aparece en producción.

## Contexto y fuerzas

- **Los productos vienen en familias.** Algunos objetos solo funcionan bien con sus hermanos, y el sistema nunca debe combinar miembros de familias distintas.
- **La familia se elige una vez.** La configuración, el inquilino, la región o el arnés de pruebas deciden la familia al arrancar o por solicitud; al resto del código no debería importarle.
- **El código cliente debe depender de abstracciones.** La lógica de negocio debe hablar con «un cliente de reembolsos», no con «el cliente de reembolsos de Contoso», en línea con el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/).
- **Llegan familias nuevas con más frecuencia que tipos de producto nuevos.** Agregar un proveedor es común. Agregar un cuarto tipo de objeto que todo proveedor deba suministrar es raro.
- **Los detalles de construcción son engorrosos.** Cada familia necesita sus propias credenciales, URL y configuración, y quieres ese conocimiento en un solo lugar.
- **Toda interfaz tiene un precio.** Una interfaz de fábrica más una fábrica concreta por familia es código real que hay que mantener.

## Solución

Declara una interfaz de fábrica abstracta con un método de creación por cada tipo de producto. Escribe una fábrica concreta por familia; cada una crea solo los productos de su familia, construidos con la configuración compartida de esa familia. El cliente recibe una fábrica (normalmente a través de su constructor) y le pide productos, viendo solo las interfaces de los productos.

Los participantes son:

- **Fábrica abstracta**: declara los métodos de creación, por ejemplo `PaymentProviderFactory` con `createChargeClient()`, `createRefundClient()` y `createWebhookVerifier()`.
- **Fábricas concretas**: una por familia, como `NorthwindFactory`, `ContosoFactory` y `FakePaymentsFactory`.
- **Productos abstractos**: una interfaz por tipo de producto, como `ChargeClient`.
- **Productos concretos**: las implementaciones específicas de cada familia.
- **Cliente**: código que usa solo la fábrica abstracta y los productos abstractos.

Cada método de creación de una fábrica abstracta suele ser un [Método de fábrica](../método-de-fábrica/). La diferencia es de escala y de intención: un método de fábrica crea un producto y una subclase lo sobrescribe, mientras que una fábrica abstracta es un objeto que pasas de un lado a otro y que crea un conjunto coordinado. Todo el diseño descansa en el [polimorfismo](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)): el cliente llama a `createRefundClient()`, y la fábrica que tiene decide qué clase responde.

## Estructura

```mermaid
classDiagram
    class PaymentProviderFactory {
        <<interface>>
        +createChargeClient() ChargeClient
        +createRefundClient() RefundClient
        +createWebhookVerifier() WebhookVerifier
    }
    class NorthwindFactory
    class ContosoFactory
    class ChargeClient {
        <<interface>>
        +capture(req) Promise~ChargeResult~
    }
    class RefundClient {
        <<interface>>
        +refund(chargeId, amount) Promise~RefundResult~
    }
    class WebhookVerifier {
        <<interface>>
        +verify(body, signature) boolean
    }
    class PaymentService
    PaymentProviderFactory <|.. NorthwindFactory
    PaymentProviderFactory <|.. ContosoFactory
    NorthwindFactory ..> NorthwindChargeClient : creates
    NorthwindFactory ..> NorthwindRefundClient : creates
    ContosoFactory ..> ContosoChargeClient : creates
    ContosoFactory ..> ContosoRefundClient : creates
    ChargeClient <|.. NorthwindChargeClient
    ChargeClient <|.. ContosoChargeClient
    RefundClient <|.. NorthwindRefundClient
    RefundClient <|.. ContosoRefundClient
    PaymentService --> PaymentProviderFactory : uses
    PaymentService --> ChargeClient
    PaymentService --> RefundClient
```

`PaymentService` tiene una `PaymentProviderFactory` y depende de las tres interfaces de producto. Cada fábrica concreta crea los productos de su propia familia (los verificadores se omiten del diagrama por espacio). Como una fábrica concreta solo puede crear sus propios productos, no es posible construir un par mezclado a través de la fábrica. Agregar un proveedor significa una fábrica concreta nueva y sus productos; nada cambia del lado del cliente.

## Ejemplo

Las interfaces de producto describen lo que el servicio necesita, no qué aspecto tiene la API de algún proveedor.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface ChargeRequest { orderId: string; amountCents: number; currency: string; cardToken: string }
interface ChargeResult { chargeId: string; status: "captured" | "declined" }
interface RefundResult { refundId: string; status: "pending" | "succeeded" }

interface ChargeClient { capture(req: ChargeRequest): Promise<ChargeResult> }
interface RefundClient { refund(chargeId: string, amountCents: number): Promise<RefundResult> }
interface WebhookVerifier { verify(rawBody: string, signature: string): boolean }

interface PaymentProviderFactory {
  readonly provider: string;
  createChargeClient(): ChargeClient;
  createRefundClient(): RefundClient;
  createWebhookVerifier(): WebhookVerifier;
}
```

Una familia concreta. La fábrica es dueña de la configuración compartida, así que los tres productos no pueden discrepar sobre la URL base, la versión de API o las claves.

```typescript
interface NorthwindConfig { baseUrl: string; apiKey: string; webhookSecret: string }

class NorthwindFactory implements PaymentProviderFactory {
  readonly provider = "northwind";
  constructor(private readonly cfg: NorthwindConfig) {}

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(new URL(path, this.cfg.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.cfg.apiKey}`, "nw-version": "2024-06" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) throw new Error(`northwind ${path} failed: ${res.status}`);
    return (await res.json()) as T;
  }

  createChargeClient(): ChargeClient {
    return {
      capture: async (req) => {
        const r = await this.post<{ id: string; state: string }>("/charges", {
          reference: req.orderId, amount: req.amountCents, currency: req.currency, source: req.cardToken,
        });
        return { chargeId: r.id, status: r.state === "succeeded" ? "captured" : "declined" };
      },
    };
  }

  createRefundClient(): RefundClient {
    return {
      refund: async (chargeId, amountCents) => {
        const r = await this.post<{ id: string; state: string }>("/refunds", { charge: chargeId, amount: amountCents });
        return { refundId: r.id, status: r.state === "succeeded" ? "succeeded" : "pending" };
      },
    };
  }

  createWebhookVerifier(): WebhookVerifier {
    const secret = this.cfg.webhookSecret;
    return {
      verify(rawBody, signature) {
        const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
        return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
      },
    };
  }
}
```

Una segunda familia para pruebas. Registra las llamadas en memoria, lo que la hace tan útil como cualquier fábrica de producción:

```typescript
class FakePaymentsFactory implements PaymentProviderFactory {
  readonly provider = "fake";
  readonly captured: ChargeRequest[] = [];
  readonly refunded: Array<{ chargeId: string; amountCents: number }> = [];

  createChargeClient(): ChargeClient {
    return {
      capture: async (req) => {
        this.captured.push(req);
        return { chargeId: `ch_${this.captured.length}`, status: req.cardToken === "tok_declined" ? "declined" : "captured" };
      },
    };
  }
  createRefundClient(): RefundClient {
    return { refund: async (chargeId, amountCents) => { this.refunded.push({ chargeId, amountCents }); return { refundId: "re_1", status: "succeeded" }; } };
  }
  createWebhookVerifier(): WebhookVerifier {
    return { verify: (_body, signature) => signature === "valid" };
  }
}
```

El cliente solo ve la fábrica abstracta. Pide sus productos una vez y los conserva:

```typescript
class PaymentService {
  private readonly charges: ChargeClient;
  private readonly refunds: RefundClient;

  constructor(private readonly payments: PaymentProviderFactory) {
    this.charges = payments.createChargeClient();
    this.refunds = payments.createRefundClient();
  }

  async pay(orderId: string, amountCents: number, cardToken: string): Promise<ChargeResult> {
    return this.charges.capture({ orderId, amountCents, currency: "USD", cardToken });
  }

  async cancel(chargeId: string, amountCents: number): Promise<RefundResult> {
    return this.refunds.refund(chargeId, amountCents);
  }
}

// Composition root: the only place that knows which family is in use.
function paymentsFor(env: Record<string, string | undefined>): PaymentProviderFactory {
  switch (env.PAYMENTS_PROVIDER) {
    case "northwind":
      return new NorthwindFactory({ baseUrl: env.NW_URL!, apiKey: env.NW_KEY!, webhookSecret: env.NW_WEBHOOK_SECRET! });
    case "fake":
      return new FakePaymentsFactory();
    default:
      throw new Error(`Unknown payments provider: ${env.PAYMENTS_PROVIDER}`);
  }
}

const fake = new FakePaymentsFactory();
const service = new PaymentService(fake);
const charge = await service.pay("ord_1042", 2_599, "tok_visa");
await service.cancel(charge.chargeId, 2_599);
console.log(fake.captured.length, fake.refunded); // 1 [ { chargeId: 'ch_1', amountCents: 2599 } ]
```

Observa lo que falta en `PaymentService`: ningún nombre de proveedor, ninguna URL, ningún condicional. El `switch` en `paymentsFor` es el único lugar donde la configuración se convierte en una familia, y es justo donde un contenedor de [Inyección de dependencias](../inyección-de-dependencias/) haría el mismo trabajo.

## Cuándo usarlo

- Varios objetos deben usarse juntos y vienen en conjuntos intercambiables: controladores de bases de datos (conexión, comando, parámetro), proveedores de nube (almacenamiento, cola, secretos), temas o plataformas de interfaz (botón, menú, diálogo).
- Necesitas cambiar todo el conjunto según la configuración, el inquilino, la región o la plataforma, y una combinación que no coincide sería un error.
- Quieres una familia falsa o en memoria para pruebas que pueda reemplazar a la real en una sola línea.
- Publicas una biblioteca y quieres que los usuarios aporten su propia familia de implementaciones como un [Plugin](../plugin/).
- Los tipos de producto son estables mientras la lista de familias crece.

## Cuándo no usarlo

- Solo creas un tipo de objeto. Basta con un [Método de fábrica](../método-de-fábrica/), una función simple o la inyección por constructor.
- Solo hay una familia y no hay una segunda realista. La interfaz es [Generalidad especulativa](../generalidad-especulativa/).
- En realidad los productos no dependen entre sí. Si cualquier cliente de cobros funciona con cualquier cliente de reembolsos, inyéctalos por separado y omite la fábrica coordinadora.
- El conjunto de tipos de producto cambia a menudo. Cada tipo nuevo implica un método nuevo en la interfaz y una implementación en cada fábrica concreta.
- La familia queda fija en tiempo de compilación y una importación de módulo o un alias del empaquetador ya elige la implementación correcta.
- Necesitas construir un objeto complejo paso a paso. Eso es [Constructor](../constructor/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Garantiza que los productos de una familia se usen juntos | Agregar un tipo de producto nuevo toca la interfaz y cada fábrica concreta |
| Los clientes dependen solo de interfaces, no de clases concretas | Más tipos: una fábrica por familia más una clase por producto y por familia |
| Cambiar toda una familia es un cambio de una línea en la raíz de composición | La indirección oculta qué clase concreta se ejecuta, lo que hace más lenta la depuración |
| La configuración específica de cada familia vive en un solo lugar | Las fábricas pueden crecer hasta volverse cajones de sastre de métodos de creación sin relación |
| Las familias de prueba hacen que las pruebas de tipo integración sean rápidas y deterministas | Los productos con funcionalidades propias de su familia todavía deben encajar en una interfaz de mínimo común denominador |

La tensión central está entre agregar familias y agregar tipos de producto. La Fábrica abstracta abarata lo primero y encarece lo segundo, lo cual es el trato correcto cuando los proveedores, plataformas o entornos se multiplican mientras el conjunto de cosas que necesitas de cada uno se mantiene igual. Si te descubres agregando un método a la fábrica cada sprint, el eje de cambio es el otro, y te convendría más inyectar los productos de forma individual.

## Notas de implementación

- **Las fábricas suelen ser instancias únicas.** Una fábrica por familia suele bastar, así que es tentador convertirla en un [Singleton](../singleton/). Es preferible crear una instancia en la raíz de composición y pasarla; una fábrica global trae todos los problemas de pruebas del estado global.
- **Fábricas basadas en prototipos.** En lugar de una subclase por familia, una fábrica puede guardar un [Prototipo](../prototipo/) de cada producto y clonarlo cuando se le pida. Esto cambia clases por configuración y conviene cuando las familias solo difieren en datos.
- **Evita la trampa del parámetro «kind».** Un único método `create(kind: string)` es flexible pero tira por la borda la seguridad de tipos. En TypeScript, si vas por ese camino, usa un tipo mapeado como `create<K extends keyof Products>(kind: K): Products[K]` para que quienes llaman sigan obteniendo el tipo de producto correcto.
- **Las funciones están bien.** Una fábrica puede ser un simple objeto literal de funciones de creación. El tipado estructural de TypeScript lo verifica contra la interfaz igual de bien que a una clase.
- **Decide sobre el uso compartido.** ¿`createChargeClient()` debe devolver un cliente nuevo cada vez o uno compartido? Cualquiera de las dos está bien; documéntalo, porque a los clientes que mantienen conexiones o pools les importa.
- **Prueba cada familia contra un solo contrato.** Escribe una sola suite de pruebas que reciba una `PaymentProviderFactory` y ejecútala contra cada fábrica concreta, incluida la falsa. Eso mantiene honesta a la falsa.
- **Relación con Puente.** La Fábrica abstracta a menudo crea y configura un [Puente](../puente/): la fábrica elige el lado de la implementación y se lo entrega a la abstracción.

## Usos conocidos

- `DbProviderFactory` de ADO.NET crea objetos `DbConnection`, `DbCommand` y `DbParameter` compatibles para un proveedor de bases de datos dado.
- El `Toolkit` de Java AWT históricamente creaba los objetos pares específicos de la plataforma detrás de cada widget.
- Las API de XML de Java, como `javax.xml.parsers.DocumentBuilderFactory`, eligen una implementación en tiempo de ejecución y producen analizadores que pertenecen a ella.
- El libro Design Patterns cita las clases «Kit» del toolkit InterViews y las abstracciones del sistema de ventanas de ET++ como ejemplos que motivaron las familias de apariencia.

## Patrones relacionados

- [Método de fábrica](../método-de-fábrica/): crea un producto mediante subclases; una fábrica abstracta suele ser un conjunto de métodos de fábrica.
- [Constructor](../constructor/): construye un objeto complejo paso a paso; la Fábrica abstracta devuelve de inmediato productos terminados de una familia.
- [Prototipo](../prototipo/): otra forma de implementar una fábrica, clonando instancias configuradas en lugar de usar subclases.
- [Singleton](../singleton/): las fábricas concretas a menudo se necesitan una sola vez, pero pasar una instancia es mejor que una global.
- [Puente](../puente/): una fábrica abstracta puede crear y configurar el lado de la implementación de un puente.
- [Inyección de dependencias](../inyección-de-dependencias/): la forma habitual en que un cliente recibe su fábrica; un contenedor puede asumir él mismo el papel de fábrica.
- [Plugin](../plugin/): una fábrica abstracta es un punto de extensión natural para familias de terceros.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): el principio que el patrón aplica a la creación de objetos.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Abstract Factory.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo de fábricas contrasta Factory Method y Abstract Factory.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver «Encapsulate Classes with Factory».
- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», 2004. <https://martinfowler.com/articles/injection.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Trata las fábricas como herramienta para la inversión de dependencias.
- Microsoft, «DbProviderFactory Class», documentación de la API de .NET. <https://learn.microsoft.com/en-us/dotnet/api/system.data.common.dbproviderfactory>
- Refactoring.Guru, «Abstract Factory». <https://refactoring.guru/design-patterns/abstract-factory>
- Wikipedia, «Abstract factory pattern». <https://en.wikipedia.org/wiki/Abstract_factory_pattern>
