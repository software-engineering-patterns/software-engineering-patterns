---
title: نقطة الفصل
slug: نقطة-الفصل
category: testing
kind: pattern
summary: مكان تستطيع فيه تغيير ما يفعله جزء من الكود دون تحرير الكود في ذلك المكان، يُستخدم لوضع الكود الموروث تحت الاختبار.
aliases:
  - نقطة الفصل
  - الدرز
  - درز الاختبار
  - الدرز الموروث
  - Seam
  - Test Seam
  - Legacy Seam
tags:
  - legacy-code
  - testability
  - dependency-breaking
  - unit-testing
related:
  - بديل-الاختبار
  - حقن-التبعيات
  - طريقة-البرعم
  - طريقة-الالتفاف
  - اختبار-التوصيف
  - التفرع-بالتجريد
  - الكائن-المتواضع
  - تطبيق-شجرة-التين-الخانقة
---
# نقطة الفصل

## ملخص

نقطة الفصل، أو الدرز (seam)، نقطة في برنامج تستطيع فيها استبدال سلوك بآخر دون تحرير الكود عند تلك النقطة. قدّم Michael Feathers الفكرة في *Working Effectively with Legacy Code* مفتاحًا لإدخال الكود غير المختبر إلى حاضنة اختبار: جد أو أنشئ درزًا بجوار كل اعتمادية محرجة (قاعدة البيانات، والساعة، وبوابة الدفع)، فيستطيع اختبارك استبدال شيء غير ضار هناك. ولكل درز نقطة تمكين، المكان الذي تقرر فيه أي سلوك يُستخدم.

## أسماء أخرى

درز الاختبار (Test Seam). ويستخدم Martin Fowler «الدرز الموروث» (Legacy Seam) حين يتحدث عن الدروز أداةً لرصد أجزاء نظام قديم واستبدالها أثناء التحديث.

## الغرض

جعل تشغيل جزء من الكود القائم بمعزل ممكنًا، واستشعار ما يفعله، واستبدال الأجزاء البطيئة، أو غير الحتمية، أو الخطرة، مع تغيير كود الإنتاج بأقل قدر وأكثره أمانًا.

## المشكلة

ترث مهمة فوترة شهرية. الصنف الذي يشغّلها طوله 400 سطر وبلا اختبارات. تقرأ دالة `run()` الوقت الحالي بـ`new Date()`، وتفتح اتصال قاعدة بيانات عبر مفرد على مستوى الوحدة، وتبني عميل HTTP لبوابة الدفع بمفتاح من البيئة، وتستدعي دالة `sendEmail` مستوردة حين يُرفض خصم. وتريد المالية تغييرًا: العملاء الذين تفشل بطاقتهم ثلاثة أشهر متتالية ينبغي تعليقهم بدلًا من إعادة المحاولة.

تودّ كتابة اختبار أولًا. لا تستطيع. إنشاء نسخة من الصنف لا يفعل شيئًا مثيرًا، واستدعاء `run()` سيخصم من بطاقات حقيقية مقابل بوابة حقيقية، باستخدام بيانات حقيقية، في أي يوم يصادف أن يعمل فيه الاختبار. وتستطيع محاولة إعادة هيكلة الصنف كاملًا حول واجهات، لكن ذلك تعديل كبير لكود بلا شبكة أمان، وهي بالضبط المخاطرة التي أردت أن تزيلها الاختبارات.

