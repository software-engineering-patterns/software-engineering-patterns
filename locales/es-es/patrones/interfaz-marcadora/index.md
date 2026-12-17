---
title: Interfaz marcadora
slug: interfaz-marcadora
category: object-oriented-design
kind: pattern
summary: Etiqueta un tipo con una interfaz que no agrega métodos, para que el código pueda verificar en tiempo de compilación o de ejecución que un valor tiene una propiedad que el sistema de tipos no puede expresar de otra forma.
aliases:
  - Interfaz de etiquetado
  - Interfaz etiqueta
  - Marker Interface
  - Tagging Interface
  - Tag Interface
tags:
  - interfaces
  - type-system
  - metadata
  - java
related:
  - tipo-con-marca
  - principio-de-segregación-de-interfaces
  - principio-de-sustitución-de-liskov
  - objeto-de-extensión
  - interfaz-que-revela-la-intención
  - tipado-con-cadenas
---
# Interfaz marcadora

## Resumen

Una interfaz marcadora no declara comportamiento propio. Una clase la implementa solo para decir «tengo esta propiedad»: se me puede serializar con seguridad, registrar en el log con seguridad, reintentar con seguridad. El código al que le importa verifica el marcador, ya sea mediante el sistema de tipos en tiempo de compilación o con una prueba en tiempo de ejecución. En TypeScript, una interfaz vacía no marca nada, por el tipado estructural, así que el marcador debe llevar una propiedad de símbolo única para funcionar.

## También conocido como

