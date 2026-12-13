---
title: हार्ड कोडिंग
slug: हार्ड-कोडिंग
category: anti-patterns
kind: anti-pattern
summary: मान जो environment, ग्राहक, या समय के अनुसार बदलने चाहिए, जैसे URLs, credentials, सीमाएँ, और व्यावसायिक नियम, सीधे source कोड में लिखे जाते हैं, इसलिए उन्हें बदलने के लिए एक कोड बदलाव और एक redeploy चाहिए।
aliases:
  - हार्ड कोडिंग
  - हार्डकोडिंग
  - हार्ड-कोडेड मान
  - कोड में जड़े मान
  - Hard Coding
  - Hardcoding
  - Hard-Coded Values
tags:
  - configuration
  - maintainability
  - security
  - deployment
  - secrets
related:
  - मैजिक-नंबर
  - मैजिक-लिटरल-बदलें
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
  - ट्वेल्व-फ़ैक्टर-ऐप
  - सीक्रेट-मैनेजमेंट
  - फ़ीचर-टॉगल
  - इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
  - डिपेंडेंसी-इंजेक्शन
---
# हार्ड कोडिंग

## सारांश

[Hard coding](https://en.wikipedia.org/wiki/Hard_coding) source कोड में ऐसा data जड़ना है जो इसके बाहर होना चाहिए: database hosts, API endpoints, credentials, file paths, timeouts, tax दरें, ग्राहक-विशिष्ट नियम। program उस एक setting में काम करता है जो लेखक के मन में थी और कहीं और नहीं। एक मान में हर बदलाव एक कोड बदलाव, एक समीक्षा, एक build, और एक deployment बन जाता है, और सबसे बुरा मामला, एक hard-coded secret, हर उस व्यक्ति तक लीक होता है जो repository पढ़ सकता है।

## अन्य नाम

हार्डकोडिंग (hardcoding), हार्ड-कोडेड मान (hard-coded values), या एक मान को “पका देना” (baking in)। विपरीत चरम, तर्क को स्वयं configuration में तब तक ले जाना जब तक configuration एक programming भाषा न बन जाए, कभी-कभी [softcoding](https://en.wikipedia.org/wiki/Softcoding) कहा जाता है।

## लक्षण

- **कोड में environment-विशिष्ट मान।** `https://api.staging.example.com`, `localhost:5432`, `/home/deploy/uploads`, या एक production queue नाम एक source file में दिखता है।
- **रिपॉज़िटरी में क्रेडेंशियल।** एपीआई कुंजियाँ, डेटाबेस पासवर्ड, या हस्ताक्षर रहस्य स्ट्रिंग लिटरल हैं, शायद “अस्थायी रूप से”। माइटर (MITRE) इसे CWE-798, “Use of Hard-coded Credentials” के रूप में सूचीबद्ध करता है।
- **पहचान पर शाखाएँ।** `if (tenantId === "acme-corp")`, `if (user.email.endsWith("@ourcompany.com"))`, या `if (region === "EU")` व्यावसायिक तर्क में बिखरे।
- **conditionals में व्यावसायिक संख्याएँ।** tax दरें, शुल्क प्रतिशत, सीमाएँ, और thresholds methods के बीच में literals के रूप में दिखते हैं। जब संख्या का कोई नाम नहीं, यह [मैजिक नंबर](../मैजिक-नंबर/) smell से ओवरलैप करता है।
- **गैर-कोड बदलावों के लिए redeploys।** एक timeout, एक प्रेषक पता, या एक छूट बदलने के लिए एक pull request और एक release चाहिए।
- **प्रति environment अलग builds।** टीम staging और production के लिए branches या build flags बनाए रखती है क्योंकि मान compile किए गए हैं।
- **कोड में तिथियाँ।** एक promotion के लिए `if (new Date() < new Date("2026-12-31"))`, जिसे किसी को हटाना याद रखना होगा।

## कारण

- **यह इसे काम करवाने का सबसे तेज़ तरीका है।** विकास के दौरान एक environment और एक ग्राहक है, इसलिए literal सबसे सरल चीज़ है जो चलती है।
- **“अस्थायी” मान जो रह जाते हैं।** एक demo के लिए बनी एक placeholder key या URL production में बच जाती है क्योंकि कुछ भी इसके हटाने को मजबूर नहीं करता।
- **कोई configuration तंत्र नहीं।** अगर codebase में configuration पढ़ने का कोई स्थापित तरीका नहीं, तो हर developer या तो एक आविष्कार करता है या इसे छोड़ देता है।
- **मानों का अस्पष्ट स्वामित्व।** किसी ने तय नहीं किया कि मुफ़्त-shipping सीमा engineering की है या marketing की, इसलिए यह वहाँ रहती है जहाँ engineers इसे संपादित कर सकते हैं।
- **महत्वपूर्ण ग्राहकों के लिए विशेष मामले।** एक बड़े client के लिए एक बार का नियम समय-सीमा दबाव में जोड़ा जाता है, और फिर एक दूसरा, और एक तीसरा।
- **क्या बदलता है इसकी ग़लतफ़हमी।** लेखक ने अनुमान नहीं लगाया कि मान environments, tenants, या समय के साथ अलग होगा।

## परिणाम

- **सुरक्षा घटनाएँ।** source control में commit किए secrets हर clone, fork, backup, और CI log तक फैलते हैं, और हटाए जाने के बाद version इतिहास में बने रहते हैं। उन्हें rotate करने का मतलब एक कोड बदलाव है।
- **deployment घर्षण।** एक artifact को staging से production तक promote नहीं किया जा सकता अगर हर environment को अलग literals चाहिए। यह [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/) को तोड़ता है।
- **बदलाव पर धीमी प्रतिक्रिया।** एक नियामक दर बदलाव या एक घटना जिसे छोटा timeout चाहिए release train की प्रतीक्षा करती है।
- **छिपे व्यावसायिक नियम।** ग्राहक-विशिष्ट शाखाएँ product owners और support staff के लिए अदृश्य हैं, जो उन्हें देख या बदल नहीं सकते।
- **परीक्षण कठिनाई।** एक निश्चित URL, path, या घड़ी तक पहुँचने वाले कोड को अलगाव में चलाना कठिन है; परीक्षण वास्तविक सर्विसों को hit करते हैं या वर्तमान तिथि पर निर्भर होते हैं।
- **दोहराव।** एक ही literal कई files में समाप्त होता है; इसे बदलने का मतलब हर प्रति खोजना है, [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) समस्या।

## उदाहरण

एक online store के लिए एक notification सर्विस एक mail provider के ज़रिए order emails भेजती है और कुछ व्यावसायिक नियम लागू करती है।

```typescript
export class OrderNotifier {
  async sendShippedEmail(order: { id: string; tenantId: string; email: string; totalCents: number }) {
    // Customer-specific rule added for a big client.
    if (order.tenantId === "acme-corp") return; // Acme sends its own emails

    const body = {
      from: "orders@shop.example.com",
      to: order.email,
      subject: `Your order ${order.id} has shipped`,
      // Holiday promotion, remove after New Year.
      text: new Date() < new Date("2027-01-01")
        ? "Use code HOLIDAY10 for 10% off your next order."
        : "Thanks for shopping with us.",
    };

    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await fetch("https://api.mailprovider.example/v3/send", {
        method: "POST",
        headers: {
          Authorization: "Bearer EXAMPLE-SECRET-API-KEY-DO-NOT-COMMIT",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) return;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
    throw new Error(`Could not send shipped email for ${order.id}`);
  }
}

// Usage
await new OrderNotifier().sendShippedEmail({ id: "SO-10442", tenantId: "beta-shop", email: "kim@example.org", totalCents: 8_499 });
```

उन मानों को गिनें जिन्हें बदलने की ज़रूरत होगी: प्रेषक पता (प्रति tenant, अंततः), provider URL (staging में अलग, जहाँ आप वास्तविक emails भेजना नहीं चाहते), live API key (अब हर developer के clone और version इतिहास में), retry गिनती और timeout (एक घटना के दौरान tuning), promotion पाठ और इसकी समाप्ति तिथि (marketing के स्वामित्व में), और Acme छूट (account management के स्वामित्व में)। हर एक को एक engineer, एक समीक्षा, और एक deployment चाहिए। class का परीक्षण वास्तविक email भेजता है जब तक कोई `fetch` को globally patch न करे।

## रीफ़ैक्टर किया गया समाधान

जो बदलता है उसे जो नहीं बदलता उससे अलग करें, और हर प्रकार के मान को वहाँ रखें जहाँ इसके स्वामी इसे सुरक्षित रूप से बदल सकें:

- **environment configuration** (URLs, timeouts, retry गिनतियाँ) startup पर environment से आता है, जैसा [ट्वेल्व-फ़ैक्टर ऐप](../ट्वेल्व-फ़ैक्टर-ऐप/) और [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/) प्रविष्टियों में वर्णित है। इसे एक बार parse और सत्यापित करें, और अगर यह ग़लत है तो जल्दी विफल हों।
- **secrets** एक secret store या injected environment variables से आते हैं, कभी source से नहीं; [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) देखें।
- **व्यावसायिक data** (promotions, tenant प्राथमिकताएँ) एक database या admin उपकरण में रहता है जो उन लोगों के स्वामित्व में है जो इसे बदलते हैं, या अस्थायी व्यवहार के लिए एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) के पीछे।
- **वास्तविक constants** (एक सेकंड में milliseconds की संख्या, एक protocol version) नामों के साथ कोड में रहते हैं, [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/) का उपयोग करते हुए।

```typescript
// config.ts: read and validate once, at startup.
export interface MailConfig {
  apiUrl: URL;
  apiKey: string;
  defaultSender: string;
  timeoutMs: number;
  maxAttempts: number;
}

function required(env: Record<string, string | undefined>, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

function positiveInt(env: Record<string, string | undefined>, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive integer, got "${raw}"`);
  return n;
}

