---
title: Dogfooding
slug: dogfooding
category: organizational
kind: pattern
summary: Las personas que construyen un producto lo usan ellas mismas, para trabajo real y antes que los clientes, para que sean las primeras en sentir sus defectos y su fricción.
aliases:
  - Comerse tu propia comida para perros
  - Beberse tu propio champán
  - Autoalojamiento
  - Dogfooding
  - Eating your own dog food
  - Drinking your own champagne
  - Self-hosting
tags:
  - feedback
  - product-quality
  - release-management
  - engineering-culture
related:
  - lanzamiento-canario
  - interruptor-de-funcionalidades
  - lanzamiento-oscuro
  - camino-dorado
  - equipo-de-plataforma
  - encuesta-de-experiencia-de-desarrollo
  - producto-mínimo-viable
  - entrega-continua
---
# Dogfooding

## Resumen

El dogfooding significa que la organización que construye un producto usa ese producto ella misma, para su propio trabajo real, y por lo general antes de que lo reciban los clientes externos. Quienes construyen se convierten en los primeros usuarios y los más exigentes. Los bugs, las funcionalidades que faltan y las molestias diarias salen a la luz pronto, frente a las personas que pueden corregirlos, en lugar de llegar después como tickets de soporte.

## También conocido como

[Comerse tu propia comida para perros](https://en.wikipedia.org/wiki/Eating_your_own_dog_food) (Eating your own dog food), la frase completa. «Beberse tu propio champán» (Drinking your own champagne) e «icecreaming» se propusieron como alternativas más amables. «Autoalojamiento» (Self-hosting) es el término neutral, y en los compiladores tiene un significado específico: un [compilador autoalojado](https://en.wikipedia.org/wiki/Self-hosting_(compilers)) se compila a sí mismo. Los desarrolladores de mainframes de IBM han usado «comerse su propia cocina» (eating our own cooking).

## Intención

Poner a quienes construyen el producto en el asiento de la persona usuaria para trabajo real y sostenido, para que los problemas de calidad y la fricción de usabilidad creen una presión directa y personal sobre el equipo que puede eliminarlos.

## Problema

Considera una empresa que construye un producto de chat de equipo y coordinación de incidentes. Los ingenieros trabajan duro, la suite de pruebas está en verde, el pipeline de [Entrega continua](../entrega-continua/) entrega varias veces al día. Internamente, sin embargo, los ingenieros se coordinan con la herramienta de chat de un competidor, y los incidentes de guardia se llevan en otro producto más. Nadie del equipo usa su propio producto para algo más que una prueba de humo.

Las consecuencias aparecen despacio. La búsqueda en hilos largos es lenta una vez que un canal tiene un año de historia, pero ningún dato de prueba tiene un año de historia. Las notificaciones con una conexión móvil inestable llegan dos veces o nunca, lo que nadie nota con el Wi-Fi de la oficina y una cuenta de prueba. El flujo de «iniciar un incidente» tiene siete pasos, lo que parecía bien en una revisión de diseño y resulta insoportable a las tres de la mañana. Cada problema termina llegando al equipo como un ticket de soporte, filtrado por un agente de soporte, semanas después de escribir el código, y compite en el backlog contra funcionalidades nuevas que un responsable de producto puede mostrar.

Las pruebas automatizadas verifican lo que pensaste especificar. Los estudios de usabilidad y los programas beta observan a otras personas por periodos cortos. Ninguno les da a quienes construyen la experiencia vivida de depender del producto cuando importa. El equipo necesita un bucle de retroalimentación continuo, realista y personal.

## Contexto y fuerzas

- **Los modelos mentales de quienes construyen difieren de los de las personas usuarias.** Los ingenieros saben dónde vive cada configuración y qué significa cada error; el uso real expone lo que ya no ven.
- **Las condiciones realistas son difíciles de simular.** Los volúmenes de datos reales, las redes reales, las interrupciones reales y lo que realmente está en juego producen fallos que ningún entorno de prueba produce.
- **La retroalimentación pierde fuerza con la distancia.** Un defecto con el que te topas tú mismo en un mal momento se corrige; el mismo defecto en un ticket se clasifica.
- **Los empleados no son clientes.** Son más técnicos, más indulgentes, están configurados distinto y a veces tienen accesos que los clientes no tienen.
- **Las personas usuarias internas pagan un impuesto de productividad.** Una versión inestable frena a toda la empresa, y el uso forzado de una herramienta inferior daña la moral.
- **Entregar primero a la gente de dentro necesita infraestructura.** Necesitas una forma de dirigir a los empleados a las versiones más nuevas y de recoger su retroalimentación con contexto.

## Solución

Haz del producto tu propia herramienta predeterminada para el trabajo para el que está diseñado, y dirige primero a tu propia gente a las versiones nuevas.

Los participantes son:

- **Equipo de producto**: las personas que construyen el producto, que se comprometen a usarlo para su propio trabajo.
- **Anillo de dogfooding**: una población de personas usuarias internas (el equipo de producto, después toda la empresa) que reciben las versiones antes que los clientes externos. Muchas organizaciones usan varios anillos: el equipo mismo, después todos los empleados, después un [Lanzamiento canario](../lanzamiento-canario/) a una porción de clientes, después todos.
- **Mecanismo de enrutamiento**: cómo reciben las personas usuarias internas la versión más nueva, por lo general un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) por cuenta u organización, un despliegue interno aparte o un canal de actualización previo al lanzamiento para el software instalado.
- **Canal de retroalimentación**: una forma de baja fricción de informar de problemas desde dentro del producto, etiquetada automáticamente con la versión, el entorno y el contexto de la persona usuaria.
- **Puerta de promoción**: criterios explícitos que una versión debe cumplir en el anillo de dogfooding antes de llegar a los clientes, como un periodo mínimo de uso real y ningún informe interno abierto de alta severidad.
- **Patrocinador directivo**: alguien que hace de «usamos nuestro propio producto» una expectativa y acepta el coste ocasional de la disrupción interna.

