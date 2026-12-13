---
title: एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन
slug: एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
category: cloud
kind: pattern
summary: परिवेशों के बीच भिन्न होने वाली या run time पर बदलने वाली सेटिंग्स को तैनाती योग्य artifact के बाहर रखें, और application उन्हें अपने परिवेश या एक कॉन्फ़िगरेशन भंडार से पढ़े।
aliases:
  - बाह्यीकृत कॉन्फ़िगरेशन
  - बाहरी कॉन्फ़िगरेशन भंडार
  - केंद्रीकृत कॉन्फ़िगरेशन
  - Externalized Configuration
  - External Configuration Store
  - Configuration server
  - Centralized configuration
tags:
  - configuration
  - deployment
  - microservices
  - operations
related:
  - ट्वेल्व-फ़ैक्टर-ऐप
  - सीक्रेट-मैनेजमेंट
  - फ़ीचर-टॉगल
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - फ़ेल-फ़ास्ट
  - कंपोनेंट-कॉन्फ़िगरेटर
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - कॉन्फ़िगरेशन-के-बजाय-परिपाटी
---
# एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन

## सारांश

बाह्यीकृत कॉन्फ़िगरेशन डेटाबेस endpoints, credentials संदर्भ, timeouts, सीमाएँ, और फ़ीचर switches जैसी सेटिंग्स को कोड के बाहर और build artifact के बाहर ले जाता है। application उन्हें startup पर, या run time पर, अपने परिवेश से या एक समर्पित कॉन्फ़िगरेशन भंडार से पढ़ता है। तब एक artifact development, staging, और production में बिना बदले चल सकता है, और operators बिना फिर से build किए व्यवहार बदल सकते हैं।

## अन्य नाम

बाहरी कॉन्फ़िगरेशन भंडार (External Configuration Store, माइक्रोसॉफ़्ट के cloud डिज़ाइन पैटर्नों में नाम), कॉन्फ़िगरेशन सर्वर (configuration server), केंद्रीकृत कॉन्फ़िगरेशन (centralized configuration)।

## उद्देश्य

application जो करता है उसे इससे अलग करें कि वह कहाँ और कैसे चलने के लिए कॉन्फ़िगर है, ताकि एक ही build को परिवेशों में आगे बढ़ाया जा सके, सेटिंग्स को कोड फिर से तैनात किए बिना बदला और audit किया जा सके, और कई instances या सर्विसें कॉन्फ़िगरेशन का एक सुसंगत स्रोत साझा कर सकें।

## समस्या

एक भुगतान टीम तीन परिवेशों में एक refund सर्विस चलाती है। डेटाबेस URL, भुगतान-प्रदाता endpoint, पुनःप्रयास सीमाएँ, और प्रबंधक अनुमोदन के बिना अधिकतम refund राशि एक `config.production.json` फ़ाइल में रहती हैं जो container image में bundled है। staging की अपनी फ़ाइल है, और हर developer एक स्थानीय रखता है जो ज़्यादातर मेल में है।

समस्याएँ एक schedule पर आती हैं। एक प्रदाता अपना endpoint बदलता है, और टीम को उससे बात करने वाली हर सर्विस को एक change freeze के दौरान फिर से build और तैनात करना पड़ता है। कोई ग़लती से staging image को production फ़ाइल के साथ build कर देता है, और staging वास्तविक प्रदाता को test refunds भेजता है। वित्त विभाग एक धोखाधड़ी उछाल के दौरान, आज ही, अनुमोदन सीमा 500 से 250 करना चाहता है, और उसे बताया जाता है कि इसके लिए एक release चाहिए। और जब बारह instances एक load balancer के पीछे चलते हैं, तो यह सुनिश्चित करने का कोई आसान तरीक़ा नहीं कि वे सभी एक ही सीमा उपयोग कर रहे हैं, क्योंकि उनमें से दो एक पुरानी image से शुरू हुए थे।

सेटिंग्स वास्तव में कोड का हिस्सा नहीं हैं। वे उस परिवेश का वर्णन करती हैं जिसमें कोड चलता है, और वे एक अलग schedule पर बदलती हैं, अलग लोगों द्वारा तय।

## संदर्भ और प्रभावी कारक

