---
title: No vas a necesitarlo
slug: no-vas-a-necesitarlo
category: principles
kind: principle
summary: No construyas una capacidad hasta que la pida un requisito real y actual, porque las funcionalidades presuntas cuestan esfuerzo ahora, retrasan el valor real y cargan cada cambio posterior.
aliases:
  - YAGNI
  - You Aren't Gonna Need It
  - You Ain't Gonna Need It
  - You Aren't Going to Need It
tags:
  - extreme-programming
  - agile
  - evolutionary-design
  - simplicity
related:
  - mantenlo-simple
  - regla-de-tres
  - generalidad-especulativa
  - chapado-en-oro
  - ley-de-gall
  - principio-abierto-cerrado
  - esqueleto-ambulante
  - rama-por-abstracción
---
# No vas a necesitarlo

## Resumen

No vas a necesitarlo (YAGNI, por sus siglas en inglés) te dice que construyas solo lo que necesita el requisito actual, y que aplaces cada capacidad que solo esperas necesitar. Martin Fowler llama a esas capacidades anticipadas «funcionalidades presuntas». A menudo están equivocadas, e incluso cuando aciertan, construirlas pronto te cuesta tiempo que podrías haber dedicado a entregar algo real, más código extra que debes mantener mientras esperas. YAGNI funciona solo junto con prácticas que mantienen el código fácil de cambiar: pruebas automatizadas, refactorización e integración continua.

## Enunciado

Ron Jeffries, uno de los fundadores de [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) (XP), dio el enunciado canónico en su artículo de 1998 «You're NOT gonna need it!»:

> Implementa siempre las cosas cuando de verdad las necesites, nunca cuando solo prevés que las necesitarás.

El principio apunta a las capacidades: funcionalidades, opciones, puntos de extensión y generalidad construidos para un futuro que no ha llegado. No te dice que te saltes el trabajo que hace el código más fácil de cambiar. Fowler traza esta línea de forma explícita en su ensayo de 2015: YAGNI argumenta contra construir funcionalidades presuntas, y a favor de mantener el código lo bastante limpio para que agregarlas después sea barato.

## Origen

[YAGNI](https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it) surgió del proyecto Chrysler Comprehensive Compensation (C3) a finales de los noventa, donde tomó forma XP. Según Fowler, la frase vino de conversaciones entre Kent Beck y Chet Hendrickson: Hendrickson le llevaba a Beck una serie de capacidades que el sistema «pronto necesitaría», y Beck respondía a cada una con «you aren't going to need it» («no lo vas a necesitar»).

*Extreme Programming Explained* (1999) de Beck incorporó la idea a la práctica del Diseño simple y al lema «haz lo más simple que pudiera funcionar». La segunda edición (2004) lo replanteó como diseño incremental. El artículo de Jeffries popularizó el acrónimo, y el wiki del Portland Pattern Repository (el wiki original, c2.com) reunió años de discusión sobre él.

El principio fue una reacción deliberada contra el consejo dominante de la época, que decía que los cambios se vuelven exponencialmente más caros conforme avanza un proyecto y que, por lo tanto, debías anticipar todo lo posible por adelantado. La contrapropuesta de XP fue que los equipos disciplinados con buenas pruebas pueden mantener bajo el coste del cambio, lo que hace que aplazar las decisiones sea la mejor apuesta.

## Explicación

El ensayo de Fowler divide el coste de una funcionalidad presunta en cuatro partes, que vale la pena aprender por su nombre:

- **Coste de construcción.** El esfuerzo de analizar, programar y probar la funcionalidad. Si la funcionalidad resulta innecesaria, esto se desperdicia por completo. Fowler cita una investigación de Ron Kohavi y colegas en Microsoft que sugiere que solo alrededor de un tercio de las funcionalidades cuidadosamente planeadas mejoraron las métricas que se diseñaron para mejorar.
- **Coste del retraso.** Incluso cuando la funcionalidad al final se necesita, el tiempo dedicado a ella no se dedicó a algo que se necesita ahora. Los ingresos o el aprendizaje de la funcionalidad real llegan después.
- **Coste de cargarla.** El código presunto hace más difícil cada otro cambio mientras tanto. Hay que leerlo, compilarlo, probarlo y rodearlo.
- **Coste de reparación.** Cuando por fin llega la necesidad, normalmente la entiendes mejor que cuando adivinaste, y el diseño temprano tiene que rehacerse para que coincida.

