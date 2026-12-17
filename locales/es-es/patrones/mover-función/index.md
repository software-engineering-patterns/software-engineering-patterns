---
title: Mover función
slug: mover-función
category: refactorings
kind: refactoring
summary: Mueve una función del módulo o clase donde vive al que tiene los datos y colaboradores que más usa, para que el código relacionado esté junto.
aliases:
  - Mover método
  - Move Function
  - Move Method
tags:
  - refactoring
  - modularity
  - cohesion
  - coupling
related:
  - mover-campo
  - envidia-de-funcionalidad
  - extraer-función
  - integrar-función
  - cambiar-declaración-de-función
  - experto-en-información
  - cirugía-de-escopeta
  - subir-método
---
# Mover función

## Resumen

Mover función reubica una función de su hogar actual (una clase, un módulo o una función que la contiene) a uno mejor: normalmente el lugar cuyos datos más lee y de cuyos conceptos habla. Los llamadores se redirigen a la nueva ubicación, a menudo a través de una función que delega en el lugar antiguo y que vive poco tiempo. En la primera edición de *Refactoring* de Martin Fowler se llamaba Move Method; la segunda edición amplió el nombre porque el mismo movimiento aplica a las funciones de nivel superior en los módulos y a las funciones anidadas, no solo a los métodos.

## También conocido como

Mover método (Move Method).

## Motivación

El corazón del buen diseño modular es que las cosas que cambian juntas vivan juntas. Fowler lo plantea en términos de contextos: una función está en un contexto (una clase, un módulo, un ámbito), y lo más importante de ese contexto es qué otros elementos le deja ver a la función sin esfuerzo. Cuando una función se mete constantemente en otro contexto para obtener sus datos, está en el hogar equivocado. Moverla eleva la [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) de los dos lugares y reduce el [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) entre ellos.

Señales típicas:

- **[Envidia de funcionalidad](../envidia-de-funcionalidad/).** Una función de una clase lee sobre todo campos de otra. La cura habitual es mover la función (o la parte envidiosa, después de [Extraer función](../extraer-función/)) a los datos que envidia.
- **La misma función se necesita en un lugar nuevo.** Un cálculo vive dentro de una clase de servicio, y ahora una segunda funcionalidad lo necesita sin ese servicio. Copiarlo crearía [Código duplicado](../código-duplicado/); moverlo al concepto compartido lo pone a disposición de los dos.
- **[Cirugía de escopeta](../cirugía-de-escopeta/).** Un cambio de negocio obliga a editar muchos lugares. Mover juntas las funciones relacionadas convierte el siguiente cambio de ese tipo en una sola edición.
- **Un helper anidado le quedó grande a su padre.** Una función definida dentro de otra función ahora tiene valor por sí sola. Moverla al nivel superior del módulo te deja probarla y reutilizarla.
- **Mejoró tu entendimiento del dominio.** La primera ubicación fue una suposición. En cuanto sabes qué conceptos son de verdad dueños de qué reglas, mueves las funciones para que coincidan. Este es el principio [Experto en información](../experto-en-información/) de GRASP de Craig Larman: asigna una responsabilidad al elemento que tiene la información necesaria para cumplirla.

Mover función a menudo es la segunda mitad de un movimiento de dos pasos. Extraes un fragmento a su propia función, notas que solo habla de otro objeto, y después lo mueves ahí. También se combina con frecuencia con [Mover campo](../mover-campo/): mover datos y las funciones que usan esos datos normalmente van juntos, y la pregunta de qué mover primero se contesta según qué movimiento facilita el siguiente.

Decidir dónde pertenece una función suele ser más difícil que moverla. Fowler sugiere ver qué llama la función, qué la llama a ella y qué datos usa. Si la respuesta sigue sin estar clara, quizá no importe mucho, y puedes dejarla donde está hasta que un cambio posterior haga obvio el hogar correcto. Como las buenas herramientas hacen baratos los movimientos, el coste de una mala elección inicial es bajo, siempre que estés dispuesto a volver a mover las cosas.

