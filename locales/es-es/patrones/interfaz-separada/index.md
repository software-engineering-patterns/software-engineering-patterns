---
title: Interfaz separada
slug: interfaz-separada
category: enterprise-application
kind: pattern
summary: Declara una interfaz en un paquete e impleméntala en otro, para que el código que usa la interfaz nunca dependa del paquete que la implementa.
aliases:
  - Separated Interface
tags:
  - poeaa
  - modularity
  - dependency-management
  - interfaces
related:
  - principio-de-inversión-de-dependencias
  - plugin
  - inyección-de-dependencias
  - arquitectura-hexagonal
  - pasarela
  - stub-de-servicio
  - registro
  - principio-de-dependencias-acíclicas
---
# Interfaz separada

## Resumen

La interfaz separada pone una interfaz en un paquete distinto del de su implementación. Normalmente la interfaz vive junto al código que la llama (a menudo el dominio), y la implementación vive en un paquete externo que depende del dominio, y no al revés. El patrón convierte una dependencia que apunta en la dirección equivocada en una que apunta en la correcta, sin cambiar lo que pasa en tiempo de ejecución.

## Intención

Reducir el acoplamiento entre paquetes permitiendo que un cliente dependa solo de una interfaz de la que es dueño, mientras la implementación, y todo lo que la implementación arrastra, está en un paquete que el cliente nunca importa.

## Problema

Imagina un módulo de facturación dentro de un sistema de comercio más grande. Cuando se emite una factura, facturación debe entregársela al cliente. La primera implementación es la obvia: el `InvoiceService` importa el cliente de correo del equipo, que envuelve la API HTTP de un proveedor externo de correo, y lo llama directamente.

Meses después, los costes de esa importación son visibles:

- El paquete de facturación ahora depende del paquete de correo, que depende de una biblioteca HTTP, de un motor de plantillas y de la configuración del proveedor. Compilar o probar facturación implica compilar todo eso.
- El paquete de correo necesita `Invoice` para generar el mensaje, así que importa facturación. Ahora tienes un [ciclo de dependencias](https://en.wikipedia.org/wiki/Circular_dependency) entre dos paquetes, y la herramienta de compilación o el bundler empieza a advertir sobre importaciones circulares. (El catálogo lo llama [Dependencia circular](../dependencia-circular/).)
- Finanzas quiere que las facturas se entreguen por un portal de clientes para algunos clientes y por correo postal para otros. Cada canal nuevo implica editar facturación.
- Las pruebas unitarias de la facturación o envían correos reales o parchean las importaciones de módulos, lo cual es frágil.

A las reglas de negocio de facturación no les importa cómo viaja una factura. Les importa que se entregue y enterarse de la referencia de entrega. La dependencia apunta del código estable y valioso hacia la infraestructura volátil, lo cual está al revés.

## Contexto y fuerzas

- **Los paquetes tienen direcciones de dependencia.** Quieres que el código estable y de alto valor (las reglas de dominio) no dependa de nada volátil, como dice el [Principio de dependencias estables](../principio-de-dependencias-estables/).
- **Algunas llamadas aun así deben ir hacia fuera.** El código de dominio realmente necesita enviar correos, obtener tipos de cambio o escribir archivos.
- **Los ciclos son caros.** Un ciclo entre paquetes significa que deben compilarse, versionarse y razonarse juntos, cosa que prohíbe el [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/).
- **Las implementaciones se multiplican.** La de producción, los falsos de prueba y los proveedores alternativos quieren cumplir el mismo contrato.
- **Alguien aun así debe crear la implementación.** Quitar la importación del cliente significa que otro lugar del sistema tiene que conocer la clase concreta.
- **La indirección cuesta tiempo de lectura.** «Ir a la definición» sobre una interfaz muestra el contrato, no el código que se ejecuta.

## Solución

Define una interfaz para la capacidad que necesita el cliente y pon esa interfaz en el paquete del cliente (o, cuando varios clientes la comparten, en un paquete pequeño propio). Pon la implementación en un paquete distinto que dependa del paquete de la interfaz. En tiempo de ejecución, el cliente recibe una instancia de la implementación, tipada como la interfaz, de algo que está fuera de ambos: un argumento del constructor conectado en una raíz de composición, una fábrica, una búsqueda de [Plugin](../plugin/) o un [Registro](../registro/).

Los participantes son:

- **Cliente**: el código que necesita la capacidad, como `InvoiceService` en el paquete de facturación.
- **Interfaz separada**: el contrato, como `InvoiceDelivery`, declarado donde el cliente puede importarlo sin importar nada más.
- **Implementación**: una o más clases en otros paquetes, como `EmailInvoiceDelivery`, que importan la interfaz y la implementan.
- **Ensamblador**: el código que elige una implementación y se la entrega al cliente. Fowler señala que este es el acoplamiento que queda: algo tiene que conocer la clase concreta, y el patrón funciona mejor cuando ese algo es un solo lugar, el más externo.

Esta es la mitad de empaquetado del [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/). El principio dice que los módulos de alto nivel no deberían depender de los de bajo nivel, y que ambos deberían depender de abstracciones de las que es dueño el lado de alto nivel. La interfaz separada es la jugada concreta que lo logra en tu estructura de carpetas, y es el mecanismo detrás de cada «puerto» de la [Arquitectura hexagonal](../arquitectura-hexagonal/).

## Estructura

```mermaid
flowchart LR
    subgraph billing["package: billing"]
        InvoiceService --> InvoiceDelivery["«interface» InvoiceDelivery"]
    end
    subgraph email["package: email-delivery"]
        EmailInvoiceDelivery
    end
    subgraph app["package: app (composition root)"]
        main
    end
    EmailInvoiceDelivery -. implements .-> InvoiceDelivery
    email --> billing
    app --> billing
    app --> email
```

Facturación es dueña tanto del servicio como de la interfaz, y no importa nada de los otros paquetes. El paquete de entrega por correo importa facturación para implementar la interfaz y para leer el tipo `Invoice`. El paquete de la aplicación importa ambos y los conecta. Cada flecha apunta hacia facturación, así que facturación puede compilarse, probarse y razonarse por sí sola.

## Ejemplo

El ejemplo usa un monorepo de TypeScript con tres paquetes de workspace. Las rutas de archivo en los comentarios muestran dónde vive cada pieza; lo importante son las rutas de importación.

El paquete de facturación declara lo que necesita, en su propio vocabulario:

```typescript
// packages/billing/src/invoice.ts
export interface Invoice {
  readonly number: string;
  readonly customerEmail: string;
  readonly customerName: string;
  readonly totalCents: number;
  readonly currency: string;
  readonly dueDate: Date;
}

// packages/billing/src/invoice-delivery.ts  (the separated interface)
export interface DeliveryReceipt {
  readonly channel: "email" | "portal" | "post";
  readonly reference: string;
}

export interface InvoiceDelivery {
  deliver(invoice: Invoice): Promise<DeliveryReceipt>;
}

// packages/billing/src/invoice-service.ts
import type { Invoice } from "./invoice.js";
import type { InvoiceDelivery, DeliveryReceipt } from "./invoice-delivery.js";

export interface InvoiceLog {
  markIssued(invoiceNumber: string, receipt: DeliveryReceipt): Promise<void>;
}

export class InvoiceService {
  constructor(private readonly delivery: InvoiceDelivery, private readonly log: InvoiceLog) {}

  async issue(invoice: Invoice): Promise<DeliveryReceipt> {
    if (invoice.totalCents <= 0) throw new Error(`Invoice ${invoice.number} has no amount due`);
    const receipt = await this.delivery.deliver(invoice);
    await this.log.markIssued(invoice.number, receipt);
    return receipt;
  }
}

// packages/billing/src/index.ts
export type { Invoice } from "./invoice.js";
export type { InvoiceDelivery, DeliveryReceipt } from "./invoice-delivery.js";
export { InvoiceService, type InvoiceLog } from "./invoice-service.js";
```

Nada en facturación menciona HTTP, proveedores de correo ni plantillas. La implementación vive en un paquete que depende de facturación:

```typescript
// packages/email-delivery/src/email-invoice-delivery.ts
import type { Invoice, InvoiceDelivery, DeliveryReceipt } from "@acme/billing";

export interface EmailApiConfig {
  baseUrl: string;
  apiKey: string;
  fromAddress: string;
}

export class EmailInvoiceDelivery implements InvoiceDelivery {
  constructor(private readonly config: EmailApiConfig) {}

  async deliver(invoice: Invoice): Promise<DeliveryReceipt> {
    const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency })
      .format(invoice.totalCents / 100);

    const response = await fetch(new URL("/v1/messages", this.config.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.config.apiKey}` },
      body: JSON.stringify({
        from: this.config.fromAddress,
        to: invoice.customerEmail,
        subject: `Invoice ${invoice.number}`,
        text: `Hello ${invoice.customerName}, your invoice for ${amount} is due ${invoice.dueDate.toDateString()}.`,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Email provider rejected invoice ${invoice.number}: ${response.status}`);

    const { id } = (await response.json()) as { id: string };
    return { channel: "email", reference: id };
  }
}
```

El paquete de la aplicación es el único lugar que conoce ambos lados. Elige una implementación y la inyecta:

```typescript
// packages/app/src/main.ts
import { InvoiceService, type InvoiceLog } from "@acme/billing";
import { EmailInvoiceDelivery } from "@acme/email-delivery";

declare const invoiceLog: InvoiceLog; // backed by the database in the real app

const delivery = new EmailInvoiceDelivery({
  baseUrl: "https://api.mail-provider.example",
  apiKey: "loaded-from-secret-store",
  fromAddress: "billing@acme.example",
});

const invoices = new InvoiceService(delivery, invoiceLog);

const receipt = await invoices.issue({
  number: "INV-2026-0042",
  customerEmail: "pat@example.com",
  customerName: "Pat",
  totalCents: 12_950,
  currency: "USD",
  dueDate: new Date("2026-12-31"),
});
console.log(receipt); // { channel: "email", reference: "msg_..." }
```

Las pruebas de facturación nunca cargan el paquete de correo. Basta con un falso que implemente la misma interfaz, que es el patrón [Stub de servicio](../stub-de-servicio/):

```typescript
// packages/billing/test/invoice-service.test.ts
import { InvoiceService, type InvoiceDelivery, type Invoice } from "../src/index.js";

const sent: Invoice[] = [];
const fakeDelivery: InvoiceDelivery = {
  deliver: async (invoice) => {
    sent.push(invoice);
    return { channel: "email", reference: "test-1" };
  },
};
const service = new InvoiceService(fakeDelivery, { markIssued: async () => {} });
// await service.issue(sampleInvoice); then assert on sent
```

Cuando finanzas pide la entrega por portal, un nuevo `PortalInvoiceDelivery` va en su propio paquete, y la raíz de composición elige por cliente. Facturación no cambia y nunca se entera de que el portal existe.

## Cuándo usarlo

- Un paquete de dominio o de aplicación necesita llamar a infraestructura (correo, pagos, almacenamiento, una API de terceros) y quieres que el dominio se mantenga libre de las dependencias de esa infraestructura.
- Dos paquetes empezaron a importarse mutuamente y necesitas romper el ciclo.
- Esperas varias implementaciones de una capacidad: la de producción, los falsos de prueba y proveedores alternativos.
- La implementación es pesada de compilar o cargar (drivers nativos, SDKs grandes), y quieres que el cliente compile y se pruebe sin ella.
- Estás publicando una biblioteca o un framework y quieres que terceros proporcionen implementaciones de los contratos que defines.

## Cuándo no usarlo

- El cliente y la implementación viven en el mismo paquete y siempre cambian juntos. Una interfaz separada de su única implementación por nada más que un archivo agrega ceremonia y ningún desacoplamiento.
- La dependencia ya apunta en la dirección correcta: el código de aplicación que llama a una biblioteca estable y de propósito general (una biblioteca de fechas, un analizador JSON) no necesita una interfaz propia.
- Hay una sola implementación, ningún problema con las pruebas y ninguna segunda implementación realista. Espera a que aparezca alguna de esas cosas; esto es [No vas a necesitarlo](../no-vas-a-necesitarlo/).
- La «interfaz» simplemente reflejaría el SDK de un proveedor método por método. Eso solo mueve el acoplamiento; define el contrato en los términos del cliente, o envuelve primero al proveedor en una [Pasarela](../pasarela/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las dependencias apuntan hacia el código estable; el cliente se compila y se prueba solo | Un tipo más, y a menudo un paquete más, que nombrar y mantener |
| Rompe los ciclos entre paquetes | La clase concreta aun así debe elegirse en algún lugar, lo que requiere código de conexión o un contenedor |
| Muchas implementaciones, incluidos los falsos de prueba, pueden cumplir un contrato | Navegar de quien llama al código que se ejecuta lleva un salto extra |
| El contrato está redactado en el vocabulario del cliente, no del proveedor | Una interfaz diseñada demasiado pronto tiende a encajar con la primera implementación y con nada más |
| Los paquetes de implementación pueden intercambiarse o cargarse de forma selectiva | Las fronteras entre paquetes deben hacerse cumplir, o alguien importará la implementación directamente |

La tensión central está entre el desacoplamiento y lo directo. Cada interfaz separada le compra independencia al cliente al coste de una abstracción extra y un paso de ensamblado. La recompensa es grande cuando el cliente es valioso y estable y la implementación es volátil o pesada, lo que describe casi cualquier llamada del dominio a la infraestructura. Es casi nula cuando ambos lados son pequeños y cambian juntos. Pregúntate hacia dónde quieres que apunte la flecha, e introduce la interfaz solo donde la flecha actual apunta en la dirección equivocada.

## Notas de implementación

- **Deja que el cliente sea dueño del contrato.** Nombra los métodos en los términos del cliente (`deliver(invoice)`), no en los del proveedor (`postMessage(payload)`). Esto mantiene estable la interfaz cuando cambias de proveedor.
- **Elige dónde vive la interfaz.** En el paquete del cliente es la opción por defecto. Muévela a un paquete de contratos aparte y diminuto cuando varios clientes no relacionados la usan o cuando las implementaciones no deberían depender de todo el cliente.
- **Usa importaciones de solo tipos.** En TypeScript, `import type` garantiza que el paquete de la implementación necesite el paquete del cliente solo en tiempo de compilación para la interfaz, lo que mantiene pequeños los bundles y evita sorpresas en el orden de carga.
- **Haz cumplir la frontera.** Una regla de lint (por ejemplo, `import/no-restricted-paths` de eslint-plugin-import) o un verificador de dependencias en CI evita que alguien importe la implementación de vuelta en el cliente.
- **Mantén el ensamblado en un solo lugar.** La [Inyección de dependencias](../inyección-de-dependencias/) mediante constructores, conectada en una raíz de composición, es el ensamblador más simple. Un [Plugin](../plugin/) lee la configuración para elegir la implementación; un [Registro](../registro/) o un [Localizador de servicios](../localizador-de-servicios/) permite que el cliente la busque, al coste de una dependencia oculta.
- **Mantén estrechas las interfaces.** Una interfaz por cada capacidad que necesita el cliente, no una interfaz para todo lo que ofrece un proveedor. Este es el [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/).
- **No separes cada clase.** Los objetos de dominio que llaman a otros objetos de dominio del mismo paquete no necesitan una interfaz.

## Usos conocidos

- JDBC: las interfaces de `java.sql` (`Connection`, `Statement`, `ResultSet`) vienen con la plataforma Java, y el driver de cada proveedor de bases de datos las implementa en un artefacto aparte. Las aplicaciones compilan solo contra las interfaces.
- SLF4J: el código de las aplicaciones y las bibliotecas depende del artefacto `slf4j-api`, y la implementación del registro (Logback, Log4j y otras) se proporciona por separado en el momento del despliegue.
- OpenTelemetry: la especificación separa los paquetes de API, de los que dependen las bibliotecas instrumentadas, de los paquetes del SDK, que las aplicaciones instalan para recolectar y exportar realmente la telemetría.
- La guía de revisión de código de Go recomienda que las interfaces generalmente pertenezcan al paquete que usa valores del tipo de la interfaz, no al paquete que las implementa, lo cual es este patrón como convención del lenguaje.
- Los puertos de la arquitectura hexagonal son interfaces separadas de las que es dueño el núcleo de la aplicación, con adaptadores que las implementan en paquetes externos.

## Patrones relacionados

- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): el principio; la interfaz separada es la técnica de empaquetado que lo aplica.
- [Plugin](../plugin/): elige la implementación de una interfaz separada a partir de la configuración al arrancar en lugar de en el código.
- [Inyección de dependencias](../inyección-de-dependencias/): la forma más común de entregarle la implementación al cliente.
- [Arquitectura hexagonal](../arquitectura-hexagonal/): aplica sistemáticamente las interfaces separadas como puertos alrededor del núcleo de la aplicación.
- [Pasarela](../pasarela/): la implementación detrás de una interfaz separada a menudo es una pasarela a un sistema externo.
- [Stub de servicio](../stub-de-servicio/): una implementación de prueba de una interfaz separada que elimina una dependencia lenta o no disponible.
- [Registro](../registro/): una forma de que el cliente encuentre una implementación en tiempo de ejecución sin importarla.
- [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/): las interfaces separadas son la herramienta estándar para romper ciclos entre paquetes.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, «Separated Interface». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Separated Interface», resumen del catálogo en martinfowler.com. <https://martinfowler.com/eaaCatalog/separatedInterface.html>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. El Principio de inversión de dependencias y los principios de paquetes, incluido el Principio de dependencias acíclicas.
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. Los principios de componentes y la regla de dependencias.
- Alistair Cockburn, «Hexagonal Architecture». <https://alistair.cockburn.us/hexagonal-architecture>
- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», martinfowler.com, 2004. Explica cómo se ensamblan las implementaciones detrás de las interfaces. <https://martinfowler.com/articles/injection.html>
- The Go Authors, «Go Code Review Comments», sección «Interfaces». <https://go.dev/wiki/CodeReviewComments>
- Manual de usuario de SLF4J. <https://www.slf4j.org/manual.html>
- OpenTelemetry, «Overview» (especificación), que describe la separación entre la API y el SDK. <https://opentelemetry.io/docs/specs/otel/overview/>
- Wikipedia, «Dependency inversion principle». <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
