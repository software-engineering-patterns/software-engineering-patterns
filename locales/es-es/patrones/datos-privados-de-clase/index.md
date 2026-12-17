---
title: Datos privados de clase
slug: datos-privados-de-clase
category: object-oriented-design
kind: pattern
summary: Mueve los atributos de una clase que se asignan una sola vez a un objeto de datos separado y cerrado, para que ni siquiera los métodos propios de la clase puedan cambiarlos después de la construcción.
aliases:
  - Private Class Data
tags:
  - encapsulation
  - structural
  - information-hiding
  - immutability
related:
  - objeto-inmutable
  - objeto-de-valor
  - ocultamiento-de-información
  - encapsular-registro
  - eliminar-método-de-asignación
  - memento
  - datos-mutables
---
# Datos privados de clase

## Resumen

Los Datos privados de clase dividen una clase en dos partes: un pequeño objeto de datos que guarda los atributos que deben quedar fijos una vez construido el objeto, y la clase misma, que guarda el comportamiento más cualquier estado que legítimamente cambie. El objeto de datos expone solo acceso de lectura, así que después de la construcción nadie puede sobrescribir esos atributos, incluidos los métodos de la clase que es dueña de ellos. Es una forma estrecha y defensiva de [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) dirigida al acceso de escritura desde dentro.

## Intención

Controlar el acceso de escritura a los atributos de una clase, separar los datos de los métodos que los usan, encapsular cómo se inicializan esos datos y darte una garantía de «final después de la construcción» en lenguajes o bases de código donde los modificadores de acceso ordinarios no la dan.

## Problema

Toma un cliente de pasarela de pagos en un servicio de pedidos. Se construye una vez al arrancar con un ID de comercio, una clave de API, una URL base, una moneda y un límite por cargo. También lleva un poco de estado operativo, como el número de fallas consecutivas, que usa para reportar su salud.

Al principio cada valor es un campo simple de la clase. Luego la base de código crece:

- Alguien agrega un método `useSandbox()` para una prueba de integración. Reasigna `this.baseUrl`. La prueba pasa. Un mes después un script de soporte lo llama en producción sobre la instancia compartida, y cada solicitud de ese proceso empieza a pegarle al sandbox.
- Un cambio de logging hace `logger.info(JSON.stringify(this))` para describir el cliente. La clave de API es un campo, así que se va al agregador de logs.
- Una refactorización fusiona dos métodos y se cuela una asignación a `this.maxAmountCents` donde se quería una variable local. El límite cambia en silencio para cada cargo posterior.

Marcar los campos como `private` no ayudó con ninguno de estos, porque las tres escrituras ocurren dentro de la clase. El acceso privado protege a una clase de sus clientes. No protege a una clase de sí misma, y en una clase de larga vida con muchos contribuidores, «sí misma» es mucho código.

## Contexto y fuerzas

- **Algunos atributos son configuración, otros son estado.** La identidad, las credenciales y los límites nunca deberían cambiar después de la construcción. Los contadores, las cachés y los manejadores de conexión cambian todo el tiempo. Una clase que mezcla ambos hace que cada campo parezca igualmente modificable.
- **Puede que el lenguaje no tenga un «final» por campo.** El JavaScript antiguo no tenía campos privados en absoluto, y las palabras clave `readonly` y `private` de TypeScript existen solo en tiempo de compilación. Los llamadores de JavaScript simple y las conversiones `as any` pasan directo sobre ellas.
- **Las reglas de inicialización pertenecen a un solo lugar.** La validación del formato del ID de comercio o del rango del límite debería ejecutarse una vez, no reimplementarse en cada método que pueda tocar el valor.
- **Los secretos necesitan una exposición controlada.** Quieres que la clave de API se use, nunca que se lea y se pase de un lado a otro, y desde luego no que se serialice por accidente.
- **Los tipos adicionales cuestan algo.** Cada clase adicional es una indirección más para quienes leen. Una clase de diez líneas con dos campos no gana nada al dividirse.

## Solución

Crea una clase de datos separada que guarde los atributos que no deben cambiar después de la construcción. Su constructor recibe cada valor, lo valida y lo guarda en campos que no se pueden escribir desde fuera. Expón getters para los valores que quienes llaman pueden leer y métodos que revelen la intención (como «construye el encabezado de autorización») para los valores que solo deberían usar. No agregues setters.

La clase principal crea o recibe una instancia de la clase de datos y la guarda en un solo campo de solo lectura. Sus métodos leen a través de esa instancia. El estado operativo mutable se queda como campos ordinarios de la clase principal, donde ahora su mutabilidad es obvia porque es lo único que puede cambiar.

