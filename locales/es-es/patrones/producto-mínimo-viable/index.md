---
title: Producto mínimo viable
slug: producto-mínimo-viable
category: organizational
kind: pattern
summary: Construye lo más pequeño que permita a clientes reales confirmar o refutar tu supuesto más arriesgado sobre un producto, y después decide si perseverar o pivotar.
aliases:
  - PMV
  - Minimum Viable Product
  - MVP
tags:
  - lean-startup
  - product-management
  - experimentation
  - validated-learning
related:
  - bala-trazadora
  - spike
  - pruebas-a-b
  - interruptor-de-funcionalidades
  - lanzamiento-oscuro
  - chapado-en-oro
  - no-vas-a-necesitarlo
  - dogfooding
---
# Producto mínimo viable

## Resumen

Un producto mínimo viable (MVP, Minimum Viable Product) es el experimento más barato que pone algo frente a clientes reales y produce evidencia sobre si vale la pena perseguir tu idea de producto. Eric Ries lo popularizó en *The Lean Startup* como la primera vuelta de un bucle de construir, medir y aprender. El punto es aprender, no lanzar: un MVP tiene éxito cuando te dice con claridad si continuar, cambiar de dirección o detenerte.

## También conocido como

MVP, PMV. Algunas formas específicas tienen sus propios nombres: el MVP conserje (entregas el servicio a mano), el MVP del Mago de Oz (los clientes ven un producto, y personas hacen el trabajo detrás de la cortina), el MVP de prueba de humo o de página de aterrizaje (mides los registros para algo que todavía no existe) y el MVP de una sola funcionalidad.

## Intención

Poner a prueba los supuestos más arriesgados detrás de un producto o una funcionalidad con el comportamiento de clientes reales, lo antes y lo más barato posible, para invertir en construir solo lo que respalde la evidencia.

## Problema

Un supermercado en línea cree que los clientes quieren entregas recurrentes: «envíame esta cesta cada viernes». La responsable de producto bosqueja la funcionalidad completa: un motor de programación, frecuencias flexibles, pausar y saltar, sustituciones cuando los artículos están agotados, reintentos de pago, correos de recordatorio y una pantalla móvil para gestionarlo todo. Ingeniería estima cuatro meses.

Cuatro meses es una apuesta grande sobre un supuesto que nadie ha puesto a prueba. Tal vez los clientes dicen en las encuestas que quieren pedidos recurrentes pero nunca configuran uno. Tal vez configuran uno y lo cancelan a las dos semanas porque sus necesidades cambian. Tal vez la demanda real es por «volver a pedir mi última cesta con un toque», que lleva una semana construir. Si el equipo construye todo y la adopción es pobre, gastó un tercio del año en aprender algo que podría haber aprendido en quince días, y ahora es dueño de un subsistema complejo que debe mantener o arrancar.

La trampa es que cada una de esas funcionalidades es razonable por sí sola. Sin una forma de poner a prueba primero la demanda, la única jugada que se siente segura es construir todo lo que los clientes podrían pedir.

## Contexto y fuerzas

- **La mayoría de las ideas de producto están equivocadas en algún aspecto importante.** La pregunta es lo barato que te resulta descubrir en cuál.
- **Las preferencias declaradas de los clientes difieren de su comportamiento.** Las encuestas y las entrevistas ayudan, pero lo que la gente hace cuando le cuesta tiempo o dinero es la señal más fuerte.
- **Construir es la forma cara de aprender.** Cada funcionalidad trae costes de diseño, implementación, soporte y mantenimiento.
- **Lo «mínimo» incomoda.** A los equipos y a los directivos les preocupa que una oferta burda dañe la marca o invite a la competencia.
- **Lo «viable» es fácil de olvidar.** Algo demasiado burdo para entregar valor real no produce ninguna señal significativa.
- **El aprendizaje debe ser medible.** Sin una hipótesis y un umbral declarados, cualquier resultado se puede presentar como éxito.

## Solución

Trata la idea de producto como un conjunto de hipótesis, encuentra la más arriesgada y construye lo más pequeño que produzca comportamiento real de los clientes relacionado con ella. Ries lo plantea como el bucle de construir, medir y aprender: construyes un MVP, mides cómo responden los clientes, aprendes si la hipótesis se sostiene, y después perseveras o pivotas (cambias una parte fundamental de la estrategia). Su énfasis está en minimizar el tiempo total de la vuelta, no en minimizar el producto por sí mismo.

Los participantes son:

