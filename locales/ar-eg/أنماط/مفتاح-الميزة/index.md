---
title: مفتاح الميزة
slug: مفتاح-الميزة
category: devops
kind: pattern
summary: غلّف مسار كود بمفتاح وقت التشغيل حتى تستطيع نشر الكود دون إصداره، وتشغيل السلوك أو إطفاءه لبعض المستخدمين أو كلهم دون نشر جديد.
aliases:
  - مفتاح الميزة
  - علم الميزة
  - مفتاح الميزة
  - قلّاب الميزة
  - الميزة الشرطية
  - Feature Toggle
  - Feature Flag
  - Feature Switch
  - Feature Flipper
  - Conditional Feature
tags:
  - devops
  - release-engineering
  - configuration
  - experimentation
related:
  - التطوير-القائم-على-الجذع
  - التسليم-المستمر
  - إصدار-الكناري
  - الإطلاق-المظلم
  - اختبار-a-b
  - التفرع-بالتجريد
  - التهيئة-الخارجية
  - الاستراتيجية
---
# مفتاح الميزة

## ملخص

مبدّل الميزة شرط في كودك تُقرر قيمته وقت التشغيل، من الإعدادات أو خدمة مبدّلات، لا وقت البناء. يدعك تدمج كودًا غير جاهز للمستخدمين وتنشره، وتصدر ميزة تدريجيًا أو لمجموعات مختارة، وتجري تجارب، وتطفئ ميزة تسيء التصرف في ثوانٍ. والمبدّلات قوية ورخيصة الإضافة، ولهذا تحتاج أيضًا إدارة نشطة: كل مبدّل تعقيد مؤقت يجب أن تزيله في النهاية.

## أسماء أخرى

علم الميزة (Feature Flag)، ومفتاح الميزة (Feature Switch)، وقلّاب الميزة (Feature Flipper)، والميزة الشرطية (Conditional Feature). و«علم الميزة» الآن أشيع مصطلح في الأدوات والتوثيق. ولا تخلطه برائحة الكود [وسيطة العلم](../وسيطة-العلم/)، وهي معامل منطقي يجعل الدالة تفعل شيئين مختلفين.

## الغرض

فصل نشر الكود عن إصدار الميزات، حتى يصل الكود إلى الإنتاج باستمرار بينما يُتخذ قرار من يرى ماذا، ومتى، منفصلًا ويمكن عكسه فورًا.

## المشكلة

يعيد متجر بقالة إلكتروني بناء صفحة الدفع لدعم المدفوعات المقسمة (جزء ببطاقة هدية، وجزء ببطاقة ائتمان). سيستغرق العمل ستة أسابيع. ويمارس الفريق [التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/) وينشر عدة مرات يوميًا، فيجب أن تعيش صفحة الدفع نصف المبنية في قاعدة الكود نفسها التي تخدم كل عميل اليوم.

إبقاؤها على فرع ستة أسابيع سيعيد إنشاء ألم الدمج الذي تركه الفريق خلفه. ودمجها دون حماية سيُظهر للعملاء شاشة دفع مكسورة. ولخطة الإطلاق مطالبها الخاصة: يريد مدير المنتج أن يجربها الموظفون أولًا، ثم 5% من العملاء، ثم الجميع، مع القدرة على التراجع فورًا إن ارتفعت إخفاقات الدفع. ويريد التسويق الإطلاق العام يوم ثلاثاء محدد، بغض النظر عن موعد وصول آخر إيداع. ويريد فريق العمليات طريقة لإطفاء البحث المكلف عن رصيد بطاقة الهدية في ساعات الذروة إن عانى مزوّد بطاقات الهدايا.

لا تتعلق أي من هذه الاحتياجات بالكود نفسه. كلها عن التحكم، وقت التشغيل، في أي مسار كود يجري لمن.

## السياق والقوى المؤثرة

