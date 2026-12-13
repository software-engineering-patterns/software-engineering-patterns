---
title: المعمارية الموجهة بالخدمات
slug: المعمارية-الموجهة-بالخدمات
category: architecture
kind: pattern
summary: اكشف قدرات عمل المؤسسة خدماتٍ قابلة لإعادة الاستخدام موصوفة بعقود، تركّبها التطبيقات، عادةً عبر بنية تكامل مشتركة.
aliases:
  - المعمارية الموجهة بالخدمات
  - SOA
  - Service-Oriented Architecture
tags:
  - architecture-style
  - enterprise-integration
  - service-contracts
  - distributed-systems
related:
  - معمارية-الخدمات-المصغرة
  - ناقل-الرسائل
  - نموذج-البيانات-القياسي
  - وسيط-الرسائل
  - خدمة-المضيف-المفتوح
  - اللغة-المنشورة
  - التنسيق-المركزي
  - الكتلة-الأحادية-الموزعة
---
# المعمارية الموجهة بالخدمات

## ملخص

تنظّم المعمارية الموجهة بالخدمات (SOA) برمجيات المؤسسة مجموعةً من الخدمات، تكشف كلٌّ منها قدرة عمل (البحث عن عميل، أو فحص الائتمان، أو حجز شحنة) عبر عقد رسمي. ثم تُجمَّع التطبيقات بتركيب تلك الخدمات بدلًا من إعادة تطبيق المنطق، عادةً بطبقة تكامل مثل ناقل الخدمات المؤسسي لتوجيه الرسائل وترجمتها. وهي سلف الخدمات المصغرة، وتبقى طريقة سليمة لتكامل أنظمة كبيرة كثيرة لا تتحكم فيها بالكامل.

## أسماء أخرى

SOA. بُنيت برامج SOA كثيرة في العقد الأول من الألفية على معايير خدمات الويب (SOAP، وWSDL، وWS-*)، وكثيرًا ما تُستخدم المصطلحات بالتبادل، رغم أن الأسلوب لا يتطلب تلك التقنيات.

## الغرض

تحويل قدرات العمل المحبوسة داخل تطبيقات منفصلة إلى خدمات مشتركة، موصوفة جيدًا، قابلة للتشغيل البيني، حتى تستطيع عمليات العمل الجديدة إعادة استخدامها عبر المؤسسة بدلًا من تكرار المنطق والبيانات في كل تطبيق.

## المشكلة

خذ شركة تأمين بعد عشرين عامًا من النمو واستحواذين. لديها نظام وثائق على حاسوب مركزي، ومنتج تجاري لإدارة علاقات العملاء (CRM)، وحزمة فوترة مشتراة من مورّد، وثلاث بوابات ويب مبنية منفصلة للوكلاء، والسماسرة، والعملاء. وتحتاج كل بوابة إلى البحث عن عميل، وعرض وثائقه، وتلقي دفعة.

اليوم تفعل كل بوابة هذا بطريقتها. تقرأ بوابة الوكلاء الحاسوب المركزي عبر محوّل كشط الشاشات، وتستعلم بوابة السماسرة نسخة ليلية من قاعدة بيانات CRM، وتستدعي بوابة العملاء الواجهة البرمجية المملوكة لحزمة الفوترة. و«العميل» له ثلاثة أشكال مختلفة ومعرّفان مختلفان. وحين تغيّر الشركة قواعد فحص الائتمان، تحدّث ثلاث قواعد شيفرة وتفوّت واحدة. وسيكون تطبيق جوال جديد التكامل الرابع للمنطق نفسه.

لا تستطيع الشركة استبدال هذه الأنظمة؛ فهي تعمل ومكلفة. وما تحتاجه طريقة واحدة لسؤال «من هذا العميل، وماذا يملك؟» يستطيع كل تطبيق استخدامها، بغض النظر عن أي نظام يحمل الإجابة.

## السياق والقوى المؤثرة

