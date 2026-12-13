---
title: टू-पिज़्ज़ा टीम
slug: टू-पिज़्ज़ा-टीम
category: organizational
kind: pattern
summary: हर टीम को इतना छोटा रखें कि दो pizzas उसका पेट भर सकें, और इसे उत्पाद के एक सुपरिभाषित हिस्से का पूरा स्वामित्व दें ताकि यह अनुमति माँगे बिना चल सके।
aliases:
  - टू-पिज़्ज़ा टीम
  - दो-पिज़्ज़ा टीम
  - दो-पिज़्ज़ा नियम
  - छोटी स्वायत्त टीम
  - Two-Pizza Team
  - Two-Pizza Rule
  - Small Autonomous Team
tags:
  - team-size
  - team-organization
  - autonomy
  - ownership
related:
  - स्ट्रीम-अलाइन्ड-टीम
  - क्रॉस-फ़ंक्शनल-टीम
  - फ़ीचर-टीम
  - कॉनवे-का-नियम
  - इनवर्स-कॉनवे-मैन्यूवर
  - सर्विस-पर-टीम
  - माइक्रोसर्विस-आर्किटेक्चर
  - देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना
---
# टू-पिज़्ज़ा टीम

## सारांश

एक two-pizza टीम इतनी छोटी है कि दो pizzas से उसका पेट भर सके, जिसका व्यवहार में मतलब है पाँच से दस लोगों के बीच। आकार यादगार हिस्सा है, लेकिन पैटर्न केवल तब काम करता है जब छोटी टीम किसी चीज़ की शुरू से अंत तक स्वामी भी हो: एक सर्विस, एक व्यावसायिक क्षमता, या उत्पाद का एक टुकड़ा, इसे बदलने, release करने, और संचालित करने के अधिकार के साथ। छोटा आकार संचार को सस्ता रखता है; स्वामित्व टीम को अनुमति की ज़रूरत से बचाता है।

## अन्य नाम

दो-पिज़्ज़ा नियम (Two-Pizza Rule), छोटी स्वायत्त टीम (Small Autonomous Team)। Amazon ने बाद में “single-threaded leader” टीमों के नाम से विचार के एक विकास का वर्णन किया, जहाँ ज़ोर headcount से हटकर एक नेता और एक टीम के पूरी तरह एक चीज़ पर केंद्रित होने पर गया।

## उद्देश्य

टीम आकार सीमित करें ताकि समन्वय टीम के अंदर और सस्ता रहे, और उस सीमा को स्पष्ट स्वामित्व सीमाओं के साथ जोड़ें ताकि अधिकांश काम अन्य की प्रतीक्षा किए बिना एक टीम द्वारा समाप्त किया जा सके।

## समस्या

एक online retailer की कल्पना करें जिसका checkout, catalog, और order इतिहास सब 28 engineers की एक अकेली “web टीम” द्वारा अनुरक्षित एक codebase में रहते हैं। हर सोमवार एक दो-घंटे की योजना बैठक होती है जिसमें अधिकांश लोग चुपचाप बैठे रहते हैं। promotion engine में एक बदलाव को तीन वरिष्ठ engineers से अनुमोदन चाहिए जो हर एक दिनों तक व्यस्त हैं। दो developers एक ही छूट गणना के अतिव्यापी संस्करण बनाने में एक सप्ताह बिताते हैं क्योंकि किसी को नहीं पता था कि दूसरे ने शुरू किया था। releases हर तीन सप्ताह होती हैं क्योंकि कोई आत्मविश्वास से नहीं कह सकता कि 28 लोगों के बदलाव एक-दूसरे को नहीं तोड़ते।

