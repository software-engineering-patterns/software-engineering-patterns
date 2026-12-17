---
title: Arquitectura orientada a servicios
slug: arquitectura-orientada-a-servicios
category: architecture
kind: pattern
summary: Expón las capacidades de negocio de una organización como servicios reutilizables y descritos por contratos que las aplicaciones componen, normalmente mediante una infraestructura de integración compartida.
aliases:
  - SOA
  - Arquitectura orientada a servicios
  - Service-Oriented Architecture
tags:
  - architecture-style
  - enterprise-integration
  - service-contracts
  - distributed-systems
related:
  - arquitectura-de-microservicios
  - bus-de-mensajes
  - modelo-de-datos-canónico
  - intermediario-de-mensajes
  - servicio-de-host-abierto
  - lenguaje-publicado
  - orquestación
  - monolito-distribuido
---
# Arquitectura orientada a servicios

## Resumen

La arquitectura orientada a servicios (SOA, por sus siglas en inglés) organiza el software de una empresa como un conjunto de servicios, cada uno de los cuales expone una capacidad de negocio (buscar a un cliente, verificar el crédito, reservar un envío) mediante un contrato formal. Las aplicaciones se arman entonces componiendo esos servicios en lugar de reimplementar la lógica, normalmente con una capa de integración, como un bus de servicios empresarial, que enruta y traduce los mensajes. Es la predecesora de los microservicios, y sigue siendo una forma sensata de integrar muchos sistemas grandes que no controlas por completo.

## También conocido como

SOA. Muchos programas de SOA en los años 2000 se construyeron sobre los estándares de servicios web (SOAP, WSDL, WS-*), y los términos a menudo se usan como sinónimos, aunque el estilo no requiere esas tecnologías.

## Intención

Convertir las capacidades de negocio encerradas dentro de aplicaciones separadas en servicios compartidos, bien descritos e interoperables, para que los procesos de negocio nuevos puedan reutilizarlos en toda la organización en lugar de duplicar la lógica y los datos en cada aplicación.

## Problema

Piensa en una aseguradora después de veinte años de crecimiento y dos adquisiciones. Tiene un sistema de pólizas en mainframe, un producto comercial de gestión de relaciones con clientes (CRM), un paquete de facturación comprado a un proveedor y tres portales web construidos por separado para agentes, corredores y clientes. Cada portal necesita buscar a un cliente, mostrar sus pólizas y recibir un pago.

Hoy cada portal lo hace a su manera. El portal de agentes lee el mainframe mediante un adaptador que extrae datos de las pantallas, el portal de corredores consulta una copia nocturna de la base de datos del CRM, y el portal de clientes llama a la API propietaria del paquete de facturación. «Cliente» tiene tres formas distintas y dos identificadores distintos. Cuando la empresa cambia sus reglas de verificación de crédito, actualiza tres bases de código y se le olvida una. Una app móvil nueva sería la cuarta integración de la misma lógica.

La empresa no puede reemplazar estos sistemas; funcionan y son caros. Lo que necesita es una sola forma de preguntar «¿quién es este cliente y qué tiene contratado?» que pueda usar cada aplicación, sin importar qué sistema tiene la respuesta.

## Contexto y fuerzas

- **Sistemas heterogéneos.** Distintas plataformas, lenguajes, proveedores y formatos de datos deben trabajar juntos, y muchos de ellos no se pueden cambiar.
- **Lógica de negocio duplicada.** La misma regla (verificación de crédito, validación de direcciones, precios) está implementada en varios lugares y se desalinea.
- **La reutilización es valiosa, y costosa.** Un servicio compartido ahorra duplicación, y luego cada consumidor depende de su disponibilidad y de su calendario de publicaciones.
- **Gobernanza.** Una empresa quiere seguridad, auditoría y contratos consistentes entre sistemas, lo que empuja hacia el control central.
- **Agilidad del negocio.** La dirección quiere construir procesos nuevos componiendo capacidades existentes en lugar de con proyectos nuevos cada vez.
- **Fronteras organizacionales.** Los servicios cruzan las líneas entre departamentos, así que la propiedad y el financiamiento son tan difíciles como la tecnología.

## Solución

