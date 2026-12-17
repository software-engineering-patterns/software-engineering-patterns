---
title: التجزئة المتسقة
slug: التجزئة-المتسقة
category: distributed-systems
kind: pattern
summary: اربط المفاتيح والخوادم على حلقة التجزئة نفسها حتى لا تنقل إضافة خادم أو إزالته إلا المفاتيح المجاورة له بدلًا من إعادة خلط كل شيء تقريبًا.
aliases:
  - التجزئة المتسقة
  - حلقة التجزئة
  - التجزئة الحلقية
  - Consistent Hashing
  - Hash Ring
  - Ring Hashing
tags:
  - distributed-systems
  - partitioning
  - sharding
  - caching
  - load-balancing
related:
  - الأقسام-الثابتة
  - أقسام-نطاقات-المفاتيح
  - النسخ-المتماثل-دون-قائد
  - نشر-الشائعات
  - التجزئة-المخلوطة
  - التخزين-المؤقت-بالقراءة-عبره
  - تعدد-المستأجرين
---
# التجزئة المتسقة

## ملخص

تضع التجزئة المتسقة الخوادم والمفاتيح كليهما في مواضع على فضاء تجزئة دائري، وتعيّن كل مفتاح لأول خادم يُعثر عليه بالسير مع عقارب الساعة من موضع المفتاح. وحين ينضم خادم أو يغادر، لا تغيّر مالكيها إلا المفاتيح في القوس المجاور له، نحو 1/N منها، بينما يبقى كل مفتاح آخر في مكانه. وتُنعّم العقد الافتراضية، حيث يأخذ كل خادم مواضع كثيرة على الحلقة، الحمل.

## أسماء أخرى

حلقة التجزئة (Hash Ring)، والتجزئة الحلقية (Ring Hashing). وتحل تجزئة الموعد (أعلى وزن عشوائي) والتجزئة المتسقة بالقفز المشكلة نفسها بآليات مختلفة وكثيرًا ما تُجمع تحت الاسم نفسه.

## الغرض

توزيع المفاتيح عبر مجموعة متغيرة من الخوادم بحيث يتوازن الحمل وتنقل تغييرات العضوية أقل ما يمكن من المفاتيح، بلا جدول بحث مركزي يجب أن يستشيره كل عميل.

## المشكلة

افترض أن خدمة جلساتك تخزّن سلال التسوق مؤقتًا عبر ثمانية خوادم ذاكرة مؤقتة. تختار مكتبة العميل خادمًا بـ`hash(cartId) % 8`. وهي سريعة، وبسيطة، ومتوازنة.

ثم تأتي الجمعة السوداء فتضيف خادمًا تاسعًا. والآن الصيغة `hash(cartId) % 9`، ولكل مفتاح تقريبًا تتغير الإجابة: نحو ثمانية من كل تسعة مفاتيح تنتقل. فيخفق كل بحث في الذاكرة المؤقتة دفعة واحدة، ويسقط كل إخفاق إلى قاعدة البيانات، وقاعدة البيانات، المثقلة أصلًا بحمل العطلات، تنهار. ويحدث الشيء نفسه بالعكس حين ينهار خادم ذاكرة مؤقتة واحد: يتقلص المقسوم عليه ويُعاد ربط كل مفتاح تقريبًا، فيُفرغ إخفاق واحد الذاكرة المؤقتة كلها.

المشكلة أن التجزئة بباقي القسمة تجعل موضع كل مفتاح معتمدًا على العدد الكلي للخوادم. تحتاج قاعدة توضيع لا يعتمد فيها خادم المفتاح إلا على ذلك المفتاح وجيرانه على فضاء ثابت ما، حتى تبقى التغييرات محلية.

## السياق والقوى المؤثرة