- **Hipótesis**: afirmaciones explícitas y falsables como «al menos el 8 % de quienes compran cada semana y ven la oferta van a configurar un pedido recurrente en dos semanas». Ries distingue la hipótesis de valor (¿entrega valor?) de la hipótesis de crecimiento (¿cómo se va a difundir?).
- **El MVP**: el experimento mismo. Puede ser software, un vídeo, una página de aterrizaje o un servicio manual con un front end delgado.
- **Métricas accionables**: mediciones del comportamiento por cohorte que corresponden directamente a la hipótesis, a diferencia de las métricas de vanidad como el total de vistas de página.
- **La decisión**: perseverar, pivotar o detenerse, tomada en un punto de control planificado contra umbrales fijados antes de que empezara el experimento.

Una imagen útil viene del dibujo de Henrik Kniberg de un coche construido por incrementos. Construir una rueda, después un eje, después un chasis no da nada utilizable hasta el final. Construir un monopatín, después un patinete, después una bicicleta les da a los clientes algo que los mueve desde el primer día y te enseña qué valoran. Cada paso es un producto viable; cada uno es lo mínimo necesario para aprender lo siguiente.

### En qué se distingue de sus vecinos

Un MVP pone a prueba una hipótesis de negocio con clientes. Un [Spike](../spike/) pone a prueba una pregunta técnica con código desechable y sin clientes. Una [Bala trazadora](../bala-trazadora/) pone a prueba si la arquitectura de un sistema se sostiene en conjunto, y su código se conserva. El MVP puede usar cualquiera de los dos, o nada de código. Las [Pruebas A/B](../pruebas-a-b/) comparan variantes de algo que ya existe, por lo general para optimizarlo; un MVP pregunta si esa cosa debería existir. El [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) y el [Lanzamiento oscuro](../lanzamiento-oscuro/) son técnicas de entrega que hacen barato exponer los MVP a una porción de clientes y barato retirarlos.

## Estructura

```mermaid
flowchart LR
    I[Product idea] --> H[Riskiest hypothesis with threshold]
    H --> B[Build smallest viable experiment]
    B --> M[Measure customer behavior by cohort]
    M --> L{Learn: threshold met?}
    L -- yes --> P[Persevere: invest in next riskiest assumption]
    L -- no, but signal --> V[Pivot: change one strategic element]
    L -- no signal --> S[Stop]
    P --> H
    V --> H
```

El bucle empieza con la idea pero se reduce de inmediato a una hipótesis con un umbral numérico, anotada antes de construir. El experimento se ejecuta con clientes reales, y la medición los agrupa en cohortes para que compares cosas comparables. En el punto de control, el equipo compara los resultados con el umbral con el que se comprometió y toma una de tres decisiones. Perseverar no significa «construir todo ya»; significa pasar al siguiente supuesto más arriesgado.

## Ejemplo

El equipo del supermercado decide que el supuesto más arriesgado es la demanda. Entrega un MVP del Mago de Oz: un botón de «Repetir esta cesta cada semana» en la página de confirmación del pedido, mostrado al 10 % de los clientes mediante un interruptor de funcionalidades. Hacer clic registra la solicitud y notifica al equipo de operaciones, que coloca a mano el pedido de la semana siguiente. Todavía no existe ningún motor de programación.

```typescript
// The experiment is defined before any code ships, including how it will be judged.
interface Hypothesis {
  id: string;
  statement: string;
  metric: "signup-rate" | "four-week-retention";
  threshold: number; // fraction, for example 0.08
  minimumSample: number;
}

export const recurringOrderHypotheses: readonly Hypothesis[] = [
  {
    id: "recurring-demand",
    statement: "At least 8% of exposed customers set up a weekly repeat within 14 days.",
    metric: "signup-rate",
    threshold: 0.08,
    minimumSample: 2_000,
  },
  {
    id: "recurring-retention",
    statement: "At least 60% of sign-ups still have an active repeat after four weeks.",
    metric: "four-week-retention",
    threshold: 0.6,
    minimumSample: 150,
  },
];

interface Toggles { isEnabled(flag: string, customerId: string): boolean }
interface Analytics { track(event: string, props: Record<string, string | number>): Promise<void> }
interface OpsInbox { createTask(title: string, details: Record<string, string>): Promise<string> }
interface RepeatRequests {
  save(r: { customerId: string; orderId: string; weekday: number; opsTaskId: string }): Promise<void>;
}

export class RecurringOrderExperiment {
  constructor(
    private readonly toggles: Toggles,
    private readonly analytics: Analytics,
    private readonly ops: OpsInbox,
    private readonly requests: RepeatRequests,
  ) {}

  shouldOffer(customerId: string): boolean {
    return this.toggles.isEnabled("mvp-recurring-orders", customerId);
  }

  async recordExposure(customerId: string, orderId: string): Promise<void> {
    await this.analytics.track("recurring_offer_shown", { customerId, orderId });
  }

  // The customer sees a confirmed weekly repeat; a person fulfills it.
  async requestRepeat(customerId: string, orderId: string, weekday: number): Promise<void> {
    const opsTaskId = await this.ops.createTask("Place weekly repeat order", {
      customerId,
      sourceOrderId: orderId,
      weekday: String(weekday),
    });
    await this.requests.save({ customerId, orderId, weekday, opsTaskId });
    await this.analytics.track("recurring_signup", { customerId, orderId, weekday });
  }
}
```

