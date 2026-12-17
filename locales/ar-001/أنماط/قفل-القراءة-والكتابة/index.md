---
title: قفل القراءة والكتابة
slug: قفل-القراءة-والكتابة
category: concurrency
kind: pattern
summary: قفل بوضعين، مشترك للقراء وحصري للكتّاب، فيستطيع قراء كثيرون المتابعة معًا بينما ينفرد كاتب بالبيانات.
aliases:
  - قفل القراءة والكتابة
  - قفل القراء والكاتب
  - القفل المشترك والحصري
  - Read-Write Lock
  - Readers-Writer Lock
  - Shared-Exclusive Lock
  - RW Lock
tags:
  - concurrency
  - locking
  - synchronization
  - performance
related:
  - كائن-المراقب
  - النسخ-عند-الكتابة
  - التحكم-المتفائل-في-التزامن
  - القفل-المحدود-النطاق
  - القفل-الاستراتيجي
  - القفل-المتشائم-دون-اتصال
  - القفل-مزدوج-الفحص
  - القفل-الموزع
---
# قفل القراءة والكتابة

## ملخص

يستبدل قفل القراءة والكتابة قفلًا حصريًا واحدًا بوضعين. يستطيع أي عدد من القراء حمل القفل في الوقت نفسه، لأن القراءة لا تغيّر شيئًا؛ ويحتاج الكاتب وصولًا حصريًا، فينتظر حتى لا يبقى قراء أو كتّاب ثم يحجب الجميع. وحين تفوق القراءات الكتابات بكثير وتستغرق كل قراءة وقتًا حقيقيًا، يتيح هذا للقراء العمل بالتوازي بدلًا من صف واحد.

## أسماء أخرى

قفل القراء والكاتب (Readers-Writer Lock)، والقفل المشترك والحصري (Shared-Exclusive Lock)، وRW Lock. وفي قواعد البيانات تظهر الفكرة نفسها أقفالًا مشتركة (S) وحصرية (X). وتصنفه ويكيبيديا تحت [قفل القراء والكاتب](https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock).

## الغرض

السماح بوصول متزامن للقراءة فقط إلى البيانات المشتركة مع ضمان انفراد الكاتب بالبيانات، حتى لا يرى القراء أبدًا تحديثًا نصف منجز ولا يتصادم الكتّاب أبدًا.

## المشكلة

تسعّر خدمة طلبات من مجموعة قوائم أسعار إقليمية مخزنة على القرص المحلي: `manifest.json` يحمل أسعار صرف العملات وإصدار الكتالوج، زائد ملف لكل منطقة. يقرأ عرض السعر البيان ثم ملف المنطقة، ويجب أن يراهما من النشر نفسه؛ فبيان من الإصدار 42 مع ملف أسعار من الإصدار 43 ينتج إجماليًا خاطئًا.

مرة كل ساعة ينزّل عمل مزامنة قوائم أسعار جديدة ويعيد كتابة الملفات واحدًا تلو الآخر. كل خطوة عملية ملف لاتزامنية، فتواصل عروض الأسعار العمل بين الكتابات. وبلا تنسيق، تقرأ بعض عروض الأسعار خليطًا من الملفات القديمة والجديدة.

