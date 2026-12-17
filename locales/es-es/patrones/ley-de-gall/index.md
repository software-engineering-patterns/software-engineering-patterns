---
title: Ley de Gall
slug: ley-de-gall
category: principles
kind: principle
summary: Un sistema complejo que funciona siempre ha crecido a partir de un sistema simple que funcionaba, así que empieza con algo pequeño que corra y hazlo evolucionar.
aliases:
  - Ley de sistemas de Gall
  - Gall's Law
  - Gall's Law of Systems
tags:
  - systems-thinking
  - incremental-development
  - architecture
  - simplicity
related:
  - esqueleto-ambulante
  - mantenlo-simple
  - peor-es-mejor
  - reescritura-total
  - efecto-del-segundo-sistema
  - aplicación-higuera-estranguladora
  - gran-diseño-por-adelantado
  - no-vas-a-necesitarlo
---
# Ley de Gall

## Resumen

La Ley de Gall observa que los sistemas complejos que funcionan se cultivan, no se diseñan completos. No puedes especificar un sistema grande en papel, construirlo todo de una vez y esperar que funcione; y cuando un sistema así falla, normalmente tampoco puedes parcharlo hasta que funcione. Lo que sí puedes hacer es construir un sistema pequeño que funcione de punta a punta, y luego agregarle cosas un paso funcional a la vez.

## Enunciado

John Gall escribió, en *Systemantics*:

> Invariablemente se encuentra que un sistema complejo que funciona evolucionó a partir de un sistema simple que funcionaba. Un sistema complejo diseñado desde cero nunca funciona y no se puede parchar para que funcione. Tienes que volver a empezar con un sistema simple que funcione.

El pasaje hace tres afirmaciones. Los sistemas complejos que funcionan tienen una historia en la que fueron sistemas más simples que funcionaban. Los sistemas complejos diseñados desde cero fallan. Y los sistemas complejos que fallaron no se reparan con más diseño; vuelves a algo simple que funcione.

## Origen

