---
title: التعقيد الشرطي
slug: التعقيد-الشرطي
category: code-smells
kind: code-smell
summary: منطق تفرع نما كبيرًا، أو متداخلًا، أو متشابكًا لدرجة أن أحدًا لا يستطيع معرفة أي مسار يعمل لمدخل معين دون تتبعه يدويًا.
aliases:
  - التعقيد الشرطي
  - الشرط المعقد
  - تمدد الشروط
  - Conditional Complexity
  - Complex Conditional
  - Conditional Sprawl
tags:
  - refactoring
  - complexity
  - readability
  - maintainability
  - polymorphism
related:
  - استبدال-المنطق-الشرطي-باستراتيجية
  - استبدال-الشرط-بتعدد-الأشكال
  - تفكيك-الشرط
  - استبدال-الشرط-المتداخل-بعبارات-الحراسة
  - إدخال-كائن-فارغ
  - التبديلات-المتكررة
  - شيفرة-السهم
  - الانفجار-التوافقي
---
# التعقيد الشرطي

## ملخص

التعقيد الشرطي رائحة منطق تفرع تجاوز وعاءه. دالة بدأت بـ`if` واحدة تحمل الآن دزينة، متداخلة ثلاثة مستويات، كلٌّ يحرس حالة خاصة أضافها أحدهم تحت ضغط موعد. سمّى Joshua Kerievsky الرائحة في *Refactoring to Patterns* وقرنها بعمليات إعادة هيكلة تنقل التنوع من الشروط إلى الكائنات: الاستراتيجيات، والحالات، والمزخرفات، والكائنات الفارغة. والإصلاح نادرًا ما يكون «ميزات أقل»؛ إنه إعطاء كل تنوع مكانًا خاصًا به حتى يُتخذ القرار بشأن أيها ينطبق مرة، بوضوح.

## الأعراض

