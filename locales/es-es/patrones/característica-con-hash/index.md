---
title: Característica con hash
slug: característica-con-hash
category: ai-and-ml
kind: pattern
summary: Mapea un valor categórico a una de un número fijo de cubetas con un hash determinista, para que un modelo pueda aceptar valores que nunca vio en el entrenamiento manteniendo acotado el tamaño de su entrada.
aliases:
  - Hashing de características
  - Truco del hash
  - Hashed Feature
  - Feature Hashing
  - Hashing Trick
tags:
  - machine-learning
  - feature-engineering
  - categorical-data
  - hashing
related:
  - embeddings
  - cruce-de-características
  - transformación
  - almacén-de-características
  - función-de-servicio-sin-estado
  - versionado-de-modelos
---
# Característica con hash

## Resumen

Una característica con hash reemplaza la consulta a un vocabulario por una [función hash](https://en.wikipedia.org/wiki/Hash_function): al valor categórico crudo se le aplica un hash, y el hash módulo N elige una de N cubetas. El tamaño de la entrada del modelo queda fijo en N sin importar cuántos valores distintos existan, los valores no vistos durante el entrenamiento caen de todos modos en una cubeta válida, y nunca tienes que construir ni entregar un vocabulario. El precio es que de vez en cuando valores sin relación comparten una cubeta.

## También conocido como

Hashing de características (Feature Hashing), el truco del hash (Hashing Trick). El nombre Hashed Feature viene de *Machine Learning Design Patterns* de Lakshmanan, Robinson y Munn.

## Intención

Representar [variables categóricas](https://en.wikipedia.org/wiki/Categorical_variable) de alta cardinalidad o abiertas con una codificación acotada y determinista que no necesita vocabulario y gestiona con elegancia los valores nuevos, aceptando una cantidad controlada de colisiones.

## Problema

Estás construyendo un modelo que predice el tiempo de entrega para un marketplace de comida a domicilio. Una de las entradas más predictivas es el restaurante: algunas cocinas son consistentemente rápidas, otras consistentemente lentas. Hoy hay unos 180 000 restaurantes, y cada semana se suman de 300 a 500 nuevos.

El enfoque estándar es un vocabulario: lista cada id de restaurante de los datos de entrenamiento, asígnale a cada uno un índice y codifícalo con [one-hot](https://en.wikipedia.org/wiki/One-hot). Eso se topa con tres problemas.

El vocabulario está incompleto en el momento de servir. Un modelo entrenado con la fotografía del lunes va a ver el martes restaurantes que no existían el lunes. Un vocabulario no tiene dónde ponerlos excepto en una sola ranura de «desconocido», que mete a todos los restaurantes nuevos en el mismo saco.

El vocabulario es grande y cambia constantemente. Cada reentrenamiento produce un nuevo mapeo de 180 000 entradas, que hay que entregar con el modelo y mantener sincronizado con el código de servicio. Si el lado del servicio usa el vocabulario de la semana pasada con el modelo de esta semana, el índice 4182 significa otro restaurante, y nada falla de forma ruidosa.

La entrada del modelo es enorme. Una entrada one-hot de 180 000 posiciones significa 180 000 pesos por unidad de la primera capa, la mayoría entrenados con un puñado de pedidos. Y este es el problema del [arranque en frío](https://en.wikipedia.org/wiki/Cold_start_(recommender_systems)) en miniatura: los restaurantes nuevos no tienen ningún historial.

## Contexto y fuerzas

- **La cardinalidad es alta y abierta.** Los valores nuevos llegan continuamente, y no los puedes enumerar en el momento del entrenamiento.
- **El entrenamiento y el servicio deben coincidir.** Cualquier codificación tiene que producir resultados idénticos en el pipeline de entrenamiento y en el código de servicio, posiblemente en lenguajes distintos.
- **El tamaño del modelo importa.** El ancho de la entrada determina el número de parámetros, la memoria y la cantidad de datos necesaria por parámetro.
- **Las colisiones pierden información.** Menos cubetas significa que más valores sin relación comparten una, lo que difumina su señal.
- **Los valores populares dominan.** Cuando un valor muy usado comparte cubeta con uno raro, la cubeta aprende el comportamiento del valor muy usado.

## Solución

Elige un número de cubetas N. En el momento de entrenar y de servir, calcula un hash determinista del valor crudo (idealmente una función de huella digital estable entre plataformas y versiones, no el hash predeterminado del runtime de un lenguaje), toma el módulo N y usa el resultado como el índice de la categoría. Dale ese índice al modelo como un vector one-hot, una entrada dispersa o una consulta de embedding.

Los participantes son:

- **Valor categórico crudo**: el id del restaurante, el código postal, el user agent o la palabra.
- **Función hash**: un hash rápido, determinista, bien distribuido y no criptográfico, como la huella de FarmHash, MurmurHash o [Fowler-Noll-Vo](https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function) (FNV). Opcionalmente con una sal como semilla.
- **Número de cubetas N**: un hiperparámetro, fijado a partir del número de valores distintos y de la tasa de colisiones que puedes tolerar.
- **Índice de cubeta**: la característica codificada que consume el modelo.
- **Hash de signo opcional**: para características al estilo de bolsa de palabras, un segundo hash que elige +1 o -1 para que las colisiones se cancelen de media, como en la formulación de Weinberger y sus colegas.

El hashing es fácil de confundir con dos vecinos. A diferencia de los [Embeddings](../embeddings/), el mapeo es fijo y arbitrario: los restaurantes que comparten una cubeta no tienen nada en común. Los dos se componen bien: aplica hash en N cubetas y después aprende un embedding por cubeta. Y a diferencia de un [Cruce de características](../cruce-de-características/), el hashing no crea información nueva; comprime los valores existentes. A un cruce de dos características categóricas a menudo se le aplica hash precisamente porque su cardinalidad es el producto de las de ambas.

## Estructura

```mermaid
flowchart LR
    A["restaurant_id = 'r-77120'"] --> B["fingerprint hash (FNV-1a, salted)"]
    B --> C["hash mod N (N = 50,000)"]
    C --> D[bucket 31,904]
    D --> E[One-hot, sparse input, or embedding lookup]
    E --> F[Model]
    G["new restaurant 'r-190455' (unseen)"] --> B
```

Cada valor, visto o no, sigue el mismo camino: hash, reducción módulo N, uso de la cubeta. El entrenamiento y el servicio ejecutan la misma función idéntica, así que no hay un archivo de vocabulario que mantener sincronizado. Un restaurante nuevo cae en alguna cubeta, lo que al menos le da el comportamiento medio de los restaurantes que comparten esa cubeta, y un reentrenamiento posterior incorpora sus propios pedidos.

## Ejemplo

El generador de hash usa FNV-1a de 32 bits sobre bytes UTF-8. FNV-1a es lo bastante simple para reimplementarlo de forma idéntica en el pipeline de entrenamiento en Python y en el código de servicio en TypeScript, que es la propiedad que más importa aquí. La sal permite cambiar la asignación de cubetas para una nueva versión del modelo sin cambiar el código.

```typescript
const utf8 = new TextEncoder();

/** 32-bit FNV-1a over UTF-8 bytes. Deterministic across runtimes and releases. */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (const byte of utf8.encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface HashedFeatureSpec {
  name: string;
  numBuckets: number;
  salt: string; // bump with the model version to reshuffle collisions
}

export class HashedFeature {
  constructor(readonly spec: HashedFeatureSpec) {
    if (!Number.isInteger(spec.numBuckets) || spec.numBuckets < 2) {
      throw new Error(`${spec.name}: numBuckets must be an integer >= 2`);
    }
  }

  bucket(value: string): number {
    const canonical = value.trim().toLowerCase();
    return fnv1a32(`${this.spec.salt}:${canonical}`) % this.spec.numBuckets;
  }

  /** Sparse bag of hashed tokens with a sign hash, so collisions cancel in expectation. */
  bag(tokens: readonly string[]): Map<number, number> {
    const out = new Map<number, number>();
    for (const token of tokens) {
      const index = this.bucket(token);
      const sign = fnv1a32(`sign:${this.spec.salt}:${token}`) & 1 ? 1 : -1;
      out.set(index, (out.get(index) ?? 0) + sign);
    }
    return out;
  }
}

/** Probability that a given value shares its bucket with at least one other of n values. */
export function collisionProbability(distinctValues: number, numBuckets: number): number {
  return 1 - Math.pow(1 - 1 / numBuckets, distinctValues - 1);
}
```

Aquí las características se usan en una función de servicio del tiempo de entrega. Las mismas especificaciones se exportan al pipeline de entrenamiento desde una configuración compartida, y la versión del modelo registra con qué especificaciones se entrenó.

```typescript
interface DeliveryRequest {
  restaurantId: string;
  dropoffPostalCode: string;
  orderItems: string[];
  distanceKm: number;
}

interface ModelInput {
  restaurantBucket: number;
  postalBucket: number;
  itemTokens: Map<number, number>;
  distanceKm: number;
}

declare const deliveryModel: { version: string; predictMinutes(input: ModelInput): Promise<number> };

export const FEATURE_SPECS = {
  restaurant: { name: "restaurant_id", numBuckets: 50_000, salt: "delivery-v12" },
  postal: { name: "dropoff_postal_code", numBuckets: 5_000, salt: "delivery-v12" },
  items: { name: "order_item_tokens", numBuckets: 2 ** 16, salt: "delivery-v12" },
} as const satisfies Record<string, HashedFeatureSpec>;

const restaurant = new HashedFeature(FEATURE_SPECS.restaurant);
const postal = new HashedFeature(FEATURE_SPECS.postal);
const items = new HashedFeature(FEATURE_SPECS.items);

export async function predictDeliveryMinutes(req: DeliveryRequest): Promise<number> {
  return deliveryModel.predictMinutes({
    restaurantBucket: restaurant.bucket(req.restaurantId),
    postalBucket: postal.bucket(req.dropoffPostalCode),
    itemTokens: items.bag(req.orderItems.flatMap((item) => item.toLowerCase().split(/\s+/))),
    distanceKm: req.distanceKm,
  });
}

// Sizing check during design: 180,000 restaurants into 50,000 buckets.
console.log(collisionProbability(180_000, 50_000).toFixed(3)); // about 0.973
```

La última línea es una verificación aleccionadora útil. Con 180 000 restaurantes y 50 000 cubetas, casi cada restaurante comparte su cubeta con otros, de media unos 3,6 restaurantes por cubeta. Eso todavía puede funcionar bien, porque el modelo también ve la distancia, el código postal y los artículos, y porque los restaurantes con mucho movimiento dominan sus cubetas. Pero es una concesión deliberada, y los números deberían estar en la revisión de diseño. Si la precisión por restaurante importa más, sube N, o añade una característica agregada (como la mediana histórica del tiempo de preparación del restaurante desde un [Almacén de características](../almacén-de-características/)) que lleve información por valor que el hashing no puede.

## Cuándo usarlo

- Características categóricas de alta cardinalidad donde un vocabulario sería grande y caro de mantener (ids, códigos postales, URLs, modelos de dispositivos).
- Vocabularios abiertos donde aparecen valores nuevos entre el entrenamiento y el servicio, y quieres que reciban una cubeta real en lugar de un solo «desconocido» compartido.
- Cruces de características cuya cardinalidad combinada explota, como aeropuerto de origen por aeropuerto de destino.
- Características de texto en modelos lineales, usando el truco del hash para entradas de bolsa de palabras o de n-gramas sin un diccionario.
- Situaciones donde entregar y sincronizar un archivo de vocabulario con cada modelo es un riesgo operativo.

## Cuándo no usarlo

- Características de baja cardinalidad (método de pago, día de la semana). Un vocabulario es exacto, pequeño e interpretable.
- Cuando necesitas explicar o auditar las predicciones por valor de categoría, porque una cubeta mezcla valores sin relación.
- Cuando los valores raros individuales importan mucho y las colisiones los esconderían, por ejemplo las señales de fraude atadas a un comercio específico. Usa un vocabulario con un embedding, o añade características agregadas por entidad.
- Cuando las categorías tienen una similitud significativa que quieres que el modelo aproveche. Usa [Embeddings](../embeddings/), posiblemente encima de cubetas con hash.
- Cuando la distribución de los valores está muy sesgada y tienes muy pocas cubetas: unos cuantos valores dominantes van a inundar las cubetas en las que caen.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Tamaño de entrada acotado sin importar la cardinalidad | Las colisiones fusionan valores sin relación y pierden información |
| Los valores no vistos caen en una cubeta real en el momento de servir | Las cubetas no son interpretables; no puedes revertir un hash |
| Ningún vocabulario que construir, entregar o mantener sincronizado | Los valores populares dominan sus cubetas y sesgan a los raros |
| La misma función en el entrenamiento y en el servicio, fácil de portar | El número de cubetas es otro hiperparámetro que ajustar |
| Funciona de forma natural con los cruces de características y el texto | Cambiar el hash, la sal o N invalida el modelo entrenado |

La tensión central es la compacidad contra la fidelidad. Menos cubetas encogen el modelo y ayudan a que los valores raros se apoyen en sus compañeros de cubeta, pero también mezclan señales que deberían mantenerse separadas. Más cubetas conservan el detalle pero traen de vuelta los problemas de dispersión y tamaño con los que empezaste. Trata N como un hiperparámetro, mide la calidad del modelo con algunos valores y calcula la tasa de colisiones esperada para que la decisión sea explícita. Lakshmanan y sus colegas señalan que el hashing funciona mejor combinado con características que llevan información por valor, como los agregados, que como la única representación de una entidad importante.

## Notas de implementación

- **Usa un hash de huella digital estable.** Los hashes predeterminados de los lenguajes (como el `hash` integrado de Python para cadenas, que se aleatoriza por proceso) dan resultados distintos entre ejecuciones. Usa un algoritmo documentado y pruébalo con vectores fijos en cada lenguaje.
- **Canonicaliza antes del hash.** El recorte de espacios y el paso a minúsculas deben ocurrir de forma idéntica en el entrenamiento y en el servicio, o «R-77120» y «r-77120» caen en cubetas distintas.
- **Versiona la especificación.** Guarda numBuckets, la sal y el algoritmo de hash con el modelo, mediante el [Versionado de modelos](../versionado-de-modelos/). Una discrepancia produce predicciones equivocadas, no errores.
- **Mantenlo en el grafo del modelo cuando puedas.** Frameworks como TensorFlow proporcionan capas de preprocesamiento de hashing que se ejecutan dentro del modelo exportado, que es el patrón [Transformación](../transformación/) y elimina el riesgo entre lenguajes.
- **Los hashes criptográficos no son necesarios.** Necesitas velocidad y buena distribución, no resistencia a ataques. Si las personas usuarias pueden elegir valores libremente y beneficiarse de las colisiones, usa una sal y rótala.
- **Añade características agregadas.** Los recuentos o las tasas históricas por valor crudo restauran la señal por entidad que borran las colisiones.
- **Cuida el sesgo del módulo.** Con hashes de 32 bits y números de cubetas muy por debajo de 2^32, el sesgo del módulo es despreciable; con N muy grande, usa un hash de 64 bits.
- **Prueba las colisiones de forma explícita.** Registra las cubetas más pobladas con datos reales y verifica que ninguna cubeta mezcle valores con etiquetas muy distintas.

## Usos conocidos

- Vowpal Wabbit popularizó el truco del hash para el aprendizaje en línea a gran escala sobre texto y características dispersas.
- La biblioteca scikit-learn proporciona `FeatureHasher` y `HashingVectorizer` para generar características dispersas con hash.
- TensorFlow proporciona la capa de preprocesamiento `tf.keras.layers.Hashing`, y Lakshmanan y sus colegas ilustran el patrón con un hash de huella de granja (farm fingerprint) en BigQuery.
- La biblioteca MLlib de Apache Spark proporciona los transformadores `HashingTF` y `FeatureHasher` para el mismo propósito.

## Patrones relacionados

- [Embeddings](../embeddings/): aprenden la similitud entre valores; a menudo se aplican a cubetas con hash para combinar un tamaño acotado con estructura aprendida.
- [Cruce de características](../cruce-de-características/): crea combinaciones de alta cardinalidad a las que por lo general se les aplica hash.
- [Transformación](../transformación/): pone el hashing dentro del modelo para que el entrenamiento y el servicio no puedan divergir.
- [Almacén de características](../almacén-de-características/): aporta agregados por entidad que compensan las colisiones.
- [Función de servicio sin estado](../función-de-servicio-sin-estado/): donde se ejecuta el hashing en el momento de predecir cuando no está en el grafo del modelo.
- [Versionado de modelos](../versionado-de-modelos/): ata el número de cubetas, la sal y el algoritmo de hash a un modelo específico.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 2, «Data Representation Design Patterns». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Kilian Weinberger, Anirban Dasgupta, John Langford, Alex Smola y Josh Attenberg, «Feature Hashing for Large Scale Multitask Learning», Proceedings of the 26th International Conference on Machine Learning (ICML), 2009. <https://arxiv.org/abs/0902.2206>
- Qinfeng Shi, James Petterson, Gideon Dror, John Langford, Alex Smola y S. V. N. Vishwanathan, «Hash Kernels for Structured Data», Journal of Machine Learning Research, 2009.
- Documentación de scikit-learn, «FeatureHasher». <https://scikit-learn.org/stable/modules/generated/sklearn.feature_extraction.FeatureHasher.html>
- Documentación de TensorFlow, «tf.keras.layers.Hashing». <https://www.tensorflow.org/api_docs/python/tf/keras/layers/Hashing>
- Wikipedia, «Feature hashing». <https://en.wikipedia.org/wiki/Feature_hashing>
- Wikipedia, «Fowler-Noll-Vo hash function». <https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function>
