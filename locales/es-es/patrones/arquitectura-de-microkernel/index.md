---
title: Arquitectura de microkernel
slug: arquitectura-de-microkernel
category: architecture
kind: pattern
summary: Mantén un núcleo pequeño y estable que ofrezca solo los mecanismos esenciales, y entrega las funcionalidades como módulos plug-in que el núcleo descubre, carga y llama mediante un contrato fijo.
aliases:
  - Micronúcleo
  - Arquitectura de plugins
  - Microkernel Architecture
  - Microkernel
  - Plug-in architecture
tags:
  - posa
  - extensibility
  - plug-ins
  - modularity
related:
  - plugin
  - configurador-de-componentes
  - interfaz-de-extensión
  - reflexión
  - arquitectura-en-capas
  - principio-abierto-cerrado
  - motor-de-reglas
  - intermediario
---
# Arquitectura de microkernel

## Resumen

Una arquitectura de microkernel divide un sistema en un núcleo mínimo y un conjunto de módulos plug-in. El núcleo ofrece los pocos mecanismos que necesita cada funcionalidad (registro, ciclo de vida, comunicación, servicios compartidos) y nada más; los plugins ofrecen las funcionalidades reales y hablan con el núcleo mediante un contrato publicado y versionado. Extiendes o personalizas el sistema agregando, quitando o intercambiando plugins, no editando el núcleo.

## También conocido como

