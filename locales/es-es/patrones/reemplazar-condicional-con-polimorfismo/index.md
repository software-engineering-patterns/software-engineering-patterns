---
title: Reemplazar condicional con polimorfismo
slug: reemplazar-condicional-con-polimorfismo
category: refactorings
kind: refactoring
summary: Mueve cada rama de una condicional que decide según un tipo a una clase propia, y deja que el despacho dinámico del lenguaje elija el comportamiento correcto.
aliases:
  - Replace Conditional with Polymorphism
tags:
  - refactoring
  - conditionals
  - polymorphism
  - object-oriented-design
related:
  - switches-repetidos
  - reemplazar-código-de-tipo-con-subclases
  - reemplazar-lógica-condicional-con-estrategia
  - introducir-caso-especial
  - estrategia
  - estado
  - descomponer-condicional
  - principio-abierto-cerrado
---
# Reemplazar condicional con polimorfismo

## Resumen

Reemplazar condicional con polimorfismo toma un `switch` o una cadena `if`/`else` que elige un comportamiento según el tipo de cosa que está viendo, y mueve cada rama a una clase (u objeto) que representa ese tipo. La condicional original se convierte en una sola llamada a un método, y el [despacho dinámico](https://en.wikipedia.org/wiki/Dynamic_dispatch) elige la rama por ti. Es una de las refactorizaciones del capítulo «Simplifying Conditional Logic» de *Refactoring* de Martin Fowler, y es la cura clásica para la misma verificación de tipo repetida en muchos lugares.

## Motivación

Un solo `switch` sobre un tipo rara vez es un problema. Lo lees una vez, ves cada caso y sigues adelante. El problema empieza cuando el mismo switch aparece tres, cinco, diez veces a lo largo de un código: uno para calcular un precio, uno para decidir un límite, uno para mostrar una etiqueta, uno para elegir una cola de soporte. Cada switch codifica una rebanada de lo que significa ser un «plan pro» o un «envío de carga», y ese conocimiento está disperso. Añadir un tipo nuevo significa cazar cada switch, y el que se te pase se convierte en un bug en producción. Fowler nombra este olor [Switches repetidos](../switches-repetidos/), y es una forma específica y dolorosa de la [Cirugía de escopeta](../cirugía-de-escopeta/).

El [polimorfismo](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) le da la vuelta a eso. En lugar de muchas funciones que conocen cada una todos los tipos, obtienes una clase por tipo que sabe todo de sí misma. Añadir un tipo significa añadir una clase. Cambiar cómo se comporta un tipo significa editar un archivo. Este es el [Principio abierto-cerrado](../principio-abierto-cerrado/) a la escala de una sola refactorización: el conjunto de tipos queda abierto a la extensión mientras el código que llama queda cerrado.

Fowler también señala un segundo uso, más discreto. A veces tienes un comportamiento base con variaciones: la mayoría de los casos hacen lo mismo, y unos cuantos hacen algo especial. Pon el comportamiento común en una superclase y deja que las subclases sobrescriban solo lo que difiere. La condicional que antes decía «si es uno de estos casos especiales, haz esto en su lugar» desaparece en las sobrescrituras.

Señales de que esta refactorización va a valer la pena:

- El mismo `switch (x.type)` o la misma cadena `if (x.kind === ...)` aparece en más de una función.
- Cada rama mide varias líneas, así que la condicional esconde la lógica real.
- Llegan tipos nuevos con regularidad, y cada adición toca muchos archivos.
- Las pruebas de un tipo se siguen rompiendo cuando alguien edita la rama de otro.

## Mecánica

Los pasos de Fowler, adaptados a TypeScript. Ejecuta las pruebas después de cada paso.

1. **Asegúrate de que haya algo en qué colgar el comportamiento.** Si el tipo es un campo de cadena o de enum en un registro simple, crea primero una clase por tipo, normalmente con [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/). Si el registro se comparte mucho y no se puede convertir en una clase, envuélvelo en una clase nueva.
2. **Crea una fábrica que devuelva la instancia correcta para cada tipo.** Este es el único lugar que todavía hace switch sobre el tipo. [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/) describe el movimiento.
3. **Cambia el código que llama para que pase por la fábrica.** Los llamadores ahora tienen una instancia de la clase correcta, aunque todas las clases todavía tengan el mismo comportamiento.
4. **Mueve la función que contiene la condicional a la clase base.** Si la condicional es solo parte de una función más grande, usa primero [Extraer función](../extraer-función/) para que la condicional quede sola.
5. **Elige una subclase y sobrescribe el método con una copia de la rama de esa subclase.** Ajusta el cuerpo para que use `this` en lugar del campo de tipo. Ejecuta las pruebas.
6. **Repite con cada rama.** Después de cada una, puedes dejar la rama en el método base como código muerto hasta el final, o reemplazarla con un throw para detectar cualquier despacho que se te haya pasado.
7. **Deja el caso predeterminado en la clase base, o haz el método abstracto.** Si ahora cada tipo sobrescribe el método, decláralo `abstract` para que el compilador obligue a los tipos futuros a implementarlo.
8. **Repite con cada función que hacía switch sobre el mismo tipo.** Cada una se convierte en un método de la jerarquía.

Cuando la condicional describe un comportamiento base con unas cuantas excepciones, los pasos son los mismos, pero la clase base conserva la lógica común y solo las excepciones reciben sobrescrituras.

## Ejemplo

Un producto de software como servicio tiene tres planes de suscripción. El plan es una cadena en el registro de suscripción, y tres módulos distintos hacen switch sobre él.

```typescript
type PlanCode = "free" | "pro" | "enterprise";

interface Subscription {
  accountId: string;
  plan: PlanCode;
  seats: number;
  annual: boolean;
  negotiatedSeatPriceCents?: number;
}

export function monthlyChargeCents(sub: Subscription): number {
  switch (sub.plan) {
    case "free":
      return 0;
    case "pro": {
      const perSeat = sub.annual ? 1_000 : 1_200;
      return perSeat * sub.seats;
    }
    case "enterprise": {
      const perSeat = sub.negotiatedSeatPriceCents ?? 2_500;
      return Math.max(perSeat * sub.seats, 50_000);
    }
  }
}

export function seatLimit(sub: Subscription): number {
  switch (sub.plan) {
    case "free":
      return 3;
    case "pro":
      return 100;
    case "enterprise":
      return Number.POSITIVE_INFINITY;
  }
}

export function supportResponseHours(sub: Subscription): number {
  if (sub.plan === "enterprise") return 1;
  if (sub.plan === "pro") return 24;
  return 72;
}
```

El equipo de facturación es dueño de `monthlyChargeCents`, el equipo de producto es dueño de `seatLimit`, y soporte es dueño de `supportResponseHours`. Cuando la empresa añada un plan «team», los tres equipos tienen que acordarse de cambiar su código. Alguien no se va a acordar.

**Pasos 1 y 2: clases y una fábrica.** Envuelve el registro en una clase por plan, con una fábrica que hace el único switch restante.

```typescript
abstract class Plan {
  constructor(protected readonly sub: Subscription) {}

  abstract monthlyChargeCents(): number;
  abstract seatLimit(): number;

  supportResponseHours(): number {
    return 72;
  }

  canAddSeat(): boolean {
    return this.sub.seats < this.seatLimit();
  }
}

export function planFor(sub: Subscription): Plan {
  switch (sub.plan) {
    case "free":
      return new FreePlan(sub);
    case "pro":
      return new ProPlan(sub);
    case "enterprise":
      return new EnterprisePlan(sub);
  }
}
```

**Pasos 5 a 7: mueve cada rama a su clase.** El plan gratuito conserva la respuesta de soporte predeterminada; los demás la sobrescriben.

```typescript
class FreePlan extends Plan {
  monthlyChargeCents(): number {
    return 0;
  }
  seatLimit(): number {
    return 3;
  }
}

class ProPlan extends Plan {
  private static readonly MONTHLY_SEAT_CENTS = 1_200;
  private static readonly ANNUAL_SEAT_CENTS = 1_000;

  monthlyChargeCents(): number {
    const perSeat = this.sub.annual ? ProPlan.ANNUAL_SEAT_CENTS : ProPlan.MONTHLY_SEAT_CENTS;
    return perSeat * this.sub.seats;
  }
  seatLimit(): number {
    return 100;
  }
  override supportResponseHours(): number {
    return 24;
  }
}

class EnterprisePlan extends Plan {
  private static readonly LIST_SEAT_CENTS = 2_500;
  private static readonly MINIMUM_CENTS = 50_000;

  monthlyChargeCents(): number {
    const perSeat = this.sub.negotiatedSeatPriceCents ?? EnterprisePlan.LIST_SEAT_CENTS;
    return Math.max(perSeat * this.sub.seats, EnterprisePlan.MINIMUM_CENTS);
  }
  seatLimit(): number {
    return Number.POSITIVE_INFINITY;
  }
  override supportResponseHours(): number {
    return 1;
  }
}
```

**Después.** Los llamadores le preguntan al plan, y nunca vuelven a ver el código del plan.

```typescript
const sub: Subscription = { accountId: "acct_481", plan: "pro", seats: 12, annual: true };
const plan = planFor(sub);

console.log(plan.monthlyChargeCents()); // 12000
console.log(plan.canAddSeat()); // true
console.log(plan.supportResponseHours()); // 24
```

Añadir un plan «team» ahora significa una clase nueva y un caso nuevo en `planFor`. Como `monthlyChargeCents` y `seatLimit` son `abstract`, el compilador de TypeScript se niega a compilar hasta que la clase nueva los implemente. Como `supportResponseHours` tiene un valor predeterminado, el plan team recibe soporte de 72 horas a menos que alguien decida otra cosa, lo que es una decisión de producto que ahora puedes ver en un solo lugar. Fíjate también en que `canAddSeat` vive en la clase base y funciona para cada plan; el comportamiento que antes necesitaba su propio switch a menudo se puede expresar en términos de los métodos polimórficos.

### La alternativa de TypeScript: uniones exhaustivas

TypeScript te da una alternativa fuerte que los lenguajes orientados a objetos clásicos no tenían. Con una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) y el modo `strict`, un `switch` al que le falta un caso no compila cuando la función tiene que devolver un valor, y una verificación con `never` lo hace explícito:

```typescript
function assertNever(value: never): never {
  throw new Error(`Unhandled plan: ${JSON.stringify(value)}`);
}

export function seatLimitOf(sub: Subscription): number {
  switch (sub.plan) {
    case "free": return 3;
    case "pro": return 100;
    case "enterprise": return Number.POSITIVE_INFINITY;
    default: return assertNever(sub.plan);
  }
}
```

Esto quita el peor riesgo de los switches repetidos (el caso que se pasa) sin introducir clases. La elección entre los dos es el [problema de la expresión](https://en.wikipedia.org/wiki/Expression_problem) en miniatura. Las clases hacen barato añadir un tipo nuevo y caro añadir una operación nueva, porque cada clase necesita el método nuevo. Los switches exhaustivos hacen barato añadir una operación y caro añadir un tipo. Si tus planes cambian a menudo y tus operaciones son estables, gana el polimorfismo. Si el conjunto de tipos es fijo y siguen llegando operaciones nuevas (informes, exportaciones, migraciones), una unión con switches exhaustivos suele ser mejor, y el patrón [Visitante](../visitante/) es la forma orientada a objetos de obtener la misma propiedad.

## Cuándo usarlo

- **Cuando el mismo switch de tipo aparece en varias funciones.** Una clase por tipo reúne el conocimiento disperso en un solo lugar. Este es el caso central.
- **Cuando se añaden tipos nuevos con más frecuencia que operaciones nuevas.** Cada tipo nuevo se convierte en una clase nueva en lugar de ediciones a cada switch.
- **Cuando la mayoría de los tipos comparten comportamiento y unos cuantos difieren.** Una clase base con sobrescrituras expresa «lo de siempre, excepto en estos» con más claridad que una condicional llena de casos especiales.
- **Cuando las ramas son largas y cargan sus propios datos.** Los precios enterprise necesitan un precio negociado y un mínimo; los precios gratuitos no necesitan nada. Las clases dejan que cada tipo guarde exactamente el estado que necesita.
- **Cuando el comportamiento debería cambiar en tiempo de ejecución conforme cambia el estado.** Entonces los objetos se convierten en estados y la refactorización te lleva al patrón [Estado](../estado/).

## Cuándo no usarlo

- **Cuando hay una sola condicional en un solo lugar.** Un switch que aparece una vez ya es la expresión más directa de la regla. Una jerarquía de clases para él es [Generalidad especulativa](../generalidad-especulativa/).
- **Cuando la condicional trata de valores, no de tipos.** `if (total > 5_000)` es una regla de negocio, no un tipo. El polimorfismo no ayuda; [Descomponer condicional](../descomponer-condicional/) o [Consolidar expresión condicional](../consolidar-expresión-condicional/) sí.
- **Cuando el conjunto de tipos es cerrado y las operaciones se multiplican.** Una unión discriminada con switches exhaustivos, como la de arriba, mantiene cada operación en una sola función legible y el compilador sigue detectando los casos que faltan.
- **Cuando los datos vienen de fronteras de serialización.** Los registros analizados desde JSON o desde una base de datos son objetos simples. Envolverlos en clases en cada frontera cuesta esfuerzo; un tipo unión y funciones puras pueden encajar mejor con tu arquitectura.
- **Cuando los «tipos» solo difieren en un valor pequeño.** Si la única diferencia entre los planes es un número, pon el número en una tabla de búsqueda o en la configuración. Una clase por fila de una tabla es excesivo.
- **Cuando necesitarías despacho múltiple.** Si el comportamiento depende de los tipos de dos objetos a la vez (tipo de envío y empresa de mensajería, por ejemplo), el polimorfismo de despacho simple resulta incómodo. Considera una tabla, un [Visitante](../visitante/), o conserva la condicional.

## Refactorización inversa

No hay una sola inversa con nombre en el catálogo de Fowler, pero puedes recorrer el mismo camino al revés. [Eliminar subclase](../eliminar-subclase/) integra las subclases de vuelta en un campo de tipo cuando ya no cargan suficiente comportamiento para justificarse, y [Colapsar jerarquía](../colapsar-jerarquía/) fusiona una subclase con su padre. Después de eso, el comportamiento vuelve a vivir en condicionales. Es el movimiento correcto cuando una jerarquía se redujo a clases que sobrescriben cada una un método trivial.

## Patrones relacionados

- [Switches repetidos](../switches-repetidos/): el olor de código que esta refactorización trata más directamente.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): normalmente el primer paso, que crea las clases a las que se mueven las ramas.
- [Reemplazar lógica condicional con estrategia](../reemplazar-lógica-condicional-con-estrategia/): la variante de Joshua Kerievsky que mueve las ramas a objetos estrategia separados que guarda la clase original en lugar de crear subclases de ella. Prefiérela cuando la clase anfitriona ya tiene una jerarquía o cuando el comportamiento debería poder intercambiarse en tiempo de ejecución.
- [Estrategia](../estrategia/): el patrón de diseño al que llegas cuando el comportamiento que varía vive en un delegado.
- [Estado](../estado/): el patrón de diseño al que llegas cuando el tipo cambia a lo largo de la vida de un objeto.
- [Introducir caso especial](../introducir-caso-especial/): una aplicación centrada de la misma idea a un tipo en particular, normalmente «faltante» o «desconocido».
- [Descomponer condicional](../descomponer-condicional/): la herramienta correcta cuando la condicional prueba valores en lugar de tipos.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el principio que esta refactorización pone en práctica.
- [Visitante](../visitante/): la alternativa cuando las operaciones cambian con más frecuencia que los tipos.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 10, «Simplifying Conditional Logic», presenta Replace Conditional with Polymorphism con su mecánica completa. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Conditional with Polymorphism», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original con el mismo nombre.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Cubre Replace Conditional Logic with Strategy y Replace State-Altering Conditionals with State.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Los patrones Strategy, State y Visitor.
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. La fuente del principio abierto-cerrado y un argumento extenso a favor del enlace dinámico sobre el análisis de casos por tipo.
- Philip Wadler, «The Expression Problem», mensaje a la lista de correo Java Genericity, 1998. Nombra el compromiso entre añadir tipos y añadir operaciones.
- Manual de TypeScript, «Narrowing», incluidas las uniones discriminadas y la verificación de exhaustividad con `never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, «Polymorphism (computer science)». <https://en.wikipedia.org/wiki/Polymorphism_(computer_science)>