Identifica las capacidades de negocio que necesita la organización y expón cada una como un servicio con un contrato formal y neutral respecto de la tecnología. Los consumidores dependen del contrato, no del sistema detrás de él. Los principios de orientación a servicios de Thomas Erl resumen las metas de diseño: contratos de servicio estandarizados, bajo acoplamiento, abstracción (esconder la implementación), reutilización, autonomía, ausencia de estado, descubribilidad y componibilidad.

Los servicios en SOA a menudo se organizan en capas:

- **Los servicios de entidad** exponen las entidades centrales del negocio (cliente, póliza, producto) y se diseñan para reutilizarse.
- **Los servicios de tarea** implementan un proceso de negocio específico componiendo servicios de entidad.
- **Los servicios utilitarios** ofrecen capacidades transversales como notificaciones, logs o generación de documentos.

Los participantes son:

- **Proveedor del servicio**: envuelve un sistema (quizá uno heredado) e implementa un contrato.
- **Contrato del servicio**: la definición de la interfaz, los tipos de datos y las políticas, expresados históricamente en [WSDL](https://en.wikipedia.org/wiki/Web_Services_Description_Language) y XML Schema, y hoy a menudo en OpenAPI o en un registro de esquemas.
- **Consumidor del servicio**: una aplicación u otro servicio que llama al contrato.
- **Capa de integración**: con frecuencia un [bus de servicios empresarial](https://en.wikipedia.org/wiki/Enterprise_service_bus) (ESB, por sus siglas en inglés) que enruta, transforma y asegura los mensajes. En términos del catálogo combina un [Bus de mensajes](../bus-de-mensajes/), un [Intermediario de mensajes](../intermediario-de-mensajes/) y [Traductores de mensajes](../traductor-de-mensajes/).
- **Registro de servicios**: donde los consumidores descubren los servicios disponibles y sus contratos.
- **Modelo canónico**: una representación compartida, para toda la empresa, de las entidades centrales, el [Modelo de datos canónico](../modelo-de-datos-canónico/), al que se traduce el formato nativo de cada proveedor.

SOA y la [Arquitectura de microservicios](../arquitectura-de-microservicios/) comparten la idea de servicios detrás de contratos, y difieren en el énfasis. SOA apunta a la reutilización y la integración en toda la empresa, acepta infraestructura compartida y modelos de datos compartidos, y a menudo pone lógica de negocio en el bus. Los microservicios apuntan a que los equipos de un producto puedan desplegar de forma independiente, prefieren «extremos inteligentes y tuberías tontas» y le dan a cada servicio sus propios datos. Martin Fowler notó desde temprano que «SOA» significaba tantas cosas distintas que el término por sí solo dice poco; cuando alguien diga SOA, pregunta a cuál de estas metas se refiere.

## Estructura

```mermaid
flowchart TB
    subgraph Consumers
        AP[Agent portal]
        CP[Customer portal]
        MA[Mobile app]
    end
    ESB[[Enterprise service bus: routing, transformation, security]]
    REG[(Service registry)]
    subgraph Providers
        CS[Customer entity service] --> CRM[(CRM product)]
        PS[Policy entity service] --> MF[(Mainframe)]
        BS[Billing entity service] --> BP[(Billing package)]
        QS[Quote task service]
    end
    AP --> ESB
    CP --> ESB
    MA --> ESB
    ESB --> CS
    ESB --> PS
    ESB --> BS
    ESB --> QS
    QS --> ESB
    ESB -.-> REG
```

Los consumidores envían solicitudes en el formato canónico al bus. El bus busca al proveedor en el registro, aplica la política de seguridad, transforma el mensaje canónico al formato del proveedor y lo enruta. Los servicios de entidad envuelven los sistemas de registro. El servicio de tarea de cotización es a su vez un consumidor: compone los servicios de clientes y de pólizas a través del bus para implementar un proceso de negocio.

## Ejemplo

El TypeScript de abajo muestra las ideas centrales a nivel de aplicación: un contrato canónico que usa cada consumidor, un adaptador de proveedor que traduce un registro de un CRM heredado a ese contrato, y un pequeño registro de servicios con un invocador que hacen las veces del bus. Un ESB real también manejaría el transporte, los reintentos y las políticas.

```typescript
// Canonical data model: the enterprise-wide shape of a customer.
interface CanonicalCustomer {
  customerId: string;          // enterprise identifier
  legalName: string;
  email: string | null;
  postalAddress: { line1: string; city: string; region: string; postalCode: string; country: string };
  segment: "individual" | "business";
}

// The service contract consumers depend on. Version is part of the name.
interface CustomerServiceV1 {
  getCustomer(request: { customerId: string }): Promise<CanonicalCustomer>;
  findByEmail(request: { email: string }): Promise<CanonicalCustomer[]>;
}

// What the vendor CRM actually returns.
interface CrmContactRecord {
  CONTACT_NO: string;
  NAME_1: string;
  NAME_2?: string;
  EMAIL_ADDR?: string;
  ADDR: { STREET: string; TOWN: string; STATE: string; ZIP: string; CTRY: string };
  ACCT_TYPE: "P" | "C"; // person or company
}

interface CrmClient {
  fetchContact(contactNo: string): Promise<CrmContactRecord | undefined>;
  searchContacts(field: "EMAIL_ADDR", value: string): Promise<CrmContactRecord[]>;
}

class ServiceFault extends Error {
  constructor(public readonly code: "NOT_FOUND" | "UNAVAILABLE" | "INVALID_REQUEST", message: string) {
    super(message);
    this.name = "ServiceFault";
  }
}

// Provider: implements the contract by translating to and from the CRM.
class CrmCustomerProvider implements CustomerServiceV1 {
  constructor(private readonly crm: CrmClient, private readonly idPrefix = "CRM-") {}

  async getCustomer({ customerId }: { customerId: string }): Promise<CanonicalCustomer> {
    if (!customerId.startsWith(this.idPrefix)) throw new ServiceFault("INVALID_REQUEST", "Unknown id namespace");
    const record = await this.crm.fetchContact(customerId.slice(this.idPrefix.length));
    if (!record) throw new ServiceFault("NOT_FOUND", `No customer ${customerId}`);
    return this.toCanonical(record);
  }

  async findByEmail({ email }: { email: string }): Promise<CanonicalCustomer[]> {
    const records = await this.crm.searchContacts("EMAIL_ADDR", email.trim().toLowerCase());
    return records.map((r) => this.toCanonical(r));
  }

  private toCanonical(r: CrmContactRecord): CanonicalCustomer {
    return {
      customerId: this.idPrefix + r.CONTACT_NO,
      legalName: [r.NAME_1, r.NAME_2].filter(Boolean).join(" "),
      email: r.EMAIL_ADDR?.toLowerCase() ?? null,
      postalAddress: {
        line1: r.ADDR.STREET, city: r.ADDR.TOWN, region: r.ADDR.STATE,
        postalCode: r.ADDR.ZIP, country: r.ADDR.CTRY,
      },
      segment: r.ACCT_TYPE === "C" ? "business" : "individual",
    };
  }
}
```

El registro cumple el papel del bus de desacoplar a los consumidores de la ubicación del proveedor y de aplicar una política común:

```typescript
interface ServiceContracts {
  "customer/v1": CustomerServiceV1;
}

interface CallContext { callerId: string; correlationId: string; scopes: readonly string[] }

class ServiceRegistry {
  private readonly providers = new Map<keyof ServiceContracts, ServiceContracts[keyof ServiceContracts]>();

  register<K extends keyof ServiceContracts>(name: K, provider: ServiceContracts[K]): void {
    this.providers.set(name, provider);
  }

  resolve<K extends keyof ServiceContracts>(name: K, ctx: CallContext): ServiceContracts[K] {
    if (!ctx.scopes.includes(name)) throw new ServiceFault("INVALID_REQUEST", `${ctx.callerId} may not call ${name}`);
    const provider = this.providers.get(name) as ServiceContracts[K] | undefined;
    if (!provider) throw new ServiceFault("UNAVAILABLE", `No provider registered for ${name}`);
    console.info(JSON.stringify({ event: "service-call", service: name, caller: ctx.callerId, correlationId: ctx.correlationId }));
    return provider;
  }
}

// Wiring, done once by the integration team.
declare const crmClient: CrmClient;
const registry = new ServiceRegistry();
registry.register("customer/v1", new CrmCustomerProvider(crmClient));

// A consumer: the agent portal knows the contract, not the CRM.
async function showCustomerHeader(customerId: string): Promise<string> {
  const customers = registry.resolve("customer/v1", {
    callerId: "agent-portal",
    correlationId: crypto.randomUUID(),
    scopes: ["customer/v1"],
  });
  const c = await customers.getCustomer({ customerId });
  return `${c.legalName} (${c.segment}), ${c.postalAddress.city}, ${c.postalAddress.region}`;
}
```

Si más adelante la empresa mueve a los clientes del CRM a una plataforma nueva, escribe un proveedor nuevo para `customer/v1` y cambia un registro. Ningún portal cambia. Esa capacidad de reemplazo, más un solo lugar para la seguridad y la auditoría, es lo que compra SOA.

## Cuándo usarlo

- Debes integrar muchos sistemas existentes y heterogéneos (software empaquetado, mainframes, plataformas de empresas adquiridas) que no puedes reescribir.
- La misma capacidad de negocio está duplicada entre aplicaciones y quieres una sola implementación gobernada.
- Varios canales (web, móvil, socios, centro de atención telefónica) necesitan las mismas capacidades.
- Necesitas una política transversal consistente: autenticación, auditoría, seguridad a nivel de mensaje y registros regulatorios entre sistemas.
- Socios u otros departamentos consumen tus capacidades y necesitan contratos estables, documentados y versionados, un [Servicio de host abierto](../servicio-de-host-abierto/) con un [Lenguaje publicado](../lenguaje-publicado/).

## Cuándo no usarlo

- Estás construyendo un solo producto con un puñado de equipos que quieren desplegar de forma independiente. La [Arquitectura de microservicios](../arquitectura-de-microservicios/) o un [Monolito modular](../monolito-modular/) encajan mejor, sin infraestructura de integración central.
- La capa de integración se volvería el lugar donde vive la lógica de negocio. Un bus lleno de scripts de orquestación y transformaciones se convierte en un cuello de botella del que es dueño un solo equipo y en un punto único de falla.
- Un modelo canónico para toda la empresa tendría que satisfacer a todos los departamentos a la vez. Ponerse de acuerdo en un solo «cliente» para ventas, siniestros y facturación puede atorar un programa durante años; los mapeos de [Contexto delimitado](../contexto-delimitado/) suelen ser más baratos.
- La reutilización es especulativa. Diseñar servicios de entidad genéricos para consumidores que todavía no existen agrega contratos y gobernanza para nada.
- La baja latencia importa y los servicios se llamarían en cadenas síncronas largas a través de un concentrador central.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Integra sistemas heredados y empaquetados sin reescribirlos | El bus central y la gobernanza pueden volverse un cuello de botella para la entrega |
| Una sola implementación de cada capacidad de negocio, ampliamente reutilizada | Los servicios compartidos acoplan los calendarios de publicación y la disponibilidad de sus consumidores |
| Los consumidores quedan aislados de la tecnología y la ubicación del proveedor | Ponerse de acuerdo en los modelos canónicos es lento y acaban en el mínimo común denominador |
| Seguridad, auditoría y monitoreo uniformes en la capa de integración | Los estándares y las herramientas pesados (históricamente SOAP y WS-*) agregan costo y latencia |
| Los contratos hacen que las capacidades sean descubribles para el resto de la organización | La lógica en el bus es difícil de probar, versionar y asignar a un dueño |

La tensión central está entre la reutilización y la autonomía. SOA apuesta a que compartir capacidades y modelos en toda la empresa reduce la duplicación y la inconsistencia, y lo logra. El costo es que cada servicio compartido y cada esquema compartido se vuelve un punto de coordinación: cambiarlo significa negociar con todos sus consumidores. A muchas iniciativas de SOA les costó menos la tecnología que este costo de coordinación, y los microservicios fueron en parte una reacción a él. Elige SOA donde el problema real sea la integración a través de fronteras organizacionales, mantén delgado el bus (enrutamiento, transformación y seguridad, no reglas de negocio) y deja que los contratos, y no las bases de datos compartidas, carguen con el acoplamiento.

## Notas de implementación

- **Diseña primero los contratos.** Ponte de acuerdo en el contrato, sus fallas y su versionado antes de implementar el proveedor. Diseñar primero el contrato evita que se filtren los detalles internos del proveedor.
- **Versiona de forma explícita.** Pon la versión en el nombre o el espacio de nombres del servicio, ejecuta las versiones vieja y nueva lado a lado, y retira las viejas según un calendario publicado (ver [Versionado de API](../versionado-de-api/) y [Deprecación de API](../deprecación-de-api/)).
- **Mantén el bus «tonto» donde puedas.** El enrutamiento, el puente entre protocolos y la traducción de formatos pertenecen a la capa de integración; las reglas de precios y los flujos de aprobación no. Cuando un proceso necesite coordinación, hazlo un servicio de tarea explícito o una [Orquestación](../orquestación/) con su propio dueño y sus propias pruebas.
- **Cuida la granularidad.** Los servicios de grano fino llamados en cadenas síncronas largas multiplican la latencia y las fallas. Las operaciones gruesas, de estilo documento («obtener resumen del cliente»), viajan mejor que las conversacionales.
- **No compartas bases de datos detrás de los servicios.** Si dos servicios leen las mismas tablas, el contrato es decorativo y tienes un [Monolito distribuido](../monolito-distribuido/) con pasos extra.
- **Presupuesta la gobernanza.** Un registro que nadie mantiene y contratos que nadie revisa se deterioran rápido. Asigna un dueño a cada servicio.

## Usos conocidos

- Los productos de bus de servicios empresarial como MuleSoft Anypoint, IBM App Connect (antes Integration Bus), Oracle Service Bus y los de código abierto Apache ServiceMix y WSO2 Enterprise Integrator se construyeron para la integración SOA.
- Bancos, aseguradoras, empresas de telecomunicaciones y dependencias de gobierno adoptaron ampliamente SOA en los años 2000 para integrar sus sistemas centrales.
- La decisión de Amazon a principios de los años 2000 de exigir que los equipos expusieran su funcionalidad solo mediante interfaces de servicio, tal como la describe el muy difundido memorando de «plataformas» de Steve Yegge de 2011, se cita a menudo como un mandato orientado a servicios influyente.

## Patrones relacionados

- [Arquitectura de microservicios](../arquitectura-de-microservicios/): el estilo sucesor; servicios más pequeños que se despliegan de forma independiente, con sus propios datos e infraestructura ligera.
- [Bus de mensajes](../bus-de-mensajes/): la columna vertebral de integración que implementa un ESB.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): el formato de mensaje compartido que suelen adoptar los programas de SOA.
- [Intermediario de mensajes](../intermediario-de-mensajes/): el enrutamiento y la transformación centrales, una de las tareas del ESB.
- [Servicio de host abierto](../servicio-de-host-abierto/) y [Lenguaje publicado](../lenguaje-publicado/): la visión del diseño guiado por el dominio de un contrato de servicio bien definido.
- [Orquestación](../orquestación/): cómo los servicios de tarea componen los servicios de entidad.
- [Monolito distribuido](../monolito-distribuido/): en lo que se convierte SOA cuando los servicios comparten bases de datos o deben publicarse juntos.
- [Capa anticorrupción](../capa-anticorrupción/): la traducción que hace un adaptador de proveedor alrededor de un sistema heredado.

## Referencias y lecturas adicionales

- Thomas Erl, *SOA Design Patterns*, Prentice Hall, 2009. <https://www.informit.com/store/soa-design-patterns-9780136135166>
- Thomas Erl, *Service-Oriented Architecture: Concepts, Technology, and Design*, Prentice Hall, 2005.
- Thomas Erl, *SOA Principles of Service Design*, Prentice Hall, 2007. El origen de los principios de orientación a servicios resumidos arriba.
- OASIS, «Reference Model for Service Oriented Architecture 1.0», OASIS Standard, 2006. <https://docs.oasis-open.org/soa-rm/v1.0/soa-rm.pdf>
- Martin Fowler, «ServiceOrientedAmbiguity», martinfowler.com, 2005. <https://martinfowler.com/bliki/ServiceOrientedAmbiguity.html>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- Mark Richards y Neal Ford, *Fundamentals of Software Architecture*, O'Reilly Media, 2020. Incluye un capítulo sobre la arquitectura orientada a servicios impulsada por orquestación.
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. Explica cómo se relacionan los microservicios con SOA. <https://martinfowler.com/articles/microservices.html>
- Wikipedia, «Service-oriented architecture». <https://en.wikipedia.org/wiki/Service-oriented_architecture>
