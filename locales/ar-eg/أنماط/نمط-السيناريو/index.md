---
title: نمط السيناريو
slug: نمط-السيناريو
category: testing
kind: pattern
summary: مذج اختبارات القبول المؤتمتة فاعلين يستخدمون قدرات لأداء مهام وطرح أسئلة، حتى تصف الاختبارات أهداف المستخدمين وتتوسع أبعد من كائنات الصفحات.
aliases:
  - نمط السيناريو
  - السيناريو
  - نمط الرحلة
  - Screenplay Pattern
  - Screenplay
  - Journey Pattern
tags:
  - acceptance-testing
  - test-automation
  - bdd
  - ui-testing
related:
  - كائن-الصفحة
  - التطوير-الموجه-بالسلوك
  - بافتراض-ثم-عندما-ثم
  - الأمر
  - مبدأ-المسؤولية-الواحدة
  - مبدأ-المفتوح-المغلق
  - التركيب-بدلًا-من-الوراثة
  - التأكيد-المخصص
---
# نمط السيناريو

## ملخص

ينظم نمط السيناريو [اختبارات القبول](https://en.wikipedia.org/wiki/Acceptance_testing) المؤتمتة حول الأشخاص الذين يستخدمون النظام. للـ**فاعل** **قدرات** (تصفح الويب، واستدعاء واجهة برمجية)، ويؤدي **مهام** مكونة من **تفاعلات** أصغر، ويطرح **أسئلة** عن حالة النظام. وكل واحد منها كائن صغير أحادي الغرض، فتُقرأ الاختبارات وصفًا لما يحاول المستخدمون تحقيقه، ويُضاف السلوك الجديد بكتابة أصناف صغيرة جديدة بدلًا من تضخيم القائمة.

## أسماء أخرى

السيناريو (Screenplay). وسُمّيت النسخ المبكرة نمط الرحلة (Journey Pattern)، كما في مقال 2016 «Page Objects Refactored: SOLID Steps to the Screenplay/Journey Pattern». وقُدّم النموذج الأساسي أول مرة باسم «الأدوار، والأهداف، والمهام، والأفعال».

## الغرض

إبقاء المجموعات الكبيرة من اختبارات القبول مقروءة وقابلة للصيانة بنمذجة من يفعل ماذا ولماذا، وفصل أهداف المستخدم (المهام) عن آليات التفاعل مع واجهة بعينها (التفاعلات والقدرات).

## المشكلة

لشركة تجزئة 400 اختبار متصفح لواجهة متجرها ومكتبها الخلفي، منظمة بنمط [كائن الصفحة](../كائن-الصفحة/). وعلى مدى ثلاث سنوات، حدثت بضعة أشياء.

نما `CheckoutPage` إلى 90 دالة. بعضها إجراءات مفردة (`clickPlaceOrder`)، وبعضها سير عمل كاملة (`checkoutAsGuestWithExpressShippingAndGiftWrap`)، وبعضها حلول التفافية لاختبار واحد. ويضيف إليه كل فريق، وتعارضات الدمج روتينية، ولا أحد متأكد أي الدوال لا تزال مستخدمة. ليس للصنف سبب واحد للتغير: يتغير حين يتغير الترميز، وحين يتغير سير عمل، وحين يحتاج أحدهم تركيبة جديدة.

الاختبارات التي تتضمن شخصين محرجة. «ينشئ مدير المتجر قسيمة، ثم يطبقها عميل» يتطلب من الاختبار التلاعب بسياقي متصفح وعميل واجهة برمجية إدارية، ولا تعرف كائنات الصفحات من يتصرف. ويستغرق إعداد القسيمة عبر واجهة المكتب الخلفي 20 ثانية؛ وسيستغرق استدعاء الواجهة البرمجية الإدارية 50 ملّي ثانية، لكن كائنات الصفحات لا تعرف إلا قيادة الصفحات، فينتهي الأمر باستدعاءات الواجهة البرمجية مساعداتٍ مرتجلة مبعثرة عبر ملفات الاختبار.

وتُقرأ الاختبارات نفسها تسلسلات من عمليات الصفحات. يرى المراجعون أن أحدهم نقر «تطبيق»، لكن ليس الهدف الذي يعبّر عنه السيناريو أو المستخدم المعني. تصف هرمية كائنات الصفحات بنية واجهة المستخدم؛ وما يحتاج الاختبار وصفه سلوك الأشخاص الذين يستخدمونها.

## السياق والقوى المؤثرة

- **تنمو المجموعات.** تحتاج مئات السيناريوهات عبر فرق كثيرة تنظيمًا يتوسع دون أصناف إلهية مركزية.
- **للمستخدمين أهداف، وللواجهات عناصر.** الأهداف («شراء كوب بقسيمة») مستقرة؛ وطريقة تحقيقها على الشاشة تتغير.
- **تتضمن السيناريوهات عدة أشخاص وقنوات.** يتفاعل العملاء، والمديرون، ووكلاء الدعم عبر الويب، وتطبيقات الهاتف، والواجهات البرمجية في سيناريو واحد.
- **ينبغي أن يستخدم الإعداد أسرع قناة.** قد تُؤدى المهمة نفسها عبر الواجهة حين تكون قيد الاختبار وعبر واجهة برمجية حين تكون إعدادًا فقط.
- **المقروئية مهمة لغير المطورين.** يعتمد [التطوير الموجه بالسلوك](../التطوير-الموجه-بالسلوك/) (BDD) على اختبارات يستطيع أهل الأعمال متابعتها.
- **التجريد الأكثر يكلّف أكثر.** يقدّم نمط السيناريو أصنافًا أكثر وأصغر، ويجب أن يتعلم الفريق مفرداته.

## الحل

مذج الاختبار سيناريو، بهؤلاء المشاركين:

- **الفاعل**: شخص أو نظام خارجي يلعب دورًا في السيناريو، مثل «مورغان مدير المتجر» أو «بات العميل». والفاعلون الشيء الوحيد الذي تخاطبه الاختبارات مباشرة.
- **القدرة**: ما يدع الفاعل يتفاعل مع النظام، مغلّفًا مكتبة عميل: تحمل `BrowseTheWeb` صفحة متصفح، وتحمل `CallAnApi` عميل HTTP وبيانات اعتماد. تعطي القدرات الفاعل إمكانات دون أن يعرف تفاصيل التنفيذ.
- **التفاعل**: إجراء منخفض المستوى عبر قدرة، مثل الانتقال إلى رابط، أو نقر زر، أو إدخال نص، أو إرسال طلب POST.
- **المهمة**: نشاط على مستوى الأعمال مكوّن من تفاعلات ومهام أخرى، مثل «أضف كوبين إلى السلة» أو «طبّق القسيمة SPRING10». تُسمّى المهام على الأهداف ولا تعرف شيئًا عمّن يؤديها.
- **السؤال**: يسترجع معلومات عن حالة النظام كما يراها فاعل، مثل إجمالي السلة أو حالة طلب. وتُجري الاختبارات التأكيدات على الإجابات.

يؤدي الفاعل الأنشطة بـ`attemptsTo(...)` ويسترجع المعلومات بالإجابة عن الأسئلة. والمهام والتفاعلات كائنات [الأمر](../الأمر/) صغيرة: يفعل كلٌّ منها شيئًا واحدًا، وله وصف مقروء، ويمكن تركيبه في مهام أكبر. ولأن لكل صنف وظيفة واحدة، يتبع التصميم [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/)، ولأن السلوك الجديد يصل أصنافَ مهام أو أسئلة جديدة، يتبع [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/). ويكتسب الفاعلون السلوك عبر القدرات والتركيب، تطبيقًا لـ[التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/).

كيف يختلف هذا عن نمط [كائن الصفحة](../كائن-الصفحة/): تنظم كائنات الصفحات كود الاختبار حسب بنية واجهة المستخدم، بينما ينظمه نمط السيناريو حسب الفاعلين وأهدافهم. وليس الاثنان متنافيين. تحتفظ قواعد كود كثيرة بنمط السيناريو بوحدات صغيرة شبيهة بكائنات الصفحات (أو «أهداف») تحمل المحددات، وتستخدمها التفاعلات. وما يتغير هو مكان سير العمل: في المهام، لا في الصفحات.

## البنية

```mermaid
classDiagram
    class Actor {
        +name
        +whoCan(abilities)
        +attemptsTo(activities)
        +answer(question)
    }
    class Ability
    class BrowseTheWeb
    class CallAnApi
    class Performable {
        <<interface>>
        +performAs(actor)
    }
    class Task
    class Interaction
    class Question {
        <<interface>>
        +answeredBy(actor)
    }
    Ability <|-- BrowseTheWeb
    Ability <|-- CallAnApi
    Performable <|.. Task
    Performable <|.. Interaction
    Actor o-- Ability : has
    Actor ..> Performable : attemptsTo
    Actor ..> Question : answers
    Task o-- Performable : composed of
    Interaction ..> Ability : uses
    Question ..> Ability : uses
```

ينشئ الاختبار الفاعلين ويعطيهم القدرات. ثم يطلب من كل فاعل محاولة المهام. وتتوسع المهام إلى تفاعلات، ولا يصل إلى القدرات لمس المتصفح أو الواجهة البرمجية إلا التفاعلات والأسئلة. وأخيرًا، يطرح الاختبار على الفاعل أسئلة ويؤكد على الإجابات. وكل سهم اعتماد ضيق، ولذلك تبقى القطع صغيرة.

## مثال

هذه نواة سيناريو صغيرة عمدًا في TypeScript، تكفي لإظهار الأجزاء المتحركة. وعمليًا ستستخدم على الأرجح مكتبة مثل Serenity/JS، التي توفر المفاهيم نفسها مع التقارير، وتفاعلات مدمجة كثيرة، وتكاملات.

```typescript
// screenplay/core.ts
export interface Performable {
  performAs(actor: Actor): Promise<void>;
  toString(): string;
}

export interface Question<T> {
  answeredBy(actor: Actor): Promise<T>;
  toString(): string;
}

type AbilityClass<A> = abstract new (...args: never[]) => A;

export class Actor {
  private readonly abilities = new Map<Function, object>();

  constructor(readonly name: string, private readonly log: (line: string) => void = () => {}) {}

  whoCan(...abilities: object[]): this {
    for (const ability of abilities) this.abilities.set(ability.constructor, ability);
    return this;
  }

  abilityTo<A>(type: AbilityClass<A>): A {
    const ability = this.abilities.get(type);
    if (!ability) throw new Error(`${this.name} lacks the ability ${type.name}`);
    return ability as A;
  }

  async attemptsTo(...activities: Performable[]): Promise<void> {
    for (const activity of activities) {
      this.log(`${this.name} ${activity}`);
      await activity.performAs(this);
    }
  }

  answer<T>(question: Question<T>): Promise<T> {
    return question.answeredBy(this);
  }
}

export const task = (description: string, ...steps: Performable[]): Performable => ({
  performAs: (actor) => actor.attemptsTo(...steps),
  toString: () => description,
});
```

تغلّف القدرات مكتبات العملاء. والتفاعلات هي القابلات للأداء الوحيدة التي تستخدمها.

```typescript
// screenplay/abilities.ts
import type { Locator, Page } from "@playwright/test";
import type { Actor, Performable } from "./core";

export class BrowseTheWeb {
  private constructor(readonly page: Page) {}
  static using(page: Page) { return new BrowseTheWeb(page); }
}

export class CallAnApi {
  private constructor(private readonly baseUrl: string, private readonly token: string) {}
  static at(baseUrl: string, token: string) { return new CallAnApi(baseUrl, token); }

  async send<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const response = await fetch(new URL(path, this.baseUrl), {
      method,
      headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path} failed with ${response.status}`);
    return (await response.json()) as T;
  }
}

