---
title: Gran diseño por adelantado
slug: gran-diseño-por-adelantado
category: anti-patterns
kind: anti-pattern
summary: Intentar completar y congelar todo el diseño antes de escribir cualquier código, así que las decisiones se toman cuando menos sabes.
aliases:
  - BDUF
  - Gran diseño inicial
  - Gran modelado por adelantado
  - Big Design Up Front
  - Big Up-Front Design
  - Big Modeling Up Front
tags:
  - software-design
  - process
  - agile
  - architecture
related:
  - no-vas-a-necesitarlo
  - parálisis-por-análisis
  - esqueleto-ambulante
  - spike
  - bala-trazadora
  - generalidad-especulativa
  - registro-de-decisiones-de-arquitectura
  - mantenlo-simple
---
# Gran diseño por adelantado

## Resumen

El gran diseño por adelantado (BDUF, por sus siglas en inglés) es la práctica de producir un diseño completo y detallado de un sistema, a menudo cientos de páginas de modelos y especificaciones, y aprobarlo antes de que empiece la implementación. El atractivo es real: pensar es más barato que programar, y corregir un diseño en papel cuesta menos que corregirlo en producción. El problema es que el diseño detallado se escribe en el momento en que menos sabes del problema, y después se trata como un contrato. Cuando la realidad no está de acuerdo con él, lo que ocurre en cuestión de semanas, el equipo o sigue un diseño que sabe que está mal o gasta su energía defendiendo el documento.

## También conocido como

BDUF, gran diseño inicial, gran modelado por adelantado. El término lo popularizó la comunidad de [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) (XP) como aquello contra lo que XP reaccionaba. Los enfoques contrastantes se llaman diseño incremental, evolutivo o emergente, y al punto medio a veces se le llama «suficiente diseño por adelantado» o «diseño aproximado por adelantado».

## Síntomas

- **Una larga fase de diseño sin software en funcionamiento.** Pasan meses entre el arranque del proyecto y la primera línea de código de producción.
- **Los documentos de diseño como entregables.** El éxito se mide por la aprobación de especificaciones, diagramas de clases y definiciones de interfaces en lugar de por funcionalidades que funcionan.
- **Detalle exhaustivo en áreas inciertas.** El documento especifica las columnas de la base de datos para una funcionalidad cuyas reglas nadie ha confirmado con un cliente.
- **Solicitudes de cambio contra el diseño.** Los desarrolladores que descubren un mejor enfoque deben presentar un cambio formal, así que a menudo no lo hacen.
- **Abstracciones para futuros imaginados.** El diseño incluye sistemas de plugins, motores de reglas genéricos y hooks multiinquilino porque «los vamos a necesitar con el tiempo».
- **Una brecha entre el documento y el código.** A los seis meses, el documento de diseño describe un sistema que no existe, y nadie lo actualiza.

## Causas

