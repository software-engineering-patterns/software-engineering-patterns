---
title: Mediador
slug: mediador
category: object-oriented-design
kind: pattern
summary: Dirige las interacciones entre un grupo de objetos a través de un objeto coordinador, para que los objetos dejen de referirse unos a otros directamente.
aliases:
  - Director
  - Coordinador
  - Mediator
tags:
  - gof
  - behavioral
  - decoupling
  - user-interface
related:
  - observador
  - fachada
  - orquestación
  - intermediario-de-mensajes
  - gestor-de-procesos
  - modelo-vista-presentador
  - comando
  - objeto-dios
---
# Mediador

## Resumen

El Mediador reemplaza una maraña de objetos que se conocen todos entre sí por una estrella: cada objeto (un colega) habla solo con un mediador, y el mediador decide quién más necesita reaccionar. Las reglas de interacción, que estaban esparcidas por cada participante, ahora viven en un solo lugar que puedes leer y cambiar. El caso clásico es un formulario cuyos campos dependen unos de otros; la misma idea escala hasta los intermediarios de mensajes y los orquestadores de servicios.

## También conocido como

Director, por el ejemplo del «director» de diálogos del libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). Coordinador y controlador son nombres informales comunes. Varias bibliotecas de .NET usan «mediator» para un despachador en proceso de solicitudes hacia manejadores, una idea relacionada pero más estrecha que se discute más abajo.

## Intención

Definir un objeto que encapsule cómo interactúa un conjunto de objetos. El Mediador promueve un [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) débil al evitar que los objetos se refieran unos a otros explícitamente, y permite variar su interacción de forma independiente. Es la redacción del libro, y sigue siendo el enunciado más claro del objetivo: los colegas siguen siendo reutilizables porque el conocimiento de cómo cooperan vive en otro lugar.

## Problema

Piensa en el formulario de checkout de una tienda en línea. Tiene un selector de país, un selector de región, un selector de método de envío, un campo de código promocional, una casilla de «es un regalo» con un campo de mensaje de regalo y un botón Pagar. Los campos no son independientes:

- Cambiar el país recarga la lista de regiones, limpia la región si ya no procede y deshabilita el selector de región para países sin regiones.
- El país también decide qué métodos de envío existen. El envío exprés no se ofrece en todas partes, y una selección existente puede volverse inválida.
- El campo de mensaje de regalo está habilitado solo mientras la casilla de regalo está marcada, y se limpia cuando se desmarca.
- Un código promocional desconocido muestra un error.
- Pagar está habilitado solo cuando cada campo obligatorio es válido.

La primera versión puso esta lógica en los manejadores de cambio de los widgets. El selector de país tenía referencias al selector de región, al selector de envío y al botón Pagar. El campo promocional tenía una referencia al botón Pagar. La casilla de regalo tenía una referencia al campo de mensaje y al botón Pagar. Cada regla nueva agregaba otra referencia. Con seis widgets hay hasta treinta enlaces dirigidos posibles entre ellos, y el equipo había cableado una docena.

Las consecuencias eran previsibles. El selector de país no se podía reutilizar en la página de configuración de la cuenta, porque insistía en hablar con un selector de envío que esa página no tenía. La lógica de «¿está completo el formulario?» estaba duplicada en cuatro manejadores y uno no coincidía con los demás, así que Pagar a veces se habilitaba sin método de envío. Para entender qué pasa cuando un cliente cambia el país, tenías que leer todos los manejadores.

## Contexto y fuerzas

- **Los objetos deben cooperar de formas complejas y bien definidas.** Los cambios en uno se propagan a varios otros.
- **Las referencias directas hacen difícil reutilizar cada objeto.** Un widget que conoce a sus vecinos solo funciona con esos vecinos.
- **Las reglas de interacción cambian más a menudo que los objetos.** Los campos son estables; las reglas de negocio sobre ellos no lo son.
- **La lógica de cooperación debería poder leerse en un solo lugar.** Preguntas como «¿cuándo se habilita Pagar?» merecen una sola respuesta.
- **Centralizar la lógica concentra la complejidad.** Un coordinador que lo sabe todo puede crecer hasta ser la clase más grande y frágil del sistema.

