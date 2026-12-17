---
title: Subdominio genérico
slug: subdominio-genérico
category: domain-driven-design
kind: pattern
summary: Identifica las partes de tu negocio que necesita toda empresa en tu situación pero en las que ninguna compite, y cómpralas, adóptalas o constrúyelas al mínimo en lugar de modelarlas con cuidado.
aliases:
  - Dominio genérico
  - Generic Subdomain
  - Generic Domain
tags:
  - strategic-design
  - distillation
  - build-versus-buy
  - domain-modeling
related:
  - dominio-central
  - subdominio-de-soporte
  - contexto-delimitado
  - capa-anticorrupción
  - mapa-de-contextos
  - conformista
  - descomposición-por-subdominio
  - adaptador
---
# Subdominio genérico

## Resumen

Un subdominio genérico es una parte del problema de negocio que es real y necesaria pero que no es especial para ti: autenticación, facturación, envío de correos, zonas horarias, cálculo de impuestos, libros contables. Toda empresa seria necesita una, y ya existe una buena solución. El patrón dice que hay que reconocer estas áreas de forma explícita, mantenerlas fuera de tu modelo central y obtenerlas de la forma más barata posible, normalmente comprando o adoptando una solución existente, para que tus mejores personas puedan dedicar su tiempo al [Dominio central](../dominio-central/).

## También conocido como

Dominio genérico (Generic Domain). Eric Evans escribe «Generic Subdomains» en plural, como el nombre de un patrón de destilación en *Domain-Driven Design*. Autores posteriores a veces lo abrevian como «dominio genérico» o simplemente capacidad «commodity».

## Intención

Separar del núcleo las partes cohesivas y necesarias, pero no diferenciadoras, de un sistema, para que dejen de consumir atención de diseño y puedan satisfacerse con productos comerciales, bibliotecas de código abierto, modelos publicados o una implementación interna delgada.

## Problema

Imagina una startup que programa visitas de enfermeras a domicilio. Su ventaja competitiva es un motor de emparejamiento que asigna enfermeras a pacientes según sus habilidades, la continuidad de la atención, el tiempo de traslado y las reglas laborales. Ahí es donde gana o pierde.

Dieciocho meses después, la base de código cuenta otra historia. El equipo escribió su propio flujo de inicio de sesión y restablecimiento de contraseña, con un esquema de varios factores hecho en casa. Tiene un envoltorio a la medida para una pasarela de SMS con lógica de reintentos, un generador de facturas hecho a mano que da formato a PDF y una calculadora de impuestos sobre ventas interna que alguien actualiza cada vez que se queja una persona cliente. Cada una de estas empezó como «son solo unas cuantas horas de trabajo». Cada una tiene ahora errores, alertas de guardia y un backlog. La ingeniera con más experiencia pasa la mitad de su semana en el generador de facturas porque ella lo escribió y nadie más entiende sus reglas de redondeo.

Mientras tanto el motor de emparejamiento, la razón de existir de la empresa, lo mantiene una persona desarrolladora junior entre otras tareas. Nadie tomó una mala decisión en ningún día en particular. El equipo simplemente nunca trazó una línea entre lo que hace distintivo al negocio y lo que tiene que hacer cualquier negocio.

## Contexto y fuerzas