En el punto de control, la evaluación es mecánica. Los umbrales se fijaron de antemano, así que el equipo no puede convencerse de un resultado.

```typescript
interface Observation { hypothesisId: string; sample: number; successes: number }

type Verdict =
  | { hypothesisId: string; outcome: "insufficient-data"; sample: number; needed: number }
  | { hypothesisId: string; outcome: "supported" | "refuted"; observed: number; threshold: number };

export function evaluate(hypotheses: readonly Hypothesis[], observations: Observation[]): Verdict[] {
  return hypotheses.map((h) => {
    const obs = observations.find((o) => o.hypothesisId === h.id);
    const sample = obs?.sample ?? 0;
    if (sample < h.minimumSample) {
      return { hypothesisId: h.id, outcome: "insufficient-data", sample, needed: h.minimumSample };
    }
    const observed = (obs?.successes ?? 0) / sample;
    return {
      hypothesisId: h.id,
      outcome: observed >= h.threshold ? "supported" : "refuted",
      observed: Math.round(observed * 1000) / 1000,
      threshold: h.threshold,
    };
  });
}

const verdicts = evaluate(recurringOrderHypotheses, [
  { hypothesisId: "recurring-demand", sample: 2_430, successes: 262 },
  { hypothesisId: "recurring-retention", sample: 262, successes: 121 },
]);
console.table(verdicts);
// recurring-demand: supported (0.108 >= 0.08)
// recurring-retention: refuted (0.462 < 0.6)
```

El resultado es más interesante que un sí o un no. La demanda es real, pero más de la mitad de los registros se abandonan en un mes. Las notas de salida del equipo de operaciones muestran a clientes saltándose semanas en lugar de cancelar del todo. El siguiente experimento del equipo apunta a «saltar esta semana» antes que a cualquier otra cosa, y el plan de cuatro meses se reduce a las partes que respalda la evidencia. Vale la pena añadir una verificación estadística aproximada de los tamaños de muestra antes de confiar en diferencias pequeñas; para los casos reñidos, usa una prueba de significancia adecuada.

## Cuándo usarlo

- Estás lanzando un producto nuevo o una funcionalidad importante cuya propuesta de valor central no se ha demostrado con clientes reales.
- La construcción completa es cara, y el riesgo más grande es que nadie la quiera, más que no poder construirla.
- Puedes llegar a una porción representativa de clientes reales y medir su comportamiento.
- Puedes declarar una hipótesis falsable con un umbral y estás dispuesto a actuar ante un resultado negativo.
- La organización tolera una aspereza visible a cambio de aprendizaje, o puedes limitar la exposición con interruptores.

## Cuándo no usarlo

- La demanda no está en duda: requisitos regulatorios, obligaciones contractuales o el reemplazo de un sistema existente funcionalidad por funcionalidad. Aquí el riesgo es la entrega, así que usa una [Bala trazadora](../bala-trazadora/) y la entrega incremental.
- El producto es crítico para la seguridad (dispositivos médicos, aviónica, corrección de pagos), donde una oferta «mínima» puede dañar a las personas o violar la ley.
- La pregunta es la viabilidad técnica. Haz un [Spike](../spike/).
- No tienes forma de medir el resultado, o nadie va a aceptar una decisión de «detenerse». Un MVP sin una decisión real es un lanzamiento suave con un nombre de moda.
- El mercado castiga tan severamente una primera impresión débil que no vas a tener una segunda oportunidad, por ejemplo en algunas ventas empresariales donde un piloto fallido cierra la cuenta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Aprende del comportamiento real antes de comprometer presupuestos grandes | Un producto burdo puede decepcionar a quienes lo adoptan primero y dañar la marca |
| Evita construir funcionalidades que nadie usa | Los back ends manuales o simulados no escalan y se deben reemplazar |
| Hace explícitos los criterios de éxito y honestas las decisiones | Las muestras pequeñas y los efectos de novedad pueden engañar |
| Acorta el bucle entre la idea y la evidencia | «MVP» se usa mal a menudo como excusa para entregar baja calidad de forma permanente |
| Permite al equipo pivotar mientras el cambio todavía es barato | La competencia puede ver y copiar una idea temprano |

