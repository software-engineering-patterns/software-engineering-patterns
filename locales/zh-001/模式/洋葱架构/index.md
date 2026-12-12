---
title: 洋葱架构
slug: 洋葱架构
category: architecture
kind: pattern
summary: 以领域模型为中心，把一个应用程序排列成同心的环，每一个环只能依赖于更靠近中心的环，而基础设施住在最外面。
aliases: []
tags:
  - architecture-style
  - domain-driven-design
  - dependency-inversion
  - testability
related:
  - 六边形架构
  - 整洁架构
  - 分层架构
  - 领域模型
  - 仓储
  - 应用服务
  - 领域服务
  - 依赖倒置原则
---
# 洋葱架构

## 概要

洋葱架构由 Jeffrey Palermo 于 2008 年提出，它把领域模型放在应用程序的中心，并用若干个环把它包裹起来：领域服务，然后是应用服务，然后是由用户界面、基础设施和测试构成的外环。规则是，代码只能依赖于更靠近中心的环。数据访问以及其他基础设施的接口在内环中声明，并在外环中实现，所以数据库是位于边缘的一个细节，而不是所有东西都坐落其上的地基。

## 意图

通过让领域模型独立于基础设施，来控制长期存在的业务应用程序中的耦合，使业务规则可以在不触及数据访问、用户界面或第三方代码的情况下被测试和修改，并使基础设施可以在不触及业务规则的情况下被替换。

## 问题

设想一个用经典的三层构建的诊所排班系统：用户界面在顶部，业务逻辑在中间，数据访问在底部。业务层直接引用数据访问层，因为它需要加载和保存预约。随着时间的推移，业务层的 `Appointment` 类变成了 ORM 生成的实体，带有延迟加载的集合和数据库注解。“一位医生不能有重叠的预约”这条规则，一部分在一个存储过程中强制执行，一部分在一个服务方法中强制执行，而这个服务方法为了做到这一点要开启一个数据库事务。

现在，诊所想要通过一个合作伙伴的 API 进行在线预约，想要切换到另一种数据库，还想要一套针对排班规则的可靠测试。这些都不容易。没有数据访问项目，业务逻辑就无法编译。测试需要一个数据库。迁移到新的数据库意味着要重写业务层，因为它是围绕着旧的 ORM 塑造的。

Palermo 的诊断是，传统的分层把其中一个依赖的方向弄反了。业务层不应当依赖于数据访问；数据访问应当依赖于业务层。

## 背景与制约因素

- **领域是长期存在的资产。** 框架、数据库和用户界面技术每隔几年就会更替；排班规则则会留下来。
- **业务规则需要快速的、隔离的测试。** 每一次检查规则都要运行一个数据库，既缓慢又脆弱。
- **基础设施仍然必须能够被访问。** 应用程序必须加载和保存数据、发送消息并调用外部服务。
- **团队需要一条简单的、可以检查的规则。** “只向内依赖”可以通过项目引用或代码检查规则来强制执行。
- **更多的结构，更多的代码。** 接口、映射和依赖注入的设置需要付出努力，而一个简单的应用程序可能无法回报这些努力。

## 解决方案

把代码排列成若干同心的环，并强制执行一条规则：**所有的耦合都指向中心**。

Palermo 最初的几个环，从内到外依次是：

- **领域模型**：表示业务状态和行为的实体和值对象。它不依赖于应用程序中的任何其他东西。参见[领域模型](../领域模型/)。
- **领域服务**：不属于单个实体的领域逻辑，加上领域从外部需要的接口，例如[仓储](../仓储/)接口。参见[领域服务](../领域服务/)。
- **应用服务**：编排领域的用例：通过仓储接口加载聚合，调用领域逻辑，保存结果。参见[应用服务](../应用服务/)。
- **外环：用户界面、基础设施、测试**：一切触及外部世界的东西。仓储的实现、网页控制器、消息处理器、文件和电子邮件适配器，以及测试套件，都并排住在这里。

