---
title: Arquitectura limpia
slug: arquitectura-limpia
category: architecture
kind: pattern
summary: Organiza un sistema como círculos concéntricos de entidades, casos de uso, adaptadores de interfaz y frameworks, con las dependencias del código fuente apuntando solo hacia dentro para que las reglas de negocio nunca dependan de los detalles de entrega o de almacenamiento.
aliases:
  - Arquitectura clean
  - Clean Architecture
tags:
  - architecture-style
  - dependency-inversion
  - testability
  - use-cases
related:
  - arquitectura-hexagonal
  - arquitectura-de-cebolla
  - arquitectura-en-capas
  - principio-de-inversión-de-dependencias
  - objeto-humilde
  - principio-de-dependencias-estables
  - arquitectura-de-cortes-verticales
  - objeto-de-transferencia-de-datos
---
# Arquitectura limpia

## Resumen

La Arquitectura limpia es la síntesis que hace Robert C. Martin de la [Arquitectura hexagonal](../arquitectura-hexagonal/), la [Arquitectura de cebolla](../arquitectura-de-cebolla/) y arquitecturas similares en un solo modelo de círculos concéntricos: entidades en el centro, luego casos de uso, luego adaptadores de interfaz, luego frameworks y drivers. Su única regla rectora, la Regla de dependencias, dice que las dependencias del código fuente apuntan solo hacia dentro. Los datos cruzan las fronteras como estructuras simples, y el control fluye hacia fuera a través de interfaces que definen los círculos interiores, así que las reglas de negocio se pueden probar, desplegar y razonar sin el framework web, la base de datos ni la interfaz de usuario.

## Intención

Producir sistemas independientes de los frameworks, que se puedan probar sin elementos externos, independientes de la interfaz de usuario, independientes de la base de datos e independientes de cualquier agente externo, acomodando la política y el detalle de modo que el detalle siempre dependa de la política.

## Problema

Piensa en la funcionalidad de reservación de existencias de un sistema de almacén. Cuando un cliente paga, el sistema debe reservar la cantidad solicitada de cada artículo, negarse si faltan existencias y respetar una regla de que una fracción de las existencias se aparta como colchón de seguridad para los clientes de alta prioridad.

En el código existente, la lógica de reservación vive en una acción de controlador de un framework web. Lee los objetos de solicitud del framework, llama al ORM para bloquear filas, aplica en línea la regla del colchón, da formato a una respuesta JSON con códigos de estado HTTP y escribe logs mediante el logger del framework. La misma regla la necesita un trabajo nocturno por lotes que vuelve a reservar existencias para los pedidos pendientes, así que el trabajo por lotes llama a la acción del controlador con un objeto de solicitud falso. Cambiar cómo se ve la respuesta arriesga cambiar la regla. Actualizar el framework significa tocar la lógica de negocio. Y una prueba de la regla del colchón levanta el framework completo.

La pregunta que responde toda arquitectura es qué partes dependen de cuáles. Aquí, el código más importante (la regla) depende de los detalles menos importantes (el framework, el ORM, la forma del JSON), así que cada cambio de detalle se propaga hasta la regla.

## Contexto y fuerzas

- **La política es más valiosa y más estable que el detalle.** Las reglas de negocio cambian por razones de negocio; los frameworks y las bases de datos cambian por razones técnicas.
- **Los casos de uso deberían ser visibles.** Quien lee la base de código debería ver "reservar existencias" y "liberar reservación", no "controladores" y "modelos".
- **Varios mecanismos de entrega comparten las mismas reglas.** La web, los trabajos por lotes, los consumidores de mensajes y las pruebas invocan los mismos casos de uso.
- **La lógica de presentación es difícil de probar** cuando está enredada con el toolkit de la interfaz de usuario.
- **Las fronteras cuestan.** Cada frontera agrega interfaces y estructuras de datos; un juego completo de fronteras para cada funcionalidad puede duplicar el código.
- **Los frameworks quieren adueñarse de tu código.** Heredar de las clases base de un framework ata tus reglas a la vida del framework.

## Solución

Acomoda el sistema en cuatro círculos concéntricos (Martin insiste en que cuatro es lo típico, no lo obligatorio) y obedece la **Regla de dependencias**: nada en un círculo interior puede saber nada de algo en un círculo exterior, incluidos los nombres de funciones, clases y formatos de datos.

