---
title: Plugin
slug: plugin
category: object-oriented-design
kind: pattern
summary: Elige qué implementación de una interfaz usa la aplicación a partir de la configuración al arrancar, en lugar de fijar la elección en el código que compila contra la interfaz.
aliases:
  - Plug-in
  - Plugin
tags:
  - poeaa
  - configuration
  - extensibility
  - dependency-management
related:
  - interfaz-separada
  - localizador-de-servicios
  - inyección-de-dependencias
  - configurador-de-componentes
  - arquitectura-de-microkernel
  - estrategia
  - stub-de-servicio
  - registro
---
# Plugin

## Resumen

El Plugin enlaza una implementación con una interfaz durante la configuración en lugar de durante la compilación. El código depende solo de una interfaz (una [Interfaz separada](../interfaz-separada/)); una pequeña fábrica lee la configuración al arrancar, carga la implementación que ahí se nombra y la entrega. Así la misma compilación puede usar un motor de impuestos real en producción, un stub en las pruebas y un motor regional en otro país, sin que nadie edite el código que calcula las facturas. La misma idea, a mayor escala, es como los editores, las herramientas de compilación y los navegadores permiten que terceros agreguen funcionalidades.

## También conocido como

Plug-in. En los sistemas más grandes el mismo mecanismo se llama extensión, complemento o módulo, y el diseño general, «arquitectura de plugins».

## Intención

Enlazar las clases durante la configuración en lugar de durante la compilación, para que la implementación detrás de una interfaz pueda variar por entorno, despliegue o cliente sin cambiar ni reconstruir el código que la usa. La primera cláusula es la descripción de una línea de Martin Fowler en *Patterns of Enterprise Application Architecture* (PoEAA).

## Problema

Considera un servicio de facturación de una empresa de software que vende en Estados Unidos, la Unión Europea y Canadá. Las facturas necesitan impuesto sobre las ventas o IVA (impuesto sobre el valor añadido). En producción el servicio llama a un motor de impuestos comercial. Quienes desarrollan no tienen credenciales para ese motor en sus portátiles. La suite de pruebas necesita importes de impuestos predecibles. La subsidiaria canadiense usa un proveedor de impuestos completamente distinto, exigido por sus contables.

El primer intento pone la elección en el código:

```typescript
const tax =
  process.env.NODE_ENV === "test" ? new FixedRateTax(0.1)
  : process.env.REGION === "ca" ? new CanadianTaxProvider(process.env.CA_TAX_KEY!)
  : new CommercialTaxEngine(process.env.TAX_ENGINE_URL!, process.env.TAX_ENGINE_KEY!);
```

Ese condicional pronto aparece en el servicio de facturas, en el generador de cotizaciones y en la calculadora de reembolsos. El bundle de producción importa el stub de prueba y el SDK de cada proveedor, se use o no. Agregar un cuarto proveedor para Australia significa editar y volver a desplegar los tres servicios. Y cada servicio ahora depende en tiempo de compilación de cada implementación, que es justamente el acoplamiento que la interfaz debía eliminar.

El código que usa el cálculo de impuestos debería conocer la interfaz y nada más. Alguien tiene que elegir la implementación, pero ese alguien debería ser el despliegue, no la lógica de las facturas.

## Contexto y fuerzas

