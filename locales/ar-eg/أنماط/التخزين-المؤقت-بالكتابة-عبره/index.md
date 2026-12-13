---
title: التخزين المؤقت بالكتابة عبره
slug: التخزين-المؤقت-بالكتابة-عبره
category: data
kind: pattern
summary: تذهب كل كتابة إلى نظام السجل وإلى الذاكرة المؤقتة في العملية التزامنية نفسها، فلا تحمل الذاكرة المؤقتة أبدًا بيانات أقدم من آخر كتابة ناجحة.
aliases:
  - التخزين المؤقت بالكتابة عبره
  - الكتابة عبر الذاكرة المؤقتة
  - Write-Through Cache
  - Write-through caching
tags:
  - caching
  - consistency
  - data-access
  - performance
related:
  - التخزين-المؤقت-بالقراءة-عبره
  - التخزين-المؤقت-بالكتابة-المؤجلة
  - التخزين-المؤقت-الجانبي
  - التحكم-المتفائل-في-التزامن
  - العرض-المجسّد
  - التقاط-تغيّر-البيانات
---
# التخزين المؤقت بالكتابة عبره

## ملخص

في الذاكرة المؤقتة بالكتابة عبرها، لا تنتهي الكتابة حتى يحمل نظام السجل والذاكرة المؤقتة كلاهما القيمة الجديدة. ينتظر المستدعي كتابة قاعدة البيانات، ثم تُحدّث الذاكرة المؤقتة بما خُزّن فعلًا، وعندها فقط تعود الكتابة. وتجد القراءات اللاحقة بيانات حديثة في الذاكرة المؤقتة، بثمن كتابات أبطأ وذاكرة مؤقتة تمتلئ ببيانات قد لا تُقرأ أبدًا.

## أسماء أخرى

