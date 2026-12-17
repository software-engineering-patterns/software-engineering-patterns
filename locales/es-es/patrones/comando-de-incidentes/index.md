---
title: Comando de incidentes
slug: comando-de-incidentes
category: devops
kind: pattern
summary: Durante un incidente grave, dale a una persona el trabajo explícito de coordinar la respuesta, separa ese trabajo de la corrección práctica y asigna otros roles claros para que muchas personas respondan como un solo equipo.
aliases:
  - Sistema de comando de incidentes
  - Comandante del incidente
  - Roles de gestión de incidentes
  - Incident Command
  - Incident Command System
  - Incident Commander
  - Incident Management Roles
tags:
  - incident-management
  - site-reliability-engineering
  - on-call
  - coordination
related:
  - postmortem-sin-culpa
  - manual-de-operaciones
  - día-de-simulacro
  - objetivo-de-nivel-de-servicio
  - señales-doradas
  - desarrollador-héroe
  - presupuesto-de-errores
---
# Comando de incidentes

## Resumen

El comando de incidentes es una estructura ligera para conducir un incidente grave. Una persona, quien comanda el incidente, coordina: fija las prioridades, asigna el trabajo, toma las decisiones y mantiene fluyendo la comunicación, mientras otras personas con roles nombrados investigan, corrigen y hablan con las partes interesadas. La estructura se toma prestada de los servicios de emergencia y escala desde una llamada de dos personas hasta una caída que involucra a docenas de personas ingenieras de varios equipos.

## También conocido como

Sistema de comando de incidentes (Incident Command System, ICS), modelo de comandante del incidente (Incident Commander, IC), roles de gestión de incidentes (Incident Management Roles). En la literatura de SRE a menudo se describe simplemente como «gestionar incidentes».

## Intención

Convertir a una multitud de personas bien intencionadas que responden en un equipo coordinado, para que el trabajo no se duplique, se tomen decisiones, no se tomen en paralelo acciones arriesgadas y las partes interesadas reciban actualizaciones regulares y precisas, todo mientras las personas con el conocimiento técnico más profundo se mantienen centradas en el problema.

## Problema

A las 02:40 la API de pagos empieza a devolver errores. Llaman al ingeniero de guardia, que abre un canal de chat y empieza a investigar. En veinte minutos el canal tiene treinta personas. Dos ingenieras deciden, cada una por su lado, revertir servicios distintos. Alguien reinicia el primario de la base de datos «a ver si ayuda» mientras otra persona está a la mitad de leer sus logs. Un director pide el estado cada cinco minutos en el mismo canal, y el ingeniero de guardia, que es la única persona con una teoría que funciona, deja de depurar para responder. Atención a clientes no tiene idea de qué decirles a quienes llaman. Nadie recuerda quién ha revisado ya el balanceador de carga.

Cada persona en ese canal es competente y está tratando de ayudar. El fallo es de coordinación. Sin roles explícitos, la persona más sénior o más ruidosa termina liderando, a menudo mientras también teclea comandos, y no hace bien ninguno de los dos trabajos. La información está dispersa, las decisiones son implícitas y la caída dura más de lo que el problema técnico requería. Después, nadie puede reconstruir quién hizo qué, lo que hace mucho más difícil un [Postmortem sin culpa](../postmortem-sin-culpa/) útil.

## Contexto y fuerzas

