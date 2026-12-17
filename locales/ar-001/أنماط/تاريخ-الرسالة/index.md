---
title: تاريخ الرسالة
slug: تاريخ-الرسالة
category: enterprise-integration
kind: pattern
summary: أرفق بكل رسالة قائمة بكل مكوّن مرت به، حتى تستطيع تتبع مسارها عبر نظام مفكوك الاقتران، وتصحيحه، وتدقيقه.
aliases:
  - تاريخ الرسالة
  - أثر الرسالة
  - قائمة القفزات
  - Message History
  - Message trail
  - Hop list
tags:
  - messaging
  - system-management
  - observability
  - debugging
related:
  - التنصت-على-السلك
  - مخزن-الرسائل
  - التتبع-الموزع
  - معرّف-الارتباط
  - قسيمة-التوجيه
  - المُجمِّع
  - غلاف-المظروف
  - تجميع-السجلات
---
# تاريخ الرسالة

## ملخص

يضيف تاريخ الرسالة سجلًا صغيرًا نامياً إلى ترويسة كل رسالة: كل مكوّن يعالج الرسالة، بدءًا بالذي أنشأها، يُلحق إدخالًا يسمّي نفسه. وحين يسوء شيء، تخبرك الرسالة نفسها أين كانت. ويستعيد النمط بعض الرؤية التي يسلبها فك الاقتران، دون جعل المرسلين والمستقبِلين مدركين لبعضهم.

## أسماء أخرى

أثر الرسالة أو قائمة القفزات. والفكرة أقدم من مراسلة المؤسسات: فالبريد الإلكتروني يحمل منذ زمن طويل ترويسة `Received:` لكل مُرحِّل مر به، ويضيف وكلاء HTTP أنفسهم إلى ترويسة `Via`.

## الغرض

جعل المسار الذي سلكته رسالة عبر نظام مراسلة موزع مرئيًا من الرسالة نفسها، لدعم التصحيح، وتحليل الأثر، وكشف الحلقات، والتدقيق.

## المشكلة

تبدأ خدمة فوترة تتلقى رسائل `InvoiceRequested` بمبالغ ضريبة منحرفة ببضعة سنتات. والرسالة على قناة دخلها مجرد مستند: معرّف طلب، وبنود، وإجماليات. ولا تقول أي المكوّنات أنتجتها. وفي هذا النظام قد يسافر طلب عبر مترجم إقليمي، وواحد من ثلاثة مُثريات ضريبية بحسب البلد، ومُجمِّع يجمع الشحنات الجزئية، وأحيانًا أداة تصحيح يدوي تستخدمها العمليات. وكل واحد منها ينشر إلى قناة وينسى الرسالة.

فك الاقتران ذلك هو غاية المراسلة. لا يحتاج المستقبِل معرفة من أرسل الرسالة، ولا يحتاج المرسل معرفة من يتلقاها. لكنك الآن تحتاج تلك المعرفة بالضبط. أي مُثرٍ ضريبي عالج هذه الفاتورة؟ هل مرت عبر أداة التصحيح؟ هل جمعها المُجمِّع مع شحنة جزئية بائتة؟ بلا سجل، يبقى لك ربط الطوابع الزمنية عبر خمس مجموعات من السجلات، إن كانت تتشارك معرّفًا أصلًا.

والعمى نفسه يؤذي بطرق أخرى. قبل تغيير صيغة `OrderPlaced`، تريد معرفة أي المكوّنات تلمسها أصلًا. وإن أرسل خطأ توجيه الرسائل في حلقة، تريد أن تلاحظ الرسالة أنها زارت الموجّه نفسه اثنتي عشرة مرة.

## السياق والقوى المؤثرة

- **فك الاقتران يخفي المسارات.** لا تعرف المكوّنات جيرانها، فلا يملك أحد الصورة الكاملة لمسار رسالة.
- **السجلات مبعثرة.** يسجّل كل مكوّن محليًا، ربما بصيغ وفترات احتفاظ مختلفة، وقد تفتقر إلى معرّف مشترك.
- **تسافر الرسالة مع سياقها.** أي معلومات تركب في الرسالة تصل إلى كل مكوّن لاحق والمستقبِل النهائي تلقائيًا.
- **للترويسات حدود حجم.** تحد الوسطاء حجم الترويسات، والتاريخ الذي ينمو بلا حد سيكسر التسليم في النهاية.
- **التاريخ بيانات تحكم، لا بيانات عمل.** خلطه في الجسم يقرن مخططات العمل بشواغل البنية التحتية.
- **تنقسم الرسائل وتندمج.** ينتج المُقسِّم رسائل كثيرة من واحدة؛ وينتج المُجمِّع واحدة من كثيرة. ولا تستطيع قائمة مسطحة التقاط الدمج بأمانة.

