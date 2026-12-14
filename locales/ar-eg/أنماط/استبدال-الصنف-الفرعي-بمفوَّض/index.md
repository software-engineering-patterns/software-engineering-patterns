---
title: استبدال الصنف الفرعي بمفوَّض
slug: استبدال-الصنف-الفرعي-بمفوَّض
category: refactorings
kind: refactoring
summary: انقل سلوك صنف فرعي إلى كائن مفوَّض منفصل يحمله الصنف الأعلى السابق، حتى يمكن أن يتغير التنويع وقت التشغيل ويتركّب مع تنويعات أخرى.
aliases:
  - استبدال الصنف الفرعي بمفوَّض
  - Replace Subclass with Delegate
tags:
  - refactoring
  - inheritance
  - composition
  - delegation
related:
  - استبدال-الصنف-الأعلى-بمفوَّض
  - التركيب-بدلًا-من-الوراثة
  - التفويض
  - استبدال-رمز-النوع-بأصناف-فرعية
  - استبدال-المُنشئ-بدالة-مصنع
  - نقل-دالة
  - الاستراتيجية
  - الحالة
---
# استبدال الصنف الفرعي بمفوَّض

## ملخص

يأخذ استبدال الصنف الفرعي بمفوَّض السلوك الذي يضيفه صنف فرعي أو يعيد تعريفه وينقله إلى كائن منفصل، المفوَّض، يحمله الصنف الأعلى في حقل. والنسخ التي كانت تُنشأ من الصنف الفرعي تُنشأ الآن من الصنف الأعلى مع مفوَّض مرفق. ويتوقف التنويع عن كونه حقيقة ثابتة عن صنف الكائن ويصبح جزءًا تستطيع تبديله، أو إضافته، أو تركيبه. وأضافه Martin Fowler في الطبعة الثانية من *Refactoring* (2018)؛ وهو النظير من جهة الصنف الفرعي لـ[استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/).

## الدافع

الاشتقاق أكثر الطرق مباشرة لقول «هذه الكائنات تتصرف مثل تلك، باستثناء هذا». سريع الكتابة وسهل القراءة. وله أيضًا ثلاثة قيود تظهر مع نمو النظام:

- **تحصل على محور واحد فقط.** لا يستطيع صنف أن يتنوع إلا بشيء واحد عبر الوراثة. وإن تنوعت الطلبات حسب سرعة التسليم وأيضًا حسب كونها هدية، تعطيك الأصناف الفرعية `ExpressOrder`، و`GiftOrder`، ثم `ExpressGiftOrder`. وكل محور جديد يضاعف الأصناف.
- **لا يستطيع كائن تغيير صنفه.** إن رقّى عميل طلبًا عاديًا إلى سريع بعد تقديمه، فلا يستطيع كائن الطلب أن يصبح `ExpressOrder`. ستضطر إلى بناء كائن جديد وإعادة توجيه كل ما كان يشير إلى القديم.
- **الاقتران محكم.** يرى الصنف الفرعي الأجزاء الداخلية المحمية لأبيه ويتأثر بكل تغيير فيها. وهذه [مشكلة الصنف الأساسي الهش](https://en.wikipedia.org/wiki/Fragile_base_class).

يعالج [التفويض](../التفويض/) الثلاثة كلها. يحمل الكائن المضيف إشارة إلى مفوَّض ويحوّل إليه السلوك المتغير. ويمكن استبدال المفوَّضين وقت التشغيل، ويستطيع مضيف حمل عدة مفوَّضين لعدة محاور، والواجهة بين المضيف والمفوَّض صريحة. وهذا الشكل العملي لنصيحة عصابة الأربعة «فضّل تركيب الكائنات على وراثة الأصناف»، التي يناقشها [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/).

موقف Fowler متوازن، ويستحق التكرار: لا يقول إن الوراثة خاطئة. كثيرًا ما يبدأ بصنف فرعي لأنه بسيط، ويستخدم عملية إعادة الهيكلة هذه حين يبدأ أحد القيود أعلاه بالإيلام. ومعرفة أن الحركة موجودة وآلية هي ما يجعل البدء بالوراثة آمنًا.

**كيف يختلف هذا عن استبدال الصنف الأعلى بمفوَّض.** هنا *الصنف الفرعي* الجزء الذي تزيله: يبقى الأب ويكسب مفوَّضًا يحمل السلوك المتنوع. وفي [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/) *الصنف الأعلى* الجزء الذي تزيله: يتوقف الابن عن الوراثة ويحمل بدلًا من ذلك نسخة من الأب السابق. استخدم هذا حين تكون الوراثة علاقة «نوع من» جيدة لكنها جامدة أكثر مما ينبغي؛ واستخدم الآخر حين لم تكن الوراثة علاقة «هو» حقيقية في المقام الأول.

## الخطوات

تتبع هذه الخطوات الطبعة الثانية لـFowler. اختبر بعد كل خطوة تغيّر السلوك.

1. **غلّف الإنشاء.** إن كان هناك مستدعون كثيرون لمُنشئ الصنف الفرعي، فطبّق [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/)، حتى يحدث تقرير أي نوع يُبنى في مكان واحد.
2. **أنشئ صنف مفوَّض فارغًا.** يأخذ مُنشئه البيانات الخاصة بالصنف الفرعي، وعادةً، إشارة عكسية إلى المضيف (الصنف الأعلى السابق).
3. **أضف حقلًا إلى الصنف الأعلى** لحمل المفوَّض. وهو اختياري في البداية: الغياب يعني «السلوك العادي».
4. **اجعل إنشاء الصنف الفرعي يهيئ المفوَّض.** في المصنع (أو مُنشئ الصنف الفرعي)، أنشئ المفوَّض وخزّنه في الحقل الجديد.
5. **اختر طريقة من الصنف الفرعي وطبّق [نقل دالة](../نقل-دالة/) إلى المفوَّض.** اترك طريقة الصنف الفرعي مكانها، تحوّل إلى المفوَّض، حتى لا ينكسر شيء بعد.
6. **انقل البيانات التي تحتاجها الطريقة أو أشر إليها.** البيانات الخاصة بالصنف الفرعي فقط تنتقل إلى المفوَّض. والبيانات التي تنتمي إلى المضيف يُوصل إليها عبر الإشارة العكسية.
7. **انقل التحويل.** إن استخدم مستدعون خارج الصنف الطريقة، فضع التوزيع في طريقة الصنف الأعلى، محروسًا بفحص للمفوَّض: إن وُجد مفوَّض، فاسأله؛ وإلا فشغّل السلوك العادي. وأزل نسخة الصنف الفرعي.
8. **اختبر، وكرر الخطوات من 5 إلى 7** حتى لا يحمل الصنف الفرعي شيئًا.
9. **استبدل بإنشاء الصنف الفرعي** إنشاء الصنف الأعلى مع مفوَّض، ثم احذف الصنف الفرعي.

إن تكاثرت فحوص الحراسة في الخطوة 7، فمتابعة شائعة إعطاء كل مضيف مفوَّضًا، بما فيه مفوَّض «عادي»، وتحويل المفوَّضين إلى تسلسل هرمي صغير خاص بهم. وهذا يزيل فحوص `if (this.delegate)` بـ[استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/). ويُظهر Fowler هذا التنويع أيضًا. ولاحظ ما بنيته عند تلك النقطة: عادت الوراثة، لكن على نوع مفوَّض صغير ومركّز بدلًا من صنف المجال الرئيسي.

## مثال

ينمذج متجر إلكتروني الطلبات السريعة صنفًا فرعيًا.

```typescript
interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class Order {
  constructor(
    readonly id: string,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  shippingCents(): number {
    return this.subtotalCents() >= 5_000 ? 0 : 599;
  }

  estimatedDelivery(): Date {
    return new Date(this.placedAt.getTime() + 5 * DAY_MS);
  }
}

export class ExpressOrder extends Order {
  constructor(id: string, lines: readonly OrderLine[], placedAt: Date, readonly cutoffHourUtc = 14) {
    super(id, lines, placedAt);
  }

  override shippingCents(): number {
    return super.shippingCents() + 1_500;
  }

  override estimatedDelivery(): Date {
    const days = this.placedAt.getUTCHours() < this.cutoffHourUtc ? 1 : 2;
    return new Date(this.placedAt.getTime() + days * DAY_MS);
  }
}

const order = new ExpressOrder("ORD-77", [{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 }], new Date("2026-04-02T09:30:00Z"));
```

يريد فريق المنتج الآن أمرين. ينبغي أن يستطيع العملاء الترقية إلى السريع من صفحة الطلب بعد الدفع. وينبغي أن يكون تغليف الهدايا متاحًا على أي طلب، سريعًا أو لا. الأول مستحيل مع صنف فرعي؛ والثاني سيحتاج `ExpressGiftOrder`.

**الخطوات من 1 إلى 4: مصنع، وصنف مفوَّض، وحقل.**

```typescript
export class ExpressDelivery {
  constructor(
    private readonly host: Order,
    readonly cutoffHourUtc = 14,
  ) {}
}

export function createOrder(id: string, lines: readonly OrderLine[], placedAt: Date, express = false): Order {
  const order = new Order(id, lines, placedAt);
  if (express) order.upgradeToExpress();
  return order;
}
```

**الخطوات من 5 إلى 9: انقل السلوك إلى المفوَّض.** كانت `shippingCents` في الصنف الفرعي تستدعي `super`؛ وفي المفوَّض تتلقى المبلغ العادي معاملًا بدلًا من ذلك، ما يمنع المفوَّض من مد يده عائدًا إلى المضيف لشيء يستطيع المضيف تمريره ببساطة. وتحتاج `estimatedDelivery` قيمة `placedAt` للطلب، التي تبقى على المضيف وتُقرأ عبر الإشارة العكسية.

```typescript
export class ExpressDelivery {
  static readonly SURCHARGE_CENTS = 1_500;

  constructor(
    private readonly host: Order,
    readonly cutoffHourUtc = 14,
  ) {}

  extendShipping(standardCents: number): number {
    return standardCents + ExpressDelivery.SURCHARGE_CENTS;
  }

  estimatedDelivery(): Date {
    const placed = this.host.placedAt;
    const days = placed.getUTCHours() < this.cutoffHourUtc ? 1 : 2;
    return new Date(placed.getTime() + days * DAY_MS);
  }
}

export class Order {
  #express: ExpressDelivery | undefined;
  giftMessage: string | undefined;

  constructor(
    readonly id: string,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  get isExpress(): boolean {
    return this.#express !== undefined;
  }

  upgradeToExpress(cutoffHourUtc = 14): void {
    this.#express = new ExpressDelivery(this, cutoffHourUtc);
  }

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  shippingCents(): number {
    const standard = this.subtotalCents() >= 5_000 ? 0 : 599;
    const shipping = this.#express ? this.#express.extendShipping(standard) : standard;
    return shipping + (this.giftMessage ? 350 : 0);
  }

  estimatedDelivery(): Date {
    return this.#express?.estimatedDelivery() ?? new Date(this.placedAt.getTime() + 5 * DAY_MS);
  }
}
```

ذهب `ExpressOrder`. ويغطي الاستخدام الآن المتطلبين الجديدين كليهما دون أي أصناف جديدة:

```typescript
const order = createOrder("ORD-77", [{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 }], new Date("2026-04-02T09:30:00Z"));
console.log(order.shippingCents(), order.estimatedDelivery().toISOString()); // 599, five days out

order.upgradeToExpress(); // customer clicks "Upgrade" after checkout
order.giftMessage = "Happy birthday, Sam!";
console.log(order.isExpress, order.shippingCents(), order.estimatedDelivery().toISOString()); // true, 2449, next day
```

أُضيف خيار الهدية بيانات عادية على `Order` هنا لأنه صغير. وإن نمت له قواعده الخاصة (مخزون التغليف، وقسيمة تعبئة منفصلة، وقيود التسليم) فيمكن أن يصبح مفوَّضًا ثانيًا. يحصل كل محور على مفوَّضه الخاص ويتركّبون، بدلًا من مضاعفة الأصناف الفرعية.

لاحظ الكلفة أيضًا. يحتوي `Order` الآن منطق توزيع (`this.#express ? ... : ...`) لم تحتجه نسخة الصنف الفرعي؛ فقد قامت الوراثة بذلك التوزيع مجانًا. وعلى القراء النظر في صنفين ليروا كيف يتصرف طلب سريع، وهذا كان صحيحًا من قبل أيضًا، لكن الرابط الآن حقل بدلًا من `extends`. وتلك المفاضلات التي تقبلها مقابل المرونة.

## متى تستخدمه

- **حين يحتاج كائن تغيير تنويعه خلال حياته.** الترقيات، والتخفيضات، والترقيات الوظيفية، وتغييرات الحالة: يمكن تبديل مفوَّض؛ ولا يمكن تبديل صنف.
- **حين تتنوع الكائنات على أكثر من محور.** مفوَّض واحد لكل محور يتجنب انفجارًا تركيبيًا في الأصناف الفرعية.
- **حين يعتمد الصنف الفرعي كثيرًا على الأجزاء الداخلية لأبيه.** نقل السلوك إلى مفوَّض يفرض واجهة صريحة بين الاثنين ويقلل كسر الصنف الأساسي الهش.
- **حين يحتاج الصنف خانة وراثته الوحيدة لشيء آخر.** مثل صنف أساسي لإطار عمل، أو محور تنويع مختلف أهم.
- **حين تريد اختبار السلوك المتنوع بمعزل.** يمكن إنشاء مفوَّض واختباره مع بديل مضيف بسيط.

## متى لا تستخدمه

- **حين يكون التنويع ثابتًا عند الإنشاء ويوجد محور واحد فقط.** الصنف الفرعي أبسط، والوراثة تعالج التوزيع نيابة عنك. لا تدفع كلفة التفويض مقدمًا.
- **حين يحمل الصنف الفرعي القليل جدًا.** إن كان الصنف الفرعي يختلف فقط بثابت، فـ[إزالة الصنف الفرعي](../إزالة-الصنف-الفرعي/) خطوة أصغر من بناء مفوَّض.
- **حين لا تكون علاقة الصنف الفرعي «نوع من» إطلاقًا.** إن كان الابن قد وسّع الأب فقط لاستعارة كوده، فالأب هو المشكلة؛ استخدم [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/).
- **حين سيحتاج المفوَّض تقريبًا كل شيء من المضيف.** المفوَّض الذي يستدعي مضيفه عائدًا لكل حقل هو [حسد الميزات](../حسد-الميزات/) في شكل جديد. أعد التفكير في التقسيم.
- **حين يعتمد كود حساس للأداء على الاستدعاءات أحادية الشكل.** نادر في كود تطبيقات TypeScript، لكن قفزة إضافية لكل استدعاء في حلقة ضيقة قد تهم. قِس أولًا.

## إعادة الهيكلة العكسية

لا تسرد الطبعة الثانية من *Refactoring* عكسًا مباشرًا. للعودة، انقل طرق المفوَّض إلى صنف فرعي جديد بخطوات [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/)، مستخدمًا وجود المفوَّض رمزَ نوع. وكان Replace Delegation with Inheritance في الطبعة الأولى يعالج العلاقة من جهة الصنف الأعلى وأُسقط في الطبعة الثانية.

## أنماط ذات صلة

- [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/): الحركة المرآة، تزيل صنفًا أعلى غير مناسب بدلًا من صنف فرعي جامد.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): مبدأ التصميم الذي تضعه عملية إعادة الهيكلة هذه موضع التطبيق.
- [التفويض](../التفويض/): الآلية الأساسية لتحويل العمل إلى كائن محمول.
- [الاستراتيجية](../الاستراتيجية/): كثيرًا ما يصبح المفوَّض استراتيجية، خاصة حالما يوجد مفوَّض «عادي» أيضًا.
- [الحالة](../الحالة/): حين يتغير المفوَّض مع انتقال الكائن عبر دورة حياة، فهو نمط الحالة.
- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): يصل تنويعه غير المباشر إلى شكل مشابه بدءًا من حقل نوع.
- [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/): الخطوة الأولى، تمركز الإنشاء.
- [نقل دالة](../نقل-دالة/): الحركة المستخدمة مرارًا لحمل الطرق إلى المفوَّض.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 12، «Dealing with Inheritance»، استبدال الصنف الفرعي بمفوَّض. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Subclass with Delegate»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/replaceSubclassWithDelegate.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. مبدأ «favor object composition over class inheritance»، ونمطا State وStrategy.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. يشرح البند «Favor composition over inheritance» التحويل وهشاشة الاشتقاق.
- Leonid Mikhajlov وEmil Sekerinski، «A Study of the Fragile Base Class Problem»، *ECOOP'98: Object-Oriented Programming*، Lecture Notes in Computer Science، المجلد 1445، Springer، 1998.
- Henry Lieberman، «Using Prototypical Objects to Implement Shared Behavior in Object-Oriented Systems»، *OOPSLA '86 Proceedings*، ACM، 1986. عرض مبكر للتفويض بديلًا لوراثة الأصناف.
- Wikipedia، «Composition over inheritance». <https://en.wikipedia.org/wiki/Composition_over_inheritance>
- Wikipedia، «Delegation (object-oriented programming)». <https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)>
