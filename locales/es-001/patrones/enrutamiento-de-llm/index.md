---
title: Enrutamiento de LLM
slug: enrutamiento-de-llm
category: ai-and-ml
kind: pattern
summary: Clasifica primero cada entrada y luego envíala al prompt, al conjunto de herramientas o al modelo más adecuado para ese tipo de entrada.
aliases:
  - Flujo de trabajo de enrutamiento
  - Enrutamiento de modelos
  - Enrutamiento por intención
  - LLM Routing
  - Routing Workflow
  - Model Routing
  - Intent Routing
tags:
  - llm
  - workflows
  - classification
  - cost-optimization
related:
  - encadenamiento-de-prompts
  - enrutador-basado-en-contenido
  - estrategia
  - cascada
  - llm-aumentado
  - orquestador-trabajadores
  - salida-estructurada
  - alternativa-de-respaldo
---
# Enrutamiento de LLM

## Resumen

El enrutamiento de LLM pone un paso de clasificación delante de tus llamadas al modelo. Un enrutador (un modelo pequeño, un clasificador de embeddings o reglas simples) decide qué tipo de entrada está viendo, y luego la entrada la atiende un camino posterior especializado en ese tipo: su propio prompt, sus propias herramientas, o un modelo más barato o más fuerte. Separar "¿qué es esto?" de "¿cómo lo atiendo?" permite ajustar cada camino sin degradar los demás.

## También conocido como

Flujo de trabajo de enrutamiento (Routing Workflow), enrutamiento de modelos (Model Routing, cuando los caminos difieren sobre todo por el modelo), enrutamiento por intención (Intent Routing, en sistemas conversacionales).

## Intención

Atender bien un flujo mixto de entradas reconociendo de antemano categorías distintas y despachando cada una a un manejador optimizado para ella, para que mejorar una categoría nunca rompa en silencio otra y la capacidad cara se gaste solo donde se necesita.

## Problema

La bandeja de soporte de una empresa de software recibe unos 8,000 mensajes al día. Más o menos la mitad son problemas de contraseña e inicio de sesión, una cuarta parte son preguntas de facturación, algunos son reportes de bugs, y unos cuantos son asuntos legales o de seguridad que deben llegar a una persona en menos de una hora.

El equipo empieza con un prompt para todo, corriendo en su modelo más capaz. Funciona, pero cuesta mucho, porque una respuesta de restablecimiento de contraseña no necesita un modelo de frontera. Peor aún, cada mejora choca con otra cosa. Agregar reglas detalladas de reembolsos para facturación hace que el modelo empiece a ofrecer reembolsos a quienes reportan bugs. Agregar "pide los pasos para reproducir" para los bugs hace que le pida a una persona sin acceso a su cuenta los pasos para reproducir. El prompt se vuelve una lista desparramada de cláusulas "si la persona usuaria pregunta por X, entonces...", y el modelo sigue algunas de ellas algunas veces.

Las categorías son reales y distintas, y cada una quiere instrucciones, herramientas y calidad de modelo diferentes. Un solo prompt no puede servirles bien a todas.

## Contexto y fuerzas

- **Las entradas caen en categorías distintas.** Cada categoría tiene instrucciones, conocimiento y herramientas diferentes.
- **Las instrucciones interfieren.** Optimizar un prompt compartido para una categoría degrada el desempeño en las demás.
- **La capacidad cuesta dinero.** Los modelos fuertes son más lentos y más caros; muchas entradas son lo bastante fáciles para un modelo pequeño.
- **La clasificación puede equivocarse.** Una entrada mal enrutada recibe una respuesta segura a la pregunta equivocada.
- **Algunas categorías son de alto riesgo.** Los reportes de seguridad o las amenazas legales nunca deben atenderse de forma automática, aunque el clasificador no esté seguro.
- **Enrutar agrega un salto.** La latencia y el costo del clasificador se ponen delante de cada solicitud.

## Solución

Divide el trabajo en un enrutador y un conjunto de rutas.

Los participantes son:

- **Enrutador**: clasifica la entrada en una de un conjunto fijo de categorías. Puede ser una llamada a un LLM restringida con [Salida estructurada](../salida-estructurada/), un [clasificador estadístico](https://en.wikipedia.org/wiki/Statistical_classification) tradicional entrenado con ejemplos etiquetados, una búsqueda por similitud de embeddings o reglas simples. Debería devolver una confianza o una razón junto con la etiqueta.
- **Rutas**: manejadores posteriores, uno por categoría. Cada uno es por lo general un [LLM aumentado](../llm-aumentado/) con su propio prompt de sistema, herramientas, índice de recuperación y elección de modelo, o un flujo de trabajo de [Encadenamiento de prompts](../encadenamiento-de-prompts/), o un camino sin LLM como una cola humana.
- **Política**: las reglas que convierten una clasificación en una decisión, incluidos los umbrales de confianza, una ruta predeterminada para las entradas desconocidas y las anulaciones que fuerzan ciertas categorías hacia personas.

Hay dos variantes comunes. El **enrutamiento de tareas** envía distintos tipos de solicitud a distintos prompts y herramientas (facturación contra soporte técnico). El **enrutamiento de modelos** envía las solicitudes fáciles a un modelo pequeño y rápido y las difíciles a uno grande; investigaciones como RouteLLM y FrugalGPT muestran que esto puede recortar los costos de forma sustancial manteniendo una calidad cercana a usar siempre el modelo más fuerte.

El enrutamiento de LLM es una especialización del [Enrutador basado en contenido](../enrutador-basado-en-contenido/) de mensajería: la decisión de enrutamiento depende del contenido del mensaje. La diferencia es que el contenido es lenguaje natural, así que el enrutador es en sí probabilístico y necesita umbrales, alternativas y evaluación como cualquier otro modelo. También se parece a [Estrategia](../estrategia/), con el giro de que es un modelo, no el llamador, quien elige la estrategia. No lo confundas con [Cascada](../cascada/), que prueba primero un modelo barato y escala solo si su respuesta no es lo bastante buena; un enrutador decide antes de que corra cualquier manejador.

## Estructura

```mermaid
flowchart LR
    In[Support message] --> R{Router}
    R -- account_access --> A[Account route: small model + reset tool]
    R -- billing --> B[Billing route: large model + invoices tool]
    R -- bug_report --> C[Bug route: chain that files a ticket]
    R -- security_or_legal --> H[Human queue]
    R -- low confidence --> D[General route: large model]
    A --> Out[Reply]
    B --> Out
    C --> Out
    D --> Out
```

El enrutador lee el mensaje y devuelve una categoría, una confianza y una razón de una línea. La política aplica primero las anulaciones (seguridad y legal siempre van a personas), luego el umbral de confianza, y luego despacha a la ruta correspondiente. Cada ruta es dueña de su prompt y sus herramientas y nunca ve instrucciones escritas para las demás.

## Ejemplo

El enrutador usa un modelo pequeño con una respuesta JSON estricta. Las rutas se registran en un mapa indexado por categoría, así que agregar una categoría es un cambio verificado en tiempo de compilación.

```typescript
interface ModelClient {
  complete(req: { model: string; system: string; prompt: string; json?: boolean }): Promise<string>;
}

const CATEGORIES = ["account_access", "billing", "bug_report", "security_or_legal", "other"] as const;
type Category = (typeof CATEGORIES)[number];

interface Classification { category: Category; confidence: number; reason: string }

interface SupportMessage { id: string; customerId: string; subject: string; body: string }
type RouteResult = { kind: "reply"; text: string } | { kind: "escalated"; queue: string };
type Route = (message: SupportMessage) => Promise<RouteResult>;

const ROUTER_SYSTEM = [
  "Classify the support message into exactly one category:",
  "account_access: login, password, two-factor, locked accounts.",
  "billing: invoices, charges, refunds, plan changes.",
  "bug_report: the product behaves incorrectly.",
  "security_or_legal: vulnerabilities, data breaches, legal threats, law enforcement.",
  "other: anything else.",
  'Reply with JSON: {"category": string, "confidence": number between 0 and 1, "reason": string}.',
].join("\n");

export class SupportRouter {
  constructor(
    private readonly model: ModelClient,
    private readonly routes: Record<Category, Route>,
    private readonly fallback: Route,
    private readonly minConfidence = 0.7,
    private readonly onRouted: (id: string, c: Classification, routed: string) => void = () => {},
  ) {}

  async classify(message: SupportMessage): Promise<Classification> {
    const raw = await this.model.complete({
      model: "small-fast",
      system: ROUTER_SYSTEM,
      prompt: `Subject: ${message.subject}\n\n${message.body.slice(0, 4000)}`,
      json: true,
    });
    try {
      const parsed = JSON.parse(raw) as Partial<Classification>;
      const category = CATEGORIES.find((c) => c === parsed.category) ?? "other";
      const confidence = typeof parsed.confidence === "number" ? Math.min(1, Math.max(0, parsed.confidence)) : 0;
      return { category, confidence, reason: String(parsed.reason ?? "") };
    } catch {
      return { category: "other", confidence: 0, reason: "unparseable router output" };
    }
  }

  async handle(message: SupportMessage): Promise<RouteResult> {
    // Cheap keyword override runs before the model: some risks are not worth a probabilistic call.
    if (/\b(breach|subpoena|vulnerability|lawsuit)\b/i.test(message.body)) {
      this.onRouted(message.id, { category: "security_or_legal", confidence: 1, reason: "keyword" }, "security_or_legal");
      return this.routes.security_or_legal(message);
    }

    const c = await this.classify(message);
    const routed = c.category === "security_or_legal" || c.confidence >= this.minConfidence ? c.category : "fallback";
    this.onRouted(message.id, c, routed);
    return routed === "fallback" ? this.fallback(message) : this.routes[c.category](message);
  }
}
```

Conectar las rutas. Cada ruta es libre de usar un modelo, un prompt y un conjunto de herramientas distintos.

```typescript
declare const model: ModelClient;
declare function lookupInvoices(customerId: string): Promise<string>;
declare function fileBugTicket(message: SupportMessage, summary: string): Promise<string>;
declare function enqueueForHumans(queue: string, message: SupportMessage): Promise<void>;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

const reply = (text: string): RouteResult => ({ kind: "reply", text });

const routes: Record<Category, Route> = {
  account_access: async (m) => reply(await model.complete({
    model: "small-fast",
    system: "You help users regain account access. Link to the reset page; never ask for passwords.",
    prompt: m.body,
  })),
  billing: async (m) => reply(await model.complete({
    model: "large-careful",
    system: "You answer billing questions using only the invoice data provided. Refunds over $100 need approval; say so.",
    prompt: `Invoices:\n${await lookupInvoices(m.customerId)}\n\nMessage:\n${m.body}`,
  })),
  bug_report: async (m) => {
    const summary = await model.complete({ model: "small-fast", system: "Summarize this bug report in three lines.", prompt: m.body });
    const ticket = await fileBugTicket(m, summary);
    return reply(`Thanks for the report. We filed it as ${ticket} and will update you there.`);
  },
  security_or_legal: async (m) => {
    await enqueueForHumans("security-legal", m);
    return { kind: "escalated", queue: "security-legal" };
  },
  other: async (m) => reply(await model.complete({ model: "large-careful", system: "You are a helpful support agent.", prompt: m.body })),
};

const router = new SupportRouter(model, routes, routes.other, 0.7, (id, c, routed) =>
  metrics.increment("support.routed", { category: c.category, routed }),
);

const result = await router.handle({
  id: "msg_501",
  customerId: "cust_77",
  subject: "Charged twice",
  body: "My card was charged twice for the Pro plan this month.",
});
console.log(result);
```

Usar `Record<Category, Route>` significa que el compilador se niega a construir si una categoría no tiene ruta. La métrica del enrutador, etiquetada tanto con la categoría predicha como con la ruta realmente tomada, es lo que vas a vigilar para ajustar el umbral.

## Cuándo usarlo

- Las entradas caen en categorías que necesitan instrucciones, herramientas o conocimiento claramente distintos.
- Un solo prompt ha acumulado instrucciones condicionales que interfieren entre sí.
- Muchas solicitudes son fáciles y un modelo más pequeño podría atenderlas, así que enrutar recortaría costo y latencia.
- Algunas categorías deben saltarse por completo la automatización, y necesitas una compuerta confiable para desviarlas.
- La clasificación se puede hacer con precisión, ya sea con un modelo o con un clasificador convencional entrenado con tus datos históricos.

## Cuándo no usarlo

- Todas las entradas necesitan el mismo manejo. Un enrutador agrega un salto y un modo de falla sin ningún beneficio.
- Las categorías se traslapan tanto que el enrutador no las puede distinguir de forma confiable; vas a pasar tu tiempo depurando enrutamientos equivocados.
- Una sola entrada necesita varios manejadores a la vez (un mensaje que es a la vez una pregunta de facturación y un reporte de bug). Usa [Orquestador-trabajadores](../orquestador-trabajadores/) o [Seccionamiento y votación](../seccionamiento-y-votación/) para cubrir varios aspectos.
- No puedes juzgar la dificultad antes de intentarlo. Una [Cascada](../cascada/) que escala ante una salida de baja calidad puede encajar mejor que predecir la dificultad de antemano.
- El volumen es lo bastante bajo para que usar siempre el modelo más fuerte cueste menos que construir y mantener el enrutador.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada ruta tiene un prompt enfocado, así que ajustar una no rompe las demás | La clasificación equivocada envía las entradas a un manejador seguro de sí pero equivocado |
| Las entradas baratas van a modelos baratos, a menudo con un gran ahorro | Agrega una llamada de clasificación (latencia y costo) a cada solicitud |
| Las categorías de alto riesgo se pueden forzar hacia personas | Más prompts, modelos y rutas que versionar y evaluar |
| Las etiquetas de categoría claras mejoran la analítica y los reportes | Las fronteras entre categorías se desvían a medida que cambian los productos y las personas usuarias |
| Distintos equipos pueden desarrollar y ser dueños de las rutas | Las solicitudes que abarcan varias categorías encajan mal |

La tensión central está entre la especialización y el enrutamiento equivocado. Más rutas, y más finas, le dan a cada manejador un prompt más afilado, pero más fronteras significan más lugares donde el clasificador se puede equivocar, y una ruta equivocada a menudo produce una respuesta pulida e irrelevante que es más difícil de detectar que una genérica. Mantén pequeño el conjunto de categorías, mide la [precisión y la exhaustividad](https://en.wikipedia.org/wiki/Precision_and_recall) del enrutador por categoría con datos etiquetados, y dales a las entradas inciertas una ruta general capaz en lugar de una mejor suposición.

## Notas de implementación

- **Ten siempre un predeterminado.** Las entradas desconocidas y de baja confianza necesitan un manejador general y seguro. Combínalo con una [Alternativa de respaldo](../alternativa-de-respaldo/) para las fallas y los tiempos de espera agotados del enrutador.
- **No confíes a ciegas en la confianza autorreportada.** La confianza que reporta el modelo está mal calibrada. Calibra el umbral contra datos etiquetados, o usa probabilidades logarítmicas o un clasificador entrenado cuando puedas.
- **Las anulaciones antes del modelo.** Las reglas deterministas y baratas para los casos de alto riesgo son más confiables que cualquier clasificador.
- **Registra la categoría, la confianza y la ruta.** Toma una muestra semanal de los enrutamientos equivocados y agrégalos al conjunto de evaluación del enrutador.
- **Considera enrutadores sin LLM.** Un vecino más cercano por embeddings o un clasificador pequeño ajustado a menudo es más rápido, más barato y más estable que hacerle un prompt a un modelo, una vez que tienes datos etiquetados.
- **Deja que las rutas devuelvan la entrada.** Una ruta que descubre que recibió el tipo de entrada equivocado debería poder devolver "no es mío" y disparar la alternativa en lugar de improvisar.

## Usos conocidos

- "Building effective agents" de Anthropic describe el enrutamiento para consultas de servicio al cliente (preguntas generales, reembolsos, soporte técnico) y para enviar las preguntas fáciles a modelos más pequeños y las difíciles a modelos más capaces.
- RouteLLM, de LMSYS y colaboradores, es un framework de código abierto que entrena enrutadores entre un modelo fuerte y uno débil usando datos de preferencias.
- FrugalGPT estudió las cascadas de LLM y estrategias relacionadas para recortar costos igualando la calidad del modelo individual más fuerte.
- Varios gateways de modelos y agregadores de APIs ofrecen una selección automática de modelo que enruta cada prompt a un modelo según la dificultad o el costo predichos.

## Patrones relacionados

- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): el patrón de mensajería que este especializa; el enrutamiento de LLM reemplaza las reglas con un clasificador probabilístico.
- [Estrategia](../estrategia/): cada ruta es una estrategia; el enrutador elige una en tiempo de ejecución.
- [Cascada](../cascada/): prueba primero lo barato y escala después del hecho, mientras que el enrutamiento decide antes.
- [Encadenamiento de prompts](../encadenamiento-de-prompts/): el enrutamiento a menudo es el primer paso de una cadena, y cada ruta puede ser en sí una cadena.
- [LLM aumentado](../llm-aumentado/): el bloque de construcción usual de cada ruta.
- [Orquestador-trabajadores](../orquestador-trabajadores/): cuando una entrada necesita varios manejadores en lugar de uno.
- [Salida estructurada](../salida-estructurada/): mantiene interpretable la respuesta del enrutador y sus etiquetas dentro del conjunto permitido.
- [Alternativa de respaldo](../alternativa-de-respaldo/): la ruta predeterminada para una clasificación incierta o fallida.

## Referencias y lecturas adicionales

- Erik Schluntz y Barry Zhang, "Building effective agents", Anthropic Engineering, diciembre de 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, repositorio claude-cookbooks en GitHub, directorio "patterns/agents", que incluye un ejemplo de enrutamiento. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Isaac Ong et al., "RouteLLM: Learning to Route LLMs with Preference Data", 2024. <https://arxiv.org/abs/2406.18665>
- Lingjiao Chen, Matei Zaharia y James Zou, "FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance", 2023. <https://arxiv.org/abs/2305.05176>
- Yongliang Shen et al., "HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face", NeurIPS 2023. Usa un modelo para seleccionar modelos especialistas para las subtareas. <https://arxiv.org/abs/2303.17580>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Ver "Content-Based Router". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Microsoft, "AI agent orchestration patterns", Azure Architecture Center. Trata la orquestación por traspaso, una forma relacionada de enrutamiento entre agentes. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025.