## الحل

أرفق تاريخ رسالة بالرسالة: قائمة بكل المكوّنات التي مرت بها الرسالة منذ نشأتها. ويُلحق كل مكوّن يعالج الرسالة، بما في ذلك المُنشئ، إدخالًا واحدًا. واحفظ التاريخ في ترويسة الرسالة، لأنه معلومات تحكم على مستوى النظام، منفصلة عن بيانات التطبيق في الجسم.

يسجّل كل إدخال عادةً:

- **المكوّن**: اسم ثابت، مثل `tax-enricher-eu`.
- **النوع**: أي نوع من الخطوات كان (موجّه، أو مترجم، أو مُثرٍ، أو مُجمِّع، أو نقطة نهاية).
- **النسخة**: أي نسخة جارية عالجته، مثل اسم مضيف أو حجيرة (pod).
- **الطابع الزمني**: متى عالج المكوّن الرسالة.

حين يجمع [المُجمِّع](../المُجمِّع/) عدة رسائل، لكلٍّ تاريخها، لديك خياران، كما يلاحظ Hohpe وWoolf. احفظ التاريخ شجرةً، فيحتوي إدخال التجميعة تواريخ كل مدخلاتها. أو أبقِ قائمة بسيطة وواصل تاريخًا واحدًا فقط، عادةً الذي يخص الرسالة التي أكملت التجميعة، معتمدًا على معرّفات الارتباط للباقي.

المشاركون:

- **المُنشئ**: ينشئ الرسالة وأول إدخال في التاريخ.
- **المكوّنات الوسيطة**: موجّهات، ومترجمات، ومُثريات، ومُجمِّعات يُلحق كلٌّ إدخالًا قبل النشر.
- **ترويسة التاريخ**: القائمة (أو الشجرة) المسلسلة المحمولة مع الرسالة.
- **مستهلكو التاريخ**: المستقبِل النهائي، ومعالجات الأخطاء، و[مخزن الرسائل](../مخزن-الرسائل/)، أو أداة تصحيح.

## البنية

```mermaid
flowchart LR
    O[Order service] -->|history: order-service| T[Regional translator]
    T -->|"history: order-service, translator-us"| E[Tax enricher US]
    E -->|"history: ..., tax-enricher-us"| A[Shipment aggregator]
    A -->|"history: ..., aggregator (with child histories)"| I[Invoicing service]
    I -. on error .-> DLQ[(dead letters, history attached)]
```

كل سهم قناة، وكل تسمية تُظهر ترويسة التاريخ حين تغادر ذلك المكوّن. وحين يصل طلب الفاتورة إلى خدمة الفوترة، تكون ترويسته قد سردت كل خطوة سلكها، بما في ذلك المُثري الضريبي المحدد. وإن رفضت الفوترة الرسالة، يسافر التاريخ معها إلى قناة الرسائل الميتة، فيرى من يحقق المسار كله دفعة واحدة.

## مثال

مكتبة TypeScript صغيرة لقراءة التاريخ والإلحاق به. تفرض سقف حجم، وتدعم التواريخ المتداخلة للتجميع، وتكشف الحلقات.