- **एक बार build, कई बार तैनाती।** जो artifact आपने टेस्ट किया वही ठीक artifact होना चाहिए जो आप production में चलाते हैं; प्रति परिवेश फिर से build करना इसे विफल करता है। [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/) देखें।
- **बदलाव की अलग दरें।** कोड releases के साथ बदलता है; endpoints, सीमाएँ, और switches संचालन और बिज़नेस निर्णयों के साथ बदलते हैं।
- **instances के पार सुसंगतता।** कई instances और सर्विसों को साझा सेटिंग्स पर सहमत होना चाहिए।
- **सुरक्षा।** एक ख़राब कॉन्फ़िगरेशन मान production को उतनी ही निश्चितता से गिरा सकता है जितना एक ख़राब तैनाती, और तेज़ी से, क्योंकि यह अक्सर समीक्षा और परीक्षण छोड़ देता है।
- **Secrets।** कुछ सेटिंग्स credentials हैं, जिन्हें सामान्य सेटिंग्स से सख़्त भंडारण, पहुँच नियंत्रण, और rotation चाहिए।
- **उपलब्धता।** अगर कॉन्फ़िगरेशन एक दूरस्थ भंडार से आता है, तो भंडार startup की और शायद हर request की एक निर्भरता बन जाता है।
- **auditability।** लोग जानना चाहते हैं कि किसने कौन सा मान, कब, और क्यों बदला।

## समाधान

कॉन्फ़िगरेशन को परिवेश द्वारा दिया गया एक input मानें, कभी compile किया हुआ कुछ नहीं। Microservices.io इसे सारे कॉन्फ़िगरेशन को बाह्यीकृत करने के रूप में वर्णित करता है ताकि सर्विस उसे startup पर एक बाहरी स्रोत से पढ़े। Microsoft का External Configuration Store आगे जाता है: यह कॉन्फ़िगरेशन को एक साझा, केंद्रीकृत भंडार में ले जाता है जिसे कई applications पढ़ते हैं, versioning और बदलाव सूचना के साथ।

दो मुख्य वितरण मॉडल हैं, और कई सिस्टम दोनों उपयोग करते हैं:

- **Push (परिवेश-प्रदत्त)।** तैनाती प्लेटफ़ॉर्म सेटिंग्स को [environment variables](https://en.wikipedia.org/wiki/Environment_variable), mounted फ़ाइलों, या command-line arguments के रूप में डालता है। [ट्वेल्व-फ़ैक्टर ऐप](../ट्वेल्व-फ़ैक्टर-ऐप/) पद्धति environment variables की सिफ़ारिश करती है। Kubernetes ConfigMaps और Secrets इसी तरह काम करते हैं।
- **Pull (कॉन्फ़िगरेशन सर्विस)।** application startup पर एक कॉन्फ़िगरेशन सर्वर या भंडार से सेटिंग्स लाता है और, वैकल्पिक रूप से, बदलावों के लिए poll या सदस्यता लेता है। Spring Cloud Config, Azure App Configuration, AWS AppConfig, Consul का key-value भंडार, और etcd उदाहरण हैं।

प्रतिभागी हैं:

- **Application**: अपनी ज़रूरी सेटिंग्स को एक typed schema के रूप में घोषित करता है और उन्हें एक कॉन्फ़िगरेशन component के ज़रिए पढ़ता है, कभी परिवेश से तदर्थ नहीं।
- **कॉन्फ़िगरेशन स्रोत**: कोड में डिफ़ॉल्ट, environment variables या फ़ाइलें, और एक दूरस्थ भंडार, एक परिभाषित प्राथमिकता में परतबद्ध।
- **कॉन्फ़िगरेशन भंडार**: सेटिंग्स का एक बाहरी, versioned, पहुँच-नियंत्रित भंडार, अक्सर प्रति परिवेश labels और बदलाव इतिहास के साथ।
- **Secret भंडार**: credentials के लिए एक अलग सिस्टम; कॉन्फ़िगरेशन केवल secrets के संदर्भ रखता है। [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) देखें।
- **Loader और validator**: स्रोतों को मिलाता है, परिणाम को मान्य करता है, और अमान्य कॉन्फ़िगरेशन पर शुरू होने से इनकार करता है, जैसा [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) में।
- **बदलाव listener** (वैकल्पिक): बिना restart के सुरक्षित run-time बदलाव लागू करता है, भंडार पहुँच से बाहर होने पर अंतिम ज्ञात अच्छे मान रखते हुए।

बाह्यीकृत कॉन्फ़िगरेशन इस बारे में है कि *सेटिंग्स कहाँ रहती हैं*। [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) code paths बदलने के लिए कॉन्फ़िगरेशन का एक उपयोग है, अक्सर उसी भंडार के ज़रिए दिया जाता है। [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/) पहली जगह कम सेटिंग्स की ज़रूरत के बारे में है।

## संरचना

```mermaid
flowchart LR
    subgraph Build
        IMG["One container image"]
    end
    subgraph Environments
        DEV["Dev env vars"]
        PROD["Prod env vars"]
    end
    STORE[("Configuration store (versioned, labeled)")]
    SECRETS[("Secret store")]
    IMG --> APP1["Instance in staging"]
    IMG --> APP2["Instances in production"]
    DEV --> APP1
    PROD --> APP2
    STORE -->|"startup load + change polling"| APP2
    STORE --> APP1
    SECRETS -->|"resolved references"| APP2
```

एक ही image हर जगह चलती है। हर परिवेश bootstrap मानों का एक छोटा समूह डालता है (कौन सा भंडार पढ़ना है, कौन सा label, instance की पहचान)। application उस पहचान का उपयोग करके भंडार से अपना पूरा कॉन्फ़िगरेशन load करता है, secret भंडार से secret संदर्भ हल करता है, सब कुछ मान्य करता है, और शुरू होता है। production में यह उन सेटिंग्स के बदलावों के लिए भंडार को poll करता है जो run time पर बदलने के लिए सुरक्षित चिह्नित हैं।

## उदाहरण

यह loader डिफ़ॉल्ट, environment variables, और एक दूरस्थ भंडार को परतबद्ध करता है; परिणाम को एक typed, जमे हुए object में मान्य करता है; startup पर तेज़ी से विफल होता है; और अंतिम ज्ञात अच्छा snapshot रखते हुए पृष्ठभूमि में गतिशील सेटिंग्स ताज़ा करता है।

```typescript
interface RefundServiceConfig {
  databaseUrl: string;
  provider: { baseUrl: string; timeoutMs: number; maxRetries: number };
  refunds: { approvalThresholdCents: number; dailyLimitCents: number };
  features: { instantRefunds: boolean };
}

type FlatConfig = Record<string, string>;

class ConfigError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid configuration:\n  ${problems.join("\n  ")}`);
    this.name = "ConfigError";
  }
}

