---
title: Embeddings
slug: embeddings
category: ai-and-ml
kind: pattern
summary: Representa entradas de alta cardinalidad o no estructuradas, como palabras, productos o personas usuarias, como vectores densos de pocas dimensiones aprendidos de modo que los elementos parecidos queden cerca entre sí.
aliases:
  - Embedding
  - Representación densa
  - Vectores de embeddings
  - Embeddings
  - Dense Representation
  - Vector Embeddings
tags:
  - machine-learning
  - feature-engineering
  - representation-learning
  - vector-search
related:
  - característica-con-hash
  - cruce-de-características
  - aprendizaje-por-transferencia
  - almacén-de-características
  - transformación
  - caché-semántica
  - generación-aumentada-por-recuperación
  - memoria-del-agente
---
# Embeddings

## Resumen

Un embedding mapea una entrada con muchos valores posibles (una palabra, un id de producto, una persona usuaria, una imagen, una frase) a un vector corto de números reales. El mapeo se aprende, así que las entradas que se comportan de forma parecida para la tarea terminan cerca unas de otras en el espacio vectorial. Los modelos reciben una entrada compacta y rica en información en lugar de una enorme y dispersa, y las aplicaciones obtienen una forma de medir la similitud entre cosas que no tienen una forma numérica natural.

## También conocido como

