---
title: कॉनवे का नियम
slug: कॉनवे-का-नियम
category: organizational
kind: pattern
summary: एक संगठन जो सिस्टम डिज़ाइन करता है वे उन्हें डिज़ाइन करने वाली टीमों की संचार संरचना को प्रतिबिंबित करते हैं, इसलिए टीम सीमाएँ software सीमाएँ बन जाती हैं चाहे आप उनकी योजना बनाएँ या नहीं।
aliases:
  - कॉनवे का नियम
  - प्रतिबिंबन परिकल्पना
  - समरूपी बल
  - Conway's Law
  - Mirroring Hypothesis
  - Homomorphic Force
tags:
  - organization
  - architecture
  - team-topology
  - socio-technical
related:
  - इनवर्स-कॉनवे-मैन्यूवर
  - स्ट्रीम-अलाइन्ड-टीम
  - सर्विस-पर-टीम
  - बाउंडेड-कॉन्टेक्स्ट
  - माइक्रोसर्विस-आर्किटेक्चर
  - डिस्ट्रिब्यूटेड-मोनोलिथ
  - बिग-बॉल-ऑफ़-मड
  - फ़ीचर-टीम
---
# कॉनवे का नियम

## सारांश

Conway's Law देखता है कि एक सिस्टम की संरचना उस संगठन की संचार संरचना को प्रतिबिंबित करती है जिसने इसे बनाया। अगर तीन टीमें एक उत्पाद बनाती हैं, तो आपको तीन प्रमुख घटक मिलने की प्रवृत्ति होती है, वहाँ जुड़े जहाँ टीमें एक-दूसरे से बात करती हैं। इसे एक डिज़ाइन बल मानें: आप इसके साथ काम कर सकते हैं, एक क़ीमत पर इसके विरुद्ध काम कर सकते हैं, या इससे आश्चर्यचकित हो सकते हैं।

## अन्य नाम

