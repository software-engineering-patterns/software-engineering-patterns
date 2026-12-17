---
title: Caso especial
slug: caso-especial
category: enterprise-application
kind: pattern
summary: Representa un caso particular, como un cliente faltante, desconocido o borrado, con su propio objeto que implementa la misma interfaz y aporta un comportamiento sensato, para que quienes llaman dejen de verificarlo.
aliases:
  - Special Case
tags:
  - poeaa
  - polymorphism
  - null-handling
  - domain-model
related:
  - objeto-nulo
  - introducir-caso-especial
  - introducir-objeto-nulo
  - tipo-opción
  - reemplazar-condicional-con-polimorfismo
  - tipo-resultado
  - modelo-de-dominio
  - polimorfismo
---
# Caso especial

## Resumen

El caso especial reemplaza una verificación recurrente de «si es el raro, haz otra cosa» por un objeto. Cuando un cliente falta, es desconocido o fue borrado, la búsqueda devuelve un `MissingCustomer` o un `GuestCustomer` que implementa la interfaz normal de cliente y responde cada pregunta con el comportamiento que merece ese caso. Quienes llaman tratan a todos los clientes por igual, y el conocimiento sobre cada caso raro vive en una sola clase en lugar de en docenas de sentencias `if`.

## Intención

Eliminar la lógica condicional duplicada para un caso particular dándole a ese caso su propio subtipo, con un comportamiento correcto para el caso, para que quienes llaman puedan apoyarse en el [polimorfismo](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) en lugar de verificar.

## Problema

Imagina el flujo de pedidos de una tienda en línea. Los pedidos hacen referencia a un cliente, pero no todos los pedidos tienen uno utilizable:

- **Las compras como invitado** no tienen ninguna cuenta de cliente, solo un correo para el recibo.
- **Los clientes borrados** hicieron una solicitud de privacidad; su cuenta se eliminó, pero sus pedidos históricos deben conservarse para la contabilidad.

La búsqueda de clientes devuelve `Customer | null`, y cada consumidor gestiona `null` a su manera:

```typescript
const customer = await customers.findById(order.customerId); // Customer | null
const name = customer ? customer.name : "Guest";
const discount = customer?.tier === "gold" ? 0.1 : 0;
const points = customer ? Math.floor(total / 100) : 0;
if (customer?.marketingOptIn) await newsletter.enroll(customer.email);
const receiptTo = customer?.email ?? order.guestEmail; // undefined for erased customers
```

Las mismas verificaciones aparecen en el servicio de pago, la página de historial de pedidos, el generador de facturas, el proceso de fidelización y la consola de soporte. No coinciden. La página de historial dice «Invitado» para los clientes borrados, lo cual es incorrecto y confunde al personal de soporte. El generador de facturas olvidó la verificación por completo y falla con los clientes borrados una vez al mes. El proceso de fidelización les da puntos a los invitados porque alguien escribió `customer?.points ?? 0` en un lugar y `customer ? ... : 0` en otro. Agregar un tercer caso raro («cuenta de cliente suspendida») implicaría encontrar y editar cada una de esas verificaciones.