const defaults: FlatConfig = {
  "provider.timeoutMs": "2000",
  "provider.maxRetries": "2",
  "features.instantRefunds": "false",
};

// REFUNDS__PROVIDER__TIMEOUT_MS=3000 becomes "provider.timeoutMs".
function fromEnvironment(env: Record<string, string | undefined>, prefix = "REFUNDS__"): FlatConfig {
  const result: FlatConfig = {};
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith(prefix) || value === undefined) continue;
    const key = name
      .slice(prefix.length)
      .split("__")
      .map((part) => part.toLowerCase().replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()))
      .join(".");
    result[key] = value;
  }
  return result;
}

function parse(flat: FlatConfig): RefundServiceConfig {
  const problems: string[] = [];
  const str = (key: string): string => {
    const v = flat[key];
    if (!v) problems.push(`${key} is required`);
    return v ?? "";
  };
  const int = (key: string, min: number, max: number): number => {
    const n = Number(flat[key]);
    if (!Number.isInteger(n) || n < min || n > max) problems.push(`${key} must be an integer in [${min}, ${max}], got "${flat[key]}"`);
    return n;
  };
  const bool = (key: string): boolean => {
    if (!["true", "false"].includes(flat[key] ?? "")) problems.push(`${key} must be true or false`);
    return flat[key] === "true";
  };

  const config: RefundServiceConfig = {
    databaseUrl: str("databaseUrl"),
    provider: { baseUrl: str("provider.baseUrl"), timeoutMs: int("provider.timeoutMs", 100, 30_000), maxRetries: int("provider.maxRetries", 0, 5) },
    refunds: {
      approvalThresholdCents: int("refunds.approvalThresholdCents", 0, 10_000_000),
      dailyLimitCents: int("refunds.dailyLimitCents", 0, 1_000_000_000),
    },
    features: { instantRefunds: bool("features.instantRefunds") },
  };
  if (config.refunds.approvalThresholdCents > config.refunds.dailyLimitCents) {
    problems.push("refunds.approvalThresholdCents cannot exceed refunds.dailyLimitCents");
  }
  if (problems.length > 0) throw new ConfigError(problems);
  return Object.freeze(config);
}

