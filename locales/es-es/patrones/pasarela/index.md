---
title: Pasarela
slug: pasarela
category: enterprise-application
kind: pattern
summary: Envuelve el acceso a un sistema o recurso externo en un objeto cuya interfaz habla el lenguaje de tu aplicación, para que el resto del código nunca toque la API ajena.
aliases:
  - Gateway
tags:
  - poeaa
  - integration
  - encapsulation
  - testing
related:
  - adaptador
  - fachada
  - capa-anticorrupción
  - stub-de-servicio
  - interfaz-separada
  - pasarela-de-datos-de-tabla
  - pasarela-de-mensajería
  - pasarela-de-api
---
# Pasarela

## Resumen

Una pasarela es un objeto que encapsula el acceso a un sistema o recurso externo: una API de terceros, un servicio heredado, un broker de mensajes, un formato de archivo, una base de datos. Diseñas su interfaz alrededor de lo que necesita tu aplicación, con los tipos y el vocabulario de tu aplicación, y la pasarela traduce esas llamadas a lo que espere el sistema ajeno. Todo lo incómodo del mundo exterior queda contenido en un solo lugar, lo que además te da una costura evidente para las pruebas y para reemplazar el sistema externo más adelante.

## Intención

Darle a la aplicación un único punto de contacto, hecho a la medida, con un recurso externo, para que los tipos, los protocolos y las peculiaridades ajenas no se extiendan por el código.

## Problema

Una tienda de muebles en línea hace sus envíos con una transportista de carga. La API de tarifas de la transportista es típica de los servicios externos. Espera los pesos en libras con un decimal, las dimensiones en pulgadas y los códigos postales divididos en un `zip5` y un `zip4`. Devuelve los precios como cadenas decimales en dólares estadounidenses, las estimaciones de entrega como «días hábiles» relativos a una hora de corte no documentada y los errores como respuestas HTTP 200 con un campo `errorCode`. Sus niveles de servicio tienen códigos como `LTL-STD` y `WG-2MAN` (entrega premium, con dos personas).

La primera persona que la integra llama a la API directamente desde el código del pago. La segunda copia ese código en la pantalla de administración de pedidos. Una tercera agrega una llamada en el flujo de devoluciones. Cada una convierte gramos a libras de forma un poco distinta; una redondea, otra trunca. Cada una analiza la cadena del precio como un número de coma flotante. Cuando la transportista publica la versión 3 de su API, con unidades métricas y un esquema de autenticación nuevo, el cambio toca once archivos en cuatro módulos de tres equipos.

Las pruebas están peor. Cada prueba que ejercita el pago llama al sandbox real de la transportista, que es lento y a veces está caído, o simula `fetch` con JSON montado a mano que se aleja de lo que la transportista realmente envía.

## Contexto y fuerzas

- **Las APIs externas están diseñadas para todo el mundo, no para ti.** Sus tipos, unidades y nombres reflejan el modelo del proveedor.
- **Los conceptos ajenos se extienden.** En cuanto un módulo usa los códigos de servicio de la transportista, otros empiezan a pasarlos de un lado a otro.
- **Los sistemas externos cambian a su propio ritmo.** Las actualizaciones de versión, las deprecaciones y los cambios de proveedor son inevitables.
- **Las llamadas remotas son lentas y poco fiables en las pruebas.** Quieres pruebas rápidas y deterministas que no dependan del sandbox de otra persona.
- **La lógica de traducción necesita un hogar.** La conversión de unidades, el mapeo de errores y la autenticación son código real que debería escribirse y probarse una sola vez.
- **Envolver cuesta algo.** Cada capa extra es código que mantener, y un envoltorio demasiado genérico aporta poco.

## Solución

Escribe un objeto (o un módulo de funciones) que sea el único código autorizado para hablar con el recurso externo. Define primero su interfaz desde el punto de vista de quien llama: ¿qué necesita preguntar la aplicación, en sus propios términos? Luego implementa la pasarela para traducir esas solicitudes a la API ajena y traducir los resultados de vuelta.

La pasarela debería contener traducción y nada más. Las decisiones de negocio (qué transportista elegir, si procede el envío gratis) pertenecen al dominio o a una [Capa de servicio](../capa-de-servicio/). El artículo de Fowler de 2021 sobre el patrón sugiere dividir la pasarela en dos partes:

- **Pasarela**: la interfaz que llama tu aplicación. Convierte los parámetros a la representación ajena, llama a la conexión y convierte el resultado de vuelta. Esta parte contiene la lógica interesante y es fácil de probar unitariamente.
- **Conexión**: un envoltorio delgado alrededor de la llamada real (una solicitud HTTP, una llamada a una biblioteca cliente). Hace lo menos posible, para que reemplazarla por un stub en las pruebas no pierda casi nada.

