---
title: कोर डोमेन
slug: कोर-डोमेन
category: domain-driven-design
kind: pattern
summary: domain के उस हिस्से की पहचान करें जो व्यवसाय को उसकी प्रतिस्पर्धी बढ़त देता है, और अपने सर्वश्रेष्ठ लोगों, सबसे गहरी मॉडलिंग, और सबसे सावधान डिज़ाइन को वहाँ केंद्रित करें।
aliases:
  - मूल डोमेन
  - कोर डोमेन
  - मूल उपडोमेन
  - Core Domain
  - Core Subdomain
tags:
  - domain-driven-design
  - strategic-design
  - distillation
  - prioritization
related:
  - जेनेरिक-सबडोमेन
  - सपोर्टिंग-सबडोमेन
  - बाउंडेड-कॉन्टेक्स्ट
  - सर्वव्यापी-भाषा
  - डोमेन-मॉडल
  - कॉन्टेक्स्ट-मैप
  - सबडोमेन-के-अनुसार-विभाजन
  - नॉट-इन्वेंटेड-हियर
---
# कोर डोमेन

## सारांश

Core Domain आपके व्यावसायिक domain का वह हिस्सा है जो व्यवसाय को विशिष्ट बनाता है: वह क्षमता जिसके लिए ग्राहक आपको चुनते हैं और जिसकी प्रतिस्पर्धी आसानी से नक़ल नहीं कर सकते। domain-driven design आपसे इसे खोजने, नाम देने, और इस पर अनुपातहीन प्रयास लगाने को कहता है, जबकि बाक़ी सब कुछ को supporting या generic मानकर जितना समझदारी से सस्ता हो सके हल करने को। Evans इसे “distillation” के केंद्र के रूप में प्रस्तुत करते हैं, एक बड़े मॉडल में आवश्यक को आकस्मिक से अलग करने का कार्य।

## अन्य नाम

मूल उपडोमेन (Core Subdomain), Vernon और Khononov की पुस्तकों में और अधिकांश वर्तमान DDD लेखन में उपयोग किया शब्द जब समस्या स्थान (subdomain) को समाधान स्थान (bounded context) से अलग किया जाता है।

## उद्देश्य

दुर्लभ डिज़ाइन प्रतिभा और प्रयास को सिस्टम के उस हिस्से पर केंद्रित करें जहाँ उत्कृष्टता सबसे अधिक व्यावसायिक मूल्य बनाती है, और उस प्रयास को उन क्षमताओं पर ख़र्च करने से बचें जो कोई भी सक्षम तैयार समाधान दे सकता है।

## समस्या

एक freight brokerage startup उन shippers को जिन्हें loads ले जाने हैं खाली क्षमता वाले स्वतंत्र truckers से जोड़ता है। इसके संस्थापक मानते हैं कि इसकी बढ़त pricing है: एक shipper को ऐसा मूल्य बताना जो load जीते और फिर भी एक carrier को भुगतान के बाद एक margin छोड़े, lane इतिहास, मौसमीता, और समान loads कितनी जल्दी कवर हुए इस पर आधारित।

अठारह महीनों में, बारह की engineering टीम ने बहुत कुछ बनाया है। उन्होंने password नियमों और बहु-कारक login के साथ अपना उपयोगकर्ता प्रमाणीकरण लिखा। उन्होंने PDF निर्माण और dunning emails के साथ एक invoicing engine बनाया। उन्होंने bills of lading के लिए एक document scanner, dispatchers के लिए एक chat सिस्टम, और बीमा-प्रमाणपत्र जाँचों के साथ एक carrier-onboarding workflow बनाया। हर एक अच्छी तरह बना था।

इस बीच, pricing एक फ़ंक्शन में port किया एक spreadsheet सूत्र है जिसमें एक hard-coded markup table है। सबसे वरिष्ठ engineers ने chat सिस्टम पर काम किया क्योंकि वह तकनीकी रूप से दिलचस्प था। जब एक प्रतिस्पर्धी smarter pricing लॉन्च करता है, तो startup वे lanes खोता है जो वह जीतता था, और उसके पास जल्दी प्रतिक्रिया देने के लिए पर्याप्त समृद्ध कोई मॉडल नहीं।

