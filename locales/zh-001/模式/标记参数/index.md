---
title: 标记参数
slug: 标记参数
category: code-smells
kind: code-smell
summary: 一个布尔（或类似的）参数，它唯一的工作就是告诉一个函数执行两种行为中的哪一种，于是这个函数做了两件事，而它的调用点读起来就像谜语。
aliases:
  - 标记参数
  - 布尔参数
  - 布尔陷阱
  - 控制耦合
  - Boolean Parameter
  - Boolean Trap
  - Control Coupling
tags:
  - readability
  - api-design
  - refactoring
  - code-quality
related:
  - 移除标记参数
  - 过长参数列表
  - 组合爆炸
  - 条件复杂度
  - 单一职责原则
  - 功能开关
  - 引入参数对象
  - 以多态取代条件表达式
---
# 标记参数

## 概要

标记参数是一个由调用方传入、用来选择函数执行哪种行为的参数，通常是一个 `boolean`：`sendInvoice(order, true)`、`render(report, false, true)`。Martin Fowler 在他 2011 年的 bliki 条目“FlagArgument”中描述了它，而 Robert C. Martin 的 *Clean Code* 把它视为一个函数做了不止一件事的迹象。调用点没有说明 `true` 是什么意思，而函数体被一个 `if` 分成了共享一个名称的两个函数。通常的解药是给每一种行为一个属于它自己的、命名清晰的函数。

## 症状

- 带有裸露的 `true`、`false` 或 `null` 字面量的调用点，不打开函数你就无法读懂它们：`createUser(data, true, false)`。
- 名为 `isX`、`skipY`、`forceZ`、`dryRun`、`silent` 或 `mode` 的参数，在函数顶部附近被检查一次，然后把函数分成两条路径。
- 调用点上诸如 `/* sendEmail */ true` 之类的注释，这是对一个不可读签名的变通办法。
- 调用方几乎总是传递一个字面量，而从不传递一个变量。选择在编写代码时就已经知道了，而不是在运行时。
- 一个函数上有好几个标志，所以函数体会测试它们的组合，而其中一些组合是毫无意义的或者被禁止的（`preview: true, sendEmail: true`）。
- 以同样方式使用的一个枚举或字符串参数（`"full" | "summary"`）：同样的异味，调用点稍好一些。

## 危害

**调用点变得不可读。** `bookAppointment(patient, slot, true)` 隐藏了这次调用最重要的事实。评审者必须跳转到定义处，才能得知 `true` 的意思是“这是一次急诊，跳过押金并呼叫值班医生”。不小心调换了两个布尔值，编译器也很满意，因为两者都是布尔值。这有时被称为“布尔陷阱”。

**函数做了两件事。** 一个标志就是在宣告这个函数有两项工作。每一项工作都有它自己的前置条件、副作用和测试，但它们共享一个名称、一个签名和一个函数体。对一条路径的修改有可能危及另一条路径，而[单一职责原则](../单一职责原则/)在最小的尺度上被破坏了。

**API 隐藏了可能做的事情。** 一位浏览一个模块导出内容的读者看到了 `bookAppointment`，却看不到任何提及急诊的东西。明确的函数（`bookRoutineAppointment`、`bookEmergencyAppointment`）记录了这个模块所支持的操作。

**标志会成倍增加。** 一旦存在了一个标志，下一个变体最容易的添加方式就是作为第二个标志。三个布尔值会产生八种组合，其中大多数没有人测试过。一个标记参数就是这样成长为[组合爆炸](../组合爆炸/)和[条件复杂度](../条件复杂度/)的。

**测试变得更难。** 每一个标志都会让穿过函数的路径加倍，而每一个测试都必须设置那些与它所检查的东西无关的标志。

**它把调用方与被调用方的内部耦合在一起。** 结构化设计把一个操纵另一个模块做什么的参数称为[控制耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))。调用方必须知道这个函数有两条内部路径，以及哪个值选择哪一条。当函数的作者后来拆分、重命名或重新排列这些路径时，每一个调用方都会受到影响，即使它们中没有一个关心实现。相比之下，一个命名明确的操作只承诺一个结果。

## 成因

