---
title: إدارة نافذة السياق
slug: إدارة-نافذة-السياق
category: ai-and-ml
kind: pattern
summary: عامل نافذة سياق النموذج ميزانية شحيحة واجمع كل مطالبة عمدًا، محتفظًا بما تحتاجه الخطوة التالية ومكثّفًا كل شيء آخر، أو مشذّبًا إياه، أو مؤجلًا له.
aliases:
  - إدارة نافذة السياق
  - هندسة السياق
  - ميزنة السياق
  - تكثيف المطالبة
  - Context Window Management
  - Context Engineering
  - Context Budgeting
  - Prompt Compaction
tags:
  - llm
  - agents
  - prompting
  - cost-optimization
related:
  - ذاكرة-الوكيل
  - التوليد-المعزَّز-بالاسترجاع
  - تسلسل-المطالبات
  - المنسّق-والعمّال
  - استخدام-الأدوات
  - الوكيل-المستقل
  - التخزين-المؤقت-الدلالي
---
# إدارة نافذة السياق

## ملخص

كل استدعاء لنموذج لغة كبير لا يرى إلا ما يتسع في نافذة سياقه، وتسوء الكلفة وجودة الإجابة معًا كلما امتلأت تلك النافذة. وتجعل إدارة نافذة السياق تجميع المطالبة خطوة صريحة بميزانية رموز: التعليمات الثابتة أولًا، ثم المادة الأكثر صلة بترتيب الأولوية، مع تكثيف المحادثة الأقدم في ملخصات، وتشذيب مخرج الأدوات الضخم أو مسحه، والإشارة إلى الوثائق الكبيرة بدلًا من لصقها. فيحصل النموذج على سياق صغير عالي الإشارة بدلًا من كل ما يصادف أنك تملكه.

## أسماء أخرى

هندسة السياق (Context Engineering، المصطلح الذي تستخدمه Anthropic وغيرها للمجال الأوسع)، وميزنة السياق (Context Budgeting)، وتكثيف المطالبة (Prompt Compaction).

## الغرض

تقرير، لكل استدعاء نموذج، أي الرموز تستحق مكانها في نافذة السياق، حتى يبقى الاستدعاء ضمن الحدود، ويكلف ما تتوقعه، ويعطي النموذج المعلومات التي يحتاجها دون دفنها.

## المشكلة

تدير مساعد دعم لمنتج فوترة بنموذج البرمجيات كخدمة (SaaS). تبدأ المحادثة ببساطة، لكن العملاء الذين يمرون بيوم سيئ يكتبون كثيرًا. وبعد أربعين دورًا، تحتوي المطالبة تعليمات النظام، والنص الكامل، وثلاثة مقالات من قاعدة المعرفة استُرجعت في الدور 2 ولم تعد ذات صلة، وعمليتي بحث عن فواتير أُعيدتا كتلتي JSON بحجم 8,000 رمز، وسجل التدقيق الكامل للحساب، الذي لصقته أداة في الدور 31.

تسوء ثلاثة أشياء معًا. أولًا، يتجاوز الطلب في النهاية حد سياق النموذج فترفضه الواجهة البرمجية، فتموت المحادثة في منتصف الحادث. ثانيًا، قبل ذلك بكثير، يكلف كل دور أكثر من سابقه، لأنك تدفع مقابل كل رمز مدخل في كل استدعاء. ثالثًا، تنخفض الجودة: يبدأ النموذج بتجاهل تعليمة من مطالبة النظام، ويخطئ في تذكر أي فاتورة اعترض عليها العميل، ويقتبس سياسة استرداد من مقال استُرجع لسؤال مختلف. وقاس Liu وزملاؤه هذا الأثر في «Lost in the Middle»: تستخدم النماذج المعلومات في بداية السياق الطويل ونهايته بموثوقية أكبر بكثير من المعلومات في وسطه.

ومجرد اقتطاع أقدم الرسائل ليس إصلاحًا. فرقم حساب العميل ومعرّف الفاتورة المعترض عليها ذُكرا في الدور 1.

## السياق والقوى المؤثرة