interface ConfigStoreClient {
  // Returns undefined when nothing changed since the given ETag.
  fetch(label: string, etag?: string): Promise<{ values: FlatConfig; etag: string } | undefined>;
}

class ConfigProvider {
  private current!: RefundServiceConfig;
  private etag?: string;
  private remote: FlatConfig = {};
  private readonly listeners: ((next: RefundServiceConfig, prev: RefundServiceConfig) => void)[] = [];

  constructor(
    private readonly store: ConfigStoreClient,
    private readonly label: string,
    private readonly env: Record<string, string | undefined>,
  ) {}

  // Precedence: defaults < remote store < environment (so operators can override in an emergency).
  private build(): RefundServiceConfig {
    return parse({ ...defaults, ...this.remote, ...fromEnvironment(this.env) });
  }

  async load(): Promise<RefundServiceConfig> {
    const result = await this.store.fetch(this.label);
    if (!result) throw new Error(`Configuration label "${this.label}" not found`);
    this.remote = result.values;
    this.etag = result.etag;
    this.current = this.build(); // throws ConfigError: the process should exit
    return this.current;
  }

  get(): RefundServiceConfig {
    return this.current;
  }

  onChange(listener: (next: RefundServiceConfig, prev: RefundServiceConfig) => void): void {
    this.listeners.push(listener);
  }

