---
title: Eliminar argumento bandera
slug: eliminar-argumento-bandera
category: refactorings
kind: refactoring
summary: Reemplaza un argumento booleano o enum que los llamadores pasan para elegir qué lógica ejecuta una función con una función separada y con nombre explícito para cada opción.
aliases:
  - Reemplazar parámetro con métodos explícitos
  - Remove Flag Argument
  - Replace Parameter with Explicit Methods
tags:
  - refactoring
  - api-design
  - functions
  - readability
related:
  - argumento-bandera
  - parametrizar-función
  - descomponer-condicional
  - cambiar-declaración-de-función
  - separar-consulta-de-modificador
  - interruptor-de-funcionalidades
  - explosión-combinatoria
---
# Eliminar argumento bandera

## Resumen

Eliminar argumento bandera toma una función cuyo llamador pasa un literal, normalmente `true` o `false`, para decirle cuál de dos (o más) comportamientos ejecutar, y la reemplaza con una función con nombre explícito por cada comportamiento. `cancelSubscription(sub, true)` pasa a ser `cancelImmediately(sub)`, y `cancelSubscription(sub, false)` pasa a ser `cancelAtPeriodEnd(sub)`. Las llamadas empiezan a decir lo que quieren decir. Martin Fowler la incluye en el capítulo «Refactoring APIs» de la segunda edición de *Refactoring*; en la primera edición era Replace Parameter with Explicit Methods (reemplazar parámetro con métodos explícitos).

## Motivación