किसी एक निर्णय में कुछ ग़लत नहीं हुआ। टीम ने बस कभी नहीं पूछा कि व्यवसाय सिस्टम के किस हिस्से से जीएगा या मरेगा, इसलिए प्रयास जो भी तत्काल या मज़ेदार था उसकी ओर बहा।

## संदर्भ और प्रभावी कारक

- **प्रयास सीमित है।** हर सिस्टम में किसी भी टीम द्वारा उत्कृष्ट बनाए जा सकने से अधिक हिस्से होते हैं। कहाँ निवेश करना है इसके विकल्प होते हैं चाहे कोई उन्हें जान-बूझकर बनाए या नहीं।
- **सभी हिस्से समान नहीं।** कुछ क्षमताएँ व्यवसाय को भिन्न बनाती हैं; अधिकांश आवश्यक लेकिन सामान्य हैं।
- **दिलचस्प मूल्यवान के समान नहीं।** developers तकनीकी रूप से चुनौतीपूर्ण समस्याओं की ओर आकर्षित होते हैं, जो अक्सर generic infrastructure होती हैं।
- **generic समस्याओं के मौजूदा समाधान हैं।** प्रमाणीकरण, invoicing, email डिलीवरी, और दस्तावेज़ भंडारण परिपक्व उत्पादों और सर्विसों वाली हल की गई समस्याएँ हैं।
- **core अक्सर मॉडल करने में सबसे कठिन है।** यह वह जगह है जहाँ domain ज्ञान गहरा, मौन, और बदलता है, जो इसे सही करना कठिन और धीमा बनाता है।
- **रणनीति बदलती है।** जो आज core है वह कल commodity बन सकता है, और नए core क्षेत्र उभरते हैं।

## समाधान

मॉडल को आसवित करें। व्यवसाय के साथ, तय करें कि domain का कौन सा हिस्सा core है, और उस हिस्से को supporting मॉडल और कोड के बड़े ढेर से अलग पहचानना आसान बनाएँ। core को छोटा रखें और अपने सबसे सक्षम लोगों को उस पर लगाएँ। वहाँ एक गहरा मॉडल और व्यवसाय के साथ चलने के लिए पर्याप्त लचीला डिज़ाइन खोजने के लिए प्रयास लगाएँ। कहीं और हर निवेश इस बात से उचित ठहराया जाना चाहिए कि वह core की कैसे सेवा करता है।

व्यवहार में, इसका मतलब subdomains को तीन प्रकारों में वर्गीकृत करना है:

- **Core domain**: भिन्नताकारी, जटिल, और बदलता। इसे अपने सबसे मज़बूत लोगों और एक समृद्ध [डोमेन मॉडल](../डोमेन-मॉडल/) के साथ in-house बनाएँ।
- **[सपोर्टिंग सबडोमेन](../सपोर्टिंग-सबडोमेन/)**: आपके व्यवसाय के लिए विशिष्ट लेकिन लाभ का स्रोत नहीं। उन्हें सरलता से बनाएँ, या outsource करें; एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) या एक CRUD application अक्सर पर्याप्त है।
- **[जेनेरिक सबडोमेन](../जेनेरिक-सबडोमेन/)**: समस्याएँ जो हर व्यवसाय के पास हैं। ख़रीदें, सदस्यता लें, या open source अपनाएँ।

प्रतिभागी हैं:

- **core domain** और bounded context (या संदर्भ) जो इसे लागू करते हैं।
- **domain विशेषज्ञ** जो गहरा, अक्सर मौन, ज्ञान रखते हैं जिसे core मॉडल को पकड़ना है।
- **सबसे मज़बूत developers**, जान-बूझकर वहाँ नियुक्त और गहराई बनाने के लिए पर्याप्त समय तक वहाँ रखे।
- **एक domain vision statement**: एक छोटा दस्तावेज़, Evans के शब्दों में, जो core domain और उसके मूल्य का वर्णन करता है ताकि हर कोई सहमत हो कि यह क्या है।
- **Supporting और generic subdomains**, जान-बूझकर सरल रखे और स्पष्ट सीमाओं के ज़रिए core से जुड़े।

