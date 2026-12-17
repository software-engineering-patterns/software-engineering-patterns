---
title: Deslizar sentencias
slug: deslizar-sentencias
category: refactorings
kind: refactoring
summary: Mueve una sentencia o un grupo de sentencias hacia arriba o hacia abajo dentro de una función para que el código que trabaja junto quede junto.
aliases:
  - Consolidar fragmentos condicionales duplicados
  - Slide Statements
  - Consolidate Duplicate Conditional Fragments
tags:
  - refactoring
  - readability
  - functions
  - cohesion
related:
  - extraer-función
  - dividir-bucle
  - mover-sentencias-a-la-función
  - mover-sentencias-a-los-llamadores
  - dividir-fase
  - extraer-variable
  - función-larga
  - datos-mutables
---
# Deslizar sentencias

## Resumen

Deslizar sentencias mueve una sentencia, o un pequeño grupo contiguo de sentencias, a otra posición dentro de la misma función sin cambiar lo que hace la función. El objetivo es poner juntos los fragmentos de código que trabajan juntos: una variable declarada justo antes de su primer uso, los pasos de un cálculo en un solo bloque, los efectos secundarios de una acción en un solo lugar. Es una [refactorización](https://en.wikipedia.org/wiki/Code_refactoring) diminuta, y es el paso de preparación que hace posibles muchas más grandes, sobre todo [Extraer función](../extraer-función/).

## Motivación

El código es más fácil de leer cuando las cosas relacionadas están cerca. Si cinco líneas tocan la misma estructura de datos y están repartidas en cuarenta líneas de trabajo sin relación, quien lee tiene que tener las cuarenta en la cabeza para ver la única idea. Desliza las cinco líneas juntas y la idea se hace visible, a menudo con una línea en blanco alrededor, lo que es una pista fuerte de que quiere un nombre.

El caso más común son las declaraciones. Muchos códigos, sobre todo los más antiguos escritos por personas formadas en C o Pascal, declaran cada variable al inicio de la función. Para cuando llegas a la línea que usa `discount`, ya olvidaste de dónde vino y si algo en medio la cambió. Declarar una variable inmediatamente antes de su primer uso acorta su rango de vida, el tramo de código donde quien lee tiene que seguir su valor. Steve McConnell plantea el mismo argumento en *Code Complete*: mantén corto el espacio entre las referencias a una variable, y mantén corto su tiempo de vida.

El segundo caso es agrupar trabajo para extraerlo. Quieres sacar «calcular el precio del pedido» a su propia función, pero las líneas de precios están intercaladas con una llamada de inventario y una sentencia de log. No puedes extraer un fragmento que no es contiguo. Desliza primero las líneas de precios juntas, y después extráelas. La segunda edición de *Refactoring* de Martin Fowler pone Deslizar sentencias en su capítulo «Moving Features» junto a [Mover sentencias a la función](../mover-sentencias-a-la-función/) y [Mover sentencias a los llamadores](../mover-sentencias-a-los-llamadores/), y esas refactorizaciones también se apoyan en ella: deslizas una sentencia junto a una llamada antes de moverla dentro o fuera de la función llamada.

Un tercer caso es la repetición en los bordes de una condicional. Si las dos ramas de un `if` terminan con la misma sentencia, puedes deslizarla fuera de las ramas hasta justo después de la condicional, y la duplicación desaparece. La primera edición de *Refactoring* tenía una entrada aparte para esto, Consolidate Duplicate Conditional Fragments (consolidar fragmentos condicionales duplicados). La segunda edición la integra en Deslizar sentencias, y por eso ese nombre aparece aquí como alias.

*Tidy First?* de Kent Beck describe el mismo movimiento en varias de sus limpiezas, incluidas «Reading Order», «Cohesion Order» y «Move Declaration and Initialization Together». El vocabulario es distinto, el motivo es el mismo: reorganizar el código para que quien lee lo encuentre en el orden que lo hace más fácil de entender.

## Mecánica

La única parte difícil de deslizar es saber si tienes permitido hacerlo. Mover una sentencia cambia el orden de evaluación, y el orden importa cada vez que una sentencia depende de otra mediante [dependencias de datos](https://en.wikipedia.org/wiki/Data_dependency) o [efectos secundarios](https://en.wikipedia.org/wiki/Side_effect_(computer_science)).

1. **Elige el fragmento y su posición destino.** Decide qué sentencias se mueven y a dónde van. Normalmente el destino es «justo antes del primer uso» o «junto a las otras líneas que hacen el mismo trabajo».
2. **Revisa cada sentencia que fueras a sobrepasar en busca de interferencias.** Desiste, o desliza una distancia más corta, si se cumple cualquiera de estas condiciones:
   - El fragmento hace referencia a una variable que se declara o se asigna entre su posición antigua y la nueva, y lo estás moviendo antes de ese punto.
   - Una sentencia entre las dos posiciones lee una variable que el fragmento declara o asigna, y estás moviendo el fragmento después de ella.
   - Una sentencia entre las dos posiciones modifica algo que el fragmento lee, como una propiedad de un objeto compartido.
   - El fragmento modifica algo que lee una sentencia de en medio.
   - Tanto el fragmento como una sentencia de en medio tienen efectos secundarios visibles desde fuera (llamadas de red, escrituras en base de datos, entradas de log o de auditoría, métricas), y su orden relativo le importa a alguien fuera de la función.
3. **Corta el fragmento y pégalo en el destino.** Los comandos de «mover línea hacia arriba» y «mover línea hacia abajo» de tu editor lo hacen rápido y mantienen cada paso pequeño.
4. **Ejecuta las pruebas.** Si algo falla, deshaz y desliza en pasos más pequeños hasta encontrar la sentencia que interfiere.

La revisión de interferencias es fácil cuando el código sigue la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): una función que solo calcula y devuelve un valor puede deslizarse más allá de casi cualquier cosa, porque ni cambia estado ni depende de estado escondido. Es difícil cuando las funciones mutan sus argumentos u objetos compartidos, porque tienes que leer la función llamada para saber qué cambia. Esa dificultad es uno de los costes de los [Datos mutables](../datos-mutables/), y los modificadores `readonly` y las declaraciones `const` de TypeScript te ayudan aquí al dejar que el compilador demuestre que un valor no puede cambiar entre dos puntos.

El código asíncrono merece una revisión extra. Cada `await` es un punto donde puede ejecutarse otro trabajo, así que deslizar una sentencia a través de un `await` puede cambiar el estado que observa si ese estado se comparte fuera de la función.

## Ejemplo

Esta es una función de colocación de pedidos de una tienda en línea. Funciona, pero las declaraciones están amontonadas al inicio, la reserva de inventario ocurre mucho antes de que se necesite, y el cálculo de precios está partido por trabajo sin relación.

```typescript
interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

interface Customer {
  id: string;
  region: string;
  loyaltyTier: "standard" | "gold";
  paymentMethodId: string;
}

interface Deps {
  ids: { next(): string };
  pricing: { forRegion(region: string): Promise<{ taxRate: number }> };
  inventory: {
    reserve(orderId: string, lines: readonly CartLine[]): Promise<{ id: string }>;
    release(reservationId: string): Promise<void>;
  };
  payments: {
    charge(
      methodId: string,
      amountCents: number,
      reference: string,
    ): Promise<{ ok: true; id: string } | { ok: false; reason: string }>;
  };
  audit: { record(event: string, data: Record<string, unknown>): void };
}

class PaymentDeclinedError extends Error {
  constructor(readonly orderId: string, readonly reason: string) {
    super(`Payment declined for order ${orderId}: ${reason}`);
  }
}

export async function placeOrder(cart: readonly CartLine[], customer: Customer, deps: Deps) {
  const orderId = deps.ids.next();
  const pricing = await deps.pricing.forRegion(customer.region);
  let discountCents = 0;
  const reservation = await deps.inventory.reserve(orderId, cart);

  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  deps.audit.record("order.priced", { orderId, subtotalCents });
  if (customer.loyaltyTier === "gold") {
    discountCents = Math.round(subtotalCents * 0.05);
  }
  const taxCents = Math.round((subtotalCents - discountCents) * pricing.taxRate);
  const totalCents = subtotalCents - discountCents + taxCents;

  const charge = await deps.payments.charge(customer.paymentMethodId, totalCents, orderId);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    throw new PaymentDeclinedError(orderId, charge.reason);
  }
  return { orderId, totalCents, chargeId: charge.id, reservationId: reservation.id };
}
```

Quieres extraer los precios a su propia función, pero las líneas de precios no son contiguas. Desliza en pasos pequeños, ejecutando las pruebas después de cada uno.

**Paso 1: desliza la declaración del descuento hasta su primer uso.** Entre su posición antigua y la nueva, nada lee ni escribe `discountCents`, así que el movimiento es seguro. En cuanto la declaración queda justo encima del `if`, puedes ver que la variable se asigna exactamente una vez en cada camino, así que se puede convertir en un `const` con una expresión condicional. Ese último cambio es un pequeño seguimiento, no parte del deslizamiento en sí.

**Paso 2: desliza la búsqueda de la tasa de impuesto hasta justo encima del cálculo del impuesto.** `pricing` se lee solo en un lugar. La búsqueda es una consulta sin efectos secundarios que le importen al llamador, así que moverla más allá de la reserva y del subtotal es seguro.

**Paso 3: desliza el registro de auditoría debajo del bloque de precios.** Lee `orderId` y `subtotalCents`, que ya están asignados. Las sentencias que sobrepasa solo calculan valores locales, así que nada de lo que leen cambia.

**Paso 4: desliza la reserva hasta justo antes del cobro.** Este es el paso en el que hay que pensar. La reserva es una llamada remota con un efecto visible: el inventario queda apartado en el sistema del almacén. Deslizarla más tarde significa que ahora la entrada de auditoría se escribe antes de reservar el inventario en lugar de después. Nada en esta función lee `reservation` hasta la rama de fallo, así que las dependencias de datos están bien. La pregunta es el orden de los dos efectos secundarios. Aquí el log de auditoría se usa para análisis de precios y nadie depende de su orden relativo a las reservas, así que el deslizamiento es aceptable, y tiene un beneficio secundario agradable: ahora el inventario queda apartado menos tiempo. En un equipo donde el registro de auditoría es un registro de cumplimiento del orden exacto de las operaciones, dejarías la reserva donde estaba.

Después de los deslizamientos, la función se lee en tres párrafos claros:

```typescript
export async function placeOrder(cart: readonly CartLine[], customer: Customer, deps: Deps) {
  const orderId = deps.ids.next();

  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents =
    customer.loyaltyTier === "gold" ? Math.round(subtotalCents * 0.05) : 0;
  const pricing = await deps.pricing.forRegion(customer.region);
  const taxCents = Math.round((subtotalCents - discountCents) * pricing.taxRate);
  const totalCents = subtotalCents - discountCents + taxCents;
  deps.audit.record("order.priced", { orderId, subtotalCents });

  const reservation = await deps.inventory.reserve(orderId, cart);
  const charge = await deps.payments.charge(customer.paymentMethodId, totalCents, orderId);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    throw new PaymentDeclinedError(orderId, charge.reason);
  }
  return { orderId, totalCents, chargeId: charge.id, reservationId: reservation.id };
}
```

El párrafo de precios ahora es contiguo y tiene una sola salida, `totalCents`, así que [Extraer función](../extraer-función/) es directo:

```typescript
async function priceCart(
  cart: readonly CartLine[],
  customer: Customer,
  pricing: Deps["pricing"],
): Promise<{ subtotalCents: number; totalCents: number }> {
  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents =
    customer.loyaltyTier === "gold" ? Math.round(subtotalCents * 0.05) : 0;
  const { taxRate } = await pricing.forRegion(customer.region);
  const taxCents = Math.round((subtotalCents - discountCents) * taxRate);
  return { subtotalCents, totalCents: subtotalCents - discountCents + taxCents };
}

// Usage inside placeOrder:
const { subtotalCents, totalCents } = await priceCart(cart, customer, deps.pricing);
deps.audit.record("order.priced", { orderId, subtotalCents });
```

Ninguno de los movimientos individuales fue ingenioso. Juntos convirtieron una función que tenías que rastrear línea por línea en una que se lee como «ponle precio, resérvalo, cóbralo», y de paso quitaron una variable mutable.

## Cuándo usarlo

- **Cuando una variable se declara lejos de donde se usa por primera vez.** Desliza la declaración hacia abajo para que quien lee la encuentre en el momento en que importa, y para que las herramientas y quienes revisan vean que se asigna una sola vez.
- **Cuando quieres extraer una función pero el fragmento no es contiguo.** Desliza juntas las líneas relacionadas, y después extrae.
- **Cuando las dos ramas de una condicional empiezan o terminan con la misma sentencia.** Desliza la sentencia compartida fuera de las ramas y quita el duplicado.
- **Cuando los párrafos de una función están intercalados.** Agrupar las líneas según el trabajo que hacen suele bastar para hacer legible una [Función larga](../función-larga/), y te muestra dónde deberían estar las fronteras de las funciones.
- **Antes de Mover sentencias a la función o Mover sentencias a los llamadores.** Desliza primero la sentencia junto a la llamada para que el movimiento sea un simple cortar y pegar.
- **Cuando un recurso se adquiere mucho antes de que se necesite.** Deslizar la adquisición más cerca de su uso, como con la reserva de arriba, acorta el tiempo que se retiene.

## Cuándo no usarlo

- **Cuando una sentencia de en medio tiene un efecto secundario cuyo orden importa.** Reordenar dos escrituras, dos llamadas remotas, o una escritura y una entrada de log puede ser un cambio real de comportamiento aunque ninguna variable las conecte. Si no puedes convencerte de que a nadie fuera de la función le importa el orden, déjalo.
- **Cuando no puedes saber qué muta una función llamada.** Si una llamada de en medio recibe un objeto compartido y podría cambiarlo, deslizar una lectura de ese objeto a través de la llamada es una apuesta. Haz visibles primero los efectos de la función llamada, o usa [Separar consulta de modificador](../separar-consulta-de-modificador/).
- **Cuando el orden es deliberado por rendimiento o por corrección.** Iniciar pronto una solicitud lenta para que se ejecute en paralelo con el trabajo local, o adquirir bloqueos en un orden fijo para evitar interbloqueos, son buenas razones para que el código esté donde está. Deja un comentario corto para que la siguiente persona no lo deslice.
- **Cuando deslizas a través de un `await` que deja que otro código toque estado compartido.** La sentencia puede observar valores distintos del otro lado. Déjala donde está a menos que el estado sea local.
- **Cuando no hay pruebas y el código está lleno de mutación.** La revisión de interferencias depende de saber qué lee y qué escribe cada sentencia. Sin pruebas y con mucho estado mutable compartido, el riesgo pesa más que la ganancia en legibilidad. Añade primero pruebas de caracterización.
- **Cuando el deslizamiento es solo cosmético en código que nadie está cambiando.** Reordenar líneas en un módulo estable genera ruido en el historial del control de versiones sin ayudar a nadie. Desliza como parte de un cambio que ya estés haciendo.

## Refactorización inversa

Deslizar sentencias es su propia inversa. Si un deslizamiento empeoró las cosas, desliza el fragmento de vuelta. Las mismas reglas de interferencia se aplican en las dos direcciones.

## Patrones relacionados

- [Extraer función](../extraer-función/): la refactorización para la que Deslizar sentencias prepara con más frecuencia, al hacer contiguo un fragmento.
- [Dividir bucle](../dividir-bucle/): después de dividir un bucle, normalmente deslizas cada bucle nuevo junto al código que usa su resultado.
- [Mover sentencias a la función](../mover-sentencias-a-la-función/): desliza una sentencia junto a una llamada, y después muévela dentro de la función llamada.
- [Mover sentencias a los llamadores](../mover-sentencias-a-los-llamadores/): la dirección inversa, sacar una sentencia de una función después de deslizarla al borde del cuerpo.
- [Dividir fase](../dividir-fase/): una reestructuración más grande hacia la que llevan deslizar y extraer, que separa el cálculo de los efectos.
- [Extraer variable](../extraer-variable/): en cuanto las líneas relacionadas están juntas, nombrar los valores intermedios resulta más fácil.
- [Función larga](../función-larga/): el olor que deslizar ayuda a partir en párrafos con nombre.
- [Datos mutables](../datos-mutables/): el olor que hace arriesgado deslizar, porque las escrituras escondidas crean dependencias escondidas.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 8, «Moving Features», describe Slide Statements y su mecánica. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Slide Statements», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/slideStatements.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. Contiene Consolidate Duplicate Conditional Fragments, que la segunda edición absorbe en Slide Statements.
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. Las limpiezas «Reading Order», «Cohesion Order» y «Move Declaration and Initialization Together» son el mismo movimiento desde otro ángulo.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 10, «General Issues in Using Variables», defiende mantener cortos los espacios y los tiempos de vida de las variables.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Técnicas para poner el código bajo prueba de modo que reordenar sea seguro.
- Wikipedia, «Data dependency». <https://en.wikipedia.org/wiki/Data_dependency>
- Wikipedia, «Code refactoring». <https://en.wikipedia.org/wiki/Code_refactoring>
