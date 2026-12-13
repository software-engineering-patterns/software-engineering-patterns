---
title: डिफ़ॉल्ट रूप से सुरक्षित
slug: डिफ़ॉल्ट-रूप-से-सुरक्षित
category: security
kind: pattern
summary: ऐसा software ship करें जिसका out-of-the-box configuration पहले से सुरक्षित हो, ताकि सुरक्षा कमज़ोर करने के लिए एक जान-बूझकर, दृश्यमान, प्रलेखित विकल्प चाहिए, इसके बजाय कि उसे मज़बूत करने में अतिरिक्त काम लगे।
aliases:
  - डिफ़ॉल्ट रूप से सुरक्षित
  - सिक्योर बाय डिफ़ॉल्ट
  - सुरक्षित डिफ़ॉल्ट
  - Secure by Default
  - Secure defaults
  - Safe by default
tags:
  - configuration
  - hardening
  - secure-by-design
  - developer-experience
related:
  - फ़ेल-सेफ़-डिफ़ॉल्ट
  - मनोवैज्ञानिक-स्वीकार्यता
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - डिफ़ेंस-इन-डेप्थ
  - कॉन्फ़िगरेशन-के-बजाय-परिपाटी
  - सीक्रेट-मैनेजमेंट
  - थ्रेट-मॉडलिंग
  - तंत्र-की-मितव्ययिता
---
# डिफ़ॉल्ट रूप से सुरक्षित

## सारांश

Secure by default का मतलब है कि एक उत्पाद जिस configuration के साथ ship होता है वह सुरक्षित वाला है। प्रमाणीकरण चालू है, encryption चालू है, network listeners बंद हैं या localhost से बँधे हैं, debugging output बंद है, और कोई साझा डिफ़ॉल्ट passwords नहीं। जो कोई कम सुरक्षित setup चाहता है वह इसे पा सकता है, लेकिन उन्हें इसे स्पष्ट रूप से माँगना होगा, और उत्पाद उस विकल्प को दृश्यमान बनाता है। बोझ हर ग्राहक से उस एक vendor पर चला जाता है जो उत्पाद बनाता है।

## अन्य नाम

सुरक्षित डिफ़ॉल्ट (Secure defaults), डिफ़ॉल्ट रूप से सुरक्षित (safe by default)। Microsoft के Security Development Lifecycle ने अपने लक्ष्यों को “SD3+C” के रूप में सारांशित किया: secure by design, secure by default, secure in deployment, और communications। 2023 में CISA और भागीदार एजेंसियों ने secure by default को अपनी Secure by Design पहल के दो स्तंभों में से एक बनाया।

## उद्देश्य

सुरक्षित configuration को वह बनाएँ जो लोगों को कुछ न करने पर मिलता है, ताकि सुरक्षा हर operator के एक hardening guide को पढ़ने, समझने, और सही ढंग से लागू करने पर निर्भर न हो।

## समस्या

2017 की शुरुआत में, attackers ने हज़ारों MongoDB डेटाबेस मिटा दिए या फिरौती के लिए रखे जो बिना प्रमाणीकरण के internet से पहुँच योग्य थे। डेटाबेस किसी चतुर अर्थ में hack नहीं हुए थे। पुराने MongoDB versions, एक कठोर configuration file के बिना शुरू किए, सभी network interfaces पर सुनते थे और प्रमाणीकरण की माँग नहीं करते थे जब तक operator इसे चालू न करे। कई operators ने कभी नहीं किया। एक installation को सुरक्षित करने पर दस्तावेज़ीकरण पूरे समय मौजूद था, और इससे कोई फ़र्क़ नहीं पड़ा। MongoDB ने उसी वर्ष बाद में जारी version 3.6 में डिफ़ॉल्ट को केवल localhost से bind करने में बदल दिया।

वही कहानी `admin/admin` के साथ ship होने वाले routers, सार्वजनिक शुरू होने वाले cloud storage buckets, production में stack traces छापने वाले वेब frameworks, और उन libraries के साथ दोहराई जाती है जिनकी सबसे आसान API certificate सत्यापन छोड़ देती है। हर बार, उत्पाद के दस्तावेज़ीकरण में एक hardening guide होता है, और हर बार installations का एक बड़ा हिस्सा इसे कभी लागू नहीं करता।

