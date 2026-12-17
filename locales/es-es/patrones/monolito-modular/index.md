---
title: Monolito modular
slug: monolito-modular
category: architecture
kind: pattern
summary: Despliega la aplicación como una sola unidad, pero divídela por dentro en módulos con fronteras firmes que son dueños de sus datos y que se hablan solo mediante interfaces públicas explícitas.
aliases:
  - Modulito
  - Arquitectura monolítica modular
  - Modular Monolith
  - Modulith
  - Modular Monolithic Architecture
tags:
  - architecture-style
  - modularity
  - boundaries
  - domain-driven-design
related:
  - arquitectura-monolítica
  - arquitectura-de-microservicios
  - contexto-delimitado
  - módulo
  - gran-bola-de-lodo
  - arquitectura-de-cortes-verticales
  - ocultamiento-de-información
  - función-de-aptitud-de-arquitectura
---
# Monolito modular

## Resumen

Un monolito modular es una sola aplicación desplegable cuyo código está dividido en módulos según fronteras de negocio, cada uno con una interfaz pública pequeña, detalles internos privados y su propia porción de los datos. Los módulos se llaman entre sí dentro del proceso, o intercambian eventos dentro del proceso, pero nunca meten la mano en los detalles internos ni en las tablas de otro. Obtienes la mayoría de los beneficios de diseño de las fronteras de servicio y conservas la simplicidad de un solo build, un solo despliegue y una sola transacción de base de datos cuando la necesitas.

## También conocido como

Modulith (una contracción que usan Spring Modulith y otros), arquitectura monolítica modular. Simon Brown, Kamil Grzybek y el equipo de ingeniería de Shopify están entre quienes popularizaron el término.

## Intención

Conservar la simplicidad operativa de una [Arquitectura monolítica](../arquitectura-monolítica/) y evitar que se degrade en una [Gran bola de lodo](../gran-bola-de-lodo/), imponiendo fronteras de módulo alineadas con el dominio que sean baratas de cambiar ahora y baratas de extraer como servicios después.

## Problema

Una empresa de cajas por suscripción opera una sola aplicación en TypeScript: catálogo, suscripciones, facturación, preparación de pedidos y atención a clientes, todo en una base de código sobre una base de datos. A los dos años, un cambio en cómo facturación calcula el prorrateo rompe el tablero de atención a clientes, porque el código de atención lee directamente la tabla `invoices` y depende de una columna que facturación acaba de renombrar. El código de preparación de pedidos importa una función auxiliar de lo más profundo de la carpeta de suscripciones, así que una refactorización ahí hace fallar las pruebas de preparación de pedidos. Nadie sabe decir qué código es «dueño» de la dirección de un cliente.

El equipo considera los microservicios. Pero son quince ingenieros, despliegan muchas veces al día sin problemas, y la idea de reemplazar una transacción SQL («cobra la tarjeta y marca la caja como pagada») por una saga distribuida entre dos servicios no les atrae. Su problema no es el despliegue ni el escalamiento. Su problema es que nada impide que una parte del código dependa de los detalles internos de cualquier otra.

## Contexto y fuerzas

- **El acoplamiento es el dolor real.** Los cambios se propagan de forma impredecible porque no hay fronteras impuestas.
- **La distribución es cara.** Los microservicios agregarían fallas de red, consistencia eventual y una plataforma de operaciones que el equipo todavía no necesita.
- **Las fronteras todavía se están descubriendo.** Mover una responsabilidad entre módulos debería ser una refactorización, no una migración entre equipos.
- **Flexibilidad futura.** Algún día una capacidad podría necesitar escalamiento o propiedad independientes, así que su extracción debería ser posible sin reescribirla.
- **Límites del lenguaje.** La mayoría de los lenguajes, TypeScript incluido, no impiden que una carpeta importe otra; las fronteras necesitan herramientas y disciplina.
- **La tentación de la base de datos compartida.** Una sola base de datos facilita los joins entre módulos, y esos joins son justo el acoplamiento que quieres evitar.

