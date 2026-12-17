---
title: Subdominio de soporte
slug: subdominio-de-soporte
category: domain-driven-design
kind: pattern
summary: Una parte del negocio que es específica de cómo operas y de la que depende el núcleo, pero que no te diferencia, así que la construyes tú mismo de la forma más simple que puedas.
aliases:
  - Subdominio de apoyo
  - Supporting Subdomain
tags:
  - strategic-design
  - domain-modeling
  - build-versus-buy
  - team-organization
related:
  - dominio-central
  - subdominio-genérico
  - contexto-delimitado
  - mapa-de-contextos
  - cliente-proveedor
  - guion-de-transacción
  - descomposición-por-subdominio
  - capa-anticorrupción
---
# Subdominio de soporte

## Resumen

Un subdominio de soporte es una parte del negocio que existe por la forma particular en que operas, así que ningún proveedor la vende, pero no es aquello por lo que las personas clientes te eligen. El [Dominio central](../dominio-central/) depende de él, y por eso tiene que funcionar, pero no merece tu esfuerzo de modelado más profundo. El patrón dice que hay que reconocerlo, darle una frontera clara y construirlo con el diseño más simple que cubra la necesidad, a menudo un [Guion de transacción](../guion-de-transacción/) o una aplicación CRUD, con las personas y la gobernanza que le correspondan.

## Intención

Darle a una capacidad necesaria y específica del negocio exactamente la inversión que necesita: suficiente para ser confiable y servir bien al núcleo, y no más, para que el talento y la atención de modelado se mantengan concentrados en el dominio central.

## Problema

Piensa en una intermediaria digital de fletes. Los embarcadores publican cargas; la intermediaria encuentra transportistas para moverlas. La empresa compite con su motor de precios y emparejamiento, que predice cuánto costará una ruta la semana que viene y ofrece cada carga al transportista con más probabilidad de aceptarla con un buen margen. Ese motor es el dominio central, y recibe a las personas ingenieras más fuertes.

Antes de que se le pueda ofrecer una carga a cualquier transportista, sin embargo, hay que darlo de alta. La intermediaria revisa que la autorización de operación del transportista esté vigente, que su certificado de seguro cubra el valor de la carga, que haya firmado el contrato entre intermediaria y transportista, y que no esté en una lista interna de no usar después de un incidente de robo. Estas reglas reflejan el propio apetito de riesgo y los contratos de esta intermediaria. Ningún producto del mercado lo hace como lo necesitan, y las herramientas genéricas de cumplimiento que evaluaron cubrían solo la mitad.

De ahí se siguen dos modos de falla. En el primero, el alta se trata como algo secundario: unos cuantos scripts y una hoja de cálculo que mantiene operaciones. El motor de emparejamiento ofrece cargas a transportistas cuyo seguro venció el mes pasado, y la empresa absorbe una reclamación. En el segundo, un equipo entusiasta le da al alta el tratamiento completo: agregados ricos (consulta [Agregado](../agregado/)), eventos de dominio, fuente de eventos y una hoja de ruta de seis meses. El alta queda hermosa y el motor de precios se queda atrás frente a un competidor. Ninguno de los dos equipos preguntó qué tipo de subdominio es el alta.

## Contexto y fuerzas

- **El núcleo lo necesita.** Si la capacidad de soporte falla, el núcleo produce resultados equivocados o ilegales.
- **Nadie lo vende.** Codifica tus propios procesos, contratos o reglas, así que comprarlo no es opción, o los productos disponibles encajan mal.
- **No diferencia.** Las personas clientes no notarían un diseño más elegante aquí. Solo lo notan cuando se rompe.
- **La lógica suele ser modesta.** La mayoría de los subdominios de soporte son captura de datos, validación, flujos de trabajo y reportes, no invariantes intrincados.
- **El código simple tiende a pudrirse.** "Mantenlo simple" puede deslizarse hacia "nadie es dueño de esto", y así es como pasa el escenario de la hoja de cálculo.
- **La clasificación puede cambiar.** Un área de soporte que resulta ser una fuente de ventaja puede necesitar ascender a central, con el rediseño que eso implica.

## Solución

Clasifica cada subdominio, y cuando uno sea específico del negocio pero no diferenciador, trátalo como de soporte:

1. **Constrúyelo internamente, de forma simple.** Prefiere la arquitectura menos elaborada que lo mantenga correcto: pantallas CRUD, un [Guion de transacción](../guion-de-transacción/), un [Registro activo](../registro-activo/), una herramienta low-code o un servicio pequeño. Reserva las técnicas de un [Modelo de dominio](../modelo-de-dominio/) rico para el núcleo.
2. **Dale una frontera.** Ponlo en su propio [Contexto delimitado](../contexto-delimitado/) para que sus datos y su vocabulario no se enreden con el núcleo. Un esquema propio a menudo basta.
3. **Expón lo que el núcleo necesita, en los términos del núcleo.** El núcleo rara vez necesita todo el modelo de soporte. Necesita una respuesta: "¿este transportista es elegible para esta carga?". Publica esa respuesta como una interfaz estrecha.
4. **Acuerden la relación.** En el [Mapa de contextos](../mapa-de-contextos/), el núcleo suele ser un cliente río abajo del contexto de soporte, en un arreglo [Cliente-proveedor](../cliente-proveedor/) donde las necesidades del núcleo guían las prioridades del equipo de soporte.
5. **Asígnale personas con sensatez.** Personas desarrolladoras junior, un grupo de plataforma o un equipo tercerizado pueden ser buenos dueños de un subdominio de soporte, siempre que alguien sea claramente responsable.

Los participantes son:

- **Dominio central**: el consumidor cuya corrección depende de la capacidad de soporte.
- **Subdominio de soporte**: la capacidad específica del negocio, implementada con un diseño simple.
- **Interfaz publicada**: una superficie pequeña y estable de consultas o comandos que llama el núcleo.
- **Dueño**: un equipo con nombre responsable de mantener confiable el contexto de soporte.

La distinción clave frente a un [Subdominio genérico](../subdominio-genérico/) es de dónde viene la solución. Genérico significa "todos tienen este problema de la misma forma", así que compras o adoptas. De soporte significa "esto es específico nuestro pero no es por lo que ganamos", así que construyes, de forma barata.

## Estructura

```mermaid
flowchart LR
    subgraph Core["Core: pricing and matching"]
        ME[Load matcher]
    end
    subgraph Supporting["Supporting: carrier onboarding"]
        API[[Eligibility interface]]
        TS[Onboarding scripts]
        DB[(Carrier records)]
        UI[Ops admin screens]
    end
    subgraph Generic["Generic"]
        FMCSA[Authority lookup service]
    end
    ME -->|isEligible carrier, load| API
    API --> TS
    TS --> DB
    UI --> TS
    TS --> FMCSA
```

El emparejador de cargas hace una sola pregunta mediante la interfaz de elegibilidad. Detrás de ella, el contexto de alta es sencillo: pantallas de administración y scripts que leen y escriben registros de transportistas y de vez en cuando llaman a una consulta externa de autorizaciones. El núcleo nunca ve certificados de seguro ni versiones de contratos, solo un sí o un no con motivos.

## Ejemplo

El contexto de alta expone una sola pregunta. Su tipo está diseñado alrededor de lo que el núcleo necesita para decidir, no alrededor de cómo el alta guarda los datos.

```typescript
// Published interface of the supporting context.
export type IneligibilityReason =
  | "authority-inactive"
  | "insurance-expired"
  | "insurance-below-cargo-value"
  | "agreement-unsigned"
  | "blocked";

export type Eligibility =
  | { eligible: true }
  | { eligible: false; reasons: IneligibilityReason[] };

export interface CarrierEligibility {
  check(carrierId: string, load: { cargoValueCents: number; pickupDate: Date }): Promise<Eligibility>;
}
```

Por dentro, la implementación es simple a propósito. Es un guion de transacción sobre unas cuantas tablas. No hay agregados ni eventos de dominio porque las reglas son una lista de verificación corta y los datos cambian mediante pantallas de administración.

```typescript
interface CarrierRow {
  id: string;
  authorityStatus: "active" | "inactive" | "revoked";
  insuranceExpiresOn: Date | null;
  cargoCoverageCents: number;
  agreementSignedVersion: number | null;
  blockedReason: string | null;
}

interface Database {
  queryOne<T>(sql: string, params: unknown[]): Promise<T | undefined>;
}

const CURRENT_AGREEMENT_VERSION = 4;

export class SqlCarrierEligibility implements CarrierEligibility {
  constructor(private readonly db: Database) {}

  async check(
    carrierId: string,
    load: { cargoValueCents: number; pickupDate: Date },
  ): Promise<Eligibility> {
    const carrier = await this.db.queryOne<CarrierRow>(
      `SELECT id, authority_status AS "authorityStatus",
              insurance_expires_on AS "insuranceExpiresOn",
              cargo_coverage_cents AS "cargoCoverageCents",
              agreement_signed_version AS "agreementSignedVersion",
              blocked_reason AS "blockedReason"
         FROM carriers WHERE id = $1`,
      [carrierId],
    );
    if (!carrier) throw new Error(`Unknown carrier ${carrierId}`);

    const reasons: IneligibilityReason[] = [];
    if (carrier.authorityStatus !== "active") reasons.push("authority-inactive");
    if (!carrier.insuranceExpiresOn || carrier.insuranceExpiresOn < load.pickupDate) {
      reasons.push("insurance-expired");
    } else if (carrier.cargoCoverageCents < load.cargoValueCents) {
      reasons.push("insurance-below-cargo-value");
    }
    if ((carrier.agreementSignedVersion ?? 0) < CURRENT_AGREEMENT_VERSION) {
      reasons.push("agreement-unsigned");
    }
    if (carrier.blockedReason !== null) reasons.push("blocked");

    return reasons.length === 0 ? { eligible: true } : { eligible: false, reasons };
  }
}
```