- **تغييرات العضوية روتينية.** تُضاف الخوادم للسعة، وتُزال للصيانة، وتُفقد بالإخفاق، كثيرًا عدة مرات يوميًا.
- **نقل البيانات مكلف.** كل مفتاح منقول إخفاق ذاكرة مؤقتة، أو نسخ عبر الشبكة، أو تدفق إعادة موازنة ينافس الحركة الحية.
- **ينبغي أن يكون الحمل متساويًا.** المخطط الذي يترك خادمًا بضعف مفاتيح آخر يهدر السعة وينشئ نقاطًا ساخنة.
- **يريد العملاء التوجيه بلا سؤال.** خدمة بحث مع كل طلب تضيف تأخيرًا وتبعية.
- **تختلف الخوادم في الحجم.** قد تملك آلة جديدة ضعف ذاكرة آلة قديمة وينبغي أن تملك حصة أكبر تناسبيًا.
- **يحتاج النسخ خوادم متمايزة.** تخزين ثلاث نسخ لا جدوى منه إن هبطت اثنتان على الآلة نفسها.

## الحل

اختر [دالة تجزئة](https://en.wikipedia.org/wiki/Hash_function) بفضاء مخرجات كبير، مثلًا 32 بت، وعامل ذلك الفضاء كدائرة. جزّئ معرّف كل خادم لوضعه على الدائرة. ولإيجاد مالك مفتاح، جزّئ المفتاح وسِر مع عقارب الساعة حتى تصطدم بخادم.

حين يُضاف خادم، لا يتولى إلا القوس بين موضعه وجاره عكس عقارب الساعة؛ فتنتقل تلك المفاتيح من الجار إلى الخادم الجديد ولا يتغير شيء آخر. وحين يُزال خادم، ينتقل قوسه إلى خلفه مع عقارب الساعة. وفي المتوسط، تغيير خادم واحد من N ينقل نحو 1/N من المفاتيح، وهو الحد الأدنى الممكن.

مع موضع واحد لكل خادم، تتفاوت أطوال الأقواس كثيرًا، فيكون الحمل غير متساوٍ. والإصلاح المعياري **العقد الافتراضية**: جزّئ كل خادم مرات كثيرة (`cache-3#0`، و`cache-3#1`، وهكذا) حتى يملك أقواسًا صغيرة كثيرة مبعثرة حول الحلقة. ومع 100 إلى 200 عقدة افتراضية لكل خادم، يتساوى الحمل، وحين يغادر خادم، تنتشر مفاتيحه عبر خلفاء كثيرين بدلًا من أن تهبط كلها على واحد. ويتبع الترجيح طبيعيًا: أعطِ الخادم الأكبر عقدًا افتراضية أكثر.

المشاركون:

- **الحلقة**: مصفوفة مرتبة من أزواج (الموضع، الخادم)، يُبحث فيها بالبحث الثنائي.
- **دالة التجزئة**: تربط المفاتيح وتسميات العقد الافتراضية كليهما بمواضع؛ ويجب أن تكون مستقرة عبر العمليات واللغات، فلا تستخدم أبدًا التجزئة المدمجة في لغة والعشوائية لكل عملية.
- **مصدر العضوية**: يخبر كل عميل بالخوادم الموجودة، مثلًا التهيئة، أو سجل، أو [نشر الشائعات](../نشر-الشائعات/).
- **قائمة التفضيل**: للنسخ، أول R خادم فعلي متمايز يُعثر عليه بالسير مع عقارب الساعة من المفتاح.

## البنية

```mermaid
flowchart LR
    K1([key cart:981]) -->|hash, walk clockwise| V1[cache-2 vnode 17]
    K2([key cart:442]) -->|hash, walk clockwise| V2[cache-1 vnode 3]
    V1 --> S2[(cache-2)]
    V2 --> S1[(cache-1)]
    subgraph Ring[Sorted ring of virtual node positions]
        V2 --> V3[cache-3 vnode 40] --> V1 --> V4[cache-1 vnode 88] --> V2
    end
```

المواضع على الحلقة مرتبة. تهبط تجزئة المفتاح بين موضعين، والموضع التالي مع عقارب الساعة يسمي عقدته الافتراضية، التي تنتمي إلى خادم فعلي واحد. وإضافة خادم تُدرج عقده الافتراضية في مواضع مبعثرة؛ وكل إدراج يسرق شريحة صغيرة من جار واحد.

## مثال

ينفذ المثال حلقة بعقد افتراضية موزونة، وبحثًا عن الخادم المالك، وقائمة تفضيل للنسخ. ويستخدم وحدة `crypto` المدمجة في Node لتجزئة مستقرة.

```typescript
import { createHash } from "node:crypto";

interface RingEntry { position: number; server: string }

function hash32(value: string): number {
  // First 4 bytes of MD5: stable everywhere and well distributed. Not used for security.
  return createHash("md5").update(value).digest().readUInt32BE(0);
}

export class HashRing {
  private entries: RingEntry[] = [];
  private readonly weights = new Map<string, number>();

  constructor(private readonly vnodesPerWeight = 160) {}

  addServer(server: string, weight = 1): void {
    if (this.weights.has(server)) throw new Error(`${server} already on ring`);
    this.weights.set(server, weight);
    const count = Math.round(weight * this.vnodesPerWeight);
    for (let i = 0; i < count; i++) {
      this.entries.push({ position: hash32(`${server}#${i}`), server });
    }
    this.entries.sort((a, b) => a.position - b.position || a.server.localeCompare(b.server));
  }

  removeServer(server: string): void {
    if (!this.weights.delete(server)) return;
    this.entries = this.entries.filter((e) => e.server !== server);
  }

  serverFor(key: string): string {
    const [first] = this.preferenceList(key, 1);
    if (!first) throw new Error("ring is empty");
    return first;
  }

  // The first `count` distinct physical servers clockwise from the key.
  preferenceList(key: string, count: number): string[] {
    if (this.entries.length === 0) return [];
    const wanted = Math.min(count, this.weights.size);
    const result: string[] = [];
    let index = this.firstAtOrAfter(hash32(key));
    while (result.length < wanted) {
      const { server } = this.entries[index % this.entries.length]!;
      if (!result.includes(server)) result.push(server);
      index++;
    }
    return result;
  }

  private firstAtOrAfter(position: number): number {
    let lo = 0;
    let hi = this.entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.entries[mid]!.position < position) lo = mid + 1;
      else hi = mid;
    }
    return lo === this.entries.length ? 0 : lo; // wrap around the circle
  }
}
```

يستخدم عميل ذاكرة مؤقتة للسلال الحلقة لتوجيه كل طلب، ويخزّن كل سلة على خادمين حتى لا يُضيّعها إخفاق واحد:

```typescript
interface CacheConnection {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

class CartCache {
  constructor(
    private readonly ring: HashRing,
    private readonly connections: ReadonlyMap<string, CacheConnection>,
  ) {}

