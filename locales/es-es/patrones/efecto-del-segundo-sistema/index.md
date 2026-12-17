---
title: Efecto del segundo sistema
slug: efecto-del-segundo-sistema
category: anti-patterns
kind: anti-pattern
summary: El sucesor de un sistema pequeño y exitoso se carga con cada idea que la primera versión pospuso, y se derrumba bajo su propia ambición.
aliases:
  - Síndrome del segundo sistema
  - Second-System Effect
  - Second-system syndrome
tags:
  - project-management
  - scope
  - rewrites
  - complexity
related:
  - chapado-en-oro
  - reescritura-total
  - no-vas-a-necesitarlo
  - efecto-de-plataforma-interna
  - gran-diseño-por-adelantado
  - ley-de-gall
  - peor-es-mejor
  - aplicación-higuera-estranguladora
---
# Efecto del segundo sistema

## Resumen

El efecto del segundo sistema es la tendencia de la continuación de un primer sistema austero y exitoso a convertirse en algo inflado, tardío y frágil. Los diseñadores de la versión uno se guardaron muchas ideas porque no estaban seguros o les faltaba tiempo. Cuando la versión uno funciona, se sienten confiados, y cada idea pospuesta entra a la versión dos de una vez, junto con una generalidad que nadie pidió. Fred Brooks le puso nombre en *[The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)* y llamó al segundo sistema «the most dangerous system a man ever designs» (el sistema más peligroso que alguien llega a diseñar).

## También conocido como

Síndrome del segundo sistema. También vas a oír que se le describe como «la trampa de la v2», «la gran reescritura» o simplemente «esta vez lo vamos a hacer bien». Se solapa con el [Chapado en oro](../chapado-en-oro/) y con la [Reescritura total](../reescritura-total/), pero es una historia específica: el peligro viene del éxito y del montón de buenas ideas que el éxito hace parecer asumibles.

## Síntomas

