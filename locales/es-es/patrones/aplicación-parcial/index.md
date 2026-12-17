---
title: Aplicación parcial
slug: aplicación-parcial
category: functional
kind: pattern
summary: Fija ahora algunos de los argumentos de una función y obtén de vuelta una función nueva que recibe solo los restantes.
aliases:
  - Enlace de argumentos
  - Especialización de funciones
  - Partial Application
  - Argument binding
  - Function specialization
tags:
  - functional-programming
  - arity
  - specialization
  - reuse
related:
  - currificación
  - clausura
  - función-de-orden-superior
  - composición-de-funciones
  - inyección-de-dependencias
  - lista-de-parámetros-larga
  - parametrizar-función
---
# Aplicación parcial

## Resumen

La aplicación parcial recibe una función y algunos de sus argumentos y devuelve una función nueva que espera el resto. `notify(channel, template, customer, data)` con el canal y la plantilla fijos se vuelve `emailOrderShipped(customer, data)`. La función nueva es una versión especializada de la general, que lleva consigo sus argumentos fijos, así que quienes llaman dejan de repetirlos y el nombre de la especialización documenta su propósito.

## También conocido como

Enlace de argumentos (argument binding, por `Function.prototype.bind` de JavaScript y `std::bind` de C++), especialización de funciones (function specialization).

## Intención

Derivar funciones específicas y listas para usar a partir de funciones generales aportando los argumentos que se conocen temprano, para que los puntos de llamada pasen solo lo que de verdad varía y el comportamiento especializado pueda entregarse a código que no sabe nada de los argumentos fijos.

## Problema

Una plataforma de comercio electrónico tiene una función general de notificaciones. Está bien probada y gestiona los reintentos, las plantillas y el registro de auditoría para cada canal:

```typescript
async function notify(
  channel: Channel,
  template: TemplateId,
  customer: Customer,
  vars: Record<string, string>,
): Promise<DeliveryReceipt> { /* ... */ }
```

A lo largo de la base de código se llama así, una y otra vez:

```typescript
await notify(emailChannel, "order-shipped", customer, { orderId, trackingUrl });
await notify(emailChannel, "order-shipped", giftRecipient, { orderId, trackingUrl });
await notify(smsChannel, "delivery-window", customer, { window });
```

Los primeros dos argumentos los decide el evento de negocio, no el punto de llamada, y aun así cada quien llama los repite. Cuando marketing le cambió el nombre a la plantilla a `"order-dispatched"`, alguien tuvo que encontrar y cambiar catorce literales de cadena, y se le pasaron dos. Peor aún, el módulo de envíos ahora depende de `emailChannel`, del catálogo de plantillas y de los detalles internos de las notificaciones, cuando todo lo que quiere decir es «avísale a este cliente que su pedido se envió». Y cuando el proceso del almacén quiere aceptar como parámetro «una función que le avisa a un cliente que su pedido se envió» (para que las pruebas puedan pasar una falsa), no existe tal función que pasar, solo una general de cuatro argumentos.

## Contexto y fuerzas

- **Los argumentos tienen vidas distintas.** El canal y la plantilla se fijan por evento de negocio al arrancar; el cliente y las variables cambian en cada llamada.
- **Las funciones generales son valiosas.** Un solo `notify` con una política de reintentos y un rastro de auditoría es mejor que una función por plantilla.
- **Los puntos de llamada deberían decir lo que quieren decir.** `emailOrderShipped(customer, vars)` declara la intención; `notify(emailChannel, "order-shipped", ...)` declara el mecanismo.
- **Los consumidores quieren interfaces estrechas.** El código que recibe una función debería obtener una con exactamente los parámetros que aporta.
- **No toda característica del lenguaje ayuda.** Los parámetros por defecto solo cubren los argumentos finales con un solo valor por defecto fijo; las funciones envoltorio escritas a mano se multiplican.
- **Los tipos deben sobrevivir.** Una función especializada debería conservar los tipos exactos de los parámetros restantes y de retorno.

## Solución

Crea una función nueva que cierre sobre los argumentos fijos y los reenvíe, junto con lo que se le pase después, a la función original. En TypeScript hay tres formas comunes:

1. **Una función flecha**: `const emailOrderShipped = (c: Customer, v: Vars) => notify(emailChannel, "order-shipped", c, v);` Esto es aplicación parcial a mano, y puede fijar cualquier argumento en cualquier posición.
2. **`Function.prototype.bind`**: `notify.bind(null, emailChannel, "order-shipped")` fija los argumentos iniciales (y `this`). Con la opción del compilador `strictBindCallApply`, que activa `strict`, TypeScript le pone los tipos correctos al resultado.
3. **Un auxiliar `partial` con tipos**: una [Función de orden superior](../función-de-orden-superior/) que recibe una función y los argumentos iniciales, usando tipos de tuplas variádicas para calcular los parámetros restantes.

