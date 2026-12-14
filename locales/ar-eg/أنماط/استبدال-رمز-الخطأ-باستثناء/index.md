---
title: استبدال رمز الخطأ باستثناء
slug: استبدال-رمز-الخطأ-باستثناء
category: refactorings
kind: refactoring
summary: توقف عن الإشارة إلى الفشل بقيم معادة خاصة مثل -1، أو null، أو رمز حالة، وارمِ استثناءً لا يستطيع المستدعي تجاهله بصمت.
aliases:
  - استبدال رمز الخطأ باستثناء
  - استبدال رمز الإرجاع باستثناء
  - Replace Error Code with Exception
  - Replace Return Code with Exception
tags:
  - refactoring
  - error-handling
  - exceptions
  - api-design
related:
  - نوع-النتيجة
  - الاستثناءات-كتحكم-في-التدفق
  - إخفاء-الأخطاء
  - الفشل-السريع
  - إدخال-حالة-خاصة
  - فصل-الاستعلام-عن-المعدِّل
  - إدخال-تأكيد
---
# استبدال رمز الخطأ باستثناء

## ملخص

يغيّر استبدال رمز الخطأ باستثناء دالة تبلّغ عن الفشل عبر قيمتها المعادة (`-1`، أو `false`، أو `null`، أو حالة رقمية) حتى ترمي [استثناءً](https://en.wikipedia.org/wiki/Exception_handling) بدلًا من ذلك. وتعني القيمة المعادة العادية حينها النجاح فقط، وينتقل الفشل عبر قناة منفصلة لا يستطيع المستدعون تجاهلها بالخطأ. وصنّف Martin Fowler الحركة في الطبعة الأولى من *Refactoring* (1999)، وما زالت في كتالوج إعادة الهيكلة على الإنترنت. وتنتمي إلى عائلة من الخيارات حول كيفية تبليغ الكود عن الفشل، وهي الخيار الصحيح فقط حين يكون الفشل غير معتاد للمستدعي؛ وتغطي هذه الصفحة أيضًا متى تسلك الاتجاه الآخر.

## الدافع

تأتي [رموز الإرجاع](https://en.wikipedia.org/wiki/Return_code) من لغات بلا استثناءات. في C، تعيد دالة `-1` وتضبط `errno`، ويُتوقع من كل مستدعٍ أن يفحص. والمشكلة في كلمة «يُتوقع». لا شيء يفرض الفحص، وعمليًا يتخطاه مستدعون كثيرون، خاصة المكتوبين على عجل، والذين على بعد ثلاث طبقات، والذين في مسارات كود لا يختبرها أحد.

تسبب رموز الأخطاء عدة مشكلات متمايزة:

- **سهلة التجاهل.** المستدعي الذي ينسى المقارنة بـ`-1` يستمر بقيمة زائفة. ويظهر الفشل لاحقًا، في مكان آخر، بعرض مضلل. وهذا عكس [الفشل السريع](../الفشل-السريع/)، وكثيرًا ما يتحول إلى [إخفاء الأخطاء](../إخفاء-الأخطاء/).
- **تحمّل القيمة المعادة فوق طاقتها.** حين تعني `-1` «غير موجود» ويعني أي رقم آخر «الفهرس»، يخلط نوع الإرجاع معنيين. وهذه [مشكلة شبه المسند](https://en.wikipedia.org/wiki/Semipredicate_problem): ماذا يحدث حين تصادف نتيجة مشروعة أن تساوي قيمة الخطأ؟
- **يجب تمريرها للأعلى يدويًا.** إن كان الكود الذي يستطيع معالجة الفشل على بعد ثلاثة استدعاءات من الكود الذي يكتشفه، فكل دالة بينهما تحتاج سطر `if (result < 0) return result;`. وتلك السباكة تزاحم المنطق الحقيقي.
- **تحمل معلومات قليلة.** `-2` تخبرك أن شيئًا فشل لكن لا تخبرك أي طلب، أو أي منتج، أو كم وحدة كانت ناقصة.

الاستثناء يصلح هذه. لا يمكن تجاهله بالخطأ: إن لم يلتقطه أحد، تتوقف العملية ويُبلّغ عن الفشل. ويتخطى الطبقات الوسيطة تلقائيًا. ويحمل نوعًا يستطيع المعالج التفرع عليه، ورسالة، وحقولًا منظمة، وتتبع مكدس. ونوع إرجاع الدالة يصف الآن حالة النجاح فقط.

تحفّظ Fowler نفسه جوهر استخدام عملية إعادة الهيكلة هذه جيدًا: ينبغي استخدام الاستثناءات للسلوك الاستثنائي، للإخفاقات التي لا يتوقعها المستدعي المباشر جزءًا من التدفق العادي. وإن كان الفشل روتينيًا، جزءًا من العمل اليومي (بحث لا يجد شيئًا، أو تحقق يرفض مدخل مستخدم، أو رمز قسيمة غير موجود)، فالاستثناء الأداة الخاطئة. واستخدام الاستثناءات للنتائج العادية هو النمط المضاد [الاستثناءات كتحكم في التدفق](../الاستثناءات-كتحكم-في-التدفق/)، وفي تلك الحالة توجهك الطبعة الثانية من *Refactoring* إلى Replace Exception with Precheck (استبدال الاستثناء بفحص مسبق)، بترك المستدعي يختبر الشرط أولًا. وفي TypeScript، [نوع النتيجة](../نوع-النتيجة/) الصريح خيار قوي آخر للإخفاقات المتوقعة. والاختيار بين هذه القرار الحقيقي؛ والخطوات سهلة.

## الخطوات

1. **قرر هل الفشل استثنائي.** اسأل هل يتوقع مستدعٍ نموذجي هذه النتيجة جزءًا من العمل العادي. إن كان نعم، فتوقف وفكّر في [نوع النتيجة](../نوع-النتيجة/) أو فحص مسبق بدلًا من ذلك. وإن كان لا، فتابع.
2. **عرّف نوع الاستثناء.** أنشئ صنفًا فرعيًا من `Error` مسمى باسم الفشل (`InsufficientStockError`، لا `InventoryError2`)، بحقول للبيانات التي يحتاجها معالج أو سجل. وقرر هل تغطيه أنواع أخطاء موجودة أصلًا.
3. **جد كل مستدعٍ وقرر كيف ينبغي أن يعالج كل واحد الفشل.** المستدعون الذين يفحصون الرمز ويتعافون يحصلون على `try/catch` حول الاستدعاء. والمستدعون الذين يمررون الرمز فقط يستطيعون عادةً ببساطة التوقف عن الفحص. والمستدعون الذين تجاهلوا الرمز لا يحصلون على شيء، وهذا كثيرًا إصلاح علة ينبغي أن تذكره في رسالة الإيداع.
4. **إن كثر المستدعون، فرحّل على مراحل.** نهج Fowler إنشاء دالة جديدة ترمي، منفذة بدلالة القديمة أو العكس، ونقل المستدعين واحدًا تلو الآخر، وحذف الدالة القديمة حين لا يبقى لها مستدعون. وشغّل الاختبارات بعد كل مستدعٍ.
5. **غيّر الدالة لترمي** في المكان الذي كانت تعيد فيه الرمز، وغيّر نوع إرجاعها حتى لا يتضمن قيمة الخطأ بعد الآن.
6. **أزل فحوص رموز الأخطاء** وكود التمرير المتكرر في الطبقات الوسيطة.
7. **ترجم واختبر،** بما في ذلك اختبارات تؤكد أن الاستثناء يُرمى بالنوع والبيانات الصحيحة.

## مثال

تحجز خدمة مستودع مخزونًا لبند طلب. استخدم الكاتب الأصلي رموز الأخطاء، ويُظهر المستدعون الكلفة.

```typescript
const ERR_UNKNOWN_SKU = -1;
const ERR_INSUFFICIENT_STOCK = -2;
const ERR_WAREHOUSE_LOCKED = -3;

class Inventory {
  private readonly onHand = new Map<string, number>();
  private locked = false;

  constructor(initial: Record<string, number>) {
    for (const [sku, qty] of Object.entries(initial)) this.onHand.set(sku, qty);
  }

  lockForStocktake(): void {
    this.locked = true;
  }

  /** Returns the remaining quantity, or a negative error code. */
  reserve(sku: string, quantity: number): number {
    if (this.locked) return ERR_WAREHOUSE_LOCKED;
    const available = this.onHand.get(sku);
    if (available === undefined) return ERR_UNKNOWN_SKU;
    if (available < quantity) return ERR_INSUFFICIENT_STOCK;
    this.onHand.set(sku, available - quantity);
    return available - quantity;
  }
}

interface OrderLine {
  sku: string;
  quantity: number;
}

function reserveOrder(inventory: Inventory, lines: OrderLine[]): number {
  for (const line of lines) {
    const result = inventory.reserve(line.sku, line.quantity);
    if (result < 0) return result; // propagate
  }
  return 0;
}

function placeOrder(inventory: Inventory, lines: OrderLine[]): string {
  const result = reserveOrder(inventory, lines);
  if (result === ERR_INSUFFICIENT_STOCK) return "Some items are out of stock.";
  if (result === ERR_WAREHOUSE_LOCKED) return "Ordering is paused, try again shortly.";
  return "Order placed.";
}
```

هناك ثلاث علل وروائح مختبئة هنا. نسي `placeOrder` الرمز `ERR_UNKNOWN_SKU`، فيبلّغ طلب يحتوي منتجًا غير موجود «Order placed.». و`reserveOrder` موجودة جزئيًا لتمرير الرموز. وحين ينفد المخزون، لا يستطيع أحد معرفة أي SKU (وحدة حفظ المخزون، stock keeping unit) سبّبه أو كم وحدة كانت متاحة، فيحصل العميل على رسالة مبهمة. وهناك أيضًا مشكلة رابعة أدق لا تحلها عملية إعادة الهيكلة هذه وحدها: تبقى البنود السابقة محجوزة حين يفشل بند لاحق. تجعل الاستثناءات معالجة ذلك في مكان واحد أسهل، كما سترى.

هل نقص المخزون استثنائي؟ في هذا العمل، تفحص الواجهة التوافر قبل إظهار زر الدفع، فبحلول وقت عمل `reserve` يعني النقص سباقًا مع مشترٍ آخر أو مشكلة بيانات. وهو نادر ولا يستطيع المستدعي المباشر فعل الكثير حياله. والـSKU غير المعروف خطأ برمجة أو بيانات. والمستودع المقفل حالة تشغيلية. والثلاثة كلها مؤهلة.

**الخطوة 1: عرّف أنواع الاستثناءات،** حاملة البيانات التي يحتاجها معالج.

```typescript
export class ReservationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class UnknownSkuError extends ReservationError {
  constructor(readonly sku: string) {
    super(`Unknown SKU ${sku}`);
  }
}

export class InsufficientStockError extends ReservationError {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Only ${available} of ${sku} available, ${requested} requested`);
  }
}

