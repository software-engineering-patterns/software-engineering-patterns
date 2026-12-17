---
title: نواة وظيفية، غلاف أمري
slug: نواة-وظيفية-غلاف-أمري
category: functional
kind: pattern
summary: ضع القرارات في دوال نقية على قيم عادية وادفع كل الإدخال والإخراج إلى طبقة خارجية رقيقة تجمع المدخلات، وتستدعي النواة، وتنفذ نتائجها.
aliases:
  - نواة وظيفية، غلاف أمري
  - شطيرة غير نقية
  - النواة النقية
  - الغلاف ذو الآثار
  - Functional Core
  - Imperative Shell
  - Impureim Sandwich
  - Pure Core
  - Effectful Shell
tags:
  - architecture
  - purity
  - testability
  - side-effects
related:
  - الدالة-النقية
  - الكائن-المتواضع
  - المعمارية-السداسية
  - الموناد-الحر
  - النهائي-دون-وسوم
  - الكائن-غير-القابل-للتغيير
  - فصل-الأوامر-عن-الاستعلامات
  - المُختزِل
---
# نواة وظيفية، غلاف أمري

## ملخص

قسّم الميزة إلى طبقتين. النواة الوظيفية مجموعة [دوال نقية](https://en.wikipedia.org/wiki/Pure_function) تأخذ بيانات عادية، وتتخذ كل قرار، وتُرجع بيانات عادية تصف ما ينبغي أن يحدث. والغلاف الأمري طبقة رقيقة تقرأ الساعة، وقاعدة البيانات، والشبكة، وتستدعي النواة، ثم تؤدي الأفعال التي أرجعتها النواة. يعيش تقريبًا كل المنطق وتقريبًا كل الاختبارات في النواة؛ وللغلاف فروع قليلة وتغطيه حفنة من اختبارات التكامل.

## أسماء أخرى

الشطيرة غير النقية (impureim sandwich، اسم Mark Seemann للشكل: قراءة غير نقية، وقرار نقي، وكتابة غير نقية). والنواة النقية، والغلاف ذو الآثار.

## الغرض

جعل جزء النظام الذي يحتوي القرارات المثيرة تافه الاختبار وسهل الفهم، بإبقائه خاليًا من [الآثار الجانبية](https://en.wikipedia.org/wiki/Side_effect_(computer_science))، وحصر الآثار في طبقة خارجية صغيرة لا منطق خاصًا بها تقريبًا.

## المشكلة

تجدد خدمة اشتراكات خطط العملاء كل ليلة. تدور مهمة التجديد، كما كُتبت أولًا، على الاشتراكات المستحقة اليوم، ولكلٍّ منها تقرأ طريقة دفع العميل من قاعدة البيانات، وتفحص إن انتهت صلاحية البطاقة، وتستدعي `Date.now()` لحساب فترات السماح، وتخصم من البطاقة عبر بوابة الدفع، وتحدّث صف الاشتراك، وترسل بريدًا. ونمت القواعد: تحصل الخطط السنوية على فترة سماح 7 أيام، والشهرية 3 أيام، ويُعاد الخصم الفاشل في اليوم 1 واليوم 3، ويلغي الإخفاق الثالث الخطة.

اختبار «خطة شهرية أخفقت بطاقتها مرتين، الآن في اليوم 3 من السماح، تُلغى» يتطلب قاعدة بيانات مبذورة بالصفوف الصحيحة، وبوابة دفع بديلة مهيأة للإخفاق، وساعة مزيفة، وجاسوس بريد، كلها مُعدّة بالترتيب الصحيح. كل اختبار خمسون سطرًا من الإعداد لسطر تأكيد واحد. والاختبارات بطيئة، فنادرًا ما يشغّلها المطورون، وتنكسر كلما تغيّر SQL مع أن قاعدة العمل لم تتغير.

القواعد والتمديدات متشابكة. لا تستطيع اختبار أحدهما بلا الآخر.

## السياق والقوى المؤثرة

- **تتغير قواعد العمل كثيرًا وتستحق اختبارات سريعة كثيرة.** فترات السماح وجداول الإعادة هي حيث العلل.
- **الإدخال والإخراج بطيء، ومتقلب، وصعب التزييف.** تجعل قواعد البيانات، والبوابات، والساعات الاختبارات بطيئة وغير حتمية.
- **تقرن البدائل الوهمية الاختبارات بالتنفيذ.** التحقق من «استُدعيت `charge` مرة، ثم `update`» ينكسر حين تعيد ترتيب استدعاءات غير ضارة.
- **تحتاج بعض القرارات بيانات لا تحصل عليها إلا في المنتصف.** تحدد نتيجة الخصم الخطوة التالية، ما يدفع ضد تسلسل صارم من القراءة والقرار والكتابة.
- **يحب المطورون كتابة الشيفرة من الأعلى للأسفل.** تداخل القراءات، والقرارات، والكتابات هو المسودة الأولى الطبيعية.
- **النقاء في لغة لا تفرضه** يعتمد على الانضباط: ستسمح TypeScript لدالة «نواة» باستدعاء `fetch`.

## الحل

أعد هيكلة كل عملية إلى ثلاث خطوات:

1. **اجمع** (الغلاف): اقرأ كل ما يحتاجه القرار: صفوفًا من قاعدة البيانات، والوقت الحالي، والتهيئة. حوّلها إلى قيم عادية غير قابلة للتغيير.
2. **قرّر** (النواة): استدعِ دوالَّ نقية بتلك القيم. تُرجع نتيجة تصف المآل، كثيرًا قائمة أوامر مثل «اخصم من هذه البطاقة»، و«علّم هذا الاشتراك متأخر السداد»، و«أرسل هذا البريد».
3. **تصرّف** (الغلاف): نفّذ الأوامر الموصوفة، بالترتيب، مقابل العالم الحقيقي.

حين يعتمد قرار على نتيجة فعل (اخصم أولًا، ثم قرر بناءً على النجاح)، كرر الشطيرة: يؤدي الغلاف الخصم، ثم يمرر المآل عائدًا إلى دالة نقية أخرى. ولا تستدعي النواة الغلاف أبدًا. تشير التبعيات إلى الداخل، كما في [المعمارية السداسية](../المعمارية-السداسية/)، لكن النواة لا تستدعي حتى المنافذ: إنها تُرجع قيمًا.

المشاركون:

- **دوال النواة**: نقية، وحتمية، وتزامنية. المدخلات والمخرجات بيانات عادية، ويُفضل أن تكون [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/).
- **قيم القرار**: البيانات التي تُرجعها النواة، كثيرًا [اتحاد موسوم](https://en.wikipedia.org/wiki/Tagged_union) من الأوامر أو الأحداث.
- **الغلاف**: الشيفرة التي تتحدث إلى العالم الخارجي. فيه أقل ما يمكن من الشروط، ويُفضل ألا يكون فيه شيء سوى التوزيع على قيم القرار.
- **جذر التركيب**: حيث يُوصل الغلاف بالبنية التحتية الحقيقية، مثل معالج HTTP، أو مهمة مجدولة، أو نقطة دخول سطر أوامر.

وضع Gary Bernhardt، الذي سمّى النمط، الخط ببساطة: للنواة مسارات كثيرة ولا تبعيات، فتختبرها وحدةً بكثافة؛ وللغلاف تبعيات كثيرة ومسارات قليلة، فتختبره تكاملًا بخفة.

## البنية

```mermaid
flowchart LR
    subgraph Shell[Imperative shell]
        R[Read: DB, clock, config]
        A[Act: charge, update, email]
    end
    subgraph Core[Functional core]
        D[planRenewal: pure function]
    end
    R -->|plain values| D
    D -->|list of actions| A
    A -->|charge outcome| D2[applyChargeResult: pure function]
    D2 -->|more actions| A
```

تتدفق البيانات في اتجاه واحد لكل شطيرة. يقرأ الغلاف، ويسلّم القيم للنواة، وينفذ ما يعود. وتعالج شطيرة ثانية أصغر مآل الخصم. ولا شيء في صندوق `Core` يستورد أي شيء من صندوق `Shell`.

## مثال

تحمل النواة قواعد التجديد. تأخذ لقطة من اشتراك والوقت الحالي وتُرجع قرارًا.

```typescript
// ---- Functional core: no imports from infrastructure, no Date.now(), no await.

type Plan = "monthly" | "annual";

interface Subscription {
  readonly id: string;
  readonly customerEmail: string;
  readonly plan: Plan;
  readonly priceCents: number;
  readonly renewsAt: Date;
  readonly failedAttempts: number;
  readonly cardExpiresAt: Date;
}

type Action =
  | { readonly type: "charge"; readonly subscriptionId: string; readonly amountCents: number }
  | { readonly type: "markPastDue"; readonly subscriptionId: string; readonly failedAttempts: number }
  | { readonly type: "cancel"; readonly subscriptionId: string; readonly reason: string }
  | { readonly type: "renew"; readonly subscriptionId: string; readonly nextRenewal: Date }
  | { readonly type: "email"; readonly to: string; readonly template: "card-expired" | "payment-failed" | "canceled" | "renewed" };

const DAY_MS = 86_400_000;
const GRACE_DAYS: Record<Plan, number> = { monthly: 3, annual: 7 };
const MAX_ATTEMPTS = 3;

export function planRenewal(sub: Subscription, now: Date): Action[] {
  if (now < sub.renewsAt) return [];

  const daysOverdue = Math.floor((now.getTime() - sub.renewsAt.getTime()) / DAY_MS);
  if (daysOverdue > GRACE_DAYS[sub.plan] || sub.failedAttempts >= MAX_ATTEMPTS) {
    return [
      { type: "cancel", subscriptionId: sub.id, reason: "payment not received within grace period" },
      { type: "email", to: sub.customerEmail, template: "canceled" },
    ];
  }
  if (sub.cardExpiresAt <= now) {
    return [{ type: "email", to: sub.customerEmail, template: "card-expired" }];
  }
  return [{ type: "charge", subscriptionId: sub.id, amountCents: sub.priceCents }];
}

export function applyChargeResult(sub: Subscription, succeeded: boolean): Action[] {
  if (succeeded) {
    const months = sub.plan === "annual" ? 12 : 1;
    const next = new Date(sub.renewsAt);
    next.setUTCMonth(next.getUTCMonth() + months);
    return [
      { type: "renew", subscriptionId: sub.id, nextRenewal: next },
      { type: "email", to: sub.customerEmail, template: "renewed" },
    ];
  }
  return [
    { type: "markPastDue", subscriptionId: sub.id, failedAttempts: sub.failedAttempts + 1 },
    { type: "email", to: sub.customerEmail, template: "payment-failed" },
  ];
}
```

الغلاف مملّ عن قصد. يقرأ، ويستدعي النواة، ويوزّع الأفعال.

```typescript
// ---- Imperative shell: all I/O lives here.

interface SubscriptionStore {
  dueOnOrBefore(date: Date): Promise<Subscription[]>;
  renew(id: string, nextRenewal: Date): Promise<void>;
  markPastDue(id: string, failedAttempts: number): Promise<void>;
  cancel(id: string, reason: string): Promise<void>;
}
interface PaymentGateway { charge(subscriptionId: string, amountCents: number): Promise<{ ok: boolean }> }
interface Mailer { send(to: string, template: string): Promise<void> }

export async function runNightlyRenewals(
  store: SubscriptionStore,
  payments: PaymentGateway,
  mailer: Mailer,
  clock: () => Date = () => new Date(),
): Promise<void> {
  const now = clock();
  for (const sub of await store.dueOnOrBefore(now)) {
    for (const action of planRenewal(sub, now)) {
      if (action.type === "charge") {
        const { ok } = await payments.charge(action.subscriptionId, action.amountCents);
        for (const followUp of applyChargeResult(sub, ok)) await perform(followUp);
      } else {
        await perform(action);
      }
    }
  }

  async function perform(action: Action): Promise<void> {
    switch (action.type) {
      case "renew": return store.renew(action.subscriptionId, action.nextRenewal);
      case "markPastDue": return store.markPastDue(action.subscriptionId, action.failedAttempts);
      case "cancel": return store.cancel(action.subscriptionId, action.reason);
      case "email": return mailer.send(action.to, action.template);
      case "charge": throw new Error("charge must be handled by the caller");
    }
  }
}
```

لا تحتاج اختبارات القواعد أي تزييفات إطلاقًا. كلٌّ منها سطر مدخل وسطر مخرج متوقع:

```typescript
import { strict as assert } from "node:assert";

const base: Subscription = {
  id: "sub_42",
  customerEmail: "ana@example.com",
  plan: "monthly",
  priceCents: 1_500,
  renewsAt: new Date("2026-03-01T00:00:00Z"),
  failedAttempts: 2,
  cardExpiresAt: new Date("2028-01-01T00:00:00Z"),
};

// Monthly plan, two failures, day 4: past the 3-day grace period, so cancel.
assert.deepEqual(
  planRenewal(base, new Date("2026-03-05T09:00:00Z")).map((a) => a.type),
  ["cancel", "email"],
);

// Same plan on day 2: try the charge again.
assert.deepEqual(planRenewal(base, new Date("2026-03-03T09:00:00Z"))[0], {
  type: "charge",
  subscriptionId: "sub_42",
  amountCents: 1_500,
});
```

يحصل الغلاف على اختبار تكامل أو اثنين مقابل قاعدة بيانات حقيقية وبوابة دفع تجريبية، يفحصان أن الأفعال تُنفذ، لا أي الأفعال تُختار.

## متى تستخدمه

- حين تكون لميزة قواعد عمل غير تافهة (التسعير، والجدولة، والأهلية، وانتقالات سير العمل) مختلطة بالإدخال والإخراج.
- حين تكون اختباراتك بطيئة أو ثقيلة البدائل الوهمية لأنه لا يمكن تمرين القواعد بلا بنية تحتية.
- حين تريد سلوكًا حتميًا تستطيع إعادة تشغيله: غذِّ النواة المدخلات نفسها واحصل على القرارات نفسها، وهذا مفيد لتصحيح حوادث الإنتاج.
- حين يناسب العمل طبيعيًا القراءة والقرار والكتابة: معالجات الطلبات، والمهام الدفعية، ومستهلكو الرسائل، وحلقات الألعاب، ودوال تحديث واجهة المستخدم (Elm Architecture هي هذا النمط مطبقًا على واجهات المستخدم).
- حين تريد خطوة لطيفة نحو البرمجة الوظيفية في قاعدة شيفرة كائنية التوجه بلا مكتبات جديدة أو آليات على مستوى الأنواع.

## متى لا تستخدمه

- حين تكون الشيفرة كلها تقريبًا إدخالًا وإخراجًا بقرارات تافهة، مثل وكيل أو مهمة نسخ بيانات. فالنواة بـ`if` واحدة لا تستحق التقسيم.
- حين تحتاج القرارات بيانات أكبر من أن تُحمّل مقدمًا ويجب أن تُدفق أو تُجلب بكسل، مثل مسح مليار صف. هنا يناسب تصميم متدفق، أو تجريد آثار مثل [الموناد الحر](../الموناد-الحر/) أو [النهائي دون وسوم](../النهائي-دون-وسوم/)، أفضل.
- حين يعتمد القرار على جولات إدخال وإخراج كثيرة متداخلة مع المنطق، مثل بروتوكول تفاوض. فينتهي بك الأمر بشطائر ضئيلة كثيرة لدرجة أن التقسيم يكف عن المساعدة.
- الأنظمة الصارمة في الوقت الحقيقي أو المسارات الساخنة جدًا حيث بناء قوائم أفعال وسيطة مكلف جدًا.
- حين تملك قاعدة البيانات القواعد (الإجراءات المخزنة، والقيود) وشيفرة التطبيق رقيقة عن عمد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُختبر القواعد بقيم عادية: سريعة، وحتمية، وبلا بدائل وهمية | يتطلب جمع المدخلات مقدمًا، ما قد يجلب أكثر من اللازم |
| شيفرة النواة سهلة القراءة والفهم محليًا | يحتاج سير العمل متعدد الخطوات عدة شطائر، ما قد يبدو مجزأً |
| القرارات بيانات، فيمكن تسجيلها، أو تدقيقها، أو معاينتها | تضيف أنواع الأفعال مفردات صغيرة للصيانة |
| لا حاجة إلى إطار عمل أو مكتبة | لا تفرض TypeScript النقاء؛ فعلى الانضباط والفحص فعل ذلك |
| يشجع الدوال الصغيرة القابلة للتركيب والبيانات غير القابلة للتغيير | يحتاج المطورون المعتادون على شيفرة «افعلها أثناء السير» تغيير عاداتهم |

التوتر المحوري بين الجمع المسبق والجلب عند الطلب. لا تستطيع النواة النقية القرار إلا بالبيانات التي سُلّمت لها، فيجب أن يتوقع الغلاف ما تحتاجه النواة. وحين تكون تلك المجموعة صغيرة ومتوقعة، وهذا حال معظم عمليات العمل، يكون النمط قريبًا من المجاني ويؤتي ثماره بكثافة في قابلية الاختبار. وحين تعتمد البيانات المطلوبة على قرارات سابقة في سلاسل عميقة، فإما تقبّل عدة شطائر أو مد يدك إلى تجريد آثار يتيح للشيفرة النقية طلب البيانات، بثمن آليات أكثر.

## ملاحظات التنفيذ

- **مرر الوقت إلى الداخل.** `Date.now()` ومولدات الأعداد العشوائية مدخلات. اقرأها في الغلاف ومررها وسائطَ.
- **أرجع قرارات، لا استدعاءات راجعة.** إرجاع قائمة أفعال موسومة يبقي النواة قابلة للفحص. وإرجاع إغلاقات تؤدي إدخالًا وإخراجًا يهرّب الغلاف عائدًا.
- **أبقِ الغلاف خاليًا من شروط العمل.** إن وجدت `if (sub.plan === "annual")` في الغلاف، فانقلها إلى النواة. وهذا الانضباط نفسه كـ[الكائن المتواضع](../الكائن-المتواضع/).
- **افرض الحد.** ضع النواة في وحدة أو حزمة خاصة وامنع استيراد وحدات البنية التحتية بقاعدة فحص.
- **احترم أدوار الاستعلامات والأوامر.** دوال النواة استعلامات بمعنى [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): تجيب عن أسئلة. ويصدر الغلاف الأوامر.
- **اقرنه باختبارات قائمة على الخصائص.** الدوال النقية أهداف مثالية: «الخصم الناجح يقدّم تاريخ التجديد دائمًا» يمكن فحصه على آلاف الاشتراكات المولّدة.
- **استخدم شكل المختزل للحالة طويلة العمر.** لواجهات المستخدم أو الأنظمة المبنية على مصادر الأحداث، النواة كثيرًا `(state, event) => [state, actions]`، [المُختزِل](../المُختزِل/) يُرجع أوامر أيضًا.

## استخدامات معروفة

- قدّم بث Destroy All Software الشاشي لـGary Bernhardt ومحاضرته «Boundaries» (2012) الاسم وعرضاه بعميل Twitter.
- تهيكل Elm Architecture كل تطبيق Elm دالة `update` نقية تُرجع نموذجًا جديدًا وأوامر، مع بيئة التشغيل غلافًا.
- مختزلات Redux دوال نقية على الحالة والأفعال، مع برمجيات وسيطة مثل thunks وsagas غلافًا ذا آثار.
- تطبق كتابات Mark Seemann عن «الشطيرة غير النقية» البنية نفسها على معالجات طلبات ASP.NET.

## أنماط ذات صلة

- [الدالة النقية](../الدالة-النقية/): لبنة بناء النواة.
- [الكائن المتواضع](../الكائن-المتواضع/): نمط الاختبار ذو الغريزة نفسها؛ اجعل الجزء الصعب الاختبار رقيقًا لدرجة أنه بالكاد يحتاج اختبارًا.
- [المعمارية السداسية](../المعمارية-السداسية/): يعزل أيضًا المجال عن البنية التحتية، لكن عبر منافذ يستدعيها المجال؛ وهنا لا تستدعي النواة شيئًا.
- [الموناد الحر](../الموناد-الحر/) و[النهائي دون وسوم](../النهائي-دون-وسوم/): تقنيات أثقل تتيح للشيفرة النقية طلب آثار في منتصف الحساب حين لا تكفي شطيرة واحدة.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): الشكل الطبيعي للقيم العابرة للحد.
- [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): تجيب النواة عن الاستعلامات؛ ويصدر الغلاف الأوامر.
- [المُختزِل](../المُختزِل/): شكل شائع للنواة في الأنظمة المدفوعة بالأحداث وأنظمة واجهات المستخدم.

## المراجع وقراءات إضافية

- Gary Bernhardt، «Functional Core, Imperative Shell»، بث Destroy All Software الشاشي، 2012. <https://www.destroyallsoftware.com/screencasts/catalog/functional-core-imperative-shell>
- Gary Bernhardt، «Boundaries»، محاضرة في SCNA، 2012. <https://www.destroyallsoftware.com/talks/boundaries>
- Mark Seemann، «Impureim sandwich»، مدونة ploeh، 2020. <https://blog.ploeh.dk/2020/03/02/impureim-sandwich/>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. يُظهر سير العمل خطوط معالجة نقية مع دفع الإدخال والإخراج إلى الحواف. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Alistair Cockburn، «Hexagonal Architecture»، 2005. <https://alistair.cockburn.us/hexagonal-architecture>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007، «Humble Object». <http://xunitpatterns.com/Humble%20Object.html>
- دليل Elm، «The Elm Architecture». <https://guide.elm-lang.org/architecture/>
- ويكيبيديا، «Pure function». <https://en.wikipedia.org/wiki/Pure_function>