Los participantes son:

- **Función general**: la función original de varios argumentos. No cambia.
- **Argumentos fijos**: valores que se conocen temprano, como la configuración, las dependencias y los identificadores del evento de negocio.
- **Función especializada**: el resultado, que recuerda los argumentos fijos mediante una [Clausura](../clausura/) y recibe los restantes.
- **Consumidor**: el código que llama a la función especializada, a menudo sin saber que está especializada.

### Aplicación parcial contra currificación

La [Currificación](../currificación/) cambia la forma de una función a una cadena de funciones de un argumento y no fija nada; la aplicación parcial fija valores y devuelve una función del resto, que puede recibir varios argumentos a la vez. Una función currificada hace trivial la aplicación parcial de un prefijo (`f(a)`), pero no necesitas currificar para aplicar parcialmente: `bind`, una función flecha o un auxiliar funcionan sobre funciones ordinarias. La aplicación parcial también fija tantos argumentos como quieras en un solo paso, mientras que una función currificada los recibe uno a la vez.

### Aplicación parcial contra inyección de dependencias

Fijar una dependencia como el primer argumento de una función es la forma funcional de la [Inyección de dependencias](../inyección-de-dependencias/). La inyección por constructor da un objeto que guarda varios colaboradores y expone varios métodos; la aplicación parcial da una función que guarda los suyos. Prefiere la inyección por constructor para los servicios con muchas operaciones y la aplicación parcial para las operaciones individuales que se pasan como valores.

## Estructura

```mermaid
flowchart LR
    G["notify(channel, template, customer, vars)"]
    P["partial(notify, emailChannel, ORDER_SHIPPED)"]
    S["emailOrderShipped(customer, vars)"]
    J["warehouse job"]
    G --> P
    P -- "returns" --> S
    S -- "passed to" --> J
    J -- "calls with customer, vars" --> S
    S -- "forwards all four arguments" --> G
```

La función general se envuelve una vez, al arrancar, con los argumentos que pertenecen al evento de negocio. La función especializada se le entrega al proceso del almacén, que aporta solo los valores de cada llamada. En cada llamada, la función especializada reenvía los argumentos fijos y los nuevos a la función general.

## Ejemplo

Empieza con el dominio y la función general. El cuerpo es un bosquejo: lo que importa es la firma.

```typescript
interface Customer { id: string; email: string; phone?: string; locale: string }
type TemplateId = "order-shipped" | "delivery-window" | "refund-issued";
interface DeliveryReceipt { messageId: string; channel: string; sentAt: Date }

interface Channel {
  name: "email" | "sms";
  send(to: string, body: string): Promise<string>; // returns a provider message ID
}

declare function renderTemplate(template: TemplateId, locale: string, vars: Record<string, string>): string;

async function notify(
  channel: Channel,
  template: TemplateId,
  customer: Customer,
  vars: Record<string, string>,
): Promise<DeliveryReceipt> {
  const to = channel.name === "sms" ? customer.phone : customer.email;
  if (!to) throw new Error(`customer ${customer.id} has no ${channel.name} address`);
  const messageId = await channel.send(to, renderTemplate(template, customer.locale, vars));
  return { messageId, channel: channel.name, sentAt: new Date() };
}
```

Después, un auxiliar `partial` con tipos. Los tipos de tuplas variádicas (disponibles desde TypeScript 4.0) dividen la lista de parámetros en la cabeza fija y la cola restante:

```typescript
export function partial<Head extends unknown[], Tail extends unknown[], R>(
  fn: (...args: [...Head, ...Tail]) => R,
  ...head: Head
): (...tail: Tail) => R {
  return (...tail: Tail) => fn(...head, ...tail);
}
```

Al arrancar, la raíz de composición construye una función especializada por cada evento de negocio. El resto del código depende de tipos de función estrechos, no de `notify` ni de los canales:

```typescript
type NotifyShipped = (customer: Customer, vars: { orderId: string; trackingUrl: string }) => Promise<DeliveryReceipt>;

declare const emailChannel: Channel;
declare const smsChannel: Channel;

// Typed constants keep the template IDs from widening to string during inference.
const ORDER_SHIPPED: TemplateId = "order-shipped";
const REFUND_ISSUED: TemplateId = "refund-issued";

export const emailOrderShipped: NotifyShipped = partial(notify, emailChannel, ORDER_SHIPPED);
export const emailRefundIssued = partial(notify, emailChannel, REFUND_ISSUED);

// bind does the same for leading arguments; strict mode types it as (customer, vars) => Promise<DeliveryReceipt>.
export const smsDeliveryWindow = notify.bind(null, smsChannel, "delivery-window");

// To fix a later argument, write the arrow function yourself.
const smsWindowFor = (window: string) => (customer: Customer) =>
  smsDeliveryWindow(customer, { window });
```

