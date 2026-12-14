---
title: نموذج اللغة الكبير المعزَّز
slug: نموذج-اللغة-الكبير-المعزَّز
category: ai-and-ml
kind: pattern
summary: غلّف نموذجًا لغويًا بالاسترجاع، والأدوات، والذاكرة خلف واجهة واحدة، حتى يُبنى كل سير عمل أعلى مستوى على نموذج يستطيع البحث عن الأشياء، والتصرف، والتذكر.
aliases:
  - نموذج اللغة الكبير المعزَّز
  - النموذج اللغوي المعزَّز
  - نموذج اللغة الكبير المعزَّز بالأدوات
  - Augmented LLM
  - Augmented Language Model
  - Tool-Augmented LLM
tags:
  - llm
  - agents
  - retrieval
  - tool-calling
  - building-block
related:
  - استخدام-الأدوات
  - التوليد-المعزَّز-بالاسترجاع
  - ذاكرة-الوكيل
  - تسلسل-المطالبات
  - الوكيل-المستقل
  - المخرجات-المهيكلة
  - الحواجز-الواقية
  - الواجهة
---
# نموذج اللغة الكبير المعزَّز

## ملخص

نموذج اللغة الكبير المعزَّز استدعاء لنموذج لغوي مغلّف بثلاث قدرات يفتقدها النموذج المجرد: استرجاع المعرفة ذات الصلة، وأدوات يستطيع استدعاءها، وذاكرة تبقى عبر الاستدعاءات. ويكشف الغلاف الثلاث عبر واجهة واحدة موثقة جيدًا، ويقرر النموذج نفسه متى يبحث، وأي أداة يستدعي، وماذا يتذكر. وهو لبنة البناء الأساسية التي يُجمّع منها كل سير عمل آخر لنماذج اللغة الكبيرة في هذا الفهرس (السلاسل، والموجّهات، والمنسّقات، والوكلاء).

## أسماء أخرى

النموذج اللغوي المعزَّز (Augmented Language Model)، ونموذج اللغة الكبير المعزَّز بالأدوات (Tool-Augmented LLM). ويستخدم مقال Anthropic «Building effective agents» (2024) اسم «augmented LLM» لهذه اللبنة.

## الغرض

إعطاء [نموذج اللغة الكبير](https://en.wikipedia.org/wiki/Large_language_model) (LLM) وصولًا إلى معلومات حديثة، وخاصة، وقابلة للتنفيذ، وإلى الآثار الجانبية التي يحتاجها تطبيقك، دون إقحام تلك الاهتمامات في كل مطالبة أو كل مستدعٍ.

## المشكلة

تخيّل مساعد دعم لمتجر إلكتروني. يسأل عميل: «أين طلبي 48213، وهل ما زال بإمكاني تغيير عنوان الشحن؟». واستدعاء النموذج المجرد يفشل بثلاث طرق مختلفة.

أولًا، لا يعرف النموذج الطلب. فبيانات تدريبه تتوقف قبل أشهر ولم تتضمن قاعدة بياناتك قط، فإما يقول إنه لا يستطيع المساعدة أو، وهو أسوأ، يخترع حالة تتبع معقولة ([هلوسة](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence))). ثانيًا، لا يعرف النموذج سياستك. فإمكانية تغيير العنوان بعد طباعة الملصق مكتوبة في مقال مساعدة داخلي، لا على الإنترنت العام. ثالثًا، لا يستطيع النموذج التصرف. فحتى لو عرف الإجابة، لا طريقة لديه لتحديث العنوان.

الإصلاح المغري حشو كل شيء في المطالبة: آخر 20 طلبًا، ودليل السياسات كاملًا، وتعليمات بإخراج سلسلة خاصة حين يريد تغيير عنوان. وهذا ينجح في عرض توضيحي. وفي الإنتاج تنمو المطالبة فيما وراء نافذة السياق، وترتفع الكلفة مع كل رمز (token)، وينكسر بروتوكول السلسلة الخاصة حين يعيد النموذج صياغتها، ويكتب كل فريق ميزات نسخته المختلفة قليلًا من السباكة نفسها.

## السياق والقوى المؤثرة

