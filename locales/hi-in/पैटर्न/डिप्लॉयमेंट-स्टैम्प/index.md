---
title: डिप्लॉयमेंट स्टैम्प
slug: डिप्लॉयमेंट-स्टैम्प
category: cloud
kind: pattern
summary: अपने पूरे application stack की कई स्वतंत्र, समान कॉपियाँ तैनात करें, हर एक tenants या ट्रैफ़िक के एक उपसमूह की सेवा करते हुए, और हर request को उसके stamp पर route करें।
aliases:
  - परिनियोजन मुहरें
  - डिप्लॉयमेंट स्टैम्प्स
  - स्केल इकाई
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
  - सेल-आधारित-आर्किटेक्चर
  - जियोड
  - शार्डिंग
  - मल्टीटेनेंसी
  - बल्कहेड
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
  - कैनरी-रिलीज़
  - गेटवे-रूटिंग
---
# डिप्लॉयमेंट स्टैम्प

## सारांश

एक परिनियोजन मुहर (deployment stamp) आपके application की एक पूरी, आत्मनिर्भर कॉपी है: compute, डेटा भंडार, कतारें, और caches, एक ही template से तैनात। एक विशाल परिनियोजन बढ़ाने के बजाय, आप और stamps जोड़ते हैं, हर tenant (या ट्रैफ़िक के हर टुकड़े) को उनमें से एक को सौंपते हैं, और सामने एक पतली routing परत रखते हैं जो हर request को सही stamp पर भेजती है। stamps scale की इकाई, तैनाती की इकाई, और अधिकांश विफलताओं की सीमा हैं।

## अन्य नाम

परिनियोजन मुहर (deployment stamp), scale इकाई (scale unit), सर्विस इकाई (service unit)। कुछ विक्रेता अपने stamps को “cells” कहते हैं। संबंधित लेकिन अधिक अलगाव-केंद्रित शैली [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/) के रूप में अलग से वर्णित है।

## उद्देश्य

एक बहु-tenant सिस्टम को एक अकेले परिनियोजन की सीमाओं से आगे scale करें, विफलताओं और ख़राब releases को ग्राहकों के एक अंश तक सीमित करें, और डेटा-निवास या समर्पित-क्षमता आवश्यकताएँ पूरी करें, infrastructure की एक ज्ञात-अच्छी इकाई को खींचने के बजाय दोहराकर।

## समस्या

एक software-as-a-service कंपनी clinics को एक scheduling उत्पाद बेचती है। यह एक region में एक परिनियोजन से शुरू हुई: एक web परत, एक API परत, एक relational डेटाबेस, एक cache, और एक कतार। पाँच साल और चार हज़ार clinics बाद, कई चीज़ें एक साथ चुभती हैं।

डेटाबेस प्रदाता द्वारा बेचा सबसे बड़ा instance आकार है, और माह-अंत रिपोर्टिंग फिर भी उसे संतृप्त करती है। सिस्टम जिन कुछ cloud सर्विसों पर निर्भर है उनकी प्रति-खाता या प्रति-संसाधन सीमाएँ हैं (connections, throughput इकाइयाँ, storage खाते) जिनसे टीम टकराती रहती है। जर्मनी में एक अस्पताल समूह आवश्यक करता है कि उसका डेटा यूरोपीय संघ में रहे; एक कनाडाई प्रांत कनाडा के लिए वही आवश्यक करता है। एक बड़ा ग्राहक अपने अनुबंध में समर्पित क्षमता चाहता है। और पिछले वसंत, एक bug वाली migration script ने एक मुख्य table को चालीस मिनट lock किया, हर clinic को एक साथ offline करते हुए।

अकेले परिनियोजन को बड़ा बनाना एक विकल्प नहीं रहा, और उसे अधिक लचीला बनाना निवास या समर्पित क्षमता हल नहीं करता। टीम को हर चीज़ में से एक से अधिक रखने का एक तरीक़ा चाहिए, हर मामले के लिए एक अलग सिस्टम डिज़ाइन किए बिना।

## संदर्भ और प्रभावी कारक

- **कठोर scale सीमाएँ।** हर डेटाबेस, खाते, और प्रबंधित सर्विस की छतें हैं जिन्हें ऊर्ध्वाधर scaling पार नहीं कर सकता।
- **विस्फोट दायरा।** एक अकेले परिनियोजन में, एक ख़राब release, एक ज़हरीला tenant, या एक समाप्त संसाधन सबको प्रभावित करता है।
- **डेटा निवास और अनुपालन।** कुछ tenants का डेटा एक विशिष्ट भूगोल में या समर्पित infrastructure पर रहना चाहिए।
- **शोरगुल वाले tenants।** कुछ बड़े ग्राहक कई छोटों के लिए सर्विस घटा सकते हैं।
- **परिचालन दोहराव।** हर कॉपी समान होनी चाहिए, वरना टीम कई snowflakes चलाती रह जाती है।
- **cross-tenant फ़ीचर।** tenants को फैलाने वाली कोई भी चीज़ (वैश्विक खोज, analytics, billing) tenants के अलग स्थानों पर रहने पर कठिन हो जाती है।
- **न्यूनतम इकाई की लागत।** हर stamp निश्चित लागत ढोता है, इसलिए बहुत छोटे stamps पैसा बर्बाद करते हैं।