El proceso del almacén recibe la función especializada como parámetro. No puede elegir la plantilla o el canal equivocados, porque nunca los ve, y su prueba pasa una función falsa:

```typescript
interface Shipment { orderId: string; trackingUrl: string; customer: Customer; giftRecipient?: Customer }

export async function confirmShipments(shipments: readonly Shipment[], notifyShipped: NotifyShipped): Promise<number> {
  let sent = 0;
  for (const { orderId, trackingUrl, customer, giftRecipient } of shipments) {
    await notifyShipped(customer, { orderId, trackingUrl });
    if (giftRecipient) await notifyShipped(giftRecipient, { orderId, trackingUrl });
    sent += giftRecipient ? 2 : 1;
  }
  return sent;
}

// Production wiring
await confirmShipments(await loadTodaysShipments(), emailOrderShipped);

// Morning reminders for everyone with a delivery window today
const remindMorning = smsWindowFor("8:00 to 12:00");
await Promise.all((await loadMorningDeliveries()).map(remindMorning));

declare function loadTodaysShipments(): Promise<Shipment[]>;
declare function loadMorningDeliveries(): Promise<Customer[]>;
```

```typescript
// In a test: no channels, no templates, just a recording fake.
const calls: string[] = [];
const fakeNotify: NotifyShipped = async (customer, vars) => {
  calls.push(`${customer.id}:${vars.orderId}`);
  return { messageId: "test", channel: "email", sentAt: new Date(0) };
};
const count = await confirmShipments(
  [{ orderId: "ord-9", trackingUrl: "https://track.example/9", customer: { id: "c1", email: "a@example.com", locale: "en-US" } }],
  fakeNotify,
);
// count === 1, calls deep-equals ["c1:ord-9"]
```

El cambio de nombre de la plantilla que antes tocaba catorce puntos de llamada ahora toca una línea en la raíz de composición.

## Cuándo usarlo

- Una función general se llama repetidamente con los mismos argumentos iniciales: un canal, un inquilino, un objeto de configuración, un logger, un descriptor de base de datos.
- Quieres entregarle una función estrecha y lista para llamar a otro módulo, a un espacio para callback o a una [Función de orden superior](../función-de-orden-superior/) como `map` o un emisor de eventos.
- Distintos eventos de negocio reutilizan una implementación general con distintas configuraciones fijas, y cada especialización merece su propio nombre.
- Necesitas adaptar la aridad de una función para que encaje en un pipeline construido con la [Composición de funciones](../composición-de-funciones/).
- Las pruebas deberían reemplazar un comportamiento con uno falso sin hacer mocks de módulos: depende del tipo de la función especializada, e inyéctala.

## Cuándo no usarlo

- Los argumentos fijos difieren en casi cada llamada. Especializar no ahorra nada y agrega un nombre.
- Una función tiene una [Lista de parámetros larga](../lista-de-parámetros-larga/) porque hace demasiado. Esconder la mitad de los parámetros con aplicación parcial oculta el mal olor; introduce un objeto de parámetros o divide la función.
- Un servicio tiene muchas operaciones relacionadas que comparten las mismas dependencias. Una clase o un módulo con inyección por constructor las agrupa con más claridad que una docena de funciones enlazadas de forma independiente.
- Los argumentos fijos son objetos mutables que quienes llaman esperan cambiar después. La función especializada guarda una referencia, así que la mutación posterior se cuela, y reemplazar el objeto no.
- Quienes leen no pueden saber de dónde vino una función. Una cadena de llamadas a `bind` repartida en varios archivos hace difícil responder «¿qué plantilla envía esto?» Mantén la especialización en un solo lugar obvio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina los argumentos repetidos y los errores de duplicación que causan | Agrega una capa: el punto de llamada ya no muestra los argumentos fijos |
| Los nombres especializados documentan la intención en los puntos de llamada | Las trazas de la pila muestran el envoltorio y los nombres de función `bound` |
| Los consumidores dependen de tipos de función estrechos y son fáciles de probar | `bind` también fija `this`, lo que sorprende a quienes llaman métodos |
| Funciona sobre funciones ordinarias; no se necesita currificar ni reescribir | Los auxiliares solo fijan los argumentos iniciales; otras posiciones necesitan flechas escritas a mano |
| Encaja en los pipelines y los callbacks que esperan menos parámetros | Las funciones sobrecargadas o genéricas pierden precisión al aplicarse parcialmente |

