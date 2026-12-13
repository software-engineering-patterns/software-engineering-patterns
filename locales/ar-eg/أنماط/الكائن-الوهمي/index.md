---
title: الكائن الوهمي
slug: الكائن-الوهمي
category: testing
kind: pattern
summary: استبدل متعاونًا بكائن يُخبر مسبقًا أي الاستدعاءات يتوقع ويُفشل الاختبار حين لا يجري الكود قيد الاختبار تلك الاستدعاءات بالضبط.
aliases:
  - الكائن الوهمي
  - الكائن المحاكي
  - المحاكي
  - البديل القائم على التوقعات
  - Mock Object
  - Mock
  - Expectation-based test double
tags:
  - unit-testing
  - test-doubles
  - interaction-testing
  - tdd
related:
  - بديل-الاختبار
  - جاسوس-الاختبار
  - بديل-الاختبار-الثابت
  - الكائن-المزيّف
  - حقن-التبعيات
  - أخبر-ولا-تسأل
  - الاختبار-الهش
  - التطوير-الموجه-بالاختبار
---
# الكائن الوهمي

## ملخص

الكائن الوهمي (أو المحاكي) [بديل الاختبار](../بديل-الاختبار/) يتحقق من السلوك. قبل أن يمرّن الاختبار الكود، تخبر المحاكي أي الاستدعاءات ينبغي أن يتلقاها وبأي معاملات؛ وأثناء الاختبار يفحص المحاكي كل استدعاء لحظة وصوله؛ وفي النهاية تطلب من المحاكي التحقق من أن لا شيء متوقعًا مفقود. تختبر المحاكيات *المخرجات غير المباشرة* لكائن، أي الأوامر التي يرسلها إلى جيرانه، وهي كثيرًا ما تكون النتيجة الوحيدة القابلة للرصد للكود الذي تختبره.

## أسماء أخرى

المحاكي (Mock)، والبديل القائم على التوقعات (expectation-based test double). وفي الاستخدام اليومي انجرفت كلمة «mock» لتصبح مرادفًا لأي بديل اختبار، وتسمي مكتبات كثيرة كل بديل تنشئه محاكيًا. ويستخدم هذا المدخل المعنى الضيق من Mackinnon وFreeman وCraig ومن Meszaros: بديل بتوقعات مبرمجة مسبقًا يتحقق من نفسه.

## الغرض

ترك الاختبار يحدد كيف يتحدث كائن مع متعاونيه ويتحقق من ذلك، حتى تستطيع اختبار الكائنات التي مهمتها تنسيق غيرها ولا تملك حالة خاصة تُذكر لفحصها.

## المشكلة

لنظام مستودعات خدمة تنفيذ طلبات. حين يُطلق طلب، تفحص الخدمة مستويات المخزون عبر المستودعات، وتختار واحدًا يستطيع شحن الطلب كاملًا، وترسل أمر «جدولة شحنة» إلى مجدول ذلك المستودع. وإن لم يستطع أي مستودع شحنه، يجب ألا تجدول الخدمة شيئًا ويجب بدلًا من ذلك إخطار العميل بطلب متأخر.

لا شيء من ذلك يترك حالة في خدمة التنفيذ. إنها تعيد `void`. وقيمتها كلها في أي الأوامر ترسل وإلى من. والاختبار الذي يفحص القيمة المعادة فقط لا يختبر شيئًا. تستطيع ربط مجدول حقيقي وفحص قاعدة بيانات للشحنات، لكن حينها يكون الاختبار بطيئًا، ويحتاج قاعدة بيانات، ويفشل لأسباب لا علاقة لها بمنطق الاختيار. والحالات الأهم تتعلق بما يجب *ألا* يحدث: يجب ألا يُجدول عنصر متأخر أبدًا، ويجب ألا تُجدول شحنة مرتين أبدًا، لأن كل شحنة مجدولة ترسل عامل التقاط يمشي في الأرضية.

تحتاج بديلًا للمجدول والمُخطر يستطيع القول: «توقعت هذا الاستدعاء بالضبط، وحصلت على شيء آخر».

## السياق والقوى المؤثرة

