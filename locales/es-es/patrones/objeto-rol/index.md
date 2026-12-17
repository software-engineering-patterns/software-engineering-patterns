---
title: Objeto rol
slug: objeto-rol
category: object-oriented-design
kind: pattern
summary: Modela los distintos roles que desempeña un objeto como objetos rol separados adjuntos a un núcleo compartido, para que los roles se puedan agregar y quitar en tiempo de ejecución sin subclases.
aliases:
  - Roles
  - Role Object
tags:
  - plop
  - structural
  - domain-modeling
  - composition
related:
  - objeto-de-extensión
  - decorador
  - estado
  - objeto-tipo
  - composición-sobre-herencia
  - control-de-acceso-basado-en-roles
  - herencia-de-tabla-por-clase
---
# Objeto rol

## Resumen

El Objeto rol divide una entidad en un núcleo que guarda lo que siempre es cierto sobre ella (identidad, nombre, dirección) y un conjunto de objetos rol que guardan lo que es cierto solo mientras desempeña un papel particular (cliente, proveedor, empleado). El núcleo administra sus roles, los clientes le piden al núcleo el rol que les interesa, y cada rol se puede agregar o quitar mientras la entidad sigue viva. Es la respuesta estándar a «esta cosa a veces es compradora, a veces vendedora y a veces ambas».

## También conocido como

