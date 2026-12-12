---
title: 基于关系的访问控制
slug: 基于关系的访问控制
category: security
kind: pattern
summary: 通过沿着一个图中用户与对象之间的关系，例如……的所有者、……的成员或……的父文件夹，来决定访问。
aliases:
  - ReBAC
  - Zanzibar 式授权
  - Zanzibar-style authorization
tags:
  - authorization
  - access-control
  - graph
  - collaboration
related:
  - 基于角色的访问控制
  - 基于属性的访问控制
  - 策略执行点
  - 基于能力的安全
  - 多租户
  - 物化视图
  - 最小权限原则
---
# 基于关系的访问控制

## 概要

基于关系的访问控制（ReBAC）存储“主体与对象有某种关系”这种形式的事实（Alice 是 Q3 计划的一位编辑者，Q3 计划位于 Finance 文件夹中，Bob 是 Finance 团队的一名成员），并通过询问是否有一条关系路径把用户与资源连接起来来对一个请求做出决策。关于关系如何相互蕴含的规则（“编辑者也是查看者”、“一个文件夹的查看者是它的文档的查看者”）在一个模式中被声明一次。Google 的 Zanzibar 系统让这个模型在大型协作产品中成为了主流。

## 别名

ReBAC、Zanzibar 式授权（Zanzibar-style authorization）、细粒度授权（一个宽泛的营销术语，也涵盖 ABAC）。Carrie Gates 在 2007 年针对社交网络提出了“基于关系的访问控制”这个术语，在社交网络中，访问跟随好友关系以及类似的联系。

## 意图

以协作软件实际授予权限的方式来表示权限，即通过所有权、共享、组成员关系和包含关系，使一个单一的、一致的服务可以为数十亿个对象回答“这个用户可以对这个对象做这件事吗？”。

## 问题

你正在构建一个文档协作产品。用户所期望的规则是：

- 一份文档的创建者拥有它。所有者可以编辑和共享。
- 任何被以编辑者身份共享了一份文档的人都可以编辑；被以查看者身份共享的人可以查看。
- 文档存在于文件夹之中。任何可以查看一个文件夹的人都可以查看它里面任何深度的一切。
- 文档可以与一个团队共享。团队包含用户和其他团队。
- 组织管理员可以查看他们组织中的一切。

你尝试了[基于角色的访问控制](../基于角色的访问控制/)：角色是全局的（“编辑者”），但这些权限是按对象的。按对象的角色很快就意味着每一份文档一个角色。你尝试了在每一份文档上设置访问控制列表：那样一来，移动一个文件夹就意味着要重写一万个后代的 ACL，而把 Bob 添加到 Finance 团队意味着要更新每一份与 Finance 共享的文档。你尝试了[基于属性的访问控制](../基于属性的访问控制/)：一条像“用户位于任何一个祖先文件夹的共享列表中的任何一个团队之中”这样的策略，变成了埋在应用程序代码中的递归查询，在 Web 应用、搜索索引器和移动 API 中被重复，每一处都带着略有不同的缺陷。

权限是一个图。你需要一个存储这个图、并回答关于它的可达性问题的模型。

## 背景与制约因素

- **权限附加在单独的对象上**，而这样的对象可能有数十亿个。
- **通过包含关系进行继承。** 文件夹、项目和组织把权限向下传递给它们所包含的东西。
- **组会嵌套。** 团队包含团队，而与一个团队的共享必须立即跟随成员关系的变化。
- **许多服务需要同样的答案。** 编辑器、搜索索引、通知、导出和公共 API 都需要一致的决策。
- **延迟。** 一个页面可能需要几十次检查；每一次都必须只花几毫秒。
- **一致性。** 如果 Alice 把 Bob 从一份文档中移除，然后添加了一个机密段落，Bob 绝不能看到这个段落。Zanzibar 论文把这称为“新敌人”问题。
- **列出。** 用户想要“所有与我共享的文档”，这是一次检查的反方向。

## 解决方案

把授权数据建模为**关系元组** `object#relation@subject`，其中主体要么是一个用户，要么是一个**用户集**，例如 `team:finance#member`（Finance 团队的所有成员）。声明一个**模式**（命名空间配置），为每一种对象类型说明存在哪些关系，以及权限如何从它们计算出来：

- **直接关系**：`doc:q3-plan#editor@user:alice`。
- **计算关系**：`viewer` 包含每一个 `editor`。
- **元组到用户集（继承）**：一份文档的 `viewer` 包含它的 `parent` 文件夹的 `viewer`。
- **集合运算**：并集，在某些系统中还有交集和排除（“除被屏蔽用户之外的查看者”）。

