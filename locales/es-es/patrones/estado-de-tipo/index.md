---
title: Estado de tipo
slug: estado-de-tipo
category: functional
kind: pattern
summary: Rastrea el estado de protocolo de un objeto en su tipo estático, para que llamar a una operación en el estado equivocado sea un error de compilación en lugar de un fallo en tiempo de ejecución.
aliases:
  - Patrón de estado de tipo
  - Programación orientada a estados de tipo
  - Typestate
  - Typestate Pattern
  - Typestate-Oriented Programming
tags:
  - type-driven-design
  - protocols
  - state-machines
  - correctness
related:
  - haz-irrepresentables-los-estados-ilegales
  - estado
  - máquina-de-estados-finitos
  - constructor
  - analiza-no-valides
  - la-adquisición-de-recursos-es-inicialización
  - tipo-con-marca
---
# Estado de tipo

## Resumen

Muchos objetos siguen un protocolo: un archivo debe abrirse antes de leerse y no debe leerse después de cerrarse; un pago debe autorizarse antes de capturarse. El estado de tipo hace que el estado actual del protocolo sea parte del tipo del objeto y le da a cada operación una firma que acepta solo el estado correcto y devuelve el siguiente. Llamar a `capture()` sobre un pago que nunca se autorizó entonces no compila, en lugar de lanzar una excepción en producción.

## También conocido como

