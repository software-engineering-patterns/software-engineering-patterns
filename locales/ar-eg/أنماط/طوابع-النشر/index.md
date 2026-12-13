---
title: طوابع النشر
slug: طوابع-النشر
category: cloud
kind: pattern
summary: انشر نسخًا كثيرة مستقلة ومتطابقة من مكدس تطبيقك كله، تخدم كلٌّ منها مجموعة فرعية من المستأجرين أو الحركة، ووجّه كل طلب إلى طابعه.
aliases:
  - طوابع النشر
  - طابع النشر
  - وحدة التوسع
  - وحدة الخدمة
  - Deployment Stamps
  - Deployment stamp
  - Scale unit
  - Service unit
tags:
  - scalability
  - multitenancy
  - fault-isolation
  - deployment
related:
  - المعمارية-القائمة-على-الخلايا
  - الجيود
  - التقسيم-الأفقي
  - تعدد-المستأجرين
  - الحاجز-المانع
  - البنية-التحتية-كشيفرة
  - إصدار-الكناري
  - التوجيه-في-البوابة
---
# طوابع النشر

## ملخص

طابع النشر نسخة كاملة قائمة بذاتها من تطبيقك: الحوسبة، ومخازن البيانات، والطوابير، والذاكرات المؤقتة، منشورة من القالب نفسه. فبدلًا من تنمية نشر واحد هائل، تضيف طوابع أكثر، وتسند كل مستأجر (أو كل شريحة من الحركة) إلى واحد منها، وتضع أمامها طبقة توجيه رقيقة ترسل كل طلب إلى الطابع الصحيح. والطوابع وحدة التوسع، ووحدة النشر، وحد معظم الإخفاقات.

## أسماء أخرى

طابع النشر (Deployment stamp)، ووحدة التوسع (scale unit)، ووحدة الخدمة (service unit). ويسمي بعض المزوّدين طوابعهم «خلايا». والأسلوب المرتبط الأكثر تركيزًا على العزل موصوف منفصلًا باسم [المعمارية القائمة على الخلايا](../المعمارية-القائمة-على-الخلايا/).

## الغرض

توسيع نظام متعدد المستأجرين فيما وراء حدود نشر واحد، واحتواء الإخفاقات والإصدارات السيئة في جزء من العملاء، وتلبية متطلبات إقامة البيانات أو السعة المخصصة، بتكرار وحدة بنية تحتية معروفة الجودة بدلًا من مدّ واحدة.

## المشكلة

تبيع شركة برمجيات كخدمة منتج جدولة للعيادات. بدأت بنشر واحد في منطقة واحدة: طبقة ويب، وطبقة واجهة برمجية، وقاعدة بيانات علائقية، وذاكرة مؤقتة، وطابور. وبعد خمس سنوات وأربعة آلاف عيادة، تؤلم أشياء عدة دفعة واحدة.

قاعدة البيانات بأكبر حجم نسخة يبيعه المزوّد، ولا تزال تقارير نهاية الشهر تشبعها. ولبعض الخدمات السحابية التي يعتمد عليها النظام حدود لكل حساب أو لكل مورد (الاتصالات، ووحدات الإنتاجية، وحسابات التخزين) يظل الفريق يصطدم بها. وتشترط مجموعة مستشفيات في ألمانيا بقاء بياناتها في الاتحاد الأوروبي؛ وتشترط مقاطعة كندية الأمر نفسه لكندا. ويريد عميل كبير سعة مخصصة في عقده. وفي الربيع الماضي، أقفل نص ترحيل فيه علة جدولًا محوريًا أربعين دقيقة، فأخرج كل العيادات عن الخدمة دفعة واحدة.

لم يعد تكبير النشر الواحد خيارًا، وجعله أكثر مرونة لا يحل الإقامة أو السعة المخصصة. يحتاج الفريق طريقة لامتلاك أكثر من واحد من كل شيء دون تصميم نظام مختلف لكل حالة.

