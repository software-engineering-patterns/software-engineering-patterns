---
title: Reemplazar primitivo con objeto
slug: reemplazar-primitivo-con-objeto
category: refactorings
kind: refactoring
summary: Envuelve un valor primitivo que tiene significado en el dominio, como una prioridad, una dirección de correo o un importe, en una clase pequeña propia para que las reglas y el comportamiento de ese valor tengan un solo hogar.
aliases:
  - Reemplazar valor de datos con objeto
  - Reemplazar código de tipo con clase
  - Replace Primitive with Object
  - Replace Data Value with Object
  - Replace Type Code with Class
tags:
  - refactoring
  - encapsulation
  - value-objects
  - domain-modeling
related:
  - obsesión-por-los-primitivos
  - objeto-de-valor
  - cambiar-referencia-a-valor
  - cambiar-valor-a-referencia
  - reemplazar-código-de-tipo-con-subclases
  - introducir-objeto-parámetro
  - encapsular-variable
  - tipo-con-marca
---
# Reemplazar primitivo con objeto

## Resumen

Reemplazar primitivo con objeto toma un valor que el código guarda como una cadena o un número suelto, como la prioridad de un ticket, un número de teléfono o una temperatura, y lo envuelve en una clase pequeña. La clase pasa a ser el único lugar donde el valor se valida, se compara, se formatea y se convierte. Es la cura estándar para la [Obsesión por los primitivos](../obsesión-por-los-primitivos/), y la forma habitual en que un código desarrolla sus primeros [objetos de valor](https://en.wikipedia.org/wiki/Value_object). En la primera edición de *Refactoring* de Martin Fowler, el mismo movimiento aparecía como dos entradas, Replace Data Value with Object y Replace Type Code with Class; la segunda edición las fusionó con este nombre.

## Motivación

Al principio de un proyecto, un primitivo suele ser la elección honesta. Un ticket de soporte tiene una prioridad, y la prioridad es una cadena: `"low"`, `"normal"`, `"high"`, `"urgent"`. Un cliente tiene un número de teléfono, y el número de teléfono es una cadena. Nadie quiere una clase para algo tan simple.

Después el código crece. Alguien necesita ordenar los tickets por prioridad, así que aparece un auxiliar que mapea cadenas a números. Alguien más necesita «¿esto es al menos high?», y escribe un segundo mapeo, un poco distinto, en el módulo de escalado. La página de informes muestra las prioridades con mayúscula inicial, la plantilla de correo las muestra en mayúsculas, y la API rechaza los valores desconocidos en un endpoint pero no en otro. Cada pieza de lógica sobre las prioridades vive junto a quien la necesitó, y nada vive con la prioridad misma.

A esto se refiere Fowler cuando dice que los valores simples rara vez se quedan simples. Los datos empiezan como un primitivo porque es todo lo que necesitan ser. Con el tiempo atraen comportamiento, y ese comportamiento se dispersa, porque una cadena no tiene dónde ponerlo. Los síntomas son conocidos:

- La misma validación o el mismo análisis aparece en varios lugares, cada uno un poco distinto ([Código duplicado](../código-duplicado/)).
- Las funciones reciben tres cadenas seguidas, y nada impide que un llamador las pase en el orden equivocado.
- Las comparaciones sobre el valor usan números mágicos o tablas de búsqueda definidas lejos de donde se crea el valor.
- Corregir un bug en el formato del valor requiere tocar muchos archivos ([Cirugía de escopeta](../cirugía-de-escopeta/)).

Envolver el primitivo en una clase le da un hogar al comportamiento. En cuanto existe la clase, notas comportamiento nuevo que pertenece ahí, y moverlo es barato. Fowler la describe como una de las refactorizaciones más valiosas del repertorio justo porque la ganancia se acumula: la primera versión de la clase quizá solo guarde el valor y un `toString`, pero se convierte en el lugar obvio para la siguiente regla.

Hay un segundo beneficio, más silencioso: el sistema de tipos empieza a trabajar para ti. En TypeScript, un parámetro `string` acepta cualquier cadena. Un parámetro `Priority` acepta solo una prioridad, así que una llamada que pasa un ID de cliente donde se esperaba una prioridad deja de compilar. Es el mismo objetivo que persigue un [Tipo con marca](../tipo-con-marca/) con menos maquinaria en tiempo de ejecución; esta refactorización va más allá al darle al valor comportamiento además de identidad.

## Mecánica

1. **Encapsula el campo si todavía no lo está.** Aplica [Encapsular variable](../encapsular-variable/) para que todas las lecturas y escrituras del primitivo pasen por accesores. Eso te da un solo lugar para cambiar la representación.
2. **Crea una clase de valor simple para los datos.** Su constructor recibe el primitivo existente y lo guarda. Dale un getter que devuelva el primitivo. Valida en el constructor si el dominio tiene reglas, pero al principio mantén los valores aceptados iguales que hoy para que nada se rompa.
3. **Ejecuta las verificaciones estáticas.** En TypeScript, compila con `strict` activado.
4. **Cambia el setter para que cree una instancia de la clase nueva** y la guarde en el campo, y después cambia el tipo declarado del campo.
5. **Cambia el getter para que devuelva el primitivo** desenvolviendo el objeto nuevo (`this._priority.value`). Los llamadores todavía ven el primitivo, así que todavía no cambia nada fuera de la clase.
6. **Prueba.**
7. **Considera renombrar los accesores** con [Cambiar declaración de función](../cambiar-declaración-de-función/) para que quede claro que el getter antiguo es el del primitivo (`priorityString`) y que un getter nuevo devuelve el objeto.
8. **Mueve el comportamiento a la clase nueva una pieza a la vez.** Cada comparación, función de formato o regla de validación que los llamadores aplicaban al primitivo se convierte en un método de la clase. Usa [Mover función](../mover-función/) y ejecuta las pruebas después de cada movimiento.
9. **Decide si la clase es un valor o una referencia.** Casi siempre debería ser un valor inmutable con igualdad basada en su contenido; ver [Cambiar referencia a valor](../cambiar-referencia-a-valor/). Si muchos objetos tienen que compartir y actualizar una sola instancia, lo que quieres es [Cambiar valor a referencia](../cambiar-valor-a-referencia/).

Los pasos 4 y 5 son el truco que mantiene esto seguro en un código grande: la clase aparece primero internamente, y los llamadores se trasladan poco a poco. Nunca necesitas un cambio de golpe.

## Ejemplo

Una aplicación de mesa de ayuda guarda la prioridad de los tickets como una cadena. Este es el código antes de la refactorización, incluidos dos de los lugares que interpretan la cadena.

```typescript
// tickets.ts
export class Ticket {
  constructor(
    readonly id: string,
    readonly subject: string,
    private _priority: string,
  ) {}

  get priority(): string {
    return this._priority;
  }

  set priority(value: string) {
    this._priority = value;
  }
}

// escalation.ts
const RANK: Record<string, number> = { low: 0, normal: 1, high: 2, urgent: 3 };

export function needsPager(ticket: Ticket): boolean {
  return (RANK[ticket.priority] ?? 0) >= 2;
}

// queue.ts
export function sortForAgents(tickets: Ticket[]): Ticket[] {
  const order = ["urgent", "high", "normal", "low"];
  return [...tickets].sort(
    (a, b) => order.indexOf(a.priority) - order.indexOf(b.priority),
  );
}
```

Hay dos clasificaciones separadas de los mismos cuatro valores, y una cadena desconocida como `"hgih"` se clasifica en silencio como low en un lugar y se ordena primero en el otro (`indexOf` devuelve -1). Nada valida la entrada.

**Pasos 1 y 2: crea la clase de valor.** Guarda la cadena, la valida y es inmutable.

```typescript
// priority.ts
const LEVELS = ["low", "normal", "high", "urgent"] as const;
export type PriorityName = (typeof LEVELS)[number];

export class Priority {
  readonly #index: number;

  constructor(value: string) {
    const index = LEVELS.indexOf(value as PriorityName);
    if (index < 0) {
      throw new RangeError(`Unknown priority: "${value}"`);
    }
    this.#index = index;
  }

  get value(): PriorityName {
    return LEVELS[this.#index];
  }

  toString(): string {
    return this.value;
  }
}
```

**Pasos 4 y 5: usa la clase dentro de Ticket, y mantén igual el exterior.** El getter todavía devuelve una cadena, así que `escalation.ts` y `queue.ts` compilan y se comportan como antes, excepto que ahora las prioridades inválidas se rechazan en la puerta.

```typescript
export class Ticket {
  #priority: Priority;

  constructor(
    readonly id: string,
    readonly subject: string,
    priority: string,
  ) {
    this.#priority = new Priority(priority);
  }

  get priorityString(): string {
    return this.#priority.value;
  }

  get priority(): Priority {
    return this.#priority;
  }

  set priority(value: Priority) {
    this.#priority = value;
  }
}
```

Aquí el paso 7 ya ocurrió: `priorityString` es la vista antigua como cadena y `priority` ahora devuelve el objeto. En un código real harías primero el renombramiento, actualizarías los llamadores del getter de cadena con la herramienta de renombrar de tu editor, y después añadirías el getter del objeto.

**Paso 8: mueve el comportamiento dentro.** La lógica de clasificación que vivía en dos módulos se convierte en métodos de `Priority`. Como `LEVELS` está ordenado, el índice es el rango.

```typescript
export class Priority {
  // ...constructor, value, and toString as before

  static readonly URGENT = new Priority("urgent");
  static readonly HIGH = new Priority("high");

  equals(other: Priority): boolean {
    return this.#index === other.#index;
  }

  higherThan(other: Priority): boolean {
    return this.#index > other.#index;
  }

  atLeast(other: Priority): boolean {
    return this.#index >= other.#index;
  }

  static compareDescending(a: Priority, b: Priority): number {
    return b.#index - a.#index;
  }
}
```

**Después.** Los llamadores ahora se leen como las reglas de negocio que implementan, y hay una sola clasificación.

```typescript
// escalation.ts
export function needsPager(ticket: Ticket): boolean {
  return ticket.priority.atLeast(Priority.HIGH);
}

// queue.ts
export function sortForAgents(tickets: Ticket[]): Ticket[] {
  return [...tickets].sort((a, b) =>
    Priority.compareDescending(a.priority, b.priority),
  );
}

// usage
const tickets = [
  new Ticket("T-101", "Password reset", "low"),
  new Ticket("T-102", "Checkout returns 500", "urgent"),
  new Ticket("T-103", "Invoice PDF misaligned", "normal"),
];

for (const t of sortForAgents(tickets)) {
  console.log(t.id, t.priority.toString(), needsPager(t));
}
// T-102 urgent true
// T-103 normal false
// T-101 low false

new Ticket("T-104", "Typo", "hgih"); // throws RangeError: Unknown priority: "hgih"
```

Fíjate en lo que la clase no necesitó: ningún framework, ninguna herencia, ningún setter. Son unas cuantas líneas de código que convierten una cadena suelta en un concepto con reglas. El siguiente requisito, digamos «los tickets urgentes con más de una hora de antigüedad le avisan a la persona líder de guardia», tiene un lugar obvio para su primera mitad.

Una nota sobre la igualdad en JavaScript: dos instancias de `Priority` creadas a partir de `"high"` son objetos distintos, así que `===` compara referencias y devuelve `false`. Por eso la clase tiene un método `equals`, y por eso el código que antes comparaba cadenas con `===` se tiene que actualizar como parte del paso 8. Si quieres que `===` siga funcionando, guarda en caché una instancia por nivel (un pequeño [Peso ligero](../peso-ligero/)) y haz privado el constructor detrás de una fábrica `Priority.of(name)`.

## Cuándo usarlo

- **Cuando el mismo análisis, validación o formato de un valor aparece en más de un lugar.** La clase le da a esa lógica un solo hogar y quita los duplicados.
- **Cuando un primitivo tiene reglas que el tipo no expresa.** Una dirección de correo no es cualquier cadena, un porcentaje no es cualquier número, una cantidad no puede ser negativa. Un constructor que impone la regla hace irrepresentables los estados inválidos después de la construcción.
- **Cuando varios valores del mismo tipo primitivo viajan juntos y son fáciles de intercambiar.** Las funciones que reciben `(customerId: string, orderId: string, sku: string)` son un accidente esperando a ocurrir. Las clases distintas (o al menos los tipos distintos) hacen que el compilador detecte los argumentos intercambiados.
- **Cuando un número lleva una unidad.** Los importes con una moneda, las duraciones, las distancias y los pesos pertenecen a objetos para que no puedas sumar metros con pies. Los patrones [Dinero](../dinero/) y Quantity de Fowler son los ejemplos clásicos.
- **Cuando un código de tipo dirige el comportamiento en unos cuantos lugares.** Envolver el código en una clase es el primer paso; si el comportamiento crece hasta convertirse en sentencias `switch`, sigue con [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/) o [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/).

## Cuándo no usarlo

- **Cuando el valor de verdad no tiene comportamiento ni reglas.** Una nota de texto libre en un pedido es una cadena. Envolverla añade una clase y una conversión sin nada que mostrar a cambio, lo que deriva hacia la [Generalidad especulativa](../generalidad-especulativa/).
- **Cuando basta un alias de tipo o una unión.** Si todo lo que necesitas es restringir una cadena a un conjunto fijo y la lógica a su alrededor es trivial, `type PriorityName = "low" | "normal" | "high" | "urgent"` da seguridad en tiempo de compilación sin coste en tiempo de ejecución. Recurre a una clase cuando aparezca comportamiento.
- **En las fronteras de serialización.** El JSON, las filas de base de datos y los payloads de mensajes llevan primitivos. Convierte al objeto cuando los datos entran a tu código de dominio y de vuelta cuando salen, en lugar de intentar empujar clases de valor a través de cada DTO. Ver [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/).
- **En bucles muy calientes sobre arrays grandes.** Millones de objetos diminutos cuestan tiempo de asignación de memoria y de recolección de basura en los motores de JavaScript. Conserva arrays tipados o primitivos en el núcleo numérico y envuelve los valores en sus bordes. Mide antes de decidir.
- **Cuando el equipo no puede actualizar a los llamadores.** Si el primitivo es parte de la API de una biblioteca publicada, cambiar su tipo es un cambio incompatible. Introduce el objeto internamente y conserva el primitivo en la frontera hasta una versión mayor.

## Refactorización inversa

No hay una inversa con nombre en el catálogo de Fowler. Cuando una clase envoltorio resulta no tener comportamiento después de todo, [Integrar clase](../integrar-clase/) la integra de vuelta en su dueño, y el campo vuelve a ser un primitivo. Eso es raro en la práctica; las clases de valor tienden a atraer comportamiento en lugar de perderlo.

## Patrones relacionados

- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): el olor de código que trata esta refactorización.
- [Objeto de valor](../objeto-de-valor/): el patrón de diseño en el que suele convertirse la clase nueva, inmutable y comparada por valor.
- [Cambiar referencia a valor](../cambiar-referencia-a-valor/): la continuación que hace inmutable la clase nueva con igualdad por valor.
- [Cambiar valor a referencia](../cambiar-valor-a-referencia/): la elección opuesta, cuando se requiere una sola instancia compartida y actualizable.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): el siguiente paso cuando un código de tipo envuelto empieza a seleccionar comportamiento distinto.
- [Introducir objeto parámetro](../introducir-objeto-parámetro/): la refactorización hermana para varios primitivos que siempre viajan juntos ([Grupos de datos](../grupos-de-datos/)).
- [Tipo con marca](../tipo-con-marca/): una alternativa de TypeScript, solo en tiempo de compilación, que distingue los valores sin envolverlos.
- [Dinero](../dinero/): la aplicación específica más conocida, un importe emparejado con su moneda.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 7, «Encapsulation», presenta Replace Primitive with Object. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Primitive with Object», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. Las entradas originales de Replace Data Value with Object y Replace Type Code with Class.
- Martin Fowler, «ValueObject», martinfowler.com. Por qué vale la pena tener objetos pequeños e inmutables comparados por valor. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo 5 presenta los objetos de valor como un bloque de construcción del modelo de dominio.
- Martin Fowler, *Analysis Patterns: Reusable Object Models*, Addison-Wesley, 1996. Los patrones Quantity y Range son argumentos pioneros y detallados a favor de envolver los números con sus unidades.
- Ward Cunningham, «The CHECKS Pattern Language of Information Integrity», en *Pattern Languages of Program Design*, Addison-Wesley, 1995. Presenta Whole Value, la idea de que las cantidades del dominio merecen sus propios tipos.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Ejercicios sobre la obsesión por los primitivos y las refactorizaciones que la curan.
- Wikipedia, «Value object». <https://en.wikipedia.org/wiki/Value_object>
