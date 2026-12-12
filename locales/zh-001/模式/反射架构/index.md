---
title: 反射架构
slug: 反射架构
category: architecture
kind: pattern
summary: 把一个系统拆分为描述其自身结构和行为的元层次，以及参考这份描述的基础层次，使系统可以通过一个明确定义的协议在运行时改变自己。
aliases:
  - 开放实现
  - 元层次架构
  - Open Implementation
  - Meta-Level Architecture
tags:
  - posa
  - adaptability
  - metaprogramming
  - metaobject-protocol
related:
  - 元数据映射
  - 微内核架构
  - 拦截器模式
  - 代理模式
  - 类型对象模式
  - 组件配置器模式
  - 内部平台效应
  - 反思
---
# 反射架构

## 概要

反射架构模式把一个应用程序一分为二。元层次持有元对象，它们描述系统的某些选定方面，例如类型结构、调用行为或持久化规则。基础层次持有应用逻辑，它通过参考这些元对象、而不是硬编码它们所描述的那些方面来完成工作。元对象协议（MOP）是一个受控的接口，你通过它改变元对象，从而改变运行中的系统的行为，而无需编辑基础层次的代码。

## 别名

开放实现、元层次架构。本条目是 POSA1 中的架构模式。它与作为语言特性的[反射式编程](https://en.wikipedia.org/wiki/Reflective_programming)相关（并且常常会用到它），但又有所区别，它与面向大语言模型的[反思](../反思/)毫无关系，后者是由模型对它自己的输出进行批评。

## 意图

提供一种动态地改变一个软件系统的结构和行为的机制。让系统的某些选定方面具有自我意识，并可以通过一个定义明确的接口进行修改，使系统无需重新编译、也无需在代码中四处编辑就能适应新的需求。

## 问题

设想一个销售给经营着截然不同商品的零售商的库存管理产品。一家书店想要一个带有校验和规则的 ISBN 字段。一家杂货商想要一个易腐标志、一个最佳食用日期，以及一条规则：没有最佳食用日期的易腐商品不能入库。一家电子产品商店想要序列号，并希望对高价值商品价格的每一次修改都被写入一份审计日志。

如果这些都是代码，那么每一个新客户都意味着一次代码修改、一次发布和一次迁移。产品团队尝试过子类化（`BookProduct`、`GroceryProduct`），结果淹没在各种组合之中。他们尝试过一个自由格式的 JSON 列，结果完全失去了校验。校验、序列化、审计和编辑表单的代码都需要知道一个商品有哪些字段，于是每一处都保留了它自己的一份这种知识，而这些副本逐渐出现了偏差。

这个系统需要的是：一个描述商品结构及其相关策略的地方，一种让通用代码读取这份描述的方式，以及一种在系统运行时安全地修改它的方式。

## 背景与制约因素

- **需求在一些可以预测的维度上变化。** 字段、校验规则和横切性策略会因客户或随时间而变化；核心的工作流程则不会。
- **变更不应当需要一次发布。** 由管理员或租户进行配置是一个卖点。
- **许多代码片段需要同样的知识。** 校验、存储、用户界面和审计都会问“这个类型是什么样子的？”
- **修改系统必须保持安全。** 在运行时不加限制的修改可能会损坏数据或破坏不变式。
- **间接会让性能和清晰度付出代价。** 询问一个元对象该做什么的代码，比直接去做的代码更慢，也更难阅读。
- **不是所有东西都应当是可以修改的。** 你开放得越多，就越难对系统进行推理。

## 解决方案

把系统中可变的方面作为数据显式地表达出来，并构建稳定的部分来解释这些数据。

参与者有：

- **元层次**：一组元对象。每一个元对象都封装了关于系统某一个方面的信息：一个类型的结构、一个函数的调用行为、一个持久化映射、一个事务策略。它们合在一起，给了系统一个关于它自己的模型，这个过程有时被称为具体化（reification）。
- **基础层次**：应用逻辑。它是针对元对象编写的，所以它的行为会遵循元对象当前所说的任何东西。通用的校验代码会询问类型元对象存在哪些字段；调用层会询问行为元对象是否要审计一次调用。
- **元对象协议（MOP）**：用于检查和修改元对象的接口。它是修改元层次的唯一途径，它会在应用每一次修改之前检查其一致性，然后通知所有依赖于旧形态的东西。

通常有两种反射会一起出现。**结构反射**描述事物是什么（类型、字段、关系）。**行为反射**描述事情如何发生（方法调用、持久化、调度）。“元对象协议”这个术语来自 Common Lisp 对象系统，在那里，Gregor Kiczales 及其同事让程序员可以改变类和方法分派本身的工作方式；参见[元对象协议](https://en.wikipedia.org/wiki/Metaobject_protocol)。

## 结构

```mermaid
flowchart TB
    Admin[Administrator or tenant setup] -->|change requests| MOP
    subgraph Meta["Meta level"]
        MOP[Metaobject protocol] --> TypeMeta[Type metaobjects]
        MOP --> CallMeta[Invocation metaobjects]
    end
    subgraph Base["Base level"]
        Validator[Generic validator] --> TypeMeta
        Store[Product store] --> TypeMeta
        Proxy[Service proxy] --> CallMeta
        Proxy --> Service[Inventory service]
    end
```

管理员从不直接接触基础层次的代码或元对象；他们通过 MOP 进行操作，由 MOP 校验修改并提升一个版本号。基础层次的组件在每一次操作时读取当前的元对象。因为校验器和存储读取的是同一个类型元对象，所以它们不可能对一个商品是什么样子产生分歧。服务代理读取调用元对象，来决定用哪些策略（例如审计）包裹每一次调用。

## 示例

元层次描述商品类型以及每一项操作的策略。MOP 是唯一的写入者。

```typescript
type FieldKind = "string" | "number" | "boolean" | "date";

interface FieldMeta {
  readonly name: string;
  readonly kind: FieldKind;
  readonly required: boolean;
  readonly check?: (value: unknown, record: Readonly<Record<string, unknown>>) => string | undefined;
}

interface TypeMeta {
  readonly typeName: string;
  readonly version: number;
  readonly fields: ReadonlyMap<string, FieldMeta>;
}

interface InvocationMeta {
  audited: boolean;
}

type MetaListener = (typeName: string, version: number) => void;

class MetaObjectProtocol {
  private readonly types = new Map<string, TypeMeta>();
  private readonly invocations = new Map<string, InvocationMeta>();
  private readonly listeners: MetaListener[] = [];

  defineType(typeName: string, fields: FieldMeta[]): void {
    if (this.types.has(typeName)) throw new Error(`Type ${typeName} already defined`);
    this.commit({ typeName, version: 1, fields: new Map(fields.map((f) => [f.name, f])) });
  }

  addField(typeName: string, field: FieldMeta): void {
    const current = this.type(typeName);
    if (current.fields.has(field.name)) throw new Error(`${typeName}.${field.name} exists`);
    // A new required field would invalidate stored records, so the MOP refuses it.
    if (field.required) throw new Error("New fields must be optional; backfill, then tighten");
    this.commit({ ...current, version: current.version + 1, fields: new Map([...current.fields, [field.name, field]]) });
  }

  setInvocationPolicy(operation: string, policy: InvocationMeta): void {
    this.invocations.set(operation, { ...policy });
  }

  type(typeName: string): TypeMeta {
    const meta = this.types.get(typeName);
    if (!meta) throw new Error(`Unknown type ${typeName}`);
    return meta;
  }

  invocation(operation: string): InvocationMeta {
    return this.invocations.get(operation) ?? { audited: false };
  }

  onChange(listener: MetaListener): void {
    this.listeners.push(listener);
  }

  private commit(meta: TypeMeta): void {
    this.types.set(meta.typeName, meta);
    for (const listener of this.listeners) listener(meta.typeName, meta.version);
  }
}
```

基础层次从不提及任何一个商品字段。它询问元对象。

```typescript
type ProductRecord = Record<string, unknown> & { sku: string };

function validate(meta: TypeMeta, record: Readonly<Record<string, unknown>>): string[] {
  const errors: string[] = [];
  for (const field of meta.fields.values()) {
    const value = record[field.name];
    if (value === undefined || value === null) {
      if (field.required) errors.push(`${field.name} is required`);
      continue;
    }
    const ok =
      field.kind === "date" ? value instanceof Date && !Number.isNaN(value.getTime()) : typeof value === field.kind;
    if (!ok) errors.push(`${field.name} must be a ${field.kind}`);
    else {
      const problem = field.check?.(value, record);
      if (problem) errors.push(`${field.name}: ${problem}`);
    }
  }
  for (const key of Object.keys(record)) if (!meta.fields.has(key)) errors.push(`unknown field ${key}`);
  return errors;
}

class InventoryService {
  private readonly products = new Map<string, ProductRecord>();
  constructor(private readonly mop: MetaObjectProtocol) {}

  saveProduct(typeName: string, record: ProductRecord): void {
    const errors = validate(this.mop.type(typeName), record);
    if (errors.length) throw new Error(`Invalid ${typeName}: ${errors.join("; ")}`);
    this.products.set(record.sku, { ...record });
  }

  setPrice(sku: string, priceCents: number): void {
    const product = this.products.get(sku);
    if (!product) throw new Error(`Unknown SKU ${sku}`);
    product.priceCents = priceCents;
  }
}

// Behavioral reflection: a proxy consults invocation metaobjects on every call.
function reflective<T extends object>(target: T, serviceName: string, mop: MetaObjectProtocol, audit: (entry: string) => void): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      const member = Reflect.get(obj, prop, receiver);
      if (typeof member !== "function" || typeof prop !== "string") return member;
      return (...args: unknown[]) => {
        if (mop.invocation(`${serviceName}.${prop}`).audited) audit(`${serviceName}.${prop}(${JSON.stringify(args)})`);
        return member.apply(obj, args);
      };
    },
  });
}
```

下面是一个杂货商租户被配置、然后在运行时被修改的过程，无需任何代码发布：

```typescript
const mop = new MetaObjectProtocol();
mop.onChange((type, version) => console.log(`schema ${type} is now v${version}; refresh edit forms`));

mop.defineType("Product", [
  { name: "sku", kind: "string", required: true },
  { name: "name", kind: "string", required: true },
  { name: "priceCents", kind: "number", required: true, check: (v) => ((v as number) < 0 ? "cannot be negative" : undefined) },
  { name: "perishable", kind: "boolean", required: false },
]);

const service = reflective(new InventoryService(mop), "inventory", mop, (entry) => console.log("AUDIT", entry));
service.saveProduct("Product", { sku: "MILK-1L", name: "Whole milk 1 L", priceCents: 129, perishable: true });

// Later, the grocer asks for best-before dates and price auditing.
mop.addField("Product", {
  name: "bestBefore",
  kind: "date",
  required: false,
  check: (_v, record) => (record.perishable === true ? undefined : "only perishable items have a best-before date"),
});
mop.setInvocationPolicy("inventory.setPrice", { audited: true });

service.saveProduct("Product", { sku: "EGG-12", name: "Eggs, dozen", priceCents: 349, perishable: true, bestBefore: new Date("2027-01-04") });
service.setPrice("EGG-12", 379); // logs: AUDIT inventory.setPrice(["EGG-12",379])
```

注意，MOP 拒绝了增加一个必填字段。守护一致性是这个协议的主要工作：正是它把一个反射架构与一张可变的全局配置映射表区分开来。

## 何时使用

- 系统必须按租户或按安装适应新的类型、字段或策略，而你可以预测哪些方面会变化。
- 好几个通用组件（校验、存储、表单、审计、导出）需要同样的结构知识，并且必须保持一致。
- 修改必须在运行时生效，而无需重新编译或重新部署。
- 你在构建一个由其用户定义他们自己的类型的框架、平台或工具，例如一个对象关系映射器、一个表单构建器或一个低代码产品。

## 何时不使用

- 变化很小，并且事先已经知道。几个类或者一个[策略模式](../策略模式/)更清晰，也更快。
- 你的团队无法在工具（模式编辑器、迁移检查、对当前元对象的可见性）上进行投入。没有它们，没有人知道运行中的系统在做什么。
- 你忍不住想让一切都可以配置。这会导致[内部平台效应](../内部平台效应/)，即在应用程序内部出现一个缓慢而充满缺陷的编程语言副本。
- 在一条每一次查找都很关键的热点路径上，性能至关重要，除非你对元对象进行缓存或编译。
- 静态类型是你主要的安全网。读取元对象的基础层次代码会失去大部分的编译期检查。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 行为可以在运行时改变，而无需代码编辑或发布 | 更难阅读：代码做什么取决于别处的数据 |
| 由每一个通用组件共享的一份结构描述 | 类型检查从编译期移到了运行时 |
| 用一个代码库支持许多租户或变体 | 间接和查找会让性能付出代价 |
| MOP 为所有的修改提供了一个受守护的地方 | 一个糟糕的 MOP 会让不一致的修改损坏系统 |
| 鼓励通用的、可复用的基础层次组件 | 调试需要同时检查代码和当前的元对象 |

核心矛盾在于灵活性与可理解性之间。你提升进元对象的每一个方面，都可以在不进行发布的情况下改变，而每一个这样的方面，读者都无法再仅仅通过阅读代码来了解。只反射那些你已经看到变化过不止一次的维度，让 MOP 保持严格，并让当前的元层次易于检查、标注版本和比较差异。

## 实现要点

- **有意识地选择被反射的方面。** POSA1 建议首先定义应用程序的一个模型，然后找出哪些方面确实会变化，并只把那些方面具体化。
- **为元对象标注版本。** 在每一个元对象以及每一条记录中都存储一个版本，使你可以迁移数据并进行回滚。
- **让元对象保持不可变**，并在修改时替换它们，就像示例所做的那样。这避免了并发的基础层次操作看到部分完成的更新。
- **缓存派生出来的产物。** 在元对象改变时把它们编译成校验器或查询，而不是在每一次调用时都去解释它们。
- **了解你的语言工具。** 在 TypeScript 中，`Proxy` 和 `Reflect` 提供了行为上的拦截；装饰器和 `reflect-metadata` 可以把静态元数据附加到类上。这些是机制；而模式是划分为基础层次、元层次和协议这一做法。
- **测试协议。** 对 MOP 拒绝不一致修改这一点进行单元测试，并针对随机生成的元对象对基础层次组件运行基于属性的测试。

## 已知应用

- 在 *The Art of the Metaobject Protocol* 中描述的 Common Lisp 对象系统元对象协议，让程序可以改变类、实例和泛型函数的行为方式。
- Smalltalk 系统把类、方法和上下文作为程序可以检查和修改的对象暴露出来。
- Java 的反射 API 与动态代理相结合，支撑着诸如 Spring 和 Hibernate 之类的框架，它们把注解当作元数据来读取，并拦截调用。
- 对象关系映射器在元层次上保留映射元数据，并用它来生成 SQL，这就是更窄的[元数据映射](../元数据映射/)模式。

## 相关模式

- [元数据映射](../元数据映射/)：同一思想在对象关系映射上的一种聚焦的应用。
- [微内核架构](../微内核架构/)：POSA1 中针对可适应系统的另一种方法；它通过插件来增加行为，而不是用元对象来描述行为。
- [拦截器模式](../拦截器模式/)：一种把行为插入一个框架的处理过程的结构化方式，常常由行为元对象驱动。
- [代理模式](../代理模式/)：对方法调用进行行为反射的通常机制。
- [类型对象模式](../类型对象模式/)：把类型表示为运行时的对象，这是结构反射的核心。
- [组件配置器模式](../组件配置器模式/)：改变的是运行哪些组件，而反射改变的是它们如何表现。
- [内部平台效应](../内部平台效应/)：等待着一个过度反射的设计的反模式。
- [反思](../反思/)：一个与之毫不相关、只是共享了名字的大语言模型模式。

## 参考文献与延伸阅读

- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。反射模式出现在可适应系统的部分。<https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Gregor Kiczales、Jim des Rivières 和 Daniel G. Bobrow，*The Art of the Metaobject Protocol*，MIT Press，1991 年。
- Pattie Maes，“Concepts and Experiments in Computational Reflection”，*OOPSLA '87 Conference Proceedings*，ACM，1987 年。
- Brian Cantwell Smith，*Procedural Reflection in Programming Languages*，博士论文，麻省理工学院，1982 年。
- MDN Web Docs，“Proxy”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
- MDN Web Docs，“Reflect”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect>
- Wikipedia，“Metaobject”。<https://en.wikipedia.org/wiki/Metaobject>
- Wikipedia，“Reflective programming”。<https://en.wikipedia.org/wiki/Reflective_programming>
