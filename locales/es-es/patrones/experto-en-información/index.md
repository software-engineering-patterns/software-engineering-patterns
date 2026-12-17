---
title: Experto en información
slug: experto-en-información
category: grasp
kind: pattern
summary: Dale una responsabilidad a la clase que ya tiene la información necesaria para cumplirla.
aliases:
  - Experto
  - Experto en información
  - Information Expert
  - Expert
tags:
  - grasp
  - responsibility-assignment
  - encapsulation
  - object-oriented-design
related:
  - creador
  - bajo-acoplamiento
  - alta-cohesión
  - ordena-no-preguntes
  - envidia-de-funcionalidad
  - modelo-de-dominio-anémico
  - fabricación-pura
  - ley-de-deméter
---
# Experto en información

## Resumen

El Experto en información es el más básico de los principios GRASP (General Responsibility Assignment Software Patterns): cuando necesitas decidir qué clase debería hacer algo, dale el trabajo a la clase que tiene la información para hacerlo. El comportamiento se mueve a donde viven los datos, así que los objetos calculan sus propios totales, verifican sus propias reglas y responden preguntas sobre sí mismos en lugar de que código externo los desarme.

## También conocido como

Experto (Expert). Craig Larman, quien nombró y catalogó GRASP, usa ambos nombres. Relaciona la idea con lo que Peter Coad llamó la estrategia «Hazlo tú mismo» (Do It Myself): un objeto de software hace las cosas que, en el mundo real, se le harían a la cosa inanimada que representa. Un recibo de papel no puede sumarse a sí mismo, pero un objeto `Receipt` sí.

## Intención

Asignar cada responsabilidad a la clase con más información requerida para cumplirla, para que el conocimiento y el comportamiento que depende de él se mantengan juntos. El resultado deberían ser objetos más fáciles de entender, que mantienen sus datos [encapsulados](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) y que cambian en un solo lugar cuando cambia una regla.

## Problema

Estás construyendo el servicio de pedidos de una tienda en línea. Un pedido tiene líneas, cada línea se refiere a un producto y una cantidad, y algunas líneas llevan un descuento promocional. Producto, marketing y finanzas necesitan el total del pedido: el pago lo muestra, la factura lo imprime y la verificación de fraude lo compara contra un umbral.

La primera versión pone la aritmética en un servicio, porque ahí fue donde llegó la solicitud:

```typescript
class CheckoutService {
  totalCents(order: OrderRecord): number {
    let total = 0;
    for (const line of order.lines) {
      const unit = line.product.priceCents;
      const discounted = line.discountPercent ? unit * (1 - line.discountPercent / 100) : unit;
      total += Math.round(discounted) * line.quantity;
    }
    return total;
  }
}
```

Un mes después el generador de facturas tiene su propia copia de ese bucle, y la verificación de fraude tiene una tercera que se olvidó de los descuentos. Cuando finanzas pide redondear por línea en lugar de por unidad, alguien arregla dos de las tres copias. `OrderRecord` es una bolsa de campos públicos, así que cada llamador escarba en `order.lines[i].product.priceCents`, acoplándose a la forma de tres clases. Nada en el pedido protege sus propias reglas. Esta es la situación que atiende el Experto en información: una responsabilidad se asignó a quien sea que la necesitara en lugar de a quien sabía lo suficiente para cumplirla.

## Contexto y fuerzas

- **Alguien tiene que ser dueño de cada responsabilidad.** Cada «saber esto» o «hacer esto» de un diseño termina en alguna clase. Elegir mal dispersa la lógica; elegir bien hace obvio dónde buscar.
- **Los datos y las reglas sobre ellos cambian juntos.** Una regla sobre descuentos cambia cuando cambian los datos de los descuentos. Mantenerlos separados significa que cada cambio toca dos lugares.
- **Quienes llaman quieren respuestas, no datos en bruto.** La factura quiere un total. Hacer que lo calcule a partir de campos la acopla a la estructura interna del pedido.
- **La información a menudo está repartida entre varios objetos.** El pedido conoce sus líneas, cada línea conoce su cantidad y su precio, y el producto conoce su precio de lista. Ninguna clase tiene todo.
- **Algunas responsabilidades arrastran preocupaciones que el dueño de los datos no debería cargar.** Guardar un pedido en una base de datos usa los datos del pedido, pero poner SQL en `Order` mezcla la persistencia con las reglas de negocio.

