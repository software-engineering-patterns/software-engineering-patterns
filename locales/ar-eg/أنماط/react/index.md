---
title: ReAct
slug: react
category: ai-and-ml
kind: pattern
summary: اطلب من نموذج لغوي أن يتناوب بين كتابة خطوة استدلال قصيرة واتخاذ إجراء واحد، مع إعادة ملاحظة كل إجراء إليه قبل أن يستدل مجددًا.
aliases:
  - ReAct
  - الاستدلال والفعل
  - حلقة الفكرة والإجراء والملاحظة
  - Reason and Act
  - Thought-Action-Observation Loop
tags:
  - llm
  - agents
  - prompting
  - reasoning
related:
  - الوكيل-المستقل
  - استخدام-الأدوات
  - المطالبة-بسلسلة-التفكير
  - التأمل-الوكيل
  - الاسترجاع-الوكيلي
  - المخرجات-المهيكلة
---
# ReAct

## ملخص

ReAct (اختصار «Reasoning and Acting»، أي الاستدلال والفعل) نمط مطالبة ينتج فيه النموذج اللغوي أثرًا متشابكًا: *فكرة* (Thought) تستدل على الموقف، و*إجراء* (Action) يستدعي أداة، و*ملاحظة* (Observation) يملؤها كودك بالنتيجة الحقيقية للأداة. وتتكرر الدورة حتى يكتب النموذج إجابة نهائية. يخبر الاستدلال النموذجَ أي إجراء يتخذ بعد ذلك؛ وتبقي الملاحظات الاستدلالَ مرتكزًا على الحقائق بدلًا من ذاكرة النموذج.

## أسماء أخرى

الاستدلال والفعل (Reason and Act)، وحلقة الفكرة والإجراء والملاحظة (Thought-Action-Observation loop). وكثيرًا ما تسمي أطر العمل الوكيل المبني بهذه الطريقة «وكيل ReAct».

## الغرض

جعل استخدام النموذج للأدوات متعدد الخطوات أدق وأسهل فحصًا معًا، باشتراط أن يذكر لماذا يتخذ كل إجراء، وبترسيخ كل خطوة لاحقة في ملاحظة لم يكتبها هو.

## المشكلة

يكتب عميل إلى مساعد دعم متجر إلكتروني: «الطلب 1182 ما زال يقول شُحن. هل سيصل قبل رحلتي يوم الجمعة؟». تتطلب الإجابة ثلاث عمليات بحث تعتمد مدخلاتها على بعضها: سجل الطلب يعطي معرّف الشحنة، ومعرّف الشحنة يعطي آخر مسح لدى شركة الشحن والتاريخ الموعود، والتاريخ الموعود يجب مقارنته بتقويم عطلات شركة الشحن.

تفشل مقاربتان ساذجتان بطرق مفيدة. مع [المطالبة بسلسلة التفكير](../المطالبة-بسلسلة-التفكير/) وحدها، يستدل النموذج بطلاقة وثقة، ويخترع حالة تتبع، لأنه لا طريقة لديه للبحث عن أي شيء. ومع استدعاءات أدوات مجردة بلا استدلال، يطلق النموذج `track_shipment` برقم الطلب بدلًا من معرّف الشحنة، فيحصل على خطأ، ويجرب الاستدعاء نفسه مجددًا، لأن لا شيء في مخرجه يربط خطوة بالتالية. وحين يحصل على الإجابة الصحيحة، لا تستطيع أن تعرف من السجلات هل وصل إليها بخطوات سليمة أم بالحظ.

## السياق والقوى المؤثرة

- **الحقائق تعيش خارج النموذج.** حالة الطلبات، والمخزون، والأسعار تتغير كل دقيقة؛ وبيانات تدريب النموذج عمرها أشهر.
- **الخطوات اللاحقة تعتمد على النتائج السابقة.** لا تستطيع تخطيط كل الاستدعاءات مسبقًا.
- **الاستدلال يساعد التخطيط.** تختار النماذج إجراءات أفضل حين تكتب أولًا ما تعرفه وما زالت تحتاجه.
- **الاستدلال وحده ينجرف.** السلسلة الطويلة من الاستدلال غير المتحقق منه تراكم الأخطاء والاختلاقات.
- **يحتاج المشغلون تصحيح السلوك.** أثر استدعاءات الأدوات بلا «لماذا» صعب التشخيص.
- **الرموز تكلف مالًا.** كل فكرة مكتوبة مدفوع ثمنها، والآثار الطويلة تملأ نافذة السياق.

