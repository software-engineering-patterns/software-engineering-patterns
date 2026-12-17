---
title: القفل مزدوج الفحص
slug: القفل-مزدوج-الفحص
category: concurrency
kind: pattern
summary: افحص شرطًا بلا قفل، وفقط إن بدا غير متحقق، خذ القفل وافحص مجددًا قبل أداء العمل المكلف الذي يُؤدى مرة واحدة.
aliases:
  - القفل المزدوج الفحص
  - تحسين القفل المزدوج الفحص
  - Double-Checked Locking
  - Double-Checked Locking Optimization
  - DCL
tags:
  - concurrency
  - lazy-initialization
  - locking
  - memory-model
related:
  - التهيئة-الكسولة
  - المفرد
  - القفل-المحدود-النطاق
  - الواجهة-الآمنة-للخيوط
  - كائن-المراقب
  - المستقبل-والوعد
  - قفل-القراءة-والكتابة
---
# القفل مزدوج الفحص

## ملخص

يحرس القفل المزدوج الفحص قطعة عمل تُؤدى مرة واحدة (أو تتكرر نادرًا)، مثل بناء كائن مشترك أو تحديث بيانات اعتماد مخزنة مؤقتًا. يختبر المستدعون الشرط أولًا بلا أي قفل؛ وفقط حين يبدو غير متحقق يأخذون القفل، ويختبرون مجددًا، ويؤدون العمل إن كان لا يزال لازمًا. يكلف المسار السريع قراءة، والمسار البطيء صحيح، ويحدث العمل مرة واحدة بالضبط حتى حين يصل مستدعون كثيرون معًا. وهو أيضًا من أشهر الأنماط المنفذة خطأً في البرمجيات، فالتفاصيل مهمة.

## أسماء أخرى

تحسين القفل المزدوج الفحص (Double-Checked Locking Optimization، الاسم الذي استخدمه Douglas Schmidt وTim Harrison، وفي POSA2). وكثيرًا ما يُختصر إلى DCL.

## الغرض

تقليل كلفة أخذ قفل على مسار ساخن حين لا يلزم القفل إلا في المرة الأولى (أو النادرة) التي يصبح فيها شرط خاطئًا، مع ضمان أن العمل المحروس يعمل مرة واحدة وأن كل مستدعٍ يرى نتيجته المكتملة تمامًا.

## المشكلة