प्रबंधन अनुसंधान में [mirroring hypothesis](https://en.wikipedia.org/wiki/Mirroring_hypothesis), जो उसी विचार का अनुभवजन्य परीक्षण करती है। Mel Conway का अपना पत्र संगठन और सिस्टम के बीच एक “homomorphism” (समरूपता) का वर्णन करता है। architecture को आकार देने के लिए नियम के जानबूझकर उपयोग की अपनी प्रविष्टि है, [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/)।

## उद्देश्य

पहचानें कि लोगों को जिस तरह समूहित किया जाता है और वे जिस तरह संवाद करते हैं वह उन डिज़ाइनों को बाधित करता है जो वे उत्पन्न कर सकते हैं, और उस ज्ञान का उपयोग तब करें जब आप टीम सीमाएँ चुनें, एक मौजूदा architecture पढ़ें, या किसी में बदलाव की योजना बनाएँ।

## समस्या

एक online retailer की कल्पना करें जिसके पास एक web टीम, एक mobile टीम, एक “backend” टीम, और एक database administration (DBA) समूह है। product cart पर एक “बाद के लिए सहेजें” सुविधा चाहता है। web टीम बटन बनाती है, mobile टीम अपना बटन बनाती है, backend टीम एक endpoint जोड़ती है, और DBA समूह एक table और एक stored procedure जोड़ता है, क्योंकि इस कंपनी में सभी schema बदलाव उनसे होकर जाते हैं।

छह महीने बाद architecture आरेख org chart जैसा दिखता है। एक web client है, थोड़े अलग व्यावसायिक नियमों वाला एक mobile client, एक बड़ा साझा backend जिससे हर सुविधा गुज़रती है, और एक साझा database जिसकी stored procedures में ऐसा तर्क है जिसे कोई और छूने की हिम्मत नहीं करता। हर सुविधा को चार टीमें, चार backlogs, और उनका समन्वय करने के लिए एक release train चाहिए। किसी ने एक architecture समीक्षा में यह डिज़ाइन नहीं चुना। यह इससे उगा कि कौन साथ बैठा और किसे किसके साथ tickets दर्ज करने पड़े।

फिर कंपनी “microservices पर जाने” का निर्णय लेती है। एक architect व्यावसायिक क्षमताओं के आसपास बारह सर्विसें खींचते हैं। चार टीमें वैसी ही रहती हैं। एक साल बाद बारह सर्विसें मौजूद हैं, लेकिन वे एक साथ deploy होती हैं, database साझा करती हैं, और checkout में एक बदलाव अभी भी web टीम, mobile टीम, backend टीम, और DBAs को छूता है। संगठन ने एक [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/) उत्पन्न किया है, क्योंकि संचार संरचना कभी नहीं बदली।

## संदर्भ और प्रभावी कारक

- **सीमाओं के पार संचार महँगा है।** एक टीम के अंदर लोग लगातार और सस्ते में बात करते हैं। टीमों के बीच वे tickets, बैठकें, और दस्तावेज़ उपयोग करते हैं, जो धीमे हैं।
- **interfaces संचार पथों का अनुसरण करते हैं।** जहाँ दो समूहों को सहमत होना है, वे एक interface पर बातचीत करते हैं। जहाँ एक समूह दोनों पक्षों का स्वामी है, सीमा घुल जाती है।
- **डिज़ाइन उपलब्ध लोगों द्वारा बनाए जाते हैं।** एक डिज़ाइन जिसे ऐसे सहयोग की ज़रूरत है जिसका संगठन समर्थन नहीं करता वह उस ओर ख़राब होगा जिसका यह समर्थन करता है।
- **संगठन software से असंबंधित कारणों से बदलते हैं।** budgets, reporting lines, अधिग्रहण, और कार्यालय स्थान टीम सीमाओं को हिलाते हैं, और software उनके बाद भटकता है।
- **architecture पुनर्गठनों से अधिक जीता है।** पिछले साल की टीमों द्वारा आकार दिया कोड इस साल की टीमों को बाधित करता है।
- **समन्वय headcount से तेज़ बढ़ता है।** _n_ लोगों के एक समूह में संभावित संचार पथों की संख्या _n(n-1)/2_ है, जो [The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month) में Fred Brooks के अवलोकनों के पीछे का अंकगणित है।

## समाधान

आप Conway's Law को बंद नहीं कर सकते, इसलिए इसे अपने लिए काम करवाएँ। इससे तीन व्यावहारिक कदम निकलते हैं।

1. **संगठन के ज़रिए architecture पढ़ें।** जब एक सिस्टम में एक अटपटी सीमा हो, तो उस टीम सीमा की तलाश करें जिसने इसे कारित किया। जब एक घटक एक “God service” हो जिसे हर कोई छूता है, तो उस टीम की तलाश करें जिससे हर सुविधा को गुज़रना है।
2. **टीम सीमाओं को उन सीमाओं से संरेखित करें जो आप चाहते हैं।** अगर आप व्यावसायिक क्षमताओं के आसपास स्वतंत्र रूप से deploy योग्य सर्विसें चाहते हैं, तो आपको ऐसी टीमें चाहिए जो उन क्षमताओं की शुरू से अंत तक स्वामी हों। यह [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/) है, और [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/) वह टीम आकार है जो आमतौर पर परिणाम होता है।
3. **समय के साथ दोनों को तालमेल में रखें।** मापें कि कोड निर्भरताएँ कहाँ टीम रेखाएँ पार करती हैं, और एक बढ़ते बेमेल को ठीक करने के लिए एक डिज़ाइन समस्या मानें, या तो कोड में या टीमों में।

प्रतिभागी हैं:

- **संगठन**: टीमें, उनकी सदस्यता, और उनकी reporting lines।
- **संचार संरचना**: वास्तव में कौन किससे बात करता है, बार-बार और सस्ते में। यह अक्सर org chart से भिन्न होती है।
- **सिस्टम डिज़ाइन**: घटक, उनके बीच interfaces, और उन interfaces के पार निर्भरताएँ।
- **समरूपता**: संचार पथों से interfaces तक का mapping जिसका Conway ने वर्णन किया।

## संरचना

```mermaid
flowchart LR
    subgraph Organization
        W[Web team]
        M[Mobile team]
        B[Backend team]
        D[DBA group]
    end
    subgraph System
        WC[Web client]
        MC[Mobile client]
        API[Shared backend API]
        DB[(Shared database)]
    end
    W -- builds --> WC
    M -- builds --> MC
    B -- builds --> API
    D -- builds --> DB
    W -. tickets .-> B
    M -. tickets .-> B
    B -. tickets .-> D
    WC --> API
    MC --> API
    API --> DB
```

बिंदीदार रेखाएँ टीमों के बीच संचार पथ हैं, ज़्यादातर tickets और बैठकें। दाईं ओर ठोस रेखाएँ runtime निर्भरताएँ हैं। उनका आकार एक जैसा है। हर टीम एक परत बनती है, और टीमों के बीच हर handoff परतों के बीच एक interface बनता है। अगर आप चाहते हैं कि दाईं ओर का सिस्टम अलग दिखे, तो बाईं ओर के संगठन को पहले अलग दिखना होगा।

## उदाहरण

Conway's Law लोगों के बारे में है, लेकिन आप इसे कोड में देख सकते हैं। एक उपयोगी प्रथा यह तुलना करना है कि हर module का स्वामी कौन है और कौन से modules एक-दूसरे पर निर्भर हैं। अनुसंधान इसे socio-technical congruence कहता है। नीचे की script एक स्वामित्व map (वही डेटा जो एक `CODEOWNERS` file में होता है) और एक import graph पढ़ती है, फिर रिपोर्ट करती है कि कौन सी निर्भरताएँ टीम रेखाएँ पार करती हैं और कितनी बार एक टीम के कोड में बदलाव दूसरी टीम को कार्य करने पर मजबूर करता है।

```typescript
type TeamId = string;
type ModulePath = string;

interface Dependency {
  from: ModulePath;
  to: ModulePath;
}

interface CoChange {
  modules: ModulePath[]; // modules touched together in one commit
}

interface CrossTeamEdge {
  fromTeam: TeamId;
  toTeam: TeamId;
  dependencies: number;
  coChanges: number;
}

export function ownerOf(path: ModulePath, owners: ReadonlyMap<ModulePath, TeamId>): TeamId {
  // Longest matching prefix wins, as in a CODEOWNERS file.
  let best: { prefix: string; team: TeamId } | undefined;
  for (const [prefix, team] of owners) {
    if (path.startsWith(prefix) && (!best || prefix.length > best.prefix.length)) {
      best = { prefix, team };
    }
  }
  return best?.team ?? "unowned";
}

export function crossTeamCoupling(
  dependencies: readonly Dependency[],
  history: readonly CoChange[],
  owners: ReadonlyMap<ModulePath, TeamId>,
): CrossTeamEdge[] {
  const edges = new Map<string, CrossTeamEdge>();
  const edge = (a: TeamId, b: TeamId): CrossTeamEdge => {
    const key = `${a}->${b}`;
    let found = edges.get(key);
    if (!found) {
      found = { fromTeam: a, toTeam: b, dependencies: 0, coChanges: 0 };
      edges.set(key, found);
    }
    return found;
  };

  for (const { from, to } of dependencies) {
    const a = ownerOf(from, owners);
    const b = ownerOf(to, owners);
    if (a !== b) edge(a, b).dependencies++;
  }

  for (const commit of history) {
    const teams = [...new Set(commit.modules.map((m) => ownerOf(m, owners)))].sort();
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) edge(teams[i], teams[j]).coChanges++;
    }
  }

  return [...edges.values()].sort(
    (x, y) => y.coChanges - x.coChanges || y.dependencies - x.dependencies,
  );
}

export function congruence(history: readonly CoChange[], owners: ReadonlyMap<ModulePath, TeamId>): number {
  // Share of commits that stayed inside one team. 1.0 means teams never had to coordinate.
  if (history.length === 0) return 1;
  const singleTeam = history.filter(
    (c) => new Set(c.modules.map((m) => ownerOf(m, owners))).size === 1,
  ).length;
  return singleTeam / history.length;
}
```

यहाँ इसे समस्या कथन के retailer पर लागू किया गया है। व्यवहार में निर्भरताएँ एक bundler या एक static analysis उपकरण से आती हैं, और इतिहास `git log --name-only` से आता है।

```typescript
const owners = new Map<ModulePath, TeamId>([
  ["apps/web/", "web"],
  ["apps/mobile/", "mobile"],
  ["services/backend/", "backend"],
  ["db/procedures/", "dba"],
]);

const dependencies: Dependency[] = [
  { from: "apps/web/cart/SaveForLater.tsx", to: "services/backend/cart/routes.ts" },
  { from: "apps/mobile/cart/SaveForLater.tsx", to: "services/backend/cart/routes.ts" },
  { from: "services/backend/cart/repository.ts", to: "db/procedures/save_cart_item.sql" },
];

const history: CoChange[] = [
  { modules: ["apps/web/cart/SaveForLater.tsx", "services/backend/cart/routes.ts"] },
  { modules: ["services/backend/cart/repository.ts", "db/procedures/save_cart_item.sql"] },
  { modules: ["apps/mobile/cart/SaveForLater.tsx", "services/backend/cart/routes.ts"] },
  { modules: ["apps/web/catalog/ProductPage.tsx"] },
];

for (const e of crossTeamCoupling(dependencies, history, owners)) {
  console.log(`${e.fromTeam} <-> ${e.toTeam}: ${e.coChanges} joint changes, ${e.dependencies} dependencies`);
}
console.log(`congruence: ${(congruence(history, owners) * 100).toFixed(0)}%`); // 25%
```

केवल एक चौथाई बदलाव एक अकेली टीम के अंदर रहे। वह संख्या Conway's Law की लागत को दृश्य बनाती है: चार में से तीन बदलावों को टीमों के बीच एक बातचीत चाहिए थी। एक “cart” टीम में पुनर्गठन के बाद वही script चलाएँ जो web घटक, mobile घटक, endpoint, और table की एक साथ स्वामी हो, और वही इतिहास 100% के निकट अंक पाता है। कोड नहीं बदला; सीमाएँ बदलीं।

## कब उपयोग करें

Conway's Law हमेशा प्रभावी है। इन स्थितियों में इसका जानबूझकर उपयोग करें:

- आप एक पुनर्गठन की योजना बना रहे हैं और भविष्यवाणी करना चाहते हैं कि यह architecture पर क्या करेगा।
- आप एक नया सिस्टम डिज़ाइन कर रहे हैं और चुन रहे हैं कि कितनी टीमें इसे बनाएँगी और काम कैसे बाँटना है।
- आप निदान कर रहे हैं कि एक “सरल” सुविधा को चार टीमें और एक release train क्यों चाहिए।
- आप microservices या एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) पर migrate कर रहे हैं और module सीमाओं को टिकना है।
- आप एक अधिग्रहण के बाद संगठनों का विलय कर रहे हैं और तय करना है कि किसके सिस्टम बचते हैं और वे कैसे integrate होंगे।
- आप एक architecture की समीक्षा कर रहे हैं और जानना चाहते हैं कि कौन सी सीमाएँ वास्तविक हैं और कौन सी केवल आरेख पर मौजूद हैं।

