---
title: Principio de inversión de dependencias
slug: principio-de-inversión-de-dependencias
category: principles
kind: principle
summary: Haz que la política de alto nivel sea dueña de las abstracciones que necesita, y que los detalles de bajo nivel como las bases de datos y las API dependan de esas abstracciones, y no al revés.
aliases:
  - DIP
  - Dependency Inversion Principle
tags:
  - solid
  - architecture
  - coupling
  - abstraction
related:
  - inyección-de-dependencias
  - inversión-de-control
  - arquitectura-hexagonal
  - arquitectura-limpia
  - interfaz-separada
  - principio-de-segregación-de-interfaces
  - principio-de-abstracciones-estables
  - principio-de-hollywood
---
# Principio de inversión de dependencias

## Resumen

El Principio de inversión de dependencias (DIP, por sus siglas en inglés) dice que las partes importantes de tu sistema, las reglas de negocio, no deberían depender de las partes reemplazables, como la base de datos, el broker de mensajes o el SDK de un proveedor. Ambas deberían depender de una abstracción, y esa abstracción le pertenece al lado del negocio. Así, la dependencia en el código fuente apunta desde los detalles hacia la política, en sentido opuesto a como fluye el control en tiempo de ejecución. Esa inversión es la «inversión».

## Enunciado

El enunciado en dos partes de Robert C. Martin es:

> A. Los módulos de alto nivel no deberían depender de los módulos de bajo nivel. Ambos deberían depender de abstracciones.
>
> B. Las abstracciones no deberían depender de los detalles. Los detalles deberían depender de las abstracciones.

Es la «D» de SOLID. La parte A trata de la dirección de las dependencias entre módulos. La parte B trata de lo que puede mencionar una abstracción: una interfaz para guardar pedidos debería hablar de pedidos, no de filas SQL ni de códigos de estado HTTP.

## Origen

Martin introdujo el principio en un artículo de 1996 en *C++ Report*, «The Dependency Inversion Principle», y lo desarrolló en *Agile Software Development* (2002). Lo contrastó con el estilo tradicional en capas del diseño estructurado, en el que un módulo de política de nivel superior llama a módulos de nivel medio, que llaman a módulos utilitarios de bajo nivel, y cada capa importa la de abajo. En ese estilo, un cambio en un módulo de bajo nivel puede obligar a cambios hasta lo más alto, y la política de alto nivel no se puede reutilizar sin arrastrar sus utilidades.

Martin observó que los programas orientados a objetos bien diseñados invierten esto: la política declara una interfaz, y la utilidad la implementa. Más tarde lo convirtió en la columna vertebral de *Clean Architecture* (2017) como la «Regla de dependencia»: las dependencias del código fuente apuntan solo hacia dentro, hacia la política de nivel superior. La [Arquitectura hexagonal](../arquitectura-hexagonal/) (puertos y adaptadores) de Alistair Cockburn y la [Arquitectura de cebolla](../arquitectura-de-cebolla/) de Jeffrey Palermo son expresiones arquitectónicas de la misma idea.

## Explicación

Cada llamada a una función tiene dos direcciones: la dirección del control (quién llama a quién en tiempo de ejecución) y la dirección de la dependencia en el código fuente (quién importa a quién). En el código ingenuo apuntan hacia el mismo lado. `OrderService` llama a `PostgresOrderTable`, así que `order-service.ts` importa `postgres-order-table.ts`. La regla de negocio ahora sabe de Postgres.

El DIP mantiene igual la llamada en tiempo de ejecución y da la vuelta a la importación. El módulo de pedidos declara una interfaz `OrderRepository` en sus propios términos. El módulo de Postgres importa esa interfaz y la implementa. En tiempo de ejecución, `OrderService` todavía llama al código de Postgres. En tiempo de compilación, el código de Postgres depende del módulo de pedidos, y el módulo de pedidos no depende de nada de infraestructura.

¿Por qué tomarse esta molestia?

- **Estabilidad.** La política de negocio cambia por razones de negocio. La infraestructura cambia por razones técnicas: una actualización de biblioteca, una migración de base de datos, un proveedor de nube nuevo. El DIP evita que el vaivén técnico se propague a la política.
- **Facilidad de prueba.** La política que depende de una abstracción se puede probar con una implementación en memoria, en milisegundos, sin red.
- **Aplazamiento.** Puedes escribir y probar las reglas de negocio antes de decidir qué base de datos o qué cola usar.
- **Reutilización y reemplazo.** La misma política se puede ejecutar con detalles distintos: un proveedor de pagos real en producción, un sandbox en staging.

