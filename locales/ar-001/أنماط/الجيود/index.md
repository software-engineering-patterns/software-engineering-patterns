---
title: الجيود
slug: الجيود
category: cloud
kind: pattern
summary: انشر نسخًا كاملة من خلفيتك في عدة مناطق جغرافية، تستطيع كلٌّ منها خدمة أي مستخدم وأي طلب على بيانات مكررة عالميًا، ووجّه المستخدمين إلى أقرب نسخة سليمة.
aliases:
  - الجيود
  - العقد الجغرافية
  - العقدة الجغرافية
  - النشر النشط متعدد المناطق
  - Geode
  - Geodes
  - Geographical node
  - Active-active multi-region
tags:
  - cloud
  - availability
  - latency
  - multi-region
related:
  - طوابع-النشر
  - النسخ-المتماثل-متعدد-القادة
  - نوع-البيانات-المنسوخ-الخالي-من-التعارض
  - تجاوز-الفشل
  - الاستقرار-الساكن
  - التوجيه-في-البوابة
  - مراقبة-نقطة-نهاية-الصحة
  - التقسيم-الأفقي
---
# الجيود

## ملخص

ينشر نمط الجيود مجموعة من العقد الجغرافية (geodes)، كلٌّ منها نسخة كاملة من حوسبة تطبيقك، في عدة مناطق حول العالم. ويستطيع أي جيود خدمة أي طلب من أي مستخدم، لأن البيانات خلفها مكررة عبر كل المناطق. ويرسل موجّه عام كل مستخدم إلى أقرب جيود سليم، فيحصل المستخدمون على تأخير منخفض في الأوقات العادية ويواصلون العمل حين تخفق منطقة كاملة.

## أسماء أخرى

Geodes (صيغة الجمع التي تستخدمها Microsoft اسمًا للنمط)، والعقدة الجغرافية (geographical node)، والنشر النشط-النشط متعدد المناطق (active-active multi-region deployment).

## الغرض

خفض التأخير لقاعدة مستخدمين موزعة عالميًا والنجاة من انقطاعات المناطق بتشغيل خلفيات نشطة قابلة للتبادل في مناطق كثيرة فوق مخزن بيانات مكرر عالميًا، بدلًا من منطقة أساسية واحدة باحتياطيات سلبية.

## المشكلة

تأمل برنامج ولاء لشركة طيران. يكسب الأعضاء نقاطًا حين يطيرون ويستبدلونها بترقيات، في أكشاك المطارات وفي تطبيق جوال، في سيدني، وساو باولو، وفرانكفورت، وشيكاغو. وتعمل الخلفية في منطقة واحدة شرق الولايات المتحدة، مع احتياطي دافئ غرب الولايات المتحدة.

ينتظر الأعضاء في سيدني 250 ميلي ثانية أو أكثر لكل طلب قبل أن يحدث أي عمل، وفحص رصيد النقاط الذي يجري ثلاثة استدعاءات متتالية يستغرق أكثر من ثانية. ويشتكي مزوّدو الأكشاك. ثم تقع حادثة شبكية في المنطقة الأساسية. فيستغرق التحويل إلى الاحتياطي أربعين دقيقة من خطوات دليل التشغيل، وتغييرات DNS، وترقية قاعدة البيانات، لا يستطيع خلالها أحد في أي مكان استبدال النقاط. والمنطقة الاحتياطية، التي تدفع ثمنها كل شهر، ظلت خاملة حتى تلك اللحظة وتبيّن أن تهيئتها قديمة.

إضافة نسخة قراءة في آسيا تساعد القراءات لا الكتابات، وكل استبدال كتابة. ما تريده أن يُخدم مستخدمو سيدني من سيدني، وأن تُقبل الكتابات هناك أيضًا، وأن يكون انقطاع منطقة حدثًا عابرًا لأن المناطق الأخرى تخدم الحركة أصلًا.

## السياق والقوى المؤثرة