Cuando la interfaz se define en el dominio y se implementa en otro sitio, la pasarela se vuelve una [Interfaz separada](../interfaz-separada/), y un [Stub de servicio](../stub-de-servicio/) puede ocupar su lugar durante las pruebas o el desarrollo local.

La pasarela es fácil de confundir con tres patrones clásicos, y vale la pena explicar las diferencias:

- Una [Fachada](../fachada/) simplifica un subsistema complejo para uso general, y normalmente la escribe el proveedor del subsistema. Una pasarela la escribe el cliente, para sus propias necesidades específicas.
- Un [Adaptador](../adaptador/) convierte una interfaz existente en otra interfaz existente. Con una pasarela, diseñas la interfaz destino mientras envuelves el recurso ajeno. En la práctica, la palabra «adaptador» se usa con soltura, y a muchas pasarelas se les llama adaptadores, sobre todo en la [arquitectura hexagonal](https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)).
- Un [Mediador](../mediador/) coordina varios objetos que lo conocen. Una pasarela normalmente envuelve un solo recurso, que no sabe nada de la pasarela.

## Estructura

```mermaid
classDiagram
    class ShippingRates {
        <<interface>>
        +quote(shipment) Promise~RateQuote[]~
    }
    class FreightCarrierGateway {
        -connection: CarrierConnection
        +quote(shipment) Promise~RateQuote[]~
    }
    class CarrierConnection {
        <<interface>>
        +postRates(body) Promise~unknown~
    }
    class HttpCarrierConnection
    class StubCarrierConnection
    CheckoutService --> ShippingRates
    ShippingRates <|.. FreightCarrierGateway
    FreightCarrierGateway --> CarrierConnection
    CarrierConnection <|.. HttpCarrierConnection
    CarrierConnection <|.. StubCarrierConnection
```

El pago depende de `ShippingRates`, una interfaz escrita en los términos de la tienda: gramos, centímetros, céntimos enteros, fechas de entrega. `FreightCarrierGateway` la implementa traduciendo hacia y desde los términos de la transportista. La conexión hace el trabajo en bruto de HTTP; en las pruebas, una conexión stub devuelve respuestas grabadas para que la lógica de traducción de la pasarela se ejecute sin red.

## Ejemplo

```typescript
// The application's own vocabulary
export interface Money { amountCents: number; currency: "USD" }
export interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
export interface Shipment { fromPostalCode: string; toPostalCode: string; parcels: Parcel[]; needsAssembly: boolean }
export interface RateQuote { service: "standard" | "white-glove"; price: Money; estimatedDelivery: Date }

export interface ShippingRates {
  quote(shipment: Shipment, shipDate: Date): Promise<RateQuote[]>;
}

export class ShippingUnavailableError extends Error {}

// The connection: as thin as possible
export interface CarrierConnection {
  postRates(body: unknown): Promise<unknown>;
}

export class HttpCarrierConnection implements CarrierConnection {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async postRates(body: unknown): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}/v2/rates`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": this.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new ShippingUnavailableError(`Carrier HTTP ${response.status}`);
    return response.json();
  }
}

// The carrier's vocabulary, known only inside this module
interface CarrierRate { serviceCode: string; totalCharge: string; transitDays: number }
interface CarrierRatesResponse { errorCode?: string; errorMessage?: string; rates?: CarrierRate[] }

const SERVICE_CODES: Record<string, RateQuote["service"]> = { "LTL-STD": "standard", "WG-2MAN": "white-glove" };
const GRAMS_PER_POUND = 453.59237;
const CM_PER_INCH = 2.54;

export class FreightCarrierGateway implements ShippingRates {
  constructor(private readonly connection: CarrierConnection) {}

  async quote(shipment: Shipment, shipDate: Date): Promise<RateQuote[]> {
    const raw = (await this.connection.postRates({
      origin: splitZip(shipment.fromPostalCode),
      destination: splitZip(shipment.toPostalCode),
      pieces: shipment.parcels.map((p) => ({
        weightLbs: Math.ceil((p.weightGrams / GRAMS_PER_POUND) * 10) / 10, // carrier bills by the tenth, rounded up
        dimsIn: [p.lengthCm, p.widthCm, p.heightCm].map((cm) => Math.ceil(cm / CM_PER_INCH)),
      })),
      accessorials: shipment.needsAssembly ? ["ASSEMBLY"] : [],
    })) as CarrierRatesResponse;

    if (raw.errorCode) throw new ShippingUnavailableError(`${raw.errorCode}: ${raw.errorMessage ?? "unknown"}`);

    return (raw.rates ?? [])
      .filter((rate) => rate.serviceCode in SERVICE_CODES)
      .map((rate) => ({
        service: SERVICE_CODES[rate.serviceCode],
        price: { amountCents: dollarsToCents(rate.totalCharge), currency: "USD" as const },
        estimatedDelivery: addBusinessDays(shipDate, rate.transitDays),
      }));
  }
}