export class WarehouseLockedError extends ReservationError {
  constructor() {
    super("Warehouse is locked for stocktake");
  }
}
```

صنف أساسي مشترك يتيح لمستدعٍ التقاط العائلة كلها بفحص `instanceof` واحد، بينما تظل المعالجات المحددة قادرة على التمييز بين الحالات. وضبط `name` من `new.target` يعطي مخرجات سجل مقروءة لكل صنف فرعي.

**الخطوة 2: ارمِ بدلًا من إعادة الرموز.** يعني نوع الإرجاع الآن شيئًا واحدًا: الكمية المتبقية.

```typescript
class Inventory {
  private readonly onHand = new Map<string, number>();
  private locked = false;

  constructor(initial: Record<string, number>) {
    for (const [sku, qty] of Object.entries(initial)) this.onHand.set(sku, qty);
  }

  lockForStocktake(): void {
    this.locked = true;
  }

  reserve(sku: string, quantity: number): number {
    if (this.locked) throw new WarehouseLockedError();
    const available = this.onHand.get(sku);
    if (available === undefined) throw new UnknownSkuError(sku);
    if (available < quantity) throw new InsufficientStockError(sku, quantity, available);
    this.onHand.set(sku, available - quantity);
    return available - quantity;
  }

  release(sku: string, quantity: number): void {
    this.onHand.set(sku, (this.onHand.get(sku) ?? 0) + quantity);
  }
}
```

**الخطوة 3: أزل التمرير وعالج الإخفاقات حيث تستطيع التصرف فيها.** لم تعد الدالة الوسيطة تمرر شيئًا. وتكسب التراجع الذي احتاجته دائمًا، لأن `catch` تعطيها مكانًا واحدًا للتراجع عن العمل الجزئي.

```typescript
function reserveOrder(inventory: Inventory, lines: readonly OrderLine[]): void {
  const reserved: OrderLine[] = [];
  try {
    for (const line of lines) {
      inventory.reserve(line.sku, line.quantity);
      reserved.push(line);
    }
  } catch (error) {
    for (const line of reserved) inventory.release(line.sku, line.quantity);
    throw error;
  }
}

