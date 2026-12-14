---
title: الميزة المجزّأة
slug: الميزة-المجزّأة
category: ai-and-ml
kind: pattern
summary: اربط قيمة فئوية بواحد من عدد ثابت من الدلاء بتجزئة حتمية، حتى يستطيع النموذج قبول قيم لم يرها قط في التدريب مع إبقاء حجم مدخله محدودًا.
aliases:
  - الميزة المجزّأة
  - تجزئة الميزات
  - حيلة التجزئة
  - Hashed Feature
  - Feature Hashing
  - Hashing Trick
tags:
  - machine-learning
  - feature-engineering
  - categorical-data
  - hashing
related:
  - التضمينات
  - تقاطع-الميزات
  - التحويل-ml
  - مخزن-الميزات
  - دالة-الخدمة-عديمة-الحالة
  - إصدارات-النماذج
---
# الميزة المجزّأة

## ملخص

تستبدل الميزة المجزّأة البحث في المفردات بـ[دالة تجزئة](https://en.wikipedia.org/wiki/Hash_function): تُجزّأ القيمة الفئوية الخام، ويختار باقي قسمة التجزئة على N واحدًا من N دلوًا. فيثبت حجم مدخل النموذج عند N مهما كان عدد القيم المختلفة، وتقع القيم غير المرئية أثناء التدريب مع ذلك في دلو صالح، ولا تضطر أبدًا إلى بناء مفردات أو شحنها. والثمن أن قيمًا غير مترابطة تتشارك أحيانًا دلوًا.

## أسماء أخرى

تجزئة الميزات (Feature Hashing)، وحيلة التجزئة (Hashing Trick). ويأتي اسم الميزة المجزّأة (Hashed Feature) من كتاب *Machine Learning Design Patterns* لـLakshmanan وRobinson وMunn.

## الغرض

تمثيل [المتغيرات الفئوية](https://en.wikipedia.org/wiki/Categorical_variable) عالية التعدد أو المفتوحة بترميز محدود وحتمي لا يحتاج مفردات ويعالج القيم الجديدة بسلاسة، مع قبول قدر مضبوط من التصادم.

## المشكلة

تبني نموذجًا يتنبأ بزمن التوصيل لسوق توصيل طعام. ومن أكثر المدخلات قدرة على التنبؤ المطعم: بعض المطابخ سريعة باستمرار، وأخرى بطيئة باستمرار. هناك نحو 180,000 مطعم اليوم، وينضم من 300 إلى 500 مطعم جديد كل أسبوع.

النهج المعتاد مفردات: اسرد كل معرّف مطعم في بيانات التدريب، وأسند لكلٍّ منها فهرسًا، ورمّزه [ترميزًا أحاديًا ساخنًا](https://en.wikipedia.org/wiki/One-hot). وهذا يصطدم بثلاث مشكلات.

المفردات ناقصة وقت التقديم. فالنموذج المدرّب على لقطة يوم الاثنين سيرى يوم الثلاثاء مطاعم لم تكن موجودة يوم الاثنين. وليس للمفردات مكان تضعها فيه إلا خانة «مجهول» واحدة، تكدّس كل مطعم جديد معًا.

المفردات كبيرة وتتغير باستمرار. كل إعادة تدريب تنتج ربطًا جديدًا بـ180,000 مدخل، يجب شحنه مع النموذج وإبقاؤه متزامنًا مع كود التقديم. وإن استخدم جانب التقديم مفردات الأسبوع الماضي مع نموذج هذا الأسبوع، فإن الفهرس 4,182 يعني مطعمًا مختلفًا، ولا شيء يفشل بصوت عالٍ.

مدخل النموذج ضخم. فمدخل أحادي ساخن بعرض 180,000 يعني 180,000 وزن لكل وحدة في الطبقة الأولى، معظمها مدرّب على حفنة من الطلبات. وهذه مشكلة [البدء البارد](https://en.wikipedia.org/wiki/Cold_start_(recommender_systems)) مصغّرة: المطاعم الجديدة ليس لها تاريخ على الإطلاق.

## السياق والقوى المؤثرة

- **التعدد عالٍ ومفتوح.** تصل قيم جديدة باستمرار، ولا تستطيع تعدادها وقت التدريب.
- **يجب أن يتفق التدريب والتقديم.** يجب أن ينتج أي ترميز نتائج متطابقة في خط أنابيب التدريب وكود التقديم، ربما بلغتين مختلفتين.
- **حجم النموذج مهم.** يقود عرض المدخل عدد المعاملات، والذاكرة، وكمية البيانات اللازمة لكل معامل.
- **التصادمات تفقد المعلومات.** دلاء أقل تعني قيمًا غير مترابطة أكثر تتشارك دلوًا، وهو ما يطمس إشارتها.
- **القيم الشائعة تهيمن.** حين تتشارك قيمة مزدحمة دلوًا مع قيمة نادرة، يتعلم الدلو سلوك القيمة المزدحمة.

## الحل

اختر عدد دلاء N. وفي وقت التدريب والتقديم، احسب تجزئة حتمية للقيمة الخام (ويُفضّل دالة بصمة مستقرة عبر المنصات والإصدارات، لا التجزئة الافتراضية لبيئة تشغيل لغة)، وخذ باقي قسمتها على N، واستخدم النتيجة فهرسَ فئة. وأدخل ذلك الفهرس إلى النموذج متجهًا أحاديًا ساخنًا، أو مدخلًا متناثرًا، أو بحثًا في تضمين.

المشاركون:

- **القيمة الفئوية الخام**: معرّف المطعم، أو الرمز البريدي، أو وكيل المستخدم، أو الكلمة.
- **دالة التجزئة**: تجزئة سريعة، وحتمية، جيدة التوزيع، غير تشفيرية مثل بصمة FarmHash، أو MurmurHash، أو [Fowler-Noll-Vo](https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function) (FNV). وتُبذر اختياريًا بملح.
- **عدد الدلاء N**: معامل فائق، يُضبط من عدد القيم المختلفة ومعدل التصادم الذي تستطيع تحمّله.
- **فهرس الدلو**: الميزة المرمّزة التي يستهلكها النموذج.
- **تجزئة الإشارة الاختيارية**: لميزات على طراز حقيبة الكلمات، تجزئة ثانية تختار +1 أو -1 حتى تلغي التصادمات بعضها في المتوسط، كما في صياغة Weinberger وزملائه.

من السهل الخلط بين التجزئة وجارين. فعلى عكس [التضمينات](../التضمينات/)، الربط ثابت واعتباطي: المطاعم التي تتشارك دلوًا لا يجمعها شيء. ويتركب الاثنان جيدًا: جزّئ إلى N دلوًا، ثم تعلّم تضمينًا لكل دلو. وعلى عكس [تقاطع الميزات](../تقاطع-الميزات/)، لا تنشئ التجزئة معلومات جديدة؛ بل تضغط القيم الموجودة. وكثيرًا ما يُجزّأ تقاطع ميزتين فئويتين تحديدًا لأن تعدده حاصل ضرب تعدديهما.

## البنية

```mermaid
flowchart LR
    A["restaurant_id = 'r-77120'"] --> B["fingerprint hash (FNV-1a, salted)"]
    B --> C["hash mod N (N = 50,000)"]
    C --> D[bucket 31,904]
    D --> E[One-hot, sparse input, or embedding lookup]
    E --> F[Model]
    G["new restaurant 'r-190455' (unseen)"] --> B
```

تتبع كل قيمة، مرئية أو غير مرئية، المسار نفسه: جزّئ، واختزل بباقي القسمة على N، واستخدم الدلو. ويشغّل التدريب والتقديم الدالة المتطابقة، فلا ملف مفردات يجب إبقاؤه متزامنًا. ويقع مطعم جديد في دلو ما، وهو ما يعطيه على الأقل السلوك المتوسط للمطاعم التي تتشارك ذلك الدلو، ثم تضم إعادة التدريب لاحقًا طلباته الخاصة.

## مثال

يستخدم المجزّئ FNV-1a بـ32 بت على بايتات UTF-8. وFNV-1a بسيط بما يكفي لإعادة تنفيذه بشكل متطابق في خط أنابيب التدريب بـPython وكود التقديم بـTypeScript، وهي الخاصية الأهم هنا. ويتيح لك الملح تغيير إسناد الدلاء لإصدار نموذج جديد دون تغيير الكود.

```typescript
const utf8 = new TextEncoder();

/** 32-bit FNV-1a over UTF-8 bytes. Deterministic across runtimes and releases. */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (const byte of utf8.encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface HashedFeatureSpec {
  name: string;
  numBuckets: number;
  salt: string; // bump with the model version to reshuffle collisions
}

export class HashedFeature {
  constructor(readonly spec: HashedFeatureSpec) {
    if (!Number.isInteger(spec.numBuckets) || spec.numBuckets < 2) {
      throw new Error(`${spec.name}: numBuckets must be an integer >= 2`);
    }
  }

  bucket(value: string): number {
    const canonical = value.trim().toLowerCase();
    return fnv1a32(`${this.spec.salt}:${canonical}`) % this.spec.numBuckets;
  }

  /** Sparse bag of hashed tokens with a sign hash, so collisions cancel in expectation. */
  bag(tokens: readonly string[]): Map<number, number> {
    const out = new Map<number, number>();
    for (const token of tokens) {
      const index = this.bucket(token);
      const sign = fnv1a32(`sign:${this.spec.salt}:${token}`) & 1 ? 1 : -1;
      out.set(index, (out.get(index) ?? 0) + sign);
    }
    return out;
  }
}

/** Probability that a given value shares its bucket with at least one other of n values. */
export function collisionProbability(distinctValues: number, numBuckets: number): number {
  return 1 - Math.pow(1 - 1 / numBuckets, distinctValues - 1);
}
```

وهنا تُستخدم الميزات في دالة تقديم لزمن التوصيل. وتُصدّر المواصفات نفسها إلى خط أنابيب التدريب من إعداد مشترك واحد، ويسجّل إصدار النموذج المواصفات التي دُرّب بها.

```typescript
interface DeliveryRequest {
  restaurantId: string;
  dropoffPostalCode: string;
  orderItems: string[];
  distanceKm: number;
}

interface ModelInput {
  restaurantBucket: number;
  postalBucket: number;
  itemTokens: Map<number, number>;
  distanceKm: number;
}

declare const deliveryModel: { version: string; predictMinutes(input: ModelInput): Promise<number> };

export const FEATURE_SPECS = {
  restaurant: { name: "restaurant_id", numBuckets: 50_000, salt: "delivery-v12" },
  postal: { name: "dropoff_postal_code", numBuckets: 5_000, salt: "delivery-v12" },
  items: { name: "order_item_tokens", numBuckets: 2 ** 16, salt: "delivery-v12" },
} as const satisfies Record<string, HashedFeatureSpec>;

const restaurant = new HashedFeature(FEATURE_SPECS.restaurant);
const postal = new HashedFeature(FEATURE_SPECS.postal);
const items = new HashedFeature(FEATURE_SPECS.items);

export async function predictDeliveryMinutes(req: DeliveryRequest): Promise<number> {
  return deliveryModel.predictMinutes({
    restaurantBucket: restaurant.bucket(req.restaurantId),
    postalBucket: postal.bucket(req.dropoffPostalCode),
    itemTokens: items.bag(req.orderItems.flatMap((item) => item.toLowerCase().split(/\s+/))),
    distanceKm: req.distanceKm,
  });
}

// Sizing check during design: 180,000 restaurants into 50,000 buckets.
console.log(collisionProbability(180_000, 50_000).toFixed(3)); // about 0.973
```

السطر الأخير فحص مفيد يعيد إلى الواقع. فمع 180,000 مطعم و50,000 دلو، يتشارك كل مطعم تقريبًا دلوه مع آخرين، بمتوسط نحو 3.6 مطاعم لكل دلو. وقد يظل ذلك ناجحًا، لأن النموذج يرى أيضًا المسافة، والرمز البريدي، والأصناف، ولأن المطاعم المزدحمة تهيمن على دلائها. لكنها مقايضة متعمدة، وينبغي أن تكون الأرقام في مراجعة التصميم. وإن كانت الدقة لكل مطعم أهم، فارفع N، أو أضف ميزة مجمّعة (مثل الوسيط التاريخي لزمن تحضير المطعم من [مخزن الميزات](../مخزن-الميزات/)) تحمل معلومات لكل قيمة لا تستطيع التجزئة حملها.

## متى تستخدمه

- ميزات فئوية عالية التعدد حيث تكون المفردات كبيرة ومكلفة الصيانة (المعرّفات، والرموز البريدية، والروابط، وطرازات الأجهزة).
- مفردات مفتوحة تظهر فيها قيم جديدة بين التدريب والتقديم، وتريد أن تحصل على دلو حقيقي بدلًا من «مجهول» مشترك واحد.
- تقاطعات الميزات التي ينفجر تعددها المركب، مثل مطار المغادرة مع مطار الوصول.
- ميزات النصوص في النماذج الخطية، باستخدام حيلة التجزئة لمدخلات حقيبة الكلمات أو n-gram دون قاموس.
- مواقف يكون فيها شحن ملف مفردات ومزامنته مع كل نموذج خطرًا تشغيليًا.

## متى لا تستخدمه

- ميزات منخفضة التعدد (طريقة الدفع، ويوم الأسبوع). فالمفردات دقيقة، وصغيرة، وقابلة للتفسير.
- حين تحتاج إلى شرح التنبؤات أو تدقيقها لكل قيمة فئة، لأن الدلو يخلط قيمًا غير مترابطة.
- حين تهم القيم النادرة المنفردة كثيرًا وستخفيها التصادمات، مثل إشارات احتيال مرتبطة بتاجر بعينه. استخدم مفردات مع تضمين، أو أضف ميزات مجمّعة لكل كيان.
- حين يكون للفئات تشابه ذو معنى تريد أن يستغله النموذج. استخدم [التضمينات](../التضمينات/)، ربما فوق دلاء مجزّأة.
- حين يكون توزيع القيم منحرفًا بشدة ولديك دلاء قليلة جدًا: فبضع قيم ثقيلة ستغرق الدلاء التي تقع فيها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| حجم مدخل محدود بغض النظر عن التعدد | تدمج التصادمات قيمًا غير مترابطة وتفقد المعلومات |
| تُربط القيم غير المرئية بدلو حقيقي وقت التقديم | الدلاء غير قابلة للتفسير؛ ولا تستطيع عكس تجزئة |
| لا مفردات لبنائها، أو شحنها، أو إبقائها متزامنة | تهيمن القيم الشائعة على دلائها وتحرف النادرة |
| الدالة نفسها في التدريب والتقديم، سهلة النقل | عدد الدلاء معامل فائق آخر للضبط |
| تعمل بشكل طبيعي مع تقاطعات الميزات والنصوص | تغيير التجزئة، أو الملح، أو N يُبطل النموذج المدرّب |

التوتر المحوري بين الإيجاز والأمانة. دلاء أقل تقلّص النموذج وتساعد القيم النادرة على استعارة القوة من رفيقات دلوها، لكنها أيضًا تخلط إشارات ينبغي أن تبقى منفصلة. ودلاء أكثر تحفظ التفاصيل لكنها تعيد مشكلات التناثر والحجم التي بدأت بها. عامل N معاملًا فائقًا، وقِس جودة النموذج عند بضع قيم، واحسب معدل التصادم المتوقع حتى يكون الاختيار صريحًا. ويلاحظ Lakshmanan وزملاؤه أن التجزئة تنجح أكثر حين تُجمع مع ميزات تحمل معلومات لكل قيمة، مثل المجمّعات، لا تمثيلًا وحيدًا لكيان مهم.

## ملاحظات التنفيذ

- **استخدم تجزئة بصمة مستقرة.** التجزئات الافتراضية للغات (مثل `hash` المدمجة في Python للسلاسل، وهي عشوائية لكل عملية) تعطي نتائج مختلفة عبر التشغيلات. استخدم خوارزمية موثقة واختبرها بمتجهات ثابتة في كل لغة.
- **وحّد الشكل قبل التجزئة.** يجب أن يحدث القص وتحويل الحروف إلى صغيرة بشكل متطابق في التدريب والتقديم، وإلا وقع «R-77120» و«r-77120» في دلوين مختلفين.
- **أعطِ المواصفة إصدارًا.** خزّن numBuckets، والملح، وخوارزمية التجزئة مع النموذج، عبر [إصدارات النماذج](../إصدارات-النماذج/). فعدم التطابق ينتج تنبؤات خاطئة، لا أخطاء.
- **أبقها في رسم النموذج حين تستطيع.** توفر أطر عمل مثل TensorFlow طبقات معالجة مسبقة للتجزئة تعمل داخل النموذج المصدّر، وهو نمط [التحويل (ML)](../التحويل-ml/) ويزيل خطر تعدد اللغات.
- **التجزئات التشفيرية غير ضرورية.** تحتاج السرعة والتوزيع الجيد، لا مقاومة الهجمات. وإن استطاع المستخدمون اختيار القيم بحرية والاستفادة من التصادمات، فملّح ودوّر.
- **أضف ميزات مجمّعة.** العدّ أو المعدلات التاريخية لكل قيمة خام تعيد الإشارة لكل كيان التي تمحوها التصادمات.
- **انتبه لانحياز باقي القسمة.** مع تجزئات 32 بت وأعداد دلاء أقل بكثير من 2^32، يكون انحياز باقي القسمة مهملًا؛ ومع N كبير جدًا، استخدم تجزئة 64 بت.
- **اختبر التصادمات صراحة.** سجّل الدلاء الأكثر ازدحامًا على بيانات حقيقية وتحقق من أن لا دلو واحدًا يخلط قيمًا بوسوم مختلفة جدًا.

## استخدامات معروفة

- روّجت Vowpal Wabbit لحيلة التجزئة للتعلم المتصل واسع النطاق على النصوص والميزات المتناثرة.
- توفر scikit-learn `FeatureHasher` و`HashingVectorizer` للميزات المتناثرة المجزّأة.
- توفر TensorFlow طبقة المعالجة المسبقة `tf.keras.layers.Hashing`، ويوضح Lakshmanan وزملاؤه النمط بتجزئة farm fingerprint في BigQuery.
- توفر Apache Spark MLlib المحوّلين `HashingTF` و`FeatureHasher`.

## أنماط ذات صلة

- [التضمينات](../التضمينات/): تتعلم التشابه بين القيم؛ وكثيرًا ما تُطبّق على الدلاء المجزّأة لجمع الحجم المحدود مع البنية المتعلَّمة.
- [تقاطع الميزات](../تقاطع-الميزات/): ينشئ تركيبات عالية التعدد تُجزّأ عادةً.
- [التحويل (ML)](../التحويل-ml/): يضع التجزئة داخل النموذج فلا يستطيع التدريب والتقديم الافتراق.
- [مخزن الميزات](../مخزن-الميزات/): يوفر مجمّعات لكل كيان تعوّض التصادمات.
- [دالة الخدمة عديمة الحالة](../دالة-الخدمة-عديمة-الحالة/): حيث تعمل التجزئة وقت التنبؤ حين لا تكون في رسم النموذج.
- [إصدارات النماذج](../إصدارات-النماذج/): تربط عدد الدلاء، والملح، وخوارزمية التجزئة بنموذج محدد.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020، الفصل 2، «Data Representation Design Patterns». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Kilian Weinberger وAnirban Dasgupta وJohn Langford وAlex Smola وJosh Attenberg، «Feature Hashing for Large Scale Multitask Learning»، Proceedings of the 26th International Conference on Machine Learning (ICML)، 2009. <https://arxiv.org/abs/0902.2206>
- Qinfeng Shi وJames Petterson وGideon Dror وJohn Langford وAlex Smola وS. V. N. Vishwanathan، «Hash Kernels for Structured Data»، Journal of Machine Learning Research، 2009.
- توثيق scikit-learn، «FeatureHasher». <https://scikit-learn.org/stable/modules/generated/sklearn.feature_extraction.FeatureHasher.html>
- توثيق TensorFlow، «tf.keras.layers.Hashing». <https://www.tensorflow.org/api_docs/python/tf/keras/layers/Hashing>
- Wikipedia، «Feature hashing». <https://en.wikipedia.org/wiki/Feature_hashing>
- Wikipedia، «Fowler-Noll-Vo hash function». <https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function>