在他系列文章的第三部分中，Palermo 列出了四条关键原则：应用程序围绕一个独立的对象模型构建；内层定义接口，外层实现它们；耦合的方向指向中心；以及所有的应用核心代码都可以独立于基础设施进行编译和运行。

其机制是[依赖倒置原则](../依赖倒置原则/)：一个内环定义它所需要的抽象，外环提供实现，而一个组合根在启动时通过[依赖注入](https://en.wikipedia.org/wiki/Dependency_injection)把它们连接起来。

与传统分层的一个区别很容易被忽略：一个外环可以调用它内部的任何一个环，而不仅仅是紧挨着的那一个。一个控制器可以直接使用一个领域值对象；它永远不能做的，是让领域依赖于这个控制器。

## 结构

```mermaid
flowchart TB
    subgraph Outer["Outer ring: UI, infrastructure, tests"]
        UI[HTTP controllers]
        Infra[SQL repositories, email sender]
        Tests[Test suite]
        subgraph AppSvc["Application services"]
            Book[BookAppointment]
            subgraph DomSvc["Domain services"]
                Policy[SchedulingPolicy]
                RepoI[[AppointmentRepository interface]]
                subgraph Core["Domain model"]
                    Appt[Appointment, TimeSlot]
                end
            end
        end
    end
    UI --> Book
    Tests --> Book
    Book --> Policy
    Book --> RepoI
    Policy --> Appt
    Infra -. implements .-> RepoI
```

每一个嵌套的方框都只能引用它内部的方框。外环中的 SQL 仓储实现了一个来自领域服务环的接口；内部的任何东西都不知道这个 SQL 仓储的存在。测试与用户界面一起位于外环，因为它们和用户界面一样，都是从外部驱动应用程序的。

## 示例

领域模型是普通的 TypeScript，不导入它自身之外的任何东西。

```typescript
// domain/model.ts
export class TimeSlot {
  constructor(readonly start: Date, readonly end: Date) {
    if (end <= start) throw new Error("A time slot must end after it starts");
  }
  overlaps(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
  get minutes(): number {
    return (this.end.getTime() - this.start.getTime()) / 60_000;
  }
}

export class Appointment {
  private constructor(
    readonly id: string,
    readonly practitionerId: string,
    readonly patientId: string,
    readonly slot: TimeSlot,
    private _status: "booked" | "canceled",
  ) {}

  static book(id: string, practitionerId: string, patientId: string, slot: TimeSlot): Appointment {
    return new Appointment(id, practitionerId, patientId, slot, "booked");
  }

  static restore(id: string, practitionerId: string, patientId: string, slot: TimeSlot, status: "booked" | "canceled"): Appointment {
    return new Appointment(id, practitionerId, patientId, slot, status);
  }

  get status() { return this._status; }

  cancel(now: Date): void {
    if (this.slot.start.getTime() - now.getTime() < 24 * 3_600_000) throw new Error("Cancellations need 24 hours' notice");
    this._status = "canceled";
  }
}
```

领域服务环持有排班策略以及领域所需要的接口：

```typescript
// domain/services.ts
import { type Appointment, TimeSlot } from "./model.js";

export interface AppointmentRepository {
  findForPractitioner(practitionerId: string, day: Date): Promise<Appointment[]>;
  add(appointment: Appointment): Promise<void>;
}

export class SchedulingPolicy {
  constructor(private readonly openingHour = 8, private readonly closingHour = 18) {}

  check(slot: TimeSlot, existing: readonly Appointment[]): void {
    if (slot.minutes < 15 || slot.minutes > 120) throw new Error("Appointments last 15 to 120 minutes");
    if (slot.start.getUTCHours() < this.openingHour || slot.end.getUTCHours() > this.closingHour) throw new Error("Outside clinic hours");
    const clash = existing.find((a) => a.status === "booked" && a.slot.overlaps(slot));
    if (clash) throw new Error(`Practitioner already booked (appointment ${clash.id})`);
  }
}
```

应用服务环编排一个用例。它也把自己面向外部的需求（通知、ID 生成）定义为接口：

```typescript
// application/book-appointment.ts
import { Appointment, TimeSlot } from "../domain/model.js";
import { type AppointmentRepository, SchedulingPolicy } from "../domain/services.js";

export interface Notifier { appointmentBooked(appointment: Appointment): Promise<void> }

export class BookAppointment {
  constructor(
    private readonly appointments: AppointmentRepository,
    private readonly policy: SchedulingPolicy,
    private readonly notifier: Notifier,
    private readonly newId: () => string,
  ) {}

  async execute(input: { practitionerId: string; patientId: string; start: string; durationMinutes: number }): Promise<string> {
    const start = new Date(input.start);
    const slot = new TimeSlot(start, new Date(start.getTime() + input.durationMinutes * 60_000));
    const existing = await this.appointments.findForPractitioner(input.practitionerId, start);
    this.policy.check(slot, existing);
    const appointment = Appointment.book(this.newId(), input.practitionerId, input.patientId, slot);
    await this.appointments.add(appointment);
    await this.notifier.appointmentBooked(appointment);
    return appointment.id;
  }
}
```

外环实现这些接口，并把一切连接起来：

```typescript
// infrastructure/sql-appointment-repository.ts
import { Appointment, TimeSlot } from "../domain/model.js";
import type { AppointmentRepository } from "../domain/services.js";

interface Row { id: string; practitioner_id: string; patient_id: string; starts_at: Date; ends_at: Date; status: "booked" | "canceled" }
export interface Db { query<R>(sql: string, params: unknown[]): Promise<R[]> }

export class SqlAppointmentRepository implements AppointmentRepository {
  constructor(private readonly db: Db) {}

  async findForPractitioner(practitionerId: string, day: Date): Promise<Appointment[]> {
    const rows = await this.db.query<Row>(
      "SELECT * FROM appointments WHERE practitioner_id = $1 AND starts_at::date = $2::date",
      [practitionerId, day.toISOString()],
    );
    return rows.map((r) => Appointment.restore(r.id, r.practitioner_id, r.patient_id, new TimeSlot(r.starts_at, r.ends_at), r.status));
  }

  async add(a: Appointment): Promise<void> {
    await this.db.query(
      "INSERT INTO appointments (id, practitioner_id, patient_id, starts_at, ends_at, status) VALUES ($1, $2, $3, $4, $5, $6)",
      [a.id, a.practitionerId, a.patientId, a.slot.start, a.slot.end, a.status],
    );
  }
}

// main.ts (composition root, also in the outer ring)
declare const db: Db;
const bookAppointment = new BookAppointment(
  new SqlAppointmentRepository(db),
  new SchedulingPolicy(8, 18),
  { appointmentBooked: async (a) => console.log(`email patient ${a.patientId} about ${a.id}`) },
  () => crypto.randomUUID(),
);

const id = await bookAppointment.execute({ practitionerId: "dr-okafor", patientId: "p-311", start: "2027-03-02T09:30:00Z", durationMinutes: 30 });
```

（组合根从应用环导入 `BookAppointment`；为了让代码片段保持简短，这些导入被省略了。）对 `SchedulingPolicy` 的单元测试根本不需要任何设置，而对 `BookAppointment` 的测试只需要一个十来行的内存中的 `AppointmentRepository`。

## 何时使用

- 一个带有真实领域规则的、长期存在的业务应用程序，在那里领域会比当前的框架和数据库存在得更久。
- 实践领域驱动设计、并希望领域模型保持不受持久化关注点影响的团队。
- 你可以机械地强制执行环的边界的项目，例如使用单独的包或项目，以及针对导入的代码检查规则。
- 数据库或外部服务商很可能会被替换、或者测试需要在没有它们的情况下运行的系统。

## 何时不使用

- 行为很少的、以数据为中心的 CRUD 应用程序。这些环只会包裹 getter 和 setter，而环之间的映射会占据大部分的代码。
- 短命的工具和原型。
- 当团队把这些环当作文件夹、却不强制执行依赖规则时。这会让你承担结构的代价，却得不到任何保护。
- 当你只需要内部和外部的划分时。[六边形架构](../六边形架构/)能以更少的规定层次给你这一点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 领域可以在没有基础设施的情况下编译和运行 | 更多的项目、接口和映射代码 |
| 基础设施可以在内环接口之后被替换 | 持久化数据行与领域对象之间的映射是重复性的 |
| 清晰的、可以强制执行的依赖规则 | 领域服务与应用服务之间的界线常常引发争论 |
| 针对规则的测试很快，并且不需要数据库 | 如果设计得不仔细，仓储接口可能会变得通用而有漏洞 |
| 让 ORM 远离领域模型 | 对于简单的 CRUD 来说大材小用 |

核心矛盾在于纯粹与务实之间。让领域模型不受基础设施的影响，换来的是长久性和可测试性，而它每天都要让你付出映射代码和间接的代价。在领域丰富的地方付出这项代价；让系统中简单的部分保持简单，即使是在一个洋葱形状的代码库中。

## 实现要点

- **机械地强制执行规则。** 把每一个环放进它自己的包或项目中，或者增加一条导入边界的代码检查规则。仅靠代码审查是守不住的。
- **仓储接口属于领域。** 围绕聚合和领域问题（`findForPractitioner`）来塑造它们，而不是围绕数据表。
- **把 ORM 类型留在外环。** 在仓储的实现中把数据行映射为领域对象，使用一个像示例中那样的恢复式工厂。
- **测试位于外环**，但应当主要通过内环的公开接口来测试它们。
- **区分这三个表亲。** 洋葱规定了内部的几个环（领域模型、领域服务、应用服务）。[六边形架构](../六边形架构/)只规定了一个内部和一个外部，并带有端口。[整洁架构](../整洁架构/)命名了实体、用例、接口适配器和框架，并增加了显式的输入和输出边界。三者都共享向内的依赖规则。

## 已知应用

- Jeffrey Palermo 在 2008 年的一个分为三部分的博客系列中引入了这个术语，并在 2013 年发表了第四部分，即一篇回顾。
- Microsoft 的 .NET 架构指南把洋葱与六边形和整洁架构作为一个家族一起介绍，并以 eShopOnWeb 参考应用程序为例。
- 许多 .NET 和 Java 的领域驱动设计项目模板按照这种布局，把解决方案组织为 Domain、Application 和 Infrastructure 几个项目。

## 相关模式

- [六边形架构](../六边形架构/)：带有端口和适配器的内部与外部划分；洋葱在内部增加了命名的环。
- [整洁架构](../整洁架构/)：一个后来的综合，它推广了洋葱的环和依赖规则。
- [分层架构](../分层架构/)：洋葱所倒置了其数据访问依赖的传统风格。
- [领域模型](../领域模型/)：洋葱的中心。
- [仓储](../仓储/)：由领域声明、由基础设施实现的接口。
- [应用服务](../应用服务/)：编排用例的那个环。
- [领域服务](../领域服务/)：持有跨越多个实体的领域逻辑。
- [依赖倒置原则](../依赖倒置原则/)：让向内的耦合成为可能的原则。

## 参考文献与延伸阅读

- Jeffrey Palermo，“The Onion Architecture: part 1”，jeffreypalermo.com，2008 年。<https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/>
- Jeffrey Palermo，“The Onion Architecture: part 2”，jeffreypalermo.com，2008 年。<https://jeffreypalermo.com/2008/07/the-onion-architecture-part-2/>
- Jeffrey Palermo，“The Onion Architecture: part 3”，jeffreypalermo.com，2008 年。<https://jeffreypalermo.com/2008/08/the-onion-architecture-part-3/>
- Jeffrey Palermo，“Onion Architecture: Part 4 – After Four Years”，jeffreypalermo.com，2013 年。<https://jeffreypalermo.com/2013/08/onion-architecture-part-4-after-four-years/>
- Microsoft，“Common web application architectures”，.NET architecture guides。<https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Wikipedia，“Hexagonal architecture (software)”。把洋葱和整洁架构作为变体加以讲解。<https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)>
