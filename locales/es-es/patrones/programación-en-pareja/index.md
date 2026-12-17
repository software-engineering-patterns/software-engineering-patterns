---
title: Programación en pareja
slug: programación-en-pareja
category: organizational
kind: pattern
summary: Dos desarrolladores trabajan en el mismo código al mismo tiempo, uno escribiendo y otro guiando, e intercambian los papeles a menudo, para que el diseño, la revisión y el intercambio de conocimiento ocurran de forma continua en lugar de después.
aliases:
  - Trabajo en pareja
  - Pair Programming
  - Pairing
tags:
  - extreme-programming
  - collaboration
  - knowledge-sharing
  - code-quality
related:
  - programación-en-grupo
  - revisión-de-código
  - desarrollo-guiado-por-pruebas
  - propiedad-colectiva-del-código
  - desarrollador-héroe
  - ritmo-sostenible
  - integración-continua
  - desarrollo-basado-en-el-tronco
---
# Programación en pareja

## Resumen

En la programación en pareja, dos desarrolladores trabajan juntos en una tarea en una sola estación de trabajo (o en un editor compartido). Quien conduce (driver) escribe y piensa en la línea actual; quien navega (navigator) observa, piensa hacia adelante y detecta errores. Intercambian los papeles a menudo. Programar en pareja cuesta más horas-persona por tarea que trabajar solo, y a cambio obtienes una revisión continua, una difusión más rápida del conocimiento y menos defectos que llegan a las etapas posteriores.

## También conocido como

Trabajo en pareja (Pairing). Los estilos comunes tienen sus propios nombres: pareja ping-pong (alternando con pruebas), pareja de estilo fuerte (la idea debe pasar por las manos de la otra persona) y pareja conductor-navegante (la forma clásica).

## Intención

Mejorar la calidad del código y del diseño, y difundir el conocimiento en el equipo, haciendo que dos personas resuelvan cada problema juntas en tiempo real, para que la revisión, la discusión del diseño y la enseñanza ocurran mientras se escribe el código.

## Problema

Una empresa de logística tiene un servicio de optimización de rutas. La mayor parte la escribió una desarrolladora sénior, Grace. Cuando algo en él cambia, Grace revisa el pull request, a menudo días después porque es la revisora de todo en esa área. Las revisiones llegan como largos hilos de comentarios sobre enfoques que son caros de cambiar una vez escrito el código. Las personas nuevas del equipo tardan meses en hacer cambios con confianza. Cuando Grace se toma tres semanas de vacaciones, un problema de producción en la programación de rutas se queda abierto cuatro días porque nadie más entiende la lógica de las ventanas de tiempo.

