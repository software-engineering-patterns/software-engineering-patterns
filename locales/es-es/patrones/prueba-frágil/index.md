---
title: Prueba frágil
slug: prueba-frágil
category: anti-patterns
kind: anti-pattern
summary: Una prueba que se rompe cuando el código cambia de formas que no afectan el comportamiento que debe verificar, porque está acoplada a la estructura, a los datos o al contexto en lugar de a los resultados.
aliases:
  - Prueba quebradiza
  - Prueba sobreespecificada
  - Fragile Test
  - Brittle Test
  - Overspecified Test
tags:
  - testing
  - test-design
  - coupling
  - refactoring
related:
  - prueba-intermitente
  - cono-de-helado
  - objeto-simulado
  - objeto-falso
  - objeto-de-página
  - constructor-de-datos-de-prueba
  - aserción-personalizada
  - fixture-compartido
---
# Prueba frágil

## Resumen

Una prueba frágil falla cuando cambias el sistema bajo prueba de una forma que no debería importarle. Renombras un método privado, juntas dos llamadas a la base de datos en una, le añades un campo a un registro o cambias la redacción de un mensaje de log, y una docena de pruebas se pone en rojo aunque cada comportamiento visible para la persona usuaria sigue igual. Las pruebas verifican cómo hace el código su trabajo en lugar de cuál es el trabajo, así que castigan la refactorización en lugar de protegerla.

## También conocido como

Prueba quebradiza, prueba sobreespecificada. Gerard Meszaros cataloga Fragile Test como un olor de pruebas en *xUnit Test Patterns* (2007). Vladimir Khorikov, en *Unit Testing Principles, Practices, and Patterns* (2020), plantea la cualidad opuesta como «resistencia a la refactorización», uno de sus cuatro pilares de una buena prueba unitaria, y llama «falsos positivos» a los fallos que producen las pruebas frágiles.

Frágil no es lo mismo que [Prueba intermitente](../prueba-intermitente/). Una prueba intermitente da resultados distintos con el mismo código. Una prueba frágil da el mismo resultado equivocado cada vez, pero solo después de un cambio que debería haber sido inofensivo. Las dos erosionan la confianza, y necesitan curas distintas.

## Síntomas

- **Refactorizar rompe pruebas.** Una reestructuración pura que no cambia ningún comportamiento te deja una hora editando archivos de pruebas.
- **Muchas pruebas fallan por una sola causa.** Cambiar la firma de un constructor, una columna de la base de datos, un selector de CSS (Cascading Style Sheets) o un fixture compartido hace que 30 pruebas fallen a la vez.
- **Los diffs de las pruebas reflejan los diffs de producción.** Cada pull request que cambia `OrderService` también cambia `OrderService.test.ts` línea por línea, incluso cuando ningún comportamiento cambió.
- **Verificación de mocks por todas partes.** Las pruebas verifican que el colaborador A se llamó una vez con exactamente estos argumentos, después se llamó a B, después a C, incluidos colaboradores internos que no le importan a nadie más.
- **Comparaciones de objetos completos como cadenas y snapshots.** Una prueba compara una gran cadena JSON o un snapshot grande, y cualquier campo nuevo, clave reordenada o cambio de formato la hace fallar.
- **Probar métodos privados.** Las pruebas se meten con casts, reflexión o exports «visibles para pruebas».
- **«Basta con actualizar el snapshot.»** La respuesta habitual ante una prueba de snapshot en rojo es regenerarlo sin leer el diff.

## Causas

Meszaros agrupa las causas raíz en cuatro «sensibilidades», más unos cuantos hábitos de código específicos:

- **Sensibilidad a la interfaz (Interface Sensitivity).** Las pruebas llaman de forma directa a muchas partes de la interfaz, así que cualquier cambio de firma las rompe. Las pruebas que controlan una UI con clics grabados o selectores crudos son el caso clásico, y son la razón por la que el [Cono de helado](../cono-de-helado/) es tan caro de mantener.
- **Sensibilidad al comportamiento (Behavior Sensitivity).** Un cambio en un comportamiento rompe pruebas que trataban de otra cosa, porque esas pruebas usaban el comportamiento cambiado para preparar su fixture o para llegar a su objetivo de forma indirecta.
- **Sensibilidad a los datos (Data Sensitivity).** Las pruebas dependen de filas en un [Fixture compartido](../fixture-compartido/) o en una base de datos sembrada. Alguien añade un producto para su prueba nueva y tu aserción de «cantidad de productos» se rompe.
- **Sensibilidad al contexto (Context Sensitivity).** Las pruebas dependen de algo fuera del código: la fecha, la configuración regional, la zona horaria de la máquina, un indicador de funcionalidad.
- **Software sobreespecificado (Overspecified Software).** Uso intensivo del [Objeto simulado](../objeto-simulado/) para verificar cada llamada saliente, incluidas las llamadas a funciones auxiliares internas. «Mocks Aren't Stubs» de Fowler habla de este coste del estilo «mockista»: las pruebas quedan acopladas a la implementación.
- **Igualdad sensible (Sensitive Equality).** Comparar objetos mediante su forma de cadena, así que los cambios de formato rompen la igualdad.
- **Fixture frágil (Fragile Fixture).** Se modifica un fixture estándar para que encaje con una prueba nueva, y otras pruebas que lo usaban se rompen.

