---
title: Almacén de características
slug: almacén-de-características
category: ai-and-ml
kind: pattern
summary: Define las características de aprendizaje automático una sola vez, calcúlalas en un solo lugar y sirve los mismos valores al entrenamiento como historial correcto en el tiempo y a producción como consultas de baja latencia.
aliases:
  - Plataforma de características
  - Feature Store
  - Feature Platform
tags:
  - machine-learning
  - mlops
  - data-engineering
  - feature-engineering
related:
  - transformación
  - pipeline-de-ml
  - embeddings
  - versionado-de-modelos
  - función-de-servicio-sin-estado
  - servicio-por-lotes
  - arquitectura-lambda
  - vista-materializada
---
# Almacén de características

## Resumen

Un almacén de características es un sistema compartido que es dueño de las definiciones de las características de aprendizaje automático, las calcula y las sirve mediante dos interfaces: un almacén fuera de línea que devuelve valores históricos para construir conjuntos de entrenamiento, y un almacén en línea que devuelve los valores más recientes para predicciones en vivo en milisegundos. Como ambos leen de las mismas definiciones, el modelo ve las mismas características en el entrenamiento y en producción, y los equipos pueden reutilizar características en lugar de reconstruirlas.

## También conocido como

Plataforma de características (Feature Platform). Algunas organizaciones usan «almacén de características» solo para la capa de almacenamiento y «plataforma de características» para todo el sistema, incluidos el cómputo y el registro.

## Intención

Desacoplar la ingeniería de características del desarrollo de modelos, garantizar la consistencia entre las características con las que se entrenó un modelo y las que recibe al servir, y hacer que las características se puedan descubrir y reutilizar entre equipos y modelos.

## Problema