function splitZip(postalCode: string): { zip5: string; zip4?: string } {
  const match = /^(\d{5})(?:-(\d{4}))?$/.exec(postalCode.trim());
  if (!match) throw new RangeError(`Unsupported postal code: ${postalCode}`);
  return { zip5: match[1], zip4: match[2] };
}

function dollarsToCents(amount: string): number {
  const match = /^(\d+)\.(\d{2})$/.exec(amount);
  if (!match) throw new ShippingUnavailableError(`Unexpected price format: ${amount}`);
  return Number(match[1]) * 100 + Number(match[2]); // no floating-point rounding
}

function addBusinessDays(from: Date, days: number): Date {
  const result = new Date(from);
  let remaining = days;
  while (remaining > 0) {
    result.setUTCDate(result.getUTCDate() + 1);
    const weekday = result.getUTCDay();
    if (weekday !== 0 && weekday !== 6) remaining--;
  }
  return result;
}
```

El código de la aplicación depende solo de `ShippingRates`, y las pruebas ejercitan la traducción de la pasarela mediante una conexión stub:

```typescript
// Production wiring
const rates: ShippingRates = new FreightCarrierGateway(
  new HttpCarrierConnection("https://api.freight.example.com", process.env.CARRIER_API_KEY ?? ""),
);

export async function cheapestDelivery(shipment: Shipment): Promise<RateQuote | undefined> {
  const quotes = await rates.quote(shipment, new Date());
  return quotes.sort((a, b) => a.price.amountCents - b.price.amountCents)[0];
}

// Test: no network, real translation logic
class StubCarrierConnection implements CarrierConnection {
  lastRequest: unknown;
  constructor(private readonly response: CarrierRatesResponse) {}
  async postRates(body: unknown): Promise<unknown> {
    this.lastRequest = body;
    return this.response;
  }
}

