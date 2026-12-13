---
title: आर्किटेक्ट भी इम्प्लीमेंट करता है
slug: आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है
category: organizational
kind: pattern
summary: जो लोग architectural निर्णय लेते हैं वे production कोड भी लिखते हैं, ताकि उनके डिज़ाइन उस पर आधारित रहें जिसकी कोड को वास्तव में ज़रूरत है।
aliases:
  - आर्किटेक्ट भी लागू करता है
  - हाथों-हाथ आर्किटेक्ट
  - कोडिंग आर्किटेक्ट
  - Architect Also Implements
  - Hands-On Architect
  - Coding Architect
tags:
  - architecture
  - team-structure
  - feedback
  - organizational-patterns
related:
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - आर्किटेक्चर-फ़िटनेस-फ़ंक्शन
  - वॉकिंग-स्केलेटन
  - पेयर-प्रोग्रामिंग
  - रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया
  - एनेबलिंग-टीम
  - बिग-डिज़ाइन-अप-फ़्रंट
  - कॉनवे-का-नियम
---
# आर्किटेक्ट भी इम्प्लीमेंट करता है

## सारांश

Architect Also Implements कहता है कि जो भी एक सिस्टम के architecture को आकार देता है उसे इसके कोड का एक सार्थक हिस्सा भी लिखना चाहिए। टीम के साथ बनाने वाले architects जल्दी सीखते हैं कि उनके डिज़ाइन कहाँ मदद करते हैं और कहाँ चोट पहुँचाते हैं, और टीम आरेखों के बजाय काम करते कोड में देखकर architecture सीखती है। पैटर्न James Coplien और Neil Harrison के संगठनात्मक पैटर्नों के catalog से आता है।

## अन्य नाम

हाथों-हाथ आर्किटेक्ट (Hands-On Architect), कोडिंग आर्किटेक्ट (Coding Architect)। Martin Fowler का निबंध “Who Needs an Architect?” एक ऐसे architect के बीच एक संबंधित विरोधाभास का वर्णन करता है जो ऊपर से सभी महत्वपूर्ण निर्णय लेता है और एक जो developers के साथ निकटता से काम करता है और उन्हें बढ़ने में मदद करता है।

## उद्देश्य

architectural निर्णयों को कार्यान्वयन की वास्तविकताओं से जुड़ा रखें, architect को उनके विकल्पों के परिणामों पर तेज़ प्रतिक्रिया दें, और developers को सौंपे गए दस्तावेज़ों के बजाय सीधे सहयोग के ज़रिए architecture सीखने दें।

## समस्या

एक logistics कंपनी में तीन वरिष्ठ engineers का एक architecture समूह है। वे reference architectures बनाते हैं, डिज़ाइनों की समीक्षा करते हैं, और बारह delivery टीमों के लिए technology विकल्प अनुमोदित करते हैं। उनमें से किसी ने अठारह महीनों में कोड commit नहीं किया।

उनका नवीनतम मानक कहता है कि हर सर्विस को एक schema registry और एक outbox table के साथ एक साझा event library के ज़रिए domain events प्रकाशित करने चाहिए। आरेख पर यह साफ़ दिखता है। व्यवहार में, library का retry व्यवहार load में events दोहराता है, outbox migration एक व्यस्त table को मिनटों के लिए lock करता है, और schema registry client दो टीमों द्वारा उपयोग serverless functions पर cold starts में 200 milliseconds जोड़ता है। हर टीम इन समस्याओं को अलग से खोजती है और अलग तरह से उनके इर्द-गिर्द काम करती है। architects इसके बारे में महीनों बाद, एक design review में, शिकायतों के रूप में सुनते हैं जो मानक के प्रतिरोध जैसी लगती हैं।

