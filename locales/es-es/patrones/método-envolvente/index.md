---
title: Método envolvente
slug: método-envolvente
category: testing
kind: pattern
summary: Añade comportamiento que debe ejecutarse antes o después de un método existente renombrando el método antiguo y envolviéndolo en uno nuevo con el nombre original.
aliases:
  - Clase envolvente
  - Wrap Method
  - Wrap Class
tags:
  - legacy-code
  - testability
  - refactoring
  - unit-testing
related:
  - método-brote
  - costura
  - decorador
  - prueba-de-caracterización
  - proxy
  - doble-de-prueba
  - extraer-función
---
# Método envolvente

## Resumen

Cuando un requisito nuevo dice «cada vez que pase X, también haz Y», y X es un método heredado sin pruebas, renombra el método antiguo, crea un método nuevo con el nombre original que llama al antiguo y después hace Y, y prueba Y por su cuenta. Quienes llaman siguen llamando al mismo nombre y ahora obtienen ambos comportamientos. La versión a nivel de clase, la clase envolvente, pone el comportamiento nuevo en un objeto envoltorio, que es el patrón [Decorador](../decorador/) aplicado al código heredado.

## También conocido como

Clase envolvente (wrap class) es la misma idea con un objeto en lugar de un método. Ambos vienen de *Working Effectively with Legacy Code* de Michael Feathers, del capítulo «I Don't Have Much Time and I Have to Change It».

## Intención

Añadir comportamiento que se ejecuta junto a un método existente sin editar el cuerpo del método, para que el comportamiento nuevo quede separado, sea comprobable y fácil de quitar, y la lógica antigua quede intacta.

## Problema

Tu sistema de almacén tiene un método `InventoryService.reserveStock(orderId, lines)`. Son 120 líneas de bloqueos, asignación entre ubicaciones, gestión de pedidos pendientes y escrituras en la base de datos. Nadie le ha escrito una prueba, y se llama desde el checkout, desde la consola de administración y desde un trabajo nocturno de reasignación.

Cumplimiento ahora exige un registro de auditoría por cada reserva: quién reservó qué, para qué pedido y cuándo, escrito en el log de auditoría. La edición natural es desperdigar unas cuantas líneas dentro de `reserveStock`, quizá cerca del final, donde se conocen las cantidades reservadas. Eso mete una preocupación transversal (la auditoría) dentro de la lógica de asignación, alarga un método que ya es largo, y no te da forma de probar que la entrada de auditoría sea correcta sin ejecutar toda la asignación contra una base de datos.

En su lugar podrías añadir la llamada de auditoría en cada uno de los tres puntos de llamada, pero entonces el cuarto llamador, que se escribirá el año que viene, lo olvidará.

## Contexto y fuerzas

- **El comportamiento nuevo es temporal, no estructural.** Ocurre antes o después del trabajo existente, no en mitad.
- **Todos los llamadores deben recibirlo.** El requisito dice «cada reserva», así que el cambio va en el método, no en quienes lo llaman.
- **El método antiguo es arriesgado de editar.** Su cuerpo no tiene pruebas; cada línea que cambias ahí es una línea que no puedes verificar.
- **El comportamiento nuevo merece sus propias pruebas.** Los registros de auditoría son un requisito de cumplimiento; quieres una prueba de que están bien.
- **Los nombres tienen significado.** Renombrar un método toca el modelo mental de cada persona que lo lee, así que los nombres que elijas para el método antiguo y el nuevo importan.

## Solución

Hay dos formas del método envolvente.

**Primera forma (conservar el nombre).**

1. Renombra la declaración del método existente, por ejemplo de `reserveStock` a `allocateStock`, y hazla privada. No renombres los puntos de llamada: quienes llaman siguen usando el nombre original, que el envoltorio está a punto de tomar.
2. Crea un método nuevo con el nombre y la firma originales.
3. En el método nuevo, llama al método renombrado y después (o antes) llama a un método nuevo que contenga el comportamiento añadido.
4. Desarrolla el comportamiento añadido con pruebas, como harías con un [Método brote](../método-brote/).

