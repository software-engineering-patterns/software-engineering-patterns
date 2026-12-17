---
title: Dominio central
slug: dominio-central
category: domain-driven-design
kind: pattern
summary: Identifica la parte del dominio que le da al negocio su ventaja competitiva, y concentra ahí a tus mejores personas, el modelado más profundo y el diseño más cuidadoso.
aliases:
  - Subdominio central
  - Core Domain
  - Core Subdomain
tags:
  - domain-driven-design
  - strategic-design
  - distillation
  - prioritization
related:
  - subdominio-genérico
  - subdominio-de-soporte
  - contexto-delimitado
  - lenguaje-ubicuo
  - modelo-de-dominio
  - mapa-de-contextos
  - descomposición-por-subdominio
  - no-inventado-aquí
---
# Dominio central

## Resumen

El dominio central es la parte de tu dominio de negocio que hace distintivo al negocio: la capacidad por la que las personas clientes te eligen y que la competencia no puede copiar con facilidad. El diseño guiado por el dominio te pide encontrarlo, nombrarlo y dedicarle un esfuerzo desproporcionado, mientras tratas todo lo demás como de apoyo o genérico y lo resuelves de la forma más barata que sea sensata. Evans lo presenta como el centro de la «destilación», el trabajo de separar lo esencial de lo incidental en un modelo grande.

## También conocido como

Subdominio central (Core Subdomain), el término que usan los libros de Vernon y de Khononov y buena parte de lo que se escribe hoy sobre DDD cuando se distingue el espacio del problema (subdominio) del espacio de la solución (contexto delimitado).

## Intención

Centrar el escaso talento y esfuerzo de diseño en la parte del sistema donde la excelencia crea más valor de negocio, y evitar gastar ese esfuerzo en capacidades que cualquier solución comercial competente podría proporcionar.

## Problema

Una startup de intermediación de fletes conecta a los cargadores que necesitan mover cargas con transportistas independientes que tienen capacidad vacía. Sus fundadores creen que su ventaja es la fijación de precios: ofrecerle a un cargador un precio que gane la carga y que aun así deje un margen después de pagarle al transportista, basándose en el historial de la ruta, la estacionalidad y la rapidez con la que se han cubierto cargas parecidas.

Dieciocho meses después, el equipo de ingeniería de doce personas ha construido mucho. Escribieron su propia autenticación de personas usuarias con reglas de contraseña e inicio de sesión de varios factores. Construyeron un motor de facturación con generación de PDF y correos de reclamación de pagos. Construyeron un escáner de documentos para cartas de porte, un sistema de chat para despachadores y un flujo de alta de transportistas con comprobación de certificados de seguro. Cada uno estaba bien construido.

La fijación de precios, mientras tanto, es una fórmula de hoja de cálculo trasladada a una función con una tabla de márgenes fija en el código. Las personas ingenieras más experimentadas trabajaron en el sistema de chat porque era técnicamente interesante. Cuando un competidor lanza una fijación de precios más inteligente, la startup pierde rutas que antes ganaba, y no tiene un modelo lo bastante rico para responder rápido.

Nada salió mal en ninguna decisión individual. El equipo simplemente nunca preguntó de qué parte del sistema dependería la vida del negocio, así que el esfuerzo fluyó hacia lo que fuera urgente o divertido.

## Contexto y fuerzas

- **El esfuerzo es finito.** Todo sistema tiene más partes de las que cualquier equipo puede hacer excelentes. Las decisiones sobre dónde invertir ocurren las tome alguien a propósito o no.
- **No todas las partes son iguales.** Algunas capacidades diferencian al negocio; la mayoría son necesarias pero ordinarias.
- **Interesante no es lo mismo que valioso.** Las personas desarrolladoras gravitan hacia los problemas técnicamente desafiantes, que a menudo son infraestructura genérica.
- **Los problemas genéricos ya tienen soluciones.** La autenticación, la facturación, el envío de correos y el almacenamiento de documentos son problemas resueltos con productos y servicios maduros.
- **El núcleo suele ser lo más difícil de modelar.** Es donde el conocimiento del dominio es profundo, tácito y cambiante, lo que lo hace difícil y lento de acertar.
- **La estrategia cambia.** Lo que hoy es central puede convertirse en commodity mañana, y surgen nuevas áreas centrales.

