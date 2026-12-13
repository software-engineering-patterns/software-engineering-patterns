---
title: न्यूनतम साझा तंत्र
slug: न्यूनतम-साझा-तंत्र
category: security
kind: pattern
summary: उन तंत्रों को न्यूनतम करें जिन्हें कई उपयोगकर्ता साझा करते हैं और जिन पर सभी निर्भर हैं, क्योंकि हर साझा तंत्र जानकारी के लीक होने का एक पथ है, और एक अकेला बिंदु जिस पर हर उपयोगकर्ता को भरोसा करना होता है।
aliases:
  - न्यूनतम साझा तंत्र
  - लीस्ट कॉमन मैकेनिज़्म
  - साझा तंत्र को न्यूनतम करें
  - Least Common Mechanism
  - Minimize shared mechanism
tags:
  - saltzer-schroeder
  - isolation
  - multi-tenancy
  - side-channels
related:
  - बल्कहेड
  - नॉइज़ी-नेबर
  - शेयर्ड-नथिंग-आर्किटेक्चर
  - सैंडबॉक्स
  - सेल-आधारित-आर्किटेक्चर
  - तंत्र-की-मितव्ययिता
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - डिफ़ेंस-इन-डेप्थ
---
# न्यूनतम साझा तंत्र

## सारांश

Least common mechanism आपसे उस मशीनरी को न्यूनतम करने को कहता है जिसे एक से अधिक उपयोगकर्ता साझा करते हैं और जिस पर हर उपयोगकर्ता निर्भर है। साझा caches, साझा buffers, साझा temp directories, साझा worker pools, और साझा credentials सभी ऐसे चैनल हैं जिनके ज़रिए एक उपयोगकर्ता दूसरे को देख या प्रभावित कर सकता है। जहाँ आप कर सकें हर उपयोगकर्ता, tenant, या भरोसा domain को तंत्र का अपना उदाहरण दें, और जो साझा रहना ही है उसे बड़ी सावधानी से डिज़ाइन करें।

## अन्य नाम

साझा तंत्र को न्यूनतम करें (Minimize shared mechanism)। आधुनिक infrastructure में वही विचार tenant अलगाव, cache विभाजन, और प्रति-site प्रक्रिया अलगाव के रूप में दिखता है।

## उद्देश्य

उन पथों की संख्या घटाएँ जिनके ज़रिए एक principal दूसरे principal की जानकारी पढ़, अनुमान लगा, या बाधित कर सकता है, और उन घटकों की संख्या घटाएँ जिन पर हर principal को एक साथ भरोसा करना होता है।

## समस्या

Saltzer और Schroeder का 1975 का शब्दांकन स्पष्ट है: “एक से अधिक उपयोगकर्ताओं के लिए सामान्य और सभी उपयोगकर्ताओं द्वारा निर्भर तंत्र की मात्रा को न्यूनतम करें।” वे दो कारण देते हैं। “हर साझा तंत्र (विशेष रूप से साझा variables वाला) उपयोगकर्ताओं के बीच एक संभावित सूचना पथ है।” और “सभी उपयोगकर्ताओं की सेवा करने वाला कोई भी तंत्र हर उपयोगकर्ता की संतुष्टि तक प्रमाणित होना चाहिए।”

आज यह इस तरह सामने आता है। एक business intelligence उत्पाद एक Node.js सर्विस से सैकड़ों कंपनियों की सेवा करता है। रिपोर्टें render करना धीमा है, इसलिए कोई एक process-व्यापी cache जोड़ता है:

```typescript
const renderCache = new Map<string, RenderedReport>(); // shared by every tenant

async function renderReport(reportId: string): Promise<RenderedReport> {
  const hit = renderCache.get(reportId);
  if (hit) return hit;
  const report = await renderUncached(reportId);
  renderCache.set(reportId, report);
  return report;
}

declare function renderUncached(reportId: string): Promise<RenderedReport>;
```