**Segunda forma (nombre nuevo).** Deja el método antiguo como está y añade un método público nuevo, como `reserveStockAndAudit`, que llame al antiguo y al comportamiento nuevo. Quienes llaman lo adoptan cambiando de nombre. Usa esta forma cuando solo algunos llamadores deban recibir el comportamiento nuevo, o cuando quieras una migración explícita y gradual.

Los participantes son:

- **Comportamiento original**: el cuerpo del método antiguo, renombrado pero por lo demás sin cambios.
- **Envoltorio**: el método que usan quienes llaman, que coordina el comportamiento antiguo y el nuevo.
- **Comportamiento añadido**: un método o colaborador nuevo, probado por separado.

La **clase envolvente** aplica la misma idea a nivel de objeto: escribe una clase nueva que implemente la misma interfaz, guarde una instancia de la clase antigua y añada comportamiento alrededor de cada llamada. Ese es el patrón [Decorador](../decorador/). Elígelo cuando la clase anfitriona sea demasiado difícil de construir en una prueba, o cuando el comportamiento añadido sea una política (auditoría, caché, métricas) que quizá quieras aplicar también a otras implementaciones.

## Estructura

```mermaid
sequenceDiagram
    participant Caller
    participant Wrapper as reserveStock() (wrapper)
    participant Old as allocateStock() (old body)
    participant Audit as recordReservation() (new, tested)
    Caller->>Wrapper: reserveStock(orderId, lines, actor)
    Wrapper->>Old: allocateStock(orderId, lines)
    Old-->>Wrapper: Reservation
    Wrapper->>Audit: recordReservation(reservation, actor)
    Wrapper-->>Caller: Reservation
```

Quien llama no sabe que algo cambió. El envoltorio llama primero al cuerpo antiguo porque el registro de auditoría necesita el resultado de la reserva, y después llama al comportamiento nuevo. Si el comportamiento nuevo tuviera que ocurrir primero (una verificación de permisos, digamos), el orden se invertiría.

## Ejemplo

La clase antes del cambio, abreviada.

```typescript
// inventory-service.ts (before)
export class InventoryService {
  constructor(private readonly db: WarehouseDb) {}

  async reserveStock(orderId: string, lines: readonly OrderLine[]): Promise<Reservation> {
    // ...120 lines: lock rows, choose bins, split backorders, write allocations...
  }
}
```

El comportamiento de auditoría es nuevo, así que escríbelo primero como su propia unidad pequeña y comprobable. Depende de una interfaz `AuditLog`, no de un logger concreto.

```typescript
// reservation-audit.ts
export interface OrderLine { sku: string; quantity: number }
export interface Reservation {
  orderId: string;
  allocated: ReadonlyArray<{ sku: string; quantity: number; bin: string }>;
  backordered: ReadonlyArray<{ sku: string; quantity: number }>;
}
export interface AuditEntry {
  type: "stock.reserved";
  actor: string;
  orderId: string;
  at: string;
  details: { allocatedUnits: number; backorderedUnits: number; skus: string[] };
}
export interface AuditLog { append(entry: AuditEntry): Promise<void> }

export function buildReservationAudit(reservation: Reservation, actor: string, at: Date): AuditEntry {
  const sum = (rows: ReadonlyArray<{ quantity: number }>) => rows.reduce((n, row) => n + row.quantity, 0);
  const skus = [...new Set([...reservation.allocated, ...reservation.backordered].map((row) => row.sku))].sort();
  return {
    type: "stock.reserved",
    actor,
    orderId: reservation.orderId,
    at: at.toISOString(),
    details: { allocatedUnits: sum(reservation.allocated), backorderedUnits: sum(reservation.backordered), skus },
  };
}
```

Ahora el envoltorio. El cuerpo antiguo se mueve, intacto, a un método privado. El nombre público pasa a ser un coordinador corto.

