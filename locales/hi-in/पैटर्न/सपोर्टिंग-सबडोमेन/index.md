---
title: सपोर्टिंग सबडोमेन
slug: सपोर्टिंग-सबडोमेन
category: domain-driven-design
kind: pattern
summary: व्यवसाय का एक हिस्सा जो आपके संचालन के तरीक़े के लिए विशिष्ट है और जिस पर core निर्भर है, लेकिन जो आपको भिन्न नहीं बनाता, इसलिए आप इसे स्वयं जितना सरल हो सके बनाते हैं।
aliases:
  - सहायक उपडोमेन
  - सपोर्टिंग सबडोमेन
  - Supporting Subdomain
tags:
  - strategic-design
  - domain-modeling
  - build-versus-buy
  - team-organization
related:
  - कोर-डोमेन
  - जेनेरिक-सबडोमेन
  - बाउंडेड-कॉन्टेक्स्ट
  - कॉन्टेक्स्ट-मैप
  - कस्टमर-सप्लायर
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - सबडोमेन-के-अनुसार-विभाजन
  - एंटी-करप्शन-लेयर
---
# सपोर्टिंग सबडोमेन

## सारांश

एक supporting subdomain व्यवसाय का एक हिस्सा है जो आपके संचालन के विशेष तरीक़े के कारण मौजूद है, इसलिए कोई vendor इसे नहीं बेचता, लेकिन यह वह नहीं जिसके लिए ग्राहक आपको चुनते हैं। [कोर डोमेन](../कोर-डोमेन/) इस पर निर्भर है, इसीलिए इसे काम करना है, फिर भी यह आपके सबसे गहरे मॉडलिंग प्रयास का पात्र नहीं। पैटर्न कहता है कि इसे पहचानें, इसे एक स्पष्ट सीमा दें, और इसे ज़रूरत पूरी करने वाले सबसे सरल डिज़ाइन से बनाएँ, अक्सर एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) या CRUD application, तदनुसार staff और शासित।

## उद्देश्य

एक आवश्यक, व्यवसाय-विशिष्ट क्षमता को ठीक उतना निवेश दें जितना उसे चाहिए: विश्वसनीय होने और core की अच्छी सेवा करने के लिए पर्याप्त, और अधिक नहीं, ताकि मॉडलिंग प्रतिभा और ध्यान core domain पर केंद्रित रहें।

## समस्या

एक digital freight brokerage पर विचार करें। shippers loads post करते हैं; broker उन्हें ले जाने के लिए trucking carriers खोजता है। कंपनी अपने pricing और matching engine पर प्रतिस्पर्धा करती है, जो भविष्यवाणी करता है कि अगले सप्ताह एक lane की लागत क्या होगी और हर load को उस carrier को देता है जो उसे एक अच्छे margin पर स्वीकार करने की सबसे अधिक संभावना रखता है। वह engine core domain है, और उसे सबसे मज़बूत engineers मिलते हैं।

हालाँकि, किसी carrier को load देने से पहले, उसे onboard करना होता है। broker जाँचता है कि carrier का परिचालन प्राधिकार सक्रिय है, कि उसका बीमा प्रमाणपत्र माल मूल्य को कवर करता है, कि उसने broker-carrier समझौते पर हस्ताक्षर किए हैं, और कि वह एक चोरी घटना के बाद एक आंतरिक do-not-use सूची पर नहीं है। ये नियम इस broker की अपनी जोखिम क्षमता और अनुबंधों को दर्शाते हैं। बाज़ार में कोई उत्पाद इसे उस तरह नहीं करता जैसे उन्हें चाहिए, और जिन generic अनुपालन उपकरणों का उन्होंने मूल्यांकन किया वे इसका केवल आधा कवर करते थे।

दो विफलता मोड आते हैं। पहले में, onboarding को एक बाद के विचार के रूप में माना जाता है: कुछ scripts और operations द्वारा बनाए रखी एक spreadsheet। matching engine उन carriers को loads देता है जिनका बीमा पिछले महीने समाप्त हो गया, और कंपनी एक दावे का भुगतान करती है। दूसरे में, एक उत्साही टीम onboarding को पूरा उपचार देती है: समृद्ध [एग्रीगेट](../एग्रीगेट/), domain events, event sourcing, और एक छह-महीने का roadmap। onboarding सुंदर बन जाता है और pricing engine एक प्रतिस्पर्धी से पीछे रह जाता है। किसी भी टीम ने नहीं पूछा कि onboarding किस प्रकार का subdomain है।

## संदर्भ और प्रभावी कारक