  async save(cartId: string, cartJson: string): Promise<void> {
    const targets = this.ring.preferenceList(`cart:${cartId}`, 2);
    await Promise.all(targets.map((s) => this.connections.get(s)!.set(`cart:${cartId}`, cartJson, 3_600)));
  }

  async load(cartId: string): Promise<string | undefined> {
    for (const server of this.ring.preferenceList(`cart:${cartId}`, 2)) {
      try {
        const value = await this.connections.get(server)!.get(`cart:${cartId}`);
        if (value !== undefined) return value;
      } catch {
        // fall through to the replica
      }
    }
    return undefined;
  }
}
```

تستطيع التحقق من الوعد المحوري مباشرة. أضف خادمًا تاسعًا وعُدّ كم من 100,000 مفتاح تغيّر مالكيها:

```typescript
const ring = new HashRing();
for (let i = 1; i <= 8; i++) ring.addServer(`cache-${i}`);

const keys = Array.from({ length: 100_000 }, (_, i) => `cart:${i}`);
const before = new Map(keys.map((k) => [k, ring.serverFor(k)]));

ring.addServer("cache-9", 2); // a bigger machine takes a double share
const moved = keys.filter((k) => ring.serverFor(k) !== before.get(k)).length;

console.log(`${((moved / keys.length) * 100).toFixed(1)}% of keys moved`);
// Roughly 20% (2 of 10 weight units), and every moved key went to cache-9.
// With hash % 9 it would be close to 89%.
```

## متى تستخدمه

- حين يجب نشر المفاتيح عبر مجموعة خوادم تتغير مع الوقت: عناقيد الذاكرة المؤقتة، ومخازن المفاتيح والقيم المشظّاة، والطوابير المقسّمة.
- حين ينبغي أن يحسب كل عميل التوضيع محليًا من قائمة عضوية مشتركة، بلا خدمة بحث في مسار الطلب.
- حين يكون نقل البيانات مكلفًا، فينبغي أن يزعج تغيير العضوية أقل ما يمكن من المفاتيح.
- حين تحتاج توجيهًا لاصقًا في موازن حمل، فتميل طلبات المستخدم أو الجلسة نفسها إلى الوصول إلى الخلفية نفسها حتى مع توسع الخلفيات.
- حين تختلف سعات الخوادم وينبغي أن تملك حصصًا تناسبية.

## متى لا تستخدمه

- حين تكون مجموعة الخوادم ثابتة طوال عمر البيانات. فالتجزئة بباقي القسمة العادية أبسط ومتوازنة تمامًا.
- حين تحتاج مسوحات نطاقات على مفاتيح مرتبة. فالتجزئة تدمر الترتيب؛ استخدم [أقسام نطاقات المفاتيح](../أقسام-نطاقات-المفاتيح/).
- حين تريد توضيعًا صريحًا يتحكم فيه المشغّل والقدرة على نقل أقسام كاملة. فـ[الأقسام الثابتة](../الأقسام-الثابتة/) مع جدول ربط تعطيك ذلك، وقد انتقلت قواعد بيانات كثيرة من الحلقات الخالصة إلى أعداد أقسام ثابتة لهذا السبب بالضبط.
- حين تكون بضعة مفاتيح ساخنة جدًا. فالتجزئة المتسقة توازن أعداد المفاتيح، لا معدلات الطلبات، فلا يزال مفتاح المشاهير يهبط على خادم واحد.
- حين يكون هدفك حد نطاق انفجار مستأجر صاخب واحد. فـ[التجزئة المخلوطة](../التجزئة-المخلوطة/) يعيّن لكل مستأجر مجموعة فرعية عشوائية من الخوادم للعزل، وهو ما لا تفعله الحلقة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ينقل تغيير العضوية نحو 1/N من المفاتيح | بلا عقد افتراضية كثيرة، يكون الحمل غير متساوٍ بشكل ملحوظ |
| لا دليل مركزي؛ يوجّه العملاء محليًا | يجب أن يرى كل عميل العضوية نفسها، وإلا تذهب المفاتيح إلى أماكن مختلفة |
| الترجيح بالسعة مباشر | تكلف العقد الافتراضية ذاكرة وتجعل عمليات البحث بحثًا ثنائيًا |
| تأتي النسخ المتماثلة على خوادم متمايزة طبيعيًا من قائمة التفضيل | لا مساعدة إطلاقًا للمفاتيح الساخنة |
| تعمل مع أي تجزئة مستقرة وأي معرّف خادم | الاستعلامات القائمة على الترتيب مستحيلة |

التوتر المحوري بين محلية التغيير والتحكم. تجعل التجزئة المتسقة إعادة الموازنة تلقائية ودنيا، لكنها تسلّم التوضيع إلى دالة تجزئة، فلا تستطيع بسهولة قول «انقل هذه المفاتيح إلى هناك» أو ضمان أن حصة خادم معين صحيحة بالضبط. والأنظمة التي تحتاج تحكمًا تشغيليًا كثيرًا ما تحتفظ بالروح (جزّئ المفاتيح في فضاء ثابت) وتستبدل الحلقة بعدد ثابت من الأقسام يعيّنها منسّق للخوادم.

## ملاحظات التنفيذ

- **اتفقوا على العضوية.** عميلان بقائمتي خوادم مختلفتين يوجّهان المفتاح نفسه إلى خادمين مختلفين. وزّع العضوية عبر مصدر واحد، وتحمّل الاختلاف القصير أثناء التغييرات.
- **استخدم تجزئة مستقرة.** MD5، وMurmurHash، وxxHash، وCRC32 شائعة. وأيًّا كان ما تختاره، يجب أن يحسب كل عميل بكل لغة قيمًا متطابقة.
- **اضبط أعداد العقد الافتراضية.** نحو 100 إلى 200 لكل خادم تعطي بضعة بالمئة من عدم التوازن؛ قِس بعدد خوادمك الحقيقي.
- **اكسر التعادلات حتميًا.** قد تُجزَّأ عقدتان افتراضيتان إلى الموضع نفسه؛ افرز باسم الخادم أيضًا، كما يفعل المثال.
- **خطط لنقل البيانات.** تخبرك الحلقات بمن يملك مفتاحًا الآن. وللمخازن ذات الحالة لا تزال تحتاج بث الأقواس المنقولة إلى مالكيها الجدد قبل تحويل القراءات.
- **فكّر في البدائل.** تجزئة الموعد تمنح كل خادم درجة لكل مفتاح وتختار الأعلى؛ ولا تحتاج حلقة وتعالج الأوزان بنظافة بكلفة O(N) لكل بحث. والتجزئة المتسقة بالقفز لا تحتاج ذاكرة إطلاقًا، لكنها لا تدعم إلا إضافة الدلو الأعلى رقمًا أو إزالته.

## استخدامات معروفة

- قدّم Karger وزملاؤه التجزئة المتسقة عام 1997 لتوزيع الذاكرات المؤقتة للويب، وأصبح العمل أساس شبكة توصيل المحتوى في Akamai.
- يقسّم Dynamo من Amazon البيانات على حلقة تجزئة متسقة بعقد افتراضية ويبني قوائم التفضيل منها، كما تصف ورقته عام 2007.
- يعيّن Apache Cassandra نطاقات الرموز على حلقة، بعقد افتراضية (vnodes) لكل خادم.
- يحدد جدول التجزئة الموزع Chord مواقع المفاتيح بحلقة تجزئة متسقة.
- يقدّم Envoy سياستي موازنة الحمل ring hash وMaglev للتوجيه اللاصق.
- نشرت خوارزمية ketama في عملاء memcached التجزئة المتسقة لعناقيد الذاكرة المؤقتة.

## أنماط ذات صلة

- [الأقسام الثابتة](../الأقسام-الثابتة/): تجزّئ المفاتيح في عدد ثابت من الأقسام وتربط الأقسام بالخوادم صراحة؛ تحكم أكثر، وتلقائية أقل.
- [أقسام نطاقات المفاتيح](../أقسام-نطاقات-المفاتيح/): تقسّم بنطاقات مفاتيح مرتبة، مبقيةً مسوحات النطاقات ممكنة.
- [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/): تستخدم المخازن بأسلوب Dynamo قائمة تفضيل الحلقة لاختيار النسخ المتماثلة.
- [نشر الشائعات](../نشر-الشائعات/): طريقة شائعة لإخبار كل عقدة بالخوادم التي تملك أي المواضع.
- [التجزئة المخلوطة](../التجزئة-المخلوطة/): يعيّن لكل عميل مجموعة خوادم فرعية عشوائية لعزل الإخفاقات، وهو هدف مختلف عن موازنة المفاتيح.
- [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/): نمط التخزين المؤقت الأكثر جلوسًا فوق عنقود ذاكرة مؤقتة مجزّأ تجزئة متسقة.
- [تعدد المستأجرين](../تعدد-المستأجرين/): توضيع المستأجرين عبر الشظايا استخدام متكرر لمخططات التجزئة.

## المراجع وقراءات إضافية

- David Karger وEric Lehman وTom Leighton وRina Panigrahy وMatthew Levine وDaniel Lewin، «Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web»، *Proceedings of the 29th ACM Symposium on Theory of Computing* (STOC)، 1997. <https://doi.org/10.1145/258533.258660>
- Giuseppe DeCandia وزملاؤه، «Dynamo: Amazon's Highly Available Key-value Store»، SOSP، 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- John Lamping وEric Veach، «A Fast, Minimal Memory, Consistent Hash Algorithm»، 2014. <https://arxiv.org/abs/1406.2294>
- David G. Thaler وChinya V. Ravishankar، «Using Name-Based Mappings to Increase Hit Rates»، *IEEE/ACM Transactions on Networking*، 1998. ورقة تجزئة الموعد.
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. انظر Fixed Partitions، البديل الرئيسي لحلقة التجزئة في مخازن بيانات كثيرة. <https://martinfowler.com/articles/patterns-of-distributed-systems/fixed-partitions.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 6، «Partitioning». <https://dataintensive.net/>
- توثيق Apache Cassandra، «Dynamo». <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- ويكيبيديا، «Consistent hashing». <https://en.wikipedia.org/wiki/Consistent_hashing>
- ويكيبيديا، «Rendezvous hashing». <https://en.wikipedia.org/wiki/Rendezvous_hashing>