```typescript
// inventory-service.ts (after)
import { buildReservationAudit, type AuditLog, type OrderLine, type Reservation } from "./reservation-audit.js";

export class InventoryService {
  constructor(
    private readonly db: WarehouseDb,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async reserveStock(orderId: string, lines: readonly OrderLine[], actor: string): Promise<Reservation> {
    const reservation = await this.allocateStock(orderId, lines);
    await this.audit.append(buildReservationAudit(reservation, actor, this.now()));
    return reservation;
  }

  private async allocateStock(orderId: string, lines: readonly OrderLine[]): Promise<Reservation> {
    // ...the same 120 lines as before, not edited...
  }
}
```

Cambiaron dos cosas para quienes llaman: el constructor necesita un `AuditLog`, y `reserveStock` recibe un `actor`. El compilador de TypeScript señalará cada punto de llamada que haya que actualizar, que es justo la ayuda que quieres con un método sin pruebas. Si cambiar la firma es demasiado disruptivo, usa la segunda forma: conserva `reserveStock` como estaba y añade `reserveStockAndAudit`, y después mueve a los llamadores uno por uno.

Las pruebas cubren el comportamiento nuevo sin tocar la base de datos de un almacén.

```typescript
// reservation-audit.test.ts
import { describe, it, expect } from "vitest";
import { buildReservationAudit, type Reservation } from "./reservation-audit.js";

describe("buildReservationAudit", () => {
  const reservation: Reservation = {
    orderId: "ord_1042",
    allocated: [
      { sku: "MUG-RED", quantity: 2, bin: "A-03" },
      { sku: "MUG-RED", quantity: 1, bin: "B-11" },
    ],
    backordered: [{ sku: "TEAPOT", quantity: 1 }],
  };

  it("summarizes allocated and backordered units", () => {
    const entry = buildReservationAudit(reservation, "user:maria", new Date("2026-05-04T09:30:00Z"));
    expect(entry).toEqual({
      type: "stock.reserved",
      actor: "user:maria",
      orderId: "ord_1042",
      at: "2026-05-04T09:30:00.000Z",
      details: { allocatedUnits: 3, backorderedUnits: 1, skus: ["MUG-RED", "TEAPOT"] },
    });
  });
});
```

Si también quieres una prueba de que `reserveStock` de verdad llama al log de auditoría, necesitas construir `InventoryService` con un `WarehouseDb` falso, que es donde entra una [Costura](../costura/). Cuando eso es demasiado difícil, la clase envolvente es la alternativa: un `AuditedInventory` que implementa la misma interfaz y guarda el servicio real, comprobable con un [Doble de prueba](../doble-de-prueba/) para el servicio interno.

## Cuándo usarlo

- El comportamiento nuevo debe ocurrir cada vez que se ejecuta un método existente, antes o después de su trabajo principal.
- El comportamiento añadido es independiente de las entrañas del método: auditoría, logging, métricas, notificaciones, invalidación de caché, verificaciones de permisos.
- El método existente es largo y no tiene pruebas, y quieres evitar editar su cuerpo.
- Quieres que el comportamiento nuevo sea fácil de encontrar, probar y quitar después.
- Solo algunos llamadores deben recibir el comportamiento nuevo (usa la segunda forma, con un nombre nuevo).

## Cuándo no usarlo

