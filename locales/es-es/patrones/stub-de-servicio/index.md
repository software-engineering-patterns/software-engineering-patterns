---
title: Stub de servicio
slug: stub-de-servicio
category: enterprise-application
kind: pattern
summary: Reemplaza un servicio externo problemático por un sustituto simple dentro del proceso detrás de la misma interfaz, para que el desarrollo y las pruebas sean rápidos, baratos y predecibles.
aliases:
  - Servicio simulado
  - Servicio falso
  - Service Stub
  - Mock Service
  - Fake Service
tags:
  - testing
  - integration
  - external-services
  - test-doubles
related:
  - pasarela
  - interfaz-separada
  - plugin
  - doble-de-prueba
  - objeto-falso
  - objeto-simulado
  - virtualización-de-servicios
  - contratos-dirigidos-por-el-consumidor
---
# Stub de servicio

## Resumen

Un stub de servicio es una implementación pequeña y local de un servicio externo que tu aplicación puede usar en lugar del real durante el desarrollo y las pruebas. La aplicación habla con el servicio mediante una [Pasarela](../pasarela/) definida como interfaz, y un interruptor de configuración decide si esa interfaz la respalda el cliente remoto real o el stub. El stub responde rápido, de forma determinista y gratis, así que dejas de esperar (y de pagar) por un sistema que no controlas.

## También conocido como

