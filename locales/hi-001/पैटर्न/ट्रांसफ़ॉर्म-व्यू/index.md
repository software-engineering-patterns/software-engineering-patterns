---
title: ट्रांसफ़ॉर्म व्यू
slug: ट्रांसफ़ॉर्म-व्यू
category: enterprise-application
kind: pattern
summary: एक पेज-आकार के template को भरने के बजाय, डोमेन डेटा पर तत्व-दर-तत्व चलकर और हर प्रकार के तत्व पर एक रूपांतरण नियम लागू करके आउटपुट render करें।
aliases:
  - ट्रांसफ़ॉर्म व्यू
  - रूपांतरण व्यू
  - Transformer View
  - XSLT View
tags:
  - web
  - presentation
  - rendering
  - xslt
  - poeaa
related:
  - टेम्पलेट-व्यू
  - टू-स्टेप-व्यू
  - विज़िटर
  - इंटरप्रेटर
  - कंपोज़िट
  - मॉडल-व्यू-कंट्रोलर
  - पाइप-और-फ़िल्टर
---
# ट्रांसफ़ॉर्म व्यू

## सारांश

Transform View इनपुट डेटा को, एक समय में एक तत्व, संसाधित करके और मिलने वाले हर प्रकार के तत्व के लिए एक नियम लागू करके आउटपुट पैदा करता है। कोई पेज-आकार का template नहीं; रूपांतरणों का एक समूह है, हर तत्व टाइप के लिए एक, और आउटपुट की संरचना इनपुट की संरचना का अनुसरण करती है। XSLT क्लासिक कार्यान्वयन है, और आज आप वही विचार तब देखते हैं जब भी एक rich-text या Markdown ट्री node renderers के एक map से render होता है।

## अन्य नाम

ट्रांसफ़ॉर्मर व्यू, XSLT व्यू। सामग्री सिस्टम में नियम समूह को अक्सर एक serializer, एक renderer map, या node renderers का एक समूह कहा जाता है।

## उद्देश्य

डोमेन डेटा को प्रस्तुति में बदलें, इनपुट के हर तत्व को तत्व टाइप से keyed नियमों के अनुसार रूपांतरित करके, ताकि आउटपुट इनपुट की जो भी संरचना हो उसके अनुकूल हो।

## समस्या

एक रिटेलर की सामग्री टीम एक संरचित editor में प्रोडक्ट विवरण लिखती है। एक विवरण एक समतल string नहीं: यह headings, अनुच्छेदों, bulleted सूचियों, ज़ोर दिए टेक्स्ट, दूसरे प्रोडक्ट के लिंक, size-chart टेबल, और “देखभाल निर्देश” या “वापसी सूचना” जैसे callout बॉक्स का एक ट्री है। हर प्रोडक्ट पेज, मोबाइल ऐप, ईमेल न्यूज़लेटर, और मार्केटप्लेस फ़ीड को ये विवरण render करने हैं।

पहले प्रयास ने प्रोडक्ट पेज के लिए एक [टेम्पलेट व्यू](../टेम्पलेट-व्यू/) उपयोग किया। यह एक निश्चित layout के लिए काम करता था, लेकिन एक विवरण की संरचना निश्चित नहीं: एक में तीन अनुच्छेद हैं, दूसरे में एक heading, एक callout के अंदर नेस्टेड एक सूची, और एक टेबल। template “blocks” पर loops और `if block.type === ...` शर्तों की एक लंबी श्रृंखला से भर गया, हर शाखा children के लिए अपने नेस्टेड loop के साथ। फिर ईमेल टीम को inline styles और बिना callout icons के वही विवरण चाहिए थे, और मार्केटप्लेस फ़ीड को सादा टेक्स्ट। हर आउटपुट ने शर्तों की श्रृंखला कॉपी की। एक नए block टाइप, “video embed”, को चार जगह जोड़ना पड़ा, और उनमें से दो उसे चूक गए, न्यूज़लेटर से वीडियो चुपचाप गिराते हुए।