- **النماذج مجمّدة؛ وبياناتك ليست كذلك.** الطلبات، والمخزون، والسياسات تتغير يوميًا. والضبط الدقيق بطيء ومكلف لحقائق تتغير بهذه الكثرة.
- **السياق محدود ومسعّر لكل رمز.** لا تستطيع أن تُري النموذج إلا شريحة صغيرة ذات صلة مما تعرفه.
- **النموذج أفضل حَكم على ما يحتاجه.** التثبيت في الكود «اجلب الطلب دائمًا» يهدر الاستدعاءات حين يكون السؤال عن سياسة الإرجاع، ويفوّت حالات لم تتوقعها.
- **الآثار الجانبية تحتاج تحكمًا.** السماح لنموذج بتغيير عنوان يعني التحقق، والتفويض، وتساوي القوى، والتدقيق، ولا شيء منها مكانه المطالبة.
- **المحادثات تمتد عبر استدعاءات كثيرة.** ينبغي أن تنتقل التفضيلات والحقائق من الأدوار السابقة، لكن إعادة تشغيل النص الكامل في كل مرة هدر.
- **الواجهات تنجرف.** إن وصل كل مستدعٍ الأدوات والاسترجاع بطريقة مختلفة، يُصلح الخلل نفسه خمس مرات.

## الحل

ضع النموذج خلف مكوّن واحد يملك ثلاثة معززات وقدرًا صغيرًا من منطق التحكم.