Tony Hoare llamó a la referencia nula su «error de mil millones de dólares»; esta es la versión cotidiana y local de ese error. El [puntero nulo](https://en.wikipedia.org/wiki/Null_pointer) no es realmente el problema aquí. El problema es que el caso especial tiene comportamiento, y ese comportamiento se está reinventando en cada lugar donde se llama.

## Contexto y fuerzas

- **El caso se repite.** Muchos de quienes llaman necesitan gestionar la misma situación inusual.
- **La gestión es mayormente la misma en todas partes.** «Los invitados no reciben descuento ni ganan puntos» es una regla de negocio, no una decisión de cada pantalla.
- **Puede haber varios casos especiales**, cada uno con reglas distintas: un invitado todavía tiene una dirección para el recibo; un cliente borrado no.
- **Algunos de quienes llaman realmente necesitan saberlo.** La consola de soporte debe decir «borrado» claramente, y algunos flujos deben negarse a continuar.
- **Los valores por defecto silenciosos pueden ocultar bugs.** Un objeto que responde «cero» en silencio puede enmascarar un problema real de datos que debería haber fallado de forma ruidosa.
- **Los tipos deberían ayudar.** En TypeScript, un tipo de retorno anulable obliga a verificar; un caso especial elimina la necesidad de hacerlo, lo cual es bueno solo si el comportamiento por defecto es el correcto.

## Solución

Crea una subclase (u otra implementación de la misma interfaz) por cada caso especial, y devuelve una instancia de ella dondequiera que surja el caso en lugar de devolver `null`, un valor mágico o un error. Cada clase de caso especial responde cada método con el comportamiento que merece ese caso: un nombre para mostrar, un descuento de cero, ninguna dirección de marketing, etcétera.

Los participantes son:

- **Interfaz común**: lo que puede hacer cualquier cliente, como `displayName()`, `loyaltyDiscountRate()`, `pointsFor(total)`.
- **Implementación normal**: lo real, como `RegisteredCustomer`.
- **Casos especiales**: una clase por caso, como `GuestCustomer` y `ErasedCustomer`, cada una con su propio comportamiento.
- **Productor**: el repositorio, la fábrica o el buscador que decide qué objeto devolver. Es el único lugar que sabe detectar cada caso.

En *Patterns of Enterprise Application Architecture* (PoEAA), Fowler describe el caso especial como una subclase que ofrece comportamiento especial para casos particulares, y nombra al [Objeto nulo](../objeto-nulo/) como un caso especial del caso especial. Vale la pena tener clara la diferencia:

- Un **objeto nulo** ocupa el lugar de «nada» y no hace nada: un logger que descarta los mensajes, un descuento que resta cero. Normalmente hay uno, y es neutral.
- Un **caso especial** ocupa el lugar de una situación significativa del dominio y hace algo específico de ella. Puede haber varios (faltante, desconocido, invitado, borrado, suspendido), y cada uno puede tener comportamiento real, como la dirección para el recibo de un invitado o la etiqueta «Excliente» de un cliente borrado.

La idea es más antigua que los objetos: la aritmética de coma flotante IEEE 754 tiene sus propios casos especiales en [NaN](https://en.wikipedia.org/wiki/NaN) y los infinitos: valores especiales que fluyen por la aritmética sin romperla.

## Estructura

```mermaid
classDiagram
    class Customer {
        <<interface>>
        +kind: string
        +displayName() string
        +loyaltyDiscountRate() number
        +pointsFor(totalCents) number
        +receiptAddress() string
        +marketingAddress() string
    }
    class RegisteredCustomer
    class GuestCustomer
    class ErasedCustomer
    class CustomerDirectory {
        +forOrder(order) Promise~Customer~
    }
    Customer <|.. RegisteredCustomer
    Customer <|.. GuestCustomer
    Customer <|.. ErasedCustomer
    CustomerDirectory ..> Customer : always returns one
```

`CustomerDirectory` es el único código que decide qué caso corresponde. Nunca devuelve `null`. Quienes llaman trabajan con la interfaz `Customer`, y cada implementación responde a su manera. La propiedad `kind` sigue disponible para quien, rara vez, debe distinguir los casos, como la consola de soporte.

## Ejemplo

La interfaz y la implementación normal:

```typescript
export interface Customer {
  readonly kind: "registered" | "guest" | "erased";
  displayName(): string;
  loyaltyDiscountRate(): number;
  pointsFor(totalCents: number): number;
  receiptAddress(): string | undefined;
  marketingAddress(): string | undefined;
}

type Tier = "standard" | "silver" | "gold";
const TIER_DISCOUNT: Record<Tier, number> = { standard: 0, silver: 0.05, gold: 0.1 };

export class RegisteredCustomer implements Customer {
  readonly kind = "registered";

  constructor(
    readonly id: string,
    private readonly name: string,
    private readonly email: string,
    private readonly tier: Tier,
    private readonly marketingOptIn: boolean,
  ) {}

  displayName(): string { return this.name; }
  loyaltyDiscountRate(): number { return TIER_DISCOUNT[this.tier]; }
  pointsFor(totalCents: number): number { return Math.floor(totalCents / 100); }
  receiptAddress(): string { return this.email; }
  marketingAddress(): string | undefined { return this.marketingOptIn ? this.email : undefined; }
}
```

Dos casos especiales, cada uno con sus propias reglas. Un invitado todavía recibe un recibo; un cliente borrado no recibe nada que pueda identificarlo. El caso borrado no tiene estado, así que una sola instancia congelada sirve para todos.

```typescript
export class GuestCustomer implements Customer {
  readonly kind = "guest";

  constructor(private readonly checkoutEmail: string) {}

  displayName(): string { return "Guest"; }
  loyaltyDiscountRate(): number { return 0; }      // loyalty requires an account
  pointsFor(): number { return 0; }
  receiptAddress(): string { return this.checkoutEmail; }
  marketingAddress(): undefined { return undefined; } // no consent was ever given
}

export class ErasedCustomer implements Customer {
  static readonly instance: ErasedCustomer = Object.freeze(new ErasedCustomer());
  readonly kind = "erased";

  private constructor() {}

  displayName(): string { return "Former customer"; }
  loyaltyDiscountRate(): number { return 0; }
  pointsFor(): number { return 0; }
  receiptAddress(): undefined { return undefined; }
  marketingAddress(): undefined { return undefined; }
}
```

El productor es el único lugar que detecta cada caso:

```typescript
export interface Order {
  id: string;
  customerId: string | null; // null for guest checkout
  guestEmail: string | null;
  subtotalCents: number;
}

interface CustomerRow { id: string; name: string; email: string; tier: Tier; marketing_opt_in: boolean }
interface CustomerStore { findRow(id: string): Promise<CustomerRow | undefined> }

export class CustomerDirectory {
  constructor(private readonly store: CustomerStore) {}

  async forOrder(order: Order): Promise<Customer> {
    if (order.customerId === null) {
      if (!order.guestEmail) throw new Error(`Guest order ${order.id} has no email; data is corrupt`);
      return new GuestCustomer(order.guestEmail);
    }
    const row = await this.store.findRow(order.customerId);
    if (!row) return ErasedCustomer.instance;
    return new RegisteredCustomer(row.id, row.name, row.email, row.tier, row.marketing_opt_in);
  }
}
```

Quienes llaman ahora se leen como las reglas de negocio que implementan, sin verificaciones de ausencia:

```typescript
interface Mailer { send(to: string, subject: string, body: string): Promise<void> }
interface Newsletter { enroll(email: string): Promise<void> }

interface Confirmation { greeting: string; totalCents: number; pointsEarned: number }

export async function confirmOrder(
  order: Order,
  directory: CustomerDirectory,
  mailer: Mailer,
  newsletter: Newsletter,
): Promise<Confirmation> {
  const customer = await directory.forOrder(order);

  const discountCents = Math.round(order.subtotalCents * customer.loyaltyDiscountRate());
  const totalCents = order.subtotalCents - discountCents;
  const pointsEarned = customer.pointsFor(totalCents);
  const greeting = `Thanks, ${customer.displayName()}!`;

  const receiptTo = customer.receiptAddress();
  if (receiptTo) await mailer.send(receiptTo, `Order ${order.id}`, `${greeting} Total: ${totalCents / 100}`);

  const marketingTo = customer.marketingAddress();
  if (marketingTo) await newsletter.enroll(marketingTo);

  return { greeting, totalCents, pointsEarned };
}
```

Quedan dos verificaciones, sobre las direcciones del recibo y de marketing, y eso es honesto: una dirección es un dato genuinamente opcional, así que el método dice `string | undefined` y aplica la disciplina del [Tipo opción](../tipo-opción/). Lo que desapareció es cada verificación que existía solo para aportar un comportamiento específico del caso. Agregar un `SuspendedCustomer` después implica una clase nueva y una rama nueva en `CustomerDirectory`; `confirmOrder`, la página de historial y el generador de facturas no cambian.

La consola de soporte, que debe distinguir los casos, usa `kind` con un `switch` exhaustivo para que el compilador señale cualquier caso nuevo:

```typescript
function supportLabel(customer: Customer): string {
  switch (customer.kind) {
    case "registered": return customer.displayName();
    case "guest": return `Guest checkout (receipt to ${customer.receiptAddress()})`;
    case "erased": return "Account erased at customer request";
  }
}
```

## Cuándo usarlo

- Muchos de quienes llaman verifican el mismo caso particular (faltante, desconocido, invitado, por defecto, expirado) y luego hacen lo mismo.
- El caso tiene comportamiento de dominio significativo, como una etiqueta, una regla de precios o una decisión de elegibilidad, no solo «saltar».
- Existen varios casos especiales distintos, cada uno con sus propias reglas, y las verificaciones para ellos se están extendiendo.
- Quieres agregar casos especiales nuevos después sin tocar a cada quien llama.
- Una consulta siempre debe devolver algo utilizable, como en las búsquedas para mostrar o para informes donde «no encontrado» es un resultado normal.

## Cuándo no usarlo

- La ausencia es un error que quien llama debe gestionar, como un pago para un cliente que debería existir. Devolver un sustituto inofensivo ocultaría un bug; lanza una excepción o devuelve un [Tipo resultado](../tipo-resultado/).
- Quienes llaman realmente difieren en cómo tratan el caso. Entonces un [Tipo opción](../tipo-opción/) (o un tipo anulable con verificaciones estrictas de nulos) es más honesto: obliga a cada quien llama a decidir.
- Solo uno o dos lugares verifican el caso. Un condicional es más simple que una jerarquía de clases.
- El «valor por defecto sensato» no es sensato para cada método. Si la mitad de los métodos del caso especial lanzan «no soportado», la abstracción está mal.
- Cuando el caso especial tendría que hacerse pasar por una entidad en las escrituras, como guardarla o actualizarla. Los casos especiales son mejores para las lecturas y las decisiones, no para la persistencia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina los condicionales duplicados entre muchos de quienes llaman | Puede ocultar errores genuinos detrás de valores por defecto plausibles |
| El comportamiento específico de cada caso vive en una clase por caso | Más clases, y quienes llaman no pueden ver de un vistazo que un caso es especial |
| Los casos nuevos se agregan sin editar a quienes llaman | Cada método de la interfaz necesita una respuesta correcta para cada caso |
| Quienes llaman se leen como reglas de negocio, sin verificaciones defensivas | La identidad y la igualdad requieren cuidado: dos invitados no son el mismo cliente |
| Se combina de forma natural con verificaciones de tipos exhaustivas donde se necesita distinguir | Depurar «¿por qué el descuento es cero?» implica saber que se devolvió un caso especial |

La tensión central está entre la comodidad para quienes llaman y la visibilidad del caso. Un caso especial deja limpio el camino común, pero por diseño hace que el caso inusual parezca normal. Eso es exactamente lo correcto cuando el negocio tiene una respuesta definida para el caso (los invitados no reciben descuento) y peligroso cuando el caso señala un problema (un registro de cliente que debería existir pero no existe). Usa el caso especial donde el dominio mismo tiene un nombre y reglas para la situación, conserva un `kind` o una propiedad parecida para los pocos lugares que deben distinguir los casos, y sigue devolviendo errores o tipos opción donde la ausencia exige una decisión.

## Notas de implementación

- **Detecta el caso en un solo lugar.** El repositorio, el buscador o la fábrica que crea el caso especial debería ser el único código que sabe reconocerlo.
- **Dale a cada caso un nombre del dominio.** `GuestCustomer` y `ErasedCustomer` dicen más que `NullCustomer`. Si no puedes nombrar el caso en el lenguaje del negocio, puede que sea un objeto nulo, o que no sea un caso en absoluto.
- **Expón un discriminador con moderación.** Una propiedad `kind` (o la consulta `isNull` o `isUnknown` de Fowler) permite que los pocos que deben distinguir los casos lo hagan. Si la mayoría de quienes llaman la verifican, el patrón no está ayudando.
- **Comparte las instancias sin estado.** Un caso especial sin campos puede ser una sola instancia congelada, como `ErasedCustomer.instance`.
- **Ten cuidado con la igualdad y la identidad.** Los casos especiales normalmente no tienen id. El código que agrupa los pedidos por cliente no debe juntar a todos los invitados como si fueran un solo cliente.
- **No persistas los casos especiales como si fueran entidades.** Evita que un `GuestCustomer` se pase a un método de guardado, por ejemplo, manteniendo las operaciones de escritura solo en el tipo de entidad concreto.
- **Prueba cada método de cada caso.** Cada caso especial es una implementación completa de la interfaz; un valor por defecto faltante o equivocado es un bug de negocio.
- **Alternativa en TypeScript.** Con una unión discriminada y un `switch` exhaustivo, puedes mantener los casos como datos simples y poner el comportamiento en funciones. Eso devuelve los condicionales a las funciones, pero los mantiene verificados por el compilador. Elige objetos cuando el comportamiento por caso es rico y crece; elige una unión cuando los casos son pocos y estables.
- **Llega mediante refactorización.** [Introducir caso especial](../introducir-caso-especial/) (de *Refactoring* de Fowler, segunda edición) e [Introducir objeto nulo](../introducir-objeto-nulo/) describen la ruta paso a paso desde las verificaciones dispersas hasta el patrón, que es un uso dirigido de [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/).

## Usos conocidos

- El framework de autenticación de Django asigna a `request.user` un objeto `AnonymousUser` cuando nadie ha iniciado sesión. Implementa la interfaz de usuario con comportamiento especial (por ejemplo, `is_authenticated` es falso y no tiene permisos), así que las vistas no necesitan verificar si falta el usuario.
- Spring Security puede llenar el contexto de seguridad con un token de autenticación anónima para las solicitudes no autenticadas, así que el código de seguridad siempre tiene un objeto de autenticación que inspeccionar.
- La aritmética de coma flotante IEEE 754 define NaN y el infinito positivo y negativo como valores especiales que se propagan por los cálculos en lugar de detenerlos.
- `Collections.emptyList()` de Java y métodos parecidos devuelven colecciones vacías compartidas e inmutables, para que quienes llaman puedan iterar sin verificar `null`.

## Patrones relacionados

- [Objeto nulo](../objeto-nulo/): el caso especial más simple, un sustituto neutral de «no hacer nada» para la ausencia; el caso especial lo generaliza a casos significativos y posiblemente múltiples.
- [Introducir caso especial](../introducir-caso-especial/): la refactorización que reemplaza las verificaciones repetidas por un objeto de caso especial.
- [Introducir objeto nulo](../introducir-objeto-nulo/): la refactorización para la variante del objeto nulo.
- [Tipo opción](../tipo-opción/): la elección opuesta, que hace explícita la ausencia para que cada quien llama deba gestionarla.
- [Tipo resultado](../tipo-resultado/): úsalo cuando el «caso especial» es en realidad un fallo al que quien llama debe reaccionar.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la técnica general que el caso especial aplica a una condición recurrente.
- [Polimorfismo](../polimorfismo/): el principio GRASP de asignar el comportamiento que varía a los tipos que varían.
- [Modelo de dominio](../modelo-de-dominio/): los casos especiales son más valiosos en un modelo de dominio rico, donde los casos llevan reglas de negocio reales.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, «Special Case». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Special Case», resumen del catálogo en martinfowler.com. <https://martinfowler.com/eaaCatalog/specialCase.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Consulta «Introduce Special Case». <https://refactoring.com/catalog/introduceSpecialCase.html>
- Bobby Woolf, «Null Object», en Robert C. Martin, Dirk Riehle y Frank Buschmann (editores), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Consulta «Introduce Null Object».
- Documentación de Django, «django.contrib.auth», incluido el objeto `AnonymousUser`. <https://docs.djangoproject.com/en/stable/ref/contrib/auth/>
- Referencia de Spring Security, «Anonymous Authentication». <https://docs.spring.io/spring-security/reference/servlet/authentication/anonymous.html>
- Wikipedia, «Null object pattern». <https://en.wikipedia.org/wiki/Null_object_pattern>