Patrón de estado de tipo (typestate pattern), programación orientada a estados de tipo (typestate-oriented programming, el enfoque de diseño de lenguajes de Aldrich y colegas, donde los estados son de primera clase). El análisis subyacente se llama [análisis de estado de tipo](https://en.wikipedia.org/wiki/Typestate_analysis).

## Intención

Codificar una [Máquina de estados finitos](../máquina-de-estados-finitos/) de operaciones permitidas en el sistema de tipos para que el compilador, y no las revisiones en tiempo de ejecución, rechace las secuencias de operaciones que violan el protocolo.

## Problema

Un servicio de pago se integra con un procesador de tarjetas cuyo protocolo tiene cuatro pasos: crear un pago, autorizarlo (reservar fondos en la tarjeta), y luego capturarlo (tomar el dinero) o anularlo (liberar la retención). Los pagos capturados pueden reembolsarse; los anulados no. La primera implementación es una sola clase:

- `capture()`, `void()` y `refund()` empiezan cada uno con `if (this.status !== "authorized") throw ...`.
- Una corrección de madrugada en el flujo de cancelación de pedidos llama a `refund()` sobre un pago que solo estaba autorizado. La revisión lanza una excepción, el proceso de cancelación falla y la retención se queda en la tarjeta del cliente durante siete días.
- La revisión de código no puede detectar el error con facilidad, porque `payment.refund()` parece igual de válido que `payment.void()` en el punto de llamada. Solo el estado en tiempo de ejecución, desconocido para quien lee, decide cuál es legal.

El protocolo es conocido, finito y pequeño. Aun así nada en los tipos del código lo refleja, así que el compilador no puede ayudar.

## Contexto y fuerzas

- **Los protocolos están en todas partes.** Las conexiones, los archivos, las transacciones, los constructores, los pagos y los periféricos de hardware tienen órdenes de operaciones legales.
- **Las revisiones en tiempo de ejecución atrapan los errores tarde.** Un error de «estado inválido» lanzado en producción suele ser la primera señal de un error de secuencia.
- **El compilador ve los puntos de llamada.** Si los estados son tipos, cada mal uso es visible durante la compilación.
- **El aliasing socava el estado estático.** Si dos referencias apuntan al mismo objeto y una avanza su estado, el tipo estático de la otra ahora es una mentira. Los lenguajes con propiedad (Rust) o tipos lineales resuelven esto; TypeScript no.
- **El estado a menudo depende de datos en tiempo de ejecución.** Si la autorización tuvo éxito solo se sabe después de una llamada de red, así que el código debe ramificarse y el estado estático debe seguir la rama.
- **Ergonomía.** Codificar los estados en los tipos agrega parámetros genéricos y más tipos que entender.

## Solución

Representa cada estado del protocolo como un tipo distinto, ya sea con clases separadas o con una sola clase genérica con un parámetro de tipo de estado. Luego:

1. Dale a cada operación una firma que solo exista en (o solo acepte) los estados donde es legal.
2. Haz que las operaciones que cambian de estado *devuelvan un valor nuevo* tipado con el siguiente estado, en lugar de mutar al receptor.
3. Donde el siguiente estado depende de un resultado en tiempo de ejecución, devuelve una unión de los posibles estados siguientes y deja que quien llama la estreche.
4. Haz privados los constructores para que la única forma de obtener un valor en un estado dado sea mediante las transiciones legales.

Los participantes son:

- **Marcadores de estado**: tipos que nombran los estados (`"created"`, `"authorized"`, `"captured"`, `"voided"`).
- **Descriptor con estado**: el objeto parametrizado por su estado, como `Payment<S>`.
- **Transiciones**: métodos o funciones con tipo `Payment<A> -> Payment<B>`.
- **Código cliente**: que solo puede expresar secuencias legales.

El estado de tipo difiere del patrón [Estado](../estado/), que también modela los estados del protocolo pero despacha según ellos en tiempo de ejecución: el objeto cambia su comportamiento internamente, y las llamadas ilegales las gestiona el objeto de estado (a menudo lanzando una excepción). El estado de tipo mueve ese conocimiento al verificador de tipos. También difiere de [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/), que restringe qué *datos* pueden existir; el estado de tipo restringe qué *operaciones* pueden llamarse y en qué orden.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Created: Payment.create()
    Created --> Authorized: authorize() succeeds
    Created --> Declined: authorize() declined
    Authorized --> Captured: capture()
    Authorized --> Voided: void()
    Captured --> Refunded: refund()
    Declined --> [*]
    Voided --> [*]
    Refunded --> [*]
```

Cada caja es un tipo. Cada flecha es un método que existe solo en el tipo de origen y devuelve el tipo de destino. `authorize()` tiene dos destinos posibles, así que devuelve una unión, y quien llama debe revisar cuál obtuvo antes de llamar a cualquier otra cosa. No hay flecha de `Authorized` a `Refunded`, así que no hay `refund()` en un pago autorizado, y el error de madrugada del planteamiento del problema no puede escribirse.

## Ejemplo

Esta versión en TypeScript usa una sola clase genérica con un parámetro de estado casi fantasma que también se guarda en un campo, para que los estados sean estructuralmente distintos. Los métodos declaran un parámetro `this` para restringir qué estados pueden llamarlos.

```typescript
type PaymentState = "created" | "authorized" | "declined" | "captured" | "voided" | "refunded";

interface CardProcessor {
  authorize(paymentId: string, amountCents: number, cardToken: string): Promise<{ approved: boolean; authCode?: string; reason?: string }>;
  capture(paymentId: string, authCode: string, amountCents: number): Promise<void>;
  release(paymentId: string, authCode: string): Promise<void>;
  refund(paymentId: string, amountCents: number): Promise<void>;
}

interface PaymentData {
  readonly id: string;
  readonly orderId: string;
  readonly amountCents: number;
  readonly authCode?: string;
  readonly declineReason?: string;
}

export class Payment<S extends PaymentState> {
  private constructor(
    readonly state: S,
    readonly data: PaymentData,
    private readonly processor: CardProcessor,
  ) {}

  static create(processor: CardProcessor, orderId: string, amountCents: number): Payment<"created"> {
    return new Payment("created", { id: crypto.randomUUID(), orderId, amountCents }, processor);
  }

  async authorize(
    this: Payment<"created">,
    cardToken: string,
  ): Promise<Payment<"authorized"> | Payment<"declined">> {
    const result = await this.processor.authorize(this.data.id, this.data.amountCents, cardToken);
    return result.approved && result.authCode
      ? new Payment("authorized", { ...this.data, authCode: result.authCode }, this.processor)
      : new Payment("declined", { ...this.data, declineReason: result.reason ?? "unknown" }, this.processor);
  }

  async capture(this: Payment<"authorized">): Promise<Payment<"captured">> {
    await this.processor.capture(this.data.id, this.authCode(), this.data.amountCents);
    return new Payment("captured", this.data, this.processor);
  }

  async void(this: Payment<"authorized">): Promise<Payment<"voided">> {
    await this.processor.release(this.data.id, this.authCode());
    return new Payment("voided", this.data, this.processor);
  }

  async refund(this: Payment<"captured">): Promise<Payment<"refunded">> {
    await this.processor.refund(this.data.id, this.data.amountCents);
    return new Payment("refunded", this.data, this.processor);
  }

  isAuthorized(): this is Payment<"authorized"> {
    return this.state === "authorized";
  }

  private authCode(): string {
    if (!this.data.authCode) throw new Error(`payment ${this.data.id} has no auth code`);
    return this.data.authCode;
  }
}
```

El código cliente se lee como el diagrama del protocolo, y el compilador rechaza cada flecha que no está en él.

```typescript
declare const processor: CardProcessor;
declare function shipOrder(orderId: string): Promise<boolean>;

async function checkout(orderId: string, amountCents: number, cardToken: string): Promise<string> {
  const created = Payment.create(processor, orderId, amountCents);
  const authorized = await created.authorize(cardToken);

  if (!authorized.isAuthorized()) {
    return `declined: ${authorized.data.declineReason}`;
  }

  // authorized is now Payment<"authorized">
  const shipped = await shipOrder(orderId);
  if (!shipped) {
    await authorized.void();
    return "voided: could not ship";
  }

  const captured = await authorized.capture();
  return `captured ${captured.data.id}`;
}

async function cancelAfterAuthorization(payment: Payment<"authorized">): Promise<void> {
  // await payment.refund();
  //   Error: The 'this' context of type 'Payment<"authorized">' is not assignable
  //   to method's 'this' of type 'Payment<"captured">'.
  await payment.void(); // the only legal way to release an authorized payment
}
```

La línea comentada es el error del planteamiento del problema. Ya no compila, y el mensaje de error apunta exactamente a la regla del protocolo que se rompió.

Queda un hueco, y vale la pena ser honestos al respecto: TypeScript no te impide conservar la referencia antigua `authorized` y llamar a `capture()` sobre ella dos veces. Rust lo impide porque `capture(self)` consume el valor. En TypeScript, agrega una guarda en tiempo de ejecución contra el doble uso (una bandera de «consumido», o una clave de idempotencia en el procesador) donde importe.

## Cuándo usarlo

- Una API tiene un protocolo claro y pequeño y el mal uso es costoso: pagos, transacciones de bases de datos, conexiones de red, descriptores de archivos, controladores de hardware, contextos criptográficos.
- Publicas una biblioteca y quieres que las personas usuarias descubran la secuencia legal mediante el autocompletado y los errores de compilación en lugar de la documentación.
- Constructores con pasos obligatorios: un constructor de solicitudes que no te deja llamar a `send()` hasta que se fijen una URL y un método (un [Constructor](../constructor/) con tipos).
- Tu lenguaje hace cumplir la propiedad única o el uso lineal (Rust, o lenguajes con [sistemas de tipos subestructurales](https://en.wikipedia.org/wiki/Substructural_type_system)), así que el estado estático no puede perderse por aliasing.
- Flujos de trabajo donde cada paso produce datos nuevos que necesita el siguiente, así que devolver un valor nuevo con tipo es natural igualmente.

## Cuándo no usarlo

- El estado se guarda y se vuelve a cargar, como un registro de pedido en una base de datos cuyo estado cambia a lo largo de días. El tipo se pierde en la frontera del almacenamiento; usa una unión discriminada y [Analiza, no valides](../analiza-no-valides/) al cargarlo.
- El objeto se comparte y se muta desde muchos lugares, como una entrada de un pool de conexiones. El estado estático por referencia no coincide con un estado dinámico compartido; usa el patrón [Estado](../estado/) o una [Máquina de estados finitos](../máquina-de-estados-finitos/) en tiempo de ejecución.
- El protocolo es grande o cambia seguido. Docenas de estados y transiciones como tipos se vuelven difíciles de mantener.
- La mayoría de las transiciones dependen de resultados en tiempo de ejecución, así que casi cada llamada devuelve una unión que debe estrecharse. Las garantías estáticas se reducen mientras la ceremonia crece.
- Tu equipo o tu lenguaje hacen oscura la codificación. Una revisión en tiempo de ejecución bien probada puede servir mejor que tipos que nadie puede leer.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las secuencias de operaciones ilegales son errores de compilación | Más tipos y parámetros genéricos que leer y mantener |
| El autocompletado muestra solo las operaciones legales para el estado actual | Sin propiedad ni tipos lineales, las referencias antiguas todavía pueden usarse mal |
| No hay revisiones defensivas de «estado inválido» en cada método | El estado se pierde cuando los valores se serializan o se guardan |
| El protocolo queda documentado en las firmas | La ramificación en tiempo de ejecución produce uniones que deben estrecharse en cada paso |
| Refactorizar el protocolo saca a la luz cada punto de llamada afectado | Las API que mutan deben rediseñarse para devolver valores nuevos |

La tensión central está entre la certeza estática y la realidad dinámica. El estado de tipo es más fuerte cuando toda la vida del objeto ocurre dentro de una función o una solicitud, así que el compilador ve cada paso. Se debilita cuando el estado cruza una frontera que el verificador de tipos no puede seguir: el almacenamiento, la red, las referencias compartidas o las tareas concurrentes. Úsalo para los descriptores de protocolo de vida corta, y recurre a las máquinas de estados en tiempo de ejecución para las entidades de vida larga o compartidas.

## Notas de implementación

- **Haz los estados estructuralmente distintos.** TypeScript compara los tipos de forma estructural, así que un parámetro de tipo sin usar no distingue `Payment<"created">` de `Payment<"captured">`. Guarda el estado en un campo (como hace el ejemplo) o usa un marcador de [Tipo con marca](../tipo-con-marca/).
- **Usa parámetros `this` o clases separadas.** Un parámetro `this: Payment<"authorized">` restringe un método a un estado. Las clases separadas por estado son más verbosas pero dan mensajes de error más claros y mejor autocompletado.
- **Devuelve, no mutes.** Mutar al receptor y cambiar su tipo estático es imposible en TypeScript. Devuelve el siguiente estado como un valor nuevo.
- **Proporciona guardas de tipo para la ramificación.** Métodos como `isAuthorized()` permiten que quienes llaman estrechen limpiamente una unión de estados.
- **Combínalo con la gestión de recursos.** Para los descriptores que deben cerrarse, empareja el estado de tipo con [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/) o las declaraciones `using` para que se llegue al estado final incluso ante errores.
- **En Rust, consume `self`.** Recibir `self` por valor en los métodos de transición hace inutilizable el estado antiguo, lo que cierra por completo el hueco del aliasing.

## Usos conocidos

- El trabajo original sobre el estado de tipo de Strom y Yemini agregó la revisión del estado de tipo al lenguaje NIL en IBM Research en la década de 1980.
- Las capas de abstracción de hardware de Rust para microcontroladores usan el estado de tipo para los pines y los periféricos: un pin configurado como entrada no expone métodos de salida como `set_high()`. The Embedded Rust Book documenta la técnica.
- El capítulo del libro de Rust sobre los patrones de diseño orientados a objetos muestra un flujo de publicación de blog codificado como tipos distintos (`DraftPost`, `PendingReviewPost`, `Post`).
- El lenguaje Plaid de la Universidad Carnegie Mellon se diseñó alrededor de la programación orientada a estados de tipo.
- Los proyectos de investigación Fugue y Vault de Microsoft, de DeLine y Fähndrich, revisaban protocolos de estado de tipo para recursos en C# y en código parecido a C.

## Patrones relacionados

- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): restringe los datos; el estado de tipo restringe las operaciones y su orden.
- [Estado](../estado/): la versión orientada a objetos en tiempo de ejecución, donde el objeto cambia su comportamiento a medida que cambia su estado.
- [Máquina de estados finitos](../máquina-de-estados-finitos/): el modelo que el estado de tipo codifica en los tipos.
- [Constructor](../constructor/): un constructor con estado de tipo requiere los pasos obligatorios antes de que `build()` esté disponible.
- [Analiza, no valides](../analiza-no-valides/): recupera un tipo de estado preciso al cargar datos cuyo tipo se perdió en el almacenamiento.
- [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/): garantiza que se llegue al estado final de un protocolo de recursos.
- [Tipo con marca](../tipo-con-marca/): una forma de hacer estructuralmente distintos los marcadores de estado en TypeScript.

## Referencias y lecturas adicionales

- Robert E. Strom y Shaula Yemini, «Typestate: A programming language concept for enhancing software reliability», *IEEE Transactions on Software Engineering* SE-12(1), 1986. <https://doi.org/10.1109/TSE.1986.6312929>
- Robert DeLine y Manuel Fähndrich, «Typestates for Objects», *ECOOP 2004*, Lecture Notes in Computer Science 3086, Springer, 2004.
- Jonathan Aldrich, Joshua Sunshine, Darpan Saini y Zachary Sparks, «Typestate-oriented programming», *OOPSLA Companion (Onward!)*, ACM, 2009.
- Cliff L. Biffle, «The Typestate Pattern in Rust», cliffle.com. <https://cliffle.com/blog/rust-typestate/>
- Steve Klabnik y Carol Nichols, *The Rust Programming Language*, «Implementing an Object-Oriented Design Pattern». <https://doc.rust-lang.org/book/ch18-03-oo-design-patterns.html>
- The Rust Embedded Working Group, *The Embedded Rust Book*, «Typestate Programming». <https://docs.rust-embedded.org/book/static-guarantees/typestate-programming.html>
- Wikipedia, «Typestate analysis». <https://en.wikipedia.org/wiki/Typestate_analysis>
- Wikipedia, «Session type». <https://en.wikipedia.org/wiki/Session_type>
- Manual de TypeScript, «More on Functions» (declarar `this` en una función). <https://www.typescriptlang.org/docs/handbook/2/functions.html>
