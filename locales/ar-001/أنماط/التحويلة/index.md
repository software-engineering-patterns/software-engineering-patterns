---
title: التحويلة
slug: التحويلة
category: enterprise-integration
kind: pattern
summary: موجّه قابل للتبديل، حين يُشغَّل عبر قناة تحكم، يرسل الرسائل عبر خطوات إضافية مثل التحقق، أو التسجيل، أو التصحيح قبل أن تتابع إلى وجهتها العادية.
aliases:
  - التحويلة
  - Detour
tags:
  - messaging
  - system-management
  - routing
  - debugging
related:
  - ناقل-التحكم
  - التنصت-على-السلك
  - الموجّه-القائم-على-المحتوى
  - موجّه-الرسائل
  - الأنابيب-والمرشحات
  - قسيمة-التوجيه
  - مفتاح-الميزة
  - مرشح-الرسائل
---
# التحويلة

## ملخص

التحويلة موجّه موضوع في تدفق رسائل بمسارين: مسار مباشر إلى الوجهة المعتادة، ومسار أطول عبر خطوات إضافية تفحص كل رسالة، أو تتحقق منها، أو تعدّلها قبل أن تعاود الانضمام إلى الوجهة نفسها. وأي المسارين يُستخدم يعتمد على مفتاح يُتحكم فيه من الخارج، عادةً عبر [ناقل التحكم](../ناقل-التحكم/)، لا على محتوى الرسالة. تشغّل التحويلة للتحقيق أو الحماية، وتطفئها لاستعادة السرعة الكاملة.

## الغرض

تمكين المشغّلين من إدراج خطوات معالجة إضافية، مثل التحقق، أو التصحيح، أو تجهيز الاختبار، في تدفق رسائل جارٍ عند الطلب، وإزالتها مجددًا، دون إعادة نشر أو تغيير المكوّنات على أيٍّ من الجانبين.

## المشكلة

تنشر خدمة التسعير لديك رسائل `PriceChanged` تتدفق عبر مترجم إلى فهرس واجهة المتجر. وبعد إصدار، تبدأ حفنة من المنتجات تُظهر أسعارًا صفرية. سجلات المترجم نظيفة وفريق التسعير يصرّ على أن خرجه صحيح. فتريد التحقق من كل رسالة بين المكوّنين، وتسجيل التي تخفق، وحجز المشبوهة منها لينظر فيها إنسان.

تستطيع إضافة ذلك التحقق دائمًا، لكنه يكلّف تأخيرًا ومالًا على كل رسالة، إلى الأبد، لحل مشكلة عرضية. وتستطيع نشر مترجم مرقّع بشيفرة تصحيح، لكن ذلك يغيّر المكوّن نفسه الذي تحقق فيه ويستغرق دورة إصدار. وتستطيع ربط [التنصت على السلك](../التنصت-على-السلك/)، لكن التنصت لا يفعل إلا نسخ الرسائل؛ ولا يستطيع منع سعر سيئ من الوصول إلى الواجهة.

ما تريده ممر جانبي تستطيع فتحه وإغلاقه وقت التشغيل: وجّه عبر الفحوص الإضافية أثناء تحقيقك، ثم وجّه مباشرة مجددًا حين تنتهي.

## السياق والقوى المؤثرة

- **للخطوات الإضافية كلفة.** يضيف التحقق، والتسجيل، والإثراء تأخيرًا، وحوسبة، وأحيانًا كلفة ترخيص. ولا تريد دفع ذلك على كل رسالة دائمًا.
- **المشكلات متقطعة.** تحتاج الخطوات الإضافية حين يكون شيء خاطئ، أو أثناء اختبار، أو أثناء فترة خطرة، لا طوال الوقت.
- **ينبغي ألا تتغير المكوّنات لتُرصد.** تحرير المنتج أو المستهلك لإضافة التصحيح يغيّر السلوك الذي تحاول فهمه.
- **قد لا يكفي الفحص وحده.** أحيانًا يجب أن تحجب الرسائل أو تصلحها، لا أن تنظر إليها فقط.
- **يجب أن يكون التبديل سريعًا وآمنًا.** ينبغي أن يستغرق تشغيل التحويلة أو إطفاؤها ثوانيَ ويجب ألا يُضيّع رسائل أو يكررها.
- **يجب أن ينتهي المساران في المكان نفسه.** ينبغي ألا يلاحظ المستهلكون هل سلكت رسالة التحويلة، عدا بعض التأخير الإضافي.

## الحل

أدرج موجّهًا بقناتي خرج بين المرسل والمستقبِل. ويصفه Hohpe وWoolf موجّهًا قائمًا على السياق: قراره يعتمد على حالة مضبوطة من الخارج، لا على ما في الرسالة.