En conjunto, construir pronto solo gana cuando estás seguro de que la funcionalidad se necesita, seguro de que la entiendes y seguro de que será mucho más caro agregarla después. Con buenas pruebas y el hábito de refactorizar, esa última condición es más rara de lo que parece.

YAGNI es una regla de decisión, no un estado de ánimo. Cuando te descubras diciendo «vamos a necesitar...», detente y hazte tres preguntas. ¿Hay un requisito actual y concreto? Si no, ¿cuánto costaría agregar esto después? ¿Y cuánto cuesta cargarlo hasta entonces? Normalmente la respuesta honesta es que el coste posterior es modesto y el coste de cargarlo es real.

## Ejemplo

Un servicio de suscripciones necesita enviar un correo a los clientes cuando falla un pago. Quien lo desarrolla, anticipando SMS, notificaciones push, localización y un motor de plantillas, empieza con esto:

```typescript
// Presumptive: channels, priorities, locales, and pluggable templates, for one email.
interface NotificationChannel {
  readonly name: "email" | "sms" | "push" | "webhook";
  supports(locale: string): boolean;
  send(recipient: Recipient, message: RenderedMessage, priority: Priority): Promise<void>;
}

type Priority = "low" | "normal" | "high" | "critical";

interface TemplateEngine {
  render(templateId: string, locale: string, data: Record<string, unknown>): RenderedMessage;
}

interface Recipient {
  readonly customerId: string;
  readonly email?: string;
  readonly phone?: string;
  readonly deviceTokens?: readonly string[];
  readonly preferredChannels: readonly NotificationChannel["name"][];
  readonly locale: string;
}

interface RenderedMessage {
  readonly subject?: string;
  readonly body: string;
}
```

Ninguno de los otros canales existe. Hay un solo idioma. Aun así, cada llamador ahora debe construir un `Recipient` con campos opcionales, elegir una `Priority` que nada lee y pasar por un motor de plantillas que tiene una sola plantilla. Las pruebas deben rellenar interfaces cuyo comportamiento nunca se especificó.

Aquí está la versión YAGNI, que hace exactamente lo que se requiere:

```typescript
interface EmailSender {
  send(message: { to: string; subject: string; text: string }): Promise<void>;
}

interface FailedPayment {
  readonly customerEmail: string;
  readonly customerName: string;
  readonly amountCents: number;
  readonly currency: string;
  readonly retryDate: Date;
}

export class PaymentFailureNotifier {
  constructor(private readonly email: EmailSender) {}

  async notify(payment: FailedPayment): Promise<void> {
    const amount = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: payment.currency,
    }).format(payment.amountCents / 100);

    await this.email.send({
      to: payment.customerEmail,
      subject: "We couldn't process your payment",
      text:
        `Hi ${payment.customerName}, your payment of ${amount} failed. ` +
        `We'll try again on ${payment.retryDate.toDateString()}. ` +
        `You can update your card in your account settings.`,
    });
  }
}

// Usage
const notifier = new PaymentFailureNotifier({
  async send(message) {
    console.log(`to=${message.to} subject="${message.subject}"`);
  },
});

await notifier.notify({
  customerEmail: "ana@example.com",
  customerName: "Ana",
  amountCents: 19_00,
  currency: "USD",
  retryDate: new Date("2026-12-14"),
});
```

Fíjate en que YAGNI no prohibió una buena estructura. La interfaz `EmailSender` está ahí porque el notificador necesita un doble de prueba hoy, no por un futuro canal de SMS. Además, resulta que hace fácil el cambio futuro.

Seis meses después, producto pide SMS para los clientes que lo aceptaron. Ahora conoces el requisito real: solo SMS, con aceptación explícita, un límite de 160 caracteres y sin línea de asunto. El cambio es una pequeña refactorización:

```typescript
interface SmsSender {
  send(message: { to: string; text: string }): Promise<void>;
}

interface FailedPaymentWithContact extends FailedPayment {
  readonly smsOptInPhone?: string;
}

