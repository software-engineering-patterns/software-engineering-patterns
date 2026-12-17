---
title: Tipo de datos algebraico
slug: tipo-de-datos-algebraico
category: functional
kind: pattern
summary: Construye tipos de datos combinando campos ("y", un producto) y alternativas ("o", una suma), para que cada valor sea exactamente un caso conocido y el compilador pueda revisar que se trate cada caso.
aliases:
  - TDA
  - Tipos suma y producto
  - Unión etiquetada
  - Unión discriminada
  - Algebraic Data Type
  - ADT
  - Sum and product types
  - Tagged union
  - Discriminated union
tags:
  - type-design
  - domain-modeling
  - pattern-matching
  - functional-programming
related:
  - haz-irrepresentables-los-estados-ilegales
  - tipo-opción
  - tipo-resultado
  - visitante
  - máquina-de-estados-finitos
  - plegado
  - lente
  - estado
---
# Tipo de datos algebraico

## Resumen

Un [tipo de datos algebraico](https://en.wikipedia.org/wiki/Algebraic_data_type) (ADT, por sus siglas en inglés) es un tipo construido a partir de dos operaciones: los productos, que agrupan varios valores juntos (un registro con este campo *y* aquel campo), y las sumas, que ofrecen una elección entre alternativas (este caso *o* aquel caso). Junto con la [coincidencia de patrones](https://en.wikipedia.org/wiki/Pattern_matching), las sumas permiten que el compilador demuestre que tu código trata cada caso. En TypeScript, la forma cotidiana es la unión discriminada.

## También conocido como

ADT (que no debe confundirse con el tipo de datos *abstracto*, que trata de esconder la representación). La mitad de la suma también se llama [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) (tagged union), variante, unión discriminada (discriminated union), tipo de elección o jerarquía sellada.

## Intención

Modelar los datos como el conjunto exacto de formas que pueden tomar, donde cada forma lleva solo los campos que tienen sentido para ella, para que las combinaciones imposibles no puedan construirse y cada consumidor esté obligado a considerar cada forma.

## Problema

Un servicio de logística hace el seguimiento de envíos. La primera versión usaba una sola interfaz con campos opcionales para todo:

```text
status: "pending" | "dispatched" | "delivered" | "returned"
carrier?: string; trackingNumber?: string; dispatchedAt?: Date
deliveredAt?: Date; signedBy?: string; returnReason?: string
```

En un año los datos contenían envíos marcados como «delivered» sin fecha de entrega, envíos «pending» con números de seguimiento y «returned» sin razón. Cada función que leía un envío empezaba con un bloque defensivo: si el estado es delivered y `deliveredAt` está definido, y así sucesivamente. Algunas funciones lo olvidaron. El correo de notificación al cliente imprimió «Delivered on undefined» durante una semana.

Cuando el equipo agregó un estado «exception» para los paquetes perdidos, buscaron `status ===` con grep y actualizaron los lugares que encontraron. Se les pasó el proceso de facturación, que cobró en silencio una tarifa de entrega por los paquetes perdidos porque su cadena `if/else` trataba cada estado desconocido como entregado.

El tipo decía que cada campo podía estar presente en cada estado. El dominio real no dice nada parecido: un número de seguimiento existe exactamente cuando una paquetería tiene el paquete. El tipo y el dominio no coincidían, y el compilador se puso del lado del tipo.

## Contexto y fuerzas

- **Los dominios tienen casos.** Los métodos de pago, los estados de envío, las respuestas de API y los resultados de análisis son por naturaleza «uno de estos».
- **Cada caso tiene sus propios datos.** Un pago con tarjeta tiene los últimos cuatro dígitos; una transferencia bancaria tiene una referencia de cuenta. Forzar ambos en un solo registro hace opcionales la mayoría de los campos.
- **Los campos opcionales multiplican los estados inválidos.** Seis campos opcionales permiten 64 combinaciones; el dominio puede permitir cuatro.
- **Llegan casos nuevos.** Quieres que el compilador, no un grep, encuentre cada lugar que debe cambiar.
- **Algunas operaciones se agregan con más frecuencia que los casos.** Los ADT hacen baratas las operaciones nuevas y caros los casos nuevos, al revés que las jerarquías de clases. Este es el [problema de la expresión](https://en.wikipedia.org/wiki/Expression_problem).
- **La serialización importa.** Los datos cruzan fronteras de procesos, y un campo de etiqueta sobrevive a JSON donde la identidad de clase no.

## Solución

Describe los datos como una suma de productos. Cada alternativa es un tipo registro que lleva una etiqueta literal (a menudo `kind` o `type`) más exactamente los campos válidos para ese caso. La unión de las alternativas es el tipo. Los consumidores hacen un switch sobre la etiqueta; el verificador de tipos estrecha el valor a la alternativa que coincide dentro de cada rama, así que sus campos están disponibles sin revisiones de opcionales. Una revisión de exhaustividad al final (asignar el valor sobrante a `never`) convierte un caso olvidado en un error de compilación.

Los ADT pueden ser recursivos: un caso puede contener valores del tipo mismo, que es como modelas árboles, expresiones y conjuntos de reglas. Los ADT recursivos se consumen con recursión estructural, generalizada como un [Plegado](../plegado/).

Los participantes son:

- **Tipos producto**: registros o tuplas que agrupan campos.
- **Tipo suma**: la unión de alternativas, cada una con etiqueta.
- **Constructores**: pequeñas funciones que construyen cada caso, a menudo validando las entradas (consulta [Constructor inteligente](../constructor-inteligente/)).
- **Coincidencia de patrones**: un `switch` sobre la etiqueta con estrechamiento en cada rama.
- **Revisión de exhaustividad**: una asignación a `never`, o una característica del compilador, que falla cuando un caso no se trata.

El nombre viene de contar. Un producto de un tipo con 2 valores y un tipo con 3 valores tiene 2 x 3 = 6 valores; una suma tiene 2 + 3 = 5. Pensar en esos términos te dice cuántos estados admite tu tipo y si eso coincide con el dominio.

## Estructura

```mermaid
classDiagram
    class Shipment {
        <<union>>
    }
    class Pending {
        kind = "pending"
        warehouse: string
    }
    class Dispatched {
        kind = "dispatched"
        carrier: string
        trackingNumber: string
        dispatchedAt: Date
    }
    class Delivered {
        kind = "delivered"
        trackingNumber: string
        deliveredAt: Date
        signedBy: string or null
    }
    class Lost {
        kind = "lost"
        trackingNumber: string
        reportedAt: Date
    }
    Shipment <|-- Pending
    Shipment <|-- Dispatched
    Shipment <|-- Delivered
    Shipment <|-- Lost
```

`Shipment` es la suma de cuatro productos. Ningún caso lleva un campo que no le pertenezca, así que «pending con un número de seguimiento» no se puede expresar. Una función sobre `Shipment` hace coincidencia sobre `kind` y, dentro de cada rama, ve solo los campos de ese caso.

## Ejemplo

El modelo de envíos como una unión discriminada, con constructores y transiciones:

```typescript
type Shipment =
  | { readonly kind: "pending"; readonly orderId: string; readonly warehouse: string }
  | { readonly kind: "dispatched"; readonly orderId: string; readonly carrier: string; readonly trackingNumber: string; readonly dispatchedAt: Date }
  | { readonly kind: "delivered"; readonly orderId: string; readonly trackingNumber: string; readonly deliveredAt: Date; readonly signedBy: string | null }
  | { readonly kind: "lost"; readonly orderId: string; readonly trackingNumber: string; readonly reportedAt: Date };

type Dispatched = Extract<Shipment, { kind: "dispatched" }>;

const pending = (orderId: string, warehouse: string): Shipment => ({ kind: "pending", orderId, warehouse });

// Transitions accept only the case they apply to.
function dispatch(s: Extract<Shipment, { kind: "pending" }>, carrier: string, trackingNumber: string, at: Date): Dispatched {
  return { kind: "dispatched", orderId: s.orderId, carrier, trackingNumber, dispatchedAt: at };
}

function deliver(s: Dispatched, at: Date, signedBy: string | null): Shipment {
  return { kind: "delivered", orderId: s.orderId, trackingNumber: s.trackingNumber, deliveredAt: at, signedBy };
}

function assertNever(x: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(x)}`);
}

