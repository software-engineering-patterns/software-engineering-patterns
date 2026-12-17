---
title: Madre de objetos
slug: madre-de-objetos
category: testing
kind: pattern
summary: Reúne en una sola fábrica que cualquier prueba puede llamar la creación de objetos de prueba ya hechos y con nombre (como «un cliente fiel» o «una factura vencida»).
aliases:
  - Fábrica de objetos de prueba
  - Fábrica de fixtures
  - Object Mother
  - Test object factory
  - Fixture factory
tags:
  - test-fixtures
  - test-data
  - unit-testing
  - test-readability
related:
  - constructor-de-datos-de-prueba
  - fixture-nuevo
  - fixture-compartido
  - objeto-ficticio
  - método-de-fábrica
  - constructor
  - prueba-en-cuatro-fases
  - prueba-frágil
---
# Madre de objetos

## Resumen

Una madre de objetos es una función auxiliar de pruebas, normalmente una clase o un módulo de funciones fábrica, que entrega objetos de ejemplo completamente formados con nombres fáciles de recordar: `CustomerMother.loyalCustomer()`, `InvoiceMother.overdueInvoice()`. Las pruebas le piden a la madre el tipo de objeto que necesitan en lugar de construirlo campo por campo. La preparación se encoge, los ejemplos se convierten en un vocabulario compartido del equipo, y los cambios en cómo se construyen los objetos ocurren en un solo lugar en lugar de en cientos.

## También conocido como

Fábrica de objetos de prueba, fábrica de fixtures. En el vocabulario de Gerard Meszaros, una madre de objetos es una colección de métodos de creación que se usan para la preparación delegada. Martin Fowler señala que el nombre se acuñó en un proyecto de Thoughtworks alrededor del cambio de siglo.

## Intención

Centralizar la construcción de objetos de prueba realistas detrás de métodos fábrica que revelan la intención, para que las pruebas sigan siendo cortas, usen ejemplos consistentes y queden aisladas de los cambios en los constructores y los campos obligatorios.

## Problema

Una plataforma de pedidos tiene un `OrderApprovalService` que decide si aprobar, retener o rechazar un pedido según el historial del cliente: cuánto tiempo lleva como cliente, su gasto acumulado, si tiene facturas vencidas y su límite de crédito. Un `Customer` tiene quince campos, varios de ellos objetos anidados como `Address` y `BillingProfile`.

La primera prueba construye un cliente en veinte líneas. La segunda copia esas veinte líneas y cambia dos. Para la prueba cuarenta, repartidas en seis archivos, hay cuarenta clientes ligeramente distintos, y nadie puede saber de un vistazo qué campos le importan a cada prueba. Después, el equipo de producto hace obligatorio `taxId` para los clientes empresariales, y cuarenta pruebas dejan de compilar. Arreglarlas lleva una tarde, y en dos lugares alguien llena el campo nuevo con un valor que, por accidente, cambia lo que la prueba verificaba.

La duplicación duele de tres formas. Las pruebas son largas, así que su punto queda escondido. El conocimiento sobre la construcción está disperso, así que cada cambio del modelo se propaga por la suite. Y los ejemplos son inconsistentes, así que «un cliente normal» significa algo distinto en cada archivo.

## Contexto y fuerzas

- **Los objetos del dominio son ricos.** Los objetos realistas tienen muchos campos obligatorios y partes anidadas.
- **A la mayoría de las pruebas les importan uno o dos atributos.** El resto solo necesita ser válido.
- **La construcción cambia con el tiempo.** Llegan con regularidad nuevos campos obligatorios, propiedades renombradas y reglas de validación.
- **A los equipos les sirven los ejemplos compartidos.** Un elenco conocido de personajes («Nadia, que se registró ayer») agiliza las pruebas y las conversaciones.
- **Los ejemplos compartidos crean acoplamiento.** Cuando muchas pruebas dependen de los datos exactos de un objeto predefinido, cambiar esos datos es arriesgado.
- **La variación se multiplica.** Cada objeto ligeramente distinto que necesita una prueba te tienta a añadir otro método fábrica.

## Solución

Crea un módulo o una clase, uno por cada tipo principal del dominio, cuyos métodos devuelvan objetos nuevos, válidos y completamente poblados que representen escenarios conocidos. Dale a cada método un nombre que diga qué tiene de especial el objeto, no cómo se construye. Las pruebas llaman a la madre y después ajustan el objeto devuelto si necesitan un pequeño cambio.

Los participantes son:

- **Madre de objetos**: la fábrica, por ejemplo `CustomerMother`, con métodos como `newCustomer()`, `loyalCustomer()`, `customerWithOverdueInvoice()`.
- **Objetos predefinidos (personas)**: los ejemplos con nombre que produce la madre. Fowler los compara con las personas del diseño centrado en el usuario: el equipo aprende quiénes son.
- **Prueba**: pide objetos a la madre y declara solo lo que importa para su propio caso.
- **Clases del dominio**: los tipos de producción cuya construcción esconde la madre.

La madre es una colección de [métodos de fábrica](https://en.wikipedia.org/wiki/Factory_method_pattern), no una caché. Cada llamada devuelve un objeto nuevo, así que las pruebas que usan la madre siguen obteniendo un [Fixture nuevo](../fixture-nuevo/) en lugar de compartir uno por accidente.

## Estructura

```mermaid
classDiagram
    class CustomerMother {
        +newCustomer() Customer
        +loyalCustomer() Customer
        +customerWithOverdueInvoice() Customer
        +businessCustomer() Customer
    }
    class OrderMother {
        +smallOrderFor(customer) Order
        +largeOrderFor(customer) Order
    }
    class Customer
    class Order
    class OrderApprovalServiceTest
    OrderApprovalServiceTest ..> CustomerMother : asks for personas
    OrderApprovalServiceTest ..> OrderMother
    CustomerMother ..> Customer : creates
    OrderMother ..> Order : creates
```

Las pruebas dependen de las madres, y las madres dependen de los constructores del dominio. Cuando cambia un constructor, solo hay que actualizar las madres. Las madres pueden llamarse entre sí, así que `OrderMother.largeOrderFor` acepta un cliente de `CustomerMother` en lugar de inventar uno propio.

## Ejemplo

Los tipos del dominio y el servicio que se prueba:

```typescript
export interface Address {
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  kind: "consumer" | "business";
  taxId?: string;
  shippingAddress: Address;
  joinedOn: Date;
  lifetimeSpendCents: number;
  overdueInvoiceCount: number;
  creditLimitCents: number;
}

export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
}

export type Decision = { outcome: "approve" } | { outcome: "hold" | "reject"; reason: string };

export class OrderApprovalService {
  constructor(private readonly today: () => Date) {}

  decide(customer: Customer, order: Order): Decision {
    if (customer.overdueInvoiceCount > 0) return { outcome: "reject", reason: "overdue invoices" };
    if (order.totalCents > customer.creditLimitCents) return { outcome: "hold", reason: "over credit limit" };

    const tenureDays = (this.today().getTime() - customer.joinedOn.getTime()) / 86_400_000;
    const isNew = tenureDays < 30;
    if (isNew && order.totalCents > 50_000) return { outcome: "hold", reason: "large first-month order" };

    return { outcome: "approve" };
  }
}
```

Las madres. Cada método devuelve un objeto nuevo, construido sobre una sola base válida, y cada nombre dice qué hace interesante a esa persona. Un reloj compartido mantiene estables las fechas.

```typescript
export const TEST_TODAY = new Date("2026-09-15T12:00:00Z");
const daysAgo = (n: number) => new Date(TEST_TODAY.getTime() - n * 86_400_000);

let sequence = 0;
const nextId = (prefix: string) => `${prefix}_${++sequence}`;

export const CustomerMother = {
  /** Nadia: an ordinary consumer in good standing who joined about a year ago. */
  regularCustomer(): Customer {
    return {
      id: nextId("cus"),
      name: "Nadia Haddad",
      email: "nadia@example.com",
      kind: "consumer",
      shippingAddress: { line1: "12 Harbour Street", city: "Halifax", postalCode: "B3H 1A1", country: "CA" },
      joinedOn: daysAgo(380),
      lifetimeSpendCents: 120_000,
      overdueInvoiceCount: 0,
      creditLimitCents: 200_000,
    };
  },

  /** Signed up three days ago, no purchase history. */
  newCustomer(): Customer {
    return { ...this.regularCustomer(), name: "Leo Brandt", email: "leo@example.com", joinedOn: daysAgo(3), lifetimeSpendCents: 0 };
  },

  /** Long-standing, high spending, generous limit. */
  loyalCustomer(): Customer {
    return { ...this.regularCustomer(), joinedOn: daysAgo(2_000), lifetimeSpendCents: 4_500_000, creditLimitCents: 1_000_000 };
  },

  customerWithOverdueInvoice(): Customer {
    return { ...this.regularCustomer(), overdueInvoiceCount: 1 };
  },

  businessCustomer(): Customer {
    return { ...this.regularCustomer(), name: "Northwind Traders", kind: "business", taxId: "CA123456789RT0001" };
  },
};

export const OrderMother = {
  smallOrderFor(customer: Customer): Order {
    return { id: nextId("ord"), customerId: customer.id, totalCents: 4_999 };
  },
  largeOrderFor(customer: Customer): Order {
    return { id: nextId("ord"), customerId: customer.id, totalCents: 75_000 };
  },
};
```

Las pruebas se leen casi como las reglas de negocio que verifican. Donde una prueba necesita una variación que la madre no ofrece, cambia un campo y lo dice.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const service = new OrderApprovalService(() => TEST_TODAY);

test("a regular customer's small order is approved", () => {
  const nadia = CustomerMother.regularCustomer();
  assert.deepEqual(service.decide(nadia, OrderMother.smallOrderFor(nadia)), { outcome: "approve" });
});

test("a brand-new customer's large order is held for review", () => {
  const leo = CustomerMother.newCustomer();
  assert.deepEqual(service.decide(leo, OrderMother.largeOrderFor(leo)), { outcome: "hold", reason: "large first-month order" });
});

test("a loyal customer's large order is approved", () => {
  const loyal = CustomerMother.loyalCustomer();
  assert.equal(service.decide(loyal, OrderMother.largeOrderFor(loyal)).outcome, "approve");
});

test("any overdue invoice means rejection, even for small orders", () => {
  const customer = CustomerMother.customerWithOverdueInvoice();
  assert.equal(service.decide(customer, OrderMother.smallOrderFor(customer)).outcome, "reject");
});

test("orders above the credit limit are held", () => {
  const customer = { ...CustomerMother.regularCustomer(), creditLimitCents: 10_000 }; // tweak: tight limit
  const order = { ...OrderMother.smallOrderFor(customer), totalCents: 12_000 };
  assert.deepEqual(service.decide(customer, order), { outcome: "hold", reason: "over credit limit" });
});
```

Cuando el negocio hace obligatorio `taxId` para los clientes empresariales, solo cambia `businessCustomer()`. Cuando `Customer` gana un campo obligatorio `preferredLanguage`, solo cambia `regularCustomer()`, y todas las demás personas heredan la actualización.

Fíjate, sin embargo, en la última prueba. Sus ajustes son sintaxis de spread sobre un objeto predefinido. Eso funciona, pero si muchas pruebas necesitan muchas variaciones, la madre o bien crece con docenas de métodos casi duplicados (`regularCustomerWithLowLimit`, `regularCustomerInGermany`, `newBusinessCustomerWithLowLimit`) o bien las pruebas acumulan ajustes improvisados. Ese es el punto en el que un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/) sirve mejor: `aCustomer().joinedDaysAgo(3).withCreditLimit(10_000).build()`. Muchos equipos combinan los dos, con métodos de la madre que devuelven constructores preconfigurados.

## Cuándo usarlo

- Muchas pruebas en varios archivos necesitan objetos del dominio parecidos y válidos.
- Construir un objeto válido requiere más de unas cuantas líneas, o requiere objetos anidados.
- El dominio tiene escenarios naturales y recurrentes de los que habla el equipo: cliente nuevo, cliente fiel, cuenta vencida, cuenta empresarial.
- Los constructores o los campos obligatorios cambian a menudo, y quieres absorber esos cambios en un solo lugar.
- Quieres que las pruebas se lean como reglas de negocio, con una preparación que diga qué tipo de objeto está involucrado en lugar de cómo se construye.

## Cuándo no usarlo

- Cada prueba necesita una combinación distinta de atributos. Un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/) gestiona la variación combinatoria sin una explosión de métodos.
- El objeto es simple, como un objeto de valor pequeño. Un literal en la prueba es más claro que ir a buscar una función auxiliar.
- El parámetro es irrelevante para la prueba. Pasa un [Objeto ficticio](../objeto-ficticio/) en lugar de una persona completamente poblada cuyos detalles invitan a malinterpretarla.
- Las aserciones de la prueba dependen de detalles escondidos dentro de la madre (un límite de crédito específico, una fecha de alta específica). Declara esos detalles en la prueba o usa un constructor, o la prueba se convierte en una prueba oscura con una precondición «misteriosa».
- La madre entregaría la misma instancia a cada llamador. Eso la convierte en un [Fixture compartido](../fixture-compartido/) mutable; haz que devuelva objetos nuevos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Preparación de pruebas corta y legible | Las pruebas se acoplan a los datos exactos dentro de los objetos predefinidos |
| Un solo lugar para absorber los cambios de constructores y validaciones | Las madres tienden a acumular muchos métodos casi duplicados |
| Ejemplos consistentes y fáciles de recordar que comparte el equipo | Los valores importantes se esconden dentro de la madre, fuera de la vista de quien lee |
| Produce objetos válidos por defecto, lo que reduce los bugs por fixtures inválidos | Ajustar objetos predefinidos de forma improvisada reintroduce la preparación dispersa |
| Fácil de adoptar de forma incremental en una suite existente | Cambiar una persona popular puede romper muchas pruebas sin relación |

La tensión central es comodidad frente a explicitud. Una madre hace que la preparación no cueste esfuerzo escondiendo los detalles, y ese es justamente el problema cuando los detalles escondidos son de los que depende una prueba. Mantén estables y aburridas las personas de la madre, pon en la prueba misma cualquier valor del que dependa una aserción, y recurre a un constructor cuando crezca la variación. El consejo de Fowler de ajustar un objeto predefinido existente en lugar de añadir uno nuevo mantiene el elenco pequeño y conocido, y esa familiaridad es una gran parte del valor del patrón.

## Notas de implementación

- **Devuelve objetos nuevos cada vez.** Una madre que guarda instancias en caché comparte estado mutable entre pruebas.
- **Nombra a las personas por lo que las hace especiales.** `customerWithOverdueInvoice` le gana a `customer3`. Los nombres de persona (Nadia, Leo) ayudan en la conversación, pero el nombre del método aun así debería declarar el escenario.
- **Construye las variantes a partir de una sola base.** Deriva cada persona de `regularCustomer()` para que un nuevo campo obligatorio se añada una sola vez.
- **Haz explícitos los valores de las aserciones.** Si una prueba verifica que el impuesto es el 20 por ciento del total, fija el total en la prueba aunque la madre hubiera dado uno.
- **Fija el tiempo y la identidad.** Usa un «hoy» fijo e IDs deterministas para que las edades y los identificadores de las personas no se muevan entre ejecuciones.
- **Una madre por agregado.** `CustomerMother`, `OrderMother`, `InvoiceMother`. Deja que se llamen entre sí para construir grafos consistentes.
- **Gradúate a los constructores.** Cuando una madre necesite parámetros para muchos campos, convierte esos métodos en preajustes de constructor: `CustomerMother.loyal()` devuelve un constructor que puedes ajustar antes de `build()`.

## Usos conocidos

- Peter Schuh y Stephanie Punke describieron el patrón en un artículo en XP Universe 2001, a partir de su experiencia en proyectos.
- factory_bot de Ruby (antes factory_girl) usa fábricas con nombre y traits que cumplen el papel de madres de objetos, combinados con sobrescrituras al estilo constructor.
- factory_boy de Python y bibliotecas de JavaScript como Fishery ofrecen fábricas declarativas que mezclan las ideas de la madre de objetos y del constructor.
- Los fixtures YAML de Rails les dan a los registros nombres fáciles de recordar (`users(:david)`) con el mismo espíritu de personas, aunque como un fixture compartido respaldado por base de datos en lugar de objetos nuevos.

## Patrones relacionados

- [Constructor de datos de prueba](../constructor-de-datos-de-prueba/): la alternativa principal, que gestiona la variación con sobrescrituras fluidas; a menudo se combina con las madres.
- [Fixture nuevo](../fixture-nuevo/): una madre es una herramienta de preparación delegada para construir fixtures nuevos.
- [Fixture compartido](../fixture-compartido/): en lo que se convierte una madre si guarda instancias en caché; evítalo.
- [Objeto ficticio](../objeto-ficticio/): la opción correcta cuando un parámetro es irrelevante, en lugar de una persona completa.
- [Método de fábrica](../método-de-fábrica/): la idea creacional que una madre aplica a los datos de prueba.
- [Constructor](../constructor/): el patrón creacional detrás de los constructores de datos de prueba.
- [Prueba en cuatro fases](../prueba-en-cuatro-fases/): las madres acortan la fase de preparación.
- [Prueba frágil](../prueba-frágil/): el riesgo cuando muchas pruebas dependen del contenido exacto de los objetos predefinidos.

## Referencias y lecturas adicionales

- Peter Schuh y Stephanie Punke, «ObjectMother: Easing Test Object Creation in XP», XP Universe, 2001.
- Martin Fowler, «ObjectMother», martinfowler.com, 2006. <https://martinfowler.com/bliki/ObjectMother.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Cubre los métodos de creación y la preparación delegada. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, «Creation Method», xunitpatterns.com. <http://xunitpatterns.com/Creation%20Method.html>
- Nat Pryce, «Test Data Builders: an alternative to the Object Mother pattern», natpryce.com, 2007.
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009, capítulo 22, «Constructing Complex Test Data». <http://www.growing-object-oriented-software.com/>
- Martin Fowler, «TestDouble», martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Microsoft, «Unit testing best practices for .NET», Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