- **通过参数进行复用。** 第二种行为与第一种有 80% 相似，所以给现有的函数添加一个标志看起来比编写一个新的函数更便宜。
- **害怕修改调用点。** 一个带有默认值的新可选参数能让现有的调用方继续通过编译。
- **以实现而不是以操作来思考。** 开发者看到的是“带有一个 `if` 的同样的代码”，而不是“业务所做的两件不同的事情”。
- **沿着调用链向下传递一个决定。** 一个顶层处理程序知道模式，并把它作为一个布尔值穿过四层传递下去，而不是只选择一次正确的操作。
- **生成的或框架强加的签名。** 一些回调和处理程序的形态迫使你传递一个布尔值，而这种习惯蔓延到了那些本有选择的代码之中。
- **语言习惯。** 在没有具名参数的语言中，位置式的布尔值是表达选项的默认方式。

## 示例

一个诊所排期服务进行预约。急诊跳过押金，排到队列的最前面，并呼叫值班医生。有人添加了一个标志。

```typescript
interface Patient { id: string; name: string; cardOnFile: string | null }
interface Slot { id: string; doctorId: string; startsAt: Date }
interface Appointment { id: string; patientId: string; slotId: string; priority: "routine" | "urgent" }

declare const payments: { holdDeposit(cardToken: string, amountCents: number): Promise<string> };
declare const pager: { page(doctorId: string, message: string): Promise<void> };
declare const appointments: { insert(a: Omit<Appointment, "id">): Promise<Appointment> };

declare const patient: Patient;
declare const slot: Slot;

const DEPOSIT_CENTS = 2500;

export async function bookAppointment(
  patient: Patient,
  slot: Slot,
  emergency: boolean,
  notify = true,
): Promise<Appointment> {
  if (!emergency) {
    if (!patient.cardOnFile) throw new Error("A card on file is required for routine bookings");
    await payments.holdDeposit(patient.cardOnFile, DEPOSIT_CENTS);
  }
  const appointment = await appointments.insert({
    patientId: patient.id,
    slotId: slot.id,
    priority: emergency ? "urgent" : "routine",
  });
  if (emergency && notify) {
    await pager.page(slot.doctorId, `Emergency booking for ${patient.name}`);
  }
  return appointment;
}

// Call sites elsewhere in the codebase
await bookAppointment(patient, slot, false);
await bookAppointment(patient, slot, true);
await bookAppointment(patient, slot, true, false); // what does this one do?
await bookAppointment(patient, slot, false, false); // notify is ignored here
```

最后两个调用点显示了麻烦所在。第四个传递了一个 `notify` 值，而函数对于常规预约会忽略它，所以这个组合是毫无意义的。第三个悄无声息地预约了一次急诊，却没有呼叫任何人；结果发现它是一个数据导入脚本，而阅读这次调用的人没有一个能看出来。重构后的版本给每一个操作一个属于它自己的名称，并让共享的步骤保持私有：

```typescript
async function insertAppointment(
  patient: Patient,
  slot: Slot,
  priority: Appointment["priority"],
): Promise<Appointment> {
  return appointments.insert({ patientId: patient.id, slotId: slot.id, priority });
}

export async function bookRoutineAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  if (!patient.cardOnFile) throw new Error("A card on file is required for routine bookings");
  await payments.holdDeposit(patient.cardOnFile, DEPOSIT_CENTS);
  return insertAppointment(patient, slot, "routine");
}

export async function bookEmergencyAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  const appointment = await insertAppointment(patient, slot, "urgent");
  await pager.page(slot.doctorId, `Emergency booking for ${patient.name}`);
  return appointment;
}

/** For migrations only: records historical emergency visits without paging anyone. */
export async function importEmergencyAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  return insertAppointment(patient, slot, "urgent");
}

// Call sites now say what they do
await bookRoutineAppointment(patient, slot);
await bookEmergencyAppointment(patient, slot);
await importEmergencyAppointment(patient, slot);
```

那个毫无意义的组合消失了，因为没有任何函数对应它。每一个函数现在都有一套简短而诚实的测试套件：常规预约需要一张银行卡并冻结押金，急诊预约会呼叫医生，而两套测试都不必提及对方的关注点。导入路径，之前伪装成 `true, false`，现在是一个具名的操作，配有一条说明它是为谁准备的注释，而一位评审者可以问一问它是否应该存在。

有时这个布尔值真的是数据，而不是对操作的选择。一个网页表单从一个复选框提交了 `isEmergency`，而处理程序必须在某个地方根据它进行分支。那没有问题：在边缘处分支一次，然后调用明确的函数。

