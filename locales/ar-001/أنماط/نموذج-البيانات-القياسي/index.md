---
title: نموذج البيانات القياسي
slug: نموذج-البيانات-القياسي
category: enterprise-integration
kind: pattern
summary: عرّف صيغة بيانات واحدة مستقلة عن التطبيقات للرسائل المتبادلة بين الأنظمة، حتى يترجم كل نظام فقط من تلك الصيغة وإليها بدلًا من صيغة كل نظام آخر.
aliases:
  - نموذج البيانات القانوني
  - النموذج القانوني
  - نموذج البيانات المشترك
  - نموذج بيانات المؤسسة
  - Canonical Data Model
  - Canonical Model
  - Common Data Model
  - Enterprise Data Model
tags:
  - messaging
  - message-transformation
  - data-modeling
  - integration
related:
  - المُطبِّع
  - مترجم-الرسائل
  - السياق-المحدود
  - اللغة-المنشورة
  - طبقة-مكافحة-الفساد
  - القارئ-المتسامح
  - العقود-الموجهة-من-المستهلك
  - ناقل-الرسائل
---
# نموذج البيانات القياسي

## ملخص

نموذج البيانات القانوني صيغة مشتركة مستقلة عن التطبيقات للبيانات التي تتبادلها الأنظمة. يترجم كل تطبيق بين نموذجه الداخلي والنموذج القانوني، ولا يترجم أبدًا مباشرة إلى صيغة تطبيق آخر. فمع N تطبيقًا تحتاج نحو 2N مترجمًا بدلًا من ما يصل إلى N × (N − 1)، وإضافة تطبيق تعني كتابة مترجمات لصيغة واحدة، لا لصيغ كل الآخرين.

## أسماء أخرى

النموذج القانوني، ونموذج البيانات المشترك، ونموذج بيانات المؤسسة (حين يكون نطاقه مؤسسة كاملة)، ونموذج المعلومات المشترك.

## الغرض

تقليل التبعيات بين التطبيقات المتكاملة التي تستخدم صيغ بيانات مختلفة، بإدخال صيغة وسيطة يتفق عليها الجميع ولا يملكها أيٌّ منهم.

## المشكلة