architects की ओर से, टीमें अनुशासनहीन लगती हैं। टीमों की ओर से, architects संपर्क से बाहर लगते हैं। दोनों दृष्टिकोण आंशिक रूप से सही हैं, और मूल कारण संरचनात्मक है: निर्णय लेने वाले लोग कभी अपने निर्णयों के परिणाम महसूस नहीं करते, और उन्हें महसूस करने वाले लोगों के पास वापस जाने का कोई आसान channel नहीं। यह शास्त्रीय [ivory tower](https://en.wikipedia.org/wiki/Ivory_tower) विफलता है।

## संदर्भ और प्रभावी कारक

- **architectural निर्णय पलटने में महँगे हैं।** आप चाहते हैं कि उन्हें लेने वाले लोगों के पास सबसे अच्छी संभव जानकारी हो।
- **कोड वह जगह है जहाँ सत्य है।** प्रदर्शन, परीक्षण योग्यता, और एक abstraction का घर्षण केवल तब दिखते हैं जब कोई इसके साथ बनाता है।
- **architects की व्यापक ज़िम्मेदारियाँ हैं।** कोडिंग में बिताया समय cross-team संरेखण, हितधारक चर्चाओं, और दीर्घकालिक योजना पर न बिताया समय है।
- **महत्वपूर्ण पथों को विश्वसनीय लोग चाहिए।** बैठकों में खींचा जाने वाला एक architect तत्काल production काम के लिए एक जोखिम भरा स्वामी है।
- **विश्वसनीयता के बिना अधिकार नहीं टिकता।** टीमें किसी ऐसे व्यक्ति के मार्गदर्शन का कहीं अधिक आसानी से पालन करती हैं जो स्पष्ट रूप से उनके दैनिक काम को समझता है।
- **कौशल क्षय होते हैं।** कोडिंग बंद करने वाला एक वरिष्ठ engineer कुछ वर्षों में वर्तमान उपकरणों और मुहावरों से संपर्क खो देता है।

## समाधान

कार्यान्वयन को architect के काम का हिस्सा बनाएँ। architect एक delivery टीम के अंदर काम करता है (या टीमों में घूमता है) और production कोड लिखता है, विशेष रूप से वह कोड जो architecture को साकार करता है: एक नई सीमा के माध्यम से पहला टुकड़ा, साझा abstraction जिसे हर कोई उपयोग करेगा, सबसे कठिन integration। वे उस काम पर developers के साथ जोड़ी बनाते हैं और परिणाम के साथ जीने के लिए पर्याप्त समय तक शामिल रहते हैं।

Coplien और Harrison इस पैटर्न को एक साथी, *Architect Controls Product* के साथ जोड़ते हैं: एक व्यक्ति या एक छोटा समूह architecture को सुसंगत रखता है। Architect Also Implements उस नियंत्रण को ईमानदार रखता है। architect का अधिकार केवल अनुमोदन से नहीं, बनाने से आता है।

प्रतिभागी हैं:

- **Architect**: architectural निर्णय लेता या सुगम बनाता है और production कोड लिखता है, विशेष रूप से मूलभूत टुकड़े।
- **Developers**: architecture के ऊपर सुविधाएँ बनाते हैं, architect के साथ जोड़ी बनाते हैं, और समस्याओं को जल्दी वापस खिलाते हैं।
- **Architectural artifacts**: निर्णय records, fitness functions, और reference कार्यान्वयन जिन्हें architect कोड के रूप में या इसके साथ लिखता है।
- **प्रतिक्रिया loop**: डिज़ाइन उपयोग करने का architect का अपना अनुभव, साथ ही इसे उपयोग करने वाले developers के साथ सीधी बातचीत।

एक व्यावहारिक नियम जिसे कई टीमें अपनाती हैं: architect को एक release के महत्वपूर्ण पथ पर एक कार्य का स्वामी नहीं होना चाहिए, क्योंकि architecture काम उन्हें बाधित करेगा। इसके बजाय उन्हें ऐसी चीज़ें बनानी चाहिए जो महत्वपूर्ण लेकिन समय-सारणी-सहिष्णु हों, जैसे एक नई integration शैली का reference कार्यान्वयन, एक साझा library, या एक नए सिस्टम के लिए [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/)।

## संरचना

```mermaid
flowchart TD
    A[Architect] -->|proposes design| D[Architectural decision]
    A -->|writes first implementation| C[Reference code in the product]
    D --> C
    C -->|friction, defects, performance| A
    Dev[Developers] -->|pair on and extend| C
    Dev -->|feedback in daily work| A
    D --> R[Decision record and fitness functions]
```

architect का निर्णय जल्दी कोड बनता है, अक्सर वह कोड जिसे architect व्यक्तिगत रूप से developers के साथ लिखता है। वह कोड जो प्रकट करता है वह सीधे architect को वापस बहता है, जो इसके फैलने से पहले निर्णय समायोजित करता है। developers कोड और जोड़ी बनाने से डिज़ाइन सीखते हैं, और निर्णय दर्ज किया जाता है ताकि बाद के पाठक जानें कि यह क्यों मौजूद है।

## उदाहरण

मान लीजिए architect ने तय किया है कि एक order platform में हर command handler को idempotent होना चाहिए और एक transactional outbox के ज़रिए events प्रकाशित करने चाहिए। एक मानक दस्तावेज़ लिखने के बजाय, architect पहला handler और छोटा helper लागू करता है जो निर्णय का पालन आसान बनाता है। यह TypeScript कोड उस प्रकार का योगदान है जो पैटर्न उत्पन्न करता है।

```typescript
export interface Tx {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export interface DomainEvent {
  type: string;
  aggregateId: string;
  payload: Record<string, unknown>;
}

export interface CommandResult<R> {
  result: R;
  events: DomainEvent[];
}

// The architectural decision, made executable: idempotency plus outbox in one place.
export function defineCommandHandler<C extends { idempotencyKey: string }, R>(
  name: string,
  handle: (tx: Tx, command: C) => Promise<CommandResult<R>>,
) {
  return async (db: Database, command: C): Promise<R> =>
    db.transaction(async (tx) => {
      const prior = await tx.query<{ response: R }>(
        "SELECT response FROM processed_commands WHERE handler = $1 AND idempotency_key = $2",
        [name, command.idempotencyKey],
      );
      if (prior[0]) return prior[0].response;

      const { result, events } = await handle(tx, command);

      for (const event of events) {
        await tx.query(
          "INSERT INTO outbox (event_type, aggregate_id, payload) VALUES ($1, $2, $3)",
          [event.type, event.aggregateId, JSON.stringify(event.payload)],
        );
      }
      await tx.query(
        "INSERT INTO processed_commands (handler, idempotency_key, response) VALUES ($1, $2, $3)",
        [name, command.idempotencyKey, JSON.stringify(result)],
      );
      return result;
    });
}

// The first real handler, written by the architect while pairing with the team.
interface PlaceOrder {
  idempotencyKey: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export const placeOrder = defineCommandHandler<PlaceOrder, { orderId: string }>(
  "place-order",
  async (tx, cmd) => {
    if (cmd.lines.length === 0) throw new Error("An order needs at least one line");
    const totalCents = cmd.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const orderId = crypto.randomUUID();
    await tx.query(
      "INSERT INTO orders (id, customer_id, total_cents, status) VALUES ($1, $2, $3, 'placed')",
      [orderId, cmd.customerId, totalCents],
    );
    return {
      result: { orderId },
      events: [{ type: "OrderPlaced", aggregateId: orderId, payload: { customerId: cmd.customerId, totalCents } }],
    };
  },
);

// Usage from an HTTP route or message consumer:
// const { orderId } = await placeOrder(db, { idempotencyKey: req.headers["idempotency-key"], ...body });
```

इसे लिखने ने architect को तीन चीज़ें सिखाईं जो एक दस्तावेज़ छिपा देता। `processed_commands` table को एक retention नीति चाहिए वरना यह हमेशा बढ़ता है। response को JSON के रूप में संग्रहीत करने का मतलब है कि handlers को serializable मान लौटाने चाहिए, जो class instances लौटाने को बाहर करता है। और केवल idempotency जाँच एक ही key वाले दो समवर्ती अनुरोधों को नहीं रोकती: दोनों किसी के insert करने से पहले `SELECT` पास कर सकते हैं। `(handler, idempotency_key)` पर एक unique constraint दूसरे transaction को विफल और roll back कराता है, और caller संग्रहीत response में retry करता है। अंतिम डिज़ाइन ने किसी अन्य टीम के अपनाने से पहले तीनों को संबोधित किया।

## कब उपयोग करें

- आप ऐसे architectural निर्णय ले रहे हैं जो आकार देंगे कि कई developers वर्षों तक कैसे काम करते हैं, और आप चाहते हैं कि पहले उनका वास्तविक कोड के विरुद्ध परीक्षण हो।
- टीमें शिकायत कर रही हैं कि architectural मानक उनकी वास्तविकता में फ़िट नहीं होते, या चुपचाप उनके इर्द-गिर्द काम कर रही हैं।
- एक नई architectural शैली, platform, या integration दृष्टिकोण प्रस्तुत किया जा रहा है और किसी को पहला वास्तविक उदाहरण बनाना है।
- संगठन इतना छोटा है (एक से कई टीमें) कि architect यथार्थवादी रूप से अपना एक तिहाई या अधिक समय कोडिंग में बिता सके।
- आप review gates के बजाय जोड़ी बनाने के ज़रिए developers में architectural कौशल बढ़ाना चाहते हैं।

## कब उपयोग न करें

- architect भूमिका मुख्य रूप से उद्यम-व्यापी portfolio, vendor, या अनुपालन निर्णयों के बारे में है जो किसी एक codebase पर map नहीं होते। एक टीम पर कोडिंग उन्हें प्रतिनिधि प्रतिक्रिया नहीं देगी।
- architect महत्वपूर्ण-पथ वितरण काम का स्वामी बन जाएगा जबकि cross-team बैठकों में भी खींचा जाएगा, जो उन्हें दोनों के लिए एक अड़चन बनाता है।
- संगठन “architect” label को एक शुद्ध सुविधा भूमिका के लिए उपयोग करता है और उसके पास एक मज़बूत, भरोसेमंद engineering स्टाफ़ है जो पहले से डिज़ाइन निर्णयों का स्वामी है। वहाँ कार्यान्वयन कर्तव्य जोड़ना थोड़ा जोड़ता है।
- आप तीव्र वितरण दबाव में हैं और architect का कोडिंग समय पूरी तरह overtime से आएगा। वह थकान का रास्ता है, बेहतर डिज़ाइन का नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डिज़ाइन फैलने से पहले वास्तविक कोड के विरुद्ध सत्यापित होते हैं | cross-team समन्वय और दीर्घकालिक योजना के लिए कम समय |
| architects वर्तमान तकनीकी कौशल और विश्वसनीयता रखते हैं | महत्वपूर्ण-पथ काम दिए जाने पर architects एक वितरण अड़चन बन सकते हैं |
| developers पढ़कर नहीं, जोड़ी बनाकर architecture सीखते हैं | architect के अपनी टीम के codebase और दृष्टिकोण का पक्ष लेने का जोखिम |
| ख़राब निर्णयों पर प्रतिक्रिया महीनों में नहीं, दिनों में आती है | स्टाफ़ करना कठिन: डिज़ाइन और कोडिंग दोनों में मज़बूत लोग चाहिए |
| architectural निर्णय काम करते, पुन: प्रयोज्य कोड के रूप में आते हैं | architects “बस कोडिंग” में भटक सकते हैं और architecture भूमिका की उपेक्षा कर सकते हैं |

केंद्रीय तनाव विस्तार और गहराई के बीच है। एक architect जो कभी कोड नहीं करता उसके पास सबसे चौड़ा दृश्य और सबसे कमज़ोर प्रतिक्रिया है; एक architect जो केवल कोड करता है उसके पास गहरी प्रतिक्रिया है और ऊपर देखने का कोई समय नहीं। पैटर्न एक जानबूझकर विभाजन माँगता है, और विभाजन को दोनों दिशाओं में संरक्षित करना होगा: architects को पूरी तरह बैठकों में नहीं खींचा जाना चाहिए, और उन्हें पूरी तरह कोड में पीछे नहीं हटना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सही कोड चुनें।** मूलभूत टुकड़े, reference कार्यान्वयन, और proofs of concept जो production कोड बनते हैं आदर्श हैं। कठोर समय-सीमाओं वाला सुविधा काम नहीं।
- **जोड़ी बनाएँ, सौंपें नहीं।** मुद्दा साझा समझ है। अगर architect अकेले नींव लिखता है और इसे दीवार पर फेंक देता है, तो आप आधा मूल्य खो देते हैं।
- **टीमों में घूमें।** एक बहु-टीम संगठन में, एक architect जो हर टीम में कुछ महीने अंतर्निहित बिताता है एक अकेली टीम में रहने वाले से व्यापक प्रतिक्रिया पाता है।
- **निर्णयों को कोड artifacts में बदलें।** निर्णयों को एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) के रूप में दर्ज करें, फिर महत्वपूर्ण वालों को एक [आर्किटेक्चर फ़िटनेस फ़ंक्शन](../आर्किटेक्चर-फ़िटनेस-फ़ंक्शन/) के रूप में encode करें ताकि वे architect के देखे बिना लागू हों।
- **Conway's law का ध्यान रखें।** संगठन में architect की स्थिति उनके द्वारा उत्पन्न architecture को आकार देती है, जैसा [कॉनवे का नियम](../कॉनवे-का-नियम/) भविष्यवाणी करता है। उन्हें टीमों में अंतर्निहित करना संचार संरचना, और इसलिए डिज़ाइन, को कम ऊपर-से-नीचे बनाता है।
- **दूसरी ओर के anti-pattern पर नज़र रखें।** एक architect जो सब कुछ पहले डिज़ाइन करता है और फिर अकेले इसे कोड करता है वह अतिरिक्त चरणों के साथ [बिग डिज़ाइन अप फ़्रंट](../बिग-डिज़ाइन-अप-फ़्रंट/) का अभ्यास कर रहा है।

