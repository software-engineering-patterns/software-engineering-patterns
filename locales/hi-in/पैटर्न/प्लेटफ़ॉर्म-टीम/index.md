---
title: प्लेटफ़ॉर्म टीम
slug: प्लेटफ़ॉर्म-टीम
category: organizational
kind: pattern
summary: एक टीम जो एक आंतरिक platform को एक उत्पाद के रूप में बनाती और चलाती है, self-service क्षमताएँ प्रदान करती है जो stream-aligned टीमों को गहरी infrastructure विशेषज्ञता के बिना वितरित करने देती हैं।
aliases:
  - प्लेटफ़ॉर्म टीम
  - मंच टीम
  - आंतरिक प्लेटफ़ॉर्म टीम
  - प्लेटफ़ॉर्म इंजीनियरिंग टीम
  - Platform Team
  - Internal Platform Team
  - Platform Engineering Team
tags:
  - organization
  - team-topology
  - platform-engineering
  - developer-experience
related:
  - स्ट्रीम-अलाइन्ड-टीम
  - एनेबलिंग-टीम
  - कॉम्प्लिकेटेड-सबसिस्टम-टीम
  - गोल्डन-पाथ
  - माइक्रोसर्विस-चेसिस
  - इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
  - डेवलपर-एक्सपीरियंस-सर्वे
  - डॉगफ़ूडिंग
---
# प्लेटफ़ॉर्म टीम

## सारांश

एक platform टीम आंतरिक सेवाएँ (deployment, runtime, data stores, observability, पहचान) प्रदान करती है जिनका अन्य टीमें self-service interfaces के ज़रिए उपभोग करती हैं। यह उन सेवाओं को एक उत्पाद मानती है, stream-aligned टीमों को अपने ग्राहकों के रूप में। इसका उद्देश्य stream-aligned टीमों पर संज्ञानात्मक भार घटाना है ताकि वे अपना समय अपनी व्यावसायिक धारा पर बिता सकें।

## अन्य नाम