- **حدود صارمة.** لكل نموذج طول سياق أقصى، ورموز المخرج (ولنماذج الاستدلال، رموز التفكير) تشاركه.
- **كلفة خطية، وقيمة أسوأ من الخطية.** تدفع مقابل كل رمز مدخل في كل استدعاء، لكن كل رمز إضافي يضيف أقل وقد يشتت.
- **الانتباه غير متساوٍ.** الموضع مهم؛ والحقائق الأساسية في وسط مطالبة طويلة تُستخدم بموثوقية أقل.
- **للمعلومات مدة صلاحية.** نتيجة أداة كانت مهمة قبل ثلاث خطوات قد تكون ضجيجًا الآن؛ ومعرّف من الرسالة الأولى قد يهم إلى الأبد.
- **التكثيف يفقد التفاصيل.** الملخص أصغر من النص لأنه يُسقط أشياء، والنموذج الذي يكتبه يقرر ما يُسقط.
- **البادئات المستقرة رخيصة.** يكافئ التخزين المؤقت للمطالبات لدى المزود المطالبات التي تبقى بدايتها كما هي، وهو ما يحتج ضد إعادة كتابة أعلى المطالبة في كل دور.

## الحل

ابنِ المطالبة من أقسام ذات أنواع، لكلٍّ منها أولوية وسياسة لما يُفعل حين تضيق المساحة. وعدّ الرموز قبل الإرسال، وحين يتجاوز المجموع الميزانية، قلّص الأقسام الأدنى أولوية أولًا.

التقنيات الشائعة، تقريبًا من الأرخص إلى الأكثر تعقيدًا:

- **الميزانية والترتيب.** احجز مساحة للمخرج، ثم وزّع البقية عبر الأقسام. ضع التعليمات الدائمة أولًا، والمهمة الحالية أخيرًا، والمادة المرجعية بينهما.
- **النافذة المنزلقة.** احتفظ بآخر N دور حرفيًا.
- **التكثيف.** حين ينمو التاريخ فوق عتبة، استبدل الأدوار الأقدم بملخص يكتبه النموذج يحفظ المعرّفات، والقرارات، والأسئلة المفتوحة.
- **مسح نتائج الأدوات.** حالما يُتصرف بناءً على نتيجة أداة، استبدل جسمها بأرومة قصيرة («جُلبت الفاتورة INV-2291؛ الحالة معترض عليها»).
- **الاسترجاع في الوقت المناسب.** احتفظ بمراجع خفيفة (مسارات ملفات، ومعرّفات وثائق، وروابط) في السياق ودع الوكيل يجلب المحتوى عبر الأدوات حين يحتاجه، بدلًا من لصق كل شيء مسبقًا.
- **التفريغ.** انقل الحقائق الدائمة من النص إلى [ذاكرة الوكيل](../ذاكرة-الوكيل/) وأعدها فقط حين تكون ذات صلة.
- **عزل السياق.** أعطِ المهام الفرعية لوكلاء فرعيين بسياقات جديدة مركزة، ومرّر نتائجهم المكثفة فقط، كما في [المنسّق والعمّال](../المنسّق-والعمّال/).

المشاركون:

- **باني السياق**: يجمّع الأقسام بالترتيب ويفرض الميزانية.
- **عدّاد الرموز**: يقيس الرموز باستخدام مرمِّز النموذج نفسه أو واجهة برمجية لعدّ الرموز، لا تقديرات بالحروف.
- **الأقسام**: تعليمات النظام، والذاكرة، والوثائق المسترجعة، وتاريخ المحادثة، ونتائج الأدوات، والطلب الحالي، لكلٍّ منها أولوية وسياسة تقليص.
- **المكثِّف**: يلخّص التاريخ الأقدم في ملاحظة مدمجة.
- **عميل النموذج**: يرسل المطالبة المجمّعة.

## البنية

```mermaid
flowchart TD
    A[New user turn] --> B[Collect sections: system, memory, docs, history, tool results, request]
    B --> C[Count tokens per section]
    C --> D{Total + output reserve <= budget?}
    D -- yes --> G[Send to model]
    D -- no --> E[Shrink lowest-priority section: clear tool output, drop docs, compact history]
    E --> C
    G --> H[Append response to history]
    H --> I{History over compaction threshold?}
    I -- yes --> J[Summarize older turns, keep recent turns verbatim]
    I -- no --> K[Done]
    J --> K
```

يبدأ الباني من المجموعة الكاملة للمحتوى المرشح ويعدّه. وما دام فوق الميزانية، يطبّق سياسة تقليص القسم الأدنى أولوية الذي ما زال قابلًا للتقليص. والأقسام الموسومة مطلوبة (تعليمات النظام والطلب الحالي) لا تتقلص أبدًا؛ وإن تجاوزت وحدها الميزانية، فذلك خلل يجب إظهاره، لا مطالبة تُرسل. وبعد الاستجابة، يقرر فحص منفصل هل يُكثَّف التاريخ للدور التالي.

## مثال

يفرض الباني أدناه ميزانية بأقسام ذات أولويات. ويعرف كل قسم كيف يقلّص نفسه خطوة واحدة في كل مرة، وهو ما يبقي الحلقة بسيطة والسياسة محلية للمحتوى.