- **يريد التكامل دمجات صغيرة متكررة**؛ والميزات تستغرق أسابيع.
- **توقيت الإصدار قرار عمل**، كثيرًا ما ينفصل عن موعد انتهاء الكود.
- **المخاطر أسهل إدارة على مراحل.** كشف تغيير لـ1% من المستخدمين أولًا يحدّ ضرر علة.
- **التراجع بإعادة النشر بطيء**؛ وتبديل قيمة سريع.
- **يضيف كل شرط مسارات للاختبار.** مبدّلان يصنعان أربع تركيبات، وعشرة تصنع 1,024.
- **المبدّلات القديمة خطرة.** قد يُقلب علم منسي بالخطأ، أو يُعاد استخدامه بمعنى جديد.
- **للمبدّلات المختلفة أعمار وملاك مختلفون.** يعيش مبدّل الإصدار أسابيع؛ وقد يعيش مبدّل الصلاحية سنوات.

## الحل

ضع نقطة قرار في الكود (نقطة المبدّل) تسأل موجّه المبدّلات هل الميزة مشغلة للسياق الحالي، ووفّر الإجابة من إعدادات يمكن تغييرها دون نشر.

يصنّف مقال Pete Hodgson على martinfowler.com المبدّلات حسب مدة عيشها ومدى ديناميكية قرارها. والفئات مهمة لأنها تحتاج معالجة مختلفة:

- **مبدّلات الإصدار** تخفي الكود غير المكتمل أو غير المختبر. قصيرة العمر (أيام إلى أسابيع) وعادةً ساكنة لكل بيئة. أزلها حالما تُصدر الميزة بالكامل.
- **مبدّلات التجارب** توجّه المستخدمين إلى أفواج من أجل [اختبار A/B](../اختبار-a-b/). تُقرر لكل طلب، ويجب أن تكون متسقة لكل مستخدم، وتعيش ما تحتاجه التجربة لجمع بيانات ذات دلالة.
- **مبدّلات العمليات** تتحكم في الجوانب التشغيلية، مثل تعطيل ميزة مكلفة تحت الحمل. بعضها قصير العمر؛ والطويلة العمر تعمل مفاتيح قتل.
- **مبدّلات الصلاحيات** تكشف الميزات لمستخدمين محددين، مثل مختبري بيتا، أو الموظفين، أو العملاء المميزين. قد تعيش سنوات وكثيرًا ما تكون ميزة منتج بحد ذاتها.

المشاركون:

- **نقطة المبدّل**: المكان في الكود الذي يتفرع على حالة المبدّل. أبقِها قليلة وعند الحواف.
- **موجّه المبدّلات**: يقيّم مبدّلًا لسياق معين (مستخدم، أو مستأجر، أو منطقة، أو طلب) ويعيد حالته أو متغيره.
- **إعدادات المبدّلات**: القواعد، مخزنة في ملف، أو قاعدة بيانات، أو خدمة إدارة مبدّلات، قابلة للتغيير وقت التشغيل.
- **سياق المبدّل**: الحقائق التي يستخدمها الموجّه، مثل معرّف المستخدم، أو نوع الحساب، أو البلد.
- **سجل المبدّلات**: قائمة كل المبدّلات بنوعها، ومالكها، وتاريخ إنشائها، وانتهائها، حتى يمكن إدارتها وإحالتها إلى التقاعد.

## البنية

```mermaid
flowchart LR
    Request[Request with user context] --> Point[Toggle point in checkout code]
    Point --> Router[Toggle router]
    Config[(Toggle configuration)] --> Router
    Admin[Product or ops team] -->|change rules at run time| Config
    Router -->|on| NewPath[Split payment checkout]
    Router -->|off| OldPath[Existing checkout]
```