- **El código debería depender de abstracciones.** La lógica de negocio que importa un proveedor específico es difícil de probar y difícil de cambiar, como dice el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/).
- **Los distintos entornos necesitan implementaciones distintas.** Producción, staging, el desarrollo local, las pruebas y las regiones rara vez coinciden.
- **Las implementaciones tienen dependencias pesadas o privadas.** Los SDK, las credenciales y las bibliotecas nativas solo deberían cargarse donde se usan.
- **La configuración cambia más rápido que el código.** Cambiar de proveedor debería ser un ajuste del despliegue, no un pull request.
- **Puede que terceros aporten implementaciones.** Los socios, los clientes u otros equipos pueden querer aportar las suyas sin acceso a tu código fuente.
- **El [enlace tardío](https://en.wikipedia.org/wiki/Late_binding) pierde las verificaciones en tiempo de compilación.** Si la implementación se nombra en un archivo, el compilador no puede verificar que exista ni que coincida con la interfaz.

## Solución

Define la interfaz en un lugar que no dependa de ninguna implementación. Escribe cada implementación en su propio módulo. Crea una fábrica de plugins que, al arrancar, lea una entrada de configuración para la interfaz, cargue la implementación nombrada, verifique que cumple la interfaz y devuelva una instancia. Todo el código que necesita el servicio se lo pide a la fábrica (o recibe la instancia de quien se la pidió a la fábrica) y nunca nombra una clase concreta.

Los participantes son:

- **Interfaz separada**: el contrato, como `TaxCalculator`, definido en un paquete del que dependen las implementaciones y no al revés.
- **Implementaciones plugin**: módulos que implementan la interfaz, cada uno posiblemente con sus propias dependencias.
- **Configuración**: un archivo, una variable de entorno o un servicio que mapea la interfaz a una implementación para este entorno.
- **Fábrica de plugins**: lee la configuración, carga y valida la implementación y la construye. Fowler señala que normalmente es un solo mecanismo reutilizable que comparten muchas interfaces.
- **Clientes**: el código que usa la interfaz y no sabe qué implementación recibió.

El enlace ocurre una vez, en el momento de la configuración, que en la práctica significa al arrancar. Eso distingue al Plugin del [Configurador de componentes](../configurador-de-componentes/), que gestiona componentes que van y vienen mientras se ejecuta el proceso, y de la [Estrategia](../estrategia/), donde el código mismo elige entre variantes que ya conoce.

## Estructura

```mermaid
classDiagram
    class TaxCalculator {
        <<interface>>
        +calculate(invoice) Promise~TaxResult~
    }
    class CommercialTaxEngine
    class CanadianTaxProvider
    class FixedRateTax
    class PluginFactory {
        +get(key) Promise~T~
    }
    class PluginConfig {
        tax: module path and options
    }
    class InvoiceService {
        +issue(draft) Promise~Invoice~
    }
    TaxCalculator <|.. CommercialTaxEngine
    TaxCalculator <|.. CanadianTaxProvider
    TaxCalculator <|.. FixedRateTax
    PluginFactory ..> PluginConfig : reads
    PluginFactory ..> TaxCalculator : loads implementation of
    InvoiceService --> TaxCalculator : uses
```

`InvoiceService` apunta solo a la interfaz `TaxCalculator`. La fábrica de plugins lee la configuración del entorno actual, importa el módulo que nombra y devuelve una instancia tipada como `TaxCalculator`. Ninguna de las tres implementaciones se referencia desde el código de facturas, así que cada despliegue carga exactamente una de ellas.

## Ejemplo

La interfaz separada vive en su propio módulo pequeño. Las implementaciones la importan; ella no importa nada de ellas.

```typescript
// tax/tax-calculator.ts
export interface InvoiceLine {
  sku: string;
  description: string;
  amountCents: number;
  taxCode: string; // for example "SAAS" or "PROFESSIONAL_SERVICES"
}

export interface TaxableInvoice {
  customerCountry: string;
  customerRegion?: string;
  customerTaxId?: string;
  lines: readonly InvoiceLine[];
}

export interface TaxResult {
  totalTaxCents: number;
  lines: readonly { sku: string; rate: number; taxCents: number }[];
}

export interface TaxCalculator {
  calculate(invoice: TaxableInvoice): Promise<TaxResult>;
}

/** Every tax plugin module default-exports a factory with this shape. */
export type TaxPluginFactory = (options: Record<string, string>) => TaxCalculator;
```

Dos implementaciones, cada una en su propio módulo. El plugin de prueba es trivial; el de producción envuelve una API HTTP y es dueño de sus credenciales.

```typescript
// tax/plugins/fixed-rate.ts
import type { TaxPluginFactory } from "../tax-calculator.js";

const create: TaxPluginFactory = (options) => {
  const rate = Number(options.rate ?? "0.1");
  return {
    async calculate(invoice) {
      const lines = invoice.lines.map((l) => ({ sku: l.sku, rate, taxCents: Math.round(l.amountCents * rate) }));
      return { totalTaxCents: lines.reduce((sum, l) => sum + l.taxCents, 0), lines };
    },
  };
};
export default create;
```

```typescript
// tax/plugins/commercial-engine.ts
import type { TaxPluginFactory, TaxResult } from "../tax-calculator.js";

const create: TaxPluginFactory = ({ baseUrl, apiKeyEnv }) => {
  const apiKey = process.env[apiKeyEnv ?? ""];
  if (!baseUrl || !apiKey) throw new Error("commercial-engine plugin needs baseUrl and an API key");

  return {
    async calculate(invoice) {
      const response = await fetch(new URL("/v1/calculations", baseUrl), {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify(invoice),
        signal: AbortSignal.timeout(3_000),
      });
      if (!response.ok) throw new Error(`tax engine returned ${response.status}`);
      return (await response.json()) as TaxResult;
    },
  };
};
export default create;
```

La fábrica de plugins es genérica: sabe leer la configuración, importar un módulo, validarlo y guardar la instancia en caché. No sabe nada de impuestos.

```typescript
// plugins/plugin-factory.ts
import { readFile } from "node:fs/promises";

interface PluginEntry { module: string; options?: Record<string, string> }
type PluginConfig = Record<string, PluginEntry>;

export class PluginFactory {
  private readonly instances = new Map<string, Promise<unknown>>();

  private constructor(private readonly config: PluginConfig) {}

  static async fromFile(path: string): Promise<PluginFactory> {
    return new PluginFactory(JSON.parse(await readFile(path, "utf8")) as PluginConfig);
  }

  get<T>(key: string, isValid: (candidate: unknown) => candidate is T): Promise<T> {
    let instance = this.instances.get(key);
    if (!instance) {
      instance = this.load(key, isValid);
      this.instances.set(key, instance);
    }
    return instance as Promise<T>;
  }

  private async load<T>(key: string, isValid: (candidate: unknown) => candidate is T): Promise<T> {
    const entry = this.config[key];
    if (!entry) throw new Error(`No plugin configured for "${key}"`);

    const mod = (await import(entry.module)) as { default?: unknown };
    if (typeof mod.default !== "function") {
      throw new Error(`Plugin module ${entry.module} must default-export a factory function`);
    }
    const instance: unknown = mod.default(entry.options ?? {});
    if (!isValid(instance)) {
      throw new Error(`Plugin ${entry.module} does not implement the "${key}" interface`);
    }
    return instance;
  }
}
```

Cada entorno tiene su propio archivo de configuración, que elige el despliegue. Producción usa el motor comercial; las pruebas usan la tasa fija.

```json
{
  "tax": {
    "module": "./tax/plugins/commercial-engine.js",
    "options": { "baseUrl": "https://tax-engine.example.com", "apiKeyEnv": "TAX_ENGINE_KEY" }
  }
}
```

El arranque le pide una vez a la fábrica y pasa el resultado a los servicios que lo necesitan. El servicio de facturas es una clase ordinaria que recibe un `TaxCalculator` en su constructor:

```typescript
// main.ts
import type { TaxCalculator, TaxableInvoice } from "./tax/tax-calculator.js";
import { PluginFactory } from "./plugins/plugin-factory.js";

const isTaxCalculator = (c: unknown): c is TaxCalculator =>
  typeof c === "object" && c !== null && typeof (c as TaxCalculator).calculate === "function";

class InvoiceService {
  constructor(private readonly tax: TaxCalculator) {}

  async issue(draft: TaxableInvoice & { customerId: string }) {
    const subtotal = draft.lines.reduce((sum, l) => sum + l.amountCents, 0);
    const tax = await this.tax.calculate(draft);
    return { customerId: draft.customerId, subtotalCents: subtotal, taxCents: tax.totalTaxCents, totalCents: subtotal + tax.totalTaxCents };
  }
}

const plugins = await PluginFactory.fromFile(process.env.PLUGIN_CONFIG ?? "./config/plugins.production.json");
const invoices = new InvoiceService(await plugins.get("tax", isTaxCalculator));

const invoice = await invoices.issue({
  customerId: "cus_311",
  customerCountry: "US",
  customerRegion: "WA",
  lines: [{ sku: "PLAN-TEAM", description: "Team plan, annual", amountCents: 120_000, taxCode: "SAAS" }],
});
console.log(invoice.totalCents);
```

Agregar el proveedor australiano ahora es un módulo nuevo más un archivo de configuración para ese despliegue. El servicio de facturas, el generador de cotizaciones y la calculadora de reembolsos no cambian, y el bundle de producción en Estados Unidos nunca carga el SDK australiano.

## Cuándo usarlo

- La implementación detrás de una interfaz depende del entorno: producción, staging, desarrollo local, pruebas o región.
- Las implementaciones arrastran dependencias pesadas, con licencia o específicas de una plataforma que solo deberían cargarse donde se necesitan.
- Quienes operan deberían poder cambiar de implementación mediante la configuración, sin un cambio de código.
- Terceros u otros equipos aportan implementaciones de una interfaz que publicas, como en un editor, una herramienta de compilación o una plataforma de pagos.
- Quieres que las pruebas se ejecuten contra un [Stub de servicio](../stub-de-servicio/) seleccionado por la configuración en lugar de por condicionales dispersos por el código.

## Cuándo no usarlo

- Hay una sola implementación y ninguna perspectiva realista de otra. Impórtala directamente.
- Las variantes son todas tuyas, se distribuyen en la misma compilación y las eligen reglas de negocio en tiempo de ejecución. Usa la [Estrategia](../estrategia/) con un registro.
- Los componentes deben cargarse, pausarse y reemplazarse mientras se ejecuta el proceso. Eso es el [Configurador de componentes](../configurador-de-componentes/).
- Ya usas un contenedor de [Inyección de dependencias](../inyección-de-dependencias/) cuya raíz de composición puede elegir las implementaciones por entorno. Una fábrica de plugins separada lo duplica.
- No puedes aceptar perder la verificación en tiempo de compilación del enlace (por ejemplo, en código crítico para la seguridad), o no puedes permitir que se cargue código que no forma parte de la compilación firmada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El código de negocio depende solo de interfaces | El enlace se verifica al arrancar, no en tiempo de compilación |
| Las implementaciones varían por entorno sin cambios de código | La configuración se vuelve parecida al código y necesita revisión, versionado y pruebas |
| Solo se cargan la implementación necesaria y sus dependencias | Depurar requiere saber qué plugin cargó un despliegue dado |
| Terceros pueden extender el sistema sin acceso al código fuente | Una interfaz de plugins publicada es difícil de cambiar sin romper los plugins |
| Las pruebas intercambian stubs mediante la configuración, no con condicionales | La carga dinámica puede complicar el empaquetado, el tree shaking y la revisión de seguridad |

La tensión central está entre el desacoplamiento y la capacidad de verificación. Sacar del código la elección de la implementación elimina las dependencias en tiempo de compilación y permite que cada despliegue elija lo que necesita, y también mueve los errores del compilador al arranque. Recupera la seguridad validando cada plugin en cuanto se carga, fallando rápido si la configuración está mal y registrando a qué implementación se resolvió cada interfaz.

## Notas de implementación

- **Falla al arrancar, no en el primer uso.** Resuelve todos los plugins configurados durante el arranque para que una ruta de módulo equivocada detenga el despliegue de inmediato.
- **Valida la forma.** Una guarda de tipo en tiempo de ejecución (o un esquema) es la única verificación que tienes; haz que tenga sentido.
- **Mantén el paquete de la interfaz pequeño y estable.** Los plugins dependen de él, así que cada cambio es un cambio incompatible para alguien. Versiónalo de forma explícita si terceros lo implementan.
- **Prefiere pasar la instancia a llamar a la fábrica en todas partes.** Llamar a la fábrica desde lo profundo del código de negocio la convierte en un [Localizador de servicios](../localizador-de-servicios/). Resuelve los plugins en la raíz de composición e inyéctalos.
- **Cuida tu bundler.** Un `import()` dinámico con una ruta calculada puede no empaquetarse automáticamente; distribuye los módulos de los plugins junto al bundle o mapea las claves a importaciones estáticas por cada destino de compilación.
- **Trata los plugins de terceros como no fiables.** Los plugins en proceso se ejecutan con tus privilegios. Los sistemas que hospedan muchos plugins de terceros a menudo los aíslan en procesos separados, como hace Visual Studio Code con su host de extensiones.
- **Registra la resolución.** Una línea por interfaz al arrancar (`tax -> commercial-engine`) ahorra horas de depurar «¿cuál está usando?».

## Usos conocidos

- El ejemplo de PoEAA de Fowler usa el Plugin para elegir un generador de IDs: un contador en memoria para las pruebas y una secuencia de base de datos en producción.
- `java.util.ServiceLoader` de Java descubre implementaciones de una interfaz de servicio a partir de archivos de configuración en el class path; los drivers de JDBC (Java Database Connectivity) se encuentran así.
- Los plugins de webpack y de ESLint implementan interfaces documentadas y se nombran en un archivo de configuración.
- Las extensiones de Visual Studio Code declaran puntos de contribución en un manifiesto y se cargan en un proceso de host de extensiones separado.
- Las extensiones de los navegadores, los formatos de plug-ins de audio y los editores de imágenes con plug-ins de filtros siguen todos la misma forma.

## Patrones relacionados

- [Interfaz separada](../interfaz-separada/): la interfaz que implementa un plugin; el Plugin es el mecanismo que aporta la implementación.
- [Localizador de servicios](../localizador-de-servicios/): un registro al que los clientes le piden servicios; una fábrica de plugins a menudo queda envuelta por uno, con los mismos riesgos de dependencias ocultas.
- [Inyección de dependencias](../inyección-de-dependencias/): una forma alternativa de enlazar implementaciones en la raíz de composición; los contenedores a menudo leen el mismo tipo de configuración.
- [Configurador de componentes](../configurador-de-componentes/): agrega carga, suspensión y descarga en tiempo de ejecución encima del enlace al estilo plugin.
- [Arquitectura de microkernel](../arquitectura-de-microkernel/): una arquitectura construida en torno a un núcleo mínimo y plugins.
- [Estrategia](../estrategia/): algoritmos intercambiables elegidos por el código; un plugin lo elige la configuración.
- [Stub de servicio](../stub-de-servicio/): un plugin común en las pruebas que ocupa el lugar de un servicio externo.
- [Registro](../registro/): un lugar bien conocido para encontrar objetos compartidos, a menudo poblado con instancias de plugins.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La fuente del patrón Plugin. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Plugin», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/plugin.html>
- Martin Fowler, «Separated Interface», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/separatedInterface.html>
- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», martinfowler.com, 2004. Compara la localización de servicios al estilo plugin con la inyección de dependencias. <https://martinfowler.com/articles/injection.html>
- Oracle, «ServiceLoader», documentación de la API de Java SE 8. <https://docs.oracle.com/javase/8/docs/api/java/util/ServiceLoader.html>
- Documentación de Visual Studio Code, «Contribution Points». <https://code.visualstudio.com/api/references/contribution-points>
- Documentación de webpack, «Plugins». <https://webpack.js.org/concepts/plugins/>
- Wikipedia, «Plug-in (computing)». <https://en.wikipedia.org/wiki/Plug-in_(computing)>
