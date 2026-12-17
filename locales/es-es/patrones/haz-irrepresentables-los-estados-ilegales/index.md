---
title: Haz irrepresentables los estados ilegales
slug: haz-irrepresentables-los-estados-ilegales
category: functional
kind: pattern
summary: Da forma a tus tipos para que las combinaciones de datos que serían inválidas en el dominio no puedan construirse en absoluto, y el compilador las rechace.
aliases:
  - Haz imposibles los estados imposibles
  - Make Illegal States Unrepresentable
  - Make Impossible States Impossible
tags:
  - type-driven-design
  - domain-modeling
  - algebraic-data-types
  - correctness
related:
  - tipo-de-datos-algebraico
  - analiza-no-valides
  - estado-de-tipo
  - constructor-inteligente
  - tipo-con-marca
  - tipo-opción
  - obsesión-por-los-primitivos
  - objeto-de-valor
---
# Haz irrepresentables los estados ilegales

## Resumen

Diseña los tipos de datos para que cada valor que el tipo permite sea un estado válido del dominio. En lugar de un registro con muchos campos opcionales y una cadena de estado, más reglas en comentarios sobre qué campos van con qué estado, usa una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) cuyas variantes llevan exactamente los campos que tienen sentido juntos. Los errores que habrían sido revisiones en tiempo de ejecución, o corrupción silenciosa, se vuelven errores de compilación.

## También conocido como

Haz imposibles los estados imposibles (make impossible states impossible), el título de la charla de Richard Feldman en elm-conf de 2016 sobre la misma idea en Elm.

## Intención

Mover los invariantes del dominio de revisiones dispersas en tiempo de ejecución y de la memoria de las personas desarrolladoras a la estructura de los tipos, para que las combinaciones inválidas no puedan construirse y el código que maneja un valor esté obligado a atender cada caso válido.

## Problema

Un servicio de preparación de pedidos de pedidos modela un envío así:

```typescript
interface Shipment {
  orderId: string;
  status: string;           // "pending" | "shipped" | "delivered" | "canceled", hopefully
  carrier?: string;         // set when shipped
  trackingNumber?: string;  // set when shipped
  shippedAt?: Date;
  deliveredAt?: Date;       // set when delivered
  cancelReason?: string;    // set when canceled
}
```

Este tipo permite 32 combinaciones de campos opcionales presentes y ausentes (cinco campos, cada uno presente o no) por cualquier cadena para `status`. El dominio permite cuatro. Cada otra combinación es un error esperando a su autor: un envío «delivered» sin número de rastreo, uno «canceled» con un `deliveredAt`, un error de dedo como `"cancelled"` que ningún `switch` atrapa. Cada consumidor escribe código defensivo (`shipment.trackingNumber ?? "unknown"`), y cada rama defensiva es un lugar donde el error se esconde en lugar de corregirse.

Yaron Minsky describió el mismo problema en OCaml en Jane Street: un registro de conexión con campos opcionales para «cuándo se conectó», «cuándo se desconectó» y «último ping», donde el tipo permitía sinsentidos como una conexión desconectada con un ping en curso.

## Contexto y fuerzas

- **Los invariantes viven en algún lado.** Si no en los tipos, viven en el código de validación, en los comentarios y en el conocimiento tribal, y todo eso se desvía con el tiempo.
- **Los consumidores superan en número a los productores.** Un lugar crea un envío; docenas lo leen. Cada lector paga por cada estado ilegal que el tipo permite.
- **El compilador es un revisor gratuito e incansable.** Revisa cada punto de llamada en cada compilación, lo que las pruebas no pueden.
- **Los formatos de almacenamiento y de transmisión son planos.** Las bases de datos y JSON favorecen registros anchos con columnas anulables, así que los tipos precisos necesitan una traducción en los bordes.
- **Algunos invariantes son demasiado ricos para el sistema de tipos.** «La fecha de entrega es posterior a la fecha de envío» es incómodo de expresar en los tipos de la mayoría de los lenguajes.
- **La precisión cuesta ceremonia.** Más tipos y más coincidencia de patrones pueden sentirse pesados para datos simples.

## Solución

Modela el dominio con el patrón [Tipo de datos algebraico](../tipo-de-datos-algebraico/): productos («y») para los datos que siempre van juntos, y sumas («o») para las alternativas. Luego elimina cada estado representable que el dominio prohíbe. Jugadas prácticas:

- **Reemplaza una cadena de estado más campos opcionales con una unión discriminada.** Cada variante guarda solo los campos válidos en ese estado, y son obligatorios, no opcionales.
- **Reemplaza pares de booleanos con una enumeración.** `isLoading` y `hasError` permiten «cargando con un error»; un `status: "idle" | "loading" | "failed" | "loaded"` no.
- **Codifica «al menos uno» de forma estructural.** «Un cliente necesita un correo o una dirección postal o ambos» se vuelve una unión de tres casos, no dos campos opcionales.
- **Codifica lo no vacío.** `readonly [T, ...T[]]` no puede estar vacío.
- **Envuelve los primitivos restringidos.** Una cantidad que debe ser un entero positivo se vuelve un [Tipo con marca](../tipo-con-marca/) producido solo por un [Constructor inteligente](../constructor-inteligente/).
- **Haz coincidencia exhaustiva.** Haz que el compilador se queje cuando se agrega una variante nueva y un `switch` no la maneja.

Los participantes son los tipos del dominio en sí, los constructores (o funciones de análisis) que los producen a partir de la entrada en bruto, y los consumidores que hacen coincidencia de patrones sobre ellos.

Este patrón trata de la *forma de los datos en reposo*. Sus hermanos cubren los otros ángulos: [Analiza, no valides](../analiza-no-valides/) trata de la frontera donde la entrada en bruto se convierte en estos tipos precisos, y [Estado de tipo](../estado-de-tipo/) trata de restringir qué *operaciones* pueden llamarse en qué estado.

## Estructura

```mermaid
classDiagram
    class Shipment {
        <<union>>
    }
    class Pending {
        status = pending
        orderId
    }
    class Shipped {
        status = shipped
        orderId
        carrier
        trackingNumber
        shippedAt
    }
    class Delivered {
        status = delivered
        orderId
        carrier
        trackingNumber
        shippedAt
        deliveredAt
    }
    class Canceled {
        status = canceled
        orderId
        reason
    }
    Shipment <|-- Pending
    Shipment <|-- Shipped
    Shipment <|-- Delivered
    Shipment <|-- Canceled
```

Un `Shipment` es exactamente una de cuatro variantes, distinguidas por el campo literal `status`. Un envío `Delivered` siempre tiene un número de rastreo y una fecha de entrega; uno `Canceled` nunca tiene ninguno de los dos. TypeScript estrecha el tipo cuando revisas `status`, así que dentro de cada rama solo están disponibles los campos de esa variante.

## Ejemplo

Primero el envío, reescrito como una unión discriminada, con transiciones que solo pueden producir estados legales.

```typescript
type OrderId = string & { readonly __brand: "OrderId" };

interface Tracking {
  readonly carrier: "UPS" | "FedEx" | "DHL" | "USPS";
  readonly trackingNumber: string;
  readonly shippedAt: Date;
}

type Shipment =
  | { readonly status: "pending"; readonly orderId: OrderId }
  | { readonly status: "shipped"; readonly orderId: OrderId; readonly tracking: Tracking }
  | { readonly status: "delivered"; readonly orderId: OrderId; readonly tracking: Tracking; readonly deliveredAt: Date }
  | { readonly status: "canceled"; readonly orderId: OrderId; readonly reason: string };

type Pending = Extract<Shipment, { status: "pending" }>;
type Shipped = Extract<Shipment, { status: "shipped" }>;

function ship(s: Pending, tracking: Tracking): Shipped {
  return { status: "shipped", orderId: s.orderId, tracking };
}

function deliver(s: Shipped, deliveredAt: Date): Shipment {
  return { status: "delivered", orderId: s.orderId, tracking: s.tracking, deliveredAt };
}

function cancel(s: Pending, reason: string): Shipment {
  return { status: "canceled", orderId: s.orderId, reason };
}

function assertNever(x: never): never {
  throw new Error(`unhandled variant: ${JSON.stringify(x)}`);
}

function customerMessage(s: Shipment): string {
  switch (s.status) {
    case "pending":
      return "We are preparing your order.";
    case "shipped":
      return `On its way with ${s.tracking.carrier}, tracking ${s.tracking.trackingNumber}.`;
    case "delivered":
      return `Delivered on ${s.deliveredAt.toDateString()}.`;
    case "canceled":
      return `Canceled: ${s.reason}.`;
    default:
      return assertNever(s); // adding a "returned" variant makes this line a compile error
  }
}
```