आउटपुट का आकार इनपुट के आकार पर निर्भर है। एक पेज-आकार का template उसके लिए ग़लत टूल है।

## संदर्भ और प्रभावी कारक

- **इनपुट संरचना भिन्न होती है।** दस्तावेज़, सामग्री ट्री, और पदानुक्रमित डेटा में मनमानी नेस्टिंग और तत्व टाइप का एक खुला समूह है।
- **कई आउटपुट एक इनपुट साझा करते हैं।** वेब के लिए HTML, ईमेल के लिए inline-styled HTML, फ़ीड के लिए सादा टेक्स्ट, और शायद PDF।
- **नियम स्थानीय हैं।** एक सूची आइटम को कैसे render करना है यह शायद ही कभी सूची आइटम और उसके children के अलावा किसी चीज़ पर निर्भर करता है।
- **अज्ञात तत्व होते हैं।** एक नए editor द्वारा बनाई सामग्री में ऐसे टाइप हो सकते हैं जिन्हें एक पुराने renderer ने कभी नहीं देखा।
- **आउटपुट की पठनीयता।** एक template के साथ आप पेज देख सकते हैं; transforms के साथ आप नियम देखते हैं, और अंतिम पेज केवल उनके चलने पर उभरता है।
- **escaping और सुरक्षा फिर भी लागू होती हैं।** editors से टेक्स्ट nodes को escape करना होगा, और लिंक को सत्यापित करना होगा।

## समाधान

इनपुट तत्व के हर प्रकार के लिए एक रूपांतरण लिखें। renderer इनपुट ट्री पर चलता है। हर node के लिए यह उस node के टाइप का नियम देखता है, और नियम node के लिए आउटपुट पैदा करता है, आमतौर पर node के children को पुनरावर्ती रूप से रूपांतरित करके और परिणाम को लपेटकर। समग्र आउटपुट उन छोटे आउटपुट का संयोजन है।

प्रतिभागी हैं:

- **इनपुट मॉडल**: टाइप्ड तत्वों का एक ट्री, अक्सर एक XML दस्तावेज़, एक [abstract syntax tree](https://en.wikipedia.org/wiki/Abstract_syntax_tree), या एक JSON सामग्री मॉडल जैसी एक [कंपोज़िट](../कंपोज़िट/) संरचना।
- **रूपांतरण नियम**: हर तत्व टाइप के लिए एक फ़ंक्शन, हर एक अपने तत्व के लिए आउटपुट पैदा करता है और children को वापस walker को सौंपता है।
- **Transformer**: वह इंजन जो इनपुट पर चलता है, नियम चुनता है, और परिणाम जोड़ता है। XSLT में यह match pattern से templates लागू करने वाला processor है।
- **Fallback नियम**: बिना नियम वाले एक तत्व टाइप के साथ क्या करना है।

*Patterns of Enterprise Application Architecture* में Fowler का विवरण दोनों परिवारों की सीधी तुलना करता है। एक [टेम्पलेट व्यू](../टेम्पलेट-व्यू/) आउटपुट के चारों ओर संगठित है: आप पेज लिखते हैं और उसमें डेटा खींचते हैं। एक Transform View इनपुट के चारों ओर संगठित है: आप डेटा के हर टुकड़े पर जाते हैं और जो उसे बनना चाहिए उसे बाहर धकेलते हैं। सामान्य रूप से कोई भी बेहतर नहीं; वे समस्या के अलग आकारों में फ़िट होते हैं।

Transform View भावना में [विज़िटर](../विज़िटर/) और [इंटरप्रेटर](../इंटरप्रेटर/) के क़रीब है: तीनों एक संरचना पर चलते हैं और हर node टाइप के लिए कुछ करते हैं। अंतर उद्देश्य है। Visitor एक ऑब्जेक्ट संरचना में ऑपरेशन जोड़ने का एक सामान्य तरीका है; Interpreter एक भाषा का मूल्यांकन करता है; Transform View विशेष रूप से डेटा को प्रस्तुति में बदलता है।

## संरचना

```mermaid
flowchart TB
    D[Input tree] --> W[Transformer]
    W -->|node.type = heading| R1[heading rule]
    W -->|node.type = paragraph| R2[paragraph rule]
    W -->|node.type = list| R3[list rule]
    W -->|unknown type| R4[fallback rule]
    R3 -->|children| W
    R1 --> O[Output fragments]
    R2 --> O
    R3 --> O
    R4 --> O
```

transformer root node प्राप्त करता है और उसके टाइप पर dispatch करता है। एक नियम जिसके children हैं, जैसे एक सूची या एक callout, हर child के लिए transformer को फिर से कॉल करता है, इसलिए पुनरावर्तन इनपुट की नेस्टिंग का अनुसरण करता है। टुकड़े वापस ऊपर बहते हैं और जुड़ते हैं। नियम समूह बदलना इनपुट या walker को छुए बिना आउटपुट फ़ॉर्मेट बदलता है।

## उदाहरण

प्रोडक्ट विवरण एक JSON सामग्री ट्री के रूप में आता है। एक टाइप्ड नियम टेबल हर node टाइप को एक rendering फ़ंक्शन से मैप करती है। TypeScript के मैप किए टाइप compiler को ज़ोर देने देते हैं कि हर node टाइप का एक नियम हो।

```typescript
type Inline =
  | { type: "text"; value: string }
  | { type: "emphasis"; children: Inline[] }
  | { type: "strong"; children: Inline[] }
  | { type: "productLink"; sku: string; children: Inline[] };

type Block =
  | { type: "heading"; level: 2 | 3; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Block[][] }
  | { type: "callout"; tone: "info" | "warning"; title: string; children: Block[] }
  | { type: "sizeChart"; columns: string[]; rows: string[][] };

type ContentNode = Inline | Block;
type NodeOf<T extends ContentNode["type"]> = Extract<ContentNode, { type: T }>;

interface Transformer {
  node(n: ContentNode): string;
  all(nodes: readonly ContentNode[]): string;
}

type RuleSet = { [T in ContentNode["type"]]: (node: NodeOf<T>, t: Transformer) => string };

function createTransformer(rules: RuleSet): Transformer {
  const t: Transformer = {
    node(n) {
      const rule = rules[n.type] as (node: ContentNode, t: Transformer) => string;
      return rule(n, t);
    },
    all(nodes) {
      return nodes.map((n) => t.node(n)).join("");
    },
  };
  return t;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
```

अब दो नियम समूह: एक वेबसाइट के लिए और एक मार्केटप्लेस फ़ीड के लिए, जिसे सादा टेक्स्ट चाहिए। हर नियम ठीक एक तत्व संभालता है और children को वापस transformer को सौंपता है।

```typescript
const productUrl = (sku: string) => `/products/${encodeURIComponent(sku)}`;

export const webHtmlRules: RuleSet = {
  text: (n) => escapeHtml(n.value),
  emphasis: (n, t) => `<em>${t.all(n.children)}</em>`,
  strong: (n, t) => `<strong>${t.all(n.children)}</strong>`,
  productLink: (n, t) => `<a href="${productUrl(n.sku)}">${t.all(n.children)}</a>`,
  heading: (n, t) => `<h${n.level}>${t.all(n.children)}</h${n.level}>`,
  paragraph: (n, t) => `<p>${t.all(n.children)}</p>`,
  list: (n, t) => {
    const tag = n.ordered ? "ol" : "ul";
    return `<${tag}>${n.items.map((item) => `<li>${t.all(item)}</li>`).join("")}</${tag}>`;
  },
  callout: (n, t) =>
    `<aside class="callout callout-${n.tone}" role="note"><h4>${escapeHtml(n.title)}</h4>${t.all(n.children)}</aside>`,
  sizeChart: (n) => {
    const head = n.columns.map((c) => `<th scope="col">${escapeHtml(c)}</th>`).join("");
    const body = n.rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("");
    return `<table class="size-chart"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  },
};

