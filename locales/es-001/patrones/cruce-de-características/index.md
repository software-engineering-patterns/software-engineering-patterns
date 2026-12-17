---
title: Cruce de características
slug: cruce-de-características
category: ai-and-ml
kind: pattern
summary: Combina dos o más características categóricas o agrupadas en cubetas en una sola característica sintética para que un modelo simple pueda aprender cómo interactúan.
aliases:
  - Cruce de rasgos
  - Característica cruzada
  - Característica de interacción
  - Feature Cross
  - Feature Crossing
  - Crossed Feature
  - Interaction Feature
tags:
  - machine-learning
  - feature-engineering
  - data-representation
related:
  - característica-con-hash
  - embeddings
  - transformación
  - almacén-de-características
  - pipeline-de-ml
  - replanteamiento
---
# Cruce de características

## Resumen

Un cruce de características es una entrada nueva construida concatenando los valores de dos o más características categóricas (o numéricas agrupadas en cubetas), como `hour_of_day x day_of_week`. Cada combinación se vuelve su propia categoría, así que un modelo que solo puede sumar pesos por característica recibe un peso aparte para "viernes a las 6 p. m." en lugar de tener que inferirlo a partir de "viernes" y "6 p. m." por separado. Es una de las formas más antiguas y baratas de darle a un modelo lineal el poder de expresar interacciones.

## También conocido como

Cruce de rasgos (feature crossing), característica cruzada (crossed feature), característica de interacción (interaction feature) o (en estadística) un término de interacción entre variables categóricas.

## Intención

Permitir que un modelo aprenda de forma explícita el efecto conjunto de las combinaciones de características, para que las relaciones que solo existen cuando dos condiciones se cumplen juntas se vuelvan fáciles de representar, rápidas de aprender y baratas de servir.

## Problema