Fíjate en lo que ahora es imposible. No puedes escribir `{ status: "delivered", orderId }` sin rastreo y una fecha; el compilador lo rechaza. No puedes llamar a `deliver` sobre un envío pendiente, porque recibe `Shipped`. Y ningún código necesita `trackingNumber ?? "unknown"`.

Después, el caso clásico de la información de contacto de la serie *Designing with types* de Scott Wlaschin: un cliente debe poder contactarse por correo electrónico, por correo postal o por ambos.

```typescript
interface EmailContact { readonly email: string; readonly verified: boolean }
interface PostalContact { readonly street: string; readonly city: string; readonly postalCode: string; readonly country: string }

// Before: { email?: EmailContact; postal?: PostalContact } allows neither.
type ContactInfo =
  | { readonly kind: "emailOnly"; readonly email: EmailContact }
  | { readonly kind: "postalOnly"; readonly postal: PostalContact }
  | { readonly kind: "both"; readonly email: EmailContact; readonly postal: PostalContact };

function sendOrderConfirmation(contact: ContactInfo, orderSummary: string): string[] {
  switch (contact.kind) {
    case "emailOnly":
      return [`email ${contact.email.email}: ${orderSummary}`];
    case "postalOnly":
      return [`print letter to ${contact.postal.city}`];
    case "both":
      return contact.email.verified
        ? [`email ${contact.email.email}: ${orderSummary}`]
        : [`print letter to ${contact.postal.city}`];
  }
}

// Usage
const shipment: Shipment = ship({ status: "pending", orderId: "ord_1001" as OrderId }, {
  carrier: "UPS",
  trackingNumber: "1Z999AA10123456784",
  shippedAt: new Date("2026-05-02T14:30:00Z"),
});
console.log(customerMessage(shipment));
console.log(sendOrderConfirmation({ kind: "postalOnly", postal: { street: "1 Main St", city: "Springfield", postalCode: "62701", country: "US" } }, "Order ord_1001"));
```

La conversión forzada de `orderId` en el uso representa a un constructor inteligente, que es donde las cadenas en bruto del mundo exterior se revisarían una vez y se marcarían.

## Cuándo usarlo

- Un registro tiene un campo de estado o de tipo más campos opcionales cuya presencia depende de él.
- Ves dos o más booleanos que no pueden ser verdaderos todos a la vez (`isDraft`, `isPublished`, `isArchived`).
- Los consumidores están llenos de revisiones defensivas, aserciones de no nulo (`!`) o errores de «esto nunca debería pasar».
- El dominio tiene estados con datos de verdad distintos, como los pagos (autorizado, capturado, reembolsado), los envíos y los datos remotos en el código de interfaz (no solicitado, cargando, fallido, cargado).
- Estás agregando un estado nuevo y quieres que el compilador enumere cada lugar que debe manejarlo.
- Los datos son centrales para el dominio y se leen desde muchos lugares, así que su precisión rinde ampliamente.

## Cuándo no usarlo

- Los datos son un paso directo que no interpretas, como un proxy que reenvía JSON. Los tipos precisos serían decoración.
- El invariante no puede expresarse razonablemente en tu sistema de tipos (aritmética entre campos, unicidad a lo largo de una colección). Hazlo cumplir en un [Constructor inteligente](../constructor-inteligente/) o en una revisión de [Diseño por contrato](../diseño-por-contrato/) en lugar de retorcer los tipos.
- El modelo todavía se está descubriendo en un prototipo y los estados cambian a diario. Ajusta los tipos una vez que la forma se estabilice.
- El costo de un error de tipo se paga en la frontera de todos modos, por ejemplo, una consulta de informes cuyas filas solo muestras. Mantenlas planas.
- Necesitarías docenas de variantes casi idénticas. Esa es una señal de que el modelo necesita una descomposición distinta, no más casos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Clases enteras de errores se vuelven errores de compilación | Más tipos y más coincidencia de patrones que escribir |
| Los consumidores eliminan las revisiones defensivas y las aserciones de no nulo | Requiere mapear desde y hacia las filas planas de la base de datos y JSON en los bordes |
| La coincidencia exhaustiva señala cada lugar donde debe manejarse un estado nuevo | Algunos invariantes no caben en el sistema de tipos y todavía necesitan revisiones en tiempo de ejecución |
| Los tipos documentan el dominio con precisión para quienes leen por primera vez | Los tipos demasiado ingeniosos pueden ser más difíciles de leer que un comentario |
| La refactorización es más segura porque el compilador rastrea cada uso | Cambiar la forma de una variante se propaga a cada consumidor (por diseño, pero sigue siendo trabajo) |

