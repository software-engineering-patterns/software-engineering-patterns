---
title: Caché semántica
slug: caché-semántica
category: ai-and-ml
kind: pattern
summary: Reutiliza una respuesta del modelo guardada cuando una solicitud nueva significa lo mismo que una anterior, juzgado por la similitud de los embeddings en lugar del texto exacto.
aliases:
  - Caché por similitud
  - Caché de respuestas de LLM
  - Semantic Caching
  - Similarity Cache
  - LLM Response Cache
tags:
  - llm
  - caching
  - embeddings
  - cost-optimization
  - latency
related:
  - caché-lateral
  - memoización
  - embeddings
  - generación-aumentada-por-recuperación
  - enrutamiento-de-llm
  - barandillas
  - gestión-de-la-ventana-de-contexto
---
# Caché semántica

## Resumen

Una caché semántica se coloca delante de un modelo de lenguaje grande y guarda cada respuesta junto con un embedding de la solicitud que la produjo. Cuando llega una solicitud nueva, la caché busca una solicitud guardada cuyo embedding esté lo bastante cerca, y si la encuentra, devuelve la respuesta guardada sin llamar al modelo. Las paráfrasis como «¿Cómo restablezco mi contraseña?» y «Olvidé mi contraseña, ¿y ahora?» se convierten en aciertos de caché, algo que una caché de coincidencia exacta nunca lograría.

## También conocido como

Caché por similitud (Similarity Cache), caché de respuestas de LLM (LLM Response Cache). Algunos proveedores la llaman «semantic layer cache» o «prompt cache», pero conviene reservar este último nombre para la caché de prefijos del lado del proveedor, que es un mecanismo distinto descrito más abajo.

## Intención

Recortar el coste y la latencia de las llamadas a un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) en cargas de trabajo donde muchas solicitudes preguntan lo mismo con distintas palabras, manteniendo la tasa de respuestas equivocadas servidas desde la caché lo bastante baja para ser aceptable.

## Problema

Imagina un asistente de soporte al cliente para una tienda en línea. Responde unas 200 000 preguntas al día. Cada respuesta tarda de dos a cuatro segundos y cuesta una fracción de céntimo en tarifas del modelo, lo que suma dinero real a ese volumen. Cuando miras los logs, una gran parte del tráfico son los mismos pocos cientos de preguntas: dónde está mi pedido, cómo devuelvo un artículo, si envían a Canadá, cómo cambio mi dirección de entrega.

Pruebas una caché normal con el texto de la solicitud como clave. La tasa de aciertos es casi cero. Las personas usuarias nunca escriben la misma frase dos veces: «envian a canada», «¿Hacen entregas en Canadá?» y «¿Puedo pedir desde Toronto?» son tres claves distintas. Pasar a minúsculas y quitar la puntuación ayuda un poco, pero no puede reconocer que «entregar» y «enviar» significan lo mismo aquí, ni que Toronto implica Canadá.

Lo que quieres es una caché cuya clave sea el *significado* de la solicitud. Eso es exactamente lo que te da un embedding: un vector donde los significados parecidos quedan cerca. La dificultad es que «cerca» es cuestión de grado, así que ahora la caché puede equivocarse de una manera en que una caché de coincidencia exacta nunca lo hace. «¿Cómo cancelo mi pedido?» y «¿Cómo cancelo mi suscripción?» están muy cerca en el espacio de embeddings y necesitan respuestas muy distintas.

## Contexto y fuerzas

- **Las llamadas al modelo son lentas y se cobran por uso.** Los segundos de latencia y el cobro por token hacen valiosa cada llamada evitada.
- **El lenguaje natural no tiene una forma canónica.** Las claves de coincidencia exacta casi nunca se repiten, así que las cachés tradicionales fallan.
- **La similitud no es equivalencia.** Dos solicitudes pueden ser vecinas cercanas y aun así necesitar respuestas distintas, así que cada acierto lleva algún riesgo de estar mal.
- **Las respuestas pueden depender de contexto oculto.** La misma pregunta de dos personas usuarias, o bajo dos versiones del prompt de sistema, puede necesitar respuestas distintas. Una caché que ignora ese contexto filtra datos o sirve comportamiento obsoleto.
- **Las respuestas quedan obsoletas.** Los precios, las políticas y los niveles de inventario cambian; una respuesta en caché es una fotografía.
- **La caché misma cuesta algo.** Cada consulta necesita una llamada de embeddings y una búsqueda vectorial, lo que añade latencia a cada fallo.