هذه معضلة [الكود الموروث](https://en.wikipedia.org/wiki/Legacy_code) كما يصوغها Feathers: لتغيير الكود بأمان تحتاج اختبارات، ولوضع الاختبارات كثيرًا ما يجب أن تغير الكود. والدروز طريقتك لكسر تلك الحلقة بأصغر التعديلات وأكثرها آلية ممكنة.

## السياق والقوى المؤثرة

- **تحتاج الاختبارات تحكمًا.** يثبّت الاختبار المفيد المدخلات (بما فيها الوقت والعشوائية) ويرصد المخرجات (بما فيها الآثار الجانبية مثل البريد الإلكتروني والخصومات).
- **يربط الكود الموروث متعاونيه ربطًا ثابتًا.** تُنشأ الكائنات بـ`new` داخل الدوال، وتُقرأ المتغيرات العامة مباشرة، وتُستورد الوحدات بمسار ثابت.
- **التعديلات بلا اختبارات محفوفة بالمخاطر.** كل تغيير تجريه لوضع الاختبارات غير محمي هو نفسه، فيجب أن تكون تلك التغييرات صغيرة وقريبة من الآلية.
- **يجب ألا يتحرك سلوك الإنتاج.** ينبغي أن يتصرف الكود بشكل مطابق في الإنتاج بعد إضافة الدرز.
- **تكلّف الدروز الوضوح.** كل معامل مضاف، أو خطاف تجاوز، أو مراوغة وحدة شيء يجب أن يفهمه القارئ التالي.
- **بعض الدروز أرخص من غيرها.** تقدم اللغة وسلسلة الأدوات أماكن مختلفة للتدخل، وتختلف في مدى صراحتها وهشاشتها.

## الحل

ابحث عن مكان يمكن فيه استبدال السلوك، وعن نقطة تمكينه. يضع Feathers التعريف بوضوح: «الدرز مكان تستطيع فيه تعديل السلوك في برنامجك دون التحرير في ذلك المكان». ويصف ثلاثة أنواع، ولكلٍّ منها مقابل مباشر في TypeScript.

- **درز الكائن.** يمر استدعاء عبر مرجع يمكن أن يتنوع نوعه الملموس. ونقطة التمكين حيثما يُنشأ الكائن أو يُمرر. في TypeScript يعني هذا معاملات المُنشئ أو الدالة ([حقن الاعتماديات](https://en.wikipedia.org/wiki/Dependency_injection) العادي)، أو دالة محمية يتجاوزها صنف اختبار فرعي. ودروز الكائنات أكثرها صراحة وعادةً أفضل خيار.
- **درز الربط.** يُحل الاستدعاء وقت الربط أو التحميل، فتغيّر ما يُربط. أمثلة Feathers مسارات الأصناف في C وJava؛ والمقابل في TypeScript نظام الوحدات. تستطيع مشغّلات الاختبارات مثل Vitest وJest استبدال وحدة في سجلها (`vi.mock`، و`jest.mock`)، فيُحل `import { sendEmail }` إلى مزيف. ونقطة التمكين ضبط الاختبار، خارج الكود.
- **درز المعالجة المسبقة.** يعيد معالج مسبق أو خطوة بناء كتابة الكود قبل تشغيله. في C هذا ماكرو؛ وفي بناء TypeScript هو `define` في المحزّم أو علم بيئة يُستبدل وقت البناء. هذه أقل الدروز ظهورًا ومن الأفضل إبقاؤها للحالات التي لا يبلغها النوعان الآخران.

المشاركون:

- **الكود قيد الاختبار**: الدالة الموروثة التي تريد تمرينها.
- **الاعتمادية**: المتعاون الذي يجعل الكود صعب الاختبار (الساعة، وقاعدة البيانات، والبوابة، والمرسل البريدي).
- **الدرز**: موضع الاستدعاء حيث يُوصل إلى الاعتمادية عبر شيء قابل للاستبدال.
- **نقطة التمكين**: حيث يُتخذ اختيار السلوك (معامل مُنشئ، أو صنف فرعي، أو محاكاة وحدة، أو علم بناء).
- **البديل**: [بديل الاختبار](../بديل-الاختبار/) الذي يحل محله أثناء الاختبارات.

توجد عدة تقنيات لكسر الاعتماديات في كتالوج Feathers أساسًا لإنشاء دروز الكائنات: Parameterize Constructor، وExtract and Override Call، وExtract and Override Factory Method، وExtract Interface. كلٌّ منها تعديل صغير شبه آلي يبقي سلوك الإنتاج كما هو.

## البنية

```mermaid
flowchart LR
    Caller["Code under test"] --> Seam{{"Seam: call through a replaceable reference"}}
    Seam -->|"production wiring"| Real["Real dependency (gateway, clock, mailer)"]
    Seam -->|"test wiring"| Double["Test double"]
    Enabling["Enabling point (constructor, subclass, module mock)"] -.decides.-> Seam
```

لا يتغير الكود قيد الاختبار أبدًا بين تشغيلات الإنتاج والاختبار. فهو يستدعي دائمًا عبر الدرز. وما يختلف القرار المتخذ عند نقطة التمكين: يمرر توصيل الإنتاج المتعاون الحقيقي، بينما يمرر الاختبار بديلًا. وإن لم تستطع تسمية نقطة التمكين، فلم تجد درزًا، بل مجرد استدعاء.

## مثال

هذه مهمة الفوترة كما وجدتها، مختزلة إلى الأجزاء المهمة.

```typescript
// monthly-billing-run.ts (before)
import { sendEmail } from "./mailer.js";
import { PaymentGatewayClient } from "./payment-gateway.js";
import { subscriptions } from "./db.js";

export class MonthlyBillingRun {
  async run(): Promise<number> {
    const today = new Date();
    const gateway = new PaymentGatewayClient(process.env.GATEWAY_KEY ?? "");
    const due = await subscriptions.findDue(today);
    let charged = 0;
    for (const sub of due) {
      const result = await gateway.charge(sub.customerId, sub.priceCents, `${sub.id}:${today.toISOString().slice(0, 7)}`);
      if (result.ok) {
        await subscriptions.markBilled(sub.id, today);
        charged++;
      } else {
        await sendEmail(sub.email, "Payment declined", `We could not charge your card (${result.declineCode}).`);
      }
    }
    return charged;
  }
}
```

ثلاثة تعديلات تنشئ دروز كائنات دون تغيير السلوك. تنقل Parameterize Constructor المتعاونين المربوطين ثابتًا إلى معاملات مُنشئ قيمها الافتراضية هي بالضبط القيم القديمة، فيظل كل مستدعٍ قائم يعمل. ويبقى المرسل البريدي استيرادًا؛ وستصل إليه عبر درز ربط بدلًا من ذلك.

```typescript
// monthly-billing-run.ts (after)
import { sendEmail } from "./mailer.js";
import { PaymentGatewayClient } from "./payment-gateway.js";
import { subscriptions } from "./db.js";

export interface Subscription { id: string; customerId: string; email: string; priceCents: number }
export interface ChargeResult { ok: boolean; declineCode?: string }
export interface ChargeGateway {
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<ChargeResult>;
}
export interface SubscriptionStore {
  findDue(asOf: Date): Promise<Subscription[]>;
  markBilled(id: string, billedAt: Date): Promise<void>;
}
export interface Clock { now(): Date }

const systemClock: Clock = { now: () => new Date() };

export class MonthlyBillingRun {
  constructor(
    private readonly store: SubscriptionStore = subscriptions,
    private readonly gateway: ChargeGateway = new PaymentGatewayClient(process.env.GATEWAY_KEY ?? ""),
    private readonly clock: Clock = systemClock,
  ) {}

  async run(): Promise<number> {
    const today = this.clock.now();
    const due = await this.store.findDue(today);
    let charged = 0;
    for (const sub of due) {
      const period = today.toISOString().slice(0, 7);
      const result = await this.gateway.charge(sub.customerId, sub.priceCents, `${sub.id}:${period}`);
      if (result.ok) {
        await this.store.markBilled(sub.id, today);
        charged++;
      } else {
        await sendEmail(sub.email, "Payment declined", `We could not charge your card (${result.declineCode}).`);
      }
    }
    return charged;
  }
}
```

الآن يستطيع الاختبار تثبيت الساعة، وتزييف المخزن والبوابة عبر دروز الكائنات، واستبدال المرسل البريدي عبر درز الربط. ويرفع Vitest `vi.mock` فوق الاستيرادات، فيستقبل `monthly-billing-run.ts` الدالة `sendEmail` المزيفة.

```typescript
// monthly-billing-run.test.ts
import { describe, it, expect, vi } from "vitest";
import { sendEmail } from "./mailer.js";
import { MonthlyBillingRun, type ChargeGateway, type Subscription, type SubscriptionStore } from "./monthly-billing-run.js";

vi.mock("./mailer.js", () => ({ sendEmail: vi.fn(async () => undefined) }));
vi.mock("./db.js", () => ({ subscriptions: {} })); // keep the real database out of the test process

const alice: Subscription = { id: "sub_1", customerId: "cus_1", email: "alice@example.com", priceCents: 1_900 };
const bob: Subscription = { id: "sub_2", customerId: "cus_2", email: "bob@example.com", priceCents: 4_900 };

describe("MonthlyBillingRun", () => {
  it("charges due subscriptions and emails customers whose card is declined", async () => {
    const billed: string[] = [];
    const store: SubscriptionStore = {
      findDue: async () => [alice, bob],
      markBilled: async (id) => { billed.push(id); },
    };
    const gateway: ChargeGateway = {
      charge: async (customerId) => (customerId === "cus_1" ? { ok: true } : { ok: false, declineCode: "insufficient_funds" }),
    };
    const clock = { now: () => new Date("2026-03-01T06:00:00Z") };

    const charged = await new MonthlyBillingRun(store, gateway, clock).run();

    expect(charged).toBe(1);
    expect(billed).toEqual(["sub_1"]);
    expect(sendEmail).toHaveBeenCalledWith("bob@example.com", "Payment declined", expect.stringContaining("insufficient_funds"));
  });
});
```

مع نجاح هذا الاختبار، تستطيع إضافة قاعدة التعليق باختبار خاص بها. لاحظ المقايضة التي أجريتها: دروز الكائنات الآن جزء من الشكل العام للصنف، وهذا تحسين تصميم دائم، بينما محاكاة الوحدة حيلة للاختبار فقط تقرن الاختبار بمسار ملف.

## متى تستخدمه

- تحتاج تغيير كود بلا اختبارات لا يمكن إنشاء نسخة منه أو تشغيله في حاضنة اختبار كما هو.
- تصل دالة إلى اعتمادية بطيئة، أو غير حتمية، أو خطرة مباشرة: ساعة النظام، والأرقام العشوائية، واستدعاءات الشبكة، ونظام الملفات، وقاعدة بيانات الإنتاج.
- تريد رصد أثر جانبي (بريد مرسل، أو خصم منفذ) لا يعيده الكود أبدًا لمستدعيه.
- تحضّر لإعادة هيكلة أكبر، مثل [التفرع بالتجريد](../التفرع-بالتجريد/) أو [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/)، وتحتاج مكانًا لإعادة توجيه الاستدعاءات.
- يجب أن تبقي التعديل صغيرًا لأن الكود محفوف بالمخاطر ونافذة التغيير قصيرة.

## متى لا تستخدمه

- في كود جديد تصممه الآن. مرر الاعتماديات صراحة من البداية بـ[حقن التبعيات](../حقن-التبعيات/)؛ فالدرز تعديل لاحق.
- حين يمكن إخراج المنطق الذي تهتم به إلى دالة نقية بلا اعتماديات إطلاقًا. اختبر الدالة مباشرة وتخطَّ الاستبدال.
- حين تكون محاكاة الوحدة الدرز الوحيد وتحتاج تزييف نصف البرنامج. هذه علامة أن الاختبار في المستوى الخطأ؛ فكّر في اختبار تكامل مقابل اعتمادية حقيقية لكن محلية.
- موطنًا دائمًا لدروز المعالجة المسبقة أو المحاكاة العامة التي لا يتذكرها أحد. تجعل نقاط التمكين المخفية الاستدلال على سلوك الإنتاج صعبًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يضع الكود غير القابل للاختبار تحت الاختبار بتعديلات صغيرة منخفضة المخاطر | يضيف معاملات، أو خطافات تجاوز، أو مراوغة يجب أن يفهمها القراء |
| يبقى سلوك الإنتاج كما هو حين تطابق القيم الافتراضية التوصيل القديم | قد تخفي المعاملات الافتراضية أي المتعاونين يستخدمهم الصنف فعلًا |
| تترك دروز الكائنات التصميم عادةً أفضل من قبل | تقرن دروز الربط (محاكاة الوحدات) الاختبارات بمسارات الملفات وترتيب التحميل |
| يدع الاختبارات تتحكم في الوقت، والعشوائية، والآثار الجانبية | تنتج البدائل الكثيرة جدًا اختبارات تتحقق من المحاكيات لا من الكود |
| يعطي إعادات الهيكلة اللاحقة مكانًا لإعادة توجيه السلوك | تنكسر دروز الصنف الفرعي والتجاوز إن أُعيدت تسمية الدالة المتجاوزة أو ضُمّنت |

التوتر المحوري بين وضع الاختبارات بسرعة وإبقاء التصميم صادقًا. أسرع درز (محاكاة وحدة أو دالة محمية متجاوزة) لا يطلب شيئًا تقريبًا من كود الإنتاج، لكنه يترك بنية الاعتماديات الحقيقية مخفية. وأنظف درز (معامل مُنشئ صريح بنوع واجهة صغيرة) يتطلب تحريرًا أكثر قليلًا ويجعل الاعتماديات مرئية. فضّل دروز الكائنات، واستخدم دروز الربط لكسب موطئ قدم، وعامل كل درز ربط ملاحظةً للعودة وجعل الاعتمادية صريحة حين تحميك الاختبارات.

## ملاحظات التنفيذ

- **أبقِ القيم الافتراضية مطابقة للتوصيل القديم.** لا تكون Parameterize Constructor آمنة إلا حين تكون القيمة الافتراضية بالضبط ما كان الكود ينشئه سابقًا. راجع هذا السطر بعناية: هو أخطر جزء في التعديل.
- **Extract and Override خطوة أولى جيدة.** حين لا تستطيع تغيير المُنشئ (لأن إطارًا ينشئ الكائن)، انقل استدعاء الاعتمادية إلى دالة `protected` وتجاوزها في صنف اختبار فرعي.
- **قدّم واجهات صغيرة.** تصرّح `ChargeGateway` أعلاه فقط بالدالة الواحدة التي تحتاجها عملية الفوترة. تجعل الواجهة الضيقة كتابة البديل تافهة وتتبع [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/).
- **انتبه لآثار الاستيراد الجانبية.** استيراد وحدة تفتح اتصالًا وقت التحميل يُفشل درز الكائن؛ وقد تحتاج درز ربط لتلك الوحدة أيضًا، كما يفعل المثال لـ`db.js`.
- **تعمل الدروز للإنتاج أيضًا.** يلاحظ Fowler أن الأماكن نفسها تدعك تُدرج مجسات للمراقبة وتعيد توجيه تدفق البرنامج أثناء إزاحة الأنظمة الموروثة.
- **حين يوجد درز، تسهل الخطوات التالية.** يضيف [طريقة البرعم](../طريقة-البرعم/) و[طريقة الالتفاف](../طريقة-الالتفاف/) سلوكًا جديدًا بجوار الكود القديم؛ ويسجل [اختبار التوصيف](../اختبار-التوصيف/) ما يفعله الكود القديم عبر الدروز التي أنشأتها.

## استخدامات معروفة

- يستبدل `vi.mock` في Vitest و`jest.mock` في Jest الوحدات في سجل المشغّل، وهذا درز ربط لـJavaScript وTypeScript.
- تستبدل `unittest.mock.patch` في Python السمات وقت التشغيل، وهو درز مبني على [الترقيع الحي](https://en.wikipedia.org/wiki/Monkey_patch).
- تستخدم مجموعات اختبار C وC++ عادةً دروز الربط بربط كائنات اختبار مكان مكتبات الإنتاج.
- تصف ملاحظة Fowler «Legacy Seam» الدروز تقنيةً قياسية في أعمال تحديث الأنظمة الموروثة.

## أنماط ذات صلة

- [بديل الاختبار](../بديل-الاختبار/): البديل الذي يدعك الدرز تُدرجه.
- [حقن التبعيات](../حقن-التبعيات/): التصميم الذي يجعل دروز الكائنات الافتراض بدلًا من تعديل لاحق.
- [طريقة البرعم](../طريقة-البرعم/) و[طريقة الالتفاف](../طريقة-الالتفاف/): طرق لإضافة سلوك إلى الكود الموروث، عادةً مباشرة بعد فتح درز.
- [اختبار التوصيف](../اختبار-التوصيف/): الاختبارات التي تكتبها عادةً حين يدع الدرز الكود يعمل في حاضنة.
- [الكائن المتواضع](../الكائن-المتواضع/): ينقل المنطق بعيدًا عن حد صعب الاختبار، فتقل الدروز اللازمة هناك.
- [التفرع بالتجريد](../التفرع-بالتجريد/): ينمّي درزًا إلى تجريد كامل يدعك تستبدل تنفيذًا تدريجيًا.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): يستبدل نظامًا قطعة قطعة، كثيرًا بتوجيه الاستدعاءات عبر الدروز.

## المراجع وقراءات إضافية

- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. الفصل 4، «The Seam Model»، وكتالوج تقنيات كسر الاعتماديات. <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Martin Fowler، «Legacy Seam»، martinfowler.com، 2024. <https://martinfowler.com/bliki/LegacySeam.html>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. <http://xunitpatterns.com/>
- Martin Fowler، «Mocks Aren't Stubs»، martinfowler.com، 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. <https://martinfowler.com/books/refactoring.html>
- توثيق Vitest، «Mocking». <https://vitest.dev/guide/mocking>
- ويكيبيديا، «Legacy code». <https://en.wikipedia.org/wiki/Legacy_code>
