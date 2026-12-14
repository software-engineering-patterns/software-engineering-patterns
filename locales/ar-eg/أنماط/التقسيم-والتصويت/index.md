---
title: التقسيم والتصويت
slug: التقسيم-والتصويت
category: ai-and-ml
kind: pattern
summary: شغّل عدة استدعاءات لنموذج اللغة الكبير بالتوازي، إما على أجزاء مختلفة من مهمة (التقسيم) أو على المهمة نفسها عدة مرات (التصويت)، وادمج مخرجاتها في الكود.
aliases:
  - التقسيم والتصويت
  - سير عمل التوازي
  - التوزيع المروحي لنماذج اللغة الكبيرة
  - الاتساق الذاتي
  - Sectioning and Voting
  - Parallelization Workflow
  - LLM Fan-Out
  - Self-Consistency (voting variant)
tags:
  - llm
  - workflows
  - parallelism
  - ensembles
  - reliability
related:
  - التوزيع-والتجميع
  - التفرع-والضم
  - المجموعات-التجميعية
  - المنسّق-والعمّال
  - تسلسل-المطالبات
  - نموذج-اللغة-الكبير-حَكَمًا
  - الحواجز-الواقية
  - الطلبات-المتحوّطة
---
# التقسيم والتصويت

## ملخص

التقسيم والتصويت طريقتان لتشغيل استدعاءات النموذج اللغوي بالتوازي وتجميع النتائج برمجيًا. يقسّم التقسيم مهمة إلى مهام فرعية مستقلة بمطالبات مختلفة ويشغّلها في الوقت نفسه. ويشغّل التصويت المهمة نفسها عدة مرات، بمطالبات أو عيّنات متنوعة، ويدمج الإجابات بالأغلبية، أو العتبة، أو الاتحاد. وكلاهما يقايض استدعاءات إضافية بزمن استجابة أقل (التقسيم) أو ثقة أعلى (التصويت).

## أسماء أخرى

سير عمل التوازي (Parallelization Workflow، الاسم الجامع في مقال Anthropic «Building effective agents»)، والتوزيع المروحي لنماذج اللغة الكبيرة (LLM Fan-Out)، والتنسيق المتزامن (Concurrent Orchestration، مصطلح Microsoft للنسخة متعددة الوكلاء). ونسخة التصويت وثيقة الصلة بفك الترميز بالاتساق الذاتي (self-consistency).

## الغرض

الحصول على نتائج أسرع أو أكثر اعتمادية من النماذج اللغوية بتوزيع العمل عبر استدعاءات متزامنة: أعطِ كل استدعاء جانبًا واحدًا مركزًا من المشكلة، أو اطرح السؤال نفسه بعدة طرق وثق بالإجماع أكثر من أي إجابة منفردة.

## المشكلة

يريد فريقك مراجعة مؤتمتة لكل طلب سحب قبل أن ينظر إليه إنسان. وينبغي أن يلتقط المراجع المشكلات الأمنية (الحقن، والأسرار في الكود، وإلغاء التسلسل غير الآمن)، وترحيلات قواعد البيانات الخطرة، والاختبارات المفقودة.

مطالبة واحدة تطلب الثلاثة تنتج نتائج متفاوتة. تنفق معظم كلماتها على ملاحظات أسلوبية صغيرة، ولا تذكر الترحيلات إلا حين تكون واضحة، وهي غير متسقة في الأمن: شغّلها مرتين على الفرق نفسه فيشير تشغيل إلى حقن SQL ولا يشير الآخر. ولأن المراجعة تعمل مع كل دفع، يجب أيضًا أن تنتهي في أقل من دقيقة.

نقطتا ضعف منفصلتان ظاهرتان هنا. للمهمة جوانب متمايزة تتنافس على انتباه استدعاء واحد، والجانب الأهم، الأمن، ذو تباين عالٍ بين التشغيلات. ولا يستطيع استدعاء تتابعي واحد إصلاح أيٍّ منهما.

## السياق والقوى المؤثرة

