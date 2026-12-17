---
title: Ley de Deméter
slug: ley-de-deméter
category: principles
kind: principle
summary: Un método debería hablar solo con sus colaboradores inmediatos (su propio objeto, sus parámetros, los objetos que crea y sus componentes directos), nunca atravesarlos para llegar a extraños.
aliases:
  - LoD
  - Principio del mínimo conocimiento
  - No hables con extraños
  - Law of Demeter
  - Principle of Least Knowledge
  - Don't Talk to Strangers
tags:
  - coupling
  - object-oriented-design
  - encapsulation
  - modularity
related:
  - ordena-no-preguntes
  - ocultamiento-de-información
  - cadenas-de-mensajes
  - ocultar-delegado
  - intermediario-innecesario
  - envidia-de-funcionalidad
  - bajo-acoplamiento
  - interfaz-fluida
---
# Ley de Deméter

## Resumen

La Ley de Deméter (LoD, por sus siglas en inglés) limita lo que un método puede saber sobre la estructura de los objetos que lo rodean. Un método puede llamar a métodos de su propio objeto, de sus parámetros, de los objetos que crea y de los objetos que tiene directamente. No debería llamar a métodos de los objetos que devuelven esas llamadas, porque eso ata a quien llama a una cadena de relaciones internas que no le corresponde conocer. El resumen de todos los días es «habla solo con tus amigos inmediatos».

## Enunciado

Karl Lieberherr e Ian Holland dieron la forma para objetos de la ley en su artículo de 1989 en *IEEE Software*, «Assuring Good Style for Object-Oriented Programs». Parafraseado, un método `m` de un objeto `o` debería invocar métodos solo de:

1. `o` mismo;
2. los parámetros de `m`;
3. los objetos creados o instanciados dentro de `m`;
4. los objetos componentes directos de `o` (sus campos);
5. los objetos globales accesibles para `o`, en el alcance de `m` (algunas formulaciones incluyen esto, otras lo dejan fuera).

Cualquier otra cosa es un «extraño». En particular, un objeto devuelto por una llamada a un amigo es un extraño, a menos que también entre en una de las categorías de arriba. Los eslóganes informales que crecieron a su alrededor son «cada unidad debería tener solo un conocimiento limitado de las demás unidades» y «no hables con extraños».

## Origen

La [Ley de Deméter](https://en.wikipedia.org/wiki/Law_of_Demeter) viene del Demeter Project de la Northeastern University, un esfuerzo de investigación sobre la programación adaptativa dirigido por Karl Lieberherr. Ian Holland propuso la regla en 1987. El proyecto tomó su nombre de Deméter, la diosa griega de la agricultura y hermana de Zeus; el grupo había estado construyendo herramientas para un lenguaje de descripción de hardware llamado Zeus, y más tarde describió el desarrollo al estilo Deméter como cultivar software en lugar de construirlo.

La ley apareció impresa por primera vez en el artículo de OOPSLA de 1988 de Lieberherr, Holland y Arthur Riel, «Object-Oriented Programming: An Objective Sense of Style», que la presentó como una regla de estilo independiente del lenguaje que una herramienta podía verificar de forma mecánica. El artículo de 1989 en *IEEE Software* amplió el argumento y mostró cómo transformar el código que viola la ley en código que la sigue.

La idea llegó a un público amplio mediante *The Pragmatic Programmer* (1999) de Andrew Hunt y David Thomas, que la discutió bajo el tema del desacoplamiento y popularizó la imagen de un «choque de trenes» de llamadas encadenadas, y mediante *Clean Code* (2008) de Robert C. Martin.

## Explicación

La ley es una regla concreta para lograr un [bajo acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)). Cuando el código escribe `order.customer.wallet.defaultCard.charge(amount)`, depende de cinco cosas: que los pedidos tienen clientes, los clientes tienen carteras, las carteras tienen tarjetas predeterminadas y a las tarjetas se les puede cobrar. Cada una de esas es una decisión de diseño que le pertenece a alguna otra clase. Si la cartera empieza a soportar varios métodos de pago con un orden de prioridad, o los datos de pago del cliente se mueven a una cuenta de facturación separada, cada llamador que recorrió la cadena debe cambiar.

Seguir la ley significa que quien llama le pide a su amigo inmediato que haga el trabajo: `order.chargeCustomer(amount)` o `customer.pay(amount)`. El conocimiento de cómo se enruta el pago se queda en un solo lugar. Esto es el [Ocultamiento de información](../ocultamiento-de-información/) aplicado a la navegación de los grafos de objetos: la forma del grafo es en sí misma un secreto que vale la pena ocultar.