```typescript
export interface TokenCounter {
  count(text: string): Promise<number>;
}

export interface ContextSection {
  name: string;
  priority: number; // higher survives longer
  required: boolean;
  render(): string;
  shrink(): boolean; // returns false when it cannot shrink further
}

export class ContextBudgetError extends Error {}

export class ContextBuilder {
  constructor(
    private readonly counter: TokenCounter,
    private readonly maxContextTokens: number,
    private readonly outputReserve: number,
  ) {}

  async build(sections: ContextSection[]): Promise<{ prompt: string; tokens: number }> {
    const budget = this.maxContextTokens - this.outputReserve;
    const byPriority = [...sections].sort((a, b) => a.priority - b.priority);

    for (;;) {
      const prompt = sections.map((s) => s.render()).filter(Boolean).join("\n\n");
      const tokens = await this.counter.count(prompt);
      if (tokens <= budget) return { prompt, tokens };

      const victim = byPriority.find((s) => !s.required && s.shrink());
      if (!victim) {
        throw new ContextBudgetError(`Required sections need ${tokens} tokens; budget is ${budget}`);
      }
    }
  }
}
```

تنفّذ الأقسام الملموسة سياسات التقليص. تُسقط الوثائق العنصر الأقل صلة أولًا. وتُمسح نتائج الأدوات إلى أرومات، الأقدم أولًا. ويكثّف التاريخ الأدوار الأقدم في ملخص يُحسب قبل البناء (التلخيص داخل الحلقة سيجعل كل خطوة تقليص استدعاء نموذج).

```typescript
interface Turn { role: "user" | "assistant"; text: string }
interface ToolResult { tool: string; summary: string; body: string; cleared?: boolean }
interface RetrievedDoc { id: string; title: string; text: string; score: number }

export const fixed = (name: string, text: string): ContextSection => ({
  name, priority: 100, required: true, render: () => text, shrink: () => false,
});

export function docsSection(docs: RetrievedDoc[]): ContextSection {
  const kept = [...docs].sort((a, b) => b.score - a.score);
  return {
    name: "docs", priority: 20, required: false,
    render: () => kept.map((d) => `<doc id="${d.id}" title="${d.title}">\n${d.text}\n</doc>`).join("\n"),
    shrink: () => kept.pop() !== undefined,
  };
}

export function toolResultsSection(results: ToolResult[]): ContextSection {
  return {
    name: "tools", priority: 30, required: false,
    render: () =>
      results.map((r) => (r.cleared ? `[${r.tool}: ${r.summary}]` : `[${r.tool}]\n${r.body}`)).join("\n"),
    shrink: () => {
      const oldest = results.find((r) => !r.cleared);
      if (!oldest) return false;
      oldest.cleared = true;
      return true;
    },
  };
}

export function historySection(summary: string | undefined, turns: Turn[], minRecent = 4): ContextSection {
  const recent = [...turns];
  return {
    name: "history", priority: 50, required: false,
    render: () =>
      [summary ? `<conversation_summary>\n${summary}\n</conversation_summary>` : "",
       ...recent.map((t) => `${t.role}: ${t.text}`)].filter(Boolean).join("\n"),
    shrink: () => (recent.length > minRecent ? (recent.shift(), true) : false),
  };
}

declare function summarize(previous: string | undefined, turns: Turn[]): Promise<string>;

export async function compactIfNeeded(
  state: { summary?: string; turns: Turn[] },
  counter: TokenCounter,
  thresholdTokens: number,
  keepRecent = 8,
): Promise<void> {
  const transcript = state.turns.map((t) => t.text).join("\n");
  if ((await counter.count(transcript)) < thresholdTokens || state.turns.length <= keepRecent) return;
  const older = state.turns.slice(0, -keepRecent);
  state.summary = await summarize(state.summary, older);
  state.turns = state.turns.slice(-keepRecent);
}
```

تجميع ذلك لدور دعم واحد: كثّف أولًا إن لزم، ثم ابنِ ضمن الميزانية، بمطالبة النظام أولًا ورسالة العميل الحالية أخيرًا.