- **بعض الكائنات تفاعل خالص.** المنسقون، والمتحكمات، والخدمات التي تتبع [أخبر ولا تسأل](../أخبر-ولا-تسأل/) تنتج آثارًا في الجيران، لا قيمًا.
- **الاستدعاءات الخاطئة مكلفة.** المدفوعات المكررة، والشحنات المزدوجة، ورسائل البريد إلى الشخص الخطأ إخفاقات تفاعل، لا حساب.
- **«يجب ألا يُستدعى» متطلب حقيقي.** يحتاج تأكيد غياب استدعاء بديلًا يلاحظ الاستدعاءات.
- **تقترن اختبارات التفاعل بالتصميم.** كلما حدد الاختبار استدعاءات أكثر، كسرته إعادة هيكلة غير ضارة لتلك الاستدعاءات أكثر.
- **يساعد الفشل المبكر التشخيص.** المحاكي الذي يفشل عند الاستدعاء غير المتوقع يُظهر تتبع مكدس الكود المخالف؛ والتأكيد في النهاية لا يبلّغ إلا بأن المجاميع كانت خاطئة.
- **يحتاج القراء رؤية النية.** جدار من ضبط التوقعات قد يدفن ما يدور حوله الاختبار.

## الحل

عرّف المتعاون واجهةً يعتمد عليها النظام قيد الاختبار (SUT)، ومرر في الاختبار محاكيًا ينفذها. واستخدم المحاكي في ثلاث خطوات تتوافق مع مراحل [الاختبار رباعي المراحل](../الاختبار-رباعي-المراحل/):

1. **اضبط التوقعات** أثناء الإعداد: الاستدعاءات التي ينبغي أن يجريها النظام قيد الاختبار، بمعاملاتها، واختياريًا ترتيبها وعددها. وتُضبط هنا أيضًا أي قيم معادة يحتاجها النظام قيد الاختبار.
2. **مرّن** النظام قيد الاختبار. يُفحص كل استدعاء وارد مقابل التوقعات فورًا. ويفشل الاستدعاء غير المتوقع في الحال.
3. **تحقّق** بعد التمرين: يؤكد المحاكي أن كل استدعاء متوقع حدث. وتفشل الاستدعاءات المفقودة هنا.

المشاركون:

- **النظام قيد الاختبار**: الكائن الذي تُحدد استدعاءاته الصادرة.
- **واجهة المتعاون**: الدور الذي يتحدث إليه النظام قيد الاختبار، مثل `ShipmentScheduler`.
- **الكائن المحاكي**: ينفذ الواجهة، ويحمل التوقعات، ويفحص الاستدعاءات لحظة وصولها، ويتحقق في النهاية.
- **الاختبار**: يضبط التوقعات، ويمرّن النظام قيد الاختبار، ويستدعي التحقق (أو يدع المكتبة تفعل ذلك تلقائيًا).

ما يفصل المحاكي عن أقربائه مكان الفحص. يسجل [جاسوس الاختبار](../جاسوس-الاختبار/) الاستدعاءات ويترك الفحص لتأكيدات يكتبها الاختبار بعد ذلك. ولا يفعل [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/) سوى تقديم الإجابات ولا يفحص شيئًا. و[الكائن المزيّف](../الكائن-المزيّف/) تنفيذ عامل تفحص حالته. أما المحاكي فيحمل السلوك المتوقع داخله.

قدّمت الورقة الأصلية عن الكائنات المحاكية، «Endo-Testing» لـTim Mackinnon وSteve Freeman وPhilip Craig، هذه الكائنات طريقةً للاختبار من الداخل؛ ولاحقًا، حاجّ Freeman وMackinnon وNat Pryce وJoe Walnes في «Mock Roles, not Objects» بأن قيمتها الحقيقية تصميمية: كتابة التوقعات أولًا تجعلك تكتشف الأدوار التي يحتاجها كائن من جيرانه قبل وجود أولئك الجيران.

## البنية

```mermaid
sequenceDiagram
    participant Test
    participant Mock as Mock scheduler
    participant SUT as Fulfillment service
    Test->>Mock: expect schedule(order-7, warehouse-east)
    Test->>SUT: release(order-7)
    SUT->>Mock: schedule(order-7, warehouse-east)
    Mock-->>Mock: check against expectation (fail now if unexpected)
    Test->>Mock: verify()
    Mock-->>Test: pass, or fail listing missing calls
```

