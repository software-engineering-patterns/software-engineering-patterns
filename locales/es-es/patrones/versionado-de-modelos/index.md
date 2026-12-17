---
title: Versionado de modelos
slug: versionado-de-modelos
category: ai-and-ml
kind: pattern
summary: Trata cada modelo entrenado como una versión inmutable y numerada con su linaje registrado, y sirve las versiones lado a lado para que los clientes y los operadores puedan elegir, comparar y revertir.
aliases:
  - Endpoints de modelos versionados
  - Registro de modelos
  - Model Versioning
  - Versioned Model Endpoints
  - Model Registry
tags:
  - mlops
  - deployment
  - reproducibility
  - backward-compatibility
related:
  - pipeline-de-ml
  - evaluación-continua-del-modelo
  - función-de-servicio-sin-estado
  - versionado-de-api
  - versionado-semántico
  - lanzamiento-canario
  - puntos-de-control
  - compila-una-vez-despliega-muchas
---
# Versionado de modelos

## Resumen

El versionado de modelos le da a cada modelo entrenado un identificador inmutable, registra exactamente qué lo produjo (código, datos, características, hiperparámetros) y despliega las versiones como endpoints o alias separados y direccionables. Los clientes que dependen del comportamiento de un modelo fijan una versión; todos los demás siguen un alias móvil como `production`. Reemplazar un modelo pasa a ser una publicación que puedes comparar, preparar y revertir, en lugar de sobrescribir un archivo en un bucket.

## También conocido como

Endpoints de modelos versionados (Versioned Model Endpoints); Registro de modelos (Model Registry; en sentido estricto, el registro es el almacén que hace práctico el patrón, pero muchos equipos usan ambos nombres como sinónimos).

## Intención

Permitir que un modelo evolucione mediante reentrenamientos y rediseños sin romper las aplicaciones que consumen sus predicciones, y hacer que cualquier predicción se pueda rastrear hasta el modelo exacto, y por lo tanto hasta los datos y el código exactos, que la produjeron.

## Problema

Imagina una empresa de pagos con un modelo de calificación de fraude. El servicio de checkout llama a `POST /fraud/score` y bloquea cualquier transacción con una puntuación superior a 0,8. El equipo de analítica de riesgos lee las mismas puntuaciones en paneles, y un servicio de contracargos las usa para decidir qué disputas impugnar.

El equipo de ciencia de datos reentrena el modelo cada semana con transacciones frescas, sube el resultado a `s3://models/fraud/latest/model.onnx` y reinicia los pods de servicio. Un martes entregan un rediseño: una arquitectura nueva con probabilidades calibradas. El modelo nuevo es mejor según todas las métricas fuera de línea, pero sus puntuaciones se distribuyen de otra manera. Una puntuación de 0,8 antes significaba «el 0,5 % más arriesgado»; ahora significa «el 3 % más arriesgado». El checkout empieza a rechazar seis veces más tarjetas legítimas. Nadie cambió una línea del código del checkout, y nada cambió en el contrato de la API: la misma URL, la misma forma del JSON, el mismo número entre 0 y 1.

La revisión del incidente descubre problemas peores. El equipo no puede decir qué modelo calificó una transacción disputada específica el mes pasado, porque `latest` se ha sobrescrito cuatro veces desde entonces. No puede revertir, porque el artefacto anterior ya no existe. Tampoco puede reproducir el modelo del mes pasado, porque la consulta de entrenamiento leía de una tabla que desde entonces se actualizó. Y el gráfico de fraude mes contra mes del equipo de analítica tiene un salto que nadie puede explicar.