const stub = new StubCarrierConnection({
  rates: [{ serviceCode: "WG-2MAN", totalCharge: "189.40", transitDays: 3 }],
});
const [quote] = await new FreightCarrierGateway(stub).quote(
  { fromPostalCode: "30301", toPostalCode: "94103-1234", parcels: [{ weightGrams: 40_000, lengthCm: 200, widthCm: 90, heightCm: 80 }], needsAssembly: true },
  new Date("2026-03-06T12:00:00Z"), // a Friday
);
console.assert(quote.price.amountCents === 18_940);
console.assert(quote.estimatedDelivery.toISOString().startsWith("2026-03-11")); // skips the weekend
```

Cuando la transportista publica la versión 3 con unidades métricas, solo cambian `FreightCarrierGateway` y sus pruebas. Si la tienda agrega una segunda transportista, escribe una segunda pasarela que implementa la misma interfaz `ShippingRates`, y el pago no se entera.

## Cuándo usarlo

- Tu código llama a cualquier sistema externo: una API de terceros, un servicio heredado, un SDK de la nube, un formato de archivo, un dispositivo de hardware.
- La API externa usa tipos, unidades, nombres o convenciones de errores distintos de los tuyos.
- Varias partes de tu código necesitan la misma capacidad externa.
- Quieres pruebas rápidas y fiables que no dependan de que el sistema externo esté disponible.
- Esperas actualizar, reemplazar o agregar proveedores para la capacidad externa.

## Cuándo no usarlo

- La biblioteca externa ya tiene la forma de tu dominio y es estable, como una biblioteca de fechas bien diseñada o la biblioteca estándar del lenguaje. Un envoltorio agrega indirección sin traducción.
- Te tienta construir una pasarela genérica, neutral respecto al proveedor, que cubra todas las funcionalidades de varios proveedores. Diseña para lo que necesita tu aplicación, no para todos los proveedores posibles.
- El «sistema externo» es tu propia base de datos, a la que accedes mediante un ORM que ya mapea a objetos de dominio. Un [Repositorio](../repositorio/) o un [Mapeador de datos](../mapeador-de-datos/) es el patrón más específico.
- Necesitas enrutar, autenticar y limitar la tasa del tráfico de muchos clientes hacia muchos servicios en el borde de la red. Eso es una [Pasarela de API](../pasarela-de-api/), un componente de infraestructura con un nombre parecido y un trabajo distinto.
- La traducción entre dos modelos es tan amplia y profunda que necesita su propia capa de servicios y modelos; recurre a una [Capa anticorrupción](../capa-anticorrupción/), construida con varias pasarelas y traductores.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los tipos y las peculiaridades ajenas se quedan en un solo lugar | Una capa más que escribir y mantener |
| La aplicación habla su propio vocabulario en todas partes | Una interfaz estrecha puede ocultar funcionalidades del proveedor que necesites después |
| Cambiar o actualizar el sistema externo toca un solo módulo | Los stubs pueden alejarse del comportamiento del sistema real |
| Una conexión stub hace que las pruebas sean rápidas y deterministas | Las pasarelas mal acotadas se vuelven cajones de sastre de lógica de negocio |
| Un lugar natural para los tiempos de espera, los reintentos y el mapeo de errores | Las pasarelas genéricas para varios proveedores terminan sin la forma de ninguno |

La tensión central está entre el aislamiento y la fidelidad. Cuanto más a fondo traduce la pasarela el sistema ajeno a tus términos, mejor protegido queda tu código del cambio, y más dependes de que tu traducción sea correcta. Los stubs agudizan esto: una pasarela con stub te da pruebas rápidas, pero también deja que tus pruebas pasen contra un proveedor imaginario. Equilíbralo con un pequeño conjunto de pruebas de contrato o de integración que ejecuten la conexión real contra el sandbox del proveedor, y mantén delgado el objeto de conexión para que la parte sin probar sea pequeña.

## Notas de implementación

- **Diseña la interfaz desde el lado de quien llama.** Escribe la llamada que te gustaría tener y luego implementa la pasarela para hacerla realidad.
- **Mantén fuera la lógica de negocio.** La conversión de unidades, el mapeo de errores y la autenticación pertenecen a la pasarela; las reglas de precios y la selección de transportista no.
- **Traduce también los errores.** Mapea los fallos específicos del proveedor a un pequeño conjunto de excepciones de la aplicación, como `ShippingUnavailableError`, para que quienes llaman los gestionen de una sola forma.
- **Pon la resiliencia en el borde.** Los tiempos de espera y la lógica de [Reintento](../reintento/) y de [Interruptor automático](../interruptor-automático/) encajan de forma natural dentro o alrededor de la pasarela.
- **Nómbrala por la capacidad o por el proveedor.** `ShippingRates` para la interfaz y `FreightCarrierGateway` para la implementación hacen evidente el punto de sustitución.
- **Existen formas especializadas.** La [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/) y la [Pasarela de datos de fila](../pasarela-de-datos-de-fila/) son pasarelas a tablas y filas de base de datos; la [Pasarela de mensajería](../pasarela-de-mensajería/) envuelve un sistema de mensajería detrás de métodos específicos del dominio.

## Usos conocidos

- Los «adaptadores» de repositorio y de almacenamiento en el código de arquitecturas hexagonales y limpias son pasarelas con otro nombre.
- Active Merchant, la biblioteca de pagos de Ruby extraída de Shopify, envuelve a cada proveedor de pagos en una clase gateway detrás de una interfaz de cobro común.
- Spring Integration ofrece una funcionalidad de messaging gateway que expone un sistema de mensajería mediante una interfaz simple de Java.

## Patrones relacionados

- [Adaptador](../adaptador/): convierte entre dos interfaces existentes; una pasarela define su propia interfaz y puede usar un adaptador por dentro.
- [Fachada](../fachada/): simplifica un subsistema para uso general y la escribe su proveedor; una pasarela la escribe su cliente.
- [Capa anticorrupción](../capa-anticorrupción/): una frontera de traducción más grande entre contextos delimitados, normalmente construida con pasarelas.
- [Stub de servicio](../stub-de-servicio/): un reemplazo de una pasarela para pruebas o desarrollo.
- [Interfaz separada](../interfaz-separada/): permite que el dominio sea dueño de la interfaz de la pasarela mientras la implementación vive en otro sitio.
- [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/): una pasarela especializada para una tabla de base de datos.
- [Pasarela de mensajería](../pasarela-de-mensajería/): una pasarela que oculta un sistema de mensajería detrás de métodos específicos de la aplicación.
- [Pasarela de API](../pasarela-de-api/): un punto de entrada en el borde de la red para muchos clientes; más cercano a una fachada que a este patrón.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 18, «Base Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Gateway», catálogo de *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/gateway.html>
- Martin Fowler, «Gateway», martinfowler.com, 2021. <https://martinfowler.com/articles/gateway-pattern.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La fuente de Adapter, Facade y Mediator.
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, «Messaging Gateway». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingGateway.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. <https://www.domainlanguage.com/ddd/>
- Microsoft, «Anti-corruption Layer pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
