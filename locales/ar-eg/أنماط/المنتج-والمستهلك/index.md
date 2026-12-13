---
title: المنتج والمستهلك
slug: المنتج-والمستهلك
category: concurrency
kind: pattern
summary: افصل الشيفرة التي تنشئ العمل عن الشيفرة التي تعالجه بمخزن مؤقت محدود، حتى يعمل كل جانب بإيقاعه وينتظر الجانب السريع حين يكون المخزن ممتلئًا أو فارغًا.
aliases:
  - المنتج والمستهلك
  - المخزن المؤقت المحدود
  - طابور المنتج والمستهلك
  - Producer-Consumer
  - Bounded Buffer
  - Producer-Consumer Queue
tags:
  - concurrency
  - queues
  - backpressure
  - throughput
related:
  - التعليق-المحروس
  - الضغط-العكسي
  - المستهلكون-المتنافسون
  - موازنة-الحمل-عبر-الطوابير
  - مجمّع-الخيوط
  - الأنابيب-والمرشحات
  - المخزن-الحلقي
  - العمليات-التسلسلية-المتواصلة
---
# المنتج والمستهلك

## ملخص

يضع نمط المنتج والمستهلك مخزنًا مؤقتًا بين الأنشطة التي تنشئ عناصر العمل والأنشطة التي تعالجها. يضيف المنتجون العناصر إلى المخزن؛ ويأخذها المستهلكون منه. ويجعل المخزن *المحدود* المنتجين ينتظرون حين يمتلئ والمستهلكين ينتظرون حين يفرغ، فيعمل الجانبان بالتزامن، بسرعات مختلفة، دون أن يُغرق أحدهما الآخر أو يدور خاملًا. إنه من أقدم الأنماط في البرمجة المتزامنة ولا يزال العمود الفقري لمجمّعات الخيوط، وخطوط أنابيب التسجيل، واستيراد البيانات.

## أسماء أخرى

