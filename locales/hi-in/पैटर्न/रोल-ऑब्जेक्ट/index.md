---
title: रोल ऑब्जेक्ट
slug: रोल-ऑब्जेक्ट
category: object-oriented-design
kind: pattern
summary: किसी ऑब्जेक्ट द्वारा निभाई गई अलग-अलग भूमिकाओं को एक साझा कोर से जुड़े अलग रोल ऑब्जेक्ट के रूप में मॉडल करें, ताकि भूमिकाएँ सबक्लासिंग के बिना रन टाइम पर जोड़ी और हटाई जा सकें।
aliases:
  - भूमिकाएँ
  - Roles
tags:
  - plop
  - structural
  - domain-modeling
  - composition
related:
  - एक्सटेंशन-ऑब्जेक्ट
  - डेकोरेटर
  - स्टेट
  - टाइप-ऑब्जेक्ट
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - रोल-आधारित-एक्सेस-कंट्रोल
  - क्लास-टेबल-इनहेरिटेंस
---
# रोल ऑब्जेक्ट

## सारांश

रोल ऑब्जेक्ट एक एंटिटी को एक कोर में बाँटता है जो उसके बारे में हमेशा सच बातें रखता है (पहचान, नाम, पता), और रोल ऑब्जेक्ट के एक समूह में जो केवल तब तक सच बातें रखते हैं जब तक वह एक विशेष भूमिका निभाती है (ग्राहक, आपूर्तिकर्ता, कर्मचारी)। कोर अपनी भूमिकाओं का प्रबंधन करता है, क्लाइंट कोर से उस भूमिका को माँगते हैं जिसकी उन्हें परवाह है, और एंटिटी के जीवित रहते हर भूमिका जोड़ी या हटाई जा सकती है। यह “यह चीज़ कभी ख़रीदार है, कभी विक्रेता, और कभी दोनों” का मानक उत्तर है।

## अन्य नाम

भूमिकाएँ (Roles)। इस पैटर्न पर अक्सर [भूमिका-उन्मुख प्रोग्रामिंग](https://en.wikipedia.org/wiki/Role-oriented_programming) के व्यापक शीर्षक के तहत चर्चा होती है, और Martin Fowler का पेपर “Dealing with Roles” इसकी तुलना कई सरल विकल्पों से करता है।

## उद्देश्य

पारदर्शी रूप से जुड़े रोल ऑब्जेक्ट के ज़रिए किसी ऑब्जेक्ट को अलग-अलग क्लाइंट की ज़रूरतों के अनुसार ढालना, जहाँ हर रोल ऑब्जेक्ट उस भूमिका को दर्शाता है जो ऑब्जेक्ट उस क्लाइंट के संदर्भ में निभाता है। यह उसके क़रीब है जैसा Dirk Bäumer, Dirk Riehle, Wolf Siberski और Martina Wulf इसे कहते हैं। ऑब्जेक्ट अपने भूमिका समूह का गतिशील रूप से प्रबंधन करता है, और हर संदर्भ केवल वही भूमिका देखता है जिसकी उसे ज़रूरत है।

## समस्या

एक बिज़नेस-टू-बिज़नेस मार्केटप्लेस पर विचार करें। कंपनियाँ साइन अप करती हैं, और स्पष्ट मॉडल एक `Company` क्लास है। फिर प्रोडक्ट बढ़ता है:

- कुछ कंपनियाँ ख़रीदती हैं। ख़रीदारों की एक क्रेडिट सीमा, भुगतान शर्तें और अनुमोदित ख़रीदने वालों की एक सूची होती है।
- कुछ कंपनियाँ बेचती हैं। विक्रेताओं का एक भुगतान बैंक खाता, एक कमीशन दर, एक फ़ुलफ़िलमेंट रेटिंग और एक लंबित शेष होता है।
- कुछ कंपनियाँ दोनों करती हैं, और एक ख़रीदार अगले महीने विक्रेता बन सकता है या किसी विवाद के बाद उसकी बिक्री निलंबित हो सकती है।

पहला प्रयास इनहेरिटेंस का उपयोग करता है: `BuyerCompany extends Company` और `SellerCompany extends Company`। यह उसी पल विफल होता है जब एक कंपनी दोनों होती है। एक `BuyerSellerCompany` क्लास उस मामले को ठीक करती है और एक तीसरी भूमिका (लॉजिस्टिक्स पार्टनर) को क्लासों की संख्या फिर से दोगुनी करने का निमंत्रण देती है। इससे भी बुरा, एक ऑब्जेक्ट अपनी क्लास नहीं बदल सकता: जब एक ख़रीदार बेचना शुरू करता है, तो आपको एक नई पहचान वाला एक नया ऑब्जेक्ट बनाना होगा और पुराने के हर रेफ़रेंस को ठीक करना होगा।

दूसरा प्रयास सब कुछ `Company` पर रखता है। अब उसमें `creditLimitCents`, `paymentTermsDays`, `payoutAccount`, `commissionRate` और `fulfillmentRating` हैं, हर एक वैकल्पिक, हर एक कुछ कंपनियों के लिए अर्थहीन। भुगतान सर्विस यह तय करने के लिए `if (company.payoutAccount)` जाँचती है कि कोई चीज़ विक्रेता है या नहीं, और जोखिम टीम एक `isSellingSuspended` फ़्लैग जोड़ती है जिसे आधा कोड जाँचना भूल जाता है। क्लास एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) में बदल रही है, और “विक्रेता” की अवधारणा केवल nullable फ़ील्ड के एक पैटर्न के रूप में मौजूद है।