الإصلاح الأول [قفل إقصاء](https://en.wikipedia.org/wiki/Lock_(computer_science)) عادي حول التسعير والمزامنة كليهما. هذا صحيح، لكن عروض الأسعار تعمل الآن واحدًا في كل مرة. هناك مئات عروض الأسعار في الثانية ومزامنة واحدة في الساعة، وقد جعلت المئات تنتظر بعضها للحماية من الواحدة. فالقراءات لا تتعارض مع القراءات؛ الكاتب وحده خطر.

## السياق والقوى المؤثرة

- **تهيمن القراءات.** تُقرأ البيانات أكثر بكثير مما تتغير، كثيرًا بمراتب أُسية.
- **تستغرق القراءات وقتًا كافيًا لأن تهم.** إن كانت القراءة بضع نانوثوانٍ من عمل في الذاكرة، فالقفل العادي أرخص من مسك دفاتر قفل القراءة والكتابة. ويؤتي النمط ثماره حين تتضمن القراءات إدخالًا وإخراجًا، أو اجتيازات كبيرة، أو خطوات متعددة.
- **يحتاج الكتّاب الحصرية.** الكاتب الذي يغيّر عدة قطع مترابطة يجب ألا يُلاحظ في منتصف الطريق.
- **يجب ألا يتضور الكتّاب.** مع تيار ثابت من القراء المتداخلين، لا يصل القفل الساذج أبدًا إلى صفر قراء، فينتظر الكاتب إلى الأبد.
- **يجب ألا يتضور القراء أيضًا.** السياسة التي تفضّل الكتّاب دائمًا قد تعطّل القراء تحت حمل كتابة كثيف.
- **الترقيات مغرية وخطرة.** الشيفرة التي تحمل قفل قراءة ثم تريد الكتابة مصدر كلاسيكي لـ[الجمود](https://en.wikipedia.org/wiki/Deadlock) حين يحاول قارئان الترقية في آن.

## الحل

تتبّع شيئين: كم قارئًا يحمل القفل حاليًا، وهل يحمله كاتب. وامنح الطلبات وفق قواعد قليلة:

- يُمنح طلب **القراءة** حين لا يحمل كاتب القفل، وتحت سياسة تفضيل الكتّاب أو العادلة، لا ينتظر كاتب.
- يُمنح طلب **الكتابة** حين لا يحمل القفل كاتب ولا قراء.
- حين يحرر كاتب، أيقظ إما الكاتب التالي أو دفعة القراء المنتظرين كلها، بحسب السياسة.
- حين يحرر آخر قارئ، أيقظ الكاتب المنتظر التالي.

المشاركون:

- **المورد المشترك**: البيانات أو الحالة الخارجية المحمية (ملفات الأسعار).
- **قفل القراءة والكتابة**: يحمل عدد القراء، وعلم الكاتب، وطابور المنتظرين، ويفرض السياسة.
- **القراء**: يأخذون القفل بالوضع المشترك ويجب ألا يعدّلوا المورد.
- **الكتّاب**: يأخذون القفل بالوضع الحصري وقد يعدّلون أي شيء.

السياسة هي قرار التصميم الحقيقي. **تفضيل القراء** يعظّم إنتاجية القراءة وقد يجوّع الكتّاب. **تفضيل الكتّاب** يجعل القراء الجدد يصطفون خلف أي كاتب منتظر، ما يبقي البيانات طازجة وقد يجوّع القراء تحت كتابات كثيفة. والسياسات **العادلة (FIFO، أو العادلة بالمراحل)** تمنح بترتيب الوصول، مجمّعة القراء المتتالين معًا. ووصف Courtois وHeymans وParnas المتغيرين الأولين في 1971 بصفتهما [مشكلة القراء والكتّاب](https://en.wikipedia.org/wiki/Readers%E2%80%93writers_problem).

## البنية

```mermaid
sequenceDiagram
    participant R1 as Reader 1
    participant R2 as Reader 2
    participant L as Read-write lock
    participant W as Writer
    participant R3 as Reader 3
    R1->>L: acquire read
    L-->>R1: granted (readers = 1)
    R2->>L: acquire read
    L-->>R2: granted (readers = 2)
    W->>L: acquire write
    Note over L: writer queued, readers active
    R3->>L: acquire read
    Note over L: queued behind the writer
    R1->>L: release read
    R2->>L: release read
    L-->>W: granted (exclusive)
    W->>L: release write
    L-->>R3: granted
```

يتشارك القارئان 1 و2 القفل. ويصل الكاتب ويصطف لأن قراءً نشطين. ويصل القارئ 3 بعد الكاتب، وتحت هذه السياسة العادلة، ينتظر خلفه بدلًا من القفز أمامه؛ وهذا ما يمنع تضور الكاتب. وحين يغادر آخر قارئ مبكر، يعمل الكاتب وحده، ثم يتابع القارئ المصطف.

## مثال

في JavaScript، لا يمكن مقاطعة الشيفرة التزامنية العادية، فلا يهم القفل إلا حين يمتد قسم حرج عبر نقاط `await`، وهذا بالضبط الوضع مع إدخال وإخراج ملفات متعدد الخطوات. يمنح هذا القفل الطلبات بترتيب الوصول ويُدخل القراء المتتالين معًا.

```typescript
type Waiter = { mode: "read" | "write"; grant: () => void };

export class AsyncReadWriteLock {
  private readers = 0;
  private writing = false;
  private readonly waiters: Waiter[] = [];

  async withRead<T>(work: () => Promise<T>): Promise<T> {
    await this.acquire("read");
    try {
      return await work();
    } finally {
      this.readers--;
      this.drain();
    }
  }

  async withWrite<T>(work: () => Promise<T>): Promise<T> {
    await this.acquire("write");
    try {
      return await work();
    } finally {
      this.writing = false;
      this.drain();
    }
  }

  private acquire(mode: "read" | "write"): Promise<void> {
    return new Promise<void>((grant) => {
      this.waiters.push({ mode, grant });
      this.drain();
    });
  }

  // Grant from the head of the queue: a batch of readers, or one writer.
  private drain(): void {
    while (this.waiters.length > 0 && !this.writing) {
      const next = this.waiters[0]!;
      if (next.mode === "write") {
        if (this.readers > 0) return;
        this.waiters.shift();
        this.writing = true;
        next.grant();
        return;
      }
      this.waiters.shift();
      this.readers++;
      next.grant();
    }
  }
}
```

يستخدم المخزن القفل حتى يرى عرض السعر دائمًا البيان وملف المنطقة من النشر نفسه.

```typescript
import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";

interface Manifest { version: number; usdRates: Record<string, number> }
interface PriceList { currency: string; prices: Record<string, number> } // sku -> minor units

export class PriceListStore {
  private readonly lock = new AsyncReadWriteLock();

  constructor(private readonly directory: string) {}

  async quote(region: string, sku: string, quantity: number) {
    return this.lock.withRead(async () => {
      const manifest = await this.readJson<Manifest>("manifest.json");
      const list = await this.readJson<PriceList>(`${region}.json`);
      const unitPrice = list.prices[sku];
      if (unitPrice === undefined) throw new Error(`no price for ${sku} in ${region}`);
      const rate = manifest.usdRates[list.currency] ?? 1;
      return { version: manifest.version, totalUsdCents: Math.round(unitPrice * quantity * rate) };
    });
  }

  async publish(manifest: Manifest, lists: Map<string, PriceList>): Promise<void> {
    await this.lock.withWrite(async () => {
      for (const [region, list] of lists) await this.writeJson(`${region}.json`, list);
      await this.writeJson("manifest.json", manifest); // manifest last
    });
  }

  private async readJson<T>(name: string): Promise<T> {
    return JSON.parse(await readFile(path.join(this.directory, name), "utf8")) as T;
  }

  private async writeJson(name: string, value: unknown): Promise<void> {
    const target = path.join(this.directory, name);
    await writeFile(`${target}.tmp`, JSON.stringify(value));
    await rename(`${target}.tmp`, target); // each file replaced atomically
  }
}

const store = new PriceListStore("/var/lib/orders/prices");

// Hundreds of concurrent quotes share the read lock...
const quotes = await Promise.all(
  cartLines.map((line) => store.quote("eu-west", line.sku, line.quantity)),
);
// ...while the hourly sync waits for them, then runs alone.
setInterval(async () => {
  const { manifest, lists } = await downloadPriceLists();
  await store.publish(manifest, lists);
}, 60 * 60 * 1_000);

declare const cartLines: { sku: string; quantity: number }[];
declare function downloadPriceLists(): Promise<{ manifest: Manifest; lists: Map<string, PriceList> }>;
```

لاحظ أن التنزيل يحدث خارج قفل الكتابة. خطوة النشر القصيرة وحدها حصرية؛ فحمل قفل كتابة عبر استدعاء شبكة بطيء سيحجب كل عرض سعر طوال مدته.

## متى تستخدمه

- حين تُقرأ البيانات المشتركة أكثر بكثير مما تُكتب، والقراءات الفردية طويلة بما يكفي (إدخال وإخراج، أو خطوات متعددة، أو مسوح كبيرة) لأن يؤتي تشغيلها بالتوازي ثماره.
- حين يحدّث كاتب عدة قطع مترابطة يجب أن تبدو متغيرة معًا.
- حين تحتاج تحديثات في المكان ولا تستطيع تحمّل نسخ البنية كلها مع كل كتابة.
- حين تقدم منصتك تنفيذًا مختبرًا جيدًا (`ReentrantReadWriteLock` في Java، و`ReaderWriterLockSlim` في .NET، و`RwLock` في Rust، و`sync.RWMutex` في Go، و`pthread_rwlock_t` في POSIX).

## متى لا تستخدمه

- حين تكون الأقسام الحرجة ضئيلة. فمسك الدفاتر الإضافي (وتنافس سطر الذاكرة المؤقتة على عدد القراء المشترك) قد يجعل قفل القراءة والكتابة أبطأ من قفل إقصاء عادي. قِس قبل التبديل.
- حين تكون الكتابات متكررة. فمع قراءات وكتابات متوازنة تقريبًا، يتصرف القفل كقفل إقصاء بعبء إضافي.
- حين تكون البيانات صغيرة بما يكفي للنسخ. فـ[النسخ عند الكتابة](../النسخ-عند-الكتابة/)، حيث يبني الكتّاب لقطة جديدة غير قابلة للتغيير ويبدّلون مرجعًا واحدًا، لا يعطي القراء أي قفل إطلاقًا. وفي المثال، كتابة كل إصدار إلى مجلد جديد وتبديل مؤشر سيزيل القفل كليًا.
- حين تكون التعارضات نادرة ويستطيع القراء إعادة المحاولة. فـ[التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/) (أو القراءات المتفائلة في `StampedLock` بـJava) يتجنب حجب الكتّاب.
- حين يجب أن تمتد الحماية عبر العمليات أو الآلات. فالقفل داخل العملية لا يفعل شيئًا لنسخة أخرى؛ استخدم أقفال قواعد البيانات، أو أقفال الملفات، أو [القفل الموزع](../القفل-الموزع/).
- حين سيُحمل القفل عبر وقت تفكير المستخدم. فتلك معاملة عمل؛ انظر [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/)، الذي يقدم متغيراته المشتركة والحصرية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعمل القراء بالتوازي، مضاعفين إنتاجية القراءة | أعقد من قفل الإقصاء، بسياسة يجب أن تختارها |
| لا يزال الكتّاب يحصلون على حصرية كاملة ورؤية متسقة | [تضور](https://en.wikipedia.org/wiki/Starvation_(computer_science)) الكاتب أو القارئ تحت السياسة الخطأ |
| بديل مباشر لقفل الإقصاء في الشيفرة كثيفة القراءة | قد يصبح عداد القراء المشترك نقطة تنافس على أنوية كثيرة |
| يدعم التحديثات في المكان بلا نسخ | ترقيات القفل من القراءة إلى الكتابة تدعو إلى الجمود |
| متاح على نطاق واسع في المكتبات القياسية | يؤخر القارئ الطويل كل كاتب، ثم يؤخر الكاتب المصطف كل قارئ جديد |

التوتر المحوري بين تزامن القراءة وتأخير الكتابة. كل سياسة اختيار لمن ينتظر: فضّل القراء وقد لا تحدث الكتابات أبدًا؛ وفضّل الكتّاب ويعطّل كاتب مشغول القراءات؛ وكن عادلًا وتقبّل شيئًا من الاثنين. والتوتر الثاني مقابل التصاميم الأبسط. فقفل القراءة والكتابة تحسين لقفل الإقصاء، ولكثير من أعباء العمل التي تُقرأ في الغالب، تتفوق لقطة تُستبدل جملةً على الاثنين. الجأ إلى قفل القراءة والكتابة حين يجب أن تكون التحديثات في المكان والقراءات طويلة؛ وإلا فتأمل إن كنت تحتاج قفلًا أصلًا.

## ملاحظات التنفيذ

- **اختر السياسة ووثّقها.** المثال عادل: تُمنح الطلبات بترتيب الوصول، ويُجمّع القراء المتتالون. ويقدم `ReentrantReadWriteLock` في Java وضعًا عادلًا وافتراضيًا غير عادل؛ افحص ما تفعله مكتبتك.
- **لا تُرقِّ.** تمنع معظم التنفيذات أخذ قفل الكتابة أثناء حمل قفل القراءة، لأن قارئين يترقيان في آن يتجمدان. حرر قفل القراءة، وخذ قفل الكتابة، وأعد فحص الحالة (بأسلوب [القفل مزدوج الفحص](../القفل-مزدوج-الفحص/)). والتخفيض من الكتابة إلى القراءة مسموح عادةً.
- **أبقِ الكتابات قصيرة.** حضّر البيانات الجديدة خارج القفل ولا تحمل قفل الكتابة إلا لتثبيتها.
- **حرّر دائمًا.** استخدم `try`/`finally` أو [القفل المحدود النطاق](../القفل-المحدود-النطاق/) حتى لا يستطيع استثناء ترك القفل محمولًا إلى الأبد.
- **تتفاوت قابلية إعادة الدخول.** تتيح بعض الأقفال لخيط إعادة أخذ قفل قراءة يحمله؛ وتتجمد أخرى إن اصطف كاتب بينهما. والأقفال اللاتزامنية كالمثال غير قابلة لإعادة الدخول إطلاقًا، فلا تستدعِ `quote` من داخل `publish`.
- **اختبر التضور صراحةً.** ابدأ تيارًا من القراء المتداخلين، وصُفّ كاتبًا، وأكّد أن الكاتب يكتمل ضمن حد. ثم افعل العكس.
- **اجعل استراتيجية القفل قابلة للتبديل** حين لا تكون متأكدًا من تفوقها على قفل الإقصاء؛ ويصف [القفل الاستراتيجي](../القفل-الاستراتيجي/) ذلك التصميم.

## استخدامات معروفة

- `java.util.concurrent.locks.ReentrantReadWriteLock` و`StampedLock` في Java، الذي يضيف القراءات المتفائلة.
- `System.Threading.ReaderWriterLockSlim` في .NET.
- `std::sync::RwLock` في Rust و`sync.RWMutex` في Go.
- `pthread_rwlock_t` في خيوط POSIX.
- `rwlock_t` و`rw_semaphore` في نواة Linux، المستخدمان لبنى مثل تعيينات فضاء عناوين العمليات.
- الأقفال المشتركة والحصرية لمحركات قواعد البيانات على الصفوف، والصفحات، والجداول.

## أنماط ذات صلة

- [كائن المراقب](../كائن-المراقب/): البديل أحادي الوضع؛ أبسط، وأفضل حين تكون الأقسام قصيرة.
- [النسخ عند الكتابة](../النسخ-عند-الكتابة/): يأخذ القراء لقطة بلا قفل ويبدّل الكتّاب بأخرى جديدة؛ كثيرًا الاختيار الأفضل للبيانات التي تُقرأ في الغالب.
- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): يتحقق بدلًا من الحجب، ما يلائم أعباء العمل منخفضة التعارض.
- [القفل المحدود النطاق](../القفل-المحدود-النطاق/): يضمن التحرير في كل مسار خروج.
- [القفل الاستراتيجي](../القفل-الاستراتيجي/): يجعل الاختيار بين قفل إقصاء، أو قفل قراءة وكتابة، أو لا قفل قابلًا للتهيئة.
- [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/): نسخة معاملة العمل من الأقفال المشتركة والحصرية.
- [القفل مزدوج الفحص](../القفل-مزدوج-الفحص/): انضباط إعادة الفحص بعد الأخذ الذي تحتاجه عند الانتقال من قفل قراءة إلى قفل كتابة.
- [القفل الموزع](../القفل-الموزع/): ما تحتاجه حين يعيش القراء والكتّاب في عمليات مختلفة.

## المراجع وقراءات إضافية

- P. J. Courtois وF. Heymans وD. L. Parnas، «Concurrent Control with 'Readers' and 'Writers'»، *Communications of the ACM* 14(10)، 1971. <https://doi.org/10.1145/362759.362813>
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006، الفصل 13، «Explicit Locks». <https://jcip.net/>
- Maurice Herlihy وNir Shavit وVictor Luchangco وMichael Spear، *The Art of Multiprocessor Programming*، الطبعة الثانية، Morgan Kaufmann، 2020. يغطي تنفيذات أقفال القراء والكتّاب والعدالة.
- Oracle، «ReentrantReadWriteLock»، توثيق Java SE 21 API. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/ReentrantReadWriteLock.html>
- Oracle، «StampedLock»، توثيق Java SE 21 API. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/StampedLock.html>
- Microsoft، «ReaderWriterLockSlim Class»، توثيق .NET API. <https://learn.microsoft.com/en-us/dotnet/api/system.threading.readerwriterlockslim>
- توثيق مكتبة Rust القياسية، «RwLock». <https://doc.rust-lang.org/std/sync/struct.RwLock.html>
- ويكيبيديا، «Readers-writer lock». <https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock>