- **Entidades**: las reglas de negocio de toda la empresa. Objetos o funciones que existirían aunque no hubiera software para automatizarlos, como "un artículo en existencia no puede bajar de su colchón de seguridad para los clientes estándar".
- **Casos de uso**: las reglas de negocio específicas de la aplicación. Cada caso de uso (un interactor) orquesta entidades para lograr una meta de la persona usuaria, y define las interfaces de frontera que necesita.
- **Adaptadores de interfaz**: convierten los datos entre la forma conveniente para los casos de uso y la forma conveniente para los agentes externos. Aquí viven los controladores, los presentadores, los modelos de vista y los gateways (implementaciones de repositorios).
- **Frameworks y drivers**: el framework web, la base de datos, el intermediario de mensajes, el toolkit de interfaz de usuario. Sobre todo código de pegamento.

Cruzar las fronteras sigue una receta fija:

- Un **controlador** convierte una solicitud entrante en un **modelo de solicitud** simple y llama al caso de uso a través de su **frontera de entrada** (una interfaz).
- El caso de uso hace su trabajo y le pasa un **modelo de respuesta** simple a su **frontera de salida** (otra interfaz), implementada por un **presentador** en el círculo de adaptadores.
- El presentador convierte el modelo de respuesta en un **modelo de vista**: cadenas y banderas listas para mostrarse. La vista misma es un [Objeto humilde](../objeto-humilde/) que solo copia los campos del modelo de vista a la pantalla.
- Cuando un caso de uso necesita datos, llama a una interfaz de **gateway** de la que es dueño; un adaptador la implementa. Este es de nuevo el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/), y es como el control puede fluir hacia fuera mientras las dependencias apuntan hacia dentro.

Lo que distingue a la Arquitectura limpia de sus predecesoras es sobre todo este tratamiento explícito de la frontera: círculos con nombre, modelos de solicitud y de respuesta que son [Objetos de transferencia de datos](../objeto-de-transferencia-de-datos/) simples, y el presentador en el camino de salida.

## Estructura

```mermaid
flowchart LR
    subgraph FD["Frameworks and drivers"]
        Web[HTTP server]
        DB[(Database)]
    end
    subgraph IA["Interface adapters"]
        Ctrl[ReserveStockController]
        Pres[ReserveStockPresenter]
        Gw[SqlStockGateway]
    end
    subgraph UC["Use cases"]
        In[[ReserveStockInput]]
        Int[ReserveStockInteractor]
        Out[[ReserveStockOutput]]
        GwI[[StockGateway]]
    end
    subgraph EN["Entities"]
        Item[StockItem]
    end
    Web --> Ctrl --> In
    Int -. implements .-> In
    Int --> Item
    Int --> Out
    Pres -. implements .-> Out
    Int --> GwI
    Gw -. implements .-> GwI
    Gw --> DB
```

Cada flecha sólida que cruza la frontera de un círculo apunta hacia dentro, hacia las entidades. Las dos flechas punteadas de "implementa" que van del círculo de adaptadores al círculo de casos de uso son lo que hace posible el flujo de control hacia fuera: el interactor llama a `ReserveStockOutput` y a `StockGateway`, de los que es dueño, y el círculo de adaptadores provee las implementaciones.

## Ejemplo

Las entidades contienen las reglas que serían ciertas en cualquier aplicación del negocio.

```typescript
// entities/stock-item.ts
export type CustomerTier = "standard" | "priority";

export class StockItem {
  constructor(readonly sku: string, private onHand: number, private reserved: number, readonly safetyBuffer: number) {}

  available(tier: CustomerTier): number {
    const free = this.onHand - this.reserved;
    return tier === "priority" ? free : Math.max(0, free - this.safetyBuffer);
  }

  reserve(quantity: number, tier: CustomerTier): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("Quantity must be a positive integer");
    if (quantity > this.available(tier)) throw new InsufficientStock(this.sku, quantity, this.available(tier));
    this.reserved += quantity;
  }

  snapshot() {
    return { sku: this.sku, onHand: this.onHand, reserved: this.reserved, safetyBuffer: this.safetyBuffer };
  }
}

export class InsufficientStock extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Insufficient stock for ${sku}`);
  }
}
```

El círculo de casos de uso define sus fronteras y sus estructuras de datos simples, y luego implementa el interactor.

```typescript
// use-cases/reserve-stock.ts
import { type CustomerTier, InsufficientStock, type StockItem } from "../entities/stock-item.js";