La tensión central está en el nombre: lo «mínimo» y lo «viable» tiran en direcciones opuestas. Si es demasiado mínimo, los clientes no experimentan suficiente valor para que su comportamiento signifique algo; un resultado plano te habla del experimento burdo, no de la idea. Si es demasiado viable, construiste el producto completo por el camino difícil. Resuélvelo preguntando qué deben experimentar los clientes para que la hipótesis más arriesgada se ponga a prueba de forma justa, y recortando todo lo demás. Después sé honesto: un MVP que funcionó es una razón para construir bien, no una base que seguir parcheando.

## Notas de implementación

- **Escribe primero la hipótesis y el umbral.** Ponlos en el ticket, en el código o en un registro de experimentos antes del lanzamiento.
- **Prefiere el comportamiento a la opinión.** Los registros, los pagos, la retención y el uso repetido le ganan a las respuestas de encuestas.
- **Usa cohortes.** Compara a los clientes expuestos al mismo tiempo bajo las mismas condiciones; los totales agregados esconden las tendencias.
- **Limita la exposición y planifica la salida.** Usa un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) o un [Lanzamiento oscuro](../lanzamiento-oscuro/) para acotar la audiencia y quitar el experimento de forma limpia.
- **Planifica para el éxito.** Si el equipo de operaciones prepara los pedidos a mano, decide de antemano qué volumen de registros te obliga a detener el experimento o a automatizar.
- **No pulas.** Las funcionalidades extra más allá de la hipótesis son [Chapado en oro](../chapado-en-oro/) y difuminan la señal.
- **Pruébalo primero contigo mismo.** El [Dogfooding](../dogfooding/) detecta los fallos vergonzosos antes que los clientes, pero tus colegas no son tu mercado.

## Usos conocidos

- *The Lean Startup* describe el vídeo explicativo temprano de Dropbox, que atrajo una gran ola de registros a la beta antes de que el producto estuviera ampliamente disponible, y al fundador de Zappos, Nick Swinmurn, fotografiando zapatos en tiendas locales para probar si la gente compraría zapatos en línea.
- El mismo libro describe Food on the Table, que atendió a sus primeros clientes mediante un servicio estilo conserje operado a mano antes de automatizar.

## Patrones relacionados

- [Spike](../spike/): responde preguntas técnicas; un MVP responde preguntas de mercado.
- [Bala trazadora](../bala-trazadora/): un camino de punta a punta que se conserva y pone a prueba el ajuste técnico; a menudo es el siguiente paso después de que un MVP valida la demanda.
- [Pruebas A/B](../pruebas-a-b/): comparan variantes una vez que algo existe; un MVP decide si debería existir.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): limita quién ve el experimento y hace trivial retirarlo.
- [Lanzamiento oscuro](../lanzamiento-oscuro/): ejercita el back end de una funcionalidad nueva sin exponerla, útil antes de que un MVP pase a ser visible.
- [Chapado en oro](../chapado-en-oro/): el antipatrón de añadir pulido que nadie pidió, que infla un MVP.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): el primo a nivel de código de construir solo lo que respalda la evidencia.
- [Dogfooding](../dogfooding/): una primera audiencia interna para un producto burdo.

## Referencias y lecturas adicionales

- Eric Ries, *The Lean Startup: How Today's Entrepreneurs Use Continuous Innovation to Create Radically Successful Businesses*, Crown Business, 2011.
- Eric Ries, «Minimum Viable Product: a guide», Startup Lessons Learned, 2009. <http://www.startuplessonslearned.com/2009/08/minimum-viable-product-guide.html>
- Steve Blank, *The Four Steps to the Epiphany: Successful Strategies for Products that Win*, 2005. El método de desarrollo de clientes sobre el que se construye Lean Startup.
- Ash Maurya, *Running Lean: Iterate from Plan A to a Plan That Works*, 2.ª edición, O'Reilly, 2012.
- Henrik Kniberg, «Making sense of MVP (Minimum Viable Product) and why I prefer Earliest Testable/Usable/Lovable», blog de Crisp, 2016. <https://blog.crisp.se/2016/01/25/henrikkniberg/making-sense-of-mvp>
- Agile Alliance, «Minimum Viable Product (MVP)», Agile Glossary. <https://agilealliance.org/glossary/mvp/>
- Wikipedia, «Minimum viable product». <https://en.wikipedia.org/wiki/Minimum_viable_product>
- Wikipedia, «Lean startup». <https://en.wikipedia.org/wiki/Lean_startup>