التخزين المؤقت بالكتابة عبره (write-through caching). وفي العتاد، يسمّي المصطلح نفسه سياسة تمرر فيها [ذاكرة المعالج المؤقتة](https://en.wikipedia.org/wiki/CPU_cache) كل تخزين إلى الذاكرة الرئيسية فورًا، مقابل الذاكرة المؤقتة بالكتابة الراجعة (write-back).

## الغرض

إبقاء ذاكرة مؤقتة متسقة مع مخزنها الخلفي عند كل كتابة، حتى يستطيع القراء الوثوق بالقيم المخزنة مؤقتًا بلا مدد صلاحية قصيرة أو آلية إبطال منفصلة، بينما يبقى نظام السجل النسخة المتينة.

## المشكلة

خذ خدمة دفع تقرأ ملف العميل (عنوان الشحن، وفئة الولاء، ورمز طريقة الدفع المحفوظة) عند كل عرض للسلة وكل خطوة دفع. تُخزّن الملفات مؤقتًا بـ[التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/) ومدة صلاحية 10 دقائق لإبقاء قاعدة البيانات هادئة.

ينتقل عميل إلى منزل جديد. يحدّث عنوان شحنه في صفحة الحساب، ثم يعود فورًا إلى سلته ويدفع. تقرأ خدمة الدفع الملف من الذاكرة المؤقتة، فلا تزال ترى العنوان القديم، وتشحن الطلب إلى شقته السابقة. ويتلقى الدعم تذكرة، ويقصّر الفريق مدة الصلاحية إلى 30 ثانية. فيتضاعف حِمل قاعدة البيانات ثلاث مرات، ولا تزال العلة تحدث، لكن بتكرار أقل.

ثم يجرب الفريق «احذف مُدخل الذاكرة المؤقتة بعد تحديث قاعدة البيانات». ينجح ذلك غالبًا، حتى يظهر سباق: يخفق قارئ، ويحمّل الصف القديم، ويتأخر بتوقف جمع المهملات، ويحدّث الكاتب قاعدة البيانات ويحذف المفتاح، ثم يكتب القارئ المتأخر الصف القديم عائدًا إلى الذاكرة المؤقتة. فيُخزّن العنوان المتقادم مؤقتًا الآن لعشر دقائق أخرى.

ما يريده الفريق بسيط القول: بعد أن تنجح كتابة، ينبغي أن تحتوي الذاكرة المؤقتة القيمة الجديدة. وهذا ما تعد به الكتابة عبرها.

## السياق والقوى المؤثرة

- **يقرأ المستخدمون كتاباتهم الخاصة.** بعد أن يغيّر أحدهم شيئًا، يجب أن تُظهر الشاشة التالية التغيير.
- **تهيمن القراءات، لكن الكتابات مهمة.** توجد الذاكرة المؤقتة لامتصاص القراءات، ولا تزال البيانات تتغير بما يكفي لأن يكون التقادم مرئيًا.
- **يجب أن يبقى نظام السجل موثوقًا ومتينًا.** فقدان كتابة لأن الذاكرة المؤقتة وحدها كانت تحملها غير مقبول هنا.
- **لزمن الكتابة بعض الهامش.** إضافة تحديث ذاكرة مؤقتة إلى كل كتابة، عادةً مللي ثانية أو اثنتان، ميسورة.
- **يوجد كتّاب متزامنون.** قد يتسابق تحديثان للمفتاح نفسه، ويجب ألا ينتهي الأمر بالذاكرة المؤقتة بالأقدم.
- **قد تخفق الذاكرة المؤقتة باستقلال.** يجب ألا يفسد انقطاع الذاكرة المؤقتة البيانات أو يترك بصمت مُدخلات متقادمة لساعات.

## الحل

مرر كل كتابة للبيانات المخزنة مؤقتًا عبر مكوّن واحد يكتب إلى نظام السجل أولًا ثم يحدّث الذاكرة المؤقتة بالنتيجة المخزنة، تزامنيًا، قبل الإبلاغ عن النجاح.

المشاركون:

- **العميل**: الشيفرة التي تكتب البيانات وتقرؤها.
- **الذاكرة المؤقتة بالكتابة عبرها** (أو مستودع يغلّف واحدة): المسار الوحيد للكتابات. تستدعي المخزن، ثم تحدّث الذاكرة المؤقتة.
- **نظام السجل**: قاعدة البيانات التي تلتزم بالكتابة وتعيّن إصدارًا أو طابعًا زمنيًا.
- **مخزن الذاكرة المؤقتة**: الذاكرة المؤقتة في الذاكرة أو البعيدة التي تحمل المُدخلات بالمفتاح.

تجعل بضع قواعد النمط آمنًا عمليًا:

1. **اكتب المخزن أولًا.** إن أخفقت كتابة قاعدة البيانات، تبقى الذاكرة المؤقتة دون مساس ويرى المستدعي الخطأ. والكتابة إلى الذاكرة المؤقتة أولًا ستدع القراء يرون بيانات لم تُلتزم أبدًا.
2. **خزّن مؤقتًا ما أرجعه المخزن.** استخدم السجل المحفوظ، بما فيه الحقول التي يعيّنها الخادم مثل رقم الإصدار و`updatedAt`، لا حمولة الطلب.
3. **لا تدع إصدارًا أقدم يكتب فوق أحدث أبدًا.** قد يلتزم كاتبان بترتيب ويصلان إلى الذاكرة المؤقتة بالآخر. ويمنع فحص الإصدار على تحديث الذاكرة المؤقتة ذلك.
4. **إن أخفق تحديث الذاكرة المؤقتة، فاحذف المفتاح.** المُدخل المفقود يكلّف تحميلًا واحدًا؛ والمُدخل المتقادم يكلّف جوابًا خاطئًا.

تعالج الكتابة عبرها جانب الكتابة فقط. ولا تزال القراءات تحتاج سياسة للإخفاقات، ولهذا تُقرن دائمًا تقريبًا بـ[التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/) أو قراءات التخزين المؤقت الجانبي. قارنها بـ[التخزين المؤقت بالكتابة المؤجلة](../التخزين-المؤقت-بالكتابة-المؤجلة/)، الذي يقرّ بالكتابة حالما تحملها الذاكرة المؤقتة ويحدّث المخزن لاحقًا: كتابات أسرع، ومتانة أضعف. وتحافظ الكتابة عبرها على المتانة وتدفع زمنًا.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant WT as Write-through cache
    participant DB as System of record
    participant K as Cache store
    C->>WT: save(profile change)
    WT->>DB: UPDATE ... RETURNING version
    DB-->>WT: stored record (version 8)
    WT->>K: set if newer (version 8)
    K-->>WT: ok
    WT-->>C: stored record
    C->>WT: get(customerId)
    WT->>K: get
    K-->>WT: version 8
    WT-->>C: fresh profile
```

يرى العميل عملية واحدة. وداخليًا تلتزم قاعدة البيانات أولًا وتعيد السجل المخزن بإصداره الجديد. ويستخدم تحديث الذاكرة المؤقتة ذلك السجل ويرفض استبدال إصدار أحدث. والقراءة بعد الكتابة مباشرة إصابة ذاكرة مؤقتة بالبيانات الجديدة.

## مثال

تتضمن واجهة مخزن الذاكرة المؤقتة إسنادًا شرطيًا. لذاكرة مؤقتة داخل العملية هو مقارنة بسيطة؛ ولذاكرة مؤقتة بعيدة مثل Redis ستنفذه ذريًا، مثلًا بسكربت صغير على الخادم يقارن الإصدارات قبل الكتابة.

```typescript
export interface Versioned {
  version: number;
}

export interface CacheStore<V extends Versioned> {
  get(key: string): Promise<V | undefined>;
  setIfNewer(key: string, value: V, ttlMs: number): Promise<boolean>;
  delete(key: string): Promise<void>;
}

export class InMemoryCacheStore<V extends Versioned> implements CacheStore<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async get(key: string): Promise<V | undefined> {
    const entry = this.entries.get(key);
    if (!entry || entry.expiresAt <= this.now()) return undefined;
    return entry.value;
  }

  async setIfNewer(key: string, value: V, ttlMs: number): Promise<boolean> {
    const current = await this.get(key);
    if (current && current.version >= value.version) return false;
    this.entries.set(key, { value, expiresAt: this.now() + ttlMs });
    return true;
  }

  async delete(key: string): Promise<void> {
    this.entries.delete(key);
  }
}
```

المستودع المسار الوحيد لكتابة ملفات العملاء. يكتب قاعدة البيانات، ثم الذاكرة المؤقتة، وينحدر إلى «احذف» إن أساءت الذاكرة المؤقتة التصرف.

```typescript
export interface CustomerProfile extends Versioned {
  customerId: string;
  shippingAddress: { line1: string; city: string; postalCode: string; country: string };
  loyaltyTier: "standard" | "silver" | "gold";
  updatedAt: string;
}

