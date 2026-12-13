---
title: एम्बेडिंग
slug: एम्बेडिंग
category: ai-and-ml
kind: pattern
summary: शब्दों, products, या users जैसे उच्च-cardinality या असंरचित inputs को सघन, निम्न-आयामी vectors के रूप में प्रस्तुत करें जो इस तरह सीखे गए हों कि समान मदें एक-दूसरे के निकट आ जाएँ।
aliases:
  - एम्बेडिंग्स
  - एम्बेडिंग
  - सघन प्रतिनिधित्व
  - वेक्टर एम्बेडिंग्स
  - Embeddings
  - Embedding
  - Dense Representation
  - Vector Embeddings
tags:
  - machine-learning
  - feature-engineering
  - representation-learning
  - vector-search
related:
  - हैश्ड-फ़ीचर
  - फ़ीचर-क्रॉस
  - ट्रांसफ़र-लर्निंग
  - फ़ीचर-स्टोर
  - ट्रांसफ़ॉर्म-ml
  - सिमेंटिक-कैशिंग
  - रिट्रीवल-ऑगमेंटेड-जनरेशन
  - एजेंट-मेमोरी
---
# एम्बेडिंग

## सारांश

एक embedding कई संभावित मानों वाले एक input (एक शब्द, एक product id, एक user, एक image, एक वाक्य) को वास्तविक संख्याओं के एक छोटे vector में map करता है। mapping सीखी जाती है, इसलिए कार्य के लिए समान व्यवहार करने वाले inputs vector क्षेत्र में एक-दूसरे के निकट आ जाते हैं। models को एक विशाल विरल के बजाय एक संक्षिप्त, जानकारी-समृद्ध input मिलता है, और applications को उन चीज़ों के बीच समानता मापने का एक तरीका मिलता है जिनका कोई स्वाभाविक संख्यात्मक रूप नहीं।

## अन्य नाम

