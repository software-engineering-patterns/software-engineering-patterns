---
title: 将值对象改为引用对象
slug: 将值对象改为引用对象
category: refactorings
kind: refactoring
summary: 当一个数据对象的许多副本实际上代表着同一个现实世界中的事物时，用对一个从仓储中获取的单一共享实例的引用来取代这些副本。
aliases:
  - 将值对象改为引用对象
  - Change Value to Reference
tags:
  - refactoring
  - identity
  - data
  - repository
related:
  - 将引用对象改为值对象
  - 实体
  - 仓储
  - 标识映射
  - 值对象
  - 注册表
  - 享元模式
  - 全局数据
---
# 将值对象改为引用对象

## 概要

将值对象改为引用对象用一个共享的实例取代同一个逻辑对象的好几个副本。每一个订单不再根据客户的数据构建它自己的 `Customer` 对象，而是向一个仓储请求“客户 C-17”，并得到同一个对象。于是对那位客户的一次更新在它被使用的每一个地方都是可见的，因为它只有一个。这是[将引用对象改为值对象](../将引用对象改为值对象/)的逆操作，而 Martin Fowler 在 *Refactoring* 关于组织数据的那一章中描述了两者。

## 动机

一个数据结构常常包含好几条指向同一个逻辑事物的记录。同一位客户下的十个订单，每一个都携带着客户数据。你可以用两种方式来表示那位客户。每一个订单可以持有它自己的副本，作为一个值。或者每一个订单可以指向一个共享的客户对象，作为一个引用。

只要数据从不改变，或者修改从来不需要传播，副本就完全没有问题。当你需要更新共享的数据的那一刻，副本就变成了一个一致性问题。你必须找到每一份副本并逐一更新，而如果你漏掉了一份，程序的不同部分就会对同一位客户产生分歧。一个订单说这位客户是享受免运费的金卡等级；而同一位客户的另一个订单，通过一条不同的代码路径被加载出来，却仍然说是铜卡等级。