La tensión central está entre la brevedad en el punto de llamada y la visibilidad de lo que se está llamando. La aplicación parcial esconde argumentos que cada quien llama repetía, lo que elimina ruido y una clase de errores de copiar y pegar, y esconde argumentos que quien lee podría querer ver al depurar. Haz la especialización en un solo lugar, cerca de la raíz de composición o al inicio del módulo, dale a cada función especializada un nombre que diga lo que hace y mantén la función general fácil de encontrar desde ahí.

## Notas de implementación

- **Prefiere las funciones flecha o un auxiliar con tipos en lugar de `bind`** para las funciones simples. `bind` requiere un argumento `this` (`null` para las funciones simples) y cambia el `name` de la función a `bound notify`, lo que es útil en las trazas pero confuso en el código.
- **Usa `bind` para los métodos** cuando necesites pasar un método como callback: `orders.forEach(this.audit.record.bind(this.audit))` mantiene correcto `this`.
- **Las funciones genéricas pierden sus genéricos.** Aplicar parcialmente una función genérica instancia sus parámetros de tipo. Si necesitas que el resultado siga siendo genérico, escribe la función especializada a mano con sus propios parámetros de tipo.
- **Los argumentos fijos se evalúan una vez.** `partial(log, new Date())` captura una fecha para siempre. Si un valor debe ser fresco en cada llamada, pasa una función que lo produzca, o deja el argumento sin enlazar.
- **Marcadores de posición.** Bibliotecas como Lodash (`_.partial` con `_`) y Ramda (`R.__`) admiten marcadores de posición para fijar argumentos que no son los iniciales. Son convenientes pero difíciles de tipar; una función flecha suele ser más clara en TypeScript.
- **Ordena los parámetros para la especialización.** Pon primero los argumentos estables al diseñar funciones nuevas, que es el mismo consejo de datos al final que hace útil la currificación.

## Usos conocidos

- `Function.prototype.bind` de JavaScript y `std::bind` y `std::bind_front` de C++.
- `functools.partial` de Python, muy usada para adaptar callbacks y configurar manejadores.
- `_.partial` y `_.partialRight` de Lodash, y `R.partial` de Ramda.
- Cada función en Haskell, ML, OCaml y F#, donde aplicar una función currificada a menos argumentos de los que recibe es sintaxis ordinaria.
- Express y frameworks parecidos, donde las fábricas de middleware como `requireRole("admin")` devuelven un manejador de solicitudes con el rol fijo, una forma de aplicación parcial escrita a mano.

## Patrones relacionados

- [Currificación](../currificación/): cambia la forma de una función para que la aplicación parcial de los argumentos iniciales sea automática.
- [Clausura](../clausura/): el mecanismo que guarda los argumentos fijos dentro de la función especializada.
- [Función de orden superior](../función-de-orden-superior/): `partial` y `bind` son funciones de orden superior, y las funciones especializadas a menudo se pasan a otras.
- [Composición de funciones](../composición-de-funciones/): la aplicación parcial adapta las funciones de varios argumentos a los pasos de un argumento que necesitan los pipelines.
- [Inyección de dependencias](../inyección-de-dependencias/): aplicar parcialmente las dependencias es inyección de dependencias para funciones individuales.
- [Lista de parámetros larga](../lista-de-parámetros-larga/): el mal olor que la aplicación parcial puede ocultar en lugar de corregir.
- [Parametrizar función](../parametrizar-función/): la dirección inversa, que fusiona varias funciones especializadas en una función general con un parámetro.

## Referencias y lecturas adicionales

- Wikipedia, «Partial application». <https://en.wikipedia.org/wiki/Partial_application>
- MDN Web Docs, «Function.prototype.bind()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind>
- Manual de TypeScript, «More on Functions». <https://www.typescriptlang.org/docs/handbook/2/functions.html>
- HaskellWiki, «Partial application». <https://wiki.haskell.org/Partial_application>
- Scott Wlaschin, «Partial application», F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/partial-application/>
- Kyle Simpson, *Functional-Light JavaScript*, 2017, capítulo 3, «Managing Function Inputs». <https://github.com/getify/Functional-Light-JS>
- Luis Atencio, *Functional Programming in JavaScript*, Manning, 2016. <https://www.manning.com/books/functional-programming-in-javascript>
- Harold Abelson y Gerald Jay Sussman con Julie Sussman, *Structure and Interpretation of Computer Programs*, 2.ª edición, MIT Press, 1996. La sección 1.3 construye procedimientos especializados devolviendo procedimientos que capturan argumentos.
