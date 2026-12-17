---
title: Ensambles
slug: ensambles
category: ai-and-ml
kind: pattern
summary: Combina las predicciones de varios modelos entrenados para resolver el mismo problema, de modo que sus errores individuales se cancelen en parte y la predicción combinada sea más precisa y más estable que cualquiera de ellos.
aliases:
  - Aprendizaje por ensambles
  - Ensamblado de modelos
  - Comité de modelos
  - Ensembles
  - Ensemble Learning
  - Model Ensembling
  - Committee of Models
tags:
  - machine-learning
  - model-training
  - bias-variance
  - accuracy
related:
  - cascada
  - seccionamiento-y-votación
  - aprendizaje-por-transferencia
  - llm-como-juez
  - evaluación-continua-del-modelo
  - versionado-de-modelos
  - estrategia
---
# Ensambles

## Resumen

Un ensamble entrena varios modelos en la misma tarea y agrega sus salidas, promediándolas, votando o con un combinador aprendido. Como los distintos modelos cometen errores distintos, el agregado por lo general es mejor que su mejor integrante. Las tres familias clásicas son bagging (muchos modelos con datos remuestreados, para reducir la varianza), boosting (modelos entrenados en secuencia para corregir los errores de los demás, para reducir el sesgo) y stacking (un modelo de segundo nivel aprende a combinar los de primer nivel).

## También conocido como

