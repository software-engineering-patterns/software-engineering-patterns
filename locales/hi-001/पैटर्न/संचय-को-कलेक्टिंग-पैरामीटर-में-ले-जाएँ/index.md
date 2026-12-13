---
title: संचय को कलेक्टिंग पैरामीटर में ले जाएँ
slug: संचय-को-कलेक्टिंग-पैरामीटर-में-ले-जाएँ
category: refactorings
kind: refactoring
summary: जब एक लंबा method एक local variable में एक परिणाम बनाता है, तो उस accumulator को छोटे निकाले गए methods में एक parameter के रूप में पास करें, ताकि हर एक अपना भाग एक ही collection में जोड़े।
aliases:
  - संचय को कलेक्टिंग पैरामीटर में ले जाएँ
  - कलेक्टिंग पैरामीटर
  - Move Accumulation to Collecting Parameter
  - Collecting Parameter
tags:
  - refactoring
  - functions
  - decomposition
  - composite
related:
  - फ़ंक्शन-निकालें
  - लंबा-फ़ंक्शन
  - कंपोज़िट
  - विज़िटर
  - बिल्डर
  - लूप-को-पाइपलाइन-से-बदलें
  - प्योर-फ़ंक्शन
  - लूप-विभाजित-करें
---
# संचय को कलेक्टिंग पैरामीटर में ले जाएँ

## सारांश

Move Accumulation to Collecting Parameter एक लंबे method को तोड़ता है जो एक परिणाम (errors की एक सूची, एक report की पंक्तियाँ, markup की एक string) संचित करता है, इसके टुकड़ों को छोटे methods में निकालकर और accumulator को उनमें से हर एक को एक parameter के रूप में पास करके। हर निकाला गया method अपना योगदान उसी object में जोड़ता है, जिसे collecting parameter कहा जाता है, एक आंशिक परिणाम return करने के बजाय जिसे caller को मिलाना होगा। Joshua Kerievsky ने *Refactoring to Patterns* (2004) में इस refactoring का वर्णन किया; अंतर्निहित pattern, Collecting Parameter, Kent Beck की *Smalltalk Best Practice Patterns* (1997) से आता है।

## प्रेरणा

[फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) एक [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) को छोटा करने का सामान्य तरीका है, और इसकी डिफ़ॉल्ट सलाह arguments को mutate करने के बजाय मान return करने की है। वह सलाह उन गणनाओं के लिए अच्छी तरह काम करती है जो एक अकेला मान उत्पन्न करती हैं। यह तब अजीब हो जाती है जब मूल method का काम संचित करना है: यह एक ख़ाली सूची या buffer से शुरू होता है, और दर्जनों पंक्तियाँ हर एक इसमें कुछ धकेलती हैं, अक्सर सशर्त रूप से, अक्सर loops में, कभी-कभी एक tree पर recursive walks में।

अगर आप उन टुकड़ों को उनके परिणाम return करने के लिए निकालते हैं, तो आपको दो आकारों में से एक मिलता है:

- **हर निकाला गया method अपना collection return करता है,** और caller उन्हें जोड़ता है। तीन सपाट खंडों के लिए यह ठीक है। एक गहरे tree पर एक recursive walk में यह हर node पर एक मध्यवर्ती array बनाता और copy करता है, और मिलाने वाला कोड तर्क से ध्यान भटकाता है।
- **हर method कई चीज़ें return करता है** (कुछ पंक्तियाँ और एक गिनती, कुछ errors और एक flag), जो Extract Function की प्रक्रिया से चेतावनी संकेत है कि टुकड़ा अपने आसपास से उलझा है।

एक collecting parameter दोनों को हल करता है। caller एक accumulator बनाता है और इसे नीचे सौंपता है। हर method वह जोड़ता है जिसके बारे में यह जानता है और कुछ return नहीं करता (या chaining के लिए accumulator return करता है)। शीर्ष-स्तरीय method नामित कदमों की एक छोटी सूची बन जाता है, जैसा Beck के Composed Method pattern में, और एक [कंपोज़िट](../कंपोज़िट/) संरचना पर recursion स्वाभाविक हो जाता है: हर node स्वयं को collector में लिखता है और इसे अपने बच्चों को पास करता है।

