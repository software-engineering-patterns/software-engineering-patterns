---
title: सेपरेट वेज़
slug: सेपरेट-वेज़
category: domain-driven-design
kind: pattern
summary: जब दो bounded contexts को एकीकृत करने का लाभ छोटा और लागत बड़ी हो, तो उन्हें बिल्कुल एकीकृत न करने का निर्णय लें और हर एक को अपनी समस्याएँ स्वतंत्र रूप से हल करने दें।
aliases:
  - अलग राहें
  - सेपरेट वेज़
  - Separate Ways
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - decoupling
related:
  - कॉन्टेक्स्ट-मैप
  - बाउंडेड-कॉन्टेक्स्ट
  - कन्फ़ॉर्मिस्ट
  - शेयर्ड-कर्नेल
  - एंटी-करप्शन-लेयर
  - खुद-को-न-दोहराएँ
  - पार्टनरशिप
  - कस्टमर-सप्लायर
---
# सेपरेट वेज़

## सारांश

Separate Ways दो [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) के बीच बिल्कुल कोई एकीकरण न रखने का निर्णय है। हर संदर्भ अपनी ज़रूरतें अपने आप पूरी करता है, भले ही इसका मतलब कुछ दोहराया डेटा या कार्यक्षमता हो, क्योंकि उन्हें जोड़ने की लागत उसके प्रतिफल से अधिक होगी। यह [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) पर बनाए रखने के लिए सबसे सस्ता संबंध है, और वह जिसे टीमें सबसे अधिक अनदेखा करती हैं।

## उद्देश्य

दो टीमों को समन्वय और अनुवाद की लागत से मुक्त करें जब उनके संदर्भों को एक-दूसरे की बहुत कम वास्तविक ज़रूरत हो, ताकि हर एक अपने दायरे के भीतर एक सरल, विशेषीकृत समाधान विकसित कर सके।

## समस्या

एक होटल समूह mobile check-in के लिए एक नया guest app बनाता है। product manager वह सब सूचीबद्ध करता है जो app दिखा सकता है, और एक item है “loyalty points शेष”। loyalty एक अलग विभाग द्वारा चलाए एक 15 वर्ष पुराने सिस्टम में रहता है। इसकी कोई API नहीं, केवल data warehouse के लिए एक रात्रि batch export और front-desk कर्मचारियों के लिए एक वेब screen।

app टीम एकीकरण का अनुमान लगाती है। उन्हें loyalty टीम से एक API बनवानी होगी (उनके roadmap पर नहीं), या उन्हें warehouse export पढ़ना होगा (एक दिन पुराना और फिर भी एक और टीम के स्वामित्व में), साथ में loyalty सिस्टम के सदस्य records के अनुवाद के लिए एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/), साथ में app खातों और loyalty संख्याओं के बीच पहचान मिलान। यथार्थ रूप से, तीन महीने और दो टीमों की सद्भावना।

फिर कोई पूछता है कि मेहमान एक check-in app में अपने points शेष के साथ क्या करेंगे। उत्तर: लगभग कुछ नहीं। मेहमान शायद ही कभी points जाँचते हैं, और loyalty website पहले से उन्हें दिखाती है। एकीकरण की लागत टीम के वर्ष का एक चौथाई होगी एक ऐसी सुविधा के लिए जिस पर कम लोग ध्यान देंगे।

हर architect ने विपरीत प्रतिक्रिया देखी है: क्योंकि दो सिस्टम संबंधित अवधारणाओं को छूते हैं, कोई तय करता है कि उन्हें जोड़ा जाना चाहिए। जुड़ाव एक निर्भरता बन जाता है, निर्भरता एक समन्वय बोझ बन जाती है, और बोझ वर्षों तक दोनों टीमों को धीमा करता है।

## संदर्भ और प्रभावी कारक