El dogfooding trata de *quién* usa el software y *por qué*, no de *cómo* se despliega. Los lanzamientos canario, los lanzamientos oscuros y los interruptores de funcionalidades son técnicas de despliegue que hacen práctico el dogfooding; el patrón en sí es el compromiso de que quienes construyen dependen de lo que construyen. También complementa preguntar: una [Encuesta de experiencia de desarrollo](../encuesta-de-experiencia-de-desarrollo/) te dice lo que cuentan las personas usuarias, mientras que el dogfooding te deja sentirlo tú mismo.

## Estructura

```mermaid
flowchart LR
    Build["New build"] --> Ring0["Ring 0: product team"]
    Ring0 --> Gate1{"Promotion gate"}
    Gate1 -- "criteria met" --> Ring1["Ring 1: all employees"]
    Ring1 --> Gate2{"Promotion gate"}
    Gate2 -- "criteria met" --> Canary["Canary: small share of customers"]
    Canary --> All["All customers"]
    Ring0 -. "in-product feedback" .-> Triage["Triage with version and context"]
    Ring1 -. "in-product feedback" .-> Triage
    Triage -. "blocking issues" .-> Gate1
    Triage -. "blocking issues" .-> Gate2
```

Una versión nueva llega primero al equipo que la escribió, después al resto de la empresa, después a un conjunto pequeño de clientes y finalmente a todos. Cada persona usuaria interna puede informar de problemas desde dentro del producto, y esos informes traen la versión para que la clasificación pueda atarlos a un cambio. Las puertas de promoción leen tanto el uso como los informes abiertos, así que una versión que nadie ha usado de verdad, o una que tiene problemas serios conocidos, no avanza.

## Ejemplo

El TypeScript de abajo es el lado de la aplicación de una configuración de dogfooding basada en anillos para el producto de chat. Asigna a cada persona usuaria a un anillo de entrega, registra el uso interno real, recoge la retroalimentación con contexto y decide si una versión se puede promover al siguiente anillo.

