---
title: Reemplazar superclase con delegado
slug: reemplazar-superclase-con-delegado
category: refactorings
kind: refactoring
summary: Cuando una clase hereda de una superclase cuya interfaz no le queda, deja de heredar y guarda en su lugar una instancia de la que era la superclase, reenviando solo las operaciones que tienen sentido.
aliases:
  - Reemplazar herencia con delegación
  - Replace Superclass with Delegate
  - Replace Inheritance with Delegation
tags:
  - refactoring
  - inheritance
  - composition
  - delegation
  - encapsulation
related:
  - reemplazar-subclase-con-delegado
  - composición-sobre-herencia
  - principio-de-sustitución-de-liskov
  - legado-rechazado
  - delegación
  - extraer-superclase
  - intermediario-innecesario
  - eliminar-intermediario
---
# Reemplazar superclase con delegado

## Resumen

Reemplazar superclase con delegado quita una relación `extends` que nunca debió ser herencia. La que era la subclase obtiene un campo privado que guarda una instancia de la que era la superclase y le reenvía solo las operaciones que tienen sentido para la subclase; todo lo demás deja de ser parte de su interfaz. En la primera edición de *Refactoring* de Martin Fowler esto era Replace Inheritance with Delegation (reemplazar herencia con delegación). La segunda edición le cambió el nombre y la emparejó con [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/).

## Motivación

La herencia es una promesa. Cuando `AuditLog extends Array<AuditEntry>` el código dice «un log de auditoría es un array, y le puedes hacer cualquier cosa que le puedes hacer a un array». Eso incluye `splice`, `pop`, `sort`, `reverse`, `fill` y asignar `length = 0`. Para un log de auditoría de solo anexión, cada una de esas es una forma de destruir evidencia. La subclase heredó una interfaz grande y mutable para reutilizar un puñado de métodos, y al hacerlo renunció al control de sus propios invariantes.

Esta es la forma clásica en que la herencia sale mal: reutilización de implementación disfrazada de relación de tipos. La propia ilustración de Fowler es una pila construida heredando de una lista, que expone operaciones de lista que rompen las reglas de la pila. La biblioteca estándar de Java tiene el caso de libro de texto: `java.util.Stack` extiende `Vector`, así que una pila te deja insertar en un índice arbitrario. Joshua Bloch lo cita, junto con `Properties` que extiende `Hashtable`, en *Effective Java* como ejemplo de herencia que debió ser composición.

La pregunta diagnóstica es el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): ¿cada uso de la superclase puede aceptar una instancia de la subclase y seguir siendo correcto? Si sustituir un `AuditLog` donde el código espera un `Array` dejaría que ese código rompiera el log en silencio, la subclase no es un subtipo verdadero. La misma señal aparece como el olor [Legado rechazado](../legado-rechazado/): la subclase sobrescribe métodos heredados para lanzar «no admitido», o simplemente espera que nadie los llame.

También hay razones secundarias:

- **Acoplamiento estrecho a la clase de alguien más.** Heredar de una clase que no es tuya ata tu código a su comportamiento interno. Una actualización de la biblioteca que cambie cómo un método llama a otro puede romper tus sobrescrituras: el problema de la [clase base frágil](https://en.wikipedia.org/wiki/Fragile_base_class).
- **El lugar de la herencia se aprovecha mejor en otra cosa.** TypeScript tiene herencia simple. Una clase que gasta su único `extends` en tomar prestado código utilitario no lo puede usar para una jerarquía del dominio con significado.
- **La superclase es del tamaño equivocado.** Quieres cinco operaciones; el padre tiene cincuenta. La delegación te deja publicar exactamente las cinco.

Fowler también deja claro cuándo *no* hacer esto. Si la subclase de verdad es un subtipo, y cada método heredado tiene sentido, la herencia es la opción más simple y mejor. Recomienda empezar con la herencia donde encaja y recurrir a esta refactorización cuando empieza a doler.

**En qué se diferencia de Reemplazar subclase con delegado.** En [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/) la relación es sólida pero demasiado rígida, así que el *comportamiento de la variante* de la subclase se mueve a un delegado que pertenece al padre. Aquí la relación misma está mal, así que el *padre* se convierte en un delegado que pertenece a la hija.

## Mecánica

Estos pasos siguen la segunda edición de Fowler. Prueba después de cada paso.

1. **Crea un campo en la subclase que haga referencia a una instancia nueva de la superclase.** Inicialízalo en el constructor. Por ahora la clase extiende la superclase y además guarda una.
2. **Por cada elemento de la superclase que los clientes de verdad usan, escribe una función de reenvío en la subclase** que llame a lo mismo sobre el campo delegado. Reenvía juntos los grupos lógicamente relacionados y prueba después de cada grupo. Los métodos de la superclase que la propia subclase llama mediante `this` o `super` también necesitan reenvío.
3. **Decide qué no reenviar.** Cualquier cosa que dejaría a los llamadores romper los invariantes de la subclase se queda fuera. Este es el punto de la refactorización, no un efecto secundario.
4. **Quita el vínculo de herencia.** Quita `extends` (y cualquier llamada a `super(...)`). El compilador ahora lista cada uso restante de un miembro heredado que no reenviaste; corrige cada uno reenviándolo o cambiando al llamador.
5. **Prueba.**

Cuando los métodos de reenvío se acumulan, aprovecha que ahora queda a la vista un [Intermediario innecesario](../intermediario-innecesario/). Algunos llamadores pueden quedar mejor servidos por un método del dominio más estrecho que por uno genérico reenviado, y a veces la respuesta correcta es un getter que entrega una vista de solo lectura.

## Ejemplo

Un equipo de cumplimiento pidió un log de solo anexión de las acciones privilegiadas. La primera implementación tomó un atajo.

```typescript
interface AuditEntry {
  at: Date;
  actorId: string;
  action: "refund.issued" | "user.role_changed" | "export.downloaded";
  targetId: string;
}

export class AuditLog extends Array<AuditEntry> {
  record(actorId: string, action: AuditEntry["action"], targetId: string): void {
    this.push({ at: new Date(), actorId, action, targetId });
  }

  byActor(actorId: string): AuditEntry[] {
    return this.filter((e) => e.actorId === actorId);
  }
}

const log = new AuditLog();
log.record("u-17", "refund.issued", "ORD-501");
log.record("u-42", "export.downloaded", "report-q2");

// All of these compile and "work":
log.splice(0, 1);          // erases the refund record
log.length = 0;            // erases everything
log[0] = { ...log[0]!, actorId: "u-99" }; // rewrites history
```

También hay un bug más discreto. Los métodos de array como `filter` y `map` usan `Symbol.species` para construir sus resultados, así que `this.filter(...)` en `byActor` en realidad devuelve un `AuditLog`, construido mediante la subclase, no un array simple. Eso sorprende a la mayoría de quienes leen y ha roto más de un serializador. El vínculo de herencia está haciendo mucho más de lo que pretendía su autor.

**Pasos 1 a 3: guarda un array y reenvía lo que tenga sentido.** Los clientes solo registran, recorren, cuentan y filtran por actor. Esas son las operaciones que hay que publicar. La mutación por índice o por longitud no.

**Paso 4: quita `extends`.**

```typescript
export class AuditLog implements Iterable<Readonly<AuditEntry>> {
  readonly #entries: AuditEntry[] = [];

  record(actorId: string, action: AuditEntry["action"], targetId: string, at: Date = new Date()): void {
    const last = this.#entries.at(-1);
    if (last && at < last.at) throw new Error("Audit entries must be recorded in time order");
    this.#entries.push(Object.freeze({ at, actorId, action, targetId }));
  }

  get size(): number {
    return this.#entries.length;
  }

  byActor(actorId: string): readonly Readonly<AuditEntry>[] {
    return this.#entries.filter((e) => e.actorId === actorId);
  }

  [Symbol.iterator](): Iterator<Readonly<AuditEntry>> {
    return this.#entries[Symbol.iterator]();
  }
}

const log = new AuditLog();
log.record("u-17", "refund.issued", "ORD-501");
log.record("u-42", "export.downloaded", "report-q2");

for (const entry of log) {
  console.log(entry.at.toISOString(), entry.actorId, entry.action, entry.targetId);
}
console.log(log.size, log.byActor("u-17").length); // 2 1

// log.splice(0, 1);  // error: Property 'splice' does not exist on type 'AuditLog'
// log.length = 0;    // error: Property 'length' does not exist on type 'AuditLog'
```

El campo delegado usa un campo privado de JavaScript (`#entries`), así que es privado en tiempo de ejecución y no solo en tiempo de compilación. El recorrido se reenvía mediante `Symbol.iterator`, lo que significa que `for...of`, el spread y `Array.from(log)` siguen funcionando para los clientes que los necesitan; obtienen una copia, no el log. El getter `size` reemplaza a `length` con un nombre de solo lectura. Y ahora que la clase es dueña de su interfaz, añadir el invariante de orden temporal en `record` es una línea, donde antes cualquier llamador se lo podía saltar con `push`.

Algunos llamadores van a quejarse de que usaban `log.slice(-50)` para mostrar la actividad reciente. Esa es una buena conversación: añade un método `recent(count)` que diga lo que quieren decir, en lugar de reenviar `slice` y volver a abrir la interfaz genérica.

## Cuándo usarlo

- **Cuando la subclase se rompería si los llamadores usaran algunos métodos heredados.** Los logs de solo anexión, las colas acotadas, las pilas, las colecciones ordenadas y los valores monetarios que extienden clases parecidas a números son típicos.
- **Cuando la subclase sobrescribe métodos heredados para lanzar «no admitido».** Eso es un [Legado rechazado](../legado-rechazado/), y la delegación quita la necesidad de las sobrescrituras.
- **Cuando la subclase extiende una clase que no controla.** Las colecciones de frameworks, los clientes de terceros y los objetos integrados cambian entre versiones. Tener uno es más seguro que ser uno.
- **Cuando solo una pequeña parte de la interfaz de la superclase es relevante.** Publicar cinco métodos en lugar de cincuenta hace que la clase sea más fácil de entender y de cambiar.
- **Cuando necesitas el lugar de la herencia para una relación real del dominio.** Liberarlo deja que un [Extraer superclase](../extraer-superclase/) posterior exprese algo con significado.

## Cuándo no usarlo

- **Cuando la subclase de verdad es un subtipo sustituible.** Si cada operación heredada tiene sentido y respeta las reglas de la subclase, la herencia es más simple y estarías escribiendo código de reenvío para nada.
- **Cuando la interfaz de la superclase es grande y los clientes usan la mayor parte.** Reenviar cuarenta métodos produce un [Intermediario innecesario](../intermediario-innecesario/), y cada método nuevo de la superclase necesita otro reenvío. Replantea el diseño en lugar de envolverlo mecánicamente.
- **Cuando los frameworks exigen la herencia.** Algunos frameworks descubren el comportamiento mediante la cadena de prototipos, o necesitan comprobaciones `instanceof` contra su clase base. La delegación puede romper ese contrato.
- **Cuando el problema es la rigidez, no un subtipo equivocado.** Si la subclase es un tipo válido de su padre pero necesitas cambiarla en tiempo de ejecución o combinar variantes, usa en su lugar [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/).

## Refactorización inversa

La primera edición de *Refactoring* tenía Replace Delegation with Inheritance, para una clase que reenvía a su delegado tan por completo que daría lo mismo que lo extendiera. La segunda edición la quitó, aunque el movimiento sigue siendo válido cuando se quiere toda la interfaz del delegado y la relación de «es un» es cierta. Más a menudo, si el reenvío se hace pesado, [Eliminar intermediario](../eliminar-intermediario/) deja que los clientes hablen directamente con el delegado.

## Patrones relacionados

- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/): el movimiento espejo, para relaciones de subclase sólidas pero rígidas.
- [Composición sobre herencia](../composición-sobre-herencia/): el principio que aplica esta refactorización.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): la prueba que te dice que una relación de superclase está mal.
- [Legado rechazado](../legado-rechazado/): el olor de una subclase que no quiere lo que hereda.
- [Delegación](../delegación/): el mecanismo, guardar un objeto y reenviarle.
- [Intermediario innecesario](../intermediario-innecesario/) y [Eliminar intermediario](../eliminar-intermediario/): el riesgo de demasiado reenvío, y su solución.
- [Extraer superclase](../extraer-superclase/): lo que podrías hacer con el lugar de herencia liberado.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 12, «Dealing with Inheritance», cubre Replace Superclass with Delegate. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Superclass with Delegate», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceSuperclassWithDelegate.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La original Replace Inheritance with Delegation y su inversa.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem «Favor composition over inheritance», incluidos los ejemplos de `Stack` y `Properties` de la plataforma Java.
- Barbara H. Liskov y Jeannette M. Wing, «A Behavioral Notion of Subtyping», *ACM Transactions on Programming Languages and Systems*, 16(6), 1994. <https://doi.org/10.1145/197320.197383>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El argumento a favor de la composición de objetos sobre la herencia de clases.
- MDN Web Docs, «Symbol.species». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/species>
- MDN Web Docs, «Private properties». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_properties>
- Wikipedia, «Composition over inheritance». <https://en.wikipedia.org/wiki/Composition_over_inheritance>