La palabra «abstracción» es fácil de malinterpretar. Una interfaz generada a partir de una clase concreta, con los mismos nombres de métodos y los mismos tipos específicos del proveedor, no invierte nada. La parte B importa: la abstracción debe tener la forma de las necesidades del módulo de alto nivel y expresarse en su vocabulario. La propiedad también importa. Si la interfaz vive en el paquete de infraestructura, la política todavía importa infraestructura. La interfaz debería vivir con la política, un patrón que Martin Fowler llama [Interfaz separada](../interfaz-separada/).

El DIP se confunde fácilmente con tres ideas cercanas:

- **La [Inyección de dependencias](../inyección-de-dependencias/)** es una técnica: un objeto recibe sus colaboradores desde fuera en lugar de construirlos. Es la forma habitual de aportar implementaciones de abstracciones invertidas, aunque puedes inyectar clases concretas y no invertir nada.
- **La [Inversión de control](../inversión-de-control/)** es la idea más amplia de que un framework llama a tu código en lugar de que tu código llame a una biblioteca, a menudo resumida como el [Principio de Hollywood](../principio-de-hollywood/): «no nos llames, nosotros te llamamos».
- **El DIP** es una regla sobre la dirección de las dependencias del código fuente y sobre quién es dueño de las abstracciones.

## Ejemplo

Un flujo de cumplimiento de pedidos decide cómo enviar los pedidos pagados. La primera versión importa la infraestructura directamente.

```typescript
// fulfillment/fulfill-order.ts (before)
import { Pool } from "pg";
import { ShipFastClient } from "shipfast-sdk";
import nodemailer from "nodemailer";

export class FulfillOrder {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  private readonly carrier = new ShipFastClient({ apiKey: process.env.SHIPFAST_KEY! });
  private readonly mail = nodemailer.createTransport({ host: "smtp.internal" });

  async run(orderId: string): Promise<void> {
    const { rows } = await this.pool.query("SELECT * FROM orders WHERE id = $1", [orderId]);
    const order = rows[0];
    if (order.status !== "paid") return;
    const weight = order.items.reduce((g: number, i: any) => g + i.weight_grams * i.qty, 0);
    const label = await this.carrier.createLabel({ to: order.shipping_address, grams: weight, service: weight > 20_000 ? "FREIGHT" : "PARCEL" });
    await this.pool.query("UPDATE orders SET status = 'shipped', tracking = $2 WHERE id = $1", [orderId, label.trackingNumber]);
    await this.mail.sendMail({ to: order.email, subject: "Your order shipped", text: label.trackingUrl });
  }
}
```

La regla de negocio aquí es pequeña y valiosa: solo se envían los pedidos pagados, los pedidos pesados van por carga, el cliente recibe un enlace de rastreo. Está enterrada entre nombres de columnas SQL, los tipos del SDK de un proveedor y SMTP. No puedes probarla sin una base de datos, un sandbox de la empresa de transporte y un servidor de correo. Cambiar de empresa de transporte significa editar la política de cumplimiento.

Después de la inversión, el módulo de cumplimiento declara lo que necesita, en su propio lenguaje.

```typescript
// fulfillment/ports.ts: owned by the high-level module
export interface OrderItem { sku: string; weightGrams: number; quantity: number }
export interface Address { name: string; line1: string; city: string; postalCode: string; country: string }
export interface FulfillableOrder {
  id: string;
  status: "pending" | "paid" | "shipped" | "canceled";
  customerEmail: string;
  shipTo: Address;
  items: OrderItem[];
}

export interface Orders {
  find(orderId: string): Promise<FulfillableOrder | undefined>;
  markShipped(orderId: string, trackingNumber: string): Promise<void>;
}

export type ServiceLevel = "parcel" | "freight";
export interface Shipment { trackingNumber: string; trackingUrl: string }

export interface Carrier {
  ship(to: Address, totalGrams: number, level: ServiceLevel): Promise<Shipment>;
}

export interface CustomerNotifier {
  orderShipped(email: string, orderId: string, shipment: Shipment): Promise<void>;
}
```

```typescript
// fulfillment/fulfill-order.ts: pure policy, no infrastructure imports
const FREIGHT_THRESHOLD_GRAMS = 20_000;

export class FulfillOrder {
  constructor(
    private readonly orders: Orders,
    private readonly carrier: Carrier,
    private readonly notifier: CustomerNotifier,
  ) {}

  async run(orderId: string): Promise<"shipped" | "skipped"> {
    const order = await this.orders.find(orderId);
    if (!order || order.status !== "paid") return "skipped";

    const grams = order.items.reduce((sum, i) => sum + i.weightGrams * i.quantity, 0);
    const level: ServiceLevel = grams > FREIGHT_THRESHOLD_GRAMS ? "freight" : "parcel";

    const shipment = await this.carrier.ship(order.shipTo, grams, level);
    await this.orders.markShipped(order.id, shipment.trackingNumber);
    await this.notifier.orderShipped(order.customerEmail, order.id, shipment);
    return "shipped";
  }
}
```

