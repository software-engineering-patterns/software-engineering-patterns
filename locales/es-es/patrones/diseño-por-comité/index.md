---
title: Diseño por comité
slug: diseño-por-comité
category: anti-patterns
kind: anti-pattern
summary: Un diseño lo moldea un grupo grande sin un dueño único, así que absorbe los deseos de cada integrante, pierde su integridad conceptual y termina complejo, inconsistente y tarde.
aliases:
  - Demasiadas manos en la cocina
  - Diseño camello
  - Design by Committee
  - Too many cooks
  - Camel design
tags:
  - architecture
  - decision-making
  - governance
  - api-design
related:
  - el-arquitecto-también-implementa
  - registro-de-decisiones-de-arquitectura
  - proceso-de-solicitud-de-comentarios
  - parálisis-por-análisis
  - discusión-del-cobertizo-para-bicicletas
  - efecto-del-segundo-sistema
  - chapado-en-oro
  - ley-de-conway
---
# Diseño por comité

## Resumen

El [diseño por comité](https://en.wikipedia.org/wiki/Design_by_committee) es lo que pasa cuando un grupo grande diseña algo en conjunto y nadie tiene la autoridad para decir que no. Cada participante trae requisitos, y la forma más barata de llegar a un acuerdo es incluirlos todos. El resultado es un diseño complejo, internamente inconsistente y lleno de opciones que existen para tener contento a alguien en lugar de para servir a las personas usuarias. También suele llegar tarde, porque cada reunión reabre las decisiones tomadas en la anterior.

La antigua broma dice que un camello es un caballo diseñado por un comité. Injusto para los camellos, pero preciso sobre los comités. Brown, Malveau, McCormick y Mowbray lo incluyen como antipatrón de arquitectura en *AntiPatterns* (1998), y describen diseños y estándares tan sobrecargados y tan lentos de producir que son difíciles de implementar y difíciles de usar.

## También conocido como

«Demasiadas manos en la cocina» y «diseño camello» en el habla cotidiana. El trabajo de estandarización tiene sus propias bromas sobre especificaciones que contienen la funcionalidad favorita de cada proveedor. El fallo subyacente es una pérdida de lo que Fred Brooks, en *The Mythical Man-Month*, llama integridad conceptual: un diseño que refleja un conjunto coherente de ideas, aunque eso signifique dejar fuera algunas buenas ideas.

Distínguelo de las entradas relacionadas. La [Discusión del cobertizo para bicicletas](../discusión-del-cobertizo-para-bicicletas/) es un comité que pasa su tiempo en trivialidades que puede entender con facilidad; el diseño por comité es que el resultado del comité sea incoherente. El [Chapado en oro](../chapado-en-oro/) es un equipo que añade funcionalidades que nadie pidió; el diseño por comité es añadir funcionalidades que *todos* pidieron, sin prioridad. El [Efecto del segundo sistema](../efecto-del-segundo-sistema/) es el exceso de confianza de un diseñador después de un primer éxito; la versión del comité no necesita exceso de confianza, solo la incapacidad de negarse. La [Parálisis por análisis](../parálisis-por-análisis/) a menudo es el síntoma en el calendario de la misma dinámica de grupo.

## Síntomas

- **Opciones para todo.** Los indicadores de configuración, los modos y los campos opcionales se multiplican. Muchos existen porque un interesado insistió, y algunos se contradicen entre sí.
- **Estilo inconsistente.** Distintas partes de la API o del producto siguen convenciones distintas, porque cada una la diseñó una facción distinta. Los errores son códigos en un lugar y excepciones en otro; las fechas son cadenas aquí y epochs allá.
- **Nadie puede explicar el conjunto.** Pregunta por qué existe una funcionalidad y la respuesta es el nombre de una persona o la fecha de una reunión, no una necesidad de las personas usuarias.
- **Reuniones que reabren preguntas ya resueltas.** Las decisiones se vuelven a litigar cuando se une un integrante nuevo o vuelve uno ausente, porque no existe un registro de decisiones ni alguien que decida.
- **Compromisos para «tener contentos a todos».** Se adoptan dos propuestas incompatibles, con un interruptor entre ellas.
- **Mucha asistencia, pocos que contribuyen.** Reuniones con quince personas donde hablan tres y el resto representa intereses. Brown y sus colegas señalan las reuniones mal conducidas, sin agenda y sin una forma clara de llegar a una decisión, como una gran parte del problema.
- **Especificaciones demasiado grandes para implementarse.** Las implementaciones admiten subconjuntos distintos, así que la interoperabilidad, el sentido mismo del estándar, sufre.

## Causas

- **Ningún dueño del diseño designado.** La responsabilidad es compartida, así que la autoridad es compartida, y nadie puede recortar el alcance.
- **La política.** Cada grupo necesita que se le vea influyendo en el resultado. Incluir su funcionalidad es más barato que ganarle una discusión.
- **El consenso como regla de decisión.** Cuando se requiere un acuerdo unánime, la única forma de alcanzarlo es aceptar las propuestas de todos. La [IETF](https://en.wikipedia.org/wiki/Internet_Engineering_Task_Force) aborda esto directamente con el [consenso aproximado](https://en.wikipedia.org/wiki/Rough_consensus), donde las objeciones se deben atender pero no cada preferencia se debe satisfacer.
- **El miedo a la exclusión.** Dejar a un interesado fuera de una revisión de diseño parece arriesgado, así que cada revisión incluye a todos, y el grupo crece.
- **Prioridades poco claras.** Sin un orden acordado de los objetivos, no hay una forma con fundamento de rechazar una solicitud.
- **La estructura organizacional.** Según la [ley de Conway](https://en.wikipedia.org/wiki/Conway%27s_law), un diseño producido por un comité de departamentos refleja los departamentos: un módulo por facción, unidos por compromisos.
- **Mala facilitación.** Las reuniones sin agenda, sin quien controle el tiempo y sin registro se convierten en discusiones sin fin.

## Consecuencias

- **Complejidad sin propósito.** Las personas usuarias se enfrentan a opciones que no entienden, y quienes implementan dan soporte a combinaciones que nadie probó.
- **Integridad conceptual perdida.** Brooks sostiene que la integridad conceptual es la propiedad más importante del diseño de un sistema, porque es lo que permite a las personas usuarias y a quienes mantienen el sistema predecir cómo se comportan las partes desconocidas. Los diseños por comité carecen de ella.
- **Entrega tardía.** Cada decisión requiere una reunión, y cada reunión requiere quórum.
- **Propiedad débil después.** Cuando algo sale mal, todos contribuyeron, así que nadie es responsable.
- **Difusión de la responsabilidad.** En los grupos grandes, cada persona supone que alguien más planteará el problema, un efecto social conocido como [difusión de la responsabilidad](https://en.wikipedia.org/wiki/Diffusion_of_responsibility). Fallos reales pasan la revisión porque cada integrante confió en los demás.
- **Deriva de las implementaciones.** La especificación es tan grande que los equipos implementan las partes que necesitan e ignoran el resto, lo que crea dialectos de facto.

## Ejemplo

Cuatro equipos (móvil, web, marketing y cumplimiento) diseñaron en conjunto el tipo de solicitud para un servicio de notificaciones de toda la empresa. Cada equipo metió sus funcionalidades.

```typescript
export interface SendNotificationRequest {
  userId?: string;
  userIds?: string[];                  // web wanted batching
  segmentQuery?: string;               // marketing wanted segments
  channel?: "email" | "sms" | "push" | "in_app";
  channels?: ("email" | "sms" | "push" | "in_app")[]; // mobile wanted multi-channel
  fallbackChannel?: "email" | "sms";
  template?: string;
  templateId?: number;                 // legacy marketing templates use numbers
  body?: string;
  html?: string;
  markdown?: string;
  priority?: 1 | 2 | 3 | "high" | "normal" | "low";
  sendAt?: string;                     // ISO 8601 date string
  sendAtEpochMs?: number;              // mobile prefers epoch
  respectQuietHours?: boolean;
  ignoreQuietHours?: boolean;          // compliance asked for an override
  trackOpens?: boolean;
  disableTracking?: boolean;           // compliance again
  dedupeWindowSeconds?: number;
  dedupeKey?: string;
  legacyMode?: boolean;                // nobody remembers why
  metadata?: Record<string, unknown>;
}

// The service must now resolve every contradiction at run time.
export function validate(req: SendNotificationRequest): string[] {
  const errors: string[] = [];
  const targets = [req.userId, req.userIds, req.segmentQuery].filter((t) => t !== undefined);
  if (targets.length !== 1) errors.push("Exactly one of userId, userIds, segmentQuery is required");
  if (req.channel && req.channels) errors.push("Use channel or channels, not both");
  if (req.sendAt && req.sendAtEpochMs !== undefined) errors.push("Use sendAt or sendAtEpochMs, not both");
  if (req.respectQuietHours && req.ignoreQuietHours) errors.push("Quiet hours flags conflict");
  if (req.trackOpens && req.disableTracking) errors.push("Tracking flags conflict");
  if ([req.template, req.templateId, req.body, req.html, req.markdown].filter((c) => c !== undefined).length !== 1) {
    errors.push("Exactly one content field is required");
  }
  return errors;
}
```

Cada campo tiene un patrocinador. Juntos forman un tipo que acepta un número asombroso de combinaciones inválidas, que el servicio tiene que rechazar en tiempo de ejecución con errores que los llamadores solo ven en producción. Tres formas de expresar una prioridad, dos formas de expresar una hora, dos indicadores que significan lo mismo invertido, y `legacyMode`, cuyo significado nadie recuerda. Cada equipo usa un subconjunto distinto, así que el servicio tiene en la práctica cuatro dialectos que mantener para siempre.

## Solución refactorizada

La cura no es dejar de pedirle opinión a la gente. Es separar la *opinión* de la *decisión*: reúne los requisitos de forma amplia, y después dale a una persona, o a un grupo muy pequeño, la autoridad y la responsabilidad de darle forma a un diseño coherente. Brooks recomienda exactamente eso: un arquitecto en jefe que sostiene la integridad conceptual del diseño y que es libre de decir que no. Brown y sus colegas enfatizan las reuniones bien conducidas con roles claros y un proceso de decisión explícito.

En concreto:

- **Nombra a un dueño.** Una persona decide, después de escuchar a todos. Los demás aconsejan. El patrón [El arquitecto también implementa](../el-arquitecto-también-implementa/) mantiene a esa persona con los pies en la tierra respecto al coste de sus decisiones.
- **Escríbelo e invita comentarios.** Un [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/) le da voz por escrito a cada interesado, con una fecha límite, y el dueño registra cómo se gestionó cada objeción.
- **Registra las decisiones.** Un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/) nombra a quién decidió, qué alternativas se consideraron y por qué, para que las preguntas resueltas sigan resueltas.
- **Ordena los objetivos antes de diseñar.** Poneos de acuerdo sobre qué optimiza el diseño. Una solicitud que no sirve a un objetivo principal se puede rechazar por principio, no por política.
- **Mantén pequeña la sala.** Dos o tres diseñadores pueden sostener una idea coherente; quince no.
- **Diseña para la extensión en lugar de la inclusión.** Dales a las necesidades minoritarias un punto de extensión bien definido en lugar de un indicador en el núcleo.

Aquí está la solicitud de notificación después de que un solo dueño la rehízo, usando tipos para descartar las contradicciones en lugar de verificarlas en tiempo de ejecución.

```typescript
type Channel = "email" | "sms" | "push" | "in_app";

export type Audience =
  | { kind: "user"; userId: string }
  | { kind: "users"; userIds: readonly string[] }
  | { kind: "segment"; segmentId: string };

export type Content =
  | { kind: "template"; templateId: string; variables: Readonly<Record<string, string>> }
  | { kind: "text"; subject?: string; body: string };

export interface Delivery {
  channels: readonly [Channel, ...Channel[]];   // tried in order; first success wins
  sendAt?: Date;
  urgency: "normal" | "urgent";                 // urgent bypasses quiet hours; audited
}

export interface SendNotification {
  audience: Audience;
  content: Content;
  delivery: Delivery;
  idempotencyKey: string;
  tracking: "default" | "none";
}

// Team-specific needs go through a narrow, owned extension point.
export interface NotificationExtension {
  name: string;
  beforeSend?(req: SendNotification): SendNotification | Promise<SendNotification>;
}

export class NotificationService {
  constructor(private readonly extensions: readonly NotificationExtension[] = []) {}

  async send(req: SendNotification): Promise<{ accepted: true; key: string }> {
    let current = req;
    for (const ext of this.extensions) {
      current = (await ext.beforeSend?.(current)) ?? current;
    }
    // ...resolve audience, render content, enqueue per channel...
    return { accepted: true, key: current.idempotencyKey };
  }
}

// Usage: compliance's rule is an extension, not two contradictory flags.
const complianceTracking: NotificationExtension = {
  name: "segment-tracking-policy",
  beforeSend: (req) => (req.audience.kind === "segment" ? { ...req, tracking: "none" } : req),
};

const notifications = new NotificationService([complianceTracking]);
await notifications.send({
  audience: { kind: "user", userId: "usr_2231" },
  content: { kind: "template", templateId: "order-shipped", variables: { orderId: "ORD-9912" } },
  delivery: { channels: ["push", "email"], urgency: "normal" },
  idempotencyKey: "order-shipped:ORD-9912",
  tracking: "default",
});
```

La necesidad real de cada equipo se sigue cubriendo. Móvil obtiene varios canales como una lista ordenada de respaldo. Web obtiene los lotes mediante `users`. Marketing obtiene los segmentos por identificador, no una cadena de consulta libre. La regla de cumplimiento vive en una extensión con dueño. Lo que desapareció es cada forma de expresar lo mismo dos veces, y cada contradicción que la antigua función `validate` existía para detectar. Las decisiones del dueño, incluidas quitar `legacyMode` y las prioridades numéricas, van a un registro de decisiones con el razonamiento, para que el debate no vuelva a empezar el próximo trimestre.

## Cuándo usarlo

La participación amplia, al estilo de un comité, es la elección correcta cuando la legitimidad y la cobertura importan más que la elegancia:

- **Estándares de la industria con implementadores que compiten.** Un estándar que diseñó un solo proveedor quizá nunca se adopte. Incluso entonces, procesos como el consenso aproximado y editores con autoridad real evitan que el comité se convierta en el diseñador.
- **Políticas que obligan a muchos grupos.** Las políticas de seguridad, las reglas de retención de datos y los estándares de código necesitan el respaldo de las personas que deben seguirlos.
- **Revisiones, no diseños.** Un comité es bueno para encontrar fallos en una propuesta. Deja que un comité revise; deja que un dueño diseñe.
- **Decisiones transversales sin un dueño natural,** como un formato de identificador para toda la empresa, donde el coste de la incompatibilidad es mayor que el coste del compromiso.

## Cuándo no usarlo

- **El diseño de productos y de APIs.** Las personas usuarias sienten la inconsistencia directamente. Un solo dueño con una consulta amplia produce un mejor resultado.
- **La arquitectura de un solo sistema.** La integridad conceptual importa más que cubrir cada preferencia.
- **Cuando las decisiones se siguen reabriendo.** Eso señala la ausencia de alguien que decida; nombra a esa persona en lugar de hacer otra reunión.
- **Cuando el grupo es grande.** Pasado un puñado de personas, las discusiones de diseño se convierten en negociaciones.
- **Decisiones urgentes.** Los comités son lentos por construcción.

## Patrones relacionados

- [El arquitecto también implementa](../el-arquitecto-también-implementa/): mantiene al dueño del diseño cerca de las consecuencias de sus elecciones.
- [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/): opinión estructurada y por escrito de muchas personas, con una sola persona que decide.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): hace explícitas las decisiones y a quienes deciden, para que se queden tomadas.
- [Parálisis por análisis](../parálisis-por-análisis/): la consecuencia en el calendario cuando un comité no puede converger.
- [Discusión del cobertizo para bicicletas](../discusión-del-cobertizo-para-bicicletas/): la atención del comité que se desvía hacia las trivialidades.
- [Efecto del segundo sistema](../efecto-del-segundo-sistema/): una ruta distinta hacia el mismo diseño sobrecargado.
- [Chapado en oro](../chapado-en-oro/): añadir funcionalidades no solicitadas, mientras que el comité añade todas las solicitadas.
- [Ley de Conway](../ley-de-conway/): por qué los diseños por comité reflejan la estructura del comité.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. «Skip» McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. La entrada original de Design by Committee.
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, edición de aniversario, Addison-Wesley, 1995. Los capítulos sobre aristocracia, democracia y diseño de sistemas, y sobre la integridad conceptual.
- Frederick P. Brooks Jr., *The Design of Design: Essays from a Computer Scientist*, Addison-Wesley, 2010. Defiende la figura de un diseñador en jefe y habla de la colaboración en el diseño.
- Pete Resnick, RFC 7282, «On Consensus and Humming in the IETF», 2014. <https://www.rfc-editor.org/rfc/rfc7282>
- Michael Nygard, «Documenting Architecture Decisions», Cognitect, 2011. <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Martin Fowler, «Who Needs an Architect?», *IEEE Software*, 2003. <https://martinfowler.com/ieeeSoftware/whoNeedsArchitect.pdf>
- Martin Fowler, «ConwaysLaw», martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- Wikipedia, «Design by committee». <https://en.wikipedia.org/wiki/Design_by_committee>
- Wikipedia, «Law of triviality». <https://en.wikipedia.org/wiki/Law_of_triviality>
