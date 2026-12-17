---
title: الممتثل
slug: الممتثل
category: domain-driven-design
kind: pattern
summary: حين لا يستوعبك فريق منبع وتكلف الترجمة أكثر مما توفر، اعتمد نموذج المنبع نموذجًا لك عن قصد وأنفق جهدك في مكان آخر.
aliases:
  - الممتثل
  - Conformist
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - integration
related:
  - طبقة-مكافحة-الفساد
  - العميل-والمورّد
  - خدمة-المضيف-المفتوح
  - اللغة-المنشورة
  - خريطة-السياقات
  - السياق-المحدود
  - الطرق-المنفصلة
  - النواة-المشتركة
---
# الممتثل

## ملخص

الممتثل فريق مصب يعتمد عمدًا نموذج نظام منبع نموذجًا له، دون طبقة ترجمة. لا يملك فريق المنبع سببًا أو قدرة على تلبية احتياجات فريق المصب، فيتوقف فريق المصب عن مقاومة نموذج المنبع ويبني عليه مباشرة. ويقايض حرية التصميم بالبساطة والسرعة، وهو خيار تسجّله على [خريطة السياقات](../خريطة-السياقات/) لا شيء يحدث لك فحسب.

## الغرض

إزالة كلفة الترجمة بين نموذجين حين يكون نموذج المنبع جيدًا بما يكفي لأغراضك ولا تستطيع التأثير فيه، بقبول مفاهيم المنبع، وأسمائه، وبنيته لغةً لـ[السياق المحدود](../السياق-المحدود/) الخاص بك.

## المشكلة

لنفترض أنك تدير فريقًا صغيرًا يبني بوابة مرتجعات لبائع تجزئة إلكتروني. تعيش الطلبات، وبنودها، والشحنات، والمبالغ المستردة كلها في منصة تجارة كبيرة يملكها قسم آخر، أو اشتُريت من مورّد. وتعرض تلك المنصة واجهة برمجية بمفرداتها الخاصة: لـ`Order` عناصر `fulfillments`، ولكل تلبية `fulfillment_line_items`، والاسترداد `transaction` من نوع `refund` ملحقة بالطلب.

يرسم فريقك نموذجًا أنظف: تجميعة `Return` بـ`ReturnLines`، و`Parcel`، و`Reimbursement`. ولاستخدامه، ستحتاج ترجمة كل طلب وارد وكل استرداد صادر بين النموذجين. وتقدّر أسابيع من كود التعيين، زائد الاختبارات، زائد الصيانة المستمرة كلما أضافت المنصة حقلًا.

تطلب من فريق المنصة إضافة مفهوم «مرتجع» إلى واجهتهم البرمجية. فيرفضون بأدب: يخدمون عشرات المستهلكين، وبوابتك ثانوية، وخارطة طريقهم ممتلئة للعام القادم. وإن كانت منتج مورّد، فلن تحصل حتى على اجتماع.

الآن تواجه قرارًا حقيقيًا. تستطيع بناء [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) وامتلاك نموذجك، أو تستطيع قبول أن منظور المنصة للطلبات والمبالغ المستردة كافٍ تمامًا لبوابة مرتجعات واستخدامه ببساطة. والخيار الثاني هو نمط الممتثل.

## السياق والقوى المؤثرة

- **العلاقة أحادية الاتجاه.** لا يعتمد فريق المنبع عليك ولا حافز لديه للتغيير من أجلك. وعلاقة [العميل والمورّد](../العميل-والمورّد/)، حيث تشكّل احتياجاتك خارطة طريقهم، غير معروضة.
- **الترجمة مكلفة.** طبقة الترجمة كود يجب أن تكتبه، وتختبره، وتبقيه متماشيًا مع كل تغيير في المنبع. ولا تستحق إلا حين يشتري لك نموذجك الخاص شيئًا.
- **قد يكون نموذج المنبع جيدًا.** كثيرًا ما تشفّر المنصات الناضجة سنوات من معرفة النطاق. وقد يكون نموذجها أفضل مما سيخترعه فريقك في ربع سنة.
- **قد لا يكون سياقك استراتيجيًا.** إن كان نظام المصب قدرة داعمة أو عامة، فنادرًا ما تكون ميزتك التنافسية في نموذج مفصّل.
- **ينتشر الامتثال.** بمجرد أن تعتمد مفاهيم المنبع، تظهر في مخطط قاعدة بياناتك، ووسوم واجهة المستخدم، والمحادثات. وتغيير رأيك لاحقًا مكلف.
- **تصبح تغييرات المنبع تغييراتك.** دون طبقة ترجمة، يتموج كل تغيير كاسر في المنبع مباشرة إلى كودك.