Servicio simulado (Mock Service), servicio falso (Fake Service). En el vocabulario de *xUnit Test Patterns* de Gerard Meszaros, un stub de servicio normalmente es o un [test stub](https://en.wikipedia.org/wiki/Test_stub) (respuestas predefinidas) o un Fake Object (una implementación funcional pero simplificada), según cuánta lógica lleve.

## Intención

Eliminar la dependencia de un servicio externo lento, poco fiable, costoso o todavía no construido en el desarrollo diario y en las pruebas automatizadas, manteniendo el código de la aplicación idéntico al que se ejecuta en producción.

## Problema

Tu sistema de pedidos calcula el impuesto sobre ventas llamando a un proveedor de impuestos externo. El proveedor es preciso y gestiona miles de jurisdicciones, que es exactamente por lo que lo compraste. También es una molestia para trabajar día a día:

- Cada llamada tarda de 300 a 800 milisegundos, y el entorno sandbox es todavía más lento.
- El sandbox se cae por mantenimiento cada pocas semanas, normalmente durante una revisión de sprint.
- Cada llamada en producción se cobra, y el sandbox tiene una cuota mensual que tu pipeline de integración continua agota para la segunda semana.
- Las respuestas dependen de tablas de tasas que el proveedor actualiza sin avisarte, así que una prueba que verificaba `8.875%` el mes pasado ahora falla.
- Las personas nuevas en el equipo necesitan credenciales, un perfil de VPN y una dirección IP en lista de permitidos antes de poder ejecutar el flujo de pago en su portátil.

Así que el equipo empieza a darle la vuelta. Algunas pruebas se marcan como «omitir en CI». Algunas personas comentan la llamada de impuestos localmente. Unas cuantas pruebas golpean el sandbox y fallan al azar, lo que les enseña a todos a ignorar los builds en rojo. El código del pago, la parte que realmente es tuya y necesitas probar a fondo, recibe la menor cobertura porque está encima de la parte que no puedes controlar.

Lo que quieres es conservar la integración real para producción y para un pequeño conjunto deliberado de pruebas de integración, y usar algo aburrido y local en todo lo demás.

## Contexto y fuerzas

- **Los servicios externos están fuera de tu control.** Su latencia, su disponibilidad, sus cuotas y sus datos cambian según el calendario de otra persona.
- **La retroalimentación rápida importa.** Las pruebas unitarias y de componentes necesitan ejecutarse en segundos, lo que descarta las llamadas de red a un tercero.
- **El determinismo importa.** Una prueba que depende de la tabla de tasas en vivo de un proveedor no puede verificar un valor exacto por mucho tiempo.
- **La fidelidad también importa.** Cuanto más simplifica el stub, más puede alejarse de lo que hace el servicio real, y los bugs se esconden en esa brecha.
- **El código de la aplicación no debería saberlo.** Esparcir verificaciones `if (isTest)` por la lógica de negocio es peor que el problema original.
- **A veces el servicio real todavía no existe.** Dos equipos construyen en paralelo, y uno necesita algo a qué llamar antes de que el otro entregue.

## Solución

Pon el servicio externo detrás de una [Pasarela](../pasarela/) cuyo tipo sea una interfaz, definida en el paquete que la usa (una [Interfaz separada](../interfaz-separada/)). Escribe dos implementaciones: el cliente real que habla con el proveedor y un stub de servicio que responde localmente. Elige entre ellas en un solo lugar, al arrancar, usando configuración o un mecanismo de [Plugin](../plugin/), para que ningún código de negocio se ramifique según cuál recibió.

Mantén el stub tan simple como lo permitan las pruebas. El consejo de Martin Fowler en *Patterns of Enterprise Application Architecture* (PoEAA) es que un stub normalmente debería ser de unas cuantas líneas: una tasa de impuesto fija para todo a menudo es suficiente. Cuando las pruebas necesiten un comportamiento particular (un cliente exento de impuestos, una jurisdicción específica, un error del proveedor), agrega el gancho más pequeño que le permita a una prueba prepararlo, como un método para registrar una exención o para hacer que falle la siguiente llamada.

Los participantes son:

- **Interfaz del servicio**: el contrato de la pasarela del que depende la aplicación, expresado en los términos de tu dominio y no en los del proveedor.
- **Pasarela real**: la implementación de producción que llama al servicio externo y traduce sus respuestas.
- **Stub de servicio**: una implementación dentro del proceso que devuelve resultados predecibles, con ganchos opcionales para las pruebas.
- **Raíz de composición**: el único lugar que decide qué implementación conectar.
- **Clientes**: los servicios de aplicación que usan la interfaz y nunca saben qué implementación tienen.

## Estructura

```mermaid
classDiagram
    class TaxService {
        <<interface>>
        +quote(request) Promise~TaxQuote~
    }
    class HttpTaxService {
        -baseUrl
        -apiKey
        +quote(request) Promise~TaxQuote~
    }
    class StubTaxService {
        -flatRate
        -exemptCustomers
        +quote(request) Promise~TaxQuote~
        +exempt(customerId)
        +failNextCall(error)
    }
    class CheckoutService {
        +priceOrder(order)
    }
    class Container {
        +createTaxService(config) TaxService
    }
    TaxService <|.. HttpTaxService
    TaxService <|.. StubTaxService
    CheckoutService --> TaxService
    Container ..> HttpTaxService : production
    Container ..> StubTaxService : dev and test
```

`CheckoutService` depende solo de `TaxService`. El contenedor lee la configuración una vez y devuelve el cliente HTTP o el stub. Los métodos extra del stub (`exempt`, `failNextCall`) existen solo en la clase concreta, así que las pruebas que tienen un `StubTaxService` pueden usarlos mientras el código de producción ni siquiera puede verlos.

## Ejemplo

Una pasarela de impuestos para un sistema de pedidos. La interfaz vive junto al código del pago; el cliente HTTP y el stub la implementan.

```typescript
// tax-service.ts: the gateway contract, in domain terms
export interface TaxLine {
  sku: string;
  amountCents: number;
  taxCode: string; // e.g. "GENERAL", "FOOD", "DIGITAL"
}

export interface TaxRequest {
  customerId: string;
  shipTo: { country: string; region: string; postalCode: string };
  lines: TaxLine[];
}

export interface TaxQuote {
  totalTaxCents: number;
  lines: { sku: string; taxCents: number; rate: number }[];
}

export class TaxServiceUnavailable extends Error {}

export interface TaxService {
  quote(request: TaxRequest): Promise<TaxQuote>;
}
```

La pasarela real traduce hacia y desde la API del proveedor:

```typescript
// http-tax-service.ts
import { TaxQuote, TaxRequest, TaxService, TaxServiceUnavailable } from "./tax-service.js";

interface VendorResponse {
  total_tax: string;
  lines: { item_code: string; tax: string; rate: string }[];
}

export class HttpTaxService implements TaxService {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly timeoutMs = 2_000,
  ) {}

  async quote(request: TaxRequest): Promise<TaxQuote> {
    const res = await fetch(`${this.baseUrl}/v2/transactions/quote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_code: request.customerId,
        ship_to: request.shipTo,
        lines: request.lines.map((l) => ({
          item_code: l.sku,
          amount: (l.amountCents / 100).toFixed(2),
          tax_code: l.taxCode,
        })),
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    }).catch((err: unknown) => {
      throw new TaxServiceUnavailable(`tax provider unreachable: ${String(err)}`);
    });

    if (!res.ok) throw new TaxServiceUnavailable(`tax provider returned ${res.status}`);
    const body = (await res.json()) as VendorResponse;
    return {
      totalTaxCents: Math.round(Number(body.total_tax) * 100),
      lines: body.lines.map((l) => ({
        sku: l.item_code,
        taxCents: Math.round(Number(l.tax) * 100),
        rate: Number(l.rate),
      })),
    };
  }
}
```

El stub es pequeño a propósito: una tasa fija, más dos ganchos que las pruebas realmente necesitan.

```typescript
// stub-tax-service.ts
import { TaxQuote, TaxRequest, TaxService } from "./tax-service.js";

