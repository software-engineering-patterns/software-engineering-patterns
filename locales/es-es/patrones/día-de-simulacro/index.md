---
title: Día de simulacro
slug: día-de-simulacro
category: devops
kind: pattern
summary: Programa un ejercicio ensayado en el que un equipo provoca o simula a propósito un fallo y después observa cómo responden el sistema y las personas, para encontrar debilidades antes de que lo haga un incidente real.
aliases:
  - Pruebas de recuperación ante desastres
  - Simulacro de fallos
  - Game Day
  - Disaster Recovery Testing
  - DiRT
  - Failure Drill
tags:
  - resilience
  - incident-management
  - site-reliability-engineering
  - testing
related:
  - ingeniería-del-caos
  - comando-de-incidentes
  - postmortem-sin-culpa
  - manual-de-operaciones
  - conmutación-por-error
  - objetivo-de-nivel-de-servicio
  - monitorización-sintética
  - interruptor-automático
---
# Día de simulacro

## Resumen

Un día de simulacro es un ejercicio planificado y con tiempo acotado donde un equipo inyecta un fallo realista en un sistema (o la recorre en papel) y practica detectarla, responder a ella y recuperarse. Pone a prueba la tecnología, la monitorización, los manuales de operaciones y a las personas al mismo tiempo. Como un [simulacro de incendio](https://en.wikipedia.org/wiki/Fire_drill), su valor viene de ensayar en condiciones controladas lo que de otra forma se aprendería durante una emergencia real.

## También conocido como

Pruebas de recuperación ante desastres (Disaster Recovery Testing, DiRT, el nombre del programa de toda la empresa en Google), simulacro de fallos (Failure Drill), ejercicio de resiliencia. A una versión solo en papel por lo general se le llama ejercicio de mesa.

## Intención

Construir una confianza justificada en que un sistema y su equipo pueden gestionar fallos específicos, provocando esos fallos a propósito en un momento que tú eliges, con personas listas para observar, intervenir y aprender.

## Problema

Tu servicio de inventario se ejecuta en dos zonas de disponibilidad con [Conmutación por error](../conmutación-por-error/) automática para su base de datos. El diagrama de arquitectura lo dice, la revisión de diseño lo aprobó y la conmutación nunca ha ocurrido en producción. Una noche, una zona se queda sin energía. La réplica se promueve, pero el pool de conexiones de la aplicación sigue intentando la dirección del primario antiguo durante veinte minutos por una entrada de DNS en caché. La alerta que debía dispararse estaba dirigida a un equipo al que le cambiaron el nombre el trimestre pasado. El ingeniero de guardia encuentra el manual de conmutación, que hace referencia a un panel que ya no existe.

Cada una de esas debilidades se podía descubrir. Ninguna aparece en las pruebas unitarias, en las de integración ni en las revisiones de diseño, porque viven en las uniones entre los componentes, la configuración y las personas. La única forma fiable de saber si la recuperación funciona es hacer que ocurra. La pregunta es si haces que ocurra a las 14:00 de un miércoles con todo el equipo mirando, o esperas a que ocurra a las 2:00 de un día festivo.

## Contexto y fuerzas

- **Los caminos de recuperación se pudren.** El código y la configuración que solo se ejecutan durante los fallos son los que menos se ejercitan y los que más rápido derivan.
- **Las personas necesitan práctica.** Quienes responden y nunca han visto una conmutación van a ser lentos y van a estar ansiosos durante una real.
- **La monitorización no está probada hasta que se dispara.** Una alerta que nunca se ha disparado puede estar mal configurada, mal dirigida o callada.
- **Inyectar fallos es arriesgado.** Un día de simulacro puede causar justo la caída que pretende prevenir, así que necesita salvaguardas y una forma de detenerse.
- **El tiempo y la atención son escasos.** Hacer ejercicios cuesta horas de ingeniería que podrían ir a funcionalidades.
- **Producción es distinta de staging.** Los hallazgos más valiosos vienen de los entornos reales, lo que sube lo que está en juego.

## Solución

Trata el fallo como algo que se ensaya. Un equipo elige un escenario, escribe lo que espera que pase, inyecta el fallo de forma controlada, observa lo que de verdad pasa y escribe las diferencias. Jesse Robbins, que dirigía ejercicios así en Amazon con el título de «Master of Disaster», trajo el término «game day» de su experiencia como bombero; el programa DiRT de Google escaló la idea a toda la empresa.

Un día de simulacro tiene estos participantes:

- **Director del juego (o facilitador)**: diseña el escenario, controla la inyección y puede cancelar el ejercicio. Sabe qué se va a romper; quienes responden quizá no.
- **Quienes responden**: las personas ingenieras de guardia y las dueñas de los servicios que detectan y gestionan el fallo como lo harían de verdad, usando los roles del [Comando de incidentes](../comando-de-incidentes/) si el escenario lo amerita.
- **Observadores**: anotan lo que pasa, dónde dudan las personas, qué paneles abren y qué documentación les falla.
- **Partes interesadas**: atención a clientes, los equipos de cara al cliente y los equipos dependientes, a quienes se les avisa por adelantado para que puedan distinguir un simulacro de una caída real.

Y estos pasos:

1. **Elige un escenario** basado en un riesgo real: perder una zona, que una dependencia se quede sin tiempo, que venza un certificado, que una persona ingeniera clave no esté disponible, restaurar una base de datos.
2. **Enuncia una hipótesis** en términos del comportamiento visible para las personas usuarias: «Si falla una zona, la tasa de éxito del checkout se mantiene por encima del 99 % y la base de datos conmuta en menos de 60 segundos».
3. **Define el radio de impacto y las condiciones de aborto.** Limita el alcance (una región, un porcentaje del tráfico, un tenant no crítico) y acordad límites estrictos que detengan el ejercicio de inmediato.
4. **Anúncialo** y asegúrate de tener lista una reversión.
5. **Inyecta y observa.** Vigila el tiempo de detección, la respuesta, la recuperación y el impacto en las personas usuarias contra la hipótesis.
6. **Restaura y haz el balance.** Devuelve el sistema a la normalidad, y después haz una revisión al estilo del [Postmortem sin culpa](../postmortem-sin-culpa/) de lo que te sorprendió, y registra las acciones.

## Estructura

```mermaid
sequenceDiagram
    participant GM as Game master
    participant Sys as Production system
    participant Mon as Monitoring
    participant R as Responders
    GM->>Mon: Confirm steady state
    GM->>Sys: Inject failure (limited blast radius)
    Sys-->>Mon: Metrics change
    Mon-->>R: Alert fires (or not)
    R->>Sys: Diagnose and mitigate using runbooks
    GM->>Mon: Check abort conditions continuously
    alt Abort condition hit
        GM->>Sys: Roll back injection immediately
    end
    GM->>Sys: End injection
    GM->>R: Debrief and record findings
```

El director del juego es dueño del experimento y de la red de seguridad; quienes responden son dueños de la respuesta. La monitorización se ubica entre ellos como algo que se pone a prueba tanto como el sistema. En todo momento, el director del juego vigila las condiciones de aborto y puede terminar el ejercicio cuando quiera. El balance cierra el bucle: cada brecha entre la hipótesis y la realidad se convierte en una acción.

## Ejemplo

Un día de simulacro es sobre todo un evento humano, pero la inyección y las barandillas pertenecen al código, para que sean repetibles y seguros. Este ejecutor en TypeScript recibe un escenario con una hipótesis, condiciones de aborto y una inyección con su reversión correspondiente, y después registra todo lo que pasa para el balance.

```typescript
interface MetricsClient {
  value(query: string): Promise<number>;
}

interface Injection {
  description: string;
  start(): Promise<void>;
  rollback(): Promise<void>;
}

interface Expectation {
  name: string;
  query: string;
  holds: (value: number) => boolean;
}

interface GameDayScenario {
  name: string;
  hypothesis: string;
  steadyState: Expectation[];
  abortIf: Expectation[];
  injection: Injection;
  durationMs: number;
  sampleEveryMs: number;
}

interface Observation {
  at: Date;
  name: string;
  value: number;
  ok: boolean;
}

export interface GameDayReport {
  scenario: string;
  hypothesis: string;
  outcome: "hypothesis-held" | "hypothesis-failed" | "aborted" | "not-started";
  observations: Observation[];
  notes: string[];
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function runGameDay(s: GameDayScenario, metrics: MetricsClient): Promise<GameDayReport> {
  const report: GameDayReport = {
    scenario: s.name,
    hypothesis: s.hypothesis,
    outcome: "not-started",
    observations: [],
    notes: [],
  };

  const sample = async (checks: Expectation[]): Promise<Observation[]> =>
    Promise.all(
      checks.map(async (c) => {
        const value = await metrics.value(c.query);
        return { at: new Date(), name: c.name, value, ok: c.holds(value) };
      }),
    );

  const baseline = await sample(s.steadyState);
  report.observations.push(...baseline);
  if (baseline.some((o) => !o.ok)) {
    report.notes.push("System was not in steady state; exercise not started.");
    return report;
  }

  report.notes.push(`Injecting: ${s.injection.description}`);
  await s.injection.start();
  let hypothesisHeld = true;

  try {
    const deadline = Date.now() + s.durationMs;
    while (Date.now() < deadline) {
      await sleep(s.sampleEveryMs);
      const guards = await sample(s.abortIf);
      const steady = await sample(s.steadyState);
      report.observations.push(...guards, ...steady);

      const tripped = guards.find((o) => !o.ok);
      if (tripped) {
        report.outcome = "aborted";
        report.notes.push(`Abort condition "${tripped.name}" hit with value ${tripped.value}.`);
        return report;
      }
      if (steady.some((o) => !o.ok)) hypothesisHeld = false;
    }
    report.outcome = hypothesisHeld ? "hypothesis-held" : "hypothesis-failed";
    return report;
  } finally {
    await s.injection.rollback();
    report.notes.push("Injection rolled back.");
  }
}

// Usage: block the primary database in one zone for checkout's canary tenant
declare const metrics: MetricsClient;
declare const networkPolicy: {
  denyEgress(service: string, target: string, zone: string): Promise<void>;
  restoreEgress(service: string, target: string, zone: string): Promise<void>;
};

const zoneDbOutage: GameDayScenario = {
  name: "Orders database primary unreachable from zone us-east-1a",
  hypothesis: "Checkout success stays above 99% and p99 latency below 800 ms while the database fails over.",
  steadyState: [
    { name: "checkout success rate", query: "checkout_success_ratio{tenant='canary'}[1m]", holds: (v) => v >= 0.99 },
    { name: "checkout p99 ms", query: "checkout_latency_p99_ms{tenant='canary'}[1m]", holds: (v) => v < 800 },
  ],
  abortIf: [
    { name: "global checkout success", query: "checkout_success_ratio[1m]", holds: (v) => v >= 0.97 },
    { name: "payment errors per minute", query: "payment_errors_total[1m]", holds: (v) => v < 50 },
  ],
  injection: {
    description: "Deny egress from checkout pods in us-east-1a to orders-db primary.",
    start: () => networkPolicy.denyEgress("checkout", "orders-db-primary", "us-east-1a"),
    rollback: () => networkPolicy.restoreEgress("checkout", "orders-db-primary", "us-east-1a"),
  },
  durationMs: 10 * 60_000,
  sampleEveryMs: 15_000,
};

const report = await runGameDay(zoneDbOutage, metrics);
console.log(report.outcome, report.notes);
```

El ejecutor se niega a empezar si el sistema ya no está sano, comprueba las condiciones de aborto en cada muestra y siempre revierte en un bloque `finally`, incluso si el muestreo lanza una excepción. Las verificaciones del estado estable codifican la hipótesis; las verificaciones de aborto codifican los límites de seguridad, y son deliberadamente más holgadas y amplias que la hipótesis. Lo que el código no puede capturar va en el balance: si la alerta le llegó a la persona correcta, cuánto tardó en entenderla y si el [Manual de operaciones](../manual-de-operaciones/) estaba bien.

## Cuándo usarlo

- Antes de depender de un mecanismo de recuperación que nunca has ejercitado, como la conmutación de zonas, la restauración de copias de seguridad o la evacuación de una región.
- Después de cambios arquitectónicos grandes, migraciones o dependencias nuevas.
- Para formar en un entorno de bajo riesgo a las personas ingenieras de guardia nuevas y a quienes comandan incidentes.
- Para validar que las alertas, los paneles y la [Monitorización sintética](../monitorización-sintética/) detectan los fallos que te importan.
- De forma periódica para los caminos críticos, para que los caminos de recuperación no se pudran en silencio.
- Cuando estás empezando con las pruebas de resiliencia y todavía no estás listo para experimentos automatizados continuos.

## Cuándo no usarlo

- Cuando el sistema tiene debilidades conocidas y sin corregir en el área que pondrías a prueba. Corrígelas primero; un día de simulacro debería poner a prueba tus creencias, no confirmar una brecha conocida a costa de tus clientes.
- Cuando no tienes una forma fiable de detener la inyección o de revertir.
- Cuando la monitorización es demasiado débil para saber si las personas usuarias se ven afectadas; estarías rompiendo cosas a ciegas.
- Durante los periodos punta del negocio, los congelamientos o mientras hay un incidente real en curso.
- Como sustituto de la [Ingeniería del caos](../ingeniería-del-caos/) continua en sistemas maduros donde los experimentos automatizados dan una cobertura más amplia y frecuente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Encuentra debilidades en los caminos de recuperación, la monitorización y la documentación antes que los clientes. | Puede causar un impacto real en los clientes si fallan las salvaguardas. |
| Forma a las personas, no solo a los sistemas, bajo un estrés realista pero controlado. | Cuesta un bloque de tiempo concentrado de varias personas ingenieras. |
| Construye una confianza justificada en lo que se afirma sobre la conmutación y la recuperación ante desastres. | Cubre solo los escenarios que a alguien se le ocurrió diseñar. |
| Saca a la luz problemas organizacionales como alertas mal dirigidas o una propiedad poco clara. | Los ejercicios anunciados pueden ser menos realistas porque todos están alertas y listos. |
| Los resultados son concretos y fáciles de priorizar. | Los hallazgos se desperdician si las acciones no se siguen como las de un postmortem. |

La tensión central está entre el realismo y la seguridad. Cuanto más se parezca el ejercicio a un fallo real (en producción, sin anunciar, con un alcance amplio), más enseña y más arriesga. La mayoría de los equipos deberían empezar en un entorno previo a producción o con un recorrido de mesa, pasar a producción con un radio de impacto diminuto y condiciones de aborto estrictas, y ampliar el alcance conforme crezca la confianza. Un día de simulacro que nunca arriesga nada por lo general no enseña nada; uno que arriesga demasiado se convierte en el incidente.

## Notas de implementación

- **Día de simulacro frente a ingeniería del caos.** La [Ingeniería del caos](../ingeniería-del-caos/) es la disciplina más amplia de experimentar con un sistema para construir confianza en su comportamiento, a menudo con experimentos continuos y automatizados. Un día de simulacro es un evento programado y centrado en las personas que puede usar las mismas herramientas pero se centra en ensayar la respuesta además de poner a prueba el sistema. Muchos equipos empiezan con días de simulacro y crecen hacia experimentos de caos continuos.
- **Día de simulacro frente a postmortem.** Un [Postmortem sin culpa](../postmortem-sin-culpa/) aprende de un fallo que te pasó; un día de simulacro crea el fallo para que puedas aprender según tu calendario. Usa el mismo formato de informe para ambos.
- **Empieza con ejercicios de mesa.** Hablar «la base de datos primaria ya no está, ¿qué haces?» no cuesta nada y a menudo revela que nadie sabe dónde están las copias de seguridad.
- **Haz medibles las condiciones de aborto** y más amplias que la hipótesis, y dale al director del juego autoridad unilateral para detener.
- **Rota los roles.** Deja que las personas ingenieras junior actúen como comandantes del incidente durante los días de simulacro; es el lugar más seguro para aprender.
- **Pon a prueba la dimensión humana.** Algunos ejercicios quitan a una persona clave («Pat va en un avión») para encontrar silos de conocimiento.
- **Sigue los hallazgos.** Cada sorpresa se convierte en una acción con un responsable, exactamente como las acciones de un postmortem.

## Usos conocidos

- Amazon hacía días de simulacro a mediados de los años 2000 bajo Jesse Robbins; hoy AWS describe los días de simulacro en la guía de su Well-Architected Framework.
- El programa Disaster Recovery Testing (DiRT) de Google lleva a cabo ejercicios en toda la empresa, descritos por Kripa Krishnan en ACM Queue.
- La práctica de caos de Netflix creció desde herramientas como Chaos Monkey hasta experimentos estructurados, documentados por Casey Rosenthal y Nora Jones.
- Muchos proveedores de nube hoy ofrecen servicios gestionados de inyección de fallos pensados para días de simulacro y experimentos de caos.

## Patrones relacionados

- [Ingeniería del caos](../ingeniería-del-caos/): la disciplina continua y experimental; los días de simulacro son su forma programada y centrada en el equipo.
- [Comando de incidentes](../comando-de-incidentes/): la estructura de respuesta que ensaya un día de simulacro.
- [Postmortem sin culpa](../postmortem-sin-culpa/): el formato de revisión que se usa para el balance.
- [Manual de operaciones](../manual-de-operaciones/): se valida, y a menudo se corrige, durante el ejercicio.
- [Conmutación por error](../conmutación-por-error/): un tema común de los días de simulacro, porque de otra forma rara vez se ejecuta.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): da los umbrales medibles para las hipótesis y las condiciones de aborto.
- [Monitorización sintética](../monitorización-sintética/): ayuda a detectar el impacto en las personas usuarias durante la inyección.
- [Interruptor automático](../interruptor-automático/): un mecanismo de resiliencia cuyo comportamiento real puede verificar un día de simulacro.

## Referencias y lecturas adicionales

- Jesse Robbins, Kripa Krishnan, John Allspaw y Tom Limoncelli, «Resilience Engineering: Learning to Embrace Failure», ACM Queue, volumen 10, núm. 9, 2012. <https://queue.acm.org/detail.cfm?id=2371297>
- Kripa Krishnan, «Weathering the Unexpected», ACM Queue, volumen 10, núm. 9, 2012. <https://queue.acm.org/detail.cfm?id=2371516>
- Casey Rosenthal y Nora Jones, *Chaos Engineering: System Resiliency in Practice*, O'Reilly, 2020.
- «Principles of Chaos Engineering». <https://principlesofchaos.org/>
- Amazon Web Services, AWS Well-Architected Framework, Reliability Pillar (días de simulacro).
- Microsoft, «Architecture strategies for designing a reliability testing strategy», Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/reliability-test>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 14, «Managing Incidents». <https://sre.google/sre-book/managing-incidents/>
- Wikipedia, «Chaos engineering». <https://en.wikipedia.org/wiki/Chaos_engineering>
