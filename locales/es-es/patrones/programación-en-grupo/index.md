---
title: Programación en grupo
slug: programación-en-grupo
category: organizational
kind: pattern
summary: Todo el equipo trabaja en lo mismo, al mismo tiempo, frente a un solo ordenador, con una persona escribiendo y el resto navegando, rotando a quien escribe cada pocos minutos.
aliases:
  - Trabajo en equipo de software
  - Programación en ensamble
  - Mob Programming
  - Software Teaming
  - Ensemble Programming
  - Mobbing
tags:
  - collaboration
  - knowledge-sharing
  - flow
  - extreme-programming
related:
  - programación-en-pareja
  - revisión-de-código
  - propiedad-colectiva-del-código
  - equipo-multifuncional
  - límite-de-trabajo-en-curso
  - tiempo-acotado
  - retrospectiva
  - desarrollador-héroe
---
# Programación en grupo

## Resumen

En la programación en grupo, todo el equipo (a menudo de tres a seis personas, a veces incluyendo testers, diseñadores y gente de producto) trabaja junto en una sola tarea. Una persona, quien conduce, escribe; todos los demás navegan y deciden juntos lo que el código debería hacer. Quien conduce rota con un temporizador corto, a menudo cada pocos minutos. Suena a desperdicio, y los equipos que lo practican informan de lo contrario: poca espera, decisiones rápidas y conocimiento compartido por todos.

## También conocido como

Trabajo en equipo de software (Software Teaming, el nombre que hoy prefiere Woody Zuill), programación en ensamble (Ensemble Programming, usado por Emily Bache y otras personas que querían una palabra que sonara menos agresiva), Mobbing. La «programación en pandilla» (posse programming) fue una idea anterior y similar.

## Intención

Poner todo el conocimiento y la habilidad del equipo sobre la pieza de trabajo más importante a la vez, para que las preguntas se respondan de inmediato, las decisiones no esperen a reuniones o revisiones, y cada integrante del equipo aprenda el código que se está escribiendo.

## Problema

Un equipo de cinco mantiene un sistema de cotización de seguros. Cada desarrollador coge un ticket distinto. Un día típico tiene este aspecto: Ana está bloqueada esperando que Jun le responda una pregunta sobre las tablas de tarifas. Jun está metido en su propio ticket y contesta dos horas después. Kofi abre un pull request que se queda un día sin que nadie lo revise, y después necesita cambios por una discusión de diseño que debió ocurrir antes de que empezara. Lea descubre que su ticket choca con el cambio de Ana, y las dos pasan una tarde desenredando una fusión. El dueño de producto pide un informe de avance y recibe cinco respuestas parciales distintas.

Todos están ocupados, pero el trabajo en curso tiene cinco elementos de ancho, cada elemento espera a otras personas, y el rendimiento real del equipo es bajo. El conocimiento está en silos: solo Jun entiende las tablas de tarifas, solo Kofi entiende la generación de PDF. La reunión diaria del equipo trata sobre todo de quién está bloqueado por quién.

## Contexto y fuerzas

- **La espera domina el tiempo de entrega.** Gran parte de la vida de un ticket se va en esperar respuestas, revisiones, fusiones o decisiones, no en trabajar en él.
- **Mucho trabajo en curso esconde los problemas.** Cinco elementos en paralelo parecen ocupados mientras ninguno termina.
- **El conocimiento está repartido de forma desigual.** Cada especialista se convierte en un cuello de botella para su área.
- **La utilización parece mala.** Cinco personas frente a un teclado parecen producir la quinta parte.
- **No todos prosperan en grupo.** La colaboración constante puede agotar a las personas introvertidas, y las voces dominantes pueden tomar el control.
- **Algo del trabajo es paralelo por naturaleza.** Las tareas independientes y bien entendidas no se benefician de cinco mentes.

## Solución