## Solución

Introduce un objeto mediador que conozca a todos los colegas. Cada colega guarda una referencia solo al mediador. Cuando algo le pasa a un colega (cambia un valor, se hace clic en un botón), se lo dice al mediador. El mediador decide qué significa eso y llama a los colegas que necesitan responder. Los colegas nunca se llaman entre sí.

Los participantes son:

- **Mediador**: la interfaz que usan los colegas para notificar eventos, como `notify(sender, event)`.
- **Mediador concreto**: implementa las reglas de cooperación y guarda referencias a los colegas, como `CheckoutForm`.
- **Colegas**: los objetos participantes, como `SelectField`, `TextField`, `Checkbox` y `Button`. Cada uno conoce a su mediador y nada de sus pares.

El número de relaciones baja de potencialmente n por (n menos 1) enlaces entre pares a n enlaces hacia el mediador. El protocolo de interacción pasa de muchos fragmentos pequeños a un solo objeto. Ese objeto se puede reemplazar o extender para dar a los mismos colegas un comportamiento distinto, y cada colega se puede reutilizar en cualquier lugar donde se proporcione un mediador distinto.

El Mediador se confunde a menudo con el [Observador](../observador/), y ambos trabajan juntos con frecuencia. En el Observador, un sujeto difunde los cambios a quien se haya suscrito, y al sujeto no le importa ni sabe qué hacen los suscriptores. En el Mediador, el coordinador sabe exactamente quién participa y los dirige activamente. Es común que los colegas notifiquen al mediador con un evento al estilo observador, y que el mediador luego haga llamadas directas.

## Estructura

```mermaid
classDiagram
    class Mediator {
        <<interface>>
        +notify(sender, event)
    }
    class CheckoutForm {
        +country: SelectField
        +region: SelectField
        +shipping: SelectField
        +promo: TextField
        +pay: Button
        +notify(sender, event)
    }
    class Widget {
        <<abstract>>
        -mediator: Mediator
        #emit(event)
    }
    class SelectField
    class TextField
    class Checkbox
    class Button
    Mediator <|.. CheckoutForm
    Widget <|-- SelectField
    Widget <|-- TextField
    Widget <|-- Checkbox
    Widget <|-- Button
    Widget --> Mediator : reports to
    CheckoutForm --> SelectField : directs
    CheckoutForm --> TextField : directs
    CheckoutForm --> Checkbox : directs
    CheckoutForm --> Button : directs
```

Cada widget extiende una pequeña clase base que guarda una referencia a un `Mediator` y le emite eventos. `CheckoutForm` implementa el mediador, es dueño de los widgets y contiene cada regla sobre cómo se afectan entre sí. Las flechas desde los widgets apuntan solo a la interfaz del mediador, que es lo que los mantiene reutilizables.

## Ejemplo

Los colegas son widgets genéricos sin conocimiento del checkout. Aquí son objetos simples para que el ejemplo funcione en cualquier lugar; en un navegador envolverían elementos del DOM.

```typescript
type UiEvent = "change" | "click";

interface Mediator {
  notify(sender: Widget, event: UiEvent): void;
}

abstract class Widget {
  enabled = true;
  private mediator?: Mediator;

  constructor(readonly name: string) {}

  attach(mediator: Mediator): void {
    this.mediator = mediator;
  }

  protected emit(event: UiEvent): void {
    this.mediator?.notify(this, event);
  }
}

class SelectField extends Widget {
  private current: string | null = null;
  private choices: readonly string[] = [];

  get value(): string | null { return this.current; }
  get options(): readonly string[] { return this.choices; }

  setOptions(options: readonly string[]): void {
    this.choices = options;
    if (this.current !== null && !options.includes(this.current)) this.current = null;
  }

  select(value: string): void {
    if (!this.enabled || !this.choices.includes(value)) throw new Error(`cannot select ${value} in ${this.name}`);
    this.current = value;
    this.emit("change");
  }
}

class TextField extends Widget {
  value = "";
  error: string | null = null;

  type(text: string): void {
    if (!this.enabled) return;
    this.value = text;
    this.emit("change");
  }
}

class Checkbox extends Widget {
  checked = false;

  toggle(): void {
    this.checked = !this.checked;
    this.emit("change");
  }
}

class Button extends Widget {
  click(): void {
    if (this.enabled) this.emit("click");
  }
}
```