Embedding, representación densa (Dense Representation), vectores de embeddings (Vector Embeddings). En el procesamiento de lenguaje natural el caso clásico es el [embedding de palabras](https://en.wikipedia.org/wiki/Word_embedding).

## Intención

Convertir datos categóricos, textuales u otros datos no estructurados en características numéricas densas que conserven las relaciones que importan para una tarea, para que los modelos puedan generalizar entre entradas parecidas y para que la similitud se pueda calcular directamente.

## Problema

Estás construyendo un modelo de previsión de demanda para un supermercado en línea con 60 000 productos. El id del producto es obviamente una entrada clave. La forma de libro de texto de darle un valor categórico a un modelo es la [codificación one-hot](https://en.wikipedia.org/wiki/One-hot): un vector con 60 000 posiciones, todas en cero excepto una. Esto tiene tres problemas.

Primero, es enorme y disperso, así que la primera capa del modelo necesita 60 000 pesos por unidad, y la mayoría se entrenan con muy pocos ejemplos. Segundo, no dice nada sobre las relaciones. La leche de avena y la leche de almendra son tan distintas entre sí como la leche de avena y las briquetas de carbón: cada par de vectores one-hot está igual de lejos. El modelo no puede aprovechar lo que aprendió sobre la leche de almendra cuando ve leche de avena. Tercero, un producto lanzado ayer no tiene ninguna posición.

El equipo de producto también quiere un widget de «otros clientes también consideraron» y una caja de búsqueda que entienda que «leche sin lácteos» debería coincidir con la leche de avena. La coincidencia exacta de cadenas tampoco puede hacer eso. Ambos problemas necesitan lo mismo: una representación en la que el significado sea geometría.

## Contexto y fuerzas

- **La cardinalidad es alta.** Los ids, las palabras y los códigos postales pueden tener de miles a millones de valores.
- **Los datos por valor son irregulares.** Unos pocos valores son comunes; la mayoría son raros, y los valores raros necesitan apoyarse en los parecidos.
- **La similitud es la señal útil.** Las tareas posteriores (recomendación, búsqueda, agrupamiento, eliminación de duplicados) necesitan una distancia que refleje el significado.
- **Las dimensiones cuestan.** Los vectores más anchos recogen más matices pero consumen más memoria, cómputo y datos de entrenamiento.
- **Las representaciones aprendidas son opacas.** Las dimensiones individuales rara vez significan algo que una persona pueda nombrar, lo que complica la depuración y la explicación.
- **Los vectores están atados al modelo que los creó.** Reentrenar o cambiar el modelo de embeddings produce un espacio nuevo e incompatible.

## Solución

Reemplaza la entrada dispersa con una consulta a una tabla de embeddings: una matriz con una fila de D números (a menudo de 8 a 1024) por entrada del vocabulario. Durante el entrenamiento, los valores de la tabla se aprenden junto con el resto del modelo, así que las filas se mueven hasta que los elementos que afectan la predicción de forma parecida quedan cerca entre sí. Una regla práctica útil de quienes trabajan en esto es empezar con una dimensión cercana a la raíz cuarta del número de categorías y ajustar a partir de ahí.

Los embeddings vienen en dos grandes variedades:

- **Embeddings entrenados para la tarea**: se aprenden como la primera capa de tu propio modelo, por ejemplo un embedding de productos dentro del previsor de demanda. Recogen lo que sea útil para esa tarea.
- **Embeddings preentrenados**: vienen de un modelo entrenado con un corpus general grande, como word2vec para palabras o un modelo de embeddings de frases para texto. Los reutilizas como características o para la búsqueda por similitud, lo que es una forma de [Aprendizaje por transferencia](../aprendizaje-por-transferencia/).

Los participantes son:

- **Vocabulario**: mapea los valores crudos a índices de fila, con una fila reservada para los valores fuera del vocabulario (OOV, por sus siglas en inglés).
- **Tabla de embeddings**: la matriz aprendida, guardada con el modelo y versionada con él.
- **Codificador**: para entradas no estructuradas como texto o imágenes, una red que produce el vector directamente en lugar de consultar una fila.
- **Consumidor**: la capa posterior del modelo, o una búsqueda por similitud sobre vectores guardados usando una medida como la [similitud coseno](https://en.wikipedia.org/wiki/Cosine_similarity).
- **Almacén vectorial**: para los casos de búsqueda, un índice que admite la [búsqueda del vecino más cercano](https://en.wikipedia.org/wiki/Nearest_neighbor_search) sobre muchos vectores.

La diferencia clave con la [Característica con hash](../característica-con-hash/) es que una cubeta de hash es fija y arbitraria, así que los valores que colisionan comparten cubeta por accidente, mientras que un embedding se aprende, así que los valores comparten estructura porque se comportan de forma parecida. Los dos se combinan bien: primero aplica hash para acotar el vocabulario, y después calcula embeddings de las cubetas.

## Estructura

```mermaid
flowchart LR
    A["Raw value: 'oat-milk-1l'"] --> B[Vocabulary lookup]
    B -- index 4182 --> C[Embedding table<br/>60,001 x 32]
    B -- unknown --> O[OOV row 0]
    O --> C
    C --> D["Dense vector [0.12, -0.53, ...]"]
    D --> E[Downstream model layers]
    D --> F[Vector store for similarity search]
```

Un valor categórico crudo pasa por el vocabulario hasta un índice de fila, los valores desconocidos van a una fila OOV compartida, y la fila se convierte en un vector denso. Ese vector alimenta el resto del modelo durante el entrenamiento y el servicio. Los mismos vectores, exportados después del entrenamiento, pueden poblar un almacén vectorial para consultas de similitud. Para texto e imágenes, el vocabulario y la tabla se reemplazan por un modelo codificador, pero la salida es el mismo tipo de vector.

## Ejemplo

La primera parte muestra el uso en tiempo de servicio de un embedding de productos entrenado para la tarea y exportado del entrenamiento: un vocabulario, una tabla, una fila OOV y una media para una característica de varios valores (los productos de un carrito de la compra).

```typescript
export interface ExportedEmbedding {
  modelVersion: string;
  dimension: number;
  vocabulary: string[];   // index i + 1 maps to vocabulary[i]; row 0 is OOV
  weights: number[][];    // (vocabulary.length + 1) x dimension
}

export class EmbeddingTable {
  private readonly index = new Map<string, number>();
  private readonly rows: Float32Array[];

  constructor(private readonly exported: ExportedEmbedding) {
    if (exported.weights.length !== exported.vocabulary.length + 1) {
      throw new Error("weights must have one row per vocabulary entry plus an OOV row");
    }
    exported.vocabulary.forEach((value, i) => this.index.set(value, i + 1));
    this.rows = exported.weights.map((row) => Float32Array.from(row));
  }

  get version(): string {
    return this.exported.modelVersion;
  }

  lookup(value: string): Float32Array {
    return this.rows[this.index.get(value) ?? 0];
  }

  meanOf(values: readonly string[]): Float32Array {
    const out = new Float32Array(this.exported.dimension);
    if (values.length === 0) return out;
    for (const v of values) {
      const row = this.lookup(v);
      for (let d = 0; d < out.length; d++) out[d] += row[d] / values.length;
    }
    return out;
  }
}
```

La segunda parte usa embeddings de texto preentrenados para «productos parecidos» y búsqueda semántica. Cada vector guardado registra qué modelo lo produjo, porque los vectores de modelos distintos viven en espacios distintos y nunca se deben comparar.

```typescript
export interface SentenceEncoder {
  readonly modelId: string;
  encode(texts: string[]): Promise<Float32Array[]>;
}

function normalize(v: Float32Array): Float32Array {
  const norm = Math.hypot(...v);
  return norm === 0 ? v : v.map((x) => x / norm);
}

function dot(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

interface Product { sku: string; name: string; description: string }

export class ProductVectorIndex {
  private readonly vectors = new Map<string, Float32Array>();

  constructor(private readonly encoder: SentenceEncoder) {}

  async indexProducts(products: Product[], batchSize = 64): Promise<void> {
    for (let i = 0; i < products.length; i += batchSize) {
      const batch = products.slice(i, i + batchSize);
      const encoded = await this.encoder.encode(batch.map((p) => `${p.name}. ${p.description}`));
      batch.forEach((p, j) => this.vectors.set(p.sku, normalize(encoded[j])));
    }
  }

  async search(query: string, k = 10, excludeSku?: string): Promise<{ sku: string; score: number }[]> {
    const [q] = await this.encoder.encode([query]);
    return this.rank(normalize(q), k, excludeSku);
  }

  similarTo(sku: string, k = 10): { sku: string; score: number }[] {
    const v = this.vectors.get(sku);
    return v ? this.rank(v, k, sku) : [];
  }

  private rank(q: Float32Array, k: number, excludeSku?: string) {
    return [...this.vectors]
      .filter(([sku]) => sku !== excludeSku)
      .map(([sku, v]) => ({ sku, score: dot(q, v) })) // cosine, since both are unit length
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}
```

El uso une ambas partes: el embedding del carrito se convierte en una característica para el previsor, y el índice de texto impulsa la búsqueda.

```typescript
declare function loadExport(path: string): Promise<ExportedEmbedding>;
declare const sentenceEncoder: SentenceEncoder;
declare const catalog: Product[];

const productEmbeddings = new EmbeddingTable(await loadExport("models/demand-v7/product_embedding.json"));
const cartFeature = productEmbeddings.meanOf(["oat-milk-1l", "granola-500g", "new-sku-launched-today"]);
console.log(productEmbeddings.version, cartFeature.length); // new SKU silently used the OOV row

const productIndex = new ProductVectorIndex(sentenceEncoder);
await productIndex.indexProducts(catalog);
const hits = await productIndex.search("dairy-free milk for coffee", 5);
console.log(hits.map((h) => `${h.sku} ${h.score.toFixed(3)}`).join(", "));
```

En producción el índice viviría en una base de datos vectorial, indexado por SKU y por id del modelo codificador, y ambas partes leerían sus tablas de un registro de modelos para que el servicio use exactamente la versión que produjo el entrenamiento.

## Cuándo usarlo

- Características categóricas de alta cardinalidad (ids de productos, ids de personas usuarias, códigos postales, ids de comercios) donde la codificación one-hot es demasiado grande o demasiado dispersa.
- Entradas cuyos valores están relacionados de formas que deberían ayudar a generalizar, como productos parecidos, ubicaciones cercanas o palabras relacionadas.
- Texto, imágenes o audio que necesitan convertirse en características numéricas.
- Características basadas en similitud: recomendaciones, búsqueda semántica, eliminación de duplicados, agrupamiento, [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/) y [Caché semántica](../caché-semántica/).
- Reutilizar el conocimiento de un modelo preentrenado grande cuando tus propios datos etiquetados son limitados.

## Cuándo no usarlo

- Categorías de baja cardinalidad (un puñado de métodos de pago o de días de la semana). La codificación one-hot es más simple, exacta y fácil de explicar.
- Cuando necesitas características interpretables por razones regulatorias o de auditoría, por ejemplo decisiones de crédito que deben explicarse característica por característica.
- Cuando tienes muy pocos datos para aprender una buena tabla específica de la tarea y no existe un modelo preentrenado adecuado.
- Cuando lo que quieren las personas usuarias es la coincidencia exacta, como buscar un número de pedido o un SKU. Usa un índice, no un espacio vectorial.
- Cuando el vocabulario cambia tan rápido que la mayoría de los valores no se han visto en tiempo de servicio. Considera una [Característica con hash](../característica-con-hash/) o características derivadas de atributos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Representación compacta de vocabularios enormes | Las dimensiones son opacas y difíciles de explicar |
| Los elementos parecidos comparten fuerza estadística | Necesita suficientes datos, o un buen modelo preentrenado |
| Hace posibles directamente la búsqueda por similitud y el agrupamiento | Los vectores están atados a una versión del modelo; cambiarla significa volver a calcular todos los embeddings |
| Reutilizable entre tareas y equipos | Los valores no vistos caen en una fila OOV a menos que se gestionen |
| Funciona con texto, imágenes y otras entradas no estructuradas | Puede codificar y amplificar los sesgos presentes en los datos de entrenamiento |

La tensión central es la expresividad contra el control. Un embedding recoge relaciones que nunca especificaste, que es por lo que generaliza, y también por lo que te puede sorprender: dos elementos pueden quedar cerca por razones que no tienen nada que ver con tu intención, y el sesgo en los datos de entrenamiento se convierte en geometría. Mantén los embeddings evaluados en la tarea (métricas fuera de línea más revisiones puntuales de los vecinos más cercanos), y conserva un camino más simple y explicable para las decisiones que lo necesitan.

## Notas de implementación

- **Versiona los vectores con su modelo.** Guarda el id del codificador o del modelo junto a cada vector. Mezclar espacios da similitudes de apariencia plausible y sin sentido.
- **Vuelve a calcular los embeddings ante un cambio.** Cambiar el codificador significa recalcular todo el almacén. Planifica el relleno, o ejecuta los índices antiguo y nuevo lado a lado durante la migración.
- **Normaliza para el coseno.** Normalizar a longitud unitaria te permite usar un producto punto y hace comparables las puntuaciones.
- **Gestiona los valores desconocidos.** Reserva una fila OOV, o aplica hash a los valores desconocidos en unas cuantas cubetas para que los elementos nuevos reciban algo mejor que un solo vector compartido.
- **Comparte los embeddings mediante un almacén.** Los embeddings precalculados de personas usuarias y de elementos son entradas comunes en un [Almacén de características](../almacén-de-características/).
- **Inspecciona los vecinos.** Para una muestra de elementos, mira los vecinos más cercanos. Los vecinos sin sentido revelan datos de entrenamiento malos o filtraciones más rápido que las métricas agregadas.
- **Combínalos con cruces.** Calcular el embedding de un [Cruce de características](../cruce-de-características/) (por ejemplo, tienda por hora del día) puede recoger interacciones de forma compacta.
- **Usa búsqueda aproximada a escala.** La búsqueda por fuerza bruta está bien para decenas de miles de vectores; más allá de eso usa un índice aproximado de vecinos más cercanos.

## Usos conocidos

- word2vec, de Mikolov y sus colegas en Google, aprendió vectores de palabras cuya geometría recogía analogías y popularizó los embeddings en la industria.
- El recomendador de YouTube, descrito por Covington, Adams y Sargin, aprende embeddings de personas usuarias y de vídeos para la generación de candidatos.
- Sentence-BERT y los modelos de embeddings de frases parecidos impulsan la búsqueda semántica y la recuperación para aplicaciones con LLM.
- TensorFlow y PyTorch proporcionan capas de embeddings (`tf.keras.layers.Embedding` y `torch.nn.Embedding`) como bloques de construcción básicos.

## Patrones relacionados

- [Característica con hash](../característica-con-hash/): acota el tamaño del vocabulario con cubetas fijas y arbitrarias; los embeddings aprenden qué valores van juntos.
- [Cruce de características](../cruce-de-características/): crea categorías combinadas a las que a menudo se les calcula un embedding.
- [Aprendizaje por transferencia](../aprendizaje-por-transferencia/): los embeddings preentrenados son la forma más común de reutilización.
- [Transformación](../transformación/): mantiene idénticos el vocabulario y el preprocesamiento entre el entrenamiento y el servicio.
- [Almacén de características](../almacén-de-características/): guarda y sirve embeddings precalculados.
- [Caché semántica](../caché-semántica/): usa embeddings de texto para emparejar solicitudes equivalentes.
- [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/): usa embeddings para encontrar documentos relevantes para un prompt.
- [Memoria del agente](../memoria-del-agente/): usa embeddings para recuperar memorias relevantes.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 2, «Data Representation Design Patterns». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Tomas Mikolov, Kai Chen, Greg Corrado y Jeffrey Dean, «Efficient Estimation of Word Representations in Vector Space», arXiv, 2013. <https://arxiv.org/abs/1301.3781>
- Paul Covington, Jay Adams y Emre Sargin, «Deep Neural Networks for YouTube Recommendations», Proceedings of the 10th ACM Conference on Recommender Systems (RecSys), 2016. <https://doi.org/10.1145/2959100.2959190>
- Nils Reimers e Iryna Gurevych, «Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks», EMNLP-IJCNLP 2019. <https://arxiv.org/abs/1908.10084>
- Google, «Embeddings», Machine Learning Crash Course. <https://developers.google.com/machine-learning/crash-course/embeddings>
- Wikipedia, «Embedding (machine learning)». <https://en.wikipedia.org/wiki/Embedding_(machine_learning)>
- Wikipedia, «Word embedding». <https://en.wikipedia.org/wiki/Word_embedding>