- **core को इसकी ज़रूरत है।** अगर supporting क्षमता विफल होती है, तो core ग़लत या अवैध परिणाम देता है।
- **कोई इसे नहीं बेचता।** यह आपकी अपनी प्रक्रियाओं, अनुबंधों, या नियमों को encode करता है, इसलिए ख़रीदना एक विकल्प नहीं, या उपलब्ध उत्पाद ख़राब फिट होते हैं।
- **यह भिन्न नहीं बनाता।** ग्राहक यहाँ एक अधिक सुरुचिपूर्ण डिज़ाइन पर ध्यान नहीं देंगे। वे केवल तब ध्यान देते हैं जब यह टूटता है।
- **तर्क आमतौर पर साधारण है।** अधिकांश supporting subdomains डेटा प्रविष्टि, सत्यापन, workflows, और रिपोर्टें हैं, जटिल अपरिवर्तनीय नहीं।
- **सरल कोड सड़ने की प्रवृत्ति रखता है।** “इसे सरल रखें” “कोई इसका स्वामी नहीं” में फिसल सकता है, और यही spreadsheet परिदृश्य का कारण है।
- **वर्गीकरण बदल सकता है।** एक supporting क्षेत्र जो लाभ का एक स्रोत निकलता है उसे core में पदोन्नति की ज़रूरत हो सकती है, उससे जुड़े पुनः डिज़ाइन के साथ।

## समाधान

हर subdomain को वर्गीकृत करें, और जब एक व्यवसाय-विशिष्ट हो लेकिन भिन्नताकारी नहीं, तो इसे supporting मानें:

1. **इसे in-house बनाएँ, सरलता से।** सबसे कम विस्तृत architecture पसंद करें जो इसे सही रखे: CRUD screens, एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/), एक [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/), एक low-code उपकरण, या एक छोटी सर्विस। समृद्ध [डोमेन मॉडल](../डोमेन-मॉडल/) तकनीकों को core के लिए आरक्षित रखें।
2. **इसे एक सीमा दें।** इसे अपने [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) में रखें ताकि इसका डेटा और शब्दावली core के साथ न उलझें। अपना एक schema अक्सर पर्याप्त है।
3. **core को जो चाहिए, core के शब्दों में उजागर करें।** core को शायद ही कभी पूरे supporting मॉडल की ज़रूरत होती है। इसे एक उत्तर चाहिए: “क्या यह carrier इस load के लिए पात्र है?” उस उत्तर को एक संकीर्ण interface के रूप में प्रकाशित करें।
4. **संबंध पर सहमत हों।** [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) में, core आमतौर पर supporting संदर्भ का एक downstream ग्राहक है, एक [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/) व्यवस्था में जहाँ core की ज़रूरतें supporting टीम की प्राथमिकताओं को चलाती हैं।
5. **इसे समझदारी से staff करें।** junior developers, एक platform समूह, या एक outsourced टीम एक supporting subdomain की अच्छी तरह स्वामी हो सकती है, जब तक कोई स्पष्ट रूप से जवाबदेह है।

प्रतिभागी हैं:

- **Core domain**: उपभोक्ता जिसकी सटीकता supporting क्षमता पर निर्भर है।
- **Supporting subdomain**: व्यवसाय-विशिष्ट क्षमता, एक सरल डिज़ाइन से लागू।
- **प्रकाशित interface**: एक छोटी, स्थिर query या command सतह जिसे core बुलाता है।
- **स्वामी**: supporting संदर्भ को विश्वसनीय रखने के लिए ज़िम्मेदार एक नामित टीम।

एक [जेनेरिक सबडोमेन](../जेनेरिक-सबडोमेन/) से मुख्य भेद यह है कि समाधान कहाँ से आता है। Generic का मतलब है “हर किसी की यह समस्या एक ही तरह है”, इसलिए आप ख़रीदते या अपनाते हैं। Supporting का मतलब है “यह हमारे लिए विशिष्ट है लेकिन हम इसकी वजह से नहीं जीतते”, इसलिए आप सस्ते में बनाते हैं।

## संरचना

```mermaid
flowchart LR
    subgraph Core["Core: pricing and matching"]
        ME[Load matcher]
    end
    subgraph Supporting["Supporting: carrier onboarding"]
        API[[Eligibility interface]]
        TS[Onboarding scripts]
        DB[(Carrier records)]
        UI[Ops admin screens]
    end
    subgraph Generic["Generic"]
        FMCSA[Authority lookup service]
    end
    ME -->|isEligible carrier, load| API
    API --> TS
    TS --> DB
    UI --> TS
    TS --> FMCSA
```

