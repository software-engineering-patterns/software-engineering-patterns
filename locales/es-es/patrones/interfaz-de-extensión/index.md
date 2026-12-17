---
title: Interfaz de extensión
slug: interfaz-de-extensión
category: object-oriented-design
kind: pattern
summary: Permite que un componente exporte varias interfaces separadas y que los clientes pidan en tiempo de ejecución la que necesitan, para que el componente pueda adquirir capacidades nuevas sin romper a los clientes existentes.
aliases:
  - Extension Interface
tags:
  - posa
  - components
  - interface-design
  - versioning
related:
  - objeto-de-extensión
  - principio-de-segregación-de-interfaces
  - objeto-rol
  - adaptador
  - plugin
  - configurador-de-componentes
  - interfaz-separada
  - principio-abierto-cerrado
---
# Interfaz de extensión

## Resumen

Con la Interfaz de extensión, un componente no presenta una sola interfaz que crece sin fin. Presenta varias pequeñas, cada una describiendo un rol o una capacidad, más una interfaz raíz mediante la cual un cliente pregunta «¿soportas esto?» y recibe esa interfaz o un «no» claro. Las capacidades nuevas llegan como interfaces nuevas, las interfaces antiguas nunca cambian y los clientes solo dependen de las partes que usan. El [Component Object Model](https://en.wikipedia.org/wiki/Component_Object_Model) (COM) de Microsoft, con `IUnknown::QueryInterface`, es el ejemplo más conocido.

## Intención

Permitir que un componente exporte varias interfaces, para evitar que las interfaces se inflen y que el código de los clientes se rompa cuando quienes desarrollan extienden o modifican la funcionalidad del componente. Es casi la redacción de *Pattern-Oriented Software Architecture, Volume 2* (POSA2).

## Problema

Supón que tu plataforma de comercio integra varios proveedores de pago detrás de una interfaz `PaymentProvider`. Al principio tenía dos métodos: `authorize` y `capture`. Luego el procesador de tarjetas añadió reembolsos, así que `refund` se unió a la interfaz. Luego las suscripciones, así que `createSubscription` y `cancelSubscription`. Luego la gestión de disputas. Luego los desafíos de 3-D Secure.

Ahora hay doce métodos, y la mayoría de los proveedores implementan solo algunos. El proveedor de transferencias bancarias que se usa en dos mercados europeos no puede hacer suscripciones ni disputas, así que su clase está llena de métodos que lanzan `new Error("not supported")`. Quienes llaman no pueden saber por el tipo qué métodos funcionarán; se enteran en producción. La pantalla de reembolsos del back-office llama a `provider.refund` para una transferencia bancaria y recibe una excepción que el agente de soporte no entiende.

El versionado es peor. El procesador de tarjetas publica una API de reembolsos que soporta reembolsos parciales con códigos de motivo. Cambiar `refund(paymentId)` a `refund(paymentId, amount, reason)` rompe a la vez a cada llamador y a cada proveedor. Añadir `refundV2` al lado hace la interfaz todavía más fea. Cada cambio a la única interfaz grande se propaga por cada implementación y cada cliente, que es exactamente contra lo que advierte el [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/).

## Contexto y fuerzas

- **Los componentes crecen.** Los proveedores, los drivers y los servicios siguen adquiriendo capacidades después de su primera publicación.
- **No toda implementación soporta cada capacidad.** Una interfaz gorda obliga a implementaciones falsas que fallan en tiempo de ejecución.
- **Las interfaces publicadas deben mantenerse estables.** Los clientes construidos contra una interfaz deben seguir funcionando cuando el componente evoluciona.
- **Los clientes quieren dependencias mínimas.** Una pantalla de reembolsos debería depender de los reembolsos, no de las suscripciones ni de las disputas.
- **Las capacidades deben poder descubrirse en tiempo de ejecución.** Qué proveedor se está usando, y qué soporta, a menudo solo se sabe después de la configuración.
- **Descubrir tiene un coste.** Cada consulta es una verificación en tiempo de ejecución que el compilador no puede hacer por ti, y cada interfaz es un tipo más que nombrar y documentar.

## Solución

Divide la funcionalidad del componente en interfaces de extensión separadas, cada una cohesiva en torno a un rol. Dale a cada componente una interfaz raíz cuya única operación esencial sea devolver una interfaz de extensión solicitada por su identificador, o indicar que no está soportada. Los clientes empiezan desde la raíz (o desde cualquier interfaz de extensión, que también da acceso a la raíz), consultan la capacidad que necesitan y la usan. Cuando el componente necesita una capacidad nueva o cambiada, añades una interfaz de extensión nueva con un identificador nuevo y dejas intactas las existentes.

Los participantes son:

- **Componente**: la implementación, que puede realizar muchas interfaces de extensión.
- **Interfaces de extensión**: interfaces pequeñas y específicas por rol, como `Charges`, `Refunds` y `Subscriptions`. Una vez publicadas, no cambian.
- **Interfaz raíz**: la operación de consulta (y, en la versión de POSA2, operaciones de ciclo de vida como el recuento de referencias) que soporta cada componente.
- **Identificadores de interfaz**: claves únicas para cada interfaz de extensión. COM usa [identificadores únicos globales](https://en.wikipedia.org/wiki/Universally_unique_identifier) (GUID); en TypeScript, un token tipado funciona bien.
- **Fábrica de componentes**: crea los componentes y les devuelve a los clientes una interfaz inicial.
- **Cliente**: consulta y usa las interfaces de extensión, gestionando de forma explícita el caso «no soportado».

En TypeScript, puedes mantener seguro en tipos el descubrimiento dándole a cada identificador un parámetro de tipo fantasma, para que consultar con el token `Refunds` devuelva `Refunds | undefined` sin conversiones en el código cliente.

## Estructura

```mermaid
classDiagram
    class ComponentRoot {
        <<interface>>
        +queryExtension(id) Extension
        +supportedExtensions() string[]
    }
    class Charges {
        <<interface>>
        +authorize(request)
        +capture(authorizationId)
    }
    class Refunds {
        <<interface>>
        +refund(paymentId)
    }
    class PartialRefunds {
        <<interface>>
        +refundAmount(paymentId, cents, reason)
    }
    class Subscriptions {
        <<interface>>
        +subscribe(plan)
    }
    class CardProcessor
    class BankTransferProvider
    ComponentRoot <|.. CardProcessor
    ComponentRoot <|.. BankTransferProvider
    CardProcessor ..> Charges : provides
    CardProcessor ..> Refunds : provides
    CardProcessor ..> PartialRefunds : provides
    CardProcessor ..> Subscriptions : provides
    BankTransferProvider ..> Charges : provides
    BankTransferProvider ..> Refunds : provides
```

Ambos proveedores implementan la interfaz raíz. El procesador de tarjetas ofrece cuatro interfaces de extensión, el proveedor de transferencias bancarias dos. Un cliente que necesita reembolsos parciales pide `PartialRefunds`; el procesador de tarjetas la devuelve, el proveedor de transferencias bancarias no devuelve nada y el cliente toma su ruta alternativa. La interfaz `Refunds` original sigue existiendo sin cambios, así que los clientes más antiguos siguen funcionando.

## Ejemplo

Primero, los identificadores y la interfaz raíz. El tipo `ExtensionId<T>` lleva el tipo de la interfaz, así que el compilador verifica las consultas.

```typescript
export interface ExtensionId<T> {
  readonly key: symbol;
  readonly name: string;
  readonly __type?: T; // phantom: never set, only used for type inference
}

export function defineExtension<T>(name: string): ExtensionId<T> {
  return { key: Symbol(name), name };
}

export interface ComponentRoot {
  queryExtension<T>(id: ExtensionId<T>): T | undefined;
  supportedExtensions(): string[];
}

/** Helper base class: components register what they provide once, in the constructor. */
export abstract class ExtensibleComponent implements ComponentRoot {
  private readonly provided = new Map<symbol, { name: string; impl: unknown }>();

  protected provide<T>(id: ExtensionId<T>, impl: T): void {
    this.provided.set(id.key, { name: id.name, impl });
  }

  queryExtension<T>(id: ExtensionId<T>): T | undefined {
    return this.provided.get(id.key)?.impl as T | undefined;
  }

  supportedExtensions(): string[] {
    return [...this.provided.values()].map((p) => p.name);
  }
}
```

Luego, las interfaces de extensión publicadas. Fíjate en que los reembolsos parciales llegan como una interfaz nueva en lugar de un `Refunds` cambiado:

```typescript
export interface Charges {
  authorize(request: { orderId: string; amountCents: number; currency: string }): Promise<{ authorizationId: string }>;
  capture(authorizationId: string): Promise<{ paymentId: string }>;
}

export interface Refunds {
  refund(paymentId: string): Promise<{ refundId: string }>;
}

export type RefundReason = "duplicate" | "fraudulent" | "requested_by_customer";

export interface PartialRefunds {
  refundAmount(paymentId: string, amountCents: number, reason: RefundReason): Promise<{ refundId: string }>;
}

export interface Subscriptions {
  subscribe(customerId: string, planId: string): Promise<{ subscriptionId: string }>;
  cancel(subscriptionId: string): Promise<void>;
}

export const ChargesExt = defineExtension<Charges>("payments.charges/1");
export const RefundsExt = defineExtension<Refunds>("payments.refunds/1");
export const PartialRefundsExt = defineExtension<PartialRefunds>("payments.partial-refunds/1");
export const SubscriptionsExt = defineExtension<Subscriptions>("payments.subscriptions/1");
```

Dos componentes con capacidades distintas. Cada uno implementa solo lo que realmente puede hacer, sin métodos que lancen «not supported»:

```typescript
class CardProcessor extends ExtensibleComponent {
  constructor(private readonly api: CardApiClient) {
    super();
    this.provide(ChargesExt, {
      authorize: (r) => this.api.post("/authorizations", r),
      capture: (id) => this.api.post(`/authorizations/${id}/capture`, {}),
    });
    this.provide(RefundsExt, { refund: (paymentId) => this.api.post("/refunds", { paymentId }) });
    this.provide(PartialRefundsExt, {
      refundAmount: (paymentId, amountCents, reason) => this.api.post("/refunds", { paymentId, amountCents, reason }),
    });
    this.provide(SubscriptionsExt, {
      subscribe: (customerId, planId) => this.api.post("/subscriptions", { customerId, planId }),
      cancel: async (id) => { await this.api.post(`/subscriptions/${id}/cancel`, {}); },
    });
  }
}

class BankTransferProvider extends ExtensibleComponent {
  constructor(private readonly bank: BankGateway) {
    super();
    this.provide(ChargesExt, {
      authorize: async (r) => ({ authorizationId: await this.bank.createMandate(r.orderId, r.amountCents) }),
      capture: async (id) => ({ paymentId: await this.bank.collect(id) }),
    });
    this.provide(RefundsExt, { refund: async (paymentId) => ({ refundId: await this.bank.reverse(paymentId) }) });
  }
}

interface CardApiClient { post<T>(path: string, body: object): Promise<T> }
interface BankGateway {
  createMandate(orderId: string, amountCents: number): Promise<string>;
  collect(mandateId: string): Promise<string>;
  reverse(paymentId: string): Promise<string>;
}
```

Un cliente que necesita una capacidad la pide y gestiona la ausencia a propósito. El flujo de reembolsos del back-office prefiere los reembolsos parciales, recurre a los reembolsos totales cuando se devuelve el importe completo y, si no, abre una tarea manual:

```typescript
async function refundFromBackOffice(
  provider: ComponentRoot,
  payment: { id: string; amountCents: number },
  refundCents: number,
  reason: RefundReason,
): Promise<string> {
  const partial = provider.queryExtension(PartialRefundsExt);
  if (partial) {
    return (await partial.refundAmount(payment.id, refundCents, reason)).refundId;
  }

  const full = provider.queryExtension(RefundsExt);
  if (full && refundCents === payment.amountCents) {
    return (await full.refund(payment.id)).refundId;
  }

  return openManualRefundTask(payment.id, refundCents, reason);
}

declare function openManualRefundTask(paymentId: string, cents: number, reason: RefundReason): Promise<string>;
declare const providers: Record<string, ComponentRoot>;

// The admin UI only shows the "Partial refund" button where it will work.
const canPartiallyRefund = providers["sepa-transfer"]?.queryExtension(PartialRefundsExt) !== undefined;
```

Cuando más adelante el procesador de tarjetas añada una API de reembolsos con metadatos, publicas `payments.partial-refunds/2` como un identificador y una interfaz nuevos. Los componentes que la soportan ofrecen ambas versiones; los clientes se actualizan cuando están listos.

## Cuándo usarlo

- Las capacidades de un componente crecen con el tiempo y no debes romper a los clientes construidos contra versiones anteriores.
- Distintas implementaciones del mismo tipo de componente soportan distintos subconjuntos de funcionalidad.
- Los clientes se desarrollan de forma independiente de los componentes (drivers, proveedores o extensiones de terceros) y necesitan descubrir las capacidades en tiempo de ejecución.
- Estás diseñando un modelo de componentes binario o entre lenguajes, donde las interfaces son contratos que no se pueden recompilar juntos.
- Una interfaz se está convirtiendo en una «interfaz gorda» llena de métodos que algunas implementaciones no pueden cumplir.

## Cuándo no usarlo

- Todas las implementaciones soportan las mismas operaciones. Una sola interfaz cohesiva es más simple y el compilador la verifica por completo.
- Controlas cada cliente y cada implementación y puedes cambiarlos juntos. Refactoriza la interfaz en lugar de versionarla.
- Quieres añadir comportamiento a objetos existentes desde fuera, sin la cooperación del componente. Eso es el [Objeto de extensión](../objeto-de-extensión/), donde las extensiones se adjuntan y se gestionan por separado.
- Un objeto necesita asumir roles distintos a lo largo de su vida, según el contexto. El [Objeto rol](../objeto-rol/) modela los roles de forma explícita como objetos adjuntos.
- La necesidad real es convertir una interfaz en otra para un solo cliente. Usa un [Adaptador](../adaptador/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las interfaces existentes nunca cambian, así que los clientes antiguos siguen funcionando | Los clientes deben gestionar «no soportado» en tiempo de ejecución, cosa que el compilador no puede obligar |
| Las implementaciones ofrecen solo lo que de verdad soportan | Más interfaces e identificadores que nombrar, documentar y versionar |
| Los clientes dependen solo de las capacidades que usan | Consultar añade indirección y un pequeño coste en tiempo de ejecución |
| Las capacidades se pueden descubrir, lo que habilita interfaces adaptables y alternativas | Es difícil ver la superficie completa de un componente sin consultar o leer la documentación |
| Soporta la evolución independiente de los componentes y los clientes | Las reglas de identidad (¿consultar dos veces devuelve el mismo objeto?) deben definirse y respetarse |

La tensión central está entre la seguridad estática y la evolución independiente. Una sola interfaz deja que el compilador verifique cada llamada, y funciona bien cuando todo se distribuye junto. Las interfaces de extensión renuncian a parte de esa verificación a cambio de componentes y clientes que pueden evolucionar con calendarios distintos. Usa identificadores tipados para recuperar toda la seguridad posible, y mantén el número de interfaces de extensión en proporción con la variación real entre implementaciones.

## Notas de implementación

- **Trata las interfaces publicadas como inmutables.** Cambiar una interfaz después de publicarla anula el patrón. Añade un identificador nuevo, y pon una versión en el nombre.
- **Define las reglas de consulta.** COM especifica que las consultas son reflexivas, simétricas y transitivas, y que consultar la raíz siempre devuelve la misma identidad. Escribe reglas equivalentes para tu modelo de componentes.
- **Usa tokens tipados, no cadenas.** Un identificador con tipo fantasma, como en el ejemplo, ata el token a la interfaz para que quienes llaman no necesiten conversiones.
- **Ofrece un listado de capacidades.** `supportedExtensions()` ayuda a las herramientas de administración, al diagnóstico y a las pruebas, aunque los clientes deberían seguir consultando en lugar de analizar la lista.
- **Considera el ciclo de vida.** La interfaz raíz de POSA2 incluye recuento de referencias para que los componentes sepan cuándo se pueden destruir. En los lenguajes con recolección de basura normalmente puedes prescindir de esto, pero los componentes que mantienen conexiones todavía pueden necesitar un `dispose` explícito.
- **Mantén el descubrimiento fuera de los bucles críticos.** Consulta una vez, guarda la referencia y úsala muchas veces.
- **Prueba la matriz.** Para cada cliente, prueba con un componente que soporta la capacidad y con uno que no, para que se ejercite la ruta alternativa.

## Usos conocidos

- COM de Microsoft, donde cada interfaz deriva de `IUnknown` y `QueryInterface` devuelve otras interfaces por GUID; POSA2 cita COM como el principal uso conocido.
- El CORBA Component Model (CCM), cuyos componentes exponen varias «facetas» entre las que navegan los clientes.
- La interfaz `IAdaptable` de Eclipse, cuyo método `getAdapter(Class)` devuelve un objeto que implementa el tipo solicitado o `null`.
- Los mecanismos de extensiones de OpenGL y Vulkan, que permiten que las aplicaciones consulten si un driver soporta una extensión con nombre antes de usarla.
- La negociación de capacidades del Language Server Protocol, en la que clientes y servidores anuncian qué funcionalidades opcionales soportan.

## Patrones relacionados

- [Objeto de extensión](../objeto-de-extensión/): adjunta extensiones a los objetos desde fuera y las gestiona por separado; la Interfaz de extensión la ofrece el componente mismo.
- [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/): el principio detrás de dividir una interfaz gorda en interfaces por rol.
- [Objeto rol](../objeto-rol/): modela roles específicos del contexto como objetos separados adjuntos a un objeto central.
- [Adaptador](../adaptador/): una interfaz de extensión a veces se implementa como un adaptador interno sobre el núcleo del componente.
- [Plugin](../plugin/) y [Configurador de componentes](../configurador-de-componentes/): cargan componentes cuyas capacidades los clientes descubren luego mediante interfaces de extensión.
- [Interfaz separada](../interfaz-separada/): publica las interfaces en un paquete separado de sus implementaciones, lo que encaja con interfaces de extensión versionadas de forma independiente.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): las capacidades nuevas se añaden como interfaces nuevas, sin modificar las publicadas.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. La descripción canónica de Extension Interface. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Don Box, *Essential COM*, Addison-Wesley, 1998. Una explicación profunda de `IUnknown`, `QueryInterface` y el diseño de componentes basado en interfaces.
- Microsoft, «IUnknown::QueryInterface(REFIID,void**)», documentación de Win32. <https://learn.microsoft.com/en-us/windows/win32/api/unknwn/nf-unknwn-iunknown-queryinterface(q)>
- Microsoft, «The Component Object Model». <https://learn.microsoft.com/en-us/windows/win32/com/the-component-object-model>
- Erich Gamma, «Extension Object», en Robert C. Martin, Dirk Riehle y Frank Buschmann (editores), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998. El patrón muy relacionado para adjuntar extensiones desde fuera.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. Discute el Principio de segregación de interfaces.
- Documentación de Eclipse, «IAdaptable». <https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/reference/api/org/eclipse/core/runtime/IAdaptable.html>
- Wikipedia, «Component Object Model». <https://en.wikipedia.org/wiki/Component_Object_Model>
