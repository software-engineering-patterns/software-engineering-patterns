---
title: Objeto falso
slug: objeto-falso
category: testing
kind: pattern
summary: Reemplaza en las pruebas una dependencia pesada por una implementación pequeña y funcional de la misma interfaz, como un repositorio en memoria, que se comporta de forma consistente sin el coste ni los efectos secundarios de lo real.
aliases:
  - Falso
  - Falso en memoria
  - Fake Object
  - Fake
  - In-memory fake
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - test-isolation
related:
  - doble-de-prueba
  - stub-de-prueba
  - objeto-simulado
  - espía-de-prueba
  - objeto-ficticio
  - repositorio
  - prueba-hermética
  - virtualización-de-servicios
---
# Objeto falso

## Resumen

Un objeto falso es una implementación real y funcional de la interfaz de una dependencia que toma un atajo que la versión de producción no puede tomar: guarda los datos en un mapa en lugar de una base de datos, envía el «correo» a un array, o lee la hora de una variable en lugar del reloj del sistema. El código que se prueba habla con él exactamente como hablaría con lo real, y el falso responde de forma consistente, así que un valor escrito en una llamada devuelve en la siguiente. Obtienes pruebas rápidas y deterministas que aun así ejercitan secuencias de comportamiento realistas.

## También conocido como

