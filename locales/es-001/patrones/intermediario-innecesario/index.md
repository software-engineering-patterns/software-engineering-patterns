---
title: Intermediario innecesario
slug: intermediario-innecesario
category: code-smells
kind: code-smell
summary: Una clase cuyos métodos sobre todo reenvían llamadas a otro objeto, lo que agrega una capa que leer y mantener sin agregar comportamiento.
aliases:
  - Intermediario
  - Middle Man
tags:
  - refactoring
  - delegation
  - encapsulation
  - indirection
related:
  - eliminar-intermediario
  - ocultar-delegado
  - cadenas-de-mensajes
  - elemento-perezoso
  - fachada
  - proxy
  - delegación
  - integrar-función
---
# Intermediario innecesario

## Resumen

El [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) a menudo implica delegación: un objeto esconde a sus colaboradores y atiende las solicitudes en su nombre. El intermediario innecesario es lo que pasa cuando eso va demasiado lejos, y la interfaz de una clase consiste sobre todo en métodos que pasan la llamada directo a otro objeto. Martin Fowler y Kent Beck describen el olor en *Refactoring*: si la mitad de los métodos de una clase delegan, es hora de hablar con el objeto que de verdad sabe lo que está pasando. La corrección habitual es [Eliminar intermediario](../eliminar-intermediario/), dejar que los clientes llamen directo al delegado y mover cualquier comportamiento real a donde pertenece.

## Síntomas

- La mayoría de los métodos públicos de una clase son de una línea, de la forma `return this.delegate.sameName(...args)`, con firmas idénticas o casi idénticas.
- Agregarle una funcionalidad al delegado siempre requiere agregar un método de reenvío correspondiente al envoltorio, en el mismo pull request.
- El envoltorio no tiene estado propio excepto la referencia a su delegado.
- Las pruebas del envoltorio simulan al delegado y verifican que cada llamada se reenvió, lo que prueba la plomería en lugar de algún comportamiento.
- Las discusiones en la revisión de código sobre "en qué capa debería ir esto" ocurren con regularidad, y la respuesta suele ser "en la de abajo".
- Nombres como `Manager`, `Handler` o `Service` en una clase que no administra, maneja ni sirve nada por sí misma.

## Por qué perjudica

**Cada funcionalidad cuesta el doble.** Cada capacidad nueva del objeto real necesita un método correspondiente en el intermediario, más su prueba, más su documentación. La capa de reenvío se vuelve una caseta de cobro en cada cambio y una fuente frecuente de [Cirugía de escopeta](../cirugía-de-escopeta/).

**Esconde dónde vive el comportamiento.** Quien quiere saber qué hace `inventory.reserve()` abre el envoltorio, encuentra un reenvío y abre el siguiente archivo. John Ousterhout los llama "pass-through methods" (métodos de paso) en *A Philosophy of Software Design*: hacen más superficiales las clases, porque agregan interfaz sin agregar funcionalidad.

**Se desincroniza.** Los métodos de reenvío rara vez se mantienen perfectamente alineados con el delegado. Uno recibe un argumento predeterminado que el otro no tiene, o se traga un error que el delegado reporta, y las dos interfaces divergen de formas que nadie quiso.

**Invita lógica mal ubicada.** Como la capa existe, la gente pone cosas en ella: un poco de validación aquí, una conversión allá. Pronto las reglas "reales" están divididas entre dos clases, y ninguna está completa.

## Causas

- **Corregir de más las cadenas de mensajes.** Aplicar [Ocultar delegado](../ocultar-delegado/) a cada cadena agrega un método de reenvío cada vez. Uno a la vez, cada uno es razonable; juntos, convierten la clase servidora en un intermediario. Fowler presenta Ocultar delegado y Eliminar intermediario como inversas justo por esta razón: la cantidad correcta de ocultamiento cambia conforme evoluciona un sistema.
- **Plantillas de arquitectura en capas.** Una regla de que cada controlador debe llamar a un servicio, y cada servicio debe llamar a un repositorio, crea clases de servicio sin trabajo que hacer cuando una operación es puro acceso a datos.
- **El comportamiento se fue, el cascarón se quedó.** La clase alguna vez tuvo lógica; una refactorización la movió al delegado, y los métodos de reenvío se quedaron por compatibilidad.
- **Necesidades futuras imaginadas.** "Quizá después queramos agregar caché o validación aquí." Cuando el después nunca llega, esto se traslapa con la [Generalidad especulativa](../generalidad-especulativa/).
- **Delegación usada para emular la herencia.** Una clase envuelve a otra para reutilizar su interfaz y reenvía casi todo, sin que el envoltorio agregue ni cambie nunca ningún comportamiento.