Reúne al equipo alrededor de una pantalla compartida (un monitor grande y un proyector en una sala, o una pantalla compartida de forma remota) y trabajad en un elemento hasta terminarlo. Usa estos papeles y reglas:

- **Quien conduce (driver)**: la persona en el teclado. En la forma común de estilo fuerte, quien conduce no decide qué escribir; traduce la intención de quienes navegan a código. Esto mantiene cada idea pasando por el grupo.
- **Quienes navegan (navigators)**: todos los demás. Discuten y deciden qué hacer después, al nivel de abstracción más alto con el que quien conduce pueda actuar («extrae esto a una función» en lugar de dictar cada tecla).
- **Navegante designado** (opcional): una persona que habla por el grupo en un momento dado, útil en grupos más grandes.
- **Temporizador y rotación**: quien conduce cambia cada pocos minutos (comúnmente de cuatro a quince). Cada persona conduce por turnos, así que todos se mantienen involucrados.
- **Descansos y retrospectivas**: descansos cortos frecuentes, y una [Retrospectiva](../retrospectiva/) breve al final de cada día o sesión.

El equipo coge un elemento a la vez del backlog. Esto es un [Límite de trabajo en curso](../límite-de-trabajo-en-curso/) extremo: un WIP de uno por equipo. Las preguntas se responden al instante porque la persona que sabe está en la sala. Las revisiones ocurren de forma continua, así que no hay cola de pull requests. Como todos conducen, nadie puede esconderse detrás de la experiencia de otro, y el equipo construye la [Propiedad colectiva del código](../propiedad-colectiva-del-código/) haciéndolo.

La programación en grupo es la [Programación en pareja](../programación-en-pareja/) extendida a todo el equipo. La programación en pareja difunde el conocimiento entre dos personas a la vez y necesita rotar las parejas para llegar a todo el equipo; la programación en grupo llega a todos a la vez. Ambas son alternativas síncronas a la [Revisión de código](../revisión-de-código/) asíncrona.

## Estructura

```mermaid
flowchart LR
    subgraph Mob["One shared screen, one task"]
        D[Driver at keyboard]
        N1[Navigator] --> D
        N2[Navigator] --> D
        N3[Navigator] --> D
    end
    T((Timer)) -- "every few minutes" --> R[Rotate: driver joins navigators, next navigator drives]
    R --> D
    Mob --> B[Break and short retrospective]
```

Quienes navegan le mandan la intención a quien conduce, que la convierte en código. Un temporizador obliga a la rotación, así que quien conduce se une a quienes navegan y se sienta la siguiente persona. Después de unas cuantas rotaciones el grupo se toma un descanso, y al final de la sesión reflexiona sobre cómo fue la colaboración. Los grupos remotos siguen el mismo bucle, con un relevo mediante el control de versiones (hacer commit del trabajo en curso, la siguiente persona que conduce lo extrae) en lugar del cambio físico de teclado.

## Ejemplo

La herramienta central de un grupo es el temporizador de rotación. El TypeScript de abajo es un pequeño temporizador y registro de sesión que un equipo podría ejecutar en una terminal o en una página web compartida. Rota a quienes conducen en un orden fijo, programa descansos después de un número de rotaciones, salta a las personas que salen y registra quién condujo para que el equipo pueda revisar en su retrospectiva que el tiempo de conducir se repartió de forma justa.