function customerMessage(s: Shipment): string {
  switch (s.kind) {
    case "pending":
      return `Your order ${s.orderId} is being prepared at our ${s.warehouse} warehouse.`;
    case "dispatched":
      return `Shipped with ${s.carrier}. Track it with ${s.trackingNumber}.`;
    case "delivered":
      return `Delivered on ${s.deliveredAt.toDateString()}${s.signedBy ? `, signed by ${s.signedBy}` : ""}.`;
    case "lost":
      return `We are sorry: parcel ${s.trackingNumber} is lost. A replacement is on its way.`;
    default:
      return assertNever(s);
  }
}

function deliveryFeeCents(s: Shipment): number {
  switch (s.kind) {
    case "delivered":
      return 599;
    case "pending":
    case "dispatched":
    case "lost":
      return 0;
    default:
      return assertNever(s);
  }
}
```

Agregar un quinto caso, digamos `{ kind: "returned"; reason: string }`, hace que tanto `customerMessage` como `deliveryFeeCents` no compilen hasta que decidas qué debería hacer cada una. Ese es exactamente el error que tenía el proceso de facturación.

Un ADT recursivo modela reglas de promoción, donde las reglas pueden combinar otras reglas. Una sola función recursiva interpreta el árbol:

```typescript
interface Cart { readonly subtotalCents: number; readonly itemCount: number; readonly couponCodes: readonly string[] }