يسأل كود الدفع الموجّه سؤالًا («هل الدفع المقسم مشغل لهذا المستخدم؟») بدلًا من قراءة الإعدادات بنفسه. ويطبّق الموجّه القواعد الحالية: قوائم السماح الصريحة، والطرح بالنسب المئوية، وافتراضيات البيئة. ويغيّر الناس تلك القواعد دون لمس الكود. وكلا مساري الكود منشوران؛ ولا يفعل المبدّل إلا الاختيار بينهما، ولهذا تخدم الآلية نفسها أغراض الإصدار، والتجربة، والعمليات، والصلاحيات.

## مثال

يدعم موجّه المبدّلات هذا بـTypeScript قوائم السماح الصريحة، والطرح بالنسب المئوية بتوزيع مستقر على الدلاء (يحصل المستخدم نفسه دائمًا على الإجابة نفسها)، وسجلًا يدوّن نوع كل مبدّل، ومالكه، وتاريخ انتهائه. وأسماء المبدّلات نوع اتحاد، فيكون الخطأ المطبعي خطأ ترجمة وتجعل إزالة مبدّل المترجم يشير إلى كل نقطة مبدّل.

```typescript
// src/toggles/router.ts
import { createHash } from "node:crypto";

export type ToggleName =
  | "checkout.split-payments"
  | "checkout.gift-card-balance-lookup"
  | "search.ranking-v2";

export type ToggleKind = "release" | "experiment" | "ops" | "permission";

export interface ToggleDefinition {
  kind: ToggleKind;
  owner: string;
  expires?: string; // ISO date; required for release and experiment toggles
  defaultEnabled: boolean;
}

export interface ToggleRule {
  enabled?: boolean;          // overrides everything below when set
  allowUserIds?: string[];
  allowSegments?: string[];   // for example "employees", "beta"
  rolloutPercent?: number;    // 0..100, by stable user bucket
}

export interface ToggleContext {
  userId: string;
  segments: string[];
}

export const registry: Record<ToggleName, ToggleDefinition> = {
  "checkout.split-payments": { kind: "release", owner: "checkout-team", expires: "2027-02-28", defaultEnabled: false },
  "checkout.gift-card-balance-lookup": { kind: "ops", owner: "payments-sre", defaultEnabled: true },
  "search.ranking-v2": { kind: "experiment", owner: "search-team", expires: "2027-01-15", defaultEnabled: false },
};

// Hash toggle name and user together so different toggles get independent buckets.
export function bucket(toggle: ToggleName, userId: string): number {
  const digest = createHash("sha256").update(`${toggle}:${userId}`).digest();
  return digest.readUInt32BE(0) % 100;
}

export class ToggleRouter {
  constructor(private rules: Partial<Record<ToggleName, ToggleRule>>) {}

  updateRules(rules: Partial<Record<ToggleName, ToggleRule>>): void {
    this.rules = rules; // called by a poller or a push subscription; no redeploy needed
  }

  isEnabled(name: ToggleName, ctx: ToggleContext): boolean {
    const rule = this.rules[name];
    if (!rule) return registry[name].defaultEnabled;
    if (rule.enabled !== undefined) return rule.enabled;
    if (rule.allowUserIds?.includes(ctx.userId)) return true;
    if (rule.allowSegments?.some((s) => ctx.segments.includes(s))) return true;
    if (rule.rolloutPercent !== undefined) return bucket(name, ctx.userId) < rule.rolloutPercent;
    return registry[name].defaultEnabled;
  }
}

export function expiredToggles(today = new Date()): ToggleName[] {
  return (Object.keys(registry) as ToggleName[]).filter((name) => {
    const expires = registry[name].expires;
    return expires !== undefined && new Date(expires) < today;
  });
}
```

تستخدم صفحة الدفع المبدّل في مكان واحد بالضبط: حيث تختار أي تدفق دفع تبني. ويستلم كل ما بعدها كائن [الاستراتيجية](../الاستراتيجية/) ولا ينظر أبدًا إلى المبدّلات، ما يمنع الشرط من الانتشار عبر قاعدة الكود.