[Aprendizaje por ensambles](https://en.wikipedia.org/wiki/Ensemble_learning) (ensemble learning), ensamblado de modelos, comité de modelos, promediado de modelos.

## Intención

Reducir el error de predicción, en especial la varianza de los modelos de alta capacidad y el sesgo de los simples, combinando varios modelos diversos en lugar de buscar uno solo que sea el mejor.

## Problema

Tu equipo de crédito predice la probabilidad de que un préstamo a una pequeña empresa caiga en impago en el plazo de un año. Existen tres modelos. Un modelo de árboles con gradient boosting sobre los datos de la solicitud es el que mejor califica en general. Una regresión logística sobre los datos de la agencia de crédito es más débil, pero es estable y está bien calibrada. Una red neuronal entrenada con historiales de transacciones es brillante con las empresas que tienen datos bancarios ricos y errática con las nuevas.

Cada modelo tiene un perfil de fallo distinto. Los árboles se sobreajustan a las peculiaridades de los solicitantes del año pasado; reentrénalos con una muestra un poco distinta y las calificaciones individuales se mueven varios puntos. La regresión logística se pierde los patrones no lineales. La red es ruidosa con los solicitantes con poco historial. Elegir «el mejor» modelo significa aceptar sus debilidades particulares, y el [dilema entre sesgo y varianza](https://en.wikipedia.org/wiki/Bias%E2%80%93variance_tradeoff) dice que ningún modelo individual está en un punto en el que todo sea gratis.

Al revisar los errores de validación, notas que los modelos a menudo se equivocan con solicitantes distintos. Cuando los árboles sobrestiman un riesgo, la regresión con frecuencia no. Ese desacuerdo es información que estás tirando al elegir uno solo.

## Contexto y fuerzas

- **Los errores tienen estructura.** El error de cada modelo se descompone en sesgo (fallos sistemáticos), varianza (sensibilidad a la muestra de entrenamiento) y ruido irreducible. Técnicas distintas atacan partes distintas.
- **La diversidad es lo que paga.** Promediar diez copias del mismo modelo no gana nada. Los integrantes deben equivocarse de forma distinta, mediante muestras de datos, características, algoritmos o inicializaciones aleatorias distintas.
- **El cómputo y la latencia se multiplican.** Cinco integrantes cuestan cinco veces el entrenamiento y, a menos que se destilen, cinco veces la inferencia.
- **Las explicaciones se hacen más difíciles.** Los reguladores y los clientes pueden exigir las razones de una decisión; un comité es más difícil de explicar que una sola tarjeta de puntuación.
- **Las operaciones también se multiplican.** Cada integrante necesita monitorización, reentrenamiento y versionado, y deben seguir siendo compatibles.
- **La calibración importa para combinar.** Promediar probabilidades solo tiene sentido si las probabilidades de cada integrante significan más o menos lo mismo.

## Solución

Entrena varios modelos que sean razonables de forma individual y diversos en conjunto, y después combina sus predicciones.

- **Bagging** ([agregación por bootstrap](https://en.wikipedia.org/wiki/Bootstrap_aggregating)): entrena cada integrante con una muestra bootstrap (tomada con reemplazo) de los datos de entrenamiento, y después promedia o vota. Esto reduce la varianza y conviene a los aprendices inestables y de alta capacidad, como los árboles profundos. Los [bosques aleatorios](https://en.wikipedia.org/wiki/Random_forest) añaden subconjuntos aleatorios de características en cada división para dar más diversidad.
- **[Boosting](https://en.wikipedia.org/wiki/Boosting_(machine_learning))**: entrena aprendices débiles en secuencia, cada uno centrado en los ejemplos que los anteriores fallaron (AdaBoost) o ajustando los errores residuales (gradient boosting). Esto reduce el sesgo. El resultado es un solo modelo aditivo, por eso los árboles con gradient boosting se sienten como un solo modelo en la práctica.
- **Stacking** (generalización apilada): entrena modelos base heterogéneos, y después entrena un metamodelo con sus predicciones fuera de pliegue para aprender cuánto confiar en cada uno, posiblemente según la entrada.
- **La media o la votación simple** entre modelos entrenados de forma independiente, incluidas varias redes profundas con semillas aleatorias distintas, es la variante más barata y a menudo es sorprendentemente efectiva.

Participantes:

- **Modelos base (integrantes)**: cada uno entrenado para resolver el problema completo.
- **Fuente de diversidad**: remuestreo, subconjuntos de características, algoritmos distintos o semillas distintas.
- **Combinador**: una regla de media, una votación o un metamodelo entrenado.
- **Fachada del ensamble**: presenta el comité a los llamadores como un solo modelo.

## Estructura

```mermaid
flowchart LR
  X[loan application] --> M1[gradient-boosted trees]
  X --> M2[logistic regression]
  X --> M3[neural network]
  M1 --> C{combiner}
  M2 --> C
  M3 --> C
  C --> Y[default probability]
  C --> U[disagreement score]
```

Cada integrante recibe la misma entrada y produce su propia predicción. El combinador las fusiona, ya sea con una regla fija o con un metamodelo entrenado con predicciones reservadas de los integrantes. Un subproducto útil es la dispersión de las salidas de los integrantes, que indica lo incierto que está el ensamble sobre esta entrada.

## Ejemplo

El servicio de calificación de abajo envuelve tres modelos de crédito existentes. Admite la media ponderada y el stacking, donde un pequeño metamodelo logístico se ajusta con predicciones reservadas. También informa del desacuerdo de los integrantes, que el flujo de préstamos usa para enviar las solicitudes inciertas a un analista de crédito.

```typescript
type LoanApplication = {
  applicantId: string;
  annualRevenue: number;
  yearsInBusiness: number;
  requestedAmount: number;
  bureauScore: number | null;
};

interface RiskModel {
  readonly name: string;
  predictDefault(app: LoanApplication): Promise<number>; // probability in [0, 1]
}

interface Combiner {
  combine(memberProbabilities: readonly number[]): number;
}

class WeightedAverage implements Combiner {
  constructor(private readonly weights: readonly number[]) {}
  combine(p: readonly number[]): number {
    const total = this.weights.reduce((a, b) => a + b, 0);
    return p.reduce((sum, v, i) => sum + v * this.weights[i], 0) / total;
  }
}

const logit = (p: number) => Math.log(Math.max(p, 1e-6) / Math.max(1 - p, 1e-6));
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

// Stacking: a logistic meta-model over member logits, fitted on held-out data.
class LogisticStacker implements Combiner {
  private constructor(private readonly coefficients: number[]) {}

  static fit(heldOut: readonly { members: number[]; defaulted: 0 | 1 }[], epochs = 500): LogisticStacker {
    const k = heldOut[0].members.length;
    const w = Array(k + 1).fill(0); // last entry is the intercept
    for (let e = 0; e < epochs; e++) {
      for (const row of heldOut) {
        const z = row.members.reduce((s, p, i) => s + w[i] * logit(p), w[k]);
        const err = sigmoid(z) - row.defaulted;
        row.members.forEach((p, i) => (w[i] -= 0.05 * (err * logit(p) + 0.01 * w[i])));
        w[k] -= 0.05 * err;
      }
    }
    return new LogisticStacker(w);
  }

  combine(p: readonly number[]): number {
    const k = p.length;
    return sigmoid(p.reduce((s, v, i) => s + this.coefficients[i] * logit(v), this.coefficients[k]));
  }
}

type EnsembleScore = {
  probability: number;
  disagreement: number; // standard deviation of member probabilities
  members: Record<string, number>;
};

class RiskEnsemble {
  constructor(
    private readonly members: readonly RiskModel[],
    private readonly combiner: Combiner,
  ) {}

  async score(app: LoanApplication): Promise<EnsembleScore> {
    const probabilities = await Promise.all(this.members.map((m) => m.predictDefault(app)));
    const mean = probabilities.reduce((a, b) => a + b, 0) / probabilities.length;
    const variance = probabilities.reduce((a, b) => a + (b - mean) ** 2, 0) / probabilities.length;
    return {
      probability: this.combiner.combine(probabilities),
      disagreement: Math.sqrt(variance),
      members: Object.fromEntries(this.members.map((m, i) => [m.name, probabilities[i]])),
    };
  }
}

// Stand-ins for deployed models, each with a different view of risk.
const trees: RiskModel = {
  name: 'gbt-application-v7',
  predictDefault: async (a) => sigmoid(-1.5 - 0.4 * a.yearsInBusiness + 2 * (a.requestedAmount / a.annualRevenue)),
};
const bureau: RiskModel = {
  name: 'logreg-bureau-v3',
  predictDefault: async (a) => (a.bureauScore === null ? 0.15 : sigmoid(4 - a.bureauScore / 150)),
};
const transactions: RiskModel = {
  name: 'nn-transactions-v12',
  predictDefault: async (a) => (a.yearsInBusiness < 1 ? 0.35 : 0.08),
};

const heldOut = [
  { members: [0.10, 0.12, 0.08], defaulted: 0 as const },
  { members: [0.62, 0.40, 0.55], defaulted: 1 as const },
  { members: [0.20, 0.05, 0.30], defaulted: 0 as const },
  { members: [0.45, 0.50, 0.70], defaulted: 1 as const },
  { members: [0.30, 0.20, 0.40], defaulted: 0 as const },
  { members: [0.25, 0.30, 0.35], defaulted: 1 as const },
];

const ensemble = new RiskEnsemble([trees, bureau, transactions], LogisticStacker.fit(heldOut));
const result = await ensemble.score({
  applicantId: 'biz-88231',
  annualRevenue: 420_000,
  yearsInBusiness: 0.5,
  requestedAmount: 150_000,
  bureauScore: null,
});

const needsUnderwriter = result.disagreement > 0.12 || result.probability > 0.3;
console.log(result, needsUnderwriter ? 'route to underwriter' : 'auto-decision');

// A simpler alternative when no held-out data is available yet.
const averaged = new RiskEnsemble([trees, bureau, transactions], new WeightedAverage([2, 1, 1]));
console.log((await averaged.score({ applicantId: 'biz-1', annualRevenue: 1_000_000, yearsInBusiness: 6, requestedAmount: 80_000, bureauScore: 720 })).probability);
```

El apilador se ajusta con predicciones que los integrantes hicieron sobre datos con los que ninguno se entrenó. Ajustarlo con predicciones del conjunto de entrenamiento le enseñaría a confiar en el integrante que más se sobreajustó. Las seis filas reservadas de aquí solo mantienen corto el ejemplo; en la práctica usas miles, por lo general de una [validación cruzada de k pliegues](https://en.wikipedia.org/wiki/Cross-validation_(statistics)). Los integrantes se ejecutan de forma concurrente mediante `Promise.all`, así que la latencia es la del integrante más lento en lugar de la suma.

## Cuándo usarlo

- Mejoras de precisión de un 1 o 2 % valen dinero real, como en crédito, fraude, anuncios y ranking de búsqueda.
- Tu mejor modelo individual tiene alta varianza: sus predicciones cambian notablemente cuando se reentrena con una muestra o semilla nueva.
- Ya tienes varios modelos decentes y distintos (por ejemplo, de equipos o fuentes de datos distintos) y debes elegir entre ellos.
- Quieres una señal barata de incertidumbre: el desacuerdo entre integrantes es un indicador práctico de que «esta entrada es inusual».
- Problemas tabulares donde los árboles con gradient boosting o los bosques aleatorios son la opción predeterminada; ya estás usando un ensamble, y ajustarlo es el trabajo principal.

## Cuándo no usarlo

- Los presupuestos de latencia o de coste no pueden absorber varios modelos por solicitud; considera la [destilación de conocimiento](https://en.wikipedia.org/wiki/Knowledge_distillation) en un solo modelo, o una [Cascada](../cascada/) que llame a los modelos caros solo cuando haga falta.
- Las decisiones se deben explicar a los reguladores o a los clientes con códigos de razón simples, y la ganancia del ensamble no justifica la carga de explicarlo.
- Los integrantes están muy correlacionados (mismos datos, mismas características, mismo algoritmo); pagas varias veces por casi la misma predicción.
- El problema está limitado por la calidad de los datos o el ruido en las etiquetas más que por la varianza del modelo; combinar modelos no arregla etiquetas equivocadas.
- Estás eligiendo un modelo distinto por entrada; eso es enrutamiento, como en el [Enrutamiento de LLM](../enrutamiento-de-llm/) o la [Cascada](../cascada/), no un ensamble, donde cada integrante responde cada pregunta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Por lo general más preciso que cualquier integrante individual | Los costes de entrenamiento y de inferencia se multiplican |
| Reduce la varianza (bagging) o el sesgo (boosting) | Más difícil de explicar y auditar |
| Predicciones más estables entre reentrenamientos | Más artefactos que versionar, monitorizar y mantener compatibles |
| El desacuerdo entre integrantes da una señal de incertidumbre | Las ganancias se encogen mucho cuando los integrantes están correlacionados |
| Permite a los equipos combinar modelos de distintas fuentes de datos | El stacking añade otro modelo que se puede sobreajustar |

La tensión central está entre la precisión y la simplicidad. Los ensambles ganan benchmarks y competiciones de forma fiable, por eso están en todas partes en el aprendizaje automático tabular. Sin embargo, cada integrante es otra cosa que puede derivar, romperse o necesitar explicación. Pregúntate cuánto de la ganancia sobrevive en producción, después de los presupuestos de latencia y el coste operativo, antes de comprometerte. A menudo un modelo de gradient boosting bien ajustado, que por dentro es un ensamble, más como mucho un compañero heterogéneo, recoge la mayor parte del beneficio.

## Notas de implementación

- **Diseña la diversidad.** Varía los datos (bootstrap, ventanas de tiempo), las características, los algoritmos y las semillas. Mide la correlación por pares de los errores de los integrantes con los datos de validación; los integrantes que coinciden en casi todo aportan poco.
- **Calibra antes de promediar.** Aplica una [calibración](https://en.wikipedia.org/wiki/Calibration_(statistics)) como el escalado de Platt o la regresión isotónica a cada integrante, o deja que un apilador aprenda la ponderación.
- **Apila solo sobre predicciones fuera de pliegue.** La filtración de las predicciones del conjunto de entrenamiento es el bug clásico del stacking.
- **Versiona el ensamble como una unidad.** Reemplazar un integrante cambia el significado de los pesos del apilador; reentrena el combinador y publica una nueva versión del ensamble con el [Versionado de modelos](../versionado-de-modelos/).
- **Degrada con elegancia.** Decide de antemano qué pasa si un integrante excede su tiempo de espera: quitarlo y renormalizar los pesos, o hacer fallar la solicitud.
- **Monitoriza a los integrantes de forma individual.** La [Evaluación continua del modelo](../evaluación-continua-del-modelo/) por integrante detecta al que derivó mientras la media del ensamble todavía parece correcta.
- **Considera la destilación** cuando importa el coste de servicio: entrena un solo modelo estudiante para que imite las salidas del ensamble.

## Usos conocidos

- Los bosques aleatorios (Breiman, 2001) y las bibliotecas de árboles con gradient boosting como XGBoost, LightGBM y CatBoost, las herramientas estándar para datos tabulares.
- La biblioteca scikit-learn proporciona `BaggingClassifier`, `RandomForestClassifier`, `GradientBoostingClassifier`, `VotingClassifier` y `StackingClassifier`.
- El Premio Netflix lo ganó en 2009 un equipo cuya solución mezclaba un gran número de modelos.
- Los benchmarks de clasificación de imágenes informan rutinariamente de resultados de ensambles de redes entrenadas con semillas o arquitecturas distintas.

## Patrones relacionados

- [Cascada](../cascada/): también usa varios modelos, pero los llama en secuencia y se detiene pronto; los ensambles llaman a todos los integrantes con cada entrada.
- [Seccionamiento y votación](../seccionamiento-y-votación/): la contraparte en los flujos de LLM, que ejecuta varias llamadas al modelo en paralelo y vota sobre el resultado.
- [LLM como juez](../llm-como-juez/): usa un modelo para evaluar la salida de otro en lugar de combinar respuestas independientes.
- [Aprendizaje por transferencia](../aprendizaje-por-transferencia/): varias variantes con ajuste fino de un mismo modelo preentrenado son una fuente común de integrantes de un ensamble.
- [Evaluación continua del modelo](../evaluación-continua-del-modelo/): monitoriza a cada integrante y la salida combinada en producción.
- [Versionado de modelos](../versionado-de-modelos/): da seguimiento a los integrantes y al combinador como una sola versión desplegable.
- [Estrategia](../estrategia/): el combinador es un objeto estrategia; la media, la votación y el stacking son intercambiables.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describe Ensembles entre los patrones de representación del problema. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Thomas G. Dietterich, «Ensemble Methods in Machine Learning», en *Multiple Classifier Systems* (MCS 2000), Lecture Notes in Computer Science 1857, Springer, 2000. <https://doi.org/10.1007/3-540-45014-9_1>
- Leo Breiman, «Bagging Predictors», *Machine Learning* 24, 1996. <https://doi.org/10.1007/BF00058655>
- Leo Breiman, «Random Forests», *Machine Learning* 45, 2001. <https://doi.org/10.1023/A:1010933404324>
- David H. Wolpert, «Stacked Generalization», *Neural Networks* 5(2), 1992. <https://doi.org/10.1016/S0893-6080(05)80023-1>
- Tianqi Chen y Carlos Guestrin, «XGBoost: A Scalable Tree Boosting System», KDD, 2016. <https://arxiv.org/abs/1603.02754>
- Geoffrey Hinton, Oriol Vinyals y Jeff Dean, «Distilling the Knowledge in a Neural Network», 2015. <https://arxiv.org/abs/1503.02531>
- Documentación de scikit-learn, «Ensembles: Gradient boosting, random forests, bagging, voting, stacking». <https://scikit-learn.org/stable/modules/ensemble.html>
- Wikipedia, «Ensemble learning». <https://en.wikipedia.org/wiki/Ensemble_learning>
