---
title: एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड
slug: एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड
category: data
kind: pattern
summary: स्रोत सिस्टमों से डेटा निकालें, उसे एक अलग संसाधन चरण में साफ़ करें और फिर से आकार दें, और केवल तब तैयार परिणाम को लक्ष्य भंडार में लिखें।
aliases:
  - एक्सट्रैक्ट ट्रांसफ़ॉर्म लोड
  - निकालें रूपांतरित करें लोड करें
  - ईटीएल
  - Extract
  - Transform
  - Load
  - ETL
tags:
  - data-pipelines
  - data-warehousing
  - batch
  - integration
related:
  - एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म
  - स्टार-स्कीमा
  - स्लोली-चेंजिंग-डाइमेंशन
  - चेंज-डेटा-कैप्चर
  - पाइप-और-फ़िल्टर
  - डेटा-लेक
  - स्ट्रीम-प्रोसेसिंग
  - मैसेज-ट्रांसलेटर
---
# एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड

## सारांश

Extract, Transform, Load (ETL) डेटा को परिचालन सिस्टमों से एक विश्लेषणात्मक भंडार में तीन चरणों में ले जाता है: उसे स्रोतों से पढ़ें, उसे लक्ष्य के बाहर एक समर्पित engine में रूपांतरित करें (सफ़ाई, अनुरूपता, जोड़ना, aggregate करना), और केवल तैयार, मॉडल किया परिणाम load करें। लक्ष्य कभी कच्चा स्रोत डेटा नहीं देखता। ETL 1990 के दशक से [data warehouses](https://en.wikipedia.org/wiki/Data_warehouse) की रीढ़ रहा है और अभी भी सही आकार है जब लक्ष्य महँगा, सख़्त हो, या उसे कच्चा डेटा नहीं रखना चाहिए।

## अन्य नाम

ईटीएल (ETL)। जब transformations load करने के बाद लक्ष्य के अंदर चलते हैं, तो पैटर्न [एक्सट्रैक्ट, लोड, ट्रांसफ़ॉर्म](../एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म/) (ELT) बनता है, जो अपने पृष्ठ पर कवर है।

## उद्देश्य

कुछ भी लिखे जाने से पहले एक नियंत्रित चरण में सारा पुनः आकार देने और गुणवत्ता का काम करके, एक लक्ष्य भंडार को संगत, conformed, विश्लेषण-तैयार डेटा दें।

## समस्या

एक फ़र्नीचर खुदरा विक्रेता अपनी web shop, चालीस स्टोरों में एक point-of-sale सिस्टम, और एक marketplace साझेदार के ज़रिए बेचता है। हर सिस्टम बिक्री अलग तरह दर्ज करता है। web shop कर रहित cents में मूल्य संग्रहीत करती है; स्टोर कर सहित euros एक दशमलव के रूप में दर्ज करते हैं; marketplace अपने उत्पाद codes और स्थानीय timestamps के साथ एक रात्रि CSV भेजता है। ग्राहक तीनों में अलग पहचानकर्ताओं के साथ दिखते हैं।

finance टीम एक अकेली बिक्री रिपोर्ट चाहती है: उत्पाद श्रेणी, क्षेत्र, और सप्ताह द्वारा राजस्व, कर रहित, एक मुद्रा में। एक विश्लेषक तीनों सिस्टमों को सीधे query करके इसे बनाने की कोशिश करता है। queries धीमी हैं और स्टोर घंटों के दौरान point-of-sale डेटाबेस को चोट पहुँचाती हैं। हर रिपोर्ट कर और मुद्रा नियमों को थोड़ा अलग फिर से लागू करती है, इसलिए एक ही सप्ताह की दो रिपोर्टें असहमत हैं। marketplace के उत्पाद codes catalog से मेल नहीं खाते, इसलिए marketplace राजस्व का पाँचवाँ हिस्सा “unknown” में गिरता है। कोई नहीं बता सकता कि कौन सी रिपोर्ट सही है।

संगठन को एक जगह चाहिए जहाँ “शुद्ध राजस्व”, “उत्पाद”, और “क्षेत्र” के नियम एक बार लागू हों, और एक लक्ष्य भंडार जो केवल साफ़, conformed डेटा रखे जिस पर विश्लेषक भरोसा कर सकें।

## संदर्भ और प्रभावी कारक

- **स्रोत विषम हैं।** अलग schemas, encodings, इकाइयाँ, समय क्षेत्र, और पहचानकर्ताओं का मिलान करना होगा।
- **परिचालन सिस्टमों की रक्षा करनी होगी।** व्यावसायिक घंटों के दौरान भारी विश्लेषणात्मक reads ग्राहक-सामने सिस्टमों को गिराते हैं।
- **लक्ष्य सख़्त या महँगा है।** एक पारंपरिक warehouse compute के लिए शुल्क ले सकता है, schemas लागू कर सकता है, या कई उपयोगकर्ताओं द्वारा साझा हो सकता है जिन्हें कभी आधा-संसाधित डेटा नहीं देखना चाहिए।
- **कुछ डेटा लक्ष्य तक नहीं पहुँचना चाहिए।** व्यक्तिगत डेटा को masking की ज़रूरत हो सकती है, और नियम कच्चे records को analytics में कॉपी करने से मना कर सकते हैं।
- **नियम बदलते हैं।** कर व्यवहार, श्रेणी mappings, और मुद्रा नियम विकसित होते हैं, और इतिहास को पुनः संसाधन की ज़रूरत हो सकती है।
- **ताज़गी बनाम लागत।** बार-बार चलाना महँगा है; शायद ही कभी चलाना डेटा को पुराना छोड़ता है।

## समाधान

pipeline को बीच में एक staging क्षेत्र के साथ तीन अलग चरणों में विभाजित करें।

- **Extract** हर स्रोत से न्यूनतम संभव प्रभाव के साथ पढ़ता है, अधिमानतः वृद्धिशील रूप से: केवल अंतिम run के बाद बदली पंक्तियाँ, एक updated-at column, बदलावों के एक log, या [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) का उपयोग करते हुए। कच्चे extracts एक staging क्षेत्र (files या staging tables) में उतरते हैं जिसे लक्ष्य के उपयोगकर्ता नहीं देख सकते।
- **Transform** लक्ष्य के बाहर एक engine में चलता है, जैसे एक समर्पित ETL server, एक Spark cluster, या application कोड। यह parse, मान्य, deduplicate करता है, इकाइयाँ बदलता है, codes को एक साझा शब्दावली से map करता है (अनुरूपता), dimensions के लिए surrogate keys खोजता या बनाता है, [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/) संभालता है, और व्युत्पन्न मानों की गणना करता है। सत्यापन में विफल पंक्तियाँ एक कारण के साथ एक अस्वीकृति क्षेत्र में जाती हैं।
- **Load** तैयार records को लक्ष्य मॉडल में लिखता है, आमतौर पर fact और dimension tables का एक [स्टार स्कीमा](../स्टार-स्कीमा/), bulk loads और एक परमाणु swap या merge का उपयोग करते हुए ताकि पाठक या तो पुराना डेटा देखें या नया, कभी मिश्रण नहीं।

प्रतिभागी हैं स्रोत connectors, staging क्षेत्र, transformation engine, अस्वीकृति भंडार, लक्ष्य, और एक orchestrator जो runs निर्धारित करता है, high-water marks ट्रैक करता है, और विफल चरणों को फिर से प्रयास करता है। Ralph Kimball और Joe Caserta इस प्रवाह को extract, clean, conform, और deliver के रूप में वर्णित करते हैं, जो transform चरण के लिए एक उपयोगी सूक्ष्म जाँच सूची है।

## संरचना

```mermaid
flowchart LR
    S1[(Web shop DB)] --> E[Extract]
    S2[(Point-of-sale DB)] --> E
    S3[Marketplace CSV] --> E
    E --> ST[(Staging area)]
    ST --> T[Transform engine: clean, conform, key lookup]
    T --> RJ[(Rejected rows)]
    T --> L[Load: bulk insert and swap]
    L --> W[(Warehouse: star schema)]
    O[Orchestrator] -.schedules and tracks watermarks.-> E
    O -.-> T
    O -.-> L
```

orchestrator हर run शुरू करता है और याद रखता है कि वह हर स्रोत में कितनी दूर पहुँचा। extract बदली पंक्तियों को staging में कॉपी करता है, transform engine conformed पंक्तियाँ या अस्वीकृतियाँ उत्पन्न करता है, और load conformed पंक्तियों को एक परमाणु चरण में warehouse में लिखता है। warehouse केवल मॉडल किया डेटा रखता है; गड़बड़ upstream रहती है।

## उदाहरण

नीचे का TypeScript sales fact table के लिए एक रात्रि ETL job है। extraction प्रति स्रोत वृद्धिशील है, transformation शुद्ध और परखने योग्य है, और load एक staging partition में लिखता है और उसे बदल देता है।

```typescript
interface WebOrderLine { orderId: string; sku: string; qty: number; unitPriceCentsExTax: number; customerEmail: string; placedAtUtc: string; updatedAt: string }
interface StoreSale { receiptNo: string; storeId: string; productCode: string; qty: number; totalEurIncTax: string; soldAtLocal: string; storeTz: string }

interface SalesFact {
  dateKey: number;      // yyyymmdd
  productKey: number;   // surrogate key from dim_product
  regionKey: number;
  channel: "web" | "store";
  quantity: number;
  netRevenueCents: number;
  sourceRef: string;    // for lineage and deduplication
}

interface Rejected { source: string; ref: string; reason: string }

interface Dimensions {
  productKeyBySku(sku: string): number | undefined;
  productKeyByStoreCode(code: string): number | undefined;
  regionKeyForStore(storeId: string): number | undefined;
  regionKeyForWeb(): number;
  vatRateFor(productKey: number, date: Date): number;   // for example 0.21
}

const toDateKey = (d: Date): number =>
  d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();

function localToUtc(local: string, timeZone: string): Date {
  // Interpret wall-clock time in the store's zone (ignores the ambiguous hour at DST changes).
  const guess = new Date(`${local}Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(guess).map((p) => [p.type, p.value]),
  );
  const wallAtGuess = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return new Date(guess.getTime() - (wallAtGuess - guess.getTime()));
}