一次**检查**就是一次[图遍历](https://en.wikipedia.org/wiki/Graph_traversal)：是否有任何一条路径从资源和权限通向用户？一个**列出**或**展开**查询则沿着另一个方向遍历图。

参与者有：

- **元组存储**：持久化关系元组，带有用于一致性的版本控制或时间戳。
- **模式**：把关系变成权限的规则。
- **检查引擎**：在元组上评估模式，带有缓存和深度限制。
- **写入者**：在用户共享、移动、加入或离开时记录关系的应用程序代码。
- **[策略执行点](../策略执行点/)**：在每一个操作之前调用检查。

## 结构

```mermaid
flowchart LR
    alice((user:alice)) -- member --> fin[team:finance]
    bob((user:bob)) -- editor --> doc[doc:q3-plan]
    fin -- "viewer (via team:finance#member)" --> folder[folder:finance]
    folder -- parent --> doc
    carol((user:carol)) -- owner --> doc
    doc -. "viewer = owner ∪ editor ∪ direct viewer ∪ parent#viewer" .-> rule[schema]
```

为了检查 Alice 是否可以查看 Q3 计划，引擎应用 `doc#viewer` 的模式：它查找 Alice 是否是这份文档的一位所有者、一位编辑者或一位直接查看者，然后沿着 `parent` 到达 Finance 文件夹并检查 `folder#viewer`。那个关系包含用户集 `team:finance#member`，而 Alice 是一名成员。一条路径存在，所以答案是肯定的。把 Alice 从团队中移除会打断这条路径，而通过它到达的每一份文档都会立即对这位用户不可见。

## 示例

这个 TypeScript 草图实现了一个小型的 Zanzibar 式引擎：元组、一个带有计算关系和继承关系的模式，以及一个带有循环保护和深度限制的检查。一个生产系统还会添加持久化、索引、缓存和一致性令牌。

```typescript
type ObjectRef = `${string}:${string}`;      // "doc:q3-plan"
type SubjectRef = ObjectRef | `${ObjectRef}#${string}`; // "user:alice" or "team:finance#member"

interface Tuple {
  object: ObjectRef;
  relation: string;
  subject: SubjectRef;
}

type Rewrite =
  | { kind: "this" }                                  // direct tuples on this relation
  | { kind: "computed"; relation: string }            // another relation on the same object
  | { kind: "tupleToUserset"; via: string; relation: string }; // follow "via", check relation there

type Schema = Record<string, Record<string, readonly Rewrite[]>>; // type -> relation -> union of rewrites

export class RelationshipStore {
  private readonly byObjectRelation = new Map<string, Set<SubjectRef>>();

  write(tuple: Tuple): void {
    const key = `${tuple.object}#${tuple.relation}`;
    const set = this.byObjectRelation.get(key) ?? new Set<SubjectRef>();
    set.add(tuple.subject);
    this.byObjectRelation.set(key, set);
  }

  delete(tuple: Tuple): void {
    this.byObjectRelation.get(`${tuple.object}#${tuple.relation}`)?.delete(tuple.subject);
  }

  subjects(object: ObjectRef, relation: string): ReadonlySet<SubjectRef> {
    return this.byObjectRelation.get(`${object}#${relation}`) ?? new Set();
  }
}

export class PermissionChecker {
  constructor(
    private readonly schema: Schema,
    private readonly store: RelationshipStore,
    private readonly maxDepth = 25,
  ) {}

  check(object: ObjectRef, relation: string, user: ObjectRef): boolean {
    return this.visit(object, relation, user, 0, new Set());
  }

  private visit(object: ObjectRef, relation: string, user: ObjectRef, depth: number, seen: Set<string>): boolean {
    if (depth > this.maxDepth) throw new Error(`Relationship graph too deep at ${object}#${relation}`);
    const key = `${object}#${relation}`;
    if (seen.has(key)) return false; // cycle: this branch adds nothing new
    seen.add(key);

    const type = object.slice(0, object.indexOf(":"));
    const rewrites = this.schema[type]?.[relation];
    if (!rewrites) throw new Error(`Unknown relation ${type}#${relation}`);

    for (const rewrite of rewrites) {
      switch (rewrite.kind) {
        case "this":
          for (const subject of this.store.subjects(object, relation)) {
            if (subject === user) return true;
            if (subject.includes("#")) {
              const [setObject, setRelation] = subject.split("#") as [ObjectRef, string];
              if (this.visit(setObject, setRelation, user, depth + 1, seen)) return true;
            }
          }
          break;
        case "computed":
          if (this.visit(object, rewrite.relation, user, depth + 1, seen)) return true;
          break;
        case "tupleToUserset":
          for (const linked of this.store.subjects(object, rewrite.via)) {
            if (this.visit(linked as ObjectRef, rewrite.relation, user, depth + 1, seen)) return true;
          }
          break;
      }
    }
    return false;
  }
}
```

文档产品的模式和用法：

```typescript
const schema: Schema = {
  user: {},
  team: { member: [{ kind: "this" }] },
  org: { admin: [{ kind: "this" }] },
  folder: {
    org: [{ kind: "this" }],
    parent: [{ kind: "this" }],
    editor: [{ kind: "this" }, { kind: "tupleToUserset", via: "parent", relation: "editor" }],
    viewer: [
      { kind: "this" },
      { kind: "computed", relation: "editor" },
      { kind: "tupleToUserset", via: "parent", relation: "viewer" },
      { kind: "tupleToUserset", via: "org", relation: "admin" },
    ],
  },
  doc: {
    parent: [{ kind: "this" }],
    owner: [{ kind: "this" }],
    editor: [
      { kind: "this" },
      { kind: "computed", relation: "owner" },
      { kind: "tupleToUserset", via: "parent", relation: "editor" },
    ],
    viewer: [
      { kind: "this" },
      { kind: "computed", relation: "editor" },
      { kind: "tupleToUserset", via: "parent", relation: "viewer" },
    ],
  },
};

const store = new RelationshipStore();
const authz = new PermissionChecker(schema, store);

// Written by application code when users create, share, move, and join.
store.write({ object: "team:finance", relation: "member", subject: "user:alice" });
store.write({ object: "folder:finance", relation: "viewer", subject: "team:finance#member" });
store.write({ object: "folder:finance", relation: "org", subject: "org:acme" });
store.write({ object: "doc:q3-plan", relation: "parent", subject: "folder:finance" });
store.write({ object: "doc:q3-plan", relation: "owner", subject: "user:carol" });
store.write({ object: "doc:q3-plan", relation: "editor", subject: "user:bob" });
store.write({ object: "org:acme", relation: "admin", subject: "user:dana" });

console.log(authz.check("doc:q3-plan", "viewer", "user:alice")); // true, via team and folder
console.log(authz.check("doc:q3-plan", "editor", "user:alice")); // false
console.log(authz.check("doc:q3-plan", "viewer", "user:dana"));  // true, org admin via folder
console.log(authz.check("doc:q3-plan", "editor", "user:carol")); // true, owner implies editor

store.delete({ object: "team:finance", relation: "member", subject: "user:alice" });
console.log(authz.check("doc:q3-plan", "viewer", "user:alice")); // false
```

应用程序从不包含一条像“一个文件夹的查看者可以查看它的文档”这样的规则。它在事实发生时写下它们，并提出问题。移动一份文档只是一次元组更改（它的 `parent`），无论这次移动影响了多少人。

## 何时使用

- 用户与其他用户、团队或链接共享单独的对象，就像在文档编辑器、文件存储、代码托管和项目工具中那样。
- 权限通过诸如组织、项目、文件夹和文件之类的包含层次结构进行继承。
- 组会嵌套并且经常变化，而访问必须立即跟随成员关系的变化。
- 许多服务必须给出同样的答案，所以你想要一个带有一个模式的授权服务。
- 你需要从同样的数据中同时回答“用户 U 可以访问对象 O 吗？”以及“U 可以访问哪些对象？”。

## 何时不使用

- 访问跟随少数几个工作职能，没有按对象的共享。[基于角色的访问控制](../基于角色的访问控制/)更简单。
- 决策主要取决于资源的属性和上下文（金额、分类、时间、设备）。[基于属性的访问控制](../基于属性的访问控制/)可以直接表达这些；许多 ReBAC 系统为其余部分添加了属性条件。
- 你无法让元组存储与事实来源保持同步。一个过时的关系图会授予产品认为已经被撤销的访问权限。
- 一个小应用，在那里“所有者或被共享者”只是一次有索引的 SQL 连接。为此建立一个完整的授权服务是大量的基础设施。
- 资源应当携带它自己的权限，就像一个任何人都可以打开的链接那样。那更接近于[基于能力的安全](../基于能力的安全/)或一个[代客密钥](../代客密钥/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 自然地对共享、组和包含关系进行建模 | 需要一个专门的、高可用的服务和数据存储 |
| 在所有服务之间给出一个一致的答案 | 元组复制了应用程序数据库中的事实；双写可能会产生偏离 |
| 成员关系和层次结构的变化立即生效 | 如果没有仔细的缓存，很深或很宽的图会让检查代价高昂 |
| 同时支持检查和反向列出 | 一致性（“新敌人”问题）需要快照令牌或类似的机制 |
| 模式小而可审查 | 没有扩展的话，与上下文相关的条件（时间、金额）很难适配 |

核心矛盾在于集中化与局部性之间。一个中心化的关系服务给每一个产品表面同样的答案，并让撤销立即生效，但它成为了每一个请求的关键路径上的一个依赖，而它的数据必须与应用程序自己的记录保持同步。Zanzibar 通过全局复制、激进的缓存以及一致性令牌（称为 zookie）解决了这个问题，这种令牌让一个客户端可以请求一个至少与某次给定的写入一样新鲜的答案。较小的系统通常接受读取时有界的过时，只在改变权限的写入之后才要求全新的检查。

## 实现要点

- **让模式保持小巧。** 每种对象类型只有少数几种关系类型，并从中计算出权限，这比几十种直接关系更容易推理。
- **当存储位于你的数据库中时，在与领域变更相同的事务中写入元组**；当它是一个单独的服务时，使用一个发件箱，使共享和权限不会产生偏离。
- **为新敌人问题做好规划。** 在撤销访问之后，随后的任何读取都必须使用一个至少与这次撤销一样新的快照。
- **为搜索设定界限。** 强制执行一个最大深度并检测循环，就像示例所做的那样，并对会产生很深路径的模式发出告警。
- **在有回报的地方进行预计算。** Zanzibar 的 Leopard 索引把深度嵌套的组成员关系扁平化；一个“对用户可见的文档”的[物化视图](../物化视图/)为列表页面提供服务。
- **在检索之后或者用预先计算的 ACL 字段过滤搜索结果。** 为 10,000 个搜索命中中的每一个询问授权服务太慢了；每次后过滤一页，或者把可见性编入索引。
- **按租户限定范围。** 给对象标识符加上租户前缀，或者运行单独的存储，使一个模式缺陷无法把两个客户连接起来（参见[多租户](../多租户/)）。

## 已知应用

- Google Zanzibar 为 Google Drive、YouTube、日历、Cloud 和地图提供授权服务，正如它 2019 年的 USENIX ATC 论文中所描述的那样。
- OpenFGA，一个起源于 Auth0 的云原生计算基金会项目，实现了一个受 Zanzibar 启发的模型。
- 来自 AuthZed 的 SpiceDB 是一个受 Zanzibar 启发的开源数据库，带有一种模式语言和一致性令牌。
- Ory Keto 实现了 Zanzibar 式的关系元组。
- 社交网络应用诸如“好友的好友可以看到这篇帖子”之类的关系规则，这正是这个术语最初被提出的场景。

## 相关模式

- [基于角色的访问控制](../基于角色的访问控制/)：ReBAC 可以表达 RBAC（一个角色是与一个组织对象之间的一种关系），但增加了按对象的关系和继承。
- [基于属性的访问控制](../基于属性的访问控制/)：根据属性谓词而不是图路径做出决策；混合方案为关系添加了属性条件。
- [策略执行点](../策略执行点/)：应用程序调用检查 API 的地方。
- [基于能力的安全](../基于能力的安全/)：权限随一个引用一起传递，而不是在一个中心化的图中被查找。
- [物化视图](../物化视图/)：用于列出一个用户可以看到什么的预先计算的反向索引。
- [多租户](../多租户/)：租户隔离必须被设计进对象标识符和模式之中。
- [最小权限原则](../最小权限原则/)：按对象的共享让用户可以恰好授予一位协作者所需要的访问权限。

## 参考文献与延伸阅读

- Ruoming Pang、Ramón Cáceres、Mike Burrows 等，“Zanzibar: Google's Consistent, Global Authorization System”，2019 USENIX Annual Technical Conference。<https://www.usenix.org/conference/atc19/presentation/pang>
- Carrie E. Gates，“Access Control Requirements for Web 2.0 Security and Privacy”，IEEE Web 2.0 Privacy and Security Workshop，2007 年。
- Philip W. L. Fong，“Relationship-Based Access Control: Protection Model and Policy Language”，第一届 ACM Conference on Data and Application Security and Privacy（CODASPY）论文集，2011 年。
- OpenFGA 文档。<https://openfga.dev/>
- AuthZed，SpiceDB 文档。<https://authzed.com/docs>
- OWASP，“Authorization Cheat Sheet”，OWASP Cheat Sheet Series。<https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia，“Relationship-based access control”。<https://en.wikipedia.org/wiki/Relationship-based_access_control>
