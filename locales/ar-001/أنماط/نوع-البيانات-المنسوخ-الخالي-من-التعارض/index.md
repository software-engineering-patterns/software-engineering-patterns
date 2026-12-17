---
title: نوع البيانات المنسوخ الخالي من التعارض
slug: نوع-البيانات-المنسوخ-الخالي-من-التعارض
category: distributed-systems
kind: pattern
summary: صِغ الحالة المنسوخة نوع بيانات تندمج تحديثاته المتزامنة دائمًا إلى النتيجة نفسها، فتستطيع النسخ المتماثلة التحديث باستقلال وتظل تتقارب بلا تنسيق.
aliases:
  - نوع البيانات المنسوخ الخالي من التعارضات
  - نوع البيانات المنسوخ المتقارب
  - نوع البيانات المنسوخ التبادلي
  - Conflict-Free Replicated Data Type
  - CRDT
  - Convergent Replicated Data Type
  - Commutative Replicated Data Type
tags:
  - replication
  - eventual-consistency
  - offline-first
  - collaboration
  - data-structures
related:
  - النسخ-المتماثل-متعدد-القادة
  - النسخ-المتماثل-دون-قائد
  - متجه-الإصدارات
  - نشر-الشائعات
  - ساعة-لامبورت
  - الساعة-المنطقية-الهجينة
  - التحكم-المتفائل-في-التزامن
---
# نوع البيانات المنسوخ الخالي من التعارض

## ملخص

نوع البيانات المنسوخ الخالي من التعارضات (CRDT) بنية بيانات، مثل عدّاد، أو مجموعة، أو خريطة، أو تسلسل نصي، مصممة بحيث تستطيع النسخ المتماثلة تطبيق التحديثات محليًا بلا تنسيق وتظل تصل إلى الحالة نفسها حالما ترى التحديثات نفسها. والدمج مبني في النوع ومضمون رياضيًا أن يتقارب، فلا توجد خطوة حل تعارضات يمكن أن تخطئ فيها.

## أسماء أخرى

CRDT. ويميّز Shapiro وزملاؤه أسلوبين: أنواع البيانات المنسوخة المتقاربة (CvRDTs)، التي تشحن الحالات كاملة وتدمجها، وأنواع البيانات المنسوخة التبادلية (CmRDTs)، التي تشحن عمليات تتبادل. ويُسمى كلاهما CRDTs.

## الغرض

تمكين أي نسخة متماثلة من قبول الكتابات في أي وقت، بما في ذلك وهي دون اتصال، وضمان أن كل النسخ المتماثلة تتقارب إلى القيمة الصحيحة نفسها بلا أقفال، أو إجماع، أو معالجات تعارضات خاصة بالتطبيق.

## المشكلة

تشغّل سلسلة متاجر تجزئة محطات نقاط بيع في كل متجر. ينقطع الاتصال بالمقر الرئيسي عدة مرات في الأسبوع، وقاعدة العمل واضحة: يجب أن تواصل الصناديق البيع. وتحتاج كل محطة نسخة محلية قابلة للكتابة من شيئين: عدد الوحدات المباعة لكل منتج (لإعادة التخزين) ومجموعة رموز الترويج النشطة، التي يضيفها المديرون ويزيلونها في أي متجر.

ومع [النسخ المتماثل متعدد القادة](../النسخ-المتماثل-متعدد-القادة/) وآخر كاتب يفوز، يسوء الأمران. يبيع المتجر A ثلاث وحدات من منتج ويبيع المتجر B خمسًا وهما منقطعان؛ يكتب كلاهما مجموعه الجديد، فيفوز الطابع الأحدث، ويظن المقر أن 5 وحدات بيعت بدلًا من 8. ويزيل مدير في المتجر A الرمز SPRING10 بينما يضيف مدير في المتجر B، غير مدرك، SUMMER15؛ فيُبقي آخر كاتب يفوز على المجموعة كاملة مجموعة متجر واحد ويمحو تغيير الآخر.