- **أنظمة متنوعة.** يجب أن تعمل منصات، ولغات، ومورّدون، وصيغ بيانات مختلفة معًا، وكثير منها لا يمكن تغييره.
- **منطق عمل مكرر.** القاعدة نفسها (فحص الائتمان، والتحقق من العناوين، والتسعير) مطبقة في عدة أماكن وتنحرف.
- **إعادة الاستخدام قيّمة، ومكلفة.** توفّر الخدمة المشتركة التكرار، ثم يعتمد كل مستهلك على توافرها وجدول إصداراتها.
- **الحوكمة.** تريد المؤسسة أمنًا، وتدقيقًا، وعقودًا متسقة عبر الأنظمة، ما يدفع نحو التحكم المركزي.
- **رشاقة العمل.** تريد القيادة بناء عمليات جديدة بتركيب القدرات الموجودة بدلًا من مشاريع جديدة في كل مرة.
- **الحدود التنظيمية.** تعبر الخدمات خطوط الأقسام، فالملكية والتمويل صعبان بقدر التقنية.

## الحل

حدّد قدرات العمل التي تحتاجها المؤسسة واكشف كلًّا منها خدمةً بعقد رسمي محايد تقنيًا. ويعتمد المستهلكون على العقد، لا على النظام خلفه. وتلخّص مبادئ التوجه بالخدمات عند توماس إرل أهداف التصميم: عقود خدمة موحدة، واقتران فضفاض، وتجريد (أخفِ التطبيق)، وقابلية إعادة الاستخدام، واستقلالية، وانعدام الحالة، وقابلية الاكتشاف، وقابلية التركيب.

كثيرًا ما تكون الخدمات في SOA طبقات:

- **خدمات الكيانات** تكشف كيانات العمل الأساسية (العميل، والوثيقة، والمنتج) وتُصمم لإعادة الاستخدام.
- **خدمات المهام** تطبّق عملية عمل محددة بتركيب خدمات الكيانات.
- **خدمات المرافق** توفّر قدرات عابرة مثل الإشعار، أو التسجيل، أو توليد المستندات.

المشاركون:

- **مزوّد الخدمة**: يغلّف نظامًا (ربما قديمًا) ويطبّق عقدًا.
- **عقد الخدمة**: تعريف الواجهة، وأنواع البيانات، والسياسات، المعبَّر عنها تاريخيًا بـ[WSDL](https://en.wikipedia.org/wiki/Web_Services_Description_Language) وXML Schema، واليوم كثيرًا بـOpenAPI أو سجل مخططات.
- **مستهلك الخدمة**: تطبيق أو خدمة أخرى تستدعي العقد.
- **طبقة التكامل**: كثيرًا ما تكون [ناقل خدمات مؤسسي](https://en.wikipedia.org/wiki/Enterprise_service_bus) (ESB) يوجّه الرسائل، ويحوّلها، ويؤمّنها. وبمصطلحات الفهرس يجمع [ناقل الرسائل](../ناقل-الرسائل/)، و[وسيط الرسائل](../وسيط-الرسائل/)، و[مترجم الرسائل](../مترجم-الرسائل/).
- **سجل الخدمات**: حيث يكتشف المستهلكون الخدمات المتاحة وعقودها.
- **النموذج القياسي**: تمثيل مشترك على مستوى المؤسسة للكيانات الأساسية، [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/)، تُترجم إليه صيغة كل مزوّد الأصلية.

تتشارك SOA و[معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/) فكرة الخدمات خلف العقود، وتختلفان في التركيز. تهدف SOA إلى إعادة الاستخدام والتكامل على مستوى المؤسسة، وتقبل البنية التحتية المشتركة ونماذج البيانات المشتركة، وكثيرًا ما تضع منطق العمل في الناقل. وتهدف الخدمات المصغرة إلى قابلية النشر المستقل لفرق منتج واحد، وتفضّل «نقاط نهاية ذكية وأنابيب بكماء»، وتمنح كل خدمة بياناتها. ولاحظ مارتن فاولر مبكرًا أن «SOA» عنت أشياء كثيرة جدًا حتى إن المصطلح وحده لا يخبرك بالكثير؛ فحين يقول أحدهم SOA، اسأله أي هذه الأهداف يقصد.

## البنية

```mermaid
flowchart TB
    subgraph Consumers
        AP[Agent portal]
        CP[Customer portal]
        MA[Mobile app]
    end
    ESB[[Enterprise service bus: routing, transformation, security]]
    REG[(Service registry)]
    subgraph Providers
        CS[Customer entity service] --> CRM[(CRM product)]
        PS[Policy entity service] --> MF[(Mainframe)]
        BS[Billing entity service] --> BP[(Billing package)]
        QS[Quote task service]
    end
    AP --> ESB
    CP --> ESB
    MA --> ESB
    ESB --> CS
    ESB --> PS
    ESB --> BS
    ESB --> QS
    QS --> ESB
    ESB -.-> REG
```

يرسل المستهلكون الطلبات بالصيغة القياسية إلى الناقل. ويبحث الناقل عن المزوّد في السجل، ويفرض سياسة الأمن، ويحوّل الرسالة القياسية إلى صيغة المزوّد، ويوجّهها. وتغلّف خدمات الكيانات أنظمة السجل. وخدمة مهمة التسعير نفسها مستهلك: تركّب خدمتَي العميل والوثيقة عبر الناقل لتطبيق عملية عمل.

## مثال

تعرض TypeScript أدناه الأفكار الأساسية على مستوى التطبيق: عقد قياسي يستخدمه كل مستهلك، ومحوّل مزوّد يترجم سجل CRM قديمًا إلى ذلك العقد، وسجل خدمات صغير ومستدعٍ يقومان مقام الناقل. وسيعالج ESB حقيقي أيضًا النقل، وإعادات المحاولة، والسياسة.

```typescript
// Canonical data model: the enterprise-wide shape of a customer.
interface CanonicalCustomer {
  customerId: string;          // enterprise identifier
  legalName: string;
  email: string | null;
  postalAddress: { line1: string; city: string; region: string; postalCode: string; country: string };
  segment: "individual" | "business";
}

// The service contract consumers depend on. Version is part of the name.
interface CustomerServiceV1 {
  getCustomer(request: { customerId: string }): Promise<CanonicalCustomer>;
  findByEmail(request: { email: string }): Promise<CanonicalCustomer[]>;
}

// What the vendor CRM actually returns.
interface CrmContactRecord {
  CONTACT_NO: string;
  NAME_1: string;
  NAME_2?: string;
  EMAIL_ADDR?: string;
  ADDR: { STREET: string; TOWN: string; STATE: string; ZIP: string; CTRY: string };
  ACCT_TYPE: "P" | "C"; // person or company
}

interface CrmClient {
  fetchContact(contactNo: string): Promise<CrmContactRecord | undefined>;
  searchContacts(field: "EMAIL_ADDR", value: string): Promise<CrmContactRecord[]>;
}

class ServiceFault extends Error {
  constructor(public readonly code: "NOT_FOUND" | "UNAVAILABLE" | "INVALID_REQUEST", message: string) {
    super(message);
    this.name = "ServiceFault";
  }
}

// Provider: implements the contract by translating to and from the CRM.
class CrmCustomerProvider implements CustomerServiceV1 {
  constructor(private readonly crm: CrmClient, private readonly idPrefix = "CRM-") {}

  async getCustomer({ customerId }: { customerId: string }): Promise<CanonicalCustomer> {
    if (!customerId.startsWith(this.idPrefix)) throw new ServiceFault("INVALID_REQUEST", "Unknown id namespace");
    const record = await this.crm.fetchContact(customerId.slice(this.idPrefix.length));
    if (!record) throw new ServiceFault("NOT_FOUND", `No customer ${customerId}`);
    return this.toCanonical(record);
  }

  async findByEmail({ email }: { email: string }): Promise<CanonicalCustomer[]> {
    const records = await this.crm.searchContacts("EMAIL_ADDR", email.trim().toLowerCase());
    return records.map((r) => this.toCanonical(r));
  }

  private toCanonical(r: CrmContactRecord): CanonicalCustomer {
    return {
      customerId: this.idPrefix + r.CONTACT_NO,
      legalName: [r.NAME_1, r.NAME_2].filter(Boolean).join(" "),
      email: r.EMAIL_ADDR?.toLowerCase() ?? null,
      postalAddress: {
        line1: r.ADDR.STREET, city: r.ADDR.TOWN, region: r.ADDR.STATE,
        postalCode: r.ADDR.ZIP, country: r.ADDR.CTRY,
      },
      segment: r.ACCT_TYPE === "C" ? "business" : "individual",
    };
  }
}
```

يؤدي السجل دور الناقل في فصل المستهلكين عن موقع المزوّد وتطبيق السياسة المشتركة:

```typescript
interface ServiceContracts {
  "customer/v1": CustomerServiceV1;
}

interface CallContext { callerId: string; correlationId: string; scopes: readonly string[] }

class ServiceRegistry {
  private readonly providers = new Map<keyof ServiceContracts, ServiceContracts[keyof ServiceContracts]>();

  register<K extends keyof ServiceContracts>(name: K, provider: ServiceContracts[K]): void {
    this.providers.set(name, provider);
  }

  resolve<K extends keyof ServiceContracts>(name: K, ctx: CallContext): ServiceContracts[K] {
    if (!ctx.scopes.includes(name)) throw new ServiceFault("INVALID_REQUEST", `${ctx.callerId} may not call ${name}`);
    const provider = this.providers.get(name) as ServiceContracts[K] | undefined;
    if (!provider) throw new ServiceFault("UNAVAILABLE", `No provider registered for ${name}`);
    console.info(JSON.stringify({ event: "service-call", service: name, caller: ctx.callerId, correlationId: ctx.correlationId }));
    return provider;
  }
}

// Wiring, done once by the integration team.
declare const crmClient: CrmClient;
const registry = new ServiceRegistry();
registry.register("customer/v1", new CrmCustomerProvider(crmClient));

// A consumer: the agent portal knows the contract, not the CRM.
async function showCustomerHeader(customerId: string): Promise<string> {
  const customers = registry.resolve("customer/v1", {
    callerId: "agent-portal",
    correlationId: crypto.randomUUID(),
    scopes: ["customer/v1"],
  });
  const c = await customers.getCustomer({ customerId });
  return `${c.legalName} (${c.segment}), ${c.postalAddress.city}, ${c.postalAddress.region}`;
}
```

إن نقلت الشركة لاحقًا العملاء من CRM إلى منصة جديدة، تكتب مزوّدًا جديدًا لـ`customer/v1` وتغيّر تسجيلًا واحدًا. ولا تتغير أي بوابة. وتلك القابلية للاستبدال، مع مكان واحد للأمن والتدقيق، هي ما تشتريه SOA.

## متى تستخدمه

- حين يجب أن تدمج أنظمة موجودة كثيرة متنوعة (برمجيات جاهزة، وحواسيب مركزية، ومنصات شركات مستحوذ عليها) لا تستطيع إعادة كتابتها.
- حين تتكرر قدرة العمل نفسها عبر التطبيقات وتريد تطبيقًا واحدًا محكومًا.
- حين تحتاج عدة قنوات (الويب، والجوال، والشركاء، ومركز الاتصال) القدرات نفسها.
- حين تحتاج إلى سياسة عابرة متسقة: المصادقة، والتدقيق، والأمن على مستوى الرسائل، والتسجيل التنظيمي عبر الأنظمة.
- حين يستهلك الشركاء أو الأقسام الأخرى قدراتك ويحتاجون إلى عقود مستقرة، موثقة، مرقّمة الإصدار، أي [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) بـ[اللغة المنشورة](../اللغة-المنشورة/).

## متى لا تستخدمه

- حين تبني منتجًا واحدًا مع حفنة فرق تريد النشر باستقلال. فـ[معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/) أو [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/) أنسب، دون بنية تكامل مركزية.
- حين ستصبح طبقة التكامل المكان الذي يعيش فيه منطق العمل. فالناقل الممتلئ بنصوص التنسيق والتحويلات يصبح عنق زجاجة يملكه فريق واحد ونقطة إخفاق وحيدة.
- حين سيضطر نموذج قياسي على مستوى المؤسسة إلى إرضاء كل قسم دفعة واحدة. فالاتفاق على «عميل» واحد للمبيعات، والمطالبات، والفوترة قد يعطّل برنامجًا لسنوات؛ وتخطيطات [السياق المحدود](../السياق-المحدود/) كثيرًا ما تكون أرخص.
- حين تكون إعادة الاستخدام تخمينية. فتصميم خدمات كيانات عامة لمستهلكين غير موجودين بعد يضيف عقودًا وحوكمة دون مقابل.
- حين يهم زمن الاستجابة المنخفض وستُستدعى الخدمات في سلاسل متزامنة طويلة عبر محور مركزي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تدمج الأنظمة القديمة والجاهزة دون إعادة كتابتها | قد يصبح الناقل المركزي والحوكمة عنق زجاجة للتسليم |
| تطبيق واحد لكل قدرة عمل، يُعاد استخدامه على نطاق واسع | تربط الخدمات المشتركة جداول إصدار مستهلكيها وتوافرهم |
| المستهلكون معزولون عن تقنية المزوّد وموقعه | النماذج القياسية بطيئة الاتفاق وتصبح القاسم المشترك الأدنى |
| أمن، وتدقيق، ومراقبة موحدة في طبقة التكامل | المعايير والأدوات الثقيلة (تاريخيًا SOAP وWS-*) تضيف كلفة وزمن استجابة |
| تجعل العقود القدرات قابلة للاكتشاف للمؤسسة الأوسع | المنطق في الناقل صعب الاختبار، والإصدار، والملكية |

التوتر المحوري بين إعادة الاستخدام والاستقلالية. تراهن SOA على أن مشاركة القدرات والنماذج عبر المؤسسة تقلل التكرار وعدم الاتساق، وهذا ما تفعله. والكلفة أن كل خدمة مشتركة وكل مخطط مشترك يصبح نقطة تنسيق: تغييره يعني التفاوض مع كل مستهلكيه. وعانت مبادرات SOA كثيرة من كلفة التنسيق هذه أكثر من التقنية، وكانت الخدمات المصغرة جزئيًا ردة فعل عليها. اختر SOA حيث يكون التكامل عبر الحدود التنظيمية المشكلة الحقيقية، وأبقِ الناقل رقيقًا (التوجيه، والتحويل، والأمن، لا قواعد العمل)، ودع العقود لا قواعد البيانات المشتركة تحمل الاقتران.

## ملاحظات التنفيذ

- **صمّم العقود أولًا.** اتفق على العقد، وأخطائه، وإصداره قبل تطبيق المزوّد. فتصميم العقد أولًا يمنع دواخل المزوّد من التسرب.
- **رقّم الإصدار صراحةً.** ضع الإصدار في اسم الخدمة أو فضاء أسمائها، وشغّل الإصدارات القديمة والجديدة جنبًا إلى جنب، وتقاعد القديمة وفق جدول منشور (انظر [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/) و[إيقاف واجهة برمجة التطبيقات](../إيقاف-واجهة-برمجة-التطبيقات/)).
- **أبقِ الناقل «أبكم» حيث تستطيع.** التوجيه، والجسر بين البروتوكولات، وترجمة الصيغ تنتمي إلى طبقة التكامل؛ وقواعد التسعير وسير عمل الموافقات لا. وحين تحتاج عملية إلى تنسيق، اجعلها خدمة مهمة صريحة أو [التنسيق المركزي](../التنسيق-المركزي/) بمالكها واختباراتها.
- **راقب الحبيبية.** الخدمات دقيقة الحبيبات المستدعاة في سلاسل متزامنة طويلة تضاعف زمن الاستجابة والإخفاق. والعمليات الخشنة على طريقة المستندات («اجلب ملخص العميل») تنتقل أفضل من الثرثارة.
- **لا تتشارك قواعد البيانات خلف الخدمات.** إن قرأت خدمتان الجداول نفسها، فالعقد زخرفي ولديك [الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/) بخطوات إضافية.
- **خصّص ميزانية للحوكمة.** السجل الذي لا يصونه أحد والعقود التي لا يراجعها أحد تتحلل سريعًا. عيّن مالكين لكل خدمة.

## استخدامات معروفة

- بُنيت منتجات ناقل الخدمات المؤسسي مثل MuleSoft Anypoint، وIBM App Connect (سابقًا Integration Bus)، وOracle Service Bus، وApache ServiceMix وWSO2 Enterprise Integrator مفتوحتَي المصدر لتكامل SOA.
- تبنّت البنوك، وشركات التأمين، وشركات الاتصالات، والجهات الحكومية SOA على نطاق واسع في العقد الأول من الألفية لدمج الأنظمة الأساسية.
- كثيرًا ما يُستشهد بتحول Amazon في أوائل الألفية إلى اشتراط أن تكشف الفرق الوظائف عبر واجهات الخدمات فقط، كما وصفته مذكرة «المنصات» لستيف ييغ عام 2011 الواسعة الانتشار، تفويضًا مؤثرًا موجهًا بالخدمات.

## أنماط ذات صلة

- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): الأسلوب الخلف؛ خدمات أصغر قابلة للنشر المستقل ببياناتها وبنية تحتية خفيفة.
- [ناقل الرسائل](../ناقل-الرسائل/): العمود الفقري للتكامل الذي يطبّقه ESB.
- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): صيغة الرسائل المشتركة التي تتبناها برامج SOA عادةً.
- [وسيط الرسائل](../وسيط-الرسائل/): التوجيه والتحويل المركزيان، إحدى مهام ESB.
- [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) و[اللغة المنشورة](../اللغة-المنشورة/): نظرة التصميم الموجه بالنطاق إلى عقد خدمة محدد جيدًا.
- [التنسيق المركزي](../التنسيق-المركزي/): كيف تركّب خدمات المهام خدمات الكيانات.
- [الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/): ما تصبحه SOA حين تتشارك الخدمات قواعد البيانات أو يجب إصدارها معًا.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): الترجمة التي يجريها محوّل المزوّد حول نظام قديم.