## السياق والقوى المؤثرة

- **حدود توسع صلبة.** لكل قاعدة بيانات، وحساب، وخدمة مُدارة سقوف لا يستطيع التوسع العمودي تجاوزها.
- **نطاق الانفجار.** في نشر واحد، يؤثر إصدار سيئ واحد، أو مستأجر مسموم واحد، أو مورد مستنفد واحد في الجميع.
- **إقامة البيانات والامتثال.** يجب أن تبقى بيانات بعض المستأجرين في جغرافيا محددة أو على بنية تحتية مخصصة.
- **المستأجرون المزعجون.** يستطيع بضعة عملاء كبار إضعاف الخدمة لعملاء صغار كثيرين.
- **قابلية التكرار التشغيلي.** يجب أن تكون كل نسخة متطابقة، وإلا انتهى الفريق إلى تشغيل ندف ثلج كثيرة.
- **الميزات العابرة للمستأجرين.** كل ما يمتد عبر المستأجرين (البحث العام، والتحليلات، والفوترة) يصبح أصعب حين يعيش المستأجرون في أماكن مختلفة.
- **كلفة الوحدة الدنيا.** يحمل كل طابع تكاليف ثابتة، فالطوابع الصغيرة جدًا تهدر المال.

## الحل

عرّف المكدس الكامل قالبًا، عادةً بـ[البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/)، وانشره مرارًا. فكل نشر طابع بسعة معروفة، مثلًا «حتى 500 عيادة أو 2,000 طلب في الثانية». واحتفظ بـ**فهرس مستأجرين** يسجل أي طابع يستضيف أي مستأجر. وضع أمامها **طبقة توجيه عامة** تبحث عن المستأجر لكل طلب وتمرره إلى ذلك الطابع. وحين تقترب الطوابع من سعتها، انشر طابعًا جديدًا وضع المستأجرين الجدد فيه. وللإقامة، انشر طوابع في المناطق المطلوبة؛ وللسعة المخصصة، أعطِ مستأجرًا واحدًا طابعه.

المشاركون:

- **الطابع**: نسخة كاملة واحدة من التطبيق ومخازن بياناته، في منطقة واحدة، بحجم سعة معرّفة. ولا تستدعي الطوابع بعضها على مسار الطلب.
- **قالب الطابع**: تعريف البنية التحتية والتطبيق الذي يُنشأ منه كل طابع. وتشغّل كل الطوابع الإصدار نفسه، أو تفصلها إصدار واحد على الأكثر أثناء الطرح.
- **فهرس المستأجرين**: مخزن صغير عالي الإتاحة يربط معرّفات المستأجرين بالطوابع، إضافة إلى منطقة كل طابع، وسعته، وحالته.
- **الموجّه العام**: مكوّن حافة (موازن حمل عام، أو بوابة واجهة برمجية، أو DNS) يحل المستأجر ويمرر إلى الطابع. انظر [التوجيه في البوابة](../التوجيه-في-البوابة/).
- **مستوى التحكم**: العمليات التي تنشئ الطوابع، وتسند المستأجرين، وتنقل المستأجرين بين الطوابع، وتطرح الإصدارات طابعًا بطابع.

قارن هذا بالجيران في الفهرس. فـ[التقسيم الأفقي](../التقسيم-الأفقي/) يقسّم البيانات فقط؛ والحوسبة مشتركة. أما الطابع فيقسّم كل شيء. و[الجيود](../الجيود/) ينشر نسخًا كاملة أيضًا، لكن كل جيود يستطيع خدمة أي مستخدم على بيانات مكررة عالميًا، بينما يعيش المستأجر في طابع واحد بالضبط. وتستخدم [المعمارية القائمة على الخلايا](../المعمارية-القائمة-على-الخلايا/) البنية نفسها بتركيز أقوى على عزل الأعطال وموجّه بسيط عمدًا؛ وعمليًا، تصميم الطوابع الجيد البناء تصميم خلايا.

