---
title: Objeto nulo
slug: objeto-nulo
category: object-oriented-design
kind: pattern
summary: Representa la ausencia de un colaborador con un objeto que implementa la interfaz esperada y no hace nada, para que quienes llaman nunca tengan que verificar si es nulo.
aliases:
  - Nada activa
  - Stub (informal)
  - Null Object
  - Active Nothing
tags:
  - polymorphism
  - null-safety
  - behavioral
  - simplification
related:
  - caso-especial
  - introducir-objeto-nulo
  - estrategia
  - tipo-opción
  - singleton
  - alternativa-de-respaldo
  - inyección-de-dependencias
  - reemplazar-condicional-con-polimorfismo
---
# Objeto nulo

## Resumen

Un Objeto nulo es una implementación de una interfaz cuyos métodos no hacen nada, o devuelven valores neutros, para que pueda ocupar el lugar de un colaborador real que falta. En lugar de guardar `null` y envolver cada uso en `if (x)`, guardas un `NoDiscount` o un `SilentLogger` y lo llamas como a cualquier otra implementación. Los condicionales desaparecen porque el [polimorfismo](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) responde por ti la pregunta «¿hay uno?».

## También conocido como

Nada activa (Active Nothing), un nombre que aparece en parte de la literatura de patrones para la misma idea. A veces se les llama «stubs» a los objetos nulos, pero en el vocabulario de las pruebas un [Doble de prueba](../doble-de-prueba/) es una idea distinta.

## Intención

Proporcionar un sustituto para un objeto que falta que tenga la misma interfaz y un comportamiento deliberadamente neutro, para que los clientes puedan tratar de forma uniforme «ausente» y «presente».

## Problema

Tu checkout calcula un total a partir de un carrito, una promoción opcional, una cuenta de fidelización opcional y un log de auditoría opcional. Los invitados no tienen cuenta de fidelización, la mayoría de los carritos no tienen promoción y el log de auditoría solo está habilitado para algunos comercios. Cada uno de esos colaboradores «opcionales» es `null` cuando falta:

```typescript
function total(cart: Cart, promo: Promotion | null, loyalty: LoyaltyAccount | null, audit: AuditLog | null): number {
  let amount = cart.subtotalCents;
  if (promo) amount -= promo.discountFor(cart);
  if (loyalty && loyalty.tier !== "none") amount -= loyalty.redeemablePoints() / 10;
  if (audit) audit.record("total", { amount });
  if (loyalty) loyalty.accruePoints(amount);
  return amount;
}
```

Cinco verificaciones en ocho líneas, y las mismas verificaciones se repiten en el generador de recibos, en el correo de confirmación del pedido y en el flujo de reembolsos. El mes pasado alguien olvidó una: un reembolso de un invitado llamó a `loyalty.reversePoints()` sobre `null` y lanzó un error en producción. Tony Hoare llamó a la referencia nula su «error de mil millones de dólares»; esta es una pequeña cuota de él. La regla «sin promoción no hay descuento» es una regla de negocio, y está repartida por cada lugar de llamada como una verificación de `null`.

## Contexto y fuerzas

- **El colaborador es legítimamente opcional.** Los invitados no tienen cuenta de fidelización. Es un estado normal, no un error.
- **«Ausente» tiene un comportamiento neutro obvio.** Sin promoción, el descuento es cero; sin log de auditoría, no se registra nada.
- **Muchos lugares de llamada usan el colaborador.** Cada uno repite la misma verificación, y cualquiera puede olvidarla.
- **Los clientes no deberían necesitar saberlo.** Al flujo de checkout le importa el importe del descuento, no si existe un objeto de promoción.
- **Algunas ausencias son errores reales.** Un método de pago que falta no es una situación de «no hacer nada»; ocultarlo no le cobraría a nadie y enviaría la mercancía.
- **El comportamiento silencioso puede enmascarar errores.** Si el cableado olvida proporcionar el logger real, un logger nulo se tragará todo en silencio.

## Solución

Define la interfaz que usan los clientes. Añade una implementación más, el objeto nulo, cuyos métodos hacen lo neutro: devolver cero, una lista vacía, `false`, la entrada sin cambios o nada en absoluto. Dondequiera que el colaborador sería `null`, proporciona el objeto nulo. Los clientes llaman a los métodos sin condiciones.

Los participantes son:

