---
title: استخدام الأدوات
slug: استخدام-الأدوات
category: ai-and-ml
kind: pattern
summary: صِف الدوال لنموذج لغوي بأسماء ومخططات مدخلات حتى يستطيع أن يطلب من كودك تشغيلها، ثم أعد النتائج إليه ليستخدمها في إجابته.
aliases:
  - استخدام الأدوات
  - استدعاء الدوال
  - استدعاء الأدوات
  - Tool Use
  - Function Calling
  - Tool Calling
tags:
  - llm
  - agents
  - integration
  - json-schema
related:
  - نموذج-اللغة-الكبير-المعزَّز
  - الوكيل-المستقل
  - react
  - المخرجات-المهيكلة
  - الحواجز-الواقية
  - الإنسان-في-الحلقة
  - التحقق-من-المدخلات
  - مبدأ-أقل-الامتيازات
---
# استخدام الأدوات

## ملخص

يتيح استخدام الأدوات لـ[نموذج اللغة الكبير](https://en.wikipedia.org/wiki/Large_language_model) (LLM) الوصول إلى ما وراء بيانات تدريبه. تصف مجموعة دوال (الاسم، والغرض، و[مخطط JSON](https://en.wikipedia.org/wiki/JSON_Schema) للمدخل)، فيرد النموذج بطلب مهيكل لاستدعاء إحداها، ويتحقق كودك منه ويشغّله، وتعود النتيجة إلى النموذج رسالةً جديدة. يقرر النموذج *هل* يستدعي أداة و*بأي وسائط*؛ ويقرر كودك *هل يلبّي* الطلب و*كيف* ينفّذه.

## أسماء أخرى

استدعاء الدوال (Function calling)، واستدعاء الأدوات (tool calling). ويستخدم المزودون الاسمين للميزة نفسها في الواجهة البرمجية.

## الغرض

ترك نموذج يجلب بيانات حية ويطلق إجراءات عبر واجهة ضيقة، ذات أنواع، وقابلة للتدقيق، حتى يستطيع الإجابة من الحقائق وأداء عمل مفيد بينما يحتفظ كودك بالتحكم الكامل في التنفيذ.

## المشكلة

تريد مجموعة عيادات مساعدًا يساعد المرضى على حجز المواعيد. يكتب مريض: «هل أستطيع رؤية د. Okafor لمتابعة في وقت ما بعد ظهر الخميس؟ أنا في فرع Riverside». النموذج وحده لا يعرف شيئًا عن تقويم د. Okafor، أو أي المواعيد متاحة، أو ماذا تُسمى زيارة المتابعة في نظام الحجز. واسأله على أي حال فسينتج وقتًا ودودًا، محددًا، مخترعًا.

تستطيع جلب تقويم الأسبوع كله لكل طبيب ولصقه في المطالبة، لكن ذلك آلاف المواعيد، معظمها غير ذي صلة، وما زال لا يتيح للنموذج *حجز* أي شيء. وتستطيع تحليل النص الحر للنموذج بحثًا عن النوايا («يبدو طلب حجز ليوم الخميس») بتعبيرات نمطية، لكن الصياغة تتنوع بلا نهاية والتحليل الخاطئ يحجز للمريض الخطأ. ما تريده أن يقول النموذج، بصيغة يستطيع كودك فحصها، «استدعِ `find_slots` بالمزود `okafor`، والفرع `riverside`، والتاريخ `2026-12-17`، بعد 12:00»، وأن يجيب كودك بمواعيد حقيقية.

## السياق والقوى المؤثرة

- **النماذج مجمّدة؛ والعالم ليس كذلك.** التقويمات، والأسعار، ومستويات المخزون تتغير باستمرار.
- **النماذج جيدة في ربط اللغة الفوضوية بالنية.** فهي أفضل بكثير من المحللات المكتوبة يدويًا في تحويل جملة إلى وسائط مهيكلة.
- **النماذج منفّذون غير موثوقين.** تخطئ في الحساب، وتهلوس المعرّفات، ولا يمكن ائتمانها على وصول مباشر إلى قاعدة البيانات.
- **الآثار الجانبية تحتاج تحكمًا.** الحجز، والدفع، والإرسال بالبريد يجب فحصها، وتفويضها، وتسجيلها.
- **السياق محدود.** لا تستطيع التحميل المسبق لكل ما قد يحتاجه النموذج.
- **أوصاف الأدوات مطالبات.** صياغتها تغيّر سلوك النموذج بقدر أي تعليمة.

## الحل

عامل النموذج مخطِّطًا يُصدر طلبات ذات أنواع، وتطبيقك منفّذًا:

1. **صرّح بالأدوات.** لكلٍّ منها اسم، ووصف مكتوب للنموذج، ومخطط مدخلات.
2. **استدعِ النموذج** بالمحادثة وتصريحات الأدوات.
3. **استلم استدعاءات الأدوات.** بدلًا من النص (أو بجانبه)، يعيد النموذج طلبًا أو أكثر: اسم أداة إضافة إلى وسائط ينبغي أن تطابق المخطط.
4. **تحقق وفوّض.** افحص الوسائط مقابل المخطط وقواعد عملك. وتحقق من أن هذا المستخدم يجوز له أداء هذا الإجراء.
5. **نفّذ** الدالة في كودك، ببيانات اعتمادك، ومهلك، ومعالجة أخطائك.
6. **أعد النتائج** إلى النموذج رسائلَ نتائج أدوات، بما فيها الأخطاء المكتوبة بحيث يستطيع النموذج تصحيح نفسه.
7. **دع النموذج يرد**، إما بإجابة نهائية أو باستدعاءات أدوات أخرى.

المشاركون:

- **تعريف الأداة**: الاسم، والوصف، ومخطط المدخلات، والتنفيذ.
- **النموذج**: يختار الأدوات ويملأ الوسائط.
- **المرسِل**: يربط أسماء الأدوات بالتنفيذات، ويتحقق من المدخلات، ويطبّق السياسة، وينسّق النتائج.
- **التنفيذ**: الدالة الحقيقية، كثيرًا [محوّل](../المحوّل/) رقيق فوق خدمة قائمة.
- **المحادثة**: تحمل استدعاءات الأدوات ونتائجها حتى يرى النموذج ما حدث.

استخدام الأدوات رحلة ذهاب وإياب واحدة (أو بضع رحلات). وحين تترك النموذج يواصل استدعاء الأدوات حتى يقرر أنه انتهى، تكون قد بنيت [وكيلًا مستقلًا](../الوكيل-المستقل/). وحين تستخدم استخدام الأدوات فقط لفرض شكل مخرج النموذج ولا تنفّذ شيئًا أبدًا، يكون لديك [المخرجات المهيكلة](../المخرجات-المهيكلة/).

## البنية

```mermaid
sequenceDiagram
    participant U as User
    participant A as Application
    participant M as Model
    participant S as Booking service
    U->>A: "Thursday afternoon with Dr. Okafor?"
    A->>M: messages + tool definitions
    M-->>A: tool_use find_slots {provider, location, date, after}
    A->>A: validate schema, check policy
    A->>S: findSlots(...)
    S-->>A: [13:30, 15:00]
    A->>M: tool_result [13:30, 15:00]
    M-->>A: "Dr. Okafor has 1:30 or 3:00. Which works?"
    A-->>U: reply
```

لا يتحدث النموذج أبدًا إلى خدمة الحجز. ينتج طلبًا، ويقرر التطبيق ما يفعله به، ولا يرى النموذج إلا ما يختار التطبيق إعادته.

## مثال

طبقة أدوات صغيرة ذات أنواع. تصرّح كل أداة بمخططها مرة واحدة للنموذج وتتحقق من مدخلها وقت التشغيل، لأن المخطط في مطالبة طلب، لا ضمان.

```typescript
type JsonSchema = {
  type: "object";
  properties: Record<string, { type: "string" | "integer" | "boolean"; description?: string; enum?: string[]; pattern?: string }>;
  required: string[];
  additionalProperties: false;
};

interface ToolContext { patientId: string; signal: AbortSignal }

interface ToolDefinition<I> {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  parse(raw: unknown): I; // throws ToolInputError on bad input
  run(input: I, ctx: ToolContext): Promise<unknown>;
}

class ToolInputError extends Error {}

function field<T>(raw: unknown, key: string, check: (v: unknown) => v is T, hint: string): T {
  const value = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>)[key] : undefined;
  if (!check(value)) throw new ToolInputError(`"${key}" ${hint}`);
  return value;
}
const isString = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isIsoDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isHourMinute = (v: unknown): v is string => typeof v === "string" && /^\d{2}:\d{2}$/.test(v);

interface Slot { slotId: string; start: string; provider: string; location: string }
declare const booking: {
  findSlots(q: { provider: string; location: string; date: string; after: string }, signal: AbortSignal): Promise<Slot[]>;
  hold(slotId: string, patientId: string, visitType: string, signal: AbortSignal): Promise<{ holdId: string; expiresAt: string }>;
};

const VISIT_TYPES = ["follow_up", "new_patient", "annual_physical"] as const;
type VisitType = (typeof VISIT_TYPES)[number];

const findSlots: ToolDefinition<{ provider: string; location: string; date: string; after: string }> = {
  name: "find_slots",
  description:
    "Find open appointment slots for one provider at one location on one date. " +
    "Use provider ids like 'okafor'. Returns at most 10 slots with their slot_id.",
  inputSchema: {
    type: "object",
    properties: {
      provider: { type: "string", description: "Provider id, lowercase last name" },
      location: { type: "string", enum: ["riverside", "downtown", "northgate"] },
      date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "YYYY-MM-DD" },
      after: { type: "string", description: "Earliest start time, HH:MM, 24-hour" },
    },
    required: ["provider", "location", "date", "after"],
    additionalProperties: false,
  },
  parse: (raw) => ({
    provider: field(raw, "provider", isString, "must be a provider id"),
    location: field(raw, "location", (v): v is string => v === "riverside" || v === "downtown" || v === "northgate", "must be riverside, downtown, or northgate"),
    date: field(raw, "date", isIsoDate, "must be YYYY-MM-DD"),
    after: field(raw, "after", isHourMinute, "must be HH:MM"),
  }),
  run: async (input, ctx) => (await booking.findSlots(input, ctx.signal)).slice(0, 10),
};

const holdSlot: ToolDefinition<{ slotId: string; visitType: VisitType }> = {
  name: "hold_slot",
  description:
    "Place a 10-minute hold on a slot for the current patient. Only call after the patient has chosen a specific slot.",
  inputSchema: {
    type: "object",
    properties: {
      slot_id: { type: "string" },
      visit_type: { type: "string", enum: [...VISIT_TYPES] },
    },
    required: ["slot_id", "visit_type"],
    additionalProperties: false,
  },
  parse: (raw) => ({
    slotId: field(raw, "slot_id", isString, "must be a slot_id from find_slots"),
    visitType: field(raw, "visit_type", (v): v is VisitType => VISIT_TYPES.includes(v as VisitType), `must be one of ${VISIT_TYPES.join(", ")}`),
  }),
  // The patient id comes from the session, never from the model.
  run: (input, ctx) => booking.hold(input.slotId, ctx.patientId, input.visitType, ctx.signal),
};
```

ينفّذ المرسِل ما طلبه النموذج ويعيد دائمًا نتيجة أداة، نجح أو لم ينجح:

```typescript
interface ToolCall { id: string; name: string; input: unknown }
interface ToolResult { toolUseId: string; content: string; isError: boolean }

// Erase the input type for storage; parse() restores it at the boundary.
type AnyTool = ToolDefinition<any>;

export class ToolDispatcher {
  private readonly byName: Map<string, AnyTool>;

  constructor(tools: AnyTool[], private readonly timeoutMs = 5_000) {
    this.byName = new Map(tools.map((t) => [t.name, t]));
  }

  declarations() {
    return [...this.byName.values()].map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
  }

  async execute(call: ToolCall, patientId: string): Promise<ToolResult> {
    const tool = this.byName.get(call.name);
    if (!tool) return { toolUseId: call.id, content: `Unknown tool "${call.name}".`, isError: true };
    try {
      const input = tool.parse(call.input);
      const output = await tool.run(input, { patientId, signal: AbortSignal.timeout(this.timeoutMs) });
      return { toolUseId: call.id, content: JSON.stringify(output), isError: false };
    } catch (error) {
      const message =
        error instanceof ToolInputError ? `Invalid input: ${error.message}. Fix the arguments and try again.`
        : error instanceof DOMException && error.name === "TimeoutError" ? "The booking system timed out. Try once more or apologize."
        : "The booking system returned an error.";
      return { toolUseId: call.id, content: message, isError: true };
    }
  }
}

// Usage with any tool-calling model client:
declare const model: {
  send(req: { messages: unknown[]; tools: ReturnType<ToolDispatcher["declarations"]> }): Promise<{ text: string; toolCalls: ToolCall[] }>;
};

const dispatcher = new ToolDispatcher([findSlots, holdSlot]);
const messages: unknown[] = [{ role: "user", content: "Can I see Dr. Okafor Thursday afternoon at Riverside?" }];

let reply = await model.send({ messages, tools: dispatcher.declarations() });
while (reply.toolCalls.length > 0) {
  const results = await Promise.all(reply.toolCalls.map((c) => dispatcher.execute(c, "patient-8812")));
  messages.push({ role: "assistant", toolCalls: reply.toolCalls }, { role: "tool", results });
  reply = await model.send({ messages, tools: dispatcher.declarations() });
}
console.log(reply.text);
```

لاحظ أين تقع الثقة. يأتي معرّف المريض من الجلسة الموثقة، لا من وسائط النموذج، فلا تستطيع أي مطالبة حجز موعد لشخص آخر. وتُصاغ أخطاء التحقق تعليمات. وتبقى تفاصيل الأخطاء الداخلية في سجلاتك، لا في سياق النموذج. ولا تضع `hold_slot` إلا حجزًا مؤقتًا قصيرًا؛ ويؤكد المريض الحجز في واجهة المستخدم، وهو ما يبقي الخطوة التي لا رجعة فيها خارج متناول النموذج.

## متى تستخدمه

- يحتاج النموذج بيانات حديثة أو خاصة: تفاصيل الحسابات، والمخزون، والتقويمات، ونتائج البحث.
- ينبغي أن يؤدي النموذج إجراءات في أنظمة أخرى، مثل إنشاء التذاكر، أو إرسال الرسائل، أو وضع الحجوزات المؤقتة.
- تحتاج المهمة حسابًا دقيقًا (حساب العملات، وحساب التواريخ، وتحويل الوحدات) يؤديه النموذج بشكل سيئ وتؤديه دالة بإتقان.
- تريد نية مهيكلة متحققًا منها مستخرجة من لغة حرة ثم يُتصرف بناءً عليها.
- تبني حلقة [وكيل مستقل](../الوكيل-المستقل/) أو [ReAct](../react/)، وهي استخدام أدوات متكرر.

## متى لا تستخدمه

- المعلومات صغيرة، ومستقرة، وتتسع في المطالبة. ضعها هناك؛ فالأداة تضيف رحلة بلا فائدة.
- لا تحتاج إلا مخرج النموذج بشكل ثابت ولن تنفّذ شيئًا. استخدم [المخرجات المهيكلة](../المخرجات-المهيكلة/).
- قرار ما يُستدعى يحدده كودك بالكامل. استدعِ الدالة بنفسك ومرر النتيجة إلى النموذج ([نموذج لغة كبير معزَّز](../نموذج-اللغة-الكبير-المعزَّز/) باسترجاع موصول في الكود).
- الإجراء خطير ولا تستطيع التحقق منه أو حراسته. لا تكشفه أداةً على الإطلاق.
- تخطط لكشف مئات نقاط النهاية الدقيقة مباشرة. فالنماذج تختار بشكل سيئ بين مجموعات أدوات كبيرة متداخلة؛ وحّدها أولًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تأتي الإجابات من بيانات حية موثوقة بدلًا من الذاكرة | كل رحلة أداة تضيف زمن استجابة وكلفة رموز |
| تُفوَّض العمليات الدقيقة إلى كود يتقنها | ما زال النموذج قد يختار الأداة الخطأ أو يخترع وسائط |
| واجهة ذات أنواع ومتحقق منها بين اللغة والأنظمة | تحتاج أوصاف الأدوات ضبطًا وتقييمًا على طراز المطالبات |
| كل إجراء حدث منفصل قابل للتسجيل والتفويض | نتائج الأدوات ناقل لـ[حقن المطالبات](https://en.wikipedia.org/wiki/Prompt_injection) |
| يعمل بالطريقة نفسها عبر المزودين والبروتوكولات | مجموعات الأدوات الكبيرة تربك النماذج وتستهلك السياق |

التوتر المحوري بين القدرة والتحكم. كل أداة تضيفها تجعل النموذج أكثر فائدة وتعطيه طريقة أخرى لفعل الشيء الخطأ. أبقِ مجموعة الأدوات صغيرة وعالية المستوى، واجعل كل أداة آمنة الاستدعاء بأي وسائط تجتاز التحقق، وأبقِ الهوية، والتفويض، والالتزام الذي لا رجعة فيه في كودك لا في وسائط النموذج.

## ملاحظات التنفيذ

- **اكتب الأوصاف لزميل جديد.** قل ما تفعله الأداة، ومتى تُستخدم، وكيف تبدو المعرّفات، وما تعيده. وتوصي إرشادات Anthropic لكتابة الأدوات للوكلاء بهذا بالضبط، وهو أرخص تحسين للجودة تستطيع إجراءه.
- **فضّل الأدوات على مستوى المهمة.** `schedule_follow_up` تتفوق على `list_providers` و`get_calendar` و`filter_slots` و`create_event` المستدعاة بالتتابع.
- **تحقق من كل شيء.** حتى مع أوضاع المخططات «الصارمة» لدى المزودين، طبّق [التحقق من المدخلات](../التحقق-من-المدخلات/) وقواعد العمل في التنفيذ.
- **اربط الهوية من الجلسة.** لا تقبل أبدًا معرّفات المستخدمين، أو المستأجرين، أو الصلاحيات وسائطَ من النموذج. وطبّق [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/) على بيانات الاعتماد التي تستخدمها كل أداة.
- **أعد نتائج مدمجة ملائمة للنموذج.** شذّب الحقول، وضع سقفًا لأطوال القوائم، وقسّمها صفحات. واستخدم أسماء ذات معنى بشري بجانب المعرّفات المبهمة.
- **اجعل الأخطاء قابلة للتنفيذ.** «يجب أن يكون التاريخ YYYY-MM-DD» تتيح للنموذج إصلاح نفسه في دور واحد.
- **احرس الآثار الجانبية.** استخدم الحجوزات المؤقتة، والمسودات، والتأكيدات، أو موافقة [الإنسان في الحلقة](../الإنسان-في-الحلقة/)، لأي شيء لا رجعة فيه. واجعل الأدوات المعدِّلة متساوية القوى حيث تستطيع، مثلًا بـ[مفتاح عدم التكرار](../مفتاح-عدم-التكرار/).
- **استخدم المهل وعالج الفشل الجزئي.** الأداة استدعاء بعيد؛ أعطها [مهلة](../المهلة/) وقرر ما ينبغي أن يسمعه النموذج حين تفشل.
- **وحّد حين تملك تكاملات كثيرة.** يعرّف Model Context Protocol (MCP) طريقة مشتركة للتطبيقات لاكتشاف الأدوات التي تخدمها عمليات منفصلة واستدعائها.

## استخدامات معروفة

- تكشف Anthropic، وOpenAI، وGoogle، ومزودو نماذج آخرون استدعاء الأدوات أو الدوال في واجهاتهم البرمجية، بتعريفات مدخلات بمخطط JSON.
- يدعم كثير من المساعدين وبيئات التطوير المتكاملة [Model Context Protocol](https://en.wikipedia.org/wiki/Model_Context_Protocol) طريقةً قياسية لتوصيل الأدوات.
- أظهر Toolformer أن النموذج يستطيع أن يتعلم، بإشراف ذاتي إلى حد كبير، متى يستدعي آلة حاسبة، أو محرك بحث، أو تقويمًا، أو نظام ترجمة.
- درس Gorilla نماذج تولّد استدعاءات صحيحة عبر مجموعات واجهات برمجية كبيرة وتقلل الاستخدام المهلوس للواجهات البرمجية بالاسترجاع.

## أنماط ذات صلة

- [نموذج اللغة الكبير المعزَّز](../نموذج-اللغة-الكبير-المعزَّز/): النموذج معززًا بالأدوات، والاسترجاع، والذاكرة؛ واستخدام الأدوات قناة فعله.
- [الوكيل المستقل](../الوكيل-المستقل/): استخدام الأدوات في حلقة، يقرر فيها النموذج متى ينتهي.
- [ReAct](../react/): انضباط مطالبة يقرن كل استدعاء أداة باستدلال صريح.
- [المخرجات المهيكلة](../المخرجات-المهيكلة/): آلية المخططات نفسها، مستخدمة لتشكيل المخرج لا لطلب التنفيذ.
- [الحواجز الواقية](../الحواجز-الواقية/): فحوص على مدخلات الأدوات ومخرجاتها تعيش خارج النموذج.
- [الإنسان في الحلقة](../الإنسان-في-الحلقة/): موافقة بشرية على الأدوات ذات الآثار الجانبية الجدية.
- [المحوّل](../المحوّل/): الشكل المعتاد لتنفيذ أداة فوق خدمة قائمة.

## المراجع وقراءات إضافية

- Timo Schick وزملاؤه، «Toolformer: Language Models Can Teach Themselves to Use Tools»، NeurIPS 2023. <https://arxiv.org/abs/2302.04761>
- Anthropic، «Tool use with Claude»، توثيق المطورين لـClaude. <https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview>
- Anthropic، «Writing effective tools for agents»، 2025. <https://www.anthropic.com/research/writing-tools-for-agents>
- OpenAI، «Function calling»، توثيق الواجهة البرمجية. <https://developers.openai.com/api/docs/guides/function-calling>
- Model Context Protocol، التوثيق الرسمي. <https://modelcontextprotocol.io/>
- Shishir G. Patil وTianjun Zhang وXin Wang وJoseph E. Gonzalez، «Gorilla: Large Language Model Connected with Massive APIs»، 2023. <https://arxiv.org/abs/2305.15334>
- Shunyu Yao وزملاؤه، «ReAct: Synergizing Reasoning and Acting in Language Models»، ICLR 2023. <https://arxiv.org/abs/2210.03629>
- OWASP، «Top 10 for Large Language Model Applications». <https://genai.owasp.org/llm-top-10/>