CISA मार्गदर्शन समस्या को सीधे कहता है: सुरक्षित डिफ़ॉल्ट तय करने के बजाय, निर्माता “अक्सर एक hardening guide बनाने का विकल्प चुनते हैं जिसे ग्राहकों को अपने ख़र्च पर लागू करना होता है”, और “hardening guides पर निर्भर होना बस स्केल नहीं होता।” एक hardening guide उन चीज़ों की एक सूची है जो vendor एक बार कर सकता था लेकिन इसके बजाय हज़ारों ग्राहकों से अलग-अलग, सही ढंग से, और हमेशा के लिए करने को कहता है।

## संदर्भ और प्रभावी कारक

- **अधिकांश लोग कभी डिफ़ॉल्ट नहीं बदलते।** [default effect](https://en.wikipedia.org/wiki/Default_effect) व्यवहार शोध में सबसे विश्वसनीय निष्कर्षों में से एक है, और समय के दबाव में operators कोई अपवाद नहीं।
- **सुविधा बिकती है।** एक उत्पाद जो install करते ही काम करता है उस एक से बेहतर demo करता है जो पहले certificates और passwords माँगता है।
- **पश्च संगतता दूसरी तरफ़ खींचती है।** एक असुरक्षित डिफ़ॉल्ट बदलना उस पर निर्भर मौजूदा deployments को तोड़ सकता है।
- **कुछ वातावरणों को अलग settings चाहिए।** स्थानीय विकास, air-gapped networks, और test fixtures के पास नियंत्रणों को ढीला करने के वास्तविक कारण हैं।
- **हर विकल्प की एक लागत है।** हर सुरक्षा setting उपयोगकर्ताओं के लिए एक निर्णय और आपके परखने के लिए एक संयोजन जोड़ती है। CISA नोट करता है कि आदर्श रूप से एक setting “मौजूद ही नहीं होनी चाहिए”।
- **ज़िम्मेदारी निर्माता की है।** vendor उत्पाद के जोखिमों को किसी भी ग्राहक से बेहतर समझता है और एक डिफ़ॉल्ट को सबके लिए एक बार ठीक कर सकता है।

## समाधान

हर सुरक्षा-प्रासंगिक setting के लिए सबसे सुरक्षित उचित मान चुनें और इसे डिफ़ॉल्ट बनाएँ। किसी भी कमज़ोर चीज़ के लिए स्पष्ट, नामित, और दृश्यमान opt-outs माँगें, और सबसे ख़तरनाक opt-outs को सीधे अस्वीकार करें जहाँ वे कभी अर्थपूर्ण न हों, जैसे production में। जब आप कर सकें, असुरक्षित सुविधाओं को डिफ़ॉल्ट रूप से बंद करने के बजाय पूरी तरह हटाएँ। सुरक्षित आधार रेखा से हर विचलन को ट्रैक करें और उसकी रिपोर्ट करें।

ठोस रूप से, एक secure-by-default उत्पाद:

- पहले run से प्रमाणीकरण माँगता है, बिना किसी सार्वभौमिक डिफ़ॉल्ट password के। यह या तो administrator से installation के दौरान एक सेट करवाता है या प्रति installation एक अद्वितीय उत्पन्न करता है।
- अतिरिक्त configuration के बिना network traffic और संग्रहीत secrets को encrypt करता है।
- सबसे छोटी [attack surface](https://en.wikipedia.org/wiki/Attack_surface) उजागर करता है: localhost से बँधे listeners, वैकल्पिक modules बंद, प्रशासनिक endpoints ज़रूरत होने तक निष्क्रिय।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) का अनुसरण करते हुए, नए उपयोगकर्ताओं और एकीकरणों को वह न्यूनतम विशेषाधिकार देता है जो उन्हें काम करने देता है।
- असुरक्षित विकल्पों का नाम ऐसा रखता है कि वे असुरक्षित दिखें (React में `dangerouslySetInnerHTML` प्रसिद्ध उदाहरण है) और उनके उपयोग के लिए एक लिखित कारण माँगता है।
- hardening guide को उससे बदलता है जिसे CISA एक “loosening guide” कहता है: हर सुरक्षित डिफ़ॉल्ट का दस्तावेज़ीकरण, यह क्यों मौजूद है, और इसे ढीला करके आप कौन सा जोखिम स्वीकार करते हैं।

प्रतिभागी हैं:

- **उत्पाद या library**: डिफ़ॉल्ट और configuration resolver का स्वामी।
- **Configuration resolver**: उपयोगकर्ता इनपुट को सुरक्षित डिफ़ॉल्ट के साथ मिलाता है, संयोजनों को सत्यापित करता है, और वर्जित वालों को अस्वीकार करता है।
- **असुरक्षित overrides**: स्पष्ट रूप से नामित विकल्प, हर एक एक कारण माँगता है, जो एक डिफ़ॉल्ट को ढीला करते हैं।
- **सुरक्षा रिपोर्ट**: एक startup log प्रविष्टि, metric, या admin पृष्ठ जो सुरक्षित आधार रेखा से हर सक्रिय विचलन सूचीबद्ध करता है।

इसे [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/) से अलग रखें, 1975 का Saltzer और Schroeder सिद्धांत कि पहुँच निर्णय स्पष्ट अनुमति पर आधारित होने चाहिए, ताकि जब कोई नियम लागू न हो तो उत्तर “deny” हो। Fail-safe defaults एक पहुँच जाँच के तर्क को नियंत्रित करता है। Secure by default उस configuration को नियंत्रित करता है जिसके साथ एक उत्पाद ship होता है। एक उत्पाद fail-safe पहुँच जाँचें लागू कर सकता है और फिर भी एक खुले admin port के साथ ship हो सकता है, और इसका उल्टा।

## संरचना

```mermaid
flowchart LR
    O[Operator options] --> CR[Configuration resolver]
    D[Safe defaults] --> CR
    CR -->|forbidden in production| X[Startup error]
    CR -->|allowed with reason| W[Security report and warnings]
    CR --> RC[Resolved configuration]
    RC --> S[Running service]
```

operator केवल वह देता है जो वे बदलना चाहते हैं। resolver सुरक्षित डिफ़ॉल्ट से शुरू होता है, operator के विकल्प लागू करता है, और असुरक्षित overrides को वातावरण के विरुद्ध जाँचता है। वर्जित संयोजन सर्विस को शुरू होने से पहले रोक देते हैं। अनुमत overrides दर्ज और घोषित किए जाते हैं, इसलिए एक विचलन कभी अनदेखा नहीं जाता। सर्विस केवल हल किया configuration देखती है।

## उदाहरण

यह configuration resolver एक कंपनी के आंतरिक HTTP सर्विस toolkit का है। टीमें एक-पंक्ति configuration के साथ एक सुरक्षित सर्विस पाती हैं, और हर कमज़ोरी को एक कारण के साथ एक नामित override चाहिए।

```typescript
export type Environment = "development" | "test" | "production";

interface Justified {
  reason: string;
}

export interface UnsafeOverrides {
  dangerouslyAllowPlaintextHttp?: Justified;    // e.g. TLS terminated by a sidecar
  dangerouslyAllowAnyOrigin?: Justified;
  dangerouslyDisableAuthentication?: Justified;
  dangerouslyExposeErrorDetails?: Justified;
}

export interface ServiceOptions {
  name: string;
  environment: Environment;
  listenHost?: string;
  port?: number;
  tls?: { certFile: string; keyFile: string };
  allowedOrigins?: readonly string[];
  sessionTtlMinutes?: number;
  unsafe?: UnsafeOverrides;
}

export interface ResolvedConfig {
  name: string;
  listenHost: string;
  port: number;
  tls: { certFile: string; keyFile: string } | null;
  allowedOrigins: readonly string[] | "*";
  requireAuthentication: boolean;
  exposeErrorDetails: boolean;
  cookie: { secure: boolean; httpOnly: true; sameSite: "lax" | "strict" };
  sessionTtlMinutes: number;
  securityHeaders: Readonly<Record<string, string>>;
  deviations: readonly string[];
}

const SAFE_HEADERS = {
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
} as const;

const FORBIDDEN_IN_PRODUCTION: ReadonlySet<keyof UnsafeOverrides> = new Set([
  "dangerouslyDisableAuthentication",
  "dangerouslyExposeErrorDetails",
  "dangerouslyAllowAnyOrigin",
]);

export class InsecureConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsecureConfigurationError";
  }
}

export function resolveServiceConfig(options: ServiceOptions): ResolvedConfig {
  const unsafe = options.unsafe ?? {};
  const deviations: string[] = [];

  for (const [key, value] of Object.entries(unsafe) as [keyof UnsafeOverrides, Justified | undefined][]) {
    if (!value) continue;
    if (value.reason.trim().length < 10) {
      throw new InsecureConfigurationError(`${key} needs a real reason, not "${value.reason}".`);
    }
    if (options.environment === "production" && FORBIDDEN_IN_PRODUCTION.has(key)) {
      throw new InsecureConfigurationError(`${key} is not allowed in production.`);
    }
    deviations.push(`${key}: ${value.reason}`);
  }

  if (!options.tls && !unsafe.dangerouslyAllowPlaintextHttp) {
    throw new InsecureConfigurationError("TLS is required. Provide tls, or justify dangerouslyAllowPlaintextHttp.");
  }

  const plaintext = !options.tls;
  return {
    name: options.name,
    listenHost: options.listenHost ?? "127.0.0.1", // reachable from the network only when you say so
    port: options.port ?? 8443,
    tls: options.tls ?? null,
    allowedOrigins: unsafe.dangerouslyAllowAnyOrigin ? "*" : options.allowedOrigins ?? [],
    requireAuthentication: !unsafe.dangerouslyDisableAuthentication,
    exposeErrorDetails: Boolean(unsafe.dangerouslyExposeErrorDetails),
    cookie: { secure: !plaintext || options.environment === "production", httpOnly: true, sameSite: "lax" },
    sessionTtlMinutes: Math.min(options.sessionTtlMinutes ?? 30, 12 * 60),
    securityHeaders: SAFE_HEADERS,
    deviations,
  };
}
```

इसका उपयोग ऐसा दिखता है। production सर्विस को केवल अपना नाम, वातावरण, certificate, और वह एक host चाहिए जिस पर इसे traffic स्वीकार करना है। development सर्विस settings ढीली कर सकती है, लेकिन उसे कहना होगा क्यों, और toolkit startup पर इसकी रिपोर्ट करता है।

```typescript
declare function startService(config: ResolvedConfig): Promise<void>;
declare const metrics: { gauge(name: string, value: number, tags: Record<string, string>): void };

async function boot(options: ServiceOptions): Promise<void> {
  const config = resolveServiceConfig(options);
  for (const deviation of config.deviations) {
    console.warn(`[${config.name}] security default relaxed: ${deviation}`);
  }
  metrics.gauge("security.default_deviations", config.deviations.length, { service: config.name });
  await startService(config);
}

await boot({
  name: "inventory-api",
  environment: "production",
  listenHost: "0.0.0.0",
  tls: { certFile: "/var/run/certs/tls.crt", keyFile: "/var/run/certs/tls.key" },
  allowedOrigins: ["https://inventory.example.com"],
});

await boot({
  name: "inventory-api",
  environment: "development",
  unsafe: {
    dangerouslyAllowPlaintextHttp: { reason: "local laptop only, no TLS proxy" },
    dangerouslyExposeErrorDetails: { reason: "stack traces help during local debugging" },
  },
});
```

ध्यान दें कि एक टीम कुछ न करके क्या पाती है: प्रमाणीकरण चालू, TLS आवश्यक, CORS बंद, त्रुटि विवरण छिपे, cookies `HttpOnly` और `Secure`, छोटे sessions, और सुरक्षा headers सेट। एक टीम जो कुछ कमज़ोर चाहती है उसे पा सकती है, लेकिन यह code review में “dangerously” से शुरू होने वाले एक शब्द के रूप में दिखता है जिसके बगल में एक वाक्य समझाता है क्यों, और एक dashboard पर जो प्रति सर्विस विचलन गिनता है।

## कब उपयोग करें

- कोई भी उत्पाद, library, framework, या platform जिसे दूसरे लोग install, कॉन्फ़िगर, या उस पर निर्माण करते हैं।
- आंतरिक platforms और सर्विस templates, जहाँ एक टीम के डिफ़ॉल्ट सैकड़ों सर्विसों का configuration बन जाते हैं।
- devices और उपकरण जिन्हें ग्राहक installation के बाद शायद ही कभी फिर से कॉन्फ़िगर करते हैं।
- एक operation के सुरक्षित और असुरक्षित दोनों variants वाली APIs, जैसे escaping और कच्चा output।
- नए प्रमुख versions, जहाँ आपके पास एक प्रलेखित breaking change के साथ एक असुरक्षित डिफ़ॉल्ट ठीक करने का मौक़ा है।

## कब उपयोग न करें

- उन डिफ़ॉल्ट के बहाने के रूप में जो उत्पाद को अनुपयोगी बनाते हैं। अगर सुरक्षित डिफ़ॉल्ट लोगों को setup पूरा करने से रोकता है, तो वे सबसे कम सुरक्षित वैकल्पिक रास्ता खोजेंगे। इस पैटर्न को [मनोवैज्ञानिक स्वीकार्यता](../मनोवैज्ञानिक-स्वीकार्यता/) के साथ जोड़ें।
- एक patch release में चुपचाप वह व्यवहार बदलने के लिए जिस पर मौजूदा उपयोगकर्ता निर्भर हैं। असुरक्षित डिफ़ॉल्ट जान-बूझकर, सूचना और एक migration पथ के साथ बदलें।
- बिना सुरक्षा प्रभाव वाली settings के लिए, जहाँ प्रदर्शन या सुविधा के लिए चुना डिफ़ॉल्ट ठीक है।
- एकमात्र नियंत्रण के रूप में। एक सुरक्षित डिफ़ॉल्ट नए installations की रक्षा करता है; यह उस operator के लिए कुछ नहीं करता जो जान-बूझकर इसे override करता है, इसलिए निगरानी और [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/) अभी भी मायने रखते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उन कई उपयोगकर्ताओं की रक्षा करता है जो कभी configuration नहीं बदलते | पहले-run अनुभव में अधिक कदम (certificates, passwords) |
| सुरक्षा कार्य को हर ग्राहक से एक vendor पर स्थानांतरित करता है | एक मौजूदा डिफ़ॉल्ट बदलना deployments तोड़ सकता है |
| विचलनों को स्पष्ट, समीक्षा योग्य, और मापने योग्य बनाता है | सुरक्षित डिफ़ॉल्ट असामान्य वातावरणों में फिट नहीं हो सकते |
| hardening guide और त्रुटि की गुंजाइश को सिकोड़ता है | developers “dangerously” overrides को बिना पढ़े कॉपी कर सकते हैं |
| एक सामान्य installation की हमला सतह घटाता है | configuration संभालने में अधिक सत्यापन कोड |

केंद्रीय तनाव पहले संपर्क पर सुरक्षा और सुविधा के बीच है। असुरक्षित डिफ़ॉल्ट एक उत्पाद को आज़माने में तेज़ और demo करने में आसान बनाते हैं; सुरक्षित डिफ़ॉल्ट पहले घंटे में कदम जोड़ते हैं और उसके बाद के हर घंटे की रक्षा करते हैं। इसे सुरक्षित कदमों को स्वचालित करके (certificates उत्पन्न करें, अद्वितीय credentials उत्पन्न करें, एक निर्देशित setup दें) हल करें ताकि सुरक्षित तेज़ भी हो, और ढील को संभव लेकिन स्पष्ट रखकर।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सुविधाओं को डिफ़ॉल्ट रूप से बंद करने के बजाय हटाना पसंद करें।** एक protocol जिसे आप अब ship नहीं करते ग़लती से फिर से सक्षम नहीं किया जा सकता।
- **credentials उत्पन्न करें, कभी embed न करें।** अद्वितीय प्रति-installation secrets [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) द्वारा वर्णित एक store में होते हैं, आपके source tree में नहीं।
- **startup पर विफल हों, runtime पर नहीं।** process के traffic स्वीकार करने से पहले एक असुरक्षित production configuration को अस्वीकार करें।
- **सुरक्षित API को छोटा बनाएँ।** `render(text)` escape करता है; `renderTrustedHtml(html)` नहीं। developers छोटे नाम की ओर जाते हैं।
- **एक loosening guide लिखें।** हर डिफ़ॉल्ट के लिए, प्रलेखित करें कि यह किससे रक्षा करता है और इसे ढीला करके आप क्या स्वीकार करते हैं।
- **विचलन मापें।** प्रति सर्विस और प्रति प्रकार overrides गिनें; एक बढ़ती गिनती एक संकेत है कि एक डिफ़ॉल्ट ग़लत है या एक guide अनुपस्थित है।
- **[थ्रेट मॉडलिंग](../थ्रेट-मॉडलिंग/) के साथ डिफ़ॉल्ट पर फिर से विचार करें।** नए ख़तरे बदलते हैं कि “सुरक्षित” का क्या मतलब है। TLS versions, cipher suites, और session लंबाइयाँ सभी पुरानी होती हैं।
- **डिफ़ॉल्ट परंपराएँ हैं।** [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/) सुरक्षा के लिए भी काम करता है: पारंपरिक पथ सुरक्षित वाला होना चाहिए।

## ज्ञात उपयोग

- मोंगोडीबी 3.6 ने उजागर, अप्रमाणित डेटाबेसों के बड़े पैमाने पर शोषण के बाद डिफ़ॉल्ट network binding को localhost में बदल दिया।
- अमेज़न S3 ने अप्रैल 2023 में नए buckets के लिए डिफ़ॉल्ट रूप से Block Public Access सक्षम करना और access control lists निष्क्रिय करना शुरू किया।
- ओपनबीएसडी ने लंबे समय से “secure by default” को बढ़ावा दिया है, सर्विसें बंद के साथ ship करते हुए और दशकों तक डिफ़ॉल्ट install में बहुत कम दूरस्थ छेदों का दावा करते हुए।
- रिएक्ट JSX में render किए मानों को escape करता है, और unescaped विकल्प का नाम `dangerouslySetInnerHTML` है।
- रूबी on Rails नए applications के लिए डिफ़ॉल्ट रूप से cross-site request forgery सुरक्षा सक्षम करता है।
- सीआईएसए का Secure by Design मार्गदर्शन निर्माताओं से डिफ़ॉल्ट passwords समाप्त करने, administrators के लिए MFA को opt-out बनाने, और बिना अतिरिक्त लागत के logging और single sign-on देने को कहता है।

## संबंधित पैटर्न

- [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/): पहुँच जाँचें अस्वीकार करती हैं जब तक अनुमति न दी जाए; secure by default ship किए configuration से संबंधित है।
- [मनोवैज्ञानिक स्वीकार्यता](../मनोवैज्ञानिक-स्वीकार्यता/): सुरक्षित डिफ़ॉल्ट को उपयोग योग्य भी होना चाहिए, अन्यथा लोग उन्हें override करते हैं।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): नए खाते, tokens, और एकीकरण न्यूनतम अधिकारों से शुरू होने चाहिए।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): डिफ़ॉल्ट एक परत हैं; दूसरी जान-बूझकर या ग़लत overrides पकड़ती हैं।
- [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/): पारंपरिक पथ सुरक्षित पथ है।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): जहाँ उत्पन्न, प्रति-installation credentials रहते हैं।
- [थ्रेट मॉडलिंग](../थ्रेट-मॉडलिंग/): आपको बताता है कि कौन से डिफ़ॉल्ट मायने रखते हैं और उन्हें कब बदलना है।
- [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/): कम settings का मतलब ग़लत कॉन्फ़िगर करने के कम तरीक़े।