type Promotion =
  | { readonly kind: "percentOff"; readonly percent: number }
  | { readonly kind: "fixedOff"; readonly cents: number }
  | { readonly kind: "ifMinItems"; readonly minItems: number; readonly then: Promotion }
  | { readonly kind: "ifCoupon"; readonly code: string; readonly then: Promotion }
  | { readonly kind: "best"; readonly options: readonly Promotion[] };

function discountCents(p: Promotion, cart: Cart): number {
  switch (p.kind) {
    case "percentOff":
      return Math.round((cart.subtotalCents * p.percent) / 100);
    case "fixedOff":
      return Math.min(p.cents, cart.subtotalCents);
    case "ifMinItems":
      return cart.itemCount >= p.minItems ? discountCents(p.then, cart) : 0;
    case "ifCoupon":
      return cart.couponCodes.includes(p.code) ? discountCents(p.then, cart) : 0;
    case "best":
      return Math.max(0, ...p.options.map((o) => discountCents(o, cart)));
    default:
      return assertNever(p);
  }
}

const springSale: Promotion = {
  kind: "best",
  options: [
    { kind: "ifMinItems", minItems: 3, then: { kind: "percentOff", percent: 15 } },
    { kind: "ifCoupon", code: "SPRING10", then: { kind: "fixedOff", cents: 1000 } },
  ],
};

