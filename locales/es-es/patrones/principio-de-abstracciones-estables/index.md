---
title: Principio de abstracciones estables
slug: principio-de-abstracciones-estables
category: principles
kind: principle
summary: Un componente debería ser tan abstracto como estable, para que las partes de las que todo el mundo depende se puedan seguir extendiendo sin editarse.
aliases:
  - SAP
  - Stable Abstractions Principle
tags:
  - package-design
  - component-design
  - dependencies
  - metrics
related:
  - principio-de-dependencias-estables
  - principio-de-dependencias-acíclicas
  - principio-de-inversión-de-dependencias
  - principio-abierto-cerrado
  - principio-de-cierre-común
  - plugin
  - bajo-acoplamiento
---
# Principio de abstracciones estables

## Resumen

El Principio de abstracciones estables (SAP, por sus siglas en inglés) dice que el grado de abstracción de un componente debería coincidir con su estabilidad. Los componentes de los que dependen muchos otros son difíciles de cambiar, así que deberían consistir sobre todo en interfaces y tipos abstractos que se puedan extender sin modificarse. Los componentes de los que nadie depende son fáciles de cambiar, así que ahí es donde pertenece el código concreto y volátil.

## Enunciado

La formulación de Robert C. Martin es corta: «Un componente debería ser tan abstracto como estable». En sus escritos anteriores la unidad era un «paquete»; en *Clean Architecture* es un «componente», es decir, la unidad más pequeña que puedes publicar y desplegar por sí sola (un JAR, una DLL, una gema, un paquete de npm o un paquete de workspace en un [monorepo](https://en.wikipedia.org/wiki/Monorepo)).

El principio tiene dos mitades:

- Un componente **estable** debería ser **abstracto**, para que su estabilidad no le impida extenderse.
- Un componente **inestable** debería ser **concreto**, ya que su inestabilidad permite que el código concreto que contiene cambie con facilidad.

## Origen

Martin introdujo los principios de paquetes en una serie de columnas para *C++ Report* a mediados de los noventa, incluidas «Granularity» (1996) y «Stability» (1997), y los reunió en *Agile Software Development: Principles, Patterns, and Practices* (2002). Ahí aparecen como seis principios: tres sobre la [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) de los paquetes (el [Principio de equivalencia entre reutilización y liberación](../principio-de-equivalencia-entre-reutilización-y-liberación/), el [Principio de cierre común](../principio-de-cierre-común/) y el [Principio de reutilización común](../principio-de-reutilización-común/)) y tres sobre el [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) de los paquetes (el [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/), el [Principio de dependencias estables](../principio-de-dependencias-estables/) y este). *Clean Architecture* (2017) reformula los seis en términos de componentes.

El SAP es el último de los principios de acoplamiento, y solo tiene sentido junto al Principio de dependencias estables (SDP). El SDP dice que las dependencias deberían apuntar hacia la estabilidad. El SAP agrega que la estabilidad debería coincidir con la abstracción. Junta los dos y obtienes la versión a nivel de componentes del [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): las dependencias apuntan hacia las abstracciones.

## Explicación

La noción de estabilidad de Martin no trata de con qué frecuencia cambia el código. Trata de lo difícil que es cambiarlo, medido según quién depende de él. Define unas cuantas métricas, que Wikipedia resume bajo las [métricas de paquetes de software](https://en.wikipedia.org/wiki/Software_package_metrics):

- **Fan-in (Ca, acoplamientos aferentes)**: el número de clases fuera del componente que dependen de clases dentro de él.
- **Fan-out (Ce, acoplamientos eferentes)**: el número de clases dentro del componente que dependen de clases fuera de él.
- **Inestabilidad (I)**: `I = Ce / (Ca + Ce)`. Cero significa máximamente estable (muchos dependientes, ninguna dependencia). Uno significa máximamente inestable (ningún dependiente, así que nada te impide cambiarlo).
- **Abstracción (A)**: el número de clases abstractas e interfaces dividido por el número total de clases. Cero significa totalmente concreto, uno significa totalmente abstracto.

Representa cada componente en un plano con I en el eje horizontal y A en el eje vertical. Dos esquinas son sanas. La superior izquierda (I = 0, A = 1) es un componente estable y totalmente abstracto, como un paquete de interfaces que el resto del sistema implementa. La inferior derecha (I = 1, A = 0) es un componente inestable y totalmente concreto, como la raíz de composición de una aplicación o un adaptador para un proveedor específico.

Las otras dos esquinas son un problema:

- **La zona de dolor** (cerca de I = 0, A = 0) contiene componentes que son concretos y de los que se depende mucho. Cada cambio se propaga por todos los dependientes, así que nadie quiere cambiarlos, y aun así son concretos, así que la única forma de extenderlos es editarlos. Un módulo compartido del esquema de la base de datos es el residente clásico.
- **La zona de inutilidad** (cerca de I = 1, A = 1) contiene abstracciones que nadie implementa ni usa. Normalmente son sobras: interfaces creadas «por flexibilidad» que nunca tuvieron una segunda implementación.

La línea de (0, 1) a (1, 0) es lo que Martin llama la **secuencia principal**. Su ecuación es `A + I = 1`. La **distancia** de un componente a ella, `D = |A + I - 1|`, es un solo número entre 0 y 1 que te dice lo desequilibrado que está. No necesitas que los componentes estén exactamente sobre la línea; quieres que estén cerca de ella, y quieres saber cuáles se alejan.

¿Por qué la abstracción rescata a un componente estable? Por el [Principio abierto-cerrado](../principio-abierto-cerrado/). El código que depende de una interfaz puede recibir comportamiento nuevo mediante una implementación nueva, en algún otro componente inestable, sin que el componente estable cambie en absoluto. Entonces la estabilidad deja de ser una jaula.

Algunos componentes concretos están legítimamente en la zona de dolor porque no son volátiles. El tipo de cadena de la biblioteca estándar es concreto y todo depende de él, y eso está bien porque casi nunca cambia. El principio pega más fuerte en los componentes que son muy usados y que todavía evolucionan: reglas de negocio, esquemas, tipos de dominio compartidos.

## Ejemplo

Piensa en una tienda en línea dividida en paquetes de workspace. El equipo ejecuta en la integración continua un pequeño script que lee el grafo de paquetes e informa de las métricas de cada paquete. El script de abajo trabaja con granularidad de módulo (cuenta los paquetes dependientes, no las clases dependientes), que es más gruesa que la definición de Martin y suficiente para detectar los valores atípicos.

```typescript
interface ComponentInfo {
  name: string;
  dependsOn: readonly string[];
  abstractTypes: number; // exported interfaces and abstract classes
  totalTypes: number;    // all exported classes, interfaces, and type aliases with behavior
}

type Zone = "main-sequence" | "zone-of-pain" | "zone-of-uselessness";

interface ComponentMetrics {
  name: string;
  fanIn: number;
  fanOut: number;
  instability: number;
  abstractness: number;
  distance: number;
  zone: Zone;
}

export function analyzeComponents(
  components: readonly ComponentInfo[],
  tolerance = 0.5,
): ComponentMetrics[] {
  const fanIn = new Map<string, number>(components.map((c) => [c.name, 0]));
  for (const component of components) {
    for (const dep of component.dependsOn) {
      if (fanIn.has(dep)) fanIn.set(dep, (fanIn.get(dep) ?? 0) + 1);
    }
  }

  return components.map((component) => {
    const ca = fanIn.get(component.name) ?? 0;
    const ce = component.dependsOn.filter((d) => fanIn.has(d)).length;
    const instability = ca + ce === 0 ? 1 : ce / (ca + ce);
    const abstractness = component.totalTypes === 0 ? 0 : component.abstractTypes / component.totalTypes;
    const distance = Math.abs(abstractness + instability - 1);

    let zone: Zone = "main-sequence";
    if (distance > tolerance) zone = abstractness + instability < 1 ? "zone-of-pain" : "zone-of-uselessness";

    return { name: component.name, fanIn: ca, fanOut: ce, instability, abstractness, distance, zone };
  });
}

const shop: ComponentInfo[] = [
  { name: "@shop/payments-api", dependsOn: [], abstractTypes: 6, totalTypes: 7 },
  { name: "@shop/orders-domain", dependsOn: ["@shop/payments-api", "@shop/db-schema"], abstractTypes: 4, totalTypes: 12 },
  { name: "@shop/db-schema", dependsOn: [], abstractTypes: 0, totalTypes: 18 },
  { name: "@shop/payments-stripe", dependsOn: ["@shop/payments-api"], abstractTypes: 0, totalTypes: 5 },
  { name: "@shop/reporting", dependsOn: ["@shop/db-schema", "@shop/orders-domain"], abstractTypes: 0, totalTypes: 9 },
  { name: "@shop/checkout-app", dependsOn: ["@shop/orders-domain", "@shop/payments-stripe", "@shop/db-schema"], abstractTypes: 0, totalTypes: 14 },
];

for (const m of analyzeComponents(shop)) {
  if (m.zone !== "main-sequence") {
    console.warn(`${m.name}: I=${m.instability.toFixed(2)} A=${m.abstractness.toFixed(2)} D=${m.distance.toFixed(2)} (${m.zone})`);
  }
}
// @shop/db-schema: I=0.00 A=0.00 D=1.00 (zone-of-pain)
```

El informe señala `@shop/db-schema`: tres paquetes dependen de él, no depende de nada y solo contiene tipos concretos de filas y auxiliares de consultas. Cada cambio del esquema obliga a editar orders, reporting y checkout. Mientras tanto, `@shop/payments-api` es igual de estable y no causa dolor, porque es casi por completo interfaces.

Este es el aspecto de `@shop/payments-api`, y así vive el código volátil del proveedor en un paquete inestable que depende de él.

```typescript
// @shop/payments-api: stable and abstract
export interface Money { amountMinor: number; currency: string }

export interface ChargeRequest { orderId: string; amount: Money; customerToken: string }

export type ChargeOutcome =
  | { kind: "succeeded"; providerReference: string }
  | { kind: "declined"; reason: string };

export interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeOutcome>;
  refund(providerReference: string, amount: Money): Promise<void>;
}

// @shop/payments-stripe: unstable and concrete
import type { ChargeOutcome, ChargeRequest, Money, PaymentGateway } from "@shop/payments-api";

export class StripeGateway implements PaymentGateway {
  constructor(private readonly apiKey: string, private readonly baseUrl = "https://api.stripe.com") {}

  async charge(request: ChargeRequest): Promise<ChargeOutcome> {
    const response = await fetch(`${this.baseUrl}/v1/payment_intents`, {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}`, "idempotency-key": request.orderId },
      body: new URLSearchParams({
        amount: String(request.amount.amountMinor),
        currency: request.amount.currency.toLowerCase(),
        payment_method: request.customerToken,
        confirm: "true",
      }),
    });
    const body = (await response.json()) as { id?: string; error?: { message: string } };
    return body.id ? { kind: "succeeded", providerReference: body.id } : { kind: "declined", reason: body.error?.message ?? "unknown" };
  }

  async refund(providerReference: string, amount: Money): Promise<void> {
    await fetch(`${this.baseUrl}/v1/refunds`, {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}` },
      body: new URLSearchParams({ payment_intent: providerReference, amount: String(amount.amountMinor) }),
    });
  }
}
```

Agregar un segundo proveedor significa agregar un paquete inestable nuevo. `@shop/payments-api` y todo lo que depende de él quedan intactos. La corrección para `@shop/db-schema` sigue la misma forma: mueve las consultas que necesita el dominio detrás de interfaces de repositorio de las que es dueño `@shop/orders-domain`, y deja que un paquete concreto `@shop/orders-postgres` las implemente, para que el esquema concreto se vuelva una hoja de la que solo dependen los adaptadores.

## Cuándo usarlo

- Estás dividiendo una base de código en componentes que se compilan o publican por separado (paquetes de workspace, bibliotecas, servicios que comparten un paquete cliente) y necesitas decidir qué va dónde.
- Un paquete compartido se ha vuelto algo que nadie se atreve a tocar, y quieres entender por qué y qué extraer.
- Estás revisando un grafo de dependencias y quieres una señal barata y objetiva de hacia dónde debería ir primero la atención de diseño.
- Estás diseñando un plugin o un punto de extensión sobre el que construirán terceros, y debe mantenerse estable durante años.
- Estás aplicando el Principio de inversión de dependencias a nivel de arquitectura y quieres verificar que la inversión de verdad ocurrió.

## Cuándo no usarlo

- Dentro de un solo módulo pequeño o un script de vida corta, donde no hay fronteras entre componentes que equilibrar.
- En los cimientos concretos no volátiles, como el runtime de un lenguaje, una biblioteca de fechas o un tipo de dinero que no ha cambiado en años. Ser concreto y estable es inofensivo cuando el código no cambia.
- Como un objetivo a optimizar. Llevar cada paquete a D = 0 agregando interfaces que nadie necesita crea la zona de inutilidad a propósito.
- Cuando el equipo todavía está descubriendo el dominio y las fronteras de los componentes se mueven cada semana. Mide después, cuando la forma se haya asentado.

## Cómo aplicar el principio

1. **Dibuja el grafo de componentes.** La mayoría de los ecosistemas pueden producir uno: los manifiestos del workspace, escáneres de importaciones como dependency-cruiser o Madge para TypeScript, NDepend para .NET, JDepend para Java. Necesitas el fan-in, el fan-out y un recuento de tipos abstractos contra concretos.
2. **Calcula I, A y D.** Ordena por D y mira los primeros. Ignora lo que sabes que no es volátil.
3. **Para un componente en la zona de dolor**, pregúntate qué cambia en él. Extrae la política estable a interfaces en ese componente (o en un componente abstracto nuevo), y empuja el código concreto volátil a un componente nuevo, del que dependan menos, que las implemente. Los dependientes cambian a las interfaces.
4. **Para un componente en la zona de inutilidad**, borra las abstracciones sin uso o fusiónalas en el componente que las usa.
5. **Verifica la dirección con el Principio de dependencias estables.** Después del cambio, cada dependencia debería apuntar de un componente menos estable a uno más estable. Si un componente abstracto depende de uno concreto, la abstracción tiene una fuga.
6. **Sigue la evolución de D con el tiempo.** Una línea de tendencia en la integración continua detecta la deriva mucho antes de que alguien sienta el dolor.

## Mal uso y límites

Las métricas son burdas. Contar clases trata igual una interfaz de diez líneas y una clase abstracta de dos mil, y los alias de tipos, las funciones y los módulos de TypeScript no se corresponden limpiamente con una «clase abstracta». Usa los números para iniciar una conversación, no para terminarla.

La estabilidad en el sentido de Martin ignora con qué frecuencia cambia de verdad el código. Un paquete con mucho fan-in que nunca cambia no es un problema; un paquete con un fan-in moderado que cambia cada sprint puede serlo. Combinar las métricas del grafo con la frecuencia de cambio del control de versiones (con qué frecuencia se toca cada paquete) da una imagen mucho mejor.

El principio también puede empujar a los equipos hacia la abstracción especulativa: una interfaz por cada clase «porque el paquete es estable». Ese coste es real, en indirección, en una navegación más difícil, en pruebas que hacen mock de todo. Ver [No vas a necesitarlo](../no-vas-a-necesitarlo/). Las abstracciones deberían venir de una necesidad real de variar el comportamiento, que normalmente se descubre cuando llega la segunda implementación.

Por último, el SAP trata de las dependencias en tiempo de compilación y de publicación. No dice nada directamente sobre el acoplamiento en tiempo de ejecución entre servicios, donde una API «estable» se mantiene estable con versionado y contratos y no con interfaces.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los componentes muy usados se pueden extender sin editarse | Más interfaces e indirección, así que el código es más difícil de seguir |
| Da una señal objetiva y automatizable (la distancia a la secuencia principal) | Las métricas son burdas y fáciles de manipular o malinterpretar |
| Concentra la volatilidad en componentes hoja que son baratos de cambiar | Requiere una raíz de composición para conectar las implementaciones concretas con las abstracciones |
| Hace visible la intención arquitectónica en el grafo de paquetes | Fomenta la abstracción prematura si se aplica como regla y no como diagnóstico |

La tensión central está entre la flexibilidad y lo directo. Las abstracciones te compran la libertad de cambiar el comportamiento sin tocar código muy usado, y te cuestan una capa de indirección cada vez que alguien lo lee. El SAP te dice dónde vale la pena pagar ese coste: en los componentes de los que todo depende y que todavía cambian. En todos los demás lugares, el código concreto y simple suele ser la mejor opción.

## Patrones relacionados

- [Principio de dependencias estables](../principio-de-dependencias-estables/): define la estabilidad y exige que las dependencias apunten hacia ella; el SAP agrega que los componentes estables deberían ser abstractos.
- [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/): el primer principio de acoplamiento; las métricas de estabilidad solo tienen sentido en un grafo sin ciclos.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): el SDP más el SAP juntos son el DIP aplicado a los componentes.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): la razón por la que los componentes abstractos se pueden extender sin modificarse.
- [Principio de cierre común](../principio-de-cierre-común/): decide qué clases cambian juntas y por lo tanto comparten un componente.
- [Plugin](../plugin/): un anfitrión estable y abstracto con plugins inestables y concretos es el SAP en su forma más pura.
- [Bajo acoplamiento](../bajo-acoplamiento/): la meta más amplia que estas métricas ayudan a medir.

## Referencias y lecturas adicionales

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, capítulo 14, «Component Coupling». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. Introduce los principios y las métricas de paquetes. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, «Stability», *C++ Report*, 1997.
- Robert C. Martin, «Granularity», *C++ Report*, 1996.
- Robert C. Martin, «OO Design Quality Metrics: An Analysis of Dependencies», 1994. El artículo temprano que propuso la inestabilidad, la abstracción y la secuencia principal.
- Wikipedia, «Software package metrics». <https://en.wikipedia.org/wiki/Software_package_metrics>
- Wikipedia, «Package principles». <https://en.wikipedia.org/wiki/Package_principles>
- Adam Tornhill, *Your Code as a Crime Scene*, Pragmatic Bookshelf, 2015. Combina la frecuencia de cambio del control de versiones con el análisis estructural, un complemento útil de las métricas de estabilidad.