Evans की distillation तकनीकें core को दृश्यमान बनाने में मदद करती हैं: इसका वर्णन करने के लिए एक domain vision statement, दस्तावेज़ीकरण में इसे चिह्नित करने के लिए एक highlighted core, इससे बाहर निकाले cohesive mechanisms और generic subdomains, और एक segregated core जब core अवधारणाएँ supporting वालों से उलझी हों।

## संरचना

```mermaid
flowchart TB
    subgraph Core["Core domain: lane pricing"]
        Pricing["Rich domain model<br/>LaneQuote, MarketSignal, MarginPolicy"]
    end
    subgraph Supporting["Supporting subdomains"]
        Onboarding["Carrier onboarding<br/>(simple CRUD)"]
        Tracking["Load tracking"]
    end
    subgraph Generic["Generic subdomains"]
        Auth["Identity provider<br/>(bought)"]
        Billing["Invoicing service<br/>(bought)"]
        Email["Email delivery<br/>(bought)"]
    end
    Pricing --> Tracking
    Onboarding --> Pricing
    Pricing --> Billing
    Onboarding --> Auth
    Tracking --> Email
```

core केंद्र में बैठता है, सावधानी से in-house बनाया। supporting subdomains सरलता से बनाए जाते हैं, क्योंकि उन्हें व्यवसाय में फिट होना है लेकिन वे इसे भिन्न नहीं बनाते। generic subdomains ख़रीदे जाते हैं और पतले adapters या एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) के ज़रिए एकीकृत होते हैं। एक [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) पर आप वही वर्गीकरण रंग या labels के रूप में दिखा सकते हैं, जो staffing और निवेश के बारे में बातचीत को ठोस बनाता है।

## उदाहरण

brokerage pricing को एक समृद्ध मॉडल के रूप में फिर से बनाता है, उन स्पष्ट अवधारणाओं के साथ जिन्हें domain विशेषज्ञ उपयोग करते हैं: lanes, बाज़ार संकेत, एक लक्ष्य margin जो quote का न्यूनतम तय करता है, और हर मूल्य की एक व्याख्या ताकि brokers उस पर भरोसा कर सकें। generic चिंताएँ (quote को email द्वारा भेजना) एक पतले port के पीछे रहती हैं।

