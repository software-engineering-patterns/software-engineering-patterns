---
title: مجمّع الكائنات
slug: مجمّع-الكائنات
category: object-oriented-design
kind: pattern
summary: احتفظ بمجموعة محدودة من الكائنات المهيأة القابلة لإعادة الاستخدام وأعِرها عند الطلب، حتى يحدث الإنشاء المكلف نادرًا ولا يتجاوز عدد الكائنات الحية حدًا معيّنًا أبدًا.
aliases:
  - مجمّع الكائنات
  - مجمّع الموارد
  - التجميع
  - Object Pool
  - Resource Pool
  - Pooling
tags:
  - creational
  - performance
  - resource-management
related:
  - مجمّع-الاتصالات
  - مجمّع-الخيوط
  - وزن-الذبابة
  - اكتساب-المورد-هو-التهيئة
  - الحاجز-المانع
  - الضغط-العكسي
  - التهيئة-الكسولة
  - التحسين-المبكر
---
# مجمّع الكائنات

## ملخص

ينشئ مجمّع الكائنات كائنات مكلفة مسبقًا أو عند أول طلب، ويسلّم واحدًا منها حين يطلبه عميل، ويستعيده حين ينتهي العميل حتى يعيد العميل التالي استخدامه. ويضع حدًا لعدد هذه الكائنات الموجودة في آن، ويجعل العملاء ينتظرون، أو يفشلون سريعًا، حين تكون كلها مستخدمة. ومجمّعات اتصالات قواعد البيانات هي المثال الأكثر ألفة، وينطبق النمط العام على أي مورد مكلف وقابل لإعادة الاستخدام وقابل للتبادل.

## أسماء أخرى

مجمّع الموارد (Resource Pool)، والتجميع (Pooling). يفهرسه مارك غراند (Mark Grand) باسم Object Pool في *Patterns in Java*؛ ويصف مايكل كيرشر (Michael Kircher) وبراشانت جاين (Prashant Jain) الشكل العام باسم Pooling في *Pattern-Oriented Software Architecture, Volume 3*.

## الغرض

تحسين الأداء والتحكم في استخدام الموارد بإعادة استخدام كائنات مكلفة الإنشاء أو محدودة العدد، بدلًا من إنشاء واحد وتدميره لكل استخدام.

## المشكلة

تعرض خدمة محاسبة فواتير PDF بتشغيل متصفح بلا واجهة. يحتاج كل عرض إلى صفحة متصفح: بدء واحدة يستغرق نحو 300 ملّي ثانية و100 ميغابايت من الذاكرة، بينما يستغرق عرض فاتورة على صفحة دافئة 40 ملّي ثانية. وفي نهاية الشهر، تعرض الخدمة 50,000 فاتورة على دفعات متفجرة.

أطلق التطبيق الأول صفحة لكل فاتورة وأغلقها بعد ذلك. فهيمن بدء التشغيل على وقت العرض، وضاع نحو 90 بالمئة منه. والأسوأ أن شيئًا لم يحد التزامن: أطلقت دفعة من 200 طلب متوازٍ 200 صفحة، فنفدت ذاكرة الحاوية، وأوقفها المنسِّق، فضاعت كل عمليات العرض الجارية.

جرّب الفريق الاحتفاظ بصفحة مشتركة واحدة. فانهارت الإنتاجية لأن عمليات العرض صارت تصطف خلف بعضها، والتقطت فاتورة مستأجر أحيانًا خطوطًا وملفات تعريف ارتباط تركها عرض المستأجر السابق.

ما تحتاجه الخدمة عدد صغير ثابت من الصفحات الدافئة، تُستخدم كلٌّ منها لعرض واحد في كل مرة، وتُنظَّف بين الاستخدامات، وتُستبدل إن انهارت، مع طابور للطلبات التي تصل حين تكون كل الصفحات مشغولة.

## السياق والقوى المؤثرة

- **الإنشاء مكلف.** يتضمن البناء بدء عملية، أو مصافحات شبكة، أو مصادقة، أو تخصيصات كبيرة تتضاءل أمامها كلفة استخدام الكائن.
- **الكائنات قابلة لإعادة الاستخدام والتبادل.** أي نسخة خاملة تخدم أي عميل بالقدر نفسه بعد إعادة الضبط.
- **المورد محدود.** تسمح قاعدة البيانات بمئة اتصال، ويسمح الترخيص بثمانية مقاعد، وتسمح الذاكرة بأربع صفحات متصفح.
- **الطلب متفجر.** دون حد، تنشئ الذروات كائنات أكثر مما يستطيع النظام احتماله.
- **إعادة الاستخدام تخاطر بتسريب الحالة.** الكائن الذي يُعاد متسخًا قد يكشف بيانات عميل للعميل التالي.
- **المستعيرون ينسون الإعادة.** يجب أن ينجو كل مجمّع من عملاء ينهارون، أو تنتهي مهلتهم، أو ببساطة لا يحرّرون أبدًا.