## الحل

ضع النموذج في حلقة ببروتوكول نصي ثابت. تصف مطالبة النظام الأدوات والصيغة، وعادةً تتضمن مثالًا أو اثنين محلولين ([المطالبة بأمثلة قليلة](../المطالبة-بأمثلة-قليلة/)):

```text
Thought: what I know, what I need next, and why
Action: tool_name[input]
Observation: (filled in by the runtime)
... repeat ...
Thought: I have enough to answer
Final Answer: the answer for the user
```

تستدعي بيئة التشغيل لديك النموذج مع *تسلسل توقف* (stop sequence) عند `Observation:` حتى لا يستطيع النموذج اختراع مخرج الأداة. وتحلل سطر `Action`، وتشغّل الأداة، وتلحق `Observation` الحقيقية، وتستدعي النموذج مجددًا. وحين يُصدر النموذج `Final Answer`، تنتهي الحلقة.

المشاركون:

- **النموذج**: يكتب الأفكار، ويختار الإجراءات، ويكتب الإجابة النهائية.
- **المطالبة والبروتوكول**: أوصاف الأدوات، وصيغة الأثر، والأمثلة.
- **المحلل**: يحوّل نص النموذج إلى اسم أداة ومدخل، ويرفض الأسطر المشوهة.
- **الأدوات**: الدوال التي تنتج الملاحظات.
- **بيئة التشغيل**: تشغّل الحلقة، وتفرض حد الخطوات، وتسجّل الأثر.

قدّم Yao وزملاؤه ReAct عام 2022 وأظهروا أن تشابك نوعي المخرج تفوّق على خطوط الأساس القائمة على الاستدلال فقط والفعل فقط في مهام الإجابة عن الأسئلة والتحقق من الحقائق التي تتطلب البحث، وفي بيئات الألعاب النصية التفاعلية والتسوق عبر الويب. والملاحظة الحاسمة أن النصفين يصلحان نقاط ضعف بعضهما: الإجراءات تزوّد الاستدلال بالحقائق، والاستدلال يزوّد الإجراءات بالاتجاه.

اليوم تملك معظم واجهات النماذج البرمجية استدعاء أدوات أصيلًا (انظر [استخدام الأدوات](../استخدام-الأدوات/))، فنادرًا ما تحتاج تحليل أسطر `Action:` يدويًا. وتبقى فكرة ReAct سليمة: تطلب من النموذج شرح خطوته التالية قبل كل استدعاء أداة أو بجانبه، أو تستخدم نموذجًا ينتج استدلالًا مرئيًا بين استدعاءات الأدوات، وتعيد النتائج الحقيقية بعد كلٍّ منها. وما زال البروتوكول النصي أدناه مفيدًا حين يفتقد نموذج استدعاء الأدوات، ويجعل الآلية سهلة الرؤية.

## البنية

```mermaid
sequenceDiagram
    participant R as Runtime
    participant M as Model
    participant T as Tool
    R->>M: prompt + trace so far (stop at "Observation:")
    M-->>R: Thought + Action
    R->>R: parse action
    R->>T: call tool with input
    T-->>R: result
    R->>R: append "Observation: result" to trace
    R->>M: prompt + longer trace
    M-->>R: Thought + Final Answer
```

كل رحلة ذهاب وإياب تضيف فكرة واحدة، وإجراءً واحدًا، وملاحظة واحدة إلى الأثر. ولا يكتب النموذج إلا الأفكار والإجراءات؛ ولا تكتب بيئة التشغيل إلا الملاحظات. وهذا الفصل هو ما يبقي الاستدلال صادقًا.

## مثال

حلقة ReAct ببروتوكول نصي لحالة الدعم. تقوم دالة `complete` مقام أي واجهة برمجية لإكمال النص تقبل تسلسلات التوقف.

