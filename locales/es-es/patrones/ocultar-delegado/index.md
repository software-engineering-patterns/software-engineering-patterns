---
title: Ocultar delegado
slug: ocultar-delegado
category: refactorings
kind: refactoring
summary: Cuando los clientes pasan a través de un objeto para llamar métodos de otro objeto que este guarda, añade en el primer objeto un método que haga la llamada por ellos, para que los clientes ya no dependan del objeto que está detrás.
aliases:
  - Hide Delegate
tags:
  - refactoring
  - encapsulation
  - coupling
  - law-of-demeter
related:
  - eliminar-intermediario
  - cadenas-de-mensajes
  - intermediario-innecesario
  - ley-de-deméter
  - fachada
  - delegación
  - extraer-clase
  - ordena-no-preguntes
---
# Ocultar delegado

## Resumen

Ocultar delegado añade un método simple que delega a un objeto servidor para que los clientes le puedan pedir algo al servidor en lugar de pedirle otro objeto y después pedirle a ese objeto. Una llamada como `order.customer.loyaltyTier` pasa a ser `order.loyaltyTier`. Ahora los clientes dependen solo de `Order`; ya no necesitan saber que el nivel vive en un `Customer`. Es la cura estándar para las [Cadenas de mensajes](../cadenas-de-mensajes/) y la forma cotidiana de seguir la [Ley de Deméter](../ley-de-deméter/). Su inversa, [Eliminar intermediario](../eliminar-intermediario/), la deshace cuando el reenvío se sale de control.

## Motivación

El [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) no trata solo de esconder campos. También trata de esconder estructura: con qué objetos colabora un objeto y cómo están conectados. Un cliente que escribe `order.customer.loyaltyTier` aprendió tres hechos. Los pedidos tienen clientes, los clientes tienen niveles de fidelización, y la forma de obtener el nivel de un pedido es a través de su cliente. Si cualquiera de esos hechos cambia, el cliente también cambia.

Y sí cambian. Supón que el negocio introduce cuentas corporativas, donde el nivel de lealtad le pertenece a la empresa en lugar de a la persona compradora. Ahora el nivel de un pedido es `order.customer.company?.loyaltyTier ?? order.customer.loyaltyTier`. Si veinte llamadas repartidas entre precios, plantillas de correo y el módulo de envíos recorren la cadena por su cuenta, las veinte necesitan ese cambio, lo que es una [Cirugía de escopeta](../cirugía-de-escopeta/). Si hubieran llamado a `order.loyaltyTier`, el cambio habría ocurrido en un solo getter.

Este es el contenido práctico de la Ley de Deméter, que Karl Lieberherr y colegas formularon en Northeastern University a finales de los años ochenta, y que a menudo se resume como «habla solo con tus amigos inmediatos». Un método debería llamar métodos de su propio objeto, de sus parámetros, de los objetos que crea y de sus campos directos, no de los objetos que devuelven esas llamadas. Las cadenas de acceso a propiedades son el síntoma visible de romper esa regla. Ocultar delegado lo corrige dejando que el amigo que ya tienes haga la navegación por ti.

Una advertencia sobre contar puntos. La Ley de Deméter trata de qué objetos conoce un método, no de la puntuación. `order.customer.loyaltyTier` y `const c = order.customer; c.loyaltyTier` crean exactamente la misma dependencia, aunque la segunda tenga solo un punto por línea. Partir una cadena en temporales para satisfacer a un linter no cambia nada. La pregunta que hay que hacer es si este cliente debería saber siquiera que existen los clientes, y si no debería, Ocultar delegado es la corrección honesta.

La refactorización también te empuja hacia [Ordena, no preguntes](../ordena-no-preguntes/). En cuanto `Order` es dueño de la pregunta «¿qué nivel aplica a este pedido?», es un paso corto a que `Order` sea dueño de las decisiones que dependen de ella, como si el envío es gratis.

Ocultar delegado no es un mandato para reenviarlo todo. Cada método que delega es un coste pequeño, y una clase que reenvía docenas de llamadas se convierte en un [Intermediario innecesario](../intermediario-innecesario/). Fowler es claro en que la cantidad correcta de ocultamiento cambia conforme evoluciona el código, y en que deberías ir y venir entre Ocultar delegado y Eliminar intermediario según haga falta. La pregunta para cada cadena es si los clientes deberían conocer al objeto de en medio.

## Mecánica

