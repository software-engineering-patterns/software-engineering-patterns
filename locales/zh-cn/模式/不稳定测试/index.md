---
title: 不稳定测试
slug: 不稳定测试
category: anti-patterns
kind: anti-pattern
summary: 一个在同样的代码上时而通过、时而失败的自动化测试，其结果取决于时序、顺序或环境，而不是取决于代码是否正确。
aliases:
  - 不稳定的测试
  - 非确定性测试
  - 不稳定测试
  - 间歇性测试
  - Nondeterministic Test
  - Erratic Test
  - Intermittent Test
tags:
  - testing
  - nondeterminism
  - continuous-integration
  - concurrency
related:
  - 脆弱测试
  - 冰淇淋蛋筒
  - 封闭测试
  - 新鲜夹具
  - 共享夹具
  - 共享可变状态
  - 测试替身
  - 忙等待
---
# 不稳定测试

## 概要

不稳定的测试是一个针对完全相同的代码既可能通过也可能失败的测试。它的结果取决于某种测试无法控制的东西：一个异步操作需要多长时间，在它之前运行了哪些测试，现在是什么时间，一个远程服务返回了什么，或者线程碰巧如何交错执行。一个单独的不稳定测试只是一种烦恼；一个满是不稳定测试的测试套件，会摧毁测试存在的主要目的，即一个关于某次修改是否破坏了什么东西的可信信号。

## 别名

非确定性测试（Nondeterministic Test）、间歇性测试（Intermittent Test）。Gerard Meszaros 在 *xUnit Test Patterns* 中把这一更大的家族归类为 Erratic Test（不稳定测试）异味，其原因包括 Interacting Tests、Resource Leakage、Resource Optimism、Unrepeatable Test、Test Run War 和 Nondeterministic Test。人们还会说一个测试“抽风了”或者“时好时坏”。

不要把不稳定的测试与[脆弱测试](../脆弱测试/)相混淆。一个脆弱的测试在代码发生一次不相关的修改之后每次都会失败；它是确定性的，只是与错误的东西耦合在了一起。一个不稳定的测试在没有任何修改的情况下有时会失败。

## 症状

- **“重新运行一下就好了。”** 对一个红色构建的标准反应是按下重试，而它通常会变绿。
- **重试注解和设置。** 测试套件配置了自动重新运行（Playwright 中的 `retries: 3`、Jest 中的 `jest.retryTimes`、一个 `@Flaky` 注解），而没有人记得为什么。
- **在本地通过，在 CI（持续集成）中失败。** 或者反过来。CI 机器更慢，有更多的核心，并行地运行测试，或者位于另一个时区。
- **只在完整的测试套件中失败。** 这个测试单独运行时通过，在某个特定的其他测试之后运行时失败；或者单独运行时通过，以一个不同的顺序运行时失败。
- **与一天中的时间有关的失败。** 那些在午夜前后、月底、2 月 29 日或者夏令时切换的那一天出问题的测试。
- **测试中的 `sleep` 调用。** 诸如 `await delay(500)` 之类的固定等待，有人“因为 CI 很慢”把它提高到了 2000。
- **一份只增不减的隔离清单。** 测试被“暂时”禁用，然后再也没有回来。

## 成因

关于这个问题的第一项大规模实证研究，由 Luo、Hariri、Eloussi 和 Marinov（2014 年）进行，考察了 51 个开源项目中对不稳定测试的修复。在他们能够分类的提交中，45% 是**异步等待**问题，20% 是**并发**问题，12% 是**测试顺序依赖**问题。其余的来自资源泄漏、网络、时间、I/O、随机性、浮点运算以及无序集合。Fowler 的“Eradicating Non-Determinism in Tests”对原因的分组与此类似：

