---
title: الواجهة المنفصلة
slug: الواجهة-المنفصلة
category: enterprise-application
kind: pattern
summary: أعلن واجهة في حزمة وطبّقها في أخرى، حتى لا تعتمد الشيفرة التي تستخدم الواجهة أبدًا على الحزمة التي تطبّقها.
aliases:
  - الواجهة المنفصلة
  - Separated Interface
tags:
  - poeaa
  - modularity
  - dependency-management
  - interfaces
related:
  - مبدأ-عكس-التبعية
  - الإضافة
  - حقن-التبعيات
  - المعمارية-السداسية
  - البوابة
  - بديل-الخدمة
  - السجل
  - مبدأ-التبعيات-اللادورية
---
# الواجهة المنفصلة

## ملخص

تضع الواجهة المنفصلة واجهة في حزمة مختلفة عن تطبيقها. وعادةً تعيش الواجهة بجانب الشيفرة التي تستدعيها (كثيرًا النطاق)، ويعيش التطبيق في حزمة خارجية تعتمد على النطاق، لا العكس. ويحوّل النمط تبعية تشير في الاتجاه الخاطئ إلى واحدة تشير في الاتجاه الصحيح، دون تغيير ما يحدث وقت التشغيل.

## الغرض

تقليل الاقتران بين الحزم بترك العميل يعتمد فقط على واجهة يملكها، بينما يجلس التطبيق، وكل ما يجرّه التطبيق، في حزمة لا يستوردها العميل أبدًا.

## المشكلة

تخيّل وحدة فوترة داخل نظام تجارة أكبر. حين تُصدر فاتورة، يجب أن تسلّمها الفوترة إلى العميل. والتطبيق الأول البديهي: يستورد `InvoiceService` عميل البريد لدى الفريق، الذي يغلّف واجهة HTTP البرمجية لمزوّد بريد خارجي، ويستدعيه مباشرة.

بعد أشهر تصبح كلف ذلك الاستيراد مرئية:

- تعتمد حزمة الفوترة الآن على حزمة البريد، التي تعتمد على مكتبة HTTP، ومحرك قوالب، وتهيئة المزوّد. وبناء الفوترة أو اختبارها يعني بناء كل ذلك.
- تحتاج حزمة البريد `Invoice` لتصيير الرسالة، فتستورد الفوترة. فلديك الآن [دورة تبعية](https://en.wikipedia.org/wiki/Circular_dependency) بين حزمتين، وتبدأ أداة البناء أو المجمِّع في التحذير من الاستيرادات الدائرية. (يسمّي الفهرس هذا [التبعية الدائرية](../التبعية-الدائرية/).)
- يريد قسم المالية تسليم الفواتير عبر بوابة عملاء لبعض العملاء وبالبريد الورقي لآخرين. وكل قناة جديدة تعني تعديل الفوترة.
- تُرسل اختبارات الوحدة للفوترة بريدًا حقيقيًا أو ترقّع استيرادات الوحدات، وهذا هش.

لا تهتم قواعد العمل في الفوترة بكيف تسافر الفاتورة. تهتم بأن تُسلَّم وبأن تعرف مرجع التسليم. والتبعية تشير من الشيفرة المستقرة القيّمة نحو البنية التحتية المتقلبة، وهذا معكوس.

## السياق والقوى المؤثرة

- **للحزم اتجاهات تبعية.** تريد أن لا تعتمد الشيفرة المستقرة عالية القيمة (قواعد النطاق) على شيء متقلب، كما يقول [مبدأ التبعيات المستقرة](../مبدأ-التبعيات-المستقرة/).
- **ما زال يجب أن تذهب بعض الاستدعاءات إلى الخارج.** تحتاج شيفرة النطاق حقًا إرسال بريد، أو جلب أسعار صرف، أو كتابة ملفات.
- **الدورات غالية.** تعني الدورة بين الحزم أنها يجب أن تُبنى، وتُصدر، ويُستدل عليها معًا، وهو ما يمنعه [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/).
- **تتكاثر التطبيقات.** يريد الإنتاج، ومزيفات الاختبار، والمزوّدون البديلون كلٌّ تلبية العقد نفسه.
- **ما زال يجب أن ينشئ أحد التطبيق.** إزالة الاستيراد من العميل تعني أن مكانًا آخر في النظام يجب أن يعرف الصنف الملموس.
- **غير المباشرة تكلّف وقت قراءة.** «اذهب إلى التعريف» على واجهة يُظهر العقد، لا الشيفرة التي تعمل.

## الحل

عرّف واجهة للقدرة التي يحتاجها العميل، وضع تلك الواجهة في حزمة العميل (أو، حين يتشاركها عدة عملاء، في حزمة صغيرة خاصة). وضع التطبيق في حزمة مختلفة تعتمد على حزمة الواجهة. ووقت التشغيل يستقبل العميل نسخة من التطبيق، محددة النوع بالواجهة، من شيء خارج كليهما: وسيط مُنشئ موصول في جذر تركيب، أو مصنع، أو بحث [الإضافة](../الإضافة/)، أو [السجل](../السجل/).

المشاركون:

- **العميل**: الشيفرة التي تحتاج القدرة، مثل `InvoiceService` في حزمة الفوترة.
- **الواجهة المنفصلة**: العقد، مثل `InvoiceDelivery`، معلنًا حيث يستطيع العميل استيراده دون استيراد أي شيء آخر.
- **التطبيق**: صنف واحد أو أكثر في حزم أخرى، مثل `EmailInvoiceDelivery`، تستورد الواجهة وتطبّقها.
- **المجمِّع**: الشيفرة التي تختار تطبيقًا وتسلّمه إلى العميل. ويشير فاولر إلى أن هذا الاقتران المتبقي: يجب أن يعرف شيء ما الصنف الملموس، ويعمل النمط أفضل حين يكون ذلك الشيء مكانًا واحدًا في أقصى الخارج.

هذا نصف التحزيم من [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/). يقول المبدأ إن الوحدات عالية المستوى ينبغي ألا تعتمد على الوحدات منخفضة المستوى، وكلاهما ينبغي أن يعتمد على تجريدات يملكها الجانب عالي المستوى. والواجهة المنفصلة الحركة الملموسة التي تحققه في بنية مجلداتك، وهي الآلية خلف كل «منفذ» في [المعمارية السداسية](../المعمارية-السداسية/).

## البنية

```mermaid
flowchart LR
    subgraph billing["package: billing"]
        InvoiceService --> InvoiceDelivery["«interface» InvoiceDelivery"]
    end
    subgraph email["package: email-delivery"]
        EmailInvoiceDelivery
    end
    subgraph app["package: app (composition root)"]
        main
    end
    EmailInvoiceDelivery -. implements .-> InvoiceDelivery
    email --> billing
    app --> billing
    app --> email
```

تملك الفوترة الخدمة والواجهة معًا، ولا تستورد شيئًا من الحزم الأخرى. وتستورد حزمة تسليم البريد الفوترة لتطبيق الواجهة ولقراءة نوع `Invoice`. وتستورد حزمة التطبيق الاثنين وتصلهما. وكل سهم يشير نحو الفوترة، فيمكن ترجمة الفوترة، واختبارها، والاستدلال عليها بذاتها.

## مثال

يستخدم المثال مستودعًا أحاديًا لـTypeScript بثلاث حزم مساحة عمل. تُظهر مسارات الملفات في التعليقات أين تعيش كل قطعة؛ ومسارات الاستيراد هي المغزى.

تعلن حزمة الفوترة ما تحتاجه، بمفرداتها:

```typescript
// packages/billing/src/invoice.ts
export interface Invoice {
  readonly number: string;
  readonly customerEmail: string;
  readonly customerName: string;
  readonly totalCents: number;
  readonly currency: string;
  readonly dueDate: Date;
}

// packages/billing/src/invoice-delivery.ts  (the separated interface)
export interface DeliveryReceipt {
  readonly channel: "email" | "portal" | "post";
  readonly reference: string;
}

export interface InvoiceDelivery {
  deliver(invoice: Invoice): Promise<DeliveryReceipt>;
}

// packages/billing/src/invoice-service.ts
import type { Invoice } from "./invoice.js";
import type { InvoiceDelivery, DeliveryReceipt } from "./invoice-delivery.js";

export interface InvoiceLog {
  markIssued(invoiceNumber: string, receipt: DeliveryReceipt): Promise<void>;
}

export class InvoiceService {
  constructor(private readonly delivery: InvoiceDelivery, private readonly log: InvoiceLog) {}

  async issue(invoice: Invoice): Promise<DeliveryReceipt> {
    if (invoice.totalCents <= 0) throw new Error(`Invoice ${invoice.number} has no amount due`);
    const receipt = await this.delivery.deliver(invoice);
    await this.log.markIssued(invoice.number, receipt);
    return receipt;
  }
}

// packages/billing/src/index.ts
export type { Invoice } from "./invoice.js";
export type { InvoiceDelivery, DeliveryReceipt } from "./invoice-delivery.js";
export { InvoiceService, type InvoiceLog } from "./invoice-service.js";
```

لا شيء في الفوترة يذكر HTTP، أو مزوّدي البريد، أو القوالب. ويعيش التطبيق في حزمة تعتمد على الفوترة:

```typescript
// packages/email-delivery/src/email-invoice-delivery.ts
import type { Invoice, InvoiceDelivery, DeliveryReceipt } from "@acme/billing";

export interface EmailApiConfig {
  baseUrl: string;
  apiKey: string;
  fromAddress: string;
}

export class EmailInvoiceDelivery implements InvoiceDelivery {
  constructor(private readonly config: EmailApiConfig) {}

  async deliver(invoice: Invoice): Promise<DeliveryReceipt> {
    const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency })
      .format(invoice.totalCents / 100);

    const response = await fetch(new URL("/v1/messages", this.config.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.config.apiKey}` },
      body: JSON.stringify({
        from: this.config.fromAddress,
        to: invoice.customerEmail,
        subject: `Invoice ${invoice.number}`,
        text: `Hello ${invoice.customerName}, your invoice for ${amount} is due ${invoice.dueDate.toDateString()}.`,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Email provider rejected invoice ${invoice.number}: ${response.status}`);

    const { id } = (await response.json()) as { id: string };
    return { channel: "email", reference: id };
  }
}
```

حزمة التطبيق المكان الوحيد الذي يعرف الجانبين. تختار تطبيقًا وتحقنه:

```typescript
// packages/app/src/main.ts
import { InvoiceService, type InvoiceLog } from "@acme/billing";
import { EmailInvoiceDelivery } from "@acme/email-delivery";

declare const invoiceLog: InvoiceLog; // backed by the database in the real app

const delivery = new EmailInvoiceDelivery({
  baseUrl: "https://api.mail-provider.example",
  apiKey: "loaded-from-secret-store",
  fromAddress: "billing@acme.example",
});

const invoices = new InvoiceService(delivery, invoiceLog);

const receipt = await invoices.issue({
  number: "INV-2026-0042",
  customerEmail: "pat@example.com",
  customerName: "Pat",
  totalCents: 12_950,
  currency: "USD",
  dueDate: new Date("2026-12-31"),
});
console.log(receipt); // { channel: "email", reference: "msg_..." }
```

لا تحمّل اختبارات الفوترة حزمة البريد أبدًا. يكفي مزيف يطبّق الواجهة نفسها، وهذا نمط [بديل الخدمة](../بديل-الخدمة/):

```typescript
// packages/billing/test/invoice-service.test.ts
import { InvoiceService, type InvoiceDelivery, type Invoice } from "../src/index.js";

const sent: Invoice[] = [];
const fakeDelivery: InvoiceDelivery = {
  deliver: async (invoice) => {
    sent.push(invoice);
    return { channel: "email", reference: "test-1" };
  },
};
const service = new InvoiceService(fakeDelivery, { markIssued: async () => {} });
// await service.issue(sampleInvoice); then assert on sent
```

حين يطلب قسم المالية التسليم عبر البوابة، يذهب `PortalInvoiceDelivery` جديد إلى حزمته، ويختار جذر التركيب لكل عميل. ولا تتغير الفوترة، ولا تعرف أبدًا أن البوابة موجودة.

## متى تستخدمه

- حين تحتاج حزمة نطاق أو تطبيق استدعاء البنية التحتية (البريد، والمدفوعات، والتخزين، وواجهة برمجية لطرف ثالث) وتريد أن يبقى النطاق خاليًا من تبعيات تلك البنية التحتية.
- حين بدأت حزمتان تستوردان بعضهما، وتحتاج كسر الدورة.
- حين تتوقع عدة تطبيقات لقدرة واحدة: الإنتاج، ومزيفات الاختبار، والمورّدين البديلين.
- حين يكون التطبيق ثقيل البناء أو التحميل (برامج تشغيل أصلية، أو SDK كبيرة)، وتريد أن يُترجم العميل ويُختبر دونه.
- حين تنشر مكتبة أو إطار عمل وتريد أن يوفر أطراف ثالثة تطبيقات لعقود تعرّفها.

## متى لا تستخدمه

- حين يعيش العميل والتطبيق في الحزمة نفسها ويتغيران معًا دائمًا. فواجهة لا يفصلها عن تطبيقها الوحيد إلا ملف تضيف مراسم دون فك اقتران.
- حين تشير التبعية مسبقًا في الاتجاه الصحيح: شيفرة التطبيق التي تستدعي مكتبة مستقرة عامة الغرض (مكتبة تواريخ، أو محلِّل JSON) لا تحتاج واجهة خاصة.
- حين يكون هناك تطبيق واحد، ولا ألم في الاختبار، ولا تطبيق ثانٍ واقعي. فانتظر حتى يظهر أحدها؛ هذا [لن تحتاج إليه](../لن-تحتاج-إليه/).
- حين تعكس «الواجهة» ببساطة SDK مورّد طريقةً بطريقة. فذلك ينقل الاقتران فقط؛ عرّف العقد بمصطلحات العميل، أو غلّف المورّد في [البوابة](../البوابة/) أولًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تشير التبعيات نحو الشيفرة المستقرة؛ ويُبنى العميل ويُختبر وحده | نوع آخر، وكثيرًا حزمة أخرى، للتسمية والصيانة |
| يكسر دورات الحزم | ما زال يجب اختيار الصنف الملموس في مكان ما، ما يحتاج شيفرة توصيل أو حاوية |
| تستطيع تطبيقات كثيرة، بما فيها مزيفات الاختبار، تلبية عقد واحد | يأخذ التنقل من المستدعي إلى الشيفرة العاملة قفزة إضافية |
| العقد مصاغ بمفردات العميل، لا المورّد | الواجهة المصممة مبكرًا جدًا تميل إلى ملاءمة التطبيق الأول ولا شيء آخر |
| يمكن تبديل حزم التطبيق أو تحميلها انتقائيًا | يجب فرض حدود الحزم، وإلا سيستورد أحدهم التطبيق مباشرة |

التوتر المحوري بين فك الاقتران والمباشرة. تشتري كل واجهة منفصلة الاستقلال للعميل بكلفة تجريد إضافي وخطوة تجميع. والمكسب كبير حين يكون العميل قيّمًا ومستقرًا والتطبيق متقلبًا أو ثقيلًا، وهذا يصف تقريبًا كل استدعاء من النطاق إلى البنية التحتية. وهو قريب من الصفر حين يكون الجانبان صغيرين ويتغيران معًا. اسأل في أي اتجاه تريد أن يشير السهم، ولا تُدخل الواجهة إلا حيث يشير السهم الحالي في الاتجاه الخاطئ.

## ملاحظات التنفيذ

- **دع العميل يملك العقد.** سمِّ الطرق بمصطلحات العميل (`deliver(invoice)`)، لا بمصطلحات المزوّد (`postMessage(payload)`). فهذا يُبقي الواجهة مستقرة حين تغيّر المورّدين.
- **اختر أين تعيش الواجهة.** في حزمة العميل الافتراضي. وانقلها إلى حزمة عقود منفصلة صغيرة حين يستخدمها عدة عملاء غير مترابطين أو حين ينبغي ألا تعتمد التطبيقات على العميل كاملًا.
- **استخدم استيرادات الأنواع فقط.** في TypeScript، يضمن `import type` أن حزمة التطبيق لا تحتاج حزمة العميل إلا وقت الترجمة للواجهة، ما يُبقي الحزم صغيرة ويتجنب مفاجآت ترتيب التحميل.
- **افرض الحد.** تمنع قاعدة تدقيق (مثلًا، `import/no-restricted-paths` من eslint-plugin-import) أو فاحص تبعيات في التكامل المستمر أحدهم من استيراد التطبيق عائدًا إلى العميل.
- **أبقِ التجميع في مكان واحد.** [حقن التبعيات](../حقن-التبعيات/) عبر المُنشئات، الموصول في جذر تركيب واحد، أبسط مجمِّع. وتقرأ [الإضافة](../الإضافة/) التهيئة لاختيار التطبيق؛ ويتيح [السجل](../السجل/) أو [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/) للعميل البحث عنه، بكلفة تبعية مخفية.
- **أبقِ الواجهات ضيقة.** واجهة واحدة لكل قدرة يحتاجها العميل، لا واجهة واحدة لكل ما يقدّمه مورّد. هذا [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/).
- **لا تفصل كل صنف.** كائنات النطاق التي تستدعي كائنات نطاق أخرى في الحزمة نفسها لا تحتاج واجهة.

## استخدامات معروفة

- JDBC: تأتي واجهات `java.sql` (`Connection`، و`Statement`، و`ResultSet`) مع منصة Java، ويطبّقها برنامج تشغيل كل مورّد قاعدة بيانات في حزمة منفصلة. وتُترجم التطبيقات مقابل الواجهات فقط.
- SLF4J: تعتمد شيفرة التطبيقات والمكتبات على حزمة `slf4j-api`، ويُوفَّر تطبيق التسجيل (Logback، وLog4j، وغيرهما) منفصلًا وقت النشر.
- OpenTelemetry: تفصل المواصفة حزم الواجهة البرمجية التي تعتمد عليها المكتبات المزوَّدة بأدوات القياس عن حزم SDK التي تثبّتها التطبيقات لجمع القياسات عن بُعد وتصديرها فعلًا.
- توصي إرشادات مراجعة الشيفرة في Go بأن تنتمي الواجهات عمومًا إلى الحزمة التي تستخدم قيم نوع الواجهة، لا الحزمة التي تطبّقها، وهذا هو النمط عرفًا لغويًا.
- منافذ المعمارية السداسية واجهات منفصلة تملكها نواة التطبيق، مع محوّلات تطبّقها في حزم خارجية.

## أنماط ذات صلة

- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): المبدأ؛ والواجهة المنفصلة تقنية التحزيم التي تطبّقه.
- [الإضافة](../الإضافة/): تختار تطبيق الواجهة المنفصلة من التهيئة عند البدء بدلًا من الشيفرة.
- [حقن التبعيات](../حقن-التبعيات/): الطريقة الأشيع لتسليم التطبيق إلى العميل.
- [المعمارية السداسية](../المعمارية-السداسية/): تطبّق الواجهات المنفصلة منهجيًا منافذَ حول نواة التطبيق.
- [البوابة](../البوابة/): كثيرًا ما يكون التطبيق خلف الواجهة المنفصلة بوابة إلى نظام خارجي.
- [بديل الخدمة](../بديل-الخدمة/): تطبيق اختباري لواجهة منفصلة يزيل تبعية بطيئة أو غير متاحة.
- [السجل](../السجل/): طريقة ليجد العميل تطبيقًا وقت التشغيل دون استيراده.
- [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/): الواجهات المنفصلة الأداة القياسية لكسر دورات الحزم.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، «Separated Interface». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Separated Interface»، ملخص الفهرس على martinfowler.com. <https://martinfowler.com/eaaCatalog/separatedInterface.html>
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. مبدأ عكس التبعية ومبادئ الحزم، بما فيها مبدأ التبعيات اللادورية.
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017. مبادئ المكونات وقاعدة التبعية.
- Alistair Cockburn، «Hexagonal Architecture». <https://alistair.cockburn.us/hexagonal-architecture>
- Martin Fowler، «Inversion of Control Containers and the Dependency Injection pattern»، martinfowler.com، 2004. يناقش كيف تُجمَّع التطبيقات خلف الواجهات. <https://martinfowler.com/articles/injection.html>
- The Go Authors، «Go Code Review Comments»، قسم «Interfaces». <https://go.dev/wiki/CodeReviewComments>
- دليل مستخدم SLF4J. <https://www.slf4j.org/manual.html>
- OpenTelemetry، «Overview» (المواصفة)، تصف فصل الواجهة البرمجية عن SDK. <https://opentelemetry.io/docs/specs/otel/overview/>
- ويكيبيديا، «Dependency inversion principle». <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