Otras dos ideas están cerca. [Ordena, no preguntes](../ordena-no-preguntes/) dice que les digas a los objetos qué hacer en lugar de consultar su estado y decidir por ellos; seguirlo tiende a cumplir la ley de forma automática. Y el code smell de las [Cadenas de mensajes](../cadenas-de-mensajes/), de *Refactoring* de Fowler, es el aspecto que tiene una violación en la práctica, con [Ocultar delegado](../ocultar-delegado/) como la corrección estándar.

La ley trata del conocimiento de la estructura, no de la puntuación. Contar puntos es un mal indicador. `text.trim().toLowerCase().split(",")` tiene tres puntos y ninguna violación en espíritu: cada llamada devuelve un valor de un tipo conocido y estable, y no se filtra nada de la estructura de otro objeto. Del mismo modo, un builder fluido que devuelve `this` habla repetidamente con el mismo amigo. Lo que la ley ataca es la navegación por los detalles internos de otro objeto.

Robert C. Martin hace una distinción útil en *Clean Code*: la ley se aplica a los objetos, que ocultan datos detrás de comportamiento, no a las estructuras de datos simples, que existen para exponer datos. Leer `config.database.host` de un registro de configuración analizado está bien, porque el registro no tiene comportamiento que proteger y su estructura es su contrato.

## Ejemplo

Un trabajo de facturación por suscripción renueva los planes mensuales. Aquí hay una versión que atraviesa el grafo de objetos:

```typescript
class Card {
  constructor(public readonly token: string, public readonly expiresAt: Date) {}
}

class Wallet {
  constructor(public readonly cards: Card[], public defaultCardIndex = 0) {}
}

class Customer {
  constructor(public readonly id: string, public readonly wallet: Wallet) {}
}

class Subscription {
  constructor(
    public readonly id: string,
    public readonly customer: Customer,
    public readonly priceCents: number,
  ) {}
}

interface PaymentGateway {
  charge(cardToken: string, amountCents: number, reference: string): Promise<{ ok: boolean }>;
}

// The renewal job knows how wallets store cards, how defaults work, and how expiry is checked.
async function renew(subscription: Subscription, gateway: PaymentGateway, now: Date): Promise<boolean> {
  const wallet = subscription.customer.wallet;
  const card = wallet.cards[wallet.defaultCardIndex];
  if (!card || card.expiresAt <= now) return false;
  const result = await gateway.charge(card.token, subscription.priceCents, subscription.id);
  return result.ok;
}
```

La función de renovación depende de `Subscription`, `Customer`, `Wallet` y `Card`, más la convención de índices para las tarjetas predeterminadas y la regla de vencimiento. Cuando el negocio agrega «usa la siguiente tarjeta válida si la predeterminada venció», el cambio cae en cada función que recorrió esta ruta: las renovaciones, las compras únicas y el correo recordatorio de «actualiza tu tarjeta».

Aquí está el mismo comportamiento con cada objeto hablando solo con sus amigos:

```typescript
interface PaymentGateway {
  charge(cardToken: string, amountCents: number, reference: string): Promise<{ ok: boolean }>;
}

type ChargeOutcome = "charged" | "declined" | "no-usable-card";

class Card {
  constructor(private readonly token: string, private readonly expiresAt: Date) {}

  isUsableOn(date: Date): boolean {
    return this.expiresAt > date;
  }

  async charge(gateway: PaymentGateway, amountCents: number, reference: string): Promise<boolean> {
    return (await gateway.charge(this.token, amountCents, reference)).ok;
  }
}

class Wallet {
  constructor(private readonly cards: readonly Card[]) {}

  // Policy lives here: cards are kept in priority order; try each usable one.
  async pay(gateway: PaymentGateway, amountCents: number, reference: string, now: Date): Promise<ChargeOutcome> {
    const usable = this.cards.filter((card) => card.isUsableOn(now));
    if (usable.length === 0) return "no-usable-card";
    for (const card of usable) {
      if (await card.charge(gateway, amountCents, reference)) return "charged";
    }
    return "declined";
  }
}

class Customer {
  constructor(readonly id: string, private readonly wallet: Wallet) {}

  pay(gateway: PaymentGateway, amountCents: number, reference: string, now: Date): Promise<ChargeOutcome> {
    return this.wallet.pay(gateway, amountCents, reference, now);
  }
}

class Subscription {
  constructor(
    readonly id: string,
    private readonly customer: Customer,
    private readonly priceCents: number,
  ) {}

  renew(gateway: PaymentGateway, now: Date): Promise<ChargeOutcome> {
    return this.customer.pay(gateway, this.priceCents, this.id, now);
  }
}

// Usage: the billing job talks only to the subscription.
const gateway: PaymentGateway = {
  async charge(token, amountCents, reference) {
    console.log(`charge ${token} ${amountCents} for ${reference}`);
    return { ok: !token.startsWith("tok_declined") };
  },
};

const subscription = new Subscription(
  "sub_123",
  new Customer("cus_42", new Wallet([
    new Card("tok_declined_visa", new Date("2027-05-01")),
    new Card("tok_mastercard", new Date("2028-01-01")),
  ])),
  12_00,
);

const outcome = await subscription.renew(gateway, new Date("2026-12-11"));
console.log(outcome); // "charged", via the second card
```

