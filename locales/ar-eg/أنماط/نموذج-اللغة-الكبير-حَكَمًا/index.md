---
title: نموذج اللغة الكبير حَكَمًا
slug: نموذج-اللغة-الكبير-حَكَمًا
category: ai-and-ml
kind: pattern
summary: استخدم نموذجًا لغويًا، مسترشدًا بسلّم تقييم، لمنح درجات لمخرجات نظام ذكاء اصطناعي أو مقارنتها حتى تستطيع تقييم الجودة على نطاق لا تبلغه المراجعة البشرية.
aliases:
  - نموذج اللغة الكبير حَكَمًا
  - التقييم بدرجات النموذج
  - الحَكَم الآلي
  - مقيِّم نموذج اللغة الكبير
  - LLM-as-a-Judge
  - Model-Graded Evaluation
  - AI Judge
  - LLM Evaluator
tags:
  - llm
  - evaluation
  - testing
  - quality
related:
  - المقيِّم-والمحسِّن
  - الإنسان-في-الحلقة
  - الحواجز-الواقية
  - التقييم-المستمر-للنموذج
  - المخرجات-المهيكلة
  - المطالبة-بسلسلة-التفكير
  - اختبار-a-b
  - التأمل-الوكيل
---
# نموذج اللغة الكبير حَكَمًا

## ملخص