## المراجع وقراءات إضافية

- Thomas Erl، *SOA Design Patterns*، Prentice Hall، 2009. <https://www.informit.com/store/soa-design-patterns-9780136135166>
- Thomas Erl، *Service-Oriented Architecture: Concepts, Technology, and Design*، Prentice Hall، 2005.
- Thomas Erl، *SOA Principles of Service Design*، Prentice Hall، 2007. مصدر مبادئ التوجه بالخدمات الملخصة أعلاه.
- OASIS، «Reference Model for Service Oriented Architecture 1.0»، معيار OASIS، 2006. <https://docs.oasis-open.org/soa-rm/v1.0/soa-rm.pdf>
- Martin Fowler، «ServiceOrientedAmbiguity»، martinfowler.com، 2005. <https://martinfowler.com/bliki/ServiceOrientedAmbiguity.html>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. <https://www.enterpriseintegrationpatterns.com/>
- Mark Richards وNeal Ford، *Fundamentals of Software Architecture*، O'Reilly Media، 2020. يتضمن فصلًا عن المعمارية الموجهة بالخدمات المقودة بالتنسيق المركزي.
- James Lewis وMartin Fowler، «Microservices»، martinfowler.com، 2014. يناقش علاقة الخدمات المصغرة بـSOA. <https://martinfowler.com/articles/microservices.html>
- ويكيبيديا، «Service-oriented architecture». <https://en.wikipedia.org/wiki/Service-oriented_architecture>