## संदर्भ और प्रभावी कारक

- **एक पहचान, कई दृष्टिकोण।** ख़रीद, बिक्री और वित्त सबसिस्टम सभी एक ही कंपनी के बारे में बात करते हैं और उन्हें उसकी पहचान पर सहमत होना चाहिए।
- **भूमिकाएँ आती-जाती हैं।** एक कंपनी अपने जीवनकाल में भूमिकाएँ पाती और खोती है, और कोर ऑब्जेक्ट को उन बदलावों से बचना चाहिए।
- **भूमिकाएँ अपनी स्टेट और नियम रखती हैं।** एक विक्रेता की कमीशन दर और भुगतान शेष असली इनवेरिएंट वाला असली डेटा है, सजावट नहीं।
- **सबसिस्टम अलग रहने चाहिए।** ख़रीद टीम को विक्रेता कोड पढ़ने या कंपाइल करने की ज़रूरत नहीं होनी चाहिए, और इसका उल्टा भी।
- **संयोजन खुले हैं।** भूमिकाओं का कोई भी उपसमूह एक साथ लागू हो सकता है, इसलिए हर संयोजन के लिए एक क्लास नहीं बढ़ती।
- **क्लाइंट को कभी-कभी किसी भी भूमिका को एंटिटी के रूप में संभालना होता है।** एक नोटिफ़िकेशन सर्विस एक विक्रेता भूमिका पा सकती है और फिर भी उसे कंपनी का नाम और ईमेल चाहिए।

## समाधान

एंटिटी को एक कोर और उसकी भूमिकाओं में बाँटें, और दोनों को एक ही बेस इंटरफ़ेस दें।

प्रतिभागी हैं:

- **कंपोनेंट**: कोर और उसकी भूमिकाओं का साझा इंटरफ़ेस, जैसे `id`, `legalName` और `contactEmail` वाला `Party`। यह भूमिका प्रबंधन ऑपरेशन भी घोषित करता है: `hasRole`, `getRole`, `addRole`, `removeRole`।
- **कंपोनेंट कोर**: वह ऑब्जेक्ट जो एंटिटी की पहचान और आंतरिक डेटा रखता है और उसकी भूमिकाओं के समूह का मालिक है।
- **कंपोनेंट रोल**: भूमिकाओं के लिए एक एब्स्ट्रैक्ट बेस। यह कोर का एक रेफ़रेंस रखता है और हर कंपोनेंट ऑपरेशन को उसे आगे भेजता है, ताकि कोई भूमिका हर उस जगह एंटिटी के स्थान पर खड़ी हो सके जहाँ एक `Party` अपेक्षित है।
- **कंक्रीट रोल**: `BuyerRole`, `SellerRole` आदि, हर एक एक भूमिका की स्टेट और व्यवहार जोड़ता है।
- **क्लाइंट**: भूमिका के टाइप या नाम को कुंजी के रूप में उपयोग करके कोर से वह भूमिका माँगता है जो उसके संदर्भ को चाहिए।