```typescript
export async function handleBookingRequest(body: { patientId: string; slotId: string; isEmergency: boolean }) {
  const [patient, slot] = await Promise.all([loadPatient(body.patientId), loadSlot(body.slotId)]);
  return body.isEmergency
    ? bookEmergencyAppointment(patient, slot)
    : bookRoutineAppointment(patient, slot);
}

declare function loadPatient(id: string): Promise<Patient>;
declare function loadSlot(id: string): Promise<Slot>;
```

Fowler 在他的 bliki 条目中作出了这种区分：异味是调用方作为字面量设置、用来挑选行为的标志。一个从数据中流入、在运行时决定的布尔值，可以合理地作为一个值来传递，尽管像上面那样尽早分支，读起来仍然更好。

## 有效的重构手法

- [移除标记参数](../移除标记参数/)：直接的解药。为标志的每一个值创建一个明确的函数，把每一个调用点迁移到相应的函数，然后删除这个标志。
- [提炼函数](../提炼函数/)：把共享的步骤拉进一个私有的辅助函数，使那些明确的函数保持小巧。
- [以多态取代条件表达式](../以多态取代条件表达式/)：当这个标志选择的是一族在许多函数中反复出现的行为时，这个标志实际上是一个类型，而知道自身行为的对象会消除各处的分支。
- [引入参数对象](../引入参数对象/)：当仍然存在好几个真正独立的选项时（格式化、分页、区域设置），一个带有具名字段的选项对象至少能让调用点变得可读：`exportReport(report, { includeCharts: true })`。
- [函数参数化](../函数参数化/)是相反的方向：它合并那些只在一个值上不同的函数。当差异是数据（一个百分比、一个上限）而不是行为时，使用它。

## 何时使用

在以下情况下，一个布尔或模式参数是一个合理的选择：

- **这个值确实是在运行时从数据中流入的**（用户的一个复选框、一个存储的偏好设置），而函数的行为只在一个小细节上有所不同，例如 `setVisible(visible)` 或 `toggleItem(id, checked)`。
- **它是一个布尔属性的 setter。** 当调用方手上总是有一个值时，`setEnabled(enabled: boolean)` 比 `enable()` 加上 `disable()` 更清晰。
- **它是一个低层工具函数的选项对象中的一个具名字段**，例如 `fs.mkdir(path, { recursive: true })`。具名的字段消除了可读性的问题，尽管没有消除两种行为的问题。
- **公共 API 已经被冻结**，而你无法在不发布一个主版本的情况下添加函数。保留这个标志，添加明确的包装函数，以后再弃用这个标志。

## 何时不使用

在以下情况下，移除这个标志：

- 调用方把它作为一个字面量 `true` 或 `false` 来传递。决定是在调用点作出的，所以在那里给它一个名称。
- 两条路径有着不同的前置条件、副作用或权限，就像常规预约和急诊预约那样。
- 一个函数上有两个或更多的标志，或者一些组合是无效的。
- 一个标志被穿过好几层传递下去，只为了到达那一个检查它的地方。
- 针对一条路径的测试必须把这个标志设置为一个无关的值，才能运行另一条路径。

## 相关模式

- [移除标记参数](../移除标记参数/)：治愈这种异味的重构手法。
- [过长参数列表](../过长参数列表/)：标志是参数列表增长的一个常见原因，而它们是最难读懂的参数。
- [组合爆炸](../组合爆炸/)：一个函数上的好几个标志所变成的东西，每一种组合都有一条路径。
- [条件复杂度](../条件复杂度/)：一个带有标志的函数内部的分支。
- [单一职责原则](../单一职责原则/)：一个标记参数就是一个函数在承认它有两项职责。
- [功能开关](../功能开关/)：一个名称相似的不同东西。开关是一个用于发布功能的运行时配置开关；标记参数是函数签名中的一个参数。然而，一个在函数深处被读取、并作为布尔值被传来传去的开关，可能会产生标记参数。
- [以多态取代条件表达式](../以多态取代条件表达式/)：当这个标志实际上是一个类型代码时。

## 参考文献与延伸阅读

- Martin Fowler，“FlagArgument”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/FlagArgument.html>
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。第 3 章“Functions”讨论了标记参数。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。描述了 Remove Flag Argument。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。涵盖了子程序设计和参数的使用。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。建议用双元素的枚举类型代替布尔参数。
- Wikipedia，“Named parameter”。<https://en.wikipedia.org/wiki/Named_parameter>
- Wikipedia，“Coupling (computer programming)”，其中描述了控制耦合。<https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