## الحل

اختر، صراحة، اعتماد نموذج المنبع في سياقك المحدود. استخدم أسماء كيانات المنبع، ومعرّفاته، وعلاقاته [اللغة المشتركة](../اللغة-المشتركة/) خاصة بك لأجزاء النطاق التي تتشاركانها. واكتب منطقك فوق ذلك النموذج بدلًا من اختراع نموذج موازٍ.

قد يكون الامتثال كليًا أو جزئيًا. في الامتثال الكلي، أنواع نطاقك هي أنواع المنبع (كثيرًا ما تُولَّد من مخطط المنبع). وفي الامتثال الجزئي، تعتمد نموذج المنبع للمفاهيم المشتركة وتحتفظ بنموذجك فقط لمفاهيم لا يملكها المنبع إطلاقًا، مثل سبب الإرجاع أو نتيجة الفحص.

المشاركون:

- **سياق المنبع**: يملك النموذج وينشره، كثيرًا عبر [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) وأحيانًا [اللغة المنشورة](../اللغة-المنشورة/).
- **سياق المصب الممتثل**: يستهلك نموذج المنبع مباشرة ويوسّعه فقط بمفاهيم يفتقر إليها المنبع.
- **العميل الرقيق**: وحدة صغيرة تؤدي اهتمامات النقل (المصادقة، والترقيم، وإعادة المحاولة) دون إعادة تسمية البيانات أو إعادة تشكيلها.
- **مدخل خريطة السياقات**: سجل مكتوب بأن هذه العلاقة امتثال، ولماذا، وما الذي سيطلق إعادة النظر.

يؤطر Evans الخيار صمام تنفيس: حين لا يلاقيك المنبع في منتصف الطريق ولا تكون طبقة مكافحة الفساد مبررة، يزيل الامتثال تعقيد الترجمة بثمن ترك المنبع يشكّل تصميمك. والكلمة المفتاحية «عن قصد». تنجرف الفرق إلى الامتثال طوال الوقت؛ والنمط يتعلق باختياره بعينين مفتوحتين.

## البنية

```mermaid
flowchart LR
    subgraph Upstream["Commerce platform (upstream)"]
        API["Orders API<br/>Order, Fulfillment, Transaction"]
    end
    subgraph Downstream["Returns portal (conformist)"]
        Client["Thin client<br/>auth, paging, retries"]
        Logic["Return logic<br/>uses Order, Fulfillment as-is"]
        Own["Own concepts<br/>ReturnReason, Inspection"]
    end
    API -- "upstream model, unchanged" --> Client
    Client --> Logic
    Own --> Logic
```

تتدفق البيانات من واجهة المنبع البرمجية عبر عميل رقيق يتولى النقل فقط. ويعمل منطق الإرجاع على أنواع المنبع مباشرة. والأنواع الوحيدة التي يصممها فريق المصب بنفسه هي تلك لمفاهيم لا ينمذجها المنبع إطلاقًا. قارن هذا بطبقة مكافحة الفساد، حيث سيقبع مترجم بين العميل والمنطق ويعيد تشكيل كل نوع.

## مثال

تمتثل بوابة المرتجعات لنموذج طلبات منصة التجارة. وتعيد استخدام أنواع المنصة (معلنة هنا يدويًا؛ وعمليًا ستولّدها من مستند OpenAPI للمنصة) ولا تضيف إلا ما تفتقر إليه المنصة.