La tensión central está entre la precisión y la fricción. Cada estado ilegal que eliminas del tipo es una cosa menos que probar y una rama defensiva menos, pero cada tipo nuevo es algo que nombrar, mapear y mantener. Gasta la precisión donde los datos se leen seguido y los estados difieren de forma significativa; tolera la holgura en los bordes, donde los datos solo están de paso, siempre que los conviertas a tipos precisos antes de que tu lógica de dominio los toque.

## Notas de implementación

- **Usa discriminantes literales.** TypeScript estrecha las uniones sobre un campo literal común (`status`, `kind`, `type`). Evita discriminar con `typeof` o por la presencia de campos.
- **Activa el modo estricto.** `strictNullChecks` es lo que hace honestos a los campos opcionales. Agrega `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes` para más precisión.
- **Revisa la exhaustividad.** El auxiliar `assertNever`, o una revisión `satisfies never`, hace de un caso faltante un error de compilación.
- **Traduce en la frontera.** Convierte las filas de la base de datos y JSON a los tipos precisos una vez, con un analizador (consulta [Analiza, no valides](../analiza-no-valides/)), y convierte de vuelta al escribir.
- **Evita los campos opcionales «compartidos» entre variantes.** Si dos variantes comparten datos, ponlos en un objeto anidado (como `tracking`) que ambas requieran.
- **Reemplaza los primitivos.** `string` para cada identificador es [Obsesión por los primitivos](../obsesión-por-los-primitivos/); las marcas o el patrón [Objeto de valor](../objeto-de-valor/) impiden que pases un `OrderId` donde va un `CustomerId`.
- **Usa `Option` en lugar de `null` a propósito.** Cuando la ausencia es un estado legal, un [Tipo opción](../tipo-opción/) o una variante de la unión lo hace explícito.

## Usos conocidos

- La base de código de OCaml de Jane Street, como la describe Yaron Minsky en «Effective ML» y «OCaml for the Masses», aplica esto como un principio de diseño central.
- Las aplicaciones de Elm modelan de forma rutinaria los datos remotos como `NotAsked | Loading | Failure | Success` (el paquete `RemoteData`) en lugar de un conjunto de booleanos.
- La biblioteca estándar de Rust usa `Option` y `Result` para que «sin valor» y «error» sean estados que rastrea el verificador de tipos.
- Los modelos de dominio de F# en *Domain Modeling Made Functional* de Scott Wlaschin codifican los flujos de pedidos (sin validar, validado, con precio) como tipos distintos.

## Patrones relacionados

- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): la herramienta que se usa para dar forma a los estados.
- [Analiza, no valides](../analiza-no-valides/): cómo la entrada en bruto se convierte en estos tipos precisos en la frontera.
- [Estado de tipo](../estado-de-tipo/): extiende la idea de los datos a las operaciones, para que un método solo pueda llamarse en un estado válido.
- [Constructor inteligente](../constructor-inteligente/): hace cumplir los invariantes que el sistema de tipos no puede expresar controlando la construcción.
- [Tipo con marca](../tipo-con-marca/): distingue los primitivos restringidos de los primitivos en bruto.
- [Tipo opción](../tipo-opción/): hace explícita la ausencia en lugar de depender de `null`.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): el mal olor que este patrón cura.
- [Objeto de valor](../objeto-de-valor/): la contraparte orientada a objetos para los valores de dominio pequeños que se validan solos.

## Referencias y lecturas adicionales

- Yaron Minsky, «Effective ML Revisited», Jane Street Tech Blog, 2011. Resume la charla «Effective ML» de 2010 donde se popularizó la frase. <https://blog.janestreet.com/effective-ml-revisited/>
- Yaron Minsky, «OCaml for the Masses», *ACM Queue* 9(9), 2011, y *Communications of the ACM* 54(11), 2011.
- Scott Wlaschin, «Designing with types: Making illegal states unrepresentable», F# for Fun and Profit, 2013. <https://fsharpforfunandprofit.com/posts/designing-with-types-making-illegal-states-unrepresentable/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Richard Feldman, «Making Impossible States Impossible», charla en elm-conf, 2016.
- Alexis King, «Parse, don't validate», 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Manual de TypeScript, «Narrowing» (uniones discriminadas y revisión de exhaustividad). <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, «Algebraic data type». <https://en.wikipedia.org/wiki/Algebraic_data_type>
- Wikipedia, «Tagged union». <https://en.wikipedia.org/wiki/Tagged_union>