```typescript
// src/checkout/payment-flow.ts
import { ToggleRouter, type ToggleContext } from "../toggles/router.js";

export interface Cart { id: string; totalCents: number }
export interface PaymentInstruction { method: "card" | "gift-card"; amountCents: number }

export interface PaymentFlow {
  plan(cart: Cart, giftCardBalanceCents: number): PaymentInstruction[];
}

const singleCardFlow: PaymentFlow = {
  plan: (cart) => [{ method: "card", amountCents: cart.totalCents }],
};

const splitPaymentFlow: PaymentFlow = {
  plan(cart, giftCardBalanceCents) {
    const fromGiftCard = Math.min(giftCardBalanceCents, cart.totalCents);
    const remainder = cart.totalCents - fromGiftCard;
    const steps: PaymentInstruction[] = [];
    if (fromGiftCard > 0) steps.push({ method: "gift-card", amountCents: fromGiftCard });
    if (remainder > 0) steps.push({ method: "card", amountCents: remainder });
    return steps;
  },
};

export async function preparePayment(
  cart: Cart,
  ctx: ToggleContext,
  toggles: ToggleRouter,
  lookupGiftCardBalance: (userId: string) => Promise<number>,
): Promise<PaymentInstruction[]> {
  // Toggle point 1 (release toggle): which flow?
  const flow = toggles.isEnabled("checkout.split-payments", ctx) ? splitPaymentFlow : singleCardFlow;

  // Toggle point 2 (ops toggle): skip the costly lookup when operations has switched it off.
  const balance = toggles.isEnabled("checkout.gift-card-balance-lookup", ctx)
    ? await lookupGiftCardBalance(ctx.userId)
    : 0;

  return flow.plan(cart, balance);
}

// Rollout: employees first, then 5% of customers, adjusted at run time.
const toggles = new ToggleRouter({
  "checkout.split-payments": { allowSegments: ["employees"], rolloutPercent: 5 },
});

const instructions = await preparePayment(
  { id: "cart-8812", totalCents: 12_450 },
  { userId: "user-3391", segments: ["employees"] },
  toggles,
  async () => 5_000,
);
console.log(instructions); // gift card for 5000, card for 7450
```

تستطيع مهمة CI استدعاء `expiredToggles()` وإفشال البناء، أو فتح تذكرة، حين يعيش مبدّل إصدار بعد تاريخ انتهائه. وهذا يحوّل التنظيف من نوايا حسنة إلى التزام مرئي.

## متى تستخدمه

- تمارس التطوير القائم على الجذع أو التكامل المستمر وتحتاج دمج الميزات غير المنتهية بأمان.
- تريد إصدار ميزة لمجموعة جزئية من المستخدمين أولًا (الموظفين، أو مختبري بيتا، أو نسبة صغيرة) وتوسيعها تدريجيًا.
- يحدد العمل مواعيد الإطلاق وينبغي ألا تتطلب نشرًا في وقت محدد.
- تحتاج مفتاح قتل سريعًا لميزة خطرة أو مكلفة، أسرع من نشر تراجع.
- تجري تجارب تقارن متغيرات ميزة على مستخدمين حقيقيين.
- بعض الميزات متاحة فقط لخطط، أو عملاء، أو مناطق معينة (مبدّلات الصلاحيات).

## متى لا تستخدمه

