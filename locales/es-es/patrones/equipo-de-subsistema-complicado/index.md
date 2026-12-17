---
title: Equipo de subsistema complicado
slug: equipo-de-subsistema-complicado
category: organizational
kind: pattern
summary: Un equipo dueño de una parte del sistema que requiere un conocimiento especializado profundo, y que la expone mediante una interfaz sencilla para que los equipos alineados al flujo puedan usarla sin dominarla.
aliases:
  - Equipo de componente especializado
  - Complicated-Subsystem Team
  - Specialist Component Team
tags:
  - organization
  - team-topology
  - specialization
  - ownership
related:
  - equipo-alineado-al-flujo
  - equipo-de-plataforma
  - equipo-habilitador
  - dominio-central
  - contexto-delimitado
  - capa-anticorrupción
  - maniobra-inversa-de-conway
---
# Equipo de subsistema complicado

## Resumen

Un equipo de subsistema complicado es dueño de un componente cuyo funcionamiento interno necesita una experiencia especializada y rara: un motor de optimización de precios, un códec de vídeo, un modelo de detección de fraude, un motor de cálculo de impuestos, un algoritmo de trading en tiempo real. Esconde esa complejidad detrás de una interfaz clara. Los equipos alineados al flujo usan el subsistema como un servicio, lo que mantiene el conocimiento especializado fuera de sus cabezas, que ya están llenas.

## También conocido como

Equipo de componente especializado (Specialist Component Team). El nombre viene de *Team Topologies* de Matthew Skelton y Manuel Pais. Es un tipo de equipo de componente deliberadamente estrecho: la estrechez es justo el punto.

## Intención