تستدعي خدمة الفوترة لديك مزوّد مدفوعات يستخدم بيانات اعتماد العميل في [OAuth](https://en.wikipedia.org/wiki/OAuth). يحتاج كل طلب رمز وصول، ويدوم الرمز ساعة. وجلب رمز بطيء (رحلة ذهاب وإياب عبر الشبكة) ومحدود المعدل من المزوّد.

يفحص الإصدار الأول «هل لدي رمز طازج؟» ويجلب واحدًا إن لم يكن. وتحت حركة خفيفة يعمل. ثم يعيد نشرٌ تشغيل الخدمة في ساعات الذروة، فيصل 200 طلب في الثانية الأولى. يرى كلٌّ منها «لا رمز»، ويستدعي كلٌّ منها نقطة نهاية الرموز، ويرفض المزوّد معظمها لتجاوز حد معدله. فتخفق تلك الطلبات، ويطلق انتهاء الساعة التالية التدافع نفسه على نطاق أصغر. هذه [حالة سباق](https://en.wikipedia.org/wiki/Race_condition) ملحق بها [قطيع هائج](https://en.wikipedia.org/wiki/Thundering_herd_problem).

الإصلاح البديهي وضع تسلسل «افحص وربما اجلب» كله تحت قفل. هذا صحيح، لكن الآن كل طلب، طوال الساعة التي يكون فيها الرمز صالحًا، يصطف على قفل لمجرد قراءة سلسلة لا تتغير تقريبًا أبدًا. وفي بيئة تشغيل متعددة الخيوط يظهر ذلك التسلسل تنافسًا على كل طلب؛ وفي بيئة تشغيل لاتزامنية يضيف قفزة طابور ويحوّل الطلبات المتزامنة إلى صف واحد كلما تأخر أحدها في التحرير.

تريد القفل فقط حين يمكن أن يهم: حين يكون الرمز مفقودًا أو بائتًا.

## السياق والقوى المؤثرة

- **الشرط متحقق أصلًا دائمًا تقريبًا.** تحدث التهيئة مرة؛ ويحدث التحديث مرة كل ساعة. وتحدث القراءات آلاف المرات في الثانية.
- **يجب ألا يعمل العمل المحروس مرتين.** يهدر العمل المكرر المال، أو يتجاوز حدود المعدل، أو، للمفردات الحقيقية، ينشئ نسختين ينبغي أن تكونا واحدة.
- **تكلف الأقفال شيئًا مع كل أخذ**، حتى غير المتنازع عليها، والأقفال المتنازع عليها تسلسل المستدعين.
- **يجب ألا يرى القراء أبدًا نتيجة مبنية جزئيًا.** على منصات كثيرة، بلا ترتيب ذاكرة صريح، قد يلاحظ خيط آخر المرجع إلى كائن جديد قبل أن يلاحظ حقول الكائن. هذه القوة التي كسرت النمط لسنوات.
- **كثيرًا ما توجد بدائل أبسط.** تشحن لغات كثيرة الآن بدائية كسولة أو للمرة الواحدة تفعل كل هذا بشكل صحيح.

## الحل

اختبر الشرط مرتين: مرة بلا القفل، ومرة معه.

1. اقرأ الحالة المشتركة بلا قفل. إن تحقق الشرط (الكائن موجود، الرمز طازج)، عُد فورًا. هذا المسار السريع، ويُسلك كل مرة تقريبًا.
2. وإلا، خذ القفل.
3. اقرأ الحالة المشتركة مجددًا، تحت القفل. ربما أكمل مستدعٍ آخر العمل بينما انتظرت. إن تحقق الشرط الآن، حرر القفل وعُد.
4. لا يزال غير متحقق: أدِّ العمل، وابنِ النتيجة كاملة، وعندها فقط انشرها في الحقل المشترك.
5. حرر القفل.

المشاركون:

- **الحالة المحروسة**: الحقل المشترك الذي يحمل النتيجة (المفرد، أو الرمز، أو التهيئة المحللة).
- **الشرط**: المسند الذي يقول إن كان العمل لازمًا («هل الحقل مضبوط؟»، «هل الرمز لا يزال طازجًا؟»).
- **القفل**: [قفل إقصاء](https://en.wikipedia.org/wiki/Lock_(computer_science)) يسلسل المسار البطيء.
- **المُهيِّئ**: العمل المكلف الذي يعمل مرة واحدة على الأكثر لكل انتقال لازم.

القاعدة الحرجة النشر الآمن. القراءة الأولى غير المقفلة في الخطوة 1 قراءة غير متزامنة مع الكتابة في الخطوة 4. وعلى آلة Java الافتراضية (JVM) قبل Java 5، وفي C++ قبل C++11، كان مسموحًا للمترجمات والمعالجات إعادة ترتيب الكتابات التي تبني كائنًا مع الكتابة التي تنشر عنوانه. فقد يرى قارئ مرجعًا غير فارغ لكائن لم ينتهِ بانيه بشكل مرئي. والإصلاح [حاجز ذاكرة](https://en.wikipedia.org/wiki/Memory_barrier): في Java، صرّح بالحقل `volatile` (الذي جعله [نموذج ذاكرة Java](https://en.wikipedia.org/wiki/Java_memory_model) المنقح في JSR 133 كافيًا)؛ وفي C++11 وما بعده، استخدم `std::atomic` بترتيب الأخذ والتحرير، أو استخدم ببساطة `std::call_once` أو متغيرًا ساكنًا محليًا للدالة.

## البنية

```mermaid
flowchart TD
    A[Caller needs the resource] --> B{First check: ready? no lock}
    B -- yes --> R[Return cached result]
    B -- no --> C[Acquire lock]
    C --> D{Second check: ready? under lock}
    D -- yes --> E[Release lock] --> R
    D -- no --> F[Do the expensive work]
    F --> G[Publish complete result]
    G --> E
```

ينتقل معظم المستدعين مباشرة من الفحص الأول إلى العودة ولا يلمسون القفل أبدًا. وحين لا يتحقق الشرط، يصطف المستدعون عند القفل. يؤدي أولهم العمل وينشر. ويجد كل مستدعٍ خلفه الشرط متحققًا في فحصه الثاني ويعود دون تكرار العمل. أزل الفحص الثاني وسيكرر كل مستدعٍ مصطف العمل بدوره، وهي العلة التي شرعت في إصلاحها.

## مثال

تشغّل JavaScript شيفرتك على خيط واحد، فلا ذاكرة ممزقة يُقلق بشأنها، لكن `await` يُنشئ سباق الفحص ثم الفعل نفسه تمامًا: بين «الرمز مفقود» و«خزّن الرمز الجديد»، قد يعمل أي عدد من الطلبات الأخرى. يستخدم مزوّد الرموز هذا بـTypeScript القفل المزدوج الفحص مع قفل إقصاء لاتزامني صغير.

```typescript
export class AsyncMutex {
  private tail: Promise<void> = Promise.resolve();

  async runExclusive<T>(work: () => Promise<T>): Promise<T> {
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((resolve) => (release = resolve));
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }
}

export interface AccessToken {
  value: string;
  expiresAt: number; // epoch milliseconds
}

export class TokenProvider {
  private token: AccessToken | undefined;
  private readonly refreshLock = new AsyncMutex();

  constructor(
    private readonly fetchToken: () => Promise<AccessToken>,
    private readonly refreshSkewMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async getToken(): Promise<string> {
    const current = this.token;
    if (current && this.isFresh(current)) return current.value; // first check, no lock

    return this.refreshLock.runExclusive(async () => {
      const latest = this.token;
      if (latest && this.isFresh(latest)) return latest.value; // second check, under lock

      const fresh = await this.fetchToken();
      this.token = fresh; // publish only a complete token
      return fresh.value;
    });
  }

  /** Called when the provider rejects a token early (revoked, rotated keys). */
  invalidate(rejected: string): void {
    if (this.token?.value === rejected) this.token = undefined;
  }

  private isFresh(token: AccessToken): boolean {
    return token.expiresAt - this.refreshSkewMs > this.now();
  }
}
```

وهنا هو مربوط بعميل مدفوعات. تقارن طريقة `invalidate` القيم حتى لا يستطيع طلب بطيء يحمل رمزًا قديمًا رمي رمز أحدث جلبه طلب آخر أصلًا.

```typescript
const tokens = new TokenProvider(async () => {
  const response = await fetch("https://auth.payments.example.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.PAYMENTS_CLIENT_ID ?? "",
      client_secret: process.env.PAYMENTS_CLIENT_SECRET ?? "",
    }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`token endpoint returned ${response.status}`);
  const body = (await response.json()) as { access_token: string; expires_in: number };
  return { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1_000 };
});

export async function capturePayment(paymentId: string, amountCents: number): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await tokens.getToken();
    const response = await fetch(`https://api.payments.example.com/v1/payments/${paymentId}/capture`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ amountCents }),
    });
    if (response.status === 401 && attempt === 0) {
      tokens.invalidate(token); // token was rejected early; refresh once and retry
      continue;
    }
    if (!response.ok) throw new Error(`capture failed with ${response.status}`);
    return;
  }
}