Participantes:

- **Clase de datos** (por ejemplo, `GatewayData`): es dueña de los atributos protegidos, los valida en la construcción y ofrece acceso de solo lectura.
- **Clase principal** (por ejemplo, `PaymentGateway`): es dueña del comportamiento. Guarda una referencia al objeto de datos y cualquier estado genuinamente mutable.
- **Cliente**: construye la clase principal con los valores iniciales y usa su comportamiento. Nunca ve directamente el objeto de datos.

El patrón aplica el [Ocultamiento de información](../ocultamiento-de-información/) un nivel más adentro: la clase principal depende de la interfaz del objeto de datos, no de campos crudos que podría sobrescribir.

## Estructura

```mermaid
classDiagram
    class PaymentGateway {
        -data: GatewayData
        -consecutiveFailures: number
        +charge(request) Promise~ChargeResult~
        +healthy boolean
        +describe() object
    }
    class GatewayData {
        -merchantId: string
        -apiKey: string
        -baseUrl: URL
        -maxAmountCents: number
        +constructor(settings)
        +merchantId string
        +maxAmountCents number
        +endpoint(path) URL
        +authorizationHeader() string
        +toJSON() object
    }
    class Client
    Client --> PaymentGateway : uses
    PaymentGateway *-- GatewayData : owns, reads only
```

El cliente construye un `PaymentGateway` a partir de unos ajustes. La pasarela le pasa esos ajustes a `GatewayData`, que los valida y los guarda. A partir de ahí la pasarela lee a través de getters y métodos auxiliares. La flecha de composición es de un solo sentido y de solo lectura: no hay ningún método en `GatewayData` que cambie algo, así que ninguna ruta de código en `PaymentGateway`, como sea que evolucione, puede alterar el ID de comercio ni la clave.

## Ejemplo

TypeScript ahora tiene `#fields` privados en tiempo de ejecución, que cierran el hueco que `private` deja abierto. La clase de datos los usa junto con `readonly` y `Object.freeze`, así que la garantía se cumple en tiempo de compilación y en tiempo de ejecución.