- **الجوانب المستقلة تتنافس على الانتباه.** النموذج المطلوب منه فحص خمسة أشياء معًا يفحص كلًّا منها بعناية أقل.
- **يتفاوت مخرج النموذج بين التشغيلات.** مع أخذ العينات، قد تعطي المطالبة نفسها أحكامًا مختلفة، والتشغيل الواحد سحبة واحدة من ذلك التوزيع.
- **زمن الاستجابة محدود.** الاستدعاءات التتابعية ستتجاوز ميزانية الوقت؛ والاستدعاءات المتوازية تكلف الرموز نفسها لكنها تنتهي معًا.
- **الكلفة تتناسب مع الاستدعاءات.** خمسة أقسام بثلاثة أصوات لكلٍّ منها خمسة عشر استدعاءً لكل طلب.
- **الأخطاء غير متماثلة.** تفويت ثغرة أسوأ من إنذار كاذب، فينبغي أن تميل قاعدة التجميع نحو الحذر حيث يهم ذلك.
- **التجميع يحتاج مخرجات قابلة للمقارنة.** لا تستطيع عد الأصوات إلا إن عادت الإجابات بصيغة مهيكلة قابلة للمقارنة.

## الحل

وزّع، ثم جمّع في الكود. التوزيع هو [نموذج التفرع والضم](https://en.wikipedia.org/wiki/Fork%E2%80%93join_model) المتوازي مطبقًا على استدعاءات النموذج؛ والتجميع منطق عادي حتمي.

**التقسيم** يقسّم المهمة إلى مهام فرعية مستقلة، لكلٍّ منها مطالبتها وكثيرًا سياقها. الاستخدامات المعتادة:

- مراجعة جوانب مختلفة من المخرَج نفسه (الأمن، والأداء، وإمكانية الوصول).
- تشغيل فحص حاجز واقٍ بالتوازي مع الاستجابة الرئيسية، فلا يضيف الفرز زمن استجابة. وتلاحظ Anthropic أن هذا يميل إلى العمل أفضل من مطالبة استدعاء واحد بالإجابة ومراقبة نفسه معًا.
- معالجة أجزاء مستقلة من وثيقة طويلة.

**التصويت** يشغّل المهمة الفرعية نفسها عدة مرات ويدمج الإجابات. ويأتي التنوع من مطالبات مختلفة، أو نماذج مختلفة، أو درجة حرارة أخذ العينات. وتشمل قواعد التجميع:

- **الأغلبية**: تفوز الإجابة الأكثر شيوعًا، كما في الاتساق الذاتي لمسائل الاستدلال.
- **العتبة**: تصرّف إن اتفق k على الأقل من n صوت. اخفض k للتفويتات عالية الكلفة (أشر إن وجد أي مراجع ثغرة)؛ وارفع k لتقليل الإيجابيات الكاذبة (احجب المحتوى فقط إن اتفق معظم المراجعين).
- **الاتحاد**: اجمع كل اكتشاف متمايز، دون تكرار.

المشاركون:

- **المقسِّم**: يعرّف الأقسام أو المصوّتين ويبني كل مطالبة.
- **العمّال**: استدعاءات نموذج مستقلة متزامنة بمخرجات مهيكلة.
- **المجمِّع**: كود يدمج الأقسام أو يعد الأصوات، ويعالج النتائج المفقودة أو الفاشلة.

هذه نسخة نماذج اللغة الكبيرة من نمط المراسلة [التوزيع والتجميع](../التوزيع-والتجميع/)، ونسخة التصويت صدى لـ[التعلم التجميعي](https://en.wikipedia.org/wiki/Ensemble_learning) الكلاسيكي و[البرمجة متعددة النسخ](https://en.wikipedia.org/wiki/N-version_programming). وما يميزه عن [المنسّق والعمّال](../المنسّق-والعمّال/) أن التقسيم مثبت في الكود قبل وصول الطلب؛ بينما يقرر المنسّق المهام الفرعية وقت التشغيل. ويختلف عن [تسلسل المطالبات](../تسلسل-المطالبات/) في أن الأقسام لا تعتمد على بعضها، فيمكن تشغيلها معًا.

## البنية

```mermaid
flowchart LR
    PR[Pull request diff] --> S{Splitter}
    S --> Sec[Security section]
    S --> Mig[Migration section]
    S --> Tst[Test coverage section]
    Sec --> V1[Voter A]
    Sec --> V2[Voter B]
    Sec --> V3[Voter C]
    V1 --> T{Threshold: any flag}
    V2 --> T
    V3 --> T
    T --> Agg[Aggregator]
    Mig --> Agg
    Tst --> Agg
    Agg --> Rev[Review comment]
```

يبدأ المقسِّم ثلاثة أقسام بالتزامن. والقسم الأمني نفسه تصويت: ثلاثة مراجعين بصياغات مختلفة يفحصون الفرق نفسه، وتكفي إشارة واحدة لإظهار اكتشاف. ويعمل قسما الترحيل والاختبارات مرة واحدة لكلٍّ منهما. وينتظرها المجمِّع كلها (بمهلة)، ويدمج الاكتشافات، وينشر مراجعة واحدة.

## مثال

الدوال المساعدة أدناه عامة: `runSections` تشغّل مهامًا فرعية مسماة بالتزامن وتتحمل الإخفاقات، و`vote` تشغّل مهمة واحدة بعدة طرق وتطبّق عتبة. ويستخدم كود المراجعة الاثنتين.

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; temperature?: number; json?: boolean; signal?: AbortSignal }): Promise<string>;
}