يشغّل تاجر تجزئة متوسط الحجم متجرًا إلكترونيًا، ونظام نقاط بيع في متاجره، ونظام إدارة مستودعات، ونظام [تخطيط موارد المؤسسات](https://en.wikipedia.org/wiki/Enterprise_resource_planning) (ERP) للمالية، وأداة إدارة علاقات العملاء (CRM). ولكلٍّ مفهومه للطلب. يخزّن المتجر الأسعار سلاسل عشرية بحقل عملة. ويستخدم نظام نقاط البيع سنتات صحيحة ويفترض اليورو. ولـERP بنية ترويسة وأسطر بأرقام عملاء خاصة به. ويهتم المستودع بالـSKU والكميات ولا شيء عن الأسعار.

بُنيت التكاملات الأولى نقطة إلى نقطة. يرسل المتجر الطلبات إلى ERP بصيغة ERP وإلى المستودع بصيغة المستودع. ويفعل نظام نقاط البيع الشيء نفسه، بزوج مترجماته الخاص. ثم يريد CRM الطلبات من القناتين، فيظهر مترجمان آخران. وخمسة أنظمة يتبادل كلها الطلبات قد تحتاج ما يصل إلى 20 ترجمة موجهة، وكل تغيير صيغة في نظام واحد يتموج في كل مترجم يمسه. وحين يُستبدل ERP، يكتشف الفريق إحدى عشرة قطعة شيفرة تنتج رسائل بصيغة ERP، تملكها أربعة فرق.

منطق الترجمة ليس صعبًا. المشكلة شكله: شبكة من التبعيات الثنائية يتسرب فيها النموذج الداخلي لكل نظام إلى شيفرة تكامل كل أحد آخر.

## السياق والقوى المؤثرة

- **تحتفظ التطبيقات بنماذجها.** لن تتبنى البرمجيات الجاهزة، والأنظمة القديمة، والمنتجات المستحوذ عليها نموذجًا داخليًا مشتركًا، وينبغي ألا تضطر إلى ذلك.
- **الترجمة الثنائية تتوسع بشكل سيئ.** ينمو عدد المترجمات الممكنة مع مربع عدد التطبيقات.
- **ينبغي أن يكون استبدال نظام محليًا.** تريد تبديل ERP دون إعادة كتابة كل تكامل يمسه.
- **الصيغة المشتركة عقد مشترك.** يعتمد عليها الجميع، فتغييرها مكلف ويحتاج حوكمة.
- **الاتفاق صعب.** تعني الأقسام المختلفة فعلًا أشياء مختلفة بـ«العميل» أو «الطلب». والنموذج الذي يحاول إرضاءها كلها قد يصبح ضخمًا ومبهمًا.
- **للقفزات الإضافية كلفة.** ترجمتان بدلًا من واحدة تضيف وقت معالجة ومكانًا آخر للعلل.

## الحل

صمّم صيغة بيانات، مستقلة عن أي تطبيق مشارك، لكل نوع من رسائل العمل التي تعبر حدود الأنظمة: `Order`، و`Customer`، و`Shipment`، وهكذا. وانشرها مخططًا بدلالات واضحة: الوحدات، والعملات، والمناطق الزمنية، ومخططات المعرّفات، والحقول المطلوبة والاختيارية. وكل تطبيق يرسل رسالة يترجم من نموذجه الداخلي إلى الصيغة القانونية؛ وكل تطبيق يتلقى واحدة يترجم من الصيغة القانونية إلى نموذجه الداخلي. ولا ترى البنية التحتية للمراسلة، والموجّهات، والخدمات المشتركة إلا رسائل قانونية.

المشاركون:

- **المخطط القانوني**: صيغ الرسائل المتفق عليها، ذات إصدارات وموثقة، كثيرًا معبَّرًا عنها بـJSON Schema، أو Apache Avro، أو Protocol Buffers، أو XML Schema.
- **مترجمات التطبيقات**: [مترجم الرسائل](../مترجم-الرسائل/) داخل واحد وصادر واحد لكل تطبيق ونوع رسالة، تعيش عادةً في [محوّل القناة](../محوّل-القناة/) التطبيق أو بجانبه.
- **المُطبِّعات**: حيث تغذي عدة صيغ قديمة الرسالة القانونية نفسها، يحوّلها [المُطبِّع](../المُطبِّع/) كلها.
- **الحوكمة**: مالك وعملية تغيير للمخطط، لأن كل مشارك يعتمد عليه.

النموذج القانوني صيغة تبادل بيانات، لا مخطط قاعدة بيانات ولا نموذج النطاق الداخلي لأي خدمة. أبقِ ذلك التمييز حادًا. ولا ينبغي أبدًا إجبار التطبيقات على استخدام الأنواع القانونية داخليًا؛ فالغاية أن تبقى أنواعها الداخلية لها.

ويساعد أيضًا فصل هذا النمط عن جيرانه. المُطبِّع آلية تحوّل صيغًا كثيرة لرسالة واحدة إلى صيغة واحدة؛ ونموذج البيانات القانوني الصيغة المتفق عليها نفسها. و[اللغة المنشورة](../اللغة-المنشورة/)، من التصميم الموجه بالنطاق، لغة مشتركة موثقة جيدًا تُستخدم بين السياقات المحدودة، والنموذج القانوني طريقة لتوفيرها. و[النواة المشتركة](../النواة-المشتركة/) يشارك شيفرة نموذج فعلية بين فريقين؛ بينما لا يشارك النموذج القانوني إلا صيغة السلك.

## البنية

```mermaid
flowchart LR
    SHOP[Online shop] -- shop to canonical --> BUS((Canonical Order messages))
    POS[Point of sale] -- POS to canonical --> BUS
    BUS -- canonical to ERP --> ERP[ERP]
    BUS -- canonical to WMS --> WMS[Warehouse]
    BUS -- canonical to CRM --> CRM[CRM]
```

كل حافة مترجم يملكه التطبيق على ذلك الجانب. ولا يحمل المركز إلا رسائل قانونية. واستبدال ERP يعني كتابة مترجم جديد واحد من القانوني إلى ERP؛ ولا يُمس المتجر، ونظام نقاط البيع، والمستودع، وCRM. وإضافة تطبيق جوال مصدرًا جديدًا للطلبات تعني مترجمًا واحدًا من التطبيق إلى القانوني، ويتلقى كل مستهلك موجود طلباته مجانًا.

## مثال

يعرّف مثال TypeScript هذا الإصدار 2 من رسالة `Order` القانونية، بوحدات ومخططات معرّفات صريحة، ومتحقق وقت التشغيل عند الحد. ثم يبيّن مترجم المتجر الإلكتروني الصادر ومترجم ERP الداخل. ولا يشير التطبيقان أبدًا إلى أنواع بعضهما.

```typescript
// canonical/order.v2.ts: published by the integration team, consumed by everyone.
export interface CanonicalMoney {
  amountMinor: number;   // integer minor units, for example cents
  currency: string;      // ISO 4217 code, for example "EUR"
}

export interface CanonicalOrderLine {
  sku: string;           // global SKU from the product information system
  quantity: number;
  unitPrice: CanonicalMoney;
}

export interface CanonicalOrderV2 {
  schema: "com.example.order/v2";
  orderId: string;       // globally unique, assigned by the sales channel
  channel: "web" | "store" | "mobile";
  customerId: string;    // golden customer ID from the master data service
  placedAt: string;      // ISO 8601 in UTC
  lines: CanonicalOrderLine[];
  total: CanonicalMoney;
}

export function assertCanonicalOrder(value: unknown): asserts value is CanonicalOrderV2 {
  const o = value as Partial<CanonicalOrderV2>;
  const problems: string[] = [];
  if (o.schema !== "com.example.order/v2") problems.push("schema");
  if (typeof o.orderId !== "string" || o.orderId.length === 0) problems.push("orderId");
  if (typeof o.customerId !== "string") problems.push("customerId");
  if (typeof o.placedAt !== "string" || !o.placedAt.endsWith("Z")) problems.push("placedAt must be UTC");
  if (!Array.isArray(o.lines) || o.lines.length === 0) problems.push("lines");
  for (const line of o.lines ?? []) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) problems.push(`quantity for ${line.sku}`);
    if (!Number.isInteger(line.unitPrice.amountMinor)) problems.push(`unitPrice for ${line.sku}`);
  }
  if (problems.length > 0) throw new Error(`Invalid canonical order: ${problems.join(", ")}`);
}
```

يستخدم النموذج الداخلي للمتجر سلاسل عشرية وأرقام عملاء خاصة به. ويملك مترجمه الصادر ذلك التحويل:

```typescript
// shop/integration/to-canonical.ts
import type { CanonicalOrderV2 } from "../../canonical/order.v2";
import { assertCanonicalOrder } from "../../canonical/order.v2";

interface ShopOrder {
  id: string;
  webCustomerId: number;
  createdAt: Date;
  currency: "EUR" | "USD";
  items: { productCode: string; qty: number; price: string }[];
}

const toMinor = (decimal: string): number => Math.round(Number.parseFloat(decimal) * 100);

export function shopOrderToCanonical(
  order: ShopOrder,
  resolveCustomer: (webCustomerId: number) => string,
): CanonicalOrderV2 {
  const lines = order.items.map((item) => ({
    sku: item.productCode,
    quantity: item.qty,
    unitPrice: { amountMinor: toMinor(item.price), currency: order.currency },
  }));
  const canonical: CanonicalOrderV2 = {
    schema: "com.example.order/v2",
    orderId: `web-${order.id}`,
    channel: "web",
    customerId: resolveCustomer(order.webCustomerId),
    placedAt: order.createdAt.toISOString(),
    lines,
    total: {
      amountMinor: lines.reduce((sum, l) => sum + l.unitPrice.amountMinor * l.quantity, 0),
      currency: order.currency,
    },
  };
  assertCanonicalOrder(canonical); // fail at the sender, not at five receivers
  return canonical;
}
```

لا يعرف مترجم ERP الداخل إلا الصيغة القانونية وتخطيط مستند ERP نفسه:

```typescript
// erp/integration/from-canonical.ts
import type { CanonicalOrderV2 } from "../../canonical/order.v2";
import { assertCanonicalOrder } from "../../canonical/order.v2";

interface ErpSalesDocument {
  docType: "SO";
  externalRef: string;
  debtor: string;
  postingDate: string; // YYYY-MM-DD
  currency: string;
  positions: { posNo: number; material: string; qty: number; netValue: number }[];
}

export function canonicalToErp(message: unknown, debtorFor: (customerId: string) => string): ErpSalesDocument {
  assertCanonicalOrder(message);
  return {
    docType: "SO",
    externalRef: message.orderId,
    debtor: debtorFor(message.customerId),
    postingDate: message.placedAt.slice(0, 10),
    currency: message.total.currency,
    positions: message.lines.map((line, index) => ({
      posNo: (index + 1) * 10,
      material: line.sku,
      qty: line.quantity,
      netValue: (line.unitPrice.amountMinor * line.quantity) / 100,
    })),
  };
}
```

تفصيلان يحملان أغلب القيمة. يصرّح المخطط القانوني بوحداته ومخططات معرّفاته صراحة (الوحدات الصغرى، ورموز العملات [ISO 4217](https://en.wikipedia.org/wiki/ISO_4217)، والطوابع الزمنية UTC، ومعرّف عميل من البيانات الرئيسية)، ما يزيل الخلافات الصامتة التي تراكمها التكاملات الثنائية. ويتحقق الجانبان عند الحد، فتُلتقط الرسالة المشوهة حيث أُنتجت. ويعمل حقل `schema` علامة إصدار، فيمكن تقديم v3 بجانب v2.

## متى تستخدمه

- حين تتبادل عدة تطبيقات الأنواع نفسها من بيانات العمل، وعدد الترجمات نقطة إلى نقطة ينمو.
- حين تتوقع استبدال تطبيقات أو إضافتها مع الوقت، وتريد أن يبقى كل تغيير محليًا.
- حين تشغّل خدمات تكامل مشتركة (التوجيه، والتدقيق، والتحليلات) ينبغي أن تفهم صيغة واحدة بدلًا من صيغ كثيرة.
- حين تختلف أنظمة مختلفة على الوحدات، أو المعرّفات، أو المناطق الزمنية، وتحتاج تعريفًا موثوقًا واحدًا عند الحد.
- حين تنشر بيانات إلى شركاء خارجيين وتريد عقدًا مستقرًا مفكوك الاقتران عن أنظمتك الداخلية.

## متى لا تستخدمه

- حين لا يتبادل البيانات إلا نظامان أو ثلاثة. فالمترجمات المباشرة أبسط والطبقة القانونية تضيف قفزات بلا مكسب.
- حين تُغرى بجعل النموذج القانوني النموذج الداخلي لكل خدمة. فذلك يحوّل صيغة سلك إلى متجانسة موزعة؛ أبقِ النماذج الداخلية منفصلة.
- حين تعني النطاقات المشاركة فعلًا أشياء مختلفة بالكلمة نفسها، وفرض تعريف واحد سيمحو فروقًا مهمة. فانمذج [السياق المحدود](../السياق-المحدود/) منفصلة بترجمة صريحة بدلًا من ذلك.
- حين لا تستطيع توفير طاقم لحوكمته. فالنموذج القانوني بلا مالك يتحلل إلى مكب حقول اختيارية.
- حين تحتاج الفرق تطوير عقودها باستقلال وبسرعة. فقد تخدمك العقود الضيقة الخاصة بالمستهلكين المفحوصة بـ[العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) أفضل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تنمو المترجمات خطيًا مع عدد التطبيقات، لا تربيعيًا | تُترجم كل رسالة مرتين، مضيفةً تأخيرًا وشيفرة |
| استبدال تطبيق أو إضافته تغيير محلي | يصبح النموذج تبعية مشتركة بطيئة التغير |
| تعريف موثوق واحد للوحدات، والمعرّفات، والدلالات | تميل النماذج على مستوى المؤسسة إلى الانتفاخ في بنى مبهمة اختيارية في الغالب |
| تعالج البنية التحتية المشتركة صيغة واحدة | يتطلب حوكمة، وإصدارات، ومالكًا |
| أساس طبيعي لعقود الشركاء الخارجيين | قد يخفي فروقًا دلالية حقيقية بين النطاقات |

التوتر المحوري النطاق. نموذج قانوني لنوع رسالة واحد مفهوم جيدًا تتشاركه حفنة من الأنظمة رخيص ويسدد ثمنه سريعًا. ونموذج قانوني على مستوى المؤسسة يحاول وصف كل مفهوم لكل قسم يميل إلى أن يصبح أبطأ قطعة حركةً في الشركة، بكل تغيير يتطلب موافقة فرق لا تكترث به. وينطبق نقد التصميم الموجه بالنطاق لـ«نموذج بيانات المؤسسة» هنا: يتنوع المعنى بالسياق. والإجابة العملية إبقاء النماذج القانونية صغيرة، محددة النطاق بنطاق أو [ناقل الرسائل](../ناقل-الرسائل/)، وذات إصدارات، ومحدودة بما يعبر الحدود فعلًا.

## ملاحظات التنفيذ

- **ابدأ من رسائل حقيقية، لا نموذج مثالي.** عرّف الصيغة القانونية مما تتبادله الأنظمة فعلًا اليوم، ثم نمّها. فالنموذج من الأعلى إلى الأسفل لـ«كل شيء عن العميل» نادرًا ما ينجو من الاحتكاك بعمل التكامل.
- **صرّح بالدلالات، لا البنية فقط.** حقل اسمه `amount` عديم الفائدة بلا وحدته، وعملته، وقاعدة تقريبه. وثّقها في المخطط.
- **أعطِ الإصدارات عمدًا.** أضف حقولًا اختيارية في إصدارات متوافقة؛ وقدّم إصدارًا رئيسيًا جديدًا للتغييرات الكاسرة وشغّل الاثنين حتى يهاجر المستهلكون. ويساعد سجل مخططات في فرض قواعد التوافق.
- **اجعل القرّاء متسامحين.** ينبغي أن يتجاهل المستهلكون الحقول المجهولة، بأسلوب [القارئ المتسامح](../القارئ-المتسامح/)، حتى لا تكسرهم التغييرات الإضافية.
- **اجعل التطبيق يملك مترجماته.** ينبغي أن يملك الفريق الذي يعرف نموذج التطبيق مترجماته، كثيرًا داخل [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/). والفريق المركزي الذي يكتب كل مترجم يصبح عنق زجاجة.
- **أبقِ مراجع البيانات الرئيسية صريحة.** قرّر معرّفات أي نظام يستخدمها النموذج القانوني، ووفّر خدمات بحث لترجمة المعرّفات المحلية.
- **اختبر ببيانات اختبار مشتركة.** انشر رسائل قانونية نموذجية مع المخطط، وشغّل كل مترجم مقابلها في مجموعة اختبارات كل تطبيق.

## استخدامات معروفة

- تعمل معايير الصناعة نماذجَ قانونية عبر المؤسسات: HL7 FHIR في الرعاية الصحية، وISO 20022 في المراسلة المالية، وOASIS Universal Business Language (UBL) لمستندات المشتريات والفواتير.
- يوفر Common Information Model (CIM) من Distributed Management Task Force نموذجًا قانونيًا لوصف البنية التحتية لتقنية المعلومات.
- توحّد CloudEvents، مواصفة Cloud Native Computing Foundation، ظرفًا قانونيًا للبيانات الوصفية للأحداث، تاركةً الحمولة لكل نطاق.
- تعرّف عمليات نشر [حافلة خدمات المؤسسات](https://en.wikipedia.org/wiki/Enterprise_service_bus) عادةً صيغ رسائل قانونية الصيغةَ الوحيدة المسموح بها على الحافلة، بمحوّلات تترجم عند كل نقطة نهاية.

## أنماط ذات صلة

- [المُطبِّع](../المُطبِّع/): يحوّل صيغًا داخلة كثيرة لرسالة واحدة إلى الصيغة القانونية.
- [مترجم الرسائل](../مترجم-الرسائل/): لبنة كل حافة في نموذج قانوني.
- [السياق المحدود](../السياق-المحدود/): يفسّر لماذا يُخفق نموذج واحد لكل شيء؛ وينبغي أن يحترم النموذج القانوني حدود السياقات.
- [اللغة المنشورة](../اللغة-المنشورة/): مصطلح التصميم الموجه بالنطاق للغة تبادل مشتركة موثقة؛ والنموذج القانوني تنفيذ شائع.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): يحمي النموذج الداخلي لتطبيق من القانوني، والعكس.
- [القارئ المتسامح](../القارئ-المتسامح/): يتيح للمستهلكين النجاة من التغييرات الإضافية في المخطط القانوني.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): بديل أو مكمّل يُبقي العقود ضيقة ومختبرة.
- [ناقل الرسائل](../ناقل-الرسائل/): بنية تحتية مراسلية مشتركة تفرض عادةً صيغة قانونية.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. يقدّم الفصل 8، «Message Transformation»، نموذج البيانات القانوني.
- Gregor Hohpe وBobby Woolf، «Canonical Data Model»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يغطي الفصل 14، «Maintaining Model Integrity»، السياقات المحدودة، واللغة المنشورة، وطبقة مكافحة الفساد.
- Martin Fowler، «BoundedContext»، martinfowler.com، 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Martin Fowler، «TolerantReader»، martinfowler.com، 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly، 2021.
- Confluent، «Schema Registry»، توثيق Confluent. <https://docs.confluent.io/platform/current/schema-registry/index.html>
- مواصفة CloudEvents. <https://cloudevents.io/>
- ويكيبيديا، «Canonical model». <https://en.wikipedia.org/wiki/Canonical_model>
