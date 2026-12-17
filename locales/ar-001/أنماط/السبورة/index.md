---
title: السبورة
slug: السبورة
category: architecture
kind: pattern
summary: دع عدة مكوّنات متخصصة مستقلة تتعاون على مشكلة لا حل حتميًا معروفًا لها بقراءة النتائج الجزئية وتحسينها على مخزن بيانات مشترك، بتوجيه من مكوّن تحكم.
aliases:
  - السبورة
  - نظام السبورة
  - معمارية السبورة
  - Blackboard
  - Blackboard system
  - Blackboard architecture
tags:
  - architecture-style
  - artificial-intelligence
  - problem-solving
  - shared-data
related:
  - الوسيط
  - المراقب
  - محرك-القواعد
  - الأنابيب-والمرشحات
  - قاعدة-البيانات-المشتركة
  - الاستراتيجية
  - المعمارية-الموجهة-بالأحداث
  - قناة-النشر-والاشتراك
---
# السبورة

## ملخص

يحل نمط السبورة المشكلات التي لا خوارزمية ثابتة لها بترك مجموعة من المتخصصين المستقلين (مصادر المعرفة) يعملون على بنية بيانات مشتركة (السبورة). يراقب كل متخصص السبورة، ويساهم بحل جزئي حين يستطيع، ويبني على ما نشره الآخرون. ويقرر مكوّن تحكم أي متخصص يتصرف بعد ذلك. ويظهر الحل خطوة خطوة، انتهازيًا، من مساهمات جزئية كثيرة.

## أسماء أخرى