## Solución

Destila el modelo. Averigua, con el negocio, qué parte del dominio es la central, y haz que esa parte sea fácil de distinguir de la gran masa de modelo y código de apoyo. Mantén pequeño el núcleo y pon en él a tus personas más capaces. Dedica ahí el esfuerzo a encontrar un modelo profundo y un diseño lo bastante flexible para seguirle el paso al negocio. Cada inversión en otra parte debería justificarse por cómo sirve al núcleo.

En la práctica, esto significa clasificar los subdominios en tres tipos:

- **Dominio central**: diferenciador, complejo y cambiante. Constrúyelo internamente con tus personas más fuertes y un [Modelo de dominio](../modelo-de-dominio/) rico.
- **[Subdominio de soporte](../subdominio-de-soporte/)**: específico de tu negocio pero no una fuente de ventaja. Constrúyelo de forma simple, o externalízalo; un [Guion de transacción](../guion-de-transacción/) o una aplicación CRUD suele bastar.
- **[Subdominio genérico](../subdominio-genérico/)**: problemas que tiene cualquier negocio. Compra, suscríbete o adopta código abierto.

Los participantes son:

- **El dominio central** y el contexto delimitado (o los contextos) que lo implementan.
- **Las personas expertas en el dominio** que tienen el conocimiento profundo, a menudo tácito, que el modelo central debe capturar.
- **Las personas desarrolladoras más fuertes**, asignadas ahí a propósito y mantenidas ahí el tiempo suficiente para ganar profundidad.
- **Una declaración de la visión del dominio**: un documento corto, en términos de Evans, que describe el dominio central y su valor para que todos estén de acuerdo en qué es.
- **Los subdominios de soporte y genéricos**, mantenidos deliberadamente más simples y conectados al núcleo mediante fronteras claras.

Las técnicas de destilación de Evans ayudan a hacer visible el núcleo: una declaración de la visión del dominio para describirlo, un núcleo resaltado para marcarlo en la documentación, mecanismos cohesivos y subdominios genéricos factorizados fuera de él, y un núcleo segregado cuando los conceptos centrales están enredados con los de apoyo.

## Estructura

```mermaid
flowchart TB
    subgraph Core["Core domain: lane pricing"]
        Pricing["Rich domain model<br/>LaneQuote, MarketSignal, MarginPolicy"]
    end
    subgraph Supporting["Supporting subdomains"]
        Onboarding["Carrier onboarding<br/>(simple CRUD)"]
        Tracking["Load tracking"]
    end
    subgraph Generic["Generic subdomains"]
        Auth["Identity provider<br/>(bought)"]
        Billing["Invoicing service<br/>(bought)"]
        Email["Email delivery<br/>(bought)"]
    end
    Pricing --> Tracking
    Onboarding --> Pricing
    Pricing --> Billing
    Onboarding --> Auth
    Tracking --> Email
```

El núcleo está en el centro, construido internamente con cuidado. Los subdominios de soporte se construyen de forma simple, porque deben ajustarse al negocio pero no lo diferencian. Los subdominios genéricos se compran y se integran mediante adaptadores delgados o una [Capa anticorrupción](../capa-anticorrupción/). En un [Mapa de contextos](../mapa-de-contextos/) puedes mostrar la misma clasificación con colores o etiquetas, lo que hace concretas las conversaciones sobre la asignación de personas y la inversión.

## Ejemplo