आंतरिक प्लेटफ़ॉर्म टीम (Internal platform team) या प्लेटफ़ॉर्म इंजीनियरिंग टीम (platform engineering team)। यह जो उत्पाद बनाती है उसे अक्सर एक [internal developer platform](https://en.wikipedia.org/wiki/Internal_developer_platform) कहा जाता है। व्यापक अनुशासन [platform engineering](https://en.wikipedia.org/wiki/Platform_engineering) है।

## उद्देश्य

विश्वसनीय, अच्छी तरह प्रलेखित, self-service क्षमताएँ प्रदान करके stream-aligned टीमों से अविभेदित तकनीकी काम हटाएँ, ताकि हर stream-aligned टीम को अपना काम production में ले जाने के लिए कम विशेषज्ञ ज्ञान और कम handoffs चाहिए।

## समस्या

एक travel booking कंपनी में बारह product टीमें हैं। हर एक cloud में अपनी सर्विसें चलाती है। हर टीम ने अपनी deployment scripts, databases के लिए अपने Terraform modules, अपना logging सेटअप, और secrets संभालने का अपना तरीका लिखा है। उनमें से तीन अलग metrics उपकरण उपयोग करती हैं। जब एक सुरक्षा सलाह हर सर्विस से credentials घुमाने और एक base image patch करने की माँग करती है, तो इसमें दो महीने लगते हैं, क्योंकि बारह टीमों को हर एक को मुद्दा सीखना, समस्या की अपनी प्रति खोजना, और इसे अपने तरीके से ठीक करना है।

नए engineers अपना पहला महीना booking domain के बजाय टीम का infrastructure सीखने में बिताते हैं। हर टीम में वरिष्ठ engineers infrastructure काम में खींचे जाते हैं। टीमें नाममात्र स्वायत्त हैं, लेकिन स्वायत्तता महँगी है: समान ग़ैर-विभेदक समस्याओं के बारह थोड़े अलग समाधान।

विपरीत विफलता भी सामान्य है। कंपनी एक “infrastructure टीम” बनाती है जो सभी cloud संसाधनों की स्वामी है। product टीमें अब एक database के लिए tickets दर्ज करती हैं और दो सप्ताह प्रतीक्षा करती हैं। infrastructure टीम अनुरोधों से अभिभूत है, अपनी प्राथमिकताएँ डिज़ाइन करती है, और ऐसा tooling बनाती है जो किसी ने नहीं माँगा। टीमें इसके इर्द-गिर्द काम करना शुरू करती हैं। वह एक केंद्रीकृत operations queue है, एक platform नहीं।

## संदर्भ और प्रभावी कारक

- **infrastructure आवश्यक और अविभेदित है।** हर टीम को deployment, निगरानी, और data stores चाहिए, लेकिन उनमें से कोई उन चीज़ों के ज़रिए ग्राहक नहीं जीतती।
- **संज्ञानात्मक भार stream-aligned टीमों को सीमित करता है।** हर अतिरिक्त उपकरण जिसमें एक टीम को महारत हासिल करनी है उसके व्यावसायिक domain से ध्यान लेता है।
- **tickets queues बनाते हैं।** ticket-आधारित provisioning उन handoffs को फिर से प्रस्तुत करता है जिन्हें समाप्त करने के लिए stream-aligned टीमें बनाई गई थीं।
- **संगति का मूल्य है।** सुरक्षा, observability, और अनुपालन के लिए साझा defaults पूरी संपत्ति को सुरक्षित और संचालित करने में आसान बनाते हैं।
- **बहुत अधिक संगति दबाती है।** एक अनिवार्य platform जो एक टीम की ज़रूरतों में फ़िट नहीं होता workarounds पर मजबूर करता है या वैध विकल्पों को रोकता है।
- **platforms बढ़ने की प्रवृत्ति रखते हैं।** product अनुशासन के बिना, एक platform ऐसी सुविधाएँ जमा करता है जिन्हें कोई उपयोग नहीं करता और अपने आप में एक बोझ बन जाता है।

## समाधान

एक टीम बनाएँ जिसका उत्पाद platform है और जिसके ग्राहक आंतरिक टीमें हैं।

- **क्षमताओं को self-service के रूप में प्रदान करें।** टीमें एक API, एक command-line उपकरण, एक portal, या एक configuration file के ज़रिए एक सर्विस, एक database, या एक dashboard बना सकें, एक ticket दर्ज किए बिना। इस परस्पर क्रिया के लिए *Team Topologies* का शब्द X-as-a-Service है।
- **इसे एक उत्पाद के रूप में चलाएँ।** एक product manager या स्वामी, एक roadmap, उपभोक्ता टीमों के साथ उपयोगकर्ता अनुसंधान, दस्तावेज़ीकरण, release notes, और platform के लिए स्वयं service level objectives रखें।
- **सबसे पतले व्यवहार्य platform से शुरू करें।** *Team Topologies* क्षमताओं के सबसे छोटे समूह पर ज़ोर देती है जो टीमों को सार्थक रूप से तेज़ करता है। कभी-कभी वह cloud सेवाओं के एक मानक समूह का वर्णन करने वाला एक wiki पृष्ठ होता है। केवल तब अधिक बनाएँ जब माँग स्पष्ट हो।
- **paved road को आकर्षक बनाएँ, अनिवार्य नहीं।** एक [गोल्डन पाथ](../गोल्डन-पाथ/) जो विकल्पों से स्पष्ट रूप से आसान है अपनी योग्यता पर अपनाव जीतता है।
- **रचना करें, फिर से आविष्कार न करें।** cloud सेवाओं और open source उपकरणों को शुरू से बनाने के बजाय उन्हें एक सुसंगत interface के पीछे लपेटें। यह आपको [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/) से दूर रखता है।

प्रतिभागी हैं:

- **Platform टीम**: platform बनाती, चलाती, और विकसित करती है।
- **Platform**: स्पष्ट interfaces और दस्तावेज़ीकरण के साथ self-service क्षमताओं का एक चुना समूह।
- **Stream-aligned टीमें**: platform के ग्राहक, जो क्षमताओं का सेवाओं के रूप में उपभोग करते हैं।
- **अंतर्निहित प्रदाता**: cloud सेवाएँ, open source उपकरण, और अन्य आंतरिक टीमें जिनकी platform रचना करता है।

## संरचना

```mermaid
flowchart TB
    subgraph Consumers
        S1[Booking team]
        S2[Search team]
        S3[Payments team]
    end
    subgraph Platform[Internal platform]
        API[Self-service API, CLI, portal]
        D[Deployment]
        DB[Managed databases]
        O[Observability]
        SEC[Secrets and identity]
    end
    PT[Platform team] -- builds and runs --> Platform
    S1 -- X-as-a-Service --> API
    S2 -- X-as-a-Service --> API
    S3 -- X-as-a-Service --> API
    API --> D
    API --> DB
    API --> O
    API --> SEC
    D --> C[(Cloud provider)]
    DB --> C
```

stream-aligned टीमें एक अकेली self-service सतह के ज़रिए platform से परस्पर क्रिया करती हैं। वे नियमित काम के लिए platform टीम से बात नहीं करतीं। सतह के पीछे, platform cloud प्रदाता सेवाओं और उपकरणों की रचना करता है। platform टीम अपने ग्राहकों से व्यक्तिगत अनुरोधों के बारे में नहीं, roadmap के बारे में बात करती है।

## उदाहरण

self-service अक्सर एक typed विनिर्देश जैसा दिखता है जिसे एक टीम अपने repository में commit करती है। platform टीम schema, सत्यापन, और उस controller की स्वामी है जो spec को infrastructure में बदलता है। यह TypeScript platform की library है, एक आंतरिक package के रूप में प्रकाशित। यह एक सर्विस परिभाषा सत्यापित करती है, सुरक्षित defaults लागू करती है, और इसे platform के provisioning API को सौंपती है।

```typescript
// @acme/platform: owned by the platform team.
export type Tier = "critical" | "standard" | "experimental";

export interface ServiceSpec {
  name: string;
  owner: string; // owning team, used for routing alerts
  tier: Tier;
  runtime: { image: string; port: number; minReplicas?: number; maxReplicas?: number };
  database?: { engine: "postgres"; sizeGb: number };
  slo?: { availability: number; p99LatencyMs: number };
}

export interface ResolvedSpec extends Required<Omit<ServiceSpec, "database" | "slo">> {
  database?: ServiceSpec["database"] & { backups: "daily" | "hourly"; encrypted: true };
  slo: NonNullable<ServiceSpec["slo"]>;
  runtime: Required<ServiceSpec["runtime"]>;
}

export class SpecError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid service spec:\n- ${problems.join("\n- ")}`);
    this.name = "SpecError";
  }
}

