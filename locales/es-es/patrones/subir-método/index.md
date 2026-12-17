---
title: Subir método
slug: subir-método
category: refactorings
kind: refactoring
summary: Mueve a su superclase compartida un método que dos o más subclases definen de forma idéntica, para que el comportamiento viva en un solo lugar.
aliases:
  - Pull Up Method
tags:
  - refactoring
  - inheritance
  - duplication
  - object-oriented
related:
  - bajar-método
  - subir-campo
  - subir-cuerpo-del-constructor
  - extraer-superclase
  - código-duplicado
  - método-plantilla
  - parametrizar-función
  - reemplazar-superclase-con-delegado
---
# Subir método

## Resumen

Subir método mueve un método que aparece en varias subclases a su superclase común y borra las copias. Después de la refactorización, el método se define una vez y cada subclase lo [hereda](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)). Es la refactorización que más se usa del capítulo «Dealing with Inheritance» de *Refactoring* de Martin Fowler, y la cura directa para el [Código duplicado](../código-duplicado/) que vive en clases hermanas.

## Motivación

La duplicación entre clases hermanas es fácil de crear y difícil de notar. Alguien añade un método a una subclase, una colega necesita lo mismo en otra, y copiar y pegar es el camino más corto. Meses después se corrige un bug en una copia y no en la otra, y las dos subclases empiezan en silencio a comportarse distinto por razones que nadie pretendía.

La postura de Fowler es que eliminar el código duplicado es importante porque dos copias del mismo comportamiento son un riesgo: un cambio en una puede no hacerse en la otra. Cuando la duplicación está en subclases del mismo padre, la solución está ahí mismo en el lenguaje. Pon el método en el padre una sola vez.

El caso fácil son dos métodos con cuerpos idénticos. Más a menudo encuentras métodos que hacen lo mismo pero tienen un aspecto un poco distinto: nombres de variables distintos, un nombre de campo distinto para el mismo concepto, otro orden de sentencias independientes. En esos casos, haz primero el trabajo preparatorio. Haz idénticos los métodos y después súbelos. La preparación típica incluye:

- **[Cambiar declaración de función](../cambiar-declaración-de-función/)** para que los métodos tengan el mismo nombre y los mismos parámetros.
- **[Subir campo](../subir-campo/)** o un cambio de nombre de campo, para que los dos métodos lean los mismos datos.
- **[Parametrizar función](../parametrizar-función/)** cuando los métodos solo difieren en un valor literal, como una tasa o una etiqueta.
- **[Sustituir algoritmo](../sustituir-algoritmo/)** cuando dos métodos calculan el mismo resultado de formas distintas, y una de ellas es claramente mejor.
- **[Extraer función](../extraer-función/)** cuando solo una parte de cada método está duplicada. Extrae la parte compartida en cada subclase con el mismo nombre, súbela y deja atrás las partes que difieren.