John Gall (1925 a 2014) fue un pediatra estadounidense de la Universidad de Michigan que, como pasatiempo, coleccionaba ejemplos de cómo se portan mal los [sistemas](https://en.wikipedia.org/wiki/Systems_theory) hechos por humanos. Los publicó como un tratado en tono de broma, *General Systemantics: An Essay on How Systems Work, and Especially How They Fail*, autopublicado por primera vez en 1975 y reeditado en 1977 por Quadrangle/The New York Times Book Company como *Systemantics: How Systems Work and Especially How They Fail*. Las ediciones posteriores aparecieron como *Systemantics: The Underground Text of Systems Lore* (1986) y *The Systems Bible* (2002).

Gall escribía sobre gobiernos, ferrocarriles y burocracias tanto como sobre ordenadores, y no llamó «ley» al pasaje. Quienes diseñaban software lo adoptaron: Ken Orr lo citó en 1981, y Grady Booch lo citó en sus libros de diseño orientado a objetos desde 1991, lo que lo extendió por la comunidad del software. La cita a menudo se usa sin su contexto; en el libro la precede la advertencia de que un sistema simple puede funcionar o no. La simplicidad es necesaria, no suficiente.

## Explicación

¿Por qué un sistema diseñado desde cero nunca funcionaría? El argumento más amplio de Gall es que los [sistemas complejos](https://en.wikipedia.org/wiki/Complex_system) se comportan de formas que quienes los diseñan no pueden predecir. Los componentes interactúan, aparecen ciclos de retroalimentación y el sistema desarrolla metas propias. Un diseño en papel captura el modelo que quien diseña tiene del sistema, y cuanto más grande es el sistema, más se aleja la cosa real de ese modelo. Cada interacción que no anticipaste es una falla que encontrarás solo cuando todo esté ensamblado, toda a la vez, sin una base funcional con la cual comparar.

Un sistema simple que funciona te da tres cosas que un gran diseño no puede darte:

- **Una base.** Cuando agregas una cosa y el sistema se rompe, sabes qué lo rompió.
- **Retroalimentación de la realidad.** Las personas usuarias, la carga, los datos y la operación te enseñan cuáles de tus suposiciones estaban mal mientras todavía es barato cambiarlas.
- **Algo a qué devolver.** Si una extensión falla, la quitas y todavía tienes un sistema que funciona.

Por eso la ley resuena con el [desarrollo iterativo e incremental](https://en.wikipedia.org/wiki/Iterative_and_incremental_development), con los métodos ágiles y con el consejo de Fred Brooks en «No Silver Bullet» de cultivar el software en lugar de construirlo. También explica por qué las [Reescrituras totales](../reescritura-total/) fallan tan a menudo: una reescritura es un sistema complejo diseñado desde cero, construido en paralelo con uno que funciona y que se supone que va a reemplazar, y no recibe retroalimentación de la realidad hasta el día del cambio.

La Ley de Gall se relaciona con varias otras entradas de este catálogo, y ayuda tener claras las diferencias:

- [Mantenlo simple](../mantenlo-simple/) trata del diseño de cualquier pieza dada: prefiere la solución más simple que funcione. La Ley de Gall trata de la *historia* de un sistema: a la complejidad hay que llegar por evolución desde una simplicidad que funciona.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/) dice que no construyas funcionalidades antes de necesitarlas. La Ley de Gall da una razón más profunda: incluso las funcionalidades que sí necesitarás deberían llegar una a la vez sobre algo que funciona.
- [Peor es mejor](../peor-es-mejor/) sostiene que un sistema simple e incompleto que se publica tiende a ganarle a uno completo y correcto que no se publica. Es una afirmación sobre la adopción; la Ley de Gall es una afirmación sobre si el sistema complejo funciona en absoluto.
- El [Efecto del segundo sistema](../efecto-del-segundo-sistema/) describe a quienes, después de un sistema simple exitoso, sobrecargan a su sucesor con todo lo que se guardaron. Es una forma común de violar la Ley de Gall.
- El [Esqueleto ambulante](../esqueleto-ambulante/) es una práctica que la aplica: construye primero la rebanada de punta a punta más delgada que corra en producción.

## Ejemplo

Un minorista quiere una plataforma nueva de preparación de pedidos de pedidos. El primer diseño en el pizarrón tiene un bus de eventos, un servicio de pedidos, un servicio de inventario, un servicio de pagos, un orquestador de sagas, un servicio de notificaciones y un data lake, todo para lanzarse junto en nueve meses. La Ley de Gall sugiere una primera publicación distinta: un solo desplegable que toma un pedido, lo cobra y lo registra, corriendo en producción con pedidos reales de una sola tienda. Todo lo demás se agrega un paso funcional a la vez.

La primera versión es una canalización corta de pasos. Es deliberadamente simple, pero tiene una costura: cada paso es una función con nombre y una compensación, para que los pasos posteriores se puedan agregar y quitar de forma independiente.

```typescript
interface Order { id: string; customerId: string; lines: { sku: string; quantity: number; unitPriceMinor: number }[] }

interface FulfillmentContext {
  order: Order;
  paymentReference?: string;
  reservationId?: string;
}

interface Step {
  name: string;
  run(ctx: FulfillmentContext): Promise<void>;
  compensate?(ctx: FulfillmentContext): Promise<void>;
}

export class FulfillmentPipeline {
  constructor(private readonly steps: readonly Step[], private readonly log: (msg: string) => void = console.log) {}

  async fulfill(order: Order): Promise<FulfillmentContext> {
    const ctx: FulfillmentContext = { order };
    const done: Step[] = [];
    for (const step of this.steps) {
      try {
        await step.run(ctx);
        done.push(step);
        this.log(`order ${order.id}: ${step.name} ok`);
      } catch (error) {
        this.log(`order ${order.id}: ${step.name} failed, compensating ${done.length} steps`);
        for (const finished of done.reverse()) await finished.compensate?.(ctx);
        throw error;
      }
    }
    return ctx;
  }
}

// Version 1: three steps, one database, one payment provider.
declare const db: { insertOrder(order: Order, paymentRef: string): Promise<void> };
declare const payments: {
  charge(orderId: string, amountMinor: number): Promise<string>;
  refund(reference: string): Promise<void>;
};
declare const mailer: { sendConfirmation(customerId: string, orderId: string): Promise<void> };

const total = (o: Order) => o.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceMinor, 0);

const charge: Step = {
  name: "charge",
  run: async (ctx) => { ctx.paymentReference = await payments.charge(ctx.order.id, total(ctx.order)); },
  compensate: async (ctx) => { if (ctx.paymentReference) await payments.refund(ctx.paymentReference); },
};

const record: Step = {
  name: "record",
  run: async (ctx) => db.insertOrder(ctx.order, ctx.paymentReference!),
};

const confirm: Step = {
  name: "confirm",
  run: async (ctx) => mailer.sendConfirmation(ctx.order.customerId, ctx.order.id),
};

export const fulfillmentV1 = new FulfillmentPipeline([charge, record, confirm]);
```

La versión 1 sale a producción para una tienda. En dos semanas revela algo que el diseño del pizarrón tenía mal: hay sobreventa porque los conteos de existencias de las tiendas van horas atrasados, así que una reservación debe ocurrir *antes* del cobro, no después como suponía el diseño original. El equipo agrega exactamente un paso, detrás de un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/), y lo observa en producción.

```typescript
declare const inventory: {
  reserve(lines: Order["lines"]): Promise<string>;
  release(reservationId: string): Promise<void>;
};
declare const flags: { isEnabled(flag: string, storeId: string): boolean };

const reserveStock: Step = {
  name: "reserve-stock",
  run: async (ctx) => { ctx.reservationId = await inventory.reserve(ctx.order.lines); },
  compensate: async (ctx) => { if (ctx.reservationId) await inventory.release(ctx.reservationId); },
};

export function pipelineFor(storeId: string): FulfillmentPipeline {
  const steps = flags.isEnabled("reserve-before-charge", storeId)
    ? [reserveStock, charge, record, confirm]
    : [charge, record, confirm];
  return new FulfillmentPipeline(steps);
}
```

Cada cambio posterior sigue el mismo ritmo. Cuando crece el tráfico de reservaciones, `inventory` se muda a su propio servicio detrás de la misma interfaz. Cuando los correos de confirmación empiezan a ralentizar el pago, el paso `confirm` publica un mensaje en lugar de enviar el correo en línea, y aparece una cola. Un año después el sistema tiene varios servicios y un bus de eventos, muy parecido al pizarrón original, salvo que cada pieza se agregó a un sistema que ya funcionaba, el orden de los pasos refleja lo que enseñó la producción y dos de los servicios planeados resultaron innecesarios.

## Cuándo usarlo

- Al empezar un producto o una plataforma nuevos, sobre todo cuando los requisitos son inciertos o el dominio es nuevo para el equipo.
- Al reemplazar un sistema heredado, donde la tentación es diseñar por adelantado el reemplazo completo.
- Al planear una migración a una arquitectura distribuida, como los microservicios, desde un monolito que funciona.
- Al revisar una propuesta de arquitectura que exige terminar muchos componentes nuevos antes de que algo pueda correr.
- Al rescatar un proyecto fallido o estancado: encuentra la parte más pequeña que se pueda hacer funcionar y empieza desde ahí.

## Cuándo no usarlo

- Como argumento contra todo diseño por adelantado. Algunas decisiones (la propiedad de los datos, el modelo de seguridad, las restricciones regulatorias) son caras de cambiar y merecen reflexión antes de la primera línea de código.
- En los sistemas que no se pueden desplegar de forma incremental, como algunos dispositivos embebidos, aeroespaciales o médicos, donde es imposible un despliegue escalonado a personas usuarias reales. Usa simulación, prototipos y métodos formales para obtener la retroalimentación.
- Cuando construyes un sistema bien entendido por segunda o tercera vez y existe un diseño conocido y probado. Reutilizar un diseño que funciona es en sí evolucionar a partir de algo que funcionaba.
- Como pretexto para publicar algo que no funciona. La ley exige un sistema simple que *funcione*; un producto mínimo roto te enseña muy poco.

## Cómo aplicar el principio

1. **Encuentra la rebanada de punta a punta más pequeña que entregue valor real.** Una tienda, un tipo de producto, un método de pago. Debe correr en un entorno parecido a producción, no solo en un portátil.
2. **Ponla pronto frente a la realidad.** Personas usuarias reales, datos reales, operación real. La retroalimentación de producción es justamente el punto.
3. **Agrega una cosa a la vez y mantén el sistema funcionando después de cada una.** Usa interruptores de funcionalidades, despliegues pequeños y reversiones rápidas para que cada incremento se pueda juzgar por sí solo.
4. **Deja costuras, no frameworks.** Una interfaz clara entre pasos o módulos abarata la extracción posterior. Un framework especulativo para una extensibilidad que todavía no has necesitado es la complejidad contra la que advierte Gall.
5. **Al reemplazar un sistema, haz crecer el nuevo alrededor del viejo.** La [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/) te permite mover el comportamiento pieza por pieza mientras el conjunto sigue funcionando.
6. **Cuando un incremento falla gravemente, retíralo.** Devuelve al último estado funcional en lugar de apilar correcciones sobre uno roto.

## Mal uso y límites

La Ley de Gall es una observación empírica formulada como un absoluto. «Nunca» e «invariablemente» son retóricos; algunos sistemas grandes diseñados con cuidado por adelantado sí funcionan, sobre todo cuando quienes los diseñaron ya habían construido sistemas similares. Léela como una creencia previa fuerte, no como un teorema.

También es fácil usar la ley para justificar el desorden acumulado. Un sistema que creció un paso a la vez sin que nadie diera un paso atrás para reestructurarlo se convierte en una [Gran bola de lodo](../gran-bola-de-lodo/). La evolución necesita refactorización a su lado: cada paso debería dejar la estructura en condiciones para el siguiente.

La ley no dice qué tan pequeño debería ser «simple» ni qué tan rápido crecer. Un esqueleto ambulante que tarda seis meses en construirse no es simple. Al revés, una rebanada tan delgada que no ejercita ninguna de las partes difíciles (el volumen de datos, las integraciones, el manejo de fallas) da una confianza falsa.

Por último, el consejo de «volver a empezar con un sistema simple que funcione» no es una licencia para una [Reescritura total](../reescritura-total/). Volver a empezar, en el sentido de Gall, significa volver a algo pequeño que corra y crecer de nuevo, lo que en la práctica a menudo significa recortar un núcleo funcional del sistema existente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada etapa es un sistema que funciona y que entrega valor y retroalimentación | Las primeras versiones se ven decepcionantes junto al diseño planeado |
| Las fallas se limitan al incremento más reciente | Sin refactorización deliberada, el crecimiento incremental deriva en una gran bola de lodo |
| Saca a la luz las suposiciones equivocadas mientras son baratas de corregir | Algunas decisiones de arquitectura son caras de revertir una vez tomadas a la ligera |
| Evita construir componentes que resultan innecesarios | Requiere infraestructura para despliegues frecuentes y seguros |
| Mantiene disponible en todo momento un estado al cual devolver | Es difícil de venderles a las partes interesadas que esperan un plan y una fecha completos |

La tensión central está entre la previsión y la retroalimentación. Un diseño completo promete que cada parte encajará, pero su promesa no se pone a prueba hasta el final. El crecimiento incremental te da evidencia constante, pero cada paso se da con una vista limitada de hacia dónde va el sistema. La Ley de Gall se pone firmemente del lado de la retroalimentación para los sistemas complejos, y la respuesta práctica es hacer apenas el diseño suficiente para elegir buenas costuras y luego dejar que el sistema que funciona te diga qué construir después.

## Patrones relacionados

- [Esqueleto ambulante](../esqueleto-ambulante/): una práctica concreta para construir el primer sistema simple que funciona.
- [Mantenlo simple](../mantenlo-simple/): la simplicidad en cada decisión de diseño; la Ley de Gall trata de cómo debería alcanzarse la complejidad de un sistema.
- [Peor es mejor](../peor-es-mejor/): los sistemas simples que se publican tienden a ganar; un argumento relacionado sobre la adopción.
- [Reescritura total](../reescritura-total/): el antipatrón de diseñar desde cero un reemplazo completo.
- [Efecto del segundo sistema](../efecto-del-segundo-sistema/): sobrecargar a un sistema sucesor, una forma común de romper la ley.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): reemplaza un sistema de forma incremental mientras sigue funcionando.
- [Gran diseño por adelantado](../gran-diseño-por-adelantado/): el antipatrón de especificarlo todo antes de construir nada.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): pospone las funcionalidades hasta que se necesitan, para que la complejidad llegue un paso a la vez.