## Ejemplo

Un sistema de almacén tiene un `StockLedger` que registra los niveles de existencias y las reservas. Un `InventoryService` está delante de él, porque la plantilla de arquitectura dice que los controladores llaman a servicios.

```typescript
interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
}

interface StockLedger {
  level(sku: string, warehouseId: string): Promise<StockLevel | undefined>;
  reserve(sku: string, warehouseId: string, quantity: number, orderId: string): Promise<void>;
  release(orderId: string): Promise<void>;
  receive(sku: string, warehouseId: string, quantity: number): Promise<void>;
}

class InventoryService {
  constructor(private readonly ledger: StockLedger) {}

  getLevel(sku: string, warehouseId: string): Promise<StockLevel | undefined> {
    return this.ledger.level(sku, warehouseId);
  }

  reserve(sku: string, warehouseId: string, quantity: number, orderId: string): Promise<void> {
    return this.ledger.reserve(sku, warehouseId, quantity, orderId);
  }

  release(orderId: string): Promise<void> {
    return this.ledger.release(orderId);
  }

  receive(sku: string, warehouseId: string, quantity: number): Promise<void> {
    return this.ledger.receive(sku, warehouseId, quantity);
  }

  // The only method with behavior of its own.
  async available(sku: string, warehouseId: string): Promise<number> {
    const level = await this.ledger.level(sku, warehouseId);
    return level ? level.onHand - level.reserved : 0;
  }
}
```

Cuatro de cinco métodos reenvían sin cambios. Cuando el libro de existencias reciba una operación `transfer` el próximo sprint, alguien va a agregar también `InventoryService.transfer`, con una prueba que verifique que ocurrió el reenvío.

[Eliminar intermediario](../eliminar-intermediario/) permite que los clientes usen el libro de existencias de forma directa. La única pieza de comportamiento real, la regla de disponibilidad, se mueve junto a los datos a partir de los que calcula, aquí como una función sobre `StockLevel` (igual se podría volver un método del libro de existencias con [Mover función](../mover-función/)):

```typescript
export function availableUnits(level: StockLevel | undefined): number {
  return level ? Math.max(0, level.onHand - level.reserved) : 0;
}

export class OutOfStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Only ${available} of ${sku} available, ${requested} requested`);
    this.name = "OutOfStockError";
  }
}

interface OrderLine {
  sku: string;
  quantity: number;
}

interface Order {
  id: string;
  warehouseId: string;
  lines: OrderLine[];
}