console.log(discountCents(springSale, { subtotalCents: 8000, itemCount: 3, couponCodes: ["SPRING10"] })); // 1200
```

Como `Promotion` son datos simples con una etiqueta, el editor de reglas del equipo de marketing puede guardarlo como JSON, y un validador de esquemas en la frontera puede analizarlo de vuelta a la unión.

## Cuándo usarlo

- Un valor es uno de un conjunto fijo de alternativas, cada una con sus propios datos: métodos de pago, estados de flujos de trabajo, respuestas de API, resultados de análisis, comandos y eventos.
- No dejas de encontrar campos opcionales que son «obligatorios cuando el estado es X». Eso es un tipo suma tratando de salir.
- Quieres que el compilador encuentre a cada consumidor cuando se agrega un caso nuevo.
- Necesitas datos que se serialicen limpiamente, como mensajes o eventos, donde un campo de etiqueta sobrevive a la transmisión.
- Estás modelando árboles: lenguajes de expresiones, motores de reglas, estructuras de documentos, árboles de sintaxis abstracta.
- Quieres aplicar [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/) en un modelo de dominio.

## Cuándo no usarlo

- El conjunto de variantes es abierto y los plugins u otros equipos agregan nuevas. Usa una interfaz con métodos polimórficos, para que las variantes nuevas no requieran editar una unión central.
- Cada caso comparte casi todos los campos y difiere en una bandera sobre la que ningún código se ramifica. Un solo registro es más simple.
- Cada variante lleva un comportamiento sustancial que pertenece con sus datos. Una jerarquía de clases, o el patrón [Estado](../estado/), puede organizar mejor ese comportamiento.
- Tu lenguaje no puede revisar la exhaustividad y el equipo no adoptará el modismo de `never`. Conservas los beneficios de la forma pero pierdes la principal red de seguridad.
- La unión es enorme (docenas de casos) y a la mayoría de los consumidores les importan dos. Considera dividirla, o agrupar los casos en una suma anidada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las combinaciones inválidas de campos no pueden construirse. | Agregar un caso significa editar a cada consumidor (por diseño, pero sigue siendo trabajo). |
| Las revisiones de exhaustividad convierten los casos olvidados en errores de compilación. | El comportamiento se reparte entre funciones en lugar de agruparse por variante. |
| El estrechamiento elimina las revisiones de campos opcionales dentro de cada rama. | Las uniones no admiten la extensión por terceros sin editar el código fuente. |
| Los datos simples con etiquetas se serializan y se versionan limpiamente. | Las etiquetas y los constructores agregan algo de código repetitivo en los lenguajes sin soporte nativo. |
| Las operaciones nuevas son baratas: escribe otra función. | Los tipos recursivos profundos requieren cuidado con la profundidad de la pila y el rendimiento. |

La tensión central es el problema de la expresión. Los ADT hacen barato agregar operaciones y caro agregar casos; las jerarquías de clases con métodos virtuales hacen barato agregar casos y caro agregar operaciones. Elige según el eje por el que crece tu dominio. Los estados de envío cambian rara vez y ganan informes nuevos seguido, así que una unión encaja. Un sistema de plugins de proveedores de pago gana proveedores nuevos seguido, así que una interfaz encaja.

## Notas de implementación

- **Elige un solo nombre de etiqueta** (`kind` o `type`) en toda la base de código y hazlo un literal de cadena, para que sobreviva a JSON y a los registros.
- **Exhaustividad.** Usa `assertNever` en una rama `default`, o activa una regla de lint como `switch-exhaustiveness-check` de typescript-eslint. Sin una de estas, TypeScript señala un caso olvidado solo de forma indirecta, como un retorno faltante, y solo cuando la función declara un tipo de retorno que excluye `undefined`.
- **Estrecha las transiciones.** Usa `Extract<Union, { kind: "x" }>` para las funciones que aplican a un solo caso, como hacen `dispatch` y `deliver`. El sistema de tipos entonces hace cumplir la máquina de estados.
- **Valida en los bordes.** El JSON de la red no es un `Shipment` hasta que lo analizas. Usa una biblioteca de esquemas o un analizador escrito a mano que devuelva un [Tipo resultado](../tipo-resultado/).
- **Otros lenguajes.** El `enum` de Rust, el `enum` de Swift con valores asociados, las clases `sealed` de Kotlin, las interfaces selladas de Java con records y coincidencia de patrones en `switch`, las uniones discriminadas de F# y las variantes de OCaml y de Haskell expresan todas la misma idea con revisión de exhaustividad nativa.
- **Evita la sopa de booleanos.** Dos booleanos que nunca son verdaderos a la vez son una suma de tres casos disfrazada.

## Usos conocidos

- El lenguaje HOPE (Burstall, MacQueen y Sannella, alrededor de 1980) introdujo los tipos de datos algebraicos con coincidencia de patrones; Standard ML, Miranda y Haskell los llevaron adelante.
- `Option` y `Result` de Rust son tipos suma en la biblioteca estándar, y `match` revisa la exhaustividad.
- Las uniones discriminadas de TypeScript están documentadas en el capítulo de estrechamiento del manual y se usan mucho para las acciones de Redux.
- Java agregó las clases selladas (JEP 409) y la coincidencia de patrones para `switch` (JEP 441), lo que le dio al lenguaje tipos suma exhaustivos.
- Los compiladores representan los árboles de sintaxis abstracta como ADT recursivos en OCaml, Haskell, Rust y muchos otros lenguajes de implementación.

## Patrones relacionados

- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): el principio de diseño; los ADT son la herramienta principal para aplicarlo.
- [Tipo opción](../tipo-opción/) y [Tipo resultado](../tipo-resultado/): los dos ADT más comunes, estandarizados para la ausencia y el fallo.
- [Visitante](../visitante/): la codificación orientada a objetos de la coincidencia de patrones sobre un conjunto cerrado de casos; un ADT con un `switch` suele ser más simple en los lenguajes que lo admiten.
- [Máquina de estados finitos](../máquina-de-estados-finitos/): un ADT de estados más funciones de transición con tipos es una máquina de estados compacta y revisada.
- [Estado](../estado/): la alternativa orientada a objetos, que empaqueta el comportamiento con cada estado en lugar de hacer coincidencia sobre él.
- [Plegado](../plegado/): la forma general de consumir un ADT recursivo, un manejador por caso.
- [Lente](../lente/): las lentes se enfocan en los campos de los productos, mientras que los prismas se enfocan en los casos de las sumas.
- [Constructor inteligente](../constructor-inteligente/): controla cómo se construye cada caso para que se cumplan sus invariantes.

## Referencias y lecturas adicionales

- Wikipedia, «Algebraic data type». <https://en.wikipedia.org/wiki/Algebraic_data_type>
- R. M. Burstall, D. B. MacQueen y D. T. Sannella, «HOPE: An Experimental Applicative Language», *Proceedings of the 1980 LISP Conference*, ACM, 1980.
- Benjamin C. Pierce, *Types and Programming Languages*, MIT Press, 2002. Capítulos sobre las variantes y los tipos recursivos.
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Los tipos de elección en los modelos de dominio. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky, Anil Madhavapeddy y Jason Hickey, *Real World OCaml*, capítulo «Variants». <https://dev.realworldocaml.org/variants.html>
- Manual de TypeScript, «Narrowing», sección sobre las uniones discriminadas. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- The Rust Programming Language, capítulo 6, «Enums and Pattern Matching». <https://doc.rust-lang.org/book/ch06-00-enums.html>
- OpenJDK, «JEP 409: Sealed Classes». <https://openjdk.org/jeps/409>
- Wikipedia, «Expression problem». <https://en.wikipedia.org/wiki/Expression_problem>