Microkernel, arquitectura de plugins. Mark Richards y Neal Ford usan «arquitectura de microkernel» para el estilo a nivel de aplicación; el nombre viene de los sistemas operativos, donde un [microkernel](https://en.wikipedia.org/wiki/Microkernel) conserva en el kernel solo la planificación, la memoria y la mensajería, y ejecuta los drivers y los sistemas de archivos como servidores separados.

## Intención

Hacer que un sistema se adapte a requisitos cambiantes y a muchas variantes de despliegue separando un núcleo funcional mínimo de la funcionalidad extendida y de las partes específicas de cada cliente, para que cada una pueda evolucionar con su propio calendario.

## Problema

Imagina un servicio de preparación de pedidos para un minorista que envía con varias empresas de transporte. La primera versión soportaba una empresa de transporte, con sus llamadas a la API escritas directamente en el flujo del pago. Luego vino una segunda empresa de transporte, luego un mensajero regional para entregas el mismo día en dos ciudades, luego un agente de carga para los artículos voluminosos. Cada integración agregó su propia rama a la función de cotización de tarifas, su propio formato de etiqueta, su propio manejo de errores y sus propias claves de configuración.

Ahora la lógica central de envíos (elegir la opción elegible más barata, reservarla, guardar el número de rastreo) está enterrada entre cuatro integraciones de empresas de transporte. Corregir un error del mensajero regional requiere publicar el servicio completo. Un socio que quiere su propia integración de empresa de transporte tiene que hacer un fork de la base de código. Las pruebas de la regla de la opción más barata levantan mocks de cada empresa de transporte porque todas están cableadas en una sola función.

Lo que cambia a menudo (las empresas de transporte) y lo que rara vez cambia (las reglas para elegir y reservar un envío) viven en el mismo código. El sistema necesita una costura donde se conecten las empresas de transporte nuevas.

## Contexto y fuerzas

- **Las funcionalidades varían entre clientes, mercados o despliegues.** Un solo producto central se vende o se despliega en muchas configuraciones.
- **El núcleo debe mantenerse estable.** Los plugins van y vienen; el contrato del que dependen no debería.
- **Terceros pueden escribir extensiones.** No puedes revisar ni recompilar su código junto con el tuyo.
- **Los fallos deben contenerse.** Un plugin roto no debería tumbar el sistema completo.
- **Un núcleo demasiado pequeño empuja la complejidad hacia fuera.** Si el núcleo ofrece muy poco, cada plugin reimplementa los logs, la configuración y los reintentos.
- **Un núcleo demasiado grande derrota el propósito.** Cada funcionalidad que se agrega al núcleo lo hace más difícil de cambiar y de versionar.

## Solución

Separa el sistema en un núcleo y plugins, y haz de la frontera entre ellos un contrato explícito.

POSA1 describe la variante de sistema operativo con cinco participantes:

- **Microkernel**: ofrece los mecanismos centrales, como la comunicación, la gestión de recursos y la gestión de plugins.
- **Servidores internos**: extienden el microkernel con funcionalidad que depende de la plataforma, como los drivers de dispositivos. Solo el microkernel los llama.
- **Servidores externos**: usan el microkernel para implementar una vista particular del sistema, a veces llamada personalidad. Distintos servidores externos pueden ofrecer distintas API sobre el mismo núcleo.
- **Adaptadores**: ocultan los servidores externos a los clientes, para que los clientes vean una sola interfaz estable.
- **Clientes**: las aplicaciones que usan los servicios a través de los adaptadores.

Los sistemas a nivel de aplicación normalmente simplifican esto a los dos roles que describen Richards y Ford:

- **Sistema núcleo**: la lógica mínima necesaria para ejecutar el sistema, más un registro de plugins y el contrato que implementan los plugins.
- **Módulos plug-in**: componentes independientes que implementan el contrato, contienen procesamiento especializado e idealmente no dependen unos de otros.

El contrato es el corazón del diseño. Especifica lo que un plugin debe proveer, qué servicios ofrece el núcleo a cambio y cómo se negocian las versiones. Los plugins se descubren mediante un registro: un archivo de configuración, un escaneo de directorio, un manifiesto de paquete o un registro explícito al arrancar.

## Estructura

```mermaid
flowchart LR
    Client[Checkout service] --> Core
    subgraph Core["Core system (fulfillment kernel)"]
        Registry[Plug-in registry]
        Contract[[Carrier contract v2]]
        Services[Core services: config, logging]
    end
    Registry --> P1[Parcel carrier plug-in]
    Registry --> P2[Same-day courier plug-in]
    Registry --> P3[Freight plug-in]
    P1 -. implements .-> Contract
    P2 -. implements .-> Contract
    P3 -. implements .-> Contract
    P1 -. uses .-> Services
```

El cliente solo llama al núcleo. Al arrancar, el núcleo carga los manifiestos de los plugins, verifica que cada uno apunte a una versión del contrato que soporta, lo activa con una referencia a los servicios del núcleo y lo anota en el registro. Cuando el cliente pide cotizaciones de envío, el núcleo reparte la solicitud entre todos los plugins que pueden manejar el envío, aísla a los que fallan o agotan su tiempo de espera y aplica la regla central (la cotización elegible más barata) a los resultados.

## Ejemplo

El núcleo define el contrato y los servicios que ofrece. Los plugins reciben esos servicios al activarse, así que nunca importan detalles internos del núcleo.

```typescript
// contract.ts: the only module plug-ins may import.
export const CARRIER_API_VERSION = 2;

export interface Shipment {
  orderId: string;
  destinationPostalCode: string;
  destinationCountry: string;
  weightGrams: number;
  declaredValueCents: number;
}

export interface Quote {
  carrierId: string;
  serviceLevel: "standard" | "express" | "same-day" | "freight";
  priceCents: number;
  estimatedDays: number;
}

export interface CoreServices {
  config(key: string): string | undefined;
  log(level: "info" | "warn" | "error", message: string, fields?: Record<string, unknown>): void;
}

export interface CarrierPlugin {
  readonly carrierId: string;
  supports(shipment: Shipment): boolean;
  quote(shipment: Shipment, signal: AbortSignal): Promise<Quote[]>;
  book(shipment: Shipment, quote: Quote): Promise<{ trackingNumber: string }>;
}

export interface PluginManifest {
  name: string;
  apiVersion: number;
  activate(services: CoreServices): CarrierPlugin | Promise<CarrierPlugin>;
}
```

```typescript
// kernel.ts: the core system.
import { CARRIER_API_VERSION, type CarrierPlugin, type CoreServices, type PluginManifest, type Quote, type Shipment } from "./contract.js";

export class FulfillmentKernel {
  private readonly plugins = new Map<string, CarrierPlugin>();

  constructor(private readonly services: CoreServices, private readonly quoteTimeoutMs = 1_500) {}

  async register(manifest: PluginManifest): Promise<void> {
    if (manifest.apiVersion !== CARRIER_API_VERSION) {
      this.services.log("warn", "plug-in skipped: incompatible contract", { name: manifest.name, apiVersion: manifest.apiVersion });
      return;
    }
    const plugin = await manifest.activate(this.services);
    if (this.plugins.has(plugin.carrierId)) throw new Error(`Duplicate carrier id: ${plugin.carrierId}`);
    this.plugins.set(plugin.carrierId, plugin);
    this.services.log("info", "plug-in registered", { name: manifest.name, carrierId: plugin.carrierId });
  }

  async quotes(shipment: Shipment): Promise<Quote[]> {
    const eligible = [...this.plugins.values()].filter((p) => p.supports(shipment));
    const results = await Promise.allSettled(
      eligible.map((p) => p.quote(shipment, AbortSignal.timeout(this.quoteTimeoutMs))),
    );
    return results.flatMap((result, i) => {
      if (result.status === "fulfilled") return result.value;
      // One misbehaving plug-in must not break checkout.
      this.services.log("error", "quote failed", { carrierId: eligible[i]!.carrierId, reason: String(result.reason) });
      return [];
    });
  }

  async shipCheapest(shipment: Shipment): Promise<{ quote: Quote; trackingNumber: string }> {
    const [best] = (await this.quotes(shipment)).sort((a, b) => a.priceCents - b.priceCents);
    if (!best) throw new Error(`No carrier can ship order ${shipment.orderId}`);
    const { trackingNumber } = await this.plugins.get(best.carrierId)!.book(shipment, best);
    return { quote: best, trackingNumber };
  }
}
```

Un plugin es un módulo separado, posiblemente un paquete separado, que exporta un manifiesto:

```typescript
// plugins/same-day-courier.ts
import { CARRIER_API_VERSION, type PluginManifest } from "../contract.js";

const SERVED_PREFIXES = ["941", "100"]; // San Francisco and Manhattan ZIP prefixes

export const manifest: PluginManifest = {
  name: "same-day-courier",
  apiVersion: CARRIER_API_VERSION,
  activate(services) {
    const baseUrl = services.config("SAME_DAY_COURIER_URL") ?? "https://api.courier.example.com";
    return {
      carrierId: "same-day-courier",
      supports: (s) => s.destinationCountry === "US" && SERVED_PREFIXES.some((p) => s.destinationPostalCode.startsWith(p)) && s.weightGrams <= 10_000,
      async quote(s, signal) {
        const res = await fetch(`${baseUrl}/v1/rates?zip=${s.destinationPostalCode}&grams=${s.weightGrams}`, { signal });
        if (!res.ok) throw new Error(`courier rates returned ${res.status}`);
        const { cents } = (await res.json()) as { cents: number };
        return [{ carrierId: "same-day-courier", serviceLevel: "same-day", priceCents: cents, estimatedDays: 0 }];
      },
      async book(s) {
        const res = await fetch(`${baseUrl}/v1/bookings`, { method: "POST", body: JSON.stringify({ orderId: s.orderId }) });
        if (!res.ok) throw new Error(`courier booking returned ${res.status}`);
        return (await res.json()) as { trackingNumber: string };
      },
    };
  },
};
```

Al arrancar, el anfitrión lee de la configuración la lista de plugins habilitados y los carga de forma dinámica:

```typescript
import { FulfillmentKernel } from "./kernel.js";
import type { PluginManifest } from "./contract.js";

const services = {
  config: (key: string) => process.env[key],
  log: (level: string, message: string, fields?: Record<string, unknown>) => console.log(JSON.stringify({ level, message, ...fields })),
};

const kernel = new FulfillmentKernel(services);
const enabled = (process.env.CARRIER_PLUGINS ?? "parcel-carrier,same-day-courier").split(",");

for (const name of enabled) {
  const { manifest } = (await import(`./plugins/${name}.js`)) as { manifest: PluginManifest };
  await kernel.register(manifest);
}

const result = await kernel.shipCheapest({
  orderId: "ord_7781", destinationPostalCode: "94107", destinationCountry: "US", weightGrams: 1_200, declaredValueCents: 4_900,
});
console.log(`Booked ${result.quote.carrierId}, tracking ${result.trackingNumber}`);
```

(El anfitrión aquí se ejecuta en Node.js, que provee `process.env`.) Una empresa de transporte nueva es un archivo nuevo y un cambio de configuración. La regla de la cotización más barata del núcleo se prueba una sola vez, contra plugins falsos.

## Cuándo usarlo

- Un producto se despliega en muchas variantes (por cliente, por país, por edición) que difieren en áreas bien definidas.
- Terceros, u otros equipos, necesitan extender el producto sin acceso a su código fuente.
- Las partes variables se pueden describir con un contrato estable: «una empresa de transporte», «un formato de archivo», «un conjunto de reglas de impuestos», «un servidor de lenguaje».
- Quieres publicar y versionar las extensiones de forma independiente del núcleo.
- En aplicaciones con forma de producto como IDE, navegadores, herramientas de diseño y motores de flujos de trabajo, donde la extensibilidad es una funcionalidad por la que pagan las personas usuarias.

## Cuándo no usarlo

- El sistema tiene un solo despliegue y un solo equipo, y los «plugins» siempre se publicarían juntos. Los módulos y las interfaces ordinarios te dan las mismas costuras con menos maquinaria.
- Todavía no puedes decir cuáles son los puntos de extensión. Un contrato diseñado demasiado pronto congela la abstracción equivocada.
- Los plugins necesitarían un acceso profundo y parlanchín a los datos de los otros. Eso convierte el registro en un centro de dependencias y el contrato en uno con fugas.
- Necesitas escalar o desplegar cada parte de forma independiente en distintas máquinas. Esa es una preocupación de la [Arquitectura de microservicios](../arquitectura-de-microservicios/); un microkernel normalmente es una sola unidad desplegable.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las funcionalidades nuevas llegan como plugins sin tocar el núcleo | El diseño del contrato es difícil, y cambiarlo rompe todos los plugins |
| Las variantes específicas por cliente son configuración, no forks | La carga dinámica y las verificaciones de versión agregan complejidad al arranque |
| Los plugins se pueden desarrollar, probar y publicar de forma independiente | Los plugins normalmente comparten un proceso, así que el aislamiento es limitado sin sandbox |
| Un núcleo pequeño es más fácil de entender, asegurar y mantener estable | Las funcionalidades entre plugins (un plugin que necesita a otro) son incómodas |
| Los fallos se pueden contener por plugin | El rendimiento puede sufrir por la indirección y el reparto a través del núcleo |

La tensión central es el tamaño del núcleo. Cada servicio que agregas al núcleo les ahorra esfuerzo a quienes escriben plugins y hace más difícil mantener estable el núcleo. Cada servicio que dejas fuera mantiene pequeño el núcleo y empuja la duplicación hacia los plugins. Una buena regla es poner una capacidad en el núcleo solo cuando la mayoría de los plugins la necesita y es poco probable que cambie, y versionar el contrato de forma explícita desde la primera publicación.

## Notas de implementación

- **Versiona el contrato.** Pon una versión de la API en cada manifiesto y rechaza o adapta las discrepancias. Da soporte al menos a una versión anterior durante las migraciones.
- **Pasa los servicios hacia dentro, no dejes que los plugins importen el núcleo.** Entregar un objeto `CoreServices` a `activate` mantiene la dependencia apuntando solo al contrato, que es el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/) a escala de sistema.
- **Contén los fallos.** Usa tiempos de espera y `Promise.allSettled` como en el ejemplo. Para los plugins no fiables, ejecútalos en un proceso, un worker o un sandbox separado y comunícate mediante mensajes.
- **Mantén independientes los plugins.** Si dos plugins deben colaborar, enruta la colaboración a través de un contrato que defina el núcleo.
- **El ciclo de vida importa.** Muchos sistemas necesitan `activate`, `deactivate` y a veces recarga en caliente; ver el [Configurador de componentes](../configurador-de-componentes/) para esa parte dinámica.
- **Distínguelo de Plugin (PoEAA).** El patrón [Plugin](../plugin/) de Martin Fowler trata de elegir una implementación de una interfaz mediante configuración en el momento del enlace. Un microkernel es una estructura de sistema completo alrededor de un núcleo y muchas extensiones.

