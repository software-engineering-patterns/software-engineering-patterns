---
title: بافتراض ثم عندما ثم
slug: بافتراض-ثم-عندما-ثم
category: testing
kind: pattern
summary: صِف كل سلوك سيناريو من سياق بداية، وحدث، ونتائج متوقعة، مكتوبًا بلغة الأعمال حتى تخدم الجمل نفسها متطلبًا، ومحادثة، واختبارًا.
aliases:
  - بافتراض ثم عندما ثم
  - GWT
  - سيناريو Gherkin
  - Given-When-Then
  - Gherkin scenario
tags:
  - bdd
  - acceptance-testing
  - specification-by-example
  - test-structure
related:
  - التطوير-الموجه-بالسلوك
  - الترتيب-والتنفيذ-والتأكيد
  - الاختبار-رباعي-المراحل
  - التطوير-الموجه-بالاختبار
  - نمط-السيناريو
  - كائن-الصفحة
  - الاختبار-ذو-المعاملات
---
# بافتراض ثم عندما ثم

## ملخص

نمط بافتراض ثم عندما ثم (Given-When-Then، أو GWT) قالب لكتابة مثال واحد لسلوك النظام: **بافتراض** (Given) سياق ما، **عندما** (When) يقع حدث، **ثم** (Then) ينبغي أن تتبع نتيجة ما. خرج من [التطوير الموجه بالسلوك](../التطوير-الموجه-بالسلوك/) طريقةً لصياغة معايير القبول يستطيع أهل الأعمال قراءتها ويستطيع المطورون أتمتتها. وتُطابق الفقرات الثلاث الأجزاء الثلاثة للاختبار، فيمكن لسيناريو واحد أن يكون متطلبًا، وبادئ محادثة، وفحصًا قابلًا للتنفيذ في آن واحد.

## أسماء أخرى