export function transformWeb(rows: WebOrderLine[], dims: Dimensions): { facts: SalesFact[]; rejects: Rejected[] } {
  const facts: SalesFact[] = [];
  const rejects: Rejected[] = [];
  for (const r of rows) {
    const productKey = dims.productKeyBySku(r.sku);
    if (productKey === undefined) { rejects.push({ source: "web", ref: r.orderId, reason: `unknown sku ${r.sku}` }); continue; }
    if (r.qty <= 0) { rejects.push({ source: "web", ref: r.orderId, reason: "non-positive quantity" }); continue; }
    facts.push({
      dateKey: toDateKey(new Date(r.placedAtUtc)),
      productKey,
      regionKey: dims.regionKeyForWeb(),
      channel: "web",
      quantity: r.qty,
      netRevenueCents: r.qty * r.unitPriceCentsExTax,
      sourceRef: `web:${r.orderId}:${r.sku}`,
      // customerEmail is deliberately dropped: personal data never reaches the warehouse.
    });
  }
  return { facts, rejects };
}

export function transformStore(rows: StoreSale[], dims: Dimensions): { facts: SalesFact[]; rejects: Rejected[] } {
  const facts: SalesFact[] = [];
  const rejects: Rejected[] = [];
  for (const r of rows) {
    const productKey = dims.productKeyByStoreCode(r.productCode);
    const regionKey = dims.regionKeyForStore(r.storeId);
    if (productKey === undefined || regionKey === undefined) {
      rejects.push({ source: "store", ref: r.receiptNo, reason: "unmapped product or store" });
      continue;
    }
    const soldAt = localToUtc(r.soldAtLocal, r.storeTz);
    const grossCents = Math.round(Number.parseFloat(r.totalEurIncTax) * 100);
    const net = Math.round(grossCents / (1 + dims.vatRateFor(productKey, soldAt)));
    facts.push({
      dateKey: toDateKey(soldAt), productKey, regionKey, channel: "store",
      quantity: r.qty, netRevenueCents: net, sourceRef: `store:${r.storeId}:${r.receiptNo}:${r.productCode}`,
    });
  }
  return { facts, rejects };
}