Cada método llama solo a sus propios campos y parámetros. La regla de respaldo vive en `Wallet`, donde están las tarjetas, y el trabajo de facturación no sabe que existen las carteras ni las tarjetas. Fíjate en que `Customer.pay` es un método que solo reenvía; ese es el precio de la ley, y una sección posterior discute cuándo se vuelve demasiado alto.

## Cuándo usarlo

- Cuando quienes llaman navegan dos o más niveles dentro de los detalles internos de otro objeto para hacer su trabajo.
- Cuando un cambio en la estructura interna de una clase obliga con regularidad a cambiar llamadores sin relación.
- Cuando la misma cadena de llamadas aparece en varios lugares, lo que señala un comportamiento que le falta al primer objeto.
- En modelos de dominio con comportamiento rico, donde los objetos deberían ser dueños de sus reglas.
- En las fronteras de módulos y servicios, donde quienes llaman deberían depender de una interfaz publicada y no de la composición interna.
- Cuando las pruebas necesitan configuraciones de mocks profundas (un mock que devuelve un mock que devuelve un mock) solo para llegar a lo que se prueba.

## Cuándo no usarlo

- Para las estructuras de datos simples, los registros y los objetos de transferencia de datos cuya estructura es su contrato publicado.
- Para las interfaces fluidas y los builders que devuelven el mismo objeto o un siguiente paso bien definido.
- Para las transformaciones sobre valores de tipos estándar y estables, como cadenas, arrays, fechas y promesas.
- Para los pipelines funcionales donde cada paso devuelve un valor nuevo en lugar de exponer estado interno.
- Cuando obedecer la ley obligaría a poner docenas de métodos que solo reenvían en una clase que entonces se vuelve un [Intermediario innecesario](../intermediario-innecesario/).
- En scripts y consultas desechables donde el grafo de objetos es estable y nadie mantendrá el código.

## Cómo aplicar el principio

- **Busca la cadena.** Una llamada sobre el resultado de una llamada sobre el resultado de una llamada, donde los resultados intermedios son objetos de dominio, es la señal.
- **Pregunta qué quiere quien llama.** Una cadena normalmente calcula una pregunta que el primer objeto podría responder. Dale un método con ese nombre: `subscription.renew()` en lugar de caminar hasta la tarjeta.
- **Mueve el comportamiento hacia los datos.** Si una función lee varios campos de un objeto lejano, la lógica probablemente le pertenece a ese objeto. Esta también es la cura de la [Envidia de funcionalidad](../envidia-de-funcionalidad/).
- **Usa Ocultar delegado con moderación.** La refactorización [Ocultar delegado](../ocultar-delegado/) de Fowler agrega un método en el servidor que reenvía a su delegado. Aplícala donde la necesidad del cliente sea real y estable.
- **Pasa lo que se necesita.** En lugar de pasar un `Order` para que una función escarbe `order.customer.address.postalCode`, pasa el código postal. Los parámetros estrechos reducen lo que sabe la función.
- **Vigila tus dobles de prueba.** Si una prueba unitaria necesita mocks anidados, el código de producción probablemente viola la ley.

## Mal uso y límites

El mal uso más visible es contar puntos. Prohibir `a.b().c()` de forma mecánica proscribe código perfectamente bueno (manejo de cadenas, pipelines de colecciones, builders) e invita a rodeos tontos como asignar cada paso a una variable temporal, lo que conserva el acoplamiento y esconde la cadena.

