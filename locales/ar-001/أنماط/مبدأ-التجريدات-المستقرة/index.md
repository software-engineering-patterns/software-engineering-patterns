---
title: مبدأ التجريدات المستقرة
slug: مبدأ-التجريدات-المستقرة
category: principles
kind: principle
summary: ينبغي أن يكون المكوّن مجردًا بقدر ما هو مستقر، حتى يمكن توسيع الأجزاء التي يعتمد عليها الجميع دون تحريرها.
aliases:
  - مبدأ التجريدات المستقرة
  - SAP
  - Stable Abstractions Principle
tags:
  - package-design
  - component-design
  - dependencies
  - metrics
related:
  - مبدأ-التبعيات-المستقرة
  - مبدأ-التبعيات-اللادورية
  - مبدأ-عكس-التبعية
  - مبدأ-المفتوح-المغلق
  - مبدأ-الإغلاق-المشترك
  - الإضافة
  - الاقتران-المنخفض
---
# مبدأ التجريدات المستقرة

## ملخص

يقول مبدأ التجريدات المستقرة (SAP) إن تجريدية المكوّن ينبغي أن تطابق استقراره. فالمكوّنات التي يعتمد عليها كثيرون صعبة التغيير، فينبغي أن تتألف في الغالب من واجهات وأنواع مجردة يمكن توسيعها دون تعديلها. والمكوّنات التي لا يعتمد عليها أحد سهلة التغيير، فهناك تنتمي الشيفرة الملموسة المتقلبة.

## النص

