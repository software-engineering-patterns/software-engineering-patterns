---
title: Equipo multifuncional
slug: equipo-multifuncional
category: organizational
kind: pattern
summary: Pon en un solo equipo todas las habilidades necesarias para convertir una idea en software funcionando y con soporte (producto, diseño, desarrollo, pruebas, operaciones), para que el trabajo fluya sin entregas a otros departamentos.
aliases:
  - Equipo multidisciplinario
  - Equipo completo
  - Cross-Functional Team
  - Multidisciplinary Team
  - Whole Team
tags:
  - team-organization
  - devops
  - agile
  - flow
related:
  - equipo-de-dos-pizzas
  - equipo-de-funcionalidad
  - equipo-alineado-al-flujo
  - equipo-habilitador
  - equipo-de-plataforma
  - definición-de-terminado
  - desarrollador-héroe
  - ley-de-conway
---
# Equipo multifuncional

## Resumen

Un equipo multifuncional contiene todas las habilidades necesarias para llevar una pieza de trabajo de la idea a producción y mantenerla funcionando: pensamiento de producto, diseño, desarrollo, pruebas, datos y operaciones. En lugar de pasar el trabajo entre un departamento de diseño, un departamento de desarrollo, un departamento de QA y un departamento de operaciones, un solo equipo lo hace en conjunto. El objetivo no es que todos puedan hacer todo, sino que el equipo en su conjunto pueda.

## También conocido como

Equipo multidisciplinario (Multidisciplinary Team), equipo completo (Whole Team). Extreme Programming (XP) usa «Whole Team» para la práctica de incluir clientes, testers y desarrolladores en un solo equipo. La frase de DevOps «you build it, you run it» (tú lo construyes, tú lo operas) describe el lado de operaciones de la misma idea.

## Intención

Eliminar las entregas entre departamentos funcionales dándole a un solo equipo el conjunto completo de habilidades y la autoridad para entregar y operar su trabajo, para que los bucles de retroalimentación sean cortos y la responsabilidad no esté dividida.

## Problema

Una aseguradora de gastos médicos se organiza por función. Los analistas de negocio escriben documentos de requisitos. Un departamento de UX produce maquetas. Los desarrolladores construyen. Un departamento de QA aparte prueba. Un grupo de administración de bases de datos (DBA) aprueba los cambios de esquema. Un grupo de operaciones despliega el segundo martes de cada mes y recibe las alertas cuando algo se rompe.

Un dueño de producto quiere añadir un botón de «descargar tu historial de reclamaciones como PDF». El documento del analista lleva dos semanas. UX tiene la agenda llena durante tres semanas. El desarrollo lleva cuatro días, pero el ticket a DBA para añadir un índice lleva una semana. QA descubre que el PDF se rompe con los nombres largos y lo devuelve, y la corrección espera al siguiente ciclo de QA. Operaciones lo despliega en la ventana mensual, descubre que la biblioteca de PDF necesita un paquete de fuentes en los servidores y revierte. La funcionalidad que se construyó en cuatro días llega a los clientes después de once semanas.

Cada departamento hizo bien su trabajo según sus propias medidas. Sin embargo, cada entrega añadió una cola, perdió algo de contexto y alejó el descubrimiento de los problemas de las personas que podían corregirlos. Cuando el PDF falló en producción a las 2:00, las personas a las que se llamó nunca habían visto el código, y quienes lo escribieron se enteraron del fallo por un ticket una semana después.

## Contexto y fuerzas

