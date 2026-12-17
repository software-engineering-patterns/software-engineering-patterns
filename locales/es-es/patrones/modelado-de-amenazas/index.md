---
title: Modelado de amenazas
slug: modelado-de-amenazas
category: security
kind: pattern
summary: Antes de construir o cambiar un sistema, traza cómo se mueven los datos por él, pregúntate de forma sistemática qué puede salir mal y decide qué vas a hacer con cada amenaza.
aliases:
  - Análisis de riesgos arquitectónicos
  - Análisis STRIDE
  - Threat Modeling
  - Architectural Risk Analysis
  - STRIDE Analysis
tags:
  - secure-design
  - risk-analysis
  - stride
  - architecture
related:
  - defensa-en-profundidad
  - principio-de-mínimo-privilegio
  - arquitectura-de-confianza-cero
  - mediación-completa
  - validación-de-entradas
  - pista-de-auditoría
  - seguro-por-defecto
  - registro-de-decisiones-de-arquitectura
---
# Modelado de amenazas

## Resumen

El modelado de amenazas es una conversación estructurada sobre seguridad en tiempo de diseño. Dibujas cómo funciona el sistema, con sus componentes, flujos de datos y fronteras de confianza, después recorres ese dibujo con una lista de verificación como STRIDE para encontrar lo que podría hacer un atacante, y registras una decisión para cada amenaza: mitigarla, eliminarla, transferirla o aceptarla. El resultado es un documento corto y vivo que convierte una preocupación vaga en un backlog priorizado de cambios de diseño concretos.

## También conocido como

Análisis de riesgos arquitectónicos (architectural risk analysis), revisión de diseño de seguridad. Los equipos que usan un método en particular a menudo nombran la actividad por él: «una sesión de STRIDE», «hacer PASTA» o «LINDDUN» para las revisiones centradas en la privacidad.

## Intención

Encontrar los fallos de seguridad mientras todavía son baratos de corregir, en la pizarra y no en producción, razonando de forma explícita sobre qué estás protegiendo, quién podría atacarlo, dónde cambia de manos la confianza y qué defensas atienden qué amenazas.

## Problema

Tu equipo está añadiendo reembolsos de autoservicio a una plataforma de comercio electrónico. Los clientes hacen clic en «Solicitar reembolso» en la aplicación web; un servicio de reembolsos verifica el pedido, llama al proveedor de pagos y escribe un registro en la base de datos del libro contable. Los agentes de soporte también pueden emitir reembolsos desde una consola interna. La función sale en tres sprints.

Nadie en el equipo es descuidado. La API valida la entrada, la base de datos usa consultas parametrizadas y cada endpoint exige login. Aun así, nadie se ha hecho las preguntas que importan para esta función. ¿Puede un cliente solicitar un reembolso del pedido de otra persona cambiando un ID en la URL? ¿Se puede enviar el mismo reembolso dos veces en paralelo y pagarse dos veces? Si un agente de soporte emite un reembolso fraudulento a un amigo, ¿alguien puede demostrar quién lo hizo? ¿El webhook del proveedor de pagos verifica su firma, o el servicio va a aceptar un mensaje falso de «reembolso exitoso» de cualquiera en internet? ¿La consola interna confía en la red en la que está?

Cada uno de esos es un fallo de diseño, no un bug de código. La revisión de código y los escáneres no son buenos para encontrar fallos de diseño, porque el código implementa fielmente un diseño que nunca consideró el ataque. Las pruebas de penetración encuentran algunas, pero solo después de que el sistema está construido, cuando corregirlas podría significar rehacer el modelo de datos. Sin un paso deliberado que pregunte «¿qué puede salir mal?» contra el diseño mismo, la seguridad depende de quien por casualidad piense en la pregunta correcta en el momento correcto.

## Contexto y fuerzas

- **Los fallos de diseño cuestan más de corregir después.** Mover una verificación de autorización o añadir una clave de idempotencia es un cambio pequeño en un diagrama y una migración en producción.
- **La experiencia en seguridad es escasa.** La mayoría de los equipos no puede poner a un especialista en seguridad en cada discusión de diseño, así que el método tiene que funcionarles a ingenieros comunes.
- **Los atacantes piensan en sistemas.** Encadenan debilidades pequeñas a través de componentes y fronteras de confianza, algo que revisar un archivo a la vez no revela.
- **La lluvia de ideas es irregular.** Las sesiones sin estructura de «piensa como hacker» encuentran las amenazas que la gente ya conoce y se pierden categorías enteras.
- **El tiempo es limitado.** Un método que lleva semanas por función se va a saltar. Tiene que poder reducirse a una hora para un cambio pequeño.
- **No toda amenaza merece una corrección.** Necesitas una forma de priorizar las amenazas y registrar con honestidad los riesgos aceptados, para que el modelo impulse decisiones en lugar de producir una lista interminable.