- **Objeto abstracto**: la interfaz, como `Promotion`.
- **Objetos reales**: las implementaciones con significado, como `PercentOff`.
- **Objeto nulo**: la implementación que no hace nada, como `NoPromotion`. No tiene estado, así que basta una instancia compartida (a menudo un [Singleton](../singleton/) o una constante del módulo).
- **Cliente**: el código que usa la interfaz sin verificar la ausencia.

El patrón es un uso dirigido de [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/), y la refactorización que lo introduce es [Introducir objeto nulo](../introducir-objeto-nulo/).

El Objeto nulo es un caso particular del patrón [Caso especial](../caso-especial/) de Martin Fowler. Un objeto de Caso especial representa cualquier situación excepcional con su propio comportamiento: un `UnknownCustomer` cuyo nombre para mostrar es «Ocupante», o un `MissingAddress` que bloquea el envío. Un Objeto nulo es el tipo más estrecho, donde el comportamiento especial es «no hacer nada». Si tu sustituto necesita un comportamiento no neutro, estás escribiendo un Caso especial.

## Estructura

```mermaid
classDiagram
    class Checkout {
        +total(cart, promotion, loyalty, audit) Receipt
    }
    class Promotion {
        <<interface>>
        +discountFor(cart) number
        +describe() string
    }
    class PercentOff {
        +discountFor(cart) number
        +describe() string
    }
    class NoPromotion {
        +discountFor(cart) number
        +describe() string
    }
    Checkout --> Promotion
    Promotion <|.. PercentOff
    Promotion <|.. NoPromotion
```

`Checkout` depende solo de `Promotion`. Cuando quien compra introdujo un código, recibe un `PercentOff`; cuando no, recibe `NoPromotion`, que devuelve un descuento de cero y una descripción vacía. `Checkout` nunca pregunta cuál tiene. La misma forma se repite para la cuenta de fidelización y el log de auditoría.

## Ejemplo

Define las interfaces pensando en resultados neutros y luego escribe una implementación nula para cada una.

```typescript
interface Cart { id: string; subtotalCents: number; customerId?: string }

interface Promotion {
  discountFor(cart: Cart): number;
  describe(): string;
}

interface LoyaltyAccount {
  redeemableCents(): number;
  accrue(spentCents: number): Promise<void>;
  reverse(refundedCents: number): Promise<void>;
}

interface AuditLog {
  record(event: string, data: Record<string, unknown>): void;
}

// Real implementations
class PercentOff implements Promotion {
  constructor(private readonly code: string, private readonly percent: number, private readonly capCents: number) {}
  discountFor(cart: Cart): number {
    return Math.min(Math.round(cart.subtotalCents * this.percent / 100), this.capCents);
  }
  describe(): string { return `${this.code}: ${this.percent}% off`; }
}

// Null objects: neutral behavior, no state, one shared instance each.
export const NoPromotion: Promotion = Object.freeze({
  discountFor: () => 0,
  describe: () => "",
});

export const NoLoyalty: LoyaltyAccount = Object.freeze({
  redeemableCents: () => 0,
  accrue: async () => {},
  reverse: async () => {},
});

export const NoAudit: AuditLog = Object.freeze({ record: () => {} });
```

El cliente no tiene verificaciones de `null`. Se lee como la regla de negocio que implementa:

```typescript
interface Receipt { lines: string[]; totalCents: number }

class Checkout {
  constructor(private readonly audit: AuditLog = NoAudit) {}

  async total(cart: Cart, promotion: Promotion, loyalty: LoyaltyAccount): Promise<Receipt> {
    const discount = promotion.discountFor(cart);
    const redeemed = Math.min(loyalty.redeemableCents(), cart.subtotalCents - discount);
    const totalCents = cart.subtotalCents - discount - redeemed;

    await loyalty.accrue(totalCents);
    this.audit.record("checkout.total", { cartId: cart.id, discount, redeemed, totalCents });

    const lines = [promotion.describe(), redeemed > 0 ? `Points: -${redeemed}` : ""].filter(Boolean);
    return { lines, totalCents };
  }
}
```

La decisión sobre la ausencia se mueve al borde, donde se cargan los datos. Ese es el único lugar que sabe si se introdujo un código de promoción o si quien compra es un invitado:

```typescript
interface PromotionStore { byCode(code: string): Promise<Promotion | undefined> }
interface LoyaltyStore { forCustomer(customerId: string): Promise<LoyaltyAccount | undefined> }

async function resolvePromotion(store: PromotionStore, code: string | undefined): Promise<Promotion> {
  if (!code) return NoPromotion;
  return (await store.byCode(code)) ?? NoPromotion;
}

async function resolveLoyalty(store: LoyaltyStore, customerId: string | undefined): Promise<LoyaltyAccount> {
  if (!customerId) return NoLoyalty;
  return (await store.forCustomer(customerId)) ?? NoLoyalty;
}

declare const promotions: PromotionStore;
declare const loyaltyAccounts: LoyaltyStore;

const guestCart: Cart = { id: "c-981", subtotalCents: 8_400 };
const receipt = await new Checkout().total(
  guestCart,
  await resolvePromotion(promotions, undefined),
  await resolveLoyalty(loyaltyAccounts, guestCart.customerId),
);
console.log(receipt); // { lines: [], totalCents: 8400 }
```

El flujo de reembolsos que fallaba ahora llama a `loyalty.reverse(amount)` sin condiciones, y para los invitados no hace nada. Fíjate en que `resolvePromotion` mapea un código desconocido a `NoPromotion`. Esa es una decisión de producto: si se le debe decir a quien compra que su código no es válido, el objeto nulo es la herramienta equivocada ahí, y la función debería devolver un resultado sobre el que la interfaz pueda actuar.

## Cuándo usarlo

- Un colaborador es opcional en la operación normal y «ausente» tiene un comportamiento neutro obvio (sin descuento, sin logging, sin notificaciones, una lista vacía).
- La misma verificación de `null` se repite en muchos lugares de llamada para un colaborador.
- Quieres una dependencia opcional del constructor con un valor predeterminado seguro, como un logger o un receptor de métricas que por omisión no hace nada.
- Una [Estrategia](../estrategia/) necesita una variante de «no hacer nada» (sin compresión, sin reintentos, sin límite de tasa).
- Estás componiendo objetos en un árbol o una cadena y necesitas un terminador que termine la recursión de forma segura (un nodo vacío, un manejador de fin de cadena).

## Cuándo no usarlo

- La ausencia es un error que quien llama debe gestionar. Un método de pago faltante o un valor de configuración obligatorio faltante deberían fallar de forma ruidosa; ver [Falla rápido](../falla-rápido/).
- Quienes llaman necesitan saber si existe lo real y comportarse distinto. Si encuentras `if (promo === NoPromotion)` esparcido por ahí, reintrodujiste la verificación con pasos extra. Usa un [Tipo opción](../tipo-opción/) para que el sistema de tipos obligue a gestionarla de forma explícita.
- La interfaz tiene métodos que devuelven datos sin un valor neutro con significado (un `customerName()`, un `shippingAddress()`). Cualquier valor falso es una mentira que llegará a un usuario. Un [Caso especial](../caso-especial/) con comportamiento explícito, o un tipo de ausencia explícito, es mejor.
- Necesitas una alternativa que haga algo útil cuando el servicio real falla, como servir datos en caché. Eso es una [Alternativa de respaldo](../alternativa-de-respaldo/), no un objeto nulo.
- El lenguaje ya te da una opcionalidad concisa y verificada y solo hay uno o dos lugares de llamada. `promo?.discountFor(cart) ?? 0` está bien en un solo lugar de llamada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina las verificaciones de `null` repetidas y los fallos por las olvidadas | Puede ocultar errores reales, como una dependencia que debía cablearse y no se cableó |
| El código cliente se lee como la regla de negocio, sin ramas defensivas | Una clase más por interfaz, y hay que mantenerla sincronizada a medida que crece la interfaz |
| El comportamiento neutro se define una vez, junto a la interfaz | Lo «neutro» no siempre es obvio; un valor predeterminado equivocado se propaga en silencio |
| Los objetos nulos sin estado se pueden compartir libremente como singletons | Quienes llaman pierden la capacidad de distinguir ausente de presente sin filtrar la abstracción |
| Funciona bien como valor predeterminado para dependencias opcionales | Depurar puede ser confuso cuando no pasa nada y nada falla |

La tensión central está entre la simplicidad y la visibilidad. Un objeto nulo hace desaparecer del cliente la ruta común de «nada que hacer», lo cual es exactamente lo correcto cuando la ausencia es normal e inofensiva. La misma desaparición es peligrosa cuando la ausencia señala un error, porque el programa sigue ejecutándose y no hace nada. Usa objetos nulos para colaboradores genuinamente opcionales con un comportamiento neutro indiscutible, y usa tipos de ausencia explícitos o excepciones dondequiera que quien llama deba darse cuenta.