يتحدث الاختبار إلى المحاكي مرتين، مرة قبل التمرين ومرة بعده. وبينهما، المحاكي هو المسيطر: هو من يقرر هل كل استدعاء مقبول. ولهذا تعطي المحاكيات مواقع فشل جيدة، ولهذا أيضًا تقرن الاختبارات بالمحادثة الدقيقة بين الكائنات.

## مثال

تعتمد خدمة التنفيذ على ثلاثة أدوار: استعلام عن مستويات المخزون، ومجدول يقبل الأوامر، ومُخطر.

```typescript
// fulfillment.ts
export interface OrderLine { sku: string; quantity: number }
export interface Order { id: string; customerId: string; lines: readonly OrderLine[] }
export interface ShipmentRequest { orderId: string; warehouseId: string; lines: readonly OrderLine[] }

export interface StockLevels {
  onHand(warehouseId: string, sku: string): Promise<number>;
}
export interface ShipmentScheduler {
  schedule(request: ShipmentRequest): Promise<void>;
}
export interface BackorderNotifier {
  notifyBackorder(customerId: string, orderId: string): Promise<void>;
}

export class FulfillmentService {
  constructor(
    private readonly warehousesByPreference: readonly string[],
    private readonly stock: StockLevels,
    private readonly scheduler: ShipmentScheduler,
    private readonly notifier: BackorderNotifier,
  ) {}

  async release(order: Order): Promise<void> {
    for (const warehouseId of this.warehousesByPreference) {
      if (await this.canShipAll(warehouseId, order)) {
        await this.scheduler.schedule({ orderId: order.id, warehouseId, lines: order.lines });
        return;
      }
    }
    await this.notifier.notifyBackorder(order.customerId, order.id);
  }

  private async canShipAll(warehouseId: string, order: Order): Promise<boolean> {
    for (const line of order.lines) {
      if ((await this.stock.onHand(warehouseId, line.sku)) < line.quantity) return false;
    }
    return true;
  }
}
```

هذا محاكٍ صغير مكتوب يدويًا. يفشل بسرعة عند الاستدعاءات غير المتوقعة، ويفحص المعاملات بالترتيب، ويبلّغ عن الاستدعاءات المفقودة عند `verify`. وكثيرًا ما يُسمى محاكٍ صارم كهذا محاكيًا «صارمًا» أو «مرتبًا».

```typescript
// expectation-mock.ts
import assert from "node:assert/strict";

export class ExpectationMock<Args extends unknown[]> {
  private readonly expected: Args[] = [];
  private received = 0;

  constructor(private readonly name: string) {}

  expect(...args: Args): this {
    this.expected.push(args);
    return this;
  }

  // Called by the double's methods; throws immediately on a surprise.
  call(...args: Args): void {
    const next = this.expected[this.received];
    if (!next) assert.fail(`Unexpected call: ${this.name}(${JSON.stringify(args)})`);
    assert.deepEqual(args, next, `Wrong arguments in call #${this.received + 1} to ${this.name}`);
    this.received++;
  }

  verify(): void {
    const missing = this.expected.slice(this.received);
    assert.equal(missing.length, 0, `${this.name} never received: ${JSON.stringify(missing)}`);
  }
}
```

تستخدم الاختبارات محاكيًا للدورين اللذين استدعاءاتهما هي النتيجة، وعقبًا عاديًا لمستويات المخزون، التي إجاباتها مدخلات:

```typescript
// fulfillment.test.ts
import { test } from "node:test";
import {
  FulfillmentService, type BackorderNotifier, type Order, type ShipmentRequest,
  type ShipmentScheduler, type StockLevels,
} from "./fulfillment.js";
import { ExpectationMock } from "./expectation-mock.js";

const stockStub = (levels: Record<string, Record<string, number>>): StockLevels => ({
  onHand: async (warehouseId, sku) => levels[warehouseId]?.[sku] ?? 0,
});