- في حالة **الإطفاء**، يمرر الموجّه كل رسالة دون تغيير إلى قناة الوجهة الأصلية.
- في حالة **التشغيل**، يرسل الموجّه كل رسالة إلى قناة التحويلة. وتفحص المكوّنات على ذلك المسار الرسالة أو تعدّلها، وترسلها في النهاية إلى الوجهة نفسها.

المشاركون:

- **موجّه التحويلة**: [موجّه الرسائل](../موجّه-الرسائل/) يقرأ قرار توجيهه مفتاحًا لا الرسالة.
- **المفتاح**: حالة الموجّه، تتغير عبر [ناقل التحكم](../ناقل-التحكم/).
- **مسار التحويلة**: مرشح أو أكثر، مرتبة كـ[الأنابيب والمرشحات](../الأنابيب-والمرشحات/)، تؤدي التحقق، أو التسجيل، أو الإثراء، أو خطوات الاختبار.
- **قناة الوجهة**: يتشاركها المساران.

يستطيع مسار التحويلة فعل أي شيء يستطيعه مرشح: التحقق من مخطط وتوجيه الإخفاقات إلى قناة حجر، أو إضافة ترويسات تشخيص، أو إبطاء الرسائل لإعادة إنتاج حالة تسابق، أو تطبيق إصلاح مؤقت على بيانات معروف أنها سيئة.

## البنية

```mermaid
flowchart LR
    P[Pricing service] --> IN[(prices.raw)]
    IN --> D{Detour router}
    CB[Control Bus] -. on / off .-> D
    D -->|off| OUT[(prices.catalog)]
    D -->|on| V[Validate prices]
    V --> L[Log and annotate]
    L --> OUT
    V -->|invalid| Q[(prices.quarantine)]
    OUT --> S[Storefront catalog]
```

عادةً يرسل الموجّه كل تغيير سعر مباشرة إلى `prices.catalog`. وحين يرسل مشغّل «شغّل التحويلة» عبر ناقل التحكم، يبدّل الموجّه خرجه إلى خطوة التحقق. وتُسجَّل الرسائل الصالحة، وتُعلَّق عليها، وتُمرَّر إلى قناة `prices.catalog` نفسها؛ وتذهب غير الصالحة إلى قناة حجر. وتستهلك الواجهة من `prices.catalog` في الحالتين ولا تعرف أن التحويلة موجودة.

## مثال

يقرأ موجّه التحويلة هذا المكتوب بـTypeScript مفتاحه من حافظ حالة صغير يحدّثه وكيل تحكم. ومسار التحويلة قائمة خطوات، كل واحدة تستطيع تمرير رسالة، أو تعديلها، أو تحويلها.

```typescript
interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

interface PriceChanged {
  sku: string;
  priceCents: number;
  currency: string;
  effectiveFrom: string;
}

type StepResult<T> = { action: "continue"; message: Message<T> } | { action: "divert"; channel: Channel<T>; reason: string };
type DetourStep<T> = (message: Message<T>) => Promise<StepResult<T>>;

export class DetourSwitch {
  private enabled = false;
  private enabledBy?: string;
  private expiresAt?: number;

  turnOn(operator: string, durationMs: number): void {
    this.enabled = true;
    this.enabledBy = operator;
    this.expiresAt = Date.now() + durationMs;
  }

  turnOff(): void {
    this.enabled = false;
    this.enabledBy = undefined;
    this.expiresAt = undefined;
  }

  get isOn(): boolean {
    if (this.enabled && this.expiresAt !== undefined && Date.now() > this.expiresAt) this.turnOff();
    return this.enabled;
  }

  get owner(): string | undefined {
    return this.enabledBy;
  }
}

export class DetourRouter<T> {
  constructor(
    private readonly destination: Channel<T>,
    private readonly steps: readonly DetourStep<T>[],
    private readonly detourSwitch: DetourSwitch,
  ) {}

  async route(message: Message<T>): Promise<void> {
    if (!this.detourSwitch.isOn) {
      await this.destination.send(message);
      return;
    }
    let current: Message<T> = {
      ...message,
      headers: { ...message.headers, "x-detour": "on", "x-detour-owner": this.detourSwitch.owner ?? "unknown" },
    };
    for (const step of this.steps) {
      const result = await step(current);
      if (result.action === "divert") {
        await result.channel.send({ ...current, headers: { ...current.headers, "x-divert-reason": result.reason } });
        return;
      }
      current = result.message;
    }
    await this.destination.send(current);
  }
}
```

توصيله لتحقيق التسعير. تحوّل خطوة التحقق الأسعار الصفرية أو السالبة إلى الحجر، وتسجّل خطوة تسجيل ما مر.