```typescript
interface CompletionModel {
  complete(prompt: string, options: { stop: string[]; maxTokens: number }): Promise<string>;
}

interface ReactTool {
  name: string;
  description: string;
  run(input: string): Promise<string>;
}

type ReactResult =
  | { ok: true; answer: string; trace: string }
  | { ok: false; reason: string; trace: string };

const ACTION = /^Action:\s*([a-z_]+)\[(.*)\]\s*$/m;
const FINAL = /^Final Answer:\s*([\s\S]+)$/m;

export async function runReact(
  model: CompletionModel,
  tools: ReactTool[],
  question: string,
  maxSteps = 8,
): Promise<ReactResult> {
  const toolList = tools.map((t) => `- ${t.name}[input]: ${t.description}`).join("\n");
  const header = [
    "Answer the customer's question using the tools below. Use this exact format:",
    "Thought: your reasoning about what to do next",
    "Action: tool_name[input]",
    "Observation: the tool result (provided to you)",
    "Repeat Thought/Action/Observation as needed, then finish with:",
    "Thought: I can answer now",
    "Final Answer: the reply to the customer",
    "Never write an Observation yourself. If a tool returns an error, reason about why.",
    "",
    "Tools:",
    toolList,
    "",
    `Question: ${question}`,
  ].join("\n");

  let trace = "";
  for (let step = 0; step < maxSteps; step++) {
    const output = await model.complete(`${header}\n${trace}Thought:`, {
      stop: ["\nObservation:"],
      maxTokens: 400,
    });
    trace += `Thought:${output}\n`;

    const final = FINAL.exec(output);
    if (final) return { ok: true, answer: final[1].trim(), trace };

    const action = ACTION.exec(output);
    if (!action) {
      trace += "Observation: Invalid format. Write exactly one Action line or a Final Answer.\n";
      continue;
    }
    const [, name, input] = action;
    const tool = tools.find((t) => t.name === name);
    const observation = tool
      ? await tool.run(input.trim()).catch((e: unknown) => `Error: ${e instanceof Error ? e.message : String(e)}`)
      : `Error: unknown tool "${name}". Available: ${tools.map((t) => t.name).join(", ")}`;
    trace += `Observation: ${observation.slice(0, 2_000)}\n`;
  }
  return { ok: false, reason: `no answer after ${maxSteps} steps`, trace };
}
```

تغلّف الأدوات خدمات حقيقية وتعيد سلاسل قصيرة مقروءة، لأن الملاحظات يقرؤها نموذج، لا محلل JSON:

```typescript
declare const model: CompletionModel;
declare const orders: { get(id: string): Promise<{ status: string; shipmentId: string | null } | null> };
declare const carrier: {
  track(shipmentId: string): Promise<{ lastScan: string; location: string; promisedDate: string }>;
  isServiceDay(isoDate: string): Promise<boolean>;
};

const tools: ReactTool[] = [
  {
    name: "get_order",
    description: "Look up an order by order number. Returns status and shipment id.",
    async run(orderId) {
      const order = await orders.get(orderId);
      return order ? `status=${order.status}, shipment_id=${order.shipmentId ?? "none"}` : "Error: no such order";
    },
  },
  {
    name: "track_shipment",
    description: "Track a shipment by shipment id (not order number). Returns last scan and promised date.",
    async run(shipmentId) {
      const t = await carrier.track(shipmentId);
      return `last_scan=${t.lastScan} at ${t.location}, promised_date=${t.promisedDate}`;
    },
  },
  {
    name: "is_service_day",
    description: "Check whether the carrier delivers on a date (YYYY-MM-DD).",
    run: async (date) => ((await carrier.isServiceDay(date)) ? "yes" : "no, carrier holiday"),
  },
];

const result = await runReact(model, tools, "Order 1182 still says shipped. Will it arrive before Friday 2026-12-18?");
if (result.ok) console.log(result.answer);
else console.error(result.reason, result.trace);
```

يُقرأ الأثر النموذجي هكذا: فكرة أنه يحتاج معرّف الشحنة أولًا، و`get_order[1182]`، وملاحظة بـ`shipment_id=SHP-77310`، وفكرة أنه يستطيع الآن تتبعها، و`track_shipment[SHP-77310]`، وملاحظة بتاريخ موعود 2026-12-17، وفكرة لتأكيد أن يوم 17 يوم خدمة، واستدعاء آخر، وإجابة نهائية. وحين يسوء شيء، تخبرك أسطر الفكرة بالضبط أين انحرف فهم النموذج عن الواقع.