La intermediaria reconstruye la fijación de precios como un modelo rico, con conceptos explícitos que usan las personas expertas en el dominio: rutas, señales del mercado, un margen objetivo que pone un suelo a la cotización y una explicación de cada precio para que los corredores puedan confiar en él. Las preocupaciones genéricas (enviar la cotización por correo) se quedan detrás de un puerto delgado.

```typescript
// ----- Core domain: lane pricing. Rich, explicit, tested in depth. -----
export type Equipment = "dry_van" | "reefer" | "flatbed";

export class Lane {
  constructor(readonly originZip3: string, readonly destinationZip3: string, readonly equipment: Equipment) {
    if (!/^\d{3}$/.test(originZip3) || !/^\d{3}$/.test(destinationZip3)) throw new Error("Lanes use 3-digit ZIP prefixes");
  }
  get key(): string {
    return `${this.originZip3}>${this.destinationZip3}:${this.equipment}`;
  }
}

export interface MarketSignal {
  medianCarrierRatePerMile: number; // what carriers accepted on this lane recently
  loadToTruckRatio: number;         // above 1 means more loads than trucks
  hoursToCoverP50: number;          // how long similar loads took to find a carrier
}

export interface MarginPolicy {
  targetMargin: number; // 0.15 means 15% over expected carrier cost
  floorMargin: number;  // never quote below this
}

export interface QuoteLine { label: string; amountCents: number }

export class LaneQuote {
  private constructor(
    readonly lane: Lane,
    readonly miles: number,
    readonly expectedCarrierCostCents: number,
    readonly shipperPriceCents: number,
    readonly explanation: readonly QuoteLine[],
  ) {}

  get marginCents(): number {
    return this.shipperPriceCents - this.expectedCarrierCostCents;
  }

  static price(lane: Lane, miles: number, signal: MarketSignal, policy: MarginPolicy, pickupInHours: number): LaneQuote {
    const base = Math.round(signal.medianCarrierRatePerMile * miles * 100);

    // Tight markets and urgent pickups raise what we will have to pay a carrier.
    const tightness = Math.min(Math.max(signal.loadToTruckRatio - 1, 0) * 0.08, 0.25);
    const urgency = pickupInHours < signal.hoursToCoverP50 ? 0.06 : 0;
    const expectedCarrierCost = Math.round(base * (1 + tightness + urgency));

    const margin = Math.max(policy.targetMargin - tightness / 2, policy.floorMargin);
    const shipperPrice = Math.round(expectedCarrierCost * (1 + margin));

    return new LaneQuote(lane, miles, expectedCarrierCost, shipperPrice, [
      { label: `Market rate, ${miles} mi`, amountCents: base },
      { label: "Capacity tightness", amountCents: Math.round(base * tightness) },
      { label: "Short-notice pickup", amountCents: Math.round(base * urgency) },
      { label: `Brokerage margin (${(margin * 100).toFixed(1)}%)`, amountCents: shipperPrice - expectedCarrierCost },
    ]);
  }
}

// ----- Generic subdomain: notifications. Bought, wrapped thinly. -----
export interface QuoteMailer {
  send(to: string, subject: string, lines: readonly QuoteLine[], totalCents: number): Promise<void>;
}

// ----- Application service: coordinates core and generic parts. -----
export class QuoteShipperService {
  constructor(
    private readonly signals: { forLane(lane: Lane): Promise<MarketSignal> },
    private readonly policy: MarginPolicy,
    private readonly mailer: QuoteMailer,
  ) {}

  async quote(shipperEmail: string, lane: Lane, miles: number, pickupInHours: number): Promise<LaneQuote> {
    const signal = await this.signals.forLane(lane);
    const quote = LaneQuote.price(lane, miles, signal, this.policy, pickupInHours);
    await this.mailer.send(shipperEmail, `Your quote for ${lane.key}`, quote.explanation, quote.shipperPriceCents);
    return quote;
  }
}
```

Uso, con el servicio genérico de correo simulado como lo sería el adaptador del proveedor:

```typescript
const service = new QuoteShipperService(
  { forLane: async () => ({ medianCarrierRatePerMile: 2.35, loadToTruckRatio: 2.5, hoursToCoverP50: 18 }) },
  { targetMargin: 0.15, floorMargin: 0.08 },
  { send: async (to, subject) => console.log(`mail to ${to}: ${subject}`) },
);

const quote = await service.quote("ops@shipper.example", new Lane("606", "752", "reefer"), 925, 12);
console.log(quote.shipperPriceCents, quote.marginCents);
```

Mira dónde está la sofisticación. El modelo de precios tiene conceptos con nombre, invariantes y explicaciones, porque ahí es donde compite el negocio y donde los corredores y quienes analizan precios seguirán pidiendo cambios. El servicio de correo es una interfaz con un método, implementada por el SDK de un proveedor. La autenticación y la facturación no aparecen en absoluto, porque la startup reemplazó sus versiones hechas en casa con servicios comprados y movió a esas personas ingenieras a la fijación de precios.

## Cuándo usarlo

- Estás construyendo un sistema para un negocio con varias capacidades distintas y capacidad de ingeniería limitada.
- Necesitas decidir qué construir, qué comprar y qué externalizar.
- Estás asignando personas a equipos y quieres a quienes modelan mejor donde más importa.
- El esfuerzo de diseño de tu sistema está repartido de forma uniforme, o concentrado en partes técnicamente interesantes pero no diferenciadoras.
- Estás descomponiendo un sistema en servicios o módulos y quieres fronteras que reflejen el valor de negocio (consulta [Descomposición por subdominio](../descomposición-por-subdominio/)).
- Estás escribiendo un documento de visión o de estrategia para un producto y necesitas declarar qué hace que valga la pena construirlo.

## Cuándo no usarlo

- Todo el producto es una capa delgada sobre capacidades genéricas, sin ninguna parte que diferencie al negocio. Compra o ensambla; no hay nada que destilar.
- Estás construyendo una herramienta pequeña y de vida corta donde la clasificación costaría más de lo que ahorra.
- Usarías la etiqueta para despreciar todo lo demás. Los subdominios de soporte y genéricos todavía tienen que funcionar bien; «no central» significa «más simple», no «descuidado».
- El negocio no ha decidido su estrategia. Las personas ingenieras no pueden descubrir solas el dominio central; surge de conversaciones con la dirección y con las personas expertas en el dominio.
- Te tienta declarar central cada subdominio. Si todo es central, nada lo es, y el patrón no te da ninguna guía.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Concentra a las mejores personas y el mejor diseño en lo que crea más valor | Requiere acuerdo sobre la estrategia de negocio, lo que puede ser políticamente difícil |
| Justifica comprar o externalizar las capacidades genéricas, ahorrando tiempo y dinero | Las etiquetas pueden desmoralizar a los equipos que trabajan en áreas de soporte o genéricas |
| Da una justificación clara para las decisiones de asignación de personas, de secuencia y de construir o comprar | El núcleo cambia con el tiempo; las clasificaciones quedan obsoletas si no se revisan |
| Mantiene el núcleo pequeño y centrado, lo que hace factible el modelado profundo | Las soluciones genéricas compradas traen restricciones del proveedor y trabajo de integración |
| Crea un vocabulario compartido para hablar de inversión entre ingeniería y negocio | Identificar mal el núcleo desperdicia justo el esfuerzo que el patrón trata de concentrar |