```typescript
export interface HistoryEntry {
  component: string;
  type: "endpoint" | "router" | "translator" | "enricher" | "aggregator" | "splitter";
  instance: string;
  at: string;                    // ISO 8601 timestamp
  children?: HistoryEntry[][];   // histories of messages merged by an aggregator
}

export interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

const HISTORY_HEADER = "x-message-history";
const MAX_HEADER_BYTES = 8_192;
const MAX_VISITS_PER_COMPONENT = 5;

export class RoutingLoopError extends Error {
  constructor(public readonly component: string, public readonly history: HistoryEntry[]) {
    super(`Message visited ${component} more than ${MAX_VISITS_PER_COMPONENT} times`);
    this.name = "RoutingLoopError";
  }
}

export function readHistory(message: Message<unknown>): HistoryEntry[] {
  const raw = message.headers[HISTORY_HEADER];
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return []; // a corrupt history must never block delivery
  }
}

export function withHistory<T>(
  message: Message<T>,
  entry: Omit<HistoryEntry, "at">,
  previous: HistoryEntry[] = readHistory(message),
): Message<T> {
  const visits = previous.filter((e) => e.component === entry.component).length;
  if (visits >= MAX_VISITS_PER_COMPONENT) throw new RoutingLoopError(entry.component, previous);

  let history = [...previous, { ...entry, at: new Date().toISOString() }];
  let serialized = JSON.stringify(history);
  // Trim the oldest intermediate entries, keeping the originator, until it fits.
  while (new TextEncoder().encode(serialized).length > MAX_HEADER_BYTES && history.length > 2) {
    history = [history[0], { component: "...truncated", type: "endpoint", instance: "-", at: history[1].at }, ...history.slice(3)];
    serialized = JSON.stringify(history);
  }
  return { ...message, headers: { ...message.headers, [HISTORY_HEADER]: serialized } };
}

export function mergeHistories(inputs: Message<unknown>[]): HistoryEntry[][] {
  return inputs.map((m) => readHistory(m));
}
```

يُلحق كل مكوّن نفسه قبل النشر. وهنا المُثري الضريبي، والمُجمِّع الذي يجمع الشحنات الجزئية في طلب فاتورة واحد مع الحفاظ على مسار كل مدخل تاريخًا فرعيًا.

```typescript
interface ShipmentLine { sku: string; quantity: number; netCents: number; taxCents?: number }
interface PartialShipment { orderId: string; shipmentId: string; lines: ShipmentLine[] }
interface InvoiceRequested { orderId: string; lines: ShipmentLine[]; totalTaxCents: number }

declare const instanceName: string;
declare function lookupTaxRate(sku: string, country: string): Promise<number>;
declare function publish<T>(channel: string, message: Message<T>): Promise<void>;

export async function enrichWithUsTax(message: Message<PartialShipment>): Promise<void> {
  const lines = await Promise.all(
    message.body.lines.map(async (line) => ({
      ...line,
      taxCents: Math.round(line.netCents * (await lookupTaxRate(line.sku, "US"))),
    })),
  );
  const enriched = withHistory(
    { ...message, body: { ...message.body, lines } },
    { component: "tax-enricher-us", type: "enricher", instance: instanceName },
  );
  await publish("shipments.taxed", enriched);
}

export async function aggregateShipments(orderId: string, parts: Message<PartialShipment>[]): Promise<void> {
  const lines = parts.flatMap((p) => p.body.lines);
  const invoice: Message<InvoiceRequested> = {
    id: crypto.randomUUID(),
    headers: { "correlation-id": orderId },
    body: { orderId, lines, totalTaxCents: lines.reduce((sum, l) => sum + (l.taxCents ?? 0), 0) },
  };
  const tracked = withHistory(
    invoice,
    { component: "shipment-aggregator", type: "aggregator", instance: instanceName, children: mergeHistories(parts) },
    [], // the aggregate starts a new top-level history; inputs live in children
  );
  await publish("invoices.requested", tracked);
}
```

حين تجد خدمة الفوترة مبلغ ضريبة خاطئًا، تسجّل `readHistory(message)` بجانب الخطأ. ويُظهر سطر السجل أن شحنة جزئية مرت عبر `tax-enricher-us` على نسخة معينة، ومرت الأخرى عبر أداة التصحيح اليدوي، ومن هناك جاء فرق التقريب. ولم يُحتج إلى ربط سجلات عبر الخدمات.

يحوّل حارس الحلقات حلقة لا نهائية صامتة إلى خطأ واضح: بعد أن يظهر الموجّه نفسه خمس مرات، ترمي `withHistory` ويمكن إرسال الرسالة إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) بتاريخها سليمًا.

## متى تستخدمه