صياغة روبرت سي. مارتن قصيرة: «ينبغي أن يكون المكوّن مجردًا بقدر ما هو مستقر». وفي كتاباته الأقدم كانت الوحدة «حزمة»؛ وفي *Clean Architecture* هي «مكوّن»، أي أصغر وحدة تستطيع إصدارها ونشرها وحدها (ملف JAR، أو DLL، أو gem، أو حزمة npm، أو حزمة مساحة عمل في [مستودع أحادي](https://en.wikipedia.org/wiki/Monorepo)).

للمبدأ نصفان:

- ينبغي أن يكون المكوّن **المستقر** **مجردًا**، حتى لا يمنعه استقراره من أن يُوسَّع.
- ينبغي أن يكون المكوّن **غير المستقر** **ملموسًا**، لأن عدم استقراره يتيح للشيفرة الملموسة داخله أن تتغير بسهولة.

## الأصل

قدّم مارتن مبادئ الحزم في سلسلة أعمدة لـ*C++ Report* في منتصف التسعينيات، منها «Granularity» (1996) و«Stability» (1997)، وجمعها في *Agile Software Development: Principles, Patterns, and Practices* (2002). وهناك تظهر ستة مبادئ: ثلاثة عن [تماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) الحزم ([مبدأ تكافؤ إعادة الاستخدام والإصدار](../مبدأ-تكافؤ-إعادة-الاستخدام-والإصدار/)، و[مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/)، و[مبدأ إعادة الاستخدام المشترك](../مبدأ-إعادة-الاستخدام-المشترك/)) وثلاثة عن [اقتران](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) الحزم ([مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/)، و[مبدأ التبعيات المستقرة](../مبدأ-التبعيات-المستقرة/)، وهذا المبدأ). ويعيد *Clean Architecture* (2017) صياغة الستة بمصطلحات المكوّنات.

SAP آخر مبادئ الاقتران، ولا معنى له إلا بجانب مبدأ التبعيات المستقرة (SDP). يقول SDP إن التبعيات ينبغي أن تشير نحو الاستقرار. ويضيف SAP أن الاستقرار ينبغي أن يتطابق مع التجريد. اجمع الاثنين فتحصل على نسخة مستوى المكوّنات من [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): التبعيات تشير نحو التجريدات.

## الشرح

مفهوم الاستقرار لدى مارتن لا يتعلق بعدد مرات تغيّر الشيفرة. بل بمدى صعوبة تغييرها، مقيسًا بمن يعتمد عليها. ويعرّف بضعة مقاييس، تلخصها ويكيبيديا تحت [مقاييس حزم البرمجيات](https://en.wikipedia.org/wiki/Software_package_metrics):

- **الوارد (Ca، الاقترانات الواردة)**: عدد الأصناف خارج المكوّن التي تعتمد على أصناف داخله.
- **الصادر (Ce، الاقترانات الصادرة)**: عدد الأصناف داخل المكوّن التي تعتمد على أصناف خارجه.
- **عدم الاستقرار (I)**: `I = Ce / (Ca + Ce)`. الصفر يعني أقصى استقرار (معتمدون كثيرون، بلا تبعيات). والواحد يعني أقصى عدم استقرار (بلا معتمدين، فلا شيء يمنعك من تغييره).
- **التجريدية (A)**: عدد الأصناف المجردة والواجهات مقسومًا على العدد الكلي للأصناف. الصفر يعني ملموسًا تمامًا، والواحد يعني مجردًا تمامًا.

ارسم كل مكوّن على رسم بياني محوره الأفقي I ومحوره الرأسي A. ركنان صحيان. الأعلى الأيسر (I = 0، A = 1) مكوّن مستقر مجرد تمامًا، مثل حزمة واجهات يطبّقها بقية النظام. والأسفل الأيمن (I = 1، A = 0) مكوّن غير مستقر ملموس تمامًا، مثل جذر التركيب في تطبيق أو محوّل لمورّد محدد.

الركنان الآخران مشكلة:

- **منطقة الألم** (قرب I = 0، A = 0) تحوي مكوّنات ملموسة يُعتمد عليها بكثافة. كل تغيير يتموج عبر كل المعتمدين، فلا أحد يريد تغييرها، لكنها ملموسة، فالطريقة الوحيدة لتوسيعها تحريرها. ووحدة مخطط قاعدة بيانات مشتركة الساكن الكلاسيكي.
- **منطقة عدم الجدوى** (قرب I = 1، A = 1) تحوي تجريدات لا يطبّقها أو يستخدمها أحد. وهي عادةً بقايا: واجهات أُنشئت «للمرونة» ولم تحصل قط على تطبيق ثانٍ.

الخط من (0، 1) إلى (1، 0) هو ما يسمّيه مارتن **التسلسل الرئيسي**. ومعادلته `A + I = 1`. و**مسافة** المكوّن عنه، `D = |A + I - 1|`، رقم واحد بين 0 و1 يخبرك بمدى سوء توازنه. لا تحتاج إلى مكوّنات على الخط بالضبط؛ تريدها قريبة منه، وتريد أن تعرف أيها ينجرف بعيدًا.

لماذا ينقذ التجريد مكوّنًا مستقرًا؟ بسبب [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/). فالشيفرة التي تعتمد على واجهة تستطيع استقبال سلوك جديد عبر تطبيق جديد، في مكوّن آخر غير مستقر، دون أن يتغير المكوّن المستقر إطلاقًا. فيكفّ الاستقرار عندئذ عن أن يكون قفصًا.

بعض المكوّنات الملموسة تجلس بشكل مشروع في منطقة الألم لأنها غير متقلبة. فنوع السلاسل النصية في المكتبة القياسية ملموس ويعتمد عليه كل شيء، ولا بأس بذلك لأنه يكاد لا يتغير أبدًا. ويعضّ المبدأ أشد ما يعضّ على المكوّنات واسعة الاستخدام والمتطورة معًا: قواعد الأعمال، والمخططات، وأنواع المجال المشتركة.

## مثال

تأمّل متجرًا إلكترونيًا مقسومًا إلى حزم مساحات عمل. يشغّل الفريق سكربتًا صغيرًا في التكامل المستمر يقرأ رسم الحزم ويبلّغ عن مقاييس كل حزمة. ويعمل السكربت أدناه بدقة الوحدات (يعدّ الحزم المعتمِدة، لا الأصناف المعتمِدة)، وهذا أخشن من تعريف مارتن وجيد بما يكفي لرصد القيم الشاذة.

```typescript
interface ComponentInfo {
  name: string;
  dependsOn: readonly string[];
  abstractTypes: number; // exported interfaces and abstract classes
  totalTypes: number;    // all exported classes, interfaces, and type aliases with behavior
}

type Zone = "main-sequence" | "zone-of-pain" | "zone-of-uselessness";

interface ComponentMetrics {
  name: string;
  fanIn: number;
  fanOut: number;
  instability: number;
  abstractness: number;
  distance: number;
  zone: Zone;
}

export function analyzeComponents(
  components: readonly ComponentInfo[],
  tolerance = 0.5,
): ComponentMetrics[] {
  const fanIn = new Map<string, number>(components.map((c) => [c.name, 0]));
  for (const component of components) {
    for (const dep of component.dependsOn) {
      if (fanIn.has(dep)) fanIn.set(dep, (fanIn.get(dep) ?? 0) + 1);
    }
  }

  return components.map((component) => {
    const ca = fanIn.get(component.name) ?? 0;
    const ce = component.dependsOn.filter((d) => fanIn.has(d)).length;
    const instability = ca + ce === 0 ? 1 : ce / (ca + ce);
    const abstractness = component.totalTypes === 0 ? 0 : component.abstractTypes / component.totalTypes;
    const distance = Math.abs(abstractness + instability - 1);

    let zone: Zone = "main-sequence";
    if (distance > tolerance) zone = abstractness + instability < 1 ? "zone-of-pain" : "zone-of-uselessness";

    return { name: component.name, fanIn: ca, fanOut: ce, instability, abstractness, distance, zone };
  });
}

const shop: ComponentInfo[] = [
  { name: "@shop/payments-api", dependsOn: [], abstractTypes: 6, totalTypes: 7 },
  { name: "@shop/orders-domain", dependsOn: ["@shop/payments-api", "@shop/db-schema"], abstractTypes: 4, totalTypes: 12 },
  { name: "@shop/db-schema", dependsOn: [], abstractTypes: 0, totalTypes: 18 },
  { name: "@shop/payments-stripe", dependsOn: ["@shop/payments-api"], abstractTypes: 0, totalTypes: 5 },
  { name: "@shop/reporting", dependsOn: ["@shop/db-schema", "@shop/orders-domain"], abstractTypes: 0, totalTypes: 9 },
  { name: "@shop/checkout-app", dependsOn: ["@shop/orders-domain", "@shop/payments-stripe", "@shop/db-schema"], abstractTypes: 0, totalTypes: 14 },
];

for (const m of analyzeComponents(shop)) {
  if (m.zone !== "main-sequence") {
    console.warn(`${m.name}: I=${m.instability.toFixed(2)} A=${m.abstractness.toFixed(2)} D=${m.distance.toFixed(2)} (${m.zone})`);
  }
}
// @shop/db-schema: I=0.00 A=0.00 D=1.00 (zone-of-pain)
```

يعلّم التقرير `@shop/db-schema`: ثلاث حزم تعتمد عليها، ولا تعتمد على شيء، ولا تحتوي إلا أنواع صفوف ملموسة ومساعدات استعلام. فكل تغيير في المخطط يفرض تحريرات في الطلبات، والتقارير، والدفع. وفي الأثناء `@shop/payments-api` مستقرة بالقدر نفسه ولا تسبب ألمًا، لأنها واجهات بالكامل تقريبًا.

إليك شكل `@shop/payments-api`، وكيف تعيش شيفرة المورّد المتقلبة في حزمة غير مستقرة تعتمد عليها.

```typescript
// @shop/payments-api: stable and abstract
export interface Money { amountMinor: number; currency: string }

export interface ChargeRequest { orderId: string; amount: Money; customerToken: string }

export type ChargeOutcome =
  | { kind: "succeeded"; providerReference: string }
  | { kind: "declined"; reason: string };

export interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeOutcome>;
  refund(providerReference: string, amount: Money): Promise<void>;
}

// @shop/payments-stripe: unstable and concrete
import type { ChargeOutcome, ChargeRequest, Money, PaymentGateway } from "@shop/payments-api";

export class StripeGateway implements PaymentGateway {
  constructor(private readonly apiKey: string, private readonly baseUrl = "https://api.stripe.com") {}

  async charge(request: ChargeRequest): Promise<ChargeOutcome> {
    const response = await fetch(`${this.baseUrl}/v1/payment_intents`, {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}`, "idempotency-key": request.orderId },
      body: new URLSearchParams({
        amount: String(request.amount.amountMinor),
        currency: request.amount.currency.toLowerCase(),
        payment_method: request.customerToken,
        confirm: "true",
      }),
    });
    const body = (await response.json()) as { id?: string; error?: { message: string } };
    return body.id ? { kind: "succeeded", providerReference: body.id } : { kind: "declined", reason: body.error?.message ?? "unknown" };
  }

  async refund(providerReference: string, amount: Money): Promise<void> {
    await fetch(`${this.baseUrl}/v1/refunds`, {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}` },
      body: new URLSearchParams({ payment_intent: providerReference, amount: String(amount.amountMinor) }),
    });
  }
}
```

إضافة مزوّد ثانٍ تعني إضافة حزمة غير مستقرة جديدة. وتبقى `@shop/payments-api` وكل ما يعتمد عليها دون مساس. ويتبع إصلاح `@shop/db-schema` الشكل نفسه: انقل الاستعلامات التي يحتاجها المجال خلف واجهات مستودعات تملكها `@shop/orders-domain`، ودع حزمة `@shop/orders-postgres` ملموسة تطبّقها، فيصبح المخطط الملموس ورقة لا تعتمد عليها إلا المحوّلات.

## متى تستخدمه

- حين تقسم قاعدة شيفرة إلى مكوّنات تُبنى أو تُصدر منفصلة (حزم مساحات عمل، أو مكتبات، أو خدمات تتشارك حزمة عميل) وتحتاج إلى تقرير ما يذهب أين.
- حين تصبح حزمة مشتركة شيئًا لا يجرؤ أحد على لمسه، وتريد فهم السبب وما الذي تستخرجه.
- حين تراجع رسم تبعيات وتريد إشارة رخيصة موضوعية لأين ينبغي أن يذهب الاهتمام التصميمي أولًا.
- حين تصمم نقطة إضافة أو توسيع ستبني عليها أطراف ثالثة، ويجب أن تبقى مستقرة لسنوات.
- حين تطبّق مبدأ عكس التبعية على المستوى المعماري وتريد التحقق من أن العكس حدث فعلًا.

## متى لا تستخدمه

- داخل وحدة صغيرة واحدة أو سكربت قصير العمر، حيث لا حدود مكوّنات لموازنتها.
- للأسس الملموسة غير المتقلبة مثل بيئة تشغيل لغة، أو مكتبة تواريخ، أو نوع مال لم يتغير منذ سنوات. فكون الشيفرة ملموسة ومستقرة غير ضار حين لا تتغير.
- هدفًا للتحسين. فدفع كل حزمة إلى D = 0 بإضافة واجهات لا يحتاجها أحد ينشئ منطقة عدم الجدوى عمدًا.
- حين يكون الفريق ما زال يكتشف المجال وتتحرك حدود المكوّنات أسبوعيًا. قِس لاحقًا، بمجرد أن يستقر الشكل.

## تطبيق المبدأ

1. **ارسم رسم المكوّنات.** تستطيع أغلب المنظومات إنتاج واحد: بيانات مساحات العمل، وماسحات الاستيراد مثل dependency-cruiser أو Madge لـTypeScript، وNDepend لـ.NET، وJDepend لـJava. تحتاج إلى الوارد، والصادر، وعدّ للأنواع المجردة مقابل الملموسة.
2. **احسب I وA وD.** رتّب حسب D وانظر إلى الأعلى منها. وتجاهل أي شيء تعرف أنه غير متقلب.
3. **لمكوّن في منطقة الألم**، اسأل ما الذي يتغير فيه. استخرج السياسة المستقرة إلى واجهات في ذلك المكوّن (أو في مكوّن مجرد جديد)، وادفع الشيفرة الملموسة المتقلبة إلى مكوّن جديد أقل اعتمادًا عليه يطبّقها. وينتقل المعتمدون إلى الواجهات.
4. **لمكوّن في منطقة عدم الجدوى**، إما احذف التجريدات غير المستخدمة أو ادمجها في المكوّن الذي يستخدمها.
5. **افحص الاتجاه بمبدأ التبعيات المستقرة.** بعد التغيير، ينبغي أن تشير كل تبعية من مكوّن أقل استقرارًا إلى مكوّن أكثر استقرارًا. فإن اعتمد مكوّن مجرد على مكوّن ملموس، فالتجريد يتسرب.
6. **تتبّع D مع الوقت.** فخط اتجاه في التكامل المستمر يلتقط الانجراف قبل أن يشعر أحد بالألم بوقت طويل.

## سوء التطبيق والحدود

المقاييس خشنة. فعدّ الأصناف يعامل واجهة من عشرة أسطر وصنفًا مجردًا من ألفي سطر بالتساوي، والأسماء البديلة للأنواع، والدوال، والوحدات في TypeScript لا تُطابق «الصنف المجرد» بدقة. استخدم الأرقام لبدء محادثة، لا لإنهائها.

الاستقرار بمعنى مارتن يتجاهل عدد مرات تغيّر الشيفرة فعلًا. فالحزمة ذات الوارد المرتفع التي لا تتغير أبدًا ليست مشكلة؛ والحزمة ذات الوارد المتواضع التي تتغير كل دورة عمل قد تكون كذلك. وجمع مقاييس الرسم مع تكرار التغيير من التحكم في الإصدارات (كم مرة تُلمس كل حزمة) يعطي صورة أفضل بكثير.

قد يدفع المبدأ الفرق أيضًا نحو التجريد التخميني: واجهة لكل صنف «لأن الحزمة مستقرة». وتلك الكلفة حقيقية، في اللاتوجيه، والتنقل الأصعب، والاختبارات التي تحاكي كل شيء. انظر [لن تحتاج إليه](../لن-تحتاج-إليه/). وينبغي أن تأتي التجريدات من حاجة فعلية لتنويع السلوك، تُكتشف عادةً حين يصل التطبيق الثاني.

أخيرًا، يتعلق SAP بتبعيات وقت الترجمة ووقت الإصدار. ولا يقول شيئًا مباشرة عن الاقتران وقت التشغيل بين الخدمات، حيث تُبقى الواجهة البرمجية «المستقرة» مستقرة بالإصدارات والعقود لا بالواجهات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يمكن توسيع المكوّنات واسعة الاستخدام دون تحريرها | واجهات ولاتوجيه أكثر، فالشيفرة أصعب تتبعًا |
| يقدّم إشارة موضوعية قابلة للأتمتة (المسافة عن التسلسل الرئيسي) | المقاييس خشنة وسهلة التلاعب أو سوء القراءة |
| يركّز التقلب في مكوّنات أوراق رخيصة التغيير | يتطلب جذر تركيب لتوصيل التطبيقات الملموسة بالتجريدات |
| يجعل النية المعمارية مرئية في رسم الحزم | يشجع التجريد المبكر إن طُبّق قاعدةً لا أداة تشخيص |

التوتر المحوري بين المرونة والمباشرة. تشتري لك التجريدات حرية تغيير السلوك دون لمس شيفرة واسعة الاستخدام، وتكلّفك طبقة لاتوجيه كلما قرأها أحد. ويخبرك SAP أين تستحق تلك الكلفة الدفع: في المكوّنات التي يعتمد عليها كل شيء والتي ما زالت تتغير. وفي كل مكان آخر، الشيفرة الملموسة العادية عادةً الخيار الأفضل.

## أنماط ذات صلة

- [مبدأ التبعيات المستقرة](../مبدأ-التبعيات-المستقرة/): يعرّف الاستقرار ويشترط أن تشير التبعيات نحوه؛ ويضيف SAP أن المكوّنات المستقرة ينبغي أن تكون مجردة.
- [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/): أول مبادئ الاقتران؛ ومقاييس الاستقرار لا معنى لها إلا على رسم بلا دورات.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): SDP مع SAP معًا هما DIP مطبّقًا على المكوّنات.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): سبب إمكان توسيع المكوّنات المجردة دون تعديل.
- [مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/): يقرر أي الأصناف تتغير معًا وبالتالي تتشارك مكوّنًا.
- [الإضافة](../الإضافة/): مضيف مجرد مستقر مع إضافات ملموسة غير مستقرة هو SAP في أنقى أشكاله.
- [الاقتران المنخفض](../الاقتران-المنخفض/): الهدف الأوسع الذي تساعد هذه المقاييس على قياسه.

## المراجع وقراءات إضافية

- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017، الفصل 14، «Component Coupling». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. يقدّم مبادئ الحزم ومقاييسها. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin، «Stability»، *C++ Report*، 1997.
- Robert C. Martin، «Granularity»، *C++ Report*، 1996.
- Robert C. Martin، «OO Design Quality Metrics: An Analysis of Dependencies»، 1994. الورقة المبكرة التي اقترحت عدم الاستقرار، والتجريدية، والتسلسل الرئيسي.
- ويكيبيديا، «Software package metrics». <https://en.wikipedia.org/wiki/Software_package_metrics>
- ويكيبيديا، «Package principles». <https://en.wikipedia.org/wiki/Package_principles>
- Adam Tornhill، *Your Code as a Crime Scene*، Pragmatic Bookshelf، 2015. يجمع تكرار التغيير من التحكم في الإصدارات مع التحليل البنيوي، مكمّل مفيد لمقاييس الاستقرار.