## متى تستخدمه

- تتطلب الإجابة عن سؤال عدة عمليات بحث معتمدة على بعضها، مثل الأسئلة متعددة القفزات على قاعدة معرفة أو سلسلة استدعاءات واجهات برمجية.
- تريد سجلًا قابلًا للفحص لسبب إجراء كل استدعاء أداة، للتصحيح، أو التقييم، أو التدقيق.
- يميل النموذج إلى إساءة استخدام الأدوات حين يستدعيها بلا شرح، مثل تمرير المعرّف الخاطئ.
- تعمل مع نموذج أو واجهة برمجية بلا استدعاء أدوات أصيل وتحتاج بروتوكولًا بسيطًا قابلًا للنقل.
- تبني [وكيلًا مستقلًا](../الوكيل-المستقل/) وتريد افتراضيًا مدروسًا جيدًا لحلقته الداخلية.

## متى لا تستخدمه

- استدعاء أداة واحد أو استرجاع واحد يجيب عن السؤال. فالأفكار الإضافية لا تضيف إلا زمن استجابة ورموزًا.
- تسلسل الاستدعاءات ثابت. اكتب التسلسل في الكود ([تسلسل المطالبات](../تسلسل-المطالبات/)) واستخدم النموذج حيث يُحتاج الحكم فقط.
- لا حاجة إلى حقائق خارجية والمهمة استدلال خالص. [المطالبة بسلسلة التفكير](../المطالبة-بسلسلة-التفكير/) كافية.
- تحتاج مخرجًا صارمًا متحققًا منه آليًا في كل خطوة. استدعاء الأدوات الأصيل بالمخططات ([المخرجات المهيكلة](../المخرجات-المهيكلة/)) أمتن من تحليل النص الحر.
- زمن الاستجابة حرج، كما في الإكمال التلقائي أو تبادل الأدوار الصوتي، وكل رحلة إضافية إلى النموذج تضر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يرسّخ الاستدلال في ملاحظات حقيقية، فيقلل الحقائق المختلقة | استدعاءات نموذج ورموز أكثر من الإجابة المباشرة |
| تجعل الأفكار كل إجراء قابلًا للشرح والتصحيح | الأفكار المكتوبة قصة معقولة، لا رواية مضمونة لكيفية قرار النموذج |
| يتعافى من أخطاء الأدوات بالاستدلال عليها | تحليل النص هش؛ والإجراءات المشوهة تحتاج معالجة |
| بسيط، وقابل للنقل، ومستقل عن النموذج | ينمو الأثر مع كل خطوة وقد يزاحم نافذة السياق |
| مدروس جيدًا، بخطوط أساس منشورة | قد يدور النموذج، مكررًا الإجراء نفسه بالمدخل نفسه |

التوتر المحوري بين التفكير والفعل. الاستدلال الأكثر في كل خطوة يميل إلى إنتاج إجراءات أحسن اختيارًا وآثار أوضح قراءة، لكنه يكلف رموزًا وزمن استجابة؛ والاستدلال الأقل أرخص لكنه يجعل النموذج يتصرف باندفاع. أبقِ الأفكار قصيرة وهادفة (ما المعروف، وما المطلوب، وأي أداة)، ودع الملاحظات تحمل العبء الثقيل. وإن وجدت النموذج يستدل مطولًا دون أن يتصرف، فالأدوات على الأرجح ضعيفة جدًا أو موصوفة بشكل سيئ.

## ملاحظات التنفيذ