```typescript
declare const counter: TokenCounter;
declare function callModel(prompt: string, maxOutputTokens: number): Promise<string>;

const SYSTEM_PROMPT = "You are the billing support assistant for Ledgerly. Never promise refunds over $500.";

export async function handleTurn(
  conversation: { summary?: string; turns: Turn[]; tools: ToolResult[]; accountFacts: string },
  docs: RetrievedDoc[],
  userMessage: string,
): Promise<string> {
  await compactIfNeeded(conversation, counter, 30_000);

  const builder = new ContextBuilder(counter, 200_000, 4_096);
  const { prompt } = await builder.build([
    fixed("system", SYSTEM_PROMPT),
    fixed("account", `<account>\n${conversation.accountFacts}\n</account>`),
    docsSection(docs),
    toolResultsSection(conversation.tools),
    historySection(conversation.summary, conversation.turns),
    fixed("request", `user: ${userMessage}`),
  ]);

  const reply = await callModel(prompt, 4_096);
  conversation.turns.push({ role: "user", text: userMessage }, { role: "assistant", text: reply });
  return reply;
}
```

حقائق الحساب (معرّف العميل، والخطة، والفاتورة المعترض عليها) قسم مطلوب، فتنجو من أي قدر من التشذيب. وهذا يصلح مشكلة «معرّف الدور 1» دون الاحتفاظ بالدور 1 نفسه.

## متى تستخدمه

- المحادثات متعددة الأدوار أو حلقات الوكلاء التي قد تعمل طويلًا بما يكفي لتقترب من حد السياق.
- الوكلاء الذين يستدعون أدوات تعيد حمولات كبيرة: نتائج البحث، والسجلات، وصفوف قواعد البيانات، وصفحات الويب.
- الميزات ثقيلة الاسترجاع حيث تتجاوز الوثائق المرشحة ما تستطيع تحمل إرساله.
- الميزات عالية الحجم الحساسة للكلفة حيث تهيمن رموز المدخلات على الفاتورة.
- أي ميزة رأيت فيها الجودة تنخفض مع نمو المطالبات.

## متى لا تستخدمه

- الاستدعاءات أحادية الطلقة بمطالبات صغيرة ثابتة. فباني الميزانية يضيف تعقيدًا بلا فائدة.
- المهام التي تحتاج حقًا المدخل كاملًا دفعة واحدة، مثل مراجعة عقد كامل بحثًا عن التناقضات. اختر نموذجًا بنافذة كبيرة بما يكفي، أو قسّم المهمة بـ[تسلسل المطالبات](../تسلسل-المطالبات/)، بدلًا من إسقاط أجزاء بصمت.
- حين تكون المشكلة الحقيقية أن المعلومات ينبغي أن تبقى عبر الجلسات. فذلك [ذاكرة الوكيل](../ذاكرة-الوكيل/).
- حين تدمر الملخصات ما يهم، مثل السجلات القانونية أو الطبية الحرفية. فضّل استرجاع المقاطع الدقيقة على التكثيف.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبقي الاستدعاءات ضمن الحدود الصارمة بدلًا من الفشل في الدور 40 | قد يُسقط التكثيف والتشذيب التفصيل الوحيد الذي كان مهمًا |
| تخفض كلفة وزمن استجابة كل استدعاء وتثبّتهما | أجزاء متحركة أكثر: عدّادات، وسياسات، ومطالبات تلخيص |
| تحسّن جودة الإجابة بإزالة المادة المشتتة | الملخصات مخرج نموذج وقد تُدخل أخطاء |
| تجعل محتويات المطالبة صريحة، وقابلة للفحص، والاختبار | إعادة كتابة الأقسام المبكرة تكسر التخزين المؤقت للمطالبات لدى المزود |
| تمكّن الوكلاء طويلي التشغيل | يعتمد السلوك على إعدادات الميزانية، وهو ما يعقّد التصحيح |

التوتر المحوري بين الاكتمال والتركيز. كل رمز تزيله يخاطر بفقدان معلومات؛ وكل رمز تحتفظ به يكلف مالًا ويخفف الانتباه. وتصوغ إرشادات Anthropic لهندسة السياق ذلك بأنه إيجاد أصغر مجموعة من الرموز عالية الإشارة تحقق النتيجة التي تريدها. وعمليًا يعني ذلك تثبيت الحقائق القليلة التي يجب ألا تُفقد أبدًا، وجعل كل شيء آخر قابلًا لإعادة البناء (عبر الاسترجاع، أو الذاكرة، أو الأدوات)، والتكثيف بقوة لما يمكن إعادة بنائه فقط.

## ملاحظات التنفيذ

