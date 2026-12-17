---
title: Variaciones protegidas
slug: variaciones-protegidas
category: grasp
kind: pattern
summary: Encuentra los lugares donde es probable el cambio o la inestabilidad y envuélvelos en una interfaz estable para que el resto del sistema no se altere cuando varíen.
aliases:
  - Variación protegida
  - Protected Variations
  - Protected Variation
tags:
  - grasp
  - responsibility-assignment
  - information-hiding
  - change-management
related:
  - indirección
  - polimorfismo
  - principio-abierto-cerrado
  - ocultamiento-de-información
  - bajo-acoplamiento
  - adaptador
  - lector-tolerante
  - no-vas-a-necesitarlo
---
# Variaciones protegidas

## Resumen

Las Variaciones protegidas te dicen que identifiques los puntos de un diseño donde esperas variación o inestabilidad, y que asignes las responsabilidades de modo que una interfaz estable rodee cada uno de ellos. El código de fuera depende solo de esa interfaz, así que cuando cambia lo de adentro, el daño se queda adentro. Es el principio detrás de la mayoría de los otros patrones GRASP y de muchos de los patrones de diseño clásicos.

## También conocido como

Variación protegida (Protected Variation, en singular), la forma que usó Larman en su columna de 2001 en IEEE Software. La idea es una reformulación del [ocultamiento de información](https://en.wikipedia.org/wiki/Information_hiding) y está muy cerca del [Principio abierto-cerrado](../principio-abierto-cerrado/).

## Intención

Diseñar objetos, subsistemas y sistemas de modo que las variaciones o la inestabilidad de algunos elementos no tengan un impacto indeseable en otros elementos. La forma corta de Larman es: identifica los puntos de variación o inestabilidad previstos y asigna las responsabilidades para crear una interfaz estable a su alrededor.

## Problema

Una empresa de cajas por suscripción les cobra a sus clientes cada mes. Empezó con un solo proveedor de pagos, y la biblioteca cliente del proveedor se usa directamente en el trabajo de facturación, en la página de pago, en la herramienta de reembolsos de la consola de soporte y en el manejador de webhooks que marca las facturas como pagadas. Los tipos del proveedor (`ChargeObject`, `PaymentIntentStatus`) se guardan en las columnas de tu base de datos y aparecen en tus eventos de analítica.

La empresa ahora se expande a dos países europeos donde un proveedor distinto tiene mejores métodos de pago locales y comisiones más bajas. El equipo de finanzas también quiere un proveedor de respaldo para cuando el principal tenga una caída. Cada uno de los cuatro módulos tiene que aprender sobre el segundo proveedor. Cada comparación de estado (`if (charge.status === "succeeded")`) tiene que entender un segundo conjunto de nombres de estado. Peor aún, el proveedor original agrega un campo a la carga útil de su webhook y renombra un valor de enum en una nueva versión de su API, y el manejador de webhooks, que analizaba la carga útil de forma estricta, empieza a rechazar eventos válidos en producción.

Dos tipos distintos de variación golpean el mismo código: una conocida e impulsada por el negocio (qué proveedor atiende a qué cliente) y una externa e impredecible (la carga útil de un proveedor que evoluciona). Ninguna estaba aislada, así que ambas se propagaron.

## Contexto y fuerzas

- **Parte del cambio es predecible.** El negocio ya habla de agregar proveedores y países. Esos son puntos de variación que puedes ver hoy.
- **Parte de la inestabilidad es externa.** Las API de terceros, las regulaciones, el hardware y los formatos de archivo de los socios cambian con el calendario de alguien más.
- **El cambio se propaga por las dependencias.** Cada módulo que conoce un detalle volátil es un módulo que debes editar, probar y desplegar cuando ese detalle cambia.
- **La protección no es gratis.** Las interfaces, los adaptadores y la configuración agregan código y hacen que el sistema sea más difícil de leer de principio a fin.
- **La especulación también es cara.** Envolver cada clase «por si cambia» produce capas que nunca se pagan solas, que es contra lo que advierte [No vas a necesitarlo](../no-vas-a-necesitarlo/).
- **Las interfaces estables deben elegirse bien.** Una interfaz que refleja las peculiaridades de un proveedor no protege nada; el segundo proveedor la romperá.

## Solución

Encuentra los puntos de variación y envuelve cada uno en una interfaz estable que le pertenezca al código que depende de ella. Luego asegúrate de que todo lo de fuera hable solo con esa interfaz. Larman distingue dos tipos de puntos:

- **Puntos de variación**: variación que existe en el sistema actual o en sus requisitos, como varios proveedores de pagos o reglas de impuestos por país.
- **Puntos de evolución**: puntos de variación especulativos que pueden surgir en el futuro pero no están en los requisitos de hoy.

Protege de forma rutinaria los puntos de variación. Protege los puntos de evolución solo cuando el costo de agregar protección después sería alto y la probabilidad del cambio es real. Ese juicio es el corazón del patrón.

Las Variaciones protegidas son una meta, y muchos mecanismos la alcanzan. Larman lista varios, y corresponden a herramientas conocidas:

- **Interfaces con [polimorfismo](../polimorfismo/)**: quienes llaman dependen de una abstracción, y cada variante la implementa. A menudo se combina con la [Indirección](../indirección/) mediante un [Adaptador](../adaptador/).
- **Diseño guiado por datos**: el comportamiento que varía se lee de la configuración, de tablas o de reglas en lugar de escribirse en el código, así que cambias datos en lugar de desplegar código.
- **Búsqueda de servicios**: los clientes encuentran las implementaciones mediante un registro, un servicio de nombres o un contenedor de [inyección de dependencias](../inyección-de-dependencias/) en lugar de construirlas.
- **Diseños guiados por intérpretes y reflexivos**: los motores de reglas y el mapeo guiado por metadatos permiten que el comportamiento cambie sin cambios de código.
- **Acceso uniforme y sustituibilidad**: el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/) asegura que cualquier implementación detrás de la interfaz pueda ocupar el lugar de cualquier otra.
- **Ocultamiento de la estructura**: la [Ley de Deméter](../ley-de-deméter/) evita que los clientes naveguen por grafos de objetos cuya forma puede cambiar.
- **Protocolos estándar y lectura tolerante**: un formato de transmisión estable, y un [Lector tolerante](../lector-tolerante/) que ignora los campos que no necesita, te protegen de los cambios en los datos externos.

