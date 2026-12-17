---
title: Rama por abstracción
slug: rama-por-abstracción
category: microservices
kind: pattern
summary: Reemplaza un componente grande en pasos pequeños y siempre publicables poniendo una abstracción frente a él, construyendo la nueva implementación detrás de esa abstracción, cambiando a quienes llaman y luego borrando la antigua.
aliases:
  - BbA
  - Branch by Abstraction
tags:
  - refactoring
  - migration
  - trunk-based-development
  - continuous-delivery
  - microservices
related:
  - aplicación-higuera-estranguladora
  - interruptor-de-funcionalidades
  - ejecución-en-paralelo
  - desarrollo-basado-en-el-tronco
  - rama-de-funcionalidad-de-larga-vida
  - expandir-y-contraer
  - inyección-de-dependencias
  - costura
---
# Rama por abstracción

## Resumen

La rama por abstracción te permite cambiar una pieza grande de un sistema mientras todos siguen haciendo commits a la línea principal y el software sigue siendo publicable. Introduces una capa de abstracción frente al componente que quieres reemplazar, apuntas a cada quien llama hacia la abstracción, escribes la nueva implementación detrás de ella, cambias a quienes llaman (a menudo con un interruptor) y finalmente borras la antigua implementación. La «rama» vive en el código, no en el control de versiones.

## También conocido como

BbA (Branch by Abstraction). Paul Hammant introdujo el nombre en una entrada de blog de 2007, dándole el crédito de acuñarlo a Stacy Curl y señalando que la práctica en sí era más antigua. Jez Humble y Martin Fowler escribieron sobre ella después, y Sam Newman la describe como una de las formas principales de extraer un servicio de un monolito.

## Intención

Hacer posible el reemplazo prolongado de un componente profundamente incrustado sin una rama de control de versiones de larga vida, para que el trabajo se integre de forma continua, se entregue de forma continua y pueda pausarse o revertirse en cualquier paso.

## Problema

Tu sistema de gestión de pedidos calcula el impuesto sobre ventas con un módulo de 4000 líneas que se escribió cuando la empresa vendía en un solo país. Se llama desde el checkout, desde la facturación, desde el flujo de reembolsos y desde un proceso nocturno de conciliación. El negocio ahora vende en doce países, y el equipo decidió mover el cálculo de impuestos a un servicio de impuestos dedicado a cargo de otro equipo.

