---
title: الضغط العكسي
slug: الضغط-العكسي
category: resilience
kind: pattern
summary: دع المستهلك البطيء يضغط عائدًا على المنتج السريع عبر مخازن محدودة وإشارات طلب، فيبطئ المنتج بدلًا من إغراقه.
aliases:
  - الضغط العكسي
  - التحكم في التدفق
  - إشارة الطلب
  - Backpressure
  - Back Pressure
  - Flow Control
tags:
  - flow-control
  - streaming
  - reactive
  - overload
related:
  - التخلص-من-الحمل
  - الخنق
  - تحديد-المعدل
  - موازنة-الحمل-عبر-الطوابير
  - المنتج-والمستهلك
  - الأنظمة-التفاعلية
  - معالجة-التدفقات
---
# الضغط العكسي

## ملخص

الضغط العكسي إشارة تغذية راجعة تنتقل صعودًا من مستهلك إلى منتج وتقول «أبطئ، لا أستطيع المواكبة». كل مخزن بينهما محدود، وحين يمتلئ مخزن، ينتظر المنتج (أو يُقال له أن يطلب أقل) بدلًا من تكديس مزيد من العمل. فيعمل النظام بسرعة أبطأ مراحله، دون نفاد الذاكرة أو إسقاط البيانات بصمت.

## أسماء أخرى

