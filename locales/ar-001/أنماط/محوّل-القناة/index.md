---
title: محوّل القناة
slug: محوّل-القناة
category: enterprise-integration
kind: pattern
summary: صِل تطبيقًا لا يعرف شيئًا عن المراسلة بنظام مراسلة بوضع محوّل بينهما يحوّل بيانات التطبيق وأحداثه إلى رسائل، والرسائل إلى استدعاءات على التطبيق.
aliases:
  - محوّل القناة
  - الموصِّل
  - موصِّل المصدر والمصب
  - Channel Adapter
  - Connector
  - Source and sink connector
tags:
  - messaging
  - integration
  - legacy-systems
  - adapters
related:
  - جسر-المراسلة
  - بوابة-المراسلة
  - مترجم-الرسائل
  - مُنشِّط-الخدمة
  - المحوّل
  - طبقة-مكافحة-الفساد
  - المستهلك-بالاستطلاع
  - نقطة-نهاية-الرسائل
---
# محوّل القناة

## ملخص

يجلس محوّل القناة بجانب تطبيق لم يُبنَ قط للمراسلة ويصله بنظام مراسلة. في طريق الخروج، يراقب التطبيق (قاعدة بياناته، أو واجهته البرمجية، أو ملفاته، أو واجهة مستخدمه) وينشر ما يراه رسائلَ. وفي طريق الدخول، يستهلك الرسائل ويستدعي التطبيق عبر أي واجهة يقدّمها التطبيق مسبقًا. ويبقى التطبيق دون تغيير؛ والمحوّل يتحدث اللغتين.

## أسماء أخرى

الموصِّل. وتسمّي Kafka Connect والأدوات المشابهة المحوّلات الصادرة «موصِّلات مصدر» والواردة «موصِّلات مصب». ويستخدم Spring Integration وApache Camel مصطلح محوّل القناة مباشرة.

## الغرض

تمكين تطبيق من المشاركة في المراسلة دون تعديله، بوضع مكوّن مخصص بين واجهات التطبيق الخاصة وقنوات نظام المراسلة.

## المشكلة