```typescript
interface MobSettings {
  rotationMinutes: number;     // driver turn length
  rotationsBeforeBreak: number;
  breakMinutes: number;
}

type MobEvent =
  | { kind: "drive"; driver: string; nextDriver: string; endsAt: Date }
  | { kind: "break"; endsAt: Date }
  | { kind: "idle"; reason: string };

export class MobSession {
  private order: string[];
  private away = new Set<string>();
  private lastDriver: string | null = null;
  private rotationsSinceBreak = 0;
  private readonly driveMinutes = new Map<string, number>();

  constructor(
    members: readonly string[],
    private readonly settings: MobSettings,
    private readonly now: () => Date = () => new Date(),
  ) {
    if (members.length < 3) throw new Error("A mob needs at least three people; with two, pair instead.");
    this.order = [...members];
  }

  join(name: string): void {
    this.away.delete(name);
    if (!this.order.includes(name)) this.order.push(name);
  }

  stepOut(name: string): void {
    this.away.add(name);
  }

  private presentCount(): number {
    return this.order.filter((n) => !this.away.has(n)).length;
  }

  /** The first present member after `name` in seating order, wrapping around. */
  private presentAfter(name: string | null): string {
    const start = name === null ? 0 : this.order.indexOf(name) + 1;
    for (let i = 0; i < this.order.length; i++) {
      const candidate = this.order[(start + i) % this.order.length]!;
      if (!this.away.has(candidate)) return candidate;
    }
    throw new Error("nobody present");
  }

  /** Call when the timer fires. Returns what the mob should do next. */
  next(): MobEvent {
    if (this.presentCount() < 2) return { kind: "idle", reason: "not enough people present" };

    if (this.rotationsSinceBreak >= this.settings.rotationsBeforeBreak) {
      this.rotationsSinceBreak = 0;
      return { kind: "break", endsAt: this.minutesFromNow(this.settings.breakMinutes) };
    }

    const driver = this.presentAfter(this.lastDriver);
    const nextDriver = this.presentAfter(driver);
    this.lastDriver = driver;
    this.rotationsSinceBreak++;
    this.driveMinutes.set(driver, (this.driveMinutes.get(driver) ?? 0) + this.settings.rotationMinutes);
    return { kind: "drive", driver, nextDriver, endsAt: this.minutesFromNow(this.settings.rotationMinutes) };
  }

  /** Summary for the retrospective. */
  drivingSummary(): Record<string, number> {
    return Object.fromEntries(this.order.map((n) => [n, this.driveMinutes.get(n) ?? 0]));
  }

  private minutesFromNow(minutes: number): Date {
    return new Date(this.now().getTime() + minutes * 60_000);
  }
}
```

Una sesión matutina del equipo de cotizaciones. El reloj se inyecta para que la ejecución de abajo sea determinista, la misma técnica que usarías para probar el temporizador:

```typescript
let clock = new Date("2026-03-02T09:00:00Z");
const session = new MobSession(
  ["Ana", "Jun", "Kofi", "Lea", "Sam"],
  { rotationMinutes: 7, rotationsBeforeBreak: 6, breakMinutes: 10 },
  () => clock,
);

const announce = (e: MobEvent): void => {
  if (e.kind === "drive") console.log(`${e.driver} drives until ${e.endsAt.toISOString().slice(11, 16)}; ${e.nextDriver} is next`);
  else if (e.kind === "break") console.log(`Break until ${e.endsAt.toISOString().slice(11, 16)}`);
  else console.log(`Paused: ${e.reason}`);
};

for (let turn = 0; turn < 8; turn++) {
  if (turn === 3) session.stepOut("Lea"); // customer call
  if (turn === 5) session.join("Lea");
  const event = session.next();
  announce(event);
  clock = event.kind === "idle" ? clock : event.endsAt;
}
console.log(session.drivingSummary());
// Ana drives until 09:07; Jun is next
// Jun drives until 09:14; Kofi is next
// Kofi drives until 09:21; Lea is next
// Sam drives until 09:28; Ana is next
// Ana drives until 09:35; Jun is next
// Jun drives until 09:42; Kofi is next
// Break until 09:52
// Kofi drives until 09:59; Lea is next
// { Ana: 14, Jun: 14, Kofi: 14, Lea: 0, Sam: 7 }
```