## Usos conocidos

- Los sistemas operativos como Mach, QNX y la familia L4 conservan un kernel mínimo y ejecutan los drivers y los servicios en el espacio de usuario.
- El IDE Eclipse está construido sobre un runtime OSGi, donde casi cada funcionalidad, incluidas las herramientas de Java, es un bundle plug-in.
- Visual Studio Code conserva un núcleo de editor compacto y entrega el soporte de lenguajes y las herramientas mediante extensiones que se ejecutan en un proceso anfitrión de extensiones separado.
- Los navegadores web exponen API de extensiones que permiten que terceros agreguen comportamiento sin modificar el navegador.
- Las herramientas de compilación como webpack y ESLint están organizadas alrededor de un motor central más plugins y reglas.

## Patrones relacionados

- [Plugin](../plugin/): el patrón más pequeño, a nivel de objetos, para elegir una implementación por configuración; un microkernel usa muchos plugins.
- [Configurador de componentes](../configurador-de-componentes/): agrega la carga, la descarga y la reconfiguración de componentes en tiempo de ejecución.
- [Interfaz de extensión](../interfaz-de-extensión/): permite que un componente exponga varias interfaces versionadas, lo que ayuda a evolucionar un contrato de plugins.
- [Reflexión](../reflexión/): el otro patrón de POSA1 para sistemas adaptables, que cambia el comportamiento mediante metaobjetos en lugar de plugins.
- [Arquitectura en capas](../arquitectura-en-capas/): a menudo se usa dentro del núcleo, y es un contraste en cómo se gestiona la variación.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el principio que el microkernel aplica a nivel de un sistema completo.
- [Motor de reglas](../motor-de-reglas/): un núcleo especializado donde las reglas de negocio juegan el papel de plugins.
- [Intermediario](../intermediario/): el patrón de POSA1 para la comunicación distribuida, que a veces se combina con un microkernel cuando los plugins se ejecutan fuera del proceso.

## Referencias y lecturas adicionales

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. El patrón Microkernel aparece entre los sistemas adaptables. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Mark Richards y Neal Ford, *Fundamentals of Software Architecture: An Engineering Approach*, O'Reilly, 2020. Incluye un capítulo sobre el estilo de arquitectura de microkernel. <https://www.oreilly.com/library/view/fundamentals-of-software/9781492043447/>
- Mark Richards, *Software Architecture Patterns*, O'Reilly, 2015. Un informe breve que presentó el estilo de microkernel a muchas personas que desarrollan aplicaciones.
- Jochen Liedtke, «On µ-Kernel Construction», *Proceedings of the 15th ACM Symposium on Operating Systems Principles*, 1995.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El patrón Plugin.
- Visual Studio Code, documentación de la «Extension API». <https://code.visualstudio.com/api>
- OSGi Working Group, especificaciones de OSGi. <https://www.osgi.org/>
- Wikipedia, «Microkernel». <https://en.wikipedia.org/wiki/Microkernel>
- Wikipedia, «Plug-in (computing)». <https://en.wikipedia.org/wiki/Plug-in_(computing)>