## Mecánica

1. **Examina lo que la función usa en su contexto actual.** Lista cada campo, función hermana e import del que depende. Si algunos de esos helpers también deberían moverse, considera moverlos primero, empezando por los que tienen menos dependencias propias. Cuando varias funciones van juntas, también las puedes mover como grupo.
2. **Revisa el polimorfismo.** Si la función es un método que sobrescribe un método de la superclase o que se sobrescribe en subclases, cada variante se tiene que mover, o el movimiento tiene que conservar el despacho. Este es el caso donde un movimiento simple no es simple.
3. **Copia la función al contexto destino.** Ajústala para que encaje: las referencias a los campos del origen se convierten en parámetros, o las referencias al propio objeto de origen se convierten en un parámetro. Las referencias a los datos del destino se convierten en simples accesos con `this`. Renómbrala si el hogar nuevo sugiere un mejor nombre.
4. **Haz análisis estático.** En TypeScript, ejecuta el compilador con `strict` activado. Cualquier cosa que la función movida todavía busque en su hogar antiguo aparece como error de tipos.
5. **Averigua cómo llega el origen al destino.** Normalmente el origen ya guarda una referencia (un campo, un parámetro, una propiedad de un argumento). Si no, quizá tengas que pasarle una o crearla.
6. **Convierte la función de origen en una función que delega.** Su cuerpo se convierte en una sola llamada a la nueva ubicación. Ejecuta las pruebas.
7. **Considera aplicar [Integrar función](../integrar-función/) a la función de origen.** Si la función que delega no añade nada, intégrala para que los llamadores llamen directamente al destino. Cuando el origen es parte de una interfaz publicada que no puedes cambiar en un solo paso, conserva el delegado, márcalo como obsoleto y quítalo después.

La mayoría de los editores que entienden TypeScript pueden mover una función de nivel superior a otro archivo y corregir los imports automáticamente. Mover un método entre clases todavía es en gran parte manual, así que mantén los pasos pequeños y ejecuta las pruebas después de cada uno.

## Ejemplo

Una tienda en línea calcula las fechas estimadas de entrega en su servicio de pedidos. La función se escribió ahí porque ahí vivía el primer llamador.

```typescript
type CarrierCode = "UPS" | "DHL" | "LOCAL";

interface Carrier {
  code: CarrierCode;
  transitDays: number;
  cutoffHourUtc: number;
  deliversOnSaturday: boolean;
}

interface Order {
  id: string;
  paidAt: Date;
  carrier: Carrier;
}

export class OrderService {
  constructor(private readonly holidays: ReadonlySet<string>) {}

  estimateDelivery(order: Order): Date {
    const carrier = order.carrier;
    const date = new Date(order.paidAt);
    if (date.getUTCHours() >= carrier.cutoffHourUtc) {
      date.setUTCDate(date.getUTCDate() + 1);
    }
    let remaining = carrier.transitDays;
    while (remaining > 0) {
      date.setUTCDate(date.getUTCDate() + 1);
      const weekday = date.getUTCDay();
      if (weekday === 0 || this.holidays.has(date.toISOString().slice(0, 10))) continue;
      if (weekday === 6 && !carrier.deliversOnSaturday) continue;
      remaining--;
    }
    return date;
  }

  confirmationMessage(order: Order): string {
    return `Order ${order.id} should arrive by ${this.estimateDelivery(order).toDateString()}`;
  }
}
```

Lee `estimateDelivery` y cuenta las referencias: `carrier` aparece cinco veces, `order` solo para obtener `paidAt` y la empresa de mensajería, y `this` solo para el calendario de días festivos. La función trata de empresas de mensajería, no de pedidos. Eso importa ahora porque el equipo de producto quiere estimaciones de entrega en la página de pago, para cada empresa de mensajería que el cliente puede elegir, antes de que exista cualquier pedido. El código de pago tendría que construir un `Order` falso para llamar a este método, lo que es una pista fuerte de que el método está en el lugar equivocado.

