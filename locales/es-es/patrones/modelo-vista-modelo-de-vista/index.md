---
title: Modelo-vista-modelo de vista
slug: modelo-vista-modelo-de-vista
category: user-interface
kind: pattern
summary: Pon el estado y el comportamiento de una pantalla en un modelo de vista que no sabe nada de la vista, y deja que un mecanismo de enlace de datos mantenga sincronizados la vista y el modelo de vista.
aliases:
  - MVVM
  - Modelo-vista-enlazador
  - Model-View-ViewModel
  - Model-View-Binder
tags:
  - user-interface
  - data-binding
  - presentation
  - testability
related:
  - modelo-de-presentación
  - modelo-vista-presentador
  - modelo-vista-controlador
  - modelo-vista-actualización
  - observador
  - comando
  - señales
---
# Modelo-vista-modelo de vista

## Resumen

Modelo-vista-modelo de vista (MVVM, por Model-View-ViewModel) le da a cada pantalla un modelo de vista: un objeto ordinario que expone el estado de la pantalla como propiedades observables y sus acciones como comandos. La vista declara enlaces a esas propiedades y comandos, y un mecanismo de [enlace de datos](https://en.wikipedia.org/wiki/Data_binding) mantiene sincronizados ambos lados. El modelo de vista nunca hace referencia a la vista, así que es fácil de probar, y la vista casi no contiene código.

## También conocido como

MVVM. Algunos autores usan modelo-vista-enlazador (Model-View-Binder, MVB), que destaca que el enlazador es la parte que hace funcionar el patrón. MVVM es una especialización del [Modelo de presentación](../modelo-de-presentación/) de Martin Fowler para plataformas con un motor de enlace.

## Intención

Eliminar el código de sincronización escrito a mano entre una pantalla y su lógica. Dejar que las personas diseñadoras sean dueñas de la vista como marcado, que quienes desarrollan sean dueños del comportamiento como una clase que se puede probar, y que un enlazador a nivel de framework los conecte.

## Problema

Estás construyendo un formulario de pago para el checkout. Tiene campos para el nombre del titular, el número de tarjeta, la caducidad y el importe. El campo del número de tarjeta se formatea solo en grupos de cuatro. Cada campo muestra su propio error después de que la persona usuaria sale de él. El botón Pagar se habilita solo cuando todos los campos son válidos y no hay un pago en curso. Mientras se paga, aparece un indicador de carga y los campos pasan a ser de solo lectura. Después del éxito, aparece un número de recibo.

Con [Modelo-vista-presentador](../modelo-vista-presentador/), escribirías una interfaz de vista con una docena de métodos (`setCardNumberText`, `setCardNumberError`, `setPayEnabled`, `setFieldsReadOnly`, etc.), y el presentador los llamaría exactamente en los momentos correctos. Si olvidas una llamada en una rama, el botón Pagar se queda deshabilitado para siempre. La mayor parte del código es fontanería que copia valores de un lugar a otro y de vuelta.

Lo que quieres es describir la relación una vez («el botón Pagar está habilitado cuando `canPay` es verdadero») y que la plataforma la mantenga verdadera. Eso es lo que ofrece el enlace de datos, y MVVM es el patrón que le da al enlace un objetivo bien formado.

## Contexto y fuerzas

- **El código de sincronización es aburrido y propenso a bugs.** Copiar valores entre los widgets y los objetos en cada cambio es de donde vienen los bugs de «la etiqueta no se actualizó».
- **La lógica de presentación sigue necesitando pruebas.** Los mensajes de validación, la habilitación y los estados en curso deberían poder probarse sin una interfaz de usuario en ejecución.
- **Las personas diseñadoras y quienes desarrollan quieren herramientas distintas.** Las vistas basadas en marcado (XAML, plantillas HTML) permiten que las personas diseñadoras trabajen sin tocar el código de comportamiento.
- **El enlace es implícito.** El comportamiento que vive en expresiones de enlace es más difícil de rastrear y depurar que una llamada explícita a un método.
- **La granularidad importa.** Demasiadas propiedades observables finas hacen ruidoso un modelo de vista; muy pocas obligan a la vista a calcular cosas por su cuenta.

## Solución

Introduce un modelo de vista entre la vista y el modelo, y dale una forma que un enlazador pueda consumir.

Los participantes son:

- **Modelo**: los objetos y servicios del dominio, como un cliente de la pasarela de pagos y las reglas de validación de tarjetas.
- **Modelo de vista**: una abstracción de la vista. Expone el estado como propiedades observables (`cardNumber`, `cardNumberError`, `isPaying`), el estado derivado como propiedades calculadas (`canPay`) y las acciones como comandos (`pay`) que saben si pueden ejecutarse en ese momento. Llama al modelo y actualiza sus propias propiedades. No guarda ninguna referencia a la vista ni a ningún tipo de widget.
- **Vista**: marcado o código delgado que declara enlaces: «esta caja de texto está enlazada en ambos sentidos a `cardNumber`», «este botón ejecuta `pay` y está habilitado cuando `pay.canExecute`».
- **Enlazador**: el mecanismo del framework que se suscribe a las notificaciones de cambio de propiedades, actualiza los widgets y escribe de vuelta en el modelo de vista la entrada de la persona usuaria. En WPF es el motor de enlace impulsado por `INotifyPropertyChanged`; en las bibliotecas web normalmente se construye sobre [Observador](../observador/) o sobre [Señales](../señales/).

La dirección del conocimiento es la clave. En MVP, el presentador conoce la vista a través de una interfaz y le empuja datos. En MVVM, el modelo de vista no sabe nada de la vista; la vista toma el estado a través de los enlaces. Por eso un modelo de vista puede servir a varias vistas, y por eso las pruebas no necesitan ninguna vista falsa: leen directamente las propiedades del modelo de vista.

John Gossman, arquitecto del equipo de Windows Presentation Foundation (WPF) de Microsoft, introdujo el nombre en 2005 y lo describió como una variación del Modelo de presentación adaptada a WPF.

## Estructura

```mermaid
flowchart LR
    View -- two-way bindings --> Binder
    Binder -- reads properties, runs commands --> ViewModel
    ViewModel -- property changed --> Binder
    Binder -- updates widgets --> View
    ViewModel -- calls --> Model
    Model -- results --> ViewModel
```

La vista nunca llama directamente al modelo de vista en código; declara enlaces, y el enlazador hace el trabajo. Cuando la persona usuaria escribe, el enlazador escribe en una propiedad del modelo de vista. El modelo de vista recalcula las propiedades derivadas y lanza notificaciones de cambio. El enlazador las escucha y refresca cada widget enlazado. Cuando la persona usuaria pulsa Pagar, el enlazador invoca el comando `pay`, que llama al modelo y actualiza las propiedades conforme avanza el pago.

## Ejemplo

Plataformas como WPF y .NET MAUI traen un enlazador. Para mantener este ejemplo libre de frameworks, aquí hay un observable y un enlazador mínimos en TypeScript, más o menos lo que te daría una biblioteca pequeña.

```typescript
type Listener = () => void;

export class Observable<T> {
  private readonly listeners = new Set<Listener>();
  constructor(private current: T) {}
  get value(): T { return this.current; }
  set value(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    for (const listener of this.listeners) listener();
  }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class Computed<T> {
  private readonly listeners = new Set<Listener>();
  constructor(private readonly compute: () => T, sources: Array<Observable<unknown>>) {
    for (const source of sources) source.subscribe(() => this.listeners.forEach((l) => l()));
  }
  get value(): T { return this.compute(); }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class AsyncCommand {
  constructor(private readonly run: () => Promise<void>, readonly canExecute: Computed<boolean>) {}
  async execute(): Promise<void> {
    if (this.canExecute.value) await this.run();
  }
}
```

El modelo de vista contiene cada pedacito del comportamiento de la pantalla. Fíjate en que no importa nada del DOM.

```typescript
export interface PaymentGateway {
  charge(request: { cardholder: string; cardNumber: string; expiry: string; amountCents: number }): Promise<{ receipt: string }>;
}

const digitsOnly = (s: string) => s.replace(/\D/g, "");

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return digits.length >= 13 && sum % 10 === 0;
}

export class PaymentViewModel {
  readonly cardholder = new Observable("");
  readonly cardNumber = new Observable("");
  readonly expiry = new Observable("");
  readonly isPaying = new Observable(false);
  readonly receipt = new Observable<string | null>(null);
  readonly failure = new Observable<string | null>(null);

  readonly cardNumberError = new Computed(() => {
    const digits = digitsOnly(this.cardNumber.value);
    return digits.length === 0 || luhnValid(digits) ? null : "That card number does not look right.";
  }, [this.cardNumber]);

  readonly expiryError = new Computed(() => {
    const match = /^(\d{2})\/(\d{2})$/.exec(this.expiry.value);
    if (this.expiry.value === "") return null;
    if (!match) return "Use MM/YY.";
    const expiresAt = new Date(2000 + Number(match[2]), Number(match[1]));
    return expiresAt > new Date() ? null : "This card has expired.";
  }, [this.expiry]);

  readonly canPay = new Computed(
    () =>
      !this.isPaying.value &&
      this.receipt.value === null &&
      this.cardholder.value.trim() !== "" &&
      digitsOnly(this.cardNumber.value) !== "" &&
      this.expiry.value !== "" &&
      this.cardNumberError.value === null &&
      this.expiryError.value === null,
    [this.isPaying, this.receipt, this.cardholder, this.cardNumber, this.expiry],
  );

  readonly pay = new AsyncCommand(() => this.submit(), this.canPay);

  constructor(private readonly gateway: PaymentGateway, readonly amountCents: number) {}

  formatCardNumber(): void {
    this.cardNumber.value = digitsOnly(this.cardNumber.value).replace(/(\d{4})(?=\d)/g, "$1 ");
  }

  private async submit(): Promise<void> {
    this.isPaying.value = true;
    this.failure.value = null;
    try {
      const { receipt } = await this.gateway.charge({
        cardholder: this.cardholder.value.trim(),
        cardNumber: digitsOnly(this.cardNumber.value),
        expiry: this.expiry.value,
        amountCents: this.amountCents,
      });
      this.receipt.value = receipt;
    } catch {
      this.failure.value = "The payment was declined. No money was taken.";
    } finally {
      this.isPaying.value = false;
    }
  }
}
```

La vista es un conjunto de enlaces de una línea. En WPF o MAUI serían atributos de XAML; aquí son pequeñas llamadas a funciones auxiliares.

```typescript
type Readable<T> = { readonly value: T; subscribe(listener: () => void): () => void };

function bindText(el: HTMLElement, source: Readable<string | null>): void {
  const update = () => { el.textContent = source.value ?? ""; };
  source.subscribe(update);
  update();
}

function bindValue(input: HTMLInputElement, source: Observable<string>, onBlur?: () => void): void {
  source.subscribe(() => { if (input.value !== source.value) input.value = source.value; });
  input.addEventListener("input", () => { source.value = input.value; });
  if (onBlur) input.addEventListener("blur", onBlur);
  input.value = source.value;
}

function bindCommand(button: HTMLButtonElement, command: AsyncCommand): void {
  const update = () => { button.disabled = !command.canExecute.value; };
  command.canExecute.subscribe(update);
  button.addEventListener("click", () => void command.execute());
  update();
}

declare const gateway: PaymentGateway;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const vm = new PaymentViewModel(gateway, 4_999);

bindValue($<HTMLInputElement>("#cardholder"), vm.cardholder);
bindValue($<HTMLInputElement>("#card-number"), vm.cardNumber, () => vm.formatCardNumber());
bindValue($<HTMLInputElement>("#expiry"), vm.expiry);
bindText($("#card-number-error"), vm.cardNumberError);
bindText($("#expiry-error"), vm.expiryError);
bindText($("#receipt"), vm.receipt);
bindText($("#failure"), vm.failure);
bindCommand($<HTMLButtonElement>("#pay"), vm.pay);
```

Las pruebas no necesitan ninguna vista: fija propiedades, ejecuta el comando, lee propiedades.

```typescript
const testVm = new PaymentViewModel({ charge: async () => ({ receipt: "R-1001" }) }, 1_500);
testVm.cardholder.value = "Ada Lovelace";
testVm.cardNumber.value = "4242 4242 4242 4242";
testVm.expiry.value = "12/39";
console.assert(testVm.canPay.value === true);
await testVm.pay.execute();
console.assert(testVm.receipt.value === "R-1001" && testVm.canPay.value === false);
```

## Cuándo usarlo

- Tu plataforma tiene un motor de enlace de primera clase: WPF, .NET MAUI, Avalonia, Jetpack Compose con el ViewModel de Android, Knockout o una biblioteca web basada en señales.
- Las pantallas tienen un estado rico e interdependiente (validación, habilitación, progreso) que de otra forma necesitaría mucha sincronización manual.
- Quieres la lógica de presentación cubierta por pruebas rápidas sin ninguna vista falsa.
- Las personas diseñadoras mantienen las vistas en marcado y no deberían necesitar editar el código de comportamiento.
- Un modelo de vista debería servir a varias vistas, como un layout para teléfono y otro para tableta de la misma pantalla.

## Cuándo no usarlo

- Tu plataforma no tiene un motor de enlace. Escribir tu propio enlazador para una pantalla es más trabajo que [Modelo-vista-presentador](../modelo-vista-presentador/).
- Tu framework de interfaz de usuario vuelve a dibujar a partir de estado inmutable (Elm, React con un reducer). [Modelo-vista-actualización](../modelo-vista-actualización/) encaja mejor con ese modelo que las propiedades observables mutables.
- La pantalla es simple y de solo lectura; basta con una plantilla dibujada a partir de un objeto simple.
- El rendimiento es crítico y la sobrecarga del motor de enlace (reflexión, muchas suscripciones finas) aparece en los perfiles, por ejemplo en cuadrículas muy grandes.
- Tu equipo no puede depurar los enlaces. Los fallos silenciosos de enlace (una ruta de propiedad mal escrita que no se enlaza a nada) son un coste real en algunas plataformas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Poco o ningún código de sincronización | El comportamiento de los enlaces es implícito y más difícil de depurar |
| El modelo de vista se puede probar sin ninguna vista | Requiere un motor o una biblioteca de enlace |
| El modelo de vista no conoce la vista, así que puede servir a varias | Los modelos de vista pueden inflarse hasta convertirse en «objetos dios» en pantallas complejas |
| Las personas diseñadoras y quienes desarrollan trabajan en archivos separados | Los observables finos pueden costar memoria y rendimiento |
| Los comandos centralizan la lógica de «¿puedo hacer esto ahora?» | El enlace en ambos sentidos puede crear ciclos de actualización si no se protege |

La tensión central está entre el flujo explícito y el implícito. El enlace elimina el código repetitivo justamente escondiendo el paso de «copia este valor allá», y los pasos escondidos son más difíciles de razonar cuando algo sale mal. Mantén los modelos de vista pequeños y centrados, mantén triviales las expresiones de enlace (nada de lógica en el marcado) y pon cada decisión en una propiedad del modelo de vista que puedas probar.

## Notas de implementación

- **Nada de tipos de vista en el modelo de vista.** Si un modelo de vista importa un widget, un color o un controlador de navegación, dejó de poder probarse. Expón un booleano `isOverdue` y deja que la vista elija el color.
- **Expón valores listos para mostrarse.** Las cadenas formateadas y los booleanos se enlazan limpiamente; los objetos crudos del dominio empujan la lógica de formato hacia la vista o hacia los convertidores.
- **Protege los enlaces en ambos sentidos.** Notifica solo cuando el valor de verdad cambia (la verificación con `Object.is` de arriba), o un formateador que reescribe la entrada puede entrar en un bucle para siempre.
- **Los comandos llevan su propia habilitación.** Un comando con una verificación `canExecute` mantiene «¿está habilitado el botón?» en un solo lugar en lugar de disperso por la vista.
- **El tiempo de vida importa.** Las suscripciones de la vista a un modelo de vista que vive más tiempo deben liberarse, o la vista tiene fugas. El ViewModel de Android existe en gran parte para sobrevivir a los cambios de configuración mientras las vistas van y vienen.
- **Compón modelos de vista.** Divide una pantalla grande en modelos de vista hijos (uno por panel) en lugar de una sola clase con 60 propiedades.
- **Usa el toolkit de la plataforma.** En .NET, el paquete CommunityToolkit.Mvvm genera el código repetitivo de cambio de propiedades y de comandos; en la web, las bibliotecas de señales cumplen el rol del enlazador.

## Usos conocidos

- Windows Presentation Foundation (WPF), Silverlight y .NET MAUI, donde MVVM es el patrón recomendado, con el soporte de `INotifyPropertyChanged`, `ICommand` y los enlaces de XAML.
- La biblioteca Prism de Microsoft y el paquete CommunityToolkit.Mvvm para .NET.
- Knockout.js, construido alrededor de observables y enlaces declarativos en HTML.
- La clase `ViewModel` de Android Jetpack, usada con LiveData, con los flows de Kotlin o con Jetpack Compose.
- Vue.js, cuya documentación señalaba que su diseño estaba inspirado en parte por MVVM.

## Patrones relacionados

- [Modelo de presentación](../modelo-de-presentación/): el patrón general que MVVM especializa; MVVM añade la suposición de un motor de enlace.
- [Modelo-vista-presentador](../modelo-vista-presentador/): el presentador empuja datos a una interfaz de vista; del modelo de vista toman datos los enlaces, y nunca ve la vista.
- [Modelo-vista-controlador](../modelo-vista-controlador/): el ancestro en el que las vistas observan directamente el modelo.
- [Modelo-vista-actualización](../modelo-vista-actualización/): reemplaza las propiedades observables mutables con estado inmutable y mensajes.
- [Observador](../observador/): el mecanismo de notificación de cambios bajo la mayoría de los enlazadores.
- [Señales](../señales/): una primitiva moderna de reactividad fina que a menudo se usa para construir modelos de vista en la web.
- [Comando](../comando/): la forma de las acciones del modelo de vista, incluida la verificación de «puede ejecutarse».

## Referencias y lecturas adicionales

- John Gossman, «Introduction to Model/View/ViewModel pattern for building WPF apps», blog de Microsoft, 2005. <https://learn.microsoft.com/en-us/archive/blogs/johngossman/introduction-to-modelviewviewmodel-pattern-for-building-wpf-apps>
- Josh Smith, «WPF Apps With The Model-View-ViewModel Design Pattern», *MSDN Magazine*, febrero de 2009. <https://learn.microsoft.com/en-us/archive/msdn-magazine/2009/february/patterns-wpf-apps-with-the-model-view-viewmodel-design-pattern>
- Martin Fowler, «Presentation Model», martinfowler.com, 2004. <https://martinfowler.com/eaaDev/PresentationModel.html>
- Microsoft, «Model-View-ViewModel», en *Enterprise Application Patterns Using .NET MAUI*, Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/architecture/maui/mvvm>
- Microsoft, «Introduction to the MVVM Toolkit», documentación de .NET Community Toolkit. <https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/>
- Android Developers, «ViewModel overview». <https://developer.android.com/topic/libraries/architecture/viewmodel>
- Documentación de Knockout.js, «Observables». <https://knockoutjs.com/documentation/observables.html>
- Wikipedia, «Model–view–viewmodel». <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93viewmodel>
