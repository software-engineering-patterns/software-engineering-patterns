---
title: Pruebas A/B
slug: pruebas-a-b
category: devops
kind: pattern
summary: Asigna al azar a las personas usuarias a la experiencia actual o a una variante, mide para cada grupo una métrica elegida de antemano y usa la estadística para decidir si la variante de verdad causó una mejora.
aliases:
  - Experimento controlado en línea
  - Pruebas divididas
  - Pruebas por cubetas
  - A/B Testing
  - Online Controlled Experiment
  - Split Testing
  - Bucket Testing
tags:
  - experimentation
  - product-analytics
  - statistics
  - release-engineering
related:
  - interruptor-de-funcionalidades
  - lanzamiento-canario
  - lanzamiento-oscuro
  - métricas-de-aplicación
  - entrega-continua
  - objetivo-de-nivel-de-servicio
  - despliegue-azul-verde
---
# Pruebas A/B

## Resumen

Una prueba A/B, o experimento controlado en línea, divide al azar a las personas usuarias en un grupo de control que conserva la experiencia actual y uno o más grupos de tratamiento que reciben un cambio. Todo lo demás se queda igual, así que una diferencia en la métrica que elegiste por adelantado se puede atribuir al cambio, una vez que la estadística te dice que es mayor que el azar. Convierte las discusiones de producto ("a las personas usuarias les va a encantar el checkout nuevo") en mediciones.

## También conocido como

