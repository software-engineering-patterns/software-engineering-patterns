---
title: Reemplazar temporal con consulta
slug: reemplazar-temporal-con-consulta
category: refactorings
kind: refactoring
summary: Convierte una variable local que guarda el resultado de un cálculo en una función (normalmente un método o un getter) que lo calcula, para que otro código pueda usar el cálculo y las funciones largas sean más fáciles de dividir.
aliases:
  - Replace Temp with Query
tags:
  - refactoring
  - functions
  - local-variables
  - decomposition
related:
  - extraer-función
  - extraer-variable
  - integrar-variable
  - reemplazar-variable-derivada-con-consulta
  - dividir-variable
  - función-larga
  - separación-de-comandos-y-consultas
  - reemplazar-función-con-comando
---
# Reemplazar temporal con consulta

## Resumen

Reemplazar temporal con consulta toma una variable local temporal que captura el resultado de una expresión, mueve esa expresión a una función y reemplaza cada uso de la variable con una llamada a la función. La función es una consulta: devuelve un valor y no tiene efectos secundarios. La refactorización existe sobre todo para hacer posibles otras refactorizaciones, en especial [Extraer función](../extraer-función/), porque las variables locales son lo que hace difícil separar una función larga. Funciona mejor dentro de una clase, donde la consulta puede leer los campos del objeto en lugar de recibir parámetros.

## Motivación

Las variables temporales parecen inofensivas, y muchas lo son. Un `const basePrice = this.quantity * this.itemPrice` al inicio de un método nombra una idea y evita repetir la aritmética. El problema aparece cuando intentas dividir el método.

Cada variable local que lee un fragmento se convierte en un parámetro cuando extraes ese fragmento, y cada local que el fragmento escribe se convierte en un valor de retorno. Un método de cuarenta líneas con seis temporales puede convertir cada extracción en una función con cinco parámetros, lo que a menudo es peor que lo que tenías al principio. La observación de Fowler en *Refactoring* es que las temporales son la razón principal por la que los métodos largos se resisten a la descomposición, y que convertirlas en consultas quita esa resistencia. En cuanto `basePrice` es un método del objeto, cualquier fragmento extraído puede llamar a `this.basePrice` por sí mismo; no hace falta pasar nada.

Hay un segundo beneficio: la reutilización. Una temporal solo es visible dentro de la función que la declaró. Si el mismo cálculo se necesita en tres métodos de la clase, cada uno lo recalcula en línea, a menudo con pequeñas diferencias. Un método de consulta es una sola definición que cada método de la clase puede usar, y si la regla cambia hay un solo lugar que cambiar.

Un tercer beneficio, más sutil, es la claridad del flujo de datos. Una variable declarada con `let` y asignada en varios lugares obliga a quien lee a seguir su valor a lo largo de la función. Una consulta no tiene historia: siempre significa lo mismo. Reemplazar temporales con consultas empuja el código hacia el estilo de la [transparencia referencial](https://en.wikipedia.org/wiki/Referential_transparency), donde una expresión se puede reemplazar con su valor sin cambiar el comportamiento.

Esta refactorización tiene límites que tienes que respetar:

- **La variable se tiene que calcular una vez y nunca reasignarse.** Si una temporal se asigna en varios lugares, en realidad son varias variables que comparten un nombre; aplica primero [Dividir variable](../dividir-variable/).
- **El cálculo tiene que dar la misma respuesta cada vez que se llama** dentro del contexto donde lo usas. Una temporal que hace una instantánea de `Date.now()`, de un número aleatorio o del estado actual de una colección mutable antes de que un bucle la modifique no se puede convertir simplemente en una consulta, porque llamarla después daría otro resultado.
- **La consulta no debe tener efectos secundarios.** Esa es la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/) en acción. Si la expresión cambia estado, separa primero el cambio con [Separar consulta de modificador](../separar-consulta-de-modificador/).

La objeción habitual es el rendimiento: ahora el cálculo se ejecuta cada vez que se llama a la consulta en lugar de una sola vez. En casi todo el código de negocio esto no importa, y Fowler es explícito en que deberías refactorizar primero por claridad y perfilar después. Si después el perfilador muestra que una consulta está caliente, la puedes guardar en caché, y eso es mucho más fácil en una clase bien factorizada que en un método enredado.

## Mecánica

1. **Verifica que la variable quede determinada antes de usarse, y que el código que la calcula devuelva el mismo valor cada vez.** Busca reasignaciones, lecturas de estado mutable que cambie entre la asignación y los usos, y llamadas con efectos secundarios.
2. **Si la variable todavía no es de solo lectura, hazla de solo lectura** (`const` en TypeScript) y compila. El compilador te va a avisar de cualquier reasignación escondida.
3. **Prueba.**
4. **Extrae el lado derecho de la asignación a una función.** Si estás en una clase, hazla un método o un getter para que pueda leer los campos. Usa [Extraer función](../extraer-función/), y si la expresión lee otras temporales, pásalas como parámetros o reemplaza primero esas temporales con consultas, trabajando desde la dependencia más interna hacia fuera.
5. **Prueba.**
6. **Usa [Integrar variable](../integrar-variable/) para quitar la temporal**, reemplazando cada lectura de la variable con una llamada a la función nueva.
7. **Prueba y después haz commit.**