```typescript
// ----- Core domain: lane pricing. Rich, explicit, tested in depth. -----
export type Equipment = "dry_van" | "reefer" | "flatbed";

export class Lane {
  constructor(readonly originZip3: string, readonly destinationZip3: string, readonly equipment: Equipment) {
    if (!/^\d{3}$/.test(originZip3) || !/^\d{3}$/.test(destinationZip3)) throw new Error("Lanes use 3-digit ZIP prefixes");
  }
  get key(): string {
    return `${this.originZip3}>${this.destinationZip3}:${this.equipment}`;
  }
}

export interface MarketSignal {
  medianCarrierRatePerMile: number; // what carriers accepted on this lane recently
  loadToTruckRatio: number;         // above 1 means more loads than trucks
  hoursToCoverP50: number;          // how long similar loads took to find a carrier
}

export interface MarginPolicy {
  targetMargin: number; // 0.15 means 15% over expected carrier cost
  floorMargin: number;  // never quote below this
}

export interface QuoteLine { label: string; amountCents: number }

export class LaneQuote {
  private constructor(
    readonly lane: Lane,
    readonly miles: number,
    readonly expectedCarrierCostCents: number,
    readonly shipperPriceCents: number,
    readonly explanation: readonly QuoteLine[],
  ) {}

  get marginCents(): number {
    return this.shipperPriceCents - this.expectedCarrierCostCents;
  }

  static price(lane: Lane, miles: number, signal: MarketSignal, policy: MarginPolicy, pickupInHours: number): LaneQuote {
    const base = Math.round(signal.medianCarrierRatePerMile * miles * 100);

    // Tight markets and urgent pickups raise what we will have to pay a carrier.
    const tightness = Math.min(Math.max(signal.loadToTruckRatio - 1, 0) * 0.08, 0.25);
    const urgency = pickupInHours < signal.hoursToCoverP50 ? 0.06 : 0;
    const expectedCarrierCost = Math.round(base * (1 + tightness + urgency));

    const margin = Math.max(policy.targetMargin - tightness / 2, policy.floorMargin);
    const shipperPrice = Math.round(expectedCarrierCost * (1 + margin));

    return new LaneQuote(lane, miles, expectedCarrierCost, shipperPrice, [
      { label: `Market rate, ${miles} mi`, amountCents: base },
      { label: "Capacity tightness", amountCents: Math.round(base * tightness) },
      { label: "Short-notice pickup", amountCents: Math.round(base * urgency) },
      { label: `Brokerage margin (${(margin * 100).toFixed(1)}%)`, amountCents: shipperPrice - expectedCarrierCost },
    ]);
  }
}

// ----- Generic subdomain: notifications. Bought, wrapped thinly. -----
export interface QuoteMailer {
  send(to: string, subject: string, lines: readonly QuoteLine[], totalCents: number): Promise<void>;
}

// ----- Application service: coordinates core and generic parts. -----
export class QuoteShipperService {
  constructor(
    private readonly signals: { forLane(lane: Lane): Promise<MarketSignal> },
    private readonly policy: MarginPolicy,
    private readonly mailer: QuoteMailer,
  ) {}

  async quote(shipperEmail: string, lane: Lane, miles: number, pickupInHours: number): Promise<LaneQuote> {
    const signal = await this.signals.forLane(lane);
    const quote = LaneQuote.price(lane, miles, signal, this.policy, pickupInHours);
    await this.mailer.send(shipperEmail, `Your quote for ${lane.key}`, quote.explanation, quote.shipperPriceCents);
    return quote;
  }
}
```

उपयोग, generic mail सर्विस को उस तरह stub करते हुए जैसे vendor adapter होगा:

```typescript
const service = new QuoteShipperService(
  { forLane: async () => ({ medianCarrierRatePerMile: 2.35, loadToTruckRatio: 2.5, hoursToCoverP50: 18 }) },
  { targetMargin: 0.15, floorMargin: 0.08 },
  { send: async (to, subject) => console.log(`mail to ${to}: ${subject}`) },
);

const quote = await service.quote("ops@shipper.example", new Lane("606", "752", "reefer"), 925, 12);
console.log(quote.shipperPriceCents, quote.marginCents);
```

देखें परिष्कार कहाँ है। pricing मॉडल में नामित अवधारणाएँ, अपरिवर्तनीय, और व्याख्याएँ हैं, क्योंकि वहीं व्यवसाय प्रतिस्पर्धा करता है और वहीं brokers और pricing विश्लेषक बदलाव माँगते रहेंगे। mailer एक method वाला एक interface है, एक vendor SDK द्वारा लागू। प्रमाणीकरण और invoicing बिल्कुल नहीं दिखते, क्योंकि startup ने अपने घरेलू versions को ख़रीदी सर्विसों से बदल दिया और उन engineers को pricing पर ले गया।

## कब उपयोग करें

- आप कई भिन्न क्षमताओं और सीमित engineering क्षमता वाले एक व्यवसाय के लिए एक सिस्टम बना रहे हैं।
- आपको तय करना है कि क्या बनाना है, क्या ख़रीदना है, और क्या outsource करना है।
- आप लोगों को टीमों में नियुक्त कर रहे हैं और सबसे मज़बूत modelers को वहाँ चाहते हैं जहाँ वे सबसे अधिक मायने रखते हैं।
- आपके सिस्टम का डिज़ाइन प्रयास समान रूप से फैला है, या तकनीकी रूप से दिलचस्प लेकिन अभिन्न हिस्सों पर केंद्रित है।
- आप एक सिस्टम को सर्विसों या modules में विघटित कर रहे हैं और ऐसी सीमाएँ चाहते हैं जो व्यावसायिक मूल्य को दर्शाएँ ([सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/) देखें)।
- आप एक उत्पाद के लिए एक vision या रणनीति दस्तावेज़ लिख रहे हैं और आपको बताना है कि इसे बनाने लायक क्या बनाता है।

