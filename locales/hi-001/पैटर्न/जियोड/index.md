---
title: जियोड
slug: जियोड
category: cloud
kind: pattern
summary: अपने backend की पूरी कॉपियाँ कई भौगोलिक regions में तैनात करें, हर एक वैश्विक रूप से प्रतिकृत डेटा के विरुद्ध किसी भी उपयोगकर्ता और किसी भी request की सेवा करने में सक्षम, और उपयोगकर्ताओं को निकटतम स्वस्थ वाले पर route करें।
aliases:
  - जियोड
  - भौगोलिक नोड
  - सक्रिय-सक्रिय बहु-क्षेत्र
  - Geode
  - Geodes
  - Geographical node
  - Active-active multi-region
tags:
  - cloud
  - availability
  - latency
  - multi-region
related:
  - डिप्लॉयमेंट-स्टैम्प
  - मल्टी-लीडर-रेप्लिकेशन
  - कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप
  - फ़ेलओवर
  - स्टैटिक-स्टेबिलिटी
  - गेटवे-रूटिंग
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - शार्डिंग
---
# जियोड

## सारांश

जियोड पैटर्न भौगोलिक nodes (geodes) का एक समूह तैनात करता है, हर एक आपके application के compute की एक पूरी कॉपी, दुनिया भर के कई regions में। कोई भी geode किसी भी उपयोगकर्ता के किसी भी request की सेवा कर सकता है, क्योंकि उनके पीछे का डेटा सभी regions में प्रतिकृत है। एक वैश्विक router हर उपयोगकर्ता को सबसे निकट स्वस्थ geode पर भेजता है, इसलिए उपयोगकर्ताओं को सामान्य समय में कम latency मिलती है और एक पूरे region के विफल होने पर वे काम करते रहते हैं।

## अन्य नाम

जियोड्स (Geodes, वह बहुवचन नाम जो माइक्रोसॉफ़्ट पैटर्न के लिए उपयोग करता है), भौगोलिक नोड (geographical node), सक्रिय-सक्रिय बहु-क्षेत्र परिनियोजन (active-active multi-region deployment)।

## उद्देश्य

वैश्विक रूप से वितरित उपयोगकर्ता आधार के लिए latency घटाएँ और क्षेत्रीय outages झेलें, निष्क्रिय standbys वाले एक अकेले प्राथमिक region के बजाय, एक वैश्विक रूप से प्रतिकृत डेटा भंडार पर कई regions में विनिमेय, सक्रिय backends चलाकर।

## समस्या

एक airline के लिए एक loyalty कार्यक्रम पर विचार करें। सदस्य उड़ान भरने पर अंक कमाते हैं और उन्हें upgrades के लिए भुनाते हैं, airport kiosks पर और एक mobile app में, Sydney, São Paulo, Frankfurt, और Chicago में। backend पूर्वी United States के एक region में चलता है, पश्चिमी United States में एक warm standby के साथ।

Sydney में सदस्य कोई भी काम होने से पहले हर request के लिए 250 milliseconds या अधिक प्रतीक्षा करते हैं, और एक अंक शेष जाँच जो तीन क्रमिक कॉलें करती है एक सेकंड से अधिक लेती है। kiosk विक्रेता शिकायत करते हैं। फिर प्राथमिक region में एक networking घटना होती है। standby पर failover करने में runbook चरणों, DNS बदलावों, और डेटाबेस promotion के चालीस मिनट लगते हैं, जिसके दौरान कहीं भी कोई अंक नहीं भुना सकता। standby region, जिसके लिए आप हर महीने भुगतान करते हैं, उस क्षण तक निष्क्रिय बैठा रहा और उसका कॉन्फ़िगरेशन बासी निकला।

Asia में एक read replica जोड़ना reads में मदद करता है लेकिन writes में नहीं, और हर भुनाई एक write है। आप जो चाहते हैं वह यह है कि Sydney उपयोगकर्ताओं को Sydney से सेवा मिले, writes भी वहाँ स्वीकार हों, और एक क्षेत्रीय outage एक गैर-घटना हो क्योंकि दूसरे regions पहले से ट्रैफ़िक सेवा कर रहे हैं।