रिपोर्ट IDs प्रति tenant क्रमिक हैं, इसलिए tenant A की रिपोर्ट 42 और tenant B की रिपोर्ट 42 एक cache key साझा करती हैं। एक ग्राहक अपनी रिपोर्ट खोलता है और एक प्रतिस्पर्धी के राजस्व आँकड़े देखता है। सुधार स्पष्ट लगता है (key में tenant ID डालें) और यह सीधा लीक रोकता है, लेकिन cache अभी भी साझा है। एक tenant जो हज़ारों रिपोर्टें render करता है हर किसी की प्रविष्टियाँ बाहर कर देता है। एक जिज्ञासु tenant प्रतिक्रियाओं का समय मापकर जान सकता है कि क्या एक दी गई रिपोर्ट ID हाल में कहीं और देखी गई थी, एक छोटा [side-channel attack](https://en.wikipedia.org/wiki/Side-channel_attack)। और key निर्माण में एक अकेला bug, codebase में कहीं भी, हर tenant के लिए एक साथ लीक फिर से खोल देता है।

गहरी समस्या cache key नहीं। यह है कि सबका डेटा रखने वाला, सबके भार से आकार लेने वाला, और सबके अनुरोधों से पहुँच योग्य एक तंत्र सिस्टम के बीच में बैठता है, और हर tenant को उसे छूने वाली कोड की हर पंक्ति पर भरोसा करना होता है।

## संदर्भ और प्रभावी कारक

- **साझा करना कुशल है।** एक cache, एक pool, एक process सैकड़ों से कम memory और कम कनेक्शन उपयोग करता है।
- **साझा करना चैनल बनाता है।** साझा state सीधे bugs के ज़रिए, और अप्रत्यक्ष रूप से timing, eviction, contention, और त्रुटि संदेशों के ज़रिए लीक हो सकती है। क्लासिक नाम [covert channel](https://en.wikipedia.org/wiki/Covert_channel) है।
- **साझा तंत्रों को सबको संतुष्ट करना चाहिए।** सभी tenants द्वारा उपयोग किया एक घटक उतना भरोसेमंद होना चाहिए जितना सबसे माँग करने वाले tenant को चाहिए, और इसकी विफलता सभी को प्रभावित करती है।
- **अलग तंत्रों की लागत अधिक है।** प्रति-tenant उदाहरण memory, configuration, और परिचालन कार्य को गुणा करते हैं।
- **कुछ साझा करना अपरिहार्य है।** आप एक kernel, एक network, एक डेटाबेस engine, या कम से कम hardware साझा करेंगे। प्रश्न है कितना और कौन से हिस्से।
- **कम, सरल तंत्र समीक्षा में आसान हैं।** [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/) एक अच्छी तरह audited घटक की ओर खींचता है, जबकि least common mechanism कई अलग प्रतियों की ओर खींचता है।

## समाधान

उन तंत्रों की सूची बनाएँ जो भरोसा सीमाओं को पार करते हैं: caches, कतारें, pools, temp भंडारण, पृष्ठभूमि workers, global variables, साझा credentials, और साझा hardware। हर एक के लिए, पूछें कि क्या हर principal का अपना उदाहरण हो सकता है। जहाँ हो सकता है, हर principal को एक अलग उदाहरण दें जो केवल उस principal की state रखे, माँग पर बनाया और केवल उस principal के प्रमाणित संदर्भ के ज़रिए पहुँच योग्य। जहाँ नहीं हो सकता, साझा हिस्से को जितना संभव हो छोटा और सरल बनाएँ, secrets को उससे बाहर रखें, और इसे एक भरोसेमंद घटक के रूप में मानें जो अतिरिक्त समीक्षा का पात्र है।

मूल paper ने एक ठोस प्राथमिकता दी: जब आप एक फ़ंक्शन को या तो सभी उपयोगकर्ताओं द्वारा साझा एक supervisor procedure के रूप में या हर उपयोगकर्ता द्वारा अपने रूप में चलाई एक library procedure के रूप में लागू कर सकते हैं, तो library चुनें। आज समकक्ष हैं global state के बजाय प्रति-tenant state, singletons के बजाय प्रति-अनुरोध objects, और सब कुछ के लिए एक process के बजाय प्रति-site processes।

प्रतिभागी हैं:

- **Principal**: एक उपयोगकर्ता, tenant, site, या भरोसा domain जिसकी जानकारी अलग रहनी चाहिए।
- **सीमित तंत्र**: एक cache, pool, limiter, या key का एक उदाहरण जो ठीक एक principal की सेवा करता है।
- **Scope registry**: एक जान-बूझकर छोटा साझा घटक जो एक प्रमाणित principal को उसके सीमित तंत्रों पर map करता है।
- **शेष साझा तंत्र**: जो सामान्य रहना ही है, न्यूनतम रखा और भरोसेमंद आधार के हिस्से के रूप में माना।

इस पैटर्न को इसके पड़ोसियों से अलग करें। [बल्कहेड](../बल्कहेड/) संसाधन pools को अलग करता है ताकि एक हिस्से में एक विफलता बाक़ी को समाप्त न कर सके; इसका लक्ष्य उपलब्धता है। Least common mechanism तंत्रों को अलग करता है ताकि जानकारी principals के बीच न बह सके; इसका लक्ष्य गोपनीयता और अखंडता है, हालाँकि आपको आमतौर पर bulkhead-शैली उपलब्धता बोनस के रूप में मिलती है। [नॉइज़ी नेबर](../नॉइज़ी-नेबर/) वह anti-pattern है जो आप तब देखते हैं जब tenants बहुत अधिक क्षमता साझा करते हैं। [शेयर्ड-नथिंग आर्किटेक्चर](../शेयर्ड-नथिंग-आर्किटेक्चर/) scalability के लिए nodes के बीच साझा करने से बचता है, जो उपयोगकर्ताओं के बीच साझा करने से एक अलग अक्ष है।

## संरचना

```mermaid
flowchart LR
    A[Request from tenant A] --> R[Scope registry]
    B[Request from tenant B] --> R
    R --> SA[Scope A: cache, render slots]
    R --> SB[Scope B: cache, render slots]
    SA --> DB[(Report store, queries filtered by tenant)]
    SB --> DB
```

हर अनुरोध एक प्रमाणित tenant पहचान के साथ आता है। registry उस tenant का अपना scope लौटाती है, और अनुरोध केवल उस scope में cache और concurrency slots तक पहुँच सकता है। एक scope के लिए दूसरे को नामित करने की कोई API नहीं। रिपोर्ट store अभी भी साझा है, इसलिए हर query tenant ID प्रमाणित संदर्भ से लेती है, कभी उपयोगकर्ता इनपुट से नहीं, और store एक शेष साझा तंत्र बना रहता है जो सावधान समीक्षा का पात्र है।

## उदाहरण

नीचे की रिपोर्ट सर्विस global cache को प्रति-tenant scopes से बदलती है। हर scope का अपना सीमित cache और अपनी concurrency सीमा है, इसलिए एक tenant न दूसरे tenant की प्रविष्टियाँ पढ़ सकता है न बाहर कर सकता है, न उनके renders को भूखा रख सकता है।

```typescript
export type TenantId = string & { readonly __brand: "TenantId" };

export interface RenderedReport {
  reportId: string;
  html: string;
  renderedAt: Date;
}

class LruCache<K, V> {
  private readonly entries = new Map<K, V>();

  constructor(private readonly maxEntries: number) {}

  get(key: K): V | undefined {
    const value = this.entries.get(key);
    if (value !== undefined) {
      this.entries.delete(key); // refresh recency
      this.entries.set(key, value);
    }
    return value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
  }
}

class Semaphore {
  private active = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(private readonly limit: number) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await task();
    } finally {
      this.release();
    }
  }

  private async acquire(): Promise<void> {
    if (this.active < this.limit) {
      this.active++;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve)); // slot is handed over on release
  }

  private release(): void {
    const next = this.waiting.shift();
    if (next) next();
    else this.active--;
  }
}

interface TenantLimits {
  cacheEntries: number;
  concurrentRenders: number;
}

class TenantScope {
  readonly reports: LruCache<string, RenderedReport>;
  readonly renderSlots: Semaphore;

  constructor(readonly tenantId: TenantId, limits: TenantLimits) {
    this.reports = new LruCache(limits.cacheEntries);
    this.renderSlots = new Semaphore(limits.concurrentRenders);
  }
}

// The only shared piece: small enough to review line by line.
export class TenantScopes {
  private readonly scopes = new Map<TenantId, TenantScope>();

  constructor(private readonly limits: TenantLimits) {}

  for(tenantId: TenantId): TenantScope {
    let scope = this.scopes.get(tenantId);
    if (!scope) {
      scope = new TenantScope(tenantId, this.limits);
      this.scopes.set(tenantId, scope);
    }
    return scope;
  }

  discard(tenantId: TenantId): void {
    this.scopes.delete(tenantId); // offboarding drops every cached byte for that tenant
  }
}
```

सर्विस tenant को प्रमाणित session से लेती है और कभी URL से नहीं। cache keys को अब tenant ID की ज़रूरत नहीं, क्योंकि cache स्वयं एक tenant का है।

```typescript
interface ReportDefinition {
  reportId: string;
  query: string;
}

interface ReportRepository {
  load(tenantId: TenantId, reportId: string): Promise<ReportDefinition>;
}

interface ReportRenderer {
  render(definition: ReportDefinition): Promise<string>;
}

interface AuthenticatedSession {
  userId: string;
  tenantId: TenantId;
}

export class ReportService {
  constructor(
    private readonly scopes: TenantScopes,
    private readonly repository: ReportRepository,
    private readonly renderer: ReportRenderer,
  ) {}

  async render(session: AuthenticatedSession, reportId: string): Promise<RenderedReport> {
    const scope = this.scopes.for(session.tenantId);
    const cached = scope.reports.get(reportId);
    if (cached) return cached;

    return scope.renderSlots.run(async () => {
      const definition = await this.repository.load(session.tenantId, reportId);
      const report: RenderedReport = {
        reportId,
        html: await this.renderer.render(definition),
        renderedAt: new Date(),
      };
      scope.reports.set(reportId, report);
      return report;
    });
  }
}

declare const repository: ReportRepository;
declare const renderer: ReportRenderer;
declare function currentSession(): Promise<AuthenticatedSession>;

const reports = new ReportService(new TenantScopes({ cacheEntries: 200, concurrentRenders: 4 }), repository, renderer);

export async function handleReportRequest(reportId: string): Promise<string> {
  const session = await currentSession();
  const report = await reports.render(session, reportId);
  return report.html;
}
```

process, renderer कोड, और रिपोर्ट store अभी भी साझा हैं। यह एक जान-बूझकर विकल्प है: प्रति tenant अलग processes की लागत कहीं अधिक होगी। परिवर्तनशील state जो tenants के बीच जानकारी ले जाती थी अब अलग है, और जो कोड साझा रहता है वह कॉलों के बीच कोई tenant डेटा नहीं रखता। सख़्त अलगाव आवश्यकताओं वाले tenants के लिए, आप सीमा को और बाहर धकेलेंगे, एक अलग process, container, या virtual machine तक।

## कब उपयोग करें

- multi-tenant सर्विसें जहाँ tenants को एक-दूसरे का डेटा देखना या अनुमान लगाना नहीं चाहिए।
- caches, memoization, और कनेक्शन pools जो उपयोगकर्ता-विशिष्ट डेटा या credentials रखते हैं।
- plugin और extension सिस्टम जहाँ अलग लेखकों का कोड एक ही host में चलता है।
- browsers, hypervisors, और serverless platforms जो परस्पर अविश्वासी पक्षों का कोड चलाते हैं।
- कहीं भी जहाँ एक अकेले साझा घटक पर हर उपयोगकर्ता को सबसे माँग करने वाले के मानक तक भरोसा करना होगा।

## कब उपयोग न करें

- वास्तव में सार्वजनिक, समान डेटा, जैसे static assets या एक उत्पाद catalog जिसे हर उपयोगकर्ता एक ही तरह देखता है। उस cache को साझा करना कुछ लीक नहीं करता।
- एकल-उपयोगकर्ता या एकल-भरोसा-domain सिस्टम, जहाँ हर उपयोगकर्ता पहले से हर दूसरे उपयोगकर्ता पर भरोसा करता है।
- जब प्रति-principal प्रतियाँ जटिल सुरक्षा कोड को गुणा करेंगी। एक अकेली, अच्छी तरह समीक्षित प्राधिकरण library उसके सौ forks से बेहतर है; state की नक़ल करें, तर्क की नहीं।
- जब अलगाव लागत जोखिम के अनुपात से बाहर हो, उदाहरण के लिए एक छोटी सर्विस पर एक मुफ़्त शौक़िया tier जहाँ प्रति उपयोगकर्ता एक समर्पित process host को समाप्त कर देगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| साझा state के ज़रिए सीधे लीक पथ हटाता है | अधिक memory, अधिक उदाहरण, अधिक configuration |
| timing और eviction side channels को संकीर्ण करता है | कम कुशल caching: गर्म डेटा प्रति tenant दोहराया जाता है |
| एक tenant का bug या भार दूसरे की state को नहीं छू सकता | scopes की संख्या के साथ परिचालन ओवरहेड बढ़ता है |
| समीक्षा और प्रमाणित करने के लिए छोटा साझा आधार | अलगाव आंशिक है; hardware और kernels अभी भी साझा हैं |
| offboarding और डेटा हटाना सरल बनाता है | अगर तर्क दोहराया जाए तो economy of mechanism से टकरा सकता है |

केंद्रीय तनाव दक्षता और अलगाव के बीच है, और least common mechanism और economy of mechanism के बीच। साझा करना सस्ता है, और एक तंत्र कई से समीक्षा में आसान है। इसे कोड साझा करते हुए state अलग करके हल करें: हर principal को अपना cache, pool, और keys मिलते हैं, जबकि उन्हें प्रबंधित करने वाला कोड एक अकेला, छोटा, समीक्षित कार्यान्वयन है। फिर चुनें कि सीमा कितनी बाहर खींचनी है (object, process, container, virtual machine, अलग hardware) इस अनुसार कि principals एक-दूसरे पर कितना अविश्वास करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **scope को प्रमाणीकरण से निकालें।** एक scope चुनने वाला tenant ID सत्यापित session या token से आना चाहिए, कभी client द्वारा नियंत्रित एक header या query parameter से नहीं।
- **हर scope को सीमित करें।** असीमित प्रति-tenant caches आपकी ग्राहक संख्या के अनुपात में एक memory leak बन जाते हैं। निष्क्रिय scopes को बाहर करें।
- **शेष साझा हिस्सों पर नज़र रखें।** logs, metrics labels, त्रुटि संदेश, और temp files भूलना आसान है। एक stack trace जिसमें दूसरे tenant की query शामिल है एक साझा तंत्र के ज़रिए एक लीक है।
- **साझा भंडारण के लिए प्रति-principal keys पसंद करें।** जब डेटा को एक साझा डेटाबेस या bucket में बैठना ही है, तो प्रति-tenant encryption keys सीमित करती हैं कि एक cross-tenant bug क्या उजागर कर सकता है।
- **hardware याद रखें।** CPU caches, branch predictors, और memory भी साझा तंत्र हैं। हमलों के [Spectre](https://en.wikipedia.org/wiki/Spectre_(security_vulnerability)) वर्ग ने दिखाया कि अकेली process सीमाएँ सह-स्थित कोड के बीच लीक नहीं रोकतीं।
- **लीक के लिए परखें।** ऐसे tests लिखें जो समान IDs वाले दो tenants चलाएँ और assert करें कि कोई भी दूसरे के परिणाम नहीं देखता, eviction के बाद भी।

## ज्ञात उपयोग

- क्रोमियम का Site Isolation अलग sites के पृष्ठों को अलग renderer processes में रखता है, Spectre की एक प्रतिक्रिया जो sites के बीच साझा तंत्र घटाती है।
- क्रोम अपने HTTP cache को top-level site द्वारा विभाजित करता है, ताकि एक site यह न जाँच सके कि क्या एक संसाधन दूसरी द्वारा cache किया गया था।
- एडब्ल्यूएस Firecracker serverless फ़ंक्शनों को ग्राहकों के बीच एक kernel साझा करने के बजाय हल्की virtual machines में चलाता है।
- लिनक्स kernel page-table isolation (KPTI) Meltdown को कम करने के लिए user space के साथ kernel mappings साझा करना बंद करता है।
- कई software-as-a-service platforms उन ग्राहकों के लिए प्रति-tenant encryption keys और समर्पित “single-tenant” deployments देते हैं जिन्हें मज़बूत अलगाव चाहिए।

## संबंधित पैटर्न

- [बल्कहेड](../बल्कहेड/): उपलब्धता के लिए क्षमता अलग करता है; least common mechanism गोपनीयता के लिए state अलग करता है।
- [नॉइज़ी नेबर](../नॉइज़ी-नेबर/): वह anti-pattern जो तब दिखता है जब tenants बहुत अधिक क्षमता साझा करते हैं।
- [शेयर्ड-नथिंग आर्किटेक्चर](../शेयर्ड-नथिंग-आर्किटेक्चर/): सुरक्षा के लिए उपयोगकर्ताओं के बीच के बजाय पैमाने के लिए nodes के बीच साझा करने से बचता है।
- [सैंडबॉक्स](../सैंडबॉक्स/): अविश्वसनीय कोड को सीमित करता है, अक्सर वह तंत्र जो हर principal को अपना स्थान देता है।
- [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/): उसी विचार को tenants के प्रति समूह infrastructure के पूरे stacks तक धकेलता है।
- [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/): प्रतिस्पर्धी सिद्धांत; सरल कोड साझा करें, state अलग करें।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): सीमित करता है कि हर principal क्या कर सकता है; least common mechanism सीमित करता है कि principals क्या साझा करते हैं।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): अलगाव एक परत है जो पहुँच जाँचें विफल होने पर भी टिकी रहती है।

## संदर्भ और आगे पढ़ने के लिए

- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, खंड 63, अंक 9, 1975। <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia, “Saltzer and Schroeder's design principles”। <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
- Matt Bishop, *Computer Security: Art and Science*, दूसरा संस्करण, Addison-Wesley, 2018।
- Richard E. Smith, “A Contemporary Look at Saltzer and Schroeder's 1975 Design Principles”, *IEEE Security & Privacy*, खंड 10, अंक 6, 2012।
- Charles Reis, Alexander Moshchuk, और Nasko Oskov, “Site Isolation: Process Separation for Web Sites within the Browser”, 28th USENIX Security Symposium, 2019। <https://www.usenix.org/conference/usenixsecurity19/presentation/reis>
- Alexandru Agache और अन्य, “Firecracker: Lightweight Virtualization for Serverless Applications”, 17th USENIX Symposium on Networked Systems Design and Implementation (NSDI), 2020। <https://www.usenix.org/conference/nsdi20/presentation/agache>
- Paul Kocher और अन्य, “Spectre Attacks: Exploiting Speculative Execution”, IEEE Symposium on Security and Privacy, 2019। <https://spectreattack.com/>
- Thomas Ristenpart, Eran Tromer, Hovav Shacham, और Stefan Savage, “Hey, You, Get Off of My Cloud: Exploring Information Leakage in Third-Party Compute Clouds”, ACM CCS, 2009।
- Chrome for Developers, “Gaining security and privacy by partitioning the cache”। <https://developer.chrome.com/blog/http-cache-partitioning>
- Microsoft, “Noisy Neighbor antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