interface Warehouse {
  bulkInsert(table: string, rows: SalesFact[]): Promise<void>;
  mergeInto(target: string, staging: string, keyColumn: "sourceRef"): Promise<number>;
  truncate(table: string): Promise<void>;
}
interface Sources {
  webLinesChangedSince(since: string): Promise<WebOrderLine[]>;
  storeSalesForBusinessDate(date: string): Promise<StoreSale[]>;
}
interface JobState { get(key: string): Promise<string>; set(key: string, value: string): Promise<void> }

export async function runNightlySalesEtl(src: Sources, dims: Dimensions, wh: Warehouse, state: JobState,
  saveRejects: (r: Rejected[]) => Promise<void>, businessDate: string): Promise<void> {
  // Extract: incremental web lines, one business day of store sales (read from a replica).
  const since = await state.get("web.highWaterMark");
  const [webRows, storeRows] = await Promise.all([src.webLinesChangedSince(since), src.storeSalesForBusinessDate(businessDate)]);

  // Transform: outside the warehouse, pure functions.
  const web = transformWeb(webRows, dims);
  const store = transformStore(storeRows, dims);

  // Load: stage, then merge atomically on sourceRef so reruns are safe.
  await wh.truncate("stg_fact_sales");
  await wh.bulkInsert("stg_fact_sales", [...web.facts, ...store.facts]);
  const merged = await wh.mergeInto("fact_sales", "stg_fact_sales", "sourceRef");
  await saveRejects([...web.rejects, ...store.rejects]);

  const newMark = webRows.reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), since);
  await state.set("web.highWaterMark", newMark); // only after a successful load
  console.info(`fact_sales: merged ${merged}, rejected ${web.rejects.length + store.rejects.length}`);
}
```

transform फ़ंक्शन सादे arrays लेते हैं और सादे arrays लौटाते हैं, इसलिए unit tests को डेटाबेस की ज़रूरत नहीं। `sourceRef` पर keyed merge job को विफलता के बाद फिर से चलाने के लिए सुरक्षित बनाता है, और high-water mark केवल load सफल होने के बाद हिलता है। व्यक्तिगत डेटा (`customerEmail`) transform चरण में हटाया जाता है, इसलिए यह warehouse तक बिल्कुल नहीं पहुँचता; ELT के साथ यह पहले वहाँ उतरता।

## कब उपयोग करें

- लक्ष्य एक warehouse या डेटाबेस है जहाँ compute महँगा है, schemas सख़्त हैं, या कई उपयोगकर्ताओं को केवल तैयार डेटा देखना चाहिए।
- व्यक्तिगत या विनियमित डेटा को विश्लेषणात्मक भंडार तक पहुँचने से पहले mask, tokenize, या गिराना होगा।
- स्रोतों को भारी सफ़ाई, parsing, या मिलान चाहिए जो SQL में भद्दा है, जैसे fixed-width files, mainframe extracts, या गड़बड़ CSV।
- आप एक ऐसे लक्ष्य में load कर रहे हैं जो स्वयं डेटा रूपांतरित नहीं कर सकता, जैसे एक search index, एक रिपोर्टिंग डेटाबेस, या एक SaaS application।
- batch ताज़गी (प्रति घंटा या दैनिक) पर्याप्त है, और आप प्रति अवधि एक पूर्वानुमेय, auditable run को महत्व देते हैं।

## कब उपयोग न करें

- आपका लक्ष्य सस्ते, लचीले compute वाला एक आधुनिक cloud warehouse या lakehouse है, और विश्लेषक SQL में transformations पर पुनरावृत्ति करना चाहते हैं। [एक्सट्रैक्ट, लोड, ट्रांसफ़ॉर्म](../एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म/) आमतौर पर अधिक लचीला है।
- आपको इवेंट्स होने के सेकंडों में परिणाम चाहिए; [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/) उपयोग करें।
- आप बाद में मॉडल फिर से निकालने के लिए कच्चा इतिहास रखना चाहते हैं और उसे संग्रहीत करने से बचने का कोई अनुपालन कारण नहीं; कच्चा डेटा एक [डेटा लेक](../डेटा-लेक/) में उतारें या ELT उपयोग करें।
- “transformation” एक सीधी प्रति है। एक replication उपकरण या change data capture एक ETL job से सरल है।
- एक अकेला application स्रोत और उपभोक्ता दोनों का स्वामी है; एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) या एक read मॉडल पर्याप्त हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लक्ष्य केवल साफ़, conformed, मॉडल किया डेटा रखता है | कच्चा डेटा लक्ष्य में नहीं रखा जाता, इसलिए नए प्रश्नों को एक नए extract की ज़रूरत हो सकती है |
| संवेदनशील डेटा संग्रहीत होने से पहले हटाया जा सकता है | बनाने, चलाने, और स्केल करने के लिए एक अलग transform engine |
| भारी संसाधन लक्ष्य compute का उपभोग नहीं करता | तर्क अक्सर उपकरणों या कोड में रहता है जिसे विश्लेषक आसानी से नहीं बदल सकते |
| अस्वीकृतियाँ और डेटा गुणवत्ता जाँचें एक नियंत्रित जगह में होती हैं | batch खिड़कियाँ latency जोड़ती हैं, और लंबे jobs उन्हें पार कर सकते हैं |
| परिपक्व उपकरण, प्रथाएँ, और dimensional मॉडलिंग मार्गदर्शन | एक नियम बदलाव के बाद इतिहास का पुनः संसाधन स्रोतों से फिर से निकालने की माँग करता है |

केंद्रीय तनाव नियंत्रण और लचीलेपन के बीच है। ETL पहले से तय करता है कि लक्ष्य में क्या होगा और उसकी गुणवत्ता की गारंटी देता है, जो ठीक वही है जो आप एक शासित वित्तीय रिपोर्ट के लिए चाहते हैं और ठीक वही जो आपको धीमा करता है जब एक विश्लेषक ऐसा प्रश्न पूछता है जिसे किसी ने मॉडल नहीं किया। अगर आपका लक्ष्य सस्ते में कच्चा डेटा संग्रहीत कर सकता है और स्वयं transformations चला सकता है, तो गुणवत्ता खोए बिना अधिकांश नियंत्रण लक्ष्य में जा सकता है, और वही ELT सौदा है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **वृद्धिशील रूप से extract करें।** पूर्ण extracts हर महीने धीमे होते हैं। एक सुरक्षा ओवरलैप के साथ updated-at columns उपयोग करें, या जब स्रोत समर्थन करें तो change data capture।
- **replicas से पढ़ें।** extraction को read replicas या backups की ओर इंगित करें, कभी peak घंटों के दौरान primary की ओर नहीं।
- **loads को idempotent बनाएँ।** एक प्राकृतिक या स्रोत key पर merge करें, या पूरे partitions बदलें, ताकि फिर से चलाना पंक्तियों को दोहराए नहीं ([आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें)।
- **transforms को शुद्ध रखें।** I/O को तर्क से अलग करें ताकि कर, मुद्रा, और mapping के नियम fixtures के साथ unit-परखने योग्य हों।
- **ख़राब पंक्तियों को कभी चुपचाप न गिराएँ।** उन्हें एक कारण के साथ एक अस्वीकृति table में भेजें और अस्वीकृति दर उछलने पर चेतावनी दें।
- **watermarks को अंत में आगे बढ़ाएँ।** high-water mark केवल एक सफल load के बाद हिलाएँ, वरना एक विफल run डेटा खोता है।
- **चरणों में सोचें।** ETL एक [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) pipeline है: छोटे, संयोजनीय चरण एक विशाल script की तुलना में फिर से चलाने और तर्क करने में आसान हैं।

## ज्ञात उपयोग

- एंटरप्राइज़ ETL उपकरण, जैसे इन्फ़ॉर्मेटिका पावरसेंटर, आईबीएम डेटास्टेज, माइक्रोसॉफ़्ट एसक्यूएल सर्वर इंटीग्रेशन सर्विसेज़ (SSIS), और टैलेंड।
- एज़्योर Data Factory और AWS Glue कोड-आधारित या दृश्य transformation चरणों के साथ प्रबंधित ETL देते हैं।
- अपाचे Spark jobs बड़े पैमाने के ETL में warehouses के लिए transform engine के रूप में व्यापक रूप से उपयोग होते हैं।
- किम्बॉल-शैली dimensional warehouses ने 1990 के दशक से star schemas भरने के लिए ETL उपयोग किया है।

## संबंधित पैटर्न

- [एक्सट्रैक्ट, लोड, ट्रांसफ़ॉर्म](../एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म/): पुनः क्रमित variant जो पहले कच्चा डेटा load करता है और लक्ष्य के अंदर रूपांतरित करता है।
- [स्टार स्कीमा](../स्टार-स्कीमा/): ETL loads के लिए सबसे सामान्य लक्ष्य मॉडल।
- [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/): dimension इतिहास रखने के लिए transform चरण द्वारा लागू एक तकनीक।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): एक कुशल, कम-प्रभाव extraction विधि।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): वह सामान्य आर्किटेक्चर शैली जिसका एक ETL pipeline अनुसरण करती है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): ETL के प्रति-record transformation का integration-पैटर्न चचेरा भाई।
- [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/): सतत विकल्प जब batch latency बहुत अधिक हो।
- [डेटा लेक](../डेटा-लेक/): एक कच्चा landing zone जो अक्सर ETL से पहले या बगल में बैठता है।

## संदर्भ और आगे पढ़ने के लिए

- Ralph Kimball और Joe Caserta, *The Data Warehouse ETL Toolkit: Practical Techniques for Extracting, Cleaning, Conforming, and Delivering Data*, Wiley, 2004। <https://www.wiley.com/en-us/The+Data+Warehouse+ETL+Toolkit%3A+Practical+Techniques+for+Extracting%2C+Cleaning%2C+Conforming%2C+and+Delivering+Data-p-9780764567575>
- Ralph Kimball और Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, तीसरा संस्करण, Wiley, 2013। <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Kimball Group, ETL और dimensional मॉडलिंग पर लेख और डिज़ाइन सुझाव। <https://www.kimballgroup.com/>
- Microsoft, “Extract, transform, load (ETL)”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/data-guide/relational-data/etl>
- Joe Reis और Matt Housley, *Fundamentals of Data Engineering*, O'Reilly Media, 2022। <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, data warehousing पर अध्याय 3 और batch processing पर अध्याय 10। <https://dataintensive.net/>
- Wikipedia, “Extract, transform, load”। <https://en.wikipedia.org/wiki/Extract,_transform,_load>
