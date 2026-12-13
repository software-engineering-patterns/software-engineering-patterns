---
title: मल्टीटेनेंसी
slug: मल्टीटेनेंसी
category: architecture
kind: pattern
summary: एक एप्लिकेशन के एक डिप्लॉयमेंट से कई ग्राहक संगठनों की सेवा करें, इन्फ्रास्ट्रक्चर साझा करते हुए हर टेनेंट के डेटा, कॉन्फ़िगरेशन और प्रदर्शन को अलग रखते हुए।
aliases:
  - मल्टीटेनेंसी
  - बहु-किरायेदारी
  - Multi-tenant architecture
  - Multi-tenancy
tags:
  - saas
  - isolation
  - data
  - cloud
related:
  - डिप्लॉयमेंट-स्टैम्प
  - शार्डिंग
  - सेल-आधारित-आर्किटेक्चर
  - नॉइज़ी-नेबर
  - थ्रॉटलिंग
  - बल्कहेड
  - फ़ेडरेटेड-आइडेंटिटी
  - शफ़ल-शार्डिंग
---
# मल्टीटेनेंसी

## सारांश

एक मल्टीटेनेंट एप्लिकेशन कई ग्राहकों, जिन्हें टेनेंट कहा जाता है, की साझा कोड और साझा इन्फ्रास्ट्रक्चर से सेवा करता है, जबकि हर टेनेंट को ऐसा महसूस कराता है मानो सिस्टम केवल उसका हो। केंद्रीय डिज़ाइन निर्णय यह है कि *कितना* साझा करना है: हर पंक्ति पर एक टेनेंट कॉलम वाले एक डेटाबेस से, हर टेनेंट के लिए एक डेटाबेस से होते हुए, हर टेनेंट के लिए एक पूरे स्टैक तक। साझाकरण की ओर हर क़दम लागत और संचालन प्रयास घटाता है; अलगाव की ओर हर क़दम अलगाव और हर-टेनेंट लचीलेपन को मज़बूत करता है।

## अन्य नाम

मल्टी-टेनेंट आर्किटेक्चर, मल्टी-टेनेंसी। इसका विपरीत, हर ग्राहक के लिए एक डिप्लॉयमेंट, आमतौर पर single-tenant कहलाता है।

## उद्देश्य

एक कोडबेस और एक संचालन प्रक्रिया के साथ, कई संगठनों के लिए एक प्रोडक्ट को किफ़ायती रूप से चलाएँ, किसी टेनेंट को दूसरे टेनेंट के डेटा और अनुभव को देखने, धीमा करने, या तोड़ने दिए बिना।

## समस्या

एक छोटी कंपनी लेखा फ़र्मों को इनवॉइसिंग सॉफ़्टवेयर बेचती है। इसके पहले दस ग्राहकों में से हर एक को अपना सर्वर, अपना डेटाबेस, और एप्लिकेशन की एक कॉपी मिली, हाथ से कॉन्फ़िगर की गई। यह काम करता था, और इसके बारे में तर्क करना सरल था।

400 ग्राहकों पर यह अब काम नहीं करता। एक सुरक्षा फ़िक्स का मतलब 400 डिप्लॉयमेंट है, और उनमें से कुछ ऐसे तरीकों से विफल होते हैं जो हर ग्राहक के लिए अलग हैं क्योंकि कॉपियाँ भटक गई हैं। अधिकांश सर्वर 3% उपयोग पर बैठे हैं, लेकिन हर एक फिर भी पैसा लेता है। एक नई फ़र्म को जोड़ने में एक सपोर्ट इंजीनियर को आधा दिन लगता है। ग्राहकों में रिपोर्टिंग, बिलिंग या प्रोडक्ट एनालिटिक्स के लिए, का मतलब 400 डेटाबेस क्वेरी करना है।

स्पष्ट सुधार, एक साझा डिप्लॉयमेंट, ऐसे नए प्रश्न उठाता है जिनका टीम को कभी उत्तर नहीं देना पड़ा। हर क्वेरी कैसे जानती है कि वह किस फ़र्म के इनवॉइस लौटा सकती है, और जब पहली बार एक डेवलपर फ़िल्टर भूल जाता है तो क्या होता है? एक फ़र्म के वर्ष-अंत बैच इम्पोर्ट को बाकी सबके लिए एप्लिकेशन धीमा करने से क्या रोकता है? आप एक बड़े एंटरप्राइज़ ग्राहक को उसका अपना डेटाबेस, जो उसका अनुबंध माँगता है, दो प्रोडक्ट बनाए रखे बिना कैसे देते हैं? आप एक फ़र्म का डेटा ग़लती से कुछ डिलीट करने के बाद, सबको रोलबैक किए बिना कैसे पुनर्स्थापित करते हैं?