```typescript
type Ring = "team" | "employees" | "canary" | "general";
const RING_ORDER: readonly Ring[] = ["team", "employees", "canary", "general"];

interface User {
  id: string;
  orgId: string;
  isEmployee: boolean;
  teamIds: readonly string[];
}

type Severity = "blocker" | "major" | "minor";

interface FeedbackReport {
  id: string;
  buildId: string;
  userId: string;
  severity: Severity;
  summary: string;
  context: { route: string; platform: string; networkType?: string };
  resolved: boolean;
  createdAt: Date;
}

interface PromotionCriteria {
  minDistinctUsers: number;
  minDaysInRing: number;
  maxOpenBlockers: number;
  maxOpenMajors: number;
}

const PRODUCT_TEAM_ID = "team-chat";

export function ringFor(user: User): Ring {
  if (user.teamIds.includes(PRODUCT_TEAM_ID)) return "team";
  if (user.isEmployee) return "employees";
  return "general"; // canary membership is assigned separately by the deployment system
}

export class DogfoodProgram {
  private readonly usage = new Map<string, Set<string>>(); // buildId -> userIds
  private readonly reports: FeedbackReport[] = [];
  private readonly ringEnteredAt = new Map<string, { ring: Ring; at: Date }>();

  constructor(
    private readonly criteria: Record<Exclude<Ring, "general">, PromotionCriteria>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  release(buildId: string, ring: Ring): void {
    this.ringEnteredAt.set(buildId, { ring, at: this.now() });
  }

  // Called from the product's session start, so only real use counts.
  recordUse(buildId: string, user: User): void {
    if (!user.isEmployee) return;
    const users = this.usage.get(buildId) ?? new Set<string>();
    users.add(user.id);
    this.usage.set(buildId, users);
  }

  report(input: Omit<FeedbackReport, "resolved" | "createdAt">): FeedbackReport {
    const report = { ...input, resolved: false, createdAt: this.now() };
    this.reports.push(report);
    return report;
  }

  resolve(reportId: string): void {
    const r = this.reports.find((x) => x.id === reportId);
    if (r) r.resolved = true;
  }

  canPromote(buildId: string): { ok: boolean; next?: Ring; reasons: string[] } {
    const entry = this.ringEnteredAt.get(buildId);
    if (!entry) return { ok: false, reasons: ["build has not been released to any ring"] };
    if (entry.ring === "general") return { ok: false, reasons: ["already generally available"] };

    const c = this.criteria[entry.ring];
    const reasons: string[] = [];
    const users = this.usage.get(buildId)?.size ?? 0;
    const days = (this.now().getTime() - entry.at.getTime()) / 86_400_000;
    const open = this.reports.filter((r) => r.buildId === buildId && !r.resolved);
    const blockers = open.filter((r) => r.severity === "blocker").length;
    const majors = open.filter((r) => r.severity === "major").length;

    if (users < c.minDistinctUsers) reasons.push(`only ${users} of ${c.minDistinctUsers} internal users`);
    if (days < c.minDaysInRing) reasons.push(`only ${days.toFixed(1)} of ${c.minDaysInRing} days in ring`);
    if (blockers > c.maxOpenBlockers) reasons.push(`${blockers} open blocker(s)`);
    if (majors > c.maxOpenMajors) reasons.push(`${majors} open major issue(s)`);

    const next = RING_ORDER[RING_ORDER.indexOf(entry.ring) + 1];
    return { ok: reasons.length === 0, next, reasons };
  }
}
```

Aquí está el script de un responsable de entregas revisando la versión `2026.12.1` después de un par de días con el equipo de producto.

```typescript
let clock = new Date("2026-12-01T09:00:00Z");
const program = new DogfoodProgram(
  {
    team: { minDistinctUsers: 15, minDaysInRing: 2, maxOpenBlockers: 0, maxOpenMajors: 2 },
    employees: { minDistinctUsers: 300, minDaysInRing: 5, maxOpenBlockers: 0, maxOpenMajors: 0 },
    canary: { minDistinctUsers: 0, minDaysInRing: 3, maxOpenBlockers: 0, maxOpenMajors: 0 },
  },
  () => clock,
);

program.release("2026.12.1", "team");

for (let i = 0; i < 18; i++) {
  program.recordUse("2026.12.1", {
    id: `eng-${i}`, orgId: "internal", isEmployee: true, teamIds: [PRODUCT_TEAM_ID],
  });
}

const bug = program.report({
  id: "fb-311",
  buildId: "2026.12.1",
  userId: "eng-4",
  severity: "blocker",
  summary: "Incident channel not created when started from mobile on cellular",
  context: { route: "/incidents/new", platform: "ios", networkType: "cellular" },
});

clock = new Date("2026-12-03T10:00:00Z");
console.log(program.canPromote("2026.12.1"));
// { ok: false, next: "employees", reasons: ["1 open blocker(s)"] }

program.resolve(bug.id);
console.log(program.canPromote("2026.12.1"));
// { ok: true, next: "employees", reasons: [] }
```

