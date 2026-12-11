---
title: 外键映射
slug: 外键映射
category: enterprise-application
kind: pattern
summary: 把一个对象引用映射为引用方数据表中的一个外键列，并把一个集合映射为指回其所有者的外键。
aliases:
  - 外键关联
  - Foreign Key Association
tags:
  - object-relational-mapping
  - persistence
  - associations
  - relational-databases
related:
  - 关联表映射
  - 依赖映射
  - 标识字段
  - 标识映射
  - 延迟加载
  - 数据映射器
  - 工作单元
  - n-1-查询问题
---
# 外键映射

## 概要

外键映射把两个对象之间的一个引用转换为它们的数据表之间的一个[外键](https://en.wikipedia.org/wiki/Foreign_key)。一个单值引用变成引用方数据行中的一个列，它持有另一行的键；一个集合则以相反的方向存储，即作为子数据行中指回所有者的外键。映射器在两个方向上进行内存引用与键值之间的转换。

## 别名

外键关联（Foreign Key Association）。大多数对象关系映射（ORM）工具是通过它们的注解而不是一个名字来描述它的：Hibernate 和 Java Persistence API 中的“many-to-one”和“one-to-many”，Rails 中的“belongs_to”和“has_many”，以及 Entity Framework Core 中的“required”或“optional”关系。

## 意图

在把对象存储到一个关系数据库中时，使用数据库自己的链接机制来保留对象之间的链接，使你可以在加载时重建对象图，并由数据库来保证参照完整性。

## 问题

对象直接相互引用。在一个客服工作台应用程序中，一个 `Agent` 对象持有一个对它所属的 `Team` 的引用，而一个 `Team` 持有一个它的客服人员的列表。这些引用是内存地址。一旦进程退出，它们就毫无意义，而一张关系数据表也无法存储它们。

数据表以一种不同的方式链接数据行：把另一行的键作为一个普通的值存储起来。[对象关系阻抗失配](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch)在这里表现得尤为明显。对象可以在一个字段中持有一个引用的集合，而一个关系列只持有一个值，所以一个团队无法在放弃[第一范式](https://en.wikipedia.org/wiki/First_normal_form)的情况下把“一个客服人员 ID 的列表”保存在单个单元格中。一个一对多的链接必须被翻转过来：多的那一方持有键，而一的那一方通过一次查询找到它的子对象。

所以你需要一种有纪律的转换。在保存时，把每一个引用转换为一个键。在加载时，把每一个键转换回一个引用，而不为一个已经在内存中的对象创建第二份副本。并且，当有人修改了一个集合（把一位客服人员从账单组调到升级处理组）时，要弄清楚该更新哪些数据行。

## 背景与制约因素

- **对象可以双向导航；数据表只存储一个方向。** 一个团队列出它的客服人员，一位客服人员知道他的团队，然而数据库只记录这个链接一次，位于 `agents.team_id` 中。
- **身份必须在往返中幸存下来。** 同一个团队中的两位客服人员在加载之后必须引用同一个 `Team` 对象。否则对其中一份副本的编辑会悄无声息地消失。
- **集合是就地修改的。** 代码向列表中添加元素或从中移除元素；而数据库需要对特定的数据行进行插入、更新或删除。
- **过于急切地加载代价高昂。** 在加载时跟踪每一个外键，可能会把半个数据库拉进内存。延迟地跟踪它们则可能会为每一行产生一次查询。
- **数据库可以保护你。** 一个外键约束会拒绝孤立的引用。映射到真实的约束上，即使应用代码存在缺陷，也能把坏数据挡在外面。
- **写入顺序很重要。** 一行数据必须先存在，另一行才能引用它，而当仍有子数据行指向一个父数据行时，它就不能被删除。

## 解决方案

给每一个被映射的对象一个[标识字段](../标识字段/)，使它拥有一个其他数据行可以存储的键。然后根据每一个关联的方向来映射它：

- **单值引用。** 在引用方对象的数据表中增加一个外键列。在保存时，写入被引用对象的键（或者 null）。在加载时，读取这个键，并向另一个映射器请求这个对象，首先检查一个[标识映射](../标识映射/)，以便复用一个已经加载过的对象。
- **集合（一对多）。** 在子数据表中放一个指向所有者的外键。在加载时，按所有者的键查询子数据表。在保存时，把集合与数据库中持有的内容进行比较，并更新那些加入了或离开了的子数据行。

保存一个已修改的集合有三种常见的方式。你可以删除每一个子数据行然后重新插入，这只有在子对象专属于所有者时才是安全的（参见[依赖映射](../依赖映射/)）。你可以让子对象成为唯一被保存的一方：子对象的外键反映它的反向引用，而所有者的列表是一个只读视图。或者你可以把集合与已存储的键进行比较，并发出有针对性的更新。比较差异的方式适用于有着自己独立生命周期的子对象，例如客服人员，他们绝不能仅仅因为离开了一个团队就被删除。

参与者：

- **引用方对象**（`Agent`），它在内存中持有一个引用，在它的数据表中持有一个外键列。
- **被引用对象**（`Team`），它的标识字段提供了键。
- **映射器**，每个类一个，它们在键与引用之间来回转换。
- **标识映射**，它保证每一行在内存中只有一个对象。

## 结构

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    T["Team<br/>id, name<br/>members: Agent[]"]
    A["Agent<br/>id, name<br/>team: Team or null"]
  end
  subgraph Database["Database"]
    TT["teams<br/>id PK<br/>name"]
    AT["agents<br/>id PK<br/>name<br/>team_id FK"]
  end
  A -- "team" --> T
  T -- "members" --> A
  AT -- "team_id references teams.id" --> TT
  M["Mappers + Identity Map"] -. "key to reference" .-> Memory
  M -. "reference to key" .-> Database
```

在内存中，这个关联在两个方向上都是可导航的。在数据库中，它只住在一个地方：`agents` 上的 `team_id` 列。映射器读取这个列来填充客服人员的 `team` 字段以及团队的 `members` 列表，并在任何一方发生变化时把它写回去。标识映射位于它们之间，使账单组中的每一位客服人员都指向同一个 `Team` 实例。

## 示例

这个示例使用一个小小的 SQL 接口，其形态类似于常见的 Node.js PostgreSQL 客户端。两个映射器共享一个标识映射，而 `TeamMapper.saveMembership` 会比较集合的差异，而不是删除客服人员。

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class Team {
  readonly members: Agent[] = [];
  constructor(readonly id: number, public name: string) {}
}

class Agent {
  constructor(readonly id: number, public name: string, public team: Team | null) {}
}

type TeamRow = { id: number; name: string };
type AgentRow = { id: number; name: string; team_id: number | null };

class IdentityMap {
  readonly teams = new Map<number, Team>();
  readonly agents = new Map<number, Agent>();
}

class TeamMapper {
  constructor(private readonly db: Sql, private readonly map: IdentityMap) {}

  async find(id: number): Promise<Team> {
    const cached = this.map.teams.get(id);
    if (cached) return cached;

    const [row] = await this.db.query<TeamRow>("SELECT id, name FROM teams WHERE id = $1", [id]);
    if (!row) throw new Error(`Team ${id} not found`);
    const team = new Team(row.id, row.name);
    this.map.teams.set(id, team); // register before loading members to stop cycles

    const rows = await this.db.query<AgentRow>(
      "SELECT id, name, team_id FROM agents WHERE team_id = $1 ORDER BY name",
      [id],
    );
    for (const r of rows) {
      const agent = this.map.agents.get(r.id) ?? new Agent(r.id, r.name, team);
      this.map.agents.set(r.id, agent);
      team.members.push(agent);
    }
    return team;
  }

  // Diff the in-memory collection against the stored foreign keys.
  async saveMembership(team: Team, db: Sql = this.db): Promise<void> {
    const stored = await db.query<{ id: number }>("SELECT id FROM agents WHERE team_id = $1", [team.id]);
    const before = new Set(stored.map((r) => r.id));
    const after = new Set(team.members.map((a) => a.id));

    const removed = [...before].filter((id) => !after.has(id));
    const added = [...after].filter((id) => !before.has(id));

    if (removed.length > 0) {
      // The team_id guard stops us from undoing a move another team already saved.
      await db.query("UPDATE agents SET team_id = NULL WHERE id = ANY($1) AND team_id = $2", [removed, team.id]);
    }
    if (added.length > 0) {
      await db.query("UPDATE agents SET team_id = $1 WHERE id = ANY($2)", [team.id, added]);
    }
  }
}

class AgentMapper {
  constructor(
    private readonly db: Sql,
    private readonly map: IdentityMap,
    private readonly teams: TeamMapper,
  ) {}

  async find(id: number): Promise<Agent> {
    const cached = this.map.agents.get(id);
    if (cached) return cached;

    const [row] = await this.db.query<AgentRow>("SELECT id, name, team_id FROM agents WHERE id = $1", [id]);
    if (!row) throw new Error(`Agent ${id} not found`);
    // Single-valued reference: key to object, through the identity map.
    const team = row.team_id === null ? null : await this.teams.find(row.team_id);
    return this.map.agents.get(id) ?? this.register(new Agent(row.id, row.name, team));
  }

  async insert(name: string, team: Team | null): Promise<Agent> {
    const [row] = await this.db.query<{ id: number }>(
      "INSERT INTO agents (name, team_id) VALUES ($1, $2) RETURNING id",
      [name, team?.id ?? null], // object to key
    );
    const agent = this.register(new Agent(row.id, name, team));
    team?.members.push(agent);
    return agent;
  }

  private register(agent: Agent): Agent {
    this.map.agents.set(agent.id, agent);
    return agent;
  }
}

function moveAgent(agent: Agent, to: Team): void {
  const from = agent.team;
  if (from) from.members.splice(from.members.indexOf(agent), 1);
  to.members.push(agent);
  agent.team = to; // keep both sides of the association consistent
}

// Usage: reassign an agent and persist both collections in one transaction.
export async function reassign(db: Sql, agentId: number, toTeamId: number): Promise<void> {
  const map = new IdentityMap();
  const teams = new TeamMapper(db, map);
  const agents = new AgentMapper(db, map, teams);

  const agent = await agents.find(agentId);
  const from = agent.team;
  const to = await teams.find(toTeamId);
  moveAgent(agent, to);

  await db.transaction(async (tx) => {
    await teams.saveMembership(to, tx);
    if (from) await teams.saveMembership(from, tx);
  });
}
```

注意三个细节。`find` 在加载成员之前就把团队登记到标识映射中，这防止了一个循环（团队加载客服人员，客服人员加载团队）无限地递归下去。`moveAgent` 更新了关联的两边，因为内存中没有任何东西会替你这样做。而 `AND team_id = $2` 这个守卫让保存顺序变得无关紧要：如果升级处理组先保存并认领了这位客服人员，那么账单组之后的“移除”就找不到匹配的数据行，从而不会动这位客服人员。

与之相配的模式很简短：`agents.team_id integer NULL REFERENCES teams(id)`，外加一个 `team_id` 上的索引。许多数据库不会自动为外键列建立索引，而没有这个索引的话，对一个团队的每一次 `find` 都会扫描整张客服人员表。

## 何时使用

- 两个类之间有一对一或多对一的关系，例如一个订单与它的客户，或者一批货物与它的仓库。
- 一个父对象有一个一对多的子对象集合，而这些子对象本身就是独立的对象，例如一个团队与它的客服人员。
- 你希望数据库通过一个约束在这个链接上保证[参照完整性](https://en.wikipedia.org/wiki/Referential_integrity)。
- 你在编写或配置一个[数据映射器](../数据映射器/)，并且需要持久化引用的默认方式。
- 报表工具中的查询必须能够用普通的 SQL 直接连接这些数据表。

## 何时不使用

- 关系是多对多的，例如员工与技能。一个外键列无法持有多个值；使用[关联表映射](../关联表映射/)。
- 子对象完全归单个父对象所有，从不共享，也从不被单独查询。[依赖映射](../依赖映射/)让所有者的映射器可以整体地保存它们，而无需比较差异。
- 被引用的“对象”实际上是一个没有身份的值，例如一笔金额或一个地址。使用[嵌入值](../嵌入值/)，并把它的字段存储在所有者的数据行中。
- 被引用的数据住在另一个服务或数据库中。一个外键无法跨越那条边界；把远程标识符作为一个普通的值存储起来，并接受没有任何东西会强制保证它。
- 一整个子图总是只作为一个整块被加载和保存，从不被查询。[序列化大对象](../序列化大对象/)可能更简单。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 使用数据库原生的链接机制，所以约束、级联和连接查询全都可以工作。 | 集合是反向存储的，所以保存一个列表意味着要比较差异或重写子数据行。 |
| 模式保持规范化，并且任何 SQL 工具都可以读取。 | 朴素地加载一个对象图会触发 [n-1-查询问题](../n-1-查询问题/)。 |
| 每一个引用一个列，存储和索引起来都很便宜。 | 多对多的链接需要一个不同的模式。 |
| 适用于每一种关系数据库和每一种 ORM。 | 插入和删除的顺序必须遵守约束，这让批量处理变得复杂。 |
| 内存中的双向导航不需要额外的存储代价。 | 内存中的两边都必须手工保持一致。 |

核心矛盾在于对象持有集合的方式与数据表持有链接的方式之间。外键映射拥抱数据表的视角，这为你换来了完整性、范式以及普通 SQL 的访问能力，而作为交换，你的映射代码必须把集合的编辑转换为数据行的更新，并决定要加载对象图的多少部分。大多数缺陷都住在这种转换之中，尤其是在集合的保存路径上，以及在意外出现的延迟加载链条中。

## 实现要点

- **选定一个拥有方。** 在双向关联中，决定写入哪一方的状态。Java Persistence API 称之为“拥有方”（owning side），并在保存时忽略另一方（`mappedBy`）。从两边都写入会招致相互冲突的更新。
- **批量加载以避免 N+1。** 当你加载 200 个订单时，收集它们的客户 ID，并在一次 `WHERE id = ANY($1)` 查询中获取客户，或者使用连接查询。对于你很少跟踪的引用，与[延迟加载](../延迟加载/)结合使用。
- **按依赖关系对写入进行排序。** 先插入父数据行再插入子数据行，先删除子数据行再删除父数据行。一个[工作单元](../工作单元/)可以对它的待处理变更进行排序，或者在支持它的数据库中，你可以把约束声明为 `DEFERRABLE INITIALLY DEFERRED`。
- **有意识地选择删除规则。** `ON DELETE CASCADE` 适合被拥有的子对象，`SET NULL` 适合像客服人员的团队这样的可选链接，而 `RESTRICT` 保护那些你绝不能让其成为孤儿的记录。
- **为每一个你会按其查询的外键列建立索引。** 删除父数据行时的约束检查也需要它。
- **测试移动的情形。** 最棘手的缺陷出现在一个对象在同一个事务中离开一个集合并加入另一个集合的时候。测试两种保存顺序。

## 已知应用

- Hibernate 和其他 Java Persistence API 提供者把 `@ManyToOne` 和 `@OneToMany` 关联映射到外键列，并用 `@JoinColumn` 来命名这个列。
- Ruby on Rails 的 Active Record 用子数据表上的一个 `<name>_id` 列来实现 `belongs_to` 和 `has_many`。
- Entity Framework Core 用外键属性来对一对多和一对一关系进行建模，并且可以在迁移中生成约束。
- Django 的 `ForeignKey` 字段会创建一个 `<name>_id` 列、一个约束和一个索引，并通过一个关联管理器暴露反向的集合。

## 相关模式

- [关联表映射](../关联表映射/)：用于多对多链接的替代方案，使用一张单独的链接表。
- [依赖映射](../依赖映射/)：一种特化，由所有者的映射器保存专属于它的子对象，这简化了集合的更新。
- [标识字段](../标识字段/)：提供外键所存储的键。
- [标识映射](../标识映射/)：确保跟踪一个外键会返回已经在内存中的对象。
- [延迟加载](../延迟加载/)：把对一个外键的跟踪推迟到代码触及这个引用的时候。
- [数据映射器](../数据映射器/)：通常实现这种映射的那一层。
- [工作单元](../工作单元/)：对插入和删除进行排序，使约束得到满足。
- [n-1-查询问题](../n-1-查询问题/)：一次一行地跟踪外键时经典的性能陷阱。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。这个模式的出处，位于关于对象关系结构模式的那一章中。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Foreign Key Mapping”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/foreignKeyMapping.html>
- Bill Karwin，*SQL Antipatterns: Avoiding the Pitfalls of Database Programming*，Pragmatic Bookshelf，2010 年。“Keyless Entry”一章主张声明外键约束。<https://pragprog.com/titles/bksqla/sql-antipatterns/>
- Scott W. Ambler，“Mapping Objects to Relational Databases: O/R Mapping In Detail”，Agile Data。<http://www.agiledata.org/essays/mappingObjects.html>
- PostgreSQL 文档，“Constraints”（外键与参照动作）。<https://www.postgresql.org/docs/current/ddl-constraints.html>
- Microsoft，“Introduction to relationships”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/modeling/relationships>
- Ruby on Rails Guides，“Active Record Associations”。<https://guides.rubyonrails.org/association_basics.html>
- Hibernate ORM 用户指南，“Associations”。<https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Wikipedia，“Foreign key”。<https://en.wikipedia.org/wiki/Foreign_key>
