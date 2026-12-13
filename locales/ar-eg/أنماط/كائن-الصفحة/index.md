---
title: كائن الصفحة
slug: كائن-الصفحة
category: testing
kind: pattern
summary: غلّف صفحة أو مكوّن واجهة مستخدم مهمًا في كائن بواجهة برمجية خاصة بالتطبيق، حتى تصف الاختبارات ما يفعله المستخدم ويراه بدلًا من كيفية إيجاد العناصر.
aliases:
  - كائن الصفحة
  - نموذج كائن الصفحة
  - سائق النافذة
  - Page Object
  - Page Object Model
  - POM
  - Window Driver
tags:
  - ui-testing
  - end-to-end-testing
  - test-automation
  - encapsulation
related:
  - نمط-السيناريو
  - الواجهة
  - الاختبار-الهش
  - الاختبار-المتقلب
  - هرم-الاختبار
  - التأكيد-المخصص
  - باني-بيانات-الاختبار
  - المركّب
---
# كائن الصفحة

## ملخص

كائن الصفحة صنف يمثل صفحة، أو جزءًا مهمًا من صفحة، في واجهة مستخدم قيد الاختبار. يكشف ما يستطيع المستخدم فعله ورؤيته هناك (`applyCoupon("SPRING10")`، و`total`، و`proceedToCheckout()`) ويخفي المحددات، والانتظارات، وآليات عناصر الواجهة اللازمة لذلك. تتحدث الاختبارات إلى كائنات الصفحات بدلًا من [نموذج كائن المستند](https://en.wikipedia.org/wiki/Document_Object_Model)، فيُصلح تغيير الترميز في صنف واحد بدلًا من كل اختبار يلمس الصفحة.

## أسماء أخرى

نموذج كائن الصفحة (Page Object Model أو POM). ويلاحظ Martin Fowler أن الفكرة أقدم من اسمها المركز على الويب؛ فقد وصفها سابقًا لتطبيقات سطح المكتب باسم سائق النافذة (Window Driver). وفي عالم اختبار الويب انتشر الاسم عبر مشروع Selenium، الذي يوصي توثيقه بالنمط منذ سنوات كثيرة.

## الغرض

إعطاء اختبارات واجهة المستخدم واجهة برمجية مستقرة كاشفة للنية فوق واجهة المستخدم، حتى تعبّر الاختبارات عن سلوك المستخدم وتنجو من تغييرات بنية الواجهة.

## المشكلة

يصون فريق اختبارات من الطرف إلى الطرف لصفحة الدفع في متجر إلكتروني. سُجلت الاختبارات الأولى أو كُتبت مباشرة على واجهة أتمتة المتصفح البرمجية:

```typescript
await page.click("#cart > div.summary > form > input.coupon");
await page.fill("#cart > div.summary > form > input.coupon", "SPRING10");
await page.click("#cart > div.summary > form > button:nth-child(3)");
await expect(page.locator("div.summary span.total-amount")).toHaveText("$45.00");
```

ستون اختبارًا تبدو هكذا. ثم يطلق التصميم تخطيطًا جديدًا للسلة: ينتقل الملخص إلى مكوّن شريط جانبي ويحصل حقل القسيمة على غلاف جديد. فيفشل أربعون اختبارًا، لا واحد منها بسبب عيب حقيقي. وإصلاحها يعني تعقب المحددات نفسها عبر أربعين ملفًا، ويختار كل شخص يصلحها بدائل مختلفة قليلًا.

وتعاني المقروئية أيضًا. لا يستطيع مدير منتج يراجع اختبارًا فاشلًا معرفة ما كان يحاول فعله. ولا مؤلفه، بعد بضعة أشهر. وتُنسخ الانتظارات وإعادات المحاولة لطلب القسيمة بشكل غير متسق، فتكون بعض الاختبارات متقلبة على أجهزة CI البطيئة وبعضها لا. ويعيد كل اختبار ترميز معرفة عن الصفحة ينبغي أن توجد في مكان واحد بالضبط.

هذه مشكلة [الاختبار الهش](../الاختبار-الهش/) بصيغتها في واجهة المستخدم: اختبارات تنكسر حين تتغير الواجهة، رغم أن السلوك لم يتغير.

## السياق والقوى المؤثرة

- **تتغير بنية واجهة المستخدم أكثر من السلوك.** تتغير التخطيطات، وأصناف CSS، ومكتبات المكونات لأسباب تصميمية؛ ويبقى «تطبيق قسيمة» كما هو لسنوات.
- **اختبارات واجهة المستخدم مكلفة.** هي بطيئة وصعبة التصحيح، فيجب أن يستحق كلٌّ منها مكانه وأن تكون صيانته رخيصة. ويبقيها [هرم الاختبار](../هرم-الاختبار/) قليلة لهذا السبب.
- **اللاتزامن في كل مكان.** تظهر العناصر متأخرة، وتُعطّل الأزرار أثناء تشغيل الطلبات، ويجعل الانتظار المهمل الاختبارات مصنعًا لـ[الاختبار المتقلب](../الاختبار-المتقلب/).
- **ينبغي أن تُقرأ الاختبارات كنية المستخدم.** ينبغي أن يستطيع من يعرف المنتج متابعة اختبار دون معرفة CSS.
- **قد يذهب التغليف بعيدًا جدًا.** كائن الصفحة الذي يؤكد النتائج أو يخفي خطوات مهمة يجعل الاختبارات معتمة.
- **الصفحات ليست الوحدة الصحيحة في التطبيقات الحديثة.** التطبيقات أحادية الصفحة تركيبات من المكونات؛ وكثيرًا ما يصبح صنف واحد لكل رابط [كائن الإله](../كائن-الإله/).

## الحل

لكل صفحة، أو كل مكوّن مهم في صفحة، اكتب صنفًا يقوم بما يلي:

1. **يستقبل سائق الأتمتة** (`Page` في Playwright، أو نسخة WebDriver) وعنصرًا جذرًا حين يمثل مكوّنًا.
2. **يملك المحددات.** يعيش كل محدد لذلك الجزء من الواجهة هنا، ويُفضّل أن يقوم على سمات مواجهة للمستخدم مثل الأدوار والتسميات، أو على معرّفات اختبار مخصصة.
3. **يكشف عمليات على مستوى المستخدم** مثل `applyCoupon(code)`، مسمّاة على ما يفعله المستخدم، لا على عناصر الواجهة المستخدمة.
4. **يكشف الحالة المرصودة** بمصطلحات المستخدم: إجمالي، أو قائمة بنود، أو رسالة خطأ.
5. **يعيد كائن الصفحة التالي** حين ينتقل إجراء، فيُقرأ الاختبار رحلة: تعيد `await cart.proceedToCheckout()` كائن `CheckoutPage`.

قاعدة Fowler التقريبية أن كائن الصفحة ينبغي أن يدع الاختبار يفعل أي شيء ويرى أي شيء يستطيعه إنسان، عبر واجهة تخفي آليات عناصر الواجهة. ويضيف توثيق Selenium إرشادًا متبنًّى على نطاق واسع: ينبغي ألا تُجري كائنات الصفحات تأكيدات بنفسها؛ بل تقدم المعلومات وتترك التحقق للاختبار. وهذا يبقي توقعات كل اختبار مرئية في الاختبار.

المشاركون:

- **الاختبار**: يصف سيناريو باستخدام كائنات الصفحات ويُجري التأكيدات.
- **كائنات الصفحات**: واحد لكل صفحة أو مكوّن رئيسي، يكشف العمليات والحالة.
- **كائنات المكونات**: كائنات صفحات لأجزاء قابلة لإعادة الاستخدام (الترويسة، وبطاقة المنتج، ونموذج العنوان)، تُجمع في كائنات صفحات أكبر في بنية شبيهة بـ[المركّب](../المركّب/).
- **السائق**: مكتبة أتمتة المتصفح، تُستخدم فقط داخل كائنات الصفحات.

كائن الصفحة [الواجهة](../الواجهة/) فوق واجهة المستخدم، متخصصة للاختبارات. ويختلف عن [نمط السيناريو](../نمط-السيناريو/)، الذي يمذج الفاعل ومهامه لا الصفحات. نشأ نمط السيناريو من ملاحظة أن كائنات الصفحات الكبيرة تنتهك مبدأ المسؤولية الواحدة؛ وتستخدم فرق كثيرة أصنافًا شبيهة بكائنات الصفحات طبقةً أدنى تحت تفاعلات السيناريو.

## البنية

```mermaid
classDiagram
    class CheckoutTest
    class CartPage {
        +open() CartPage
        +line(sku) CartLine
        +applyCoupon(code)
        +total Locator
        +proceedToCheckout() CheckoutPage
    }
    class CartLine {
        +setQuantity(n)
        +remove()
        +subtotal Locator
    }
    class CheckoutPage {
        +address AddressForm
        +placeOrder() ConfirmationPage
    }
    class AddressForm {
        +fill(address)
    }
    class ConfirmationPage {
        +orderNumber Locator
    }
    class Driver
    CheckoutTest --> CartPage
    CartPage *-- CartLine
    CartPage ..> CheckoutPage : navigates to
    CheckoutPage *-- AddressForm
    CheckoutPage ..> ConfirmationPage : navigates to
    CartPage --> Driver
    CheckoutPage --> Driver
```

لا يعرف الاختبار إلا كائنات الصفحات. وتحتوي كائنات الصفحات كائنات مكونات للأجزاء المتكررة وتعيد كائنات صفحات جديدة حين تنتقل الإجراءات. ولا يلمس السائق إلا كائنات الصفحات والمكونات. وحين يتغير ترميز السلة، يتغير `CartPage` و`CartLine` ولا تتغير الاختبارات.

## مثال

يستخدم هذا المثال Playwright Test، إذ يوجد النمط لتغليف مكتبة أتمتة متصفح. وتُكشف الحالة للقراءة فقط كائناتِ `Locator` في Playwright حتى تستطيع الاختبارات استخدام تأكيدات Playwright ذاتية إعادة المحاولة، ما يتجنب الانتظارات المكتوبة يدويًا.

```typescript
// e2e/pages/cart-page.ts
import type { Locator, Page } from "@playwright/test";
import { CheckoutPage } from "./checkout-page";

export class CartLine {
  constructor(private readonly root: Locator) {}

  get subtotal(): Locator {
    return this.root.getByTestId("line-subtotal");
  }

  async setQuantity(quantity: number): Promise<void> {
    await this.root.getByLabel("Quantity").fill(String(quantity));
    await this.root.getByLabel("Quantity").press("Enter");
  }

  async remove(): Promise<void> {
    await this.root.getByRole("button", { name: "Remove" }).click();
  }
}

export class CartPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<this> {
    await this.page.goto("/cart");
    return this;
  }

  line(sku: string): CartLine {
    return new CartLine(this.page.getByTestId(`cart-line-${sku}`));
  }

  get total(): Locator {
    return this.page.getByTestId("cart-total");
  }

  get couponError(): Locator {
    return this.page.getByRole("alert").filter({ hasText: /coupon/i });
  }

  async applyCoupon(code: string): Promise<void> {
    await this.page.getByLabel("Coupon code").fill(code);
    const applied = this.page.waitForResponse((r) => r.url().includes("/api/cart/coupon"));
    await this.page.getByRole("button", { name: "Apply coupon" }).click();
    await applied; // the page is stable once the cart has been recalculated
  }

  async proceedToCheckout(): Promise<CheckoutPage> {
    await this.page.getByRole("link", { name: "Checkout" }).click();
    await this.page.waitForURL("**/checkout");
    return new CheckoutPage(this.page);
  }
}
```

```typescript
// e2e/pages/checkout-page.ts
import type { Locator, Page } from "@playwright/test";

export interface ShippingAddress {
  fullName: string;
  street: string;
  city: string;
  postalCode: string;
}

class AddressForm {
  constructor(private readonly root: Locator) {}

  async fill(address: ShippingAddress): Promise<void> {
    await this.root.getByLabel("Full name").fill(address.fullName);
    await this.root.getByLabel("Street").fill(address.street);
    await this.root.getByLabel("City").fill(address.city);
    await this.root.getByLabel("Postal code").fill(address.postalCode);
  }
}

export class ConfirmationPage {
  constructor(private readonly page: Page) {}
  get orderNumber(): Locator {
    return this.page.getByTestId("order-number");
  }
}

export class CheckoutPage {
  readonly address: AddressForm;

  constructor(private readonly page: Page) {
    this.address = new AddressForm(page.getByRole("group", { name: "Shipping address" }));
  }

  async placeOrder(): Promise<ConfirmationPage> {
    await this.page.getByRole("button", { name: "Place order" }).click();
    await this.page.waitForURL("**/orders/*/confirmation");
    return new ConfirmationPage(this.page);
  }
}
```

تُقرأ الاختبارات الآن رحلات مستخدم، وكل تأكيد في الاختبار. ويبقي بذر السلة عبر استدعاء واجهة برمجية المتصفحَ للجزء الذي هو قيد الاختبار فعلًا.

```typescript
// e2e/checkout.spec.ts
import { expect, test } from "@playwright/test";
import { CartPage } from "./pages/cart-page";

test.beforeEach(async ({ request }) => {
  // Arrange through the API; only the behavior under test goes through the UI.
  await request.post("/api/test/cart", { data: { items: [{ sku: "MUG-01", quantity: 2 }] } });
});

test("a valid coupon reduces the total", async ({ page }) => {
  const cart = await new CartPage(page).open();

  await cart.applyCoupon("SPRING10");

  await expect(cart.total).toHaveText("$27.00");
});

test("an expired coupon shows an error and keeps the total", async ({ page }) => {
  const cart = await new CartPage(page).open();

  await cart.applyCoupon("WINTER2020");

  await expect(cart.couponError).toContainText("expired");
  await expect(cart.total).toHaveText("$30.00");
});

test("a customer can place an order", async ({ page }) => {
  const cart = await new CartPage(page).open();
  await cart.line("MUG-01").setQuantity(3);
  await expect(cart.line("MUG-01").subtotal).toHaveText("$45.00");

  const checkout = await cart.proceedToCheckout();
  await checkout.address.fill({
    fullName: "Pat Doe", street: "1 Main St", city: "Springfield", postalCode: "12345",
  });
  const confirmation = await checkout.placeOrder();

  await expect(confirmation.orderNumber).toHaveText(/^ORD-\d{6}$/);
});
```

حين تنتقل السلة إلى شريط جانبي، لا يتغير إلا `CartPage`. وحين تغيّر نقطة نهاية القسيمة رابطها، يتغير `waitForResponse` واحد. وتبقى الاختبارات كما هي.

## متى تستخدمه

- تكتب اختبارات واجهة مستخدم (متصفح، أو هاتف، أو سطح مكتب) تتفاعل مع الشاشات نفسها من عدة اختبارات.
- تتغير الواجهة بانتظام لأسباب تصميمية وتظل الاختبارات تنكسر دون عيوب حقيقية.
- تحتوي الاختبارات محددات وانتظارات متكررة ينسخها الناس بين الملفات.
- تريد كود اختبار يقرؤه من يعرف المنتج لا الترميز.
- تبني مجموعة مشتركة من مساعدات واجهة المستخدم ستستخدمها اختبارات عدة فرق.

## متى لا تستخدمه

- لديك حفنة فقط من اختبارات الدخان للواجهة نادرًا ما تتغير؛ استدعاءات المحددات المباشرة المقروءة لا بأس بها.
- يمكن اختبار السلوك تحت الواجهة. ادفع الاختبار إلى أسفل [هرم الاختبار](../هرم-الاختبار/) بدلًا من الاستثمار في تجريدات الواجهة.
- نمت مجموعتك إلى سير عمل طويلة متعددة الأدوار عبر صفحات كثيرة، وتضخمت كائنات الصفحات إلى أصناف إلهية؛ فكّر في [نمط السيناريو](../نمط-السيناريو/).
- تستعلم اختبارات مستوى المكوّن (مثلًا مع Testing Library) أصلًا بالدور والتسمية داخل مكوّن واحد؛ يضيف كائن صفحة فوق مكوّن واحد قليلًا.
- ستستخدم كائن الصفحة لإخفاء التأكيدات والإعداد إلى حد لا تعود فيه الاختبارات تُظهر ما تفحصه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُصلح تغييرات الواجهة في صنف واحد | طبقة كود أخرى للتصميم والمراجعة والصيانة |
| تُقرأ الاختبارات كنية المستخدم | تنمو كائنات الصفحات إلى أصناف إلهية في الصفحات المعقدة |
| يتمركز منطق الانتظار والمزامنة | قد تكون الدوال المعيدة للانتقال محرجة مع التدفقات الشرطية |
| يشجع إعادة الاستخدام عبر الاختبارات والفرق | يشجع فعل كل شيء عبر الواجهة، حتى الإعداد |
| سهل التبني تدريجيًا | تصبح هرميات الصفحات الكثيفة الوراثة جامدة |

التوتر المحوري بين واجهة برمجية عريضة مريحة وأخرى مركزة قابلة للصيانة. تميل الفرق إلى إضافة كل مساعد يحتاجه أحدهم إلى كائن الصفحة لتلك الصفحة، وبعد عام يكون لـ`CheckoutPage` ثمانون دالة، بعضها ينفذ سير عمل كاملة. قاوم هذا بنمذجة المكونات بدلًا من الصفحات، وإبقاء الدوال على مستوى إجراءات المستخدم المفردة، ونقل سير العمل متعددة الخطوات إلى الاختبار أو إلى طبقة أعلى (مهمة، بمصطلحات نمط السيناريو). وينبغي أن يكون كائن الصفحة صغيرًا بما يكفي لقراءته في جلسة واحدة.

## ملاحظات التنفيذ

- **فضّل المحددات المواجهة للمستخدم.** تنجو الأدوار، والتسميات، والنص المرئي من تغييرات الترميز أفضل من مسارات CSS وتفحص إمكانية الوصول قليلًا أيضًا. واستخدم معرّفات الاختبار حيث لا يوجد مقبض مستقر مواجه للمستخدم.
- **أبقِ التأكيدات في الاختبارات.** اكشف الحالة، لا الأحكام. دالة مثل `isCouponApplied()` مقبولة استعلامًا، لكن `verifyCouponApplied()` التي ترمي تخفي التوقع.
- **أعد المحددات أو القيم عمدًا.** إعادة `Locator` تدع الاختبارات تستخدم تأكيدات ذاتية الانتظار؛ وإعادة نص مقروء أصلًا تلتقط الصفحة في لحظة قد تكون مبكرة جدًا.
- **مذج المكونات.** يشير Fowler إلى أن كائنات الصفحات ينبغي عادةً أن تمثل العناصر المهمة في صفحة لا الصفحة كاملة. ويُعاد استخدام كائن مكوّن `ProductCard` أو `AddressForm` عبر الصفحات.
- **ركّب، لا ترث.** لا بأس بـ`BasePage` مشترك ببضعة مساعدات؛ أما أشجار الوراثة العميقة للصفحات فلا.
- **اضبط الحالة خارج الواجهة.** ابذر البيانات عبر الواجهات البرمجية أو قاعدة البيانات. واستخدم الواجهة فقط للسلوك قيد الاختبار؛ فهذا يجعل الاختبارات أسرع وأقل تقلبًا.
- **ضع الانتظار في كائن الصفحة.** إن أطلق إجراء طلبًا، فينبغي أن ينتظر الإجراء استقراره، فيحصل كل اختبار على مزامنة صحيحة مجانًا.
- **اقرنه ببناة البيانات.** يستطيع [باني بيانات الاختبار](../باني-بيانات-الاختبار/) بناء حمولات الواجهة البرمجية المستخدمة للبذر، ويستطيع [التأكيد المخصص](../التأكيد-المخصص/) تغليف فحوص الواجهة المتكررة.

## استخدامات معروفة

- يصف توثيق Selenium نماذج كائنات الصفحات ممارسة مشجَّعة، وشحنت روابط Java في Selenium طويلًا مساعد `PageFactory` لتهيئة كائنات الصفحات.
- يتضمن توثيق Playwright دليلًا لنماذج كائنات الصفحات مبنيًا على نوعي `Page` و`Locator`.
- يستخدم توثيق WebdriverIO ومشاريعه القالبية كائنات الصفحات بنيةً افتراضية.
- يتبع اختبار الهواتف باستخدام Appium عادةً النمط نفسه تحت اسم «كائنات الشاشات».
- يدعم Serenity BDD كائنات الصفحات ويقدم أيضًا نمط السيناريو بديلًا للمجموعات الأكبر.

## أنماط ذات صلة

- [نمط السيناريو](../نمط-السيناريو/): يمذج الفاعلين والمهام والأسئلة بدلًا من الصفحات؛ تطور للمجموعات الكبيرة.
- [الواجهة](../الواجهة/): النمط البنيوي الذي يطبقه كائن الصفحة على واجهة مستخدم.
- [المركّب](../المركّب/): تتداخل كائنات المكونات داخل كائنات الصفحات كما تتداخل مكونات الواجهة.
- [الاختبار الهش](../الاختبار-الهش/): النمط المضاد الذي تعالجه كائنات الصفحات أساسًا.
- [الاختبار المتقلب](../الاختبار-المتقلب/): تمركز الانتظارات في كائنات الصفحات يزيل مصدرًا شائعًا للتقلب.
- [هرم الاختبار](../هرم-الاختبار/): يبقي عدد اختبارات الواجهة، ومن ثم كائنات الصفحات، صغيرًا.
- [التأكيد المخصص](../التأكيد-المخصص/): مكان فحوص الواجهة القابلة لإعادة الاستخدام، بدلًا من داخل كائنات الصفحات.
- [باني بيانات الاختبار](../باني-بيانات-الاختبار/): يبني البيانات المستخدمة لبذر الحالة قبل خطوات الواجهة.

## المراجع وقراءات إضافية

- Martin Fowler، «PageObject»، martinfowler.com، 2013. <https://martinfowler.com/bliki/PageObject.html>
- توثيق Selenium، «Page object models». <https://www.selenium.dev/documentation/test_practices/encouraged/page_object_models/>
- توثيق Playwright، «Page object models». <https://playwright.dev/docs/pom>
- Andy Palmer وAntony Marcano وJan Molak وJohn Ferguson Smart، «Beyond Page Objects: Next Generation Test Automation with Serenity and the Screenplay Pattern»، InfoQ، 2016. <https://www.infoq.com/articles/Beyond-Page-Objects-Test-Automation-Serenity-Screenplay/>
- Ham Vocke، «The Practical Test Pyramid»، martinfowler.com، 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- توثيق Testing Library، «About Queries»، عن الاستعلام بالدور والتسمية. <https://testing-library.com/docs/queries/about/>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. الاختبار الهش وأسباب الحساسية للواجهة. <http://xunitpatterns.com/>
- ويكيبيديا، «Selenium (software)». <https://en.wikipedia.org/wiki/Selenium_(software)>