## ज्ञात उपयोग

- कॉप्लिएन और हैरिसन software संगठनों के अपने अध्ययनों से पैटर्न की रिपोर्ट करते हैं, जिसमें अपनी pattern language बनाते समय देखी अत्यधिक उत्पादक टीमें शामिल हैं।
- कई संगठन जो एक staff या principal engineer track (एक अलग architect job family के बजाय) उपयोग करते हैं उन engineers से कोड लिखते रहने की अपेक्षा करते हैं, जो एक अन्य नाम के तहत यह पैटर्न है।
- ओपन सोर्स projects नियमित रूप से इस तरह काम करते हैं: एक project की architecture निर्धारित करने वाले maintainers आमतौर पर इसके सबसे सक्रिय committers होते हैं।

## संबंधित पैटर्न

- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): उन निर्णयों के पीछे का तर्क पकड़ता है जिन्हें architect ने कोड में सत्यापित किया।
- [आर्किटेक्चर फ़िटनेस फ़ंक्शन](../आर्किटेक्चर-फ़िटनेस-फ़ंक्शन/): निर्णयों के प्रवर्तन को स्वचालित करता है ताकि architect को उनकी निगरानी न करनी पड़े।
- [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/): एक नए सिस्टम पर एक architect के लिए एक आदर्श पहला कोडिंग कार्य।
- [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/): architectural समझ स्थानांतरित करने का मुख्य वाहन।
- [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/): architect के पहला संस्करण बनाने से पहले व्यापक इनपुट इकट्ठा करने का एक तरीका।
- [एनेबलिंग टीम](../एनेबलिंग-टीम/): एक टीम आकार जिसमें architecture विशेषज्ञ अन्य टीमों के साथ काम करके उनकी मदद करते हैं।
- [बिग डिज़ाइन अप फ़्रंट](../बिग-डिज़ाइन-अप-फ़्रंट/): वह दृष्टिकोण जिसे यह पैटर्न संतुलित करता है।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): समझाता है कि architect कहाँ बैठता है यह सिस्टम को क्यों आकार देता है।