Los detalles dependen de las abstracciones de la política. Un [Adaptador](../adaptador/) traduce entre el puerto y el proveedor.

```typescript
// infrastructure/shipfast-carrier.ts: imports fulfillment, never the reverse
interface ShipFastApi {
  createLabel(req: { to: Address; grams: number; service: "PARCEL" | "FREIGHT" }): Promise<{
    trackingNumber: string;
    trackingUrl: string;
  }>;
}

export class ShipFastCarrier implements Carrier {
  constructor(private readonly api: ShipFastApi) {}

  async ship(to: Address, totalGrams: number, level: ServiceLevel): Promise<Shipment> {
    const label = await this.api.createLabel({
      to,
      grams: totalGrams,
      service: level === "freight" ? "FREIGHT" : "PARCEL",
    });
    return { trackingNumber: label.trackingNumber, trackingUrl: label.trackingUrl };
  }
}
```

La raíz de composición, normalmente `main.ts`, es el único lugar que conoce cada tipo concreto. Las pruebas usan implementaciones en memoria de los mismos puertos.

```typescript
// test/fulfill-order.test.ts
class InMemoryOrders implements Orders {
  readonly trackingNumbers = new Map<string, string>();
  constructor(private readonly byId = new Map<string, FulfillableOrder>()) {}
  async find(id: string) { return this.byId.get(id); }
  async markShipped(id: string, trackingNumber: string) {
    const o = this.byId.get(id);
    if (o) this.byId.set(id, { ...o, status: "shipped" });
    this.trackingNumbers.set(id, trackingNumber);
  }
}

const shipped: ServiceLevel[] = [];
const fakeCarrier: Carrier = {
  ship: async (_to, _grams, level) => {
    shipped.push(level);
    return { trackingNumber: "TRK1", trackingUrl: "https://track.example/TRK1" };
  },
};
const silentNotifier: CustomerNotifier = { orderShipped: async () => {} };

const orders = new InMemoryOrders(new Map([["o-1", {
  id: "o-1", status: "paid", customerEmail: "ana@example.com",
  shipTo: { name: "Ana", line1: "1 Main St", city: "Springfield", postalCode: "12345", country: "US" },
  items: [{ sku: "SOFA-3", weightGrams: 45_000, quantity: 1 }],
}]]));

const outcome = await new FulfillOrder(orders, fakeCarrier, silentNotifier).run("o-1");
console.assert(outcome === "shipped" && shipped[0] === "freight", "heavy orders go by freight");
```

Fíjate en lo que el puerto no contiene: ni constantes de cadena `PARCEL` del proveedor, ni filas SQL, ni opciones de SMTP. Cambiar a otra empresa de transporte significa escribir otro adaptador. `FulfillOrder` y sus pruebas se quedan como están.

## Cuándo usarlo

- Las reglas de negocio dependen de una infraestructura que cambia por sus propias razones: bases de datos, colas, proveedores de pagos o de envíos, servicios de correo, SDK de nube.
- Quieres probar la política del dominio de forma rápida y determinista, sin sistemas externos.
- La elección de un proveedor o una tecnología es incierta o probablemente cambie, y quieres que la decisión sea barata de revertir.
- Varios equipos trabajan por separado en la política y en la infraestructura y necesitan un contrato estable entre ellos.
- Estás construyendo una biblioteca o un framework y quieres que quienes lo usan conecten sus propias implementaciones.

## Cuándo no usarlo

- Aplicaciones CRUD (crear, leer, actualizar, borrar) simples donde hay poca política que proteger, y la «lógica de negocio» es el esquema de la base de datos.
- Dependencias estables y universales, como la biblioteca estándar del lenguaje, `Date` o `Math`. Envolverlas agrega ruido sin protección.
- Scripts de vida corta, prototipos y spikes donde la velocidad para escribir importa más que la capacidad de reemplazo.
- Cuando la única implementación siempre será la actual y probar contra ella es barato, por ejemplo una base de datos embebida que se usa en las pruebas.
- Cuando la abstracción solo reflejaría la API de un proveedor. Eso mueve el acoplamiento sin reducirlo.

## Cómo aplicar el principio

