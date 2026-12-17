---
title: Dependencia del proveedor
slug: dependencia-del-proveedor
category: anti-patterns
kind: anti-pattern
summary: Un sistema depende tan directamente del producto propietario de un proveedor que la hoja de ruta, los precios y los defectos del proveedor se convierten en tu arquitectura, e irse cuesta más que quedarse.
aliases:
  - Arquitectura dependiente del producto
  - Dependencia propietaria
  - Dependencia de la plataforma
  - Vendor Lock-In
  - Product-Dependent Architecture
  - Proprietary lock-in
  - Platform lock-in
tags:
  - architecture
  - dependencies
  - portability
  - risk-management
related:
  - adaptador
  - capa-anticorrupción
  - arquitectura-hexagonal
  - principio-de-inversión-de-dependencias
  - sistema-chimenea
  - martillo-de-oro
  - ancla-de-barco
  - aplicación-higuera-estranguladora
---
# Dependencia del proveedor

## Resumen

La [dependencia del proveedor](https://en.wikipedia.org/wiki/Vendor_lock-in) ocurre cuando tu sistema está construido tan directamente sobre el producto de un proveedor que el coste de cambiar es prohibitivo. Los formatos de datos, los identificadores, los códigos de error y las peculiaridades del proveedor están repartidos por tu código del dominio; tus datos solo se pueden exportar en una forma que nadie más lee; y las habilidades de tu equipo están atadas a un solo producto. A partir de ahí, los cambios de precio, el calendario de publicaciones y las deprecaciones del proveedor fijan tus prioridades.

Usar el producto de un proveedor no es el antipatrón. Todo sistema depende de la base de datos, la nube, el procesador de pagos o el runtime de alguien. El antipatrón es depender de él *sin aislamiento y sin una decisión consciente*, de modo que el acoplamiento no tiene límite y el coste de salida se desconoce hasta el día en que necesitas irte.

## También conocido como

Brown, Malveau, McCormick y Mowbray lo catalogan en *AntiPatterns* (1998) como Vendor Lock-In y listan Product-Dependent Architecture (arquitectura dependiente del producto) entre sus nombres alternativos. Los economistas describen el mismo efecto como [barreras de cambio](https://en.wikipedia.org/wiki/Switching_barriers). En las discusiones sobre la nube vas a oír «dependencia de la plataforma» o «dependencia propietaria». El artículo de Gregor Hohpe «Don't get locked up into avoiding lock-in» señala que la dependencia tiene varias dimensiones más allá del proveedor: entre ellas la dependencia del producto, de la versión, de la arquitectura, de las habilidades y la legal.

## Síntomas

- **Tipos del proveedor en tu modelo del dominio.** Tu `Order` guarda el objeto de cargo, el enum de estado o el formato de identificador de un proveedor, y la lógica de negocio se ramifica según valores específicos del proveedor.
- **Llamadas al SDK dispersas por todas partes.** Una búsqueda del nombre del paquete del proveedor encuentra cientos de importaciones en módulos sin relación, no un solo módulo que las envuelva.
- **Funcionalidades específicas del proveedor sin alternativa.** Los flujos centrales dependen de una extensión de consulta propietaria, de un encabezado de mensaje exclusivo del proveedor o de un servicio gestionado que no tiene equivalente en otro sitio, y nadie escribió que esa fue una elección.
- **Ansiedad por la hoja de ruta.** Los equipos retrasan funcionalidades esperando a que el proveedor entregue algo, o se ejecutan cuando el proveedor depreca una versión de la API.
- **Las actualizaciones son proyectos.** Pasar a la siguiente versión mayor del proveedor toca toda la base de código. Brown y sus colegas lo describen como un síntoma clave: el ciclo de actualizaciones del producto impulsa tu esfuerzo de mantenimiento.
- **Datos que no puedes sacar.** Las exportaciones son parciales, propietarias o con límite de tasa, así que incluso estimar una migración es difícil. La [portabilidad de los datos](https://en.wikipedia.org/wiki/Data_portability) nunca se probó.
- **Los cambios de precio causan emergencias.** Un cambio en la licencia o en el precio por uso dispara reuniones ejecutivas porque no hay una alternativa creíble.
- **Las pruebas necesitan al proveedor real.** No puedes ejecutar la suite de pruebas sin acceso de red al sandbox del proveedor, porque no hay ninguna costura para sustituir uno falso.

## Causas

- **La velocidad al principio.** El SDK del proveedor es la forma más rápida de entregar, y envolverlo parece una abstracción prematura. A menudo es la decisión correcta al principio; el problema es no revisarla nunca.
- **Arquitectura guiada por las ventas.** Se elige un producto por las promesas de su marketing, y sus funcionalidades propietarias se adoptan porque se mostraron en una demo, no porque se necesitaran.
- **Confiar en que el producto sea la arquitectura.** Brown y sus colegas enfatizan esta causa: el equipo deja que un producto comercial defina la estructura del sistema en lugar de diseñar una arquitectura que use el producto.
- **Nadie es dueño de la frontera.** Nadie es responsable de decidir qué funcionalidades del proveedor se pueden usar directamente y cuáles deben pasar por una abstracción.
- **Las extensiones propietarias son convenientes.** Los proveedores compiten añadiendo funcionalidades más allá del [estándar abierto](https://en.wikipedia.org/wiki/Open_standard). Cada una es pequeña, útil y otra hebra de acoplamiento.
- **Concentración de habilidades.** El equipo se hace experto en una plataforma, contrata para ella y naturalmente la coge primero, que es como la dependencia se toma de la mano con el [Martillo de oro](../martillo-de-oro/).

## Consecuencias

- **Pérdida de poder de negociación.** Cuando cambiar es imposible, el proveedor fija el precio. Ese es el punto económico de la dependencia para el proveedor.
- **Tu calendario de publicaciones sigue al suyo.** Las deprecaciones, las actualizaciones forzadas y las fechas de fin de vida se convierten en trabajo no planificado.
- **Defectos que no puedes corregir.** Un bug en el producto del proveedor te bloquea, y el único remedio es un ticket de soporte.
- **Concentración del riesgo de negocio.** Si el proveedor es adquirido, cambia de estrategia, sufre una caída o quiebra, tu sistema tiene un [punto único de fallo](https://en.wikipedia.org/wiki/Single_point_of_failure) fuera de tu control.
- **Pruebas más difíciles.** Sin una costura, las pruebas son lentas, inestables y dependen del sandbox del proveedor.
- **Distorsión de la arquitectura.** Las funcionalidades se diseñan alrededor de lo que el producto puede hacer en lugar de lo que necesitan las personas usuarias, y los productos abandonados se quedan como un [Ancla de barco](../ancla-de-barco/) porque quitarlos es demasiado caro.

## Ejemplo

Un negocio de suscripciones integró directamente el SDK de un procesador de pagos. El SDK de abajo hace las veces de la biblioteca cliente de cualquier procesador real.

```typescript
// A vendor SDK, as it appears to application code.
import { PayCoClient, PayCoCharge, PayCoError } from "@payco/sdk";

const payco = new PayCoClient({ apiKey: process.env.PAYCO_KEY ?? "" });

export interface Subscription {
  id: string;
  customerId: string;
  paycoCustomerId: string;        // vendor identifier in the domain
  lastCharge?: PayCoCharge;       // vendor object persisted as-is
  status: "active" | "past_due" | "canceled";
}

export async function renew(sub: Subscription, amountCents: number): Promise<Subscription> {
  try {
    const charge = await payco.charges.create({
      customer: sub.paycoCustomerId,
      amount: amountCents,
      currency: "usd",
      capture_method: "automatic",
      metadata: { subscription_id: sub.id },
    });
    // Business rules depend on vendor status strings.
    const status = charge.status === "succeeded" ? "active" : "past_due";
    return { ...sub, lastCharge: charge, status };
  } catch (err) {
    if (err instanceof PayCoError && err.code === "card_declined") {
      return { ...sub, status: "past_due" };
    }
    throw err;
  }
}

// Elsewhere: a revenue report reads vendor fields directly.
export function revenueFor(subs: Subscription[]): number {
  return subs.reduce((sum, s) => sum + (s.lastCharge?.amount_captured ?? 0), 0);
}
```

Multiplica esto por cuarenta archivos. Ahora considera qué pasa cuando el negocio quiere un segundo procesador para los clientes europeos, o el proveedor cambia los valores de `status` en una versión nueva de la API, o finanzas quiere comparar comisiones entre proveedores. Cada uno de esos archivos cambia. Tu base de datos guarda objetos `PayCoCharge` serializados cuya forma no controlas. Tus pruebas necesitan el sandbox del proveedor. Irse no es una decisión que nadie pueda tomar rápido, que es exactamente el problema.

## Solución refactorizada

Brown y sus colegas prescriben una capa de aislamiento: una frontera en tu código que esconde el producto detrás de interfaces que tú defines, para que el resto del sistema dependa de tus abstracciones y solo un módulo dependa del proveedor. Hoy lo llamarías un puerto y un [Adaptador](../adaptador/) en una [Arquitectura hexagonal](../arquitectura-hexagonal/), o una [Capa anticorrupción](../capa-anticorrupción/) cuando el modelo del proveedor es lo bastante rico como para filtrar conceptos. Es el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/) aplicado a un proveedor.

```typescript
// The port: your vocabulary, not the vendor's.
export type ChargeOutcome =
  | { kind: "paid"; providerRef: string; amountCents: number; feeCents: number }
  | { kind: "declined"; reason: "insufficient_funds" | "expired_card" | "other" }
  | { kind: "retryable_error"; message: string };

export interface PaymentGateway {
  readonly provider: string;
  charge(req: { accountRef: string; amountCents: number; currency: "USD" | "EUR"; idempotencyKey: string }): Promise<ChargeOutcome>;
}

// Domain code speaks only the port.
export interface Subscription {
  id: string;
  customerId: string;
  paymentAccount: { provider: string; ref: string };
  status: "active" | "past_due" | "canceled";
}

export interface Payment { subscriptionId: string; provider: string; providerRef: string; amountCents: number; feeCents: number }

export class RenewalService {
  constructor(
    private readonly gateways: ReadonlyMap<string, PaymentGateway>,
    private readonly recordPayment: (p: Payment) => Promise<void>,
  ) {}

  async renew(sub: Subscription, amountCents: number, period: string): Promise<Subscription> {
    const gateway = this.gateways.get(sub.paymentAccount.provider);
    if (!gateway) throw new Error(`No gateway for ${sub.paymentAccount.provider}`);

    const outcome = await gateway.charge({
      accountRef: sub.paymentAccount.ref,
      amountCents,
      currency: "USD",
      idempotencyKey: `${sub.id}:${period}`,
    });

    switch (outcome.kind) {
      case "paid":
        await this.recordPayment({ subscriptionId: sub.id, provider: gateway.provider, providerRef: outcome.providerRef, amountCents: outcome.amountCents, feeCents: outcome.feeCents });
        return { ...sub, status: "active" };
      case "declined":
        return { ...sub, status: "past_due" };
      case "retryable_error":
        throw new Error(`Payment provider unavailable: ${outcome.message}`);
    }
  }
}

// payco-gateway.ts: the only file that imports the vendor SDK.
import { PayCoClient, PayCoError } from "@payco/sdk";

export class PayCoGateway implements PaymentGateway {
  readonly provider = "payco";
  constructor(private readonly client: PayCoClient) {}

  async charge(req: Parameters<PaymentGateway["charge"]>[0]): Promise<ChargeOutcome> {
    try {
      const c = await this.client.charges.create(
        { customer: req.accountRef, amount: req.amountCents, currency: req.currency.toLowerCase(), capture_method: "automatic" },
        { idempotencyKey: req.idempotencyKey },
      );
      return c.status === "succeeded"
        ? { kind: "paid", providerRef: c.id, amountCents: c.amount_captured, feeCents: c.fee ?? 0 }
        : { kind: "retryable_error", message: `Unexpected status ${c.status}` };
    } catch (err) {
      if (err instanceof PayCoError) {
        if (err.code === "card_declined") return { kind: "declined", reason: "other" };
        if (err.code === "expired_card") return { kind: "declined", reason: "expired_card" };
        if (err.code === "insufficient_funds") return { kind: "declined", reason: "insufficient_funds" };
        if (err.retryable) return { kind: "retryable_error", message: err.message };
      }
      throw err;
    }
  }
}

// A fake for tests and local development, written against the same port.
export class FakeGateway implements PaymentGateway {
  readonly provider = "fake";
  constructor(private readonly declineAccounts = new Set<string>()) {}
  async charge(req: Parameters<PaymentGateway["charge"]>[0]): Promise<ChargeOutcome> {
    return this.declineAccounts.has(req.accountRef)
      ? { kind: "declined", reason: "insufficient_funds" }
      : { kind: "paid", providerRef: `fake_${req.idempotencyKey}`, amountCents: req.amountCents, feeCents: 0 };
  }
}

// Usage
const service = new RenewalService(
  new Map<string, PaymentGateway>([["fake", new FakeGateway(new Set(["acct_broke"]))]]),
  async (p) => console.log("recorded", p),
);
await service.renew({ id: "sub_1", customerId: "cus_1", paymentAccount: { provider: "fake", ref: "acct_ok" }, status: "active" }, 2_900, "2026-12");
```

El proveedor ahora aparece en un solo archivo. El dominio guarda tu propio registro de pago con un nombre de proveedor y una referencia, no el objeto del proveedor. Un segundo proveedor es un segundo adaptador. Una suite compartida de pruebas de contrato, ejecutada contra `FakeGateway` y contra cada adaptador real en su sandbox, los mantiene honestos.

Las capas de aislamiento son una herramienta entre varias. Otras importan igual:

- **Prefiere los estándares abiertos y los formatos portables** donde existan: SQL en lugar de un lenguaje de consulta propietario, [OpenTelemetry](https://en.wikipedia.org/wiki/OpenTelemetry) para la instrumentación, imágenes de contenedor que sigan la especificación de la Open Container Initiative.
- **Sé dueño de tus datos.** Conserva una copia de los datos críticos del negocio en un formato que controles, y prueba que la exportación de verdad funciona.
- **Escribe la decisión.** Registra en un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/) qué funcionalidades propietarias elegiste usar directamente, por qué y cuánto costaría irse.
- **Ponle precio a la salida.** El argumento de Hohpe es que evitar la dependencia también es caro. Trata la portabilidad como una opción que compras: paga por ella donde cambiar es plausible y el coste de quedarte atrapado es alto, y acepta la dependencia de forma deliberada donde el servicio gestionado vale más que la flexibilidad.

No corrijas de más. Una abstracción «agnóstica de la nube» que reduce a cada proveedor al mínimo común denominador, construida y mantenida por tu equipo, puede costar más que cualquier migración que llegarías a hacer, y es un [Efecto de plataforma interna](../efecto-de-plataforma-interna/) esperando a ocurrir.

## Cuándo usarlo

Aceptar un acoplamiento profundo con un proveedor puede ser una elección sólida y deliberada:

- **La capacidad del proveedor es tu ventaja competitiva.** Una base de datos gestionada o un servicio de aprendizaje automático que te ahorra un equipo de especialistas vale el acoplamiento, siempre y cuando lo hayas decidido a sabiendas.
- **Productos en fase inicial.** Cuando la pregunta es si alguien quiere el producto, la velocidad le gana a la portabilidad. Planifica revisarlo una vez que el producto sobreviva.
- **Cambiar es implausible de todos modos.** Si la regulación, los contratos o el modelo de negocio te atan a un proveedor por años, la abstracción solo añade coste.
- **La abstracción sería falsa.** Si ningún segundo proveedor tiene una semántica equivalente, una interfaz que finge lo contrario da una falsa tranquilidad. Acóplate con honestidad y documéntalo.

## Cuándo no usarlo

- **La lógica central del dominio.** Las reglas de negocio nunca deberían depender de los tipos o los códigos de estado de un proveedor; aíslalas incluso cuando te quedes con un solo proveedor.
- **Capacidades de commodity con muchos proveedores.** Los pagos, el envío de correo, el almacenamiento de objetos y los SMS (Short Message Service) tienen mercados competitivos. Un puerto delgado conserva tu poder de negociación.
- **Datos que deben sobrevivir al proveedor.** Los registros de clientes, el historial financiero y las pistas de auditoría necesitan un camino de salida que hayas probado.
- **Cuando el precio o la viabilidad de un proveedor son inciertos.** Concentrar el riesgo en un proveedor que no puedes reemplazar es una decisión de negocio, no un atajo técnico.
- **Cuando las pruebas dependen de la red del proveedor.** Eso por sí solo justifica una costura.

## Patrones relacionados

- [Adaptador](../adaptador/): el patrón estructural que se usa para envolver al proveedor detrás de tu interfaz.
- [Capa anticorrupción](../capa-anticorrupción/): una capa de aislamiento más rica cuando el modelo del proveedor filtraría conceptos al tuyo.
- [Arquitectura hexagonal](../arquitectura-hexagonal/): los puertos y adaptadores como estilo general, lo que hace reemplazable cada dependencia externa.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): el principio detrás de depender de tu abstracción en lugar de la implementación del proveedor.
- [Sistema chimenea](../sistema-chimenea/): las integraciones improvisadas contra interfaces propietarias son una ruta común hacia la dependencia.
- [Martillo de oro](../martillo-de-oro/): un equipo que conoce bien un producto lo aplica en todas partes, profundizando la dependencia.
- [Ancla de barco](../ancla-de-barco/): un producto comprado que ya no se gana su lugar pero está demasiado enredado para quitarlo.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): la forma incremental de migrar fuera de un producto una vez que tienes una capa de aislamiento.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. «Skip» McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. La entrada original de Vendor Lock-In y su solución de capa de aislamiento.
- Gregor Hohpe, «Don't get locked up into avoiding lock-in», martinfowler.com, 2019. <https://martinfowler.com/articles/oss-lockin.html>
- Gregor Hohpe, *The Software Architect Elevator*, O'Reilly Media, 2020. Habla del pensamiento en opciones y del coste de evitar la dependencia.
- Alistair Cockburn, «Hexagonal Architecture». <https://alistair.cockburn.us/hexagonal-architecture/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El patrón Anti-Corruption Layer.
- Microsoft, «Anti-corruption Layer pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Neal Ford, Rebecca Parsons y Patrick Kua, *Building Evolutionary Architectures*, O'Reilly Media, 2017. Arquitectura que puede cambiar, incluidas las funciones de aptitud para las reglas de dependencias.
- Carl Shapiro y Hal R. Varian, *Information Rules: A Strategic Guide to the Network Economy*, Harvard Business School Press, 1999. La economía de los costes de cambio y la dependencia.
- Wikipedia, «Vendor lock-in». <https://en.wikipedia.org/wiki/Vendor_lock-in>
