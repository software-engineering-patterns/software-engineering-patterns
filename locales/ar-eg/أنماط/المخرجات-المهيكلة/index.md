---
title: المخرجات المهيكلة
slug: المخرجات-المهيكلة
category: ai-and-ml
kind: pattern
summary: اجعل نموذجًا لغويًا يعيد بيانات تطابق مخططًا مصرّحًا به، ثم حلّلها وتحقق منها، حتى يستطيع الكود استهلاك مخرج النموذج بموثوقية استجابة واجهة برمجية.
aliases:
  - المخرجات المهيكلة
  - وضع JSON
  - فك الترميز المقيّد
  - التوليد الموجَّه بالمخطط
  - Structured Output
  - JSON Mode
  - Constrained Decoding
  - Schema-Guided Generation
tags:
  - llm
  - json-schema
  - data-extraction
  - validation
related:
  - استخدام-الأدوات
  - الحواجز-الواقية
  - حلّل-لا-تتحقق
  - المطالبة-بأمثلة-قليلة
  - المطالبة-بسلسلة-التفكير
  - القارئ-المتسامح
  - التحقق-من-المدخلات
  - التصميم-بالعقد
---
# المخرجات المهيكلة

## ملخص

تجعل المخرجات المهيكلة [نموذج لغة كبيرًا](https://en.wikipedia.org/wiki/Large_language_model) (LLM) ينتج بيانات قابلة للقراءة آليًا، عادةً [JSON](https://en.wikipedia.org/wiki/JSON)، تطابق مخططًا تصرّح به. وتستطيع واجهات النماذج البرمجية الحديثة فرض المخطط أثناء التوليد؛ وما زلت تحلل النتيجة إلى قيم ذات أنواع وتفحص قواعد العمل التي لا يستطيع المخطط التعبير عنها. فيصبح النموذج مكوّنًا بعقد بدلًا من مصدر نص يجب أن تكشطه.

## أسماء أخرى

وضع JSON (JSON Mode)، وفك الترميز المقيّد (Constrained Decoding)، والتوليد الموجَّه بالمخطط (Schema-Guided Generation). ويستخدم المزودون أسماء مثل «structured outputs»، و«response format»، و«JSON schema mode». واستدعاء الأدوات (استدعاء الدوال) آلية وثيقة الصلة تنتج أيضًا وسائط على شكل المخطط.

## الغرض

تحويل مخرج النموذج الحر إلى بيانات ذات أنواع يستطيع الكود اللاحق استهلاكها دون تحليل نصي هش، وجعل شكل تلك البيانات عقدًا مراجعًا ذا إصدارات.

## المشكلة

يتلقى فريق الحسابات الدائنة لديك فواتير المورّدين ملفات PDF ورسائل بريد. وتريد نموذجًا يستخرج المورّد، ورقم الفاتورة، والتواريخ، والعملة، والبنود، والمجموع، حتى تتدفق البيانات إلى نظام الدفع.

تطلب النسخة الأولى من النموذج «إعادة الحقول بصيغة JSON». وتنجح في الغالب. ثم تبدأ الإخفاقات. أحيانًا يكون JSON مغلّفًا في سياج كود Markdown. وأحيانًا يضيف النموذج جملة ودودة قبله. واستجابة تستخدم `invoice_no` بدلًا من `invoiceNumber`. وأخرى تكتب المجموع `"1,250.00 EUR"` بدلًا من رقم. وفاتورة طويلة تُقطع في منتصف مصفوفة لأنها بلغت حد الرموز، تاركة JSON غير صالح. وكل إصلاح تعبير نمطي آخر أو جملة أخرى في المطالبة، وكل ترقية للنموذج تكسر شيئًا مختلفًا.

والأسوأ المخرجات التي تُحلَّل جيدًا وهي خاطئة: تاريخ استحقاق قبل تاريخ الإصدار، أو بنود لا تجمع إلى المجموع، أو رمز عملة غير موجود. فالنص الذي يبدو بيانات ليس بيانات حتى يفحصه شيء.

## السياق والقوى المؤثرة

- **الكود يحتاج أشكالًا دقيقة.** لا يستطيع نظام الدفع قبول «كائن تقريبًا بهذه المفاتيح تقريبًا».
- **النماذج مدرّبة على المساعدة بالنثر.** بلا قيود تضيف تعليقًا، وتنسيقًا، وتنويعات في التسمية.
- **المخططات عقد مألوف.** [JSON Schema](https://json-schema.org/) وتعريفات الأنواع هي أصلًا الطريقة التي تصف بها الخدمات البيانات لبعضها.
- **القيود قد تكلف جودة.** أبلغ Tam وزملاؤه (2024) أن قيود الصيغة الصارمة قد تخفض أداء الاستدلال في بعض المهام.
- **لا يستطيع المخطط التقاط كل قاعدة.** القيود العابرة للحقول (تطابق المجاميع مع البنود، وترتيب التواريخ) تحتاج كودًا.
- **دعم المخططات يتفاوت.** يدعم المزودون مجموعات فرعية مختلفة من JSON Schema، وللأوضاع المقيّدة حدودها على ميزات مثل العودية أو كلمات مفتاحية معينة.

## الحل

صرّح بشكل المخرج مرة واحدة، في الكود، واستخدمه في ثلاثة أماكن: لإخبار النموذج بما ينتجه، ولتقييد التوليد حيث تدعم الواجهة البرمجية ذلك، وللتحقق مما يعود.

مستويات الفرض، من الأضعف إلى الأقوى:

1. **الصيغة بالمطالبة**: صِف المخطط في المطالبة، ربما مع أمثلة [المطالبة بأمثلة قليلة](../المطالبة-بأمثلة-قليلة/). أفضل من لا شيء؛ بلا ضمان.
2. **وضع JSON**: تضمن الواجهة البرمجية JSON صالحًا نحويًا، لا مخططك.
3. **فك الترميز المقيّد بالمخطط**: تقبل الواجهة البرمجية JSON Schema وتقيّد أخذ عينات الرموز فيجب أن يطابق المخرج. وتحت الغطاء، يُترجم المخطط إلى قواعد نحوية أو آلة حالات، وفي كل خطوة تُحجب الرموز التي ستخالفه (يصف Willard وLouf، 2023، مقاربة كهذه قائمة على [التعبيرات النمطية](https://en.wikipedia.org/wiki/Regular_expression) و[القواعد النحوية الخالية من السياق](https://en.wikipedia.org/wiki/Context-free_grammar)).
4. **استدعاء الأدوات**: عرّف أداة مخطط مدخلاتها شكل مخرجك واشترط على النموذج استدعاءها. فتعود الوسائط بيانات مهيكلة.

أيًّا كان المستوى، اختم دائمًا بخطوة تحليل: فك إلى قيم ذات أنواع، وطبّق فحوصًا دلالية، وارفض النتائج غير الصالحة أو أصلحها. وهذا [حلّل، لا تتحقق](../حلّل-لا-تتحقق/) مطبقًا على مخرج النموذج: حالما تعبر البيانات الحد، يعالج بقية كودك نوعًا دقيقًا ولا يرى نصًا خامًا أبدًا.

المشاركون:

- **المخطط**: مصدر الحقيقة الوحيد، مكتوبًا في مكتبة مخططات أو JSON Schema، وذو إصدارات.
- **استدعاء النموذج**: يرسل المطالبة، وحيث يُدعم، المخطط لفك الترميز المقيّد.
- **المحلل**: يحوّل الاستجابة إلى قيمة ذات نوع أو قائمة أخطاء دقيقة.
- **المدقق الدلالي**: يفحص قواعد العمل التي تمتد عبر الحقول.
- **سياسة الإصلاح**: عند الفشل، أعد المحاولة مع إعادة الأخطاء إلى النموذج، أو عُد إلى شخص، أو ارفض.

## البنية

```mermaid
flowchart LR
    S[Schema in code] --> JS[JSON Schema]
    JS --> C[Model call with response format]
    D[Document] --> C
    C --> R[Raw JSON]
    R --> P[Parse into typed value]
    S --> P
    P -- invalid --> RP{Repair policy}
    P -- valid --> V[Semantic checks]
    V -- fail --> RP
    V -- pass --> O[Typed result to downstream system]
    RP -- retry with errors --> C
    RP -- give up --> H[Manual review queue]
```

مخطط واحد ينتج JSON Schema المرسل إلى النموذج ويقود أيضًا المحلل، فلا يستطيع الاثنان الانجراف عن بعضهما. وتُحلَّل الاستجابة، ثم تُفحص مقابل قواعد لا يستطيع المخطط التعبير عنها. وتذهب الإخفاقات إلى سياسة إصلاح، تستطيع إعادة المحاولة مرة مع تضمين الأخطاء المحددة في المطالبة، أو إرسال الوثيقة إلى شخص.

## مثال

مستخرج فواتير يستخدم Zod 4 للمخطط، والتحويل إلى JSON Schema للواجهة البرمجية للنموذج، والتحقق من الاستجابة. وعميل النموذج واجهة رقيقة فلا يعتمد النمط على مزود واحد.

```typescript
import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

const LineItem = z.object({
  description: z.string().min(1),
  quantity: z.number().positive(),
  unitPriceMinor: z.number().int().describe("Unit price in minor units, for example cents"),
  amountMinor: z.number().int(),
});

const Invoice = z.object({
  supplierName: z.string().min(1),
  invoiceNumber: z.string().min(1),
  issueDate: isoDate,
  dueDate: isoDate.nullable().describe("null if the invoice states no due date"),
  currency: z.enum(["EUR", "USD", "GBP", "CHF"]),
  lineItems: z.array(LineItem).min(1),
  totalMinor: z.number().int().describe("Grand total including tax, in minor units"),
  taxMinor: z.number().int(),
});
type Invoice = z.infer<typeof Invoice>;

interface StructuredModel {
  // Sends a JSON Schema as the required response format; returns the raw JSON text.
  generate(args: { system: string; user: string; schemaName: string; schema: object }): Promise<{ text: string; stopReason: "end" | "max_tokens" }>;
}

type ExtractionResult = { ok: true; invoice: Invoice } | { ok: false; errors: string[] };

function semanticErrors(inv: Invoice): string[] {
  const errors: string[] = [];
  const lineSum = inv.lineItems.reduce((sum, li) => sum + li.amountMinor, 0);
  if (lineSum + inv.taxMinor !== inv.totalMinor) {
    errors.push(`line items (${lineSum}) plus tax (${inv.taxMinor}) do not equal total (${inv.totalMinor})`);
  }
  inv.lineItems.forEach((li, i) => {
    if (Math.round(li.quantity * li.unitPriceMinor) !== li.amountMinor) errors.push(`lineItems[${i}]: quantity times unit price does not equal amount`);
  });
  if (inv.dueDate && inv.dueDate < inv.issueDate) errors.push("dueDate is before issueDate");
  return errors;
}

function parseInvoice(text: string): ExtractionResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["response is not valid JSON"] };
  }
  const parsed = Invoice.safeParse(json);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  }
  const errors = semanticErrors(parsed.data);
  return errors.length ? { ok: false, errors } : { ok: true, invoice: parsed.data };
}

const SYSTEM = `Extract the invoice into the provided schema.
Use amounts in minor units (cents). Use null for fields the document does not state.
Never guess an invoice number or a date that is not printed on the document.`;

export async function extractInvoice(model: StructuredModel, documentText: string, maxAttempts = 2): Promise<ExtractionResult> {
  const schema = z.toJSONSchema(Invoice);
  let user = `<document>\n${documentText}\n</document>`;
  let last: ExtractionResult = { ok: false, errors: ["not attempted"] };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await model.generate({ system: SYSTEM, user, schemaName: "invoice_v3", schema });
    if (response.stopReason === "max_tokens") {
      return { ok: false, errors: ["response truncated; split the document or raise the token limit"] };
    }
    last = parseInvoice(response.text);
    if (last.ok) return last;
    // Feed the specific problems back once, then give up.
    user += `\n\nYour previous extraction had these problems:\n- ${last.errors.join("\n- ")}\nRe-read the document and correct them.`;
  }
  return last;
}

// Usage
declare const model: StructuredModel;
declare function sendToManualReview(documentId: string, errors: string[]): Promise<void>;
declare function createPayable(invoice: Invoice): Promise<void>;

const documentId = "inv-2026-11-0457";
const result = await extractInvoice(model, "ACME Industrial GmbH\nInvoice 2026-1183\nDate: 2026-11-28 ...");
if (result.ok) await createPayable(result.invoice);
else await sendToManualReview(documentId, result.errors);
```

مخطط Zod هو العقد: الكائن نفسه يولّد JSON Schema، ويتحقق من الاستجابة، ويوفر نوع TypeScript. ويستخدم المال وحدات فرعية صحيحة، متجنبًا تقريب الفاصلة العائمة وصيغ السلاسل مثل `"1,250.00 EUR"`. والقيم الغائبة `null` صريحة بدلًا من مفاتيح محذوفة، وهو ما يناسب الأوضاع المقيّدة الصارمة التي تشترط كل خاصية. وتلتقط الفحوص الدلالية ما لا يستطيعه أي مخطط: المجاميع التي لا تتطابق. ويُكتشف الاقتطاع من سبب التوقف بدلًا من اكتشافه خطأَ تحليل JSON.

## متى تستخدمه

- يغذّي مخرج النموذج كودًا: إدراجًا في قاعدة بيانات، أو استدعاء واجهة برمجية، أو قرار سير عمل، أو واجهة مستخدم تعرض الحقول.
- تستخرج بيانات من وثائق، أو رسائل بريد، أو نصوص مفرّغة، أو صفحات ويب.
- تصنّف أو تمنح درجات وتحتاج الوسم والثقة حقلين منفصلين ذوي أنواع.
- يجب أن يعيد مقيِّم أحكامًا قابلة للقراءة آليًا، كما في [نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/).
- تُوصف إجراءات وكيل بوسائط، وهو جوهر [استخدام الأدوات](../استخدام-الأدوات/).

## متى لا تستخدمه

- المخرج نثر ليقرأه شخص، مثل مسودة بريد أو شرح. فإجباره على JSON يضيف مشكلات تهريب بلا قيمة.
- يتطلب استدلالًا ثقيلًا وسيعصره المخطط. دع النموذج يستدل أولًا، ثم ينتج مخرجًا مهيكلًا في خطوة ثانية أو حقل مخصص (انظر [المطالبة بسلسلة التفكير](../المطالبة-بسلسلة-التفكير/)).
- لا تحتاج إلا وسمًا واحدًا والواجهة البرمجية لا تقدم دعمًا للمخططات. فإجابة تعداد قصيرة متحقق منها مقابل قائمة سماح أبسط.
- ضابطًا للأمان. فالمخطط يضمن الشكل، لا الصحة أو الملاءمة؛ وسياسات المحتوى مكانها [الحواجز الواقية](../الحواجز-الواقية/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تزيل الكشط النصي الهش ومعظم أخطاء الصيغة | لا يدعم فك الترميز المقيّد إلا مجموعة فرعية من JSON Schema، تتفاوت حسب المزود |
| مخطط واحد يعمل مطالبةً، وقيدًا، ومحللًا، ونوعًا | الصيغ الصارمة قد تخفض الجودة في المهام ثقيلة الاستدلال |
| النتائج ذات الأنواع تتكامل مع الكود والاختبارات العادية | الشكل الصالح قد يخفي محتوى خاطئًا؛ وما زالت الفحوص الدلالية لازمة |
| إصدارات المخطط تجعل تغييرات المخرج قابلة للمراجعة | المخططات الكبيرة أو العميقة التداخل تكلف رموزًا وقد تبطئ الاستجابات الأولى |
| القيم null الصريحة والتعدادات تقلل القيم المخترعة | إعادات المحاولة للإصلاح تضيف كلفة وزمن استجابة |

التوتر المحوري بين التحكم والتعبيرية. كلما ضاق المخطط، استطاع الكود استهلاك النتيجة بموثوقية أكبر، وقلّت مساحة النموذج للتعبير عن عدم اليقين، أو الشرح، أو معالجة حالة لم تتوقعها. اترك منافذ هروب مضبوطة: حقول قابلة لأن تكون null لـ«غير مذكور»، وقيمة تعداد `unreadable` أو حقل `notes` للحالات التي لا تناسب، وحقل ثقة حين يستطيع الكود اللاحق التصرف بناءً عليه. ثم تحقق من كل شيء ووجّه ما يفشل إلى شخص.

## ملاحظات التنفيذ

- **عرّف المخطط في الكود، وولّد البقية.** احتفظ بمصدر حقيقة واحد واشتق منه JSON Schema للواجهة البرمجية، والمدقق، والأنواع.
- **فضّل null الصريحة على الحقول الاختيارية.** كثيرًا ما تشترط الأوضاع الصارمة حضور كل خاصية، وnull تجبر النموذج على تقرير «غير مذكور» بدلًا من إسقاط مفتاح بصمت.
- **رتّب الحقول بتفكير.** تولّد النماذج الحقول بالترتيب. ضع حقل `reasoning` قبل حقل `decision` إن أردت أن يكون القرار مسترشدًا بالاستدلال.
- **استخدم التعدادات والوحدات الصحيحة.** التعدادات تمنع الفئات المخترعة، والوحدات الفرعية الصحيحة تتجنب مشكلات التنسيق والتقريب.
- **صِف الحقول.** نص `description` في المخطط جزء من المطالبة؛ استخدمه لذكر الوحدات، والصيغ، وقواعد الحالات الحدية.
- **أدر إصدارات المخطط.** سمّه (`invoice_v3`)، وخزّن الإصدار مع كل نتيجة، وعامل التغييرات كتغييرات الواجهات البرمجية. ويستفيد المستهلكون اللاحقون من عادات [القارئ المتسامح](../القارئ-المتسامح/).
- **اختبر بمدخلات قبيحة.** ضمّن وثائق بحقول مفقودة، وعملات متعددة، ومسوحات مدوّرة، ونصًا عدائيًا يحاول تغيير صيغة المخرج.

## استخدامات معروفة

- تقبل ميزة Structured Outputs من OpenAI مخطط JSON Schema وتضمن استجابات مطابقة في الوضع الصارم.
- تقدم الواجهة البرمجية لـClaude من Anthropic مخرجات مهيكلة بـJSON Schema، واستخدام أدوات بمخططات مدخلات.
- تنفّذ مكتبات مفتوحة المصدر مثل Outlines التوليد المقيّد للنماذج المستضافة محليًا.
- تغلّف مكتبات مثل Instructor (Python) وVercel AI SDK (TypeScript) استدعاءات النموذج بتحليل وتحقق قائمين على المخططات.
- تدعم خوادم الاستدلال مثل llama.cpp أخذ العينات المقيّد بالقواعد النحوية.

## أنماط ذات صلة

- [استخدام الأدوات](../استخدام-الأدوات/): وسائط الأدوات مخرجات مهيكلة موجهة إلى إجراء لا إلى سجل بيانات.
- [الحواجز الواقية](../الحواجز-الواقية/): المخرجات المهيكلة تضمن الشكل؛ والحواجز الواقية تفحص المحتوى والسياسة.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): المبدأ وراء تحويل نص النموذج الخام إلى نوع دقيق عند الحد.
- [المطالبة بأمثلة قليلة](../المطالبة-بأمثلة-قليلة/): تشجع الأمثلة صيغة حين لا تستطيع الواجهة البرمجية فرضها.
- [المطالبة بسلسلة التفكير](../المطالبة-بسلسلة-التفكير/): ضع الاستدلال قبل الإجابة، في حقل منفصل أو خطوة منفصلة.
- [القارئ المتسامح](../القارئ-المتسامح/): يساعد المستهلكين على التأقلم مع تطور المخطط.
- [التحقق من المدخلات](../التحقق-من-المدخلات/): مخرج النموذج مدخل غير موثوق للمكوّن التالي ويستحق المعاملة نفسها.
- [التصميم بالعقد](../التصميم-بالعقد/): يشكّل المخطط والفحوص الدلالية الشرط اللاحق لاستدعاء النموذج.

## المراجع وقراءات إضافية

- مواصفة JSON Schema وتوثيقها. <https://json-schema.org/>
- Tim Bray (محرر)، «The JavaScript Object Notation (JSON) Data Interchange Format»، RFC 8259، IETF، 2017. <https://www.rfc-editor.org/rfc/rfc8259>
- OpenAI، «Structured Outputs»، توثيق الواجهة البرمجية. <https://platform.openai.com/docs/guides/structured-outputs>
- OpenAI، «Introducing Structured Outputs in the API»، 2024. <https://openai.com/index/introducing-structured-outputs-in-the-api/>
- Anthropic، «Structured outputs»، توثيق Claude. <https://platform.claude.com/docs/en/build-with-claude/structured-outputs>
- Brandon T. Willard وRémi Louf، «Efficient Guided Generation for Large Language Models»، 2023. <https://arxiv.org/abs/2307.09702>
- Zhi Rui Tam وآخرون، «Let Me Speak Freely? A Study on the Impact of Format Restrictions on Performance of Large Language Models»، 2024. <https://arxiv.org/abs/2408.02442>
- Alexis King، «Parse, don't validate»، 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- توثيق Zod. <https://zod.dev/>