GWT. وكثيرًا ما تقول الفرق التي تستخدم Cucumber وأدوات مشابهة «سيناريو» فقط أو «سيناريو Gherkin»، نسبة إلى لغة [Gherkin](https://cucumber.io/docs/gherkin/reference/) التي تضفي الطابع الرسمي على الكلمات المفتاحية.

## الغرض

التقاط كل قاعدة في النظام مثالًا ملموسًا، مصاغًا بمفردات النطاق، ببنية ثابتة تفصل الشروط المسبقة عن الإجراء المطلِق وعن النتيجة المرصودة، حتى يمكن مناقشة المثال قبل وجود الكود والتحقق منه تلقائيًا بعد ذلك.

## المشكلة

تطلب شركة اشتراكات «ترقيات بالتناسب». تقول التذكرة: «حين يرقّي عميل في منتصف الدورة، احسب عليه الفرق بالتناسب». ينفذها مطور. ثم تبدأ المجادلات. توقّع فريق المنتج أن يكون التناسب باليوم؛ وفعله المطور بالثانية. وافترض فريق المالية أن التخفيضات ستصدر رصيدًا؛ والكود لا يصدر شيئًا. ويريد الدعم معرفة ما يحدث حين يرقّي عميل في آخر يوم من الفترة. لم تجب التذكرة عن أي من هذه الأسئلة، لأنها وصفت القاعدة بشكل مجرد ولم يكتب أحد مثالًا واحدًا.

في الأثناء، اختبارات الوحدات موجودة، وتنجح. اسمها `test_change_plan_2` و`handles upgrade`، وتبني الاشتراكات بأرقام سحرية، ولا يستطيع أحد خارج الهندسة قراءتها. فحين يسأل مدير المنتج «هل نحسب بشكل صحيح إن رقّى أحدهم في اليوم 11؟»، الإجابة الصادقة الوحيدة «دعني أتحقق».

الفجوة بين الأشخاص الذين يعرفون ما ينبغي أن تكون عليه القاعدة والآثار التي تثبت ما هي عليه. المتطلبات المجردة ملتبسة، والاختبارات التقنية غير مقروءة للأشخاص الذين يستطيعون حسم الالتباس.

## السياق والقوى المؤثرة

- **الأمثلة تتفوق على التجريدات.** «الترقية في 11 أبريل من 10 دولارات إلى 40 دولارًا تكلف 20 دولارًا» تحسم أسئلة تتركها فقرة من النثر مفتوحة.
- **يجب أن تقرأ عدة جماهير الشيء نفسه.** يحتاج أصحاب المنتج، والمختبرون، والمطورون وصفًا مشتركًا لا لبس فيه.
- **تنجرف المتطلبات عن الكود.** المستند المكتوب قبل التطوير قديم بعد التغيير الأول؛ والمثال القابل للتنفيذ يفشل حين يتقادم.
- **لكود الاختبار بنيته الخاصة.** يفصل المطورون أصلًا الإعداد، والإجراء، والفحوص؛ وينبغي أن تُطابق صياغة الأعمال ذلك، لا أن تحاربه.
- **اللغة الطبيعية فضفاضة.** يدعو النثر الحر إلى خطوات غامضة («ثم يعمل») لا يمكن أتمتتها أو تخفي عدة سلوكيات في واحد.
- **للأدوات كلفة.** طبقة لغة طبيعية فوق الاختبارات تضيف كود ربط يجب صيانته.

## الحل

اكتب كل سلوك سيناريو بثلاث فقرات:

- **بافتراض (Given)** تصف السياق: حالة العالم قبل السلوك. تُكتب بالماضي أو المضارع («عميل على الخطة الأساسية»، «اليوم 11 أبريل»). ولا تصف إجراءات المستخدم التي هي جزء من السلوك قيد النقاش.
- **عندما (When)** تصف الحدث أو الإجراء الواحد الذي يطلق السلوك («يرقّي العميل إلى الخطة الاحترافية»).
- **ثم (Then)** تصف النتائج المرصودة التي تهم الأعمال («تُصدر له فاتورة بـ20 دولارًا»، «خطته احترافية»). وينبغي أن تكون النتائج أشياء يستطيع مستخدم أو نظام آخر رؤيتها، لا حقولًا داخلية.

تُسلسل الشروط المسبقة أو النتائج الإضافية بـ**و** (And) (أو **لكن** (But)). ويغطي كل سيناريو سلوكًا واحدًا بـWhen واحدة. ويسمّي عنوان فوق السيناريو القاعدة التي يوضحها.

المشاركون:

- **السيناريو**: نص بافتراض ثم عندما ثم، مكتوب تعاونيًا، كثيرًا في محادثة «الأصدقاء الثلاثة» بين المنتج، والاختبار، والتطوير.
- **تعريفات الخطوات** (أو كود الاختبار العادي): كود الربط الذي يحوّل كل فقرة إلى استدعاءات على النظام.
- **العالم** (أو سياق الاختبار): الحالة لكل سيناريو التي تبنيها خطوات Given، وتتصرف فيها خطوة When، وتفحصها خطوات Then.
- **النظام قيد الاختبار**: كود النطاق، المبلوغ عبر واجهة خدمة برمجية، أو مشغّل واجهة مستخدم مثل [كائن الصفحة](../كائن-الصفحة/)، أو ممثل في [نمط السيناريو](../نمط-السيناريو/).

تستطيع استخدام النمط بأداة مخصصة أو بدونها. في كود الاختبار العادي، بافتراض ثم عندما ثم ببساطة [الترتيب والتنفيذ والتأكيد](../الترتيب-والتنفيذ-والتأكيد/) بأسماء الأعمال. ومع أداة مثل Cucumber، أو SpecFlow (الآن Reqnroll)، أو Behave، يعيش السيناريو في ملف ميزات نصي عادي وتطابق الأداة كل سطر بتعريف خطوة.

## البنية

```mermaid
flowchart LR
    S["Scenario text: Given / When / Then"] --> G["Given steps build the World"]
    G --> W["When step triggers one behavior"]
    W --> T["Then steps check observable outcomes"]
    T --> R["Pass or fail, reported per scenario"]
```

يُقرأ السيناريو من الأعلى إلى الأسفل. تترك خطوات Given العالم في حالة معروفة، وتجري خطوة When إجراءً واحدًا بالضبط على النظام، وتؤكد خطوات Then على ما تغير. والتقرير لكل سيناريو، فيسمّي الفشل القاعدة التي انكسرت («الترقية في منتصف الفترة محسوبة بالتناسب») لا دالة.

## مثال

تغيّر خدمة فوترة خطة العميل وتحسب فرق السعر بالتناسب للترقيات. وتأخذ ساعة ومصرفًا للفواتير حتى تستطيع الاختبارات التحكم في الاثنين.

```typescript
export type PlanId = "basic" | "pro";

export const monthlyPriceCents: Record<PlanId, number> = { basic: 1_000, pro: 4_000 };

export interface Subscription {
  customerId: string;
  plan: PlanId;
  periodStart: Date;
  periodEnd: Date;
}

export interface Invoice {
  customerId: string;
  amountCents: number;
  description: string;
}

export class BillingService {
  constructor(
    private readonly now: () => Date,
    private readonly issueInvoice: (invoice: Invoice) => void,
  ) {}

  changePlan(subscription: Subscription, to: PlanId): Subscription {
    const difference = monthlyPriceCents[to] - monthlyPriceCents[subscription.plan];
    if (difference > 0) {
      const periodMs = subscription.periodEnd.getTime() - subscription.periodStart.getTime();
      const remainingMs = Math.max(0, subscription.periodEnd.getTime() - this.now().getTime());
      const amountCents = Math.round((difference * remainingMs) / periodMs);
      if (amountCents > 0) {
        this.issueInvoice({
          customerId: subscription.customerId,
          amountCents,
          description: `Prorated upgrade from ${subscription.plan} to ${to}`,
        });
      }
    }
    return { ...subscription, plan: to };
  }
}
```

لا يحتاج الشكل الأول أي أداة إطلاقًا. تحمل أسماء الاختبارات والمساعدات المحلية لغة بافتراض ثم عندما ثم، ويُقرأ المتن كالسيناريو:

```typescript
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BillingService, type Invoice, type PlanId, type Subscription } from "./billing.js";

function givenCustomerOnPlanForApril(plan: PlanId): Subscription {
  return {
    customerId: "cus_42",
    plan,
    periodStart: new Date("2026-04-01T00:00:00Z"),
    periodEnd: new Date("2026-05-01T00:00:00Z"),
  };
}

function billingOn(isoDate: string) {
  const invoices: Invoice[] = [];
  const service = new BillingService(() => new Date(isoDate), (i) => invoices.push(i));
  return { service, invoices };
}

describe("Mid-cycle plan changes", () => {
  it("prorates an upgrade made part way through the period", () => {
    // Given a basic customer for April, and today is April 11
    const subscription = givenCustomerOnPlanForApril("basic");
    const { service, invoices } = billingOn("2026-04-11T00:00:00Z");

    // When they upgrade to pro
    const updated = service.changePlan(subscription, "pro");

    // Then they pay 20 of 30 days of the $30 difference, and are on pro
    assert.deepEqual(invoices.map((i) => i.amountCents), [2_000]);
    assert.equal(updated.plan, "pro");
  });

  it("issues no invoice for a downgrade", () => {
    // Given a pro customer for April, and today is April 11
    const subscription = givenCustomerOnPlanForApril("pro");
    const { service, invoices } = billingOn("2026-04-11T00:00:00Z");

    // When they downgrade to basic
    service.changePlan(subscription, "basic");

    // Then nothing is invoiced
    assert.equal(invoices.length, 0);
  });
});
```

يضع الشكل الثاني السيناريوهات في ملف ميزات يستطيع صاحب المنتج قراءته وتحريره. هذه Gherkin:

```gherkin
Feature: Mid-cycle plan changes

  Scenario: Upgrading part way through a period is prorated
    Given a customer on the "basic" plan for April 2026
    And today is "2026-04-11"
    When the customer changes to the "pro" plan
    Then they are invoiced 2000 cents
    And their plan is "pro"

  Scenario: Downgrading is never invoiced
    Given a customer on the "pro" plan for April 2026
    And today is "2026-04-11"
    When the customer changes to the "basic" plan
    Then no invoice is issued
```

تربط تعريفات الخطوات كل سطر بالكود. ومع Cucumber لـJavaScript، يحمل صنف World مخصص الحالة لكل سيناريو:

```typescript
import assert from "node:assert/strict";
import { Given, When, Then, World, setWorldConstructor } from "@cucumber/cucumber";
import { BillingService, monthlyPriceCents, type Invoice, type PlanId, type Subscription } from "../../src/billing.js";

class BillingWorld extends World {
  subscription?: Subscription;
  today = new Date();
  invoices: Invoice[] = [];
}
setWorldConstructor(BillingWorld);

function toPlan(name: string): PlanId {
  if (!(name in monthlyPriceCents)) throw new Error(`Unknown plan in scenario: ${name}`);
  return name as PlanId;
}

Given("a customer on the {string} plan for April 2026", function (this: BillingWorld, plan: string) {
  this.subscription = {
    customerId: "cus_42",
    plan: toPlan(plan),
    periodStart: new Date("2026-04-01T00:00:00Z"),
    periodEnd: new Date("2026-05-01T00:00:00Z"),
  };
});

Given("today is {string}", function (this: BillingWorld, isoDate: string) {
  this.today = new Date(`${isoDate}T00:00:00Z`);
});

When("the customer changes to the {string} plan", function (this: BillingWorld, plan: string) {
  if (!this.subscription) throw new Error("No subscription in context; missing a Given step?");
  const service = new BillingService(() => this.today, (i) => this.invoices.push(i));
  this.subscription = service.changePlan(this.subscription, toPlan(plan));
});

Then("they are invoiced {int} cents", function (this: BillingWorld, cents: number) {
  assert.deepEqual(this.invoices.map((i) => i.amountCents), [cents]);
});

Then("their plan is {string}", function (this: BillingWorld, plan: string) {
  assert.equal(this.subscription?.plan, plan);
});

Then("no invoice is issued", function (this: BillingWorld) {
  assert.equal(this.invoices.length, 0);
});
```

تستخدم تعريفات الخطوات `function` بدلًا من الدوال السهمية عمدًا: يربط Cucumber `this` بالعالم، ولن تراه الدالة السهمية. والخطوات قابلة لإعادة الاستخدام عبر السيناريوهات، فكثيرًا ما تكون قاعدة جديدة («الترقية في آخر يوم لا تكلف شيئًا») سيناريو جديدًا بلا كود جديد.

## متى تستخدمه

- لمعايير قبول قصص المستخدمين، حيث يحتاج المنتج، والاختبار، والتطوير الاتفاق على أمثلة ملموسة قبل بدء العمل.
- لقواعد الأعمال ذات الحالات الحدية الكثيرة (التسعير، والفوترة، والأهلية، والجدولة) التي تستفيد من فهرس أمثلة مسمّاة.
- للتوثيق الحي: حين تريد أن تكون المواصفة ومجموعة اختبارات الانحدار الأثر نفسه.
- للفرق التي تمارس [التطوير الموجه بالسلوك](../التطوير-الموجه-بالسلوك/) أو المواصفة بالمثال.
- لاختبارات الوحدات العادية، تعليقاتٍ أو أسماء اختبارات، حين تريد صياغة النطاق دون أي أداة.

## متى لا تستخدمه

- لاختبارات الوحدات منخفضة المستوى للكود التقني (المحللات، والذواكر المؤقتة، وبنى البيانات) التي لن يراها قارئ أعمال أبدًا. [الترتيب والتنفيذ والتأكيد](../الترتيب-والتنفيذ-والتأكيد/) أقصر ولا يخسر شيئًا.
- حين لن يقرأ أحد من خارج فريق التطوير ملفات الميزات أو يكتبها. حينها تكلف طبقة Gherkin كود ربط ولا تشتري شيئًا.
- لرحلات المستخدم الطويلة ذات الإجراءات الكثيرة. عدة خطوات When في سيناريو واحد تعني عادةً عدة سلوكيات؛ قسّمها، أو اختبر الرحلة بطريقة أخرى.
- للسيناريوهات التي تحتاج جداول بيانات كبيرة أو مدخلات محسوبة. [الاختبار ذو المعاملات](../الاختبار-ذو-المعاملات/) في الكود، أو Scenario Outline بجدول Examples قصير، أوضح من عشرات السيناريوهات شبه المتطابقة.
- بديلًا عن المحادثة. كتابة Gherkin منفردًا على مكتب بعد انتهاء الكود تنتج سكربتات اختبار بالإنجليزية، لا فهمًا مشتركًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تزيل الأمثلة الملموسة الالتباس من المتطلبات | يجب كتابة كود الربط (تعريفات الخطوات) وصيانته |
| مقروء لغير المطورين، فيستطيعون مراجعة القواعد وتصحيحها | تدعو اللغة الطبيعية إلى خطوات غامضة أو على مستوى الواجهة هشة |
| تتضاعف السيناريوهات اختبارات انحدار وتوثيقًا حيًا | قد تنجرف ملفات الميزات وتعريفات الخطوات إلى مجموعة اختبارات ثانية أبطأ |
| يُبلّغ عن الإخفاقات لكل قاعدة أعمال | تجعل مطابقة التعابير النمطية أو التعابير إعادة هيكلة الخطوات أصعب من إعادة هيكلة الكود |
| تعمل البنية نفسها في الكود دون أي أداة | كثيرًا ما تتبنى الفرق الأداة وتتخطى التعاون الذي يعطيها قيمتها |

التوتر المحوري بين اللغة المشتركة والكلفة الهندسية. تجعل Gherkin السلوك مرئيًا لأشخاص لا يقرؤون الكود، وتلك الرؤية تساوي الكثير حين تكون قواعد الأعمال دقيقة ومتنازعًا عليها. وتكلف طبقة ترجمة يجب أن يصونها المطورون. إن كُتبت السيناريوهات مع أهل الأعمال وقرأها أهل الأعمال، فادفع الكلفة. وإن كتبها مطورون لمطورين، فأبقِ مفردات بافتراض ثم عندما ثم في أسماء الاختبارات والتعليقات وتخطَّ الأداة.

## ملاحظات التنفيذ

- **اكتب تصريحيًا، لا أمريًا.** «بافتراض عميل على الخطة الأساسية» تنجو من إعادة تصميم الواجهة؛ و«بافتراض أنني نقرت Plans، ونقرت Basic، ونقرت Save» لا تنجو. أبقِ آليات الواجهة داخل تعريفات الخطوات أو [كائن الصفحة](../كائن-الصفحة/).
- **When واحدة لكل سيناريو.** إن احتجت اثنتين، فلديك على الأرجح سلوكان. ويجوز لـGiven وصف إجراءات سابقة بصفتها منجزة («بافتراض أن العميل رقّى مرة هذا الشهر»).
- **تفحص خطوات Then النتائج المرصودة.** أكّد على الفواتير، والرسائل، والحالة المرئية، لا على حقول خاصة أو أعمدة قاعدة بيانات لم يسمع بها أهل الأعمال قط.
- **أبقِ السيناريوهات مستقلة.** يبني كل سيناريو عالمه الخاص عبر خطوات Given. والحالة المشتركة بين السيناريوهات تسبب إخفاقات معتمدة على الترتيب؛ انظر [التجهيزة الجديدة](../التجهيزة-الجديدة/).
- **استخدم Background باعتدال.** يشغّل `Background` في Gherkin خطوات Given المشتركة قبل كل سيناريو في ملف. والطويل منها يخفي سياقًا يحتاجه القراء.
- **Scenario Outlines للجداول الصغيرة.** يشغّل `Scenario Outline` مع جدول `Examples` سيناريو واحدًا لكل صف؛ استخدمه لحفنة من الصفوف التوضيحية، لا للبيانات الشاملة.
- **أبقِ تعريفات الخطوات رقيقة.** ينبغي أن تترجم الصياغة إلى استدعاءات على النطاق، أو مساعدات الاختبار، أو طبقة [نمط السيناريو](../نمط-السيناريو/)، لا أن تحتوي منطقًا خاصًا بها.
- **شغّلها بسرعة.** اربط معظم السيناريوهات بطبقة الخدمة بدلًا من المتصفح، فتعمل في ثوانٍ وتبقى في البناء الرئيسي.

## استخدامات معروفة

- وصف Dan North نمط بافتراض ثم عندما ثم، الذي طوّره مع Chris Matts، في «Introducing BDD»، المنشور أولًا في مجلة *Better Software* عام 2006.
- يعرّف Cucumber (لـRuby وJava وJavaScript ولغات أخرى) لغة Gherkin بالكلمات المفتاحية `Given`، و`When`، و`Then`، و`And`، و`But`، مترجمة إلى عشرات اللغات المحكية.
- تنفذ Behave لـPython، وReqnroll (خليفة SpecFlow) لـ.NET، وBehat لـPHP كلها سيناريوهات Gherkin.
- كثيرًا ما تُكتب كتل `describe`/`it` على طراز RSpec وJest بصياغة بافتراض ثم عندما ثم في أسماء السياقات والأمثلة، دون طبقة Gherkin.

## أنماط ذات صلة

- [التطوير الموجه بالسلوك](../التطوير-الموجه-بالسلوك/): الممارسة التي قدمت بافتراض ثم عندما ثم صيغةً لسيناريوهاتها.
- [الترتيب والتنفيذ والتأكيد](../الترتيب-والتنفيذ-والتأكيد/): المكافئ الموجه للمطورين؛ تُطابق Given الترتيب، وWhen التنفيذ، وThen التأكيد.
- [الاختبار رباعي المراحل](../الاختبار-رباعي-المراحل/): صياغة xUnit التي تضيف الهدم، الذي توفره أطر الخطوات عبر الخطافات.
- [التطوير الموجه بالاختبار](../التطوير-الموجه-بالاختبار/): كثيرًا ما تقود سيناريوهات GWT الحلقة الخارجية، مع اختبارات الوحدات في الحلقة الداخلية.
- [نمط السيناريو](../نمط-السيناريو/): طريقة لهيكلة الكود خلف الخطوات حول الممثلين، والمهام، والأسئلة.
- [كائن الصفحة](../كائن-الصفحة/): يبقي تفاصيل الواجهة خارج السيناريوهات حين تقود الخطوات متصفحًا.
- [الاختبار ذو المعاملات](../الاختبار-ذو-المعاملات/): النظير على مستوى الكود لـScenario Outline.

## المراجع وقراءات إضافية

- Dan North، «Introducing BDD»، *Better Software*، مارس 2006. <https://dannorth.net/introducing-bdd/>
- Martin Fowler، «GivenWhenThen»، martinfowler.com، 2013. <https://martinfowler.com/bliki/GivenWhenThen.html>
- Cucumber، «Gherkin Reference». <https://cucumber.io/docs/gherkin/reference/>
- Gojko Adzic، *Specification by Example: How Successful Teams Deliver the Right Software*، Manning، 2011.
- Matt Wynne وAslak Hellesøy، *The Cucumber Book: Behaviour-Driven Development for Testers and Developers*، Pragmatic Bookshelf، 2012.
- John Ferguson Smart، *BDD in Action: Behavior-Driven Development for the Whole Software Lifecycle*، Manning، 2014.
- ويكيبيديا، «Behavior-driven development». <https://en.wikipedia.org/wiki/Behavior-driven_development>
- ويكيبيديا، «Given-When-Then». <https://en.wikipedia.org/wiki/Given-When-Then>