Debajo de la mayoría de estas está lo mismo: la prueba sabe demasiado. Depende de detalles de implementación que el código era libre de cambiar, lo que viola el [ocultamiento de información](https://en.wikipedia.org/wiki/Information_hiding) desde el lado de las pruebas.

## Consecuencias

- **La refactorización se detiene.** Cuando cada limpieza cuesta una tarde de reparar pruebas, la gente deja de limpiar. Las pruebas que debían hacer seguro el cambio lo hacen caro.
- **El ruido entrena a la gente a editar las pruebas a ciegas.** Si la mayoría de los fallos son falsas alarmas, el hábito pasa a ser «haz que la prueba pase». Tarde o temprano una regresión real se «arregla» cambiando el valor esperado.
- **Las pruebas se borran.** Los equipos bajo presión de fechas borran o saltan las pruebas que se rompen con más frecuencia, que a menudo son las que cubren el código más complejo.
- **Alto coste de mantenimiento.** Meszaros señala que las pruebas frágiles son particularmente dañinas en los proyectos que entregan de forma incremental, porque el código cambia constantemente y las pruebas tienen que cambiar con él.
- **Poca confianza de todos modos.** A pesar de todo ese esfuerzo, una suite que verifica secuencias de llamadas puede pasar mientras el resultado real está mal, porque nadie verificó el resultado.

## Ejemplo

Un servicio de pedidos pone precio a las líneas, guarda el pedido y publica un evento. Sus pruebas simulan cada colaborador y verifican cada llamada.

```typescript
// order-service.ts
export interface OrderLine { sku: string; quantity: number }
export interface PlaceOrder { orderId: string; customerId: string; lines: OrderLine[] }
export interface SavedOrder { id: string; customerId: string; totalCents: number; status: "placed" }

export interface PricingClient { priceOf(sku: string): Promise<number> }
export interface OrderRepository { save(order: SavedOrder): Promise<void> }
export interface EventBus { publish(topic: string, payload: string): Promise<void> }

export class OrderService {
  constructor(
    private readonly pricing: PricingClient,
    private readonly orders: OrderRepository,
    private readonly bus: EventBus,
  ) {}

  async place(cmd: PlaceOrder): Promise<SavedOrder> {
    let totalCents = 0;
    for (const line of cmd.lines) {
      totalCents += (await this.pricing.priceOf(line.sku)) * line.quantity;
    }
    const order: SavedOrder = { id: cmd.orderId, customerId: cmd.customerId, totalCents, status: "placed" };
    await this.orders.save(order);
    await this.bus.publish("orders", JSON.stringify({ type: "OrderPlaced", orderId: order.id, totalCents }));
    return order;
  }
}
```

```typescript
// order-service.test.ts
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { OrderService } from "./order-service.js";

test("place order", async () => {
  const priceOf = mock.fn(async (sku: string) => (sku === "MUG-01" ? 1_500 : 4_000));
  const save = mock.fn(async () => {});
  const publish = mock.fn(async () => {});
  const service = new OrderService({ priceOf }, { save }, { publish });

  await service.place({ orderId: "o-1", customerId: "c-9", lines: [{ sku: "MUG-01", quantity: 2 }, { sku: "KETTLE-04", quantity: 1 }] });

  assert.equal(priceOf.mock.callCount(), 2);
  assert.deepEqual(priceOf.mock.calls.map((c) => c.arguments), [["MUG-01"], ["KETTLE-04"]]);
  assert.deepEqual(save.mock.calls[0].arguments, [{ id: "o-1", customerId: "c-9", totalCents: 7_000, status: "placed" }]);
  assert.deepEqual(publish.mock.calls[0].arguments, ["orders", '{"type":"OrderPlaced","orderId":"o-1","totalCents":7000}']);
});
```

Ahora llegan tres cambios razonables, y ninguno cambia lo que ve el cliente:

1. El equipo de precios añade `priceAll(skus)` para recortar los viajes de ida y vuelta por la red. Cambiarse a ella rompe las aserciones de cantidad de llamadas y de orden de las llamadas.
2. El registro del pedido gana un campo `currency`. La comparación exacta del argumento de `save` se rompe.
3. La carga útil del evento añade `customerId` para un suscriptor nuevo, o alguien reordena las claves. La comparación de cadenas se rompe.

Cada fallo es un falso positivo. Mientras tanto, lo único que importa (un pedido de 2 tazas y 1 tetera cuesta 70,00 $ y se registra como realizado) se verifica solo de forma indirecta, enterrado en una comparación estructural.

## Solución refactorizada

Prueba el comportamiento observable mediante la interfaz pública, y verifica solo los resultados y las interacciones que son parte del contrato. En concreto:

- Usa un [Objeto falso](../objeto-falso/) (una implementación en memoria que funciona) para los colaboradores que son tuyos, y haz aserciones sobre el estado en el que terminan, en lugar de verificar llamadas.
- Reserva las verificaciones de interacción para los mensajes que salen de tu sistema y de los que alguien más depende, como el evento publicado. Incluso entonces, verifica el significado (tipo, campos clave), no los bytes exactos.
- Construye las entradas con un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/) para que un campo obligatorio nuevo cambie un constructor, no cincuenta pruebas.
- Envuelve las comparaciones significativas en una [Aserción personalizada](../aserción-personalizada/) para que la definición de «equivalente» viva en un solo lugar.