El fallo opuesto es envolverlo todo. Si cada pregunta sobre un cliente se vuelve un método en `Order`, entonces `Order` crece una gran superficie de métodos que reenvían y cambia cada vez que `Customer` gana una funcionalidad. *Refactoring* de Fowler trata esto como el smell del [Intermediario innecesario](../intermediario-innecesario/), con Eliminar intermediario como cura. No hay una regla que resuelva el equilibrio; juzga por qué lado cambia más a menudo y qué llamadores necesitan el conocimiento.

La ley también interactúa mal con algunos estilos arquitectónicos. En una capa de informes con mucha lectura, navegar el grafo de resultados de una consulta es el punto entero, y convertirlo en objetos ricos en comportamiento no compra nada. Y en un sistema basado en servicios, el espíritu de la ley se expresa mejor como «no dependas del modelo de datos interno de otro servicio» que como reglas sobre llamadas a métodos.

Por último, la ley atiende solo el acoplamiento estructural. Puedes obedecerla a la perfección y aun así tener código fuertemente acoplado, por ejemplo mediante estado mutable compartido o suposiciones sobre el orden temporal.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Quienes llaman dependen de menos clases y de menos estructura interna | Agrega métodos que reenvían, lo que puede inflar las interfaces |
| La reestructuración interna se queda dentro de la clase dueña | Puede empujar responsabilidades sin relación al primer objeto de la cadena |
| Fomenta que el comportamiento viva con los datos que usa | Las interpretaciones de contar puntos prohíben código inofensivo |
| Simplifica las pruebas: menos mocks anidados y menos configuración | Es menos natural para las estructuras de datos y los resultados de consultas |
| Hace que los grafos de objetos sean más fáciles de cambiar y refactorizar | Los métodos envoltorio pueden ocultar dónde se hace de verdad el trabajo |

La tensión central está entre el conocimiento de quien llama y la superficie del servidor. Cada cadena que eliminas mueve conocimiento de muchos llamadores a una sola clase, lo cual es bueno hasta que esa clase se vuelve un conmutador que reenvía cada solicitud. Aplica la ley donde es probable que cambie la estructura interna y donde varios llamadores comparten la misma necesidad; tolera una cadena corta de solo lectura donde la estructura es estable y solo a un llamador le importa.

## Patrones relacionados

- [Ordena, no preguntes](../ordena-no-preguntes/): diles a los objetos qué hacer en lugar de interrogar su estado; seguirlo normalmente cumple la ley.
- [Ocultamiento de información](../ocultamiento-de-información/): el principio más amplio; la LoD oculta cómo está cableado un grafo de objetos.
- [Cadenas de mensajes](../cadenas-de-mensajes/): el code smell que señala una violación.
- [Ocultar delegado](../ocultar-delegado/): la refactorización que elimina una cadena agregando un método que reenvía.
- [Intermediario innecesario](../intermediario-innecesario/): el smell opuesto, cuando se exagera el reenvío.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): un método más interesado en los datos de otro objeto, que a menudo se encuentra al final de una cadena.
- [Bajo acoplamiento](../bajo-acoplamiento/): el principio GRASP que la LoD hace concreto para las llamadas a métodos.
- [Interfaz fluida](../interfaz-fluida/): un diseño deliberado donde las llamadas encadenadas no violan la ley.

## Referencias y lecturas adicionales

- Karl J. Lieberherr, Ian M. Holland y Arthur J. Riel, «Object-Oriented Programming: An Objective Sense of Style», *OOPSLA '88 Proceedings*, ACM, 1988, páginas 323–334. <https://doi.org/10.1145/62083.62113>
- Karl J. Lieberherr e Ian M. Holland, «Assuring Good Style for Object-Oriented Programs», *IEEE Software* 6(5), 1989, páginas 38–48. <https://doi.org/10.1109/52.35588>
- Karl J. Lieberherr, *Adaptive Object-Oriented Software: The Demeter Method with Propagation Patterns*, PWS Publishing, 1996.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, edición del 20.º aniversario, Addison-Wesley, 2019. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 6, «Objects and Data Structures».
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Trata Message Chains, Middle Man, Hide Delegate y Remove Middle Man. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «TellDontAsk», martinfowler.com, 2013. <https://martinfowler.com/bliki/TellDontAsk.html>
- David Bock, «The Paperboy, The Wallet, and The Law of Demeter», un artículo didáctico sobre la ley de amplia circulación.
- Wikipedia, «Law of Demeter». <https://en.wikipedia.org/wiki/Law_of_Demeter>