1. **Identifica la política.** Encuentra el código que codifica las decisiones de negocio y la infraestructura que alcanza.
2. **Escribe el puerto desde el punto de vista de la política.** Nómbralo por la necesidad (`Carrier`, `Orders`), usa tipos del dominio e incluye solo las operaciones que llama esta política. Aquí ayuda el [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/).
3. **Ubica la interfaz junto a la política.** El paquete de infraestructura la importa. Verifica con una regla de dependencias en tu compilación o en tu linter que los módulos de dominio nunca importen módulos de infraestructura; una [Función de aptitud de arquitectura](../función-de-aptitud-de-arquitectura/) puede imponer esto automáticamente.
4. **Implementa los adaptadores en el borde.** Traduce entre los tipos del dominio y los tipos del proveedor dentro del adaptador, no en la política.
5. **Cablea en una sola raíz de composición.** Usa la inyección por constructor a mano; recurre a un contenedor solo cuando el grafo de objetos crezca mucho.
6. **Prueba ambos lados.** Prueba unitariamente la política con falsos. Ejecuta pruebas de integración contra cada adaptador con la dependencia real, para que los falsos no se desalineen de la realidad.

## Mal uso y límites

- **Interfaces para todo.** Un `IUserService` con exactamente una implementación `UserService`, creado solo por costumbre, agrega un archivo y un salto en el editor, y no invierte nada si ambos viven en el mismo módulo.
- **Abstracciones con la forma del detalle.** Un `DatabasePort` con `query(sql: string)` filtra el detalle a través de la abstracción y viola la parte B.
- **Propiedad equivocada.** Poner las interfaces en un paquete compartido de «contratos» o de infraestructura puede recrear la dependencia original, ahora con un salto extra.
- **Culto al contenedor.** Depender mucho de contenedores de inyección basados en reflexión puede ocultar el grafo de dependencias. El DIP trata de la estructura; los constructores simples normalmente bastan.
- **Mínimo común denominador.** Una abstracción diseñada para encajar con cualquier proveedor posible puede perder funcionalidades que de verdad necesitas, como transacciones, streaming u operaciones por lotes. Diseña para las necesidades de tu política, no para sustitutos hipotéticos.
- **A veces las abstracciones con fugas son inevitables.** La latencia, los fallos parciales y la semántica de consistencia de la dependencia real siguen importando. Un puerto no puede hacer que una llamada remota se comporte como una local; ver [Abstracción con fugas](../abstracción-con-fugas/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La política de negocio queda aislada del vaivén de la infraestructura | Más tipos, archivos e indirección |
| Pruebas rápidas y deterministas de la lógica del dominio | Los falsos pueden desalinearse del comportamiento real sin pruebas de integración |
| Las decisiones tecnológicas se pueden aplazar o revertir | Navegar desde el punto de llamada hasta la implementación requiere pasos extra |
| Fronteras arquitectónicas claras que las herramientas pueden imponer | Los puertos mal diseñados filtran detalles o bloquean funcionalidades necesarias |
| Habilita los plugins y las implementaciones alternativas | Excesivo para aplicaciones delgadas con poca política |

La tensión central está entre lo directo y la protección. Llamar directamente a la base de datos es el camino más corto entre la intención y el código que funciona, y suelda tus reglas a la tecnología de hoy. Invertir la dependencia cuesta una interfaz, un adaptador y algo de cableado, y te compra reglas que se pueden probar, razonar y conservar cuando cambia la tecnología. Gasta ese coste donde la política es valiosa y los detalles son volátiles.

## Patrones relacionados

- [Inyección de dependencias](../inyección-de-dependencias/): el mecanismo común para aportar implementaciones de abstracciones invertidas.
- [Inversión de control](../inversión-de-control/) y [Principio de Hollywood](../principio-de-hollywood/): ideas más amplias sobre quién controla el flujo; el DIP trata de la dirección de las dependencias del código fuente.
- [Arquitectura hexagonal](../arquitectura-hexagonal/) y [Arquitectura limpia](../arquitectura-limpia/): arquitecturas construidas sobre el DIP, con puertos que le pertenecen al núcleo y adaptadores en el borde.
- [Interfaz separada](../interfaz-separada/): el patrón de Fowler para definir una interfaz en un paquete e implementarla en otro.
- [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/): mantiene los puertos estrechos y con la forma del cliente.
- [Principio de abstracciones estables](../principio-de-abstracciones-estables/): el DIP a nivel de paquete; los paquetes estables deberían ser abstractos.
- [Adaptador](../adaptador/): la implementación habitual de un puerto en términos de la API de un proveedor.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): las dependencias invertidas son lo que permite conectar implementaciones nuevas sin modificar la política.

## Referencias y lecturas adicionales

- Robert C. Martin, «The Dependency Inversion Principle», *C++ Report*, 1996.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, capítulo 11, «DIP: The Dependency Inversion Principle». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», martinfowler.com, 2004. <https://martinfowler.com/articles/injection.html>
- Brett L. Schuchert, «DIP in the Wild», martinfowler.com, 2013. <https://martinfowler.com/articles/dipInTheWild.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Describe Separated Interface.
- Microsoft, «Architectural principles», guías de arquitectura de .NET. Trata la inversión de dependencias y las dependencias explícitas. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009.
- Wikipedia, «Dependency inversion principle». <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