export class PaymentFailureNotifierV2 {
  constructor(
    private readonly email: EmailSender,
    private readonly sms: SmsSender,
  ) {}

  async notify(payment: FailedPaymentWithContact): Promise<void> {
    await new PaymentFailureNotifier(this.email).notify(payment);
    if (payment.smsOptInPhone) {
      await this.sms.send({
        to: payment.smsOptInPhone,
        text: "Your payment failed. Update your card in the app to keep your plan.",
      });
    }
  }
}
```

El requisito real de SMS no se parece en nada al `NotificationChannel` presunto: no hay prioridades, ni soporte de idioma por canal, ni orden de respaldo. Si el equipo hubiera construido primero el diseño general, habría pagado por construirlo, pagado por cargarlo seis meses y luego pagado otra vez por doblarlo a la forma que el negocio de verdad quería.

## Cuándo usarlo

- Cuando escuchas «probablemente vamos a necesitar...» o «ya que estamos aquí...» durante la planificación o la programación.
- Al agregar opciones de configuración, puntos de plugin o parámetros de tipo genéricos que ningún llamador actual usa.
- Cuando los requisitos de una funcionalidad son inciertos, están en disputa o dependen de la respuesta del mercado.
- En bases de código con buenas pruebas automatizadas y el hábito de refactorizar, donde agregar cosas después es barato.
- Cuando el equipo va atrasado en la entrega de funcionalidades que las personas usuarias han pedido.
- En código interno que te pertenece de punta a punta, donde cada llamador se puede actualizar en el mismo cambio.

## Cuándo no usarlo

- Para decisiones caras o imposibles de revertir: la forma de las API públicas, los formatos de transmisión, los esquemas de datos persistidos y los modelos de seguridad. Piensa con anticipación en estos.
- Para el trabajo que hace el código más fácil de cambiar: refactorización, pruebas, nombres claros y un desacoplamiento modesto. YAGNI nunca argumenta contra esto.
- Para requisitos conocidos, programados y cercanos con alta probabilidad de publicarse, cuando construirlos juntos es claramente más barato.
- Para las bases no funcionales que seguramente necesitarás, como los logs, la validación de entradas y la observabilidad básica.
- En una base de código sin pruebas ni disciplina de refactorización. Ahí, «agrégalo después» de verdad es caro, y la solución es restaurar las prácticas de apoyo, no construir de forma especulativa.

## Cómo aplicar el principio

- **Ata cada capacidad a una historia.** Si no puedes nombrar el requisito actual al que sirve una pieza de código, es candidata a borrarse.
- **Haz el experimento mental de la refactorización.** Imagina el cambio que harías después para agregar la funcionalidad. Fowler señala que esto normalmente muestra que agregarla después no es mucho más difícil.
- **Mantén baratas las costuras.** Las interfaces pequeñas en las fronteras reales (E/S, servicios de terceros) hacen fácil el cambio futuro sin especular sobre cuál será.
- **Espera al tercer caso.** La [Regla de tres](../regla-de-tres/) es YAGNI aplicado a la abstracción: un caso es concreto, dos son una coincidencia, tres muestran el patrón real.
- **Borra el código presunto que encuentres.** Los parámetros sin usar, los métodos que nunca se llaman y la configuración que siempre tiene su valor por defecto son coste de cargar sin retorno.
- **Publica rebanadas delgadas.** Un [Esqueleto ambulante](../esqueleto-ambulante/) entrega pronto una ruta de punta a punta y deja que los requisitos reales surjan del uso.

## Mal uso y límites

YAGNI es fácil de malinterpretar como «nunca diseñes». Los equipos que abandonan las prácticas de apoyo (pruebas, refactorización, integración) y se quedan solo con el eslogan terminan con código difícil de cambiar, y entonces cada requisito nuevo de verdad es caro. Eso es un mal uso del principio, no una consecuencia de él. Jeffries y Beck siempre presentaron YAGNI como una parte de un conjunto de prácticas.

También se aplica mal a los atributos de calidad. Saltarse la validación de entradas, el manejo de errores o las verificaciones de seguridad porque «no lo vamos a necesitar» confunde las funcionalidades con la corrección.

YAGNI tiene menos fuerza donde el cambio es costoso. Una vez que una app móvil publica un cliente de API, no puedes actualizar cada copia instalada. Una vez que una base de datos tiene mil millones de filas, un cambio de esquema es un proyecto. En esos lugares, una cantidad modesta de previsión (versionado, formatos extensibles, campos opcionales) es un seguro barato, y pensar en el [Principio abierto-cerrado](../principio-abierto-cerrado/) vale la pena. Aun así, YAGNI te empuja a agregar el gancho más pequeño que mantenga abiertas las opciones, no la funcionalidad especulativa completa.

Por último, YAGNI no significa ignorar lo que sabes. Si un contrato está firmado y el segundo cliente entra en producción el siguiente sprint, ese requisito es real.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Evita el esfuerzo desperdiciado en funcionalidades que nunca se publican | Algunos cambios posteriores cuestan más de lo que habría costado hacerlos por adelantado |
| Entrega valor real antes al dedicar el esfuerzo a las necesidades actuales | Depende de la disciplina de pruebas y refactorización para seguir siendo barato |
| Mantiene más pequeña la base de código, así que cada cambio es más fácil | Puede usarse como excusa para saltarse por completo la reflexión de diseño |
| Los diseños encajan con los requisitos reales, aprendidos del uso, en lugar de con suposiciones | Es difícil de aplicar a decisiones irreversibles como las API públicas y los formatos de datos |
| Reduce el coste de cargar las pruebas, las compilaciones y la incorporación de personas | Los interesados pueden percibir el aplazamiento como falta de planificación |

La tensión central está entre el coste del cambio después y el coste de la especulación ahora. YAGNI apuesta a que los equipos disciplinados pueden mantener bajo el coste del cambio posterior, así que la especulación rara vez vale la pena. Donde esa apuesta se sostiene (código interno, buenas pruebas, llamadores propios), aplaza sin miedo. Donde falla (interfaces publicadas, datos almacenados, procesos regulados), invierte en previsión, pero solo lo mínimo necesario para mantener abiertas tus opciones.

## Patrones relacionados

- [Mantenlo simple](../mantenlo-simple/): la preferencia más amplia por tener menos piezas móviles; YAGNI es su aplicación específica a las funcionalidades que nadie te ha pedido.
- [Regla de tres](../regla-de-tres/): espera evidencia repetida antes de abstraer.
- [Generalidad especulativa](../generalidad-especulativa/): el code smell que produce ignorar YAGNI.
- [Chapado en oro](../chapado-en-oro/): el antipatrón a nivel de proyecto de agregar funcionalidades y pulido que nadie pidió.
- [Ley de Gall](../ley-de-gall/): los sistemas complejos que funcionan evolucionan a partir de sistemas simples que funcionan.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): la presión opuesta de diseñar para la extensión; úsalo en puntos de variación estables y comprobados.
- [Esqueleto ambulante](../esqueleto-ambulante/): una rebanada delgada de punta a punta que deja que surjan los requisitos reales.
- [Rama por abstracción](../rama-por-abstracción/): una forma de introducir una capacidad nueva de manera incremental cuando de verdad se necesita.

## Referencias y lecturas adicionales

- Ron Jeffries, «You're NOT gonna need it!», ronjeffries.com, 1998. <https://ronjeffries.com/xprog/articles/practices/pracnotneed/>
- Martin Fowler, «Yagni», martinfowler.com, 2015. <https://martinfowler.com/bliki/Yagni.html>
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999.
- Kent Beck y Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004. <https://www.informit.com/store/extreme-programming-explained-embrace-change-9780321278654>
- Ron Jeffries, Ann Anderson y Chet Hendrickson, *Extreme Programming Installed*, Addison-Wesley, 2000.
- Martin Fowler, «Is Design Dead?», martinfowler.com, 2004. <https://martinfowler.com/articles/designDead.html>
- Martin Fowler, «Design Stamina Hypothesis», martinfowler.com, 2007. <https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Portland Pattern Repository, «You Arent Gonna Need It», wiki.c2.com. <https://wiki.c2.com/?YouArentGonnaNeedIt>
- Wikipedia, «You aren't gonna need it». <https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it>