```typescript
declare const catalogChannel: Channel<PriceChanged>;
declare const quarantineChannel: Channel<PriceChanged>;
declare function onControlCommand(handler: (cmd: { kind: string; operator: string; minutes?: number }) => void): void;
declare function consume(queue: string, handler: (m: Message<PriceChanged>) => Promise<void>): void;

const validatePrice: DetourStep<PriceChanged> = async (message) => {
  const { priceCents, currency } = message.body;
  if (!Number.isInteger(priceCents) || priceCents <= 0) {
    return { action: "divert", channel: quarantineChannel, reason: `non-positive price ${priceCents}` };
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { action: "divert", channel: quarantineChannel, reason: `bad currency ${currency}` };
  }
  return { action: "continue", message };
};

const logPrice: DetourStep<PriceChanged> = async (message) => {
  console.info(JSON.stringify({ event: "detour-pass", id: message.id, sku: message.body.sku, price: message.body.priceCents }));
  return { action: "continue", message };
};

const priceDetour = new DetourSwitch();
const router = new DetourRouter(catalogChannel, [validatePrice, logPrice], priceDetour);

onControlCommand((cmd) => {
  if (cmd.kind === "price-detour-on") priceDetour.turnOn(cmd.operator, (cmd.minutes ?? 60) * 60_000);
  if (cmd.kind === "price-detour-off") priceDetour.turnOff();
});

consume("prices.raw", (message) => router.route(message));
```

تفصيلان مهمان عمليًا. ينتهي المفتاح من تلقاء نفسه، فلا تصبح تحويلة نسي أحد إطفاءها طبقة تحقق دائمة بلا مالك. وكل رسالة سلكت التحويلة تحمل ترويسة `x-detour` واسم المشغّل الذي فعّلها، فتوضح السجلات اللاحقة أي الرسائل عولجت بشكل مختلف ولماذا.

## متى تستخدمه

- حين تحتاج التحقيق في مشكلة إنتاج بين مكوّنين دون إعادة نشر أيٍّ منهما.
- حين تريد تحققًا أو تعقيمًا مؤقتًا أثناء فترة خطرة، مثل الساعات الأولى بعد أن يغيّر شريك صيغة رسائله.
- حين تشغّل سيناريوهات اختبار تحتاج خطوات إضافية، مثل حقن التأخيرات أو تسجيل الرسائل، فقط أثناء نشاط الاختبار.
- حين يجب أن تستطيع المعالجة الإضافية حجب الرسائل أو تعديلها، وهو ما لا يستطيعه [التنصت على السلك](../التنصت-على-السلك/).
- حين يملك المشغّلون مسبقًا [ناقل التحكم](../ناقل-التحكم/) أو آلية مفتاح وقت تشغيل مشابهة.

## متى لا تستخدمه

- حين لا تحتاج إلا رؤية الرسائل. فـ[التنصت على السلك](../التنصت-على-السلك/) ينسخ الحركة إلى قناة جانبية دون مس المسار الرئيسي، وهو أأمن ولا يضيف تأخيرًا.
- حين ينبغي أن يعتمد المسار على ما في الرسالة، مثل نوع الطلب أو المنطقة. فذلك [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/)، تقوده بيانات الرسالة لا مفتاح خارجي.
- حين ينبغي أن تعمل الخطوات الإضافية دائمًا. فاجعلها جزءًا دائمًا من خط المعالجة بدلًا من تحويلة قابلة للتبديل.
- حين ينبغي أن تحمل كل رسالة قائمة خطواتها. فذلك [قسيمة التوجيه](../قسيمة-التوجيه/).
- حين يهم إعادة الترتيب ومسار التحويلة أبطأ بكثير من المسار المباشر. فالتشغيل قد يتيح للرسائل اللاحقة تجاوز السابقة؛ انظر ملاحظات التنفيذ.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يضيف خطوات تشخيصية أو وقائية وقت التشغيل، بلا إعادة نشر | الموجّه دائمًا في المسار، حتى حين يكون مطفأ، مضيفًا قفزة صغيرة |
| يستطيع حجب الرسائل، أو إصلاحها، أو التعليق عليها، لا رصدها فقط | قد تتجاوز الرسائل على التحويلة الرسائل على المسار المباشر أو تتأخر عنها |
| لا يتغير المرسل ولا المستقبِل | التحويلة المنسية تصبح معالجة دائمة غير موثقة |
| يُبقي كلفة الخطوات الإضافية محصورة بوقت الحاجة إليها | يختلف السلوك بحسب مفتاح وقت التشغيل، ما يعقّد الاستدلال والتدقيق |
| يقترن طبيعيًا بناقل تحكم للعمليات | تعمل خطوات التحويلة في الإنتاج ويجب أن تكون موثوقة بقدر المسار الرئيسي |