El dominio central, en cambio, tiene un modelo más rico. Consume la elegibilidad como una entrada entre muchas y mantiene su atención en lo que hace bien.

```typescript
interface Load {
  id: string;
  laneId: string;
  cargoValueCents: number;
  pickupDate: Date;
}

interface CarrierCandidate {
  carrierId: string;
  acceptanceProbability: number; // from the pricing model
  expectedMarginCents: number;
}

interface CandidateRanker {
  rank(load: Load): Promise<CarrierCandidate[]>;
}

export class LoadOfferPlanner {
  constructor(
    private readonly ranker: CandidateRanker,
    private readonly eligibility: CarrierEligibility,
  ) {}

  async planOffers(load: Load, maxOffers: number): Promise<CarrierCandidate[]> {
    const ranked = await this.ranker.rank(load);
    const offers: CarrierCandidate[] = [];

    for (const candidate of ranked) {
      if (offers.length === maxOffers) break;
      const result = await this.eligibility.check(candidate.carrierId, load);
      if (result.eligible) offers.push(candidate);
    }
    return offers;
  }
}

// Usage
declare const ranker: CandidateRanker;
declare const db: Database;
const planner = new LoadOfferPlanner(ranker, new SqlCarrierEligibility(db));
const offers = await planner.planOffers(
  { id: "LD-88213", laneId: "CHI-ATL", cargoValueCents: 18_500_000, pickupDate: new Date("2026-12-14") },
  3,
);
console.log(offers.map((o) => o.carrierId));
```

La asimetría es el punto. El código de alta son unas 50 líneas de lógica simple que una persona recién contratada puede cambiar en su segundo día. El motor de emparejamiento es donde la empresa invierte en modelos, experimentos y diseño cuidadoso. Ambos están probados, ambos tienen dueños, y la frontera entre ellos es una sola interfaz.

## Cuándo usarlo

- El núcleo requiere la capacidad pero las personas clientes no te elegirían por ella.
- Refleja tus propios procesos, contratos o políticas, así que ningún producto comercial encaja sin una personalización pesada.
- La lógica de negocio es modesta: validación, pasos de flujo de trabajo, captura de datos, reportes.
- Necesitas decidir cuánta ingeniería invertir en una parte del sistema y quieres una respuesta con fundamento.
- Estás dividiendo un monolito con la [Descomposición por subdominio](../descomposición-por-subdominio/) y necesitas ordenar los contextos por valor estratégico.
- Quieres darle a un equipo con menos experiencia o externo un área bien delimitada y de menor riesgo de la cual ser dueño.

## Cuándo no usarlo

- Un producto maduro o una herramienta de código abierto ya lo resuelve bien. Entonces es genérico: compra o adopta en lugar de construir.
- El área es donde de verdad compites, aunque parezca rutinaria. Si un mejor flujo de alta fuera la razón por la que los transportistas prefieren tu intermediaria, el alta sería central.
- La lógica es de verdad compleja, con invariantes que interactúan y cambios de reglas frecuentes de las personas expertas en el dominio. Un diseño simple se derrumbará; trátalo con más cuidado, y pregúntate si de verdad es de soporte.
- Todo el sistema es lo bastante pequeño para que la clasificación estratégica sea pura ceremonia. Un equipo de tres personas con una sola base de código puede no necesitarla.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Concentra el esfuerzo de modelado en el núcleo | Los diseños simples pueden volverse difíciles de cambiar si la complejidad crece sin que nadie lo note |
| Se ajusta exactamente al negocio, a diferencia de un producto genérico | Lo construyes y lo mantienes tú, sin un proveedor que comparta el costo |
| Se vuelven viables la asignación de personas con menos experiencia y menor costo y la tercerización | El bajo estatus puede llevar al descuido y a un deterioro silencioso |
| Una frontera clara limita el daño cuando está desordenado por dentro | Ascenderlo a central después puede requerir una reescritura |
| Rápido de entregar con CRUD, scripts o herramientas low-code | Los contratos de integración con el núcleo todavía deben mantenerse |