```typescript
// Upstream types, mirrored exactly. Field names stay in the platform's snake_case on purpose.
export interface PlatformLineItem {
  id: number;
  sku: string;
  title: string;
  quantity: number;
  price: string; // decimal string, as the platform sends it
}

export interface PlatformFulfillment {
  id: number;
  status: "pending" | "success" | "cancelled" | "failure";
  line_items: PlatformLineItem[];
  created_at: string;
}

export interface PlatformOrder {
  id: number;
  name: string; // human order number, for example "#1042"
  currency: string;
  fulfillments: PlatformFulfillment[];
}

export interface PlatformRefundRequest {
  order_id: number;
  note: string;
  refund_line_items: { line_item_id: number; quantity: number; restock_type: "return" | "no_restock" }[];
}

// Thin client: transport only, no renaming or reshaping.
export class CommercePlatformClient {
  constructor(private readonly baseUrl: string, private readonly token: string) {}

  async getOrder(orderId: number): Promise<PlatformOrder> {
    return this.request<PlatformOrder>(`/orders/${orderId}`);
  }

  async createRefund(refund: PlatformRefundRequest): Promise<{ id: number }> {
    return this.request<{ id: number }>(`/orders/${refund.order_id}/refunds`, {
      method: "POST",
      body: JSON.stringify({ refund }),
    });
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Commerce platform responded ${response.status} for ${path}`);
    return (await response.json()) as T;
  }
}
```

يتحدث منطق المصب لغة المنصة. ولا يصمم فريق المرتجعات إلا المفاهيم التي لا تملكها المنصة، سبب الإرجاع ونتيجة الفحص.

```typescript
// Concepts the upstream does not model: these are ours.
export type ReturnReason = "damaged" | "wrong_item" | "no_longer_needed" | "size_issue";
export type InspectionOutcome = "resellable" | "damaged_in_transit" | "customer_damage";

export interface ReturnRequest {
  orderId: number;
  lineItemId: number; // the platform's identifier, used as-is
  quantity: number;
  reason: ReturnReason;
}

export class ReturnWindowClosedError extends Error {}

const RETURN_WINDOW_DAYS = 30;

export class ReturnsService {
  constructor(private readonly platform: CommercePlatformClient, private readonly now: () => Date = () => new Date()) {}

  async approveReturn(request: ReturnRequest, inspection: InspectionOutcome): Promise<{ refundId: number }> {
    const order = await this.platform.getOrder(request.orderId);

    // Work directly with the upstream structure: fulfillments contain line items.
    const fulfillment = order.fulfillments.find(
      (f) => f.status === "success" && f.line_items.some((li) => li.id === request.lineItemId),
    );
    if (!fulfillment) throw new Error(`Line item ${request.lineItemId} was never shipped on order ${order.name}`);

    const ageDays = (this.now().getTime() - Date.parse(fulfillment.created_at)) / 86_400_000;
    if (ageDays > RETURN_WINDOW_DAYS) throw new ReturnWindowClosedError(`Order ${order.name} is outside the return window`);

    const refund = await this.platform.createRefund({
      order_id: order.id,
      note: `Return: ${request.reason}, inspection: ${inspection}`,
      refund_line_items: [
        {
          line_item_id: request.lineItemId,
          quantity: request.quantity,
          restock_type: inspection === "resellable" ? "return" : "no_restock",
        },
      ],
    });
    return { refundId: refund.id };
  }
}