Lea salió a una llamada con un cliente justo antes de su turno, así que la rotación la saltó y pasó a Sam, conservando su lugar en el orden de los asientos. Cuando volvió se unió a quienes navegan y le toca conducir después del descanso. Después de seis rotaciones la sesión anunció un descanso. El resumen de conducción alimenta la retrospectiva: aquí muestra por qué Lea todavía no ha conducido, y a lo largo de una semana muestra si alguien conduce de forma consistente mucho menos que los demás (llegadas tarde, reuniones o evitar en silencio el teclado). Herramientas como mob.sh añaden encima el relevo remoto: `mob next` hace commit y push del trabajo en curso a una rama compartida para que la siguiente persona que conduce pueda traérselo.

## Cuándo usarlo

- El equipo tiene mucho trabajo en curso, muchos tickets bloqueados y largas esperas de respuestas y revisiones.
- El conocimiento está en silos, y quieres que todos puedan trabajar en cada parte del sistema.
- El trabajo es complejo, de alto riesgo o nuevo para todos, como un incidente difícil de producción, una arquitectura nueva o una tecnología desconocida.
- Para incorporar a varias personas a la vez, o para acercar al código a testers, diseñadores o personas expertas del dominio.
- El equipo necesita ponerse de acuerdo en convenciones, en el diseño o en una técnica nueva, y hacerlo juntos es más rápido que escribirlo y debatirlo.
- La revisión de código asíncrona es el cuello de botella de tu flujo de entrega.

## Cuándo no usarlo