Fowler 的经验法则是，当你需要更新共享的数据、而副本正在变成一种负担时，就切换到一个引用。在这条规则背后是一个建模问题：这个对象有[身份](https://en.wikipedia.org/wiki/Identity_(object-oriented_programming))吗？一位有着一个 ID 的客户、一个账户、商品目录中的一件商品或者一个仓库库位，都独立于提到它们的订单而存在。用[领域驱动设计](https://en.wikipedia.org/wiki/Domain-driven_design)的术语来说，它是一个[实体](../实体/)，而代码应当为每一个身份只用一个对象来表示它。

典型的信号：

- 在好几个地方根据同样的源数据构造出来的对象，每一个最终都是一个带有相同 ID 的独立实例。
- 遍历一个集合、寻找“客户 C-17 的每一份副本”以便修改它们全部的更新代码。
- 两个页面或两份报表对同一个事物显示出不同属性的缺陷。
- 到处都是按 ID 进行的比较（`a.id === b.id`），因为身份比较（`a === b`）会给出错误的答案。
- 由一个大对象的数千份完全相同的副本所造成的内存压力，不过单凭这一点，常常用一个[享元模式](../享元模式/)来解决会更好。

## 做法

1. **如果还没有一个用于相关对象实例的[仓储](../仓储/)，就创建一个。** 在它最简单的形式中，这是一个从 ID 到实例的内存映射，带有一种注册实例的方式和一种查找实例的方式。决定如何访问它：作为一个依赖被传入（首选），或者作为一个模块级别的单例。
2. **确保宿主对象的构造函数有办法查找到正确的实例。** 宿主通常已经知道相关对象的 ID，所以它可以向仓储请求，而不是构造一个新的对象。
3. **修改宿主对象的构造函数，让它们使用仓储来获取相关对象。** 每一次修改之后都运行测试。
4. **在宿主被创建之前加载或注册共享的实例，**或者让仓储在第一次被请求时创建它们。让这项策略变得明确；悄无声息的创建可能会隐藏 ID 中的笔误。
5. **用对共享实例的一次更新，取代那些修改每一份副本的更新循环。** 运行测试并提交。

人们会跳过的那一步，是决定仓储的生命周期。一个从不被清空的内存映射会永远持有每一个实例，而这在一个长时间运行的服务器中就是一次内存泄漏。把仓储的作用域限定在一个请求、一个批处理作业或一个工作单元之内，或者使用一种淘汰策略。

## 示例

一个订阅计费服务从一份 JSON 导出中加载一批发票。每一条发票记录都包含客户的 ID 和一些客户属性，而每一个 `Invoice` 都构建它自己的 `Customer`。

```typescript
interface InvoiceRecord {
  invoiceId: string;
  amountCents: number;
  customer: { id: string; name: string; discountRate: number };
}

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    public discountRate: number,
  ) {}
}

export class Invoice {
  readonly customer: Customer;

  constructor(readonly id: string, private readonly amountCents: number, customerData: InvoiceRecord["customer"]) {
    this.customer = new Customer(customerData.id, customerData.name, customerData.discountRate);
  }

  get dueCents(): number {
    return Math.round(this.amountCents * (1 - this.customer.discountRate));
  }
}

// Usage
const records: InvoiceRecord[] = [
  { invoiceId: "INV-1", amountCents: 10_000, customer: { id: "C-17", name: "Northwind", discountRate: 0.05 } },
  { invoiceId: "INV-2", amountCents: 25_000, customer: { id: "C-17", name: "Northwind", discountRate: 0.05 } },
  { invoiceId: "INV-3", amountCents: 8_000, customer: { id: "C-42", name: "Contoso", discountRate: 0 } },
];
const invoices = records.map((r) => new Invoice(r.invoiceId, r.amountCents, r.customer));

// Account manager grants Northwind a 10% discount for this billing run.
invoices[0].customer.discountRate = 0.1;

console.log(invoices.map((i) => i.dueCents)); // [9000, 23750, 8000]: INV-2 missed the change
```

两张 Northwind 的发票持有两个不同的 `Customer` 对象。通过其中一个更新折扣，会让另一个变得过时。显而易见的“修复”是遍历所有的发票，并更新每一个 ID 为 `C-17` 的客户，而这在有人添加第三个持有客户的地方之前都是可行的。

**第 1 步：创建一个仓储。** 让它保持很小而明确，并把它传进去，而不是让它成为全局的，使测试可以创建一个新的仓储。

```typescript
export class CustomerRepository {
  private readonly byId = new Map<string, Customer>();

  register(customer: Customer): Customer {
    const existing = this.byId.get(customer.id);
    if (existing) return existing;
    this.byId.set(customer.id, customer);
    return customer;
  }

  find(id: string): Customer {
    const customer = this.byId.get(id);
    if (!customer) throw new Error(`Unknown customer ${id}`);
    return customer;
  }
}
```

**第 2 步和第 3 步：让发票查找它的客户。** 发票现在接收一个客户 ID 和仓储。

```typescript
export class Invoice {
  readonly customer: Customer;

  constructor(
    readonly id: string,
    private readonly amountCents: number,
    customerId: string,
    customers: CustomerRepository,
  ) {
    this.customer = customers.find(customerId);
  }

  get dueCents(): number {
    return Math.round(this.amountCents * (1 - this.customer.discountRate));
  }
}
```

**第 4 步：在构建发票之前注册客户。** 加载器对每一位不同的客户这样做一次。如果两条记录对同一位客户的属性有分歧，这里就是检测出它的地方，而不是让分歧泄漏到模型之中。

```typescript
export function loadInvoices(records: readonly InvoiceRecord[], customers: CustomerRepository): Invoice[] {
  for (const { customer: c } of records) {
    const registered = customers.register(new Customer(c.id, c.name, c.discountRate));
    if (registered.discountRate !== c.discountRate) {
      throw new Error(`Conflicting discount rates for customer ${c.id}`);
    }
  }
  return records.map((r) => new Invoice(r.invoiceId, r.amountCents, r.customer.id, customers));
}

// Usage
const customers = new CustomerRepository();
const invoices = loadInvoices(records, customers);

customers.find("C-17").discountRate = 0.1;

console.log(invoices.map((i) => i.dueCents)); // [9000, 22500, 8000]
console.log(invoices[0].customer === invoices[1].customer); // true
```

**第 5 步：移除更新循环。** 任何过去会遍历发票以更新一位客户的每一份副本的代码，现在都通过仓储进行一次修改。

有一个更轻量的替代方案值得了解。发票可以不持有一个 `Customer` 对象，而只持有 `customerId`，并在每次需要时查找客户。这避免了共享实例是何时被加载的这个问题，代价是要把仓储传给每一个需要客户数据的方法。当批次的生命周期很短、并且一次性全部加载时，像上面那样持有引用会更简单。

## 何时使用

- **当好几个副本代表着同一个现实世界中的事物、而你需要更新它时。** 更新应当只发生一次，并在各处都被看到。
- **当这个对象在领域中有一个身份时，**例如一个客户编号、账户 ID 或 SKU，而两个有着相同身份的实例永远不应该有分歧。
- **当你正在编写按 ID 搜寻一个对象的每一份副本、以使它们保持同步的更新循环时。**
- **当报表或页面对同一个实体显示出不一致的数据时**，因为不同的代码路径构建了它们自己的副本。
- **当许多庞大的、完全相同的副本浪费了内存时**，而这些对象是可变的，所以一个由不可变值组成的[享元模式](../享元模式/)不是一个选项。

## 何时不使用

- **当这个对象是一个描述、而不是一个事物时。** 金额、在一个订单上记录下来的地址、日期范围以及度量值都应当是值。把它们作为引用来共享，会把别名缺陷带回来。参见[将引用对象改为值对象](../将引用对象改为值对象/)和[值对象](../值对象/)。
- **当你需要一张快照时。** 一张发票通常应当记录它被开出时所适用的折扣率，而不是一个指向今天的费率的活链接。改为把相关的属性作为值复制到发票之上。
- **当副本跨越一个进程或服务边界时。** 两个服务各自拥有它们自己的客户数据副本，这是按照设计如此的。共享的引用无法跨越网络而存在；改为使用事件、一个权威服务，或者带有明确失效机制的缓存。
- **当仓储会变成隐藏的[全局数据](../全局数据/)时。** 一个任何代码都可以访问并修改的模块级别的映射，是一个新的问题。如果你无法显式地传递仓储，或者限定它的生命周期，就要三思。
- **当数据是不可变的时。** 如果在程序运行期间没有人会更新客户，那么副本就不会产生分歧，而共享的实例除了节省内存之外几乎没有给你带来什么。

## 逆向重构

[将引用对象改为值对象](../将引用对象改为值对象/)是它的逆操作。当共享的对象最终被证明是没有有意义的身份的普通数据、而共享造成的是令人意外的副作用而不是有用的传播时，使用它。

## 相关模式

- [将引用对象改为值对象](../将引用对象改为值对象/)：逆向重构，朝向不可变的值。
- [实体](../实体/)：证明使用一个引用是合理的领域概念；一个由它的身份来定义的对象。
- [仓储](../仓储/)：交出共享实例的、类似于集合的对象。
- [标识映射](../标识映射/)：保证每一个数据库行只对应一个内存对象的持久化层模式，也就是在一个数据访问层内部应用的这项重构。
- [值对象](../值对象/)：如果对象没有身份，它应当保持的样子。
- [注册表](../注册表/)：一个用于查找共享服务或实例的众所周知的对象；很有用，但要留意它变成全局状态。
- [享元模式](../享元模式/)：共享不可变的实例以节省内存，这与为了一致性而共享可变状态是一个不同的目标。
- [全局数据](../全局数据/)：一个粗心的、应用程序范围的仓储可能会引入的异味。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 9 章“Organizing Data”涵盖了将值对象改为引用对象及其逆操作。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Change Value to Reference”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/changeValueToReference.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。标识映射和仓储。<https://martinfowler.com/eaaCatalog/identityMap.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。第 5 章关于实体与值对象，以及第 6 章关于仓储。<https://www.domainlanguage.com/ddd/>
- Martin Fowler，“EvansClassification”，martinfowler.com bliki。对实体、值和服务的简短总结。<https://martinfowler.com/bliki/EvansClassification.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。享元模式。
- Wikipedia，“Identity (object-oriented programming)”。<https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)>
- Wikipedia，“Identity map pattern”。<https://en.wikipedia.org/wiki/Identity_map_pattern>