आगे भेजना रोल ऑब्जेक्ट को [डेकोरेटर](../डेकोरेटर/) जैसा दिखाता है: वे कोर का ही इंटरफ़ेस लागू करते हैं और उसे डेलिगेट करते हैं। अंतर उद्देश्य और जीवनकाल में है। एक डेकोरेटर उस ऑपरेशन में व्यवहार जोड़ता है जो कोर के पास पहले से है; एक भूमिका एक अलग चेहरा जोड़ती है, अपनी स्टेट के साथ, और कोर ट्रैक रखता है कि अभी उसके कौन-से चेहरे हैं। [एक्सटेंशन ऑब्जेक्ट](../एक्सटेंशन-ऑब्जेक्ट/) की तुलना में, रोल ऑब्जेक्ट डोमेन-मॉडलिंग विशेषीकरण है: एक्सटेंशन आमतौर पर सब्जेक्ट से गणना किए गए स्टेटलेस दृश्य होते हैं, जबकि भूमिकाएँ ऐसे डेटा वाली बिज़नेस अवधारणाएँ हैं जिसे संग्रहीत, सत्यापित और सेवानिवृत्त करना पड़ता है।

## संरचना

```mermaid
classDiagram
    class Party {
        <<interface>>
        +id: string
        +legalName: string
        +getRole~R~(type) R or undefined
        +hasRole(type) boolean
    }
    class PartyCore {
        -roles: Map
        +addRole(role)
        +removeRole(type)
    }
    class PartyRole {
        <<abstract>>
        #core: PartyCore
    }
    class BuyerRole {
        +creditLimitCents: number
        +canPurchase(amountCents) boolean
    }
    class SellerRole {
        +commissionRate: number
        +settle(saleCents) Payout
    }
    Party <|.. PartyCore
    Party <|.. PartyRole
    PartyRole <|-- BuyerRole
    PartyRole <|-- SellerRole
    PartyCore o--> PartyRole : roles
    PartyRole --> PartyCore : forwards to
```

चेकआउट संभालने वाला एक क्लाइंट कंपनी से उसकी `BuyerRole` माँगता है और क्रेडिट सीमा जाँचता है। भुगतान सर्विस उसी कंपनी से उसकी `SellerRole` माँगती है और एक बिक्री का निपटान करती है। दोनों भूमिकाएँ पहचान के प्रश्न (`id`, `legalName`) साझा `PartyCore` को आगे भेजती हैं, इसलिए वे सहमत रहती हैं कि कंपनी कौन है। किसी मौजूदा ख़रीदार में विक्रेता भूमिका जोड़ना कोर पर एक `addRole` कॉल है; और कुछ नहीं बदलता और कोई रेफ़रेंस नहीं टूटता।

## उदाहरण

उदाहरण भूमिका की क्लास को लुकअप कुंजी के रूप में उपयोग करता है, जो स्ट्रिंग नामों के बिना `getRole` को पूरी तरह टाइप किया हुआ रखता है।

```typescript
type RoleType<R extends PartyRole> = abstract new (core: PartyCore, ...args: never[]) => R;

interface Party {
  readonly id: string;
  readonly legalName: string;
  readonly contactEmail: string;
  hasRole(type: RoleType<PartyRole>): boolean;
  getRole<R extends PartyRole>(type: RoleType<R>): R | undefined;
}

class PartyCore implements Party {
  readonly #roles = new Map<RoleType<PartyRole>, PartyRole>();

  constructor(readonly id: string, readonly legalName: string, readonly contactEmail: string) {}

  hasRole(type: RoleType<PartyRole>): boolean {
    return this.#roles.has(type);
  }

  getRole<R extends PartyRole>(type: RoleType<R>): R | undefined {
    return this.#roles.get(type) as R | undefined;
  }

  addRole(role: PartyRole): void {
    const type = role.constructor as RoleType<PartyRole>;
    if (this.#roles.has(type)) throw new Error(`${this.legalName} already has role ${type.name}`);
    this.#roles.set(type, role);
  }

  removeRole(type: RoleType<PartyRole>): void {
    this.#roles.delete(type);
  }
}

abstract class PartyRole implements Party {
  constructor(protected readonly core: PartyCore) {}

  get id() { return this.core.id; }
  get legalName() { return this.core.legalName; }
  get contactEmail() { return this.core.contactEmail; }
  hasRole(type: RoleType<PartyRole>) { return this.core.hasRole(type); }
  getRole<R extends PartyRole>(type: RoleType<R>) { return this.core.getRole(type); }
}
```

हर कंक्रीट भूमिका अपनी स्टेट और उसके साथ जाने वाले नियमों की मालिक है:

```typescript
class BuyerRole extends PartyRole {
  #outstandingCents = 0;

  constructor(core: PartyCore, readonly creditLimitCents: number, readonly paymentTermsDays: 30 | 60) {
    super(core);
  }

  canPurchase(amountCents: number): boolean {
    return this.#outstandingCents + amountCents <= this.creditLimitCents;
  }

  recordInvoice(amountCents: number): void {
    if (!this.canPurchase(amountCents)) throw new Error(`Credit limit exceeded for ${this.legalName}`);
    this.#outstandingCents += amountCents;
  }
}

interface Payout { partyId: string; grossCents: number; commissionCents: number; netCents: number; iban: string }

class SellerRole extends PartyRole {
  constructor(core: PartyCore, readonly commissionRate: number, private readonly payoutIban: string) {
    super(core);
    if (commissionRate < 0 || commissionRate > 0.5) throw new Error("Commission rate out of range");
  }

  settle(saleCents: number): Payout {
    const commissionCents = Math.round(saleCents * this.commissionRate);
    return { partyId: this.id, grossCents: saleCents, commissionCents, netCents: saleCents - commissionCents, iban: this.payoutIban };
  }
}
```

हर सबसिस्टम अपनी भूमिका माँगता है और एक गायब भूमिका को “यहाँ अनुमति नहीं” मानता है:

```typescript
function placeOrder(party: Party, totalCents: number): string {
  const buyer = party.getRole(BuyerRole);
  if (!buyer) return `${party.legalName} is not registered to buy`;
  buyer.recordInvoice(totalCents);
  return `Order accepted on ${buyer.paymentTermsDays}-day terms`;
}

function settleSale(party: Party, saleCents: number): Payout {
  const seller = party.getRole(SellerRole);
  if (!seller) throw new Error(`${party.legalName} cannot receive payouts`);
  return seller.settle(saleCents);
}

const acme = new PartyCore("p-1042", "Acme Industrial Supply", "ap@acme.example");
acme.addRole(new BuyerRole(acme, 5_000_000, 30));

console.log(placeOrder(acme, 120_000)); // "Order accepted on 30-day terms"

// Next quarter Acme starts selling surplus stock. Same object, new role.
acme.addRole(new SellerRole(acme, 0.08, "DE89370400440532013000"));
console.log(settleSale(acme, 250_000).netCents); // 230000

// A dispute suspends selling; buying is unaffected.
acme.removeRole(SellerRole);
console.log(acme.hasRole(SellerRole), acme.hasRole(BuyerRole)); // false true
```

जो नोटिफ़िकेशन सर्विस `SellerRole` इंस्टेंस पाती है, वह फिर भी `legalName` और `contactEmail` पढ़ सकती है, क्योंकि भूमिका उन्हें कोर को आगे भेजती है। और चूँकि `getRole` भी आगे भेजा जाता है, एक भूमिका रखने वाला क्लाइंट उसी पार्टी की दूसरी भूमिका तक पहुँच सकता है।

## कब उपयोग करें

- एक एंटिटी कई भूमिकाएँ निभाती है, कोई भी संयोजन एक साथ लागू हो सकता है, और उसके जीवनकाल में भूमिकाएँ बदलती हैं (ग्राहक जो आपूर्तिकर्ता बनते हैं, कर्मचारी जो ठेकेदार बनते हैं)।
- हर भूमिका की अपनी सार्थक स्टेट और नियम हैं, इसलिए एक बूलियन फ़्लैग या एक nullable फ़ील्ड असली व्यवहार को छिपा देगा।
- अलग सबसिस्टम अलग भूमिकाओं की परवाह करते हैं, और आप चाहते हैं कि हर एक केवल उस भूमिका पर निर्भर हो जिसका वह उपयोग करता है।
- भूमिका बदलावों के पार पहचान बनी रहनी चाहिए क्योंकि दूसरे ऑब्जेक्ट एंटिटी के रेफ़रेंस रखते हैं।
- सबक्लासिंग के लिए भूमिकाओं के हर संयोजन के लिए एक क्लास चाहिए होगी, या किसी ऑब्जेक्ट को अपनी क्लास बदलनी पड़ेगी।

## कब उपयोग न करें