- **عدّ رموزًا حقيقية.** تقديرات الحروف خاطئة للكود، والنصوص غير الإنجليزية، وJSON. استخدم مرمِّز المزود أو نقطة نهاية عدّ الرموز.
- **احجز مساحة المخرج.** الاستجابة، وأي تفكير ممتد، يتشاركان النافذة. ضع ميزانيتهما أولًا.
- **رتّب من أجل التخزين المؤقت.** أبقِ المحتوى المستقر (مطالبة النظام، وتعريفات الأدوات، والحقائق المثبتة) في البداية حتى يستطيع التخزين المؤقت للمطالبات لدى المزود إعادة استخدامه، وضع المحتوى المتقلب لاحقًا.
- **ثبّت المعرّفات.** استخرج المعرّفات، والأسماء، والقرارات إلى قسم مطلوب حالما تظهر.
- **اكتب مطالبة تكثيف جيدة.** اطلب القرارات المتخذة، والأسئلة المفتوحة، والمعرّفات، وتفضيلات المستخدم، لا سردًا. واختبرها على نصوص حقيقية وافحص ما تُسقطه.
- **امسح مخرج الأدوات مبكرًا.** نتائج الأدوات الخام عادةً أكبر الرموز وأقلها قابلية لإعادة الاستخدام. وتمسح أطر عمل وكلاء كثيرة الآن نتائج الأدوات القديمة تلقائيًا.
- **سجّل المطالبة المجمّعة.** حين تكون إجابة خاطئة، السؤال الأول هو ما الذي رآه النموذج فعلًا.
- **ميّزها عن التخزين المؤقت.** [التخزين المؤقت الدلالي](../التخزين-المؤقت-الدلالي/) يتجنب الاستدعاءات؛ وإدارة السياق تجعل الاستدعاءات التي تجريها أصغر وأفضل.

## استخدامات معروفة

- تقدم الواجهة البرمجية لـClaude من Anthropic تكثيفًا من جانب الخادم وتحرير سياق يمسح نتائج الأدوات القديمة مع اقتراب المحادثة من الحد، إضافة إلى نقطة نهاية لعدّ الرموز.
- يكثّف Claude Code الجلسات الطويلة في ملخصات ويتيح للمستخدمين إطلاق التكثيف يدويًا.
- يدير MemGPT سياقًا رئيسيًا ثابت الحجم ويقلّب المعلومات من التخزين الخارجي وإليه باستدعاءات الدوال.
- توفر LangChain وLangGraph أدوات لتشذيب الرسائل وتلخيصها لتاريخ المحادثة.

## أنماط ذات صلة

- [ذاكرة الوكيل](../ذاكرة-الوكيل/): تخزن المعرفة عبر الجلسات؛ وإدارة السياق تقرر كم يظهر منها في كل استدعاء.
- [التوليد المعزَّز بالاسترجاع](../التوليد-المعزَّز-بالاسترجاع/): يوفر وثائق مرشحة تتنافس على الميزانية.
- [تسلسل المطالبات](../تسلسل-المطالبات/): يقسّم العمل إلى خطوات فيحتاج كل استدعاء سياقًا أصغر.
- [المنسّق والعمّال](../المنسّق-والعمّال/): يعزل المهام الفرعية في سياقات جديدة ويعيد نتائج مكثفة.
- [استخدام الأدوات](../استخدام-الأدوات/): يمكّن الاسترجاع في الوقت المناسب وينتج النتائج الكبيرة التي تحتاج مسحًا.
- [الوكيل المستقل](../الوكيل-المستقل/): الحلقات الطويلة هي حيث يكون ضغط السياق أسوأ.
- [التخزين المؤقت الدلالي](../التخزين-المؤقت-الدلالي/): يتخطى الاستدعاءات كليًا حين توجد إجابة مكافئة.

## المراجع وقراءات إضافية

- Anthropic، «Effective context engineering for AI agents»، 2025. <https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents>
- Anthropic، «Context windows»، توثيق المطورين لـClaude. <https://platform.claude.com/docs/en/build-with-claude/context-windows>
- Anthropic، «Token counting»، توثيق المطورين لـClaude. <https://platform.claude.com/docs/en/build-with-claude/token-counting>
- Anthropic، «Prompt caching»، توثيق المطورين لـClaude. <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Nelson F. Liu وKevin Lin وJohn Hewitt وAshwin Paranjape وMichele Bevilacqua وFabio Petroni وPercy Liang، «Lost in the Middle: How Language Models Use Long Contexts»، Transactions of the Association for Computational Linguistics، 2024. <https://arxiv.org/abs/2307.03172>
- Charles Packer وآخرون، «MemGPT: Towards LLMs as Operating Systems»، arXiv، 2023. <https://arxiv.org/abs/2310.08560>
- Erik Schluntz وBarry Zhang، «Building effective agents»، Anthropic، 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- OpenAI، tiktoken، مرمِّز بترميز أزواج البايتات لنماذج OpenAI. <https://github.com/openai/tiktoken>
- Wikipedia، «Large language model». <https://en.wikipedia.org/wiki/Large_language_model>