La tensión central está entre la economía y la corrección. Quieres gastar lo menos posible en una capacidad que no te hace ganar dinero directamente, pero el núcleo no puede ser correcto si esta capacidad está mal. El patrón lo resuelve separando "simple" de "descuidado": mantén simple el diseño, pero dale al contexto un dueño claro, pruebas y una interfaz estrecha y estable. Vigila las señales de que la clasificación cambió, como las reglas que se multiplican, las personas expertas en el dominio que piden cambios frecuentes o el negocio que empieza a hablar de la capacidad como un argumento de venta.

## Notas de implementación

- **Diseña la interfaz desde el lado del núcleo.** Pregunta qué decisión toma el núcleo y expón exactamente eso. Una interfaz estrecha también te permite reconstruir el interior después sin romper el núcleo.
- **No tomes prestado el modelo del núcleo.** Compartir clases de entidades entre el núcleo y un contexto de soporte acopla sus ritmos de cambio. Si debes compartir, hazlo un [Núcleo compartido](../núcleo-compartido/) pequeño y explícito.
- **Mantén explícita la propiedad.** "Todos somos dueños del alta" significa que nadie lo es. Pon el contexto en la hoja de ruta de un equipo.
- **El low-code es legítimo aquí.** Las herramientas internas de administración, los productos de flujos de trabajo o las hojas de cálculo con una API pueden ser la implementación correcta, siempre que la interfaz con el núcleo sea estable y esté probada.
- **Rastrea la complejidad.** Si a los guiones de transacción les brotan reglas duplicadas y casos especiales, refactoriza hacia un modelo de dominio, o reclasifica.
- **Usa la clasificación en la planeación.** Los core domain charts, que ubican cada subdominio en ejes de diferenciación de negocio y complejidad del modelo, vuelven concreta la conversación sobre la inversión.

## Usos conocidos

- *Implementing Domain-Driven Design* de Vaughn Vernon construye su ejemplo recurrente, una empresa SaaS ficticia, alrededor de contextos delimitados clasificados con el vocabulario de central, de soporte y genérico.
- *Learning Domain-Driven Design* de Vlad Khononov usa los tres tipos de subdominio, con los subdominios de soporte caracterizados por una baja diferenciación de negocio y una lógica simple, como base para elegir patrones de implementación como el guion de transacción frente al modelo de dominio.
- El Azure Architecture Center de Microsoft aplica la clasificación en su escenario de referencia de entregas con drones: los envíos y la gestión de drones son centrales, y la facturación es un subdominio de soporte que necesita desarrollo a la medida pero no es una ventaja competitiva.

## Patrones relacionados

- [Dominio central](../dominio-central/): la parte diferenciadora a la que existe para servir un subdominio de soporte.
- [Subdominio genérico](../subdominio-genérico/): tampoco es diferenciador, pero es común a todo negocio, así que lo compras en lugar de construirlo.
- [Contexto delimitado](../contexto-delimitado/): la frontera que permite que un subdominio de soporte se mantenga simple sin filtrarse en el núcleo.
- [Mapa de contextos](../mapa-de-contextos/): registra cómo se relaciona el contexto de soporte con el núcleo.
- [Cliente-proveedor](../cliente-proveedor/): la relación habitual entre equipos, con el núcleo como cliente.
- [Guion de transacción](../guion-de-transacción/): un estilo de implementación común y apropiado para la lógica de soporte.
- [Capa anticorrupción](../capa-anticorrupción/): útil cuando el contexto de soporte es un sistema heredado que el núcleo todavía debe consultar.
- [Descomposición por subdominio](../descomposición-por-subdominio/): usa esta clasificación para dar forma a los servicios.

## Referencias y lecturas adicionales

- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 2, "Domains, Subdomains, and Bounded Contexts". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, parte IV, "Strategic Design". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021, capítulos 1 y 10. <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, "Using domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, "Core Domain Charts", GitHub. <https://github.com/ddd-crew/core-domain-charts>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, sobre Transaction Script y Domain Model como formas alternativas de organizar la lógica de dominio.
- Wikipedia, "Domain-driven design". <https://en.wikipedia.org/wiki/Domain-driven_design>
