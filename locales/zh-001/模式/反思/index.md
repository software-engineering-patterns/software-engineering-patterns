---
title: 反思
slug: 反思
category: ai-and-ml
kind: pattern
summary: 让一个语言模型评审它自己的尝试，并尽可能使用来自测试或检查的反馈，然后把这份评审输入到一次修订后的尝试中。
aliases:
  - 自我反思
  - 自我评审
  - Self-Refine
  - Reflexion
  - Self-Reflection
  - Self-Critique
tags:
  - llm
  - agents
  - self-correction
  - evaluation
related:
  - 评估者-优化者
  - 大语言模型评审
  - 自主智能体
  - react
  - 智能体记忆
  - 思维链提示
  - 反射架构
---
# 反思

## 概要

在反思模式中，一个[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM）产生一次尝试，然后检查这次尝试，并写下一份关于哪里出了错以及如何修复它的评审，再根据这份评审产生一次修订后的尝试。这个循环不断重复，直到工作通过或者达到一个上限。当评审锚定在真实的反馈上，例如失败的测试、验证器的错误或者工具的输出，而不是锚定在模型对自己的看法上时，反思的效果最好。

## 别名

自我反思（self-reflection）、自我评审（self-critique）、Self-Refine、Reflexion。本页讨论的是语言模型智能体。它与架构意义上的[反射架构](../反射架构/)（一个程序在运行时检查并修改它自己的结构）无关，只是共用了同一个名字（在英文中都叫 Reflection）。

## 意图

通过把每一次失败的尝试变成显式的、书面的教训，供下一次尝试使用，在带有可以检查的错误的任务上提高模型输出的质量，而无需重新训练模型。

## 问题

一个医院排班团队使用一个模型，根据一份约束清单起草每周的护士排班表：每个班次的最低人数，任何人工作都不超过五个班次，班次之间至少有 11 个小时的休息，每一个夜班都要有一位护士长，以及被申请的休息日。在第一次尝试中，模型产生了一份看起来没问题、却违反了三条规则的排班表：一位护士被安排了一个夜班，紧接着又是一个早班（只有九个小时的休息），星期二夜里没有护士长，而一个申请了星期六休息的人却在那天上班。

从头再要求一次很少有帮助：新的排班表修复了一些问题，又引入了另一些问题，因为没有任何东西告诉模型上一次哪里出了错。问模型“你确定吗？”帮助更小：它常常会道歉并修改那些正确的安排，或者宣称那份有问题的排班表是有效的。行之有效的做法，是一位人工排班员会做的事情：根据规则检查草稿，指出具体的违规之处，想一想它们为什么会发生（“我把夜班留到最后才排，那时护士长们已经被用完了”），然后带着这个教训重做草稿。

## 背景与制约因素

- **第一份草稿常常接近正确，却是错的。** 模型经常把一项受约束的任务的大部分做对，却把少数几个细节做错。
- **反馈的质量差异巨大。** 一个失败的测试或一个约束检查器是精确的；一个模型对自己工作的看法则是薄弱的证据。
- **模型能够修复被告知的错误。** 在得到一个具体的错误时，一个模型通常会纠正它。
- **模型在没有帮助的情况下不擅长发现自己的错误。** Huang 及其同事的研究发现，在推理任务上，没有外部反馈的内在自我纠正常常没有帮助，有时甚至有害。
- **每一次迭代都要花费一次模型调用**，并增加延迟。
- **教训是可以迁移的。** 在一项任务上学到的教训（“先排夜班”）常常也适用于下一项任务。

## 解决方案

把生成包装在一个“尝试、评估、反思、修订”的循环之中：

1. **尝试。** 执行者模型产生一个解决方案。
2. **评估。** 用可以得到的最好的信号检查这次尝试：确定性的验证器、单元测试、编译器、工具结果，或者在没有更好的东西时，用一个评审提示或[大语言模型评审](../大语言模型评审/)。
3. **反思。** 把这次尝试和评估结果交给模型，并要求它写一份简短的诊断：哪里出了错，为什么，以及下次要有什么不同的做法。反思是文本，而不是一个新的解决方案。
4. **修订。** 再次运行执行者，附上任务、上一次的尝试以及迄今为止的反思。
5. **停止**，当评估通过时，当评估不再改善时，或者在固定的轮数之后。

参与者有：

- **执行者**：产生尝试的模型。
- **评估者**：任何对一次尝试作出评判的东西。最好是外部的、确定性的。
- **反思者**：把评估结果转化为教训的模型（常常是同一个模型，使用不同的提示）。
- **反思记忆**：累积起来的教训，在这一轮任务的剩余部分中保留，并可以选择持久化以供将来的任务使用（[智能体记忆](../智能体记忆/)）。
- **控制器**：循环本身、停止规则以及迭代上限。

有两篇颇具影响力的论文界定了这个领域。Self-Refine（Madaan 及其同事）在单一任务之内，使用同一个模型进行生成、给自己反馈以及改进。Reflexion（Shinn 及其同事）让一个智能体在失败的尝试之后，使用诸如测试结果之类的信号写下语言形式的反思，并把它们保存在一个情景记忆中，使之后的尝试有所改进：这是一种以自然语言而不是权重更新的方式进行的[强化学习](https://en.wikipedia.org/wiki/Reinforcement_learning)。

这与[评估者-优化者](../评估者-优化者/)有何不同？评估者-优化者是一个带有两种不同角色的工作流（一个模型进行生成，另一个进行评估并返回反馈），它的重点是两者之间的反馈循环。反思则以智能体写下自己的诊断并把这些教训延续下去为中心。在实践中，它们会相互融合，许多系统两者都使用：一个外部的评估者提供事实，而智能体对这些事实进行反思。

## 结构

```mermaid
flowchart TD
    Task[Task] --> Act[Actor: produce attempt]
    Mem[(Reflection memory)] --> Act
    Act --> Eval[Evaluator: tests, validators, critic]
    Eval -->|passes| Done[Return attempt]
    Eval -->|fails| Refl[Reflector: diagnose and write lesson]
    Refl --> Mem
    Refl --> Limit{Rounds left?}
    Limit -->|yes| Act
    Limit -->|no| Best[Return best attempt with remaining issues]
```

评估者作出决定；反思者作出解释；执行者作出改进。教训流入记忆，所以下一次尝试能看到之前的每一份诊断，而不仅仅是最新的错误列表。循环会保留迄今为止见过的最好的尝试，因为一次修订并不保证会更好。

## 示例

排班表生成器使用一个确定性的验证器作为它的评估者，这是这个模式最强的形式。有帮助的教训会被保存下来，供以后的几周使用。

```typescript
interface Nurse { id: string; name: string; isChargeNurse: boolean; daysOff: string[] }
interface ShiftDef { id: string; date: string; kind: "early" | "late" | "night"; start: string; end: string; minStaff: number }
interface Assignment { shiftId: string; nurseIds: string[] }
type Roster = Assignment[];

interface Violation { rule: string; detail: string }

interface Llm {
  json<T>(system: string, user: string): Promise<T>;
  text(system: string, user: string): Promise<string>;
}

interface LessonStore {
  recent(topic: string, limit: number): Promise<string[]>;
  save(topic: string, lesson: string): Promise<void>;
}

const HOUR = 3_600_000;

export function validateRoster(roster: Roster, nurses: Nurse[], shifts: ShiftDef[]): Violation[] {
  const violations: Violation[] = [];
  const byId = new Map(shifts.map((s) => [s.id, s]));
  const perNurse = new Map<string, ShiftDef[]>();

  for (const shift of shifts) {
    const assigned = roster.find((a) => a.shiftId === shift.id)?.nurseIds ?? [];
    if (assigned.length < shift.minStaff) {
      violations.push({ rule: "min-staff", detail: `${shift.id} has ${assigned.length}, needs ${shift.minStaff}` });
    }
    if (shift.kind === "night" && !assigned.some((id) => nurses.find((n) => n.id === id)?.isChargeNurse)) {
      violations.push({ rule: "charge-nurse", detail: `${shift.id} has no charge nurse` });
    }
    for (const id of assigned) {
      const nurse = nurses.find((n) => n.id === id);
      if (!nurse) violations.push({ rule: "unknown-nurse", detail: `${id} on ${shift.id}` });
      else if (nurse.daysOff.includes(shift.date)) violations.push({ rule: "day-off", detail: `${nurse.name} requested ${shift.date} off` });
      perNurse.set(id, [...(perNurse.get(id) ?? []), shift]);
    }
  }

  for (const [id, worked] of perNurse) {
    if (worked.length > 5) violations.push({ rule: "max-shifts", detail: `${id} works ${worked.length} shifts` });
    const ordered = [...worked].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    for (let i = 1; i < ordered.length; i++) {
      const rest = (Date.parse(ordered[i].start) - Date.parse(ordered[i - 1].end)) / HOUR;
      if (rest < 11) violations.push({ rule: "rest", detail: `${id}: ${rest}h between ${ordered[i - 1].id} and ${ordered[i].id}` });
    }
  }
  // Every assignment must reference a real shift.
  for (const a of roster) if (!byId.has(a.shiftId)) violations.push({ rule: "unknown-shift", detail: a.shiftId });
  return violations;
}

export async function draftRoster(
  llm: Llm,
  lessons: LessonStore,
  nurses: Nurse[],
  shifts: ShiftDef[],
  maxRounds = 4,
): Promise<{ roster: Roster; violations: Violation[]; rounds: number }> {
  const task = `Nurses:\n${JSON.stringify(nurses)}\nShifts:\n${JSON.stringify(shifts)}`;
  const pastLessons = await lessons.recent("roster", 5);
  const reflections: string[] = [];
  let best: { roster: Roster; violations: Violation[] } | undefined;
  let previous: { roster: Roster; violations: Violation[] } | undefined;

  for (let round = 1; round <= maxRounds; round++) {
    const roster = await llm.json<Roster>(
      "Produce a weekly nurse roster as JSON: [{shiftId, nurseIds}]. Rules: minimum staff per shift, " +
        "max 5 shifts per nurse, at least 11 hours rest between shifts, a charge nurse on every night shift, " +
        "respect requested days off.\n" +
        (pastLessons.length ? `Lessons from earlier weeks:\n- ${pastLessons.join("\n- ")}\n` : "") +
        (reflections.length ? `Your reflections on failed attempts this week:\n- ${reflections.join("\n- ")}` : ""),
      previous ? `${task}\nPrevious attempt:\n${JSON.stringify(previous.roster)}` : task,
    );

    const violations = validateRoster(roster, nurses, shifts);
    if (!best || violations.length < best.violations.length) best = { roster, violations };
    if (violations.length === 0) {
      // Keep the lesson that unlocked success for future weeks.
      if (reflections.length > 0) await lessons.save("roster", reflections[reflections.length - 1]);
      return { roster, violations, rounds: round };
    }

    const reflection = await llm.text(
      "You review a failed roster. In at most three sentences, explain the root cause of these violations " +
        "and give a concrete strategy for the next attempt. Do not write a roster.",
      `Violations:\n${violations.map((v) => `${v.rule}: ${v.detail}`).join("\n")}\n` +
        `Earlier reflections:\n${reflections.join("\n") || "none"}`,
    );
    reflections.push(reflection);
    previous = { roster, violations };
  }
  // Out of rounds: return the best attempt and its remaining problems for a human scheduler.
  return { ...best!, rounds: maxRounds };
}
```

使用它：

```typescript
declare const llm: Llm;
declare const lessonStore: LessonStore;
declare function loadWeek(ward: string, weekStart: string): Promise<{ nurses: Nurse[]; shifts: ShiftDef[] }>;

const { nurses, shifts } = await loadWeek("ward-4b", "2026-12-14");
const result = await draftRoster(llm, lessonStore, nurses, shifts);

if (result.violations.length === 0) {
  console.log(`Valid roster after ${result.rounds} round(s).`);
} else {
  console.warn(`Best draft still has ${result.violations.length} issue(s); sending to the scheduler for review.`);
  result.violations.forEach((v) => console.warn(` - ${v.rule}: ${v.detail}`));
}
```

一次典型的运行：第一轮违反了休息规则和护士长规则；反思写道“我最后才分配夜班，而那时护士长已经被安排到了白班上；先给夜班分配护士长，然后再填补白班，同时检查休息间隔”；第二轮通过了，而这句话被保存了下来，使下一周的第一份草稿一开始就更聪明。决定“通过”意味着什么的是验证器，而不是模型。

## 何时使用

- 错误可以被某种比模型更可靠的东西检测出来：测试、编译器、模式验证器、约束检查器或者工具错误。
- 第一次尝试通常已经很接近了，而这些错误属于那种一旦被指出、模型就能修复的类型。
- 类似的任务会反复出现，所以今天写下的教训明天还可以复用。
- 质量比延迟更重要，而几次额外的模型调用是负担得起的。
- 你正在长任务上运行一个[自主智能体](../自主智能体/)，并希望它在一轮任务之内从失败的尝试中学习。

## 何时不使用

- 除了模型自己的判断之外，你没有任何评估信号，而任务又是推理密集型的。内在的自我纠正在那里常常帮不上忙；把精力花在一个更好的提示、一个更强的模型或者一个真正的检查器上。
- 一个确定性的算法可以直接产生一个正确的结果。对于一个大规模的困难排班问题，一个约束求解器胜过一个在循环中的模型。
- 延迟很紧张，例如在交互式聊天的轮次或自动补全中。
- 输出是主观的，而“更好”是没有定义的。反思循环可能会发生漂移，在打磨风格的同时改变了意思。
- 一次尝试通常就是正确的。验证它，只在验证失败时才进行反思。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在没有微调或人工评审的情况下修复许多错误 | 每一轮都会成倍地增加成本和延迟 |
| 写下的反思解释了哪里出了错 | 没有外部反馈时，模型可能会“修复”正确的工作，或者批准有问题的工作 |
| 教训可以持久保存，并改进将来的任务 | 存储下来的教训可能是错误的，并误导以后的运行 |
| 适用于任何模型和任何可以检查的任务 | 修订可能会出现退化；你必须跟踪最好的尝试 |
| 很自然地与你已有的测试和验证器相配合 | 比一次单一的调用更难设限和测试 |

核心矛盾在于再看一眼的价值与进行查看的那双眼睛的质量之间。当评估者是外部的、精确的时，反思几乎是一种免费的胜利：模型确切地知道了哪里出了错，并且通常会修复它。当评估者是给自己打分的同一个模型时，循环可能会放大模型的盲点，并把令牌浪费在自信的重写上。把可以得到的最强的评估者放进循环中，并主要用模型的自我评审来把精确的反馈转化为一个有用的计划。

## 实现要点

- **优先选择外部的评估者。** 首先是测试、验证器、类型检查器和工具结果；其次是一个单独的评审模型；最后才是自我评审。
- **把反思与重写分开。** 先要求一份简短的诊断和策略，然后再要求一次新的尝试。同时要求两者会产生浅薄的评审。
- **保留最好的尝试。** 使用评估者的分数把每一次修订与迄今为止最好的尝试进行比较，并返回最好的，而不是最后的。
- **在停滞时停止。** 如果分数在一轮之内没有改善，更多的轮次很少会有帮助。
- **限制轮数。** 三到四轮是典型的。大部分的收益通常出现在第一次修订中。
- **对持久保存的教训进行精心维护。** 只保存那些先于一次成功出现的教训，让旧的教训过期，并偶尔对它们进行审查。记忆中一条糟糕的教训，就是一个随着将来每一次运行一起发布的缺陷。
- **记录反思。** 它们是关于系统认为自己是如何失败的、最可读的记述，也是改进提示的丰富来源。
- **度量提升幅度。** 在一组固定的任务上比较有反思和没有反思时的成功率和成本。如果提升很小，那么评估者很可能太弱了。

## 已知应用

- Reflexion 报告说，通过跨多次尝试对失败的单元测试进行反思，在编程基准上取得了很大的提升。
- Self-Refine 表明，使用自我反馈可以在对话回复、代码优化和数学推理等任务上取得改进。
- CRITIC 让自我纠正立足于工具反馈（搜索引擎、代码解释器），而不是模型自己的判断。
- 编程智能体通常会运行“生成、运行测试、阅读失败、修订”的循环，这就是以测试套件作为评估者的反思。
- Constitutional AI 使用模型针对成文原则进行的自我评审和修订来产生训练数据。

## 相关模式

- [评估者-优化者](../评估者-优化者/)：一个由单独的评估者驱动修订的双角色工作流；反思强调的是智能体自己的诊断和记忆。
- [大语言模型评审](../大语言模型评审/)：在不存在确定性检查时构建评估者的一种方式。
- [自主智能体](../自主智能体/)：反思常常在一个智能体内部的各次尝试之间运行。
- [ReAct](../react/)：在每一个行动之前进行推理；反思则是在一次完整的尝试之后进行推理。
- [智能体记忆](../智能体记忆/)：持久保存的教训所存放的地方。
- [思维链提示](../思维链提示/)：在回答之前进行推理，与之后进行评审相对。
- [反射架构](../反射架构/)（架构）：关于程序检查自身结构的、与此无关的模式。

## 参考文献与延伸阅读

- Noah Shinn、Federico Cassano、Edward Berman、Ashwin Gopinath、Karthik Narasimhan 和 Shunyu Yao，“Reflexion: Language Agents with Verbal Reinforcement Learning”，NeurIPS 2023。<https://arxiv.org/abs/2303.11366>
- Aman Madaan 及其同事，“Self-Refine: Iterative Refinement with Self-Feedback”，NeurIPS 2023。<https://arxiv.org/abs/2303.17651>
- Jie Huang 及其同事，“Large Language Models Cannot Self-Correct Reasoning Yet”，ICLR 2024。<https://arxiv.org/abs/2310.01798>
- Zhibin Gou 及其同事，“CRITIC: Large Language Models Can Self-Correct with Tool-Interactive Critiquing”，ICLR 2024。<https://arxiv.org/abs/2305.11738>
- Yuntao Bai 及其同事，“Constitutional AI: Harmlessness from AI Feedback”，Anthropic，2022 年。<https://arxiv.org/abs/2212.08073>
- Akari Asai 及其同事，“Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection”，ICLR 2024。<https://arxiv.org/abs/2310.11511>
- Erik Schluntz 和 Barry Zhang，“Building effective agents”，Anthropic，2024 年。描述了评估者-优化者工作流。<https://www.anthropic.com/research/building-effective-agents>