Falso (fake), falso en memoria. Gerard Meszaros lo cataloga como uno de los cinco tipos de [doble de prueba](https://en.wikipedia.org/wiki/Test_double), junto al [Objeto ficticio](../objeto-ficticio/), el [Stub de prueba](../stub-de-prueba/), el [Espía de prueba](../espía-de-prueba/) y el [Objeto simulado](../objeto-simulado/). Los falsos específicos suelen nombrarse por lo que reemplazan: base de datos falsa, base de datos en memoria, servicio web falso, reloj falso.

## Intención

Permitir que las pruebas ejerciten el sistema bajo prueba (SUT) contra una dependencia que se comporta como la real, sin la lentitud, el coste, el no determinismo ni los efectos secundarios de la implementación real.

## Problema

Considera un servicio de pedidos. Hacer un pedido reserva existencias, guarda el pedido y después permite que el cliente lo cancele, lo que libera la reserva. Cada uno de esos pasos pasa por un `OrderRepository` respaldado por PostgreSQL y un `InventoryGateway` que llama a la API de un almacén.

Puedes probar esto contra la base de datos real, pero entonces cada prueba necesita un servidor en ejecución, migraciones de esquema y limpieza, y la suite tarda minutos. Puedes reemplazar el repositorio con un stub que devuelve valores predefinidos, pero la prueba de cancelación tiene un problema: necesita encontrar el pedido que el paso de «hacer pedido» acaba de guardar, con el estado que ese paso fijó. Un stub configurado con `findById.mockResolvedValue(someOrder)` devuelve lo que le dijiste, sin importar lo que escribió el SUT. La prueba ahora codifica la suposición de quien la escribió sobre las escrituras del SUT en lugar de las escrituras reales del SUT, y un bug en el que el servicio olvida guardar el cambio de estado pasa sin problema.

Los frameworks de simulación empeoran esto conforme crece el escenario. Una prueba de «hacer el pedido, después enviar una parte, después cancelar el resto» termina con una docena de líneas `when(...).thenReturn(...)` que reflejan la implementación paso a paso. Refactoriza el servicio para que llame a `save` una vez en lugar de dos, y la prueba falla aunque el comportamiento sea idéntico. Ese es el mal olor de la [Prueba frágil](../prueba-frágil/), y viene de pedirle a un doble con guion que cumpla un papel con estado.

## Contexto y fuerzas

- **Las dependencias reales son lentas o no están disponibles.** Las bases de datos, los brokers de mensajes, las pasarelas de pago y las APIs de terceros añaden segundos por prueba, necesitan credenciales o cuestan dinero por llamada.
- **Las dependencias reales no son deterministas.** Los relojes avanzan, los IDs son aleatorios, las redes pierden paquetes.
- **El SUT sostiene una conversación con la dependencia.** Escribe, vuelve a leer, actualiza y consulta. Los valores que pasa antes deben devolver después.
- **Los dobles con guion acoplan las pruebas a secuencias de llamadas.** Cada valor de retorno con stub es una afirmación sobre cómo está implementado el SUT.
- **Un falso es código, y el código puede estar mal.** Si el falso se comporta distinto de lo real, las pruebas pasan y producción falla.
- **Alguien tiene que mantenerlo.** Un falso crece con la interfaz que implementa.

## Solución

Escribe una implementación ligera de la interfaz de la dependencia que dé el mismo comportamiento observable para las operaciones que usa tu código, dejando fuera las cualidades que las pruebas no necesitan: durabilidad, escalabilidad, seguridad, transporte por red. Instálala en el SUT por la misma costura que usa la implementación real, normalmente la [Inyección de dependencias](../inyección-de-dependencias/) por constructor.

A diferencia de un stub o un simulado, un falso no se configura en cada prueba con llamadas o valores de retorno esperados. Las pruebas lo ponen en un estado inicial (a menudo con un método de «puerta trasera» exclusivo para pruebas, como `seed`), ejecutan el SUT y después inspeccionan los resultados del SUT o el estado resultante del falso.

Los participantes son:

- **Sistema bajo prueba**: el código que se prueba, por ejemplo `OrderService`.
- **Componente del que se depende (DOC)**: la interfaz que necesita el SUT, por ejemplo `OrderRepository`.
- **Implementación real**: la clase de producción, por ejemplo `PostgresOrderRepository`.
- **Objeto falso**: la implementación ligera de la misma interfaz, por ejemplo `InMemoryOrderRepository`.
- **Pruebas de contrato**: una suite de pruebas compartida que se ejecuta tanto contra la implementación real como contra el falso, y que mantiene honesto al falso.

## Estructura

```mermaid
classDiagram
    class OrderService {
        +placeOrder(cmd)
        +cancelOrder(id)
    }
    class OrderRepository {
        <<interface>>
        +save(order)
        +findById(id)
    }
    class PostgresOrderRepository {
        +save(order)
        +findById(id)
    }
    class InMemoryOrderRepository {
        -orders: Map
        +save(order)
        +findById(id)
        +seed(orders)
    }
    OrderService --> OrderRepository
    OrderRepository <|.. PostgresOrderRepository
    OrderRepository <|.. InMemoryOrderRepository
```

`OrderService` depende solo de la interfaz `OrderRepository`. El cableado de producción pasa `PostgresOrderRepository`; las pruebas pasan `InMemoryOrderRepository`. El método `seed` del falso no es parte de la interfaz, así que el código de producción no puede llamarlo; existe solo para que las pruebas preparen el estado rápido. Una suite de contrato compartida ejercita ambas implementaciones para que su comportamiento observable siga siendo el mismo.

## Ejemplo

Los tipos del dominio y la interfaz de la que depende el servicio:

```typescript
export type OrderStatus = "placed" | "canceled";

export interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: ReadonlyArray<{ sku: string; quantity: number }>;
  readonly status: OrderStatus;
  readonly placedAt: Date;
}

export interface OrderRepository {
  save(order: Order): Promise<void>;
  findById(id: string): Promise<Order | undefined>;
  findOpenByCustomer(customerId: string): Promise<Order[]>;
}

export interface Clock {
  now(): Date;
}
```

El repositorio falso. Copia los objetos al entrar y al salir para que las pruebas no puedan pasar por accidente a través de referencias compartidas, una forma clásica en que los falsos son más indulgentes que una base de datos.

```typescript
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();

  async save(order: Order): Promise<void> {
    this.orders.set(order.id, structuredClone(order));
  }

  async findById(id: string): Promise<Order | undefined> {
    const found = this.orders.get(id);
    return found ? structuredClone(found) : undefined;
  }

  async findOpenByCustomer(customerId: string): Promise<Order[]> {
    return [...this.orders.values()]
      .filter((o) => o.customerId === customerId && o.status === "placed")
      .sort((a, b) => a.placedAt.getTime() - b.placedAt.getTime())
      .map((o) => structuredClone(o));
  }

  // Test-only back door: arrange state without going through the SUT.
  seed(...orders: Order[]): void {
    for (const order of orders) this.orders.set(order.id, structuredClone(order));
  }
}

export class FakeClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
```

El servicio que se prueba hace cumplir una regla de negocio: un pedido solo se puede cancelar dentro de los 30 minutos posteriores a que se hizo.

```typescript
export class CancellationWindowClosedError extends Error {
  constructor(orderId: string) {
    super(`Order ${orderId} can no longer be canceled`);
    this.name = "CancellationWindowClosedError";
  }
}

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

export class OrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly clock: Clock,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async placeOrder(customerId: string, lines: Order["lines"]): Promise<Order> {
    const order: Order = { id: this.newId(), customerId, lines, status: "placed", placedAt: this.clock.now() };
    await this.orders.save(order);
    return order;
  }

  async cancelOrder(orderId: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Unknown order ${orderId}`);
    if (this.clock.now().getTime() - order.placedAt.getTime() > CANCELLATION_WINDOW_MS) {
      throw new CancellationWindowClosedError(orderId);
    }
    await this.orders.save({ ...order, status: "canceled" });
  }
}
```

Las pruebas usan el ejecutor de pruebas integrado de Node. Fíjate en que nada aquí le pone guion a `findById`: el servicio escribe un pedido, y el falso devuelve exactamente lo que se escribió.

```typescript
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