## Notas de implementación

- **Haz los objetos nulos sin estado y compartidos.** Basta una instancia congelada por interfaz. Expórtala como constante en lugar de construir nuevas.
- **Mantén el objeto nulo junto a la interfaz.** Cuando alguien añada un método a `Promotion`, el compilador señalará `NoPromotion` en el mismo archivo, y quien lo escribe decidirá a propósito su comportamiento neutro.
- **Resuelve la ausencia en la frontera.** Convierte el `undefined` de una búsqueda en la base de datos o de una entrada opcional en el objeto nulo en el punto donde los datos entran al dominio. No dejes que `null` y el objeto nulo convivan en el mismo campo.
- **Devuelve algo neutro, no falso.** El cero, las colecciones vacías y las operaciones que no hacen nada son neutros. Una cadena de relleno como «N/A» en un campo de datos es un [Caso especial](../caso-especial/) y debería nombrarse y probarse como tal.
- **Registra con moderación si debes hacerlo.** Un objeto nulo que registra cada llamada anula su propósito. Si te preocupan los errores silenciosos de cableado, verifica en la raíz de composición que el cableado de producción no use la implementación nula.
- **No abuses de las verificaciones de identidad.** Comparar contra el objeto nulo para ramificar es señal de que quienes llaman necesitan saber de la ausencia; cámbiate a un [Tipo opción](../tipo-opción/) o a un Caso especial más rico.
- **Prueba el comportamiento neutro.** Una pequeña prueba por objeto nulo demuestra que realmente no hace nada y devuelve los valores neutros documentados.

## Usos conocidos

- El paquete `Microsoft.Extensions.Logging.Abstractions` de .NET ofrece `NullLogger` y `NullLoggerFactory`, usados como valores predeterminados cuando no hay logging configurado.
- Java 11 añadió `OutputStream.nullOutputStream()`, `InputStream.nullInputStream()` y `Writer.nullWriter()`.
- `io.Discard` de Go es un writer en el que todas las escrituras tienen éxito y no hacen nada.
- `Collections.emptyList()` de Java y colecciones vacías similares son objetos nulos para colecciones: la iteración simplemente no hace nada.
- SLF4J incluye un binding de logger que no hace nada y descarta toda la salida de log cuando no hay un binding real.
- El `/dev/null` de Unix es la versión del sistema de archivos de la misma idea.

## Patrones relacionados

- [Caso especial](../caso-especial/): el patrón general; un Objeto nulo es el Caso especial cuyo comportamiento es «no hacer nada».
- [Introducir objeto nulo](../introducir-objeto-nulo/): la refactorización que reemplaza las verificaciones de nulo repetidas por este patrón.
- [Estrategia](../estrategia/): un objeto nulo es a menudo la estrategia que «no hace nada».
- [Tipo opción](../tipo-opción/): el enfoque opuesto; hace explícita la ausencia y obliga a quien llama a gestionarla.
- [Singleton](../singleton/): los objetos nulos sin estado son, de forma natural, instancias únicas compartidas.
- [Alternativa de respaldo](../alternativa-de-respaldo/): sustituye con un comportamiento alternativo útil ante un fallo, en lugar de un comportamiento neutro ante la ausencia.
- [Inyección de dependencias](../inyección-de-dependencias/): los objetos nulos son buenos valores predeterminados para las dependencias inyectadas opcionales.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la técnica general que el patrón aplica a las verificaciones de nulo.

## Referencias y lecturas adicionales

- Bobby Woolf, «Null Object», en Robert C. Martin, Dirk Riehle y Frank Buschmann (eds.), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998. La descripción original del patrón.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Special Case». <https://martinfowler.com/eaaCatalog/specialCase.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Introduce Special Case» (llamada «Introduce Null Object» en la primera edición). <https://refactoring.com/catalog/introduceSpecialCase.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver «Introduce Null Object».
- Tony Hoare, «Null References: The Billion Dollar Mistake», charla en QCon London, 2009. <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Incluye un capítulo sobre Null Object.
- Wikipedia, «Null object pattern». <https://en.wikipedia.org/wiki/Null_object_pattern>
- Refactoring.Guru, «Introduce Null Object». <https://refactoring.guru/introduce-null-object>
