---
title: Problema del yoyó
slug: problema-del-yoyó
category: anti-patterns
kind: anti-pattern
summary: Una jerarquía de herencia es tan profunda y está tan llena de sobrescrituras que entender una sola llamada significa rebotar hacia arriba y hacia abajo entre muchas clases.
aliases:
  - Efecto yoyó
  - Jerarquía de herencia profunda
  - Yo-yo Problem
  - Yo-yo Effect
  - Deep Inheritance Hierarchy
tags:
  - inheritance
  - object-oriented-design
  - readability
  - maintainability
related:
  - composición-sobre-herencia
  - método-plantilla
  - reemplazar-subclase-con-delegado
  - colapsar-jerarquía
  - legado-rechazado
  - principio-de-sustitución-de-liskov
  - jerarquías-de-herencia-paralelas
  - supertipo-de-capa
---
# Problema del yoyó

## Resumen

El problema del yoyó es la sensación de leer código cuando una jerarquía de clases es profunda y cada nivel sobrescribe algo. Para entender qué hace `send()` en la clase de abajo, empiezas ahí, saltas a su padre por el método, vuelves a bajar porque el padre llama a un hook sobrescrito, subes dos niveles porque ese hook llama a `super`, y así sucesivamente. Tu atención sube y baja como un yoyó, y el comportamiento de cualquier método solo se puede entender teniendo en la cabeza toda la jerarquía.

## También conocido como