- **异步行为。** 测试启动了一项之后才完成的工作（一个消息处理程序、一次防抖、一个后台作业），然后在一次固定的休眠之后检查结果。在一台快速的机器上，休眠足够长；在一台繁忙的 CI 运行器上则不够。用一个固定的延迟进行轮询，是测试一侧的[忙等待](../忙等待/)形式。
- **缺乏隔离。** 测试共享一个数据库、一个文件、一个端口、一个缓存或者一个模块级别的变量。一个测试留下的数据改变了另一个测试的结果。Meszaros 把这称为一个[共享夹具](../共享夹具/)问题；在代码中，它通常是[共享可变状态](../共享可变状态/)。
- **被测系统中的并发。** 生产代码中的一个真实的[竞态条件](https://en.wikipedia.org/wiki/Race_condition)只会偶尔显现出来。在这里，不稳定是测试在笨拙但诚实地履行它的职责。
- **时间。** 对系统时钟的调用、时区以及日历上的边界情况。
- **远程服务。** 调用一个真实的支付沙箱、一个共享的预发布服务或者公共互联网的测试，继承了那些系统的每一次故障和变慢。
- **未指定的顺序。** 那些假设了一种代码从未承诺过的顺序的断言，例如来自一个没有 `ORDER BY` 的 SQL 查询的行，或者从并行任务中收集的结果。
- **随机性。** 没有固定种子的随机测试数据，于是一个罕见的值每个月会触发一次失败。
- **资源泄漏。** 未关闭的连接或计时器最终耗尽了一个池，于是之后的测试失败了。

Luo 等人还发现，大多数不稳定的测试（78%）从被编写出来的那一刻起就是不稳定的，这表明修复要从如何编写测试开始，而不仅仅是如何修复旧的测试。

## 后果

- **丢失的信号。** John Micco 在 2016 年的 Google Testing Blog 上报告说，在 Google，所有测试运行中大约有 1.5% 给出了一个不稳定的结果，将近 16% 的测试存在某种程度的不稳定，而在提交后测试中观察到的从通过到失败的转变，大约有 84% 涉及一个不稳定的测试。当大部分红色都是噪声时，人们就学会了忽略红色。
- **被隐藏的真实缺陷。** 如果根本原因是生产代码中的一个竞态条件，那么忽略这个测试就意味着忽略一个生产缺陷。Jeff Listfield 在“Where do our flaky tests come from?”（2017 年）中提出了这一点。
- **浪费的时间。** 工程师们调试那些与他们的修改毫无关系的失败，而流水线把计算资源花在了重新运行上。
- **更慢的交付。** 合并排在重试后面，而团队添加了人工审批步骤，因为他们不再信任自动化。
- **覆盖率的衰减。** 被隔离和被删除的测试带走了它们的覆盖率，而这些常常是系统中风险最高、并发程度最高的部分。

## 示例

一个提醒服务在一个预约之前 24 小时安排一封电子邮件。下面的测试是匆忙写成的，大部分时候都能通过。

```typescript
// reminders.ts
export interface Appointment { id: string; patientEmail: string; startsAt: Date }
export interface Mailer { send(to: string, subject: string): Promise<void> }

export const scheduled: Appointment[] = []; // module-level store

export class ReminderService {
  constructor(private readonly mailer: Mailer) {}

  book(appt: Appointment): void {
    scheduled.push(appt);
    // Fire-and-forget: the caller cannot wait for this.
    void this.mailer.send(appt.patientEmail, "Appointment booked");
  }

  due(): Appointment[] {
    const cutoff = Date.now() + 24 * 60 * 60 * 1000;
    return scheduled.filter((a) => a.startsAt.getTime() <= cutoff);
  }
}
```

```typescript
// reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ReminderService, scheduled, type Mailer } from "./reminders.js";

const sent: string[] = [];
const slowMailer: Mailer = {
  async send(to) {
    await new Promise((r) => setTimeout(r, Math.random() * 80)); // simulated SMTP latency
    sent.push(to);
  },
};

test("booking sends a confirmation", async () => {
  new ReminderService(slowMailer).book({ id: "a1", patientEmail: "ana@example.test", startsAt: new Date("2030-01-01T09:00:00Z") });
  await new Promise((r) => setTimeout(r, 50)); // usually long enough
  assert.deepEqual(sent, ["ana@example.test"]);
});

test("appointment tomorrow morning is due", () => {
  const tomorrow9am = new Date();
  tomorrow9am.setDate(tomorrow9am.getDate() + 1);
  tomorrow9am.setHours(9, 0, 0, 0);
  const svc = new ReminderService(slowMailer);
  svc.book({ id: "b2", patientEmail: "ben@example.test", startsAt: tomorrow9am });
  assert.equal(svc.due().length, 1);
});
```

数一数这可能会以哪些方式变得不稳定：

1. 第一个测试为一次需要最多 80 毫秒的发送等待了 50 毫秒。它大约有 60% 的时候能通过，在人们编写它的那台快速笔记本电脑上更高，在 CI 上更低。
2. 第二个测试只有在明天 9:00 位于从现在起的 24 小时之内时才会到期，这在今天 9:00 之后成立，在那之前则不成立。它在下午能通过，在早上的 CI 运行中会失败，而在一个不同的时区，这个边界会移动。
3. `scheduled` 被进程中的每一个测试所共享。在第二个测试之前运行第一个测试，`due()` 就会看到两个预约；2030 年的那一个还没有到期，所以计数碰巧仍然是 1，直到有人添加了第三个预订一个临近预约的测试为止。
4. 第二个测试中迟到的 `send` 落进了 `sent` 之中，而此时另一个测试正在对它进行断言。

## 重构后的方案

解药是让每一个非确定性的来源都成为一个由测试控制的明确输入。Fowler 的建议和 Luo 等人的修复数据是一致的：等待一个条件而不是一段时长，注入时间，隔离状态，并用[测试替身](../测试替身/)取代远程服务。

```typescript
// reminders.ts
export interface Appointment { id: string; patientEmail: string; startsAt: Date }
export interface Mailer { send(to: string, subject: string): Promise<void> }
export interface Clock { now(): Date }
export interface AppointmentStore { add(a: Appointment): void; all(): readonly Appointment[] }

export class InMemoryAppointmentStore implements AppointmentStore {
  readonly #items: Appointment[] = [];
  add(a: Appointment): void { this.#items.push(a); }
  all(): readonly Appointment[] { return [...this.#items]; }
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class ReminderService {
  constructor(
    private readonly mailer: Mailer,
    private readonly store: AppointmentStore,
    private readonly clock: Clock,
  ) {}

  // Returns the promise so callers (and tests) can await completion.
  async book(appt: Appointment): Promise<void> {
    this.store.add(appt);
    await this.mailer.send(appt.patientEmail, "Appointment booked");
  }

  due(): Appointment[] {
    const cutoff = this.clock.now().getTime() + DAY_MS;
    return this.store.all().filter((a) => a.startsAt.getTime() <= cutoff);
  }
}
```

```typescript
// reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryAppointmentStore, ReminderService, type Clock, type Mailer } from "./reminders.js";

class RecordingMailer implements Mailer {
  readonly sent: string[] = [];
  async send(to: string): Promise<void> { this.sent.push(to); }
}

const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

// Fresh fixture: every test builds its own world.
function setup(nowIso = "2030-03-10T12:00:00Z") {
  const mailer = new RecordingMailer();
  const service = new ReminderService(mailer, new InMemoryAppointmentStore(), fixedClock(nowIso));
  return { mailer, service };
}

test("booking sends a confirmation", async () => {
  const { mailer, service } = setup();
  await service.book({ id: "a1", patientEmail: "ana@example.test", startsAt: new Date("2030-03-12T09:00:00Z") });
  assert.deepEqual(mailer.sent, ["ana@example.test"]);
});

test("appointment within 24 hours is due, one just outside is not", async () => {
  const { service } = setup("2030-03-10T12:00:00Z");
  await service.book({ id: "in", patientEmail: "b@example.test", startsAt: new Date("2030-03-11T12:00:00Z") });
  await service.book({ id: "out", patientEmail: "c@example.test", startsAt: new Date("2030-03-11T12:00:00.001Z") });
  assert.deepEqual(service.due().map((a) => a.id), ["in"]);
});
```

现在，每一个测试都拥有它自己的存储、它自己的邮件发送器和它自己的时钟（一个[新鲜夹具](../新鲜夹具/)）。没有任何休眠：`book` 返回一个 Promise，所以测试等待真正的完成。时间边界被精确地测试到毫秒，而结果在东京凌晨 3 点和在芝加哥中午都是一样的。生产代码也变得更好了：调用方现在可以处理一封失败的确认邮件，而不是把它丢失在一个发出后就不管的 Promise 之中。

当你确实无法等待完成时（一个外部系统之后才会处理一条消息，或者一个浏览器异步地进行渲染），就用一个宽裕的总超时时间和一个很短的间隔轮询这个条件，而不是休眠一段固定的时间。诸如 Playwright 之类的浏览器工具把这作为自动等待的断言内置了进去；对于你自己代码中的计时器，伪造的计时器（就像 Jest 的计时器模拟或 `node:test` 的模拟计时器那样）让你可以确定性地推进时间。

对于一个现有的不稳定测试套件：

1. **测量。** 记录每一个提交上每一个测试的通过和失败。一个在同一个提交上既通过过又失败过的测试，从定义上就是不稳定的。
2. **带着一位负责人和一个截止日期进行隔离。** 把它移出阻塞合并的路径，使它不再侵蚀信任，但要像对待一个缺陷那样跟踪它。没有后续行动的隔离，就是多了几个步骤的删除。
3. **重现。** 把它运行几百次，以随机的顺序、并行地、在 CPU 压力之下运行，并把时钟设置到边界情况。大多数不稳定的测试都可以被弄得按需失败。
4. **修复原因，而不是症状。** 提高一个超时时间或者添加一次重试会隐藏问题。如果原因是生产代码中的一个竞态条件，你就找到了一个真正的缺陷。
5. **预防。** 在 CI 中随机化测试的顺序，在合并之前把新的测试运行好几次，并用 lint 规则检查测试代码中的休眠和对时钟的直接调用。

## 何时使用

你永远都不想要一个不稳定的测试，但容忍一些不稳定性可以是一种有意的权衡：

- **针对真实外部系统的高层测试。** 一个针对合作伙伴沙箱的夜间[冒烟测试](../冒烟测试/)有时会因为沙箱宕机而失败。只要它位于阻塞合并的路径之外，并且失败被作为环境问题来分类处理，这是可以接受的。
- **为了发现并发缺陷而设计的测试。** 压力测试和随机化的调度器是有意设计为非确定性的。它们属于一个独立的测试套件，并在每一次运行时记录一个固定的种子，使失败可以被重放。
- **使用随机种子的基于属性的测试和模糊测试。** [基于属性的测试](../基于属性的测试/)在每一次运行时探索新的输入；当它发现一个失败时，工具会报告种子和一个被缩小了的用例。那是有用的非确定性，只要被发现的失败总是会被修复。
- **在修复进行期间的短期隔离。** 带有跟踪的自动重试可以让流水线在几天之内保持运转，同时有人负责找出根本原因。

## 何时不使用

- **在阻塞合并的测试套件中。** 每一个把关合并的测试都必须是确定性的，否则这道关卡就毫无意义。
- **当重试已经变成永久性的时。** 一个没有工单、也没有负责人的重试策略会隐藏真正的缺陷，并消耗计算资源。
- **当一个测试休眠一段固定的时间时。** 用一个被等待的 Promise、一个事件，或者一个对条件的有界轮询来取代这次休眠。
- **当测试共享可变状态时。** 给每一个测试它自己的数据、端口、目录和内存存储。
- **当代码直接读取时钟、随机性或环境时。** 注入它们，使测试能够固定它们。

## 相关模式

- [脆弱测试](../脆弱测试/)：在不相关的修改之后确定性地失败；不稳定的测试在没有修改的情况下随机地失败。
- [冰淇淋蛋筒](../冰淇淋蛋筒/)：满是浏览器测试和端到端测试的头重脚轻的测试套件，是不稳定性最大的来源。
- [封闭测试](../封闭测试/)：不依赖于自身之外任何东西的测试，消除了大部分来自环境的不稳定性。
- [新鲜夹具](../新鲜夹具/)：为每一个测试构建新的状态，消除了顺序依赖。
- [共享夹具](../共享夹具/)：在测试之间共享设置，是通向相互影响的测试的常见路径。
- [共享可变状态](../共享可变状态/)：许多并发方面的不稳定背后的生产代码反模式，以及顺序依赖背后的测试代码反模式。
- [测试替身](../测试替身/)：取代缓慢的、远程的或非确定性的协作者，例如时钟和邮件发送器。
- [忙等待](../忙等待/)：测试中的“休眠然后检查”循环，具有它的浪费和脆弱性。

## 参考文献与延伸阅读

- Qingzhou Luo、Farah Hariri、Lamyaa Eloussi 和 Darko Marinov，“An Empirical Analysis of Flaky Tests”，载于 *Proceedings of the 22nd ACM SIGSOFT International Symposium on Foundations of Software Engineering (FSE)*，2014 年。<https://doi.org/10.1145/2635868.2635920>
- John Micco，“Flaky Tests at Google and How We Mitigate Them”，Google Testing Blog，2016 年。<https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html>
- Jeff Listfield，“Where do our flaky tests come from?”，Google Testing Blog，2017 年。<https://testing.googleblog.com/2017/04/where-do-our-flaky-tests-come-from.html>
- Martin Fowler，“Eradicating Non-Determinism in Tests”，martinfowler.com，2011 年。<https://martinfowler.com/articles/nonDeterminism.html>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。Erratic Test 异味及其原因。<http://xunitpatterns.com/Erratic%20Test.html>
- Owain Parry、Gregory M. Kapfhammer、Michael Hilton 和 Phil McMinn，“A Survey of Flaky Tests”，载于 *ACM Transactions on Software Engineering and Methodology*，2021 年。<https://doi.org/10.1145/3476105>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google: Lessons Learned from Programming Over Time*，O'Reilly，2020 年。涵盖了封闭测试、测试规模和不稳定性。<https://abseil.io/resources/swe-book>
- Playwright 文档，“Auto-waiting”。<https://playwright.dev/docs/actionability>
- Jest 文档，“Timer Mocks”。<https://jestjs.io/docs/timer-mocks>
- Wikipedia，“Flaky test”。<https://en.wikipedia.org/wiki/Flaky_test>
