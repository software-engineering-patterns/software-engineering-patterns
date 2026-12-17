---
title: Subir cuerpo del constructor
slug: subir-cuerpo-del-constructor
category: refactorings
kind: refactoring
summary: Mueve al constructor de la superclase el código de inicialización que repiten varios constructores de subclases, y haz que cada subclase llegue a él mediante una llamada a super.
aliases:
  - Pull Up Constructor Body
tags:
  - refactoring
  - inheritance
  - constructors
  - duplication
related:
  - subir-método
  - subir-campo
  - extraer-superclase
  - reemplazar-constructor-con-función-de-fábrica
  - código-duplicado
  - bajar-campo
  - método-plantilla
---
# Subir cuerpo del constructor

## Resumen

Subir cuerpo del constructor mueve las sentencias que repiten varios [constructores](https://en.wikipedia.org/wiki/Constructor_(object-oriented_programming)) de subclases al constructor de la superclase, y después las reemplaza en cada subclase con una llamada a `super(...)` que pasa los argumentos necesarios. Es la versión para constructores de [Subir método](../subir-método/), y necesita su propia entrada porque los constructores siguen reglas especiales: no se heredan ni se sobrescriben como los métodos ordinarios, y el lenguaje restringe lo que puedes hacer antes y después de llamar al padre.

## Motivación

Cuando cada una de varias subclases hermanas asigna los mismos campos, valida las mismas entradas o se registra con el mismo colaborador en su constructor, tienes [Código duplicado](../código-duplicado/) en el lugar donde es más peligroso. Los constructores establecen los [invariantes](https://en.wikipedia.org/wiki/Class_invariant) de un objeto. Si una subclase olvida recortar y pasar a minúsculas una dirección de correo que las otras normalizan, cada objeto de esa subclase está sutilmente roto desde que nace, y el bug aparece lejos de su causa.

Para los métodos ordinarios, simplemente aplicarías [Subir método](../subir-método/). Los constructores son distintos, como señala Fowler. El constructor de una subclase siempre ejecuta el constructor de su padre, así que no puedes «heredar» el cuerpo de un constructor borrándolo. Tienes que mover las sentencias compartidas al constructor de la superclase y llamarlo explícitamente. Y hay restricciones de orden:

- En TypeScript y JavaScript, una clase derivada tiene que llamar a `super(...)` antes de tocar `this`. TypeScript es todavía más estricto cuando la clase tiene propiedades de parámetro o campos inicializados: exige que `super` vaya antes de cualquier código que haga referencia a `this`.
- El constructor de la superclase se ejecuta antes que los inicializadores de campos propios de la subclase. Bajo la semántica de campos de clase de ES2022, un campo de la subclase como `readonly channel = "sms"` todavía no existe mientras se ejecuta el constructor del padre.

Estas reglas le dan forma a la refactorización. Las sentencias que solo usan argumentos del constructor se pueden mover al padre y ejecutarse primero. Las sentencias que dependen del estado de la subclase no pueden ejecutarse en el constructor del padre, porque ese estado todavía no existe. Para esas, la técnica de Fowler es extraer el código compartido a un método ordinario, subir ese método y llamarlo desde el constructor de cada subclase en el punto correcto, después de que la subclase preparó lo que necesita.

Si los constructores son tan distintos que nada de esto funciona limpiamente, eso es una señal. [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/) te deja escribir la lógica de creación compartida como código simple, sin pelear con el orden de los constructores, y es la salida de emergencia habitual.

## Mecánica

1. **Define un constructor en la superclase si no lo hay.** Asegúrate de que el constructor de cada subclase lo llame con `super(...)`.
2. **Usa [Deslizar sentencias](../deslizar-sentencias/) para subir las sentencias comunes hasta justo después de la llamada a `super`** en el constructor de cada subclase. Ejecuta las pruebas. Si una sentencia común no se puede deslizar hacia arriba porque depende de algo que la subclase asigna antes, déjala para el paso 6.
3. **Mueve las sentencias comunes al constructor de la superclase.** Añade parámetros al constructor de la superclase para cualquier argumento del constructor que usen las sentencias, y pásalos en la llamada a `super`.
4. **Borra las sentencias movidas del constructor de cada subclase.** Ejecuta las pruebas.
5. **Sube los campos** que asignan las sentencias movidas, si todavía están declarados en las subclases, usando [Subir campo](../subir-campo/). Borra por completo las declaraciones de las subclases para evitar la trampa de redefinición de ES2022.
6. **Para el código común que tiene que ejecutarse después de la preparación específica de la subclase,** aplícale [Extraer función](../extraer-función/) en cada subclase, dándole el mismo nombre al método extraído, y después usa [Subir método](../subir-método/) para moverlo a la superclase. El constructor de cada subclase lo llama como su última sentencia.
7. **Ejecuta las pruebas** después de cada cambio, y haz commit.

## Ejemplo

Un servicio de mensajería envía notificaciones por correo electrónico y por SMS (Short Message Service). Las dos subclases se escribieron con meses de diferencia, y sus constructores se solapan mucho.

```typescript
type Priority = "low" | "normal" | "urgent";

abstract class Notification {
  id!: string;
  tenantId!: string;
  createdAt!: Date;
  priority!: Priority;

  abstract maxBodyLength(): number;
}

class EmailNotification extends Notification {
  readonly to: string;
  readonly subject: string;
  readonly body: string;

  constructor(tenantId: string, to: string, subject: string, body: string, urgent: boolean) {
    super();
    if (!tenantId.trim()) throw new Error("tenantId is required");
    this.id = crypto.randomUUID();
    this.tenantId = tenantId;
    this.createdAt = new Date();
    this.to = to.trim().toLowerCase();
    this.subject = subject;
    this.body = body;
    if (this.body.length > this.maxBodyLength()) throw new Error("body too long");
    this.priority = urgent ? "urgent" : this.body.length > 10_000 ? "low" : "normal";
  }

  maxBodyLength(): number {
    return 100_000;
  }
}

class SmsNotification extends Notification {
  readonly phoneNumber: string;
  readonly body: string;

  constructor(tenantId: string, phoneNumber: string, body: string, urgent: boolean) {
    super();
    if (tenantId.trim() === "") throw new Error("tenantId is required");
    this.tenantId = tenantId;
    this.id = crypto.randomUUID();
    this.createdAt = new Date();
    this.phoneNumber = phoneNumber.replace(/[^\d+]/g, "");
    this.body = body;
    if (this.body.length > this.maxBodyLength()) throw new Error("body too long");
    this.priority = urgent ? "urgent" : "normal";
  }

  maxBodyLength(): number {
    return 1_600;
  }
}
```

La superclase usa aserciones de asignación definitiva (`!`) para decirle al compilador «una subclase va a asignar esto», lo que es una pista de que la inicialización pertenece a la superclase. La verificación del inquilino, el ID, el inquilino y la marca de tiempo son iguales en las dos. La verificación de la longitud del cuerpo tiene la misma forma, pero depende de `body` y de `maxBodyLength()`, que pertenecen a la subclase. Las reglas de prioridad difieren.

**Paso 1: desliza hacia arriba las sentencias comunes.** En `SmsNotification`, intercambia las líneas de `id` y `tenantId` para que los dos constructores empiecen con las mismas cuatro sentencias después de `super()`, y haz idénticas las verificaciones del inquilino. Ejecuta las pruebas.

**Paso 2: muévelas al constructor de la superclase.** Las sentencias solo usan el argumento `tenantId`, así que pueden ejecutarse antes de que la subclase haga cualquier cosa.

```typescript
abstract class Notification {
  readonly id: string;
  readonly tenantId: string;
  readonly createdAt: Date;
  priority: Priority = "normal";

  protected constructor(tenantId: string) {
    if (!tenantId.trim()) throw new Error("tenantId is required");
    this.id = crypto.randomUUID();
    this.tenantId = tenantId;
    this.createdAt = new Date();
  }

  abstract maxBodyLength(): number;
  abstract readonly body: string;
}
```

Los campos ya no necesitan `!`, y se pueden hacer `readonly`, porque ahora la superclase garantiza que se asignan. El constructor es `protected` porque solo las subclases deberían llamarlo.

**Paso 3: gestiona el código que tiene que ejecutarse después.** La verificación de la longitud del cuerpo no se puede mover al constructor de la superclase: cuando ese constructor se ejecuta, la subclase todavía no asignó `body`. Llamar ahí a `this.maxBodyLength()` funcionaría por accidente en este caso, porque devuelve una constante, pero leer `this.body` vería `undefined`. Así que extrae la verificación a un método con el mismo nombre en las dos subclases, súbelo y llámalo al final del constructor de cada subclase.

```typescript
abstract class Notification {
  // ...fields and constructor as above

  protected validateBody(): void {
    if (this.body.length > this.maxBodyLength()) {
      throw new Error(`body exceeds ${this.maxBodyLength()} characters`);
    }
  }
}

class EmailNotification extends Notification {
  readonly to: string;

  constructor(tenantId: string, to: string, readonly subject: string, readonly body: string, urgent: boolean) {
    super(tenantId);
    this.to = to.trim().toLowerCase();
    this.validateBody();
    this.priority = urgent ? "urgent" : body.length > 10_000 ? "low" : "normal";
  }

  maxBodyLength(): number {
    return 100_000;
  }
}

class SmsNotification extends Notification {
  readonly phoneNumber: string;

  constructor(tenantId: string, phoneNumber: string, readonly body: string, urgent: boolean) {
    super(tenantId);
    this.phoneNumber = phoneNumber.replace(/[^\d+]/g, "");
    this.validateBody();
    if (urgent) this.priority = "urgent";
  }

  maxBodyLength(): number {
    return 1_600;
  }
}
```

El uso no cambia:

```typescript
const outbox: Notification[] = [
  new EmailNotification("acme", " Ops@Acme.Example ", "Disk usage at 91%", "Volume /data on db-2 ...", true),
  new SmsNotification("acme", "+1 (555) 010-4477", "db-2 disk at 91%", true),
];

for (const n of outbox) {
  console.log(n.id, n.tenantId, n.priority, n.createdAt.toISOString());
}
```

Las reglas de prioridad se quedaron en las subclases porque difieren. Después se podrían subir como un [Método plantilla](../método-plantilla/) con un gancho abstracto `defaultPriority()`, pero esa es una decisión de diseño, no un duplicado que haya que quitar.

## Cuándo usarlo

- **Cuando los constructores de las subclases repiten las mismas asignaciones.** Asignar IDs, marcas de tiempo, dueños o inquilinos en cada subclase es la señal clásica.
- **Cuando los constructores de las subclases repiten la misma validación.** Subirla significa que una subclase nueva no la puede olvidar, lo que protege los invariantes de la clase.
- **Cuando la superclase depende de las subclases para inicializar sus campos.** Las aserciones de asignación definitiva (`!`) en los campos de la superclase, o los campos con tipo `T | undefined` que en realidad nunca son undefined, sugieren que el padre debería encargarse de su propia inicialización.
- **Después de [Subir campo](../subir-campo/).** En cuanto el campo vive en el padre, su inicialización normalmente también debería.
- **Después de [Extraer superclase](../extraer-superclase/).** El padre nuevo normalmente empieza sin constructor; así es como obtiene uno.

## Cuándo no usarlo

- **Cuando el código compartido depende del estado de la subclase.** No lo muevas al constructor de la superclase, y no llames desde el constructor de la superclase a métodos que se pueden sobrescribir y que leen campos de la subclase. Esos campos todavía no están inicializados. Usa en su lugar la variante de extraer y subir el método que describe la mecánica.
- **Cuando los constructores solo se parecen.** Dos subclases podrían asignar hoy las dos `priority = "normal"` por razones no relacionadas. Si se espera que los valores predeterminados diverjan, déjalos.
- **Cuando la lógica de creación es compleja o condicional.** Si qué campos se asignan depende de las entradas, o la creación implica elegir una subclase, un constructor es el lugar equivocado. Usa [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/), que puede compartir código con libertad.
- **Cuando el constructor de la superclase necesitaría muchos parámetros.** Subir cinco asignaciones puede convertir la llamada a `super` en una lista de siete argumentos en cada subclase. Considera pasar un objeto de opciones, o revisa si esos campos pertenecen siquiera a la superclase.
- **Cuando no puedes cambiar la superclase.** Las clases base de un framework y las clases de otros equipos están fuera de tu alcance. Introduce tu propia clase intermedia, o comparte la preparación mediante una función helper.

## Patrones relacionados

- [Subir método](../subir-método/): la versión general para métodos ordinarios, y la herramienta que se usa para el código compartido que tiene que ejecutarse después de la preparación de la subclase.
- [Subir campo](../subir-campo/): normalmente se hace justo antes o después, para que el padre declare los campos que ahora inicializa.
- [Extraer superclase](../extraer-superclase/): crea la superclase cuyo constructor recibe el cuerpo compartido.
- [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/): la alternativa cuando las reglas de orden de los constructores estorban.
- [Deslizar sentencias](../deslizar-sentencias/): se usa para alinear las sentencias comunes antes de moverlas.
- [Código duplicado](../código-duplicado/): el olor que se quita.
- [Método plantilla](../método-plantilla/): el siguiente paso si las diferencias que quedan encajan en un esqueleto fijo con pasos variables.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Capítulo 12, «Dealing with Inheritance», incluida la variante que extrae y sube el código posterior a la construcción. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Pull Up Constructor Body», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/pullUpConstructorBody.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, con ejemplos en Java.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 19 advierte que los constructores no deben invocar métodos que se pueden sobrescribir, el mismo peligro que le da forma a esta refactorización.
- Manual de TypeScript, «Classes», que cubre los constructores, las llamadas a `super` y las propiedades de parámetro. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs, «super». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/super>
- MDN Web Docs, «Public class fields», que explica cuándo se inicializan los campos de una clase derivada en relación con la llamada a `super`. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields>
- Wikipedia, «Constructor (object-oriented programming)». <https://en.wikipedia.org/wiki/Constructor_(object-oriented_programming)>