يشغّل تاجر تجزئة نظام إدارة مستودعات (WMS) اشتُري قبل خمسة عشر عامًا. يعمل، ويعرفه موظفو المستودع، ولا أحد يستطيع تغيير شيفرته. يكشف قاعدة بيانات SQL وواجهة HTTP برمجية صغيرة لإنشاء حجوزات المخزون. وكل شيء آخر في الشركة انتقل إلى [البرمجيات الوسيطة الموجهة بالرسائل](https://en.wikipedia.org/wiki/Message-oriented_middleware): تنشر خدمة الطلبات `OrderPlaced`، وتنتظر خدمة إشعار العملاء `ShipmentDispatched` لإرسال أرقام التتبع بالبريد.

لا يستطيع WMS نشر أي شيء. تظهر الشحنات صفوفًا في جدول `shipments` حين يمسح عامل تعبئة طردًا. ولا يستطيع استهلاك أي شيء أيضًا: الطريقة الوحيدة لحجز المخزون استدعاء واجهته البرمجية.

الالتفافات البديهية سيئة. تعليم خدمة الطلبات استدعاء واجهة WMS مباشرة يقرنها بواجهة قديمة وبتوفر WMS. وجعل خدمة الإشعارات تستطلع قاعدة بيانات WMS ينشر معرفة مخطط مملوك في خدمة حديثة، والمستهلك التالي الذي يحتاج بيانات الشحن سيستطلعها مجددًا. وتغيير WMS خارج الطاولة.

## السياق والقوى المؤثرة

- **لا يستطيع التطبيق التغير أو ينبغي ألا يتغير.** إنه منتج مورّد، أو نظام قديم، أو نظام يملكه فريق آخر بأولويات أخرى.
- **للتطبيق واجهة ما.** قاعدة بيانات، أو واجهة برمجية، أو ملفات، أو أداة سطر أوامر، حتى شاشة للكشط. يمكن مراقبة شيء أو استدعاؤه.
- **يريد المستهلكون رسائل، لا تلك الواجهة.** يريدون أحداثًا وأوامر معرّفة جيدًا على القنوات، مستقلة عن داخليات التطبيق.
- **يتسرب نموذج بيانات التطبيق.** بلا حد، تنتشر أسماء الجداول والحقول المملوكة في كل مستهلك.
- **المراقبة ناقصة.** يفوّت الاستطلاع الحالات الوسيطة ويضيف تأخيرًا؛ وتتطلب المشغِّلات وسجلات التغيير صلاحيات قاعدة بيانات؛ وقد لا تكشف الواجهات البرمجية ما تحتاجه.
- **إخفاقات على الجانبين.** يجب أن يتكيف المحوّل مع تعطل التطبيق، وتعطل نظام المراسلة، والانهيارات بين القراءة والنشر.

## الحل

ابنِ مكوّنًا منفصلًا، محوّل القناة، يعرف واجهة التطبيق وواجهة نظام المراسلة البرمجية كلتيهما. يكشف محوّل صادر (مصدر) التغييرات ذات الصلة في التطبيق وينشرها رسائلَ. ويتلقى محوّل وارد (مصب) الرسائل من قناة ويحوّلها إلى استدعاءات على التطبيق. ولا يرى التطبيق رسالة أبدًا.

يصف Hohpe وWoolf المحوّلات على طبقات مختلفة: واجهة المستخدم (كشط الشاشة، الملاذ الأخير)، ومنطق العمل (استدعاء الواجهة البرمجية للتطبيق)، والبيانات (قراءة قاعدة بياناته أو الكتابة فيها مباشرة). فضّل أعلى طبقة تعطيك ما تحتاجه، لأنها تحترم قواعد التطبيق، ولا تنزل إلى طبقة البيانات إلا حين لا تكشف الواجهة البرمجية المعلومة.

المشاركون:

- **التطبيق**: غير مدرك للمراسلة. يقدّم واجهة برمجية، أو قاعدة بيانات، أو ملفات، أو شاشات.
- **محوّل القناة**: عملية (أو موصِّل مهيأ) تحمل الاتصالين.
- **كاشف التغيير** (صادر): مستطلع بنقطة تفتيش، أو قارئ سجل تغييرات قاعدة البيانات باستخدام [التقاط تغييرات البيانات](https://en.wikipedia.org/wiki/Change_data_capture)، أو مراقب ملفات، أو مستقبِل خطافات ويب.
- **مترجم الرسائل**: يربط بين نموذج التطبيق وصيغة رسائل القناة. كثيرًا مضمّن في المحوّل، وأحيانًا [مترجم الرسائل](../مترجم-الرسائل/) منفصل لاحقًا.
- **القنوات**: القنوات الصادرة والواردة التي ينشر إليها المحوّل ويستهلك منها.
- **مخزن نقطة التفتيش**: يتذكر إلى أين قرأ المحوّل الصادر، حتى لا تتخطى إعادات التشغيل ولا تُغرق.

كيف يختلف عن جيرانه؟ [بوابة المراسلة](../بوابة-المراسلة/) يعيش *داخل* تطبيق تتحكم فيه ويخفي واجهة المراسلة البرمجية عن بقية شيفرة ذلك التطبيق. ومحوّل القناة يجلس *خارج* تطبيق لا تستطيع تغييره. و[جسر المراسلة](../جسر-المراسلة/) يصل نظامي مراسلة أحدهما بالآخر، بينما يصل محوّل القناة نظام مراسلة بتطبيق. ونمط [المحوّل](../المحوّل/) على مستوى الكائنات يحوّل واجهة صنف إلى أخرى داخل برنامج؛ ويطبّق محوّل القناة الفكرة نفسها على نطاق أنظمة كاملة.

## البنية

```mermaid
flowchart LR
    subgraph WMS[Warehouse management system]
        DB[(shipments table)]
        API[Reservation HTTP API]
    end
    subgraph Adapter[WMS channel adapter]
        OUT[Outbound poller + translator]
        IN[Inbound consumer + translator]
        CP[(checkpoint)]
    end
    DB --> OUT
    OUT --> CP
    OUT --> T1[(warehouse.shipments.dispatched)]
    T2[(warehouse.reservations.requested)] --> IN
    IN --> API
    T1 --> N[Notification service]
    O[Order service] --> T2
```

يستطلع النصف الصادر جدول الشحنات للصفوف المتغيرة منذ نقطة تفتيشه، ويترجم كلًّا منها إلى رسالة `ShipmentDispatched`، وينشرها، ثم يقدّم نقطة التفتيش. ويستهلك النصف الوارد أوامر الحجز، ويترجمها إلى صيغة طلبات واجهة WMS البرمجية، ويستدعي الواجهة، ويقرّ. ولا تعرف خدمة الطلبات ولا خدمة الإشعارات أن WMS، أو جدول SQL، أو واجهة برمجية قديمة موجودة.

## مثال

يستطلع المحوّل الصادر أدناه بنقطة تفتيش مركبة (طابع زمني ومعرّف) حتى لا تُتخطى الصفوف المشتركة في طابع زمني، وينشر قبل تقديم نقطة التفتيش حتى يسبب انهيار إعادة إرسال لا فجوة.

```typescript
interface WmsShipmentRow {
  SHIP_ID: number;
  ORD_REF: string;
  CARRIER_CD: string;
  TRACK_NO: string | null;
  STATUS_CD: "PK" | "DS" | "CN"; // packed, dispatched, canceled
  UPD_TS: Date;
}

interface WmsDatabase {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface Checkpoint { updatedAt: string; shipId: number }
interface CheckpointStore {
  load(name: string): Promise<Checkpoint | undefined>;
  save(name: string, checkpoint: Checkpoint): Promise<void>;
}

interface Publisher {
  publish(channel: string, message: { id: string; type: string; body: unknown }): Promise<void>;
}

interface ShipmentDispatched {
  orderId: string;
  shipmentId: string;
  carrier: string;
  trackingNumber: string;
  dispatchedAt: string;
}

const CARRIERS: Record<string, string> = { UP: "ups", FX: "fedex", DH: "dhl" };

function toShipmentDispatched(row: WmsShipmentRow): ShipmentDispatched | undefined {
  if (row.STATUS_CD !== "DS" || row.TRACK_NO === null) return undefined;
  return {
    orderId: row.ORD_REF.trim(),
    shipmentId: `wms-${row.SHIP_ID}`,
    carrier: CARRIERS[row.CARRIER_CD] ?? "other",
    trackingNumber: row.TRACK_NO.trim(),
    dispatchedAt: row.UPD_TS.toISOString(),
  };
}

export class ShipmentSourceAdapter {
  private static readonly NAME = "wms-shipments";

  constructor(
    private readonly wms: WmsDatabase,
    private readonly checkpoints: CheckpointStore,
    private readonly publisher: Publisher,
    private readonly pollIntervalMs = 5_000,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    let checkpoint =
      (await this.checkpoints.load(ShipmentSourceAdapter.NAME)) ?? { updatedAt: new Date(0).toISOString(), shipId: 0 };

    while (!signal.aborted) {
      const rows = await this.wms.query<WmsShipmentRow>(
        `select SHIP_ID, ORD_REF, CARRIER_CD, TRACK_NO, STATUS_CD, UPD_TS
           from SHIPMENTS
          where (UPD_TS > $1) or (UPD_TS = $1 and SHIP_ID > $2)
          order by UPD_TS, SHIP_ID
          fetch first 200 rows only`,
        [new Date(checkpoint.updatedAt), checkpoint.shipId],
      );

      for (const row of rows) {
        const event = toShipmentDispatched(row);
        if (event) {
          await this.publisher.publish("warehouse.shipments.dispatched", {
            id: `${event.shipmentId}:dispatched`, // stable id lets consumers drop resends
            type: "ShipmentDispatched",
            body: event,
          });
        }
        checkpoint = { updatedAt: row.UPD_TS.toISOString(), shipId: row.SHIP_ID };
        await this.checkpoints.save(ShipmentSourceAdapter.NAME, checkpoint);
      }

      if (rows.length < 200) await new Promise((resolve) => setTimeout(resolve, this.pollIntervalMs));
    }
  }
}
```

يستهلك النصف الوارد أوامر الحجز ويستدعي واجهة WMS البرمجية. ويترجم الأخطاء أيضًا: 409 من WMS يعني «محجوز مسبقًا»، وهو نجاح لمستهلك مرة واحدة على الأقل.

```typescript
interface ReserveStock {
  reservationId: string;
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

interface CommandConsumer<T> {
  subscribe(channel: string, handler: (command: T) => Promise<void>): void;
}

export class ReservationSinkAdapter {
  constructor(private readonly wmsBaseUrl: string, private readonly apiKey: string) {}

  attach(consumer: CommandConsumer<ReserveStock>): void {
    consumer.subscribe("warehouse.reservations.requested", (command) => this.reserve(command));
  }

  private async reserve(command: ReserveStock): Promise<void> {
    const response = await fetch(`${this.wmsBaseUrl}/api/v1/rsv`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": this.apiKey },
      body: JSON.stringify({
        RSV_REF: command.reservationId,
        ORD_REF: command.orderId,
        ITEMS: command.lines.map((l) => ({ ITEM_NO: l.sku, QTY: l.quantity })),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok || response.status === 409) return; // 409: duplicate RSV_REF, already done
    throw new Error(`WMS reservation failed with HTTP ${response.status}`); // broker redelivers
  }
}

// Wiring, in the adapter's own process.
declare const wmsDb: WmsDatabase;
declare const checkpointStore: CheckpointStore;
declare const busPublisher: Publisher;
declare const reservationConsumer: CommandConsumer<ReserveStock>;

const shutdown = new AbortController();
new ReservationSinkAdapter("https://wms.internal.example.com", "wms-api-key-from-vault").attach(reservationConsumer);
void new ShipmentSourceAdapter(wmsDb, checkpointStore, busPublisher).run(shutdown.signal);
```

لا تغادر الأسماء القديمة (`SHIP_ID`، و`ORD_REF`، و`RSV_REF`) المحوّل أبدًا. هذا المحوّل يؤدي واجبًا مزدوجًا [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/).

## متى تستخدمه

- حين يجب أن تدمج تطبيقًا جاهزًا، أو قديمًا، أو من طرف ثالث لا تستطيع تغييره لكن له قاعدة بيانات، أو واجهة برمجية، أو إسقاط ملفات، أو واجهة مستخدم.
- حين تحتاج عدة مستهلكين بيانات من النظام نفسه، وتريد أن ينشرها محوّل واحد مرة بدلًا من أن يستطلعه كل مستهلك.
- حين تريد إبقاء النموذج المملوك لنظام خارجي خارج خدماتك.
- حين تهاجر بعيدًا عن نظام تدريجيًا وتحتاجه أن يبث الرسائل ويتلقاها في الأثناء.
- حين يمكن وصل المصادر والمصاب القياسية (قواعد البيانات، وتخزين الكائنات، وفهارس البحث، وواجهات SaaS البرمجية) بموصِّلات جاهزة بدلًا من شيفرة مخصصة.

## متى لا تستخدمه

- حين تملك التطبيق وتستطيع تغييره. فانشر الرسائل من داخله عبر [بوابة المراسلة](../بوابة-المراسلة/)، مثاليًا مع صندوق صادر، بدلًا من الهندسة العكسية لقاعدة بياناته من الخارج.
- حين تصل نظامي مراسلة. فذلك [جسر المراسلة](../جسر-المراسلة/).
- حين يحتاج مستهلك واحد استعلامًا متزامنًا واحدًا. فقد يكون استدعاء واجهة برمجية مباشر أبسط من محوّل لا تزامني.
- حين تتجاوز قراءة قاعدة البيانات مباشرة قواعد العمل أو شروط الترخيص، ولا تستطيع واجهة المورّد البرمجية توفير ما تحتاجه. فتحدث إلى المورّد قبل بناء محوّل على مستوى البيانات ستندم عليه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يدمج التطبيقات دون تغييرها | مكوّن آخر للنشر، والمراقبة، والإبقاء عاملًا |
| يُبقي النماذج المملوكة خارج المستهلكين | تنكسر المحوّلات على مستوى البيانات حين يغيّر المورّد المخطط |
| يخدم محوّل واحد مستهلكين كثيرين | يضيف الاستطلاع تأخيرًا وحملًا؛ ويحتاج التقاط تغييرات البيانات صلاحيات |
| توجد موصِّلات جاهزة للأنظمة الشائعة | لا يستطيع المحوّل نشر إلا ما يستطيع مراقبته؛ وكثيرًا ما تضيع النية |
| يعزل إخفاقات النظام القديم عن الحافلة | التكرارات والفجوات ممكنة حول الانهيارات ويجب التصميم لها |

التوتر المحوري بين عدم التطفل والأمانة. كلما قل لمسك للتطبيق، قلت معرفتك بما حدث فعلًا داخله. فصف غيّر حالته من `PK` إلى `DS` يخبرك بالحالة النهائية، لا بأن عامل تعبئة صحح خطأً بينهما. وتحمل المحوّلات ذات الطبقات الأعلى (الواجهة البرمجية، وأحداث التطبيق) معنى أكثر لكنها تحتاج تعاونًا أكثر؛ والمحوّلات ذات الطبقات الأدنى (قاعدة البيانات، والملفات) متاحة دائمًا لكنها لا ترى إلا البيانات. اختر أعلى طبقة يسمح بها التطبيق، واقبل أن محوّل القناة حد ثقة: تحقق مما تقرؤه، لأن التطبيق لم يعد أحدًا قط بأن يكون متسقًا للقرّاء الخارجيين.

## ملاحظات التنفيذ

- **قدّم نقطة التفتيش بعد النشر.** لا تقدّم نقطة التفتيش إلا بعد تأكيد الرسالة. ستحصل على تكرارات عرضية، لا فجوات أبدًا، وينبغي أن يكون المستهلكون متساوي القوى.
- **استخدم نقاط تفتيش مركبة.** الطابع الزمني وحده يتخطى الصفوف المشتركة في طابع زمني عبر حدود الاستطلاع. اقرنه بمفتاح فريد متزايد.
- **احذر الساعة ورؤية المعاملات.** صف مثبَّت متأخرًا بطابع زمني أبكر قد ينزلق خلف نقطة التفتيش. استخدم نافذة تداخل صغيرة، أو تسلسل قاعدة بيانات، أو التقاط تغييرات البيانات من سجل المعاملات.
- **أبقِ الترجمة عند الحافة.** اربط بـ[نموذج البيانات القياسي](../نموذج-البيانات-القياسي/) داخل المحوّل، حتى لا يرى المستهلكون الرموز القديمة أبدًا.
- **اجعل الجانب الوارد متساوي القوى.** مرّر مرجعًا مستقرًا إلى التطبيق (مثل `RSV_REF` أعلاه) حتى لا تنشئ الأوامر المعاد تسليمها آثارًا مكررة.
- **احترم سعة التطبيق.** قد يُغرق محوّل وارد نظامًا قديمًا أثناء تراكم. حدّ التزامن والمعدل.
- **اكشف الصحة.** أبلغ عن التخلف (الوقت منذ آخر استطلاع ناجح، وعمر نقطة التفتيش) مقاييسَ؛ فالمحوّل الصامت يبدو كيوم عمل هادئ.

## استخدامات معروفة

- تشغّل Kafka Connect موصِّلات مصدر تقرأ من أنظمة خارجية إلى مواضيع Kafka وموصِّلات مصب تكتب المواضيع إلى أنظمة خارجية.
- Debezium مجموعة موصِّلات مصدر تحوّل سجلات معاملات قواعد البيانات إلى تدفقات أحداث تغيير.
- يوفر Spring Integration محوّلات قنوات واردة وصادرة للملفات، وJDBC، وHTTP، والبريد، وأنظمة أخرى كثيرة.
- تعمل مكونات Apache Camel محوّلات قنوات بين المسارات ومئات التقنيات الخارجية.

## أنماط ذات صلة

- [بوابة المراسلة](../بوابة-المراسلة/): النظير داخل التطبيق للشيفرة التي تملكها.
- [جسر المراسلة](../جسر-المراسلة/): يصل نظام مراسلة بنظام مراسلة، حيث يصل المحوّل تطبيقًا بنظام مراسلة.
- [مترجم الرسائل](../مترجم-الرسائل/): يحوّل الصيغ؛ عادةً مضمّن في المحوّل.
- [مُنشِّط الخدمة](../مُنشِّط-الخدمة/): يصل قناة بخدمة داخل تطبيق تتحكم فيه، كثيرًا مثل محوّل وارد.
- [المحوّل](../المحوّل/): النمط على مستوى الكائنات للفكرة نفسها.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): الدافع في نمذجة النطاق لإبقاء النموذج القديم خلف المحوّل.
- [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/): تقنية الاستطلاع التي يستخدمها المحوّل الصادر كثيرًا مقابل التطبيق.
- [نقطة نهاية الرسائل](../نقطة-نهاية-الرسائل/): المفهوم العام؛ ومحوّل القناة نقطة نهاية لتطبيق لا يملك واحدة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Channel Adapter»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ChannelAdapter.html>
- توثيق Apache Kafka، «Kafka Connect». <https://kafka.apache.org/documentation/#connect>
- توثيق Confluent، «Kafka Connect». <https://docs.confluent.io/platform/current/connect/index.html>
- توثيق Debezium. <https://debezium.io/documentation/reference/stable/index.html>
- مرجع Spring Integration، «Channel Adapter». <https://docs.spring.io/spring-integration/reference/channel-adapter.html>
- توثيق Apache Camel، «Channel Adapter». <https://camel.apache.org/components/latest/eips/channel-adapter.html>
- Microsoft، «Anti-corruption Layer pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- ويكيبيديا، «Change data capture». <https://en.wikipedia.org/wiki/Change_data_capture>