Back pressure، و[التحكم في التدفق](https://en.wikipedia.org/wiki/Flow_control_(data)) (flow control)، وإشارة الطلب (demand signaling). ويسميه كتاب Nygard *Release It!* «Create Back Pressure».

## الغرض

إبقاء خط معالجة مستقرًا حين يستطيع منتج توليد العمل أسرع مما يستطيع مستهلك معالجته، بحد كل طابور وتمرير حدود المستهلك عائدًا إلى المنتج.

## المشكلة

تستورد خدمة مخزون تغذية منتجات ليلية من مورّد: ملف بحجم 4 غيغابايت بنحو 12 مليون سطر. تقرأ النسخة الأولى الملف بأسرع ما يسمح القرص وتستدعي `saveProduct` لكل سطر دون انتظار. تعمل القراءة بنحو 200,000 سطر في الثانية. وتقبل قاعدة البيانات نحو 3,000 upsert في الثانية.

خلال ثوانٍ تكون هناك ملايين الوعود المعلّقة، يحمل كلٌّ كائن منتج محلَّلًا وطلب قاعدة بيانات ينتظر اتصالًا. وتنمو الذاكرة متجاوزة 6 غيغابايت ويقتل نظام التشغيل العملية. وتبدأ إعادة المحاولة من البداية وتخفق بالطريقة نفسها.

الإصلاح الأول المعتاد، «أضف طابورًا أكبر في المنتصف»، لا يفعل إلا نقل المشكلة. فالطابور غير المحدود بين منتج سريع ومستهلك بطيء ينمو دائمًا حتى ينكسر شيء، لأن الفجوة بين المعدلين لا تنغلق أبدًا. ويظهر الإخفاق نفسه في الخدمات التي تقرأ من وسيط رسائل أسرع مما تستطيع الكتابة إلى قاعدة بيانات، وفي خوادم WebSocket التي تخزّن الرسائل لعملاء جوال بطيئين، وفي الخدمات المصغرة التي توزع الطلبات على جار أبطأ.

## السياق والقوى المؤثرة

- **تختلف المعدلات وتتذبذب.** نادرًا ما يعمل المنتجون والمستهلكون بالسرعة نفسها، وتتغير سرعة المستهلك مع الحمل على اعتمادياته.
- **الذاكرة محدودة.** كل عنصر مخزّن يكلف ذاكرة؛ والمخزن غير المحدود تسرب ذاكرة بطيء تحت الحمل الزائد المستمر.
- **تُخفي المخازن المشكلات.** يمتص المخزن الكبير الدفقات بلطف، ثم يضيف تأخيرًا هائلًا، مشكلة يسميها عالم الشبكات [انتفاخ المخازن](https://en.wikipedia.org/wiki/Bufferbloat).
- **بعض المنتجين يستطيعون الانتظار، وبعضهم لا.** يستطيع قارئ ملف التوقف إلى ما لا نهاية؛ ولا يستطيع مستشعر يُصدر قياسات أو مستخدم ينقر زرًا.
- **يجب أن تعبر الإشارات الحدود.** داخل عملية واحدة، يكفي انتظار وعد. وعبر شبكة، يجب أن تكون إشارة الإبطاء جزءًا من البروتوكول.
- **لا تزال الإنتاجية مهمة.** إبطاء المنتج بعدوانية زائدة يترك المستهلك خاملًا.

## الحل

استبدل كل تسليم غير محدود بآخر محدود، واجعل الحد يتواصل. وهناك أسلوبان رئيسيان:

- **الدفع الحاجب أو المنتظَر.** يدفع المنتج إلى مخزن محدود. وحين يمتلئ المخزن، لا يكتمل الدفع حتى تتحرر مساحة. وفي الشيفرة اللاتزامنية، تستغرق `await channel.send(item)` ببساطة وقتًا أطول. فيبطئ المنتج بلا أي بروتوكول صريح.
- **السحب أو المدفوع بالطلب.** يخبر المستهلك المنتج كم عنصرًا هو مستعد له («أرسل لي 64»)، ولا يجوز للمنتج أبدًا إرسال أكثر من الطلب المعلّق. وهذا نموذج [Reactive Streams](https://en.wikipedia.org/wiki/Reactive_Streams)، حيث يستدعي المشترك `request(n)`، والنوافذ القائمة على الأرصدة في TCP وHTTP/2.

المشاركون:

- **المنتج**: يولّد العمل ويحترم الإشارة بالانتظار أو بعدم إرسال إلا ما طُلب.
- **المخزن المحدود**: يحمل عددًا محدودًا من العناصر لتلطيف الدفقات القصيرة.
- **المستهلك**: يعالج العناصر بإيقاعه الطبيعي ويشير إلى السعة، ضمنيًا بتصريف المخزن أو صراحةً عبر الطلب.
- **سياسة الفيضان**: ما يحدث حين لا يستطيع منتج الإبطاء. والخيارات الإسقاط (الأحدث أو الأقدم)، أو أخذ العينات، أو التجميع، أو الإخفاق. واختيارها صراحة جزء من النمط.

يختلف الضغط العكسي عن جيرانه في مكان عيش القرار وما يحدث للعمل. ففي [التخلص من الحمل](../التخلص-من-الحمل/)، يتخلص خادم مثقل من الطلبات؛ ومع الضغط العكسي، يُحتفظ بالعمل ويُبطأ المنتج. ويفرض [تحديد المعدل](../تحديد-المعدل/) و[الخنق](../الخنق/) ميزانية ثابتة مختارة مسبقًا؛ ويتبع الضغط العكسي سعة المستهلك الفعلية المتغيرة. ويمتص [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/) الدفقات في طابور دائم، ولا ينجح جيدًا إلا حين يصرّف ذلك الطابور مستهلكون يسحبون بإيقاعهم، وهو ضغط عكسي مطبّق على جانب المستهلك.

## البنية

```mermaid
sequenceDiagram
    participant P as Producer
    participant B as Bounded buffer (capacity 3)
    participant C as Consumer
    P->>B: send(item 1..3)
    Note over B: buffer full
    P->>B: send(item 4)
    Note over P: send awaits
    C->>B: take()
    B-->>C: item 1
    B-->>P: send(item 4) completes
    C->>B: request more when ready
```

يملأ المنتج المخزن حتى يمتلئ. ولا يكتمل إرساله التالي. وفقط حين يأخذ المستهلك عنصرًا تنفتح مساحة وينتهي الإرسال المنتظِر. فتصبح سرعة المنتج الآن محكومة بسرعة المستهلك، مع امتصاص المخزن للدفقات القصيرة بينهما.

## مثال

القناة أدناه مخزن محدود صغير لـTypeScript اللاتزامنية. لا تُحسم `send` إلا حين توجد مساحة، ولا تُحسم `take` إلا حين يوجد عنصر. وإغلاق القناة يتيح للمستهلكين الإنهاء بنظافة.

```typescript
export class ChannelClosedError extends Error {
  constructor() {
    super("Channel is closed");
    this.name = "ChannelClosedError";
  }
}

export class BoundedChannel<T> {
  private readonly items: T[] = [];
  private readonly waitingSenders: Array<() => void> = [];
  private readonly waitingTakers: Array<(result: IteratorResult<T>) => void> = [];
  private closed = false;

  constructor(private readonly capacity: number) {
    if (capacity < 1) throw new RangeError("capacity must be at least 1");
  }

  get size(): number {
    return this.items.length;
  }

  async send(item: T): Promise<void> {
    while (this.items.length >= this.capacity && !this.closed) {
      await new Promise<void>((resolve) => this.waitingSenders.push(resolve));
    }
    if (this.closed) throw new ChannelClosedError();

    const taker = this.waitingTakers.shift();
    if (taker) taker({ value: item, done: false });
    else this.items.push(item);
  }

  take(): Promise<IteratorResult<T>> {
    const item = this.items.shift();
    if (item !== undefined) {
      this.waitingSenders.shift()?.(); // one slot freed, wake one sender
      return Promise.resolve({ value: item, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.waitingTakers.push(resolve));
  }

  close(): void {
    this.closed = true;
    for (const wake of this.waitingSenders.splice(0)) wake();
    for (const taker of this.waitingTakers.splice(0)) taker({ value: undefined, done: true });
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    while (true) {
      const result = await this.take();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

الآن استيراد المنتجات من المشكلة. قارئ الملف هو المنتج؛ وعدد ثابت من كتّاب قاعدة البيانات هم المستهلكون. ولأن `readline` تمر على تدفق الملف بكسل، فانتظار `send` يوقف القراءة أيضًا، فيصل الضغط العكسي حتى القرص.

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

interface ProductRow {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

function parseLine(line: string): ProductRow {
  const [sku, name, price, stock] = line.split("\t");
  return { sku, name, priceCents: Math.round(Number(price) * 100), stock: Number(stock) };
}

async function importFeed(path: string, writers = 8): Promise<number> {
  const channel = new BoundedChannel<ProductRow[]>(16); // at most 16 batches in memory
  let imported = 0;

  const producer = (async () => {
    const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
    let batch: ProductRow[] = [];
    try {
      for await (const line of lines) {
        batch.push(parseLine(line));
        if (batch.length === 500) {
          await channel.send(batch); // waits while the writers are behind
          batch = [];
        }
      }
      if (batch.length > 0) await channel.send(batch);
    } finally {
      channel.close();
    }
  })();

  const consumers = Array.from({ length: writers }, async () => {
    for await (const batch of channel) {
      await upsertProducts(batch); // about 3,000 rows per second across all writers
      imported += batch.length;
    }
  });

  await Promise.all([producer, ...consumers]);
  return imported;
}

const count = await importFeed("/data/feeds/supplier-2024-06-01.tsv");
console.log(`Imported ${count} products`);

declare function upsertProducts(rows: ProductRow[]): Promise<void>;
```

تبقى الذاكرة الآن مسطحة: تُخزَّن 16 دفعة من 500 صف على الأكثر، زائد الدفعات الثماني قيد الكتابة. ويستغرق الاستيراد ما تحتاجه قاعدة البيانات لا أكثر، ولا ترى قاعدة البيانات أبدًا أكثر من 8 كتابات متزامنة. والضبط مسألة اختيار حجم المخزن (تحمّل الدفقات) وعدد الكتّاب (إنتاجية المستهلك).

عبر شبكة، تحتاج الفكرة نفسها دعمًا من البروتوكول. ففي مستهلك رسائل، يعني ذلك ضبط حد جلب مسبق حتى لا يرسل الوسيط رسائل غير مُقرّ بها أكثر مما تستطيع معالجته. وفي خدمة HTTP، يعني إرجاع `429` أو `503` مع `Retry-After` حتى يبطئ المستدعي، وعند هذه النقطة يلتقي الضغط العكسي وإسقاط الحمل.

## متى تستخدمه

- حين يستطيع منتج توليد البيانات أسرع مما يستطيع مستهلك معالجتها، ولو أحيانًا.
- حين تبث مدخلات كبيرة: ملفات، وتصديرات قواعد بيانات، وتغذيات تغييرات، ووسائط.
- حين يعتمد مستهلك على مورد بحد صارم، مثل مجمع اتصالات قاعدة بيانات أو حصة واجهة برمجية لطرف ثالث.
- حين تبني خطوط معالجة من مراحل لكلٍّ منها إنتاجية مختلفة.
- حين يستطيع المنتج تحمّل الانتظار، أو يدعم البروتوكول بينهما إشارة الطلب.

## متى لا تستخدمه

- حين لا يمكن إبطاء المنتج، مثل القياسات الحية أو بيانات السوق التي تفقد قيمتها حين تتأخر. اختر سياسة فيضان صريحة (الإسقاط، أو أخذ العينات، أو التجميع) أو [التخلص من الحمل](../التخلص-من-الحمل/).
- حين يكون المصدر غير موثوق وإيقافه يُبقي الموارد مفتوحة، مثل العملاء المجهولين على نقطة نهاية عامة. ارفض العمل الزائد سريعًا بدلًا من ترك عملاء بطيئين يثبّتون الاتصالات.
- للأحمال القصيرة المحدودة التي تتسع براحة في الذاكرة. فـ`Promise.all` عادية على 200 عنصر لا تحتاج قناة.
- حين تكون المشكلة الحقيقية نقص سعة دائمًا. فالضغط العكسي يُبقي النظام مستقرًا بينما يتأخر، لكن المتراكم يظل ينمو عند المصدر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ذاكرة محدودة وتأخير متوقع داخل خط المعالجة | الإنتاجية محدودة بأبطأ مرحلة |
| لا فقدان صامت للبيانات: يُؤخَّر العمل، لا يُسقط | يدفع الانتظار صعودًا، حيث قد يظهر مهلًا للمستخدمين |
| يتكيف تلقائيًا مع السعة الحقيقية للمستهلك | يحتاج دعمًا من البروتوكول عبر حدود العمليات |
| يجعل عنق الزجاجة مرئيًا: من ينتظر يشير إليه | أصعب استدلالًا؛ والجمود ممكن مع الدورات بين المراحل |
| ينجح على كل مقياس، من التدفقات داخل العملية إلى نوافذ TCP | يجب ضبط أحجام المخازن لتحمّل الدفقات مقابل التأخير |

التوتر المحوري بين الامتصاص والرفض. المخازن الكبيرة تمتص الدفقات وتُبقي الجميع مشغولين، لكنها تؤخر إشارة الإبطاء وتضيف تأخيرًا؛ والمخازن الصغيرة تمرر الإشارة فورًا لكنها تترك المراحل خاملة بين الدفقات. والافتراضي الجيد مخزن يغطي بضع ثوانٍ من الإنتاجية العادية على الأكثر، مع مقاييس لمدى امتلائه. وحين يكون مخزن ممتلئًا باستمرار، لديك مشكلة سعة لا يفعل الضغط العكسي إلا جعلها مرئية.

## ملاحظات التنفيذ

- **جد كل طابور غير محدود.** طوابير مجمعات الخيوط، والمصفوفات في الذاكرة، وتوزيعات `Promise.all` غير المحدودة، ومخازن العملاء الافتراضية مذنبون شائعون.
- **استخدم ما توفره المنصة.** تشير تدفقات Node.js إلى الضغط العكسي عبر القيمة المرجعة من `write()` وحدث `drain`، وتوصله `stream.pipeline` لك. وتستخدم تدفقات WHATWG `highWaterMark` و`desiredSize`. وتوفر وسطاء الرسائل إعدادات الجلب المسبق أو الحد الأقصى قيد النقل.
- **احترم الإشارة.** تجاهل إرجاع `write()` للقيمة `false` والكتابة مع ذلك يعطّل الضغط العكسي كليًا بينما يبدو صحيحًا.
- **حُدّ الزمن كما المساحة.** اجمع الإرسالات المنتظِرة مع [المهلة](../المهلة/) أو إلغاء، حتى لا يجمّد مستهلك عالق المنتجين إلى الأبد.
- **احذر الدورات.** إن انتظرت المرحلة A المرحلة B وانتظرت B المرحلة A، قد تتجمد المخازن المحدودة. أبقِ خطوط المعالجة لادورية أو أعطِ مسارات التغذية الراجعة سعتها الخاصة.
- **قِس إشغال المخازن.** مقياس لمدى امتلاء كل مخزن يُظهر أين عنق الزجاجة ومتى ينتقل.

## استخدامات معروفة

- نافذة الاستقبال المنزلقة في TCP، التي تتيح لمستقبِل حد كمية البيانات غير المُقرّ بها التي يجوز لمرسل إرسالها.
- نوافذ التحكم في التدفق لكل تدفق ولكل اتصال في HTTP/2 وgRPC.
- مواصفة Reactive Streams، التي ينفذها Project Reactor وRxJava وAkka Streams، والمضمنة في Java 9 بوصفها `java.util.concurrent.Flow`.
- تدفقات Node.js ومعيار WHATWG Streams المستخدم في المتصفحات وأوقات تشغيل JavaScript الحديثة.
- قنوات Go المخزّنة، التي تحجب المرسلين حين تمتلئ.
- مستهلكو Kafka وRabbitMQ الذين يتحكمون في الاستقبال عبر حجم الاستطلاع وحدود الجلب المسبق.

## أنماط ذات صلة

- [التخلص من الحمل](../التخلص-من-الحمل/): يتخلص من العمل الزائد حين لا يمكن أو لا ينبغي إبطاء المنتج.
- [الخنق](../الخنق/): يطبّق ميزانية ثابتة بدلًا من اتباع السعة الحية للمستهلك.
- [تحديد المعدل](../تحديد-المعدل/): حصص لكل عميل، كثيرًا الطريقة التي يُعبَّر بها عن الضغط العكسي عند حد واجهة برمجية.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): مخزن دائم يصرّفه المستهلكون بإيقاعهم.
- [المنتج والمستهلك](../المنتج-والمستهلك/): نمط التزامن الذي يجعله الضغط العكسي آمنًا تحت الحمل الزائد المستمر.
- [الأنظمة التفاعلية](../الأنظمة-التفاعلية/): الأسلوب المعماري الذي يعامل الضغط العكسي خاصية جوهرية.
- [معالجة التدفقات](../معالجة-التدفقات/): خطوط معالجة يكون فيها الضغط العكسي بين المشغّلات أساسيًا.

## المراجع وقراءات إضافية

- Jonas Bonér وDave Farley وRoland Kuhn وMartin Thompson، «The Reactive Manifesto»، الإصدار 2.0، 2014، ومدخل مسرده عن back-pressure. <https://www.reactivemanifesto.org/glossary>
- Roland Kuhn وBrian Hanafee وJamie Allen، *Reactive Design Patterns*، Manning، 2017. ويغطي الفصل 16 أنماط التحكم في التدفق ومنها Pull وManaged Queue وDrop. <https://www.manning.com/books/reactive-design-patterns>
- مواصفة Reactive Streams. <https://www.reactive-streams.org/>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- توثيق Node.js، «Backpressuring in Streams». <https://nodejs.org/en/learn/modules/backpressuring-in-streams>
- WHATWG، «Streams Standard». <https://streams.spec.whatwg.org/>
- David Yanacek، «Avoiding insurmountable queue backlogs»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Microsoft، «Queue-Based Load Leveling pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- ويكيبيديا، «Flow control (data)». <https://en.wikipedia.org/wiki/Flow_control_(data)>