El caso más interesante es un método cuya forma general es la misma en cada subclase pero que llama a algo que difiere. El ejemplo de Fowler es un cálculo de coste que multiplica por doce un coste mensual específico de cada subclase. Aun así puedes subir el método si declaras la pieza que varía como un [método abstracto](https://en.wikipedia.org/wiki/Method_(computer_programming)#Abstract_methods) en la superclase. En ese punto llegaste al patrón [Método plantilla](../método-plantilla/), que es a menudo a donde llevan las aplicaciones repetidas de Subir método.

Subir método también importa por lo que le dice a quien lee. Un método definido en la superclase es una declaración de que cada tipo de esta cosa admite este comportamiento. Un método copiado en tres de cuatro subclases invita a preguntarse si a la cuarta se le olvidó.

## Mecánica

1. **Inspecciona los métodos para confirmar que son idénticos.** Si no lo son, refactorízalos hasta que lo sean, usando los movimientos preparatorios anteriores. Ejecuta las pruebas después de cada paso.
2. **Verifica que cada llamada a método y cada referencia a campo del cuerpo se puedan resolver desde la superclase.** Los campos que usa el método tienen que existir en la superclase; si no, aplica primero [Subir campo](../subir-campo/). Los métodos que llama el cuerpo tienen que existir en la superclase, ya sea como métodos concretos o como declaraciones abstractas.
3. **Si las firmas difieren, usa Cambiar declaración de función** para que tengan la misma firma que quieres en la superclase.
4. **Crea un método nuevo en la superclase y copia en él el cuerpo de uno de los métodos de las subclases.** Marca el método de la superclase como `protected` o `public` según cómo lo usen los llamadores.
5. **Compila.** En TypeScript, el compilador señala cualquier miembro que use el cuerpo y que la superclase no tenga. Si un método llamado de verdad es específico de las subclases, decláralo `abstract` en la superclase (lo que exige que la superclase misma sea `abstract`).
6. **Borra un método de una subclase y ejecuta las pruebas.** La subclase ahora hereda la versión de la superclase.
7. **Borra los métodos restantes de las subclases uno a la vez, y ejecuta las pruebas después de cada uno.**

Con `noImplicitOverride` activado en `tsconfig.json`, el compilador ayuda todavía más: si sigue existiendo un método de una subclase que olvidaste borrar, ahora necesita la palabra clave `override`, así que la compilación señala cada copia sobrante.

## Ejemplo

Un sistema de facturación modela métodos de pago. Los pagos con tarjeta y las transferencias bancarias son subclases de un `PaymentMethod` común. A las dos les creció un método que decide si un pago todavía se puede reembolsar, y a las dos les creció una descripción para el estado de cuenta que sigue la misma forma.

```typescript
abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}
}

class CardPayment extends PaymentMethod {
  constructor(
    paymentId: string,
    amountCents: number,
    capturedAt: Date,
    readonly last4: string,
  ) {
    super(paymentId, amountCents, capturedAt);
  }

  isRefundable(now: Date): boolean {
    const ageMs = now.getTime() - this.capturedAt.getTime();
    return ageMs <= 180 * 24 * 60 * 60 * 1000;
  }

  statementLine(): string {
    return `Card ending ${this.last4}: ${(this.amountCents / 100).toFixed(2)}`;
  }
}

class BankTransferPayment extends PaymentMethod {
  constructor(
    paymentId: string,
    amountCents: number,
    capturedAt: Date,
    readonly ibanSuffix: string,
  ) {
    super(paymentId, amountCents, capturedAt);
  }

  canRefund(asOf: Date): boolean {
    const days = (asOf.getTime() - this.capturedAt.getTime()) / 86_400_000;
    return days <= 180;
  }

  statementLine(): string {
    return `Transfer from account ...${this.ibanSuffix}: ${(this.amountCents / 100).toFixed(2)}`;
  }
}
```

Se observan dos tipos de duplicación. `isRefundable` y `canRefund` hacen lo mismo con nombres distintos y un cálculo un poco distinto. `statementLine` tiene la misma estructura en las dos clases, pero la etiqueta difiere.

**Paso 1: haz idénticos los métodos de reembolso.** Usa Cambiar declaración de función para renombrar `canRefund` a `isRefundable` (y su parámetro a `now`), actualizando a los llamadores. Después usa Sustituir algoritmo para que los dos cuerpos usen la misma aritmética. De paso, saca el número mágico como una constante. Ejecuta las pruebas.

**Paso 2: sube el método de reembolso.** Cada miembro que usa (`capturedAt`) ya está en la superclase, así que el cuerpo se puede mover tal cual.

```typescript
const REFUND_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;

abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}

  isRefundable(now: Date): boolean {
    return now.getTime() - this.capturedAt.getTime() <= REFUND_WINDOW_MS;
  }
}
```

Borra `isRefundable` de `CardPayment`, ejecuta las pruebas, después bórralo de `BankTransferPayment` y ejecútalas otra vez.

**Paso 3: sube la línea del estado de cuenta con un gancho abstracto.** Los dos métodos `statementLine` solo difieren en su etiqueta. Extrae la etiqueta a un método llamado `statementLabel` en cada subclase, para que los cuerpos restantes sean idénticos. Después sube `statementLine` y declara `statementLabel` como `abstract` en la superclase.

```typescript
abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}

  isRefundable(now: Date): boolean {
    return now.getTime() - this.capturedAt.getTime() <= REFUND_WINDOW_MS;
  }

  statementLine(): string {
    return `${this.statementLabel()}: ${(this.amountCents / 100).toFixed(2)}`;
  }

  protected abstract statementLabel(): string;
}

class CardPayment extends PaymentMethod {
  constructor(paymentId: string, amountCents: number, capturedAt: Date, readonly last4: string) {
    super(paymentId, amountCents, capturedAt);
  }

  protected override statementLabel(): string {
    return `Card ending ${this.last4}`;
  }
}

class BankTransferPayment extends PaymentMethod {
  constructor(paymentId: string, amountCents: number, capturedAt: Date, readonly ibanSuffix: string) {
    super(paymentId, amountCents, capturedAt);
  }

  protected override statementLabel(): string {
    return `Transfer from account ...${this.ibanSuffix}`;
  }
}
```

El uso no cambia, que es la prueba de una refactorización correcta:

```typescript
const payments: PaymentMethod[] = [
  new CardPayment("pay_101", 4_250, new Date("2026-06-01"), "4242"),
  new BankTransferPayment("pay_102", 120_000, new Date("2026-01-15"), "3000"),
];

const now = new Date("2026-08-01");
for (const p of payments) {
  console.log(p.statementLine(), p.isRefundable(now) ? "(refundable)" : "");
}
```

La ventana de reembolso ahora vive en un solo lugar, así que un cambio a la política (digamos, una ventana más corta para las transferencias bancarias en un mercado) es una sobrescritura deliberada en una subclase y no una divergencia accidental. Y un tercer método de pago, como una billetera digital, obtiene gratis la regla de reembolso y el formato del estado de cuenta; el compilador lo obliga a proporcionar una etiqueta.

## Cuándo usarlo

- **Cuando dos o más subclases contienen el mismo método.** Este es el caso de libro de texto: cuerpos idénticos, firmas idénticas.
- **Cuando los métodos de las subclases hacen el mismo trabajo con nombres distintos o con diferencias cosméticas.** Hazlos idénticos con renombres y refactorizaciones pequeñas, y después súbelos.
- **Cuando los métodos comparten un esqueleto pero difieren en un paso.** Extrae el paso que difiere, sube el esqueleto y declara el paso como abstracto. Eso te da un [Método plantilla](../método-plantilla/).
- **Después de [Extraer superclase](../extraer-superclase/).** En cuanto dos clases no relacionadas comparten un padre nuevo, Subir método es la forma de mover a él su comportamiento común.
- **Cuando un comportamiento pertenece conceptualmente a cada subtipo.** Si cada método de pago se puede reembolsar, el padre debería decirlo, aunque hoy solo existan dos subclases.

## Cuándo no usarlo

- **Cuando los métodos solo se parecen.** Dos métodos con código idéntico pueden codificar dos reglas de negocio distintas que hoy coinciden por casualidad. Si las ventanas de reembolso de las tarjetas y las transferencias las fijan regulaciones distintas, subirlas acopla reglas que van a cambiar de forma independiente. La duplicación de código no siempre es duplicación de conocimiento; ver [No te repitas](../no-te-repitas/).
- **Cuando no todas las subclases deberían tener el método.** Subir un método se lo da a cada subclase, incluidas aquellas para las que no tiene sentido. Una subclase que después lanza «no admitido» desde un método heredado está mostrando [Legado rechazado](../legado-rechazado/) y puede romper el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/). Considera una superclase intermedia para las subclases que lo comparten, o un delegado.
- **Cuando el método depende de estado que solo tienen las subclases.** Si subirlo exigiría arrastrar varios campos no relacionados al padre, el padre se convierte en un cajón de sastre. Pregúntate si el comportamiento pertenece más bien a un colaborador aparte.
- **Cuando la superclase no es tuya.** No puedes subir un método a una clase base de un framework o a una clase publicada por otro equipo. Introduce tu propia superclase intermedia, o mueve la lógica compartida a una función que llamen las dos subclases.
- **Cuando la herencia es la herramienta equivocada.** Si las subclases existen solo para compartir código, hacer más profunda la jerarquía empeora el problema. Vale la pena considerar primero [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/) y [Composición sobre herencia](../composición-sobre-herencia/).