export class StubTaxService implements TaxService {
  private readonly exemptCustomers = new Set<string>();
  private pendingFailure: Error | undefined;

  constructor(private readonly flatRate = 0.1) {}

  exempt(customerId: string): void {
    this.exemptCustomers.add(customerId);
  }

  failNextCall(error: Error): void {
    this.pendingFailure = error;
  }

  async quote(request: TaxRequest): Promise<TaxQuote> {
    if (this.pendingFailure) {
      const error = this.pendingFailure;
      this.pendingFailure = undefined;
      throw error;
    }
    const rate = this.exemptCustomers.has(request.customerId) ? 0 : this.flatRate;
    const lines = request.lines.map((l) => ({
      sku: l.sku,
      taxCents: Math.round(l.amountCents * rate),
      rate,
    }));
    return { totalTaxCents: lines.reduce((sum, l) => sum + l.taxCents, 0), lines };
  }
}
```

Una sola raíz de composición elige la implementación. Nada más en el código verifica el entorno.

```typescript
// container.ts
import { HttpTaxService } from "./http-tax-service.js";
import { StubTaxService } from "./stub-tax-service.js";
import { TaxService } from "./tax-service.js";

export interface AppConfig {
  taxProvider: "http" | "stub";
  taxBaseUrl?: string;
  taxApiKey?: string;
}

export function createTaxService(config: AppConfig): TaxService {
  if (config.taxProvider === "stub") return new StubTaxService(0.1);
  if (!config.taxBaseUrl || !config.taxApiKey) {
    throw new Error("taxBaseUrl and taxApiKey are required when taxProvider is 'http'");
  }
  return new HttpTaxService(config.taxBaseUrl, config.taxApiKey);
}
```

El código del pago depende de la interfaz, y las pruebas lo ejercitan mediante el stub:

```typescript
// checkout-service.ts
import { TaxService, TaxServiceUnavailable } from "./tax-service.js";

export interface CartLine { sku: string; unitPriceCents: number; quantity: number; taxCode: string }

export class CheckoutService {
  constructor(private readonly tax: TaxService) {}

  async priceOrder(customerId: string, postalCode: string, cart: CartLine[]) {
    const subtotalCents = cart.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
    try {
      const quote = await this.tax.quote({
        customerId,
        shipTo: { country: "US", region: "NY", postalCode },
        lines: cart.map((l) => ({ sku: l.sku, amountCents: l.unitPriceCents * l.quantity, taxCode: l.taxCode })),
      });
      return { subtotalCents, taxCents: quote.totalTaxCents, totalCents: subtotalCents + quote.totalTaxCents, taxEstimated: false };
    } catch (err) {
      if (!(err instanceof TaxServiceUnavailable)) throw err;
      // Let the customer continue; tax is finalized at capture time.
      return { subtotalCents, taxCents: 0, totalCents: subtotalCents, taxEstimated: true };
    }
  }
}

// checkout-service.test.ts (node:test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { StubTaxService } from "./stub-tax-service.js";
import { CartLine, CheckoutService } from "./checkout-service.js";
import { TaxServiceUnavailable } from "./tax-service.js";