- El comportamiento nuevo tiene que ocurrir en mitad del método, usando valores intermedios. Usa en ese punto un [Método brote](../método-brote/).
- El comportamiento añadido necesita cambiar lo que hace el método antiguo, no solo añadirle algo. Envolver no puede alterar el interior; necesitas cobertura con [Prueba de caracterización](../prueba-de-caracterización/) y una refactorización real.
- La preocupación transversal se aplica a docenas de métodos. Envolver cada uno a mano se convierte en ruido; considera un [Decorador](../decorador/) sobre toda la interfaz, middleware o las facilidades de [programación orientada a aspectos](https://en.wikipedia.org/wiki/Aspect-oriented_programming) que ofrezca tu plataforma.
- El renombrado confundiría a quien lee porque el nombre antiguo describía exactamente el comportamiento antiguo. Elige la segunda forma o un mejor par de nombres.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El cuerpo del método antiguo no se edita en absoluto | El comportamiento antiguo recibe un nombre nuevo, que puede ser incómodo o poco claro |
| El comportamiento nuevo queda aislado y es completamente comprobable | El envoltorio mismo (la coordinación) a menudo queda sin pruebas |
| Todos los llamadores reciben automáticamente el comportamiento nuevo (primera forma) | Cambiar la firma, como en el ejemplo, se propaga a cada llamador |
| Fácil de quitar: borra la llamada del envoltorio | Las capas de envoltorios a lo largo del tiempo pueden oscurecer lo que de verdad hace un método |
| La clase envolvente reutiliza un diseño conocido (Decorador) | La clase envolvente necesita una interfaz que implementar, algo que a menudo les falta a las clases heredadas |

La tensión central está entre evitar ediciones al código arriesgado y añadir indirección. El método envolvente es la forma más segura de acoplar comportamiento a un método en el que no confías, porque el cuerpo del método no cambia en absoluto. El precio es un poco más de estructura: un método renombrado, un coordinador, a veces una clase nueva. Ese precio normalmente vale la pena pagarlo una vez. Si te descubres envolviendo el envoltorio, es momento de poner bajo prueba el original y reestructurarlo.

## Notas de implementación

- **Renombra la declaración, no las referencias.** La refactorización de renombrar de un editor también reescribiría cada llamador para que apunte al cuerpo antiguo, que es lo contrario de lo que quieres. Renombra la declaración a mano, añade el envoltorio con el nombre original y deja que el compilador confirme que todo sigue resolviendo.
- **Nombra el método antiguo por lo que hace.** `allocateStock` describe mejor el cuerpo antiguo que `reserveStockOld` o `reserveStockInner`.
- **Decide la semántica de los fallos.** Si falla la escritura de auditoría, ¿se debería revertir la reserva? Envolver hace visible esta pregunta; respóndela a propósito, y prueba también ese camino.
- **Mantén aburrido el envoltorio.** Debería leerse como una lista corta de llamadas. Cualquier lógica en él es lógica sin pruebas.
- **Prefiere la clase envolvente cuando la política se repite.** Si la auditoría se va a aplicar a inventario, pagos y reembolsos, un decorador reutilizable le gana a tres envoltorios escritos a mano.
- **El método envolvente y el [Proxy](../proxy/) se parecen.** Un proxy controla el acceso a un objeto (carga diferida, acceso remoto, permisos) y normalmente tiene la misma interfaz que el sujeto; el método envolvente es una técnica de código heredado para añadir comportamiento de forma segura. Las formas se solapan, las razones difieren.

## Usos conocidos

- Feathers presenta el método envolvente y la clase envolvente junto al método brote y la clase brote como las técnicas centrales para cambiar código sin pruebas bajo presión de tiempo.
- Las cadenas de middleware en frameworks web como Express y Koa aplican la idea de envolver de forma sistemática, añadiendo comportamiento antes y después de los gestores sin editarlos.

## Patrones relacionados

- [Método brote](../método-brote/): la técnica compañera para añadir comportamiento nuevo en mitad de un método existente.
- [Decorador](../decorador/): la clase envolvente es un decorador introducido para hacer comprobable el código heredado.
- [Proxy](../proxy/): misma estructura, distinto propósito (controlar el acceso en lugar de añadir comportamiento).
- [Costura](../costura/): necesaria cuando quieres probar la coordinación del envoltorio, no solo el comportamiento nuevo.
- [Prueba de caracterización](../prueba-de-caracterización/): fija el comportamiento del método envuelto antes de que después lo refactorices.
- [Doble de prueba](../doble-de-prueba/): sustituye al servicio interno al probar una clase envolvente.
- [Extraer función](../extraer-función/): la refactorización que con el tiempo aplicarás dentro del cuerpo antiguo una vez que tenga pruebas.

## Referencias y lecturas adicionales

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Capítulo 6, «I Don't Have Much Time and I Have to Change It». <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Decorator.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Nicolas Carlo, «The key points of Working Effectively with Legacy Code», Understand Legacy Code. <https://understandlegacycode.com/blog/key-points-of-working-effectively-with-legacy-code/>
- Wikipedia, «Decorator pattern». <https://en.wikipedia.org/wiki/Decorator_pattern>
- Wikipedia, «Legacy code». <https://en.wikipedia.org/wiki/Legacy_code>