Un argumento [booleano](https://en.wikipedia.org/wiki/Boolean_data_type) en una llamada no le dice casi nada a quien lee. Mira esto:

```typescript
await cancelSubscription(sub, true);
```

¿True qué? ¿De inmediato? ¿Con reembolso? ¿Notificando al cliente? Tienes que abrir la función para averiguarlo, y quien revise después también. La entrada «FlagArgument» del bliki de Fowler hace la misma queja: el significado de la bandera está escondido del código que la elige.

El problema de quien lee es la mitad visible. La otra mitad es estructural. Un argumento bandera significa que la función contiene dos comportamientos distintos unidos por un `if`. Cada llamador quiere exactamente uno de ellos, y siempre el mismo, porque pasa un literal. La API real de la función son dos funciones que fingen ser una. La página del olor [Argumento bandera](../argumento-bandera/) cubre los síntomas con más profundidad; esta página trata de la corrección.

Las funciones explícitas ayudan de varias formas:

- **Las llamadas se documentan solas.** `cancelAtPeriodEnd(sub)` no necesita explicación.
- **Cada función tiene un solo trabajo,** y sus parámetros pueden ser exactamente lo que ese trabajo necesita. La cancelación inmediata necesita un cálculo de reembolso; la cancelación al final del periodo necesita una fecha programada. Con una sola función, los dos conjuntos de parámetros se filtran a los dos caminos.
- **Las herramientas funcionan mejor.** «Buscar todas las referencias» sobre `cancelImmediately` lista cada lugar que cancela de inmediato. «Buscar todas las referencias» sobre `cancelSubscription` lista todo, y tienes que leer cada bandera.
- **Las banderas se multiplican mal.** Dos booleanos hacen cuatro caminos, tres hacen ocho, y la mayoría nadie los prueba. Ver [Explosión combinatoria](../explosión-combinatoria/).

Fowler define un argumento bandera de forma estrecha: el llamador pasa un *literal* para elegir qué código se ejecuta. Si el valor viene de datos (una casilla en un formulario de administración, un campo en una solicitud), el parámetro carga información, no elige un camino de código en tiempo de diseño, y el compromiso cambia. Esa distinción guía la mecánica de abajo.

## Mecánica

1. **Crea una función explícita para cada valor de la bandera.** Si la función original tiene una condicional de despacho clara al inicio, aplica [Descomponer condicional](../descomponer-condicional/) para convertir cada rama en su propia función. Si la bandera está entretejida en el cuerpo, empieza creando funciones envoltorio que llamen a la original con cada literal; puedes desenredar el cuerpo después.
2. **Por cada llamador que pasa un literal, reemplaza la llamada con la función explícita correspondiente.** Prueba después de cada uno.
3. **Gestiona los llamadores que pasan un valor calculado.** O haz que elijan la función explícita con su propia condicional, o conserva la función original como un despachador delgado solo para esos llamadores.
4. **Cuando ningún llamador pase ya la bandera, quita la función original,** o hazla privada si todavía guarda la lógica compartida.
5. **Limpia las funciones explícitas.** Quita los parámetros que cada una ya no necesita, usando [Cambiar declaración de función](../cambiar-declaración-de-función/).

## Ejemplo

**Antes.** Un servicio de facturación cancela suscripciones de inmediato (con un reembolso prorrateado) o al final del periodo de facturación actual.

```typescript
interface Subscription {
  id: string;
  customerId: string;
  priceCents: number;
  periodStart: Date;
  periodEnd: Date;
  status: "active" | "canceling" | "canceled";
  cancelAt?: Date;
}

interface BillingGateway {
  refund(customerId: string, amountCents: number, reason: string): Promise<void>;
}

interface SubscriptionStore {
  save(sub: Subscription): Promise<void>;
}

const DAY_MS = 86_400_000;

export async function cancelSubscription(
  sub: Subscription,
  immediate: boolean,
  deps: { gateway: BillingGateway; store: SubscriptionStore; now: Date },
): Promise<Subscription> {
  if (immediate) {
    const totalDays = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
    const unusedDays = Math.max(0, (sub.periodEnd.getTime() - deps.now.getTime()) / DAY_MS);
    const refundCents = Math.floor((sub.priceCents * unusedDays) / totalDays);
    if (refundCents > 0) {
      await deps.gateway.refund(sub.customerId, refundCents, `Prorated refund for ${sub.id}`);
    }
    const canceled: Subscription = { ...sub, status: "canceled", cancelAt: deps.now };
    await deps.store.save(canceled);
    return canceled;
  } else {
    const canceling: Subscription = { ...sub, status: "canceling", cancelAt: sub.periodEnd };
    await deps.store.save(canceling);
    return canceling;
  }
}
```

Los llamadores son así:

```typescript
// Customer clicked "Cancel" in account settings
await cancelSubscription(sub, false, deps);

// Fraud team blocks an account
await cancelSubscription(sub, true, deps);
```

El camino de fin de periodo nunca toca `gateway` ni `now`, y aun así tiene que recibirlos.

**Paso 1: descompón la condicional en dos funciones explícitas.** Cada una recibe solo lo que usa.

```typescript
export async function cancelImmediately(
  sub: Subscription,
  deps: { gateway: BillingGateway; store: SubscriptionStore; now: Date },
): Promise<Subscription> {
  const refundCents = proratedRefundCents(sub, deps.now);
  if (refundCents > 0) {
    await deps.gateway.refund(sub.customerId, refundCents, `Prorated refund for ${sub.id}`);
  }
  const canceled: Subscription = { ...sub, status: "canceled", cancelAt: deps.now };
  await deps.store.save(canceled);
  return canceled;
}

export async function cancelAtPeriodEnd(
  sub: Subscription,
  store: SubscriptionStore,
): Promise<Subscription> {
  const canceling: Subscription = { ...sub, status: "canceling", cancelAt: sub.periodEnd };
  await store.save(canceling);
  return canceling;
}

function proratedRefundCents(sub: Subscription, now: Date): number {
  const totalDays = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
  const unusedDays = Math.max(0, (sub.periodEnd.getTime() - now.getTime()) / DAY_MS);
  return Math.floor((sub.priceCents * unusedDays) / totalDays);
}
```

**Paso 2: reemplaza los llamadores con literales.** La aplicación conecta sus dependencias una vez:

```typescript
declare const gateway: BillingGateway;
declare const store: SubscriptionStore;
declare const subscriptions: { get(id: string): Promise<Subscription> };

// Customer clicked "Cancel" in account settings
await cancelAtPeriodEnd(sub, store);

// Fraud team blocks an account
await cancelImmediately(sub, { gateway, store, now: new Date() });
```

**Paso 3: un llamador con un valor calculado.** La consola de soporte tiene una casilla, «Cancelar de inmediato y reembolsar». Ahí la bandera de verdad son datos que vienen de una persona. Deja que la frontera haga la elección de forma explícita:

```typescript
async function handleSupportCancel(request: { subscriptionId: string; immediate: boolean }): Promise<Subscription> {
  const sub = await subscriptions.get(request.subscriptionId);
  return request.immediate
    ? cancelImmediately(sub, { gateway, store, now: new Date() })
    : cancelAtPeriodEnd(sub, store);
}
```

La condicional no desapareció, y no debería: la decisión es real. Se movió al único lugar que tiene una razón para tomarla, junto a la entrada de la persona usuaria, en lugar de esconderse dentro de la lógica de facturación donde cada llamador paga por ella.

**Paso 4.** Sin llamadores restantes, borra `cancelSubscription`. La matemática del prorrateo ahora es una [Función pura](../función-pura/) que puedes probar solo con fechas.

### ¿Y un objeto de opciones?

Una corrección a medias común es reemplazar el booleano posicional con una propiedad con nombre: `cancelSubscription(sub, { immediate: true })`. Eso resuelve el problema de legibilidad en la llamada, y para una elección de verdad dirigida por datos, o para muchas opciones independientes que ajustan un solo comportamiento (`{ includeArchived: true, limit: 50 }`), es un buen diseño. No corrige el problema estructural cuando la opción elige entre dos algoritmos distintos. La función sigue conteniendo los dos, sigue necesitando los dos conjuntos de dependencias, y sigue haciendo inútil «buscar todas las referencias». Usa opciones con nombre para la configuración; usa funciones separadas para comportamientos separados.

## Cuándo usarlo

- **Cuando los llamadores pasan un literal `true`, `false` o un valor de enum.** Ese literal es una elección en tiempo de diseño, y un nombre de función la expresa mejor.
- **Cuando el cuerpo de la función se divide en ramas separadas según la bandera.** Dos comportamientos en una función es la estructura que esta refactorización deshace.
- **Cuando las ramas necesitan dependencias o parámetros distintos.** Dividir deja que cada función pida exactamente lo que usa.
- **Cuando hay varias banderas.** Cada booleano extra duplica los caminos. Las funciones explícitas para las combinaciones que de verdad se usan reducen la superficie a lo que los llamadores necesitan.
- **Cuando estás diseñando una API pública nueva.** Es mucho más barato evitar una bandera en una interfaz publicada que quitarla después.

## Cuándo no usarlo

- **Cuando en la mayoría de las llamadas el valor viene de datos.** Si casi cada llamador pasa una variable que viene de la entrada de una persona usuaria o de la configuración, un despachador tiene que existir en algún sitio. Conserva el parámetro, idealmente como una opción con nombre o un enum descriptivo en lugar de un booleano a secas.
- **Cuando la bandera ajusta un valor en lugar de elegir un camino.** `formatPrice(cents, { showCurrency: true })` cambia un detalle del mismo algoritmo. Eso es configuración; la refactorización relevante es [Parametrizar función](../parametrizar-función/), en la otra dirección.
- **Cuando de verdad se usan todas las combinaciones.** Tres opciones independientes usadas en las ocho combinaciones necesitarían ocho funciones. Ahí son más claras las opciones con nombre en una sola función.
- **Cuando es un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) en tiempo de ejecución.** Un interruptor que se lee de la configuración para cambiar entre el código antiguo y el nuevo está pensado para ser temporal y dirigido por datos. Quita el interruptor y el camino antiguo cuando termine el despliegue, en lugar de dividir en funciones permanentes.
- **Cuando la función es una API publicada que no puedes cambiar.** Añade las funciones explícitas junto a ella, marca como obsoleta la versión con bandera y migra a los llamadores con el tiempo.

