---
title: التبديلات المتكررة
slug: التبديلات-المتكررة
category: code-smells
kind: code-smell
summary: يظهر التبديل نفسه أو سلسلة if-else نفسها على رمز النوع نفسه في عدة أماكن، فإضافة حالة تعني إيجاد كل نسخة وتعديلها.
aliases:
  - التبديلات المتكررة
  - عبارات التبديل
  - Repeated Switches
  - Switch Statements
tags:
  - refactoring
  - conditionals
  - polymorphism
  - object-oriented-design
related:
  - استبدال-الشرط-بتعدد-الأشكال
  - جراحة-البندقية
  - التعقيد-الشرطي
  - الاستراتيجية
  - الحالة
  - الزائر
  - مبدأ-المفتوح-المغلق
  - نوع-البيانات-الجبري
---
# التبديلات المتكررة

## ملخص

التبديلات المتكررة رائحة الشرط نفسه يظهر مرة بعد مرة: `switch` على `plan.tier` في التسعير، وآخر في حدود المقاعد، وآخر في فحوص الميزات، وآخر في بريد الفوترة. كلٌّ منها يرمّز جزءًا مما تعنيه الفئة، فإضافة فئة جديدة تعني إيجاد كل تبديل وإضافة حالة، ونسيان واحد ينتج خطأً. والتبديل الواحد لا بأس به. والرائحة هي التكرار. والعلاج المعتاد استبدال الشروط المتكررة بـ[تعدد الأشكال](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))، أو بجدول واحد من السلوك لكل حالة، حتى تُعرَّف كل حالة في مكان واحد.

سُمّيت الرائحة Switch Statements (عبارات التبديل) في الطبعة الأولى من *Refactoring* لـFowler (1999)، التي عاملت عبارات التبديل عمومًا بريبة. وأعادت الطبعة الثانية (2018) تسميتها Repeated Switches وضيّقتها: التبديل الوحيد الموضوع جيدًا ليس رائحة؛ ومنطق التبديل نفسه المكرر عبر الكود هو الرائحة.

## الأعراض

- البحث عن رمز نوع واحد (`"enterprise"`، `PlanTier.Team`، `case 3:`) يعيد نتائج في ملفات كثيرة، كلٌّ داخل `switch` أو سلسلة `if`/`else if`.
- تسرد السلاسل مجموعة الحالات نفسها، بالترتيب نفسه أو بترتيبات مختلفة، أحيانًا مع `default` يعالج بصمت حالات لم يفكر فيها أحد.
- إضافة متغير تتطلب قائمة تحقق («أضفه إلى تبديل السعر، وتبديل الحدود، وبوابة الميزة، واللافتة، والتصدير») وقائمة التحقق خاطئة أحيانًا.
- يُقرأ تقرير خطأ مثل «الخطة الجديدة تعمل في كل مكان عدا X»، حيث X التبديل الذي فوّته أحدهم.
- يرمي فرع `default` «فئة غير معروفة» وقت التشغيل، وهكذا تكتشف حالة فائتة في الإنتاج.
- تختلف الحالات بعدة طرق مترابطة معًا: سعر، وحد، ولافتة، وسياسة. وتلك الحزمة من الاختلافات نوع لم يُسمَّ.

## لماذا يضر

التبديلات المتكررة شكل خاص شائع جدًا من [جراحة البندقية](../جراحة-البندقية/). فمعرفة ما يعنيه متغير مبعثرة عبر كل تبديل يذكره.

- **إضافة حالة مكلفة وخطرة.** كل تبديل مكان للتعديل، ولا شيء في `switch` بسيط على `string` يخبرك بأنك فوّت واحدًا. ويُنتهك [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/) بأكثر الطرق عملية: توسيع النظام يعني تعديل دوال قائمة كثيرة.
- **تخفي الافتراضيات الأخطاء.** فرع `default:` يعيد قيمة معقولة يحوّل حالة فائتة إلى سلوك خاطئ لا إلى خطأ. فتحصل خطة «business» جديدة بهدوء على حد مقاعد الخطة المجانية.
- **يتكرر المنطق.** كثيرًا ما تتشارك التبديلات بنية، والإصلاحات المطبقة على واحد لا تُطبق على الأخرى.
- **المفهوم غير مرئي.** «ماذا تتضمن خطة المؤسسات؟» ليس لها إجابة واحدة في الكود. عليك قراءة كل تبديل وتجميعها في رأسك.
- **الاختبار مبعثر.** يحتاج كل تبديل اختباراته الخاصة لكل حالة، ولا مكان طبيعي لاختبار متغير ككل.