Repite con cada temporal que quieras quitar. El orden importa: empieza con las temporales que dependen solo de campos y parámetros, y después pasa a las que dependen de esas.

## Ejemplo

Un espacio de coworking les cobra a sus miembros las reservas de salas de reuniones. El método de precios de la reserva ha acumulado varias temporales.

```typescript
type MembershipTier = "basic" | "pro" | "enterprise";

interface Room {
  name: string;
  hourlyRateCents: number;
  seats: number;
}

export class Booking {
  constructor(
    readonly room: Room,
    readonly start: Date,
    readonly end: Date,
    readonly tier: MembershipTier,
  ) {}

  priceCents(): number {
    const hours = (this.end.getTime() - this.start.getTime()) / 3_600_000;
    const basePrice = Math.round(hours * this.room.hourlyRateCents);
    let discountRate: number;
    if (this.tier === "enterprise") discountRate = 0.25;
    else if (this.tier === "pro") discountRate = 0.1;
    else discountRate = 0;
    const discount = Math.round(basePrice * discountRate);
    const peakSurcharge = this.start.getHours() >= 9 && this.start.getHours() < 17
      ? Math.round(basePrice * 0.15)
      : 0;
    return basePrice - discount + peakSurcharge;
  }
}
```

Mientras tanto, el módulo de facturas necesita las horas facturables y el descuento para mostrarlos en la línea, así que copió la misma aritmética. Esa duplicación es el disparador.

**Paso 1: hours.** Depende solo de campos, se asigna una vez y ya es `const`. Extráela a un getter e integra la temporal.

```typescript
  get hours(): number {
    return (this.end.getTime() - this.start.getTime()) / 3_600_000;
  }
```

**Paso 2: basePrice.** Ahora depende solo de `this.hours` y de un campo.

```typescript
  get basePriceCents(): number {
    return Math.round(this.hours * this.room.hourlyRateCents);
  }
```

**Paso 3: discountRate.** Esta es un `let` asignado en tres ramas, lo que parece descalificarla. No es así: las ramas son mutuamente excluyentes, así que la variable recibe exactamente un valor. El paso 2 de la mecánica, hacerla `const`, te obliga a reescribirla como una sola expresión, cosa que querrías de todos modos.

```typescript
  get discountRate(): number {
    switch (this.tier) {
      case "enterprise":
        return 0.25;
      case "pro":
        return 0.1;
      case "basic":
        return 0;
    }
  }
```

Como `tier` es un tipo unión, la verificación de exhaustividad de TypeScript acepta este `switch` sin un caso default, y no va a compilar si se añade un nivel nuevo sin tarifa.

**Paso 4: el descuento y el recargo por hora punta.**

```typescript
  get discountCents(): number {
    return Math.round(this.basePriceCents * this.discountRate);
  }

  get isPeak(): boolean {
    const hour = this.start.getHours();
    return hour >= 9 && hour < 17;
  }

  get peakSurchargeCents(): number {
    return this.isPeak ? Math.round(this.basePriceCents * 0.15) : 0;
  }
```

La temporal `hour` dentro de `isPeak` se queda. Es local a una función diminuta, se usa dos veces y nunca estorba a una extracción. Reemplazar temporal con consulta es una herramienta para desbloquear la descomposición, no una regla de que todas las locales son malas.

**Después.** El método de precios es una línea, y el módulo de facturas usa las mismas consultas en lugar de su propia copia.

```typescript
  priceCents(): number {
    return this.basePriceCents - this.discountCents + this.peakSurchargeCents;
  }

// invoice.ts
export function invoiceLine(b: Booking): string {
  const money = (cents: number) => (cents / 100).toFixed(2);
  return [
    `${b.room.name}, ${b.hours.toFixed(1)} h`,
    `base ${money(b.basePriceCents)}`,
    b.discountCents > 0 ? `member discount -${money(b.discountCents)}` : "",
    b.peakSurchargeCents > 0 ? `peak +${money(b.peakSurchargeCents)}` : "",
    `total ${money(b.priceCents())}`,
  ].filter(Boolean).join(" | ");
}

const booking = new Booking(
  { name: "Harbor Room", hourlyRateCents: 4_000, seats: 8 },
  new Date(2026, 4, 12, 10, 0),
  new Date(2026, 4, 12, 12, 30),
  "pro",
);
console.log(invoiceLine(booking));
// Harbor Room, 2.5 h | base 100.00 | member discount -10.00 | peak +15.00 | total 105.00
```