- **Curvas de coste del cambio de otra época.** La literatura inicial de la ingeniería de software sostenía que los defectos cuestan mucho más de corregir más adelante en un proyecto, lo que animaba a resolverlo todo pronto. Con pruebas automatizadas, herramientas de refactorización y entregas frecuentes, el coste de cambiar el código después es mucho menor de lo que suponían esas curvas.
- **Contratación y gobernanza.** Los contratos de precio fijo, las aprobaciones por etapas y los procesos de compras premian una especificación terminada porque se puede estimar, cotizar y auditar.
- **El [modelo en cascada](https://en.wikipedia.org/wiki/Waterfall_model), tal como se suele malinterpretar.** El artículo de Winston Royce de 1970 se cita a menudo como el origen de las fases secuenciales, pero el propio Royce describió la versión puramente secuencial como arriesgada y defendió la iteración y construir primero un piloto.
- **Separación entre diseñadores e implementadores.** Cuando los arquitectos les pasan los diseños a equipos separados, el diseño tiene que estar completo porque no habrá conversación después.
- **Miedo al retrabajo.** Los equipos que se han quemado con una mala decisión inicial corrigen de más tratando de tomar todas las decisiones antes de empezar.
- **Confundir el diseño con la documentación.** Pensar con cuidado es valioso; escribirlo todo en su forma final antes de haber probado nada es la parte que duele.

## Consecuencias

- **Las decisiones se toman con la menor información.** El diseño fija suposiciones sobre los requisitos, la carga y la tecnología que unas semanas de construcción habrían puesto a prueba.
- **Retroalimentación tardía.** Las personas usuarias no ven nada hasta que el sistema está construido, así que los malentendidos salen a la luz cuando es más caro corregirlos.
- **Sistemas sobreconstruidos.** Diseñar para cada necesidad anticipada produce una flexibilidad que nadie usa, cuyo resultado a nivel de código es la [Generalidad especulativa](../generalidad-especulativa/). Cada abstracción sin uso todavía se tiene que leer, probar y mantener.
- **Planes rígidos en un mundo que cambia.** Los mercados, las regulaciones y las prioridades cambian durante la propia fase de diseño, así que el diseño aprobado puede estar desactualizado antes de que empiece la programación.
- **Esfuerzo desperdiciado cuando se cancelan los proyectos.** Un proyecto que se detiene después de la fase de diseño no entrega nada utilizable.
- **Erosión de la confianza.** Cuando el código diverge del diseño, los documentos se convierten en ficción, y la gente deja de leer cualquier documentación.

## Ejemplo

Un minorista quiere enviar correos a los clientes cuando se envía su pedido. La fase de diseño produce una plataforma de notificaciones: los canales son plugins, el enrutamiento es un motor de reglas, las plantillas están versionadas y la entrega se abstrae para SMS, notificaciones push y webhooks que nadie ha pedido.

```typescript
// Excerpt from the approved design, all written before the first email was sent.
interface NotificationChannel<TPayload> {
  readonly id: string;
  supports(kind: string): boolean;
  validate(payload: TPayload): ValidationResult;
  send(payload: TPayload, ctx: DeliveryContext): Promise<DeliveryReceipt>;
}
interface ChannelRegistry { register<T>(channel: NotificationChannel<T>): void; resolve(kind: string): NotificationChannel<unknown>[] }
interface RoutingRule { priority: number; matches(event: DomainEvent): boolean; channels(event: DomainEvent): string[] }
interface RuleEngine { addRule(rule: RoutingRule): void; evaluate(event: DomainEvent): string[] }
interface TemplateRepository { latest(templateId: string, locale: string, version?: number): Promise<Template> }
interface DeliveryContext { tenantId: string; correlationId: string; retryPolicy: RetryPolicy; quietHours?: QuietHours }

interface ValidationResult { ok: boolean; errors: string[] }
interface DeliveryReceipt { channelId: string; providerMessageId: string; acceptedAt: Date }
interface DomainEvent { type: string; tenantId: string; payload: Record<string, unknown> }
interface Template { id: string; version: number; subject: string; body: string }
interface RetryPolicy { maxAttempts: number; backoffMs: number }
interface QuietHours { startHour: number; endHour: number; timeZone: string }
```

Cuatro meses después, la plataforma tiene un registro, un motor de reglas y un almacén de plantillas, pero no se ha enviado ningún correo de envío. Cuando llega el primer requisito real, no encaja: los clientes quieren un correo por cada envío, y los pedidos se pueden enviar en varios envíos, lo que el diseño modeló como un solo evento `OrderShipped`. El `tenantId` multiinquilino atraviesa cada interfaz, aunque el minorista tiene exactamente un inquilino: él mismo.

## Solución refactorizada

Haz suficiente diseño para entender el problema y las decisiones arriesgadas, después construye lo más simple que entregue el primer requisito real de extremo a extremo, y deja que el diseño crezca a medida que llegan los requisitos. El XP de Kent Beck llama a esto diseño incremental; el artículo «Is Design Dead?» de Fowler describe cómo la refactorización y las pruebas automatizadas lo hacen práctico. La regla guía es [No vas a necesitarlo](../no-vas-a-necesitarlo/): construye para las necesidades que tienes, mantén el código lo bastante limpio para cambiarlo y conserva unas cuantas costuras donde el cambio es probable.

```typescript
export interface Shipment {
  orderId: string;
  shipmentId: string;
  customerEmail: string;
  carrier: string;
  trackingNumber: string;
  items: { name: string; quantity: number }[];
}

export interface EmailSender { send(to: string, subject: string, html: string): Promise<void> }

function shipmentEmail(s: Shipment): { subject: string; html: string } {
  const lines = s.items.map((i) => `<li>${i.quantity} x ${i.name}</li>`).join("");
  return {
    subject: `Your order ${s.orderId} is on its way`,
    html: `<p>Shipped with ${s.carrier}, tracking ${s.trackingNumber}.</p><ul>${lines}</ul>`,
  };
}

// The one seam that matters today: the email provider will change, the rest is unknown.
export async function notifyShipment(shipment: Shipment, email: EmailSender): Promise<void> {
  const { subject, html } = shipmentEmail(shipment);
  await email.send(shipment.customerEmail, subject, html);
}

// Usage
const consoleSender: EmailSender = { send: async (to, subject) => console.log(`to=${to} subject=${subject}`) };
await notifyShipment(
  { orderId: "A-1001", shipmentId: "S-1", customerEmail: "pat@example.com", carrier: "UPS", trackingNumber: "1Z999", items: [{ name: "Mug", quantity: 2 }] },
  consoleSender,
);
```

Esto se entrega en días y de inmediato le enseña al equipo que los envíos, no los pedidos, son la unidad que les importa a los clientes. Cuando llega SMS como requisito real, añades un segundo emisor y una pequeña consulta de preferencias; si aparecen un tercer y un cuarto canal, ese es el momento de extraer una interfaz de canal, siguiendo la [Regla de tres](../regla-de-tres/). El diseño sigue siendo deliberado, pero cada decisión se toma cuando hay evidencia para ella.

Prácticas que reemplazan un gran diseño por adelantado sin abandonar el diseño:

1. **Diseña primero las partes arriesgadas, brevemente.** Identifica las decisiones que son caras de revertir (la propiedad de los datos, las API públicas, las fronteras de seguridad, la tecnología central) y piensa a fondo en esas. Regístralas en un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/).
2. **Construye un [Esqueleto ambulante](../esqueleto-ambulante/)** o una [Bala trazadora](../bala-trazadora/): una porción delgada de extremo a extremo a través de cada capa, desplegada, para que las elecciones de arquitectura se topen pronto con la realidad.
3. **Haz un [Spike](../spike/)** para cada pregunta técnica abierta, con tiempo acotado y para desecharse.
4. **Pospón las decisiones reversibles.** Los Poppendieck llaman a esto decidir lo más tarde posible: espera hasta tener la información, pero no tanto que la decisión se tome por omisión.
5. **Refactoriza de forma continua,** con el respaldo de pruebas, para que cambiar el diseño después sea barato. Sin esa disciplina, «nada de diseño por adelantado» se convierte en nada de diseño.