interface Finding { file: string; line: number | null; severity: "low" | "medium" | "high"; message: string }

type SectionResult<T> = { name: string; ok: true; value: T } | { name: string; ok: false; error: string };

async function runSections<T>(
  sections: Record<string, (signal: AbortSignal) => Promise<T>>,
  timeoutMs: number,
): Promise<SectionResult<T>[]> {
  const signal = AbortSignal.timeout(timeoutMs);
  const entries = Object.entries(sections);
  const settled = await Promise.allSettled(entries.map(([, run]) => run(signal)));
  return settled.map((s, i) => {
    const name = entries[i][0];
    return s.status === "fulfilled"
      ? { name, ok: true, value: s.value }
      : { name, ok: false, error: s.reason instanceof Error ? s.reason.message : String(s.reason) };
  });
}

async function vote(
  voters: ((signal: AbortSignal) => Promise<Finding[]>)[],
  minAgreeing: number,
  signal: AbortSignal,
): Promise<Finding[]> {
  const ballots = (await Promise.allSettled(voters.map((v) => v(signal))))
    .filter((b): b is PromiseFulfilledResult<Finding[]> => b.status === "fulfilled")
    .map((b) => b.value);
  if (ballots.length === 0) throw new Error("all voters failed");

  // Two findings are the same issue if they point at the same file and line.
  const tally = new Map<string, { finding: Finding; votes: number }>();
  for (const ballot of ballots) {
    const seen = new Set<string>();
    for (const f of ballot) {
      const key = `${f.file}:${f.line ?? "*"}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = tally.get(key) ?? { finding: f, votes: 0 };
      entry.votes++;
      if (f.severity === "high") entry.finding = f; // keep the most severe wording
      tally.set(key, entry);
    }
  }
  return [...tally.values()].filter((e) => e.votes >= minAgreeing).map((e) => e.finding);
}

function parseFindings(raw: string): Finding[] {
  const data = JSON.parse(raw) as { findings?: Finding[] };
  return Array.isArray(data.findings) ? data.findings : [];
}

const OUTPUT_RULE = 'Reply with JSON {"findings": [{"file", "line", "severity", "message"}]}. Return an empty list if you find nothing.';

const SECURITY_PROMPTS = [
  "You are an application security engineer. Look for injection, authentication flaws, and secrets in code.",
  "You are a penetration tester. Describe how an attacker could abuse any change in this diff.",
  "Check this diff against the OWASP Top 10. Report only concrete, line-level problems.",
];

export async function reviewPullRequest(model: ModelClient, diff: string) {
  const ask = (system: string, temperature: number) => async (signal: AbortSignal) =>
    parseFindings(await model.complete({ system: `${system}\n${OUTPUT_RULE}`, prompt: diff, temperature, json: true, signal }));

  const results = await runSections<Finding[]>(
    {
      security: (signal) => vote(SECURITY_PROMPTS.map((p) => ask(p, 0.7)), 1, signal), // any single flag counts
      migrations: ask("Review database migrations for locking, data loss, and missing rollbacks.", 0),
      tests: ask("Identify changed behavior that has no corresponding test change.", 0),
    },
    45_000,
  );

  const findings = results.flatMap((r) => (r.ok ? r.value.map((f) => ({ section: r.name, ...f })) : []));
  const failed = results.filter((r) => !r.ok).map((r) => r.name);
  return { findings, failed };
}
```

الاستخدام في مهمة تكامل مستمر. يُبلّغ عن القسم الفاشل، ولا يُعامل أبدًا بصمت على أنه «لا اكتشافات».

```typescript
declare const model: ModelClient;
declare function getDiff(prNumber: number): Promise<string>;
declare function postReviewComment(prNumber: number, body: string): Promise<void>;

const pr = 1842;
const { findings, failed } = await reviewPullRequest(model, await getDiff(pr));

const lines = findings.map((f) => `- **${f.severity}** (${f.section}) ${f.file}${f.line ? ":" + f.line : ""}: ${f.message}`);
if (failed.length > 0) lines.push(`_Sections that did not complete: ${failed.join(", ")}. Review those areas manually._`);
await postReviewComment(pr, lines.length > 0 ? lines.join("\n") : "Automated review found no issues.");
```

عتبة الأمن 1 من 3 لأن الثغرة المفوّتة تكلف أكثر بكثير من إنذار كاذب يرفضه إنسان في ثوانٍ. ولإجراء مؤتمت، مثل حجب الدمج، سترفعها إلى 2.

## متى تستخدمه

- للمهمة جوانب مستقلة يستحق كلٌّ منها انتباه النموذج الكامل (الأمن، وإمكانية الوصول، والنبرة، والدقة الواقعية).
- تحتاج فحص حاجز واقٍ أو إشراف ولا تستطيع تحمل إضافة زمن استجابته تتابعيًا.
- تتفاوت إجابات التشغيل الواحد والإجابة الخاطئة مكلفة، فالإجماع عبر عدة محاولات يستحق الاستدعاءات الإضافية.
- تنقسم المدخلات طبيعيًا إلى أجزاء يمكن معالجتها باستقلال (صفحات عقد، أو ملفات في فرق).
- تريد مقبضًا قابلًا للضبط للدقة والاستدعاء: عتبة التصويت.

## متى لا تستخدمه

- تعتمد المهام الفرعية على مخرجات بعضها. استخدم [تسلسل المطالبات](../تسلسل-المطالبات/).
- يعتمد التقسيم الصحيح على المدخل ولا يمكن كتابته مسبقًا. استخدم [المنسّق والعمّال](../المنسّق-والعمّال/).
- النموذج مخطئ باتساق لا عشوائيًا. فأصوات النموذج المنحاز نفسه تتفق على الخطأ نفسه؛ أصلح المطالبة، أو البيانات، أو النموذج.
- الإجابة نص مفتوح النهاية بلا طريقة ذات معنى لمقارنة النسخ أو عدّها. فكّر في [نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/) للاختيار بين المرشحين بدلًا من ذلك.
- لا تستطيع الميزانية أو حدود المعدل استيعاب مضاعف لحجم استدعاءاتك الحالي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يقلص التقسيم الزمن الفعلي مقارنة بالاستدعاءات التتابعية | تنمو كلفة الرموز مع عدد الأقسام والمصوّتين |
| المطالبات المركزة تحسّن الدقة في كل جانب | تفقد الأقسام السياق العابر للجوانب (اكتشاف يمتد عبر الأمن والأداء) |
| يقلل التصويت التباين ويعطي إشارة ثقة | الأخطاء المترابطة تنجو من التصويت دون تغيير |
| تعطي العتبة قرصًا صريحًا للدقة والاستدعاء | يحتاج التجميع مخرجات مهيكلة قابلة للمقارنة ومنطقًا لإزالة التكرار |
| تتدهور الإخفاقات الجزئية برشاقة | دفعات الاستدعاءات المتزامنة تصطدم بحدود المعدل |

التوتر المحوري بين التنوع والاستقلال من جهة والكلفة والترابط من جهة أخرى. لا يساعد التصويت إلا حين يخطئ المصوّتون بشكل مختلف؛ فثلاث مطالبات متطابقة عند درجة حرارة صفر صوت واحد مدفوع ثمنه ثلاث مرات. اشترِ التنوع عمدًا (صياغات مختلفة، ونماذج مختلفة، وشرائح سياق مختلفة) وقِس هل تتفوق المجموعة فعلًا على أفضل مصوّت منفرد في مجموعة التقييم لديك. وإن لم تتفوق، فأنت تدفع ثمن وهم الإجماع.

## ملاحظات التنفيذ

- **حدّ التزامن.** استخدم إشارة (semaphore) أو نمط [الحاجز المانع](../الحاجز-المانع/) حتى لا تتجاوز دفعة من المراجعات حدود معدل المزود.
- **حدّد وقت التوزيع.** أعطِ التوزيع كله [مهلة](../المهلة/) وقرر ماذا يعني القسم المفقود. لا تعامل أبدًا «لم ينتهِ» على أنه «لم يجد شيئًا».
- **هيكل المخرجات.** تحتاج الأصوات إجابات قابلة للمقارنة: وسومًا، أو درجات، أو اكتشافات بمفاتيح مستقرة. ويحتاج النص الحر خطوة توحيد قبل العد.
- **أزل التكرار بعناية.** قد يصف مراجعان الخلل نفسه بشكل مختلف. اعتمد على الموقع مفتاحًا أو استخدم عتبة تشابه بالتضمينات.
- **شغّل الحواجز الواقية بجانب الاستدعاء، لا داخله.** استدعاء فرز منفصل بالتوازي مع الاستجابة الرئيسية أسهل تقييمًا وأصعب إقناعًا بالتخلي عن عمله؛ انظر [الحواجز الواقية](../الحواجز-الواقية/).
- **ميّزه عن التحوّط.** [الطلبات المتحوّطة](../الطلبات-المتحوّطة/) ترسل أيضًا استدعاءات مكررة، لكنها تأخذ الاستجابة الأولى لتقليص زمن الاستجابة الطرفي. والتصويت ينتظرها كلها لتحسين الجودة.
- **قيّم المجموع.** تتبّع معدلات الاتفاق. الاتفاق الإجماعي المستمر يشير إلى أنك تستطيع حذف مصوّتين؛ والانقسامات المستمرة تشير إلى مطالبة غامضة.

## استخدامات معروفة

- يصف مقال Anthropic «Building effective agents» التقسيم للحواجز الواقية وللتقييمات المؤتمتة التي تختبر جوانب مختلفة من أداء النموذج، والتصويت لمراجعة ثغرات الكود واكتشاف المحتوى غير اللائق بالعتبات.
- يأخذ فك الترميز بالاتساق الذاتي (Wang وآخرون، 2022) عينات من عدة إجابات بسلسلة التفكير ويأخذ الأغلبية، فيحسّن الدقة في معايير الاستدلال الحسابي والمنطقي العام.
- يشغّل Mixture-of-Agents (Wang وآخرون، 2024) عدة نماذج بالتوازي ويجعل نموذجًا آخر يجمّع استجاباتها.
- توثّق إرشادات Microsoft لتنسيق الوكلاء التنسيق المتزامن، وتوثّق أطر عمل منها LangGraph وVercel AI SDK سير عمل متوازيًا لنماذج اللغة الكبيرة.

## أنماط ذات صلة

- [التوزيع والتجميع](../التوزيع-والتجميع/): نمط المراسلة الذي يطبّقه هذا النمط على استدعاءات النموذج.
- [التفرع والضم](../التفرع-والضم/): بنية التزامن الأساسية.
- [المجموعات التجميعية](../المجموعات-التجميعية/): تقنية تعلم الآلة الكلاسيكية لدمج عدة نماذج مدرّبة، التي يعكسها التصويت على مستوى المطالبة.
- [المنسّق والعمّال](../المنسّق-والعمّال/): عمّال متوازون يختار نموذجٌ مهامهم الفرعية وقت التشغيل.
- [تسلسل المطالبات](../تسلسل-المطالبات/): النظير التتابعي للخطوات المعتمدة على بعضها.
- [نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/): مجمِّع بديل يختار المرشحين أو يمنحهم درجات بدلًا من عد الأصوات.
- [الحواجز الواقية](../الحواجز-الواقية/): استخدام شائع للتقسيم، الفرز بالتوازي مع الاستدعاء الرئيسي.
- [الطلبات المتحوّطة](../الطلبات-المتحوّطة/): استدعاءات مكررة من أجل زمن الاستجابة لا الجودة.

## المراجع وقراءات إضافية

- Erik Schluntz وBarry Zhang، «Building effective agents»، Anthropic Engineering، ديسمبر 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic، مستودع claude-cookbooks على GitHub، مجلد «patterns/agents»، الذي يتضمن مثال توازٍ. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Xuezhi Wang وآخرون، «Self-Consistency Improves Chain of Thought Reasoning in Language Models»، ICLR 2023. <https://arxiv.org/abs/2203.11171>
- Junlin Wang وآخرون، «Mixture-of-Agents Enhances Large Language Model Capabilities»، 2024. <https://arxiv.org/abs/2406.04692>
- Yilun Du وآخرون، «Improving Factuality and Reasoning in Language Models through Multiagent Debate»، 2023. <https://arxiv.org/abs/2305.14325>
- Microsoft، «AI agent orchestration patterns»، Azure Architecture Center. يغطي التنسيق المتزامن. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. انظر «Scatter-Gather». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Wikipedia، «Ensemble learning». <https://en.wikipedia.org/wiki/Ensemble_learning>