## الحل

ضع مجمّعًا أمام إنشاء الكائنات. يطلب العملاء من المجمّع أن *يُعير* كائنًا بدلًا من بنائه، ويعيدونه *بتحريره* حين ينتهون. يحتفظ المجمّع بالكائنات الخاملة في قائمة، ولا ينشئ جديدة إلا ما دام دون حده الأقصى، ويجعل المستدعين ينتظرون (بمهلة) حين يكون كل شيء مستخدمًا. وعند التحرير يعيد ضبط الكائن ثم إما يسلّمه مباشرة إلى مستدعٍ منتظر أو يعيده إلى قائمة الخاملين. والكائنات التي تفشل في التحقق تُدمَّر وتُستبدل.

المشاركون هم:

- **المجمّع**: يملك قائمة الخاملين، ومجموعة المُعارين، وطابور الانتظار، والحد الأقصى للحجم. يكشف `acquire` و`release` و`close`، وعادةً أداة مساعدة `use(fn)` تضمن التحرير.
- **المصنع**: يعرف كيف ينشئ النوع المجمَّع ويعيد ضبطه ويتحقق منه ويدمّره، فيبقى المجمّع نفسه عامًا.
- **الكائن القابل لإعادة الاستخدام**: المورد المكلف القابل للتبادل، مثل اتصال، أو صفحة، أو مخزن مؤقت.
- **العميل**: يستعير كائنًا لوحدة عمل واحدة ويعيده سريعًا.

المجمّع ليس ذاكرة تخزين مؤقت. فالذاكرة المؤقتة تربط مفاتيح بقيم محددة ويمكن لأي عدد من القرّاء مشاركة المدخل؛ أما كائنات المجمّع فقابلة للتبادل، ويُعار كلٌّ منها لعميل واحد بالضبط في كل مرة.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Pool
    participant F as Factory
    C->>P: acquire()
    alt idle object available and valid
        P-->>C: idle object
    else under max size
        P->>F: create()
        F-->>P: new object
        P-->>C: new object
    else pool exhausted
        P-->>P: queue caller until release or timeout
    end
    C->>C: do work
    C->>P: release(object)
    P->>F: reset(object)
    alt a caller is waiting
        P-->>C: hand object to waiting caller
    else
        P->>P: return to idle list
    end
```

يرى العميل استدعاءين، الإعارة والتحرير. وخلفهما يتخذ المجمّع ثلاثة قرارات: إعادة الاستخدام أو الإنشاء أو الانتظار عند الإعارة؛ وإعادة الضبط ثم التسليم أو الإعادة إلى الخاملين أو التدمير عند التحرير. ويعزل المصنع كل ما هو خاص بالمورد.

## مثال

مجمّع عام قائم على الوعود. يحد إجمالي الكائنات، ويضع المستدعين في طابور بمهلة، ويتحقق عند الإعارة والإعادة، ويعيد الضبط بين الاستخدامات، ويستبدل الكائنات المعطوبة حتى لا يُترك المنتظرون عالقين.

```typescript
interface PoolFactory<T> {
  create(): Promise<T>;
  destroy(resource: T): Promise<void>;
  validate?(resource: T): boolean;
  reset?(resource: T): Promise<void> | void;
}

interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
}

interface Waiter<T> {
  resolve(resource: T): void;
  reject(error: unknown): void;
}

class PoolTimeoutError extends Error {
  override name = "PoolTimeoutError";
}

class PoolClosedError extends Error {
  override name = "PoolClosedError";
}

class ObjectPool<T> {
  private readonly idle: T[] = [];
  private readonly borrowed = new Set<T>();
  private readonly waiters: Waiter<T>[] = [];
  private creating = 0;
  private closed = false;

  constructor(private readonly factory: PoolFactory<T>, private readonly options: PoolOptions) {}

  async acquire(): Promise<T> {
    if (this.closed) throw new PoolClosedError("pool is closed");

    while (this.idle.length > 0) {
      const candidate = this.idle.pop()!;
      if (this.isValid(candidate)) return this.lend(candidate);
      await this.factory.destroy(candidate);
    }

    if (this.borrowed.size + this.creating < this.options.max) return this.lend(await this.createOne());

    return this.waitForRelease();
  }