`basePriceCents` ahora se calcula varias veces por línea de factura. Son un puñado de multiplicaciones. Si alguna vez importara, podrías calcular los valores una vez en el constructor, porque cada campo es `readonly` y la reserva nunca cambia; las consultas hacen que ese cambio sea local a una sola clase.

## Cuándo usarlo

- **Cuando una temporal se interpone entre tú y una extracción.** Si extraer un fragmento requeriría pasar una temporal como parámetro, convertir la temporal en una consulta deja que la función extraída la llame.
- **Cuando el mismo cálculo aparece en varios métodos de una clase**, cada uno con su propia copia local. Una consulta las reemplaza a todas.
- **Cuando otras clases necesitan el valor intermedio.** Un getter público expone `discountCents` con limpieza, donde antes los llamadores tenían que duplicar la lógica o el método tenía que devolver una tupla.
- **Cuando la temporal es una derivación inmutable del estado del objeto.** Los campos que nunca cambian después de la construcción son entradas ideales para las consultas.
- **Cuando te preparas para mover lógica.** Un método de consulta se puede mover a otra clase con [Mover función](../mover-función/); una temporal a mitad de un método no.

## Cuándo no usarlo

- **Cuando la variable es una instantánea.** Si la temporal captura un estado que cambia más adelante en la función, como un saldo antes de un retiro o `Date.now()` al inicio de una solicitud, la temporal está congelando un momento de forma deliberada. Una consulta devolvería el valor nuevo y cambiaría el comportamiento.
- **Cuando el cálculo es caro y se llama repetidamente en un bucle.** Una consulta que va a la base de datos, a la red o recorre una colección grande no se debería llamar mil veces donde una temporal la evaluaba una vez. Conserva la temporal, o guarda el resultado en caché de forma explícita.
- **Cuando el cálculo tiene efectos secundarios.** Una temporal que guarda el resultado de `queue.pop()` o `counter.next()` no se puede convertir en una consulta sin volver a llamar al efecto secundario.
- **Cuando la función ya es pequeña.** En una función de diez líneas con una temporal, la temporal es la opción más clara. [Extraer variable](../extraer-variable/) existe justo para añadir temporales útiles.
- **Fuera de una clase, cuando la consulta necesitaría muchos parámetros.** En las funciones simples, una consulta no puede leer campos, así que cada entrada se convierte en un parámetro. Si el reemplazo necesita cuatro argumentos, la ganancia es pequeña; considera [Combinar funciones en clase](../combinar-funciones-en-clase/) o [Reemplazar función con comando](../reemplazar-función-con-comando/) para obtener un objeto cuyos campos puedan leer las consultas.

## Refactorización inversa

El catálogo de Fowler no tiene una inversa directa. Los movimientos más cercanos en la otra dirección son [Extraer variable](../extraer-variable/), que introduce una temporal con nombre para una expresión, e [Integrar función](../integrar-función/), que integra una consulta de vuelta en su llamador. Juntas deshacen esta refactorización cuando una consulta resulta no merecer su propio nombre.

## Patrones relacionados

- [Extraer función](../extraer-función/): la refactorización que esta suele desbloquear, y el mecanismo que usa en el paso 4.
- [Integrar variable](../integrar-variable/): el paso final, que quita la temporal en cuanto existe la consulta.
- [Extraer variable](../extraer-variable/): la dirección opuesta, nombrar una expresión de forma local cuando una consulta sería excesiva.
- [Reemplazar variable derivada con consulta](../reemplazar-variable-derivada-con-consulta/): la misma idea aplicada a los campos en lugar de a las locales, que quita estado mutable que duplica un cálculo.
- [Dividir variable](../dividir-variable/): el prerrequisito cuando una temporal se asigna para más de un propósito.
- [Función larga](../función-larga/): el olor de código que esta refactorización ayuda a curar.
- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): el principio que hace seguro llamar a las consultas tantas veces como quieras.
- [Reemplazar función con comando](../reemplazar-función-con-comando/): convierte las locales de una función en campos cuando no hay una clase donde puedan vivir las consultas.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 7, «Encapsulation», presenta Replace Temp with Query y su mecánica. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Temp with Query», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceTempWithQuery.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, incluida en el capítulo «Composing Methods».
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. Los patrones Composed Method y Explaining Temporary Variable enmarcan cuándo ayudan las temporales y cuándo estorban.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Una discusión sobre las variables locales, los campos y el compromiso entre calcular y guardar valores.
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. La fuente del principio de separación de comandos y consultas que mantiene las consultas sin efectos secundarios.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Compose Method se construye sobre quitar las temporales que bloquean la extracción.
- Wikipedia, «Referential transparency». <https://en.wikipedia.org/wiki/Referential_transparency>
- Wikipedia, «Code refactoring». <https://en.wikipedia.org/wiki/Code_refactoring>