## Cuándo usarlo

Un diseño sustancial por adelantado es la elección correcta cuando el cambio es de verdad caro o la retroalimentación es de verdad imposible:

- **Sistemas críticos para la seguridad y regulados.** La aviónica, los dispositivos médicos y la señalización ferroviaria requieren diseños documentados y revisados antes de la implementación, y los procesos de certificación los esperan.
- **Hardware y firmware con puntos de publicación fijos.** Cuando el silicio o el dispositivo se entrega una sola vez, no puedes iterar después del lanzamiento.
- **Protocolos y formatos de archivo públicos.** Un formato de red o una API pública que implementarán terceros es caro de cambiar, así que un diseño cuidadoso antes de publicarlo rinde frutos.
- **Fronteras contractuales entre organizaciones.** Cuando empresas separadas construyen las partes, las especificaciones de las interfaces se deben acordar por adelantado.
- **Decisiones de datos grandes e irreversibles.** Las estrategias de particionamiento o los identificadores para sistemas que van a guardar miles de millones de registros merecen primero un análisis real.

Incluso en estos casos, los prototipos, las simulaciones y las publicaciones por etapas reducen lo que debes acertar puramente en papel.

## Cuándo no usarlo

- **Cuando los requisitos son inciertos o probablemente van a cambiar.** La mayor parte del software de negocio está en esta categoría.
- **Cuando puedes desplegar y obtener retroalimentación rápido.** La retroalimentación del software en funcionamiento es más fiable que cualquier documento.
- **Cuando el diseño cubre funcionalidades que nadie ha pedido todavía.** Eso es [Chapado en oro](../chapado-en-oro/) en forma de diseño.
- **Cuando la propia fase de diseño no deja de crecer.** Si no puedes terminar el diseño porque cada respuesta abre preguntas nuevas, estás en [Parálisis por análisis](../parálisis-por-análisis/).
- **Cuando el equipo tiene las habilidades y las pruebas para refactorizar de forma segura.** Entonces el coste de posponer las decisiones es bajo.

## Patrones relacionados

- [No vas a necesitarlo](../no-vas-a-necesitarlo/): el principio de XP que contrarresta construir para futuros imaginados.
- [Parálisis por análisis](../parálisis-por-análisis/): el modo de fallo en el que el diseño nunca termina; el BDUF termina un diseño y después lo sigue más allá de su utilidad.
- [Generalidad especulativa](../generalidad-especulativa/): el olor de código que dejan atrás los diseños por adelantado demasiado detallados.
- [Chapado en oro](../chapado-en-oro/): añadir alcance que nadie pidió; el BDUF a menudo chapa en oro en la etapa de diseño.
- [Esqueleto ambulante](../esqueleto-ambulante/) y [Bala trazadora](../bala-trazadora/): porciones delgadas de extremo a extremo que ponen a prueba la arquitectura pronto.
- [Spike](../spike/): un experimento con tiempo acotado que responde una pregunta de diseño con código.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): una forma ligera de recoger las decisiones que sí merecen pensarse pronto.
- [Mantenlo simple](../mantenlo-simple/): la preferencia general por el diseño más simple que funcione.

## Referencias y lecturas adicionales

- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999; 2.ª edición con Cynthia Andres, 2004. Introduce el diseño incremental como alternativa al gran diseño por adelantado.
- Martin Fowler, «Is Design Dead?», martinfowler.com, revisado en 2004. Compara el diseño planificado con el evolutivo. <https://martinfowler.com/articles/designDead.html>
- Martin Fowler, «Yagni», martinfowler.com, 2015. <https://martinfowler.com/bliki/Yagni.html>
- Martin Fowler, «DesignStaminaHypothesis», martinfowler.com, 2007. <https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Winston W. Royce, «Managing the Development of Large Software Systems», Proceedings of IEEE WESCON, 1970.
- Mary Poppendieck y Tom Poppendieck, *Lean Software Development: An Agile Toolkit*, Addison-Wesley, 2003. Habla de decidir lo más tarde posible.
- George Fairbanks, *Just Enough Software Architecture: A Risk-Driven Approach*, Marshall & Brainerd, 2010. Ajustar la cantidad de diseño al riesgo.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. Introduce las balas trazadoras.
- Wikipedia, «Big design up front». <https://en.wikipedia.org/wiki/Big_design_up_front>
