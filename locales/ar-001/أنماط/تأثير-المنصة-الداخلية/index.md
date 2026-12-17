---
title: تأثير المنصة الداخلية
slug: تأثير-المنصة-الداخلية
category: anti-patterns
kind: anti-pattern
summary: يُجعل نظام قابلًا للإعداد إلى حد أنه يتحول إلى نسخة أبطأ وأضعف من المنصة التي بُني عليها.
aliases:
  - تأثير المنصة الداخلية
  - المنصة الداخلية
  - Inner-Platform Effect
  - Inner Platform
tags:
  - over-engineering
  - configurability
  - abstraction
  - maintainability
related:
  - تأثير-النظام-الثاني
  - إعادة-اختراع-العجلة
  - محرك-القواعد
  - نموذج-الكيان-والسمة-والقيمة
  - الترميز-الثابت
  - العمومية-التخمينية
  - المفسّر
  - التهيئة-الخارجية
---
# تأثير المنصة الداخلية

## ملخص

يحدث تأثير المنصة الداخلية حين يجعل فريق تطبيقًا قابلًا للتخصيص، وعامًا، و«يستطيع أي أحد تغييره دون نشر» إلى حد أن التطبيق ينمّي نظام أنواعه، ولغة استعلامه، وتدفق تحكمه، وفي النهاية لغة برمجته بلا مصحِّح. والنتيجة نسخة طبق الأصل من المنصة التي يعمل عليها (قاعدة البيانات، أو اللغة، أو نظام التشغيل)، إلا أنها أبطأ، وأقل أمانًا، وبلا أدوات، ولا يفهمها إلا من بنوها. فتنتهي بكتابة البرامج مجددًا، لكن بلغة أسوأ.

## أسماء أخرى