export type ProfileChange = Partial<Pick<CustomerProfile, "shippingAddress" | "loyaltyTier">>;

export interface ProfileTable {
  find(customerId: string): Promise<CustomerProfile | undefined>;
  // Applies the change with optimistic locking and returns the stored row.
  update(customerId: string, change: ProfileChange, expectedVersion: number): Promise<CustomerProfile>;
}

export class CustomerProfileRepository {
  private readonly ttlMs = 30 * 60_000;

  constructor(
    private readonly table: ProfileTable,
    private readonly cache: CacheStore<CustomerProfile>,
    private readonly onCacheError: (error: unknown) => void = console.warn,
  ) {}

  private key(customerId: string): string {
    return `customer-profile:v1:${customerId}`;
  }

  async get(customerId: string): Promise<CustomerProfile | undefined> {
    const key = this.key(customerId);
    const cached = await this.cache.get(key).catch(() => undefined);
    if (cached) return cached;
    const row = await this.table.find(customerId);
    if (row) await this.cache.setIfNewer(key, row, this.ttlMs).catch(this.onCacheError);
    return row;
  }

  async update(customerId: string, change: ProfileChange, expectedVersion: number): Promise<CustomerProfile> {
    const stored = await this.table.update(customerId, change, expectedVersion); // system of record first
    const key = this.key(customerId);
    try {
      await this.cache.setIfNewer(key, stored, this.ttlMs);
    } catch (error) {
      this.onCacheError(error);
      await this.cache.delete(key).catch(this.onCacheError); // a miss is better than a stale hit
    }
    return stored;
  }
}

// Usage in the account page handler and in checkout:
export async function changeAddress(
  profiles: CustomerProfileRepository,
  customerId: string,
  address: CustomerProfile["shippingAddress"],
  expectedVersion: number,
) {
  const saved = await profiles.update(customerId, { shippingAddress: address }, expectedVersion);
  return { version: saved.version, address: saved.shippingAddress };
}