## Solución

Divide la aplicación en módulos alineados con las capacidades de negocio o con los [Contextos delimitados](../contexto-delimitado/), no con capas técnicas. Cada módulo es una rebanada vertical que contiene su propia lógica de dominio, su persistencia y su API. Luego impón tres reglas:

1. **Solo la interfaz pública.** Cada módulo expone una API pequeña y explícita (una fachada, un conjunto de comandos y consultas, y los eventos que publica). Todo lo demás es privado. Esto es el [Ocultamiento de información](../ocultamiento-de-información/) aplicado a la escala de un subsistema.
2. **Propiedad de los datos.** Cada módulo es dueño de sus tablas (idealmente de un esquema separado) y ningún otro módulo las lee ni las escribe. Los datos cruzan las fronteras solo mediante la API pública o los eventos.
3. **Dependencias controladas.** Las dependencias entre módulos forman un grafo dirigido acíclico que escribes y verificas de forma automática. Los ciclos se eliminan refactorizando (ver el [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/)).

Los participantes son:

- **Módulos**: cada uno es una unidad cohesiva con una API pública y detalles internos privados. El patrón [Módulo](../módulo/) a escala arquitectónica.
- **API del módulo**: la fachada, los contratos y los tipos de eventos de los que pueden depender otros módulos.
- **Bus de eventos dentro del proceso**: deja que los módulos reaccionen a los eventos de otros sin llamadas directas, manteniendo las dependencias en un solo sentido.
- **Host o shell**: el proceso único que compone los módulos, conecta las dependencias y expone HTTP, los trabajos y otros puntos de entrada.
- **Verificaciones de fronteras**: reglas de lint, análisis de dependencias o pruebas de arquitectura que hacen fallar el build cuando un módulo mete la mano en los detalles internos de otro, una [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/).

¿En qué se diferencia de sus vecinos? Una [Arquitectura monolítica](../arquitectura-monolítica/) simple es una unidad desplegable con la estructura interna que el código haya terminado teniendo, a menudo una [Arquitectura en capas](../arquitectura-en-capas/) que corta por preocupación técnica. Un monolito modular es un monolito con fronteras deliberadas, impuestas y alineadas con el dominio. Una [Arquitectura de microservicios](../arquitectura-de-microservicios/) impone el mismo tipo de fronteras con separación de procesos y de red, con lo que gana despliegue independiente y pierde las llamadas dentro del proceso y las transacciones locales.

## Estructura

```mermaid
flowchart TB
    subgraph Host[Single deployable application]
        HTTP[HTTP and job entry points]
        subgraph Subs[Subscriptions module]
            SA[Public API] --> SI[Internals]
        end
        subgraph Bill[Billing module]
            BA[Public API] --> BI[Internals]
        end
        subgraph Ful[Fulfillment module]
            FA[Public API] --> FI[Internals]
        end
        Bus{{In-process event bus}}
        HTTP --> SA
        HTTP --> BA
        SI -- calls --> BA
        BI -- InvoicePaid --> Bus
        Bus --> FA
    end
    SI --> SDB[(subscriptions schema)]
    BI --> BDB[(billing schema)]
    FI --> FDB[(fulfillment schema)]
```

Los tres módulos corren en un solo proceso y comparten un servidor de base de datos, pero cada uno es dueño de un esquema separado. Suscripciones llama a facturación solo mediante la API pública de facturación. Facturación anuncia `InvoicePaid` en el bus dentro del proceso, y preparación de pedidos reacciona, así que facturación no depende para nada de preparación de pedidos. El host conecta todo y es dueño de los puntos de entrada.

## Ejemplo

La disposición de abajo usa una carpeta por módulo, cada una con un `index.ts` que es el único archivo que otros módulos pueden importar:

```text
src/
  modules/
    billing/
      index.ts          # public API: BillingApi, events, types
      internal/         # private: domain model, repository, proration rules
    subscriptions/
      index.ts
      internal/
    fulfillment/
      index.ts
      internal/
  shared/events.ts      # the in-process event bus
  main.ts               # host: composition root
```

El bus de eventos y la API pública de facturación:

```typescript
// src/shared/events.ts
type Listener<E> = (event: E) => Promise<void>;

export class InProcessEventBus<Events extends { type: string }> {
  private readonly listeners = new Map<string, Listener<any>[]>();

  on<T extends Events["type"]>(type: T, listener: Listener<Extract<Events, { type: T }>>): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  async emit(event: Events): Promise<void> {
    for (const listener of this.listeners.get(event.type) ?? []) {
      await listener(event); // sequential and in process; swap for a broker on extraction
    }
  }
}
```

```typescript
// src/modules/billing/index.ts
export interface InvoicePaid {
  type: "billing.InvoicePaid";
  invoiceId: string;
  subscriptionId: string;
  periodStart: string; // ISO date
}

export type BillingEvent = InvoicePaid;

export interface BillingApi {
  chargeForPeriod(input: { subscriptionId: string; customerId: string; amountCents: number; periodStart: string }): Promise<{ invoiceId: string }>;
}

export { createBillingModule } from "./internal/module.js";
```

Los detalles internos de facturación siguen siendo privados. Fíjate en que el módulo recibe su propio repositorio y publica mediante el bus; no sabe nada de preparación de pedidos.

```typescript
// src/modules/billing/internal/module.ts
import type { BillingApi, BillingEvent } from "../index.js";
import type { InProcessEventBus } from "../../../shared/events.js";

export interface PaymentGateway {
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<{ chargeId: string }>;
}
interface InvoiceRepository {
  insert(row: { id: string; subscriptionId: string; amountCents: number; chargeId: string; periodStart: string }): Promise<void>;
}

export function createBillingModule(deps: {
  invoices: InvoiceRepository;
  gateway: PaymentGateway;
  bus: InProcessEventBus<BillingEvent>;
}): BillingApi {
  return {
    async chargeForPeriod({ subscriptionId, customerId, amountCents, periodStart }) {
      const invoiceId = `inv_${subscriptionId}_${periodStart}`;
      const { chargeId } = await deps.gateway.charge(customerId, amountCents, invoiceId);
      await deps.invoices.insert({ id: invoiceId, subscriptionId, amountCents, chargeId, periodStart });
      await deps.bus.emit({ type: "billing.InvoicePaid", invoiceId, subscriptionId, periodStart });
      return { invoiceId };
    },
  };
}
```

El host compone los módulos. Preparación de pedidos se suscribe al evento de facturación usando solo los tipos públicos de facturación:

```typescript
// src/main.ts
import { InProcessEventBus } from "./shared/events.js";
import { createBillingModule, type BillingEvent } from "./modules/billing/index.js";
import { createFulfillmentModule } from "./modules/fulfillment/index.js";
import { createSubscriptionsModule } from "./modules/subscriptions/index.js";
import { db, paymentGateway } from "./infrastructure.js";

type AppEvent = BillingEvent; // union grows as modules publish more events
const bus = new InProcessEventBus<AppEvent>();

const billing = createBillingModule({ invoices: db.billing.invoices, gateway: paymentGateway, bus });
const fulfillment = createFulfillmentModule({ shipments: db.fulfillment.shipments });
const subscriptions = createSubscriptionsModule({ subscriptions: db.subscriptions.subscriptions, billing });

bus.on("billing.InvoicePaid", (event) =>
  fulfillment.scheduleBox({ subscriptionId: event.subscriptionId, periodStart: event.periodStart }),
);

await subscriptions.renewDueSubscriptions(new Date());
```

