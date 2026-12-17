---
title: تغليف المجموعة
slug: تغليف-المجموعة
category: refactorings
kind: refactoring
summary: امنع صنفًا من تسليم مجموعته القابلة للتغيير؛ أعد عرضًا للقراءة فقط أو نسخة ووفّر طرقًا لإضافة العناصر وإزالتها.
aliases:
  - تغليف المجموعة
  - Encapsulate Collection
tags:
  - refactoring
  - encapsulation
  - collections
  - mutable-data
related:
  - تغليف-السجل
  - تغليف-المتغير
  - البيانات-القابلة-للتغيير
  - إزالة-طريقة-التعيين
  - الكائن-غير-القابل-للتغيير
  - المكرّر
  - صنف-البيانات
  - إخفاء-المفوَّض
---
# تغليف المجموعة

## ملخص

يسد تغليف المجموعة ثغرة تتركها دوال القراءة العادية مفتوحة. حين يعيد صنف مصفوفته، أو خريطته، أو مجموعته الداخلية، يستطيع أي مستدعٍ الإضافة إليها، أو الحذف منها، أو فرزها، ولا يعلم الصنف المالك أبدًا. وتعطي عملية إعادة الهيكلة الصنف طرقًا صريحة مثل `addLine` و`removeLine`، وتجعل دالة القراءة تعيد شيئًا لا يستطيع المستدعون تغييره: نسخة أو عرضًا للقراءة فقط. ويستعيد المالك التحكم في كل تغيير لمجموعته، فيستطيع فرض القواعد والحفاظ على اتساق البيانات المترابطة. ويصفه Martin Fowler في طبعتي *Refactoring* كلتيهما؛ وفي الطبعة الثانية يقع في فصل [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).

## الدافع

الفرق التي تغلّف بعناية كل حقل في دالة قراءة كثيرًا ما تتوقف عند المجموعات، وتعطي دالة القراءة إحساسًا زائفًا بالأمان. تأمل:

```typescript
class Order {
  #lines: LineItem[] = [];
  get lines(): LineItem[] {
    return this.#lines;
  }
}

order.lines.push({ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 });
```