export async function reserveStockForOrder(ledger: StockLedger, order: Order): Promise<void> {
  for (const line of order.lines) {
    const available = availableUnits(await ledger.level(line.sku, order.warehouseId));
    if (available < line.quantity) {
      throw new OutOfStockError(line.sku, line.quantity, available);
    }
  }
  for (const line of order.lines) {
    await ledger.reserve(line.sku, order.warehouseId, line.quantity, order.id);
  }
}
```

El código del checkout ahora depende de una interfaz en lugar de dos, agregar `transfer` al libro de existencias no necesita ningún cambio en un envoltorio, y `reserveStockForOrder` es una función con lógica real que vale la pena probar. (Una versión de producción haría atómicas la verificación y la reserva dentro del libro de existencias; la división aquí mantiene corto el ejemplo).

Si después necesitas un comportamiento transversal alrededor de cada llamada al libro de existencias, como métricas o reintentos, agrega un envoltorio *entonces*, y no va a ser un intermediario: va a ser un [Decorador](../decorador/) o un [Proxy](../proxy/) que hace algo en cada llamada.

## Refactorizaciones que ayudan

- [Eliminar intermediario](../eliminar-intermediario/): expón al delegado (o pásalo directo a los clientes) y reemplaza las llamadas de reenvío con llamadas directas. Esta es la inversa de [Ocultar delegado](../ocultar-delegado/).
- [Integrar función](../integrar-función/): cuando solo unos cuantos métodos son reenvíos puros, intégralos en sus llamadores y conserva el resto de la clase.
- [Mover función](../mover-función/): reubica los pocos métodos con comportamiento real en el delegado o junto a los datos que usan antes de quitar el envoltorio.
- [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/) y [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/): Fowler los sugiere cuando el intermediario también carga algo de comportamiento, para que lo puedas integrar limpiamente en el objeto real.
- [Integrar clase](../integrar-clase/): cuando el intermediario y su delegado son pequeños, fusiónalos en una sola clase.

## Cuándo usarlo

Una capa de reenvío es una elección razonable y deliberada cuando agrega algo, aunque muchos de sus métodos parezcan reenvíos simples:

- Es una [Fachada](../fachada/) que da una interfaz más simple sobre varios colaboradores, para que los clientes no tengan que coordinarlos.
- Es una [Capa anticorrupción](../capa-anticorrupción/) o un [Adaptador](../adaptador/) que traduce entre tu modelo y uno externo; la traducción es el comportamiento.
- Es un [Proxy](../proxy/) o un [Decorador](../decorador/) que agrega control de acceso, caché, logs, reintentos o carga diferida en cada llamada.
- Es una frontera de módulo que esconde al delegado a propósito, para que otro equipo o paquete lo pueda cambiar sin romperte. Aquí, reenviar es el precio del [Ocultamiento de información](../ocultamiento-de-información/).
- Esconde un delegado que estás reemplazando de forma activa, como con la [Rama por abstracción](../rama-por-abstracción/) durante una migración.

## Cuándo no usarlo

Quita el intermediario en lugar de tolerarlo cuando:

- La mitad o más de sus métodos reenvían sin cambios, y la clase no agrega traducción, política ni coordinación.
- Cada cambio al delegado requiere un cambio correspondiente en el envoltorio.
- Su existencia se justifica solo por una regla de capas o por "quizá agreguemos algo aquí después".
- Sus pruebas solo verifican que las llamadas se reenvían.
- La lógica empezó a filtrarse en él, dividiendo una responsabilidad entre dos clases.

## Patrones relacionados

- [Eliminar intermediario](../eliminar-intermediario/): la refactorización que elimina el olor.
- [Ocultar delegado](../ocultar-delegado/) y [Cadenas de mensajes](../cadenas-de-mensajes/): la presión opuesta. Ocultar muy poco da cadenas de mensajes; ocultar demasiado da un intermediario. Muévete entre los dos conforme cambia el diseño.
- [Elemento perezoso](../elemento-perezoso/): un intermediario es un tipo específico de elemento perezoso cuyo único trabajo es reenviar.
- [Delegación](../delegación/): el mecanismo detrás tanto de los buenos envoltorios como de este olor; la diferencia es si el objeto que delega agrega algo.
- [Fachada](../fachada/), [Proxy](../proxy/), [Decorador](../decorador/), [Adaptador](../adaptador/): patrones de envoltorio que parecen intermediarios pero cada uno agrega una responsabilidad clara.
- [Integrar función](../integrar-función/): la corrección a pequeña escala cuando solo algunos reenvíos no tienen sentido.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, "Bad Smells in Code" (con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Remove Middle Man", catálogo de Refactoring. <https://refactoring.com/catalog/removeMiddleMan.html>
- Martin Fowler, "Hide Delegate", catálogo de Refactoring. <https://refactoring.com/catalog/hideDelegate.html>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018, capítulo 7, "Different Layer, Different Abstraction", sobre los métodos de paso.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Define Facade, Proxy, Decorator y Adapter, las estructuras de reenvío legítimas.
- Mika Mäntylä, Jari Vanhanen y Casper Lassenius, "A Taxonomy and an Initial Empirical Study of Bad Smells in Code", Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003. Agrupa Middle Man con Message Chains entre los "acopladores".
- Wikipedia, "Delegation pattern". <https://en.wikipedia.org/wiki/Delegation_pattern>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
