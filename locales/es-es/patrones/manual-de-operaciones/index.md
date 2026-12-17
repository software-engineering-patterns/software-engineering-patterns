---
title: Manual de operaciones
slug: manual-de-operaciones
category: devops
kind: pattern
summary: Escribe por adelantado los pasos concretos para diagnosticar y gestionar una situación operativa específica, enlázalos desde la alerta que la señala y automatiza los pasos conforme se estabilizan.
aliases:
  - Playbook
  - Procedimiento operativo estándar
  - Runbook
  - Standard Operating Procedure
tags:
  - site-reliability-engineering
  - incident-response
  - on-call
  - automation
related:
  - comando-de-incidentes
  - postmortem-sin-culpa
  - día-de-simulacro
  - documentación-como-código
  - objetivo-de-nivel-de-servicio
  - señales-doradas
  - monitorización-sintética
  - infraestructura-como-código
---
# Manual de operaciones

## Resumen

Un manual de operaciones (runbook) es un procedimiento escrito para una situación operativa: qué significa una alerta, cómo confirmar el problema, qué comprobar, qué acciones son seguras y cuándo escalar. Lo escriben en condiciones tranquilas personas que entienden el sistema, para que quien esté de guardia a las 3:00 pueda actuar rápido y de forma segura sin redescubrirlo todo. Los buenos manuales de operaciones se enlazan directamente desde las alertas, se guardan junto al código, se prueban en la práctica y poco a poco se convierten en automatización.

## También conocido como