- **الاسترجاع.** قبل التوليد أو أثناءه، يجلب المكوّن وثائق ذات صلة بالطلب، عادةً بالتشابه في [قاعدة بيانات المتجهات](https://en.wikipedia.org/wiki/Vector_database)، أو بالبحث بالكلمات المفتاحية، أو بكليهما، ويضعها في السياق. وهذا هو [التوليد المعزَّز بالاسترجاع](../التوليد-المعزَّز-بالاسترجاع/).
- **الأدوات.** يصف المكوّن مجموعة دوال للنموذج بأسماء، وأوصاف، ومخططات مدخلات. وحين يُصدر النموذج استدعاء أداة، يتحقق المكوّن من الوسائط، وينفّذ الدالة، ويعيد النتيجة إلى النموذج. وهذا هو [استخدام الأدوات](../استخدام-الأدوات/).
- **الذاكرة.** يحمّل المكوّن حقائق مخزنة عن المستخدم أو الجلسة في السياق ويتيح للنموذج كتابة حقائق جديدة. وهذه هي [ذاكرة الوكيل](../ذاكرة-الوكيل/).

المشاركون:

- **المستدعي**: كود التطبيق الذي يطرح سؤالًا ويتلقى إجابة. ولا يعرف أي المعززات عملت.
- **نموذج اللغة الكبير المعزَّز**: الغلاف. يجمّع السياق، ويستدعي النموذج، ويشغّل حلقة الأدوات لعدد محدود من الجولات، ويحفظ الذاكرة.
- **عميل النموذج**: الواجهة البرمجية الخاصة بالمزود، محفوظة خلف واجهة ضيقة.
- **المسترجِع، وسجل الأدوات، ومخزن الذاكرة**: اعتماديات قابلة للتوصيل بعقود واضحة.

القرار التصميمي الحاسم، الذي تشدد عليه إرشادات Anthropic، هو أن المعززات مفصّلة لحالة الاستخدام وتُعطى واجهة يستطيع النموذج فهمها. فأسماء الأدوات، وأوصافها، ومخططات معاملاتها مطالبات بحد ذاتها. والأداة المسماة `update` بمعامل `data` ستُساء استخدامها؛ والأداة المسماة `update_shipping_address` التي تشرح متى يُسمح بالتغيير لن تُساء. وتوحّد بروتوكولات مثل [Model Context Protocol](https://en.wikipedia.org/wiki/Model_Context_Protocol) طريقة كشف الأدوات ومصادر البيانات، فيخدم تكامل واحد نماذج وتطبيقات كثيرة.

يظل نموذج اللغة الكبير المعزَّز استدعاءً منطقيًا واحدًا من وجهة نظر المستدعي. قد يدور عبر بضعة استدعاءات أدوات، لكنه لا يخطط مهامًا متعددة الخطوات ولا يقرر متى انتهى من هدف مفتوح النهاية. وتلك الحلقة الأكبر هي [الوكيل المستقل](../الوكيل-المستقل/)، المبني فوق هذه اللبنة.

## البنية

```mermaid
flowchart LR
    Caller --> A[Augmented LLM]
    A --> M[(Memory store)]
    A --> Ret[Retriever]
    Ret --> KB[(Knowledge base)]
    A <--> LLM[Model client]
    A --> T[Tool registry]
    T --> S1[Order service]
    T --> S2[Shipping service]
    A --> Caller
```

يرسل المستدعي طلبًا. ويحمّل نموذج اللغة الكبير المعزَّز الذاكرة، ويسترجع الوثائق ذات الصلة، ويرسل الاثنين إلى النموذج مع تعريفات الأدوات. وإن طلب النموذج أداة، ينفّذها الغلاف ويعيد النتيجة؛ ويتكرر هذا حتى ينتج النموذج إجابة نهائية أو يُبلغ حد الجولات. ثم يخزن الغلاف أي ذكريات جديدة ويعيد الإجابة.

## مثال

المكوّن أدناه محايد تجاه المزود: `ModelClient` واجهة رقيقة تنفّذها لأي واجهة برمجية تستخدمها. ويُتحقق من مدخلات الأدوات قبل التنفيذ، وحلقة الأدوات محدودة.

```typescript
type Role = "user" | "assistant" | "tool";

interface ToolCall { id: string; name: string; input: unknown }
interface Message { role: Role; content: string; toolCalls?: ToolCall[]; toolCallId?: string }

interface ToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>; // JSON Schema shown to the model
}

interface ModelReply { text: string; toolCalls: ToolCall[] }

interface ModelClient {
  complete(req: { system: string; messages: Message[]; tools: ToolSpec[] }): Promise<ModelReply>;
}

interface Tool<I> extends ToolSpec {
  parse(input: unknown): I; // throws on invalid input
  run(input: I, ctx: { customerId: string }): Promise<unknown>;
}

interface Retriever { search(query: string, k: number): Promise<{ title: string; text: string }[]> }
interface MemoryStore {
  load(customerId: string): Promise<string[]>;
  save(customerId: string, facts: string[]): Promise<void>;
}

export class AugmentedLlm {
  constructor(
    private readonly model: ModelClient,
    private readonly retriever: Retriever,
    private readonly memory: MemoryStore,
    private readonly tools: Tool<any>[],
    private readonly maxToolRounds = 4,
  ) {}

  async respond(customerId: string, question: string): Promise<string> {
    const [facts, docs] = await Promise.all([
      this.memory.load(customerId),
      this.retriever.search(question, 4),
    ]);

    const system = [
      "You are the support assistant for Northwind Outfitters.",
      "Use tools for order data; never guess order status.",
      "If the customer states a lasting preference, end your reply with a line 'REMEMBER: <fact>'.",
      "Known facts about this customer:", ...facts.map((f) => `- ${f}`),
      "Relevant policy excerpts:", ...docs.map((d) => `## ${d.title}\n${d.text}`),
    ].join("\n");

    const messages: Message[] = [{ role: "user", content: question }];
    const specs: ToolSpec[] = this.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));

    for (let round = 0; round <= this.maxToolRounds; round++) {
      const reply = await this.model.complete({ system, messages, tools: specs });
      messages.push({ role: "assistant", content: reply.text, toolCalls: reply.toolCalls });

      if (reply.toolCalls.length === 0) return this.finish(customerId, reply.text);

      for (const call of reply.toolCalls) {
        messages.push({ role: "tool", toolCallId: call.id, content: await this.runTool(call, customerId) });
      }
    }
    return "I could not complete that request. A support agent will follow up by email.";
  }

  private async runTool(call: ToolCall, customerId: string): Promise<string> {
    const tool = this.tools.find((t) => t.name === call.name);
    if (!tool) return JSON.stringify({ error: `Unknown tool ${call.name}` });
    try {
      const result = await tool.run(tool.parse(call.input), { customerId });
      return JSON.stringify(result);
    } catch (error) {
      // Errors go back to the model so it can correct itself or explain.
      return JSON.stringify({ error: error instanceof Error ? error.message : String(error) });
    }
  }

  private async finish(customerId: string, text: string): Promise<string> {
    const lines = text.split("\n");
    const remembered = lines.filter((l) => l.startsWith("REMEMBER: ")).map((l) => l.slice(10).trim());
    if (remembered.length > 0) await this.memory.save(customerId, remembered);
    return lines.filter((l) => !l.startsWith("REMEMBER: ")).join("\n").trim();
  }
}
```

أداتان لنطاق الطلبات، يليهما الاستخدام. لاحظ أن الأداة تتحقق من الملكية بنفسها: يختار النموذج ما يستدعيه، لكن التفويض يبقى في الكود.

```typescript
interface OrderService {
  get(orderId: string): Promise<{ id: string; customerId: string; status: string; labelPrinted: boolean }>;
  updateAddress(orderId: string, address: string): Promise<void>;
}