La diferencia con la Indirección es de propósito frente a mecanismo. La Indirección dice «pon algo en medio»; las Variaciones protegidas dicen «evita que este cambio en particular se propague», y un intermediario es solo una forma de hacerlo. La diferencia con el [Principio abierto-cerrado](../principio-abierto-cerrado/) es sobre todo de alcance: el principio de Bertrand Meyer trata de que los módulos estén cerrados a la modificación y abiertos a la extensión, y Larman sostiene que es esencialmente las Variaciones protegidas aplicadas a los módulos. La diferencia con el [Ocultamiento de información](../ocultamiento-de-información/) es sobre todo de vocabulario: el artículo de David Parnas de 1972 les pedía a los diseñadores ocultar «las decisiones de diseño que probablemente cambien» detrás de las interfaces de los módulos, que es la misma instrucción.

## Estructura

```mermaid
classDiagram
    class BillingJob
    class RefundTool
    class PaymentRouter {
        +gatewayFor(customer) PaymentGateway
    }
    class PaymentGateway {
        <<interface>>
        +charge(request) Promise~ChargeResult~
        +refund(chargeRef, amount) Promise~ChargeResult~
    }
    class ProviderAGateway
    class ProviderBGateway
    class RoutingRules {
        country to provider table
    }
    BillingJob --> PaymentRouter
    RefundTool --> PaymentRouter
    PaymentRouter --> RoutingRules : reads
    PaymentRouter --> PaymentGateway : returns
    PaymentGateway <|.. ProviderAGateway
    PaymentGateway <|.. ProviderBGateway
```

El punto de variación es «qué proveedor de pagos, con qué API». La interfaz estable es `PaymentGateway`, expresada en los términos propios de la empresa (`ChargeResult` con los estados `succeeded`, `declined`, `pending`). Los adaptadores de proveedor traducen hacia y desde la API de cada proveedor. `PaymentRouter` elige una pasarela a partir de datos (`RoutingRules`), así que agregar un país es un cambio de configuración. El trabajo de facturación y la herramienta de reembolsos dependen solo del enrutador y de la interfaz.

## Ejemplo

La interfaz estable usa el vocabulario de la empresa, nunca el de un proveedor:

```typescript
type Currency = "USD" | "EUR" | "GBP";
type ChargeStatus = "succeeded" | "declined" | "pending";

interface ChargeRequest {
  idempotencyKey: string;
  customerRef: string;
  amountMinor: number; // cents, pence
  currency: Currency;
}

interface ChargeResult {
  status: ChargeStatus;
  providerRef: string;
  declineReason?: string;
}

interface PaymentGateway {
  readonly provider: string;
  charge(req: ChargeRequest): Promise<ChargeResult>;
  refund(providerRef: string, amountMinor: number, currency: Currency): Promise<ChargeResult>;
}
```

Cada adaptador es el único código que conoce a su proveedor. Aquí es donde vive la traducción de estados y errores, y donde se absorbe un cambio de versión de la API de un proveedor:

```typescript
class ProviderAGateway implements PaymentGateway {
  readonly provider = "provider-a";
  constructor(private readonly baseUrl: string, private readonly secret: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const body = await this.post("/v3/charges", {
      amount: req.amountMinor, currency: req.currency.toLowerCase(), customer: req.customerRef,
    }, req.idempotencyKey);
    return { status: this.mapStatus(body.status), providerRef: String(body.id), declineReason: body.failure_code ?? undefined };
  }

  async refund(providerRef: string, amountMinor: number): Promise<ChargeResult> {
    const body = await this.post("/v3/refunds", { charge: providerRef, amount: amountMinor }, `refund-${providerRef}-${amountMinor}`);
    return { status: this.mapStatus(body.status), providerRef: String(body.id) };
  }

  // Unknown statuses map to "pending" so a new provider value cannot crash callers.
  private mapStatus(raw: unknown): ChargeStatus {
    switch (raw) {
      case "succeeded": return "succeeded";
      case "failed": case "canceled": return "declined";
      default: return "pending";
    }
  }

  private async post(path: string, payload: object, idempotencyKey: string): Promise<Record<string, any>> {
    const res = await fetch(new URL(path, this.baseUrl), {
      method: "POST",
      headers: { authorization: `Bearer ${this.secret}`, "content-type": "application/json", "idempotency-key": idempotencyKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status >= 500) throw new Error(`provider-a unavailable: ${res.status}`);
    return (await res.json()) as Record<string, any>;
  }
}

class ProviderBGateway implements PaymentGateway {
  readonly provider = "provider-b";
  constructor(private readonly client: { authorize(p: object): Promise<{ pspReference: string; resultCode: string; refusalReason?: string }>;
                                         refund(p: object): Promise<{ pspReference: string; status: string }> }) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const r = await this.client.authorize({
      reference: req.idempotencyKey, shopperReference: req.customerRef,
      amount: { value: req.amountMinor, currency: req.currency },
    });
    const status: ChargeStatus = r.resultCode === "Authorised" ? "succeeded" : r.resultCode === "Refused" ? "declined" : "pending";
    return { status, providerRef: r.pspReference, declineReason: r.refusalReason };
  }

  async refund(providerRef: string, amountMinor: number, currency: Currency): Promise<ChargeResult> {
    const r = await this.client.refund({ originalReference: providerRef, amount: { value: amountMinor, currency } });
    return { status: r.status === "received" ? "pending" : "declined", providerRef: r.pspReference };
  }
}
```

Qué proveedor atiende a qué cliente es una variación que el negocio ya planea, así que vive en los datos:

```typescript
interface Customer { id: string; country: string; paymentRef: string }

type RoutingRules = { byCountry: Record<string, string>; defaultProvider: string };

class PaymentRouter {
  readonly #gateways: ReadonlyMap<string, PaymentGateway>;

  constructor(gateways: readonly PaymentGateway[], private readonly rules: RoutingRules) {
    this.#gateways = new Map(gateways.map((g) => [g.provider, g]));
  }

  gatewayFor(customer: Customer): PaymentGateway {
    const name = this.rules.byCountry[customer.country] ?? this.rules.defaultProvider;
    const gateway = this.#gateways.get(name);
    if (!gateway) throw new Error(`No gateway registered for provider "${name}"`);
    return gateway;
  }
}
```

El trabajo de facturación ahora es inmune a los dos tipos de cambio. Nunca menciona un proveedor:

```typescript
async function chargeMonthly(router: PaymentRouter, customer: Customer, amountMinor: number, period: string) {
  const gateway = router.gatewayFor(customer);
  const result = await gateway.charge({
    idempotencyKey: `sub-${customer.id}-${period}`,
    customerRef: customer.paymentRef,
    amountMinor,
    currency: customer.country === "GB" ? "GBP" : customer.country === "US" ? "USD" : "EUR",
  });
  if (result.status === "declined") console.warn(`Charge declined for ${customer.id}: ${result.declineReason}`);
  return result;
}

const rules: RoutingRules = { byCountry: { DE: "provider-b", NL: "provider-b" }, defaultProvider: "provider-a" };
```

Con `rules` cargado desde la configuración y las dos pasarelas registradas, asignar Francia al segundo proveedor es un cambio de una línea en `rules`, y un cambio de versión de la API de cualquiera de los proveedores es una edición en un adaptador. El valor por defecto de `mapStatus` y las lecturas selectivas de campos son lectura tolerante en miniatura: un campo o un estado nuevos de un proveedor no pueden romper el trabajo de facturación.

## Cuándo usarlo

- Puedes nombrar la variación hoy: varios proveedores, varios países, varios formatos de archivo, varias reglas de precios, varios dispositivos de hardware.
- Una dependencia está fuera de tu control y se sabe que cambia: una API de terceros, el feed de datos de un socio, una regulación, un servicio del sistema operativo.
- Un componente es inestable dentro de tu propio sistema, como un módulo que se está reescribiendo o el servicio de un equipo cuyo contrato todavía se está asentando.
- Cambiar un detalle después sería caro: API publicadas, formatos de datos persistidos, contratos con otros equipos, clientes móviles a los que no puedes obligar a actualizarse.
- Necesitas una costura para probar código que depende de algo lento, costoso o no determinista.

## Cuándo no usarlo

- La «variación» es imaginaria. Envolver una dependencia que nunca ha cambiado y que nadie planea reemplazar es [Generalidad especulativa](../generalidad-especulativa/). Espera a tener evidencia, como sugiere [No vas a necesitarlo](../no-vas-a-necesitarlo/).
- Agregar protección después sería barato. Si la dependencia se usa en un módulo que te pertenece, puedes introducir una interfaz el día que llegue una segunda variante.
- La interfaz que escribirías es solo una copia de la API de una implementación. Eso no protege nada; diseña la interfaz a partir de las necesidades de quienes la llaman o sáltatela.
- La variación es el núcleo del dominio y debería ser visible. Ocultar las variantes de una regla de negocio detrás de la configuración puede hacer imposible revisar o probar las reglas como código.
- El rendimiento o la simplicidad importan más que la flexibilidad en un programa pequeño y de vida corta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los cambios en un punto de variación se quedan en su lugar; menos módulos que editar y volver a desplegar | Interfaces, adaptadores y configuración extra que escribir y mantener |
| Se pueden agregar variantes nuevas (proveedores, países, formatos) con poco o ningún cambio en los clientes | Las suposiciones equivocadas sobre lo que variará producen abstracciones que no encajan con el cambio real |
| La inestabilidad externa (versiones de API, cambios en las cargas útiles) se absorbe en un solo lugar | Las interfaces de mínimo común denominador pueden ocultar funcionalidades útiles de implementaciones individuales |
| Costuras claras para las pruebas y la sustitución | La variación guiada por datos mueve lógica a la configuración, que es más difícil de probar y revisar |
| Fomenta diseñar las interfaces desde el punto de vista de quien llama | Quienes leen deben seguir las interfaces y el cableado para encontrar el código que se ejecuta |

La tensión central está entre la previsión y la especulación. La protección es barata y valiosa en los puntos de variación que puedes nombrar, y cara y a menudo desperdiciada en los puntos de evolución que solo estás adivinando. El consejo de Larman es un juicio de costo-beneficio, no un reflejo: protege lo que sabes que variará y, para lo demás, mantén el código lo bastante limpio para que agregar protección después sea una refactorización y no una reescritura. Los diseñadores novatos tienden a no proteger nada; los experimentados a veces lo protegen todo. La habilidad está en elegir.

## Notas de implementación