El plan obvio es crear una rama `tax-service-migration`, arrancar el módulo antiguo, conectar las llamadas al servicio nuevo y fusionar cuando todo funcione. Ese plan tarda tres meses. Durante esos meses, otras personas desarrolladoras siguen cambiando el checkout y la facturación en la línea principal. Cada semana la rama de migración se aleja más de la realidad, las fusiones se vuelven más difíciles y nadie puede publicar el trabajo parcial porque es todo o nada. Cuando la rama por fin se fusiona, llega como un cambio enorme que es difícil de revisar y más difícil de revertir. Este es el antipatrón de la [Rama de funcionalidad de larga vida](../rama-de-funcionalidad-de-larga-vida/), y es exactamente lo que el [desarrollo basado en el tronco](https://en.wikipedia.org/wiki/Trunk-based_development) intenta evitar.

Necesitas una forma de hacer un cambio de tres meses como una serie de cambios de un día, cada uno de los cuales pueda fusionarse, probarse y desplegarse por sí solo.

## Contexto y fuerzas

- **El componente se usa mucho.** Quienes llaman están repartidos por todo el código, así que no puedes cambiarlo en un commit pequeño.
- **El reemplazo tarda semanas o meses.** Lo que sea que hagas tiene que sobrevivir muchas publicaciones en un estado a medio terminar.
- **La línea principal debe seguir siendo publicable.** La integración continua y la entrega continua dependen de ello.
- **Otros equipos siguen cambiando el mismo código.** Aislar el trabajo en una [rama](https://en.wikipedia.org/wiki/Branching_(version_control)) cambia la comodidad de hoy por el dolor de fusión de mañana.
- **Quieres una forma de volver atrás.** Si la nueva implementación se porta mal en producción, volver atrás debería llevar minutos, no una reversión de tres meses de trabajo.
- **Las abstracciones cuestan algo.** Una interfaz extra y una indirección extra son estorbo si sobreviven a su propósito.

## Solución

Crea la rama dentro del código en lugar de dentro del control de versiones. La técnica avanza en una secuencia de pasos pequeños y seguros por separado:

1. **Introduce la abstracción.** Define una interfaz que capture lo que quienes llaman necesitan del componente. Envuelve la implementación existente para que cumpla la interfaz.
2. **Mueve a quienes llaman a la abstracción.** Cambia a quienes llaman uno a la vez para que dependan de la interfaz en lugar del módulo concreto. Cada cambio es una pequeña refactorización que preserva el comportamiento, así que puede fusionarse y entregarse de inmediato.
3. **Construye la nueva implementación.** Escribe el reemplazo detrás de la misma interfaz. Está desplegado pero dormido, o solo lo ejercitan las pruebas.
4. **Cambia.** Enruta las llamadas a la nueva implementación, normalmente mediante un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) para que puedas cambiar por inquilino, por región o por porcentaje del tráfico, y volver atrás al instante.
5. **Quita la antigua implementación.** Una vez que la nueva haya cargado todo el tráfico el tiempo suficiente para ganarse la confianza, borra el código heredado y el interruptor.
6. **Opcionalmente, quita la abstracción.** Si la interfaz ya no se gana su lugar, intégrala en línea. A menudo se queda, porque se volvió una [Costura](../costura/) útil para las pruebas.

Los participantes son:

- **Quienes llaman**: el código que antes dependía directamente del componente heredado.
- **Abstracción**: la interfaz que cumplen ambas implementaciones. Describe lo que necesitan quienes llaman, no cómo resulta que lo hace el módulo heredado.
- **Implementación heredada**: el componente existente, envuelto para cumplir la abstracción.
- **Nueva implementación**: el reemplazo, a menudo un cliente de un servicio nuevo cuando la meta es extraer un microservicio.
- **Interruptor**: el mecanismo que elige una implementación en tiempo de ejecución, típicamente un envoltorio consciente del interruptor o una configuración de [Inyección de dependencias](../inyección-de-dependencias/).

Distingue esto de la [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/). Una higuera estranguladora intercepta las llamadas en el perímetro de un sistema (un proxy HTTP, un enrutador de mensajes) y las desvía a código nuevo. La rama por abstracción trabaja dentro del código, así que encaja cuando lo que quieres reemplazar se llama desde dentro del monolito en lugar de desde afuera. Las dos a menudo se usan juntas. También difiere de [Expandir y contraer](../expandir-y-contraer/), que cambia una interfaz o un esquema en su lugar admitiendo temporalmente ambas formas; la rama por abstracción cambia la implementación detrás de una interfaz estable.

## Estructura

```mermaid
flowchart LR
    C1[Checkout] --> A
    C2[Invoicing] --> A
    C3[Refunds] --> A
    A[TaxCalculator abstraction] --> S{Toggle-aware switch}
    S -->|flag off| L[Legacy in-process tax module]
    S -->|flag on| N[Tax service client]
    N --> TS[(Tax service)]
```

Cada quien llama le habla a la abstracción `TaxCalculator`. Detrás de ella, un interruptor decide qué implementación atiende cada llamada. Al inicio de la migración el interruptor siempre elige el módulo heredado; al final siempre elige el cliente nuevo, y la caja heredada se borra. Entre tanto, ambos existen en producción al mismo tiempo, que es todo el punto: la línea principal contiene ambas «ramas», y el interruptor elige entre ellas.

## Ejemplo

Quienes llaman en el sistema de pedidos antes importaban directamente un módulo heredado. El primer commit introduce la abstracción y un adaptador alrededor del código heredado.

```typescript
// tax/tax-calculator.ts
export type TaxCategory = "standard" | "reduced" | "exempt";

export interface TaxableLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
  category: TaxCategory;
}

export interface TaxRequest {
  orderId: string;
  tenantId: string;
  destination: { country: string; region: string; postalCode: string };
  lines: TaxableLine[];
}

export interface TaxQuote {
  totalTaxCents: number;
  lines: Array<{ sku: string; taxCents: number }>;
  calculatedBy: "legacy" | "tax-service";
}

export interface TaxCalculator {
  quote(request: TaxRequest): Promise<TaxQuote>;
}
```

```typescript
// tax/legacy-tax-calculator.ts
import * as legacyTax from "../legacy/tax-engine.js";
import type { TaxCalculator, TaxQuote, TaxRequest } from "./tax-calculator.js";

export class LegacyTaxCalculator implements TaxCalculator {
  async quote(request: TaxRequest): Promise<TaxQuote> {
    // The legacy engine is synchronous and takes its own record shape.
    const result = legacyTax.computeOrderTax({
      id: request.orderId,
      stateCode: request.destination.region,
      zip: request.destination.postalCode,
      items: request.lines.map((l) => ({
        code: l.sku,
        qty: l.quantity,
        price: l.unitPriceCents / 100,
        exempt: l.category === "exempt",
        reduced: l.category === "reduced",
      })),
    });
    return {
      totalTaxCents: Math.round(result.total * 100),
      lines: result.items.map((i) => ({ sku: i.code, taxCents: Math.round(i.tax * 100) })),
      calculatedBy: "legacy",
    };
  }
}
```

Luego se mueve a quienes llaman uno por uno, cada uno en su propio commit pequeño. El checkout, por ejemplo, ahora recibe un `TaxCalculator` en lugar de importar el motor heredado:

```typescript
// checkout/checkout-service.ts
import type { TaxCalculator, TaxRequest } from "../tax/tax-calculator.js";

export class CheckoutService {
  constructor(private readonly tax: TaxCalculator) {}

  async totals(request: TaxRequest): Promise<{ subtotalCents: number; taxCents: number }> {
    const subtotalCents = request.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    const quote = await this.tax.quote(request);
    return { subtotalCents, taxCents: quote.totalTaxCents };
  }
}
```

Semanas después, el servicio de impuestos existe. La nueva implementación es un cliente para él, y un interruptor decide por inquilino qué implementación usar:

```typescript
// tax/tax-service-calculator.ts
import type { TaxCalculator, TaxQuote, TaxRequest } from "./tax-calculator.js";

export class TaxServiceCalculator implements TaxCalculator {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 1_500) {}

  async quote(request: TaxRequest): Promise<TaxQuote> {
    const response = await fetch(`${this.baseUrl}/v1/quotes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`tax service returned ${response.status}`);
    const body = (await response.json()) as { total_tax_cents: number; lines: Array<{ sku: string; tax_cents: number }> };
    return {
      totalTaxCents: body.total_tax_cents,
      lines: body.lines.map((l) => ({ sku: l.sku, taxCents: l.tax_cents })),
      calculatedBy: "tax-service",
    };
  }
}