## समाधान

पूरे stack को एक template के रूप में परिभाषित करें, आमतौर पर [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/) के साथ, और उसे बार-बार तैनात करें। हर परिनियोजन एक ज्ञात क्षमता वाला एक stamp है, उदाहरण के लिए “500 clinics या प्रति सेकंड 2,000 requests तक”। एक **tenant सूची** रखें जो रिकॉर्ड करे कि कौन सा stamp किस tenant को होस्ट करता है। सामने एक **वैश्विक routing परत** रखें जो हर request के लिए tenant खोजे और उसे उस stamp पर अग्रेषित करे। जब stamps क्षमता के पास पहुँचें, तो एक नया तैनात करें और नए tenants को वहाँ रखें। निवास के लिए, आवश्यक regions में stamps तैनात करें; समर्पित क्षमता के लिए, एक tenant को उसका अपना stamp दें।

प्रतिभागी हैं:

- **Stamp**: application और उसके डेटा भंडारों की एक पूरी कॉपी, एक region में, एक परिभाषित क्षमता के लिए आकार दी। stamps request पथ पर एक-दूसरे को कॉल नहीं करते।
- **Stamp template**: वह infrastructure और application परिभाषा जिससे हर stamp बनाया जाता है। सभी stamps एक ही वर्ज़न चलाते हैं, या एक rollout के दौरान अधिकतम एक release अलग होते हैं।
- **Tenant सूची**: एक छोटा, अत्यधिक उपलब्ध भंडार जो tenant पहचानकर्ताओं को stamps पर map करता है, साथ में हर stamp का region, क्षमता, और स्थिति।
- **वैश्विक router**: एक किनारे का component (एक वैश्विक load balancer, एक API gateway, या DNS) जो tenant हल करता है और stamp पर अग्रेषित करता है। [गेटवे रूटिंग](../गेटवे-रूटिंग/) देखें।
- **Control plane**: वे प्रक्रियाएँ जो stamps बनाती हैं, tenants सौंपती हैं, tenants को stamps के बीच ले जाती हैं, और stamp दर stamp releases rollout करती हैं।

इसकी तुलना सूची के पड़ोसियों से करें। [शार्डिंग](../शार्डिंग/) केवल डेटा को विभाजित करता है; compute साझा है। एक stamp सब कुछ विभाजित करता है। एक [जियोड](../जियोड/) भी पूरी कॉपियाँ तैनात करता है, लेकिन हर geode वैश्विक रूप से प्रतिकृत डेटा के विरुद्ध किसी भी उपयोगकर्ता की सेवा कर सकता है, जबकि एक tenant ठीक एक stamp में रहता है। [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/) दोष अलगाव पर अधिक ज़ोर और एक जानबूझकर न्यूनतम router के साथ वही संरचना उपयोग करता है; व्यवहार में, एक अच्छी तरह बना stamp डिज़ाइन एक cell डिज़ाइन है।

## संरचना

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

एक request वैश्विक router तक पहुँचता है, जो tenant पहचानता है (host नाम, एक token claim, या एक path खंड से), सूची में उसका stamp खोजता है (आमतौर पर एक cache के ज़रिए), और उसे अग्रेषित करता है। stamp के अंदर, सब कुछ स्थानीय है: API, डेटाबेस, और कतार अकेले उसी stamp के हैं। control plane request पथ के बाहर बैठता है। अगर Stamp 2 विफल होता है, तो Stamps 1 और 3 पर tenants नोटिस नहीं करते।

## उदाहरण

application पक्ष के तीन काम हैं: नए tenants रखना, requests route करना, और releases को stamps में लहरों में rollout करना। infrastructure निर्माण स्वयं templates (Bicep, Terraform, CloudFormation, या समान) में रहेगा जिन्हें control plane बुलाता है।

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

router प्रति request एक बार tenant हल करता है और स्थानों को cache करता है, क्योंकि सूची एक bottleneck या विफलता का एकल बिंदु नहीं बननी चाहिए।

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

releases stamp दर stamp जाते हैं। एक canary stamp को पहले नया वर्ज़न मिलता है, फिर क्रमिक रूप से बड़ी लहरें, लहरों के बीच एक स्वास्थ्य द्वार के साथ।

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