## Solución

Adam Shostack resume el modelado de amenazas en cuatro preguntas, que el [Threat Modeling Manifesto](https://www.threatmodelingmanifesto.org/) también adopta:

1. **¿En qué estamos trabajando?** Construye un modelo del sistema, normalmente un [diagrama de flujo de datos](https://en.wikipedia.org/wiki/Data-flow_diagram) que muestre las entidades externas (personas usuarias, terceros), los procesos (servicios), los almacenes de datos, los flujos de datos y las [fronteras de confianza](https://en.wikipedia.org/wiki/Trust_boundary), las líneas donde los datos o el control pasan entre partes con privilegios distintos.
2. **¿Qué puede salir mal?** Recorre el diagrama con una técnica estructurada. La más común es [STRIDE](https://en.wikipedia.org/wiki/STRIDE_model), creada en Microsoft por Loren Kohnfelder y Praerit Garg. Cada letra nombra una categoría de amenaza y la propiedad de seguridad que viola:
   - **Suplantación** (Spoofing) viola la autenticación.
   - **Manipulación** (Tampering) viola la integridad.
   - **Repudio** (Repudiation) viola el [no repudio](https://en.wikipedia.org/wiki/Non-repudiation): alguien niega una acción y no puedes demostrar lo contrario.
   - **Divulgación de información** (Information disclosure) viola la confidencialidad.
   - **Denegación de servicio** (Denial of service) viola la disponibilidad.
   - **Elevación de privilegios** (Elevation of privilege) viola la autorización.
   Otras técnicas incluyen los [árboles de ataque](https://en.wikipedia.org/wiki/Attack_tree), los casos de abuso, las kill chains y LINDDUN para las amenazas a la privacidad.
3. **¿Qué vamos a hacer al respecto?** Para cada amenaza, elige una respuesta: mitígala con un control, elimínala quitando la función o los datos, transfiérela a alguien mejor ubicado (un proveedor de pagos, una aseguradora), o acéptala y escribe por qué.
4. **¿Hicimos un buen trabajo?** Verifica que cada amenaza tenga una decisión, que las mitigaciones se hayan convertido en tickets y pruebas, y que el modelo siga correspondiendo al sistema después del siguiente cambio.

Los participantes son:

- **Modelo del sistema**: el diagrama y su inventario de elementos, mantenidos cerca del código.
- **Catálogo de amenazas**: la técnica (STRIDE, árboles de ataque) que estructura la búsqueda.
- **Registro de amenazas**: cada amenaza con su elemento afectado, calificación, respuesta, responsable y estado.
- **Participantes**: los ingenieros que construyen la función, una persona facilitadora e, idealmente, alguien con experiencia en seguridad. Quienes construyen importan más; saben dónde están los esqueletos enterrados.

Un refinamiento útil es **STRIDE por elemento**. No toda categoría se aplica a todo elemento: las entidades externas están expuestas sobre todo a la suplantación y el repudio; los flujos de datos, a la manipulación, la divulgación de información y la denegación de servicio; los almacenes de datos, a la manipulación, la divulgación de información, la denegación de servicio y el repudio cuando guardan logs; los procesos, a las seis. Cruzar una frontera de confianza es donde se concentran las amenazas, así que empieza ahí.

## Estructura

```mermaid
flowchart LR
    Customer([Customer browser])
    Agent([Support agent])
    Provider([Payment provider])
    subgraph Internet boundary
      Web[Web API]
    end
    subgraph Internal network
      Console[Support console]
      Refunds[Refund service]
      Ledger[(Ledger DB)]
      Audit[(Audit trail)]
    end
    Customer -- "refund request" --> Web
    Agent -- "manual refund" --> Console
    Web --> Refunds
    Console --> Refunds
    Refunds -- "charge reversal" --> Provider
    Provider -- "webhook" --> Refunds
    Refunds --> Ledger
    Refunds --> Audit
```

El diagrama es el modelo para la primera pregunta. Cada flecha que cruza el recuadro de una frontera es un lugar donde hacer todas las preguntas de STRIDE relevantes. «Cliente a la API web» plantea la suplantación (sesión robada) y la elevación de privilegios (reembolsar el pedido de otro cliente). «Webhook del proveedor de pagos» plantea la suplantación (callbacks falsos) y la manipulación. «Consola de soporte» plantea el repudio, y por eso el almacén de la pista de auditoría aparece en el diagrama. El modelo no necesita ser bonito; necesita ser lo bastante preciso para que el equipo esté de acuerdo en que describe el sistema.

## Ejemplo

Los modelos de amenazas suelen vivir en documentos o herramientas, pero mantener un modelo ligero como código junto al servicio tiene dos ventajas: se revisa en el mismo pull request que el cambio de diseño, y una verificación del build puede fallar cuando una amenaza no tiene decisión. Este esbozo en TypeScript genera candidatos de STRIDE por elemento a partir del modelo y hace cumplir que cada uno se haya clasificado.

```typescript
type Stride =
  | "spoofing"
  | "tampering"
  | "repudiation"
  | "information-disclosure"
  | "denial-of-service"
  | "elevation-of-privilege";

type ElementKind = "external-entity" | "process" | "data-store" | "data-flow";

interface ModelElement {
  id: string;
  kind: ElementKind;
  description: string;
  crossesTrustBoundary?: boolean; // data flows: triage these first
  holdsLogs?: boolean;            // data stores that hold audit or log data
}

type Response =
  | { kind: "mitigate"; control: string; ticket: string }
  | { kind: "eliminate"; change: string }
  | { kind: "transfer"; to: string }
  | { kind: "accept"; rationale: string; approvedBy: string; reviewBy: string };

interface ThreatDecision {
  elementId: string;
  category: Stride;
  scenario: string;
  severity: "low" | "medium" | "high" | "critical";
  response: Response;
}

const applicable: Record<ElementKind, Stride[]> = {
  "external-entity": ["spoofing", "repudiation"],
  process: [
    "spoofing", "tampering", "repudiation",
    "information-disclosure", "denial-of-service", "elevation-of-privilege",
  ],
  "data-store": ["tampering", "information-disclosure", "denial-of-service"],
  "data-flow": ["tampering", "information-disclosure", "denial-of-service"],
};

export function candidateThreats(elements: ModelElement[]): Array<{ elementId: string; category: Stride }> {
  return elements.flatMap((element) => {
    const categories = [...applicable[element.kind]];
    if (element.kind === "data-store" && element.holdsLogs) categories.push("repudiation");
    return categories.map((category) => ({ elementId: element.id, category }));
  });
}

export function untriaged(elements: ModelElement[], decisions: ThreatDecision[]): string[] {
  const decided = new Set(decisions.map((d) => `${d.elementId}:${d.category}`));
  return candidateThreats(elements)
    .map((t) => `${t.elementId}:${t.category}`)
    .filter((key) => !decided.has(key));
}

export function expiredAcceptances(decisions: ThreatDecision[], today: Date): ThreatDecision[] {
  return decisions.filter(
    (d) => d.response.kind === "accept" && new Date(d.response.reviewBy) < today,
  );
}
```

El modelo de la función de reembolsos y algunas de sus decisiones tienen este aspecto. Una prueba en la suite del servicio convierte el modelo en un control de paso.

```typescript
const refundModel: ModelElement[] = [
  { id: "customer", kind: "external-entity", description: "Customer in a browser" },
  { id: "support-agent", kind: "external-entity", description: "Employee using the support console" },
  { id: "refund-service", kind: "process", description: "Validates and executes refunds" },
  { id: "ledger-db", kind: "data-store", description: "Orders, payments, refunds" },
  { id: "audit-store", kind: "data-store", description: "Append-only audit trail", holdsLogs: true },
  { id: "provider-webhook", kind: "data-flow", description: "Provider to refund service", crossesTrustBoundary: true },
];

const refundDecisions: ThreatDecision[] = [
  {
    elementId: "refund-service",
    category: "elevation-of-privilege",
    scenario: "Customer changes orderId in POST /refunds to refund another customer's order",
    severity: "critical",
    response: { kind: "mitigate", control: "Check order.customerId === session.customerId in the service, not the UI", ticket: "PAY-412" },
  },
  {
    elementId: "provider-webhook",
    category: "tampering",
    scenario: "Attacker posts a forged 'refund.succeeded' webhook",
    severity: "high",
    response: { kind: "mitigate", control: "Verify HMAC signature and timestamp; reject replays older than 5 minutes", ticket: "PAY-415" },
  },
  {
    elementId: "support-agent",
    category: "repudiation",
    scenario: "Agent issues a refund to an accomplice and denies it",
    severity: "high",
    response: { kind: "mitigate", control: "Write actor, reason, and amount to the audit trail; second approval above $500", ticket: "PAY-418" },
  },
  {
    elementId: "refund-service",
    category: "denial-of-service",
    scenario: "Bot floods refund requests to exhaust provider rate limits",
    severity: "medium",
    response: { kind: "accept", rationale: "Per-account rate limit at the gateway already caps this", approvedBy: "security-lead", reviewBy: "2027-06-30" },
  },
  // ...one decision per remaining candidate
];

// threat-model.test.ts
const missing = untriaged(refundModel, refundDecisions);
if (missing.length > 0) {
  throw new Error(`Threat model has untriaged threats: ${missing.join(", ")}`);
}
const stale = expiredAcceptances(refundDecisions, new Date());
if (stale.length > 0) {
  throw new Error(`Accepted risks need review: ${stale.map((d) => d.scenario).join("; ")}`);
}
```

El código no encuentra las amenazas por ti; eso lo hacen las personas en la sesión. Lo que hace es mantener honesto el modelo. Añadir un almacén de datos nuevo al modelo sin clasificar sus amenazas rompe el build, y un riesgo aceptado expira en silencio en lugar de vivir para siempre.

## Cuándo usarlo

- Estás diseñando un sistema, servicio o función nuevo que gestiona dinero, datos personales, credenciales u operaciones privilegiadas.
- Un cambio añade o mueve una frontera de confianza: una integración externa nueva, un endpoint público, un webhook, un modelo de inquilinos nuevo o un cambio a otra red.
- Estás introduciendo un mecanismo nuevo de autenticación o autorización.
- El cumplimiento o los clientes exigen evidencia de un diseño seguro (por ejemplo, muchos marcos de desarrollo seguro esperan un análisis de amenazas documentado).
- Después de un incidente, para encontrar fallos hermanos del que se explotó.
- Al inicio de una refactorización mayor, cuando el diseño de todas formas está abierto al cambio.

## Cuándo no usarlo

- Como un control de paso único que el equipo de seguridad sella al final. Un modelo producido después de congelar el diseño documenta los riesgos en lugar de reducirlos.
- Para cambios triviales dentro de una frontera de confianza existente que no tocan datos sensibles, como un cambio de texto o una refactorización interna con comportamiento idéntico. Actualiza el modelo existente solo si cambia el diagrama.
- Como sustituto de la programación segura, el escaneo de dependencias o las pruebas. El modelado de amenazas encuentra fallos de diseño; dice poco sobre un desbordamiento de buffer en una biblioteca.
- Cuando no va a asistir nadie que conozca el sistema. Un modelo construido por gente de fuera a partir de la documentación se pierde los flujos de datos reales.
- Para producir un catálogo exhaustivo de todo ataque concebible. Apunta a las amenazas que importan para este sistema, priorizadas y con decisiones.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Encuentra los fallos de diseño pronto, cuando corregirlas es barato | Consume tiempo de ingeniería que a algunos equipos les parece improductivo |
| Les da a quienes no son especialistas un método repetible (STRIDE, cuatro preguntas) | La calidad depende mucho de la persona facilitadora y de quienes participan |
| Produce decisiones explícitas y revisables, incluidos los riesgos aceptados | Los modelos se desactualizan conforme cambia el sistema |
| Construye un entendimiento compartido de la seguridad en el equipo | Puede degenerar en papeleo de casillas sin seguimiento |
| Prioriza el trabajo de seguridad según el riesgo real para este sistema | Las calificaciones son subjetivas; los equipos discuten la severidad |

La tensión central está entre la exhaustividad y la sostenibilidad. Un modelo riguroso con cada elemento y cada categoría detecta más, pero cuesta tanto que los equipos lo hacen una vez y nunca lo actualizan. Un modelo rápido hecho para cada cambio significativo detecta menos por sesión, pero se mantiene vigente y se convierte en hábito. Favorece el hábito. El propio consejo de Shostack es que cualquier modelado de amenazas es mejor que ninguno, y una sesión de una hora en la pizarra para cada cambio de diseño significativo va a encontrar más problemas reales en un año que un solo ejercicio exhaustivo que queda obsoleto.

## Notas de implementación

- **Empieza con el diagrama, y discútelo.** El desacuerdo sobre cómo es el sistema es en sí un hallazgo. Marca las fronteras de confianza de forma explícita.
- **Limita el tiempo de las sesiones.** De sesenta a noventa minutos por función funciona bien. Recorre primero elemento por elemento a través de las fronteras.
- **Registra decisiones, no solo amenazas.** Una amenaza sin respuesta, responsable y ticket es ruido. Enlaza las mitigaciones con tickets y, donde se pueda, con pruebas.
- **Haz la aceptación explícita y temporal.** Los riesgos aceptados necesitan a una persona que los apruebe con nombre y una fecha de revisión, como en el ejemplo.
- **Usa más que STRIDE cuando convenga.** Los árboles de ataque sirven para objetivos de alto valor («robar fondos»); LINDDUN, para las preguntas de privacidad; los casos de abuso, para la lógica de negocio como reembolsos y cupones.
- **Versiona el modelo con el código.** Un modelo en el repositorio se actualiza en el mismo pull request que el diseño. Herramientas como OWASP Threat Dragon y la Microsoft Threat Modeling Tool pueden guardar los modelos como archivos.
- **Vuelve a comprobarlo después de un cambio.** Haz de «¿esto cambió el diagrama?» una pregunta en la revisión de diseño y en la [Revisión de código](../revisión-de-código/) de los cambios arquitectónicos.
- **Enseña con juegos.** El juego de cartas Elevation of Privilege de Microsoft, creado por Shostack, es una buena forma de que un equipo empiece.

## Usos conocidos

- Microsoft hizo del modelado de amenazas una actividad obligatoria en su Security Development Lifecycle (SDL) y publica gratis la Microsoft Threat Modeling Tool, que está construida alrededor de STRIDE.
- OWASP mantiene Threat Dragon, una herramienta de modelado de amenazas de código abierto, y la Threat Modeling Cheat Sheet.
- El Threat Modeling Manifesto (2020) lo escribió un grupo de profesionales, entre ellos Adam Shostack, para recoger los valores y principios compartidos de la práctica.
- LINDDUN, de KU Leuven, aplica un enfoque parecido a STRIDE a las amenazas a la privacidad.

## Patrones relacionados

- [Defensa en profundidad](../defensa-en-profundidad/): el modelado de amenazas muestra dónde un solo control es lo único entre un atacante y un activo, que es donde añades capas.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): muchas amenazas de elevación de privilegios se mitigan reduciendo lo que puede hacer cada componente.
- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): la respuesta cuando el modelo muestra que la red interna se trata como una frontera de confianza que no puede sostener.
- [Mediación completa](../mediación-completa/): la mitigación habitual para las amenazas de elevación de privilegios que se encuentran en cada ruta de solicitud.
- [Validación de entradas](../validación-de-entradas/): la primera mitigación para las amenazas de manipulación en los flujos de datos que cruzan una frontera.
- [Pista de auditoría](../pista-de-auditoría/): la mitigación estándar para las amenazas de repudio; el modelado de amenazas te dice qué acciones la necesitan.
- [Seguro por defecto](../seguro-por-defecto/): convierte en no problemas muchas amenazas encontradas en la configuración.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): un hogar natural para los riesgos aceptados y el razonamiento detrás de las mitigaciones importantes.

## Referencias y lecturas adicionales

- Adam Shostack, *Threat Modeling: Designing for Security*, Wiley, 2014. El libro estándar sobre la práctica, incluidos STRIDE por elemento y el marco de las cuatro preguntas. <https://shostack.org/books/threat-modeling-book>
- Adam Shostack, *Threats: What Every Engineer Should Learn from Star Wars*, Wiley, 2023.
- Izar Tarandach y Matthew J. Coles, *Threat Modeling: A Practical Guide for Development Teams*, O'Reilly, 2020.
- Frank Swiderski y Window Snyder, *Threat Modeling*, Microsoft Press, 2004.
- Tony UcedaVélez y Marco M. Morana, *Risk Centric Threat Modeling: Process for Attack Simulation and Threat Analysis*, Wiley, 2015. Describe el método PASTA.
- Bruce Schneier, «Attack Trees», *Dr. Dobb's Journal*, diciembre de 1999.
- Threat Modeling Manifesto, 2020. <https://www.threatmodelingmanifesto.org/>
- OWASP, «Threat Modeling Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html>
- Microsoft, «Microsoft Threat Modeling Tool», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool>
- Wikipedia, «STRIDE model». <https://en.wikipedia.org/wiki/STRIDE_model>