// tax/switching-tax-calculator.ts
export interface FeatureFlags {
  isEnabled(flag: string, context: { tenantId: string }): boolean;
}

export class SwitchingTaxCalculator implements TaxCalculator {
  constructor(
    private readonly legacy: TaxCalculator,
    private readonly replacement: TaxCalculator,
    private readonly flags: FeatureFlags,
  ) {}

  quote(request: TaxRequest): Promise<TaxQuote> {
    const useNew = this.flags.isEnabled("tax-service-cutover", { tenantId: request.tenantId });
    return (useNew ? this.replacement : this.legacy).quote(request);
  }
}
```

La raíz de composición es el único lugar que sabe que existen ambas implementaciones:

```typescript
// main.ts
const flags: FeatureFlags = createFlagClient(process.env.FLAGS_URL ?? "http://flags.internal");
const taxCalculator: TaxCalculator = new SwitchingTaxCalculator(
  new LegacyTaxCalculator(),
  new TaxServiceCalculator(process.env.TAX_SERVICE_URL ?? "http://tax.internal"),
  flags,
);

const checkout = new CheckoutService(taxCalculator);
const invoicing = new InvoicingService(taxCalculator);
const refunds = new RefundService(taxCalculator);

declare function createFlagClient(url: string): FeatureFlags;
```

El despliegue avanza inquilino por inquilino. Cuando cada inquilino haya funcionado sobre el servicio de impuestos durante unos cuantos ciclos de facturación, un último commit borra `LegacyTaxCalculator`, `SwitchingTaxCalculator`, el flag y el directorio `legacy/tax-engine`, y conecta `TaxServiceCalculator` directo en la raíz de composición. (Las referencias a `process` suponen un entorno de ejecución de Node.js con sus definiciones de tipos instaladas.)

## Cuándo usarlo

- Estás reemplazando un componente que usan muchos de quienes llaman, y el trabajo tardará más de uno o dos días.
- Tu equipo practica el desarrollo basado en el tronco o la entrega continua y quiere seguir haciéndolo durante la migración.
- Estás extrayendo funcionalidad de un monolito a un microservicio, y la funcionalidad se invoca desde dentro del monolito en lugar de mediante un punto de entrada externo.
- Estás cambiando una biblioteca o un framework (un mapeador objeto-relacional, una biblioteca de registro, un SDK de pagos) que se usa en todo el código.
- Quieres la opción de volver atrás rápido si la nueva implementación se porta mal en producción.

## Cuándo no usarlo

- El cambio es lo bastante pequeño para terminarse y fusionarse en una rama de vida corta. La abstracción sería ceremonia.
- Al componente solo se llega desde fuera del sistema, mediante HTTP o mensajes. Una [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/) que redirige el tráfico en el borde es más simple.
- No existe una interfaz común sensata porque el nuevo diseño cambia lo que deben hacer quienes llaman, no solo cómo se hace. Rediseña primero a quienes llaman, o planifica un cambio de [Expandir y contraer](../expandir-y-contraer/) de la interfaz misma.
- Las implementaciones antigua y nueva no pueden coexistir de forma segura, por ejemplo, porque ambas escribirían los mismos datos en formatos incompatibles y no tienes un plan para sincronizarlas.
- Al equipo le falta la disciplina para terminar. Una rama por abstracción a medias deja dos implementaciones y un interruptor en el código de forma indefinida, lo que es peor que cualquiera de las dos por sí sola.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada paso se fusiona a la línea principal y es publicable | Agrega una interfaz, un interruptor y una segunda implementación mientras dura |
| Sin rama de larga vida, así que sin dolor de fusión | Ambas implementaciones deben mantenerse y probarse durante la migración |
| Devolver es voltear un interruptor, no una reversión | La abstracción puede filtrar supuestos heredados si se extrae sin cuidado |
| El trabajo puede pausarse y reanudarse sin pérdida | El código muerto y los interruptores antiguos se acumulan si nadie termina la limpieza |
| Da un lugar natural para comparar implementaciones con una [Ejecución en paralelo](../ejecución-en-paralelo/) | Los datos de los que es dueño el componente pueden necesitar su propia estrategia de migración |

La tensión central está entre la seguridad durante la migración y la simplicidad después. La abstracción y el interruptor son andamios: hacen que cada estado intermedio sea entregable y reversible, y son estorbo en el momento en que termina la migración. El patrón solo vale la pena cuando tratas el borrado final como parte del trabajo, lo programas y vigilas la edad del interruptor para que «temporal» no se vuelva permanente en silencio.

## Notas de implementación

- **Diseña la abstracción desde el lado de quienes llaman.** Escribe la interfaz alrededor de lo que necesitan quienes llaman. Si la extraes mecánicamente de las funciones públicas del módulo heredado, horneas el diseño antiguo en el nuevo, y el reemplazo termina emulando rarezas.
- **Mantén los commits sin cambios de comportamiento hasta el cambio.** Los pasos 1 a 3 no deberían cambiar ningún comportamiento observable. Eso los hace fáciles de revisar y seguros de desplegar cualquier día.
- **Prefiere un cambio de grano fino.** Un interruptor por inquilino o por solicitud te permite exponer primero una rebanada pequeña del tráfico. El artículo de Hodgson sobre los interruptores de funcionalidades los llama interruptores de publicación y argumenta a favor de mantenerlos de vida corta.
- **Verifica antes de cambiar.** Ejecuta ambas implementaciones y compara los resultados con una [Ejecución en paralelo](../ejecución-en-paralelo/) (Newman llama a esta combinación «verify branch by abstraction»). Los desajustes encontrados en modo sombra no cuestan nada.
- **Planea para los datos.** Si el componente heredado es dueño de tablas, decide si el servicio nuevo las lee durante la transición, las copia con la [Captura de datos de cambios](../captura-de-datos-de-cambios/) o toma las escrituras en el momento del cambio. La abstracción del código no resuelve por sí sola el problema de los datos.
- **Cuidado con que la abstracción se vuelva permanente por accidente.** Rastrea el interruptor en un registro con un dueño y una fecha de expiración.
- **Evita que el estilo antiguo crezca.** Humble cita la regla de un colega: nunca agregues usos nuevos de la implementación heredada, aunque sea más rápido. Una revisión de compilación que falla cuando sube el recuento de sitios de llamada heredados mantiene la migración avanzando en una sola dirección.
- **Prueba ambas implementaciones contra la misma suite.** Una prueba de contrato compartida para la interfaz atrapa las diferencias temprano.

## Usos conocidos

- La entrada original de Paul Hammant usa un cambio de Hibernate a iBatis en miles de clases como su ilustración de un cambio que de otro modo justificaría una rama de larga vida.
- El artículo de 2011 de Jez Humble describe al equipo detrás del servidor de entrega continua Go pasando de iBatis a Hibernate una clase de repositorio a la vez, y de plantillas Velocity a JRuby on Rails una página a la vez, mientras hacía commits a la línea principal varias veces al día.
- *Monolith to Microservices* de Sam Newman la presenta como una técnica principal para extraer servicios cuya funcionalidad se llama desde lo profundo de un monolito.
- El sitio trunkbaseddevelopment.com la lista como una práctica central para los equipos que hacen commits a una sola línea principal.

## Patrones relacionados

- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): reemplaza un sistema interceptando las llamadas en su borde; la rama por abstracción hace el mismo trabajo para las llamadas dentro del código.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): el mecanismo habitual para cambiar entre la implementación antigua y la nueva.
- [Ejecución en paralelo](../ejecución-en-paralelo/): ejecuta ambas implementaciones detrás de la abstracción y compara sus resultados antes de que confíes en la nueva.
- [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/): el flujo de trabajo que hace necesaria la rama por abstracción y que ella hace posible.
- [Rama de funcionalidad de larga vida](../rama-de-funcionalidad-de-larga-vida/): el antipatrón que reemplaza esta técnica.
- [Expandir y contraer](../expandir-y-contraer/): cambia una interfaz o un esquema en pasos compatibles, mientras que la rama por abstracción cambia la implementación detrás de una interfaz estable.
- [Inyección de dependencias](../inyección-de-dependencias/): una forma limpia de elegir la implementación en la raíz de composición.
- [Costura](../costura/): la abstracción que introduces es una costura, y a menudo sigue siendo útil para las pruebas después de la migración.

## Referencias y lecturas adicionales

- Paul Hammant, «Introducing Branch By Abstraction», paulhammant.com, 2007. <https://paulhammant.com/blog/branch_by_abstraction.html>
- Martin Fowler, «BranchByAbstraction», martinfowler.com, 2014. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Jez Humble, «Make Large Scale Changes Incrementally with Branch By Abstraction», continuousdelivery.com, 2011. <https://continuousdelivery.com/2011/05/make-large-scale-changes-incrementally-with-branch-by-abstraction/>
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019, capítulo 3. <https://samnewman.io/books/monolith-to-microservices/>
- Paul Hammant y colaboradores, «Branch by Abstraction», trunkbaseddevelopment.com. <https://trunkbaseddevelopment.com/branch-by-abstraction/>
- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Danilo Sato, «ParallelChange», martinfowler.com, 2014. <https://martinfowler.com/bliki/ParallelChange.html>
- Jez Humble y David Farley, *Continuous Delivery*, Addison-Wesley, 2010.
- Wikipedia, «Trunk-based development». <https://en.wikipedia.org/wiki/Trunk-based_development>