- **المستخدمون في كل مكان.** تضع سرعة الضوء حدًا أدنى من عشرات إلى مئات الميلي ثانية على الرحلات العابرة للقارات.
- **تخفق المناطق.** ينشر مزوّدو السحابة انقطاعات إقليمية؛ والتصميم أحادي المنطقة يرثها كلها.
- **تتعفن الاحتياطيات السلبية.** السعة التي لا تخدم حركة مكلفة وتميل إلى أن تكون معطوبة حين تحتاجها أخيرًا.
- **الكتابة في كل مكان تعني التعارضات.** إن قبلت منطقتان كتابات إلى السجل نفسه بالتزامن، فعلى أحد أن يقرر النتيجة.
- **يكلف الاتساق تأخيرًا.** تحتاج الكتابات القوية المتسقة عالميًا تنسيقًا عابرًا للمناطق، ما يعيد إدخال التأخير الذي كنت تحاول إزالته (المفاضلة التي صاغتها [مبرهنة CAP](https://en.wikipedia.org/wiki/CAP_theorem) وامتدادها المركّز على التأخير، PACELC).
- **تتضاعف التكلفة.** كل جيود يشغّل مكدسًا كاملًا، وتُحتسب حركة التكرار بين المناطق.

## الحل

ابنِ كل جيود نشرًا كاملًا بلا حالة لطبقة حوسبتك: الشيفرة نفسها، والتهيئة نفسها، والواجهات البرمجية نفسها. وضع البيانات في مخزن يتكرر عبر كل مناطق الجيود ويقبل القراءات، ومثاليًا الكتابات، في كلٍّ منها. وضع موجّهًا عامًا أمامها.

المشاركون:

- **الجيود**: نشر إقليمي واحد للخلفية الكاملة. مكتفٍ ذاتيًا لخدمة الطلبات ولا يعتمد على عمل أي منطقة أخرى.
- **مخزن بيانات مكرر عالميًا**: قاعدة بيانات متعددة المناطق بقراءات محلية وكتابات محلية أو متعددة المناطق، إضافة إلى سياسة حل تعارضات. ومن الأمثلة المُدارة Azure Cosmos DB بكتابات متعددة المناطق، وجداول Amazon DynamoDB العالمية، وApache Cassandra بمراكز بيانات متعددة.
- **الموجّه العام**: توجيه قائم على DNS بحسب التأخير، أو بوابة أمامية بـ[البث الأقرب](https://en.wikipedia.org/wiki/Anycast) (anycast)، أو موازن حمل عام يرسل كل مستخدم إلى أقرب جيود سليم ويتوقف عن إرسال الحركة إلى غير السليم.
- **إشارة الصحة**: يكشف كل جيود نقطة نهاية صحة يستخدمها الموجّه لاتخاذ ذلك القرار.

يهيمن خياران تصميميان. أولًا، قرر أي العمليات تتحمل [الاتساق النهائي](https://en.wikipedia.org/wiki/Eventual_consistency) وصمّمها لتتقارب، مثلًا بسجلات إلحاق فقط أو [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/). ثانيًا، للعمليات القليلة التي لا تتحمل الكتابات المتزامنة في مناطق مختلفة، ثبّتها في منطقة موطن واحدة لكل كيان، أو استخدم مخزنًا يوفر كتابات متسقة بقوة لتلك المجموعة الفرعية.

يختلف الجيود عن [طوابع النشر](../طوابع-النشر/)، التي تشغّل أيضًا نسخًا كثيرة من المكدس. فالطابع يخدم مجموعة فرعية ثابتة من المستأجرين ببياناته، فيجب أن يذهب المستخدمون إلى *طابعهم*. أما الجيود فيخدم *أي أحد*، لأن كل جيود يرى البيانات نفسها. الطوابع توسّع المستأجرين؛ والجيود توسّع الجغرافيا.

## البنية

```mermaid
flowchart TB
    U1[Users in Asia-Pacific] --> R{Global router<br/>latency + health}
    U2[Users in Europe] --> R
    U3[Users in the Americas] --> R
    R --> G1[Geode: Australia East]
    R --> G2[Geode: West Europe]
    R --> G3[Geode: East US]
    G1 --> D1[(Data replica)]
    G2 --> D2[(Data replica)]
    G3 --> D3[(Data replica)]
    D1 <-.->|multi-region replication| D2
    D2 <-.-> D3
    D3 <-.-> D1
```

يبلغ كل مستخدم الجيود الأقل تأخيرًا. ويقرأ ذلك الجيود ويكتب نسخته المحلية، وينشر المخزن التغييرات إلى المناطق الأخرى في الخلفية. وإن تعطلت غرب أوروبا، يرى الموجّه إخفاق فحوص صحتها ويرسل المستخدمين الأوروبيين إلى أقرب جيود تالٍ، الذي يملك أصلًا (تقريبًا) كل البيانات ويعمل بكامل طاقته أصلًا.

## مثال

تعمل خدمة الولاء أدناه دون تغيير في كل جيود. وكسب النقاط يُلحق مدخل دفتر غير قابل للتغيير بمعرّف فريد عالميًا، فتندمج الكتابات المتزامنة في مناطق مختلفة بلا تعارض. والاستبدال هو الحالة الخطرة (قد ينفق كشكان في قارتين النقاط نفسها)، فيُوجَّه إلى منطقة موطن العضو، التي تسلسل الاستبدالات لذلك العضو.

```typescript
interface LedgerEntry {
  id: string;            // globally unique; replication is idempotent on this key
  memberId: string;
  points: number;        // positive for earn, negative for redeem
  reason: string;
  region: string;        // geode that accepted the write
  createdAt: string;
}

interface Member { id: string; homeRegion: string; tier: "blue" | "silver" | "gold" }

// Implemented on a multi-region store; reads and writes hit the local replica.
interface RegionalStore {
  appendEntry(entry: LedgerEntry): Promise<void>;
  entriesFor(memberId: string): Promise<LedgerEntry[]>;
  member(memberId: string): Promise<Member | null>;
  replicationLagMs(): Promise<number>;
}

export class RedirectToHomeRegion extends Error {
  constructor(public readonly region: string) {
    super(`redemptions for this member are handled in ${region}`);
  }
}

export class InsufficientPoints extends Error {}

export class LoyaltyGeode {
  constructor(private readonly region: string, private readonly store: RegionalStore) {}

  async balance(memberId: string): Promise<number> {
    const entries = await this.store.entriesFor(memberId);
    return entries.reduce((sum, e) => sum + e.points, 0);
  }

  // Safe in any geode: appends commute, and duplicates collapse on id.
  async earn(memberId: string, flightNumber: string, points: number, idempotencyKey: string): Promise<LedgerEntry> {
    const entry: LedgerEntry = {
      id: `earn:${idempotencyKey}`,
      memberId,
      points,
      reason: `flight ${flightNumber}`,
      region: this.region,
      createdAt: new Date().toISOString(),
    };
    await this.store.appendEntry(entry);
    return entry;
  }

  // Not safe everywhere: concurrent redemptions in two regions could overspend.
  async redeem(memberId: string, points: number, idempotencyKey: string): Promise<LedgerEntry> {
    const member = await this.store.member(memberId);
    if (!member) throw new Error("unknown member");
    if (member.homeRegion !== this.region) throw new RedirectToHomeRegion(member.homeRegion);

    const available = await this.balance(memberId);
    if (available < points) throw new InsufficientPoints(`balance ${available} < ${points}`);

    const entry: LedgerEntry = {
      id: `redeem:${idempotencyKey}`,
      memberId,
      points: -points,
      reason: "upgrade",
      region: this.region,
      createdAt: new Date().toISOString(),
    };
    await this.store.appendEntry(entry);
    return entry;
  }

  // The global router probes this; a geode that cannot reach its own replica must say so.
  async health(): Promise<{ status: "healthy" | "degraded" | "unhealthy"; region: string; lagMs: number }> {
    try {
      const lagMs = await this.store.replicationLagMs();
      return { status: lagMs < 5_000 ? "healthy" : "degraded", region: this.region, lagMs };
    } catch {
      return { status: "unhealthy", region: this.region, lagMs: Number.POSITIVE_INFINITY };
    }
  }
}
```

تترجم طبقة HTTP إعادة التوجيه إلى شيء يفهمه العملاء والموجّه:

```typescript
declare const geode: LoyaltyGeode;
declare const regionEndpoints: Record<string, string>; // for example { "westeurope": "https://weu.loyalty.example.com" }

export async function handleRedeem(request: Request, memberId: string): Promise<Response> {
  const { points } = (await request.json()) as { points: number };
  const key = request.headers.get("idempotency-key");
  if (!key || !Number.isInteger(points) || points <= 0) return new Response("bad request", { status: 400 });

  try {
    const entry = await geode.redeem(memberId, points, key);
    return Response.json(entry, { status: 201 });
  } catch (error) {
    if (error instanceof RedirectToHomeRegion) {
      const target = regionEndpoints[error.region];
      // 307 preserves method and body, so the client can replay the same POST.
      if (target) return new Response(null, { status: 307, headers: { location: target + new URL(request.url).pathname } });
      return new Response("home region unavailable", { status: 503, headers: { "retry-after": "30" } });
    }
    if (error instanceof InsufficientPoints) return new Response(error.message, { status: 409 });
    throw error;
  }
}
```

قد يتأخر الرصيد الذي يراه عضو في جيود غير موطنه بضع ثوانٍ، وهذا مقبول للعرض. أما الاستبدال، الذي يجب ألا يُفرط في الإنفاق، فلا يعمل إلا حيث تُسلسل كتابات العضو. وإن تعطلت منطقة الموطن، تتوقف الاستبدالات لأولئك الأعضاء (أو تنتقل إلى موطن جديد بخطوة متعمدة مدققة) بينما تستمر كل عملية أخرى في أقرب جيود. وذلك التقسيم، حيث تعمل معظم العمليات في أي مكان وبضعها في مكان واحد، نموذجي في تصاميم الجيود الحقيقية.

## متى تستخدمه

- حين يكون مستخدموك منتشرين عبر القارات ويؤذي التأخير إلى منطقة واحدة التجربة.
- حين تحتاج مواصلة الخدمة رغم فقدان منطقة سحابية كاملة، بتعافٍ يُقاس بالثواني بدلًا من تحويل يدوي.
- حين تكون معظم عملياتك قراءات، أو كتابات يمكن تصميمها لتندمج (الإلحاقات، والعدادات، والمجموعات، وحقول آخر كاتب يفوز حيث يكون ذلك مقبولًا).
- حين تعتمد أصلًا، أو تستطيع أن تعتمد، على قاعدة بيانات مُدارة بتكرار متعدد المناطق ونموذج حل تعارضات موثق.
- حين تكون طبقة حوسبتك بلا حالة ومتطابقة عبر المناطق، فيكون نشرها مرات كثيرة رخيص الأتمتة.

## متى لا تستخدمه

- حين يتركز مستخدموك في جغرافيا واحدة؛ فمنطقة واحدة بمناطق إتاحة تعطي معظم المرونة بجزء من التكلفة.
- حين تتطلب عملياتك المحورية اتساقًا قويًا عبر كل الكتابات، مثل دفتر بنكي يجب أن يرى فيه كل تحويل كل تحويل سابق. فستنتهي إلى التسلسل عبر منطقة واحدة على أي حال.
- حين تحظر قواعد إقامة البيانات تكرار بعض البيانات خارج ولايتها الأصلية. قسّم تلك البيانات بـ[التقسيم الأفقي](../التقسيم-الأفقي/) أو [طوابع النشر](../طوابع-النشر/) بحسب المنطقة بدلًا من ذلك.
- حين لا يستطيع فريقك بعد تشغيل منطقة واحدة جيدًا. فالنشاط-النشاط متعدد المناطق يضاعف التعقيد التشغيلي؛ أتقن موثوقية المنطقة الواحدة أولًا.
- حين تكون الميزانية ضيقة. فتشغيل N مكدسًا كاملًا إضافة إلى التكرار العابر للمناطق قد يكلف أضعاف نشر منطقة واحدة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تأخير منخفض للمستخدمين في كل مكان | قد تتعارض الكتابات المتزامنة في مناطق مختلفة |
| ينجو من انقطاعات المناطق بلا دليل تحويل | يُظهر تأخر التكرار بيانات بائتة عبر المناطق |
| لا سعة احتياطية خاملة؛ كل منطقة تخدم حركة | تكلفة N مكدسًا كاملًا ونقل البيانات العابر للمناطق |
| يمكن نقل الحركة بين المناطق للصيانة | اختبار أصعب: التقسيمات، والتأخر، والتعارضات صعبة الاستنساخ |
| كل جيود متطابق، ما يبسّط أتمتة النشر | لا تزال بعض العمليات تحتاج منطقة موطن واحدة، ما يعقّد التوجيه |

التوتر المحوري بين المحلية والاتساق. فكل عملية تتيح لها الاكتمال محليًا سريعة وتنجو من الانقطاعات، وكل عملية كهذه قد تختلف مع أخرى متزامنة في قارة أخرى. ينجح الجيود حين تصنّف العمليات بصدق: اجعل الكثيرة التي تستطيع التقارب متقاربة حقًا، ووجّه القليلة التي لا تستطيع إلى مالك واحد لكل كيان. فادعاء أن كل الكتابات يمكن أن تكون محلية يؤدي إلى الإنفاق المزدوج؛ وادعاء أن لا شيء منها يمكن يعيد جيوداتك منطقةً واحدة بخطوات إضافية.

## ملاحظات التنفيذ

- **اجعل الجيود [الاستقرار الساكن](../الاستقرار-الساكن/).** يجب ألا يستدعي الجيود منطقة أخرى لخدمة طلب. فإن فعل، يصبح الانقطاع البعيد محليًا.
- **جهّز لحمل التحويل.** حين تخفق منطقة، يحط مستخدموها على الأخرى. حدّد حجم كل جيود، أو حدود توسعه التلقائي، لامتصاص تلك الطفرة.
- **صمّم لتساوي القوى.** يعيد العملاء المحاولة بعد تحويل إقليمي، ربما مقابل جيود مختلف. ومفاتيح تساوي القوى التي تصبح معرّفات سجلات تجعل إعادات المحاولة المكررة تنهار في كتابة واحدة.
- **اختر حل التعارضات صراحة.** آخر كاتب يفوز يُسقط التحديثات بصمت؛ والبيانات للإلحاق فقط وأنواع CRDT تتقارب بلا فقد؛ وإجراءات الدمج المخصصة مرنة وصعبة الاختبار.
- **يجب أن تكون فحوص الصحة ذات معنى.** أبلغ عن عدم السلامة حين لا يستطيع الجيود بلوغ نسخة بياناته المحلية، لا فقط حين تكون العملية عاملة. انظر [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/).
- **مارس التحويل بانتظام.** صرّف منطقة عمدًا في الإنتاج أثناء ساعات العمل. فمسارات التحويل غير الممارسة تخفق.
- **راقب افتراضات الساعات.** الطوابع الزمنية من مناطق مختلفة غير قابلة للمقارنة حتى الميلي ثانية؛ فلا تعتمد عليها لترتيب الكتابات المتزامنة ما لم يوفر مخزنك ساعات منطقية هجينة أو ما يشبهها.

## استخدامات معروفة

- توثق Microsoft نمط الجيود في Azure Architecture Center، مبنيًا على Azure Front Door للتوجيه العام وAzure Cosmos DB بكتابات متعددة المناطق للبيانات.
- توفر جداول Amazon DynamoDB العالمية تكرارًا متعدد المناطق ومتعدد النشاط بحل تعارضات آخر كاتب يفوز، وهو أساس شائع لتصاميم على طراز الجيود في AWS.
- يدعم تكرار Apache Cassandra متعدد مراكز البيانات بمستويات اتساق محلية (مثل `LOCAL_QUORUM`) خدمة كل منطقة من مركز بياناتها.
- تطبق منصات توصيل المحتوى العالمية وحوسبة الحافة الفكرة نفسها على الشيفرة بلا حالة، مشغّلةً إياها في مواقع كثيرة خلف توجيه البث الأقرب.

## أنماط ذات صلة

- [طوابع النشر](../طوابع-النشر/): نسخ كثيرة من المكدس، لكلٍّ منها بياناتها لمجموعة فرعية من المستأجرين؛ والجيود تتشارك البيانات وتخدم أي أحد.
- [النسخ المتماثل متعدد القادة](../النسخ-المتماثل-متعدد-القادة/): نموذج التكرار الذي يجعل جيودات الكتابة في أي مكان ممكنة، بمشكلات تعارضه.
- [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/): هياكل بيانات تتيح للكتابات الإقليمية المتزامنة التقارب تلقائيًا.
- [تجاوز الفشل](../تجاوز-الفشل/): البديل النشط-السلبي التقليدي الذي تستبدله الجيود بالنشط-النشط.
- [الاستقرار الساكن](../الاستقرار-الساكن/): الخاصية التي يحتاجها كل جيود حتى لا تؤثر فيه إخفاقات المناطق الأخرى.
- [التوجيه في البوابة](../التوجيه-في-البوابة/): يوجّه الطلبات داخل تطبيق؛ والموجّه العام لنشر الجيود يوجّه بين المناطق.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): يزوّد الإشارة التي يستخدمها الموجّه العام لتجنب الجيودات غير السليمة.
- [التقسيم الأفقي](../التقسيم-الأفقي/): يقسّم البيانات بالمفتاح أو المنطقة حين يكون تكرار كل شيء في كل مكان غير ممكن أو غير مسموح.

## المراجع وقراءات إضافية

- Microsoft، «Geode pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes>
- Microsoft، «Distribute data globally with Azure Cosmos DB»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/cosmos-db/distribute-data-globally>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يغطي الفصل 5 التكرار متعدد القادة ومعالجة التعارضات. <https://dataintensive.net/>
- Giuseppe DeCandia وآخرون، «Dynamo: Amazon's Highly Available Key-value Store»، *Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)*، 2007.
- Werner Vogels، «Eventually Consistent»، *Communications of the ACM*، 2009.
- Marc Shapiro وNuno Preguiça وCarlos Baquero وMarek Zawirski، «Conflict-Free Replicated Data Types»، *Stabilization, Safety, and Security of Distributed Systems (SSS)*، 2011.
- Eric Brewer، «CAP Twelve Years Later: How the 'Rules' Have Changed»، *IEEE Computer*، 2012.
- Daniel Abadi، «Consistency Tradeoffs in Modern Distributed Database System Design»، *IEEE Computer*، 2012. يقدّم PACELC.
- Amazon Web Services، «Global tables: multi-Region replication for DynamoDB»، Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html>