  startPolling(intervalMs: number): () => void {
    const timer = setInterval(async () => {
      try {
        const result = await this.store.fetch(this.label, this.etag);
        if (!result) return;
        const previousRemote = this.remote;
        this.remote = result.values;
        let next: RefundServiceConfig;
        try {
          next = this.build();
        } catch (error) {
          this.remote = previousRemote; // keep last known good
          console.error("Rejected configuration update", (error as ConfigError).problems);
          return;
        }
        const prev = this.current;
        this.current = next;
        this.etag = result.etag;
        this.listeners.forEach((l) => l(next, prev));
      } catch (error) {
        console.warn("Configuration store unreachable; keeping current values", error);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }
}
```

उपयोग हर बार निर्णय लेने पर provider के ज़रिए कॉन्फ़िगरेशन पढ़ता है, इसलिए run-time बदलाव बिना restart के प्रभावी होते हैं। जो सेटिंग्स run time पर सुरक्षित रूप से नहीं बदल सकतीं, जैसे डेटाबेस URL, एक बार पढ़ी जाती हैं।

```typescript
declare const storeClient: ConfigStoreClient;
declare function connectDatabase(url: string): Promise<unknown>;
declare const env: Record<string, string | undefined>; // process.env in Node

const config = new ConfigProvider(storeClient, env.CONFIG_LABEL ?? "production", env);

try {
  const initial = await config.load();
  await connectDatabase(initial.databaseUrl); // startup-only setting
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : error);
  throw error; // let the orchestrator restart us; never run on half-valid configuration
}

config.onChange((next, prev) => {
  if (next.databaseUrl !== prev.databaseUrl) {
    console.warn("databaseUrl changed in the store; it takes effect on the next restart");
  }
});
const stopPolling = config.startPolling(30_000);

function requiresApproval(amountCents: number): boolean {
  return amountCents > config.get().refunds.approvalThresholdCents; // dynamic setting
}
```

जब वित्त कॉन्फ़िगरेशन भंडार में सीमा को 25,000 cents तक घटाता है, तो हर instance उसे तीस सेकंड के भीतर उठा लेता है। अगर कोई ग़लती से “25k” टाइप करता है, तो अपडेट अस्वीकृत होता है, एक त्रुटि log होती है, और instances crash होने या सब कुछ अनुमोदित करने के बजाय पिछला मान रखते हैं।

## कब उपयोग करें

- एक ही build कई परिवेशों, regions, या tenants में चलता है जो केवल सेटिंग्स में भिन्न हैं।
- सेटिंग्स कोड से अलग schedule पर बदलती हैं, या अलग लोगों के स्वामित्व में हैं।
- कई instances या सर्विसों को सुसंगत सेटिंग्स साझा करनी हैं, जैसे endpoints या सीमाएँ।
- आप कॉन्फ़िगरेशन बदलावों के लिए एक audit trail और rollback चाहते हैं।
- operators को बिना release के तेज़ी से व्यवहार समायोजित करना है (throttles, सीमाएँ, kill switches)।
- आप containers या serverless फ़ंक्शन चलाते हैं, जहाँ image या package में सेटिंग्स पकाना प्लेटफ़ॉर्म के मॉडल से लड़ता है।

## कब उपयोग न करें

- उन मानों के लिए जो वास्तव में प्रोग्राम के लॉजिक का हिस्सा हैं और केवल code review और tests के साथ बदलने चाहिए, जैसे algorithm स्थिरांक या बिज़नेस नियम जिन्हें वैसे भी कोड बदलाव चाहिए। उन्हें बाह्यीकृत करना बदलावों को समीक्षा से छिपाता है।
- सादे कॉन्फ़िगरेशन में संग्रहित secrets के लिए। credentials को एक समर्पित secret भंडार में रखें और उनका संदर्भ दें; [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) देखें।
- एक छोटे tool या एक-परिवेश script के लिए, जहाँ एक स्थानीय फ़ाइल सरल है और एक दूरस्थ भंडार एक नई निर्भरता है।
- जब भंडार पर कोई सत्यापन या बदलाव नियंत्रण नहीं। एक असत्यापित केंद्रीय भंडार एक typo को हर सर्विस एक साथ तोड़ने देता है।
- प्रति-request बिज़नेस डेटा के लिए। कॉन्फ़िगरेशन सेटिंग्स के लिए है, tenant रिकॉर्ड या मूल्य सूचियों के लिए नहीं जो एक डेटाबेस में संबंधित हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सभी परिवेशों में आगे बढ़ाया एक artifact | कॉन्फ़िगरेशन एक तैनाती योग्य चीज़ बन जाता है जो production तोड़ सकती है |
| फिर से build या तैनात किए बिना सेटिंग्स बदलें | एक दूरस्थ भंडार startup और उपलब्धता के लिए एक और निर्भरता है |
| instances और सर्विसों के पार सुसंगत मान | run-time बदलाव कोड बदलावों से टेस्ट करने में कठिन हैं |
| केंद्रीय audit, versioning, और rollback | व्यवहार अब source code में न दिखने वाले मानों पर निर्भर है |
| कोड और परिवेश का साफ़ अलगाव | गतिशील reload समवर्तिता और सुसंगतता के प्रश्न जोड़ता है |
| आपातकालीन परिचालन नियंत्रणों का समर्थन करता है | फैलाव: सैकड़ों सेटिंग्स जिन्हें हटाने की कोई हिम्मत नहीं करता |

केंद्रीय तनाव लचीलापन बनाम सुरक्षा है। आपकी बाह्यीकृत हर सेटिंग एक नियंत्रण है जिसे आप तेज़ी से घुमा सकते हैं, और code review, tests, और चरणबद्ध rollout की सुरक्षाओं के बिना चीज़ें तेज़ी से तोड़ने का एक तरीक़ा भी। कॉन्फ़िगरेशन बदलावों को कोड जैसे अनुशासन से संभालें: typed schemas, load समय पर सत्यापन, production बदलावों के लिए समीक्षा, जोखिम भरे मानों का चरणबद्ध rollout, और पिछले वर्ज़न पर लौटने का एक तेज़ तरीक़ा।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **किनारे पर मान्य करें।** कॉन्फ़िगरेशन को एक बार एक typed object में parse करें, अमान्य मान अस्वीकार करें, और ख़राब मान उपयोग करने वाले पहले request के बजाय startup पर विफल हों।
- **secrets अलग करें।** कॉन्फ़िगरेशन में secret संदर्भ (एक vault path या secret नाम) संग्रहित करें और उन्हें अपनी पहुँच नीति और rotation वाले एक secret भंडार के ज़रिए हल करें।
- **तय करें कौन सी सेटिंग्स गतिशील हैं।** सेटिंग्स को केवल-startup या reload योग्य चिह्नित करें। live ट्रैफ़िक के तहत एक connection string reload करना एक सीमा बदलने से बहुत अलग ऑपरेशन है।
- **अंतिम ज्ञात अच्छा रखें।** अगर भंडार पहुँच से बाहर है या अमान्य डेटा लौटाता है, तो वर्तमान मानों के साथ चलते रहें। अंतिम अच्छा snapshot स्थानीय रूप से cache करें ताकि instances एक भंडार outage के दौरान restart हो सकें।
- **प्राथमिकता स्पष्ट रूप से परिभाषित करें।** एक सामान्य क्रम है डिफ़ॉल्ट, फिर साझा भंडार, फिर परिवेश-विशिष्ट भंडार, फिर environment variables। इसे दस्तावेज़ित करें और startup पर हर मान का स्रोत log करें (secret मान log किए बिना)।
- **version और label करें।** प्रति परिवेश और प्रति application labels या namespaces उपयोग करें, इतिहास रखें, और जब उन्हें एक साथ बदलना हो तो releases को कॉन्फ़िगरेशन वर्ज़नों से बाँधें।
- **जोखिम भरे बदलाव धीरे-धीरे rollout करें।** कुछ भंडार alarms पर स्वचालित rollback के साथ कॉन्फ़िगरेशन की चरणबद्ध तैनाती का समर्थन करते हैं; AWS AppConfig एक उदाहरण है।
- **कॉन्फ़िगरेशन टेस्ट करें।** हर परिवेश के कॉन्फ़िगरेशन के विरुद्ध pipeline में वही सत्यापन चलाएँ, ताकि एक ख़राब मान भंडार तक पहुँचने से पहले पकड़ा जाए।

## ज्ञात उपयोग

- ट्वेल्व-फ़ैक्टर ऐप पद्धति कॉन्फ़िगरेशन को कोड से अलग, परिवेश में संग्रहित करने का निर्देश देती है।
- क्यूबरनेटीज़ ConfigMaps और Secrets pods में सेटिंग्स को environment variables या mounted फ़ाइलों के रूप में डालते हैं।
- स्प्रिंग Cloud Config Git या दूसरे भंडारों से समर्थित एक कॉन्फ़िगरेशन सर्वर देता है, client-पक्ष ताज़गी के साथ।
- एज़्योर App Configuration और AWS AppConfig labels, इतिहास, और feature flags वाले प्रबंधित कॉन्फ़िगरेशन भंडार हैं।
- हैशीकॉर्प Consul का key-value भंडार और etcd अक्सर watch समर्थन वाले कॉन्फ़िगरेशन backends के रूप में उपयोग होते हैं।

## संबंधित पैटर्न

- [ट्वेल्व-फ़ैक्टर ऐप](../ट्वेल्व-फ़ैक्टर-ऐप/): इसका तीसरा factor, “Config”, इस पैटर्न का सबसे व्यापक रूप से उद्धृत कथन है।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): कॉन्फ़िगरेशन का वह उपसमूह संभालता है जिसे गोपनीय रखना और rotate करना होगा।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): run time पर व्यवहार बदलने के लिए बाह्यीकृत सेटिंग्स उपयोग करता है।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): कॉन्फ़िगरेशन के artifact के बाहर होने पर निर्भर करता है।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): अमान्य कॉन्फ़िगरेशन के साथ शुरू होने से इनकार करें।
- [कंपोनेंट कॉन्फ़िगरेटर](../कंपोनेंट-कॉन्फ़िगरेटर/): run time पर components को फिर से कॉन्फ़िगर करता है, गतिशील कॉन्फ़िगरेशन का एक पुराना, object-स्तर रिश्तेदार।
- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): artifact और सर्वर को स्थिर करता है, जो हर परिवर्तनशील चीज़ को कॉन्फ़िगरेशन में धकेलता है।
- [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/): घटाता है कि आपको कुल कितने कॉन्फ़िगरेशन की ज़रूरत है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “External Configuration Store pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store>
- Chris Richardson, “Pattern: Externalized configuration”, microservices.io। <https://microservices.io/patterns/externalized-configuration.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 11, “Developing production-ready services”। <https://www.manning.com/books/microservices-patterns>
- Adam Wiggins, “The Twelve-Factor App: III. Config”। <https://12factor.net/config>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, अध्याय 2, “Configuration Management”।
- Microsoft, “What is Azure App Configuration?”। <https://learn.microsoft.com/en-us/azure/azure-app-configuration/overview>
- AWS, “What is AWS AppConfig?”, AWS AppConfig User Guide। <https://docs.aws.amazon.com/appconfig/latest/userguide/what-is-appconfig.html>
- Spring, “Spring Cloud Config” संदर्भ दस्तावेज़ीकरण। <https://docs.spring.io/spring-cloud-config/reference/>
- Kubernetes दस्तावेज़ीकरण, “ConfigMaps”। <https://kubernetes.io/docs/concepts/configuration/configmap/>