- **توقف دائمًا عند `Observation:`.** بدون تسلسل التوقف، تكتب النماذج بسرور ملاحظاتها بنفسها، وهو ما يُبطل النمط كله.
- **اجعل الملاحظات قصيرة ومقروءة.** اقتطع النتائج الطويلة ولخّص القوائم. فكتلة JSON بحجم 40 كيلوبايت ملاحظةً تهدر السياق وتربك النموذج.
- **حوّل الأخطاء إلى ملاحظات بتلميحات.** «خطأ: track_shipment تتوقع معرّف شحنة مثل SHP-12345، لا رقم طلب» تعلّم النموذج في خطوة واحدة.
- **اكتشف الحلقات.** إن تكرر الإجراء نفسه والمدخل نفسه، أدرج ملاحظة تقول ذلك، أو توقف.
- **فضّل استدعاء الأدوات الأصيل في الكود الجديد.** احتفظ بانضباط ReAct (استدل، وتصرف، ولاحظ) لكن دع الواجهة البرمجية تعالج الصياغة. واطلب من النموذج ذكر استدلاله في كتلة نصية قبل استدعاءات الأدوات.
- **لا تعامل الأفكار على أنها حقيقة أرضية.** تُظهر الأبحاث على أمانة سلسلة التفكير أن الاستدلال المكتوب قد يختلف عما يقود المخرج فعلًا. استخدم الأفكار للتصحيح والتوجيه، واحكم على الوكيل بالنتائج.
- **قيّم الآثار كما تقيّم الإجابات.** عدّ الخطوات، والإجراءات غير الصالحة، والاستدعاءات المكررة لكل مهمة. فارتفاع عدد الخطوات بعد تغيير مطالبة إنذار مبكر.

## استخدامات معروفة

- قيّمت الورقة الأصلية ReAct على HotpotQA وFEVER (بأداة بحث في Wikipedia)، وALFWorld، وWebShop.
- توفر LangChain وLangGraph منشئات وكلاء على طراز ReAct، وتشحن LlamaIndex `ReActAgent`.
- تتبع معظم وكلاء البرمجة والبحث دورة الاستدلال والفعل والملاحظة نفسها باستخدام استدعاءات أدوات أصيلة بدلًا من النص المحلل.

## أنماط ذات صلة

- [الوكيل المستقل](../الوكيل-المستقل/): النمط الأوسع لحلقة يقودها النموذج؛ وReAct أشيع طريقة لهيكلة كل دور.
- [استخدام الأدوات](../استخدام-الأدوات/): نصف الفعل في ReAct؛ واستدعاء الأدوات الأصيل يحل محل البروتوكول النصي.
- [المطالبة بسلسلة التفكير](../المطالبة-بسلسلة-التفكير/): نصف الاستدلال وحده، بلا إجراءات أو ملاحظات.
- [التأمل](../التأمل-الوكيل/): يضيف نقدًا بعد محاولة كاملة، حيث يستدل ReAct قبل كل خطوة.
- [الاسترجاع الوكيلي](../الاسترجاع-الوكيلي/): ReAct مطبقًا على البحث، حيث الإجراءات استعلامات.
- [المخرجات المهيكلة](../المخرجات-المهيكلة/): بديل أمتن لتحليل أسطر الإجراءات النصية الحرة.

## المراجع وقراءات إضافية

- Shunyu Yao وJeffrey Zhao وDian Yu وNan Du وIzhak Shafran وKarthik Narasimhan وYuan Cao، «ReAct: Synergizing Reasoning and Acting in Language Models»، ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Jason Wei وزملاؤه، «Chain-of-Thought Prompting Elicits Reasoning in Large Language Models»، NeurIPS 2022. <https://arxiv.org/abs/2201.11903>
- Ofir Press وزملاؤه، «Measuring and Narrowing the Compositionality Gap in Language Models»، Findings of EMNLP 2023. يقدّم مطالبة Self-Ask ذات الصلة. <https://arxiv.org/abs/2210.03350>
- Erik Schluntz وBarry Zhang، «Building effective agents»، Anthropic، 2024. <https://www.anthropic.com/research/building-effective-agents>
- Noah Shinn وزملاؤه، «Reflexion: Language Agents with Verbal Reinforcement Learning»، NeurIPS 2023. يبني على ReAct بخطوة تأمل. <https://arxiv.org/abs/2303.11366>
- Lilian Weng، «LLM Powered Autonomous Agents»، 2023. <https://lilianweng.github.io/posts/2023-06-23-agent/>
- Wikipedia، «Prompt engineering». <https://en.wikipedia.org/wiki/Prompt_engineering>