[نظام السبورة](https://en.wikipedia.org/wiki/Blackboard_system)، ومعمارية السبورة.

## الغرض

جمع معرفة عدة مكوّنات مستقلة متخصصة لبناء حل تقريبي أو بأفضل جهد لمشكلة استراتيجية حلها غير معروفة مسبقًا، حيث يعتمد ترتيب خطوات المعالجة على البيانات والنتائج الوسيطة.

## المشكلة

يستقبل فريق الحسابات الدائنة 40,000 فاتورة مورّدين ممسوحة ضوئيًا شهريًا. يحوّل التعرف الضوئي على الحروف (OCR) كل مسح إلى نص بمواضع، لكن التخطيطات تتفاوت بشدة: آلاف المورّدين، وعشرات اللغات، وملاحظات مكتوبة بخط اليد، وأختام فوق الإجماليات، وصفحات مدوّرة.

كانت المحاولة الأولى للفريق خط معالجة ثابتًا: اعثر على المورّد، ثم رقم الفاتورة، ثم التاريخ، ثم البنود، ثم الإجمالي. ويفشل باستمرار لأن الترتيب الصحيح يعتمد على المستند. فأحيانًا يكون اسم المورّد غير مقروء، لكن رقم الحساب المصرفي يحدد المورّد بشكل فريد، ومعرفة المورّد تخبرك أين يضع قالبه رقم الفاتورة. وأحيانًا يكون الإجمالي ملطخًا، لكن جمع البنود يستعيده، ثم يؤكد الإجمالي المستعاد أي أمرَي الشراء المرشحين يطابق. وأحيانًا يختلف مستخرجان على التاريخ، ولا يحسم الأمر إلا مطابقة أمر الشراء (PO).

لا تعرف خوارزمية واحدة كيف تقرأ كل فاتورة. لكن هناك قطعًا كثيرة من الخبرة الجزئية، كلٌّ منها موثوق في مجاله: مطابق حسابات مصرفية، ومحدد مواقع القوالب، ومحلل تواريخ، وقارئ جداول البنود، وفاحص حسابي، ومطابق أوامر شراء. والمشكلة كيف تتيح لها التعاون حين لا يستطيع أحد أن يقول مسبقًا أيها ينبغي أن يبدأ، وحين قد تفتح مخرجات كلٍّ منها أو تناقض مخرجات غيره.

## السياق والقوى المؤثرة

- **لا توجد استراتيجية حل حتمية.** يعتمد ترتيب الخطوات على ما تكشفه البيانات على طول الطريق.
- **الخبرة متنوعة وجزئية.** كل متخصص يعرف قليلًا؛ ولا أحد يعرف ما يكفي وحده.
- **النتائج الوسيطة غير مؤكدة.** تحمل الفرضيات مستويات ثقة وقد تُراجع أو تُناقض.
- **ينبغي أن يكون المتخصصون مستقلين.** تريد إضافة مستخرج جديد الشهر القادم دون تحرير الآخرين.
- **الحوسبة محدودة.** لا تستطيع تشغيل كل متخصص على كل فرضية إلى الأبد؛ تحتاج إلى تركيز الجهد حيث يُثمر.
- **«الجيد بما يكفي» مقبول.** تريد أفضل إجابة متاحة ضمن ميزانية، مع إشارة لمتى يجب أن ينظر إنسان.

## الحل

افصل نظام حل المشكلات إلى ثلاثة أنواع من المكوّنات، كما هو موصوف في *Pattern-Oriented Software Architecture* (POSA1) وفي مسح إتش. بيني ني لأنظمة السبورة:

- **السبورة**: مخزن بيانات مركزي منظم يحمل الحالة الحالية للحل: المدخلات الخام، والفرضيات على عدة مستويات تجريد (للفاتورة: رموز نصية، وحقول، وبنود، ومورّد مطابق، ومستند مسوّى)، وقيم ثقتها. وهي الطريقة الوحيدة التي تتواصل بها المكوّنات.
- **مصادر المعرفة**: متخصصون مستقلون. لكلٍّ منهم جزء شرط (متى أستطيع المساهمة، بالنظر إلى ما على السبورة؟) وجزء فعل (اقرأ بعض المداخل، وانشر فرضيات جديدة أو منقحة). ولا تستدعي مصادر المعرفة بعضها بعضًا أبدًا ولا تعرف أي غيرها موجود.
- **مكوّن التحكم**: يشغّل الحلقة. يراقب السبورة، ويجد مصادر المعرفة التي تصح شروطها حاليًا، ويختار أيها يشغّل بعد ذلك وفق استراتيجية (أعلى مكسب متوقع، أو الأرخص أولًا، أو التركيز على أضعف حقل)، ويقرر متى يتوقف: حل واثق بما يكفي، أو لا مصادر معرفة قابلة للتطبيق، أو ميزانية مستنفدة.

الفكرة الأساسية **الاستدلال الانتهازي**: تُختار الخطوة التالية وقت التشغيل، بناءً على الحالة الحالية، بدلًا من تثبيتها في الشيفرة. ونشأت المعمارية في نظام فهم الكلام Hearsay-II في جامعة كارنيغي ميلون في السبعينيات، حيث تعاونت مصادر معرفة للصوتيات، والفونيمات، والمقاطع، والكلمات، والنحو على بنية فرضيات مشتركة.

كيف يختلف عن الأنماط المشابهة:

- في [الأنابيب والمرشحات](../الأنابيب-والمرشحات/)، ترتيب الخطوات ثابت والبيانات تتدفق في اتجاه واحد. وعلى السبورة، يظهر الترتيب من البيانات.
- يوجّه [الوسيط](../الوسيط/) التفاعلات بين زملاء يعرفون أهدافهم. ويجدول مكوّن التحكم في السبورة متخصصين لا يعرفون إلا الحالة المشتركة.
- مع [المراقب](../المراقب/) أو [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/)، يتفاعل كل مشترك مع كل حدث ذي صلة. وعلى السبورة، يختار مكوّن التحكم أي المتخصصين القابلين للتطبيق يعمل فعلًا، وهذا ما يُبقي البحث مركّزًا.
- [محرك القواعد](../محرك-القواعد/) قريب وثيق: قواعده تشبه مصادر معرفة دقيقة الحبيبات وجدول أعماله يشبه مكوّن التحكم. ومصادر معرفة السبورة عادةً أخشن، برامج اعتباطية (نموذج تعلم آلي، أو بحث في قاعدة بيانات)، والسبورة تحمل فرضيات منظمة متعددة المستويات.
- [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/) تخزين مشترك بين التطبيقات للتكامل، بلا حلقة تحكم ولا مفهوم للفرضيات.

## البنية

```mermaid
flowchart TB
    C[Control component<br/>select, run, stop] -->|activates| KS1
    C -->|activates| KS2
    C -->|activates| KS3
    C -->|activates| KS4
    C -. inspects .-> BB
    subgraph KSs [Knowledge sources]
      KS1[Bank account matcher]
      KS2[Template locator]
      KS3[Line item reader]
      KS4[Total reconciler]
    end
    KS1 <-->|read / post hypotheses| BB[(Blackboard<br/>tokens, fields,<br/>line items, supplier)]
    KS2 <--> BB
    KS3 <--> BB
    KS4 <--> BB
```

يفحص مكوّن التحكم السبورة مرارًا، ويسأل كل مصدر معرفة هل يستطيع المساهمة، ويرتب المرشحين، ويشغّل أفضلهم. ويقرأ مصدر المعرفة ذلك المداخل التي يحتاجها وينشر فرضيات جديدة، قد تجعل مصادر معرفة أخرى قابلة للتطبيق. وتنتهي الحلقة حين يكون الحل جيدًا بما يكفي أو لا يمكن فعل المزيد. ولا تلمس مصادر المعرفة إلا السبورة؛ وكل التنسيق يتدفق عبر مكوّن التحكم.

## مثال

تقرأ نسخة TypeScript هذه فواتير المورّدين. تحمل السبورة فرضيات حقول بقيم ثقة؛ وتعلن مصادر المعرفة متى تنطبق وما تنشره؛ ويشغّل المتحكم أكثرها وعدًا حتى تُحسم الفاتورة أو تنفد الميزانية.

```typescript
type FieldName = "supplierId" | "invoiceNumber" | "invoiceDate" | "total" | "poNumber";

interface Hypothesis<T = string | number> {
  value: T;
  confidence: number; // 0..1
  source: string;
}

export class InvoiceBlackboard {
  readonly fields = new Map<FieldName, Hypothesis>();
  lineItems: { description: string; amountCents: number }[] | undefined;
  private version = 0;

  constructor(readonly ocrText: string) {}

  get revision(): number { return this.version; }

  /** Post a hypothesis; keep it only if it beats what is already there. */
  post(field: FieldName, hypothesis: Hypothesis): boolean {
    const current = this.fields.get(field);
    if (current && current.confidence >= hypothesis.confidence) return false;
    this.fields.set(field, hypothesis);
    this.version++;
    return true;
  }

  setLineItems(items: { description: string; amountCents: number }[]): void {
    this.lineItems = items;
    this.version++;
  }

  confidenceOf(field: FieldName): number {
    return this.fields.get(field)?.confidence ?? 0;
  }
}

export interface KnowledgeSource {
  readonly name: string;
  /** Can I add something now? Return an estimated benefit (0 = not applicable). */
  canContribute(bb: InvoiceBlackboard): number;
  contribute(bb: InvoiceBlackboard): Promise<void>;
}

const REQUIRED: FieldName[] = ["supplierId", "invoiceNumber", "invoiceDate", "total"];

export class InvoiceController {
  constructor(private readonly sources: KnowledgeSource[], private readonly maxSteps = 25) {}

  async solve(bb: InvoiceBlackboard): Promise<{ resolved: boolean; steps: string[] }> {
    const steps: string[] = [];
    const lastRunAt = new Map<string, number>(); // revision at which each source last ran

    for (let i = 0; i < this.maxSteps; i++) {
      if (REQUIRED.every((f) => bb.confidenceOf(f) >= 0.9)) return { resolved: true, steps };

      // Skip sources that already ran against the current state: they would add nothing new.
      const candidates = this.sources
        .filter((ks) => lastRunAt.get(ks.name) !== bb.revision)
        .map((ks) => ({ ks, benefit: ks.canContribute(bb) }))
        .filter((c) => c.benefit > 0)
        .sort((a, b) => b.benefit - a.benefit);

      const next = candidates[0];
      if (!next) break; // nothing applicable: stop and hand over to a human
      lastRunAt.set(next.ks.name, bb.revision);
      await next.ks.contribute(bb);
      steps.push(next.ks.name);
    }
    return { resolved: REQUIRED.every((f) => bb.confidenceOf(f) >= 0.9), steps };
  }
}
```

أربعة مصادر معرفة، يعرف كلٌّ منها شيئًا واحدًا. لا يستدعي أي منها غيره؛ كلٌّ منها يقرأ وينشر فقط.

```typescript
interface SupplierDirectory {
  byIban(iban: string): Promise<{ id: string; invoiceNumberPattern: RegExp } | undefined>;
}
interface PurchaseOrders {
  openOrdersFor(supplierId: string): Promise<{ poNumber: string; totalCents: number }[]>;
}

const bankAccountMatcher = (directory: SupplierDirectory): KnowledgeSource => ({
  name: "bank-account-matcher",
  canContribute: (bb) => (bb.confidenceOf("supplierId") < 0.9 && /IBAN/i.test(bb.ocrText) ? 0.8 : 0),
  async contribute(bb) {
    const iban = bb.ocrText.match(/IBAN[:\s]*([A-Z]{2}\d{2}[A-Z0-9 ]{10,30})/i)?.[1]?.replace(/\s/g, "");
    const supplier = iban ? await directory.byIban(iban) : undefined;
    if (supplier) bb.post("supplierId", { value: supplier.id, confidence: 0.97, source: this.name });
  },
});

const templateLocator = (directory: SupplierDirectory, ibanOf: (text: string) => string | undefined): KnowledgeSource => ({
  name: "template-locator",
  // Only useful once we know the supplier: its template says where the invoice number is.
  canContribute: (bb) => (bb.confidenceOf("supplierId") >= 0.9 && bb.confidenceOf("invoiceNumber") < 0.9 ? 0.7 : 0),
  async contribute(bb) {
    const iban = ibanOf(bb.ocrText);
    const supplier = iban ? await directory.byIban(iban) : undefined;
    const match = supplier ? bb.ocrText.match(supplier.invoiceNumberPattern) : null;
    if (match?.[0]) bb.post("invoiceNumber", { value: match[0], confidence: 0.95, source: this.name });
  },
});

const genericDateParser: KnowledgeSource = {
  name: "generic-date-parser",
  canContribute: (bb) => (bb.confidenceOf("invoiceDate") < 0.6 ? 0.4 : 0),
  async contribute(bb) {
    const iso = bb.ocrText.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    if (iso) bb.post("invoiceDate", { value: iso[0], confidence: 0.92, source: this.name });
  },
};

const totalReconciler = (orders: PurchaseOrders): KnowledgeSource => ({
  name: "total-reconciler",
  // Recover or confirm the total from line items, then use it to pick the matching PO.
  canContribute: (bb) =>
    bb.lineItems && bb.confidenceOf("supplierId") >= 0.9 && bb.confidenceOf("total") < 0.9 ? 0.9 : 0,
  async contribute(bb) {
    const sum = bb.lineItems!.reduce((s, li) => s + li.amountCents, 0);
    const candidates = await orders.openOrdersFor(String(bb.fields.get("supplierId")!.value));
    const po = candidates.find((c) => c.totalCents === sum);
    bb.post("total", { value: sum, confidence: po ? 0.98 : 0.75, source: this.name });
    if (po) bb.post("poNumber", { value: po.poNumber, confidence: 0.98, source: this.name });
  },
});
```

التوصيل والاستخدام. سينشر قارئ بنود (غير معروض) `lineItems` بالطريقة نفسها.

```typescript
declare const directory: SupplierDirectory;
declare const purchaseOrders: PurchaseOrders;
declare const lineItemReader: KnowledgeSource;
declare function ocr(scanPath: string): Promise<string>;

const ibanOf = (text: string) =>
  text.match(/IBAN[:\s]*([A-Z]{2}\d{2}[A-Z0-9 ]{10,30})/i)?.[1]?.replace(/\s/g, "");

const controller = new InvoiceController([
  bankAccountMatcher(directory),
  templateLocator(directory, ibanOf),
  genericDateParser,
  lineItemReader,
  totalReconciler(purchaseOrders),
]);

const board = new InvoiceBlackboard(await ocr("/scans/2026-12/inv-88213.pdf"));
const { resolved, steps } = await controller.solve(board);

console.log(steps.join(" -> "));
if (resolved) console.log("auto-posted:", Object.fromEntries(board.fields));
else console.log("sent to review queue with partial fields:", Object.fromEntries(board.fields));
```

ترتيب التنفيذ غير مكتوب في أي مكان. ففي فاتورة يعمل مطابق الحساب المصرفي أولًا، ما يمكّن محدد مواقع القوالب؛ وفي أخرى، تأتي البنود أولًا ويستعيد المسوّي الإجمالي ويطابق أمر الشراء معًا. وإضافة متخصص جديد، مثل مطابق رقم ضريبة القيمة المضافة، تعني كتابة كائن واحد وإضافته إلى القائمة.

## متى تستخدمه

- حين لا تحل خوارزمية معروفة المشكلة مباشرة، ويعتمد أفضل تسلسل للخطوات على النتائج الوسيطة.
- حين تساهم عدة مكوّنات متخصصة مطورة باستقلال (استدلالات، ونماذج، وعمليات بحث) كلٌّ منها بمعرفة جزئية.
- حين تكون النتائج الوسيطة غير مؤكدة وقد تُحسَّن، أو تُجمع، أو تُنقض.
- حين تكون الإجابة التقريبية بمستوى ثقة مقبولة، وتحتاج إلى تقرير متى تسلّم لإنسان.
- حين تتوقع مواصلة إضافة المتخصصين أو استبدالهم، وربما تبنيهم فرق مختلفة أو بتقنيات مختلفة.
- أمثلة: تفسير الإشارات، ودمج المستشعرات، وفهم المستندات، والتشخيص، والتخطيط، وأنظمة الذكاء الاصطناعي متعددة الوكلاء التي تتشارك ذاكرة عاملة.

## متى لا تستخدمه

- حين توجد خوارزمية حتمية. اكتبها؛ ستكون أسرع، وأبسط، وأسهل تحققًا.
- حين تعمل الخطوات دائمًا بالترتيب نفسه. استخدم [الأنابيب والمرشحات](../الأنابيب-والمرشحات/).
- حين لا تحتاج إلا إلى أن تتفاعل المكوّنات مع الأحداث باستقلال، دون جدولة مركزية؛ فاستخدم [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/).
- حين يجب أن تكون النتائج قابلة لإعادة الإنتاج بدقة وقابلة للتدقيق خطوة خطوة، ولا تستطيع تحمّل تدفق تحكم معتمد على البيانات.
- حين تكون المعرفة مجموعة مسطحة من قواعد الشرط والفعل على حقائق؛ فـ[محرك القواعد](../محرك-القواعد/) يمنحك ذلك بشيفرة مخصصة أقل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعالج المشكلات التي لا استراتيجية حل ثابتة لها | صعب الاختبار: ترتيب التنفيذ يتفاوت مع البيانات |
| مصادر المعرفة مستقلة وسهلة الإضافة | استراتيجية التحكم صعبة التصميم والضبط |
| يدعم الفرضيات الجزئية، وغير المؤكدة، والمتنافسة | ضمانات ضعيفة: قد يتوقف دون حل جيد |
| يستطيع المتخصصون المختلفون استخدام تقنيات مختلفة | يصبح مخزن البيانات المركزي نقطة تزاحم تحت التزامن |
| ينتج أثرًا لكيفية الوصول إلى النتيجة | يربط مخطط السبورة كل مصدر معرفة به |
| يدعم التوقف الرشيق عند «الجيد بما يكفي» | كثيرًا ما يكون أبطأ من خوارزمية مخصصة للمشكلة نفسها |

التوتر المحوري بين المرونة والقابلية للتنبؤ. فالتحكم الانتهازي هو ما يتيح للنظام حل مشكلات لم يستطع أحد كتابة نصها مسبقًا، وهو أيضًا ما يجعل السلوك صعب التنبؤ، والاختبار، والشرح. وتستعيد بعض القابلية للتنبؤ باستراتيجية تحكم متعمدة، وميزانية خطوات، وأثر كامل لأي مصدر معرفة نشر ماذا. فإن وجدت نفسك تكتب استراتيجية تحكم تختار دائمًا الترتيب نفسه، فلديك خط معالجة متنكر.

## ملاحظات التنفيذ

- **صمّم مخطط السبورة بعناية.** إنه العقد المشترك. نظّمه في مستويات تجريد (مدخلات خام، وخصائص، وحقول، وحل) وضمّن الثقة والمصدر في كل مدخل.
- **اجعل مصادر المعرفة قرّاءً وناشرين خالصين.** لا حالة مخفية بين التفعيلات، ولا استدعاءات بعضها لبعض. وهذا يُبقيها قابلة للاختبار: أعدّ سبورة، وشغّل مصدرًا واحدًا، وأكّد على ما نشره.
- **أبقِ استراتيجية التحكم صريحة وقابلة للتبديل.** الترتيب حسب المنفعة المقدّرة، أو حسب الكلفة، أو حسب أضعف حقل كائنات [الاستراتيجية](../الاستراتيجية/) مختلفة؛ جرّبها.
- **امنع الحلقات.** تتبّع أي المصادر عملت على أي مراجعة، كما يفعل المثال، وإلا سيُختار إلى الأبد مصدر لا ينشر شيئًا.
- **ضع ميزانية وتوقف.** حدّد سقفًا للخطوات أو الوقت، وعرّف ما يعنيه «الجيد بما يكفي» لكل حقل.
- **عالج التزامن عن قصد.** تشغيل مصادر المعرفة بالتوازي يحتاج إلى مداخل مرقّمة الإصدار أو فحوص متفائلة حتى لا يكتب مصدران فوق عمل بعضهما بشكل أعمى.
- **سجّل كل شيء.** تسلسل التفعيلات والمنشورات هو التفسير للنتيجة، وأنفع أداة تصحيح ستملكها.

## استخدامات معروفة

- قدّم Hearsay-II، نظام فهم الكلام المطوّر في جامعة كارنيغي ميلون في السبعينيات، المعمارية.
- فسّر HASP/SIAP، الذي وصفته ني، إشارات السونار لتتبع السفن في المحيط باستخدام سبورة من الفرضيات.
- عمّمت BB1 وأطر عمل مشابهة تحكم السبورة للتخطيط ومهام ذكاء اصطناعي أخرى.
- يقدّم POSA1 نظام تعرف على الكلام مثالًا عمليًا على النمط.
- تطبّق فضاءات الصفوف مثل Linda وJavaSpaces نموذج تنسيق ذي صلة بالذاكرة المشتركة، دون مكوّن التحكم المركزي.

## أنماط ذات صلة

- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): البديل ثابت الترتيب للمشكلات المعروف تسلسل معالجتها.
- [الوسيط](../الوسيط/): يمركز التفاعل بين المكوّنات، لكنه يوجّه الاستدعاءات بدلًا من جدولة متخصصين على حالة مشتركة.
- [المراقب](../المراقب/): كثيرًا ما تراقب مصادر المعرفة السبورة بهذه الطريقة، لكن مكوّن التحكم يقرر أي تفاعل يعمل فعلًا.
- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): تفاعل منفصل مع الأحداث، دون جدولة مركزية أو فرضيات مشتركة.
- [محرك القواعد](../محرك-القواعد/): قواعد شرط وفعل دقيقة الحبيبات مع جدول أعمال؛ شكل متخصص من الفكرة نفسها.
- [الاستراتيجية](../الاستراتيجية/): طريقة نظيفة لجعل سياسة الاختيار في مكوّن التحكم قابلة للتبديل.
- [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/): تخزين مشترك للتكامل، دون حلقة التحكم.
- [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/): تتفاعل المكوّنات باستقلال مع الأحداث، بلا مجدول مركزي.

## المراجع وقراءات إضافية

- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. نمط «Blackboard». <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Lee D. Erman وFrederick Hayes-Roth وVictor R. Lesser وD. Raj Reddy، «The Hearsay-II Speech-Understanding System: Integrating Knowledge to Resolve Uncertainty»، *ACM Computing Surveys* 12(2)، 1980. <https://doi.org/10.1145/356810.356816>
- H. Penny Nii، «Blackboard Systems, Part One: The Blackboard Model of Problem Solving and the Evolution of Blackboard Architectures»، *AI Magazine* 7(2)، 1986.
- Robert Engelmore وTony Morgan (محرران)، *Blackboard Systems*، Addison-Wesley، 1988.
- David Garlan وMary Shaw، «An Introduction to Software Architecture»، التقرير التقني لجامعة كارنيغي ميلون CMU-CS-94-166، 1994. يناقش المستودعات والسبورات أسلوبًا معماريًا. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- ويكيبيديا، «Blackboard (design pattern)». <https://en.wikipedia.org/wiki/Blackboard_(design_pattern)>
- ويكيبيديا، «Blackboard system». <https://en.wikipedia.org/wiki/Blackboard_system>