## कब उपयोग न करें

- हर बार architecture अटपटा लगने पर पुनर्गठन के कारण के रूप में। पुनर्गठन महँगे और विघटनकारी हैं; कभी-कभी एक कोड बदलाव या एक स्पष्ट interface पर्याप्त है।
- डिज़ाइन काम से बचने के लिए एक नियतिवादी बहाने (“संगठन ने हमसे करवाया”) के रूप में। नियम एक प्रबल खिंचाव का वर्णन करता है, एक लौह नियम नहीं।
- बहुत छोटे संगठनों के लिए, जैसे पाँच की एक अकेली टीम, जहाँ हर कोई हर किसी से संवाद करता है और नियम आपको थोड़ा बताता है।
- एक सटीक भविष्यवाणी उपकरण के रूप में। यह एक डिज़ाइन के आकार की भविष्यवाणी करता है, इसकी गुणवत्ता की नहीं, और कई अन्य बल (legacy कोड, vendors, विनियमन) भी सिस्टमों को आकार देते हैं।
- एक मौजूदा org chart से मेल खाने के लिए एक सुसंगत domain को टीमों में बाँटने को उचित ठहराने के लिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कई architectural समस्याओं को समझाता है जिन्हें केवल तकनीकी विश्लेषण चूकता है | किसी भी पुनर्गठन को उचित ठहराने वाले एक नारे के रूप में दुरुपयोग करना आसान |
| पैमाने पर architecture बदलने के लिए एक लीवर (टीम डिज़ाइन) देता है | टीमें बदलना कोड बदलने से धीमा और अधिक राजनीतिक है |
| स्वामित्व को सीमाओं से संरेखित करने को प्रोत्साहित करता है, जो समन्वय घटाता है | पूर्ण संरेखण उन सीमाओं को कठोर कर सकता है जिन्हें बाद में हिलना चाहिए |
| स्वामित्व और सह-बदलाव डेटा के ज़रिए समन्वय लागतों को मापने योग्य बनाता है | औपचारिक org charts अक्सर वास्तविक संचार से भिन्न होते हैं, इसलिए भोला विश्लेषण भटकाता है |
| architecture निर्णयों को स्टाफ़िंग और वित्त पोषण निर्णयों से जोड़ता है | संगठन ग़ैर-तकनीकी कारणों से बदलते हैं, इसलिए संरेखण क्षय होता है |