- **Depurar y coordinar compiten por la atención.** La persona más metida en los logs es la peor persona para además responder preguntas de estado y asignar trabajo.
- **Más personas respondiendo puede significar una recuperación más lenta.** Pasando de un puñado de personas, los grupos sin estructura duplican el trabajo y se estorban. El [tramo de control](https://en.wikipedia.org/wiki/Span_of_control) efectivo es limitado.
- **Las partes interesadas necesitan información.** Los directivos, atención a clientes y los clientes quieren actualizaciones, y si no las reciben con un calendario van a interrumpir a quienes responden para preguntar.
- **Los cambios durante un incidente son arriesgados.** Dos mitigaciones simultáneas pueden interactuar, y nadie puede saber cuál ayudó.
- **Los incidentes varían en tamaño.** Una estructura demasiado pesada se va a saltar en los incidentes pequeños; una demasiado ligera se va a derrumbar en los grandes.
- **La gente se cansa.** Los incidentes largos necesitan relevos, y los relevos pierden contexto a menos que la estructura lo preserve.

## Solución

Adopta un conjunto pequeño de roles bien conocidos y un protocolo sencillo, derivados del [Sistema de comando de incidentes](https://en.wikipedia.org/wiki/Incident_Command_System) que usan los bomberos y los responsables de emergencias en Estados Unidos desde los años setenta y que después estandarizó FEMA (la Federal Emergency Management Agency) como parte de su National Incident Management System.

Los participantes son:

- **Comandante del incidente (IC)**: es responsable del incidente. Lo declara, fija la severidad, asigna los roles, decide qué probar después, aprueba las acciones arriesgadas y decide cuándo termina. Algo crucial: el IC no depura ni teclea comandos; si tiene que hacerlo, primero entrega el mando.
- **Líder de operaciones (o personas expertas en la materia)**: las personas que de verdad investigan y mitigan. En los incidentes grandes, un líder de operaciones coordina varias líneas de trabajo para que el IC hable con una sola persona, no con diez.
- **Líder de comunicaciones**: escribe las actualizaciones internas, las publicaciones en la página de estado y los mensajes para atención a clientes, con una cadencia fija, para que las partes interesadas dejen de preguntarles directamente a quienes responden.
- **Escriba**: lleva un registro con marcas de tiempo de las observaciones, las decisiones y las acciones. Esto pasa a ser la línea de tiempo del postmortem.
- **Enlace** (opcional, para los incidentes grandes): coordina con otros equipos, proveedores o clientes.

El protocolo es igual de corto:

1. **Declara pronto.** Cualquiera puede declarar un incidente; bajarle la severidad es barato y empezar tarde es caro.
2. **Nombra al IC en voz alta.** «Yo soy quien comanda el incidente» en el canal elimina la ambigüedad.
3. **Asigna los roles de forma explícita.** Una persona por rol; en los incidentes pequeños una persona puede tener varios, pero el rol de IC nunca se combina con la depuración práctica.
4. **Usa una comunicación clara y de bucle cerrado.** El IC le asigna una tarea a una persona nombrada con un límite de tiempo, y esa persona confirma e informa de vuelta.
5. **Mitiga primero.** Restablece el servicio antes de encontrar la causa completa; a las 3:00, las reversiones y las conmutaciones por error le ganan a las correcciones elegantes.
6. **Entrega el mando formalmente.** Cuando cambia el IC, quien sale resume el estado, y quien entra anuncia que tiene el mando.
7. **Cierra de forma deliberada.** El IC declara resuelto el incidente y arranca el postmortem.

## Estructura

```mermaid
flowchart TB
    IC[Incident Commander] --> OPS[Operations lead]
    IC --> COMMS[Communications lead]
    IC --> SCRIBE[Scribe]
    IC --> LIAISON[Liaison]
    OPS --> SME1[Database engineer]
    OPS --> SME2[Payments engineer]
    OPS --> SME3[Network engineer]
    COMMS --> STATUS[Status page and support]
    COMMS --> EXEC[Leadership updates]
```

El árbol es una estructura de comunicación, no un organigrama. Un director que se une a la llamada es una parte interesada, atendida por el líder de comunicaciones, no por quien comanda. Las personas expertas en la materia le comunican sus hallazgos al líder de operaciones, que los resume para el IC. El escriba escucha todo y lo anota. Los incidentes pequeños colapsan el árbol: el IC también escribe las actualizaciones, y una o dos personas ingenieras hacen las operaciones. Los incidentes grandes lo expanden añadiendo líneas de trabajo bajo operaciones, cada una con su propio líder.

## Ejemplo

Las herramientas de incidentes suelen vivir en un bot de chat o en un servicio pequeño. Este TypeScript modela las reglas centrales: un solo comandante, asignación explícita de roles, un registro del escriba alimentado por cada acción, un recordatorio cuando una actualización de estado está atrasada y una entrega formal del mando.

```typescript
type Role = "commander" | "operations" | "communications" | "scribe" | "liaison";
type Severity = "SEV1" | "SEV2" | "SEV3";
type Phase = "investigating" | "mitigated" | "resolved";

interface LogEntry {
  at: Date;
  by: string;
  kind: "declared" | "role" | "decision" | "action" | "update" | "handoff" | "phase";
  text: string;
}

export class IncidentError extends Error {}

export class Incident {
  private readonly roles = new Map<Role, string>();
  private readonly log: LogEntry[] = [];
  private phase: Phase = "investigating";
  private lastUpdateAt: Date;

  constructor(
    readonly id: string,
    readonly title: string,
    private severity: Severity,
    declaredBy: string,
    private readonly updateEveryMinutes: Record<Severity, number> = { SEV1: 15, SEV2: 30, SEV3: 60 },
    private readonly now: () => Date = () => new Date(),
  ) {
    this.roles.set("commander", declaredBy);
    this.lastUpdateAt = this.now();
    this.record(declaredBy, "declared", `${severity} declared: ${title}. ${declaredBy} has command.`);
  }

  get commander(): string {
    return this.roles.get("commander")!;
  }

  assign(by: string, role: Exclude<Role, "commander">, person: string): void {
    this.requireCommander(by);
    if (person === this.commander) {
      throw new IncidentError("The commander coordinates; assign hands-on roles to someone else.");
    }
    this.roles.set(role, person);
    this.record(by, "role", `${person} is ${role} lead.`);
  }

  handOff(by: string, to: string, summary: string): void {
    this.requireCommander(by);
    this.record(by, "handoff", `Handing command to ${to}. State: ${summary}`);
    for (const [role, person] of this.roles) if (person === to && role !== "commander") this.roles.delete(role);
    this.roles.set("commander", to);
    this.record(to, "handoff", `${to} has command.`);
  }

  decide(by: string, decision: string): void {
    this.requireCommander(by);
    this.record(by, "decision", decision);
  }

  act(by: string, action: string): void {
    this.record(by, "action", action);
  }

  postUpdate(by: string, text: string): void {
    const allowed = [this.commander, this.roles.get("communications")];
    if (!allowed.includes(by)) throw new IncidentError("Updates go through the communications lead or commander.");
    this.lastUpdateAt = this.now();
    this.record(by, "update", text);
  }

  setPhase(by: string, phase: Phase): void {
    this.requireCommander(by);
    this.phase = phase;
    this.record(by, "phase", `Incident is now ${phase}.`);
  }

  setSeverity(by: string, severity: Severity): void {
    this.requireCommander(by);
    this.severity = severity;
    this.record(by, "decision", `Severity changed to ${severity}.`);
  }

  updateOverdueByMinutes(): number {
    if (this.phase === "resolved") return 0;
    const elapsed = (this.now().getTime() - this.lastUpdateAt.getTime()) / 60_000;
    return Math.max(0, Math.floor(elapsed - this.updateEveryMinutes[this.severity]));
  }

  timeline(): readonly LogEntry[] {
    return this.log;
  }

  private requireCommander(by: string): void {
    if (by !== this.commander) throw new IncidentError(`Only the commander (${this.commander}) can do that.`);
  }

  private record(by: string, kind: LogEntry["kind"], text: string): void {
    this.log.push({ at: this.now(), by, kind, text });
  }
}

// Usage: a payments outage in the small hours
let clock = new Date("2026-05-02T02:40:00Z");
const tick = (minutes: number) => (clock = new Date(clock.getTime() + minutes * 60_000));

const incident = new Incident("INC-3107", "Payments API 5xx errors", "SEV1", "amara", undefined, () => clock);
incident.assign("amara", "operations", "jonas");
incident.assign("amara", "communications", "li");
incident.assign("amara", "scribe", "priya");

incident.act("jonas", "Error rate began at 02:31, same minute as deploy payments-api v412.");
incident.decide("amara", "Roll back payments-api to v411. No other changes until the rollback completes.");
tick(9);
incident.postUpdate("li", "Investigating elevated payment failures. Next update by 03:05.");
tick(12);
incident.act("jonas", "Rollback complete; error rate back under 0.1%.");
incident.setPhase("amara", "mitigated");

tick(20);
if (incident.updateOverdueByMinutes() > 0) console.log("Reminder: stakeholder update is overdue.");

incident.handOff("amara", "sam", "Mitigated by rollback of v412; root cause unknown; monitoring for 30 minutes.");
incident.setPhase("sam", "resolved");
console.table(incident.timeline());
```

La clase hace cumplir los hábitos que más importan: solo quien comanda toma decisiones y cambia de fase, a quien comanda no se le puede asignar además un rol práctico, las actualizaciones para las partes interesadas pasan por un solo canal con una cadencia que depende de la severidad, y la entrega del mando es explícita y queda registrada. Todo termina en una línea de tiempo que el escriba y quien escribe el postmortem pueden usar directamente.

## Cuándo usarlo

- Cualquier incidente con impacto en los clientes que necesite a más de una persona respondiendo.
- Los incidentes que cruzan las fronteras entre equipos, donde nadie tiene de forma natural autoridad sobre todas las personas involucradas.
- Los incidentes largos que van a necesitar relevos de turno.
- Los incidentes de seguridad y los eventos de pérdida de datos, donde las decisiones tienen peso legal o regulatorio y deben quedar registradas.
- Los eventos planificados de alto riesgo, como una migración grande o un [Día de simulacro](../día-de-simulacro/), conducidos como si fueran incidentes para que los roles se practiquen.

## Cuándo no usarlo

- Una sola alerta que una persona ingeniera puede resolver en minutos siguiendo un [Manual de operaciones](../manual-de-operaciones/); los roles formales añaden ceremonia sin ningún beneficio.
- Los problemas de combustión lenta, como un deterioro gradual del rendimiento, que se gestionan mejor como trabajo ordinario priorizado.
- Como estructura de gestión permanente. La autoridad de mando dura lo que dura el incidente y termina cuando se cierra.
- Cuando nadie ha recibido formación. Un IC sin formación bajo presión a menudo vuelve a depurar; practica primero, aunque sea con ejercicios de mesa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una sola persona que decide de forma clara evita acciones en conflicto. | Aparta a una persona sénior o bien formada del trabajo práctico. |
| Quienes responden pueden concentrarse porque un rol dedicado atiende a las partes interesadas. | Añade un proceso visible que puede sentirse burocrático en los incidentes pequeños. |
| Escala añadiendo capas en lugar de añadir caos. | Requiere formación y práctica para funcionar bajo estrés real. |
| Produce como efecto secundario una línea de tiempo precisa para el postmortem. | Un mal IC puede hacer más lenta la respuesta al condicionar cada acción a su aprobación. |
| Las entregas formales del mando hacen soportables los incidentes largos. | La autoridad durante los incidentes puede chocar con la jerarquía normal del equipo. |

La tensión central está entre la experiencia y la coordinación. Tu mejor persona ingeniera a menudo es la que más quiere liderar y la que más necesitas en el teclado. El comando de incidentes resuelve esto haciendo de la coordinación una habilidad distinta y respetada: el IC no necesita ser la persona más sénior ni la más experta, solo la que sostiene la imagen completa. Los equipos que adoptan el patrón suelen encontrar que un IC tranquilo y con práctica acorta los incidentes más que cualquier experto individual.

## Notas de implementación

- **Mantén una rotación de IC formados**, separada de la rotación de guardia de ingeniería o superpuesta a ella, para que siempre haya alguien disponible para comandar los incidentes grandes.
- **Define niveles de severidad** con criterios concretos atados al impacto en los clientes o a un [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/), y ata la cadencia de actualizaciones y los roles requeridos a la severidad.
- **Usa un solo canal y una sola llamada** por incidente. Las conversaciones paralelas van en hilos o en canales de líneas de trabajo aparte que gestiona el líder de operaciones.
- **Pregunta «¿Hay alguna objeción fuerte?»** antes de las acciones arriesgadas. Es una forma rápida de sacar a la luz las preocupaciones sin abrir un debate.
- **Publica listas de verificación de los roles** para que un escriba o un líder de comunicaciones recién asignado sepa exactamente qué hacer.
- **Prefiere las mitigaciones reversibles**: reversiones, indicadores de funcionalidades, conmutación por error. Registra cada una con una marca de tiempo para poder juzgar su efecto.
- **Vigila las [Señales doradas](../señales-doradas/)** en un panel compartido para que todos razonen a partir de los mismos datos.
- **Practica.** Haz ejercicios de mesa y días de simulacro con roles explícitos; la primera vez que alguien sea IC no debería ser a las 3:00.

## Usos conocidos

- El Sistema de comando de incidentes, desarrollado después de los incendios forestales de California en los años setenta, es el estándar para la respuesta a emergencias en todo Estados Unidos y se enseña mediante cursos de FEMA como IS-100.
- La organización de SRE de Google describe una estructura de comando de incidentes con los roles de comandante del incidente, operaciones, comunicaciones y planificación en *Site Reliability Engineering*, capítulo 14.
- PagerDuty publica su proceso de respuesta a incidentes, incluidos los roles de comandante del incidente, escriba y experto en la materia, como una guía abierta.
- El Incident Management Handbook de Atlassian describe una estructura de roles similar.

## Patrones relacionados

- [Postmortem sin culpa](../postmortem-sin-culpa/): el aprendizaje que sigue; el registro del escriba se convierte en su línea de tiempo.
- [Manual de operaciones](../manual-de-operaciones/): les da a quienes responden procedimientos conocidos para que el IC pueda delegar con confianza.
- [Día de simulacro](../día-de-simulacro/): ensaya los incidentes, incluidos los roles de comando mismos.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): define el impacto en las personas usuarias que fija la severidad.
- [Presupuesto de errores](../presupuesto-de-errores/): ayuda a decidir cuánto riesgo es aceptable durante la mitigación y después.
- [Señales doradas](../señales-doradas/): la vista compartida de la salud del servicio que vigilan quienes responden durante el incidente.
- [Desarrollador héroe](../desarrollador-héroe/): el antipatrón que esto reemplaza, donde una sola persona coordina y corrige, sola.

## Referencias y lecturas adicionales

- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 14, «Managing Incidents». <https://sre.google/sre-book/managing-incidents/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne (editores), *The Site Reliability Workbook*, O'Reilly, 2018, capítulo 9, «Incident Response». <https://sre.google/workbook/incident-response/>
- PagerDuty, documentación de «Incident Response», incluido «Different Roles». <https://docs.pagerduty.com/ops-guides/incident-response-guide/different-roles>
- FEMA, «IS-100.c: Introduction to the Incident Command System», Emergency Management Institute. <https://training.fema.gov/programs/independent-study/courseoverview.aspx?code=IS-100.c&lang=en>
- Atlassian, Incident Management Handbook. <https://www.atlassian.com/incident-management/handbook>
- Wikipedia, «Incident Command System». <https://en.wikipedia.org/wiki/Incident_Command_System>
- Jesse Robbins, Kripa Krishnan, John Allspaw y Tom Limoncelli, «Resilience Engineering: Learning to Embrace Failure», ACM Queue, volumen 10, núm. 9, 2012. <https://queue.acm.org/detail.cfm?id=2371297>