Experimento controlado en línea (Online Controlled Experiment, el término que prefieren Kohavi, Tang y Xu), pruebas divididas (Split Testing), pruebas por cubetas (Bucket Testing). Una prueba con varios tratamientos es una prueba A/B/n; una que varía varios factores a la vez es una [prueba multivariante](https://en.wikipedia.org/wiki/Multivariate_testing_in_marketing).

## Intención

Establecer si un cambio causa un mejor resultado para las personas usuarias o para el negocio, aplicando al software en vivo la lógica de un [ensayo controlado aleatorizado](https://en.wikipedia.org/wiki/Randomized_controlled_trial), y tomar las decisiones de entrega con base en esa evidencia.

## Problema

Una agencia de viajes en línea rediseña su página de reservación de hoteles: fotos más grandes, un botón "Reservar" fijo y menos cajas de ventas adicionales. Quienes diseñaron están seguros. La semana después del lanzamiento, las reservaciones suben 3 por ciento, y el equipo lo celebra. Luego alguien señala que la semana después del lanzamiento también fue el inicio de las vacaciones escolares, que un competidor tuvo una caída el miércoles y que marketing duplicó su presupuesto de anuncios en buscadores. ¿El rediseño fue responsable del 3 por ciento? ¿Ayudó en algo? Quizá las reservaciones habrían subido 6 por ciento sin él.

Las comparaciones de antes y después no pueden responder estas preguntas, porque todo lo demás también cambia con el tiempo. La intuición no es mejor: la experiencia publicada de los grandes programas de experimentación en Microsoft, Google y otros es que la mayoría de las ideas no mejoran las métricas para las que se diseñaron, y algunas las empeoran. Sin una comparación controlada, los equipos entregan esas ideas y les atribuyen lo que sea que trajo el calendario.

## Contexto y fuerzas

- **Correlación no es causalidad.** La estacionalidad, el marketing, las caídas y las noticias mueven las métricas; solo la aleatorización separa el efecto de tu cambio.
- **Los efectos son pequeños.** Las mejoras reales a menudo son una fracción de un por ciento, así que detectarlas necesita muchas personas usuarias y una estadística cuidadosa.
- **El tiempo cuesta dinero.** Cada día que corre un experimento, la mitad de las personas usuarias puede estar recibiendo la peor experiencia, y el equipo espera una respuesta.
- **Muchas métricas te tientan.** Revisa cincuenta métricas y unas cuantas se verán significativas por azar (el [problema de las comparaciones múltiples](https://en.wikipedia.org/wiki/Multiple_comparisons_problem)).
- **Las personas usuarias deben tener una experiencia consistente.** Una persona usuaria que ve el checkout viejo en una visita y el nuevo en la siguiente se confunde, y sus datos quedan contaminados.
- **Los efectos a corto y a largo plazo difieren.** Un cambio puede ganar en clics esta semana y perder en retención este trimestre; la novedad se desgasta.

## Solución

Construye una capacidad de experimentación con cuatro partes, y pasa por ella cada cambio de producto importante.

1. **Asignación.** Asigna de forma determinista a cada persona usuaria a una variante haciendo hash de un identificador estable con una sal específica del experimento, para que la asignación sea aleatoria entre personas usuarias, estable para cada una e independiente entre experimentos.
2. **Exposición.** Sirve la variante mediante un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) (un "interruptor de experimento" en los términos de Pete Hodgson) y registra un evento de exposición en el momento en que la persona usuaria de verdad se topa con la diferencia, no solo cuando se le asigna.
3. **Medición.** Une las exposiciones con los eventos de resultado y calcula, por variante, el Criterio de Evaluación General (OEC, por sus siglas en inglés): la métrica, elegida antes de que empiece el experimento, que define el éxito. Agrega métricas de protección (latencia, errores, ingresos, bajas de suscripción) que no deben empeorar.
4. **Análisis.** Corre una [prueba de hipótesis estadística](https://en.wikipedia.org/wiki/Statistical_hypothesis_test) que compare el tratamiento con el control, después de verificar primero que la división misma esté sana, y luego decide: entregar, iterar o abandonar.

Los participantes son la **definición del experimento** (variantes, asignación del tráfico, OEC, métricas de protección, tamaño de muestra), el **servicio de asignación**, la **implementación de la variante**, el **pipeline de eventos** y el **motor de análisis**.

En qué se distingue de sus vecinos:

- Un **[Lanzamiento canario](../lanzamiento-canario/)** también divide el tráfico, pero hace una pregunta operativa ("¿el build nuevo está tan sano como el viejo?"), corre de minutos a horas y compara métricas técnicas con umbrales holgados. Una prueba A/B hace una pregunta de producto, corre días o semanas y necesita una prueba con la potencia adecuada.
- Un **[Interruptor de funcionalidades](../interruptor-de-funcionalidades/)** es el mecanismo para servir variantes. Encender una funcionalidad para el 50 por ciento de las personas usuarias no es un experimento hasta que agregas una asignación aleatoria y estable, el registro de exposiciones y un análisis registrado de antemano.
- Un **[Lanzamiento oscuro](../lanzamiento-oscuro/)** esconde por completo los resultados de las personas usuarias, así que puede medir el comportamiento del sistema pero nunca el de las personas usuarias.
- Un **[bandido multibrazo](https://en.wikipedia.org/wiki/Multi-armed_bandit)** mueve el tráfico hacia la variante ganadora mientras corre la prueba. Eso reduce el costo de explorar pero hace más difícil una inferencia limpia; encaja mejor con decisiones de vida corta como los titulares que con las decisiones de producto.

## Estructura

```mermaid
flowchart LR
    User[User] --> Assign[Assignment: hash of user ID and salt]
    Assign -- control --> A[Current experience]
    Assign -- treatment --> B[Variant]
    A --> Exposure[Exposure events]
    B --> Exposure
    A --> Outcomes[Outcome events]
    B --> Outcomes
    Exposure --> Analysis[Analysis: SRM check, OEC, guardrails]
    Outcomes --> Analysis
    Analysis --> Decision{Ship, iterate, or abandon}
```

Llega una persona usuaria y se le asigna por hash a una cubeta, que corresponde al control o al tratamiento. La aplicación dibuja la experiencia correspondiente y registra una exposición. Los eventos de resultado (reservaciones, clics, ingresos) fluyen por el mismo pipeline. El análisis une ambas cosas, verifica que los grupos tengan los tamaños esperados, calcula el OEC y las métricas de protección de cada grupo y reporta los tamaños del efecto con intervalos de confianza y valores p.

## Ejemplo

La asignación usa el [hash FNV-1a](https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function) del ID de la persona usuaria y de la sal del experimento para poner a cada persona en una de 10,000 cubetas. Usar cubetas en lugar de una división directa te permite correr un experimento sobre el 20 por ciento del tráfico y después ampliarlo sin reacomodar a nadie que ya esté asignado.

```typescript
export interface Experiment {
  key: string;                 // also the salt, so experiments are independent
  trafficPercent: number;      // share of all users in the experiment at all
  variants: Array<{ name: string; weight: number }>; // weights sum to 100
}

const BUCKETS = 10_000;

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function assign(experiment: Experiment, userId: string): string | null {
  const bucket = fnv1a(`${experiment.key}:${userId}`) % BUCKETS;
  const inExperiment = bucket < (experiment.trafficPercent / 100) * BUCKETS;
  if (!inExperiment) return null; // user sees the default and is not analyzed

  // Re-hash for the variant split so traffic changes do not move users between variants.
  const point = (fnv1a(`${experiment.key}:variant:${userId}`) % BUCKETS) / BUCKETS * 100;
  let cumulative = 0;
  for (const variant of experiment.variants) {
    cumulative += variant.weight;
    if (point < cumulative) return variant.name;
  }
  return experiment.variants[experiment.variants.length - 1].name;
}
```

En la página de reservación, la variante se elige y la exposición se registra solo cuando de verdad se dibuja la página que difiere.

```typescript
declare function track(event: string, props: Record<string, string | number>): void;
declare function renderClassicHotelPage(hotelId: string): string;
declare function renderRedesignedHotelPage(hotelId: string): string;

const hotelPageRedesign: Experiment = {
  key: "hotel-page-redesign-2026-11",
  trafficPercent: 100,
  variants: [
    { name: "control", weight: 50 },
    { name: "treatment", weight: 50 },
  ],
};

export function renderHotelPage(userId: string, hotelId: string): string {
  const variant = assign(hotelPageRedesign, userId) ?? "control";
  track("experiment_exposure", { experiment: hotelPageRedesign.key, variant, userId });
  return variant === "treatment" ? renderRedesignedHotelPage(hotelId) : renderClassicHotelPage(hotelId);
}
```

El análisis primero busca un [desajuste en la proporción de la muestra](https://en.wikipedia.org/wiki/Sample_ratio_mismatch) (SRM): si una división 50/50 produjo 50,000 y 48,500 personas usuarias, algo está roto (una redirección que pierde personas usuarias, un filtro de bots, una caída en una variante) y no se puede confiar en ningún otro resultado. Luego corre una [prueba z de dos proporciones](https://en.wikipedia.org/wiki/Two-proportion_Z-test) sobre la tasa de conversión.

```typescript
interface GroupResult { users: number; conversions: number }

// Standard normal CDF via the Abramowitz and Stegun approximation of erf (error below 1.5e-7).
function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

function twoSidedP(z: number): number {
  return 2 * (1 - normalCdf(Math.abs(z)));
}

export function sampleRatioMismatchP(control: number, treatment: number, expectedShare = 0.5): number {
  const total = control + treatment;
  const expectedControl = total * expectedShare;
  const expectedTreatment = total - expectedControl;
  const chiSquare =
    (control - expectedControl) ** 2 / expectedControl + (treatment - expectedTreatment) ** 2 / expectedTreatment;
  return twoSidedP(Math.sqrt(chiSquare)); // chi-square with 1 degree of freedom
}

export interface Analysis {
  srmP: number;
  controlRate: number;
  treatmentRate: number;
  relativeLift: number;
  pValue: number;
  ci95: [number, number]; // absolute difference in rates
  verdict: "invalid: sample ratio mismatch" | "significant" | "not significant";
}

export function analyzeConversion(control: GroupResult, treatment: GroupResult, alpha = 0.05): Analysis {
  const srmP = sampleRatioMismatchP(control.users, treatment.users);
  const p1 = control.conversions / control.users;
  const p2 = treatment.conversions / treatment.users;
  const pooled = (control.conversions + treatment.conversions) / (control.users + treatment.users);
  const sePooled = Math.sqrt(pooled * (1 - pooled) * (1 / control.users + 1 / treatment.users));
  const z = (p2 - p1) / sePooled;
  const se = Math.sqrt((p1 * (1 - p1)) / control.users + (p2 * (1 - p2)) / treatment.users);
  const diff = p2 - p1;

  return {
    srmP,
    controlRate: p1,
    treatmentRate: p2,
    relativeLift: diff / p1,
    pValue: twoSidedP(z),
    ci95: [diff - 1.96 * se, diff + 1.96 * se],
    verdict: srmP < 0.001 ? "invalid: sample ratio mismatch" : twoSidedP(z) < alpha ? "significant" : "not significant",
  };
}

// Usage after the planned two weeks, never earlier
const result = analyzeConversion(
  { users: 412_388, conversions: 16_908 },  // control: 4.10%
  { users: 411_920, conversions: 17_507 },  // treatment: 4.25%
);
console.log(result.verdict, (result.relativeLift * 100).toFixed(2) + "% lift", result.pValue.toFixed(4));
```

Con estos números el aumento es de alrededor de 3.7 por ciento relativo y el valor p está muy por debajo de 0.05, así que muy probablemente el rediseño ayudó. Las plataformas reales agregan reducción de varianza (como CUPED, que usa datos previos al experimento), métricas de razón con el método delta y correcciones por correr muchas pruebas, pero la forma es la misma.

## Cuándo usarlo

- Estás haciendo un cambio de producto cuyo valor es incierto y medible: un layout nuevo, un algoritmo de ordenamiento, la forma de mostrar los precios, un flujo de incorporación o un modelo de recomendaciones.
- Tienes suficiente tráfico para detectar en un tiempo razonable el tamaño de efecto que te importa; haz primero un cálculo de [potencia estadística](https://en.wikipedia.org/wiki/Statistical_power).
- El resultado se puede medir dentro de la duración del experimento, o mediante un indicador de corto plazo confiable.
- La gente no se pone de acuerdo sobre si un cambio es bueno, y quieres que decidan los datos y no la opinión de la persona mejor pagada.
- Quieres atrapar daños no intencionales, como una funcionalidad que mejora los clics pero hace más lenta la página o baja los ingresos.

## Cuándo no usarlo

- Para la seguridad operativa de las entregas. Para revisar si un build nuevo está sano, usa un [Lanzamiento canario](../lanzamiento-canario/); sus umbrales y su escala de tiempo encajan con esa pregunta.
- Cuando el tráfico es demasiado bajo para alcanzar significancia en semanas. Una herramienta B2B con 400 clientes no puede detectar un efecto del 2 por ciento; usa investigación cualitativa, o prueba solo cambios grandes.
- Cuando las personas usuarias de distintos grupos se afectan entre sí: los marketplaces, las redes sociales y el inventario compartido violan el supuesto de independencia. Usa en su lugar diseños por clústeres o por alternancia (switchback).
- Para los cambios legales, de seguridad o éticos que debes hacer de todos modos, o para las experiencias que sería injusto negar, como las correcciones de accesibilidad.
- Cuando el efecto solo aparece a lo largo de meses (retención, marca) y no existe un indicador confiable de corto plazo.
- Cuando el cambio no se puede revertir para el grupo de tratamiento, como un correo de una sola vez o un compromiso de precio, a menos que lo aceptes.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Establece causalidad, no correlación | Necesita tráfico y tiempo considerables para detectar efectos pequeños |
| Atrapa las ideas que perjudican, que son comunes | Es fácil hacerlo mal: espiar resultados, SRM, muchas métricas, mala aleatorización |
| Cuantifica el tamaño del efecto, con su incertidumbre | Algunas personas usuarias reciben la peor experiencia durante la prueba |
| Resuelve los debates con evidencia | Optimiza lo que mides; las métricas mal elegidas te desvían |
| Las métricas de protección detectan los efectos secundarios en el rendimiento y los ingresos | La infraestructura, los pipelines y la experiencia son una inversión real |

La tensión central está entre la velocidad y la confiabilidad. Los equipos quieren respuestas esta semana; los efectos pequeños necesitan semanas de datos, y cada atajo (detenerse cuando el valor p baja por primera vez de 0.05, agregar métricas a posteriori, ignorar un SRM) convierte en silencio la prueba en un volado que parece ciencia. Decide el OEC, el tamaño de muestra y la duración antes de empezar, automatiza las verificaciones de validez y trata con sospecha los resultados sorprendentes: la ley de Twyman, como la formulan Kohavi y sus colegas, dice que cualquier cifra que se ve interesante o distinta por lo general está mal.

## Notas de implementación

- **No espíes los resultados.** Revisar la significancia cada día y detenerse en el primer buen resultado infla de forma dramática los falsos positivos. Fija la duración por adelantado o usa métodos de pruebas secuenciales diseñados para el monitoreo continuo.
- **Corre semanas completas.** El comportamiento difiere según el día de la semana; una prueba que corre de lunes a jueves está sesgada.
- **Corre una prueba A/A.** Divide a las personas usuarias en dos grupos idénticos. Si tu pipeline encuentra ahí diferencias significativas más de alrededor del 5 por ciento de las veces, está roto.
- **Registra la exposición donde empieza la diferencia.** Contar a personas usuarias que nunca llegaron a la página cambiada diluye el efecto y lo esconde.
- **Cuidado con los efectos de novedad y de primacía.** Las personas usuarias existentes pueden darle clic a un diseño nuevo porque es nuevo ([efecto de novedad](https://en.wikipedia.org/wiki/Novelty_effect)), o rechazarlo porque no les es familiar. Observa cómo cambia el efecto con el tiempo.
- **Cuidado con la [paradoja de Simpson](https://en.wikipedia.org/wiki/Simpson%27s_paradox)** al cambiar la asignación del tráfico a la mitad de un experimento; combina los periodos con cuidado, o no cambies la asignación.
- **Limpia.** Cuando se tome la decisión, quita la variante perdedora y el interruptor del experimento; las ramas de experimentos de larga vida se pudren.
- **Mantén las métricas de protección atadas a operaciones.** La latencia de la página y las tasas de error por variante deberían alimentar las mismas alertas que tu [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/).

## Usos conocidos

- La Experimentation Platform de Microsoft corre una gran cantidad de experimentos controlados en Bing, Office y otros productos; el artículo de Kohavi y Thomke en Harvard Business Review describe un cambio pequeño en los titulares de los anuncios de Bing que resultó muy valioso.
- Google describió su infraestructura de experimentos superpuestos, que permite que muchos experimentos corran sobre el mismo tráfico, en un artículo de KDD 2010 de Tang y sus colegas.
- Netflix, Booking.com, LinkedIn y Airbnb han escrito públicamente sobre la experimentación como parte central del desarrollo de producto.
- Las plataformas comerciales y de código abierto incluyen Optimizely, GrowthBook, Statsig y Eppo.

## Patrones relacionados

- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): el mecanismo que sirve las variantes; los interruptores de experimento son una de sus categorías.
- [Lanzamiento canario](../lanzamiento-canario/): también divide el tráfico, pero para juzgar la salud operativa, rápido y con umbrales holgados.
- [Lanzamiento oscuro](../lanzamiento-oscuro/): mide el comportamiento del sistema sin exponer a las personas usuarias; un paso común antes de un experimento sobre una funcionalidad pesada.
- [Métricas de aplicación](../métricas-de-aplicación/): la instrumentación de la que dependen los experimentos.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): da los umbrales de protección para la latencia y los errores.
- [Entrega continua](../entrega-continua/): hace barato entregar variantes e iterar sobre los resultados.
- [Despliegue azul-verde](../despliegue-azul-verde/): a veces se le llama, de forma confusa, "despliegue A/B"; cambia de ambientes y no es un experimento.

## Referencias y lecturas adicionales

- Ron Kohavi, Diane Tang y Ya Xu, *Trustworthy Online Controlled Experiments: A Practical Guide to A/B Testing*, Cambridge University Press, 2020. <https://experimentguide.com/>
- Ron Kohavi, Roger Longbotham, Dan Sommerfield y Randal M. Henne, "Controlled experiments on the web: survey and practical guide", *Data Mining and Knowledge Discovery* 18, 2009. <https://doi.org/10.1007/s10618-008-0114-1>
- Ron Kohavi, Alex Deng, Brian Frasca, Toby Walker, Ya Xu y Nils Pohlmann, "Online Controlled Experiments at Large Scale", KDD 2013. <https://doi.org/10.1145/2487575.2488217>
- Ron Kohavi y Stefan Thomke, "The Surprising Power of Online Experiments", *Harvard Business Review*, 2017. <https://hbr.org/2017/09/the-surprising-power-of-online-experiments>
- Diane Tang, Ashish Agarwal, Deirdre O'Brien y Mike Meyer, "Overlapping Experiment Infrastructure: More, Better, Faster Experimentation", KDD 2010.
- Alex Deng, Ya Xu, Ron Kohavi y Toby Walker, "Improving the Sensitivity of Online Controlled Experiments by Utilizing Pre-Experiment Data", WSDM 2013.
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, "A/B testing". <https://en.wikipedia.org/wiki/A/B_testing>