## संदर्भ और प्रभावी कारक

- **लागत और संचालन साझाकरण के पक्ष में हैं।** एक डिप्लॉयमेंट, एक स्कीमा माइग्रेशन, और साझा क्षमता सैकड़ों कॉपियों से कहीं सस्ते हैं।
- **सुरक्षा और अनुपालन अलगाव के पक्ष में हैं।** टेनेंट के बीच एक डेटा रिसाव उन सबसे बुरी विफलताओं में से है जो एक [software as a service](https://en.wikipedia.org/wiki/Software_as_a_service) (SaaS) प्रोडक्ट की हो सकती हैं, और कुछ ग्राहक अनुबंध से समर्पित संसाधन या डेटा निवास माँगते हैं।
- **साझा संसाधनों पर प्रदर्शन अलगाव कठिन है।** एक व्यस्त टेनेंट दूसरों को भूखा रख सकता है, [नॉइज़ी नेबर](../नॉइज़ी-नेबर/) एंटी-पैटर्न।
- **टेनेंट भिन्न होते हैं।** एक पाँच-व्यक्ति फ़र्म और एक 5,000-व्यक्ति एंटरप्राइज़ अलग सीमाएँ, फ़ीचर, और कभी-कभी अलग अलगाव चाहते हैं।
- **हर-टेनेंट संचालन फिर भी होते हैं।** बैकअप, पुनर्स्थापना, निर्यात, स्तरों के बीच माइग्रेशन, और offboarding सभी को एक समय में एक टेनेंट के लिए काम करना होगा।
- **हर परत को सहमत होना होगा कि टेनेंट कौन है।** पहचान, रूटिंग, डेटा एक्सेस, कैशिंग, लॉगिंग, और बिलिंग सभी को एक ही टेनेंट संदर्भ चाहिए।

## समाधान

टेनेंट को एक प्रथम-श्रेणी अवधारणा बनाएँ जो पूरे सिस्टम में बहती है, और हर परत के लिए जानबूझकर एक टेनेंसी मॉडल चुनें।

डेटा के लिए आम मॉडल ये हैं:

- **Pooled (साझा स्कीमा)।** सभी टेनेंट टेबल साझा करते हैं; हर पंक्ति एक `tenant_id` ले जाती है, और हर क्वेरी उस पर फ़िल्टर करती है। संचालित करने में सबसे सस्ता और सरल, सबसे कमज़ोर अलगाव के साथ।
- **Bridge (साझा सर्वर पर हर टेनेंट के लिए स्कीमा या डेटाबेस)।** हर टेनेंट को अपना स्कीमा या डेटाबेस मिलता है, साझा डेटाबेस सर्वर पर होस्ट किया गया। मज़बूत अलगाव और आसान हर-टेनेंट पुनर्स्थापना, माइग्रेट करने के लिए कहीं अधिक ऑब्जेक्ट की लागत पर।
- **Silo (समर्पित स्टैक)।** एक टेनेंट को अपना डेटाबेस या अपना पूरा स्टैक मिलता है। सबसे मज़बूत अलगाव और लचीलापन, सबसे ऊँची लागत। अक्सर प्रीमियम स्तरों के लिए आरक्षित।

अधिकांश परिपक्व प्रोडक्ट इन्हें मिलाते हैं: लंबी पूँछ के लिए pooled, सबसे बड़े या सबसे विनियमित टेनेंट के लिए siloed, सभी एक ही कोड चलाते हुए।

प्रतिभागी ये हैं:

- **टेनेंट कैटलॉग**: टेनेंट, उनके प्लान, उनके अलगाव मॉडल, उनके क्षेत्र, और उनका डेटा कहाँ रहता है इसका आधिकारिक रिकॉर्ड।
- **टेनेंट समाधान**: एक विश्वसनीय स्रोत से हर रिक्वेस्ट के लिए टेनेंट स्थापित करता है, आमतौर पर एक सत्यापित पहचान टोकन में एक claim, अक्सर [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/) के ज़रिए जारी।
- **टेनेंट संदर्भ**: हल किए गए टेनेंट को रिक्वेस्ट के माध्यम से ले जाता है ताकि हर परत एक ही मान का उपयोग करे।
- **डेटा एक्सेस परत**: टेनेंट के डेटाबेस तक रूट करती है और टेनेंट फ़िल्टरिंग लागू करती है, आदर्श रूप से डेटाबेस [row-level security](https://en.wikipedia.org/wiki/Row-level_security) द्वारा समर्थित ताकि एक भूला हुआ फ़िल्टर बंद होकर विफल हो।
- **हर-टेनेंट सीमाएँ**: कोटा और [थ्रॉटलिंग](../थ्रॉटलिंग/) जो एक टेनेंट को साझा क्षमता उपभोग करने से रोकते हैं।

मल्टीटेनेंसी आर्किटेक्चरल लक्ष्य है; कई कैटलॉग पैटर्न इसे लागू करने में मदद करते हैं। [शार्डिंग](../शार्डिंग/) डेटा को डेटाबेस में विभाजित करता है, और टेनेंट id एक स्वाभाविक shard key है। [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/) पूरे स्टैक की कई स्वतंत्र कॉपियाँ चलाते हैं, हर एक टेनेंट के एक समूह को होस्ट करती है, जो विस्फोट दायरे को सीमित करता है और बाहर स्केल करता है। [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/) सख़्त अलगाव और रूटिंग के साथ वही विचार लागू करता है। [बल्कहेड](../बल्कहेड/) और [शफ़ल शार्डिंग](../शफ़ल-शार्डिंग/) एक दुर्व्यवहार करने वाले टेनेंट के प्रभाव को सीमित करते हैं।

## संरचना

```mermaid
flowchart LR
    U[User of tenant Acme] -->|token with tenant claim| API[Application]
    API --> RES[Tenant resolution]
    RES --> CAT[(Tenant catalog)]
    RES --> CTX[Tenant context]
    CTX --> Q[Per-tenant quota]
    CTX --> ROUTER[Data router]
    ROUTER -->|pooled tenants| POOL[(Shared database, row-level security)]
    ROUTER -->|enterprise tenant| DED[(Dedicated database)]
```

एक रिक्वेस्ट एक पहचान टोकन के साथ आती है। टेनेंट समाधान टेनेंट claim पढ़ता है, कैटलॉग में टेनेंट देखता है, और एक संदर्भ बनाता है जिसका बाकी रिक्वेस्ट उपयोग करती है। कोटा जाँच टेनेंट की प्लान सीमाएँ लागू करती है। डेटा राउटर टेनेंट का डेटाबेस चुनता है, pooled या समर्पित, और कनेक्शन पर टेनेंट सेट करता है ताकि row-level security हर क्वेरी को फ़िल्टर करे। राउटर के ऊपर का एप्लिकेशन कोड हर टेनेंट के लिए समान है।

## उदाहरण

एक इनवॉइसिंग सर्विस एक सत्यापित टोकन से टेनेंट हल करती है, प्लान सीमाएँ लागू करती है, और हर क्वेरी को एक ट्रांज़ैक्शन में चलाती है जो PostgreSQL को बताता है कि कौन सा टेनेंट सक्रिय है। डेटाबेस में एक row-level security नीति (कोड के बाद दिखाई गई) टेनेंट फ़िल्टर को एक परिपाटी के बजाय एक गारंटी बनाती है।

```typescript
type IsolationModel = "pooled" | "dedicated";
type Plan = "starter" | "business" | "enterprise";

interface TenantRecord {
  id: string;
  name: string;
  isolation: IsolationModel;
  databaseKey: string; // for example "pool-eu-1" or "dedicated-acme"
  plan: Plan;
  status: "active" | "suspended";
}

interface VerifiedToken {
  subject: string;
  tenantId: string; // claim set by the identity provider, never by the client
}

interface SqlClient {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  transaction<R>(fn: (tx: SqlClient) => Promise<R>): Promise<R>;
}

class TenantAccessError extends Error {}
class QuotaExceededError extends Error {}

interface TenantContext {
  readonly tenant: TenantRecord;
  readonly userId: string;
}

class TenantCatalog {
  constructor(private readonly records: ReadonlyMap<string, TenantRecord>) {}

  resolve(token: VerifiedToken): TenantContext {
    const tenant = this.records.get(token.tenantId);
    if (!tenant) throw new TenantAccessError(`Unknown tenant ${token.tenantId}`);
    if (tenant.status !== "active") throw new TenantAccessError(`Tenant ${tenant.id} is suspended`);
    return { tenant, userId: token.subject };
  }
}

class TenantQuota {
  private static readonly perMinute: Record<Plan, number> = { starter: 60, business: 600, enterprise: 6_000 };
  private readonly windows = new Map<string, { windowStart: number; count: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  consume(ctx: TenantContext): void {
    const minute = Math.floor(this.now() / 60_000);
    const current = this.windows.get(ctx.tenant.id);
    const window = current && current.windowStart === minute ? current : { windowStart: minute, count: 0 };
    if (window.count >= TenantQuota.perMinute[ctx.tenant.plan]) {
      throw new QuotaExceededError(`Tenant ${ctx.tenant.id} exceeded its ${ctx.tenant.plan} plan limit`);
    }
    window.count++;
    this.windows.set(ctx.tenant.id, window);
  }
}

class TenantDataRouter {
  constructor(private readonly databases: ReadonlyMap<string, SqlClient>) {}

  // Every unit of work runs in a transaction scoped to exactly one tenant.
  withTenant<R>(ctx: TenantContext, work: (tx: SqlClient) => Promise<R>): Promise<R> {
    const db = this.databases.get(ctx.tenant.databaseKey);
    if (!db) throw new Error(`No database configured for key ${ctx.tenant.databaseKey}`);
    return db.transaction(async (tx) => {
      // "true" makes the setting local to this transaction, so pooled connections never leak it.
      await tx.query("select set_config('app.tenant_id', $1, true)", [ctx.tenant.id]);
      return work(tx);
    });
  }
}

interface OverdueInvoice {
  invoiceNumber: string;
  clientName: string;
  amountCents: number;
  dueDate: string;
}

class InvoiceRepository {
  constructor(private readonly router: TenantDataRouter) {}

  listOverdue(ctx: TenantContext, asOf: Date): Promise<OverdueInvoice[]> {
    return this.router.withTenant(ctx, (tx) =>
      tx.query<OverdueInvoice>(
        `select invoice_number as "invoiceNumber", client_name as "clientName",
                amount_cents as "amountCents", due_date as "dueDate"
           from invoices
          where tenant_id = $1 and paid_at is null and due_date < $2
          order by due_date`,
        [ctx.tenant.id, asOf.toISOString()],
      ),
    );
  }
}

// Usage inside a request handler
declare const catalog: TenantCatalog;
declare const router: TenantDataRouter;
const quota = new TenantQuota();
const invoices = new InvoiceRepository(router);

async function getOverdueInvoices(token: VerifiedToken): Promise<OverdueInvoice[]> {
  const ctx = catalog.resolve(token);
  quota.consume(ctx);
  return invoices.listOverdue(ctx, new Date());
}
```

pooled डेटाबेस इस तरह की एक नीति रखता है, ताकि `where tenant_id = $1` भूलने वाली एक क्वेरी सबके इनवॉइस के बजाय कुछ नहीं लौटाए:

```sql
alter table invoices enable row level security;
alter table invoices force row level security;
create policy tenant_isolation on invoices
  using (tenant_id = current_setting('app.tenant_id', true));
```

क्वेरी में स्पष्ट `tenant_id` फ़िल्टर फिर भी रखने लायक है: यह डेटाबेस को `tenant_id` से शुरू होने वाले composite इंडेक्स का उपयोग करने देता है, और इरादे का दस्तावेज़ीकरण करता है। नीति सुरक्षा जाल है, और एप्लिकेशन को एक ऐसे role के रूप में कनेक्ट होना चाहिए जो इसके अधीन है, टेबल मालिक या एक superuser के रूप में नहीं। एक टेनेंट को pooled से समर्पित में ले जाना एक डेटा माइग्रेशन और एक कैटलॉग अपडेट है; कोई एप्लिकेशन कोड नहीं बदलता।

## कब उपयोग करें

- आप एक ही प्रोडक्ट कई संगठनों को बेचते हैं और एक कोडबेस, एक रिलीज़ प्रक्रिया, और साझा इन्फ्रास्ट्रक्चर चाहते हैं।
- अधिकांश टेनेंट छोटे हैं और उनका व्यक्तिगत लोड कम या अचानक है, इसलिए क्षमता साझा करना बहुत पैसा बचाता है।
- आपको तेज़, स्व-सेवा onboarding चाहिए, जहाँ एक टेनेंट बनाना एक परियोजना के बजाय एक कैटलॉग प्रविष्टि है।
- कुछ ग्राहकों को दूसरों से मज़बूत अलगाव चाहिए, और आप अलग प्रोडक्ट के बजाय स्तर चाहते हैं।
- आपको बिलिंग, एनालिटिक्स, और बेड़े-व्यापी अपग्रेड जैसे क्रॉस-टेनेंट ऑपरेशन चाहिए।

## कब उपयोग न करें

- आपके पास मुट्ठी भर बहुत बड़े ग्राहक हैं, हर एक भारी, अनोखे अनुकूलन के साथ। अलग single-tenant डिप्लॉयमेंट सरल हो सकते हैं और बेचना आसान है।
- विनियमन या अनुबंध आपके पूरे बाज़ार के लिए किसी भी साझा इन्फ्रास्ट्रक्चर को मना करते हैं। तब आपको हर जगह silo चाहिए, और pooled मशीनरी ओवरहेड है।
- एक आंतरिक एप्लिकेशन जिसका एकमात्र उपयोगकर्ता एक संगठन है। मल्टीटेनेंसी एक ऐसी समस्या हल करती है जो आपके पास नहीं।
- जब “टेनेंट” वास्तव में एक ग्राहक के अंदर बस एक उपयोगकर्ता या एक टीम है। सामान्य प्राधिकरण पर्याप्त है; टेनेंसी ग्राहकों के बीच अलगाव के बारे में है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| साझा क्षमता के ज़रिए प्रति टेनेंट बहुत कम लागत | अगर अलगाव केवल परिपाटी से लागू हो तो क्रॉस-टेनेंट डेटा रिसाव का जोखिम |
| सबके लिए एक डिप्लॉयमेंट और एक माइग्रेशन रास्ता | शोरगुल वाले पड़ोसी साझा संसाधनों पर सभी टेनेंट के प्रदर्शन को घटा सकते हैं |
| तेज़, स्वचालित onboarding | pooled मॉडल में हर-टेनेंट बैकअप, पुनर्स्थापना, और निर्यात कठिन हैं |
| क्रॉस-टेनेंट एनालिटिक्स और बिलिंग सीधे हैं | हर परत (कैश key, लॉग, क्यू, सर्च) को टेनेंट संदर्भ ले जाना होगा |
| स्तर एक ही कोड पर pooled और समर्पित अलगाव मिला सकते हैं | बड़ा विस्फोट दायरा: एक ख़राब रिलीज़ या आउटेज हर टेनेंट पर पड़ता है |

केंद्रीय तनाव साझाकरण की बचत और अलगाव की मज़बूती के बीच है। हर साझा संसाधन एक बचत और एक चैनल दोनों है जिसके ज़रिए एक टेनेंट दूसरे को प्रभावित कर सकता है। पूरे सिस्टम के लिए एक बार के बजाय हर परत और हर स्तर के लिए तय करें: हर-टेनेंट कोटा के साथ pooled गणना, छोटे टेनेंट के लिए row-level security के साथ pooled डेटा, विनियमित टेनेंट के लिए समर्पित डेटाबेस, और यह सीमित करने के लिए [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/) कि कोई अकेली विफलता कितने टेनेंट तक पहुँच सकती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **टेनेंट को प्रमाणित पहचान से निकालें।** अकेले एक हेडर, query string, या रिक्वेस्ट बॉडी से आए टेनेंट id पर कभी भरोसा न करें। एक सबडोमेन एक लॉगिन पेज चुन सकता है, लेकिन टोकन पहुँच तय करता है।
- **बंद होकर विफल हों।** row-level security या अलग डेटाबेस उपयोग करें ताकि गायब टेनेंट संदर्भ कुछ नहीं या त्रुटि लौटाए, कभी सभी पंक्तियाँ नहीं।
- **pooled टेबल में composite keys और इंडेक्स में `tenant_id` पहले रखें,** और इसे हर unique constraint में शामिल करें।
- **बाकी सब कुछ भी सीमित करें।** कैश key, ऑब्जेक्ट स्टोरेज prefixes, सर्च इंडेक्स, संदेश मेटाडेटा, लॉग फ़ील्ड, और मेट्रिक्स लेबल सभी को टेनेंट चाहिए।
- **अलगाव को स्पष्ट रूप से टेस्ट करें।** ऐसे टेस्ट लिखें जो दो टेनेंट बनाएँ और पुष्टि करें कि एक के लिए हर API, रिपोर्ट, और निर्यात कभी दूसरे का डेटा नहीं लौटाता।
- **टेनेंट स्थानांतरण की योजना बनाएँ।** टेनेंट-से-डेटाबेस मैपिंग कैटलॉग में रखें, ताकि आप shards में टेनेंट को पुनर्संतुलित कर सकें या एक को समर्पित डेटाबेस में बढ़ा सकें।
- **हर-टेनेंट सीमाएँ लागू करें** किनारे पर और इम्पोर्ट और रिपोर्ट जैसे महँगे ऑपरेशन पर, और प्लान की क़ीमत तय करने और शोरगुल वाले पड़ोसियों को पहचानने के लिए हर टेनेंट का संसाधन उपयोग मापें।

## ज्ञात उपयोग

- Salesforce ने अपना प्लेटफ़ॉर्म एक साझा, मेटाडेटा-संचालित मल्टीटेनेंट डेटाबेस पर बनाया, एक डिज़ाइन जिसका उसने सार्वजनिक रूप से वर्णन किया है।
- PostgreSQL row-level security और Citus एक्सटेंशन आमतौर पर वितरण key के रूप में टेनेंट id के साथ pooled टेनेंसी लागू करने के लिए उपयोग किए जाते हैं।
- Microsoft का Azure Architecture Center टेनेंसी मॉडल और deployment stamps सहित व्यापक मल्टीटेनेंट मार्गदर्शन प्रकाशित करता है।
- AWS silo, pool, और bridge अलगाव मॉडल का वर्णन करने वाला SaaS मार्गदर्शन प्रकाशित करता है।

## संबंधित पैटर्न

- [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/): पूरे स्टैक की कॉपियाँ, हर एक टेनेंट के एक समूह की सेवा करती है, स्केल करने और विस्फोट दायरा सीमित करने के लिए।
- [शार्डिंग](../शार्डिंग/): डेटा को डेटाबेस में विभाजित करता है; टेनेंट id अक्सर shard key है।
- [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/): एक रूटिंग परत के साथ मज़बूती से अलग सेल, stamps का एक सख़्त रूप।
- [नॉइज़ी नेबर](../नॉइज़ी-नेबर/): वह एंटी-पैटर्न जहाँ एक टेनेंट साझा संसाधनों पर दूसरों को घटाता है।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): साझा क्षमता पर हर-टेनेंट सीमाएँ लागू करता है।
- [बल्कहेड](../बल्कहेड/): संसाधनों को विभाजित करता है ताकि एक टेनेंट की विफलता या लोड उन सबको समाप्त न कर सके।
- [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/): टेनेंट को अपने पहचान प्रदाता लाने देता है जबकि एप्लिकेशन एक विश्वसनीय टेनेंट claim प्राप्त करता है।
- [शफ़ल शार्डिंग](../शफ़ल-शार्डिंग/): एक ख़राब टेनेंट के प्रभाव को सिकोड़ने के लिए टेनेंट को संसाधनों के अतिव्यापी उपसमूहों को सौंपता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Architect multitenant solutions on Azure”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview>
- Microsoft, “Tenancy models to consider for a multitenant solution”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/considerations/tenancy-models>
- Microsoft, “Multitenant SaaS database tenancy patterns”, Azure SQL दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/azure-sql/database/saas-tenancy-app-design-patterns>
- Amazon Web Services, “SaaS Tenant Isolation Strategies”, AWS श्वेतपत्र। <https://docs.aws.amazon.com/whitepapers/latest/saas-tenant-isolation-strategies/saas-tenant-isolation-strategies.html>
- Tod Golding, *Building Multi-Tenant SaaS Architectures*, O'Reilly, 2024।
- Frederick Chong, Gianpaolo Carraro और Roger Wolter, “Multi-Tenant Data Architecture”, Microsoft, 2006।
- PostgreSQL दस्तावेज़ीकरण, “Row Security Policies”। <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- Wikipedia, “Multitenancy”। <https://en.wikipedia.org/wiki/Multitenancy>