प्रबंधन की प्रतिक्रिया भर्ती करना है। छह नए engineers शामिल होते हैं। गति घटती है। यह काम पर [Brooks's law](https://en.wikipedia.org/wiki/Brooks%27s_law) है: हर नया व्यक्ति संचार पथ, ramp-up लागत, और समन्वय overhead जोड़ता है। 28 लोगों के साथ 378 संभावित जोड़ीदार बातचीत हैं; 34 के साथ 561 हैं। कोई वे बातचीत नहीं करता, इसलिए ज्ञान खंडित होता है और लोग बासी धारणाओं पर निर्णय लेते हैं।

समस्या यह नहीं कि engineers धीमे हैं। यह है कि काम की इकाई (टीम) अनौपचारिक रूप से समन्वय करने के लिए बहुत बड़ी है और औपचारिक रूप से समन्वय करने के लिए बहुत उलझी है।

## संदर्भ और प्रभावी कारक

- **संचार लागत headcount से तेज़ बढ़ती है।** जोड़ीदार channels की संख्या n(n-1)/2 है, इसलिए टीम दोगुनी करना पथों को मोटे तौर पर चौगुना करता है।
- **बड़े समूहों में व्यक्तिगत प्रयास घटता है।** [Ringelmann effect](https://en.wikipedia.org/wiki/Ringelmann_effect) और [social loafing](https://en.wikipedia.org/wiki/Social_loafing) वर्णन करते हैं कि जब उनका योगदान देखना कठिन हो तो लोग कैसे कम योगदान देते हैं।
- **छोटी टीमें सब कुछ नहीं कर सकतीं।** छह की एक टीम एक पूरे e-commerce platform की स्वामी नहीं हो सकती। कुछ बाँटना होगा, और बाँटना सीमाएँ बनाता है।
- **सीमाएँ निर्भरताएँ बनाती हैं।** हर विभाजन टीमों के बीच interfaces प्रस्तुत करता है, और बुरी तरह रखी सीमाएँ cross-team अनुरोधों की queues में बदल जाती हैं।
- **स्वायत्तता को स्वामित्व चाहिए।** एक छोटी टीम जिसे ship करने से पहले एक database समूह, एक release समूह, और एक architecture बोर्ड से पूछना पड़े छोटी है लेकिन तेज़ नहीं।
- **टीमों को पर्याप्त अतिरेक चाहिए।** बहुत छोटी, और एक छुट्टी या इस्तीफ़ा टीम को रोक देता है।

## समाधान

टीम आकार को उस बिंदु पर सीमित करें जहाँ हर कोई बातचीत के ज़रिए सूचित रह सके: दो pizzas लोक माप है, और पाँच से नौ लोग सामान्य व्यावहारिक सीमा है। फिर सिस्टम को ऐसे काटें कि हर टीम इसके एक सुसंगत हिस्से की स्वामी हो, बाकी संगठन के लिए एक प्रकाशित interface के साथ।

प्रतिभागी हैं:

- **टीम**: पाँच से नौ लोग जिनके पास वह बनाने, परखने, release करने, और चलाने के कौशल हैं जिसकी वे स्वामी हैं। यह आमतौर पर इसे एक [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/) बनाता है।
- **स्वामित्व वाला दायरा**: एक सर्विस, सर्विसों का एक समूह, या “pricing” या “returns” जैसी एक व्यावसायिक क्षमता। स्वामित्व में on-call, backlog, और roadmap शामिल हैं।
- **Interface**: एक API, event stream, या प्रलेखित अनुबंध जिसके ज़रिए अन्य टीमें दायरे का उपभोग करती हैं। टीमें बैठकों की तुलना में interfaces के ज़रिए कहीं अधिक बार बात करती हैं।
- **प्राथमिकताओं का एकल स्वामी**: एक नेता या product स्वामी जो टीम की प्राथमिकताएँ निर्धारित करता है, ताकि टीम कई मालिकों की सेवा न करे।
- **एक fitness metric**: टीम के अपने परिणाम का एक माप (checkout के लिए conversion दर, returns के लिए refund latency) जिसे टीम दूसरों के बिना हिला सके।

संरचनात्मक कदम तकनीकी परतों के साथ नहीं, व्यावसायिक क्षमताओं के साथ बाँटना है। एक छोटी “database टीम” या “front-end टीम” अभी भी हर सुविधा के लिए हर दूसरी टीम पर निर्भर है। [कॉनवे का नियम](../कॉनवे-का-नियम/) भविष्यवाणी करता है कि आपकी architecture इन टीम सीमाओं को प्रतिबिंबित करेगी, इसलिए [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/) सुझाता है कि टीम सीमाएँ वहाँ खींचें जहाँ आप architecture सीमाएँ चाहते हैं।

## संरचना

```mermaid
flowchart LR
    subgraph Checkout["Checkout team (6)"]
        C[checkout-service]
    end
    subgraph Pricing["Pricing team (7)"]
        P[pricing-service]
        PR[promotions-service]
    end
    subgraph Catalog["Catalog team (5)"]
        CA[catalog-service]
    end
    C -- "GET /prices" --> P
    C -- "GET /products" --> CA
    PR -- "price-changed events" --> CA
```

हर box सीमा के भीतर एक headcount वाली एक टीम है, और हर एक अपनी सर्विसों की पूरी तरह स्वामी है। तीर interfaces हैं, बैठकें नहीं: checkout टीम एक API के ज़रिए pricing का उपभोग करती है और जब तक अनुबंध का सम्मान करे अपनी समय-सारणी पर ship कर सकती है। जब दो टीमों के बीच तीर भारी हो जाते हैं (कई कॉल, बार-बार संयुक्त बदलाव), तो यह एक संकेत है कि सीमा ग़लत जगह है।

## उदाहरण

संगठनात्मक पैटर्न कोड में लागू नहीं होते, लेकिन उन्हें कोड में जाँचा जा सकता है। कई कंपनियाँ एक service catalog (Backstage और समान उपकरण) रखती हैं जो दर्ज करता है कि कौन सी टीम किस घटक की स्वामी है। नीचे का TypeScript एक catalog lint है जो continuous integration में चलता है। यह आकार सीमा से ऊपर की टीमों, बिना स्वामी या कई स्वामियों वाली सर्विसों, और cross-team निर्भरताओं के केंद्र बन चुकी टीमों को flag करता है, जिसका आमतौर पर मतलब है कि एक सीमा ग़लत जगह है।

```typescript
interface Team {
  id: string;
  members: readonly string[];
  productOwner: string;
}

interface Service {
  name: string;
  owners: readonly string[];   // team ids
  dependsOn: readonly string[]; // service names
}

interface Finding {
  severity: "error" | "warning";
  subject: string;
  message: string;
}

interface CatalogPolicy {
  maxTeamSize: number;           // the two-pizza limit
  minTeamSize: number;           // below this, one absence stalls the team
  maxCrossTeamDependencies: number;
}

const pairwiseChannels = (size: number): number => (size * (size - 1)) / 2;

export function lintCatalog(
  teams: readonly Team[],
  services: readonly Service[],
  policy: CatalogPolicy,
): Finding[] {
  const findings: Finding[] = [];
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const ownerOf = new Map<string, string>();

  for (const team of teams) {
    const size = team.members.length;
    if (size > policy.maxTeamSize) {
      findings.push({
        severity: "error",
        subject: team.id,
        message: `${size} members (${pairwiseChannels(size)} channels); split along a business capability`,
      });
    } else if (size < policy.minTeamSize) {
      findings.push({ severity: "warning", subject: team.id, message: `only ${size} members; fragile to absence` });
    }
  }

  for (const service of services) {
    const known = service.owners.filter((id) => teamById.has(id));
    if (known.length === 0) {
      findings.push({ severity: "error", subject: service.name, message: "no owning team" });
    } else if (known.length > 1) {
      findings.push({
        severity: "error",
        subject: service.name,
        message: `shared by ${known.join(", ")}; shared ownership means nobody owns it`,
      });
    } else {
      ownerOf.set(service.name, known[0]!);
    }
  }

  const crossTeamEdges = new Map<string, Set<string>>();
  for (const service of services) {
    const from = ownerOf.get(service.name);
    if (!from) continue;
    for (const dep of service.dependsOn) {
      const to = ownerOf.get(dep);
      if (to && to !== from) {
        const set = crossTeamEdges.get(from) ?? new Set<string>();
        set.add(to);
        crossTeamEdges.set(from, set);
      }
    }
  }
  for (const [teamId, others] of crossTeamEdges) {
    if (others.size > policy.maxCrossTeamDependencies) {
      findings.push({
        severity: "warning",
        subject: teamId,
        message: `depends on ${others.size} other teams (${[...others].join(", ")}); review boundaries`,
      });
    }
  }
  return findings;
}
```

यहाँ यह उपयोग में है, catalog repository की स्वामी pipeline में एक चरण के रूप में:

```typescript
const teams: Team[] = [
  { id: "checkout", productOwner: "amara", members: ["amara", "li", "jo", "sam", "ravi", "eve"] },
  { id: "pricing", productOwner: "nico", members: ["nico", "ana", "tom", "kai", "mia", "ben", "zoe", "lee", "ida", "max", "ola"] },
  { id: "catalog", productOwner: "uma", members: ["uma", "raj", "ivy"] },
];

const services: Service[] = [
  { name: "checkout-service", owners: ["checkout"], dependsOn: ["pricing-service", "catalog-service", "tax-service"] },
  { name: "pricing-service", owners: ["pricing"], dependsOn: [] },
  { name: "promotions-service", owners: ["pricing", "catalog"], dependsOn: ["catalog-service"] },
  { name: "catalog-service", owners: ["catalog"], dependsOn: [] },
  { name: "tax-service", owners: [], dependsOn: [] },
];

const findings = lintCatalog(teams, services, { maxTeamSize: 9, minTeamSize: 4, maxCrossTeamDependencies: 3 });
for (const f of findings) console.log(`[${f.severity}] ${f.subject}: ${f.message}`);
// [error] pricing: 11 members (55 channels); split along a business capability
// [warning] catalog: only 3 members; fragile to absence
// [error] promotions-service: shared by pricing, catalog; shared ownership means nobody owns it
// [error] tax-service: no owning team
if (findings.some((f) => f.severity === "error")) throw new Error("catalog policy violated");
```

output एक बातचीत की शुरुआत है, एक फ़ैसला नहीं। एक 11-व्यक्ति pricing टीम “base pricing” और “promotions” में बँट सकती है, जो `promotions-service` के साझा स्वामित्व को भी हल करता है। नियम को कोड में रखने का मुद्दा यह है कि संगठन भटकाव को एक साल बाद के बजाय उसी सप्ताह नोटिस करता है जब यह होता है।

## कब उपयोग करें

- एक टीम लगभग दस लोगों से आगे बढ़ गई है और बैठकें, योजना, और code review दृश्य रूप से धीमे हो गए हैं।
- आप स्वतंत्र रूप से deploy योग्य सर्विसों की ओर बढ़ रहे हैं, और हर सर्विस का ठीक एक जवाबदेह स्वामी चाहिए।
- उत्पाद को उन व्यावसायिक क्षमताओं में बाँटा जा सकता है जो अलग कारणों से बदलती हैं (खोज, checkout, returns, सूचनाएँ)।
- आप चाहते हैं कि टीमें output (tickets की एक सूची) के बजाय परिणामों (एक metric) की स्वामी हों।
- आप एक engineering संगठन बढ़ा रहे हैं और चाहते हैं कि वृद्धि मौजूदा टीमों को बड़ा करने के बजाय टीमें जोड़े।

## कब उपयोग न करें

- पूरा उत्पाद एक टीम के लिए पर्याप्त छोटा है। दस-व्यक्ति कंपनी को पाँच की दो टीमों में बाँटना एक सीमा जोड़ता है और कुछ नहीं ख़रीदता।
- काम अभी विभाजित नहीं किया जा सकता, उदाहरण के लिए एक शुरुआती prototype में जहाँ domain मॉडल साप्ताहिक बदलता है। स्थिर सिलाइयाँ दिखने तक एक टीम रखें।
- आप टीमों को स्वामित्व, release अधिकार, या परिचालन पहुँच दिए बिना छोटा करने की योजना बनाते हैं। छोटी निर्भर टीमें एक बड़ी टीम से बदतर हैं, क्योंकि हर सुविधा को अब एक cross-team बातचीत चाहिए।
- काम को गहरी, दुर्लभ विशेषज्ञता चाहिए जिसे कई छोटी टीमों में नहीं फैलाया जा सकता। उस विशेषज्ञता को हर टीम में मजबूर करने के बजाय एक [कॉम्प्लिकेटेड-सबसिस्टम टीम](../कॉम्प्लिकेटेड-सबसिस्टम-टीम/) पर विचार करें।
- आप टीम आकार को एक headcount नियंत्रण या लागत कम करने के तरीके के रूप में उपयोग कर रहे हैं। पैटर्न प्रवाह के बारे में है, और इसे एक budget नियम के रूप में लागू करना पूरे दायरे के साथ कम-स्टाफ़ टीमें उत्पन्न करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कम संचार channels; निर्णय बातचीत में होते हैं | अधिक टीमों का मतलब डिज़ाइन, version, और बनाए रखने के लिए अधिक interfaces |
| हर घटक के लिए स्पष्ट स्वामित्व और जवाबदेही | क्षमताओं में फैले काम को cross-team समन्वय चाहिए |
| टीमें अपनी समय-सारणी पर release कर सकती हैं | टीमों में दोहराव (समान tooling, समान कोड) संभावित है |
| वृद्धि मौजूदा को धीमा करने के बजाय टीमें जोड़ती है | छोटी टीमें अनुपस्थितियों और turnover के प्रति संवेदनशील हैं |
| एक टीम का metric इसके प्रभाव को दृश्य बनाता है | Conway's Law के अनुसार, ख़राब सीमाएँ ख़राब architecture को बाँध देती हैं |

केंद्रीय तनाव स्थानीय गति और वैश्विक सुसंगति के बीच है। छोटी, स्वायत्त टीमें अपनी सीमा के अंदर तेज़ी से चलती हैं, और क़ीमत सीमाओं पर चुकाई जाती है: integration काम, API अनुबंध, और दोहराने का एक स्थिर प्रलोभन। पैटर्न तब फल देता है जब सीमाएँ उस तरीके से मेल खाती हैं जिससे व्यवसाय वास्तव में बदलता है, ताकि अधिकांश काम एक टीम के अंदर रहे। जब अधिकांश सुविधाएँ तीन टीमों को पार करती हैं, तो संगठन ने हर टीम को अनुकूलित किया और पूरे को धीमा किया, और सुधार सीमाओं को फिर से खींचना है, समन्वय बैठकें जोड़ना नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **आकार एक छत है, लक्ष्य नहीं।** पाँच से सात एक आरामदायक सीमा है। चार से नीचे, टीम अनुपस्थितियाँ नहीं झेल सकती; नौ से ऊपर, उप-समूह अपने आप बनने लगते हैं।
- **केवल build नहीं, run का स्वामित्व रखें।** एक टीम जो कोड को operations की दीवार पर फेंकती है स्वायत्त नहीं। हर टीम को अपनी deployment pipeline, dashboards, और on-call rotation दें।
- **एक backlog, एक प्राथमिकता स्वामी।** अगर दो product managers हर एक शीर्ष-प्राथमिकता काम जोड़ सकते हैं, तो टीम प्रभावी रूप से दो आधी-टीमें है।
- **परत द्वारा नहीं, क्षमता द्वारा बाँटें।** एक छोटी front-end टीम और एक छोटी back-end टीम दो टीमें हैं जिन्हें हर सुविधा पर समन्वय करना है। [फ़ीचर टीम](../फ़ीचर-टीम/) या [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/) सीमाएँ पसंद करें।
- **निर्भरता maps देखें।** ट्रैक करें कि कौन सी टीमें किन अन्य को रोकती हैं। एक टीम जो हर निर्भरता श्रृंखला में दिखती है या तो एक platform है (इसे self-service interfaces के साथ एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) बनाएँ) या एक ग़लत रखी सीमा का संकेत।
- **टीमों को स्थिर रखें।** हर तिमाही लोगों को टीमों के बीच हिलाना उस साझा context को नष्ट करता है जो छोटी टीमों को प्रभावी बनाता है। काम को टीमों तक ले जाएँ, टीमों को काम तक नहीं।
- **दोहराव की अपेक्षा करें और इसे हल्के से प्रबंधित करें।** कुछ अतिव्याप्ति स्वायत्तता की क़ीमत है; साझा libraries और एक [गोल्डन पाथ](../गोल्डन-पाथ/) केंद्रीय अनुमोदन फिर से प्रस्तुत किए बिना इसे घटाते हैं।

## ज्ञात उपयोग

- अमेज़न ने नियम को लोकप्रिय बनाया। इसका AWS whitepaper “Introduction to DevOps on AWS” Jeff Bezos को उद्धृत करता है: “We try to create teams that are no larger than can be fed by two pizzas.” Brad Stone का कंपनी का इतिहास और दो पूर्व Amazon अधिकारियों की Working Backwards पुस्तक वर्णन करती है कि नियम कैसे विकसित हुआ और बाद में single-threaded leaders की ओर कैसे बढ़ा।
- स्क्रम गाइड अनुशंसा करती है कि Scrum टीमों में आमतौर पर 10 या कम लोग हों।
- टीम टोपोलॉजीज़ लगभग पाँच से नौ लोगों की टीमों की अनुशंसा करती है, [Dunbar's number](https://en.wikipedia.org/wiki/Dunbar%27s_number) जैसे समूह आकार पर अनुसंधान पर आधारित।
- स्पॉटिफ़ाई का squad मॉडल, जिसका वर्णन Henrik Kniberg और Anders Ivarsson ने 2012 में किया, शुरू से अंत तक ज़िम्मेदारी वाले छोटे, स्वायत्त squads उपयोग करता था।

## संबंधित पैटर्न

- [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/): कौशल मिश्रण जो एक छोटी टीम को handoffs के बिना काम समाप्त करने देता है।
- [फ़ीचर टीम](../फ़ीचर-टीम/): सीमा खींचने का एक तरीका ताकि एक छोटी टीम पूरी ग्राहक सुविधाएँ वितरित कर सके।
- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): व्यावसायिक बदलाव के एक प्रवाह से संरेखित एक छोटी टीम के लिए Team Topologies नाम।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): समझाता है कि टीम सीमाएँ सिस्टम सीमाएँ क्यों बनती हैं।
- [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/): जो architecture आप चाहते हैं उसे पाने के लिए जानबूझकर टीमों को आकार देना।
- [सर्विस पर टीम](../सर्विस-पर-टीम/): प्रति घटक एक स्वामी का microservice-पक्ष संस्करण।
- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): वह architecture शैली जो अक्सर छोटी स्वायत्त टीमों के साथ आती है।
- [देर से चल रहे प्रोजेक्ट में लोग जोड़ना](../देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना/): वह anti-pattern जिसे टीमें जोड़ने के बजाय एक टीम बढ़ाना आमंत्रित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “Two Pizza Team”, martinfowler.com, 2023। <https://martinfowler.com/bliki/TwoPizzaTeam.html>
- Amazon Web Services, “Introduction to DevOps on AWS”, AWS whitepaper, खंड “Communication and collaboration”। <https://docs.aws.amazon.com/whitepapers/latest/introduction-devops-aws/communication-collaboration.html>
- Colin Bryar और Bill Carr, *Working Backwards: Insights, Stories, and Secrets from Inside Amazon*, St. Martin's Press, 2021।
- Brad Stone, *The Everything Store: Jeff Bezos and the Age of Amazon*, Little, Brown and Company, 2013।
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, वर्षगाँठ संस्करण, Addison-Wesley, 1995। <https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- J. Richard Hackman, *Leading Teams: Setting the Stage for Great Performances*, Harvard Business School Press, 2002।
- Ken Schwaber और Jeff Sutherland, *The Scrum Guide*, 2020। <https://scrumguides.org/scrum-guide.html>
- Henrik Kniberg और Anders Ivarsson, “Scaling Agile @ Spotify with Tribes, Squads, Chapters and Guilds”, 2012।