## البنية

```mermaid
flowchart TB
    U["Clients"] --> R["Global router"]
    R --> CAT[("Tenant catalog")]
    R --> S1
    R --> S2
    R --> S3
    subgraph S1["Stamp 1 (US East)"]
        A1["API"] --> D1[("Database")]
        A1 --> Q1["Queue"]
    end
    subgraph S2["Stamp 2 (US East)"]
        A2["API"] --> D2[("Database")]
        A2 --> Q2["Queue"]
    end
    subgraph S3["Stamp 3 (EU West, residency)"]
        A3["API"] --> D3[("Database")]
        A3 --> Q3["Queue"]
    end
    CP["Control plane"] -.->|deploy, assign, migrate| S1
    CP -.-> S2
    CP -.-> S3
    CP -.-> CAT
```

يصل طلب إلى الموجّه العام، الذي يحدد المستأجر (من اسم المضيف، أو مطالبة في رمز، أو مقطع مسار)، ويبحث عن طابعه في الفهرس (عادةً عبر ذاكرة مؤقتة)، ويمرره. وداخل الطابع، كل شيء محلي: الواجهة البرمجية، وقاعدة البيانات، والطابور تخص ذلك الطابع وحده. ويقبع مستوى التحكم خارج مسار الطلب. فإن أخفق الطابع 2، لا يلاحظ مستأجرو الطابعين 1 و3.

## مثال

لجانب التطبيق ثلاث مهام: وضع المستأجرين الجدد، وتوجيه الطلبات، وطرح الإصدارات عبر الطوابع في موجات. أما إنشاء البنية التحتية نفسها فيعيش في قوالب (Bicep، أو Terraform، أو CloudFormation، أو ما يشبهها) يستدعيها مستوى التحكم.

```typescript
type Region = "us-east" | "eu-west" | "ca-central";

interface Stamp {
  id: string;
  region: Region;
  baseUrl: string;
  capacityTenants: number;
  assignedTenants: number;
  status: "provisioning" | "active" | "draining" | "unhealthy";
  dedicatedTo?: string; // tenant id for dedicated stamps
  version: string;
}

interface TenantPlacement {
  tenantId: string;
  stampId: string;
}

interface TenantCatalog {
  stamps(): Promise<Stamp[]>;
  placementOf(tenantId: string): Promise<TenantPlacement | undefined>;
  assign(tenantId: string, stampId: string): Promise<void>; // must be atomic with the capacity count
}

class NoCapacityError extends Error {
  constructor(region: Region) {
    super(`No active stamp with capacity in ${region}; provision a new stamp`);
    this.name = "NoCapacityError";
  }
}

class StampPlacementService {
  constructor(private readonly catalog: TenantCatalog, private readonly targetFill = 0.8) {}

  async placeTenant(tenantId: string, residency: Region, dedicated = false): Promise<Stamp> {
    const existing = await this.catalog.placementOf(tenantId);
    if (existing) return this.stampById(existing.stampId);

    const stamps = await this.catalog.stamps();
    const candidates = stamps
      .filter((s) => s.status === "active" && s.region === residency)
      .filter((s) => (dedicated ? s.dedicatedTo === tenantId : s.dedicatedTo === undefined))
      .filter((s) => s.assignedTenants < s.capacityTenants * this.targetFill)
      // Fill the emptiest stamp first to spread risk and load.
      .sort((a, b) => a.assignedTenants / a.capacityTenants - b.assignedTenants / b.capacityTenants);

    const chosen = candidates[0];
    if (!chosen) throw new NoCapacityError(residency);
    await this.catalog.assign(tenantId, chosen.id);
    return chosen;
  }

  private async stampById(id: string): Promise<Stamp> {
    const stamp = (await this.catalog.stamps()).find((s) => s.id === id);
    if (!stamp) throw new Error(`Unknown stamp ${id}`);
    return stamp;
  }
}
```