  async release(resource: T): Promise<void> {
    if (!this.borrowed.delete(resource)) throw new Error("resource is not borrowed from this pool");
    try {
      await this.factory.reset?.(resource);
    } catch {
      return this.replace(resource);
    }
    if (this.closed || !this.isValid(resource)) return this.replace(resource);

    const waiter = this.waiters.shift();
    if (waiter) waiter.resolve(this.lend(resource));
    else this.idle.push(resource);
  }

  async use<R>(work: (resource: T) => Promise<R>): Promise<R> {
    const resource = await this.acquire();
    try {
      return await work(resource);
    } finally {
      await this.release(resource);
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    for (const waiter of this.waiters.splice(0)) waiter.reject(new PoolClosedError("pool is closed"));
    await Promise.all(this.idle.splice(0).map((r) => this.factory.destroy(r)));
  }

  get stats() {
    return { idle: this.idle.length, borrowed: this.borrowed.size, waiting: this.waiters.length };
  }

  private isValid(resource: T): boolean {
    return this.factory.validate?.(resource) ?? true;
  }

  private lend(resource: T): T {
    this.borrowed.add(resource);
    return resource;
  }

  private async createOne(): Promise<T> {
    this.creating++;
    try {
      return await this.factory.create();
    } finally {
      this.creating--;
    }
  }

  // Destroy a broken object; if someone is waiting, build its replacement for them.
  private async replace(resource: T): Promise<void> {
    await this.factory.destroy(resource);
    const waiter = this.closed ? undefined : this.waiters.shift();
    if (!waiter) return;
    try {
      waiter.resolve(this.lend(await this.createOne()));
    } catch (error) {
      waiter.reject(error);
    }
  }

  private waitForRelease(): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
        reject(new PoolTimeoutError(`no resource free within ${this.options.acquireTimeoutMs} ms`));
      }, this.options.acquireTimeoutMs);
      const waiter: Waiter<T> = {
        resolve: (r) => { clearTimeout(timer); resolve(r); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      };
      this.waiters.push(waiter);
    });
  }
}
```

توفّر خدمة الفواتير مصنعًا لصفحات العرض ولا تبني واحدة منها مباشرة أبدًا:

```typescript
interface RenderPage {
  readonly crashed: boolean;
  render(html: string): Promise<Uint8Array>;
  clearState(): Promise<void>; // drop cookies, storage, and per-tenant fonts
  close(): Promise<void>;
}

interface Invoice {
  id: string;
  tenantId: string;
  html: string;
}

// Starts a headless browser page; roughly 300 ms and 100 MB each.
declare function openRenderPage(): Promise<RenderPage>;

const pages = new ObjectPool<RenderPage>(
  {
    create: () => openRenderPage(),
    destroy: (page) => page.close(),
    validate: (page) => !page.crashed,
    reset: (page) => page.clearState(),
  },
  { max: 4, acquireTimeoutMs: 10_000 },
);

async function renderInvoice(invoice: Invoice): Promise<Uint8Array> {
  return pages.use((page) => page.render(invoice.html));
}

declare const monthEndBatch: Invoice[];

// 500 invoices at once, never more than 4 pages alive.
const pdfs = await Promise.all(monthEndBatch.slice(0, 500).map(renderInvoice));
console.log(pdfs.length, pages.stats); // 500 { idle: 4, borrowed: 0, waiting: 0 }

