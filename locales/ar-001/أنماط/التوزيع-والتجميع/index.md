---
title: التوزيع والتجميع
slug: التوزيع-والتجميع
category: enterprise-integration
kind: pattern
summary: أرسل الطلب نفسه إلى عدة مستلمين بالتوازي، ثم اجمع ردودهم وادمجها في استجابة واحدة.
aliases:
  - التوزيع والجمع
  - التفريع والتجميع
  - البث والتجميع
  - Scatter-Gather
  - Fan-out/Fan-in
  - Broadcast-Aggregate
tags:
  - messaging
  - integration
  - parallelism
  - fan-out
related:
  - قائمة-المستلمين
  - المُجمِّع
  - قناة-النشر-والاشتراك
  - معالج-الرسائل-المركّب
  - الطلبات-المتحوّطة
  - تركيب-واجهات-برمجة-التطبيقات
  - التفرع-والضم
  - معرّف-الارتباط
---
# التوزيع والتجميع

## ملخص

يرسل التوزيع والجمع طلبًا واحدًا إلى عدة مستلمين في آن، وينتظر ردودهم، ويدمجها في إجابة واحدة. ونصف «التوزيع» [قائمة المستلمين](../قائمة-المستلمين/) أو [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/)؛ ونصف «الجمع» [المُجمِّع](../المُجمِّع/). وهو النمط خلف «احصل على عروض أسعار من كل ناقل واعرض الأرخص»، و«اسأل كل جزء واضمم النتائج»، و«اتصل بكل بنك واختر أفضل سعر».

## أسماء أخرى

التفريع والتجميع (Fan-out/fan-in، الاسم الذي تستخدمه Azure Durable Functions ومحركات تدفق عمل كثيرة)، والبث والتجميع. ويسمّي Hohpe وWoolf المتغيرين التوزيع والمزاد.

## الغرض

الحصول على أفضل إجابة أو أكملها من مجموعة مجيبين مستقلين، في نحو زمن أبطأ مجيب ترضى بانتظاره، وتقديمها للمستدعي استجابةً واحدة.

## المشكلة

تعرض صفحة الدفع لديك خيارات الشحن. وتأتي الأسعار من أربعة ناقلين، لكلٍّ واجهته البرمجية: واحد سريع وموثوق، وواحد بطيء أيام الاثنين، وواحد تنتهي مهلته أحيانًا، وناقل إقليمي لا يخدم إلا بعض الرموز البريدية. وينبغي أن يرى العميل أرخص الخيارات وأسرعها في أقل من ثانية، دون انتظار الناقل الذي يمر بيوم سيئ.

استدعاء الناقلين واحدًا تلو الآخر يجمع تأخيراتهم: 300 + 450 + 900 + 200 ميلي ثانية تقارب ثانيتين، وانتهاء مهلة واحد يزيد الأمر سوءًا. واستدعاء ناقلك المفضل فقط يترك المال على الطاولة. تحتاج أن تسألهم كلهم في الوقت نفسه، وتقرر كم تنتظر، وتختار الإجابات التي عادت أو تدمجها، معاملًا الإجابات المتأخرة أو المفقودة نتيجة طبيعية لا خطأً.

يظهر الشكل نفسه في وسطاء القروض الذين يستعلمون البنوك، وبحث الرحلات الذي يستعلم شركات الطيران، ومحرك بحث يستعلم أجزاء الفهرس، ومحرك تسعير يجمع العطاءات من المورّدين. وفي كل حالة الطلب نفسه، والمجيبون مستقلون، والإجابة تعتمد على عدة من ردودهم.

## السياق والقوى المؤثرة