## संदर्भ और प्रभावी कारक

- **उपयोगकर्ता हर जगह हैं।** प्रकाश की गति अंतर-महाद्वीपीय round trips पर दसियों से सैकड़ों milliseconds का न्यूनतम रखती है।
- **regions विफल होते हैं।** cloud प्रदाता क्षेत्रीय outages प्रकाशित करते हैं; एक-region डिज़ाइन उन सबको विरासत में पाता है।
- **निष्क्रिय standbys सड़ते हैं।** कोई ट्रैफ़िक सेवा न करने वाली क्षमता महँगी है और अंततः ज़रूरत पड़ने पर टूटी होती है।
- **हर जगह writes का मतलब टकराव।** अगर दो regions एक ही रिकॉर्ड पर समवर्ती रूप से writes स्वीकार करते हैं, तो किसी को तय करना होगा कि परिणाम क्या है।
- **सुसंगतता latency लेती है।** मज़बूत, वैश्विक रूप से सुसंगत writes को cross-region समन्वय चाहिए, जो वह latency फिर लाता है जिसे आप हटाने की कोशिश कर रहे थे ([CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) और उसके latency-केंद्रित विस्तार, PACELC, द्वारा औपचारिक लाभ-हानि)।
- **लागत गुणा होती है।** हर geode एक पूरा stack चलाता है, और regions के बीच प्रतिकृति ट्रैफ़िक का bill बनता है।

## समाधान

हर geode को अपनी compute परत की एक पूरी, stateless तैनाती के रूप में बनाएँ: एक ही कोड, एक ही कॉन्फ़िगरेशन, एक ही APIs। डेटा को एक ऐसे भंडार में रखें जो सभी geode regions में प्रतिकृत होता है और हर एक में reads, और आदर्श रूप से writes, स्वीकार करता है। सामने एक वैश्विक router रखें।

प्रतिभागी हैं:

- **Geode**: पूरे backend की एक क्षेत्रीय तैनाती। यह requests सेवा करने के लिए आत्मनिर्भर है और किसी दूसरे region के चालू होने पर निर्भर नहीं।
- **वैश्विक रूप से प्रतिकृत डेटा भंडार**: स्थानीय reads और स्थानीय या बहु-region writes वाला एक बहु-region डेटाबेस, साथ में एक टकराव-समाधान नीति। प्रबंधित उदाहरणों में बहु-region writes वाला Azure Cosmos DB, Amazon DynamoDB global tables, और कई data centers वाला Apache Cassandra शामिल हैं।
- **वैश्विक router**: DNS-आधारित latency routing, एक [anycast](https://en.wikipedia.org/wiki/Anycast) front door, या एक वैश्विक load balancer जो हर उपयोगकर्ता को निकटतम स्वस्थ geode पर भेजता है और एक अस्वस्थ को ट्रैफ़िक भेजना बंद करता है।
- **स्वास्थ्य संकेत**: हर geode एक स्वास्थ्य endpoint उजागर करता है जिसका router वह निर्णय लेने के लिए उपयोग करता है।

दो डिज़ाइन चुनाव हावी हैं। पहला, तय करें कि कौन से ऑपरेशन [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) सह सकते हैं और उन्हें अभिसरित होने के लिए डिज़ाइन करें, उदाहरण के लिए केवल-जोड़ने वाले रिकॉर्डों या [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/) के साथ। दूसरा, उन कुछ ऑपरेशनों के लिए जो अलग regions में समवर्ती writes सह नहीं सकते, उन्हें प्रति entity एक अकेले गृह region पर pin करें, या एक ऐसा भंडार उपयोग करें जो उस उपसमूह के लिए मज़बूती से सुसंगत writes देता है।

जियोड [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/) से अलग है, जो भी stack की कई कॉपियाँ चलाता है। एक stamp अपने डेटा के साथ tenants के एक निश्चित उपसमूह की सेवा करता है, इसलिए उपयोगकर्ताओं को *अपने* stamp पर जाना होगा। एक geode *किसी की भी* सेवा करता है, क्योंकि हर geode एक ही डेटा देखता है। stamps tenants को scale out करते हैं; geodes भूगोल को scale out करते हैं।

## संरचना

```mermaid
flowchart TB
    U1[Users in Asia-Pacific] --> R{Global router<br/>latency + health}
    U2[Users in Europe] --> R
    U3[Users in the Americas] --> R
    R --> G1[Geode: Australia East]
    R --> G2[Geode: West Europe]
    R --> G3[Geode: East US]
    G1 --> D1[(Data replica)]
    G2 --> D2[(Data replica)]
    G3 --> D3[(Data replica)]
    D1 <-.->|multi-region replication| D2
    D2 <-.-> D3
    D3 <-.-> D1
```

हर उपयोगकर्ता सबसे कम latency वाले geode तक पहुँचता है। वह geode अपनी स्थानीय replica पढ़ता और लिखता है, और भंडार बदलावों को पृष्ठभूमि में दूसरे regions तक फैलाता है। अगर West Europe बंद होता है, तो router उसकी स्वास्थ्य जाँचें विफल होते देखता है और यूरोपीय उपयोगकर्ताओं को अगले-निकटतम geode पर भेजता है, जिसके पास पहले से (लगभग) सारा डेटा है और जो पहले से गर्म चल रहा है।

## उदाहरण

नीचे की loyalty सर्विस हर geode में बिना बदले चलती है। अंक कमाना एक वैश्विक रूप से अद्वितीय ID के साथ एक अपरिवर्तनीय ledger प्रविष्टि जोड़ता है, इसलिए अलग regions में समवर्ती writes बिना टकराव के मिलते हैं। भुनाना ख़तरनाक मामला है (दो महाद्वीपों पर दो kiosks एक ही अंक ख़र्च कर सकते हैं), इसलिए इसे सदस्य के गृह region पर route किया जाता है, जो उस सदस्य के लिए भुनाइयों को क्रमबद्ध करता है।

```typescript
interface LedgerEntry {
  id: string;            // globally unique; replication is idempotent on this key
  memberId: string;
  points: number;        // positive for earn, negative for redeem
  reason: string;
  region: string;        // geode that accepted the write
  createdAt: string;
}

interface Member { id: string; homeRegion: string; tier: "blue" | "silver" | "gold" }

// Implemented on a multi-region store; reads and writes hit the local replica.
interface RegionalStore {
  appendEntry(entry: LedgerEntry): Promise<void>;
  entriesFor(memberId: string): Promise<LedgerEntry[]>;
  member(memberId: string): Promise<Member | null>;
  replicationLagMs(): Promise<number>;
}

export class RedirectToHomeRegion extends Error {
  constructor(public readonly region: string) {
    super(`redemptions for this member are handled in ${region}`);
  }
}

export class InsufficientPoints extends Error {}

export class LoyaltyGeode {
  constructor(private readonly region: string, private readonly store: RegionalStore) {}

  async balance(memberId: string): Promise<number> {
    const entries = await this.store.entriesFor(memberId);
    return entries.reduce((sum, e) => sum + e.points, 0);
  }

  // Safe in any geode: appends commute, and duplicates collapse on id.
  async earn(memberId: string, flightNumber: string, points: number, idempotencyKey: string): Promise<LedgerEntry> {
    const entry: LedgerEntry = {
      id: `earn:${idempotencyKey}`,
      memberId,
      points,
      reason: `flight ${flightNumber}`,
      region: this.region,
      createdAt: new Date().toISOString(),
    };
    await this.store.appendEntry(entry);
    return entry;
  }

  // Not safe everywhere: concurrent redemptions in two regions could overspend.
  async redeem(memberId: string, points: number, idempotencyKey: string): Promise<LedgerEntry> {
    const member = await this.store.member(memberId);
    if (!member) throw new Error("unknown member");
    if (member.homeRegion !== this.region) throw new RedirectToHomeRegion(member.homeRegion);

    const available = await this.balance(memberId);
    if (available < points) throw new InsufficientPoints(`balance ${available} < ${points}`);

    const entry: LedgerEntry = {
      id: `redeem:${idempotencyKey}`,
      memberId,
      points: -points,
      reason: "upgrade",
      region: this.region,
      createdAt: new Date().toISOString(),
    };
    await this.store.appendEntry(entry);
    return entry;
  }

  // The global router probes this; a geode that cannot reach its own replica must say so.
  async health(): Promise<{ status: "healthy" | "degraded" | "unhealthy"; region: string; lagMs: number }> {
    try {
      const lagMs = await this.store.replicationLagMs();
      return { status: lagMs < 5_000 ? "healthy" : "degraded", region: this.region, lagMs };
    } catch {
      return { status: "unhealthy", region: this.region, lagMs: Number.POSITIVE_INFINITY };
    }
  }
}
```

HTTP परत redirect को किसी ऐसी चीज़ में अनुवाद करती है जिसे clients और router समझते हैं:

```typescript
declare const geode: LoyaltyGeode;
declare const regionEndpoints: Record<string, string>; // for example { "westeurope": "https://weu.loyalty.example.com" }

export async function handleRedeem(request: Request, memberId: string): Promise<Response> {
  const { points } = (await request.json()) as { points: number };
  const key = request.headers.get("idempotency-key");
  if (!key || !Number.isInteger(points) || points <= 0) return new Response("bad request", { status: 400 });

  try {
    const entry = await geode.redeem(memberId, points, key);
    return Response.json(entry, { status: 201 });
  } catch (error) {
    if (error instanceof RedirectToHomeRegion) {
      const target = regionEndpoints[error.region];
      // 307 preserves method and body, so the client can replay the same POST.
      if (target) return new Response(null, { status: 307, headers: { location: target + new URL(request.url).pathname } });
      return new Response("home region unavailable", { status: 503, headers: { "retry-after": "30" } });
    }
    if (error instanceof InsufficientPoints) return new Response(error.message, { status: 409 });
    throw error;
  }
}
```

एक गैर-गृह geode में सदस्य जो शेष देखता है वह कुछ सेकंड पीछे हो सकता है, जो प्रदर्शन के लिए ठीक है। भुनाई, जिसे अधिक ख़र्च नहीं करना चाहिए, केवल वहाँ चलती है जहाँ सदस्य के writes क्रमबद्ध हैं। अगर गृह region बंद है, तो उन सदस्यों के लिए भुनाइयाँ रुकती हैं (या एक जानबूझकर, audited चरण के साथ एक नए गृह पर failover होती हैं) जबकि हर दूसरा ऑपरेशन निकटतम geode में जारी रहता है। वह विभाजन, जहाँ अधिकांश ऑपरेशन कहीं भी चलते हैं और कुछ एक स्थान पर, वास्तविक geode डिज़ाइनों का विशिष्ट है।

## कब उपयोग करें

- आपके उपयोगकर्ता महाद्वीपों में फैले हैं और एक अकेले region की latency अनुभव को चोट पहुँचाती है।
- आपको एक पूरे cloud region के खोने के दौरान सेवा जारी रखनी है, एक हाथ के failover के बजाय सेकंडों में मापी पुनर्प्राप्ति के साथ।
- आपके अधिकांश ऑपरेशन reads हैं, या ऐसे writes हैं जिन्हें मिलने के लिए डिज़ाइन किया जा सकता है (जोड़, counters, sets, last-writer-wins fields जहाँ वह स्वीकार्य है)।
- आप पहले से बहु-region प्रतिकृति और एक दस्तावेज़ित टकराव-समाधान मॉडल वाले एक प्रबंधित डेटाबेस पर निर्भर हैं, या उसे अपना सकते हैं।
- आपकी compute परत stateless और regions में समान है, इसलिए उसे कई बार तैनात करना automate करने में सस्ता है।

## कब उपयोग न करें

- आपके उपयोगकर्ता एक भूगोल में केंद्रित हैं; availability zones वाला एक अकेला region लागत के एक अंश पर अधिकांश लचीलापन देता है।
- आपके मुख्य ऑपरेशनों को सभी writes पर मज़बूत सुसंगतता चाहिए, जैसे एक bank ledger जहाँ हर हस्तांतरण को हर पिछला हस्तांतरण देखना होगा। आप वैसे भी एक region से क्रमबद्ध करते रह जाएँगे।
- डेटा निवास नियम कुछ डेटा को उसके गृह क्षेत्राधिकार से बाहर प्रतिकृत करना मना करते हैं। इसके बजाय उस डेटा को region के अनुसार [शार्डिंग](../शार्डिंग/) या [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/) से विभाजित करें।
- आपकी टीम अभी एक region अच्छी तरह संचालित नहीं कर सकती। बहु-region सक्रिय-सक्रिय परिचालन जटिलता को गुणा करता है; पहले एक-region विश्वसनीयता में महारत हासिल करें।
- बजट तंग है। N पूरे stacks और cross-region प्रतिकृति चलाना एक-region तैनाती की कई गुना लागत हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर जगह उपयोगकर्ताओं के लिए कम latency | अलग regions में समवर्ती writes टकरा सकते हैं |
| बिना failover runbook के क्षेत्रीय outages झेलता है | प्रतिकृति विलंब regions में बासी डेटा दिखाता है |
| कोई निष्क्रिय standby क्षमता नहीं; हर region ट्रैफ़िक सेवा करता है | N पूरे stacks और cross-region डेटा हस्तांतरण की लागत |
| रखरखाव के लिए ट्रैफ़िक regions के बीच खिसक सकता है | कठिन परीक्षण: विभाजन, विलंब, और टकराव पुनरुत्पादित करना कठिन |
| हर geode समान है, जो तैनाती automation को सरल बनाता है | कुछ ऑपरेशनों को अभी भी एक अकेला गृह region चाहिए, जो routing को जटिल बनाता है |

केंद्रीय तनाव स्थानीयता और सुसंगतता के बीच है। हर ऑपरेशन जिसे आप स्थानीय रूप से पूरा होने देते हैं तेज़ है और outages झेलता है, और हर ऐसा ऑपरेशन दूसरे महाद्वीप पर एक समवर्ती से असहमत हो सकता है। जियोड तब काम करता है जब आप ऑपरेशनों को ईमानदारी से वर्गीकृत करते हैं: जो कई अभिसरित हो सकते हैं उन्हें वास्तव में अभिसारी बनाएँ, और जो कुछ नहीं हो सकते उन्हें प्रति entity एक अकेले स्वामी पर route करें। यह दिखावा करना कि सभी writes स्थानीय हो सकते हैं दोहरे ख़र्च की ओर ले जाता है; यह दिखावा करना कि कोई नहीं हो सकता आपके geodes को अतिरिक्त चरणों वाले एक अकेले region में बदल देता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **geodes को [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/) वाला बनाएँ।** एक geode को एक request सेवा करने के लिए दूसरे region को कॉल नहीं करना चाहिए। अगर करता है, तो एक दूरस्थ outage एक स्थानीय बन जाता है।
- **failover भार के लिए प्रावधान करें।** जब एक region विफल होता है, तो उसके उपयोगकर्ता दूसरों पर उतरते हैं। हर geode, या उसकी autoscaling सीमाओं, को उस उछाल को सोखने के लिए आकार दें।
- **idempotency के लिए डिज़ाइन करें।** clients एक क्षेत्रीय failover के बाद पुनःप्रयास करते हैं, संभवतः एक अलग geode के विरुद्ध। रिकॉर्ड IDs बनने वाली idempotency keys प्रतिकृत पुनःप्रयासों को एक write में समेट देती हैं।
- **टकराव समाधान स्पष्ट रूप से चुनें।** last-writer-wins चुपचाप अपडेट गिराता है; केवल-जोड़ने वाला डेटा और CRDTs बिना हानि के अभिसरित होते हैं; कस्टम merge प्रक्रियाएँ लचीली और टेस्ट करने में कठिन हैं।
- **स्वास्थ्य जाँचें अर्थपूर्ण होनी चाहिए।** अस्वस्थ रिपोर्ट करें जब geode अपनी स्थानीय डेटा replica तक नहीं पहुँच सकता, केवल प्रक्रिया चालू होने पर नहीं। [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) देखें।
- **नियमित रूप से failover का अभ्यास करें।** व्यावसायिक घंटों के दौरान production में जानबूझकर एक region ख़ाली करें। अनभ्यस्त failover पथ विफल होते हैं।
- **घड़ी धारणाओं पर नज़र रखें।** अलग regions के timestamps millisecond तक तुलनीय नहीं हैं; समवर्ती writes को क्रमबद्ध करने के लिए उन पर निर्भर न रहें जब तक आपका भंडार hybrid logical clocks या समान न दे।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट Azure Architecture Center में Geodes पैटर्न दस्तावेज़ित करता है, वैश्विक routing के लिए Azure Front Door और डेटा के लिए बहु-region writes वाले Azure Cosmos DB पर बनाया।
- अमेज़न DynamoDB global tables last-writer-wins टकराव समाधान के साथ बहु-region, बहु-सक्रिय प्रतिकृति देते हैं, AWS पर geode-शैली डिज़ाइनों का एक सामान्य आधार।
- अपाचे कैसेंड्रा की स्थानीय सुसंगतता स्तरों (जैसे `LOCAL_QUORUM`) के साथ बहु-data-center प्रतिकृति हर region को उसके अपने data center से सेवा देने का समर्थन करती है।
- वैश्विक content delivery और edge compute प्लेटफ़ॉर्म वही विचार stateless कोड पर लागू करते हैं, उसे anycast routing के पीछे कई स्थानों पर चलाते हुए।

## संबंधित पैटर्न

- [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/): stack की कई कॉपियाँ, हर एक tenants के एक उपसमूह के लिए अपने डेटा के साथ; geodes डेटा साझा करते हैं और किसी की भी सेवा करते हैं।
- [मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/): वह प्रतिकृति मॉडल जो कहीं-भी-लिखो geodes को संभव बनाता है, अपनी टकराव समस्याओं के साथ।
- [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/): डेटा संरचनाएँ जो समवर्ती क्षेत्रीय writes को स्वचालित रूप से अभिसरित होने देती हैं।
- [फ़ेलओवर](../फ़ेलओवर/): पारंपरिक सक्रिय-निष्क्रिय विकल्प जिसे geodes सक्रिय-सक्रिय से बदलते हैं।
- [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/): वह गुण जिसकी हर geode को ज़रूरत है ताकि दूसरे regions की विफलताएँ उसे प्रभावित न करें।
- [गेटवे रूटिंग](../गेटवे-रूटिंग/): एक application के भीतर requests route करता है; एक geode तैनाती का वैश्विक router regions के बीच route करता है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): वह संकेत देता है जिसे वैश्विक router अस्वस्थ geodes से बचने के लिए उपयोग करता है।
- [शार्डिंग](../शार्डिंग/): जब सब कुछ हर जगह प्रतिकृत करना संभव या अनुमत नहीं तो डेटा को key या region से विभाजित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Geode pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes>
- Microsoft, “Distribute data globally with Azure Cosmos DB”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/cosmos-db/distribute-data-globally>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 5 multi-leader replication और टकराव संचालन को कवर करता है। <https://dataintensive.net/>
- Giuseppe DeCandia et al., “Dynamo: Amazon's Highly Available Key-value Store”, *Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)*, 2007।
- Werner Vogels, “Eventually Consistent”, *Communications of the ACM*, 2009।
- Marc Shapiro, Nuno Preguiça, Carlos Baquero, और Marek Zawirski, “Conflict-Free Replicated Data Types”, *Stabilization, Safety, and Security of Distributed Systems (SSS)*, 2011।
- Eric Brewer, “CAP Twelve Years Later: How the 'Rules' Have Changed”, *IEEE Computer*, 2012।
- Daniel Abadi, “Consistency Tradeoffs in Modern Distributed Database System Design”, *IEEE Computer*, 2012। PACELC प्रस्तुत करता है।
- Amazon Web Services, “Global tables: multi-Region replication for DynamoDB”, Amazon DynamoDB Developer Guide। <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html>