يحل الموجّه المستأجر مرة لكل طلب ويخزّن المواضع مؤقتًا، لأنه يجب ألا يصبح الفهرس عنق زجاجة أو نقطة إخفاق وحيدة.

```typescript
class StampRouter {
  private readonly cache = new Map<string, { stamp: Stamp; expiresAt: number }>();

  constructor(private readonly catalog: TenantCatalog, private readonly ttlMs = 60_000) {}

  async resolve(tenantId: string): Promise<Stamp> {
    const hit = this.cache.get(tenantId);
    if (hit && hit.expiresAt > Date.now()) return hit.stamp;

    const placement = await this.catalog.placementOf(tenantId);
    if (!placement) throw new Error(`Tenant ${tenantId} is not provisioned`);
    const stamp = (await this.catalog.stamps()).find((s) => s.id === placement.stampId);
    if (!stamp) throw new Error(`Tenant ${tenantId} points at missing stamp ${placement.stampId}`);

    this.cache.set(tenantId, { stamp, expiresAt: Date.now() + this.ttlMs });
    return stamp;
  }

  async forward(request: Request): Promise<Response> {
    const tenantId = new URL(request.url).hostname.split(".")[0]; // acme.clinicbook.example
    const stamp = await this.resolve(tenantId);
    if (stamp.status === "unhealthy") {
      return new Response("Service temporarily unavailable", { status: 503, headers: { "retry-after": "30" } });
    }
    const target = new URL(new URL(request.url).pathname + new URL(request.url).search, stamp.baseUrl);
    return fetch(target, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      // Required by Node's fetch when streaming a request body.
      duplex: "half",
    } as RequestInit);
  }
}
```

تخرج الإصدارات طابعًا بطابع. يحصل طابع الكناري على الإصدار الجديد أولًا، ثم موجات أكبر تدريجيًا، مع بوابة صحة بين الموجات.

```typescript
async function rollOut(
  version: string,
  stamps: Stamp[],
  deploy: (stamp: Stamp, version: string) => Promise<void>,
  healthy: (stamp: Stamp) => Promise<boolean>,
): Promise<void> {
  const ordered = [...stamps].sort((a, b) => a.assignedTenants - b.assignedTenants); // smallest first
  const waves = [ordered.slice(0, 1), ordered.slice(1, 3), ordered.slice(3)];

  for (const [index, wave] of waves.entries()) {
    if (wave.length === 0) continue;
    await Promise.all(wave.map((s) => deploy(s, version)));
    await new Promise((r) => setTimeout(r, 15 * 60_000)); // bake time
    const results = await Promise.all(wave.map(healthy));
    if (results.includes(false)) {
      throw new Error(`Wave ${index + 1} unhealthy on ${version}; halting rollout`);
    }
  }
}
```

الترحيل السيئ كالذي في بيان المشكلة يتوقف الآن عند الطابع الأول الأصغر، مؤثرًا ربما في بضع عشرات من العيادات بدلًا من أربعة آلاف.

## متى تستخدمه

- حين بلغت، أو ستبلغ قريبًا، حدود توسع نشر واحد أو الخدمات المُدارة التي يعتمد عليها.
- حين تخدم مستأجرين كثيرين وتريد تقييد نطاق انفجار الإخفاقات، والمستأجرين المزعجين، والإصدارات السيئة.
- حين يحتاج بعض المستأجرين إقامة البيانات في مناطق معينة أو بنية تحتية مخصصة بموجب العقد.
- حين تكون أعباء المستأجرين مستقلة في معظمها، فقليل من الطلبات يحتاج بيانات من أكثر من مستأجر.
- حين تستطيع تعريف المكدس الكامل شيفرةً ونشره بتكرار.
- حين تريد طروحات تدريجية طابعًا بطابع آلية أمان للإصدار.

## متى لا تستخدمه