El bloqueador en este ejemplo es el tipo de defecto que el dogfooding existe para encontrar: un ingeniero de guardia, en un teléfono, en una red móvil, tratando de iniciar un incidente. Ninguna prueba de staging lo cubría. La puerta también se niega a promover una versión que nadie usó, lo que evita que el «dogfooding» se convierta en silencio en «lo desplegamos internamente y nadie lo abrió».

## Cuándo usarlo

- Tu organización es en sí misma una usuaria plausible del producto: chat, correo, control de código fuente, CI, observabilidad, herramientas de documentación, plataformas internas, herramientas para desarrolladores.
- Construyes una plataforma interna o un [Camino dorado](../camino-dorado/). Un [Equipo de plataforma](../equipo-de-plataforma/) que despliega sus propios servicios mediante su propia plataforma encuentra las aristas filosas antes que los equipos alineados al flujo.
- Los problemas de calidad dependen de condiciones reales (datos de larga vida, redes inestables, cargas de trabajo reales) que las pruebas y staging no reproducen.
- Puedes dirigir de forma barata a las personas usuarias internas a versiones más nuevas, por ejemplo con interruptores de funcionalidades o un canal previo al lanzamiento.
- Quieres que quienes construyen sientan la urgencia de la deuda de usabilidad, no solo leer de ella en tickets.

## Cuándo no usarlo

- Cuando tus empleados son malos sustitutos de tus clientes: un sistema clínico para hospitales, una app para niños o un producto para un mercado y un idioma que tu personal no comparte. Usa investigación con personas usuarias reales, programas beta y un [Producto mínimo viable](../producto-mínimo-viable/), y trata el uso interno como una señal menor como mucho.
- Como sustituto de las pruebas de usabilidad. La gente de dentro ya aprendió los rodeos; su tolerancia no es la de tus clientes.
- Cuando forzar un producto inmaduro en toda la empresa pondría en peligro trabajo crítico, por ejemplo hacer que la nómina o la monitorización de seguridad dependan de una versión alfa. Limita el anillo o conserva una alternativa.
- Cuando la configuración interna difiere tanto de la de los clientes (permisos especiales, redes internas, indicadores sin publicar) que el éxito interno demuestra poco.
- Como una regla política que prohíbe mejores herramientas para trabajo no relacionado. Usar el producto que construyes es útil; rechazar por principio cada producto de la competencia no lo es.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Encuentra defectos bajo condiciones reales que las pruebas no ven | Los empleados son usuarios sesgados: expertos, indulgentes, configurados distinto |
| Les da a quienes construyen una motivación directa y vivida para corregir la fricción | Las versiones inestables le cobran un impuesto a la productividad de toda la organización |
| Acorta el bucle de retroalimentación de semanas a horas | Puede crear puntos ciegos al optimizar para los flujos de trabajo internos |
| Construye credibilidad ante los clientes («nosotros también funcionamos con él») | La adopción forzada de una herramienta inferior daña la moral |
| Se combina de forma natural con despliegues por anillos y de bajo riesgo | Puede deslizarse hacia el pensamiento de «no inventado aquí» |

La tensión central está entre el realismo y la representatividad. El uso interno es tan real como puede ser: lo que está en juego es real, los datos son reales, la frustración es real. También es una muestra de una población muy inusual. Cuanto más dependes del dogfooding, más arriesgas construir el producto que quieren tus propios ingenieros. Mantén separados los dos tipos de evidencia: trata los hallazgos del dogfooding como evidencia fuerte sobre defectos y fiabilidad, y evidencia más débil sobre lo que valoran los clientes. Combínalo con investigación de clientes y telemetría de producción, y vigila las funcionalidades que solo pide la gente de dentro.

## Notas de implementación