La tensión central es el enfoque frente a la completitud. Cada capacidad de un producto debe funcionar, pero solo unas cuantas merecen tu mejor esfuerzo. Concentrarse en el núcleo significa aceptar «suficientemente bueno» en otras partes, lo que a algunas personas ingenieras y partes interesadas les resulta incómodo. El fallo opuesto es peor: un sistema pulido de forma uniforme cuya parte más importante no es mejor que la de un competidor. Decide el núcleo con el negocio, revisa la decisión a medida que se mueve el mercado, y deja que la decisión de construir, comprar o [externalizar](https://en.wikipedia.org/wiki/Outsourcing) cada uno de los otros subdominios se desprenda de ella.

## Notas de implementación

- **Escribe una declaración de la visión del dominio.** Una página, que describa el dominio central y su propuesta de valor, acordada con la dirección del negocio. Termina con muchas discusiones.
- **Usa a fondo un [Lenguaje ubicuo](../lenguaje-ubicuo/) en el núcleo.** El núcleo es donde el lenguaje preciso rinde más. Invierte en conversaciones con las personas expertas en el dominio y mantén los nombres del código alineados con los suyos.
- **Mantén pequeño el núcleo.** Factoriza los mecanismos genéricos (algoritmos de planificación de horarios, unidades de medida, cálculos de tarifas) en módulos cohesivos para que el núcleo contenga solo lo distintivo.
- **Protege el núcleo de los sistemas genéricos.** Integra los servicios comprados mediante adaptadores o una capa anticorrupción para que los modelos de los proveedores no se filtren en tu código más importante. No seas un [Conformista](../conformista/) en el núcleo.
- **Asigna a las personas a propósito.** Pon en el núcleo a quienes tienen experiencia modelando y mantenlos ahí. Rotarlos al terminar cada proyecto tira a la basura un conocimiento del dominio ganado con esfuerzo.
- **Cuidado con [No inventado aquí](../no-inventado-aquí/).** La atracción por construir internamente cosas genéricas es fuerte. Pregúntate si el trabajo fortalece el núcleo; si no, compra.
- **Revísalo con regularidad.** Herramientas como el mapeo de Wardley o los core domain charts de DDD Crew te ayudan a revisar si un subdominio sigue siendo diferenciador o se ha convertido en commodity.

## Usos conocidos

- *Domain-Driven Design* de Evans (2003) presenta el dominio central en la parte IV, «Strategic Design», como el foco de la destilación.
- La guía de microservicios de Microsoft clasifica los subdominios de su escenario de referencia de entregas con drones en subdominios centrales (envíos, gestión de drones), de soporte (facturación) y genéricos (cuentas de personas usuarias, centro de atención telefónica).
- *Learning Domain-Driven Design* de Vlad Khononov construye sus capítulos de diseño estratégico sobre la clasificación central, de soporte y genérico, vinculando cada uno a las decisiones de construir, externalizar o comprar.

## Patrones relacionados

- [Subdominio genérico](../subdominio-genérico/): capacidades que necesita cualquier negocio; cómpralas o reutilízalas para que el núcleo reciba el esfuerzo.
- [Subdominio de soporte](../subdominio-de-soporte/): específico del negocio pero no diferenciador; constrúyelo de forma simple.
- [Contexto delimitado](../contexto-delimitado/): la frontera del espacio de la solución que implementa el núcleo; idealmente el núcleo tiene su propio contexto.
- [Lenguaje ubicuo](../lenguaje-ubicuo/): más valioso, y mantenido con más cuidado, en el núcleo.
- [Modelo de dominio](../modelo-de-dominio/): el estilo de modelado rico que el núcleo justifica y que los subdominios más simples a menudo no necesitan.
- [Mapa de contextos](../mapa-de-contextos/): muestra cómo se relaciona el núcleo con los otros contextos y cómo se protege de ellos.
- [Descomposición por subdominio](../descomposición-por-subdominio/): usa la clasificación de subdominios para definir las fronteras de los servicios.
- [No inventado aquí](../no-inventado-aquí/): el antipatrón de construir capacidades genéricas que debieron comprarse, dejando sin recursos al núcleo.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 15, «Distillation». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 2, «Domains, Subdomains, and Bounded Contexts». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016.
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, capítulo 1, «Analyzing Business Domains». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, «Using domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Chris Richardson, «Pattern: Decompose by subdomain», microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- DDD Crew, «Core Domain Charts». <https://github.com/ddd-crew/core-domain-charts>
- Wikipedia, «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