function placeOrder(inventory: Inventory, lines: readonly OrderLine[]): string {
  try {
    reserveOrder(inventory, lines);
    return "Order placed.";
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      return `Sorry, only ${error.available} of ${error.sku} left.`;
    }
    if (error instanceof WarehouseLockedError) {
      return "Ordering is paused, try again shortly.";
    }
    throw error; // unknown SKU and anything unexpected go to the global handler
  }
}
```

والاستخدام:

```typescript
const inventory = new Inventory({ "MUG-01": 5, "TEA-07": 1 });

console.log(placeOrder(inventory, [{ sku: "MUG-01", quantity: 2 }, { sku: "TEA-07", quantity: 3 }]));
// "Sorry, only 1 of TEA-07 left."  (the two mugs were released)

console.log(placeOrder(inventory, [{ sku: "MUG-01", quantity: 2 }]));
// "Order placed."

placeOrder(inventory, [{ sku: "MUG-99", quantity: 1 }]);
// throws UnknownSkuError: Unknown SKU MUG-99, instead of silently succeeding
```

لاحظ `catch (error)`. تحت علم `strict` في TypeScript، يجعل `useUnknownInCatchVariables` نوع `error` هو `unknown`، فيجب أن تضيّقه بـ`instanceof` قبل قراءة الحقول. وهذه ميزة: تستطيع JavaScript رمي أي شيء، والمترجم يجبرك على الفحص. ولاحظ أيضًا `throw error` الأخيرة. التقاط كل استثناء وإعادة سلسلة نصية لطيفة سيعيد بالضبط الفشل الصامت الذي أزلته للتو.

حين تغلّف خطأً منخفض المستوى في خطأ مجال، مرّره سببًا (`new ReservationError("…", { cause: error })`). ويحتفظ خيار `cause` القياسي في `Error`، المتاح منذ ES2022، بالمكدس الأصلي لتصحيح الأخطاء.

## متى تستخدمه

- **حين ينسى المستدعون روتينيًا فحص الرمز.** إن وجدت ولو مستدعيًا واحدًا يتجاهل فشلًا، فالواجهة سهلة سوء الاستخدام أكثر مما ينبغي.
- **حين يكون الفشل نادرًا ولا يستطيع المستدعي المباشر إصلاحه.** ملف إعدادات مفقود، أو سجل تالف، أو اتصال مفقود، أو ثابت منتهك: ينبغي أن توقف هذه العملية وتصل إلى معالج يستطيع التسجيل، أو إعادة المحاولة، أو التبليغ.
- **حين لا تفعل عدة طبقات شيئًا سوى تمرير الرمز.** تتخطى الاستثناءات تلك الطبقات وتحذف الكود المتكرر.
- **حين تتصادم قيمة الخطأ مع نتائج صالحة.** إن كانت `-1`، أو `0`، أو `null` يمكن أن تكون أيضًا إجابة مشروعة، فنوع الإرجاع ملتبس.
- **حين يحتاج المعالج تفاصيل.** يحمل كائن الاستثناء حقولًا ذات أنواع وتتبع مكدس؛ والعدد الصحيح لا يفعل.

## متى لا تستخدمه

- **حين يكون الفشل نتيجة عادية متوقعة.** «لا مستخدم بذلك البريد»، و«انتهت صلاحية القسيمة»، و«حقل النموذج غير صالح» نتائج عمل، لا استثناءات. أعدها صراحة بـ[نوع النتيجة](../نوع-النتيجة/)، أو اتحاد مثل `{ ok: true; value } | { ok: false; reason }`، أو `undefined` يتتبعه نظام الأنواع. ورميها هو [الاستثناءات كتحكم في التدفق](../الاستثناءات-كتحكم-في-التدفق/).
- **حين يستطيع المستدعي الفحص أولًا بكلفة رخيصة.** إن كانت `inventory.has(sku)` تجيب عن السؤال، فترك المستدعين يختبرون قبل الاستدعاء (Replace Exception with Precheck لـFowler) أبسط من الرمي والالتقاط.
- **حين يجب أن يعالج كل مستدعٍ الفشل وينبغي أن يفرض المترجم ذلك.** ليس لـTypeScript استثناءات مفحوصة: توقيع الدالة لا يصرّح بما ترميه. وإن كان نسيان معالجة فشل علة خطيرة، فنوع Result يجعله جزءًا من التوقيع، وهذا ما لا يستطيعه الاستثناء.
- **على مسار ساخن تتكرر فيه الإخفاقات.** إنشاء `Error` يلتقط تتبع مكدس، وهذا يكلّف أكثر بكثير من إعادة قيمة. ولمحلل يرفض معظم مدخلاته، الرموز أو النتائج أفضل.
- **عبر حدود العمليات أو اللغات.** لا تستطيع واجهة HTTP، أو طابور رسائل، أو أداة سطر أوامر الرمي إلى مستدعيها. ورموز الحالة ورموز الخروج العقد الصحيح هناك؛ ترجم الاستثناءات إلى رموز عند الحد، وأعدها مجددًا على الجانب الآخر.
- **حين توجد قيمة افتراضية معقولة.** إن كانت «لا خصم» أو «عميل ضيف» إجابة جيدة تمامًا، فأعد قيمة حالة خاصة بدلًا من الفشل. انظر [إدخال حالة خاصة](../إدخال-حالة-خاصة/).

## إعادة الهيكلة العكسية

ليس في الطبعة الأولى من *Refactoring* عكس بهذا الاسم، لكن التحرك في الاتجاه الآخر شائع في قواعد كود TypeScript اليوم. حين تكتشف أن استثناءً مرميًا نتيجة روتينية فعلًا يلتقطها المستدعون دائمًا، فاستبدل بالاستثناء [نوع نتيجة](../نوع-النتيجة/) معادًا، أو فحصًا مسبقًا يشغّله المستدعي أولًا. والاختبار نفسه في الاتجاهين: كم يفاجئ هذا الفشل الكود الذي يستدعي الدالة؟

## أنماط ذات صلة

- [نوع النتيجة](../نوع-النتيجة/): البديل الرئيسي، يجعل الفشل قيمة إرجاع صريحة ذات نوع؛ أفضل للإخفاقات المتوقعة.
- [الاستثناءات كتحكم في التدفق](../الاستثناءات-كتحكم-في-التدفق/): النمط المضاد الذي تنشئه إن طبّقت عملية إعادة الهيكلة هذه على النتائج العادية.
- [إخفاء الأخطاء](../إخفاء-الأخطاء/): ما تتحول إليه رموز الأخطاء المتجاهلة، وكتل `catch` الواسعة أكثر من اللازم.
- [الفشل السريع](../الفشل-السريع/): المبدأ الذي تدعمه الاستثناءات، التوقف عند أول علامة على حالة غير صالحة.
- [إدخال حالة خاصة](../إدخال-حالة-خاصة/): حين يكون لـ«الفشل» قيمة افتراضية معقولة، أعد كائنًا يمثلها بدلًا من الإشارة إلى خطأ.
- [فصل الاستعلام عن المعدِّل](../فصل-الاستعلام-عن-المعدِّل/): `reserve` التي تغيّر الحالة وتبلّغ عن رمز معًا تفعل شيئين؛ وفصلهما كثيرًا ما يوضح أي الإخفاقات استثنائية.
- [إدخال تأكيد](../إدخال-تأكيد/): للشروط التي لا ينبغي أن تحدث أبدًا في كود صحيح، يوثّق التأكيد الافتراض بشكل أكثر مباشرة من استثناء مجال.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. Replace Error Code with Exception الأصلي، إلى جانب Replace Exception with Test.
- Martin Fowler، «Replace Error Code with Exception»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/replaceErrorCodeWithException.html>
- Martin Fowler، «Replace Exception with Precheck»، كتالوج Refactoring، refactoring.com. الحركة المستخدمة حين لا يكون الفشل استثنائيًا. <https://refactoring.com/catalog/replaceExceptionWithPrecheck.html>
- Martin Fowler، «Replacing Throwing Exceptions with Notification in Validations»، martinfowler.com، 2014. لماذا لا ينبغي أن تكون إخفاقات التحقق استثناءات. <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. الفصل 10، «Exceptions»، بما فيه النصيحة باستخدام الاستثناءات للحالات الاستثنائية فقط.
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008. يحاجّ الفصل 7، «Error Handling»، بقلم Michael Feathers، لصالح الاستثناءات على رموز الإرجاع.
- Steve Klabnik وCarol Nichols، *The Rust Programming Language*، الفصل 9، «Error Handling». لغة تفصل الأخطاء القابلة للتعافي (`Result`) عن غير القابلة للتعافي (`panic!`)، وهذا نموذج مفيد لهذا القرار. <https://doc.rust-lang.org/book/ch09-00-error-handling.html>
- MDN Web Docs، «Error: cause». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause>
- توثيق TypeScript، «useUnknownInCatchVariables». <https://www.typescriptlang.org/tsconfig/#useUnknownInCatchVariables>
- Wikipedia، «Exception handling». <https://en.wikipedia.org/wiki/Exception_handling>
