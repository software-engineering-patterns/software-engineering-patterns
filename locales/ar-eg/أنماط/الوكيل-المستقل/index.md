---
title: الوكيل المستقل
slug: الوكيل-المستقل
category: ai-and-ml
kind: pattern
summary: دع نموذجًا لغويًا يقرر خطوته التالية بنفسه في حلقة، مستدعيًا الأدوات وقارئًا نتائجها، حتى يحكم بأن الهدف تحقق أو تنفد الميزانية.
aliases:
  - الوكيل المستقل
  - وكيل الذكاء الاصطناعي
  - وكيل نموذج اللغة الكبير
  - حلقة الوكيل
  - Autonomous Agent
  - AI Agent
  - LLM Agent
  - Agent Loop
tags:
  - llm
  - agents
  - tool-use
  - planning
related:
  - react
  - استخدام-الأدوات
  - نموذج-اللغة-الكبير-المعزَّز
  - المنسّق-والعمّال
  - تسلسل-المطالبات
  - الإنسان-في-الحلقة
  - الحواجز-الواقية
  - ذاكرة-الوكيل
---
# الوكيل المستقل

## ملخص

الوكيل المستقل [نموذج لغة كبير](https://en.wikipedia.org/wiki/Large_language_model) (LLM) يعمل في حلقة: ينظر إلى هدف وكل ما حدث حتى الآن، ويختار إجراءً (عادةً استدعاء أداة)، ويرى النتيجة، ويكرر حتى يقرر أن العمل انتهى. ويوفر كودك الأدوات، والميزانية، وقواعد التوقف؛ ويوفر النموذج تدفق التحكم. استخدمه حين لا تستطيع كتابة تسلسل الخطوات مسبقًا، وحينها فقط.

## أسماء أخرى

وكيل الذكاء الاصطناعي (AI agent)، ووكيل نموذج اللغة الكبير (LLM agent)، وحلقة الوكيل (agent loop). ويرسم مقال Anthropic «Building effective agents» الخط الذي تعتمد عليه هذه الصفحة: في *سير العمل*، يقرر كودك المسار عبر استدعاءات نموذج اللغة الكبير؛ وفي *الوكيل*، يقرر النموذج.

## الغرض

تسليم المهام المفتوحة النهاية متعددة الخطوات إلى نموذج يستطيع اختيار مساره، بينما يحتفظ كودك بحدود صارمة على ما يجوز له لمسه، وكم يجوز له العمل، ومتى يجب أن يتدخل إنسان.

## المشكلة

افترض أنك تدير نظام إدارة مستودعات وأن جرد المخزون الليلي يختلف مع الدفتر لحفنة من وحدات حفظ المخزون (SKU). يحقق محلل عمليات في كلٍّ منها يدويًا. بالنسبة لـ`WID-4410` كان السبب مرتجعًا استُلم ولم يُعد إلى المخزون قط. وبالنسبة لـ`BOLT-220` كان خلطًا في وحدة القياس بين الصناديق والقطع في أمر شراء. وبالنسبة لـ`CAB-9` كان نقلًا بين مستودعين شُحن ولم يصل قط. واستخدم كل تحقيق مجموعة مختلفة من الاستعلامات بترتيب مختلف، ولم يعرف المحلل ما ينظر إليه بعد ذلك إلا بعد رؤية الإجابة السابقة.

تستطيع محاولة ترميز هذا خط أنابيب ثابتًا: استعلم عن الاستلامات، ثم التحويلات، ثم التسويات، ثم لخّص. فيعالج الحالات التي توقعتها ويفشل في البقية، وكل نمط فشل جديد يعني فرعًا آخر. وتستطيع أيضًا إعطاء نموذج كل البيانات دفعة واحدة، لكن السجلات ذات الصلة موزعة عبر ستة أنظمة وملايين الصفوف. ولا تلتقط أي من المقاربتين ما يفعله المحلل فعلًا: يكوّن فرضية، ويبحث عن شيء، ويراجع، ويبحث عن شيء آخر، ويتوقف حين تتسق القصة.

## السياق والقوى المؤثرة

- **المسار مجهول مسبقًا.** عدد الخطوات وترتيبها يعتمدان على ما تكشفه كل خطوة.
- **النماذج جيدة في اختيار الخطوة التالية وسيئة في الموثوقية.** يستطيع النموذج اختيار استعلام معقول من موقف فوضوي، لكنه أيضًا يسيء قراءة النتائج، ويكرر نفسه، ويخترع حقائق أحيانًا ([هلوسة](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence))).
- **الأخطاء تتراكم.** احتمال 95 بالمئة لخطوة صحيحة يصبح تقريبًا احتمال 60 بالمئة لعشر خطوات صحيحة متتالية.
- **كل خطوة تكلف مالًا ووقتًا.** الحلقات الطويلة تحرق الرموز والزمن الفعلي، والحلقة غير المحدودة قد تحرقهما إلى الأبد.
- **قد يكون للإجراءات آثار جانبية.** قراءة دفتر غير ضارة؛ وترحيل تسوية ليس كذلك.
- **تحتاج أن تشرح ما حدث.** سيسأل المدققون ومهندسو المناوبة لماذا فعل الوكيل ما فعل.

