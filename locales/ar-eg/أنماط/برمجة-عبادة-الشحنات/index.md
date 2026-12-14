---
title: برمجة عبادة الشحنات
slug: برمجة-عبادة-الشحنات
category: anti-patterns
kind: anti-pattern
summary: كود، أو أدوات، أو عمليات تُنسخ لشكلها الخارجي، دون فهم لماذا نجحت حيث جاءت، فلا تفعل شيئًا مفيدًا أو تسبب ضررًا.
aliases:
  - برمجة عبادة الشحنات
  - هندسة برمجيات عبادة الشحنات
  - البرمجة بالمصادفة
  - Cargo Cult Programming
  - Cargo Cult Software Engineering
  - Programming by Coincidence
tags:
  - craftsmanship
  - understanding
  - code-quality
  - process
  - technical-debt
related:
  - برمجة-النسخ-واللصق
  - المطرقة-الذهبية
  - تدفق-الحمم
  - الشيفرة-الميتة
  - اختبار-التوصيف
  - الاستكشاف-السريع
  - أبقها-بسيطة
  - الخدمات-النانوية
---
# برمجة عبادة الشحنات

## ملخص

برمجة عبادة الشحنات هي التضمين الطقوسي لكود، أو إعداد، أو أدوات، أو خطوات عملية لا تخدم غرضًا حقيقيًا في المكان الذي تُستخدم فيه. نسخها المؤلف لأنها ظهرت في نظام عامل، أو تدوينة شائعة، أو كود زميل كبير، وافترض أن الشكل سيجلب النتائج. ولأن أحدًا لا يفهم لماذا الطقس هناك، لا يجرؤ أحد على إزالته، وتمتلئ قاعدة الكود بأسطر هي في أحسن الأحوال ضجيج وفي أسوئها أخطاء.

## أسماء أخرى

طبّق Steve McConnell الفكرة على مؤسسات كاملة في «Cargo Cult Software Engineering» (2000). ويصف Andrew Hunt وDavid Thomas العادة الفردية بـ«البرمجة بالمصادفة» (programming by coincidence) في *The Pragmatic Programmer*: كود يعمل لأسباب لا يعرفها المؤلف، فقد يكف عن العمل لأسباب لن يفهمها المؤلف. وتقول بعض الفرق «كود الشعوذة» أو «التعاويذ السحرية».

## الأعراض