function orderTools(orders: OrderService): Tool<any>[] {
  const getOrder: Tool<{ orderId: string }> = {
    name: "get_order_status",
    description: "Look up the current status of one of the customer's orders by order number.",
    inputSchema: { type: "object", properties: { orderId: { type: "string" } }, required: ["orderId"] },
    parse: (input) => {
      const { orderId } = input as { orderId?: unknown };
      if (typeof orderId !== "string" || !/^\d{5,}$/.test(orderId)) throw new Error("orderId must be digits");
      return { orderId };
    },
    run: async ({ orderId }, { customerId }) => {
      const order = await orders.get(orderId);
      if (order.customerId !== customerId) throw new Error("Order not found for this customer");
      return { status: order.status, labelPrinted: order.labelPrinted };
    },
  };

  const changeAddress: Tool<{ orderId: string; address: string }> = {
    name: "update_shipping_address",
    description: "Change the shipping address. Only allowed before the shipping label is printed.",
    inputSchema: {
      type: "object",
      properties: { orderId: { type: "string" }, address: { type: "string" } },
      required: ["orderId", "address"],
    },
    parse: (input) => {
      const { orderId, address } = input as { orderId?: unknown; address?: unknown };
      if (typeof orderId !== "string" || typeof address !== "string" || address.length < 10) {
        throw new Error("orderId and a full address are required");
      }
      return { orderId, address };
    },
    run: async ({ orderId, address }, { customerId }) => {
      const order = await orders.get(orderId);
      if (order.customerId !== customerId) throw new Error("Order not found for this customer");
      if (order.labelPrinted) throw new Error("Label already printed; address can no longer change");
      await orders.updateAddress(orderId, address);
      return { updated: true };
    },
  };

  return [getOrder, changeAddress];
}

declare const model: ModelClient;
declare const policyIndex: Retriever;
declare const memory: MemoryStore;
declare const orders: OrderService;