Todo el conocimiento del checkout vive en el mediador. Leer `notify` y `refresh` te dice todo lo que hace el formulario:

```typescript
const REGIONS: Readonly<Record<string, readonly string[]>> = {
  US: ["CA", "NY", "TX", "WA"],
  CA: ["BC", "ON", "QC"],
  DE: [],
};
const SHIPPING: Readonly<Record<string, readonly string[]>> = {
  US: ["ground", "express", "overnight"],
  CA: ["ground", "express"],
  DE: ["international"],
};
const PROMO_CODES = new Set(["WINTER10", "FREESHIP"]);

interface CheckoutSelection {
  country: string;
  region: string | null;
  shipping: string;
  promoCode: string | null;
  giftMessage: string | null;
}

class CheckoutForm implements Mediator {
  readonly country = new SelectField("country");
  readonly region = new SelectField("region");
  readonly shipping = new SelectField("shipping");
  readonly promo = new TextField("promo");
  readonly gift = new Checkbox("gift");
  readonly giftMessage = new TextField("giftMessage");
  readonly pay = new Button("pay");

  constructor(private readonly onSubmit: (selection: CheckoutSelection) => void) {
    for (const widget of [this.country, this.region, this.shipping, this.promo, this.gift, this.giftMessage, this.pay]) {
      widget.attach(this);
    }
    this.country.setOptions(Object.keys(REGIONS));
    this.refresh();
  }

  notify(sender: Widget, event: UiEvent): void {
    switch (sender) {
      case this.country: {
        const code = this.country.value ?? "";
        this.region.setOptions(REGIONS[code] ?? []);
        this.shipping.setOptions(SHIPPING[code] ?? []);
        break;
      }
      case this.promo: {
        const code = this.promo.value.trim().toUpperCase();
        this.promo.error = code === "" || PROMO_CODES.has(code) ? null : "Unknown promo code";
        break;
      }
      case this.gift:
        if (!this.gift.checked) this.giftMessage.value = "";
        break;
      case this.pay:
        if (event === "click") this.onSubmit(this.selection());
        return;
    }
    this.refresh();
  }

  private refresh(): void {
    this.region.enabled = this.region.options.length > 0;
    this.shipping.enabled = this.shipping.options.length > 0;
    this.giftMessage.enabled = this.gift.checked;
    this.pay.enabled = this.isComplete();
  }

  private isComplete(): boolean {
    return (
      this.country.value !== null &&
      (!this.region.enabled || this.region.value !== null) &&
      this.shipping.value !== null &&
      this.promo.error === null &&
      this.giftMessage.value.length <= 200
    );
  }

  private selection(): CheckoutSelection {
    const country = this.country.value;
    const shipping = this.shipping.value;
    if (country === null || shipping === null) throw new Error("form is incomplete");
    return {
      country,
      region: this.region.value,
      shipping,
      promoCode: this.promo.value.trim().toUpperCase() || null,
      giftMessage: this.gift.checked ? this.giftMessage.value : null,
    };
  }
}
```

Interactuar con el formulario muestra los efectos en cadena, todos orquestados por un solo objeto:

```typescript
const form = new CheckoutForm((selection) => console.log("submitting", selection));

form.pay.enabled;                 // false
form.country.select("CA");
form.region.options;              // ["BC", "ON", "QC"]
form.region.select("ON");
form.shipping.select("express");
form.pay.enabled;                 // true

form.promo.type("WINTER1");
form.promo.error;                 // "Unknown promo code"
form.pay.enabled;                 // false
form.promo.type("winter10");

form.country.select("DE");        // region cleared and disabled; "express" not offered, so shipping cleared
form.pay.enabled;                 // false
form.shipping.select("international");

form.gift.toggle();
form.giftMessage.type("Happy holidays, Sam!");
form.pay.click();
// submitting { country: "DE", region: null, shipping: "international", promoCode: "WINTER10", giftMessage: "Happy holidays, Sam!" }
```