Por último, haz que la regla se pueda ejecutar. Una regla de lint como `no-restricted-imports` de ESLint con un patrón como `**/modules/*/internal/**`, o una herramienta de análisis de dependencias como dependency-cruiser, puede hacer fallar el build cuando cualquier archivo fuera de `billing` importe `billing/internal`. Sin esa verificación, las fronteras son sugerencias, y las sugerencias se erosionan. Si más adelante facturación necesita volverse un servicio, su API pública se convierte en un contrato HTTP o de mensajes y el bus dentro del proceso se convierte en un intermediario; quienes llaman cambian poco porque ya dependían solo de la API.

## Cuándo usarlo

- Un solo equipo, o unos cuantos equipos, son dueños del producto y lo despliegan juntos sin problemas.
- La base de código está creciendo y ves problemas de acoplamiento: efectos en cadena, propiedad poco clara, pruebas lentas.
- Estás empezando un producto nuevo y quieres margen para extraer servicios después sin pagarlos ahora, el camino que recomienda «Monolith First» de Fowler.
- Muchas operaciones necesitan consistencia entre lo que de otro modo serían varios servicios, y una transacción local es valiosa.
- Estás retrocediendo desde una arquitectura de microservicios que resultó demasiado fina o demasiado cara de operar.

## Cuándo no usarlo

- Distintas partes del sistema necesitan ya un despliegue, un escalamiento, un runtime o un aislamiento de fallas de verdad independientes. Para eso es la [Arquitectura de microservicios](../arquitectura-de-microservicios/).
- Los equipos son tantos que un pipeline compartido de build y publicación es en sí mismo el cuello de botella, incluso con buenas fronteras.
- La aplicación es pequeña y simple. La ceremonia de módulos para una app CRUD con tres pantallas es [Generalidad especulativa](../generalidad-especulativa/); una [Arquitectura monolítica](../arquitectura-monolítica/) simple está bien.
- No tienes forma de imponer las fronteras (ni herramientas ni disciplina de revisión). Un monolito modular sin imposición se vuelve un monolito ordinario con más carpetas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un build, un despliegue, un proceso que operar y depurar | Todos los módulos comparten un ritmo de publicación y un dominio de fallas |
| Llamadas dentro del proceso: rápidas, tipadas, sin modos de falla de red | Las fronteras dependen de las herramientas y la disciplina, no de la física |
| Las transacciones locales siguen disponibles donde de verdad se necesitan | El escalamiento es todo o nada para el proceso |
| Las fronteras son baratas de mover mientras todavía se aprende el dominio | Un solo runtime y un solo lenguaje para todo |
| Propiedad clara y menor radio de impacto de los cambios de código | Un servidor de base de datos compartido tienta a los equipos a hacer joins entre esquemas |
| Un camino listo para extraer servicios a lo largo de costuras probadas | Requiere pensar en el dominio desde el principio, algo que un monolito simple se salta |

La tensión central está entre la imposición y la comodidad. Cada frontera que impones hace un poco más difícil algún cambio hoy: debes agregar un método a una API pública en lugar de meter la mano en el repositorio de otro módulo. Esa fricción es el punto, porque mantiene predecible el costo del cambio de mañana. Si la fricción es demasiado baja (sin verificaciones), el acoplamiento vuelve a colarse; si es demasiado alta (cada módulo un paquete separado con publicaciones versionadas), reconstruiste la sobrecarga de coordinación de los microservicios sin sus beneficios de despliegue. Apunta a verificaciones automatizadas que fallen rápido y a una cultura donde cambiar la API de un módulo sea normal y pase por revisión.

## Notas de implementación

