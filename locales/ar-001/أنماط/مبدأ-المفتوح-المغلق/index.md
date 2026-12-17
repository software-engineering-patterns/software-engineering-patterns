---
title: مبدأ المفتوح المغلق
slug: مبدأ-المفتوح-المغلق
category: principles
kind: principle
summary: صمّم الوحدات بحيث تستطيع إضافة سلوك جديد بكتابة شيفرة جديدة، بدلًا من تحرير شيفرة تعمل أصلًا وتعتمد عليها شيفرة أخرى.
aliases:
  - مبدأ المفتوح المغلق
  - OCP
  - Open-Closed Principle
  - Open/Closed Principle
tags:
  - solid
  - extensibility
  - polymorphism
  - object-oriented-design
related:
  - التغيرات-المحمية
  - الاستراتيجية
  - الإضافة
  - استبدال-الشرط-بتعدد-الأشكال
  - التبديلات-المتكررة
  - مبدأ-استبدال-ليسكوف
  - مبدأ-عكس-التبعية
  - لن-تحتاج-إليه
---
# مبدأ المفتوح المغلق

## ملخص

يقول مبدأ المفتوح المغلق (OCP) إنه ينبغي أن تكون الوحدة البرمجية مفتوحة للتوسيع ومغلقة للتعديل. وحين تنمو المتطلبات في اتجاه متوقع، مثل طريقة دفع جديدة، أو نوع خصم جديد، أو صيغة تصدير جديدة، ينبغي أن تستطيع دعمها بإضافة قطعة شيفرة جديدة، دون إعادة فتح الوحدة التي تعمل أصلًا وإعادة اختبارها. والأداة التي تجعل هذا ممكنًا تجريد يوضع بالضبط حيث يُتوقع التغير.

## النص

قدّم برتراند ماير المبدأ في *Object-Oriented Software Construction* (1988): ينبغي أن تكون الوحدات مفتوحة ومغلقة معًا. والوحدة مفتوحة إن كنت ما زلت تستطيع توسيعها، مثلًا بإضافة حقول أو عمليات. وهي مغلقة إن كانت متاحة لوحدات أخرى لتستخدمها، بوصف مستقر محدد جيدًا.

وصياغة روبرت سي. مارتن، التي يقتبسها أغلب الناس اليوم، هي:

> ينبغي أن تكون الكيانات البرمجية (الأصناف، والوحدات، والدوال، وغيرها) مفتوحة للتوسيع، لكن مغلقة للتعديل.

وهو حرف «O» في SOLID.

## الأصل

كانت مشكلة ماير التوتر بين إعادة الاستخدام والتطور. فبمجرد نشر وحدة مكتبة وترجمة فرق أخرى مقابلها، يصبح تغييرها مكلفًا ومحفوفًا بالمخاطر: قد يحتاج كل عميل إلى إعادة ترجمة، أو إعادة اختبار، أو إصلاح. ومع ذلك تظل المتطلبات تنمو. وكانت إجابة ماير [وراثة](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) التطبيق: اترك الصنف المنشور دون لمس وأنشئ صنفًا فرعيًا يضيف ما تحتاجه. يبقى الأصل مغلقًا، ويبقى التسلسل مفتوحًا.

أعاد مارتن النظر في المبدأ في مقالة عام 1996 في *C++ Report*، «The Open-Closed Principle»، ثم في *Agile Software Development* (2002) و*Clean Architecture* (2017). وتنقل نسخته الآلية من وراثة التطبيق إلى الاعتماد على واجهات مجردة. تعتمد شيفرة العميل على تجريد؛ ويصل السلوك الجديد تطبيقاتٍ جديدة لذلك التجريد. وهذا «المبدأ متعدد الأشكال» هو الشكل الذي يستخدمه أغلب المهندسين الآن، ويعمل مع واجهات TypeScript وأنواع الدوال بالجودة نفسها التي يعمل بها مع الأصناف الأساسية المجردة.

صاغ كريغ لارمان لاحقًا فكرة وثيقة الصلة باسم [التغيرات المحمية](../التغيرات-المحمية/): حدد نقاط التغير أو عدم الاستقرار المتوقعة وغلّفها بواجهة مستقرة. ويقدّم مبدأ المفتوح المغلق تعبيرًا آخر في جوهره عن المبدأ نفسه.

## الشرح