## Referencias y lecturas adicionales

- John Gall, *Systemantics: How Systems Work and Especially How They Fail*, Quadrangle/The New York Times Book Company, 1977. Autopublicado por primera vez en 1975 como *General Systemantics*.
- John Gall, *The Systems Bible: The Beginner's Guide to Systems Large and Small*, General Systemantics Press, 2002. La tercera edición de *Systemantics*.
- Grady Booch, Robert A. Maksimchuk, Michael W. Engle, Bobbi J. Young, Jim Conallen y Kelli A. Houston, *Object-Oriented Analysis and Design with Applications*, 3.ª edición, Addison-Wesley, 2007.
- Frederick P. Brooks Jr., «No Silver Bullet: Essence and Accidents of Software Engineering», *Computer*, 20(4), 1987. Reimpreso en *The Mythical Man-Month*, edición de aniversario, Addison-Wesley, 1995.
- Martin Fowler, «MonolithFirst», martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Martin Fowler, «Strangler Fig Application», martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Alistair Cockburn, *Crystal Clear: A Human-Powered Methodology for Small Teams*, Addison-Wesley, 2004. Describe el Walking Skeleton.
- Wikipedia, «Systemantics». <https://en.wikipedia.org/wiki/Systemantics>
- Wikipedia, «John Gall (author)». <https://en.wikipedia.org/wiki/John_Gall_(author)>