export const plainTextRules: RuleSet = {
  text: (n) => n.value,
  emphasis: (n, t) => t.all(n.children),
  strong: (n, t) => t.all(n.children).toUpperCase(),
  productLink: (n, t) => t.all(n.children),
  heading: (n, t) => `${t.all(n.children)}\n\n`,
  paragraph: (n, t) => `${t.all(n.children)}\n\n`,
  list: (n, t) =>
    n.items.map((item, i) => `${n.ordered ? `${i + 1}.` : "-"} ${t.all(item).trim()}\n`).join("") + "\n",
  callout: (n, t) => `${n.title.toUpperCase()}: ${t.all(n.children)}`,
  sizeChart: (n) => [n.columns, ...n.rows].map((r) => r.join(" | ")).join("\n") + "\n\n",
};
```

इसका उपयोग हर आउटपुट फ़ॉर्मेट के लिए एक पंक्ति है। वही विवरण दोनों को भरता है।

```typescript
const description: Block[] = [
  { type: "heading", level: 2, children: [{ type: "text", value: "Trail Runner 3" }] },
  {
    type: "paragraph",
    children: [
      { type: "text", value: "A lightweight shoe for " },
      { type: "emphasis", children: [{ type: "text", value: "technical terrain" }] },
      { type: "text", value: ". Pair it with our " },
      { type: "productLink", sku: "SOCK-MERINO-M", children: [{ type: "text", value: "merino socks" }] },
      { type: "text", value: "." },
    ],
  },
  {
    type: "callout",
    tone: "info",
    title: "Care instructions",
    children: [{ type: "paragraph", children: [{ type: "text", value: "Hand wash cold. Air dry away from heat." }] }],
  },
  { type: "sizeChart", columns: ["US", "EU", "cm"], rows: [["9", "42.5", "27"], ["10", "44", "28"]] },
];