load matcher eligibility interface के ज़रिए एक अकेला प्रश्न पूछता है। उसके पीछे, onboarding संदर्भ सादा है: admin screens और scripts जो carrier records पढ़ते और लिखते हैं और कभी-कभी एक बाहरी प्राधिकार lookup बुलाते हैं। core कभी बीमा प्रमाणपत्र या समझौता versions नहीं देखता, केवल कारणों के साथ एक हाँ या ना।

## उदाहरण

onboarding संदर्भ एक प्रश्न उजागर करता है। इसका type इस बात के इर्द-गिर्द डिज़ाइन किया गया है कि core को तय करने के लिए क्या चाहिए, इस बात के इर्द-गिर्द नहीं कि onboarding डेटा कैसे संग्रहीत करता है।

```typescript
// Published interface of the supporting context.
export type IneligibilityReason =
  | "authority-inactive"
  | "insurance-expired"
  | "insurance-below-cargo-value"
  | "agreement-unsigned"
  | "blocked";

export type Eligibility =
  | { eligible: true }
  | { eligible: false; reasons: IneligibilityReason[] };

export interface CarrierEligibility {
  check(carrierId: string, load: { cargoValueCents: number; pickupDate: Date }): Promise<Eligibility>;
}
```

अंदर, कार्यान्वयन जान-बूझकर सरल है। यह कुछ tables पर एक transaction script है। कोई aggregates या domain events नहीं क्योंकि नियम एक छोटी जाँच-सूची हैं और डेटा admin screens के ज़रिए बदलता है।

```typescript
interface CarrierRow {
  id: string;
  authorityStatus: "active" | "inactive" | "revoked";
  insuranceExpiresOn: Date | null;
  cargoCoverageCents: number;
  agreementSignedVersion: number | null;
  blockedReason: string | null;
}

interface Database {
  queryOne<T>(sql: string, params: unknown[]): Promise<T | undefined>;
}

const CURRENT_AGREEMENT_VERSION = 4;

export class SqlCarrierEligibility implements CarrierEligibility {
  constructor(private readonly db: Database) {}

  async check(
    carrierId: string,
    load: { cargoValueCents: number; pickupDate: Date },
  ): Promise<Eligibility> {
    const carrier = await this.db.queryOne<CarrierRow>(
      `SELECT id, authority_status AS "authorityStatus",
              insurance_expires_on AS "insuranceExpiresOn",
              cargo_coverage_cents AS "cargoCoverageCents",
              agreement_signed_version AS "agreementSignedVersion",
              blocked_reason AS "blockedReason"
         FROM carriers WHERE id = $1`,
      [carrierId],
    );
    if (!carrier) throw new Error(`Unknown carrier ${carrierId}`);

    const reasons: IneligibilityReason[] = [];
    if (carrier.authorityStatus !== "active") reasons.push("authority-inactive");
    if (!carrier.insuranceExpiresOn || carrier.insuranceExpiresOn < load.pickupDate) {
      reasons.push("insurance-expired");
    } else if (carrier.cargoCoverageCents < load.cargoValueCents) {
      reasons.push("insurance-below-cargo-value");
    }
    if ((carrier.agreementSignedVersion ?? 0) < CURRENT_AGREEMENT_VERSION) {
      reasons.push("agreement-unsigned");
    }
    if (carrier.blockedReason !== null) reasons.push("blocked");

    return reasons.length === 0 ? { eligible: true } : { eligible: false, reasons };
  }
}
```

इसके विपरीत, core domain का एक समृद्ध मॉडल है। यह eligibility को कई इनपुटों में से एक के रूप में उपभोग करता है और अपना ध्यान उस पर रखता है जिसमें यह अच्छा है।

```typescript
interface Load {
  id: string;
  laneId: string;
  cargoValueCents: number;
  pickupDate: Date;
}

interface CarrierCandidate {
  carrierId: string;
  acceptanceProbability: number; // from the pricing model
  expectedMarginCents: number;
}

interface CandidateRanker {
  rank(load: Load): Promise<CarrierCandidate[]>;
}

export class LoadOfferPlanner {
  constructor(
    private readonly ranker: CandidateRanker,
    private readonly eligibility: CarrierEligibility,
  ) {}

  async planOffers(load: Load, maxOffers: number): Promise<CarrierCandidate[]> {
    const ranked = await this.ranker.rank(load);
    const offers: CarrierCandidate[] = [];

    for (const candidate of ranked) {
      if (offers.length === maxOffers) break;
      const result = await this.eligibility.check(candidate.carrierId, load);
      if (result.eligible) offers.push(candidate);
    }
    return offers;
  }
}

// Usage
declare const ranker: CandidateRanker;
declare const db: Database;
const planner = new LoadOfferPlanner(ranker, new SqlCarrierEligibility(db));
const offers = await planner.planOffers(
  { id: "LD-88213", laneId: "CHI-ATL", cargoValueCents: 18_500_000, pickupDate: new Date("2026-12-14") },
  3,
);
console.log(offers.map((o) => o.carrierId));
```