```typescript
type Currency = "USD" | "EUR" | "GBP";

interface GatewaySettings {
  merchantId: string;
  apiKey: string;
  baseUrl: string;
  currency: Currency;
  maxAmountCents: number;
}

class GatewayData {
  readonly #merchantId: string;
  readonly #apiKey: string;
  readonly #baseUrl: URL;
  readonly #currency: Currency;
  readonly #maxAmountCents: number;

  constructor(settings: GatewaySettings) {
    if (!/^m_[a-z0-9]{8,}$/.test(settings.merchantId)) {
      throw new Error("merchantId must look like m_xxxxxxxx");
    }
    if (!Number.isInteger(settings.maxAmountCents) || settings.maxAmountCents <= 0) {
      throw new RangeError("maxAmountCents must be a positive integer");
    }
    this.#merchantId = settings.merchantId;
    this.#apiKey = settings.apiKey;
    this.#baseUrl = new URL(settings.baseUrl);
    this.#currency = settings.currency;
    this.#maxAmountCents = settings.maxAmountCents;
    Object.freeze(this);
  }

  get merchantId(): string { return this.#merchantId; }
  get currency(): Currency { return this.#currency; }
  get maxAmountCents(): number { return this.#maxAmountCents; }

  // Return a fresh URL so callers cannot mutate the stored one.
  endpoint(path: string): URL { return new URL(path, this.#baseUrl); }

  // The key is used, never handed out.
  authorizationHeader(): string { return `Bearer ${this.#apiKey}`; }

  toJSON() {
    return { merchantId: this.#merchantId, baseUrl: this.#baseUrl.href, currency: this.#currency };
  }
}
```

La clase principal guarda el objeto de datos en un solo campo de solo lectura y mantiene su estado mutable visiblemente separado:

```typescript
interface ChargeRequest { orderId: string; amountCents: number; cardToken: string }
interface ChargeResult { chargeId: string; status: "succeeded" | "declined" }

class PaymentGateway {
  readonly #data: GatewayData;
  readonly #http: typeof fetch;
  #consecutiveFailures = 0; // operational state: allowed to change

  constructor(settings: GatewaySettings, http: typeof fetch = fetch) {
    this.#data = new GatewayData(settings);
    this.#http = http;
  }

  async charge(request: ChargeRequest): Promise<ChargeResult> {
    const limit = this.#data.maxAmountCents;
    if (request.amountCents > limit) {
      throw new RangeError(`amount ${request.amountCents} exceeds limit ${limit}`);
    }
    const response = await this.#http(this.#data.endpoint("/v1/charges"), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: this.#data.authorizationHeader(),
        "idempotency-key": request.orderId,
      },
      body: JSON.stringify({
        merchant: this.#data.merchantId,
        currency: this.#data.currency,
        amount: request.amountCents,
        source: request.cardToken,
      }),
    });
    if (!response.ok) {
      this.#consecutiveFailures += 1;
      throw new Error(`charge failed with HTTP ${response.status}`);
    }
    this.#consecutiveFailures = 0;
    const body = (await response.json()) as { id: string; outcome: "succeeded" | "declined" };
    return { chargeId: body.id, status: body.outcome };
  }

  get healthy(): boolean { return this.#consecutiveFailures < 3; }

  describe() { return { ...this.#data.toJSON(), healthy: this.healthy }; }
}
```

Usarla se ve como cualquier otro cliente. La diferencia aparece cuando alguien intenta hacer lo incorrecto:

```typescript
const gateway = new PaymentGateway({
  merchantId: "m_7f3a9c21",
  apiKey: "sk_live_loaded_from_secret_store",
  baseUrl: "https://api.payments.example",
  currency: "USD",
  maxAmountCents: 500_000,
});

const result = await gateway.charge({ orderId: "ord_1042", amountCents: 12_999, cardToken: "tok_visa_4242" });
console.log(result.status);

console.log(JSON.stringify(gateway.describe()));
// {"merchantId":"m_7f3a9c21","baseUrl":"https://api.payments.example/","currency":"USD","healthy":true}

// A later "useSandbox" method has nothing to assign to:
// this.#data.baseUrl = ...  -> compile error: no setter, and #baseUrl is private to GatewayData
// this.#data = new GatewayData(...) -> compile error: #data is readonly
```

La clave de API nunca aparece en la salida serializada, el límite no puede desviarse y el único campo que cambia después de la construcción es el contador de fallas, que es exactamente lo que quien lee espera que cambie.

## Cuándo usarlo

- Un objeto de larga vida (un cliente, una sesión, un servicio configurado) tiene atributos que deben quedar fijos durante toda su vida, y mucha gente edita la clase.
- Los secretos o los identificadores deberían poder usarse dentro de la clase pero nunca exponerse, reasignarse ni serializarse.
- Trabajas en un lenguaje o una base de código sin inmutabilidad confiable por campo (JavaScript antiguo, lenguajes de scripting, código que consumen llamadores sin tipos) y necesitas una garantía en tiempo de ejecución.
- La clase mezcla configuración que se asigna una vez con estado que cambia con frecuencia, y quieres que la diferencia sea visible en la estructura del código.
- La validación de los valores iniciales está repartida entre métodos y quieres que se ejecute una vez, en la construcción.

## Cuándo no usarlo

- Todo el objeto puede ser inmutable. Conviértelo en un [Objeto inmutable](../objeto-inmutable/) o en un [Objeto de valor](../objeto-de-valor/) en lugar de dividirlo.
- La clase es pequeña y le pertenece a una sola persona. `readonly #field` en la clase misma da la misma protección en tiempo de compilación y de ejecución sin un segundo tipo.
- Los valores están hechos para cambiar. Ocultarlos detrás de getters solo para agregar setters después es ceremonia sin beneficio.
- Solo necesitas impedir que llamadores externos cambien un registro. [Encapsular registro](../encapsular-registro/) y [Eliminar método de asignación](../eliminar-método-de-asignación/) lo atacan de forma más directa.
- Bucles internos críticos para el rendimiento donde la indirección adicional y los objetos congelados importan de forma medible (raro, pero perfila antes de suponer cualquiera de las dos cosas).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los atributos que se asignan una vez no se pueden sobrescribir, ni siquiera desde los métodos propios de la clase | Una clase más que nombrar, leer y mantener sincronizada con la clase principal |
| El estado mutable está visiblemente separado de la configuración | Los getters agregan código repetitivo, sobre todo con muchos campos |
| La validación se ejecuta una vez, en un constructor | La clase principal lee a través de un salto adicional, que a algunos les parece ruidoso |
| Los secretos se pueden usar sin exponerse ni serializarse | La protección es superficial: un objeto mutable guardado (arreglo, Date, URL) todavía se puede mutar a menos que se copie |
| Funciona como garantía en tiempo de ejecución, no solo como pista para el verificador de tipos | En gran medida redundante en lenguajes con modificadores final o readonly fuertes por campo |

La tensión central está entre una garantía estructural y la simplicidad. El `readonly #field` del TypeScript moderno ya da la mayor parte de aquello para lo que se inventó este patrón, así que en una clase pequeña el patrón es excesivo. Se gana su lugar cuando una clase es grande y compartida, cuando los datos que se asignan una vez son un grupo coherente que vale la pena nombrar o cuando quieres la serialización, la validación y el manejo de secretos de ese grupo en un solo lugar. Úsalo como una frontera deliberada, no como un envoltorio predeterminado alrededor de cada campo.

## Notas de implementación

- **Copia las entradas y salidas mutables.** Guardar el arreglo o el `Date` de quien llama significa que quien llama todavía puede cambiarlo. Copia al entrar y devuelve copias (o vistas de solo lectura) al salir. Bloch las llama copias defensivas.
- **Congela el objeto de datos.** `Object.freeze(this)` al final del constructor impide agregar y reasignar propiedades en tiempo de ejecución. Es superficial, así que los objetos anidados necesitan su propio congelamiento o copia.
- **Prefiere métodos que revelen la intención sobre getters para los valores sensibles.** `authorizationHeader()` es más seguro que `get apiKey()`, porque limita lo que quienes llaman pueden hacer con el secreto.
- **Controla la serialización.** Implementa `toJSON` en el objeto de datos, y no confíes solo en que `JSON.stringify` omita los campos privados, porque una refactorización posterior podría convertirlos en públicos.
- **Conoce las herramientas de tu lenguaje.** En TypeScript, `private` y `readonly` desaparecen en tiempo de ejecución; los `#fields` no. En Java, los campos `final` dan gran parte de la garantía sin una clase separada. En C#, los campos `readonly` y las propiedades solo `init` hacen lo mismo.
- **Pruebas.** Prueba directamente la validación de la clase de datos. Prueba la clase principal con un `fetch` falso y verifica tanto el comportamiento como que `describe()` y los logs nunca contengan el secreto.
- **No lo confundas con un objeto de parámetros.** Una interfaz de ajustes que agrupa los argumentos del constructor es cuestión de comodidad; los Datos privados de clase tratan de quién puede escribir después.

## Usos conocidos

- El patrón está documentado con este nombre en el catálogo de SourceMaking, que lo lista entre los patrones estructurales con la intención «controlar el acceso de escritura a los atributos de la clase».
- El código JavaScript escrito antes de los campos privados de clase solía usar closures para guardar datos que se asignan una vez, devolviendo un objeto cuyos métodos podían leer pero no reasignar los valores capturados; el [patrón módulo](https://en.wikipedia.org/wiki/Module_pattern) es la forma más conocida.
- Muchos clientes de SDK separan un objeto de configuración inmutable del cliente que lo usa. El AWS SDK for Java 2.x, por ejemplo, construye clientes de servicio inmutables mediante constructores, así que la región y el proveedor de credenciales de un cliente no se pueden reasignar después de la construcción.

## Patrones relacionados

- [Objeto inmutable](../objeto-inmutable/): hace inmutable todo el objeto; los Datos privados de clase congelan solo el subconjunto que no debe cambiar y dejan mutable el estado operativo.
- [Objeto de valor](../objeto-de-valor/): la clase de datos a menudo es un objeto de valor en todo menos en el nombre, comparado por su contenido y sin identidad.
- [Ocultamiento de información](../ocultamiento-de-información/): el principio que este patrón aplica dentro de una sola clase.
- [Encapsular registro](../encapsular-registro/): la refactorización que envuelve datos crudos en un objeto con acceso controlado, un primer paso común hacia este patrón.
- [Eliminar método de asignación](../eliminar-método-de-asignación/): la refactorización que quita los setters de los campos que deberían quedar fijos después de la construcción.
- [Memento](../memento/): también empaqueta el estado de un objeto en un objeto separado, pero para capturarlo y restaurarlo, no para impedir escrituras.
- [Datos mutables](../datos-mutables/): el olor de código contra el que este patrón protege para un conjunto específico de campos.

## Referencias y lecturas adicionales

- SourceMaking, «Private Class Data». <https://sourcemaking.com/design_patterns/private_class_data>
- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 15(12), 1972. El artículo fundacional sobre el ocultamiento de información. <https://doi.org/10.1145/361598.361623>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Ver «Minimize the accessibility of classes and members», «Minimize mutability» y «Make defensive copies when needed».
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Encapsulate Record», «Encapsulate Variable» y «Remove Setting Method». <https://martinfowler.com/books/refactoring.html>
- MDN Web Docs, «Private elements». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
- Manual de TypeScript, «Classes», que trata `readonly`, `private` y los campos privados de ECMAScript. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, «Encapsulation (computer programming)». <https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)>