- **एकीकरण हमेशा महँगा है।** इसमें समझौते, अनुवाद, टीमों में परीक्षण, निगरानी, और समन्वित releases चाहिए। वे लागतें जुड़ाव के जीवनकाल तक जारी रहती हैं।
- **हर संबंध मूल्य नहीं ले जाता।** दो संदर्भ एक अवधारणा (मेहमान, उत्पाद, कर्मचारी) साझा कर सकते हैं बिना उसके बारे में डेटा साझा करने की ज़रूरत के।
- **[Duplication](https://en.wikipedia.org/wiki/Duplicate_code) कभी-कभी युग्मन से सस्ता है।** एक छोटी क्षमता को स्थानीय रूप से फिर से बनाना किसी और की पर निर्भर होने से कहीं कम लागत का हो सकता है।
- **टीमें स्वायत्तता चाहती हैं।** हर निर्भरता एक और टीम को आपकी समय-सारणी पर एक veto देती है।
- **उपयोगकर्ता अंतराल पाट सकते हैं।** दूसरे application का एक link, या एक मानव प्रक्रिया, बिना सिस्टम एकीकरण के एक दुर्लभ ज़रूरत पूरी कर सकती है।
- **आवश्यकताएँ बदलती हैं।** एक संदर्भ जिसे आज एकीकरण की ज़रूरत नहीं अगले वर्ष हो सकती है, और बाद में Separate Ways को उलटने का मतलब शुरू से एकीकरण बनाना है।

## समाधान

घोषित करें कि एक bounded context का दूसरों से कोई जुड़ाव नहीं, और developers को उस छोटे दायरे के भीतर सरल, विशेषीकृत समाधान खोजने दें। निर्णय को context map पर, तर्क के साथ, दर्ज करें, ताकि यह एक चूक के बजाय एक विकल्प के रूप में पढ़े।

Separate Ways का मतलब यह नहीं कि दोनों संदर्भ वास्तविक दुनिया में बिल्कुल कुछ साझा नहीं करते। इसका मतलब है:

- **कोई runtime निर्भरता नहीं।** कोई भी संदर्भ दूसरे को नहीं बुलाता या उसके events उपभोग नहीं करता।
- **कोई साझा कोड या schema नहीं।** कोई [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/) नहीं, कोई साझा डेटाबेस tables नहीं।
- **स्थानीय ज़रूरतों के लिए स्थानीय समाधान।** अगर हर संदर्भ को थोड़ी वही क्षमता चाहिए, तो हर एक अपना सरल version बनाता है।
- **वैकल्पिक मानव या UI-स्तरीय सेतु।** एक hyperlink, एक मैनुअल प्रक्रिया, या एक आवधिक रिपोर्ट software निर्भरता बनाए बिना उपयोगकर्ताओं के लिए दोनों को जोड़ सकती है।

प्रतिभागी बस दो (या अधिक) bounded contexts, उनकी टीमें, और context map प्रविष्टि हैं जो उनकी जान-बूझकर स्वतंत्रता दर्ज करती है।

यह दूसरे संबंधों से एक स्पष्ट तरीक़े से भिन्न है। [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) और [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) दोनों मानते हैं कि आप एकीकृत करते हैं और तय करते हैं कैसे। [पार्टनरशिप](../पार्टनरशिप/), [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/), और Shared Kernel वर्णन करते हैं कि टीमें एक एकीकरण का समन्वय कैसे करती हैं। Separate Ways तय करता है कि समन्वय के लिए कुछ नहीं।

## संरचना

```mermaid
flowchart LR
    subgraph App["Guest app context"]
        CheckIn["Mobile check-in"]
        Perks["Simple local perks<br/>(app-only offers)"]
    end
    subgraph Loyalty["Loyalty context"]
        Members["Member accounts"]
        Points["Points ledger"]
    end
    CheckIn -. "deep link only, no data exchange" .-> Web["Loyalty website"]
    Web --- Members
```

guest app के मॉडल और loyalty मॉडल के बीच कोई तीर नहीं। guest app वास्तविक loyalty points के बजाय अपने सरल, केवल-app लाभ देता है, और जब एक मेहमान points देखना चाहता है तो loyalty website पर link करता है। बिंदीदार link एक व्यक्ति के लिए एक navigation पथ है, सिस्टमों के बीच एक डेटा प्रवाह नहीं।

## उदाहरण

guest app loyalty platform के साथ एकीकृत होने के बजाय अपनी छोटी लाभ सूची रखता है। यह एक deep link भी बनाता है ताकि मेहमान loyalty website पर जा सकें, जहाँ वे अलग से sign in करते हैं। इस कोड में कुछ भी loyalty सिस्टम को नहीं बुलाता या उसके मॉडल पर निर्भर नहीं।

```typescript
// The guest app's own small model. It does not mirror loyalty tiers or points.
export interface Stay {
  confirmationCode: string;
  propertyCode: string;
  arrival: string;   // ISO date, for example "2026-12-20"
  nights: number;
  roomType: "standard" | "deluxe" | "suite";
  bookedViaApp: boolean;
}

export interface AppPerk {
  code: string;
  title: string;
  description: string;
}

type PerkRule = { perk: AppPerk; applies: (stay: Stay) => boolean };

// A local, deliberately simple rule set owned by the app team.
const PERK_RULES: PerkRule[] = [
  {
    perk: { code: "LATE-CHECKOUT", title: "Late checkout", description: "Check out as late as 1 p.m. at no charge." },
    applies: (stay) => stay.bookedViaApp,
  },
  {
    perk: { code: "WELCOME-DRINK", title: "Welcome drink", description: "One drink at the lobby bar on arrival day." },
    applies: (stay) => stay.nights >= 3,
  },
  {
    perk: { code: "SUITE-BREAKFAST", title: "Breakfast included", description: "Daily breakfast for two." },
    applies: (stay) => stay.roomType === "suite",
  },
];

export function perksFor(stay: Stay): AppPerk[] {
  return PERK_RULES.filter((rule) => rule.applies(stay)).map((rule) => rule.perk);
}

// A link for people, not an integration between systems.
export function loyaltyWebsiteLink(stay: Stay): URL {
  const url = new URL("https://loyalty.example-hotels.com/account");
  url.searchParams.set("utm_source", "guest-app");
  url.searchParams.set("property", stay.propertyCode);
  return url;
}
```

check-in screen इन्हें कभी यह जाने बिना जोड़ता है कि loyalty सिस्टम मौजूद है।

```typescript
interface CheckInScreen {
  greeting: string;
  perks: AppPerk[];
  pointsLink: { label: string; href: string };
}

export function buildCheckInScreen(guestFirstName: string, stay: Stay): CheckInScreen {
  return {
    greeting: `Welcome, ${guestFirstName}. Your room is almost ready.`,
    perks: perksFor(stay),
    pointsLink: { label: "View your loyalty points", href: loyaltyWebsiteLink(stay).toString() },
  };
}

const screen = buildCheckInScreen("Dana", {
  confirmationCode: "HX7Q2M",
  propertyCode: "SEA-DT",
  arrival: "2026-12-20",
  nights: 3,
  roomType: "deluxe",
  bookedViaApp: true,
});
console.log(screen.perks.map((p) => p.code)); // ["LATE-CHECKOUT", "WELCOME-DRINK"]
```

सौदा दिखता है। app के लाभ loyalty लाभ नहीं हैं, और एक gold-tier सदस्य app में tier लाभ नहीं देखेगा। टीम ने यह स्वीकार किया, क्योंकि विकल्प कम मूल्य वाली एक सुविधा के लिए एक तिमाही का एकीकरण कार्य था। अगर gold-tier सदस्य बाद में ज़ोर से शिकायत करते हैं, तो context map प्रविष्टि अगली टीम को ठीक बताती है कि क्या तय हुआ और क्यों, और एकीकरण की उचित योजना बनाई जा सकती है।

## कब उपयोग करें

- दो संदर्भों को जोड़ने का मूल्य जुड़ाव बनाने और बनाए रखने की लागत की तुलना में कम है।
- दूसरे सिस्टम का कोई उपयोग योग्य interface नहीं, और एक बनाने के लिए एक और टीम का roadmap चाहिए होगा।
- संदर्भों के बीच अतिव्यापन इतना छोटा है कि हर एक इसे सरल कोड या डेटा के साथ स्थानीय रूप से हल कर सकता है।
- उपयोगकर्ता एक link, एक मैनुअल कदम, या एक रिपोर्ट के साथ स्वयं अंतराल पाट सकते हैं, और उन्हें शायद ही कभी ज़रूरत होती है।
- संगठनात्मक दूरी बड़ी है: अलग विभाग, कंपनियाँ, या नियामक व्यवस्थाएँ समन्वय को धीमा बनाती हैं।
- आप तय कर रहे हैं कि कहाँ प्रयास न लगाएँ, ताकि आपके [कोर डोमेन](../कोर-डोमेन/) को उसका अधिक मिले।

## कब उपयोग न करें

- उपयोगकर्ताओं को दोनों संदर्भों में संगत, अद्यतन जानकारी चाहिए, और असंगति वास्तविक नुक़सान पहुँचाएगी (दोहरी bookings, ग़लत मूल्य, अनुपालन उल्लंघन)।
- दोहराई क्षमता बड़ी या जटिल है, इसलिए इसे दो बार बनाना एक बार एकीकृत करने से महँगा है।
- दोहराए डेटा को तालमेल में रहना है। एक ही तथ्य की दो स्वतंत्र रूप से बनाए रखी प्रतियाँ जल्दी अलग भटकती हैं।
- दोनों संदर्भ एक ही व्यावसायिक प्रक्रिया के केंद्र में हैं। उन्हें अलग करना एकीकरण कार्य लोगों पर धकेलता है, जो इसे spreadsheets और copy-paste से करेंगे।
- आप दूसरी टीम के साथ एक कठिन बातचीत से बचने के लिए “Separate Ways” उपयोग कर रहे हैं। अगर एकीकरण मूल्यवान है, तो इसके बजाय एक [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/) या [पार्टनरशिप](../पार्टनरशिप/) संबंध पर बातचीत करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई एकीकरण कोड, अनुबंध, या cross-team समन्वय नहीं | हर संदर्भ में दोहराई कार्यक्षमता या डेटा |
| हर टीम पूर्ण स्वायत्तता के साथ अपनी गति से चलती है | उपयोगकर्ता असंगत जानकारी देख सकते हैं या applications बदलने की ज़रूरत हो सकती है |
| सरल, विशेषीकृत स्थानीय समाधान | बाद में निर्णय उलटने का मतलब शुरू से एकीकरण बनाना है |
| संदर्भों के बीच runtime युग्मन और cascading विफलताएँ हटाता है | संयुक्त डेटा की ज़रूरत वाले अवसरों को पकड़ना कठिन है |
| अधिक मूल्यवान कार्य के लिए प्रयास मुक्त करता है | निर्णय दर्ज न हो तो उपेक्षा समझा जा सकता है |

केंद्रीय तनाव युग्मन की लागतों और दोहराव की लागतों के बीच है। [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/) प्रवृत्ति एक साझा कार्यान्वयन की ओर धकेलती है। लेकिन DRY एक डिज़ाइन के भीतर ज्ञान के बारे में है, और bounded contexts के पार वही शब्द अक्सर अलग ज्ञान का अर्थ रखता है। जब दो संदर्भ केवल थोड़ा साझा करेंगे, तो दोहराव सस्ता और स्थानीय है, जबकि युग्मन महँगा है और फैलता है। Separate Ways तब चुनें जब एकीकरण का मूल्य स्पष्ट रूप से छोटा हो, और उन शर्तों को लिखें जिनके तहत आप फिर से विचार करेंगे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **निर्णय दर्ज करें।** संबंध को context map पर एक छोटे तर्क और एक पुनर्विचार trigger के साथ रखें, जैसे “अगर 5% से अधिक support tickets points का उल्लेख करें तो एकीकृत करें”।
- **स्थानीय समाधानों को छोटा रखें।** अगर दूसरे संदर्भ की क्षमता का आपका स्थानीय version बढ़ने लगे, तो यह संकेत है कि निर्णय पर फिर से विचार होना चाहिए, न कि आपको एक दूसरा loyalty सिस्टम बनाना चाहिए।
- **चीज़ों के अलग नाम रखें।** app की सुविधा को “loyalty लाभ” के बजाय “perks” कहना उपयोगकर्ताओं और developers को इसके दूसरे सिस्टम से मेल खाने की अपेक्षा करने से रोकता है।
- **UI-स्तरीय सेतु पसंद करें।** links और embedded navigation डेटा निर्भरताएँ बनाए बिना उपयोगकर्ताओं की मदद करते हैं।
- **छिपे एकीकरण पर नज़र रखें।** एक रात्रि script जो “बस इस बार” एक table कॉपी करती है एक एकीकरण है। या तो इसे एक के रूप में स्वीकार करें या हटा दें।
- **समय-समय पर फिर से विचार करें।** व्यवसाय बदलने पर context maps बदलते हैं; रणनीति बदलने पर Separate Ways संबंधों की समीक्षा करें।

## ज्ञात उपयोग

- एवन्स *Domain-Driven Design* में पैटर्न का वर्णन इस अवलोकन के साथ करते हैं कि एकीकरण हमेशा महँगा है और कभी-कभी लाभ छोटा होता है, और 2015 का *Domain-Driven Design Reference* इसे context-mapping पैटर्नों में रखता है।
- माइक्रोसॉफ़्ट की domain विश्लेषण guide microservices मॉडलिंग करते समय विचार करने योग्य संदर्भ संबंधों में Separate Ways सूचीबद्ध करती है।
- कई संगठन आंतरिक उपकरण (ख़र्च रिपोर्टिंग, help desks, कमरा booking) चलाते हैं जो हर दूसरे सिस्टम के साथ एकीकृत होने के बजाय अपनी कर्मचारी या ग्राहक सूचियाँ रखते हैं, जहाँ ज़रूरत हो link करते हुए।

## संबंधित पैटर्न

- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): जहाँ Separate Ways दर्ज किया जाता है ताकि एकीकरण की अनुपस्थिति एक निर्णय के रूप में पढ़े।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): अलग रखी जाने वाली इकाइयाँ।
- [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/): विपरीत छोर, दूसरे मॉडल को पूरी तरह अपनाकर एकीकृत करना।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): पूर्ण अनुवाद के साथ एकीकरण; महँगा विकल्प जिससे Separate Ways बचता है।
- [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/): संदर्भों के बीच सबसे कसा युग्मन; Separate Ways सबसे ढीला है।
- [पार्टनरशिप](../पार्टनरशिप/): दो टीमों के बीच निकट समन्वय; उचित जब एकीकरण मूल्य ऊँचा हो, जो विपरीत मामला है।
- [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/): वह संबंध जिस पर बातचीत करनी है जब एकीकरण वास्तव में उचित हो।
- [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/): वह सिद्धांत जिसका Separate Ways उल्लंघन करता प्रतीत होता है, और क्यों यह संदर्भ सीमाओं के पार लागू नहीं होता।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 14, “Maintaining Model Integrity”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 3, “Context Maps”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, अध्याय 4, “Integrating Bounded Contexts”। <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, “Using domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, “Context Mapping” संदर्भ और cheat sheet। <https://github.com/ddd-crew/context-mapping>
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, 20वीं वर्षगाँठ संस्करण, Addison-Wesley, 2019 (DRY पर ज्ञान के बारे में एक नियम के रूप में, कोड नहीं)।
- Wikipedia, “Domain-driven design”। <https://en.wikipedia.org/wiki/Domain-driven_design>