**Paso 1: examina las dependencias.** La función usa tres cosas de su contexto actual: el `paidAt` del pedido, el `carrier` del pedido y los `holidays` del servicio. En el hogar nuevo, los campos propios de la empresa de mensajería se convierten en `this`, la hora de pago se convierte en un parámetro, y el calendario de días festivos también se convierte en un parámetro (la empresa de mensajería no debería ser dueña de un calendario de toda la tienda).

**Paso 2: copia al destino.** `Carrier` por ahora es una interfaz simple. Conviértela en una clase (o, en un código que prefiere datos simples, en un módulo de funciones de empresa de mensajería) y copia la lógica, renombrando la entrada para que diga lo que de verdad es.

```typescript
export class Carrier {
  constructor(
    readonly code: CarrierCode,
    readonly transitDays: number,
    readonly cutoffHourUtc: number,
    readonly deliversOnSaturday: boolean,
  ) {}

  estimateDelivery(readyAt: Date, holidays: ReadonlySet<string>): Date {
    const date = new Date(readyAt);
    if (date.getUTCHours() >= this.cutoffHourUtc) {
      date.setUTCDate(date.getUTCDate() + 1);
    }
    let remaining = this.transitDays;
    while (remaining > 0) {
      date.setUTCDate(date.getUTCDate() + 1);
      if (this.isDeliveryDay(date, holidays)) remaining--;
    }
    return date;
  }

  private isDeliveryDay(date: Date, holidays: ReadonlySet<string>): boolean {
    const weekday = date.getUTCDay();
    if (weekday === 0 || holidays.has(date.toISOString().slice(0, 10))) return false;
    return weekday !== 6 || this.deliversOnSaturday;
  }
}
```

Ahora el verificador de tipos se queja dondequiera que se usó un objeto literal como `Carrier`, que es exactamente la lista de lugares que construyen empresas de mensajería. Corrígelos para que llamen al constructor.

**Paso 3: delega.** El método antiguo se convierte en una sola línea. Ejecuta las pruebas; nada más cambió.

```typescript
export class OrderService {
  constructor(private readonly holidays: ReadonlySet<string>) {}

  estimateDelivery(order: Order): Date {
    return order.carrier.estimateDelivery(order.paidAt, this.holidays);
  }

  confirmationMessage(order: Order): string {
    return `Order ${order.id} should arrive by ${this.estimateDelivery(order).toDateString()}`;
  }
}
```

**Paso 4: decide si integras el delegado.** Si `OrderService.estimateDelivery` tiene varios llamadores que piensan en términos de pedidos, conservarlo como conveniencia es razonable. Si tiene solo uno, intégralo. De cualquier forma, la nueva funcionalidad de pago usa la empresa de mensajería directamente:

```typescript
const holidays = new Set(["2026-12-25", "2027-01-01"]);
const carriers = [
  new Carrier("UPS", 2, 17, false),
  new Carrier("DHL", 3, 15, true),
  new Carrier("LOCAL", 1, 12, true),
];

const now = new Date();
const quotes = carriers.map((carrier) => ({
  carrier: carrier.code,
  arrivesBy: carrier.estimateDelivery(now, holidays).toISOString().slice(0, 10),
}));
console.table(quotes);
```

La regla sobre las horas de corte y los sábados ahora vive con los datos que la definen. Cuando aparece una empresa de mensajería nueva con servicio en domingo, el cambio va en `Carrier`, y tanto la confirmación del pedido como la página de pago lo toman. Separar `isDeliveryDay` durante el movimiento fue un pequeño caso de [Extraer función](../extraer-función/) que el contexto nuevo hizo natural.

## Cuándo usarlo

