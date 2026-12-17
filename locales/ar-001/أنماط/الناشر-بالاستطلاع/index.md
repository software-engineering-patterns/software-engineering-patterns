---
title: الناشر بالاستطلاع
slug: الناشر-بالاستطلاع
category: microservices
kind: pattern
summary: انشر الرسائل المكتوبة إلى جدول صندوق صادر باستعلام الجدول دوريًا عن الصفوف غير المنشورة، وإرسالها إلى وسيط الرسائل، ووسمها بأنها منشورة.
aliases:
  - الناشر بالاستطلاع
  - مستطلع الصندوق الصادر
  - ناقل الرسائل بالاستطلاع
  - Polling Publisher
  - Outbox Poller
  - Polling Message Relay
tags:
  - messaging
  - microservices
  - consistency
  - databases
related:
  - صندوق-الصادر-المعاملاتي
  - تتبع-سجل-المعاملات
  - المستقبِل-متساوي-القوى
  - التقاط-تغيّر-البيانات
  - المستهلك-بالاستطلاع
  - المستهلكون-المتنافسون
  - التسليم-المضمون
  - الملحمة
---
# الناشر بالاستطلاع

## ملخص

الناشر بالاستطلاع أبسط ناقل رسائل لـ[صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/). تقوم عملية خلفية [باستطلاع](https://en.wikipedia.org/wiki/Polling_(computer_science)) جدول الصندوق الصادر مرارًا بحثًا عن رسائل لم تُنشر بعد، وترسلها إلى وسيط الرسائل، ثم تسمها بأنها منشورة أو تحذفها. ولا يحتاج إلا SQL عاديًا، فيعمل مع أي قاعدة بيانات علائقية، على حساب حمل الاستعلامات وتأخير يصل إلى فاصل استطلاع واحد.

## أسماء أخرى

مستطلع الصندوق الصادر (outbox poller)، وناقل الرسائل بالاستطلاع (polling message relay).

## الغرض

نقل الرسائل التي ثبّتتها خدمة في جدول صندوقها الصادر إلى وسيط الرسائل بموثوقية، باستخدام استعلامات قاعدة بيانات عادية فقط، حتى تُنشر كل رسالة مُثبتة في النهاية مرة واحدة على الأقل.

## المشكلة

يشغّل عمل اشتراكات صغير خدمة فوترة على MySQL. حين تُصدر فاتورة، يجب أن تنشر الخدمة `InvoiceIssued` حتى تستطيع خدمة البريد إرسالها وخدمة المحاسبة قيدها. وقد تعلّم الفريق بالطريقة الصعبة أن النشر مباشرة بعد تثبيت قاعدة البيانات يفقد الأحداث حين تموت العملية بينهما، فاعتمدوا [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): تُثبَّت الفاتورة وصف الصندوق الصادر معًا.

الآن يحتاجون ناقلًا. نظروا في [تتبع سجل المعاملات](../تتبع-سجل-المعاملات/)، لكن خطة MySQL المُدارة لديهم تقيّد الوصول إلى السجل الثنائي، ولم يشغّل أحد في الفريق موصل CDC (التقاط تغييرات البيانات) قط، وهم يصدرون نحو 40 فاتورة في الدقيقة. فالناقل الذي يحتاج عنقودًا مخصصًا، وامتيازات تكرار، ومراقبة جديدة آلية أكثر بكثير مما تستحقه المشكلة. يحتاجون شيئًا يعمل داخل الخدمة التي ينشرونها أصلًا، ويستخدم اتصال قاعدة البيانات الذي يملكونه أصلًا، ويستطيع أي مهندس قراءته في خمس دقائق.

## السياق والقوى المؤثرة

- **الموثوقية.** لا يجوز أن تضيع أي رسالة مُثبتة، حتى لو انهار الناقل في منتصف دفعة.
- **البساطة.** ينبغي أن يكون الناقل سهل البناء، والاختبار، والتشغيل بالمهارات والبنية التحتية القائمة.
- **قابلية النقل.** ينبغي أن يعمل على أي قاعدة بيانات SQL، بما فيها الخدمات المُدارة التي تخفي سجلاتها.
- **التأخير.** ينبغي أن تصل الرسائل قريبًا بشكل معقول، وإن لم يكن بالضرورة خلال ملي ثوانٍ.
- **حمل قاعدة البيانات.** كل استطلاع استعلام على قاعدة البيانات الرئيسية.
- **التزامن.** قد تشغّل عدة نسخ من الخدمة الناقل في وقت واحد؛ ويجب ألا تدوس بعضها.
- **الترتيب.** قد يحتاج المستهلكون رسائل الكيان نفسه بالترتيب.

## الحل

شغّل حلقة، عادةً داخل عملية الخدمة أو عاملًا صغيرًا بجانبها، تفعل هذا كل فاصل:

1. ابدأ معاملة.
2. اختر دفعة من صفوف الصندوق الصادر غير المنشورة، الأقدم أولًا، مع قفلها حتى تتخطاها نسخ الناقل الأخرى (`FOR UPDATE SKIP LOCKED` في PostgreSQL وMySQL 8).
3. انشر كل صف إلى الوسيط وانتظر الإقرار.
4. سِم الصفوف بأنها منشورة (أو احذفها).
5. ثبّت.

إن انهار الناقل بعد النشر وقبل التثبيت، تبقى الصفوف غير منشورة وستُرسل مجددًا في الجولة التالية. فالتسليم إذن مرة واحدة على الأقل، ويجب أن يكون المستهلكون متساويي القوى.

المشاركون:

- **الخدمة**: تدرج صفوف العمل وصفوف الصندوق الصادر في المعاملة المحلية نفسها.
- **جدول الصندوق الصادر**: طابور الرسائل المعلقة، بفهرس يجعل إيجاد «الأقدم غير المنشور» رخيصًا.
- **الناشر بالاستطلاع**: الحلقة التي تقرأ الصفوف، وتنشرها، وتسمها.
- **وسيط الرسائل**: يتلقى الرسائل.
- **المستهلكون**: يزيلون التكرار بمعرّف الرسالة، وفق [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).

لا تخلط هذا بـ[المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/)، نمط المراسلة الذي يسحب فيه المتلقي الرسائل من قناة حين يكون جاهزًا. فالناشر بالاستطلاع يقع على جانب الإرسال ويستطلع جدول قاعدة بيانات، لا قناة رسائل. ومقارنة بـ[تتبع سجل المعاملات](../تتبع-سجل-المعاملات/)، الذي يقرأ سجل قاعدة البيانات نفسه، يقايض الناشر بالاستطلاع التأخير، والإنتاجية، وترتيب التثبيت الصارم بالبساطة وقابلية النقل.

## البنية

```mermaid
sequenceDiagram
    participant S as Billing service
    participant DB as Database
    participant P as Polling publisher
    participant B as Broker
    S->>DB: BEGIN; INSERT invoice; INSERT outbox row; COMMIT
    loop every interval
        P->>DB: BEGIN; SELECT unpublished rows FOR UPDATE SKIP LOCKED
        DB-->>P: batch of rows
        P->>B: publish each message
        B-->>P: ack
        P->>DB: UPDATE outbox SET published_at = now(); COMMIT
    end
```

لا تكتب الخدمة إلا إلى قاعدة بياناتها. ويستيقظ الناشر، ويطالب بدفعة صفوف تحت أقفال صفوف، وينشرها، ويسمها في المعاملة نفسها التي تحمل الأقفال. وتتخطى نسخة ناشر ثانية تعمل بالتزامن الصفوف المقفلة وتطالب بالدفعة التالية بدلًا من ذلك، فتتشارك النسخ العمل على طريقة [المستهلكون المتنافسون](../المستهلكون-المتنافسون/).

## مثال

يستخدم هذا الناشر node-postgres وKafkaJS. يستطلع سريعًا ما دام هناك تراكم ويتراجع حين يكون الجدول فارغًا، ويستطيع العمل بأمان في كل نسخة من الخدمة.

```typescript
import type { Pool } from "pg";
import type { Producer } from "kafkajs";

/*
CREATE TABLE outbox (
  id             uuid PRIMARY KEY,
  aggregate_type text        NOT NULL,
  aggregate_id   text        NOT NULL,
  event_type     text        NOT NULL,
  payload        jsonb       NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  published_at   timestamptz
);
CREATE INDEX outbox_unpublished ON outbox (created_at) WHERE published_at IS NULL;
*/

interface OutboxRow {
  id: string;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  payload: unknown;
}

export interface PollingPublisherOptions {
  batchSize: number;
  idleDelayMs: number;   // wait when nothing was found
  busyDelayMs: number;   // wait between full batches
}

export class PollingPublisher {
  private stopped = false;

  constructor(
    private readonly pool: Pool,
    private readonly producer: Producer,
    private readonly options: PollingPublisherOptions,
  ) {}

  async run(): Promise<void> {
    while (!this.stopped) {
      let published = 0;
      try {
        published = await this.publishBatch();
      } catch (error) {
        console.error("outbox publish failed; will retry", error);
      }
      const delay = published === this.options.batchSize ? this.options.busyDelayMs : this.options.idleDelayMs;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  async publishBatch(): Promise<number> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query<OutboxRow>(
        `SELECT id, aggregate_type, aggregate_id, event_type, payload
           FROM outbox
          WHERE published_at IS NULL
          ORDER BY created_at
          LIMIT $1
          FOR UPDATE SKIP LOCKED`,
        [this.options.batchSize],
      );
      if (rows.length === 0) {
        await client.query("COMMIT");
        return 0;
      }

      // Group by topic so each send is one request per topic.
      await this.producer.sendBatch({
        topicMessages: groupByTopic(rows).map(([topic, batch]) => ({
          topic,
          messages: batch.map((row) => ({
            key: row.aggregate_id,
            value: JSON.stringify(row.payload),
            headers: { messageId: row.id, eventType: row.event_type },
          })),
        })),
      });

      await client.query("UPDATE outbox SET published_at = now() WHERE id = ANY($1::uuid[])", [
        rows.map((row) => row.id),
      ]);
      await client.query("COMMIT");
      return rows.length;
    } catch (error) {
      await client.query("ROLLBACK"); // rows stay unpublished and are retried
      throw error;
    } finally {
      client.release();
    }
  }
}

function groupByTopic(rows: readonly OutboxRow[]): [string, OutboxRow[]][] {
  const groups = new Map<string, OutboxRow[]>();
  for (const row of rows) {
    const topic = `${row.aggregate_type}-events`;
    groups.set(topic, [...(groups.get(topic) ?? []), row]);
  }
  return [...groups.entries()];
}

// Usage: started alongside the HTTP server in every billing-service instance.
await kafkaProducer.connect();
const publisher = new PollingPublisher(pool, kafkaProducer, {
  batchSize: 100,
  idleDelayMs: 500,
  busyDelayMs: 0,
});
void publisher.run();
process.on("SIGTERM", () => publisher.stop());
```

`pool` و`kafkaProducer` هما مجمّع قاعدة البيانات القائم للخدمة ومنتج KafkaJS. ويُبقي الفهرس الجزئي استعلام «غير المنشور» رخيصًا حتى حين يحمل الجدول ملايين الصفوف المنشورة. ويحذف عمل تنظيف منفصل الصفوف المنشورة قبل أكثر من بضعة أيام، ما يُبقي الجدول صغيرًا ويترك أثر تدقيق قصيرًا للتصحيح.

## متى تستخدمه

- حين تستخدم [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) وحجم الرسائل منخفض إلى متوسط، لنقل حتى مئات الرسائل في الثانية.
- حين يكون تأخير مئات الملي ثانية إلى بضع ثوانٍ مقبولًا.
- حين لا تستطيع أو لا تريد الوصول إلى سجل معاملات قاعدة البيانات (قواعد بيانات مُدارة، وامتيازات محدودة، ولا خبرة في التقاط تغييرات البيانات).
- حين تريد أن يعيش الناقل في قاعدة شيفرة الخدمة نفسها، مختبرًا باختبارات تكاملها العادية.
- حين تبدأ للتو بالصندوق الصادر وتريد أبسط ناقل صحيح، مع خيار الانتقال إلى تتبع السجل لاحقًا.

## متى لا تستخدمه

- حين تكون الإنتاجية عالية بما يكفي بحيث تتنافس استعلامات الاستطلاع بشكل ملحوظ مع عبء العمل.
- حين يحتاج المستهلكون ترتيب تثبيت عامًا صارمًا. فالمعاملات المتزامنة قد تُثبَّت خارج ترتيب `created_at`، وتتداخل دفعات نسخ الناشر المتعددة.
- حين تكون متطلبات التأخير بضع ملي ثوانٍ. فالاستطلاع الأسرع يحرق سعة قاعدة البيانات في الغالب.
- حين تشغّل أصلًا بنية التقاط تغييرات البيانات؛ فيصبح [تتبع سجل المعاملات](../تتبع-سجل-المعاملات/) مجانيًا تقريبًا وأفضل تمامًا في التأخير والترتيب.
- حين لا يوجد صندوق صادر إطلاقًا وتريد فقط بث تغييرات الجداول إلى نظام آخر. فذلك [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعمل مع أي قاعدة بيانات SQL وامتيازات عادية | يضيف حمل استعلامات ثابتًا إلى قاعدة البيانات الرئيسية |
| بسيط البناء، والقراءة، والاختبار، والتصحيح | تأخير يصل إلى فاصل استطلاع واحد |
| يعمل داخل الخدمة القائمة؛ لا بنية تحتية جديدة | الترتيب تقريبي، خصوصًا مع عدة نسخ ناشر |
| تتيح أقفال الصفوف مع `SKIP LOCKED` لكل النسخ تشارك العمل | يحتاج جدول الصندوق الصادر تنظيفًا ليبقى صغيرًا وسريعًا |
| معالجة الإخفاق معاملات وإعادات محاولة عادية | التسليم مرة واحدة على الأقل، فيجب أن يزيل المستهلكون التكرار |

التوتر المحوري بين البساطة والكفاءة. يسأل الناشر بالاستطلاع قاعدة البيانات «هل من جديد؟» مرارًا وتكرارًا، وهو تبذير حين يكون الجواب عادةً لا وبطيء جدًا حين يكون الجواب «الكثير». وفي المقابل، لا يحتاج امتيازات، ولا موصلات، ولا مهارات تشغيلية جديدة. ولمعظم الخدمات التي تنشر أحجامًا متواضعة، تلك المقايضة ممتازة. قِس كلفة الاستعلامات والتأخير من الطرف إلى الطرف، وانتقل إلى تتبع السجل حين تقول الأرقام ذلك، لا قبله.

## ملاحظات التنفيذ

- **انشر، ثم سِم، في معاملة واحدة.** الوسم أولًا والنشر بعده يفقد الرسائل عند الانهيار. وحمل أقفال الصفوف حتى التثبيت يمنع الناشرين المتزامنين من الإرسال المزدوج في الحالة العادية.
- **فهرس للاستعلام.** يُبقي فهرس جزئي على الصفوف غير المنشورة (أو جدول معلقات منفصل) الاستطلاع رخيصًا مع نمو الجدول.
- **تراجع عند الخمول.** تقطع التأخيرات التكيفية الحمل أثناء الفترات الهادئة دون الإضرار بالإنتاجية أثناء الدفقات.
- **حافظ على الترتيب لكل كيان حين يلزم.** استخدم معرّف التجمع مفتاح تقسيم في الوسيط. وإن كان الترتيب الصارم لكل تجمع مهمًا مع عدة نسخ، شغّل ناشرًا واحدًا (منتخبًا بإيجار أو قفل استشاري) أو طالب بالصفوف بحسب التجمع.
- **توقّع التكرارات.** تحمل كل رسالة معرّفًا فريدًا؛ ويسجل المستهلكون المعرّفات المعالجة، كما في [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).
- **راقب التراكم.** نبّه على عدد أقدم صف غير منشور وعمره. فالتراكم المتزايد أول علامة على انقطاع الوسيط أو ناشر عالق.
- **عالج الرسائل السامة.** إن أخفق صف واحد دائمًا في النشر (كبير جدًا، أو موضوع غير صالح)، سجّل الخطأ وانقله جانبًا بدلًا من حجب الدفعة إلى الأبد.
- **لا تحمل المعاملات عبر انتظارات طويلة.** استخدم مهلة للوسيط حتى لا يُبقي وسيط بطيء الأقفال والاتصالات مفتوحة بلا حد.

## استخدامات معروفة

- يدعم إطار Eventuate Tram لدى Chris Richardson وضع استطلاع لخدمة التقاط تغييرات البيانات فيه بديلًا لتتبع السجل.
- تخزّن ميزة الصندوق الصادر في NServiceBus الرسائل الصادرة في قاعدة بيانات العمل في المعاملة نفسها وترسلها بعد ذلك، وهو تصميم وثيق الصلة مدمج في الإطار.
- تنفذ فرق كثيرة الناشر بالاستطلاع مباشرة في خدماتها باستعلامات `SKIP LOCKED` في PostgreSQL أو MySQL، ولهذا يصف توثيق كلتا قاعدتي البيانات `SKIP LOCKED` بأنه ملائم للجداول الشبيهة بالطوابير.

## أنماط ذات صلة

- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): النمط الذي يكمله هذا الناقل.
- [تتبع سجل المعاملات](../تتبع-سجل-المعاملات/): الناقل البديل الذي يقرأ سجل قاعدة البيانات؛ تأخير وترتيب أفضل، وآلية أكثر.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): مطلوب على جانب الاستهلاك لأن التسليم مرة واحدة على الأقل.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): التقنية العامة لبث تغييرات قاعدة البيانات، التي يطبقها تتبع السجل على الصندوق الصادر.
- [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/): نمط مختلف يستطلع قناة رسائل على جانب الاستلام.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): يصف كيف تتشارك عدة نسخ ناشر الصندوق الصادر باستخدام أقفال الصفوف.
- [التسليم المضمون](../التسليم-المضمون/): الخاصية التي يوفرها الصندوق الصادر والناقل معًا.
- [الملحمة](../الملحمة/): تعتمد خطوات الملحمة على النشر الموثوق لأحداثها وأوامرها.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 3، القسم عن المراسلة المعامَلية. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Polling publisher»، microservices.io. <https://microservices.io/patterns/data/polling-publisher.html>
- Chris Richardson، «Pattern: Transactional outbox»، microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- توثيق PostgreSQL، «SELECT»، القسم عن عبارة القفل و`SKIP LOCKED`. <https://www.postgresql.org/docs/current/sql-select.html>
- Microsoft، «Implement the Transactional Outbox pattern by using Azure Cosmos DB»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transactional-outbox-cosmos>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003، «Guaranteed Delivery» و«Polling Consumer».
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 11، «Stream Processing».
- ويكيبيديا، «Polling (computer science)». <https://en.wikipedia.org/wiki/Polling_(computer_science)>