असमानता ही मुद्दा है। onboarding कोड सादे तर्क की लगभग 50 पंक्तियाँ है जिसे एक नया कर्मचारी दूसरे दिन बदल सकता है। matching engine वह जगह है जहाँ कंपनी मॉडलों, प्रयोगों, और सावधान डिज़ाइन में निवेश करती है। दोनों परखे गए हैं, दोनों के स्वामी हैं, और उनके बीच की सीमा एक अकेला interface है।

## कब उपयोग करें

- क्षमता core द्वारा आवश्यक है लेकिन ग्राहक इसके कारण आपको नहीं चुनेंगे।
- यह आपकी अपनी प्रक्रियाओं, अनुबंधों, या नीतियों को दर्शाती है, इसलिए कोई तैयार उत्पाद भारी अनुकूलन के बिना फिट नहीं होता।
- व्यावसायिक तर्क साधारण है: सत्यापन, workflow कदम, डेटा संग्रह, रिपोर्टिंग।
- आपको तय करना है कि सिस्टम के एक हिस्से में कितनी engineering निवेश करनी है और आप एक सैद्धांतिक उत्तर चाहते हैं।
- आप [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/) के साथ एक monolith विभाजित कर रहे हैं और संदर्भों को रणनीतिक मूल्य के अनुसार क्रमबद्ध करना है।
- आप एक कम अनुभवी या बाहरी टीम को स्वामित्व के लिए एक सुसीमित, कम-जोखिम क्षेत्र देना चाहते हैं।

## कब उपयोग न करें

- एक परिपक्व उत्पाद या open-source उपकरण पहले से इसे अच्छी तरह हल करता है। तब यह generic है: बनाने के बजाय ख़रीदें या अपनाएँ।
- क्षेत्र वह है जहाँ आप वास्तव में प्रतिस्पर्धा करते हैं, भले ही यह साधारण दिखे। अगर एक बेहतर onboarding प्रवाह वह कारण होता जिससे carriers आपकी brokerage पसंद करते हैं, तो onboarding core होता।
- तर्क वास्तव में जटिल है, परस्पर क्रिया करने वाले अपरिवर्तनीयों और domain विशेषज्ञों से बार-बार नियम बदलावों के साथ। एक सरल डिज़ाइन ढह जाएगा; इसे अधिक सावधानी से मानें, और पूछें कि क्या यह वास्तव में supporting है।
- पूरा सिस्टम इतना छोटा है कि रणनीतिक वर्गीकरण औपचारिकता है। एक codebase वाली तीन-व्यक्ति टीम को इसकी ज़रूरत नहीं हो सकती।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| मॉडलिंग प्रयास को core पर केंद्रित करता है | अगर जटिलता बिना ध्यान दिए बढ़ती है तो सरल डिज़ाइन बदलना कठिन हो सकते हैं |
| एक generic उत्पाद के विपरीत, व्यवसाय में ठीक फिट होता है | आप इसे स्वयं बनाते और बनाए रखते हैं, बिना किसी vendor के लागत साझा किए |
| कम-कौशल, कम-लागत staffing और outsourcing व्यवहार्य बनते हैं | निम्न दर्जा उपेक्षा और चुपचाप क्षय की ओर ले जा सकता है |
| स्पष्ट सीमा नुक़सान को सीमित करती है जब यह अंदर से अव्यवस्थित हो | बाद में core में पदोन्नति के लिए फिर से लिखना पड़ सकता है |
| CRUD, scripts, या low-code उपकरणों से तेज़ डिलीवरी | core के साथ एकीकरण अनुबंध अभी भी बनाए रखने हैं |

