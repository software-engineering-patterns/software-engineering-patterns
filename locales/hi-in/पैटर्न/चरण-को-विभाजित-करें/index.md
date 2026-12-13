---
title: चरण को विभाजित करें
slug: चरण-को-विभाजित-करें
category: refactorings
kind: refactoring
summary: क्रम में दो अलग काम करने वाले कोड को एक स्पष्ट मध्यवर्ती data संरचना से जुड़े दो चरणों में विभाजित करें, ताकि हर चरण को अपने आप समझा और बदला जा सके।
aliases:
  - चरण विभाजित करें
  - चरण विभाजन
  - Split Phase
tags:
  - refactoring
  - decomposition
  - separation-of-concerns
  - functions
related:
  - फ़ंक्शन-निकालें
  - फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ
  - लूप-विभाजित-करें
  - डाइवर्जेंट-चेंज
  - लंबा-फ़ंक्शन
  - सरोकारों-का-पृथक्करण
  - पाइप-और-फ़िल्टर
  - फ़ंक्शन-को-कमांड-से-बदलें
---
# चरण को विभाजित करें

## सारांश

Split Phase कोड का एक टुकड़ा लेता है जो एक के बाद एक दो अलग चिंताओं से निपटता है, जैसे input को parse करना और फिर उसके साथ गणना करना, और उन्हें दो अनुक्रमिक चरणों में अलग करता है। पहला चरण एक मध्यवर्ती data संरचना उत्पन्न करता है; दूसरा चरण केवल उस संरचना का उपभोग करता है। हर चरण को तब दूसरे के बारे में सोचे बिना पढ़ा, परीक्षण किया, और बदला जा सकता है। Martin Fowler ने इसे *Refactoring* के दूसरे संस्करण में catalog में जोड़ा, और यह उस तरीके का refactoring समकक्ष है जिससे एक [compiler](https://en.wikipedia.org/wiki/Compiler) बनाया जाता है।

## प्रेरणा

जब कोड का एक टुकड़ा दो विषयों को मिलाता है, तो किसी भी विषय में हर बदलाव के लिए आपको दोनों को समझना पड़ता है। Fowler का पसंदीदा संकेत वह कोड है जो पहले अपने inputs को एक उपयोगी आकार में ढालता है और फिर वास्तविक काम करता है। एक अनुरोध parse करना और एक order की कीमत तय करना। एक CSV file पढ़ना और उसका सारांश बनाना। एक configuration लोड करना और उसे लागू करना। दोनों आधों के बदलने के अलग कारण हैं: input format तब बदलता है जब एक साझेदार अपना API update करता है, business तर्क तब बदलता है जब pricing टीम अपने नियम update करती है। वह संयोजन function स्तर पर [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) smell है।

सबसे साफ़ सुधार एक कठोर सीमा है। चरण एक गंदे, बाहरी-दुनिया के input को एक साफ़, typed, validated मध्यवर्ती संरचना में बदलता है। चरण दो केवल उस संरचना के साथ काम करता है और कुछ नहीं जानता कि यह कहाँ से आई। compilers हमेशा इसी तरह बनाए गए हैं: [lexical analysis](https://en.wikipedia.org/wiki/Lexical_analysis) text को tokens में बदलता है, parsing tokens को एक [abstract syntax tree](https://en.wikipedia.org/wiki/Abstract_syntax_tree) में बदलता है, और बाद के चरण tree से optimize करते हैं और कोड उत्पन्न करते हैं। हर चरण एक अकेले काम और एक अच्छी तरह परिभाषित input और output वाला एक छोटा program है।

लाभ उठाने के लिए आपको compiler-आकार की समस्या की ज़रूरत नहीं है। तीन लाभ छोटे functions में भी दिखते हैं:

- **हर चरण अपने आप परीक्षण योग्य है।** गणना का सादे objects के साथ परीक्षण किया जा सकता है, JSON strings या HTTP अनुरोध बनाए बिना। parser का business नियमों को जाने बिना परीक्षण किया जा सकता है।
- **चरण बदलने योग्य हो जाते हैं।** एक बार pricing एक मध्यवर्ती संरचना लेती है, एक दूसरे input path (एक CSV batch import, एक queue से एक message) को केवल एक नए पहले चरण की ज़रूरत है।
- **मध्यवर्ती संरचना अनुबंध को प्रलेखित करती है।** इसका type ठीक वही कहता है जिसकी दूसरे चरण को ज़रूरत है, जो अक्सर कच्चे input से कम होता है और हमेशा साफ़।

यह [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का बड़ा भाई-बहन है। Extract Function एक टुकड़े को नाम देता है; Split Phase एक पूरे function को एक सीवन के साथ अलग करता है, और मध्यवर्ती data संरचना वह है जो अलगाव को वास्तविक बनाती है। इसके बिना आपके पास दो functions होंगे जो अभी भी उनके बीच वही कच्चा input पास करते हैं, दूसरा चुपचाप उन विवरणों पर निर्भर करता जिन्हें पहले को छिपाना था। यह [लूप विभाजित करें](../लूप-विभाजित-करें/) से भी अलग है, जो एक के बाद एक चलने वाले दो चरणों के बजाय एक loop साझा करने वाली दो गतिविधियों को अलग करता है।

## प्रक्रिया

ये *Refactoring* के दूसरे संस्करण का पालन करते हैं। हर कदम के बाद परीक्षण चलाएँ।

1. **दूसरे-चरण कोड को अपने function में निकालें** [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) के साथ। पहले यह जो भी parameters इसे चाहिए लेता है, कच्चे inputs सहित।
2. **एक मध्यवर्ती data संरचना प्रस्तुत करें** और इसे निकाले गए function में एक अतिरिक्त argument के रूप में जोड़ें। यह ख़ाली शुरू होती है।
3. **दूसरे-चरण function के हर parameter की जाँच करें।** अगर एक parameter कुछ ऐसा है जिसकी पहला चरण गणना करता है या व्युत्पन्न करता है, तो इसे मध्यवर्ती संरचना में ले जाएँ और दूसरे चरण को इसे वहाँ से पढ़वाएँ। parameter हटाएँ। तब तक दोहराएँ जब तक दूसरा चरण केवल मध्यवर्ती संरचना (और इसकी अपनी कोई वास्तविक निर्भरताएँ, जैसे एक दर table) न ले।
4. **दूसरे-चरण कोड पर नज़र रखें जो अभी भी कच्चे input में पहुँचता है।** हर ऐसा उपयोग दूसरे चरण में छिपा पहले-चरण काम का एक टुकड़ा है। गणना को पहले चरण में ले जाएँ और परिणाम को मध्यवर्ती संरचना के ज़रिए पास करें।
5. **पहले-चरण कोड को अपने function में निकालें** जो मध्यवर्ती संरचना return करता है।

एक बड़े विभाजन में, पहला चरण अपना एक object बन सकता है ([फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/) का उपयोग करके) जब इसे कई helper functions और साझा स्थिति की ज़रूरत हो।

## उदाहरण

एक logistics सर्विस एक HTTP endpoint उजागर करती है जो parcels के एक set को ship करने की कीमत बताता है। handler body कई अलग clients से JSON के रूप में आती है, जिनमें से कुछ वज़न strings के रूप में भेजते हैं।

```typescript
type Zone = "domestic" | "eu" | "world";

interface RateCard {
  baseCents: Record<Zone, number>;
  perKgCents: Record<Zone, number>;
  remoteSurchargeCents: number;
}

const EU_COUNTRIES = new Set(["AT", "BE", "DE", "DK", "ES", "FI", "FR", "IE", "IT", "NL", "PL", "PT", "SE"]);
const REMOTE_ZIP_PREFIXES = ["995", "996", "967", "968"]; // Alaska and Hawaii

export function quoteShipment(body: unknown, rates: RateCard): { zone: Zone; totalCents: number } {
  if (typeof body !== "object" || body === null) throw new Error("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  const country = String(raw.destinationCountry ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw new Error(`Invalid destinationCountry: ${String(raw.destinationCountry)}`);

  const parcels = Array.isArray(raw.parcels) ? raw.parcels : [];
  if (parcels.length === 0) throw new Error("At least one parcel is required");

  let totalGrams = 0;
  for (const parcel of parcels) {
    const grams = Number((parcel as { weightGrams?: unknown }).weightGrams);
    if (!Number.isFinite(grams) || grams <= 0) throw new Error("Each parcel needs a positive weightGrams");
    totalGrams += grams;
  }

  const zone: Zone = country === "US" ? "domestic" : EU_COUNTRIES.has(country) ? "eu" : "world";
  let totalCents = rates.baseCents[zone] + Math.ceil(totalGrams / 1000) * rates.perKgCents[zone];

  const postcode = String(raw.postcode ?? "").trim();
  if (zone === "domestic" && REMOTE_ZIP_PREFIXES.some((p) => postcode.startsWith(p))) {
    totalCents += rates.remoteSurchargeCents;
  }
  return { zone, totalCents };
}
```

दो चीज़ें चल रही हैं: एक अविश्वसनीय अनुरोध को decode करना, और pricing नियम लागू करना। postcode पर ध्यान दें: नीचे के पास pricing तर्क `raw.postcode` को सीधे पढ़ता है, इसलिए pricing अभी भी अनुरोध format पर निर्भर करती है। अब business एक रात का batch job चाहता है जो एक CSV file से shipments की कीमत बताए। इस function का पुन: उपयोग करने का मतलब CSV पंक्तियों को नक़ली JSON bodies के रूप में सजाना होगा।

**चरण 1: दूसरे चरण को निकालें।** pricing कोड को `priceShipment` में खींचें। अभी के लिए यह उन कच्चे मानों को लेता है जिनका इसने उपयोग किया।

**चरण 2 और 3: मध्यवर्ती संरचना प्रस्तुत करें और parameters को इसमें ले जाएँ।** परिभाषित करें कि pricing को वास्तव में क्या चाहिए: एक देश, एक postcode, और एक कुल वज़न। देश, वज़न, और postcode एक-एक करके संरचना में जाते हैं, हर चाल के बाद परीक्षण चलाए जाते हैं।

```typescript
export interface ShipmentRequest {
  readonly destinationCountry: string; // ISO 3166-1 alpha-2, uppercase
  readonly postcode: string;
  readonly totalWeightGrams: number;
}
```

**चरण 4: पिछड़े हुओं को पकड़ें।** postcode lookup `raw` से पढ़ रहा था। इसे trim करना और default देना decoding काम है, इसलिए वह भाग पहले चरण में चला जाता है। pricing में जो बचता है वह दूरस्थ क्षेत्रों के बारे में business नियम है।

**चरण 5: पहले चरण को निकालें।** handler में जो बचा है वह `parseShipmentRequest` बन जाता है, जो मध्यवर्ती संरचना return करता है।

```typescript
// Phase 1: decode untrusted input into a validated ShipmentRequest.
export function parseShipmentRequest(body: unknown): ShipmentRequest {
  if (typeof body !== "object" || body === null) throw new Error("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  const destinationCountry = String(raw.destinationCountry ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(destinationCountry)) {
    throw new Error(`Invalid destinationCountry: ${String(raw.destinationCountry)}`);
  }

  const parcels = Array.isArray(raw.parcels) ? raw.parcels : [];
  if (parcels.length === 0) throw new Error("At least one parcel is required");

  const weights = parcels.map((parcel) => Number((parcel as { weightGrams?: unknown }).weightGrams));
  if (weights.some((g) => !Number.isFinite(g) || g <= 0)) throw new Error("Each parcel needs a positive weightGrams");

  return {
    destinationCountry,
    postcode: String(raw.postcode ?? "").trim(),
    totalWeightGrams: weights.reduce((sum, g) => sum + g, 0),
  };
}

// Phase 2: apply pricing rules to a clean request. No knowledge of JSON or HTTP.
export function priceShipment(request: ShipmentRequest, rates: RateCard): { zone: Zone; totalCents: number } {
  const zone = zoneFor(request.destinationCountry);
  const billableKg = Math.ceil(request.totalWeightGrams / 1000);
  const remote = zone === "domestic" && REMOTE_ZIP_PREFIXES.some((p) => request.postcode.startsWith(p));

  const totalCents =
    rates.baseCents[zone] + billableKg * rates.perKgCents[zone] + (remote ? rates.remoteSurchargeCents : 0);
  return { zone, totalCents };
}

function zoneFor(country: string): Zone {
  if (country === "US") return "domestic";
  return EU_COUNTRIES.has(country) ? "eu" : "world";
}

export function quoteShipment(body: unknown, rates: RateCard): { zone: Zone; totalCents: number } {
  return priceShipment(parseShipmentRequest(body), rates);
}
```

HTTP handler का व्यवहार अपरिवर्तित है। नए batch job को केवल अपने एक पहले चरण की ज़रूरत है:

```typescript
// Phase 1 for a different input format: one CSV row per shipment.
function parseCsvRow(line: string): ShipmentRequest {
  const [country = "", postcode = "", grams = ""] = line.split(",").map((s) => s.trim());
  const totalWeightGrams = Number(grams);
  if (!Number.isFinite(totalWeightGrams) || totalWeightGrams <= 0) throw new Error(`Bad weight in row: ${line}`);
  return { destinationCountry: country.toUpperCase(), postcode, totalWeightGrams };
}

declare const csvText: string;
declare const currentRates: RateCard;

const quotes = csvText
  .split("\n")
  .filter((line) => line.trim() !== "")
  .map((line) => priceShipment(parseCsvRow(line), currentRates));
```

और pricing नियमों का सादे objects के साथ परीक्षण किया जा सकता है: `priceShipment({ destinationCountry: "US", postcode: "99501", totalWeightGrams: 2_300 }, rates)` एक अनुरोध body बनाए बिना Alaska अधिभार की जाँच करता है।

## कब उपयोग करें

- **जब एक फ़ंक्शन पहले अपना इनपुट तैयार या डिकोड करता है, फिर उसके साथ गणना करता है।** पार्स करना फिर कीमत तय करना, लोड करना फिर मान्य करना, पढ़ना फिर सारांश बनाना।
- **जब दोनों आधे अलग कारणों से बदलते हैं।** एक ही फ़ंक्शन में फ़ॉर्मेट बदलाव और नियम बदलाव आना [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) स्मेल है।
- **जब आपको एक दूसरे इनपुट स्रोत या आउटपुट लक्ष्य की ज़रूरत हो।** एक विभाजन आपको मौजूदा के बगल में एक सीएसवी पार्सर, एक क्यू उपभोक्ता, या एक अलग रेंडरर जोड़ने देता है, दूसरे चरण को साझा करते हुए।
- **जब आप कच्चा इनपुट बनाए बिना व्यावसायिक नियमों का परीक्षण करना चाहते हैं।** मध्यवर्ती संरचना परीक्षण डेटा को छोटा और पठनीय बनाती है।
- **जब एक [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) का एक स्पष्ट “पहले हम यह करते हैं, फिर वह करते हैं” आकार है।** हर एक के अंदर छोटे टुकड़े निकालने से पहले चरणों को विभाजित करें।
- **जब गणना को प्रस्तुति से अलग कर रहे हों।** एक परिणाम मॉडल की गणना करें, फिर इसे एक दूसरे चरण में टेक्स्ट, एचटीएमएल, या पीडीएफ़ के रूप में रेंडर करें।

## कब उपयोग न करें

- **जब “चरण” कसकर गुँथे हुए हैं।** अगर गणना के हर कदम को कच्चे input के एक अलग टुकड़े की ज़रूरत है एक तरीके से जिसकी पूर्व-गणना नहीं की जा सकती, तो एक मध्यवर्ती संरचना को मजबूर करना किसी अन्य नाम के तहत कच्चे input की एक प्रति उत्पन्न करता है। पहले एक अलग सीवन खोजें, या यह देखने के लिए [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/) का उपयोग करें कि क्या कोड को पुनः समूहित किया जा सकता है।
- **जब एक छोटे function के लिए मध्यवर्ती संरचना विशाल और क्षणिक होगी।** एक दस-पंक्ति function जो दो fields पढ़ता है और उन्हें गुणा करता है उसे दो चरणों और एक नए type की ज़रूरत नहीं है।
- **जब memory या streaming मायने रखती है।** दूसरा चरण शुरू होने से पहले पूर्ण मध्यवर्ती संरचना को साकार करना बहुत बड़े inputs के लिए ग़लत हो सकता है। इसके बजाय records को दोनों चरणों से एक-एक करके stream करें, या एक [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) design का उपयोग करें।
- **जब input पहले से साफ़ और typed आता है।** अगर एक framework ने आपके लिए अनुरोध को validate और type किया है, तो पहला चरण पहले से मौजूद हो सकता है; फिर से विभाजित करना बिना लाभ के एक परत जोड़ता है।
- **जब आप निश्चित नहीं हैं कि सीवन कहाँ है।** एक ग़लत विभाजन एक मध्यवर्ती संरचना बनाता है जिस पर दोनों चरण लड़ते हैं। पहले छोटे functions निकालें, और सीवन को ख़ुद प्रकट होने दें।

## संबंधित पैटर्न

- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): निर्माण खंड; Split Phase एक मध्यवर्ती data संरचना से जुड़ी निकासियों की एक समन्वित श्रृंखला है।
- [फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ](../फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ/): एक नई संरचना उत्पन्न करने वाला एक transform अक्सर पहला चरण बन जाता है।
- [लूप विभाजित करें](../लूप-विभाजित-करें/): एक loop साझा करने वाली दो गतिविधियों को अलग करता है, जहाँ Split Phase क्रम में दो चरणों को अलग करता है।
- [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/): असंबंधित कारणों से बदलने वाली एक इकाई की smell, जिसका Split Phase इलाज करता है।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): अलग होने की प्रतीक्षा में दो चरणों का एक बार-बार मेज़बान।
- [सरोकारों का पृथक्करण](../सरोकारों-का-पृथक्करण/): वह सिद्धांत जिसे refactoring function पैमाने पर लागू करती है।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): कई चरणों को जोड़ने का architectural pattern; Split Phase वह refactoring है जो आपको एक से दो तक ले जाती है।
- [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/): एक जटिल पहले चरण को अपने helpers और स्थिति वाले एक object में बदलता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Split Phase प्रस्तुत करता है, order pricing और एक command-line program के उदाहरणों के साथ। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Split Phase”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/splitPhase.html>
- Alfred V. Aho, Monica S. Lam, Ravi Sethi, और Jeffrey D. Ullman, *Compilers: Principles, Techniques, and Tools*, दूसरा संस्करण, Addison-Wesley, 2006। मध्यवर्ती प्रतिनिधित्वों के साथ चरणों के रूप में व्यवस्थित एक program का क्लासिक विवरण।
- Edsger W. Dijkstra, “On the role of scientific thought”, EWD 447, 1974। वह निबंध जिसने “separation of concerns” वाक्यांश प्रस्तुत किया। <https://www.cs.utexas.edu/~EWD/transcriptions/EWD04xx/EWD447.html>
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। Pipes and Filters pattern, बहु-चरण सामान्यीकरण।
- Alexis King, “Parse, don't validate”, 2019। पहले चरण में अविश्वसनीय input को सटीक types में बदलने का एक तर्क। <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia, “Compiler”। <https://en.wikipedia.org/wiki/Compiler>