- بديلًا عن نظام إعدادات حقيقي أو نموذج استحقاقات. إن كان «مبدّل» سيعيش إلى الأبد ويقود الفوترة، فنمذجه إعدادات منتج بملكية لائقة، انظر [التهيئة الخارجية](../التهيئة-الخارجية/).
- لإعادات الكتابة الهيكلية الكبيرة المنتشرة عبر ملفات كثيرة. فضّل [التفرع بالتجريد](../التفرع-بالتجريد/)، واستخدم مبدّلًا واحدًا عند نقطة التبديل الوحيدة للتجريد بدلًا من عشرات الفحوص المتناثرة.
- حين لا تستطيع الالتزام بإزالة مبدّلات الإصدار. قاعدة كود بمئات المبدّلات القديمة أصعب فهمًا واختبارًا من واحدة بفروع طويلة العمر.
- للتغييرات التي لا تستطيع التعايش، مثل تغيير مخطط قاعدة بيانات غير متوافق. تبدّل المبدّلات الكود، لا البيانات؛ استخدم [التوسيع والتقليص](../التوسيع-والتقليص/) لجانب البيانات.
- للتغييرات الضئيلة منخفضة المخاطر التي يمكن شحنها ببساطة. ليس كل إصلاح علة يحتاج علمًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يفصل النشر عن الإصدار؛ يُشحن الكود باستمرار | يضيف كل مبدّل مسارات كود، وتنمو التركيبات بسرعة |
| طرح تدريجي وتراجع فوري دون إعادة نشر | تتراكم المبدّلات القديمة دينًا تقنيًا |
| يدع العمل غير المنتهي يُدمج يوميًا، متجنبًا الفروع طويلة العمر | يعتمد السلوك في الإنتاج على حالة وقت التشغيل، ما يعقّد التصحيح |
| يمكّن التجارب، وإصدارات بيتا، والميزات لكل عميل | تصبح خدمة المبدّلات اعتمادية يجب أن تكون سريعة ومتاحة |
| يعطي العمليات مفتاح قتل للميزات المكلفة أو الخطرة | قد تسبب إعادة استخدام مبدّل أو إساءة ضبطه حوادث شديدة |