Playbook (el término que usan los libros de SRE de Google para la guía específica de cada alerta), y [procedimiento operativo estándar](https://en.wikipedia.org/wiki/Standard_operating_procedure) (Standard Operating Procedure) en los entornos de operaciones más formales. Algunas organizaciones distinguen ambos: un runbook para las tareas rutinarias y repetibles, un playbook para responder a una clase de incidentes. Esta entrada cubre ambos, porque el patrón es el mismo.

## Intención

Reducir el tiempo y el riesgo de gestionar situaciones operativas conocidas capturando el conocimiento experto como pasos explícitos, accionables y verificados, disponibles justo donde y cuando quien responde los necesita.

## Problema

Una plataforma de entrega de comida llama a su ingeniera de guardia a las 2:40: `PaymentEventsConsumerLag high`. Ella entró al equipo hace tres semanas. La alerta no tiene descripción. Abre el panel del consumidor y ve que el retraso sube, pero no sabe si es urgente, si afecta a los clientes ni cuáles son las causas habituales. Busca en el historial del chat y encuentra un hilo de hace ocho meses donde alguien reinició «el consumidor» y las cosas mejoraron. Lo reinicia. El retraso baja durante cinco minutos y después vuelve a subir. A las 3:30 despierta a un ingeniero sénior, que lo sabe de inmediato: un mensaje venenoso está atascado al inicio de una partición, y la solución es moverlo al tema de mensajes muertos con un comando de administración y después añadir una regla de reintento. El ingeniero sénior ya ha hecho esto cuatro veces. El conocimiento vivía en la cabeza de una persona.

Cada repetición de este incidente cuesta una hora de servicio degradado, el sueño de dos personas y una acción improvisada arriesgada. Peor aún, el reinicio que pareció ayudar era dañino: disparó un rebalanceo que también detuvo por un momento las particiones sanas.

## Contexto y fuerzas

- **El estrés degrada el juicio.** Las personas despertadas de noche, bajo presión, con clientes afectados, cometen errores que nunca cometerían de día. Las listas de verificación ayudan, como documenta Atul Gawande en *The Checklist Manifesto*.
- **La experiencia está distribuida de forma desigual.** Las rotaciones de guardia incluyen a integrantes nuevos del equipo y a personas de otros equipos que conocen un servicio solo por sus paneles.
- **El tiempo importa.** La introducción del libro de SRE informa de que registrar las buenas prácticas en un playbook por adelantado produjo una mejora de alrededor del triple en el tiempo medio de reparación comparado con improvisar.
- **Los sistemas cambian.** Un manual escrito para la arquitectura del año pasado puede ser activamente peligroso hoy.
- **Escribir es barato; mantener no.** Cien manuales que nadie revisa se van a pudrir más rápido que los sistemas que describen.
- **La repetición señala automatización.** Un procedimiento que se sigue a mano cada semana es [trabajo penoso](https://sre.google/sre-book/eliminating-toil/) (toil), y el manual que lo describe es una especificación del programa que debería reemplazarlo.
- **No toda situación se puede poner en un script.** Los fallos nuevos necesitan diagnóstico y criterio, no una receta.

## Solución

Para cada alerta y cada tarea operativa recurrente, escribe un procedimiento corto y específico y ponlo donde quien responde va a buscar primero: en la alerta misma.

Un manual de operaciones útil contiene:

- **Título y disparador**: qué alerta o situación cubre, y un enlace de vuelta a esa alerta.
- **Impacto**: qué viven las personas usuarias cuando esto se dispara, y lo urgente que es. Esto permite a quien responde decidir rápido si declarar un incidente y llamar al [Comando de incidentes](../comando-de-incidentes/).
- **Diagnóstico**: verificaciones concretas con los comandos, las consultas o los enlaces a paneles exactos, y lo que significa cada resultado. Ordénalas de la más probable y barata a la menos probable y más cara.
- **Mitigación**: acciones que reducen rápido y de forma segura el impacto en las personas usuarias, como revertir, conmutar por error, escalar hacia fuera o desactivar una funcionalidad, cada una con sus riesgos y con cómo verificar que funcionó.
- **Escalado**: cuándo dejar de seguir el manual y a quién llamar, incluidas las personas dueñas de las dependencias.
- **Contexto**: unas cuantas líneas sobre cómo funciona el componente y enlaces a los documentos de arquitectura, para quienes necesiten razonar más allá de los pasos.
- **Metadatos**: responsable, fecha de la última revisión y última vez que se usó.

Los participantes son:

- **Alerta**: lleva un enlace a su manual, por ejemplo en una anotación como `runbook_url`.
- **Manual de operaciones**: el documento, versionado junto con el servicio e idealmente revisado como código ([Documentación como código](../documentación-como-código/)).
- **Quien responde**: la persona ingeniera de guardia que lo sigue y registra lo que hizo.
- **Automatización**: scripts o herramientas que implementan pasos, empezando por diagnósticos de solo lectura y avanzando hacia remediaciones seguras.
- **Bucle de retroalimentación**: los postmortems, los días de simulacro y cada turno de guardia actualizan el manual cuando la realidad difiere de la página.

Los manuales de operaciones evolucionan a lo largo de un espectro: una página escrita, después una página con comandos para copiar y pegar, después una herramienta que ejecuta los diagnósticos y ofrece remediaciones para aprobar y, por último, una remediación por completo automatizada donde la alerta ya no necesita a una persona.

## Estructura

```mermaid
flowchart LR
    Alert[Alert fires] -->|runbook_url| RB[Runbook]
    RB --> Diag[Diagnostic steps]
    Diag --> Decide{Known cause?}
    Decide -->|yes| Mit[Mitigation steps]
    Decide -->|no| Esc[Escalate or declare incident]
    Mit --> Verify{Impact gone?}
    Verify -->|yes| Record[Record actions in timeline]
    Verify -->|no| Esc
    Record --> Review[Postmortem and runbook update]
    Esc --> Review
    Review -->|edits and automation| RB
```

La alerta enlaza directo a su manual. Quien responde ejecuta los diagnósticos, que identifican una causa conocida con una mitigación documentada o muestran que la situación es nueva, en cuyo caso el trabajo del manual es pasar rápido al escalado. Cada uso termina con un registro de lo que pasó, y la revisión que sigue devuelve correcciones y automatización nueva al manual.

## Ejemplo

Los manuales de operaciones suelen empezar como Markdown, y eso está bien. Una vez que los pasos se estabilizan, codificarlos como código te da procedimientos tipados, probables y auditables. El TypeScript de abajo modela un manual como una secuencia de pasos, donde los pasos de diagnóstico se ejecutan automáticamente y en solo lectura, y los pasos que modifican requieren la confirmación explícita de quien responde. Cada paso se escribe en la línea de tiempo del incidente.

```typescript
type StepKind = "diagnostic" | "mitigation";

interface StepContext {
  incidentId: string;
  responder: string;
  findings: Map<string, unknown>;
  confirm(question: string): Promise<boolean>;
  log(message: string): Promise<void>;
}

interface RunbookStep {
  id: string;
  kind: StepKind;
  description: string;
  applies?(ctx: StepContext): boolean; // skip steps that do not match the findings
  // Returns "continue", "stop" (resolved), or "escalate".
  run(ctx: StepContext): Promise<"continue" | "stop" | "escalate">;
}

interface Runbook {
  id: string;
  alert: string;
  owner: string;
  lastReviewed: string;
  impact: string;
  escalateTo: string;
  steps: readonly RunbookStep[];
}

export async function execute(runbook: Runbook, ctx: StepContext): Promise<"resolved" | "escalated" | "completed"> {
  await ctx.log(`Started runbook ${runbook.id} (reviewed ${runbook.lastReviewed}). Impact: ${runbook.impact}`);
  for (const step of runbook.steps) {
    if (step.applies && !step.applies(ctx)) continue;
    if (step.kind === "mitigation") {
      const ok = await ctx.confirm(`${step.description}. Run this now?`);
      if (!ok) {
        await ctx.log(`Skipped ${step.id} at responder's request`);
        continue;
      }
    }
    await ctx.log(`Running ${step.id}: ${step.description}`);
    const outcome = await step.run(ctx);
    if (outcome === "stop") {
      await ctx.log(`Resolved by ${step.id}`);
      return "resolved";
    }
    if (outcome === "escalate") {
      await ctx.log(`Escalating to ${runbook.escalateTo} after ${step.id}`);
      return "escalated";
    }
  }
  return "completed";
}
```

Aquí está el manual para la alerta de retraso del consumidor del problema, con el conocimiento del ingeniero sénior puesto por escrito. Los diagnósticos distinguen un mensaje venenoso (una partición atascada) de la falta de capacidad (todas las particiones con retraso), y solo entonces proponen la acción correspondiente.

```typescript
interface PartitionLag { partition: number; lag: number; committedOffsetAgeSeconds: number }