1. **Por cada método del delegado que los clientes llaman a través del servidor, crea un método simple que delega en el servidor.** El método le pregunta al delegado y devuelve su respuesta. Ponle el nombre de lo que quiere el cliente, no del camino para llegar ahí.
2. **Ajusta cada cliente para que llame al método nuevo del servidor.** Prueba después de cada cambio.
3. **Si ningún cliente necesita ya acceder directamente al delegado, quita el accesor del servidor para el delegado**, o reduce su visibilidad. En TypeScript, hacer `private` el campo y compilar es una forma rápida de encontrar a los rezagados.
4. **Prueba.**

## Ejemplo

Una librería en línea modela pedidos y clientes. Los clientes tienen un nivel de lealtad que afecta los envíos y los descuentos, y una configuración regional preferida para los correos.

```typescript
type LoyaltyTier = "standard" | "silver" | "gold";

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly loyaltyTier: LoyaltyTier,
    readonly locale: string,
  ) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}
}

// shipping.ts
export function shippingCents(order: Order): number {
  if (order.customer.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 3_500 ? 0 : 499;
}

// discounts.ts
export function loyaltyDiscountCents(order: Order): number {
  const rate = order.customer.loyaltyTier === "gold" ? 0.1
    : order.customer.loyaltyTier === "silver" ? 0.05
    : 0;
  return Math.round(order.subtotalCents * rate);
}

// notifications.ts
export function confirmationEmail(order: Order): { to: string; locale: string; subject: string } {
  return {
    to: order.customer.email,
    locale: order.customer.locale,
    subject: `Order ${order.id} confirmed`,
  };
}
```

Tres módulos navegan de `Order` a `Customer`, y el nivel de lealtad se lee en cuatro lugares. La funcionalidad de cuentas corporativas está en el roadmap. Antes de que llegue, oculta el delegado.

**Paso 1: añade métodos que delegan en Order.** No todas las cadenas merecen uno. El nivel es la pieza que probablemente cambie, así que recibe un getter. El correo y la configuración regional son hechos estables sobre el cliente y solo se usan para las notificaciones; volveremos a ellos.

```typescript
export class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}

  get loyaltyTier(): LoyaltyTier {
    return this.customer.loyaltyTier;
  }
}
```

**Paso 2: cambia los clientes.**

```typescript
// shipping.ts
export function shippingCents(order: Order): number {
  if (order.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 3_500 ? 0 : 499;
}

// discounts.ts
export function loyaltyDiscountCents(order: Order): number {
  const rate = order.loyaltyTier === "gold" ? 0.1
    : order.loyaltyTier === "silver" ? 0.05
    : 0;
  return Math.round(order.subtotalCents * rate);
}
```

**La recompensa.** Cuando llegan las cuentas corporativas, la regla cambia en un solo lugar, y los envíos y los descuentos no cambian en absoluto.

```typescript
export class Company {
  constructor(readonly name: string, readonly loyaltyTier: LoyaltyTier) {}
}

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly loyaltyTier: LoyaltyTier,
    readonly locale: string,
    readonly company?: Company,
  ) {}
}

export class Order {
  // ...constructor as before

  get loyaltyTier(): LoyaltyTier {
    return this.customer.company?.loyaltyTier ?? this.customer.loyaltyTier;
  }
}

// usage
const acme = new Company("Acme Publishing", "gold");
const buyer = new Customer("C-204", "Priya Natarajan", "priya@acme.example", "standard", "en-US", acme);
const order = new Order("B-90017", buyer, 2_800);

console.log(order.loyaltyTier);            // gold
console.log(shippingCents(order));         // 0
console.log(loyaltyDiscountCents(order));  // 280
```

**Paso 3: ¿debería irse el accesor del cliente?** Aquí no. `confirmationEmail` todavía lee `order.customer.email` y `order.customer.locale`, y eso está bien: las notificaciones de verdad tratan del cliente, y añadir `order.customerEmail` y `order.customerLocale` no escondería nada que probablemente cambie. Un ocultamiento parcial es común y correcto. Conserva `customer` público y esconde solo las partes de su estructura que son volátiles o que codifican una regla de negocio.

Una heurística práctica para decidir qué cadenas esconder: busca la cadena en el código y cuenta los módulos distintos que la usan. Un módulo que se mete en un delegado normalmente es señal de que el módulo trata del delegado. Tres o más módulos que repiten la misma navegación, sobre todo con una condición asociada, es la señal de que el servidor debería contestar la pregunta por sí mismo.

## Cuándo usarlo