مبدأ المفتوح المغلق بيان عن كلفة التغيير. لتحرير وحدة تعمل كلف تتجاوز التحرير نفسه: يجب أن تفهم الشيفرة الموجودة، وتتجنب كسر مستدعيها الآخرين، وتعيد تشغيل اختباراتها وربما إعادة كتابتها، وتعيد نشر كل ما يحزمها. فإن أضفت حالة جديدة إلى عبارة `switch` في دالة تسعير مركزية، فكل مستدعٍ لتلك الدالة صار يشغّل شيفرة متغيرة. وإن أضفت صنفًا جديدًا يطبّق واجهة موجودة، فلم يتغير أي شيء يعمل أصلًا إطلاقًا.

يتعلق المبدأ بالاتجاه. لا يمكن لأي وحدة أن تكون مغلقة ضد كل تغيير ممكن، ومارتن صريح في هذا: يجب أن يكون الإغلاق استراتيجيًا. تختار أنواع التغيير التي تريد امتصاصها بثمن رخيص، وتضع تجريدًا عند تلك النقطة، وتقبل أن أنواع التغيير الأخرى ستظل تتطلب التعديل. قد يكون محرك ضرائب مفتوحًا لولايات قضائية جديدة ومغلقًا ضدها، بينما يكون مفتوحًا تمامًا للتعديل حين يتغير مفهوم الفاتورة كله.

ثلاث أفكار تجعل المبدأ يعمل عمليًا:

- **تجريد عند نقطة التغير.** واجهة، أو نوع دالة، أو [اتحاد مميَّز](https://en.wikipedia.org/wiki/Tagged_union) مع سجل، أو جدول تهيئة. يعتمد العميل عليه، لا على المتغيرات الملموسة.
- **نقطة تركيب.** في مكان ما، كثيرًا ما يكون عند بدء تشغيل التطبيق، تُسجَّل المتغيرات الملموسة أو تُحقن. وهذا هو المكان الوحيد الذي يتغير حين تضيف متغيرًا، وينبغي أن يكون صغيرًا ومملًا.
- **قابلية الاستبدال.** يجب أن تحترم التطبيقات الجديدة عقد التجريد، وإلا فسيبدأ العميل بفحص أي متغير حصل عليه، وهذا يعيد فتحه للتعديل. ولهذا يعتمد المبدأ على [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/).

ثمة حد معروف، هو [مشكلة التعبير](https://en.wikipedia.org/wiki/Expression_problem). تجعل التصاميم كائنية التوجه إضافة أنواع جديدة (أصناف جديدة) سهلة وإضافة عمليات جديدة صعبة (يجب أن يتغير كل صنف). وتجعل التصاميم الوظيفية ذات الاتحادات الموسومة إضافة عمليات جديدة (دوال جديدة) سهلة وإضافة أنواع جديدة صعبة (يجب أن تتغير كل دالة). والمبدأ في أي من الأسلوبين يتعلق باختيار المحور الذي تتوقع التغيير على طوله.

## مثال

تطبّق صفحة دفع في متجر إلكتروني العروض الترويجية على سلة. تتفرع النسخة الأولى حسب نوع العرض.

```typescript
interface CartLine {
  sku: string;
  category: string;
  quantity: number;
  unitPriceCents: number;
}

interface Cart {
  customerId: string;
  lines: CartLine[];
  couponCodes: string[];
}

type Promotion =
  | { kind: "percent-off-cart"; percent: number }
  | { kind: "buy-x-get-y"; sku: string; buy: number; free: number }
  | { kind: "category-discount"; category: string; percent: number };

// Before: every new promotion type means editing this function.
export function discountCents(cart: Cart, promotions: Promotion[]): number {
  let total = 0;
  for (const promo of promotions) {
    switch (promo.kind) {
      case "percent-off-cart":
        total += Math.round(subtotal(cart.lines) * promo.percent / 100);
        break;
      case "buy-x-get-y": {
        const line = cart.lines.find((l) => l.sku === promo.sku);
        if (line) {
          const groups = Math.floor(line.quantity / (promo.buy + promo.free));
          total += groups * promo.free * line.unitPriceCents;
        }
        break;
      }
      case "category-discount":
        total += Math.round(
          subtotal(cart.lines.filter((l) => l.category === promo.category)) * promo.percent / 100,
        );
        break;
    }
  }
  return total;
}

function subtotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
}
```

يطلق التسويق فكرة عرض جديدة كل بضعة أسابيع. ويحرّر كلٌّ منها `discountCents`، ويميل `switch` نفسه إلى الظهور مجددًا في الشيفرة التي تصف العروض على الإيصال وفي الشيفرة التي تتحقق منها في شاشة الإدارة. هذه رائحة [التبديلات المتكررة](../التبديلات-المتكررة/)، ويجب أن تتغير كل نسخة بالتزامن.

تضع النسخة المعاد هيكلتها تجريدًا عند النقطة التي يُتوقع فيها التغير: قاعدة العرض.

```typescript
export interface PromotionRule {
  readonly id: string;
  describe(): string;
  discountCents(cart: Cart): number;
}

export class PercentOffCart implements PromotionRule {
  constructor(readonly id: string, private readonly percent: number) {}
  describe() { return `${this.percent}% off your order`; }
  discountCents(cart: Cart) { return Math.round(subtotal(cart.lines) * this.percent / 100); }
}

export class BuyXGetY implements PromotionRule {
  constructor(
    readonly id: string,
    private readonly sku: string,
    private readonly buy: number,
    private readonly free: number,
  ) {}
  describe() { return `Buy ${this.buy}, get ${this.free} free on ${this.sku}`; }
  discountCents(cart: Cart) {
    const line = cart.lines.find((l) => l.sku === this.sku);
    if (!line) return 0;
    const groups = Math.floor(line.quantity / (this.buy + this.free));
    return groups * this.free * line.unitPriceCents;
  }
}

// The checkout is closed: it knows only the PromotionRule contract.
export class PromotionEngine {
  constructor(private readonly rules: readonly PromotionRule[]) {}

  apply(cart: Cart): { totalDiscountCents: number; applied: string[] } {
    const applied: string[] = [];
    let totalDiscountCents = 0;
    for (const rule of this.rules) {
      const amount = rule.discountCents(cart);
      if (amount > 0) {
        totalDiscountCents += amount;
        applied.push(rule.describe());
      }
    }
    const cap = subtotal(cart.lines);
    return { totalDiscountCents: Math.min(totalDiscountCents, cap), applied };
  }
}
```

يريد التسويق الآن عرض ولاء: يحصل العملاء العائدون ذوو القسيمة على مبلغ ثابت مخصوم من الطلبات التي تتجاوز حدًا. فتضيف صنفًا وتسجّله. ولا يُلمس `PromotionEngine` ولا القواعد الموجودة.

```typescript
interface LoyaltyDirectory {
  isReturningCustomer(customerId: string): boolean;
}

export class LoyaltyCoupon implements PromotionRule {
  constructor(
    readonly id: string,
    private readonly code: string,
    private readonly minimumCents: number,
    private readonly amountOffCents: number,
    private readonly loyalty: LoyaltyDirectory,
  ) {}
  describe() { return `${this.amountOffCents / 100} USD off for returning customers`; }
  discountCents(cart: Cart) {
    const eligible =
      cart.couponCodes.includes(this.code) &&
      this.loyalty.isReturningCustomer(cart.customerId) &&
      subtotal(cart.lines) >= this.minimumCents;
    return eligible ? this.amountOffCents : 0;
  }
}

// Composition root: the one place that changes when a rule is added.
declare const loyalty: LoyaltyDirectory;

const engine = new PromotionEngine([
  new PercentOffCart("spring-10", 10),
  new BuyXGetY("socks-3for2", "SOCK-01", 2, 1),
  new LoyaltyCoupon("welcome-back", "THANKYOU", 50_00, 5_00, loyalty),
]);

const result = engine.apply({
  customerId: "c-42",
  couponCodes: ["THANKYOU"],
  lines: [
    { sku: "SOCK-01", category: "apparel", quantity: 3, unitPriceCents: 8_00 },
    { sku: "BOOT-07", category: "footwear", quantity: 1, unitPriceCents: 120_00 },
  ],
});
console.log(result.applied, result.totalDiscountCents);
```

يبقى شيئان مفتوحين للتعديل عن قصد. يتغير جذر التركيب كلما أضيفت قاعدة، وهذا لا بأس به لأنه لا يحوي منطقًا. وسياسة التكديس في المحرك (هنا، سقف عند المجموع الفرعي) ما زالت قرارًا واحدًا داخل المحرك: إن أراد التسويق لاحقًا «أفضل عرض منفرد يفوز»، فستعدّل المحرك. وهذا هو الإغلاق الاستراتيجي: أغلقت التصميم ضد أنواع قواعد جديدة، التغيير الذي تتوقعه أسبوعيًا، لا ضد سياسة تكديس جديدة، التي تتوقعها نادرًا.

## متى تستخدمه

- حين تصل متغيرات جديدة للمفهوم نفسه بانتظام: مزوّدو الدفع، وشركات الشحن، وصيغ الملفات، وقنوات الإشعار، وقواعد التسعير.
- حين تظهر سلسلة `switch` أو `if` نفسها على رمز نوع في عدة أماكن ويجب إبقاؤها متزامنة.
- حين تستخدم فرق أخرى الوحدة أو تُنشر مكتبةً، فيفرض تعديلها عليهم إعادة الاختبار أو إعادة النشر.
- حين تريد أن تضيف أطراف ثالثة أو فرق أخرى سلوكًا دون الوصول إلى شيفرتك المصدرية، كما في نظام [الإضافة](../الإضافة/).
- حين تكون وحدة أساسية حرجة وحسنة الاختبار، وتريد أن تحط الميزات الجديدة دون أي خطر على المسارات الموجودة.

## متى لا تستخدمه

- حين يكون لديك متغير واحد اليوم وتخمين غامض فقط عن غيره. ابنِ النسخة البسيطة؛ فـ[لن تحتاج إليه](../لن-تحتاج-إليه/) ينطبق.
- حين يكون التغير على محور «العمليات الجديدة» لا «الأنواع الجديدة»، مثل تقارير جديدة كثيرة على مجموعة ثابتة من أنواع الطلبات. فمجموعة مغلقة من الأنواع مع عبارات `switch` شاملة، يفحصها المترجم، قد تخدمك أفضل.
- حين تملك كل المستدعين وتستطيع تغييرهم ونشرهم معًا في إيداع واحد. فالتعديل رخيص هناك.
- حين سيكون للتجريد تطبيق واحد إلى الأبد، ولا يوجد إلا لإرضاء المبدأ.
- في بداية منتج، حين لا تعرف بعد أي بُعد سيتغير.

## تطبيق المبدأ

1. **اعثر على محور التغيير.** انظر إلى التاريخ الحديث. أي نوع من الطلبات يظل يصل؟ يقترح مارتن الانتظار حتى يحدث تغيير من نوع معيّن فعلًا مرة واحدة، ثم الحماية من تغييرات أخرى من ذلك النوع. وهذا يتسق مع [قاعدة الثلاثة](../قاعدة-الثلاثة/).
2. **سمِّ التجريد باسم مفهوم المجال**، مثل `PromotionRule` أو `ShippingCarrier` أو `ExportFormat`، لا باسم الآلية.
3. **انقل كل متغير إلى تطبيقه الخاص.** [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/) هي إعادة الهيكلة القياسية. وفي الشيفرة الوظيفية، كثيرًا ما يكفي ربط من المفاتيح إلى الدوال.
4. **أبقِ نقطة التركيب صغيرة.** سجّل المتغيرات في مكان واحد: قائمة في مُنشئ، أو حاوية حقن تبعيات، أو محمّل إضافات.
5. **اختبر العقد.** اكتب مجموعة اختبارات مشتركة يجب أن يجتازها كل تطبيق، حتى لا تستطيع المتغيرات الجديدة كسر افتراضات العميل.
6. **اختر بنية.** تبدّل [الاستراتيجية](../الاستراتيجية/) خوارزمية واحدة؛ ويضيف [المزخرف](../المزخرف/) طبقات من السلوك؛ وتثبّت [طريقة القالب](../طريقة-القالب/) هيكلًا وتفتح خطوات؛ ويتيح [المراقب](../المراقب/) لمستمعين جدد التفاعل دون تغيير الناشر.

## سوء التطبيق والحدود

- **نقاط توسيع تخمينية.** الواجهات والمصانع والسجلات المبنية لتغيرات لا تصل أبدًا [العمومية التخمينية](../العمومية-التخمينية/). تكلّف وقت القراءة وتجعل التغييرات البسيطة أصعب.
- **الإغلاق ضد الشيء الخطأ.** إن خمّنت المحور الخطأ للتغيير، فسيعترض التجريد طريقك وستعدّله على أي حال، والآن في أماكن أكثر.
- **الخوف من التحرير.** المبدأ ليس قاعدة ضد تعديل الشيفرة. فإصلاح الأخطاء، وإعادة الهيكلة، والتغييرات التي لم يُقصد التصميم أن يمتصها تعديلات، وهذا طبيعي. وإن أُخذ حرفيًا، فإن «لا تعدّل أبدًا» ينتج طبقات من الأصناف الفرعية يرقّع بعضها بعضًا.
- **النسخ الثقيلة بالوراثة.** تميل آلية ماير الأصلية، اشتقاق أصناف فرعية من التطبيق لتوسيعه، إلى إنتاج تسلسلات عميقة هشة. فضّل الواجهات والتركيب؛ انظر [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/).
- **التجريدات المسرّبة.** إن بدأ العميل يسأل `if (rule instanceof LoyaltyCoupon)`، فلم تعد الوحدة مغلقة. وهذا يعني عادةً انتهاكًا لـ[مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/) أو تجريدًا تنقصه عملية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُشحن المتغيرات الجديدة دون لمس الشيفرة المختبرة | طبقات تجريد ولاتوجيه إضافية |
| خطر تراجع أقل في الوحدات المركزية | يتطلب التنبؤ بمحور التغيير، والتنبؤات قد تخطئ |
| يمكّن الإضافات والمساهمات من فرق أخرى | يتوزع السلوك عبر أصناف صغيرة كثيرة |
| يزيل عبارات switch المكررة على النوع | قد تلمس إضافة عملية جديدة الآن كل تطبيق |
| المتغيرات سهلة الاختبار بمعزل | يضيف منطق التركيب والتسجيل تعقيده الخاص |

التوتر المحوري بين المرونة والبساطة. كل نقطة توسيع رهان على أن نوعًا معيّنًا من التغيير سيأتي. وحين يربح الرهان، تكون إضافة الميزات رخيصة وآمنة. وحين لا يربح، تكون قد دفعت ثمن لاتوجيه لا يستخدمه أحد. راهن بدليل: دع أول تغيير ملموس من نوع ما يريك أين ينتمي الدرز، ثم أغلق التصميم ضد ذلك النوع من التغيير فقط.

## أنماط ذات صلة

- [التغيرات المحمية](../التغيرات-المحمية/): تعميم لارمان للفكرة نفسها، أبعد من الأصناف.
- [الاستراتيجية](../الاستراتيجية/): النمط البنيوي الأكثر مباشرة لإبقاء العميل مغلقًا بينما تتغير الخوارزميات.
- [الإضافة](../الإضافة/): المبدأ على مستوى النشر، بإضافة السلوك عبر وحدات تُسلَّم منفصلة.
- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): يجب أن تكون التطبيقات الجديدة قابلة للاستبدال، وإلا انكسر الإغلاق.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): يجعل الوحدة عالية المستوى تملك التجريد الذي تطبّقه المتغيرات.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): إعادة الهيكلة التي تُدخل المبدأ عادةً إلى شيفرة موجودة.
- [التبديلات المتكررة](../التبديلات-المتكررة/): الرائحة التي يعالجها المبدأ أكثر من غيرها.
- [لن تحتاج إليه](../لن-تحتاج-إليه/): الثقل المضاد الذي يمنع المبدأ من أن يصبح تصميمًا تخمينيًا.

## المراجع وقراءات إضافية

- Bertrand Meyer، *Object-Oriented Software Construction*، Prentice Hall، 1988؛ الطبعة الثانية، Prentice Hall، 1997. أصل المبدأ.
- Robert C. Martin، «The Open-Closed Principle»، *C++ Report*، 1996.
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017، الفصل 8، «OCP: The Open-Closed Principle». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin، «The Open Closed Principle»، The Clean Code Blog، 2014. <https://blog.cleancoder.com/uncle-bob/2014/05/12/TheOpenClosedPrinciple.html>
- Craig Larman، *Applying UML and Patterns*، الطبعة الثالثة، Prentice Hall، 2004. يقدّم التغيرات المحمية ويربطها بالمبدأ.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. <https://martinfowler.com/books/refactoring.html>
- ويكيبيديا، «Open-closed principle». <https://en.wikipedia.org/wiki/Open%E2%80%93closed_principle>