## संदर्भ और आगे पढ़ने के लिए

- CISA और भागीदार एजेंसियाँ, *Shifting the Balance of Cybersecurity Risk: Principles and Approaches for Secure by Design Software*, अक्टूबर 2023 (पहली बार अप्रैल 2023 में प्रकाशित)। <https://www.cisa.gov/sites/default/files/2023-10/SecureByDesign_1025_508c.pdf>
- CISA, “Secure by Design”। <https://www.cisa.gov/securebydesign>
- Michael Howard और Steve Lipner, *The Security Development Lifecycle*, Microsoft Press, 2006।
- Michael Howard और David LeBlanc, *Writing Secure Code*, दूसरा संस्करण, Microsoft Press, 2002।
- UK National Cyber Security Centre, “Secure by default”। <https://www.ncsc.gov.uk/information/secure-default>
- OWASP Foundation, “A05:2021 Security Misconfiguration”, OWASP Top 10। <https://owasp.org/Top10/A05_2021-Security_Misconfiguration/>
- MongoDB दस्तावेज़ीकरण, “IP Binding in Self-Managed Deployments”। <https://www.mongodb.com/docs/manual/core/security-mongodb-configuration/>
- AWS News Blog, “Heads-Up: Amazon S3 Security Changes Are Coming in April of 2023”। <https://aws.amazon.com/blogs/aws/heads-up-amazon-s3-security-changes-are-coming-in-april-of-2023/>
- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, खंड 63, अंक 9, 1975। fail-safe defaults का स्रोत। <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia, “Secure by design”। <https://en.wikipedia.org/wiki/Secure_by_design>
