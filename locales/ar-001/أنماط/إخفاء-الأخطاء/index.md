---
title: إخفاء الأخطاء
slug: إخفاء-الأخطاء
category: anti-patterns
kind: anti-pattern
summary: يلتقط الكود خطأً ثم يتخلص منه، أو يحجبه بقيمة افتراضية، أو يستبدل به خطأً أكثر غموضًا، فتمر الإخفاقات دون أن يلاحظها أحد حتى تظهر في مكان بعيد.
aliases:
  - إخفاء الأخطاء
  - ابتلاع الأخطاء
  - ابتلاع الاستثناءات
  - الإخفاق الصامت
  - معالجة استثناءات بوكيمون
  - Error Hiding
  - Error swallowing
  - Exception swallowing
  - Silent failure
  - Pokemon exception handling
tags:
  - error-handling
  - exceptions
  - observability
  - reliability
  - debugging
related:
  - الفشل-السريع
  - دعه-ينهار
  - الاستثناءات-كتحكم-في-التدفق
  - نوع-النتيجة
  - تتبع-الاستثناءات
  - التسجيل-المهيكل
  - الكائن-الفارغ
  - جحيم-الاستدعاءات-الراجعة
---
# إخفاء الأخطاء

## ملخص

إخفاء الأخطاء التقاط إخفاق ثم جعله يختفي: كتلة `catch` فارغة، أو `catch` يعيد `null` أو قيمة افتراضية، أو سطر سجل لا يقرؤه أحد يليه العمل كالمعتاد، أو إعادة رمي تُسقط السبب الأصلي. يبدو الكود متينًا لأنه لا ينهار أبدًا، لكن الإخفاق لم يذهب. ويظهر لاحقًا بيانات مفقودة، أو مجاميع خاطئة، أو شكوى عميل، بعيدًا عن السطر الذي سببه وبلا دليل متبقٍّ.

## أسماء أخرى

