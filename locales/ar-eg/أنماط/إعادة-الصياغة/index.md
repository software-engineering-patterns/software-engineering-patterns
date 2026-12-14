---
title: إعادة الصياغة
slug: إعادة-الصياغة
category: ai-and-ml
kind: pattern
summary: غيّر تمثيل مخرج مسألة تعلم آلة، مثل تحويل انحدار إلى تصنيف على دلاء، حتى يستطيع النموذج التعبير عما يحتاج فعلًا إلى قوله.
aliases:
  - إعادة الصياغة
  - إعادة صياغة المسألة
  - إعادة صياغة المخرج
  - Reframing
  - Problem reframing
  - Output reframing
tags:
  - machine-learning
  - problem-representation
  - uncertainty
  - model-design
related:
  - إعادة-الموازنة
  - التتالي
  - المجموعات-التجميعية
  - التضمينات
  - التنبؤات-على-مرحلتين
  - التقييم-المستمر-للنموذج
---
# إعادة الصياغة

## ملخص

تغيّر إعادة الصياغة طريقة طرح مسألة تعلم الآلة: ما الوسم وأي شكل يأخذه مخرج النموذج. والحركة الكلاسيكية تحويل [انحدار](https://en.wikipedia.org/wiki/Regression_analysis) إلى [تصنيف](https://en.wikipedia.org/wiki/Statistical_classification) على دلاء قيم، فيعيد النموذج توزيعًا احتماليًا كاملًا بدلًا من رقم واحد؛ والحركة العكسية، وتغييرات الهدف، إعادات صياغة أيضًا. وتلجأ إليها حين تخفي الصياغة البديهية عدم اليقين، أو تتجاهل البنية في الوسم، أو تحسّن الشيء الخطأ.

## أسماء أخرى

إعادة صياغة المسألة (Problem reframing)، وإعادة صياغة المخرج (output reframing). وللأشكال المحددة أسماؤها: الانحدار المقسّم إلى دلاء، والانحدار الترتيبي، والتصنيف بوصفه انحدارًا.

## الغرض

اختيار تمثيل المخرج الذي يطابق أفضل القرار الذي سيدعمه التنبؤ، حتى حين يختلف عن القراءة الأكثر حرفية للسؤال.

## المشكلة

يعرض تطبيق توصيل طعام زمن توصيل مقدّرًا عند الدفع. النموذج الأول هو البديهي: انحدار على الدقائق، مدرّب بمتوسط مربع الخطأ على الطلبات التاريخية. ويبدو متوسط خطئه جيدًا على لوحة المعلومات. وما زال العملاء غير راضين.

بنظرة أقرب، أزمنة التوصيل لمطاعم كثيرة ثنائية القمة. فإما أن الساعي قريب أصلًا ويصل الطلب في نحو 20 دقيقة، أو أن المطعم مزدحم ويستغرق 45. ويتنبأ نموذج الانحدار، بتقليله مربع الخطأ، بـ32 دقيقة لهذه الطلبات: زمن لا يصل عنده أي طلب تقريبًا فعلًا. والأسوأ أن فريق المنتج يريد عرض نطاق («25 إلى 40 دقيقة») والوعد بقسيمة تأخير حين يتجاوز الشريحة المئوية التسعون هدف المطعم. ولا يستطيع رقم واحد دعم أيٍّ من ذلك.

السؤال «كم دقيقة حتى التوصيل؟» يبدو انحدارًا. والقرار الذي يخدمه (أي نطاق يُعرض، وهل يُحذَّر العميل) يحتاج توزيعًا.

## السياق والقوى المؤثرة

- **الصياغة الحرفية ليست دائمًا المفيدة.** قد يختلف السؤال الذي يطرحه المستخدمون عن التمثيل الذي يتعلمه النموذج أفضل.
- **التقديرات النقطية تخفي عدم اليقين.** الانحدار المدرّب على مربع الخطأ يعيد متوسطًا شرطيًا، قد يقع بين قمم توزيع متعدد القمم ولا يقول شيئًا عن الانتشار.
- **التصنيف يعطي التوزيعات مجانًا.** مخرج [softmax](https://en.wikipedia.org/wiki/Softmax_function) على الدلاء ينتج احتمالات تستطيع تحويلها إلى كميات، وفترات، وتقديرات خطر.
- **التقسيم إلى دلاء يفقد الدقة.** دلو من 40 إلى 50 دقيقة لا يستطيع التمييز بين 41 و49، والدلاء الكثيرة جدًا تبعثر بيانات التدريب.
- **الترتيب مهم.** يعامل التصنيف البسيط «10 إلى 15 دقيقة» و«120 إلى 180 دقيقة» إجابتين خاطئتين بالقدر نفسه لتوصيل في 12 دقيقة؛ فللوسم ترتيب تتجاهله الخسارة.
- **الأهداف تنجرف عن الغايات.** التنبؤ بالنقرات سهل ووفير؛ والتنبؤ بالرضا هو ما يريده العمل. وإعادة صياغة الهدف قد تسد تلك الفجوة، على حساب وسوم أكثر ضجيجًا.

## الحل

اسأل فيم سيُستخدم التنبؤ، ثم اختر الوسم وشكل المخرج اللذين يخدمان ذلك الاستخدام، حتى لو عنى ذلك طرح مسألة تعلم مختلفة. وإعادات الصياغة الشائعة:

- **من الانحدار إلى التصنيف.** قسّم الهدف المتصل إلى دلاء ودرّب مصنِّفًا. والمخرج احتمال لكل دلو، تشتق منه متوسطًا، أو وسيطًا، أو أي كمية، أو احتمال تجاوز عتبة. وهذا يعالج الأهداف متعددة القمم بسلاسة.
- **من التصنيف إلى الانحدار.** حين تكون الفئات فعلًا نقاطًا على مقياس (رضا العملاء من 1 إلى 5، ومستويات الخطورة)، أو حين تُشتق الفئة من كمية متصلة (احتيال إن تجاوزت الخسارة عتبة)، تنبأ بالكمية الكامنة وضع عليها عتبة بعد ذلك. ويقع [الانحدار الترتيبي](https://en.wikipedia.org/wiki/Ordinal_regression) بين الاثنين.
- **من وسم واحد إلى وسوم متعددة.** حين يستطيع عنصر الانتماء إلى عدة فئات في آن، أعد الصياغة [تصنيفًا متعدد الوسوم](https://en.wikipedia.org/wiki/Multi-label_classification) بمخرجات sigmoid مستقلة بدلًا من softmax يفرض فائزًا واحدًا.
- **تغيير الهدف.** استبدل بوسم بديل سهل وسمًا أقرب إلى الغاية: تنبأ بزمن المشاهدة بدلًا من النقرة، أو تنبأ بالكلفة المتوقعة لحالة احتيال بدلًا من علم ثنائي.
- **الصياغة متعددة المهام.** درّب نموذجًا واحدًا برأسين، مثل رأس انحدار ورأس تصنيف مقسّم إلى دلاء، فينظّم كلٌّ منهما الآخر وتحصل على المخرجين.

المشاركون:

- **مرمِّز الوسم**: يربط النتائج الخام (دقائق، أو دولارات، أو فئات) بوسم التدريب المعاد صياغته.
- **النموذج**: مدرّب على الوسم المعاد صياغته بالخسارة المطابقة.
- **مفكك المخرج**: يحوّل المخرج الخام للنموذج عائدًا إلى الكميات التي يحتاجها المنتج (تقدير نقطي، وفترة، واحتمال تجاوز عتبة).
- **المستهلك**: الميزة الموجهة للمستخدم أو الخدمة اللاحقة التي تتخذ القرار.

يجب أن يتفق المرمِّز والمفكك تمامًا على حدود الدلاء أو المقاييس، فعاملهما وحدة واحدة ذات إصدار تُشحن مع النموذج.

## البنية

```mermaid
flowchart LR
    Outcome[Raw outcome: minutes to delivery] --> Encoder[Label encoder: minutes to bucket index]
    Encoder --> Training[Train classifier with softmax over buckets]
    Training --> Model[Model]
    Request[Checkout request] --> Model
    Model --> Probs[Bucket probabilities]
    Probs --> Decoder[Output decoder]
    Decoder --> Mean[Expected minutes]
    Decoder --> Range[P10 to P90 range]
    Decoder --> Risk[Probability of exceeding promise]
```

يعمل الجانب الأيسر وقت التدريب ويحوّل كل نتيجة تاريخية إلى وسم دلو. ويعمل الجانب الأيمن وقت التقديم: ينتج النموذج احتمالات على الدلاء نفسها، ويحسب المفكك ما يطلبه المستهلك. ولأن المفكك يعمل على توزيع كامل، نادرًا ما تحتاج أسئلة المنتج الجديدة («ما فرصة أن يستغرق هذا الطلب أكثر من ساعة؟») نموذجًا جديدًا.

## مثال

تعرّف وحدة TypeScript هذه مخطط الدلاء لأزمنة التوصيل، وترمّز وسوم التدريب، وتفكك احتمالات دلاء النموذج إلى الأرقام التي تحتاجها صفحة الدفع. وداخل الدلو، تفترض أن القيم موزعة بانتظام، وهو ما يبقي الكميات متصلة.

```typescript
export interface Bucket {
  lowerMinutes: number;
  upperMinutes: number; // exclusive; Infinity for the open-ended last bucket
  representativeMinutes: number; // value used when computing the mean
}

export function buildBuckets(edges: readonly number[], tailWidth: number): Bucket[] {
  const buckets: Bucket[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lower = edges[i]!;
    const upper = edges[i + 1]!;
    buckets.push({ lowerMinutes: lower, upperMinutes: upper, representativeMinutes: (lower + upper) / 2 });
  }
  const last = edges.at(-1)!;
  buckets.push({ lowerMinutes: last, upperMinutes: Number.POSITIVE_INFINITY, representativeMinutes: last + tailWidth / 2 });
  return buckets;
}

// Narrow buckets where most orders land, wider ones in the tail.
export const ETA_BUCKETS: readonly Bucket[] = buildBuckets(
  [0, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120],
  60,
);

export function encodeLabel(actualMinutes: number, buckets: readonly Bucket[] = ETA_BUCKETS): number {
  if (!Number.isFinite(actualMinutes) || actualMinutes < 0) {
    throw new RangeError(`Invalid delivery time: ${actualMinutes}`);
  }
  const index = buckets.findIndex((b) => actualMinutes >= b.lowerMinutes && actualMinutes < b.upperMinutes);
  return index === -1 ? buckets.length - 1 : index;
}

export interface EtaSummary {
  expectedMinutes: number;
  p10Minutes: number;
  p50Minutes: number;
  p90Minutes: number;
  probabilityLaterThan(minutes: number): number;
}

export function decodeDistribution(probabilities: readonly number[], buckets: readonly Bucket[] = ETA_BUCKETS): EtaSummary {
  if (probabilities.length !== buckets.length) {
    throw new Error(`Expected ${buckets.length} probabilities, got ${probabilities.length}`);
  }
  const total = probabilities.reduce((sum, p) => sum + p, 0);
  if (Math.abs(total - 1) > 1e-3) throw new Error(`Probabilities sum to ${total}, not 1`);

  const cdf = (minutes: number): number => {
    let mass = 0;
    buckets.forEach((b, i) => {
      const p = probabilities[i]!;
      if (minutes >= b.upperMinutes) mass += p;
      else if (minutes > b.lowerMinutes && Number.isFinite(b.upperMinutes)) {
        mass += (p * (minutes - b.lowerMinutes)) / (b.upperMinutes - b.lowerMinutes);
      }
    });
    return Math.min(1, mass);
  };

  const quantile = (q: number): number => {
    let cumulative = 0;
    for (const [i, b] of buckets.entries()) {
      const p = probabilities[i]!;
      if (cumulative + p >= q && p > 0) {
        if (!Number.isFinite(b.upperMinutes)) return b.lowerMinutes; // open tail: report its floor
        return b.lowerMinutes + ((q - cumulative) / p) * (b.upperMinutes - b.lowerMinutes);
      }
      cumulative += p;
    }
    return buckets.at(-1)!.lowerMinutes;
  };

  return {
    expectedMinutes: buckets.reduce((sum, b, i) => sum + probabilities[i]! * b.representativeMinutes, 0),
    p10Minutes: quantile(0.1),
    p50Minutes: quantile(0.5),
    p90Minutes: quantile(0.9),
    probabilityLaterThan: (minutes) => 1 - cdf(minutes),
  };
}
```

يستخدم التدريب `encodeLabel` لبناء الأهداف؛ ويستخدم التقديم `decodeDistribution` على مخرج softmax. ثم تتخذ خدمة الدفع قرارات المنتج من التوزيع بدلًا من تخمين واحد.

```typescript
interface EtaModel {
  version: string;
  predictProbabilities(features: Record<string, number>): Promise<number[]>;
}

declare const etaModel: EtaModel;

interface CheckoutQuote {
  label: string;
  promisedMinutes: number;
  offerLateVoucher: boolean;
  modelVersion: string;
}

export async function quoteDelivery(
  features: Record<string, number>,
  restaurantTargetMinutes: number,
): Promise<CheckoutQuote> {
  const probabilities = await etaModel.predictProbabilities(features);
  const eta = decodeDistribution(probabilities);

  const low = Math.round(eta.p10Minutes / 5) * 5;
  const high = Math.max(low + 5, Math.round(eta.p90Minutes / 5) * 5);
  return {
    label: `${low} to ${high} min`,
    promisedMinutes: high,
    // Offer a voucher when there is a meaningful chance of missing the restaurant's target.
    offerLateVoucher: eta.probabilityLaterThan(restaurantTargetMinutes) > 0.25,
    modelVersion: etaModel.version,
  };
}

// Training side: the same buckets turn historical outcomes into class labels.
const historical = [{ minutes: 18.4 }, { minutes: 47.0 }, { minutes: 133.5 }];
console.log(historical.map((o) => encodeLabel(o.minutes))); // [2, 8, 13]
```

للمطعم ثنائي القمة، يضع النموذج معظم كتلته في دلوي 15 إلى 25 و40 إلى 50. ونطاق P10 إلى P90 صادق بشأن ذلك الانتشار، ويستخدم منطق القسيمة الاحتمال الحقيقي لطلب متأخر بدلًا من المسافة عن متوسط مضلل.

## متى تستخدمه

- الهدف متصل، وتحتاج فترات، أو كميات، أو احتمال عبور عتبة، لا تقديرًا نقطيًا فقط.
- توزيع الهدف متعدد القمم أو منحرف بشدة، فيقع المتوسط الشرطي حيث تحدث نتائج حقيقية قليلة.
- وسوم الفئات في الحقيقة مستويات مرتبة أو عتبات على كمية متصلة، ومعاملتها فئات غير مترابطة يهدر معلومات.
- الوسم الذي لديك بديل ضعيف لغاية العمل، ويتوفر وسم مختلف أقرب إلى الغاية.
- يستطيع العنصر حمل عدة وسوم في آن، وsoftmax أحادي الوسم يفرض اختيارًا زائفًا.

## متى لا تستخدمه

- تحتاج دقة عالية في قيمة متصلة (معايرة المستشعرات، والمبالغ المالية) وهامش الخطأ أضيق من أي عرض دلو معقول.
- الهدف أحادي القمة وحسن السلوك، وتقدير نقطي بنطاق خطأ معروف هو كل ما يحتاجه المستهلك.
- لديك بيانات أقل من أن تملأ دلاء كثيرة؛ والدلاء المتناثرة تعطي احتمالات ضاجّة. ففكّر في انحدار الكميات بدلًا من ذلك.
- الوسم المعاد صياغته أصعب جمعًا بكثير أو أكثر ضجيجًا بكثير من الأصلي، فسيتعلم النموذج أقل، لا أكثر.
- المشكلة الحقيقية عدم توازن الفئات في مصنِّف مصاغ جيدًا فيما عدا ذلك؛ و[إعادة الموازنة](../إعادة-الموازنة/) تعالج ذلك مباشرة أكثر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تلتقط عدم اليقين وتعدد القمم اللذين يخفيهما التقدير النقطي | يفقد التقسيم إلى دلاء الدقة داخل كل دلو |
| يجيب نموذج واحد عن أسئلة منتج كثيرة (المتوسط، والنطاق، وخطر تجاوز عتبة) | تصبح حدود الدلاء قرار تصميم يحتاج ضبطًا وإصدارات |
| تصنيف softmax متين أمام القيم الشاذة في الهدف | تتجاهل الإنتروبيا المتقاطعة البسيطة الترتيب بين الدلاء |
| تغيير الهدف قد يوائم النموذج مع غاية العمل الحقيقية | قد يكون للهدف الجديد وسوم أكثر ضجيجًا أو أبطأ وصولًا |
| إعادة الصياغة إلى انحدار تحتفظ بالمعلومات الترتيبية التي يهدرها التصنيف | وضع عتبة على انحدار يضيف معاملًا آخر قابلًا للضبط |

التوتر المحوري بين التعبيرية والدقة. التوزيع على الدلاء يقول عن العالم أكثر من رقم واحد، لكنه يقول كل جزء بدقة أخشن. والدلاء الأدق تستعيد الدقة وتجوّع كل دلو من أمثلة التدريب. وحل عملي هو وضع حواف الدلاء حيث تتغير القرارات (حول أهداف المطاعم، وحول عتبات الوعد) وإبقاؤها خشنة في غير ذلك، أو تدريب نموذج متعدد المهام يتنبأ بتوزيع الدلاء وبقيمة انحدار معًا.

## ملاحظات التنفيذ

- **اختر الحواف من البيانات ومن القرار.** الحواف القائمة على الكميات تعطي كل دلو أعداد تدريب متشابهة. والحواف القائمة على القرار تضع الدقة حيث تهم. والمزج بين الاثنين ينجح جيدًا.
- **أعطِ المرمِّز والمفكك إصدارًا مع النموذج.** لا يمكن تفكيك نموذج مدرّب على 14 دلوًا بمخطط من 15 دلوًا. اشحن تعريف الدلاء داخل ناتج النموذج، أو في خطوة [التحويل (ML)](../التحويل-ml/) التي تنتقل معه.
- **احترم الترتيب حين يوجد.** تشمل الخيارات الانحدار الترتيبي، أو خسائر الربط التراكمي، أو تنعيم الوسوم الذي ينشر كتلة الهدف إلى الدلاء المجاورة.
- **افحص المعايرة.** احتمالات الدلاء لا تفيد إلا إن كانت معايَرة. ارسم التواترات المتنبأ بها مقابل المرصودة لكل دلو على بيانات محجوزة، وأعد الفحص في الإنتاج بـ[التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/).
- **فكّر في بدائل تحافظ على الاتصال.** يتنبأ [انحدار الكميات](https://en.wikipedia.org/wiki/Quantile_regression) بكميات محددة مباشرة؛ وتتنبأ شبكات كثافة الخليط بمعاملات [نموذج خليط](https://en.wikipedia.org/wiki/Mixture_model). وكلاهما يتجنب التقسيم إلى دلاء على حساب تدريب أعقد.
- **تنطبق إعادة الصياغة أيضًا على الفئات النادرة.** حين تكون الإيجابيات نادرة إلى حد التلاشي، قد تنجح إعادة صياغة المصنِّف كشفًا للشذوذ أو انحدارًا على الخسارة المتوقعة أفضل من إعادة أخذ العينات.

## استخدامات معروفة

- يصف Lakshmanan وRobinson وMunn إعادة صياغة التنبؤ بهطول الأمطار تصنيفًا على دلاء الكمية، حتى يستطيع النموذج تمثيل احتمال عدم هطول المطر بجانب انتشار الكميات.
- تصف ورقة التوصية في YouTube لـCovington وAdams وSargin التدريب على زمن المشاهدة المتوقع بدلًا من معدل النقر، باستخدام انحدار لوجستي موزون، لتجنب مكافأة الطُّعم النقري.
- ينمذج WaveNet الصوت الخام بتكميم قيم العينات إلى 256 مستوى والتنبؤ بها بـsoftmax، وهو انحدار معاد صياغته تصنيفًا.

## أنماط ذات صلة

- [إعادة الموازنة](../إعادة-الموازنة/): تتعامل مع تواترات الفئات المنحرفة؛ وإعادة الصياغة إلى كشف شذوذ أو انحدار أحد مخارجها.
- [التتالي](../التتالي/): يقسّم المسألة إلى مراحل، أحيانًا بعد إعادة صياغة المرحلة الأولى سؤالًا أبسط.
- [المجموعات التجميعية](../المجموعات-التجميعية/): تجمع عدة نماذج؛ وتحصل إعادة الصياغة متعددة المهام على بعض الفائدة نفسها داخل نموذج واحد.
- [التضمينات](../التضمينات/): تعيد صياغة تمثيل المدخل، بينما تغيّر إعادة الصياغة تمثيل المخرج.
- [التنبؤات على مرحلتين](../التنبؤات-على-مرحلتين/): كثيرًا ما تعيد صياغة المرحلة الأولى سؤال نعم أو لا خشنًا حتى تتسع في جهاز صغير.
- [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/): يتحقق في الإنتاج من أن احتمالات الدلاء تبقى معايَرة.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020، الفصل 3، «Reframing». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Paul Covington وJay Adams وEmre Sargin، «Deep Neural Networks for YouTube Recommendations»، Proceedings of the 10th ACM Conference on Recommender Systems (RecSys)، 2016.
- Aaron van den Oord وزملاؤه، «WaveNet: A Generative Model for Raw Audio»، 2016. <https://arxiv.org/abs/1609.03499>
- Christopher M. Bishop، «Mixture Density Networks»، Technical Report NCRG/94/004، Aston University، 1994.
- Roger Koenker، *Quantile Regression*، Cambridge University Press، 2005.
- Ian Goodfellow وYoshua Bengio وAaron Courville، *Deep Learning*، MIT Press، 2016. <https://www.deeplearningbook.org/>
- Wikipedia، «Ordinal regression». <https://en.wikipedia.org/wiki/Ordinal_regression>
- Wikipedia، «Multi-label classification». <https://en.wikipedia.org/wiki/Multi-label_classification>