// On shutdown:
await pages.close();
```

تدفع الصفحات الأربع كلفة بدء تشغيلها مرة واحدة، ويمتص طابور الانتظار الدفعات المتفجرة، وتُبقي `clearState` المستأجرين منفصلين، وتُستبدل الصفحة المنهارة بدلًا من تسليمها إلى المستدعي التالي.

## متى تستخدمه

- حين تكون الكائنات مكلفة الإنشاء (بدء عملية، ومصافحات TLS والمصادقة، وتخصيصات أصلية كبيرة) ورخيصة إعادة الضبط.
- حين يحد قيد خارجي عدد ما يمكن أن يوجد منها: حدود اتصالات قواعد البيانات، ومقاعد التراخيص، ومقابض الملفات، وسياقات وحدة معالجة الرسوميات.
- حين تحتاج إلى حد التزامن مقابل نظام لاحق، فتنتظر الطلبات الزائدة بدلًا من إغراقه.
- حين تخصص حلقة زمن حقيقي (لعبة، أو محرك صوت، أو عرض مرئي) كائنات قصيرة العمر كثيرة وتتخلص منها، ويُظهر تحليل الأداء أن توقفات جمع المهملات تسبب سقوط الإطارات.
- حين تكون الكائنات المجمّعة قابلة للتبادل ويمكن إعادتها إلى حالة نظيفة معروفة.

## متى لا تستخدمه

- حين تكون الكائنات رخيصة. فالمخصِّصات الحديثة وجامعو المهملات الجيليون يجعلون الكائنات الصغيرة قصيرة العمر شبه مجانية؛ وتجميعها يضيف مسك دفاتر وأخطاء، وكثيرًا ما يبطئ الأمور. وهذا [التحسين المبكر](../التحسين-المبكر/) الكلاسيكي.
- حين لا يمكن إعادة ضبط الكائنات بموثوقية. فإعادة استخدام كائن يحمل حالة قديمة خطأ في الصحة والأمان ينتظر الوقوع.
- حين تجمّع مكتبة ناضجة المورد نيابة عنك أصلًا. استخدم [مجمّع الاتصالات](../مجمّع-الاتصالات/) في مشغّل قاعدة بياناتك أو [مجمّع الخيوط](../مجمّع-الخيوط/) في منصتك بدلًا من كتابة مجمّعك.
- حين تريد مشاركة كائن واحد غير قابل للتغيير بين عملاء كثيرين في آن. فذلك [وزن الذبابة](../وزن-الذبابة/)؛ أما المجمّع فيمنح استخدامًا حصريًا لكائنات قابلة للتغيير.
- حين تحتاج إلى قيم يُبحث عنها بمفتاح. فتلك ذاكرة تخزين مؤقت، لا مجمّع.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُدفع كلفة الإنشاء مرة وتُوزَّع على استخدامات كثيرة | يجب أن يحرّر العملاء بموثوقية؛ والتسريب يستنفد المجمّع في النهاية |
| يحمي سقف صارم الذاكرة والأنظمة اللاحقة | يضيف انتظار كائن حر زمن انتظار تحت الحمل |
| يمتص الطابور الدفعات المتفجرة بدلًا من انهيار العملية | قد تسرّب الكائنات المتسخة بيانات بين العملاء إذا كانت إعادة الضبط ناقصة |
| تخصيصات أقل تقلل ضغط جمع المهملات | تحتجز الكائنات الخاملة ذاكرة وموارد بعيدة حتى حين لا تُستخدم |
| مكان واحد لإضافة فحوص السلامة والمقاييس والحدود | التحجيم صعب: الصغير جدًا يخنق الإنتاجية، والكبير جدًا يُبطل السقف |

التوتر المحوري بين إعادة الاستخدام والعزل. كل فائدة من المجمّع تأتي من تسليم الكائن نفسه لعملاء مختلفين عبر الزمن، وكل خطأ في المجمّع يأتي من الحقيقة نفسها: حالة مسرّبة، أو كائنات مسرّبة، أو كائن معطوب يُمرَّر. لا تجمّع إلا حين يكون الإنشاء مكلفًا بشكل مُثبت أو يكون المورد محدودًا خارجيًا، وأبقِ منطق إعادة الضبط في المصنع حيث لا يمكن تخطيه، واجعل التحرير تلقائيًا بأداة `use` حتى لا يضطر أي عميل إلى تذكّره.

## ملاحظات التنفيذ

- **اجعل التحرير تلقائيًا.** اكشف أداة مساعدة `use(fn)` مع `try`/`finally`، أو أعِد مقبضًا يعمل مع تصريحات `await using` و`Symbol.asyncDispose` في TypeScript. هذا [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/) مطبّقًا على الاستعارة.
- **ضع دائمًا مهلة للإعارة.** الانتظار غير المحدود يحوّل التسريب إلى تعليق. افشل سريعًا بخطأ واضح، وعامل ذلك الخطأ إشارة [الضغط العكسي](../الضغط-العكسي/) للمستدعين.
- **تحقق عند الإعارة، لا عند الإعادة فقط.** تموت الاتصالات البعيدة وهي خاملة. افحص برخص عند الإعارة، وشغّل فحصًا دوريًا للخاملين أو عمرًا أقصى للكائنات التي تشيخ بشكل سيئ.
- **حدّد الحجم بالقياس.** ابدأ من الحد الخارجي وسعة النظام اللاحق، لا من عدد الطلبات الواردة. وفي قواعد البيانات، كثيرًا ما يتفوق مجمّع صغير على كبير لأن لقاعدة البيانات نفسها أنوية محدودة.
- **افصل المجمّعات لكل تبعية.** مجمّع واحد لكل نظام لاحق يمنع تبعية بطيئة من استنفاد الموارد على الأخرى، وهذا نمط [الحاجز المانع](../الحاجز-المانع/).
- **أنشئ بتكاسل أو سخّن بشغف.** ينشئ المثال عند الطلب، وهذه [التهيئة الكسولة](../التهيئة-الكسولة/). والتسخين المسبق لعدد أدنى من الكائنات عند بدء التشغيل يزيل زمن انتظار الطلب الأول على حساب إقلاع أبطأ.
- **اكتشف التسريبات.** سجّل المكدس أو معرّف الطلب وقت الإعارة وسجّل الكائنات المحتجزة أطول من حد معيّن. وتقدّم أغلب مجمّعات الإنتاج هذا إعدادًا باسم «اكتشاف التسريب».
- **اكشف المقاييس.** الخاملون، والمُعارون، والمنتظرون، وزمن الانتظار، وإخفاقات الإنشاء تخبرك متى يكون المجمّع صغيرًا جدًا أو تكون تبعية غير سليمة.

## استخدامات معروفة

- مجمّعات اتصالات قواعد البيانات مثل HikariCP لـJava وصنف `Pool` في node-postgres.
- `ArrayPool<T>` في .NET للمخازن المؤقتة القابلة لإعادة الاستخدام و`Microsoft.Extensions.ObjectPool` للكائنات العامة في ASP.NET Core.
- `sync.Pool` في Go، مجمّع كائنات مؤقتة قد يفرّغه جامع المهملات في أي وقت، يُستخدم للمخازن المؤقتة في المكتبة القياسية.
- Apache Commons Pool، مكتبة التجميع العامة في Java الكامنة خلف عدة مجمّعات اتصالات.
- تجمّع محركات الألعاب الرصاصات والجسيمات والأعداء لتجنب التخصيص أثناء اللعب، كما يصف كتاب *Game Programming Patterns* لروبرت نيستروم.

## أنماط ذات صلة

- [مجمّع الاتصالات](../مجمّع-الاتصالات/): التخصيص الأكثر شيوعًا، لاتصالات قواعد البيانات والشبكة.
- [مجمّع الخيوط](../مجمّع-الخيوط/): يجمّع العمّال ويضيف طابور مهام؛ فتقدّم عملًا بدلًا من استعارة كائن.
- [وزن الذبابة](../وزن-الذبابة/): يشارك كائنات غير قابلة للتغيير بين عملاء كثيرين في آن؛ أما المجمّع فيعير كائنات قابلة للتغيير لعميل واحد في كل مرة.
- [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/): يربط التحرير بالنطاق فلا يستطيع المستعيرون نسيانه.
- [الحاجز المانع](../الحاجز-المانع/): يستخدم مجمّعات منفصلة ومحدودة لعزل الإخفاقات بين التبعيات.
- [الضغط العكسي](../الضغط-العكسي/): المجمّع المستنفد إشارة ضغط عكسي طبيعية للمستدعين السابقين.
- [التهيئة الكسولة](../التهيئة-الكسولة/): كثيرًا ما تنشئ المجمّعات أعضاءها بتكاسل، حتى الحد الأقصى.
- [التحسين المبكر](../التحسين-المبكر/): فخ تجميع الكائنات الرخيصة دون قياس.

## المراجع وقراءات إضافية

- Mark Grand، *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*، Wiley، 1998. يفهرس Object Pool نمطًا إنشائيًا.
- Michael Kircher وPrashant Jain، *Pattern-Oriented Software Architecture, Volume 3: Patterns for Resource Management*، Wiley، 2004. يصف Pooling إلى جانب Lazy Acquisition وEager Acquisition وLeasing وEvictor.
- Robert Nystrom، *Game Programming Patterns*، Genever Benning، 2014، «Object Pool». <https://gameprogrammingpatterns.com/object-pool.html>
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 6، «Avoid creating unnecessary objects»، يحذّر من تجميع الكائنات الخفيفة.
- Microsoft، «Object reuse with ObjectPool in ASP.NET Core». <https://learn.microsoft.com/en-us/aspnet/core/performance/objectpool>
- Microsoft، مرجع الصنف `ArrayPool<T>`. <https://learn.microsoft.com/en-us/dotnet/api/system.buffers.arraypool-1>
- المكتبة القياسية في Go، توثيق `sync.Pool`. <https://pkg.go.dev/sync#Pool>
- مشروع HikariCP ومقالة الويكي فيه «About Pool Sizing». <https://github.com/brettwooldridge/HikariCP>
- ويكيبيديا، «Object pool pattern». <https://en.wikipedia.org/wiki/Object_pool_pattern>