## Solución

Trata la caché como un problema de [búsqueda del vecino más cercano](https://en.wikipedia.org/wiki/Nearest_neighbor_search). Para cada solicitud, calcula un embedding, busca entre las entradas guardadas del mismo ámbito la más parecida y sirve su respuesta solo si la similitud supera un umbral. En un fallo, llama al modelo, y después guarda el embedding de la solicitud y la respuesta para la próxima vez.

Los participantes son:

- **Cliente**: el código de la aplicación que de otro modo llamaría directamente al modelo.
- **Generador de embeddings**: convierte el texto de la solicitud en un vector (ver [Embeddings](../embeddings/)). Por lo general un modelo de embeddings pequeño y barato, no el modelo de generación.
- **Índice vectorial**: guarda las entradas y devuelve los vecinos más cercanos según una medida de similitud, casi siempre la [similitud coseno](https://en.wikipedia.org/wiki/Cosine_similarity). En producción es una [base de datos vectorial](https://en.wikipedia.org/wiki/Vector_database) o una extensión vectorial de un almacén existente.
- **Clave de ámbito**: el contexto que debe coincidir exactamente antes siquiera de considerar la similitud, como el tenant, la configuración regional, la versión del modelo y la versión del prompt de sistema.
- **Política de similitud**: el umbral, más cualquier verificación extra (camino rápido de coincidencia exacta, verificación de entidades, un verificador) que decide si un candidato cuenta como acierto.
- **Política de admisión y desalojo**: qué respuestas pueden entrar a la caché, y cuándo expiran.
- **Cliente del modelo**: la llamada real al LLM, usada en los fallos.

La forma es la misma que la de la [Caché lateral](../caché-lateral/): busca en la caché, recurre a la fuente, llena la caché. La diferencia está en la consulta. La caché lateral pregunta «¿está esta clave?» y obtiene una respuesta segura. Una caché semántica pregunta «¿hay algo lo bastante cerca?» y obtiene una respuesta probabilística, así que debes ajustarla y monitorizarla como un clasificador.

## Estructura

```mermaid
flowchart TD
    A[Client request] --> B[Normalize text and build scope key]
    B --> C{Exact match in scope?}
    C -- yes --> H[Return cached answer]
    C -- no --> D[Embed request]
    D --> E[Search vector index within scope]
    E --> F{Best similarity >= threshold<br/>and not expired?}
    F -- yes --> H
    F -- no --> G[Call LLM]
    G --> I{Answer cacheable?}
    I -- yes --> J[Store embedding, answer, expiry]
    I -- no --> K[Return answer]
    J --> K
```

Una solicitud primero recibe una clave de ámbito y una forma normalizada. Una consulta de coincidencia exacta sobre el texto normalizado es casi gratis y detecta las repeticiones literales. Si eso falla, se calcula el embedding de la solicitud y se compara solo contra las entradas del mismo ámbito. Un candidato por encima del umbral que no ha expirado es un acierto. Si no, el modelo responde, y una verificación de admisión decide si esa respuesta se puede reutilizar para otras personas antes de guardarla.

## Ejemplo

La caché de abajo usa un índice en memoria para ser autocontenida; en producción cambiarías `InMemoryVectorIndex` por una base de datos vectorial detrás de la misma interfaz.

```typescript
export interface Embedder {
  embed(text: string): Promise<Float32Array>;
}

export interface CacheEntry {
  id: string;
  scope: string;
  normalized: string;
  vector: Float32Array;
  answer: string;
  expiresAt: number;
}

export interface VectorIndex {
  findExact(scope: string, normalized: string): Promise<CacheEntry | undefined>;
  nearest(scope: string, vector: Float32Array): Promise<{ entry: CacheEntry; score: number } | undefined>;
  upsert(entry: CacheEntry): Promise<void>;
}

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

export class InMemoryVectorIndex implements VectorIndex {
  private readonly entries = new Map<string, CacheEntry[]>();

  async findExact(scope: string, normalized: string) {
    return this.entries.get(scope)?.find((e) => e.normalized === normalized);
  }

  async nearest(scope: string, vector: Float32Array) {
    let best: { entry: CacheEntry; score: number } | undefined;
    for (const entry of this.entries.get(scope) ?? []) {
      const score = cosine(vector, entry.vector);
      if (!best || score > best.score) best = { entry, score };
    }
    return best;
  }

  async upsert(entry: CacheEntry) {
    const list = this.entries.get(entry.scope) ?? [];
    this.entries.set(entry.scope, [...list.filter((e) => e.id !== entry.id), entry]);
  }
}

export interface SemanticCacheOptions {
  threshold: number; // e.g. 0.92 for cosine similarity
  ttlMs: number;
  now?: () => number;
}

export type CacheOutcome = "exact-hit" | "semantic-hit" | "miss";

export class SemanticCache {
  private readonly now: () => number;

  constructor(
    private readonly embedder: Embedder,
    private readonly index: VectorIndex,
    private readonly options: SemanticCacheOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  static normalize(text: string): string {
    return text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
  }

  async getOrCompute(
    scope: string,
    question: string,
    compute: () => Promise<{ answer: string; cacheable: boolean }>,
  ): Promise<{ answer: string; outcome: CacheOutcome; score?: number }> {
    const normalized = SemanticCache.normalize(question);
    const fresh = (e: CacheEntry) => e.expiresAt > this.now();

    const exact = await this.index.findExact(scope, normalized);
    if (exact && fresh(exact)) return { answer: exact.answer, outcome: "exact-hit", score: 1 };

    const vector = await this.embedder.embed(normalized);
    const candidate = await this.index.nearest(scope, vector);
    if (candidate && candidate.score >= this.options.threshold && fresh(candidate.entry)) {
      return { answer: candidate.entry.answer, outcome: "semantic-hit", score: candidate.score };
    }

    const { answer, cacheable } = await compute();
    if (cacheable) {
      await this.index.upsert({
        id: crypto.randomUUID(),
        scope,
        normalized,
        vector,
        answer,
        expiresAt: this.now() + this.options.ttlMs,
      });
    }
    return { answer, outcome: "miss", score: candidate?.score };
  }
}
```

Aquí está la caché en un asistente de soporte. El ámbito incluye todo lo que cambia la respuesta correcta: la configuración regional, el modelo y la versión del prompt de sistema. Las respuestas que mencionan el propio pedido de la persona usuaria no se pueden guardar en caché, porque se filtrarían a la siguiente persona que haga una pregunta parecida.

```typescript
interface SupportRequest {
  locale: "en-US" | "fr-CA";
  question: string;
  customerId: string;
}

declare const embedder: Embedder;
declare function askModel(req: SupportRequest): Promise<{ text: string; usedCustomerData: boolean }>;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

const MODEL = "support-model-2026-10";
const PROMPT_VERSION = "support-prompt-v14";

const faqCache = new SemanticCache(embedder, new InMemoryVectorIndex(), {
  threshold: 0.93,
  ttlMs: 24 * 60 * 60 * 1000,
});

export async function answerSupportQuestion(req: SupportRequest): Promise<string> {
  const scope = [req.locale, MODEL, PROMPT_VERSION].join("|");

  const result = await faqCache.getOrCompute(scope, req.question, async () => {
    const reply = await askModel(req);
    return { answer: reply.text, cacheable: !reply.usedCustomerData };
  });

  metrics.increment("support.cache", { outcome: result.outcome });
  return result.answer;
}
```

Tres decisiones cargan con la mayor parte de la seguridad. El umbral es alto, porque un acierto falso es peor que un fallo. La cadena de ámbito significa que un cambio de prompt arranca en silencio una caché nueva en lugar de servir respuestas escritas bajo instrucciones antiguas. Y la verificación de admisión deja fuera por completo las respuestas personales.

## Cuándo usarlo

- Un asistente o una funcionalidad de búsqueda de alto volumen donde unos cuantos cientos de intenciones representan la mayor parte del tráfico (preguntas frecuentes de soporte, mesas de ayuda internas, preguntas sobre productos).
- Las respuestas dependen de la pregunta y del conocimiento compartido, no de quién pregunta.
- Una respuesta un poco imperfecta pero sensata es aceptable, o un acierto se puede mostrar con una etiqueta de «pregunta similar».
- El coste o la latencia del modelo son una restricción real, y puedes medir la tasa de aciertos y la tasa de aciertos falsos.
- Ya calculas embeddings por otras razones, como la [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/), así que la consulta extra es barata.

## Cuándo no usarlo

- Las respuestas dependen de datos por persona usuaria, de estado en vivo o de llamadas a herramientas (estado de pedidos, saldos de cuentas, inventario). Guarda en caché los hechos recuperados, o nada.
- Las pequeñas diferencias de redacción cambian la respuesta: preguntas legales, médicas o financieras donde «puedo» y «no puedo» nunca deben chocar.
- El tráfico es en su mayoría único, como la escritura creativa abierta o las conversaciones largas de varios turnos, así que los aciertos serán raros y cada fallo paga por un embedding.
- Necesitas un comportamiento determinista y auditable para cada solicitud. Usa una caché de coincidencia exacta o [Memoización](../memoización/) sobre una entrada canónica.
- Tu objetivo es reutilizar un prefijo de prompt largo y fijo. La caché de prompts del lado del proveedor hace eso sin ningún riesgo de corrección.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Grandes ahorros de coste y latencia en tráfico repetitivo | Un acierto puede estar equivocado con toda seguridad, algo que una caché exacta nunca hace |
| Detecta las paráfrasis que las claves exactas no ven | Ajustar el umbral necesita datos etiquetados y monitorización continua |
| Reduce la carga sobre las APIs de modelos con límites de tasa | Cada fallo ahora paga por un embedding y una búsqueda vectorial |
| Da respuestas consistentes a la misma intención | Riesgo de filtrar la respuesta de una persona a otra si el ámbito o la admisión están mal |
| Funciona con cualquier proveedor de modelos | Las respuestas en caché quedan obsoletas cuando cambian los hechos, los prompts o los modelos |

La tensión central es la tasa de aciertos contra la corrección. Baja el umbral y la caché sirve más solicitudes, y más de ellas mal. Súbelo y la caché se hace segura y casi inútil. Resuélvelo con datos: toma muestras de pares de solicitudes cerca del umbral, etiqueta si la respuesta en caché fue aceptable y elige el umbral que mantenga la tasa de aciertos falsos por debajo de un presupuesto que acordaste con la persona dueña de producto. Después sigue muestreando, porque el tráfico se desvía.

## Notas de implementación

- **El ámbito antes que la similitud.** Particiona el índice por todo lo que cambia la respuesta correcta: tenant, configuración regional, modelo, versión del prompt de sistema y versión del corpus de recuperación. Nunca dependas del embedding para separarlos.
- **Normaliza primero, calcula el embedding después.** Una consulta barata de coincidencia exacta sobre el texto normalizado detecta las repeticiones literales sin una llamada de embeddings.
- **Cuidado con la negación y las entidades.** Los embeddings difuminan «cancelar pedido» y «cancelar suscripción». Algunos equipos añaden una verificación de entidades o de palabras clave encima de la similitud, o le piden a un modelo pequeño que confirme que la pregunta en caché y la nueva son equivalentes antes de servir el acierto.
- **Admite con cuidado.** No guardes en caché respuestas producidas a partir de datos personales, resultados de herramientas o verificaciones de [Barandillas](../barandillas/) fallidas. Guarda solo respuestas que no te importaría mostrarle a cualquier persona usuaria del ámbito.
- **Expira ante los cambios.** Usa un tiempo de vida, y además incrementa una versión en la clave de ámbito cuando cambien la base de conocimiento o el prompt.
- **Mide cuatro números.** La tasa de aciertos, la tasa de aciertos falsos (a partir de revisiones muestreadas por personas o por [LLM como juez](../llm-como-juez/)), la latencia añadida en los fallos y el dinero ahorrado.
- **La elección del índice importa a escala.** La búsqueda por fuerza bruta está bien para miles de entradas; más allá de eso usa un índice aproximado como los grafos [Hierarchical Navigable Small World](https://en.wikipedia.org/wiki/Hierarchical_navigable_small_world) (HNSW).
- **No es lo mismo que la caché de prompts.** La caché de prompts del proveedor guarda el estado interno del modelo para un prefijo de prompt idéntico y aun así ejecuta la generación. Es exacta, segura y ahorra tokens de entrada. Una caché semántica se salta por completo la llamada al modelo y devuelve una salida guardada. Se combinan bien.
- **Combínala con el enrutamiento.** Una caché semántica a menudo es la primera etapa antes del [Enrutamiento de LLM](../enrutamiento-de-llm/): primero las respuestas en caché, después un modelo pequeño, al final un modelo grande.

## Usos conocidos

- GPTCache, una caché semántica de código abierto de Zilliz, descrita en el artículo de Fu Bang de 2023, con generadores de embeddings, almacenes vectoriales y evaluadores de similitud intercambiables.
- Azure Cosmos DB documenta un patrón de caché semántica para aplicaciones con LLM usando su búsqueda vectorial.
- RedisVL, la biblioteca vectorial de Redis para Python, trae una caché semántica para respuestas de LLM.
- LangChain ofrece integraciones de caché semántica respaldadas por varios almacenes vectoriales, incluido Redis.

## Patrones relacionados

- [Caché lateral](../caché-lateral/): el mismo flujo de consulta lateral con claves exactas; una caché semántica reemplaza la consulta por clave con una búsqueda por similitud.
- [Memoización](../memoización/): guarda en caché los resultados de funciones puras por argumentos exactos; correcta por construcción, a diferencia de una caché semántica.
- [Embeddings](../embeddings/): proporcionan los vectores que compara la caché.
- [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/): usa la misma maquinaria de embeddings y búsqueda vectorial para encontrar documentos, en lugar de respuestas terminadas.
- [Enrutamiento de LLM](../enrutamiento-de-llm/): decide qué modelo atiende un fallo; la caché a menudo es la ruta más barata.
- [Barandillas](../barandillas/): verificaciones que se ejecutan antes de admitir una respuesta en la caché y antes de servir un acierto.
- [Gestión de la ventana de contexto](../gestión-de-la-ventana-de-contexto/): reduce el coste de cada llamada que sí llega al modelo.

## Referencias y lecturas adicionales

- Fu Bang, «GPTCache: An Open-Source Semantic Cache for LLM Applications Enabling Faster Answers and Cost Savings», Proceedings of the 3rd Workshop for Natural Language Processing Open Source Software (NLP-OSS 2023), Association for Computational Linguistics, 2023. <https://aclanthology.org/2023.nlposs-1.24/>
- Repositorio del proyecto GPTCache, Zilliz. <https://github.com/zilliztech/GPTCache>
- Microsoft, «Semantic cache for large language models», documentación de Azure Cosmos DB. <https://learn.microsoft.com/en-us/azure/cosmos-db/gen-ai/semantic-cache>
- Anthropic, «Prompt caching», documentación para desarrolladores de Claude. <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Yu. A. Malkov y D. A. Yashunin, «Efficient and Robust Approximate Nearest Neighbor Search Using Hierarchical Navigable Small World Graphs», IEEE Transactions on Pattern Analysis and Machine Intelligence, 2020. <https://arxiv.org/abs/1603.09320>
- Nils Reimers e Iryna Gurevych, «Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks», EMNLP-IJCNLP 2019. <https://arxiv.org/abs/1908.10084>
- Wikipedia, «Cache (computing)». <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia, «Vector database». <https://en.wikipedia.org/wiki/Vector_database>