Reducir la [carga cognitiva](https://en.wikipedia.org/wiki/Cognitive_load) de los equipos alineados al flujo aislando una parte verdaderamente complicada del sistema con un grupo pequeño de especialistas que pueden ser dueños de ella a fondo, y conectándola con el resto del sistema mediante una interfaz estable y sencilla.

## Problema

Una empresa de reparto de supermercado tiene equipos alineados al flujo de pedidos, de despacho y de experiencia de los repartidores. Despacho necesita rutas: con los pedidos, los repartidores, las furgonetas y las ventanas de entrega de hoy, ¿qué furgoneta va a dónde y en qué orden? Ese es un problema de enrutamiento de vehículos con ventanas de tiempo, un problema de optimización difícil. Las buenas soluciones necesitan experiencia en investigación de operaciones, mediciones comparativas cuidadosas y un ajuste constante.

Al principio el equipo de despacho es dueño del enrutamiento junto con todo lo demás: asignar repartidores, notificar a los clientes, gestionar las entregas fallidas. Contrata a una especialista en investigación de operaciones. La especialista construye un solucionador que funciona, pero nadie más del equipo lo entiende. La planificación de los sprints del equipo se divide entre las funcionalidades de cara al cliente y la investigación del solucionador, que se mueve a otro ritmo. Cuando la especialista se va de vacaciones, un bug del solucionador detiene todos los cambios de rutas durante una semana. Cuando la especialista deja la empresa, el equipo congela el solucionador, y la calidad de las rutas se degrada poco a poco conforme crece el negocio.

La jugada contraria también es tentadora: dividir cada capa técnica en su propio equipo de componente. Eso recrea la organización cargada de entregas entre equipos que los equipos alineados al flujo debían reemplazar. El problema es aislar lo difícil sin fragmentar todo lo demás.

## Contexto y fuerzas

- **Algunos conocimientos son profundos y raros.** Las matemáticas, el procesamiento de señales, el aprendizaje automático, el cálculo regulatorio y los sistemas de tiempo real requieren años de dominio.
- **Los equipos alineados al flujo tienen una carga cognitiva limitada.** Añadir un dominio especializado a un equipo que ya es dueño de un flujo del negocio lo sobrecarga.
- **Los especialistas necesitan pares.** Una experta sola dentro de un equipo de funcionalidad no tiene quién revise su trabajo y es un punto único de fallo.
- **El trabajo especializado tiene otro ritmo.** La investigación y las mediciones comparativas no caben bien en los sprints de funcionalidades.
- **Cada equipo adicional añade una frontera.** Cada equipo nuevo crea entregas e interfaces, así que los equipos especializados deben ser raros y justificados.
- **Las interfaces deben mantenerse sencillas.** Un subsistema que requiere un conocimiento profundo para llamarlo no le ha reducido la carga a nadie.

## Solución

Crea un equipo pequeño de especialistas que sean dueños de la parte complicada de punta a punta, y haz que su producto principal sea una interfaz sencilla y estable.

- **Justifícalo con la complejidad, no con la reutilización.** La razón del equipo es que el subsistema necesita conocimiento especializado. La infraestructura compartida y genérica corresponde al [Equipo de plataforma](../equipo-de-plataforma/). El código que simplemente es reutilizable no justifica un equipo de subsistema complicado.
- **Exponlo como un servicio.** Los equipos alineados al flujo consumen el subsistema mediante una API o una biblioteca, en el modo de interacción X como servicio. No necesitan saber cómo funciona el solucionador, el modelo o el motor.
- **Colabora mientras se forma la interfaz.** Al principio, el equipo especializado y el principal equipo consumidor trabajan de cerca (el modo de colaboración) para descubrir las entradas, las salidas y el comportamiento ante fallos correctos. Después pasan a X como servicio.
- **Mantén al equipo pequeño y centrado.** Un subsistema por equipo. Si el equipo empieza a acumular componentes sin relación, se está convirtiendo en un equipo de componente genérico.
- **Sé dueño también de las operaciones.** El equipo opera su subsistema en producción, con sus propios objetivos de nivel de servicio.

Los participantes son:

- **Equipo de subsistema complicado**: los especialistas dueños del subsistema.
- **Subsistema**: el componente complicado, como un solucionador, un modelo o un motor.
- **Interfaz**: un contrato pequeño, documentado y versionado que esconde la complejidad.
- **Equipos alineados al flujo consumidores**: uno o más equipos que usan el subsistema para entregar sus flujos.

## Estructura

```mermaid
flowchart LR
    subgraph Dispatch[Dispatch stream-aligned team]
        DS[Dispatch service]
        FB[Fallback: nearest-neighbor heuristic]
    end
    subgraph Routing[Routing complicated-subsystem team]
        API[Route planning API v2]
        SOLVER[VRP solver, tuning, benchmarks]
    end
    DS -- X-as-a-Service --> API
    API --> SOLVER
    DS -. on timeout .-> FB
    DE[Driver experience team] -- X-as-a-Service --> API
```

El equipo de despacho llama a una API pequeña con pedidos, furgonetas y ventanas de tiempo, y recibe rutas. Detrás de la API, el equipo de enrutamiento es dueño del solucionador, de su ajuste y de sus mediciones comparativas. El equipo de experiencia de los repartidores usa la misma API para volver a planificar una sola ruta cuando un repartidor se retrasa. Si el solucionador es demasiado lento, despacho recurre a una heurística sencilla de la que es dueño, así que el subsistema es importante pero no es un punto único de fallo.

## Ejemplo

La interfaz es donde este patrón vive o muere. Aquí está el contrato publicado y el cliente del equipo de enrutamiento. Fíjate en lo que la interfaz no expone: la elección del solucionador, los parámetros de búsqueda, las matrices de distancias. Acepta conceptos del negocio y devuelve conceptos del negocio.

```typescript
// @acme/route-planning: published by the routing team.
export interface Stop {
  orderId: string;
  location: { lat: number; lng: number };
  window: { from: string; to: string }; // ISO timestamps
  serviceMinutes: number;
}

export interface Vehicle {
  vehicleId: string;
  depot: { lat: number; lng: number };
  capacityCrates: number;
  shift: { from: string; to: string };
}

export interface PlanRequest {
  stops: Stop[];
  vehicles: Vehicle[];
  crates: Record<string, number>; // orderId -> crate count
  deadlineMs: number;             // how long the caller is willing to wait
}

export interface PlannedRoute {
  vehicleId: string;
  orderIds: string[]; // in visiting order
  etas: string[];
  totalKm: number;
}

export interface PlanResult {
  routes: PlannedRoute[];
  unassigned: string[];
  quality: "optimal" | "good" | "best-effort";
}

export class RoutePlanningClient {
  constructor(private readonly baseUrl: string) {}

  async plan(request: PlanRequest): Promise<PlanResult> {
    const response = await fetch(`${this.baseUrl}/v2/plans`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      // Leave the solver the time the caller asked for, plus network slack.
      signal: AbortSignal.timeout(request.deadlineMs + 500),
    });
    if (response.status === 422) {
      const { problems } = (await response.json()) as { problems: string[] };
      throw new RangeError(`Unplannable request: ${problems.join("; ")}`);
    }
    if (!response.ok) throw new Error(`Route planning failed: HTTP ${response.status}`);
    return (await response.json()) as PlanResult;
  }
}
```

El equipo de despacho lo usa sin saber nada de algoritmos de enrutamiento de vehículos. Es dueño de su propia alternativa, porque qué hacer cuando el enrutamiento no está disponible es una decisión de despacho, no una decisión de enrutamiento.

```typescript
// dispatch-service/planDay.ts: owned by the dispatch team.
import { RoutePlanningClient, type PlanRequest, type PlanResult, type Stop, type Vehicle } from "@acme/route-planning";

const routing = new RoutePlanningClient("https://route-planning.internal.example.com");

export async function planDay(stops: Stop[], vehicles: Vehicle[], crates: Record<string, number>): Promise<PlanResult> {
  const request: PlanRequest = { stops, vehicles, crates, deadlineMs: 20_000 };
  try {
    return await routing.plan(request);
  } catch (error) {
    if (error instanceof RangeError) throw error; // bad input: fix it, do not hide it
    console.warn("route planning unavailable, using nearest-neighbor fallback", error);
    return nearestNeighborFallback(stops, vehicles);
  }
}

function nearestNeighborFallback(stops: Stop[], vehicles: Vehicle[]): PlanResult {
  // Deliberately simple: round-robin stops sorted by window start. Good enough for a bad day.
  const sorted = [...stops].sort((a, b) => a.window.from.localeCompare(b.window.from));
  const routes = vehicles.map((v) => ({ vehicleId: v.vehicleId, orderIds: [] as string[], etas: [] as string[], totalKm: 0 }));
  if (routes.length === 0) return { routes: [], unassigned: stops.map((s) => s.orderId), quality: "best-effort" };
  sorted.forEach((stop, i) => {
    const route = routes[i % routes.length];
    route.orderIds.push(stop.orderId);
    route.etas.push(stop.window.from);
  });
  return { routes, unassigned: [], quality: "best-effort" };
}
```

Esta división le permite a cada equipo centrarse. El equipo de enrutamiento puede cambiar su solucionador, añadir datos de tráfico o ajustarlo para el consumo de combustible sin ningún cambio en despacho, mientras el contrato se mantenga. El equipo de despacho puede rediseñar cómo se asignan los repartidores sin aprender de metaheurísticas. El campo `quality` y el parámetro `deadlineMs` son los únicos lugares donde se asoma la naturaleza del solucionador, y ambos se expresan en términos que le importan al consumidor.

## Cuándo usarlo

- Un componente necesita una experiencia que la mayoría de las personas ingenieras no tiene y no puede aprender razonablemente sobre la marcha, como la optimización matemática, los modelos de aprendizaje automático, el procesamiento de audio o vídeo, la criptografía o el cálculo regulatorio complejo.
- El trabajo especializado está sobrecargando a un equipo alineado al flujo o frenando su flujo.
- Una o dos personas especialistas están aisladas dentro de equipos de funcionalidad y se convirtieron en puntos únicos de fallo.
- El subsistema se puede esconder detrás de una interfaz mucho más sencilla que su implementación.
- El subsistema cambia a un ritmo distinto del de los flujos que lo usan, por ejemplo mediante ciclos de investigación y de mediciones comparativas.

## Cuándo no usarlo

- El componente es solo compartido o reutilizable, no complicado. La infraestructura compartida le corresponde a un [Equipo de plataforma](../equipo-de-plataforma/); de las bibliotecas compartidas puede ser dueño cualquier equipo.
- Quieres un equipo por capa técnica (un equipo de base de datos, un equipo de frontend). Eso vuelve a introducir las entregas entre equipos y es lo contrario de este patrón.
- El conocimiento especializado se les puede enseñar a los equipos alineados al flujo en semanas. Un [Equipo habilitador](../equipo-habilitador/) es más barato y evita una frontera nueva.
- La interfaz del subsistema no se puede hacer sencilla, así que cada consumidor igual debe entender las partes internas. Replantea primero la frontera.
- La parte complicada es el [Dominio central](../dominio-central/) de la empresa y pertenece a un solo flujo. Considera hacerla responsabilidad de ese equipo alineado al flujo y sumar al equipo a los especialistas que necesita.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene la complejidad especializada fuera de los equipos alineados al flujo | Añade una frontera entre equipos y una interfaz que mantener |
| Les da a los especialistas pares, revisión y un ritmo sostenible | Los consumidores dependen del roadmap de otro equipo para los cambios del subsistema |
| Permite que el subsistema evolucione de forma independiente detrás de un contrato estable | Puede derivar en un equipo de componente de propósito general que es dueño de demasiado |
| Reduce el riesgo de depender de personas clave | Los especialistas pueden perder contacto con cómo se usa el subsistema |
| Propiedad clara de la calidad, el rendimiento y las operaciones del subsistema | Es difícil de formar; la experiencia es rara por definición |

La tensión central está entre el aislamiento y el flujo. Aislar la complejidad ayuda a los equipos alineados al flujo, pero cada frontera nueva entre equipos añade coordinación. Usa este tipo de equipo con moderación, solo donde el conocimiento sea verdaderamente especializado, y mantén la interfaz tan sencilla que consumirla cueste mucho menos de lo que costaría entenderla. Cuando los consumidores deben coordinarse con el equipo del subsistema para cada cambio, la frontera está en el lugar equivocado.

## Notas de implementación

- **Diseña el contrato en términos del negocio.** Las entradas y las salidas deberían ser cosas que los consumidores ya entienden. Deja escapar detalles de implementación solo cuando le importen al consumidor, y entonces nómbralos en términos del consumidor.
- **Versiona la interfaz.** Los equipos especializados iteran rápido por dentro; los consumidores necesitan estabilidad. Publica APIs versionadas y depreca de forma deliberada.
- **Deja que los consumidores sean dueños de sus alternativas.** El equipo del subsistema no puede saber qué debería hacer cada flujo cuando el subsistema no está disponible. Patrones como la [Capa anticorrupción](../capa-anticorrupción/) ayudan a los consumidores a mantener el modelo del subsistema fuera de su propio [Contexto delimitado](../contexto-delimitado/).
- **Mantén a los especialistas cerca de las personas usuarias.** Rota de vez en cuando a los especialistas por los equipos consumidores, o haz que se unan a la planificación, para que el subsistema resuelva problemas reales.
- **Haz las mediciones comparativas en público.** Publica métricas de calidad (longitud de las rutas, precisión del modelo, exactitud del cálculo) para que los consumidores puedan ver mejorar el subsistema y detectar regresiones.
- **Vigila la cantidad.** Si tu organización tiene muchos equipos de subsistema complicado, algunos de ellos probablemente son equipos de componente disfrazados.

## Usos conocidos

- *Team Topologies* (2019) define el equipo de subsistema complicado como uno de los cuatro tipos de equipo fundamentales, y cita ejemplos como códecs de procesamiento de vídeo, modelos matemáticos, conciliación de operaciones en tiempo real y motores de reconocimiento facial.
- El resumen de Martin Fowler de 2023 sobre *Team Topologies* describe a estos equipos como los que gestionan componentes que necesitan un conocimiento especializado profundo.
- Los equipos de modelos de aprendizaje automático que publican APIs de predicción (puntajes de fraude, recomendaciones, pronósticos de demanda) para los equipos de producto suelen seguir esta forma.

## Patrones relacionados

- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): el consumidor del subsistema, al que este equipo existe para quitarle carga.
- [Equipo de plataforma](../equipo-de-plataforma/): también da servicios a los equipos alineados al flujo, pero de capacidades amplias y genéricas en lugar de especializadas y profundas.
- [Equipo habilitador](../equipo-habilitador/): transfiere conocimiento que se puede aprender; un equipo de subsistema complicado conserva el conocimiento demasiado profundo para transferirlo.
- [Dominio central](../dominio-central/): a veces la parte complicada es el dominio central, lo que cambia cómo formas el equipo.
- [Contexto delimitado](../contexto-delimitado/): un subsistema suele formar su propio contexto delimitado con su propio modelo.
- [Capa anticorrupción](../capa-anticorrupción/): protege a los consumidores del modelo interno del subsistema.
- [Maniobra inversa de Conway](../maniobra-inversa-de-conway/): el diseño deliberado de equipos en el que este tipo de equipo es una opción.

## Referencias y lecturas adicionales

- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Team Topologies, «Key Concepts». <https://teamtopologies.com/key-concepts>
- Martin Fowler, «Team Topologies», martinfowler.com, 2023. <https://martinfowler.com/bliki/TeamTopologies.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Melvin E. Conway, «How Do Committees Invent?», *Datamation*, abril de 1968. <https://www.melconway.com/Home/Committees_Paper.html>
- David L. Parnas, «On the Criteria to Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 1972. <https://doi.org/10.1145/361598.361623>
- Wikipedia, «Vehicle routing problem». <https://en.wikipedia.org/wiki/Vehicle_routing_problem>