- حين يعالج نشر واحد حملك براحة ويُرجّح أن يظل كذلك لسنوات. فالطوابع تضاعف التكلفة الثابتة والعمل التشغيلي.
- حين يحتاج المستخدمون روتينيًا بيانات عبر المستأجرين في الوقت الحقيقي، مثل شبكة اجتماعية يستطيع فيها أي مستخدم التفاعل مع أي آخر. فكّر في [الجيود](../الجيود/) أو [التقسيم الأفقي](../التقسيم-الأفقي/) على مستوى البيانات بدلًا من ذلك.
- حين تكون بنيتك التحتية لا تزال مبنية يدويًا. فالطوابع بلا أتمتة تصبح ندف ثلج منجرفة.
- حين تكون المشكلة الوحيدة قاعدة بيانات كبيرة جدًا. قسّم البيانات أولًا؛ فقد يكون الطابع الكامل أكثر مما تحتاج.
- حين لا تستطيع تحمّل الحجم الأدنى للطابع، مثلًا لأن كلًّا منها يحتاج عنقود قاعدة بيانات مخصصًا مكلفًا ولديك مستأجرون قليلون.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| توسع شبه خطي بإضافة الطوابع | تكلفة ثابتة لكل طابع؛ الطوابع الصغيرة غير فعالة |
| تُحتوى الإخفاقات والإصدارات السيئة في طابع واحد | تحتاج الاستعلامات، والتقارير، والبحث العابرة للمستأجرين خطوطًا منفصلة |
| ملاءمة طبيعية لإقامة البيانات والمستأجرين المخصصين | فهرس المستأجرين والموجّه مكوّنان عامّان حرجان |
| طروحات آمنة تدريجية بالطابع | نقل مستأجر بين الطوابع مسألة ترحيل بيانات صعبة |
| لا يؤثر المستأجرون المزعجون إلا في جيران طابعهم | نشرات أكثر للمراقبة، والترقيع، والإبقاء على توافق الإصدارات |
| يبقى كل طابع ضمن حدود مختبرة معروفة | تخطيط السعة لكل طابع وإعادة الموازنة يتطلبان جهدًا مستمرًا |

التوتر المحوري بين العزل والتماسك العام. فكل خاصية تجعل الطوابع جذابة (الاستقلال، والاحتواء، والمحلية) تجعل أي شيء يمتد عبر المستأجرين أصعب: عروض الإدارة العامة، والتحليلات العابرة للمستأجرين، وحسابات المستخدمين التي تنتمي إلى عدة مستأجرين، ونقل المستأجرين. قرر مبكرًا أي الميزات عامة حقًا، وابنها خدمات منفصلة لاتزامنية تتغذى من كل الطوابع، وأبقِ مسار الطلب داخل طابع واحد بصرامة.

## ملاحظات التنفيذ

- **أبقِ الموجّه رقيقًا وثابتًا.** ينبغي ألا يفعل الموجّه العام إلا البحث والتمرير. خزّن المواضع مؤقتًا وصمّمه ليواصل العمل من ذاكرته المؤقتة إن كان الفهرس غير متاح، بروح [الاستقرار الساكن](../الاستقرار-الساكن/).
- **حدّد أحجام الطوابع بحدود مختبرة.** اختبر حمل طابع لإيجاد سقفه الحقيقي، ثم عيّن سعته أدنى من ذلك بكثير. وتوقف عن وضع المستأجرين عند امتلاء مستهدف، مثل 80 بالمئة.
- **خطط لنقل المستأجرين من اليوم الأول.** ينمو المستأجرون الكبار. ابنِ مسار ترحيل (نسخ البيانات، والكتابة المزدوجة أو التجميد، وتبديل مدخل الفهرس، والتصريف) قبل أن تحتاجه.
- **انحراف الإصدارات طبيعي.** أثناء الطرح، تشغّل الطوابع إصدارات مختلفة. ويجب أن تعمل العقود المشتركة (مخطط الفهرس، وبروتوكول الموجّه، والأحداث المرسلة إلى الخدمات العامة) عبر الإصدارات المتجاورة.
- **وسم كل القياسات بمعرّف الطابع.** ينبغي أن تُظهر لوحات المعلومات والتنبيهات صحة كل طابع حتى يكون الطابع السيئ مرئيًا ولا يضيع في المتوسط.
- **استخدم الطوابع حلقات طرح.** اجمعه مع [إصدار الكناري](../إصدار-الكناري/) بالنشر إلى طابع داخلي أو منخفض المخاطر أولًا.
- **لا تدع الطوابع تستدعي بعضها تزامنيًا.** أي استدعاء عابر للطوابع على مسار الطلب يعيد إدخال المصير المشترك الذي كنت تحاول إزالته.