## Refactorización inversa

No hay una inversa con nombre en la segunda edición de Fowler. La dirección opuesta, fusionar varias funciones en una con un parámetro, es [Parametrizar función](../parametrizar-función/), y es el movimiento correcto cuando las funciones comparten un algoritmo y solo difieren en datos. En la primera edición, Parameterize Method y Replace Parameter with Explicit Methods estaban una junto a la otra como contrapartes. Si alguna vez te descubres queriendo fusionar funciones explícitas de vuelta detrás de un booleano, revisa primero si los cuerpos de verdad son iguales; si se ramifican, mantenlos separados.

## Patrones relacionados

- [Argumento bandera](../argumento-bandera/): el olor de código que quita esta refactorización.
- [Parametrizar función](../parametrizar-función/): el movimiento opuesto, para los parámetros que cargan datos en lugar de elegir un comportamiento.
- [Descomponer condicional](../descomponer-condicional/): el primer paso mecánico cuando la función despacha según la bandera al inicio.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): recorta después los parámetros de cada función explícita.
- [Separar consulta de modificador](../separar-consulta-de-modificador/): otra refactorización de APIs que divide una función en dos con propósitos más claros.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): una bandera en tiempo de ejecución con otro propósito y otro ciclo de vida, que no es candidata para esta refactorización.
- [Explosión combinatoria](../explosión-combinatoria/): en lo que se convierten varias banderas en una sola función.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 11, «Refactoring APIs», presenta Remove Flag Argument. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Remove Flag Argument», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/removeFlagArgument.html>
- Martin Fowler, «FlagArgument», martinfowler.com, 2011. El ensayo corto detrás de la refactorización, incluida la distinción entre banderas literales y banderas dirigidas por datos. <https://martinfowler.com/bliki/FlagArgument.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición, Addison-Wesley, 1999. La entrada Replace Parameter with Explicit Methods.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. El capítulo 3, «Functions», argumenta en contra de los argumentos bandera porque anuncian que una función hace más de una cosa.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 7, «High-Quality Routines», sobre los parámetros de las rutinas y la cohesión.
- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. Para el caso de las banderas en tiempo de ejecución, que es otro asunto. <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, «Boolean data type». <https://en.wikipedia.org/wiki/Boolean_data_type>
