---
title: Presentación-abstracción-control
slug: presentación-abstracción-control
category: architecture
kind: pattern
summary: Estructura un sistema interactivo como un árbol de agentes que cooperan, cada uno con su propia presentación, abstracción y control, donde solo los controles hablan entre sí.
aliases:
  - PAC
  - Agentes PAC
  - Presentation-Abstraction-Control
  - PAC agents
tags:
  - posa
  - user-interface
  - interactive-systems
  - hierarchy
related:
  - modelo-vista-controlador
  - modelo-vista-presentador
  - modelo-de-presentación
  - mediador
  - compuesto
  - microfrontends
  - separación-de-responsabilidades
  - arquitectura-en-capas
---
# Presentación-abstracción-control

## Resumen

Presentación-abstracción-control (PAC) organiza una aplicación interactiva como una jerarquía de agentes. Cada agente es dueño de una pequeña porción de la funcionalidad y la divide en tres: una presentación que muestra cosas y recibe la entrada, una abstracción que contiene los datos y las reglas, y un control que conecta a las dos y habla con los agentes de arriba y de abajo. Los agentes nunca se meten en la presentación ni en la abstracción de los demás; toda la cooperación fluye a través de los controles.

## También conocido como

PAC, agentes PAC. El estilo modelo-vista-controlador jerárquico (HMVC), descrito después para aplicaciones Java, llega a una forma muy parecida.

## Intención

Dividir un sistema interactivo grande en agentes semiindependientes que gestionan cada uno una responsabilidad de la interacción con la persona usuaria, para que los agentes se puedan desarrollar, cambiar y reemplazar sin perturbarse entre sí, y para que la coordinación entre ellos tenga un hogar explícito.

## Problema

Imagina la consola de operaciones de una empresa que opera cuatro almacenes de preparación de pedidos. La consola muestra un panel de existencias bajas por almacén, una cola de pedidos pendientes por almacén, un resumen de toda la empresa arriba y un botón de reabastecimiento que llama al sistema de compras. Los niveles de existencias llegan como un flujo de eventos desde el backend.

La primera versión se escribió como una sola gran tríada de [Modelo-vista-controlador](../modelo-vista-controlador/): un modelo con los datos de todos los almacenes, un controlador, muchas vistas. Funcionó para un almacén. Con cuatro, el modelo se volvió un cajón de sastre de mapas indexados por ID de almacén, cada vista se suscribía a cada cambio y filtraba lo que no necesitaba, y al controlador le creció un `switch` sobre cada tipo de evento. Cuando el equipo quiso agregar un panel de devoluciones solo para un almacén, tuvo que tocar el modelo compartido, el controlador compartido y tres vistas. Nadie podía decir qué parte del código era dueña del «almacén B».

El problema es que la interfaz no es una sola cosa. Es un conjunto de partes que cooperan en distintos niveles: empresa, almacén, panel. Cada nivel tiene sus propios datos, su propia visualización y sus propias reglas para pasar información hacia arriba y hacia abajo. Una sola tríada plana no puede expresar eso.

## Contexto y fuerzas

- **Los sistemas interactivos se construyen con muchas partes semiindependientes.** Cada parte tiene su propio estado y su propia vista, y aun así algunos datos y decisiones se comparten.
- **Las partes cambian a ritmos distintos.** Un panel nuevo no debería obligar a editar el modelo de datos central ni paneles sin relación.
- **La coordinación necesita un hogar.** Cuando un reabastecimiento en un panel debe actualizar el resumen de arriba, algo tiene que enrutar ese mensaje.
- **Distintos niveles necesitan distintas vistas de los mismos datos.** El resumen de la empresa quiere totales; el panel del almacén quiere partidas.
- **El toolkit de interfaz de usuario cambia con más frecuencia que el dominio.** El código de presentación debería poder reemplazarse sin tocar la gestión de datos.
- **Demasiada estructura cuesta.** Dividir cada widget en tres objetos y un protocolo de mensajes puede enterrar una funcionalidad pequeña bajo la ceremonia.

## Solución

Modela la aplicación como un árbol de agentes PAC. Cada agente tiene tres componentes:

- **Presentación**: el comportamiento visible del agente. Renderiza la salida y recibe la entrada de la persona usuaria, y no sabe nada de otros agentes.
- **Abstracción**: el modelo de datos del agente y las operaciones sobre él. No sabe nada de la presentación.
- **Control**: el único componente que habla con los otros dos, y el único que habla con otros agentes. Traduce entre los datos de la abstracción y el formato de la presentación, y envía y recibe mensajes de su padre y de sus hijos.

Los agentes caen en tres roles, siguiendo la descripción de *Pattern-Oriented Software Architecture, Volume 1* (POSA1):