## संदर्भ और आगे पढ़ने के लिए

- James O. Coplien और Neil B. Harrison, *Organizational Patterns of Agile Software Development*, Pearson Prentice Hall, 2004। “Architect Also Implements” और “Architect Controls Product” का स्रोत।
- James O. Coplien, “A Generative Development-Process Pattern Language”, *Pattern Languages of Program Design* में, James O. Coplien और Douglas C. Schmidt द्वारा संपादित, Addison-Wesley, 1995। इन संगठनात्मक पैटर्नों का एक पहले का रूप।
- Martin Fowler, “Who Needs an Architect?”, *IEEE Software*, 2003। <https://martinfowler.com/ieeeSoftware/whoNeedsArchitect.pdf>
- Gregor Hohpe, *The Software Architect Elevator*, O'Reilly, 2020। boardroom और कोड के बीच चलने वाले architects पर।
- Joel Spolsky, “Don't Let Architecture Astronauts Scare You”, Joel on Software, 2001। <https://www.joelonsoftware.com/2001/04/21/dont-let-architecture-astronauts-scare-you/>
- Andrew Harmel-Law, “Scaling the Practice of Architecture, Conversationally”, martinfowler.com, 2021। <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
- Ward Cunningham और योगदानकर्ता, “Architect Also Implements”, WikiWikiWeb। <https://wiki.c2.com/?ArchitectAlsoImplements>
- Wikipedia, “Organizational patterns”। <https://en.wikipedia.org/wiki/Organizational_patterns>