تأتي الاستعارة من خطاب Richard Feynman في حفل تخرج Caltech عام 1974، «Cargo Cult Science». وصف Feynman [عبادات الشحنات](https://en.wikipedia.org/wiki/Cargo_cult) في جنوب المحيط الهادئ التي بنت، بعد الحرب العالمية الثانية، مدارج وأبراج مراقبة مقلدة على أمل أن تهبط طائرات الشحن مجددًا. بدا كل شيء صحيحًا؛ ولم تأتِ الطائرات. وفي الكود، يبدو المكافئ هكذا:

- **أسطر لا يستطيع أحد تفسيرها.** اسأل «لماذا هذا هنا؟» فيكون الجواب «كان في المثال»، أو «أصلح شيئًا مرة»، أو «لا تلمس ذلك».
- **طقوس دفاعية.** فحوص null زائدة بعد أن يضمن نوع قيمةً أصلًا، وكتل `try`/`catch` تلتقط الخطأ نفسه وتعيد رميه، ونسخ عميق لبيانات لا يعدّلها أحد.
- **الانتظار وإعادة المحاولة إصلاحاتٍ.** `sleep(500)` «حل حالة السباق» أو إعادة محاولة حول عملية تفشل بشكل حتمي.
- **أنماط بلا المشكلة.** مصنع لصنف له تنفيذ واحد ولن يكون له غيره، وناقل أحداث داخل خدمة من 400 سطر، ومستودع يغلّف مستودعًا آخر.
- **إعداد منسوخ بالجملة.** إعدادات بناء، أو أعلام مترجم، أو ملفات Kubernetes ملصوقة من مشروع آخر، بما فيها خيارات لميزات لا يستخدمها هذا المشروع.
- **مسرح العمليات.** اجتماعات وقوف لا يستمع فيها أحد، ونقاط قصص لا يستخدمها أحد في القرارات، وتقسيم خدمات مصغرة لأن شركة معروفة فعلت ذلك. ونقطة McConnell أن تقليد الممارسات المرئية للمؤسسات الناجحة دون انضباطها الكامن ينتج الشكل ولا شيء من النتائج.
- **خرافات في المراجعات.** يطلب المراجعون بنية «لأنها أفضل ممارسة» ولا يستطيعون قول أي مشكلة تمنعها هنا.

## الأسباب

- **ضغط الوقت.** نسخ مقتطف يعمل أسرع من فهمه. وتحت الموعد النهائي، «يعمل» كافية للدمج.
- **التعلم من الأمثلة دون تفسيرات.** تُظهر الدروس، والإجابات في مواقع الأسئلة والأجوبة، والكود المولَّد ما يُكتب، لا لماذا. والسياق الذي جعل المقتطف صحيحًا غير مرئي.
- **السلطة والتقليد.** «Google تفعلها»، أو «تطبيق المثال في إطار العمل يفعلها»، أو «مهندسنا الرئيسي يكتبها هكذا دائمًا» تحل محل التفكير.
- **الخوف من كسر الأشياء.** في قاعدة كود بلا اختبارات، لا أحد يزيل سطرًا غريبًا تحسبًا لأهميته. فيبقى الطقس إلى أجل غير مسمى ويصبح [تدفق الحمم](../تدفق-الحمم/).
- **التصحيح بالتباديل.** يغيّر مطور الأشياء حتى يختفي العرض، ثم يبقي كل تغيير، بما فيها التي لم يكن لها أثر.
- **نصائح قديمة.** كانت بعض الطقوس صحيحة يومًا: التفافات حول أخطاء متصفحات قديمة، أو حول إصدار مكتبة رُقّي منذ زمن، أو حول ميزات لغة لم تكن موجودة بعد. انتهت صلاحية السبب؛ ولم ينتهِ الكود.

## العواقب

- **أخطاء مخفية.** الطقوس ليست محايدة. تحويل JSON ذهابًا وإيابًا مستخدمًا نسخًا عميقًا يحوّل كائنات `Date` بصمت إلى نصوص. وإعادة محاولة حول استدعاء دفع غير متساوي القوة (non-idempotent) قد تخصم من عميل مرتين.
- **أسباب جذرية مقنّعة.** `sleep` الذي يخفي حالة سباق يجعلها أندر، لا معدومة. وتعود في الإنتاج، تحت الحمل، حيث يكون تشخيصها أصعب.
- **كلفة القراءة.** كل سطر يجب على القارئ تقييمه ثم إهماله ضريبة على الفهم. وتدرّب الطقوس القراء أيضًا على التصفح السريع، فيفوتهم المنطق الحقيقي.
- **خرافة تنتشر.** كود عبادة الشحنات يُنسخ هو نفسه. والتفاف واحد غير مفسَّر في قالب يصبح أربعين في أسطول خدمات.
- **معمارية مكلفة.** على مستوى النظام، تبني الخدمات المصغرة، أو مصادر الأحداث، أو شبكة الخدمات دون المشكلة التي تحلها يضيف كلفة تشغيلية بلا فائدة؛ والحالة القصوى [الخدمات النانوية](../الخدمات-النانوية/).
- **تعلم متوقف.** الفريق الذي ينسخ دون فهم لا يبني الحكم الذي يحتاجه حين يكف الجواب المنسوخ عن الملاءمة.

## مثال

هذا معالج webhook للمدفوعات جُمّع على مدى عامين من دروس، ومثال مورّد، وبضعة إصلاحات حوادث في آخر الليل. وبدا كل سطر معقولًا لمن أضافه.

```typescript
"use strict"; // copied from an old script; ES modules are already strict

interface PaymentEvent {
  id: string;
  type: "payment.succeeded" | "payment.failed";
  orderId: string;
  amountCents: number;
  occurredAt: Date;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class PaymentWebhookHandler {
  constructor(private readonly orders: OrderStore, private readonly mailer: Mailer) {}

  async handle(raw: unknown): Promise<void> {
    const self = this; // "for callbacks"; arrow functions already bind this
    try {
      const event = JSON.parse(JSON.stringify(raw)) as PaymentEvent; // "defensive copy"
      if (event !== null && event !== undefined && typeof event === "object" && event) {
        await sleep(500); // fixed the duplicate-email bug in March

        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            if (event.type === "payment.succeeded") {
              await self.orders.markPaid(event.orderId, event.amountCents);
              await self.mailer.sendReceipt(event.orderId);
            }
            break;
          } catch (err) {
            if (attempt === 2) throw err;
          }
        }
      }
    } catch (e) {
      throw e; // "always handle errors"
    }
  }
}

declare interface OrderStore { markPaid(orderId: string, cents: number): Promise<void> }
declare interface Mailer { sendReceipt(orderId: string): Promise<void> }
```

تتبّعه. تحويل JSON ذهابًا وإيابًا تحويل نوع، لا تحقق: قد يكون `raw` بأي شكل وتأكيد النوع يتظاهر بخلاف ذلك، بينما سيصبح `occurredAt` نصًا إن كان يومًا `Date`. ويكرر فحص null الرباعي نفسه. ولا تفعل `try`/`catch` الخارجية شيئًا. و«أصلح» `sleep(500)` الإيصالات المكررة لأن مزوّد الدفع يعيد محاولة webhooks بسرعة والتأخير جعل تداخل تسليمين أقل احتمالًا، فالمشكلة الحقيقية، معالج غير متساوي القوة، ما زالت هناك. وحلقة إعادة المحاولة تزيدها سوءًا: إن فشلت `sendReceipt` بعد نجاح `markPaid`، تعلّم الحلقة الطلب مدفوعًا مجددًا وترسل الإيصال مجددًا. ولا شيء يتحقق أصلًا من أن الطلب جاء من مزوّد الدفع.

## الحل بعد إعادة الهيكلة

العلاج الفهم، مطبقًا سطرًا سطرًا. لكل بنية، اسأل أي مشكلة تحلها في هذا الكود، اليوم. أبقِ ما له جواب، واستبدل ما يحل مشكلة حقيقية بشكل سيئ، واحذف الباقي. وحين لا تعرف، اكتشف بتجربة أو بـ[اختبار التوصيف](../اختبار-التوصيف/) بدلًا من ترك السطر «احتياطًا». وكثيرًا ما يكون [الاستكشاف السريع](../الاستكشاف-السريع/) القصير أرخص طريقة لتعلّم ما تتطلبه مكتبة أو منصة فعلًا.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

type PaymentEvent =
  | { id: string; type: "payment.succeeded"; orderId: string; amountCents: number }
  | { id: string; type: "payment.failed"; orderId: string; reason: string };

// Parse once at the boundary; after this, the type is true.
function parsePaymentEvent(body: string): PaymentEvent {
  const data: unknown = JSON.parse(body);
  if (typeof data !== "object" || data === null) throw new Error("Event must be an object");
  const { id, type, orderId, amountCents, reason } = data as Record<string, unknown>;
  if (typeof id !== "string" || typeof orderId !== "string") throw new Error("Missing ids");
  if (type === "payment.succeeded" && typeof amountCents === "number" && Number.isInteger(amountCents)) {
    return { id, type, orderId, amountCents };
  }
  if (type === "payment.failed" && typeof reason === "string") {
    return { id, type, orderId, reason };
  }
  throw new Error(`Unsupported event: ${String(type)}`);
}

export class PaymentWebhookHandler {
  constructor(
    private readonly secret: string,
    private readonly processed: ProcessedEventStore,
    private readonly orders: OrderStore,
    private readonly mailer: Mailer,
  ) {}

  async handle(body: string, signatureHex: string): Promise<"processed" | "duplicate"> {
    this.verifySignature(body, signatureHex);
    const event = parsePaymentEvent(body);

    // Idempotency replaces the sleep: a redelivered event is a no-op.
    const firstTime = await this.processed.claim(event.id);
    if (!firstTime) return "duplicate";

    if (event.type === "payment.succeeded") {
      await this.orders.markPaid(event.orderId, event.amountCents);
      await this.mailer.sendReceipt(event.orderId);
    } else {
      await this.orders.markPaymentFailed(event.orderId, event.reason);
    }
    return "processed";
  }

  private verifySignature(body: string, signatureHex: string): void {
    const expected = createHmac("sha256", this.secret).update(body).digest();
    const given = Buffer.from(signatureHex, "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new Error("Invalid webhook signature");
    }
  }
}

interface ProcessedEventStore { claim(eventId: string): Promise<boolean> } // atomic insert-if-absent
interface OrderStore {
  markPaid(orderId: string, cents: number): Promise<void>;
  markPaymentFailed(orderId: string, reason: string): Promise<void>;
}
interface Mailer { sendReceipt(orderId: string): Promise<void> }

// Usage in an HTTP route:
// const result = await handler.handle(rawBody, request.headers["x-signature"]);
```

لكل سطر متبقٍّ سبب تستطيع قوله. يوجد فحص التوقيع لأن webhooks تصل من الإنترنت العام. ويحل التحليل عند الحد محل النسخ المزيف وفحوص null معًا. ويحل `claim` متساوي القوة محل الانتظار لأن المشكلة الحقيقية كانت التسليم المكرر. وذهبت حلقة إعادة المحاولة؛ فالمزوّد يعيد محاولة webhooks الفاشلة أصلًا، فينبغي أن يفشل المعالج بصوت عالٍ ويدعه يفعل. (وستسجل نسخة إنتاج أيضًا إن أُرسل الإيصال، حتى يمكن التعافي من انهيار بين الاستدعاءين؛ انظر [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/).)

الطريقة نفسها تنجح مع العمليات والمعمارية. قبل تبني ممارسة، اكتب المشكلة التي تحلها وكيف ستعرف أنها تعمل. وإن لم يستطع اجتماع وقوف يومي، أو حد خدمة مصغرة، أو قائمة تحقق لمراجعة الكود الإجابة عن ذلك، فهو طقس. وفضّل أبسط شيء يحل مشكلة لديك فعلًا، بروح [أبقها بسيطة](../أبقها-بسيطة/).

## متى تستخدمه

النسخ دون فهم كامل أحيانًا خيار معقول مؤقت، ما دمت تعرف أن هذا ما تفعله:

- **اتباع تكامل موثق للمورّد بالضبط.** للإعدادات الحساسة أمنيًا مثل تدفقات OAuth أو إعداد TLS، كثيرًا ما يكون نسخ الوصفة الرسمية أكثر أمانًا من الارتجال. وسمه بذلك واربط المصدر.
- **تشغيل نموذج أولي.** في [الاستكشاف السريع](../الاستكشاف-السريع/) المؤقت، لصق مثال عامل لرؤية إن كان نهج ما قابلًا للتطبيق لا بأس به. ويجب ألا ينجو الطقس إلى كود الإنتاج.
- **تبني ممارسة على سبيل التجربة.** تجربة عملية من فريق آخر «كما هي مكتوبة» لفترة ثابتة، ثم مراجعة إن ساعدت، تجربة، لا عبادة.
- **الحفاظ على السلوك في كود قديم لا تستطيع اختباره بعد.** ترك سطر غريب في مكانه حتى يثبت اختبار توصيف أن إزالته آمنة حكمة. واترك تعليقًا يقول ذلك.

## متى لا تستخدمه

- **حين سيُصان الكود.** كل سطر غير مفسَّر يصبح لغز شخص آخر، وفي النهاية [الشيفرة الميتة](../الشيفرة-الميتة/) أو تدفق الحمم.
- **حين تغيّر البنية المنسوخة السلوك.** إعادات المحاولة، والانتظارات، والنسخ، والمعالجات الشاملة كلها تغيّر الدلالات؛ لا تضفها أبدًا دون معرفة ما تفعله هنا.
- **حين تكون إصلاحًا لعرض.** إن «جعل» انتظار، أو إعادة محاولة، أو ذاكرة مؤقتة الخلل يختفي، فلم تجد الخلل.
- **عند اختيار المعمارية.** تبني معمارية شركة كبيرة لأنها نجحت معهم عبادة شحنات ما لم تشاركهم مشكلتهم. وهكذا تنتهي الفرق بـ[المطرقة الذهبية](../المطرقة-الذهبية/) لم تخترها حتى.
- **حين لا يستطيع المراجعون تفسير القاعدة.** ينبغي تحدي «أفضل ممارسة» دون سبب معلن في المراجعة، بأدب وفي كل مرة.

## أنماط ذات صلة

- [برمجة النسخ واللصق](../برمجة-النسخ-واللصق/): عن التكرار؛ وبرمجة عبادة الشحنات عن الفهم المفقود. والكود الملصوق حامل شائع لطقوس عبادة الشحنات.
- [المطرقة الذهبية](../المطرقة-الذهبية/): تطبيق أداة مألوفة في كل مكان لأنك تعرفها؛ وعبادة الشحنات تطبق أداة غير مألوفة لأن غيرك استخدمها.
- [تدفق الحمم](../تدفق-الحمم/): ما يصير إليه كود عبادة الشحنات حين لا يتذكره أحد ويخاف الجميع حذفه.
- [الشيفرة الميتة](../الشيفرة-الميتة/): كثير من الطقوس لا تفعل شيئًا إطلاقًا وينبغي ببساطة إزالتها.
- [اختبار التوصيف](../اختبار-التوصيف/): الطريقة الآمنة لمعرفة إن كان سطر غامض مهمًا.
- [الاستكشاف السريع](../الاستكشاف-السريع/): تجربة محددة الوقت تبني الفهم الذي يفتقر إليه كود عبادة الشحنات.
- [أبقها بسيطة](../أبقها-بسيطة/): المبدأ الذي يجعل كل سطر يبرر مكانه.
- [الخدمات النانوية](../الخدمات-النانوية/): عبادة شحنات معمارية، تقسيم الخدمات لأن التقسيم رائج.

## المراجع وقراءات إضافية

- Richard P. Feynman، «Cargo Cult Science»، خطاب حفل تخرج Caltech، 1974، نُشر في *Engineering and Science* 37(7)، يونيو 1974. وأُعيد نشره في *"Surely You're Joking, Mr. Feynman!"*، W. W. Norton، 1985. <https://calteches.library.caltech.edu/51/2/CargoCult.htm>
- Steve McConnell، «Cargo Cult Software Engineering»، *IEEE Software* 17(2)، مارس/أبريل 2000. يطبق الاستعارة على المؤسسات التي تنسخ الممارسات المرئية للفرق الناجحة.
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer: From Journeyman to Master*، Addison-Wesley، 1999؛ طبعة الذكرى العشرين، 2019. انظر موضوع «Programming by Coincidence».
- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. اختبارات التوصيف وطرق أخرى لتعلم ما يفعله الكود القائم فعلًا.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. إزالة الكود الميت والعمومية التخمينية بأمان. <https://refactoring.com/>
- Wikipedia، «Cargo cult programming». <https://en.wikipedia.org/wiki/Cargo_cult_programming>
- Wikipedia، «Cargo cult science». <https://en.wikipedia.org/wiki/Cargo_cult_science>
- Wikipedia، «Cargo cult». <https://en.wikipedia.org/wiki/Cargo_cult>