केंद्रीय तनाव आपके पास मौजूद संगठन और आप जो architecture चाहते हैं उसके बीच है। क्योंकि दोनों एक-दूसरे को आकार देते हैं, कोई भी अकेले डिज़ाइन नहीं किया जा सकता। टीम सीमाओं को एक architectural निर्णय मानें, और architectural सीमाओं को इस बारे में एक दावा मानें कि टीमें कैसे संवाद करेंगी। जब वे असहमत हों, तो जानबूझकर तय करें कि किसे हिलना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **वास्तविक संचार संरचना का map बनाएँ।** org chart एक प्रारंभिक बिंदु है। पूछें कि लोग निर्णयों के लिए वास्तव में कहाँ जाते हैं, कौन से Slack channels सबसे व्यस्त हैं, और कौन सी टीमें एक-दूसरे को रोकती हैं। अनौपचारिक पथ डिज़ाइनों को औपचारिक जितना ही आकार देते हैं।
- **सह-बदलाव डेटा देखें।** version control इतिहास आपको बताता है कि कौन सा कोड एक साथ बदलता है। अगर अलग टीमों के स्वामित्व वाले modules हमेशा एक साथ बदलते हैं, तो या तो सीमा या स्वामित्व ग़लत है।
- **बीच में साझा टीमों से सावधान रहें।** एक अकेली टीम जिससे हर सुविधा को गुज़रना है (एक साझा backend टीम, एक DBA समूह, एक integration टीम) एक परत और एक अड़चन में बदल जाती है।
- **दूरी भी मायने रखती है।** Conway ने नोट किया कि संगठन की संचार संरचना में भौतिक और समय-क्षेत्र दूरी शामिल है। remote और वितरित टीमें अलग तरीकों से संवाद करती हैं, और उनके बीच interfaces अधिक औपचारिक होने की प्रवृत्ति रखते हैं।
- **अति-सुधार न करें।** टीमों के पार कुछ संचार स्वस्थ है। लक्ष्य यह है कि बार-बार की, उच्च-bandwidth बातचीत एक टीम के अंदर हो, और टीमों के बीच बातचीत स्थिर interfaces के बारे में हो।
- **पुनर्गठनों के बाद फिर से देखें।** एक पुनर्गठन चुपचाप आपकी architecture पर बलों को बदलता है। जाँचें कि अब किन सर्विसों का स्वामित्व विभाजित है, या कोई स्वामी ही नहीं।