تستطيع كتابة دالة دمج مخصصة لكل نوع سجل، لكن الدمج المخصص معروف بسهولة الخطأ الدقيق فيه: يجب أن يعطي الإجابة نفسها بغض النظر عن الترتيب الذي تصل به التحديثات، وبغض النظر عن وصول تحديث مرتين.

## السياق والقوى المؤثرة

- **يجب أن تنجح الكتابات محليًا.** العملاء دون اتصال، والأجهزة الطرفية، والنشرات متعددة المناطق لا تستطيع انتظار التنسيق.
- **تصل التحديثات بأي ترتيب، وربما مكررة.** النميم، وإعادات المحاولة، والأجهزة العائدة للاتصال كلها تعيد ترتيب الرسائل وتكررها.
- **يجب أن يتقارب الدمج.** كل نسخة متماثلة رأت التحديثات نفسها يجب أن تصل إلى الحالة نفسها، وإلا ينجرف النظام متباعدًا إلى الأبد.
- **يجب أن تنجو النية.** التقارب لا يكفي؛ «بيعت 8 وحدات» صحيح و«بيعت 5 وحدات» متقارب لكنه خاطئ.
- **البيانات الوصفية تكلف مساحة.** تتبع من فعل ماذا للوصول إلى دمج صحيح يضيف عبئًا لكل نسخة متماثلة أو لكل عنصر.
- **ليس كل ثابت قابلًا للدمج.** «لا ينزل المخزون تحت الصفر أبدًا» يحتاج تنسيقًا؛ ولا يستطيع أي نوع بيانات فرضه محليًا.

## الحل

اختر، أو صمّم، نوع بيانات لدمجه ثلاث خصائص. ففي CRDTs القائمة على الحالة، يجب أن تكون دالة الدمج:

- **[تبديلية](https://en.wikipedia.org/wiki/Commutative_property)**: merge(a, b) يساوي merge(b, a)، فلا يهم ترتيب الوصول.
- **تجميعية**: merge(merge(a, b), c) يساوي merge(a, merge(b, c))، فلا يهم التجميع.
- **[متساوية القوى](https://en.wikipedia.org/wiki/Idempotence)**: merge(a, a) يساوي a، فلا تهم التكرارات.

رسميًا، تشكّل الحالات [شبه شبكية](https://en.wikipedia.org/wiki/Semilattice) وصل ويحسب الدمج الحد الأعلى الأصغر. ويجب أن يحرّك كل تحديث محلي الحالة «صعودًا» في تلك الشبكية. وتحت تلك الشروط، أي نسختين متماثلتين تلقتا مجموعة التحديثات نفسها، بأي ترتيب وأي عدد من المرات، تحملان الحالة نفسها. ويسمي Shapiro وزملاؤه هذا الاتساق النهائي القوي.

فهرس الأنواع المثبتة هو القيمة العملية للنمط:

- **G-Counter** (عدّاد متنامٍ فقط): خانة لكل نسخة متماثلة؛ تزيد كل نسخة خانتها فقط؛ ويأخذ الدمج الحد الأقصى لكل خانة؛ والقيمة المجموع.
- **PN-Counter**: عدّادا G-Counter، أحدهما للزيادات والآخر للنقصانات؛ والقيمة فرقهما.
- **LWW-Register**: قيمة واحدة بطابع زمني؛ ويُبقي الدمج الطابع الأعلى. لا تستخدمه إلا حيث يكون فقدان كتابة متزامنة مقبولًا.
- **MV-Register** (سجل متعدد القيم): يُبقي كل القيم المتزامنة، مثل الأشقاء، ليختار التطبيق.
- **OR-Set** (مجموعة الإزالة المرصودة): تحصل كل إضافة على وسم فريد؛ ولا تحذف الإزالة إلا الوسوم التي رصدتها. فتنجو إضافة متزامنة بذلك من إزالة («الإضافة تفوز»).
- **CRDTs التسلسلية** (RGA، وLogoot، والبنى داخل Yjs وAutomerge): قوائم مرتبة لتحرير النصوص التعاوني.
- **الخرائط** من أي مما سبق، تُدمج مفتاحًا بمفتاح.

المشاركون:

- **النسخ المتماثلة**: تحمل كلٌّ نسخة كاملة من حالة CRDT وتحدّثها محليًا.
- **نوع CRDT**: يعرّف الحالة، وعمليات التحديث المحلية، ودالة الاستعلام، والدمج.
- **النشر**: أي قناة تسلّم في النهاية كل حالة أو عملية إلى كل نسخة متماثلة، مثل [نشر الشائعات](../نشر-الشائعات/)، أو وسيط رسائل، أو المزامنة عند إعادة الاتصال.

## البنية

```mermaid
flowchart LR
    subgraph StoreA[Store A terminal]
      A1["sold: {A:3, B:0}"]
    end
    subgraph StoreB[Store B terminal]
      B1["sold: {A:0, B:5}"]
    end
    subgraph HQ[Headquarters]
      H["merge = per-slot max: {A:3, B:5}, value 8"]
    end
    A1 -->|sync when online| H
    B1 -->|sync when online| H
    H -->|merged state| A1
    H -->|merged state| B1
```

تزيد كل محطة خانتها فقط في G-Counter وهي دون اتصال. وكلما التقت الحالات، في أي اتجاه، وبأي ترتيب، وأي عدد من المرات، تندمج بأخذ الحد الأقصى لكل خانة. فتنتهي كل نسخة متماثلة بالحالة نفسها والمجموع الصحيح 8.

## مثال

تنفذ شيفرة TypeScript التالية PN-Counter للوحدات المباعة (سامحةً بالمرتجعات نقصانات) وOR-Set لرموز الترويج. والحالات JSON عادي فيمكن تخزينها وإرسالها عبر الشبكة كما هي.

```typescript
type ReplicaId = string;

// ---- PN-Counter ----
export interface PNCounterState {
  inc: Record<ReplicaId, number>;
  dec: Record<ReplicaId, number>;
}

export const PNCounter = {
  empty(): PNCounterState {
    return { inc: {}, dec: {} };
  },
  increment(s: PNCounterState, replica: ReplicaId, by = 1): PNCounterState {
    if (by < 0) throw new RangeError("use decrement for negative amounts");
    return { ...s, inc: { ...s.inc, [replica]: (s.inc[replica] ?? 0) + by } };
  },
  decrement(s: PNCounterState, replica: ReplicaId, by = 1): PNCounterState {
    if (by < 0) throw new RangeError("use increment for negative amounts");
    return { ...s, dec: { ...s.dec, [replica]: (s.dec[replica] ?? 0) + by } };
  },
  value(s: PNCounterState): number {
    const sum = (m: Record<ReplicaId, number>) => Object.values(m).reduce((a, b) => a + b, 0);
    return sum(s.inc) - sum(s.dec);
  },
  merge(a: PNCounterState, b: PNCounterState): PNCounterState {
    return { inc: maxMerge(a.inc, b.inc), dec: maxMerge(a.dec, b.dec) };
  },
};

function maxMerge(a: Record<ReplicaId, number>, b: Record<ReplicaId, number>): Record<ReplicaId, number> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

// ---- OR-Set (add-wins) ----
export interface ORSetState {
  adds: Record<string, string[]>; // element -> unique tags of adds
  removed: string[];               // tags whose adds were observed and removed
}

export const ORSet = {
  empty(): ORSetState {
    return { adds: {}, removed: [] };
  },
  add(s: ORSetState, element: string, replica: ReplicaId): ORSetState {
    const tag = `${replica}:${crypto.randomUUID()}`;
    return { ...s, adds: { ...s.adds, [element]: [...(s.adds[element] ?? []), tag] } };
  },
  remove(s: ORSetState, element: string): ORSetState {
    // Remove only the tags this replica has seen; concurrent adds elsewhere survive.
    return { ...s, removed: [...new Set([...s.removed, ...(s.adds[element] ?? [])])] };
  },
  has(s: ORSetState, element: string): boolean {
    const removed = new Set(s.removed);
    return (s.adds[element] ?? []).some((tag) => !removed.has(tag));
  },
  values(s: ORSetState): string[] {
    return Object.keys(s.adds).filter((e) => ORSet.has(s, e)).sort();
  },
  merge(a: ORSetState, b: ORSetState): ORSetState {
    const adds: Record<string, string[]> = { ...a.adds };
    for (const [element, tags] of Object.entries(b.adds)) {
      adds[element] = [...new Set([...(adds[element] ?? []), ...tags])];
    }
    return { adds, removed: [...new Set([...a.removed, ...b.removed])] };
  },
};
```

هنا تتباعد محطتا متجرين وهما دون اتصال ثم تتزامنان. ولا يهم ترتيب الدمج، والدمج مرتين لا يغيّر شيئًا.

```typescript
interface TerminalState {
  unitsSold: Record<string, PNCounterState>; // sku -> counter
  promoCodes: ORSetState;
}

function mergeTerminal(a: TerminalState, b: TerminalState): TerminalState {
  const unitsSold: Record<string, PNCounterState> = { ...a.unitsSold };
  for (const [sku, counter] of Object.entries(b.unitsSold)) {
    unitsSold[sku] = PNCounter.merge(unitsSold[sku] ?? PNCounter.empty(), counter);
  }
  return { unitsSold, promoCodes: ORSet.merge(a.promoCodes, b.promoCodes) };
}

const shared: TerminalState = {
  unitsSold: { "SKU-1001": PNCounter.empty() },
  promoCodes: ORSet.add(ORSet.empty(), "SPRING10", "hq"),
};

// Offline in Store A: sell 3, a manager retires SPRING10.
const storeA = structuredClone(shared);
storeA.unitsSold["SKU-1001"] = PNCounter.increment(storeA.unitsSold["SKU-1001"], "store-a", 3);
storeA.promoCodes = ORSet.remove(storeA.promoCodes, "SPRING10");

// Offline in Store B: sell 5, refund 1, a manager adds SUMMER15.
const storeB = structuredClone(shared);
storeB.unitsSold["SKU-1001"] = PNCounter.increment(storeB.unitsSold["SKU-1001"], "store-b", 5);
storeB.unitsSold["SKU-1001"] = PNCounter.decrement(storeB.unitsSold["SKU-1001"], "store-b", 1);
storeB.promoCodes = ORSet.add(storeB.promoCodes, "SUMMER15", "store-b");

// Back online: sync both ways.
const atA = mergeTerminal(storeA, storeB);
const atB = mergeTerminal(storeB, mergeTerminal(storeB, storeA)); // duplicate delivery is harmless

console.log(PNCounter.value(atA.unitsSold["SKU-1001"]), ORSet.values(atA.promoCodes)); // 7 [ 'SUMMER15' ]
console.log(PNCounter.value(atB.unitsSold["SKU-1001"]), ORSet.values(atB.promoCodes)); // 7 [ 'SUMMER15' ]
```

تبلّغ المحطتان كلتاهما عن 7 وحدات صافية ومجموعة الرموز نفسها. ولو أعاد المتجر B إضافة SPRING10 بالتزامن، لعاد، لأن وسمه الجديد لم يرصده قط إزالة المتجر A. وسلوك «الإضافة تفوز» ذاك اختيار دلالي لـOR-Set، وينبغي أن تختار أنواعًا تطابق دلالاتها ما يتوقعه مستخدموك.

## متى تستخدمه

- حين يجب أن يكتب العملاء وهم دون اتصال ويتزامنوا لاحقًا، كما في تطبيقات الجوال، وأنظمة نقاط البيع، والأجهزة الميدانية.
- مع [النسخ المتماثل متعدد القادة](../النسخ-المتماثل-متعدد-القادة/) أو النشر متعدد المناطق حيث تريد حل التعارضات بشكل صحيح بالبناء.
- التحرير التعاوني للمستندات، أو السبورات، أو قوائم المهام، حيث كل مستخدم نسخة متماثلة.
- العدّادات، والمجموعات، والأعلام، والخرائط التي تحدّثها نسخ متماثلة كثيرة بالتزامن: الإعجابات، والحضور، وعدد المشاهدات، ومفاتيح الميزات.
- مخازن [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/) حيث كان الأشقاء سيحتاجون دمجًا مكتوبًا يدويًا.

## متى لا تستخدمه

- حين تحتاج ثوابت عبر النسخ المتماثلة: التفرد، والأرصدة غير السالبة، و«بِع 100 تذكرة على الأكثر». يستطيع CRDT عدّ المبيعات، لكنه لا يستطيع إيقاف الـ101. استخدم التنسيق، مثل قائد واحد، أو إجماع، أو حجوزات على طراز الضمان.
- حين تُحدَّث البيانات في مكان واحد بكاتب واحد. فـ[النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/) العادي أبسط.
- حين لا تطابق دلالات الدمج المرغوبة أي نوع مثبت، واختراع CRDT جديد أخطر من التنسيق.
- حين يكون عبء البيانات الوصفية غير مقبول، مثلًا مجموعة بملايين العناصر وشواهد القبور على جهاز صغير.
- حين سيرتبك المستخدمون من الدمج التلقائي ويتوقعون إبلاغهم بالتعارضات؛ ففكّر في الاحتفاظ بالأشقاء أو استخدام [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/) بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| التقارب مضمون، لا مأمول | لبعض أشكال البيانات فقط CRDTs مفهومة جيدًا |
| كتابات محلية بلا تنسيق، مثالية للعمل دون اتصال والنشر متعدد المناطق | لا تستطيع فرض الثوابت العامة |
| تتحمل التسليم المعاد ترتيبه والمكرر | تنمو البيانات الوصفية وشواهد القبور مع النسخ المتماثلة والتاريخ |
| تزيل شيفرة الدمج المكتوبة يدويًا المعرضة للخطأ | قد تفاجئ دلالات الدمج (الإضافة تفوز، آخر كاتب يفوز) المستخدمين |
| قابلة للتركيب: خرائط من العدّادات، ومجموعات من السجلات، وهكذا | يحتاج جمع قمامة شواهد القبور بعض التنسيق في النهاية |

التوتر المحوري بين الحرية والتعبيرية. تعطيك CRDTs كتابات في أي مكان وتقاربًا مجانًا، لكن فقط للعمليات التي يمكن جعلها تتبادل. ولحظة أن تعتمد قاعدة على ما تفعله نسخ متماثلة أخرى الآن، مثل حد، أو فحص تفرد، أو رصيد، لا يستطيع النوع المساعدة، وتعود إلى التنسيق. استخدم CRDTs للجزء الكبير من أغلب الأنظمة القابل للدمج، ونسّق فقط الجزء الصغير غير القابل.

## ملاحظات التنفيذ

- **استخدم مكتبة.** لدى Automerge، وYjs، وأنواع بيانات Riak، وAkka Distributed Data تنفيذات مختبرة في الإنتاج. وCRDTs التسلسلية خصوصًا صعبة الكتابة بشكل صحيح وفعال.
- **أثبت قوانين الدمج في الاختبارات.** الاختبارات القائمة على الخصائص التي تفحص التبديلية، والتجميعية، وتساوي القوى على حالات عشوائية تلتقط أغلب العلل في الأنواع المخصصة.
- **استخدم CRDTs حالة الفروق للحالات الكبيرة.** شحن الحالات كاملة في كل مرة مُهدر؛ وتشحن CRDTs الفروق التغييرات الحديثة فقط مع الإبقاء على الدمج القائم على الحالة.
- **خطط لشواهد القبور.** تترك إزالات OR-Set والأحرف النصية المحذوفة بيانات وصفية. لا تضغطها إلا حين ترى كل نسخة متماثلة الإزالة، ما يحتاج فحص استقرار سببي، عادةً باستخدام [متجه الإصدارات](../متجه-الإصدارات/).
- **يجب أن تكون معرّفات النسخ المتماثلة فريدة ومستقرة.** إعادة استخدام معرّف بعد إعادة ضبط جهاز قد تجعل G-Counter يعدّ أقل من الحقيقة.
- **تحتاج الطوابع الزمنية في أنواع LWW عناية.** فضّل [الساعة المنطقية الهجينة](../الساعة-المنطقية-الهجينة/) أو [ساعة لامبورت](../ساعة-لامبورت/) على وقت الساعة الجدارية.

## استخدامات معروفة

- وفّر Riak العدّادات، والمجموعات، والخرائط، والأعلام أنواع بيانات CRDT مدمجة.
- تستخدم قواعد بيانات Redis Enterprise Active-Active أنواع CRDT للنسخ عبر المناطق.
- يوفر Automerge وYjs أنواع CRDT للتطبيقات التعاونية والمحلية أولًا.
- ينسخ Akka Distributed Data أنواع CRDT عبر عنقود.
- يتتبع Phoenix Presence في إطار Elixir Phoenix المستخدمين المتصلين بـCRDT.

## أنماط ذات صلة

- [النسخ المتماثل متعدد القادة](../النسخ-المتماثل-متعدد-القادة/): الطوبولوجيا التي تزيل فيها CRDTs أغلب شيفرة حل التعارضات.
- [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/): تدمج CRDTs الأشقاء الذين تحتفظ بهم مخازن النصاب.
- [متجه الإصدارات](../متجه-الإصدارات/): بيانات وصفية سببية وثيقة الصلة؛ ويتشارك G-Counter ومتجه الإصدارات الشكل نفسه.
- [نشر الشائعات](../نشر-الشائعات/): طريقة طبيعية لنشر حالات CRDT بين النسخ المتماثلة.
- [ساعة لامبورت](../ساعة-لامبورت/) و[الساعة المنطقية الهجينة](../الساعة-المنطقية-الهجينة/): طوابع زمنية لسجلات LWW ومعرّفات التسلسل.
- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): البديل حين تفضّل كشف التعارضات ورفضها بدلًا من دمجها.

## المراجع وقراءات إضافية

- Marc Shapiro وNuno Preguiça وCarlos Baquero وMarek Zawirski، «Conflict-Free Replicated Data Types»، Stabilization, Safety, and Security of Distributed Systems (SSS 2011)، Lecture Notes in Computer Science 6976، Springer، 2011. <https://doi.org/10.1007/978-3-642-24550-3_29>
- Marc Shapiro وNuno Preguiça وCarlos Baquero وMarek Zawirski، «A Comprehensive Study of Convergent and Commutative Replicated Data Types»، INRIA Research Report RR-7506، 2011. <https://inria.hal.science/inria-00555588>
- Martin Kleppmann وAlastair R. Beresford، «A Conflict-Free Replicated JSON Datatype»، IEEE Transactions on Parallel and Distributed Systems، 2017. <https://arxiv.org/abs/1608.03960>
- Martin Kleppmann وAdam Wiggins وPeter van Hardenberg وMark McGranaghan، «Local-First Software: You Own Your Data, in Spite of the Cloud»، Onward! 2019. <https://www.inkandswitch.com/local-first/>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 5، «Replication»، قسم «Handling Write Conflicts». <https://dataintensive.net/>
- CRDT.tech، فهرس مجتمعي لأوراق CRDT وتنفيذاتها. <https://crdt.tech/>
- توثيق Automerge. <https://automerge.org/>
- توثيق Yjs. <https://yjs.dev/>
- ويكيبيديا، «Conflict-free replicated data type». <https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type>