## कब उपयोग न करें

- पूरा उत्पाद generic क्षमताओं पर एक पतली परत है, बिना किसी हिस्से के जो व्यवसाय को भिन्न बनाता है। ख़रीदें या जोड़ें; आसवित करने के लिए कुछ नहीं।
- आप एक छोटा, अल्पकालिक उपकरण बना रहे हैं जहाँ वर्गीकरण की लागत उसकी बचत से अधिक होगी।
- आप label का उपयोग बाक़ी सब कुछ को ख़ारिज करने के लिए करेंगे। supporting और generic subdomains को अभी भी अच्छी तरह काम करना है; “core नहीं” का मतलब “सरल” है, “लापरवाह” नहीं।
- व्यवसाय ने अपनी रणनीति तय नहीं की है। engineers अकेले core domain नहीं खोज सकते; यह नेतृत्व और domain विशेषज्ञों के साथ बातचीत से आता है।
- आप हर subdomain को core घोषित करने के लिए प्रलोभित हैं। अगर सब कुछ core है, तो कुछ नहीं है, और पैटर्न आपको कोई मार्गदर्शन नहीं देता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सर्वश्रेष्ठ लोगों और डिज़ाइन को उस पर केंद्रित करता है जो सबसे अधिक मूल्य बनाता है | व्यावसायिक रणनीति पर सहमति चाहिए, जो राजनीतिक रूप से कठिन हो सकती है |
| generic क्षमताएँ ख़रीदने या outsource करने को उचित ठहराता है, समय और पैसा बचाते हुए | labels supporting या generic क्षेत्रों पर काम करने वाली टीमों का मनोबल गिरा सकते हैं |
| staffing, अनुक्रमण, और build-या-buy निर्णयों के लिए एक स्पष्ट तर्क देता है | core समय के साथ बदलता है; फिर से न देखे जाने पर वर्गीकरण पुराने हो जाते हैं |
| core को छोटा और केंद्रित रखता है, जो गहरी मॉडलिंग को संभव बनाता है | ख़रीदे generic समाधान vendor बाधाएँ और एकीकरण कार्य लाते हैं |
| engineers और व्यवसाय के बीच निवेश पर चर्चा के लिए एक साझा शब्दावली बनाता है | core को ग़लत पहचानना वही प्रयास बर्बाद करता है जिसे पैटर्न केंद्रित करने की कोशिश करता है |

