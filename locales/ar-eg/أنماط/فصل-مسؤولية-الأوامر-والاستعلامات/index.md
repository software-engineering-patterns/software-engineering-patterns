---
title: فصل مسؤولية الأوامر والاستعلامات
slug: فصل-مسؤولية-الأوامر-والاستعلامات
category: architecture
kind: pattern
summary: استخدم نموذجًا واحدًا لتغيير الحالة ونموذجًا منفصلًا مبنيًا لغرضه لقراءتها، حتى يمكن تصميم كل جانب وتخزينه وتوسيعه لمهمته.
aliases:
  - فصل مسؤولية الأوامر والاستعلامات
  - CQRS
  - Command Query Responsibility Segregation
tags:
  - data
  - domain-driven-design
  - scalability
  - read-models
related:
  - فصل-الأوامر-عن-الاستعلامات
  - مصادر-الأحداث
  - العرض-المجسّد
  - حدث-النطاق
  - صندوق-الصادر-المعاملاتي
  - التجميعة
  - السياق-المحدود
  - المعمارية-الموجهة-بالأحداث
---
# فصل مسؤولية الأوامر والاستعلامات

## ملخص

يقسم فصل مسؤولية الأوامر والاستعلامات (CQRS) نموذج التطبيق قسمين: *نموذج كتابة* يتحقق من الأوامر ويطبّقها، ونموذج *قراءة* واحد أو أكثر مشكّل للاستعلامات التي تشغّلها الشاشات والتقارير فعلًا. ويُبقى الجانبان متزامنين، كثيرًا بشكل غير متزامن عبر الأحداث. فتحصل على قراءات أبسط وأسرع ونموذج كتابة خالٍ من شواغل التقارير، وتدفع الثمن بيانات مكررة و[اتساقًا نهائيًا](https://en.wikipedia.org/wiki/Eventual_consistency).

## أسماء أخرى

CQRS.

## الغرض

التوقف عن إجبار نموذج بيانات واحد على خدمة مهمتين مختلفتين جدًا. دع الجانب الذي يفرض قواعد العمل يُصمم حول الاتساق والثوابت، ودع الجانب الذي يجيب عن الأسئلة يُصمم حول شكل الإجابات.

## المشكلة

لنظام طلبات جملة مخطط علائقي مطبّع: `orders`، و`order_lines`، و`customers`، و`products`، و`shipments`. ويحمي صنف `Order` في طبقة النطاق القواعد: لا تستطيع شحن طلب ملغى، ولا تستطيع إضافة بنود بعد شحنه.

تبدأ المتاعب في جانب القراءة. تحتاج صفحة «طلباتي» في بوابة العملاء إلى رقم الطلب، واسم العرض للعميل، وعدد الأصناف، والإجمالي، وحالة الشحن، ورابط التتبع، لخمسين طلبًا في كل مرة، مرتبة ومصفّاة. وبناء ذلك من نموذج النطاق يعني تحميل تجميعات `Order` كاملة بكل بنودها، ثم الربط مع العملاء والشحنات. ويستغرق الاستعلام سبع ربطات، ويصدر مخطِّط الكائنات العلائقي عشرات الاستعلامات الإضافية، والصفحة بطيئة. وفي الوقت نفسه تريد لوحة المبيعات إجماليات حسب الإقليم واليوم، ويريد المستودع قائمة التقاط مجمعة حسب الرف.

يحاول الفريق خدمة كل هذا من نموذج واحد. يضيفون أعمدة غير مطبّعة إلى `orders` للبوابة، يجب أن تتذكر شيفرة الكتابة الآن تحديثها. ويضيفون خصائص محمّلة كسولًا إلى `Order` لا تستخدمها إلا اللوحة. والقراءات أكثر تكرارًا من الكتابات خمسين مرة، لكن كليهما يتشارك قاعدة بيانات واحدة، فيبطئ تقرير ثقيل تقديم الطلبات. وكل تغيير في شاشة يخاطر بكسر قاعدة عمل، وكل تغيير في قاعدة عمل يخاطر بكسر شاشة.

## السياق والقوى المؤثرة

- **للقراءات والكتابات أشكال مختلفة.** تلمس الكتابات تجميعًا واحدًا ويجب أن تفرض الثوابت. وتمتد القراءات عبر كيانات كثيرة وتريد صفوفًا مسطحة محسوبة مسبقًا.
- **للقراءات والكتابات أحجام مختلفة.** تقرأ أنظمة كثيرة أكثر بكثير مما تكتب، وتريد توسيع الاثنين باستقلال.
- **النموذج الواحد الذي يخدم الاثنين يصبح منتفخًا.** يراكم حقولًا وطرقًا لا تهم إلا جانبًا واحدًا.
- **للاتساق كلفة.** إبقاء نموذج قراءة منفصل متزامنًا يُدخل تأخرًا، يجب أن يتحمله المستخدمون والشيفرة.
- **للتعقيد كلفة.** نموذجان، وآلية تزامن، وأنماط إخفاقهما أكثر للبناء، والتشغيل، والشرح.
- **أغلب النظام بسيط.** شاشات CRUD بلا قواعد عمل حقيقية لا تكسب شيئًا من التقسيم.

## الحل

قسّم التطبيق إلى جانب أوامر وجانب استعلامات، لكلٍّ منهما نموذجه.

- **الأمر** يعبّر عن نية تغيير الحالة: `PlaceOrder`، و`ShipOrder`. يُتحقق من الأوامر، وتُطبَّق على نموذج الكتابة، ولا تعيد إلا القليل أو لا شيء سوى النجاح أو الإخفاق.
- **الاستعلام** يطرح سؤالًا ولا يغيّر الحالة أبدًا: `ListOrdersForCustomer`. تقرأ الاستعلامات من نموذج قراءة ولا تلمس كائنات نطاق نموذج الكتابة إطلاقًا.

المشاركون:

- **معالجات الأوامر** تحمّل [التجميعة](../التجميعة/) من مخزن الكتابة، وتستدعي سلوكًا عليها، وتحفظها.
- **نموذج الكتابة**: كائنات النطاق والمخزن المحسّن للتحديثات المتسقة، كثيرًا مطبّعًا.
- **آلية التزامن**: عادةً [حدث النطاق](../حدث-النطاق/) منشورة بموثوقية (مثلًا بـ[صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/))، وأحيانًا مُطلِقات قاعدة البيانات أو التقاط تغيّر البيانات، وفي أبسط شكل تحديث متزامن في المعاملة نفسها.
- **الإسقاطات** (وتُسمّى أيضًا المُسقِطات أو مزيلات التطبيع) تستهلك التغييرات وتحدّث نماذج القراءة.
- **نماذج القراءة**: جداول، أو مستندات، أو فهارس بحث غير مطبّعة، كلٌّ منها مشكّل كشاشة واحدة أو استجابة واجهة برمجية واحدة. وكلٌّ منها نوع من [العرض المجسّد](../العرض-المجسّد/).
- **معالجات الاستعلامات** تقرأ من نماذج القراءة وتعيد كائنات نقل البيانات مباشرة.

يأتي الاسم من غريغ يونغ، الذي عمّم مبدأ [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/) لبرتراند ماير من الطرق المنفردة إلى معمارية النظام. يقول فصل الأوامر عن الاستعلامات إن الطريقة الواحدة ينبغي أن تغيّر الحالة أو تعيد قيمة، لا كليهما. ويقول CQRS إن *النماذج* التي تغيّر الحالة وتجيب عن الأسئلة ينبغي أن تكون منفصلة. وكثيرًا ما يُقرن CQRS أيضًا بـ[مصادر الأحداث](../مصادر-الأحداث/)، حيث يُخزَّن نموذج الكتابة تسلسلًا من الأحداث، لكنهما مستقلان: يخزّن المثال أدناه الحالة الحالية بطريقة عادية ولا يستخدم الأحداث إلا لتحديث جانب القراءة.

يأتي وصف مارتن فاولر عام 2011 مع تحذير ينطبق هنا أيضًا: لأغلب الأنظمة، يضيف CQRS تعقيدًا محفوفًا بالمخاطر. طبّقه على [السياق المحدود](../السياق-المحدود/) محددة حيث تتباعد حاجات القراءة والكتابة حقًا، ولا تجعله أبدًا افتراضيًا لنظام كامل.

## البنية

```mermaid
flowchart LR
    UI[Client] -->|command| CH[Command handler]
    CH --> WM[Write model / aggregate]
    WM --> WS[(Write store + outbox)]
    WS -->|domain events| PR[Projection]
    PR --> RS[(Read store)]
    UI -->|query| QH[Query handler]
    QH --> RS
```

ينتقل الأمر عبر معالج إلى نموذج الكتابة، الذي يفرض القواعد ويحفظ الحالة الجديدة مع الأحداث التي تصف التغيير. ويستهلك إسقاط تلك الأحداث ويحدّث مخزن قراءة واحدًا أو أكثر. وتذهب الاستعلامات مباشرة إلى مخزن قراءة ولا تحمّل كائن نطاق أبدًا. والفجوة بين الحفظ والإسقاط حيث يعيش الاتساق النهائي: قد لا يرى استعلام صادر بعد أجزاء من الثانية من أمر أثره بعد.

## مثال

جانب الكتابة تجميعة `Order` صغيرة ومعالج أوامر. وحفظ التجميعة يسجّل أيضًا الأحداث في صندوق صادر، في معاملة واحدة، فلا يمكن حفظ تغيير دون حدثه.

```typescript
type OrderStatus = "placed" | "shipped" | "canceled";

interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; itemCount: number; totalCents: number; at: string }
  | { type: "OrderShipped"; orderId: string; trackingNumber: string; at: string };

class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly lines: readonly OrderLine[],
    private status: OrderStatus,
  ) {}

  static place(id: string, customerId: string, lines: OrderLine[], at: Date): [Order, OrderEvent] {
    if (lines.length === 0) throw new Error("An order needs at least one line");
    if (lines.some((l) => l.quantity <= 0)) throw new Error("Quantities must be positive");
    const order = new Order(id, customerId, lines, "placed");
    return [order, {
      type: "OrderPlaced", orderId: id, customerId,
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      totalCents: lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0),
      at: at.toISOString(),
    }];
  }

  ship(trackingNumber: string, at: Date): OrderEvent {
    if (this.status !== "placed") throw new Error(`Cannot ship an order that is ${this.status}`);
    this.status = "shipped";
    return { type: "OrderShipped", orderId: this.id, trackingNumber, at: at.toISOString() };
  }
}

interface OrderWriteStore {
  load(orderId: string): Promise<Order | undefined>;
  saveWithEvents(order: Order, events: OrderEvent[]): Promise<void>; // one transaction: state + outbox
}

class OrderCommandHandler {
  constructor(private readonly store: OrderWriteStore, private readonly now: () => Date = () => new Date()) {}

  async placeOrder(cmd: { orderId: string; customerId: string; lines: OrderLine[] }): Promise<void> {
    if (await this.store.load(cmd.orderId)) return; // retried command: already placed
    const [order, event] = Order.place(cmd.orderId, cmd.customerId, cmd.lines, this.now());
    await this.store.saveWithEvents(order, [event]);
  }

  async shipOrder(cmd: { orderId: string; trackingNumber: string }): Promise<void> {
    const order = await this.store.load(cmd.orderId);
    if (!order) throw new Error(`Unknown order ${cmd.orderId}`);
    const event = order.ship(cmd.trackingNumber, this.now());
    await this.store.saveWithEvents(order, [event]);
  }
}
```

لا يعرف جانب القراءة شيئًا عن `Order`. يحوّل إسقاط الأحداث إلى صفوف مسطحة مشكّلة بالضبط كصفحة «طلباتي»، ويعيدها معالج الاستعلام دون ربطات أو منطق نطاق.

```typescript
interface OrderSummaryRow {
  orderId: string;
  customerId: string;
  customerName: string;
  itemCount: number;
  totalCents: number;
  status: "placed" | "shipped";
  trackingNumber?: string;
  placedAt: string;
}

interface OrderSummaryStore {
  get(orderId: string): Promise<OrderSummaryRow | undefined>;
  upsert(row: OrderSummaryRow): Promise<void>;
  listByCustomer(customerId: string, limit: number): Promise<OrderSummaryRow[]>;
}

class OrderSummaryProjection {
  constructor(
    private readonly rows: OrderSummaryStore,
    private readonly customerNames: (customerId: string) => Promise<string>,
  ) {}

  // Called by the outbox relay or message consumer, possibly more than once per event.
  async handle(event: OrderEvent): Promise<void> {
    switch (event.type) {
      case "OrderPlaced":
        await this.rows.upsert({
          orderId: event.orderId,
          customerId: event.customerId,
          customerName: await this.customerNames(event.customerId),
          itemCount: event.itemCount,
          totalCents: event.totalCents,
          status: "placed",
          placedAt: event.at,
        });
        break;
      case "OrderShipped": {
        const row = await this.rows.get(event.orderId);
        if (!row) throw new Error(`OrderShipped before OrderPlaced for ${event.orderId}; retry later`);
        await this.rows.upsert({ ...row, status: "shipped", trackingNumber: event.trackingNumber });
        break;
      }
    }
  }
}

class OrderQueries {
  constructor(private readonly rows: OrderSummaryStore) {}

  listForCustomer(customerId: string, limit = 50): Promise<OrderSummaryRow[]> {
    return this.rows.listByCustomer(customerId, Math.min(limit, 200));
  }
}

// Wiring, with stores provided by your infrastructure.
declare const writeStore: OrderWriteStore;
declare const summaryStore: OrderSummaryStore;
declare function lookupCustomerName(customerId: string): Promise<string>;

const commands = new OrderCommandHandler(writeStore);
const projection = new OrderSummaryProjection(summaryStore, lookupCustomerName);
const queries = new OrderQueries(summaryStore);

await commands.placeOrder({
  orderId: "ord-1042",
  customerId: "cust-77",
  lines: [{ sku: "BOLT-M8", quantity: 500, unitPriceCents: 12 }],
});
// The outbox relay delivers OrderPlaced to projection.handle(...) shortly afterward.
const page = await queries.listForCustomer("cust-77");
```

لاحظ ما يشتريه لك التقسيم. لا حقول عرض لصنف `Order`، ولا تحميل كسول، ولا طرق تقارير. وتحمل صفوف القراءة اسم عميل غير مطبّع، فلا تربط البوابة أبدًا. وتستطيع إضافة إسقاط ثانٍ يغذي فهرس بحث أو جدول مبيعات يومي دون لمس جانب الكتابة إطلاقًا. ولاحظ أيضًا ما يكلّفه: يجب أن يكون الإسقاط [متساوي القوة](https://en.wikipedia.org/wiki/Idempotence) لأن الرسائل قد تُسلَّم مرتين، ويجب أن يتعامل مع الأحداث الواصلة خارج الترتيب، وقد لا تتضمن `page` الطلب `ord-1042` بعد.

## متى تستخدمه

- حين تختلف أحمال القراءة والكتابة اختلافًا حادًا في الشكل، أو الحجم، أو حاجات التوسع، ولا يخدم نموذج واحد أيًّا منهما جيدًا.
- في نطاق تعاوني بقواعد عمل حقيقية في جانب الكتابة، حيث تريد تجميعات خالية من شواغل العرض والتقارير.
- حين يحتاج عدة مستهلكين إلى عروض مختلفة للبيانات نفسها: قائمة بوابة، وفهرس بحث، وجدول تحليلات.
- حين تنشر أحداث نطاق مسبقًا، أو تستخدم مصادر الأحداث، فتكون الإسقاطات خطوة تالية طبيعية.
- حين يستطيع المستخدمون تحمّل تأخير قصير بين إجراء تغيير ورؤيته في كل مكان، أو تستطيع واجهة المستخدم إخفاء ذلك التأخير.

## متى لا تستخدمه

- في شاشات CRUD البسيطة حيث يطابق شكل القراءة شكل الكتابة. فنموذج واحد مع بضعة استعلامات مختارة جيدًا أرخص بكثير.
- للنظام كله افتراضيًا. طبّق CQRS على السياقات المحدودة التي تحتاجه ودع البقية وشأنها.
- حين يتطلب المستخدمون أو العمليات اللاحقة أن تعكس كل قراءة أحدث كتابة، ولا تستطيع التصميم حول التأخر.
- مع فريق جديد على المراسلة، وتساوي القوة، والاتساق النهائي، وتحت موعد نهائي. فأنماط الإخفاق دقيقة والتصحيح صعب.
- حين تحل نسخة قراءة أو [العرض المجسّد](../العرض-المجسّد/) في قاعدة البيانات نفسها مشكلة الأداء وحدها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل نموذج أبسط ومركّز على مهمة واحدة | نموذجان، مع شيفرة تزامن، للبناء والصيانة |
| نماذج القراءة مشكّلة لكل شاشة، فالاستعلامات سريعة وتافهة | يظهر الاتساق النهائي في صورة «حفظته لكنني لا أراه» |
| تتوسع القراءات والكتابات باستقلال، حتى على مخازن مختلفة | يجب أن تعالج الإسقاطات التكرارات، وإعادة الترتيب، وإعادات البناء |
| يمكن إضافة عروض جديدة دون لمس منطق العمل | بنية تحتية أكثر: طوابير، ومرحّلات، ومراقبة تأخر الإسقاطات |
| يبقى نموذج الكتابة خاليًا من شواغل التقارير والعرض | سهل الإفراط في التطبيق، فتتحول الميزات البسيطة إلى أنظمة موزعة |

التوتر المحوري بين وضوح النموذج وبساطة النظام. يجعل التقسيم كل نصف أسهل استدلالًا بشكل كبير، لكن الكل يصبح نظامًا موزعًا صغيرًا، بتأخر، وضمانات تسليم، وإجراءات إعادة بناء. وتستحق تلك المقايضة حين تتباعد حاجات القراءة والكتابة حقًا، وهي سيئة حين لا تتباعد. وخطوة وسيطة مفيدة إبقاء مسارات شيفرة أوامر واستعلامات منفصلة فوق قاعدة بيانات واحدة أولًا؛ فتكسب أغلب وضوح الشيفرة وتستطيع الانتقال إلى مخازن منفصلة لاحقًا إن تطلب الحمل ذلك.

## ملاحظات التنفيذ

- **ابدأ في قاعدة بيانات واحدة.** مسارات شيفرة منفصلة وجداول قراءة في قاعدة البيانات نفسها، تُحدَّث في المعاملة نفسها، تمنحك CQRS دون اتساق نهائي. ولا تنتقل إلى الإسقاطات غير المتزامنة إلا حين تحتاج.
- **انشر الأحداث بموثوقية.** كتابة الحالة ثم النشر إلى سمسار في خطوتين يفقد الأحداث عند الانهيارات. استخدم [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) أو التقاط تغيّر البيانات.
- **اجعل الإسقاطات متساوية القوة وقابلة لإعادة البناء.** تتبّع آخر موضع حدث معالج لكل إسقاط، واحتفظ بطريقة لإعادة تشغيل التاريخ في نموذج قراءة جديد.
- **عالج «اقرأ ما كتبت» في واجهة المستخدم.** أعد المعرّف والإصدار الجديدين من الأمر، ثم اعرض نتيجة متفائلة أو استطلع نموذج القراءة حتى يصل إلى ذلك الإصدار.
- **أبقِ الأوامر صغيرة وكاشفة للنية.** `ShipOrder` أفضل من `UpdateOrder` بحقل حالة، لأنه يخبر نموذج الكتابة أي قاعدة يفرض.
- **راقب تأخر الإسقاطات** مقياسًا من الدرجة الأولى. فنماذج القراءة القديمة توقف لا يبلّغ عنه أي سجل أخطاء.

## استخدامات معروفة

- نشر غريغ يونغ وأودي دهان النمط في مجتمع .NET نحو عامَي 2009 و2010.
- يوفّر Axon Framework لـJava نواقل أوامر، ومعالجات أحداث، ومعالجات استعلامات مبنية حول CQRS.
- يستخدم تطبيق eShopOnContainers المرجعي من Microsoft نهج CQRS مبسطًا في خدمة الطلبات المصغرة، موثقًا في دليل معمارية الخدمات المصغرة لـ.NET من Microsoft.
- كثيرًا ما تُقرن EventStoreDB (الآن KurrentDB) بإسقاطات CQRS في الأنظمة القائمة على مصادر الأحداث.

## أنماط ذات صلة

- [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): المبدأ على مستوى الطرق الذي يمدّه CQRS إلى نماذج كاملة.
- [مصادر الأحداث](../مصادر-الأحداث/): شريك شائع يخزّن نموذج الكتابة أحداثًا؛ مستقل عن CQRS.
- [العرض المجسّد](../العرض-المجسّد/): نماذج القراءة في CQRS عروض مجسّدة تُصان من جانب الكتابة.
- [حدث النطاق](../حدث-النطاق/): الرسائل المعتادة التي تحمل التغييرات من نموذج الكتابة إلى الإسقاطات.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): ينشر تلك الأحداث بموثوقية بجانب تغيير الحالة.
- [التجميعة](../التجميعة/): حد الاتساق الذي تحمّله معالجات الأوامر وتحفظه.
- [السياق المحدود](../السياق-المحدود/): النطاق الذي يُقرَّر عنده هل يستحق CQRS العناء.
- [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/): الأسلوب الأوسع الذي تنتمي إليه الإسقاطات غير المتزامنة.

## المراجع وقراءات إضافية

- Greg Young، «CQRS Documents»، 2010. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler، «CQRS»، martinfowler.com، 2011. <https://martinfowler.com/bliki/CQRS.html>
- Udi Dahan، «Clarified CQRS»، 2009. <https://udidahan.com/2009/12/09/clarified-cqrs/>
- Microsoft، «CQRS pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs>
- Chris Richardson، «Pattern: Command Query Responsibility Segregation (CQRS)»، microservices.io. <https://microservices.io/patterns/data/cqrs.html>
- Bertrand Meyer، *Object-Oriented Software Construction*، الطبعة الثانية، Prentice Hall، 1997. مصدر فصل الأوامر عن الاستعلامات.
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. يتناول الفصل 4 CQRS خيارًا معماريًا.
- ويكيبيديا، «Command Query Responsibility Segregation». <https://en.wikipedia.org/wiki/Command_Query_Responsibility_Segregation>