`SelectField` ahora se puede reutilizar en la página de configuración de la cuenta con un mediador distinto, y la regla «Pagar requiere un método de envío» existe exactamente una vez. Probar las reglas significa manipular los widgets y verificar el estado, sin necesidad de renderizar.

## Cuándo usarlo

- Un conjunto de objetos se comunica de formas bien definidas pero complejas, y la red de referencias resultante es difícil de entender. Los formularios, diálogos y paneles con controles interdependientes son el caso clásico.
- Quieres reutilizar componentes que actualmente no se pueden separar de sus vecinos.
- El comportamiento repartido entre varias clases debería poder personalizarse sin crear subclases de cada una; en su lugar reemplazas al mediador.
- Varios servicios o módulos deben coordinarse a través de un flujo de varios pasos, y quieres ese flujo definido en un solo lugar (la versión a nivel de servicios es la [Orquestación](../orquestación/) o un [Gestor de procesos](../gestor-de-procesos/)).
- Los componentes deberían poder agregarse o quitarse sin editar todos los demás.

## Cuándo no usarlo

- Dos o tres objetos interactúan de forma simple. Una llamada directa o un callback es más fácil de seguir que una clase coordinadora extra.
- El publicador no necesita saber quién reacciona ni cómo. Un [Observador](../observador/) simple o un bus de eventos mantiene a los participantes más independientes que un mediador que los conoce a todos.
- Solo quieres un punto de entrada más simple a un subsistema cuyas partes no necesitan coordinarse entre sí. Eso es una [Fachada](../fachada/), donde la comunicación fluye en un sentido y el subsistema no sabe que la fachada existe.
- El mediador absorbería lógica de dominio que pertenece a los colegas. Si el coordinador empieza a calcular precios y validar direcciones, se está convirtiendo en un [Objeto dios](../objeto-dios/).
- Los equipos son dueños de los componentes participantes de forma independiente y los despliegan por separado. Un coordinador central se vuelve un cuello de botella compartido; considera la [Coreografía](../coreografía/) con eventos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los colegas quedan desacoplados entre sí y se pueden reutilizar | El mediador concentra la complejidad y puede volverse un monolito |
| Las reglas de interacción viven en un solo lugar que puedes leer, probar y cambiar | Cada interacción nueva toca la misma clase, lo que puede causar conflictos de fusión |
| Las relaciones de muchos a muchos se vuelven de uno a muchos, que es más fácil de razonar | Indirección: seguir lo que pasa después de un clic implica leer el mediador |
| Reemplazar el mediador cambia el comportamiento sin tocar a los colegas | El mediador queda fuertemente acoplado a cada colega que coordina |
| Simplifica probar la lógica de cooperación de forma aislada | Son posibles los bucles de eventos si las reacciones del mediador disparan notificaciones nuevas |

La tensión central está entre el control distribuido y el centralizado. Repartir la lógica de interacción entre los participantes mantiene a cada uno simple de escribir, pero hace imposible ver el todo. Centralizarla en un mediador hace visible el todo, pero pone toda la complejidad en un solo lugar. Un mediador vale la pena cuando las interacciones son la parte difícil; mantenlo dedicado solo a la coordinación, y empuja la lógica de dominio real hacia los colegas o hacia servicios separados.

## Notas de implementación