Una empresa de pagos opera un modelo de fraude que califica cada transacción con tarjeta antes de la autorización. Dos de sus [características](https://en.wikipedia.org/wiki/Feature_(machine_learning)) más fuertes son «número de transacciones que hizo esta tarjeta en la última hora» y «importe medio que gastó este cliente en los últimos 30 días».

La científica de datos que construyó el modelo las calculó en un notebook con SQL contra el almacén de datos. Para entregar el modelo, un ingeniero de backend las reimplementó en el servicio de autorización en TypeScript, leyendo de la base de datos de transacciones. Seis meses después, la precisión fuera de línea es excelente y la precisión en producción es mediocre. La investigación encuentra tres problemas:

- El SQL contaba las transacciones rechazadas; el servicio no. Esto es un desfase entre entrenamiento y servicio: el mismo nombre de característica, dos cálculos distintos.
- La consulta de entrenamiento calculaba «media de los últimos 30 días» usando el almacén de datos tal como estaba el día en que se ejecutó la consulta, no tal como estaba en el momento de cada transacción. Para las transacciones más antiguas, la característica incluía compras que ocurrieron *después* de ellas. El modelo aprendió de información que nunca podría tener en el momento de predecir, una forma de [filtración](https://en.wikipedia.org/wiki/Leakage_(machine_learning)).
- Mientras tanto el equipo de contracargos construyó su propio «transacciones en la última hora» con una tercera definición, y el equipo de marketing tiene una cuarta.

Cada problema es un fallo de disciplina, pero se repiten porque la arquitectura los facilita. Las características son código sin dueño, calculado dos veces en dos lenguajes, contra dos fuentes de datos, sin una noción compartida del tiempo.

## Contexto y fuerzas

- **El entrenamiento y el servicio necesitan patrones de acceso distintos.** El entrenamiento quiere meses de historial para millones de entidades en bloque; el servicio quiere un puñado de valores actuales para una entidad en unos cuantos milisegundos.
- **La corrección en el tiempo importa.** Cada ejemplo de entrenamiento debe ver los valores de las características tal como estaban en su propio momento, o las métricas fuera de línea mienten.
- **Las características son caras de construir y valiosas de compartir.** Un buen agregado requiere un esfuerzo real; reconstruirlo en cada equipo desperdicia ese esfuerzo y multiplica las definiciones.
- **La frescura varía.** Algunas características cambian cada hora (velocidad de gasto), otras a diario (antigüedad de la cuenta), otras en tiempo real (transacciones en el último minuto).
- **Las plataformas cuestan.** Un almacén de características es infraestructura con necesidades de almacenamiento, pipelines y guardias. Los equipos pequeños pueden no recuperar la inversión.

## Solución

Haz de la definición de la característica la unidad de trabajo. Una definición de característica nombra una entidad (tarjeta, cliente, comercio), un cálculo, un requisito de frescura y un tiempo de vida. La plataforma ejecuta el cálculo y escribe los resultados con marcas de tiempo en un almacén fuera de línea. Un trabajo de materialización copia el valor más reciente por entidad a un almacén en línea. Los trabajos de entrenamiento piden las características mediante una unión en un punto en el tiempo; el código de servicio las pide por la clave de la entidad.

Los participantes son:

- **Registro de características**: el catálogo de definiciones de características, dueños, entidades, esquemas y linaje. Es como los equipos descubren y reutilizan las características.
- **Motor de transformación**: trabajos por lotes, procesadores de flujos o funciones bajo demanda que calculan los valores de las características a partir de los datos crudos.
- **Almacén fuera de línea**: un almacén columnar o de tipo data warehouse de valores de características con marca de tiempo, usado para el entrenamiento y la calificación por lotes.
- **Almacén en línea**: un almacén clave-valor de baja latencia que guarda el valor más reciente por entidad y característica, usado para la inferencia en tiempo real.
- **Unión en un punto en el tiempo**: la operación de recuperación que, para cada fila de entrenamiento con una clave de entidad y una marca de tiempo del evento, devuelve el valor más reciente de la característica cuya marca de tiempo es igual o anterior al evento y está dentro del tiempo de vida.
- **Materialización**: el proceso que mantiene el almacén en línea sincronizado con el almacén fuera de línea o con el flujo.

El almacén de características es un pariente cercano del patrón [Transformación](../transformación/). La transformación mantiene idéntico el preprocesamiento empaquetándolo con el modelo. Un almacén de características mantiene idénticas las características calculándolas una sola vez fuera de cualquier modelo y sirviéndolas a muchos modelos. Muchos sistemas usan ambos: agregados compartidos del almacén, y el escalado y la codificación específicos del modelo en su propia transformación.

## Estructura

```mermaid
flowchart LR
    R[(Raw events and tables)] --> T[Transformation engine<br/>batch and streaming]
    REG[Feature registry] -.definitions.-> T
    T --> OFF[(Offline store<br/>timestamped history)]
    T --> ON[(Online store<br/>latest values)]
    OFF -- materialize --> ON
    OFF -- point-in-time join --> TR[Training job]
    TR --> M[Model]
    ON -- lookup by entity key --> S[Serving function]
    M --> S
```

Las definiciones de características del registro impulsan el motor de transformación, que escribe valores con marca de tiempo en el almacén fuera de línea y valores actuales en el almacén en línea (directamente desde los flujos, o por materialización desde el almacén fuera de línea). El entrenamiento lee el historial mediante uniones en un punto en el tiempo, así que cada ejemplo ve el mundo como era. El servicio lee los valores más recientes por clave. Ambos caminos comparten las definiciones, así que el mismo nombre siempre significa el mismo cálculo. La división entre un camino por lotes y un camino de streaming hace eco de la [Arquitectura lambda](../arquitectura-lambda/).

## Ejemplo

El ejemplo muestra el lado de la aplicación de un pequeño almacén de características para el modelo de fraude: definiciones de características tipadas, una unión en un punto en el tiempo sobre el historial fuera de línea, un paso de materialización y una consulta en línea usada durante la autorización. En producción el almacén fuera de línea sería una tabla de un data warehouse o un lakehouse, el almacén en línea una base de datos clave-valor, y las transformaciones trabajos de Spark, SQL o de flujos.

```typescript
export type EntityKey = string;

export interface FeatureDefinition {
  name: string;           // e.g. "card.txn_count_1h"
  entity: "card" | "customer" | "merchant";
  ttlMs: number;          // older values are treated as missing
  defaultValue: number;
  owner: string;
  description: string;
}

export interface FeatureRow {
  feature: string;
  entity: EntityKey;
  eventTime: number;      // when the value became true
  value: number;
}

export class FeatureRegistry {
  private readonly defs = new Map<string, FeatureDefinition>();

  register(def: FeatureDefinition): void {
    if (this.defs.has(def.name)) throw new Error(`Feature ${def.name} already registered`);
    this.defs.set(def.name, def);
  }

  get(name: string): FeatureDefinition {
    const def = this.defs.get(name);
    if (!def) throw new Error(`Unknown feature ${name}`);
    return def;
  }
}

export class OfflineStore {
  private readonly history = new Map<string, FeatureRow[]>(); // key: feature|entity, sorted by eventTime

  constructor(private readonly registry: FeatureRegistry) {}

  append(rows: FeatureRow[]): void {
    for (const row of rows) {
      const key = `${row.feature}|${row.entity}`;
      const list = this.history.get(key) ?? [];
      list.push(row);
      list.sort((a, b) => a.eventTime - b.eventTime);
      this.history.set(key, list);
    }
  }

  /** Latest value at or before asOf and within TTL: never a value from the future. */
  valueAsOf(feature: string, entity: EntityKey, asOf: number): number {
    const def = this.registry.get(feature);
    const list = this.history.get(`${feature}|${entity}`) ?? [];
    let lo = 0, hi = list.length - 1, found: FeatureRow | undefined;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].eventTime <= asOf) { found = list[mid]; lo = mid + 1; } else hi = mid - 1;
    }
    return found && asOf - found.eventTime <= def.ttlMs ? found.value : def.defaultValue;
  }

  pointInTimeJoin<T extends { entity: EntityKey; timestamp: number }>(
    labels: T[],
    features: string[],
  ): (T & Record<string, number>)[] {
    return labels.map((row) => {
      const values: Record<string, number> = {};
      for (const f of features) values[f] = this.valueAsOf(f, row.entity, row.timestamp);
      return { ...row, ...values };
    });
  }

  latest(feature: string): FeatureRow[] {
    return [...this.history.entries()]
      .filter(([key]) => key.startsWith(`${feature}|`))
      .map(([, rows]) => rows[rows.length - 1]);
  }
}

export interface OnlineStore {
  put(feature: string, entity: EntityKey, value: number, eventTime: number): Promise<void>;
  getMany(features: string[], entity: EntityKey): Promise<Map<string, { value: number; eventTime: number }>>;
}

export async function materialize(offline: OfflineStore, online: OnlineStore, features: string[]): Promise<void> {
  for (const feature of features) {
    for (const row of offline.latest(feature)) {
      await online.put(feature, row.entity, row.value, row.eventTime);
    }
  }
}
```

El entrenamiento y el servicio usan entonces los mismos nombres de características, por los dos caminos distintos.

```typescript
declare const registry: FeatureRegistry;
declare const offline: OfflineStore;
declare const online: OnlineStore;
declare const fraudModel: { score(features: Record<string, number>): number };

const HOUR = 3_600_000;
registry.register({
  name: "card.txn_count_1h", entity: "card", ttlMs: 2 * HOUR, defaultValue: 0,
  owner: "risk-features", description: "Authorized and declined transactions on the card in the last hour",
});
registry.register({
  name: "card.avg_amount_30d", entity: "card", ttlMs: 48 * HOUR, defaultValue: 0,
  owner: "risk-features", description: "Mean authorized amount in USD over the trailing 30 days",
});

const FRAUD_FEATURES = ["card.txn_count_1h", "card.avg_amount_30d"];

// Training: each labeled transaction sees features as of its own timestamp.
interface LabeledTxn { entity: string; timestamp: number; amount: number; isFraud: boolean }
export function buildTrainingSet(labels: LabeledTxn[]) {
  return offline.pointInTimeJoin(labels, FRAUD_FEATURES);
}

// Serving: the authorization path reads the latest values by card id.
export async function scoreAuthorization(cardId: string, amount: number, now = Date.now()): Promise<number> {
  const stored = await online.getMany(FRAUD_FEATURES, cardId);
  const features: Record<string, number> = { amount };
  for (const name of FRAUD_FEATURES) {
    const def = registry.get(name);
    const hit = stored.get(name);
    features[name] = hit && now - hit.eventTime <= def.ttlMs ? hit.value : def.defaultValue;
  }
  return fraudModel.score(features);
}
```

Fíjate en que el TTL y el valor predeterminado vienen del registro en ambos caminos. Si un flujo se retrasa y un valor queda obsoleto, el servicio recurre al mismo valor predeterminado que usó el entrenamiento para el historial faltante, en lugar de darle en silencio al modelo un número antiguo.

## Cuándo usarlo

- Varios modelos o equipos necesitan características que se solapan, como agregados de clientes, comercios o productos.
- Los modelos hacen predicciones en tiempo real a partir de características que son caras de calcular en el camino de la solicitud (recuentos móviles, medias de ventanas largas, embeddings).
- Viste, o temes, un desfase entre entrenamiento y servicio por lógica de características duplicada.
- Los datos de entrenamiento necesitan corrección en el tiempo porque las etiquetas llegan mucho después de los eventos (fraude, abandono, riesgo crediticio).
- Necesitas gobernanza: linaje, propiedad y control de acceso para las características construidas con datos sensibles.

## Cuándo no usarlo

- Un solo modelo con unas cuantas características calculadas a partir de la propia solicitud. Empaqueta la lógica con el modelo usando [Transformación](../transformación/).
- Calificación solo por lotes donde el entrenamiento y la calificación ejecutan el mismo SQL en el mismo data warehouse. Una consulta bien probada y el [Servicio por lotes](../servicio-por-lotes/) bastan.
- La experimentación inicial, cuando todavía no sabes qué características importan. Formaliza después, una vez que las características se estabilicen.
- Un equipo pequeño sin la capacidad de operar otra plataforma con estado. Una oferta gestionada o tablas simples con convenciones claras pueden servir mejor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una definición por característica, usada en el entrenamiento y en el servicio | Una plataforma considerable que construir o comprar, y que operar |
| Las uniones en un punto en el tiempo evitan la filtración en los datos de entrenamiento | Las características de streaming añaden complejidad y modos de fallo |
| Acceso de baja latencia a las características para la inferencia en línea | El almacén en línea añade coste y otra dependencia en el camino de la solicitud |
| Las características pasan a ser descubribles y reutilizables | Las características compartidas necesitan propiedad y gestión de cambios, o el cambio de un equipo rompe el modelo de otro |
| Linaje y monitorización de la frescura y la deriva de las características | Puede fomentar la proliferación de características si nada se retira |

La tensión central es la consistencia compartida contra la autonomía y la velocidad de los equipos. Centralizar las características elimina la lógica duplicada y el desfase, pero cada característica compartida se convierte en una interfaz de la que dependen otros equipos, lo que frena el cambio. Trata las características como APIs públicas: versiónalas, dales dueños, depréciales de forma deliberada y deja que los equipos mantengan privadas las características experimentales hasta que valga la pena compartirlas.

## Notas de implementación

- **Guarda el tiempo del evento, no el tiempo de procesamiento.** Las uniones en un punto en el tiempo solo funcionan si cada valor trae el momento en que pasó a ser cierto.
- **Usa TTLs.** Un valor más antiguo que su TTL debería tratarse como faltante, tanto en el entrenamiento como en el servicio.
- **Versiona las definiciones.** Cambiar un cálculo crea una nueva versión de la característica; los modelos antiguos siguen leyendo la antigua hasta que se reentrenen.
- **Rellena con cuidado.** Cuando añades una característica, calcula el historial para la ventana de entrenamiento. Ten presente que los valores rellenados no deben usar datos que llegaron después del momento del evento que dicen representar.
- **Monitoriza la frescura y el desfase.** Alerta cuando la materialización se retrase, y compara las distribuciones de las características en línea con las distribuciones de entrenamiento para detectar la deriva.
- **Registra las características servidas.** Registrar las características exactas usadas en cada predicción te da datos de entrenamiento libres de desfase para el siguiente modelo.
- **Mantén separadas las características bajo demanda.** Los valores que dependen de la propia solicitud (el importe de la transacción) se calculan en el momento de la solicitud; solo los agregados precalculados pertenecen al almacén.
- **Los embeddings también encajan.** Los [Embeddings](../embeddings/) precalculados de personas usuarias y de elementos son un tipo común de característica.

## Usos conocidos

- La plataforma Michelangelo de Uber, descrita en 2017, incluía un almacén de características centralizado en el que los equipos crean y comparten características canónicas, con datos fuera de línea en un data lake de HDFS consultado mediante Spark y Hive, y características en línea precalculadas guardadas en Cassandra.
- Feast es un almacén de características de código abierto con almacenes fuera de línea y en línea, un registro y uniones en un punto en el tiempo.
- Las principales plataformas de aprendizaje automático en la nube, incluidas Google Vertex AI, Amazon SageMaker y Databricks, ofrecen almacenes de características gestionados.
- Tecton ofrece una plataforma comercial de características fundada por integrantes del equipo de Michelangelo.

## Patrones relacionados

- [Transformación](../transformación/): mantiene consistente el preprocesamiento empaquetándolo con el modelo; el almacén de características lo hace compartiendo características calculadas entre modelos.
- [Pipeline de ML](../pipeline-de-ml/): orquesta los trabajos de entrenamiento que leen del almacén fuera de línea.
- [Embeddings](../embeddings/): un tipo común de característica guardada.
- [Versionado de modelos](../versionado-de-modelos/): los modelos deben estar atados a las versiones de las características con las que se entrenaron.
- [Función de servicio sin estado](../función-de-servicio-sin-estado/): el camino de predicción en línea que lee del almacén en línea.
- [Servicio por lotes](../servicio-por-lotes/): lee el almacén fuera de línea para la calificación en bloque.
- [Arquitectura lambda](../arquitectura-lambda/): la forma de lotes más streaming que siguen muchos pipelines de características.
- [Vista materializada](../vista-materializada/): el almacén en línea es en efecto una vista materializada de los valores más recientes de las características.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 6, «Reproducibility Design Patterns». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Jeremy Hermann y Mike Del Balso, «Meet Michelangelo: Uber's Machine Learning Platform», blog de Uber Engineering, 2017. <https://www.uber.com/blog/michelangelo-machine-learning-platform/>
- D. Sculley et al., «Hidden Technical Debt in Machine Learning Systems», Advances in Neural Information Processing Systems 28 (NeurIPS 2015). <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022.
- Documentación de Feast. <https://docs.feast.dev/>
- Documentación de Feast, «Point-in-time joins». <https://docs.feast.dev/getting-started/concepts/point-in-time-joins>
- Wikipedia, «Leakage (machine learning)». <https://en.wikipedia.org/wiki/Leakage_(machine_learning)>