- حين تمر الرسائل عبر عدة مكوّنات مستقلة وتحتاج بانتظام الإجابة عن «أين كانت هذه الرسالة؟».
- حين يجب أن تقيّم أثر تغيير صيغة رسالة وتريد معرفة أي المكوّنات تعالج نوع رسالة فعلًا.
- حين يكون التوجيه ديناميكيًا، عبر [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/)، أو [الموجّه الديناميكي](../الموجّه-الديناميكي/)، أو [قسيمة التوجيه](../قسيمة-التوجيه/)، فيتفاوت المسار لكل رسالة ولا يمكن قراءته من مخطط.
- حين تريد كشف حلقات التوجيه قبل أن تستهلك الموارد إلى أجل غير مسمى.
- حين تحتاج الرسائل المرسلة إلى الرسائل الميتة أو المرفوضة سياقًا كافيًا ليشخّصها أحد دون البحث في كل سجل.

## متى لا تستخدمه

- حين تشغّل مسبقًا [التتبع الموزع](../التتبع-الموزع/) بسياق تتبع ينتشر عبر ترويسات الرسائل. فالتتبع يعطيك المسار مع التوقيت، مرسلًا إلى مُجمِّع مركزي، وترويسة تاريخ منفصلة تكرره.
- حين يكون التدفق قصيرًا وثابتًا، مثل منتج واحد ومستهلك واحد. فالمسار معروف؛ و[معرّف الارتباط](../معرّف-الارتباط/) في السجلات يكفي.
- حين يكون حجم الرسائل عاليًا والرسائل صغيرة، فستهيمن ترويسة التاريخ على حجمها وكلفتها.
- حين تحتاج التاريخ الكامل لكل رسالة للامتثال، بصرف النظر عن نجاة الرسالة. فاحتفظ بذلك في [مخزن الرسائل](../مخزن-الرسائل/) يغذيه [التنصت على السلك](../التنصت-على-السلك/)، لأن الترويسة تختفي حين تُستهلك الرسالة.
- حين تكون أسماء المكوّنات نفسها حساسة والرسائل تغادر حد ثقتك، مثل إلى نظام شريك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يسافر المسار مع الرسالة، فيستطيع أي مستقبِل أو معالج أخطاء رؤيته | يضيف بايتات إلى كل رسالة، تنمو مع كل قفزة |
| يعمل بلا مُجمِّع مركزي أو تسجيل مشترك | يجب أن يتعاون كل مكوّن؛ والذي لا يُلحق يترك فجوة |
| يمكّن كشف الحلقات وتحليل الأثر | تفرض حدود حجم الترويسات الاقتطاع للمسارات الطويلة |
| ينجو إلى طوابير الرسائل الميتة بجانب الرسالة المخفقة | تحتاج الدمجات والتقسيمات شجرة أو تبسيطًا فاقدًا |
| بسيط التقنية وغير مرتبط بوسيط | يتداخل مع التتبع الموزع، الذي تشغّله أغلب الفرق الآن على أي حال |

التوتر المحوري بين السياق المكتفي ذاتيًا والرصد المركزي. التاريخ في الرسالة موجود دائمًا حين تنظر إلى الرسالة، ولا يحتاج بنية تحتية إضافية. لكنه لا يصف إلا تلك الرسالة الواحدة، وينمو مع كل قفزة، ولا يكتمل إلا بقدر أقل المكوّنات تعاونًا. وينقل التتبع الموزع السجل خارج الرسالة إلى مخزن مركزي، محتفظًا فقط بمعرّف تتبع صغير في الترويسة، ما يتوسع أفضل ويضيف التوقيت. وتنتهي أنظمة كثيرة بهجين: انشر سياق التتبع في كل مكان، واحتفظ بقائمة مدمجة بأسماء المكوّنات في الترويسة لكشف الحلقات ولتشخيص الرسائل الميتة دون رحلة إلى خلفية التتبع.

## ملاحظات التنفيذ