केंद्रीय तनाव मितव्ययिता और सटीकता के बीच है। आप एक ऐसी क्षमता पर जितना कम हो सके ख़र्च करना चाहते हैं जो आपको सीधे पैसा नहीं कमाती, फिर भी अगर यह क्षमता ग़लत है तो core सही नहीं हो सकता। पैटर्न “सरल” को “लापरवाह” से अलग करके इसे हल करता है: डिज़ाइन सरल रखें, लेकिन संदर्भ को एक स्पष्ट स्वामी, tests, और एक संकीर्ण, स्थिर interface दें। उन संकेतों पर नज़र रखें कि वर्गीकरण बदल गया है, जैसे नियमों का गुणा होना, domain विशेषज्ञों का बार-बार बदलाव माँगना, या व्यवसाय का क्षमता के बारे में एक बिक्री बिंदु के रूप में बात करना शुरू करना।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **interface को core की तरफ़ से डिज़ाइन करें।** पूछें कि core क्या निर्णय लेता है और ठीक वही उजागर करें। एक संकीर्ण interface आपको बाद में core को तोड़े बिना अंदर को फिर से बनाने भी देता है।
- **core का मॉडल उधार न लें।** core और एक supporting संदर्भ के बीच entity classes साझा करना उनकी बदलाव दरों को युग्मित करता है। अगर आपको साझा करना ही है, तो इसे एक छोटा, स्पष्ट [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/) बनाएँ।
- **स्वामित्व स्पष्ट रखें।** “onboarding सबका है” का मतलब है किसी का नहीं। संदर्भ को एक टीम के roadmap पर रखें।
- **यहाँ low-code वैध है।** आंतरिक admin उपकरण, workflow उत्पाद, या एक API वाली spreadsheets सही कार्यान्वयन हो सकते हैं, जब तक core का interface स्थिर और परखा हुआ है।
- **जटिलता पर नज़र रखें।** अगर transaction scripts में दोहराए नियम और विशेष मामले उगें, तो एक domain मॉडल की ओर refactor करें, या फिर से वर्गीकृत करें।
- **योजना में वर्गीकरण का उपयोग करें।** core domain charts, जो हर subdomain को व्यावसायिक भिन्नता और मॉडल जटिलता के अक्षों पर रखते हैं, निवेश के बारे में बातचीत को ठोस बनाते हैं।

## ज्ञात उपयोग

- वॉन Vernon की *Implementing Domain-Driven Design* अपना चलता नमूना, एक काल्पनिक SaaS कंपनी, core, supporting, और generic शब्दावली से वर्गीकृत bounded contexts के इर्द-गिर्द बनाती है।
- व्लाड Khononov की *Learning Domain-Driven Design* तीन subdomain प्रकारों का उपयोग करती है, supporting subdomains को कम व्यावसायिक भिन्नता और सरल तर्क से चिह्नित करते हुए, transaction script बनाम domain model जैसे कार्यान्वयन पैटर्न चुनने के आधार के रूप में।
- माइक्रोसॉफ़्ट का Azure Architecture Center अपने drone-delivery संदर्भ परिदृश्य में वर्गीकरण लागू करता है: shipping और drone प्रबंधन core हैं, और invoicing एक supporting subdomain है जिसे कस्टम विकास की ज़रूरत है लेकिन जो एक प्रतिस्पर्धी लाभ नहीं।

## संबंधित पैटर्न

- [कोर डोमेन](../कोर-डोमेन/): भिन्नताकारी हिस्सा जिसकी सेवा के लिए एक supporting subdomain मौजूद है।
- [जेनेरिक सबडोमेन](../जेनेरिक-सबडोमेन/): यह भी अभिन्नताकारी, लेकिन हर व्यवसाय के लिए सामान्य, इसलिए आप इसे बनाने के बजाय ख़रीदते हैं।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): वह सीमा जो एक supporting subdomain को core में रिसे बिना सरल रहने देती है।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): दर्ज करता है कि supporting संदर्भ core से कैसे संबंधित है।
- [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/): सामान्य टीम संबंध, core ग्राहक के रूप में।
- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): supporting तर्क के लिए एक सामान्य, उचित कार्यान्वयन शैली।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): उपयोगी जब supporting संदर्भ एक legacy सिस्टम हो जिससे core को अभी भी परामर्श करना है।
- [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/): सर्विसों को आकार देने के लिए इस वर्गीकरण का उपयोग करता है।

## संदर्भ और आगे पढ़ने के लिए

- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 2, “Domains, Subdomains, and Bounded Contexts”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016। <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, भाग IV, “Strategic Design”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021, अध्याय 1 और 10। <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, “Using domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, “Core Domain Charts”, GitHub। <https://github.com/ddd-crew/core-domain-charts>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, domain तर्क को व्यवस्थित करने के वैकल्पिक तरीक़ों के रूप में Transaction Script और Domain Model के लिए।
- Wikipedia, “Domain-driven design”। <https://en.wikipedia.org/wiki/Domain-driven_design>