La causa raíz es que un modelo de [aprendizaje automático](https://en.wikipedia.org/wiki/Machine_learning) es un artefacto de publicación cuyo comportamiento forma parte de su contrato, y se estaba gestionando como un archivo de configuración mutable.

## Contexto y fuerzas

- **Los modelos cambian mucho con más frecuencia que el código de las aplicaciones.** El reentrenamiento con datos nuevos puede ocurrir a diario o cada semana, y cada ejecución produce un artefacto nuevo con un comportamiento sutilmente distinto.
- **El comportamiento es el contrato, no solo el esquema.** Dos modelos pueden compartir un esquema de entrada y salida y aun así diferir en la calibración de las puntuaciones, el conjunto de etiquetas o el significado de un umbral. Los consumidores a menudo codifican supuestos sobre ese comportamiento.
- **Los consumidores se mueven a velocidades distintas.** Un panel puede tolerar un modelo nuevo hoy; una decisión de crédito regulada puede necesitar aprobación antes de cambiar.
- **Reproducibilidad y auditoría.** Los reguladores, los clientes y tu propia depuración necesitan saber qué modelo tomó una decisión y cómo se construyó.
- **Reversión rápida.** Cuando un modelo nuevo se porta mal en producción, quieres el anterior de vuelta en segundos, no después de un reentrenamiento.
- **El coste de ejecutar muchas versiones.** Cada versión en vivo consume memoria, cómputo y atención operativa.
- **Desfase entre entrenamiento y servicio.** Un modelo solo es válido con las transformaciones de características con las que se entrenó, así que la versión del modelo y la versión del código de características deben viajar juntas.

## Solución

Trata cada modelo entrenado como un artefacto de compilación en un pipeline de [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/). Cada ejecución de entrenamiento que produce un modelo desplegable registra una versión nueva e inmutable, y la capa de servicio puede cargar varias versiones a la vez.

Los participantes son:

- **Artefacto del modelo**: el modelo serializado (pesos, grafo, preprocesamiento), guardado de forma inmutable e identificado por un hash de su contenido.
- **Registro de versión del modelo**: los metadatos de un artefacto: un número de versión, la URI y el hash del artefacto, el commit del código de entrenamiento, la fotografía del conjunto de datos, la versión del esquema de características, los hiperparámetros, las métricas de evaluación y el contrato de salida (conjunto de etiquetas, semántica de las puntuaciones). Este es el [linaje de datos](https://en.wikipedia.org/wiki/Data_lineage) del modelo.
- **Registro de modelos**: el almacén de los registros de versión, más alias o etapas con nombre (`staging`, `production`, `champion`) que apuntan a versiones específicas. Mover un alias es la forma de promover o revertir.
- **Capa de servicio**: carga una o más versiones y las expone en endpoints específicos por versión (`/fraud/v3/score`) y endpoints por alias (`/fraud/production/score`). Cada respuesta lleva la versión que la produjo.
- **Consumidores**: o fijan una versión, aceptando la responsabilidad de migrar después, o siguen un alias, aceptando que el comportamiento puede cambiar debajo de ellos dentro de una promesa de compatibilidad acordada.

La decisión clave es qué cuenta como una nueva versión *mayor*. Lakshmanan, Robinson y Munn trazan la línea más o menos aquí: un cambio que altera lo que el modelo significa para sus consumidores (un formato de salida nuevo, un conjunto de etiquetas distinto) requiere un modelo o un endpoint nuevo, mientras que una actualización que conserva el contrato, como un reentrenamiento con datos frescos, pasa a ser una versión nueva que los clientes pueden adoptar cuando estén listos. Las puntuaciones recalibradas pertenecen al lado incompatible, como muestra el incidente de arriba. Tomar prestado del [Versionado semántico](../versionado-semántico/) lo hace explícito: el número mayor sigue el contrato con los consumidores, el número menor sigue los reentrenamientos, y el registro guarda ambos.

## Estructura

```mermaid
flowchart LR
    P[ML Pipeline run] -->|register artifact + lineage| R[(Model Registry)]
    R -->|production alias: v3.4| S[Serving layer]
    R -->|staging alias: v4.0| S
    S --> V2[fraud v2.9]
    S --> V3[fraud v3.4]
    S --> V4[fraud v4.0]
    C1[Checkout: pinned v3] --> S
    C2[Dashboards: follows production] --> S
    C3[Shadow evaluator: staging] --> S
```

Una ejecución del [Pipeline de ML](../pipeline-de-ml/) entrena y evalúa un modelo y lo registra con su linaje. El registro asigna una versión y guarda los alias. La capa de servicio carga cada versión que esté fijada o tenga un alias, así que el checkout sigue llamando a la versión mayor 3 mientras los paneles siguen `production`, y un evaluador envía tráfico replicado al candidato de `staging`. La promoción es una actualización del registro, no un nuevo despliegue, y cada predicción se etiqueta con la versión que la hizo.

## Ejemplo

El TypeScript de abajo muestra el lado de la aplicación: un registro con registros de versión inmutables y alias, y un enrutador de calificación que resuelve una versión mayor fijada o un alias, invoca el modelo cargado y estampa la versión en la respuesta. El entrenamiento y el almacenamiento de artefactos quedan fuera del fragmento.

```typescript
import { createHash } from "node:crypto";

export interface ModelVersion {
  readonly name: string;            // "fraud"
  readonly major: number;           // consumer contract
  readonly minor: number;           // retrain within the contract
  readonly artifactUri: string;     // immutable location, never overwritten
  readonly artifactSha256: string;
  readonly trainingCommit: string;
  readonly datasetSnapshot: string; // for example a table snapshot id
  readonly featureSchema: string;   // must match the serving feature code
  readonly outputContract: string;  // "calibrated-probability", "raw-score", ...
  readonly metrics: Readonly<Record<string, number>>;
  readonly registeredAt: Date;
}

export type Alias = "staging" | "production";

export class ModelRegistry {
  private readonly versions = new Map<string, ModelVersion>();
  private readonly aliases = new Map<string, string>(); // "fraud:production" -> "fraud@3.4"

  register(input: Omit<ModelVersion, "minor" | "registeredAt">, artifact: Uint8Array): ModelVersion {
    const hash = createHash("sha256").update(artifact).digest("hex");
    if (hash !== input.artifactSha256) throw new Error("artifact hash does not match record");

    const sameMajor = [...this.versions.values()].filter(
      (v) => v.name === input.name && v.major === input.major,
    );
    if (sameMajor.some((v) => v.outputContract !== input.outputContract)) {
      throw new Error(`output contract changed: register as major ${input.major + 1}`);
    }
    const minor = sameMajor.reduce((max, v) => Math.max(max, v.minor + 1), 0);
    const version: ModelVersion = Object.freeze({ ...input, minor, registeredAt: new Date() });
    this.versions.set(key(version), version);
    return version;
  }

  setAlias(name: string, alias: Alias, major: number, minor: number): void {
    const target = `${name}@${major}.${minor}`;
    if (!this.versions.has(target)) throw new Error(`unknown version ${target}`);
    this.aliases.set(`${name}:${alias}`, target);
  }

  resolve(name: string, selector: Alias | { major: number }): ModelVersion {
    if (typeof selector === "string") {
      const target = this.aliases.get(`${name}:${selector}`);
      const version = target ? this.versions.get(target) : undefined;
      if (!version) throw new Error(`no ${selector} version for ${name}`);
      return version;
    }
    // A pinned major follows the latest minor inside that contract.
    const candidates = [...this.versions.values()]
      .filter((v) => v.name === name && v.major === selector.major)
      .sort((a, b) => b.minor - a.minor);
    if (candidates.length === 0) throw new Error(`no ${name} v${selector.major}`);
    return candidates[0];
  }
}

const key = (v: Pick<ModelVersion, "name" | "major" | "minor">) => `${v.name}@${v.major}.${v.minor}`;

export interface Transaction {
  id: string;
  amountCents: number;
  merchantCategory: string;
  cardAgeDays: number;
}

export interface LoadedModel {
  predict(features: Float32Array): Promise<number>;
}

export interface ScoreResponse {
  transactionId: string;
  score: number;
  modelVersion: string;  // always returned, always logged
  outputContract: string;
}

export class FraudScoringService {
  constructor(
    private readonly registry: ModelRegistry,
    private readonly loaded: Map<string, LoadedModel>, // keyed by "fraud@3.4"
    private readonly featurize: (schema: string, tx: Transaction) => Float32Array,
  ) {}

  async score(tx: Transaction, selector: Alias | { major: number }): Promise<ScoreResponse> {
    const version = this.registry.resolve("fraud", selector);
    const model = this.loaded.get(key(version));
    if (!model) throw new Error(`${key(version)} is registered but not loaded`);

    const features = this.featurize(version.featureSchema, tx); // features match the model
    const score = await model.predict(features);
    return { transactionId: tx.id, score, modelVersion: key(version), outputContract: version.outputContract };
  }
}
```

El uso en el borde HTTP mapea segmentos de la URL a selectores, así que `/fraud/v3/score` fija un contrato y `/fraud/production/score` sigue el alias:

```typescript
function parseSelector(segment: string): Alias | { major: number } {
  if (segment === "production" || segment === "staging") return segment;
  const match = /^v(\d+)$/.exec(segment);
  if (!match) throw new Error(`bad model selector "${segment}"`);
  return { major: Number(match[1]) };
}

// Checkout pins v3 because its 0.8 threshold was tuned against v3 scores.
const result = await scoring.score(transaction, parseSelector("v3"));
auditLog.write({ ...result, decidedAt: new Date().toISOString() });

// Promotion after evaluation is an alias move; rollback is the same call with the old version.
registry.setAlias("fraud", "production", 4, 0);

declare const scoring: FraudScoringService;
declare const transaction: Transaction;
declare const auditLog: { write(entry: object): void };
declare const registry: ModelRegistry;
```

Tres detalles importan. El registro se niega a registrar un contrato nuevo bajo una versión mayor existente, que es exactamente el error del incidente. El esquema de características viaja con la versión, así que siempre se aplica la transformación correcta. Y la cadena de versión va en cada respuesta y en cada registro de auditoría, así que «¿qué modelo decidió esto?» es una consulta.

## Cuándo usarlo

- Más de una aplicación consume las predicciones de un modelo, y no todas pueden migrar el mismo día.
- Los consumidores codifican supuestos sobre la semántica de las puntuaciones, como umbrales, conjuntos de etiquetas o posiciones en un ranking.
- Debes explicar o auditar decisiones pasadas: crédito, fraude, triaje médico, moderación de contenido, contratación.
- Reentrenas con regularidad y necesitas una reversión rápida cuando un modelo nuevo rinde menos en producción.
- Quieres comparar candidatos con tráfico en vivo mediante [pruebas A/B](https://en.wikipedia.org/wiki/A/B_testing), tráfico en sombra o un [Lanzamiento canario](../lanzamiento-canario/).

## Cuándo no usarlo

- Un análisis único o un modelo de notebook cuyas predicciones se consumen una sola vez y nunca se sirven.
- Un solo consumidor interno que se despliega junto con el modelo en una sola unidad de publicación; una etiqueta de versión en la compilación basta, sin endpoints en paralelo.
- Modelos que son baratos de recalcular y cuyas salidas nadie persiste ni audita, como un ranking desechable de autocompletado en un prototipo.
- Como sustituto de la monitorización. Conservar las versiones antiguas no te dice cuándo se degrada la actual; eso es la [Evaluación continua del modelo](../evaluación-continua-del-modelo/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los consumidores se actualizan a su propio ritmo | Cada versión en vivo cuesta memoria, cómputo y atención de guardia |
| La reversión es un movimiento de alias que se mide en segundos | Las versiones mayores antiguas se quedan a menos que hagas cumplir una política de deprecación |
| Cualquier predicción se puede rastrear hasta su código, sus datos y sus características | Recoger el linaje requiere disciplina en las herramientas de entrenamiento y de datos |
| Hace posible comparar modelos en sombra, en canario y con pruebas A/B | Decidir qué es «incompatible» en el comportamiento de un modelo es una cuestión de criterio |
| Apoya la auditoría y la explicación regulatoria | Los consumidores con versión fija pueden quedarse atrás en silencio en las correcciones de precisión y equidad |

La tensión central está entre la estabilidad para los consumidores y la frescura del modelo. Fijar una versión protege los umbrales y las reglas de negocio posteriores, pero también deja a los consumidores fuera de las mejoras, y un modelo de fraude obsoleto es su propio tipo de incidente. Resuélvelo con un contrato explícito: di qué puede cambiar una versión menor (precisión con datos frescos, dentro de una tolerancia de calibración documentada) y qué requiere una versión mayor nueva, publica las fechas de deprecación de las versiones mayores antiguas y dales a los consumidores un alias de staging para que puedan probar la siguiente versión mayor antes de tener que adoptarla.

## Notas de implementación

- **Nunca sobrescribas un artefacto.** Usa [almacenamiento direccionable por contenido](https://en.wikipedia.org/wiki/Content-addressable_storage) o rutas de una sola escritura, y verifica el hash al cargar.
- **Versiona el paquete completo.** Un modelo no sirve sin su preprocesamiento, sus archivos de vocabulario y sus definiciones de características. Empaquétalos juntos, o registra las versiones exactas de cada uno, idealmente desde un [Almacén de características](../almacén-de-características/).
- **Distingue las versiones del modelo de las versiones de la API.** El [Versionado de API](../versionado-de-api/) gobierna la forma de la solicitud y la respuesta. El versionado de modelos gobierna el comportamiento detrás. A menudo necesitas ambos, y una nueva versión mayor del modelo no siempre requiere una nueva versión de la API.
- **Distingue las versiones de los puntos de control.** Los [Puntos de control](../puntos-de-control/) son fotografías intermedias del entrenamiento para reanudar y seleccionar épocas; solo el que entregas pasa a ser una versión registrada.
- **Devuelve y registra la versión.** Ponla en un encabezado o en el cuerpo de la respuesta, y en cada log de predicciones, para que la monitorización pueda segmentar las métricas por versión.
- **Automatiza el registro.** Las versiones las debería registrar el [Pipeline de ML](../pipeline-de-ml/) con el linaje recogido automáticamente, nunca con subidas a mano.
- **Condiciona la promoción a la evaluación.** Mueve el alias `production` solo después de que pasen las métricas fuera de línea, las verificaciones de equidad y una fase en sombra o en canario.
- **Retira de forma deliberada.** Da seguimiento a qué consumidores llaman a cada versión mayor, avísales y descarga las versiones que nadie llama.

## Usos conocidos

- MLflow Model Registry proporciona modelos registrados con versiones, alias y linaje hasta las ejecuciones de entrenamiento.
- TensorFlow Serving carga varias versiones de un modelo y permite que los clientes pidan una versión específica o una etiquetada.
- Amazon SageMaker Model Registry agrupa las versiones de modelos en paquetes de modelos con un estado de aprobación.
- Azure Machine Learning registra modelos con números de versión automáticos y linaje hasta los trabajos y los conjuntos de datos.
- La plataforma Michelangelo de Uber guarda cada modelo entrenado con su configuración, sus datos y sus resultados de evaluación, y permite que los equipos desplieguen y comparen versiones.

## Patrones relacionados

- [Pipeline de ML](../pipeline-de-ml/): produce y registra cada versión con su linaje.
- [Evaluación continua del modelo](../evaluación-continua-del-modelo/): vigila las versiones en vivo y decide cuándo se necesita una nueva.
- [Función de servicio sin estado](../función-de-servicio-sin-estado/): la forma de servicio que hospeda los endpoints versionados.
- [Versionado de API](../versionado-de-api/): versiona la interfaz; el versionado de modelos versiona el comportamiento detrás de ella.
- [Versionado semántico](../versionado-semántico/): la convención de numeración que se toma prestada para señalar los cambios de contrato.
- [Lanzamiento canario](../lanzamiento-canario/): cómo una versión nueva se gana el alias `production` con una exposición limitada.
- [Puntos de control](../puntos-de-control/): fotografías del momento del entrenamiento, distintas de las versiones publicadas.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): la misma disciplina de inmutabilidad aplicada a los artefactos de compilación ordinarios.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 6, «Reproducibility Design Patterns», que cubre Model Versioning. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley et al., «Hidden Technical Debt in Machine Learning Systems», Advances in Neural Information Processing Systems 28 (NeurIPS), 2015. <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Danilo Sato, Arif Wider y Christoph Windheuser, «Continuous Delivery for Machine Learning», martinfowler.com, 2019. <https://martinfowler.com/articles/cd4ml.html>
- Google Cloud, «MLOps: Continuous delivery and automation pipelines in machine learning», Cloud Architecture Center. <https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning>
- Documentación de MLflow, «MLflow Model Registry». <https://mlflow.org/docs/latest/ml/model-registry/>
- Documentación de TensorFlow, «TensorFlow Serving Configuration». <https://www.tensorflow.org/tfx/serving/serving_config>
- Amazon Web Services, «Model Registration Deployment with Model Registry», Amazon SageMaker AI Developer Guide. <https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html>
- Microsoft, «MLOps model management with Azure Machine Learning», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-model-management-and-deployment>
- Tom Preston-Werner, «Semantic Versioning 2.0.0». <https://semver.org/>
- Wikipedia, «MLOps». <https://en.wikipedia.org/wiki/MLOps>