- **المجيبون مستقلون ويعملون بالتوازي.** ينبغي أن يكون التأخير الكلي قريبًا من أبطأ استجابة منتظرة، لا المجموع.
- **يختلف المجيبون في السرعة والموثوقية.** انتظار أبطئهم يعني أن [تأخير الذيل](https://en.wikipedia.org/wiki/Tail_latency) لديك أسوأ ما لديهم.
- **لا يُحتاج كل رد.** كثيرًا ما تكفي ثلاثة عروض من أربعة لاختيار سعر جيد.
- **قد تكون مجموعة المستلمين معروفة أو مفتوحة.** أحيانًا تختار الناقلين؛ وأحيانًا يجوز لأي مورّد مهتم المزايدة.
- **يجب ربط الردود.** في نظام قائم على الرسائل، تتشارك الردود من طلبات كثيرة قناة واحدة ويجب مطابقتها بالطلب الصحيح.
- **تتوسع الكلفة مع التفريع.** يتضاعف كل طلب إلى N استدعاء، وN فاتورة، وN ضعف الحمل على البنية التحتية المشتركة.

## الحل

قسّم العمل إلى مرحلة توزيع ومرحلة جمع، يجمعهما معرّف ارتباط وسياسة اكتمال.

1. **التوزيع.** أعطِ الطلب [معرّف الارتباط](../معرّف-الارتباط/) وأرسله إلى كل مستلم. ويوجد متغيران:
   - **التوزيع**: ترسل [قائمة المستلمين](../قائمة-المستلمين/) الطلب إلى مجموعة معروفة مختارة من المستلمين. وتتحكم في من يُسأل وتعرف كم ردًا تتوقع.
   - **المزاد**: تبث [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) الطلب إلى من يشترك. ويستطيع المستلمون الانضمام دون تغيير الطالب، لكنك لم تعد تعرف كم ردًا تتوقع.
2. **الرد.** يجيب كل مستلم على قناة رد مشتركة ([عنوان الرد](../عنوان-الرد/))، ناسخًا معرّف الارتباط.
3. **الجمع.** يجمع [المُجمِّع](../المُجمِّع/) الردود بمعرّف الارتباط ويقرر متى يكون لديه ما يكفي، مستخدمًا سياسة اكتمال: انتظر الكل، أو موعدًا نهائيًا، أو أول رد مقبول، أو موعدًا نهائيًا بإطلاق مبكر لرد جيد بما يكفي.
4. **الدمج.** يختار المجمّع أفضل رد، أو يدمجها، أو يعيدها كلها، ويرسل استجابة واحدة إلى الطالب الأصلي.

المشاركون الطالب، وآلية التوزيع، والمستلمون، وقناة الرد، والمجمّع بسياسة اكتماله ودالة دمجه، والاستجابة النهائية.

من السهل خلط التوزيع والجمع بثلاثة جيران. يرسل [معالج الرسائل المركّب](../معالج-الرسائل-المركّب/) *أجزاء مختلفة* من رسالة إلى معالِجات مختلفة، بينما يرسل التوزيع والجمع *الطلب نفسه* إلى عدة. وترسل [الطلبات المتحوّطة](../الطلبات-المتحوّطة/) الطلب نفسه إلى نسخ متماثلة من الخدمة نفسها وتأخذ أول إجابة، لخفض التأخير فقط، بينما يسأل التوزيع والجمع مجيبين يعطون إجابات مختلفة ويقارنها. ويستدعي [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/) عدة خدمات باستعلامات مختلفة لتجميع استجابة واحدة، وهو أقرب إلى معالج رسائل مركّب منه إلى مزاد عروض أسعار.

## البنية

```mermaid
sequenceDiagram
    participant C as Checkout
    participant SG as Scatter-Gather
    participant A as Carrier A
    participant B as Carrier B
    participant D as Carrier C
    C->>SG: rate request (correlation 9f3)
    par scatter
        SG->>A: quote 9f3
        SG->>B: quote 9f3
        SG->>D: quote 9f3
    end
    A-->>SG: 12.40 USD, 3 days
    D-->>SG: 9.95 USD, 5 days
    Note over SG: deadline reached, B still pending
    SG->>B: cancel
    SG-->>C: best options from A and C
```

يرسل الدفع طلب سعر واحدًا. ويرسله التوزيع والجمع إلى ثلاثة ناقلين بالتوازي. يجيب اثنان قبل الموعد النهائي؛ والثالث لا يزال معلقًا، فيُلغى طلبه ويُسجّل غيابه. وتعيد خطوة الجمع الخيارات التي لديها، مرتبة. ولا يتعامل الدفع أبدًا مع ناقلين فرديين.

## مثال

هذا توزيع وجمع وقت الطلب، الشكل الأكثر شيوعًا في شيفرة الخدمات: ينتظر الطالب، فتعيش حالة الجمع في الذاكرة طوال الاستدعاء. وتدعم الدالة موعدًا نهائيًا صارمًا، وحدًا أدنى من الردود، واختبار «جيد بما يكفي» اختياريًا يطلق مبكرًا.

```typescript
export interface Responder<Q, A> {
  name: string;
  ask(request: Q, signal: AbortSignal): Promise<A>;
}

export interface GatherPolicy<A> {
  deadlineMs: number;
  minReplies: number;                   // fewer than this at the deadline counts as failure
  goodEnough?: (reply: A) => boolean;   // release early when a reply is this good
}

export interface Gathered<A> {
  replies: { responder: string; reply: A; elapsedMs: number }[];
  failed: { responder: string; reason: string }[];
  timedOut: string[];
}

export class NotEnoughRepliesError extends Error {
  constructor(public readonly gathered: Gathered<unknown>, needed: number) {
    super(`only ${gathered.replies.length} of ${needed} required replies arrived`);
    this.name = "NotEnoughRepliesError";
  }
}

export function scatterGather<Q, A>(
  request: Q,
  responders: readonly Responder<Q, A>[],
  policy: GatherPolicy<A>,
): Promise<Gathered<A>> {
  const controller = new AbortController();
  const started = performance.now();
  const gathered: Gathered<A> = { replies: [], failed: [], timedOut: [] };
  const pending = new Set(responders.map((r) => r.name));

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      gathered.timedOut = [...pending];
      controller.abort(); // cancel whatever is still in flight
      if (gathered.replies.length >= policy.minReplies) resolve(gathered);
      else reject(new NotEnoughRepliesError(gathered, policy.minReplies));
    };
    const timer = setTimeout(finish, policy.deadlineMs);

    for (const responder of responders) {
      responder
        .ask(request, controller.signal)
        .then((reply) => {
          if (settled) return;
          gathered.replies.push({ responder: responder.name, reply, elapsedMs: performance.now() - started });
          if (policy.goodEnough?.(reply)) finish();
        })
        .catch((error: unknown) => {
          if (!settled) gathered.failed.push({ responder: responder.name, reason: String(error) });
        })
        .finally(() => {
          pending.delete(responder.name);
          if (pending.size === 0) finish();
        });
    }
  });
}
```

حالة استخدام أسعار الشحن. يُرشح الناقلون أولًا (متغير التوزيع: تختار من تسأل)، ثم يُسألون بالتوازي بموعد نهائي 800 ميلي ثانية. وعرض شحن مجاني جيد بما يكفي للتوقف عن الانتظار.

```typescript
interface RateRequest {
  correlationId: string;
  originPostalCode: string;
  destinationPostalCode: string;
  destinationCountry: string;
  weightGrams: number;
}

interface RateQuote {
  carrier: string;
  service: string;
  priceCents: number;
  currency: "USD";
  transitDays: number;
}

interface CarrierClient extends Responder<RateRequest, RateQuote[]> {
  serves(request: RateRequest): boolean;
}

declare const carriers: CarrierClient[];

export async function shippingOptions(request: RateRequest): Promise<RateQuote[]> {
  const eligible = carriers.filter((c) => c.serves(request));

  try {
    const gathered = await scatterGather(request, eligible, {
      deadlineMs: 800,
      minReplies: 1,
      goodEnough: (quotes) => quotes.some((q) => q.priceCents === 0 && q.transitDays <= 3),
    });

    if (gathered.timedOut.length > 0 || gathered.failed.length > 0) {
      console.info("partial carrier response", {
        correlationId: request.correlationId,
        timedOut: gathered.timedOut,
        failed: gathered.failed.map((f) => f.responder),
      });
    }

    return gathered.replies
      .flatMap((r) => r.reply)
      .sort((a, b) => a.priceCents - b.priceCents || a.transitDays - b.transitDays)
      .slice(0, 5);
  } catch (error) {
    if (error instanceof NotEnoughRepliesError) {
      return [{ carrier: "house", service: "standard", priceCents: 899, currency: "USD", transitDays: 7 }]; // flat-rate fallback
    }
    throw error;
  }
}
```

التفاصيل المهمة: تلغي إشارة الإجهاض استدعاءات الناقلين الجارية حالما تُقرر الإجابة، فلا تواصل الدفع مقابل عمل لن يقرأه أحد؛ ويُبلّغ عن الناقلين المنتهية مهلتهم منفصلين عن المخفقين، لأن «البطيء» و«المعطل» يستدعيان إصلاحات مختلفة؛ ولدى المستدعي [البديل الاحتياطي](../البديل-الاحتياطي/) حين لا يجيب أحد في الوقت.

في نسخة لا تزامنية قائمة على الرسائل، تصبح الخطوات نفسها بنية تحتية: ينشر الطالب الطلب بمعرّف ارتباط وقناة رد، وتوزّعه قائمة مستلمين أو موضوع، ويجمع مجمّع دائم (انظر مثال [المُجمِّع](../المُجمِّع/)) الردود ويطبّق الموعد النهائي بمؤقّت بدلًا من `setTimeout`.

## متى تستخدمه

- حين يستطيع عدة مجيبين مستقلين الإجابة كلٌّ عن الطلب نفسه، وتعتمد أفضل إجابة على مقارنة ردودهم أو دمجها.
- حين تريد عروض أسعار، أو عطاءات، أو عروضًا تنافسية: أسعار الشحن، وأسعار القروض، وأسعار المورّدين، ومزايدات الإعلانات.
- حين تكون البيانات مقسمة عبر أجزاء أو مناطق، ويجب أن يسأل استعلام كلًّا ويضمّ النتائج.
- حين تريد أن يتبع التأخير الكلي أبطأ مجيب منتظر، لا مجموع كل المجيبين.
- حين تستطيع تعريف ما تعنيه «ردود كافية»: كلها، أو حد أدنى، أو موعد نهائي، أو إجابة جيدة بما يكفي.

## متى لا تستخدمه

- حين لا تحتاج إلا إجابة واحدة وأي نسخة متماثلة تستطيع إعطاءها. فأرسل إلى واحدة، أو استخدم [الطلبات المتحوّطة](../الطلبات-المتحوّطة/) إن كان تأخير الذيل المشكلة.
- حين يحتاج كل مجيب جزءًا مختلفًا من الرسالة. فذلك [معالج الرسائل المركّب](../معالج-الرسائل-المركّب/).
- حين تعتمد الخطوات على نتائج بعضها، فلا يمكن أن تعمل بالتوازي. فاستخدم تسلسلًا، أو [قسيمة التوجيه](../قسيمة-التوجيه/)، أو [مدير العمليات](../مدير-العمليات/).
- حين يكون المجيبون مكلفين أو محدودي المعدل وسيضاعف التفريع الكلفة أبعد مما تستحقه الإجابة الأفضل. فاسأل مجموعة جزئية أصغر وأذكى.
- حين تحتاج نتائج ذرية، كل شيء أو لا شيء، عبر المجيبين. فالتوزيع والجمع يجمع الإجابات؛ ولا ينسّق التثبيتات. فتلك مهمة [الملحمة](../الملحمة/) أو بروتوكول معاملات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يقترب التأخير من أبطأ مجيب منتظر، لا المجموع | يضاعف التفريع الحمل والكلفة بعدد المستلمين |
| إجابات أفضل بمقارنة عدة مصادر | تأخير ذيل الكل على الأقل أسوأ مجيب منتظر |
| يتحمل المجيبين البطيئين أو المخفقين بالمواعيد النهائية والحدود الدنيا | النتائج الجزئية طبيعية ويجب أن يعالجها كل مستدعٍ |
| يعطي متغير التوزيع تحكمًا؛ ويعطي متغير المزاد انفتاحًا | لا يستطيع متغير المزاد معرفة كم ردًا يتوقع |
| يرى الطالب طلبًا واحدًا واستجابة واحدة | يضيف الارتباط، والإلغاء، وحالة التجميع تعقيدًا |

التوتر المحوري بين الاكتمال والتأخير، وقد شحذه التفريع. فإن كان كلٌّ من عشرة مجيبين بطيئًا واحدًا بالمئة من الوقت، فانتظار العشرة كلهم يعني أن نحو طلب من كل عشرة بطيء، وهي نقطة يطرحها Dean وBarroso بقوة في «The Tail at Scale». فكلما سألت مجيبين أكثر، زاد احتمال أنك تنتظر أحدًا. فقرّر مقدمًا كم تساوي الإجابة: اضبط موعدًا نهائيًا من صبر المستخدم، وحدًا أدنى من تعريف العمل لإجابة مفيدة، واقبل أن أفضل عرض سعر يصل أحيانًا متأخرًا جدًا ليُحتسب.

## ملاحظات التنفيذ

- **اضبط دائمًا موعدًا نهائيًا.** التوزيع والجمع بلا موعد نهائي يرث أسوأ تأخير لكل مجيب، إلى الأبد. اجمعه مع [المهلة](../المهلة/) لكل استدعاء والإلغاء حتى تتوقف الاستدعاءات المهجورة عن استهلاك الموارد.
- **أبلغ عن النتائج الجزئية صراحة.** أعد أي المجيبين انتهت مهلتهم أو أخفقوا بجانب الإجابة. وراقب تلك المعدلات لكل مجيب؛ فالناقل الذي تنتهي مهلته 30 بالمئة من الوقت محادثة مع مورّد، لا مشكلة ضبط.
- **حدّ التفريع.** رشّح المستلمين قبل التوزيع (فقط الناقلون الذين يخدمون الوجهة)، وحدّ التزامن حين قد تكون قائمة المستلمين كبيرة.
- **احمِ المجيبين.** الصفحة الشائعة التي توزّع على خمس خدمات تحوّل طلب مستخدم واحدًا إلى خمسة طلبات خلفية. أضف تخزينًا مؤقتًا للطلبات القابلة للتكرار و[قاطع الدائرة](../قاطع-الدائرة/) لكل مجيب حتى يُتخطى الميت بدلًا من انتظاره.
- **اربط في النسخ اللاتزامنية.** يجب أن تحمل الردود على قناة مشتركة معرّف الارتباط، ويجب أن يتجاهل المجمّع الردود لطلبات اكتملت مسبقًا.
- **متغير المزاد: خطط لأعداد مجهولة.** مع التوزيع بالنشر والاشتراك لا تستطيع انتظار «الكل»، فاستخدم موعدًا نهائيًا أو قاعدة «أول جيد بما يكفي».
- **اختبر بمزيفات قابلة للتحكم.** المجيبون الذين يردون بعد تأخير قابل للتهيئة، أو يخفقون، أو لا يردون أبدًا يجعلون كل فرع من منطق الاكتمال قابلًا للاختبار.

## استخدامات معروفة

- يجمع `ScatterGatherHandler` في Spring Integration قناة نشر واشتراك (مزاد) أو موجّه قائمة مستلمين (توزيع) مع معالج تجميع.
- يوثّق Apache Camel التوزيع والجمع مزيجًا من قائمة مستلميه أو بثه المتعدد مع استراتيجية تجميع.
- يرسل موجّه Scatter-Gather في MuleSoft رسالة إلى عدة مسارات بالتزامن ويجمع نتائجها في رسالة واحدة.
- تشغّل حالة Parallel في AWS Step Functions فروعًا ثابتة بالتزامن وتُخرج مصفوفة من نتائجها؛ وتوثّق Azure Durable Functions الفكرة نفسها نمطَ التفريع والتجميع.
- ترسل محركات البحث الموزعة استعلامًا إلى كل جزء وتضم أفضل النتائج لكل جزء، وهو الشكل الذي يحلله Dean وBarroso في «The Tail at Scale».

## أنماط ذات صلة

- [قائمة المستلمين](../قائمة-المستلمين/): نصف التوزيع في متغير التوزيع.
- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): نصف التوزيع في متغير المزاد.
- [المُجمِّع](../المُجمِّع/): نصف الجمع؛ يوفر قواعد الاكتمال والدمج.
- [معالج الرسائل المركّب](../معالج-الرسائل-المركّب/): يقسم رسالة ويرسل أجزاء مختلفة إلى معالِجات مختلفة.
- [الطلبات المتحوّطة](../الطلبات-المتحوّطة/): تكرر طلبًا إلى نسخ متماثلة مكافئة وتحتفظ بأول رد، لخفض تأخير الذيل.
- [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/): تركيب متزامن لاستعلامات مختلفة إلى خدمات مختلفة في استجابة واحدة.
- [التفرع والضم](../التفرع-والضم/): السلف داخل العملية الموجه بالحوسبة للتفريع والتجميع.
- [معرّف الارتباط](../معرّف-الارتباط/): يطابق الردود بطلبها في التنفيذات اللاتزامنية.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. نمط «Scatter-Gather» ومثال وسيط القروض. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Scatter-Gather»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Gregor Hohpe وBobby Woolf، «Composed Messaging Example» (وسيط القروض)، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ComposedMessagingExample.html>
- Jeffrey Dean وLuiz André Barroso، «The Tail at Scale»، *Communications of the ACM* 56(2)، 2013. <https://doi.org/10.1145/2408776.2408794>
- مرجع Spring Integration، «Scatter-Gather». <https://docs.spring.io/spring-integration/reference/scatter-gather.html>
- توثيق Apache Camel، «Scatter-Gather». <https://camel.apache.org/components/latest/eips/scatter-gather.html>
- توثيق MuleSoft، «Scatter-Gather Router». <https://docs.mulesoft.com/mule-runtime/latest/scatter-gather-concept>
- توثيق AWS، «Parallel workflow state»، دليل مطوري AWS Step Functions. <https://docs.aws.amazon.com/step-functions/latest/dg/state-parallel.html>
- Microsoft، «What are Durable Functions?» (نمط التفريع والتجميع)، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/durable-task/durable-functions/durable-functions-overview>