- **Mantén el mediador dedicado a la coordinación.** Debería decidir quién reacciona y en qué orden, no calcular resultados de negocio. Delega la validación y los cálculos a objetos o funciones de dominio.
- **Protégete contra la reentrada.** Si el mediador fija un valor que hace que un colega emita otro evento, puedes caer en un bucle. Haz que las actualizaciones programáticas omitan las notificaciones (como hace `setOptions` arriba) o lleva una bandera de «actualizando».
- **Prefiere recalcular el estado derivado.** Un solo `refresh()` que recalcula cada bandera de habilitación a partir de los valores actuales es más fácil de hacer bien que actualizaciones incrementales por cada evento.
- **Omite el mediador abstracto cuando solo hay uno.** El libro del GoF señala que la interfaz es innecesaria si los colegas solo trabajan con un mediador concreto. En TypeScript, una interfaz pequeña es barata y ayuda a las pruebas, así que normalmente vale la pena conservarla.
- **Divide los mediadores grandes por responsabilidad.** Si un mediador coordina las secciones de dirección, pago y envío, dale a cada sección su propio mediador y deja que un padre coordine las secciones.
- **En los frameworks de interfaz, el mediador suele ser el componente padre, un presentador o un modelo de vista.** [Modelo-vista-presentador](../modelo-vista-presentador/) y [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/) ponen la lógica de coordinación justo en ese papel.
- **Sé preciso con las bibliotecas «mediator».** Los despachadores de solicitudes en proceso como MediatR de .NET dirigen un objeto de solicitud a un manejador, lo que desacopla a los emisores de los manejadores pero no coordina un grupo de colegas. Se parecen más al despacho de [Comandos](../comando/) que al Mediador del GoF.
- **A escala de servicios, el mediador se vuelve infraestructura.** Un [Intermediario de mensajes](../intermediario-de-mensajes/) desacopla a emisores y receptores dirigiendo cada mensaje a través de un concentrador, y un orquestador coordina un flujo entre servicios. Ambos heredan el mismo riesgo de un cuello de botella central.

## Usos conocidos

- `ButtonGroup` de Java Swing coordina un conjunto de botones de radio para que seleccionar uno deseleccione los demás, sin que los botones se conozcan entre sí.
- El libro Design Patterns describe los «directores» de diálogos en las bibliotecas de clases ET++ y THINK C, que coordinan los widgets de un cuadro de diálogo.
- El control de tráfico aéreo es la analogía estándar del mundo real: los aviones hablan con la torre, no entre sí, y la torre ordena despegues y aterrizajes.
- Los intermediarios de mensajes como RabbitMQ actúan como concentrador entre productores y consumidores, la forma a nivel de integración descrita en *Enterprise Integration Patterns*.
- Los orquestadores de flujos como AWS Step Functions y Temporal coordinan llamadas entre servicios a partir de una definición central.

## Patrones relacionados

- [Observador](../observador/): distribuye notificaciones a suscriptores desconocidos; el Mediador conoce a sus colegas y los dirige. Los colegas a menudo notifican a un mediador mediante eventos al estilo observador.
- [Fachada](../fachada/): simplifica el acceso a un subsistema en un sentido; un mediador coordina la cooperación en ambos sentidos entre pares.
- [Orquestación](../orquestación/): el Mediador aplicado a servicios, con un coordinador central que dirige un flujo.
- [Intermediario de mensajes](../intermediario-de-mensajes/): un mediador de infraestructura que dirige mensajes entre aplicaciones desacopladas.
- [Gestor de procesos](../gestor-de-procesos/): un mediador con estado para flujos de mensajes de varios pasos.
- [Modelo-vista-presentador](../modelo-vista-presentador/): el presentador media entre los widgets de la vista y el modelo.
- [Comando](../comando/): los colegas pueden enviar objetos comando al mediador, y las bibliotecas «mediator» en proceso son en esencia despachadores de comandos.
- [Objeto dios](../objeto-dios/): en lo que se convierte un mediador cuando acumula lógica de dominio además de coordinación.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Mediator, con el ejemplo del diálogo de fuentes.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Trata Mediator en el apéndice de patrones restantes.
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Ver «Message Broker» y «Process Manager». <https://www.enterpriseintegrationpatterns.com/>
- Martin Fowler, «GUI Architectures», 2006. Recorre cómo los formularios, controladores y presentadores coordinan los widgets. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, «Presentation Model», 2004. <https://martinfowler.com/eaaDev/PresentationModel.html>
- Jimmy Bogard, MediatR, una biblioteca de mediador en proceso para .NET. <https://github.com/jbogard/MediatR>
- Refactoring.Guru, «Mediator». <https://refactoring.guru/design-patterns/mediator>
- Wikipedia, «Mediator pattern». <https://en.wikipedia.org/wiki/Mediator_pattern>