- **Cuando una función usa los datos de otro objeto más que los suyos.** Esa es la envidia de funcionalidad, y mover la función es la corrección directa.
- **Cuando un segundo llamador necesita una función pero no el contexto donde vive.** Mover la función a un lugar compartido y más fundamental evita tanto la duplicación como las dependencias incómodas.
- **Cuando un tipo de cambio sigue tocando varios módulos.** Reúne las funciones relacionadas para que ese cambio caiga en un solo lugar.
- **Cuando una función anidada ha pasado a ser útil por sí sola.** Muévela al nivel del módulo para que se pueda probar y reutilizar.
- **Cuando te preparas para una reestructuración más grande.** Mover funciones a una clase nueva suele ser el paso que hace posible [Extraer clase](../extraer-clase/) o [Combinar funciones en clase](../combinar-funciones-en-clase/).

## Cuándo no usarlo

- **Cuando la función usa su contexto actual y el destino más o menos por igual.** Solo vas a mover la envidia en la otra dirección. Extrae la parte que claramente trata del destino y mueve solo esa.
- **Cuando el movimiento crearía un ciclo de dependencias.** Si el módulo destino no puede importar los tipos del origen sin que el origen importe el destino, el movimiento es señal de que hay que repensar la propia frontera.
- **Cuando la función es parte de una API publicada.** Los llamadores externos no pueden seguir el movimiento. Conserva un delegado obsoleto durante un ciclo de versiones, o deja la función donde está.
- **Cuando el movimiento rompe el polimorfismo.** Un método sobrescrito en subclases no se puede mover a una clase sin relación sin mover cada sobrescritura y mantener funcionando el despacho. Considera en su lugar [Subir método](../subir-método/) o [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/) en la jerarquía destino.
- **Cuando la función es una traducción deliberada entre dos conceptos.** Un mapeador que convierte pedidos en facturas usa los dos por igual por diseño. No pertenece a ninguno; déjalo en su propio módulo.
- **Cuando el destino es un objeto de datos que no controlas.** Los tipos de API generados y las clases de terceros no pueden alojar métodos nuevos. Pon la función en un módulo junto al tipo.

## Refactorización inversa

Mover función no tiene una inversa con nombre; la deshaces moviendo la función de vuelta. Sus parientes cercanas gestionan los casos donde la propia frontera estaba mal: [Integrar función](../integrar-función/) quita un delegado que ya no se gana su lugar, e [Integrar clase](../integrar-clase/) integra una clase de vuelta en otra cuando demasiadas funciones salieron de ella.

## Patrones relacionados

- [Mover campo](../mover-campo/): el movimiento compañero para los datos; las funciones y los campos que usan suelen viajar juntos.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): el olor de código que esta refactorización cura con más frecuencia.
- [Extraer función](../extraer-función/): saca primero el fragmento envidioso, y después mueve solo ese.
- [Integrar función](../integrar-función/): quita la función que delega que queda después del movimiento.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): ajusta el nombre y los parámetros al hogar nuevo de la función.
- [Experto en información](../experto-en-información/): el principio de diseño que te dice dónde debería terminar una función.
- [Cirugía de escopeta](../cirugía-de-escopeta/): las funciones relacionadas que están dispersas se reúnen con movimientos repetidos.
- [Subir método](../subir-método/): un movimiento a lo largo de una jerarquía de herencia en lugar de entre clases o módulos sin relación.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Move Function abre el capítulo sobre mover características, con una discusión de los contextos y de cómo elegir el hogar de una función. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Move Function», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/moveFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de Move Method.
- Martin Fowler, «Changes for the 2nd Edition of Refactoring», martinfowler.com. Explica cómo Move Method pasó a ser Move Function. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3.ª edición, Prentice Hall, 2004. Los principios GRASP Information Expert, High Cohesion y Low Coupling.
- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 15(12), 1972. El argumento clásico para agrupar el código según las decisiones de diseño que esconde. <https://doi.org/10.1145/361598.361623>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. Los módulos profundos y el ocultamiento de información como guías de dónde pertenece el código.
- Alexander Shvets, «Move Method», Refactoring.Guru. <https://refactoring.guru/move-method>
- Documentación de Visual Studio Code, «Refactoring», incluidas las refactorizaciones de movimiento que ofrece el servicio de lenguaje de TypeScript. <https://code.visualstudio.com/docs/editing/refactoring>
