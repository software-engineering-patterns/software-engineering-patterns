---
title: Prototipo
slug: prototipo
category: object-oriented-design
kind: pattern
summary: Crea objetos nuevos copiando una instancia existente ya configurada por completo, en lugar de construir cada uno desde cero a través de su clase.
aliases:
  - Clon
  - Prototype
  - Clone
tags:
  - gof
  - creational
  - copying
  - templates
related:
  - fábrica-abstracta
  - método-de-fábrica
  - constructor
  - memento
  - peso-ligero
  - copia-en-escritura
  - objeto-inmutable
  - registro
---
# Prototipo

## Resumen

El Prototipo crea objetos clonando una instancia de muestra, el prototipo, que ya está configurada como la quieres. El cliente le pide al prototipo que se copie a sí mismo y luego ajusta la copia, sin conocer su clase concreta ni cómo reconstruir su estado. Brilla cuando los objetos son costosos o engorrosos de configurar y muchos objetos nuevos empiezan casi idénticos.

## También conocido como

Clon. No debe confundirse con la cadena de prototipos de JavaScript, que es un mecanismo del lenguaje para compartir comportamiento mediante delegación (ver [programación basada en prototipos](https://en.wikipedia.org/wiki/Prototype-based_programming)). Ambos tienen un ancestro común en el lenguaje Self, pero esta página trata de copiar objetos configurados.

## Intención

Especificar los tipos de objetos que se van a crear mediante una instancia prototípica, y crear objetos nuevos copiando ese prototipo. Esa es la definición del libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns), y capta el movimiento clave: la plantilla es un objeto, no una clase.

## Problema

Estás construyendo el módulo de agenda para una cadena de clínicas veterinarias. Cada clínica ofrece tipos de cita: «Examen anual de bienestar», «Limpieza dental», «Revisión posoperatoria». Un tipo de cita no es un registro simple. Tiene una duración, tiempo de margen para la limpieza, las características de sala que necesita (un equipo de rayos X, una mesa quirúrgica), los roles de personal requeridos, un calendario de recordatorios (siete días antes por correo, un día antes por SMS), una lista de verificación de ingreso y reglas de precios. Los gerentes de clínica los configuran en una pantalla de administración, y cada clínica ajusta los valores predeterminados.

Cuando una recepcionista agenda una cita, el sistema necesita un objeto nuevo con toda esa configuración, que la recepcionista luego ajusta: este paciente necesita un espacio más largo, este dueño no quiere SMS. La primera implementación tenía una clase por tipo de cita con valores predeterminados fijos en el código. Eso se rompió de inmediato, porque los gerentes crean tipos nuevos en tiempo de ejecución y ningún desarrollador debería estar en medio. La segunda implementación reconstruía cada cita a partir de filas de la base de datos en cada reservación: doce consultas, y errores sutiles cuando la reconstrucción olvidaba copiar un campo nuevo.

Lo que quieres es más simple. Mantener en memoria una muestra completamente configurada de cada tipo de cita y copiarla cada vez que alguien agenda una. El problema es copiar correctamente. Una copia superficial comparte el arreglo de recordatorios, así que la recepcionista que quita el recordatorio por SMS de una reservación lo quita de la plantilla y de todas las reservaciones posteriores.

## Contexto y fuerzas

- **Los tipos se definen con datos en tiempo de ejecución.** Los usuarios o la configuración crean nuevos tipos de objetos, así que una clase por tipo no escala.
- **La configuración es costosa.** Construir un objeto desde cero implica consultas, análisis o muchos pasos.
- **Los objetos nuevos difieren solo un poco de una plantilla.** La mayoría de los campos se copian; unos pocos se cambian.
- **El cliente no debería conocer clases concretas.** Tiene «alguna plantilla de cita» y quiere otra igual.
- **Copiar es sutil.** El estado mutable anidado debe copiarse en profundidad o compartirse de forma deliberada; los campos de identidad deben reiniciarse.
- **El soporte de los lenguajes varía.** Algunos entornos de ejecución ofrecen primitivas de clonación con aristas filosas.

## Solución

Dale al producto una operación `clone()` que devuelva una instancia nueva e independiente con la misma configuración. Guarda los prototipos configurados en algún lugar al que el cliente pueda llegar, a menudo un [Registro](../registro/) indexado por nombre. Para crear un objeto, busca el prototipo, clónalo y personaliza el clon.

Los participantes son:

- **Prototipo**: la interfaz que declara `clone()`.
- **Prototipos concretos**: clases que implementan `clone()` copiando su propio estado correctamente, como `AppointmentTemplate`.
- **Registro de prototipos** (opcional): una tabla de prototipos con nombre ya configurados, por ejemplo uno por clínica.
- **Cliente**: le pide a un prototipo que se clone y luego ajusta la copia.

El corazón del patrón es la implementación de `clone()`. Cada clase sabe cuáles de sus campos son valores, cuáles son objetos mutables que necesitan sus propias copias (una copia profunda) y cuáles son recursos compartidos e inmutables que se pueden referenciar sin riesgo (una copia superficial). Consulta [copia de objetos](https://en.wikipedia.org/wiki/Object_copying) para el vocabulario general.

## Estructura

```mermaid
classDiagram
    class Cloneable~T~ {
        <<interface>>
        +clone() T
    }
    class AppointmentTemplate {
        +name: string
        +durationMinutes: number
        +reminders: Reminder[]
        +requirements: Requirements
        +clone() AppointmentTemplate
    }
    class TemplateRegistry {
        -prototypes: Map
        +register(key, prototype)
        +create(key) AppointmentTemplate
    }
    class BookingService
    Cloneable~T~ <|.. AppointmentTemplate
    TemplateRegistry o--> AppointmentTemplate : holds prototypes
    BookingService --> TemplateRegistry : create(key)
```

El registro guarda una `AppointmentTemplate` configurada por clave. `BookingService` le pide al registro una instancia nueva; el registro clona el prototipo guardado y devuelve la copia. El servicio personaliza la copia, y el prototipo queda intacto para la siguiente reservación.

## Ejemplo

La plantilla tiene una mezcla de estado: valores simples, arreglos mutables que cada reservación puede cambiar y una regla de precios inmutable que se puede compartir.

```typescript
type Channel = "email" | "sms";
type StaffRole = "veterinarian" | "technician" | "surgeon";

interface Reminder { channel: Channel; hoursBefore: number }

interface Requirements {
  roomFeatures: Set<string>;
  staff: StaffRole[];
}

interface PricingRule {
  readonly baseCents: number;
  readonly perExtraQuarterHourCents: number;
}

interface Cloneable<T> { clone(): T }

class AppointmentTemplate implements Cloneable<AppointmentTemplate> {
  constructor(
    public name: string,
    public durationMinutes: number,
    public bufferMinutes: number,
    public reminders: Reminder[],
    public requirements: Requirements,
    public intakeChecklist: string[],
    public readonly pricing: PricingRule, // immutable, safe to share
  ) {}

  clone(): AppointmentTemplate {
    return new AppointmentTemplate(
      this.name,
      this.durationMinutes,
      this.bufferMinutes,
      this.reminders.map((r) => ({ ...r })),
      { roomFeatures: new Set(this.requirements.roomFeatures), staff: [...this.requirements.staff] },
      [...this.intakeChecklist],
      this.pricing,
    );
  }

  priceCents(): number {
    const extraQuarters = Math.max(0, Math.ceil((this.durationMinutes - 30) / 15));
    return this.pricing.baseCents + extraQuarters * this.pricing.perExtraQuarterHourCents;
  }
}
```

Un registro guarda los prototipos configurados. En producción se cargan una vez desde la base de datos al arrancar o cuando un gerente guarda cambios; aquí se construyen en línea.

```typescript
class TemplateRegistry {
  private readonly prototypes = new Map<string, AppointmentTemplate>();

  register(key: string, prototype: AppointmentTemplate): void {
    this.prototypes.set(key, prototype.clone()); // store a private copy
  }

  create(key: string): AppointmentTemplate {
    const prototype = this.prototypes.get(key);
    if (!prototype) throw new Error(`Unknown appointment type: ${key}`);
    return prototype.clone();
  }
}

const registry = new TemplateRegistry();
registry.register(
  "wellness",
  new AppointmentTemplate(
    "Annual wellness exam", 30, 10,
    [{ channel: "email", hoursBefore: 168 }, { channel: "sms", hoursBefore: 24 }],
    { roomFeatures: new Set(["exam-table"]), staff: ["veterinarian", "technician"] },
    ["Vaccination history", "Current medications"],
    Object.freeze({ baseCents: 8_500, perExtraQuarterHourCents: 2_000 }),
  ),
);

// Clinics derive their own prototypes from the chain-wide one.
const seniorWellness = registry.create("wellness");
seniorWellness.name = "Senior wellness exam";
seniorWellness.durationMinutes = 45;
seniorWellness.intakeChecklist.push("Bloodwork consent");
registry.register("wellness-senior", seniorWellness);
```

La reservación clona un prototipo y personaliza la copia. Como `clone()` copió los arreglos, el cambio no puede filtrarse de vuelta a la plantilla.

```typescript
const booking = registry.create("wellness");
booking.reminders = booking.reminders.filter((r) => r.channel !== "sms"); // owner opted out
booking.durationMinutes = 60; // anxious patient, longer slot

const next = registry.create("wellness");
console.log(booking.reminders.length, next.reminders.length); // 1 2
console.log(booking.priceCents(), next.priceCents()); // 12500 8500
console.log(registry.create("wellness-senior").intakeChecklist.length); // 3
```

¿Por qué no `structuredClone`? La función integrada [structuredClone](https://developer.mozilla.org/en-US/docs/Web/API/structuredClone) copia en profundidad datos simples, `Map`, `Set` y `Date` correctamente, lo que la hace una buena herramienta dentro de un método `clone()` para campos que solo tienen datos. Sin embargo, no conserva la identidad de la clase: `structuredClone(template) instanceof AppointmentTemplate` es `false`, y métodos como `priceCents` desaparecen. También lanza un error con funciones y copia todo en profundidad, incluidos los objetos inmutables que querías compartir. Un `clone()` explícito mantiene visibles esas decisiones.

## Cuándo usarlo

- Los tipos de objetos se definen en tiempo de ejecución por usuarios o configuración, y quieres crear más de ellos sin una clase por tipo.
- Crear un objeto desde cero es costoso (consultas a la base de datos, análisis, llamadas de red, cómputo pesado) y copiar es barato.
- Los objetos nuevos suelen empezar como copias casi exactas de una plantilla y difieren en unos pocos campos: plantillas de documentos, entidades de juegos, fixtures de prueba, configuraciones predeterminadas.
- Quieres evitar una jerarquía paralela de clases de fábrica; un registro de prototipos la reemplaza con datos.
- El código cliente debe producir copias de objetos cuya clase concreta no conoce.

## Cuándo no usarlo

- Los objetos son baratos y simples de construir. Un constructor, una función de fábrica o una propagación de objeto es más claro.
- El objeto contiene recursos que no se pueden copiar de forma significativa: sockets abiertos, manejadores de archivos, candados, transacciones de base de datos.
- El grafo de objetos tiene ciclos o referencias compartidas difíciles de copiar correctamente, y equivocarse pasaría inadvertido.
- Los objetos son inmutables. Nunca necesitas copiarlos; compártelos y crea versiones modificadas con métodos «with» (ver [Objeto inmutable](../objeto-inmutable/)).
- Necesitas guardar y restaurar el estado de un objeto a lo largo del tiempo. Eso es [Memento](../memento/), aunque use copias por debajo.
- Lo que quieres es un pool de instancias reutilizables. Las copias son objetos nuevos, no reciclados.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los nuevos tipos de objetos son datos, no clases | Cada clase debe implementar `clone()` correctamente, y hay que actualizarlo cada vez que se agrega un campo |
| La configuración costosa ocurre una vez | La copia profunda frente a la superficial es fácil de equivocar, y los errores aparecen lejos de la causa |
| Los clientes copian objetos sin conocer sus clases concretas | Los ciclos y las referencias compartidas complican la copia |
| Elimina la necesidad de jerarquías paralelas de fábricas | Los campos de identidad (ID, marcas de tiempo, números de versión) deben reiniciarse a mano |
| Las copias se pueden personalizar libremente sin afectar la plantilla | Un prototipo mutable en un registro puede cambiarse por accidente y corromper cada copia posterior |

La tensión central está entre la comodidad y la corrección de la copia. El Prototipo convierte la creación de objetos en una sola operación barata, pero depende de que cada implementación de `clone()` sepa exactamente qué estado duplicar y cuál compartir. Cuanto más seguros sean tus objetos por construcción (partes inmutables compartidas, partes mutables pocas y evidentes), mejor funciona el patrón. Cuando la mayor parte de un objeto es inmutable, clonar se reduce a copiar un puñado de campos, y el riesgo prácticamente desaparece.

## Notas de implementación

- **Escribe una prueba de independencia.** Clona, muta cada campo mutable de la copia y verifica que el original no cambió. Esto atrapa el error clásico del arreglo compartido.
- **Haz defensivo el registro.** Clona al entrar y al salir, como hace el ejemplo, para que ni el código que registra ni un cliente puedan mutar el prototipo guardado.
- **Reinicia la identidad.** Si el objeto tiene un ID, una marca de tiempo de creación o una versión, el clon debe recibir valores nuevos o ninguno. Copiar un ID crea dos objetos que dicen ser el mismo registro.
- **Comparte las partes inmutables.** Congela la configuración compartida (como `pricing` arriba) para que compartirla sea seguro por construcción. Aquí es donde el Prototipo se encuentra con la [Copia en escritura](../copia-en-escritura/): compartir hasta que alguien necesite cambiarlo.
- **Las subclases deben sobrescribir `clone()`.** Una subclase que hereda el `clone()` del padre devuelve una instancia del padre. Usa el tipo polimórfico `this` o un método abstracto para que el compilador lo note.
- **Ayudas del lenguaje.** `Cloneable` y `Object.clone()` de Java se consideran en general un diseño defectuoso (Bloch le dedica un ítem); se prefieren los constructores de copia o los métodos `copy()` explícitos. En JavaScript, `structuredClone` está bien para datos simples. Evita los viajes de ida y vuelta por JSON: pierden `Date`, `Map`, `Set` y `undefined`.
- **Fábricas basadas en prototipos.** Una [Fábrica abstracta](../fábrica-abstracta/) puede implementarse como un conjunto de prototipos, uno por producto, clonados a pedido; configurar la fábrica significa entonces registrar prototipos distintos.

## Usos conocidos

- `structuredClone` y `Object.create` de JavaScript admiten la copia y la creación de objetos basada en prototipos a nivel del lenguaje; el modelo de objetos del lenguaje desciende de Self, que fue pionero en crear objetos clonando.
- `Object.clone()` de Java y la interfaz marcadora `Cloneable` son la versión integrada del patrón en la plataforma.
- `Object.Instantiate` de Unity clona objetos de juego «prefab» configurados en el editor; `Node.duplicate()` de Godot hace lo mismo con los nodos de una escena.
- Las suites de oficina y las herramientas de documentos crean documentos nuevos copiando archivos de plantilla en lugar de construirlos desde cero.
- El ejemplo que motiva el patrón en el libro Design Patterns es un editor de partituras cuyas herramientas de paleta crean notas y pentagramas clonando prototipos.

## Patrones relacionados

- [Fábrica abstracta](../fábrica-abstracta/): puede guardar prototipos y clonarlos en lugar de crear una subclase por familia.
- [Método de fábrica](../método-de-fábrica/): crea mediante subclases; el Prototipo crea copiando y no necesita una subclase por producto.
- [Constructor](../constructor/): construye un objeto por pasos; el Prototipo parte de un objeto terminado y lo cambia.
- [Memento](../memento/): también copia estado, pero para restaurar un objeto más tarde y no para crear objetos nuevos.
- [Peso ligero](../peso-ligero/): comparte una instancia entre muchos usuarios; el Prototipo crea muchas instancias independientes.
- [Copia en escritura](../copia-en-escritura/): pospone la copia hasta la mutación, una técnica útil dentro de `clone()`.
- [Objeto inmutable](../objeto-inmutable/): los clones pueden compartir sin riesgo las partes inmutables, y los objetos completamente inmutables no necesitan clonarse.
- [Registro](../registro/): el hogar habitual de los prototipos con nombre.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Prototype.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Ítem 13, «Override clone judiciously», sobre los problemas del mecanismo de clonación de Java.
- David Ungar y Randall B. Smith, «Self: The Power of Simplicity», actas de OOPSLA '87, ACM, 1987. El lenguaje que hizo de la clonación la forma principal de crear objetos.
- Mozilla, «structuredClone() global function», MDN Web Docs. <https://developer.mozilla.org/en-US/docs/Web/API/structuredClone>
- Mozilla, «Inheritance and the prototype chain», MDN Web Docs. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Inheritance_and_the_prototype_chain>
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Prototype aparece en el apéndice de patrones restantes.
- Refactoring.Guru, «Prototype». <https://refactoring.guru/design-patterns/prototype>
- Wikipedia, «Prototype pattern». <https://en.wikipedia.org/wiki/Prototype_pattern>