केंद्रीय तनाव फ़ोकस बनाम पूर्णता है। एक उत्पाद की हर क्षमता को काम करना चाहिए, फिर भी केवल कुछ ही आपके सर्वश्रेष्ठ प्रयास के पात्र हैं। core पर ध्यान केंद्रित करने का मतलब कहीं और “पर्याप्त अच्छा” स्वीकार करना है, जिसे कुछ engineers और हितधारक असहज पाते हैं। विपरीत विफलता बदतर है: एक समान रूप से चमकाया सिस्टम जिसका सबसे महत्वपूर्ण हिस्सा एक प्रतिस्पर्धी से बेहतर नहीं। व्यवसाय के साथ core तय करें, बाज़ार बदलने पर निर्णय पर फिर से विचार करें, और हर दूसरे subdomain के लिए build, buy, या [outsource](https://en.wikipedia.org/wiki/Outsourcing) निर्णय को इससे निकलने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक domain vision statement लिखें।** एक पृष्ठ, core domain और उसके मूल्य प्रस्ताव का वर्णन करता हुआ, व्यावसायिक नेताओं के साथ सहमत। यह कई बहसें समाप्त करता है।
- **core में गहराई से एक [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) उपयोग करें।** core वह जगह है जहाँ सटीक भाषा सबसे अधिक फल देती है। domain विशेषज्ञों के साथ बातचीत में निवेश करें और कोड के नामों को उनके साथ संरेखित रखें।
- **core को छोटा रखें।** generic तंत्रों (scheduling algorithms, माप की इकाइयाँ, दर गणित) को सुसंगत modules में बाहर निकालें ताकि core केवल वह रखे जो विशिष्ट है।
- **core को generic सिस्टमों से बचाएँ।** ख़रीदी सर्विसों को adapters या एक Anti-Corruption Layer के ज़रिए एकीकृत करें ताकि vendor मॉडल आपके सबसे महत्वपूर्ण कोड में न रिसें। core में एक [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) न बनें।
- **इसे जान-बूझकर staff करें।** अनुभवी modelers को core पर लगाएँ और उन्हें वहाँ रखें। हर project के बाद उन्हें बाहर घुमाना कठिनाई से अर्जित domain ज्ञान फेंक देता है।
- **[नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/) से सावधान रहें।** generic चीज़ें in-house बनाने का खिंचाव मज़बूत है। पूछें कि क्या कार्य core को मज़बूत करता है; अगर नहीं, तो ख़रीदें।
- **नियमित रूप से फिर से विचार करें।** Wardley mapping या DDD Crew के core domain charts जैसे उपकरण आपको समीक्षा करने में मदद करते हैं कि क्या एक subdomain अभी भी भिन्नताकारी है या commodity बन गया है।

## ज्ञात उपयोग

- एवन्स का *Domain-Driven Design* (2003) भाग IV, “Strategic Design”, में core domain को distillation के फ़ोकस के रूप में प्रस्तुत करता है।
- माइक्रोसॉफ़्ट का microservices मार्गदर्शन अपने drone-delivery संदर्भ परिदृश्य के subdomains को core (shipping, drone प्रबंधन), supporting (invoicing), और generic (उपयोगकर्ता खाते, call center) subdomains में वर्गीकृत करता है।
- व्लाड Khononov की *Learning Domain-Driven Design* अपने रणनीतिक डिज़ाइन अध्याय core, supporting, और generic वर्गीकरण पर बनाती है, हर एक को build, outsource, या buy निर्णयों से जोड़ते हुए।

## संबंधित पैटर्न

- [जेनेरिक सबडोमेन](../जेनेरिक-सबडोमेन/): क्षमताएँ जो हर व्यवसाय को चाहिए; उन्हें ख़रीदें या पुन: उपयोग करें ताकि core को प्रयास मिले।
- [सपोर्टिंग सबडोमेन](../सपोर्टिंग-सबडोमेन/): व्यवसाय के लिए विशिष्ट लेकिन भिन्नताकारी नहीं; सरलता से बनाएँ।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): समाधान-स्थान सीमा जो core को लागू करती है; आदर्श रूप से core का अपना संदर्भ है।
- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): core में सबसे मूल्यवान, और सबसे सावधानी से बनाए रखी।
- [डोमेन मॉडल](../डोमेन-मॉडल/): समृद्ध मॉडलिंग शैली जिसे core उचित ठहराता है और जिसकी सरल subdomains को अक्सर ज़रूरत नहीं।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): दिखाता है कि core दूसरे संदर्भों से कैसे संबंधित और सुरक्षित है।
- [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/): सर्विस सीमाएँ परिभाषित करने के लिए subdomain वर्गीकरण का उपयोग करता है।
- [नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/): generic क्षमताएँ बनाने का anti-pattern जिन्हें ख़रीदा जाना चाहिए था, core को भूखा रखते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 15, “Distillation”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 2, “Domains, Subdomains, and Bounded Contexts”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016।
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, अध्याय 1, “Analyzing Business Domains”। <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, “Using domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Chris Richardson, “Pattern: Decompose by subdomain”, microservices.io। <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- DDD Crew, “Core Domain Charts”। <https://github.com/ddd-crew/core-domain-charts>
- Wikipedia, “Domain-driven design”। <https://en.wikipedia.org/wiki/Domain-driven_design>