समस्या कथन जैसा एक ख़राब migration अब पहले, सबसे छोटे stamp पर रुकता है, चार हज़ार के बजाय शायद कुछ दर्जन clinics को प्रभावित करते हुए।

## कब उपयोग करें

- आप एक अकेले परिनियोजन या उसकी निर्भर प्रबंधित सर्विसों की scale सीमाओं से टकरा चुके हैं, या जल्द टकराएँगे।
- आप कई tenants की सेवा करते हैं और विफलताओं, शोरगुल वाले tenants, और ख़राब releases का विस्फोट दायरा सीमित करना चाहते हैं।
- कुछ tenants को अनुबंध द्वारा विशेष regions में डेटा निवास या समर्पित infrastructure चाहिए।
- tenant कार्यभार ज़्यादातर स्वतंत्र हैं, इसलिए कुछ ही requests को एक से अधिक tenant के डेटा की ज़रूरत है।
- आप पूरे stack को कोड के रूप में परिभाषित और दोहराने योग्य रूप से तैनात कर सकते हैं।
- आप एक release सुरक्षा तंत्र के रूप में क्रमिक, stamp-दर-stamp rollouts चाहते हैं।

## कब उपयोग न करें

- एक परिनियोजन आराम से आपका भार संभालता है और वर्षों तक ऐसा करने की संभावना है। stamps निश्चित लागत और परिचालन काम को गुणा करते हैं।
- उपयोगकर्ताओं को नियमित रूप से वास्तविक समय में tenants के पार डेटा चाहिए, जैसे एक social network जहाँ कोई भी उपयोगकर्ता किसी दूसरे से अंतःक्रिया कर सकता है। इसके बजाय एक [जियोड](../जियोड/) या डेटा-स्तर [शार्डिंग](../शार्डिंग/) पर विचार करें।
- आपका infrastructure अभी भी हाथ से बना है। automation के बिना stamps भटकते snowflakes बनते हैं।
- एकमात्र समस्या एक बहुत बड़ा डेटाबेस है। पहले डेटा विभाजित करें; एक पूरा stamp आपकी ज़रूरत से अधिक हो सकता है।
- आप एक stamp का न्यूनतम आकार वहन नहीं कर सकते, उदाहरण के लिए क्योंकि हर एक को एक महँगा समर्पित डेटाबेस cluster चाहिए और आपके पास कम tenants हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| stamps जोड़कर लगभग-रैखिक scale | प्रति stamp निश्चित लागत; छोटे stamps अकुशल हैं |
| विफलताएँ और ख़राब releases एक stamp तक सीमित हैं | cross-tenant queries, रिपोर्टिंग, और खोज को अलग pipelines चाहिए |
| डेटा निवास और समर्पित tenants के लिए स्वाभाविक फ़िट | tenant सूची और router महत्वपूर्ण वैश्विक components हैं |
| stamp दर stamp सुरक्षित, क्रमिक rollouts | एक tenant को stamps के बीच ले जाना एक कठिन डेटा-migration समस्या है |
| शोरगुल वाले tenants केवल अपने stamp पड़ोसियों को प्रभावित करते हैं | निगरानी, patch, और वर्ज़न क़दम में रखने को अधिक परिनियोजन |
| हर stamp परीक्षित, ज्ञात सीमाओं के भीतर रहता है | प्रति stamp क्षमता योजना और पुनर्संतुलन निरंतर प्रयास लेते हैं |