- **Una hoja de ruta que es una lista de deseos.** Esto es [crecimiento descontrolado de funcionalidades](https://en.wikipedia.org/wiki/Feature_creep) planificado por adelantado: el plan para la versión dos se lee como cada ticket de «después» de la versión uno, más cada funcionalidad que tiene un competidor, más un sistema de plugins.
- **Generalidad antes de la necesidad.** El diseño nuevo tiene un motor de reglas, un lenguaje de configuración o un modelo genérico de «entidad» donde el antiguo tenía tres tipos concretos. Nadie puede nombrar un segundo cliente para esa generalidad.
- **Refinamiento de técnicas que ya son obsoletas.** Brooks notó que los diseñadores pulían funcionalidades cuyas suposiciones de fondo habían cambiado. En términos modernos: una elaborada capa de caché para una carga de trabajo que ahora cabe en memoria.
- **Estimaciones confiadas.** El equipo estima la versión dos por analogía con la versión uno («construimos la primera en seis meses»), ignorando que el alcance se triplicó.
- **La versión uno está congelada.** Los clientes esperan el sistema nuevo mientras el antiguo solo recibe correcciones urgentes, así que la presión del negocio para entregar la versión dos crece cada mes.
- **El documento de arquitectura llega antes que el software funcionando.** Las revisiones de diseño debaten los puntos de extensión mientras nada funciona de extremo a extremo.

## Causas

- **El éxito engendra confianza.** El primer sistema se construyó con cuidado, por personas que sabían que no sabían mucho. Brooks observó que el arquitecto de un primer sistema es cauteloso; la segunda vez, la misma persona tiene un historial y un cajón lleno de ideas.
- **Aplazamientos acumulados.** Cada comentario de «eso lo hacemos bien en la v2» se convierte en un requisito. Cada uno era razonable de posponer y es razonable por sí solo, pero nadie le pone precio al total.
- **Resentimiento hacia los atajos del primer sistema.** El equipo sabe dónde es fea la versión uno y quiere arreglarlo todo, lo que empuja hacia una reescritura en lugar de una reparación incremental.
- **Ninguna restricción externa.** El primer sistema tenía una fecha límite, un equipo pequeño o hardware limitado. El segundo tiene presupuesto y buena voluntad, y nada obliga al equipo a decir que no.
- **La generalidad como sustituto de la calidad.** Los ingenieros a menudo tratan «más configurable» como «mejor diseñado», que es el instinto que [No vas a necesitarlo](../no-vas-a-necesitarlo/) existe para contrarrestar.

## Consecuencias

- **Se entrega tarde o nunca.** El alcance combinado es mucho mayor de lo que parece, y la integración de muchos subsistemas nuevos revela problemas que ninguno mostraba por separado.
- **Peor para las personas usuarias originales.** El sistema flexible a menudo es más lento y más difícil de usar para el caso común que la versión uno gestionaba bien.
- **Una plataforma interna.** Un sistema que intenta ser configurable para cada necesidad futura puede convertirse en una copia más débil del lenguaje o de la base de datos sobre la que se ejecuta, que es el [Efecto de plataforma interna](../efecto-de-plataforma-interna/).
- **Posición de mercado perdida.** Mientras el equipo reconstruye, el producto antiguo se estanca. El ensayo de Joel Spolsky «Things You Should Never Do, Part I» usa la reescritura del navegador de Netscape, que duró años, como historia de advertencia.
- **Daño a la moral.** Un proyecto largo sin publicaciones desgasta a los equipos y puede terminar en una [Marcha de la muerte](../marcha-de-la-muerte/).

## Ejemplo

Un equipo construyó un pequeño servicio de notificaciones: envía correos de pedidos a través de un proveedor. Funcionó, así que la versión dos se planificó como una «plataforma de notificaciones». Aquí está el núcleo del diseño que salió de las reuniones de planificación.

```typescript
// Version one: about 40 lines, in production for two years.
interface OrderConfirmed { orderId: string; customerEmail: string; totalCents: number }

export async function sendOrderConfirmation(
  event: OrderConfirmed,
  mailer: { send(to: string, subject: string, html: string): Promise<void> },
): Promise<void> {
  const total = (event.totalCents / 100).toFixed(2);
  await mailer.send(event.customerEmail, `Order ${event.orderId} confirmed`, `<p>Total: $${total}</p>`);
}

// Version two: "do it properly this time".
type ChannelKind = "email" | "sms" | "push" | "webhook" | "slack" | "fax";

interface ChannelPlugin<TConfig = unknown> {
  kind: ChannelKind;
  configure(config: TConfig): void;
  deliver(recipient: Recipient, rendered: RenderedMessage): Promise<DeliveryReceipt>;
}

interface Rule {
  id: string;
  when: string; // expression in our own mini-language, e.g. "event.totalCents > 10000 && user.locale == 'fr'"
  then: { template: string; channels: ChannelKind[]; delayMs?: number; escalateAfterMs?: number }[];
}

interface Recipient { id: string; addresses: Partial<Record<ChannelKind, string>>; locale: string; quietHours?: [number, number] }
interface RenderedMessage { subject?: string; body: string; attachments?: Uint8Array[] }
interface DeliveryReceipt { channel: ChannelKind; providerId: string; acceptedAt: Date }

export class NotificationPlatform {
  private readonly plugins = new Map<ChannelKind, ChannelPlugin>();
  private readonly rules: Rule[] = [];

  registerPlugin(plugin: ChannelPlugin): void { this.plugins.set(plugin.kind, plugin); }
  loadRules(source: string): void { this.rules.push(...parseRuleDsl(source)); }

  async publish(eventType: string, payload: Record<string, unknown>, recipient: Recipient): Promise<DeliveryReceipt[]> {
    const receipts: DeliveryReceipt[] = [];
    for (const rule of this.rules.filter((r) => evaluate(r.when, { event: payload, user: recipient }))) {
      for (const step of rule.then) {
        const rendered = await renderTemplate(step.template, recipient.locale, payload);
        for (const kind of step.channels) {
          const plugin = this.plugins.get(kind);
          if (!plugin) throw new Error(`No plugin for ${kind}`);
          receipts.push(await plugin.deliver(recipient, rendered));
        }
      }
    }
    return receipts;
  }
}

declare function parseRuleDsl(source: string): Rule[];
declare function evaluate(expression: string, scope: Record<string, unknown>): boolean;
declare function renderTemplate(name: string, locale: string, data: Record<string, unknown>): Promise<RenderedMessage>;
```

Cada pieza suena sensata. Juntas añaden un lenguaje de reglas con su propio analizador y evaluador, plantillas localizadas, horas de silencio, escalado, seis canales y un ciclo de vida de plugins. El único requisito nuevo concreto del ticket original era «enviar un SMS cuando se envíe un pedido». Ocho meses después, la plataforma todavía no tiene tráfico de producción, `evaluate` tiene una revisión de seguridad abierta porque interpreta expresiones que aportan las personas usuarias, y la versión uno sigue enviando todos los correos.

## Solución refactorizada

La cura es tratar la versión dos como una serie de pasos pequeños del tamaño de una versión uno, cada uno justificado por una necesidad real de las personas usuarias, y mantener el sistema que funciona en producción mientras lo cambias.

1. **Ponle precio a la lista de deseos.** Escribe cada idea pospuesta y asóciale una persona usuaria con nombre y un resultado medible. Las ideas que no tienen ninguno de los dos van a un aparcamiento, no al plan.
2. **Haz crecer el sistema existente.** Añade la única capacidad nueva que tiene un cliente, detrás de la abstracción más pequeña que cubra los casos de hoy. Siguiendo la [Ley de Gall](../ley-de-gall/), un sistema complejo que funciona evolucionó a partir de un sistema simple que funcionaba.
3. **Reemplaza las partes de forma incremental.** Si el diseño antiguo de verdad no se puede estirar, enruta una porción del tráfico a código nuevo con una [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/) en lugar de una transición de golpe.
4. **Generaliza en el tercer caso.** Introduce una interfaz de plugins una vez que tengas tres implementaciones concretas que entiendas, no antes.

```typescript
// The actual requirement: shipping notifications by SMS, plus the existing email.
interface Customer { email: string; phone?: string; smsOptIn: boolean }
interface OrderShipped { orderId: string; trackingUrl: string; customer: Customer }

interface Channel {
  send(to: string, text: string): Promise<void>;
}

export class ShippingNotifier {
  constructor(
    private readonly email: Channel,
    private readonly sms: Channel,
  ) {}

  async notify(event: OrderShipped): Promise<void> {
    const text = `Order ${event.orderId} has shipped. Track it at ${event.trackingUrl}`;
    await this.email.send(event.customer.email, text);
    if (event.customer.smsOptIn && event.customer.phone) {
      await this.sms.send(event.customer.phone, text);
    }
  }
}

// Usage with real adapters wired at startup.
const notifier = new ShippingNotifier(
  { send: async (to, text) => console.log(`email to ${to}: ${text}`) },
  { send: async (to, text) => console.log(`sms to ${to}: ${text}`) },
);
await notifier.notify({
  orderId: "A-1042",
  trackingUrl: "https://track.example.com/A-1042",
  customer: { email: "pat@example.com", phone: "+15555550123", smsOptIn: true },
});
```

Esto se entrega en días. Introduce una pequeña interfaz `Channel` porque ahora hay dos canales, y nada más. Cuando las notificaciones push lleguen como requisito real, vas a tener tres ejemplos a partir de los cuales diseñar una mejor abstracción, y el coste de extender este código seguirá siendo bajo. Si alguna vez se justifica un motor de reglas, se justificará con evidencia de producción y no con una reunión de planificación.

El propio consejo de Brooks era sobre la disciplina más que sobre la técnica: el arquitecto debe estar consciente del peligro, asignarle a cada función un valor en memoria y en tiempo, y resistirse a las funcionalidades que cuestan más de lo que aportan. Un jefe de proyecto puede ayudar insistiendo en un arquitecto que haya construido antes al menos dos sistemas, y preguntando «¿quién necesita esto, y qué perdemos si espera?» para cada elemento.

## Cuándo usarlo

Rara vez hay una buena razón para repetir el efecto, pero un segundo sistema deliberadamente ambicioso puede ser la decisión correcta cuando:

- **Las suposiciones centrales del primer sistema ahora están mal**, por ejemplo un diseño de un solo inquilino que debe pasar a ser multiinquilino por razones regulatorias, y no existe un camino incremental. Incluso entonces, limita el alcance a lo que requiere la suposición nueva.
- **Estás construyendo un prototipo de investigación** donde explorar un espacio de diseño grande es el objetivo y nadie depende de que se entregue.
- **El primer sistema era desechable por diseño.** Brooks también aconsejó «plan to throw one away» (planifica desechar uno); si la versión uno fue explícitamente un prototipo de aprendizaje, una segunda construcción más completa es el plan, no una trampa. Mantenla acotada por las lecciones, no por la lista de deseos.

## Cuándo no usarlo

- **Cuando el sistema actual funciona y tiene personas usuarias.** Hazlo evolucionar; no lo detengas para construir su reemplazo.
- **Cuando la justificación es «más limpio» o «más flexible»** sin una persona usuaria con nombre ni una ganancia medible.
- **Cuando el plan empaqueta muchas mejoras sin relación** en una sola publicación. Divídelas y entrega cada una por separado.
- **Cuando el equipo nunca ha entregado un sistema de este tipo.** La inexperiencia multiplica el riesgo del alcance.
- **Cuando la generalidad es especulativa.** Un sistema de plugins con un solo plugin, o un lenguaje de reglas con una sola regla, es coste sin beneficio.

## Patrones relacionados

- [Chapado en oro](../chapado-en-oro/): añadir pulido no solicitado a una funcionalidad; el efecto del segundo sistema es chapado en oro a la escala de un sistema entero, impulsado por el éxito pasado.
- [Reescritura total](../reescritura-total/): reemplazar un sistema en una sola transición; los segundos sistemas a menudo se entregan así, lo que agrava el riesgo.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): el principio que recorta la lista de deseos a lo que se necesita ahora.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): en lo que a menudo se convierten los segundos sistemas sobregeneralizados.
- [Gran diseño por adelantado](../gran-diseño-por-adelantado/): el estilo de planificación que deja pasar al papel toda la lista de deseos antes de que se ponga a prueba nada de ella.
- [Ley de Gall](../ley-de-gall/): los sistemas complejos que funcionan evolucionan a partir de sistemas simples que funcionan.
- [Peor es mejor](../peor-es-mejor/): el argumento de que un sistema más simple y menos completo a menudo le gana a uno completo.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): la alternativa incremental a reemplazar el primer sistema de golpe.

## Referencias y lecturas adicionales

- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975; edición de aniversario, 1995. El capítulo 5, «The Second-System Effect», es la descripción original. <https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- Wikipedia, «Second-system effect». <https://en.wikipedia.org/wiki/Second-system_effect>
- Joel Spolsky, «Things You Should Never Do, Part I», *Joel on Software*, 2000. <https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/>
- Eric S. Raymond, *The Art of Unix Programming*, Addison-Wesley, 2003. Habla de la complejidad, del crecimiento descontrolado de funcionalidades y del efecto del segundo sistema en la historia de Unix.
- Richard P. Gabriel, «Lisp: Good News, Bad News, How to Win Big», 1991. El ensayo que introdujo «worse is better».
- John Gall, *Systemantics: How Systems Really Work and How They Fail*, Quadrangle/The New York Times Book Company, 1977. La fuente de la ley de Gall.
- Martin Fowler, «StranglerFigApplication», martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Wikipedia, «Feature creep». <https://en.wikipedia.org/wiki/Feature_creep>