const cart: CartLine[] = [{ sku: "MUG-01", unitPriceCents: 1_250, quantity: 2, taxCode: "GENERAL" }];

test("adds tax at the stub's flat rate", async () => {
  const checkout = new CheckoutService(new StubTaxService(0.1));
  const priced = await checkout.priceOrder("cust-1", "10001", cart);
  assert.equal(priced.taxCents, 250);
  assert.equal(priced.totalCents, 2_750);
});

test("exempt customers pay no tax", async () => {
  const tax = new StubTaxService(0.1);
  tax.exempt("charity-7");
  const priced = await new CheckoutService(tax).priceOrder("charity-7", "10001", cart);
  assert.equal(priced.taxCents, 0);
});

test("falls back to an estimate when the provider is down", async () => {
  const tax = new StubTaxService();
  tax.failNextCall(new TaxServiceUnavailable("simulated outage"));
  const priced = await new CheckoutService(tax).priceOrder("cust-1", "10001", cart);
  assert.equal(priced.taxEstimated, true);
});
```

Observa que la prueba de la caída sería casi imposible contra el sandbox del proveedor. Con un stub son tres líneas.

## Cuándo usarlo

- El servicio externo es lento, tiene límite de tasa, se cobra por llamada o es inestable en su entorno de pruebas.
- Necesitas respuestas deterministas para que las pruebas puedan verificar valores exactos.
- Quieres ejercitar los caminos de fallo (tiempos de espera agotados, respuestas de error, datos parciales) que el servicio real rara vez produce bajo demanda.
- Otro equipo todavía está construyendo el servicio real, y ya se ha acordado la interfaz.
- Las personas nuevas en el equipo deberían poder ejecutar la aplicación localmente sin credenciales ni acceso a la red.
- Estás haciendo una demostración o una prueba de carga de tu propio sistema y no quieres cargar ni pagarle al proveedor.

## Cuándo no usarlo

- Lo que más necesitas verificar es la integración misma: los formatos de las solicitudes, la autenticación, los códigos de error. Para eso usa pruebas de contrato o una pequeña suite contra el sandbox real.
- El servicio es rápido, gratuito, local y fiable (por ejemplo, una base de datos que ejecutas en un contenedor). Una instancia real te da más confianza por poco coste.
- Reproducir fielmente el comportamiento del servicio requeriría casi tanto código como el servicio mismo. Entonces estás manteniendo un segundo producto, y el stub se desviará.
- Necesitas verificar cómo se llamó a tu código (argumentos exactos, recuento de llamadas). Eso es un [Objeto simulado](../objeto-simulado/) o un espía de prueba, una herramienta distinta con objetivos distintos.
- Varias aplicaciones, escritas en lenguajes distintos, necesitan el mismo sustituto. La [Virtualización de servicios](../virtualización-de-servicios/) a nivel de red las atiende a todas desde un solo lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las pruebas se ejecutan en milisegundos sin red ni credenciales. | El stub puede alejarse del servicio real y ocultar bugs de integración. |
| Las respuestas son deterministas y fáciles de verificar. | El comportamiento simplificado (una sola tasa fija) puede dejar pasar bugs del dominio. |
| Los modos de fallo pueden dispararse bajo demanda. | Cada necesidad nueva de una prueba te tienta a agregar lógica al stub. |
| Los equipos pueden trabajar en paralelo contra una interfaz acordada. | Requiere una interfaz de pasarela y una raíz de composición, que a algunos códigos les faltan. |
| Sin coste por llamada, cuotas ni caídas del sandbox. | Da una falsa confianza si nada ejercita nunca el cliente real. |

La tensión central es la simplicidad contra la fidelidad. Un stub se gana su lugar siendo trivial: una tasa fija, una respuesta fija, un interruptor para fallar. Cada pieza de realismo que agregas hace más convincente alguna prueba y más caro mantener correcto el stub. La salida es dejar de pedirle al stub que pruebe la integración. Deja que el stub cubra tu lógica, y cubre la integración por separado con una suite delgada contra el servicio real o con [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) que fijen aquello de lo que dependes.

## Notas de implementación

- **Diseña la interfaz en tus términos.** Si `TaxService` refleja el JSON del proveedor, el stub también tiene que imitar al proveedor. Una interfaz con forma de dominio mantiene pequeñas ambas implementaciones y te permite cambiar de proveedor después.
- **Mantén el interruptor en un solo lugar.** Basta con configuración más una fábrica, o un [Plugin](../plugin/) cargado por nombre. Evita las verificaciones del entorno dispersas.
- **Haz explícitos y locales los ganchos de prueba.** Métodos como `exempt` y `failNextCall` pertenecen a la clase concreta del stub, no a la interfaz, para que el código de producción no pueda llamarlos. Crea un stub nuevo por prueba para evitar que el estado se filtre entre pruebas.
- **Ejecuta las mismas pruebas contra ambos.** Una suite de pruebas de contrato compartida, parametrizada sobre `StubTaxService` y `HttpTaxService`, es la forma más barata de notar la desviación. Ejecuta la mitad HTTP cada noche o antes de las entregas si el sandbox es lento.
- **Nunca entregues el stub por accidente.** Falla rápido al arrancar cuando la configuración de producción elige el stub, y registra qué implementación se eligió.
- **¿Stub, falso o simulado?** Si el sustituto devuelve valores predefinidos, es un stub en el sentido de Meszaros. Si guarda estado y se comporta como una versión diminuta del servicio (un libro de pagos en memoria que recuerda los cargos capturados), es un [Objeto falso](../objeto-falso/). El stub de servicio de Fowler cubre ambos; la entrada [Doble de prueba](../doble-de-prueba/) explica la taxonomía completa.
- **Variante fuera del proceso.** Cuando no puedes cambiar el código cliente, o quieres hacer stub de la capa HTTP misma, ejecuta un servidor stub. Eso se acerca a la [Virtualización de servicios](../virtualización-de-servicios/): la idea es la misma, pero la costura es la red en lugar de una interfaz.

## Usos conocidos

- El ejemplo de PoEAA de Fowler es un servicio de impuestos sobre ventas reemplazado por un stub con una tasa fija, extendido después para gestionar estados exentos.
- [WireMock](https://wiremock.org/) y [Mountebank](https://www.mbtest.dev/) sirven respuestas HTTP stub para los servicios que llama tu aplicación, la forma fuera del proceso del patrón.
- [Mock Service Worker](https://mswjs.io/) intercepta `fetch` en los navegadores y en Node.js para que el código de front end pueda ejecutarse contra APIs stub durante el desarrollo y las pruebas.
- Los proveedores de pagos suelen ofrecer modos de prueba con números de tarjeta especiales que siempre se aprueban o siempre se rechazan, una variante de la misma idea alojada por el proveedor.

## Patrones relacionados

- [Pasarela](../pasarela/): la interfaz sobre el servicio externo que implementa el stub.
- [Interfaz separada](../interfaz-separada/): coloca el contrato de la pasarela en el paquete del cliente para que las implementaciones puedan variar.
- [Plugin](../plugin/): vincula la implementación elegida en tiempo de configuración en lugar de en tiempo de compilación.
- [Doble de prueba](../doble-de-prueba/): la familia general; el stub de servicio es un doble de prueba en la frontera de un servicio externo.
- [Objeto falso](../objeto-falso/): un sustituto funcional con estado; un tipo más rico de stub de servicio.
- [Objeto simulado](../objeto-simulado/): verifica las interacciones en lugar de aportar respuestas.
- [Virtualización de servicios](../virtualización-de-servicios/): la misma idea aplicada a nivel de red, compartida entre equipos y lenguajes.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): mantiene honestos a los stubs verificando al proveedor real contra tus expectativas.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 18, «Base Patterns», describe Service Stub. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Service Stub», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/serviceStub.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Define Test Stub, Fake Object y los demás dobles de prueba. <http://xunitpatterns.com/Test%20Stub.html>
- Martin Fowler, «Mocks Aren't Stubs», martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, «TestDouble», martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Explica cómo envolver los servicios de terceros detrás de tus propias interfaces antes de sustituirlos.
- Documentación de Pact, pruebas de contratos dirigidos por el consumidor. <https://docs.pact.io/>
- Wikipedia, «Test stub». <https://en.wikipedia.org/wiki/Test_stub>