## الحل

أعطِ النموذج هدفًا، ومجموعة أدوات، ونصًا متراكمًا (transcript)، ثم شغّل حلقة يملكها كودك:

1. أرسل مطالبة النظام، وتعريفات الأدوات، والنص المتراكم إلى النموذج.
2. إن طلب النموذج استدعاءات أدوات، افحص كلًّا منها مقابل السياسة، ونفّذ المسموح منها، وألحق النتائج بالنص المتراكم، ودُر مجددًا.
3. إن أجاب النموذج دون استدعاء أداة، فعامل ذلك ادعاءه بأن المهمة اكتملت، وتحقق من الإجابة، وتوقف.
4. توقف على أي حال حين تنفد ميزانية (الخطوات، أو الرموز، أو الوقت، أو المال)، وأبلغ أن المهمة لم تكتمل.

المشاركون:

- **النموذج**: يختار الإجراء التالي من الهدف والنص المتراكم. ولا يلمس العالم الخارجي مباشرة أبدًا.
- **الأدوات**: دوال ذات أنواع يجوز للنموذج طلبها، لكلٍّ منها اسم، ووصف، ومخطط مدخلات (انظر [استخدام الأدوات](../استخدام-الأدوات/)).
- **بيئة تشغيل الوكيل (الحزام)**: الحلقة. تستدعي النموذج، وترسل الأدوات، وتفرض الميزانيات، وتسجّل النص المتراكم، وتقرر متى تتوقف.
- **السياسة**: قواعد تسمح بكل إجراء مطلوب، أو ترفضه، أو تصعّده. وكثيرًا ما تتطلب الإجراءات ذات الآثار الجانبية موافقة [الإنسان في الحلقة](../الإنسان-في-الحلقة/).
- **البيئة**: الأنظمة الحقيقية خلف الأدوات، التي تمثل استجاباتها الحقيقة الأرضية الوحيدة للوكيل.
- **الذاكرة**: النص المتراكم، إضافة إلى أي شيء محفوظ بين التشغيلات (انظر [ذاكرة الوكيل](../ذاكرة-الوكيل/)).