## استخدامات معروفة

- توثق Microsoft نمط طوابع النشر في Azure Architecture Center، ويستخدم إرشادها لتعدد المستأجرين الطوابع نهج توسع أساسيًا لمنتجات البرمجيات كخدمة.
- يستخدم إرشاد Azure Mission-Critical من Microsoft «طوابع» إقليمية قابلة للنشر باستقلال لبنةً أساسية للمرونة.
- وصفت Slack ترحيل أهم خدماتها الموجهة للمستخدمين إلى معمارية خلوية، منظمة حول مناطق الإتاحة، لتقييد أثر إخفاقات المناطق.
- توثق AWS المعمارية القائمة على الخلايا طريقةً لتقليص نطاق الأثر، بإرشاد عن تحديد أحجام الخلايا، والتوجيه، والترحيل.

## أنماط ذات صلة

- [المعمارية القائمة على الخلايا](../المعمارية-القائمة-على-الخلايا/): البنية نفسها مؤطرة حول عزل الأعطال؛ الطوابع والخلايا أبناء عمومة قريبون.
- [الجيود](../الجيود/): نسخ كاملة من المكدس يستطيع كلٌّ منها خدمة أي مستخدم، بدلًا من امتلاك مجموعة مستأجرين ثابتة.
- [التقسيم الأفقي](../التقسيم-الأفقي/): يقسّم البيانات فقط؛ والطوابع تقسّم المكدس كله.
- [تعدد المستأجرين](../تعدد-المستأجرين/): الطوابع إحدى طرق استضافة مستأجرين كثيرين، بين «كل شيء مشترك» و«نشر واحد لكل مستأجر».
- [الحاجز المانع](../الحاجز-المانع/): الفكرة العامة للمقصورات المنفصلة، مطبقة هنا على مستوى نشرات كاملة.
- [البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/): ما يجعل الطوابع المتطابقة القابلة للتكرار ممكنة.
- [إصدار الكناري](../إصدار-الكناري/): تشكل الطوابع حلقات كناري طبيعية.
- [التوجيه في البوابة](../التوجيه-في-البوابة/): طبقة التوجيه أمام الطوابع.
- [التجزئة المخلوطة](../التجزئة-المخلوطة/): تحسين يسند لكل مستأجر تركيبة من الموارد لتقليص المصير المشترك أكثر.

## المراجع وقراءات إضافية

- Microsoft، «Deployment Stamps pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp>
- Microsoft، «Architectural approaches for a multitenant solution»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/overview>
- Microsoft، «Application design of mission-critical workloads on Azure»، Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/mission-critical/mission-critical-application-design>
- Microsoft، «Geode pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes>
- AWS، «Reducing the Scope of Impact with Cell-Based Architecture»، ورقة AWS Well-Architected البيضاء. <https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html>
- Slack Engineering، «Slack's Migration to a Cellular Architecture». <https://slack.engineering/slacks-migration-to-a-cellular-architecture/>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. خلفية عن الحواجز وتقييد المصير المشترك. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Kief Morris، *Infrastructure as Code*، الطبعة الثانية، O'Reilly، 2020.