## الأسباب

- **رموز أنواع بدلًا من أنواع.** يقود حقل نصي أو تعدادي السلوك، وكل وحدة تحتاج ذلك السلوك تبدّل على الحقل. وهذا عادةً يبدأ [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/).
- **التفكيك الإجرائي.** الكود المنظم حول العمليات (وحدة تسعير، ووحدة حدود، ووحدة بريد) ينمو طبيعيًا بتبديل لكل عملية.
- **الميزات التدريجية.** كان التبديل الأول القرار الصحيح. ونُسخ الثاني من الأول. وبحلول الخامس، أصبح النمط المعمارية.
- **الخوف من هرميات الأصناف.** يتجنب المطورون الذين احترقوا بالوراثة العميقة تعدد الأشكال كليًا، حتى حيث يلائم جيدًا.
- **الحدود بين الفرق.** يضيف كل فريق شرطه الخاص على رمز نوع مشترك بدلًا من طلب أن يضيف الفريق المالك سلوكًا إلى النوع.

## مثال

يبيع منتج برمجيات كخدمة ثلاث فئات اشتراك. والفئة نص، وأربع وحدات تبدّل عليها.

```typescript
type Tier = "free" | "team" | "enterprise";

interface Subscription { tier: Tier; seats: number }

// billing/pricing.ts
export function monthlyPriceCents(sub: Subscription): number {
  switch (sub.tier) {
    case "free": return 0;
    case "team": return 1_200 * sub.seats;
    case "enterprise": return Math.max(50_000, 2_500 * sub.seats);
    default: return 0;
  }
}

// accounts/limits.ts
export function seatLimit(tier: Tier): number {
  if (tier === "team") return 50;
  if (tier === "enterprise") return Number.POSITIVE_INFINITY;
  return 3;
}

// auth/sso.ts
export function canUseSingleSignOn(tier: Tier): boolean {
  return tier === "enterprise";
}

// web/labels.ts
export function tierLabel(tier: Tier): string {
  switch (tier) {
    case "free": return "Free";
    case "team": return "Team";
    case "enterprise": return "Enterprise";
    default: return "Unknown";
  }
}
```

يضيف العمل فئة «business»: 20 دولارًا للمقعد، حتى 250 مقعدًا، مع الدخول الموحد. وتوسيع اتحاد `Tier` لا يجعل شيئًا يفشل في الترجمة، لأن لكل دالة `default`، أو سقوطًا ضمنيًا، أو فحص مساواة يعيد `false` فحسب. وعميل business جديد سيدفع 0 دولار، ويحصل على 3 مقاعد، بلا دخول موحد، ويرى «Unknown» في الترويسة. أربعة أخطاء من تغيير واحد.

ثمة علاجان جيدان في TypeScript. الكائني التوجه يطبّق [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): تصبح كل فئة كائنًا يجيب عن كل الأسئلة عن نفسه، وبحث واحد ينشئه.