التوتر المحوري بين المرونة والتعقيد. يشتري لك كل مبدّل تحكمًا في توقيت الإصدار والمخاطر، ويحمّلك مسار كود إضافيًا للاختبار، والفهم، والحذف في النهاية. و[الدين التقني](https://en.wikipedia.org/wiki/Technical_debt) سهل الرؤية مبدئيًا وسهل النسيان عمليًا. عامل مبدّلات الإصدار مخزونًا بكلفة حمل: أعطِ كلًّا منها مالكًا وتاريخ انتهاء، وأبقِ عدد الجارية صغيرًا، واحذفها حالما تُشغّل الميزة بالكامل. والحكاية التحذيرية خسارة التداول لدى Knight Capital عام 2012 البالغة نحو $440 مليونًا، حين فعّل علم أُعيد توظيفه كودًا قديمًا خاملًا على خادم لم يستلم النشر الجديد.

## ملاحظات التنفيذ

- **أبقِ نقاط المبدّلات عند الحواف.** قرر مرة، قرب نقطة الدخول، ومرر كائن استراتيجية أو إعدادات إلى الداخل. فحوص `if (flags.x)` المتناثرة صعبة الإزالة.
- **اجعل المبدّلات منمّطة.** يلتقط اتحاد من الأسماء المعروفة، كما أعلاه، الأخطاء المطبعية ويساعد الإزالة.
- **وزّع على الدلاء بحتمية.** جزّئ معرّف المستخدم مع اسم المبدّل، حتى تكون تجربة المستخدم مستقرة عبر الطلبات ومستقلة بين المبدّلات. وتجنب `Math.random()` لعمليات الطرح الموجهة للمستخدمين.
- **قيّم محليًا، وحدّث بلا تزامن.** اجلب القواعد في الخلفية وقيّم في الذاكرة، حتى لا تبطئ خدمة مبدّلات بطيئة الطلبات أبدًا. وعرّف افتراضيات آمنة لحين تعذر الوصول إلى الخدمة.
- **اختبر الحالتين.** شغّل مجموعة الاختبارات بالمبدّلات التي توشك أن تُصدر مشغلة، وكذلك بافتراضيات الإنتاج. وتجنب اختبار كل التركيبات؛ اختبر التي ستشغّلها فعلًا.
- **لا تعد استخدام اسم مبدّل أبدًا.** أحِله إلى التقاعد وأنشئ واحدًا جديدًا؛ هذا بالضبط الإخفاق الذي أضر بـKnight Capital.
- **دقّق التغييرات.** سجّل من غيّر أي مبدّل ومتى. تغييرات المبدّلات تغييرات إنتاج.
- **ميّز التقنيات ذات الصلة.** يوجّه [إصدار الكناري](../إصدار-الكناري/) جزءًا من الحركة إلى نشر جديد للخدمة كلها؛ ويوجّه مبدّل الميزة المستخدمين إلى مسار كود داخل النشر نفسه. ويشغّل [الإطلاق المظلم](../الإطلاق-المظلم/) كودًا جديدًا في الإنتاج دون إظهار نتائجه للمستخدمين، كثيرًا باستخدام مبدّل لذلك.

## استخدامات معروفة

- وصفت Flickr وEtsy استخدام أعلام الميزات للنشر باستمرار من جذع واحد نحو 2009 إلى 2011.
- يتحكم نظام Gatekeeper لدى Facebook في أي المستخدمين يرون أي الميزات، وهو موصوف في «Rapid release at massive scale» (2017).
- تشمل خدمات المبدّلات التجارية ومفتوحة المصدر LaunchDarkly، وUnleash، وFlagsmith، وSplit، وConfigCat، ومدير الميزات في Azure App Configuration.
- يعرّف OpenFeature، وهو مشروع لدى Cloud Native Computing Foundation، واجهة برمجية محايدة تجاه البائعين وحزم SDK لتقييم أعلام الميزات.

## أنماط ذات صلة

- [التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/): مبدّلات الإصدار هي ما يجعل الجذع المشترك الواحد عمليًا.
- [التسليم المستمر](../التسليم-المستمر/): تفصل المبدّلات نشر الكود عن إصدار الميزات.
- [إصدار الكناري](../إصدار-الكناري/): يكشف نشرًا جديدًا لجزء من الحركة؛ وتكشف المبدّلات مسار كود داخل نشر.
- [الإطلاق المظلم](../الإطلاق-المظلم/): يشغّل كودًا جديدًا بشكل غير مرئي في الإنتاج، كثيرًا ما يُبدّل بمبدّل.
- [اختبار A/B](../اختبار-a-b/): يستخدم مبدّلات التجارب لإسناد المستخدمين إلى متغيرات وقياس النتائج.
- [التفرع بالتجريد](../التفرع-بالتجريد/): للاستبدالات الكبيرة، يستخدم مبدّلًا واحدًا عند تجريد واحد.
- [التهيئة الخارجية](../التهيئة-الخارجية/): الفكرة الأوسع لتغيير السلوك دون إعادة البناء.
- [الاستراتيجية](../الاستراتيجية/): يبقي السلوك المبدّل خلف واجهة حتى يبقى الشرط في مكان واحد.

## المراجع وقراءات إضافية

- Pete Hodgson، «Feature Toggles (aka Feature Flags)»، martinfowler.com، 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Martin Fowler، «FeatureFlag»، martinfowler.com. <https://martinfowler.com/bliki/FeatureFlag.html>
- Paul Hammant ومساهمون، «Feature Flags»، trunkbaseddevelopment.com. <https://trunkbaseddevelopment.com/feature-flags/>
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Microsoft، «Progressive experimentation with feature flags»، Microsoft Learn. <https://learn.microsoft.com/en-us/devops/operate/progressive-experimentation-feature-flags>
- OpenFeature، «OpenFeature Specification». <https://openfeature.dev/specification/>
- Chuck Rossi، «Rapid release at massive scale»، Engineering at Meta، 2017. <https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- U.S. Securities and Exchange Commission، أمر في قضية Knight Capital Americas LLC، Release No. 34-70694، 2013.
- ويكيبيديا، «Knight Capital Group». <https://en.wikipedia.org/wiki/Knight_Capital_Group>
- ويكيبيديا، «Feature toggle». <https://en.wikipedia.org/wiki/Feature_toggle>
