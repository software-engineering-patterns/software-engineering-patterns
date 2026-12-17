---
title: Entidad
slug: entidad
category: domain-driven-design
kind: pattern
summary: Modela un objeto de dominio que se define por una identidad continua a lo largo del tiempo y de los cambios de estado, y no por sus atributos.
aliases:
  - Objeto de referencia
  - Entity
  - Reference Object
tags:
  - domain-modeling
  - tactical-design
  - identity
  - object-oriented-design
related:
  - objeto-de-valor
  - agregado
  - campo-de-identidad
  - repositorio
  - modelo-de-dominio
  - fábrica
  - mapa-de-identidad
  - evento-de-dominio
---
# Entidad

## Resumen

Una entidad es un objeto de dominio cuya identidad importa más que sus atributos. Una persona cliente que cambia su nombre, su correo y su dirección sigue siendo la misma persona cliente; dos clientes que casualmente tienen el mismo nombre siguen siendo dos clientes. Le das a una entidad un identificador estable, comparas las entidades por ese identificador y dejas que sus atributos cambien a lo largo de un ciclo de vida mientras la identidad se mantiene fija.

## También conocido como

Objeto de referencia (Reference Object, el término de Martin Fowler en *Patterns of Enterprise Application Architecture*, en contraste con un objeto de valor). La palabra «entidad» también aparece en el [modelado entidad-relación](https://en.wikipedia.org/wiki/Entity%E2%80%93relationship_model) y en los frameworks de mapeo objeto-relacional (ORM) como Entity Framework, donde significa «una clase mapeada a una tabla». Esa es una noción de persistencia; la entidad del diseño guiado por el dominio (DDD) es una decisión de modelado sobre la identidad, y muchas «entidades» de ORM se modelan mejor como objetos de valor.

## Intención

Representar las cosas que el dominio rastrea como individuos a lo largo del tiempo, para que el software pueda seguir una cosa a través de todos sus cambios, distinguir las cosas que se parecen y mantener en un solo lugar las reglas sobre cómo puede cambiar esa cosa.

## Problema

Un programa de fidelización guarda a sus miembros como registros simples con clave por dirección de correo. Funciona hasta que un miembro cambia su correo. El equipo de soporte actualiza el registro y, de pronto, el historial de puntos del miembro, que tenía como clave el correo antiguo, no le pertenece a nadie. Otro miembro se registra con la dirección reciclada de una cuenta cerrada y hereda los puntos de esa persona. Una migración de datos fusiona a dos miembros «duplicados» que comparten nombre y fecha de nacimiento, y en realidad son gemelos.

Cada uno de esos errores tiene la misma causa: el sistema confundió *cómo se ve un miembro* con *qué miembro es*. Los atributos como el correo, el nombre y la dirección pueden cambiar, y distintos individuos pueden compartirlos. El programa necesita una noción de igualdad que sobreviva al cambio y no dependa de la coincidencia.

Un segundo problema, más silencioso, está en el mismo código. Las actualizaciones a los miembros están dispersas entre controladores y scripts que asignan campos directamente: `member.tier = "gold"`, `member.status = "closed"`. Nada impide que un miembro cerrado gane puntos, ni que se asigne un nivel sin el gasto que lo justifica. El registro tiene identidad en la base de datos, pero ningún comportamiento que proteja su ciclo de vida.

## Contexto y fuerzas

- **Algunas cosas se rastrean como individuos.** Al dominio le importa qué cliente, qué envío, qué cuenta bancaria, no solo los valores que contienen.
- **Los atributos cambian.** Los nombres, las direcciones, los estados y los saldos cambian, a veces a menudo; la cosa debe seguir siendo reconocible en todo momento.
- **Existen cosas parecidas.** Dos pedidos de los mismos artículos al mismo precio siguen siendo dos pedidos.
- **La identidad debe ser estable entre sistemas y a lo largo del tiempo.** El mismo miembro aparece en la base de datos, en los eventos, en otros contextos (consulta [Contexto delimitado](../contexto-delimitado/)) y en tickets de soporte años después.
- **La identidad es cara.** Cada entidad necesita generación de ID, búsqueda, gestión del ciclo de vida y cuidado con la modificación concurrente. Hacer todo una entidad multiplica ese coste.
- **Las reglas del ciclo de vida tienen que vivir en algún sitio.** «Una cuenta cerrada no puede ganar puntos» es una regla sobre el estado de un individuo a lo largo del tiempo.

## Solución

Cuando un objeto se distingue por su identidad y no por sus atributos, haz que esa identidad sea primordial en el modelo. Mantén la definición de la clase centrada en la continuidad del ciclo de vida y en la identidad: dale un identificador que sea único dentro del alcance relevante y que nunca cambie, define la igualdad solo en términos de ese identificador y deja que los atributos evolucionen mediante métodos que hagan cumplir las reglas del dominio.

Las decisiones clave son:

- **De dónde viene la identidad.** El dominio puede proporcionar una (un número de pasaporte, un número de identificación vehicular), la aplicación puede generar una (un [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier), normalmente generado temprano para que la entidad tenga su identidad antes de guardarse) o la base de datos puede asignar una (una clave autoincremental, lo que significa que la entidad no tiene identidad hasta que se persiste). Prefiere los ID que controla la aplicación.
- **Qué significa la igualdad.** Dos objetos de entidad son la misma entidad si y solo si tienen el mismo identificador y el mismo tipo. Los valores de los atributos son irrelevantes para la igualdad.
- **Qué puede cambiar, y cómo.** Expón métodos que revelen la intención (`changeEmail`, `close`, `earnPoints`) en lugar de setters, y haz cumplir dentro de ellos las reglas del ciclo de vida.
- **Qué es más bien un valor.** Mueve los atributos descriptivos a objetos de valor (consulta [Objeto de valor](../objeto-de-valor/)), como `EmailAddress`, `PostalAddress` y `Points`, para que la entidad sea una cáscara delgada de identidad y ciclo de vida alrededor de valores bien portados.

Los participantes son:

- **La entidad**: identidad, estado del ciclo de vida y comportamiento.
- **El identificador**: a menudo su propio tipo de valor pequeño para que los ID de entidades distintas no puedan mezclarse.
- **Los objetos de valor**: los atributos que guarda la entidad.
- **Un [Repositorio](../repositorio/)**: encuentra y guarda las entidades por identidad.
- **Una [Fábrica](../fábrica/)** o un método de creación: asigna la identidad y establece el estado inicial válido.

## Estructura

```mermaid
classDiagram
    class Member {
        +MemberId id
        -EmailAddress email
        -Tier tier
        -MemberStatus status
        -Points balance
        +changeEmail(EmailAddress)
        +earn(Points)
        +close(reason)
        +equals(Member) bool
    }
    class MemberId {
        +string value
    }
    class EmailAddress {
        +string value
    }
    class Points {
        +number amount
        +add(Points) Points
    }
    Member --> MemberId : identified by
    Member --> EmailAddress
    Member --> Points
    MemberRepository ..> Member : finds by MemberId
```

La entidad `Member` se identifica por un `MemberId` que nunca cambia. Su correo, su nivel y su saldo de puntos son objetos de valor que se reemplazan, no se mutan, cuando cambian. El repositorio encuentra a los miembros por ID, nunca por correo, así que un correo cambiado no puede dejar huérfano nada que haga referencia al miembro.

## Ejemplo

```typescript
// Identity as its own type, so a MemberId cannot be passed where an OrderId is expected.
export class MemberId {
  private constructor(readonly value: string) {}
  static generate(): MemberId {
    return new MemberId(crypto.randomUUID());
  }
  static from(value: string): MemberId {
    if (!/^[0-9a-f-]{36}$/.test(value)) throw new Error(`Invalid member id: ${value}`);
    return new MemberId(value);
  }
  equals(other: MemberId): boolean {
    return this.value === other.value;
  }
}

// Value objects: compared by value, immutable.
export class EmailAddress {
  private constructor(readonly value: string) {}
  static parse(raw: string): EmailAddress {
    const normalized = raw.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) throw new Error(`Invalid email: ${raw}`);
    return new EmailAddress(normalized);
  }
}

export class Points {
  constructor(readonly amount: number) {
    if (!Number.isInteger(amount) || amount < 0) throw new Error("Points must be a non-negative integer");
  }
  add(other: Points): Points {
    return new Points(this.amount + other.amount);
  }
}

type Tier = "standard" | "silver" | "gold";
type MemberStatus = "active" | "closed";

export type MemberEvent =
  | { type: "MemberEmailChanged"; memberId: string; from: string; to: string }
  | { type: "PointsEarned"; memberId: string; points: number; balance: number }
  | { type: "MemberPromoted"; memberId: string; tier: Tier }
  | { type: "MemberClosed"; memberId: string; reason: string };

export interface MemberSnapshot {
  id: string;
  email: string;
  tier: Tier;
  status: MemberStatus;
  balance: number;
  lifetimePoints: number;
}

export class Member {
  private readonly pending: MemberEvent[] = [];

  private constructor(
    readonly id: MemberId,
    private email: EmailAddress,
    private tier: Tier,
    private status: MemberStatus,
    private balance: Points,
    private lifetimePoints: Points,
  ) {}

  // Creation: identity is assigned here, before the member is ever saved.
  static enroll(email: EmailAddress): Member {
    return new Member(MemberId.generate(), email, "standard", "active", new Points(0), new Points(0));
  }

  // Reconstitution from storage: no rules re-run, no events raised.
  static fromSnapshot(s: MemberSnapshot): Member {
    return new Member(
      MemberId.from(s.id), EmailAddress.parse(s.email), s.tier, s.status,
      new Points(s.balance), new Points(s.lifetimePoints),
    );
  }

  changeEmail(next: EmailAddress): void {
    this.ensureActive();
    if (next.value === this.email.value) return;
    this.pending.push({ type: "MemberEmailChanged", memberId: this.id.value, from: this.email.value, to: next.value });
    this.email = next;
  }

  earn(points: Points): void {
    this.ensureActive();
    this.balance = this.balance.add(points);
    this.lifetimePoints = this.lifetimePoints.add(points);
    this.pending.push({ type: "PointsEarned", memberId: this.id.value, points: points.amount, balance: this.balance.amount });
    this.promoteIfQualified();
  }

  close(reason: string): void {
    if (this.status === "closed") return;
    this.status = "closed";
    this.pending.push({ type: "MemberClosed", memberId: this.id.value, reason });
  }

  equals(other: Member): boolean {
    return this.id.equals(other.id); // identity, never attributes
  }

  pullEvents(): MemberEvent[] {
    return this.pending.splice(0, this.pending.length);
  }

  toSnapshot(): MemberSnapshot {
    return {
      id: this.id.value, email: this.email.value, tier: this.tier, status: this.status,
      balance: this.balance.amount, lifetimePoints: this.lifetimePoints.amount,
    };
  }

  private promoteIfQualified(): void {
    const next: Tier = this.lifetimePoints.amount >= 50_000 ? "gold"
      : this.lifetimePoints.amount >= 10_000 ? "silver" : "standard";
    if (next !== this.tier && next !== "standard") {
      this.tier = next;
      this.pending.push({ type: "MemberPromoted", memberId: this.id.value, tier: next });
    }
  }

  private ensureActive(): void {
    if (this.status !== "active") throw new Error(`Member ${this.id.value} is closed`);
  }
}
```

Usarla muestra a la identidad haciendo su trabajo. El miembro cambia de correo y aun así conserva sus puntos, y dos miembros con atributos idénticos siguen siendo distintos.

```typescript
interface MemberRepository {
  findById(id: MemberId): Promise<Member | undefined>;
  save(member: Member): Promise<void>;
}

async function recordPurchase(members: MemberRepository, memberId: string, spendCents: number): Promise<void> {
  const member = await members.findById(MemberId.from(memberId));
  if (!member) throw new Error(`No member ${memberId}`);
  member.earn(new Points(Math.floor(spendCents / 100)));
  await members.save(member);
}

const ana = Member.enroll(EmailAddress.parse("ana@example.com"));
ana.earn(new Points(12_000));
ana.changeEmail(EmailAddress.parse("ana.lima@example.com"));
console.log(ana.toSnapshot().tier); // "silver": history followed the identity, not the email

const twinA = Member.enroll(EmailAddress.parse("twins@example.com"));
const twinB = Member.enroll(EmailAddress.parse("twins@example.com"));
console.log(twinA.equals(twinB)); // false: same attributes, different individuals

const reloaded = Member.fromSnapshot(ana.toSnapshot());
console.log(reloaded.equals(ana)); // true: different object in memory, same entity
```

Fíjate en la separación entre `enroll` y `fromSnapshot`. Crear un miembro nuevo es un evento de dominio con reglas; cargar uno existente no lo es, así que la reconstitución se salta la validación que solo se aplica a los miembros nuevos y no genera eventos. Y fíjate en que `twinA` y `twinB` comparten un correo aquí solo para ilustrar el punto; si el correo debe ser único entre los miembros es una regla aparte que una sola entidad no puede hacer cumplir por sí misma, porque abarca a muchos miembros (consulta [Servicio de dominio](../servicio-de-dominio/) y [Agregado](../agregado/)).

## Cuándo usarlo

- El dominio rastrea una cosa individual a lo largo del tiempo: clientes, cuentas, pedidos, envíos, pólizas, pacientes, dispositivos.
- Dos objetos con atributos idénticos deben tratarse aun así como distintos.
- Otros objetos, otros contextos o terceros necesitan referirse a esta cosa mediante una referencia estable.
- La cosa tiene un ciclo de vida con estados y reglas sobre las transiciones permitidas.
- Los cambios en ella necesitan auditoría, versionado o control de concurrencia.

## Cuándo no usarlo

- Cuando solo importa el valor: cantidades de dinero, rangos de fechas, direcciones tal como se escriben en una etiqueta, colores, medidas. Usa un [Objeto de valor](../objeto-de-valor/).
- Solo porque el objeto se guarda en su propia tabla de base de datos. La forma de la persistencia no decide la identidad; una línea de pedido puede ser un valor dentro de un pedido aunque tenga su propia fila.
- Cuando la «identidad» es en realidad una clave natural que puede cambiar, como un correo o un número de teléfono. Usa un identificador sustituto y conserva la clave natural como atributo.
- Para proyecciones y informes de solo lectura. Suelen necesitar un ID para la búsqueda pero no tienen ciclo de vida ni comportamiento; basta una estructura de datos simple o un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Rastrea correctamente a los individuos a través del cambio | Requiere generación de ID, búsqueda y gestión del ciclo de vida |
| Las reglas del ciclo de vida viven con la cosa que gobiernan | El estado mutable invita a los conflictos de concurrencia |
| Referencias estables entre contextos y a lo largo del tiempo | El uso excesivo convierte valores simples en objetos pesados |
| La igualdad es inequívoca y barata | La identidad debe mantenerse consistente entre copias y cachés |
| Lugar natural para los eventos sobre lo que le pasó | Es fácil que se degrade a una bolsa de setters sin comportamiento |

La tensión central está entre la identidad y la simplicidad. La identidad es lo que hace útil a una entidad, y también lo que la hace costosa: mutable, compartida, persistida, editada de forma concurrente. Los mejores modelos de entidades mantienen delgada a la entidad misma (un ID, un ciclo de vida y las reglas que protegen las transiciones) y empujan los datos descriptivos a objetos de valor inmutables. Ante la duda, modela primero un concepto como un valor y promuévelo a entidad solo cuando el dominio de verdad lo rastrea como un individuo.

## Notas de implementación

- **Genera los ID en la aplicación.** Los UUID o similares te permiten crear una entidad, hacer referencia a ella en eventos y guardarla en un solo paso, sin un viaje de ida y vuelta a la base de datos para obtener una clave autoincremental.
- **Dales tipo a tus ID.** Una clase `MemberId` o un tipo de cadena con marca evita pasar un ID de pedido donde va un ID de miembro.
- **Igualdad por ID, no por referencia.** Dos objetos en memoria cargados por separado pueden representar la misma entidad. Un [Mapa de identidad](../mapa-de-identidad/) mantiene un objeto por ID dentro de una unidad de trabajo, si necesitas esa garantía.
- **Evita los setters públicos.** Nombra las operaciones según las acciones del dominio para que el [Lenguaje ubicuo](../lenguaje-ubicuo/) aparezca en la API y las reglas tengan un solo hogar. Una entidad con solo getters y setters es un síntoma de un [Modelo de dominio anémico](../modelo-de-dominio-anémico/).
- **Separa la creación de la reconstitución.** Valida y genera eventos al crear; sáltate ambas cosas al cargar desde el almacenamiento.
- **Cuida el alcance de la unicidad.** Un número de línea de pedido es único solo dentro de su pedido. Esas identidades locales pertenecen a entidades dentro de un [Agregado](../agregado/), referenciadas mediante la raíz del agregado.
- **Concurrencia.** Añade un número de versión y usa el [Control de concurrencia optimista](../control-de-concurrencia-optimista/) cuando varias personas usuarias pueden editar la misma entidad.
- **Mapeo de persistencia.** Un [Campo de identidad](../campo-de-identidad/) guarda el ID de la entidad en su fila de la base de datos; el mapeo no debería dictar el modelo.

## Usos conocidos

- *Domain-Driven Design* de Evans usa entidades como la carga, los clientes y los viajes en su ejemplo de transporte, y las contrasta con los objetos de valor.
- La guía de microservicios .NET de Microsoft muestra clases base de entidad con igualdad basada en la identidad en su aplicación de referencia eShopOnContainers.
- Java Persistence API (JPA) y Entity Framework Core mapean ambos objetos con identificadores a filas de base de datos, y muchas bases de código DDD construyen entidades de dominio encima de ellos mientras mantienen las preocupaciones de persistencia en los bordes.

## Patrones relacionados

- [Objeto de valor](../objeto-de-valor/): la contraparte definida por sus atributos; la mayoría de los atributos de una entidad deberían ser objetos de valor.
- [Agregado](../agregado/): un grupo de entidades y valores con una entidad como su raíz y frontera de consistencia.
- [Repositorio](../repositorio/): guarda y recupera las entidades por identidad.
- [Fábrica](../fábrica/): crea las entidades en un estado inicial válido y asigna la identidad.
- [Campo de identidad](../campo-de-identidad/): el patrón de persistencia para guardar el ID de una entidad.
- [Mapa de identidad](../mapa-de-identidad/): asegura un objeto en memoria por cada identidad de entidad dentro de una sesión.
- [Evento de dominio](../evento-de-dominio/): registra lo que le pasó a una entidad en su ciclo de vida.
- [Modelo de dominio](../modelo-de-dominio/): el modelo general en el que viven las entidades.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 5, «A Model Expressed in Software». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 5, «Entities». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002.
- Martin Fowler, «EvansClassification», martinfowler.com. <https://martinfowler.com/bliki/EvansClassification.html>
- Microsoft, «Design a microservice domain model», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft, «Using tactical DDD to design microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Scott Millett y Nick Tune, *Patterns, Principles, and Practices of Domain-Driven Design*, Wrox, 2015. <https://www.wiley.com/en-us/Patterns%2C+Principles%2C+and+Practices+of+Domain+Driven+Design-p-9781118714706>
- Wikipedia, «Identity (object-oriented programming)». <https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)>