```typescript
// order-service.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { OrderService, type EventBus, type OrderRepository, type PlaceOrder, type PricingClient, type SavedOrder } from "./order-service.js";

class InMemoryOrders implements OrderRepository {
  readonly byId = new Map<string, SavedOrder>();
  async save(order: SavedOrder): Promise<void> { this.byId.set(order.id, order); }
}

class PriceList implements PricingClient {
  constructor(private readonly cents: Record<string, number>) {}
  async priceOf(sku: string): Promise<number> {
    const price = this.cents[sku];
    if (price === undefined) throw new Error(`Unknown SKU ${sku}`);
    return price;
  }
}

class RecordingBus implements EventBus {
  readonly events: Array<{ topic: string; body: Record<string, unknown> }> = [];
  async publish(topic: string, payload: string): Promise<void> {
    this.events.push({ topic, body: JSON.parse(payload) as Record<string, unknown> });
  }
}

const anOrder = (overrides: Partial<PlaceOrder> = {}): PlaceOrder => ({
  orderId: "o-1",
  customerId: "c-9",
  lines: [{ sku: "MUG-01", quantity: 1 }],
  ...overrides,
});

function assertPublished(bus: RecordingBus, type: string, fields: Record<string, unknown>): void {
  const match = bus.events.find((e) => e.body.type === type);
  assert.ok(match, `expected a ${type} event`);
  for (const [k, v] of Object.entries(fields)) assert.equal(match.body[k], v, `${type}.${k}`);
}

function setup() {
  const orders = new InMemoryOrders();
  const bus = new RecordingBus();
  const service = new OrderService(new PriceList({ "MUG-01": 1_500, "KETTLE-04": 4_000 }), orders, bus);
  return { orders, bus, service };
}

test("an order is priced and recorded as placed", async () => {
  const { orders, service } = setup();
  await service.place(anOrder({ lines: [{ sku: "MUG-01", quantity: 2 }, { sku: "KETTLE-04", quantity: 1 }] }));

  const saved = orders.byId.get("o-1");
  assert.equal(saved?.totalCents, 7_000);
  assert.equal(saved?.status, "placed");
});

test("placing an order announces it to other services", async () => {
  const { bus, service } = setup();
  await service.place(anOrder({ orderId: "o-2" }));
  assertPublished(bus, "OrderPlaced", { orderId: "o-2", totalCents: 1_500 });
});
```

Vuelve a reproducir los tres cambios. Cambiarse a `priceAll` significa añadir un método a `PriceList`; ninguna aserción cambia. Un campo `currency` nuevo lo ignoran las pruebas a las que no les importa, y si pasa a ser obligatorio en el comando, solo cambia `anOrder`. Añadir `customerId` al evento o reordenar sus claves no cambia nada. Y aun así, un bug real, como multiplicar por la cantidad equivocada u olvidar publicar, sigue haciendo fallar una prueba con un mensaje claro.