const web = createTransformer(webHtmlRules).all(description);
const feed = createTransformer(plainTextRules).all(description).trim();
```

जब सामग्री टीम एक “videoEmbed” block जोड़ती है, तो आप उसे `Block` union में जोड़ते हैं, और compiler तब तक build करने से इनकार करता है जब तक हर नियम समूह में एक `videoEmbed` नियम न हो। पहले संस्करण का मौन-गिराव बग एक compile त्रुटि बन जाता है। हर नियम कुछ पंक्तियों का है और एक अकेले node से unit-test किया जा सकता है।

## कब उपयोग करें

- इनपुट एक ट्री या दस्तावेज़ है जिसकी संरचना भिन्न होती है: rich text, Markdown, XML दस्तावेज़, content-management blocks, या नेस्टेड कॉन्फ़िगरेशन।
- आपको एक ही इनपुट से कई आउटपुट फ़ॉर्मेट चाहिए, जैसे वेब HTML, ईमेल HTML, सादा टेक्स्ट, और एक फ़ीड।
- नियम स्वाभाविक रूप से हर तत्व टाइप के लिए स्थानीय हैं और उन्हें आसपास के पेज के बारे में ज़्यादा ज्ञान नहीं चाहिए।
- इनपुट पहले से XML है और आपके प्लेटफ़ॉर्म में अच्छा XSLT सपोर्ट है, इसलिए रूपांतरण घोषणात्मक हो सकता है।
- आप एक compile-समय या स्कीमा-स्तरीय गारंटी चाहते हैं कि हर तत्व टाइप की एक rendering हो।

## कब उपयोग न करें

- आउटपुट का एक निश्चित, डिज़ाइन किया layout है (एक डैशबोर्ड, एक इनवॉइस, एक checkout पेज) जिसमें डेटा slots में डाला जाता है। एक [टेम्पलेट व्यू](../टेम्पलेट-व्यू/) पढ़ने और डिज़ाइन करने में कहीं आसान है।
- डिज़ाइनर markup के मालिक हैं और उन्हें पेज एक फ़ाइल में देखना है। एक नियम समूह पेज को कई छोटे फ़ंक्शनों में बिखेर देता है।
- रूपांतरण को भारी क्रॉस-तत्व context चाहिए, जैसे क्रमांकन, विषय-सूचियाँ, या एक-दूसरे को रेफ़र करने वाले फ़ुटनोट। transforms यह कर सकते हैं, लेकिन आपको कई passes या संचित स्टेट चाहिए, और सरलता ग़ायब हो जाती है।
- आप बिना XML वाले एक stack में केवल उसी के लिए XSLT लाने को ललचा रहे हैं। सीखने का वक्र और टूलिंग लागत शायद ही कभी फल देते हैं।
- आपको रूपांतरित सामग्री के चारों ओर एक साइटव्यापी layout चाहिए। layout को नियमों में दबाने के बजाय [टू स्टेप व्यू](../टू-स्टेप-व्यू/) के साथ मिलाएँ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| आउटपुट स्वाभाविक रूप से मनमाने ढंग से संरचित इनपुट के अनुकूल होता है | अंतिम पेज सोर्स में कहीं दिखाई नहीं देता |
| हर नियम छोटा, स्थानीय, और टेस्ट करने में आसान है | डिज़ाइनरों को नियम समूह संपादित करना कठिन लगता है |
| नए आउटपुट फ़ॉर्मेट नए नियम समूह हैं, इनपुट में बिना बदलाव के | क्रॉस-तत्व सुविधाओं को अतिरिक्त passes या स्टेट चाहिए |
| टाइप्ड नियम टेबल या स्कीमा गारंटी दे सकते हैं कि हर तत्व संभाला जाए | XSLT, क्लासिक इंजन, का सीखने का वक्र कठिन और syntax वाचाल है |
| टाइप जाँचों से भरे लॉजिक-भारी templates से बचाता है | बहुत बड़े दस्तावेज़ों पर गहरे पुनरावर्तन को सावधानी चाहिए |

केंद्रीय तनाव दृश्यता बनाम अनुकूलनशीलता है। एक template आपको पेज दिखाता है, जो ठीक वही है जो आप चाहते हैं जब पेज का एक निश्चित डिज़ाइन हो। Transform View आपको नियम दिखाता है, जो ठीक वही है जो आप चाहते हैं जब इनपुट आकार तय करता है। अगर आप ख़ुद को एक template के अंदर टाइप-dispatch शर्तें लिखते पाते हैं, तो इनपुट आउटपुट चला रहा है और आपको transforms पर जाना चाहिए। अगर आप ख़ुद को ऐसे transforms लिखते पाते हैं जिनका आउटपुट एक निश्चित पेज है, तो वापस जाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **fallback स्पष्ट बनाएँ।** तय करें कि अज्ञात node टाइप को throw करना चाहिए, कुछ भी render नहीं करना चाहिए, या अपने children render करने चाहिए। production में, एक लॉग की गई चेतावनी के साथ children render करना अक्सर सबसे दयालु विकल्प है।
- **leaf नियमों में escape करें।** टेक्स्ट nodes और attribute मान ही एकमात्र जगहें हैं जहाँ उपयोगकर्ता टेक्स्ट आउटपुट में प्रवेश करता है; वहाँ, एक बार, escape करें।
- **लिंक सत्यापित करें।** URLs उत्सर्जित करने वाले नियमों को उन्हें बनाना चाहिए, जैसा `productUrl` करता है, मनमाने इनपुट को `href` attributes में कॉपी करने के बजाय।
- **संपूर्ण typing को प्राथमिकता दें।** एक discriminated union पर एक मैप किया टाइप, जैसा उदाहरण में, एक ग़ायब नियम को एक compile त्रुटि में बदलता है।
- **बहु-pass ज़रूरतों की योजना जल्दी बनाएँ।** अगर आपको एक विषय-सूची या फ़ुटनोट चाहिए, तो एक पहला pass जोड़ें जो उन्हें नियमों को पास किए जाने वाले एक context ऑब्जेक्ट में एकत्र करे।
- **XSLT विशिष्टताएँ।** XSLT के साथ, `xsl:apply-templates` पुनरावर्ती “मेरे children को रूपांतरित करो” कॉल है और `xsl:template match=` एक नियम घोषित करता है। ब्राउज़र एक `XSLTProcessor` API उजागर करते हैं, हालाँकि सर्वर-पक्ष प्रसंस्करण अधिक आम है।

## ज्ञात उपयोग

- XSLT, एक W3C मानक, ठीक इसके लिए डिज़ाइन किया गया था: तत्वों से templates मिलाकर XML दस्तावेज़ों को रूपांतरित करना। DocBook toolchains एक सोर्स से HTML और प्रिंट आउटपुट पैदा करने के लिए XSLT stylesheets उपयोग करती हैं।
- unified पारिस्थितिकी तंत्र (remark और rehype) में Markdown processors syntax trees में parse करते हैं और हर-node handlers से render करते हैं।
- rich-text editors और headless सामग्री सिस्टम आमतौर पर renderers के साथ आते हैं जो हर block या mark टाइप को एक component या HTML फ़ंक्शन से मैप करते हैं; Sanity का Portable Text एक प्रलेखित उदाहरण है।
- Pandoc एक abstract दस्तावेज़ ट्री में पढ़कर और हर node टाइप के लिए एक फ़ॉर्मेट-विशिष्ट writer से लिखकर दस्तावेज़ फ़ॉर्मेट के बीच बदलता है।

## संबंधित पैटर्न

- [टेम्पलेट व्यू](../टेम्पलेट-व्यू/): आउटपुट-चालित विकल्प; निश्चित layouts के लिए इसे चुनें।
- [टू स्टेप व्यू](../टू-स्टेप-व्यू/): अक्सर दो transforms से बना, एक तार्किक पेज पैदा करता है और एक HTML पैदा करता है।
- [विज़िटर](../विज़िटर/): एक संरचना पर हर-node-टाइप ऑपरेशन के लिए एक सामान्य ऑब्जेक्ट-ओरिएंटेड तंत्र।
- [इंटरप्रेटर](../इंटरप्रेटर/): एक ट्री पर चलता है एक भाषा का मूल्यांकन करने के लिए न कि उसे render करने के लिए।
- [कंपोज़िट](../कंपोज़िट/): इनपुट ट्री की सामान्य संरचना।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): Transform View view को लागू करने का एक तरीका है।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): transforms स्वाभाविक रूप से क्रमिक रूपांतरणों की pipelines में जुड़ते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 14, “Web Presentation Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Transform View”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/transformView.html>
- W3C, “XSL Transformations (XSLT) Version 3.0”, W3C Recommendation, 2017। <https://www.w3.org/TR/xslt-30/>
- Michael Kay, *XSLT 2.0 and XPath 2.0 Programmer's Reference*, चौथा संस्करण, Wiley/Wrox, 2008।
- MDN Web Docs, “XSLTProcessor”। <https://developer.mozilla.org/en-US/docs/Web/API/XSLTProcessor>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994 (Visitor और Interpreter)।
- Pandoc, “Pandoc User's Guide”। <https://pandoc.org/MANUAL.html>
- Wikipedia, “XSLT”। <https://en.wikipedia.org/wiki/XSLT>