const TIER_DEFAULTS: Record<Tier, { minReplicas: number; availability: number; backups: "daily" | "hourly" }> = {
  critical: { minReplicas: 3, availability: 0.999, backups: "hourly" },
  standard: { minReplicas: 2, availability: 0.995, backups: "daily" },
  experimental: { minReplicas: 1, availability: 0.99, backups: "daily" },
};

export function defineService(spec: ServiceSpec): ResolvedSpec {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,39}$/.test(spec.name)) problems.push("name must be 3-40 lowercase letters, digits, or hyphens");
  if (!spec.owner) problems.push("owner is required so alerts reach a team");
  if (!spec.runtime.image.includes("@sha256:")) problems.push("runtime.image must be pinned by digest");
  if (spec.database && spec.database.sizeGb > 500) problems.push("databases over 500 GB need a capacity review");
  if (problems.length > 0) throw new SpecError(problems);

  const defaults = TIER_DEFAULTS[spec.tier];
  const minReplicas = spec.runtime.minReplicas ?? defaults.minReplicas;
  return {
    name: spec.name,
    owner: spec.owner,
    tier: spec.tier,
    runtime: { ...spec.runtime, minReplicas, maxReplicas: spec.runtime.maxReplicas ?? minReplicas * 4 },
    database: spec.database && { ...spec.database, backups: defaults.backups, encrypted: true },
    slo: spec.slo ?? { availability: defaults.availability, p99LatencyMs: 500 },
  };
}