El mismo razonamiento aplica en otros niveles. Para las pruebas de UI, un [Objeto de página](../objeto-de-página/) pone los selectores en un solo lugar y deja que las pruebas hablen en términos de la persona usuaria («añadir al carrito»), y los localizadores basados en roles o etiquetas sobreviven mejor a los cambios de marcado que las rutas de CSS. Para las pruebas de snapshot, mantén los snapshots pequeños y centrados, y revisa cada diff de snapshot como revisarías código. Para la sensibilidad a los datos, dale a cada prueba sus propios datos en lugar de depender de filas sembradas compartidas.

## Cuándo usarlo

Cierto acoplamiento a los detalles es el propósito de la prueba, y entonces la «fragilidad» es una característica:

- **Contratos publicados y formatos de red.** Si otros equipos analizan tu JSON, una prueba que fija el esquema exacto o los nombres de los campos debería romperse cuando los cambias. Ese es el propósito de las pruebas de contrato.
- **Protocolos donde la interacción es el comportamiento.** Cuando el resultado que te importa es «se envía exactamente una solicitud de cobro» o «el reintento ocurre después de liberar el bloqueo», verificar la interacción con un mock es la verificación correcta.
- **Pruebas golden master durante una reescritura.** Las [Pruebas de aprobación](../pruebas-de-aprobación/) y la [Prueba de caracterización](../prueba-de-caracterización/) fijan de forma deliberada y en detalle la salida actual para que se note cualquier diferencia. Acepta la fragilidad durante la vida de la migración, y después reemplázalas con pruebas centradas.
- **Salida de seguridad y de cumplimiento.** Los formatos exactos de los logs de auditoría o de los informes regulatorios pueden ser obligatorios por ley, así que las verificaciones a nivel de byte son adecuadas.

## Cuándo no usarlo

- **Cuando las pruebas verifican llamadas a colaboradores internos.** Las clases que son tuyas y que puedes refactorizar con libertad se deberían verificar por resultado, no por secuencia de llamadas.
- **Cuando una refactorización sin cambio de comportamiento rompe pruebas.** Esa es la definición del olor; corrige las pruebas como parte de la refactorización.
- **Cuando las pruebas comparan objetos completos como cadenas o snapshots grandes.** Compara los campos que importan, con una aserción personalizada si hace falta.
- **Cuando muchas pruebas dependen de un fixture o de un conjunto de datos sembrados compartido.** Dale a cada prueba los datos que necesita.
- **Cuando las pruebas importan funciones privadas o usan casts para llegar a los detalles internos.** Prueba mediante la interfaz pública, o extrae la lógica a su propia unidad pública.

## Patrones relacionados

- [Prueba intermitente](../prueba-intermitente/): fallos no deterministas con código sin cambios, mientras que las pruebas frágiles fallan de forma determinista después de cambios inofensivos.
- [Cono de helado](../cono-de-helado/): una suite dominada por pruebas de UI tiene una alta sensibilidad a la interfaz y es frágil por construcción.
- [Objeto simulado](../objeto-simulado/): poderoso para los contratos salientes, y la principal fuente de pruebas sobreespecificadas cuando se usa para todo.
- [Objeto falso](../objeto-falso/): una implementación ligera que funciona y que permite que las pruebas hagan aserciones sobre el estado en lugar de sobre las llamadas.
- [Objeto de página](../objeto-de-página/): aísla la estructura de la UI para que las pruebas sobrevivan a los cambios de marcado.
- [Constructor de datos de prueba](../constructor-de-datos-de-prueba/): absorbe en un solo lugar los cambios de constructores y de esquema.
- [Aserción personalizada](../aserción-personalizada/): define «equivalente» una sola vez, para que las pruebas no comparen de más.
- [Fixture compartido](../fixture-compartido/): la fuente de la sensibilidad a los datos y de los fixtures frágiles.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. El olor Fragile Test y sus sensibilidades. <http://xunitpatterns.com/Fragile%20Test.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. La resistencia a la refactorización y cuándo usar mocks. <https://www.manning.com/books/unit-testing>
- Martin Fowler, «Mocks Aren't Stubs», martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Pautas sobre simular roles, no objetos, y sobre escuchar el dolor de las pruebas.
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020. El capítulo de pruebas unitarias habla de las pruebas quebradizas y de probar mediante las API públicas. <https://abseil.io/resources/swe-book>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. La refactorización depende de pruebas que verifiquen el comportamiento, no la estructura. <https://refactoring.com/>
- Ham Vocke, «The Practical Test Pyramid», martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler, «Test Double», martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