const assistant = new AugmentedLlm(model, policyIndex, memory, orderTools(orders));
const answer = await assistant.respond("cust_9912", "Where is order 48213, and can I still change the address?");
console.log(answer);
```

يبقي اصطلاح `REMEMBER:` المثال قصيرًا. وفي الإنتاج ستكشف الذاكرة عادةً أداةً (`save_customer_note`) أو تستخدم [المخرجات المهيكلة](../المخرجات-المهيكلة/) حتى يعيد النموذج تحديثات الذاكرة في حقل ذي نوع.

## متى تستخدمه

- تعتمد الإجابات على بيانات خاصة، أو حديثة، أو متغيرة كثيرًا لم يُدرّب عليها النموذج قط.
- يجب أن يتخذ النموذج إجراءات في أنظمتك (إنشاء تذكرة، أو البحث عن طلب، أو جدولة استلام).
- تحتاج عدة ميزات النموذج نفسه بالأدوات والمعرفة نفسها، وتريد مكانًا واحدًا لإصلاح الأخطاء وتشديد الأمان.
- أنت على وشك بناء سلسلة، أو موجّه، أو وكيل وتحتاج وحدة متينة قابلة للاختبار للتركيب.
- تريد تبديل مزودي النماذج دون إعادة كتابة سباكة الاسترجاع والأدوات.

## متى لا تستخدمه

- المهمة تحويل نصي خالص على مدخل يوفره المستدعي أصلًا (لخّص هذه الفقرة، أو ترجم هذا البريد). فاستدعاء نموذج عادي أبسط وأرخص.
- المعرفة صغيرة ومستقرة بما يكفي لتتسع في مطالبة نظام ثابتة. فبنية الاسترجاع ستضيف زمن استجابة وأجزاء متحركة بلا فائدة.
- كل طلب يحتاج بالضبط البحث نفسه. اجلب البيانات في كود عادي ومررها؛ فلا قرار للنموذج ليتخذه.
- لا تستطيع بعد تأمين تنفيذ الأدوات (التفويض، والتحقق من المدخلات، والتدقيق). اشحن الاسترجاع فقط أولًا بدلًا من إعطاء النموذج آثارًا جانبية لا تستطيع ضبطها.
- ميزانيات زمن الاستجابة ضيقة لدرجة أن حتى رحلة أداة إضافية واحدة غير مقبولة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يرسّخ الإجابات في بيانات حديثة خاصة ويقلل الهلوسة | يضيف كل معزز زمن استجابة، وكلفة، ونمط فشل |
| يتيح للنموذج اتخاذ إجراءات حقيقية عبر واجهات مضبوطة | يفتح تنفيذ الأدوات مخاطر أمنية جديدة، أبرزها [حقن المطالبات](https://en.wikipedia.org/wiki/Prompt_injection) عبر المحتوى المسترجع |
| مكوّن واحد قابل لإعادة الاستخدام لكل سير عمل مبني فوقه | تعتمد الجودة كثيرًا على أوصاف الأدوات وملاءمة الاسترجاع، التي تحتاج ضبطًا مستمرًا |
| يقرر النموذج ما يحتاجه، فيعالج الأسئلة غير المتوقعة | اختيار الأدوات بقيادة النموذج أقل قابلية للتنبؤ من الجلب المثبت في الكود |
| الحد المحايد تجاه المزود يجعل النماذج قابلة للتبديل | قد ينمو الغلاف العام إلى إطار عمل يخفي ما يُرسل إلى النموذج |

التوتر المحوري بين استقلالية النموذج والتحكم الهندسي. كلما تركت النموذج يقرر متى يسترجع، وأي الأدوات يستدعي، وماذا يتذكر، عالج الطلبات المفتوحة النهاية أفضل، وصعب التنبؤ به، واختباره، وتأمينه. واحسمه بإبقاء القرارات مع النموذج والفرض في الكود: يجوز للنموذج أن يطلب تغيير عنوان، لكن الأداة تتحقق من الملكية، وتتحقق من المدخل، وترفض بعد طباعة الملصق. وأبقِ الغلاف رقيقًا بما يكفي لتستطيع دائمًا تسجيل وفحص المطالبة الدقيقة وحركة الأدوات.

## ملاحظات التنفيذ

- **اكتب الأدوات للنموذج، لا لواجهتك البرمجية.** فضّل أدوات قليلة عالية المستوى تطابق المهام (`get_order_status`) على أغلفة رقيقة لكل نقطة نهاية. وضمّن الأمثلة والحالات الحدية في الأوصاف.
- **أعد الأخطاء نتائجَ أدوات.** رسالة الخطأ الواضحة تتيح للنموذج التعافي أو الشرح؛ والاستثناء المرمي ينهي المحادثة.
- **حدّ الحلقة.** ضع سقفًا لجولات الأدوات ومجموع الرموز. فنموذج اللغة الكبير المعزَّز الذي يدور بلا نهاية صار وكيلًا غير خاضع للإشراف.
- **عامل النص المسترجع على أنه غير موثوق.** قد يحتوي مقال مساعدة أو بريد عميل على تعليمات. افصل البيانات عن التعليمات في المطالبة وطبّق [الحواجز الواقية](../الحواجز-الواقية/) على استدعاءات الأدوات ذات الآثار الجانبية.
- **سجّل التبادل كاملًا.** سجّل مطالبة النظام، ومعرّفات الوثائق المسترجعة، واستدعاءات الأدوات، والنتائج لكل طلب. ستحتاجها للتصحيح والتقييم.
- **اختبر كل معزز وحده.** اختبر الأدوات بوحدات بمدخلات عادية، وقيّم استدعاء الاسترجاع (recall) على مجموعة أسئلة ثابتة، واستخدم `ModelClient` مزيفًا مكتوب السيناريو لاختبار الحلقة بشكل حتمي.
- **أبقِ الذاكرة منسّقة.** خزّن حقائق قصيرة متينة بطوابع زمنية ومصادر، ودع المستخدمين يرونها ويحذفونها.

## استخدامات معروفة

- يسمّي مقال Anthropic «Building effective agents» نموذج اللغة الكبير المعزَّز لبنة البناء التأسيسية لكل سير العمل والوكلاء الذين يصفهم، ويُظهر كتاب الوصفات المرافق كودًا لكل نمط.
- يوحّد Model Context Protocol، الذي قدمته Anthropic عام 2024 وتبناه عدة مزودي نماذج وأدوات مطورين، طريقة كشف الأدوات والموارد للنماذج.
- تجمع واجهات المساعد البرمجية المستضافة من مزودي النماذج الكبار البحث في الملفات (الاسترجاع)، واستدعاء الدوال (الأدوات)، وحالة المحادثة (الذاكرة) في واجهة واحدة.
- توفر أطر عمل مثل LangChain، وLlamaIndex، وVercel AI SDK تجريدات تجمع عميل نموذج مع المسترجِعات، والأدوات، والذاكرة.

## أنماط ذات صلة

- [استخدام الأدوات](../استخدام-الأدوات/): أحد المعززات الثلاثة؛ يغطي تصميم الأدوات ودورة الاستدعاء والتنفيذ والإعادة بعمق.
- [التوليد المعزَّز بالاسترجاع](../التوليد-المعزَّز-بالاسترجاع/): معزز الاسترجاع وحده، مع اهتمامات الفهرسة والتقطيع.
- [ذاكرة الوكيل](../ذاكرة-الوكيل/): معزز الذاكرة، بما فيه المخازن قصيرة المدى وطويلة المدى.
- [تسلسل المطالبات](../تسلسل-المطالبات/): يركّب عدة استدعاءات لنموذج لغة كبير معزَّز في تسلسل ثابت.
- [الوكيل المستقل](../الوكيل-المستقل/): يغلّف نموذج لغة كبيرًا معزَّزًا في حلقة مفتوحة النهاية يخطط فيها النموذج ويقرر متى ينتهي.
- [المخرجات المهيكلة](../المخرجات-المهيكلة/): تقيّد الردود بمخطط، وهو ما يجعل استدعاءات الأدوات وتحديثات الذاكرة موثوقة.
- [الحواجز الواقية](../الحواجز-الواقية/): فحوص للمدخلات والمخرجات تبقي المعززات آمنة.
- [الواجهة](../الواجهة/): نموذج اللغة الكبير المعزَّز واجهة فوق النموذج، والمسترجِع، والأدوات، والذاكرة.

## المراجع وقراءات إضافية

- Erik Schluntz وBarry Zhang، «Building effective agents»، Anthropic Engineering، ديسمبر 2024. يقدّم نموذج اللغة الكبير المعزَّز لبنةَ البناء الأساسية. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic، مستودع claude-cookbooks على GitHub، مجلد «patterns/agents». تنفيذات مرجعية لسير العمل المبني على نموذج اللغة الكبير المعزَّز. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Patrick Lewis وآخرون، «Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks»، NeurIPS 2020. <https://arxiv.org/abs/2005.11401>
- Timo Schick وآخرون، «Toolformer: Language Models Can Teach Themselves to Use Tools»، 2023. <https://arxiv.org/abs/2302.04761>
- Shunyu Yao وآخرون، «ReAct: Synergizing Reasoning and Acting in Language Models»، ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Anthropic، «Writing effective tools for agents, with agents»، Anthropic Engineering، سبتمبر 2025. <https://www.anthropic.com/engineering/writing-tools-for-agents>
- Model Context Protocol، التوثيق الرسمي. <https://modelcontextprotocol.io/>
- Chip Huyen، *AI Engineering: Building Applications with Foundation Models*، O'Reilly Media، 2025.