## Refactorización inversa

[Bajar método](../bajar-método/) mueve un método de una superclase a las subclases que de verdad lo usan. Úsala cuando un método que subiste resulta relevante solo para algunas subclases, o cuando las versiones de las subclases empiezan a divergir por razones de negocio reales.

## Patrones relacionados

- [Bajar método](../bajar-método/): la inversa; baja el comportamiento cuando solo algunas subclases lo necesitan.
- [Subir campo](../subir-campo/): a menudo un prerrequisito, para que el método que subes pueda ver los datos que usa.
- [Subir cuerpo del constructor](../subir-cuerpo-del-constructor/): el mismo movimiento para el código de constructor duplicado, que necesita un tratamiento especial porque los constructores no se heredan de la misma forma.
- [Extraer superclase](../extraer-superclase/): crea la clase padre a la que se suben los métodos.
- [Método plantilla](../método-plantilla/): el patrón de diseño que surge cuando subes el esqueleto de un método y dejas pasos abstractos en las subclases.
- [Código duplicado](../código-duplicado/): el olor que esta refactorización quita.
- [Parametrizar función](../parametrizar-función/): fusiona métodos casi idénticos que difieren en un valor, como preparación.
- [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/): la alternativa cuando el comportamiento compartido no justifica una relación de herencia.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 12, «Dealing with Inheritance», empieza con Pull Up Method. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Pull Up Method», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/pullUpMethod.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de Pull Up Method, con ejemplos en Java.
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, tesis doctoral, University of Illinois at Urbana-Champaign, 1992. Define las precondiciones que hacen que mover miembros entre clases de una jerarquía preserve el comportamiento.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Template Method que producen los esqueletos subidos.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. «Form Template Method» combina Pull Up Method con la extracción para llegar a Template Method.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. El principio DRY y la distinción entre conocimiento duplicado y texto duplicado.
- Manual de TypeScript, «Classes», que cubre los miembros `abstract` y la palabra clave `override`. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