declare const kafkaAdmin: {
  consumerLag(group: string): Promise<PartitionLag[]>;
  moveHeadToDeadLetter(group: string, topic: string, partition: number): Promise<{ offset: number }>;
};
declare const deployments: { scale(service: string, replicas: number): Promise<void>; replicas(service: string): Promise<number> };

const GROUP = "payment-events-consumer";
const TOPIC = "payment-events";

export const paymentConsumerLag: Runbook = {
  id: "payment-events-consumer-lag",
  alert: "PaymentEventsConsumerLag",
  owner: "payments-platform",
  lastReviewed: "2024-10-02",
  impact: "Order status updates and receipts are delayed; payments themselves still succeed.",
  escalateTo: "payments-platform secondary on-call",
  steps: [
    {
      id: "classify-lag",
      kind: "diagnostic",
      description: "Check whether lag is on one partition (stuck) or all partitions (capacity)",
      async run(ctx) {
        const lags = await kafkaAdmin.consumerLag(GROUP);
        const stuck = lags.filter((p) => p.lag > 1_000 && p.committedOffsetAgeSeconds > 300);
        ctx.findings.set("stuckPartitions", stuck.map((p) => p.partition));
        ctx.findings.set("allLagging", lags.every((p) => p.lag > 1_000));
        await ctx.log(`Stuck partitions: ${stuck.map((p) => p.partition).join(", ") || "none"}`);
        return "continue";
      },
    },
    {
      id: "skip-poison-message",
      kind: "mitigation",
      description: "Move the head message of each stuck partition to the dead-letter topic (do NOT restart the consumer)",
      applies(ctx) {
        const stuck = ctx.findings.get("stuckPartitions") as number[];
        return stuck.length > 0 && stuck.length <= 2; // the poison-message pattern
      },
      async run(ctx) {
        const stuck = ctx.findings.get("stuckPartitions") as number[];
        for (const partition of stuck) {
          const { offset } = await kafkaAdmin.moveHeadToDeadLetter(GROUP, TOPIC, partition);
          await ctx.log(`Moved partition ${partition} offset ${offset} to dead-letter topic`);
        }
        return "stop";
      },
    },
    {
      id: "scale-out",
      kind: "mitigation",
      description: "All partitions lagging: scale the consumer by 50% (max 12 replicas, one per partition)",
      async run(ctx) {
        if (ctx.findings.get("allLagging") !== true) return "escalate"; // unknown shape of lag
        const current = await deployments.replicas(GROUP);
        const target = Math.min(12, Math.ceil(current * 1.5));
        if (target === current) return "escalate";
        await deployments.scale(GROUP, target);
        await ctx.log(`Scaled from ${current} to ${target} replicas; watch lag for 10 minutes`);
        return "stop";
      },
    },
  ],
};
```

La nota «do NOT restart the consumer» codifica la lección del incidente donde un reinicio empeoró las cosas. Como el manual vive en el repositorio del servicio, el pull request que cambia el número de particiones o el comportamiento del consumidor es también donde quienes revisan ven el manual que depende de ellos. Los mismos pasos se pueden exponer en una herramienta de chat o en una interfaz de línea de comandos, para que quien responde pueda seguirlos desde el teléfono.

## Cuándo usarlo

- Una alerta se puede disparar, y quien responda puede ser alguien que no construyó el servicio.
- Una situación operativa se repite: un modo de fallo conocido, una rotación de certificados, una conmutación por error, un relleno de datos.
- Una tarea es lo bastante arriesgada o rara como para que la gente olvide los detalles entre una vez y otra, como una conmutación regional o la restauración de una base de datos.
- Quieres repartir la guardia en una rotación más grande, incluidas personas ingenieras más nuevas, sin aumentar el riesgo.
- Vas en camino a automatizar un procedimiento manual y primero necesitas una especificación acordada.

## Cuándo no usarlo

- Como sustituto de corregir la causa. Si el mismo manual se ejecuta cada semana, el manual está documentando un bug o trabajo penoso; automatiza o elimina el problema.
- Para los incidentes nuevos. Un manual no puede anticiparlo todo; intentar escribir uno para cada fallo concebible produce una biblioteca en la que nadie puede buscar. Invierte en buenos diagnósticos, en las [Señales doradas](../señales-doradas/) y en el escalado.
- Cuando nadie es responsable de él ni lo revisa. Un manual desactualizado que le dice a quien responde que conmute a una región dada de baja es peor que no tener ninguno.
- Como una narración larga. Si quien responde tiene que leer tres páginas para encontrar la primera acción, reescríbelo.
- Para las alertas que no deberían existir. Si el primer paso del manual es «ignora esto a menos que dure una hora», corrige la alerta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Acorta el tiempo para mitigar los modos de fallo conocidos | Debe mantenerse conforme cambia el sistema, o pasa a ser peligroso |
| Permite a quienes tienen menos experiencia actuar de forma segura | Puede fomentar seguir los pasos de forma mecánica cuando se necesita criterio |
| Captura el conocimiento tribal antes de que la gente se vaya | Escribir buenos manuales le quita tiempo a gente que ya está ocupada |
| Crea una especificación para la automatización | Las colecciones grandes de manuales se vuelven difíciles de buscar y poco fiables |
| Hace consistentes y auditables las acciones durante los incidentes | Quien responde puede dejar de explorar una vez que se acaban los pasos del manual |

La tensión central está entre la receta y el entendimiento. Un manual es más valioso cuando es lo bastante específico para seguirlo medio dormido, pero las situaciones que más duelen son las que no coinciden con ninguna receta. Resuélvelo manteniendo los manuales cortos y específicos para las situaciones conocidas, incluyendo siempre el «por qué» junto al «qué» para que quien responde pueda razonar cuando se acaben los pasos, y escribiendo un punto claro de escalado en cada manual para que seguirlo nunca se convierta en una razón para tardar en pedir ayuda.

## Notas de implementación

- **Enlaza cada alerta que llama a alguien con un manual.** Muchos equipos hacen de la URL del manual un campo obligatorio para cualquier alerta que pueda llamar a alguien, y tratan la falta de enlace como una verificación fallida en la revisión de la configuración de alertas.
- **Empieza con la primera acción.** Pon el impacto y el primer paso de diagnóstico arriba del todo. El contexto va al final.
- **Deja los comandos listos para copiar y pegar.** Incluye los comandos exactos con los marcadores de posición claramente señalados, y enlaces a paneles y consultas de logs ya filtrados.
- **Marca los pasos peligrosos.** Di qué acciones son irreversibles, cuáles necesitan a una segunda persona y cómo revertir.
- **Guarda los manuales junto con el código.** Tratarlos como [Documentación como código](../documentación-como-código/) significa que se versionan, se revisan y se actualizan en el mismo pull request que el cambio que los vuelve incorrectos.
- **Practícalos.** Un [Día de simulacro](../día-de-simulacro/) que inyecta el fallo y pone a alguien a seguir el manual es la única prueba fiable de que funciona.
- **Actualízalos después de cada uso.** Termina cada revisión de incidente con «¿qué estaba mal o faltaba en el manual?». El [Postmortem sin culpa](../postmortem-sin-culpa/) es el lugar natural.
- **Automatiza de forma progresiva.** Automatiza primero los diagnósticos de solo lectura, porque son seguros y ahorran más tiempo. Añade después las remediaciones confirmadas. Automatiza por completo solo las acciones bien entendidas, idempotentes y acotadas, y conserva una descripción legible por personas de lo que hace la automatización.
- **Registra una fecha de revisión.** Marca los manuales que no se han revisado en seis meses, y aquellos cuyo servicio ha cambiado mucho desde entonces.

## Usos conocidos

- Los equipos de SRE de Google mantienen entradas de playbook para las alertas, como se describe en el libro de SRE y en el capítulo de guardias del *Site Reliability Workbook*.
- Los despliegues de Prometheus Alertmanager comúnmente adjuntan una anotación `runbook_url` a las reglas de alerta, y las alertas de kube-prometheus que mantiene la comunidad enlazan a manuales publicados para cada regla.
- AWS Systems Manager Automation ejecuta runbooks (antes llamados Automation documents) que realizan tareas operativas sobre recursos de AWS.
- Azure Automation ejecuta runbooks de PowerShell y Python para tareas operativas y de remediación.
- PagerDuty Runbook Automation, basado en Rundeck, permite a quienes responden ejecutar procedimientos predefinidos desde un incidente.

## Patrones relacionados

- [Comando de incidentes](../comando-de-incidentes/): coordina a las personas durante un incidente mayor; los manuales guían las acciones técnicas dentro de él.
- [Postmortem sin culpa](../postmortem-sin-culpa/): encuentra lo que salió mal y devuelve correcciones a los manuales.
- [Día de simulacro](../día-de-simulacro/): ensaya los fallos para que los manuales se prueben antes de necesitarlos.
- [Documentación como código](../documentación-como-código/): la forma de guardar, revisar y versionar los manuales junto al servicio.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): las alertas basadas en SLO le dicen a quien responde lo urgente que es la situación; el manual dice qué hacer.
- [Señales doradas](../señales-doradas/): los paneles desde los que suelen partir los pasos de diagnóstico de un manual.
- [Monitorización sintética](../monitorización-sintética/): las verificaciones sintéticas que fallan deberían enlazar a un manual igual que cualquier otra alerta que llama a alguien.
- [Infraestructura como código](../infraestructura-como-código/): el destino de muchos pasos de un manual una vez que se automatizan como cambios declarativos y revisados.

## Referencias y lecturas adicionales

- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016. Consulta la introducción sobre los playbooks y el tiempo medio de reparación, y el capítulo 11, «Being On-Call». <https://sre.google/sre-book/being-on-call/>
- El mismo libro, capítulo 5, «Eliminating Toil». <https://sre.google/sre-book/eliminating-toil/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne (editores), *The Site Reliability Workbook: Practical Ways to Implement SRE*, O'Reilly, 2018, capítulo «On-Call». <https://sre.google/workbook/on-call/>
- Atul Gawande, *The Checklist Manifesto: How to Get Things Right*, Metropolitan Books, 2009. <https://www.atulgawande.com/book/the-checklist-manifesto/>
- Thomas A. Limoncelli, Strata R. Chalup y Christina J. Hogan, *The Practice of Cloud System Administration: Designing and Operating Large Distributed Systems*, volumen 2, Addison-Wesley, 2014.
- Amazon Web Services, «Creating your own runbooks», AWS Systems Manager User Guide. <https://docs.aws.amazon.com/systems-manager/latest/userguide/automation-documents.html>
- Microsoft, «Azure Automation runbook types». <https://learn.microsoft.com/en-us/azure/automation/automation-runbook-types>
- PagerDuty, documentación de «PagerDuty Incident Response». <https://response.pagerduty.com/>
- Wikipedia, «Runbook». <https://en.wikipedia.org/wiki/Runbook>