الحقل خاص، ولا توجد دالة تعيين، ومع ذلك يستطيع أي مستدعٍ تغيير محتويات الطلب. أعادت دالة القراءة مرجعًا إلى المصفوفة نفسها التي يستخدمها الطلب داخليًا، فتعديلها يعدّل الطلب. وهذا [التسمية المستعارة](https://en.wikipedia.org/wiki/Aliasing_(computing))، ويهزم غرض التغليف بثلاث طرق:

- **لا يستطيع المالك فرض القواعد.** «لا أكثر من 50 بندًا»، و«لا رموز SKU مكررة»، و«لا تغييرات بعد تقديم الطلب» كلها يتجاوزها `push` مباشر.
- **تتقادم الحالة المعتمدة.** إن خزّن الطلب مؤقتًا مجموعًا، أو سجل أحداث، أو فهرسًا حسب SKU، فالتغيير عبر الاسم المستعار لا يحدّث أيًّا منها.
- **يصعب تتبع التغييرات.** حين ينتهي طلب ببند خاطئ، فأي كود لمس يومًا `order.lines` مشتبه به.

للعلاج نصفان. أولًا، أعطِ المالك العمليات التي يحتاجها العملاء بشكل مشروع: الإضافة، والإزالة، وربما الاستبدال. ثم اجعل دالة القراءة تعيد شيئًا لا يمكن استخدامه لتغيير المجموعة الداخلية. ويناقش Fowler الخيارين لدالة القراءة. إعادة نسخة بسيطة وآمنة وقت التشغيل. وإعادة وكيل للقراءة فقط تتجنب النسخ لكنها تعتمد على ما توفره اللغة. ونصيحته اختيار نهج واحد واستخدامه باتساق عبر قاعدة الكود، حتى يعرف القرّاء دائمًا ما تعيده دالة قراءة مجموعة.

ويحذّر Fowler أيضًا من أسلوب أثقل تتبناه بعض الفرق: إخفاء المجموعة كليًا وإضافة طريقة على المالك لكل عملية قد يريدها عميل (`lineCount`، و`lineAt`، و`hasLineFor`، وهكذا). فأنواع المجموعات في اللغة تقدم أصلًا واجهة غنية ومعروفة. والعرض للقراءة فقط يحتفظ بتلك الواجهة مع إزالة القدرة على تغيير المحتويات.

عملية إعادة الهيكلة هذه الرفيق ذو شكل المجموعة لـ[تغليف السجل](../تغليف-السجل/)، الذي يعالج السجلات البسيطة، و[تغليف المتغير](../تغليف-المتغير/)، الذي يعالج الوصول إلى متغير. وتختلف عن نمط [المكرّر](../المكرّر/)، الذي يتعلق باجتياز مجموعة دون كشف بنيتها؛ قد يكون المكرّر أحد العروض التي تسلّمها مجموعة مغلّفة، لكن تغليف المجموعة يتعلق بمن يجوز له تغيير المحتويات.

## الخطوات

1. **طبّق [تغليف المتغير](../تغليف-المتغير/)** إن لم تكن المجموعة خلف دالة قراءة أصلًا.
2. **أضف طرقًا لإضافة العناصر وإزالتها.** إن وُجدت دالة تعيين للمجموعة كاملة، فإما أزلها بـ[إزالة طريقة التعيين](../إزالة-طريقة-التعيين/) أو اجعلها تنسخ المجموعة الواردة بدلًا من تخزين مرجع المستدعي.
3. **شغّل الفحوص الساكنة.** في TypeScript، يعني هذا المترجم.
4. **جد كل مستدعٍ يعدّل المجموعة** (`push`، أو `splice`، أو `sort`، أو `set`، أو `delete`، أو الإسناد المباشر بالفهرس) وغيّره ليستخدم الطرق الجديدة. وشغّل الاختبارات بعد كل تغيير.
5. **غيّر دالة القراءة لتعيد عرضًا محميًا أو نسخة.** في TypeScript، صرّح بنوع الإرجاع `readonly T[]`، أو `ReadonlyMap<K, V>`، أو `ReadonlySet<T>` حتى يرفض المترجم التعديل، وأعد نسخة إن أردت أيضًا حماية وقت التشغيل.
6. **شغّل الاختبارات.**

الخطوة 5 حيث يظهر أي تعديل خفي متبقٍ. تغيير النوع إلى `readonly LineItem[]` يحوّل كل `push` متبقٍ إلى خطأ ترجمة، وهي طريقة سريعة وكاملة لإيجاد المتأخرين الذين فاتتهم الخطوة 4.

ملاحظة عما تفعله أنواع القراءة فقط في TypeScript وما لا تفعله. `readonly LineItem[]` و`ReadonlyMap` وقت الترجمة فقط: تزيل الطرق المعدِّلة من النوع، لكن المستدعي ما زال يستطيع إزالتها بالتحويل، ومستدعو JavaScript البسيطة لا يرونها أبدًا. ويعطي [`Object.freeze`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze) حماية وقت التشغيل للمصفوفات لكن ليس لـ`Map` أو `Set`، وهو سطحي. والنسخة الخيار الوحيد الذي يحمي المجموعة الداخلية كليًا، بكلفة تخصيص لكل استدعاء.

## مثال

يتيح نظام إدارة طلبات للعملاء بناء طلب عبر عدة طلبات قبل تقديمه. وتعمل عدة وحدات على بنود الطلب.

```typescript
export interface LineItem {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export class Order {
  #lines: LineItem[] = [];
  #submitted = false;

  constructor(readonly id: string) {}

  get lines(): LineItem[] {
    return this.#lines;
  }
  set lines(lines: LineItem[]) {
    this.#lines = lines;
  }

  get submitted(): boolean {
    return this.#submitted;
  }

  submit(): void {
    if (this.#lines.length === 0) throw new Error(`Order ${this.id} has no lines`);
    this.#submitted = true;
  }
}

// cart-api.ts
order.lines.push({ sku, quantity, unitPriceCents: catalog.priceOf(sku) });

// promotions.ts: adds a free gift, even after submission
order.lines.push({ sku: "GIFT-TOTE", quantity: 1, unitPriceCents: 0 });

// cart-api.ts
order.lines = order.lines.filter((l) => l.sku !== skuToRemove);

// fulfillment.ts: sorts in place, reordering the customer's order as a side effect
const pickList = order.lines.sort((a, b) => a.sku.localeCompare(b.sku));
```

للطلب علم `submitted`، لكن لا شيء يمنع عرضًا ترويجيًا من إضافة بند بعد التقديم. وبندان للـSKU نفسه ممكنان. وتعيد وحدة التنفيذ ترتيب بنود العميل بمجرد فرز المصفوفة التي سُلّمت إليها، وهي علة تسمية مستعارة كلاسيكية لا تظهر إلا حين يلاحظ أحدهم أن رسالة تأكيد الطلب تسرد العناصر بترتيب غريب.

**الخطوة 2: أضف طرقًا لإضافة العناصر وإزالتها.** ضع القواعد فيها.

```typescript
const MAX_LINES = 50;

export class Order {
  #lines: LineItem[] = [];
  #submitted = false;

  constructor(readonly id: string) {}

  addLine(line: LineItem): void {
    this.#assertEditable();
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new RangeError(`Invalid quantity for ${line.sku}`);

    const existing = this.#lines.findIndex((l) => l.sku === line.sku);
    if (existing >= 0) {
      const merged = { ...line, quantity: this.#lines[existing].quantity + line.quantity };
      this.#lines = this.#lines.with(existing, merged);
      return;
    }
    if (this.#lines.length >= MAX_LINES) throw new Error(`Order ${this.id} already has ${MAX_LINES} lines`);
    this.#lines = [...this.#lines, line];
  }

  removeLine(sku: string): void {
    this.#assertEditable();
    const remaining = this.#lines.filter((l) => l.sku !== sku);
    if (remaining.length === this.#lines.length) throw new Error(`Order ${this.id} has no line for ${sku}`);
    this.#lines = remaining;
  }

  #assertEditable(): void {
    if (this.#submitted) throw new Error(`Order ${this.id} has been submitted and can no longer change`);
  }

  // ...getter, submitted, and submit() as before; the setter is gone
}
```

أُزيلت دالة التعيين بدلًا من إصلاحها: مستدعيها الوحيد أراد إزالة بند واحد، و`removeLine` تقول ذلك مباشرة.

**الخطوات من 4 إلى 6: انقل المستدعين إلى الطرق، ثم احمِ دالة القراءة.**

```typescript
  get lines(): readonly LineItem[] {
    return [...this.#lines];
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
```

يمر المستدعون الآن عبر المالك، وتفرز وحدة التنفيذ نسختها الخاصة:

```typescript
// cart-api.ts
order.addLine({ sku, quantity, unitPriceCents: catalog.priceOf(sku) });
order.removeLine(skuToRemove);

// promotions.ts: now fails loudly if the order was already submitted
if (!order.submitted && order.totalCents >= 10_000) {
  order.addLine({ sku: "GIFT-TOTE", quantity: 1, unitPriceCents: 0 });
}

// fulfillment.ts
const pickList = order.lines.toSorted((a, b) => a.sku.localeCompare(b.sku));
```

تعيد دالة القراءة مصفوفة جديدة بنوع `readonly LineItem[]`، فتفشل أخطاء مثل `order.lines.push(...)` وقت الترجمة، وإزالة النوع بالتحويل لا تغيّر إلا نسخة مهملة. وعناصر `LineItem` نفسها للقراءة فقط، وهذا يهم: حماية المصفوفة لا تكفي إن استطاع المستدعون تغيير `quantity` على عنصر داخلها. وإن كانت عناصرك كائنات قابلة للتغيير، فغلّفها أيضًا، أو اجعلها [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/).

`Array.prototype.with` و`toSorted` إضافات ES2023 تعيد مصفوفات جديدة بدلًا من تغيير الأصل. وتجعل أسلوب النسخ عند الكتابة داخل الصنف موجزًا، وتعطي العملاء طريقة واضحة غير معدِّلة للفرز.

## متى تستخدمه

- **حين يعيد صنف مجموعة قابلة للتغيير من دالة قراءة.** هذا يستحق الإصلاح دائمًا تقريبًا، حتى لو لم يُسئ أي مستدعٍ استخدامها بعد.
- **حين يكون للمالك قواعد عن عناصره.** الحدود، أو التفرد، أو الترتيب، أو «لا تغييرات بعد انتقال حالة» تحتاج أن يمر كل تغيير عبر المالك.
- **حين يحتفظ المالك بحالة مشتقة عن المجموعة.** المجاميع المخزنة مؤقتًا، أو الفهارس، أو العدادات تبقى صحيحة فقط إن رأى المالك كل تغيير.
- **حين تجد علل تسمية مستعارة.** المجموعة التي تتغير «من تلقاء نفسها» عادةً تُعدَّل عبر مرجع يحمله آخر.
- **حين تخزن دالة تعيين مجموعة المستدعي مباشرة.** يتشارك المستدعي والمالك حينها مصفوفة واحدة، ويستطيع أيٌّ منهما تغييرها تحت الآخر.

## متى لا تستخدمه

- **حين تكون المجموعة غير قابلة للتغيير أصلًا.** إن بنى الصنف المجموعة مرة من مصدر مجمّد ولم يغيّرها أبدًا، فقد يكون نوع `readonly` كل ما تحتاجه.
- **حين يكون الكائن ناقل بيانات بسيطًا.** [كائن نقل البيانات](../كائن-نقل-البيانات/) أو استجابة واجهة برمجة بحقل مصفوفة ليس لديه قواعد لفرضها؛ وطرق الإضافة والإزالة ستكون مراسم.
- **حين يكون النسخ مكلفًا جدًا بشكل قابل للقياس.** دالة قراءة تنسخ مصفوفة من 100,000 عنصر عند كل استدعاء، داخل حلقة، قد تضر. أعد عرض `readonly` دون نسخ، أو اكشف مكرّرًا، أو قدّم استعلامات موجهة للمسار الساخن. قِس أولًا؛ فمعظم المجموعات صغيرة.
- **حين تكون عمليات المجموعة الوحيدة قراءات.** إن لم يعدّل أحد المجموعة أبدًا بعد الإنشاء، فنوع الإرجاع للقراءة فقط وحده يعطيك الحماية دون طرق جديدة.
- **حين تُغرى بتغليف كل عملية على المجموعة.** إضافة `lineCount`، و`firstLine`، و`lineAt` إلى المالك تكرر واجهة المصفوفة. أعد عرضًا للقراءة فقط ودع المستدعين يستخدمون الطرق العادية.

## أنماط ذات صلة

- [تغليف السجل](../تغليف-السجل/): عملية إعادة الهيكلة الرفيقة للسجلات؛ طبّقها على المالك أولًا، ثم غلّف مجموعاته.
- [تغليف المتغير](../تغليف-المتغير/): الخطوة الأولى حين لا تكون المجموعة خلف دالة قراءة بعد.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): الرائحة التي تنشئها المجموعات المكشوفة.
- [إزالة طريقة التعيين](../إزالة-طريقة-التعيين/): يزيل دالة تعيين المجموعة كاملة التي تتيح للمستدعين تبديل مرجع مشترك.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): يجعل العناصر، أو المجموعة كاملة، آمنة التسليم دون نسخ.
- [المكرّر](../المكرّر/): طريقة لإعطاء وصول الاجتياز دون كشف بنية المجموعة أو محتوياتها للتغيير.
- [صنف البيانات](../صنف-البيانات/): الأصناف التي تكشف مجموعاتها عبر دوال قراءة وتعيين بسيطة شكل شائع لهذه الرائحة.
- [إخفاء المفوَّض](../إخفاء-المفوَّض/): حركة ذات صلة حين يمد العملاء أيديهم عبر المالك إلى عناصر المجموعة ليؤدوا عملًا ينبغي أن يؤديه المالك.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يغطي الفصل 7 تغليف المجموعة، بما فيه الاختيار بين النسخ ووكلاء القراءة فقط. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Encapsulate Collection»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/encapsulateCollection.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. المدخل الأصلي، بأمثلة Java.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 50، «Make defensive copies when needed».
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. التجميعات (Aggregates)، التي تتحكم جذورها في كل التغييرات على الكائنات داخلها.
- دليل TypeScript، «Object Types»، بما فيه `ReadonlyArray` والخصائص للقراءة فقط. <https://www.typescriptlang.org/docs/handbook/2/objects.html>
- MDN Web Docs، «Object.freeze()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- MDN Web Docs، «Array.prototype.toSorted()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted>
