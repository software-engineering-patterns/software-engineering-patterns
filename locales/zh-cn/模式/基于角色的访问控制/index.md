---
title: 基于角色的访问控制
slug: 基于角色的访问控制
category: security
kind: pattern
summary: 把权限授予反映工作职能的命名角色，然后把角色授予用户，使访问跟随人们所做的事情，而不是他们是谁。
aliases:
  - RBAC
  - 基于角色的安全
  - Role-based security
tags:
  - authorization
  - access-control
  - identity
  - enterprise
related:
  - 基于属性的访问控制
  - 基于关系的访问控制
  - 策略执行点
  - 最小权限原则
  - 权限分离
  - 多租户
  - 审计跟踪
---
# 基于角色的访问控制

## 概要

基于角色的访问控制（RBAC）在用户与权限之间放入了一层命名的角色。管理员定义与工作职能相符的角色（“支持专员”、“仓库经理”），把权限附加到角色上，并把用户分配给角色；如果一个用户的任何一个角色授予了某个操作，这个用户就可以执行它。它是业务软件中部署最广泛的[授权](https://en.wikipedia.org/wiki/Authorization)模型，因为它与组织已有的对职责的思考方式相符。

## 别名

RBAC、基于角色的安全（role-based security）。这个模型由 NIST 的 David Ferraiolo 和 Richard Kuhn 于 1992 年形式化，并于 2004 年被标准化为 ANSI INCITS 359。

## 意图

通过把访问决策表达为稳定的工作职能，让它们在组织的规模上变得可管理，使招聘、调动和离职只需要更改少数几个角色分配，而不是数百个单独的权限。

## 问题

一家批发分销商的订单管理系统一开始使用的是按用户的权限。每一位员工都有一行复选框：`orders.view`、`orders.refund`、`inventory.adjust`、`pricing.edit`，还有另外四十个。当 Maria 加入退货团队时，一位管理员从一位同事那里复制了复选框。一年之后，当这位员工调到采购部门时，有人添加了采购权限，却没有人移除退货权限。

三年之后，审计师提出了两个问题。“谁可以发放超过 10,000 美元的退款？”需要扫描每一位用户的复选框。“为什么这位采购文员可以批准退款？”则没有任何人记得答案。权限蔓延（有时被称为特权蠕变）让几十个人拥有了他们不再需要的权利，而下一位新员工会得到他们的模板同事碰巧积累下来的任何东西。复选框清单模型随着用户数乘以权限数而增长，而没有人能够对一个那么大的矩阵进行推理。

## 背景与制约因素

- **组织用工作职能来思考。** 经理们说出“退货团队需要为订单退款”，远比他们为每个人审查 40 个复选框要容易。
- **人们换工作的频率高于工作本身变化的频率。** 被称为“退货专员”的那组职责多年来都是稳定的；而其中的人则不是。
- **审计师需要可以回答的问题。** “谁持有退款权限，以及是通过哪个角色持有的？”必须有一个快速的、可证明的答案。
- **最小权限。** 每一位用户应当只持有他们当前职责所需要的权利（参见[最小权限原则](../最小权限原则/)）。
- **职责分离。** 有些组合，例如创建一个供应商并批准向那个供应商的付款，绝不能落在同一个人身上。
- **上下文有时很重要。** “经理可以批准退款，但只能批准他们自己区域的退款”并不适合一个纯粹的角色检查。
- **简单性。** 开发者需要一个他们可以在任何地方调用的检查，而无需一次远程往返或一种策略语言。

## 解决方案

引入**角色**作为分配的单位。权限只被授予角色；用户只通过角色获得权限。授权问题变成了：分配给这个用户的任何一个角色是否带有这个权限？

NIST 模型定义了四个层级，大多数系统使用前两个或前三个：

- **核心 RBAC**：用户、角色、权限（操作加上对象类型）、用户到角色的分配、角色到权限的分配，以及用户在其中激活自己部分角色的会话。
- **层次 RBAC**：角色从其他角色继承，所以“退货组长”包含了“退货专员”所拥有的一切，再加上更多。
- **静态职责分离**：禁止把相互冲突的角色分配给同一个用户的约束。
- **动态职责分离**：禁止在同一个会话中激活相互冲突的角色的约束，即使用户同时持有两者。

参与者有：

- **用户**：一个人或一个服务身份。
- **角色**：一个由组织定义的、命名的工作职能。
- **权限**：对一种资源类型的一个被批准的操作，例如 `refund:approve`。
- **分配**：两个多对多关系，用户到角色，以及角色到权限。
- **授权检查**：一个函数，通常在一个[策略执行点](../策略执行点/)处被调用，回答“这个用户可以做这件事吗？”。

RBAC 回答的是关于对资源类型的操作的问题。它本身并不说明一个用户可以接触哪些单独的订单。按租户、区域或所有权限定范围，通常是通过限定于一个资源的角色分配（例如“EU 区域的经理”）来添加的，或者通过把 RBAC 与属性或关系结合起来。

## 结构

```mermaid
classDiagram
    class User {
      id
    }
    class Role {
      name
      inherits: Role[]
    }
    class Permission {
      action
      resourceType
    }
    class RoleAssignment {
      scope
    }
    User "1" --> "*" RoleAssignment
    RoleAssignment "*" --> "1" Role
    Role "*" --> "*" Permission : grants
    Role "*" --> "*" Role : inherits
```

一个用户持有角色分配，可以选择把它们限定在一个范围之内，例如一个租户或区域。每一个角色授予一组权限，并且可以继承较低级角色的权限。在检查时，系统通过层次结构展开用户的角色，求它们权限的并集，并查找所请求的那一个。每一个答案都可以被解释为一条路径：用户、分配、角色、可能还有被继承的角色、权限。

## 示例

这个 TypeScript 模型支持角色层次结构、限定于租户的分配、静态职责分离以及用于审计的解释。权限是有类型的字符串字面量，所以一个拼写错误会在编译时失败。

```typescript
type Permission =
  | "order:view"
  | "order:edit"
  | "refund:request"
  | "refund:approve"
  | "vendor:create"
  | "payment:approve"
  | "inventory:adjust";

interface RoleDefinition {
  name: string;
  permissions: readonly Permission[];
  inherits?: readonly string[];
}

interface RoleAssignment {
  userId: string;
  role: string;
  tenantId: string; // assignments are scoped to one tenant
}

export class AccessDeniedError extends Error {
  constructor(userId: string, permission: Permission, tenantId: string) {
    super(`User ${userId} lacks ${permission} in tenant ${tenantId}`);
    this.name = "AccessDeniedError";
  }
}

export class RoleCatalog {
  private readonly roles = new Map<string, RoleDefinition>();
  private readonly expanded = new Map<string, ReadonlySet<Permission>>();

  constructor(
    definitions: readonly RoleDefinition[],
    private readonly conflicts: readonly [string, string][] = [],
  ) {
    for (const def of definitions) this.roles.set(def.name, def);
    for (const def of definitions) this.expanded.set(def.name, this.expand(def.name, new Set()));
  }

  permissionsOf(role: string): ReadonlySet<Permission> {
    const perms = this.expanded.get(role);
    if (!perms) throw new Error(`Unknown role ${role}`);
    return perms;
  }

  checkSeparationOfDuty(roles: readonly string[]): void {
    for (const [a, b] of this.conflicts) {
      if (roles.includes(a) && roles.includes(b)) {
        throw new Error(`Roles ${a} and ${b} may not be held by the same user`);
      }
    }
  }

  private expand(role: string, visiting: Set<string>): Set<Permission> {
    if (visiting.has(role)) throw new Error(`Role hierarchy cycle at ${role}`);
    const def = this.roles.get(role);
    if (!def) throw new Error(`Unknown role ${role}`);
    visiting.add(role);
    const result = new Set<Permission>(def.permissions);
    for (const parent of def.inherits ?? []) {
      for (const p of this.expand(parent, visiting)) result.add(p);
    }
    visiting.delete(role);
    return result;
  }
}

export class RoleBasedAuthorizer {
  private readonly assignments: RoleAssignment[] = [];

  constructor(private readonly catalog: RoleCatalog) {}

  assign(assignment: RoleAssignment): void {
    const current = this.rolesOf(assignment.userId, assignment.tenantId);
    this.catalog.checkSeparationOfDuty([...current, assignment.role]);
    this.catalog.permissionsOf(assignment.role); // throws on unknown role
    this.assignments.push(assignment);
  }

  revoke(userId: string, role: string, tenantId: string): void {
    const i = this.assignments.findIndex(
      (a) => a.userId === userId && a.role === role && a.tenantId === tenantId,
    );
    if (i >= 0) this.assignments.splice(i, 1);
  }

  can(userId: string, permission: Permission, tenantId: string): boolean {
    return this.explain(userId, permission, tenantId) !== undefined;
  }

  demand(userId: string, permission: Permission, tenantId: string): void {
    if (!this.can(userId, permission, tenantId)) {
      throw new AccessDeniedError(userId, permission, tenantId);
    }
  }

  /** Returns the role that grants the permission, for audit logs. */
  explain(userId: string, permission: Permission, tenantId: string): string | undefined {
    return this.rolesOf(userId, tenantId).find((r) => this.catalog.permissionsOf(r).has(permission));
  }

  holdersOf(permission: Permission, tenantId: string): string[] {
    return [
      ...new Set(
        this.assignments
          .filter((a) => a.tenantId === tenantId && this.catalog.permissionsOf(a.role).has(permission))
          .map((a) => a.userId),
      ),
    ];
  }

  private rolesOf(userId: string, tenantId: string): string[] {
    return this.assignments.filter((a) => a.userId === userId && a.tenantId === tenantId).map((a) => a.role);
  }
}
```

在订单服务中的用法。角色定义存在于像代码一样被审查的配置之中，而服务检查的是权限，而永远不是角色名称。

```typescript
const catalog = new RoleCatalog(
  [
    { name: "returns-agent", permissions: ["order:view", "refund:request"] },
    { name: "returns-lead", permissions: ["refund:approve"], inherits: ["returns-agent"] },
    { name: "purchasing-clerk", permissions: ["order:view", "vendor:create"] },
    { name: "accounts-payable", permissions: ["payment:approve"] },
  ],
  [["purchasing-clerk", "accounts-payable"]], // create vendor and pay vendor must be split
);

const authz = new RoleBasedAuthorizer(catalog);
authz.assign({ userId: "maria", role: "returns-lead", tenantId: "acme-wholesale" });
authz.assign({ userId: "dev", role: "purchasing-clerk", tenantId: "acme-wholesale" });

async function approveRefund(userId: string, tenantId: string, refundId: string): Promise<void> {
  authz.demand(userId, "refund:approve", tenantId);
  console.info(`refund ${refundId} approved by ${userId} via ${authz.explain(userId, "refund:approve", tenantId)}`);
  // ...mark the refund approved and publish an event
}

await approveRefund("maria", "acme-wholesale", "rf-1009"); // allowed via returns-lead
console.log(authz.holdersOf("refund:approve", "acme-wholesale")); // ["maria"]

try {
  authz.assign({ userId: "dev", role: "accounts-payable", tenantId: "acme-wholesale" });
} catch (e) {
  console.warn((e as Error).message); // separation of duty violation
}
```

注意 `approveRefund` 请求的是 `refund:approve`，而不是 `returns-lead`。在代码中检查角色名称（`if (user.role === "admin")`）会把组织结构图焊死在源代码中，而每一次重组都会变成一次部署。

## 何时使用

- 访问跟随工作职能，而工作职能相当稳定并且数量不多（几十个，而不是几千个）。
- 不是开发者的管理员必须通过一个用户界面授予和撤销访问。
- 你必须快速地回答诸如“谁可以批准付款，以及为什么？”之类的审计问题。
- 你需要针对诸如 SOX 或 PCI DSS 之类的合规制度的职责分离约束。
- 你的平台向客户暴露访问控制，而客户期望熟悉的角色名称（查看者、编辑者、管理员）。

## 何时不使用

- 决策取决于特定资源或请求的属性：记录的分类、金额、时间、用户的位置。使用[基于属性的访问控制](../基于属性的访问控制/)，可能与角色并用。
- 访问跟随所有权以及用户之间的共享，例如与一位同事共享的文档，或者其内容继承了权限的文件夹。使用[基于关系的访问控制](../基于关系的访问控制/)。
- 你发现自己在创建诸如 `refund-approver-eu-under-5000` 之类的角色。这就是角色爆炸，它意味着属性应当进入决策之中。
- 一个第三方应用需要一个用户权利的一个子集。那是[委托授权](../委托授权/)，它会收窄你在底层使用的任何模型。
- 一个只有一位管理员、其他所有人都平等的微型应用。一个单一的布尔值是诚实的；一个角色框架只是仪式。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 与组织描述职责的方式相符 | 没有扩展就无法表达关于资源或上下文的条件 |
| 廉价、本地、快速的检查 | 当角色被用来编码属性时会发生角色爆炸 |
| 易于审计：按角色而不是按用户审查权限 | 除非定期审查，否则角色会偏离实际 |
| 入职、调动和离职只需更改少数几个分配 | 粗粒度：“编辑者”授予的常常多于任何一项任务所需要的 |
| 支持职责分离约束 | 泄漏到代码中的角色名称会把重组变成部署 |
| 被管理员和审计师广泛理解 | 范围限定（按租户、按项目）必须从一开始就设计进去 |

核心矛盾在于简单性与精确性之间。少数几个宽泛的角色易于管理和审计，但授予的多于每一位用户所需要的。让角色精确到足以实现最小权限会让它们成倍增加，直到管理员无法分辨 `orders-editor-limited` 和 `orders-editor-restricted`，而审计的好处也随之消失。让角色与真实的工作职能保持一致，按租户或项目限定分配的范围，并把真正与上下文相关的条件移到属性之中，而不是创建更多的角色。

## 实现要点

- 在应用程序代码中**检查权限，而不是角色**。角色是数据；权限是代码与策略之间的契约。
- 从第一天起就把分配**限定在**一个租户、项目或组织单元的范围之内。把范围改造进一张全局的角色表是很痛苦的（参见[多租户](../多租户/)）。
- **定期审查。** 访问重新认证（经理每个季度确认每一位下属的角色）是防范特权蠕变的标准手段。
- 把每一个决策的**路径记录下来**（用户、角色、权限），写入一个[审计跟踪](../审计跟踪/)，使“为什么这被允许了？”有一个答案。
- **以关闭的方式失败。** 未知的角色、缺失的分配以及加载目录时的错误都必须导致拒绝（参见[故障安全默认](../故障安全默认/)）。
- **留意层次结构。** 很深的继承链让人很难看清一个角色授予了什么。让它保持很浅，并在加载时计算展开后的权限集合，就像示例所做的那样。
- **把策略作为数据来测试：** 对于每一个角色，断言它展开后的确切权限集合，使对一个父角色的更改会在审查中显现出来。

## 已知应用

- Kubernetes RBAC，带有限定于命名空间或整个集群的 `Role`、`ClusterRole`、`RoleBinding` 和 `ClusterRoleBinding` 对象。
- Azure RBAC，它在管理组、订阅、资源组或资源范围上把内置的或自定义的角色定义分配给主体。
- PostgreSQL 角色，它既充当用户又充当组，并授予对数据库对象的特权。
- 大多数 SaaS 产品（GitHub 组织、Atlassian 产品、Salesforce 的配置文件和权限集）都向它们的管理员暴露基于角色的模型。

## 相关模式

- [基于属性的访问控制](../基于属性的访问控制/)：根据主体、资源和环境的属性做出决策；一个角色可以只是众多属性中的一个。
- [基于关系的访问控制](../基于关系的访问控制/)：根据诸如“……的所有者”或“可以编辑的那个组的成员”之类的图关系做出决策。
- [策略执行点](../策略执行点/)：在每一个请求上应用 RBAC 检查的地方。
- [最小权限原则](../最小权限原则/)：RBAC 所服务的目标，也是衡量角色是否过于宽泛的尺度。
- [权限分离](../权限分离/)：职责分离约束背后的原则。
- [多租户](../多租户/)：限定于租户的角色分配是 RBAC 与多租户系统相结合的通常方式。
- [审计跟踪](../审计跟踪/)：记录谁做了什么，以及是通过哪个角色做的。

## 参考文献与延伸阅读

- David F. Ferraiolo 和 D. Richard Kuhn，“Role-Based Access Controls”，第 15 届 National Computer Security Conference 论文集，1992 年。
- Ravi S. Sandhu、Edward J. Coyne、Hal L. Feinstein 和 Charles E. Youman，“Role-Based Access Control Models”，*IEEE Computer*，第 29 卷，第 2 期，1996 年。<https://doi.org/10.1109/2.485845>
- Ravi Sandhu、David Ferraiolo 和 Richard Kuhn，“The NIST Model for Role-Based Access Control: Towards a Unified Standard”，第五届 ACM Workshop on Role-Based Access Control 论文集，2000 年。
- David F. Ferraiolo、D. Richard Kuhn 和 Ramaswamy Chandramouli，*Role-Based Access Control*，第 2 版，Artech House，2007 年。
- NIST 计算机安全资源中心，“Role Based Access Control”项目。<https://csrc.nist.gov/projects/role-based-access-control>
- Kubernetes 文档，“Using RBAC Authorization”。<https://kubernetes.io/docs/reference/access-authn-authz/rbac/>
- Microsoft，“What is Azure role-based access control (Azure RBAC)?”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/role-based-access-control/overview>
- OWASP，“Authorization Cheat Sheet”，OWASP Cheat Sheet Series。<https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia，“Role-based access control”。<https://en.wikipedia.org/wiki/Role-based_access_control>