- एंटिटी का पूरे जीवन के लिए एक तय प्रकार है। एक सबक्लास या एक डिस्क्रिमिनेटेड यूनियन सरल है और कंपाइलर द्वारा पूरी तरह जाँचा जाता है।
- “भूमिकाएँ” केवल कुछ वैल्यू या एक लेबल में अलग हैं, बिना किसी व्यवहार के। एक [टाइप ऑब्जेक्ट](../टाइप-ऑब्जेक्ट/) या एक सादा फ़ील्ड काफ़ी है।
- व्यवहार इसलिए बदलता है क्योंकि एंटिटी चरणों (ड्राफ़्ट, सक्रिय, बंद) से गुज़रती है और एक समय में केवल एक चरण लागू होता है। वह [स्टेट](../स्टेट/) है।
- आप अनुमतियाँ मॉडल कर रहे हैं, जैसे “यह उपयोगकर्ता इनवॉइस अनुमोदित कर सकता है”। वह [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/) है, जहाँ एक भूमिका अनुमतियों का एक नामित बंडल है, डोमेन स्टेट वाला ऑब्जेक्ट नहीं।
- आपकी टीम को हर जगह सरल ऑब्जेक्ट पहचान अर्थ चाहिए। रोल ऑब्जेक्ट अलग ऑब्जेक्ट हैं जो एक एंटिटी को दर्शाते हैं, जो समानता जाँच और कैशिंग को जटिल बनाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भूमिकाएँ पहचान बदले बिना रन टाइम पर जोड़ी और हटाई जाती हैं | एक वैचारिक एंटिटी अब कई ऑब्जेक्ट है, इसलिए समानता और पहचान पर ध्यान देना पड़ता है |
| हर भूमिका अपनी स्टेट और इनवेरिएंट एक जगह रखती है | क्लाइंट को भूमिकाएँ खोजनी और उनकी अनुपस्थिति संभालनी पड़ती है |
| सबसिस्टम केवल उन भूमिकाओं पर निर्भर हैं जिनका वे उपयोग करते हैं | रोल बेस क्लास के आगे भेजने वाले मेथड को इंटरफ़ेस के साथ तालमेल में रखना पड़ता है |
| भूमिकाओं के संयोजनों के लिए कोई क्लास विस्फोट नहीं | स्थायित्व अधिक जटिल है: भूमिकाओं को आमतौर पर अपनी टेबल या दस्तावेज़ चाहिए |
| कोर छोटा और स्थिर रहता है | भूमिका-पार नियमों (एक विक्रेता को एक सत्यापित ख़रीदार भी होना चाहिए) का कोई स्वाभाविक घर नहीं |

केंद्रीय तनाव वैचारिक एकता और मॉड्यूलर अलगाव के बीच है। उपयोगकर्ता “Acme” को एक चीज़ के रूप में सोचते हैं; पैटर्न जानबूझकर उसे एक कोर और कई रोल ऑब्जेक्ट में बाँटता है ताकि हर सबसिस्टम अकेले विकसित हो सके। यह बँटवारा तब फ़ायदेमंद है जब भूमिकाएँ समृद्ध हों और स्वतंत्र रूप से बदलें। यह तब महँगा पड़ता है जब भूमिकाएँ पतली हों, क्योंकि आपने जो दो फ़ील्ड हो सकते थे उन्हें रखने के लिए आगे भेजने, लुकअप और स्थायित्व का एक फ़्रेमवर्क बना दिया है। Fowler का “Dealing with Roles” यही बात कहता है: सबसे सरल उपयुक्त विकल्प से शुरू करें, और रोल ऑब्जेक्ट पर तब जाएँ जब भूमिकाएँ असली, अलग होते व्यवहार रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहचान एक बार परिभाषित करें।** पार्टियों की तुलना `id` से करें, या हर भूमिका से कोर उजागर करें, और कभी भी किसी भूमिका और उसके कोर के बीच ऑब्जेक्ट रेफ़रेंस से नहीं। टीम के लिए वह नियम लिख दें।
- **रोल बेस क्लास को पतला रखें।** इसे केवल कंपोनेंट ऑपरेशन आगे भेजने चाहिए। अगर आपको वहाँ बिज़नेस लॉजिक मिले, तो वह कोर में या किसी कंक्रीट भूमिका में होना चाहिए।
- **रोल कुंजी सावधानी से चुनें।** क्लास कंस्ट्रक्टर (जैसा उदाहरण में) टाइप सुरक्षा देते हैं। स्ट्रिंग नाम संग्रहीत और कॉन्फ़िगर करने में आसान हैं लेकिन कास्ट से बचने के लिए एक टाइप की गई लुकअप टेबल चाहिए। मूल पेपर यह बताने के कई तरीकों पर चर्चा करता है कि क्लाइंट कौन-सी भूमिका माँग रहा है।
- **भूमिकाओं को उनके अपने रिकॉर्ड में संग्रहीत करें।** एक आम मैपिंग कोर के लिए एक टेबल और हर भूमिका टाइप के लिए एक टेबल का उपयोग करती है, जिसकी कुंजी पार्टी id है, जो [क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/) जैसा है लेकिन हर पार्टी के लिए कई भूमिका पंक्तियों की अनुमति देता है।
- **भूमिका हटाने को स्पष्ट रूप से संभालें।** तय करें कि हटाई गई भूमिका डिलीट की जाती है, अंतिम तिथि के साथ संग्रहित की जाती है, या केवल निष्क्रिय की जाती है। ऑडिटर आमतौर पर इतिहास चाहते हैं।
- **भूमिका-पार नियमों को कोर या एक डोमेन सर्विस में रखें।** “एक विक्रेता के पास क्रेडिट पर ख़रीदने से पहले एक सत्यापित बैंक खाता होना चाहिए” भूमिकाओं में फैला है और उनमें से किसी एक के भीतर नहीं रहना चाहिए।
- **भूमिकाओं को अलग से टेस्ट करें।** हर टेस्ट में एक कोर और एक अकेली भूमिका बनाएँ। कोर के भूमिका प्रबंधन (डुप्लिकेट जोड़ना, हटाना, लुकअप) को अलग से टेस्ट करें।
- **रीफ़ैक्टरिंग से पहुँचें।** [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) हर भूमिका के लिए एक सबक्लास से रोल ऑब्जेक्ट की ओर एक स्वाभाविक पहला क़दम है।