export interface ReserveStockRequest { orderId: string; tier: CustomerTier; lines: { sku: string; quantity: number }[] }
export type ReserveStockResponse =
  | { kind: "reserved"; orderId: string; lines: { sku: string; quantity: number; remaining: number }[] }
  | { kind: "insufficient"; orderId: string; sku: string; requested: number; available: number }
  | { kind: "unknown-sku"; orderId: string; sku: string };

export interface ReserveStockInput { reserve(request: ReserveStockRequest): Promise<void> }
export interface ReserveStockOutput { present(response: ReserveStockResponse): void }

export interface StockGateway {
  // Loads items and runs the callback atomically; saves them if it returns normally.
  withItems<T>(skus: string[], work: (items: Map<string, StockItem>) => T): Promise<T>;
}

export class ReserveStockInteractor implements ReserveStockInput {
  constructor(private readonly stock: StockGateway, private readonly output: ReserveStockOutput) {}

  async reserve(request: ReserveStockRequest): Promise<void> {
    const skus = request.lines.map((l) => l.sku);
    try {
      const response = await this.stock.withItems(skus, (items): ReserveStockResponse => {
        const missing = skus.find((sku) => !items.has(sku));
        if (missing) return { kind: "unknown-sku", orderId: request.orderId, sku: missing };
        for (const line of request.lines) items.get(line.sku)!.reserve(line.quantity, request.tier);
        return {
          kind: "reserved",
          orderId: request.orderId,
          lines: request.lines.map((l) => ({ ...l, remaining: items.get(l.sku)!.available("standard") })),
        };
      });
      this.output.present(response);
    } catch (error) {
      if (!(error instanceof InsufficientStock)) throw error;
      this.output.present({ kind: "insufficient", orderId: request.orderId, sku: error.sku, requested: error.requested, available: error.available });
    }
  }
}
```

Los adaptadores de interfaz traducen hacia dentro y hacia fuera. El presentador produce un modelo de vista con todo ya formateado, para que la vista no tenga decisiones que tomar.

```typescript
// adapters/reserve-stock-web.ts
import type { ReserveStockInput, ReserveStockOutput, ReserveStockResponse } from "../use-cases/reserve-stock.js";

export interface ReserveStockViewModel { status: number; body: { ok: boolean; message: string; lines?: string[] } }

export class ReserveStockPresenter implements ReserveStockOutput {
  viewModel: ReserveStockViewModel = { status: 500, body: { ok: false, message: "No response" } };

  present(response: ReserveStockResponse): void {
    switch (response.kind) {
      case "reserved":
        this.viewModel = {
          status: 200,
          body: { ok: true, message: `Stock reserved for ${response.orderId}`, lines: response.lines.map((l) => `${l.sku} x${l.quantity} (${l.remaining} left)`) },
        };
        break;
      case "insufficient":
        this.viewModel = { status: 409, body: { ok: false, message: `Only ${response.available} of ${response.sku} available, ${response.requested} requested` } };
        break;
      case "unknown-sku":
        this.viewModel = { status: 404, body: { ok: false, message: `Unknown product ${response.sku}` } };
        break;
    }
  }
}

export class ReserveStockController {
  constructor(private readonly useCase: ReserveStockInput) {}

  async handle(json: unknown, customerTier: "standard" | "priority"): Promise<void> {
    const body = json as { order_id?: string; items?: { sku: string; qty: number }[] };
    if (!body.order_id || !Array.isArray(body.items)) throw new TypeError("order_id and items are required");
    await this.useCase.reserve({ orderId: body.order_id, tier: customerTier, lines: body.items.map((i) => ({ sku: i.sku, quantity: i.qty })) });
  }
}
```

En el círculo más exterior, un manejador de solicitudes arma un controlador y un presentador por solicitud y copia el modelo de vista a la respuesta HTTP. El gateway aquí está en memoria; una versión SQL bloquearía las filas con `SELECT ... FOR UPDATE` dentro de `withItems`.

```typescript
// main.ts
import { StockItem } from "./entities/stock-item.js";
import { ReserveStockInteractor, type StockGateway } from "./use-cases/reserve-stock.js";
import { ReserveStockController, ReserveStockPresenter } from "./adapters/reserve-stock-web.js";