Operas un servicio de entrega de supermercado y predices cuántos pedidos recibirá cada zona en la siguiente hora, para que despacho pueda programar a los repartidores. El primer modelo es una [regresión logística](https://en.wikipedia.org/wiki/Logistic_regression) o un regresor lineal con entradas [one-hot](https://en.wikipedia.org/wiki/One-hot): hora del día, día de la semana y zona de recolección. Se entrena rápido, se explica solo y se equivoca exactamente en los lugares que importan.

El modelo aprende que las 6 p. m. son concurridas y que el domingo es concurrido, así que predice que el domingo a las 6 p. m. es muy concurrido. En realidad las tardes de domingo son tranquilas porque la gente cocinó para el fin de semana, mientras que las 6 p. m. de un día entre semana son el pico. Un modelo lineal calcula `w_hour + w_day`: no tiene ningún término que pueda decir "esta hora es concurrida, excepto este día". El mismo problema aparece con las zonas: el barrio universitario es concurrido en la noche durante el semestre y está muerto en agosto. Ningún peso por característica puede expresar eso.

Podrías recurrir a una red profunda o a árboles con gradient boosting, que pueden descubrir interacciones por su cuenta. A veces esa es la respuesta correcta. Pero cuesta tiempo de entrenamiento, interpretabilidad y a menudo datos que no tienes. Y con entradas dispersas de muy alta cardinalidad (millones de IDs de personas usuarias o de productos), los modelos lineales y "anchos" siguen siendo estándar porque se entrenan y sirven barato.

## Contexto y fuerzas

- **Los modelos lineales no pueden representar interacciones.** La frontera de decisión es un hiperplano en el espacio de entrada. Patrones como el XOR, o "concurrido solo cuando se cumplen ambas condiciones", le son invisibles a menos que las entradas los codifiquen.
- **El conocimiento del dominio es señal barata.** La gente del equipo de operaciones ya sabe que la hora y el día interactúan. Codificar ese conocimiento directamente le ahorra al modelo tener que descubrirlo.
- **La cardinalidad se multiplica.** Cruzar 24 horas con 7 días da 168 cubetas; cruzar 2,000 zonas con 168 cubetas de tiempo da 336,000. Cada cubeta necesita suficientes ejemplos para aprender un peso confiable.
- **Las combinaciones dispersas se sobreajustan.** Un cruce con pocos ejemplos por cubeta memoriza ruido. Necesitas regularización, agrupación en cubetas o hashing para mantenerlo honesto.
- **El servicio debe coincidir con el entrenamiento.** El cruce se tiene que calcular de forma idéntica en ambos lugares, incluidas las fronteras de las cubetas y la función hash.

## Solución

Elige las características cuya interacción crees que importa. Convierte primero en categorías las que sean continuas agrupándolas en cubetas (por ejemplo, la latitud en bandas de 0.01 grados, o el precio en deciles). Luego forma el cruce: la cadena o la tupla de todos los valores participantes, como `"hour=18|dow=5"`. Trata ese cruce como una nueva característica categórica, codifícalo con one-hot (o aplícale [hash](../característica-con-hash/) en un número fijo de cubetas cuando el vocabulario es grande o abierto) y dáselo al modelo junto con las características originales.

Conservar las características originales, sin cruzar, importa. Le dan al modelo un respaldo para las combinaciones raras: cuando "zona 1417 a las 3 a. m. del martes" tiene tres ejemplos, los pesos por zona y por hora todavía llevan información útil, y la [regularización L1 o L2](https://en.wikipedia.org/wiki/Regularization_(mathematics)) mantiene pequeño el peso del cruce a menos que los datos lo respalden.

Participantes:

- **Características fuente**: las entradas categóricas o numéricas crudas.
- **Agrupador en cubetas**: mapea los valores continuos a intervalos discretos con fronteras fijas.
- **Cruzador**: construye la clave combinada a partir de dos o más valores discretos.
- **Codificador**: mapea la clave a un índice del vector, mediante un vocabulario o un hash.
- **Modelo**: por lo general lineal, o la mitad "ancha" de un modelo wide-and-deep, que consume los índices cruzados con un peso aprendido por cubeta.

## Estructura

```mermaid
flowchart LR
  H[hour_of_day] --> X1[cross: hour x day]
  D[day_of_week] --> X1
  Z[zone_id] --> X2[cross: zone x time bucket]
  T[timestamp] --> B[bucketize into 4-hour bands] --> X2
  X1 --> E[hash into N buckets]
  X2 --> E
  H --> M[linear model]
  D --> M
  Z --> M
  E --> M
  M --> P[predicted orders]
```

Las características crudas fluyen al modelo directamente y también a través de los cruzadores. Las entradas continuas se agrupan en cubetas antes de cruzarse. Cada clave cruzada se codifica, aquí aplicándole hash a un espacio de índices de tamaño fijo, y el modelo aprende un peso por índice. Al momento de predecir el mismo código calcula las mismas claves.

## Ejemplo

El código de abajo construye un pequeño codificador de características, sin frameworks, para el modelo de demanda de entregas. Produce índices dispersos para un modelo lineal e incluye un cruce de hora y día de la semana más un cruce de zona y una banda de tiempo de cuatro horas.

```typescript
type OrderContext = {
  zoneId: string;
  placedAt: Date;
  temperatureC: number;
};

type SparseVector = Map<number, number>;

// FNV-1a 32-bit: stable across runtimes, so training and serving agree.
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function bucketize(value: number, boundaries: readonly number[]): number {
  const index = boundaries.findIndex((b) => value < b);
  return index === -1 ? boundaries.length : index;
}

type FeatureSpec = {
  name: string;
  extract: (ctx: OrderContext) => string;
};

type CrossSpec = {
  name: string;
  parts: readonly FeatureSpec[];
};

class FeatureEncoder {
  constructor(
    private readonly features: readonly FeatureSpec[],
    private readonly crosses: readonly CrossSpec[],
    private readonly bucketCount: number,
  ) {}

  encode(ctx: OrderContext): SparseVector {
    const vector: SparseVector = new Map();
    const add = (key: string) => {
      const index = fnv1a(key) % this.bucketCount;
      vector.set(index, (vector.get(index) ?? 0) + 1);
    };

    for (const f of this.features) add(`${f.name}=${f.extract(ctx)}`);

    for (const cross of this.crosses) {
      const values = cross.parts.map((p) => `${p.name}=${p.extract(ctx)}`);
      add(`${cross.name}:${values.join('|')}`);
    }
    return vector;
  }
}

// Base features, all discrete.
const hour: FeatureSpec = { name: 'hour', extract: (c) => String(c.placedAt.getUTCHours()) };
const weekday: FeatureSpec = { name: 'dow', extract: (c) => String(c.placedAt.getUTCDay()) };
const zone: FeatureSpec = { name: 'zone', extract: (c) => c.zoneId };
const band: FeatureSpec = {
  name: 'band',
  extract: (c) => String(Math.floor(c.placedAt.getUTCHours() / 4)),
};
const temperature: FeatureSpec = {
  name: 'temp',
  extract: (c) => String(bucketize(c.temperatureC, [0, 10, 20, 30])),
};

const encoder = new FeatureEncoder(
  [hour, weekday, zone, temperature],
  [
    { name: 'hour_x_dow', parts: [hour, weekday] },
    { name: 'zone_x_band', parts: [zone, band] },
  ],
  1 << 18,
);

class LinearDemandModel {
  constructor(
    private readonly weights: Float32Array,
    private readonly bias: number,
  ) {}

  predictOrders(x: SparseVector): number {
    let logRate = this.bias;
    for (const [index, value] of x) logRate += this.weights[index] * value;
    return Math.exp(logRate); // Poisson-style regression on order counts
  }
}

// Usage: weights come from offline training that used the same encoder.
const weights = new Float32Array(1 << 18);
const model = new LinearDemandModel(weights, Math.log(12));

const friday6pm: OrderContext = {
  zoneId: 'zone-0417',
  placedAt: new Date('2026-03-13T18:05:00Z'),
  temperatureC: 14,
};
const features = encoder.encode(friday6pm);
console.log(features.size, 'active buckets');
console.log(model.predictOrders(features).toFixed(1), 'orders expected');
```

Vale la pena resaltar algunos detalles. El hash es una función fija y documentada, no `String.prototype.hashCode` de alguna biblioteca que podría cambiar. El codificador es un solo objeto compartido por el trabajo de entrenamiento y el camino de servicio, que es el patrón [Transformación](../transformación/) haciendo su trabajo. Las características base se quedan en el vector junto a los cruces, así que una combinación rara todavía recibe una predicción sensata a partir de sus partes.

## Cuándo usarlo

- Usas un modelo lineal, un modelo lineal generalizado o la parte "ancha" de un modelo wide-and-deep y conoces interacciones específicas que importan.
- Las personas expertas del dominio pueden nombrar pares que importan juntos: hora y día, origen y destino, dispositivo y país, categoría de producto y banda de precio.
- Necesitas predicciones rápidas e interpretables, y un peso por combinación es algo que un analista puede leer y auditar.
- Tienes suficientes datos para que la mayoría de las cubetas cruzadas vean un número significativo de ejemplos.
- Quieres ayudar a un modelo profundo a converger más rápido en una interacción conocida que de otro modo necesitaría muchos ejemplos para descubrir.

## Cuándo no usarlo

- Ya usas árboles con gradient boosting o una red profunda que aprende la interacción por su cuenta y no tienes evidencia de que un cruce manual ayude; mide antes de agregar uno.
- El espacio cruzado es enorme y los datos son escasos, así que la mayoría de las cubetas tendrían solo un puñado de ejemplos. Considera los [Embeddings](../embeddings/) o los métodos de factorización que comparten fuerza estadística entre combinaciones.
- Las características son continuas y su interacción es suave (por ejemplo, distancia por velocidad). Un término de producto, un spline o un modelo no lineal encaja mejor que cubetas burdas.
- No puedes garantizar una codificación idéntica al momento de entrenar y de servir; un cruce desalineado degrada en silencio cada predicción.
- Estás cruzando tres o más características de alta cardinalidad "por si acaso". La explosión combinatoria compra memorización, no generalización.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Les da a los modelos simples la capacidad de expresar interacciones | La cardinalidad se multiplica, así que los datos por cubeta se encogen rápido |
| Rápido de entrenar y de servir; funciona con solucionadores lineales dispersos | Las cubetas dispersas se sobreajustan sin regularización |
| Interpretable: un peso por combinación | Requiere conocimiento del dominio para elegir pares útiles |
| Codifica estructura conocida, así que el modelo necesita menos datos para aprenderla | El hashing agrega colisiones; los vocabularios necesitan mantenimiento |
| Acelera la convergencia incluso en los modelos profundos | Otra transformación que debe coincidir exactamente entre el entrenamiento y el servicio |

La tensión central está entre la memorización y la generalización. Un cruce le permite al modelo memorizar qué pasa con cada combinación, que es exactamente lo que quieres cuando las combinaciones están bien pobladas y de verdad se comportan distinto. Entre más cruzas, menos generaliza cada cubeta a sus vecinas. Los embeddings y las redes profundas están en el otro extremo: generalizan entre combinaciones parecidas pero pueden difuminar excepciones nítidas y específicas. La arquitectura wide-and-deep de Google existe porque los dos extremos se complementan, y muchos sistemas de producción todavía le dan un puñado de cruces elegidos a mano a un modelo que por lo demás es profundo.

## Notas de implementación

- **Agrupa en cubetas primero.** Nunca cruces valores continuos crudos. Elige las fronteras a partir de los datos de entrenamiento (los cuantiles funcionan bien) y congélalas con el artefacto del modelo.
- **Conserva las características base.** Actúan como respaldo para las combinaciones raras.
- **Regulariza.** L1 lleva a cero los pesos de cruces inútiles; L2 encoge los ruidosos. Ajusta la intensidad con un conjunto de validación, no con la pérdida de entrenamiento.
- **Hash o vocabulario.** Un vocabulario cerrado (168 pares de hora y día) se puede codificar con one-hot directamente. Los cruces abiertos o enormes (persona usuaria por artículo) deberían llevar hash; ver [Característica con hash](../característica-con-hash/) para el dimensionamiento y las concesiones de las colisiones.
- **Cruza de forma deliberada.** Empieza con los pares de los que el negocio ya habla. Valida cada cruce nuevo por su efecto en una métrica reservada, y quita los cruces que no se ganan su lugar.
- **Cuidado con la filtración.** Un cruce que incluye una característica que solo se conoce después de la etiqueta (como "fue reembolsado") se va a ver brillante fuera de línea y va a fallar en producción.
- **Prueba el codificador directamente.** Las pruebas de referencia que fijan una entrada y verifican los índices exactos atrapan cambios accidentales en los separadores, las fronteras de las cubetas o la función hash.
- **Variaciones.** La expansión polinomial de características genera todos los productos por pares automáticamente. Las máquinas de factorización aprenden una representación de rango bajo de cada interacción por pares. Las Deep and Cross Networks aprenden cruces de grado acotado dentro de una red neuronal.

## Usos conocidos

- TensorFlow proporciona `tf.keras.layers.HashedCrossing` para los cruces con hash en el preprocesamiento, y la antigua API de columnas de características ofrecía `crossed_column`.
- El recomendador Wide & Deep de Google para Google Play usaba características cruzadas en su componente ancho (Cheng et al., 2016).
- BigQuery ML proporciona una función `ML.FEATURE_CROSS` para usarse en las cláusulas `TRANSFORM` de los modelos.
- La clase `PolynomialFeatures` de scikit-learn con `interaction_only=True` produce interacciones de productos, el análogo numérico de un cruce.
- Vowpal Wabbit soporta interacciones cuadráticas y cúbicas entre espacios de nombres mediante opciones de línea de comandos, un enfoque de larga data en los modelos de publicidad en línea.

## Patrones relacionados

- [Característica con hash](../característica-con-hash/): la forma usual de mantener un cruce grande en un tamaño fijo.
- [Embeddings](../embeddings/): la alternativa cuando las combinaciones son demasiado dispersas para aprenderlas de forma individual; los embeddings comparten fuerza entre valores parecidos.
- [Transformación](../transformación/): asegura que el cruce se calcule de forma idéntica durante el entrenamiento y el servicio.
- [Almacén de características](../almacén-de-características/): un lugar para definir, calcular y compartir características cruzadas entre modelos.
- [Pipeline de ML](../pipeline-de-ml/): el paso del pipeline donde se calculan y versionan los cruces.
- [Replanteamiento](../replanteamiento/): otra forma de cambiar la representación del problema para que un modelo más simple lo pueda resolver.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describe Feature Cross entre los patrones de representación de datos. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Google, "Feature crosses", Machine Learning Crash Course. <https://developers.google.com/machine-learning/crash-course/categorical-data/feature-crosses>
- Heng-Tze Cheng et al., "Wide & Deep Learning for Recommender Systems", Proceedings of the 1st Workshop on Deep Learning for Recommender Systems, 2016. <https://arxiv.org/abs/1606.07792>
- Ruoxi Wang, Bin Fu, Gang Fu y Mingliang Wang, "Deep & Cross Network for Ad Click Predictions", 2017. <https://arxiv.org/abs/1708.05123>
- Steffen Rendle, "Factorization Machines", IEEE International Conference on Data Mining, 2010.
- Kilian Weinberger, Anirban Dasgupta, John Langford, Alex Smola y Josh Attenberg, "Feature Hashing for Large Scale Multitask Learning", International Conference on Machine Learning, 2009. <https://arxiv.org/abs/0902.2206>
- Wikipedia, "Feature engineering". <https://en.wikipedia.org/wiki/Feature_engineering>
- Documentación de scikit-learn, "Preprocessing data: generating polynomial features". <https://scikit-learn.org/stable/modules/preprocessing.html#polynomial-features>