## संबंधित पैटर्न

- [एक्सटेंशन ऑब्जेक्ट](../एक्सटेंशन-ऑब्जेक्ट/): किसी ऑब्जेक्ट से इंटरफ़ेस जोड़ने का सामान्य तंत्र; रोल ऑब्जेक्ट इसे स्टेट और जीवनचक्र वाली डोमेन भूमिकाओं के लिए विशेषीकृत करता है।
- [डेकोरेटर](../डेकोरेटर/): भूमिकाएँ कोर का इंटरफ़ेस साझा करती हैं और उसे आगे भेजती हैं, जैसे डेकोरेटर करते हैं, लेकिन वे मौजूदा ऑपरेशन बदलने के बजाय एक नया चेहरा जोड़ती हैं।
- [स्टेट](../स्टेट/): एक समय में एक सक्रिय स्टेट जिसके बीच ऑब्जेक्ट स्विच करता है; भूमिकाएँ जमा होती हैं और साथ रहती हैं।
- [टाइप ऑब्जेक्ट](../टाइप-ऑब्जेक्ट/): उन रूपों के लिए उपयुक्त जो व्यवहार के बजाय डेटा हैं, जैसे किसी पार्टी का ग्राहक स्तर।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): रोल ऑब्जेक्ट “एक विक्रेता एक प्रकार की कंपनी है” को “एक कंपनी के पास एक विक्रेता भूमिका है” से बदलता है।
- [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/): “भूमिका” शब्द साझा करता है लेकिन उपयोगकर्ताओं को दी गई अनुमतियों के बारे में है, डोमेन ऑब्जेक्ट के बारे में नहीं।
- [क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/): कोर के साथ भूमिका डेटा संग्रहीत करने का एक आम शुरुआती बिंदु।

## संदर्भ और आगे पढ़ने के लिए

- Dirk Bäumer, Dirk Riehle, Wolf Siberski और Martina Wulf, “Role Object”, Neil Harrison, Brian Foote और Hans Rohnert (संपादक), *Pattern Languages of Program Design 4*, Addison-Wesley, 2000 में। पैटर्न का संशोधित, मानक संस्करण।
- Dirk Bäumer, Dirk Riehle, Wolf Siberski और Martina Wulf, “Role Object”, PLoP '97 सम्मेलन संस्करण, Dirk Riehle की साइट पर एक सार के साथ। <https://riehle.org/computer-science/research/1997/plop-1997-role-object.html>
- Martin Fowler, “Dealing with Roles”, 1997। रोल ऑब्जेक्ट की तुलना एकल रोल टाइप, रोल सबटाइप और रोल संबंधों से करता है। <https://martinfowler.com/apsupp/roles.pdf>
- Martin Fowler, *Analysis Patterns: Reusable Object Models*, Addison-Wesley, 1996। Party और accountability पैटर्न जिन पर भूमिका मॉडलिंग बनती है।
- Erich Gamma, “Extension Object”, Robert C. Martin, Dirk Riehle और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998 में।
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Decorator और State पर पृष्ठभूमि।
- Wikipedia, “Role-oriented programming”। <https://en.wikipedia.org/wiki/Role-oriented_programming>