- **Cuando varios clientes recorren la misma cadena** de un objeto a otro para obtener un valor o hacer una acción. Un método que delega reemplaza muchas copias de la navegación.
- **Cuando es probable que cambie la estructura detrás del servidor.** Si esperas que el delegado se reemplace, se divida o pase a ser opcional, escóndelo ahora para que el cambio se quede local.
- **Cuando la cadena codifica una regla de negocio.** «El nivel viene de la empresa si hay una, si no, del cliente» pertenece a un solo método, no repetido en cada llamada.
- **Cuando quieres reducir la superficie pública de un módulo.** Esconder el delegado te deja hacerlo privado, para que otros módulos no puedan desarrollar dependencias nuevas sobre él.
- **Cuando una prueba necesita una preparación elaborada solo para satisfacer una cadena.** Si una prueba de envíos tiene que construir un `Customer` completo solo para que funcione `order.customer.loyaltyTier`, un getter en `Order` hace explícita la dependencia y más fácil de simular.

## Cuándo no usarlo

- **Cuando el servidor se convertiría en un intermediario innecesario.** Si te descubres añadiendo un método que delega para la mayor parte de la interfaz del delegado, los clientes de verdad necesitan al delegado. Dáselo; ver [Eliminar intermediario](../eliminar-intermediario/).
- **Cuando la navegación es el propósito de la API.** Los builders fluidos, los constructores de consultas y los diseños de [Interfaz fluida](../interfaz-fluida/) devuelven objetos pensados para encadenarse. `query.where(...).orderBy(...).limit(10)` no es una violación de la Ley de Deméter en ningún sentido útil.
- **Cuando recorres datos simples.** Leer `config.database.pool.max` de un objeto de configuración inmutable o de un documento JSON analizado es navegar por una estructura de datos, no una conversación entre objetos. Esconderlo añade métodos sin proteger nada.
- **Cuando el objeto intermedio es un concepto estable y conocido** con el que los clientes trabajan de forma legítima, como el cliente en una notificación. Esconderlo obligaría al servidor a reflejar una interfaz que no le corresponde.
- **Cuando el delegado es un [Objeto de valor](../objeto-de-valor/) que se devuelve para que los clientes lo usen.** Devolver un `Address` o un `Money` y dejar que los clientes llamen sus métodos es normal; el objeto de valor es la interfaz.

## Refactorización inversa

[Eliminar intermediario](../eliminar-intermediario/) es la inversa exacta. Borra los métodos que delegan y deja que los clientes llamen directamente al delegado. Las dos están pensadas para usarse de ida y vuelta: esconde los delegados cuando las cadenas filtran estructura, quita el intermediario cuando los métodos de reenvío se acumulan sin añadir significado.

## Patrones relacionados

- [Eliminar intermediario](../eliminar-intermediario/): la inversa, para cuando hay demasiado reenvío.
- [Cadenas de mensajes](../cadenas-de-mensajes/): el olor de código que trata esta refactorización.
- [Intermediario innecesario](../intermediario-innecesario/): el olor opuesto, que produce el abuso de esta refactorización.
- [Ley de Deméter](../ley-de-deméter/): el principio de diseño que Ocultar delegado aplica de un método a la vez.
- [Ordena, no preguntes](../ordena-no-preguntes/): el siguiente paso, mover también al servidor la decisión que usa el valor delegado.
- [Fachada](../fachada/): un patrón de diseño con un espíritu parecido a mayor escala. Una fachada le da una interfaz simple a todo un subsistema; Ocultar delegado añade un método de reenvío a una clase.
- [Delegación](../delegación/): el mecanismo subyacente, un objeto que le pasa trabajo a otro objeto que guarda.
- [Extraer clase](../extraer-clase/): a menudo es la que crea el delegado en primer lugar; Ocultar delegado evita que los clientes dependan de la existencia de la clase nueva.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 7, «Encapsulation», presenta Hide Delegate y Remove Middle Man como pareja. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Hide Delegate», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/hideDelegate.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, en el capítulo «Moving Features Between Objects».
- Karl J. Lieberherr e Ian M. Holland, «Assuring Good Style for Object-Oriented Programs», *IEEE Software*, volumen 6, número 5, 1989. La formulación clásica de la Ley de Deméter.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. La sección sobre el desacoplamiento y la Ley de Deméter habla del coste de las llamadas encadenadas y del coste de demasiados envoltorios.
- Martin Fowler, «TellDontAsk», martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Facade, el pariente a escala de subsistema de esta refactorización.
- Wikipedia, «Law of Demeter». <https://en.wikipedia.org/wiki/Law_of_Demeter>
