---
title: Bajar campo
slug: bajar-campo
category: refactorings
kind: refactoring
summary: Mueve un campo de una superclase a la subclase, o a las pocas subclases, que de verdad lo usan, para que las demás subclases dejen de cargar estado que no significa nada para ellas.
aliases:
  - Push Down Field
tags:
  - refactoring
  - inheritance
  - cohesion
  - object-oriented
related:
  - subir-campo
  - bajar-método
  - legado-rechazado
  - campo-temporal
  - clase-grande
  - reemplazar-código-de-tipo-con-subclases
  - eliminar-subclase
---
# Bajar campo

## Resumen

Bajar campo saca un campo de una superclase y lo mueve a la subclase, o a las subclases, que lo usan. Todas las demás subclases dejan de heredar un valor que nunca leen. Es la inversa de [Subir campo](../subir-campo/), y normalmente sigue a [Bajar método](../bajar-método/): en cuanto el comportamiento que usa una pieza de estado se movió a una subclase, el estado debería seguirlo.

## Motivación

Las superclases tienden a acumular campos. La primera versión de una clase modela un solo tipo de cosa, así que todos sus campos tienen sentido. Después, las subclases se separan para las variaciones, pero los campos originales se quedan donde estaban. O se añade un campo al padre porque era el lugar conveniente, aunque solo una hija lo necesitaba. Con el tiempo, la superclase carga una colección de campos de los que cada subclase usa solo algunos, y cada instancia guarda unos cuantos valores que son permanentemente `null`, `0` o una cadena vacía.

Eso tiene costes más allá de la memoria desperdiciada, que rara vez es el problema:

- **Oscurece lo que es cada subclase.** Quien lee la superclase ve un límite de descubierto y supone que cualquier cuenta puede quedar en descubierto. Tiene que leer cada subclase para descubrir que solo una lo usa de verdad.
- **Obliga a usar valores de relleno.** Los constructores de las demás subclases pasan `0`, `null` o `undefined` para un valor que no aplica. El [sistema de tipos](https://en.wikipedia.org/wiki/Type_system) no puede ayudar, porque el tipo del campo en la superclase tiene que permitir el valor de relleno de cada subclase.
- **Invita a los bugs.** El código genérico que recorre todas las instancias puede leer el campo y tratar el valor de relleno como real. Una cuenta de ahorro con un límite de descubierto de cero es un dato técnicamente válido, así que nada impide que un informe lo sume.
- **Es una forma de [Legado rechazado](../legado-rechazado/).** Las subclases heredan estado que no les sirve, que es la contraparte en datos de heredar métodos que no pueden cumplir.

La guía de Fowler es breve: si un campo lo usa solo una subclase, o una pequeña proporción de las subclases, muévelo a esas subclases. En TypeScript el movimiento también mejora los tipos. Un campo que era `number | null` en el padre, porque algunas subclases no tenían valor, se puede convertir en un `number` obligatorio simple en la subclase que siempre tiene uno.

## Mecánica

1. **Encuentra cada uso del campo.** Incluye las lecturas y escrituras en la superclase, en las subclases y en el código de fuera. En TypeScript, el «buscar todas las referencias» de tu editor funciona a través de la herencia.
2. **Declara el campo en cada subclase que lo necesita.** Si el constructor de la superclase lo inicializaba, haz que el constructor de la subclase reciba el valor y lo asigne en su lugar.
3. **Quita el campo de la superclase.** Quita también su parámetro del constructor, y actualiza las llamadas a `super(...)` en cada subclase.
4. **Compila.** Cada referencia mediante una variable con tipo de la superclase ahora falla. Para cada una, estrecha el tipo a la subclase, o baja el método que contiene la referencia con [Bajar método](../bajar-método/).
5. **Quita el campo de cualquier subclase que no lo necesite,** si lo declaraste ahí en el paso 2 por precaución.
6. **Endurece el tipo** en la declaración de la subclase si la versión de la superclase permitía valores de relleno: quita `| null`, `| undefined` o el marcador de opcional.
7. **Ejecuta las pruebas.**

Si el paso 4 produce muchos errores en código que lee el campo de forma polimórfica, detente y reconsidera. El campo puede ser parte de lo que significa cada subclase, solo que con un valor distinto para cada una, en cuyo caso pertenece al padre.

## Ejemplo

Una aplicación bancaria modela cuentas. La protección contra descubiertos se añadió a la superclase `Account` cuando las cuentas corrientes eran el único tipo. Las cuentas de ahorro y de certificado de depósito (CD) llegaron después y heredaron el campo.

```typescript
abstract class Account {
  constructor(
    readonly accountNumber: string,
    protected balanceCents: number,
    readonly overdraftLimitCents: number,
  ) {}

  get balance(): number {
    return this.balanceCents;
  }

  abstract canWithdraw(amountCents: number): boolean;

  withdraw(amountCents: number): void {
    if (!this.canWithdraw(amountCents)) throw new Error("insufficient funds");
    this.balanceCents -= amountCents;
  }
}

class CheckingAccount extends Account {
  canWithdraw(amountCents: number): boolean {
    return this.balanceCents + this.overdraftLimitCents >= amountCents;
  }
}

class SavingsAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly interestRateBps: number) {
    super(accountNumber, balanceCents, 0); // savings accounts cannot go overdrawn
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents >= amountCents;
  }
}

class CertificateOfDeposit extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly maturesOn: Date) {
    super(accountNumber, balanceCents, 0);
  }

  canWithdraw(_amountCents: number): boolean {
    return new Date() >= this.maturesOn;
  }
}

// Somewhere in the risk reporting module
function totalOverdraftExposure(accounts: Account[]): number {
  return accounts.reduce((sum, a) => sum + a.overdraftLimitCents, 0);
}
```

Solo `CheckingAccount` lee `overdraftLimitCents`. Las otras dos pasan un `0` fijo con un comentario que explica que el valor no tiene sentido para ellas. El informe de riesgo suma el campo de todas las cuentas, lo que hoy casualmente da la respuesta correcta gracias a esos ceros. Si alguien después construye por error una cuenta de ahorro con un valor distinto de cero, el informe sobrestima la exposición en silencio.

**Paso 1.** Referencias: `CheckingAccount.canWithdraw`, las dos llamadas a `super` y `totalOverdraftExposure`.

**Pasos 2 y 3: decláralo en la subclase, quítalo de la superclase.**

```typescript
abstract class Account {
  constructor(
    readonly accountNumber: string,
    protected balanceCents: number,
  ) {}

  get balance(): number {
    return this.balanceCents;
  }

  abstract canWithdraw(amountCents: number): boolean;

  withdraw(amountCents: number): void {
    if (!this.canWithdraw(amountCents)) throw new Error("insufficient funds");
    this.balanceCents -= amountCents;
  }
}

class CheckingAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly overdraftLimitCents: number) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents + this.overdraftLimitCents >= amountCents;
  }
}

class SavingsAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly interestRateBps: number) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents >= amountCents;
  }
}

class CertificateOfDeposit extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly maturesOn: Date) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(_amountCents: number): boolean {
    return new Date() >= this.maturesOn;
  }
}
```

El comentario «las cuentas de ahorro no pueden quedar en descubierto» desapareció porque ahora el código lo dice: una cuenta de ahorro no tiene un límite de descubierto que asignar.

**Paso 4: corrige el informe de riesgo.** El compilador rechaza `a.overdraftLimitCents` sobre un `Account`. Estrecha a las cuentas que de verdad tienen el campo:

```typescript
function totalOverdraftExposure(accounts: readonly Account[]): number {
  return accounts
    .filter((a): a is CheckingAccount => a instanceof CheckingAccount)
    .reduce((sum, a) => sum + a.overdraftLimitCents, 0);
}

// Usage
const accounts: Account[] = [
  new CheckingAccount("CHK-0091", 12_500, 50_000),
  new SavingsAccount("SAV-0442", 1_250_000, 425),
  new CertificateOfDeposit("CD-0007", 500_000, new Date("2027-09-30")),
];

console.log(totalOverdraftExposure(accounts)); // 50000
```

La respuesta es la misma, pero ahora el informe dice lo que significa: la exposición a descubiertos viene de las cuentas corrientes. Cuando el banco lance una línea de crédito empresarial con su propio límite parecido a un descubierto, el compilador no la va a incluir ni a excluir en silencio; alguien tiene que decidir.

## Cuándo usarlo

- **Cuando solo una subclase, o una pequeña parte de las subclases, usa un campo de la superclase.** Muévelo a donde se lee.
- **Cuando las demás subclases pasan valores de relleno para el campo.** Los constructores que pasan `0`, `null` o `""` con un comentario que explica que no aplica son la señal más clara.
- **Después de [Bajar método](../bajar-método/).** En cuanto los métodos que usaban el campo se movieron a una subclase, el campo normalmente no tiene razón para quedarse en el padre.
- **Cuando el tipo del campo de la superclase es más laxo de lo que necesita cualquier subclase.** Un campo con tipo `number | null` en el padre porque a algunas subclases les falta un valor pasa a ser un `number` obligatorio en la subclase que siempre tiene uno.
- **Cuando la superclase se está convirtiendo en una [Clase grande](../clase-grande/).** Bajar los campos que pertenecen a variantes particulares es una de las formas más simples de achicarla.
- **Después de [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/).** Los campos que solo aplicaban a un valor del antiguo código de tipo pertenecen a la nueva subclase de ese valor.

## Cuándo no usarlo

- **Cuando cada subclase usa el campo con su propio valor.** Un campo cuyo valor varía según la subclase sigue siendo estado compartido. Los límites de descubierto que son cero para las cuentas de ahorro por política, pero que el sistema de riesgo tiene que tratar de forma uniforme, quizá queden mejor como un campo de la superclase o un getter abstracto que cada subclase implementa.
- **Cuando la mayoría de las subclases lo usan.** Bajar un campo a ocho de nueve subclases duplica su declaración y su inicialización ocho veces. Introduce en su lugar una superclase intermedia para las ocho.
- **Cuando los métodos propios de la superclase leen el campo.** No lo puedes bajar sin bajar también esos métodos, o sin reemplazar la lectura con un gancho abstracto. Haz primero el trabajo con los métodos.
- **Cuando el campo es parte de una forma persistida o serializada.** Si la superclase se mapea a una sola tabla de base de datos con [Herencia de tabla única](../herencia-de-tabla-única/), o los objetos se serializan a un esquema JSON fijo, mover el campo en el código puede necesitar una migración de datos correspondiente. Eso está bien, pero planifícalo; no es una refactorización puramente local.
- **Cuando el campo está en una clase base publicada.** El código externo que lo lee mediante el tipo de la superclase se va a romper.

## Refactorización inversa

[Subir campo](../subir-campo/) mueve un campo de las subclases a su superclase. Úsala cuando varias subclases declaran cada una el mismo campo con el mismo propósito. La pregunta decisiva en las dos direcciones es si el campo significa algo para cada tipo de objeto de la jerarquía.

## Patrones relacionados

- [Subir campo](../subir-campo/): la inversa; sube el estado cuando todas las subclases lo comparten.
- [Bajar método](../bajar-método/): normalmente se aplica primero, para que quienes leen el campo ya estén en la subclase.
- [Legado rechazado](../legado-rechazado/): que las subclases hereden campos que nunca usan es una forma de este olor.
- [Campo temporal](../campo-temporal/): un olor relacionado donde un campo solo tiene sentido parte del tiempo; bajarlo a una subclase es una cura cuando «parte del tiempo» corresponde a un tipo de objeto.
- [Clase grande](../clase-grande/): las superclases infladas con campos específicos de variantes se achican con esta refactorización.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): crea las subclases a las que se bajan los campos.
- [Eliminar subclase](../eliminar-subclase/): la dirección opuesta para toda la jerarquía, cuando las subclases ya no se justifican.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Capítulo 12, «Dealing with Inheritance». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Push Down Field», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/pushDownField.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de Push Down Field.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Single Table Inheritance y sus alternativas, relevantes cuando los campos que se bajan se persisten. <https://martinfowler.com/books/eaa.html>
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, tesis doctoral, University of Illinois at Urbana-Champaign, 1992. Un análisis temprano de cómo mover variables entre clases de una jerarquía.
- Manual de TypeScript, «Narrowing», que cubre el estrechamiento con `instanceof` y los predicados de tipo. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