एम्बेडिंग (Embedding), सघन प्रतिनिधित्व (Dense Representation), वेक्टर एम्बेडिंग्स (Vector Embeddings)। प्राकृतिक भाषा प्रसंस्करण में शास्त्रीय मामला एक [word embedding](https://en.wikipedia.org/wiki/Word_embedding) है।

## उद्देश्य

श्रेणीबद्ध, textual, या अन्य असंरचित data को सघन संख्यात्मक features में बदलें जो एक कार्य के लिए मायने रखने वाले संबंधों को संरक्षित करें, ताकि models समान inputs में सामान्यीकरण कर सकें और ताकि समानता सीधे गणना की जा सके।

## समस्या

आप 60,000 products वाले एक online grocery store के लिए एक माँग पूर्वानुमान model बना रहे हैं। product id स्पष्ट रूप से एक मुख्य input है। एक model को एक श्रेणीबद्ध मान खिलाने का पाठ्यपुस्तक तरीका [one-hot encoding](https://en.wikipedia.org/wiki/One-hot) है: 60,000 स्थानों वाला एक vector, एक को छोड़कर सभी शून्य। इसकी तीन समस्याएँ हैं।

पहला, यह विशाल और विरल है, इसलिए model की पहली परत को प्रति इकाई 60,000 weights चाहिए, जिनमें से अधिकांश बहुत कम उदाहरणों पर प्रशिक्षित होते हैं। दूसरा, यह संबंधों के बारे में कुछ नहीं कहता। Oat milk और almond milk एक-दूसरे से उतने ही अलग हैं जितने oat milk और charcoal briquettes: one-hot vectors का हर जोड़ा समान रूप से दूर है। model oat milk देखने पर almond milk के बारे में जो सीखा उसे उधार नहीं ले सकता। तीसरा, कल लॉन्च हुए एक नए product का कोई स्थान ही नहीं।

product टीम एक “ग्राहकों ने यह भी विचार किया” widget और एक search box भी चाहती है जो समझे कि “dairy-free milk” को oat milk से मेल खाना चाहिए। सटीक string मिलान वह भी नहीं कर सकता। दोनों समस्याओं को एक ही चीज़ चाहिए: एक प्रतिनिधित्व जिसमें अर्थ ज्यामिति है।

## संदर्भ और प्रभावी कारक

- **cardinality ऊँची है।** ids, शब्द, और postal codes के हज़ारों से लाखों मान हो सकते हैं।
- **प्रति मान data असमान है।** कुछ मान सामान्य हैं; अधिकांश दुर्लभ हैं, और दुर्लभ मानों को समान वालों से शक्ति उधार लेनी होती है।
- **समानता उपयोगी संकेत है।** नीचे के कार्यों (अनुशंसा, search, clustering, दोहराव-हटाना) को एक दूरी चाहिए जो अर्थ को दर्शाए।
- **आयाम खर्च करते हैं।** चौड़े vectors अधिक बारीकियाँ पकड़ते हैं लेकिन अधिक memory, गणना, और training data लेते हैं।
- **सीखे प्रतिनिधित्व अपारदर्शी हैं।** अलग-अलग आयाम शायद ही कभी कुछ ऐसा अर्थ रखते हैं जिसे एक व्यक्ति नाम दे सके, जो debugging और स्पष्टीकरण को जटिल बनाता है।
- **vectors उन्हें बनाने वाले model से बँधे हैं।** embedding model को फिर से प्रशिक्षित करना या बदलना एक नया, असंगत क्षेत्र उत्पन्न करता है।

## समाधान

विरल input को एक embedding table में एक lookup से बदलें: प्रति शब्दावली प्रविष्टि D संख्याओं (अक्सर 8 से 1,024) की एक पंक्ति वाला एक matrix। training के दौरान, table के मान बाक़ी model के साथ सीखे जाते हैं, इसलिए पंक्तियाँ तब तक खिसकती हैं जब तक वे मदें जो पूर्वानुमान को समान तरीकों से प्रभावित करती हैं एक-दूसरे के निकट न बैठें। अभ्यासकर्ताओं का एक उपयोगी अंगूठे का नियम श्रेणियों की संख्या के चौथे मूल के आसपास एक आयाम से शुरू करना और वहाँ से tune करना है।

embeddings दो व्यापक स्वादों में आते हैं:

- **कार्य-प्रशिक्षित embeddings** आपके अपने model की पहली परत के रूप में सीखे जाते हैं, उदाहरण के लिए माँग पूर्वानुमानक के अंदर एक product embedding। वे वह पकड़ते हैं जो उस कार्य के लिए उपयोगी है।
- **पूर्व-प्रशिक्षित embeddings** एक बड़े सामान्य corpus पर प्रशिक्षित एक model से आते हैं, जैसे शब्दों के लिए word2vec या text के लिए एक वाक्य embedding model। आप उन्हें features के रूप में या समानता search के लिए पुन: उपयोग करते हैं, जो [ट्रांसफ़र लर्निंग](../ट्रांसफ़र-लर्निंग/) का एक रूप है।

प्रतिभागी हैं:

- **शब्दावली**: कच्चे मानों को पंक्ति indexes से map करती है, शब्दावली-से-बाहर (OOV) मानों के लिए एक आरक्षित पंक्ति के साथ।
- **Embedding table**: सीखा matrix, model के साथ संग्रहीत और इसके साथ versioned।
- **Encoder**: text या images जैसे असंरचित inputs के लिए, एक network जो एक पंक्ति देखने के बजाय सीधे vector उत्पन्न करता है।
- **उपभोक्ता**: नीचे की model परत, या [cosine similarity](https://en.wikipedia.org/wiki/Cosine_similarity) जैसे माप का उपयोग करके संग्रहीत vectors पर एक समानता search।
- **Vector store**: search उपयोग मामलों के लिए, एक index जो कई vectors पर [nearest neighbor search](https://en.wikipedia.org/wiki/Nearest_neighbor_search) का समर्थन करता है।

[हैश्ड फ़ीचर](../हैश्ड-फ़ीचर/) से मुख्य अंतर यह है कि एक hash bucket निश्चित और मनमाना है, इसलिए टकराने वाले मान संयोग से एक bucket साझा करते हैं, जबकि एक embedding सीखा जाता है, इसलिए मान संरचना साझा करते हैं क्योंकि वे समान व्यवहार करते हैं। दोनों अच्छी तरह जुड़ते हैं: शब्दावली को सीमित करने के लिए पहले hash करें, फिर buckets को embed करें।

## संरचना

```mermaid
flowchart LR
    A["Raw value: 'oat-milk-1l'"] --> B[Vocabulary lookup]
    B -- index 4182 --> C[Embedding table<br/>60,001 x 32]
    B -- unknown --> O[OOV row 0]
    O --> C
    C --> D["Dense vector [0.12, -0.53, ...]"]
    D --> E[Downstream model layers]
    D --> F[Vector store for similarity search]
```

एक कच्चा श्रेणीबद्ध मान शब्दावली के ज़रिए एक पंक्ति index तक जाता है, अज्ञात मान एक साझा OOV पंक्ति में जाते हैं, और पंक्ति एक सघन vector बन जाती है। वह vector training और serving के दौरान बाक़ी model को खिलाता है। वही vectors, training के बाद निर्यात किए गए, समानता queries के लिए एक vector store भर सकते हैं। text और images के लिए, शब्दावली और table को एक encoder model से बदला जाता है, लेकिन output उसी प्रकार का vector है।

## उदाहरण

पहला भाग training से निर्यात किए एक कार्य-प्रशिक्षित product embedding का serving-समय उपयोग दिखाता है: एक शब्दावली, एक table, एक OOV पंक्ति, और एक बहु-मान feature (एक shopping cart में products) के लिए mean pooling।

```typescript
export interface ExportedEmbedding {
  modelVersion: string;
  dimension: number;
  vocabulary: string[];   // index i + 1 maps to vocabulary[i]; row 0 is OOV
  weights: number[][];    // (vocabulary.length + 1) x dimension
}

export class EmbeddingTable {
  private readonly index = new Map<string, number>();
  private readonly rows: Float32Array[];

  constructor(private readonly exported: ExportedEmbedding) {
    if (exported.weights.length !== exported.vocabulary.length + 1) {
      throw new Error("weights must have one row per vocabulary entry plus an OOV row");
    }
    exported.vocabulary.forEach((value, i) => this.index.set(value, i + 1));
    this.rows = exported.weights.map((row) => Float32Array.from(row));
  }

  get version(): string {
    return this.exported.modelVersion;
  }

  lookup(value: string): Float32Array {
    return this.rows[this.index.get(value) ?? 0];
  }

  meanOf(values: readonly string[]): Float32Array {
    const out = new Float32Array(this.exported.dimension);
    if (values.length === 0) return out;
    for (const v of values) {
      const row = this.lookup(v);
      for (let d = 0; d < out.length; d++) out[d] += row[d] / values.length;
    }
    return out;
  }
}
```

दूसरा भाग “समान products” और शब्दार्थ search के लिए पूर्व-प्रशिक्षित text embeddings उपयोग करता है। हर संग्रहीत vector दर्ज करता है कि किस model ने इसे उत्पन्न किया, क्योंकि अलग models के vectors अलग क्षेत्रों में रहते हैं और कभी तुलना नहीं किए जाने चाहिए।

```typescript
export interface SentenceEncoder {
  readonly modelId: string;
  encode(texts: string[]): Promise<Float32Array[]>;
}

function normalize(v: Float32Array): Float32Array {
  const norm = Math.hypot(...v);
  return norm === 0 ? v : v.map((x) => x / norm);
}

function dot(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

interface Product { sku: string; name: string; description: string }

export class ProductVectorIndex {
  private readonly vectors = new Map<string, Float32Array>();

  constructor(private readonly encoder: SentenceEncoder) {}

  async indexProducts(products: Product[], batchSize = 64): Promise<void> {
    for (let i = 0; i < products.length; i += batchSize) {
      const batch = products.slice(i, i + batchSize);
      const encoded = await this.encoder.encode(batch.map((p) => `${p.name}. ${p.description}`));
      batch.forEach((p, j) => this.vectors.set(p.sku, normalize(encoded[j])));
    }
  }

  async search(query: string, k = 10, excludeSku?: string): Promise<{ sku: string; score: number }[]> {
    const [q] = await this.encoder.encode([query]);
    return this.rank(normalize(q), k, excludeSku);
  }

  similarTo(sku: string, k = 10): { sku: string; score: number }[] {
    const v = this.vectors.get(sku);
    return v ? this.rank(v, k, sku) : [];
  }

  private rank(q: Float32Array, k: number, excludeSku?: string) {
    return [...this.vectors]
      .filter(([sku]) => sku !== excludeSku)
      .map(([sku, v]) => ({ sku, score: dot(q, v) })) // cosine, since both are unit length
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}
```

उपयोग दोनों को जोड़ता है: cart embedding पूर्वानुमानक के लिए एक feature बनता है, और text index search को शक्ति देता है।

```typescript
declare function loadExport(path: string): Promise<ExportedEmbedding>;
declare const sentenceEncoder: SentenceEncoder;
declare const catalog: Product[];

const productEmbeddings = new EmbeddingTable(await loadExport("models/demand-v7/product_embedding.json"));
const cartFeature = productEmbeddings.meanOf(["oat-milk-1l", "granola-500g", "new-sku-launched-today"]);
console.log(productEmbeddings.version, cartFeature.length); // new SKU silently used the OOV row

const productIndex = new ProductVectorIndex(sentenceEncoder);
await productIndex.indexProducts(catalog);
const hits = await productIndex.search("dairy-free milk for coffee", 5);
console.log(hits.map((h) => `${h.sku} ${h.score.toFixed(3)}`).join(", "));
```

production में index एक vector database में रहेगा, SKU और encoder model id द्वारा keyed, और दोनों भाग अपनी tables एक model registry से पढ़ेंगे ताकि serving ठीक वही version उपयोग करे जो training ने उत्पन्न किया।

## कब उपयोग करें

- उच्च कार्डिनैलिटी वाले श्रेणीबद्ध फ़ीचर (उत्पाद पहचानकर्ता, उपयोगकर्ता पहचानकर्ता, डाक कोड, व्यापारी पहचानकर्ता) जहाँ वन-हॉट एन्कोडिंग बहुत बड़ा या बहुत विरल है।
- inputs जिनके मान ऐसे तरीकों से संबंधित हैं जिन्हें सामान्यीकरण में मदद करनी चाहिए, जैसे समान products, निकट स्थान, या संबंधित शब्द।
- text, images, या audio जिन्हें संख्यात्मक features बनना है।
- समानता-आधारित सुविधाएँ: अनुशंसाएँ, शब्दार्थ search, दोहराव-हटाना, clustering, [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/), और [सिमेंटिक कैशिंग](../सिमेंटिक-कैशिंग/)।
- जब आपका अपना labeled data सीमित हो तब एक बड़े पूर्व-प्रशिक्षित model से ज्ञान का पुन: उपयोग।

## कब उपयोग न करें

- कम-cardinality श्रेणियाँ (मुट्ठी भर भुगतान विधियाँ या सप्ताह के दिन)। one-hot encoding सरल, सटीक, और समझाने में आसान है।
- जब आपको नियामक या audit कारणों से व्याख्या योग्य features चाहिए, उदाहरण के लिए credit निर्णय जिन्हें feature दर feature समझाना होगा।
- जब आपके पास एक अच्छी कार्य-विशिष्ट table सीखने के लिए बहुत कम data है और कोई उपयुक्त पूर्व-प्रशिक्षित model मौजूद नहीं।
- जब सटीक मिलान वह है जो users चाहते हैं, जैसे एक order number या SKU देखना। एक index उपयोग करें, एक vector क्षेत्र नहीं।
- जब शब्दावली इतनी तेज़ी से बदलती है कि अधिकांश मान serving समय पर अनदेखे हैं। इसके बजाय एक [हैश्ड फ़ीचर](../हैश्ड-फ़ीचर/) या विशेषताओं से व्युत्पन्न features पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विशाल शब्दावलियों का संक्षिप्त प्रतिनिधित्व | आयाम अपारदर्शी और समझाने में कठिन हैं |
| समान मदें सांख्यिकीय शक्ति साझा करती हैं | पर्याप्त data, या एक अच्छा पूर्व-प्रशिक्षित model चाहिए |
| समानता search और clustering सीधे सक्षम करता है | vectors एक model version से बँधे हैं; इसे बदलने का मतलब सब कुछ फिर से embed करना |
| कार्यों और टीमों में पुन: प्रयोज्य | अनदेखे मान OOV पंक्ति में गिरते हैं जब तक संभाले न जाएँ |
| text, images, और अन्य असंरचित inputs के लिए काम करता है | training data में मौजूद पक्षपातों को encode और बढ़ा सकता है |

केंद्रीय तनाव अभिव्यंजकता बनाम नियंत्रण है। एक embedding वे संबंध पकड़ता है जिन्हें आपने कभी निर्दिष्ट नहीं किया, यही कारण है कि यह सामान्यीकरण करता है, और यही कारण भी है कि यह आपको आश्चर्यचकित कर सकता है: दो मदें उन कारणों से निकट आ सकती हैं जिनका आपके इरादे से कोई लेना-देना नहीं, और training data में पक्षपात ज्यामिति बन जाता है। embeddings का कार्य पर मूल्यांकन रखें (offline metrics और निकटतम पड़ोसियों की नमूना जाँचें), और उन निर्णयों के लिए एक सरल, व्याख्या योग्य पथ रखें जिन्हें एक चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **vectors को उनके model के साथ version करें।** हर vector के बगल में encoder या model id संग्रहीत करें। क्षेत्रों को मिलाना विश्वसनीय दिखने वाली, अर्थहीन समानताएँ देता है।
- **बदलाव पर फिर से embed करें।** encoder बदलने का मतलब पूरे store की फिर से गणना है। backfill की योजना बनाएँ, या migration के दौरान पुराने और नए indexes साथ-साथ चलाएँ।
- **cosine के लिए सामान्यीकृत करें।** इकाई लंबाई पर सामान्यीकरण आपको एक dot product उपयोग करने देता है और अंकों को तुलनीय बनाता है।
- **अज्ञात मान संभालें।** एक OOV पंक्ति आरक्षित करें, या अज्ञात मानों को कुछ buckets में hash करें ताकि नई मदों को एक अकेले साझा vector से बेहतर कुछ मिले।
- **embeddings को एक store के ज़रिए साझा करें।** पूर्व-गणना user और मद embeddings एक [फ़ीचर स्टोर](../फ़ीचर-स्टोर/) में सामान्य प्रविष्टियाँ हैं।
- **पड़ोसियों का निरीक्षण करें।** मदों के एक नमूने के लिए, निकटतम पड़ोसियों को देखें। बेतुके पड़ोसी समग्र metrics से तेज़ी से ख़राब training data या रिसाव प्रकट करते हैं।
- **crosses के साथ जोड़ें।** एक [फ़ीचर क्रॉस](../फ़ीचर-क्रॉस/) को embed करना (उदाहरण के लिए, दिन के घंटे द्वारा store) अंतःक्रियाओं को संक्षिप्त रूप से पकड़ सकता है।
- **पैमाने पर अनुमानित search उपयोग करें।** दसियों हज़ार vectors के लिए brute-force search ठीक है; उससे आगे एक अनुमानित nearest neighbor index उपयोग करें।

## ज्ञात उपयोग

- वर्ड2वेक, Google में Mikolov और सहयोगियों से, ने शब्द vectors सीखे जिनकी ज्यामिति ने उपमाएँ पकड़ीं और उद्योग में embeddings को लोकप्रिय बनाया।
- यूट्यूब का recommender, Covington, Adams, और Sargin द्वारा वर्णित, उम्मीदवार उत्पादन के लिए user और video embeddings सीखता है।
- सेंटेंस-बर्ट (Sentence-BERT) और समान वाक्य embedding models LLM applications के लिए शब्दार्थ search और retrieval को शक्ति देते हैं।
- टेंसरफ़्लो और PyTorch embedding परतें (`tf.keras.layers.Embedding` और `torch.nn.Embedding`) मूल निर्माण खंडों के रूप में प्रदान करते हैं।

## संबंधित पैटर्न

- [हैश्ड फ़ीचर](../हैश्ड-फ़ीचर/): निश्चित, मनमाने buckets के साथ शब्दावली आकार सीमित करता है; embeddings सीखते हैं कि कौन से मान एक साथ हैं।
- [फ़ीचर क्रॉस](../फ़ीचर-क्रॉस/): संयुक्त श्रेणियाँ बनाता है जो अक्सर embed की जाती हैं।
- [ट्रांसफ़र लर्निंग](../ट्रांसफ़र-लर्निंग/): पूर्व-प्रशिक्षित embeddings पुन: उपयोग का सबसे सामान्य रूप हैं।
- [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/): शब्दावली और preprocessing को training और serving के बीच समान रखता है।
- [फ़ीचर स्टोर](../फ़ीचर-स्टोर/): पूर्व-गणना embeddings संग्रहीत करता और परोसता है।
- [सिमेंटिक कैशिंग](../सिमेंटिक-कैशिंग/): समतुल्य अनुरोधों से मेल खाने के लिए text embeddings उपयोग करता है।
- [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/): एक prompt के लिए प्रासंगिक दस्तावेज़ खोजने के लिए embeddings उपयोग करता है।
- [एजेंट मेमोरी](../एजेंट-मेमोरी/): प्रासंगिक memories retrieve करने के लिए embeddings उपयोग करती है।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 2, “Data Representation Design Patterns”। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Tomas Mikolov, Kai Chen, Greg Corrado, और Jeffrey Dean, “Efficient Estimation of Word Representations in Vector Space”, arXiv, 2013। <https://arxiv.org/abs/1301.3781>
- Paul Covington, Jay Adams, और Emre Sargin, “Deep Neural Networks for YouTube Recommendations”, Proceedings of the 10th ACM Conference on Recommender Systems (RecSys), 2016। <https://doi.org/10.1145/2959100.2959190>
- Nils Reimers और Iryna Gurevych, “Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks”, EMNLP-IJCNLP 2019। <https://arxiv.org/abs/1908.10084>
- Google, “Embeddings”, Machine Learning Crash Course। <https://developers.google.com/machine-learning/crash-course/embeddings>
- Wikipedia, “Embedding (machine learning)”। <https://en.wikipedia.org/wiki/Embedding_(machine_learning)>
- Wikipedia, “Word embedding”। <https://en.wikipedia.org/wiki/Word_embedding>