function setup(levels: Record<string, Record<string, number>>) {
  const schedule = new ExpectationMock<[ShipmentRequest]>("schedule");
  const notify = new ExpectationMock<[string, string]>("notifyBackorder");
  const scheduler: ShipmentScheduler = { schedule: async (r) => schedule.call(r) };
  const notifier: BackorderNotifier = { notifyBackorder: async (c, o) => notify.call(c, o) };
  const service = new FulfillmentService(["east", "west"], stockStub(levels), scheduler, notifier);
  return { service, schedule, notify };
}

const order: Order = {
  id: "ord-7",
  customerId: "cus-3",
  lines: [{ sku: "KETTLE-01", quantity: 2 }, { sku: "TEAPOT-02", quantity: 1 }],
};

test("schedules from the first warehouse that can ship the whole order", async () => {
  const { service, schedule, notify } = setup({
    east: { "KETTLE-01": 5, "TEAPOT-02": 0 },
    west: { "KETTLE-01": 2, "TEAPOT-02": 4 },
  });
  schedule.expect({ orderId: "ord-7", warehouseId: "west", lines: order.lines });

  await service.release(order);

  schedule.verify();
  notify.verify(); // no expectations, so any call would already have failed
});

test("a backordered order is never scheduled and the customer is told", async () => {
  const { service, schedule, notify } = setup({ east: { "KETTLE-01": 1 }, west: {} });
  notify.expect("cus-3", "ord-7");

  await service.release(order);

  notify.verify();
  schedule.verify();
});
```

يُظهر الاختبار الثاني ما تبرع فيه المحاكيات. يُفرض المتطلب «لا تجدول طلبًا متأخرًا أبدًا» بمحاكي مجدول بلا توقعات: إن استدعت `release` يومًا `schedule`، يرمي المحاكي استثناءً داخل `release`، بتتبع مكدس يشير إلى الاستدعاء.

للمقارنة، هذا الاختبار الأول مكتوبًا بجاسوس، باستخدام المساعد `mock.fn` من مشغّل الاختبارات في Node. رغم اسمه، يسجل الاستدعاءات ويترك الفحص لك بعد ذلك:

```typescript
import { mock, test } from "node:test";
import assert from "node:assert/strict";