केंद्रीय तनाव अलगाव और वैश्विक सुसंगति के बीच है। हर गुण जो stamps को आकर्षक बनाता है (स्वतंत्रता, सीमांकन, स्थानीयता) tenants को फैलाने वाली किसी भी चीज़ को कठिन बनाता है: वैश्विक admin दृश्य, cross-tenant analytics, कई tenants से संबंधित उपयोगकर्ता खाते, और tenant स्थानांतरण। जल्दी तय करें कि कौन से फ़ीचर वास्तव में वैश्विक हैं, उन्हें सभी stamps से भरी अलग, asynchronous सर्विसों के रूप में बनाएँ, और request पथ को सख़्ती से एक stamp के अंदर रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **router को पतला और स्थैतिक रखें।** वैश्विक router को केवल खोजना और अग्रेषित करना चाहिए। स्थानों को cache करें और इसे ऐसे डिज़ाइन करें कि सूची अनुपलब्ध होने पर यह अपने cache से काम करता रहे, [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/) की भावना में।
- **stamps को परीक्षित सीमाओं से आकार दें।** एक stamp का वास्तविक छत खोजने के लिए load-test करें, फिर उसकी क्षमता उससे काफ़ी नीचे सेट करें। एक लक्ष्य भराव, जैसे 80 प्रतिशत, पर tenants रखना बंद करें।
- **पहले दिन से tenant स्थानांतरण की योजना बनाएँ।** बड़े tenants बढ़ते हैं। ज़रूरत पड़ने से पहले एक migration पथ बनाएँ (डेटा कॉपी करें, दोहरा-लिखें या जमाएँ, सूची प्रविष्टि बदलें, ख़ाली करें)।
- **वर्ज़न विषमता सामान्य है।** एक rollout के दौरान, stamps अलग वर्ज़न चलाते हैं। साझा अनुबंध (सूची schema, router protocol, वैश्विक सर्विसों को भेजे इवेंट) को आसन्न वर्ज़नों में काम करना होगा।
- **सारी telemetry को stamp id से tag करें।** dashboards और alerts को प्रति-stamp स्वास्थ्य दिखाना चाहिए ताकि एक ख़राब stamp दिखाई दे और औसत में न खो जाए।
- **stamps को rollout rings के रूप में उपयोग करें।** पहले एक आंतरिक या कम-जोखिम stamp पर तैनात करके [कैनरी रिलीज़](../कैनरी-रिलीज़/) के साथ जोड़ें।
- **stamps को एक-दूसरे को synchronously कॉल न करने दें।** request पथ पर कोई भी cross-stamp कॉल वही साझा भाग्य फिर लाती है जिसे आप हटाने की कोशिश कर रहे थे।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट Azure Architecture Center में Deployment Stamps पैटर्न दस्तावेज़ित करता है, और उसका multitenancy मार्गदर्शन SaaS उत्पादों के लिए stamps को एक प्राथमिक scaling दृष्टिकोण के रूप में उपयोग करता है।
- माइक्रोसॉफ़्ट का Azure Mission-Critical मार्गदर्शन क्षेत्रीय, स्वतंत्र रूप से तैनात करने योग्य “stamps” को अपने मुख्य लचीलापन निर्माण खंड के रूप में उपयोग करता है।
- स्लैक ने zonal विफलताओं का प्रभाव सीमित करने के लिए अपनी सबसे महत्वपूर्ण उपयोगकर्ता-सामने सर्विसों को availability zones के इर्द-गिर्द संगठित एक cellular architecture पर ले जाने का वर्णन किया।
- एडब्ल्यूएस cell-based architecture को प्रभाव का दायरा घटाने के एक तरीक़े के रूप में दस्तावेज़ित करता है, cell आकार, routing, और migration पर मार्गदर्शन के साथ।

## संबंधित पैटर्न

- [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/): दोष अलगाव के इर्द-गिर्द रखी वही संरचना; stamps और cells निकट चचेरे भाई हैं।
- [जियोड](../जियोड/): stack की पूरी कॉपियाँ जो हर एक किसी भी उपयोगकर्ता की सेवा कर सकती हैं, tenants के एक निश्चित समूह की मालिक होने के बजाय।
- [शार्डिंग](../शार्डिंग/): केवल डेटा विभाजित करता है; stamps पूरा stack विभाजित करते हैं।
- [मल्टीटेनेंसी](../मल्टीटेनेंसी/): stamps कई tenants होस्ट करने का एक तरीक़ा हैं, “सब कुछ साझा” और “प्रति tenant एक परिनियोजन” के बीच।
- [बल्कहेड](../बल्कहेड/): अलग डिब्बों का सामान्य विचार, यहाँ पूरे परिनियोजनों के स्तर पर लागू।
- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): जो समान, दोहराने योग्य stamps को संभव बनाता है।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): stamps स्वाभाविक canary rings बनाते हैं।
- [गेटवे रूटिंग](../गेटवे-रूटिंग/): stamps के सामने की routing परत।
- [शफ़ल शार्डिंग](../शफ़ल-शार्डिंग/): एक परिष्करण जो साझा भाग्य को और सिकोड़ने के लिए हर tenant को संसाधनों का एक संयोजन सौंपता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Deployment Stamps pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp>
- Microsoft, “Architectural approaches for a multitenant solution”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/overview>
- Microsoft, “Application design of mission-critical workloads on Azure”, Azure Well-Architected Framework। <https://learn.microsoft.com/en-us/azure/well-architected/mission-critical/mission-critical-application-design>
- Microsoft, “Geode pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes>
- AWS, “Reducing the Scope of Impact with Cell-Based Architecture”, AWS Well-Architected whitepaper। <https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html>
- Slack Engineering, “Slack's Migration to a Cellular Architecture”। <https://slack.engineering/slacks-migration-to-a-cellular-architecture/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। bulkheads और साझा भाग्य सीमित करने पर पृष्ठभूमि। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Kief Morris, *Infrastructure as Code*, दूसरा संस्करण, O'Reilly, 2020।