- **Corta por dominio, no por capa.** Las carpetas llamadas `controllers`, `services` y `repositories` en el primer nivel son una [Arquitectura en capas](../arquitectura-en-capas/). Pon las capas dentro de los módulos si las quieres. La [Arquitectura de cortes verticales](../arquitectura-de-cortes-verticales/) puede organizar el interior de cada módulo.
- **Separa los esquemas.** Dale a cada módulo su propio esquema de base de datos y, si es posible, su propio usuario de base de datos con acceso solo a ese esquema. Eso hace que la propia base de datos pueda imponer la regla de los datos.
- **Prefiere eventos para las reacciones y llamadas para las preguntas.** Usa la API pública cuando un módulo necesite una respuesta; usa eventos cuando anuncie un hecho. Eso mantiene acíclico el grafo de dependencias.
- **Ten cuidado con las transacciones entre módulos.** Es tentador envolver las escrituras de dos módulos en una sola transacción. Hazlo pocas veces y a propósito, porque es el acoplamiento más difícil de quitar al momento de extraer.
- **Prueba a nivel de módulo.** Las pruebas de cada módulo usan su API pública con detalles internos reales y vecinos falsos. Unas cuantas pruebas de punta a punta cubren la composición.
- **Escríbelo.** Mantén un mapa de módulos y las reglas de dependencias en un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/), y verifícalos con una [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/).
- **Reutiliza el soporte del framework donde exista.** Spring Modulith (Java) verifica la estructura de los módulos y publica eventos; los proyectos de .NET a menudo usan ensamblados separados con visibilidad `internal`.

## Usos conocidos

- Shopify reestructuró su gran monolito de Ruby on Rails en componentes con fronteras impuestas en lugar de dividirlo en microservicios, y liberó como código abierto Packwerk, una herramienta para imponer esas fronteras.
- Spring Modulith es un proyecto de Spring para construir y verificar monolitos modulares en Java.
- Basecamp, cuyos fundadores argumentan en el ensayo «Majestic Monolith» a favor de los monolitos bien estructurados frente a la proliferación de servicios, opera sus productos como aplicaciones Rails únicas.

## Patrones relacionados

- [Arquitectura monolítica](../arquitectura-monolítica/): el estilo general de un solo desplegable; un monolito modular agrega fronteras internas impuestas.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): las mismas fronteras impuestas por la red; los módulos son a menudo la costura para una extracción posterior.
- [Contexto delimitado](../contexto-delimitado/): el concepto del diseño guiado por el dominio que normalmente define las fronteras de los módulos.
- [Módulo](../módulo/): el patrón a nivel de código que la arquitectura aplica a escala de subsistema.
- [Gran bola de lodo](../gran-bola-de-lodo/): en lo que tiende a convertirse un monolito sin fronteras.
- [Arquitectura de cortes verticales](../arquitectura-de-cortes-verticales/): organiza el código por funcionalidad, algo que encaja de forma natural dentro de cada módulo.
- [Ocultamiento de información](../ocultamiento-de-información/): el principio detrás de mantener privados los detalles internos de los módulos.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): la técnica para extraer un módulo como servicio cuando llegue el momento.

## Referencias y lecturas adicionales

- Sam Newman, *Monolith to Microservices: Evolutionary Patterns to Transform Your Monolith*, O'Reilly Media, 2019. Trata el monolito modular como un destino válido además de como un paso intermedio. <https://www.oreilly.com/library/view/monolith-to-microservices/9781492047834/>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- Kirsten Westeinde, «Deconstructing the Monolith: Designing Software that Maximizes Developer Productivity», Shopify Engineering, 2019. <https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity>
- Kamil Grzybek, «Modular Monolith: A Primer», 2019. <https://www.kamilgrzybek.com/blog/posts/modular-monolith-primer>
- Martin Fowler, «MonolithFirst», martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Stefan Tilkov, «Don't start with a monolith», martinfowler.com, 2015. Un contrapunto que argumenta a favor de fronteras de servicio tempranas. <https://martinfowler.com/articles/dont-start-monolith.html>
- Documentación de referencia de Spring Modulith. <https://docs.spring.io/spring-modulith/reference/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El origen de los contextos delimitados y los módulos.
- David Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 1972.
- Wikipedia, «Modular programming». <https://en.wikipedia.org/wiki/Modular_programming>