let repo: InMemoryOrderRepository;
let clock: FakeClock;
let service: OrderService;

beforeEach(() => {
  repo = new InMemoryOrderRepository();
  clock = new FakeClock(new Date("2026-03-02T10:00:00Z"));
  service = new OrderService(repo, clock);
});

test("a customer can cancel an order within the window", async () => {
  const order = await service.placeOrder("cus_42", [{ sku: "MUG-01", quantity: 2 }]);
  clock.advance(10 * 60 * 1000);

  await service.cancelOrder(order.id);

  assert.equal((await repo.findById(order.id))?.status, "canceled");
  assert.deepEqual(await repo.findOpenByCustomer("cus_42"), []);
});

test("cancellation is refused after 30 minutes", async () => {
  const order = await service.placeOrder("cus_42", [{ sku: "MUG-01", quantity: 1 }]);
  clock.advance(31 * 60 * 1000);

  await assert.rejects(service.cancelOrder(order.id), CancellationWindowClosedError);
  assert.equal((await repo.findById(order.id))?.status, "placed");
});
```

Por último, la suite de contrato que mantiene honesto al falso. La misma función se ejecuta contra el falso en cada build y contra el repositorio de PostgreSQL en una etapa de integración más lenta.

```typescript
export function orderRepositoryContract(name: string, makeRepo: () => Promise<OrderRepository>): void {
  test(`${name}: findOpenByCustomer excludes canceled orders and sorts by placement`, async () => {
    const repo = await makeRepo();
    const base = { customerId: "cus_7", lines: [{ sku: "TEA-02", quantity: 1 }] };
    await repo.save({ ...base, id: "o2", status: "placed", placedAt: new Date("2026-01-02T00:00:00Z") });
    await repo.save({ ...base, id: "o1", status: "placed", placedAt: new Date("2026-01-01T00:00:00Z") });
    await repo.save({ ...base, id: "o3", status: "canceled", placedAt: new Date("2026-01-03T00:00:00Z") });

    const open = await repo.findOpenByCustomer("cus_7");
    assert.deepEqual(open.map((o) => o.id), ["o1", "o2"]);
  });
}