المنصة الداخلية (Inner Platform). يأتي الاسم من Alex Papadimoulis، الذي وصفه في The Daily WTF في أبريل 2006 بأنه نتيجة «تصميم نظام قابل للتخصيص إلى حد أنه ينتهي نسخة رديئة من المنصة التي صُمم بها». والفكرة أقدم من الاسم: يمزح [قانون Greenspun العاشر](https://en.wikipedia.org/wiki/Greenspun%27s_tenth_rule) بأن أي برنامج C أو Fortran معقد بما يكفي يحتوي تنفيذًا ارتجاليًا، محددًا بشكل غير رسمي، مليئًا بالأخطاء، وبطيئًا لنصف Common Lisp. ومن الملاحظات ذات الصلة «الترميز اللين» ومشكلة «الإعداد الذي صار لغة».

## الأعراض

- **جدول اسمه `Tables` أو `Fields`.** يصف مخطط قاعدة البيانات مخططًا: أعمدة `entity` و`attribute` و`value`، أو جدول `custom_fields` تقرأ عبره كل ميزة. وهذا [نموذج الكيان والسمة والقيمة](../نموذج-الكيان-والسمة-والقيمة/) مستخدمًا حيث تكفي جداول حقيقية.
- **إعداد بتدفق تحكم.** ملفات JSON أو YAML (YAML Ain't Markup Language) تحتوي `if`، و`and`، و`or`، وحلقات، وإسناد متغيرات، أو مراجع إلى مدخلات إعداد أخرى. وحالما يكون للإعداد شروط، فهو كود بلا مترجم.
- **مقيّم تعابير منزلي.** في مكان ما توجد دالة تتجول في شجرة عقد `{ op: "gt", left: ..., right: ... }`. نمّت دوال نصوص الربع الماضي وحساب تواريخ هذا الربع.
- **«يستطيع مستخدمو الأعمال تغييره» ولا يفعل ذلك أحد خارج الهندسة أبدًا.** ملاحظة Papadimoulis الرئيسية: يصبح التخصيص معقدًا إلى حد أن مبرمجًا فقط يستطيع تعديله. ولا تصل الخدمة الذاتية الموعودة أبدًا.
- **ميزات كانت لدى المنصة، أعيد بناؤها.** أنظمة صلاحيات مخصصة فوق منح قاعدة البيانات، وسجلات معاملات مخصصة فوق معاملات قاعدة البيانات، وفحص أنواع مخصص فوق أنواع اللغة.
- **أخطاء كانت الأدوات ستلتقطها.** الأخطاء المطبعية في أسماء حقول القواعد تفشل وقت التشغيل في الإنتاج، لأن لا مترجم، ولا أداة فحص، ولا مشغّل اختبارات يفهم اللغة الداخلية.
- **التصحيح بعبارات الطباعة في قاعدة البيانات.** لا تستطيع وضع نقطة توقف داخل قاعدة، فيضيف المطورون صفوف تسجيل إلى جدول.

## الأسباب

- **رغبة حقيقية في تجنب النشر.** كانت الإصدارات بطيئة ومؤلمة، فنقل الفريق المنطق إلى حيث يمكن تغييره دون إصدار. وتبقى المشكلة الكامنة (التسليم البطيء) دون حل بينما ينمو الالتفاف.
- **تنويع متوقع لم يصل قط.** يتخيل المصممون كل قاعدة مستقبلية ممكنة ويبنون محركًا عامًا للتعبير عنها كلها. وهذه [العمومية التخمينية](../العمومية-التخمينية/) على مستوى معماري.
- **عدم الثقة بالمطورين أو بعمليات التغيير.** «سندع العمل يعدّه» أحيانًا طريقة للالتفاف حول عملية موافقة بطيئة للكود.
- **جاذبية المشكلة الفوقية.** بناء محرك عام أكثر إثارة من بناء قاعدة الخصم الخامسة. ويصف [تأثير النظام الثاني](../تأثير-النظام-الثاني/) لـFred Brooks رغبة ذات صلة في تضمين كل فكرة دفعة واحدة.
- **الجهل بالمنصة.** الفريق الذي لا يعرف أن قاعدة البيانات تدعم أعمدة JSON، أو قيود الفحص، أو العروض سيبني تلك الأشياء مجددًا في التطبيق.
- **انجراف تدريجي.** يبدأ علمًا، فيصبح قائمة أعلام، فيصبح شرطًا، ثم شرطًا بـ`and`، ثم شروطًا متداخلة، ثم متغيرات. ولا تبدو أي خطوة منفردة بناءً للغة.

## العواقب

- **تفقد أدوات المنصة.** المترجمات، وفاحصات الأنواع، وتنقّل IDE (بيئة التطوير المتكاملة)، وأدوات إعادة الهيكلة، والمصحِّحات، والمحلّلات، وأطر الاختبار، وفروق مراجعة الكود، وتاريخ الإصدارات كلها تعمل على الكود. ولا يعمل أيٌّ منها على صفوف في جدول `rules`.
- **الأداء يعاني.** تمر كل عملية عبر مفسّر يعمل هو نفسه على المنصة. واستعلام EAV (الكيان والسمة والقيمة) الذي كان سيكون بحثًا مفهرسًا واحدًا يصبح عشرات الانضمامات الذاتية التي لا يستطيع مخطط الاستعلامات تحسينها.
- **السلامة ذهبت.** المفاتيح الأجنبية، وقيود الفحص، والأنواع التي كانت قاعدة البيانات أو المترجم ستفرضها يجب إعادة تنفيذها يدويًا، وعادةً لا تُنفذ.
- **الخبراء وحدهم يستطيعون تغييره.** ليس للغة الداخلية توثيق، ولا Stack Overflow، ولا رسائل خطأ تستحق القراءة. وتتركز المعرفة في شخص أو اثنين، وهو ما يغذي ديناميكية [المطوّر البطل](../المطوّر-البطل/).
- **التغيير أخطر، لا أكثر أمانًا.** تغيير إعداد يتجاوز مراجعة الكود والاختبارات قد يُسقط الإنتاج بسهولة نشر سيئ، بوضوح أقل.
- **المنصة الداخلية تواصل النمو.** تُضاف كل ميزة مفقودة (الحلقات، والدوال، ومعالجة الأخطاء) عند الطلب. ومع وقت كافٍ، تتقارب نحو لغة عامة الغرض، مصممة بالصدفة.

## مثال

يريد متجر إلكتروني أن ينشئ التسويق العروض الترويجية دون الهندسة. فيبني الفريق «محرك قواعد عروض» تُخزَّن فيه القواعد وثائق JSON بلغة تعابير صغيرة.

```typescript
type Expr =
  | { op: "literal"; value: number | string | boolean }
  | { op: "field"; path: string }
  | { op: "var"; name: string }
  | { op: "gt" | "lt" | "eq"; left: Expr; right: Expr }
  | { op: "and" | "or"; args: Expr[] }
  | { op: "mul" | "add" | "sub"; left: Expr; right: Expr }
  | { op: "if"; cond: Expr; then: Expr; else: Expr }
  | { op: "let"; name: string; value: Expr; body: Expr }
  | { op: "sum"; listPath: string; itemExpr: Expr };

interface PromotionRow { id: string; name: string; active: boolean; discountExpr: Expr }

type Scope = Record<string, unknown>;

function lookup(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (acc, key) => (acc as Record<string, unknown> | undefined)?.[key],
    obj,
  );
}

// The interpreter grows a new case every sprint.
function evaluate(expr: Expr, ctx: unknown, scope: Scope = {}): unknown {
  switch (expr.op) {
    case "literal": return expr.value;
    case "field": return lookup(ctx, expr.path);
    case "var": return scope[expr.name];
    case "gt": return Number(evaluate(expr.left, ctx, scope)) > Number(evaluate(expr.right, ctx, scope));
    case "lt": return Number(evaluate(expr.left, ctx, scope)) < Number(evaluate(expr.right, ctx, scope));
    case "eq": return evaluate(expr.left, ctx, scope) === evaluate(expr.right, ctx, scope);
    case "and": return expr.args.every((a) => Boolean(evaluate(a, ctx, scope)));
    case "or": return expr.args.some((a) => Boolean(evaluate(a, ctx, scope)));
    case "mul": return Number(evaluate(expr.left, ctx, scope)) * Number(evaluate(expr.right, ctx, scope));
    case "add": return Number(evaluate(expr.left, ctx, scope)) + Number(evaluate(expr.right, ctx, scope));
    case "sub": return Number(evaluate(expr.left, ctx, scope)) - Number(evaluate(expr.right, ctx, scope));
    case "if": return evaluate(expr.cond, ctx, scope) ? evaluate(expr.then, ctx, scope) : evaluate(expr.else, ctx, scope);
    case "let": return evaluate(expr.body, ctx, { ...scope, [expr.name]: evaluate(expr.value, ctx, scope) });
    case "sum": {
      const items = (lookup(ctx, expr.listPath) as unknown[] | undefined) ?? [];
      return items.reduce<number>((total, item) => total + Number(evaluate(expr.itemExpr, item, scope)), 0);
    }
  }
}

// "Gold customers get 10% off carts over $100", as stored in the database.
const goldTenPercent: PromotionRow = {
  id: "promo-17",
  name: "Gold 10%",
  active: true,
  discountExpr: {
    op: "let",
    name: "subtotal",
    value: { op: "sum", listPath: "items", itemExpr: { op: "mul", left: { op: "field", path: "qty" }, right: { op: "field", path: "priceCents" } } },
    body: {
      op: "if",
      cond: { op: "and", args: [
        { op: "eq", left: { op: "field", path: "customer.tier" }, right: { op: "literal", value: "gold" } },
        { op: "gt", left: { op: "var", name: "subtotal" }, right: { op: "literal", value: 10_000 } },
      ] },
      then: { op: "mul", left: { op: "var", name: "subtotal" }, right: { op: "literal", value: 0.1 } },
      else: { op: "literal", value: 0 },
    },
  },
};

const cart = { customer: { tier: "gold" }, items: [{ sku: "KETTLE", qty: 1, priceCents: 12_000 }] };
console.log(evaluate(goldTenPercent.discountExpr, cart)); // 1200
```

كود TypeScript نفسه لا بأس به. والمشكلة ما صار إليه: Lisp صغيرة بـ`let`، و`if`، و`sum`، مخزنة JSON. لم يكتب أحد في التسويق واحدة منها يدويًا قط؛ يكتبها المهندسون، ويلصقونها في شاشة إدارة، ويأملون. وخطأ مطبعي في `"customer.tier"` ينتج بصمت `undefined`، فلا تُطلق القاعدة أبدًا ولا يلاحظ أحد حتى يشتكي عميل. ولا اختبارات وحدات للقواعد، ولا فرق في مراجعة الكود، ولا طريقة لإيجاد كل قاعدة تقرأ `customer.tier` قبل إعادة تسميتها. وطلب الربع القادم («في أيام العمل فقط، ولا يُجمع مع الشحن المجاني») يعني إضافة دوال تواريخ ومفهوم ترتيب القواعد إلى المفسّر. والمحرك يعيد تنفيذ المتغيرات، والشروط، والتكرار أصلًا، التي امتلكتها TypeScript طوال الوقت.

## الحل بعد إعادة الهيكلة

أعد المنطق إلى اللغة المضيفة، واجعل المعاملات فقط قابلة للإعداد. اسأل ما الذي يتغير فعلًا من أسبوع لآخر. عادةً تكون مجموعة صغيرة من الأرقام والقوائم (العتبات، والنسب، والفئات المؤهلة، والتواريخ)، بينما تتغير أشكال القواعد نادرًا وتستحق مراجعة كود حين تتغير.

```typescript
interface CartItem { sku: string; qty: number; priceCents: number }
interface Cart { customerTier: "standard" | "silver" | "gold"; items: CartItem[] }

const subtotalOf = (cart: Cart): number =>
  cart.items.reduce((sum, i) => sum + i.qty * i.priceCents, 0);

// Each promotion kind is ordinary, typed, tested code.
interface Promotion {
  readonly id: string;
  discountCents(cart: Cart, now: Date): number;
}

interface TierThresholdParams {
  id: string;
  tiers: ReadonlyArray<Cart["customerTier"]>;
  minSubtotalCents: number;
  percentOff: number;
  validFrom: Date;
  validUntil: Date;
}

class TierThresholdPromotion implements Promotion {
  constructor(private readonly p: TierThresholdParams) {
    if (p.percentOff <= 0 || p.percentOff > 50) throw new RangeError(`percentOff out of range for ${p.id}`);
  }
  get id(): string { return this.p.id; }
  discountCents(cart: Cart, now: Date): number {
    if (now < this.p.validFrom || now > this.p.validUntil) return 0;
    if (!this.p.tiers.includes(cart.customerTier)) return 0;
    const subtotal = subtotalOf(cart);
    return subtotal > this.p.minSubtotalCents ? Math.round((subtotal * this.p.percentOff) / 100) : 0;
  }
}

// Marketing edits parameters through a validated form; engineers add new kinds in code.
type PromotionConfig = { kind: "tier-threshold" } & Omit<TierThresholdParams, "validFrom" | "validUntil"> & {
  validFrom: string;
  validUntil: string;
};

function buildPromotion(cfg: PromotionConfig): Promotion {
  switch (cfg.kind) {
    case "tier-threshold":
      return new TierThresholdPromotion({ ...cfg, validFrom: new Date(cfg.validFrom), validUntil: new Date(cfg.validUntil) });
  }
}

const promo = buildPromotion({
  kind: "tier-threshold", id: "promo-17", tiers: ["gold"],
  minSubtotalCents: 10_000, percentOff: 10,
  validFrom: "2026-11-01T00:00:00Z", validUntil: "2026-12-31T23:59:59Z",
});
const cart: Cart = { customerTier: "gold", items: [{ sku: "KETTLE", qty: 1, priceCents: 12_000 }] };
console.log(promo.discountCents(cart, new Date("2026-12-01T12:00:00Z"))); // 1200
```

أنواع العروض عائلة [الاستراتيجية](../الاستراتيجية/): كلٌّ منها صنف يتحقق منه المترجم، ويستطيع IDE التنقل فيه، ويغطيه اختبار وحدة. والسطح القابل للإعداد سجل مُنمَّط بتحقق عند الحد، يستطيع التسويق تحريره حقًا، لأنه يطلب «الفئات»، و«الحد الأدنى»، و«النسبة» بدلًا من شجرة تعابير. وحين يطلب التسويق نوعًا جديدًا من العروض، يضيف مهندس صنفًا في عصر واحد ويُشحن عبر خط الإنتاج العادي. وإن كانت عمليات النشر أبطأ من أن يبدو ذلك مقبولًا، فأصلح [خط أنابيب النشر](../خط-أنابيب-النشر/) بدلًا من الالتفاف حوله.

كيف تصل إلى هناك من منصة داخلية قائمة:

1. **اجرد ما تفعله القواعد فعلًا.** استعلم جدول القواعد وجمّع حسب الشكل. وستجد عادةً حفنة من الأنماط المميزة بمعاملات مختلفة.
2. **اكتب كل نمط صنفًا أو دالة**، باختبارات توصيف تشغّل كل قاعدة قائمة عبر المفسّر والكود الجديد معًا وتقارن النتائج.
3. **رحّل الصفوف إلى سجلات معاملات**، شكلًا شكلًا، واحذف ميزات المفسّر حين يختفي آخر مستخدم لها.
4. **أبقِ مخرج طوارئ فقط إن كان مستخدمًا.** إن كانت قاعدة أو اثنتان فريدتين حقًا، فاكتبهما كودًا أيضًا.
5. **انقل الإعداد الحقيقي المتبقي** (مفاتيح الميزات، والعتبات) إلى [التهيئة الخارجية](../التهيئة-الخارجية/) أو نظام [مفتاح الميزة](../مفتاح-الميزة/)، المصممين للقيم، لا للمنطق.

## متى تستخدمه

هناك حالات يكون فيها بناء منصة داخل منصتك هو المنتج، أو تكون الكلفة مبررة:

- **أنت تبني منصة.** صيغ جداول البيانات، وبناة سير العمل، وأدوات البرمجة منخفضة الكود، وأنظمة تعديل الألعاب منصات داخلية عمدًا؛ مستخدموها هم العملاء، ويستثمر الفريق في محرر، وتوثيق، ورسائل خطأ، وقصة اختبار.
- **يجب عزل كود غير موثوق أو من طرف ثالث.** لغة مقيدة لا تستطيع لمس إلا ما تكشفه (كما صُممت منصة Java لتفعل من أجل قابلية النقل والعزل) أكثر أمانًا من تشغيل كود مضيف اعتباطي.
- **يوجد جمهور خبراء مجال حقيقي ولوحظ يستخدمها.** خبراء التأمين الاكتواريون أو متخصصو الضرائب الذين يصونون مئات القواعد يستطيعون تبرير [محرك القواعد](../محرك-القواعد/) أو [لغة خاصة بالمجال](https://en.wikipedia.org/wiki/Domain-specific_language)، خصوصًا واحدة جاهزة ناضجة بأدوات.
- **قابلية النقل عبر مضيفين مختلفين جدًا.** طبقة تجريد فوق خدمات منخفضة المستوى مربكة أو غير قابلة للنقل قد تستحق منصة داخلية رقيقة، ما دامت تبقى رقيقة.

## متى لا تستخدمه

- **حين يكون المهندسون الوحيدين الذين يحرّرون «الإعداد».** حينها هو كود بلغة أسوأ. اكتبه باللغة الحقيقية.
- **حين يكون الدافع تجنب النشر البطيء.** أصلح عملية الإصدار؛ فخط أنابيب أسرع يساعد كل تغيير، بينما لا يساعد محرك القواعد إلا التغييرات التي يستطيع التعبير عنها.
- **حين توفر قاعدة البيانات الميزة أصلًا.** استخدم جداول، وأعمدة، وقيودًا، وأعمدة JSON حقيقية قبل اختراع مخطط EAV.
- **حين يكون التنويع حفنة من المعاملات.** سجل إعداد مُنمَّط يكفي. والإخفاق المعاكس، [الترميز الثابت](../الترميز-الثابت/) لكل عتبة، سيئ أيضًا، لكن العلاج معاملات، لا لغة.
- **حين لا تستطيع تحمل أدوات اللغة الداخلية.** دون محرر، وتحقق، واختبارات، وإدارة إصدارات، ستكلف المنصة الداخلية أكثر من الكود الذي استبدلته.

## أنماط ذات صلة

- [تأثير النظام الثاني](../تأثير-النظام-الثاني/): الرغبة في بناء النسخة العامة الشاملة لكل شيء؛ وكثيرًا ما تصل المنصات الداخلية جزءًا من نظام ثانٍ.
- [إعادة اختراع العجلة](../إعادة-اختراع-العجلة/): إعادة بناء مكتبة أو أداة قائمة. وتأثير المنصة الداخلية الحالة الخاصة حيث العجلة التي تعيد اختراعها هي المنصة التي تقف عليها.
- [محرك القواعد](../محرك-القواعد/): النسخة المشروعة المتعمدة من لغة قواعد داخلية. والفرق النية، والجمهور، والاستثمار في الأدوات.
- [نموذج الكيان والسمة والقيمة](../نموذج-الكيان-والسمة-والقيمة/): المنصة الداخلية بنكهة قاعدة البيانات، بمخطط مخزن بيانات.
- [الترميز الثابت](../الترميز-الثابت/): الطرف المعاكس؛ والوسط السليم كود للمنطق وإعداد للقيم.
- [العمومية التخمينية](../العمومية-التخمينية/): رائحة الكود لبناء مرونة لم يطلبها أحد، والتي تجسدها المنصات الداخلية على مستوى النظام.
- [المفسّر](../المفسّر/): نمط التصميم الذي تعيد المنصة الداخلية اختراعه عادةً، كثيرًا دون علم.
- [التهيئة الخارجية](../التهيئة-الخارجية/): حيث تنتمي القيم التي تتغير فعلًا حسب البيئة أو مع الوقت.

## المراجع وقراءات إضافية

- Alex Papadimoulis، «The Inner-Platform Effect»، The Daily WTF، 21 أبريل 2006. المقال الذي سمّى النمط المضاد. <https://thedailywtf.com/articles/The_Inner-Platform_Effect>
- Wikipedia، «Inner-platform effect». <https://en.wikipedia.org/wiki/Inner-platform_effect>
- Wikipedia، «Entity–attribute–value model». <https://en.wikipedia.org/wiki/Entity%E2%80%93attribute%E2%80%93value_model>
- Wikipedia، «Greenspun's tenth rule». <https://en.wikipedia.org/wiki/Greenspun%27s_tenth_rule>
- Frederick P. Brooks Jr.، *The Mythical Man-Month: Essays on Software Engineering*، طبعة الذكرى السنوية، Addison-Wesley، 1995. مقال «The Second-System Effect» عن الانجذاب نحو التصاميم المفرطة العمومية.
- William J. Brown وRaphael C. Malveau وHays W. «Skip» McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998.
- Martin Fowler، *Domain-Specific Languages*، Addison-Wesley، 2010. متى تستحق لغة مضمّنة أو خارجية البناء، وكيف تبقيها صغيرة.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يغطي Speculative Generality وإعادات الهيكلة التي تزيل المرونة غير المستخدمة. <https://refactoring.com/>
- Bill Karwin، *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*، Pragmatic Bookshelf، 2010. يصف فصله عن Entity-Attribute-Value شكل هذه المشكلة في قواعد البيانات.