// A target names a UI element and knows how to find it on a page.
export interface Target { description: string; locate(page: Page): Locator }
export const target = (description: string, locate: (page: Page) => Locator): Target => ({ description, locate });

export const Navigate = {
  to: (path: string): Performable => ({
    performAs: async (actor: Actor) => { await actor.abilityTo(BrowseTheWeb).page.goto(path); },
    toString: () => `navigates to ${path}`,
  }),
};

export const Click = {
  on: (t: Target): Performable => ({
    performAs: async (actor) => { await t.locate(actor.abilityTo(BrowseTheWeb).page).click(); },
    toString: () => `clicks on ${t.description}`,
  }),
};

export const Enter = {
  theValue: (value: string) => ({
    into: (t: Target): Performable => ({
      performAs: async (actor) => { await t.locate(actor.abilityTo(BrowseTheWeb).page).fill(value); },
      toString: () => `enters "${value}" into ${t.description}`,
    }),
  }),
};
```

تتحدث المهام والأسئلة بلغة المتجر. لاحظ أن `CreateCoupon` تستخدم الواجهة البرمجية لأن إنشاء القسيمة، في هذه المجموعة، إعداد لا السلوك قيد الاختبار.

```typescript
// store/tasks.ts
import { BrowseTheWeb, CallAnApi, Click, Enter, Navigate, target } from "../screenplay/abilities";
import { task, type Performable, type Question } from "../screenplay/core";