export async function shippingAddressForCheckout(profiles: CustomerProfileRepository, customerId: string) {
  const profile = await profiles.get(customerId);
  if (!profile) throw new Error(`No profile for customer ${customerId}`);
  return profile.shippingAddress; // fresh, because every update wrote through
}
```

الوسيط `expectedVersion` هو [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/) في جانب قاعدة البيانات؛ والإصدار الذي ينتجه هو ما يتيح لـ`setIfNewer` ترتيب تحديثات الذاكرة المؤقتة بشكل صحيح. ويستخدم مسار القراءة أيضًا `setIfNewer`، ما يغلق السباق من بيان المشكلة: لا يستطيع قارئ متأخر يحمل الإصدار 7 الكتابة فوق الإصدار 8 الذي خزّنه الكاتب مؤقتًا للتو.

## متى تستخدمه

- حين يتوقع المستخدمون رؤية تغييراتهم فورًا، وتريد الاستمرار في تقديم تلك القراءات من الذاكرة المؤقتة.
- حين تكون الكتابات أقل تكرارًا بكثير من القراءات، فيكون العمل الإضافي لكل كتابة كلفة صغيرة إجمالًا.
- حين تمر كل الكتابات إلى البيانات المخزنة مؤقتًا عبر شيفرة تتحكم فيها، فتستطيع ضمان مرورها عبر الذاكرة المؤقتة.
- حين يكون للبيانات إصدار طبيعي، أو رقم تسلسل، أو طابع تحديث زمني تستطيع استخدامه لترتيب تحديثات الذاكرة المؤقتة.
- حين تحتاج أن يبقى نظام السجل النسخة المتينة الموثوقة في كل الأوقات.

## متى لا تستخدمه

- حين يكون زمن الكتابة حرجًا وتهم كل مللي ثانية في مسار الكتابة. فكّر في [التخزين المؤقت بالكتابة المؤجلة](../التخزين-المؤقت-بالكتابة-المؤجلة/) إن استطعت تحمل خطر المتانة.
- حين تُكتب البيانات أكثر بكثير مما تُقرأ، مثل السجلات، أو المقاييس، أو مسارات التدقيق. فستملأ الذاكرة المؤقتة بمُدخلات لا يقرؤها أحد.
- حين تكتب أنظمة أخرى إلى الجداول نفسها مباشرة (مهام دفعية، وSQL إداري، وخدمة أخرى). فتتجاوز كتاباتها الذاكرة المؤقتة؛ استخدم [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) لتحديثها أو إبطالها بدلًا من ذلك.
- حين تكون القيمة المخزنة مؤقتًا عرضًا مشتقًا على صفوف كثيرة، فستحتاج كتابة واحدة إعادة حساب مُدخلات كثيرة. فـ[العرض المجسّد](../العرض-المجسّد/) أنسب.
- حين تعطي مدة صلاحية قصيرة على قراءات التخزين المؤقت الجانبي حداثة مقبولة أصلًا. فالأبسط يفوز.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ترى القراءات بعد الكتابات القيمة الجديدة، بلا انتظار مدة صلاحية | تدفع كل كتابة ثمن تحديث الذاكرة المؤقتة إضافةً إلى كتابة قاعدة البيانات |
| يبقى نظام السجل متينًا وموثوقًا | تمتلئ الذاكرة المؤقتة ببيانات مكتوبة قد لا تُقرأ أبدًا (تضخيم الكتابة) |
| إخفاقات أقل بعد التحديثات، لأن الذاكرة المؤقتة تُنعش لا تُفرّغ | لا يغطي إلا الكتابات التي تمر عبر الذاكرة المؤقتة؛ وتترك الكتابات من خارج النطاق مُدخلات متقادمة |
| نموذج ذهني بسيط: تعكس الذاكرة المؤقتة آخر كتابة ناجحة | الكتابتان غير ذريتين: قد يترك انهيار بين الخطوتين القيمة القديمة مخزنة مؤقتًا حتى مدة الصلاحية |
| يقترن طبيعيًا بالقراءة عبرها لطبقة تخزين مؤقت كاملة | يحتاج الكتّاب المتزامنون إصدارات لإبقاء ترتيب الذاكرة المؤقتة صحيحًا |

التوتر المحوري بين الحداثة وكلفة إبقاء نسختين متوافقتين بلا معاملة مشتركة. تقترب الكتابة عبرها من «الذاكرة المؤقتة تطابق قاعدة البيانات دائمًا»، لكن الكتابتين لا تزالان عمليتين منفصلتين، فيترك انهيار أو إخفاق شبكة بينهما نافذة. أبقِ مدة صلاحية شبكة أمان، واحذف عند أخطاء الذاكرة المؤقتة، ورتّب التحديثات بالإصدار، وللبيانات المكتوبة خارج خدمتك، أضف التقاط تغيّر البيانات بدلًا من الوثوق بتذكّر كل كاتب للذاكرة المؤقتة.

## ملاحظات التنفيذ

- **الترتيب مهم: قاعدة البيانات، ثم الذاكرة المؤقتة.** تحديث الذاكرة المؤقتة أولًا يكشف بيانات غير ملتزمة، ويترك الالتزام الفاشل كذبة في الذاكرة المؤقتة.
- **أبقِ مدة صلاحية على أي حال.** تقلل الكتابة عبرها التقادم لكنها لا تزيله. وتحد مدة الصلاحية الضرر من تحديث فائت.
- **استخدم إسنادات شرطية ذرية في الذاكرات المؤقتة البعيدة.** القراءة والمقارنة والكتابة من العميل متسابقة عبر العمليات. أجرِ المقارنة داخل خادم الذاكرة المؤقتة.
- **وازن بين «التحديث» و«الإبطال».** حذف المفتاح عند الكتابة (الكتابة مع الإبطال) أبسط ويتجنب تخزين بيانات لا تُقرأ أبدًا، بكلفة إخفاق في القراءة التالية. وتحدّث الكتابة عبرها في المكان. تبدأ فرق كثيرة بالإبطال وتنتقل إلى الكتابة عبرها للمفاتيح الساخنة.
- **قرر هل تخزّن مؤقتًا عند كل كتابة أم للمفاتيح الساخنة فقط.** لمجموعات البيانات الكبيرة، لا تحدّث إلا المُدخلات المخزنة مؤقتًا أصلًا، لتجنب تضخيم الكتابة.
- **اختبر مسارات الإخفاق.** حاكِ مهلة ذاكرة مؤقتة بعد التزام ناجح وافحص أن المفتاح ينتهي محذوفًا، لا متقادمًا.

## استخدامات معروفة

- يصف Amazon DynamoDB Accelerator (DAX) نفسه ذاكرةً مؤقتة بالكتابة عبرها: تذهب الكتابات إلى DynamoDB تزامنيًا، وتُحدّث ذاكرة العناصر المؤقتة بعد ذلك.
- يصف توثيق Amazon ElastiCache الكتابة عبرها بوصفها إحدى استراتيجيتي التخزين المؤقت الرئيسيتين، إلى جانب التحميل الكسول.
- تدعم تنفيذات JCache (JSR 107) مثل Ehcache الكتابة عبرها عبر `CacheWriter` أو `CacheLoaderWriter` مهيأ.
- تعمل `MapStore` في Hazelcast بوضع الكتابة عبرها حين يكون تأخير كتابتها صفرًا.
- توفر ذاكرات المعالج المؤقتة في تصاميم معالجات كثيرة الكتابة عبرها بديلًا عن الكتابة الراجعة لبعض مناطق الذاكرة.

## أنماط ذات صلة

- [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/): الشريك المعتاد في جانب القراءة؛ ويشكّلان معًا طبقة تخزين مؤقت كاملة.
- [التخزين المؤقت بالكتابة المؤجلة](../التخزين-المؤقت-بالكتابة-المؤجلة/): يقرّ بالكتابات من الذاكرة المؤقتة ويحفظ لاحقًا؛ أسرع، بخطر متانة تتجنبه الكتابة عبرها.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): يدير التطبيق الذاكرة المؤقتة مباشرة، عادةً بالإبطال عند الكتابة بدلًا من الكتابة عبرها.
- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): يوفر أرقام الإصدارات التي تبقي تحديثات الذاكرة المؤقتة المتزامنة مرتبة.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): يحدّث الذاكرات المؤقتة أو يبطلها من سجل قاعدة البيانات، ملتقطًا الكتابات التي تتجاوز التطبيق.
- [العرض المجسّد](../العرض-المجسّد/): لنماذج القراءة المشتقة التي لا تستطيع كتابة واحدة إنعاشها برخص.

## المراجع وقراءات إضافية

- Amazon Web Services، «Caching strategies for Memcached»، Amazon ElastiCache User Guide. يقارن التحميل الكسول والكتابة عبرها. <https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Amazon Web Services، «Caching Best Practices». <https://aws.amazon.com/caching/best-practices/>
- Amazon Web Services، «DAX and DynamoDB consistency models»، Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html>
- Microsoft، «Caching guidance»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- توثيق Ehcache 3.10، «Cache Loaders and Writers». <https://www.ehcache.org/documentation/3.10/writers.html>
- توثيق Hazelcast، «Working with External Data» (MapStore). <https://docs.hazelcast.com/hazelcast/latest/mapstore/working-with-external-data>
- John L. Hennessy وDavid A. Patterson، *Computer Architecture: A Quantitative Approach*، Morgan Kaufmann. المعالجة القياسية لسياستي الكتابة عبرها والكتابة الراجعة في الذاكرات المؤقتة العتادية.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. <https://dataintensive.net/>
- ويكيبيديا، «Cache (computing)»، قسم سياسات الكتابة. <https://en.wikipedia.org/wiki/Cache_(computing)>