- **Agente de nivel superior**: es dueño del modelo de datos global y de la funcionalidad central. Su presentación a menudo es delgada o no existe.
- **Agentes de nivel intermedio**: agrupan y coordinan a los agentes inferiores, y a menudo representan una combinación de vistas o un subsistema.
- **Agentes de nivel inferior**: conceptos autocontenidos con los que la persona usuaria trabaja directamente, como un panel, un gráfico o un editor.

La información fluye solo a lo largo del árbol a través de los controles. Un agente de nivel inferior que necesita datos globales le pregunta al control de su padre, que puede pasar la solicitud hacia arriba. Un cambio en la parte superior se difunde hacia abajo, y cada control decide si a su propia abstracción le importa. Esta es la idea del [Mediador](../mediador/) aplicada de forma recursiva, y es una forma fuerte de [separación de responsabilidades](https://en.wikipedia.org/wiki/Separation_of_concerns).

## Estructura

```mermaid
flowchart TD
    subgraph Top["Top-level agent: console"]
        TC[Control] --- TA[Abstraction: backend client]
        TC --- TP[Presentation: summary bar]
    end
    subgraph WA["Intermediate agent: warehouse A"]
        WC[Control] --- WAbs[Abstraction: warehouse state]
    end
    subgraph LS["Bottom agent: low-stock panel"]
        LC[Control] --- LA[Abstraction]
        LC --- LP[Presentation]
    end
    subgraph OQ["Bottom agent: order queue"]
        OC[Control] --- OA[Abstraction]
        OC --- OP[Presentation]
    end
    TC <--> WC
    WC <--> LC
    WC <--> OC
```

Cada flecha entre agentes conecta controles. El agente superior recibe los eventos del backend y los difunde hacia abajo. El agente del almacén los filtra para su propio almacén y los reenvía. Cada agente inferior actualiza su abstracción y le pide a su presentación que vuelva a dibujar. Cuando la persona usuaria hace clic en «reabastecer» en un panel, la solicitud sube por el control del almacén hasta el control superior, que es dueño de la conexión con el sistema de compras.

## Ejemplo

El ejemplo construye la consola de almacenes sin un framework de interfaz. Una interfaz `Display` sustituye a lo que sea que renderice la salida, así que los mismos agentes funcionan en un navegador, una terminal o una prueba.

```typescript
type AgentMessage =
  | { type: "inventory-changed"; warehouseId: string; sku: string; onHand: number }
  | { type: "order-queued"; warehouseId: string; orderId: string }
  | { type: "order-shipped"; warehouseId: string; orderId: string }
  | { type: "reorder-requested"; warehouseId: string; sku: string };

interface Display {
  render(region: string, lines: string[]): void;
}

// The base class is the "control" plumbing every agent shares.
abstract class PacAgent {
  private parent?: PacAgent;
  private readonly children: PacAgent[] = [];

  addChild(child: PacAgent): this {
    child.parent = this;
    this.children.push(child);
    return this;
  }

  protected sendUp(message: AgentMessage): void {
    this.parent?.onChildMessage(message);
  }

  protected sendDown(message: AgentMessage): void {
    for (const child of this.children) child.onParentMessage(message);
  }

  onChildMessage(message: AgentMessage): void {
    this.sendUp(message); // default: let the parent decide
  }

  onParentMessage(message: AgentMessage): void {
    this.sendDown(message); // default: pass through to children
  }
}

// Bottom-level agent: low-stock panel.
class LowStockAbstraction {
  private readonly levels = new Map<string, number>();
  constructor(private readonly threshold: number) {}

  update(sku: string, onHand: number): void {
    this.levels.set(sku, onHand);
  }

  lowItems(): Array<[sku: string, onHand: number]> {
    return [...this.levels].filter(([, n]) => n < this.threshold).sort((a, b) => a[1] - b[1]);
  }
}

class LowStockPresentation {
  constructor(private readonly display: Display, private readonly region: string) {}

  show(items: Array<[string, number]>): void {
    const lines = items.length === 0 ? ["All stock healthy"] : items.map(([sku, n]) => `${sku}: ${n} left [reorder]`);
    this.display.render(this.region, lines);
  }
}

class LowStockAgent extends PacAgent {
  private readonly abstraction = new LowStockAbstraction(10);
  private readonly presentation: LowStockPresentation;

  constructor(private readonly warehouseId: string, display: Display) {
    super();
    this.presentation = new LowStockPresentation(display, `low-stock:${warehouseId}`);
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.type !== "inventory-changed") return;
    this.abstraction.update(message.sku, message.onHand);
    this.presentation.show(this.abstraction.lowItems());
  }

  // Wired to the "[reorder]" button by the UI layer.
  reorderClicked(sku: string): void {
    this.sendUp({ type: "reorder-requested", warehouseId: this.warehouseId, sku });
  }
}

// Bottom-level agent: pending order queue.
class OrderQueueAgent extends PacAgent {
  private readonly pending = new Set<string>();

  constructor(private readonly warehouseId: string, private readonly display: Display) {
    super();
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.type === "order-queued") this.pending.add(message.orderId);
    else if (message.type === "order-shipped") this.pending.delete(message.orderId);
    else return;
    this.display.render(`orders:${this.warehouseId}`, [`${this.pending.size} orders waiting`]);
  }
}

// Intermediate agent: one per warehouse, filters traffic for its subtree.
class WarehouseAgent extends PacAgent {
  constructor(readonly warehouseId: string) {
    super();
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.warehouseId === this.warehouseId) this.sendDown(message);
  }
}

// Top-level agent: owns the connection to the backend.
interface PurchasingClient {
  createReorder(warehouseId: string, sku: string): Promise<{ purchaseOrderId: string }>;
}

class ConsoleAgent extends PacAgent {
  private readonly reorders: string[] = [];

  constructor(private readonly purchasing: PurchasingClient, private readonly display: Display) {
    super();
  }

  // Entry point for the backend event stream.
  receiveBackendEvent(message: AgentMessage): void {
    this.sendDown(message);
  }

  override onChildMessage(message: AgentMessage): void {
    if (message.type !== "reorder-requested") return;
    void this.purchasing.createReorder(message.warehouseId, message.sku).then(({ purchaseOrderId }) => {
      this.reorders.push(`${purchaseOrderId} (${message.warehouseId}/${message.sku})`);
      this.display.render("summary", [`Open reorders: ${this.reorders.length}`, ...this.reorders]);
    });
  }
}
```

Cablear el árbol y alimentarlo con eventos tiene este aspecto:

```typescript
const display: Display = { render: (region, lines) => console.log(`[${region}]`, lines.join(" | ")) };
const purchasing: PurchasingClient = {
  createReorder: async (warehouseId, sku) => ({ purchaseOrderId: `PO-${warehouseId}-${sku}-${Date.now()}` }),
};

const consoleAgent = new ConsoleAgent(purchasing, display);
const lowStockA = new LowStockAgent("A", display);

consoleAgent
  .addChild(new WarehouseAgent("A").addChild(lowStockA).addChild(new OrderQueueAgent("A", display)))
  .addChild(new WarehouseAgent("B").addChild(new LowStockAgent("B", display)).addChild(new OrderQueueAgent("B", display)));

consoleAgent.receiveBackendEvent({ type: "inventory-changed", warehouseId: "A", sku: "MUG-RED", onHand: 4 });
consoleAgent.receiveBackendEvent({ type: "order-queued", warehouseId: "B", orderId: "ord_1042" });
lowStockA.reorderClicked("MUG-RED");
```

Agregar un panel de devoluciones al almacén A ahora es un agente de nivel inferior nuevo y una llamada a `addChild`. La consola, el otro almacén y los otros paneles no cambian.

## Cuándo usarlo

- La interfaz se descompone de forma natural en una jerarquía: espacio de trabajo, documento, panel; o empresa, región, sitio.
- Distintas partes de la interfaz las construyen distintas personas o equipos y necesitan costuras claras.
- Varias partes comparten datos, y necesitas un lugar explícito donde ocurran ese compartir y esa coordinación.
- Esperas agregar, quitar o reemplazar a menudo funcionalidades completas de la interfaz.
- Partes del sistema pueden ejecutarse en procesos distintos o en máquinas distintas, y quieres que la frontera de mensajes ya exista.

## Cuándo no usarlo

- La interfaz son unos cuantos formularios sobre un solo modelo de datos. Una sola tríada de [Modelo-vista-controlador](../modelo-vista-controlador/) o de [Modelo-vista-presentador](../modelo-vista-presentador/) es más simple.
- Tu framework de interfaz ya te da un árbol de componentes con un flujo de datos claro (por ejemplo, una arquitectura de flujo de datos en un solo sentido con un almacén central). Poner PAC encima duplica la fontanería.
- La latencia entre partes importa y los mensajes tendrían que saltar por varios niveles en cada tecla.
- El equipo no logra ponerse de acuerdo en un vocabulario de mensajes. Sin uno, los agentes terminan rodeando sus controles y la estructura se degrada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Propiedad clara: cada agente es dueño de su porción de datos y de visualización | Muchos objetos pequeños y un protocolo de mensajes agregan ceremonia |
| Los agentes se pueden agregar o reemplazar sin editar a sus hermanos | Los mensajes que cruzan varios niveles son más difíciles de rastrear y depurar |
| La lógica de coordinación tiene un hogar explícito en los controles | Los controles intermedios pueden volverse conmutadores de enrutamiento |
| La presentación y la abstracción son independientes, así que los toolkits pueden cambiar | El rendimiento puede sufrir cuando muchos mensajes suben y bajan |
| Encaja bien con interfaces distribuidas o de varios equipos | Elegir la granularidad correcta de los agentes es difícil de acertar a la primera |

La tensión central está entre la independencia y la indirección. Cada agente que separas es más fácil de cambiar por su cuenta, y cada agente que separas agrega un salto más para que viaje la información. Resuélvela haciendo que los agentes correspondan a conceptos que las personas usuarias reconocen (un almacén, un panel) y no a widgets individuales, y manteniendo poco profundo el árbol.

## Notas de implementación

- **Define primero el vocabulario de mensajes.** Una unión discriminada, como en el ejemplo, permite que el compilador verifique cada manejador.
- **Mantén delgados los controles.** Un control traduce y enruta. Las reglas de negocio pertenecen a la abstracción; el formato pertenece a la presentación.
- **No dejes que los agentes guarden referencias a los detalles internos de otros.** Si un panel necesita los datos de otro panel, la solicitud pasa por el padre común.
- **Considera la mensajería asíncrona** entre agentes que podrían volverse remotos después, para que el código no suponga una respuesta instantánea.
- **Prueba los agentes por separado.** Alimenta a un agente de nivel inferior con mensajes y verifica contra un `Display` falso; alimenta al agente superior con un mensaje de un hijo y verifica contra un cliente de backend falso.
- **Compáralo con MVC con cuidado.** En MVC, la vista normalmente observa al modelo directamente. En PAC, la presentación y la abstracción nunca hablan; el control se ubica entre ellas, lo que acerca PAC al [Modelo-vista-presentador](../modelo-vista-presentador/) aplicado como un árbol.

## Usos conocidos

- Joëlle Coutaz introdujo PAC en 1987 como un modelo para el diseño de diálogos en sistemas interactivos, y moldeó trabajos posteriores en la interacción persona-ordenador.
- PAC-Amodeus, de Laurence Nigay y Joëlle Coutaz, combinó los agentes PAC con el modelo Arch para estructurar sistemas interactivos multimodales.
- El enfoque modelo-vista-controlador jerárquico (HMVC), publicado en JavaWorld en 2000 y adoptado después por algunos frameworks de PHP, usa un árbol de tríadas cuyo dueño es el controlador y que se parece mucho a PAC.

## Patrones relacionados

- [Modelo-vista-controlador](../modelo-vista-controlador/): el ancestro plano de tres partes; PAC reemplaza la observación directa entre vista y modelo por un control mediador y agrega jerarquía.
- [Modelo-vista-presentador](../modelo-vista-presentador/): un agente PAC se parece mucho a una tríada MVP, con el presentador en el rol de control.
- [Modelo de presentación](../modelo-de-presentación/): una forma de construir la abstracción del estado de visualización de un solo agente.
- [Mediador](../mediador/): cada control media entre su presentación, su abstracción y los agentes vecinos.
- [Compuesto](../compuesto/): el árbol de agentes es un compuesto donde los mensajes se propagan por la estructura.
- [Microfrontends](../microfrontends/): una forma moderna y orientada a equipos de dividir una interfaz en partes independientes, a menudo con un shell que desempeña el papel de nivel superior.
- [Arquitectura en capas](../arquitectura-en-capas/): la otra forma de POSA1 de separar responsabilidades, que corta por nivel técnico en lugar de por concepto interactivo.

## Referencias y lecturas adicionales

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. El capítulo sobre los sistemas interactivos describe PAC junto con MVC. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Joëlle Coutaz, «PAC, an Object Oriented Model for Dialog Design», en *Human-Computer Interaction: INTERACT '87*, North-Holland, 1987.
- Laurence Nigay y Joëlle Coutaz, «Building User Interfaces: Organizing Software Agents», memorias de la conferencia ESPRIT '91, 1991.
- Jason Cai, Ranjit Kapila y Gaurav Pal, «HMVC: The layered pattern for developing strong client tiers», JavaWorld, 2000.
- Wikipedia, «Presentation–abstraction–control». <https://en.wikipedia.org/wiki/Presentation%E2%80%93abstraction%E2%80%93control>
- Wikipedia, «Hierarchical model–view–controller». <https://en.wikipedia.org/wiki/Hierarchical_model%E2%80%93view%E2%80%93controller>
- Wikipedia, «Pattern-Oriented Software Architecture». <https://en.wikipedia.org/wiki/Pattern-Oriented_Software_Architecture>