- **La atención es el recurso más escaso.** El [modelado del dominio](https://en.wikipedia.org/wiki/Domain-driven_design) profundo es caro. Puedes permitírtelo en unos cuantos lugares, no en todos.
- **Los problemas commodity siguen siendo difíciles.** La autenticación, los impuestos y los calendarios están llenos de casos límite. «Genérico» significa «no diferenciador», no «fácil».
- **Existen buenas soluciones.** Los proveedores y los proyectos de código abierto ya absorbieron años de casos límite que tú redescubrirías incidente a incidente.
- **Las soluciones externas traen su propio modelo.** Un producto de facturación tiene su propia idea de un «cliente» y una «suscripción». Adoptarlo significa vivir con ese modelo o traducirlo.
- **La dependencia de un proveedor es un coste.** Los cambios de precio, las caídas y las deprecaciones ahora también son tu problema.
- **La clasificación cambia con el tiempo.** Una capacidad que hoy es genérica puede pasar a ser estratégica mañana, y al revés.

## Solución

Identifica los subdominios de tu negocio y clasifica cada uno. Un subdominio genérico es uno que es lo bastante complejo para importar, necesario para que el negocio opere e idéntico en esencia a lo que necesitan otras empresas. Una vez que lo nombraste, trátalo de forma distinta al núcleo:

1. **Elige la forma más barata y adecuada de obtenerlo.** Evans analiza cuatro opciones: una solución comercial, un diseño o un modelo publicado (un estándar como los códigos de moneda ISO 4217 o un patrón contable), una implementación externalizada y una implementación interna. Construye internamente solo cuando las otras de verdad fallan.
2. **Ponlo en su propio [Contexto delimitado](../contexto-delimitado/).** Mantén sus conceptos fuera de tu modelo central. El núcleo debería hablar de «notificar a la persona tutora del paciente», no de las longitudes de los segmentos de SMS.
3. **Intégralo a propósito.** Decide la relación en tu [Mapa de contextos](../mapa-de-contextos/). Con un proveedor grande, normalmente estás aguas abajo. O adoptas su modelo como un [Conformista](../conformista/) o proteges tu núcleo con una [Capa anticorrupción](../capa-anticorrupción/).
4. **Asígnale personas en consecuencia.** No le asignes a quienes modelan mejor el dominio. Una ingeniería competente y pragmática es suficiente.

Los participantes son:

- **Dominio central**: la capacidad diferenciadora que consume la genérica.
- **Subdominio genérico**: la capacidad commodity, a menudo realizada por un producto o una biblioteca.
- **Puerto**: una interfaz que es propiedad del núcleo, formulada en el lenguaje del núcleo.
- **Adaptador o capa anticorrupción**: código que mapea el puerto sobre el modelo de la solución externa.

## Estructura

```mermaid
flowchart LR
    subgraph Core["Core domain: nurse matching"]
        M[Matching service]
        P[[PatientNotifier port]]
    end
    subgraph Generic["Generic subdomains"]
        A[Identity provider]
        S[Messaging vendor]
        T[Tax service]
    end
    M --> P
    P -. implemented by .-> AD[Notifier adapter]
    AD --> S
    M -->|token check| A
    M -->|invoice tax lines| T
```

El servicio de emparejamiento es dueño de un puerto pequeño que habla el lenguaje del núcleo. Un adaptador implementa el puerto llamando al proveedor de mensajería y traduciendo los resultados de vuelta. Al proveedor de identidad y al servicio de impuestos se llega mediante fronteras igual de delgadas. Nada en el núcleo importa tipos del proveedor, así que un proveedor puede cambiarse sin tocar la lógica de emparejamiento.

## Ejemplo

La empresa de programación de enfermeras decide que las notificaciones a los pacientes son genéricas. Compra un servicio de mensajería en lugar de mantener su propia pasarela. El núcleo define lo que necesita en sus propios términos.

```typescript
// Core domain: the port, in the language of care coordination.
export type NotificationOutcome =
  | { kind: "delivered"; reference: string }
  | { kind: "rejected"; reason: "invalid-recipient" | "opted-out" }
  | { kind: "deferred"; retryAfterMs: number };

export interface VisitReminder {
  visitId: string;
  recipientPhone: string; // E.164, for example +14155550123
  patientFirstName: string;
  nurseName: string;
  startsAt: Date;
  timeZone: string;       // IANA zone, for example America/Chicago
}

export interface PatientNotifier {
  remindOfVisit(reminder: VisitReminder): Promise<NotificationOutcome>;
}
```

El adaptador es el único lugar que conoce al proveedor. Sus tipos y sus códigos de estado se quedan aquí.

```typescript
// Generic subdomain boundary: translation to a vendor's model.
interface VendorSendResponse {
  sid: string;
  status: "queued" | "failed";
  errorCode?: number;
}

interface VendorMessagingClient {
  send(params: { to: string; from: string; body: string }): Promise<VendorSendResponse>;
}

class VendorRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("vendor rate limit");
  }
}

// Vendor-specific codes we care about; everything else is a hard failure.
const INVALID_NUMBER = 21211;
const RECIPIENT_UNSUBSCRIBED = 21610;

export class VendorPatientNotifier implements PatientNotifier {
  constructor(
    private readonly client: VendorMessagingClient,
    private readonly senderNumber: string,
  ) {}

  async remindOfVisit(reminder: VisitReminder): Promise<NotificationOutcome> {
    const when = new Intl.DateTimeFormat("en-US", {
      timeZone: reminder.timeZone,
      weekday: "long",
      hour: "numeric",
      minute: "2-digit",
    }).format(reminder.startsAt);

    const body =
      `Hi ${reminder.patientFirstName}, ${reminder.nurseName} will visit you ${when}. ` +
      "Reply C to confirm.";

    try {
      const response = await this.client.send({
        to: reminder.recipientPhone,
        from: this.senderNumber,
        body,
      });
      if (response.status === "queued") return { kind: "delivered", reference: response.sid };
      if (response.errorCode === INVALID_NUMBER) return { kind: "rejected", reason: "invalid-recipient" };
      if (response.errorCode === RECIPIENT_UNSUBSCRIBED) return { kind: "rejected", reason: "opted-out" };
      throw new Error(`Messaging vendor failed with code ${response.errorCode ?? "unknown"}`);
    } catch (error) {
      if (error instanceof VendorRateLimitError) {
        return { kind: "deferred", retryAfterMs: error.retryAfterSeconds * 1_000 };
      }
      throw error;
    }
  }
}
```

El núcleo usa el puerto y se mantiene centrado en sus propias decisiones, como qué hacer cuando una persona tutora decidió no recibir mensajes.

```typescript
interface ScheduledVisit {
  id: string;
  patient: { firstName: string; contactPhone: string; timeZone: string };
  nurse: { displayName: string };
  startsAt: Date;
}

interface CareTeamAlerts {
  flagUnreachablePatient(visitId: string, reason: string): Promise<void>;
}

export class VisitReminderService {
  constructor(
    private readonly notifier: PatientNotifier,
    private readonly alerts: CareTeamAlerts,
  ) {}

  async sendReminder(visit: ScheduledVisit): Promise<void> {
    const outcome = await this.notifier.remindOfVisit({
      visitId: visit.id,
      recipientPhone: visit.patient.contactPhone,
      patientFirstName: visit.patient.firstName,
      nurseName: visit.nurse.displayName,
      startsAt: visit.startsAt,
      timeZone: visit.patient.timeZone,
    });

    switch (outcome.kind) {
      case "delivered":
        return;
      case "rejected":
        // A care decision, not a messaging one: a human calls the patient.
        await this.alerts.flagUnreachablePatient(visit.id, outcome.reason);
        return;
      case "deferred":
        throw new Error(`Reminder for ${visit.id} deferred by ${outcome.retryAfterMs} ms`);
    }
  }
}
```

Fíjate en lo que no se construyó: ninguna cola de mensajes para SMS, ningún enrutamiento por operador, ninguna base de datos de acuses de entrega. Esos son problemas del proveedor. La empresa escribió unas 60 líneas de traducción, y la regla interesante (escalar a una persona los pacientes que no se pueden contactar) vive en el núcleo, donde pertenece.

## Cuándo usarlo

- La capacidad es necesaria pero las personas clientes nunca te elegirían por ella: inicio de sesión, restablecimiento de contraseña, nómina, facturación, correo, generación de PDF, validación de direcciones.
- Un producto, una biblioteca o un estándar publicado maduro ya la resuelve lo bastante bien para tu escala.
- Tu equipo está gastando tiempo de diseño de personas experimentadas en una capacidad que no tiene nada que ver con tu ventaja competitiva.
- Estás descomponiendo un sistema y necesitas decidir dónde invertir; clasificar los subdominios es el primer paso de la [Descomposición por subdominio](../descomposición-por-subdominio/).
- Las regulaciones o los estándares (reglas fiscales, contabilidad, criptografía) hacen arriesgada una solución hecha en casa.

## Cuándo no usarlo

- La capacidad «genérica» es en realidad la forma en que compites. Para una empresa de pagos, el procesamiento de pagos es el núcleo. Para una empresa de software fiscal, el cálculo de impuestos es el núcleo.
- No existe una solución adecuada, o cada una disponible deforma tanto tu modelo central que la traducción cuesta más que construirla. Entonces probablemente es un [Subdominio de soporte](../subdominio-de-soporte/), y lo construyes de forma simple.
- La capacidad es trivial (dar formato a una fecha, una validación de cinco líneas). Traer un proveedor o un contexto aparte para ella añade más sobrecarga de la que quita.
- Estás haciendo un prototipo para aprender si el negocio funciona siquiera. Toma el camino más rápido, y clasifica una vez que sepas cuál es el núcleo.
- Las reglas de residencia de datos, de seguridad o contractuales prohíben usar un proveedor externo y no puedes satisfacerlas con código abierto autoalojado.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Libera a tus mejores personas para el dominio central | Adoptas el modelo de alguien más y sus rarezas |
| Hereda años de casos límite y correcciones de un proveedor o de una comunidad | La dependencia del proveedor, los cambios de precio y las deprecaciones pasan a ser tu riesgo |
| Normalmente es más rápido de entregar que construir | El código de integración y de traducción todavía tiene que escribirse y probarse |
| Una frontera clara mantiene los conceptos commodity fuera del modelo central | La personalización es limitada, y la presión por personalizar puede infiltrarse |
| A menudo es más seguro y cumple mejor las normas que una versión hecha en casa | Una caída del proveedor ahora también es una caída tuya |

La tensión central está entre el control y el enfoque. Construir te da control total sobre una capacidad que no te diferencia, al precio de la atención que podrías haber dedicado a lo que sí lo hace. Comprar te da enfoque al precio del control. El patrón lo resuelve a favor del enfoque, y la salida de emergencia es la frontera: como el núcleo habla con un puerto en su propio lenguaje, puedes cambiar de proveedor, o incluso traer la capacidad a casa, sin reescribir el núcleo. Mantén honesta esa frontera y el riesgo de dependencia sigue siendo gestionable.

## Notas de implementación

- **Clasifica con el negocio, no a solas.** Pregunta «¿una persona cliente nos elegiría en lugar de un competidor por esto?». Las personas de producto y de negocio responden eso mejor que las ingenieras. Los core domain charts, que representan la diferenciación de negocio frente a la complejidad del modelo, son una herramienta útil para talleres.
- **Genérico no es lo mismo que poco importante.** Una caída del proveedor de identidad detiene todo tu negocio. Elige las soluciones genéricas con el mismo cuidado que das a cualquier dependencia crítica, y envuelve las llamadas remotas con un [Tiempo de espera](../tiempo-de-espera/) y un [Reintento](../reintento/) donde corresponda.
- **Resiste la personalización progresiva.** El valor de una solución comercial cae con cada fork y cada plugin que añades. Si sigues personalizando, puede que estés ante un subdominio de soporte o incluso central disfrazado.
- **Traduce en el borde.** Mantén los identificadores, los códigos de error y los enums del proveedor dentro del adaptador. Un [Adaptador](../adaptador/) basta para una superficie pequeña; una capa anticorrupción completa rinde frutos cuando el modelo del proveedor es grande o confuso.
- **Prueba el puerto, no al proveedor.** Escribe pruebas de contrato para el adaptador contra el sandbox del proveedor, y usa una implementación falsa del puerto en las pruebas del núcleo.
- **Revisa de nuevo la clasificación.** Revísala cuando cambie la estrategia. Un subdominio genérico puede pasar a ser central (una tienda que convierte su logística en un producto), y un antiguo núcleo puede pasar a ser genérico una vez que el mercado lo convierte en commodity.

## Usos conocidos

- Identidad: productos como Keycloak, Auth0, Okta y Microsoft Entra ID permiten que los equipos traten la autenticación y el inicio de sesión único como genéricos.
- Pagos: Stripe, Adyen y procesadores parecidos permiten que la mayoría de los comercios traten el procesamiento de tarjetas como genérico.
- Mensajería: los servicios de correo y SMS transaccionales (por ejemplo, Amazon SES, SendGrid, Twilio) cubren la entrega, la gestión de rebotes y las reglas de los operadores.
- Contabilidad y ERP: muchas empresas adoptan sistemas contables empaquetados [comerciales](https://en.wikipedia.org/wiki/Commercial_off-the-shelf) en lugar de modelar ellas mismas los libros contables.
- Zonas horarias y calendarios: la base de datos de zonas horarias de IANA es un modelo publicado que casi todos los sistemas adoptan en lugar de reinventar.

## Patrones relacionados

- [Dominio central](../dominio-central/): la parte diferenciadora de la que se separan los subdominios genéricos para protegerla.
- [Subdominio de soporte](../subdominio-de-soporte/): específico de tu negocio pero no diferenciador; lo construyes, de forma simple, porque nadie lo vende.
- [Contexto delimitado](../contexto-delimitado/): la frontera que evita que el modelo de un subdominio genérico se filtre en el núcleo.
- [Capa anticorrupción](../capa-anticorrupción/): la capa de traducción que protege al núcleo del modelo de un proveedor.
- [Conformista](../conformista/): la alternativa más barata cuando el modelo del proveedor es aceptable tal como es.
- [Mapa de contextos](../mapa-de-contextos/): donde registras la relación entre el núcleo y cada subdominio genérico.
- [Descomposición por subdominio](../descomposición-por-subdominio/): usa la clasificación de subdominios para dar forma a los servicios.
- [Adaptador](../adaptador/): el mecanismo a nivel de objetos que implementa un puerto del núcleo encima de la API de un proveedor.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 15, «Distillation». La fuente del patrón. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 2, «Domains, Subdomains, and Bounded Contexts». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021, capítulo 1, «Analyzing Business Domains». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, «Using domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, «Core Domain Charts», GitHub. <https://github.com/ddd-crew/core-domain-charts>
- Martin Fowler, «DomainDrivenDesign», martinfowler.com, 2020. <https://martinfowler.com/bliki/DomainDrivenDesign.html>
- Wikipedia, «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