```typescript
interface TierPolicy {
  readonly label: string;
  readonly seatLimit: number;
  readonly singleSignOn: boolean;
  monthlyPriceCents(seats: number): number;
}

const TIERS = {
  free: { label: "Free", seatLimit: 3, singleSignOn: false, monthlyPriceCents: () => 0 },
  team: { label: "Team", seatLimit: 50, singleSignOn: false, monthlyPriceCents: (seats) => 1_200 * seats },
  business: { label: "Business", seatLimit: 250, singleSignOn: true, monthlyPriceCents: (seats) => 2_000 * seats },
  enterprise: {
    label: "Enterprise",
    seatLimit: Number.POSITIVE_INFINITY,
    singleSignOn: true,
    monthlyPriceCents: (seats) => Math.max(50_000, 2_500 * seats),
  },
} satisfies Record<string, TierPolicy>;

export type Tier = keyof typeof TIERS;

export class Subscription {
  constructor(readonly tier: Tier, readonly seats: number) {
    if (seats > this.policy.seatLimit) throw new Error(`${this.policy.label} allows at most ${this.policy.seatLimit} seats`);
  }

  private get policy(): TierPolicy {
    return TIERS[this.tier]; // the one place that dispatches on the tier
  }

  get monthlyPriceCents(): number { return this.policy.monthlyPriceCents(this.seats); }
  get label(): string { return this.policy.label; }
  get canUseSingleSignOn(): boolean { return this.policy.singleSignOn; }
}

// Usage
const acme = new Subscription("business", 40);
console.log(acme.label, acme.monthlyPriceCents, acme.canUseSingleSignOn); // Business 80000 true
```

الآن تُعرَّف الفئة في مكان واحد، و`satisfies Record<string, TierPolicy>` يعني أن فئة جديدة تنسى حد مقاعدها أو سعرها خطأ ترجمة. ويسأل المستهلكون الاشتراك بدلًا من التبديل. وحين يغتني السلوك لكل فئة (قواعد تقسيط مختلفة، ومعالجة فترات تجريبية مختلفة)، يمكن أن تصبح الكائنات البسيطة أصنافًا تنفذ `TierPolicy`، وهو ترتيب [الاستراتيجية](../الاستراتيجية/) النموذجي.

يُبقي العلاج الوظيفي التبديلات لكنه يجعلها آمنة. تفحص TypeScript الشمول على [اتحاد موسوم](https://en.wikipedia.org/wiki/Tagged_union) حين تزيل `default` وتسند القيمة المتبقية إلى `never`:

```typescript
function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${String(value)}`);
}