export function loadMailConfig(env: Record<string, string | undefined>): MailConfig {
  return {
    apiUrl: new URL(required(env, "MAIL_API_URL")),
    apiKey: required(env, "MAIL_API_KEY"), // injected from the secret store
    defaultSender: required(env, "MAIL_DEFAULT_SENDER"),
    timeoutMs: positiveInt(env, "MAIL_TIMEOUT_MS", 5_000),
    maxAttempts: positiveInt(env, "MAIL_MAX_ATTEMPTS", 3),
  };
}

// Business settings owned by people, not by code.
export interface TenantSettings { sendShippingEmails: boolean; senderAddress?: string }
export interface TenantSettingsStore { get(tenantId: string): Promise<TenantSettings> }
export interface PromotionService { footerFor(tenantId: string, at: Date): Promise<string> }

export class OrderNotifier {
  constructor(
    private readonly config: MailConfig,
    private readonly tenants: TenantSettingsStore,
    private readonly promotions: PromotionService,
    private readonly http: typeof fetch = fetch,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async sendShippedEmail(order: { id: string; tenantId: string; email: string }): Promise<void> {
    const settings = await this.tenants.get(order.tenantId);
    if (!settings.sendShippingEmails) return;

    const body = {
      from: settings.senderAddress ?? this.config.defaultSender,
      to: order.email,
      subject: `Your order ${order.id} has shipped`,
      text: await this.promotions.footerFor(order.tenantId, this.now()),
    };

    for (let attempt = 1; attempt <= this.config.maxAttempts; attempt++) {
      const res = await this.http(new URL("send", this.config.apiUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${this.config.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      if (res.ok) return;
      if (attempt < this.config.maxAttempts) await new Promise((r) => setTimeout(r, 1_000 * attempt));
    }
    throw new Error(`Could not send shipped email for ${order.id}`);
  }
}

// Composition root
// const notifier = new OrderNotifier(loadMailConfig(process.env), tenantStore, promotionService);
```

class में अब कोई environment, secret, ग्राहक, या calendar पका हुआ नहीं। वही build staging में एक sandbox mail endpoint के विरुद्ध और production में वास्तविक के विरुद्ध चलता है। API key rotate करना एक संचालन कार्य है। account managers tenant settings में Acme के emails बंद करते हैं; marketing बिना release के promotions निर्धारित करता है। परीक्षणों में, आप एक नक़ली `http` और एक निश्चित `now` पास करते हैं, जो सामान्य [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) है। ध्यान दें कि `MAIL_API_URL` एक slash पर समाप्त होना चाहिए (उदाहरण के लिए `https://api.mailprovider.example/v3/`) ताकि `new URL("send", base)` इसके नीचे resolve हो।

अगर एक secret पहले से commit हो चुका है, तो इसे नवीनतम version से हटाना काफ़ी नहीं: यह इतिहास में और हर clone में रहता है। इसे समझौता किया मानें, provider पर rotate करें, और केवल तब साफ़ करें। अगले को रोकने के लिए, एक pre-commit hook और निरंतर एकीकरण में एक secret scanner चलाएँ (उदाहरण के लिए gitleaks, या आपके code host में built-in secret scanning), और codebase में hosts, account ids, और tenant नाम खोजें जो environment-विशिष्ट दिखते हैं।

दो सावधानियाँ। पहली, जब आप startup पर configuration log करें तो logs में secrets लीक न करें; नाम और उपस्थिति log करें, मान नहीं। दूसरी, अति-सुधार न करें। हर literal को configuration में ले जाना ऐसी files उत्पन्न करता है जिन्हें कोई नहीं समझता, मान जो वास्तव में कभी नहीं बदले जाते, और अंततः एक configuration भाषा जो programming भाषा को बुरी तरह फिर से लागू करती है, जो [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/) है। एक मान को बाहरी करें जब developer के अलावा किसी को इसे बदलना हो, जब यह deployments के बीच अलग हो, या जब यह secret हो।

## कब उपयोग करें

hard coding अपनी प्रतिष्ठा के सुझाव से अधिक बार सही चुनाव है:

- **वास्तविक स्थिरांक।** भौतिक और गणितीय स्थिरांक, इकाई रूपांतरण, प्रोटोकॉल पहचानकर्ता, और एचटीटीपी स्थिति कोड नहीं बदलते। उन्हें नाम दें और कोड में रखें।
- **मान जो केवल कोड के साथ बदलते हैं।** अगर एक मान बदलने के लिए इसके आसपास के तर्क को भी बदलना पड़ता है, तो एक कॉन्फ़िगरेशन नॉब केवल लचीला होने का दिखावा करता है।
- **समझदार डिफ़ॉल्ट।** कोड में एक डिफ़ॉल्ट टाइमआउट या पेज आकार, कॉन्फ़िगरेशन द्वारा ओवरराइड करने योग्य, सिस्टम को शून्य सेटअप के साथ चलने योग्य रखता है।
- **स्क्रिप्ट, प्रोटोटाइप, और परीक्षण।** शाब्दिक मानों के साथ एक बार का माइग्रेशन या एक परीक्षण फ़िक्सचर कॉन्फ़िगरेशन पढ़ने वाले से स्पष्ट है।
- **सुरक्षा-महत्वपूर्ण चुनाव।** अनुमत क्रिप्टोग्राफ़िक एल्गोरिदम या न्यूनतम टीएलएस संस्करण अक्सर कोड में निश्चित और समीक्षा द्वारा बदले जाने पर सुरक्षित होते हैं, बजाय रनटाइम नॉब के रूप में उजागर होने के जिन्हें कमज़ोर किया जा सकता है।

## कब उपयोग न करें

- **credentials और secrets, हमेशा।** keys, passwords, tokens, और certificates को कभी source control में commit नहीं किया जाना चाहिए।
- **कुछ भी जो environments के बीच अलग है।** hosts, ports, queue नाम, bucket नाम, और feature endpoints deployment configuration में हैं।
- **मान जिन्हें operators दबाव में tune करते हैं।** timeouts, retry गिनतियाँ, pool आकार, और दर सीमाओं को एक घटना के दौरान बिना release के बदलने की ज़रूरत हो सकती है।
- **गैर-engineers के स्वामित्व वाले व्यावसायिक नियम।** कीमतें, promotions, thresholds, और tax दरें data होनी चाहिए जिसे उनके स्वामी देख और बदल सकें।
- **ग्राहक-विशिष्ट व्यवहार।** एक tenant या ग्राहक id पर शाखाएँ tenant settings या entitlements में हैं, conditionals में नहीं।
- **समाप्ति तिथि वाली कोई भी चीज़।** समय-सीमित व्यवहार एक toggle या निर्धारित data होना चाहिए, ताकि यह तिथि बीतने के बाद न रहे।

## संबंधित पैटर्न

- [मैजिक नंबर](../मैजिक-नंबर/): एक अनाम literal का code smell। एक magic number एक वास्तविक constant हो सकता है जिसे केवल एक नाम चाहिए; hard coding उन मानों के बारे में है जो कोड में होने ही नहीं चाहिए।
- [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/): उन literals के लिए refactoring जो कोड में हैं।
- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): environment-विशिष्ट मानों को artifact से बाहर ले जाने का pattern।
- [ट्वेल्व-फ़ैक्टर ऐप](../ट्वेल्व-फ़ैक्टर-ऐप/): इसका “Config” कारक configuration को environment में संग्रहीत करने का नियम बताता है।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): जहाँ credentials source कोड के बजाय जाते हैं।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): समय-सीमित या प्रति-ग्राहक व्यवहार को hard-coded शाखाओं से बाहर ले जाता है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): configuration, घड़ियाँ, और clients अंदर पास करता है, जो कोड को परीक्षण योग्य भी बनाता है।
- [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/): दूसरी तरफ़ की विफलता, जब configuration एक दूसरी programming भाषा में बढ़ जाता है।

## संदर्भ और आगे पढ़ने के लिए

- Adam Wiggins, “The Twelve-Factor App: III. Config”। <https://12factor.net/config>
- MITRE, “CWE-798: Use of Hard-coded Credentials”, Common Weakness Enumeration। <https://cwe.mitre.org/data/definitions/798.html>
- Microsoft, “External Configuration Store pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Replace Magic Literal refactoring शामिल है। <https://refactoring.com/>
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, 20वाँ वर्षगाँठ संस्करण, Addison-Wesley, 2019। विषय “Configuration” आपके application को बाहरी configuration के साथ parameterize करने की अनुशंसा करता है।
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। build artifact से अलग configuration प्रबंधित करने पर।
- Wikipedia, “Hard coding”। <https://en.wikipedia.org/wiki/Hard_coding>
- Wikipedia, “Softcoding”। <https://en.wikipedia.org/wiki/Softcoding>
- Wikipedia, “Magic number (programming)”। <https://en.wikipedia.org/wiki/Magic_number_(programming)>