ابتلاع الأخطاء (Error swallowing) أو ابتلاع الاستثناءات (Exception swallowing)، الاسمان الأشيع في مراجعة الكود. والإخفاق الصامت (Silent failure)، واصفًا الأثر. و«معالجة استثناءات بوكيمون» (Pokemon exception handling، «يجب أن نلتقطها كلها») الاسم الشعبي لالتقاط كل أنواع الاستثناءات دون تمييز، أحد أشيع الأشكال. ويوثّق Wikipedia النمط المضاد تحت [إخفاء الأخطاء](https://en.wikipedia.org/wiki/Error_hiding).

## الأعراض

- **كتل catch فارغة.** `catch {}`، أو `catch (e) { /* ignore */ }`، أو `.catch(() => {})` على وعد.
- **معالجات شاملة عميقة في الكود.** `try` حول جسم دالة كامل يلتقط كل نوع خطأ ويستمر، بدلًا من التقاط إخفاق واحد محدد متوقع.
- **قيم افتراضية تُعاد عند الإخفاق.** `return []`، أو `return 0`، أو `return null` من `catch`، فلا يستطيع المستدعون التمييز بين «لا بيانات» و«قاعدة البيانات متوقفة».
- **سجّل واستمر.** `console.error(e)` يليه مسار الكود نفسه كالنجاح، كثيرًا بمستوى سجل يُصفّى في الإنتاج.
- **أسباب ضائعة.** `throw new Error("Something went wrong")` داخل `catch` يتجاهل الخطأ الأصلي، فيختفي تتبع المكدس والرسالة.
- **أخطاء لا يمكن إعادة إنتاجها.** تقول البلاغات «أحيانًا يكون إجمالي الفاتورة صفرًا»، ولا شيء في السجلات أو متتبع الأخطاء يفسر ذلك.
- **لوحات معلومات خضراء دائمًا.** تبقى معدلات الأخطاء مستوية بينما يشتكي العملاء، لأن الأخطاء لا تصل أبدًا إلى النقطة التي تُعَد فيها.

## الأسباب

- **إسكات شكوى المترجم أو أداة الفحص.** الاستثناءات المفحوصة في Java، أو قاعدة ضد رفضات الوعود غير المعالجة، تدفع الناس إلى إضافة أصغر معالج يُسكت التحذير.
- **الخوف من الانهيار.** «يجب ألا تنكسر الصفحة أبدًا» يتحول إلى «يجب ألا تُظهر الصفحة خطأً أبدًا»، وهو متطلب مختلف وخطر.
- **عدم معرفة ما يُفعل بالخطأ.** لا تستطيع دالة منخفضة المستوى تقرير ما إذا كان إخفاق قاتلًا، فتقرر افتراضيًا أنه ليس كذلك.
- **كود مؤقت بقي.** `catch {}` أُضيف أثناء التصحيح أو عرض توضيحي، مع TODO عاش أطول من مؤلفه.
- **الخلط بين الإخفاقات المتوقعة وغير المتوقعة.** «العميل غير موجود» نتيجة متوقعة وتستحق قيمة إرجاع؛ و«الاتصال مرفوض» عطل ويستحق الانتشار. ومعاملتهما بالطريقة نفسها تخفي الثاني.
- **قيم افتراضية متفائلة.** إعادة قائمة فارغة تبدو غير ضارة في اللحظة، دون التفكير فيمن سيتصرف بناءً على تلك القائمة الفارغة.

## العواقب

- **بيانات تالفة.** كتابة فاشلة مبتلعة تترك النظام في حالة لم يقصدها أحد، وتبني الخطوات اللاحقة عليها.
- **قرارات خاطئة لاحقًا.** خدمة تسعير تعيد 0 عند الخطأ لا تنهار؛ بل تبيع كل شيء مجانًا.
- **تصحيح طويل ومكلف.** يظهر العرض بعيدًا عن السبب زمانًا ومكانًا. ودون الخطأ الأصلي، يعيد المهندسون بناء الأحداث بالتخمين.
- **قابلية ملاحظة ضائعة.** يعتمد تتبع الأخطاء، والتنبيه، وميزانيات الأخطاء كلها على كون الأخطاء مرئية. والأخطاء المخفية تجعل نظامًا فاشلًا يبدو سليمًا.
- **تعرض أمني.** إخفاقات التفويض أو التحقق المبتلعة قد تمرر طلبات كان ينبغي رفضها.
- **تآكل الثقة في الكود.** حالما يجد فريق catch صامتًا واحدًا، يصبح كل خطأ غير مفسر «ربما واحد آخر»، وتنخفض الثقة في النظام.

## مثال

تخصم مهمة فوترة اشتراكات من العملاء في بداية كل فترة. وكل مساعد «يعالج» أخطاءه حتى لا تتوقف الدفعة أبدًا.

```typescript
interface Subscription { id: string; customerId: string; planId: string; periodStart: Date }
interface Plan { id: string; monthlyPriceCents: number }

declare const db: {
  activeSubscriptions(): Promise<Subscription[]>;
  plan(id: string): Promise<Plan>;
  recordInvoice(subscriptionId: string, amountCents: number, chargeId: string | null): Promise<void>;
};
declare const payments: { charge(customerId: string, cents: number): Promise<{ id: string }> };
declare const tax: { rateFor(customerId: string): Promise<number> };

async function priceFor(sub: Subscription): Promise<number> {
  try {
    const plan = await db.plan(sub.planId);
    const rate = await tax.rateFor(sub.customerId);
    return Math.round(plan.monthlyPriceCents * (1 + rate));
  } catch {
    return 0; // "safe" default
  }
}

async function chargeCustomer(customerId: string, cents: number): Promise<string | null> {
  try {
    return (await payments.charge(customerId, cents)).id;
  } catch (e) {
    console.log("charge problem", e);
    return null;
  }
}

export async function runBilling(): Promise<void> {
  const subs = await db.activeSubscriptions();
  for (const sub of subs) {
    try {
      const amount = await priceFor(sub);
      const chargeId = await chargeCustomer(sub.customerId, amount);
      await db.recordInvoice(sub.id, amount, chargeId);
    } catch {
      // keep the batch going
    }
  }
}
```

تتبّع ليلة سيئة واحدة عبر هذا الكود. تنتهي مهلة خدمة الضرائب لعشرين دقيقة. تعيد `priceFor` القيمة 0 لكل اشتراك في تلك النافذة، وتخصم `chargeCustomer` بسعادة 0 سنت (أو ترفضه البوابة فيسجّل الكود `null`)، وتكتب `recordInvoice` فاتورة مدفوعة مقابل لا شيء. وتخرج المهمة بنجاح. ولا تُظهر المراقبة أي أخطاء. وتكتشف المالية الفجوة في نهاية الشهر، ولا أحد يستطيع معرفة العملاء المتأثرين دون إعادة تشغيل السجلات، التي لا تحوي إلا «مشكلة خصم» بمستوى التصحيح.

## الحل بعد إعادة الهيكلة

المبدأ بسيط: عالج الخطأ فقط حيث تستطيع فعل شيء ذي معنى حياله، ودع كل ما عدا ذلك يصعد، بسياقه سليمًا، إلى مكان يستطيع. وعمليًا يعني ذلك بضع عادات ملموسة.

**افصل النتائج المتوقعة عن الأعطال.** نمذج النتائج المتوقعة (رفض البطاقة، والعميل بلا خطة) قيمًا، باستخدام [نوع النتيجة](../نوع-النتيجة/) أو اتحاد مميّز. ودع الأعطال غير المتوقعة (انتهاء المهل، والأخطاء البرمجية) تنتشر استثناءات.

**التقط بضيق.** التقط الخطأ المحدد الذي تتوقعه وتعرف كيف تعالجه، وأعد رمي كل ما عداه.

**احفظ السبب.** حين تلف خطأً لإضافة سياق، مرّر الأصلي بخيار `cause` من ES2022.

**قرر سياسة الإخفاق عند الحد.** حلقة الدفعة المكان الوحيد الذي يعرف ما إذا كان ينبغي أن يوقف اشتراك فاشل واحد التشغيل. فتسجّل كل إخفاق بطريقة سيراها أحد، وتبلّغ عن إخفاق عام إن حدث أي منها.

```typescript
// Thrown by our payment gateway adapter when the processor declines the card.
export class CardDeclinedError extends Error {
  constructor(readonly customerId: string, readonly reason: string) {
    super(`card declined for ${customerId}: ${reason}`);
    this.name = "CardDeclinedError";
  }
}

type ChargeOutcome =
  | { kind: "charged"; chargeId: string }
  | { kind: "declined"; reason: string };

async function priceFor(sub: Subscription): Promise<number> {
  // No catch: if pricing fails, the amount is unknown, and guessing is worse than stopping.
  const [plan, rate] = await Promise.all([db.plan(sub.planId), tax.rateFor(sub.customerId)]);
  return Math.round(plan.monthlyPriceCents * (1 + rate));
}

async function chargeCustomer(customerId: string, cents: number): Promise<ChargeOutcome> {
  try {
    const { id } = await payments.charge(customerId, cents);
    return { kind: "charged", chargeId: id };
  } catch (err) {
    if (err instanceof CardDeclinedError) return { kind: "declined", reason: err.reason };
    throw new Error(`payment gateway failed for customer ${customerId}`, { cause: err });
  }
}

interface BillingReport { charged: number; declined: string[]; failed: { subscriptionId: string; error: unknown }[] }

export async function runBilling(log: (event: string, data: object) => void): Promise<BillingReport> {
  const report: BillingReport = { charged: 0, declined: [], failed: [] };
  for (const sub of await db.activeSubscriptions()) {
    try {
      const amount = await priceFor(sub);
      const outcome = await chargeCustomer(sub.customerId, amount);
      if (outcome.kind === "declined") {
        report.declined.push(sub.id); // expected: dunning emails handle it
        continue;
      }
      await db.recordInvoice(sub.id, amount, outcome.chargeId);
      report.charged++;
    } catch (error) {
      // Unexpected fault: record it loudly, keep billing others, fail the run at the end.
      report.failed.push({ subscriptionId: sub.id, error });
      log("billing.subscription_failed", { subscriptionId: sub.id, error: String(error), cause: String((error as Error).cause) });
    }
  }
  return report;
}

// Usage in the scheduled job entry point
const report = await runBilling((event, data) => console.error(JSON.stringify({ event, ...data })));
if (report.failed.length > 0) {
  throw new Error(`billing run finished with ${report.failed.length} failures`); // pages someone
}
```

الآن ينتج انقطاع الضرائب مجموعة من الاشتراكات الفاشلة المحددة بوضوح، وصفر فواتير خاطئة، وخطأً في المتتبع، ومهمة فاشلة سينظر فيها أحد في الصباح نفسه. والبطاقات المرفوضة، وهي نتيجة عمل عادية، تمر بيانات ولا تستدعي أحدًا.

بعض العادات ذات الصلة تساعد:

- **أرسل الأخطاء إلى خدمة [تتبع الاستثناءات](../تتبع-الاستثناءات/)** وسجّلها بـ[التسجيل المهيكل](../التسجيل-المهيكل/)، حتى تكون قابلة للبحث ومعدودة.
- **ثبّت معالجات الملاذ الأخير** (`process.on("unhandledRejection")` في Node.js، وحد أخطاء عام في واجهة مستخدم) التي تبلّغ ثم تخرج أو تُظهر خطأً، بدلًا من التجاهل.
- **افحص ضد كتل catch الفارغة.** تُعلّم قاعدة `no-empty` في ESLint و`no-floating-promises` في typescript-eslint أشيع الأشكال.
- **اجعل الحالة الاستثنائية صاخبة في الاختبارات.** لكل تبعية، اكتب اختبارًا يجعلها تفشل ويؤكد أن الإخفاق مرئي للمستدعي.

حين يكون رد الفعل الصحيح على عطل غير متوقع التوقف، فتوقف: [الفشل السريع](../الفشل-السريع/) عند نقطة الاكتشاف، وفي الأنظمة ذات المشرفين، [دعه ينهار](../دعه-ينهار/) وأعد التشغيل من حالة جيدة معروفة.

## متى تستخدمه

تجاهل خطأ أو استبداله خيار معقول متعمد في بضع حالات ضيقة، ما دام القرار صريحًا، ومحليًا، ومعلّقًا عليه:

- **آثار جانبية بأفضل جهد.** الإخفاق في تسجيل حدث تحليلات أو تسخين ذاكرة مؤقتة ينبغي ألا يُفشل عملية دفع. التقط، وعُدّه في مقياس، وامضِ.
- **بديل احتياطي موثق بمعنى حقيقي.** عرض توصيات مخزنة مؤقتًا حين تكون خدمة التوصيات متوقفة قرار منتج، لا خطأ مخفي، وهو مهمة [الكائن الفارغ](../الكائن-الفارغ/) أو بديل احتياطي في [قاطع الدائرة](../قاطع-الدائرة/).
- **التنظيف أثناء معالجة الأخطاء.** حين يفشل إغلاق ملف أو تحرير قفل بينما تنشر أصلًا خطأً آخر، فتسجيل الإخفاق الثانوي والاحتفاظ بالأساسي صحيح.
- **حالات متوقعة غير ضارة.** حذف ملف مؤقت غير موجود أصلًا، حيث «غير موجود» هي الحالة النهائية المرغوبة.

في كل هذه، التقط الخطأ المحدد، لا كل شيء، واترك أثرًا.

## متى لا تستخدمه

- **حين ستُستخدم القيمة التي تعيدها عند الخطأ في قرار أو حساب.** سعر صفري أو قائمة صلاحيات فارغة أسوأ من الانهيار.
- **حين تكتب العملية بيانات.** تقود إخفاقات الكتابة المبتلعة إلى تلف صامت.
- **حين تلتقط كل أنواع الأخطاء.** الالتقاط الواسع يخفي أخطاء مثل أخطاء الأنواع وإلغاء مرجعية null التي لم يتوقعها أحد.
- **حين يكون الكود بعيدًا عن أي أحد يستطيع التصرف.** ينبغي أن تدع المساعدات منخفضة المستوى الأعطال تنتشر إلى حد يعرف السياسة.
- **حين تكون فحوص الأمان معنية.** إخفاقات المصادقة، والتفويض، والتحقق يجب ألا تُفترض أبدًا «سماحًا».
- **حين تكون المعالجة الوحيدة التسجيل بمستوى يصفّيه الإنتاج.** ذلك إخفاء بخطوات إضافية.

## أنماط ذات صلة

- [الفشل السريع](../الفشل-السريع/): الموقف المعاكس، التوقف عند أول علامة على عطل غير متوقع.
- [دعه ينهار](../دعه-ينهار/): نهج Erlang، حيث تفشل العمليات بصخب ويتعافى المشرفون.
- [الاستثناءات كتحكم في التدفق](../الاستثناءات-كتحكم-في-التدفق/): سوء استخدام مختلف للاستثناءات؛ ذاك يستخدمها للنتائج العادية، وإخفاء الأخطاء يتخلص من أعطال حقيقية. وكثيرًا ما يظهران معًا.
- [نوع النتيجة](../نوع-النتيجة/): طريقة لنمذجة الإخفاقات المتوقعة قيمًا حتى تُعالج صراحةً.
- [تتبع الاستثناءات](../تتبع-الاستثناءات/) و[التسجيل المهيكل](../التسجيل-المهيكل/): قابلية الملاحظة التي تجعل الأخطاء مرئية بدلًا من مخفية.
- [الكائن الفارغ](../الكائن-الفارغ/): قيمة افتراضية مشروعة صريحة، تختلف عن `null` يُعاد لإخفاء إخفاق.
- [جحيم الاستدعاءات الراجعة](../جحيم-الاستدعاءات-الراجعة/): الاستدعاءات الراجعة المتداخلة بعمق تسهّل إسقاط معامل خطأ دون ملاحظة.

## المراجع وقراءات إضافية

- Wikipedia، «Error hiding». <https://en.wikipedia.org/wiki/Error_hiding>
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. يعالج البند «Don't ignore exceptions» كتل catch الفارغة مباشرة.
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer: Your Journey to Mastery*، طبعة الذكرى العشرين، Addison-Wesley، 2019. يحاجّ موضوع «Dead programs tell no lies» لصالح الانهيار مبكرًا بدلًا من الاستمرار في حالة مجهولة.
- Jim Shore، «Fail Fast»، *IEEE Software*، المجلد 21، العدد 5، 2004.
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008. يغطي فصل معالجة الأخطاء، الذي كتبه Michael Feathers، تقديم السياق مع الاستثناءات.
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. أنماط الاستقرار والكلفة التشغيلية لإخفاقات لا يراها أحد.
- Microsoft Learn، «Best practices for exceptions». <https://learn.microsoft.com/en-us/dotnet/standard/exceptions/best-practices-for-exceptions>
- Wikipedia، «Exception handling». <https://en.wikipedia.org/wiki/Exception_handling>