class InMemoryStockGateway implements StockGateway {
  private readonly items = new Map([
    ["KETTLE-01", new StockItem("KETTLE-01", 40, 0, 10)],
    ["TOASTER-02", new StockItem("TOASTER-02", 5, 0, 5)],
  ]);
  async withItems<T>(skus: string[], work: (items: Map<string, StockItem>) => T): Promise<T> {
    const found = new Map(skus.flatMap((s) => (this.items.has(s) ? [[s, this.items.get(s)!] as const] : [])));
    return work(found);
  }
}

const gateway = new InMemoryStockGateway();

export async function handleReserve(request: Request): Promise<Response> {
  const presenter = new ReserveStockPresenter();
  const controller = new ReserveStockController(new ReserveStockInteractor(gateway, presenter));
  const tier = request.headers.get("x-customer-tier") === "priority" ? "priority" : "standard";
  await controller.handle(await request.json(), tier);
  return Response.json(presenter.viewModel.body, { status: presenter.viewModel.status });
}

const res = await handleReserve(new Request("http://localhost/reservations", {
  method: "POST",
  body: JSON.stringify({ order_id: "ord_501", items: [{ sku: "TOASTER-02", qty: 1 }] }),
}));
console.log(res.status, await res.json()); // 409: the whole toaster stock is the safety buffer
```

El trabajo nocturno de pedidos pendientes recibe su propio controlador y su propio presentador (quizá uno que escribe una línea de reporte) alrededor del mismo interactor. La regla del colchón se prueba construyendo un `StockItem`, sin ningún framework de por medio. (Un gateway de producción debe revertir las reservaciones si `work` lanza un error a la mitad de un pedido de varias líneas; la versión en memoria lo omite por brevedad.)

## Cuándo usarlo

- Las reglas de negocio son sustanciales y sobrevivirán al framework, la base de datos o la interfaz de usuario actuales.
- Los mismos casos de uso se invocan desde varios mecanismos de entrega.
- Quieres que la estructura del código revele lo que hace el sistema, organizada alrededor de los casos de uso.
- La lógica de presentación (formato, mapeo de estados, mensajes de error) es lo bastante compleja para merecer sus propias pruebas.
- Los equipos necesitan reglas claras sobre qué puede importar qué, que las herramientas puedan imponer.

## Cuándo no usarlo

- En servicios CRUD simples donde los casos de uso son "guarda esta fila" y "lee aquella fila". Cuatro círculos de mapeo para cada uno serían sobre todo código repetitivo.
- En prototipos y herramientas de vida corta.
- Cuando los juegos completos de modelo de solicitud, modelo de respuesta, presentador y modelo de vista para cada caso de uso abrumarían a un equipo pequeño. El mismo Martin trata las fronteras parciales como una opción más barata.
- Cuando las convenciones de un framework te dan la mayor parte del valor y es poco probable que el equipo lo reemplace. Pelear contra el framework tiene su propio costo.
- Cuando las funcionalidades cambian como rebanadas verticales completas y los anillos horizontales compartidos agregan fricción; considera la [Arquitectura de cortes verticales](../arquitectura-de-cortes-verticales/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reglas de negocio que se pueden probar sin frameworks, interfaz de usuario ni base de datos | Muchos tipos pequeños por caso de uso: solicitud, respuesta, fronteras, presentador, modelo de vista |
| Los frameworks y las bases de datos se vuelven detalles reemplazables | El mapeo entre círculos es repetitivo y fácil de equivocar de forma sutil |
| Los casos de uso son explícitos y fáciles de encontrar | Las fronteras de salida con presentadores se sienten poco naturales en el código de solicitud y respuesta |
| Una sola regla simple y verificable sobre las dependencias | Los equipos la aplican en exceso a funcionalidades triviales |
| Los presentadores hacen que la lógica de presentación se pueda probar | La indirección alarga los caminos de código que hay que seguir |

La tensión central es la protección frente a la ceremonia. Cada frontera evita que un detalle se filtre hacia la política, y cada frontera necesita sus propias interfaces y estructuras de datos. El propio consejo de Martin es que quienes hacen arquitectura deberían juzgar dónde valen la pena las fronteras completas, y que el costo de una frontera debería sopesarse contra el costo de no tenerla. Traza fronteras completas alrededor de los detalles volátiles y caros (persistencia, entrega, servicios externos) y está dispuesto a colapsarlas para las funcionalidades pequeñas y estables.

## Notas de implementación

- **Las dependencias, no las llamadas, definen la regla.** El interactor llama al presentador, y aun así no depende de él. Revisa las importaciones, no los grafos de llamadas.
- **Mantén simples los modelos de solicitud y de respuesta.** No pases entidades ni filas del ORM a través de las fronteras; pasa estructuras de datos con la forma del caso de uso.
- **Un valor de retorno puede reemplazar a la frontera de salida.** En los servicios de TypeScript, muchos equipos hacen que el interactor devuelva el modelo de respuesta y dejan que el controlador se lo entregue a un presentador. La Regla de dependencias se sigue cumpliendo; solo pierdes la posibilidad de que el caso de uso presente más de una vez.
- **Imponla con herramientas.** Pon los círculos en paquetes separados o agrega reglas de lint de fronteras de importación, y considera el [Principio de dependencias estables](../principio-de-dependencias-estables/) al decidir a dónde va el código compartido.
- **Organiza por caso de uso, no solo por círculo.** Dentro de cada círculo, agrupa los archivos por funcionalidad para que las carpetas de primer nivel digan "reservaciones" y "facturación", lo que Martin llama una arquitectura que grita.
- **Conoce a la familia.** La [Arquitectura hexagonal](../arquitectura-hexagonal/) tiene un interior y un exterior con puertos. La [Arquitectura de cebolla](../arquitectura-de-cebolla/) nombra anillos alrededor de un modelo de dominio. La Arquitectura limpia nombra cuatro círculos y detalla cómo los cruzan los datos. La idea compartida es la regla de dependencias hacia dentro, así que el código que sigue una normalmente está cerca de las otras.

## Usos conocidos

- Robert C. Martin introdujo el modelo en la entrada de blog de 2012 "The Clean Architecture" y lo amplió en su libro de 2017 con el mismo nombre.
- La guía de arquitectura de .NET de Microsoft describe la Arquitectura limpia y su relación con la hexagonal y la de cebolla, usando la aplicación de referencia eShopOnWeb.
- La guía oficial de arquitectura de apps de Android tiene una capa de dominio de casos de uso, y las plantillas comunitarias para Android e iOS a menudo siguen explícitamente la Arquitectura limpia.

## Patrones relacionados

- [Arquitectura hexagonal](../arquitectura-hexagonal/): una de las predecesoras que cita Martin; los puertos y adaptadores corresponden a las fronteras y al círculo de adaptadores.
- [Arquitectura de cebolla](../arquitectura-de-cebolla/): otra predecesora, con casi los mismos anillos y la misma regla hacia dentro.
- [Arquitectura en capas](../arquitectura-en-capas/): el estilo tradicional apilado cuya dependencia hacia abajo sobre la base de datos invierte la Arquitectura limpia.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): el mecanismo de cada flujo de control hacia fuera.
- [Objeto humilde](../objeto-humilde/): el patrón detrás de los presentadores y las vistas tontas.
- [Principio de dependencias estables](../principio-de-dependencias-estables/): la regla a nivel de componentes que la Regla de dependencias expresa para la arquitectura.
- [Arquitectura de cortes verticales](../arquitectura-de-cortes-verticales/): una alternativa que organiza primero por funcionalidad y comparte menos capas.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): la forma de los modelos de solicitud y de respuesta que cruzan las fronteras.

## Referencias y lecturas adicionales

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, "The Clean Architecture", The Clean Code Blog, 2012. <https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html>
- Alistair Cockburn, "Hexagonal architecture", alistair.cockburn.us, 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Jeffrey Palermo, "The Onion Architecture: part 1", jeffreypalermo.com, 2008. <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/>
- Ivar Jacobson, Magnus Christerson, Patrik Jonsson y Gunnar Övergaard, *Object-Oriented Software Engineering: A Use Case Driven Approach*, Addison-Wesley, 1992. El origen de la división entidad-control-frontera que Martin reconoce.
- Microsoft, "Common web application architectures", guías de arquitectura de .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Tom Hombergs, *Get Your Hands Dirty on Clean Architecture*, Packt, 2019.
- Wikipedia, "Dependency inversion principle". <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