La revisión de código asíncrona detecta algunos problemas, pero los detecta tarde, y mueve el conocimiento despacio: leer un diff te enseña qué cambió, no por qué la autora descartó las tres alternativas. El equipo tiene un [factor bus](https://en.wikipedia.org/wiki/Bus_factor) de uno para su servicio más importante, y Grace es el cuello de botella tanto de las revisiones como de la ayuda.

## Contexto y fuerzas

- **La revisión vale más cuando es temprana.** Un problema de diseño detectado mientras se escribe cuesta segundos; el mismo problema detectado en un pull request cuesta reescribir.
- **El conocimiento se difunde haciendo, no leyendo.** La gente aprende un código cambiándolo con alguien que lo entiende.
- **Dos personas cuestan más que una.** Programar en pareja más o menos duplica las horas-persona frente al teclado, y los responsables ven ese coste primero.
- **La concentración es frágil.** Un desarrollador solo se distrae con el correo y el chat; una pareja se mantiene mutuamente en la tarea, pero programar en pareja todo el día cansa.
- **Las personas son distintas.** A algunos desarrolladores la colaboración constante les resulta agotadora, y las parejas desequilibradas pueden ser frustrantes.
- **Algunas tareas son triviales.** Renombrar una clave de configuración no se beneficia de dos mentes.

## Solución

Dos personas se sientan frente a una máquina (o comparten un editor de forma remota) y trabajan en una tarea. Asigna los papeles y rótalos:

- **Quien conduce (driver)**: tiene el teclado, escribe el código, va narrando lo que hace y se centra en el paso inmediato.
- **Quien navega (navigator)**: revisa cada línea conforme aparece, tiene en mente el panorama general (la siguiente prueba, el diseño, los casos límite) y sugiere la dirección. Quien navega no dicta las teclas a menos que use deliberadamente el estilo fuerte.

Intercambiad los papeles al menos cada 15 a 30 minutos, o en puntos naturales como una prueba que pasa. Rota las parejas en el equipo cada uno o dos días para que el conocimiento se difunda más allá de una sola pareja. Tomad descansos. Varios estilos funcionan bien:

- **Pareja ping-pong**: combinada con el [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/). Una persona escribe una prueba que falla, la otra la hace pasar y escribe la siguiente prueba que falla, y así sucesivamente.
- **Pareja de estilo fuerte**: descrita por Llewellyn Falco. Las ideas deben pasar por las manos de la otra persona, así que quien tiene la idea navega y la otra conduce. Es especialmente buena para enseñar, porque la persona experta explica en lugar de escribir.
- **Guía de turistas**: un modo sin estructura en el que una persona le muestra el lugar a la otra; útil por poco tiempo para la incorporación, pero se desliza hacia una persona que solo mira.

La programación en pareja es una de las prácticas centrales de [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) (XP), donde Kent Beck la describió como una forma de que todo el código de producción se revise mientras se escribe. Se distingue de la [Revisión de código](../revisión-de-código/) en el momento (durante, no después) y de la [Programación en grupo](../programación-en-grupo/) en el tamaño (dos personas, no todo el equipo).

## Estructura

```mermaid
stateDiagram-v2
    [*] --> AliceDrives
    AliceDrives --> BobDrives: switch (timer or green test)
    BobDrives --> AliceDrives: switch
    AliceDrives --> Break: after about an hour
    BobDrives --> Break: after about an hour
    Break --> RotatePairs: end of day or story
    Break --> AliceDrives: continue
    RotatePairs --> [*]
```

Dentro de una sesión, los papeles se alternan en un bucle corto: un temporizador, o un cambio natural como una prueba que se pone en verde. Los descansos interrumpen la sesión con regularidad, porque programar en pareja es intenso. A una cadencia más larga, las parejas rotan para que una persona lleve hacia adelante el contexto de una historia mientras una pareja nueva aporta ojos frescos y aprende el área.

## Ejemplo

Dos herramientas cotidianas hacen más fluida la programación en pareja: un planificador de rotaciones que reparte las parejas en el equipo conservando el contexto de las historias, y los metadatos de los commits que les dan crédito a ambos autores. El TypeScript de abajo planifica las parejas de mañana. Mantiene a una persona en cada historia en curso (el «ancla») para que no se pierda el contexto, la empareja con quien haya hecho pareja hace más tiempo y prefiere juntar a alguien nuevo en un área con alguien con experiencia en ella.

```typescript
interface Developer {
  name: string;
  available: boolean;
  knownAreas: ReadonlySet<string>;
}

interface Story {
  id: string;
  area: string;
  currentPair: readonly [string, string] | null;
}

interface Pairing {
  storyId: string;
  anchor: string;
  partner: string;
}

type History = Map<string, number>; // "a|b" -> days since last paired

const key = (a: string, b: string) => [a, b].sort().join("|");

export function planPairs(
  developers: readonly Developer[],
  stories: readonly Story[],
  history: History,
): { pairings: Pairing[]; unpaired: string[] } {
  const free = new Set(developers.filter((d) => d.available).map((d) => d.name));
  const byName = new Map(developers.map((d) => [d.name, d]));
  const pairings: Pairing[] = [];

  for (const story of stories) {
    // Keep one person from the current pair as anchor, if available.
    const anchor = story.currentPair?.find((n) => free.has(n));
    if (!anchor) continue;
    free.delete(anchor);

    const candidates = [...free].filter((n) => !story.currentPair?.includes(n));
    if (candidates.length === 0) {
      free.add(anchor);
      continue;
    }

    const score = (name: string): number => {
      const daysApart = history.get(key(anchor, name)) ?? 30; // never paired counts as long ago
      const learnsArea = byName.get(name)?.knownAreas.has(story.area) ? 0 : 5;
      return daysApart + learnsArea;
    };
    const partner = candidates.reduce((best, n) => (score(n) > score(best) ? n : best));
    free.delete(partner);
    pairings.push({ storyId: story.id, anchor, partner });
  }
  return { pairings, unpaired: [...free] };
}

export function coAuthorTrailers(pair: Pairing, emails: ReadonlyMap<string, string>): string {
  // Git hosts such as GitHub and GitLab credit every "Co-authored-by" trailer.
  return [pair.anchor, pair.partner]
    .map((n) => `Co-authored-by: ${n} <${emails.get(n) ?? `${n.toLowerCase()}@example.com`}>`)
    .join("\n");
}
```

Planificando el siguiente día del equipo de optimización de rutas:

```typescript
const team: Developer[] = [
  { name: "Grace", available: true, knownAreas: new Set(["routing", "time-windows", "billing"]) },
  { name: "Omar", available: true, knownAreas: new Set(["billing"]) },
  { name: "Lena", available: true, knownAreas: new Set(["routing"]) },
  { name: "Tariq", available: true, knownAreas: new Set<string>() }, // joined last week
  { name: "Mei", available: false, knownAreas: new Set(["routing", "billing"]) },
];

const inProgress: Story[] = [
  { id: "RT-212", area: "time-windows", currentPair: ["Grace", "Lena"] },
  { id: "BL-88", area: "billing", currentPair: ["Omar", "Mei"] },
];

const history: History = new Map([
  [key("Grace", "Tariq"), 30],
  [key("Grace", "Omar"), 2],
  [key("Omar", "Tariq"), 1],
  [key("Omar", "Lena"), 9],
]);

const plan = planPairs(team, inProgress, history);
console.log(plan);
// { pairings: [ { storyId: "RT-212", anchor: "Grace", partner: "Tariq" },
//               { storyId: "BL-88", anchor: "Omar", partner: "Lena" } ],
//   unpaired: [] }
```

Grace se queda en la historia de ventanas de tiempo que mejor conoce, y Tariq, que nunca ha hecho pareja con ella y no conoce el área, se le une. Esa es la transferencia de conocimiento que el equipo más necesita. Omar conserva la historia de facturación mientras Mei está fuera y toma a Lena, con quien no ha hecho pareja en más de una semana. Si combinas esto con la pareja de estilo fuerte, Tariq conduce mientras Grace navega, así que la lógica de las ventanas de tiempo pasa por las manos de Tariq y entra en su cabeza.

## Cuándo usarlo

- El código es complejo, arriesgado o poco entendido, como la concurrencia, la gestión de dinero, la seguridad o un módulo heredado con pocas pruebas.
- El conocimiento está concentrado en una o dos personas y quieres subir el factor bus.
- Para incorporar a personas nuevas al equipo, sobre todo en estilo fuerte con una persona con experiencia navegando.
- Se están tomando decisiones de diseño mientras programas, y equivocarse sería caro de deshacer.
- La revisión asíncrona es un cuello de botella, y quieres reemplazar parte de ella con revisión mientras escribes.
- Para depurar un problema difícil de producción, donde las preguntas de una segunda persona a menudo rompen una fijación (el mismo efecto de la [depuración con patito de goma](https://en.wikipedia.org/wiki/Rubber_duck_debugging), con un patito que contesta).

## Cuándo no usarlo

- La tarea es rutinaria y bien entendida: actualizaciones de dependencias, cambios de textos, renombramientos mecánicos.
- El trabajo es investigación abierta o lectura donde dos personas no pueden compartir una pantalla de forma útil; haced pareja sobre el resultado.
- Se empareja a la gente contra su voluntad por orden de la dirección. Programar en pareja de forma forzada, sin rotación y todo el día genera resentimiento y agotamiento. Respeta el [Ritmo sostenible](../ritmo-sostenible/).
- Las zonas horarias o las herramientas hacen dolorosa la colaboración en tiempo real y no hay una buena configuración de editor compartido o de pantalla compartida.
- Todo el equipo necesita alinearse en un diseño o aprender una técnica a la vez. La [Programación en grupo](../programación-en-grupo/) la difunde más rápido que una serie de parejas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La revisión continua detecta pronto los defectos y los fallos de diseño | Más horas-persona por tarea que trabajar solo |
| El conocimiento se difunde rápido; menos puntos únicos de fallo | Cansa; programar en pareja todo el día no es sostenible para la mayoría |
| Las parejas se mantienen concentradas y toman menos atajos | Los desajustes de personalidad y de habilidades causan fricción |
| Incorporación rápida de personas nuevas al equipo | Es difícil medir la contribución individual, que algunos sistemas de recompensas exigen |
| Puede reemplazar buena parte de la cola de revisión asíncrona | La pareja remota necesita buenas herramientas y horarios que se solapen |

La tensión central está entre el coste por tarea y el coste del sistema completo. Programar en pareja gasta visiblemente a dos personas en una tarea. El retorno es menos visible: defectos que nunca llegan a revisión ni a producción, diseños que no necesitan retrabajo y un equipo que ya no se atasca cuando una persona falta. La investigación refleja este panorama mixto. Cockburn y Williams informaron de un aumento modesto de horas-persona con menos defectos, y el metaanálisis de 2009 de Hannay y sus colegas encontró efectos de pequeños a medianos cuya dirección dependía de la complejidad de la tarea y de la experiencia de los programadores. Programa en pareja donde la complejidad o la concentración del conocimiento sean altas, trabaja solo donde la tarea sea rutinaria, y juzga la programación en pareja por el tiempo de entrega y los defectos que escapan y no por las horas gastadas.

## Notas de implementación

- **Intercambiad los papeles a menudo.** Si una persona escribe durante una hora, la otra se ha convertido en público. Usad un temporizador o el ping-pong con pruebas.
- **Rota las parejas.** Diario o cada pocos días. Mantén un ancla en cada historia para que el contexto pase, y rota el otro lugar.
- **Tomad descansos.** Un descanso corto cada hora más o menos es normal. Planifica algo de tiempo a solas cada día para el correo, la lectura y la reflexión.
- **Hablad constantemente.** Quien conduce narra; quien navega hace preguntas. El silencio por lo general significa que una persona se desconectó.
- **Cuida las dinámicas de poder.** Un desarrollador sénior que coge el teclado enseña menos que uno que navega. El estilo fuerte ayuda.
- **Prepárate para el trabajo remoto.** Usa un editor compartido o una pantalla compartida con un mecanismo rápido para pasar el control; herramientas de grupo como mob.sh también sirven para parejas. Mantened las cámaras encendidas si a la pareja le ayuda.
- **Da crédito a ambos autores.** Añade trailers de coautoría a los commits para que la historia y las métricas reflejen a la pareja.
- **Ajusta la política de revisión.** Un cambio hecho en pareja ya lo revisó una segunda persona. Muchos equipos relajan u omiten la [Revisión de código](../revisión-de-código/) formal para el trabajo en pareja, lo que hace práctico el [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/).

## Usos conocidos

- Extreme Programming hizo de la programación en pareja una práctica central a finales de los noventa, empezando con el proyecto Chrysler Comprehensive Compensation (C3).
- Pivotal Labs (después VMware Tanzu Labs) era muy conocida por programar en pareja casi todo el código de producción con sus clientes.
- Los consultores de Thoughtworks escriben y hablan mucho sobre la programación en pareja; el artículo de Birgitta Böckeler y Nina Siessegger en martinfowler.com es una guía práctica muy citada.
- Los experimentos de Laurie Williams en la Universidad de Utah a finales de los noventa estuvieron entre los primeros estudios empíricos de la programación en pareja.

## Patrones relacionados

- [Programación en grupo](../programación-en-grupo/): la misma idea extendida a todo el equipo frente a un teclado.
- [Revisión de código](../revisión-de-código/): revisión asíncrona después del hecho; la programación en pareja revisa durante la escritura.
- [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/): combina de forma natural con la programación en pareja en el estilo ping-pong.
- [Propiedad colectiva del código](../propiedad-colectiva-del-código/): la programación en pareja y la rotación son la forma en que un equipo obtiene el conocimiento compartido que la propiedad colectiva requiere.
- [Desarrollador héroe](../desarrollador-héroe/): el antipatrón que la programación en pareja ayuda a disolver al difundir el conocimiento.
- [Ritmo sostenible](../ritmo-sostenible/): programar en pareja es intenso; mantenlo dentro de un horario de trabajo sostenible.
- [Integración continua](../integración-continua/): el trabajo en pareja, ya revisado, se puede integrar con frecuencia.
- [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/): programar en pareja reduce la necesidad de ramas de revisión de larga vida.

## Referencias y lecturas adicionales

- Kent Beck con Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004.
- Laurie Williams y Robert Kessler, *Pair Programming Illuminated*, Addison-Wesley, 2002.
- Laurie Williams, Robert R. Kessler, Ward Cunningham y Ron Jeffries, «Strengthening the Case for Pair Programming», *IEEE Software*, vol. 17, núm. 4, 2000.
- Alistair Cockburn y Laurie Williams, «The Costs and Benefits of Pair Programming», en *Extreme Programming Examined*, Addison-Wesley, 2001.
- Jo E. Hannay, Tore Dybå, Erik Arisholm y Dag I. K. Sjøberg, «The effectiveness of pair programming: A meta-analysis», *Information and Software Technology*, vol. 51, núm. 7, 2009.
- Birgitta Böckeler y Nina Siessegger, «On Pair Programming», martinfowler.com, 2020. <https://martinfowler.com/articles/on-pair-programming.html>
- Wikipedia, «Pair programming». <https://en.wikipedia.org/wiki/Pair_programming>