المخزن المؤقت المحدود (Bounded Buffer)، وطابور المنتج والمستهلك (Producer-Consumer Queue). استخدمه Edsger Dijkstra في الستينيات لتحفيز [السيمافورات](https://en.wikipedia.org/wiki/Semaphore_(programming))، والنسخة النموذجية في الكتب هي [مشكلة المنتج والمستهلك](https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem).

## الغرض

فصل إنتاج العمل عن استهلاكه حتى يستطيع كلٌّ منهما المتابعة بالتزامن وبمعدله، مع مخزن مؤقت محدود ينعّم الدفقات القصيرة ويطبق ضغطًا عكسيًا حين يتخلف أحد الجانبين.

## المشكلة

كل ليلة تستورد خدمة الطلبات لديك طلبات اليوم السابق من شريك سوق. تُرجع الواجهة البرمجية للشريك الطلبات في صفحات من 200. ويجب التحقق من كل طلب، وتحويله إلى نموذج مجالك، وكتابته إلى قاعدة بياناتك، وهذا يستغرق نحو 15 ملي ثانية لكل طلب.

التنفيذ الأول حلقة بسيطة: اجلب صفحة، واكتب طلباتها الـ200 واحدًا تلو الآخر، واجلب الصفحة التالية. تكون الشبكة خاملة بينما تعمل قاعدة البيانات، وقاعدة البيانات خاملة بينما تعمل الشبكة. ويستغرق استيراد 400,000 طلب قرابة ساعتين.

يجلب التنفيذ الثاني كل صفحة بأسرع ما يمكن ويطلق كتابة قاعدة بيانات لكل طلب دون انتظار. يكون الاستيراد سريعًا لدقيقة، ثم ترتفع الذاكرة إلى عدة جيجابايتات من الكتابات المعلقة، وينفد مجمّع اتصالات قاعدة البيانات، وتموت العملية بخطأ نفاد الذاكرة في منتصف الطريق، تاركةً يومًا مستوردًا نصفه.

تحتاج أن يتداخل الجلب والكتابة، وأن تعمل عدة كتابات بالتوازي، وحدًا أعلى لمدى تقدم الجالب على الكتّاب.

## السياق والقوى المؤثرة

- **يعمل الإنتاج والاستهلاك بمعدلات مختلفة**، وتتفاوت المعدلات عبر الزمن: صفحة بطيئة، أو نقطة تفتيش لقاعدة البيانات، أو دفقة طلبات كبيرة.
- **تداخل الاثنين يرفع الإنتاجية**، لأن أيًّا من الجانبين لا يضطر للخمول بينما يعمل الآخر.
- **التخزين المؤقت غير المحدود تسرب ذاكرة ينتظر يومًا بطيئًا.** إن سبق المنتجون المستهلكين مدة كافية، ينمو الطابور غير المحدود حتى تموت العملية.
- **قد يحتاج المستهلكون التوسع باستقلال**: منتج واحد ومستهلكون كثيرون، أو العكس.
- **يجب أن يكون الإغلاق منظمًا.** يحتاج المستهلكون معرفة متى لن تأتي عناصر أخرى، ويجب أن يوقف خطأ في أي جانب الآخر.
- **قد يهم الترتيب أو لا يهم.** يعالج المستهلكون المتعددون العناصر خارج الترتيب بالنسبة لبعضهم.

## الحل

أدخل مخزنًا مؤقتًا مشتركًا بسعة ثابتة وعمليتين حاجبتين:

- **put(item)**: إن كان في المخزن متسع، أضف العنصر؛ وإن كان ممتلئًا، علّق المنتج حتى يزيل مستهلك شيئًا.
- **take()**: إن كان في المخزن عناصر، أزل واحدًا؛ وإن كان فارغًا، علّق المستهلك حتى يضيف منتج شيئًا، أو حتى يُغلق المخزن ويُستنزف.

كلتا العمليتين [التعليق المحروس](../التعليق-المحروس/): «غير ممتلئ» يحرس `put`، و«غير فارغ» يحرس `take`. وأضف عملية **إغلاق** حتى يستطيع المنتجون الإشارة إلى نهاية التيار؛ فينهي المستهلكون ما هو مخزّن ثم يتوقفون.

المشاركون:

- **المنتجون**: ينشئون عناصر العمل ويضعونها بـ`put`. ولا يعرفون شيئًا عمن يستهلك.
- **المخزن المؤقت المحدود**: الطابور، وسعته، ومنطق الانتظار. وكثيرًا ما يُنفذ [مخزنًا مؤقتًا دائريًا](https://en.wikipedia.org/wiki/Circular_buffer).
- **المستهلكون**: يأخذون العناصر بـ`take` ويعالجونها. ولا يعرفون شيئًا عمن أنتج.
- **المنسّق**: يبدأ الجانبين، ويغلق المخزن حين ينتهي الإنتاج، وينشر الإخفاقات.

السعة هي مقبض الضبط الأساسي. تقرر كم من التذبذب يستطيع المخزن امتصاصه وكم ذاكرة قد يحمل، وهي الآلية التي يبطئ بها مستهلك بطيء منتجًا سريعًا: [الضغط العكسي](../الضغط-العكسي/) في أبسط صوره.

## البنية

```mermaid
flowchart LR
    P[Producer: fetch partner pages] -->|put, waits when full| B[(Bounded buffer, capacity 500)]
    B -->|take, waits when empty| C1[Consumer 1: write order]
    B -->|take, waits when empty| C2[Consumer 2: write order]
    B -->|take, waits when empty| C3[Consumer 3: write order]
    B -->|take, waits when empty| C4[Consumer 4: write order]
    P -.->|close when done| B
```

يجلب المنتج الصفحات ويضع الطلبات في المخزن حتى يحمل 500؛ ثم يعلّق `put` المنتج حتى يلحق المستهلكون. ويأخذ أربعة مستهلكين الطلبات بالتزامن ويكتبونها إلى قاعدة البيانات. وحين ينتهي المنتج، يغلق المخزن. فيستنزف المستهلكون ما تبقى، ثم يرون نهاية التيار ويخرجون. ولا تنتظر في أي لحظة أكثر من 500 طلب في الذاكرة، مهما بطؤت قاعدة البيانات.

## مثال

هذه القناة المحدودة هي النمط كله في نحو 60 سطرًا. تسلّم العناصر مباشرة إلى مستهلك منتظر حين يوجد، وتخزّن حتى سعتها، وتعلّق المنتجين بعد ذلك.

```typescript
export class ChannelClosedError extends Error {
  constructor(message = "channel is closed") {
    super(message);
    this.name = "ChannelClosedError";
  }
}

type PendingPut<T> = { item: T; resolve: () => void; reject: (error: Error) => void };

export class BoundedChannel<T> implements AsyncIterable<T> {
  private readonly buffer: T[] = [];
  private readonly takers: Array<(result: IteratorResult<T, undefined>) => void> = [];
  private readonly putters: PendingPut<T>[] = [];
  private closeReason: Error | undefined;
  private closed = false;

  constructor(private readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError("capacity must be >= 1");
  }

  put(item: T): Promise<void> {
    if (this.closed) return Promise.reject(this.closeReason ?? new ChannelClosedError());
    const taker = this.takers.shift();
    if (taker) {
      taker({ value: item, done: false }); // hand off directly to a waiting consumer
      return Promise.resolve();
    }
    if (this.buffer.length < this.capacity) {
      this.buffer.push(item);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => this.putters.push({ item, resolve, reject }));
  }

  take(): Promise<IteratorResult<T, undefined>> {
    if (this.buffer.length > 0) {
      const value = this.buffer.shift()!;
      const putter = this.putters.shift(); // room freed: admit one waiting producer
      if (putter) {
        this.buffer.push(putter.item);
        putter.resolve();
      }
      return Promise.resolve({ value, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.takers.push(resolve));
  }

  /** No more puts. Consumers drain the buffer, then finish. A reason marks an abnormal stop. */
  close(reason?: Error): void {
    if (this.closed) return;
    this.closed = true;
    this.closeReason = reason;
    for (const putter of this.putters.splice(0)) putter.reject(reason ?? new ChannelClosedError());
    for (const taker of this.takers.splice(0)) taker({ value: undefined, done: true });
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    for (;;) {
      const result = await this.take();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

يربط الاستيراد الليلي منتجًا واحدًا بأربعة مستهلكين. وإن أخفق مستهلك، يغلق القناة بخطئه، ما يوقف المنتج عند `put` التالي ويُظهر السبب الحقيقي.

```typescript
interface PartnerOrder { externalId: string; placedAt: string; lines: { sku: string; qty: number }[] }
interface PartnerApi { pages(since: Date): AsyncIterable<{ orders: PartnerOrder[] }> }
interface OrderRepository { upsertFromPartner(order: PartnerOrder): Promise<void> }

export async function importPartnerOrders(
  partner: PartnerApi,
  orders: OrderRepository,
  since: Date,
  { consumers = 4, bufferSize = 500 } = {},
): Promise<{ imported: number }> {
  const channel = new BoundedChannel<PartnerOrder>(bufferSize);

  const produce = async (): Promise<void> => {
    try {
      for await (const page of partner.pages(since)) {
        for (const order of page.orders) await channel.put(order); // waits when the buffer is full
      }
      channel.close();
    } catch (error) {
      channel.close(error as Error);
      throw error;
    }
  };

  const consume = async (): Promise<number> => {
    let count = 0;
    try {
      for await (const order of channel) {
        await orders.upsertFromPartner(order); // idempotent on externalId, so a rerun is safe
        count++;
      }
    } catch (error) {
      channel.close(error as Error);
      throw error;
    }
    return count;
  };

  const [, ...counts] = await Promise.all([
    produce(),
    ...Array.from({ length: consumers }, () => consume()),
  ]);
  return { imported: counts.reduce((sum, n) => sum + n, 0) };
}

const result = await importPartnerOrders(partnerClient, orderRepository, startOfYesterday());
console.info(`imported ${result.imported} partner orders`);

declare const partnerClient: PartnerApi;
declare const orderRepository: OrderRepository;
declare function startOfYesterday(): Date;
```

مع أربعة مستهلكين يعمل عمل قاعدة البيانات بعرض أربعة، ويتداخل الجلب مع الكتابة، وتبقى الذاكرة ثابتة عند نحو 500 طلب مخزّن. والاستيراد نفسه الذي استغرق ساعتين ينتهي الآن في نحو نصف ساعة، مقيدًا بقاعدة البيانات لا بوقت الخمول.

## متى تستخدمه

- حين تعمل مرحلتا عمل بسرعات مختلفة أو متغيرة، وتريدهما أن تتداخلا.
- حين يجب توسيع جانب باستقلال: قارئ واحد يغذي كتّابًا كثيرين، أو معالجات طلبات كثيرة تغذي كاتب سجلات واحدًا.
- حين تحتاج حدًا صارمًا على العمل الجاري لحماية الذاكرة أو موردًا لاحقًا.
- حين تريد تنعيم الدفقات: ينبغي امتصاص ارتفاع قصير في الإنتاج بدلًا من إسقاطه أو رفضه.
- حين ينبغي ألا يعرف المنتج أو يهتم كيف تُعالج العناصر، أو بكم عاملًا.

## متى لا تستخدمه

- حين يعمل المنتج والمستهلك دائمًا بالإيقاع نفسه والعمل ضئيل. فاستدعاء دالة مباشر أبسط وأسرع.
- حين يجب معالجة العناصر بترتيب صارم ولا يمكن تقسيم العمل. فالمستهلكون المتعددون يكسرون الترتيب؛ وقد لا يعطيك مستهلك واحد مكسبًا على حلقة. (انظر [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/) للمتغير أحادي المستهلك المستخدم لتحديثات الحالة المرتبة.)
- حين يعيش المنتجون والمستهلكون في عمليات أو خدمات مختلفة. استخدم وسيط رسائل مع [المستهلكون المتنافسون](../المستهلكون-المتنافسون/) و[موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/)؛ فالمخزن المؤقت في الذاكرة يفقد كل شيء عند الانهيار.
- حين يجب أن ينجو العمل من إعادات التشغيل. فالمخازن المؤقتة في الذاكرة غير متينة؛ استخدم طابورًا دائمًا أو [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/).
- حين يجب ألا ينتظر المنتج أبدًا، مثلًا مسار طلب حرج التأخير. فيجب حينها أن يُسقط المخزن الممتلئ، أو يرفض، أو يتخلص من الحمل بدلًا من الحجب؛ قرر تلك السياسة صراحةً.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يداخل الإنتاج والاستهلاك، رافعًا الإنتاجية | يضيف مكوّنًا، وسعة للضبط، ومنطق إغلاق |
| تحد السعة المحدودة الذاكرة وتطبق ضغطًا عكسيًا | يحجب المخزن الممتلئ المنتجين، ما قد يفاجئ المستدعين في الأعلى |
| يتوسع المنتجون والمستهلكون ويتطورون باستقلال | يفقد المستهلكون المتعددون الترتيب بين العناصر |
| يمتص الدفقات القصيرة دون إسقاط العمل | تضيع العناصر المخزنة عند الانهيار |
| بسيط، ومفهوم جيدًا، ومتاح في كل مكتبة قياسية | يحتاج نشر الأخطاء بين الجانبين تصميمًا متعمدًا |

التوتر المحوري حجم المخزن. المخزن الصغير يبقي الذاكرة منخفضة والتأخير متوقعًا لكنه يقرن الجانبين بإحكام، فأي تعثر في جانب يعطّل الآخر. والمخزن الكبير يفصلهما ويمتص الدفقات الطويلة، لكنه يخفي مستهلكًا بطيئًا جدًا بشكل دائم حتى يمتلئ المخزن، ويرفع قدر العمل الضائع عند الانهيار والوقت الذي تقضيه العناصر منتظرة. ويساعد [قانون Little](https://en.wikipedia.org/wiki/Little%27s_law): متوسط عدد العناصر في المخزن يساوي معدل الوصول مضروبًا في متوسط الانتظار، فاختر السعة من الدفقة التي تريد امتصاصها، وعامل المخزن الممتلئ دائمًا علامةً على أنك تحتاج مستهلكين أكثر، لا مخزنًا أكبر.

## ملاحظات التنفيذ

- **قيّد المخزن دائمًا.** «غير المحدود» أشيع علة إنتاجية في هذا النمط. و`LinkedBlockingQueue` في Java غير محدود افتراضيًا؛ مرر سعة.
- **قرر سياسة المخزن الممتلئ.** احجب المنتج (كما هنا)، أو أسقط الأحدث، أو أسقط الأقدم، أو ارفض بخطأ. كثيرًا ما تُسقط خطوط أنابيب التسجيل؛ وتحجب الاستيرادات المالية.
- **أشِر إلى النهاية صراحةً.** إغلاق القناة، أو وضع حارس «حبة سم» واحد لكل مستهلك، يخبر المستهلكين بالخروج. وبدونه ينتظرون إلى الأبد.
- **انشر الإخفاق في الاتجاهين.** يجب أن يوقف مستهلك فاشل المنتج، ويجب أن يوقف منتج فاشل المستهلكين. ويغلق المثال القناة بالخطأ فيرى كل جانب السبب نفسه.
- **اجعل المستهلكين متساويي القوة.** إن أعدت تشغيل استيراد فاشل، ستصل العناصر المعالجة قبل الإخفاق مجددًا؛ ويجعل [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/) ذلك غير ضار.
- **راقب عمق الطابور.** صدّر حجم المخزن ووقت انتظار المنتج مقاييسَ؛ فالمخزن المثبت عند السعة يعني أن المستهلكين هم عنق الزجاجة.
- **استخدم نسخة المكتبة حين تكون لديك خيوط.** `BlockingQueue` في Java، و`System.Threading.Channels` في .NET، والقنوات المخزنة في Go، و`queue.Queue` في Python كلها تنفذ هذا النمط بشكل صحيح.

## استخدامات معروفة

- تنفيذات `java.util.concurrent.BlockingQueue` في Java (`ArrayBlockingQueue`، و`LinkedBlockingQueue`) والمنفذات المبنية عليها.
- `System.Threading.Channels` في .NET، بقنوات محدودة وسياسات وضع امتلاء قابلة للتهيئة.
- القنوات المخزنة في Go، التي تجعل المنتج والمستهلك بدائية لغوية في تقليد [العمليات التسلسلية المتواصلة](../العمليات-التسلسلية-المتواصلة/).
- `queue.Queue` في Python مع `maxsize`.
- LMAX Disruptor، [المخزن الحلقي](../المخزن-الحلقي/) عالي الأداء يحل محل طابور بين المنتجين والمستهلكين.
- الملحقات اللاتزامنية لمكتبات التسجيل، التي تخزّن أحداث السجل لخيط كاتب خلفي.

## أنماط ذات صلة

- [التعليق المحروس](../التعليق-المحروس/): آلية الانتظار خلف `put` و`take` كليهما.
- [الضغط العكسي](../الضغط-العكسي/): المبدأ العام؛ والمخزن المؤقت المحدود أبسط صوره داخل العملية.
- [مجمّع الخيوط](../مجمّع-الخيوط/): طابور منتج ومستهلك للمهام بمجموعة ثابتة من مستهلكي العمال.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): الشكل نفسه عبر العمليات، باستخدام وسيط رسائل.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): طابور متين يحمي خدمة من ارتفاعات الحمل.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): يسلسل عدة مراحل منتج ومستهلك في خط أنابيب.
- [المخزن الحلقي](../المخزن-الحلقي/): تنفيذ مخزن مؤقت ثابت الحجم، كثيرًا خالٍ من الأقفال.
- [العمليات التسلسلية المتواصلة](../العمليات-التسلسلية-المتواصلة/): ينمذج التزامن كليًا عمليات تتواصل عبر القنوات.

## المراجع وقراءات إضافية

- Edsger W. Dijkstra، «Cooperating Sequential Processes»، EWD 123، 1965. <https://www.cs.utexas.edu/~EWD/transcriptions/EWD01xx/EWD123.html>
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006، الفصل 5، «Building Blocks»، عن الطوابير الحاجبة ونمط المنتج والمستهلك. <https://jcip.net/>
- Doug Lea، *Concurrent Programming in Java: Design Principles and Patterns*، الطبعة الثانية، Addison-Wesley، 1999.
- Oracle، «BlockingQueue»، توثيق Java SE 21 API. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/BlockingQueue.html>
- Microsoft، «System.Threading.Channels library»، توثيق .NET. <https://learn.microsoft.com/en-us/dotnet/core/extensions/channels>
- توثيق Python، «queue: A synchronized queue class». <https://docs.python.org/3/library/queue.html>
- ويكيبيديا، «Producer-consumer problem». <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