test("spy version: schedules from the west warehouse", async () => {
  const schedule = mock.fn(async (_request: ShipmentRequest) => {});
  const notifyBackorder = mock.fn(async (_customerId: string, _orderId: string) => {});
  const service = new FulfillmentService(
    ["east", "west"],
    stockStub({ east: { "KETTLE-01": 5 }, west: { "KETTLE-01": 2, "TEAPOT-02": 4 } }),
    { schedule },
    { notifyBackorder },
  );

  await service.release(order);

  assert.deepEqual(schedule.mock.calls.map((c) => c.arguments), [
    [{ orderId: "ord-7", warehouseId: "west", lines: order.lines }],
  ]);
  assert.equal(notifyBackorder.mock.callCount(), 0);
});
```

كلاهما مشروع. تُقرأ نسخة الجاسوس بترتيب الترتيب والتنفيذ والتأكيد المألوف؛ وتصرّح نسخة المحاكي بالمحادثة المتوقعة مقدمًا وتفشل عند النقطة الدقيقة لاستدعاء خاطئ.

## متى تستخدمه

- السلوك قيد الاختبار أمر مرسل إلى متعاون: اخصم من بطاقة، أو جدول شحنة، أو انشر حدثًا، أو أرسل بريدًا.
- يقول متطلب إن شيئًا يجب *ألا* يحدث، وسيكون الاستدعاء الشارد مكلفًا.
- تصمم من الخارج إلى الداخل بـ[التطوير الموجه بالاختبار](../التطوير-الموجه-بالاختبار/) وتريد اكتشاف الواجهات التي يحتاجها كائن من جيران غير موجودين بعد.
- لا يمكن رصد آثار المتعاون بثمن رخيص بأي طريقة أخرى، والمزيف سيكون عملًا أكثر مما يستحق.
- الترتيب الدقيق للاستدعاءات أو عددها جزء من العقد، كما في دفعة يجب تفويضها قبل تحصيلها.

## متى لا تستخدمه

- للاستعلامات. إن كان متعاون يعيد بيانات فقط، فاستخدم [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/) وأكّد على نتيجة النظام قيد الاختبار؛ فتوقع استدعاء استعلام يقرن الاختبار بتفصيل تنفيذ.
- حين يعطي [الكائن المزيّف](../الكائن-المزيّف/) اختبارًا قائمًا على الحالة أوضح، مثل مستودع في الذاكرة تستطيع الاستعلام منه بعد التنفيذ.
- للأنواع التي لا تملكها، مثل عميل HTTP أو مشغّل قاعدة بيانات. محاكاة دوالها ترمّز تخمينك لكيفية تصرفها؛ غلّفها في واجهتك الخاصة وحاكِ تلك، أو اختبرها حقيقةً.
- لكائنات القيمة والدوال الخالصة. استخدم الشيء الحقيقي.
- حين يحتاج اختبار توقعات كثيرة عبر محاكيات كثيرة. تلك رائحة تصميم في النظام قيد الاختبار (متعاونون كثيرون جدًا) أو اختبار يحدد التنفيذ، وسيصبح [الاختبار الهش](../الاختبار-الهش/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يختبر الكائنات التي لا حالة قابلة للرصد خاصة بها | يقرن الاختبارات بالمحادثة بين الكائنات، فتكسرها إعادة الهيكلة |
| تفشل الاستدعاءات غير المتوقعة فورًا عند السطر المخالف | قد يجعل ضبط التوقعات قبل التنفيذ الاختبارات أصعب قراءة |
| يعبّر عن «يجب ألا يُستدعى» مباشرة | يسهل الإفراط في تحديد معاملات، وترتيب، وأعداد لا تهم |
| يقود اكتشاف واجهات أدوار ضيقة أثناء التصميم من الخارج إلى الداخل | قد ترمّز المحاكيات افتراضات خاطئة عن المتعاونين، فتنجح الاختبارات ويفشل التكامل |
| لا بنية تحتية لازمة، فالاختبارات سريعة وحتمية | كثيرًا ما تكون المحاكاة الكثيفة علامة على تصميم بمتعاونين كثيرين جدًا |

التوتر المحوري بين الدقة والمرونة. المحاكي الذي يحدد كل معامل وترتيب كل استدعاء يلتقط كل تغيير في السلوك، بما فيها التغييرات التي قصدت إجراءها. ويؤطر مقال Fowler «Mocks Aren't Stubs» هذا بصفته الفرق بين الاختبار الكلاسيكي (القائم على الحالة) والاختبار المحاكاتي (القائم على التفاعل). وموقف عملي يخدم معظم الفرق: لا تحاكِ إلا الأوامر الصادرة التي هي مغزى الاختبار، عند حدود كودك أنت، واستخدم العقب، والمزيفات، والكائنات الحقيقية لكل شيء آخر.

## ملاحظات التنفيذ

- **حاكِ الأدوار، لا الكائنات.** حاكِ الواجهات التي تصف دورًا يحتاجه النظام قيد الاختبار (`ShipmentScheduler`)، لا الأصناف الملموسة ذات الدوال الكثيرة غير المرتبطة.
- **لا تحاكِ إلا الأنواع التي تملكها.** ضع محوّلًا حول الواجهات البرمجية لأطراف ثالثة وحاكِ المحوّل؛ واختبر المحوّل نفسه مقابل الواجهة الحقيقية.
- **حدد أقل ما يمكن.** طابق المعاملات المهمة فقط (تقدم مكتبات كثيرة مطابقات مثل «أي سلسلة» أو «كائن يحتوي»). ولا تؤكد الترتيب ما لم يكن الترتيب هو المتطلب.
- **لا تتحقق من الاستعلامات ذات العقب.** إن أعادت دالة بيانات، فاضبط إجابتها وتوقف هناك؛ فتأكيد أنها استُدعيت زائد مع تأكيد النتيجة.
- **تذكّر التحقق.** تحتاج المحاكيات المكتوبة يدويًا استدعاء `verify()` صريحًا؛ وتتحقق مكتبات كثيرة تلقائيًا في نهاية كل اختبار، أو تقدم خطافًا لفعل ذلك. والتحقق المنسي يتجاهل الاستدعاءات المفقودة بصمت.
- **استخدم النمطين المتساهل والصارم عمدًا.** يفشل المحاكي الصارم عند أي استدعاء غير متوقع؛ ويتجاهلها المتساهل. والصارم صحيح حين تكون الاستدعاءات الشاردة خطرة؛ والمتساهل ألطف بإعادة الهيكلة.
- **ادعم المحاكيات باختبارات العقود.** لأن المحاكي يرمّز افتراضًا عن متعاونه، افحص ذلك الافتراض منفصلًا، باختبارات تكامل أو [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/).

## استخدامات معروفة

- قُدمت مقاربة الكائنات المحاكية أول مرة في الورقة البحثية الشهيرة «Endo-Testing: Unit Testing with Mock Objects» التي كتبها كلٌّ من Tim Mackinnon وSteve Freeman وPhilip Craig وقدموها في مؤتمر XP2000 للبرمجة القصوى.
- كانت jMock، التي أنشأها أعضاء من تلك المجموعة، وEasyMock من أوائل مكتبات المحاكاة في Java المبنية حول التوقعات والتحقق.
- جعلت Mockito أسلوب «التحقق بعد» شائعًا في Java؛ وتفعل Moq وNSubstitute الشيء نفسه في .NET.
- توفر `unittest.mock` في Python، و`fn` في Jest وVitest، و`mock` و`spy` في Sinon.JS محاكيات وجواسيس في منظوماتها.
- كتاب *Growing Object-Oriented Software, Guided by Tests* لـSteve Freeman وNat Pryce مثال عملي بطول كتاب للتصميم من الخارج إلى الداخل المدفوع بالمحاكيات.

## أنماط ذات صلة

- [بديل الاختبار](../بديل-الاختبار/): الفئة المظلة؛ والمحاكي النوع الذي يتحقق من استدعاءاته بنفسه.
- [جاسوس الاختبار](../جاسوس-الاختبار/): يسجل الاستدعاءات لتأكيدات لاحقة؛ أشيع بديل للمحاكي لفحص المخرجات.
- [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/): يقدم مدخلات بدلًا من فحص المخرجات؛ وكثيرًا ما يُستخدم بجانب محاكٍ في الاختبار نفسه.
- [الكائن المزيّف](../الكائن-المزيّف/): تنفيذ عامل خفيف، مفضل حين تكون الفحوص القائمة على الحالة ممكنة.
- [حقن التبعيات](../حقن-التبعيات/): كيف يبلغ المحاكي النظام قيد الاختبار.
- [أخبر ولا تسأل](../أخبر-ولا-تسأل/): أسلوب التصميم الذي ينتج كائنات يُختبر سلوكها على أفضل وجه بالمحاكيات.
- [الاختبار الهش](../الاختبار-الهش/): النمط المضاد الذي تسببه المحاكيات المفرطة التحديد.
- [التطوير الموجه بالاختبار](../التطوير-الموجه-بالاختبار/): الممارسة التي اختُرعت فيها المحاكيات وتطور فيها الأسلوب المحاكاتي.

## المراجع وقراءات إضافية

- Tim Mackinnon وSteve Freeman وPhilip Craig، «Endo-Testing: Unit Testing with Mock Objects»، مؤتمر XP2000، 2000.
- Steve Freeman وTim Mackinnon وNat Pryce وJoe Walnes، «Mock Roles, not Objects»، ملحق OOPSLA 2004. <https://www.jmock.org/oopsla2004.pdf>
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. <http://www.growing-object-oriented-software.com/>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. انظر «Mock Object». <http://xunitpatterns.com/Mock%20Object.html>
- Martin Fowler، «Mocks Aren't Stubs»، martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Vladimir Khorikov، *Unit Testing Principles, Practices, and Patterns*، Manning، 2020. يناقش متى تساعد المحاكيات ومتى تجعل الاختبارات هشة. <https://www.manning.com/books/unit-testing>
- توثيق Node.js، «Test runner: Mocking». <https://nodejs.org/api/test.html>
- ويكيبيديا، «Mock object». <https://en.wikipedia.org/wiki/Mock_object>