## Solución

Empieza por enunciar con claridad la responsabilidad («calcular el total del pedido», «decidir si esta reserva se puede cancelar»). Luego pregunta qué información se necesita para cumplirla, y busca la clase que tiene esa información. Prefiere las clases del [modelo de dominio](https://en.wikipedia.org/wiki/Domain_model) que ya tienes, porque reflejan cómo habla la gente del problema y hacen que el diseño sea fácil de recorrer.

Cuando la información está repartida entre varios objetos, la responsabilidad se divide entre ellos como expertos parciales que colaboran. Cada uno hace la parte que conoce y delega el resto:

- **El todo** (aquí `Order`) responde la pregunta general preguntándoles a sus partes.
- **Las partes** (aquí `OrderLine`) responden la parte de la pregunta que les concierne.
- **Las partes más profundas** (aquí `Product`) aportan los hechos que solo ellas tienen, como el precio de lista.

El patrón es una heurística, no una ley. Larman lo presenta como el primer principio que hay que probar, y los otros principios GRASP actúan como controles sobre él. Si seguir al Experto haría una clase menos cohesiva o la ataría a la infraestructura, ganan la [Alta cohesión](../alta-cohesión/) y el [Bajo acoplamiento](../bajo-acoplamiento/), y en su lugar introduces una [Fabricación pura](../fabricación-pura/).

## Estructura

```mermaid
classDiagram
    class Order {
        -lines: OrderLine[]
        +subtotalCents() number
        +totalCents() number
        +canBeCanceled(now) boolean
    }
    class OrderLine {
        -product: Product
        -quantity: number
        -discountPercent: number
        +lineTotalCents() number
    }
    class Product {
        -sku: string
        -priceCents: number
        +unitPriceCents() number
    }
    Order "1" *-- "1..*" OrderLine : contains
    OrderLine --> "1" Product : refers to
```

Pedirle a un `Order` su total inicia una cadena de delegación. El pedido suma los totales de las líneas porque es el único objeto que conoce todas las líneas. Cada línea calcula su propio total porque conoce la cantidad y el descuento. Cada producto devuelve su precio unitario porque guarda el precio. Ninguna clase externa necesita saber que existen descuentos ni cómo funciona el redondeo.

## Ejemplo

El ejemplo reconstruye el total del pedido y agrega una segunda responsabilidad, una regla de cancelación, para mostrar que el Experto se aplica tanto a las decisiones como a la aritmética.

```typescript
type OrderStatus = "placed" | "paid" | "shipped" | "delivered" | "canceled";

class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    private readonly priceCents: number,
  ) {}

  unitPriceCents(): number {
    return this.priceCents;
  }
}

class OrderLine {
  constructor(
    readonly product: Product,
    readonly quantity: number,
    private readonly discountPercent = 0,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("quantity must be a positive integer");
    if (discountPercent < 0 || discountPercent > 100) throw new Error("discount must be between 0 and 100");
  }

  // Expert: the line knows quantity, discount, and which product it refers to.
  lineTotalCents(): number {
    const unit = this.product.unitPriceCents();
    const discountedUnit = Math.round(unit * (1 - this.discountPercent / 100));
    return discountedUnit * this.quantity;
  }
}

class Order {
  private status: OrderStatus = "placed";
  private readonly lines: OrderLine[] = [];

  constructor(readonly id: string, private readonly placedAt: Date) {}

  addLine(line: OrderLine): void {
    if (this.status !== "placed") throw new Error(`cannot change order in status ${this.status}`);
    this.lines.push(line);
  }

  markPaid(): void {
    this.status = "paid";
  }

  // Expert: only the order knows all of its lines.
  subtotalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.lineTotalCents(), 0);
  }

  totalCents(shippingCents: number): number {
    return this.subtotalCents() + shippingCents;
  }

  // Expert for a decision: the order knows its status and when it was placed.
  canBeCanceled(now: Date): boolean {
    const hoursSincePlaced = (now.getTime() - this.placedAt.getTime()) / 3_600_000;
    return (this.status === "placed" || this.status === "paid") && hoursSincePlaced < 24;
  }

  cancel(now: Date): void {
    if (!this.canBeCanceled(now)) throw new Error(`order ${this.id} can no longer be canceled`);
    this.status = "canceled";
  }
}
```

Quienes llaman ahora piden respuestas en lugar de construirlas:

```typescript
const kettle = new Product("KETTLE-01", "Electric kettle", 4_999);
const mugs = new Product("MUG-SET-4", "Mug set (4)", 2_400);

const order = new Order("ord_1042", new Date("2026-03-02T09:15:00Z"));
order.addLine(new OrderLine(kettle, 1));
order.addLine(new OrderLine(mugs, 2, 25)); // 25% promotional discount
order.markPaid();

console.log(order.subtotalCents()); // 4999 + 2 * 1800 = 8599
console.log(order.totalCents(599)); // 9198

const now = new Date("2026-03-02T20:00:00Z");
if (order.canBeCanceled(now)) order.cancel(now);
```

La página de pago, la factura y la verificación de fraude llaman todas a `order.subtotalCents()`. Cuando finanzas cambia la regla de redondeo, editas `OrderLine.lineTotalCents` y cada consumidor la recoge. Las pruebas unitarias de la regla construyen un `OrderLine` y verifican un número, sin ningún servicio, base de datos ni mock a la vista.

Fíjate en lo que el Experto no te dice que hagas. Persistir el pedido usa todos sus datos, así que una lectura ingenua pondría `save()` en `Order`. Eso arrastraría código de base de datos a la clase de dominio, así que la persistencia va a un [Repositorio](../repositorio/), una Fabricación pura cuyo único trabajo es el almacenamiento:

```typescript
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
```

## Cuándo usarlo

- Estás decidiendo dónde va un método nuevo y una clase es claramente dueña de los datos que lee.
- El mismo cálculo o la misma verificación aparece en varios servicios, cada uno metiéndose en los campos de otro objeto: una señal de [Envidia de funcionalidad](../envidia-de-funcionalidad/).
- Un objeto de dominio solo tiene getters y setters mientras los servicios tienen toda la lógica, que es el [Modelo de dominio anémico](../modelo-de-dominio-anémico/) que el Experto contrarresta.
- Quienes llaman recorren cadenas largas como `order.lines[0].product.priceCents`, violando la [Ley de Deméter](../ley-de-deméter/).
- Quieres que las reglas se puedan probar unitariamente sin infraestructura, poniéndolas en objetos simples que tienen los datos.
- Estás bosquejando un diseño con tarjetas CRC o un diagrama de interacción y necesitas una primera respuesta defendible a «¿quién hace esto?».

## Cuándo no usarlo

- La responsabilidad necesita infraestructura: persistencia, llamadas de red, logs o el renderizado de la interfaz de usuario. Ponla en una Fabricación pura como un repositorio, una pasarela o un presentador, y mantén limpia la clase de dominio.
- Seguir al Experto amontonaría trabajo sin relación en una clase hasta convertirla en un [Objeto dios](../objeto-dios/). La clase que tiene más datos no es automáticamente el hogar correcto para cada uso de esos datos.
- Los datos son un simple registro de transferencia que cruza una frontera (una carga útil de API, un mensaje, una fila de base de datos). Esos carecen de comportamiento a propósito; mapéalos primero a objetos de dominio.
- El comportamiento combina información de varios agregados sin relación y no pertenece a ninguno de ellos, como un informe entre cuentas. Un servicio dedicado o un objeto de consulta es más claro.
- La regla varía según una política y no según los datos propios del objeto, por ejemplo precios que difieren por inquilino. El Experto sigue siendo aplicable, pero el experto es un objeto de política separado, a menudo una [Estrategia](../estrategia/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El comportamiento está junto a los datos que usa, así que cada regla tiene un hogar obvio | Seguirlo a ciegas puede inflar una clase de dominio central |
| Preserva el encapsulamiento; quienes llaman dependen de preguntas, no de campos | Puede arrastrar preocupaciones de infraestructura a las clases de dominio si no tienes cuidado |
| Menos cálculos duplicados y menos copias inconsistentes de las reglas | Algunas responsabilidades abarcan varios objetos y de todos modos necesitan un hogar coordinador |
| Las clases son fáciles de probar de forma aislada con valores simples | Quienes llegan nuevos al código pueden esperar la lógica en los servicios y buscar en el lugar equivocado |
| Apoya de forma natural [Ordena, no preguntes](../ordena-no-preguntes/) y la Ley de Deméter | Los expertos parciales crean cadenas de delegación que pueden ser más difíciles de seguir en un depurador |

La tensión central está entre mantener juntos los datos y el comportamiento y mantener enfocada cada clase. El Experto extrae el comportamiento hacia los datos; la Alta cohesión empuja en sentido contrario cuando ese comportamiento es de otro tipo (almacenamiento, presentación, integración) que el propósito central de la clase. La mayoría de los buenos diseños usan el Experto para las reglas y los cálculos de dominio, y luego dejan que la cohesión y el acoplamiento decidan a dónde va todo lo técnico.

## Notas de implementación

- **Formula la responsabilidad como una pregunta o un comando antes de elegir una clase.** «¿Quién conoce el subtotal?» tiene una respuesta clara; «¿quién gestiona los pedidos?» no.
- **Mira primero el modelo de dominio.** Larman recomienda empezar con las clases del modelo de dominio al asignar responsabilidades, porque reducen la brecha entre cómo piensa la gente sobre el negocio y cómo está organizado el código.
- **Deja que los expertos parciales colaboren.** Es normal que la respuesta venga de tres objetos que hacen cada uno una parte pequeña. Resiste la tentación de subir toda la aritmética al objeto de nivel superior para que esté «en un solo lugar».
- **Oculta los datos que usa el experto.** Si `priceCents` sigue siendo público, alguien volverá a calcular totales en otra parte. Haz privados o de solo lectura los campos y expón métodos que revelen la intención.
- **Busca la envidia en las revisiones.** Un método que sobre todo lee los campos de otro objeto es candidato a [Mover función](../mover-función/) hacia el objeto que envidia.
- **Usa objetos de valor para los expertos pequeños.** Un tipo `Money` o `DateRange` es el experto natural para el redondeo, las verificaciones de moneda y las pruebas de solape, y mantiene esa lógica fuera de cada entidad.

## Usos conocidos

- Los modelos de dominio ricos al estilo del diseño guiado por el dominio, donde las entidades y los objetos de valor imponen sus propias invariantes y calculan valores derivados.
- Las bibliotecas estándar de Java y .NET: `String.length()`, `List.contains()` y `DateTime.AddDays()` ponen el comportamiento en el tipo que es dueño de los datos.
- Los propios casos de estudio de Larman en *Applying UML and Patterns*, un sistema de punto de venta y un juego de mesa, usan el Experto para asignar los totales a la venta y a sus partidas.

## Patrones relacionados

- [Creador](../creador/): otro principio GRASP; cuando la clase que debería crear un objeto tiene los datos de inicialización, el Creador y el Experto coinciden.
- [Bajo acoplamiento](../bajo-acoplamiento/): el Experto normalmente reduce el acoplamiento porque quienes llaman dejan de meterse en los detalles internos, y el Bajo acoplamiento se impone al Experto cuando no sería así.
- [Alta cohesión](../alta-cohesión/): el contrapeso que impide que el Experto sobrecargue una clase con trabajo sin relación.
- [Fabricación pura](../fabricación-pura/): a donde van las responsabilidades cuando el experto en información es el hogar equivocado por razones técnicas.
- [Ordena, no preguntes](../ordena-no-preguntes/): la misma idea enunciada desde el lado de quien llama: pídele al objeto que haga el trabajo en lugar de traer sus datos.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): el code smell que señala una violación del Experto en información.
- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el antipatrón que resulta de ignorar al Experto en toda una base de código.
- [Ley de Deméter](../ley-de-deméter/): una regla estructural que el Experto tiende a cumplir como efecto secundario.

## Referencias y lecturas adicionales

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3.ª edición, Prentice Hall, 2004. La fuente de GRASP y la descripción canónica del Experto en información.
- Rebecca Wirfs-Brock y Alan McKean, *Object Design: Roles, Responsibilities, and Collaborations*, Addison-Wesley, 2003. La tradición del diseño guiado por responsabilidades sobre la que se construye GRASP.
- Rebecca Wirfs-Brock, Brian Wilkerson y Lauren Wiener, *Designing Object-Oriented Software*, Prentice Hall, 1990.
- Kent Beck y Ward Cunningham, «A Laboratory for Teaching Object-Oriented Thinking», OOPSLA 1989. Presenta las tarjetas CRC, una herramienta clásica para asignar responsabilidades. <https://doi.org/10.1145/74877.74879>
- Martin Fowler, «AnemicDomainModel», 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, «TellDontAsk», 2013. <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Move Function» y el smell «Feature Envy». <https://martinfowler.com/books/refactoring.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Wikipedia, «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