هذه حلقة [الوكيل الذكي](https://en.wikipedia.org/wiki/Intelligent_agent) الكلاسيكية من الإدراك، والقرار، والفعل، مع نموذج لغة كبير دالةً للقرار. والفرق عن معماريات الوكلاء الأقدم أن السياسة نموذج عام الغرض تقوده اللغة الطبيعية بدلًا من مخطِّط مبني يدويًا.

## البنية

```mermaid
flowchart TD
    Goal[Goal and system prompt] --> Model
    Model -->|tool calls| Policy{Policy check}
    Policy -->|allowed| Tools[Execute tools]
    Policy -->|needs approval| Human[Human approval]
    Human -->|approved| Tools
    Human -->|denied| Transcript
    Policy -->|denied| Transcript
    Tools --> Transcript[Append results to transcript]
    Transcript --> Budget{Budget left?}
    Budget -->|yes| Model
    Budget -->|no| Stop[Stop: report unfinished]
    Model -->|final answer| Done[Validate and return]
```

ترسل بيئة التشغيل النص المتراكم إلى النموذج. فإما يطلب النموذج إجراءات أو يعلن أنه انتهى. وتمر الإجراءات المطلوبة عبر بوابة سياسة: بعضها يعمل فورًا، وبعضها ينتظر شخصًا، وبعضها يُرفض، مع كتابة الرفض في النص المتراكم حتى يستطيع النموذج التكيف. ويفحص كل تكرار الميزانية قبل استدعاء النموذج مجددًا. والمخرجان الوحيدان إجابة نهائية أو ميزانية منفدة، فالحلقة تنتهي دائمًا.

## مثال

يحقق المثال في تباين مخزون. تعمل أدوات القراءة فقط بحرية؛ وتتطلب أداة الكتابة الوحيدة موافقة. وعميل النموذج واجهة صغيرة محايدة تجاه المزود؛ وتناسب خلفها أي حزمة تطوير برمجيات لمزود تدعم استدعاء الأدوات.

```typescript
type JsonSchema = Record<string, unknown>;

type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; toolUseId: string; content: string; isError?: boolean };

interface Message { role: "user" | "assistant"; content: Block[] }

interface ModelResponse {
  content: Block[];
  stopReason: "end_turn" | "tool_use" | "max_tokens";
  usage: { inputTokens: number; outputTokens: number };
}

interface ChatModel {
  complete(request: {
    system: string;
    messages: Message[];
    tools: { name: string; description: string; inputSchema: JsonSchema }[];
    maxTokens: number;
  }): Promise<ModelResponse>;
}

interface Tool {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  sideEffects: "none" | "write";
  run(input: Record<string, unknown>): Promise<unknown>;
}

interface Budget { maxSteps: number; maxTokens: number; deadline: number }

type AgentOutcome =
  | { status: "done"; answer: string; steps: number }
  | { status: "unfinished"; reason: string; steps: number; transcript: Message[] };

export class Agent {
  constructor(
    private readonly model: ChatModel,
    private readonly tools: Tool[],
    private readonly approve: (tool: Tool, input: Record<string, unknown>) => Promise<boolean>,
    private readonly system: string,
  ) {}

  async run(goal: string, budget: Budget): Promise<AgentOutcome> {
    const messages: Message[] = [{ role: "user", content: [{ type: "text", text: goal }] }];
    let tokens = 0;

    for (let step = 1; step <= budget.maxSteps; step++) {
      if (Date.now() > budget.deadline) return this.unfinished("deadline passed", step - 1, messages);
      if (tokens > budget.maxTokens) return this.unfinished("token budget spent", step - 1, messages);

      const response = await this.model.complete({
        system: this.system,
        messages,
        tools: this.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
        maxTokens: 2_000,
      });
      tokens += response.usage.inputTokens + response.usage.outputTokens;
      messages.push({ role: "assistant", content: response.content });

      const calls = response.content.filter((b): b is Extract<Block, { type: "tool_use" }> => b.type === "tool_use");
      if (calls.length === 0) {
        const answer = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
        return { status: "done", answer, steps: step };
      }

      const results: Block[] = [];
      for (const call of calls) results.push(await this.dispatch(call));
      messages.push({ role: "user", content: results });
    }
    return this.unfinished("step budget spent", budget.maxSteps, messages);
  }

  private async dispatch(call: { id: string; name: string; input: Record<string, unknown> }): Promise<Block> {
    const tool = this.tools.find((t) => t.name === call.name);
    const result = (content: string, isError = false): Block =>
      ({ type: "tool_result", toolUseId: call.id, content, isError });

    if (!tool) return result(`Unknown tool "${call.name}".`, true);
    if (tool.sideEffects === "write" && !(await this.approve(tool, call.input))) {
      return result("A human reviewer declined this action. Propose an alternative or finish.", true);
    }
    try {
      return result(JSON.stringify(await tool.run(call.input)));
    } catch (error) {
      // Errors go back to the model as observations, not up the stack.
      return result(`Tool failed: ${error instanceof Error ? error.message : String(error)}`, true);
    }
  }

  private unfinished(reason: string, steps: number, transcript: Message[]): AgentOutcome {
    return { status: "unfinished", reason, steps, transcript };
  }
}
```

توصيله لحالة المستودع:

```typescript
declare const model: ChatModel;
declare const ledger: {
  movements(sku: string, sinceIso: string): Promise<unknown[]>;
  postAdjustment(sku: string, quantity: number, reason: string): Promise<{ adjustmentId: string }>;
};
declare const receiving: { returnsAwaitingRestock(sku: string): Promise<unknown[]> };
declare const transfers: { inTransit(sku: string): Promise<unknown[]> };
declare function askOperationsLead(summary: string): Promise<boolean>;

const skuInput = { type: "object", properties: { sku: { type: "string" } }, required: ["sku"] };

const tools: Tool[] = [
  {
    name: "ledger_movements",
    description: "List ledger movements for a SKU in the last 30 days, newest first.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => ledger.movements(String(sku), new Date(Date.now() - 30 * 86_400_000).toISOString()),
  },
  {
    name: "returns_awaiting_restock",
    description: "List customer returns received at the dock but not yet put back on shelves.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => receiving.returnsAwaitingRestock(String(sku)),
  },
  {
    name: "transfers_in_transit",
    description: "List inter-warehouse transfers for a SKU that shipped but have not been received.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => transfers.inTransit(String(sku)),
  },
  {
    name: "post_adjustment",
    description: "Post a stock adjustment to the ledger. Requires human approval. Use only when the cause is proven.",
    inputSchema: {
      type: "object",
      properties: { sku: { type: "string" }, quantity: { type: "integer" }, reason: { type: "string" } },
      required: ["sku", "quantity", "reason"],
    },
    sideEffects: "write",
    run: ({ sku, quantity, reason }) => ledger.postAdjustment(String(sku), Number(quantity), String(reason)),
  },
];

const agent = new Agent(
  model,
  tools,
  (tool, input) => askOperationsLead(`${tool.name} ${JSON.stringify(input)}`),
  "You investigate inventory discrepancies. Gather evidence with the tools before concluding. " +
    "Finish with: cause, evidence (record ids), and recommended fix. Say 'unknown' rather than guess.",
);

const outcome = await agent.run(
  "Physical count for WID-4410 at warehouse DAL-1 is 118; the ledger says 124. Find out why.",
  { maxSteps: 12, maxTokens: 150_000, deadline: Date.now() + 5 * 60_000 },
);
console.log(outcome.status === "done" ? outcome.answer : `Escalating: ${outcome.reason}`);
```

ثلاثة خيارات تحمل معظم الأمان. تصبح أخطاء الأدوات ملاحظات، فيستطيع النموذج التعافي بدلًا من إسقاط التشغيل. وأداة الكتابة يحرسها شخص، فالاستنتاج الخاطئ يكلف طلبًا مرفوضًا لا دفترًا تالفًا. وكل مسار خروج صريح: تجاوز الميزانية يعيد النص المتراكم ليلتقطه إنسان.

## متى تستخدمه

- المهمة مفتوحة النهاية وعدد الخطوات أو ترتيبها يعتمد على النتائج الوسيطة، كما في التصحيح، أو التحقيق، أو البحث، أو تغييرات الكود متعددة الملفات.
- يؤدي شخص المهمة حاليًا بالبحث المتكرر عن شيء وتقرير ما ينظر إليه بعد ذلك.
- تستطيع إعطاء الوكيل بيئة تبلّغ عن الحقيقة الأرضية بعد كل إجراء: نتائج الاختبارات، أو نتائج الاستعلامات، أو أخطاء المترجم.
- الأخطاء رخيصة الاكتشاف والعكس، أو يمكن حراسة الإجراءات الخطرة خلف موافقة.
- قيمة المهمة المكتملة تبرر كلفة وزمن استجابة أعلى عدة مرات من استدعاء نموذج واحد.

## متى لا تستخدمه

- الخطوات معروفة مسبقًا. استخدم [تسلسل المطالبات](../تسلسل-المطالبات/) أو كودًا عاديًا باستدعاءات نموذج لغة كبير في نقاط ثابتة؛ فهو أرخص، وأسرع، وأسهل اختبارًا.
- تتفكك المهمة إلى مهام فرعية معروفة يمكن تشغيلها بالتوازي. [المنسّق والعمّال](../المنسّق-والعمّال/) أو [التقسيم والتصويت](../التقسيم-والتصويت/) يعطيك التوازي بقدر أقل من عدم القابلية للتنبؤ.
- استدعاء واحد بمطالبة جيدة وسياق مسترجع يحلها. ابدأ بـ[نموذج اللغة الكبير المعزَّز](../نموذج-اللغة-الكبير-المعزَّز/).
- الإجراءات لا رجعة فيها وعالية المخاطر، ولا تستطيع وضع بوابة بشرية أمامها.
- تحتاج حدودًا صارمة لزمن الاستجابة أو كلفة قابلة للتنبؤ لكل طلب.
- لا طريقة لديك لتقييم النجاح. فالوكيل الذي لا تستطيع قياسه وكيل لا تستطيع تحسينه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعالج مهامًا لا يمكن كتابة مسارها مسبقًا | السلوك غير حتمي وأصعب اختبارًا من الكود |
| حلقة عامة واحدة تحل محل خطوط أنابيب كثيرة للحالات الخاصة | تتفاوت الكلفة وزمن الاستجابة كثيرًا وتنموان مع صعوبة المهمة |
| يتعافى من الأخطاء بقراءتها وتجربة شيء آخر | تتراكم الأخطاء عبر التشغيلات الطويلة؛ وقد يتيه الوكيل أو يدور |
| يتحسن مع تحسن النماذج، كثيرًا دون تغيير في الكود | سطح هجوم أكبر: [حقن المطالبات](https://en.wikipedia.org/wiki/Prompt_injection) عبر نتائج الأدوات قد يوجّه الإجراءات |
| النص المتراكم أثر تدقيق طبيعي للاستدلال والإجراءات | النصوص المتراكمة الطويلة ترهق نافذة السياق وتحتاج إدارة |

التوتر المحوري بين الاستقلالية والتحكم. كل قرار تسلمه للنموذج يزيل كودًا كنت ستكتبه، ويزيل أيضًا مكانًا كنت تستطيع فيه ضمان السلوك. واحسمه بمنح الاستقلالية حيث تعطي البيئة تغذية راجعة سريعة جديرة بالثقة وتكون الأخطاء قابلة للعكس، وبالاحتفاظ بالتحكم (الخطوات الثابتة، وبوابات الموافقة، والأدوات الضيقة) في كل مكان آخر. ومعظم أنظمة الإنتاج التي تعمل جيدًا سير عمل في أغلبها مع حلقة وكيل في المكان الوحيد الذي يحتاجها حقًا.

## ملاحظات التنفيذ

- **ضع ميزانية لكل شيء.** الخطوات، والرموز، والزمن الفعلي، والمال. فالوكيل الجامح نسخة الذكاء الاصطناعي من الحلقة اللانهائية، ويحاسبك عن كل تكرار.
- **صمم الأدوات للنموذج، لا لواجهتك البرمجية.** أدوات أقل وأعلى مستوى بأوصاف واضحة ورسائل خطأ مفيدة تتفوق على غلاف رقيق فوق كل نقطة نهاية. انظر [استخدام الأدوات](../استخدام-الأدوات/).
- **أعد الأخطاء ملاحظات.** النموذج الذي يرى «SKU غير موجود؛ هل تقصد WID-4401؟» يستطيع التعافي. والاستثناء الذي يُجهض التشغيل لا يستطيع.
- **احرس الآثار الجانبية.** صنّف كل أداة على أنها للقراءة فقط أو ذات آثار جانبية. وطبّق [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/) على بيانات الاعتماد، وشغّل الكود في [صندوق الرمل](../صندوق-الرمل/)، ووجّه الإجراءات التي لا رجعة فيها عبر موافقة [الإنسان في الحلقة](../الإنسان-في-الحلقة/).
- **عامل مخرج الأدوات مدخلًا غير موثوق.** قد تحتوي صفحة ويب أو بريد يقرؤه الوكيل على تعليمات. أبقِ [الحواجز الواقية](../الحواجز-الواقية/) خارج النموذج، حيث لا يستطيع النص إقناعها بالتخلي عن عملها.
- **أدر نافذة السياق.** لخّص نتائج الأدوات القديمة أو أسقطها في التشغيلات الطويلة (انظر [إدارة نافذة السياق](../إدارة-نافذة-السياق/)).
- **سجّل النص المتراكم كاملًا.** خزّن كل مطالبة، واستدعاء أداة، ونتيجة مع معرّف تشغيل. واصطلاحات [التتبع الموزع](../التتبع-الموزع/) تعمل جيدًا؛ وستحتاجها للتقييم ولمراجعة الحوادث.
- **قيّم على مهام حقيقية.** ابنِ مجموعة مهام تمثيلية بنتائج معروفة وتتبع معدل النجاح، والخطوات، والكلفة لكل مهمة عبر تغييرات النموذج والمطالبة. ويساعد [نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/) حين لا تكون النتائج قابلة للفحص آليًا.
- **اجعل شرط التوقف قابلًا للفحص.** «انتهى حين تنجح الاختبارات» أفضل بكثير من «انتهى حين تظن أنه انتهى». واجمعه مع خطوة [التأمل](../التأمل-الوكيل/) أو [المقيِّم والمحسِّن](../المقيِّم-والمحسِّن/) حين تلتقط نظرة ثانية أخطاء حقيقية.

## استخدامات معروفة

- تشغّل وكلاء البرمجة مثل Claude Code، ووضع الوكيل في GitHub Copilot، ونظام البحث SWE-agent هذه الحلقة على أدوات الملفات، والصدفة، والاختبارات.
- تشغّل منتجات «deep research» من OpenAI وGoogle حلقات بحث وقراءة طويلة لإنتاج تقارير موثقة بالاستشهادات.
- تشحن أطر عمل الوكلاء، ومنها LangGraph، وLlamaIndex، وOpenAI Agents SDK، وClaude Agent SDK، هذه الحلقة تجريدًا جوهريًا لها.
- روّجت تجارب مفتوحة المصدر مبكرة مثل AutoGPT وBabyAGI للحلقات المستقلة كليًا في 2023 وأظهرت أيضًا مدى سهولة تيه الوكلاء بلا ميزانية.

## أنماط ذات صلة

- [ReAct](../react/): صيغة مطالبة محددة لحلقة الوكيل تشابك الاستدلال المكتوب مع الإجراءات.
- [استخدام الأدوات](../استخدام-الأدوات/): الآلية التي يتصرف بها الوكيل؛ والوكيل استخدام أدوات في حلقة يختار فيها النموذج متى يتوقف.
- [نموذج اللغة الكبير المعزَّز](../نموذج-اللغة-الكبير-المعزَّز/): لبنة البناء، نموذج بأدوات، واسترجاع، وذاكرة، يُستدعى مرة واحدة.
- [المنسّق والعمّال](../المنسّق-والعمّال/): سير عمل يخطط فيه نموذج مهامًا فرعية ويفوّضها؛ وكثيرًا ما يكون العمّال وكلاء بأنفسهم.
- [تسلسل المطالبات](../تسلسل-المطالبات/): البديل ذو المسار الثابت المفضّل حين تعرف الخطوات.
- [الإنسان في الحلقة](../الإنسان-في-الحلقة/): بوابة الموافقة للإجراءات الخطرة.
- [الحواجز الواقية](../الحواجز-الواقية/): فحوص للمدخلات، والمخرجات، والإجراءات تقع خارج النموذج.
- [ذاكرة الوكيل](../ذاكرة-الوكيل/): ما يحتفظ به الوكيل فيما وراء نافذة سياق واحدة أو تشغيل واحد.

## المراجع وقراءات إضافية

- Erik Schluntz وBarry Zhang، «Building effective agents»، Anthropic، 2024. التمييز بين سير العمل والوكيل المستخدم هنا. <https://www.anthropic.com/research/building-effective-agents>
- Shunyu Yao وJeffrey Zhao وDian Yu وNan Du وIzhak Shafran وKarthik Narasimhan وYuan Cao، «ReAct: Synergizing Reasoning and Acting in Language Models»، ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Stuart Russell وPeter Norvig، *Artificial Intelligence: A Modern Approach*، الطبعة الرابعة، Pearson، 2020. الفصل 2، «Intelligent Agents»، يعرّف حلقة الإدراك والفعل.
- Lilian Weng، «LLM Powered Autonomous Agents»، 2023. مسح واسع الاستشهاد للتخطيط، والذاكرة، واستخدام الأدوات. <https://lilianweng.github.io/posts/2023-06-23-agent/>
- Lei Wang وزملاؤه، «A Survey on Large Language Model based Autonomous Agents»، *Frontiers of Computer Science*، 2024. <https://arxiv.org/abs/2308.11432>
- John Yang وCarlos E. Jimenez وزملاؤهما، «SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering»، NeurIPS 2024. يُظهر مدى أهمية تصميم الأدوات. <https://arxiv.org/abs/2405.15793>
- Anthropic، «Effective context engineering for AI agents»، 2025. <https://www.anthropic.com/research/effective-context-engineering-for-ai-agents>
- OWASP، «Top 10 for Large Language Model Applications». يغطي حقن المطالبات والوكالة المفرطة. <https://genai.owasp.org/llm-top-10/>
- Wikipedia، «Intelligent agent». <https://en.wikipedia.org/wiki/Intelligent_agent>