// After a restart, 200 concurrent captures trigger exactly one token request.
await Promise.all(pendingCaptures.map((p) => capturePayment(p.id, p.amountCents)));

declare const pendingCaptures: { id: string; amountCents: number }[];
```

للتهيئة الصرفة للمرة الواحدة في JavaScript، يوجد أسلوب أبسط: خزّن الوعد نفسه مؤقتًا (`this.ready ??= this.load()`). ينشئ المستدعي الأول الوعد تزامنيًا، وينتظر كل مستدعٍ لاحق الوعد نفسه، فلا يلزم قفل. ويستحق القفل المزدوج الفحص مكانه حين يمكن أن يصبح الشرط خاطئًا مجددًا (الانتهاء، والإبطال) أو حين يجب ألا تُخزّن محاولة فاشلة إلى الأبد.

## متى تستخدمه

- حين يكون مورد مشترك مكلف الإنشاء أو التحديث، ولازمًا على مسار ساخن، ومتاحًا أصلًا دائمًا تقريبًا.
- حين يكون الإنشاء المكرر ضارًا: يتجاوز حد معدل، أو يكلف مالًا، أو يفتح اتصالات إضافية، أو يكسر ثابت «نسخة واحدة فقط».
- حين يمكن أن تنتهي القيمة أو تُبطل، فلا تلائم بدائية «هيّئ مرة» بسيطة.
- حين تعطيك منصتك طريقة واضحة موثقة للنشر الآمن (`volatile` في Java، أو الذريات بالأخذ والتحرير في C++ أو Rust، أو حلقة أحداث أحادية الخيط).
- حين يُظهر التنميط أن القفل على مسار القراءة يكلف شيئًا فعلًا.

## متى لا تستخدمه

- حين يكون للغتك بدائية مدمجة كسولة أو للمرة الواحدة (`Lazy<T>` في .NET، و`OnceLock` في Rust، و`sync.Once` في Go، وأسلوب الفئة الحاملة في Java، والمتغيرات الساكنة المحلية للدالة في C++11). استخدمها؛ فهي ترمّز النمط نفسه بشكل صحيح.
- حين لا تستطيع شرح نموذج ذاكرة منصتك جيدًا بما يكفي لإثبات أن القراءة غير المقفلة آمنة. فالنسخة المكسورة تجتاز كل اختبار على x86 وتخفق في الإنتاج على عتاد أضعف.
- حين يكون الكائن رخيص الإنشاء. فالتهيئة المتلهفة عند البدء تزيل المشكلة كليًا.
- حين يكون القفل غير متنازع عليه والمسار غير ساخن. فقفل عادي حول الفحص كله أبسط وصحيح.
- حين تكون الحالة المحروسة مجموعة قابلة للتغيير يواصل المستدعون قراءتها وكتابتها. فالقفل المزدوج الفحص يحمي نشر قيمة، لا الوصول المستمر؛ استخدم [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/) أو [كائن المراقب](../كائن-المراقب/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يكلف المسار السريع قراءة فقط، بلا أخذ قفل | سيئ السمعة في سهولة الخطأ فيه؛ والصورة المكسورة تبدو صحيحة |
| يضمن أن العمل المكلف يعمل مرة لكل انتقال لازم | تعتمد الصحة على نموذج ذاكرة اللغة، لا على الشيفرة وحدها |
| يمنع تحديثات القطيع الهائج لبيانات الاعتماد والذواكر المؤقتة المشتركة | فحصان وقفل أصعب قراءةً من بدائية كسولة واحدة |
| يعمل للقيم التي تنتهي، بخلاف بدائيات التهيئة لمرة واحدة | المستدعون الذين يصلون أثناء تحديث بطيء لا يزالون ينتظرون على القفل |
| سهولة إضافة قابلية الرصد حول المسار البطيء | معالجة الإخفاق (ماذا لو رمت التهيئة خطأً؟) تحتاج تصميمًا صريحًا |

التوتر المحوري بين السرعة على المسار الشائع والثقة في الصحة. يوجد النمط تحسينًا بحتًا، وقراءته غير المقفلة هي بالضبط نوع سباق البيانات الذي صُممت نماذج الذاكرة لجعله غير معرّف أو مفاجئًا. ادفع ثمن البراعة فقط حين تستطيع إثبات أن القفل مهم، وفضّل بدائية مكتبة أثبت غيرك صحتها أصلًا. وحين تكتبه يدويًا، أبقه صغيرًا، وعلّق سبب الفحصين، وأبقِ خطوة النشر إسنادًا واحدًا لقيمة مبنية تمامًا.

## ملاحظات التنفيذ

- **انشر مرة، وانشر كاملًا.** ابنِ الكائن في متغير محلي وأسنده إلى الحقل المشترك في خطوة واحدة في النهاية. لا تسند الحقل أبدًا ثم تملأه.
- **علّم الحقل بشكل صحيح.** تحتاج Java `volatile` على الحقل. وتحتاج C++ `std::atomic<T*>` مع `memory_order_acquire` على القراءة و`memory_order_release` على الكتابة. وفي .NET، استخدم `Volatile.Read` و`Volatile.Write` أو، الأفضل، `Lazy<T>`.
- **انسخ إلى متغير محلي قبل الفحص.** اقرأ الحقل المشترك مرة إلى متغير محلي واختبر المحلي، كما يفعل المثال. فقراءة الحقل مرتين قد تُرجع قيمتين مختلفتين.
- **قرّر ما يعنيه الإخفاق.** إن رمت التهيئة خطأً، اترك الحقل غير مضبوط حتى يستطيع المستدعي التالي المحاولة مجددًا. وتخزين وعد مرفوض إلى الأبد علة شائعة في أسلوب «خزّن الوعد مؤقتًا».
- **حدّث قبل الانتهاء.** هامش انحراف (يستخدم المثال 60 ثانية) يعني أن المستدعين يحدّثون بينما الرمز القديم لا يزال يعمل، فلا تخفق الطلبات الجارية عند الحد.
- **اختبر بالتزامن.** أطلق مستدعين متزامنين كثيرين على مُهيِّئ بديل يعد الاستدعاءات ويحل ببطء، ثم أكّد أن العدد واحد. وفي اللغات ذات الخيوط، أضف اختبارات إجهاد على عتاد ضعيف الترتيب مثل ARM، واستخدم أدوات مثل ThreadSanitizer أو jcstress.
- **الذاكرة المشتركة في JavaScript.** إن شاركت يومًا الحالة عبر خيوط العمال بـ`SharedArrayBuffer`، تعود مخاوف نموذج الذاكرة نفسها؛ استخدم عمليات `Atomics` للفحص الأول والنشر كليهما.

## استخدامات معروفة

- ينفذ `System.Lazy<T>` في .NET بوضعه الآمن للخيوط و`LazyInitializer.EnsureInitialized` النمط عنك.
- يستخدم `std::sync::OnceLock` في Rust و`sync.Once` في Go فحص مسار سريع ذريًا يتبعه مسار بطيء مقفل.
- تضمن C++11 التهيئة الآمنة للخيوط للمتغيرات الساكنة المحلية للدالة، وتنفذها المترجمات عادةً بفحص متغير حارس يتبعه قفل.
- تحرس مكتبات عملاء OAuth كثيرة تحديث الرموز بفحص، وقفل، وإعادة فحص، كما في المثال.

## أنماط ذات صلة

- [التهيئة الكسولة](../التهيئة-الكسولة/): الفكرة الأوسع لتأجيل الإنشاء حتى الاستخدام الأول؛ والقفل المزدوج الفحص طريقة آمنة للخيوط لفعل ذلك.
- [المفرد](../المفرد/): العميل الكلاسيكي للنمط، والسياق الذي اشتهر فيه انكساره.
- [القفل المحدود النطاق](../القفل-المحدود-النطاق/): يضمن تحرير القفل في المسار البطيء دائمًا، حتى حين ترمي التهيئة خطأً.
- [الواجهة الآمنة للخيوط](../الواجهة-الآمنة-للخيوط/): نمط آخر من POSA2 لإبعاد عبء القفل عن الاستدعاءات الداخلية.
- [كائن المراقب](../كائن-المراقب/): البديل الأبسط المقفل دائمًا حين يكون الوصول مستمرًا لا لمرة واحدة.
- [المستقبل والوعد](../المستقبل-والوعد/): تخزين وعد مشترك مؤقتًا هو أسلوب JavaScript الخالي من الأقفال للتهيئة لمرة واحدة.
- [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/): الأداة الصحيحة حين تُقرأ البيانات المحمية وتُعدّل مرارًا، لا تُنشر مرة واحدة فقط.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وTim Harrison، «Double-Checked Locking: An Optimization Pattern for Efficiently Initializing and Accessing Thread-safe Objects»، في *Pattern Languages of Program Design 3*، Addison-Wesley، 1997. الكتابة الأصلية للنمط. <https://www.dre.vanderbilt.edu/~schmidt/PDF/DC-Locking.pdf>
- Douglas Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. يتضمن نمط Double-Checked Locking Optimization.
- Scott Meyers وAndrei Alexandrescu، «C++ and the Perils of Double-Checked Locking»، *Dr. Dobb's Journal*، 2004. <https://www.aristeia.com/Papers/DDJ_Jul_Aug_2004_revised.pdf>
- David Bacon وJoshua Bloch وJeff Bogda وآخرون، «The 'Double-Checked Locking is Broken' Declaration». <https://www.cs.umd.edu/~pugh/java/memoryModel/DoubleCheckedLocking.html>
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006، الفصل 16، «The Java Memory Model». <https://jcip.net/>
- Microsoft، «Lazy<T> Class»، توثيق .NET API. <https://learn.microsoft.com/en-us/dotnet/api/system.lazy-1>
- توثيق مكتبة Rust القياسية، «OnceLock». <https://doc.rust-lang.org/std/sync/struct.OnceLock.html>
- توثيق مكتبة Go القياسية، الحزمة `sync` (`Once`). <https://pkg.go.dev/sync>
- ويكيبيديا، «Double-checked locking». <https://en.wikipedia.org/wiki/Double-checked_locking>