- **Escribe la interfaz desde el lado de quien llama.** Lista lo que necesita la facturación (cobrar, reembolsar, un estado que entienda) y luego haz que los proveedores encajen. Las interfaces derivadas del SDK de un proveedor filtran a ese proveedor por todas partes.
- **Mapea los enums externos a los tuyos.** Que un proveedor agregue un valor de estado nunca debería tumbar tu código. Asigna a los valores desconocidos un estado seguro por defecto, regístralos en el log y genera una alerta.
- **Lee los datos externos de forma tolerante.** Toma los campos que necesitas, ignora el resto y evita la validación estricta de esquemas en cargas útiles que no controlas. Esto es el [Lector tolerante](../lector-tolerante/), y son las Variaciones protegidas a nivel de datos.
- **Mantén los identificadores de los proveedores fuera del almacenamiento compartido.** Guarda tus propios valores de estado y una referencia al proveedor, no los objetos crudos del proveedor, o una migración tendrá que reescribir la historia.
- **Prefiere los datos para la variación que es del negocio.** Las tablas de enrutamiento, los interruptores de funcionalidades y las tablas de tarifas permiten que operaciones cambie el comportamiento sin un despliegue. Valida esos datos al cargarlos.
- **Prueba cada implementación contra el mismo contrato.** Una suite de pruebas compartida que se ejecuta contra cada pasarela atrapa los adaptadores que satisfacen al verificador de tipos pero no el comportamiento.
- **Vuelve a revisar los puntos de evolución.** La protección agregada para un cambio que nunca llegó es candidata a [Integrar clase](../integrar-clase/) o a eliminarse.

## Usos conocidos

- Los modelos de drivers de dispositivos de los sistemas operativos protegen a las aplicaciones de la variación del hardware detrás de llamadas al sistema estables.
- [Java Database Connectivity](https://en.wikipedia.org/wiki/Java_Database_Connectivity) (JDBC) y [Open Database Connectivity](https://en.wikipedia.org/wiki/Open_Database_Connectivity) (ODBC) protegen a las aplicaciones de las diferencias entre productos de bases de datos.
- El mecanismo Service Provider Interface de Java (`java.util.ServiceLoader`) descubre implementaciones en tiempo de ejecución, una forma de protección mediante búsqueda de servicios.
- HTTP y otros protocolos estándar protegen a los clientes y a los servidores de las implementaciones de los otros; Larman señala esos estándares como mecanismos de protección.
- Los puertos y adaptadores de la arquitectura hexagonal, descritos por Alistair Cockburn, aplican el patrón a la escala de una aplicación entera.

## Patrones relacionados

- [Indirección](../indirección/): el mecanismo más común para las Variaciones protegidas; un intermediario absorbe el cambio.
- [Polimorfismo](../polimorfismo/): el patrón GRASP que permite que las variantes estén detrás de una sola interfaz.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): casi la misma idea enunciada para los módulos; Larman lo trata como un caso especial de las Variaciones protegidas.
- [Ocultamiento de información](../ocultamiento-de-información/): la formulación original de Parnas de ocultar las decisiones que probablemente cambien detrás de interfaces.
- [Bajo acoplamiento](../bajo-acoplamiento/): la propiedad estructural que evita que el cambio se propague.
- [Adaptador](../adaptador/): la forma habitual de ajustar una API externa a tu interfaz estable.
- [Lector tolerante](../lector-tolerante/): protección contra la variación en los formatos de datos externos.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): el contrapeso que evita que protejas puntos de evolución que nunca evolucionan.

## Referencias y lecturas adicionales

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3.ª edición, Prentice Hall, 2004. El capítulo «GRASP: More Objects with Responsibilities» presenta las Variaciones protegidas y sus mecanismos.
- Craig Larman, «Protected Variation: The Importance of Being Closed», *IEEE Software*, vol. 18, núm. 3, 2001.
- Alistair Cockburn, «Prioritizing Forces in Software Design», en John Vlissides, James Coplien y Norman Kerth (editores), *Pattern Languages of Program Design 2*, Addison-Wesley, 1996. La publicación anterior de Protected Variation como patrón con nombre, que Larman reconoce.
- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM*, vol. 15, núm. 12, 1972. <https://doi.org/10.1145/361598.361623>
- Bertrand Meyer, *Object-Oriented Software Construction*, Prentice Hall, 1988. El origen del Principio abierto-cerrado.
- Alistair Cockburn, «Hexagonal Architecture». <https://alistair.cockburn.us/hexagonal-architecture/>
- Martin Fowler, «TolerantReader», 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia, «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