Interfaz de etiquetado o interfaz etiqueta (tagging interface, tag interface). La propia documentación de Java llama a `java.util.EventListener` «una interfaz de etiquetado». El [artículo de Wikipedia](https://en.wikipedia.org/wiki/Marker_interface_pattern) usa el nombre «marker interface pattern».

## Intención

Adjuntar una propiedad semántica a un tipo de una forma que el compilador pueda verificar y que el código pueda probar, sin agregar ningún método. Joshua Bloch, en *Effective Java*, argumenta que esa es la ventaja de una interfaz marcadora sobre una anotación: define un tipo, así que los errores se pueden detectar en tiempo de compilación en lugar de en tiempo de ejecución.

## Problema

Considera el pipeline de eventos de una plataforma de comercio electrónico. Cada evento de dominio (`OrderPlaced`, `PaymentCaptured`, `CustomerRegistered`, `AddressChanged`) se escribe en el log de la aplicación para depurar. Eso estuvo bien hasta la revisión de privacidad: `CustomerRegistered` contiene un correo electrónico y una fecha de nacimiento, y `AddressChanged` contiene una dirección postal. Ambos terminaron en un índice de logs que docenas de ingenieros pueden consultar y que se conserva durante un año.

La corrección rápida es una lista de exclusión en el logger: omitir los eventos cuyo nombre sea `CustomerRegistered` o `AddressChanged`. Dos meses después alguien agrega `PhoneNumberVerified` y olvida la lista. La lista de exclusión falla abierta: cada evento nuevo se registra a menos que alguien se acuerde de excluirlo. Una comparación de cadenas sobre nombres de clase también es [Tipado con cadenas](../tipado-con-cadenas/) y se rompe con la minificación.

Quieres el comportamiento predeterminado opuesto. Un evento debería llegar al log solo cuando su autor lo haya declarado seguro de forma explícita, y el compilador debería rechazar `logger.event(customerRegistered)` antes de que el código se publique. La propiedad «seguro para el log» no tiene métodos: no hay nada que llamar. Es una afirmación sobre los datos que un tipo debería llevar.

## Contexto y fuerzas

- **Algunas propiedades no tienen comportamiento.** Seguro para el log, seguro para la caché, idempotente, inmutable: son promesas, no operaciones.
- **Fallar cerrado es mejor que fallar abierto.** Para las propiedades de seguridad, sin marcar debería significar «no permitido», para que los tipos nuevos queden excluidos hasta que alguien piense en ellos.
- **Las verificaciones en tiempo de compilación son más baratas que los incidentes.** Un error de tipo en el editor es mejor que un hallazgo de privacidad en producción.
- **Algunas verificaciones deben hacerse en tiempo de ejecución.** Los valores que llegan por fontanería genérica (buses de mensajes, ganchos de plugins) perdieron sus tipos estáticos.
- **El tipado estructural ignora los nombres.** En TypeScript, dos tipos con la misma forma son el mismo tipo, así que un marcador debe cambiar la forma.
- **Los marcadores se heredan.** Una subclase de una clase marcada también queda marcada, sea o no todavía cierto.

## Solución

Define una interfaz cuyo único propósito sea nombrar la propiedad. Los tipos que tienen la propiedad la implementan; el código que requiere la propiedad acepta solo esa interfaz, y el código que recibe valores sin tipo la verifica.

Los participantes son:

- **Marcador**: la interfaz, como `SafeToLog`. En lenguajes con tipado nominal (Java, C#) puede estar vacía. En TypeScript guarda una propiedad cuya clave es un [símbolo único](https://www.typescriptlang.org/docs/handbook/symbols.html), lo que hace imposible cumplirla por accidente.
- **Tipos marcados**: las clases o los tipos de objeto que implementan el marcador, optando por él de forma explícita.
- **Consumidor**: una función o un servicio cuyo tipo de parámetro requiere el marcador (`event(payload: SafeToLog)`), o que lo verifica en tiempo de ejecución con una guarda de tipo.

En un [sistema de tipos estructural](https://en.wikipedia.org/wiki/Structural_type_system) como el de TypeScript, el patrón se funde con el [Tipo con marca](../tipo-con-marca/). La diferencia es el enfoque: un tipo con marca marca un valor, normalmente un primitivo, para que una cadena `CustomerId` no se pueda pasar donde se espera un `OrderId`. Una interfaz marcadora marca una clase o un tipo de objeto con una capacidad que los consumidores verifican. Ambos se apoyan en una propiedad que solo el código deliberado puede aportar.

## Estructura

```mermaid
classDiagram
    class SafeToLog {
        <<interface>>
        +[SafeToLog]: true
    }
    class OrderPlaced {
        +orderId: string
        +totalCents: number
    }
    class PaymentCaptured {
        +paymentId: string
        +amountCents: number
    }
    class CustomerRegistered {
        +customerId: string
        +email: string
    }
    class EventLogger {
        +event(payload: SafeToLog)
        +maybeEvent(payload: unknown)
    }
    SafeToLog <|.. OrderPlaced
    SafeToLog <|.. PaymentCaptured
    EventLogger ..> SafeToLog : accepts only
```

`OrderPlaced` y `PaymentCaptured` implementan el marcador; `CustomerRegistered` no. El método tipado del logger acepta solo `SafeToLog`, así que pasar un `CustomerRegistered` no compila. Su punto de entrada sin tipo, que usa el bus de eventos genérico, verifica el marcador en tiempo de ejecución y para los eventos sin marcar registra solo el nombre y el id del evento.

## Ejemplo

Primero, la trampa. En TypeScript una interfaz vacía no hace nada útil, porque todo objeto la cumple estructuralmente:

```typescript
interface Serializable {} // a Java habit that does not work here

function persist(value: Serializable): void { /* ... */ }
persist({ socket: new WebSocket("wss://example.com") }); // compiles fine
```

Un símbolo único lo arregla. El símbolo es a la vez la etiqueta en tiempo de ejecución y la clave del único miembro del tipo, así que el marcador existe en ambos mundos:

```typescript
export const SafeToLog: unique symbol = Symbol("SafeToLog");
export interface SafeToLog {
  readonly [SafeToLog]: true;
}

export function isSafeToLog(value: unknown): value is SafeToLog {
  return typeof value === "object" && value !== null && (value as Record<PropertyKey, unknown>)[SafeToLog] === true;
}
```

Los eventos optan por él de forma explícita. Los eventos sin marcar quedan excluidos por omisión:

```typescript
interface DomainEvent {
  readonly type: string;
  readonly aggregateId: string;
  readonly occurredAt: Date;
}

class OrderPlaced implements DomainEvent, SafeToLog {
  readonly [SafeToLog] = true as const;
  readonly type = "OrderPlaced";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly totalCents: number, readonly itemCount: number) {}
}

class PaymentCaptured implements DomainEvent, SafeToLog {
  readonly [SafeToLog] = true as const;
  readonly type = "PaymentCaptured";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly amountCents: number, readonly provider: string) {}
}

class CustomerRegistered implements DomainEvent {
  readonly type = "CustomerRegistered";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly email: string, readonly dateOfBirth: string) {}
}
```

El logger ofrece una ruta tipada que hace cumplir el marcador en tiempo de compilación y una ruta defensiva para los valores cuyo tipo estático se perdió:

```typescript
class EventLogger {
  constructor(private readonly sink: (line: string) => void) {}

  event(payload: DomainEvent & SafeToLog): void {
    this.sink(JSON.stringify({ level: "info", ...payload }));
  }

  maybeEvent(payload: DomainEvent): void {
    if (isSafeToLog(payload)) return this.event(payload);
    // Fail closed: log only metadata for events nobody has reviewed.
    this.sink(JSON.stringify({ level: "info", type: payload.type, aggregateId: payload.aggregateId, redacted: true }));
  }
}

const logger = new EventLogger(console.log);

logger.event(new OrderPlaced("ord-5531", 12_998, 3));
// logger.event(new CustomerRegistered("cust-77", "ana@example.com", "1990-04-12"));
//   compile error: property '[SafeToLog]' is missing

const fromBus: DomainEvent[] = [
  new PaymentCaptured("pay-881", 12_998, "card"),
  new CustomerRegistered("cust-77", "ana@example.com", "1990-04-12"),
];
for (const e of fromBus) logger.maybeEvent(e);
// {"level":"info","type":"PaymentCaptured",...,"amountCents":12998,"provider":"card"}
// {"level":"info","type":"CustomerRegistered","aggregateId":"cust-77","redacted":true}
```

`JSON.stringify` omite las propiedades con clave de símbolo, así que el marcador no se filtra a las líneas del log, y propagar una instancia de clase copia solo sus propios campos enumerables, que es lo que quieres para estos objetos de evento planos.

## Cuándo usarlo

- Un tipo tiene una propiedad en la que los consumidores deben confiar pero que no implica comportamiento: seguro para el log, seguro para la caché, idempotente, inmutable, aprobado para exportar.
- Quieres un comportamiento que falle cerrado, donde los tipos nuevos quedan excluidos hasta que sus autores opten por el marcador.
- Quieres que el compilador haga cumplir la propiedad en los lugares de llamada que importan, no solo una verificación en tiempo de ejecución.
- Los valores fluyen por infraestructura genérica (buses de mensajes, middleware, serializadores) que debe tomar decisiones sin conocer cada tipo concreto.
- En Java o C#, necesitas un tipo que los métodos puedan aceptar como parámetro, cosa que una anotación o un atributo no pueden dar.

## Cuándo no usarlo

- La propiedad viene con comportamiento. Si «serializable» significa «tiene un método `toJSON()`», pon ese método en la interfaz y quita el marcador.
- Solo necesitas metadatos en tiempo de ejecución, como un framework que escanea clases al arrancar. Las anotaciones, los atributos o los decoradores encajan mejor, y las guías de diseño de .NET de Microsoft recomiendan atributos personalizados en lugar de interfaces marcadoras por esa razón.
- La propiedad aplica a valores en lugar de tipos (esta cadena es un correo validado). Usa un [Tipo con marca](../tipo-con-marca/).
- Puede que las subclases no conserven la propiedad. Un marcador se hereda, así que una subclase de un evento `SafeToLog` que agrega un campo de correo sigue marcada. Si ese riesgo es alto, marca solo clases finales o usa una verificación que no se herede.
- El conjunto de tipos marcados es pequeño, fijo y conocido. Una unión discriminada de exactamente esos tipos es más clara y queda verificada por completo.
- Estás en TypeScript y te tienta escribir una interfaz vacía. Aceptará todo y no protegerá nada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La propiedad se vuelve un tipo que el compilador verifica en los lugares de llamada | No dice nada sobre cómo se logra la propiedad; el marcador es una promesa, no una prueba |
| Marcar de forma opcional hace que el valor predeterminado falle cerrado | Lo heredan las subclases aunque la propiedad ya no se cumpla |
| Funciona en tiempo de ejecución y de compilación cuando se respalda con un símbolo | En los sistemas de tipos estructurales, un marcador vacío ingenuo no vale nada |
| Barato: sin métodos que implementar, sin objetos adicionales | Puede multiplicarse en muchas interfaces diminutas difíciles de auditar |
| Se puede buscar: «buscar implementaciones» lista cada tipo que optó por él | No puede llevar parámetros, a diferencia de las anotaciones o los atributos |

La tensión central está entre una promesa verificada y una promesa en la que se confía. El compilador puede verificar que una clase dice ser segura para el log; no puede verificar que de verdad lo sea. El marcador mueve la decisión al lugar correcto (el autor del tipo, en el momento de escribirlo) y la hace visible en la revisión de código, pero alguien todavía tiene que tomar la decisión con cuidado. Combina los marcadores con pruebas o reglas de lint donde la propiedad se pueda verificar de forma mecánica, por ejemplo verificando que ningún campo llamado `email` aparezca en un tipo marcado.

## Notas de implementación

- **Usa un símbolo único en TypeScript.** Una propiedad con nombre de cadena como `__safeToLog` también funciona, pero puede chocar y puede establecerse por accidente desde datos sin tipo como JSON analizado. Un símbolo no puede aparecer en JSON.
- **Exporta el símbolo desde un solo módulo.** Dos copias del módulo (por ejemplo, dos versiones de un paquete) producen dos símbolos distintos, y las verificaciones en tiempo de ejecución fallan. Usa `Symbol.for("acme.SafeToLog")` si los marcadores deben funcionar entre bundles, a costa de un nombre global.
- **Conserva la guarda de tipo junto al marcador.** Los consumidores nunca deberían inspeccionar el símbolo directamente.
- **Prefiere tipos intersección para los consumidores tipados.** `DomainEvent & SafeToLog` conserva en la firma los demás requisitos del consumidor.
- **Cuida la herencia.** Si las subclases pueden agregar datos sensibles, revisa los marcadores de las clases base, o sella las clases con una convención o una regla de lint.
- **Considera la alternativa de las anotaciones.** La guía de Bloch es que si quieres definir un tipo, uses una interfaz marcadora; si necesitas marcar elementos que no son clases, o trabajar dentro de un framework lleno de anotaciones, uses una anotación. Los decoradores de TypeScript son lo más parecido a las anotaciones, pero solo existen en tiempo de ejecución.
- **Prueba el valor predeterminado.** Una prueba unitaria que construye un evento sin marcar y verifica que se redacta protege la propiedad de fallar cerrado frente a refactorizaciones futuras.

## Usos conocidos

- `java.io.Serializable` de Java marca las clases cuyas instancias puede escribir la serialización integrada; `ObjectOutputStream` rechaza los objetos cuyas clases no la implementan.
- `java.util.RandomAccess` de Java marca las implementaciones de listas con acceso rápido por índice, para que los algoritmos genéricos puedan elegir una estrategia más rápida.
- `java.lang.Cloneable` de Java cambia el comportamiento de `Object.clone()`; Bloch la cita como ejemplo de cómo no diseñar una interfaz así, porque el marcador altera un método de una superclase en lugar de definir un tipo.
- `java.util.EventListener` de Java está documentada como una interfaz de etiquetado que extienden todas las interfaces de listeners de eventos.
- .NET favorece atributos como `SerializableAttribute`, y su regla de análisis de código CA1040 advierte contra las interfaces vacías a menos que el marcado deba verificarse en tiempo de compilación.

## Patrones relacionados

- [Tipo con marca](../tipo-con-marca/): el mismo truco de la propiedad única aplicado a valores, normalmente primitivos, para obtener tipado nominal en un sistema de tipos estructural.
- [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/): un marcador es el caso límite de una interfaz estrecha, con cero métodos.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): las subclases de una clase marcada heredan la promesa y deben cumplirla.
- [Objeto de extensión](../objeto-de-extensión/): cuando una capacidad necesita comportamiento y es opcional por instancia, pide una extensión en lugar de verificar un marcador.
- [Interfaz que revela la intención](../interfaz-que-revela-la-intención/): un marcador bien nombrado declara la intención en el sistema de tipos.
- [Tipado con cadenas](../tipado-con-cadenas/): el antipatrón que un marcador reemplaza cuando el código verifica nombres de clase o banderas de cadena.

## Referencias y lecturas adicionales

- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 41, «Use marker interfaces to define types», y el ítem 39, «Prefer annotations to naming patterns».
- Documentación de Java SE, «Interface Serializable». <https://docs.oracle.com/javase/8/docs/api/java/io/Serializable.html>
- Documentación de Java SE, «Interface RandomAccess». <https://docs.oracle.com/javase/8/docs/api/java/util/RandomAccess.html>
- Documentación de Java SE, «Interface EventListener». <https://docs.oracle.com/javase/8/docs/api/java/util/EventListener.html>
- Microsoft Learn, «Interface Design» (guías de diseño de .NET Framework). <https://learn.microsoft.com/en-us/dotnet/standard/design-guidelines/interface>
- Microsoft Learn, «CA1040: Avoid empty interfaces». <https://learn.microsoft.com/en-us/dotnet/fundamentals/code-analysis/quality-rules/ca1040>
- Krzysztof Cwalina y Brad Abrams, *Framework Design Guidelines*, Addison-Wesley, 2005. La fuente impresa de la guía de .NET sobre marcadores y atributos.
- Manual de TypeScript, «Type Compatibility». Explica el tipado estructural que hace ineficaces los marcadores vacíos. <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- Wikipedia, «Marker interface pattern». <https://en.wikipedia.org/wiki/Marker_interface_pattern>