export function tierLabel(tier: "free" | "team" | "business" | "enterprise"): string {
  switch (tier) {
    case "free": return "Free";
    case "team": return "Team";
    case "business": return "Business";
    case "enterprise": return "Enterprise";
    default: return assertNever(tier); // compile error here if a case is missing
  }
}
```

يحوّل هذا كل حالة منسية إلى خطأ ترجمة، ما يزيل معظم الخطر. لكنه لا يزيل التبعثر: ما زلت تزور كل تبديل. واختر بين العلاجين بسؤال أي محور يتغير أكثر. وتُعرف هذه المفاضلة بـ[مشكلة التعبير](https://en.wikipedia.org/wiki/Expression_problem). إن كنت تضيف متغيرات جديدة أكثر من عمليات جديدة، فاجمع السلوك لكل متغير (تعدد الأشكال، وجداول السياسات). وإن كنت تضيف عمليات جديدة أكثر من متغيرات جديدة، كما مع شجرة بناء مجردة في مترجم، فأبقِ العمليات معًا واستخدم تبديلات شاملة أو نمط [الزائر](../الزائر/).

## عمليات إعادة الهيكلة المفيدة

- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): العلاج الأساسي. أنشئ نوعًا لكل حالة وانقل كل فرع إلى النوع المقابل.
- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): خطوة تمهيدية حين يعيش رمز النوع على صنف قائم.
- [استبدال المنطق الشرطي باستراتيجية](../استبدال-المنطق-الشرطي-باستراتيجية/): نسخة Joshua Kerievsky، التي تنقل المنطق المتغير إلى كائنات استراتيجية بدلًا من أصناف فرعية، مفيدة حين يكون للصنف المضيف صنف أب أصلًا أو يمكن أن يتغير المتغير وقت التشغيل.
- [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/): حوّل الرمز النصي أو التعدادي إلى كائن أولًا، ما يعطي السلوك مكانًا يذهب إليه.
- [إدخال حالة خاصة](../إدخال-حالة-خاصة/): حين يكون أحد الفروع المتكررة فحصًا لقيمة خاصة (مثل عميل مفقود)، أعطِ تلك القيمة كائنها الخاص.
- [دمج الدوال في صنف](../دمج-الدوال-في-صنف/): اجمع الدوال لكل حالة في مكان واحد إن فضّلت جدول سياسات على هرمية أصناف.

## متى تستخدمه

هذه المواقف التي يكون فيها تحمّل الرائحة خيارًا معقولًا.

- يظهر التبديل مرة واحدة. تبديل واحد في مصنع يربط رمزًا بكائن الطريقة المعيارية لدخول عالم متعدد الأشكال؛ ويقدم *Clean Code* لـRobert C. Martin الاستثناء نفسه.
- مجموعة الحالات مغلقة ومستقرة، والعمليات تتغير كثيرًا، والتبديلات شاملة بفحص وقت الترجمة. وهذا الجانب الوظيفي من مشكلة التعبير، وهو تصميم مقصود لا رائحة.
- التبديل عند حد، يترجم رموزًا خارجية (رموز حالة HTTP، وأنواع الرسائل، وتعدادات قواعد البيانات) إلى أنواعك. ويُتوقع من كود الربط عند حد أن يبدّل.
- هناك حالتان ومن غير المرجح أن تنموا. واستبدال `if` واحد على علم منطقي بهرمية أصناف إفراط هندسي.

## متى لا تستخدمه

هذه المواقف التي ينبغي أن تصلح فيها الرائحة بدلًا من التعايش معها.

- يُبدَّل على رمز النوع نفسه في ثلاثة أماكن أو أكثر، وتُضاف حالات جديدة عدة مرات في السنة.
- سببت حالة فائتة بالفعل خطأ إنتاج، خاصة خطأً أخفاه فرع `default`.
- تختلف الحالات بحزمة من الطرق المترابطة (السعر، والحدود، واللافتات، والصلاحيات) تصف معًا مفهومًا.
- تضيف فرق غير مالك رمز النوع تبديلاتها الخاصة عليه.
- لا فحص شمول للتبديلات ولا يمكن إعطاؤها واحدًا بسهولة.

## أنماط ذات صلة

- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): عملية إعادة الهيكلة التي تحل الرائحة.
- [جراحة البندقية](../جراحة-البندقية/): الرائحة الأوسع؛ والتبديلات المتكررة من أشيع أسبابها.
- [التعقيد الشرطي](../التعقيد-الشرطي/): رائحة Kerievsky عن شرط واحد نما كبيرًا ومتشابكًا. التبديلات المتكررة تتعلق بالشرط نفسه مكررًا؛ والتعقيد الشرطي يتعلق بشرط واحد معقد جدًا. وكلاهما كثيرًا ما يقود إلى [الاستراتيجية](../الاستراتيجية/).
- [الاستراتيجية](../الاستراتيجية/) و[الحالة](../الحالة/): النمطان الأكثر إدخالًا لاستبدال التبديلات، بحسب هل يُختار المتغير مرة أم يتغير طوال عمر الكائن.
- [الزائر](../الزائر/): الطريقة الكائنية التوجه لإبقاء العمليات معًا حين تكون المتغيرات مستقرة والعمليات ليست كذلك.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): اتحادات مغلقة بمطابقة شاملة، البديل الوظيفي الذي يجعل التبديلات المتكررة آمنة.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): المبدأ الذي تنتهكه التبديلات المتكررة.

## المراجع وقراءات إضافية

- Martin Fowler، بمساهمات من Kent Beck، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts، *Refactoring: Improving the Design of Existing Code*، Addison-Wesley، 1999. رائحة «Switch Statements».
- Martin Fowler، «Replace Conditional with Polymorphism»، كتالوج عمليات إعادة الهيكلة. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. <https://www.informit.com/store/refactoring-to-patterns-9780321213358>
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008. يناقش الفصل 3 عبارات التبديل.
- Philip Wadler، «The Expression Problem»، رسالة بريد إلى قائمة Java Genericity البريدية، 1998. انظر أيضًا Wikipedia، «Expression problem». <https://en.wikipedia.org/wiki/Expression_problem>
- TypeScript Handbook، «Narrowing»، بما فيه فحص الشمول بـ`never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