- **Haz que la versión interna sea la predeterminada, no algo opcional.** Los anillos de dogfooding opcionales atraen a entusiastas que toleran el dolor; los anillos predeterminados miden lo que todos experimentan.
- **Conserva una salida de emergencia.** Deja que las personas usuarias internas vuelvan a la versión estable para el trabajo crítico, y cuenta los regresos como una señal.
- **Informa desde dentro del producto.** Un atajo que recoge la versión, la ruta, la plataforma y los logs recientes obtiene muchos más informes que un formulario en una página de la intranet.
- **Cuidado con la deriva hacia el [no inventado aquí](https://en.wikipedia.org/wiki/Not_invented_here).** El dogfooding aplica a lo que construyes, no a cada herramienta que usa tu empresa.
- **Quita los privilegios internos.** Opera las cuentas de dogfooding con permisos y configuraciones parecidos a los de los clientes cuando sea posible, o el éxito interno va a esconder bugs de permisos y de incorporación.
- **Distínguelo de los lanzamientos canario.** Un [Lanzamiento canario](../lanzamiento-canario/) expone a clientes reales a un riesgo pequeño y vigila las métricas; el dogfooding expone primero a tu propia gente y depende de su criterio además de las métricas. Muchos equipos hacen ambos, en ese orden.
- **Distínguelo de los lanzamientos oscuros.** Un [Lanzamiento oscuro](../lanzamiento-oscuro/) ejecuta caminos de código nuevos de forma invisible para las personas usuarias; el dogfooding es un uso visible y deliberado.

## Usos conocidos

- Microsoft: según la historia que suele contarse, el correo de 1988 del directivo Paul Maritz «Eating our own Dogfood» popularizó el término internamente, y el equipo de Windows NT bajo Dave Cutler ejecutaba famosamente versiones diarias de NT en sus propias máquinas, una historia contada en *Showstopper!*.
- La migración interna del correo de Microsoft a Exchange a mediados de los noventa usó un entorno de prueba con el nombre en clave «Dogfood».
- Oracle ha declarado que ejecuta Oracle Linux en su propia gran flota de servidores.
- Hewlett-Packard, Mozilla, Apple y Atari están entre las organizaciones que, según se informa, lo practicaron, las dos últimas en la era temprana de los ordenadores personales.
- Donald Knuth argumentó en su artículo de 1989 sobre los errores de TeX que quien diseña un sistema también debería ser quien lo implementa y su primer usuario a gran escala, una formulación temprana de la idea en el software.

## Patrones relacionados

- [Lanzamiento canario](../lanzamiento-canario/): el anillo de cara a los clientes que a menudo sigue a los anillos internos de dogfooding.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): el mecanismo usual para dirigir a los empleados a comportamiento sin publicar.
- [Lanzamiento oscuro](../lanzamiento-oscuro/): ejercicio invisible en producción de código nuevo, mientras que el dogfooding es un uso visible y deliberado.
- [Camino dorado](../camino-dorado/): los equipos de plataforma deberían construir sus propios servicios sobre el camino que ofrecen.
- [Equipo de plataforma](../equipo-de-plataforma/): el tipo de equipo que más se beneficia de ser su propio primer cliente.
- [Encuesta de experiencia de desarrollo](../encuesta-de-experiencia-de-desarrollo/): pregunta a las personas usuarias cómo se siente la experiencia; el dogfooding deja que quienes construyen la sientan directamente.
- [Producto mínimo viable](../producto-mínimo-viable/): aprender de personas usuarias externas reales cuando la gente de dentro no es representativa.
- [Entrega continua](../entrega-continua/): las entregas frecuentes y fiables hacen prácticos los anillos internos.

## Referencias y lecturas adicionales

- Wikipedia, «Eating your own dog food». <https://en.wikipedia.org/wiki/Eating_your_own_dog_food>
- Warren Harrison, «Eating Your Own Dog Food», *IEEE Software*, 2006. Un editorial sobre la práctica y el origen de la frase.
- G. Pascal Zachary, *Showstopper! The Breakneck Race to Create Windows NT and the Next Generation at Microsoft*, Free Press, 1994. <https://en.wikipedia.org/wiki/Showstopper!>
- Joel Spolsky, «What is the Work of Dogs in this Country?», Joel on Software, 2001. <https://www.joelonsoftware.com/2001/05/05/what-is-the-work-of-dogs-in-this-country/>
- Donald E. Knuth, «The Errors of TeX», *Software: Practice and Experience*, 1989.
- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Danilo Sato, «CanaryRelease», martinfowler.com, 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