## ज्ञात उपयोग

- मेल्विन कॉनवे ने 1968 में *Datamation* में विचार प्रकाशित किया, *Harvard Business Review* द्वारा पत्र अस्वीकार करने के बाद। Fred Brooks ने *The Mythical Man-Month* (1975) में इसे “Conway's Law” नाम दिया।
- एरिक एस. रेमंड की *The New Hacker's Dictionary* एक प्रसिद्ध उदाहरण देती है: अगर चार समूह एक compiler पर काम करते हैं, तो आपको एक चार-pass compiler मिलता है।
- माइक्रोसॉफ़्ट रिसर्च ने पाया कि संगठनात्मक metrics ने Windows Vista घटकों में विफलता-प्रवणता की कई कोड metrics से बेहतर भविष्यवाणी की (Nagappan, Murphy, और Basili, 2008)।
- हार्वर्ड बिज़नेस स्कूल के शोधकर्ताओं ने व्यावसायिक और open source उत्पादों की तुलना की और पाया कि ढीले युग्मित संगठन अधिक modular software उत्पन्न करने की प्रवृत्ति रखते हैं, mirroring hypothesis का समर्थन करते हुए (MacCormack, Rusnak, और Baldwin)।
- जेम्स लुईस और मार्टिन फ़ाउलर Conway's Law को एक मुख्य कारण बताते हैं कि microservices व्यावसायिक क्षमताओं के आसपास संगठित हैं, cross-functional टीमें हर सर्विस की स्वामी हैं।
- अमेज़न की two-pizza टीमें और सर्विस स्वामित्व मॉडल को अक्सर कंपनी पैमाने पर नियम के एक अनुप्रयोग के रूप में वर्णित किया जाता है।