- El trabajo se divide en tareas independientes y bien entendidas que no necesitan discusión, como un lote de actualizaciones rutinarias.
- El equipo es demasiado grande para caber alrededor de una pantalla; más allá de unas seis a ocho personas, la implicación cae. Dividíos en dos grupos o en parejas.
- Los integrantes no pueden compartir horario de trabajo, porque las zonas horarias o los horarios no se solapan lo suficiente.
- El equipo tiene poca [seguridad psicológica](https://en.wikipedia.org/wiki/Psychological_safety), y una pantalla pública va a poner a la gente a la defensiva. Construye confianza primero en parejas.
- La dirección pretende usar el grupo como forma de vigilar a las personas. La práctica depende de que el equipo la elija y la ajuste.
- Una sola tarea especializada necesita una concentración profunda en solitario, como leer una especificación larga. Que una persona investigue y después traiga el resultado al grupo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Espera casi nula de respuestas, revisiones y decisiones | Parece un desperdicio según las métricas de utilización; es difícil de justificar ante algunos responsables |
| Límite de WIP de uno: el trabajo termina en lugar de amontonarse | Cansa; necesita descansos y un ritmo sostenible |
| El conocimiento se difunde a todo el equipo a la vez | Las voces dominantes pueden tomar el control sin facilitación |
| Sin cola de pull requests; el código se revisa mientras se escribe | Requiere horario de trabajo compartido y buenas herramientas para los equipos remotos |
| La incorporación y el desarrollo de habilidades cruzadas ocurren como efecto secundario | El trabajo rutinario y paralelizable es más lento que si se divide |

La tensión central está entre la eficiencia de recursos y la eficiencia de flujo. Cinco personas en una tarea es la organización menos eficiente en recursos que puedes dibujar en una pizarra. Pero en muchos equipos, la restricción real no es la velocidad para teclear: es esperar conocimiento, decisiones y revisiones, e integrar trabajo que divergió. La programación en grupo elimina casi por completo esas esperas, así que el elemento avanza a toda velocidad de principio a fin. Los equipos que la prueban a menudo descubren que su rendimiento se mantiene o sube, mientras bajan los defectos y el retrabajo. Trátala como un experimento: programad en grupo dos semanas, medid el tiempo de entrega y los defectos que escapan, y decidid con datos.

## Notas de implementación

- **Rotad con temporizador, de forma estricta.** Los turnos cortos mantienen a todos implicados. Si os saltáis el temporizador, la persona más segura de sí misma va a conducir toda la mañana.
- **Usad el estilo fuerte.** Quien conduce escribe lo que deciden quienes navegan. Las personas expertas navegan y explican; las novatas conducen y aprenden.
- **Hablad al nivel útil más alto.** Dile «añade una prueba para una póliza vencida» a quien conduce con experiencia; da más detalle a alguien nuevo.
- **Tomad descansos.** Un descanso de diez minutos cada hora más o menos es común. Programar en grupo todo el día, todos los días, sin descansos lleva a la fatiga.
- **Haced retrospectiva a diario.** Una reflexión de cinco minutos al final del día basta para corregir pronto la mayor parte de la fricción.
- **Haced rápidos los relevos remotos.** Haced commit del trabajo en curso a una rama compartida en cada rotación (mob.sh lo automatiza) y haced squash antes de fusionar al tronco.
- **Permitid que la gente salga.** Los grupos funcionan mejor cuando cualquiera puede salir a tomar una llamada o recargar energía sin pedir permiso; la rotación se adapta.
- **Programad en grupo de forma selectiva si hace falta.** Algunos equipos programan en grupo el trabajo nuevo, arriesgado o poco claro, y se dividen en parejas para el trabajo rutinario. Ese es un resultado válido de la experimentación.

## Usos conocidos

- El equipo de Woody Zuill en Hunter Industries empezó a trabajar así a principios de la década de 2010 y lo describió en un informe de experiencia en la conferencia Agile 2014.
- La programación en grupo remota la documentaron Simon Harrer, Jochen Christ y Martin Huber, quienes también construyeron la herramienta de código abierto mob.sh para hacer relevos rápidos mediante Git.
- Maaret Pyhäjärvi y Llewellyn Falco escribieron el *Mob Programming Guidebook*, muy usado para conducir las primeras sesiones.
- El método de acompañamiento técnico Samman de Emily Bache usa las sesiones en ensamble como su formato principal de enseñanza.

## Patrones relacionados

- [Programación en pareja](../programación-en-pareja/): la versión de dos personas; la programación en grupo la extiende a todo el equipo.
- [Revisión de código](../revisión-de-código/): la alternativa asíncrona que la programación en grupo reemplaza en buena medida.
- [Propiedad colectiva del código](../propiedad-colectiva-del-código/): la programación en grupo construye el conocimiento compartido que hace real la propiedad colectiva.
- [Equipo multifuncional](../equipo-multifuncional/): los grupos a menudo incluyen testers, diseñadores y gente de producto, lo que ejercita juntas todas las habilidades del equipo.
- [Límite de trabajo en curso](../límite-de-trabajo-en-curso/): un grupo es un límite de WIP de uno para todo el equipo.
- [Tiempo acotado](../tiempo-acotado/): el temporizador de rotación y el calendario de descansos son tiempos acotados.
- [Retrospectiva](../retrospectiva/): la reflexión breve y frecuente mantiene sano a un grupo.
- [Desarrollador héroe](../desarrollador-héroe/): el antipatrón que un grupo disuelve al compartir cada área del código.

## Referencias y lecturas adicionales

- Woody Zuill y Kevin Meadows, *Mob Programming: A Whole Team Approach*, Leanpub, 2016. <https://leanpub.com/mobprogramming>
- Woody Zuill, «Mob Programming: A Whole Team Approach», Agile 2014 Conference Experience Reports, Agile Alliance, 2014.
- Simon Harrer, Jochen Christ y Martin Huber, *Remote Mob Programming*, Leanpub. <https://www.remotemobprogramming.org/>
- Maaret Pyhäjärvi y Llewellyn Falco, *Mob Programming Guidebook*, Leanpub.
- Emily Bache, *Technical Agile Coaching with the Samman Method*, Leanpub, 2021.
- mob.sh, una herramienta para relevos rápidos con Git en la programación en grupo remota. <https://mob.sh/>
- Wikipedia, «Mob programming». <https://en.wikipedia.org/wiki/Mob_programming>