const Product = {
  quantity: target("the quantity field", (p) => p.getByLabel("Quantity")),
  addToCart: target("the Add to cart button", (p) => p.getByRole("button", { name: "Add to cart" })),
};
const Cart = {
  couponField: target("the coupon field", (p) => p.getByLabel("Coupon code")),
  applyCoupon: target("the Apply coupon button", (p) => p.getByRole("button", { name: "Apply coupon" })),
  total: target("the cart total", (p) => p.getByTestId("cart-total")),
};

export const AddToCart = {
  item: (sku: string, quantity = 1): Performable =>
    task(`adds ${quantity} x ${sku} to the cart`,
      Navigate.to(`/products/${sku}`),
      Enter.theValue(String(quantity)).into(Product.quantity),
      Click.on(Product.addToCart)),
};

export const ApplyCoupon = {
  withCode: (code: string): Performable =>
    task(`applies coupon ${code}`,
      Navigate.to("/cart"),
      Enter.theValue(code).into(Cart.couponField),
      Click.on(Cart.applyCoupon)),
};

export const CreateCoupon = {
  called: (code: string, percentOff: number): Performable => ({
    performAs: async (actor) => {
      await actor.abilityTo(CallAnApi).send("POST", "/api/admin/coupons", { code, percentOff });
    },
    toString: () => `creates coupon ${code} for ${percentOff}% off`,
  }),
};