Efecto yoyó; un síntoma de una jerarquía de herencia profunda. El término viene de David Taenzer, Murthy Ganti y Sunil Podar, quienes lo describieron en un artículo de ECOOP (European Conference on Object-Oriented Programming) de 1989 sobre la reutilización orientada a objetos: «Often we get the feeling of riding a yoyo when we try to understand one of these message trees» (a menudo sentimos que vamos montados en un yoyó cuando intentamos entender uno de estos árboles de mensajes). El problema de la [clase base frágil](https://en.wikipedia.org/wiki/Fragile_base_class) es su primo cercano: el problema del yoyó trata de leer la jerarquía, la clase base frágil trata de cambiarla.

## Síntomas

- **Jerarquías profundas.** Cuatro, cinco o más niveles de clases concretas entre una clase base y la que instancias. Las herramientas de análisis estático lo indican como DIT (profundidad del árbol de herencia), una de las métricas de Chidamber y Kemerer.
- **Llamadas que rebotan.** Un método de una clase base llama a `this.something()`, que está sobrescrito dos niveles abajo, que llama a `super.something()`, que llama a otro hook sobrescrito un nivel abajo. Seguir el [despacho dinámico](https://en.wikipedia.org/wiki/Dynamic_dispatch) a mano es la única forma de saber qué se ejecuta.
- **«Ir a la definición» miente.** Tu editor salta al método base, pero la instancia en cuestión va a ejecutar una sobrescritura distinta. Necesitas «buscar todas las implementaciones» para cada llamada.
- **Estado protegido compartido entre niveles.** Campos asignados en el constructor de un nivel, modificados por un hook dos niveles abajo y leídos por la clase base. Nadie es su dueño.
- **Sobrescrituras que deben llamar a `super`, y en una posición particular.** Fowler llama «Call Super» al olor de tener que acordarse de una llamada a `super`. Cuando debe ocurrir antes de unas líneas y después de otras, la jerarquía se ha convertido en un protocolo.
- **Subclases que desactivan el comportamiento heredado.** Una sobrescritura que lanza una excepción o devuelve antes porque el comportamiento del padre está mal para este caso. Eso es [Legado rechazado](../legado-rechazado/), y a menudo aparece en lo profundo de una jerarquía yoyó.
- **Depurar paso a paso.** Los desarrolladores dejan de leer y ponen puntos de interrupción, porque avanzar paso a paso es más rápido que razonar sobre la jerarquía.

## Causas

- **Herencia usada para reutilizar código.** La forma más rápida de reutilizar veinte líneas es extender la clase que las tiene. Repite eso unas cuantas veces y la jerarquía refleja la historia de la reutilización, no una relación «es un» con sentido.
- **Métodos plantilla apilados sobre métodos plantilla.** Un [Método plantilla](../método-plantilla/) en un nivel es claro. Que cada nivel añada sus propios hooks a los hooks del nivel anterior produce un grafo de llamadas que rebota.
- **Frameworks que fomentan la extensión.** Las clases base como `AbstractController` o `BaseRepository` invitan a las aplicaciones a añadir sus propias capas en medio: `AppController`, `SecuredController`, `TenantAwareController`.
- **Entusiasmo por clasificar.** Modelar una taxonomía (de `Notification` a `EmailNotification` a `TransactionalEmail` a `OrderEmail` a `OrderConfirmationEmail`) porque parece natural, aunque el comportamiento varíe a lo largo de varios ejes independientes.
- **Miedo a la duplicación.** Cada línea compartida se sube a una superclase, sin importar si las clases cambian por las mismas razones.

## Consecuencias

- **Alto coste de comprensión.** El significado de un método está repartido por toda la jerarquía. Leer una clase te dice poco; debes leerlas todas, en el orden del despacho.
- **Los cambios se propagan de forma impredecible.** Un cambio en un hook de la clase base puede alterar cada subclase, incluidas las que el autor no sabía que existían.
- **Las pruebas son indirectas.** No puedes probar una clase de nivel intermedio sin elegir qué subclase concreta instanciar, y el comportamiento de la clase base se prueba repetidamente a través de cada hoja.
- **La variación a lo largo de varios ejes es imposible.** La herencia da un solo eje de variación. Cuando la jerarquía necesita dos (canal y contenido, por ejemplo), obtienes [Jerarquías de herencia paralelas](../jerarquías-de-herencia-paralelas/) o una explosión combinatoria de subclases.
- **La sustituibilidad se erosiona.** Las subclases profundas tienden a violar el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/), porque cada nivel cambia un poco lo que prometía su padre.

## Ejemplo

Un sistema de notificaciones para una tienda en línea. Cada nivel añadió «solo una cosa» a lo largo de unos años.

```typescript
interface Message { to: string; subject: string; body: string }

abstract class Notifier {
  protected sent: Message[] = [];
  async send(recipient: string, data: Record<string, string>): Promise<void> {
    if (!this.shouldSend(recipient)) return;
    const message = this.build(recipient, data);
    await this.deliver(this.decorate(message));
    this.afterSend(message);
  }
  protected shouldSend(_recipient: string): boolean { return true; }
  protected decorate(m: Message): Message { return m; }
  protected afterSend(m: Message): void { this.sent.push(m); }
  protected abstract build(recipient: string, data: Record<string, string>): Message;
  protected abstract deliver(m: Message): Promise<void>;
}

abstract class TemplatedNotifier extends Notifier {
  protected abstract template(): string;
  protected build(recipient: string, data: Record<string, string>): Message {
    const body = this.template().replace(/{{(\w+)}}/g, (_, k: string) => data[k] ?? "");
    return { to: recipient, subject: this.subject(data), body };
  }
  protected subject(_data: Record<string, string>): string { return "Update from Shopwise"; }
}

abstract class EmailNotifier extends TemplatedNotifier {
  protected decorate(m: Message): Message {
    return { ...super.decorate(m), body: `${m.body}\n\n-- Shopwise` };
  }
  protected async deliver(m: Message): Promise<void> {
    console.log(`SMTP to ${m.to}: ${m.subject}`);
  }
}

abstract class TransactionalEmailNotifier extends EmailNotifier {
  // Transactional mail ignores marketing opt-outs, but must still respect bounces.
  protected shouldSend(recipient: string): boolean {
    return super.shouldSend(recipient) && !recipient.endsWith("@bounced.invalid");
  }
  protected decorate(m: Message): Message {
    const base = super.decorate(m);
    return { ...base, subject: `[Order] ${base.subject}` };
  }
}

class OrderConfirmationEmail extends TransactionalEmailNotifier {
  protected template(): string { return "Hi {{name}}, order {{orderId}} is confirmed."; }
  protected subject(data: Record<string, string>): string { return `Order ${data.orderId} confirmed`; }
  protected afterSend(m: Message): void {
    super.afterSend(m);
    console.log(`audit: confirmation sent for ${m.to}`);
  }
}

await new OrderConfirmationEmail().send("ana@example.com", { name: "Ana", orderId: "A-1009" });
```

Ahora responde una pregunta simple: ¿qué línea de asunto recibe Ana? Empieza en `Notifier.send` (nivel 1), que llama a `build` en `TemplatedNotifier` (nivel 2), que llama a `subject` sobrescrito en `OrderConfirmationEmail` (nivel 5). Después `send` llama a `decorate`, que se resuelve en `TransactionalEmailNotifier` (nivel 4), que llama a `super.decorate` en `EmailNotifier` (nivel 3), que llama a `super.decorate` de vuelta en `Notifier` (nivel 1), y después el nivel 4 antepone un prefijo al asunto. La respuesta es «[Order] Order A-1009 confirmed», y encontrarla significó leer cinco clases en un orden que ninguna de ellas revela. Ahora producto pide confirmaciones de pedidos por SMS. Los SMS necesitan las plantillas y las reglas transaccionales pero no la firma del correo, y la jerarquía no tiene lugar para esa combinación.

## Solución refactorizada

Aplana la jerarquía y reemplaza la herencia con composición: [Composición sobre herencia](../composición-sobre-herencia/). Cada eje de variación se convierte en un colaborador pequeño con un solo trabajo, y la secuencia de envío vive en un solo lugar que puedes leer de arriba abajo. Las refactorizaciones son [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/) y [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/), seguidas de [Colapsar jerarquía](../colapsar-jerarquía/) para los niveles que queden vacíos.

```typescript
interface Message { to: string; subject: string; body: string }

interface Template { render(data: Record<string, string>): { subject: string; body: string } }
interface Channel { readonly name: string; format(m: Message): Message; deliver(m: Message): Promise<void> }
interface SendPolicy { allows(recipient: string): boolean }

const orderConfirmation: Template = {
  render: (d) => ({
    subject: `[Order] Order ${d.orderId} confirmed`,
    body: `Hi ${d.name}, order ${d.orderId} is confirmed.`,
  }),
};

const email: Channel = {
  name: "email",
  format: (m) => ({ ...m, body: `${m.body}\n\n-- Shopwise` }),
  deliver: async (m) => console.log(`SMTP to ${m.to}: ${m.subject}`),
};

const sms: Channel = {
  name: "sms",
  format: (m) => ({ ...m, body: m.body.slice(0, 160) }),
  deliver: async (m) => console.log(`SMS to ${m.to}: ${m.body}`),
};

const transactional: SendPolicy = { allows: (r) => !r.endsWith("@bounced.invalid") };

class Notification {
  constructor(
    private readonly template: Template,
    private readonly channel: Channel,
    private readonly policy: SendPolicy,
    private readonly audit: (m: Message, channel: string) => void = () => {},
  ) {}

  // The whole sequence, readable in one screen.
  async send(recipient: string, data: Record<string, string>): Promise<boolean> {
    if (!this.policy.allows(recipient)) return false;
    const { subject, body } = this.template.render(data);
    const message = this.channel.format({ to: recipient, subject, body });
    await this.channel.deliver(message);
    this.audit(message, this.channel.name);
    return true;
  }
}

const log = (m: Message, channel: string) => console.log(`audit: ${channel} confirmation to ${m.to}`);
await new Notification(orderConfirmation, email, transactional, log).send("ana@example.com", { name: "Ana", orderId: "A-1009" });
await new Notification(orderConfirmation, sms, transactional, log).send("+15551234567", { name: "Ana", orderId: "A-1009" });
```

La línea de asunto ahora es visible en un solo lugar. Las confirmaciones por SMS no necesitaron una clase nueva, solo un valor nuevo de `Channel`. Cada colaborador se puede probar de forma unitaria por separado: la plantilla con un registro de datos, la política con unas cuantas direcciones, el canal con un transporte falso. `Notification.send` es la única lógica de secuencia y cabe en una pantalla.

Pasos para una jerarquía existente:

1. **Dibuja el grafo de llamadas** del método con el que tiene problemas la gente, anotando en qué nivel se resuelve cada llamada. Este diagrama por lo general justifica la refactorización por sí solo.
2. **Identifica los ejes de variación.** Aquí: el contenido (plantilla), el transporte (canal) y las reglas (política). Cada sobrescritura de la jerarquía pertenece a un eje.
3. **Extrae un eje a la vez en una interfaz**, empezando por el que tenga las sobrescrituras más dispersas. Haz que la clase base delegue en ella.
4. **Mueve las sobrescrituras a implementaciones** de la interfaz nueva, borrándolas de las subclases.
5. **Colapsa los niveles vacíos** a medida que pierden su última sobrescritura.
6. **Conserva la herencia donde sea poco profunda y honesta**: una interfaz con varias implementaciones, o una base abstracta con un solo [Método plantilla](../método-plantilla/) y sin más subclases, es fácil de leer.

## Cuándo usarlo

Las jerarquías profundas o cargadas de sobrescrituras a veces son una elección razonable:

- **Puntos de extensión de frameworks que no controlas.** Si un toolkit de UI (interfaz de usuario) requiere extender `Component` de `Widget` de `Element`, acepta su profundidad y mantén tus propias adiciones en un solo nivel.
- **Taxonomías genuinas y estables.** Los tipos de nodos del árbol de sintaxis abstracta de un compilador, o una jerarquía de figuras en una biblioteca de gráficos, pueden ser profundos y seguir siendo legibles, porque las clases rara vez sobrescriben comportamiento de formas que rebotan.
- **Un solo [Supertipo de capa](../supertipo-de-capa/) bien documentado** que ofrece la fontanería común (identidad, marcas de tiempo) a cada entidad, sin hooks que las subclases deban sobrescribir.
- **Código de vida corta** donde reestructurar cuesta más que el tiempo de lectura que queda.

## Cuándo no usarlo

- **Cuando el comportamiento varía a lo largo de más de un eje.** La composición gestiona la variación independiente; la herencia obliga a un conjunto combinatorio de subclases.
- **Cuando las subclases deben llamar a `super` en lugares específicos.** Ese es un protocolo oculto; reemplázalo con colaboradores explícitos.
- **Cuando las clases base llaman a hooks sobrescritos varios niveles abajo.** Ese es el grafo de llamadas que rebota, y es el problema.
- **Cuando la herencia existe solo para compartir código.** Extrae una función o un colaborador en su lugar; la reutilización no necesita una relación «es un».
- **Cuando equipos ajenos al tuyo crean subclases de tus clases.** Cada cambio en una base se convierte en un posible cambio incompatible para subclases que no puedes ver.

## Patrones relacionados

- [Composición sobre herencia](../composición-sobre-herencia/): el principio que previene y cura el problema del yoyó.
- [Método plantilla](../método-plantilla/): está bien en un nivel; apilado a lo largo de muchos niveles, produce el grafo de llamadas que rebota.
- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/): la refactorización central para sacar la variación de la jerarquía.
- [Colapsar jerarquía](../colapsar-jerarquía/): quita los niveles que ya no se ganan su lugar.
- [Legado rechazado](../legado-rechazado/): subclases que no quieren lo que heredan, un acompañante frecuente de las jerarquías profundas.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): las cadenas profundas de sobrescrituras hacen que la sustituibilidad sea difícil de razonar y fácil de romper.
- [Jerarquías de herencia paralelas](../jerarquías-de-herencia-paralelas/): lo que pasa cuando un segundo eje de variación se mete a la fuerza en la herencia.
- [Supertipo de capa](../supertipo-de-capa/): la forma aceptable y poco profunda de una clase base compartida.

## Referencias y lecturas adicionales

- David Taenzer, Murthy Ganti y Sunil Podar, «Problems in Object-Oriented Software Reuse», *ECOOP '89: Proceedings of the Third European Conference on Object-Oriented Programming*, Cambridge University Press, 1989. El artículo que le puso nombre al problema.
- Wikipedia, «Yo-yo problem». <https://en.wikipedia.org/wiki/Yo-yo_problem>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El capítulo 1 defiende preferir la composición de objetos sobre la herencia de clases.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Replace Subclass with Delegate, Replace Superclass with Delegate y Collapse Hierarchy. <https://refactoring.com/>
- Martin Fowler, «CallSuper», martinfowler.com. <https://martinfowler.com/bliki/CallSuper.html>
- Shyam R. Chidamber y Chris F. Kemerer, «A Metrics Suite for Object Oriented Design», *IEEE Transactions on Software Engineering*, 1994. Define la profundidad del árbol de herencia (DIT), entre otras métricas.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Los ítems sobre preferir la composición sobre la herencia y sobre diseñar para la herencia o prohibirla.
- Wikipedia, «Fragile base class». <https://en.wikipedia.org/wiki/Fragile_base_class>