- **La entrega de software necesita muchas habilidades.** Diseñar, construir, probar, asegurar, desplegar y operar son todas necesarias, y pocas personas son expertas en todas.
- **Las entregas entre equipos crean colas.** Cada frontera funcional es una [entrega](https://en.wikipedia.org/wiki/Hand-off) con tiempo de espera y contexto perdido.
- **La retroalimentación debe ser rápida.** Los defectos que encuentra la persona que escribió el código, el mismo día, son baratos. Los defectos que encuentra alguien más semanas después son caros.
- **Los especialistas quieren pares.** Una tester o un diseñador solo en un equipo de producto puede sentirse aislado y dejar de crecer profesionalmente.
- **Algunas habilidades escasean.** Puede no haber suficientes ingenieros de seguridad o científicas de datos para poner uno en cada equipo.
- **La responsabilidad no debería dividirse.** Cuando la calidad le pertenece a QA y la disponibilidad a operaciones, los desarrolladores no rinden cuentas de ninguna de las dos.

## Solución

Forma cada equipo alrededor de un producto, un área de funcionalidades o un flujo de valor, y dótalo de las habilidades que ese trabajo necesita la mayor parte del tiempo. Haz al equipo responsable del resultado, desde el descubrimiento hasta la operación. Usa una [Definición de terminado](../definición-de-terminado/) compartida que incluya probado, desplegado y monitorizado, para que no se pueda declarar algo «terminado» en una frontera funcional.

Los participantes son:

- **El equipo**: por lo general de cinco a nueve personas (consulta [Equipo de dos pizzas](../equipo-de-dos-pizzas/)) con una mezcla como una persona dueña de producto, una persona de diseño, varias personas desarrolladoras, alguien fuerte en pruebas y alguien fuerte en operaciones. Las personas tienen una especialidad principal y desarrollan habilidades secundarias, lo que a menudo se describe como perfil «en forma de T».
- **El objetivo compartido**: un resultado de producto del que todo el equipo es dueño, no un entregable funcional como «requisitos aprobados» o «pruebas pasadas».
- **Equipos de apoyo**: un [Equipo de plataforma](../equipo-de-plataforma/) para la infraestructura de autoservicio, y un [Equipo habilitador](../equipo-habilitador/) para las habilidades escasas como la seguridad o el rendimiento, que acompaña en lugar de quitar el trabajo.
- **Capítulos o comunidades de práctica**: grupos entre equipos donde los especialistas (testers, diseñadores) comparten oficio y estándares.

[Equipo multifuncional](https://en.wikipedia.org/wiki/Cross-functional_team) es un término amplio de gestión; en el software es la base de formas más específicas. Un [Equipo de funcionalidad](../equipo-de-funcionalidad/) es un equipo multifuncional que además trabaja en todos los componentes. Un [Equipo alineado al flujo](../equipo-alineado-al-flujo/) es un equipo multifuncional alineado a un flujo de cambio del negocio. La regla de las dos pizzas añade un límite de tamaño. Por lo general quieres todas estas propiedades juntas, pero la multifuncionalidad es la que elimina las entregas entre departamentos.

## Estructura

```mermaid
flowchart LR
    subgraph Before["Functional silos"]
        direction LR
        A[Analysis] --> UX[Design] --> D[Development] --> Q[QA] --> O[Operations]
    end
    subgraph After["Cross-functional team"]
        direction TB
        PO[Product] --- DS[Design]
        DS --- DEV[Developers]
        DEV --- TQ[Testing]
        TQ --- OPS[Operations]
        OPS --- PO
    end
    Before -. reorganize .-> After
```

A la izquierda, el trabajo pasa por los departamentos en secuencia, y cada flecha es una cola. A la derecha, las mismas habilidades están en un solo equipo y trabajan juntas en el mismo elemento al mismo tiempo. Los vínculos forman un bucle porque la retroalimentación va en todas direcciones: los datos de operaciones llegan a las decisiones de producto, y el diseño de pruebas empieza durante el descubrimiento.

## Ejemplo

Un equipo multifuncional necesita cobertura (alguien puede hacer cada habilidad esencial) y profundidad (más de una persona puede, para que el equipo sobreviva a unas vacaciones). El TypeScript de abajo compara la plantilla de un equipo con las habilidades que su trabajo requiere e informa de las brechas y los puntos únicos de fallo, la versión a nivel de equipo del [factor bus](https://en.wikipedia.org/wiki/Bus_factor). Los equipos lo ejecutan durante la planificación cuando alguien se une o se va.

```typescript
type Skill = "product" | "ux-design" | "frontend" | "backend" | "testing" | "operations" | "data" | "security";
type Level = 1 | 2 | 3; // 1 = can help, 2 = can work alone, 3 = can teach

interface Member {
  name: string;
  skills: Partial<Record<Skill, Level>>;
  availability: number; // fraction of time on this team, 0..1
}

interface SkillRequirement {
  skill: Skill;
  minimumPeopleAtLevel2: number;
  canBeBorrowed: boolean; // true if an enabling team can supply it
}

interface CoverageReport {
  missing: Skill[];        // nobody at level 2 or above, and not borrowable
  borrowed: Skill[];       // provided by an enabling or platform team
  singlePointsOfFailure: { skill: Skill; person: string }[];
  learningPairs: { skill: Skill; expert: string; learner: string }[];
}

export function assessCoverage(members: readonly Member[], needs: readonly SkillRequirement[]): CoverageReport {
  const report: CoverageReport = { missing: [], borrowed: [], singlePointsOfFailure: [], learningPairs: [] };

  for (const need of needs) {
    const capable = members.filter((m) => (m.skills[need.skill] ?? 0) >= 2 && m.availability >= 0.5);
    if (capable.length === 0) {
      (need.canBeBorrowed ? report.borrowed : report.missing).push(need.skill);
      continue;
    }
    if (capable.length < need.minimumPeopleAtLevel2) {
      const expert = capable[0]!;
      report.singlePointsOfFailure.push({ skill: need.skill, person: expert.name });
      const learner = members.find((m) => m !== expert && (m.skills[need.skill] ?? 0) === 1);
      if (learner && (expert.skills[need.skill] ?? 0) === 3) {
        report.learningPairs.push({ skill: need.skill, expert: expert.name, learner: learner.name });
      }
    }
  }
  return report;
}
```

Este es el equipo de reclamaciones del planteamiento del problema, después de reorganizarse:

```typescript
const claimsTeam: Member[] = [
  { name: "Priya", availability: 1, skills: { product: 3, data: 1 } },
  { name: "Marco", availability: 1, skills: { "ux-design": 3, frontend: 1 } },
  { name: "Hana", availability: 1, skills: { frontend: 3, backend: 2, testing: 2 } },
  { name: "Diego", availability: 1, skills: { backend: 3, operations: 3, data: 2 } },
  { name: "Sofia", availability: 1, skills: { testing: 3, backend: 1, operations: 1 } },
  { name: "Ken", availability: 0.3, skills: { backend: 2, frontend: 2 } },
];

const claimsNeeds: SkillRequirement[] = [
  { skill: "product", minimumPeopleAtLevel2: 1, canBeBorrowed: false },
  { skill: "ux-design", minimumPeopleAtLevel2: 1, canBeBorrowed: false },
  { skill: "frontend", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "backend", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "testing", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "operations", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "security", minimumPeopleAtLevel2: 1, canBeBorrowed: true },
];

console.log(assessCoverage(claimsTeam, claimsNeeds));
// {
//   missing: [],
//   borrowed: ["security"],
//   singlePointsOfFailure: [{ skill: "frontend", person: "Hana" }, { skill: "operations", person: "Diego" }],
//   learningPairs: [{ skill: "frontend", expert: "Hana", learner: "Marco" }, { skill: "operations", expert: "Diego", learner: "Sofia" }],
// }
```

El informe dice que el equipo es multifuncional (no falta nada), se apoya en un equipo habilitador para la seguridad y tiene dos puntos delgados. La habilidad de frontend de Ken no cuenta porque solo dedica el 30 % a este equipo, que es justo el tipo de fragilidad escondida que un organigrama compartido oculta. Las parejas de aprendizaje sugeridas son un remedio barato: Marco programa en pareja con Hana en el trabajo de frontend, Sofia acompaña a Diego en sus turnos de guardia.

## Cuándo usarlo

- El trabajo espera con regularidad en colas entre departamentos (análisis, diseño, desarrollo, QA, operaciones, DBA).
- Los defectos se encuentran tarde y los encuentran personas distintas de quienes los introdujeron.
- Quieres que los equipos rindan cuentas de resultados, incluida la fiabilidad en producción, no de entregables funcionales.
- Estás adoptando [DevOps](https://en.wikipedia.org/wiki/DevOps), la entrega continua o un framework ágil como Scrum, que dan por hecho los equipos multifuncionales.
- El producto se puede dividir en áreas de las que puede ser dueño un solo equipo de cinco a nueve personas.

## Cuándo no usarlo

- Una habilidad es tan escasa que repartirla entre los equipos deja a cada equipo con una fracción de persona. Concéntrala en un [Equipo habilitador](../equipo-habilitador/) o en un equipo de especialistas en lugar de fingir que cada equipo la tiene.
- El trabajo es una especialidad profunda y estrecha, como el back end de un compilador o un solucionador numérico, donde el equipo es por necesidad mayormente de especialistas de un solo tipo.
- La regulación exige una verificación independiente, como la separación de funciones entre quienes construyen y quienes aprueban las entregas. Igual puedes ser multifuncional, pero mantén explícita la independencia requerida.
- Solo estás reorganizando los nombres. Poner a una tester en la plantilla del equipo mientras sus prioridades siguen viniendo de un responsable de QA no es multifuncional.
- La organización es un solo equipo pequeño. Ya es multifuncional por necesidad.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina las entregas entre departamentos y sus colas | Los especialistas pueden sentirse aislados sin una disciplina de casa |
| Retroalimentación rápida: el equipo que construye también prueba y opera | Las habilidades escasas no se pueden poner en cada equipo |
| Responsabilidad no dividida sobre la calidad y la fiabilidad | Los estándares pueden divergir entre equipos sin comunidades de práctica |
| Fomenta las habilidades en forma de T y el entendimiento compartido | Algunas personas se resisten a hacer trabajo fuera de su especialidad |
| Hace que los equipos puedan ser dueños de resultados, no de tareas | La utilización de cada especialista puede parecer más baja en el papel |

La tensión central está entre la eficiencia de flujo y la eficiencia de recursos. Los departamentos funcionales mantienen ocupado a cada especialista y les permiten profundizar en su oficio con sus pares, lo que parece eficiente en un informe de utilización. Los equipos multifuncionales a veces dejan a una diseñadora o a un tester con menos que carga completa, pero el trabajo pasa por el equipo sin esperar, que es lo que notan los clientes. Resuélvelo manteniendo los equipos multifuncionales y a los especialistas conectados mediante capítulos o comunidades de práctica, para que el oficio se siga compartiendo entre equipos.

## Notas de implementación

- **Define terminado como terminado.** «Terminado» debe significar entregado y observable, no «entregado a QA». Una [Definición de terminado](../definición-de-terminado/) que incluya el despliegue y la monitorización obliga al equipo a ser dueño de todo el flujo.
- **Dale al equipo sus propias prioridades.** Si los integrantes del equipo siguen recibiendo prioridades de responsables funcionales, el equipo es una reunión, no un equipo.
- **Desarrolla a propósito las habilidades en forma de T.** Usa la [Programación en pareja](../programación-en-pareja/) y la [Programación en grupo](../programación-en-grupo/) para difundir dentro del equipo las habilidades de pruebas, operaciones y frontend.
- **Da plataformas, no tickets.** Los equipos no pueden ser dueños de las operaciones si cada cambio de entorno necesita un ticket a otro grupo. La infraestructura de autoservicio de un [Equipo de plataforma](../equipo-de-plataforma/) hace práctica la multifuncionalidad.
- **Mantén conectados a los especialistas.** Una [Comunidad de práctica](../comunidad-de-práctica/) les da a testers, diseñadores e ingenieros de fiabilidad de sitios un lugar para compartir técnicas y estándares entre equipos.
- **Cuidado con el héroe.** Un equipo multifuncional donde una sola persona es la única que puede desplegar recreó un silo dentro del equipo. Consulta [Desarrollador héroe](../desarrollador-héroe/).
- **Mide el flujo, no la utilización.** El tiempo de entrega, la frecuencia de despliegue y la tasa de fallos de los cambios (las métricas popularizadas por *Accelerate*) muestran si el cambio ayudó.

## Usos conocidos

- Scrum requiere equipos multifuncionales; la Guía de Scrum dice que los Scrum Teams son multifuncionales, con todas las habilidades necesarias para crear valor en cada sprint.
- La práctica «Whole Team» de Extreme Programming pone a clientes, testers y programadores en un solo equipo.
- El principio de Amazon «you build it, you run it», descrito por Werner Vogels en una entrevista de 2006 en ACM Queue, hace a los equipos de desarrollo responsables de operar sus servicios.
- El estudio de 1986 de Hirotaka Takeuchi e Ikujiro Nonaka sobre el desarrollo de productos en empresas como Honda, Canon y Fuji-Xerox describió equipos multidisciplinarios que trabajaban en fases solapadas, el artículo que le dio su nombre a Scrum.

## Patrones relacionados

- [Equipo de dos pizzas](../equipo-de-dos-pizzas/): el límite de tamaño que mantiene a un equipo multifuncional capaz de coordinarse de manera informal.
- [Equipo de funcionalidad](../equipo-de-funcionalidad/): un equipo multifuncional que además trabaja en todos los componentes.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): un equipo multifuncional alineado a un flujo de cambio del negocio.
- [Equipo habilitador](../equipo-habilitador/): aporta las habilidades escasas acompañando en lugar de quitar el trabajo.
- [Equipo de plataforma](../equipo-de-plataforma/): ofrece infraestructura de autoservicio para que los equipos puedan ser dueños de las operaciones.
- [Definición de terminado](../definición-de-terminado/): el acuerdo compartido que evita que el trabajo esté «terminado» en una frontera funcional.
- [Desarrollador héroe](../desarrollador-héroe/): el antipatrón en el que puede caer un equipo multifuncional si no se comparten las habilidades.
- [Ley de Conway](../ley-de-conway/): los silos funcionales producen sistemas por capas; los equipos multifuncionales producen sistemas divididos por capacidad.

## Referencias y lecturas adicionales

- Wikipedia, «Cross-functional team». <https://en.wikipedia.org/wiki/Cross-functional_team>
- Hirotaka Takeuchi e Ikujiro Nonaka, «The New New Product Development Game», *Harvard Business Review*, enero de 1986.
- Ken Schwaber y Jeff Sutherland, *The Scrum Guide*, 2020. <https://scrumguides.org/scrum-guide.html>
- Kent Beck con Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004.
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Gene Kim, Jez Humble, Patrick Debois y John Willis, *The DevOps Handbook*, IT Revolution, 2016.
- Jim Gray, «A Conversation with Werner Vogels», *ACM Queue*, vol. 4, núm. 4, 2006.