- **ألحِق في شيفرة مشتركة.** ضع معالجة التاريخ في مكتبة مراسلة أو معترض إطار عمل، لا في منطق عمل كل مكوّن، حتى لا ينسى أحد.
- **احصر الحجم.** قرّر حدًا بالبايتات أدنى من حد ترويسات وسيطك، واقتطع بشكل متوقع، محتفظًا بالمُنشئ وأحدث الإدخالات.
- **لا تُفشل التسليم أبدًا بسبب تاريخ سيئ.** ينبغي تسجيل الترويسة التالفة أو المفقودة واستبدالها، لا التسبب في رفض. وحارس الحلقات الاستثناء المتعمد الوحيد.
- **استخدم أسماء ثابتة.** ينبغي أن تكون أسماء المكوّنات أسماء خدمات منطقية، لا معرّفات حاويات تتغير مع كل نشر؛ وضع النسخة في حقل منفصل.
- **انسخ التاريخ عبر المترجمات.** يجب أن يحمل [مترجم الرسائل](../مترجم-الرسائل/) أو [غلاف المظروف](../غلاف-المظروف/) الذي يبني رسالة جديدة ترويسة التاريخ عبره، وإلا ينقطع الأثر.
- **اجسر إلى التتبع.** إن كنت تشغّل التتبع أيضًا، ضمّن معرّف التتبع في كل إدخال تاريخ أو بجانبه، حتى تستطيع القفز من تاريخ رسالة ميتة إلى التتبع الكامل.

## استخدامات معروفة

- يحتفظ Spring Integration بترويسة رسالة `history` حين يُفعَّل تاريخ الرسائل، مُلحقًا إدخالًا لكل مكوّن متتبَّع تمر به الرسالة.
- يسجّل Apache Camel تاريخ الرسائل للعقد التي يزورها تبادل داخل سياق Camel ويطبعه «تتبع مكدس مسار» حين يسجّل معالج أخطاء استثناءً مستنفدًا.
- تضيف مُرحِّلات البريد ترويسة تتبع `Received:` لكل قفزة، كما يحدد RFC 5321، ويضيف وسطاء HTTP أنفسهم إلى ترويسة `Via` المعرّفة في RFC 9110.
- توحّد مواصفة W3C Trace Context الترويسات لنشر معرّفات التتبع، أساس بديل التتبع الموزع.

## أنماط ذات صلة

- [التتبع الموزع](../التتبع-الموزع/): يسجّل المسار والتوقيت مركزيًا، حاملًا فقط معرّف تتبع مع الرسالة؛ القريب الحديث الأثقل.
- [معرّف الارتباط](../معرّف-الارتباط/): يربط الرسائل ذات الصلة؛ ويسجّل التاريخ أي المكوّنات مرت بها رسالة واحدة.
- [قسيمة التوجيه](../قسيمة-التوجيه/): يحمل الخطوات التي ستسلكها رسالة؛ ويحمل تاريخ الرسالة الخطوات التي سلكتها.
- [التنصت على السلك](../التنصت-على-السلك/): يُظهر كل الحركة عند نقطة واحدة في التدفق، بينما يُظهر التاريخ رسالة واحدة عبر كل النقاط.
- [مخزن الرسائل](../مخزن-الرسائل/): يحتفظ بنسخ من الرسائل مركزيًا، وقد تتضمن تواريخها للتحليل لاحقًا.
- [المُجمِّع](../المُجمِّع/): المكوّن الذي يجعل التواريخ تتفرع إلى أشجار.
- [غلاف المظروف](../غلاف-المظروف/): يجب أن يحافظ على ترويسة التاريخ عند اللف والفك.
- [تجميع السجلات](../تجميع-السجلات/): البديل المركزي لإعادة بناء المسارات من سجلات كل مكوّن.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. يقدّم الفصل 11، «System Management»، تاريخ الرسالة. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Message History»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageHistory.html>
- توثيق مرجع Spring Integration، «Message History». <https://docs.spring.io/spring-integration/reference/message-history.html>
- توثيق Apache Camel، «Message History». <https://camel.apache.org/components/latest/eips/message-history.html>
- J. Klensin، «Simple Mail Transfer Protocol»، RFC 5321، IETF، 2008، القسم 4.4، «Trace Information». <https://www.rfc-editor.org/rfc/rfc5321>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، «HTTP Semantics»، RFC 9110، IETF، 2022، القسم 7.6.3، «Via». <https://www.rfc-editor.org/rfc/rfc9110>
- W3C، «Trace Context»، توصية W3C. <https://www.w3.org/TR/trace-context/>
- توثيق OpenTelemetry، «Context propagation». <https://opentelemetry.io/docs/concepts/context-propagation/>