- تحمل دالة واحدة سلسلة طويلة من `if`/`else if` أو `switch` بحالات كثيرة، وتحتوي عدة من تلك الحالات شروطها المتداخلة.
- تجمع التعبيرات المنطقية ثلاثة شروط أو أكثر بـ`&&`، و`||`، و`!`، وتحتاج قلمًا لمعرفة متى تكون صحيحة.
- يُفحص العلم أو حقل النوع نفسه في عدة نقاط في دالة واحدة، لأن سلوك ذلك المتغير مبعثر بين الخطوات.
- تصل المتطلبات الجديدة بصيغة «أضف فرعًا آخر هنا»، وكل تغيير يلمس الدالة نفسها.
- اختبارات الدالة كثيرة، ومتكررة، وما زالت تتركك غير متأكد من تغطية كل مسار.
- يبلغ التحليل الساكن عن [تعقيد دوري](https://en.wikipedia.org/wiki/Cyclomatic_complexity) عالٍ (عدد المسارات المستقلة عبر الكود) أو تعقيد معرفي عالٍ للدالة.
- تسأل تعليقات مراجعة الكود «ماذا يحدث حين يكون العميل عضوًا *و*الطرد خطرًا؟» ويضطر المؤلف لتشغيل الكود ليجيب.

يتداخل التعقيد الشرطي مع عدة جيران، وتسمية الصحيح منها تشير إلى الإصلاح الصحيح. [التبديلات المتكررة](../التبديلات-المتكررة/) تتعلق بظهور التبديل *نفسه* في دوال كثيرة؛ والتعقيد الشرطي يتعلق بمكان واحد يكون فيه التفرع نفسه كثيفًا جدًا. و[شيفرة السهم](../شيفرة-السهم/) تصف الشكل البصري للتداخل العميق؛ وهي عرض شائع واحد للتعقيد الشرطي، الذي قد يظهر أيضًا سلاسل مسطحة طويلة أو تعبيرات منطقية متشابكة. و[الانفجار التوافقي](../الانفجار-التوافقي/) النسخة على مستوى الأصناف، حيث تتضاعف التنوعات إلى طرق أو أصناف كثيرة شبه مكررة بدلًا من فروع. و[وسيطة العلم](../وسيطة-العلم/) كثيرًا ما تكون المدخل الذي يدخل منه فرع جديد إلى دالة. و[الدالة الطويلة](../الدالة-الطويلة/) كثيرًا ما ترافق هذه الرائحة، لأن الشروط أسهل شيء يمكن الاستمرار في إلحاقه.

## لماذا يضر

**يصعب قراءته.** كل فرع يضاعف عدد المسارات الممكنة التي يجب على القارئ استحضارها. والتداخل يضاعفها. دالة بعشرة قرارات مستقلة لها، مبدئيًا، أكثر من ألف مسار، ولا طريقة للقارئ ليعرف أي التركيبات فكّر فيها المؤلف فعلًا.

**يصعب تغييره بأمان.** حين ينتشر سلوك متغير واحد عبر عدة فروع، يعني تغيير ذلك المتغير إيجاد كل فرع يذكره. فوّت واحدًا فتشحن قاعدة نصف مطبقة. وإضافة متغير تعني قراءة الدالة كلها لترى أين ينبغي معالجته، ما ينتهك [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): لا تستطيع توسيع السلوك دون تعديل الكود الذي يعمل أصلًا.

**يصعب اختباره.** تنمو تغطية المسارات أسيًا مع القرارات المستقلة. وتستجيب الفرق باختبار المسارات الشائعة والأمل، وتعيش الأخطاء في التركيبات التي لم يكتبها أحد.

**يخفي المجال.** سلسلة شروط على `customer.tier`، و`order.region`، و`item.category` ترمّز عادةً مفاهيم عمل حقيقية: سياسات التسعير، وقواعد الشحن، وحالات الحسابات. ومدفونة في الفروع، لا أسماء لتلك المفاهيم، ولا توثيق، ولا مسكن واحد. وتختفي مفردات العمل في الصياغة.

**يجذب المزيد من نفسه.** أرخص طريقة لإضافة حالة خاصة إلى دالة مليئة بالحالات الخاصة `if` أخرى. وكل إضافة تخفض العتبة للتالية، ولهذا تنمو هذه الرائحة بثبات بدلًا من الظهور دفعة واحدة.

## الأسباب

- **عمل الميزات التدريجي.** كل متطلب صغير وعاجل، والفرع الجديد أصغر تغيير يرضيه. ولا يبدو أي إيداع منفرد خاطئًا.
- **رموز أنواع بدلًا من أنواع.** حقل نصي أو تعدادي مثل `kind: "standard" | "express" | "freight"` يدعو الكود إلى التبديل عليه، وكل تبديل ينمو حين يصل نوع جديد. انظر [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/).
- **نمذجة حالات مفقودة.** كائن يمر عبر دورة حياة (مسودة، ومُقدَّم، ومعتمد، ومشحون) لكنه يخزن حالته حقلًا ينتهي بفحوص «إن كانت الحالة X وY فـ» في كل مكان. وسيجعل نمط [الحالة](../الحالة/) أو [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/) الانتقالات صريحة.
- **فحوص القيم الفارغة.** كود يجب أن يدافع ضد متعاون مفقود في كل خطوة ينمو بحراسات `if (x != null)` سيزيلها [الكائن الفارغ](../الكائن-الفارغ/).
- **زخارف اختيارية.** الميزات التي تغلّف السلوك الجوهري أحيانًا فقط (التسجيل، والخصومات، وتغليف الهدايا) يُعبَّر عنها كتل `if (enabled)` حول المنطق الجوهري بدلًا من طبقات [المزخرف](../المزخرف/).
- **الخوف من اللاتوجيه المباشر.** يتجنب المطورون أحيانًا تعدد الأشكال لأنه «أصعب متابعةً»، وينتهون بشيء أصعب.

## مثال

إليك دالة عرض سعر شحن من متجر إلكتروني. بدأت بشركتي شحن وسعر ثابت. وبعد عامين تبدو هكذا.

```typescript
type ShippingMethod = "standard" | "express" | "freight";
type Region = "domestic" | "eu" | "international";

interface Parcel {
  weightKg: number;
  hazardous: boolean;
  oversize: boolean;
}

interface QuoteRequest {
  method: ShippingMethod;
  region: Region;
  parcel: Parcel;
  memberTier: "none" | "silver" | "gold";
  promoCode?: string;
}

function quoteShippingCents(req: QuoteRequest): number {
  let cost = 0;
  if (req.method === "standard") {
    if (req.parcel.hazardous) {
      throw new Error("Standard shipping cannot carry hazardous goods");
    }
    if (req.region === "domestic") {
      cost = req.parcel.weightKg <= 2 ? 499 : 499 + Math.ceil(req.parcel.weightKg - 2) * 150;
    } else if (req.region === "eu") {
      cost = 1299 + Math.ceil(req.parcel.weightKg) * 200;
    } else {
      cost = 2499 + Math.ceil(req.parcel.weightKg) * 350;
    }
    if (req.memberTier === "gold" || (req.memberTier === "silver" && req.region === "domestic")) {
      cost = 0;
    }
  } else if (req.method === "express") {
    if (req.parcel.hazardous && req.region !== "domestic") {
      throw new Error("Express hazardous shipping is domestic only");
    }
    cost = req.region === "domestic" ? 1499 : req.region === "eu" ? 2999 : 5999;
    cost += Math.ceil(req.parcel.weightKg) * (req.region === "international" ? 500 : 250);
    if (req.parcel.hazardous) cost += 2000;
    if (req.memberTier === "gold") cost = Math.round(cost * 0.5);
  } else {
    if (req.parcel.weightKg < 30) {
      throw new Error("Freight requires at least 30 kg");
    }
    cost = 9999 + Math.ceil(req.parcel.weightKg) * 80;
    if (req.parcel.hazardous) cost += 5000;
  }
  if (req.parcel.oversize && req.method !== "freight") {
    cost += 1500;
  }
  if (req.promoCode === "FREESHIP" && req.method === "standard" && req.region === "domestic") {
    cost = 0;
  }
  return cost;
}
```

كل سطر هنا قاعدة عمل معقولة. ومعًا تشكّل دالة يُقرَّر فيها خصم العضو الذهبي، ورسم المواد الخطرة، ورسم الحجم الزائد كلٌّ في مكانين أو ثلاثة، ويهم فيها ترتيب كتل `if` الأخيرة بطرق لم يكتبها أحد. (هل يلغي `FREESHIP` رسم الحجم الزائد؟ هنا نعم، بمصادفة الترتيب.) وإضافة وسيلة رابعة، لنقل ساعي التوصيل في اليوم نفسه، تعني قراءتها كلها.

تعطي النسخة المعاد هيكلتها كل وسيلة شحن [الاستراتيجية](../الاستراتيجية/) الخاصة بها وتعبّر عن التعديلات العابرة قائمةً مرتبة من قواعد صغيرة مسماة.

```typescript
class ShippingNotAvailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShippingNotAvailableError";
  }
}

interface ShippingRate {
  readonly method: ShippingMethod;
  /** Throws ShippingNotAvailableError when the method cannot carry this parcel. */
  baseCents(region: Region, parcel: Parcel): number;
}

const perKg = (weightKg: number, cents: number): number => Math.ceil(weightKg) * cents;

const standardRate: ShippingRate = {
  method: "standard",
  baseCents(region, parcel) {
    if (parcel.hazardous) {
      throw new ShippingNotAvailableError("Standard shipping cannot carry hazardous goods");
    }
    switch (region) {
      case "domestic":
        return 499 + perKg(Math.max(0, parcel.weightKg - 2), 150);
      case "eu":
        return 1299 + perKg(parcel.weightKg, 200);
      case "international":
        return 2499 + perKg(parcel.weightKg, 350);
    }
  },
};

const expressRate: ShippingRate = {
  method: "express",
  baseCents(region, parcel) {
    if (parcel.hazardous && region !== "domestic") {
      throw new ShippingNotAvailableError("Express hazardous shipping is domestic only");
    }
    const base = { domestic: 1499, eu: 2999, international: 5999 }[region];
    const perKgCents = region === "international" ? 500 : 250;
    return base + perKg(parcel.weightKg, perKgCents) + (parcel.hazardous ? 2000 : 0);
  },
};

const freightRate: ShippingRate = {
  method: "freight",
  baseCents(_region, parcel) {
    if (parcel.weightKg < 30) {
      throw new ShippingNotAvailableError("Freight requires at least 30 kg");
    }
    return 9999 + perKg(parcel.weightKg, 80) + (parcel.hazardous ? 5000 : 0);
  },
};

const rates: Record<ShippingMethod, ShippingRate> = {
  standard: standardRate,
  express: expressRate,
  freight: freightRate,
};

/** An adjustment sees the request and the running total, and returns the new total. */
interface Adjustment {
  readonly name: string;
  apply(req: QuoteRequest, cents: number): number;
}

const adjustments: readonly Adjustment[] = [
  {
    name: "member benefit",
    apply: (req, cents) => {
      if (req.method === "standard" && req.memberTier === "gold") return 0;
      if (req.method === "standard" && req.memberTier === "silver" && req.region === "domestic") return 0;
      if (req.method === "express" && req.memberTier === "gold") return Math.round(cents * 0.5);
      return cents;
    },
  },
  {
    name: "oversize surcharge",
    apply: (req, cents) => (req.parcel.oversize && req.method !== "freight" ? cents + 1500 : cents),
  },
  {
    name: "FREESHIP promotion",
    apply: (req, cents) =>
      req.promoCode === "FREESHIP" && req.method === "standard" && req.region === "domestic" ? 0 : cents,
  },
];

export function quoteShippingCents(req: QuoteRequest): number {
  const base = rates[req.method].baseCents(req.region, req.parcel);
  return adjustments.reduce((cents, adjustment) => adjustment.apply(req, cents), base);
}
```

والمستدعي لم يتغير في الشكل:

```typescript
const quote = quoteShippingCents({
  method: "express",
  region: "domestic",
  parcel: { weightKg: 3.2, hazardous: false, oversize: true },
  memberTier: "gold",
});
console.log(`Express quote: ${(quote / 100).toFixed(2)}`); // (1499 + 1000) * 0.5 + 1500 = 2750 cents
```

تغيرت بضعة أشياء تتجاوز نقل الكود. يعيش تسعير كل وسيلة الآن في كائن واحد تستطيع قراءته منعزلًا واختباره بحفنة من الحالات. و`switch` على `region` داخل `standardRate` شامل على نوع اتحاد، فيعلّم الوضع الصارم في TypeScript إرجاعًا مفقودًا إن أضاف أحدهم منطقة جديدة. وسؤال الترتيب الذي كان ضمنيًا سابقًا أصبح صريحًا: تعمل التعديلات بترتيب القائمة، وللقائمة أسماء، ويستطيع المراجع أن يرى أن مزايا الأعضاء تأتي قبل رسم الحجم الزائد والعرض الترويجي يأتي أخيرًا، بالضبط كما تصرفت الدالة القديمة. ولأن هذه إعادة هيكلة، فهي تحفظ ذلك السلوك؛ وإن قرر العمل ألا يدفع الأعضاء الذهبيون رسم الحجم الزائد أيضًا، فهذا الآن إعادة ترتيب بسطر واحد بدلًا من مشروع تنقيب. ووسيلة جديدة مثل ساعي اليوم نفسه `ShippingRate` جديد مع مدخل واحد في `rates`؛ ويرفض النوع `Record<ShippingMethod, ShippingRate>` الترجمة حتى تضيفه.

لاحظ ما *لم* يحدث: ما زالت هناك شروط. ولم يكن الهدف أبدًا صفر عبارات `if`. بل إعطاء كل قرار مسكنًا واحدًا واسمًا، وإبقاء كل شرط متبقٍ قصيرًا بما يكفي لقراءته بنظرة.

## عمليات إعادة الهيكلة المفيدة

ابدأ بأرخص عملية إعادة هيكلة توضح الكود، ولا تمد يدك إلى الأنماط إلا حين يكون التنوع حقيقيًا ومتكررًا.

- [تفكيك الشرط](../تفكيك-الشرط/): استخرج الشرط وكل فرع إلى دوال حسنة التسمية. كثيرًا ما يكفي وحده لتعبير منطقي كثيف، وخطوة أولى جيدة قبل أي شيء أكبر.
- [توحيد التعبير الشرطي](../توحيد-التعبير-الشرطي/): ادمج عدة فحوص تقود إلى النتيجة نفسها في شرط مسمى واحد.
- [استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/): عالج الحالات غير المعتادة أولًا وعُد مبكرًا، مسطحًا [شيفرة السهم](../شيفرة-السهم/) حتى يُقرأ المسار الرئيسي مستقيمًا إلى الأسفل.
- [استبدال المنطق الشرطي باستراتيجية](../استبدال-المنطق-الشرطي-باستراتيجية/): علاج Kerievsky الرئيسي حين تختار الفروع بين متغيرات خوارزمية واحدة، كما في مثال الشحن.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): نسخة Fowler، حيث ينتمي التنوع إلى نوع كائن تملكه أصلًا. واقرنها بـ[استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/) حين يكون النوع حاليًا نصًا أو تعدادًا.
- [إدخال كائن فارغ](../إدخال-كائن-فارغ/): أزل فحوص القيم الفارغة المتكررة بإعطاء حالة «لا شيء هنا» كائنًا بسلوك لا يفعل شيئًا.
- نمذج التفرع المدفوع بدورة الحياة بنمط [الحالة](../الحالة/) أو [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/) صريحة. ويسمي Kerievsky هذا «Replace State-Altering Conditionals with State».
- غلّف السلوك الإضافي الاختياري بـ[المزخرف](../المزخرف/)، الذي يصفه Kerievsky بـ«Move Embellishment to Decorator».
- حين يملك مستخدمو العمل القواعد وتتغير كثيرًا، فكّر في [المواصفة](../المواصفة/) لمسندات قابلة للتركيب، أو [محرك القواعد](../محرك-القواعد/) أو [جدول قرارات](https://en.wikipedia.org/wiki/Decision_table) محفوظ بيانات.

## متى تستخدمه

تحمّل الرائحة خيار معقول في هذه المواقف:

- الشرط طويل لكنه مسطح ويربط مدخلًا واحدًا بمخرج واحد، مثل `switch` من رمز خطأ إلى رسالة. وجدول بحث أو `switch` بسيط أوضح من هرمية أصناف.
- يعيش التفرع في دالة واحدة مختبرة جيدًا نادرًا ما تتغير. وإعادة هيكلة كود مستقر إلى أنماط تشتري القليل وتخاطر بالتراجعات.
- يقع الكود عند حد نظام (تحليل طلب، أو إرسال أمر CLI، أو ربط صف قاعدة بيانات) حيث يكون تبديل مركزي واحد المكان الصادق لاتخاذ القرار. والمصنع الذي يختار استراتيجية شرط بذاته، ولا بأس بذلك.
- أنت تبني نموذجًا أوليًا والتنوعات غير معروفة بعد. انتظر حتى يُظهر لك المتغير الثالث أو الرابع المحور الحقيقي للتغيير قبل إدخال التجريدات؛ فالاستراتيجيات المبكرة تصبح [العمومية التخمينية](../العمومية-التخمينية/).
- حلقات داخلية حرجة الأداء حيث يهم العبء المقيس للإرسال الديناميكي. وهذا أندر مما يفترض الناس، فقِس أولًا.

## متى لا تستخدمه

يجب إصلاح الرائحة، لا تحمّلها، في هذه المواقف:

- تتغير الدالة نفسها في معظم الإصدارات، وكل تغيير يضيف فرعًا. وهذه أوضح علامة على أن التنوع يستحق مسكنه الخاص.
- تظل الأخطاء تظهر في تركيبات الشروط، أو لا يستطيع المراجعون الإجابة عن «ماذا يحدث حين X وY؟» دون تشغيل الكود.
- يُفحص رمز النوع أو حقل الحالة نفسه في عدة أماكن داخل الدالة، أو عبر الدوال (وعندها لديك أيضًا [التبديلات المتكررة](../التبديلات-المتكررة/)).
- يرمّز الشرط دورة حياة كائن والانتقالات غير القانونية ممكنة. نمذج الحالات صراحةً، ويفضّل بحيث [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/).
- تتطلب الاختبارات إعدادًا كبيرًا ومتكررًا لبلوغ فرع واحد، فالتغطية منخفضة وتنخفض.
- تكون فرق أو مالكو عمل مختلفون مسؤولين عن فروع مختلفة، فأصبحت الدالة بؤرة لتعارضات الدمج.

## أنماط ذات صلة

- [التبديلات المتكررة](../التبديلات-المتكررة/): الشرط نفسه مكررًا عبر الدوال؛ والتعقيد الشرطي شرط كثيف واحد في مكان واحد.
- [شيفرة السهم](../شيفرة-السهم/): شكل التداخل العميق الذي كثيرًا ما يأخذه التعقيد الشرطي؛ وعبارات الحراسة تصلح الشكل.
- [الانفجار التوافقي](../الانفجار-التوافقي/): تنوعات مضاعفة إلى طرق أو أصناف كثيرة بدلًا من فروع كثيرة.
- [الدالة الطويلة](../الدالة-الطويلة/): يتزامنان كثيرًا، لأن الفروع أسهل شيء للإلحاق.
- [وسيطة العلم](../وسيطة-العلم/): معامل منطقي يفرض فرعًا داخل المستدعى، كثيرًا كيف يبدأ التعقيد.
- [الاستراتيجية](../الاستراتيجية/): النمط الأكثر استخراجًا من شرط معقد يختار خوارزمية.
- [الحالة](../الحالة/): النمط الذي يُستخرج حين تعتمد الفروع على دورة حياة كائن.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): المبدأ الذي تنتهكه الشروط المعقدة عادةً.

## المراجع وقراءات إضافية

- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. يسمي رائحة Conditional Complexity ويفهرس Replace Conditional Logic with Strategy وMove Embellishment to Decorator وReplace State-Altering Conditionals with State وIntroduce Null Object.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يغطي الفصل عن تبسيط المنطق الشرطي Decompose Conditional، وعبارات الحراسة، وReplace Conditional with Polymorphism. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Conditional with Polymorphism»، كتالوج Refactoring. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Martin Fowler، «FlagArgument»، martinfowler.com، 2011. <https://martinfowler.com/bliki/FlagArgument.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. أنماط Strategy وState وDecorator.
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003. تمارين على الروائح كثيفة الشروط وعلاجاتها.
- Thomas J. McCabe، «A Complexity Measure»، *IEEE Transactions on Software Engineering*، SE-2(4)، 1976. أصل التعقيد الدوري. <https://doi.org/10.1109/TSE.1976.233837>
- G. Ann Campbell، «Cognitive Complexity: A new way of measuring understandability»، ورقة بيضاء من SonarSource، 2018. مقياس يعاقب التداخل أكثر مما يفعل التعقيد الدوري.
- TypeScript Handbook، «Narrowing»، بما فيه فحص الشمول بـ`never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