التوتر المحوري بين المرونة وقابلية التنبؤ. تعطي التحويلة المشغّلين رافعة قوية: غيّر كيف يعالج الإنتاج الرسائل، مباشرة، بلا إصدار. وتلك الرافعة نفسها تعني أن سلوك النظام يعتمد على حالة ليست في التحكم بالمصدر. أبقِ التحويلات مرئية وقصيرة العمر: أعطها مالكين وأوقات انتهاء، وسجّل كل تبديل في سجل تدقيق، وعلّق على الرسائل التي سلكت المسار الأطول. وإن بقيت تحويلة مشغّلة أسابيع، فلم تعد تحويلة؛ رقِّ خطواتها إلى خط المعالجة العادي عبر مراجعة الشيفرة.

## ملاحظات التنفيذ

- **الترتيب عبر التبديل.** حين تشغّل التحويلة، قد تصل الرسائل الموجودة مسبقًا على المسار المباشر بعد رسائل مرت عبر التحويلة، أو العكس حين تطفئها. فإن كان الترتيب مهمًا، صرّف الموجّه قبل التبديل، أو ضع [مُعيد الترتيب](../مُعيد-الترتيب/) عند الوجهة.
- **حالة المفتاح في موجّه موزع.** إن استهلكت عدة نسخ موجّه القناة نفسها، يجب أن ترى كلها تغيير المفتاح. ابثّ الأمر على قناة تحكم بالنشر والاشتراك واقبل نافذة قصيرة تختلف فيها النسخ.
- **علّم الرسائل المحوّلة.** تحتاج الرسائل المحجورة السبب وسياقًا كافيًا لإعادة تشغيلها بعد إصلاحها.
- **أبقِ مسار الإطفاء تافهًا.** ينبغي أن يكون مسار الإطفاء تمريرًا مباشرًا بلا تحليل، فيضيف الموجّه كلفة لا تُذكر حين لا يُستخدم.
- **استخدم خدمة أعلام ميزات إن كانت لديك.** لا يلزم أن يصل المفتاح عبر المراسلة؛ يستطيع نظام [مفتاح الميزة](../مفتاح-الميزة/) أداء الدور نفسه، ما دام سريع التغيير ومدققًا.
- **اختبر المسارين.** شغّل الرسائل نفسها مع التشغيل والإطفاء في الاختبارات وقارن خرج الوجهة.

## استخدامات معروفة

- يدرج Apache Camel التحويلة تحت إدارة النظام في فهرسه لأنماط تكامل المؤسسات المدعومة. وفي مسار Camel تستطيع بناء واحدة من Choice يقرأ شرطها علمًا وقت التشغيل.
- توجّه شبكات الخدمات مثل Istio حركة HTTP عبر مسارات مختلفة بناءً على تهيئة وقت التشغيل لا تغييرات الشيفرة، وهو نظير النمط في الطلب والاستجابة.
- يناقش كتاب Hohpe وWoolf التحويلة في فصل إدارة النظام بجانب التنصت على السلك وناقل التحكم.

## أنماط ذات صلة

- [ناقل التحكم](../ناقل-التحكم/): الطريقة المعتادة لتشغيل التحويلة وإطفائها.
- [التنصت على السلك](../التنصت-على-السلك/): ينسخ الرسائل للفحص دون تغيير المسار؛ استخدمه حين لا تحتاج إلا النظر.
- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): يختار مسارًا من محتوى الرسالة؛ وتختار التحويلة من حالة خارجية.
- [موجّه الرسائل](../موجّه-الرسائل/): النمط العام الذي تخصّصه التحويلة.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): بنية مسار التحويلة.
- [قسيمة التوجيه](../قسيمة-التوجيه/): يرفق قائمة الخطوات بكل رسالة بدلًا من تبديل المسارات عامةً.
- [مرشح الرسائل](../مرشح-الرسائل/): خطوة شائعة على مسار التحويلة، تُسقط الرسائل غير المرغوبة أو تحوّلها.
- [مفتاح الميزة](../مفتاح-الميزة/): مفتاح وقت تشغيل عام، كثيرًا طريقة عملية لتنفيذ مفتاح التحويلة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. يقدّم الفصل 11، «System Management»، التحويلة. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Detour»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Detour.html>
- Gregor Hohpe وBobby Woolf، «Control Bus»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Gregor Hohpe وBobby Woolf، «Introduction to System Management»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementIntro.html>
- توثيق Apache Camel، «Enterprise Integration Patterns». <https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Pete Hodgson، «Feature Toggles (aka Feature Flags)»، martinfowler.com، 2017. <https://martinfowler.com/articles/feature-toggles.html>