يستخدم نمط نموذج اللغة الكبير حَكَمًا [نموذج لغة كبيرًا](https://en.wikipedia.org/wiki/Large_language_model) (LLM) لتقييم مخرج نموذج آخر، أو النموذج نفسه، مقابل سلّم تقييم مكتوب. يمنح الحَكَم إجابة واحدة درجة، أو يختار الأفضل من اثنتين، أو يفحص خاصية محددة مثل الأمانة للمصادر. وحالما تُظهر أنه يتفق مع المقيّمين البشر بما يكفي، يتيح لك تقييم آلاف المخرجات في الساعة بكلفة استدعاءات الواجهة البرمجية.

## أسماء أخرى

التقييم بدرجات النموذج (Model-Graded Evaluation)، والحَكَم الآلي (AI Judge)، ومقيِّم نموذج اللغة الكبير (LLM Evaluator). وحين تصوّت عدة نماذج حَكَمة، تُسمى النتيجة أحيانًا هيئة محلفين أو لجنة.

## الغرض

توفير قياسات جودة سريعة، ورخيصة، وقابلة للتكرار لمخرجات النماذج المفتوحة النهاية، حيث لا تنجح اختبارات التطابق التام وتكون المراجعة البشرية أبطأ أو أغلى من أن تُجرى مع كل تغيير.

## المشكلة

يصون فريقك مساعد دعم يلخّص تذاكر العملاء للوكلاء. وتريد الانتقال إلى نموذج أرخص، وقد أعدت كتابة المطالبة. هل ارتفعت الجودة أم انخفضت؟

لا تستطيع اختبارات الوحدات إخبارك. فلا يوجد ملخص صحيح واحد، فلا تستطيع مقارنة السلاسل. والمقاييس الكلاسيكية القائمة على التداخل من [تقييم الترجمة الآلية](https://en.wikipedia.org/wiki/Evaluation_of_machine_translation)، مثل BLEU (Bilingual Evaluation Understudy) وROUGE (Recall-Oriented Understudy for Gisting Evaluation)، تكافئ تداخل الكلمات مع مرجع، وهو ما يرتبط بشكل ضعيف بفائدة الملخص. والمراجعة البشرية تنجح: قضى قائدا دعم يومًا في تقييم 150 ملخصًا الربع الماضي. لكنك تغيّر المطالبة أسبوعيًا، ويوم من وقت كبار الموظفين لكل تغيير غير مستدام. فعمليًا، تُشحن التغييرات بالانطباع: يقرأ أحدهم عشرة مخرجات، تبدو جيدة، ويظهر التراجع بعد شهر في شكاوى الوكلاء.

تحتاج مقيِّمًا يفهم اللغة جيدًا بما يكفي للحكم على الفائدة، ويتبع معايير صريحة، ويعمل في دقائق، ويكلف دولارات لا أيامًا.

## السياق والقوى المؤثرة

- **المخرجات المفتوحة النهاية ليس لها إجابة صحيحة واحدة.** الجودة حكم على الصحة، والاكتمال، والنبرة، والفائدة.
- **الحكم البشري هو المعيار الذهبي وعنق الزجاجة.** فهو بطيء، ومكلف، وغير متسق بين المقيّمين، وصعب التكرار مع كل إيداع.
- **النماذج القوية تحكم بشكل معقول.** وجد Zheng وزملاؤه (2023) أن الحكّام الأقوياء من نماذج اللغة الكبيرة اتفقوا مع التفضيلات البشرية بقدر اتفاق البشر مع بعضهم تقريبًا في معيارهم.
- **للحكّام انحيازات.** يفضّلون الإجابة الأولى المعروضة (انحياز الموضع)، والإجابات الأطول (انحياز الإسهاب)، وأحيانًا مخرجاتهم (تفضيل الذات).
- **الدرجات تنجرف.** ترقية نموذج الحَكَم أو تعديل المطالبة قد يزيح كل الدرجات، فيُبطل المقارنات مع الشهر الماضي.
- **الكلفة ما زالت مهمة.** التحكيم أرخص من البشر، لكن حَكَمًا قويًا على كل طلب إنتاج قد يكلف أكثر من النظام الذي يحكم عليه.

## الحل

اكتب ما يعنيه «الجيد» سلّمَ تقييم صريحًا، وأعطه لنموذج قادر مع المدخل والمخرج المراد تقييمه، واطلب حكمًا مهيكلًا بتبرير قصير. ثم تحقق من الحَكَم مقابل وسوم بشرية قبل الوثوق به، وواصل التحقق.

هناك ثلاثة أوضاع رئيسية:

- **التقييم النقطي**: امنح مخرجًا واحدًا درجة على مقياس أو نجاحًا أو فشلًا لكل معيار. بسيط، وسهل التتبع عبر الوقت، لكن المقاييس المطلقة تنجرف.
- **المقارنة الزوجية**: اعرض مخرجين واسأل أيهما أفضل. أوثق لمقارنة مطالبتين أو نموذجين، وأساس التصنيفات على طراز Chatbot Arena.
- **التقييم الموجّه بالمرجع**: وفّر إجابة معروفة الجودة أو وثائق مصدرية واسأل هل يتفق المخرج معها. الأفضل للمهام الواقعية وللتحقق من أن إجابة [معزَّزة بالاسترجاع](../التوليد-المعزَّز-بالاسترجاع/) تبقى أمينة لمصادرها.

المشاركون:

- **النظام قيد الاختبار**: النموذج، أو المطالبة، أو خط الأنابيب الذي ينتج المخرجات.
- **مجموعة التقييم**: مدخلات تمثيلية، مثاليًا مسحوبة من حركة الإنتاج، مع حالات حدية مضافة عمدًا.
- **سلّم التقييم**: معايير محددة قابلة للملاحظة («يذكر رقم الطلب»، «يذكر النتيجة التي طلبها العميل») لا غامضة («مفيد»).
- **الحَكَم**: نموذج مطالَب بسلّم التقييم يعيد حكمًا [مهيكلًا](../المخرجات-المهيكلة/).
- **مجموعة المعايرة**: بضع مئات من الأمثلة الموسومة بشريًا، تُستخدم لقياس مدى اتفاق الحَكَم معهم.
- **المجمِّع**: يحوّل الأحكام الفردية إلى مقياس مع عدم اليقين: معدل الفوز، ومعدل النجاح، وفترة الثقة.

## البنية

```mermaid
flowchart TD
    E[Evaluation set] --> A[System A output]
    E --> B[System B output]
    A --> J1[Judge: A first, B second]
    B --> J1
    A --> J2[Judge: B first, A second]
    B --> J2
    R[Rubric] --> J1
    R --> J2
    J1 --> C{Verdicts agree?}
    J2 --> C
    C -- yes --> W[Record winner]
    C -- no --> T[Record tie]
    W --> M[Win rate and interval]
    T --> M
    H[Human-labeled calibration set] -.-> K[Agreement check]
    K -.-> J1
```

لكل مدخل في مجموعة التقييم، ينتج النظامان مخرجات. ويقارنها الحَكَم مرتين مع تبديل الترتيب، وهو ما يلغي انحياز الموضع: إن فضّل الحَكَم A في المرتين، يفوز A؛ وإن انقلب تفضيله مع الترتيب، تُحتسب المقارنة تعادلًا. وتُجمّع الأحكام في معدل فوز. وبشكل منفصل، يخبرك اتفاق الحَكَم مع الوسوم البشرية على مجموعة معايرة هل تثق بالأرقام أصلًا.

## مثال

حَكَم زوجي لملخصات التذاكر، مع تبديل الترتيب، وأحكام مهيكلة، وفحص معايرة مقابل الوسوم البشرية باستخدام [معامل كوهين كابا](https://en.wikipedia.org/wiki/Cohen%27s_kappa)، الذي يقيس الاتفاق فيما يتجاوز الصدفة.

```typescript
interface Ticket {
  id: string;
  text: string;
}

type Choice = "A" | "B" | "tie";

interface JudgeVerdict {
  reasoning: string; // short, produced before the choice
  winner: Choice;
}

// Any client that returns JSON matching the schema; see Structured Output.
type CompleteJson = <T>(args: { system: string; user: string; schema: object }) => Promise<T>;

const RUBRIC = `You are grading summaries of customer support tickets for support agents.
A better summary:
1. States the customer's problem and the outcome they want.
2. Includes order numbers, product names, and dates that appear in the ticket.
3. Contains nothing that is not supported by the ticket.
4. Is short enough to read in ten seconds. Do not prefer a summary just because it is longer.
Think briefly about each criterion, then choose the better summary, or "tie" if neither is clearly better.`;

const verdictSchema = {
  type: "object",
  properties: {
    reasoning: { type: "string" },
    winner: { type: "string", enum: ["A", "B", "tie"] },
  },
  required: ["reasoning", "winner"],
  additionalProperties: false,
};

export class PairwiseJudge {
  constructor(private readonly complete: CompleteJson) {}

  private ask(ticket: Ticket, first: string, second: string): Promise<JudgeVerdict> {
    return this.complete<JudgeVerdict>({
      system: RUBRIC,
      user: `<ticket>\n${ticket.text}\n</ticket>\n<summary_a>\n${first}\n</summary_a>\n<summary_b>\n${second}\n</summary_b>`,
      schema: verdictSchema,
    });
  }

  // Judge twice with positions swapped; only a consistent preference counts.
  async compare(ticket: Ticket, baseline: string, candidate: string): Promise<"baseline" | "candidate" | "tie"> {
    const [forward, reversed] = await Promise.all([
      this.ask(ticket, baseline, candidate),
      this.ask(ticket, candidate, baseline),
    ]);
    if (forward.winner === "A" && reversed.winner === "B") return "baseline";
    if (forward.winner === "B" && reversed.winner === "A") return "candidate";
    return "tie";
  }
}

export async function winRate(
  judge: PairwiseJudge,
  cases: { ticket: Ticket; baseline: string; candidate: string }[],
): Promise<{ candidateWinRate: number; ties: number; n: number }> {
  const results = await Promise.all(cases.map((c) => judge.compare(c.ticket, c.baseline, c.candidate)));
  const wins = results.filter((r) => r === "candidate").length;
  const losses = results.filter((r) => r === "baseline").length;
  const decided = wins + losses;
  return { candidateWinRate: decided ? wins / decided : 0.5, ties: results.length - decided, n: results.length };
}

// Agreement between judge and human labels, corrected for chance.
export function cohensKappa<T extends string>(judge: T[], human: T[]): number {
  if (judge.length !== human.length || judge.length === 0) throw new Error("label arrays must match and be non-empty");
  const n = judge.length;
  const labels = [...new Set([...judge, ...human])];
  const observed = judge.filter((label, i) => label === human[i]).length / n;
  const expected = labels.reduce((sum, label) => {
    const pJudge = judge.filter((x) => x === label).length / n;
    const pHuman = human.filter((x) => x === label).length / n;
    return sum + pJudge * pHuman;
  }, 0);
  return expected === 1 ? 1 : (observed - expected) / (1 - expected);
}

// Usage in a CI job that gates prompt changes.
declare const completeJson: CompleteJson;
declare function loadCalibrationSet(): Promise<{ ticket: Ticket; baseline: string; candidate: string; humanPick: "baseline" | "candidate" | "tie" }[]>;
declare function loadRegressionCases(): Promise<{ ticket: Ticket; baseline: string; candidate: string }[]>;

const judge = new PairwiseJudge(completeJson);

const calibration = await loadCalibrationSet();
const judgePicks = await Promise.all(calibration.map((c) => judge.compare(c.ticket, c.baseline, c.candidate)));
const kappa = cohensKappa(judgePicks, calibration.map((c) => c.humanPick));
if (kappa < 0.6) throw new Error(`Judge agreement with humans too low (kappa ${kappa.toFixed(2)}); fix the rubric first`);

const result = await winRate(judge, await loadRegressionCases());
console.log(`Candidate wins ${(result.candidateWinRate * 100).toFixed(1)}% of decided comparisons (${result.ties} ties, n=${result.n})`);
```

ينتج الحَكَم حقل استدلال قصيرًا قبل اختياره، وهو شكل خفيف من [المطالبة بسلسلة التفكير](../المطالبة-بسلسلة-التفكير/) يميل إلى تحسين الأحكام ويعطيك شيئًا تقرؤه حين تختلف معه. ويخبر سلّم التقييم الحَكَمَ صراحة ألا يكافئ الطول. وترفض خطوة المعايرة الإبلاغ عن معدل فوز من حَكَم لا يتفق مع موظفيك، وهي أهم حماية منفردة في النمط كله. وعتبة 0.6 خيار للفريق، لا ثابت عالمي.

## متى تستخدمه

- تكرر العمل على المطالبات، أو النماذج، أو إعدادات الاسترجاع وتحتاج إشارة تراجع مع كل تغيير.
- المخرجات نص مفتوح النهاية حيث تفوّت مقاييس التطابق التام أو التداخل ما يهم.
- تريد مراقبة جودة الإنتاج بسحب عينات من الحركة الحية، جزءًا من [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/).
- تحتاج الفرز: دع الحَكَم يشير إلى الإخفاقات المحتملة حتى لا يقضي المراجعون البشر وقتهم إلا عليها.
- تجري [اختبار A/B](../اختبار-a-b/) وتريد تقديرًا للجودة دون اتصال قبل تعريض المستخدمين.

## متى لا تستخدمه

- للمهمة إجابة قابلة للفحص: كود يجب أن يجتاز الاختبارات، أو حقول مستخرجة بقيم معروفة، أو نتيجة رياضية. استخدم فحوصًا حتمية؛ فهي أرخص ودقيقة.
- لم تتحقق من الحَكَم مقابل وسوم بشرية. فالحَكَم غير المتحقق منه ينتج أرقامًا واثقة قد لا تعني شيئًا.
- يتطلب الحكم خبرة أو سياقًا يفتقده الحَكَم، مثل الصحة الطبية أو الاصطلاحات غير المكتوبة لشركتك. استخدم مراجعة الخبراء، ربما مع فرز قائم على الحَكَم.
- بوابة أمان ضمن المسار لكل طلب. استخدم [الحواجز الواقية](../الحواجز-الواقية/)، المبنية لزمن الاستجابة، واحتفظ بالحكّام للتقييم.
- السلطة النهائية على النتائج عالية المخاطر. احتفظ بمراجعة [الإنسان في الحلقة](../الإنسان-في-الحلقة/) حيث تكون الأخطاء مكلفة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يقيّم آلاف المخرجات في دقائق بكلفة متواضعة | منحاز للموضع، والطول، وأسلوبه ما لم تضبط ذلك |
| يعالج المخرجات المفتوحة النهاية التي لا تستطيعها مقاييس السلاسل | يحتاج بيانات معايرة موسومة بشريًا ليكون جديرًا بالثقة |
| قابل للتكرار: سلّم التقييم نفسه، والحَكَم نفسه، وتشغيلات قابلة للمقارنة | تتزحزح الدرجات حين يتغير نموذج الحَكَم أو سلّم التقييم |
| يجعل سلّم التقييم معايير الجودة صريحة وقابلة للمراجعة | قد يُتلاعب به: التحسين المكثف مقابل حَكَم يجد نقاطه العمياء |
| تساعدك التبريرات على تصحيح الإخفاقات | ضعيف في الحكم على مهام أصعب مما يستطيع الحَكَم نفسه حله |

التوتر المحوري بين النطاق والصلاحية. يتيح لك الحَكَم قياس أكثر بكثير مما يستطيع الناس، لكن ما يقيسه تقريبه الخاص للجودة. أبقِ ذلك التقريب صادقًا: ثبّت إصدار نموذج الحَكَم، وأدر إصدارات سلّم التقييم، وقِس الاتفاق مع البشر كلما تغير أيٌّ منهما، واحتفظ بتيار صغير منتظم من المراجعة البشرية حتى بعد الوثوق بالحَكَم. عامل الحَكَم كأي أداة قياس أخرى تحتاج معايرة دورية.

## ملاحظات التنفيذ

- **فضّل الزوجي للمقارنات، والنقطي للمراقبة.** الأحكام الزوجية أكثر استقرارًا لسؤال «هل B أفضل من A؟»؛ والنجاح أو الفشل النقطي لكل معيار أسهل تتبعًا عبر الوقت.
- **استخدم مقاييس ثنائية أو صغيرة.** «هل يتضمن الملخص رقم الطلب؟ نعم/لا» أوثق من «قيّم الاكتمال من 1 إلى 10».
- **بدّل المواضع واحتسب الانقلابات تعادلات.** أظهر Wang وزملاؤه (2023) أن مجرد إعادة ترتيب المرشحين قد يغيّر أيهم يفضّله الحَكَم.
- **استخدم نموذجًا مختلفًا، ويُفضّل أن يكون أقوى، حَكَمًا.** الحكم على الذات يضخّم الدرجات. ولجنة من نماذج أصغر متنوعة قد تجاري حَكَمًا كبيرًا واحدًا بكلفة أقل (Verga وزملاؤه، 2024).
- **أبلغ عن عدم اليقين.** معدل فوز 54 بالمئة على 80 مقارنة ضجيج. احسب فترة ثقة وحدد حجم مجموعة التقييم وفقًا لذلك.
- **اقرأ الخلافات.** الحالات التي يختلف فيها الحَكَم والبشر هي حيث يكون سلّم التقييم غامضًا. أصلح سلّم التقييم، لا الوسوم.
- **أبقِ مطالبات الحَكَم خارج حلقة التدريب.** إن ضُبط النظام قيد الاختبار مقابل الحَكَم نفسه، فستفرط في الملاءمة معه.

## استخدامات معروفة

- يستخدم MT-Bench وChatbot Arena، اللذان قدمهما Zheng وزملاؤه، نماذج لغة كبيرة قوية لتقييم المحادثات متعددة الأدوار بجانب أصوات بشرية من الجمهور.
- يستخدم G-Eval نموذج لغة كبيرًا بسلسلة التفكير وملء النماذج لمنح درجات لجودة التلخيص والحوار.
- Prometheus نموذج مفتوح مدرّب تحديدًا ليعمل مقيِّمًا يتبع سلّم التقييم.
- يستخدم Constitutional AI تغذية راجعة يولّدها النموذج مقابل مبادئ مكتوبة أثناء التدريب، وهو استخدام مبكر واسع النطاق للحكم الآلي بدلًا من الوسوم البشرية.
- تشحن أطر التقييم مفتوحة المصدر، مثل OpenAI Evals، وRagas، وpromptfoo، مقيِّمات بدرجات النموذج.

## أنماط ذات صلة

- [المقيِّم والمحسِّن](../المقيِّم-والمحسِّن/): يضع حَكَمًا داخل حلقة توليد فتقود تغذيته الراجعة المراجعات؛ ونموذج اللغة الكبير حَكَمًا وحده يقيس فقط.
- [التأمل](../التأمل-الوكيل/): ينقد نموذج عمله؛ والحَكَم عادةً نموذج منفصل بسلّم تقييم ثابت.
- [الإنسان في الحلقة](../الإنسان-في-الحلقة/): المراجعة البشرية هي الحقيقة الأرضية التي تعاير الحَكَم.
- [الحواجز الواقية](../الحواجز-الواقية/): الفرض وقت التشغيل؛ والحكّام للتقييم دون اتصال أو بالعينات.
- [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/): يوفر الحكّام مقاييس الجودة للمراقبة المستمرة.
- [المخرجات المهيكلة](../المخرجات-المهيكلة/): تجعل الأحكام قابلة للقراءة آليًا والتحليل بموثوقية.
- [المطالبة بسلسلة التفكير](../المطالبة-بسلسلة-التفكير/): تبرير موجز قبل الحكم يميل إلى تحسين دقة الحَكَم.
- [اختبار A/B](../اختبار-a-b/): يعطي الحكّام تقديرًا دون اتصال قبل تجربة على الخط.

## المراجع وقراءات إضافية

- Lianmin Zheng وآخرون، «Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena»، NeurIPS 2023 Datasets and Benchmarks Track. <https://arxiv.org/abs/2306.05685>
- Yang Liu وآخرون، «G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment»، EMNLP 2023. <https://arxiv.org/abs/2303.16634>
- Seungone Kim وآخرون، «Prometheus: Inducing Fine-grained Evaluation Capability in Language Models»، ICLR 2024. <https://arxiv.org/abs/2310.08491>
- Peiyi Wang وآخرون، «Large Language Models are not Fair Evaluators»، 2023. <https://arxiv.org/abs/2305.17926>
- Pat Verga وآخرون، «Replacing Judges with Juries: Evaluating LLM Generations with a Panel of Diverse Models»، 2024. <https://arxiv.org/abs/2404.18796>
- Yuntao Bai وآخرون، «Constitutional AI: Harmlessness from AI Feedback»، Anthropic، 2022. <https://arxiv.org/abs/2212.08073>
- Hamel Husain، «Using LLM-as-a-Judge For Evaluation: A Complete Guide»، 2024. <https://hamel.dev/blog/posts/llm-judge/>
- Wikipedia، «Inter-rater reliability». <https://en.wikipedia.org/wiki/Inter-rater_reliability>