orderRepositoryContract("InMemoryOrderRepository", async () => new InMemoryOrderRepository());
// In the integration suite:
// orderRepositoryContract("PostgresOrderRepository", () => makePostgresRepoWithCleanSchema());
```

## Cuándo usarlo

- La dependencia es lenta, costosa, intermitente o no está disponible en el entorno de pruebas: una base de datos, una pasarela de pago, un bucket de almacenamiento en la nube, un proveedor de correo.
- El SUT tiene una conversación de varios pasos con la dependencia, donde los valores escritos antes deben leerse después.
- Te descubres escribiendo largas cadenas de valores de retorno con stub que reflejan la implementación.
- Muchas pruebas en todo el código usan la misma dependencia, así que un falso bien construido se paga solo muchas veces.
- Necesitas control determinista del tiempo, la aleatoriedad o la generación de IDs (los relojes falsos y los generadores de IDs falsos están entre los falsos más valiosos que existen).
- Quieres ejecutar la aplicación en local o en demos sin servicios externos.

## Cuándo no usarlo

- La prueba solo necesita una respuesta predefinida a una consulta. Un [Stub de prueba](../stub-de-prueba/) es más barato y expresa su intención con más claridad.
- El propósito de la prueba es verificar que se hizo una llamada específica, como «se publicó un evento de auditoría». Usa un [Espía de prueba](../espía-de-prueba/) o un [Objeto simulado](../objeto-simulado/).
- El camino que se prueba nunca usa realmente la dependencia. Pasa un [Objeto ficticio](../objeto-ficticio/).
- El comportamiento que necesitas verificar vive en la dependencia real misma: la semántica de las consultas SQL, el aislamiento de transacciones, las restricciones de unicidad, el ranking de texto completo. Prueba contra lo real, por ejemplo en un contenedor.
- Escribir un falso fiel es más difícil que ejecutar lo real. Una base de datos real y ligera en un contenedor suele ser más simple que reimplementar un lenguaje de consultas.
- La interfaz es enorme y el código usa una rebanada diminuta de ella. Primero estrecha la interfaz (un adaptador que sea tuyo) y después haz el falso de esa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Rápido y determinista: las pruebas se ejecutan en milisegundos sin red | El falso puede alejarse del comportamiento real y dar una falsa confianza |
| Admite escenarios realistas con estado sin guiones por prueba | Cuesta un esfuerzo de ingeniería real construirlo y mantenerlo |
| Las pruebas afirman sobre resultados, así que sobreviven a la refactorización de las secuencias de llamadas | Esconde el comportamiento que el falso no modela (restricciones, aislamiento, latencia) |
| Un falso sirve a cientos de pruebas y al desarrollo local | Un bug en el falso puede enmascarar un bug en el SUT |
| Fomenta una interfaz limpia alrededor de la dependencia | Es tentador añadir funciones exclusivas de pruebas que se filtran a la interfaz |

La tensión central es fidelidad frente a coste. Un falso se gana su lugar por ser más barato que la dependencia real, y solo sigue siendo fiable mientras se comporte como la dependencia real. Resuélvelo haciendo el falso de una interfaz estrecha que sea tuya en lugar de la interfaz extensa de un proveedor, ejecutando una suite de pruebas de contrato compartida contra el falso y contra la implementación real, y manteniendo un pequeño conjunto de pruebas de integración que usen lo real para el comportamiento que el falso deliberadamente omite.

## Notas de implementación

- **Que sea tuya la interfaz de la que haces el falso.** Haz el falso de tu `OrderRepository`, no del driver de la base de datos. Hacer un falso de un driver o un ORM te arrastra a reimplementar SQL.
- **Copia al entrar y al salir.** Los falsos en memoria que devuelven la misma referencia de objeto dejan pasar una prueba cuando el SUT muta una entidad y olvida guardarla. El almacenamiento real habría perdido ese cambio.
- **Modela los fallos que importan.** Si el repositorio real lanza una excepción ante una clave duplicada, el falso también debería. Considera un interruptor para hacer fallar al falso cuando lo pidas, para que los caminos de error sean comprobables.
- **Mantén las puertas traseras fuera de la interfaz.** Métodos como `seed` y `clear` pertenecen solo a la clase falsa.
- **Distribuye los falsos junto a la implementación real.** Cuando el equipo dueño de una biblioteca cliente también publica su falso, es mucho más probable que el falso siga siendo correcto. El libro de pruebas de Google argumenta justo esto.
- **Variaciones.** Meszaros nombra las bases de datos falsas, las bases de datos en memoria, los servicios web falsos y las capas de servicio falsas. Los proxies que graban respuestas reales para reproducirlas (el «self-initializing fake» de Martin Fowler) quedan entre un falso y la [Virtualización de servicios](../virtualización-de-servicios/).
- **No confundas «falso» con «cualquier doble».** Algunas bibliotecas llaman fake a todo doble. En este catálogo, un falso tiene comportamiento funcional; un stub tiene respuestas predefinidas.

## Usos conocidos

- Los proyectos de Spring Boot a menudo ejecutan las pruebas de repositorios contra una base de datos H2 embebida en lugar de la base de datos de producción, un falso a nivel de base de datos; las recomendaciones modernas favorecen cada vez más los contenedores para el comportamiento específico de la base de datos.
- El paquete `net/http/httptest` de la biblioteca estándar de Go ofrece un servidor HTTP dentro del proceso que las pruebas usan como servicio web falso.
- LocalStack emula localmente muchas APIs de Amazon Web Services para desarrollo y pruebas.
- Entity Framework Core de Microsoft documenta un proveedor en memoria para pruebas y advierte explícitamente sobre sus diferencias con una base de datos relacional.
- Los falsos que viajan en el tiempo, como los temporizadores falsos de Sinon y los de Jest y Vitest, reemplazan el reloj del sistema.

## Patrones relacionados

- [Doble de prueba](../doble-de-prueba/): el término paraguas; un falso es el tipo de doble con comportamiento funcional.
- [Stub de prueba](../stub-de-prueba/): devuelve entradas indirectas predefinidas configuradas por prueba; un falso calcula las respuestas a partir de su propio estado.
- [Objeto simulado](../objeto-simulado/): verifica las llamadas esperadas; un falso no verifica nada.
- [Espía de prueba](../espía-de-prueba/): registra las llamadas para aserciones posteriores; un falso también puede registrar estado, pero su propósito es comportarse, no observar.
- [Objeto ficticio](../objeto-ficticio/): llena un parámetro que nunca se usa; un falso se usa intensamente.
- [Repositorio](../repositorio/): la interfaz más común de la que se hace un falso; un repositorio en memoria es el ejemplo canónico.
- [Prueba hermética](../prueba-hermética/): los falsos son una herramienta principal para quitar dependencias externas de una prueba.
- [Virtualización de servicios](../virtualización-de-servicios/): un primo más pesado y fuera del proceso que simula servicios de red completos.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. El origen del nombre del patrón y de la taxonomía de dobles de prueba. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, «Fake Object», xunitpatterns.com. <http://xunitpatterns.com/Fake%20Object.html>
- Martin Fowler, «Mocks Aren't Stubs», martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, «TestDouble», martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler, «InMemoryTestDatabase», martinfowler.com. <https://martinfowler.com/bliki/InMemoryTestDatabase.html>
- Martin Fowler, «SelfInitializingFake», martinfowler.com. <https://martinfowler.com/bliki/SelfInitializingFake.html>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 13, «Test Doubles». <https://abseil.io/resources/swe-book/html/ch13.html>
- Google Testing Blog, «Testing on the Toilet: Know Your Test Doubles», 2013. <https://testing.googleblog.com/2013/07/testing-on-toilet-know-your-test-doubles.html>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
