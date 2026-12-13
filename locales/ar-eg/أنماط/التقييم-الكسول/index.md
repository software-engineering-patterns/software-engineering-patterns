---
title: التقييم الكسول
slug: التقييم-الكسول
category: functional
kind: pattern
summary: أخّر حساب قيمة حتى يحتاجها شيء فعلًا، واحسبها مرة واحدة على الأكثر، فتستطيع وصف بيانات كبيرة أو لانهائية ولا تدفع إلا ثمن الجزء الذي تستخدمه.
aliases:
  - التقييم الكسول
  - الاستدعاء بالحاجة
  - التقييم المؤجل
  - التقييم غير الصارم
  - Lazy Evaluation
  - Call-by-need
  - Deferred evaluation
  - Non-strict evaluation
tags:
  - performance
  - streams
  - generators
  - functional-programming
related:
  - التذكّر
  - المكرّر
  - التهيئة-الكسولة
  - التحميل-الكسول
  - تركيب-الدوال
  - الأنابيب-والمرشحات
  - استبدال-الحلقة-بخط-أنابيب
  - القائمة-الافتراضية
---
# التقييم الكسول

## ملخص

يؤجل [التقييم الكسول](https://en.wikipedia.org/wiki/Lazy_evaluation) تقييم تعبير حتى تُطلب قيمته، ثم يخزّن النتيجة مؤقتًا فتُقيّم مرة واحدة على الأكثر. يتيح لك كتابة منتج بيانات كبيرة، أو مكلفة، أو حتى لانهائية، وجمعه مع مستهلكين لا يأخذون إلا ما يحتاجون، وجعل البرنامج لا يؤدي إلا العمل الذي يسحبه المستهلك. Haskell كسولة افتراضيًا؛ وفي اللغات الصارمة مثل TypeScript تحصل على الفوائد نفسها بالـthunks، والمكررات، والمولّدات.

## أسماء أخرى

الاستدعاء بالحاجة (call-by-need)، والتقييم المؤجل (deferred evaluation)، والتقييم غير الصارم (non-strict evaluation؛ بدقة، عدم الصرامة هو الدلالات والكسل أحد تنفيذاتها).

## الغرض

فصل *ما* القيم التي قد ينتجها حساب عن *كم* منها مطلوب، حتى يمكن كتابة التوليد والاختيار وإعادة استخدامهما باستقلال، ولا يُؤدى أبدًا عمل لا يُحتاج إليه أبدًا.

## المشكلة

يريد قسم الذمم المدينة «قائمة متابعة»: أول 20 فاتورة متأخرة لعملاء بوضع جيد، مرتبة كما تُرجعها واجهة الفوترة البرمجية. الواجهة مرقّمة، 200 فاتورة لكل صفحة، ولمستأجر كبير 400 صفحة.

الشيفرة الواضحة متلهفة. اجلب كل الصفحات في مصفوفة، وصفِّ المتأخرة، وصفِّ ذات الوضع الجيد (ما يحتاج بحثًا عن العميل لكل فاتورة)، ثم اقطع أول 20. على مستأجر كبير هذه 400 طلب HTTP، و80,000 فاتورة في الذاكرة، وآلاف عمليات البحث عن العملاء، لإنتاج قائمة كانت مكتملة بعد الصفحة الثانية.

فيعيد الفريق كتابتها حلقة واحدة: اجلب صفحة، وافحص كل فاتورة، وابحث عن العميل، وادفع إلى النتيجة، واكسر عند 20، واجلب الصفحة التالية. إنها سريعة الآن، لكن كل اهتمام متشابك مع الآخر. يعيش الترقيم، والتصفية، وفحص العميل، والحد كلها في دالة واحدة من 60 سطرًا. وحين يحتاج تقرير آخر «أول 50 فاتورة فوق 10,000$ من عملاء أوروبيين»، لا شيء قابل لإعادة الاستخدام، فينسخ أحد الحلقة ويعدّلها.

وصف John Hughes هذا التوتر بالضبط في «Why Functional Programming Matters»: يجبرك التقييم المتلهف على دمج المنتجين والمستهلكين من أجل الكفاءة، ما يدمر النمطية. ويتيح لك الكسل إبقاءهم منفصلين *و*كفؤين.

## السياق والقوى المؤثرة

- **تريد النمطية مراحل صغيرة قابلة للتركيب.** «كل الفواتير»، و«المتأخرة فقط»، و«العملاء الجيدون فقط»، و«أول 20» أفكار منفصلة.
- **تريد الكفاءة إنهاءً مبكرًا.** توقف عن الجلب حالما يكون لدى المستهلك ما يكفي.
- **بعض البيانات غير محدودة.** تدفقات الأحداث، والإعادات بتأخيرات متنامية، وتسلسلات المعرّفات ليس لها نهاية طبيعية.
- **بعض القيم مكلفة وكثيرًا غير مستخدمة.** فرق تدقيق مفصل، أو قسم تقرير كبير، أو كائن تهيئة لا يحتاجه إلا مسار شيفرة واحد.
- **وقت الآثار وترتيبها مهمان.** في لغة بآثار جانبية، تأجيل التقييم يؤجل أيضًا متى تحدث الآثار، وهذا قد يفاجئك.
- **قد تذهب الذاكرة في أي اتجاه.** يتجنب الكسل بناء مجموعات وسيطة كبيرة، لكن الـthunks غير المقيّمة قد تتراكم أيضًا وتتسرب.

## الحل

مثّل قيمة لم تُحسب بعد بـ*[thunk](https://en.wikipedia.org/wiki/Thunk)*: دالة بلا وسائط زائد خانة للنتيجة. فرض الـthunk أول مرة يشغّل الدالة ويخزّن النتيجة؛ وفرضه مجددًا يُرجع النتيجة المخزنة. هذا الاستدعاء بالحاجة، وهو [التذكّر](../التذكّر/) لقيمة واحدة.

مثّل التسلسل الكسول بشيء تسحب منه عنصرًا واحدًا في كل مرة. في TypeScript، الأدوات الطبيعية [المولّدات](https://en.wikipedia.org/wiki/Generator_(computer_programming)) وبروتوكول المكرر: تعمل دالة المولّد فقط حتى `yield` التالية، ثم تتوقف حتى يطلب المستهلك المزيد. وتفعل المولّدات اللاتزامنية الشيء نفسه للمصادر التي تحتاج `await`، مثل الواجهات البرمجية المرقّمة.

ابنِ خطوط معالجة من مراحل كسولة صغيرة (`map` و`filter` و`take`)، تسحب كلٌّ منها من التي قبلها. ويقود المستهلك في النهاية السلسلة كلها؛ وحين يتوقف عن السحب، تتوقف كل مرحلة.

المشاركون:

- **الـThunk**: قيمة مؤجلة محفوظة.
- **المنتج**: مولّد يستطيع إصدار تسلسل طويل اعتباطيًا، وربما لانهائي.
- **المحوّلات الكسولة**: مراحل تأخذ قابلًا للتكرار وتُرجع قابلًا للتكرار دون استهلاكه بتلهف.
- **المستهلك**: الشيفرة التي تسحب القيم (`for...of`، و`for await...of`، والانتشار) وتقرر متى تتوقف.

## البنية

```mermaid
sequenceDiagram
    participant C as Consumer (take 20)
    participant F as filter(goodStanding)
    participant O as filter(overdue)
    participant P as invoicePages
    participant API as Billing API
    C->>F: next()
    F->>O: next()
    O->>P: next()
    P->>API: GET page 1 (only when buffer is empty)
    API-->>P: 200 invoices
    P-->>O: invoice
    O-->>F: overdue invoice
    F-->>C: invoice for good customer
    Note over C,P: repeats until the consumer has 20, then return() closes every stage
```

يتدفق الطلب من اليمين إلى اليسار: يسأل المستهلك، وتسأل كل مرحلة التي قبلها، ولا يلمس الواجهة البرمجية إلا المنتج. وتتدفق البيانات عائدةً عنصرًا واحدًا في كل مرة. وحين يتوقف المستهلك، ينتشر `return()` صعودًا عبر السلسلة حتى يستطيع المنتج تحرير الموارد.

## مثال

thunk محفوظ للقيم المؤجلة المفردة:

```typescript
class Lazy<T> {
  private state: { forced: false; thunk: () => T } | { forced: true; value: T };

  constructor(thunk: () => T) {
    this.state = { forced: false, thunk };
  }

  get value(): T {
    if (!this.state.forced) {
      this.state = { forced: true, value: this.state.thunk() };
    }
    return this.state.value;
  }

  map<U>(f: (t: T) => U): Lazy<U> {
    return new Lazy(() => f(this.value));
  }
}
```

مراحل كسولة قابلة لإعادة الاستخدام للتسلسلات اللاتزامنية:

```typescript
async function* filterAsync<T>(source: AsyncIterable<T>, keep: (t: T) => boolean | Promise<boolean>): AsyncGenerator<T> {
  for await (const item of source) {
    if (await keep(item)) yield item;
  }
}

async function* takeAsync<T>(source: AsyncIterable<T>, count: number): AsyncGenerator<T> {
  if (count <= 0) return;
  let taken = 0;
  for await (const item of source) {
    yield item;
    if (++taken >= count) return; // leaving the loop calls source.return()
  }
}

async function toArray<T>(source: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of source) out.push(item);
  return out;
}
```

لا يعرف المنتج إلا الترقيم. يجلب صفحة حين، وفقط حين، يكون المستهلك قد استنفد السابقة:

```typescript
interface Invoice { id: string; customerId: string; amountCents: number; dueDate: string; paid: boolean }
interface Page { items: Invoice[]; nextCursor: string | null }

interface BillingApi {
  listInvoices(cursor: string | null): Promise<Page>;
  customerStanding(customerId: string): Promise<"good" | "collections" | "closed">;
}

async function* allInvoices(api: BillingApi): AsyncGenerator<Invoice> {
  let cursor: string | null = null;
  let pages = 0;
  try {
    do {
      const page: Page = await api.listInvoices(cursor);
      pages++;
      yield* page.items;
      cursor = page.nextCursor;
    } while (cursor !== null);
  } finally {
    console.info(`invoice scan stopped after ${pages} page(s)`);
  }
}
```

يُقرأ التركيب كالمتطلب، وكل مرحلة قابلة لإعادة الاستخدام:

```typescript
const isOverdue = (today: string) => (inv: Invoice) => !inv.paid && inv.dueDate < today;

function chaseList(api: BillingApi, today: string, limit = 20): Promise<Invoice[]> {
  const standing = new Map<string, Lazy<Promise<boolean>>>();
  const inGoodStanding = (inv: Invoice): Promise<boolean> => {
    let lazy = standing.get(inv.customerId);
    if (!lazy) {
      lazy = new Lazy(() => api.customerStanding(inv.customerId).then((s) => s === "good"));
      standing.set(inv.customerId, lazy);
    }
    return lazy.value; // looked up once per customer, and only for overdue invoices
  };

  return toArray(takeAsync(filterAsync(filterAsync(allInvoices(api), isOverdue(today)), inGoodStanding), limit));
}

// A different report reuses the same producer with different stages.
async function firstLargeOverdue(api: BillingApi, today: string): Promise<Invoice | undefined> {
  for await (const inv of filterAsync(allInvoices(api), (i) => isOverdue(today)(i) && i.amountCents > 1_000_000)) {
    return inv;
  }
  return undefined;
}
```

للمستأجر الكبير، تسجّل `chaseList` عادةً «توقف بعد 2 صفحة». لا شيء في `allInvoices` يعرف عن الحد، ولا شيء في `takeAsync` يعرف عن الترقيم: كسل المولّدات ما يتيح لها التعاون.

## متى تستخدمه

- حين لا يحتاج المستهلك إلا بادئة من نتيجة قد تكون كبيرة: أول N تطابق، و«هل يحقق أي عنصر X»، والبحث حتى الإيجاد.
- حين يكون المصدر مرقّمًا، أو متدفقًا، أو لانهائيًا (واجهات برمجية قائمة على المؤشرات، وتدفقات رسائل، وتسلسلات معرّفات أو تواريخ، وجداول إعادة).
- حين تريد تركيب خط معالجة من تحويلات صغيرة قابلة لإعادة الاستخدام دون تجسيد مصفوفات وسيطة.
- حين تكون قيمة مكلفة ولا تُحتاج إلا في بعض مسارات الشيفرة، مثل فرق مفصل لا يُضمّن إلا حين يكون مستوى سجل مفعّلًا.
- حين تكتب Haskell، أو تستخدم بنى كسولة في لغات أخرى (`LazyList` في Scala، وتدفقات Java، وLINQ في C#، ومولّدات Python)، وتريد استخدامها اصطلاحيًا.

## متى لا تستخدمه

- حين تحتاج كل عنصر على أي حال والمجموعة تتسع بارتياح في الذاكرة. فالمصفوفات المتلهفة أسهل تصحيحًا وكثيرًا ما تكون أسرع.
- حين تكون للتقييم آثار جانبية يهم توقيتها (الكتابات، والخصومات، والإشعارات). فتأجيلها يجعل ترتيب الآثار يعتمد على من يسحب ومتى.
- حين سيُستهلك التسلسل الكسول أكثر من مرة. فالمولّدات أحادية الاستخدام؛ ويرى المرور الثاني لا شيء بصمت، وإعادة إنشاء المصدر تكرر العمل.
- حين يجب أن تظهر الأخطاء عند نقطة معروفة. فمع الكسل، يظهر إخفاق في الصفحة 37 أينما كان المستهلك حين يسحب إلى ذلك الحد.
- حين تحتفظ البنى الكسولة طويلة التشغيل بسلاسل كبيرة من الـthunks غير المقيّمة أو مراجع لمدخلات كبيرة ([تسرب الفضاء](https://en.wikipedia.org/wiki/Space_leak)).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يبقى المنتجون والمستهلكون منفصلين وقابلين لإعادة الاستخدام، ومع ذلك لا يُؤدى إلا العمل المطلوب. | أصعب توقعًا متى (وإن) تعمل الشيفرة. |
| يعمل مع المصادر غير المحدودة والكبيرة جدًا. | تسربات الفضاء من الـthunks المتراكمة أو المراجع المحتفظ بها. |
| يتجنب المجموعات الوسيطة في خطوط المعالجة. | التصحيح أصعب: تُظهر آثار المكدس المستهلك، لا منطق المنتج. |
| لا تكلف القيم المكلفة شيئًا حين لا تُستخدم. | تفاجئ المكررات أحادية الاستخدام من يكرر مرتين. |
| يغلق الإنهاء المبكر الموارد عبر `return()`. | قد يتجاوز عبء المولّدات لكل عنصر حلقة متلهفة محكمة. |

التوتر المحوري بين النمطية والكفاءة من جانب، وقابلية التوقع من جانب آخر. حاجج Hughes بأن الكسل أحد نوعي «الغراء» (مع الدوال عالية الرتبة) اللذين يجعلان البرامج الوظيفية نمطية. والثمن أن ترتيب التقييم لم يعد الترتيب الذي تقرأ به الشيفرة. في لغة نقية هذا غير ضار في الغالب؛ وفي TypeScript، أبقِ الآثار الجانبية عند حواف خطوط المعالجة الكسولة واجعل المستهلك المكان الوحيد الذي يقرر كم يسحب.

## ملاحظات التنفيذ

- **صارم افتراضيًا، كسول عن قصد.** في TypeScript، الكسل اختياري. استخدم المولّدات للتسلسلات وthunk `Lazy` للقيم المفردة. ولا تزيّفه بقارئات تعيد الحساب في كل مرة؛ فذلك استدعاء بالاسم، لا بالحاجة.
- **نظّف في `finally`.** حين يخرج مستهلك من `for...of` أو `for await...of`، تستدعي بيئة التشغيل `return()` على المكرر، ما يشغّل كتلة `finally` في المنتج. أغلق المؤشرات، والاتصالات، ومقابض الملفات هناك.
- **لا تنسَ الضغط العكسي.** للمولّد اللاتزامني القائم على السحب ضغط عكسي طبيعي: لا يجلب إلا حين يُطلب. وتحويله إلى باعث أحداث أو الجلب المسبق يفقد ذلك ما لم تضف مخزنًا محدودًا.
- **احفظ، لكن عن عمد.** تتذكر الـthunks قيمتها إلى الأبد. خزّن مؤقتًا لكل طلب (كما تفعل `chaseList` بخريطة `standing`)، لا عامًا، ما لم تكن البيانات لا تتغير حقًا أبدًا.
- **مساعدات المكررات.** تشحن بيئات تشغيل JavaScript الحديثة `Iterator.prototype.map` و`filter` و`take` و`drop` للمكررات التزامنية، ما يجعل المراحل المكتوبة يدويًا غير ضرورية في حالات كثيرة. افحص بيئة التشغيل المستهدفة قبل الاعتماد عليها.
- **الاختبار.** استخدم منتجًا زائفًا يعد كم عنصرًا أو صفحة سُحبت، وأكّد أن المستهلك توقف مبكرًا.

## استخدامات معروفة

- تقيّم Haskell بكسل افتراضيًا، وصُممت دوال قوائمها القياسية حول ذلك.
- توفر مولّدات Python و`itertools`، وLINQ في C# مع `IEnumerable`، وتدفقات Java، و`LazyList` في Scala، وتسلسلات Kotlin كلها خطوط معالجة كسولة قائمة على السحب.
- تنفذ مولّدات JavaScript والمولّدات اللاتزامنية تسلسلات كسولة في اللغة، ويمكن استهلاك تدفقات Node.js القابلة للقراءة بكسل بـ`for await...of`.
- تؤجل مؤشرات قواعد البيانات وبناة الاستعلامات في أدوات الربط الكائني العلائقي التنفيذ حتى تُكرر النتائج.
- لغة تعابير Nix كسولة، فتقييم حزمة واحدة من مجموعة حزم كبيرة لا يقيّم إلا التعريفات التي تعتمد عليها تلك الحزمة.

## أنماط ذات صلة

- [التذكّر](../التذكّر/): يحفظ الاستدعاء بالحاجة قيمة مؤجلة واحدة؛ ويخزّن التذكّر دالة مؤقتًا عبر مدخلات كثيرة.
- [المكرّر](../المكرّر/): البروتوكول الكائني التوجه الذي تُبنى عليه التسلسلات الكسولة.
- [التهيئة الكسولة](../التهيئة-الكسولة/): يؤجل إنشاء كائن واحد حتى أول استخدام؛ وهو تقييم كسول مطبق على حقل أو كائن مفرد.
- [التحميل الكسول](../التحميل-الكسول/): يؤجل تحميل البيانات ذات الصلة من قاعدة بيانات حتى الوصول إليها، صورة تطبيقات مؤسسية للفكرة نفسها.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): القريب المعماري؛ المراحل الكسولة مرشحات داخل العملية بتدفق قائم على السحب.
- [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/): إعادة الهيكلة التي تحوّل حلقة مدمجة يدويًا إلى مراحل قابلة للتركيب، يبقيها الكسل كفؤة.
- [تركيب الدوال](../تركيب-الدوال/): خطوط المعالجة الكسولة تركيبات من محوّلات التسلسلات.
- [القائمة الافتراضية](../القائمة-الافتراضية/): يرسم الصفوف المرئية فقط من قائمة طويلة، كسل مطبق على واجهة المستخدم.

## المراجع وقراءات إضافية

- John Hughes، «Why Functional Programming Matters»، *The Computer Journal* 32(2)، 1989. <https://www.cse.chalmers.se/~rjmh/Papers/whyfp.html>
- Peter Henderson وJames H. Morris Jr.، «A Lazy Evaluator»، *Proceedings of the 3rd ACM Symposium on Principles of Programming Languages* (POPL)، 1976.
- Daniel P. Friedman وDavid S. Wise، «CONS Should Not Evaluate Its Arguments»، في *Automata, Languages and Programming* (ICALP)، Edinburgh University Press، 1976.
- Harold Abelson وGerald Jay Sussman مع Julie Sussman، *Structure and Interpretation of Computer Programs*، الطبعة الثانية، MIT Press، 1996. القسم 3.5، «Streams».
- Chris Okasaki، *Purely Functional Data Structures*، Cambridge University Press، 1998. التقييم الكسول أداةً للكفاءة المستهلكة.
- John Launchbury، «A Natural Semantics for Lazy Evaluation»، *Proceedings of the 20th ACM Symposium on Principles of Programming Languages* (POPL)، 1993.
- MDN Web Docs، «function*». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function*>
- ويكيبيديا، «Lazy evaluation». <https://en.wikipedia.org/wiki/Lazy_evaluation>