Beck के मूल उदाहरणों ने helper methods के एक set में objects को एक collection में इकट्ठा किया। *Refactoring to Patterns* में Kerievsky का उदाहरण tag nodes के एक tree से एक XML string बनाता है, एक `StringBuffer` में इकट्ठा करते हुए। यह विचार Fowler के [Notification](https://martinfowler.com/eaaDev/Notification.html) pattern में भी दिखता है, जहाँ validation कोड पहले वाले पर throw करने के बजाय errors को एक notification object में इकट्ठा करता है।

लागत यह है कि निकाले गए methods का अब अपने argument पर एक [side effect](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) है। यह एक वास्तविक लागत है: ऐसे methods [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) से कम पुन: उपयोग योग्य हैं, उनका क्रम मायने रखता है, और एक पाठक को जानना होगा कि एक parameter एक output है। दायरे को तंग रखें, ताकि परिवर्तन एक operation तक स्थानीय हो, और व्यापार आमतौर पर इसके लायक है।

## प्रक्रिया

1. **संचय method की पहचान करें** और इसका accumulator: वह local variable जो ख़ाली शुरू होता है और पूरे method में परिणाम प्राप्त करता है। सुनिश्चित करें कि परीक्षण पूरे output को कवर करते हैं।
2. **collector type चुनें।** एक array, एक string builder, या एक छोटी समर्पित class। एक समर्पित class (जैसे `ValidationErrors` या `SlipWriter`) तब सार्थक है जब जोड़ने में formatting, indentation, या गिनती शामिल हो, क्योंकि यह उस तर्क को एक घर देती है।
3. **एक टुकड़ा चुनें जो accumulator में योगदान देता है** और इसे एक method में निकालें जो accumulator को एक parameter के रूप में लेता है और उसमें जोड़ता है। `void` return करें, या accumulator return करें अगर chaining बेहतर पढ़ती है।
4. **टुकड़े को एक call से बदलें** जो accumulator पास करती है। परीक्षण चलाएँ।
5. **दोहराएँ** हर अन्य टुकड़े के लिए जब तक मूल method collector पर calls का एक क्रम न हो।
6. **एक recursive संरचना के लिए,** collecting method को node type पर ले जाएँ, ताकि हर node अपना योगदान जोड़े और फिर उसी collector के साथ अपने बच्चों को call करे।
7. **collector को operation तक स्थानीय रखें।** इसे शीर्ष-स्तरीय method में बनाएँ और इसकी अंतिम सामग्री return करें। इसे एक field में संग्रहीत न करें या calls के पार साझा न करें।

## उदाहरण

एक warehouse packing slips प्रिंट करता है। orders में items और bundles होते हैं, और bundles में अन्य items और bundles हो सकते हैं (mugs का एक set रखने वाला एक gift box)। slip सब कुछ indentation के साथ सूचीबद्ध करती है, उन items को चिह्नित करती है जो backorder पर हैं, और उठाने के लिए भौतिक टुकड़ों की एक गिनती के साथ समाप्त होती है।

```typescript
type SlipEntry =
  | { kind: "item"; sku: string; name: string; quantity: number; backordered: boolean }
  | { kind: "bundle"; name: string; quantity: number; contents: SlipEntry[] };

interface PackingOrder {
  id: string;
  shipTo: string;
  entries: SlipEntry[];
}

export function packingSlip(order: PackingOrder): string {
  let out = `PACKING SLIP ${order.id}\nShip to: ${order.shipTo}\n\n`;
  let pieces = 0;
  let backorders = 0;

  for (const entry of order.entries) {
    if (entry.kind === "item") {
      out += `${entry.quantity} x ${entry.sku} ${entry.name}${entry.backordered ? " [BACKORDER]" : ""}\n`;
      if (entry.backordered) backorders++;
      else pieces += entry.quantity;
    } else {
      out += `${entry.quantity} x ${entry.name} (bundle)\n`;
      for (const child of entry.contents) {
        if (child.kind === "item") {
          const qty = child.quantity * entry.quantity;
          out += `    ${qty} x ${child.sku} ${child.name}${child.backordered ? " [BACKORDER]" : ""}\n`;
          if (child.backordered) backorders++;
          else pieces += qty;
        } else {
          out += `    (nested bundle ${child.name} not expanded)\n`;
        }
      }
    }
  }

  out += `\nPieces to pick: ${pieces}\n`;
  if (backorders > 0) out += `Backordered lines: ${backorders}\n`;
  return out;
}
```

method एक साथ तीन चीज़ें संचित करता है (text, एक टुकड़ा गिनती, एक backorder गिनती), उन दो स्तरों के लिए item-formatting तर्क को दोहराता है जिनके बारे में यह जानता है, और गहरे nesting को छोड़ देता है क्योंकि हाथ से एक तीसरा स्तर लिखना बहुत अधिक था। एक मान return करने के लिए item तर्क को निकालने के लिए एक string और दो संख्याएँ return करनी होंगी। एक collecting parameter फ़िट होता है।

**चरण 1: एक collector बनाएँ** जो output और चल रहे योगों का स्वामी है, साथ ही वह indentation जिसकी nested स्तरों को ज़रूरत है।

```typescript
class SlipWriter {
  private readonly lines: string[] = [];
  private depth = 0;
  pieces = 0;
  backorders = 0;

  line(text: string): void {
    this.lines.push("    ".repeat(this.depth) + text);
  }

  indented(write: () => void): void {
    this.depth++;
    try {
      write();
    } finally {
      this.depth--;
    }
  }

  toString(): string {
    return this.lines.join("\n") + "\n";
  }
}
```

**चरण 2: प्रति-प्रविष्टि तर्क निकालें,** writer को अंदर पास करते हुए। हर function अपना भाग जोड़ता है और कुछ return नहीं करता। bundle function वापस entry function को call करता है, इसलिए recursion किसी भी गहराई को संभालता है। मात्रा गुणक नीचे पास किया जाता है क्योंकि दो gift boxes के एक bundle का मतलब दोगुनी सामग्री है।

```typescript
function writeEntry(entry: SlipEntry, slip: SlipWriter, multiplier = 1): void {
  if (entry.kind === "item") writeItem(entry, slip, multiplier);
  else writeBundle(entry, slip, multiplier);
}

function writeItem(
  item: Extract<SlipEntry, { kind: "item" }>,
  slip: SlipWriter,
  multiplier: number,
): void {
  const qty = item.quantity * multiplier;
  slip.line(`${qty} x ${item.sku} ${item.name}${item.backordered ? " [BACKORDER]" : ""}`);
  if (item.backordered) slip.backorders++;
  else slip.pieces += qty;
}

function writeBundle(
  bundle: Extract<SlipEntry, { kind: "bundle" }>,
  slip: SlipWriter,
  multiplier: number,
): void {
  const qty = bundle.quantity * multiplier;
  slip.line(`${qty} x ${bundle.name} (bundle)`);
  slip.indented(() => {
    for (const child of bundle.contents) writeEntry(child, slip, qty);
  });
}
```

**चरण 3: शीर्ष-स्तरीय function एक composed method बन जाता है।** यह collector बनाता है, delegate करता है, और परिणाम return करता है। collector कभी बाहर नहीं निकलता।

```typescript
export function packingSlip(order: PackingOrder): string {
  const slip = new SlipWriter();
  slip.line(`PACKING SLIP ${order.id}`);
  slip.line(`Ship to: ${order.shipTo}`);
  slip.line("");

  for (const entry of order.entries) writeEntry(entry, slip);

  slip.line("");
  slip.line(`Pieces to pick: ${slip.pieces}`);
  if (slip.backorders > 0) slip.line(`Backordered lines: ${slip.backorders}`);
  return slip.toString();
}
```

और उपयोग, एक bundle के अंदर nested एक bundle के साथ, जिसे पुराना कोड प्रिंट नहीं कर सकता था:

```typescript
console.log(
  packingSlip({
    id: "ORD-5120",
    shipTo: "Sam Okafor, 12 Harbor Rd, Portland, ME",
    entries: [
      { kind: "item", sku: "TEA-07", name: "Loose-leaf tea", quantity: 2, backordered: false },
      {
        kind: "bundle",
        name: "Holiday gift box",
        quantity: 2,
        contents: [
          { kind: "item", sku: "CARD-01", name: "Greeting card", quantity: 1, backordered: false },
          {
            kind: "bundle",
            name: "Mug pair",
            quantity: 1,
            contents: [{ kind: "item", sku: "MUG-01", name: "Ceramic mug", quantity: 2, backordered: true }],
          },
        ],
      },
    ],
  }),
);
// PACKING SLIP ORD-5120
// Ship to: Sam Okafor, 12 Harbor Rd, Portland, ME
//
// 2 x TEA-07 Loose-leaf tea
// 2 x Holiday gift box (bundle)
//     2 x CARD-01 Greeting card
//     2 x Mug pair (bundle)
//         4 x MUG-01 Ceramic mug [BACKORDER]
//
// Pieces to pick: 4
// Backordered lines: 1
```

इसकी तुलना मान return करने के विकल्प से करें। `writeEntry` `{ lines: string[]; pieces: number; backorders: number }` return करेगा, हर bundle अपने बच्चों के परिणामों को मिलाएगा और उनकी पंक्तियों को फिर से indent करेगा, और मिलाना कोड का सबसे बड़ा भाग होगा। collector के साथ, हर function केवल वह कहता है जो यह योगदान देता है।

अगर entry types एक discriminated union के बजाय classes होते, तो चरण 2 `writeTo(slip)` को हर class पर ले जाता, ठीक वैसे ही जैसे Kerievsky अपने tag nodes के साथ करते हैं। हर node स्वयं को लिखता है और अपने बच्चों को delegate करता है, जो इसके माध्यम से पिरोए गए एक collecting parameter के साथ [कंपोज़िट](../कंपोज़िट/) pattern है। जब आपको एक ही tree पर कई असंबंधित operations (slips, invoices, वज़न योग) की ज़रूरत हो, तो एक [विज़िटर](../विज़िटर/) उन्हें node classes से अलग करता है, और visitor स्वयं अक्सर collector की भूमिका निभाता है।

## कब उपयोग करें

- **जब एक लंबा मेथड परिणाम संचित करता है और आप इसे विभाजित करना चाहते हैं** नामित कदमों में, हर कदम को कॉलर के मिलाने के लिए आंशिक परिणाम रिटर्न किए बिना।
- **जब संचय एक रिकर्सिव संरचना को पार करता है,** जैसे बंडलों का एक ट्री, एक दस्तावेज़ रूपरेखा, या एक मेनू हायरार्की, और हर नोड को अपना भाग योगदान देना चाहिए।
- **जब आप सभी एरर चाहते हैं, केवल पहला नहीं।** वैलिडेशन जो हर समस्या को एक नोटिफ़िकेशन ऑब्जेक्ट में इकट्ठा करता है उपयोगकर्ताओं को एक समय में एक फ़ील्ड ठीक करने के बजाय एक पूरी सूची देता है।
- **जब जोड़ने में साझा स्टेट शामिल है,** जैसे इंडेंटेशन, विभाजक, क्रमांकन, या चल रहे योग जिनका एक समर्पित कलेक्टर क्लास स्वामी हो सकता है।
- **जब मध्यवर्ती कलेक्शन बर्बादी होंगे,** उदाहरण के लिए एक बड़ी रिपोर्ट या दस्तावेज़ बनाना जहाँ हर स्तर पर ऐरे जोड़ना बढ़ता जाता है।

## कब उपयोग न करें

- **जब हर टुकड़ा स्वाभाविक रूप से एक मान return करता है।** अगर निकाले गए functions एक संख्या या एक छोटा array return कर सकते हैं और caller उन्हें एक पंक्ति में जोड़ता है, तो मान return करना सरल है और functions को शुद्ध रखता है। इसके सामान्य रूप में [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) पसंद करें।
- **जब संचय एक collection का एक सरल रूपांतरण है।** `items.filter(…).map(…)` या एक `reduce` (एक [fold](https://en.wikipedia.org/wiki/Fold_(higher-order_function))) इसे बेहतर कहता है। [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/) देखें।
- **जब collector operation से अधिक जीवित रहेगा।** एक field में संग्रहीत, या requests के बीच साझा एक collecting parameter, क्रम bugs और concurrency ख़तरों के साथ छिपी परिवर्तनशील state बन जाता है।
- **जब callers परिवर्तन से आश्चर्यचकित होंगे।** public APIs जो एक argument को mutate करते हैं उनका दुरुपयोग करना आसान है। collecting parameters को एक module के अंदर रखें, एक function के पीछे जो collector बनाता है और तैयार परिणाम return करता है।
- **जब परिणाम को एक जटिल, validated निर्माण की ज़रूरत है।** अगर अंतिम उत्पाद एक object है जिसके नियम हैं कि कौन से भाग आवश्यक हैं और किस क्रम में, तो एक [बिल्डर](../बिल्डर/) उन नियमों को एक खुले collector से बेहतर व्यक्त करता है।

## उलटी रीफ़ैक्टरिंग

कोई नामित उलटा नहीं है। इसे उलटने के लिए, हर collecting method को अपना योगदान return करने के लिए बदलें, फिर callers को परिणाम जोड़ने दें, आमतौर पर spread syntax, `flatMap`, या एक fold के साथ। यह करने योग्य है जब टुकड़े स्वतंत्र और पुन: उपयोग योग्य निकलते हैं, या जब आप एक collector set up किए बिना हर एक का एक pure function के रूप में परीक्षण करना चाहते हैं।

## संबंधित पैटर्न

- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): मूल चाल; यह refactoring एक मान return करने के बजाय एक accumulator अंदर पास करने के साथ Extract Function है।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): वह smell जो आमतौर पर इसे प्रेरित करती है।
- [कंपोज़िट](../कंपोज़िट/): वह tree संरचना जिसे collecting parameters सबसे स्वाभाविक रूप से पार करते हैं।
- [विज़िटर](../विज़िटर/): operations को एक node hierarchy से अलग करता है; एक visitor अक्सर collector होता है।
- [बिल्डर](../बिल्डर/): जटिल objects को चरण-दर-चरण बनाने के लिए, इस बारे में नियमों वाला एक collector कि क्या आवश्यक है।
- [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): बेहतर विकल्प जब संचय एक सादा filter, map, या reduce है।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): जो आप निकाले गए methods में छोड़ते हैं, और क्यों collector को स्थानीय रहना चाहिए।
- [लूप विभाजित करें](../लूप-विभाजित-करें/): एक loop को सुलझाता है जो कई असंबंधित चीज़ें संचित करता है इससे पहले कि आप तय करें कि किन्हें एक collector की ज़रूरत है।

## संदर्भ और आगे पढ़ने के लिए

- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। Move Accumulation to Collecting Parameter का स्रोत, एक उदाहरण के साथ जो tag nodes के एक tree से XML बनाता है। <https://martinfowler.com/books/r2p.html>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997। Collecting Parameter और Composed Method patterns को परिभाषित करता है।
- Martin Fowler, “Notification”, martinfowler.com, 2004। validation errors के लिए एक collecting parameter। <https://martinfowler.com/eaaDev/Notification.html>
- Martin Fowler, “Replacing Throwing Exceptions with Notification in Validations”, martinfowler.com, 2014। <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Extract Function और Replace Loop with Pipeline, वे विकल्प जिनके बीच यह refactoring बैठती है। <https://martinfowler.com/books/refactoring.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Composite और Visitor patterns।
- Ward Cunningham का wiki, “Collecting Parameter”। <https://wiki.c2.com/?CollectingParameter>
- Wikipedia, “Composite pattern”। <https://en.wikipedia.org/wiki/Composite_pattern>