export const TheCartTotal: Question<string> = {
  answeredBy: async (actor) =>
    (await Cart.total.locate(actor.abilityTo(BrowseTheWeb).page).innerText()).trim(),
  toString: () => "the cart total",
};
```

يختار الاختبار فاعلين، ويعطي كلًّا منهما القدرات التي يحتاجها دوره، ويُقرأ كالسيناريو الذي سيصفه مالك منتج. وتعيد `expect.poll` في Playwright محاولة السؤال حتى تستقر الصفحة.

```typescript
// e2e/coupons.spec.ts
import { expect, test } from "@playwright/test";
import { Actor } from "../screenplay/core";
import { BrowseTheWeb, CallAnApi } from "../screenplay/abilities";
import { AddToCart, ApplyCoupon, CreateCoupon, TheCartTotal } from "../store/tasks";
import { ADMIN_TOKEN, BASE_URL } from "./config";

test("a coupon created by a manager discounts a customer's cart", async ({ page }) => {
  const morgan = new Actor("Morgan the store manager", console.log)
    .whoCan(CallAnApi.at(BASE_URL, ADMIN_TOKEN));
  const pat = new Actor("Pat the customer", console.log)
    .whoCan(BrowseTheWeb.using(page));

  await morgan.attemptsTo(CreateCoupon.called("SPRING10", 10));

  await pat.attemptsTo(
    AddToCart.item("MUG-01", 2),
    ApplyCoupon.withCode("SPRING10"),
  );

  await expect.poll(() => pat.answer(TheCartTotal)).toBe("$27.00");
});
```

يُقرأ السجل سردًا: «مورغان مدير المتجر ينشئ القسيمة SPRING10 بخصم 10%»، و«بات العميل يضيف 2 x MUG-01 إلى السلة»، و«بات العميل يطبق القسيمة SPRING10». وتحوّل الأطر على طراز Serenity هذه المعلومات بالضبط إلى تقارير توثيق حي.

إن انتقل حقل القسيمة، يتغير هدف واحد. وإن أرادت الأعمال اختبار إنشاء القسيمة عبر واجهة المكتب الخلفي، تكتب تنفيذًا ثانيًا لـ`CreateCoupon` يستخدم `BrowseTheWeb`، ويحصل `morgan` على تلك القدرة. ولا ينمو أي صنف قائم.

## متى تستخدمه

- مجموعات اختبارات قبول كبيرة، تصونها عدة فرق، حيث تضخمت كائنات الصفحات وصعب امتلاكها.
- سيناريوهات بعدة فاعلين (عميل ووكيل دعم، ومشترٍ وبائع) أو عدة قنوات (ويب، وهاتف، وواجهة برمجية) في الاختبار نفسه.
- ممارسات BDD، حيث ينبغي أن تُطابَق السيناريوهات المكتوبة بصيغة [بافتراض ثم عندما ثم](../بافتراض-ثم-عندما-ثم/) بنظافة كودًا مسمّى على أهداف المستخدم.
- مجموعات تحتاج إعدادًا سريعًا عبر الواجهات البرمجية وتحققًا واقعيًا عبر الواجهة، يُختار لكل سيناريو.
- التوثيق الحي: تريد تقارير اختبار تصف ما فعله المستخدمون، خطوة بخطوة.

## متى لا تستخدمه

- مجموعات صغيرة ببضع عشرات من اختبارات الواجهة ودور مستخدم واحد؛ كائنات الصفحات المنظمة جيدًا أبسط.
- اختبارات الوحدات والمكونات. يضيف نمط السيناريو بنية لا تؤتي ثمارها إلا في اختبارات الطرف إلى الطرف والقبول.
- فرق جديدة على أتمتة الاختبار لم تشعر بعد بألم تمدد كائنات الصفحات؛ تعلم مفردات جديدة مع الأساسيات في الوقت نفسه كثير.
- سكربتات أتمتة مؤقتة أو استكشافية لا تهم فيها الصيانة طويلة الأمد.
- حين لن يحافظ الفريق على انضباط المهام الصغيرة أحادية الغرض؛ فنمط السيناريو بمهام إلهية هو كائنات صفحات بخطوات إضافية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُقرأ الاختبارات أهداف مستخدم، بسجل سردي طبيعي | أصناف ومفاهيم أكثر من كائنات الصفحات |
| أصناف صغيرة أحادية الغرض نادرًا ما تتعارض | منحنى تعلم أشد؛ يجب تعليم المفردات |
| الفاعلون والقنوات المتعددة من الدرجة الأولى | قد يبدو التنقل بين ملفات صغيرة كثيرة غير مباشر |
| السلوك الجديد يعني أصنافًا جديدة، لا أكبر | يسهل الإفراط في الهندسة للمجموعات الصغيرة |
| تستطيع المهام تبديل القناة (واجهة أو واجهة برمجية) دون تغيير الاختبارات | تختلف الأطر في تفاصيل الواجهة البرمجية، فتنتقل المعرفة بشكل منقوص |

التوتر المحوري بين البنية والمراسم. يشتري نمط السيناريو قابلية التوسع بتقسيم كود الاختبار إلى قطع صغيرة كثيرة قابلة للتركيب، وهذا لا يؤتي ثماره إلا حين تكون المجموعة كبيرة بما يكفي لتؤلم كائنات الصفحات. تبنَّه حين تستطيع الإشارة إلى ألم ملموس (كائنات صفحات متضخمة، وسيناريوهات متعددة الفاعلين، وسير عمل مكررة)، وقدّمه تدريجيًا: سيناريوهات جديدة بأسلوب السيناريو، مع تغليف كائنات الصفحات القائمة أهدافًا أو تفاعلات، بدلًا من إعادة كتابة دفعة واحدة.

## ملاحظات التنفيذ

- **سمِّ المهام على الأهداف.** «طبّق القسيمة SPRING10» بدلًا من «املأ حقل القسيمة وانقر الزر». تصف التفاعلات الآليات؛ وتصف المهام النية.
- **أبقِ المهام خالية من التأكيدات.** تعيد الأسئلة الإجابات؛ وتقرر الاختبارات ما تتوقعه. توفر بعض الأطر تفاعل `Ensure` للتأكيدات داخل التدفق، ولا بأس بذلك ما دامت المهام نفسها خالية من التأكيدات.
- **أعطِ الفاعلين فقط القدرات التي يحتاجونها.** الفاعل العميل بلا `CallAnApi` لا يستطيع عرضًا تجاوز الواجهة التي يُفترض أن يختبرها السيناريو.
- **اجعل الأوصاف دقيقة.** يصبح `toString` لكل نشاط التقرير؛ والأوصاف الخاطئة أسوأ من لا شيء.
- **عالج الانتظار في التفاعلات والأسئلة.** أعد محاولة الأسئلة (كما مع `expect.poll`) أو ابنِ الانتظار في التفاعلات حتى تبقى المهام متزامنة من حيث الروح.
- **أعد استخدام معرفة الصفحات أهدافًا.** يمكن أن تعيش المحددات في وحدات صغيرة شبيهة بكائنات الصفحات. وذلك [كائن الصفحة](../كائن-الصفحة/) مختزل إلى نواته المفيدة.
- **استخدم الأسئلة مع مطابقات مخصصة.** يبقي [التأكيد المخصص](../التأكيد-المخصص/) فوق إجابة سؤال التحققَ مقروءًا كالمهام.
- **فضّل إطارًا راسخًا.** يضيف Serenity BDD (لـJava) وSerenity/JS (لـTypeScript) التقارير، والتوازي، وتفاعلات جاهزة كثيرة؛ والنواة المصنوعة يدويًا لا بأس بها للتعلم أو للاحتياجات الصغيرة جدًا.

## استخدامات معروفة

- أضاف Serenity BDD دعمًا أصيلًا لنمط السيناريو في Java عام 2015، ما جعل النمط معروفًا على نطاق واسع.
- ينفذ Serenity/JS النمط لـJavaScript وTypeScript، مع تكاملات لـPlaywright، وWebdriverIO، وCucumber، ومشغّلات أخرى.
- Boa Constrictor، الذي بدأه Andrew Knight، تنفيذ لنمط السيناريو في .NET.
- ScreenPy، الذي بدأه Perry Goy، تنفيذ للنمط في Python.

## أنماط ذات صلة

- [كائن الصفحة](../كائن-الصفحة/): ينظم حسب بنية الواجهة؛ وينظم نمط السيناريو حسب الفاعلين والأهداف وكثيرًا ما يعيد استخدام كائنات الصفحات أهدافًا.
- [التطوير الموجه بالسلوك](../التطوير-الموجه-بالسلوك/): الممارسة التي تنفذ اختبارات نمط السيناريو سيناريوهاتها غالبًا.
- [بافتراض ثم عندما ثم](../بافتراض-ثم-عندما-ثم/): صيغة السيناريو التي تُطابَق مهامَ إعداد، والإجراءَ قيد الاختبار، والأسئلة.
- [الأمر](../الأمر/): المهام والتفاعلات أوامر بوصف مقروء.
- [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/): المبدأ الذي دفع إلى تقسيم كائنات الصفحات إلى مهام، وتفاعلات، وأسئلة.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): يصل السلوك الجديد أصنافًا جديدة بدلًا من تعديلات على القائمة.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): يكتسب الفاعلون الإمكانات عبر القدرات بدلًا من الأصناف الأساسية.
- [التأكيد المخصص](../التأكيد-المخصص/): فحوص مقروءة على إجابات الأسئلة.

## المراجع وقراءات إضافية

- Andy Palmer وAntony Marcano وJan Molak وJohn Ferguson Smart، «Beyond Page Objects: Next Generation Test Automation with Serenity and the Screenplay Pattern»، InfoQ، 2016. <https://www.infoq.com/articles/Beyond-Page-Objects-Test-Automation-Serenity-Screenplay/>
- Antony Marcano وAndy Palmer وJohn Ferguson Smart وJan Molak، «Page Objects Refactored: SOLID Steps to the Screenplay/Journey Pattern»، DZone، 2016.
- دليل Serenity/JS، «Screenplay Pattern»، بما فيه تاريخ النمط. <https://serenity-js.org/handbook/design/screenplay-pattern/>
- توثيق Serenity BDD، «Screenplay Fundamentals». <https://serenity-bdd.github.io/docs/screenplay/screenplay_fundamentals>
- John Ferguson Smart، *BDD in Action: Behavior-Driven Development for the Whole Software Lifecycle*، الطبعة الثانية، Manning، 2023. <https://www.manning.com/books/bdd-in-action-second-edition>
- Martin Fowler، «PageObject»، martinfowler.com، 2013. <https://martinfowler.com/bliki/PageObject.html>
- ويكيبيديا، «Behavior-driven development». <https://en.wikipedia.org/wiki/Behavior-driven_development>