## संबंधित पैटर्न

- [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/): इस नियम का जानबूझकर उपयोग, जो architecture आप चाहते हैं उसे पाने के लिए पहले टीमें बदलना।
- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): वह टीम आकार जो व्यावसायिक प्रवाह से संरेखित सिस्टम उत्पन्न करता है।
- [सर्विस पर टीम](../सर्विस-पर-टीम/): सर्विस स्वामित्व और टीम सीमाओं को एक बनाकर नियम को सीधे लागू करता है।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): एक domain सीमा जो तब सबसे अच्छी काम करती है जब एक टीम इसकी स्वामी हो।
- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): एक architecture जो सफल होने के लिए मेल खाती टीम संरचना पर निर्भर है।
- [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/): टीमों को बाँटे बिना सर्विसों को बाँटने का एक सामान्य परिणाम।
- [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/): जो आपको मिलता है जब कोई सीमाओं का स्वामी नहीं और हर कोई सब कुछ बदलता है।
- [फ़ीचर टीम](../फ़ीचर-टीम/): एक टीम आकार जो घटकों को काटता है, architecture पर अलग प्रभावों के साथ।

## संदर्भ और आगे पढ़ने के लिए

- Melvin E. Conway, “How Do Committees Invent?”, *Datamation*, अप्रैल 1968। <https://www.melconway.com/Home/Committees_Paper.html>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975 (वर्षगाँठ संस्करण 1995)।
- Martin Fowler, “Conway's Law”, martinfowler.com। <https://martinfowler.com/bliki/ConwaysLaw.html>
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservices.html>
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- Alan MacCormack, John Rusnak, और Carliss Baldwin, “Exploring the Duality between Product and Organizational Architectures: A Test of the 'Mirroring' Hypothesis”, *Research Policy*, 2012।
- Nachiappan Nagappan, Brendan Murphy, और Victor Basili, “The Influence of Organizational Structure on Software Quality: An Empirical Case Study”, International Conference on Software Engineering (ICSE), 2008।
- James D. Herbsleb और Rebecca E. Grinter, “Splitting the Organization and Integrating the Code: Conway's Law Revisited”, International Conference on Software Engineering (ICSE), 1999।
- Marcelo Cataldo, James D. Herbsleb, और Kathleen M. Carley, “Socio-Technical Congruence: A Framework for Assessing the Impact of Technical and Work Dependencies on Software Development Productivity”, Empirical Software Engineering and Measurement (ESEM), 2008।
- Wikipedia, “Conway's law”। <https://en.wikipedia.org/wiki/Conway%27s_law>