// Usage
const service = new ReturnsService(new CommercePlatformClient("https://commerce.example.com/api/2024-10", "secret-token"));
await service.approveReturn({ orderId: 5012, lineItemId: 88123, quantity: 1, reason: "size_issue" }, "resellable");
```

لاحظ ما هو غائب: لا دوال تعيين `toDomain` أو `fromDomain`، ولا تجميعة `Return` موازية تظلل طلب المنصة. والكلفة مرئية أيضًا: إن أعادت المنصة تسمية `line_items` أو غيّرت `price` من سلسلة إلى كائن، يتغير هذا الكود. وتثبيت إصدار الواجهة البرمجية في عنوان URL الأساسي يشتري وقتًا، لا حصانة.

## متى تستخدمه

- حين لا يستطيع فريق المنبع أو لا يريد استيعاب احتياجاتك، مثلًا منتج مورّد، أو منصة مشتركة كبيرة، أو واجهة يعرّفها منظِّم.
- حين يكون نموذج المنبع نظيفًا إلى حد معقول ويلائم حالات استخدامك بما يكفي.
- حين يكون سياقك المحدود قدرة داعمة أو عامة، لا [النطاق الأساسي](../النطاق-الأساسي/) لديك.
- حين تتجاوز كلفة طبقة مكافحة الفساد (بناء الترجمات، واختبارها، وصيانتها) بوضوح فائدة نموذج مستقل.
- حين تحتاج الشحن بسرعة وتكون واجهة المنبع البرمجية مستقرة وذات إصدارات.
- حين يقدم المنبع [اللغة المنشورة](../اللغة-المنشورة/) موثقة جيدًا، فيعني الامتثال اعتماد معيار لا غرابة.

## متى لا تستخدمه

- حين يكون سياق المصب نطاقك الأساسي. فترك نموذج غيرك يشكّل منطقك الأثمن يتخلى عن الشيء الذي يُفترض أن تكون الأفضل فيه.
- حين يكون نموذج المنبع مربكًا، أو بشكل موروث، أو مليئًا بالحقول المحمّلة بمعانٍ متعددة. فالامتثال لفوضى ينشر الفوضى؛ استخدم [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/).
- حين تستطيع الحصول على تأثير حقيقي في المنبع. فاوض على علاقة [العميل والمورّد](../العميل-والمورّد/) بدلًا من ذلك.
- حين يتغير المنبع كثيرًا ودون إشعار، فيسبب الاقتران المباشر كسرًا مستمرًا.
- حين تعتمد على عدة منابع بنماذج متعارضة. فلا تستطيع الامتثال لها كلها في آن واحد.
- حين يقدم التكامل قيمة قليلة. فكّر في [الطرق المنفصلة](../الطرق-المنفصلة/) وأسقطه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا طبقة ترجمة لكتابتها، أو اختبارها، أو صيانتها | تصميمك مقيد بقرارات لا تتحكم فيها |
| تسليم أسرع، خاصة في البداية | تضرب تغييرات المنبع الكاسرة كودك مباشرة |
| مفردات مشتركة مع فريق المنبع وتوثيقه | قد تكون المفاهيم المهمة لك محرجة أو مفقودة في نموذج المنبع |
| يستفيد من معرفة النطاق المشفّرة أصلًا في المنبع | يصعب عكسه بمجرد انتشار نموذج المنبع عبر مخططك وواجهة المستخدم |
| علل أقل من أخطاء التعيين | قد يتحول بهدوء إلى اعتماد على مورّد ([الارتهان للمورّد](https://en.wikipedia.org/wiki/Vendor_lock-in)) |

التوتر المحوري الاستقلالية مقابل الجهد. يعطيك نموذج مستقل حرية التعبير عن نطاقك بدقة، لكنه يكلف طبقة ترجمة لا تتوقف أبدًا عن احتياج العناية. ويعيد إليك الامتثال ذلك الجهد لكنه يسلّم سلطة التصميم لمن لا يعرف احتياجاتك أو لا يهتم بها. والسؤال الحاسم أين تعيش قيمتك المميِّزة. إن كان سياق المصب سلعة، فامتثل وامضِ. وإن كان حيث تتنافس، فادفع ثمن الترجمة.

## ملاحظات التنفيذ

- **دوّنه.** سجّل علاقة الامتثال على خريطة السياقات مع السبب والشروط التي ستغيّرها («إن بدأنا تقديم الاستبدالات، فراجع»).
- **ولّد الأنواع.** حين ينشر المنبع مخططًا (OpenAPI، أو JSON Schema، أو Protocol Buffers)، ولّد أنواعك منه بدلًا من النسخ اليدوي. فالأنواع المنسوخة يدويًا تنجرف.
- **احتفظ بفاصل رقيق مع ذلك.** وحدة عميل صغيرة لاهتمامات النقل تكلف قليلًا وتعطيك مكانًا واحدًا لتقديم الترجمة لاحقًا إن تغيرت العلاقة.
- **ثبّت الإصدارات وراقب سجلات التغيير.** الامتثال لواجهة برمجية ذات إصدارات أكثر أمانًا بكثير من الامتثال لواجهة بلا إصدارات. واشترك في إشعارات الإهمال.
- **اقرأ بتسامح.** تجاهل الحقول التي لا تستخدمها حتى لا تكسرك تغييرات المنبع الإضافية (انظر [القارئ المتسامح](../القارئ-المتسامح/)).
- **اختبر مقابل العقد الحقيقي.** تلتقط اختبارات العقود أو الاستجابات المسجلة تغييرات المنبع قبل أن يلتقطها الإنتاج.
- **الامتثال الجزئي طبيعي.** امتثل في المفاهيم المشتركة، وامتلك المفاهيم التي لا يملكها المنبع. وأبقِ تلك المفاهيم المملوكة مفصولة بوضوح حتى لا يخلطها أحد بحقول المنبع.

## استخدامات معروفة

- تعتمد التطبيقات المبنية على منصات تجارة، أو إدارة علاقات عملاء (CRM)، أو تخطيط موارد مؤسسات (ERP) كبيرة عادةً نموذج كائنات المنصة (الطلبات، والحسابات، والفرص، والمواد) مباشرة، لأن أولئك الموردين لا يفصّلون نماذجهم لعملاء أفراد.
- تمتثل الفرق التي تتكامل مع شبكات الدفع أو السلطات الضريبية عادةً لصيغ الرسائل المعرّفة خارجيًا، إذ لا تفاوض مع المعيار.
- يصف Evans الامتثال استجابة شائعة، وحكيمة أحيانًا، حين يعتمد فريق على مكوّن جاهز كبير بنموذج سليم.

## أنماط ذات صلة

- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): البديل حين يضر نموذج المنبع بنموذجك؛ تترجم بدلًا من الامتثال.
- [العميل والمورّد](../العميل-والمورّد/): العلاقة التي تفضّلها، حيث يخطط المنبع لاحتياجاتك؛ والممتثل ما يبقى حين لا تتاح.
- [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/): المنبع الذي يقدم بروتوكولًا نظيفًا مستقرًا يجعل الامتثال أكثر أمانًا بكثير.
- [اللغة المنشورة](../اللغة-المنشورة/): الامتثال للغة مشتركة موثقة أقل خطرًا من الامتثال لنموذج مرتجل.
- [النواة المشتركة](../النواة-المشتركة/): يتشارك فريقان جزءًا من نموذج ويغيّرانه معًا؛ ويتشارك الممتثل النموذج لكن بلا رأي فيه.
- [الطرق المنفصلة](../الطرق-المنفصلة/): خيار عدم التكامل إطلاقًا، حين تكون قيمة التكامل منخفضة.
- [خريطة السياقات](../خريطة-السياقات/): حيث تُسجّل علاقة الامتثال.
- [السياق المحدود](../السياق-المحدود/): الحد الذي تختار استعارة لغته.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 14، «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 3، «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon، *Domain-Driven Design Distilled*، Addison-Wesley، 2016.
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly Media، 2021، الفصل 4، «Integrating Bounded Contexts». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- DDD Crew، المرجع والورقة المختصرة «Context Mapping». <https://github.com/ddd-crew/context-mapping>
- Microsoft، «Using domain analysis to model microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Martin Fowler، «BoundedContext»، martinfowler.com، 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- ويكيبيديا، «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