export async function deploy(spec: ResolvedSpec, token: string): Promise<{ url: string; dashboard: string }> {
  const response = await fetch("https://platform.internal.example.com/v1/services", {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(spec),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Platform rejected ${spec.name}: HTTP ${response.status}`);
  return (await response.json()) as { url: string; dashboard: string };
}
```

एक stream-aligned टीम इसे अपने repository में कुछ पंक्तियों के साथ उपयोग करती है। इसकी CI pipeline main branch में हर merge पर यह file चलाती है:

```typescript
// booking-service/platform.ts: owned by the booking team.
import { defineService, deploy } from "@acme/platform";

const spec = defineService({
  name: "booking-api",
  owner: "team-booking",
  tier: "critical",
  runtime: { image: "registry.example.com/booking-api@sha256:4f9c2e7a1b", port: 8080 },
  database: { engine: "postgres", sizeGb: 50 },
});

const token = process.env.PLATFORM_TOKEN;
if (!token) throw new Error("PLATFORM_TOKEN is not set");

const { url, dashboard } = await deploy(spec, token);
console.log(`booking-api deployed at ${url}; metrics at ${dashboard}`);
```

booking टीम ने कभी एक Terraform module नहीं लिखा, एक backup schedule नहीं चुना, या एक dashboard विन्यस्त नहीं किया। इसे प्रति घंटा backups और तीन replicas मिले क्योंकि इसने स्वयं को महत्वपूर्ण घोषित किया। जब अगली सुरक्षा सलाह आती है, platform टीम defaults और controller को एक बार बदलती है, और हर सर्विस बदलाव उठाती है। booking टीम का संज्ञानात्मक भार घटा, और किसी ने ticket दर्ज नहीं किया।

## कब उपयोग करें

- कई stream-aligned टीमें समान infrastructure समस्याओं को अलग-अलग और असंगत रूप से हल करती हैं।
- stream-aligned टीमें अपने समय का एक बड़ा हिस्सा अपनी व्यावसायिक धारा के बजाय infrastructure पर बिताती हैं।
- provisioning वर्तमान में tickets और queues के ज़रिए होता है जो वितरण धीमा करते हैं।
- आपको कई सर्विसों में सुसंगत सुरक्षा, अनुपालन, या observability चाहिए, और इसे audit के बजाय default रूप से प्रदान करना चाहते हैं।
- संगठन इतना बड़ा है कि एक ऐसी टीम को वित्त पोषित कर सके जिसके ग्राहक अन्य टीमें हैं, आमतौर पर जब कई stream-aligned टीमें हों।

## कब उपयोग न करें

- आपके पास एक या दो product टीमें हैं। चुनी cloud सेवाओं को सूचीबद्ध करने वाला एक साझा दस्तावेज़, या एक छोटी [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) library, एक पतला और सस्ता platform है।
- आप एक मौजूदा operations टीम का नाम बदलकर platform टीम में स्टाफ़ लगाने की योजना बनाते हैं जो tickets से काम करती रहेगी। वह एक rebrand है, एक platform नहीं।
- कोई platform के लिए product स्वामी के रूप में कार्य नहीं कर सकता। product सोच के बिना, platform ऐसी सुविधाएँ उगाता है जिन्हें कोई उपयोग नहीं करता।
- आप फ़िट की परवाह किए बिना सभी टीमों के लिए काम करने का एक तरीका अनिवार्य करना चाहते हैं। वह workarounds और आक्रोश पैदा करता है।
- क्षमता एक या दो धाराओं द्वारा उपयोग विशेष ज्ञान है, जैसे एक recommendation मॉडल। वह एक [कॉम्प्लिकेटेड-सबसिस्टम टीम](../कॉम्प्लिकेटेड-सबसिस्टम-टीम/) में फ़िट होता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| stream-aligned टीमों पर संज्ञानात्मक भार घटाता है | एक ऐसी टीम में निरंतर निवेश चाहिए जो ग्राहक सुविधाएँ ship नहीं करती |
| self-service के ज़रिए ticket queues हटाता है | एक ख़राब platform एक अड़चन बन जाता है जिस पर हर टीम निर्भर है |
| default रूप से सुसंगत सुरक्षा, अनुपालन, और observability देता है | abstractions ऐसे विवरण छिपा सकते हैं जिनकी टीमों को कभी-कभी ज़रूरत होती है |
| cross-cutting समस्याओं को हर टीम के बजाय एक बार ठीक करता है | एक inner platform बनाने का जोखिम जो cloud सेवाओं का बुरी तरह फिर से आविष्कार करता है |
| मानक पथों के ज़रिए onboarding तेज़ बनाता है | असामान्य ज़रूरतों वाली टीमें बाधित महसूस कर सकती हैं |

केंद्रीय तनाव मानकीकरण और स्वायत्तता के बीच है। एक platform तब सफल होता है जब इसका मानक पथ इतना सुविधाजनक हो कि टीमें इसे चुनें, जबकि वास्तविक कारण होने पर उन्हें पथ से हटने भी दे। उपयोगिता के बजाय आदेशों पर निर्भर platforms अपने ग्राहकों की ज़रूरत से दूर भटकने की प्रवृत्ति रखते हैं। अपनाव, संतुष्टि, और एक टीम को एक नई सर्विस production में लाने में लगने वाला समय मापें, और उन संख्याओं को roadmap चलाने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अपने ग्राहकों से बात करें।** उपभोक्ता टीमों के साथ नियमित साक्षात्कार और एक [डेवलपर एक्सपीरियंस सर्वे](../डेवलपर-एक्सपीरियंस-सर्वे/) चलाएँ। तकनीकी रुचि के बजाय उनके दर्द द्वारा प्राथमिकता दें।
- **अपना platform स्वयं उपयोग करें।** [डॉगफ़ूडिंग](../डॉगफ़ूडिंग/) यह खोजने का सबसे तेज़ तरीका है कि एक क्षमता अटपटी है।
- **दस्तावेज़ीकरण को उत्पाद का हिस्सा मानें।** एक क्षमता जिसे कोई खोज या समझ नहीं सकता संज्ञानात्मक भार नहीं घटाती।
- **service levels प्रकाशित करें।** platform हर चीज़ की एक निर्भरता है। इसे किसी भी production सर्विस की तरह service level objectives, status pages, और एक on-call rotation दें।
- **संक्षेप में सहयोग करें, फिर सेवा दें।** एक नई क्षमता बनाते समय, सीमित समय के लिए एक या दो stream-aligned टीमों के साथ निकटता से काम करें (सहयोग मोड), फिर interface स्थिर होने पर X-as-a-Service पर स्विच करें।
- **रचना पसंद करें।** अपना scheduler, database, या CI engine लिखने के बजाय प्रबंधित सेवाओं और स्थापित उपकरणों को लपेटें।
- **एक enabling टीम से भेद करें।** एक platform टीम एक उत्पाद बनाती है जिसे टीमें निरंतर उपयोग करती हैं। एक [एनेबलिंग टीम](../एनेबलिंग-टीम/) अन्य टीमों में कौशल बनाती है और फिर चली जाती है। कुछ संगठनों में दोनों होती हैं, एक ही technology पर केंद्रित।
- **platforms परतदार हो सकते हैं।** एक बड़ा platform स्वयं कई टीमों द्वारा बनाया जा सकता है, कुछ platform क्षमताओं के लिए stream-aligned, एक निचले-स्तर के platform का उपभोग करते हुए।

## ज्ञात उपयोग

- *टीम टोपोलॉजीज़* (2019) platform टीम को stream-aligned, enabling, और complicated-subsystem टीमों के साथ चार मूलभूत टीम प्रकारों में से एक के रूप में परिभाषित करती है।
- इवान बॉचर का martinfowler.com पर 2018 का लेख “What I Talk About When I Talk About Platforms” platforms को एक आकर्षक आंतरिक उत्पाद के रूप में व्यवस्थित self-service APIs, उपकरणों, सेवाओं, ज्ञान, और समर्थन के रूप में वर्णित करता है।
- क्लाउड नेटिव कंप्यूटिंग फ़ाउंडेशन (CNCF) TAG App Delivery ने cloud native computing के लिए आंतरिक platforms की क्षमताओं और विशेषताओं का वर्णन करते हुए एक Platforms White Paper प्रकाशित किया।
- बैकस्टेज, Spotify द्वारा open source किया और अब एक CNCF project, आमतौर पर आंतरिक developer platforms के लिए एक portal के रूप में उपयोग किया जाता है।

## संबंधित पैटर्न

- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): platform टीम का ग्राहक।
- [एनेबलिंग टीम](../एनेबलिंग-टीम/): एक उत्पाद प्रदान करने के बजाय coaching के ज़रिए अन्य टीमों में क्षमता बनाती है।
- [कॉम्प्लिकेटेड-सबसिस्टम टीम](../कॉम्प्लिकेटेड-सबसिस्टम-टीम/): सामान्य infrastructure के बजाय विशेषज्ञ घटकों की स्वामी है।
- [गोल्डन पाथ](../गोल्डन-पाथ/): platform के ज़रिए समर्थित, अनुशंसित मार्ग।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): एक साझा library जो platform के पहले उत्पादों में से एक हो सकती है।
- [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/): अंतर्निहित सिस्टमों की रचना करने के बजाय उन्हें फिर से बनाने का anti-pattern।
- [डेवलपर एक्सपीरियंस सर्वे](../डेवलपर-एक्सपीरियंस-सर्वे/): platform के ग्राहकों से सुनने का एक तरीका।
- [डॉगफ़ूडिंग](../डॉगफ़ूडिंग/): इसके खुरदरे किनारे खोजने के लिए platform को स्वयं उपयोग करना।

## संदर्भ और आगे पढ़ने के लिए

- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- Evan Bottcher, “What I Talk About When I Talk About Platforms”, martinfowler.com, 2018। <https://martinfowler.com/articles/talk-about-platforms.html>
- CNCF TAG App Delivery, “Platforms White Paper”। <https://tag-app-delivery.cncf.io/whitepapers/platforms/>
- Martin Fowler, “Team Topologies”, martinfowler.com, 2023। <https://martinfowler.com/bliki/TeamTopologies.html>
- Team Topologies, “Key Concepts”। <https://teamtopologies.com/key-concepts>
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018। <https://itrevolution.com/product/accelerate/>
- Wikipedia, “Platform engineering”। <https://en.wikipedia.org/wiki/Platform_engineering>
- Wikipedia, “Internal developer platform”। <https://en.wikipedia.org/wiki/Internal_developer_platform>