Roles. El patrón se discute a menudo bajo el encabezado más amplio de la [programación orientada a roles](https://en.wikipedia.org/wiki/Role-oriented_programming), y el artículo de Martin Fowler «Dealing with Roles» lo compara con varias alternativas más simples.

## Intención

Adaptar un objeto a las necesidades de distintos clientes mediante objetos rol adjuntos de forma transparente, cada uno representando un rol que el objeto desempeña en el contexto de ese cliente. Es casi como lo plantean Dirk Bäumer, Dirk Riehle, Wolf Siberski y Martina Wulf. El objeto administra su conjunto de roles de forma dinámica, y cada contexto ve solo el rol que necesita.

## Problema

Considera un marketplace de empresa a empresa. Las compañías se registran, y el modelo obvio es una clase `Company`. Luego el producto crece:

- Algunas compañías compran. Los compradores tienen un límite de crédito, condiciones de pago y una lista de personas autorizadas para comprar.
- Algunas compañías venden. Los vendedores tienen una cuenta bancaria para pagos, una tasa de comisión, una calificación de preparación de pedidos y un saldo pendiente.
- Algunas compañías hacen ambas cosas, y un comprador puede volverse vendedor el próximo mes o tener las ventas suspendidas después de una disputa.

El primer intento usa herencia: `BuyerCompany extends Company` y `SellerCompany extends Company`. Eso falla en cuanto una compañía es ambas. Una clase `BuyerSellerCompany` arregla ese caso e invita a que un tercer rol (socio logístico) duplique otra vez el número de clases. Peor aún, un objeto no puede cambiar de clase: cuando un comprador empieza a vender, tendrías que crear un objeto nuevo con una identidad nueva y parchar cada referencia al viejo.

El segundo intento pone todo en `Company`. Ahora tiene `creditLimitCents`, `paymentTermsDays`, `payoutAccount`, `commissionRate` y `fulfillmentRating`, cada uno opcional, cada uno sin sentido para algunas compañías. El servicio de pagos verifica `if (company.payoutAccount)` para decidir si algo es un vendedor, y el equipo de riesgos agrega una bandera `isSellingSuspended` que la mitad del código olvida verificar. La clase se está convirtiendo en un [Objeto dios](../objeto-dios/), y el concepto de «vendedor» solo existe como un patrón de campos que aceptan nulos.

## Contexto y fuerzas

- **Una identidad, muchas perspectivas.** Los subsistemas de compras, de ventas y de finanzas hablan de la misma compañía y deben coincidir en su identidad.
- **Los roles van y vienen.** Una compañía gana y pierde roles a lo largo de su vida, y el objeto central debe sobrevivir a esos cambios.
- **Los roles llevan su propio estado y sus propias reglas.** La tasa de comisión y el saldo de pagos de un vendedor son datos reales con invariantes reales, no adornos.
- **Los subsistemas deberían mantenerse separados.** El equipo de compras no debería necesitar leer ni compilar el código de ventas, y viceversa.
- **Las combinaciones están abiertas.** Cualquier subconjunto de roles puede aplicar a la vez, así que una clase por combinación no escala.
- **A veces los clientes necesitan tratar cualquier rol como la entidad.** Un servicio de notificaciones puede recibir un rol de vendedor y aun así necesitar el nombre y el correo de la compañía.

## Solución

Separa la entidad en un núcleo y sus roles, y dales a ambos la misma interfaz base.

Los participantes son:

- **Componente**: la interfaz común al núcleo y a sus roles, como `Party` con `id`, `legalName` y `contactEmail`. También declara las operaciones de administración de roles: `hasRole`, `getRole`, `addRole`, `removeRole`.
- **Núcleo del componente**: el objeto que guarda la identidad y los datos intrínsecos de la entidad y es dueño de su conjunto de roles.
- **Rol del componente**: una base abstracta para los roles. Guarda una referencia al núcleo y le reenvía cada operación del Componente, para que un rol pueda ocupar el lugar de la entidad dondequiera que se espere un `Party`.
- **Roles concretos**: `BuyerRole`, `SellerRole`, etcétera, cada uno agregando el estado y el comportamiento de un rol.
- **Cliente**: le pide al núcleo el rol que necesita su contexto, usando el tipo o el nombre del rol como clave.

El reenvío hace que los objetos rol se parezcan al [Decorador](../decorador/): implementan la misma interfaz que el núcleo y delegan en él. La diferencia está en el propósito y la vida útil. Un decorador agrega comportamiento a una operación que el núcleo ya tiene; un rol agrega una cara distinta, con su propio estado, y el núcleo lleva la cuenta de qué caras tiene en cada momento. Comparado con el [Objeto de extensión](../objeto-de-extensión/), el Objeto rol es la especialización para el modelado del dominio: las extensiones suelen ser vistas sin estado calculadas a partir del sujeto, mientras que los roles son conceptos de negocio con datos que deben guardarse, validarse y retirarse.

## Estructura

```mermaid
classDiagram
    class Party {
        <<interface>>
        +id: string
        +legalName: string
        +getRole~R~(type) R or undefined
        +hasRole(type) boolean
    }
    class PartyCore {
        -roles: Map
        +addRole(role)
        +removeRole(type)
    }
    class PartyRole {
        <<abstract>>
        #core: PartyCore
    }
    class BuyerRole {
        +creditLimitCents: number
        +canPurchase(amountCents) boolean
    }
    class SellerRole {
        +commissionRate: number
        +settle(saleCents) Payout
    }
    Party <|.. PartyCore
    Party <|.. PartyRole
    PartyRole <|-- BuyerRole
    PartyRole <|-- SellerRole
    PartyCore o--> PartyRole : roles
    PartyRole --> PartyCore : forwards to
```

Un cliente que maneja el checkout le pide a la compañía su `BuyerRole` y revisa el límite de crédito. El servicio de pagos le pide a la misma compañía su `SellerRole` y liquida una venta. Ambos roles reenvían las preguntas de identidad (`id`, `legalName`) al `PartyCore` compartido, así que coinciden en quién es la compañía. Agregar el rol de vendedor a un comprador existente es una llamada a `addRole` en el núcleo; nada más cambia y ninguna referencia se rompe.

## Ejemplo

El ejemplo usa la clase del rol como clave de búsqueda, lo que mantiene `getRole` completamente tipado sin nombres de cadena.

```typescript
type RoleType<R extends PartyRole> = abstract new (core: PartyCore, ...args: never[]) => R;

interface Party {
  readonly id: string;
  readonly legalName: string;
  readonly contactEmail: string;
  hasRole(type: RoleType<PartyRole>): boolean;
  getRole<R extends PartyRole>(type: RoleType<R>): R | undefined;
}

class PartyCore implements Party {
  readonly #roles = new Map<RoleType<PartyRole>, PartyRole>();

  constructor(readonly id: string, readonly legalName: string, readonly contactEmail: string) {}

  hasRole(type: RoleType<PartyRole>): boolean {
    return this.#roles.has(type);
  }

  getRole<R extends PartyRole>(type: RoleType<R>): R | undefined {
    return this.#roles.get(type) as R | undefined;
  }

  addRole(role: PartyRole): void {
    const type = role.constructor as RoleType<PartyRole>;
    if (this.#roles.has(type)) throw new Error(`${this.legalName} already has role ${type.name}`);
    this.#roles.set(type, role);
  }

  removeRole(type: RoleType<PartyRole>): void {
    this.#roles.delete(type);
  }
}

abstract class PartyRole implements Party {
  constructor(protected readonly core: PartyCore) {}

  get id() { return this.core.id; }
  get legalName() { return this.core.legalName; }
  get contactEmail() { return this.core.contactEmail; }
  hasRole(type: RoleType<PartyRole>) { return this.core.hasRole(type); }
  getRole<R extends PartyRole>(type: RoleType<R>) { return this.core.getRole(type); }
}
```

Cada rol concreto es dueño de su estado y de las reglas que lo acompañan:

```typescript
class BuyerRole extends PartyRole {
  #outstandingCents = 0;

  constructor(core: PartyCore, readonly creditLimitCents: number, readonly paymentTermsDays: 30 | 60) {
    super(core);
  }

  canPurchase(amountCents: number): boolean {
    return this.#outstandingCents + amountCents <= this.creditLimitCents;
  }

  recordInvoice(amountCents: number): void {
    if (!this.canPurchase(amountCents)) throw new Error(`Credit limit exceeded for ${this.legalName}`);
    this.#outstandingCents += amountCents;
  }
}

interface Payout { partyId: string; grossCents: number; commissionCents: number; netCents: number; iban: string }

class SellerRole extends PartyRole {
  constructor(core: PartyCore, readonly commissionRate: number, private readonly payoutIban: string) {
    super(core);
    if (commissionRate < 0 || commissionRate > 0.5) throw new Error("Commission rate out of range");
  }

  settle(saleCents: number): Payout {
    const commissionCents = Math.round(saleCents * this.commissionRate);
    return { partyId: this.id, grossCents: saleCents, commissionCents, netCents: saleCents - commissionCents, iban: this.payoutIban };
  }
}
```

Cada subsistema pide su propio rol y trata un rol faltante como «aquí no está permitido»:

```typescript
function placeOrder(party: Party, totalCents: number): string {
  const buyer = party.getRole(BuyerRole);
  if (!buyer) return `${party.legalName} is not registered to buy`;
  buyer.recordInvoice(totalCents);
  return `Order accepted on ${buyer.paymentTermsDays}-day terms`;
}

function settleSale(party: Party, saleCents: number): Payout {
  const seller = party.getRole(SellerRole);
  if (!seller) throw new Error(`${party.legalName} cannot receive payouts`);
  return seller.settle(saleCents);
}

const acme = new PartyCore("p-1042", "Acme Industrial Supply", "ap@acme.example");
acme.addRole(new BuyerRole(acme, 5_000_000, 30));

console.log(placeOrder(acme, 120_000)); // "Order accepted on 30-day terms"

// Next quarter Acme starts selling surplus stock. Same object, new role.
acme.addRole(new SellerRole(acme, 0.08, "DE89370400440532013000"));
console.log(settleSale(acme, 250_000).netCents); // 230000

// A dispute suspends selling; buying is unaffected.
acme.removeRole(SellerRole);
console.log(acme.hasRole(SellerRole), acme.hasRole(BuyerRole)); // false true
```

Un servicio de notificaciones que recibe la instancia de `SellerRole` todavía puede leer `legalName` y `contactEmail`, porque el rol se los reenvía al núcleo. Y como `getRole` también se reenvía, un cliente que tiene un rol puede llegar a otro rol de la misma parte.

## Cuándo usarlo

- Una entidad desempeña varios roles, cualquier combinación puede aplicar a la vez y los roles cambian durante su vida (clientes que se vuelven proveedores, empleados que se vuelven contratistas).
- Cada rol tiene estado y reglas propios con significado, así que una bandera booleana o un campo que acepta nulos ocultaría comportamiento real.
- Subsistemas separados se interesan en roles separados, y quieres que cada uno dependa solo del rol que usa.
- La identidad debe conservarse a través de los cambios de rol porque otros objetos guardan referencias a la entidad.
- Las subclases necesitarían una clase por combinación de roles, o requerirían que un objeto cambiara de clase.

## Cuándo no usarlo

- La entidad tiene un solo tipo fijo durante toda su vida. Una subclase o una unión discriminada es más simple y la verifica por completo el compilador.
- Los «roles» difieren solo en unos cuantos valores o en una etiqueta, sin comportamiento. Basta un [Objeto tipo](../objeto-tipo/) o un campo simple.
- El comportamiento cambia porque la entidad pasa por etapas (borrador, activa, cerrada) y solo aplica una etapa a la vez. Eso es el [Estado](../estado/).
- Estás modelando permisos, como «este usuario puede aprobar facturas». Eso es el [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/), donde un rol es un paquete de permisos con nombre, no un objeto con estado de dominio.
- Tu equipo necesita una semántica simple de identidad de objetos en todas partes. Los objetos rol son objetos distintos que representan una entidad, lo que complica las verificaciones de igualdad y la caché.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los roles se agregan y quitan en tiempo de ejecución sin cambiar la identidad | Una entidad conceptual ahora son varios objetos, así que la igualdad y la identidad requieren cuidado |
| Cada rol conserva su propio estado y sus invariantes en un solo lugar | Los clientes deben buscar los roles y manejar su ausencia |
| Los subsistemas dependen solo de los roles que usan | Los métodos de reenvío de la clase base de los roles deben mantenerse sincronizados con la interfaz |
| Sin explosión de clases para las combinaciones de roles | La persistencia es más compleja: los roles normalmente necesitan sus propias tablas o documentos |
| El núcleo se mantiene pequeño y estable | Las reglas que cruzan roles (un vendedor también debe ser un comprador verificado) no tienen un hogar natural |

La tensión central está entre la unidad conceptual y la separación modular. Los usuarios piensan en «Acme» como una sola cosa; el patrón la divide a propósito en un núcleo y varios objetos rol para que cada subsistema pueda evolucionar por su cuenta. Esa división vale la pena cuando los roles son ricos y cambian de forma independiente. Te cuesta cuando los roles son delgados, porque construiste un framework de reenvío, búsqueda y persistencia para guardar lo que podrían haber sido dos campos. «Dealing with Roles» de Fowler dice lo mismo: empieza con la opción más simple que encaje y pasa a objetos rol cuando los roles lleven comportamiento real y divergente.

## Notas de implementación

- **Define la identidad una vez.** Compara las partes por `id`, o expón el núcleo desde cada rol, y nunca por referencia de objeto entre un rol y su núcleo. Pon esa regla por escrito para el equipo.
- **Mantén delgada la clase base de los roles.** Solo debería reenviar las operaciones del Componente. Si encuentras lógica de negocio ahí, pertenece al núcleo o a un rol concreto.
- **Elige con cuidado la clave del rol.** Los constructores de clase (como en el ejemplo) dan seguridad de tipos. Los nombres de cadena son más fáciles de persistir y configurar, pero necesitan una tabla de búsqueda tipada para evitar conversiones. El artículo original discute varias formas de especificar qué rol está pidiendo un cliente.
- **Persiste los roles en sus propios registros.** Un mapeo común usa una tabla para el núcleo y una por tipo de rol, con el id de la parte como clave, lo que refleja la [Herencia de tabla por clase](../herencia-de-tabla-por-clase/) pero permite varias filas de rol por parte.
- **Maneja de forma explícita la eliminación de roles.** Decide si un rol quitado se borra, se archiva con una fecha de fin o solo se desactiva. Quienes auditan normalmente quieren el historial.
- **Pon las reglas que cruzan roles en el núcleo o en un servicio de dominio.** «Un vendedor debe tener una cuenta bancaria verificada antes de poder comprar a crédito» abarca roles y no debería vivir dentro de uno de ellos.
- **Prueba los roles por separado.** Construye un núcleo y un solo rol por prueba. Prueba por separado la administración de roles del núcleo (agregar duplicados, quitar, buscar).
- **Llega por refactorización.** [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/) es un primer paso natural para pasar de una subclase por rol a los objetos rol.

## Patrones relacionados

- [Objeto de extensión](../objeto-de-extensión/): el mecanismo general para adjuntar interfaces a un objeto; el Objeto rol lo especializa para roles de dominio con estado y ciclo de vida.
- [Decorador](../decorador/): los roles comparten la interfaz del núcleo y le reenvían, como hacen los decoradores, pero agregan una cara nueva en lugar de alterar operaciones existentes.
- [Estado](../estado/): un estado activo a la vez entre los que el objeto cambia; los roles se acumulan y coexisten.
- [Objeto tipo](../objeto-tipo/): adecuado para variaciones que son datos y no comportamiento, como el nivel de cliente de una parte.
- [Composición sobre herencia](../composición-sobre-herencia/): el Objeto rol reemplaza «un vendedor es un tipo de compañía» por «una compañía tiene un rol de vendedor».
- [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/): comparte la palabra «rol» pero trata de permisos otorgados a usuarios, no de objetos de dominio.
- [Herencia de tabla por clase](../herencia-de-tabla-por-clase/): un punto de partida común para guardar los datos de los roles junto al núcleo.

## Referencias y lecturas adicionales

- Dirk Bäumer, Dirk Riehle, Wolf Siberski y Martina Wulf, «Role Object», en Neil Harrison, Brian Foote y Hans Rohnert (eds.), *Pattern Languages of Program Design 4*, Addison-Wesley, 2000. La versión revisada y canónica del patrón.
- Dirk Bäumer, Dirk Riehle, Wolf Siberski y Martina Wulf, «Role Object», versión de la conferencia PLoP '97, con un resumen en el sitio de Dirk Riehle. <https://riehle.org/computer-science/research/1997/plop-1997-role-object.html>
- Martin Fowler, «Dealing with Roles», 1997. Compara los objetos rol con los tipos de rol únicos, los subtipos de rol y las relaciones de rol. <https://martinfowler.com/apsupp/roles.pdf>
- Martin Fowler, *Analysis Patterns: Reusable Object Models*, Addison-Wesley, 1996. Los patrones Party y de responsabilidad sobre los que se construye el modelado de roles.
- Erich Gamma, «Extension Object», en Robert C. Martin, Dirk Riehle y Frank Buschmann (eds.), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Contexto sobre Decorator y State.
- Wikipedia, «Role-oriented programming». <https://en.wikipedia.org/wiki/Role-oriented_programming>
